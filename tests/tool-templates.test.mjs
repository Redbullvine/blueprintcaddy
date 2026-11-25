import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryEngine } from '../studio/geometry.js';
import { identity, meshStats, worldMesh, bounds } from '../studio/mesh.js';
import { TEMPLATES } from '../studio/templates.js';
const engine=await createGeometryEngine();
const make=(id,extras={})=>engine.execute('template',{id,...extras});
const cube=(position,size)=>({mesh:engine.execute('primitive',{kind:'box',width:size[0],depth:size[1],height:size[2]}),transform:{...identity(),position}});
const overlap=(part,position,size)=>engine.execute('combine',{parts:[part,cube(position,size)],operation:'intersect'});
const absent=(part,position,size)=>assert.throws(()=>overlap(part,position,size),/empty solid/);

test('trim fork has a raised tip, an open slot and material in both tines',()=>{
  const part=make('trim-fork').parts[0],box=bounds(worldMesh(part));
  assert.ok(Math.abs(box.size[1]-150)<.001);assert.ok(Math.abs(box.size[2]-16)<.001);
  // The uncentered recipe reaches Y=150; the inserted assembly is centered at Y=75.
  absent(part,[0,70,11.5],[6,8,1]);
  for(const x of [-8,8])assert.ok(meshStats(overlap(part,[x,70,11.6],[3,6,.4])).volume>6);
  absent(part,[0,70,2],[3,6,1]);
  assert.ok(meshStats(overlap(part,[0,0,2],[3,6,1])).volume>17);
});

test('ring handles, marking holes and organizer pockets are real cuts',()=>{
  const ring=make('trim-ring-fork').parts[0];
  absent(ring,[0,-56,2.5],[18,18,4]);
  assert.ok(meshStats(overlap(ring,[20,-56,2.5],[2,3,2])).volume>11);
  const marking=make('marking-guide').parts[0],stats=meshStats(worldMesh(marking));
  const expected=120*25*5-5*Math.PI*1.5**2*5;
  assert.ok(Math.abs(stats.volume-expected)<1,`Volume ${stats.volume}`);
  for(const x of [-40,-20,0,20,40])absent(marking,[x,0,2.5],[1.5,1.5,8]);
  const holder=make('bit-organizer').parts[0];
  absent(holder,[-35,-8,12],[3,3,5]);
  assert.ok(meshStats(overlap(holder,[-35,-8,2],[3,3,2])).volume>17);
});

test('tool size follows the displayed axis and scales all features proportionally',()=>{
  for(const id of ['trim-fork','center-finder','spacer-set','sanding-block']){
    const def=TEMPLATES.find(t=>t.id===id),base=make(id),scaled=make(id,{size:def.defaultSize*.8,joined:true});
    base.size.forEach((v,i)=>assert.ok(Math.abs(scaled.size[i]-.8*v)<.003,`${id} axis ${i}`));
    assert.ok(Math.abs(scaled.size[def.sizeAxis]-def.defaultSize*.8)<.003);
    assert.ok(engine.execute('print',{parts:scaled.parts}).stats.closed);
  }
  const blocks=make('spacer-set').parts;assert.deepEqual(blocks.map(p=>bounds(worldMesh(p)).size[2]),[2,4,6,8]);
  const legacy=make('trim-fork',{height:32});assert.ok(Math.abs(legacy.size[2]-32)<.001);
  assert.throws(()=>make('trim-fork',{size:0}),/Template size/);
  assert.throws(()=>make('trim-fork',{size:Infinity}),/Template size/);
  assert.throws(()=>make('trim-fork',{size:100,height:10}),/either/);
});

test('V cradle stays open and tool exports have no geometry validity bypass',()=>{
  const part=make('v-cradle').parts[0];
  absent(part,[0,0,25],[10,50,5]);
  assert.ok(meshStats(overlap(part,[0,0,5],[10,50,5])).volume>2499);
  for(const def of TEMPLATES.filter(t=>t.usage)){
    const result=make(def.id,{size:def.defaultSize*.83,joined:true});
    const report=engine.execute('print',{parts:result.parts});
    assert.ok(report.stats.closed,def.id);assert.equal(report.stats.components,def.shells,def.id);
    assert.ok(report.warnings.some(w=>w.includes('not certified')));
  }
});
