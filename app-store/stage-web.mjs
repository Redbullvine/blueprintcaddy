import { cp, mkdir, rm } from 'node:fs/promises';

const repo = new URL('../', import.meta.url);
const bundle = new URL('./www/', import.meta.url);
const files = [
  'index.html', 'home.css', 'styles.css', 'app.js',
  'studio.html', 'photo-to-sketch.html', 'photo-to-sketch.js', 'photo-to-sketch.css',
  'manifest.webmanifest', 'studio', 'lib', 'modules', 'assets/templates', 'assets/icons', 'samples',
  'examples/sketch-reference.png', 'THIRD-PARTY-NOTICES.txt',
  'vendor/fonts', 'vendor/manifold',
  'vendor/three/LICENSE', 'vendor/three/build/three.core.js', 'vendor/three/build/three.module.js',
  'vendor/three/controls/OrbitControls.js', 'vendor/three/controls/TransformControls.js'
];

await rm(bundle, { recursive: true, force: true });
await mkdir(bundle, { recursive: true });
await Promise.all(files.map(file => cp(new URL(file, repo), new URL(file, bundle), { recursive: true })));
console.log('Staged Blueprint Caddy web assets in app-store/www.');
