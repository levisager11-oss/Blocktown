// Small pictures of buildings for the build menu, drawn from the same models as the city itself.
import * as THREE from "three";
import { PLACE_BY_KIND } from "../sim/defs";
import { blueprint } from "./blueprints";
import { Part, Surf } from "./parts";
import { paint } from "./paint";
import { assemble } from "./pools";

const SIZE = 192;

export class Thumbs {
  private cache = new Map<string, string>();
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
  private target: THREE.WebGLRenderTarget;
  private pixels = new Uint8Array(SIZE * SIZE * 4);
  private canvas = document.createElement("canvas");
  private group = new THREE.Group();

  constructor(readonly renderer: THREE.WebGLRenderer) {
    this.target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    const sun = new THREE.DirectionalLight(0xfff3dd, 2.6);
    sun.position.set(0.6, 1, 0.9);
    this.scene.add(sun, new THREE.HemisphereLight(0xdff0ff, 0x8a9a70, 1.25), this.group);
    this.canvas.width = this.canvas.height = SIZE;
  }

  /** A picture of a building (by its kind, 1 to 10 for zones) as an image address. */
  get(kind: number, level = 1): string {
    const key = kind + ":" + level;
    const have = this.cache.get(key);
    if (have) return have;
    const url = this.draw(kind, level);
    this.cache.set(key, url);
    return url;
  }

  private draw(kind: number, level: number): string {
    const def = PLACE_BY_KIND.get(kind);
    const w = def ? def.w : 14, d = def ? def.d : 16;
    const parts = blueprint(kind, level, 5, w, d);
    const g = this.group;
    g.clear();
    // The plot: a slab of lawn or paving, with a lighter edge like the base of a figure.
    const lawn = def ? def.cat === "parks" : kind === 1 || kind === 2 || kind === 8, ground = def ? (def.landmark ? 0xcdc3ad : lawn ? 0x76ab4d : 0xbab5a8) : lawn ? 0x7fae52 : 0xbdb6a8;
    const base: Part[] = [{ shape: "box", x: 0, y: -1.6, z: 0, sx: w + 1, sy: 1.5, sz: d + 1, color: 0x7a5232, surf: Surf.Planks }, { shape: "box", x: 0, y: -0.4, z: 0, sx: w, sy: 0.4, sz: d, color: ground, surf: lawn ? Surf.Grass : Surf.Paving }];
    const model = assemble([...base, ...parts], 1, 0, 0, 0, false);
    g.add(model);
    let top = 0;
    const box = new THREE.Box3(new THREE.Vector3(-w / 2, -1.6, -d / 2), new THREE.Vector3(w / 2, 0, d / 2));
    for (const p of parts) top = Math.max(top, p.y + p.sy);
    box.max.y = top;
    // Look from the front, a little from the right and from above, and fit the whole thing in.
    const dir = new THREE.Vector3(0.75, 0.82, 1.15).normalize();
    const mid = new THREE.Vector3(0, top * 0.42, 0);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const r = Math.max(sphere.radius, 8);
    const c = this.camera;
    c.position.copy(mid).addScaledVector(dir, r * 4);
    c.lookAt(mid);
    // Fit tightly: project the corners of the box.
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 0.1; c.far = r * 10;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    let lo = Infinity, hi = -Infinity, lx = Infinity, hx = -Infinity;
    const v = new THREE.Vector3();
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      v.set(x, y, z).applyMatrix4(c.matrixWorldInverse);
      lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); lx = Math.min(lx, v.x); hx = Math.max(hx, v.x);
    }
    const half = Math.max(hi - lo, hx - lx) / 2 * 1.06, cy = (hi + lo) / 2, cx = (hx + lx) / 2;
    c.left = cx - half; c.right = cx + half; c.top = cy + half; c.bottom = cy - half;
    c.updateProjectionMatrix();

    // Always by day and in summer, whatever the city looks like now.
    const keep = [paint.uNight.value, paint.uSnow.value, paint.uAutumn.value, paint.uWinter.value, paint.uSpring.value, paint.uWet.value];
    for (const u of [paint.uNight, paint.uSnow, paint.uAutumn, paint.uWinter, paint.uSpring, paint.uWet]) u.value = 0;
    const R = this.renderer, before = R.getRenderTarget(), clear = R.getClearAlpha(), shadows = R.shadowMap.enabled;
    R.shadowMap.enabled = false;
    R.setRenderTarget(this.target);
    R.setClearColor(0x000000, 0);
    R.clear();
    R.render(this.scene, c);
    [paint.uNight, paint.uSnow, paint.uAutumn, paint.uWinter, paint.uSpring, paint.uWet].forEach((u, i) => { u.value = keep[i] as number; });
    R.readRenderTargetPixels(this.target, 0, 0, SIZE, SIZE, this.pixels);
    R.setRenderTarget(before);
    R.setClearAlpha(clear);
    R.shadowMap.enabled = shadows;
    const ctx = this.canvas.getContext("2d")!;
    const img = ctx.createImageData(SIZE, SIZE);
    // The picture comes out upside down.
    for (let y = 0; y < SIZE; y++) img.data.set(this.pixels.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
    ctx.putImageData(img, 0, 0);
    g.clear();
    model.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
    return this.canvas.toDataURL("image/png");
  }
}
