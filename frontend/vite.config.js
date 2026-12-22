import { resolve } from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const APP_ROUTE_RE =
  /^\/(login|signup|register|dashboard|files(\/.*)?|shared|members|activity|analytics|settings)\/?(\?.*)?$/;

function campusdriveAppRoutesPlugin() {
  const rewrite = (req, _res, next) => {
    if (req.url && APP_ROUTE_RE.test(req.url)) {
      req.url = '/app.html';
    }
    next();
  };
  return {
    name: 'campusdrive-app-routes',
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

export default defineConfig({
  plugins: [react(), campusdriveAppRoutesPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      // Match ONLY public share link tokens (/s/<token>), NOT /src/*, /shared, or /settings
      '^/s/[A-Za-z0-9_-]{16,}(?:\\?|$)': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        app: resolve(__dirname, 'app.html'),
      },
    },
  },
});
