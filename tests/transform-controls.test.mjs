import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, PerspectiveCamera, Object3D } from 'three';
import { BlueprintTransformControls } from '../studio/transform-controls.js';

function fixture(mode) {
  const scene = new Scene(), camera = new PerspectiveCamera(45, 1, .1, 100);
  camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  const object = new Object3D(); scene.add(object);
  const control = new BlueprintTransformControls(camera, null);
  scene.add(control.getHelper()); control.attach(object); control.setMode(mode); scene.updateMatrixWorld(true);
  return { scene, object, control };
}

for (const mode of ['translate', 'scale', 'rotate']) test(`center drag moves in ${mode} mode`, () => {
  const { scene, object, control } = fixture(mode);
  control.pointerHover({ x: 0, y: 0, button: 0 }); assert.equal(control.axis, 'XYZ');
  control.pointerDown({ x: 0, y: 0, button: 0 }); scene.updateMatrixWorld(true);
  control.pointerMove({ x: .15, y: .08, button: -1 }); control.pointerUp({ x: .15, y: .08, button: 0 });
  assert.ok(object.position.length() > .1); assert.deepEqual(object.scale.toArray(), [1, 1, 1]);
  assert.equal(control.mode, mode);
});
