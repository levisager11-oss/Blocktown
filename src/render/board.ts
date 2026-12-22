// The board the model stands on: earth in layers at the cut edge, a frame of dark wood with a brass plate, a railway
// line on the ledge of the frame with a little train going round, and the table underneath.
import * as THREE from "three";
import type { Terrain } from "../sim/terrain";
import { paint } from "./paint";
import { Part, Surf } from "./parts";
import { PoolSet, assemble, paintOf } from "./pools";

const EARTH = -16, LEDGE = -11.5, FOOT = -30;
/** How far out the ledge, the rail line and the rim are. */
const LEDGE_W = 20, LINE = 10, RIM = 4;

const WOOD = /* glsl */ `
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
// The grain of wood along x.
vec3 grain(vec2 p, vec3 a, vec3 b) { float w = noise(vec2(p.x * 0.012, p.y * 0.12)) * 9.0; float r = sin(p.y * 0.9 + w * 2.2 + noise(p * vec2(0.03, 0.4)) * 3.0) * 0.5 + 0.5; float fw = length(fwidth(p)); float f = mix(0.5, noise(p * vec2(0.08, 3.2)), 1.0 - smoothstep(0.1, 0.3, fw)); r = mix(0.5, r, 1.0 - smoothstep(1.0, 3.0, fw)); return mix(a, b, r * 0.65 + f * 0.35); }
`;

export class Board {
  group = new THREE.Group();
  private train: { set: THREE.Group; back: number }[] = [];
  private t = 0;
  private path: number;
  private smoke: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  private table: THREE.Mesh;
  private line: PoolSet;
  /** How far the board reaches round the map. */
  readonly out = LEDGE_W + RIM;

  constructor(T: Terrain, name: string, lite: boolean) {
    const size = T.size, n = T.n, G = this.group;
    this.path = (size + LINE * 2 - 24) * 4 + Math.PI * 2 * 12;

    // ---- the cut edge of the land: turf, soil, clay and stone in wavy layers
    const wall: number[] = [], nor: number[] = [], wi: number[] = [];
    for (const [x0, z0, x1, z1, nx, nz] of [[0, 0, size, 0, 0, -1], [size, 0, size, size, 1, 0], [size, size, 0, size, 0, 1], [0, size, 0, 0, -1, 0]] as const)
      for (let s = 0; s < n; s++) {
        const at = (t: number) => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t] as const, [ax, az] = at(s / n), [bx, bz] = at((s + 1) / n), k = wall.length / 3, ha = T.heightAt(ax, az), hb = T.heightAt(bx, bz);
        wall.push(ax, ha, az, bx, hb, bz, bx, EARTH, bz, ax, EARTH, az);
        for (let i = 0; i < 4; i++) nor.push(nx, 0, nz);
        wi.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute("position", new THREE.Float32BufferAttribute(wall, 3));
    eg.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    eg.setIndex(wi);
    const earth = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.tint(earth, `
      float a = vW.x + vW.z, y = vW.y + (noise(vec2(a * 0.02, 3.0)) - 0.5) * 5.0 + (noise(vec2(a * 0.15, 9.0)) - 0.5) * 1.2;
      vec3 c = y > -1.5 ? vec3(0.13, 0.075, 0.035) : y > -5.0 ? vec3(0.27, 0.15, 0.07) : y > -9.0 ? vec3(0.34, 0.23, 0.12) : vec3(0.24, 0.22, 0.2);
      vec2 q = vec2(a * 0.5, vW.y * 0.8); float st = h2(floor(q)); vec2 f = fract(q) - 0.5; c = mix(c, vec3(0.42, 0.39, 0.34) * (0.7 + 0.5 * st), step(0.86, st) * (1.0 - smoothstep(0.24, 0.32, length(f * vec2(0.7, 1.0)))));
      c *= 0.82 + 0.36 * noise(vec2(a * 0.9, vW.y * 2.2));`);
    G.add(new THREE.Mesh(eg, earth));

    // ---- the frame: a ledge for the railway, a rim, and the outside
    const beam = (x: number, y0: number, y1: number, z: number, sx: number, sz: number) => { const g = new THREE.BoxGeometry(sx, y1 - y0, sz).translate(x, (y0 + y1) / 2, z); return g; };
    const wood = new THREE.MeshLambertMaterial();
    this.tint(wood, `
      vec3 an = abs(vN); vec2 p = an.y > 0.5 ? (mod(vSide, 2.0) < 0.5 ? vW.xz : vW.zx) : an.z > 0.5 ? vW.xy : vW.zy;
      vec3 c = grain(p, vec3(0.1, 0.042, 0.018), vec3(0.235, 0.112, 0.05));
      c *= 0.85 + 0.3 * smoothstep(${(LEDGE - 1).toFixed(1)}, ${(LEDGE + 4).toFixed(1)}, vW.y);`, true);
    const frame = (side: number, x: number, z: number, long: number, alongX: boolean) => {
      const s = size / 2, mk = (off: number, w: number, y0: number, y1: number, extra: number) => {
        const cx = alongX ? s : x + Math.sign(x - s) * off, cz = alongX ? z + Math.sign(z - s) * off : s;
        const g = beam(cx, y0, y1, cz, alongX ? long + extra : w, alongX ? w : long + extra);
        g.setAttribute("aSide", new THREE.Float32BufferAttribute(new Array(g.getAttribute("position").count).fill(side), 1));
        const m = new THREE.Mesh(g, wood); m.receiveShadow = true; G.add(m);
      };
      mk(LEDGE_W / 2, LEDGE_W, FOOT, LEDGE, alongX ? LEDGE_W * 2 : 0);
      mk(LEDGE_W + RIM / 2, RIM, FOOT, LEDGE + 4.6, alongX ? (LEDGE_W + RIM) * 2 : LEDGE_W * 2);
      mk(LEDGE_W + RIM + 0.8, 1.6, FOOT, FOOT + 4, alongX ? (LEDGE_W + RIM) * 2 + 3.2 : (LEDGE_W + RIM) * 2);
    };
    frame(0, 0, 0, size, true); frame(0, 0, size, size, true); frame(1, 0, 0, size, false); frame(1, size, 0, size, false);

    // ---- the brass plate with the city's name, on all four sides so it is always in sight
    const plate = this.plate(name), W = 92, H = 11;
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), plate), a = (i * Math.PI) / 2, d = size / 2 + LEDGE_W + RIM + 0.25;
      m.position.set(size / 2 + Math.sin(a) * d, (FOOT + LEDGE + 8) / 2 + 0.6, size / 2 + Math.cos(a) * d);
      m.rotation.y = a;
      G.add(m);
    }

    // ---- the railway: ballast, sleepers, rails, small stations' worth of signals
    this.line = new PoolSet(paintOf(lite), 1, false);
    const put = (p: Part, x: number, z: number, a: number) => this.line.put(p, x, LEDGE, z, Math.cos(a), Math.sin(a), a, { seed: 0.3 });
    const step = 3.1, count = Math.floor(this.path / step);
    const bed = (s: number, l: number) => {
      const p = this.at(s);
      put({ shape: "box", x: 0, y: 0, z: 0, sx: 4.6, sy: 0.5, sz: l + 0.3, color: 0x8b8378, surf: Surf.Gravel }, p.x, p.z, p.a);
      for (const o of [-0.95, 0.95]) put({ shape: "box", x: o, y: 0.6, z: 0, sx: 0.18, sy: 0.26, sz: l + 0.1, color: 0xaeb4ba }, p.x, p.z, p.a);
    };
    const bend = (Math.PI / 2) * 12, side = this.path / 4, long = side - bend;
    for (let k = 0; k < 4; k++) { bed(k * side + long / 2, long); for (let i = 0; i < 10; i++) bed(k * side + long + (i + 0.5) * bend / 10, bend / 10); }
    for (let i = 0; i < count; i++) {
      const p = this.at(i * step);
      put({ shape: "box", x: 0, y: 0.4, z: 0, sx: 3.3, sy: 0.24, sz: 0.7, color: 0x4a2f1c, surf: Surf.Planks, lod: 1 }, p.x, p.z, p.a);
      if (i % 40 === 11) { put({ shape: "box", x: 3.4, y: 0, z: 0, sx: 0.22, sy: 5.6, sz: 0.22, color: 0x2c323b }, p.x, p.z, p.a); put({ shape: "box", x: 3.4, y: 4, z: 0, sx: 0.8, sy: 1.7, sz: 0.5, color: 0x1c2026 }, p.x, p.z, p.a); put({ shape: "ball", x: 3.4, y: 4.2, z: 0.3, sx: 0.5, sy: 0.5, sz: 0.4, color: 0x3ddc6a, surf: Surf.Glow }, p.x, p.z, p.a); }
      if (i % 13 === 4) { const s = (i * 37) % 10 / 10; put({ shape: i % 2 ? "bush" : "fir", x: i % 4 ? -5 - s * 3 : 5.4 + s * 2, y: 0, z: 0, sx: 2.2 + s, sy: i % 2 ? 1.5 : 5 + s * 3, sz: 2.2 + s, color: i % 2 ? 0x4a8a3a : 0x2d6b42, surf: Surf.Leaves }, p.x, p.z, p.a + s * 5); }
    }
    this.line.done(null);
    G.add(this.line.root);

    // ---- the train: a little steam engine with its tender and five coaches
    const red = 0xa8281e, green = 0x1f5f3f, cream = 0xeadfc4, black = 0x1c1f24;
    const wheels = (at: number[], r = 1): Part[] => at.flatMap((z) => [-1, 1].map((s): Part => ({ shape: "cyl", x: s * 0.95, y: r / 2, z, sx: r, sy: 0.24, sz: r, color: 0x7a1f18, rz: s * Math.PI / 2 })));
    const engine: Part[] = [
      { shape: "box", x: 0, y: 0.8, z: 0, sx: 2.4, sy: 0.4, sz: 9, color: red }, { shape: "cyl", x: 0, y: 2.4, z: -2.2, sx: 2, sy: 6, sz: 2, color: green, rx: Math.PI / 2 }, { shape: "cyl", x: 0, y: 2.4, z: 3.7, sx: 2.05, sy: 0.7, sz: 2.05, color: black, rx: Math.PI / 2 },
      { shape: "cyl", x: 0, y: 3.2, z: 3.4, sx: 0.7, sy: 1.6, sz: 0.7, color: black }, { shape: "cyl", x: 0, y: 4.7, z: 3.4, sx: 0.95, sy: 0.3, sz: 0.95, color: 0xd8a83a }, { shape: "dome", x: 0, y: 3.3, z: 1, sx: 0.9, sy: 0.8, sz: 0.9, color: 0xd8a83a },
      { shape: "win", x: 0, y: 1.2, z: -3.2, sx: 2.5, sy: 3.2, sz: 2.4, color: green, surf: Surf.Works, a: 3, b: 2.4 }, { shape: "barrel", x: 0, y: 4.4, z: -3.2, sx: 3, sy: 0.6, sz: 2.9, color: black, ry: Math.PI / 2 }, { shape: "ball", x: 0, y: 2.9, z: 4.5, sx: 0.55, sy: 0.55, sz: 0.4, color: 0xfff0c0, surf: Surf.Glow }, { shape: "box", x: 0, y: 0.6, z: 4.7, sx: 2.6, sy: 0.7, sz: 0.3, color: red },
      ...wheels([-2.6, -0.8, 1], 1.7), ...wheels([3], 1),
    ];
    const tender: Part[] = [{ shape: "box", x: 0, y: 1, z: 0, sx: 2.4, sy: 1.9, sz: 4.6, color: green }, { shape: "box", x: 0, y: 2.7, z: 0, sx: 2, sy: 0.5, sz: 4, color: 0x14161a, surf: Surf.Gravel }, ...wheels([-1.4, 1.4])];
    const coach = (c: number): Part[] => [{ shape: "box", x: 0, y: 0.9, z: 0, sx: 2.3, sy: 0.4, sz: 11.4, color: black }, { shape: "box", x: 0, y: 1.2, z: 0, sx: 2.6, sy: 1.1, sz: 11.4, color: c, surf: Surf.Planks }, { shape: "win", x: 0, y: 2.3, z: 0, sx: 2.6, sy: 1.35, sz: 11.4, color: cream, surf: Surf.Grid, a: 1.35, b: 1.3 }, { shape: "barrel", x: 0, y: 3.65, z: 0, sx: 11.8, sy: 0.65, sz: 2.8, color: 0x4a4f57, ry: Math.PI / 2 }, ...wheels([-4, -2.6, 2.6, 4])];
    let back = 0;
    for (const [parts, len] of [[engine, 9.8], [tender, 5.4], ...[red, red, green, red, green].map((c) => [coach(c), 12.2] as const)] as [Part[], number][]) {
      back += len / 2;
      const set = assemble(parts, 1, 0, 0, 0, false, lite);
      G.add(set);
      this.train.push({ set, back });
      back += len / 2;
    }

    // ---- the table: planks that fade into the room
    const top = new THREE.MeshLambertMaterial({ fog: true });
    this.tint(top, `
      vec2 p = vW.xz; float bw = 150.0, row = floor(p.y / bw); vec3 c = grain(vec2(p.x + row * 731.0, p.y) * 0.35, vec3(0.2, 0.115, 0.06), vec3(0.35, 0.215, 0.115)) * (0.86 + 0.26 * h2(vec2(row, 4.0)));
      float f = fract(p.y / bw); c *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.012, min(f, 1.0 - f)));
      vec2 b = max(vec2(0.0), abs(p - ${(size / 2).toFixed(1)}) - ${(size / 2 + LEDGE_W + RIM).toFixed(1)}); float d = length(b); c *= 0.42 + 0.58 * smoothstep(0.0, 160.0, d);`);
    this.table = new THREE.Mesh(new THREE.PlaneGeometry(size * 9, size * 9).rotateX(-Math.PI / 2), top);
    this.table.position.set(size / 2, FOOT, size / 2);
    this.table.updateMatrixWorld();
    G.add(this.table);
  }

  /** Gives a plain material a colour from a few lines of shader that set `c` from the place in the world (`vW`). */
  private tint(m: THREE.MeshLambertMaterial, code: string, side = false) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, paint);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vN; ${side ? "attribute float aSide;" : ""} varying float vSide;`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal; vSide = ${side ? "aSide" : "0.0"};`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vN; varying float vSide;" + WOOD).replace("#include <color_fragment>", `#include <color_fragment>\n{ ${code}\n diffuseColor.rgb = c; }`);
    };
    m.customProgramCacheKey = () => "board" + code;
  }

  private plate(name: string): THREE.MeshLambertMaterial {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 122;
    const g = c.getContext("2d")!, gold = g.createLinearGradient(0, 0, 1024, 122);
    [0, 0.2, 0.42, 0.6, 0.8, 1].forEach((t, i) => gold.addColorStop(t, ["#8f6a2a", "#d9b35c", "#f3dc9a", "#c99c44", "#e8c878", "#94702e"][i]!));
    g.fillStyle = gold; g.fillRect(0, 0, 1024, 122);
    for (let y = 0; y < 122; y += 2) { g.fillStyle = `rgba(255,255,255,${0.03 + ((y * 37) % 7) * 0.008})`; g.fillRect(0, y, 1024, 1); }
    g.strokeStyle = "#5d431a"; g.lineWidth = 3; g.strokeRect(10, 10, 1004, 102);
    for (const [x, y] of [[26, 26], [998, 26], [26, 96], [998, 96]] as const) { g.fillStyle = "#6e5122"; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = "#3e2c10"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 5, y - 3); g.lineTo(x + 5, y + 3); g.stroke(); }
    const text = (name || "Blocktown").toUpperCase().slice(0, 28);
    let px = 66;
    g.textAlign = "center"; g.textBaseline = "middle";
    do { g.font = `700 ${px}px Georgia, "Times New Roman", serif`; px -= 3; } while (g.measureText(text).width > 880 && px > 20);
    g.fillStyle = "rgba(255,240,200,.7)"; g.fillText(text, 512, 65); g.fillStyle = "#3a2a10"; g.fillText(text, 512, 62.5);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshLambertMaterial({ map: t, emissive: 0x2a1f0c });
  }

  /** A place on the railway line, `s` metres along it (round corners with a radius of 12 m). */
  private at(s: number): { x: number; z: number; a: number } {
    const r = 12, L = (this.path - Math.PI * 2 * r) / 4, q = L + (Math.PI / 2) * r, lo = -LINE;
    s = ((s % this.path) + this.path) % this.path;
    const side = Math.floor(s / q), t = s - side * q;
    // One side with its corner, then turned a quarter for each further side.
    let x: number, z: number, a: number;
    if (t < L) { x = lo + r + t; z = lo; a = Math.PI / 2; } else { const b = (t - L) / r; x = lo + r + L + Math.sin(b) * r; z = lo + r - Math.cos(b) * r; a = Math.PI / 2 - b; }
    const m = lo + (L + 2 * r) / 2;
    for (let i = 0; i < side; i++) { const dx = x - m, dz = z - m; x = m - dz; z = m + dx; a -= Math.PI / 2; }
    return { x, z, a };
  }

  /** Where the engine's smoke rises. */
  get steam() { return this.smoke; }

  update(dt: number) {
    this.t += dt * 17;
    for (const c of this.train) {
      // Each coach lies between its two bogies, so it turns into the corners.
      const a = this.at(this.t - c.back + 3), b = this.at(this.t - c.back - 3);
      c.set.position.set((a.x + b.x) / 2, LEDGE + 0.8, (a.z + b.z) / 2);
      c.set.rotation.y = Math.atan2(a.x - b.x, a.z - b.z);
    }
    const e = this.at(this.t - 1.4);
    this.smoke.x = e.x; this.smoke.y = LEDGE + 6; this.smoke.z = e.z;
  }

  dispose() {
    this.line.dispose();
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }
}
