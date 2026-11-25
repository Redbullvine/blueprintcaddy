// Local adapter for the same command boundary the browser worker uses.
// Usage: node scripts/geometry-cli.mjs request.json response.json
// A print command also saves response.stl next to response.json.
import { readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { createGeometryEngine } from '../studio/geometry.js';
const [input,output]=process.argv.slice(2);
if(!input||!output){console.error('Usage: node scripts/geometry-cli.mjs request.json response.json');process.exit(1);}
try {
  if((await stat(input)).size>35*1024*1024)throw new Error('Request exceeds 35 MB.');
  const {version,command,payload}=JSON.parse(await readFile(input,'utf8'));
  if(version!==1)throw new Error('Unsupported command version.');
  const engine=await createGeometryEngine();const result=engine.execute(command,payload);
  if(result.stl){const stlPath=path.resolve(output).replace(/\.[^.]+$/,'')+'.stl';if(stlPath===path.resolve(output))throw new Error('Output must have a .json extension.');await writeFile(stlPath,new Uint8Array(result.stl));delete result.stl;result.stlFile=path.basename(stlPath);}
  await writeFile(output,JSON.stringify({version:1,result}));console.log('Geometry command completed.');
} catch(error){console.error(error.message);process.exitCode=1;}
