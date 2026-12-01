import { BoxGeometry, Mesh, MeshBasicMaterial, Raycaster } from 'three';
import { TransformControls } from '../vendor/three/controls/TransformControls.js';

// The center handle is intentionally a move handle in every transform mode.
// Scaling and rotation remain available on their respective outer handles.
export class BlueprintTransformControls extends TransformControls {
  constructor(camera, element) {
    super(camera, element);
    this.centerRay = new Raycaster();
    const visible = new Mesh(new BoxGeometry(.1, .1, .1), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthTest: false, depthWrite: false, toneMapped: false }));
    const picker = new Mesh(new BoxGeometry(.2, .2, .2), new MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    visible.name = picker.name = 'XYZ';
    this._gizmo.gizmo.rotate.add(visible);
    this._gizmo.picker.rotate.add(picker);
  }

  pointerHover(pointer) {
    if (this.object && !this.dragging && pointer && (this.mode === 'scale' || this.mode === 'rotate')) {
      const center = this._gizmo.picker[this.mode].children.find(child => child.name === 'XYZ');
      this.centerRay.setFromCamera(pointer, this.camera);
      if (center && this.centerRay.intersectObject(center, false).length) {
        this.axis = 'XYZ';
        return;
      }
    }
    super.pointerHover(pointer);
  }

  pointerDown(pointer) {
    if (this.object && this.axis === 'XYZ' && (this.mode === 'scale' || this.mode === 'rotate')) this._root.updateMatrixWorld(true);
    super.pointerDown(pointer);
  }

  pointerMove(pointer) {
    if (this.dragging && this.axis === 'XYZ' && (this.mode === 'scale' || this.mode === 'rotate')) {
      const previous = this.mode;
      try {
        this.setMode('translate');
        super.pointerMove(pointer);
      } finally {
        this.setMode(previous);
      }
      return;
    }
    super.pointerMove(pointer);
  }
}
