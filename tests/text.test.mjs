import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryEngine } from '../studio/geometry.js';
import { FONTS } from '../studio/font-catalog.js';
import { layoutText } from '../studio/text-geometry.js';
import { bounds, identity, meshStats, worldMesh, validateProject, History } from '../studio/mesh.js';

const engine=await createGeometryEngine();
const make=(mesh,extras={})=>({id:crypto.randomUUID(),name:'Lettering',color:'#80bcae',mesh,transform:identity(),sculpted:false,...extras});
const text=(payload={})=>engine.execute('text',{text:'B8O',...payload});
const near=(a,b,t=.002)=>assert.ok(Math.abs(a-b)<t,`${a} ≈ ${b}`);
const holes=mesh=>{const s=meshStats(mesh);return (2*s.components-(s.vertices-s.triangles/2))/2;};

test('every bundled font generates closed solid letters with exact cap height and thickness',()=>{
  assert.equal(FONTS.length,8);
  for(const {id}of FONTS){
    const h=meshStats(text({font:id,text:'H',height:17.5,depth:3.2}).mesh);
    assert.ok(h.closed,id);near(h.size[1],17.5);near(h.size[2],3.2);
    const sample=meshStats(text({font:id,text:'BAINTU\nAa 08 &',height:10}).mesh);
    assert.ok(sample.closed,id);assert.ok(sample.volume>0);assert.ok(sample.triangles<180000);
  }
});

test('font-defined counters survive extrusion; open script and stencil strokes remain open',()=>{
  for(const {id}of FONTS.filter(f=>f.id!=='stencil')){
    const mesh=text({font:id}).mesh;
    // The source script B and O deliberately have open bowls (verified against
    // its unmodified TTF); only its 8 has enclosed counters.
    assert.ok(meshStats(mesh).closed,id);assert.equal(holes(mesh),id==='script'?2:5,id);
  }
  const stencil=text({font:'stencil'}).mesh;
  assert.ok(meshStats(stencil).closed);assert.equal(holes(stencil),0);
});

test('spacing, kerning, three-line alignment and plane selection change real geometry',()=>{
  const normal=layoutText({text:'AV',font:'sans'}),spaced=layoutText({text:'AV',font:'sans',spacing:2});
  near(spaced.size[0]-normal.size[0],2);
  assert.ok(normal.lineWidths[0]<layoutText({text:'A',font:'sans'}).lineWidths[0]+layoutText({text:'V',font:'sans'}).lineWidths[0]);
  const left=layoutText({text:'HHHH\nH\nH',align:'left'}),right=layoutText({text:'HHHH\nH\nH',align:'right'});
  assert.ok(right.glyphs.at(-1)[0][0][0]>left.glyphs.at(-1)[0][0][0]+10);
  const xy=bounds(text({text:'H',height:18,depth:4}).mesh).size;
  const xz=bounds(text({text:'H',height:18,depth:4,plane:'XZ'}).mesh).size;
  const yz=bounds(text({text:'H',height:18,depth:4,plane:'YZ'}).mesh).size;
  [xy[0],4,18].forEach((n,i)=>near(xz[i],n));[4,xy[0],18].forEach((n,i)=>near(yz[i],n));
});

test('lettering embosses and engraves a plate with correct volume and valid STL',()=>{
  const base=make(engine.execute('primitive',{kind:'box',width:100,depth:30,height:4}));base.transform.position[2]=2;
  const letters=make(text({height:12,depth:2}).mesh);letters.transform.position[2]=3.5;
  const inkVolume=meshStats(letters.mesh).volume,baseVolume=meshStats(base.mesh).volume;
  const raised=engine.execute('combine',{parts:[base,letters],operation:'union'});
  const raisedStats=meshStats(raised);assert.ok(raisedStats.closed);assert.equal(raisedStats.components,1);near(raisedStats.volume,baseVolume+inkVolume*.75,.01);
  letters.transform.position[2]=3;
  const engraved=engine.execute('combine',{parts:[base,letters],operation:'subtract'});
  const engravedStats=meshStats(engraved);assert.ok(engravedStats.closed);assert.equal(engravedStats.components,1);near(engravedStats.volume,baseVolume-inkVolume*.5,.01);
  for(const mesh of [raised,engraved]){
    const result=engine.execute('print',{parts:[make(mesh)]});assert.ok(result.fits);assert.equal(result.stats.components,1);
    assert.equal(new DataView(result.stl).getUint32(80,true),result.stats.triangles);
  }
});

test('loose letters are reported as separate pieces; overlapping letters are unioned',()=>{
  const result=engine.execute('print',{parts:[make(text().mesh)]});
  assert.equal(result.stats.components,3);assert.ok(result.warnings.some(w=>w.includes('disconnected')));
  const one=meshStats(text({text:'O',height:5}).mesh).volume;
  const overlapping=meshStats(text({text:'OO',height:5,spacing:-2}).mesh);
  assert.ok(overlapping.closed);assert.ok(overlapping.volume<one*2);assert.equal(overlapping.components,1);
});

test('project saving, transforms, text rebuilding and undo preserve editable lettering',()=>{
  const built=text({text:'Danny',font:'serif-bold',plane:'XZ'});
  const p=make(built.mesh,{kind:'text',textSource:built.source});p.transform.position=[8,4,30];p.transform.rotation=[0,10,15];p.transform.scale=[1.2,1,1.2];
  const project={format:'blueprint-caddy-3d',version:1,title:'Named part',parts:[p]};
  const saved=validateProject(JSON.parse(JSON.stringify(project)));assert.deepEqual(saved.parts[0],p);
  const history=new History();history.push(saved);
  const updated=text({...p.textSource,text:'BAINTU'});saved.parts[0].mesh=updated.mesh;saved.parts[0].textSource=updated.source;
  assert.deepEqual(saved.parts[0].transform,p.transform);assert.ok(meshStats(worldMesh(saved.parts[0])).closed);
  const restored=history.undo(saved);assert.equal(restored.parts[0].textSource.text,'Danny');assert.equal(history.redo(restored).parts[0].textSource.text,'BAINTU');
  saved.parts[0].textSource.height=NaN;assert.throws(()=>validateProject(saved),/height/);
});

test('invalid or unsupported lettering is rejected, and preview matches modeled outlines',()=>{
  for(const payload of [{text:' '},{text:'A'.repeat(121)},{text:'a\nb\nc\nd'},{font:'constructor'},{text:'alien 👽'},{height:0},{depth:-1},{spacing:Infinity},{align:'bogus'},{plane:'bad'}])assert.throws(()=>text(payload));
  const normalized=text({text:'Cafe\u0301\r\n8'});assert.equal(normalized.source.text,'Café\n8');assert.ok(meshStats(normalized.mesh).closed);
  const preview=engine.execute('textPreview',normalized.source),size=bounds(normalized.mesh).size;
  near(preview.width,size[0]);near(preview.height,size[1]);assert.ok(preview.paths.length>4);
});
