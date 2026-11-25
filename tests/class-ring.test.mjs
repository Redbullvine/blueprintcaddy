import test from 'node:test';
import assert from 'node:assert/strict';
import {createGeometryEngine} from '../studio/geometry.js';
import {RING_SIZES,RING_DEFAULTS,ringConfig,ringDiameter} from '../studio/ring-config.js';
import {ringBundle,ringProject,filamentSlot} from '../studio/ring-export.js';
import {meshStats,validateProject,History,encodeSTL} from '../studio/mesh.js';
import {unzipSync,strFromU8} from 'fflate';
const engine=await createGeometryEngine(),ring=engine.execute('classRing',{});
const near=(a,b,t=.005)=>assert.ok(Math.abs(a-b)<t,`${a} should be ${b}`);

// Reconstruct topology from the serialized float32 triangles, independently of Manifold.
function readSTL(buffer){
  const bytes=buffer instanceof ArrayBuffer?buffer:buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),d=new DataView(bytes),count=d.getUint32(80,true),positions=[],indices=[],map=new Map();
  assert.equal(bytes.byteLength,84+50*count);
  for(let t=0;t<count;t++)for(let v=0;v<3;v++){
    const p=[0,1,2].map(k=>d.getFloat32(84+t*50+12+v*12+k*4,true)),key=p.join(',');
    if(!map.has(key)){map.set(key,positions.length/3);positions.push(...p);}indices.push(map.get(key));
  }return{positions,indices};
}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Ray/triangle intersection tests the exported surface, not recipe metadata.
function hits(mesh,origin,dir){
  const out=[];
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map(k=>mesh.positions.slice(k*3,k*3+3)),e1=sub(b,a),e2=sub(c,a),h=cross(dir,e2),det=dot(e1,h);
    if(Math.abs(det)<1e-10)continue;const s=sub(origin,a),u=dot(s,h)/det;if(u<0||u>1)continue;const q=cross(s,e1),v=dot(dir,q)/det;if(v<0||u+v>1)continue;const t=dot(e2,q)/det;if(t>1e-7)out.push(t);
  }return [...new Set(out.map(n=>n.toFixed(5)))].map(Number).sort((a,b)=>a-b);
}
test('seven real color volumes preserve STL alignment and form one AMS body with removable parts',()=>{
  assert.equal(ring.parts.length,7);assert.ok(ring.assemblyStats.closed);assert.equal(ring.assemblyStats.components,1);assert.ok(ring.maxOverlap<.002);
  assert.equal(ring.parameters.removableSeat,true);
  assert.equal(ring.parameters.engraving,'Dream Big Love Dad');assert.equal(ring.parameters.size,12);
  const bundle=unzipSync(ringBundle(ring)),manifest=JSON.parse(strFromU8(bundle['manifest.json']));
  for(const item of manifest.parts){
    const original=ring.parts.find(p=>p.ringRole===item.role),loaded=readSTL(bundle[item.filename]),a=meshStats(original.mesh),b=meshStats(loaded);
    assert.ok(b.closed,item.role);assert.equal(b.boundary,0);assert.equal(b.nonmanifold,0);assert.equal(b.inconsistent,0);assert.equal(b.degenerate,0);assert.equal(b.components,a.components);
    if(['body','stone','seat'].includes(item.role))assert.equal(b.components,1);
    if(item.role==='lettering')assert.equal(b.components,8,'Four physical year glyphs on each side');
    for(let k=0;k<3;k++){near(a.min[k],b.min[k],1e-6);near(a.max[k],b.max[k],1e-6);}
    const ordinaryExport=engine.execute('print',{parts:[original]});assert.deepEqual(readSTL(ordinaryExport.stl),loaded);
    assert.equal(item.filamentSlot,filamentSlot(original));
  }
  assert.deepEqual(ring.parts.map(p=>[p.ringRole,p.color]),[['body','#15171b'],['seat','#15171b'],['stone','#2388e8'],['lettering','#f5f5f5'],['left-art','#f5f5f5'],['right-art','#2388e8'],['blue-accent','#2388e8']]);
  assert.throws(()=>engine.execute('print',{parts:ring.parts}),/individually/);
});
test('serialized size-12 bore, shank walls, stone and recessed engraving meet dimensions',()=>{
  const body=readSTL(encodeSTL(ring.parts.find(p=>p.ringRole==='body').mesh,{placeOnBed:false})),r=21.49/2,zc=r+2.4;
  let minimum=Infinity,engravedSamples=0;
  for(let i=0;i<160;i++){
    const a=(i+.271)*Math.PI*2/160,dir=[Math.sin(a),0,Math.cos(a)];
    const bore=hits(body,[0,1.5,zc],dir)[0];assert.ok(bore>=r-.002);assert.ok(bore<=r+.0025);
    if(Math.cos(a)<-.35){
      for(const y of [-.45,0,.45]){const h=hits(body,[0,y,zc],dir);assert.ok(h.length>=2);minimum=Math.min(minimum,h[1]-h[0]);if(h[0]>r+.05)engravedSamples++;}
    }
  }
  assert.ok(engravedSamples>5,'The inscription must remove actual material.');assert.ok(minimum>=1.995,`remaining shank ${minimum}`);
  const stone=meshStats(ring.parts.find(p=>p.ringRole==='stone').mesh);stone.size.forEach((v,i)=>near(v,[11.6,17.8,5.6][i]));
  const seat=readSTL(encodeSTL(ring.parts.find(p=>p.ringRole==='seat').mesh,{placeOnBed:false}));
  const throughFloor=hits(seat,[0,0,0],[0,0,1]);near(throughFloor[1]-throughFloor[0],.8);
  const atGirdle=stone.min[2]+5.6*.4,seatWall=hits(seat,[0,0,atGirdle],[1,0,0]);near(seatWall[0]-11.6/2,.2);near(seatWall[1]-seatWall[0],.8);
  const unengraved=engine.execute('classRing',{engraving:''});assert.ok(meshStats(unengraved.parts[0].mesh).volume>meshStats(ring.parts[0].mesh).volume+1);
});
test('all 41 quarter sizes produce exact, closed sizing bands',()=>{
  assert.equal(RING_SIZES.length,41);assert.equal(ringDiameter(12),21.49);
  for(const {size,diameter}of RING_SIZES){const band=engine.execute('classRing',{size,sizingBand:true}),mesh=readSTL(encodeSTL(band.parts[0].mesh));assert.ok(meshStats(mesh).closed);near(hits(mesh,[0,0,3.2],[1,0,0])[0]*2,diameter,.002);near(meshStats(mesh).size[2],6.4);}
  const allowance=engine.execute('classRing',{size:12,fitAllowance:.3,sizingBand:true});near(allowance.dimensions.innerDiameter,21.79,.00001);
});
test('minimum, maximum, alternate gemstones, removable seat and side choices regenerate',()=>{
  for(const p of [{size:5,wall:1.6},{size:15,wall:3.5},{stoneShape:'oval'},{stoneShape:'round',stoneLength:10,stoneWidth:10},{stoneLength:8,stoneWidth:6,stoneDepth:2},{stoneLength:20,stoneWidth:16,stoneDepth:7},{removableSeat:false},{school:'CENTRAL HIGH'},{leftArt:'initials',leftText:'DC',rightArt:'star'},{leftArt:'none',rightArt:'none',year:''}]){
    const r=engine.execute('classRing',p);for(const part of r.parts)assert.ok(meshStats(readSTL(encodeSTL(part.mesh,{placeOnBed:false}))).closed,part.name);assert.equal(r.assemblyStats.components,1);
  }
});
test('editable projects preserve recipes, separate colors and undo across save/reopen',()=>{
  const project=ringProject(ring),serialized=JSON.stringify(project),reopened=validateProject(JSON.parse(serialized));assert.equal(JSON.stringify(reopened),serialized);
  const h=new History();h.push(reopened);reopened.ringSources[0].parameters.year='2020';assert.equal(h.undo(reopened).ringSources[0].parameters.year,'2019');
  const again=engine.execute('classRing',reopened.ringSources[0].parameters);assert.notDeepEqual(again.parts.find(p=>p.ringRole==='lettering').mesh,ring.parts.find(p=>p.ringRole==='lettering').mesh);
  const invalid=structuredClone(project);invalid.ringSources[0].parameters.wall=0;assert.throws(()=>validateProject(invalid),/wall/);
});
test('STL manifest separates assembly groups and preserves editable colors without a misleading 3MF',()=>{
  const files=unzipSync(ringBundle(ring)),manifest=JSON.parse(strFromU8(files['manifest.json']));
  assert.equal(manifest.units,'millimeter');assert.equal(manifest.assemblyCoordinates,true);
  assert.equal(manifest.parts.filter(p=>p.printGroup==='ams-body').length,5);
  for(const role of ['stone','seat'])assert.equal(manifest.parts.find(p=>p.role===role).printGroup,role);
  assert.equal(Object.keys(files).some(p=>p.endsWith('.3mf')),false);
  const loaded=validateProject(JSON.parse(strFromU8(files['ring.bc3d'])));assert.equal(loaded.parts.length,7);
  assert.match(strFromU8(files['README.txt']),/ONE object with multiple parts/);
});
test('unsafe or unsupported parameters fail before export',()=>{
  for(const p of [{size:5.1},{size:NaN},{wall:0},{stoneDepth:Infinity},{engraving:'x'.repeat(33)},{year:'19'},{stoneShape:'round',stoneWidth:8,stoneLength:10},{removableSeat:'yes'},{bodyColor:'red'}])assert.throws(()=>ringConfig(p));
  assert.equal(ringConfig({}).engraving,RING_DEFAULTS.engraving);
});
