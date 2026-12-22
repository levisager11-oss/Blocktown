// The box of parts the buildings are made from: walls, roofs, balconies, gardens, signs, little people.
// Plot space: x along the road, z from the back (-) to the road (+), y up. The front faces +z.
import { Part, Shape, Surf } from "../parts";

export type Out = Part[];
export type Rand = () => number;

// ---------------------------------------------------------------- randomness
/** A tiny seeded random number generator (same seed, same numbers). */
export function mulberry32(seed: number): Rand {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T>(r: Rand, list: readonly T[]): T => list[Math.floor(r() * list.length) % list.length] as T;
export const range = (r: Rand, a: number, b: number) => a + (b - a) * r();
/** The list in a random order (does not change the original). */
export function shuffled<T>(r: Rand, list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i] as T; a[i] = a[j] as T; a[j] = t; }
  return a;
}

// ---------------------------------------------------------------- colours
export const WALL_HOME = [0xf3e4c4, 0xf5efe2, 0xeecb9f, 0xc9dbe4, 0xe8c9c4, 0xd9e2bd, 0xf0d98f, 0xe2b48c, 0xd8d3c8];
export const ROOF_HOME = [0xb04a32, 0x9c3f2e, 0xc0623c, 0x5b4a42, 0x465062, 0x7a4434];
export const BRICKS = [0xa8503a, 0xb7664a, 0x8f4536, 0xc08058, 0x9a5b48];
export const GREENS = [0x4f9a3e, 0x3f8636, 0x6aa840, 0x2f7434, 0x7fb04a];
export const PINES = [0x23603a, 0x2d6b42, 0x1f5434];
export const FLOWERS = [0xd9485f, 0xf0b63a, 0xe57fb0, 0xf2f0e6, 0x9a5fc0];
export const WHITE = 0xf2f0ea, DARK = 0x2c323b, GREY = 0x9ba1a6, CONCRETE = 0xb3b2ab, ASPHALT = 0x4d5157, STEEL = 0x757f89, WOOD = 0x8a5a34, CHROME = 0xc9ced4;
export const LAWN = 0x79ac4c, PAVE = 0xcfc7b6, SANDY = 0xe4cf9c;
export const APT = [0xeadfca, 0xd9bd97, 0xc3d2de, 0xe3bfae, 0xc7d1b4, 0xf0e8d8, 0xd6c6a4];
export const SHOP = [0xd8432f, 0xe9a227, 0x2f8fc0, 0x3f9c58, 0xc7467f, 0x7650b8, 0x1f9c93];
export const COM_GLASS = [0x3f86b0, 0x2f7596, 0x37898a, 0x5a9fb4, 0x7a93a8, 0x9a7f52];
export const CAR_COLORS = [0xc8372d, 0x2f6fc4, 0xe8b72c, 0xefefec, 0x2a2d33, 0x3f9a5c, 0x8d959e, 0x7f3f9c, 0xdc6b25];
export const CLOTHES = [0xd8432f, 0x2f6fc4, 0xe9b83a, 0xf2efe6, 0x3f9c58, 0xc7467f, 0x38404c, 0x8a5fc4, 0xe07a2f, 0x7fb6d6];

// ---------------------------------------------------------------- putting parts down
export interface Opt { ry?: number; rx?: number; rz?: number; surf?: Surf; a?: number; b?: number; lod?: 1 | 2; tag?: Part["tag"]; puff?: Part["puff"] }
export function add(o: Out, shape: Shape, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, t?: Opt): void {
  o.push({ shape, x, y, z, sx, sy, sz, color, ...t });
}
export const box = (o: Out, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number, t?: Opt) => add(o, "box", x, y, z, sx, sy, sz, c, t);
export const cyl = (o: Out, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number, t?: Opt) => add(o, "cyl", x, y, z, sx, sy, sz, c, t);
export const cone = (o: Out, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number, t?: Opt) => add(o, "cone", x, y, z, sx, sy, sz, c, t);
export const dome = (o: Out, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number, t?: Opt) => add(o, "dome", x, y, z, sx, sy, sz, c, t);
export const ball = (o: Out, x: number, y: number, z: number, s: number, c: number, t?: Opt) => add(o, "ball", x, y, z, s, s, s, c, t);
/** A block whose sides are painted with windows. */
export const wall = (o: Out, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number, surf: Surf, a = 3, b = 2.4, t?: Opt) => add(o, "win", x, y, z, sx, sy, sz, c, { surf, a, b, ...t });
/** A pitched roof; the ridge runs along z when alongZ is true. */
export function roof(o: Out, shape: "gable" | "hip" | "pyramid" | "barrel", x: number, y: number, z: number, lenX: number, h: number, lenZ: number, c: number, alongZ = false, t?: Opt): void {
  const opt = { surf: Surf.Tiles, ...t };
  if (alongZ) add(o, shape, x, y, z, lenZ, h, lenX, c, { ry: Math.PI / 2, ...opt }); else add(o, shape, x, y, z, lenX, h, lenZ, c, opt);
}
/** Something flat on the ground: a lawn, paving, a car park. */
export const patch = (o: Out, x: number, z: number, sx: number, sz: number, c: number, surf: Surf = Surf.Paving, t?: Opt & { y?: number; h?: number }) => box(o, x, t?.y ?? 0, z, sx, t?.h ?? 0.12, sz, c, { surf, ry: t?.ry, a: t?.a, b: t?.b, lod: t?.lod });

// ---------------------------------------------------------------- plants
export function tree(o: Out, r: Rand, x: number, z: number, s = 1, y = 0, lod?: 1 | 2): void {
  const h = range(r, 4.6, 6) * s, w = range(r, 3, 3.8) * s;
  add(o, "leaf", x, y, z, w, h, w * range(r, 0.9, 1.1), pick(r, GREENS), { ry: r() * 6.28, surf: Surf.Leaves, b: 1, lod });
}
/** A slim, tall tree (a poplar or a cypress). */
export const poplar = (o: Out, r: Rand, x: number, z: number, h = 6, y = 0, lod?: 1 | 2) => add(o, "leaf", x, y, z, h * 0.3, h, h * 0.3, pick(r, [0x3f7a38, 0x4f8a3c]), { ry: r() * 6.28, surf: Surf.Leaves, b: r() < 0.5 ? 1 : 0, lod });
export const pine = (o: Out, r: Rand, x: number, z: number, s = 1, y = 0) => add(o, "fir", x, y, z, 3.4 * s, 6.6 * s, 3.4 * s, pick(r, PINES), { ry: r() * 6.28, surf: Surf.Leaves });
export const bush = (o: Out, r: Rand, x: number, z: number, s = 1, y = 0, lod: 1 | 2 | undefined = 1) => add(o, "bush", x, y, z, 1.5 * s, 1.25 * s, 1.5 * s, pick(r, GREENS), { ry: r() * 6.28, surf: Surf.Leaves, lod });
export const hedge = (o: Out, r: Rand, x: number, z: number, sx: number, sz: number, h = 1, y = 0, lod: 1 | 2 | undefined = undefined) => box(o, x, y, z, sx, h * range(r, 0.92, 1.05), sz, pick(r, [0x3f7a34, 0x4a8a3a, 0x36702f]), { surf: Surf.Leaves, lod });
/** A bed of flowers. */
export function flowers(o: Out, r: Rand, x: number, z: number, sx: number, sz: number, y = 0): void {
  box(o, x, y, z, sx, 0.3, sz, 0x4a7f38, { surf: Surf.Leaves, lod: 1 });
  const n = Math.max(2, Math.round((sx + sz) * 0.9));
  for (let i = 0; i < n; i++) add(o, "bush", x + range(r, -0.42, 0.42) * sx, y + 0.15, z + range(r, -0.42, 0.42) * sz, 0.5, 0.45, 0.5, pick(r, FLOWERS), { surf: Surf.Leaves, lod: 2 });
}
export function planter(o: Out, r: Rand, x: number, y: number, z: number, sx: number, sz: number, c = 0xb9b3a6, lod: 1 | 2 = 1): void {
  box(o, x, y, z, sx, 0.55, sz, c, { lod });
  const n = Math.max(1, Math.round(Math.max(sx, sz) / 1.1));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; add(o, "bush", x + (sx > sz ? t * sx : 0), y + 0.4, z + (sx > sz ? 0 : t * sz), 1.1, 1, 1.1, pick(r, GREENS), { surf: Surf.Leaves, lod }); }
}

// ---------------------------------------------------------------- people and vehicles
export const person = (o: Out, r: Rand, x: number, z: number, y = 0, ry = r() * 6.28, lod: 1 | 2 = 2) => add(o, "person", x, y, z, 1.05, range(r, 1.75, 2.1), 1.05, pick(r, CLOTHES), { ry, surf: Surf.Person, lod });
/** A parked car (or van), standing along z when alongZ is true. */
export function car(o: Out, r: Rand, x: number, y: number, z: number, alongZ: boolean, c = pick(r, CAR_COLORS), shape: "car" | "hatch" | "van" = r() < 0.15 ? "van" : r() < 0.45 ? "hatch" : "car", lod: 1 | 2 | undefined = 1): void {
  const ry = (alongZ ? 0 : Math.PI / 2) + (r() < 0.5 ? 0 : Math.PI);
  add(o, shape, x, y, z, 1.9, shape === "van" ? 2.2 : shape === "hatch" ? 1.66 : 1.52, shape === "van" ? 4.6 : shape === "hatch" ? 3.7 : 4.1, c, { ry, lod });
}

// ---------------------------------------------------------------- bits of buildings
/** A flat roof with a raised rim. */
export const flat = (o: Out, x: number, y: number, z: number, sx: number, sz: number, c: number, h = 0.55) => box(o, x, y, z, sx, h, sz, c, { surf: Surf.FlatRoof });
export const pane = (o: Out, x: number, y: number, z: number, w: number, h: number, dark = false, t?: Opt) => box(o, x, y, z, w, h, 0.14, 0x5a7f96, { surf: Surf.Pane, a: 0.75, b: dark ? 1 : 0, ...t });
export function door(o: Out, x: number, y: number, z: number, c: number, w = 1.15, h = 2.1): void {
  box(o, x, y, z, w + 0.35, h + 0.2, 0.1, WHITE, { lod: 1 });
  box(o, x, y, z + 0.04, w, h, 0.12, c, { surf: Surf.Planks });
}
export const sign = (o: Out, x: number, y: number, z: number, w: number, h: number, c: number, t?: Opt) => box(o, x, y, z, w, h, 0.22, c, { surf: Surf.Sign, ...t });
/** A sloping, striped awning over a shop front. */
export const awning = (o: Out, x: number, y: number, z: number, w: number, c: number, depth = 1.5, striped = true) => add(o, "shed", x, y, z + depth / 2, w, 0.75, depth, c, { surf: striped ? Surf.Stripes : Surf.Paint, a: 0.9 });
/** A balcony on the front (dir 0), right (1), back (2) or left (3) side of a wall that stands at (x, z). */
export function balcony(o: Out, r: Rand, x: number, y: number, z: number, w: number, dir: 0 | 1 | 2 | 3, slab: number, rail: number, depth = 1.15, glass = false): void {
  const ry = [0, Math.PI / 2, Math.PI, -Math.PI / 2][dir] as number, sin = Math.sin(ry), cos = Math.cos(ry);
  const at = (dx: number, dz: number): [number, number] => [x + dx * cos + dz * sin, z - dx * sin + dz * cos];
  const [bx, bz] = at(0, depth / 2), [fx, fz] = at(0, depth);
  box(o, bx, y - 0.2, bz, w, 0.2, depth, slab, { ry, lod: 1 });
  box(o, fx, y, fz, w, 0.95, 0.09, rail, { ry, lod: 1, surf: glass ? Surf.Paint : Surf.Stripes, a: 0.35 });
  if (r() < 0.28) { const [px, pz] = at(range(r, -0.3, 0.3) * w, depth * 0.8); box(o, px, y + 0.75, pz, Math.min(1.6, w * 0.5), 0.5, 0.35, pick(r, [...FLOWERS, 0x4f9a3e]), { ry, surf: Surf.Leaves, lod: 2 }); }
  else if (r() < 0.12) { const [px, pz] = at(range(r, -0.3, 0.3) * w, depth * 0.45); person(o, r, px, pz, y, ry); }
}
/** Things on a flat roof of sx by sz: air conditioning, a stair house, tanks, aerials, or a garden. */
export function roofGear(o: Out, r: Rand, x: number, y: number, z: number, sx: number, sz: number, style: "gear" | "garden" | "tank" | "solar" | "pool" = pick(r, ["gear", "gear", "garden", "tank", "solar"] as const)): void {
  const W = sx / 2 - 0.9, D = sz / 2 - 0.9;
  if (W < 0.6 || D < 0.6) return;
  // The stair house, always there.
  const hx = x + (r() < 0.5 ? -1 : 1) * (W - 1) * 0.8, hz = z - D * 0.55;
  if (sx > 5) { box(o, hx, y, hz, 2.2, 2, 2.2, GREY, { surf: Surf.Plaster }); box(o, hx, y + 2, hz, 2.5, 0.2, 2.5, 0x6c7278, { lod: 1 }); }
  if (style === "garden") {
    box(o, x, y, z + D * 0.25, W * 1.7, 0.25, D * 1.25, LAWN, { surf: Surf.Grass, b: 1 });
    const n = Math.max(2, Math.round((sx * sz) / 26));
    for (let i = 0; i < n; i++) tree(o, r, x + range(r, -0.75, 0.75) * W, z + D * 0.25 + range(r, -0.5, 0.5) * D, range(r, 0.42, 0.6), y + 0.2, 1);
    add(o, "bench", x + W * 0.2, y + 0.25, z + D * 0.55, 1.8, 0.9, 0.8, 0xffffff, { lod: 2 });
    person(o, r, x - W * 0.25, z + D * 0.5, y + 0.25);
  } else if (style === "tank") {
    const tx = x - (hx - x) * 0.7;
    for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]] as const) box(o, tx + dx, y, z + dz, 0.16, 1.5, 0.16, DARK, { lod: 1 });
    cyl(o, tx, y + 1.5, z, 2.5, 2.3, 2.5, 0x9a6b42, { surf: Surf.Planks });
    cone(o, tx, y + 3.8, z, 2.8, 1, 2.8, 0x5a4a40);
  } else if (style === "solar") {
    const n = Math.max(1, Math.floor((D * 2) / 2.1));
    for (let i = 0; i < n; i++) box(o, x + W * 0.1, y + 0.55, z - D + 1.2 + i * 2.1, W * 1.35, 0.12, 1.5, 0x1b2f5c, { rx: 0.42, surf: Surf.Solar, lod: 1 });
  } else if (style === "pool") {
    box(o, x, y, z + D * 0.3, W * 1.7, 0.3, D * 1.2, 0xc79a62, { surf: Surf.Planks });
    box(o, x + W * 0.1, y + 0.05, z + D * 0.3, W * 0.95, 0.3, D * 0.7, 0x2fb4cf, { surf: Surf.Water });
    for (let i = 0; i < 2; i++) parasol(o, r, x - W * 0.62, z + D * (0.05 + i * 0.5), y + 0.3);
  } else {
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const ax = x + range(r, -0.7, 0.7) * W, az = z + range(r, 0, 0.8) * D;
      box(o, ax, y, az, 1.7, 1, 1.3, 0xc3c8cc, { lod: 1 });
      cyl(o, ax, y + 1, az, 1, 0.14, 1, DARK, { lod: 2 });
    }
    if (r() < 0.6) { box(o, x + range(r, -0.6, 0.6) * W, y, z - D * 0.1, 0.12, range(r, 3, 5), 0.12, 0x8d949b, { lod: 1 }); }
    if (r() < 0.4) dish(o, x + range(r, -0.6, 0.6) * W, y, z + D * 0.6, 1.3);
  }
}
export function dish(o: Out, x: number, y: number, z: number, s: number): void {
  box(o, x, y, z, 0.14, s * 0.7, 0.14, STEEL, { lod: 1 });
  dome(o, x, y + s * 0.7, z, s, s * 0.35, s, WHITE, { rx: 2.4, lod: 1 });
}
export function chimney(o: Out, x: number, y: number, z: number, h: number, c = 0x9a5340): void {
  box(o, x, y, z, 0.85, h, 0.85, c, { surf: Surf.Brick, puff: "smoke" });
  box(o, x, y + h, z, 1.05, 0.2, 1.05, 0x5a4a42, { lod: 1 });
}
/** A small window with its own roof in a slope that faces the front. */
export function dormer(o: Out, x: number, y: number, z: number, wallC: number, roofC: number): void {
  box(o, x, y, z, 1.7, 1.5, 1.8, wallC, { surf: Surf.Plaster });
  pane(o, x, y + 0.35, z + 0.92, 1, 1);
  roof(o, "gable", x, y + 1.5, z, 2.1, 0.8, 2.3, roofC, true);
}
export function parasol(o: Out, r: Rand, x: number, z: number, y = 0, c = pick(r, SHOP)): void {
  box(o, x, y, z, 0.1, 2.3, 0.1, WHITE, { lod: 2 });
  add(o, "cone", x, y + 1.9, z, 2.5, 0.7, 2.5, c, { surf: Surf.Stripes, a: 0.7, lod: 1 });
  cyl(o, x, y + 0.65, z, 1.2, 0.1, 1.2, WHITE, { lod: 2 });
}
export const lampAt = (o: Out, x: number, z: number, h = 4.6, ry = 0) => add(o, "lamp", x, 0, z, 1.6, h, 1.8, 0xffffff, { ry, lod: 1 });
export const benchAt = (o: Out, x: number, z: number, ry = 0, y = 0.1) => add(o, "bench", x, y, z, 2.2, 0.95, 0.9, 0xffffff, { ry, lod: 1 });
export const flagAt = (o: Out, x: number, z: number, c: number, h = 8, y = 0) => add(o, "flag", x, y, z, h * 0.3, h, 0.3 * h, c, { surf: Surf.Wave });
/** A run of garden fence along x (or along z). */
export function fence(o: Out, x: number, z: number, len: number, alongZ = false, c = WHITE, h = 0.95): void {
  const n = Math.max(1, Math.round(len / 2.4));
  for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * len; add(o, "fence", x + (alongZ ? 0 : t), 0, z + (alongZ ? t : 0), len / n, h, 0.2, c, { ry: alongZ ? Math.PI / 2 : 0, lod: 1 }); }
}
/** A landing pad with a white H. */
export function helipad(o: Out, x: number, y: number, z: number, d: number): void {
  cyl(o, x, y, z, d, 0.35, d, 0x3f4853);
  cyl(o, x, y + 0.02, z, d * 0.94, 0.36, d * 0.94, 0xe9c23a); cyl(o, x, y + 0.04, z, d * 0.86, 0.36, d * 0.86, 0x4a5560);
  const h = d * 0.4, t = y + 0.36;
  box(o, x - h / 2, t, z, 0.6, 0.12, h * 1.2, WHITE); box(o, x + h / 2, t, z, 0.6, 0.12, h * 1.2, WHITE); box(o, x, t, z, h, 0.12, 0.6, WHITE);
}
/** A red cross lying flat on a roof. */
export function cross(o: Out, x: number, y: number, z: number, s: number): void {
  box(o, x, y, z, s * 1.35, 0.12, s * 1.35, WHITE);
  box(o, x, y + 0.02, z, s, 0.2, s / 3, 0xd02a30, { surf: Surf.Glow }); box(o, x, y + 0.02, z, s / 3, 0.2, s, 0xd02a30, { surf: Surf.Glow });
}
/** Bins for rubbish. */
export function bins(o: Out, x: number, z: number, alongZ = false): void {
  [0x2f6b3f, 0x2f5fa0, 0x3a3f46].forEach((c, i) => { const t = (i - 1) * 0.75; box(o, x + (alongZ ? 0 : t), 0, z + (alongZ ? t : 0), 0.6, 1, 0.6, c, { lod: 2 }); });
}
export function crates(o: Out, r: Rand, x: number, z: number, n = 3, y = 0): void {
  for (let i = 0; i < n; i++) box(o, x + (i % 2) * 1.35 - 0.6, y + Math.floor(i / 2) * 1.1, z + range(r, -0.15, 0.15), 1.15, 1.05, 1.15, pick(r, [0xb98a4e, 0xa87a40, 0xc79a5c]), { surf: Surf.Planks, ry: range(r, -0.15, 0.15), lod: 1 });
}
/** A shipping container, long in x (or z). */
export function container(o: Out, x: number, y: number, z: number, c: number, alongZ = false, len = 6): void {
  box(o, x, y, z, len, 2.5, 2.5, c, { surf: Surf.Metal, ry: alongZ ? Math.PI / 2 : 0 });
}
/** A tank standing upright, with a rounded top and a ladder. */
export function tank(o: Out, x: number, z: number, d: number, h: number, c = 0xdde1e3, stripe = 0): void {
  cyl(o, x, 0, z, d, h, d, c, { surf: Surf.Concrete }); dome(o, x, h, z, d, d * 0.22, d, 0xbfc6cb);
  if (stripe) cyl(o, x, h * 0.62, z, d * 1.02, h * 0.16, d * 1.02, stripe);
  box(o, x, 0, z + d / 2 + 0.08, 0.5, h, 0.14, STEEL, { lod: 1 });
}
/** A tall round chimney with red and white rings. */
export function stack(o: Out, x: number, z: number, d: number, h: number, c = 0xd8d8d4, rings = true): void {
  cyl(o, x, 0, z, d, h, d, c, { surf: Surf.Concrete, puff: "smoke" });
  if (rings) for (let i = 0; i < 3; i++) cyl(o, x, h * (0.7 + i * 0.12), z, d * 1.05, h * 0.05, d * 1.05, 0xc4352b);
  cyl(o, x, h - 0.4, z, d * 1.12, 0.5, d * 1.12, DARK);
  cyl(o, x, 0, z, d * 1.4, 1.2, d * 1.4, CONCRETE, { surf: Surf.Concrete });
}
/** Swings, a slide and a sandpit in bright colours. */
export function swings(o: Out, r: Rand, x: number, z: number): void {
  for (const s of [-1.9, 1.9]) { box(o, x + s, 0, z - 0.5, 0.18, 2.7, 0.18, 0xd8432f, { rx: 0.2, lod: 1 }); box(o, x + s, 0, z + 0.5, 0.18, 2.7, 0.18, 0xd8432f, { rx: -0.2, lod: 1 }); }
  box(o, x, 2.55, z, 4.1, 0.18, 0.18, 0xd8432f, { lod: 1 });
  for (const s of [-0.9, 0.9]) { box(o, x + s - 0.25, 0.75, z, 0.06, 1.8, 0.06, STEEL, { lod: 2 }); box(o, x + s + 0.25, 0.75, z, 0.06, 1.8, 0.06, STEEL, { lod: 2 }); box(o, x + s, 0.7, z, 0.7, 0.1, 0.4, pick(r, SHOP), { lod: 1 }); }
}
export function slide(o: Out, x: number, z: number, c = 0x2f8fc0): void {
  for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]] as const) box(o, x + dx, 0, z + dz, 0.18, 3, 0.18, 0xe9a227, { lod: 1 });
  box(o, x, 1.8, z, 1.6, 0.15, 1.6, WOOD, { surf: Surf.Planks }); add(o, "pyramid", x, 3, z, 2.1, 1, 2.1, 0xd8432f, { surf: Surf.Stripes, a: 0.5 });
  box(o, x, 1.75, z + 0.7, 0.9, 0.12, 3.2, c, { rx: 0.6 });
}
export function fountain(o: Out, x: number, z: number, d: number): void {
  cyl(o, x, 0.1, z, d, 0.75, d, 0xc9c3b4, { surf: Surf.Concrete }); cyl(o, x, 0.12, z, d * 0.86, 0.78, d * 0.86, 0x3fb6d0, { surf: Surf.Water });
  cyl(o, x, 0.12, z, d * 0.16, 2, d * 0.16, 0xc9c3b4); cyl(o, x, 1.9, z, d * 0.42, 0.25, d * 0.42, 0xc9c3b4); cyl(o, x, 2, z, d * 0.36, 0.2, d * 0.36, 0x6fd0e4, { surf: Surf.Water });
  cone(o, x, 2.1, z, d * 0.14, 1.6, d * 0.14, 0xe6f6fa, { surf: Surf.Water });
}
