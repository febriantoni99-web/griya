/**
 * Listrik, air, dan saluran buangan versi PERMAINAN.
 * BUKAN desain teknik nyata: tidak menghitung ampere, penampang kabel, tekanan, kemiringan pipa, maupun standar keselamatan.
 * Jangan dipakai sebagai acuan instalasi sungguhan.
 *
 * Aturan: sumber ditandai tag `sumber:listrik` (+ `watt:2200`), `sumber:air`, `sumber:sanitasi`.
 * Konsumen tersambung bila ada rangkaian UtilityRun yang bersentuhan sampai ke sumber sejenis.
 * Drainase dan sanitasi dianggap satu jaringan buangan; bedanya hanya jalur (kloset = sanitasi, lainnya = drainase).
 */
import type { AssetMeta, HouseDoc, Id, Issue, Item, Level, UtilityRun, Vec2, Vec3 } from '../contracts';
import { closestOnSegment, dist, itemFootprint, wallPath } from './geometry';
import { boundsOf, planarGraph, type Lib } from './rooms';
import { newId } from './store';

type RunKind = UtilityRun['kind'];
type Medium = 'listrik' | 'air' | 'buangan';
const mediumOf = (k: RunKind): Medium => (k === 'listrik' || k === 'air' ? k : 'buangan');
const DEFAULT_WATTS = 1300;
const TOUCH = 0.15;

const isSource = (m: AssetMeta, k: Medium): boolean =>
  k === 'buangan' ? m.tags.includes('sumber:sanitasi') || m.tags.includes('sumber:drainase') : m.tags.includes(`sumber:${k}`);
const needs = (m: AssetMeta, k: Medium): boolean =>
  k === 'listrik' ? (m.utilities?.watts ?? 0) > 0 : k === 'air' ? !!m.utilities?.water : !!m.utilities?.drain;
const isToilet = (m: AssetMeta): boolean => /kloset|jamban|urinoir/.test(m.category) || m.interactionPoints.some((p) => p.actions.includes('toilet'));
const wattsOf = (m: AssetMeta): number => Number(m.tags.find((t) => t.startsWith('watt:'))?.slice(5)) || DEFAULT_WATTS;

/* --------------------------------------------------------------- jaringan */

function distToPath(p: Vec3, path: Vec3[]): number {
  let best = Infinity;
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)], b = path[i];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l2)) : 0;
    best = Math.min(best, Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t));
  }
  return best;
}

interface Net { runs: { path: Vec3[]; group: number }[]; groupOf(item: Id): number | undefined; sources: Map<number, Item[]>; consumers: Item[] }

function network(doc: HouseDoc, lib: Pick<Lib, 'asset'>, medium: Medium): Net {
  const items = Object.values(doc.items);
  const src = items.filter((i) => { const m = lib.asset(i.asset); return m && isSource(m, medium); });
  const consumers = items.filter((i) => { const m = lib.asset(i.asset); return m && needs(m, medium) && !isSource(m, medium); });
  const runs = Object.values(doc.utilities).filter((u) => mediumOf(u.kind) === medium && u.path.length > 1).map((u) => {
    const y = doc.levels[u.level]?.elevation ?? 0;
    return { u, path: u.path.map((p): Vec3 => [p[0], p[1] + y, p[2]]) };
  });
  const parent = runs.map((_, i) => i), root = (i: number): number => { while (parent[i] !== i) i = parent[i]; return i; };
  const owner = new Map<Id, number>();
  const link = (item: Id, r: number) => { const o = owner.get(item); if (o === undefined) owner.set(item, r); else parent[root(r)] = root(o); };
  const near = [...src, ...consumers].map((i) => {
    const m = lib.asset(i.asset)!, b = boundsOf(itemFootprint(i, m, TOUCH)), y = (doc.levels[i.level]?.elevation ?? 0) + i.pos[1];
    return { id: i.id, b, y0: y + m.bbox.min[1] - 0.5, y1: y + m.bbox.max[1] + TOUCH };
  });
  runs.forEach(({ u, path }, i) => {
    for (const [ref, p] of [[u.from, path[0]], [u.to, path[path.length - 1]]] as [Id | null, Vec3][]) {
      if (ref) { link(ref, i); continue; }
      for (const n of near) if (p[0] >= n.b[0] && p[0] <= n.b[2] && p[2] >= n.b[1] && p[2] <= n.b[3] && p[1] >= n.y0 && p[1] <= n.y1) link(n.id, i);
    }
    for (let j = 0; j < i; j++) {
      const q = runs[j].path;
      if (root(i) !== root(j) && ([path[0], path[path.length - 1]].some((p) => distToPath(p, q) < TOUCH) || [q[0], q[q.length - 1]].some((p) => distToPath(p, path) < TOUCH))) parent[root(i)] = root(j);
    }
  });
  const groupOf = (id: Id) => { const o = owner.get(id); return o === undefined ? undefined : root(o); };
  const sources = new Map<number, Item[]>();
  src.forEach((s, i) => { const g = groupOf(s.id) ?? -1 - i; sources.set(g, [...(sources.get(g) ?? []), s]); });
  return { runs: runs.map((r, i) => ({ path: r.path, group: root(i) })), groupOf, sources, consumers };
}

export interface UtilityResult {
  wattsUsed: number; wattsMax: number;
  poweredItems: Set<Id>; wateredItems: Set<Id>; drainedItems: Set<Id>;
  issues: Issue[];
}

const TEXT: Record<Medium, { code: string; source: string; missing: string }> = {
  listrik: { code: 'no-power', source: 'Pasang meteran listrik agar lampu dan alat bisa menyala.', missing: 'belum tersambung listrik.' },
  air: { code: 'no-water', source: 'Pasang tandon air agar keran dan kamar mandi bisa dipakai.', missing: 'belum tersambung air.' },
  buangan: { code: 'no-drain', source: 'Pasang septic tank sebagai tujuan saluran buangan.', missing: 'belum punya saluran buangan.' },
};

export function simulateUtilities(doc: HouseDoc, lib: Pick<Lib, 'asset'>): UtilityResult {
  const issues: Issue[] = [];
  let wattsUsed = 0, wattsMax = 0;
  const run = (medium: Medium): Set<Id> => {
    const net = network(doc, lib, medium), ok = new Set<Id>(), load = new Map<number, Item[]>(), lost: Item[] = [];
    for (const c of net.consumers) {
      const g = net.groupOf(c.id);
      if (g === undefined || !net.sources.has(g)) { lost.push(c); continue; }
      ok.add(c.id);
      load.set(g, [...(load.get(g) ?? []), c]);
    }
    if (medium === 'listrik') for (const [g, sources] of net.sources) {
      const max = sources.reduce((k, s) => k + wattsOf(lib.asset(s.asset)!), 0);
      const list = load.get(g) ?? [], used = list.reduce((k, i) => k + (i.on === false ? 0 : lib.asset(i.asset)!.utilities!.watts!), 0);
      wattsMax += max; wattsUsed += used;
      if (used <= max) continue;
      for (const i of list) ok.delete(i.id);      // daya turun: seluruh rangkaian padam
      issues.push({ code: 'power-overload', severity: 'warn', refs: sources.map((s) => ({ kind: 'items', id: s.id })),
        message: `Pemakaian ${used} W melebihi daya ${max} W. Matikan sebagian alat atau tambah daya.` });
    }
    if (lost.length) {
      const t = TEXT[medium], name = lib.asset(lost[0].asset)!.name, y = doc.levels[lost[0].level]?.elevation ?? 0;
      issues.push({ severity: 'warn', refs: lost.map((i) => ({ kind: 'items', id: i.id })), at: [lost[0].pos[0], y + lost[0].pos[1], lost[0].pos[2]],
        ...(net.sources.size ? { code: t.code, message: `${lost.length > 1 ? `${name} dan ${lost.length - 1} benda lain` : name} ${t.missing}` } : { code: `${t.code}-source`, message: t.source }) });
    }
    return ok;
  };
  const poweredItems = run('listrik'), wateredItems = run('air'), drainedItems = run('buangan');
  return { wattsUsed, wattsMax, poweredItems, wateredItems, drainedItems, issues };
}

/* -------------------------------------------------------------- rute otomatis */

const isGround = (l: Level) => Math.abs(l.elevation) <= 1;
const YARD_Y = -0.1;
/** Tinggi absolut jalur utama: listrik di atas pintu, pipa di bawah lantai */
function routeY(kind: RunKind, l: Level): number {
  if (kind === 'listrik') return l.elevation + l.height - 0.3;
  const depth = { air: 0.1, drainase: 0.22, sanitasi: 0.3 }[kind];
  return isGround(l) ? -depth : l.elevation - depth;
}

/**
 * Membuat jalur untuk item yang belum tersambung: menempel garis dinding, naik/turun di dinding yang segaris antar lantai,
 * dan bercabang dari jalur yang sudah ada. Hasilnya belum ditulis ke dokumen.
 */
export function autoRoute(doc: HouseDoc, lib: Pick<Lib, 'asset'>, kind: RunKind): UtilityRun[] {
  const medium = mediumOf(kind), net = network(doc, lib, medium);
  if (!net.sources.size) return [];
  const todo = net.consumers.filter((c) => {
    const g = net.groupOf(c.id), m = lib.asset(c.asset)!;
    return (g === undefined || !net.sources.has(g)) && (medium !== 'buangan' || isToilet(m) === (kind === 'sanitasi'));
  });
  if (!todo.length) return [];

  type Edge = { a: number; b: number; pts: Vec3[]; cost: number };
  const nodes: Vec3[] = [], levelOf: Level[] = [], edges: Edge[] = [], wallEdges = new Map<Id, Edge[]>();
  const addNode = (p: Vec3, l: Level) => { levelOf.push(l); return nodes.push(p) - 1; };
  const addEdge = (a: number, b: number, mid: Vec3[], weight = 1): Edge => {
    const pts = [nodes[a], ...mid, nodes[b]];
    let cost = 0;
    for (let i = 1; i < pts.length; i++) cost += Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k]));
    const e = { a, b, pts, cost: cost * weight };
    edges.push(e);
    return e;
  };
  const xz = (p: Vec3): Vec2 => [p[0], p[2]];
  /** simpul baru di dinding terdekat pada satu lantai */
  const attach = (p: Vec2, l: Level, max = Infinity): number | null => {
    let best: { e: Edge; d: number; q: Vec2; t: number } | null = null;
    for (const e of wallEdges.get(l.id) ?? []) {
      const h = closestOnSegment(p, xz(nodes[e.a]), xz(nodes[e.b]));
      if (h.dist <= max && (!best || h.dist < best.d - 1e-9)) best = { e, d: h.dist, q: h.point, t: h.t };
    }
    if (!best) return null;
    const { e, q } = best;
    for (const n of [e.a, e.b]) if (dist(xz(nodes[n]), q) < 0.01) return n;
    const n = addNode([q[0], routeY(kind, l), q[1]], l), list = wallEdges.get(l.id)!;
    edges.splice(edges.indexOf(e), 1); list.splice(list.indexOf(e), 1);
    list.push(addEdge(e.a, n, []), addEdge(n, e.b, []));
    return n;
  };

  const levels = Object.values(doc.levels).sort((a, b) => a.elevation - b.elevation);
  for (const l of levels) {
    const walls = Object.values(doc.walls).filter((w) => w.level === l.id && w.kind !== 'fence');
    const g = planarGraph(walls.map((w) => ({ id: w.id, path: wallPath(w), t: w.thickness })));
    const ids = g.nodes.map((p) => addNode([p[0], routeY(kind, l), p[1]], l));
    wallEdges.set(l.id, g.edges.map((e) => addEdge(ids[e.a], ids[e.b], [])));
  }
  for (let i = 1; i < levels.length; i++) {
    const upper = nodes.flatMap((_, n) => (levelOf[n] === levels[i] ? [n] : []));
    for (const n of upper) {
      const m = attach(xz(nodes[n]), levels[i - 1], 0.2);
      if (m !== null) addEdge(n, m, [[nodes[n][0], nodes[m][1], nodes[n][2]]]);
    }
  }
  const elbow = (a: Vec3, b: Vec3, y: number): Vec3[] => [[a[0], y, a[2]], [b[0], y, a[2]], [b[0], y, b[2]]];
  /** titik bebas (item atau simpul jalur lama) dihubungkan ke dinding terdekat */
  const plug = (p: Vec3, l: Level, hanging = false): number => {
    const n = addNode(p, l);
    for (let i = levels.indexOf(l); i >= 0; i--) {
      const w = attach(xz(p), levels[i]);
      if (w === null) continue;
      const near = dist(xz(p), xz(nodes[w])) <= 0.6, yard = isGround(l) && p[1] < l.elevation;
      addEdge(n, w, elbow(p, nodes[w], hanging ? l.elevation + l.height - 0.05 : near ? p[1] : yard ? YARD_Y : l.elevation - 0.05));
      break;
    }
    return n;
  };
  const port = (it: Item): number => {
    const m = lib.asset(it.asset)!, l = doc.levels[it.level] ?? levels[0], base = l.elevation + it.pos[1];
    const y = m.placement === 'ceiling' ? base : medium === 'buangan' ? base + 0.05 : base + Math.min(0.4, m.dims[1] / 2);
    return plug([it.pos[0], y, it.pos[2]], l, m.placement === 'ceiling');
  };

  const tree = new Set<number>(), sourceAt = new Map<number, Id>();
  for (const s of [...net.sources.values()].flat()) { const n = port(s); tree.add(n); sourceAt.set(n, s.id); }
  const old = new Map<string, Vec3>();
  for (const r of net.runs) if (net.sources.has(r.group)) for (const p of r.path) old.set(p.map((v) => v.toFixed(2)).join(), p);
  for (const p of old.values()) {
    const l = [...levels].reverse().find((k) => k.elevation <= p[1] + 0.35) ?? levels[0];
    tree.add(plug(p, l));
  }
  const goals = new Map(todo.map((c) => [port(c), c]));

  // Bagian yang terpisah (paviliun, taman tanpa dinding) dihubungkan lewat jarak terpendek
  const comp = nodes.map((_, i) => i), root = (i: number): number => { while (comp[i] !== i) i = comp[i] = comp[comp[i]]; return i; };
  for (const e of edges) comp[root(e.a)] = root(e.b);
  for (;;) {
    let best: [number, number, number] | null = null;
    const base = root(0);
    for (let i = 0; i < nodes.length; i++) if (root(i) === base) for (let j = 0; j < nodes.length; j++) if (root(j) !== base) {
      const d = dist(xz(nodes[i]), xz(nodes[j])) + 2 * Math.abs(levelOf[i].elevation - levelOf[j].elevation);
      if (!best || d < best[0]) best = [d, i, j];
    }
    if (!best) break;
    const [, i, j] = best, ground = isGround(levelOf[i]) && isGround(levelOf[j]);
    addEdge(i, j, elbow(nodes[i], nodes[j], ground ? YARD_Y : Math.max(routeY(kind, levelOf[i]), routeY(kind, levelOf[j]))), 1.5);
    comp[root(j)] = base;
  }

  const adj: Edge[][] = nodes.map(() => []);
  for (const e of edges) { adj[e.a].push(e); adj[e.b].push(e); }
  const out: UtilityRun[] = [];
  while (goals.size) {
    // Dijkstra dari seluruh jaringan yang sudah ada ke konsumen terdekat
    const cost = new Float64Array(nodes.length).fill(Infinity), via: (Edge | null)[] = nodes.map(() => null), done = new Uint8Array(nodes.length);
    for (const n of tree) cost[n] = 0;
    let goal = -1;
    for (;;) {
      let u = -1;
      for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (u < 0 || cost[i] < cost[u])) u = i;
      if (u < 0) break;
      done[u] = 1;
      if (goals.has(u)) { goal = u; break; }
      for (const e of adj[u]) { const v = e.a === u ? e.b : e.a, k = cost[u] + e.cost; if (k < cost[v]) { cost[v] = k; via[v] = e; } }
    }
    if (goal < 0) break;
    const pts: Vec3[] = [nodes[goal]];
    let n = goal;
    while (via[n]) {
      const e = via[n]!, back = e.b === n;
      pts.push(...(back ? e.pts.slice(0, -1).reverse() : e.pts.slice(1)));
      n = back ? e.a : e.b;
      tree.add(n);
    }
    const item = goals.get(goal)!, y = doc.levels[item.level]?.elevation ?? 0;
    goals.delete(goal);
    out.push({ id: newId('u'), level: item.level, kind, from: sourceAt.get(n) ?? null, to: item.id, path: tidy(pts.reverse()).map((p) => [p[0], p[1] - y, p[2]]) });
  }
  return out;
}

/** Buang titik ganda dan titik yang segaris */
function tidy(p: Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  for (const q of p) {
    const a = out.at(-2), b = out.at(-1);
    if (b && Math.hypot(q[0] - b[0], q[1] - b[1], q[2] - b[2]) < 1e-4) continue;
    if (a && b && distToPath(b, [a, q]) < 1e-4) out.pop();
    out.push(q);
  }
  return out;
}
