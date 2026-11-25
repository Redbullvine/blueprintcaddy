import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryEngine } from '../studio/geometry.js';
import { SHAPES } from '../studio/solid-library.js';
import { identity, meshStats, validateProject } from '../studio/mesh.js';

const engine=await createGeometryEngine();
const make=args=>engine.execute('primitive',args);
const part=mesh=>({id:crypto.randomUUID(),name:'Library solid',color:'#80bcae',mesh,transform:identity(),sculpted:false});
const near=(a,b,tolerance=.002)=>assert.ok(Math.abs(a-b)<tolerance,`${a} should equal ${b}`);

test('every library shape is a closed connected solid with exact outer dimensions and a valid STL',()=>{
  assert.equal(SHAPES.length,30);assert.equal(new Set(SHAPES.map(s=>s.kind)).size,SHAPES.length);
  for(const definition of SHAPES){
    const [width,depth,height]=definition.size;
    const mesh=make({kind:definition.kind,width,depth,height});const stats=meshStats(mesh);
    assert.ok(stats.closed,definition.kind+' must be closed');assert.equal(stats.components,1,definition.kind);assert.ok(stats.volume>0,definition.kind);
    stats.size.forEach((value,i)=>near(value,definition.size[i]));
    const result=engine.execute('print',{parts:[part(mesh)]});assert.ok(result.fits);assert.equal(new DataView(result.stl).getUint32(80,true),stats.triangles);
  }
});

test('holes remove material and preserve their specified side-wall dimensions',()=>{
  const tube=make({kind:'tube',width:40,depth:30,height:12,wall:3});
  near(meshStats(tube).volume,Math.PI*(20*15-17*12)*12,6);
  const frame=make({kind:'frame',width:50,depth:35,height:8,wall:3});
  near(meshStats(frame).volume,(50*35-44*29)*8);
  for(const kind of ['tube','frame','torus','gear']){
    const mesh=make({kind,width:40,depth:40,height:10});const probe=make({kind:'box',width:2,depth:2,height:2});
    assert.throws(()=>engine.execute('combine',{parts:[part(mesh),part(probe)],operation:'intersect'}),/empty/,kind+' needs an actual opening');
  }
});

test('arch and bowl are open where expected while retaining joined walls',()=>{
  const arch=part(make({kind:'arch',width:40,depth:12,height:45,wall:3}));
  const gap=part(make({kind:'box',width:10,depth:4,height:10}));gap.transform.position=[0,0,-14];
  assert.throws(()=>engine.execute('combine',{parts:[arch,gap],operation:'intersect'}),/empty/);
  const bowl=part(make({kind:'bowl',width:50,depth:50,height:25,wall:3}));
  const cavity=part(make({kind:'box',width:5,depth:5,height:5}));cavity.transform.position=[0,0,8];
  assert.throws(()=>engine.execute('combine',{parts:[bowl,cavity],operation:'intersect'}),/empty/);
  const base=part(make({kind:'box',width:3,depth:3,height:2}));base.transform.position=[0,0,-11];
  assert.ok(meshStats(engine.execute('combine',{parts:[bowl,base],operation:'intersect'})).volume>0);
});

test('tapers and profile parameters alter geometry and invalid settings are rejected',()=>{
  const cylinder=meshStats(make({kind:'cylinder',width:40,depth:40,height:30}));
  near(meshStats(make({kind:'cone',width:40,depth:40,height:30})).volume,cylinder.volume/3);
  const narrow=meshStats(make({kind:'frustum',topRatio:20})),wide=meshStats(make({kind:'frustum',topRatio:80}));assert.ok(wide.volume>narrow.volume);
  assert.notEqual(make({kind:'star',points:5}).indices.length,make({kind:'star',points:8}).indices.length);
  assert.notEqual(make({kind:'gear',teeth:8}).indices.length,make({kind:'gear',teeth:24}).indices.length);
  for(const kind of ['tube','frame','bowl','arch','lbeam','tbeam','uchannel','ibeam','cross'])assert.throws(()=>make({kind,width:10,depth:10,height:10,wall:5}),/Wall thickness/);
  assert.throws(()=>make({kind:'star',points:5.5}),/whole number/);
  assert.throws(()=>make({kind:'torus',opening:100}),/Opening/);
  assert.throws(()=>make({kind:'gear',teeth:100}),/Teeth/);
});

test('new shapes remain editable project parts and support booleans after transforms',()=>{
  const ring=part(make({kind:'torus',width:40,depth:40,height:10}));ring.transform.rotation=[20,0,35];
  const box=part(make({kind:'box',width:60,depth:12,height:10}));
  const joined=engine.execute('combine',{parts:[ring,box],operation:'union'});assert.ok(meshStats(joined).closed);assert.equal(meshStats(joined).components,1);
  const state={format:'blueprint-caddy-3d',version:1,title:'Library',parts:[ring,box],reference:null,sketch:{plane:'XY',points:[],closed:false,depth:10}};
  assert.deepEqual(validateProject(JSON.parse(JSON.stringify(state))),state);
});

test('rounded stems stay closed at non-integer lengths and flattened proportions',()=>{
  for(const [width,depth,height] of [[7,7,Math.hypot(10,16)+7],[6,6,Math.hypot(4,20)+6],[3,5,35.375],[12,18,8],[16,16,16]]){
    const mesh=make({kind:'capsule',width,depth,height}),stats=meshStats(mesh);assert.ok(stats.closed);stats.size.forEach((v,i)=>near(v,[width,depth,height][i]));
  }
});
