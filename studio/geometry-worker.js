import { createGeometryEngine } from './geometry.js';
const engine = createGeometryEngine();
self.onmessage = async ({ data: { id, command, payload } }) => {
  try {
    const result = command === 'ready' ? (await engine, true) : (await engine).execute(command, payload);
    self.postMessage({ id, result }, result?.stl ? [result.stl] : []);
  } catch (error) { self.postMessage({ id, error: error.message || String(error) }); }
};
