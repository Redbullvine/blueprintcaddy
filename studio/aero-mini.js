// Original Aero Mini recipe. Dimensions are millimeters; the artwork supplies
// proportions, not measured underwater sections or verified hardware drawings.
import { identity, requireNumber, meshStats } from './mesh.js';
import { buildSolid } from './solid-library.js';

export const AERO_DEFAULTS = Object.freeze({
  length:355.6, beam:142.24, hullDepth:52, wall:2.4, clearance:0.35,
  motorDiameter:28, motorLength:38, shaftTubeDiameter:6, shaftAngle:8,
  rudderPostDiameter:3, showHardware:true,
});
export function aeroConfig(input={}) {
  const p={...AERO_DEFAULTS};
  const limits={length:[320,420],beam:[136,180],hullDepth:[50,68],wall:[2,3.2],clearance:[0.2,0.7],motorDiameter:[14,30],motorLength:[20,45],shaftTubeDiameter:[4,8],shaftAngle:[5,12],rudderPostDiameter:[2,4]};
  for(const [key,[min,max]] of Object.entries(limits)) p[key]=requireNumber(input[key]??p[key],min,max,key);
  p.showHardware=input.showHardware??true;
  if(typeof p.showHardware!=='boolean')throw new Error('Hardware visibility must be true or false.');
  return p;
}

// Monotone cubic interpolation avoids ripples between the measured-style stations.
const stations=[0,.05,.12,.22,.38,.6,.8,1];
function curve(values,t) {
  const slopes=values.slice(1).map((v,i)=>(v-values[i])/(stations[i+1]-stations[i]));
  const tangents=values.map((_,i)=>i===0?slopes[0]:i===values.length-1?slopes.at(-1):slopes[i-1]*slopes[i]<=0?0:2/(1/slopes[i-1]+1/slopes[i]));
  let i=0;while(i<stations.length-2&&t>stations[i+1])i++;
  const h=stations[i+1]-stations[i],s=(t-stations[i])/h;
  return (2*s**3-3*s**2+1)*values[i]+(s**3-2*s*s+s)*h*tangents[i]+(-2*s**3+3*s*s)*values[i+1]+(s**3-s*s)*h*tangents[i+1];
}
function station(p,t,inset=0,open=false) {
  const w=p.beam/2*curve([.025,.19,.41,.66,.9,1,.96,.86],t);
  const keel=p.hullDepth*curve([.76,.42,.17,.055,0,0,.015,.04],t),d=p.hullDepth-keel;
  const points=[[0,keel],[.72*w,keel+.22*d],[w,keel+.75*d],[.98*w,p.hullDepth],[-.98*w,p.hullDepth],[-w,keel+.75*d],[-.72*w,keel+.22*d]];
  if(!inset)return points;
  // Offset each convex YZ edge, then intersect neighboring offset lines.
  // Longitudinal thickness is checked separately; this is not a certified shell offset.
  const lines=points.map((a,i)=>{const b=points[(i+1)%points.length],dy=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dy,dz);return {a:[a[0]-dz/len*inset,a[1]+dy/len*inset],v:[dy,dz]};});
  const out=points.map((_,i)=>{const a=lines[(i+lines.length-1)%lines.length],b=lines[i],cross=a.v[0]*b.v[1]-a.v[1]*b.v[0],dy=b.a[0]-a.a[0],dz=b.a[1]-a.a[1],u=(dy*b.v[1]-dz*b.v[0])/cross;return [a.a[0]+u*a.v[0],a.a[1]+u*a.v[1]];});
  if(open){out[3][1]=p.hullDepth+10;out[4][1]=p.hullDepth+10;}
  return out;
}
function loft(p,start=0,end=1,inset=0,open=false) {
  const count=65,vertices=7,positions=[],indices=[];
  for(let i=0;i<count;i++){const t=start+(end-start)*i/(count-1);for(const [y,z]of station(p,t,inset,open))positions.push((t-.5)*p.length,y,z);}
  for(let i=0;i<count-1;i++)for(let j=0;j<vertices;j++){
    const a=i*vertices+j,d=i*vertices+(j+1)%vertices,b=a+vertices,c=d+vertices;indices.push(a,d,c,a,c,b);
  }
  for(const endCap of [0,count-1]){
    const first=endCap*vertices,center=positions.length/3,c=[0,0,0];for(let j=0;j<vertices;j++)for(let k=0;k<3;k++)c[k]+=positions[(first+j)*3+k]/vertices;positions.push(...c);
    for(let j=0;j<vertices;j++)endCap?indices.push(center,first+j,first+(j+1)%vertices):indices.push(center,first+(j+1)%vertices,first+j);
  }
  return {positions,indices};
}

export function buildAeroMini({Manifold,CrossSection,fromMesh,extract}, input={}) {
  const p=aeroConfig(input),L=p.length,B=p.beam,H=p.hullDepth,W=p.wall,C=p.clearance,parts=[],solids=[],arena=[];
  const hold=s=>(arena.push(s),s),move=(s,v)=>hold(s.translate(v)),rotate=(s,r)=>hold(s.rotate(r));
  const box=(size,pos=[0,0,0])=>move(hold(Manifold.cube(size,true)),pos);
  const rounded=(size,radius,pos=[0,0,0])=>move(hold(buildSolid(Manifold,{kind:'rounded',width:size[0],depth:size[1],height:size[2],radius})),pos);
  const cylinder=(h,r,pos=[0,0,0],rot=[0,0,0])=>move(rotate(hold(Manifold.cylinder(h,r,r,40,true)),rot),pos);
  const add=(a,b)=>hold(a.add(b)),sub=(a,b)=>hold(a.subtract(b)),intersect=(a,b)=>hold(a.intersect(b));
  const lo=(start,end,inset=0,open=false)=>hold(fromMesh(loft(p,start,end,inset,open)));
  const profile=points=>{
    const area=points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a[0]*b[1]-b[0]*a[1];},0);
    return hold(new CrossSection([area<0?[...points].reverse():points]));
  };
  const roundRect=(length,width,radius)=>{
    const points=[];
    for(const [cx,cy,start]of [[length/2-radius,width/2-radius,0],[-length/2+radius,width/2-radius,90],[-length/2+radius,-width/2+radius,180],[length/2-radius,-width/2+radius,270]]){
      for(let i=0;i<=8;i++){const a=(start+i*90/8)*Math.PI/180;points.push([cx+radius*Math.cos(a),cy+radius*Math.sin(a)]);}
    }
    return profile(points);
  };
  const part=(role,name,solid,color='#444c54',extra={})=>{
    if(solid.status()!=='NoError')throw new Error(`${name}: ${solid.status()}`);
    const mesh=extract(solid),stats=meshStats(mesh);
    if(!stats.closed||stats.components!==1)throw new Error(`${name}: expected one closed component.`);
    parts.push({id:crypto.randomUUID(),name,color,mesh,transform:identity(),sculpted:false,aeroMiniRole:role,...extra});
    solids.push({solid,name,stats});
  };
  try {
    const outer=lo(0,1),inner=lo(.065,1-W/L,W,true);
    let shell=sub(outer,inner);
    const splitX=-.04*L;
    // A bonded interior sleeve bridges the seam. Clearance remains for adhesive.
    const jointStart=(splitX-10)/L+.5,jointEnd=(splitX+10)/L+.5;
    let sleeve=sub(lo(jointStart,jointEnd,W+C,true),lo(jointStart-.001,jointEnd+.001,2*W+C,true));
    sleeve=intersect(sleeve,box([L,B,H],[0,0,H/2-W]));
    // Flat removable deck rests on this continuous upper rim, without fusing to it.
    const ledge=sub(outer,lo(.09,1-2*W/L,2*W,true));
    shell=add(shell,intersect(ledge,box([L+2,B+2,W],[0,0,H-W/2])));
    const shaftX=L/2,shaftZ=14,angle=p.shaftAngle*Math.PI/180;
    const shaftLine=x=>shaftZ+(shaftX-x)*Math.tan(angle);
    const tube=cylinder(L*.46,p.shaftTubeDiameter/2+C,[L*.36,0,shaftLine(L*.36)],[0,90+p.shaftAngle,0]);
    // Sleeve boss gives a usable bonding length around the metal stuffing tube.
    const boss=cylinder(14,p.shaftTubeDiameter/2+2*W,[shaftX-5,0,shaftLine(shaftX-5)],[0,90+p.shaftAngle,0]);
    shell=add(shell,intersect(boss,outer));shell=sub(shell,tube);
    part('hull-bow','Aero Mini · bow hull',intersect(shell,box([L,B*2,H*4],[splitX-L/2,0,H/2])));
    part('hull-stern','Aero Mini · stern hull',intersect(shell,box([L,B*2,H*4],[splitX+L/2,0,H/2])));
    part('seam-sleeve','Aero Mini · bonded seam sleeve',sleeve,'#d3d9e0');

    // Deck outline follows the hull; a central cockpit well preserves the two seats.
    const plan=[];for(let i=0;i<=64;i++){const t=i/64;plan.push([(t-.5)*L,station(p,t)[3][0]]);}for(let i=64;i>=0;i--){const t=i/64;plan.push([(t-.5)*L,station(p,t)[4][0]]);}
    const cs=hold(new CrossSection([plan.reverse()]));let deck=move(hold(cs.extrude(W)),[0,0,H+C]);
    const cockpitX=L*.035,cockpitLength=L*.31,cockpitWidth=B*.78,cockpitFloorWidth=B*.72,floorZ=H-22;
    // A wider opening flares to a narrower floor to preserve hull-side clearance.
    const tubProfile=roundRect(cockpitLength+2*W,cockpitFloorWidth+2*W,8+W);
    const tub=move(hold(tubProfile.extrude(22+W,0,0,[1,(cockpitWidth+2*W)/(cockpitFloorWidth+2*W)])),[cockpitX,0,floorZ+C]);
    const cutterHeight=32,cutterTopWidth=cockpitFloorWidth+(cockpitWidth-cockpitFloorWidth)*cutterHeight/22;
    const tubCutter=move(hold(roundRect(cockpitLength,cockpitFloorWidth,8).extrude(cutterHeight,0,0,[1,cutterTopWidth/cockpitFloorWidth])),[cockpitX,0,floorZ+W+C]);
    deck=sub(add(deck,tub),tubCutter);
    const deckSplit=-.15*L;
    part('deck-bow','Aero Mini · removable foredeck',intersect(deck,box([L,B*2,H*6],[deckSplit-C/2-L/2,0,H])),'#69727b');
    part('deck-cockpit','Aero Mini · removable cockpit deck',intersect(deck,box([L,B*2,H*6],[deckSplit+C/2+L/2,0,H])),'#69727b');

    const seatWidth=42;
    for(const [index,y]of [[1,-B*.195],[2,B*.195]]){
      const x=cockpitX+5,z=floorZ+W+C,seatTop=L*.25,backHeight=seatTop-z-10;
      let seat=rounded([42,35,3],1,[x,y,z+1.5]);
      seat=add(seat,rounded([48,seatWidth,8],3,[x-2,y,z+6]));
      // The concave back wraps around the sitter, tapers at the shoulders, and
      // reclines toward the stern. CrossSection triangulates its nonconvex caps.
      const backProfile=[];
      for(let i=0;i<=20;i++){const u=1-i/10;backProfile.push([-6*u*u,seatWidth/2*u]);}
      for(let i=0;i<=20;i++){const u=-1+i/10;backProfile.push([4.5-6*u*u,seatWidth/2*u]);}
      const upright=hold(profile(backProfile).extrude(backHeight,12));
      const shaped=hold(upright.warp(v=>{const t=v[2]/backHeight;v[0]+=.18*v[2]-1.5*Math.sin(Math.PI*t);v[1]*=1-.25*t;}));
      seat=add(seat,move(shaped,[x+18,y,z+7]));
      seat=add(seat,rounded([11,26,10],2.4,[x+18+.18*backHeight+2.25,y,seatTop-5]));
      for(const side of [-1,1])seat=add(seat,rounded([33,6,13],2.5,[x+2,y+side*(seatWidth/2-3),z+13]));
      part(`seat-${index}`,`Aero Mini · seat ${index}`,seat,'#28313d');
    }

    const motorX=L*.315,motorZ=shaftLine(motorX),motorR=p.motorDiameter/2;
    if(motorZ-motorR<6)throw new Error('Motor envelope is too low. Increase shaft angle or reduce motor diameter.');
    // Two supports in one saddle, with slots for a reusable metal/nylon strap.
    const saddleBase=0,baseWidth=p.motorDiameter+14,baseLength=p.motorLength-2;
    let mount=box([baseLength,baseWidth,12],[motorX,0,6]);
    for(const dx of [-baseLength*.3,baseLength*.3])mount=add(mount,box([6,baseWidth,motorZ],[motorX+dx,0,motorZ/2]));
    mount=sub(mount,cylinder(p.motorLength+12,motorR+C,[motorX,0,motorZ],[0,90+p.shaftAngle,0]));
    for(const y of [-1,1])mount=sub(mount,box([baseLength-6,3,30],[motorX,y*(motorR+4),saddleBase+10]));
    mount=intersect(mount,lo(.065,1-W/L,W+C,true));
    part('motor-saddle','Aero Mini · adjustable motor saddle',mount,'#acb7c2');

    // Electronics enclosure: blank cable walls, continuous gasket land, four M2 pilots.
    const ex=-L*.23,ez=18,ew=54,el=70,eh=25,boxWall=2.4;
    let electronics=sub(box([el,ew,eh],[ex,0,ez+eh/2]),box([el-2*boxWall,ew-2*boxWall,eh+2],[ex,0,ez+boxWall+(eh+2)/2]));
    const boltPositions=[];
    for(const dx of [-1,1])for(const dy of [-1,1]){
      const at=[ex+dx*(el/2-4.5),dy*(ew/2-4.5)];boltPositions.push(at);
      electronics=add(electronics,cylinder(eh,3.5,[...at,ez+eh/2]));
      electronics=sub(electronics,cylinder(eh-3,0.85,[...at,ez+3+(eh-3)/2]));
    }
    part('electronics-box','Aero Mini · electronics enclosure',electronics,'#e7c365');
    const lidZ=ez+eh+1.0;
    let lid=box([el,ew,3],[ex,0,lidZ+1.5]);
    for(const at of boltPositions)lid=sub(lid,cylinder(6,1.15,[...at,lidZ+1.5]));
    part('electronics-lid','Aero Mini · gasket lid',lid,'#e7c365');

    // External rudder: a real metal post runs through a printed blade sleeve.
    // Post sits to starboard, clear of the propeller's swept disk at the nominal layout.
    const rudderX=L/2+25,rudderY=24,post=p.rudderPostDiameter;
    let blade=box([27,3.2,30],[rudderX+9,rudderY,-7]);
    blade=add(blade,cylinder(39,post/2+2,[rudderX,rudderY,-2.5]));
    blade=sub(blade,cylinder(50,post/2+C,[rudderX,rudderY,.5]));
    part('rudder-blade','Aero Mini · rudder blade and post sleeve',blade,'#be343e');
    let bracket=box([4,18,28],[L/2+2+C,rudderY,29]);
    for(const z of [20,38]){
      bracket=add(bracket,box([27,12,4],[L/2+13.5+C,rudderY,z]));
      bracket=add(bracket,cylinder(4,6,[rudderX,rudderY,z]));
      bracket=sub(bracket,cylinder(8,post/2+C,[rudderX,rudderY,z]));
    }
    for(const z of [22,35])bracket=sub(bracket,cylinder(10,1.6,[L/2+2,rudderY,z],[0,90,0]));
    part('rudder-bracket','Aero Mini · rudder transom bracket',bracket,'#acb7c2');

    {
      const ref=(role,name,s)=>part(role,`REFERENCE · ${name}`,s,'#4e9ca8',{fabrication:'reference'});
      ref('motor-reference','motor envelope',cylinder(p.motorLength,motorR,[motorX,0,motorZ],[0,90+p.shaftAngle,0]));
      const tubeStart=motorX+p.motorLength/2*Math.cos(angle)+10,tubeEnd=L/2+16;
      ref('shaft-reference','metal shaft / tube route',cylinder((tubeEnd-tubeStart)/Math.cos(angle),p.shaftTubeDiameter/2,[(tubeStart+tubeEnd)/2,0,shaftLine((tubeStart+tubeEnd)/2)],[0,90+p.shaftAngle,0]));
      ref('prop-reference','24 mm propeller clearance',cylinder(4,12,[L/2+18,0,shaftLine(L/2+18)],[0,90+p.shaftAngle,0]));
      ref('servo-reference','steering servo envelope',box([23,12,24],[L*.34,34,26]));
      ref('battery-reference','battery envelope',box([50,30,15],[ex,-7.5,ez+boxWall+7.5]));
      ref('esc-reference','brushed ESC envelope',box([25,14,10],[ex+13,16,ez+boxWall+5]));
      ref('receiver-reference','receiver envelope',box([20,12,18],[ex-16,16.5,ez+boxWall+9]));
      ref('rudder-post-reference','metal rudder post',cylinder(65,post/2,[rudderX,rudderY,10.5]));
    }
    // Reject parameter combinations that collide before changing the user's model.
    // This checks the generated nominal shapes, not wiring, moving linkages or seals.
    for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++){
      const a=solids[i],b=solids[j];
      if(a.stats.max.some((v,k)=>v<=b.stats.min[k])||b.stats.max.some((v,k)=>v<=a.stats.min[k]))continue;
      const overlap=intersect(a.solid,b.solid);
      if(overlap.status()!=='NoError')throw new Error('Could not validate component clearance.');
      if(overlap.volume()>.05)throw new Error(`${a.name} overlaps ${b.name} at these dimensions. Adjust the hull or hardware dimensions.`);
    }
    return {name:'Aero Mini · parametric prototype',parameters:p,parts:p.showHardware?parts:parts.filter(p=>p.fabrication!=='reference'),
      notes:['Hardware dimensions are editable reservations, not verified product specifications.','Hull shape approximates the supplied artwork. Buoyancy, balance, strength, cooling and leak resistance require physical testing.','Export each printable part separately. Metal shaft, stuffing tube, propeller, rudder post, linkage, fasteners, gasket and electronics are separate hardware.','Seam sleeve is bonded inside the hull with a clearance for adhesive. Deck retention, cable penetrations and exact hardware fastening must be finalized after measurement.'],
      dimensions:{hullLength:L,beam:B,hullDepth:H,scaleDenominator:3048/L,referenceOverallHeight:L*.25},
      layout:{splitX,deckSplit,cockpitOpening:[cockpitLength,cockpitWidth],cockpitFloorWidth,seatWidth,motorCenter:[motorX,0,motorZ],shaftExit:[shaftX,0,shaftZ],rudderPost:[rudderX,rudderY],electronicsInternal:[el-2*boxWall,ew-2*boxWall,eh-boxWall],gasketThickness:1.0}};
  } finally {for(const object of arena.reverse())object.delete();}
}
