import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createGeometryEngine} from '../studio/geometry.js';
import {aeroConfig} from '../studio/aero-mini.js';
import {bounds,meshStats,validateProject,identity,History} from '../studio/mesh.js';
const engine=await createGeometryEngine(),boat=engine.execute('aeroMini',{});
const near=(a,b,t=.03)=>assert.ok(Math.abs(a-b)<t,`${a} ≈ ${b}`);
const part=role=>boat.parts.find(p=>p.aeroMiniRole===role);
function intersectionVolume(a,b){
  try{return meshStats(engine.execute('combine',{parts:[a,b],operation:'intersect'})).volume;}
  catch(error){if(error.message.includes('empty solid'))return 0;throw error;}
}
const probe=(size,pos)=>({id:crypto.randomUUID(),name:'Clearance probe',color:'#ffffff',mesh:engine.execute('primitive',{kind:'box',width:size[0],depth:size[1],height:size[2]}),transform:{...identity(),position:pos}});
test('14-inch hull stays dimensioned; all twelve printable parts are closed and fit main-nozzle volume',()=>{
  const printable=boat.parts.filter(p=>p.fabrication!=='reference');assert.equal(printable.length,12);
  const bow=bounds(part('hull-bow').mesh),stern=bounds(part('hull-stern').mesh);
  near(stern.max[0]-bow.min[0],355.6);near(stern.size[1],142.24);near(stern.size[2],52);
  near(boat.dimensions.scaleDenominator,120/14,.0001);
  for(const p of printable){const r=engine.execute('print',{parts:[p],bed:[256,256,260]});assert.ok(r.stats.closed,p.name);assert.equal(r.stats.components,1,p.name);assert.ok(r.fits,p.name);assert.equal(new DataView(r.stl).getUint32(80,true),r.stats.triangles);}
});
test('separate components and hardware envelopes do not intersect in the default assembled layout',()=>{
  for(let i=0;i<boat.parts.length;i++)for(let j=i+1;j<boat.parts.length;j++){
    const a=boat.parts[i],b=boat.parts[j],ba=bounds(a.mesh),bb=bounds(b.mesh);
    if(ba.max.some((v,k)=>v<bb.min[k])||bb.max.some((v,k)=>v<ba.min[k]))continue;
    assert.ok(intersectionVolume(a,b)<.05,`${a.name} intersects ${b.name}`);
  }
});
test('hull, cockpit and electronics enclosure have real open cavities',()=>{
  const cube=(size,pos)=>({id:crypto.randomUUID(),name:'Cavity probe',color:'#ffffff',mesh:engine.execute('primitive',{kind:'box',width:size[0],depth:size[1],height:size[2]}),transform:{...identity(),position:pos}});
  assert.ok(intersectionVolume(part('hull-stern'),cube([30,30,20],[60,0,35]))<.01);
  assert.ok(intersectionVolume(part('deck-cockpit'),cube([25,35,20],[0,0,52]))<.01);
  assert.ok(intersectionVolume(part('electronics-box'),cube([40,30,15],[-355.6*.22,0,28]))<.01);
  assert.ok(intersectionVolume(part('electronics-box'),cube([10,10,1],[-355.6*.22,0,19]))>90);
});
test('rudder clears propeller, hull and fixed bracket at both steering limits',()=>{
  const pivot=boat.layout.rudderPost;
  for(const degrees of [-35,35]){
    const blade=structuredClone(part('rudder-blade'));
    blade.mesh.positions=blade.mesh.positions.map((v,i)=>v-(i%3<2?pivot[i%3]:0));
    blade.transform.position=[...pivot,0];blade.transform.rotation=[0,0,degrees];
    for(const role of ['hull-stern','rudder-bracket','prop-reference'])assert.ok(intersectionVolume(blade,part(role))<.05,role);
  }
});
test('regeneration changes hull dimensions without uniformly scaling hardware or enclosure',()=>{
  const next=engine.execute('aeroMini',{length:380,beam:152,hullDepth:56,wall:2.8});
  for(const role of ['battery-reference','electronics-box','motor-reference']){
    const a=bounds(part(role).mesh),b=bounds(next.parts.find(p=>p.aeroMiniRole===role).mesh);a.size.forEach((n,i)=>near(n,b.size[i]));
  }
  const changed=engine.execute('aeroMini',{motorDiameter:24,motorLength:30,shaftTubeDiameter:5});
  near(bounds(changed.parts.find(p=>p.aeroMiniRole==='motor-reference').mesh).size[1],24);
  assert.notDeepEqual(changed.parts.find(p=>p.aeroMiniRole==='motor-saddle').mesh,part('motor-saddle').mesh);
  for(const [diameter,length]of [[14,20],[20.1,25]]){
    const compact=engine.execute('aeroMini',{motorDiameter:diameter,motorLength:length});
    const saddle=compact.parts.find(p=>p.aeroMiniRole==='motor-saddle');
    assert.ok(meshStats(saddle.mesh).closed);
    assert.ok(intersectionVolume(saddle,compact.parts.find(p=>p.aeroMiniRole==='motor-reference'))<.05);
    assert.ok(intersectionVolume(saddle,compact.parts.find(p=>p.aeroMiniRole==='hull-stern'))<.05);
  }
  assert.throws(()=>aeroConfig({wall:0}),/wall/);assert.throws(()=>aeroConfig({length:Infinity}),/length/);
});
test('saved recipe and separate part identities survive reopening and undo',()=>{
  const project={format:'blueprint-caddy-3d',version:1,title:'Aero Mini',parts:boat.parts,reference:null,sketch:{plane:'XY',points:[],closed:false,depth:10},aeroMiniSource:{version:1,parameters:boat.parameters,partIds:boat.parts.map(p=>p.id),placement:[0,0,0]}};
  const loaded=validateProject(JSON.parse(JSON.stringify(project)));assert.deepEqual(loaded,project);
  const history=new History();history.push(loaded);loaded.aeroMiniSource.parameters.length=380;assert.equal(history.undo(loaded).aeroMiniSource.parameters.length,355.6);
});
test('exports reject hardware proxies and accidental fusion of removable boat components',()=>{
  assert.throws(()=>engine.execute('print',{parts:boat.parts}),/reference/);
  assert.throws(()=>engine.execute('print',{parts:[part('hull-bow'),part('deck-bow')]}),/individually/);
  assert.throws(()=>engine.execute('print',{parts:[part('prop-reference')]}),/reference/);
  const hidden=engine.execute('aeroMini',{showHardware:false});assert.equal(hidden.parts.length,12);
  for(const p of hidden.parts)assert.deepEqual(p.mesh,part(p.aeroMiniRole).mesh);
});

test('cockpit revision preserves both original hull meshes and the established length and beam',async()=>{
  const original=JSON.parse(await readFile(new URL('./fixtures/aero-mini-original-hull.json',import.meta.url),'utf8'));
  assert.equal(boat.parameters.length,original.parameters.length);assert.equal(boat.parameters.beam,original.parameters.beam);
  for(const [role,digest]of Object.entries(original.hashes))assert.equal(createHash('sha256').update(JSON.stringify(part(role).mesh)).digest('hex'),digest,role);
});
test('wider cockpit is open at both sides, retains a floor, and larger curved seat backs remain connected',()=>{
  const p=boat.parameters,z=p.hullDepth-22+p.wall+p.clearance,x=p.length*.035+5;
  near(boat.layout.cockpitOpening[1],110.9472,.0001);
  for(const y of [-50,50])assert.ok(intersectionVolume(part('deck-cockpit'),probe([8,3,1],[p.length*.035,y,p.hullDepth+p.wall+p.clearance-.5]))<.01);
  assert.ok(intersectionVolume(part('deck-cockpit'),probe([8,8,1],[p.length*.035,0,z-1.2]))>63);
  for(const [index,y]of [[1,-p.beam*.195],[2,p.beam*.195]]){
    const seat=part(`seat-${index}`),stats=meshStats(seat.mesh);near(stats.size[1],42);near(stats.max[2],88.9);assert.equal(stats.components,1);
    // Empty center ahead of the back, solid side wings: a real concave back.
    assert.ok(intersectionVolume(seat,probe([.8,2,2],[x+17.5,y,z+20]))<.01);
    for(const side of [-1,1])assert.ok(intersectionVolume(seat,probe([.8,2,2],[x+17.5,y+side*14,z+20]))>1);
  }
});
test('cockpit deck lifts vertically with the seats while foredeck and fixed internals stay in place',()=>{
  const movingRoles=new Set(['deck-cockpit','seat-1','seat-2']);
  const moving=boat.parts.filter(p=>movingRoles.has(p.aeroMiniRole)),fixed=boat.parts.filter(p=>!movingRoles.has(p.aeroMiniRole));
  for(let lift=1;lift<=70;lift++)for(const source of moving){
    const raised={...source,transform:{...source.transform,position:[0,0,lift]}},a=meshStats(source.mesh);
    for(const stationary of fixed){const b=bounds(stationary.mesh);
      if(a.max[0]<=b.min[0]||a.min[0]>=b.max[0]||a.max[1]<=b.min[1]||a.min[1]>=b.max[1]||a.max[2]+lift<=b.min[2]||a.min[2]+lift>=b.max[2])continue;
      assert.ok(intersectionVolume(raised,stationary)<.05,`${source.name} at ${lift} mm lift hits ${stationary.name}`);
    }
  }
});
test('removing the cockpit deck leaves a clear tool-access column and an upward motor-removal path',()=>{
  const motor=part('motor-reference'),m=bounds(motor.mesh),removed=new Set(['deck-cockpit','seat-1','seat-2','motor-reference']);
  const fixed=boat.parts.filter(p=>!removed.has(p.aeroMiniRole));
  const accessHeight=boat.parameters.hullDepth+40-m.max[2];
  const access=probe([m.size[0]+16,m.size[1]+16,accessHeight],[m.center[0],m.center[1],m.max[2]+accessHeight/2]);
  for(const stationary of fixed)assert.ok(intersectionVolume(access,stationary)<.05,stationary.name);
  for(let lift=1;lift<=60;lift++){
    const raised={...motor,transform:{...motor.transform,position:[0,0,lift]}};
    for(const role of ['hull-stern','motor-saddle','servo-reference','shaft-reference'])assert.ok(intersectionVolume(raised,part(role))<.05,`${role} at ${lift}`);
  }
});
