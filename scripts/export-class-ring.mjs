// Reproducible reference-template artifacts. Runs the same engine and exporters as Studio.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGeometryEngine} from '../studio/geometry.js';
import {ringBundle,ringProject,zipFiles,filamentSlot} from '../studio/ring-export.js';
import {encodeSTL,meshStats} from '../studio/mesh.js';
import {unzipSync,strFromU8} from 'fflate';

const root=fileURLToPath(new URL('../',import.meta.url));
const dir=path.join(root,'artifacts/class-ring/release');
await fs.mkdir(dir,{recursive:true});
const engine=await createGeometryEngine(),ring=engine.execute('classRing',{}),band=engine.execute('classRing',{...ring.parameters,sizingBand:true});
const files=unzipSync(ringBundle(ring));
files['size-12-test-band.stl']=new Uint8Array(encodeSTL(band.parts[0].mesh));
const manifest=JSON.parse(strFromU8(files['manifest.json']));
manifest.sizingBand={filename:'size-12-test-band.stl',innerDiameterMm:21.49,filamentSlot:1};
manifest.assemblyVerification=ring.assemblyStats;manifest.maxPairwiseOverlapMm3=ring.maxOverlap;
files['manifest.json']=new TextEncoder().encode(JSON.stringify(manifest,null,2));
for(const [name,data]of Object.entries(files))await fs.writeFile(path.join(dir,name),data);
await fs.writeFile(path.join(dir,'2019-class-ring-aligned-STLs.zip'),zipFiles(files));
await fs.writeFile(path.join(dir,'2019-class-ring.bc3d'),JSON.stringify(ringProject(ring),null,2));
await fs.writeFile(path.join(dir,'geometry-verification.json'),JSON.stringify({recipeRevision:ring.recipeRevision,dimensions:ring.dimensions,assembly:ring.assemblyStats,maxPairwiseOverlapMm3:ring.maxOverlap,parts:ring.parts.map(p=>({role:p.ringRole,color:p.color,filamentSlot:filamentSlot(p),...meshStats(p.mesh)}))},null,2));

// Neutral 3MF is an intermediate for CLI verification, not an AMS deliverable.
// Bambu Studio will supply its native project structure before assigning filaments.
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const body=ring.parts.filter(p=>!['stone','seat'].includes(p.ringRole)),other=ring.parts.filter(p=>['stone','seat'].includes(p.ringRole)),ordered=[...body,...other];
let resources='';
for(let i=0;i<ordered.length;i++){
  const p=ordered[i],m=p.mesh,vertices=[],triangles=[];
  for(let k=0;k<m.positions.length;k+=3)vertices.push(`<vertex x="${m.positions[k]}" y="${m.positions[k+1]}" z="${m.positions[k+2]}"/>`);
  for(let k=0;k<m.indices.length;k+=3)triangles.push(`<triangle v1="${m.indices[k]}" v2="${m.indices[k+1]}" v3="${m.indices[k+2]}"/>`);
  resources+=`<object id="${i+1}" name="${esc(p.ringRole)}" type="model"><mesh><vertices>${vertices.join('')}</vertices><triangles>${triangles.join('')}</triangles></mesh></object>`;
}
const bodyId=ordered.length+1;
resources+=`<object id="${bodyId}" name="2019 AMS body" type="model"><components>${body.map((_,i)=>`<component objectid="${i+1}"/>`).join('')}</components></object>`;
const build=`<item objectid="${bodyId}"/>`+other.map((p,i)=>`<item objectid="${body.length+i+1}" transform="1 0 0 0 1 0 0 0 1 ${i?50:-50} 0 ${-meshStats(p.mesh).min[2]}"/>`).join('');
const core={
  '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
  '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
  '3D/3dmodel.model':`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${resources}</resources><build>${build}</build></model>`,
};
await fs.writeFile(path.join(dir,'../verification-core.3mf'),zipFiles(core));
await fs.writeFile(path.join(dir,'../verification-role-order.json'),JSON.stringify({body:body.map(p=>({role:p.ringRole,slot:filamentSlot(p)})),other:other.map(p=>({role:p.ringRole,slot:filamentSlot(p)}))},null,2));
console.log(`Exported ${ring.parts.length} checked parts, size-12 band and editable project to ${dir}`);
