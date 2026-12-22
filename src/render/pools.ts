// Draws many parts at once: all boxes in one go, all roofs in one go, and so on.
import * as THREE from "three";
import { Part, Surf } from "./parts";
import { paintMaterial, paintShadow } from "./paint";
import { Detail, Mould, cast, mouldGeometry } from "./shapes";

const linear = new Map<number, [number, number, number]>();
const tmp = new THREE.Color();
export function rgb(hex: number): [number, number, number] {
  let c = linear.get(hex);
  if (!c) { tmp.setHex(hex); c = [tmp.r, tmp.g, tmp.b]; linear.set(hex, c); }
  return c;
}
/** A number from 0 to 1 that depends only on where something stands. */
export const spot = (x: number, z: number) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

const mats = new Map<boolean, THREE.MeshLambertMaterial>();
/** The one material of the model (a simpler one for weak phones). */
export function paintOf(lite: boolean): THREE.MeshLambertMaterial {
  let m = mats.get(lite);
  if (!m) { m = paintMaterial(lite); mats.set(lite, m); }
  return m;
}
let shadow: THREE.MeshDepthMaterial | null = null;
export const shadowPaint = () => (shadow ??= paintShadow());

/** The same shape with its own list of surfaces for the copies. */
function withSurf(mould: Mould, detail: Detail, surf: THREE.InstancedBufferAttribute): THREE.BufferGeometry {
  const from = mouldGeometry(mould, detail), g = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "aFix"]) g.setAttribute(k, from.getAttribute(k));
  g.setAttribute("aSurf", surf);
  g.name = mould + detail;
  return g;
}

/** All copies of one shape in one piece of the map. */
export class Pool {
  mesh!: THREE.InstancedMesh;
  n = 0;
  /** The shape from coarse to fine, all with the same list of surfaces. */
  private levels: THREE.BufferGeometry[] = [];
  private level: number;
  constructor(readonly mould: Mould, readonly group: THREE.Object3D, readonly mat: THREE.Material, readonly detail: Detail, readonly shadows: boolean, cap = 32) { this.level = detail; this.make(cap); }
  private make(cap: number) {
    const surf = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.levels = [];
    for (let d = 0; d <= this.detail; d++) this.levels.push(withSurf(this.mould, d as Detail, surf));
    const m = new THREE.InstancedMesh(this.levels[this.level], this.mat, cap);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    m.customDepthMaterial = shadowPaint();
    m.castShadow = this.shadows;
    m.receiveShadow = true;
    m.count = 0;
    m.visible = false;
    this.group.add(m);
    this.mesh = m;
  }
  /** Far away a coarser shape is good enough. */
  setDetail(d: number) { d = Math.min(d, this.detail); if (d !== this.level) { this.level = d; this.mesh.geometry = this.levels[d]!; } }
  /** Makes room for one more and returns its number. */
  next(): number {
    const old = this.mesh, cap = old.instanceMatrix.count;
    if (this.n >= cap) {
      const surf = this.levels[0]!.getAttribute("aSurf").array as Float32Array;
      this.make(cap * 2);
      (this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      (this.mesh.instanceColor!.array as Float32Array).set(old.instanceColor!.array as Float32Array);
      (this.levels[0]!.getAttribute("aSurf").array as Float32Array).set(surf);
      this.group.remove(old);
      old.dispose();
    }
    return this.n++;
  }
  done(sphere: THREE.Sphere | null) {
    const m = this.mesh, surf = this.levels[0]!.getAttribute("aSurf") as THREE.InstancedBufferAttribute;
    m.count = this.n;
    m.visible = this.n > 0;
    for (const a of [m.instanceMatrix, m.instanceColor!, surf]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
    if (sphere) m.boundingSphere = sphere; else m.frustumCulled = false;
  }
  dispose() { this.group.remove(this.mesh); this.mesh.dispose(); for (const g of this.levels) g.dispose(); }
}

const e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

/** How one part differs from its plan: weathered, dark, cut off at a height while it is being built. */
export interface Look { seed: number; mix?: [number, number, number] | null; amount?: number; dark?: number }

/** The parts of a piece of the map (or of one moving thing), sorted by shape and by how small they are. */
export class PoolSet {
  root = new THREE.Group();
  /** Always drawn; drawn near the camera; drawn very near the camera. */
  private groups = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  private pools = new Map<string, Pool>();
  constructor(readonly mat: THREE.Material, readonly detail: Detail, readonly shadows = true) { this.root.add(...this.groups); }

  clear() { for (const p of this.pools.values()) p.n = 0; }
  dispose() { for (const p of this.pools.values()) p.dispose(); this.pools.clear(); }
  done(sphere: THREE.Sphere | null) { for (const p of this.pools.values()) p.done(sphere); }
  /** What to draw from how far away (metres from the camera to the piece). */
  view(dist: number, near: number, close: number) {
    (this.groups[1] as THREE.Group).visible = dist < near;
    (this.groups[2] as THREE.Group).visible = dist < close;
    const d = dist < 75 ? 2 : dist < near * 0.6 ? 1 : 0;
    for (const p of this.pools.values()) p.setDetail(d);
  }

  /** Adds a part that stands at (x, y, z), its plan turned by `ang` (cos and sin of it given). `sy` is its height now. */
  put(part: Part, x: number, y: number, z: number, cos: number, sin: number, ang: number, look: Look, sy = part.sy, wide = 1, tall = 1) {
    const [mould, form] = cast(part.shape), lod = part.lod ?? 0, key = mould + lod;
    let pool = this.pools.get(key);
    if (!pool) { pool = new Pool(mould, this.groups[lod] as THREE.Group, this.mat, this.detail, this.shadows && lod === 0); this.pools.set(key, pool); }
    const i = pool.next(), arr = pool.mesh.instanceMatrix.array as Float32Array, o = i * 16;
    const px = part.x * wide, pz = part.z * wide, wx = x + px * cos + pz * sin, wz = z - px * sin + pz * cos, wy = y + part.y * tall;
    const sx = part.sx * wide, sz = part.sz * wide;
    if (part.rx || part.rz) {
      e.set(part.rx ?? 0, ang + (part.ry ?? 0), part.rz ?? 0, "YXZ");
      m4.compose(v1.set(wx, wy, wz), q.setFromEuler(e), v2.set(sx, Math.max(0.01, sy), sz));
      arr.set(m4.elements, o);
    } else {
      let c = cos, s = sin;
      if (part.ry) { const cr = Math.cos(part.ry), sr = Math.sin(part.ry); c = cos * cr - sin * sr; s = sin * cr + cos * sr; }
      arr[o] = c * sx; arr[o + 1] = 0; arr[o + 2] = -s * sx; arr[o + 3] = 0;
      arr[o + 4] = 0; arr[o + 5] = Math.max(0.01, sy); arr[o + 6] = 0; arr[o + 7] = 0;
      arr[o + 8] = s * sz; arr[o + 9] = 0; arr[o + 10] = c * sz; arr[o + 11] = 0;
      arr[o + 12] = wx; arr[o + 13] = wy; arr[o + 14] = wz; arr[o + 15] = 1;
    }
    const col = pool.mesh.instanceColor!.array as Float32Array;
    let [r, g, b] = rgb(part.color);
    const mix = look.mix, a = look.amount ?? 0, dark = look.dark ?? 1;
    if (mix && a > 0) { r += (mix[0] - r) * a; g += (mix[1] - g) * a; b += (mix[2] - b) * a; }
    col[i * 3] = r * dark; col[i * 3 + 1] = g * dark; col[i * 3 + 2] = b * dark;
    const surf = pool.mesh.geometry.getAttribute("aSurf").array as Float32Array;
    // Every part has its own number (for its windows, planks, skin), mixed from the building's and where the part is.
    const own = spot(part.x + part.y * 3.1 + look.seed * 17, part.z + part.sx), state = Math.floor(look.seed);
    surf[i * 4] = (part.surf ?? (part.shape === "win" ? Surf.Flats : Surf.Paint)) + form * 64; surf[i * 4 + 1] = part.a ?? 0; surf[i * 4 + 2] = part.b ?? 0; surf[i * 4 + 3] = Math.min(0.985, own) + state;
  }
}

/** A thing made of parts, on its own: for pictures and for things that move. */
export function assemble(parts: Part[], detail: Detail, dx = 0, dy = 0, dz = 0, shadows = true, lite = false): THREE.Group {
  const set = new PoolSet(paintOf(lite), detail, shadows);
  for (const p of parts) set.put(dx || dy || dz ? { ...p, x: p.x - dx, y: p.y - dy, z: p.z - dz } : p, 0, 0, 0, 1, 0, 0, { seed: 0.37 });
  set.done(null);
  return set.root;
}
