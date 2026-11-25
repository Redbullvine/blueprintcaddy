// Check native Bambu transforms and the actual generated color extrusion paths.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {XMLParser} from 'fast-xml-parser';
import {meshStats} from '../studio/mesh.js';
const dir=new URL('../artifacts/class-ring/',import.meta.url);
const project=JSON.parse(await fs.readFile(new URL('release/2019-class-ring.bc3d',dir),'utf8'));
const files=unzipSync(await fs.readFile(new URL('bambu-v2-colors/sliced.3mf',dir)));
const xml=new XMLParser({ignoreAttributes:false,attributeNamePrefix:'',parseAttributeValue:false});
const array=x=>x===undefined?[]:Array.isArray(x)?x:[x];
const model=xml.parse(strFromU8(files['3D/3dmodel.model'])).model;
const metadata=xml.parse(strFromU8(files['Metadata/model_settings.config'])).config;
const objects=array(model.resources.object),settings=array(metadata.object);
const meta=(s,k)=>array(s.metadata).find(m=>m.key===k)?.value;
const transform=(p,t='1 0 0 0 1 0 0 0 1 0 0 0')=>{const m=t.split(/\s+/).map(Number);return [0,1,2].map(k=>p[0]*m[k]+p[1]*m[k+3]+p[2]*m[k+6]+m[k+9]);};
const bodySettings=settings.find(s=>meta(s,'name')==='2019 AMS body');
const bodyObject=objects.find(o=>o.id===bodySettings.id),bodyItem=array(model.build.item).find(i=>i.objectid===bodyObject.id);
const nativeMeshes=new Map(),alignment=[];
for(const component of array(bodyObject.components.component)){
  const path=component['p:path'].replace(/^\//,'');
  if(!nativeMeshes.has(path))nativeMeshes.set(path,array(xml.parse(strFromU8(files[path])).model.resources.object));
  const object=nativeMeshes.get(path).find(o=>o.id===component.objectid),partSettings=array(bodySettings.part).find(p=>p.id===component.objectid);
  const label=meta(partSettings,'name'),role=label.split(' ').slice(1).join(' '),original=project.parts.find(p=>p.ringRole===role);
  assert.ok(original,`Unknown role ${role}`);
  const vertices=array(object.mesh.vertices.vertex).map(v=>transform([+v.x,+v.y,+v.z],component.transform));
  const actual={positions:vertices.flat(),indices:array(object.mesh.triangles.triangle).flatMap(t=>[+t.v1,+t.v2,+t.v3])};
  // Float32 and XML serialization can move vertices by microns. Bounds plus a
  // nearest-vertex spatial index check verify the complete partition alignment.
  const grid=.001,buckets=new Map(),cell=p=>p.map(x=>Math.floor(x/grid));
  for(let i=0;i<original.mesh.positions.length;i+=3){const p=original.mesh.positions.slice(i,i+3),key=cell(p).join(',');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
  let maximum=0;
  for(const p of vertices){const c=cell(p);let nearest=Infinity;for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)for(const q of buckets.get([c[0]+x,c[1]+y,c[2]+z].join(','))||[])nearest=Math.min(nearest,Math.hypot(...p.map((v,k)=>v-q[k])));assert.ok(nearest<.001,`${role} moved by ${nearest}`);maximum=Math.max(maximum,nearest);}
  const a=meshStats(actual),b=meshStats(original.mesh);assert.ok(a.closed);assert.equal(a.triangles,b.triangles);assert.equal(a.components,b.components);
  alignment.push({role,maximumVertexDifferenceMm:maximum,triangles:a.triangles,closed:a.closed,filament:Number(meta(partSettings,'extruder'))});
}
assert.equal(alignment.length,5);

function shellBounds(mesh){
  const parent=Array.from({length:mesh.positions.length/3},(_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(let i=0;i<mesh.indices.length;i+=3){const [a,b,c]=mesh.indices.slice(i,i+3);parent[find(a)]=find(b);parent[find(b)]=find(c);}
  const shells=new Map();for(const i of new Set(mesh.indices)){const key=find(i);if(!shells.has(key))shells.set(key,{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],extrudingMoves:0,extrudedFilamentMm:0});const s=shells.get(key),p=transform(mesh.positions.slice(i*3,i*3+3),bodyItem.transform);for(let k=0;k<3;k++){s.min[k]=Math.min(s.min[k],p[k]);s.max[k]=Math.max(s.max[k],p[k]);}}
  return [...shells.values()];
}
const checks=project.parts.filter(p=>['lettering','left-art','right-art','blue-accent'].includes(p.ringRole)).map(p=>({role:p.ringRole,filament:['lettering','left-art'].includes(p.ringRole)?2:3,shells:shellBounds(p.mesh)}));
const gcode=await fs.readFile(new URL('bambu-v2-colors/plate_1.gcode',dir),'utf8');
let position=[0,0,0],filament=0,feature='',printing=false,relativeE=true,lastE=0;
const accepted=new Set(['Outer wall','Inner wall','Top surface','Bottom surface','Bridge','Overhang wall','Internal solid infill','Gap infill','Sparse infill']);
for(const line of gcode.split(/\r?\n/)){
  const tool=line.match(/^\s*M620 S([0-2])A/);if(tool)filament=Number(tool[1])+1;
  const f=line.match(/^; FEATURE: (.*)/);if(f)feature=f[1];
  if(line.startsWith('; start printing object'))printing=true;if(line.startsWith('; stop printing object'))printing=false;
  if(/^M83\b/.test(line))relativeE=true;if(/^M82\b/.test(line))relativeE=false;
  const reset=line.match(/^G92 E([\d.-]+)/);if(reset)lastE=+reset[1];
  if(!/^G[0123]\s/.test(line))continue;
  const values=Object.fromEntries([...line.split(';')[0].matchAll(/([XYZE])\s*(-?(?:\d*\.\d+|\d+))/g)].map(m=>[m[1],+m[2]])),next=position.map((v,k)=>values['XYZ'[k]]??v);
  const extrusion=values.E===undefined?0:relativeE?values.E:values.E-lastE;if(values.E!==undefined)lastE=values.E;
  if(printing&&accepted.has(feature)&&extrusion>0&&Math.hypot(next[0]-position[0],next[1]-position[1])>.005){const midpoint=next.map((v,k)=>(v+position[k])/2);for(const check of checks)if(check.filament===filament)for(const s of check.shells)if(midpoint.every((v,k)=>v>=s.min[k]-.15&&v<=s.max[k]+.15)){s.extrudingMoves++;s.extrudedFilamentMm+=extrusion;}}
  position=next;
}
for(const check of checks)for(const [i,shell]of check.shells.entries())assert.ok(shell.extrudingMoves>3&&shell.extrudedFilamentMm>.005,`${check.role} island ${i} did not survive slicing`);
assert.equal(checks.find(c=>c.role==='lettering').shells.length,8);
const result={nativeBodyAlignment:alignment,colorIslandToolpaths:checks,allEightYearGlyphsExtruded:true,notes:['Checks measure the generated mesh and G-code. They do not establish physical fit, strength or surface quality.','Island bounding boxes confirm extrusion for each colored shell; layer-by-layer visual and physical review remains necessary.']};
await fs.writeFile(new URL('release/slice-geometry-audit.json',dir),JSON.stringify(result,null,2));
console.log(JSON.stringify({alignment:alignment.map(a=>({role:a.role,maxErrorMm:a.maximumVertexDifferenceMm})),colorIslands:checks.map(c=>({role:c.role,counts:c.shells.map(s=>s.extrudingMoves)}))},null,2));
