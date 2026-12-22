// Shops, shopping centres, hotels and offices.
import { Surf } from "../parts";
import {
  APT, ASPHALT, BRICKS, CHROME, COM_GLASS, DARK, LAWN, Out, ROOF_HOME, Rand, SHOP, WALL_HOME, WHITE, WOOD, add, awning, balcony, benchAt, bins, box, car, cyl, cone, dome, door, flagAt, flat, flowers,
  hedge, helipad, lampAt, pane, parasol, patch, person, pick, planter, poplar, range, roof, roofGear, sign, tree, wall,
} from "./kit";

const ground = (o: Out, c = 0xc9c1b1, a = 1.2) => patch(o, 0, 0, 13.6, 15.6, c, Surf.Paving, { a });
/** Tables under parasols. */
function terrace(o: Out, r: Rand, x: number, z: number, n: number, c: number): void {
  for (let i = 0; i < n; i++) { const tx = x + (i - (n - 1) / 2) * 2.9; parasol(o, r, tx, z, 0.1, c); person(o, r, tx - 0.85, z + 0.2, 0.1); if (r() < 0.6) person(o, r, tx + 0.85, z - 0.1, 0.1); for (const s of [-0.85, 0.85]) box(o, tx + s, 0.1, z, 0.5, 0.5, 0.5, WOOD, { lod: 2 }); }
}

export function comLow(l: number, r: Rand): Out {
  const o: Out = [], c1 = pick(r, SHOP), c2 = pick(r, SHOP), body = pick(r, [...WALL_HOME, ...BRICKS]), brick = BRICKS.includes(body), kind = r();
  ground(o);
  if (l === 1) {
    if (kind < 0.34) {
      // A corner shop with a flat above it, vegetables on the pavement.
      wall(o, 0, 0, -1.8, 9, 3.6, 7.4, body, Surf.Shop, 3.6, 2.6); box(o, 0, 3.6, -1.8, 9.3, 0.3, 7.7, WHITE); wall(o, 0, 3.9, -1.8, 9, 2.9, 7.4, body, Surf.House, 2.9, 2.2);
      roof(o, "hip", 0, 6.8, -1.8, 10, 2.6, 8.4, pick(r, ROOF_HOME)); awning(o, 0, 2.6, 1.95, 8.6, c1, 1.7); sign(o, 0, 3.3, 2.05, 6.4, 0.9, c1);
      for (let i = 0; i < 4; i++) { box(o, -3 + i * 1.5, 0.1, 3.4, 1.2, 0.7, 0.9, WOOD, { surf: Surf.Planks, lod: 1 }); box(o, -3 + i * 1.5, 0.75, 3.4, 1.05, 0.25, 0.75, [0xd8432f, 0xe9a227, 0x6aa840, 0x8a5fc4][i] as number, { surf: Surf.Leaves, lod: 1 }); }
      person(o, r, 3.8, 3.6); person(o, r, 1.6, 5.4);
    } else if (kind < 0.67) {
      // A café with a terrace; a huge cup stands on the roof.
      wall(o, 0, 0, -2.4, 10, 3.9, 6.6, body, Surf.Shop, 3.9, 2.6); flat(o, 0, 3.9, -2.4, 10.4, 7, c1); awning(o, 0, 2.8, 0.95, 9.6, c1, 1.6); sign(o, 1.6, 4.4, 0.6, 5.6, 1.3, c1);
      cyl(o, -3.4, 4.45, -1, 1.9, 1.7, 1.9, WHITE); cyl(o, -3.4, 5.9, -1, 1.65, 0.3, 1.65, 0x5a3422); cyl(o, -3.4, 4.45, -1, 2.9, 0.15, 2.9, WHITE);
      terrace(o, r, 0, 4.3, 3, c1); planter(o, r, 0, 0.1, 6.6, 9, 0.7, WOOD);
    } else {
      // A diner with a round corner and a tall sign.
      wall(o, -0.8, 0, -2, 9.6, 3.8, 7, 0xe9e4da, Surf.Shop, 3.8, 2.4); box(o, -0.8, 3, -2, 9.9, 0.35, 7.3, c1, { surf: Surf.Glow }); flat(o, -0.8, 3.8, -2, 10, 7.4, 0xe9e4da);
      cyl(o, 5, 0, 3.4, 0.4, 9, 0.4, CHROME); sign(o, 5, 6.2, 3.4, 3.2, 2.6, c1, { a: 1 }); sign(o, 5, 5.2, 3.4, 2.6, 0.8, c2, { a: 1 });
      patch(o, -0.6, 5, 11.6, 4.6, ASPHALT, Surf.Asphalt, { h: 0.16, b: 2.6 }); for (const x of [-5, -2.4, 0.2]) if (r() < 0.8) car(o, r, x, 0.16, 5, true); person(o, r, 3.6, 2.4);
    }
    door(o, kind < 0.34 ? 3 : 0, 0.1, kind < 0.34 ? 1.94 : kind < 0.67 ? 0.94 : 1.54, DARK); bins(o, -5.8, 2.4, true); if (r() < 0.7) tree(o, r, 5.6, 6.2, 0.75);
    if (kind >= 0.34) roofGear(o, r, 0.8, 4.45, -3, 5, 4.8, "gear");
  } else if (l === 2) {
    // Two old houses wall to wall, with shops below and flats above.
    for (let i = 0; i < 2; i++) {
      const x = i ? 3.3 : -3.3, c = i ? pick(r, [...APT, ...BRICKS]) : body, s = i ? c2 : c1, h = i === (kind < 0.5 ? 0 : 1) ? 8.7 : 5.8, tone = pick(r, ROOF_HOME);
      wall(o, x, 0, -1.8, 6.5, 3.8, 8.4, i ? 0xe4dccb : 0x4a5560, Surf.Shop, 3.8, 2.2); box(o, x, 3.8, -1.8, 6.6, 0.3, 8.7, WHITE); wall(o, x, 4.1, -1.8, 6.5, h, 8.4, c, r() < 0.4 ? Surf.Stone : Surf.House, 2.9, 2.1);
      if (r() < 0.55) { roof(o, "gable", x, 4.1 + h, -1.8, 6.6, 2.6, 9.4, tone, r() < 0.4); } else { flat(o, x, 4.1 + h, -1.8, 6.7, 8.8, WHITE); roofGear(o, r, x, 4.65 + h, -1.8, 6.4, 8); }
      sign(o, x, 2.95, 2.5, 5.2, 0.85, s); if (r() < 0.6) awning(o, x, 2.3, 2.42, 5.6, s, 1.3); box(o, x + 2.9, 4.6, 2.9, 0.1, 1.5, 1.1, s, { surf: Surf.Glow, lod: 1 });
      for (let f = 1; f < h / 2.9; f++) if (r() < 0.7) balcony(o, r, x, 4.1 + f * 2.9, 2.4, 3, 0, WHITE, 0x3a4048, 0.8); door(o, x + 2.3, 0.1, 2.44, pick(r, [0x7a4a32, 0x2f5f8f, 0x9c3b30]));
      person(o, r, x + range(r, -2, 2), 4.4); void brick;
    }
    if (r() < 0.5) terrace(o, r, -3, 5.6, 2, c1); else { car(o, r, -3.6, 0.12, 6.2, false); person(o, r, -1, 5.4); } benchAt(o, 3.4, 6.4, Math.PI); tree(o, r, 6, 6.4, 0.8); lampAt(o, 0, 6.6, 4.2);
  } else if (kind < 0.55) {
    // A supermarket with its car park.
    wall(o, 0, 0, -3.6, 12.8, 5, 8, 0xe9e4d8, Surf.Shop, 5, 3.2); box(o, 0, 4, -3.6, 13, 1.5, 8.2, c1); flat(o, 0, 5.5, -3.6, 13.1, 8.3, 0xe9e4d8, 0.4);
    sign(o, -2.4, 5.2, 0.7, 6, 1.9, c1); add(o, "barrel", 4, 0.1, 1, 3.6, 4.6, 3, 0x7fa4b4, { ry: Math.PI / 2, surf: Surf.Seams }); pane(o, 4, 0.1, 2.55, 2.4, 2.6, true, { a: 1 });
    patch(o, 0, 4.9, 13, 5, ASPHALT, Surf.Asphalt, { h: 0.16, b: 2.6 }); for (const x of [-5.2, -2.6, 0, 2.6, 5.2]) if (r() < 0.75) car(o, r, x, 0.16, 5, true); person(o, r, 1.6, 2.4); person(o, r, 5.8, 2.6);
    for (let i = 0; i < 3; i++) box(o, -4 + i * 3.4, 5.9, -4.4, 1.8, 0.9, 1.5, 0xc3c8cc, { lod: 1 }); box(o, 3.5, 6, -5, 4, 0.12, 1.6, 0x1b2f5c, { rx: 0.4, surf: Surf.Solar, lod: 1 }); lampAt(o, 6.3, 7, 5, Math.PI);
  } else {
    // A small arcade: glass hall in the middle, shops on both sides.
    for (const s of [-1, 1]) { wall(o, s * 4.4, 0, -1.8, 4.6, 6.4, 10, s < 0 ? body : pick(r, APT), Surf.Shop, 3.2, 2.2); flat(o, s * 4.4, 6.4, -1.8, 4.9, 10.4, WHITE); sign(o, s * 4.4, 3, 3.35, 3.8, 0.9, s < 0 ? c1 : c2); awning(o, s * 4.4, 2.2, 3.25, 4.2, s < 0 ? c1 : c2, 1.2); roofGear(o, r, s * 4.4, 6.95, -1.8, 4.9, 9.4, s < 0 ? "garden" : "gear"); }
    wall(o, 0, 0, -1.6, 4.2, 7, 9.6, 0x86aebc, Surf.Glass, 3.5, 1.4); add(o, "barrel", 0, 7, -1.6, 9.8, 2.4, 4.4, 0x8fb8c6, { ry: Math.PI / 2, surf: Surf.Seams }); sign(o, 0, 4.6, 3.35, 3.4, 1.2, c1);
    pane(o, 0, 0.1, 3.3, 2.8, 3, true, { a: 1 }); terrace(o, r, -4, 6, 1, c1); terrace(o, r, 4, 6, 1, c2); planter(o, r, 0, 0.1, 6.8, 2.6, 0.9); person(o, r, 0.4, 5); person(o, r, -1, 5.8);
  }
  return o;
}

/** The base every big building in the centre stands on: shop windows, a canopy, trees in pots, people. */
function plinth(o: Out, r: Rand, c: number, h: number, sign1: number, w = 12.8, d = 12, z = -1): number {
  ground(o, 0xbdb7aa, 1.4);
  const f = z + d / 2;
  wall(o, 0, 0, z, w, h, d, c, Surf.Shop, h, 2.8); flat(o, 0, h, z, w + 0.4, d + 0.4, c, 0.5);
  box(o, 0, h - 1.15, f + 0.7, w * 0.62, 0.22, 1.6, CHROME); sign(o, 0, h - 0.9, f + 0.14, w * 0.5, 0.95, sign1);
  pane(o, 0, 0.1, f + 0.05, 2.6, 2.6, true, { a: 1 });
  for (const s of [-1, 1]) { planter(o, r, s * 5.4, 0.1, 6.9, 1.5, 1.2, 0x8f8a7e); tree(o, r, s * 5.4, 6.9, 0.7, 0.5); }
  for (let i = 0; i < 3; i++) person(o, r, range(r, -4, 4), range(r, 5.9, 7.4));
  lampAt(o, -2.9, 7.2, 4.2, Math.PI);
  return f;
}
/** What a tower ends in. */
function crown(o: Out, r: Rand, x: number, y: number, z: number, sx: number, sz: number, c: number, glass: number): void {
  const k = r();
  if (k < 0.22) { roof(o, "pyramid", x, y, z, sx * 0.94, sx * 0.62, sz * 0.94, pick(r, [0xd0a03a, 0x3f8f86, 0x465062]), false, { surf: Surf.Seams }); cyl(o, x, y + sx * 0.6, z, 0.24, 4, 0.24, CHROME); }
  else if (k < 0.42) { flat(o, x, y, z, sx + 0.3, sz + 0.3, WHITE); for (let i = 0; i < 4; i++) { const s = i < 2 ? -1 : 1, al = i % 2 === 0; box(o, x + (al ? 0 : s * (sx / 2 - 0.12)), y + 0.5, z + (al ? s * (sz / 2 - 0.12) : 0), al ? sx : 0.24, 2.6, al ? 0.24 : sz, c, { surf: Surf.Stripes, a: 0.8 }); } sign(o, x, y + 0.9, z + sz / 2 + 0.15, sx * 0.8, 1.8, c); roofGear(o, r, x, y + 0.5, z, sx, sz, "gear"); }
  else if (k < 0.6) { add(o, "shed", x, y, z, sx, sx * 0.55, sz, glass, { surf: Surf.Seams }); cyl(o, x + sx * 0.3, y, z - sz * 0.3, 0.2, sx * 0.55 + 5, 0.2, 0xd8432f); }
  else if (k < 0.78) { flat(o, x, y, z, sx + 0.3, sz + 0.3, WHITE); helipad(o, x, y + 0.5, z, Math.min(sx, sz) * 0.86); }
  else { flat(o, x, y, z, sx + 0.3, sz + 0.3, WHITE); wall(o, x, y + 0.5, z, sx * 0.62, 3, sz * 0.62, glass, Surf.Glass, 3, 1.5); flat(o, x, y + 3.5, z, sx * 0.68, sz * 0.68, WHITE, 0.4); cyl(o, x, y + 3.9, z, 0.5, 3, 0.5, CHROME); cyl(o, x, y + 6.9, z, 0.2, 5, 0.2, 0xd8432f); for (const s of [-1, 1]) planter(o, r, x + s * sx * 0.4, y + 0.55, z + sz * 0.38, 1, 0.8); }
}

export function comHigh(l: number, r: Rand): Out {
  const o: Out = [], glass = pick(r, COM_GLASS), c1 = pick(r, SHOP), stone = pick(r, [...APT, 0xcfc3ac, 0xb9ada0]), kind = r();
  if (l === 1) {
    const f = plinth(o, r, stone, 4.2, c1);
    if (kind < 0.5) {
      // A department store with tall windows between pillars, flags over the door.
      wall(o, 0, 4.7, -1, 12, 10.2, 11, stone, Surf.Stone, 3.4, 2); flat(o, 0, 14.9, -1, 12.6, 11.6, stone, 0.7);
      for (let i = 0; i < 6; i++) box(o, -5.5 + i * 2.2, 4.7, f - 0.42, 0.45, 10.2, 0.3, WHITE); sign(o, 0, 15.5, 4.2, 8, 1.8, c1); roofGear(o, r, 0, 15.6, -2.4, 11, 8);
      for (const s of [-4.6, 4.6]) flagAt(o, s, f - 0.1, c1, 5, 4.6);
    } else {
      wall(o, 0, 4.7, -1.2, 11.4, 10, 10.4, glass, Surf.Glass, 3.3, 1.5); flat(o, 0, 14.7, -1.2, 11.9, 10.9, WHITE); roofGear(o, r, 0, 15.25, -1.2, 11, 10, pick(r, ["garden", "gear", "pool"] as const));
      for (const s of [-1, 1]) box(o, s * 5.8, 4.7, -1.2, 0.4, 11, 10.6, c1); sign(o, -2.6, 12, 4.15, 5.6, 2.2, c1);
    }
  } else if (l === 2) {
    plinth(o, r, stone, 4.6, c1);
    if (kind < 0.45) {
      // A hotel: windows in a grid, balconies in the middle, its name on the roof.
      wall(o, 0, 5.1, -1.6, 10.8, 24, 9, stone, Surf.Grid, 3, 2.1); flat(o, 0, 29.1, -1.6, 11.3, 9.5, WHITE); for (let f = 1; f < 8; f++) balcony(o, r, 0, 5.1 + f * 3, 2.9, 4, 0, WHITE, 0x3a4048, 0.9);
      sign(o, 0, 30, 2.6, 8, 2, c1, { a: 1 }); for (const s of [-3, 3]) box(o, s, 29.6, 2.4, 0.2, 1, 0.2, STEELY); roofGear(o, r, 0, 29.65, -2.4, 10, 7, "pool");
      sign(o, 5.62, 12, 1.6, 1.4, 12, c1, { ry: Math.PI / 2, surf: Surf.Glow });
    } else {
      // Two glass blocks pushed into each other.
      wall(o, -1.4, 5.1, -2, 8, 26.4, 8.4, glass, Surf.Glass, 3.3, 1.5); flat(o, -1.4, 31.5, -2, 8.4, 8.8, WHITE); wall(o, 2.9, 5.1, -0.6, 6.2, 18, 8.4, pick(r, COM_GLASS), Surf.Ribbon, 3, 2); flat(o, 2.9, 23.1, -0.6, 6.6, 8.8, WHITE);
      roofGear(o, r, 2.9, 23.65, -0.6, 6.2, 8.4, "garden"); roofGear(o, r, -1.4, 32.05, -2, 8, 8, "gear"); sign(o, -2.6, 28.4, 2.32, 4.6, 1.9, c1); box(o, -5.55, 5.1, -2, 0.5, 28.4, 8.6, c1);
    }
  } else {
    plinth(o, r, kind < 0.5 ? stone : 0x59636e, 5, c1);
    const y = 5.5;
    if (kind < 0.4) {
      // An old skyscraper of stone that steps back towards its top.
      wall(o, 0, y, -1.6, 10.6, 17, 9.6, stone, Surf.Stone, 3.4, 1.9); flat(o, 0, y + 17, -1.6, 11, 10, WHITE, 0.6); wall(o, 0, y + 17.6, -1.6, 8.4, 13.6, 7.6, stone, Surf.Stone, 3.4, 1.9); flat(o, 0, y + 31.2, -1.6, 8.8, 8, WHITE, 0.6); wall(o, 0, y + 31.8, -1.6, 6, 6.8, 5.4, stone, Surf.Stone, 3.4, 1.9);
      box(o, 0, y + 38.6, -1.6, 6.5, 0.6, 5.9, WHITE); roof(o, "pyramid", 0, y + 39.2, -1.6, 6, 5, 5.4, pick(r, [0x3f8f86, 0xd0a03a]), false, { surf: Surf.Seams }); cyl(o, 0, y + 43.6, -1.6, 0.25, 4, 0.25, 0xd0a03a);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(o, sx * 4.7, y + 17.6, -1.6 + sz * 4.3, 1, 2.2, 1, WHITE); box(o, sx * 3.6, y + 31.8, -1.6 + sz * 3.3, 0.8, 1.8, 0.8, WHITE); }
    } else if (kind < 0.7) {
      // Glass with bright fins, wrapped round the corner.
      wall(o, 0, y, -1.8, 10, 34, 9, glass, Surf.Glass, 3.4, 1.5); for (let i = 0; i < 4; i++) box(o, -4.8 + i * 3.2, y, 2.78, 0.35, 36, 0.5, WHITE); for (const s of [-1, 1]) for (const z of [-5, -2, 1]) box(o, s * 5.1, y, z, 0.4, 35, 0.35, WHITE);
      for (const t of [11.5, 23]) box(o, 0, y + t, -1.8, 10.8, 0.8, 9.8, c1, { surf: Surf.Glow }); crown(o, r, 0, y + 34, -1.8, 10, 9, c1, glass);
    } else {
      // Two slim towers joined by a bridge.
      const g2 = pick(r, COM_GLASS);
      wall(o, -3.2, y, -2.2, 5, 36, 7.4, glass, Surf.Glass, 3.4, 1.4); wall(o, 3.2, y, -1.2, 5, 28, 7.4, g2, Surf.Glass, 3.4, 1.4); wall(o, 0, y + 17, -1.7, 2.6, 3.6, 3.4, WHITE, Surf.Ribbon, 3.4, 1.4); flat(o, 0, y + 20.6, -1.7, 2.8, 3.6, WHITE, 0.3);
      crown(o, r, -3.2, y + 36, -2.2, 5, 7.4, c1, glass); flat(o, 3.2, y + 28, -1.2, 5.4, 7.8, WHITE); roofGear(o, r, 3.2, y + 28.5, -1.2, 5.2, 7.4, "garden"); sign(o, 3.2, y + 24.4, 2.6, 4, 2, c1);
    }
  }
  return o;
}
const STEELY = 0x59636e;

export function office(l: number, r: Rand): Out {
  const o: Out = [], glass = pick(r, [0x3f7f95, 0x4f8fa6, 0x5f7f98, 0x2f6a80, 0x7f98a0]), stone = pick(r, [0xc9c4b8, 0xb9c0c4, 0xd8d2c4, 0xa9a49a]), kind = r();
  if (l === 1) {
    ground(o, 0xb9b8b2, 1.5);
    if (kind < 0.5) { wall(o, 0, 0, -1.6, 11.8, 14.4, 9.6, stone, Surf.Ribbon, 3.6, 2); flat(o, 0, 14.4, -1.6, 12.2, 10, stone); roofGear(o, r, 0, 14.95, -1.6, 11.6, 9.4); wall(o, -3.6, 0.1, 3, 3.6, 14.2, 1.4, glass, Surf.Glass, 3.6, 1.2); box(o, -3.6, 14.2, 3, 4, 1.4, 1.8, stone); }
    else { wall(o, 0, 3.6, -1.6, 12, 10.8, 9.8, stone, Surf.Grid, 3.6, 2); wall(o, 0, 0, -1.8, 9.6, 3.6, 8, glass, Surf.Glass, 3.6, 1.6); for (let i = 0; i < 4; i++) for (const z of [-6, 2.8]) cyl(o, -5.4 + i * 3.6, 0, z, 0.55, 3.6, 0.55, WHITE); flat(o, 0, 14.4, -1.6, 12.4, 10.2, stone); roofGear(o, r, 0, 14.95, -1.6, 11.6, 9.4, "solar"); }
    pane(o, 1.4, 0.1, kind < 0.5 ? 3.28 : 2.3, 2.6, 2.7, true, { a: 1 }); box(o, 1.4, 3, kind < 0.5 ? 4.2 : 3.6, 4.4, 0.2, 2, CHROME); sign(o, 1.4, 3.2, kind < 0.5 ? 5 : 4.5, 3, 0.7, 0x2f4a63);
    box(o, 4.4, 0, 6.2, 4, 0.24, 2.6, LAWN, { surf: Surf.Grass }); tree(o, r, 4.8, 6.2, 0.9, 0.1); hedge(o, r, -4.4, 6.9, 4, 0.7, 0.8); benchAt(o, -4.4, 5.6); person(o, r, 1.6, 6.4); person(o, r, -2, 6);
  } else if (l === 2) {
    ground(o, 0xb9b8b2, 1.5);
    wall(o, 0, 0, -1.2, 12.6, 4.2, 11, glass, Surf.Glass, 4.2, 1.8); flat(o, 0, 4.2, -1.2, 13, 11.4, stone);
    if (kind < 0.5) { wall(o, -0.8, 4.7, -1.9, 9, 26, 8.6, stone, Surf.Ribbon, 3.25, 2); wall(o, 4, 4.7, -1.9, 1.4, 28.6, 5, glass, Surf.Glass, 3.25, 1.3); flat(o, -0.8, 30.7, -1.9, 9.4, 9, stone); roofGear(o, r, -0.8, 31.25, -1.9, 9, 8.4); box(o, 4, 33.3, -1.9, 1.8, 0.4, 5.4, WHITE); }
    else { wall(o, 0, 4.7, -1.9, 9.6, 14, 8.6, glass, Surf.Glass, 3.4, 1.5); box(o, 0, 18.7, -1.9, 8.6, 2, 7.6, DARK); wall(o, 0, 20.7, -1.9, 9.6, 12, 8.6, glass, Surf.Glass, 3.4, 1.5); for (let i = 0; i < 5; i++) tree(o, r, -3.6 + i * 1.8, 1.6, 0.36, 18.8, 1); flat(o, 0, 32.7, -1.9, 10, 9, WHITE); roofGear(o, r, 0, 33.25, -1.9, 9.4, 8.4, "gear"); }
    box(o, 0, 3.4, 5.1, 5, 0.2, 2, CHROME); pane(o, 0, 0.1, 4.36, 2.8, 3, true, { a: 1 }); for (const s of [-1, 1]) { planter(o, r, s * 5, 0.1, 6.4, 2.6, 1.3, 0x8f8a7e); tree(o, r, s * 5, 6.4, 0.72, 0.4); } person(o, r, 1, 6.6); person(o, r, -1.8, 6); flagAt(o, 2.6, 7, 0x2f6fc4, 7);
  } else {
    // A skyscraper.
    ground(o, 0xb9b8b2, 1.5);
    wall(o, 0, 0, -1.2, 12, 6.8, 11.4, stone, Surf.Glass, 6.8, 2); flat(o, 0, 6.8, -1.2, 12.5, 11.9, stone);
    const y = 7.3;
    if (kind < 0.36) { wall(o, 0, y, -1.8, 9.4, 26, 8.8, glass, Surf.Glass, 3.4, 1.4); wall(o, 0, y + 26, -1.8, 7.4, 15, 7, glass, Surf.Glass, 3.4, 1.4); wall(o, 0, y + 41, -1.8, 5.2, 8, 5, glass, Surf.Glass, 3.4, 1.4); for (const [t, s] of [[26, 9.7], [41, 7.7], [49, 5.5]] as const) box(o, 0, y + t, -1.8, s, 0.4, s * 0.94, WHITE); cone(o, 0, y + 49.4, -1.8, 2.2, 13, 2.2, CHROME); }
    else if (kind < 0.7) { wall(o, 0, y, -1.8, 8.8, 46, 8.2, glass, Surf.Glass, 3.4, 1.4); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(o, sx * 4.4, y, -1.8 + sz * 4.1, 1, 48, 1, stone); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(o, 0, y + 5.6 + i * 11.5, 2.42, 10.6, 0.5, 0.35, stone, { rz: s * 0.9, lod: 1 }); flat(o, 0, y + 46, -1.8, 9.2, 8.6, stone); roofGear(o, r, 0, y + 46.6, -1.8, 8.6, 8, "gear"); cyl(o, 1.6, y + 46.5, -3, 0.35, 9, 0.35, 0xd8432f); }
    else { cyl(o, 0, y, -1.8, 9.6, 48, 9.6, glass, { surf: Surf.Glass, a: 3.4, b: 1.4 }); for (let i = 1; i < 12; i++) cyl(o, 0, y + i * 4, -1.8, 9.9, 0.3, 9.9, WHITE, { lod: 1 }); wall(o, 0, y, -1.8, 6.9, 48.2, 6.9, glass, Surf.Glass, 3.4, 1.4); wall(o, 0, y, -1.8, 6.85, 48.2, 6.85, glass, Surf.Glass, 3.4, 1.4, { ry: Math.PI / 4 }); dome(o, 0, y + 48, -1.8, 9.6, 4.4, 9.6, glass, { surf: Surf.Seams }); cyl(o, 0, y + 52, -1.8, 0.3, 6, 0.3, CHROME); }
    box(o, 0, 3.6, 5.4, 6, 0.25, 2.2, CHROME); pane(o, 0, 0.1, 4.56, 3.4, 3.2, true, { a: 1 }); for (const s of [-1, 1]) poplar(o, r, s * 5.7, 6.4, 5.4); flowers(o, r, -3.6, 6.9, 2.4, 0.9); flowers(o, r, 3.6, 6.9, 2.4, 0.9); person(o, r, 0.6, 6.8); person(o, r, -1.4, 6.2); person(o, r, 2, 5.9);
  }
  return o;
}
