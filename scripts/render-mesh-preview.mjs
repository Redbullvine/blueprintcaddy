// Headless depth-buffer renderer for engineering previews of the exported meshes.
import {deflateSync} from 'node:zlib';
import {worldMesh} from '../studio/mesh.js';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),norm=a=>a.map(v=>v/Math.hypot(...a));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data){const body=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const byte of body)crc=crcTable[(crc^byte)&255]^(crc>>>8);const size=Buffer.alloc(4),sum=Buffer.alloc(4);size.writeUInt32BE(data.length);sum.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([size,body,sum]);}
function png(width,height,pixels){const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;const rows=Buffer.alloc(height*(width*3+1));for(let y=0;y<height;y++)rows.set(pixels.subarray(y*width*3,(y+1)*width*3),y*(width*3+1)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);}
export function renderParts(parts,{width=1000,height=650,view=[-1.1,-1.45,1.15],background=[235,240,244],padding=40}={}){
  const camera=norm(view),right=norm(cross([0,0,1],camera)),up=cross(camera,right),light=norm([-.5,-.8,1.6]);
  const faces=[],lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
  for(const part of parts){
    const mesh=worldMesh(part),vertices=Array.from({length:mesh.positions.length/3},(_,i)=>mesh.positions.slice(i*3,i*3+3)),projected=vertices.map(p=>[dot(p,right),-dot(p,up),dot(p,camera)]);
    for(const v of projected)for(let i=0;i<2;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}
    for(let i=0;i<mesh.indices.length;i+=3){
      const ids=mesh.indices.slice(i,i+3),[a,b,c]=ids.map(j=>vertices[j]),n=cross(b.map((v,j)=>v-a[j]),c.map((v,j)=>v-a[j]));
      if(Math.hypot(...n)<1e-12||dot(n,camera)<=0)continue;
      const shade=.46+.54*Math.max(0,dot(norm(n),light)),color=[1,3,5].map(j=>Math.round(parseInt(part.color.slice(j,j+2),16)*shade));
      faces.push({points:ids.map(j=>projected[j]),color});
    }
  }
  const scale=Math.min((width-padding*2)/(hi[0]-lo[0]),(height-padding*2)/(hi[1]-lo[1])),offset=[width/2-(lo[0]+hi[0])/2*scale,height/2-(lo[1]+hi[1])/2*scale];
  const pixels=new Uint8Array(width*height*3),depth=new Float64Array(width*height).fill(-Infinity);for(let i=0;i<pixels.length;i+=3)pixels.set(background,i);
  const edge=(a,b,p)=>(p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]);
  for(const face of faces){
    const [a,b,c]=face.points.map(p=>[p[0]*scale+offset[0],p[1]*scale+offset[1],p[2]]),area=edge(a,b,c);if(Math.abs(area)<1e-10)continue;
    const minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),maxX=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0]))),minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),maxY=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const q=[x+.5,y+.5],u=edge(b,c,q)/area,v=edge(c,a,q)/area,w=1-u-v;if(u<-1e-7||v<-1e-7||w<-1e-7)continue;
      const z=u*a[2]+v*b[2]+w*c[2],index=y*width+x;if(z>depth[index]){depth[index]=z;pixels.set(face.color,index*3);}
    }
  }
  return png(width,height,pixels);
}
