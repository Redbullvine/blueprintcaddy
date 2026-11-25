import { writeFile, mkdir } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { createGeometryEngine } from '../studio/geometry.js';
import { identity, validateProject } from '../studio/mesh.js';
const engine=await createGeometryEngine();
const folder=new URL('../examples/',import.meta.url);await mkdir(folder,{recursive:true});
const part=(mesh,name)=>({id:crypto.randomUUID(),name,color:'#80bcae',mesh,transform:identity(),sculpted:false});
const base=part(engine.execute('primitive',{kind:'rounded',width:60,depth:40,height:12,radius:3}),'Rounded blank');base.transform.position[2]=6;
const tool=part(engine.execute('primitive',{kind:'cylinder',width:12,depth:12,height:30}),'Hole cutter');tool.transform.position[2]=6;
const mesh=engine.execute('combine',{parts:[base,tool],operation:'subtract'});
const project={format:'blueprint-caddy-3d',version:1,title:'Rounded coupon with through hole',parts:[part(mesh,'Rounded coupon')],reference:null,sketch:{plane:'XY',points:[],closed:false,depth:10}};
validateProject(project);
await writeFile(new URL('rounded-coupon.bc3d',folder),JSON.stringify(project));
const exported=engine.execute('print',{parts:project.parts,bed:[256,256,256]});
await writeFile(new URL('rounded-coupon.stl',folder),new Uint8Array(exported.stl));
// Original schematic fixture. The outer rectangle is 300 by 180 pixels.
const width=500,height=360,data=Buffer.alloc((width*3+1)*height,255);
for(let y=0;y<height;y++){
  const offset=y*(width*3+1);data[offset]=0;
  for(let x=0;x<width;x++){
    const border=((Math.abs(x-100)<=1||Math.abs(x-400)<=1)&&y>=90&&y<=270)||((Math.abs(y-90)<=1||Math.abs(y-270)<=1)&&x>=100&&x<=400);
    const circle=Math.abs(Math.hypot(x-250,y-180)-35)<1.4;
    const measure=(y>=306&&y<=308&&x>=100&&x<=400)||((x===100||x===400)&&y>=297&&y<=316);
    const color=border||circle?35:measure?120:250;
    for(let c=0;c<3;c++)data[offset+1+x*3+c]=color;
  }
}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,body){const t=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(body.length);crc.writeUInt32BE(crc32(Buffer.concat([t,body])));return Buffer.concat([length,t,body,crc]);}
const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
await writeFile(new URL('sketch-reference.png',folder),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))]));
console.log(JSON.stringify({example:'rounded-coupon',triangles:exported.stats.triangles,dimensions:exported.stats.size,closed:exported.stats.closed,stlBytes:exported.stl.byteLength},null,2));
