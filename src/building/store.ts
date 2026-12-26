/**
 * HouseStore: satu-satunya jalan mengubah HouseDoc. Setiap perubahan adalah transaksi yang dapat di-undo.
 * Entitas bersifat immutable: jangan pernah memutasi objek dari store, tulis salinannya lewat tx.put().
 */
import { KINDS, type Change, type EntityMap, type HouseDoc, type Id, type Kind, type Lot } from '../contracts';

export interface Tx {
  readonly doc: HouseDoc;
  put<K extends Kind>(kind: K, e: EntityMap[K]): void;
  patch<K extends Kind>(kind: K, id: Id, p: Partial<EntityMap[K]>): void;
  /** Menghapus entitas beserta turunannya (dinding -> bukaan dan item yang menempel, dst.) */
  remove(kind: Kind, id: Id): void;
}

export interface Transaction { label: string; changes: Change[]; lot?: { before: Lot; after: Lot } }
export type StoreListener = (changes: Change[], reason: 'edit' | 'undo' | 'redo' | 'load', lotChanged: boolean) => void;

let counter = 0;
export function newId(prefix = 'e'): Id {
  counter = (counter + 1) % 46656;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36).padStart(3, '0')}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function emptyDoc(lot: Lot, name = 'Rumah Baru'): HouseDoc {
  const ground = { id: 'L0', index: 0, name: 'Lantai 1', elevation: 0.3, height: 3 };
  return {
    schema: 1, name, lot,
    levels: { L0: ground }, walls: {}, openings: {}, slabs: {}, roofs: {}, stairs: {},
    railings: {}, columns: {}, beams: {}, items: {}, utilities: {},
  };
}

const HISTORY_LIMIT = 200;

export class HouseStore {
  private _doc: HouseDoc;
  private undoStack: Transaction[] = [];
  private redoStack: Transaction[] = [];
  private listeners = new Set<StoreListener>();
  /** naik tiap perubahan; berguna untuk cache */
  revision = 0;

  constructor(doc: HouseDoc) { this._doc = doc; }

  get doc(): HouseDoc { return this._doc; }
  get canUndo(): boolean { return this.undoStack.length > 0; }
  get canRedo(): boolean { return this.redoStack.length > 0; }
  get undoLabel(): string | null { return this.undoStack.at(-1)?.label ?? null; }
  get redoLabel(): string | null { return this.redoStack.at(-1)?.label ?? null; }

  get<K extends Kind>(kind: K, id: Id): EntityMap[K] | undefined {
    return (this._doc[kind] as Record<Id, EntityMap[K]>)[id];
  }
  all<K extends Kind>(kind: K): EntityMap[K][] {
    return Object.values(this._doc[kind]) as EntityMap[K][];
  }
  onLevel<K extends Exclude<Kind, 'levels' | 'openings'>>(kind: K, level: Id): EntityMap[K][] {
    return this.all(kind).filter((e) => (e as { level: Id }).level === level);
  }
  levelsSorted() { return this.all('levels').sort((a, b) => a.elevation - b.elevation); }

  subscribe(fn: StoreListener): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  /** Jalankan perubahan atomik. Bila fn melempar error, semuanya dibatalkan. */
  transact(label: string, fn: (tx: Tx) => void): Change[] {
    const merged = new Map<string, Change>();
    const write = (kind: Kind, id: Id, after: EntityMap[Kind] | null) => {
      const table = this._doc[kind] as Record<Id, EntityMap[Kind]>;
      const key = `${kind}:${id}`;
      const prev = merged.get(key);
      const before = prev ? prev.before : (table[id] ?? null);
      if (after) table[id] = after; else delete table[id];
      merged.set(key, { kind, id, before, after });
    };
    const tx: Tx = {
      doc: this._doc,
      put: (kind, e) => write(kind, e.id, e),
      patch: (kind, id, p) => {
        const cur = this.get(kind, id);
        if (!cur) throw new Error(`patch: ${kind}/${id} tidak ada`);
        write(kind, id, { ...cur, ...p, id });
      },
      remove: (kind, id) => {
        if (!this.get(kind, id)) return;
        for (const [k, i] of this.dependents(kind, id)) tx.remove(k, i);
        write(kind, id, null);
      },
    };
    try {
      fn(tx);
    } catch (err) {
      this.apply([...merged.values()], 'before');
      throw err;
    }
    const changes = [...merged.values()].filter((c) => c.before !== c.after);
    if (changes.length) {
      this.push({ label, changes });
      this.emit(changes, 'edit', false);
    }
    return changes;
  }

  setLot(lot: Lot): void {
    const before = this._doc.lot;
    this._doc.lot = lot;
    this.push({ label: 'Ubah kavling', changes: [], lot: { before, after: lot } });
    this.emit([], 'edit', true);
  }

  undo(): string | null {
    const t = this.undoStack.pop();
    if (!t) return null;
    this.apply(t.changes, 'before');
    if (t.lot) this._doc.lot = t.lot.before;
    this.redoStack.push(t);
    this.emit(t.changes.map((c) => ({ ...c, before: c.after, after: c.before })), 'undo', !!t.lot);
    return t.label;
  }

  redo(): string | null {
    const t = this.redoStack.pop();
    if (!t) return null;
    this.apply(t.changes, 'after');
    if (t.lot) this._doc.lot = t.lot.after;
    this.undoStack.push(t);
    this.emit(t.changes, 'redo', !!t.lot);
    return t.label;
  }

  /** Ganti seluruh dokumen (load/new). Riwayat dikosongkan. */
  load(doc: HouseDoc): void {
    this._doc = structuredClone(doc);
    for (const k of KINDS) (this._doc as Record<string, unknown>)[k] ??= {};
    this.undoStack = [];
    this.redoStack = [];
    this.emit([], 'load', true);
  }

  serialize(): HouseDoc { return structuredClone(this._doc); }

  dependents(kind: Kind, id: Id): [Kind, Id][] {
    const out: [Kind, Id][] = [];
    if (kind === 'walls') {
      for (const o of this.all('openings')) if (o.wall === id) out.push(['openings', o.id]);
      for (const i of this.all('items')) if (i.wall === id) out.push(['items', i.id]);
    } else if (kind === 'items') {
      for (const i of this.all('items')) if (i.parent === id) out.push(['items', i.id]);
      for (const u of this.all('utilities')) if (u.from === id || u.to === id) out.push(['utilities', u.id]);
    } else if (kind === 'levels') {
      for (const k of KINDS) {
        if (k === 'levels' || k === 'openings') continue;
        for (const e of this.all(k) as { id: Id; level: Id; to?: Id | null }[]) {
          if (e.level === id || (k === 'stairs' && e.to === id)) out.push([k, e.id]);
        }
      }
    }
    return out;
  }

  private apply(changes: Change[], which: 'before' | 'after'): void {
    for (const c of changes) {
      const table = this._doc[c.kind] as Record<Id, EntityMap[Kind]>;
      const v = c[which];
      if (v) table[c.id] = v; else delete table[c.id];
    }
  }

  private push(t: Transaction): void {
    this.undoStack.push(t);
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack = [];
  }

  private emit(changes: Change[], reason: 'edit' | 'undo' | 'redo' | 'load', lotChanged: boolean): void {
    this.revision++;
    for (const fn of [...this.listeners]) fn(changes, reason, lotChanged);
  }
}
