import { cp, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const path = (p) => fileURLToPath(new URL(p, root));
await mkdir(path('vendor/three'), { recursive: true });
await mkdir(path('vendor/manifold'), { recursive: true });
await cp(path('node_modules/three/build'), path('vendor/three/build'), { recursive: true });
await cp(path('node_modules/three/examples/jsm/controls'), path('vendor/three/controls'), { recursive: true });
await copyFile(path('node_modules/three/LICENSE'), path('vendor/three/LICENSE'));
for (const name of ['manifold.js', 'manifold.wasm']) {
  await copyFile(path('node_modules/manifold-3d/' + name), path('vendor/manifold/' + name));
}
await copyFile(path('node_modules/manifold-3d/LICENSE'), path('vendor/manifold/LICENSE'));
console.log('Local 3D libraries copied. The app does not use a CDN.');
