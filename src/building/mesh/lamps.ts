/** Kumpulan lampu nyata berjumlah tetap; dipinjamkan ke lampu item terdekat kamera. Jumlah tetap = shader tidak dikompilasi ulang. */
import * as THREE from 'three';
import type { Quality } from '../../contracts';

export interface LampSource { pos: THREE.Vector3; color: THREE.Color; candela: number; range: number; lit: boolean; visible: boolean }
interface Slot { light: THREE.PointLight; src: LampSource | null; next: LampSource | null; k: number }
const COUNT: Record<Quality, number> = { low: 2, medium: 4, high: 6, ultra: 8 };

export class LampPool {
  readonly root = new THREE.Group();
  private slots: Slot[] = [];
  private clock = 0;
  private quality: Quality | null = null;
  constructor() { this.root.name = 'lampu'; }

  private resize(q: Quality): void {
    this.quality = q;
    this.dispose();
    this.slots = Array.from({ length: COUNT[q] }, () => {
      const light = new THREE.PointLight('#ffffff', 0, 6, 1.6);
      this.root.add(light);
      return { light, src: null, next: null, k: 0 };
    });
  }

  update(dt: number, camera: THREE.Vector3, sources: LampSource[], night: boolean, q: Quality): void {
    if (q !== this.quality) this.resize(q);
    if ((this.clock -= dt) <= 0) { this.clock = 0.2; this.assign(camera, sources); }
    for (const s of this.slots) {
      const stay = s.src !== null && s.src === s.next && s.src.lit && s.src.visible;
      s.k = Math.max(0, Math.min(1, s.k + (stay ? dt : -dt) * 5));
      if (!stay && s.k === 0) {
        s.src = s.next;
        if (s.src) { s.light.color.copy(s.src.color); s.light.distance = s.src.range; }
      }
      if (s.src) { s.light.position.copy(s.src.pos); s.light.intensity = s.src.candela * s.k * (night ? 1 : 0.3); } else s.light.intensity = 0;
    }
  }
  private assign(camera: THREE.Vector3, sources: LampSource[]): void {
    // yang sedang dipakai mendapat keunggulan jarak supaya tidak bertukar bolak-balik
    const held = new Set(this.slots.map((s) => s.next));
    const best = sources.filter((s) => s.lit && s.visible).map((s) => ({ s, d: s.pos.distanceTo(camera) * (held.has(s) ? 0.8 : 1) }))
      .sort((a, b) => a.d - b.d).slice(0, this.slots.length).map((x) => x.s);
    const fresh = best.filter((s) => !held.has(s));
    for (const s of this.slots) if (!s.next || !best.includes(s.next)) s.next = fresh.shift() ?? null;
  }
  dispose(): void {
    for (const s of this.slots) { s.light.removeFromParent(); s.light.dispose(); }
    this.slots = [];
  }
}
