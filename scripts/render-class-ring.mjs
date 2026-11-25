// Rasterize the real exported triangles for a reproducible review image. No mockup.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import sharp from 'sharp';
import {worldMesh} from '../studio/mesh.js';
const dir=new URL('../artifacts/class-ring/release/',import.meta.url);
const project=JSON.parse(await readFile(new URL('2019-class-ring.bc3d',dir),'utf8'));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a));
for(const [name,eye]of Object.entries({perspective:[1,-1.5,1.15],stone:[0,-.01,1],helmet:[-1,-.15,.4],sagittarius:[1,-.15,.4],interior:[0,-1,.25]})){
  const view=unit(eye),right=unit(cross([0,0,1],view)),up=unit(cross(view,right)),center=[0,0,16],triangles=[];
  for(const p of project.parts){const mesh=worldMesh(p),rgb=[1,3,5].map(i=>parseInt(p.color.slice(i,i+2),16));
    for(let i=0;i<mesh.indices.length;i+=3){const pts=mesh.indices.slice(i,i+3).map(k=>mesh.positions.slice(k*3,k*3+3)),n=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));if(dot(n,view)<=0)continue;
      const light=.38+.62*Math.max(0,dot(n,unit([-.4,-.6,1]))),color=rgb.map(c=>Math.round(Math.min(255,c*light+(p.ringRole==='body'?18:7))));
      const points=pts.map(p=>sub(p,center)).map(p=>`${(480+dot(p,right)*18).toFixed(2)},${(420-dot(p,up)*18).toFixed(2)}`).join(' ');
      triangles.push({depth:dot(pts.reduce((a,p)=>a.map((v,k)=>v+p[k]/3),[0,0,0]),view),svg:`<polygon points="${points}" fill="rgb(${color})" stroke="rgb(${color})" stroke-width=".35"/>`});
    }
  }
  triangles.sort((a,b)=>a.depth-b.depth);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="800"><rect width="960" height="800" fill="#101925"/><text x="38" y="46" font-family="Arial" font-size="20" fill="#bed1df">BLUEPRINT CADDY 3D · ${name.toUpperCase()}</text><text x="38" y="78" font-family="Arial" font-size="16" fill="#8ddec5">Actual mesh · US 12 · 21.49 mm bore · black / white / blue</text>${triangles.map(t=>t.svg).join('')}<text x="38" y="764" font-family="Arial" font-size="16" fill="#9dafc4">Plastic prototype · Dream Big Love Dad engraved inside · No paint</text></svg>`;
  await writeFile(new URL(name+'.png',dir),await sharp(Buffer.from(svg)).png().toBuffer());
}
console.log('Five actual-geometry renders saved.');
