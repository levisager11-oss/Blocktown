// Draws the plots and everything standing on them. All buildings are made from a few shapes, each drawn thousands of
// times in one go (pools.ts), and one material paints them all (paint.ts), which keeps big cities fast.
import * as THREE from "three";
import { PLACE_BY_KIND, ZONES, Zone } from "../sim/defs";
import type { City } from "../sim/city";
import { LF, Lot, isZoned } from "../sim/lots";
import { blueprint } from "./blueprints";
import { Part, Surf } from "./parts";
import { Look, PoolSet, paintOf, rgb, spot } from "./pools";
import type { Detail } from "./shapes";

/** Where smoke or steam rises. */
export interface Puff { x: number; y: number; z: number; steam: boolean; size: number }

/** One square piece of the map: its buildings are drawn together and redrawn only when one of them changes. */
class Chunk {
  set: PoolSet;
  lots = new Set<Lot>();
  puffs: Puff[] = [];
  dirty = true;
  sphere = new THREE.Sphere();
  top = 0;
  constructor(readonly cx: number, readonly cz: number, lite: boolean, detail: Detail) { this.set = new PoolSet(paintOf(lite), detail); }
}
// Pieces of 336 m: smaller ones meant more draw calls than the skipped pieces saved (measured on a phone, CPU slowed 4x).
const CHUNK = 336;
const SLAB: Record<string, [number, Surf]> = { r: [0x7fae52, Surf.Grass], c: [0xbdb6a8, Surf.Paving], o: [0xb8bab9, Surf.Paving], i: [0x8f8b83, Surf.Asphalt] };
const FARM_SLAB: [number, Surf][] = [[0x9a7c4a, Surf.Sand], [0x6f8f49, Surf.Grass], [0x8a8176, Surf.Gravel], [0x857c70, Surf.Gravel]];
const CHAR = rgb(0x2a2624), DUST = rgb(0x8f877a);
const POLE = 0xc9a24a, DECK = 0x9a7446, NET = 0x4f8a5c, CRANE = 0xe9b21f;

/** The scaffolding round a building that is going up, and its crane. `w`, `d`: the size of the walls; `now`, `full`: heights. */
function site(w: number, d: number, cx: number, cz: number, now: number, full: number, seed: number): Part[] {
  const o: Part[] = [], x0 = cx - w / 2 - 0.5, x1 = cx + w / 2 + 0.5, z0 = cz - d / 2 - 0.5, z1 = cz + d / 2 + 0.5;
  const top = Math.min(full, now + 3) + 1, nx = Math.max(2, Math.round(w / 3.2) + 1), nz = Math.max(2, Math.round(d / 3.2) + 1);
  const pole = (x: number, z: number) => o.push({ shape: "box", x, y: 0, z, sx: 0.16, sy: top, sz: 0.16, color: POLE });
  for (let i = 0; i < nx; i++) { const x = x0 + ((x1 - x0) * i) / (nx - 1); pole(x, z0); pole(x, z1); }
  for (let i = 1; i < nz - 1; i++) { const z = z0 + ((z1 - z0) * i) / (nz - 1); pole(x0, z); pole(x1, z); }
  for (let y = 2.4; y < top; y += 2.9) {
    for (const z of [z0, z1]) o.push({ shape: "box", x: cx, y, z, sx: x1 - x0, sy: 0.14, sz: 0.75, color: DECK, surf: Surf.Planks }, { shape: "box", x: cx, y: y + 1, z: z + (z === z0 ? -0.3 : 0.3), sx: x1 - x0, sy: 0.08, sz: 0.08, color: POLE, lod: 1 });
    for (const x of [x0, x1]) o.push({ shape: "box", x, y, z: cz, sx: 0.75, sy: 0.14, sz: z1 - z0, color: DECK, surf: Surf.Planks });
  }
  // Green netting on one side, a heap of sand, a stack of bricks and two builders.
  o.push({ shape: "box", x: cx, y: 0.6, z: z0 - 0.4, sx: x1 - x0, sy: Math.max(0.5, top - 1.4), sz: 0.05, color: NET, surf: Surf.Stripes, a: 0.25 });
  o.push({ shape: "cone", x: x1 - 1, y: 0, z: z1 + 1.3, sx: 2.2, sy: 1, sz: 2.2, color: 0xd9bf82, surf: Surf.Sand }, { shape: "box", x: x0 + 1.4, y: 0, z: z1 + 1.2, sx: 1.5, sy: 0.9, sz: 1, color: 0xb35a3c, surf: Surf.Brick });
  for (let i = 0; i < 3; i++) o.push({ shape: "person", x: cx + (i - 1) * w * 0.3, y: i === 1 && top > 4 ? 2.55 : 0.1, z: z1 + (i === 1 && top > 4 ? 0 : 0.9), sx: 1.05, sy: 1.9, sz: 1.05, color: [0xe8762a, 0xe9c12a, 0xe8762a][i] as number, surf: Surf.Person, ry: seed * 9 + i * 2, lod: 1 });
  if (full > 13) {
    // A tower crane beside the tall ones, its arm a little different every time.
    const h = Math.max(full + 7, 20), x = x0 + 0.6, z = z0 + 0.6, a = seed * 6.28 + now * 0.22, L = Math.min(22, 10 + full * 0.25);
    o.push({ shape: "box", x, y: 0, z, sx: 0.95, sy: h, sz: 0.95, color: CRANE, surf: Surf.Stripes, a: 0.7 }, { shape: "box", x, y: h, z, sx: 1.4, sy: 1.6, sz: 1.4, color: CRANE });
    const at = (r: number, y: number, sx: number, sy: number, sz: number, color: number, surf?: Surf) => o.push({ shape: "box", x: x + Math.cos(a) * r, y, z: z - Math.sin(a) * r, sx, sy, sz, color, ry: a, surf });
    at(L / 2 - 2, h + 1.6, L + 4, 0.7, 0.7, CRANE, Surf.Stripes); at(-4, h + 0.8, 2, 1.5, 1.4, 0x6c7278); at(L * 0.62, h - 5, 0.09, 6.6, 0.09, 0x2c323b); at(L * 0.62, h - 5.6, 1.8, 0.6, 0.8, 0xb35a3c, Surf.Brick);
  }
  return o;
}

export class LotsMesh {
  group = new THREE.Group();
  /** How high the building on each plot is, for clicking on it. */
  heights = new Map<number, number>();
  /** Buildings that were just finished, with how long ago: they bounce once. */
  pops = new Map<number, number>();
  /** Called when a building is finished (for a puff of dust and a sound). */
  onFinished: (lot: Lot) => void = () => {};
  /** How finely things are drawn: simple paint and shapes for weak phones, and how far away small things still show. */
  private lite = false;
  private detail: Detail = 1;
  private near = 650;
  private chunks = new Map<number, Chunk>();
  private sig = new Map<number, number>();
  private where = new Map<number, Chunk>();
  private wait = 0;
  private cache = new Map<string, Part[]>();
  private sizes = new WeakMap<Part[], { w: number; d: number; x: number; z: number; h: number }>();
  private showEmpty = false;

  /** Sets how finely things are drawn; everything is drawn anew. */
  setQuality(lite: boolean, detail: Detail, near: number) {
    this.near = near;
    if (lite === this.lite && detail === this.detail) return;
    this.lite = lite; this.detail = detail;
    this.refresh();
  }

  /** The parts of a building (also used for the pictures in the build menu). */
  parts(lot: { kind: number; level: number; variant: number; w: number; d: number }): Part[] {
    const key = lot.kind + ":" + lot.level + ":" + lot.variant + ":" + lot.w + ":" + lot.d;
    let p = this.cache.get(key);
    if (!p) {
      p = blueprint(lot.kind, lot.level, lot.variant, lot.w, lot.d);
      if (this.cache.size > 6000) this.cache.clear();
      this.cache.set(key, p);
    }
    return p;
  }

  /** The size of a building's walls (for its scaffolding) and its height. */
  private size(parts: Part[]) {
    let s = this.sizes.get(parts);
    if (!s) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h = 0;
      for (const p of parts) {
        if (p.lod) continue;
        h = Math.max(h, p.y + p.sy);
        if (p.sy < 2.2 || p.sx < 1.6 || p.sz < 1.6 || p.surf === Surf.Leaves) continue;
        const c = Math.abs(Math.cos(p.ry ?? 0)), t = Math.abs(Math.sin(p.ry ?? 0)), hx = (p.sx * c + p.sz * t) / 2, hz = (p.sx * t + p.sz * c) / 2;
        x0 = Math.min(x0, p.x - hx); x1 = Math.max(x1, p.x + hx); z0 = Math.min(z0, p.z - hz); z1 = Math.max(z1, p.z + hz);
      }
      if (x1 < x0) { x0 = z0 = -3; x1 = z1 = 3; }
      s = { w: x1 - x0, d: z1 - z0, x: (x0 + x1) / 2, z: (z0 + z1) / 2, h };
      this.sizes.set(parts, s);
    }
    return s;
  }

  private chunkOf(lot: Lot): Chunk {
    const cx = Math.floor(lot.x / CHUNK), cz = Math.floor(lot.z / CHUNK), key = cx * 4096 + cz;
    let c = this.chunks.get(key);
    if (!c) {
      c = new Chunk(cx, cz, this.lite, this.detail);
      this.chunks.set(key, c);
      this.group.add(c.set.root);
    }
    return c;
  }

  /** A number that changes whenever what stands on a plot looks different. */
  private signature(lot: Lot): number {
    const f = lot.flags & (LF.Abandoned | LF.Burnt);
    const built = lot.kind ? Math.round(lot.built * 20) : 0;
    return ((((lot.kind * 4 + lot.level) * 256 + lot.variant) * 16 + lot.zone) * 32 + built) * 4 + (f ? (f & LF.Burnt ? 2 : 1) : 0);
  }

  private rebuildChunk(chunk: Chunk) {
    chunk.dirty = false;
    chunk.puffs.length = 0;
    const set = chunk.set;
    set.clear();
    const slab: Part = { shape: "box", x: 0, y: -5, z: 0, sx: 1, sy: 5.14, sz: 1, color: 0 };
    let top = 0;
    for (const lot of chunk.lots) {
      // Rotation by -ang turns the plot's own space into the world.
      const ang = -lot.ang, cos = Math.cos(ang), sin = Math.sin(ang), seed = spot(lot.x, lot.z) * 0.98;
      const look: Look = { seed };
      const put = (p: Part, sy = p.sy, wide = 1, tall = 1) => set.put(p, lot.x, lot.y, lot.z, cos, sin, ang, look, sy, wide, tall);
      if (!lot.kind) {
        if (!lot.zone && !this.showEmpty) continue;
        slab.sx = lot.w - 1; slab.sz = lot.d - 1; slab.sy = 5.1; slab.surf = lot.zone ? Surf.Plot : Surf.Paint; slab.b = 0;
        slab.color = lot.zone ? (ZONES[lot.zone]?.color ?? 0xaaaaaa) : 0xe9e9e4;
        put(slab);
        continue;
      }
      const zoned = isZoned(lot);
      slab.sx = lot.w - 0.3; slab.sz = lot.d - 0.3; slab.sy = 5.14; slab.b = 0;
      if (zoned) {
        const s = lot.kind >= Zone.Farm ? FARM_SLAB[lot.kind - Zone.Farm] : SLAB[ZONES[lot.kind]?.group ?? "r"];
        [slab.color, slab.surf] = s ?? [0x9a9a92, Surf.Paving];
        if (lot.kind === Zone.ResLow) slab.b = 1;
      } else {
        const def = PLACE_BY_KIND.get(lot.kind);
        [slab.color, slab.surf] = def?.landmark ? [0xcdc3ad, Surf.Paving] : def?.cat === "parks" ? [0x76ab4d, Surf.Grass] : [0xbab5a8, Surf.Paving];
      }
      put(slab);
      const burnt = (lot.flags & LF.Burnt) !== 0, empty = (lot.flags & LF.Abandoned) !== 0, parts = this.parts(lot), size = this.size(parts);
      let height = 0;
      if (lot.built < 1 && !burnt) {
        // Going up: walls first, floor by floor, behind scaffolding; roofs and small things come at the end.
        const cut = Math.max(0.5, (size.h + 1) * Math.min(1, lot.built * 1.06));
        look.seed = seed + 1;
        for (const p of parts) {
          if (p.y >= cut || (p.lod && lot.built < 0.9)) continue;
          const whole = p.y + p.sy <= cut, solid = p.shape === "box" || p.shape === "win" || p.shape === "cyl";
          if (!whole && (!solid || p.rx || p.rz)) continue;
          put(p, whole ? p.sy : cut - p.y);
        }
        look.seed = seed;
        if (size.h > 3) for (const p of site(size.w, size.d, size.x, size.z, cut, size.h, seed)) put(p);
        height = cut;
      } else if (burnt) {
        // A ruin: blackened walls of uneven height, no roof.
        look.seed = seed + 2; look.mix = CHAR; look.amount = 0.8; look.dark = 0.7;
        const cut = size.h * 0.5;
        for (const p of parts) {
          if (p.lod || p.y > cut || (p.shape !== "box" && p.shape !== "win" && p.shape !== "cyl") || p.rx || p.rz || p.surf === Surf.Leaves) continue;
          put(p, Math.min(p.sy, Math.max(0.3, (cut - p.y) * (0.6 + 0.8 * spot(p.x, p.z)))));
        }
        for (let i = 0; i < 5; i++) put({ shape: "box", x: size.x + (spot(i, seed) - 0.5) * size.w, y: 0, z: size.z + (spot(seed, i) - 0.5) * size.d, sx: 1.6, sy: 0.7, sz: 0.5, color: 0x3a332e, ry: i * 1.7, rz: 0.3 });
        height = cut;
      } else {
        if (empty) { look.seed = seed + 2; look.mix = DUST; look.amount = 0.35; look.dark = 0.8; }
        // Just finished: a little bounce, up past full height and back.
        const pop = this.pops.get(lot.id), k = pop === undefined ? 0 : Math.sin(Math.min(1, pop / 0.5) * Math.PI), tall = 1 + 0.12 * k, wide = 1 - 0.04 * k;
        for (const p of parts) {
          if (p.tag && !empty) continue;
          if (empty && (p.shape === "person" || p.shape === "car" || p.shape === "hatch" || p.shape === "van")) continue;
          put(p, p.sy * tall, wide, tall);
          if (p.puff && !empty) chunk.puffs.push({ x: lot.x + p.x * cos + p.z * sin, y: lot.y + p.y + p.sy, z: lot.z - p.x * sin + p.z * cos, steam: p.puff === "steam", size: Math.max(0.8, p.sx) });
        }
        height = size.h * tall;
      }
      this.heights.set(lot.id, height);
      top = Math.max(top, lot.y + height);
    }
    const half = CHUNK / 2;
    chunk.top = top;
    chunk.sphere.center.set(chunk.cx * CHUNK + half, top / 2, chunk.cz * CHUNK + half);
    chunk.sphere.radius = Math.hypot(half + 60, half + 60, top / 2 + 10);
    set.done(chunk.sphere);
  }

  update(city: City, eye: THREE.Vector3, showEmpty: boolean, dt: number) {
    // Bouncing buildings are redrawn every frame until they settle.
    for (const [id, t] of this.pops) {
      const lot = city.lots.lots.get(id), c = this.where.get(id);
      if (c) c.dirty = true;
      if (!lot || t > 0.5) this.pops.delete(id); else this.pops.set(id, t + dt);
    }
    this.wait -= dt;
    if (showEmpty !== this.showEmpty) {
      this.showEmpty = showEmpty;
      for (const c of this.chunks.values()) c.dirty = true;
      this.wait = 0;
    }
    if (this.wait <= 0) {
      this.wait = 0.15;
      this.scan(city);
    }
    for (const c of this.chunks.values()) {
      if (c.dirty) this.rebuildChunk(c);
      const x = Math.max(0, c.cx * CHUNK - eye.x, eye.x - (c.cx + 1) * CHUNK), z = Math.max(0, c.cz * CHUNK - eye.z, eye.z - (c.cz + 1) * CHUNK), y = Math.max(0, eye.y - c.top);
      c.set.view(Math.hypot(x, y, z), this.near, this.near * 0.42);
    }
  }

  /** Calls back for every chimney near a spot. */
  puffs(x: number, z: number, r: number, use: (p: Puff) => void) {
    for (const c of this.chunks.values()) {
      if (!c.puffs.length || Math.abs(c.sphere.center.x - x) > r + CHUNK / 2 || Math.abs(c.sphere.center.z - z) > r + CHUNK / 2) continue;
      for (const p of c.puffs) use(p);
    }
  }

  /** Finds the plots that changed, and marks their pieces of map for redrawing. */
  private scan(city: City) {
    const seen = new Set<number>();
    for (const lot of city.lots.lots.values()) {
      seen.add(lot.id);
      const sig = this.signature(lot);
      const before = this.sig.get(lot.id);
      if (before === sig) continue;
      // Just finished: bounce and puff.
      const was = before === undefined ? 0 : (before >> 2) & 31;
      if (was > 0 && was < 20 && lot.kind && lot.built >= 1) {
        this.pops.set(lot.id, 0);
        this.onFinished(lot);
      }
      this.sig.set(lot.id, sig);
      let c = this.where.get(lot.id);
      if (!c) {
        c = this.chunkOf(lot);
        c.lots.add(lot);
        this.where.set(lot.id, c);
      } else if (!c.lots.has(lot)) {
        // The same number, a different plot (after loading): start afresh.
        c.lots.delete([...c.lots].find((l) => l.id === lot.id)!);
        c.lots.add(lot);
      }
      c.dirty = true;
    }
    if (seen.size !== this.sig.size) {
      for (const id of [...this.sig.keys()]) {
        if (seen.has(id)) continue;
        this.sig.delete(id);
        this.heights.delete(id);
        const c = this.where.get(id);
        this.where.delete(id);
        if (c) { for (const l of c.lots) if (l.id === id) { c.lots.delete(l); break; } c.dirty = true; }
      }
    }
  }

  /** A new city: forget everything. */
  refresh() {
    for (const c of this.chunks.values()) {
      this.group.remove(c.set.root);
      c.set.dispose();
    }
    this.chunks.clear();
    this.sig.clear();
    this.where.clear();
    this.heights.clear();
    this.pops.clear();
    this.wait = 0;
  }
}
