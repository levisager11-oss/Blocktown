// The land, the water and the trees, and the wooden board the whole model stands on, with its little train.
import * as THREE from "three";
import { CELL, ROADS, Zone } from "../sim/defs";
import type { City } from "../sim/city";
import type { Terrain } from "../sim/terrain";
import { lerp, noise2, smoothstep } from "../sim/util";
import { Board } from "./board";
import { paint } from "./paint";
import { Part, Surf } from "./parts";
import { PoolSet, paintOf, spot } from "./pools";
import type { Detail } from "./shapes";

// Colours of the ground (linear), by season: spring, summer, autumn, winter.
const GRASS = [[0.165, 0.27, 0.075], [0.15, 0.24, 0.07], [0.24, 0.235, 0.075], [0.24, 0.24, 0.14]] as const;
const SAND = [0.74, 0.6, 0.36] as const, ROCK = [0.33, 0.31, 0.275] as const, BED = [0.3, 0.29, 0.18] as const;
export const BASE_DEPTH = 16;
// Trees change only when roads or plots do, so their pieces can be bigger: fewer draw calls.
const TREE_CHUNK = 336;

const NOISE = /* glsl */ `
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
float seen(float w) { return 1.0 - smoothstep(0.3, 0.9, w); }
`;

/** Grass like the fibres scattered on a model landscape, sand with ripples, rock in layers, and snow on top. */
function groundPaint(level: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paint, { uLevel: level });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aGround; varying vec2 vGround; varying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = position; vGround = aGround;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vGround; varying vec3 vW; uniform float uSnow, uWet, uLevel, uTime;\n" + NOISE)
      .replace("#include <color_fragment>", `#include <color_fragment>
      {
        vec2 g = vW.xz; float px = length(fwidth(g)) * 0.7, rock = vGround.x, sand = vGround.y, lawn = clamp(1.0 - rock - sand, 0.0, 1.0);
        float big = noise(g * 0.035), mid = noise(g * 0.21 + 9.0), small = noise(g * 1.3) , fibre = noise(g * vec2(6.0, 5.0) + noise(g * 2.0) * 2.0);
        vec3 c = diffuseColor.rgb;
        vec3 grass = c * (0.7 + 0.3 * big + 0.2 * mid) * (1.0 + (small - 0.5) * 0.4 * seen(px * 1.3)) * (1.0 + (fibre - 0.5) * 0.7 * seen(px * 5.0));
        grass = mix(grass, grass * vec3(1.25, 1.06, 0.72), smoothstep(0.55, 0.85, noise(g * 0.06 + 40.0)) * 0.6);
        // Meadow flowers and little stones.
        vec2 k = floor(g * 0.9), o = fract(g * 0.9) - 0.3 - 0.4 * vec2(h2(k + 3.0), h2(k + 8.0)); float r = h2(k + 21.0), dot1 = (1.0 - smoothstep(0.1, 0.17, length(o))) * seen(px * 3.0) * smoothstep(0.5, 0.62, noise(g * 0.05 + 70.0));
        grass = mix(grass, r > 0.9 ? vec3(0.8, 0.7, 0.2) : r > 0.8 ? vec3(0.75, 0.72, 0.68) : r > 0.74 ? vec3(0.6, 0.16, 0.2) : grass, dot1 * (1.0 - uSnow));
        vec3 dune = c * (0.9 + 0.14 * mid + 0.1 * sin(g.x * 1.1 + g.y * 0.5 + noise(g * 0.3) * 6.0) * seen(px * 0.8) + 0.1 * (fibre - 0.5) * seen(px * 5.0));
        float lay = noise(vec2(vW.y * 1.4 + noise(g * 0.12) * 3.0, noise(g * 0.05) * 4.0));
        vec3 stone = c * (0.62 + 0.45 * lay + 0.3 * (small - 0.5) + 0.2 * (fibre - 0.5) * seen(px * 5.0));
        c = grass * lawn + dune * sand + stone * rock;
        // Wet sand at the water's edge.
        c *= 1.0 - 0.32 * smoothstep(0.55, 0.05, vW.y - uLevel);
        float lie = dot(normalize(vNormal), viewMatrix[1].xyz);
        float cover = smoothstep(0.45, 0.8, lie + (small - 0.5) * 0.25) * smoothstep(0.0, 0.5, uSnow * 1.5 - noise(g * 0.12) * 0.5) * smoothstep(uLevel + 0.1, uLevel + 0.7, vW.y);
        c = mix(c, vec3(0.82, 0.87, 0.95) * (0.95 + 0.05 * mid), cover);
        c *= 1.0 - 0.2 * uWet;
        diffuseColor.rgb = c;
      }`);
  };
  m.customProgramCacheKey = () => "ground";
  return m;
}

/** Water like clear resin: you see the bed through it near the shore, and foam where it meets the land. */
function waterPaint(depth: THREE.Texture, size: number, level: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, lights: false, fog: false,
    uniforms: { ...paint, uDepth: { value: depth }, uSize: { value: size }, uLevel: level, uSun: paintSun, uSunCol: paintSunCol },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vW; varying float vTop;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vTop = normal.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      #include <common>
      varying vec3 vW; varying float vTop;
      uniform sampler2D uDepth; uniform float uSize, uLevel, uTime, uNight, uWind, uSnow; uniform vec3 uSkyCol, uSun, uSunCol;
      ${NOISE}
      void main() {
        float px = length(fwidth(vW.xz)) * 0.7;
        vec3 light = uSunCol * max(0.0, uSun.y) * 0.32 + mix(vec3(0.36, 0.38, 0.42), vec3(0.035, 0.05, 0.1), uNight);
        if (vTop < 0.5) {
          // The cut edge at the side of the board.
          float d = clamp((uLevel - vW.y) / 14.0, 0.0, 1.0);
          gl_FragColor = vec4(mix(vec3(0.1, 0.42, 0.45), vec3(0.01, 0.09, 0.16), sqrt(d)) * light * 1.6 + vec3(0.4, 0.55, 0.55) * light * smoothstep(0.05, 0.0, d), 0.86);
        } else {
          float h = texture2D(uDepth, vW.xz / uSize).r, d = max(0.0, uLevel - h);
          vec2 g = vW.xz; float t = uTime * (0.5 + 0.5 * uWind);
          // Small waves, from moving noise.
          vec2 e = vec2(0.6, 0.0); float s1 = seen(px * 0.45), s2 = seen(px * 0.16);
          #define WAVE(p) (noise((p) * 0.42 + vec2(t * 0.35, t * 0.2)) * s1 * 0.5 + noise((p) * 0.13 - vec2(t * 0.12, -t * 0.1)) * 1.4 * s2 + noise((p) * 0.31 + vec2(-t * 0.3, t * 0.16)) * 0.6 * s1)
          float w0 = WAVE(g); vec3 n = normalize(vec3(w0 - WAVE(g + e.xy), 2.6, w0 - WAVE(g + e.yx)));
          vec3 V = normalize(cameraPosition - vW); float fres = 0.03 + 0.97 * pow(1.0 - clamp(dot(V, n), 0.0, 1.0), 5.0);
          vec3 shallow = vec3(0.13, 0.5, 0.47), deep = vec3(0.012, 0.115, 0.2);
          float k = 1.0 - exp(-d * 0.42); vec3 col = mix(shallow, deep, k) * light * 1.5;
          float a = mix(0.3, 0.95, 1.0 - exp(-d * 0.75));
          vec3 R = reflect(-V, n); col = mix(col, uSkyCol * mix(1.0, 0.8, uNight), clamp(fres * 1.1, 0.0, 0.85)); a = mix(a, 1.0, fres);
          float glint = pow(max(0.0, dot(R, uSun)), 260.0) * 3.0 + pow(max(0.0, dot(R, uSun)), 40.0) * 0.16; col += uSunCol * glint * (1.0 - uNight * 0.7); a = min(1.0, a + glint);
          // Foam along the shore, coming and going.
          float line = d * 1.15 + noise(g * 0.35) * 0.55, wave = sin(line * 5.0 - uTime * 0.9 + noise(g * 0.08) * 6.0) * 0.5 + 0.5;
          float foam = smoothstep(1.35, 0.0, line) * smoothstep(0.55, 0.95, wave * 0.75 + noise(g * 1.5 + t) * 0.45) + smoothstep(0.32, 0.12, d);
          foam *= step(0.001, d); col = mix(col, vec3(0.92, 0.96, 0.95) * light * 2.1, clamp(foam, 0.0, 1.0) * 0.8); a = max(a, clamp(foam, 0.0, 1.0) * 0.8);
          // Ice near the shore in deep winter.
          float ice = smoothstep(0.55, 0.9, uSnow) * smoothstep(2.6, 0.8, d + noise(g * 0.2) * 1.2); col = mix(col, vec3(0.75, 0.86, 0.92) * light * 1.9, ice * 0.75); a = max(a, ice * 0.85);
          gl_FragColor = vec4(col, a);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
/** Where the sun (or the moon) is and its colour, for the glitter on the water. */
export const paintSun = { value: new THREE.Vector3(0.4, 0.8, 0.4) };
export const paintSunCol = { value: new THREE.Color(2.7, 2.6, 2.3) };

interface Grove { set: PoolSet; list: number[]; cx: number; cz: number; top: number; key: number }

export class Land {
  group = new THREE.Group();
  mesh: THREE.Mesh;
  water: THREE.Mesh;
  board: Board;
  private terrain: Terrain;
  private colors: THREE.BufferAttribute;
  private level = { value: 0 };
  private painted = -1;
  /** Trees in square pieces of the map, so pieces out of sight are skipped and far ones are drawn simply. */
  private groves: Grove[] = [];
  private roadMask = new Uint8Array(0);
  private lotMask = new Uint8Array(0);
  private townMask = new Uint8Array(0);
  private maskN = 0;
  private roadKey = -1;
  private lotKey = "";
  private treeKey = "";
  private treeWait = 0;
  private depth: THREE.DataTexture;

  constructor(city: City, private lite: boolean, private detail: Detail, private treeShare: number, private near: number) {
    const T = (this.terrain = city.terrain);
    const n = T.n, size = T.size;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array((n + 1) * (n + 1) * 3), uv = new Float32Array((n + 1) * (n + 1) * 2), kind = new Float32Array((n + 1) * (n + 1) * 2);
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const k = j * (n + 1) + i;
        pos[k * 3] = i * CELL;
        pos[k * 3 + 1] = T.h[k]!;
        pos[k * 3 + 2] = j * CELL;
        uv[k * 2] = i / n;
        uv[k * 2 + 1] = j / n;
      }
    const idx = new Uint32Array(n * n * 6);
    let q = 0;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
        // The same split as Terrain.heightAt.
        idx[q++] = a; idx[q++] = c; idx[q++] = b;
        idx[q++] = b; idx[q++] = c; idx[q++] = d;
      }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.colors = new THREE.BufferAttribute(new Float32Array((n + 1) * (n + 1) * 3), 3);
    geo.setAttribute("color", this.colors);
    geo.setAttribute("aGround", new THREE.BufferAttribute(kind, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo, groundPaint(this.level));
    this.mesh.receiveShadow = true;
    this.group.add(this.mesh);

    // How high the ground is, for the water: it is clear where it is shallow.
    const data = new Uint16Array((n + 1) * (n + 1));
    for (let k = 0; k < data.length; k++) data[k] = THREE.DataUtils.toHalfFloat(T.h[k]!);
    this.depth = new THREE.DataTexture(data, n + 1, n + 1, THREE.RedFormat, THREE.HalfFloatType);
    this.depth.magFilter = this.depth.minFilter = THREE.LinearFilter;
    this.depth.needsUpdate = true;
    const box = new THREE.BoxGeometry(size - 0.2, BASE_DEPTH, size - 0.2);
    this.water = new THREE.Mesh(box, waterPaint(this.depth, size, this.level));
    this.water.position.set(size / 2, -BASE_DEPTH / 2, size / 2);
    this.water.renderOrder = 1;
    this.group.add(this.water);

    this.board = new Board(T, city.name, lite);
    this.group.add(this.board.group);
    this.plant();
  }

  private plant() {
    const list = this.terrain.trees, C = TREE_CHUNK, n = Math.ceil(this.terrain.size / C), step = this.treeShare >= 1 ? 1 : Math.max(1, Math.round(1 / this.treeShare));
    for (let k = 0; k < n * n; k++) this.groves.push({ set: new PoolSet(paintOf(this.lite), this.detail), list: [], cx: k % n, cz: Math.floor(k / n), top: 0, key: -1 });
    for (let i = 0; i < list.length; i += step) {
      const t = list[i]!;
      this.groves[Math.min(n - 1, Math.floor(t.z / C)) * n + Math.min(n - 1, Math.floor(t.x / C))]!.list.push(i);
    }
    for (const g of this.groves) this.group.add(g.set.root);
  }

  /** Marks the land under roads (and, separately, under plots) on a fine grid, so trees there can be left out quickly. */
  private masks(city: City) {
    const C = 4, n = Math.ceil(this.terrain.size / C) + 1;
    if (this.maskN !== n) { this.maskN = n; this.roadMask = new Uint8Array(n * n); this.lotMask = new Uint8Array(n * n); this.townMask = new Uint8Array(n * n); this.roadKey = -1; this.lotKey = ""; }
    let changed = false;
    if (this.roadKey !== city.roads.version) {
      this.roadKey = city.roads.version;
      changed = true;
      const m = this.roadMask;
      m.fill(0);
      for (const seg of city.roads.segs.values()) {
        const r = ROADS[seg.type]!.width / 2 + 2.6;
        for (let i = 0; i < seg.n; i++) {
          if (city.roads.deepAt(seg, i) && city.roads.deepAt(seg, i + 1)) continue;
          const ax = seg.px[i]!, az = seg.pz[i]!, bx = seg.px[i + 1]!, bz = seg.pz[i + 1]!;
          const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - r) / C)), x1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + r) / C));
          const z0 = Math.max(0, Math.floor((Math.min(az, bz) - r) / C)), z1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + r) / C));
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          for (let j = z0; j <= z1; j++)
            for (let k = x0; k <= x1; k++) {
              const px = k * C, pz = j * C;
              const f = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
              if (Math.hypot(px - ax - dx * f, pz - az - dz * f) < r) m[j * n + k] = 1;
            }
        }
      }
      // Under roads the drawn ground lies a little lower, so it never shows through the tar.
      const p = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute, arr = p.array as Float32Array, T = this.terrain, W = T.n + 1;
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) arr[(j * W + i) * 3 + 1] = T.h[j * W + i]! - (m[Math.min(n - 1, j * 2) * n + Math.min(n - 1, i * 2)] ? 0.4 : 0);
      p.needsUpdate = true;
    }
    const lk = city.lots.version + ":" + city.footprint + ":" + city.zoneVersion;
    if (lk !== this.lotKey) {
      this.lotKey = lk;
      changed = true;
      const m = this.lotMask, near = new Uint8Array(n * n);
      m.fill(0);
      for (const lot of city.lots.lots.values()) {
        if (!lot.kind && !lot.zone) continue;
        // Land close to a building belongs to the town: people plant gardens there.
        if (lot.kind && lot.zone !== Zone.Industry) near[Math.min(n - 1, Math.round(lot.z / C)) * n + Math.min(n - 1, Math.round(lot.x / C))] = 1;
        const r = Math.hypot(lot.w, lot.d) / 2;
        const x0 = Math.max(0, Math.floor((lot.x - r) / C)), x1 = Math.min(n - 1, Math.ceil((lot.x + r) / C));
        const z0 = Math.max(0, Math.floor((lot.z - r) / C)), z1 = Math.min(n - 1, Math.ceil((lot.z + r) / C));
        const cos = Math.cos(lot.ang), sin = Math.sin(lot.ang);
        for (let j = z0; j <= z1; j++)
          for (let k = x0; k <= x1; k++) {
            const dx = k * C - lot.x, dz = j * C - lot.z;
            const u = dx * cos + dz * sin, v = -dx * sin + dz * cos;
            if (Math.abs(u) <= lot.w / 2 + 1 && Math.abs(v) <= lot.d / 2 + 1) m[j * n + k] = 1;
          }
      }
      // Eight steps (32 m) around every building.
      const R = 8, half = new Uint8Array(n * n), town = this.townMask;
      for (let j = 0; j < n; j++) for (let k = 0, run = -99; k < n + R; k++) { if (k < n && near[j * n + k]) run = k; if (k >= R && k - run <= 2 * R) half[j * n + k - R] = 1; }
      for (let k = 0; k < n; k++) for (let j = 0, run = -99; j < n + R; j++) { if (j < n && half[j * n + k]) run = j; if (j >= R) town[(j - R) * n + k] = j - run <= 2 * R ? 1 : 0; }
    }
    return changed;
  }

  /** Paints the land for the season (the snow on it is painted by the shader). */
  private paint(season: number) {
    const T = this.terrain, n = T.n, col = this.colors.array as Float32Array, g = GRASS[season]!, kinds = this.mesh.geometry.getAttribute("aGround") as THREE.BufferAttribute;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const k = j * (n + 1) + i, x = i * CELL, z = j * CELL, h = T.h[k]!;
        const slope = T.slopeAt(x, z), v = 0.9 + noise2(x / 23, z / 23, 5) * 0.2, forest = T.resourceAt(1, x, z);
        let r: number = g[0] * v * (1 - forest * 0.25), gg = g[1] * v * (1 - forest * 0.22), b = g[2] * v;
        // Higher land is a little paler.
        const high = smoothstep(10, 30, h) * 0.3;
        r = lerp(r, 0.36, high); gg = lerp(gg, 0.4, high); b = lerp(b, 0.17, high);
        const wet = smoothstep(0.2, -1.5, h), sand = smoothstep(2.3, 1.1, h), rock = smoothstep(0.38, 0.6, slope);
        r = lerp(r, SAND[0], sand); gg = lerp(gg, SAND[1], sand); b = lerp(b, SAND[2], sand);
        r = lerp(r, ROCK[0] * v, rock); gg = lerp(gg, ROCK[1] * v, rock); b = lerp(b, ROCK[2] * v, rock);
        col[k * 3] = lerp(r, BED[0], wet); col[k * 3 + 1] = lerp(gg, BED[1], wet); col[k * 3 + 2] = lerp(b, BED[2], wet);
        kinds.setXY(k, rock, sand * (1 - rock));
      }
    this.colors.needsUpdate = true;
    kinds.needsUpdate = true;
  }

  /** Trees under roads and buildings are taken away. */
  private placeTrees(city: City) {
    if (!this.masks(city)) return;
    const T = this.terrain, C = 4, n = this.maskN;
    for (const g of this.groves) {
      // Only pieces where something changed are planted again.
      let key = 7;
      const free = (x: number, z: number) => { const k = Math.min(n - 1, Math.round(z / C)) * n + Math.min(n - 1, Math.round(x / C)); return !this.roadMask[k] && !this.lotMask[k]; };
      const stay: number[] = [];
      for (const ti of g.list) { const t = T.trees[ti]!; if (free(t.x, t.z)) { stay.push(ti); key = (Math.imul(key, 31) + ti) | 0; } }
      // Gardens behind the houses: a tree, a bush or a flower bed here and there on what is left between the plots.
      const yard: number[] = [], every = this.treeShare >= 1 ? 2 : 3;
      const j0 = Math.floor((g.cz * TREE_CHUNK) / C), k0 = Math.floor((g.cx * TREE_CHUNK) / C), size = TREE_CHUNK / C;
      for (let j = Math.ceil(j0 / every) * every; j < Math.min(n - 1, j0 + size); j += every)
        for (let k = Math.ceil(k0 / every) * every; k < Math.min(n - 1, k0 + size); k += every) {
          const at = j * n + k;
          if (!this.townMask[at] || this.roadMask[at] || this.lotMask[at] || spot(k * 1.7, j * 2.3) > 0.5) continue;
          yard.push(at); key = (Math.imul(key, 31) + at) | 0;
        }
      if (key === g.key) continue;
      g.key = key;
      g.set.clear();
      let top = 0;
      const put = (p: Part, x: number, z: number, ang: number, dy = -0.25) => { const y = T.heightAt(x, z); top = Math.max(top, y + p.sy); g.set.put(p, x, y + dy, z, Math.cos(ang), Math.sin(ang), ang, { seed: spot(x, z) * 0.98 }); };
      for (const ti of stay) {
        const t = T.trees[ti]!, r = spot(t.x, t.z), a = (ti * 2.4) % 6.28, s = t.s;
        if (t.kind === 0) { const h = s * (6.4 + r * 2.6); put({ shape: "fir", x: 0, y: 0, z: 0, sx: h * 0.52, sy: h, sz: h * 0.52, color: [0x23603a, 0x2d6b42, 0x1f5434, 0x35703c][Math.floor(r * 4)]!, surf: Surf.Leaves }, t.x, t.z, a); }
        else { const h = s * (5 + r * 1.8), w = h * (0.62 + spot(r, 3) * 0.14); put({ shape: "leaf", x: 0, y: 0, z: 0, sx: w, sy: h, sz: w, color: [0x4f9a3e, 0x3f8636, 0x6aa840, 0x5a9438][Math.floor(r * 4)]!, surf: Surf.Leaves, b: 1 }, t.x, t.z, a); }
        // Undergrowth between the trees, and stones.
        if (this.lite || ti % 3) continue;
        const x = t.x + (r - 0.5) * 7, z = t.z + (spot(t.z, t.x) - 0.5) * 7;
        if (!T.inside(x, z, 3) || !free(x, z) || T.heightAt(x, z) < 1) continue;
        if (T.slopeAt(x, z) > 0.3 || r > 0.86) put({ shape: "bush", x: 0, y: 0, z: 0, sx: 1.2 + r * 1.6, sy: 0.8 + r, sz: 1.6 + r, color: 0x8b867c, surf: Surf.Gravel, lod: 1 }, x, z, a);
        else put({ shape: "bush", x: 0, y: 0, z: 0, sx: 1.6 + r, sy: 1.1 + r * 0.6, sz: 1.6 + r, color: [0x4a8a3a, 0x5f9a44, 0x3f7a34][Math.floor(r * 3)]!, surf: Surf.Leaves, b: r > 0.5 ? 1 : 0, lod: 1 }, x, z, a);
      }
      for (const at of yard) {
        const k = at % n, j = (at - k) / n, r = spot(k + 0.5, j), q = spot(j, k + 0.7), x = (k + (r - 0.5) * 0.9) * C, z = (j + (q - 0.5) * 0.9) * C, a = r * 6.28;
        const h = T.heightAt(x, z);
        if (h < 2.4 || T.slopeAt(x, z) > 0.4) continue;
        if (q < 0.4) { const t = 3.4 + r * 3; put({ shape: "leaf", x: 0, y: 0, z: 0, sx: t * 0.72, sy: t, sz: t * 0.72, color: [0x5c9e42, 0x4a8d3a, 0x74ad48, 0x5f9a3f, 0x86a94b][Math.floor(r * 5)]!, surf: Surf.Leaves, b: 1 }, x, z, a); }
        else if (q < 0.47) { const t = 4.5 + r * 3; put({ shape: "fir", x: 0, y: 0, z: 0, sx: t * 0.48, sy: t, sz: t * 0.48, color: r > 0.5 ? 0x2d6b42 : 0x35703c, surf: Surf.Leaves }, x, z, a); }
        else if (this.lite) continue;
        else if (q < 0.8) { const t = 0.9 + r * 1.1; put({ shape: "bush", x: 0, y: 0, z: 0, sx: t * 1.4, sy: t, sz: t * 1.2, color: [0x5f9a44, 0x4a8a3a, 0x7ba34a][Math.floor(r * 3)]!, surf: Surf.Leaves, b: r > 0.6 ? 1 : 0, lod: 1 }, x, z, a); }
        else for (let i = 0; i < 3; i++) put({ shape: "bush", x: 0, y: 0, z: 0, sx: 0.7, sy: 0.55, sz: 0.7, color: [0xd8584a, 0xf0c94c, 0xe08fb4, 0xf4efe2, 0x9a7fc4][Math.floor((r * 5 + i * 1.7) % 5)]!, surf: Surf.Leaves, lod: 1 }, x + Math.cos(a) * i * 0.8, z + Math.sin(a) * i * 0.8, a, -0.12);
      }
      g.top = top;
      const half = TREE_CHUNK / 2;
      g.set.done(new THREE.Sphere(new THREE.Vector3(g.cx * TREE_CHUNK + half, top / 2, g.cz * TREE_CHUNK + half), Math.hypot(half + 6, half + 6, top / 2 + 8)));
    }
  }

  update(city: City, dt: number, eye: THREE.Vector3) {
    const season = city.weather.season;
    if (season !== this.painted) { this.painted = season; this.paint(season); }
    this.level.value = city.waterLevel;
    this.water.position.y = city.waterLevel - BASE_DEPTH / 2;
    this.treeWait -= dt;
    const tk = city.roads.version + ":" + city.lots.version + ":" + city.footprint + ":" + city.zoneVersion;
    if (tk !== this.treeKey && this.treeWait <= 0) {
      this.treeKey = tk;
      this.treeWait = 0.6;
      this.placeTrees(city);
    }
    for (const g of this.groves) {
      const C = TREE_CHUNK, x = Math.max(0, g.cx * C - eye.x, eye.x - (g.cx + 1) * C), z = Math.max(0, g.cz * C - eye.z, eye.z - (g.cz + 1) * C);
      g.set.view(Math.hypot(x, z, Math.max(0, eye.y - g.top)), this.near, this.near * 0.42);
    }
    this.board.update(dt);
  }

  dispose() {
    for (const g of this.groves) g.set.dispose();
    this.board.dispose();
    this.depth.dispose();
    for (const m of [this.mesh, this.water]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }
}
