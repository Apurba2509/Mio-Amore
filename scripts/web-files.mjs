/** The browser version of the map draws its tiles in a helper of its own, which has to be served as a file. Run after every install. */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';

const from = 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs';
if (existsSync(from)) {
  mkdirSync('public', { recursive: true });
  copyFileSync(from, 'public/map-worker.mjs');
  console.log('map worker: ready for the browser');
}
