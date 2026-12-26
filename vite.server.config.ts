import { defineConfig } from 'vite';

/** Server main bersama: satu berkas dist-server/server.mjs tanpa ketergantungan pada node_modules. */
export default defineConfig({
  publicDir: false,
  ssr: { target: 'node', noExternal: true },
  build: {
    ssr: 'server/server.ts',
    outDir: 'dist-server',
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    rollupOptions: { output: { format: 'es', entryFileNames: 'server.mjs', codeSplitting: false } },
  },
});
