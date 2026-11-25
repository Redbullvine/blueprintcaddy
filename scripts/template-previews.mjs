// Original previews rendered from the same real meshes used by the editor.
// A depth buffer resolves occlusion through holes; sorting whole triangles alone
// can incorrectly paint cavity faces across the outer walls of a solid.
import { mkdir,writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { createGeometryEngine } from '../studio/geometry.js';
import { TEMPLATES } from '../studio/templates.js';
import { worldMesh } from '../studio/mesh.js';
const engine=await createGeometryEngine(),folder=new URL('../assets/templates/',import.meta.url);await mkdir(folder,{recursive:true});
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0),camera=[.57735,-.57735,.57735],up=[-.408248,.408248,.816497],right=[.707107,.707107,0],light=[-.3,-.5,.8124];
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data){
  const body=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const byte of body)crc=crcTable[(crc^byte)&255]^(crc>>>8);
  const length=Buffer.alloc(4),sum=Buffer.alloc(4);length.writeUInt32BE(data.length);sum.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([length,body,sum]);
}
function png(width,height,pixels){
  const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
  const rows=Buffer.alloc(height*(width*3+1));for(let y=0;y<height;y++)rows.set(pixels.subarray(y*width*3,(y+1)*width*3),y*(width*3+1)+1);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}
function render(faces,scale,offset){
  const width=400,height=320,pixels=new Uint8Array(width*height*3),depth=new Float64Array(width*height).fill(-Infinity);
  for(let i=0;i<pixels.length;i+=3)pixels.set([17,28,41],i);
  const edge=(a,b,p)=>(p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]);
  for(const face of faces){
    const [a,b,c]=face.points.map(p=>[(p[0]*scale+offset[0])*2,(p[1]*scale+offset[1])*2,p[2]]),area=edge(a,b,c);if(Math.abs(area)<1e-9)continue;
    const minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),maxX=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0])));
    const minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),maxY=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const point=[x+.5,y+.5],u=edge(b,c,point)/area,v=edge(c,a,point)/area,w=1-u-v;
      if(u< -1e-8||v< -1e-8||w< -1e-8)continue;
      const z=u*a[2]+v*b[2]+w*c[2],index=y*width+x;
      if(z>depth[index]){depth[index]=z;pixels.set(face.color,index*3);}
    }
  }
  return png(width,height,pixels).toString('base64');
}
for(const definition of TEMPLATES){
  const {parts}=engine.execute('template',{id:definition.id}),faces=[],all=[];
  for(const part of parts){
    const mesh=worldMesh(part),vertices=Array.from({length:mesh.positions.length/3},(_,i)=>mesh.positions.slice(i*3,i*3+3));
    const projected=vertices.map(p=>[dot(p,right),-dot(p,up),dot(p,camera)]);all.push(...projected);
    for(let i=0;i<mesh.indices.length;i+=3){
      const indices=mesh.indices.slice(i,i+3),[a,b,c]=indices.map(j=>vertices[j]),u=b.map((v,j)=>v-a[j]),v=c.map((n,j)=>n-a[j]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n);if(!length||dot(n,camera)<=0)continue;
      const shade=.55+.45*Math.max(0,dot(n.map(v=>v/length),light));
      const color=[1,3,5].map(j=>Math.round(parseInt(part.color.slice(j,j+2),16)*shade));
      const points=indices.map(j=>projected[j]);faces.push({points,color});
    }
  }
  const min=[Infinity,Infinity],max=[-Infinity,-Infinity];for(const p of all)for(let i=0;i<2;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}
  const scale=Math.min(180/(max[0]-min[0]),140/(max[1]-min[1])),offset=[100-(min[0]+max[0])/2*scale,80-(min[1]+max[1])/2*scale];
  const title=definition.name.replaceAll('&','&amp;'),raster=render(faces,scale,offset);
  await writeFile(new URL(definition.id+'.svg',folder),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><title>${title}</title><defs><clipPath id="frame"><rect width="200" height="160" rx="12"/></clipPath></defs><image width="200" height="160" clip-path="url(#frame)" href="data:image/png;base64,${raster}"/></svg>`);
  console.log(`${definition.name}: ${parts.length} editable parts`);
}
