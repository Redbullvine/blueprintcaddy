import { requireNumber } from './mesh.js';

const wall = { key: 'wall', label: 'Wall thickness · mm', value: 3, min: .05, max: 499, step: .1 };
const opening = { key: 'opening', label: 'Opening · % of outer size', value: 50, min: 10, max: 90, step: 1 };
const thickness = { ...wall, label: 'Web / flange thickness · mm' };
const shape = (kind, name, group, description, size = [40,40,40], controls = [], smooth = false) => ({kind,name,group,description,size,controls,smooth});

// Shared by the editor and the headless geometry adapter. No browser dependencies.
export const SHAPES = [
  shape('box','Box','Basic solids','A solid rectangular block.'),
  shape('rounded','Rounded box','Basic solids','Round all box edges with a measured radius.',[40,40,20],[{key:'radius',label:'Edge radius · mm',value:3,min:.05,max:499,step:.1}]),
  shape('cylinder','Cylinder / ellipse','Basic solids','A round or elliptical cylinder. Height follows Z.'),
  shape('sphere','Sphere / ellipsoid','Basic solids','Equal dimensions make a sphere. Unequal dimensions stretch the body.',[40,40,40],[],true),
  shape('cone','Cone','Tapers & polyhedra','A pointed circular or elliptical cone.'),
  shape('frustum','Tapered cylinder','Tapers & polyhedra','A cone with a flat top. Top size is relative to the base.',[40,40,40],[{key:'topRatio',label:'Top size · % of base',value:50,min:1,max:99,step:1}]),
  shape('pyramid','Pyramid','Tapers & polyhedra','A rectangular base tapering to one point.'),
  shape('tetrahedron','Tetrahedron','Tapers & polyhedra','A four-face solid. Equal dimensions preserve its regular proportions.'),
  shape('wedge','Wedge / ramp','Tapers & polyhedra','A ramp rising along Y, with a rectangular footprint.'),
  shape('triangular','Triangular prism','Prisms','A three-sided profile extruded along Z.'),
  shape('pentagonal','Pentagonal prism','Prisms','A five-sided profile extruded along Z.'),
  shape('hexagonal','Hexagonal prism','Prisms','A six-sided profile, useful for bolt-head and nut blanks.'),
  shape('octagonal','Octagonal prism','Prisms','An eight-sided profile extruded along Z.'),
  shape('capsule','Capsule / rounded stem','Organic forms','A body with rounded ends along Z. Make it tall for a stem or limb.',[16,16,50],[],true),
  shape('hemisphere','Hemisphere / dome','Organic forms','A domed body with a closed, flat bottom.',[40,40,20]),
  shape('egg','Egg','Organic forms','A full 3D body, narrower at the upper end.',[32,32,45],[],true),
  shape('teardrop','Teardrop body','Organic forms','A full 3D droplet with a pointed upper end.',[28,28,45],[],true),
  shape('bowl','Open bowl','Hollow & curved','An open-topped half-ellipsoid shell. Wall values define axis offsets; curved thickness varies.',[50,50,25],[wall]),
  shape('tube','Tube / washer','Hollow & curved','A cylinder with an open through hole. Reduce height for a washer.',[40,40,25],[wall]),
  shape('frame','Rectangular frame','Hollow & curved','A rectangular through opening with measured side walls.',[50,35,8],[wall]),
  shape('torus','Torus / rounded ring','Hollow & curved','A rounded ring. Opening sets the hole relative to width/depth; height sets its vertical thickness.',[40,40,10],[opening],true),
  shape('arch','Arch','Hollow & curved','An arch standing in X/Z, with depth along Y. Wall sets the legs and curve offsets.',[40,12,45],[wall]),
  shape('lbeam','L angle','Structural profiles','An L-shaped cross-section extruded along Z.',[30,30,50],[thickness]),
  shape('tbeam','T section','Structural profiles','A T-shaped cross-section extruded along Z.',[30,30,50],[thickness]),
  shape('uchannel','U channel','Structural profiles','An open U-shaped cross-section extruded along Z.',[30,30,50],[thickness]),
  shape('ibeam','I beam','Structural profiles','An I-shaped cross-section extruded along Z.',[30,30,50],[thickness]),
  shape('cross','Cross section','Structural profiles','A plus-shaped cross-section extruded along Z.',[30,30,20],[thickness]),
  shape('star','Star prism','Decorative profiles','A closed star profile extruded along Z.',[40,40,8],[{key:'points',label:'Star points',value:5,min:3,max:16,step:1},{key:'innerRatio',label:'Inner radius · % of tip radius',value:45,min:10,max:90,step:1}]),
  shape('heart','Heart prism','Decorative profiles','A heart outline with solid extrusion depth along Z.',[40,40,8]),
  shape('gear','Gear blank · straight teeth','Decorative profiles','A decorative straight-tooth blank, not an engineered involute gear.',[40,40,8],[{key:'teeth',label:'Teeth',value:12,min:6,max:40,step:1},{key:'rootRatio',label:'Root radius · % of tip radius',value:78,min:50,max:95,step:1},{key:'bore',label:'Center hole · % of outer size',value:25,min:0,max:45,step:1}]),
];
export const SHAPE_BY_KIND = Object.fromEntries(SHAPES.map(s => [s.kind,s]));

export function buildSolid(Manifold, args) {
  const {kind,width=40,depth=40,height=40} = args;
  if (!Object.hasOwn(SHAPE_BY_KIND,kind)) throw new Error('Unknown solid type.');
  [width,depth,height].forEach(v => requireNumber(v,.1,1000,'Size'));
  const definition = SHAPE_BY_KIND[kind], params = {};
  for (const field of definition.controls) {
    params[field.key] = requireNumber(args[field.key] ?? field.value,field.min,field.max,field.label);
    if (field.step === 1 && !Number.isInteger(params[field.key])) throw new Error(`${field.label} must be a whole number.`);
  }
  const allocated = new Set();
  const own = object => { allocated.add(object); return object; };
  const ccw = points => {
    const area = points.reduce((sum,p,i) => { const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1]; },0);
    return area < 0 ? [...points].reverse() : points;
  };
  const extrude = (points,h=height) => own(Manifold.extrude([ccw(points)],h,0,0,[1,1],true));
  const lathe = points => own(Manifold.revolve([ccw(points)],64));
  const cylinder = (w,d,h,top=1) => own(own(Manifold.cylinder(h,1,top,64,true)).scale([w/2,d/2,1]));
  const ellipse = (w,d,h) => own(own(Manifold.sphere(1,64)).scale([w/2,d/2,h/2]));
  const polygon = (n,radius=1) => Array.from({length:n},(_,i) => {const a=Math.PI/2+2*Math.PI*i/n;return [radius*Math.cos(a),radius*Math.sin(a)];});
  const checkWall = max => requireNumber(params.wall,.05,max-.01,'Wall thickness');
  let solid, result;
  try {
    if (kind === 'box') solid=own(Manifold.cube([width,depth,height],true));
    else if (kind === 'rounded') {
      const r=requireNumber(params.radius,.05,Math.min(width,depth,height)/2-.01,'Corner radius');
      solid=own(own(Manifold.cube([width-2*r,depth-2*r,height-2*r],true)).minkowskiSum(own(Manifold.sphere(r,24))));
    } else if (kind === 'sphere') solid=ellipse(width,depth,height);
    else if (['cylinder','cone','frustum'].includes(kind)) solid=cylinder(width,depth,height,kind==='cone'?0:kind==='frustum'?params.topRatio/100:1);
    else if (kind === 'pyramid') solid=own(Manifold.extrude([[[-1,-1],[1,-1],[1,1],[-1,1]]],1,0,0,[0,0],true));
    else if (kind === 'tetrahedron') solid=own(Manifold.tetrahedron());
    else if (kind === 'wedge') solid=own(Manifold.hull([[-1,-1,-1],[1,-1,-1],[-1,1,-1],[1,1,-1],[-1,1,1],[1,1,1]]));
    else if (['triangular','pentagonal','hexagonal','octagonal'].includes(kind)) solid=extrude(polygon({triangular:3,pentagonal:5,hexagonal:6,octagonal:8}[kind]));
    else if (kind === 'capsule') {
      const capHeight=Math.min(width,depth,height)/2, offset=height/2-capHeight;
      // Revolve a meridian instead of hulling two spheres: coplanar hull faces can
      // produce tiny sliver triangles at arbitrary stem lengths.
      const profile=[];
      for(let i=0;i<=16;i++){const a=-Math.PI/2+i*Math.PI/32;profile.push([i===0?0:Math.cos(a),-offset+capHeight*Math.sin(a)]);}
      for(let i=offset<1e-8?1:0;i<=16;i++){const a=i*Math.PI/32;profile.push([i===16?0:Math.cos(a),offset+capHeight*Math.sin(a)]);}
      solid=lathe(profile);
    } else if (kind === 'hemisphere' || kind === 'bowl') {
      const ball=ellipse(width,depth,2*height), half=own(own(Manifold.cube([2*width,2*depth,height],true)).translate([0,0,kind==='bowl'?-height/2:height/2]));
      solid=own(ball.intersect(half));
      if (kind === 'bowl') {const t=checkWall(Math.min(width/2,depth/2,height));solid=own(solid.subtract(ellipse(width-2*t,depth-2*t,2*(height-t))));}
    } else if (kind === 'egg' || kind === 'teardrop') {
      const points=Array.from({length:65},(_,i) => {const a=Math.PI*i/64,c=Math.cos(a);return [i===0||i===64?0:Math.sin(a)*(kind==='egg'?1-.22*c:Math.sqrt(1-c)),c];});
      solid=lathe(points);
    } else if (kind === 'tube') {
      const t=checkWall(Math.min(width,depth)/2);
      solid=own(cylinder(width,depth,height).subtract(cylinder(width-2*t,depth-2*t,height+2)));
    } else if (kind === 'frame') {
      const t=checkWall(Math.min(width,depth)/2);
      solid=own(own(Manifold.cube([width,depth,height],true)).subtract(own(Manifold.cube([width-2*t,depth-2*t,height+2],true))));
    } else if (kind === 'torus') {
      const hole=params.opening/100,major=(1+hole)/2,minor=(1-hole)/2;
      solid=lathe(polygon(32,minor).map(([x,y])=>[x+major,y]));
    } else if (kind === 'arch') {
      const t=checkWall(Math.min(width,height)/2),rise=height/2,base=height-rise;
      const arc=(rx,ry,reverse=false)=>Array.from({length:33},(_,i)=>{const a=Math.PI*(reverse?32-i:i)/32;return [rx*Math.cos(a),base+ry*Math.sin(a)];});
      const points=[[-width/2,0],...arc(width/2,rise,true),[width/2,0],[width/2-t,0],...arc(width/2-t,rise-t),[-width/2+t,0]];
      solid=own(extrude(points,depth).rotate([90,0,0]));
    } else if (['lbeam','tbeam','uchannel','ibeam','cross'].includes(kind)) {
      const t=checkWall(Math.min(width,depth)/2),w=width,d=depth,x1=(w-t)/2,x2=(w+t)/2,y1=(d-t)/2,y2=(d+t)/2;
      const profiles={
        lbeam:[[0,0],[w,0],[w,t],[t,t],[t,d],[0,d]],
        tbeam:[[0,d-t],[x1,d-t],[x1,0],[x2,0],[x2,d-t],[w,d-t],[w,d],[0,d]],
        uchannel:[[0,0],[w,0],[w,d],[w-t,d],[w-t,t],[t,t],[t,d],[0,d]],
        ibeam:[[0,0],[w,0],[w,t],[x2,t],[x2,d-t],[w,d-t],[w,d],[0,d],[0,d-t],[x1,d-t],[x1,t],[0,t]],
        cross:[[0,y1],[x1,y1],[x1,0],[x2,0],[x2,y1],[w,y1],[w,y2],[x2,y2],[x2,d],[x1,d],[x1,y2],[0,y2]],
      };
      solid=extrude(profiles[kind]);
    } else if (kind === 'star') {
      solid=extrude(Array.from({length:2*params.points},(_,i)=>{const a=Math.PI/2+i*Math.PI/params.points,r=i%2?params.innerRatio/100:1;return [r*Math.cos(a),r*Math.sin(a)];}));
    } else if (kind === 'heart') {
      solid=extrude(Array.from({length:96},(_,i)=>{const a=i*2*Math.PI/96;return [16*Math.sin(a)**3,13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)];}));
    } else if (kind === 'gear') {
      const points=Array.from({length:4*params.teeth},(_,i)=>{const a=i*Math.PI/(2*params.teeth),r=i%4===0||i%4===3?params.rootRatio/100:1;return [r*Math.cos(a),r*Math.sin(a)];});
      solid=extrude(points,1);
      if (params.bore>0) solid=own(solid.subtract(own(Manifold.cylinder(3,params.bore/100,params.bore/100,64,true))));
    }
    if (!solid || solid.isEmpty() || solid.status() !== 'NoError') throw new Error('These dimensions did not produce a valid solid.');
    // All menu dimensions mean the actual outer bounding dimensions, including odd-sided profiles.
    const box=solid.boundingBox(),size=box.max.map((v,i)=>v-box.min[i]),center=box.max.map((v,i)=>(v+box.min[i])/2);
    result=own(own(solid.translate(center.map(v=>-v))).scale([width/size[0],depth/size[1],height/size[2]]));
    return result;
  } finally { for (const object of allocated) if(object!==result) object.delete(); }
}
