import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/controls/OrbitControls.js';
import { BlueprintTransformControls } from './transform-controls.js';
import { identity, clone, bounds, worldMesh, meshStats, adjacency, sculpt, validateProject, requireNumber, History, LIMITS } from './mesh.js';
import { SHAPES, SHAPE_BY_KIND } from './solid-library.js';
import { TEMPLATES, TEMPLATE_BY_ID, placeTemplate } from './templates.js';
import { FONTS, FONT_BY_ID } from './font-catalog.js';
import { textConfig } from './text-config.js';
import { AERO_DEFAULTS, aeroConfig } from './aero-mini.js';
import { createRingDesigner } from './ring-designer.js';
import { openDrafts, listDrafts, loadDraft, saveDraft, deleteDraft } from './local-drafts.js';
import { isTouch, closeSheets } from './mobile.js';

const $ = id => document.getElementById(id);
const blank = () => ({ format: 'blueprint-caddy-3d', version: 1, title: 'Untitled model', parts: [], reference: null, sketch: { plane: 'XY', points: [], closed: false, depth: 10 } });
let project = blank(), selected = [], mode = 'build', transformMode = 'select', brush = 'pull', wire = false, busy = false, dirty = false;
let selectedPoint = -1, drawAnchor = null, calibration = null, pointerStart = null, stroke = null, pointDrag = null, transformBefore = null, pendingSTL = null, fillPlane = null, copySelection = null;
const history = new History(), objects = new Map(), pending = new Map();
let worker, requestId = 0, autosaveTimer, db, draftId;
const viewport = $('viewport');

function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
function showBusy(value, label = 'Updating geometry…') { busy = value; $('busyOverlay').hidden = !value; $('busyLabel').textContent = label; document.querySelectorAll('.top-actions button').forEach(b => b.disabled = value); }
function resetWorker() {
  worker?.terminate(); worker = new Worker(new URL('./geometry-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { const task = pending.get(data.id); if (!task) return; clearTimeout(task.timer); pending.delete(data.id); data.error ? task.reject(new Error(data.error)) : task.resolve(data.result); };
  worker.onerror = event => { for (const task of pending.values()) { clearTimeout(task.timer); task.reject(new Error(event.message || 'The local geometry engine could not start. Run the app with its local server.')); } pending.clear(); };
}
function request(command, payload = {}) {
  return new Promise((resolve, reject) => {
    const id = ++requestId;
    const timer = setTimeout(() => { for (const task of pending.values()) { clearTimeout(task.timer); task.reject(new Error('Geometry operation took too long. The model was preserved. Try simpler geometry or a larger mesh spacing.')); } pending.clear(); resetWorker(); }, 45000);
    pending.set(id, { resolve, reject, timer }); worker.postMessage({ id, command, payload });
  });
}
async function geometry(label, fn) { if (busy) return; showBusy(true, label); try { return await fn(); } catch (e) { status(e.message, true); } finally { showBusy(false); } }
function on(id, event, fn) { $(id).addEventListener(event, async e => { if (busy) return; try { await fn(e); } catch (error) { status(error.message || String(error), true); } }); }
function commit(mutator, message) {
  const before = clone(project);
  try { mutator(); validateProject(project); } catch (e) { project = before; throw e; }
  history.push(before); changed(message);
}
function changed(message = 'Model updated.') { dirty = true; pendingSTL = null; $('downloadSTL').disabled = true; $('printResults').replaceChildren(); sync(); scheduleSave(); status(message); }
function part() { return project.parts.find(p => p.id === selected[0]); }
function partFrom(mesh, name, extras = {}) { return { id: crypto.randomUUID(), name, color: '#80bcae', mesh, transform: identity(), sculpted: false, ...extras }; }
function putOnBed(p) { p.transform.position[2] -= bounds(worldMesh(p)).min[2]; }
function addPart(p, message) { if (project.parts.length >= LIMITS.parts) throw new Error(`This workspace supports ${LIMITS.parts} parts. Join or remove parts first.`); commit(() => { project.parts.push(p); selected = [p.id]; }, message); fit(); }
function select(id, additive = false) {
  if (!additive) selected = id ? [id] : [];
  else if (selected.includes(id)) selected = selected.filter(v => v !== id);
  else selected.push(id);
  syncSelection();
}

THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#111c29');
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100000); camera.up.set(0, 0, 1); camera.position.set(170, -220, 160);
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); }
catch (e) { status('WebGL is unavailable. Enable hardware acceleration or use a browser with WebGL support.', true); throw e; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(600, 600); renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.prepend(renderer.domElement); renderer.domElement.setAttribute('aria-label', 'Interactive 3D model');
const orbit = new OrbitControls(camera, renderer.domElement); orbit.enableDamping = true; orbit.dampingFactor = 0.12; orbit.target.set(0, 0, 20); orbit.minDistance = 2; orbit.maxDistance = 10000;
const gizmo = new BlueprintTransformControls(camera, renderer.domElement); gizmo.setSize(0.9); scene.add(gizmo.getHelper());
const hemi = new THREE.HemisphereLight('#d8ecff', '#263a50', 2.2); hemi.up.set(0,0,1); scene.add(hemi);
const light = new THREE.DirectionalLight('#ffffff', 3.2); light.position.set(100,-150,240); scene.add(light);
const rim = new THREE.DirectionalLight('#9cbfff', 1.5); rim.position.set(-140,120,150); scene.add(rim);
const grid = new THREE.GridHelper(400, 40, '#4a7186', '#253e53'); grid.rotation.x = Math.PI/2; scene.add(grid);
const axes = new THREE.AxesHelper(55); axes.position.z = 0.03; scene.add(axes);
const models = new THREE.Group(), sketchGroup = new THREE.Group(), references = new THREE.Group(); scene.add(models, sketchGroup, references);
const brushRing = new THREE.Mesh(new THREE.RingGeometry(0.94,1,64), new THREE.MeshBasicMaterial({ color: '#8fffe1', side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: .9 })); brushRing.renderOrder = 20; brushRing.visible = false; scene.add(brushRing);
const copyMarkers=[0xffc04a,0x48aaff].map(color=>{const m=new THREE.Mesh(new THREE.RingGeometry(.94,1,64),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,depthTest:false}));m.visible=false;m.renderOrder=21;scene.add(m);return m;});
function clearCopy(){copySelection=null;copyMarkers.forEach(m=>m.visible=false);}
const raycaster = new THREE.Raycaster(), mouse = new THREE.Vector2();
let referenceKey = '', referenceMesh = null;
function disposeGroup(group) { while (group.children.length) { const child = group.children[0]; child.geometry?.dispose(); if (child.material) { child.material.map?.dispose(); child.material.dispose(); } group.remove(child); } }
function makeGeometry(mesh) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions,3)); g.setIndex(mesh.indices); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
function renderModels() {
  gizmo.detach(); disposeGroup(models); objects.clear();
  for (const p of project.parts) {
    const material = new THREE.MeshStandardMaterial({ color:p.color, roughness:p.ringFinish==='polished'?.28:p.ringFinish==='matte'?.85:.64, metalness:p.ringRole?0:.05, flatShading:!p.sculpted && !SHAPE_BY_KIND[p.kind]?.smooth, wireframe:wire });
    const object = new THREE.Mesh(makeGeometry(p.mesh), material); object.userData.id = p.id;
    object.position.fromArray(p.transform.position); object.rotation.set(...p.transform.rotation.map(v=>v*Math.PI/180)); object.scale.fromArray(p.transform.scale); models.add(object); objects.set(p.id,object);
  }
  models.updateMatrixWorld(true); syncSelection();
}
function uvWorld(uv, plane = project.sketch.plane, d = 0) { return plane === 'XY' ? new THREE.Vector3(uv[0],uv[1],d) : plane === 'XZ' ? new THREE.Vector3(uv[0],-d,uv[1]) : new THREE.Vector3(d,uv[0],uv[1]); }
function worldUV(point, plane = project.sketch.plane) { return plane === 'XY' ? [point.x,point.y] : plane === 'XZ' ? [point.x,point.z] : [point.y,point.z]; }
function planeNormal(plane = project.sketch.plane) { return plane === 'XY' ? new THREE.Vector3(0,0,1) : plane === 'XZ' ? new THREE.Vector3(0,-1,0) : new THREE.Vector3(1,0,0); }
function renderSketch() {
  disposeGroup(sketchGroup);
  const s = project.sketch, points = s.points.map(p=>uvWorld(p,s.plane,.12));
  if (points.length > 1) {
    const linePoints = s.closed ? [...points, points[0]] : points;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePoints),new THREE.LineBasicMaterial({color:'#ffcb87',depthTest:false})); line.renderOrder = 12; sketchGroup.add(line);
  }
  for (let i=0;i<points.length;i++) {
    const point = new THREE.Mesh(new THREE.SphereGeometry(i===selectedPoint?1.2:.7,8,6),new THREE.MeshBasicMaterial({color:i===selectedPoint?'#ffffff':'#ffcb87',depthTest:false})); point.position.copy(points[i]); point.renderOrder=13; sketchGroup.add(point);
  }
  sketchGroup.visible = mode === 'sketch';
  $('sketchInfo').textContent = `${s.points.length} points${s.closed?' · Closed outline':' · Open outline'}. ${$('drawTool').value==='edit'?'Drag a point or type its coordinates.':'Click to draw; close the outline before extruding.'}`;
  $('pointEditor').hidden = selectedPoint < 0 || !s.points[selectedPoint];
  if (s.points[selectedPoint]) { $('pointU').value=s.points[selectedPoint][0]; $('pointV').value=s.points[selectedPoint][1]; }
}
function renderReference() {
  const r = project.reference;
  if (!r) { disposeGroup(references); referenceKey=''; referenceMesh=null; return; }
  if (referenceKey !== r.data) {
    disposeGroup(references); referenceKey = r.data;
    const texture = new THREE.TextureLoader().load(r.data, () => renderer.render(scene,camera)); texture.colorSpace=THREE.SRGBColorSpace;
    referenceMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide,depthWrite:false})); references.add(referenceMesh);
  }
  referenceMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),planeNormal(r.plane));
  // Explicit plane bases keep image U/V aligned with traced geometry.
  if(r.plane==='XZ') referenceMesh.rotation.set(Math.PI/2,0,0);
  if(r.plane==='YZ') referenceMesh.rotation.set(Math.PI/2,0,Math.PI/2);
  if(r.plane==='XY') referenceMesh.rotation.set(0,0,0);
  referenceMesh.position.copy(uvWorld(r.center,r.plane,-.3)); referenceMesh.scale.set(r.width,r.width/r.aspect,1); referenceMesh.material.opacity=r.opacity;
}
function syncSelection() {
  selected=selected.filter(id=>objects.has(id));
  for(const [id,obj] of objects) { obj.material.emissive.set(selected.includes(id)?'#143d36':'#000000'); obj.material.emissiveIntensity=.65; }
  gizmo.detach();
  if(mode==='build' && transformMode!=='select' && selected.length===1) { gizmo.setMode(transformMode); gizmo.attach(objects.get(selected[0])); }
  const list=$('partList'); list.replaceChildren();
  if(!project.parts.length) { const p=document.createElement('p');p.className='hint';p.textContent='Your parts will appear here.';list.append(p); }
  for(const p of project.parts) {
    const row=document.createElement('div');row.className='part-row'+(selected.includes(p.id)?' selected':'');
    const check=document.createElement('input');check.type='checkbox';check.checked=selected.includes(p.id);check.setAttribute('aria-label','Include '+p.name+' in selection');check.onchange=()=>{if(!busy)select(p.id,true);};
    const swatch=document.createElement('span');swatch.className='swatch';swatch.style.background=p.color;
    const btn=document.createElement('button');btn.textContent=p.name;btn.title=p.name;btn.setAttribute('aria-pressed',String(selected.includes(p.id)));btn.onclick=e=>{if(!busy)select(p.id,e.shiftKey);};
    row.append(check,swatch,btn);
    if(selected.includes(p.id)){const order=document.createElement('small');order.textContent=selected.indexOf(p.id)===0?'BASE':`TOOL ${selected.indexOf(p.id)}`;row.append(order);}
    list.append(row);
  }
  const p=part(); $('properties').hidden=!p; $('selectionEmpty').hidden=!!p;
  renderPrimitiveProperties(p);
  $('editLettering').hidden=selected.length!==1||!p?.textSource;
  if(!p)return;
  $('partName').value=p.name;$('partColor').value=p.color;
  const size=bounds(p.mesh).size;
  for(let i=0;i<3;i++){const a='XYZ'[i];$('pos'+a).value=+p.transform.position[i].toFixed(3);$('rot'+a).value=+p.transform.rotation[i].toFixed(3);$('size'+a).value=+(size[i]*p.transform.scale[i]).toFixed(3);}
  const box=bounds(worldMesh(p));
  $('selectionNote').textContent=selected.length>1?`${selected.length} selected. Properties edit the first part; combine uses selection order.`:'Move with the handles or type exact values.';
  $('partStats').textContent=`${(p.mesh.indices.length/3).toLocaleString()} triangles · World bounds ${box.size.map(v=>v.toFixed(1)).join(' × ')} mm`;
}
function renderPrimitiveProperties(p){
  const source=p?.primitiveSource,definition=source&&SHAPE_BY_KIND[source.kind];
  $('primitiveProperties').hidden=!definition?.controls.length;$('primitiveParameters').replaceChildren();
  if(!definition)return;
  for(const field of definition.controls){const label=document.createElement('label');label.textContent=field.label;const input=document.createElement('input');input.type='number';input.dataset.shapeParameter=field.key;input.min=field.min;input.max=field.max;input.step=field.step;input.value=source[field.key]??field.value;label.append(input);$('primitiveParameters').append(label);}
}
function sync() {
  $('projectTitle').value=project.title; $('partCount').textContent=project.parts.length;
  $('meshCount').textContent=`${project.parts.length} parts · ${project.parts.reduce((n,p)=>n+p.mesh.indices.length/3,0).toLocaleString()} triangles`;
  $('emptyState').hidden=project.parts.length>0||!!project.reference||project.sketch.points.length>0||mode!=='build';
  $('undo').disabled=!history.past.length;$('redo').disabled=!history.future.length;
  $('sketchPlane').value=project.sketch.plane;$('extrudeDepth').value=project.sketch.depth;
  if(project.reference){const r=project.reference;$('referenceWidth').value=r.width.toFixed(3);$('referenceOpacity').value=r.opacity;$('referenceLocked').checked=r.locked;$('referenceU').value=r.center[0];$('referenceV').value=r.center[1];$('referenceU').disabled=r.locked;$('referenceV').disabled=r.locked;}
  renderModels();renderSketch();renderReference();
}
function setMode(next) {
  mode=next;stroke=null;pointDrag=null;calibration=null;drawAnchor=null;brushRing.visible=false;
  document.querySelector('.tool-panel').scrollTop=0;
  for(const name of ['build','sketch','sculpt']){$(name+'Panel').hidden=name!==mode;const btn=document.querySelector(`[data-mode="${name}"]`);btn.classList.toggle('active',name===mode);btn.setAttribute('aria-selected',String(name===mode));}
  orbit.mouseButtons.LEFT=mode==='build'?THREE.MOUSE.ROTATE:null;orbit.mouseButtons.RIGHT=mode==='sculpt'?THREE.MOUSE.ROTATE:THREE.MOUSE.PAN;orbit.mouseButtons.MIDDLE=THREE.MOUSE.PAN;orbit.enableRotate=mode!=='sketch';orbit.touches.ONE=mode==='build'?THREE.TOUCH.ROTATE:null;
  orbit.touches.TWO=mode==='sculpt'?THREE.TOUCH.DOLLY_ROTATE:THREE.TOUCH.DOLLY_PAN;
  $('navigationHint').textContent=isTouch()?(mode==='sculpt'?'One finger sculpts · Two fingers rotate and zoom':mode==='sketch'?'Tap to draw · Two fingers pan and zoom':'One finger orbits · Two fingers pan and zoom · Tap to select'):mode==='sculpt'?'Drag a part to sculpt · Drag empty space to orbit · Right drag to orbit · Middle drag to pan · Scroll to zoom':mode==='sketch'?'Click to draw · Edit mode to move points · Right drag to pan · Scroll to zoom':'Drag to orbit · Right drag to pan · Scroll to zoom · Shift-click to select parts';
  if(mode==='sketch')setView(project.sketch.plane==='XY'?'top':project.sketch.plane==='XZ'?'front':'right');
  sync();
}
function setView(name){
  if(mode==='sketch' && !['top','front','right'].includes(name)) { status('Switch to Build or Sculpt to orbit your model.');return; }
  if(mode==='sketch'){const expected=project.sketch.plane==='XY'?'top':project.sketch.plane==='XZ'?'front':'right';if(name!==expected){status('Change Drawing plane to trace a different view.');return;}}
  const d=camera.position.distanceTo(orbit.target)||200, dirs={iso:[1,-1.4,1],front:[0,-1,0],back:[0,1,0],right:[1,0,0],top:[0,0,1]};
  camera.up.set(0,0,1);if(name==='top')camera.up.set(0,1,0);
  camera.position.copy(orbit.target).add(new THREE.Vector3(...dirs[name]).normalize().multiplyScalar(d));orbit.update();$('viewLabel').textContent=name==='iso'?'Perspective':name[0].toUpperCase()+name.slice(1);
}
function fit(){
  const box=new THREE.Box3();for(const obj of models.children)box.expandByObject(obj);
  if(project.reference)box.expandByObject(references);
  if(mode==='sketch'&&project.sketch.points.length)for(const p of project.sketch.points)box.expandByPoint(uvWorld(p));
  if(box.isEmpty())box.set(new THREE.Vector3(-50,-50,0),new THREE.Vector3(50,50,80));
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),dir=camera.position.clone().sub(orbit.target).normalize();
  const dist=Math.max(size.x,size.y,size.z,20)/Math.min(camera.aspect,1)/Math.tan(camera.fov*Math.PI/360)*.78;
  orbit.target.copy(center);camera.position.copy(center).addScaledVector(dir,dist);orbit.update();
}
function updateRay(event){const rect=renderer.domElement.getBoundingClientRect();mouse.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(mouse,camera);}
function hit(event, selectedOnly=false){updateRay(event);return raycaster.intersectObjects(selectedOnly?selected.map(id=>objects.get(id)).filter(Boolean):models.children,false)[0];}
function planePoint(event,snap=true){updateRay(event);const p=new THREE.Vector3();if(!raycaster.ray.intersectPlane(new THREE.Plane(planeNormal(),0),p))return null;const uv=worldUV(p);const step=Number($('snapSize').value);return uv.map(n=>snap&&step>0?Math.round(n/step)*step:+n.toFixed(4));}
function nearestPoint(event){const rect=renderer.domElement.getBoundingClientRect();let best=-1,distance=18;project.sketch.points.forEach((p,i)=>{const screen=uvWorld(p).project(camera);const d=Math.hypot((screen.x+1)*rect.width/2+rect.left-event.clientX,(-screen.y+1)*rect.height/2+rect.top-event.clientY);if(d<distance){distance=d;best=i;}});return best;}
function updateBrush(hitInfo){if(!hitInfo){brushRing.visible=false;return;}brushRing.visible=true;brushRing.position.copy(hitInfo.point);const n=hitInfo.face.normal.clone().transformDirection(hitInfo.object.matrixWorld);brushRing.position.addScaledVector(n,.08);brushRing.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);brushRing.scale.setScalar(Number($('brushRadius').value));}
function refreshSculptMesh(p){const obj=objects.get(p.id),arr=obj.geometry.attributes.position.array;arr.set(p.mesh.positions);obj.geometry.attributes.position.needsUpdate=true;obj.geometry.computeVertexNormals();obj.geometry.computeBoundingSphere();}
function applyBrush(event){
  if(stroke?.multi){const info=hit(event);if(!info)return;const point=info.point.toArray(),radius=Number($('brushRadius').value);updateBrush(info);
    for(const item of stroke.multi){const p=project.parts.find(p=>p.id===item.id);if(!p)continue;let nearest=-1,best=radius;for(let i=0;i<p.mesh.positions.length;i+=3){const d=Math.hypot(...point.map((v,k)=>v-p.mesh.positions[i+k]));if(d<best){best=d;nearest=i/3;}}if(nearest<0)continue;
      if(sculpt(p.mesh,{point,seeds:[nearest],radius,strength:Number($('brushStrength').value),mode:brush},item.neighbors)){stroke.changed=true;p.sculpted=true;delete p.textSource;objects.get(p.id).material.flatShading=false;objects.get(p.id).material.needsUpdate=true;refreshSculptMesh(p);}}
    return;
  }
  const p=part();if(!p||!stroke)return;
  const info=hit(event,true);if(!info&&brush!=='grab')return;
  let point,seeds,delta=[0,0,0];
  if(brush==='grab'){
    updateRay(event);const now=new THREE.Vector3();if(!raycaster.ray.intersectPlane(stroke.dragPlane,now))return;
    delta=now.clone().sub(stroke.lastPoint).toArray();stroke.lastPoint.copy(now);point=stroke.center;seeds=stroke.seeds;
  }else{point=info.point.toArray();seeds=[info.face.a,info.face.b,info.face.c];updateBrush(info);}
  const count=sculpt(p.mesh,{point,seeds,radius:Number($('brushRadius').value),strength:Number($('brushStrength').value),mode:event.shiftKey?'smooth':brush,delta},stroke.neighbors);
  if(count){stroke.changed=true;p.sculpted=true;delete p.textSource;objects.get(p.id).material.flatShading=false;objects.get(p.id).material.needsUpdate=true;refreshSculptMesh(p);}
}
renderer.domElement.addEventListener('pointerdown',event=>{
  if(busy||event.button!==0)return;pointerStart={x:event.clientX,y:event.clientY};
  if(mode==='sketch'){
    if($('drawTool').value==='edit'&&!calibration){selectedPoint=nearestPoint(event);renderSketch();if(selectedPoint>=0){pointDrag={before:clone(project),index:selectedPoint};renderer.domElement.setPointerCapture(event.pointerId);}}
    return;
  }
  if(mode!=='sculpt')return;
  if(brush==='local-blend'){
    const info=hit(event);pointerStart=null;if(!info){status('Click the seam between overlapping parts.');return;}
    const point=info.point.toArray(),parts=clone(project.parts),color=project.parts.find(p=>p.id===info.object.userData.id)?.color||'#80bcae';
    geometry('Blending inside the circle…',async()=>{const result=await request('localBlend',{parts,point,radius:Number($('brushRadius').value),strength:Number($('brushStrength').value)});const p=partFrom(result.mesh,'Locally blended sculpt',{color,sculpted:true});commit(()=>{project.parts=project.parts.filter(p=>!result.ids.includes(p.id));project.parts.push(p);selected=[p.id];},'Seam blended; Undo restores the original parts.');});return;
  }
  if(brush==='chunk'||brush==='clone'){
    const info=hit(event);pointerStart=null;if(!info){status('Click a surface to mark a copy location.');return;}
    const point=info.point.clone(),normal=info.face.normal.clone().transformDirection(info.object.matrixWorld);
    if(!copySelection||copySelection.destination){clearCopy();copySelection={mode:brush,sourceId:info.object.userData.id,source:point.toArray(),radius:Number($('brushRadius').value)};}
    else copySelection.destination=point.toArray();
    const marker=copyMarkers[copySelection.destination?1:0];marker.position.copy(point).addScaledVector(normal,.1);marker.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);marker.scale.setScalar(copySelection.radius);marker.visible=true;
    status(copySelection.destination?'Locations marked. Choose Apply copy.':'Source marked. Click the destination surface.');return;
  }
  if(brush==='erase'){
    const info=hit(event);if(!info){status('Click a surface to erase material.');return;}
    const original=project.parts.find(p=>p.id===info.object.userData.id),radius=Number($('brushRadius').value),at=info.point.toArray();pointerStart=null;
    geometry('Erasing material…',async()=>{const sphere=await request('primitive',{kind:'sphere',width:radius*2,depth:radius*2,height:radius*2});const cutter=partFrom(sphere,'Eraser');cutter.transform.position=at;const mesh=await request('combine',{parts:[original,cutter],operation:'subtract'});if(!meshStats(mesh).closed)throw new Error('The cut produced invalid geometry.');commit(()=>{original.mesh=mesh;original.transform=identity();original.sculpted=true;delete original.textSource;selected=[original.id];},'Material erased. Undo restores the previous shape.');});return;
  }
  if(brush==='fill'){
    if(!fillPlane){const anchor=hit(event);if(!anchor){status('Click a nearby surface first to set filler depth.');return;}fillPlane=new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()),anchor.point);status('Depth set. Click the gap to place filler.');return;}
    updateRay(event);const at=new THREE.Vector3();if(!raycaster.ray.intersectPlane(fillPlane,at)){status('Cannot place filler from this view.',true);return;}
    fillPlane=null;pointerStart=null;const radius=Number($('brushRadius').value),color=part()?.color||'#80bcae';
    geometry('Creating filler…',async()=>{const mesh=await request('primitive',{kind:'sphere',width:radius*2,depth:radius*2,height:radius*2});const p=partFrom(mesh,'Sculpt filler',{color,sculpted:true});p.transform.position=at.toArray();commit(()=>{project.parts.push(p);selected=[p.id];},'Filler added as a separate part. Move or scale it, then join overlapping parts.');});return;
  }
  const info=hit(event);if(!info)return;
  if(brush==='sand'||brush==='grind'){
    const before=clone(project),point=info.point.toArray(),radius=Number($('brushRadius').value),multi=[];
    for(const p of project.parts){if(p.fabrication)continue;const mesh=worldMesh(p);let close=false;for(let i=0;i<mesh.positions.length;i+=3){if(Math.hypot(...point.map((v,k)=>v-mesh.positions[i+k]))<radius){close=true;break;}}if(close){p.mesh=mesh;p.transform=identity();multi.push({id:p.id,neighbors:adjacency(mesh)});}}
    if(!multi.length){project=before;return;}renderModels();stroke={before,changed:false,multi};renderer.domElement.setPointerCapture(event.pointerId);applyBrush(event);return;
  }
  if(selected[0]!==info.object.userData.id)select(info.object.userData.id);
  const p=part(),before=clone(project);
  p.mesh=worldMesh(p);p.transform=identity();renderModels();
  const fresh=hit(event,true);if(!fresh){project=before;sync();return;}
  const normal=camera.getWorldDirection(new THREE.Vector3());
  stroke={before,changed:false,neighbors:adjacency(p.mesh),center:fresh.point.toArray(),seeds:[fresh.face.a,fresh.face.b,fresh.face.c],dragPlane:new THREE.Plane().setFromNormalAndCoplanarPoint(normal,fresh.point),lastPoint:fresh.point.clone()};
  renderer.domElement.setPointerCapture(event.pointerId);applyBrush(event);
});
renderer.domElement.addEventListener('pointermove',event=>{
  if(busy)return;
  if(pointDrag){const uv=planePoint(event);if(uv){project.sketch.points[pointDrag.index]=uv;renderSketch();}return;}
  if(stroke){applyBrush(event);return;}
  if(mode==='sculpt'){const surface=hit(event);orbit.mouseButtons.LEFT=(!surface&&brush!=='fill')?THREE.MOUSE.ROTATE:null;updateBrush(hit(event,true));}
});
function finishPointer(event,cancel=false){
  if(stroke){const old=stroke;stroke=null;try{if(cancel||!old.changed){project=old.before;sync();}else{validateProject(project);history.push(old.before);changed('Surface sculpted. Orbit to inspect the other sides.');}}catch(e){project=old.before;sync();status(e.message,true);}pointerStart=null;return;}
  if(pointDrag){const old=pointDrag;pointDrag=null;if(cancel){project=old.before;sync();}else if(JSON.stringify(project)!==JSON.stringify(old.before)){history.push(old.before);changed('Sketch point moved.');}pointerStart=null;return;}
  if(busy||cancel||!pointerStart||event.button!==0)return;
  const clicked=Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)<5;pointerStart=null;if(!clicked||gizmo.dragging||gizmo.axis)return;
  try{
    if(mode==='build'){const info=hit(event);select(info?.object.userData.id,event.shiftKey);return;}
    if(mode!=='sketch'||$('drawTool').value==='edit'&&!calibration)return;
    const uv=planePoint(event,!calibration);if(!uv)return;
    if(calibration){calibration.push(uv);if(calibration.length===1){status('Pick the second end of the known measurement.');return;}const [a,b]=calibration;calibration=null;const measured=Math.hypot(a[0]-b[0],a[1]-b[1]);if(measured<.01)throw new Error('Choose two different points.');const known=requireNumber(Number($('knownDistance').value),.1,1000,'Known distance'),factor=known/measured;commit(()=>{const r=project.reference;r.width*=factor;project.sketch.points=project.sketch.points.map(p=>p.map((v,i)=>r.center[i]+(v-r.center[i])*factor));},`Reference calibrated: selected distance is ${known} mm.`);return;}
    const s=project.sketch,tool=$('drawTool').value;
    if(s.closed)throw new Error('This outline is closed. Choose Move existing points, or Clear to start a new outline.');
    if(tool==='polygon'){if(s.points.length>=256)throw new Error('The outline is limited to 256 points.');commit(()=>s.points.push(uv),'Point added. Close the outline when ready.');}
    else if(!drawAnchor){drawAnchor=uv;status(tool==='rectangle'?'Click the opposite corner.':'Click a point on the circle edge.');}
    else{const a=drawAnchor;drawAnchor=null;commit(()=>{if(tool==='rectangle')s.points=[a,[uv[0],a[1]],uv,[a[0],uv[1]]];else{const r=Math.hypot(uv[0]-a[0],uv[1]-a[1]);if(r<.1)throw new Error('Circle radius must be at least 0.1 mm.');s.points=Array.from({length:64},(_,i)=>[a[0]+r*Math.cos(i*Math.PI/32),a[1]+r*Math.sin(i*Math.PI/32)]);}s.closed=true;},'Outline ready to extrude.');}
  }catch(e){status(e.message,true);}
}
renderer.domElement.addEventListener('pointerup',e=>finishPointer(e));renderer.domElement.addEventListener('pointercancel',e=>finishPointer(e,true));renderer.domElement.addEventListener('pointerleave',()=>{if(!stroke)brushRing.visible=false;});renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
gizmo.addEventListener('mouseDown',()=>{transformBefore=clone(project);orbit.enabled=false;});
gizmo.addEventListener('mouseUp',()=>{
  orbit.enabled=true;const p=part(),obj=p&&objects.get(p.id);if(!transformBefore||!p||!obj)return;
  const before=transformBefore;transformBefore=null;
  try{p.transform={position:obj.position.toArray(),rotation:[obj.rotation.x,obj.rotation.y,obj.rotation.z].map(v=>v*180/Math.PI),scale:obj.scale.toArray()};validateProject(project);worldMesh(p);history.push(before);changed('Part transformed.');}catch(e){project=before;sync();status('Transform rejected: '+e.message,true);}
});

function populateShapes(){
  const groups=new Map();
  for(const definition of SHAPES){
    if(!groups.has(definition.group)){const group=document.createElement('optgroup');group.label=definition.group;groups.set(definition.group,group);$('solidKind').append(group);}
    const option=document.createElement('option');option.value=definition.kind;option.textContent=definition.name;groups.get(definition.group).append(option);
  }
  $('shapeCount').textContent=`${SHAPES.length} shapes · Choose one to add it, then edit dimensions on the right.`;
}
populateShapes();
async function addSolid(kind){await geometry('Building solid…',async()=>{
  const definition=SHAPE_BY_KIND[kind];if(!definition)throw new Error('Choose a shape.');
  const [width,depth,height]=definition.size,params={kind,width,depth,height};for(const field of definition.controls)params[field.key]=field.value;
  const mesh=await request('primitive',params);const p=partFrom(mesh,definition.name,{kind,primitiveSource:params});putOnBed(p);addPart(p,'Solid added and selected. Set its size and position in Part properties.');
});}
async function combine(operation){if(selected.length<2)throw new Error('Select at least two parts. Shift-click parts in the list or viewport.');const parts=selected.map(id=>project.parts.find(p=>p.id===id));await geometry('Calculating solid operation…',async()=>{const mesh=await request('combine',{parts,operation});const p=partFrom(mesh,operation==='subtract'?`${parts[0].name} · cut`:operation==='union'?'Joined solid':'Intersection',{color:parts[0].color,sculpted:parts.some(p=>p.sculpted)});commit(()=>{project.parts=project.parts.filter(p=>!selected.includes(p.id));project.parts.push(p);selected=[p.id];},'Solid operation complete. Undo restores the original parts.');});}
let editingTextId=null, textPreviewTimer, textPreviewVersion=0;
const letteringFields={text:'letteringText',font:'letteringFont',height:'letteringHeight',depth:'letteringDepth',spacing:'letteringSpacing',align:'letteringAlign',plane:'letteringPlane'};
for(const font of FONTS){const option=document.createElement('option');option.value=font.id;option.textContent=font.label;$('letteringFont').append(option);}
$('letteringFont').value='sans-bold';
function readLettering(){return textConfig(Object.fromEntries(Object.entries(letteringFields).map(([key,id])=>[key,['height','depth','spacing'].includes(key)?Number($(id).value):$(id).value])));}
async function previewLettering(version){
  if(version!==textPreviewVersion||!$('letteringDialog').open)return;
  try{
    const config=readLettering(), result=await request('textPreview',config);
    if(version!==textPreviewVersion||!$('letteringDialog').open)return;
    const svg=$('letteringPreview');svg.replaceChildren();
    const padding=Math.max(result.height*.12,1);
    svg.setAttribute('viewBox',`${-result.width/2-padding} ${-result.height/2-padding} ${result.width+padding*2} ${result.height+padding*2}`);
    for(const d of result.paths){const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);path.setAttribute('fill-rule','nonzero');svg.append(path);}
    $('letteringMeasure').textContent=`Outline: ${result.width.toFixed(1)} × ${result.height.toFixed(1)} mm · ${config.depth} mm thick`;
    $('letteringOrigin').textContent=`Local outline font adapted from ${FONT_BY_ID[config.font].sourceName}. SIL Open Font License; notices included with the app.`;
    $('letteringError').textContent='';$('applyLettering').disabled=false;
  }catch(e){if(version!==textPreviewVersion)return;$('letteringPreview').replaceChildren();$('letteringMeasure').textContent='Adjust the lettering to preview it.';$('letteringError').textContent=e.message;$('applyLettering').disabled=true;}
}
function scheduleTextPreview(){clearTimeout(textPreviewTimer);const version=++textPreviewVersion;$('applyLettering').disabled=true;$('letteringMeasure').textContent='Updating outline preview…';textPreviewTimer=setTimeout(()=>previewLettering(version),180);}
function openLettering(p=null){
  editingTextId=p?.textSource?p.id:null;
  if(editingTextId){const config=textConfig(p.textSource);for(const [key,id]of Object.entries(letteringFields))$(id).value=config[key];}
  $('letteringHeading').textContent=editingTextId?'Edit lettering':'Lettering & fonts';
  $('applyLettering').textContent=editingTextId?'Update lettering':'Add 3D lettering';
  $('letteringEditNote').textContent=editingTextId?'Updates this text part. Its position, rotation, scale and color stay in place.':'Added beside existing work. Letters need to overlap a base to print as one connected piece.';
  $('letteringError').textContent='';$('letteringDialog').showModal();scheduleTextPreview();
}
on('openLettering','click',()=>openLettering());on('editLettering','click',()=>openLettering(part()));
for(const id of Object.values(letteringFields))on(id,'input',scheduleTextPreview);
$('letteringDialog').addEventListener('close',()=>{clearTimeout(textPreviewTimer);textPreviewVersion++;});
on('applyLettering','click',async()=>{
  $('letteringError').textContent='';
  await geometry('Building solid lettering…',async()=>{
    try{
      const result=await request('text',readLettering());const name=`Text · ${result.source.text.replace(/\n/g,' ').slice(0,55)}`;
      if(editingTextId){
        const p=project.parts.find(p=>p.id===editingTextId);if(!p?.textSource)throw new Error('Select an editable text part first.');
        commit(()=>{p.mesh=result.mesh;p.textSource=result.source;p.name=name;p.sculpted=false;},'Lettering updated. Undo restores the previous text.');fit();
      }else{
        const p=partFrom(result.mesh,name,{kind:'text',textSource:result.source});putOnBed(p);
        const hadParts=project.parts.length>0;
        if(hadParts)p.transform.position[0]=Math.max(...project.parts.map(p=>bounds(worldMesh(p)).max[0]))+10-bounds(p.mesh).min[0];
        addPart(p,'Solid lettering added. Move it into a base and Join, or select the base first and Cut.');
        if(!hadParts)setView(result.source.plane==='XY'?'top':result.source.plane==='XZ'?'front':'right');
      }
      $('letteringDialog').close();
    }catch(e){$('letteringError').textContent=e.message;throw e;}
  });
});
let selectedTemplate=TEMPLATES[0].id;
function chooseTemplate(id){
  selectedTemplate=id;const definition=TEMPLATE_BY_ID[id];
  $('templateName').textContent=definition.name;$('templateDescription').textContent=definition.description;
  $('templateParts').textContent=`${definition.partCount} editable ${definition.partCount===1?'part':'parts'}`;
  $('templateSize').value=definition.defaultSize;$('templateSizeLabel').textContent=`${definition.sizeLabel} · mm`;
  $('templateUsage').textContent=definition.usage||'';$('templateUsage').hidden=!definition.usage;
  $('templateNote').textContent=definition.note;$('templateError').textContent='';
  document.querySelectorAll('[data-template]').forEach(button=>{const active=button.dataset.template===id;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
}
function renderTemplates(){
  const query=$('templateSearch').value.trim().toLowerCase(),category=$('templateCategory').value;
  const matches=TEMPLATES.filter(t=>(category==='all'||t.category===category)&&`${t.name} ${t.description} ${t.category}`.toLowerCase().includes(query));
  $('templateGallery').replaceChildren();
  for(const definition of matches){
    const card=document.createElement('button');card.className='template-card';card.dataset.template=definition.id;card.setAttribute('aria-label',`Choose ${definition.name}`);
    const preview=document.createElement('img');preview.src=`assets/templates/${definition.id}.svg`;preview.alt='';preview.width=200;preview.height=160;preview.loading='lazy';
    const name=document.createElement('span');name.textContent=definition.name;const count=document.createElement('small');count.textContent=`${definition.category} · ${definition.partCount} ${definition.partCount===1?'part':'parts'}`;
    card.append(preview,name,count);card.onclick=()=>{if(!busy)chooseTemplate(definition.id);};$('templateGallery').append(card);
  }
  if(!matches.length){const text=document.createElement('p');text.className='hint';text.textContent='No templates match. Try another name or category.';$('templateGallery').append(text);}
  if(matches.length&&!matches.some(t=>t.id===selectedTemplate))selectedTemplate=matches[0].id;
  chooseTemplate(selectedTemplate);$('addTemplate').disabled=!matches.length;
}
for(const category of new Set(TEMPLATES.map(t=>t.category))){const option=document.createElement('option');option.value=category;option.textContent=category;$('templateCategory').append(option);}
$('templateCount').textContent=`${TEMPLATES.length} editable starters`;
async function personalTemplateList(){
  db||=await openDB();return await new Promise((resolve,reject)=>{const req=db.transaction('projects').objectStore('projects').get('personalTemplates');req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);});
}
async function savePersonalList(list){db||=await openDB();await new Promise((resolve,reject)=>{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(list,'personalTemplates');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
async function renderPersonalTemplates(){
  const list=await personalTemplateList(),area=$('personalTemplates');area.replaceChildren();
  for(const item of list){const row=document.createElement('div'),add=document.createElement('button'),remove=document.createElement('button');add.type=remove.type='button';add.textContent=`Add ${item.name}`;remove.textContent='Delete';remove.setAttribute('aria-label',`Delete ${item.name}`);
    add.onclick=()=>{try{const copies=clone(item.parts);for(const p of copies)p.id=crypto.randomUUID();commit(()=>{project.parts.push(...copies);selected=copies.map(p=>p.id);},'Saved template added. Undo removes it.');$('templateDialog').close();setMode('build');fit();}catch(error){status(error.message,true);}};
    remove.onclick=async()=>{if(!confirm(`Delete saved template “${item.name}”?`))return;await savePersonalList((await personalTemplateList()).filter(x=>x.id!==item.id));await renderPersonalTemplates();};row.append(add,remove);area.append(row);}
}
function openTemplates(){renderTemplates();renderPersonalTemplates().catch(e=>status(e.message,true));$('templateDialog').showModal();}
on('savePersonalTemplate','click',async()=>{const parts=project.parts.filter(p=>selected.includes(p.id));if(!parts.length)throw new Error('Select one or more parts first.');const name=prompt('Name your template:');if(!name?.trim())return;const list=await personalTemplateList();list.push({id:crypto.randomUUID(),name:name.trim().slice(0,60),parts:clone(parts)});await savePersonalList(list);await renderPersonalTemplates();status('Template saved in this browser.');});
async function insertTemplate(id,size,joined){
  const definition=TEMPLATE_BY_ID[id],count=joined?1:definition.partCount;
  if(project.parts.length+count>LIMITS.parts)throw new Error(`This template needs ${count} available part slots. Join some parts, start a new project, or enable Fuse overlapping parts.`);
  return await geometry('Building '+definition.name+'…',async()=>{
    const result=await request('template',{id,size,joined});const added=placeTemplate(project.parts,result.parts);
    commit(()=>{const wasEmpty=!project.parts.length;project.parts.push(...added);selected=added.map(p=>p.id);if(wasEmpty&&project.title==='Untitled model')project.title=result.name;},`${result.name} added. Select a named part to edit it, or join the selected pieces.`);
    $('templateDialog').close();setMode('build');setView('iso');fit();return true;
  });
}
on('browseTemplates','click',openTemplates);on('emptyTemplates','click',openTemplates);
on('templateSearch','input',renderTemplates);on('templateCategory','change',renderTemplates);
on('addTemplate','click',async()=>{
  $('templateError').textContent='';
  try{requireNumber(Number($('templateSize').value),1,300,'Template size');await insertTemplate(selectedTemplate,Number($('templateSize').value),$('templateFuse').checked);if($('templateDialog').open)$('templateError').textContent=$('status').textContent;}
  catch(error){$('templateError').textContent=error.message;}
});
$('templateDialog').addEventListener('cancel',event=>{if(busy)event.preventDefault();});

const aeroFields={aeroLength:'length',aeroBeam:'beam',aeroDepth:'hullDepth',aeroWall:'wall',aeroClearance:'clearance',aeroMotorDiameter:'motorDiameter',aeroMotorLength:'motorLength',aeroShaftTube:'shaftTubeDiameter',aeroShaftAngle:'shaftAngle',aeroRudderPost:'rudderPostDiameter'};
on('openAeroMini','click',()=>{
  const params=aeroConfig(project.aeroMiniSource?.parameters??AERO_DEFAULTS);
  for(const [id,key]of Object.entries(aeroFields))$(id).value=params[key];
  $('aeroHardware').checked=params.showHardware;$('aeroError').textContent='';
  $('buildAeroMini').textContent=project.aeroMiniSource?'Rebuild Aero Mini':'Build Aero Mini';
  $('aeroRebuildNote').textContent=project.aeroMiniSource?'Rebuilding replaces manual edits to this boat’s generated parts. Undo restores the previous version. Other project parts are kept.':'The boat is added beside any existing parts. Save the project to keep its dimensions and editable geometry.';
  $('aeroDialog').showModal();
});
on('buildAeroMini','click',async()=>{
  $('aeroError').textContent='';
  try{
    const params=aeroConfig({...Object.fromEntries(Object.entries(aeroFields).map(([id,key])=>[key,Number($(id).value)])),showHardware:$('aeroHardware').checked});
    await geometry('Building Aero Mini components…',async()=>{
      const result=await request('aeroMini',params),source=project.aeroMiniSource;
      const oldIds=new Set(source?.partIds??[]),otherParts=project.parts.filter(p=>!oldIds.has(p.id));
      if(otherParts.length+result.parts.length>LIMITS.parts)throw new Error('Aero Mini needs more available part slots. Save this project and start a new one.');
      let added;
      if(source?.placement?.length===3&&source.placement.every(Number.isFinite)){
        added=result.parts;for(const p of added)p.transform.position=[...source.placement];
      }else added=placeTemplate(otherParts,result.parts);
      commit(()=>{
        const wasEmpty=!project.parts.length;project.parts=[...otherParts,...added];
        project.aeroMiniSource={version:1,recipeRevision:result.recipeRevision,parameters:result.parameters,partIds:added.map(p=>p.id),placement:[...added[0].transform.position]};
        selected=[added[0].id];if(wasEmpty&&project.title==='Untitled model')project.title='Aero Mini · 14-inch prototype';
      },'Aero Mini built. Save the project to retain its parameters. Export each printable component separately.');
      $('aeroDialog').close();setMode('build');setView('iso');fit();
    });
    if($('aeroDialog').open)$('aeroError').textContent=$('status').textContent;
  }catch(error){$('aeroError').textContent=error.message;}
});
$('aeroDialog').addEventListener('cancel',event=>{if(busy)event.preventDefault();});
async function figure(){if(await insertTemplate('figure',146.5,true))setMode('sculpt');}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(!busy)setMode(b.dataset.mode);});
document.querySelectorAll('[data-transform]').forEach(b=>b.onclick=()=>{if(busy)return;transformMode=b.dataset.transform;if(mode!=='build')setMode('build');document.querySelectorAll('[data-transform]').forEach(el=>el.classList.toggle('active',el===b));syncSelection();});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{if(!busy)setView(b.dataset.view);});
document.querySelectorAll('[data-brush]').forEach(b=>b.onclick=()=>{brush=b.dataset.brush;fillPlane=null;clearCopy();document.querySelectorAll('[data-brush]').forEach(el=>el.classList.toggle('active',el===b));});
on('applyCopy','click',async()=>{if(!copySelection?.destination)throw new Error('Choose a source and destination first.');const choice=copySelection,original=project.parts.find(p=>p.id===choice.sourceId);if(!original)throw new Error('Source part is no longer available.');await geometry('Copying shape…',async()=>{let p;if(choice.mode==='clone'){p=clone(original);p.id=crypto.randomUUID();p.name=(original.name+' clone').slice(0,100);p.transform.position=p.transform.position.map((n,i)=>n+choice.destination[i]-choice.source[i]);}else{const d=choice.radius*2,sphere=await request('primitive',{kind:'sphere',width:d,depth:d,height:d}),cut=partFrom(sphere,'Capture');cut.transform.position=choice.source;const mesh=await request('combine',{parts:[original,cut],operation:'intersect'});if(!meshStats(mesh).closed)throw new Error('The captured chunk is not a closed solid.');p=partFrom(mesh,'Copied chunk',{color:original.color,sculpted:true});p.transform.position=choice.destination.map((n,i)=>n-choice.source[i]);}commit(()=>{project.parts.push(p);selected=[p.id];},'Copy added as a separate part. Undo removes it.');clearCopy();});});
on('solidKind','change',async()=>{const kind=$('solidKind').value;if(!kind)return;try{await addSolid(kind);}finally{$('solidKind').value='';}});
on('emptyBox','click',()=>addSolid('box'));on('emptySketch','click',()=>{setMode('sketch');$('referenceFile').click();});on('addSculptSphere','click',()=>addSolid('sphere'));on('figureStarter','click',figure);
on('joinParts','click',()=>combine('union'));on('cutParts','click',()=>combine('subtract'));on('intersectParts','click',()=>combine('intersect'));
on('blendParts','click',async()=>{if(selected.length<2)throw new Error('Select at least two overlapping parts first.');const ids=[...selected],parts=ids.map(id=>project.parts.find(p=>p.id===id));await geometry('Blending selected parts…',async()=>{const mesh=await request('blend',{parts,softness:Number($('brushStrength').value)}),p=partFrom(mesh,'Blended sculpt',{color:parts[0].color,sculpted:true});commit(()=>{project.parts=project.parts.filter(p=>!ids.includes(p.id));project.parts.push(p);selected=[p.id];},'Parts blended. Undo restores the originals.');});});
on('fitView','click',fit);on('wireframe','click',()=>{wire=!wire;$('wireframe').classList.toggle('active',wire);for(const obj of models.children)obj.material.wireframe=wire;});
on('brushRadius','input',()=>{$('radiusReadout').textContent=$('brushRadius').value+' mm';});on('brushStrength','input',()=>{$('strengthReadout').textContent=Math.round(Number($('brushStrength').value)*100)+'%';});
on('refineMesh','click',async()=>{const p=part();if(!p)throw new Error('Select a part to subdivide.');await geometry('Subdividing the surface…',async()=>{const mesh=await request('refine',{part:p,spacing:Number($('meshSpacing').value)});commit(()=>{p.mesh=mesh;p.transform=identity();delete p.textSource;},'Mesh subdivided. Smaller brushes can now shape more detail.');});});
on('applyTransform','click',()=>{const p=part();if(!p)return;const current=bounds(p.mesh).size;const t={position:[],rotation:[],scale:[]};for(let i=0;i<3;i++){const a='XYZ'[i];t.position.push(Number($('pos'+a).value));t.rotation.push(Number($('rot'+a).value));t.scale.push(requireNumber(Number($('size'+a).value),.1,1000,'Size')/current[i]);}commit(()=>{p.transform=t;worldMesh(p);},'Exact dimensions and position applied.');});
on('applyPrimitiveOptions','click',async()=>{const p=part();if(!p?.primitiveSource)throw new Error('Select an unsculpted shape first.');const params={...p.primitiveSource};for(const input of $('primitiveParameters').querySelectorAll('input'))params[input.dataset.shapeParameter]=Number(input.value);await geometry('Updating shape options…',async()=>{const mesh=await request('primitive',params);commit(()=>{p.mesh=mesh;p.primitiveSource=params;},'Shape options updated. Undo restores the previous shape.');});});
on('partName','change',()=>{const p=part();if(p)commit(()=>p.name=$('partName').value.trim()||'Untitled part','Part renamed.');});
on('partColor','change',()=>{const p=part();if(p)commit(()=>p.color=$('partColor').value,'Part color updated.');});
on('placeOnBed','click',()=>{if(part())commit(()=>putOnBed(part()),'Part placed on Z = 0.');});
on('duplicatePart','click',()=>{if(!part())return;const p=clone(part());p.id=crypto.randomUUID();p.name=(p.name+' copy').slice(0,100);p.transform.position[0]+=10;addPart(p,'Part duplicated.');});
function deleteSelected(){if(!selected.length)return;commit(()=>{project.parts=project.parts.filter(p=>!selected.includes(p.id));selected=[];},'Selected parts deleted. Undo can restore them.');}
on('deleteParts','click',deleteSelected);
function undo(){const previous=history.undo(project);if(!previous)return;project=previous;selectedPoint=-1;calibration=null;drawAnchor=null;changed('Undid the last edit.');}
function redo(){const next=history.redo(project);if(!next)return;project=next;selectedPoint=-1;changed('Redid the edit.');}
on('undo','click',undo);on('redo','click',redo);
on('closeSketch','click',()=>{if(project.sketch.points.length<3)throw new Error('Add at least three points first.');commit(()=>project.sketch.closed=true,'Outline closed. Set depth and extrude.');});
on('clearSketch','click',()=>{commit(()=>{project.sketch.points=[];project.sketch.closed=false;selectedPoint=-1;drawAnchor=null;},'Sketch cleared.');});
on('drawTool','change',()=>{drawAnchor=null;selectedPoint=-1;renderSketch();});
on('sketchPlane','change',()=>{const value=$('sketchPlane').value;commit(()=>{project.sketch.plane=value;if(project.reference)project.reference.plane=value;},'Drawing plane changed.');setView(value==='XY'?'top':value==='XZ'?'front':'right');fit();});
on('applyPoint','click',()=>{if(selectedPoint<0)return;const uv=[Number($('pointU').value),Number($('pointV').value)];commit(()=>project.sketch.points[selectedPoint]=uv,'Point coordinates applied.');});
on('deletePoint','click',()=>{if(selectedPoint<0)return;commit(()=>{project.sketch.points.splice(selectedPoint,1);selectedPoint=-1;if(project.sketch.points.length<3)project.sketch.closed=false;},'Point removed.');});
on('extrudeDepth','change',()=>{const value=Number($('extrudeDepth').value);commit(()=>project.sketch.depth=value,'Extrusion depth updated.');});
on('extrudeSketch','click',async()=>{if(!project.sketch.closed)throw new Error('Close the outline before extruding.');await geometry('Extruding the closed outline…',async()=>{const mesh=await request('extrude',{points:project.sketch.points,depth:Number($('extrudeDepth').value),plane:project.sketch.plane});const p=partFrom(mesh,'Sketch extrusion',{color:'#9fbce5'});addPart(p,'Sketch extruded into a solid. The editable outline remains in Sketch.');setMode('build');setView('iso');fit();});});
on('uploadReference','click',()=>$('referenceFile').click());
async function importReference(file){
  if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw new Error('Choose a PNG, JPEG or WebP image smaller than 12 MB.');
  const image=await createImageBitmap(file);const scale=Math.min(1,2048/Math.max(image.width,image.height));const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
  const data=canvas.toDataURL('image/png');const plane=project.sketch.plane;commit(()=>{project.reference={data,width:100,aspect:canvas.width/canvas.height,opacity:.45,plane,center:[0,plane==='XY'?0:50/(canvas.width/canvas.height)],locked:true,name:file.name};},'Reference added. Set its scale from a known measurement before tracing.');setMode('sketch');$('referenceDetails').open=true;fit();
}
on('referenceFile','change',async()=>{const file=$('referenceFile').files[0];$('referenceFile').value='';await importReference(file);});
on('practiceReference','click',async()=>{const response=await fetch(new URL('../examples/sketch-reference.png',import.meta.url));if(!response.ok)throw new Error('Practice sketch could not be loaded.');await importReference(new File([await response.blob()],'Practice sketch.png',{type:'image/png'}));status('Practice reference loaded. Its outer rectangle represents 60 × 36 mm. Calibrate across its width to 60 mm, then trace it.');});
on('referenceWidth','change',()=>{if(!project.reference)throw new Error('Upload a reference first.');const value=Number($('referenceWidth').value);commit(()=>project.reference.width=value,'Reference width updated.');});
on('referenceOpacity','change',()=>{if(project.reference){const value=Number($('referenceOpacity').value);commit(()=>project.reference.opacity=value,'Reference opacity updated.');}});
on('referenceLocked','change',()=>{if(project.reference){const value=$('referenceLocked').checked;commit(()=>project.reference.locked=value,value?'Reference locked.':'Reference offsets unlocked.');}});
for(const [id,i]of[['referenceU',0],['referenceV',1]])on(id,'change',()=>{const r=project.reference;if(r&&!r.locked){const value=Number($(id).value);commit(()=>r.center[i]=value,'Reference moved.');}});
on('removeReference','click',()=>{if(project.reference)commit(()=>project.reference=null,'Reference removed.');});
on('calibrateReference','click',()=>{if(!project.reference)throw new Error('Upload a reference image first.');calibration=[];status('Pick the first end of a known measurement on the reference.');});

function filename(ext){return(project.title||'model').replace(/[^a-z0-9_-]/gi,'-').slice(0,80)+ext;}
// On iPhone/iPad, hand files to the share sheet (Save to Files, AirDrop, slicer apps).
// Elsewhere, or if sharing is unavailable, fall back to a normal download.
function download(data,name,type){
  if(isTouch()&&navigator.canShare){
    try{const file=new File([data],name,{type:type||'application/octet-stream'});
      if(navigator.canShare({files:[file]})){navigator.share({files:[file],title:name}).then(()=>status(`${name} shared.`)).catch(error=>{if(error?.name!=='AbortError')saveFile(data,name,type);});return;}
    }catch{}
  }
  saveFile(data,name,type);
}
function saveFile(data,name,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
const ringDesigner=createRingDesigner({request,download,apply(result,name,editing){
  const old=project.ringSources?.find(s=>s.id===editing),oldIds=new Set(old?.partIds||[]),other=project.parts.filter(p=>!oldIds.has(p.id));
  if(other.length+result.parts.length>LIMITS.parts)throw new Error('This ring needs more available part slots. Save the project and open a new workspace.');
  const id=old?.id||crypto.randomUUID();
  const added=old?clone(result.parts):placeTemplate(other,result.parts);
  if(old)for(const p of added)p.transform.position=[...old.placement];
  for(const p of added)p.ringId=id;
  commit(()=>{const empty=!project.parts.length;project.parts=[...other,...added];project.ringSources=[...(project.ringSources||[]).filter(s=>s.id!==id),{id,name,version:1,parameters:result.parameters,partIds:added.map(p=>p.id),placement:[...added[0].transform.position]}];selected=[added[0].id];if(empty)project.title=name;},'Ring added with editable dimensions and separate color geometry. Save .bc3d to keep the recipe.');setMode('build');setView('iso');fit();
}});
on('openClassRing','click',()=>{const source=project.ringSources?.find(s=>s.id===part()?.ringId&&s.partIds.includes(part()?.id));ringDesigner.open(source);});
async function confirmReplace(title){if(!dirty&&!project.parts.length&&!project.reference&&!project.sketch.points.length)return true;return new Promise(resolve=>{$('confirmTitle').textContent=title;$('confirmDialog').showModal();const end=v=>{$('confirmDialog').close();$('acceptConfirm').onclick=null;$('cancelConfirm').onclick=null;$('confirmDialog').oncancel=null;resolve(v);};$('acceptConfirm').onclick=()=>end(true);$('cancelConfirm').onclick=()=>end(false);$('confirmDialog').oncancel=e=>{e.preventDefault();end(false);};});}
on('projectTitle','change',()=>{const title=$('projectTitle').value.trim()||'Untitled model';commit(()=>project.title=title,'Project renamed.');});
on('saveProject','click',()=>{validateProject(project);download(JSON.stringify(project),filename('.bc3d'),'application/json');dirty=false;$('saveState').textContent='Project download requested';status('Project download started. Keep the .bc3d file to reopen meshes and reference images.');});
on('newProject','click',async()=>{if(!await confirmReplace('Start a new project?'))return;await keepCurrentDraft();
  history.push(project);project=blank();draftId=undefined;selected=[];selectedPoint=-1;setMode('build');
  dirty=false;pendingSTL=null;$('downloadSTL').disabled=true;$('printResults').replaceChildren();
  $('saveState').textContent='Local workspace';status('New project. Undo restores the previous model.');fit();});
on('openProject','click',()=>$('projectFile').click());
on('importProjectFile','click',()=>{$('draftsDialog').close();$('projectFile').click();});
on('exportProjectFile','click',()=>{$('draftsDialog').close();$('saveProject').click();});
on('projectFile','change',async()=>{const file=$('projectFile').files[0];$('projectFile').value='';if(!file)return;if(file.size>35*1024*1024)throw new Error('Project exceeds the 35 MB loading limit.');const loaded=validateProject(JSON.parse(await file.text()));if(!await confirmReplace('Replace the current project?'))return;await keepCurrentDraft();history.push(project);project=loaded;draftId=undefined;selected=project.parts[0]?[project.parts[0].id]:[];selectedPoint=-1;changed('Project opened with editable geometry and reference.');fit();});
async function persistDraft() {
  clearTimeout(autosaveTimer);
  autosaveTimer = undefined;
  if (!draftId) return;
  const id = draftId;
  try {
    if (!db) throw new Error('Local storage unavailable.');
    await saveDraft(db, id, project);
    if (draftId === id) $('saveState').textContent = 'Saved on this device';
  } catch {
    $('saveState').textContent = 'Could not save on this device · Save a file';
    throw new Error('This browser could not save the local draft. Save a project file before leaving.');
  }
}

function scheduleSave() {
  clearTimeout(autosaveTimer);
  draftId ||= crypto.randomUUID();
  $('saveState').textContent = 'Saving…';
  autosaveTimer = setTimeout(() => persistDraft().catch(() => {}), 600);
}

async function keepCurrentDraft() {
  if (!dirty && !autosaveTimer) return;
  try {
    await persistDraft();
  } catch {
    if (!window.confirm('The local draft could not be saved. Continue without saving these changes?')) {
      throw new Error('Save a project file to keep your changes.');
    }
  }
}

on('localDrafts', 'click', async () => {
  const list = $('draftsList');
  list.replaceChildren();
  for (const draft of db ? await listDrafts(db) : []) {
    const row = document.createElement('div');
    row.className = 'draft-row';
    const button = document.createElement('button');
    button.className = 'draft-open';
    button.textContent = draft.updated
      ? `${draft.title}${draft.id === draftId ? ' (open now)' : ''} · ${new Date(draft.updated).toLocaleString()}`
      : draft.title;
    const remove = document.createElement('button');
    remove.className = 'draft-delete danger';
    remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete ${draft.title}`);
    remove.onclick = async () => {
      if (!window.confirm(`Delete “${draft.title}” from this device? This cannot be undone.`)) return;
      try { await deleteDraft(db, draft.id); if (draft.id === draftId) draftId = undefined; row.remove(); status('Project deleted from this device.'); }
      catch (error) { status(error.message, true); }
      if (!list.querySelector('.draft-row')) list.textContent = 'No saved projects on this device yet.';
    };
    button.onclick = async () => {
      $('draftsDialog').close();
      try {
        if (!await confirmReplace('Open this project?')) return;
        await keepCurrentDraft();
        const loaded = validateProject(await loadDraft(db, draft.id));
        history.push(project);
        project = loaded;
        draftId = draft.id;
        selected = project.parts[0] ? [project.parts[0].id] : [];
        selectedPoint = -1;
        dirty = false;
        pendingSTL = null;
        $('downloadSTL').disabled = true;
        $('printResults').replaceChildren();
        $('saveState').textContent = 'Saved on this device';
        closeSheets();
        setMode('build');
        fit();
        status('Project opened. Changes save on this device automatically.');
      } catch (error) {
        status(error.message, true);
      }
    };
    row.append(button, remove);
    list.append(row);
  }
  if (!list.children.length) list.innerHTML = '<p class="draft-empty">No saved projects on this device yet. Start building and your work saves here automatically.</p>';
  $('draftsDialog').showModal();
});

document.querySelector('.topbar .brand').addEventListener('click', async event => {
  if ((!dirty && !autosaveTimer) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (busy) return;
  const home = event.currentTarget.href;
  showBusy(true, 'Saving…');
  try {
    await persistDraft();
    dirty = false;
    location.assign(home);
  } catch (error) {
    status(error.message, true);
  } finally {
    showBusy(false);
  }
});

on('checkPrint','click',()=>{
  const chooser=$('printPart');chooser.replaceChildren();
  const printable=project.parts.filter(p=>p.fabrication!=='reference'),boat=project.parts.some(p=>p.aeroMiniRole||p.ringRole);
  if(!boat){const option=document.createElement('option');option.value='';option.textContent='All parts · fuse overlapping solids';chooser.append(option);}
  for(const part of printable){const option=document.createElement('option');option.value=part.id;option.textContent=part.name;chooser.append(option);}
  if(selected.length===1&&printable.some(p=>p.id===selected[0]))chooser.value=selected[0];
  $('printDialog').showModal();$('printResults').textContent='Run checks to see geometry, dimensions and export warnings.';$('downloadSTL').disabled=true;pendingSTL=null;
});
for(const id of ['bedX','bedY','bedZ','printPart'])on(id,'input',()=>{pendingSTL=null;$('downloadSTL').disabled=true;$('printResults').textContent='Export settings changed. Run checks again.';});
on('runPrintCheck','click',async()=>{await geometry('Checking and fusing export geometry…',async()=>{
  $('printResults').textContent='Checking…';try{const parts=$('printPart').value?project.parts.filter(p=>p.id===$('printPart').value):project.parts;const result=await request('print',{parts,bed:['bedX','bedY','bedZ'].map(id=>Number($(id).value))});pendingSTL=result.stl;
    const container=$('printResults');container.replaceChildren();const good=document.createElement('p');good.className='check-good';good.textContent=`Closed mesh · ${result.stats.triangles.toLocaleString()} triangles · ${result.stats.components} shell${result.stats.components===1?'':'s'}`;container.append(good);
    const dimensions=document.createElement('p');dimensions.textContent=`Size: ${result.stats.size.map(v=>v.toFixed(2)).join(' × ')} mm. Volume: ${(result.stats.volume/1000).toFixed(2)} cm³. ${result.fits?'Fits entered volume.':'Exceeds entered volume.'}`;container.append(dimensions);
    const list=document.createElement('ul');list.className='check-warning';for(const warning of result.warnings){const li=document.createElement('li');li.textContent=warning;list.append(li);}container.append(list);$('downloadSTL').disabled=false;status('Geometry checks complete. Read the export report before slicing.');
  }catch(e){$('printResults').textContent=e.message;throw e;}
});});
on('downloadSTL','click',()=>{if(!pendingSTL)throw new Error('Run geometry checks before export.');const p=project.parts.find(p=>p.id===$('printPart').value);download(pendingSTL,p?p.name.replace(/[^a-z0-9_-]/gi,'-')+'.stl':filename('.stl'),'model/stl');status('STL download started in millimeters with its lowest point at Z = 0. Open and inspect it in Bambu Studio.');});
document.addEventListener('keydown',event=>{
  if(busy||event.target.matches('input,select,textarea')||document.querySelector('dialog[open]'))return;
  const key=event.key.toLowerCase();if((event.ctrlKey||event.metaKey)&&key==='z'){event.preventDefault();event.shiftKey?redo():undo();}
  else if((event.ctrlKey||event.metaKey)&&key==='y'){event.preventDefault();redo();}
  else if(key==='delete'){event.preventDefault();deleteSelected();}
  else if(key==='f')fit();else if(['q','w','e','r'].includes(key)){const tool={q:'select',w:'translate',e:'rotate',r:'scale'}[key];document.querySelector(`[data-transform="${tool}"]`).click();}
  else if(key==='escape'){calibration=null;drawAnchor=null;status('Current drawing action cancelled.');}
});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
const resize=new ResizeObserver(()=>{const {width,height}=viewport.getBoundingClientRect();if(width&&height){camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height);}});resize.observe(viewport);
renderer.setAnimationLoop(()=>{orbit.update();renderer.render(scene,camera);});
resetWorker();showBusy(true,'Starting local geometry engine…');
try{
  await request('ready');
  try {
    db = await openDrafts();
  } catch {
    $('saveState').textContent = 'Local drafts unavailable · Save project file';
  }
  setMode(mode);
  sync();fit();status('Ready. Create a solid, upload a sketch reference, or start a sculpt.');
}catch(e){status(e.message,true);}finally{showBusy(false);}
