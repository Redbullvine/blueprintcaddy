import { identity, bounds, worldMesh, requireNumber, validateProject } from './mesh.js';
import { createToolCatalog } from './tool-templates.js';
import { createFigureCatalog } from './figure-templates.js';

const mint='#80bcae',sand='#d7b78b',red='#c94855',green='#709d63',dark='#354252';
const s=(name,kind,size,position=[0,0,0],rotation=[0,0,0],params={},color=mint)=>({name,kind,size,position,rotation,params,color});
const op=(name,operation,pieces,color=mint)=>({name,operation,pieces,color});
const segment=(name,a,b,diameter,color=mint)=>{
  const d=b.map((v,i)=>v-a[i]),length=Math.hypot(...d),rotation=[Math.atan2(-d[1],d[2])*180/Math.PI,Math.atan2(d[0],Math.hypot(d[1],d[2]))*180/Math.PI,0];
  return s(name,'capsule',[diameter,diameter,length+diameter],a.map((v,i)=>(v+b[i])/2),rotation,{},color);
};

const recipes={
  figure:()=>[
    s('Display base','cylinder',[54,42,7],[0,0,3.5]),s('Torso','sphere',[33,22,47],[0,0,87]),s('Hips','sphere',[31,24,23],[0,0,62]),s('Neck','sphere',[13,13,17],[0,0,113]),s('Head','sphere',[25,23,31],[0,0,131]),
    s('Left arm','sphere',[13,14,48],[-20,0,86]),s('Right arm','sphere',[13,14,48],[20,0,86]),s('Left leg','sphere',[17,19,59],[-9,0,34]),s('Right leg','sphere',[17,19,59],[9,0,34]),s('Left foot','sphere',[18,28,13],[-9,-5,10]),s('Right foot','sphere',[18,28,13],[9,-5,10]),
  ],
  bust:()=>[
    s('Pedestal','cylinder',[54,40,6],[0,0,3]),s('Shoulders','sphere',[60,26,28],[0,0,18],[],{},sand),s('Neck','cylinder',[16,16,22],[0,0,39],[],{},sand),s('Head','sphere',[30,28,40],[0,0,64],[],{},sand),
    s('Nose','sphere',[7,10,11],[0,-15,64],[],{},sand),...[-1,1].map(side=>s(side<0?'Left ear':'Right ear','sphere',[6,9,13],[side*15,0,64],[],{},sand)),
  ],
  dog:()=>[
    s('Body','sphere',[40,65,30],[0,0,42],[],{},sand),s('Neck','sphere',[20,23,25],[0,-22,48],[],{},sand),s('Head','sphere',[24,28,28],[0,-32,58],[],{},sand),
    ...[-1,1].flatMap(x=>[-1,1].map(y=>s(`${x<0?'Left':'Right'} ${y<0?'front':'rear'} leg`,'capsule',[10,12,32],[x*13,y*20,19],[],{},sand))),
    ...[-1,1].map(x=>s(x<0?'Left ear':'Right ear','capsule',[7,12,24],[x*11,-33,55],[0,x*20,0],{},'#987653')),
    s('Muzzle','sphere',[18,18,14],[0,-48,55],[],{},sand),s('Nose','sphere',[10,5,7],[0,-56,56],[],{},dark),segment('Tail',[0,26,46],[0,46,66],8,sand),
  ],
  cat:()=>[
    s('Body','egg',[32,30,48],[0,0,28],[],{},'#cda370'),s('Head','sphere',[30,26,28],[0,0,63],[],{},'#cda370'),
    ...[-1,1].flatMap(x=>[s(x<0?'Left ear':'Right ear','cone',[12,10,18],[x*10,0,80],[],{},'#cda370'),s(x<0?'Left paw':'Right paw','sphere',[10,19,10],[x*8,-9,5],[],{},'#ead3b3'),s(x<0?'Left haunch':'Right haunch','sphere',[18,24,24],[x*13,4,14],[],{},'#cda370')]),
    segment('Lower tail',[14,7,12],[24,7,28],7,'#cda370'),segment('Upper tail',[24,7,28],[20,7,48],6,'#cda370'),s('Nose','sphere',[4,4,4],[0,-13,62],[],{},red),
  ],
  rabbit:()=>[
    s('Body','egg',[34,30,46],[0,0,26],[],{},'#d8cfbf'),s('Head','sphere',[30,26,28],[0,-8,58],[],{},'#d8cfbf'),
    ...[-1,1].flatMap(x=>[s(x<0?'Left ear':'Right ear','capsule',[8,10,36],[x*8,-6,86],[],{},'#d8cfbf'),s(x<0?'Left foot':'Right foot','sphere',[14,25,10],[x*12,-8,5],[],{},'#d8cfbf')]),
    s('Tail','sphere',[12,12,12],[0,18,21],[],{},'#eee7da'),
  ],
  robot:()=>[
    ...[-1,1].flatMap(x=>[s(x<0?'Left foot':'Right foot','rounded',[20,30,10],[x*14,-4,5],[],{radius:2},dark),s(x<0?'Left leg':'Right leg','capsule',[10,10,30],[x*14,0,23]),s(x<0?'Left arm':'Right arm','capsule',[12,12,40],[x*26,0,51],[0,x*15,0])]),
    s('Torso','rounded',[42,24,40],[0,0,52],[],{radius:3}),s('Neck','cylinder',[10,10,10],[0,0,74]),s('Head','rounded',[32,27,24],[0,0,90],[],{radius:3}),
    ...[-1,1].map(x=>s(x<0?'Left eye':'Right eye','cylinder',[6,6,4],[x*8,-13.5,94],[90,0,0],{},dark)),
    s('Antenna','cylinder',[3,3,12],[0,0,106]),s('Antenna tip','sphere',[8,8,8],[0,0,114],[],{},red),
  ],
  cherries:()=>[
    ...[-1,1].flatMap(x=>[s(x<0?'Left cherry':'Right cherry','sphere',[30,30,32],[x*20,0,16],[],{},red),segment(x<0?'Left lower stem':'Right lower stem',[x*20,0,28],[x*10,0,53],4,green),segment(x<0?'Left upper stem':'Right upper stem',[x*10,0,53],[0,0,67],x<0?4:3.6,green)]),
  ],
  mug:()=>[
    op('Cup body','subtract',[s('Outside','cylinder',[50,50,60],[0,0,30]),s('Inside','cylinder',[44,44,60],[0,0,34])]),
    op('Handle','intersect',[s('Handle ring','torus',[36,36,8],[24,0,32],[90,0,0],{opening:55}),s('Outer half','box',[60,20,60],[52,0,32])]),
  ],
  box:()=>[
    op('Open box','subtract',[s('Outside','box',[70,50,30],[0,0,15]),s('Inside','box',[64,44,32],[0,0,19])]),
    op('Separate lid','union',[s('Lid top','box',[70,50,4],[90,0,2]),s('Locating lip','box',[63.4,43.4,2],[90,0,4.5])],'#a7b6d4'),
  ],
  planter:()=>[
    op('Planter with drain','subtract',[s('Outside','frustum',[65,65,60],[0,0,30],[180,0,0],{topRatio:75}),s('Inside','frustum',[59,59,61],[0,0,34],[180,0,0],{topRatio:72}),s('Drain cutter','cylinder',[8,8,12],[0,0,3])],'#bd8068'),
  ],
  bracket:()=>[
    op('Drilled L bracket','subtract',[op('Body','union',[s('Foot','box',[60,30,6],[0,0,3]),s('Upright','box',[6,30,45],[-27,0,22.5])]),s('First foot hole','cylinder',[6,6,14],[12,-8,3]),s('Second foot hole','cylinder',[6,6,14],[12,8,3]),s('Upright hole','cylinder',[8,8,14],[-27,0,30],[0,90,0])]),
  ],
  stand:()=>[
    s('Base','rounded',[70,70,6],[0,0,3],[],{radius:2}),s('Back rest','box',[60,8,65],[0,20,33],[-15,0,0]),s('Front lip','rounded',[60,10,12],[0,-24,8],[],{radius:2}),
  ],
  car:()=>[
    s('Body','rounded',[70,32,16],[0,0,18],[],{radius:3},red),s('Cabin','rounded',[36,28,18],[0,0,32],[],{radius:4},'#91bbd4'),
    ...[-1,1].flatMap(x=>[-1,1].map(y=>s(`${x<0?'Front':'Rear'} ${y<0?'left':'right'} wheel`,'cylinder',[18,18,8],[x*22,y*18,10],[90,0,0],{},dark))),
    ...[-1,1].map(x=>s(x<0?'Front bumper':'Rear bumper','box',[4,28,8],[x*35,0,16],[],{},'#b3c4ce')),
  ],
  tag:()=>[
    op('Key tag blank','subtract',[s('Rounded plate','rounded',[60,40,6],[0,0,3],[],{radius:2}),s('Hanging hole','cylinder',[6,6,14],[22,0,3])]),
  ],
};
const tools=createToolCatalog(s,op);Object.assign(recipes,tools.recipes);
const figures=createFigureCatalog(s,op,segment);Object.assign(recipes,figures.recipes);
const t=(id,name,category,description,height,note='',shells=1)=>({id,name,category,description,height,note,shells,partCount:recipes[id]().length});
export const TEMPLATES=[
  t('figure','Human figure','Figures','A full-body starter with separate limbs, torso, head and base.',146.5,'A rough body blockout, ready for proportion changes and sculpting.'),
  t('bust','Head & shoulders','Figures','A head, nose, ears, neck and shoulder blockout on a base.',84,'An anatomy starting point, without finished facial detail.'),
  t('robot','Little robot','Figures','A standing robot with rounded body pieces, eyes and antenna.',118,'A static character starter; no articulated joints.'),
  ...figures.definitions.map(definition=>({...definition,partCount:recipes[definition.id]().length})),
  t('dog','Standing dog','Animals','A four-legged body with floppy ears, muzzle and raised tail.',76,'Stylized blockout. Shape the proportions and surface yourself.'),
  t('cat','Sitting cat','Animals','A seated cat with pointed ears, paws and a two-part tail.',89,'Stylized blockout with editable body pieces.'),
  t('rabbit','Rabbit','Animals','Long ears, a seated body, broad feet and a round tail.',104,'Stylized blockout with editable body pieces.'),
  t('cherries','Pair of cherries','Objects','Two cherry bodies with four overlapping rounded stem sections.',69,'The stems meet above the cherries. Inspect supports before printing.'),
  t('car','Toy car','Objects','A body, cabin, bumpers and four solid wheels.',40,'A static toy-shaped model; the wheels do not turn.'),
  t('mug','Mug with handle','Containers','A hollow cup with a bottom and an attached curved handle.',60,'A modeling starter; material and food-contact suitability are not assessed.'),
  t('box','Box & separate lid','Containers','An open rectangular box and a lid placed beside it.',30,'Two separate print pieces. Adjust fit and clearance for your process.',2),
  t('planter','Tapered planter','Containers','An open planter with a bottom drainage hole.',60,'Check wall thickness and intended use after resizing.'),
  t('bracket','Drilled L bracket','Practical parts','An L bracket with two base holes and one upright hole.',45,'A geometry starter, without load or mounting certification.'),
  t('stand','Phone stand','Practical parts','A broad base, tilted back rest and front retaining lip.',66,'Resize for your device; stability and loading need a physical check.'),
  t('tag','Key tag blank','Practical parts','A rounded plate with a real hanging hole.',6,'Add raised or cut details with more solids or your own sketch.'),
  ...tools.definitions.map(definition=>({...definition,partCount:recipes[definition.id]().length})),
].map(definition=>({sizeAxis:2,defaultSize:definition.height,sizeLabel:'Overall height',...definition}));
export const TEMPLATE_BY_ID=Object.fromEntries(TEMPLATES.map(item=>[item.id,item]));

export function assemblyBounds(parts){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const part of parts){const b=bounds(worldMesh(part));for(let i=0;i<3;i++){min[i]=Math.min(min[i],b.min[i]);max[i]=Math.max(max[i],b.max[i]);}}
  return {min,max,size:max.map((v,i)=>v-min[i])};
}

export function buildTemplate(operations,{id,height,size,joined=false}){
  if(!Object.hasOwn(TEMPLATE_BY_ID,id))throw new Error('Unknown template.');
  if(typeof joined!=='boolean')throw new Error('Joined must be true or false.');
  const definition=TEMPLATE_BY_ID[id];
  if(height!==undefined&&size!==undefined)throw new Error('Use either template size or legacy height, not both.');
  // Preserve the original height API while allowing tools to use their length or width.
  const axis=height!==undefined?2:definition.sizeAxis;
  const target=requireNumber(height??size??definition.defaultSize,1,300,height!==undefined?'Template height':'Template size');
  const build=recipe=>{
    const mesh=recipe.operation?operations.combine({parts:recipe.pieces.map(build),operation:recipe.operation}):recipe.profile?operations.extrude(recipe.profile):operations.primitive({kind:recipe.kind,width:recipe.size[0],depth:recipe.size[1],height:recipe.size[2],...recipe.params});
    const transform=identity();if(!recipe.operation){transform.position=[...recipe.position];transform.rotation=recipe.rotation.length?[...recipe.rotation]:[0,0,0];}
    return {id:crypto.randomUUID(),name:recipe.name,color:recipe.color,kind:recipe.kind,mesh,transform,sculpted:false};
  };
  let parts=recipes[id]().map(build);const box=assemblyBounds(parts),scale=target/box.size[axis];
  const offset=[(box.min[0]+box.max[0])/2,(box.min[1]+box.max[1])/2,box.min[2]];
  for(const part of parts){part.transform.position=part.transform.position.map((v,i)=>(v-offset[i])*scale);part.transform.scale=[scale,scale,scale];}
  if(joined&&parts.length>1)parts=[{id:crypto.randomUUID(),name:definition.name,color:parts[0].color,mesh:operations.combine({parts,operation:'union'}),transform:identity(),sculpted:['Figures','Animals'].includes(definition.category)}];
  validateProject({format:'blueprint-caddy-3d',version:1,title:definition.name,parts,reference:null,sketch:{plane:'XY',points:[],closed:false,depth:10}});
  return {name:definition.name,parts,size:assemblyBounds(parts).size,note:definition.note};
}

// Append without colliding with the existing assembly. The caller commits this as one undoable edit.
export function placeTemplate(existing,parts){
  const placed=structuredClone(parts);
  if(existing.length){const current=assemblyBounds(existing),incoming=assemblyBounds(placed),offset=current.max[0]+10-incoming.min[0];for(const part of placed)part.transform.position[0]+=offset;}
  return placed;
}
