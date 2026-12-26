/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Saat dev, Vite menyajikan /assets/** langsung dari root. Saat build, hanya aset runtime yang disalin (tanpa .blend). */
const RUNTIME_ASSETS = ['game-glb', 'textures', 'thumbnails', 'metadata', 'saves'];

function copyRuntimeAssets(): Plugin {
  return {
    name: 'griya-copy-assets',
    apply: 'build',
    closeBundle() {
      for (const dir of RUNTIME_ASSETS) {
        const from = resolve('assets', dir);
        if (!existsSync(from)) continue;
        const to = resolve('dist/assets', dir);
        mkdirSync(to, { recursive: true });
        cpSync(from, to, { recursive: true });
      }
      // berkas versi web: bisa dipasang, dan daftar isi untuk bermain tanpa internet
      if (!existsSync('web')) return;
      cpSync('web', 'dist', { recursive: true });
      const berkas: string[] = [], jelajah = (d: string) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) jelajah(p); else if (!/(^|\/)(sw\.js|luring\.json)$/.test(p)) berkas.push(p.slice('dist/'.length)); } };
      jelajah('dist');
      berkas.sort();
      const h = createHash('sha256');
      for (const f of berkas) h.update(f).update(/\.(js|css|html|json)$/.test(f) ? readFileSync(`dist/${f}`) : String(statSync(`dist/${f}`).size));
      const versi = h.digest('hex').slice(0, 12);
      writeFileSync('dist/luring.json', JSON.stringify({ versi, ukuran: berkas.reduce((n, f) => n + statSync(`dist/${f}`).size, 0), berkas: ['./', ...berkas] }));
      writeFileSync('dist/sw.js', readFileSync('web/sw.js', 'utf8').replace("griya-VERSI'", `griya-${versi}'`));
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [copyRuntimeAssets()],
  server: {
    port: 5173,
    strictPort: true,
    hmr: false, // banyak penulis sekaligus; muat ulang halaman secara manual
    watch: { ignored: ['**/assets/**', '**/scripts/**', '**/docs/**', '**/tests/**'] },
  },
  preview: { port: 4173, strictPort: true },
  build: {
    assetsDir: 'app',
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', pool: 'threads', maxWorkers: 2 },
});
