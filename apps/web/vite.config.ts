/**
 * Vite: servidor de desarrollo con recarga al instante y compilación para producción.
 *
 * En desarrollo, /api va a la API en el puerto 3000: el navegador ve un solo origen,
 * así la cookie de sesión (SameSite=Strict) funciona igual que en producción, donde
 * la API sirve esta misma interfaz compilada.
 */
import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';

const API = process.env.API_URL ?? 'http://127.0.0.1:3000';

export default defineConfig({
  plugins: [react()],
  /* El motor se usa desde su código TypeScript: no hace falta compilarlo antes */
  resolve: { conditions: ['source', ...defaultClientConditions] },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: API, changeOrigin: false } },
  },
  preview: { port: 4173, proxy: { '/api': { target: API } } },
  build: { outDir: 'dist', sourcemap: true, chunkSizeWarningLimit: 900 },
});
