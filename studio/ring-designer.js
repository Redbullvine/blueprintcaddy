import * as THREE from 'three';
import {OrbitControls} from '../vendor/three/controls/OrbitControls.js';
import {RING_DEFAULTS,RING_SIZES,RING_SIZE_SOURCE,ringConfig,ringDiameter} from './ring-config.js';
import {ringBundle,ringProject} from './ring-export.js';
import {encodeSTL} from './mesh.js';

export function createRingDesigner(ctx){
  const dialog=document.createElement('dialog');dialog.id='ringDialog';dialog.setAttribute('aria-labelledby','ringHeading');
  const num=(key,label,min,max,step='.1')=>`<label>${label}<input data-ring="${key}" type="number" min="${min}" max="${max}" step="${step}" required></label>`;
  const text=(key,label,max)=>`<label>${label}<input data-ring="${key}" maxlength="${max}"></label>`;
  const art=(side,label)=>`<label>${label}<select data-ring="${side}Art"><option value="helmet">Football helmet</option><option value="archer">Sagittarius centaur · bow and arrow</option><option value="star">Star</option><option value="initials">Initials</option><option value="none">None</option></select></label>${text(side+'Text','Initials · used when selected',2)}`;
  dialog.innerHTML=`<form method="dialog"><button class="dialog-close" aria-label="Close class ring designer">×</button></form>
    <div class="ring-heading"><div><p class="panel-eyebrow">CLASS RING · PLASTIC PROTOTYPE</p><h2 id="ringHeading">Make it yours. In three colors.</h2><p>Solid lettering, sculpted emblems, a faceted stone. No painting.</p></div><span class="ring-size-badge" id="ringSizeBadge">US 12 · 21.49 mm</span></div>
    <div class="ring-layout"><div class="ring-controls"><label>Design name<input id="ringName" maxlength="70" value="2019 Class Ring"></label>
    <div class="field-row"><label>Template<select id="ringTemplate"><option value="default">2019 · black / white / blue</option></select></label><button id="ringDuplicate">Duplicate design</button></div><button id="ringSaveTemplate" class="wide">Save template on this device</button>
    <fieldset><legend>Fit &amp; structure · mm</legend><label>US ring size<select data-ring="size">${RING_SIZES.map(r=>`<option value="${r.size}">${r.size} · ${r.diameter.toFixed(2)} mm</option>`).join('')}</select></label><div class="field-row">${num('bandWidth','Lower band width',5,10)}${num('wall','Body wall',1.6,3.5)}</div>${num('fitAllowance','Bore compensation · diameter',-.4,.8,'.05')}<p class="hint">Zero keeps the chart diameter. A positive value enlarges the hole for a measured printer correction. <a href="${RING_SIZE_SOURCE}" target="_blank" rel="noopener">Sizing table</a>; charts vary. Test the plain band first.</p><button id="ringSizing" class="wide">Download plain sizing band STL</button></fieldset>
    <fieldset><legend>Faceted gemstone</legend><label>Shape<select data-ring="stoneShape"><option value="rectangle">Rectangular · clipped corners</option><option value="oval">Oval</option><option value="round">Round</option></select></label><div class="field-row triple">${num('stoneLength','Length',8,20)}${num('stoneWidth','Width',6,16)}${num('stoneDepth','Depth',2,7)}</div><label class="check-label"><input data-ring="removableSeat" type="checkbox"> Removable stone and seat</label><p class="hint">Off: gemstone is joined to the body for AMS printing. On: stone and seat require separate printing and assembly.</p>${num('clearance','Removable seat clearance',.15,.45,'.05')}</fieldset>
    <fieldset><legend>Lettering &amp; artwork</legend><div class="field-row">${text('year','Graduation year',4)}${text('school','School name · optional',24)}</div>${text('engraving','Interior engraving · cut into the band',32)}<div class="field-row"><div>${art('left','Left side · white')}</div><div>${art('right','Right side · blue')}</div></div><p class="hint">Sagittarius is a centaur with a horse body, human torso, bow and arrow. Fine text and engraving need a fine nozzle and layer inspection; their geometry is included in the files.</p></fieldset>
    <fieldset><legend>Materials &amp; filament colors</legend><div class="ring-swatches"><label><input data-ring="bodyColor" type="color">Body / seat</label><label><input data-ring="goldColor" type="color">Year / left side</label><label><input data-ring="stoneColor" type="color">Stone / right side</label></div><div class="field-row"><label>Body material preview<select data-ring="metal"><option value="custom">Filament / custom color</option><option value="silver">Silver</option><option value="gold">Gold</option></select></label><label>Finish<select data-ring="finish"><option value="satin">Satin</option><option value="matte">Matte</option><option value="polished">Polished</option></select></label></div><p class="hint">Logical filament 1: body. 2: lettering and left artwork. 3: stone and right artwork. Match these to the loaded AMS slots in Bambu Studio.</p></fieldset>
    </div><div class="ring-preview-column"><div id="ringStage" class="ring-stage"><div id="ringCanvas"></div><div class="ring-stage-label">ACTUAL EXPORT GEOMETRY <span>mm</span></div></div><div class="ring-views" role="group" aria-label="Ring views"><button data-ring-view="iso">3D</button><button data-ring-view="top">Stone</button><button data-ring-view="left">Helmet side</button><button data-ring-view="right">Sagittarius side</button><button data-ring-view="inside">Interior</button></div><label class="check-label"><input id="ringExplode" type="checkbox"> Separate colors for inspection</label><p class="hint">Drag to rotate · pinch or scroll to zoom · arrow keys rotate · + / − zoom. Inspection separation never moves exported parts.</p><p id="ringStatus" role="status" aria-live="polite">Building the first template…</p><div id="ringMetrics" class="ring-metrics"></div><p id="ringEditNote" class="hint"></p><div class="ring-action-grid"><button id="ringApply" class="primary" disabled>Add to workspace</button><button id="ringProject" disabled>Save editable .bc3d</button><button id="ringZIP" disabled>Aligned STL bundle</button></div><p id="ringStorage" role="status" class="hint"></p><details><summary>Prototype limits</summary><ul id="ringNotes"></ul></details></div></div>`;
  document.body.append(dialog);const $=id=>dialog.querySelector('#'+id),fields=[...dialog.querySelectorAll('[data-ring]')];
  const numeric=new Set(['size','fitAllowance','bandWidth','wall','stoneLength','stoneWidth','stoneDepth','clearance']);
  let result=null,revision=0,timer,running=false,rerun=false,editing=null,templateId=null,viewer=null;
  const key='blueprint-caddy:class-ring:templates:v1';
  function library(){try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(data)||data.length>30)throw new Error();return data.filter(t=>{try{ringConfig(t.parameters);return typeof t.id==='string'&&typeof t.name==='string'&&t.name.length<=70;}catch{return false;}});}catch{$('ringStorage').textContent='Template storage could not be read. Save an editable file for a backup.';return [];}}
  function refreshLibrary(){const select=$('ringTemplate');select.replaceChildren(new Option('2019 · black / white / blue','default'));for(const t of library())select.append(new Option(t.name,t.id));select.value=templateId||'default';}
  function read(){return ringConfig(Object.fromEntries(fields.map(f=>[f.dataset.ring,f.type==='checkbox'?f.checked:numeric.has(f.dataset.ring)?(f.value.trim()===''?NaN:Number(f.value)):f.value])));}
  function stoneLimits(){const round=readField('stoneShape')==='round';fields.find(f=>f.dataset.ring==='stoneLength').max=round?'16':'20';fields.find(f=>f.dataset.ring==='stoneWidth').min=round?'8':'6';}
  function write(parameters){const p=ringConfig(parameters);for(const f of fields){if(f.type==='checkbox')f.checked=p[f.dataset.ring];else f.value=p[f.dataset.ring];}stoneLimits();}
  function enabled(ready){for(const id of ['ringApply','ringProject','ringZIP'])$(id).disabled=!ready;}
  function info(message,error=false){$('ringStatus').textContent=message;$('ringStatus').classList.toggle('error',error);}
  function invalidate(){revision++;result=null;enabled(false);$('ringMetrics').replaceChildren();clearTimeout(timer);timer=setTimeout(build,350);info('Updating the solid geometry…');}
  async function build(){
    if(!dialog.open)return;if(running){rerun=true;return;}running=true;const token=revision;
    try {
      const p=read();$('ringSizeBadge').textContent=`US ${p.size} · ${(ringDiameter(p.size)+p.fitAllowance).toFixed(2)} mm`;
      const next=await ctx.request('classRing',p);if(token!==revision||!dialog.open)return;result=next;viewer||=makeViewer($('ringCanvas'));viewer.show(next.parts);viewer.explode($('ringExplode').checked);
      enabled(true);info(`${next.parts.length} watertight components · AMS body with ${p.removableSeat?'removable stone and seat':'integrated stone'}`);
      const d=next.dimensions;$('ringMetrics').textContent=`Bore ${d.innerDiameter.toFixed(2)} mm  ·  Lower band ${d.bandWidth.toFixed(1)} mm  ·  Nominal shank after engraving ≥ ${d.minimumBodyWall.toFixed(2)} mm`;
      $('ringNotes').replaceChildren(...next.notes.map(note=>{const li=document.createElement('li');li.textContent=note;return li;}));
    }catch(e){if(token===revision){result=null;enabled(false);viewer?.show([]);info(e.message,true);}}
    finally{running=false;if(rerun||token!==revision){rerun=false;clearTimeout(timer);timer=setTimeout(build,0);}}
  }
  fields.forEach(f=>f.addEventListener('input',()=>{
    if(readField('stoneShape')==='round'){
      const l=fields.find(f=>f.dataset.ring==='stoneLength'),w=fields.find(f=>f.dataset.ring==='stoneWidth');
      if(f.dataset.ring==='stoneShape'){const d=Math.max(8,Math.min(16,Number(l.value)||10,Number(w.value)||10));l.value=d;w.value=d;}
      else if(f===w)l.value=w.value;else if(f===l)w.value=l.value;
    }
    stoneLimits();
    invalidate();
  }));
  function readField(k){return fields.find(f=>f.dataset.ring===k).value;}
  function name(){return $('ringName').value.trim().slice(0,70)||'Class Ring';}
  function download(data,extension,type){ctx.download(data,name().replace(/[^a-z0-9_-]/gi,'-')+extension,type);}
  function action(id,fn){$(id).addEventListener('click',async()=>{try{await fn();}catch(e){info(e.message,true);}});}
  action('ringSaveTemplate',()=>{const parameters=read(),list=library();templateId||=crypto.randomUUID();const item={id:templateId,name:name(),parameters};const i=list.findIndex(t=>t.id===templateId);if(i>=0)list[i]=item;else list.push(item);if(list.length>30)throw new Error('This browser holds up to 30 ring templates. Save an editable project file.');localStorage.setItem(key,JSON.stringify(list));refreshLibrary();$('ringStorage').textContent='Template saved on this device. Save .bc3d for a portable backup.';});
  action('ringDuplicate',()=>{editing=null;templateId=null;$('ringName').value=(name()+' copy').slice(0,70);$('ringApply').textContent='Add to workspace';$('ringEditNote').textContent='This copy is a new ring. The original remains in your workspace.';refreshLibrary();});
  $('ringTemplate').addEventListener('change',()=>{const item=library().find(t=>t.id===$('ringTemplate').value);templateId=item?.id||null;editing=null;write(item?.parameters||RING_DEFAULTS);$('ringName').value=item?.name||'2019 Class Ring';$('ringApply').textContent='Add to workspace';$('ringEditNote').textContent='A new ring will be added beside existing parts.';invalidate();});
  action('ringApply',()=>{if(!result)throw new Error('Wait for current geometry checks.');ctx.apply(result,name(),editing);dialog.close();});
  action('ringProject',()=>{if(result)download(JSON.stringify(ringProject(result,name())),'.bc3d','application/json');});
  action('ringZIP',()=>{if(result){download(ringBundle(result,name()),'-aligned-STLs.zip','application/zip');info('STLs downloaded. Import the body color parts as one object; print the removable stone and seat separately. Follow README.txt and the filament manifest.');}});
  action('ringSizing',async()=>{const p=read(),band=await ctx.request('classRing',{...p,sizingBand:true});ctx.download(encodeSTL(band.parts[0].mesh),`Sizing-band-US-${p.size}-${band.dimensions.innerDiameter.toFixed(2)}mm.stl`,'model/stl');info(`Plain ${band.dimensions.innerDiameter.toFixed(2)} mm sizing band downloaded. Print at 100% and measure before making the ring.`);});
  $('ringExplode').addEventListener('change',()=>viewer?.explode($('ringExplode').checked));
  dialog.querySelectorAll('[data-ring-view]').forEach(b=>b.addEventListener('click',()=>viewer?.view(b.dataset.ringView)));
  dialog.addEventListener('close',()=>{revision++;clearTimeout(timer);});
  return {open(source=null){editing=source?.id||null;templateId=null;write(source?.parameters||RING_DEFAULTS);$('ringName').value=source?.name||'2019 Class Ring';$('ringApply').textContent=source?'Update this ring':'Add to workspace';$('ringEditNote').textContent=source?'Updating regenerates this ring and replaces its manual mesh edits. Undo restores the previous version. Other parts stay in place.':'This ring will be added beside existing parts. Save the project to keep it editable.';$('ringStorage').textContent='';refreshLibrary();dialog.showModal();invalidate();}};
}

function makeViewer(host){
  const scene=new THREE.Scene();scene.background=new THREE.Color('#101925');
  const camera=new THREE.PerspectiveCamera(34,1,.1,1000);camera.up.set(0,0,1);
  const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;host.append(renderer.domElement);
  renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Actual ring geometry. Drag to rotate, scroll to zoom.');
  const controls=new OrbitControls(camera,renderer.domElement);controls.minDistance=12;controls.maxDistance=180;
  scene.add(new THREE.HemisphereLight('#f4f7ff','#687287',3));
  for(const [position,intensity]of [[[30,-50,70],3],[[-35,30,45],2.5],[[0,40,5],1.8]]){const light=new THREE.DirectionalLight('#ffffff',intensity);light.position.set(...position);scene.add(light);}
  const group=new THREE.Group();scene.add(group);let center=new THREE.Vector3(0,0,16),extent=32;
  const render=()=>{if(host.clientWidth&&host.clientHeight){renderer.setSize(host.clientWidth,host.clientHeight,false);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();renderer.render(scene,camera);}};
  controls.addEventListener('change',render);new ResizeObserver(render).observe(host);
  function view(kind){const offsets={iso:[1,-1.5,1],top:[0,-.001,2],left:[-1.8,-.3,.6],right:[1.8,-.3,.6],inside:[0,-1.7,.8]};camera.position.copy(center).add(new THREE.Vector3(...offsets[kind]).multiplyScalar(extent*1.25));controls.target.copy(center);controls.update();render();}
  renderer.domElement.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')return view('iso');const v=camera.position.clone().sub(controls.target),s=new THREE.Spherical().setFromVector3(new THREE.Vector3(v.x,v.z,v.y));if(e.key==='ArrowLeft')s.theta-=.15;if(e.key==='ArrowRight')s.theta+=.15;if(e.key==='ArrowUp')s.phi=Math.max(.05,s.phi-.15);if(e.key==='ArrowDown')s.phi=Math.min(Math.PI-.05,s.phi+.15);if(e.key==='+')s.radius*=.9;if(e.key==='-')s.radius*=1.1;const o=new THREE.Vector3().setFromSpherical(s);camera.position.copy(controls.target).add(new THREE.Vector3(o.x,o.z,o.y));controls.update();render();});
  return {view,show(parts){
    const first=!group.children.length;
    for(const mesh of [...group.children]){mesh.geometry.dispose();mesh.material.dispose();group.remove(mesh);}
    for(const p of parts){let geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p.mesh.positions,3));geometry.setIndex(p.mesh.indices);geometry=geometry.toNonIndexed();geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:p.color,metalness:0,roughness:p.ringFinish==='polished'?.28:p.ringFinish==='matte'?.85:.6,flatShading:true}));mesh.userData.role=p.ringRole;group.add(mesh);}
    if(parts.length){const box=new THREE.Box3().setFromObject(group);center=box.getCenter(new THREE.Vector3());extent=Math.max(...box.getSize(new THREE.Vector3()).toArray());if(first)view('iso');}render();
  },explode(active){for(const m of group.children){m.position.set(0,0,0);if(active){const r=m.userData.role;if(r==='stone')m.position.z=17;else if(r==='seat')m.position.z=8;else if(r==='lettering')m.position.z=8;else if(r==='left-art')m.position.x=-9;else if(r==='right-art')m.position.x=9;}}render();}};
}
