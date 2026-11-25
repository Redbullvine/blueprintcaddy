// Measure binary STL surfaces independently of the CAD recipe metadata.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=new URL('../artifacts/class-ring/release/',import.meta.url);
async function triangles(name){const b=await fs.readFile(new URL(name,dir)),n=b.readUInt32LE(80);assert.equal(b.length,84+50*n);return Array.from({length:n},(_,i)=>Array.from({length:3},(_,j)=>Array.from({length:3},(_,k)=>b.readFloatLE(84+i*50+12+j*12+k*4))));}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function hits(mesh,origin,dir){const result=[];for(const [a,b,c]of mesh){const e1=sub(b,a),e2=sub(c,a),h=cross(dir,e2),det=dot(e1,h);if(Math.abs(det)<1e-10)continue;const s=sub(origin,a),u=dot(s,h)/det;if(u<0||u>1)continue;const q=cross(s,e1),v=dot(dir,q)/det;if(v<0||u+v>1)continue;const t=dot(e2,q)/det;if(t>1e-7)result.push(t);}return [...new Set(result.map(n=>n.toFixed(6)))].map(Number).sort((a,b)=>a-b);}
const body=await triangles('1_BLACK_body.stl'),letters=await triangles('2_WHITE_lettering.stl'),band=await triangles('size-12-test-band.stl');
const r=21.49/2,zc=r+2.4,diameters=[],bandDiameters=[],walls=[],cuts=[];
for(let i=0;i<160;i++){const a=(i+.271)*Math.PI*2/160,d=[Math.sin(a),0,Math.cos(a)];diameters.push(hits(body,[0,1.5,zc],d)[0]*2);bandDiameters.push(hits(band,[0,0,3.2],[Math.sin(a),Math.cos(a),0])[0]*2);if(Math.cos(a)<-.35)for(const y of [-.45,0,.45]){const h=hits(body,[0,y,zc],d);walls.push(h[1]-h[0]);cuts.push(h[0]-r);}}
const yearStrokeWidths=[];for(const x of [-8.85,8.85]){const h=hits(letters,[x,-20,29.968],[0,1,0]);for(let i=0;i<h.length;i+=2)yearStrokeWidths.push(h[i+1]-h[i]);}
const result={units:'mm',surface:'serialized binary STL',angularSamples:160,bodyBoreDiameterRange:[Math.min(...diameters),Math.max(...diameters)],sizingBandBoreDiameterRange:[Math.min(...bandDiameters),Math.max(...bandDiameters)],minimumSampledCentralLowerShank:Math.min(...walls),maximumSampledEngravingDepth:Math.max(...cuts),minimumYearStrokeAtLetterMidHeight:Math.min(...yearStrokeWidths),yearStrokeSampleWidths:yearStrokeWidths,limits:'Samples are not a global medial-axis wall analysis. Rounded rims and pointed emblem tips taper. Physical print measurements remain necessary.'};
assert.ok(result.bodyBoreDiameterRange[0]>=21.488&&result.bodyBoreDiameterRange[1]<=21.493);assert.ok(result.minimumSampledCentralLowerShank>=1.995);assert.ok(result.minimumYearStrokeAtLetterMidHeight>=.5);
await fs.writeFile(new URL('dimension-measurements.json',dir),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
