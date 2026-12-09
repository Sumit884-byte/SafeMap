import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// Generates dist/sw.js from src/sw-template.js with the list of built files to precache.
function serviceWorkerPlugin() {
  let outDir = 'dist';
  return {
    name: 'safemap-service-worker',
    apply: 'build',
    configResolved(config) { outDir = config.build.outDir; },
    closeBundle() {
      const root = path.resolve(outDir);
      const files = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else files.push('/' + path.relative(root, full).split(path.sep).join('/'));
        }
      };
      walk(root);
      // The big country outline file is cached on first use instead of at install
      const precache = ['/', ...files.filter(f => f !== '/sw.js' && f !== '/data/world.geojson')];
      const version = Date.now().toString(36);
      const template = fs.readFileSync(path.resolve('src/sw-template.js'), 'utf8');
      fs.writeFileSync(path.join(root, 'sw.js'), template.replace('__PRECACHE__', JSON.stringify(precache)).replace('__VERSION__', version));
    }
  };
}

export default defineConfig({
  plugins: [serviceWorkerPlugin()],
  server: {
    port: 5173,
    host: true,
    // In development the API runs separately: npm run dev:server
    proxy: { '/api': 'http://localhost:8787' }
  },
  build: {
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        // Keep big, rarely-changing libraries and data in their own cacheable files
        codeSplitting: {
          groups: [
            { name: 'leaflet', test: /node_modules[\\/]leaflet/ },
            { name: 'country-data', test: /global-countries\.json|src[\\/]data\.js/ }
          ]
        }
      }
    }
  }
});
