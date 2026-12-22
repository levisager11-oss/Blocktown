// Houses and blocks of flats. Plots are 14 wide and 16 deep.
import { Surf } from "../parts";
import {
  APT, BRICKS, CHROME, GREY, LAWN, Opt, Out, PAVE, ROOF_HOME, Rand, SHOP, WALL_HOME, WHITE, WOOD, add, awning, balcony, benchAt, bins, box, bush, car, chimney, cone, cyl, door, dormer, fence, flat, flowers,
  hedge, pane, parasol, patch, person, pick, planter, poplar, range, roof, roofGear, slide, tree, wall,
} from "./kit";

const DOORS = [0x7a4a32, 0x2f5f8f, 0x9c3b30, 0x2f6b4a, 0xd9a02f];
const walls = (r: Rand) => (r() < 0.26 ? { c: pick(r, BRICKS), brick: true } : { c: pick(r, WALL_HOME), brick: false });

/** The garden every house stands in: lawn, a path to the door, a hedge or fence towards the road, trees. */
function garden(o: Out, r: Rand, path: number, drive: number | null, rich: number): void {
  patch(o, 0, 0, 13.6, 15.6, LAWN, Surf.Grass, { h: 0.1, b: 1 });
  for (let i = 0; i < 4; i++) box(o, path + range(r, -0.12, 0.12), 0.05, 7.3 - i * 1.15, 1.1, 0.1, 0.85, PAVE, { surf: Surf.Gravel, lod: 1 });
  if (drive !== null) patch(o, drive, 5, 3, 5.4, 0xb9b1a2, Surf.Paving, { h: 0.14, a: 0.9 });
  // Along the road and between the neighbours.
  const edge = r();
  const runs: [number, number][] = [];
  let x = -6.7;
  const gaps = [[path - 0.9, path + 0.9], ...(drive !== null ? [[drive - 1.7, drive + 1.7]] : [])].sort((a, b) => (a[0] as number) - (b[0] as number)) as [number, number][];
  for (const [a, b] of gaps) { if (a - x > 0.8) runs.push([x, a]); x = Math.max(x, b); }
  if (6.7 - x > 0.8) runs.push([x, 6.7]);
  for (const [a, b] of runs) { if (edge < 0.45) hedge(o, r, (a + b) / 2, 7.4, b - a, 0.8, 1.05); else if (edge < 0.85) fence(o, (a + b) / 2, 7.5, b - a, false, edge < 0.68 ? WHITE : WOOD); }
  if (r() < 0.6) hedge(o, r, -6.6, -2, 0.6, 11, 1.2); else fence(o, -6.7, -2, 11, true, WOOD, 1.1);
  if (rich > 0.4 && r() < 0.6) hedge(o, r, 0, -7.5, 12, 0.6, 1.5);
}
/** What stands on the lawn: one or two things out of a life in the garden. */
function yard(o: Out, r: Rand, spots: [number, number][]): void {
  const things = [0, 1, 2, 3, 4, 5, 6];
  for (const [x, z] of spots) {
    switch (things.splice(Math.floor(r() * things.length), 1)[0]) {
      case 0: tree(o, r, x, z, range(r, 0.75, 1)); break;
      case 1: // a vegetable patch
        box(o, x, 0, z, 2.6, 0.3, 2, 0x6aa840, { surf: Surf.Rows, a: 0.5, lod: 1 }); person(o, r, x + 1.5, z + 0.4); break;
      case 2: // washing on a line
        box(o, x - 1.6, 0, z, 0.12, 1.9, 0.12, WHITE, { lod: 1 }); box(o, x + 1.6, 0, z, 0.12, 1.9, 0.12, WHITE, { lod: 1 }); box(o, x, 1.8, z, 3.2, 0.05, 0.05, WHITE, { lod: 2 });
        for (let i = 0; i < 4; i++) box(o, x - 1.15 + i * 0.75, 0.95, z, 0.55, 0.85, 0.06, pick(r, [0xf2efe6, 0xd8432f, 0x2f8fc0, 0xe9b83a, 0xe57fb0]), { lod: 1 });
        break;
      case 3: parasol(o, r, x, z); person(o, r, x + 1, z + 0.2); break;
      case 4: cyl(o, x, 0.1, z, 2.6, 0.6, 2.6, 0x2f8fc0, { lod: 1 }); cyl(o, x, 0.12, z, 2.3, 0.62, 2.3, 0x4fc4dc, { surf: Surf.Water, lod: 1 }); person(o, r, x + 1.8, z); break; // a paddling pool
      case 5: box(o, x, 0, z, 2, 1.8, 1.7, 0x9a6b42, { surf: Surf.Planks }); roof(o, "gable", x, 1.8, z, 2.3, 0.7, 2.1, 0x5b4a42); break; // a shed
      default: tree(o, r, x, z, range(r, 0.6, 0.85)); flowers(o, r, x + 0.2, z + 1.6, 2, 0.8);
    }
  }
}

export function resLow(l: number, r: Rand): Out {
  const o: Out = [], w = walls(r), tone = pick(r, ROOF_HOME), wc = w.c;
  const face: Opt = { surf: w.brick ? Surf.Brick : Surf.Plaster };
  const kind = r();
  if (l === 1) {
    const path = r() < 0.5 ? 0 : 1.4;
    garden(o, r, path, null, 0.2);
    if (kind < 0.4) {
      // A cottage under a steep roof, its gable or its long side to the road.
      const turned = r() < 0.45;
      wall(o, 0, 0, -1.8, 8, 3, 6.4, wc, Surf.House, 3, 2.3);
      roof(o, "gable", 0, 3, -1.8, 9, 3.2, 7.6, tone, turned);
      if (!turned) dormer(o, -2, 3.3, 0.2, wc, tone);
      chimney(o, 2.4, 4.2, -3, 2.8);
    } else if (kind < 0.7) {
      // A bungalow with a porch.
      wall(o, 0, 0, -1.8, 9.6, 2.9, 6.4, wc, Surf.House, 2.9, 2.4);
      roof(o, "hip", 0, 2.9, -1.8, 10.8, 2.2, 7.7, tone);
      box(o, path, 2.5, 2.4, 4, 0.18, 2, tone, { surf: Surf.Slate }); for (const s of [-1.8, 1.8]) box(o, path + s, 0, 3.2, 0.18, 2.5, 0.18, WHITE);
      box(o, path, 0, 2.4, 4, 0.22, 2, WOOD, { surf: Surf.Planks });
      chimney(o, -3, 3.4, -2.4, 1.9);
    } else {
      // Two wings at a right angle.
      wall(o, 1.6, 0, -2.4, 6, 3, 6, wc, Surf.House, 3, 2.2); roof(o, "gable", 1.6, 3, -2.4, 6.8, 2.6, 7, tone);
      wall(o, -2.6, 0, -1, 4.2, 3, 7, wc, Surf.House, 3, 2.2); roof(o, "gable", -2.6, 3, -1, 5.1, 2.4, 7.8, tone, true);
      chimney(o, 3.4, 3.8, -3.6, 2.4);
    }
    door(o, path, 0.1, kind < 0.7 ? 1.42 : 0.62, pick(r, DOORS));
    box(o, path, 0, (kind < 0.7 ? 1.42 : 0.62) + 0.5, 1.7, 0.18, 0.9, PAVE, { lod: 1 });
    bush(o, r, path - 1.7, 2.5, 0.8); bush(o, r, path + 1.8, 2.4, 0.7);
    yard(o, r, [[-4.4, 5], [4.3, 5]]);
    if (r() < 0.5) tree(o, r, 5, -6, 0.9);
  } else if (l === 2) {
    const side = r() < 0.5 ? 4.6 : 4.2, path = -1;
    garden(o, r, path, side, 0.6);
    // Two storeys with a garage beside it.
    wall(o, -1.6, 0, -2.6, 8.2, 5.9, 7, wc, Surf.House, 2.95, 2.3);
    if (kind < 0.4) { roof(o, "gable", -1.6, 5.9, -2.6, 9.2, 3, 8.1, tone); dormer(o, -3.6, 6.2, -0.5, wc, tone); dormer(o, 0.4, 6.2, -0.5, wc, tone); }
    else if (kind < 0.75) roof(o, "hip", -1.6, 5.9, -2.6, 9.3, 2.8, 8.2, tone);
    else { roof(o, "gable", -1.6, 5.9, -2.6, 9.2, 3.2, 8, tone, true); pane(o, -1.6, 6.6, 0.95, 1.1, 1.2); }
    wall(o, side, 0, -1.6, 4, 2.9, 6, r() < 0.5 ? wc : pick(r, WALL_HOME), Surf.House, 2.9, 3);
    if (r() < 0.5) { flat(o, side, 2.9, -1.6, 4.3, 6.3, 0xb9b3a6, 0.4); fence(o, side, 1.3, 4, false, WHITE, 0.01); planter(o, r, side, 3.3, 0.8, 3.4, 0.7); }
    else roof(o, "gable", side, 2.9, -1.6, 4.6, 1.8, 6.6, tone, true);
    box(o, side, 0.1, 1.45, 2.9, 2.3, 0.14, 0xe6e2d8, { surf: Surf.Planks });
    // A porch over the door, sometimes a bay window or a balcony beside it.
    door(o, path, 0.1, 0.94, pick(r, DOORS));
    add(o, "shed", path, 2.5, 1.7, 2.6, 0.8, 1.6, tone, { surf: Surf.Tiles }); for (const s of [-1.1, 1.1]) box(o, path + s, 0, 2.3, 0.16, 2.6, 0.16, WHITE, { lod: 1 });
    if (r() < 0.5) balcony(o, r, -3.9, 3.05, 0.9, 2.6, 0, 0xcfc8ba, 0xe9e5da); else { box(o, -4, 0.7, 1.2, 2.2, 1.9, 0.8, wc, face); pane(o, -4, 0.95, 1.62, 1.8, 1.4); }
    chimney(o, 1.2, 6.6, -4, 2.7);
    car(o, r, side, 0.14, 5, true);
    yard(o, r, [[-4.6, 5.2]]);
    tree(o, r, 5, -6.3, 0.95);
    if (r() < 0.6) person(o, r, path + 0.2, 4);
  } else if (kind < 0.4) {
    // A modern villa: white cubes, glass, a pool.
    garden(o, r, 2.6, 5, 0.9);
    box(o, -0.5, 0, -3.2, 11, 3.2, 7.2, 0xefece4, { surf: Surf.Plaster });
    wall(o, -2.4, 0.1, 0.45, 6, 2.9, 0.4, 0x7f97a4, Surf.Glass, 3, 1.6);
    flat(o, -0.5, 3.2, -3.2, 11.6, 7.8, 0xe4e0d6, 0.45);
    wall(o, 1.4, 3.6, -3.8, 7.4, 3, 5.4, pick(r, [0xefece4, 0x9a7050, 0x6c7278]), Surf.Grid, 3, 2.4);
    flat(o, 1.4, 6.6, -3.8, 8, 6, 0xe4e0d6, 0.4);
    box(o, -4, 3.65, -1.6, 3.6, 0.12, 3.6, 0xb98a5a, { surf: Surf.Planks }); parasol(o, r, -4, -1.6, 3.7); balcony(o, r, -4, 3.65, 0.4, 3.6, 0, 0xe4e0d6, 0x9fc0cc, 0.2, true);
    door(o, 2.6, 0.1, 0.44, pick(r, DOORS), 1.3, 2.4);
    box(o, -3.4, 0.05, 4.2, 6, 0.16, 4, 0xd8d0bf, { surf: Surf.Paving, a: 0.9 }); box(o, -3.6, 0.1, 4.2, 4.6, 0.16, 2.4, 0x35bdd6, { surf: Surf.Water });
    for (const s of [-5.4, -3.6]) box(o, s, 0.2, 2.6, 0.7, 0.35, 1.7, WHITE, { lod: 1 });
    person(o, r, -0.8, 5); car(o, r, 5, 0.14, 5, true, pick(r, [0x22262c, 0xefefec, 0xc8372d]), "car");
    poplar(o, r, 6, -1.5, 6.4); poplar(o, r, 6, 0.4, 5.8); tree(o, r, -5.4, -7, 0.9);
  } else if (kind < 0.72) {
    // A villa with a round tower.
    garden(o, r, -0.4, 4.9, 0.9);
    wall(o, -1.6, 0, -2.8, 8.4, 6.2, 7.6, wc, Surf.House, 3.1, 2.2);
    roof(o, "hip", -1.6, 6.2, -2.8, 9.4, 3.4, 8.7, tone);
    cyl(o, -5, 0, 0.6, 3.2, 7.4, 3.2, wc, face); cone(o, -5, 7.4, 0.6, 4, 3.6, 4, tone, { surf: Surf.Tiles });
    for (const y of [1, 4.2]) pane(o, -5, y, 2.18, 1, 1.4);
    wall(o, 4.4, 0, -2.2, 4, 3.4, 6, wc, Surf.House, 3.4, 2); roof(o, "hip", 4.4, 3.4, -2.2, 4.6, 1.8, 6.8, tone, false);
    box(o, -0.4, 3, 2.2, 4, 0.25, 2.6, WHITE); for (const s of [-1.8, 1.8]) cyl(o, -0.4 + s, 0, 3.2, 0.34, 3, 0.34, WHITE); balcony(o, r, -0.4, 3.25, 1, 4, 0, WHITE, WHITE, 2.4);
    box(o, -0.4, 0, 2.2, 4.4, 0.35, 2.8, PAVE, { surf: Surf.Paving }); door(o, -0.4, 0.3, 1.06, pick(r, DOORS), 1.5, 2.3);
    dormer(o, 0.8, 6.6, -0.6, wc, tone); chimney(o, -3.8, 7.2, -4.6, 3.2);
    flowers(o, r, -4.6, 5.4, 2.6, 1.6); flowers(o, r, 2.4, 5, 1.6, 2.6); car(o, r, 4.9, 0.14, 5, true);
    tree(o, r, 5.2, -6.6, 1); person(o, r, 1, 5.4);
  } else {
    // A country house: half-timbered upstairs, two gables to the road.
    garden(o, r, 0, null, 0.9);
    wall(o, 0, 0, -2.6, 11, 3, 7.4, pick(r, BRICKS), Surf.House, 3, 2.2);
    box(o, 0, 3, -2.6, 11.3, 0.25, 7.7, 0x4a3426);
    wall(o, 0, 3.2, -2.6, 11, 2.7, 7.4, 0xf3ead6, Surf.House, 2.7, 2.2);
    roof(o, "gable", 0, 5.9, -2.6, 12, 3.6, 8.6, tone);
    for (const x of [-3.4, 3.4]) {
      box(o, x, 0, 1.4, 3.6, 5.9, 1.4, 0xf3ead6, { surf: Surf.Plaster }); roof(o, "gable", x, 5.9, 0.4, 4.2, 2.8, 4, tone, true);
      pane(o, x, 0.8, 2.12, 1.9, 1.6); pane(o, x, 3.7, 2.12, 1.6, 1.4);
      for (const s of [-1.7, 0, 1.7]) box(o, x + s, 3, 2.12, 0.18, 2.9, 0.08, 0x4a3426, { lod: 1 }); box(o, x, 5.6, 2.12, 3.6, 0.2, 0.08, 0x4a3426, { lod: 1 }); box(o, x, 3, 2.12, 3.6, 0.2, 0.08, 0x4a3426, { lod: 1 });
    }
    door(o, 0, 0.1, 1.14, pick(r, DOORS), 1.4, 2.3); add(o, "shed", 0, 2.6, 2, 2.8, 0.8, 1.6, tone, { surf: Surf.Tiles });
    chimney(o, -4.6, 7, -3.4, 3.6); chimney(o, 4.6, 7, -3.4, 3.6);
    benchAt(o, 1.9, 3); hedge(o, r, -2.4, 4.6, 0.6, 4, 0.8); hedge(o, r, 2.4, 5.2, 0.6, 3, 0.8);
    tree(o, r, -5, 5.4, 1.05); tree(o, r, 5, 5.2, 0.9); flowers(o, r, -4, 3.2, 3, 0.8); flowers(o, r, 4, 3.2, 3, 0.8); person(o, r, 0.4, 5);
  }
  return o;
}

/** The ground round a block of flats: paving, green, bikes, a corner to sit or play. */
function court(o: Out, r: Rand): void {
  patch(o, 0, 0, 13.6, 15.6, 0xc6beae, Surf.Paving, { a: 1.3 });
  const s = r() < 0.5 ? -1 : 1;
  box(o, s * 4.7, 0, 6, 3.8, 0.24, 3.2, LAWN, { surf: Surf.Grass, b: 1 }); tree(o, r, s * 5, 6.2, range(r, 0.8, 1.05), 0.1); hedge(o, r, s * 4.7, 7.5, 3.8, 0.5, 0.8, 0.1);
  if (r() < 0.5) { benchAt(o, s * 2, 6.6, Math.PI * (r() < 0.5 ? 0 : 1)); person(o, r, s * 2 + 1.6, 6.4); }
  const t = r();
  if (t < 0.35) { car(o, r, -s * 4.9, 0.12, 6.1, true); car(o, r, -s * 2.6, 0.12, 6.1, true); }
  else if (t < 0.6) { slide(o, -s * 4.6, 5.6, pick(r, SHOP)); person(o, r, -s * 2.9, 6.4); }
  else { box(o, -s * 4.7, 0, 6, 3.8, 0.24, 3.2, LAWN, { surf: Surf.Grass, b: 1 }); tree(o, r, -s * 4.6, 6, range(r, 0.7, 0.95), 0.1); bins(o, -s * 2.4, 5.4, true); }
  person(o, r, range(r, -1, 1), 7);
}
function entrance(o: Out, r: Rand, z: number, trim: number, w = 3): void {
  pane(o, 0, 0.1, z + 0.04, w * 0.8, 2.6, true, { a: 1 });
  box(o, 0, 2.9, z + 0.9, w + 0.8, 0.22, 1.9, trim); for (const s of [-1, 1]) cyl(o, s * (w / 2 + 0.2), 0, z + 1.6, 0.18, 2.9, 0.18, CHROME, { lod: 1 });
  planter(o, r, -w / 2 - 0.9, 0.1, z + 0.6, 0.8, 0.8, trim); planter(o, r, w / 2 + 0.9, 0.1, z + 0.6, 0.8, 0.8, trim);
}
export function resHigh(l: number, r: Rand): Out {
  const o: Out = [], brick = r() < 0.4, c = brick ? pick(r, BRICKS) : pick(r, APT), trim = pick(r, [0xe9e3d4, 0x6c7278, 0x9a7a58, 0xf2f0ea]), kind = r();
  const rail = pick(r, [0xe9e5da, 0x5b6a78, 0x9fc0cc, 0xb98a5a, 0x4a5a50]);
  court(o, r);
  if (l === 1) {
    if (kind < 0.5) {
      // A long house with a pitched roof and balconies to the road.
      wall(o, 0, 0, -1.8, 11.4, 11.8, 9, c, Surf.Flats, 2.95, 2.3);
      box(o, 0, 11.8, -1.8, 11.8, 0.3, 9.4, trim); roof(o, "hip", 0, 12.1, -1.8, 12, 3, 9.6, pick(r, ROOF_HOME));
      for (const x of [-3.6, 3.6]) for (let f = 1; f < 4; f++) balcony(o, r, x, f * 2.95, 2.7, 3, 0, trim, rail);
      chimney(o, -3, 13, -3.4, 2.4); chimney(o, 3.4, 13, -3.4, 2.4);
    } else {
      wall(o, 0, 0, -1.8, 11.2, 11.8, 9, c, Surf.Flats, 2.95, 2.3); flat(o, 0, 11.8, -1.8, 11.7, 9.5, trim);
      // A stairwell of glass in the middle, balconies either side.
      wall(o, 0, 3, 2.4, 2.4, 9.6, 1.2, 0x7fa4b4, Surf.Glass, 2.95, 1.2); box(o, 0, 12.6, 2.4, 2.8, 0.25, 1.6, trim);
      for (const x of [-3.7, 3.7]) for (let f = 1; f < 4; f++) balcony(o, r, x, f * 2.95, 2.7, 3, 0, trim, rail, 1.2, r() < 0.5);
      roofGear(o, r, 0, 12.35, -2.2, 10.6, 8.2);
    }
    entrance(o, r, 2.75, trim);
  } else if (l === 2) {
    const h = 23.6;
    if (kind < 0.5) {
      // A tower with corner balconies on every floor.
      wall(o, 0, 0, -1.8, 10.4, h, 9.4, c, Surf.Flats, 2.95, 2.2); flat(o, 0, h, -1.8, 10.9, 9.9, trim);
      for (let f = 1; f < 8; f++) { balcony(o, r, -3.4, f * 2.95, 2.9, 3.2, 0, trim, rail, 1.25); balcony(o, r, 3.4, f * 2.95, 2.9, 3.2, 0, trim, rail, 1.25); if (f % 2) { balcony(o, r, 5.2, f * 2.95, -2, 3, 1, trim, rail, 1); balcony(o, r, -5.2, f * 2.95, -2, 3, 3, trim, rail, 1); } }
      roofGear(o, r, 0, h + 0.55, -1.8, 10, 9);
    } else {
      // Two slabs of different height, the lower one with a garden on its roof.
      wall(o, -2.2, 0, -2.2, 6.6, h, 9, c, Surf.Flats, 2.95, 2.2); flat(o, -2.2, h, -2.2, 7.1, 9.5, trim); roofGear(o, r, -2.2, h + 0.55, -2.2, 6.6, 9, "gear");
      const c2 = pick(r, APT); wall(o, 3.6, 0, -1.2, 5, 14.75, 9.6, c2, Surf.Flats, 2.95, 2.4); flat(o, 3.6, 14.75, -1.2, 5.4, 10, trim); roofGear(o, r, 3.6, 15.3, -1.2, 5.2, 9.6, "garden");
      for (let f = 1; f < 8; f++) balcony(o, r, -2.2, f * 2.95, 2.3, 4.8, 0, trim, rail, 1.3); for (let f = 1; f < 5; f++) balcony(o, r, 3.7, f * 2.95, 3.6, 3, 0, trim, rail, 0.9);
    }
    entrance(o, r, kind < 0.5 ? 2.95 : 3.7, trim, 2.6);
  } else {
    // The tallest homes: a base with shops, a tower, and a crown.
    wall(o, 0, 0, -1.2, 12.4, 4.4, 11.4, brick ? 0xd8cdb8 : c, Surf.Shop, 4.4, 3); flat(o, 0, 4.4, -1.2, 12.8, 11.8, trim, 0.5);
    box(o, 0, 3.5, 4.7, 12.6, 0.5, 0.5, trim); awning(o, -4, 2.8, 4.55, 3, pick(r, SHOP)); awning(o, 4, 2.8, 4.55, 3, pick(r, SHOP));
    const top = r() < 0.5, y = 4.9;
    if (kind < 0.45) {
      // Stepped: every part a little slimmer.
      wall(o, 0, y, -1.9, 9.6, 20.6, 9, c, Surf.Flats, 2.95, 2.2); flat(o, 0, y + 20.6, -1.9, 10.1, 9.5, trim);
      wall(o, 0, y + 21.1, -2.2, 7.4, 11.8, 7, c, Surf.Flats, 2.95, 2.2); flat(o, 0, y + 32.9, -2.2, 7.9, 7.5, trim);
      for (let f = 1; f < 7; f++) for (const x of [-3, 3]) balcony(o, r, x, y + f * 2.95, 2.6, 2.8, 0, trim, rail, 1.1); for (let f = 1; f < 4; f++) balcony(o, r, 0, y + 21.1 + f * 2.95, 1.3, 4, 0, trim, rail, 1);
      planter(o, r, -4.2, y + 21.2, 1.6, 1.4, 1, trim); planter(o, r, 4.2, y + 21.2, 1.6, 1.4, 1, trim);
      if (top) { wall(o, 0, y + 33.4, -2.2, 4, 3, 4, 0xe9e3d4, Surf.Flats, 3, 2); roof(o, "pyramid", 0, y + 36.4, -2.2, 4.8, 3.4, 4.8, pick(r, [0x3f8f86, 0x9c3f2e, 0x465062]), false, { surf: Surf.Seams }); }
      else roofGear(o, r, 0, y + 33.4, -2.2, 7.4, 7, pick(r, ["garden", "tank", "pool"] as const));
    } else if (kind < 0.75) {
      // Two slabs side by side with a glass joint, balconies wrapping the corner.
      wall(o, -2.7, y, -2, 4.8, 32.4, 8.8, c, Surf.Flats, 2.95, 2.3); wall(o, 2.9, y, -1.6, 4.4, 26.5, 8.4, pick(r, APT), Surf.Flats, 2.95, 2.3); wall(o, 0.2, y, -2.2, 1.6, 29.5, 7.4, 0x6f97a8, Surf.Glass, 2.95, 1.6);
      flat(o, -2.7, y + 32.4, -2, 5.2, 9.2, trim); flat(o, 2.9, y + 26.5, -1.6, 4.8, 8.8, trim); box(o, 0.2, y + 29.5, -2.2, 1.7, 0.3, 7.6, trim);
      for (let f = 1; f < 11; f++) balcony(o, r, -2.7, y + f * 2.95, 2.4, 4, 0, trim, rail, 1.2, true); for (let f = 1; f < 9; f++) balcony(o, r, 2.9, y + f * 2.95, 2.6, 3.6, 0, trim, rail, 1);
      roofGear(o, r, -2.7, y + 32.95, -2, 5, 9, "tank"); roofGear(o, r, 2.9, y + 27.05, -1.6, 4.8, 8.6, "garden");
    } else {
      // A round tower with ring-shaped balconies.
      cyl(o, 0, y, -1.9, 8.2, 32.6, 8.2, 0x7f9fb0, { surf: Surf.Plaster });
      wall(o, 0, y, -1.9, 5.9, 32.4, 5.9, 0x6f97a8, Surf.Glass, 2.95, 1.5, { ry: 0 }); wall(o, 0, y, -1.9, 5.85, 32.4, 5.85, 0x6f97a8, Surf.Glass, 2.95, 1.5, { ry: Math.PI / 4 });
      for (let f = 1; f <= 11; f++) { cyl(o, 0, y + f * 2.95 - 0.35, -1.9, 9.8, 0.35, 9.8, trim); if (f < 11) cyl(o, 0, y + f * 2.95, -1.9, 9.7, 0.7, 9.7, rail, { lod: 1 }); }
      box(o, 0, y + 32.5, -1.9, 3, 2.2, 3, GREY, { surf: Surf.Plaster }); for (const [x, z] of [[-3, -0.4], [2.8, -3.4], [2.6, 0.4], [-2.6, -4]] as const) tree(o, r, x, z, 0.5, y + 32.4, 1);
    }
  }
  return o;
}
