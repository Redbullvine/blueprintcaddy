import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryEngine } from '../studio/geometry.js';
import { identity, bounds, meshStats, worldMesh, sculpt, adjacency, validateProject, History } from '../studio/mesh.js';
import { Matrix4, Euler, Vector3 } from '../vendor/three/build/three.module.js';
const engine = await createGeometryEngine();
const make = (mesh, name = 'Part') => ({id:crypto.randomUUID(),name,color:'#80bcae',mesh,transform:identity(),sculpted:false});
const primitive = (kind='box', width=40, depth=30, height=20, radius=3) => engine.execute('primitive',{kind,width,depth,height,radius});
const near=(actual,expected,tolerance=.001)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} ≈ ${expected}`);

test('dimensioned solids are closed with correct volume and true rounded edges',()=>{
  const box=meshStats(primitive()); assert.equal(box.closed,true);assert.deepEqual(box.size,[40,30,20]);near(box.volume,24000);
  const round=meshStats(primitive('rounded'));assert.ok(round.closed);round.size.forEach((n,i)=>near(n,[40,30,20][i]));assert.ok(round.volume<box.volume);assert.ok(round.triangles>box.triangles);
  const sphere=meshStats(primitive('sphere'));assert.ok(sphere.closed);sphere.size.forEach((n,i)=>near(n,[40,30,20][i]));
});
test('cutting a through hole changes volume, preserves topology and supports transforms',()=>{
  const box=make(primitive('box',40,40,10));const cutter=make(primitive('cylinder',10,10,30));cutter.transform.position=[6,2,0];
  const result=engine.execute('combine',{parts:[box,cutter],operation:'subtract'});const stats=meshStats(result);
  assert.ok(stats.closed);assert.equal(stats.components,1);near(stats.volume,16000-Math.PI*25*10,2);
  assert.throws(()=>engine.execute('combine',{parts:[box,make(primitive('box',100,100,100))],operation:'subtract'}),/empty/);
});
test('union removes overlapping interior faces and intersection returns shared solid',()=>{
  const a=make(primitive('box',10,10,10)),b=make(primitive('box',10,10,10));b.transform.position[0]=5;
  for(const [operation,volume]of[['union',1500],['intersect',500]]){const stats=meshStats(engine.execute('combine',{parts:[a,b],operation}));assert.ok(stats.closed);near(stats.volume,volume);}
});
test('traced profiles extrude in each working plane and invalid outlines are rejected',()=>{
  const points=[[0,0],[30,0],[30,10],[10,10],[10,30],[0,30]];
  for(const plane of ['XY','XZ','YZ']){const stats=meshStats(engine.execute('extrude',{points,depth:8,plane}));assert.ok(stats.closed);near(stats.volume,4000);assert.deepEqual([...stats.size].sort((a,b)=>a-b),[8,30,30]);}
  assert.throws(()=>engine.execute('extrude',{points:[[0,0],[20,20],[0,20],[20,0]],depth:10}),/crosses|area/);
  assert.throws(()=>primitive('rounded',10,10,10,6),/radius/);
});
test('world transforms agree with the viewport and preserve positive volume',()=>{
  const p=make(primitive());p.transform={position:[13,-8,6],rotation:[27,41,83],scale:[1.2,.7,2]};
  const actual=worldMesh(p);const matrix=new Matrix4().makeRotationFromEuler(new Euler(...p.transform.rotation.map(v=>v*Math.PI/180)));
  const expected=new Vector3(...p.mesh.positions.slice(0,3)).multiply(new Vector3(...p.transform.scale)).applyMatrix4(matrix).add(new Vector3(...p.transform.position));
  expected.toArray().forEach((v,i)=>near(actual.positions[i],v));near(meshStats(actual).volume,24000*1.2*.7*2,.01);
});
test('local brushes change real vertices, maintain closure and leave the opposite hemisphere untouched',()=>{
  const mesh=primitive('sphere',40,40,40),before=[...mesh.positions];let vertex=0;for(let i=0;i<before.length;i+=3)if(before[i+2]>before[vertex*3+2])vertex=i/3;
  const seeds=[vertex],point=before.slice(vertex*3,vertex*3+3),neighbors=adjacency(mesh);
  const changed=sculpt(mesh,{point,seeds,radius:12,strength:.5,mode:'pull'},neighbors);assert.ok(changed>1);assert.ok(mesh.positions[vertex*3+2]>before[vertex*3+2]);assert.ok(meshStats(mesh).closed);
  for(let i=0;i<before.length;i+=3)if(before[i+2]<0)assert.deepEqual(mesh.positions.slice(i,i+3),before.slice(i,i+3));
  sculpt(mesh,{point,seeds,radius:12,strength:.5,mode:'push'},neighbors);
  sculpt(mesh,{point,seeds,radius:12,strength:.5,mode:'smooth'},neighbors);
  sculpt(mesh,{point,seeds,radius:12,strength:.5,mode:'grab',delta:[3,1,0]},neighbors);assert.ok(meshStats(mesh).closed);
});
test('engrave and emboss change the printable surface in opposite directions',()=>{
  const base=primitive('sphere',40,40,40);let vertex=0;for(let i=0;i<base.positions.length;i+=3)if(base.positions[i+2]>base.positions[vertex*3+2])vertex=i/3;
  const point=base.positions.slice(vertex*3,vertex*3+3),seeds=[vertex],neighbors=adjacency(base);
  const engraved=structuredClone(base),embossed=structuredClone(base);
  sculpt(engraved,{point,seeds,radius:12,strength:.5,mode:'engrave'},neighbors);
  sculpt(embossed,{point,seeds,radius:12,strength:.5,mode:'emboss'},neighbors);
  assert.ok(engraved.positions[vertex*3+2]<base.positions[vertex*3+2]);
  assert.ok(embossed.positions[vertex*3+2]>base.positions[vertex*3+2]);
  assert.ok(meshStats(engraved).closed);assert.ok(meshStats(embossed).closed);
});
test('subdivision increases editable resolution and keeps exact box bounds',()=>{
  const p=make(primitive('box',20,20,20));const mesh=engine.execute('refine',{part:p,spacing:5});assert.ok(mesh.indices.length>p.mesh.indices.length);assert.ok(meshStats(mesh).closed);assert.deepEqual(bounds(mesh).size,[20,20,20]);
  assert.throws(()=>engine.execute('refine',{part:make(primitive('box',1000,1000,1000)),spacing:.5}),/memory limit/);
});
test('STL exports mm-scale triangles on the bed and reports disconnected or oversized parts',()=>{
  const a=make(primitive('box',10,20,30)),b=make(primitive('box',10,20,30));a.transform.position=[0,0,20];b.transform.position=[40,0,20];
  const result=engine.execute('print',{parts:[a,b],bed:[30,256,256]});assert.equal(result.fits,false);assert.equal(result.stats.components,2);assert.ok(result.warnings.some(w=>w.includes('disconnected')));
  const view=new DataView(result.stl),triangles=view.getUint32(80,true);assert.equal(result.stl.byteLength,84+50*triangles);let minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<triangles;i++)for(let v=0;v<3;v++){const z=view.getFloat32(84+i*50+12+v*12+8,true);minZ=Math.min(z,minZ);maxZ=Math.max(z,maxZ);}
  near(minZ,0);near(maxZ,30);
});
test('project round trips exact meshes and history restores sculpted positions',()=>{
  const p=make(primitive('sphere'));const state={format:'blueprint-caddy-3d',version:1,title:'Test',parts:[p],reference:null,sketch:{plane:'XY',points:[],depth:10,closed:false}};
  assert.deepEqual(validateProject(JSON.parse(JSON.stringify(state))),state);
  const h=new History();h.push(state);state.parts[0].mesh.positions[0]+=.2;const changed=structuredClone(state);const original=h.undo(state);assert.notDeepEqual(original,state);assert.deepEqual(h.redo(original),changed);
  const bad=structuredClone(state);bad.parts[0].mesh.indices[0]=999999;assert.throws(()=>validateProject(bad),/indices/);
  bad.parts[0].mesh.indices[0]=0;bad.parts[0].transform.scale[0]=-1;assert.throws(()=>validateProject(bad),/scale/);
  assert.throws(()=>engine.execute('__proto__',{}),/Unknown/);
});
