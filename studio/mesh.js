// Renderer-independent model data, validation, brush operations and STL encoding.
import { textConfig } from './text-config.js';
import { validateRingSources } from './ring-config.js';
export const LIMITS = Object.freeze({ vertices: 90000, triangles: 180000, parts: 48, coordinate: 10000 });
export const identity = () => ({ position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
export const clone = value => structuredClone(value);
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const finite = n => typeof n === 'number' && Number.isFinite(n);
export function requireNumber(n, min, max, name) {
  if (!finite(n) || n < min || n > max) throw new Error(`${name} must be between ${min} and ${max}.`);
  return n;
}
export function validateTransform(t) {
  if (!t) throw new Error('Missing transform.');
  for (const key of ['position', 'rotation', 'scale']) {
    if (!Array.isArray(t[key]) || t[key].length !== 3) throw new Error('Invalid transform.');
    t[key].forEach(n => requireNumber(n, key === 'scale' ? 0.001 : -LIMITS.coordinate, key === 'scale' ? 1000 : LIMITS.coordinate, key));
  }
}
export function validateMeshData(mesh) {
  if (!mesh || !Array.isArray(mesh.positions) || !Array.isArray(mesh.indices)) throw new Error('Invalid mesh data.');
  const { positions: p, indices: t } = mesh;
  if (p.length < 12 || p.length % 3 || t.length < 12 || t.length % 3 || p.length / 3 > LIMITS.vertices || t.length / 3 > LIMITS.triangles) throw new Error('Mesh is empty, malformed, or exceeds the editing limit.');
  if (p.some(n => !finite(n) || Math.abs(n) > LIMITS.coordinate)) throw new Error('Mesh has invalid or out-of-range coordinates.');
  if (t.some(n => !Number.isInteger(n) || n < 0 || n >= p.length / 3)) throw new Error('Mesh has invalid triangle indices.');
}
export function transformPoint(point, t) {
  let [x, y, z] = point.map((v, i) => v * t.scale[i]);
  const [a, b, c] = t.rotation.map(v => v * Math.PI / 180);
  // Matches Three.js Euler XYZ: column vectors are rotated Z, then Y, then X.
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  return [x + t.position[0], y + t.position[1], z + t.position[2]];
}
export function worldMesh(part) {
  validateTransform(part.transform);
  const p = part.mesh.positions;
  const positions = [];
  for (let i = 0; i < p.length; i += 3) positions.push(...transformPoint(p.slice(i, i + 3), part.transform));
  const mesh = { positions, indices: [...part.mesh.indices] };
  validateMeshData(mesh);
  return mesh;
}
export function bounds(mesh) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  mesh.positions.forEach((v, i) => { const a = i % 3; min[a] = Math.min(min[a], v); max[a] = Math.max(max[a], v); });
  return { min, max, size: max.map((v, i) => v - min[i]), center: max.map((v, i) => (v + min[i]) / 2) };
}
export function meshStats(mesh) {
  validateMeshData(mesh);
  const p = mesh.positions, t = mesh.indices, edges = new Map();
  const parent = Array.from({ length: p.length / 3 }, (_, i) => i);
  const root = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  let volume = 0, area = 0, degenerate = 0;
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = t.slice(i, i + 3);
    const A = p.slice(a * 3, a * 3 + 3), B = p.slice(b * 3, b * 3 + 3), C = p.slice(c * 3, c * 3 + 3);
    const u = B.map((v, j) => v - A[j]), v = C.map((n, j) => n - A[j]);
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const magnitude = Math.hypot(...cross); area += magnitude / 2;
    if (magnitude < 1e-9) degenerate++;
    volume += (A[0] * (B[1] * C[2] - B[2] * C[1]) + A[1] * (B[2] * C[0] - B[0] * C[2]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = u < v ? `${u}:${v}` : `${v}:${u}`;
      const edge = edges.get(key) || { count: 0, direction: 0 };
      edge.count++; edge.direction += u < v ? 1 : -1; edges.set(key, edge);
      parent[root(u)] = root(v);
    }
  }
  let boundary = 0, nonmanifold = 0, inconsistent = 0;
  for (const e of edges.values()) { if (e.count === 1) boundary++; if (e.count > 2) nonmanifold++; if (e.count === 2 && e.direction !== 0) inconsistent++; }
  const components = new Set(t.map(root)).size;
  return { ...bounds(mesh), vertices: p.length / 3, triangles: t.length / 3, volume, area, boundary, nonmanifold, inconsistent, degenerate, components, closed: !boundary && !nonmanifold && !inconsistent && !degenerate && volume > 1e-6 };
}
export function adjacency(mesh) {
  const sets = Array.from({ length: mesh.positions.length / 3 }, () => new Set());
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = mesh.indices.slice(i, i + 3);
    sets[a].add(b).add(c); sets[b].add(a).add(c); sets[c].add(a).add(b);
  }
  return sets.map(s => [...s]);
}
export function vertexNormals(mesh) {
  const p = mesh.positions, out = new Float64Array(p.length);
  for (let k = 0; k < mesh.indices.length; k += 3) {
    const [a, b, c] = mesh.indices.slice(k, k + 3).map(v => v * 3);
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const a0 of [a, b, c]) for (let d = 0; d < 3; d++) out[a0 + d] += n[d];
  }
  for (let i = 0; i < out.length; i += 3) { const n = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; for (let d = 0; d < 3; d++) out[i + d] /= n; }
  return out;
}
// Brush follows connected surface edges, preventing a stroke from jumping to a separate shell.
export function sculpt(mesh, { point, seeds, radius, strength, mode, delta = [0, 0, 0] }, neighbors = adjacency(mesh)) {
  requireNumber(radius, 0.1, 1000, 'Brush radius'); requireNumber(strength, 0.01, 1, 'Brush strength');
  if (!['push', 'pull', 'engrave', 'emboss', 'smooth', 'grab', 'flatten', 'sand', 'grind'].includes(mode)) throw new Error('Unknown brush.');
  const p = mesh.positions, before = [...p], normals = vertexNormals(mesh);
  const normal = seeds.reduce((n,i)=>n.map((v,d)=>v+normals[i*3+d]),[0,0,0]);
  const normalLength = Math.hypot(...normal) || 1; for(let d=0;d<3;d++)normal[d]/=normalLength;
  const distances = new Float64Array(p.length / 3).fill(Infinity), queue = [];
  for (const i of seeds) { distances[i] = distance(point, p.slice(3 * i, 3 * i + 3)); queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]; if (distances[i] > radius) continue;
    for (const j of neighbors[i]) {
      const d = distances[i] + distance(p.slice(3 * i, 3 * i + 3), p.slice(3 * j, 3 * j + 3));
      if (d < radius && d + 1e-6 < distances[j]) { distances[j] = d; queue.push(j); }
    }
  }
  let changed = 0;
  for (let i = 0; i < distances.length; i++) {
    if (distances[i] >= radius) continue;
    const f = (1 - (distances[i] / radius) ** 2) ** 2;
    for (let d = 0; d < 3; d++) {
      let displacement;
      if (mode === 'smooth') displacement = (neighbors[i].reduce((s, j) => s + before[j * 3 + d], 0) / neighbors[i].length - before[i * 3 + d]) * strength * 0.5;
      else if (mode === 'sand' || mode === 'grind') { const smoothing=(neighbors[i].reduce((s,j)=>s+before[j*3+d],0)/neighbors[i].length-before[i*3+d])*strength*.5; displacement=smoothing-normals[i*3+d]*radius*strength*(mode==='sand'?.004:.025); }
      else if (mode === 'grab') displacement = delta[d] * strength;
      else if (mode === 'flatten') displacement = -normal[d] * normal.reduce((s,n,j)=>s+n*(before[i*3+j]-point[j]),0) * strength;
      // Engrave and Emboss are named, printable-mesh tools rather than texture effects.
      // Their connected-surface falloff keeps each stroke local to the selected shell.
      else displacement = normals[i * 3 + d] * radius * strength * 0.055 * ((mode === 'push' || mode === 'engrave') ? -1 : 1);
      p[i * 3 + d] = before[i * 3 + d] + displacement * f;
    }
    changed++;
  }
  return changed;
}
export function encodeSTL(mesh, { placeOnBed = true } = {}) {
  const stats = meshStats(mesh);
  if (!stats.closed) throw new Error('Export blocked: the mesh must have closed, consistently oriented, non-degenerate triangles.');
  const buffer = new ArrayBuffer(84 + mesh.indices.length / 3 * 50), view = new DataView(buffer);
  const header = new TextEncoder().encode('Blueprint Caddy 3D | millimeters | inspect and slice before printing');
  new Uint8Array(buffer, 0, header.length).set(header); view.setUint32(80, mesh.indices.length / 3, true);
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const pts = mesh.indices.slice(i, i + 3).map(v => mesh.positions.slice(v * 3, v * 3 + 3));
    const [a, b, c] = pts, u = b.map((v, j) => v - a[j]), v = c.map((n, j) => n - a[j]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n);
    let offset = 84 + i / 3 * 50;
    for (const value of n.map(x => x / len)) { view.setFloat32(offset, value, true); offset += 4; }
    for (const pt of pts) for (let d = 0; d < 3; d++) { view.setFloat32(offset, pt[d] - (placeOnBed && d === 2 ? stats.min[2] : 0), true); offset += 4; }
    view.setUint16(offset, 0, true);
  }
  return buffer;
}
export function validateProject(input) {
  if (input?.format !== 'blueprint-caddy-3d' || input.version !== 1 || !Array.isArray(input.parts) || input.parts.length > LIMITS.parts) throw new Error('This is not a supported Blueprint Caddy 3D project.');
  if (typeof input.title !== 'string' || input.title.length > 80) throw new Error('Invalid project title.');
  validateRingSources(input.ringSources);
  const ids = new Set(); let triangles = 0;
  for (const p of input.parts) {
    if (typeof p.id !== 'string' || ids.has(p.id) || typeof p.name !== 'string' || p.name.length > 100) throw new Error('Invalid part identity.');
    ids.add(p.id); validateTransform(p.transform); validateMeshData(p.mesh); triangles += p.mesh.indices.length / 3;
    worldMesh(p);
    if (!/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Invalid part color.');
    if (p.textSource !== undefined) textConfig(p.textSource);
  }
  if (triangles > 400000) throw new Error('Project exceeds the 400,000 triangle editing limit.');
  if (input.reference) {
    const r = input.reference;
    if (typeof r.data !== 'string' || r.data.length > 14000000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(r.data)) throw new Error('Invalid reference image.');
    requireNumber(r.width, 0.1, 1000, 'Reference width'); requireNumber(r.aspect, 0.01, 100, 'Reference aspect'); requireNumber(r.opacity, 0, 1, 'Reference opacity');
    if (!['XY', 'XZ', 'YZ'].includes(r.plane)) throw new Error('Invalid reference plane.');
    if (!Array.isArray(r.center) || r.center.length !== 2) throw new Error('Invalid reference position.');
    r.center.forEach(n => requireNumber(n, -1000, 1000, 'Reference position'));
  }
  if (input.sketch) {
    const s = input.sketch;
    if (!['XY', 'XZ', 'YZ'].includes(s.plane) || !Array.isArray(s.points) || s.points.length > 256) throw new Error('Invalid sketch.');
    for (const p of s.points) { if (!Array.isArray(p) || p.length !== 2) throw new Error('Invalid sketch point.'); p.forEach(n => requireNumber(n, -1000, 1000, 'Sketch point')); }
    requireNumber(s.depth, 0.1, 1000, 'Extrusion depth');
  }
  return clone(input);
}
export class History {
  constructor(limit = 40 * 1024 * 1024) { this.limit = limit; this.past = []; this.future = []; }
  push(state) { const text = JSON.stringify(state); if (this.past.at(-1) === text) return; this.past.push(text); this.future = []; while (this.past.length > 1 && this.past.reduce((s, v) => s + v.length * 2, 0) > this.limit) this.past.shift(); }
  undo(current) { if (!this.past.length) return null; this.future.push(JSON.stringify(current)); return JSON.parse(this.past.pop()); }
  redo(current) { if (!this.future.length) return null; this.past.push(JSON.stringify(current)); return JSON.parse(this.future.pop()); }
  clear() { this.past = []; this.future = []; }
}
