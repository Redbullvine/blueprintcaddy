import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryEngine } from '../studio/geometry.js';
import { bounds, meshStats, worldMesh, validateProject } from '../studio/mesh.js';
const engine=await createGeometryEngine();

test('alien gesture is connected, facial cuts are real and resizing preserves one solid',()=>{
  const result=engine.execute('template',{id:'cheeky-alien'});
  const byName=Object.fromEntries(result.parts.map(part=>[part.name,part]));
  const finger=bounds(worldMesh(byName['Extended middle finger']));
  for(const name of ['Folded index finger','Folded ring finger','Folded little finger']){
    assert.ok(finger.max[2]-bounds(worldMesh(byName[name])).max[2]>12,name);
  }
  const handNames=['Raised palm','Extended middle finger','Folded index finger','Folded ring finger','Folded little finger','Folded thumb'];
  const hand=engine.execute('combine',{parts:handNames.map(name=>byName[name]),operation:'union'});
  assert.equal(meshStats(hand).components,1);
  const head=byName['Head with facial recesses'].mesh;
  const uncut=engine.execute('primitive',{kind:'teardrop',width:36,depth:28,height:35});
  assert.ok(meshStats(uncut).volume-meshStats(head).volume>4,'facial recesses remove material');
  for(const size of [60,120,180]){
    const model=engine.execute('template',{id:'cheeky-alien',size,joined:true});
    const report=engine.execute('print',{parts:model.parts,bed:[256,256,260]});
    assert.ok(report.stats.closed);assert.equal(report.stats.components,1);
    assert.ok(Math.abs(report.stats.size[2]-size)<.003);assert.ok(report.fits);
  }
  const project={format:'blueprint-caddy-3d',version:1,title:result.name,parts:result.parts,reference:null,sketch:{plane:'XY',points:[],closed:false,depth:10}};
  assert.equal(validateProject(JSON.parse(JSON.stringify(project))).parts.length,23);
});
