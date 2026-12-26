/** Gambar kendaraan (satu BatchedMesh dengan material atlas) dan cahaya lampunya (satu mesh aditif). */
import * as THREE from 'three';
import type { Id } from '../../../contracts';
import type { CityAtlas } from '../atlas';

const CAT = ['#f2f1ed', '#d9dcde', '#8d9297', '#2b2d31', '#a3262b', '#24466e', '#c9b891', '#3f5d46', '#e9e4d6', '#5e6a76', '#7a2230', '#d5a33a', '#f6f6f4', '#1f2023', '#4b7d99', '#b7bcc0'].map((c) => new THREE.Color(c));
interface Model { geo: number[]; besar: number }

export class Armada {
  readonly mesh: THREE.BatchedMesh;
  private readonly model = new Map<Id, Model | null>();          // null = sedang dimuat
  private readonly gagal = new Map<Id, Id>();
  private readonly geoOf: Int32Array; private readonly warnaOf: Int32Array; private readonly tampil: Uint8Array;

  private pakai = 0; private at = 0;
  private verts = 0; private idx = 0; private roomV = 60_000; private roomI = 150_000;
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ'); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3(1, 1, 1);
  segitiga = 0;
  private readonly tris: number[] = [];
  private mati = false;

  constructor(private readonly atlas: CityAtlas, readonly kapasitas: number, private readonly pengganti: (id: Id) => Id) {
    this.mesh = new THREE.BatchedMesh(kapasitas, this.roomV, this.roomI, atlas.material('batch'));
    this.mesh.name = 'kendaraan_kota';
    this.mesh.frustumCulled = false; this.mesh.sortObjects = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.raycast = () => {};
    this.geoOf = new Int32Array(kapasitas).fill(-1); this.warnaOf = new Int32Array(kapasitas).fill(-1); this.tampil = new Uint8Array(kapasitas);
  }
  /** Muat model bila belum; kembalikan bila sudah siap. */
  private ambil(id: Id): Model | null {
    id = this.gagal.get(id) ?? id;
    const ada = this.model.get(id);
    if (ada !== undefined) return ada;
    this.model.set(id, null);
    void this.atlas.bake(id).then((lods) => {
      if (this.mati) return;
      if (lods[0].userData.placeholder && this.pengganti(id) !== id) { this.gagal.set(id, this.pengganti(id)); this.model.delete(id); return; }
      const V = lods.reduce((n, g) => n + g.getAttribute('position').count, 0), I = lods.reduce((n, g) => n + g.index!.count, 0);
      if (this.verts + V > this.roomV || this.idx + I > this.roomI) { this.roomV = Math.max(Math.ceil(this.roomV * 1.6), this.verts + V); this.roomI = Math.max(Math.ceil(this.roomI * 1.6), this.idx + I); this.mesh.setGeometrySize(this.roomV, this.roomI); }
      this.verts += V; this.idx += I;
      this.model.set(id, { geo: lods.map((g) => { const k = this.mesh.addGeometry(g); this.tris[k] = g.index!.count / 3; return k; }), besar: lods[0].boundingSphere?.radius ?? 3 });
    }).catch((e) => { console.warn(`Kendaraan '${id}' gagal dimuat`, e); if (this.pengganti(id) !== id) { this.gagal.set(id, this.pengganti(id)); this.model.delete(id); } });
    return null;
  }
  mulai(): void { this.at = 0; this.segitiga = 0; }
  /** Tambah satu kendaraan pada gambar ini; `jarak` = meter ke kamera. */
  tulis(id: Id, x: number, y: number, z: number, h: number, warna: number, jarak: number, skala = 1, miring = 0, guling = 0): void {
    if (this.at >= this.kapasitas) return;
    const m = this.ambil(id);
    if (!m) return;
    const i = this.at++;
    if (i >= this.pakai) { this.mesh.addInstance(m.geo[0]); this.pakai++; this.tampil[i] = 1; this.geoOf[i] = m.geo[0]; }
    const lod = Math.min(m.geo.length - 1, jarak < m.besar * 9 ? 0 : jarak < m.besar * 34 ? 1 : 2), g = m.geo[lod];
    if (this.geoOf[i] !== g) { this.geoOf[i] = g; this.mesh.setGeometryIdAt(i, g); }
    const w = warna % CAT.length;
    if (this.warnaOf[i] !== w) { this.warnaOf[i] = w; this.mesh.setColorAt(i, CAT[w]); }
    if (!this.tampil[i]) { this.tampil[i] = 1; this.mesh.setVisibleAt(i, true); }
    this.q.setFromEuler(this.e.set(miring, h, guling));
    this.mesh.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q, this.s.setScalar(skala)));
    this.segitiga += this.tris[g] ?? 0;
  }
  selesai(): void {
    for (let i = this.at; i < this.pakai; i++) if (this.tampil[i]) { this.tampil[i] = 0; this.mesh.setVisibleAt(i, false); }
    this.mesh.visible = this.at > 0;

  }
  get jumlah(): number { return this.at; }
  dispose(): void { this.mati = true; this.mesh.dispose(); }
}

/** Titik cahaya menghadap kamera dan kolam cahaya di aspal, semuanya satu gambar. */
export class Cahaya {
  readonly mesh: THREE.Mesh;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly a: THREE.InstancedBufferAttribute; private readonly b: THREE.InstancedBufferAttribute;
  private n = 0;
  constructor(readonly kapasitas: number) {
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(kapasitas * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(kapasitas * 4), 4);
    for (const k of [this.a, this.b]) k.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('cTempat', this.a); this.geometry.setAttribute('cWarna', this.b);
    this.geometry.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      name: 'cahaya_kendaraan', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      // cWarna.w: >= 10 berarti kolam di tanah dengan arah w - 20
      vertexShader: /* glsl */`
        attribute vec4 cTempat, cWarna; varying vec2 vU; varying vec3 vC;
        void main() {
          vU = position.xy; vC = cWarna.rgb;
          vec4 mv;
          if ( cWarna.w > 9.0 ) {
            float h = cWarna.w - 20.0, s = sin( h ), c = cos( h );
            vec2 p = vec2( position.x * cTempat.w * 0.5, position.y * cTempat.w );
            mv = modelViewMatrix * vec4( cTempat.xyz + vec3( c * p.x + s * p.y, 0.0, -s * p.x + c * p.y ), 1.0 );
          } else {
            mv = modelViewMatrix * vec4( cTempat.xyz, 1.0 );
            float d = -mv.z;
            mv.xy += position.xy * max( cTempat.w, d * 0.0022 );
            mv.z += 0.35;
            vC *= mix( 1.0, 0.55, smoothstep( 150.0, 500.0, d ) );
          }
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vU; varying vec3 vC;
        void main() { float d = 1.0 - min( 1.0, length( vU ) ); gl_FragColor = vec4( vC * d * d, 1.0 ); }`,
    });
    this.mesh = new THREE.Mesh(this.geometry, mat);
    this.mesh.name = 'cahaya_kendaraan'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
    this.mesh.raycast = () => {};
  }
  mulai(): void { this.n = 0; }
  titik(x: number, y: number, z: number, ukuran: number, r: number, g: number, b: number, arah = 0): void {
    if (this.n >= this.kapasitas) return;
    const k = this.n++ * 4, A = this.a.array as Float32Array, B = this.b.array as Float32Array;
    A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = ukuran; B[k] = r; B[k + 1] = g; B[k + 2] = b; B[k + 3] = arah;
  }
  selesai(): void {
    this.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (this.n) for (const k of [this.a, this.b]) { k.clearUpdateRanges(); k.addUpdateRange(0, this.n * 4); k.needsUpdate = true; }
  }
  dispose(): void { this.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
