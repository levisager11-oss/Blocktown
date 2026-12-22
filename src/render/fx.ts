// Moving things: vehicles, people on the pavements, smoke and dust, birds and boats, rain and snow.
import * as THREE from "three";
import type { City } from "../sim/city";
import { Agent, Veh } from "../sim/traffic";
import type { Terrain } from "../sim/terrain";
import { Drive, type Ends, type Pose } from "./drive";
import type { LotsMesh } from "./lotsMesh";
import { paint } from "./paint";
import { Surf } from "./parts";
import { Pool, assemble, paintOf, rgb } from "./pools";
import type { Walk } from "./roadsMesh";
import type { Detail, Mould } from "./shapes";

// Size of each kind of vehicle: length, height, width.
const SIZE: Record<string, [number, number, number]> = { car: [4.4, 1.6, 2], hatch: [3.9, 1.72, 1.96], van: [5, 2.35, 2.1], truck: [8.6, 3.1, 2.5], bus: [10.5, 3.1, 2.6], engine: [8.4, 3, 2.5], tram: [16, 3.5, 2.5] };
const SHAPE: Record<number, Mould> = { [Veh.Truck]: "truck", [Veh.Bus]: "bus", [Veh.Fire]: "engine", [Veh.Tram]: "tram" };

/** Writes one copy into a pool: standing at (x, y, z), its front (+z) turned to (sin, cos). */
function put(pool: Pool, x: number, y: number, z: number, ang: number, sx: number, sy: number, sz: number, color: number, surf: number, a: number, seed: number, pitch = 0) {
  const i = pool.next(), m = pool.mesh.instanceMatrix.array as Float32Array, o = i * 16, c = Math.cos(ang), s = Math.sin(ang);
  m[o] = c * sx; m[o + 1] = 0; m[o + 2] = -s * sx; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = sy; m[o + 6] = 0; m[o + 7] = 0;
  m[o + 8] = s * sz; m[o + 9] = 0; m[o + 10] = c * sz; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
  if (pitch) {
    // Nose up or down on a slope.
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    m[o + 4] = -s * sp * sy; m[o + 5] = cp * sy; m[o + 6] = -c * sp * sy; m[o + 8] = s * cp * sz; m[o + 9] = sp * sz; m[o + 10] = c * cp * sz;
  }
  const col = pool.mesh.instanceColor!.array as Float32Array, k = rgb(color), f = pool.mesh.geometry.getAttribute("aSurf").array as Float32Array;
  col[i * 3] = k[0]; col[i * 3 + 1] = k[1]; col[i * 3 + 2] = k[2];
  f[i * 4] = surf; f[i * 4 + 1] = a; f[i * 4 + 2] = 0; f[i * 4 + 3] = seed;
}

export class Cars {
  mesh = new THREE.Group();
  private pools = new Map<string, Pool>();
  private seeds = new WeakMap<Agent, number>();
  private beams: THREE.InstancedMesh;
  private beamMat: THREE.MeshBasicMaterial;
  private lite = false;
  private detail: Detail = 1;

  private drive: Drive;
  constructor(private max: number, ends: () => Ends) {
    this.drive = new Drive(ends);
    // The light of the headlamps on the road: two soft cones, running ahead of the car.
    const c = document.createElement("canvas");
    c.width = 32; c.height = 64;
    const g = c.getContext("2d")!, img = g.createImageData(32, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) {
      const t = y / 63, u = (x - 15.5) / 15.5, w = 0.28 + t * 0.7, k = Math.max(0, 1 - Math.abs(u) / w) ** 1.3 * Math.min(1, t * 9) * (1 - t) ** 1.4, o = (y * 32 + x) * 4;
      img.data[o] = 255; img.data[o + 1] = 214; img.data[o + 2] = 140; img.data[o + 3] = k * 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1], 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    this.beamMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: false });
    this.beams = new THREE.InstancedMesh(geo, this.beamMat, max);
    this.beams.frustumCulled = false; this.beams.count = 0; this.beams.renderOrder = 3;
    this.mesh.add(this.beams);
  }

  setQuality(lite: boolean, detail: Detail) {
    if (this.pools.size && lite === this.lite && detail === this.detail) return;
    this.lite = lite; this.detail = detail;
    for (const p of this.pools.values()) p.dispose();
    this.pools.clear();
  }

  update(city: City, night: number, eye: THREE.Vector3) {
    for (const p of this.pools.values()) p.n = 0;
    const b = this.beams.instanceMatrix.array as Float32Array, lights = night > 0.05, far = this.lite ? 420 : 800;
    const at: Pose = { x: 0, y: 0, z: 0, ang: 0, pitch: 0 };
    let n = 0, nb = 0;
    for (const a of city.traffic.agents) {
      if (a.dead || n >= this.max) continue;
      n++;
      let seed = this.seeds.get(a);
      if (seed === undefined) { seed = Math.random() * 0.98; this.seeds.set(a, seed); }
      const shape = a.kind === Veh.Car ? (seed < 0.13 ? "van" : seed < 0.48 ? "hatch" : "car") : SHAPE[a.kind]!, s = SIZE[shape]!;
      this.drive.pose(city, a, s[0], at);
      // Close to the camera with everything on it, further away as a simple shape.
      const close = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z) < 170, key = close ? shape + "+" : shape;
      let pool = this.pools.get(key);
      if (!pool) { pool = new Pool(shape, this.mesh, paintOf(this.lite), close ? this.detail : 0, true, 64); this.pools.set(key, pool); }
      const tall = s[1] * (shape === "car" || shape === "hatch" ? 0.94 + (seed * 7 % 1) * 0.16 : 1);
      put(pool, at.x, at.y + 0.2, at.z, at.ang, s[2], tall, s[0], a.color, Surf.Paint, 0, seed, at.pitch);
      if (lights && nb < this.max && Math.hypot(at.x - eye.x, at.z - eye.z) < far) {
        const c = Math.cos(at.ang), sn = Math.sin(at.ang), o = nb++ * 16, w = 4.2, l = 9.5, x = at.x + sn * s[0] * 0.5, z = at.z + c * s[0] * 0.5;
        b[o] = c * w; b[o + 1] = 0; b[o + 2] = -sn * w; b[o + 3] = 0; b[o + 4] = 0; b[o + 5] = 1; b[o + 6] = 0; b[o + 7] = 0; b[o + 8] = sn * l; b[o + 9] = 0; b[o + 10] = c * l; b[o + 11] = 0; b[o + 12] = x; b[o + 13] = at.y + 0.42; b[o + 14] = z; b[o + 15] = 1;
      }
    }
    for (const p of this.pools.values()) { p.setDetail(eye.y < 150 ? 2 : eye.y < 420 ? 1 : 0); p.done(null); }
    this.beams.count = nb;
    this.beams.visible = nb > 0;
    if (nb) { this.beams.instanceMatrix.clearUpdateRanges(); this.beams.instanceMatrix.addUpdateRange(0, nb * 16); this.beams.instanceMatrix.needsUpdate = true; }
    this.beamMat.opacity = night * 0.2;
  }
}

interface Walker { walk: Walk; s: number; dir: number; v: number; off: number; seed: number; color: number; tall: number }
const CLOTHES = [0xd8432f, 0x2f6fc4, 0xe9b83a, 0xf2efe6, 0x3f9c58, 0xc7467f, 0x38404c, 0x8a5fc4, 0xe07a2f, 0x7fb6d6, 0x6b4a34];

/** People walking along the pavements near the camera: more of them by day and in bigger towns. */
export class People {
  group = new THREE.Group();
  private pool: Pool | null = null;
  private list: Walker[] = [];
  private near: Walk[] = [];
  private total = 0;
  private at = { x: 1e9, z: 1e9, walks: null as Walk[] | null };

  constructor(private most: number) {}
  setQuality(lite: boolean, detail: Detail, most: number) { this.most = most; this.pool?.dispose(); this.pool = new Pool("person", this.group, paintOf(lite), detail, !lite, 128); }

  private pick(): Walk | null {
    let r = Math.random() * this.total;
    for (const w of this.near) { r -= w.s1 - w.s0; if (r <= 0) return w; }
    return this.near[0] ?? null;
  }

  update(city: City, walks: Walk[], x: number, z: number, dist: number, night: number, dt: number) {
    const pool = this.pool;
    if (!pool) return;
    pool.n = 0;
    pool.setDetail(dist < 170 ? 2 : 0);
    const R = 230, W = city.weather;
    if (dist > 620) { pool.done(null); return; }
    if (walks !== this.at.walks || Math.hypot(x - this.at.x, z - this.at.z) > 45) {
      this.at = { x, z, walks };
      this.near = walks.filter((w) => { const s = w.seg; return Math.max(s.x0 - x, x - s.x1, 0) < R && Math.max(s.z0 - z, z - s.z1, 0) < R; });
      this.total = this.near.reduce((t, w) => t + w.s1 - w.s0, 0);
      const set = new Set(this.near);
      this.list = this.list.filter((p) => set.has(p.walk));
    }
    const want = Math.min(this.most, Math.round((this.total / 26) * Math.min(1.8, 0.3 + city.stats.pop / 2500) * (1 - night * 0.72) * (1 - W.rain * 0.6)));
    if (city.stats.pop < 20) this.list.length = 0;
    else while (this.list.length < want) {
      const walk = this.pick();
      if (!walk) break;
      this.list.push({ walk, s: walk.s0 + Math.random() * (walk.s1 - walk.s0), dir: Math.random() < 0.5 ? 1 : -1, v: 1 + Math.random() * 0.7, off: (Math.random() - 0.5) * 0.9, seed: Math.random() * 0.98, color: CLOTHES[Math.floor(Math.random() * CLOTHES.length)]!, tall: 1.75 + Math.random() * 0.35 });
    }
    if (this.list.length > want + 6) this.list.length = Math.max(want, this.list.length - 2);
    const P = { x: 0, y: 0, z: 0, dx: 0, dz: 0 }, T = city.terrain;
    for (const p of this.list) {
      p.s += p.v * p.dir * dt * 1.5;
      if (p.s > p.walk.s1 || p.s < p.walk.s0) { const w = this.pick(); if (w) p.walk = w; p.dir = Math.random() < 0.5 ? 1 : -1; p.s = p.dir > 0 ? p.walk.s0 : p.walk.s1; }
      city.roads.pos(p.walk.seg, p.s, P);
      const off = p.walk.off + p.off * Math.sign(p.walk.off), px = P.x - P.dz * off, pz = P.z + P.dx * off, g = T.heightAt(P.x, P.z);
      if (p.walk.seg.tunnel && P.y < g - 1.2) continue;
      // They step in and out at the ends of a street.
      const k = Math.min(1, (p.s - p.walk.s0) / 1.5 + 0.05, (p.walk.s1 - p.s) / 1.5 + 0.05), y = P.y > g + 0.2 ? P.y : Math.max(T.heightAt(px, pz), g - 0.6);
      put(pool, px, y + 0.38, pz, Math.atan2(P.dx * p.dir, P.dz * p.dir), 1.05 * k, p.tall * k, 1.05 * k, p.color, Surf.Person, 1, p.seed);
    }
    pool.done(null);
  }
}

/** Smoke, dust, sparks and confetti: soft dots that drift, grow and fade. */
export class Puffs {
  points: THREE.Points;
  private n = 0;
  private data: { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; grow: number; r: number; g: number; b: number; a: number; fall: number; hard: number }[] = [];
  private pos: Float32Array;
  private col: Float32Array;
  private siz: Float32Array;
  private mat: THREE.ShaderMaterial;

  constructor(readonly max: number) {
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.siz = new Float32Array(max * 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("aCol", new THREE.BufferAttribute(this.col, 4)); g.setAttribute("aSize", new THREE.BufferAttribute(this.siz, 2));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { scale: { value: 500 }, light: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: "attribute vec4 aCol; attribute vec2 aSize; uniform float scale; varying vec4 vC; varying float vHard; varying float vTurn; void main(){ vC = aCol; vHard = aSize.y; vTurn = position.x + position.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(180.0, aSize.x * scale / -p.z); }",
      fragmentShader: `uniform vec3 light; varying vec4 vC; varying float vHard; varying float vTurn;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); vec3 c = vC.rgb; float a;
          if (vHard > 1.5) { a = 1.0 - smoothstep(0.55, 1.0, r); }
          else if (vHard > 0.5) { float t = vTurn * 1.7; p = mat2(cos(t), -sin(t), sin(t), cos(t)) * p; a = step(max(abs(p.x), abs(p.y) * 1.7), 0.62); c *= light; }
          else { a = (1.0 - smoothstep(0.15, 1.0, r + (noise(p * 1.8 + vTurn) - 0.5) * 0.7)); c *= light * (0.72 + 0.34 * clamp(-p.y + 0.35 - p.x * 0.3, 0.0, 1.0)); }
          if (a * vC.a < 0.01) discard; gl_FragColor = vec4(c, a * vC.a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 6;
  }

  add(x: number, y: number, z: number, o: { vx?: number; vy?: number; vz?: number; life?: number; size?: number; grow?: number; color?: [number, number, number]; a?: number; fall?: number; hard?: number }) {
    const c = o.color ?? [0.7, 0.68, 0.64], p = { x, y, z, vx: o.vx ?? 0, vy: o.vy ?? 1, vz: o.vz ?? 0, age: 0, life: o.life ?? 2, size: o.size ?? 2, grow: o.grow ?? 1.5, r: c[0], g: c[1], b: c[2], a: o.a ?? 0.5, fall: o.fall ?? 0, hard: o.hard ?? 0 };
    if (this.data.length < this.max) this.data.push(p); else { this.data[this.n % this.max] = p; this.n++; }
  }

  /** A ring of dust round something that lands on the ground, or goes. */
  dust(x: number, y: number, z: number, w: number, d: number, amount = 1) {
    const n = Math.round(14 * amount);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random(), c = Math.cos(a), s = Math.sin(a);
      this.add(x + c * w * 0.45, y + 0.6 + Math.random(), z + s * d * 0.45, { vx: c * (2.5 + Math.random() * 3), vz: s * (2.5 + Math.random() * 3), vy: 0.6 + Math.random() * 1.4, life: 0.9 + Math.random() * 0.8, size: 2 + Math.random() * 2.4, grow: 2.6, color: [0.62, 0.55, 0.44], a: 0.42 });
    }
  }
  /** Coloured paper thrown into the air. */
  confetti(x: number, y: number, z: number, n: number, power = 1) {
    const C: [number, number, number][] = [[0.85, 0.12, 0.1], [0.95, 0.65, 0.08], [0.12, 0.5, 0.9], [0.2, 0.7, 0.25], [0.8, 0.2, 0.6], [0.95, 0.93, 0.85]];
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (3 + Math.random() * 9) * power; this.add(x, y, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (14 + Math.random() * 14) * power, life: 2.2 + Math.random() * 1.8, size: 0.9 * power, grow: 0, color: C[i % 6]!, a: 1, fall: 13, hard: 1 }); }
  }
  /** One rocket of a firework, bursting. */
  burst(x: number, y: number, z: number, color: [number, number, number], size = 1, night = 1) {
    // By day sparks are plain bright paint; at night they glow.
    const glow = 0.8 + night * 2.8, white: [number, number, number] = [1, 0.93, 0.78];
    for (let i = 0; i < 90; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), core = i > 74, v = (core ? 7 : 18 + Math.random() * 4) * size, c = core ? white : color;
      this.add(x, y, z, { vx: Math.cos(a) * s * v, vy: u * v, vz: Math.sin(a) * s * v, life: 1 + Math.random() * 0.9, size: (core ? 0.5 : 0.62 + Math.random() * 0.25) * size, grow: -0.6, color: [c[0] * glow, c[1] * glow, c[2] * glow], a: 1, fall: 6, hard: 2 });
    }
  }

  update(dt: number, height: number, fov: number, wind: number, light: THREE.Color) {
    this.mat.uniforms.scale!.value = height / (2 * Math.tan((fov * Math.PI) / 360));
    (this.mat.uniforms.light!.value as THREE.Color).copy(light);
    let k = 0;
    for (let i = this.data.length - 1; i >= 0; i--) {
      const p = this.data[i]!;
      p.age += dt;
      if (p.age >= p.life) { this.data[i] = this.data[this.data.length - 1]!; this.data.pop(); continue; }
      const drag = p.hard === 1 ? 1.6 : p.hard ? 1.1 : 0.7;
      p.vx += ((p.hard ? 0 : wind * 2.4) - p.vx) * Math.min(1, dt * drag); p.vz += (0 - p.vz) * Math.min(1, dt * drag); p.vy -= p.fall * dt; if (p.hard) p.vy *= 1 - Math.min(1, dt * drag * 0.9);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    for (const p of this.data) {
      const t = p.age / p.life, o = k * 4;
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z;
      this.col[o] = p.r; this.col[o + 1] = p.g; this.col[o + 2] = p.b; this.col[o + 3] = p.a * (p.hard ? Math.min(1, (1 - t) * 3) : Math.min(1, t * 6) * (1 - t));
      this.siz[k * 2] = p.size * (1 + p.grow * t) * 2; this.siz[k * 2 + 1] = p.hard;
      k++;
    }
    this.points.visible = k > 0;
    this.points.geometry.setDrawRange(0, k);
    if (k) for (const a of ["position", "aCol", "aSize"]) this.points.geometry.getAttribute(a).needsUpdate = true;
  }
}

/** Birds over the land, sailing boats on the water, and now and then a balloon. */
export class Wild {
  group = new THREE.Group();
  private birds: THREE.InstancedMesh;
  private boats: { g: THREE.Group; x: number; z: number; r: number; v: number; a: number }[] = [];
  private balloon: THREE.Group;
  private t = Math.random() * 100;
  private terrain: Terrain | null = null;
  private d = new THREE.Object3D();

  constructor() {
    const g = new THREE.BufferGeometry();
    // Two wings that beat, and a body.
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.5, -1.5, 0, -0.1, 0, 0, -0.35, 0, 0, 0.5, 0, 0, -0.35, 1.5, 0, -0.1, -0.12, 0.05, 0.9, 0.12, 0.05, 0.9, 0, 0.05, -0.8], 3));
    const m = new THREE.MeshBasicMaterial({ color: 0xf4f4f0, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => { s.uniforms.uTime = paint.uTime; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += abs(position.x) * 0.55 * sin(uTime * 9.0 + float(gl_InstanceID) * 1.7) * step(0.0, sin(uTime * 0.7 + float(gl_InstanceID)) + 0.6);"); };
    this.birds = new THREE.InstancedMesh(g, m, 18);
    this.birds.frustumCulled = false;
    this.group.add(this.birds);
    this.balloon = assemble([
      { shape: "ball", x: 0, y: 8, z: 0, sx: 14, sy: 15, sz: 14, color: 0xd8432f, surf: Surf.Stripes, a: 5.5 }, { shape: "cone", x: 0, y: 5, z: 0, sx: 6, sy: 5, sz: 6, color: 0xd8432f, rx: Math.PI },
      { shape: "box", x: 0, y: 0, z: 0, sx: 2.4, sy: 1.8, sz: 2.4, color: 0x9a6b38, surf: Surf.Planks }, { shape: "box", x: 0, y: 1.8, z: 0, sx: 2.6, sy: 0.25, sz: 2.6, color: 0x5a3a20 }, { shape: "person", x: 0.4, y: 0.7, z: 0.3, sx: 1, sy: 2, sz: 1, color: 0x2f6fc4, surf: Surf.Person }, { shape: "person", x: -0.5, y: 0.7, z: -0.2, sx: 1, sy: 1.9, sz: 1, color: 0xe9b83a, surf: Surf.Person },
      ...[-1.1, 1.1].flatMap((x) => [-1.1, 1.1].map((z) => ({ shape: "box" as const, x, y: 1.8, z, sx: 0.08, sy: 4.4, sz: 0.08, color: 0x4a3a28 }))),
    ], 2);
    this.group.add(this.balloon);
  }

  private launch(T: Terrain) {
    for (const b of this.boats) this.group.remove(b.g);
    this.boats = [];
    for (let i = 0; i < 260 && this.boats.length < 6; i++) {
      const x = Math.random() * T.size, z = Math.random() * T.size, r = 14 + Math.random() * 40;
      let ok = true;
      for (let k = 0; k < 14 && ok; k++) { const a = (k / 14) * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; ok = T.inside(px, pz, 12) && T.heightAt(px, pz) < -1.4 && this.boats.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + r + 12); }
      if (!ok) continue;
      const c = [0xd8432f, 0xf2f0ea, 0x2f6fc4, 0xe9b83a][this.boats.length % 4]!;
      const g = assemble([
        { shape: "box", x: 0, y: -0.4, z: -0.4, sx: 2, sy: 1.1, sz: 4.4, color: 0x8a5a34, surf: Surf.Planks }, { shape: "box", x: 0, y: -0.4, z: 1.8, sx: 1.42, sy: 1.1, sz: 1.42, color: 0x8a5a34, ry: Math.PI / 4 }, { shape: "box", x: 0, y: 0.65, z: -0.4, sx: 1.6, sy: 0.12, sz: 3.8, color: 0xd9b98a },
        { shape: "box", x: 0, y: 0.6, z: 0.4, sx: 0.14, sy: 7, sz: 0.14, color: 0x5a3a20 }, { shape: "gable", x: 0, y: 1.3, z: -1.1, sx: 0.12, sy: 6, sz: 2.8, color: c }, { shape: "gable", x: 0, y: 1.2, z: 1.5, sx: 0.1, sy: 4.6, sz: 1.8, color: 0xf2f0ea }, { shape: "person", x: 0.3, y: 0.2, z: -1.6, sx: 1, sy: 1.7, sz: 1, color: 0xe07a2f, surf: Surf.Person },
      ], 1);
      this.group.add(g);
      this.boats.push({ g, x, z, r, v: (2.2 + Math.random()) / r * (Math.random() < 0.5 ? 1 : -1), a: Math.random() * 6.283 });
    }
  }

  update(city: City, dt: number, cx: number, cz: number, dist: number, night: number) {
    const T = city.terrain, d = this.d, W = city.weather;
    if (T !== this.terrain) { this.terrain = T; this.launch(T); }
    this.t += dt;
    for (const b of this.boats) {
      b.a += b.v * dt;
      b.g.position.set(b.x + Math.cos(b.a) * b.r, city.waterLevel + Math.sin(this.t * 1.4 + b.x) * 0.12, b.z + Math.sin(b.a) * b.r);
      b.g.rotation.set(Math.sin(this.t * 1.1 + b.z) * 0.03, Math.atan2(-Math.sin(b.a) * Math.sign(b.v), Math.cos(b.a) * Math.sign(b.v)), Math.sin(this.t * 0.9 + b.x) * 0.07);
      b.g.visible = W.snowCover < 0.7;
    }
    // Two small flocks circle over what the camera looks at.
    const fly = night < 0.5 && W.rain < 0.3 && dist < 900;
    this.birds.visible = fly;
    if (fly) {
      for (let i = 0; i < 18; i++) {
        const f = i < 11 ? 0 : 1, t = this.t * (f ? -0.13 : 0.1) + f * 2.4 - (i % 11) * 0.035, r = 70 + f * 45 + Math.sin(i * 2.3) * 7 + Math.sin(this.t * 0.2 + f) * 20, x = cx + Math.cos(t) * r + (f ? 40 : -30), z = cz + Math.sin(t) * r;
        d.position.set(x, 42 + f * 16 + Math.sin(i * 1.7) * 4 + Math.sin(this.t * 0.6 + i) * 1.5, z); d.rotation.set(0, f ? Math.atan2(Math.sin(t), -Math.cos(t)) : Math.atan2(-Math.sin(t), Math.cos(t)), f ? -0.25 : 0.25); d.scale.setScalar(0.85); d.updateMatrix();
        this.birds.setMatrixAt(i, d.matrix);
      }
      this.birds.instanceMatrix.needsUpdate = true;
    }
    const S = T.size, bx = ((this.t * 5) % (S * 1.6)) - S * 0.3, bz = S * (0.35 + 0.25 * Math.sin(this.t * 0.013));
    this.balloon.position.set(bx, 105 + Math.sin(this.t * 0.17) * 9, bz);
    this.balloon.rotation.y = this.t * 0.06;
    // It never gets in the way of someone looking closely.
    this.balloon.visible = dist > 260 && night < 0.6 && W.rain < 0.3 && W.wind < 1.3 && bx > -60 && bx < S + 60;
  }
}

/** Smoke from chimneys near the camera, steam from the little train, fires, and dust from building sites. */
export class Smoke {
  private wait = 0;
  update(city: City, puffs: Puffs, lots: LotsMesh, steam: { x: number; y: number; z: number } | null, x: number, z: number, dist: number, dt: number, much: number) {
    this.wait -= dt;
    const fires = city.disasters.fires;
    for (const lot of fires.keys()) {
      const top = (lots.heights.get(lot.id) ?? 6) * 0.75, n = 34 * dt * much;
      for (let i = 0; i < n || Math.random() < n - i; i++) {
        const px = lot.x + (Math.random() - 0.5) * lot.w * 0.55, pz = lot.z + (Math.random() - 0.5) * lot.d * 0.55, py = lot.y + top * (0.25 + Math.random() * 0.8);
        if (Math.random() < 0.62) puffs.add(px, py, pz, { vy: 4 + Math.random() * 4, life: 0.5 + Math.random() * 0.5, size: 1.4 + Math.random() * 1.8 * (0.5 + lot.fire), grow: 0.2, color: [2.8, 0.75 + Math.random() * 0.8, 0.12], a: 0.9, hard: 2, fall: -4 });
        else puffs.add(px, py + 3, pz, { vy: 5 + Math.random() * 3, life: 3 + Math.random() * 2, size: 2.4, grow: 3.4, color: [0.07, 0.065, 0.06], a: 0.55 });
        if (i > 12) break;
      }
    }
    if (this.wait > 0) return;
    this.wait = 0.16;
    if (dist < 1100) {
      const R = Math.min(520, dist * 0.9 + 60), share = Math.min(1, 200 / Math.max(80, dist)) * much;
      lots.puffs(x, z, R, (p) => {
        if (Math.abs(p.x - x) > R || Math.abs(p.z - z) > R) return;
        const big = p.size > 2;
        if (Math.random() > (big ? 0.5 : 0.09) * share + (big ? 0.12 : 0.004)) return;
        const c: [number, number, number] = p.steam ? [0.93, 0.94, 0.95] : big ? [0.45, 0.43, 0.42] : [0.78, 0.77, 0.75];
        puffs.add(p.x, p.y + 0.4, p.z, { vy: big ? 3.2 : 1.3, life: big ? 5 + Math.random() * 2 : 3.4, size: big ? p.size * 0.6 : 0.6, grow: big ? 2.4 : 3, color: c, a: big ? 0.34 : 0.3 });
      });
    }
    if (steam) puffs.add(steam.x, steam.y, steam.z, { vy: 4.4, life: 3.4, size: 1.2, grow: 3.2, color: [0.9, 0.9, 0.9], a: 0.5 });
  }
}

/** Rain (short streaks) or snow (soft dots) falling around the spot the camera looks at. */
export class Sky {
  points = new THREE.Group();
  private n: number;
  private base: Float32Array;
  private speed: Float32Array;
  private rain: THREE.LineSegments;
  private snow: THREE.Points;
  private rainMat = new THREE.LineBasicMaterial({ color: 0xcfe0f2, transparent: true, opacity: 0.4, depthWrite: false });
  private snowMat: THREE.PointsMaterial;

  constructor(count: number) {
    this.n = count;
    this.base = new Float32Array(count * 3);
    this.speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.base[i * 3] = Math.random();
      this.base[i * 3 + 1] = Math.random();
      this.base[i * 3 + 2] = Math.random();
      this.speed[i] = 0.7 + Math.random() * 0.6;
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 6), 3));
    this.rain = new THREE.LineSegments(rg, this.rainMat);
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 16);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.snowMat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: 0xffffff, size: 2, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
    this.snow = new THREE.Points(sg, this.snowMat);
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.renderOrder = 5; this.points.add(o); }
  }

  update(dt: number, amount: number, snow: boolean, wind: number, cx: number, cy: number, cz: number, spread: number) {
    const on = amount > 0.03;
    this.rain.visible = on && !snow;
    this.snow.visible = on && snow;
    if (!on) return;
    const base = this.base, n = this.n;
    const fall = (snow ? 0.1 : 1.1) * dt, drift = wind * (snow ? 0.04 : 0.06) * dt;
    for (let i = 0; i < n; i++) {
      let y = base[i * 3 + 1]! - fall * this.speed[i];
      if (y < 0) y += 1;
      base[i * 3 + 1] = y;
      let x = base[i * 3] + drift;
      if (x > 1) x -= 1;
      base[i * 3] = x;
    }
    const shown = Math.floor(n * Math.min(1, amount * 1.3));
    const height = spread * 0.6, x0 = cx - spread / 2, y0 = cy - spread * 0.05, z0 = cz - spread / 2;
    if (snow) {
      const attr = this.snow.geometry.getAttribute("position") as THREE.BufferAttribute, pos = attr.array as Float32Array;
      for (let i = 0; i < shown; i++) {
        pos[i * 3] = x0 + base[i * 3] * spread + Math.sin(base[i * 3 + 1] * 30 + i) * 2;
        pos[i * 3 + 1] = y0 + base[i * 3 + 1] * height;
        pos[i * 3 + 2] = z0 + base[i * 3 + 2] * spread;
      }
      attr.needsUpdate = true;
      this.snow.geometry.setDrawRange(0, shown);
      this.snowMat.size = Math.max(1.6, spread / 260);
      this.snowMat.opacity = Math.min(0.95, 0.4 + amount);
    } else {
      const attr = this.rain.geometry.getAttribute("position") as THREE.BufferAttribute, pos = attr.array as Float32Array;
      const len = Math.max(5, spread / 60), lean = wind * len * 0.35;
      for (let i = 0; i < shown; i++) {
        const x = x0 + base[i * 3] * spread, y = y0 + base[i * 3 + 1] * height, z = z0 + base[i * 3 + 2] * spread;
        pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = x - lean; pos[i * 6 + 4] = y + len; pos[i * 6 + 5] = z;
      }
      attr.needsUpdate = true;
      this.rain.geometry.setDrawRange(0, shown * 2);
      this.rainMat.opacity = Math.min(0.55, 0.2 + amount * 0.4);
    }
  }
}
