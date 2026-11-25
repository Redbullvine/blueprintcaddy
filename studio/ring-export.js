import {encodeSTL,meshStats,worldMesh,validateProject} from './mesh.js';
import {ringConfig} from './ring-config.js';

const enc=new TextEncoder();
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
// ZIP stored entries: binary-safe, deterministic, no server or runtime dependencies.
export function zipFiles(files){
  const chunks=[],central=[];let offset=0,centralSize=0;
  for(const [name,value]of Object.entries(files)){
    const path=enc.encode(name),data=typeof value==='string'?enc.encode(value):value instanceof ArrayBuffer?new Uint8Array(value):value;
    const crc=crc32(data),head=new Uint8Array(30+path.length),h=new DataView(head.buffer);
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,path.length,true);head.set(path,30);
    const dir=new Uint8Array(46+path.length),d=new DataView(dir.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,0x21,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,path.length,true);d.setUint32(42,offset,true);dir.set(path,46);
    chunks.push(head,data);central.push(dir);offset+=head.length+data.length;centralSize+=dir.length;
  }
  const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  const out=new Uint8Array(offset+centralSize+22);let cursor=0;for(const b of [...chunks,...central,end]){out.set(b,cursor);cursor+=b.length;}return out;
}
export function ringProject(result,name='2019 Class Ring'){
  const id=crypto.randomUUID(),parts=structuredClone(result.parts);for(const p of parts)p.ringId=id;
  return validateProject({format:'blueprint-caddy-3d',version:1,title:name.slice(0,70),parts,reference:null,sketch:{plane:'XY',points:[],closed:false,depth:10},ringSources:[{id,name:name.slice(0,70),version:1,parameters:ringConfig(result.parameters),partIds:parts.map(p=>p.id),placement:[0,0,0]}]});
}
export function filamentSlot(part){return ['body','seat','sizing-band'].includes(part.ringRole)?1:['lettering','left-art'].includes(part.ringRole)?2:3;}
export function alignedRingParts(result){
  ringConfig(result.parameters);
  return result.parts.map(part=>{
    const mesh=worldMesh(part),stats=meshStats(mesh);if(!stats.closed)throw new Error('Export stopped: invalid ring component.');
    return {part,mesh,stats,slot:filamentSlot(part)};
  });
}
export function ringBundle(result,name='2019 Class Ring'){
  const files={},parts=alignedRingParts(result),manifest={version:1,units:'millimeter',assemblyCoordinates:true,status:'plastic-prototype',parameters:result.parameters,dimensions:result.dimensions,parts:[]};
  for(const {part,mesh,stats,slot}of parts){
    const filename=`${slot}_${['','BLACK','WHITE','BLUE'][slot]}_${part.ringRole}.stl`;
    files[filename]=encodeSTL(mesh,{placeOnBed:false});
    manifest.parts.push({filename,role:part.ringRole,printGroup:result.parameters.removableSeat&&['stone','seat'].includes(part.ringRole)?part.ringRole:'ams-body',filamentSlot:slot,color:part.color,triangles:stats.triangles,closed:stats.closed,shells:stats.components,bounds:{min:stats.min,max:stats.max}});
  }
  files['ring.bc3d']=JSON.stringify(ringProject(result,name));
  files["manifest.json"]=JSON.stringify(manifest,null,2);
  files['README.txt']=`Blueprint Caddy 3D - ${name}\nPLASTIC PROTOTYPE. NO PAINT. NOT METAL-CASTING-READY.\n\nIn Bambu Studio select the body, lettering, left-art, right-art and blue-accent STLs together. Import as ONE object with multiple parts. Assign BLACK to the body; WHITE to the year/helmet; BLUE to Sagittarius and the fluted accents. Match these logical filaments to the actual AMS slots. STL has no embedded color; filenames and manifest identify every color. No painting is needed.\n\n${result.parameters.removableSeat?'STONE AND SEAT: Import stone.stl (BLUE) and seat.stl (BLACK) separately, outside the body object. Center and place those two individual objects on the bed for separate printing, then assemble. Their shared coordinates describe their final fitted positions; they are loose-fit removable prototypes.':'The integrated gemstone belongs in the same AMS body object.'}\n\nAll STLs use millimeters and a common assembly origin. Do not center, arrange or drop the body color parts individually. The eight year letters and separate emblem islands are intentional: each is anchored into the black body.\n\nPrint at 100% scale. Bore ${result.dimensions.innerDiameter.toFixed(2)} mm. Print the plain sizing band first. Use compatible filaments. Fine lettering and engraving need a fine nozzle and layer review. Check supports, purge and every color in Preview before printing. Physical fit and printing have not been verified.\n\n${result.notes.join('\n')}\n\nOpen ring.bc3d in Blueprint Caddy 3D, select a ring part, then Class ring designer to edit its recipe. The in-app verified export path is aligned STL; a printer-specific 3MF must be prepared and checked in Bambu Studio.\n`;
  return zipFiles(files);
}
