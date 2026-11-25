import { FONT_DATA } from './font-data.js';
import { textConfig } from './text-config.js';

const midpoint = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
function segmentDistance(p,a,b) {
  const x=b[0]-a[0], y=b[1]-a[1], d=x*x+y*y;
  const t=d?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/d)):0;
  return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);
}
function flatten(path, factor, offset) {
  const contours=[]; let contour=[], current;
  const point=(x,y)=>[x*factor+offset[0],y*factor+offset[1]];
  const push=p=>{if(!contour.length||Math.hypot(p[0]-contour.at(-1)[0],p[1]-contour.at(-1)[1])>1e-7)contour.push(p);current=p;};
  const close=()=>{if(contour.length>1&&Math.hypot(contour[0][0]-contour.at(-1)[0],contour[0][1]-contour.at(-1)[1])<1e-7)contour.pop();if(contour.length>=3)contours.push(contour);contour=[];};
  const quadratic=(a,b,c,level=0)=>{if(level>=12||segmentDistance(b,a,c)<=.015){push(c);return;}const ab=midpoint(a,b),bc=midpoint(b,c),m=midpoint(ab,bc);quadratic(a,ab,m,level+1);quadratic(m,bc,c,level+1);};
  const cubic=(a,b,c,d,level=0)=>{if(level>=12||Math.max(segmentDistance(b,a,d),segmentDistance(c,a,d))<=.015){push(d);return;}const ab=midpoint(a,b),bc=midpoint(b,c),cd=midpoint(c,d),abc=midpoint(ab,bc),bcd=midpoint(bc,cd),m=midpoint(abc,bcd);cubic(a,ab,abc,m,level+1);cubic(m,bcd,cd,d,level+1);};
  for(const [op,...v] of path){
    if(op==='M'){close();push(point(v[0],v[1]));}
    else if(op==='L')push(point(v[0],v[1]));
    else if(op==='Q')quadratic(current,point(v[0],v[1]),point(v[2],v[3]));
    else if(op==='C')cubic(current,point(v[0],v[1]),point(v[2],v[3]),point(v[4],v[5]));
    else if(op==='Z')close();
  }
  close();return contours;
}

export function layoutText(input) {
  const source=textConfig(input), font=FONT_DATA[source.font], factor=source.height/font.capHeight;
  const missing=[...new Set([...source.text].filter(c=>c!=='\n'&&!Object.hasOwn(font.glyphs,c)))];
  if(missing.length)throw new Error(`This font does not include: ${missing.slice(0,8).map(c=>JSON.stringify(c)).join(', ')}. Use Latin letters, numbers or supported punctuation.`);
  const glyphs=[], lineWidths=[]; let points=0;
  source.text.split('\n').forEach((line,index)=>{
    let cursor=0, previous='';const items=[];
    for(const c of line){
      const glyph=font.glyphs[c];
      if(previous)cursor+=(font.kern[previous+c]||0)*factor+source.spacing;
      items.push({glyph,x:cursor});cursor+=glyph.advance*factor;previous=c;
    }
    lineWidths.push(cursor);
    const start=source.align==='center'?-cursor/2:source.align==='right'?-cursor:0;
    for(const {glyph,x}of items){
      const contours=flatten(glyph.path,factor,[start+x,-index*source.height*1.65]);
      points+=contours.reduce((s,c)=>s+c.length,0);
      if(points>60000)throw new Error('Lettering is too detailed. Use fewer characters or a smaller height.');
      if(contours.length)glyphs.push(contours);
    }
  });
  if(!glyphs.length)throw new Error('This text has no visible outlines.');
  const min=[Infinity,Infinity],max=[-Infinity,-Infinity];
  for(const contours of glyphs)for(const contour of contours)for(const p of contour)for(let d=0;d<2;d++){min[d]=Math.min(min[d],p[d]);max[d]=Math.max(max[d],p[d]);}
  const size=max.map((v,i)=>v-min[i]),center=max.map((v,i)=>(v+min[i])/2);
  if(size.some(v=>v>3000))throw new Error('Lettering exceeds 3,000 mm. Reduce its height, spacing or length.');
  for(const contours of glyphs)for(const contour of contours)for(const p of contour){p[0]-=center[0];p[1]-=center[1];}
  return {source,glyphs,size,lineWidths,points};
}

export function textPreview(input) {
  const {glyphs,size}=layoutText(input);
  // Separate glyph paths use nonzero fill, matching the solid union operation.
  const paths=glyphs.map(contours=>contours.map(c=>c.map((p,i)=>`${i?'L':'M'}${p[0].toFixed(4)},${(-p[1]).toFixed(4)}`).join(' ')+'Z').join(' '));
  return {paths,width:size[0],height:size[1]};
}

export function buildText({CrossSection,extract}, input) {
  const layout=layoutText(input);let cross, solid, rotated;
  try {
    // Each glyph is filled on its own before union: overlapping script letters
    // cannot cancel each other's areas or incorrectly fill their own counters.
    for(const contours of layout.glyphs){
      const glyph=new CrossSection(contours,'NonZero');
      if(!cross){cross=glyph;continue;}
      let next;try{next=cross.add(glyph);}finally{glyph.delete();}
      cross.delete();cross=next;
    }
    solid=cross.extrude(layout.source.depth);
    if(layout.source.plane==='XZ')rotated=solid.rotate([90,0,0]);
    if(layout.source.plane==='YZ')rotated=solid.rotate([90,0,90]);
    return {mesh:extract(rotated||solid),source:layout.source};
  }finally{rotated?.delete();solid?.delete();cross?.delete();}
}
