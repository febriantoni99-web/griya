/** Pemadatan petak menjadi teks: nilai (36-an) + jumlah berulang, dipisah koma untuk nilai besar. */

/** Peta bernilai kecil 0..9: "0x1200" menjadi deret `digit` + `*jumlah` */
export function packGrid(a: Uint8Array): string {
  let out = '';
  for (let i = 0; i < a.length;) { let n = 1; while (i + n < a.length && a[i + n] === a[i]) n++; out += String.fromCharCode(65 + a[i]) + (n > 1 ? n : ''); i += n; }
  return out;
}
export function unpackGrid(t: string, size: number, max: number): Uint8Array | null {
  const out = new Uint8Array(size);
  let i = 0, at = 0;
  while (at < t.length) {
    const v = t.charCodeAt(at++) - 65;
    let n = 0, digits = 0;
    while (at < t.length && t.charCodeAt(at) >= 48 && t.charCodeAt(at) <= 57 && digits < 6) { n = n * 10 + t.charCodeAt(at++) - 48; digits++; }
    if (!digits) n = 1;
    if (v < 0 || v > max || n < 1 || i + n > size) return null;
    out.fill(v, i, i + n);
    i += n;
  }
  return i === size ? out : null;
}
/** Peta 0..100: dua digit 36-an per nilai, dengan ulangan `.jumlah.` */
export function packField(a: Uint8Array): string {
  let out = '';
  for (let i = 0; i < a.length;) {
    let n = 1; while (i + n < a.length && a[i + n] === a[i]) n++;
    const v = (a[i] < 36 ? '0' : '') + a[i].toString(36);
    out += n > 3 ? `${v}.${n}.` : v.repeat(n);
    i += n;
  }
  return out;
}
export function unpackField(t: string, size: number): Uint8Array | null {
  const out = new Uint8Array(size);
  let i = 0, at = 0;
  while (at < t.length) {
    const s = t.slice(at, at + 2);
    if (!/^[0-9a-z]{2}$/.test(s)) return null;
    const v = parseInt(s, 36);
    at += 2;
    let n = 1;
    if (t[at] === '.') { const e = t.indexOf('.', at + 1), q = e > 0 ? t.slice(at + 1, e) : ''; if (!/^\d{1,5}$/.test(q)) return null; n = Number(q); at = e + 1; }
    if (v > 100 || n < 1 || i + n > size) return null;
    out.fill(v, i, i + n);
    i += n;
  }
  return i === size ? out : null;
}

/* ------------------------------------------------------------------ tanda periksa */
export class Hash {
  private h = 0x811c9dc5;
  int(v: number): this { this.h = Math.imul(this.h ^ (v | 0), 0x01000193); this.h ^= this.h >>> 15; return this; }
  /** pecahan dan uang besar: bagian bulat per 2^20, lalu perseribuan */
  num(v: number): this { return this.int(Math.floor(v / 1048576)).int(Math.floor((v - Math.floor(v / 1048576) * 1048576) * 1000)); }
  str(s: string): this { for (let i = 0; i < s.length; i++) this.h = Math.imul(this.h ^ s.charCodeAt(i), 0x01000193); return this.int(s.length); }
  bytes(a: Uint8Array): this { let h = this.h; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 0x01000193); this.h = h; return this; }
  done(): number { return this.h >>> 0; }
}
