// Assign logical filaments to a native Bambu conversion of verification-core.3mf.
// Cached toolpaths must be removed so the next slice computes the actual colors.
import fs from 'node:fs/promises';
import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
const dir=new URL('../artifacts/class-ring/',import.meta.url);
const files=unzipSync(await fs.readFile(new URL('bambu-v2-native/sliced.3mf',dir)));
const order=JSON.parse(await fs.readFile(new URL('verification-role-order.json',dir),'utf8'));
let settings=strFromU8(files['Metadata/model_settings.config']),assigned=[];
settings=settings.replace(/<object id="(\d+)">[\s\S]*?<\/object>/g,object=>{
  const name=object.match(/<metadata key="name" value="([^"]*)"\/>/)?.[1];
  const other=order.other.find(p=>p.role===name),isBody=name==='2019 AMS body';
  if(!isBody&&!other)throw new Error(`Unexpected converted object: ${name}`);
  object=object.replace(/<metadata key="extruder" value="[^"]*"\/>/,`<metadata key="extruder" value="${other?.slot||1}"/>`);
  return object.replace(/<part\b[^>]*>[\s\S]*?<\/part>/g,part=>{
    const volume=Number(part.match(/key="source_volume_id" value="(\d+)"/)?.[1]);
    const role=other||order.body[volume];if(!role)throw new Error('Unmapped native mesh');
    const id=part.match(/<part id="(\d+)"/)?.[1];assigned.push({id,...role});
    part=part.replace(/<metadata key="extruder" value="[^"]*"\/>/g,'');
    part=part.replace(/(<part\b[^>]*>)/,`$1<metadata key="extruder" value="${role.slot}"/>`);
    return part.replace(/<metadata key="name" value="[^"]*"\/>/,`<metadata key="name" value="${['','BLACK','WHITE','BLUE'][role.slot]} ${role.role}"/>`);
  });
});
if(assigned.length!==7)throw new Error('Expected all seven physical parts');
settings=settings.replace(/<plate>[\s\S]*?<\/plate>/g,'');
const profile=JSON.parse(strFromU8(files['Metadata/project_settings.config']));
if(profile.filament_type.length!==3)throw new Error('Conversion must load three PLA presets');
profile.filament_colour=['#15171B','#F5F5F5','#2388E8'];
for(const key of ['filament_map','filament_map_2','filament_nozzle_map'])profile[key]=['1','1','1'];
profile.filament_volume_map=['0','0','0'];
profile.flush_volumes_matrix=['0','700','500','350','0','350','500','700','0'];
profile.flush_volumes_vector=['140','140','140','140','140','140'];
for(const name of Object.keys(files))if(name.startsWith('Metadata/'))delete files[name];
files['Metadata/model_settings.config']=strToU8(settings);
files['Metadata/project_settings.config']=strToU8(JSON.stringify(profile,null,2));
files['_rels/.rels']=strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
await fs.writeFile(new URL('release/2019-class-ring-AMS.3mf',dir),zipSync(files));
await fs.writeFile(new URL('release/3mf-color-assignments.json',dir),JSON.stringify({printerTestProfile:profile.printer_settings_id,nozzleMm:profile.nozzle_diameter,layerMm:profile.layer_height,physicalPrinterVerified:false,cachedToolpaths:false,assigned},null,2));
console.log('Prepared native, unsliced Bambu 3MF: 7 colored parts, 3 separate print objects. Re-slice to verify.');
