// Flatten installed, official Bambu presets for a reproducible slicer check.
// This does not select a physical printer or send a print job.
import fs from 'node:fs/promises';
import path from 'node:path';
const base=process.argv[2]||path.join(process.env.APPDATA,'BambuStudio/system/BBL');
const out=new URL('../artifacts/class-ring/bambu-fine-profile/',import.meta.url);
await fs.mkdir(out,{recursive:true});
async function visit(dir){const list=[];for(const f of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory())list.push(...await visit(p));else if(f.name.endsWith('.json'))list.push(p);}return list;}
const entries=new Map();
for(const file of await visit(base)){try{const data=JSON.parse(await fs.readFile(file,'utf8'));if(data.name)entries.set(data.name,{file,data});else entries.set(path.basename(file,'.json'),{file,data});}catch{}}
const used=new Set();
function resolve(name,stack=[]){const entry=entries.get(name);if(!entry)throw new Error(`Missing Bambu preset ${name}`);if(stack.includes(name))throw new Error('Preset cycle');used.add(entry.file);const {data}=entry;let result=data.inherits?resolve(data.inherits,[...stack,name]):{};for(const include of data.include||[])result={...result,...resolve(include,[...stack,name])};result={...result,...data};delete result.inherits;delete result.include;return result;}
for(const [filename,name]of Object.entries({machine:'Bambu Lab X2D 0.2 nozzle',process:'0.10mm Standard @BBL X2D 0.2 nozzle',filament:'Bambu PLA Basic @BBL X2D 0.2 nozzle'})){
  const data=resolve(name);
  if(filename==='process'){data.enable_support='1';data.wall_loops='3';data.enable_prime_tower='1';}
  // The installed CLI rejects the -1 GUI inheritance sentinel here. Resolve it
  // to the preset's recommended nozzle temperature for this PLA test.
  if(filename==='filament')data.filament_tower_interface_print_temp=[data.nozzle_temperature?.[0]||'220'];
  await fs.writeFile(new URL(filename+'.json',out),JSON.stringify(data,null,2));
}
await fs.writeFile(new URL('provenance.json',out),JSON.stringify({purpose:'Offline geometry and color-toolpath verification; user must select their own printer before printing',nozzleMm:.2,layerMm:.1,sourceFiles:[...used]},null,2));
console.log(`Prepared official X2D 0.2 mm / PLA / 0.10 mm test presets from ${used.size} source files.`);
