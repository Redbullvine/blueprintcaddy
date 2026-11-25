import Module from '../vendor/manifold/manifold.js';
import { LIMITS, requireNumber, validateMeshData, worldMesh, meshStats, encodeSTL, sculpt, adjacency, identity } from './mesh.js';
import { buildSolid } from './solid-library.js';
import { buildTemplate } from './templates.js';
import { buildText, textPreview } from './text-geometry.js';
import { buildAeroMini } from './aero-mini.js';
import { buildClassRing } from './class-ring.js';

export async function createGeometryEngine() {
  const wasm = await Module(); wasm.setup();
  const { Manifold, CrossSection, Mesh } = wasm;
  function extract(solid) {
    if (solid.status() !== 'NoError') throw new Error(`Geometry operation failed: ${solid.status()}`);
    if (solid.isEmpty()) throw new Error('The operation produced an empty solid. Check that the parts overlap.');
    if (solid.numTri() > LIMITS.triangles) throw new Error('Result is too dense. Use a larger mesh spacing or fewer parts.');
    const raw = solid.getMesh(), positions = [], indices = [], unique = new Map(), remap = [];
    // Collapse property seams into shared position vertices for topology and sculpting.
    for (let i = 0; i < raw.vertProperties.length; i += raw.numProp) {
      const p = Array.from(raw.vertProperties.slice(i, i + 3));
      const key = p.join(',');
      if (!unique.has(key)) { unique.set(key, positions.length / 3); positions.push(...p); }
      remap.push(unique.get(key));
    }
    for (const i of raw.triVerts) indices.push(remap[i]);
    const mesh = { positions, indices }; validateMeshData(mesh); return mesh;
  }
  function fromMesh(data) {
    validateMeshData(data);
    const solid = new Manifold(new Mesh({ numProp: 3, vertProperties: Float32Array.from(data.positions), triVerts: Uint32Array.from(data.indices) }));
    if (solid.status() !== 'NoError') { const error = solid.status(); solid.delete(); throw new Error(`Mesh cannot be used as a solid: ${error}. Undo the last edit or inspect the geometry.`); }
    return solid;
  }
  function primitive(args) {
    let solid;
    try { solid=buildSolid(Manifold,args);return extract(solid); }
    finally { solid?.delete(); }
  }
  function extrude({ points, depth, plane = 'XY' }) {
    requireNumber(depth, 0.1, 1000, 'Extrusion depth');
    if (!Array.isArray(points) || points.length < 3 || points.length > 256 || points.some(p => !Array.isArray(p) || p.length !== 2 || p.some(v => !Number.isFinite(v) || Math.abs(v) > 1000))) throw new Error('Draw a closed profile with at least three points.');
    // Reject self-intersections instead of silently interpreting an ambiguous outline.
    const orient = (a, b, c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
    for (let i = 0; i < points.length; i++) for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue;
      const a = points[i], b = points[(i+1)%points.length], c = points[j], d = points[(j+1)%points.length];
      if (orient(a,b,c)*orient(a,b,d) <= 0 && orient(c,d,a)*orient(c,d,b) <= 0 && Math.max(Math.min(a[0],b[0]),Math.min(c[0],d[0])) <= Math.min(Math.max(a[0],b[0]),Math.max(c[0],d[0])) && Math.max(Math.min(a[1],b[1]),Math.min(c[1],d[1])) <= Math.min(Math.max(a[1],b[1]),Math.max(c[1],d[1]))) throw new Error('The outline crosses or touches itself. Move a point before extruding.');
    }
    let area = 0; points.forEach((a, i) => { const b = points[(i + 1) % points.length]; area += a[0] * b[1] - b[0] * a[1]; });
    if (Math.abs(area) < 0.01) throw new Error('The outline needs a nonzero area.');
    let cross, solid, rotated;
    try {
      cross = new CrossSection([area < 0 ? [...points].reverse() : points]); solid = cross.extrude(depth);
      if (plane === 'XZ') rotated = solid.rotate([90, 0, 0]);
      else if (plane === 'YZ') rotated = solid.rotate([90, 0, 90]);
      else if (plane !== 'XY') throw new Error('Unknown sketch plane.');
      return extract(rotated || solid);
    } finally { rotated?.delete(); solid?.delete(); cross?.delete(); }
  }
  function combine({ parts, operation = 'union' }) {
    if (!Array.isArray(parts) || parts.length < 2 || parts.length > LIMITS.parts) throw new Error('Choose at least two parts.');
    if (!['union', 'subtract', 'intersect'].includes(operation)) throw new Error('Unknown solid operation.');
    let result;
    try {
      result = fromMesh(worldMesh(parts[0]));
      for (const p of parts.slice(1)) {
        const tool = fromMesh(worldMesh(p)); let next;
        try { next = operation === 'union' ? result.add(tool) : operation === 'subtract' ? result.subtract(tool) : result.intersect(tool); extract(next); }
        catch (e) { next?.delete(); throw e; }
        finally { tool.delete(); }
        result.delete(); result = next;
      }
      return extract(result);
    } finally { result?.delete(); }
  }
  function refine({ part, spacing }) {
    requireNumber(spacing, 0.5, 100, 'Mesh spacing');
    const mesh = worldMesh(part), stats = meshStats(mesh);
    // Conservative resource bound before WASM allocation.
    if (stats.triangles > 45000) throw new Error('This mesh is already dense. Sculpt at its current resolution.');
    if (stats.triangles + 4 * stats.area / (spacing * spacing) > LIMITS.triangles) throw new Error('That spacing could exceed the mesh memory limit. Increase the target edge length.');
    let base, dense;
    try { base = fromMesh(mesh); dense = base.refineToLength(spacing); return extract(dense); }
    finally { base?.delete(); dense?.delete(); }
  }
  function localBlend({parts,point,radius,strength}) {
    requireNumber(radius,1,40,'Radius');requireNumber(strength,.05,1,'Strength');
    if(!Array.isArray(point)||point.length!==3||point.some(n=>!Number.isFinite(n)))throw new Error('Choose a surface point.');
    let sphere;const nearby=[];
    try{sphere=Manifold.sphere(radius,32).translate(point);for(const p of parts){if(p.fabrication)continue;let s,overlap;try{s=fromMesh(worldMesh(p));overlap=s.intersect(sphere);if(overlap.volume()>.01)nearby.push(p);}finally{overlap?.delete();s?.delete();}}}finally{sphere?.delete();}
    if(nearby.length<2)throw new Error('Place the circle over at least two overlapping parts.');
    const merged=combine({parts:nearby,operation:'union'});if(meshStats(merged).components!==1)throw new Error('The nearby parts must overlap.');
    const spacing=Math.max(1,radius/5),dense=refine({part:{mesh:merged,transform:identity()},spacing});
    let nearest=0,best=Infinity;for(let i=0;i<dense.positions.length;i+=3){const d=Math.hypot(...point.map((v,k)=>v-dense.positions[i+k]));if(d<best){best=d;nearest=i/3;}}
    const neighbors=adjacency(dense);for(let i=0;i<5;i++)sculpt(dense,{point,seeds:[nearest],radius,strength,mode:'smooth'},neighbors);
    if(!meshStats(dense).closed)throw new Error('Blend produced invalid geometry; original parts were kept.');
    return {mesh:dense,ids:nearby.map(p=>p.id)};
  }
  function blend({parts,softness}) {
    requireNumber(softness,.05,1,'Blend softness');
    const merged=combine({parts,operation:'union'}),stats=meshStats(merged);
    if(stats.components!==1)throw new Error('Parts must overlap to blend into one shape.');
    if(stats.triangles>40000)throw new Error('Too many triangles to blend safely. Try fewer or simpler parts.');
    let base,smooth,dense;
    try { base=fromMesh(merged);smooth=base.smoothOut(60,softness);dense=smooth.refine(2);const mesh=extract(dense);if(!meshStats(mesh).closed)throw new Error('Blend produced invalid geometry. Original parts are unchanged.');return mesh; }
    finally {dense?.delete();smooth?.delete();base?.delete();}
  }
  function print({ parts, bed = [256, 256, 256] }) {
    if (!parts?.length) throw new Error('Add a solid to export.');
    if (parts.some(p => p.fabrication === 'reference')) throw new Error('Hardware references are not printable parts. Choose one printable component.');
    if (parts.length > 1 && parts.some(p => p.aeroMiniRole)) throw new Error('Export Aero Mini components individually so the deck, seats and hull remain separate.');
    if (parts.length > 1 && parts.some(p => p.ringRole)) throw new Error('Export ring components individually to preserve the gemstone, seat and accents.');
    if (!Array.isArray(bed) || bed.length !== 3) throw new Error('Enter the build volume.');
    bed.forEach(v => requireNumber(v, 1, 2000, 'Build volume'));
    const mesh = parts.length > 1 ? combine({ parts, operation: 'union' }) : worldMesh(parts[0]);
    const stats = meshStats(mesh);
    let solid;
    try { solid = fromMesh(mesh); } finally { solid?.delete(); }
    const fits = stats.size.every((v, i) => v <= bed[i] + 1e-4);
    if (!stats.closed) throw new Error('Mesh check failed: open, degenerate, or inconsistently oriented geometry.');
    const warnings = [];
    if (!fits) warnings.push('Model exceeds the entered build volume in this orientation. Resize or reorient it in your slicer.');
    if (stats.components > 1) warnings.push(parts.some(p=>p.ringRole)?`${stats.components} closed color islands. Keep them aligned with the other ring components in one AMS object; do not print these alone.`:`${stats.components} disconnected shells remain. They will print as separate pieces unless physically joined.`);
    if (parts.some(p => p.sculpted)) warnings.push('Sculpted surfaces may self-intersect. Topology checks do not detect every self-intersection.');
    if (parts.some(p => p.ringRole)) warnings.push('Plastic ring prototype, not metal-casting-ready. Print a sizing band first. Manual edits or scaling invalidate the original fit and wall dimensions.');
    warnings.push('Wall thickness, support needs, overhangs, stability and printer tolerances are not certified. Inspect every layer in Bambu Studio.');
    if(parts.some(p=>p.ringRole&&p.ringRole!=='sizing-band'))warnings.push('Ring STL keeps its assembly origin. Import the body color parts together as one object. Print a removable stone and seat as separate objects; follow the ring bundle README. Do not center or drop the body color parts individually.');
    return { stats, fits, warnings, stl: encodeSTL(mesh,{placeOnBed:!parts.some(p=>p.ringRole&&p.ringRole!=='sizing-band')}) };
  }
  // This allowlisted boundary is reusable in a self-operated service. No DOM, network or credentials.
  return { execute(command, payload) {
    const template = payload => buildTemplate({primitive,combine,extrude},payload);
    const text = payload => buildText({CrossSection,extract},payload);
    const aeroMini = payload => buildAeroMini({Manifold,CrossSection,fromMesh,extract},payload);
    const classRing = payload => buildClassRing({Manifold,CrossSection,extract,fromMesh},payload);
    const operations = { primitive, extrude, combine, refine, blend, localBlend, print, template, text, textPreview, aeroMini, classRing };
    if (!Object.hasOwn(operations, command)) throw new Error('Unknown geometry command.');
    return operations[command](payload);
  } };
}
