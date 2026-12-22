// Draws the roads: asphalt with markings, raised pavements, crossings, bridges, street lights and trees.
import type { Ends } from "./drive";
import * as THREE from "three";
import { ROADS, Road } from "../sim/defs";
import type { City } from "../sim/city";
import type { RSeg } from "../sim/roads";
import { Part, Surf } from "./parts";
import { paint } from "./paint";
import { PoolSet, paintOf, spot } from "./pools";
import type { Detail } from "./shapes";

// What a piece of the road mesh is made of (0 to 6: the carriageway of that kind of road).
const CROSSING = 10, PAVEMENT = 11, SHOULDER = 12, CONCRETE = 13, GRASS = 14, KERB = 15, RAIL = 16;
/** How high the tar and the pavement lie over the ground. */
const TAR_Y = 0.2, PAVE_Y = 0.38;

// Everything on the road is painted by the shader, in metres, so lines stay crisp from any height.
const ROAD_TOOLS = /* glsl */ `
#include <common>
varying vec4 vR; flat varying float vKind; varying vec3 vW;
uniform float uNight, uSnow, uWet, uWinter;
uniform vec3 uSkyCol;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
float band(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }
float seen(float w) { return 1.0 - smoothstep(0.3, 0.9, w); }
float roadShine;
`;
const ROAD_BODY = /* glsl */ `
#include <color_fragment>
{
  float u = vR.x, v = vR.y, au = abs(u); int kind = int(vKind + 0.5);
  bool zebraA = kind >= 100 && (kind / 100 == 1 || kind / 100 == 3), zebraB = kind >= 200; kind = kind % 100;
  vec2 g = vW.xz; float pu = max(1e-4, length(vec2(dFdx(u), dFdy(u)))), pv = max(1e-4, length(vec2(dFdx(v), dFdy(v)))), pxm = length(fwidth(g)) * 0.7;
  float broad = noise(g * 0.09), fine = noise(g * 4.0) * seen(pxm * 4.0);
  vec3 col; roadShine = 0.0; float cover = 1.0;
  if (kind <= 10) {
    // Asphalt: a little uneven, darker where wheels roll, with mended patches.
    col = vec3(0.098, 0.1, 0.108) * (0.86 + 0.22 * broad + 0.12 * fine);
    vec2 pc = floor(g / 7.0); float pr = h2(pc); vec2 pf = abs(fract(g / 7.0) - 0.5);
    if (pr > 0.86) col *= 1.0 - 0.13 * (1.0 - smoothstep(0.2, 0.22, max(pf.x * (1.0 + pr), pf.y * 1.4)));
    float end = min(zebraA ? v : 99.0, zebraB ? vR.z : 99.0), mark = 0.0, yellow = 0.0, w = pu, lane = 0.0;
    float dash = band(fract(v / 8.0), 0.0, 0.44, pv / 8.0); dash = mix(0.44, dash, seen(pv / 4.0)); float gap = smoothstep(4.6, 4.8, end);
    #define LINE(x, h) (smoothstep(h + w, h - w * 0.4, abs(u - (x))) * min(1.0, 0.35 + h / w))
    if (kind == 0) { mark = LINE(0.0, 0.11) * dash; lane = abs(au - 2.0); }
    else if (kind == 1) {
      // A planted strip down the middle.
      float m = 1.0 - smoothstep(0.52 - w, 0.52 + w, au); m *= smoothstep(6.0, 6.3, end);
      mark = max(LINE(3.4, 0.1) + LINE(-3.4, 0.1), 0.0) * dash + LINE(6.5, 0.09) + LINE(-6.5, 0.09); yellow = (LINE(0.2, 0.08) + LINE(-0.2, 0.08)) * (1.0 - m); lane = min(abs(au - 1.75), abs(au - 5.0));
      col = mix(col, mix(vec3(0.42, 0.4, 0.37), vec3(0.12, 0.24, 0.05) * (0.7 + 0.6 * noise(g * 2.3)), 1.0 - smoothstep(0.3 - w, 0.3 + w, au)), m);
    }
    else if (kind == 2) { mark = (LINE(4.2, 0.12) + LINE(-4.2, 0.12)) * dash + LINE(8.1, 0.12) + LINE(-8.1, 0.12) + LINE(0.8, 0.1) + LINE(-0.8, 0.1); lane = min(abs(au - 2.4), abs(au - 6.2)); }
    else if (kind == 3 || kind == 6) { float e = kind == 3 ? 3.65 : 4.1; mark = LINE(0.0, 0.1) * dash + LINE(e, 0.08) + LINE(-e, 0.08); lane = abs(au - 2.0); }
    else if (kind == 4) { mark = (LINE(2.25, 0.1) + LINE(-2.25, 0.1)) * dash + LINE(6.5, 0.09) + LINE(-6.5, 0.09); lane = min(au, abs(au - 4.4)); }
    else if (kind == 5) {
      // Trams run on grass between two kerbs.
      float bed = 1.0 - smoothstep(3.3 - w, 3.3 + w, au), kerb = band(au, 3.1, 3.45, w), rails = 0.0;
      vec3 lawn = mix(vec3(0.13, 0.26, 0.06), vec3(0.32, 0.27, 0.16), uWinter * 0.5) * (0.65 + 0.5 * noise(g * 1.7) + 0.3 * fine);
      float r = min(abs(au - 1.02), abs(au - 2.5)); rails = smoothstep(0.09 + w, 0.09 - w * 0.4, r) * min(1.0, 0.4 + 0.09 / w); float bedding = 1.0 - smoothstep(0.24, 0.24 + w, r);
      bool onGrass = end > 6.0; col = mix(col, onGrass ? mix(lawn, vec3(0.2, 0.18, 0.16), bedding) : col, bed); col = mix(col, vec3(0.42, 0.4, 0.37), onGrass ? kerb : 0.0); col = mix(col, vec3(0.36, 0.37, 0.39), rails * bed);
      mark = (LINE(5.7, 0.1) + LINE(-5.7, 0.1)) * dash + LINE(7.65, 0.09) + LINE(-7.65, 0.09); lane = min(abs(au - 4.6), abs(au - 6.7));
    }
    if (kind != 10) col *= 1.0 - 0.13 * band(lane, 0.55, 1.0, 0.18 + w);
    mark *= gap; yellow *= gap;
    // Zebra crossings, and the line where cars stop.
    if ((zebraA || zebraB) && end < 6.0) {
      float edge = kind == 1 || kind == 4 ? 6.3 : kind == 5 ? 7.4 : 3.5;
      float bars = mix(0.5, band(fract(u / 1.1 + 0.25), 0.0, 0.5, pu / 1.1), seen(pu / 0.6)) * band(end, 0.9, 3.7, pv) * step(au, edge); mark = max(mark, bars);
      bool in1 = zebraB && vR.z < 6.0 ? u > 0.3 || kind == 3 || kind == 4 : (u < -0.3 && kind != 3 && kind != 4); if (in1) mark = max(mark, band(end, 4.5, 5.0, pv) * step(au, edge));
    }
    float worn = 0.75 + 0.25 * noise(g * 2.0);
    col = mix(col, vec3(0.72, 0.71, 0.67), clamp(mark, 0.0, 1.0) * worn); col = mix(col, vec3(0.72, 0.5, 0.1), clamp(yellow, 0.0, 1.0) * worn);
    roadShine = 1.0; cover = 0.42 + 0.35 * smoothstep(0.7, 1.4, lane);
  } else if (kind == 11) {
    // Pavement: slabs, a kerb stone along the road.
    vec2 q = vR.w > 0.5 ? g / 1.15 : vec2(u, v) / vec2(0.85, 1.15), w = vec2(pxm) / 1.0; vec2 f = fract(q); float s = seen(max(w.x, w.y));
    col = vec3(0.45, 0.42, 0.37) * (0.86 + 0.16 * broad + 0.08 * fine) * mix(1.0, (0.92 + 0.14 * h2(floor(q))) * (1.0 - 0.24 * (1.0 - band(f.x, 0.05, 0.95, w.x) * band(f.y, 0.05, 0.95, w.y))), s);
  } else if (kind == 12) { col = mix(vec3(0.3, 0.29, 0.26), vec3(0.2, 0.3, 0.1), smoothstep(0.4, 0.7, noise(g * 0.8))) * (0.8 + 0.3 * fine); }
  else if (kind == 13) { float f = fract(v / 4.0); col = vec3(0.5, 0.485, 0.45) * (0.84 + 0.16 * noise(vW.xy * 0.7 + vW.z) + 0.1 * fine) * (1.0 - 0.2 * band(f, 0.0, 0.03, pv / 4.0) * seen(pv)); }
  else if (kind == 14) { col = mix(vec3(0.17, 0.33, 0.08), vec3(0.32, 0.27, 0.16), uWinter * 0.45) * (0.72 + 0.4 * noise(g * 0.8) + 0.3 * fine); }
  else if (kind == 15) { col = vec3(0.56, 0.54, 0.5) * (0.92 + 0.12 * fine) * (1.0 - 0.18 * band(fract(v / 1.6), 0.0, 0.05, pv / 1.6) * seen(pv)); }
  else { float f = fract(v / 1.5); float post = band(f, 0.0, 0.14, pv / 1.5), bar = band(u, 0.8, 1.0, pu) + band(u, 0.35, 0.45, pu); if (max(post, bar) < 0.4 && pv < 0.6) discard; col = vec3(0.62, 0.16, 0.1); cover = 0.3; }
  float lie = normalize(vNormal).y; lie = dot(normalize(vNormal), viewMatrix[1].xyz);
  float s = smoothstep(0.35, 0.7, abs(lie)) * smoothstep(0.0, 0.5, uSnow * 1.5 - noise(g * 0.45) * 0.5) * cover;
  col = mix(col, vec3(0.84, 0.88, 0.95), s);
  col *= 1.0 - 0.35 * uWet; roadShine *= uWet * (0.5 + 0.8 * smoothstep(0.45, 0.65, noise(g * 0.16)));
  diffuseColor.rgb = col;
}
`;

export function roadPaint(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paint);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aR; attribute float aKind; varying vec4 vR; flat varying float vKind; varying vec3 vW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvR = aR; vKind = aKind; vW = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", ROAD_TOOLS).replace("#include <color_fragment>", ROAD_BODY)
      .replace("#include <emissivemap_fragment>", "vec3 rr = reflect(-normalize(vViewPosition), normalize(vNormal)); totalEmissiveRadiance += uSkyCol * roadShine * (0.05 + 0.4 * pow(1.0 - clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0), 3.0));");
  };
  m.customProgramCacheKey = () => "road";
  return m;
}

class Builder {
  pos: number[] = []; r: number[] = []; kind: number[] = []; idx: number[] = [];
  vert(x: number, y: number, z: number, kind: number, u = 0, v = 0, w = 99, k = 0): number {
    this.pos.push(x, y, z); this.r.push(u, v, w, k); this.kind.push(kind);
    return this.kind.length - 1;
  }
  quad(a: number, b: number, c: number, d: number) { this.idx.push(a, c, b, a, d, c); }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  box(x: number, y0: number, y1: number, z: number, hx: number, hz: number, ang: number, kind: number) {
    const c = Math.cos(ang), s = Math.sin(ang), at = (k: number) => { const a = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]][k % 4] as [number, number]; return [x + a[0] * c + a[1] * s, z - a[0] * s + a[1] * c] as const; };
    for (let k = 0; k < 4; k++) {
      const [ax, az] = at(k), [bx, bz] = at(k + 1);
      const a = this.vert(ax, y1, az, kind), b = this.vert(bx, y1, bz, kind), d = this.vert(ax, y0, az, kind), e = this.vert(bx, y0, bz, kind);
      this.idx.push(a, b, e, a, e, d);
    }
    const t = [0, 1, 2, 3].map((k) => { const [px, pz] = at(k); return this.vert(px, y1, pz, kind); }) as [number, number, number, number];
    this.idx.push(t[0], t[2], t[1], t[0], t[3], t[2]);
  }
  /** A flat disc or ring, for islands. */
  disc(x: number, y: number, z: number, r: number, kind: number, n = 28) {
    const c = this.vert(x, y, z, kind), ring: number[] = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; ring.push(this.vert(x + Math.cos(a) * r, y, z + Math.sin(a) * r, kind)); }
    for (let k = 0; k < n; k++) this.tri(c, ring[(k + 1) % n] as number, ring[k] as number);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("aR", new THREE.Float32BufferAttribute(this.r, 4));
    g.setAttribute("aKind", new THREE.Float32BufferAttribute(this.kind, 1));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

/** One road coming into a crossing. */
interface End { seg: RSeg; atA: boolean; ang: number; hw: number; out: number; R: number; x: number; y: number; z: number; dx: number; dz: number }
interface Spot { x: number; y: number; z: number; dx: number; dz: number }

/** Where people can walk: along the pavement of a road, from s0 to s1. */
export interface Walk { seg: RSeg; s0: number; s1: number; off: number }

const CHUNK = 336;
/** Things along the streets in one square piece of the map. */
interface Piece { set: PoolSet; cx: number; cz: number; top: number; n: number }

/** How wide the pavement (or the verge) of a road is. */
const paved = (type: number) => (ROADS[type]?.zones ? 1.9 : 1.2);

export class RoadsMesh {
  group = new THREE.Group();
  /** Pavements, for the people walking on them. */
  walks: Walk[] = [];
  /** How every road ends at its crossings, for the cars waiting there. */
  ends: Ends = { cut: new Map(), zebra: new Map() };
  private mat = roadPaint();
  private mesh: THREE.Mesh | null = null;
  private lite = false;
  private detail: Detail = 1;
  private near = 650;
  private pieces = new Map<number, Piece>();
  private version = -1;
  private jam: THREE.Mesh | null = null;
  private jamSegs: { seg: RSeg; start: number; count: number }[] = [];
  private jamVersion = -1;
  private jamWait = 0;
  /** Arrows on one-way roads. */
  private arrows: THREE.InstancedMesh;
  /** The lit lamp of every traffic light. */
  private lamps: THREE.InstancedMesh;
  private lampAt: { node: number; seg: number; x: number; y: number; z: number }[] = [];
  /** The glow of the street lamps, and the light they throw on the ground. */
  private glow: THREE.Points;
  private glowMat: THREE.PointsMaterial;
  private pools: THREE.InstancedMesh;
  private poolMat: THREE.MeshBasicMaterial;
  private color = new THREE.Color();
  private dummy = new THREE.Object3D();

  constructor() {
    const spotTexture = (stops: [number, string][]) => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d")!, grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (const [at, color] of stops) grad.addColorStop(at, color);
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    };
    this.glowMat = new THREE.PointsMaterial({ map: spotTexture([[0, "rgba(255,240,200,1)"], [0.25, "rgba(255,214,140,0.5)"], [1, "rgba(255,200,100,0)"]]), size: 5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false });
    this.glow = new THREE.Points(new THREE.BufferGeometry(), this.glowMat);
    this.poolMat = new THREE.MeshBasicMaterial({ map: spotTexture([[0, "rgba(255,170,80,0.9)"], [0.35, "rgba(255,150,62,0.45)"], [0.7, "rgba(255,135,50,0.12)"], [1, "rgba(255,150,60,0)"]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, fog: false });
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.poolMat, 1);
    // A flat white arrow pointing along +z.
    const arrow = new THREE.BufferGeometry();
    arrow.setAttribute("position", new THREE.Float32BufferAttribute([
      -0.22, 0, -1.6, 0.22, 0, -1.6, 0.22, 0, 0.3, -0.22, 0, -1.6, 0.22, 0, 0.3, -0.22, 0, 0.3,
      -0.8, 0, 0.3, 0.8, 0, 0.3, 0, 0, 1.7,
    ], 3));
    arrow.computeVertexNormals();
    this.arrows = new THREE.InstancedMesh(arrow, new THREE.MeshLambertMaterial({ color: 0xdedcd2, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 4096);
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.36, 8, 6), new THREE.MeshBasicMaterial({ fog: false }), 512);
    for (const o of [this.arrows, this.lamps, this.pools]) { o.count = 0; o.frustumCulled = false; }
    this.glow.frustumCulled = false;
    this.pools.renderOrder = 2; this.glow.renderOrder = 4;
    this.group.add(this.arrows, this.lamps, this.pools, this.glow);
  }

  setQuality(lite: boolean, detail: Detail, near: number) {
    this.near = near;
    if (lite !== this.lite || detail !== this.detail) { this.lite = lite; this.detail = detail; this.version = -1; }
  }

  private piece(x: number, z: number): Piece {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), key = cx * 4096 + cz;
    let p = this.pieces.get(key);
    if (!p) {
      p = { set: new PoolSet(paintOf(this.lite), this.detail), cx, cz, top: 0, n: 0 };
      this.pieces.set(key, p);
      this.group.add(p.set.root);
    }
    return p;
  }
  /** Puts something small beside the road; `ang` turns its front (+z). */
  private put(part: Part, x: number, y: number, z: number, ang: number) {
    const p = this.piece(x, z);
    p.top = Math.max(p.top, y + 12); p.n++;
    p.set.put(part, x, y, z, Math.cos(ang), Math.sin(ang), ang, { seed: spot(x, z) * 0.98 });
  }

  private rebuild(city: City) {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
    for (const p of this.pieces.values()) { this.group.remove(p.set.root); p.set.dispose(); }
    this.pieces.clear();
    this.walks = [];
    const T = city.terrain, ground = (x: number, z: number) => T.heightAt(x, z), B = new Builder(), P: Spot = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };
    const glows: number[] = [], pools: number[] = [];

    // ---- crossings: how far each road stays away from the middle
    const cut = new Map<number, [number, number]>(), zebra = new Map<number, [boolean, boolean]>();
    for (const seg of city.roads.segs.values()) { cut.set(seg.id, [0, 0]); zebra.set(seg.id, [false, false]); }
    this.ends = { cut, zebra };
    const nodes: { ends: End[]; x: number; y: number; z: number; ring: boolean }[] = [];
    for (const node of city.roads.nodes.values()) {
      if (!node.segs.length || node.outside) continue;
      const ends: End[] = [];
      for (const id of node.segs) {
        const seg = city.roads.segs.get(id);
        if (!seg) continue;
        for (const atA of seg.a === seg.b ? [true, false] : [seg.a === node.id]) {
          city.roads.pos(seg, atA ? Math.min(6, seg.len * 0.4) : seg.len - Math.min(6, seg.len * 0.4), P);
          const ang = Math.atan2(P.z - node.z, P.x - node.x), hw = (ROADS[seg.type]?.width ?? 8) / 2;
          ends.push({ seg, atA, ang, hw, out: hw + paved(seg.type), R: 0, x: 0, y: 0, z: 0, dx: 0, dz: 0 });
        }
      }
      if (!ends.length) continue;
      ends.sort((a, b) => a.ang - b.ang);
      const turn = (a: End, b: End) => { let d = b.ang - a.ang; if (d <= 0) d += Math.PI * 2; return d; };
      if (ends.length === 2 && ends[0]!.seg.type === ends[1]!.seg.type && Math.abs(turn(ends[0]!, ends[1]!) - Math.PI) < 0.12) continue;
      const ring = ends.some((e) => e.seg.type === Road.Ring);
      ends.forEach((e, i) => {
        const most = Math.min(30, e.seg.len * 0.42);
        if (ends.length === 1) { e.R = Math.min(most, e.hw); return; }
        let R = 2.5;
        for (const [o, d] of [[ends[(i + 1) % ends.length]!, turn(e, ends[(i + 1) % ends.length]!)], [ends[(i + ends.length - 1) % ends.length]!, turn(ends[(i + ends.length - 1) % ends.length]!, e)]] as [End, number][]) {
          if (d > Math.PI - 0.05) continue;
          R = Math.max(R, (o.out + e.out * Math.cos(d)) / Math.max(0.2, Math.sin(d)) + (ring ? 1 : 2.2));
        }
        e.R = Math.min(R, most);
      });
      for (const e of ends) {
        cut.get(e.seg.id)![e.atA ? 0 : 1] = e.R;
        zebra.get(e.seg.id)![e.atA ? 0 : 1] = ends.length > 2 && !ring && !!ROADS[e.seg.type]?.zones && e.seg.len > 34;
        city.roads.pos(e.seg, e.atA ? e.R : e.seg.len - e.R, P);
        e.x = P.x; e.y = P.y; e.z = P.z;
        // The same direction as the end of the road itself is drawn with, so that the two fit together without a gap.
        const at = e.atA ? e.R : e.seg.len - e.R, sign = e.atA ? 1 : -1;
        city.roads.pos(e.seg, Math.max(0, at - 1.5), P); const bx = P.x, bz = P.z;
        city.roads.pos(e.seg, Math.min(e.seg.len, at + 1.5), P); const lx = P.x - bx, lz = P.z - bz, ll = Math.hypot(lx, lz) || 1;
        e.dx = (lx / ll) * sign; e.dz = (lz / ll) * sign;
      }
      nodes.push({ ends, x: node.x, y: node.y, z: node.z, ring });
    }

    // ---- the roads themselves
    for (const seg of city.roads.segs.values()) {
      const def = ROADS[seg.type]!, hw = def.width / 2, zones = !!def.zones, side = hw + paved(seg.type), [ra, rb] = cut.get(seg.id)!, [za, zb] = zebra.get(seg.id)!;
      const s0 = ra, s1 = seg.len - rb;
      if (s1 - s0 < 0.5) continue;
      const kind = seg.type + (za ? 100 : 0) + (zb ? 200 : 0), walk = zones ? PAVEMENT : SHOULDER;
      const stops = [s0];
      for (let i = 0; i <= seg.n; i++) { const s = seg.cum[i] as number; if (s > s0 + 1 && s < s1 - 1) stops.push(s); }
      stops.push(s1);
      const across = [-hw, -hw / 2, 0, hw / 2, hw];
      let last: { tar: number[]; left: number[]; right: number[]; buried: boolean; x: number; y: number; z: number; ln: number[]; rn: number[] } | null = null;
      const lifts: Spot[] = [];
      let pillar = 0;
      stops.forEach((s, i) => {
        // The direction across, from the points either side, so bends are smooth.
        city.roads.pos(seg, Math.max(0, s - 1.5), P); const ax = P.x, az = P.z;
        city.roads.pos(seg, Math.min(seg.len, s + 1.5), P); let tx = P.x - ax, tz = P.z - az;
        const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        city.roads.pos(seg, s, P);
        const nx = -tz, nz = tx, x = P.x, z = P.z, deck = P.y, g0 = ground(x, z), lifted = deck > g0 + 0.2, high = lifted && deck > g0 + 1;
        const buried = seg.tunnel && deck < g0 - 1.2, v = s - s0, w = s1 - s;
        const yAt = (vx: number, vz: number) => (lifted || seg.tunnel ? deck : Math.max(ground(vx, vz), g0 - 0.6));
        const row = (offs: number[], lift: number, k: number, up = true) => offs.map((o) => { const vx = x + nx * o, vz = z + nz * o; return B.vert(vx, (up ? yAt(vx, vz) : deck) + lift, vz, k, o, v, w); });
        const cur = {
          tar: row(across, TAR_Y, kind), left: [] as number[], right: [] as number[], buried, x, y: deck, z,
          ln: [x - nx * side, z - nz * side], rn: [x + nx * side, z + nz * side],
        };
        // Kerb, pavement and its outer edge, on both sides.
        for (const sd of [-1, 1]) {
          const at = (o: number, lift: number, k: number, u: number) => { const vx = x + nx * o * sd, vz = z + nz * o * sd; return B.vert(vx, yAt(vx, vz) + lift, vz, k, u, v, w); };
          const top = zones ? PAVE_Y : TAR_Y, list = [at(hw, TAR_Y, KERB, 0), at(hw, top, KERB, 0.2), at(hw, top, KERB, 0.2), at(hw + 0.28, top, KERB, 0.5), at(hw + 0.28, top, walk, hw + 0.28), at(side, top - (zones ? 0 : 0.1), walk, side), at(side, top - (zones ? 0 : 0.1), CONCRETE, 0), at(side + 0.05, -0.9, CONCRETE, 1)];
          if (sd < 0) cur.left = list; else cur.right = list;
        }
        if (seg.tunnel && last && buried !== last.buried) {
          // The mouth of the tunnel: a stone frame round the road.
          const f = buried ? last : cur, ang = Math.atan2(tx, tz), y = f.y;
          for (const sd of [-1, 1]) B.box(f.x + nx * (side + 0.6) * sd, y - 0.5, y + 6.6, f.z + nz * (side + 0.6) * sd, 1, 1.4, ang, CONCRETE);
          B.box(f.x, y + 5.2, y + 7.4, f.z, side + 2, 1.6, ang, CONCRETE); B.box(f.x, y + 7.4, y + 7.9, f.z, side + 2.4, 1.9, ang, KERB);
        }
        if (last && !(buried && last.buried)) {
          for (let k = 0; k < 4; k++) B.quad(last.tar[k]!, cur.tar[k]!, cur.tar[k + 1]!, last.tar[k + 1]!);
          for (let k = 0; k < 8; k += 2) {
            B.quad(last.right[k]!, cur.right[k]!, cur.right[k + 1]!, last.right[k + 1]!);
            B.quad(last.left[k + 1]!, cur.left[k + 1]!, cur.left[k]!, last.left[k]!);
          }
          // Highways have a crash barrier down the middle.
          if (seg.type === Road.Highway && v > 2 && w > 2) this.barrier(B, last, cur, deck);
          if (high) {
            // Bridges: a deck with a painted railing, and pillars.
            for (const [a, b] of [[last.ln, cur.ln], [last.rn, cur.rn]] as [number[], number[]][]) {
              const wall = (lo: number, hi: number, k: number, u0: number, u1: number) => { const v0 = v - Math.hypot(cur.x - last!.x, cur.z - last!.z); B.quad(B.vert(a[0]!, last!.y + lo, a[1]!, k, u0, v0), B.vert(a[0]!, last!.y + hi, a[1]!, k, u1, v0), B.vert(b[0]!, cur.y + hi, b[1]!, k, u1, v), B.vert(b[0]!, cur.y + lo, b[1]!, k, u0, v)); };
              wall(-1.2, 0.55, CONCRETE, 0, 1.7); wall(0.55, 1.6, RAIL, 0, 1.05);
            }
            const u0 = B.vert(last.ln[0]!, last.y - 1.2, last.ln[1]!, CONCRETE), u1 = B.vert(last.rn[0]!, last.y - 1.2, last.rn[1]!, CONCRETE), u2 = B.vert(cur.rn[0]!, cur.y - 1.2, cur.rn[1]!, CONCRETE), u3 = B.vert(cur.ln[0]!, cur.y - 1.2, cur.ln[1]!, CONCRETE);
            B.quad(u0, u1, u2, u3);
            if (++pillar % 6 === 3) { const ang = Math.atan2(tx, tz), low = Math.min(g0, -4) - 0.5; B.box(x, low, deck - 1.1, z, hw * 0.75, 0.9, ang, CONCRETE); B.box(x, deck - 2.2, deck - 1.15, z, side * 0.95, 1.2, ang, CONCRETE); if (g0 < -0.5) B.box(x, low, 0.6, z, hw * 0.75 + 0.8, 1.8, ang, CONCRETE); }
          }
        }
        if (high) lifts.push({ x, y: deck, z, dx: tx, dz: tz }); 
        if ((!high || i === stops.length - 1) && lifts.length) { if (lifts.length > 6) this.arch(lifts, side); lifts.length = 0; }
        last = cur;
      });
      this.furnish(city, seg, s0, s1, hw, side, zones, glows, pools);
      if (zones && s1 - s0 > 12) for (const sd of [-1, 1]) this.walks.push({ seg, s0, s1, off: (hw + 1.15) * sd });
    }

    // ---- the crossings: corners rounded, the pavement running round them
    for (const node of nodes) {
      const n = node.ends.length, g0 = ground(node.x, node.z), lifted = node.y > g0 + 0.2;
      const h = (x: number, z: number, y: number) => (lifted ? y : Math.max(ground(x, z), g0 - 0.6));
      const hub = B.vert(node.x, node.y + TAR_Y, node.z, CROSSING), rim: number[] = [];
      node.ends.forEach((e, i) => {
        const f = node.ends[(i + 1) % n]!, STEPS = n === 1 ? 14 : 7;
        // From the side of one road (at its edge `we`) round to the side of the next.
        const curve = (we: number, wf: number) => {
          const ax = e.x - e.dz * we, az = e.z + e.dx * we, bx = f.x + f.dz * wf, bz = f.z - f.dx * wf, out: [number, number, number][] = [];
          if (n === 1) {
            for (let k = 0; k <= STEPS; k++) { const a = (k / STEPS) * Math.PI, c = Math.cos(a), s = Math.sin(a); const x = e.x - e.dz * we * c - e.dx * we * s, z = e.z + e.dx * we * c - e.dz * we * s; out.push([x, h(x, z, node.y), z]); }
            return out;
          }
          // Where the two edges would meet.
          const det = e.dx * f.dz - e.dz * f.dx;
          let mx = (ax + bx) / 2, mz = (az + bz) / 2;
          if (Math.abs(det) > 0.08) {
            const s = ((ax - bx) * f.dz - (az - bz) * f.dx) / det, t = ((ax - bx) * e.dz - (az - bz) * e.dx) / det;
            if (s > 0 && t > 0 && s < 40 && t < 40) { mx = ax - e.dx * s; mz = az - e.dz * s; }
          }
          for (let k = 0; k <= STEPS; k++) {
            const t = k / STEPS, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t, x = ax * a + mx * b + bx * c, z = az * a + mz * b + bz * c;
            out.push([x, h(x, z, e.y + (f.y - e.y) * t), z]);
          }
          return out;
        };
        const inner = curve(e.hw, f.hw), kerb = curve(e.hw + 0.28, f.hw + 0.28), outer = curve(e.out, f.out), zone = !!ROADS[e.seg.type]?.zones || !!ROADS[f.seg.type]?.zones, top = zone ? PAVE_Y : TAR_Y, k0 = zone ? PAVEMENT : SHOULDER;
        const rows = inner.map((p, k) => {
          const q = kerb[k]!, o = outer[k]!, v = k * 1.6;
          rim.push(B.vert(p[0], p[1] + TAR_Y, p[2], CROSSING));
          return [B.vert(p[0], p[1] + TAR_Y, p[2], KERB, 0, v), B.vert(p[0], p[1] + top, p[2], KERB, 0.2, v), B.vert(p[0], p[1] + top, p[2], KERB, 0.2, v), B.vert(q[0], q[1] + top, q[2], KERB, 0.5, v),
            B.vert(q[0], q[1] + top, q[2], k0, 0, v, 99, 1), B.vert(o[0], o[1] + top, o[2], k0, 1, v, 99, 1), B.vert(o[0], o[1] + top, o[2], CONCRETE), B.vert(o[0], o[1] - 0.9, o[2], CONCRETE)];
        });
        for (let k = 1; k < rows.length; k++) for (let j = 0; j < 8; j += 2) B.quad(rows[k - 1]![j + 1]!, rows[k]![j + 1]!, rows[k]![j]!, rows[k - 1]![j]!);
        // Across the end of the next road, at the same points as the road itself: no gap where the ground isn't level.
        for (const o of [0.5, 0, -0.5]) { const x = f.x + f.dz * f.hw * o, z = f.z - f.dx * f.hw * o; rim.push(B.vert(x, h(x, z, f.y) + TAR_Y, z, CROSSING)); }
      });
      for (let k = 0; k < rim.length; k++) B.tri(hub, rim[(k + 1) % rim.length]!, rim[k]!);
    }

    // The green islands in the middle of roundabouts: a lawn, flowers, a fountain or trees.
    for (const g of city.rings) {
      const y = ground(g.x, g.z), inner = g.r - ROADS[Road.Ring]!.width / 2 - 1.3, r = spot(g.x, g.z);
      B.disc(g.x, y + 0.55, g.z, inner, KERB); B.disc(g.x, y + 0.62, g.z, inner - 0.35, GRASS);
      if (inner > 4 && r < 0.5) {
        const f: Part[] = [{ shape: "cyl", x: 0, y: 0, z: 0, sx: 5, sy: 0.7, sz: 5, color: 0xc9c3b4, surf: Surf.Concrete }, { shape: "cyl", x: 0, y: 0.05, z: 0, sx: 4.3, sy: 0.7, sz: 4.3, color: 0x3fb6d0, surf: Surf.Water }, { shape: "cyl", x: 0, y: 0, z: 0, sx: 0.8, sy: 2.1, sz: 0.8, color: 0xc9c3b4 }, { shape: "cone", x: 0, y: 2, z: 0, sx: 1.2, sy: 2.4, sz: 1.2, color: 0xe6f6fa, surf: Surf.Water }];
        for (const p of f) this.put(p, g.x, y + 0.55, g.z, 0);
      } else this.put({ shape: "leaf", x: 0, y: 0, z: 0, sx: 4.6, sy: 7, sz: 4.6, color: 0x4f9a3e, surf: Surf.Leaves, b: 1 }, g.x, y + 0.5, g.z, r * 6);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, d = inner * 0.72; this.put({ shape: "bush", x: 0, y: 0, z: 0, sx: 1.3, sy: 0.9, sz: 1.3, color: [0xd9485f, 0xf0b63a, 0xe57fb0, 0x4f9a3e][k % 4]!, surf: Surf.Leaves, lod: 1 }, g.x + Math.cos(a) * d, y + 0.55, g.z + Math.sin(a) * d, a); }
    }

    // Arrows on one-way roads, every so often in every lane.
    let na = 0;
    const d = this.dummy;
    for (const seg of city.roads.segs.values()) {
      const def = ROADS[seg.type]!;
      if (!def.oneway || seg.type === Road.Ring) continue;
      for (let s = 16; s < seg.len - 14 && na < 4090; s += 34) {
        city.roads.pos(seg, s, P);
        if (seg.tunnel && P.y < ground(P.x, P.z) - 1.2) continue;
        for (let l = 0; l < def.lanes; l++) {
          const off = -def.width / 2 + 1 + (l + 0.5) * ((def.width - 2) / def.lanes), x = P.x - P.dz * off, z = P.z + P.dx * off;
          d.position.set(x, (P.y > ground(P.x, P.z) + 0.2 || seg.tunnel ? P.y : Math.max(P.y, ground(x, z))) + TAR_Y + 0.03, z);
          d.rotation.set(0, Math.atan2(P.dx, P.dz), 0);
          d.scale.setScalar(def.lanes > 2 ? 0.8 : 1);
          d.updateMatrix();
          this.arrows.setMatrixAt(na++, d.matrix);
        }
      }
    }
    this.arrows.count = na;
    this.arrows.instanceMatrix.needsUpdate = true;

    // Traffic lights: a mast on the right of every road coming into a crossing that has them, its arm over the road.
    this.lampAt = [];
    const traffic = city.traffic;
    (traffic as unknown as { prepare(): void }).prepare();
    for (const [nodeId, ctl] of traffic.ctls) {
      if (!ctl.lights) continue;
      const node = city.roads.nodes.get(nodeId);
      if (!node) continue;
      for (const sid of node.segs) {
        const seg = city.roads.segs.get(sid)!, def = ROADS[seg.type]!, hw = def.width / 2, atA = seg.a === nodeId;
        if ((def.oneway && atA) || this.lampAt.length >= 510) continue;
        const back = (cut.get(sid)?.[atA ? 0 : 1] ?? hw) + 0.4;
        city.roads.pos(seg, atA ? Math.min(seg.len, back) : Math.max(0, seg.len - back), P);
        // Coming in towards the crossing; the right-hand side.
        const dx = atA ? -P.dx : P.dx, dz = atA ? -P.dz : P.dz, x = P.x - dz * (hw + 0.75), z = P.z + dx * (hw + 0.75), ang = Math.atan2(-dx, -dz), arm = Math.min(hw * 0.75, 4.4);
        const y = P.y + PAVE_Y, box = (px: number, py: number, pz: number, sx: number, sy: number, sz: number, color: number): Part => ({ shape: "box", x: px, y: py, z: pz, sx, sy, sz, color });
        // The arm reaches to the driver's left: seen from the front of the light (+z faces the driver) that is +x.
        for (const p of [box(0, 0, 0, 0.26, 6.2, 0.26, 0x3a4149), box(arm / 2, 5.9, 0, arm, 0.18, 0.18, 0x3a4149), box(arm, 5, 0, 0.7, 1.9, 0.4, 0x1c2026), box(arm, 4.94, -0.05, 0.95, 2.05, 0.2, 0xe9e4d4)]) this.put(p, x, y, z, ang);
        const c = Math.cos(ang), s = Math.sin(ang);
        this.lampAt.push({ node: nodeId, seg: sid, x: x + arm * c + 0.28 * s, y: y + 5, z: z - arm * s + 0.28 * c });
      }
    }
    this.lamps.count = this.lampAt.length;

    if (B.idx.length) {
      this.mesh = new THREE.Mesh(B.geometry(), this.mat);
      this.mesh.receiveShadow = true;
      this.group.add(this.mesh);
    }
    for (const p of this.pieces.values()) {
      const half = CHUNK / 2;
      p.set.done(new THREE.Sphere(new THREE.Vector3(p.cx * CHUNK + half, p.top / 2, p.cz * CHUNK + half), Math.hypot(half + 20, half + 20, p.top / 2 + 10)));
    }
    this.glow.geometry.dispose();
    this.glow.geometry = new THREE.BufferGeometry();
    this.glow.geometry.setAttribute("position", new THREE.Float32BufferAttribute(glows, 3));
    if (this.pools.instanceMatrix.count < pools.length / 4) {
      const old = this.pools;
      this.pools = new THREE.InstancedMesh(old.geometry, this.poolMat, Math.ceil(pools.length / 4) + 200);
      this.pools.frustumCulled = false; this.pools.renderOrder = 2;
      this.group.remove(old); old.dispose(); this.group.add(this.pools);
    }
    for (let i = 0; i < pools.length / 4; i++) {
      d.position.set(pools[i * 4]!, pools[i * 4 + 1]!, pools[i * 4 + 2]!); d.rotation.set(0, 0, 0); d.scale.setScalar(pools[i * 4 + 3]!); d.updateMatrix();
      this.pools.setMatrixAt(i, d.matrix);
    }
    this.pools.count = pools.length / 4;
    this.pools.instanceMatrix.needsUpdate = true;
  }

  private barrier(B: Builder, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, _deck: number) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * 0.22, nz = (dx / l) * 0.22;
    const at = (p: { x: number; y: number; z: number }, sd: number, y: number) => B.vert(p.x + nx * sd, p.y + y, p.z + nz * sd, KERB, y, 0);
    for (const sd of [-1, 1]) B.quad(at(a, sd, 0.1), at(a, sd, 1.05), at(b, sd, 1.05), at(b, sd, 0.1));
    B.quad(at(a, -1, 1.05), at(b, -1, 1.05), at(b, 1, 1.05), at(a, 1, 1.05));
  }

  /** Two steel arches over a bridge. */
  private arch(at: Spot[], side: number) {
    let len = 0;
    const cum = [0];
    for (let i = 1; i < at.length; i++) { len += Math.hypot(at[i]!.x - at[i - 1]!.x, at[i]!.z - at[i - 1]!.z); cum.push(len); }
    if (len < 34) return;
    const spans = Math.max(1, Math.round(len / 95)), span = len / spans, rise = Math.min(15, span * 0.17), color = 0xa8392b;
    const where = (s: number) => { let i = 1; while (i < cum.length - 1 && cum[i]! < s) i++; const f = (s - cum[i - 1]!) / Math.max(0.01, cum[i]! - cum[i - 1]!), a = at[i - 1]!, b = at[i]!; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, dx: a.dx, dz: a.dz }; };
    for (let k = 0; k < spans; k++) {
      const n = Math.max(8, Math.round(span / 5));
      for (const sd of [-1, 1]) {
        let old: { x: number; y: number; z: number } | null = null;
        for (let i = 0; i <= n; i++) {
          const t = i / n, p = where((k + t) * span), y = p.y + 0.4 + rise * 4 * t * (1 - t), x = p.x - p.dz * (side + 0.35) * sd, z = p.z + p.dx * (side + 0.35) * sd;
          if (old) {
            const dx = x - old.x, dz = z - old.z, flat = Math.hypot(dx, dz), l = Math.hypot(flat, y - old.y);
            this.put({ shape: "box", x: 0, y: 0, z: 0, sx: 0.7, sy: 0.9, sz: l + 0.2, color, rx: -Math.atan2(y - old.y, flat) }, (x + old.x) / 2, (y + old.y) / 2 - 0.45, (z + old.z) / 2, Math.atan2(dx, dz));
          }
          if (i > 0 && i < n) this.put({ shape: "box", x: 0, y: 0, z: 0, sx: 0.14, sy: y - p.y - 0.3, sz: 0.14, color: 0x7a2a20 }, x, p.y + 0.3, z, 0);
          if (sd > 0 && i > 1 && i < n - 1 && i % 2 === 0 && y - p.y > 6.5) this.put({ shape: "box", x: 0, y: 0, z: 0, sx: side * 2 + 0.7, sy: 0.5, sz: 0.5, color }, p.x, y - 0.3, p.z, Math.atan2(p.dx, p.dz));
          old = { x, y, z };
        }
      }
    }
  }

  /** Lamps, trees, benches and bins along a road. */
  private furnish(city: City, seg: RSeg, s0: number, s1: number, hw: number, side: number, zones: boolean, glows: number[], pools: number[]) {
    const T = city.terrain, P: Spot = { x: 0, y: 0, z: 0, dx: 0, dz: 0 }, L = s1 - s0;
    if (seg.type === Road.Ring || L < 10) return;
    const place = (s: number, off: number) => {
      city.roads.pos(seg, s, P);
      const x = P.x - P.dz * off, z = P.z + P.dx * off, g0 = T.heightAt(P.x, P.z), lifted = P.y > g0 + 0.2;
      return { x, z, y: lifted || seg.tunnel ? P.y : Math.max(T.heightAt(x, z), g0 - 0.6), lifted, buried: seg.tunnel && P.y < g0 - 1.2, face: Math.atan2(P.dz * Math.sign(off), -P.dx * Math.sign(off)) };
    };
    const n = Math.max(1, Math.round(L / 28)), tall = zones ? 6 : 9;
    for (let i = 0; i < n; i++) {
      const s = s0 + ((i + 0.5) / n) * L, sd = i % 2 ? 1 : -1, wide = hw >= 7;
      for (const e of wide && zones ? [sd, -sd] : [sd]) {
        const p = place(s, (hw + 0.7) * e);
        if (p.buried) continue;
        this.put({ shape: "lamp", x: 0, y: 0, z: 0, sx: 1.6, sy: tall, sz: tall * 0.42, color: 0xffffff }, p.x, p.y + (zones ? PAVE_Y : TAR_Y), p.z, p.face);
        const reach = tall * 0.36, lx = p.x + Math.sin(p.face) * reach, lz = p.z + Math.cos(p.face) * reach;
        glows.push(lx, p.y + tall, lz);
        pools.push(lx, p.y + PAVE_Y + 0.12, lz, tall * 2.7);
      }
    }
    if (!zones) return;
    // Trees: a row on the pavement of wide avenues, here and there in the verge of small streets.
    const wide = hw >= 7, m = Math.floor(L / (wide ? 13 : 17));
    for (let i = 0; i < m; i++) for (const e of [-1, 1]) {
      const s = s0 + ((i + 0.5) / m) * L, r = spot(seg.id * 3.7 + i, e * 5.1), r2 = spot(r * 91, i);
      if (r < (wide ? 0.12 : 0.42)) continue;
      const p = place(s, (wide ? hw + 1.25 : side + 1.5) * e);
      if (p.lifted || p.buried || p.y < 0.6) continue;
      const h = (wide ? 6.4 : 5.4) * (0.85 + r2 * 0.3);
      this.put({ shape: "leaf", x: 0, y: 0, z: 0, sx: h * 0.56, sy: h, sz: h * 0.56, color: [0x4f9a3e, 0x5fa542, 0x3f8636][Math.floor(r2 * 3)]!, surf: Surf.Leaves, b: 1 }, p.x, p.y + (wide ? PAVE_Y : 0), p.z, r2 * 6.28);
      if (wide) this.put({ shape: "box", x: 0, y: 0, z: 0, sx: 1.3, sy: 0.06, sz: 1.3, color: 0x4a3a28, surf: Surf.Sand, lod: 1 }, p.x, p.y + PAVE_Y, p.z, p.face);
    }
    const k = Math.floor(L / 24);
    for (let i = 0; i < k; i++) {
      const e = i % 2 ? 1 : -1, r = spot(seg.id * 1.3 + i * 7, 3), p = place(s0 + ((i + 0.2) / k) * L, (hw + 1.45) * e);
      if (p.buried || p.lifted) continue;
      const y = p.y + PAVE_Y;
      if (r < 0.4) this.put({ shape: "bench", x: 0, y: 0, z: 0, sx: 2, sy: 0.9, sz: 0.8, color: 0xffffff, lod: 1 }, p.x, y, p.z, p.face);
      else if (r < 0.65) this.put({ shape: "cyl", x: 0, y: 0, z: 0, sx: 0.55, sy: 0.95, sz: 0.55, color: 0x2f6b3f, lod: 1 }, p.x, y, p.z, p.face);
      else if (r < 0.78) { this.put({ shape: "box", x: 0, y: 0, z: 0, sx: 0.6, sy: 1.3, sz: 0.5, color: 0xd8a018, lod: 1 }, p.x, y, p.z, p.face); }
      else if (r < 0.86) for (const q of [{ shape: "win", x: 0, y: 0, z: 0, sx: 1.5, sy: 2.5, sz: 1.5, color: 0x3f8f5c, surf: Surf.Shop, a: 2.5, b: 1.5, lod: 1 }, { shape: "cyl", x: 0, y: 2.5, z: 0, sx: 2.1, sy: 0.35, sz: 2.1, color: 0x2f6b4a, lod: 1 }] as Part[]) this.put(q, p.x, y, p.z, p.face);
    }
  }

  /** The traffic view: every road coloured from green (free) to red (jammed). */
  private rebuildJam(city: City) {
    if (this.jam) { this.group.remove(this.jam); this.jam.geometry.dispose(); }
    const pos: number[] = [], idx: number[] = [];
    this.jamSegs = [];
    for (const seg of city.roads.segs.values()) {
      const hw = ROADS[seg.type]!.width / 2 + 0.4, start = pos.length / 3;
      for (let i = 0; i <= seg.n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(seg.n, i + 1);
        let tx = seg.px[b]! - seg.px[a]!, tz = seg.pz[b]! - seg.pz[a]!;
        const tl = Math.hypot(tx, tz) || 1;
        tx /= tl; tz /= tl;
        pos.push(seg.px[i]! + tz * hw, seg.py[i]! + 1, seg.pz[i]! - tx * hw, seg.px[i]! - tz * hw, seg.py[i]! + 1, seg.pz[i]! + tx * hw);
        if (i > 0) { const v = start + i * 2; idx.push(v - 2, v, v + 1, v - 2, v + 1, v - 1); }
      }
      this.jamSegs.push({ seg, start, count: (seg.n + 1) * 2 });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
    g.setIndex(idx);
    this.jam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }));
    this.jam.renderOrder = 3;
    this.group.add(this.jam);
  }

  update(city: City, night: number, showJam: boolean, dt: number, eye: THREE.Vector3) {
    if (this.version !== city.roads.version) {
      this.version = city.roads.version;
      this.rebuild(city);
    }
    this.glowMat.opacity = night * 0.9;
    this.poolMat.opacity = night * 0.3;
    this.glow.visible = this.pools.visible = night > 0.02;
    for (const p of this.pieces.values()) {
      const x = Math.max(0, p.cx * CHUNK - eye.x, eye.x - (p.cx + 1) * CHUNK), z = Math.max(0, p.cz * CHUNK - eye.z, eye.z - (p.cz + 1) * CHUNK);
      p.set.view(Math.hypot(x, z, Math.max(0, eye.y - p.top)), this.near, this.near * 0.42);
    }
    // The traffic lights: red at the top, green at the bottom.
    const L = [0xff3a2e, 0x2fe06a, 0xffb52e], Y = [1.5, 0.4, 0.95], d = this.dummy;
    this.lampAt.forEach((l, i) => {
      const s = Math.max(0, city.traffic.light(l.node, l.seg));
      d.position.set(l.x, l.y + Y[s]!, l.z); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix();
      this.lamps.setMatrixAt(i, d.matrix);
      this.lamps.setColorAt(i, this.color.setHex(L[s]!).multiplyScalar(1.6));
    });
    this.lamps.instanceMatrix.needsUpdate = true;
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
    if (showJam) {
      if (!this.jam || this.jamVersion !== city.roads.version) { this.jamVersion = city.roads.version; this.rebuildJam(city); this.jamWait = 0; }
      this.jam!.visible = true;
      this.jamWait -= dt;
      if (this.jamWait <= 0) {
        this.jamWait = 0.8;
        const col = this.jam!.geometry.getAttribute("color") as THREE.BufferAttribute, arr = col.array as Float32Array;
        for (const { seg, start, count } of this.jamSegs) {
          const j = city.traffic.jam(seg), r = Math.min(1, j * 2.2), g = Math.min(1, 2.1 - j * 2.2) * 0.85;
          for (let i = start; i < start + count; i++) { arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = 0.12; }
        }
        col.needsUpdate = true;
      }
    } else if (this.jam) this.jam.visible = false;
  }

  dispose() {
    this.mesh?.geometry.dispose();
    for (const p of this.pieces.values()) p.set.dispose();
    if (this.jam) this.jam.geometry.dispose();
  }
}
