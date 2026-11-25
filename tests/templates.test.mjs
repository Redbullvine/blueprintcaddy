import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryEngine } from '../studio/geometry.js';
import { TEMPLATES, assemblyBounds, placeTemplate } from '../studio/templates.js';
import { meshStats, validateProject, History } from '../studio/mesh.js';
const engine=await createGeometryEngine();
const make=(id,extras={})=>engine.execute('template',{id,...extras});
const project=parts=>({format:'blueprint-caddy-3d',version:1,title:'Templates',parts,reference:null,sketch:{plane:'XY',points:[],closed:false,depth:10}});

test('every starter has named closed parts, correct size and the intended printable shell count',()=>{
  assert.equal(TEMPLATES.length,35);
  for(const definition of TEMPLATES){
    const result=make(definition.id),bounds=assemblyBounds(result.parts);
    assert.equal(result.parts.length,definition.partCount,definition.id);
    assert.ok(Math.abs(bounds.size[definition.sizeAxis]-definition.defaultSize)<.003,definition.id+' size');assert.ok(Math.abs(bounds.min[2])<.003);
    for(const part of result.parts){assert.ok(part.name);assert.ok(meshStats(part.mesh).closed,definition.id+' / '+part.name);}
    validateProject(project(result.parts));
    const report=engine.execute('print',{parts:result.parts});
    assert.ok(report.stats.closed,definition.id);assert.equal(report.stats.components,definition.shells,definition.id+' shell count');
  }
});
test('template resizing is proportional and fused starters preserve overall dimensions',()=>{
  const original=make('cherries'),larger=make('cherries',{height:138}),joined=make('cherries',{height:138,joined:true});
  original.size.forEach((v,i)=>assert.ok(Math.abs(larger.size[i]-2*v)<.003));
  assert.equal(larger.parts.length,6);assert.equal(joined.parts.length,1);assert.equal(meshStats(joined.parts[0].mesh).components,1);
  joined.size.forEach((v,i)=>assert.ok(Math.abs(v-larger.size[i])<.003));
  assert.notEqual(original.parts[0].id,make('cherries').parts[0].id);
});
test('appending a template preserves existing meshes, leaves a gap and is one reversible edit',()=>{
  const existing=make('robot').parts,incoming=make('dog').parts,original=structuredClone(existing),incomingBefore=structuredClone(incoming);
  const placed=placeTemplate(existing,incoming);assert.deepEqual(existing,original);assert.deepEqual(incoming,incomingBefore);
  assert.ok(Math.abs(assemblyBounds(placed).min[0]-assemblyBounds(existing).max[0]-10)<.003);
  const state=project(existing),history=new History();history.push(state);state.parts.push(...placed);validateProject(state);
  const undone=history.undo(state);assert.deepEqual(undone.parts,original);assert.equal(history.redo(undone).parts.length,state.parts.length);
  const loaded=validateProject(JSON.parse(JSON.stringify(state)));assert.deepEqual(loaded.parts[0].mesh,state.parts[0].mesh);
});
test('separate box lid stays separate even when joined and request limits are enforced',()=>{
  const joined=make('box',{joined:true});assert.equal(joined.parts.length,1);assert.equal(meshStats(joined.parts[0].mesh).components,2);
  assert.throws(()=>make('__proto__'),/Unknown template/);assert.throws(()=>make('cat',{height:0}),/Template height/);
  assert.throws(()=>make('cat',{height:301}),/Template height/);assert.throws(()=>make('cat',{joined:'yes'}),/Joined/);
});
