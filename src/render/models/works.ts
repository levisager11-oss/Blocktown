// Factories, farms, mines and everything that keeps a town running: power, water, waste.
import { Surf } from "../parts";
import {
  BRICKS, CHROME, CONCRETE, DARK, GREY, LAWN, Out, PAVE, ROOF_HOME, Rand, SHOP, STEEL, WHITE, WOOD, add, box, bush, car, cone, container, crates, cyl, dish, dome, door, fence, flat, flowers, hedge, lampAt, pane, patch, person, pick,
  pine, planter, poplar, range, roof, roofGear, sign, stack, tank, tree, wall,
} from "./kit";

const HALL = [0xb9c0c5, 0xc9bda2, 0x8fa3ae, 0xa9b39a, 0xc2c5c4];
const TINS = [0xd8432f, 0x2f6fc4, 0xe9a227, 0x3f9c58, 0xe07a2f, 0x8d959e];
/** A gate a lorry drives through. */
function gate(o: Out, x: number, z: number, w: number, h: number, c: number): void {
  box(o, x, 0, z, w + 0.5, h + 0.3, 0.16, DARK); box(o, x, 0.05, z + 0.06, w, h, 0.16, c, { surf: Surf.Planks });
  box(o, x, 0.02, z + 0.9, w + 0.6, 0.12, 1.6, 0xe9b83a, { surf: Surf.Hazard, lod: 1 });
}
const lorry = (o: Out, r: Rand, x: number, z: number, ry = Math.PI) => add(o, "truck", x, 0.14, z, 2.3, 2.9, 7.2, pick(r, TINS), { ry });
/** A pipe that lies along x or z at height y, on little feet. */
function pipe(o: Out, x: number, y: number, z: number, len: number, alongZ: boolean, d: number, c: number): void {
  box(o, x, y, z, alongZ ? d : len, d, alongZ ? len : d, c);
  const n = Math.max(1, Math.round(len / 4));
  if (y > 0.5) for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * len; box(o, x + (alongZ ? 0 : t), 0, z + (alongZ ? t : 0), 0.22, y, 0.22, STEEL, { lod: 1 }); }
}

export function industry(l: number, r: Rand): Out {
  const o: Out = [], metal = pick(r, HALL), brick = pick(r, BRICKS), kind = r(), accent = pick(r, TINS);
  patch(o, 0, 0, 13.6, 15.6, 0xa9a69d, Surf.Asphalt);
  if (l === 1) {
    if (kind < 0.5) {
      // A brick workshop with a pitched roof and a tall chimney.
      wall(o, -1.6, 0, -2, 9.4, 4.8, 9.6, brick, Surf.Works, 4.8, 3.1); roof(o, "gable", -1.6, 4.8, -2, 10, 2.4, 10.4, 0x6a5a50, r() < 0.5, { surf: Surf.Seams });
      cyl(o, 5, 0, -5, 1.7, 13, 1.7, brick, { surf: Surf.Brick, puff: "smoke" }); cyl(o, 5, 12.4, -5, 2, 0.6, 2, 0x5a4a42); box(o, 5, 0, -5, 2.4, 1.6, 2.4, brick, { surf: Surf.Brick });
      gate(o, -1.6, 2.86, 3.6, 3.4, 0x7a4a32); sign(o, -1.6, 3.9, 2.9, 5, 0.8, accent);
    } else {
      // A tin hall like a tube, with a lean-to.
      add(o, "barrel", -1.4, 0, -2, 11.4, 6, 9.6, metal, { ry: Math.PI / 2, surf: Surf.Metal }); box(o, -1.4, 0, 3.72, 8.8, 0.1, 0.1, DARK); gate(o, -1.4, 3.75, 3.6, 3.6, accent); pane(o, -4.6, 1, 3.78, 1.2, 1.2, true); pane(o, 1.8, 1, 3.78, 1.2, 1.2, true);
      wall(o, 5, 0, -3.4, 3, 3, 6, brick, Surf.Works, 3, 2.4); add(o, "shed", 5, 3, -3.4, 6.4, 1.2, 3.4, 0x6c7278, { ry: Math.PI / 2, surf: Surf.Seams }); cyl(o, 5, 3, -5, 0.6, 5, 0.6, DARK, { puff: "smoke" });
    }
    crates(o, r, 4.6, 3.4, 4); crates(o, r, 5, 5.2, 2); for (let i = 0; i < 3; i++) cyl(o, 2.6 + i * 0.95, 0.1, 6.7, 0.85, 1.2, 0.85, i === 1 ? 0xd8432f : 0x2f6fc4, { lod: 1 });
    if (r() < 0.6) add(o, "van", -4.6, 0.14, 5.6, 1.95, 2.3, 4.7, accent, { ry: Math.PI / 2 }); else lorry(o, r, -2.6, 5.6, Math.PI / 2); person(o, r, 1, 5); person(o, r, 0.2, 6.6);
  } else if (l === 2) {
    // Sheds with a sawtooth roof, tanks, a chimney and a lorry at the gate.
    const n = 3;
    wall(o, -1.2, 0, -2.6, 11, 5.4, 10, kind < 0.5 ? brick : metal, Surf.Works, 5.4, 2.7);
    for (let i = 0; i < n; i++) { const z = -7.6 + (i + 0.5) * (10 / n); add(o, "shed", -1.2, 5.4, z, 11, 2.2, 10 / n, 0x7f8c97, { ry: Math.PI, surf: Surf.Seams }); wall(o, -1.2, 5.5, z + 10 / n / 2 - 0.02, 10.6, 1.9, 0.12, 0x7fa4b4, Surf.Glass, 1.9, 1.4); }
    gate(o, -3.4, 2.46, 3.6, 3.8, accent); gate(o, 1.2, 2.46, 3.6, 3.8, accent); sign(o, -1.2, 4.3, 2.5, 6, 0.9, accent);
    tank(o, 5.4, -4.8, 2.6, 6.2, 0xdde1e3, accent); tank(o, 5.4, -1.6, 2.6, 5, 0xdde1e3); pipe(o, 5.4, 3.8, -3.2, 3, true, 0.35, 0xe9a227);
    stack(o, 5.3, 2, 1.7, 15, 0xc9b7a8); lorry(o, r, -3.4, 5.6, r() < 0.5 ? 0 : Math.PI); container(o, 2.9, 0.1, 6.4, pick(r, TINS)); if (r() < 0.6) container(o, 2.9, 2.6, 6.4, pick(r, TINS)); person(o, r, 0, 4.4); person(o, r, -5.6, 4);
  } else {
    // A clean, modern plant: white halls, blue glass, silver tanks and pipes, solar panels on the roof.
    box(o, -1.4, 0, -3, 10.6, 7, 9.2, 0xe6e8e6, { surf: Surf.Metal }); box(o, -1.4, 4.6, -3, 10.8, 1, 9.4, accent); flat(o, -1.4, 7, -3, 10.9, 9.5, 0xd8dcdc, 0.5);
    for (let i = 0; i < 3; i++) box(o, -1.4, 8, -6 + i * 2.4, 8, 0.12, 1.6, 0x1b2f5c, { rx: 0.42, surf: Surf.Solar, lod: 1 }); box(o, 2.6, 7.5, 0.4, 2, 1.2, 1.6, 0xc3c8cc, { lod: 1 }); box(o, -4.6, 7.5, 0.4, 2, 1.2, 1.6, 0xc3c8cc, { lod: 1 });
    wall(o, -3.6, 0, 3.2, 5.4, 6.6, 4, 0x5f9ab0, Surf.Glass, 3.3, 1.4); flat(o, -3.6, 6.6, 3.2, 5.7, 4.3, 0xe6e8e6, 0.4); sign(o, -3.6, 5, 5.3, 3.8, 1, accent); pane(o, -3.6, 0.1, 5.24, 2.2, 2.4, true, { a: 1 });
    gate(o, 1.6, 1.66, 3.4, 3.8, 0xd0d4d6); for (const z of [-5.6, -2.4, 0.8]) { cyl(o, 5.2, 0.6, z, 2.4, 6.4, 2.4, 0xd5dade, { surf: Surf.Metal }); dome(o, 5.2, 7, z, 2.4, 0.9, 2.4, CHROME); cyl(o, 5.2, 0, z, 2, 0.7, 2, STEEL); }
    pipe(o, 5.2, 8.1, -2.4, 7, true, 0.3, accent); pipe(o, 3.9, 5.6, -2.4, 2.6, false, 0.3, accent); cyl(o, 4.4, 0, 3, 0.7, 11, 0.7, CHROME, { puff: "steam" });
    lorry(o, r, 1.9, 5.8, Math.PI); hedge(o, r, -3.6, 7.3, 5.4, 0.6, 0.8); tree(o, r, 5.6, 6.6, 0.8); person(o, r, -1.2, 6.4); planter(o, r, -5.9, 0.1, 5.9, 0.9, 1.4);
  }
  return o;
}

// ---------------------------------------------------------------- the land
export function farm(r: Rand): Out {
  const o: Out = [], red = pick(r, [0xb8402f, 0xa8382a, 0x8a5a34]);
  patch(o, 0, 0, 13.6, 15.6, 0x8fae55, Surf.Grass, { b: 1 }); box(o, -2, 0.05, -3.6, 9.4, 0.12, 7.4, 0xb89a6a, { surf: Surf.Gravel });
  // The barn with its curved roof, the silo, the farmhouse.
  box(o, -3, 0, -5, 6.6, 4, 5.2, red, { surf: Surf.Planks }); roof(o, "gable", -3, 4, -5, 5.8, 2.8, 7.2, 0x5b5f66, true, { surf: Surf.Seams });
  box(o, -3, 0.05, -2.36, 2.8, 3, 0.12, WHITE); for (const s of [-0.68, 0.68]) box(o, -3 + s, 0.15, -2.3, 1.2, 2.8, 0.12, red, { surf: Surf.Planks }); box(o, -3, 4.3, -2.3, 1, 1, 0.12, WHITE, { lod: 1 });
  cyl(o, 1.9, 0, -5.8, 2.6, 8.4, 2.6, 0xcfd5d8, { surf: Surf.Metal }); dome(o, 1.9, 8.4, -5.8, 2.6, 1.2, 2.6, 0x9aa4ab);
  wall(o, 5, 0, -5.2, 3, 2.8, 4, 0xf3ead6, Surf.House, 2.8, 2); roof(o, "gable", 5, 2.8, -5.2, 3.6, 1.7, 4.6, pick(r, ROOF_HOME));
  // Fields: rows of something green, something golden, something ripe.
  const crops = [0x6fa83e, 0xd9b640, 0x4f8f3a, 0x9fb84a, 0x3f7a34, 0xc98f3a];
  for (let i = 0; i < 3; i++) box(o, 0, 0, 1.9 + i * 2.45, 13, 0.4 + (i % 2) * 0.25, 2.2, pick(r, crops), { surf: Surf.Rows, a: 0.55 });
  // A tractor, bales, sheep, a scarecrow.
  const tx = range(r, -3.5, 3.5), tz = 4.35; box(o, tx, 0.7, tz, 1.9, 0.8, 1, 0x3f9c3a); box(o, tx - 0.4, 1.3, tz, 0.9, 1.1, 0.95, 0x2f4a55); for (const [dx, d] of [[-0.6, 1.4], [0.75, 0.9]] as const) for (const s of [-0.65, 0.65]) cyl(o, tx + dx, d / 2, tz + s - 0.15, d, 0.3, d, DARK, { rx: Math.PI / 2 });
  for (let i = 0; i < 4; i++) cyl(o, 0.6 + (i % 2) * 1.5, 0.55, -1.2 - Math.floor(i / 2) * 1.4, 1.1, 1.1, 1.1, 0xd9b65a, { rx: Math.PI / 2, lod: 1 });
  for (let i = 0; i < 5; i++) { const x = range(r, 3.6, 6), z = range(r, -2, 0); add(o, "bush", x, 0.35, z, 1, 0.75, 0.75, 0xf0ece0, { surf: Surf.Paint, lod: 1 }); box(o, x + 0.5, 0.55, z, 0.32, 0.32, 0.26, DARK, { lod: 2 }); }
  fence(o, 4.8, 0.45, 3.4, false, WOOD, 0.9); person(o, r, -5.6, -1); tree(o, r, 6, -7, 0.8);
  return o;
}
export function forestry(r: Rand): Out {
  const o: Out = [];
  patch(o, 0, 0, 13.6, 15.6, 0x8a7a55, Surf.Gravel);
  // A saw mill: an open shed over the saw, piles of trunks and boards, a crane with a log.
  for (const x of [-5.4, -1.2]) for (const z of [-6, -1.6]) box(o, x, 0, z, 0.3, 3.4, 0.3, WOOD); box(o, -3.3, 0, -6.1, 4.4, 3.4, 0.2, 0xa8743f, { surf: Surf.Planks }); roof(o, "gable", -3.3, 3.4, -3.8, 5.8, 1.7, 5.8, 0x5a6b4a, false, { surf: Surf.Seams });
  box(o, -3.3, 0, -3.8, 3.4, 1, 1.2, STEEL); cyl(o, -3.3, 0.5, -3.86, 1.7, 0.1, 1.7, CHROME, { rx: Math.PI / 2 }); box(o, -3.3, 1, -3.4, 4.6, 0.3, 0.6, 0xd9a860, { surf: Surf.Planks });
  const pile = (x: number, z: number, n: number, len: number) => { let y = 0.1; for (let row = n; row > 0; row--) { for (let i = 0; i < row; i++) { cyl(o, x + (i - (row - 1) / 2) * 0.95, y + 0.45, z - len / 2, 0.92, len, 0.92, pick(r, [0x7a4f2c, 0x8a5a32, 0x6b4426]), { rx: Math.PI / 2 }); cyl(o, x + (i - (row - 1) / 2) * 0.95, y + 0.45, z + len / 2 - 0.05, 0.8, 0.1, 0.8, 0xdcb27a, { rx: Math.PI / 2, lod: 1 }); } y += 0.8; } };
  pile(-3.4, 3, 4, 5.2); pile(1.8, 3.4, 3, 4.6);
  for (let i = 0; i < 4; i++) box(o, 1.6, 0.1 + i * 0.5, -4.6, 3.2, 0.42, 1.9, i % 2 ? 0xd9a860 : 0xc8965a, { surf: Surf.Planks, ry: range(r, -0.04, 0.04) });
  box(o, 4.8, 0, -1.4, 1.6, 1.2, 1.8, 0xe9a227); box(o, 4.8, 1.2, -1.4, 1.2, 1.2, 1.2, 0x2f4a55); box(o, 4.8, 2, -1.2, 0.3, 5, 0.3, 0xe9a227, { rz: 0.7 }); box(o, 2.2, 2.6, -1.2, 0.08, 2.8, 0.08, DARK, { lod: 1 });
  pine(o, r, 5.4, -6, 1.1); pine(o, r, 5.6, 3.4, 0.9); pine(o, r, 5.2, 6.4, 1.1); pine(o, r, -5.9, 6.9, 0.7); person(o, r, -0.4, -0.6); person(o, r, 3.4, 0.6);
  return o;
}
export function ore(r: Rand): Out {
  const o: Out = [], rock = pick(r, [0x8f7f6c, 0x86868a, 0xa07a5c]);
  patch(o, 0, 0, 13.6, 15.6, 0x9a8a72, Surf.Gravel);
  // The headframe with its wheel, the engine house, a conveyor up to the heap, wagons.
  for (const s of [-1.5, 1.5]) { box(o, -3.4 + s, 0, -5.4, 0.45, 11, 0.45, 0xa8432f); box(o, -3.4 + s, 0, -2.6, 0.45, 11.6, 0.45, 0xa8432f, { rx: -0.24 }); } for (let i = 1; i < 5; i++) box(o, -3.4, i * 2.3, -5.4, 3, 0.25, 0.25, 0xa8432f, { lod: 1 });
  box(o, -3.4, 10.8, -5.4, 3.9, 0.4, 1.6, DARK); cyl(o, -3.4, 12.4, -5.7, 2.8, 0.35, 2.8, STEEL, { rx: Math.PI / 2 }); box(o, -3.4, 0, -5.4, 2.4, 2.4, 2.4, CONCRETE, { surf: Surf.Concrete });
  wall(o, 0.6, 0, -5.6, 4.2, 3.8, 4, pick(r, BRICKS), Surf.Works, 3.8, 2); roof(o, "gable", 0.6, 3.8, -5.6, 4.8, 1.7, 4.8, 0x5f6a73, false, { surf: Surf.Seams }); cyl(o, 2, 4, -6.6, 0.8, 5, 0.8, 0x7a4a3a, { puff: "smoke" });
  cone(o, 3.6, 0, 1.4, 6, 4, 6, rock, { surf: Surf.Gravel }); cone(o, -4.2, 0, 4.6, 4.6, 2.4, 4.6, 0x5a5550, { surf: Surf.Gravel }); box(o, 0.4, 2.2, -0.6, 7, 0.35, 0.9, DARK, { rz: 0.42, ry: -0.3 }); box(o, 1.6, 0, 0, 0.3, 3.2, 0.3, STEEL); box(o, -1.4, 0, -1.4, 0.3, 1.6, 0.3, STEEL);
  for (const s of [-0.55, 0.55]) box(o, 0, 0.12, 6.4 + s, 12.6, 0.16, 0.16, STEEL, { lod: 1 }); for (let i = 0; i < 10; i++) box(o, -5.6 + i * 1.25, 0.06, 6.4, 0.35, 0.14, 1.9, WOOD, { lod: 2 });
  for (let i = 0; i < 3; i++) { const x = -2.4 + i * 2.6; box(o, x, 0.45, 6.4, 2.1, 1.1, 1.5, 0x7a4a36); add(o, "bush", x, 1.2, 6.4, 1.8, 0.9, 1.3, rock, { surf: Surf.Gravel }); }
  person(o, r, -1.2, 2.4); person(o, r, 5.6, 5); lampAt(o, -6, 1.6, 5);
  return o;
}
export function oil(r: Rand): Out {
  const o: Out = [], c = pick(r, [0xd8432f, 0xe9a227, 0x2f6fc4]);
  patch(o, 0, 0, 13.6, 15.6, 0xa89a7c, Surf.Gravel);
  // A drilling tower of steel, a nodding pump, tanks and pipes, a flame.
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(o, -3.4 + sx * 1.6, 0, -4.4 + sz * 1.6, 0.35, 15.4, 0.35, STEEL, { rx: -sz * 0.085, rz: sx * 0.085 });
  for (let i = 1; i < 6; i++) { const w = 3.4 - i * 0.44; for (const s of [-1, 1]) { box(o, -3.4, i * 2.5, -4.4 + (s * w) / 2, w, 0.2, 0.2, STEEL, { lod: 1 }); box(o, -3.4 + (s * w) / 2, i * 2.5, -4.4, 0.2, 0.2, w, STEEL, { lod: 1 }); } } box(o, -3.4, 15, -4.4, 1.3, 0.8, 1.3, c); box(o, -3.4, 0, -4.4, 5, 0.9, 5, CONCRETE, { surf: Surf.Concrete });
  box(o, 0.8, 0, 3.4, 5.4, 0.35, 2, CONCRETE, { surf: Surf.Concrete }); for (const s of [-0.6, 0.6]) { box(o, 0.4, 0.3, 3.4 + s, 0.3, 3.3, 0.3, c, { rz: 0.18 }); box(o, 1.2, 0.3, 3.4 + s, 0.3, 3.3, 0.3, c, { rz: -0.18 }); }
  box(o, 0.6, 3.3, 3.4, 5.4, 0.55, 0.5, c, { rz: 0.14 }); box(o, -1.9, 2.5, 3.4, 0.9, 1.7, 0.7, DARK); box(o, -1.9, 0.3, 3.4, 0.1, 2.6, 0.1, CHROME, { lod: 1 }); cyl(o, 2.8, 1.4, 3, 1.9, 0.5, 1.9, DARK, { rx: Math.PI / 2 }); box(o, 2.8, 0.3, 3.4, 1.4, 1.2, 1.4, STEEL);
  tank(o, 3.6, -5.2, 3.8, 4.6, 0xe6e4dc, c); tank(o, 4.6, -1.2, 3.2, 3.8, 0xe6e4dc, c); pipe(o, 0.4, 0.8, -4.8, 4.6, false, 0.4, 0xe9a227); pipe(o, 2.6, 0.8, -0.8, 5.4, true, 0.35, 0xe9a227);
  cyl(o, 6, 0, 5.6, 0.35, 7.6, 0.35, STEEL); add(o, "cone", 6, 7.5, 5.6, 0.9, 1.9, 0.9, 0xff9a2f, { surf: Surf.Glow }); box(o, -4.8, 0, 4.8, 3.2, 2.5, 2.5, 0xe6e4dc, { surf: Surf.Metal }); pane(o, -4.8, 0.9, 6.08, 1.4, 1); person(o, r, -2.4, 6.6); person(o, r, 0.8, 0.4);
  return o;
}

// ---------------------------------------------------------------- power
export function wind(): Out {
  const o: Out = [];
  patch(o, 0, 0, 11.4, 11.4, 0x8fae55, Surf.Grass, { b: 1 }); cyl(o, 0, 0.05, 0, 5, 0.5, 5, CONCRETE, { surf: Surf.Concrete }); box(o, 0, 0.05, 3.8, 1.8, 0.1, 3.4, 0xb89a6a, { surf: Surf.Gravel });
  // The tower gets slimmer in three steps; the rotor turns by itself.
  cyl(o, 0, 0.5, 0, 1.7, 9, 1.7, WHITE); cyl(o, 0, 9.5, 0, 1.45, 8.5, 1.45, WHITE); cyl(o, 0, 18, 0, 1.2, 8.2, 1.2, WHITE); box(o, 0, 25.8, -0.4, 1.7, 1.8, 4, 0xe9ebea); box(o, 0, 26, -2.5, 1.75, 1.3, 0.3, 0xd8432f);
  add(o, "rotor", 0, 18.2, 2, 17, 17, 1.6, 0xf4f5f3, { surf: Surf.Spin }); box(o, 1.9, 0, 1.6, 1.1, 1.6, 1.1, 0x6f8f7a); box(o, 0, 0.5, 0.9, 0.8, 2, 0.1, STEEL, { lod: 1 }); fence(o, 0, 5.4, 8, false, WHITE, 0.8);
  return o;
}
export function coal(r: Rand): Out {
  const o: Out = [], brick = pick(r, BRICKS);
  patch(o, 0, 0, 39, 29, 0x7d7a72, Surf.Asphalt);
  wall(o, -6, 0, -4.5, 21, 12, 12, brick, Surf.Works, 6, 3); flat(o, -6, 12, -4.5, 21.5, 12.5, 0x5a5550, 0.6); box(o, -11, 12.6, -7, 9, 7, 6.5, 0x6f7a83, { surf: Surf.Metal }); flat(o, -11, 19.6, -7, 9.3, 6.8, DARK, 0.4); for (let i = 0; i < 4; i++) box(o, -3 + i * 2.2, 12.6, -5.4, 1.5, 1.4, 6, 0xb9c0c5, { surf: Surf.Metal });
  for (const x of [8.5, 13.6]) { stack(o, x, -9.5, 3.4, 38, 0xd2cfc8); } box(o, 11, 4, -9.5, 5, 1.6, 1.6, STEEL); box(o, 5.6, 5, -8.5, 5, 1.8, 1.8, STEEL);
  // Heaps of coal, the conveyor that carries it up, wagons, transformers, pylons.
  cone(o, -13.4, 0, 7.6, 10.5, 6.4, 10.5, 0x24262a, { surf: Surf.Gravel }); cone(o, -8, 0, 11, 6.4, 3.8, 6, 0x2b2d31, { surf: Surf.Gravel }); box(o, -4.6, 4.6, 5.4, 1.5, 1.2, 12.4, 0xb9693a, { rx: 0.62, surf: Surf.Metal }); for (const [z, h] of [[2.8, 6.4], [6.4, 3.8], [9.6, 1.6]] as const) box(o, -4.6, 0, z, 0.4, h, 0.4, STEEL);
  for (const x of [8, 11.6, 15.2]) { box(o, x, 0.1, 3, 2.4, 2.4, 2.4, 0x8f9a94); for (const s of [-0.7, 0, 0.7]) cyl(o, x + s, 2.5, 3, 0.25, 1.1, 0.25, 0xa8432f, { lod: 1 }); } fence(o, 11.6, 5, 10.8, false, GREY, 1.6); for (const x of [6.5, 16.6]) { pylon(o, x, 9.6, 12); }
  for (let i = 0; i < 3; i++) { const x = 1.6 + i * 4.4; box(o, x - 2, 0.5, 12.4, 4, 1.7, 2.2, 0x7a4a36); add(o, "bush", x - 2, 1.7, 12.4, 3.6, 1.1, 1.9, 0x24262a, { surf: Surf.Gravel }); } for (const s of [-0.75, 0.75]) box(o, 0, 0.12, 12.4 + s, 38, 0.18, 0.18, STEEL);
  wall(o, 3.4, 0, 3.8, 6, 6, 4.4, 0xc9bda2, Surf.Ribbon, 3, 2); flat(o, 3.4, 6, 3.8, 6.3, 4.7, 0xc9bda2, 0.4); person(o, r, 1, 8.6); person(o, r, 7.4, 7.6); person(o, r, 3.4, 9); lampAt(o, 0, 9, 5.5); lampAt(o, 18, -1, 5.5);
  return o;
}
/** A pylon for power lines. */
function pylon(o: Out, x: number, z: number, h: number): void {
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(o, x + sx * 0.8, 0, z + sz * 0.8, 0.2, h, 0.2, STEEL, { rx: -sz * 0.06, rz: sx * 0.06 });
  for (const [y, w] of [[h * 0.7, 6], [h * 0.88, 4.6]] as const) { box(o, x, y, z, w, 0.22, 0.3, STEEL); for (const s of [-1, 1]) cyl(o, x + s * w * 0.46, y - 0.8, z, 0.22, 0.8, 0.22, 0x9fc0cc, { lod: 1 }); } for (let i = 1; i < 5; i++) box(o, x, (h * i) / 6, z + 0.6, 1.8 - i * 0.18, 0.15, 0.15, STEEL, { lod: 1 });
}
export function solar(r: Rand): Out {
  const o: Out = [];
  patch(o, 0, 0, 39, 29, 0x8fae55, Surf.Grass, { b: 1 });
  for (const z of [-10.6, -5.8, -1, 3.8]) for (let i = 0; i < 6; i++) { const x = -15.6 + i * 6.25; box(o, x, 1.2, z, 5.9, 0.16, 3.6, 0x182c58, { rx: 0.48, surf: Surf.Solar }); for (const s of [-1.9, 1.9]) box(o, x + s, 0, z, 0.2, 1.5, 0.2, STEEL, { lod: 1 }); }
  wall(o, -13, 0, 10.4, 7, 3.4, 4.4, WHITE, Surf.Ribbon, 3.4, 2); flat(o, -13, 3.4, 10.4, 7.3, 4.7, 0x3f9c58, 0.4); dish(o, -11.4, 3.8, 10, 1.4); for (const x of [-6.6, -4]) box(o, x, 0.1, 10.4, 1.9, 2, 1.8, 0x8f9a94); pylon(o, 17, 11, 10);
  // Sheep keep the grass short.
  for (let i = 0; i < 9; i++) { const x = range(r, -2, 13), z = range(r, 7.4, 12.6); add(o, "bush", x, 0.35, z, 1.1, 0.8, 0.8, 0xf0ece0, { surf: Surf.Paint, lod: 1 }); box(o, x + 0.55, 0.55, z, 0.32, 0.32, 0.26, DARK, { lod: 2 }); } fence(o, 0, 14, 38, false, WOOD, 0.9); tree(o, r, 5, 10, 1.1); tree(o, r, -18, 11.4, 0.9); person(o, r, -8.6, 12.4);
  return o;
}
export function nuclear(r: Rand): Out {
  const o: Out = [];
  patch(o, 0, 0, 55, 43, 0xa9a9a2, Surf.Concrete); patch(o, -8, 17.4, 36, 6, LAWN, Surf.Grass, { h: 0.2, b: 1 });
  for (const x of [-17, 2]) { add(o, "tower", x, 0, -10, 17, 32, 17, 0xd9d8d2, { surf: Surf.Concrete, puff: "steam" }); cyl(o, x, 0, -10, 17.6, 1.4, 17.6, 0x8f9aa0); }
  cyl(o, 18.6, 0, -7, 12.4, 15, 12.4, 0xdedcd4, { surf: Surf.Concrete }); dome(o, 18.6, 15, -7, 12.4, 6.4, 12.4, 0xcfd0ca); for (const y of [4, 9, 14]) cyl(o, 18.6, y, -7, 12.7, 0.5, 12.7, 0x4f7f9f); cyl(o, 26, 0, -15, 1.6, 26, 1.6, 0xd9d8d2, { surf: Surf.Concrete, puff: "steam" }); cyl(o, 26, 22, -15, 1.7, 1.6, 1.7, 0xc4352b);
  wall(o, -6, 0, 7, 28, 10, 10, 0xcdd2d3, Surf.Works, 5, 3.4); flat(o, -6, 10, 7, 28.5, 10.5, 0x7f8c97, 0.6); for (let i = 0; i < 6; i++) box(o, -17 + i * 4.4, 10.6, 6, 2.4, 1.6, 3, 0xb9c0c5, { lod: 1 }); sign(o, -6, 7, 12.15, 8, 1.8, 0xe9b83a);
  wall(o, 18, 0, 9, 11, 9, 9, 0xe6e8e6, Surf.Ribbon, 3, 2); flat(o, 18, 9, 9, 11.4, 9.4, 0x4f7f9f, 0.5); roofGear(o, r, 18, 9.5, 9, 11, 9, "gear"); for (const x of [-6, 4, 12]) pipe(o, x, 2.4, 0.4, 7, true, 0.9, 0x6f8fa4); pipe(o, 3, 3.4, 0.6, 26, false, 0.9, 0x6f8fa4);
  for (const x of [10.6, 13.4]) box(o, x, 0.1, 16, 2.2, 2.4, 2, 0x8f9a94); pylon(o, 24.6, 17.4, 15); pylon(o, 8, 18.4, 13); for (let i = 0; i < 7; i++) tree(o, r, -24 + i * 4.8, 17.6, range(r, 0.8, 1.1), 0.1); fence(o, 0, 20.8, 54, false, GREY, 1.7); for (let i = 0; i < 4; i++) car(o, r, 14 + i * 2.6, 0.12, 19, true); person(o, r, 12, 14.6); person(o, r, 0, 14); lampAt(o, 5, 14.4, 6); lampAt(o, -22, 13.4, 6);
  return o;
}

// ---------------------------------------------------------------- water and waste
export function pump(): Out {
  const o: Out = [];
  patch(o, 0, 0, 13.4, 13.4, 0xb3b2ab, Surf.Concrete);
  wall(o, -2.6, 0, -2.6, 6, 3.6, 5.4, 0xe9e4d8, Surf.Stone, 3.6, 2); roof(o, "hip", -2.6, 3.6, -2.6, 7, 2, 6.4, 0x3f6f92); door(o, -2.6, 0.1, 0.14, 0x2f5f8f, 1.4, 2.2);
  for (const x of [2.2, 4.4]) { cyl(o, x, 0.1, -3.4, 1.7, 1.6, 1.7, 0x2f7fb8); cyl(o, x, 1.7, -3.4, 0.9, 1.1, 0.9, DARK); cyl(o, x, 0.6, -2.6, 0.8, 7.6, 0.8, 0x3f8fd0, { rx: Math.PI / 2 }); cyl(o, x, 1, 0, 1.2, 0.25, 1.2, 0xd8432f, { lod: 1 }); } cyl(o, 3.3, 0.6, 5, 1.1, 1, 1.1, 0x3f8fd0); box(o, 0, 0.1, 5.8, 12, 0.9, 0.3, CONCRETE, { surf: Surf.Concrete }); fence(o, -3, 5.4, 6, false, 0x3f6f92, 1); box(o, -3, 0.1, 3.4, 5, 0.3, 2.6, 0x3f9cc0, { surf: Surf.Water }); lampAt(o, 5.8, 1.6, 4.6);
  return o;
}
export function waterTower(): Out {
  const o: Out = [];
  patch(o, 0, 0, 13.4, 13.4, LAWN, Surf.Grass, { b: 1 }); cyl(o, 0, 0.05, 0, 7.6, 0.4, 7.6, CONCRETE, { surf: Surf.Concrete });
  for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; box(o, Math.cos(t) * 2.9, 0.3, Math.sin(t) * 2.9, 0.42, 12, 0.42, 0xdfe5e8); } for (const y of [4, 8]) cyl(o, 0, y, 0, 6.2, 0.22, 6.2, 0xdfe5e8, { lod: 1 }); cyl(o, 0, 0.3, 0, 1.2, 12, 1.2, 0x9fb4c0);
  cyl(o, 0, 12, 0, 6.4, 0.8, 6.4, 0x2f6f98); cyl(o, 0, 12.6, 0, 8.4, 4.6, 8.4, 0xe6edf0, { surf: Surf.Metal }); cyl(o, 0, 14.2, 0, 8.55, 1.4, 8.55, 0x3f8fd0); add(o, "cone", 0, 17.2, 0, 9, 3, 9, 0x2f6f98, { surf: Surf.Seams }); cyl(o, 0, 20, 0, 0.3, 1.4, 0.3, 0xd8432f); cyl(o, 0, 12.4, 0, 9.6, 0.2, 9.6, STEEL, { lod: 1 });
  box(o, 4.6, 0, 3.8, 2.8, 2.5, 2.6, 0xe9e4d8, { surf: Surf.Brick }); roof(o, "gable", 4.6, 2.5, 3.8, 3.2, 1.1, 3, 0x2f6f98); const r = () => 0.6; tree(o, r, -5, 4.8, 0.85); bush(o, r, 4.6, 5.8, 0.8); fence(o, 0, 6.4, 7, false, WHITE, 0.9);
  return o;
}
export function outlet(): Out {
  const o: Out = [];
  patch(o, 0, 0, 13.4, 13.4, 0xa9a69d, Surf.Concrete); box(o, 0, 0, 3.6, 9.4, 3.4, 5.4, CONCRETE, { surf: Surf.Concrete }); flat(o, 0, 3.4, 3.6, 9.7, 5.7, 0x8a949c, 0.4);
  for (const x of [-2.4, 2.4]) { cyl(o, x, 1.5, -5.4, 2.4, 8, 2.4, 0x6f7a83, { rx: Math.PI / 2 }); cyl(o, x, 1.5, -5.5, 2.7, 0.5, 2.7, 0x4a545c, { rx: Math.PI / 2 }); } for (const x of [-3, 0, 3]) { box(o, x, 3.8, 4.6, 1.5, 1, 1.5, 0x3f8fd0); cyl(o, x, 4.8, 4.6, 1, 0.3, 1, 0xd8432f, { lod: 1 }); } box(o, 0, 0, -5.8, 13, 0.8, 0.8, 0x8a949c, { surf: Surf.Concrete }); fence(o, 0, 6.5, 12, false, 0xe9b83a, 1); pane(o, 3.4, 1, 6.36, 1.4, 1.2, true); door(o, -3.2, 0.1, 6.36, 0x2f5f8f);
  return o;
}
export function septic(): Out {
  const o: Out = [], r = () => 0.4;
  patch(o, 0, 0, 13.4, 13.4, LAWN, Surf.Grass, { b: 1 }); box(o, -1.6, 0, 0.4, 8, 0.8, 9, CONCRETE, { surf: Surf.Concrete }); for (const [x, z] of [[-3.4, -1.8], [0.4, 2.4]] as const) { cyl(o, x, 0.8, z, 2.4, 0.3, 2.4, 0x5f6a72); box(o, x, 1.1, z, 0.9, 0.12, 0.2, DARK, { lod: 1 }); } for (const x of [-4.8, -4]) { cyl(o, x, 0.8, 4, 0.4, 2.8, 0.4, 0x8a949c); cone(o, x, 3.6, 4, 0.8, 0.4, 0.8, 0x8a949c); }
  wall(o, 4.4, 0, -3, 3.4, 2.7, 4, 0xe9e4d8, Surf.House, 2.7, 2); roof(o, "gable", 4.4, 2.7, -3, 4, 1.3, 4.6, 0x7a4434, true); bush(o, r, 4.6, 2.4, 1); tree(o, r, 4.8, 5, 0.8); hedge(o, r, -1.6, 6.3, 8, 0.6, 1); pipe(o, 3.4, 0.5, 0.4, 2, false, 0.4, 0x3f8fd0);
  return o;
}
export function treatment(): Out {
  const o: Out = [], r = () => 0.35;
  patch(o, 0, 0, 31, 25, LAWN, Surf.Grass, { b: 1 }); patch(o, 0, 1.4, 29, 13, 0xb3b2ab, Surf.Concrete, { h: 0.2 });
  wall(o, -2.4, 0, -9, 21, 6, 6, 0xdfe3e0, Surf.Ribbon, 3, 2); roof(o, "gable", -2.4, 6, -9, 21.6, 1.8, 6.8, 0x4f7f9f, false, { surf: Surf.Seams }); wall(o, 11.4, 0, -9, 6, 7.6, 6, 0x5f9ab0, Surf.Glass, 3.8, 1.5); flat(o, 11.4, 7.6, -9, 6.3, 6.3, WHITE, 0.4);
  for (const x of [-9.6, 0, 9.6]) { cyl(o, x, 0.1, 1.6, 8.8, 2.4, 8.8, 0xc3c6c4, { surf: Surf.Concrete }); cyl(o, x, 0.15, 1.6, 8, 2.2, 8, x === 0 ? 0x4f9a86 : 0x3f9cb0, { surf: Surf.Water }); cyl(o, x, 0.2, 1.6, 1, 3, 1, STEEL); box(o, x, 2.6, 1.6, 8.8, 0.2, 0.8, 0xe9b83a, { ry: 0.5 + x, lod: 1 }); } pipe(o, 0, 0.6, -4.2, 26, false, 0.7, 0x3f8fd0);
  for (let i = 0; i < 5; i++) tree(o, r, -12 + i * 6, 10.4, 0.85 + (i % 2) * 0.2); hedge(o, r, 0, 11.9, 28, 0.7, 1); for (const x of [-13.4, 4.8]) lampAt(o, x, 7.4, 5);
  return o;
}
export function landfill(r: Rand): Out {
  const o: Out = [];
  patch(o, 0, 0, 35, 29, 0x8a7a5f, Surf.Gravel);
  for (const [x, z, d, h, c] of [[-8, -6, 14, 4.8, 0x7d6a55], [5.6, -7, 11, 3.8, 0x6f6a60], [9, 2.4, 8, 2.6, 0x6f5a45], [-2, -1, 9, 2.4, 0x7a7466]] as const) { cone(o, x, 0, z, d, h, d * 0.86, c, { surf: Surf.Gravel }); for (let i = 0; i < 9; i++) { const t = r() * 6.28, q = range(r, 0.15, 0.85); box(o, x + Math.cos(t) * d * 0.45 * q, h * (1 - q) * 0.95, z + Math.sin(t) * d * 0.4 * q, range(r, 0.5, 1.2), range(r, 0.4, 0.9), range(r, 0.5, 1.2), pick(r, [...SHOP, WHITE, GREY]), { ry: r() * 3, rx: range(r, -0.4, 0.4), lod: 1 }); } }
  // A digger, bins, the weighing hut, gulls overhead.
  box(o, 1.6, 0.3, 4.4, 3, 0.8, 2.6, DARK); box(o, 1.4, 1.1, 4.4, 2.4, 1.6, 2, 0xe9a227); box(o, 0.9, 2.7, 4.4, 1.2, 1.1, 1.6, 0x2f4a55); box(o, 3, 1.8, 4.4, 0.4, 3.8, 0.4, 0xe9a227, { rz: -0.8 }); box(o, 5.8, 1.6, 4.4, 0.4, 3, 0.4, 0xe9a227, { rz: 0.5 }); box(o, 5.6, 0.5, 4.4, 1.2, 1.1, 1.4, STEEL);
  for (let i = 0; i < 4; i++) box(o, -10 + i * 3.4, 0.1, 9.4, 3, 1.9, 2, pick(r, [0x2f6fc4, 0x3f9c58, 0xe9a227]), { surf: Surf.Metal }); wall(o, -14, 0, 10, 4.4, 3, 4, 0xe9e4d8, Surf.House, 3, 2); flat(o, -14, 3, 10, 4.7, 4.3, 0x7a4434, 0.4); lorry(o, r, 8, 9.6, Math.PI / 2); lorry(o, r, 13, 6.4, 0); fence(o, 0, -14, 34, false, 0x6f8f5a, 1.6); fence(o, -17, 0, 27, true, 0x6f8f5a, 1.6); fence(o, 17, 0, 27, true, 0x6f8f5a, 1.6); fence(o, -10, 14, 13, false, 0x6f8f5a, 1.6); fence(o, 10, 14, 13, false, 0x6f8f5a, 1.6); person(o, r, -11, 7.4); person(o, r, -1, 7);
  return o;
}
export function recycling(r: Rand): Out {
  const o: Out = [], cols = [0x2f6fc4, 0x3f9c58, 0xe9b83a, 0x8a5fc4];
  patch(o, 0, 0, 27, 23, 0x8f8f8a, Surf.Asphalt);
  wall(o, -3, 0, -6.4, 18, 6.4, 9, 0xdfe3e0, Surf.Works, 6.4, 3); roof(o, "gable", -3, 6.4, -6.4, 18.6, 2.4, 9.8, 0x3f9c58, false, { surf: Surf.Seams }); gate(o, -7, -1.84, 4.4, 4.4, 0x3f9c58); gate(o, -1, -1.84, 4.4, 4.4, 0x3f9c58); sign(o, 4, 4, -1.84, 3.4, 1.6, 0x3f9c58); for (let i = 0; i < 4; i++) box(o, -9 + i * 4, 8, -4.4, 3.4, 0.12, 2.8, 0x182c58, { rx: 0.46, surf: Surf.Solar, lod: 1 });
  wall(o, 9.8, 0, -6, 5.4, 6.4, 6, 0x5f9ab0, Surf.Glass, 3.2, 1.4); flat(o, 9.8, 6.4, -6, 5.7, 6.3, WHITE, 0.4); roofGear(o, r, 9.8, 6.8, -6, 5.4, 6, "garden");
  for (let i = 0; i < 4; i++) { container(o, -10 + i * 4, 0.1, 4.4, cols[i] as number, true, 5); add(o, "bush", -10 + i * 4, 2.1, 4.4, 2.1, 1.1, 4.2, [0xe6e4dc, 0x5fa86a, 0xc98f3a, 0xb9c0c5][i] as number, { surf: Surf.Gravel }); } for (let i = 0; i < 6; i++) box(o, 7 + (i % 3) * 2, 0.1 + Math.floor(i / 3) * 1.4, 3.4, 1.7, 1.3, 1.4, pick(r, [0xc9a56a, 0x9fb4c0, 0xb98a4e]), { surf: Surf.Stripes, a: 0.5 }); lorry(o, r, 7, 8, Math.PI / 2); car(o, r, -6, 0.12, 9.4, false); person(o, r, -3, 1.4); person(o, r, 1, 8.4); person(o, r, 10, 1); lampAt(o, 12, 9.6, 5, Math.PI);
  return o;
}
export function incinerator(): Out {
  const o: Out = [], r = () => 0.45;
  patch(o, 0, 0, 31, 27, 0x8f8f8a, Surf.Asphalt);
  // Painted like a present: colourful panels and a chimney with a golden ball, so nobody minds living near it.
  wall(o, -4, 0, -5, 20, 10, 12, 0xe6e4dc, Surf.Works, 5, 3); flat(o, -4, 10, -5, 20.4, 12.4, 0x7f8c97, 0.6); ["", "", "", "", ""].forEach((_, i) => box(o, -12 + i * 4, 1 + (i % 2) * 1.5, 1.06, 3.2, 6.6 - (i % 3), 0.2, [0xd8432f, 0xe9a227, 0x2f8fc0, 0x3f9c58, 0x7650b8][i] as number)); box(o, -8, 10.6, -6, 9, 4.4, 8, 0xc9cdcf, { surf: Surf.Metal });
  stack(o, 10.4, -8, 3, 32, 0xe6e4dc); add(o, "ball", 10.4, 24, -8, 6, 6, 6, 0xe0b23a, { surf: Surf.Metal }); box(o, 10.4, 0, 5.6, 8.4, 5, 8, 0xc9cdcf, { surf: Surf.Works, a: 5, b: 2.6 }); flat(o, 10.4, 5, 5.6, 8.8, 8.4, 0x3f9c58, 0.5); tree(o, r, 9, 4.6, 0.6, 5.4); tree(o, r, 12, 6.8, 0.55, 5.4);
  box(o, -4, 0, 4.4, 7.4, 1.6, 6, 0x9a9a94, { surf: Surf.Concrete }); add(o, "shed", -4, 0, 9.6, 7.4, 1.6, 4.4, 0x9a9a94, { surf: Surf.Asphalt }); gate(o, -4, 1.2, 0.2, 0.2, DARK); lorry(o, r, -4, 10.4, 0); lorry(o, r, -11, 7, 0); for (let i = 0; i < 3; i++) poplar(o, r, 4.6, 5 + i * 2.8, 5.6); person(o, r, 2.4, 6); void flowers; void PAVE;
  return o;
}
