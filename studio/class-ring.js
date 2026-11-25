// Reference-led class ring. All surfaces and color boundaries are real solids, in mm.
import {ringConfig,ringDiameter,RING_SIZE_SOURCE} from './ring-config.js';
import {layoutText} from './text-geometry.js';
import {identity,meshStats} from './mesh.js';

function roundedOutline(w,h,r,segments=6){
  const out=[];r=Math.min(r,w/2-.01,h/2-.01);
  for(const [x,y,start]of [[w/2-r,h/2-r,0],[-w/2+r,h/2-r,90],[-w/2+r,-h/2+r,180],[w/2-r,-h/2+r,270]])for(let i=0;i<=segments;i++){
    const a=(start+i*90/segments)*Math.PI/180;out.push([x+r*Math.cos(a),y+r*Math.sin(a)]);
  }return out;
}
function stoneOutline(shape,w,l){
  if(shape==='rectangle'){const c=Math.min(w,l)*.08;return [[-w/2+c,-l/2],[w/2-c,-l/2],[w/2,-l/2+c],[w/2,l/2-c],[w/2-c,l/2],[-w/2+c,l/2],[-w/2,l/2-c],[-w/2,-l/2+c]];}
  const n=shape==='round'?24:32;return Array.from({length:n},(_,i)=>[w/2*Math.cos(i*2*Math.PI/n),l/2*Math.sin(i*2*Math.PI/n)]);
}

export function buildClassRing({Manifold,CrossSection,extract,fromMesh},input={}){
  const p=ringConfig(input),N=256,C=p.clearance,diameter=ringDiameter(p.size)+p.fitAllowance,r=diameter/2,zc=r+p.wall;
  const arena=[],parts=[],solids=[];
  const hold=s=>(arena.push(s),s),move=(s,v)=>hold(s.translate(v)),rotate=(s,v)=>hold(s.rotate(v));
  const add=(a,b)=>hold(a.add(b)),sub=(a,b)=>hold(a.subtract(b));
  const cross=pts=>hold(new CrossSection([pts],'NonZero'));
  const circle=radius=>cross(Array.from({length:N},(_,i)=>{const a=(i+.5)*2*Math.PI/N;return [radius*Math.cos(a),radius*Math.sin(a)];}));
  const bore2=circle(r/Math.cos(Math.PI/N)),offset=(s,d)=>hold(s.offset(d,'Round',2,32));
  const prism=(section,h,z=0)=>move(hold(section.extrude(h)),[0,0,z]);
  const metal=p.metal==='silver'?'#c2cbd5':p.metal==='gold'?p.goldColor:p.bodyColor;
  function part(role,name,solid,color,multi=false){
    solid=hold(solid.simplify(role==='body'?.00005:.0005));const mesh=extract(solid),stats=meshStats(mesh);
    if(!stats.closed||(!multi&&stats.components!==1))throw new Error(`${name}: mesh check failed (${stats.components} shells, ${stats.nonmanifold} nonmanifold edges, ${stats.degenerate} degenerate faces).`);
    parts.push({id:crypto.randomUUID(),name,color,mesh,transform:identity(),sculpted:false,ringRole:role,ringMaterial:role==='stone'?'stone':'filament',ringFinish:p.finish});
    solid=hold(fromMesh(mesh));solids.push({role,solid,stats,name});return solid;
  }
  function textSection(text,height,width){
    if(!text.trim())return null;const layout=layoutText({text,font:'sans-bold',height:Math.max(1,height),depth:.4});
    const scale=Math.min(1,width/layout.size[0]);if(height*scale<.95)throw new Error(`Shorten “${text}”: lettering would be too small to print.`);
    let section;for(const glyph of layout.glyphs){const g=hold(new CrossSection(glyph.map(c=>c.map(pt=>pt.map(v=>v*scale))),'NonZero'));section=section?add(section,g):g;}return section;
  }
  function stroke(points,width=.8){
    let result;for(let i=1;i<points.length;i++){const [a,b]=[points[i-1],points[i]],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),x=-dy/l*width/2,y=dx/l*width/2;const s=cross([[a[0]+x,a[1]+y],[a[0]-x,a[1]-y],[b[0]-x,b[1]-y],[b[0]+x,b[1]+y]]);result=result?add(result,s):s;}
    for(const pt of points){const cap=hold(CrossSection.circle(width/2,20).translate(pt));result=result?add(result,cap):cap;}return result;
  }
  function helmet(){
    const dome=Array.from({length:32},(_,i)=>{const a=Math.PI-i*Math.PI/31;return [-.65+2.6*Math.cos(a),.1+2.6*Math.sin(a)];});
    let s=stroke([...dome,[1.95,-.35],[.55,-.9],[.3,-2.25],[-2.9,-1.95],[-3.25,.1]],.8);
    s=add(s,sub(hold(CrossSection.circle(.95,32).translate([-.85,-.55])),hold(CrossSection.circle(.32,24).translate([-.85,-.55]))));
    for(const line of [[[1.8,-.05],[3.15,-.3],[3,-2.0],[.4,-2.15]],[[1.35,-.85],[3.1,-.85]],[[1.1,-.85],[1.1,-2.1]],[[-.8,-1.3],[.4,-2.15]]])s=add(s,stroke(line,.7));return s;
  }
  function sagittarius(){
    // CENTAUR anatomy: horse haunches, four legs/tail, human torso, drawn bow/arrow.
    let s=cross([[-3.3,-.25],[-2.6,.5],[-.1,.5],[.8,-.2],[.35,-1.1],[-2.5,-1.15],[-3.4,-.75]]);
    s=add(s,cross([[-.3,.15],[-.15,1.55],[.5,2.15],[1.2,1.45],[.65,.05]]));
    s=add(s,hold(CrossSection.circle(.6,24).translate([.55,2.85])));
    const bow=Array.from({length:19},(_,i)=>{const a=-1.05+i*2.1/18;return [2.1+1.1*Math.cos(a),1.35+2.2*Math.sin(a)];});
    const lines=[
      [[-2.6,-.7],[-2.8,-2],[-3.5,-2.8]],[[-1.8,-.75],[-1.35,-1.85],[-2.0,-2.7]],
      [[.1,-.5],[1.25,-1.35],[1.8,-2.6]],[[.2,-.2],[1.45,-.65],[2,-1.4]],
      [[-3,-.25],[-3.8,.4],[-3.7,1.2]],[[.4,1.55],[1.7,1.05],[2.8,1.35]],[[.25,1.45],[-.85,2.05],[1.7,1.35]],
      bow,[bow[0],bow.at(-1)],[[-.8,1.35],[3.65,1.35]],[[3.05,1.95],[3.7,1.35],[3.05,.75]],
    ];for(const line of lines)s=add(s,stroke(line,.72));return s;
  }
  function artwork(kind,text){
    if(kind==='none')return null;if(kind==='helmet')return helmet();if(kind==='archer')return sagittarius();
    if(kind==='initials'){const s=textSection(text,3.1,6.8);if(!s)throw new Error('Enter initials for the selected side.');return offset(s,.1);}
    return cross(Array.from({length:10},(_,i)=>{const a=Math.PI/2+i*Math.PI/5,R=i%2?1.45:3;return [R*Math.cos(a),R*Math.sin(a)];}));
  }
  try{
    if(input.sizingBand===true){part('sizing-band',`BLACK · US ${p.size} sizing band`,prism(sub(circle(r+p.wall),bore2),p.bandWidth),metal);return {parameters:p,parts,sizingBand:true,dimensions:{nominalDiameter:ringDiameter(p.size),innerDiameter:diameter,bandWidth:p.bandWidth,minimumBodyWall:p.wall,facetingError:diameter*(1/Math.cos(Math.PI/N)-1)},notes:['Plastic sizing band. Print at 100% in mm and measure the bore before making the detailed ring.']};}
    const gem2=cross(stoneOutline(p.stoneShape,p.stoneWidth,p.stoneLength));
    const seatInner=offset(gem2,C),seatOuter=offset(gem2,C+.8),socket=offset(seatOuter,C);
    const floor=zc+r+p.wall,seatBottom=floor+C,stoneBottom=seatBottom+.8+C;
    const girdle=stoneBottom+p.stoneDepth*.38,deck=girdle-.35;
    const headW=p.stoneWidth+2*(2*C+.8+3.75),headL=p.stoneLength+2*(2*C+.8+1.25)+(p.school?5:0);
    const radius=a=>r+p.wall+Math.max(0,deck-zc-r-p.wall-.7)*Math.max(0,Math.sin(a))**4;
    const width=a=>{const t=Math.max(0,Math.min(1,(Math.sin(a)+.4)/1.25)),ease=t*t*(3-2*t);return p.bandWidth+(headL*.94-p.bandWidth)*ease;};
    // Smooth annular loft with rounded edges and continuous shoulder taper.
    const positions=[],indices=[];let K;
    for(let i=0;i<N;i++){
      const a=(i+.5)*Math.PI*2/N,inner=r/Math.cos(Math.PI/N),outer=radius(a),profile=roundedOutline(outer-inner,width(a),Math.min(.65,p.wall*.28));K=profile.length;
      for(const [u,y]of profile){const R=(inner+outer)/2+u;positions.push(R*Math.cos(a),y,zc+R*Math.sin(a));}
    }
    for(let i=0;i<N;i++)for(let j=0;j<K;j++){const a=i*K+j,b=((i+1)%N)*K+j,c=((i+1)%N)*K+(j+1)%K,d=i*K+(j+1)%K;indices.push(a,b,c,a,c,d);}
    const bandMesh={positions,indices};if(meshStats(bandMesh).volume<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
    let body=hold(fromMesh(bandMesh));
    const crownPoints=[];
    for(const [z,sx,sy]of [[zc+r-.7,.65,.68],[deck-2.0,.96,.97],[deck-.7,1,1],[deck,.96,.97]])for(const [x,y]of roundedOutline(headW*sx,headL*sy,2,10))crownPoints.push([x,y,z]);
    const crownBore=move(rotate(prism(offset(bore2,.01),70,-35),[90,0,0]),[0,0,zc]);
    body=add(body,sub(hold(Manifold.hull(crownPoints)),crownBore));
    if(p.removableSeat){body=sub(body,prism(socket,30,floor));const seat=sub(prism(seatOuter,girdle+.2-seatBottom,seatBottom),prism(seatInner,30,seatBottom+.8));part('seat','BLACK · removable gemstone seat',seat,metal);}
    const points=[];
    const gemOutline=stoneOutline(p.stoneShape,p.stoneWidth,p.stoneLength);
    for(const [z,scale]of [[0,.55],[p.stoneDepth*.38,1],[p.stoneDepth*.46,1],[p.stoneDepth*.74,.82],[p.stoneDepth,.44]])for(const [x,y]of gemOutline)points.push([x*scale,y*scale,stoneBottom+z]);
    for(let i=0;i<gemOutline.length;i++){const a=gemOutline[i],b=gemOutline[(i+1)%gemOutline.length];points.push([(a[0]+b[0])*.43,(a[1]+b[1])*.43,stoneBottom+p.stoneDepth*.8]);}
    const gem=hold(Manifold.hull(points));if(!p.removableSeat)body=sub(body,gem);part('stone','BLUE · removable faceted gemstone',gem,p.stoneColor);
    // Raised 2019 runs beside BOTH long edges, like the reference image.
    const labelX=p.stoneWidth/2+2*C+.8+1.85,labelLength=Math.min(11.8,p.stoneLength-1.4),labelWidth=3.4;let lettering;
    for(const sign of [-1,1]){
      const bar=move(prism(cross(roundedOutline(labelWidth,labelLength+1.2,.45)),1.05,deck-.55),[sign*labelX,0,0]);body=add(body,bar);
      const letters=textSection(p.year,2.7,labelLength/1.22);if(letters){const stretch=hold(offset(letters,.1).scale([1.22,1]));const raised=move(rotate(prism(stretch,1,deck+.2),[0,0,-90]),[sign*labelX,0,0]);lettering=lettering?add(lettering,raised):raised;}
    }
    if(p.school){const letters=textSection(p.school,1.3,p.stoneWidth+.2),base=move(prism(cross(roundedOutline(p.stoneWidth+1.2,2.1,.3)),.9,deck-.5),[0,-headL/2+1.05,0]);body=add(body,base);const raised=move(prism(offset(letters,.06),.8,deck+.1),[0,-headL/2+1.05,0]);lettering=lettering?add(lettering,raised):raised;}
    let envelope=body;
    const checkAttachment=(solid,parent)=>{for(const shell of solid.decompose()){hold(shell);const overlap=hold(shell.intersect(parent));if(overlap.volume()<.002)throw new Error('A colored detail is not anchored into the black body.');}};
    if(lettering){lettering=part('lettering','WHITE · 2019 on both sides and school',lettering,p.goldColor,true);checkAttachment(lettering,body);envelope=add(envelope,lettering);body=sub(body,lettering);}
    const panel=cross(roundedOutline(9.8,10.2,1.2));
    const side=(solid,sign)=>hold(hold(solid.refineToLength(.5)).warp(v=>{const [u,t,w]=v,a=sign===1?.42+t/(r+p.wall):Math.PI-.42-t/(r+p.wall),R=radius(a)+w;v[0]=R*Math.cos(a);v[1]=sign*u*width(a)*.83/9.8;v[2]=zc+R*Math.sin(a);}));
    for(const [sign,kind,initials,label]of [[-1,p.leftArt,p.leftText,'left'],[1,p.rightArt,p.rightText,'right']]){
      const recessed=side(prism(offset(panel,-.45),1.8,-.22),sign);body=sub(body,recessed);envelope=sub(envelope,recessed);
      let relief=side(prism(sub(panel,offset(panel,-.65)),.75,-.15),sign);
      const art=artwork(kind,initials);if(art)relief=add(relief,side(prism(art,.92,-.34),sign));
      relief=part(label+'-art',`${sign<0?'WHITE':'BLUE'} · ${kind==='archer'?'Sagittarius centaur':kind} and ${label} border`,relief,sign<0?p.goldColor:p.stoneColor,true);checkAttachment(relief,body);envelope=add(envelope,relief);body=sub(body,relief);
    }
    let accents;
    for(const sign of [-1,1]){const y=sign*(p.stoneLength/2+2*C+.8+.6);let rail=move(prism(cross(roundedOutline(p.stoneWidth+1.3,1.3,.35)),.82,deck-.22),[0,y,0]);for(const f of [-.3,-.1,.1,.3])rail=sub(rail,move(hold(Manifold.cube([.4,2,.55],true)),[f*(p.stoneWidth+1.3),y,deck+.55]));accents=accents?add(accents,rail):rail;}
    accents=part('blue-accent','BLUE · fluted setting accents',accents,p.stoneColor,true);checkAttachment(accents,body);envelope=add(envelope,accents);body=sub(body,accents);
    if(p.engraving){const letters=textSection(p.engraving,1.65,r*Math.PI*1.25);let cutter=hold(prism(letters,.55).refineToLength(.3));cutter=hold(cutter.warp(v=>{const [x,y,z]=v,a=x/r,R=r-.15+z;v[0]=R*Math.sin(a);v[1]=-y;v[2]=zc-R*Math.cos(a);}));body=sub(body,cutter);envelope=sub(envelope,cutter);}
    part('body',`BLACK · rounded class of ${p.year||'your year'} body`,body,metal);parts.sort((a,b)=>(a.ringRole==='body'?-1:b.ringRole==='body'?1:0));
    let maxOverlap=0;for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++){const a=solids[i],b=solids[j];if(a.stats.max.some((v,k)=>v<=b.stats.min[k])||b.stats.max.some((v,k)=>v<=a.stats.min[k]))continue;const overlap=hold(a.solid.intersect(b.solid));if(overlap.status()!=='NoError')throw new Error('Could not check color boundaries.');maxOverlap=Math.max(maxOverlap,overlap.volume());if(overlap.volume()>.002)throw new Error(`${a.name} intersects ${b.name}. Adjust the dimensions.`);}
    // Build the assembly envelope before partitioning its color volumes. Re-union
    // of separately rounded float32 interfaces can introduce numerical slivers.
    // Every colored island must penetrate its parent before the matching cut;
    // individual meshes, pairwise overlap and total partition volume are checked.
    if(!p.removableSeat)envelope=add(envelope,gem);
    // Re-import the float32 envelope once, so Manifold removes triangles that
    // became collinear during serialization before the independent edge check.
    envelope=hold(fromMesh(extract(envelope)));
    let assemblyStats;
    for(const tolerance of [.0005,.001,.002,.005]){assemblyStats=meshStats(extract(hold(envelope.simplify(tolerance))));if(assemblyStats.closed)break;}
    const partitionVolume=solids.filter(s=>!['seat','stone'].includes(s.role)||(!p.removableSeat&&s.role==='stone')).reduce((n,s)=>n+s.stats.volume,0);
    assemblyStats.partitionVolumeDifferenceMm3=Math.abs(partitionVolume-assemblyStats.volume);
    if(!assemblyStats.closed||assemblyStats.components!==1||assemblyStats.partitionVolumeDifferenceMm3>Math.max(.05,assemblyStats.volume*.00005))throw new Error(`The AMS partition failed its assembly check (${assemblyStats.components} shells, ${assemblyStats.degenerate} degenerate faces, ${assemblyStats.partitionVolumeDifferenceMm3.toFixed(4)} mm³ volume difference).`);
    assemblyStats.connectedSolids=1;
    return {recipeRevision:2,parameters:p,parts,assemblyStats,maxOverlap,dimensions:{nominalDiameter:ringDiameter(p.size),innerDiameter:diameter,bandWidth:p.bandWidth,minimumBodyWall:p.wall-.4,seatFloor:.8,accentThickness:.75,emblemStroke:.72,raisedYearStroke:.5,clearance:C,stone:[p.stoneWidth,p.stoneLength,p.stoneDepth],head:[headW,headL],facetingError:diameter*(1/Math.cos(Math.PI/N)-1)},notes:[
      'Plastic prototype, not metal-casting-ready. Reference proportions are interpreted from one perspective image, not measured jewelry drawings.',
      p.removableSeat?'Gemstone and seat are removable loose-fit prototype parts. Print them separately; retention for daily wear is not engineered.':'Gemstone is integrated into the AMS body.',
      'Black body, white 2019/helmet, blue gemstone/Sagittarius centaur/fluted accents. These are actual solid color volumes. No painting.',
      'Print the body color parts as ONE AMS object. Letter and emblem islands are anchored into the black body. Keep assembly origins intact.',
      'Small lettering and interior engraving require a fine nozzle (0.2 mm recommended for detail) and layer inspection. Physical print and fit remain unverified.',
      'Sizing follows the linked Hanover diameter table; charts vary. Measure the printed bore and use the sizing band first.'],sizeSource:RING_SIZE_SOURCE};
  }finally{for(const s of arena.reverse())s.delete();}
}
