import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  DynamicDrawUsage,
  Matrix3,
  Mesh,
  ShaderMaterial,
  Vector3,
  Vector4,
} from "three";
import { buildFaces, type Face } from "@/lib/diamond";
import { diamondFragment, diamondVertex, MAX_PLANES } from "./shaders/diamond";

const MAX_VERTS = 2400;

export type StonePlane = { n: Vector3; d: number; polish: number };

/** A mutable faceted stone: feed it planes, it rebuilds mesh + optics. */
export class Stone {
  readonly geometry = new BufferGeometry();
  readonly material: ShaderMaterial;
  readonly mesh: Mesh;
  faces: Face[] = [];
  private position = new BufferAttribute(new Float32Array(MAX_VERTS * 3), 3);
  private normal = new BufferAttribute(new Float32Array(MAX_VERTS * 3), 3);
  private polish = new BufferAttribute(new Float32Array(MAX_VERTS), 1);

  constructor(bounces: number) {
    for (const a of [this.position, this.normal, this.polish]) a.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute("position", this.position);
    this.geometry.setAttribute("aNormal", this.normal);
    this.geometry.setAttribute("aPolish", this.polish);
    this.material = new ShaderMaterial({
      defines: { BOUNCES: bounces },
      vertexShader: diamondVertex,
      fragmentShader: diamondFragment,
      uniforms: {
        uPlanes: { value: Array.from({ length: MAX_PLANES }, () => new Vector4()) },
        uCount: { value: 0 },
        uToWorld: { value: new Matrix3() },
        uCamLocal: { value: new Vector3() },
        uTime: { value: 0 },
        uSpin: { value: 0 },
        uMood: { value: new Vector3(0, 1, 0) },
        uGlow: { value: 0 },
        uExposure: { value: 1 },
        uClarity: { value: 1 },
        uOpacity: { value: 1 },
      },
    });
    this.mesh = new Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
  }

  setPlanes(planes: StonePlane[]) {
    this.faces = buildFaces(planes);
    const uniforms = this.material.uniforms.uPlanes.value as Vector4[];
    let v = 0;
    let c = 0;
    for (const face of this.faces) {
      const p = planes[face.plane];
      if (c < MAX_PLANES) uniforms[c++].set(p.n.x, p.n.y, p.n.z, p.d);
      for (let i = 1; i < face.verts.length - 1 && v + 3 <= MAX_VERTS; i++) {
        for (const q of [face.verts[0], face.verts[i], face.verts[i + 1]]) {
          this.position.setXYZ(v, q.x, q.y, q.z);
          this.normal.setXYZ(v, p.n.x, p.n.y, p.n.z);
          this.polish.setX(v, p.polish);
          v++;
        }
      }
    }
    this.material.uniforms.uCount.value = c;
    this.geometry.setDrawRange(0, v);
    this.position.needsUpdate = true;
    this.normal.needsUpdate = true;
    this.polish.needsUpdate = true;
  }

  /** Call once per frame after transforms are final. */
  sync(camera: Camera) {
    this.mesh.updateWorldMatrix(true, false);
    const u = this.material.uniforms;
    (u.uCamLocal.value as Vector3).setFromMatrixPosition(camera.matrixWorld);
    this.mesh.worldToLocal(u.uCamLocal.value as Vector3);
    const m = u.uToWorld.value as Matrix3;
    m.setFromMatrix4(this.mesh.matrixWorld);
    // strip scale so env directions stay normalised
    const s = 1 / Math.max(this.mesh.matrixWorld.getMaxScaleOnAxis(), 1e-6);
    m.multiplyScalar(s);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
