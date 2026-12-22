// Police, fire, health, schools, parks and public transport.
import { Surf } from "../parts";
import {
  ASPHALT, BRICKS, CHROME, CONCRETE, DARK, FLOWERS, LAWN, Out, PAVE, ROOF_HOME, Rand, SANDY, SHOP, STEEL, WHITE, WOOD, add, awning, ball, benchAt, bins, box, bush, car, cone, cross, cyl, dome, door, fence, flagAt, flat, flowers, fountain, hedge, helipad, lampAt,
  pane, parasol, patch, person, pick, planter, poplar, range, roof, roofGear, shuffled, sign, slide, swings, tree, wall,
} from "./kit";

/** A police car: white with a blue stripe and a blue light. */
function patrol(o: Out, x: number, z: number, y = 0.14): void {
  add(o, "car", x, y, z, 2, 1.6, 4.4, 0xf2f2ee, { ry: Math.PI }); box(o, x, y + 0.5, z, 2.04, 0.36, 3.2, 0x2456a8, { lod: 1 }); box(o, x, y + 1.6, z, 1.2, 0.22, 0.4, 0x2f7fff, { surf: Surf.Glow });
}
export function police(l: number, r: Rand): Out {
  const o: Out = [], blue = 0x2456a8;
  if (l === 1) {
    patch(o, 0, 0, 23, 19, PAVE, Surf.Paving, { a: 1.3 }); patch(o, 0, 6.2, 22.6, 6.2, ASPHALT, Surf.Asphalt, { h: 0.16, b: 3 });
    wall(o, -1.6, 0, -3.6, 15, 6.6, 9.6, 0xe9e6dc, Surf.Ribbon, 3.3, 2); box(o, -1.6, 3.1, -3.6, 15.3, 0.5, 9.9, blue); flat(o, -1.6, 6.6, -3.6, 15.5, 10.1, 0xe9e6dc); wall(o, 8, 0, -4, 4.4, 9.4, 7, blue, Surf.Plaster); wall(o, 8, 0.1, -0.5, 2.4, 8.4, 0.3, 0x7fa4b4, Surf.Glass, 3, 1.2); flat(o, 8, 9.4, -4, 4.7, 7.3, WHITE, 0.4); cyl(o, 8, 9.8, -5, 0.25, 6, 0.25, 0xd8432f); box(o, 8, 9.8, -2, 1.2, 0.8, 0.7, 0x2f7fff, { surf: Surf.Glow });
    box(o, -1.6, 3, 2.2, 5, 0.3, 2.6, blue); for (const s of [-2, 2]) cyl(o, -1.6 + s, 0, 3.2, 0.3, 3, 0.3, WHITE); pane(o, -1.6, 0.1, 1.24, 2.8, 2.6, true, { a: 1 }); sign(o, -1.6, 3.4, 3.4, 4.4, 1, blue); roofGear(o, r, -1.6, 7.15, -3.6, 14, 9, "gear");
    patrol(o, -8, 6.4); patrol(o, -2, 6.4); patrol(o, 4, 6.4); flagAt(o, -10, 2, blue, 8); person(o, r, -3, 3.6); person(o, r, 1, 4); tree(o, r, 10, 6.6, 0.8);
  } else {
    patch(o, 0, 0, 35, 29, PAVE, Surf.Paving, { a: 1.5 }); patch(o, 0, 10.4, 34.6, 7.6, ASPHALT, Surf.Asphalt, { h: 0.16, b: 3 });
    wall(o, -5, 0, -6.6, 22, 17, 12, 0xe9e6dc, Surf.Grid, 3.4, 2.2); flat(o, -5, 17, -6.6, 22.5, 12.5, blue, 0.7); wall(o, 2.4, 0.1, -0.4, 4.6, 18.6, 1.6, 0x5f9ab0, Surf.Glass, 3.4, 1.5); box(o, 2.4, 18.6, -0.4, 5, 0.5, 2, blue); wall(o, 11.6, 0, -5, 11, 7, 11, 0xcdd6dc, Surf.Ribbon, 3.5, 2); flat(o, 11.6, 7, -5, 11.4, 11.4, blue, 0.6); roofGear(o, r, 11.6, 7.6, -5, 11, 11, "garden");
    helipad(o, -11, 17.7, -6.6, 9); box(o, -4, 17.6, -8, 3, 2.4, 3, 0xcdd6dc); cyl(o, 3, 17.6, -9.6, 0.4, 10, 0.4, CHROME); for (const y of [21, 24]) box(o, 3, y, -9.6, 2.4, 0.2, 0.2, CHROME, { lod: 1 }); box(o, 0, 17.6, -2, 2, 0.8, 0.8, 0x2f7fff, { surf: Surf.Glow });
    // A helicopter on the roof.
    add(o, "ball", -11, 18.6, -6.2, 2.4, 2.2, 3.4, blue); box(o, -11, 19.5, -9.4, 0.4, 0.5, 4, blue); box(o, -11, 19.5, -11.2, 0.2, 1.5, 0.7, WHITE); box(o, -11, 20.9, -6.4, 0.25, 0.12, 8.6, DARK); box(o, -11, 20.9, -6.4, 8.6, 0.12, 0.25, DARK); for (const s of [-0.9, 0.9]) box(o, -11 + s, 18.1, -6.2, 0.12, 0.12, 3, STEEL, { lod: 1 });
    box(o, 2.4, 3.4, 2, 7, 0.3, 3.6, blue); pane(o, 2.4, 0.1, 0.44, 3.4, 3, true, { a: 1 }); sign(o, -7, 13.6, -0.55, 9, 1.8, blue); for (const x of [-14, -10, -6, -2]) patrol(o, x, 10.6); add(o, "van", 6, 0.14, 10.6, 2.2, 2.6, 5.2, blue); flagAt(o, 7.6, 3.4, blue, 9); flagAt(o, 9.4, 3.4, 0xd8432f, 9); person(o, r, 1.4, 4); person(o, r, 4, 4.6); person(o, r, -5, 3); tree(o, r, 15, 4, 1); tree(o, r, -15.6, 3, 1); lampAt(o, 12, 5.6, 5.5); car(o, r, 13, 0.16, 10.6, true);
  }
  return o;
}
export function fire(l: number, r: Rand): Out {
  const o: Out = [], red = 0xb8322a, brick = 0xa84a36;
  const engine = (x: number, z: number, s = 1) => add(o, "engine", x, 0.16, z, 2.7 * s, 3.2 * s, 8.4 * s, 0xd02a22);
  if (l === 1) {
    patch(o, 0, 0, 23, 19, 0xb9b6ac, Surf.Concrete); wall(o, -2.6, 0, -4, 16.4, 5, 10, brick, Surf.Brick); flat(o, -2.6, 5, -4, 16.8, 10.4, WHITE, 0.6); wall(o, -5.4, 5.6, -4.6, 10, 3.2, 8, brick, Surf.House, 3.2, 2); roof(o, "hip", -5.4, 8.8, -4.6, 11, 2.4, 9, 0x4a4f57, false, { surf: Surf.Slate });
    for (const [i, x] of [-7.8, -2.6, 2.6].entries()) { box(o, x, 0, 1.04, 4.3, 4.3, 0.2, WHITE); if (i === 1) box(o, x, 0.05, 1.08, 3.7, 3.8, 0.2, 0x1c1f24); else box(o, x, 0.05, 1.1, 3.7, 3.8, 0.2, red, { surf: Surf.Pane, a: 0.9, b: 0 }); } sign(o, -2.6, 4.45, 1.16, 7, 0.8, red);
    wall(o, 8, 0, -6, 4, 14, 4, brick, Surf.House, 3.5, 2); box(o, 8, 14, -6, 4.6, 0.4, 4.6, WHITE); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(o, 8 + sx * 1.7, 14.4, -6 + sz * 1.7, 0.4, 2, 0.4, WHITE); add(o, "ball", 8, 14.6, -6, 1.3, 1.4, 1.3, 0xe0b23a, { surf: Surf.Metal }); roof(o, "pyramid", 8, 16.4, -6, 5, 2.8, 5, 0x4a4f57, false, { surf: Surf.Slate });
    engine(-2.6, 5.2); engine(3.4, 5.6); for (let i = 0; i < 5; i++) box(o, -9 + i * 4.4, 0.13, 8, 2.6, 0.06, 0.25, 0xe9b83a, { lod: 1 }); flagAt(o, 10.4, 1.4, red, 8); person(o, r, 0.4, 4.4); person(o, r, -5.6, 5); tree(o, r, 9.8, 6.4, 0.8); bush(o, r, 7.4, 7, 0.9);
  } else {
    patch(o, 0, 0, 35, 29, 0xb9b6ac, Surf.Concrete); box(o, -3.6, 0, -5.6, 27, 6, 12, brick, { surf: Surf.Brick }); flat(o, -3.6, 6, -5.6, 27.5, 12.5, WHITE, 0.6); wall(o, -6.6, 6.6, -6.6, 17, 7, 9, 0xe6dccb, Surf.Grid, 3.5, 2.2); flat(o, -6.6, 13.6, -6.6, 17.4, 9.4, red, 0.6); roofGear(o, r, -6.6, 14.2, -6.6, 17, 9, "solar"); roofGear(o, r, 6, 6.6, -6, 7, 9, "garden");
    for (const [i, x] of [-14.4, -9, -3.6, 1.8, 7.2].entries()) { box(o, x, 0, 0.44, 4.6, 4.8, 0.2, WHITE); if (i === 1 || i === 3) box(o, x, 0.05, 0.48, 4, 4.3, 0.2, 0x1c1f24); else box(o, x, 0.05, 0.5, 4, 4.3, 0.2, red, { surf: Surf.Pane, a: 0.9, b: 0 }); } sign(o, -3.6, 5, 0.6, 11, 1, red);
    wall(o, 13.4, 0, -7.4, 5, 22, 5, brick, Surf.House, 3.6, 2.2); box(o, 13.4, 22, -7.4, 5.8, 0.5, 5.8, WHITE); wall(o, 13.4, 22.5, -7.4, 4.2, 2.6, 4.2, 0x7fa4b4, Surf.Glass, 2.6, 1.2); roof(o, "pyramid", 13.4, 25.1, -7.4, 6, 3.4, 6, 0x4a4f57, false, { surf: Surf.Slate }); cyl(o, 13.4, 28, -7.4, 0.2, 2.4, 0.2, 0xe0b23a);
    engine(-9, 6.6); engine(1.8, 7.6); engine(-14.4, 8); // the big ladder, half raised
    box(o, 1.8, 3.2, 4.4, 0.9, 0.4, 12, CHROME, { rx: -0.5 }); add(o, "van", 7.6, 0.16, 7.4, 2.2, 2.6, 5.2, 0xd02a22); flagAt(o, 12, 2, red, 9); for (const [x, z] of [[-6, 5], [5, 4.6], [-1, 9.6]] as const) person(o, r, x, z); tree(o, r, 14.6, 8, 1); tree(o, r, 14.8, 2.4, 0.8); hedge(o, r, 13.6, 13.2, 6, 0.8, 0.9); lampAt(o, -16.6, 4, 5.5);
  }
  return o;
}
export function clinic(r: Rand): Out {
  const o: Out = [];
  patch(o, 0, 0, 21, 19, PAVE, Surf.Paving, { a: 1.3 }); patch(o, -3.6, 6.8, 13, 5, ASPHALT, Surf.Asphalt, { h: 0.16, b: 3 }); patch(o, 7.2, 6.4, 6, 5.6, LAWN, Surf.Grass, { h: 0.22, b: 1 });
  wall(o, 0, 0, -3.8, 16, 6.8, 9.4, 0xf4f3ee, Surf.Ribbon, 3.4, 2); flat(o, 0, 6.8, -3.8, 16.4, 9.8, 0x6fb0c4, 0.6); wall(o, -4.6, 0, 1.6, 4, 7.8, 2.6, 0x7fb4c4, Surf.Glass, 3.9, 1.4); box(o, -4.6, 7.8, 1.6, 4.4, 0.3, 3, WHITE); cross(o, 2, 7.35, -3.8, 4.2); box(o, -4.6, 8.1, 2.4, 0.7, 2.4, 0.4, 0xd02a30, { surf: Surf.Glow }); box(o, -4.6, 8.95, 2.4, 2.4, 0.7, 0.42, 0xd02a30, { surf: Surf.Glow });
  box(o, -4.6, 3, 3.9, 5, 0.25, 2.2, 0x6fb0c4); pane(o, -4.6, 0.1, 2.94, 2.4, 2.6, true, { a: 1 }); ambulance(o, -0.4, 6.8); car(o, r, -7, 0.16, 6.8, true); tree(o, r, 8.4, 6, 1, 0.1); tree(o, r, 5.6, 7.6, 0.75, 0.1); flowers(o, r, 6.6, 4.6, 3, 1, 0.15); benchAt(o, 7, 8.4, 0, 0.2); person(o, r, -3, 4.8); person(o, r, 3, 3); person(o, r, 7.6, 7.6);
  return o;
}
function ambulance(o: Out, x: number, z: number, ry = Math.PI): void {
  add(o, "van", x, 0.16, z, 2.3, 2.7, 5.6, WHITE, { ry }); box(o, x, 1, z, 2.34, 0.5, 4.2, 0xd02a30, { ry, lod: 1 }); box(o, x, 2.86, z + 0.6, 1.4, 0.25, 0.4, 0x2f7fff, { surf: Surf.Glow });
}
export function hospital(r: Rand): Out {
  const o: Out = [], a = r() < 0.5 ? 21 : 17.5, b = a === 21 ? 17.5 : 21;
  patch(o, 0, 0, 39, 31, PAVE, Surf.Paving, { a: 1.5 }); patch(o, 0, 12.4, 15, 6, ASPHALT, Surf.Asphalt, { h: 0.16 });
  for (const [x, h] of [[-12.6, a], [12.6, b]] as const) { wall(o, x, 0, -1.6, 10.4, h, 25, 0xf4f3ee, Surf.Grid, 3.5, 2.3); flat(o, x, h, -1.6, 10.9, 25.5, 0x6fb0c4, 0.6); wall(o, x + (x < 0 ? 5.3 : -5.3), 0, 6, 0.6, h + 1.4, 4, 0x7fb4c4, Surf.Glass, 3.5, 1.3); }
  helipad(o, a > b ? -12.6 : 12.6, Math.max(a, b) + 0.6, 4, 9.4); roofGear(o, r, a > b ? 12.6 : -12.6, Math.min(a, b) + 0.6, -1.6, 10, 24, "garden"); wall(o, 0, 0, -1, 15, 12, 10, 0xdfe8ea, Surf.Ribbon, 3.5, 2); flat(o, 0, 12, -1, 15.4, 10.4, 0x6fb0c4, 0.6); cross(o, 0, 12.6, -1, 5.4); wall(o, 0, 0, 5.2, 8, 8, 3, 0x7fb4c4, Surf.Glass, 4, 1.5); box(o, 0, 8, 5.2, 8.4, 0.4, 3.4, WHITE); box(o, 0, 5.6, 6.9, 0.8, 2.2, 0.3, 0xd02a30, { surf: Surf.Glow }); box(o, 0, 6.35, 6.9, 2.4, 0.75, 0.32, 0xd02a30, { surf: Surf.Glow });
  box(o, 0, 3.8, 9, 9.4, 0.4, 5, 0xd02a30); for (const s of [-4, 4]) for (const z of [7.4, 10.8]) cyl(o, s, 0, z, 0.4, 3.8, 0.4, WHITE); ambulance(o, -4.6, 12.4); ambulance(o, 0.4, 12.6); for (const s of [-1, 1]) { patch(o, s * 13.4, 13.2, 11, 3.6, LAWN, Surf.Grass, { h: 0.24, b: 1 }); tree(o, r, s * 10, 13.2, 1, 0.1); tree(o, r, s * 14, 13.4, 1.15, 0.1); tree(o, r, s * 17.4, 13, 0.9, 0.1); } patch(o, 0, -10.6, 13.6, 8, LAWN, Surf.Grass, { h: 0.24, b: 1 }); fountain(o, 0, -10.4, 4); tree(o, r, -4.6, -12.4, 1, 0.1); tree(o, r, 4.8, -9, 1, 0.1); flowers(o, r, 6.2, 9.8, 1.2, 4); flowers(o, r, -6.2, 9.8, 1.2, 4); for (const [x, z] of [[3, 9], [-2, 10], [6.8, 12], [-7.4, 11]] as const) person(o, r, x, z);
  return o;
}

// ---------------------------------------------------------------- schools
export function school(r: Rand): Out {
  const o: Out = [], brick = pick(r, [0xb8604a, 0xc0764e, 0xa85240]), tone = 0x5b4a42;
  patch(o, 0, 0, 27, 21, LAWN, Surf.Grass, { b: 1 }); patch(o, 3.6, 4, 15, 11.6, 0xcbb18f, Surf.Paving, { h: 0.18, a: 1.1 });
  wall(o, -2, 0, -6.6, 21.6, 6.6, 7, brick, Surf.House, 3.3, 2.4); roof(o, "hip", -2, 6.6, -6.6, 22.6, 2.8, 8, tone); wall(o, -9.6, 0, 3.2, 6.8, 6.6, 12.6, brick, Surf.House, 3.3, 2.4); roof(o, "hip", -9.6, 6.6, 3.2, 13.6, 2.6, 7.8, tone, true);
  // A little tower with a clock and a bell over the door.
  box(o, 0.6, 0, -2.6, 4, 9.4, 2, 0xe9dfc8, { surf: Surf.Plaster }); door(o, 0.6, 0.1, -1.56, 0x2f6b4a, 2, 2.7); cyl(o, 0.6, 6.4, -1.5, 1.8, 0.2, 1.8, WHITE, { rx: Math.PI / 2 }); box(o, 0.6, 6.5, -1.34, 0.12, 0.7, 0.06, DARK, { lod: 1 }); box(o, 0.85, 6.4, -1.34, 0.5, 0.12, 0.06, DARK, { lod: 1 }); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(o, 0.6 + sx * 1.4, 9.4, -2.6 + sz * 0.8, 0.3, 1.8, 0.3, WHITE); add(o, "ball", 0.6, 9.6, -2.6, 0.9, 1, 0.9, 0xe0b23a, { surf: Surf.Metal }); roof(o, "pyramid", 0.6, 11.2, -2.6, 4, 2.4, 2.8, tone); sign(o, 0.6, 3.4, -1.5, 3.4, 0.9, 0x2f6b4a);
  // The yard: a painted court, hopscotch, a slide, a school bus, children.
  box(o, 5.6, 0.12, 4.6, 8, 0.1, 6, 0x4f8fa6); box(o, 5.6, 0.14, 4.6, 0.16, 0.1, 6, WHITE, { lod: 1 }); cyl(o, 5.6, 0.14, 4.6, 2.2, 0.1, 2.2, WHITE, { lod: 1 }); cyl(o, 5.6, 0.15, 4.6, 1.9, 0.11, 1.9, 0x4f8fa6, { lod: 1 }); for (const s of [-1, 1]) { box(o, 5.6 + s * 4, 0.1, 4.6, 0.16, 3, 0.16, STEEL); box(o, 5.6 + s * 3.8, 2.7, 4.6, 0.12, 1, 1.4, WHITE); }
  for (let i = 0; i < 6; i++) box(o, -3.4, 0.16, 1.4 + i * 0.95, i % 2 ? 1.5 : 0.8, 0.06, 0.8, pick(r, SHOP), { lod: 2 }); slide(o, 11, -2, 0xe9a227); add(o, "bus", 4, 0.12, 9.4, 2.4, 2.8, 8, 0xe9a227, { ry: Math.PI / 2 }); for (let i = 0; i < 9; i++) add(o, "person", range(r, -2, 10), 0.18, range(r, 0.6, 7.4), 0.8, range(r, 1.2, 1.5), 0.8, pick(r, [...SHOP, ...FLOWERS]), { ry: r() * 6, surf: Surf.Person, lod: 2 }); flagAt(o, 11.6, 7.6, 0xd8432f, 7.6); tree(o, r, 11.6, 3.4, 0.9); tree(o, r, -4, 9, 0.85); tree(o, r, 11.6, -7.4, 1); fence(o, -3.6, 10.2, 5, false, WHITE, 1); fence(o, 11, 10.2, 4, false, WHITE, 1);
  return o;
}
export function highSchool(r: Rand): Out {
  const o: Out = [], brick = pick(r, [0xb8604a, 0xc9a77c, 0x9a6b5a]);
  patch(o, 0, 0, 35, 27, LAWN, Surf.Grass, { b: 1 }); wall(o, -6, 0, -8.4, 22.6, 10, 8, brick, Surf.Grid, 3.3, 2.3); flat(o, -6, 10, -8.4, 23, 8.4, 0xe9dfc8, 0.6); wall(o, -14, 0, 1.4, 6.6, 10, 12, brick, Surf.Grid, 3.3, 2.3); flat(o, -14, 10, 1.4, 7, 12.4, 0xe9dfc8, 0.6); roofGear(o, r, -4, 10.6, -8.4, 18, 8, "solar"); roofGear(o, r, -14, 10.6, 1.4, 6.4, 11, "garden");
  wall(o, -6, 0, -4, 5, 11.4, 1.6, 0x7fa4b4, Surf.Glass, 3.4, 1.5); box(o, -6, 11.4, -4, 5.4, 0.4, 2, 0x2456a8); box(o, -6, 3.2, -2.4, 6, 0.25, 2.4, 0x2456a8); pane(o, -6, 0.1, -3.14, 2.6, 2.6, true, { a: 1 }); sign(o, -6, 9.6, -3.1, 4.4, 1.1, 0x2456a8); // the sports hall under a round roof
  wall(o, 11.4, 0, -5, 11, 6, 14, 0xe6dccb, Surf.Ribbon, 6, 3); add(o, "barrel", 11.4, 6, -5, 14.6, 4, 11.6, 0x4f7f9f, { ry: Math.PI / 2, surf: Surf.Seams }); sign(o, 11.4, 4, 2.1, 6, 1.4, 0xd8432f);
  // The track round the pitch.
  box(o, -0.6, 0.05, 8, 19, 0.16, 10, 0xb8583f, { surf: Surf.Gravel }); box(o, -0.6, 0.08, 8, 16.4, 0.18, 7.6, 0x5fa040, { surf: Surf.Pitch }); for (const s of [-1, 1]) { box(o, -0.6 + s * 7.6, 0.2, 8, 0.12, 1.4, 2.6, WHITE, { lod: 1 }); } for (let i = 0; i < 3; i++) box(o, 11.6, 0.3 + i * 0.5, 7.6 + i * 0.9, 9, 0.5, 0.9, [0x2456a8, 0xe9e6dc, 0xd8432f][i] as number); for (let i = 0; i < 9; i++) person(o, r, range(r, -7, 6), range(r, 5, 11), 0.2); for (let i = 0; i < 4; i++) person(o, r, 8.6 + i * 2, 8.4, 1.2); flagAt(o, 6.6, 2.8, 0x2456a8, 8.6); for (const [x, z] of [[15.8, 4], [16, 11.6], [-9.6, 12.2], [-15.6, 10.4]] as const) tree(o, r, x, z, range(r, 0.9, 1.1)); lampAt(o, 5, 3, 5);
  return o;
}
export function university(r: Rand): Out {
  const o: Out = [], stone = pick(r, [0xe6dcc4, 0xd9c4a4, 0xc9866a]), copper = 0x5fa38f, tone = 0x5b5560;
  patch(o, 0, 0, 51, 39, LAWN, Surf.Grass, { b: 1 }); box(o, 0, 0.05, 1, 3, 0.16, 36, PAVE, { surf: Surf.Paving }); box(o, 0, 0.05, 2.6, 48, 0.15, 3, PAVE, { surf: Surf.Paving }); cyl(o, 0, 0.05, 2.6, 11, 0.18, 11, PAVE, { surf: Surf.Paving });
  // The main building: wings, columns, a dome of green copper.
  for (const s of [-1, 1]) { wall(o, s * 11, 0, -14, 13, 11, 9, stone, Surf.Stone, 3.6, 2.2); roof(o, "hip", s * 11, 11, -14, 13.8, 3, 9.8, tone, false, { surf: Surf.Slate }); } wall(o, 0, 0, -13.6, 11, 13, 10.4, stone, Surf.Stone, 4.3, 2.4); flat(o, 0, 13, -13.6, 11.6, 11, 0xf4efe2, 0.8);
  cyl(o, 0, 13.8, -13.6, 9, 3.6, 9, 0xf4efe2, { surf: Surf.Plaster }); for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; cyl(o, Math.cos(t) * 4.7, 13.8, -13.6 + Math.sin(t) * 4.7, 0.5, 3.6, 0.5, WHITE, { lod: 1 }); } cyl(o, 0, 17.4, -13.6, 10.2, 0.5, 10.2, 0xf4efe2); dome(o, 0, 17.9, -13.6, 9.4, 5.4, 9.4, copper, { surf: Surf.Seams }); cyl(o, 0, 23, -13.6, 1.6, 1.8, 1.6, 0xf4efe2); cone(o, 0, 24.8, -13.6, 1.8, 1.6, 1.8, copper); cyl(o, 0, 26.3, -13.6, 0.16, 1.8, 0.16, 0xe0b23a);
  for (let i = 0; i < 6; i++) cyl(o, -4.5 + i * 1.8, 1, -7.4, 0.8, 8, 0.8, 0xf4efe2); box(o, 0, 9, -7.6, 11.4, 1, 2.4, 0xf4efe2); roof(o, "gable", 0, 10, -7.6, 11.6, 2.4, 2.6, 0xf4efe2, false, { surf: Surf.Plaster }); for (let i = 0; i < 3; i++) box(o, 0, 0, -6.6 + i * 0.7, 12 + i, 1 - i * 0.32, 2, 0xe0d8c4, { surf: Surf.Concrete }); door(o, 0, 1, -8.36, 0x5a3422, 2.4, 4);
  // The library, the laboratory, the lecture hall.
  wall(o, -19.4, 0, 4, 10, 14.4, 15, 0xc9866a, Surf.Grid, 3.6, 2.4); flat(o, -19.4, 14.4, 4, 10.5, 15.5, 0xf4efe2, 0.6); roofGear(o, r, -19.4, 15, 4, 10, 15, "garden"); wall(o, 19.4, 0, 3.6, 10, 10.8, 14, 0x5f9ab0, Surf.Glass, 3.6, 1.6); flat(o, 19.4, 10.8, 3.6, 10.5, 14.5, WHITE, 0.6); roofGear(o, r, 19.4, 11.4, 3.6, 10, 14, "solar"); dome(o, 17, 11.4, 8, 4.4, 2.8, 4.4, 0xdfe5e8);
  cyl(o, 9.4, 0, 14, 8.4, 5, 8.4, stone, { surf: Surf.Stone, a: 5, b: 2.4 }); cone(o, 9.4, 5, 14, 9.2, 2.4, 9.2, copper, { surf: Surf.Seams }); box(o, -9.4, 0.1, 14, 12, 0.5, 7, 0xb98a5a, { surf: Surf.Planks }); for (let i = 0; i < 3; i++) parasol(o, r, -13 + i * 3.6, 14, 0.6);
  box(o, 0, 0.2, 2.6, 2.4, 2, 2.4, 0xd2ccbd, { surf: Surf.Concrete }); person(o, () => 0.5, 0, 2.6, 2.2, 0, 1); box(o, 0, 2.2, 2.6, 0.9, 2.6, 0.7, 0x5f7a6a); add(o, "ball", 0, 4.7, 2.6, 0.7, 0.8, 0.7, 0x5f7a6a); for (const x of [-10, 10]) for (const z of [-4, 7.6]) tree(o, r, x, z, range(r, 1.1, 1.35)); for (const x of [-5, 5]) { poplar(o, r, x, 9, 7); poplar(o, r, x, 15.4, 7); } for (let i = 0; i < 14; i++) person(o, r, range(r, -12, 12), range(r, -3, 17)); for (const s of [-1, 1]) { benchAt(o, s * 4.4, 5.4, s > 0 ? -1.2 : 1.2); lampAt(o, s * 2.6, 12, 4.6, s > 0 ? -1.57 : 1.57); hedge(o, r, s * 14, 18.4, 20, 0.8, 1); }
  return o;
}

// ---------------------------------------------------------------- parks
export function park(r: Rand): Out {
  const o: Out = [], k = r();
  patch(o, 0, 0, 13.6, 15.6, LAWN, Surf.Grass, { h: 0.16, b: 1 }); box(o, 0, 0.06, 1, 1.8, 0.14, 13.4, SANDY, { surf: Surf.Gravel }); box(o, 0, 0.06, 0, 12.6, 0.14, 1.6, SANDY, { surf: Surf.Gravel });
  if (k < 0.34) { cyl(o, 0, 0.06, 0, 6.6, 0.16, 6.6, SANDY, { surf: Surf.Gravel }); fountain(o, 0, 0, 3.4); } else if (k < 0.67) { cyl(o, 0, 0.06, 0, 6.6, 0.16, 6.6, SANDY, { surf: Surf.Gravel }); cyl(o, 0, 0.1, 0, 4.4, 0.5, 4.4, WHITE); for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283; box(o, Math.cos(t) * 1.9, 0.5, Math.sin(t) * 1.9, 0.22, 2.6, 0.22, WHITE); } add(o, "cone", 0, 3, 0, 5.4, 1.9, 5.4, pick(r, [0x3f8f86, 0xb04a32]), { surf: Surf.Seams }); } else { add(o, "ball", -3.4, -0.2, 3.4, 5.4, 0.5, 4.4, 0x3f9cc0, { surf: Surf.Water }); for (let i = 0; i < 4; i++) add(o, "bush", -3.6 + range(r, -1.4, 1.4), 0.2, 3.4 + range(r, -1, 1), 0.6, 0.4, 0.4, i ? 0xf4f3ee : 0xe9a227, { surf: Surf.Paint, lod: 2 }); }
  const slots: [number, number][] = [[-4.6, -5.4], [4.6, -5.2], [4.6, 5], [-5.4, -2.6], [5.4, 2.4], [2.9, -6.6], ...(k < 0.67 ? [[-4.6, 5.2]] as [number, number][] : [])];
  for (const [x, z] of shuffled(r, slots).slice(0, 5)) tree(o, r, x, z, range(r, 0.85, 1.2), 0.1);
  benchAt(o, 1.7, 5.4, -Math.PI / 2, 0.15); benchAt(o, -1.7, -4.4, Math.PI / 2, 0.15); flowers(o, r, 3.4, 1.9, 3.6, 1.1, 0.1); flowers(o, r, -3.4, -1.7, 3.6, 1.1, 0.1); for (let i = 0; i < 4; i++) person(o, r, range(r, -0.7, 0.7) + (i % 2 ? 3 * (r() - 0.5) : 0), range(r, -6, 7), 0.16); lampAt(o, 1.5, 2.6, 4, 0); hedge(o, r, -4, 7.4, 4.6, 0.6, 0.8, 0.1); hedge(o, r, 4, 7.4, 4.6, 0.6, 0.8, 0.1);
  return o;
}
export function playground(r: Rand): Out {
  const o: Out = [];
  patch(o, 0, 0, 13.6, 15.6, LAWN, Surf.Grass, { h: 0.16, b: 1 }); box(o, 0, 0.06, 0.4, 11.4, 0.16, 11.4, SANDY, { surf: Surf.Sand }); for (const [x, z, sx, sz] of [[0, -5.3, 11.8, 0.3], [0, 6.1, 11.8, 0.3], [-5.8, 0.4, 0.3, 11.6], [5.8, 0.4, 0.3, 11.6]] as const) box(o, x, 0.05, z, sx, 0.5, sz, WOOD, { surf: Surf.Planks });
  swings(o, r, -2.8, -3); slide(o, 3.6, -2.6, pick(r, SHOP)); // a climbing frame like a little castle, a roundabout, a rocking horse, a sandpit
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(o, -3.2 + sx, 0, 2.6 + sz, 0.24, 3.4, 0.24, 0x7650b8); box(o, -3.2, 1.7, 2.6, 2.3, 0.18, 2.3, WOOD, { surf: Surf.Planks }); add(o, "cone", -3.2, 3.4, 2.6, 3.4, 1.7, 3.4, 0xe9a227, { surf: Surf.Stripes, a: 0.6 }); box(o, -1, 0.9, 2.6, 2.6, 0.12, 0.9, 0x3f9c58, { rz: -0.55 }); cyl(o, 2.6, 0.2, 3.2, 2.6, 0.24, 2.6, 0xd8432f); for (let i = 0; i < 4; i++) { const t = i * 1.57; box(o, 2.6 + Math.cos(t), 0.4, 3.2 + Math.sin(t), 0.12, 0.9, 0.12, 0xe9b83a, { lod: 1 }); } add(o, "ball", 0.2, 0.2, 5, 0.9, 0.9, 0.9, 0x2f8fc0, { lod: 1 });
  for (let i = 0; i < 6; i++) add(o, "person", range(r, -4.6, 4.8), 0.2, range(r, -1.4, 5.2), 0.8, range(r, 1.2, 1.5), 0.8, pick(r, [...SHOP, ...FLOWERS]), { ry: r() * 6, surf: Surf.Person, lod: 2 }); benchAt(o, -2, 6.9, Math.PI, 0.15); person(o, r, -3.8, 6.9, 0.16); person(o, r, 0, 7, 0.16); tree(o, r, -5.6, -6.6, 1, 0.1); tree(o, r, 5.6, -6.6, 0.9, 0.1); tree(o, r, 5.4, 7, 0.75, 0.1); bush(o, r, 0, -6.8, 1.1, 0.1); bush(o, r, 2, -6.9, 0.8, 0.1); bins(o, 3.6, 7);
  return o;
}
export function plaza(r: Rand): Out {
  const o: Out = [];
  patch(o, 0, 0, 21.4, 19.4, 0xd6c8ae, Surf.Paving, { h: 0.2, a: 1.1 }); cyl(o, 0, 0.1, 0, 13, 0.14, 13, 0xb98a72, { surf: Surf.Paving, a: 0.9 }); cyl(o, 0, 0.12, 0, 11, 0.14, 11, 0xe0d4bc, { surf: Surf.Paving, a: 0.9 }); fountain(o, 0, 0, 6.4);
  for (const [x, z] of [[-8.8, -7.6], [8.8, -7.6], [-8.8, 7.6], [8.8, 7.6]] as const) { box(o, x, 0.1, z, 2.6, 0.6, 2.6, 0x9a948a, { surf: Surf.Concrete }); tree(o, r, x, z, 1.05, 0.5); } for (const [x, z, ry] of [[0, -6.6, 0], [0, 6.6, Math.PI], [-6.8, 0, Math.PI / 2], [6.8, 0, -Math.PI / 2]] as const) benchAt(o, x, z, ry, 0.2);
  // A market: stalls with striped roofs, a coffee cart.
  [[-4.6, -8], [0, -8.4], [4.6, -8]].forEach(([x, z], i) => { const c = SHOP[(i * 2 + Math.floor(r() * 3)) % SHOP.length] as number; box(o, x as number, 0.2, z as number, 3, 1, 1.2, WOOD, { surf: Surf.Planks }); for (const s of [-1.4, 1.4]) box(o, (x as number) + s, 0.2, (z as number) + 0.5, 0.12, 2.4, 0.12, WHITE, { lod: 1 }); awning(o, x as number, 2.4, (z as number) - 0.8, 3.4, c, 2); for (let k = 0; k < 5; k++) add(o, "bush", (x as number) - 1.1 + k * 0.55, 1.15, z as number, 0.6, 0.4, 0.8, pick(r, [0xd8432f, 0xe9a227, 0x6aa840, 0x8a5fc4]), { surf: Surf.Paint, lod: 2 }); person(o, r, (x as number) + 0.8, (z as number) + 1.6, 0.2); });
  for (let i = 0; i < 11; i++) { const t = r() * 6.28, d = range(r, 4.2, 8); person(o, r, Math.cos(t) * d, Math.sin(t) * d * 0.85, 0.2); } for (const [x, z] of [[-5, 8.4], [5, 8.4]] as const) { flowers(o, r, x, z, 3.4, 1.1, 0.15); } for (const [x, z] of [[-8.8, 0], [8.8, 0]] as const) lampAt(o, x, z, 4.8, x < 0 ? Math.PI / 2 : -Math.PI / 2);
  return o;
}
export function bigPark(r: Rand): Out {
  const o: Out = [];
  patch(o, 0, 0, 43.4, 33.4, LAWN, Surf.Grass, { h: 0.16, b: 1 }); // a lake with an island, a bridge, boats; paths, a pavilion, a bandstand
  cyl(o, -9.6, 0.02, -4.4, 18, 0.17, 12.6, SANDY, { surf: Surf.Sand }); cyl(o, -9.6, 0.04, -4.4, 16.4, 0.18, 11.2, 0x3f9cc0, { surf: Surf.Water }); cyl(o, -12, 0.1, -5.4, 3.6, 0.4, 3, LAWN, { surf: Surf.Grass }); tree(o, r, -12, -5.4, 1, 0.3); for (const [x, z, c] of [[-7, -2.4, 0xd8432f], [-6, -6.6, 0xf4f3ee]] as const) { box(o, x, 0.24, z, 2.2, 0.45, 0.9, c); person(o, r, x, z, 0.4); } for (let i = 0; i < 5; i++) add(o, "bush", range(r, -14, -5), 0.22, range(r, -7, -1.4), 0.7, 0.45, 0.45, i % 3 ? 0xf4f3ee : 0xe9a227, { surf: Surf.Paint, lod: 2 });
  for (const [x, z, sx, sz, ry] of [[2.4, 0, 2.2, 32, 0], [0, 8, 40, 2.2, 0], [10, -1.4, 14, 1.8, 0.1], [-10, 4.6, 2, 8, 0.5], [12, 12, 2, 8, -0.4]] as const) box(o, x, 0.06, z, sx, 0.15, sz, SANDY, { surf: Surf.Gravel, ry }); cyl(o, 2.4, 0.06, 8, 8, 0.16, 8, SANDY, { surf: Surf.Gravel }); fountain(o, 2.4, 8, 4.4);
  cyl(o, 12, 0.1, -8, 9, 0.8, 9, WHITE); for (let i = 0; i < 8; i++) { const t = (i / 8) * 6.283; cyl(o, 12 + Math.cos(t) * 3.9, 0.9, -8 + Math.sin(t) * 3.9, 0.35, 3.4, 0.35, WHITE); } cone(o, 12, 4.3, -8, 10.4, 3, 10.4, pick(r, [0x3f8f86, 0xb04a32]), { surf: Surf.Seams }); cyl(o, 12, 7, -8, 1.4, 1.2, 1.4, WHITE); cone(o, 12, 8.2, -8, 1.8, 1.4, 1.8, 0xe0b23a); // a café, a playground, picnic blankets
  wall(o, -15.6, 0, 12.4, 7, 3.4, 4.6, 0xf3ead6, Surf.Shop, 3.4, 2.2); roof(o, "hip", -15.6, 3.4, 12.4, 8.2, 2, 5.8, pick(r, ROOF_HOME)); for (let i = 0; i < 3; i++) parasol(o, r, -10 + i * 2.8, 12.6, 0.14); swings(o, r, 15.6, 5); slide(o, 18.4, 1.4, 0xe9a227); for (let i = 0; i < 4; i++) { const x = range(r, 5, 18), z = range(r, 10, 14.6); box(o, x, 0.15, z, 1.9, 0.05, 1.5, pick(r, SHOP), { surf: Surf.Stripes, a: 0.4, ry: r() * 3, lod: 1 }); person(o, r, x, z, 0.15); }
  const slots: [number, number][] = [[-19.4, -13], [-13, -14.4], [-5.6, -14], [-1.4, -12.4], [6, -14.4], [16, -14.8], [20, -11], [20, -3.4], [7, -4.6], [5.4, 3.6], [10, 3.8], [-20, -2], [-20, 4.4], [-13, 6], [-4.6, 4.4], [-3.4, 14.4], [4.8, 13.4], [20, 9], [19.6, 14.6], [-20, 9.4], [-1.6, -5.4], [7.4, -10.4]]; for (const [x, z] of shuffled(r, slots).slice(0, 18)) tree(o, r, x + range(r, -0.5, 0.5), z + range(r, -0.5, 0.5), range(r, 1, 1.45), 0.1); for (let i = 0; i < 9; i++) bush(o, r, range(r, -20, 20), range(r, 14.8, 15.8), range(r, 0.8, 1.2), 0.1); for (let i = 0; i < 16; i++) person(o, r, i % 2 ? 2.4 + range(r, -0.8, 0.8) : range(r, -18, 19), i % 2 ? range(r, -15, 15) : 8 + range(r, -0.8, 0.8), 0.18); for (const [x, z] of [[-16, 6.4], [-6, 6.4], [9, 6.4], [17, 6.4], [0.8, -8], [0.8, -2]] as const) { lampAt(o, x, z, 4.6); benchAt(o, x + 2, z - 0.2, 0, 0.16); }
  return o;
}

// ---------------------------------------------------------------- transit
export function busDepot(r: Rand): Out {
  const o: Out = [], green = 0x3f9c58;
  patch(o, 0, 0, 29, 23, ASPHALT, Surf.Asphalt); wall(o, -2, 0, -6.6, 22, 5.6, 8.4, 0xe6e4dc, Surf.Works, 5.6, 3); flat(o, -2, 5.6, -6.6, 22.5, 8.9, green, 0.7); for (const x of [-9, -2, 5]) { box(o, x, 0, -2.34, 5.4, 4.4, 0.2, DARK); box(o, x, x === -2 ? 3.4 : 0.05, -2.28, 4.8, x === -2 ? 0.8 : 4, 0.2, 0xb9c0c5, { surf: Surf.Planks }); } for (let i = 0; i < 5; i++) box(o, -9.6 + i * 4, 6.9, -6.6, 3.4, 0.12, 2.8, 0x182c58, { rx: 0.45, surf: Surf.Solar, lod: 1 });
  wall(o, 12, 0, -6.4, 4.6, 8.4, 7.4, 0x7fa4b4, Surf.Glass, 2.8, 1.4); flat(o, 12, 8.4, -6.4, 5, 7.8, WHITE, 0.4); sign(o, 12, 6, -2.6, 4, 1.2, green); // platforms under a long roof
  for (const z of [3, 7.6]) { box(o, -3, 0.05, z, 17, 0.3, 1.4, 0xcfc7b6, { surf: Surf.Paving }); for (const x of [-10, -3, 4]) box(o, x, 0.3, z, 0.25, 3, 0.25, STEEL); box(o, -3, 3.3, z, 18, 0.25, 2.8, 0xe6e4dc); box(o, -3, 3.55, z, 18, 0.12, 0.6, green); for (let i = 0; i < 3; i++) person(o, r, range(r, -10, 4), z, 0.35); } for (const [x, z] of [[-6.4, 5.3], [3, 5.3], [-3, 9.9], [-8, 0.7]] as const) add(o, "bus", x, 0.14, z, 2.6, 3.1, 9.6, green, { ry: Math.PI / 2 }); cyl(o, 11.4, 0, 5.6, 0.3, 5, 0.3, STEEL); sign(o, 11.4, 4.4, 5.6, 2.4, 1.6, 0xe9b83a, { a: 1 }); box(o, 11.4, 0, 1, 4, 0.25, 4, LAWN, { surf: Surf.Grass }); tree(o, r, 11.4, 1, 1, 0.2); lampAt(o, -13.4, 5, 5.5, Math.PI / 2); person(o, r, 9, 3);
  return o;
}
export function metro(r: Rand): Out {
  const o: Out = [], blue = 0x2456a8;
  patch(o, 0, 0, 15.4, 13.4, 0xc9c1b1, Surf.Paving, { a: 1.2 }); wall(o, -1.6, 0.1, -1.6, 9.6, 4, 7.6, 0x7fb4c4, Surf.Glass, 4, 1.4); add(o, "barrel", -1.6, 4, -1.6, 10.6, 2.4, 8.8, 0xe6e8e6, { surf: Surf.Seams }); box(o, -1.6, 3.7, 2.6, 10, 0.5, 0.4, blue); sign(o, -1.6, 4.3, 2.7, 4.4, 1.4, blue); pane(o, -1.6, 0.1, 2.24, 4, 3, true, { a: 1 });
  // Steps down to the platforms.
  box(o, -1.6, 0.12, 4.4, 4.4, 0.1, 3, 0x22262c); for (let i = 0; i < 5; i++) box(o, -1.6, 0.13 - i * 0.02, 5.6 - i * 0.55, 4, 0.1, 0.3, 0xe9e6dc, { lod: 1 }); for (const s of [-2.3, 2.3]) box(o, -1.6 + s, 0.1, 4.4, 0.2, 1, 3.2, blue); cyl(o, 5.6, 0, 3.6, 0.35, 6.4, 0.35, STEEL); cyl(o, 5.6, 7, 3.4, 2.6, 0.4, 2.6, blue, { rx: Math.PI / 2, surf: Surf.Glow }); box(o, 5.6, 6.5, 3.85, 1.9, 0.9, 0.12, WHITE, { surf: Surf.Glow }); planter(o, r, 5.6, 0.1, -2, 1.4, 3); tree(o, r, 5.6, -2, 0.8, 0.5); bins(o, 4.4, 5.6); for (let i = 0; i < 6; i++) person(o, r, range(r, -5, 5), range(r, 3, 6.2)); for (let i = 0; i < 4; i++) { box(o, -6.6, 0.4, -4 + i * 1.1, 1.5, 0.7, 0.14, pick(r, SHOP), { lod: 2 }); } lampAt(o, -6.8, 5.6, 4.4);
  return o;
}
export function tramDepot(r: Rand): Out {
  const o: Out = [], brick = pick(r, BRICKS), yellow = 0xe2b62e;
  patch(o, 0, 0, 33, 25, 0x9a968c, Surf.Paving, { a: 0.8 }); wall(o, -3, 0, -6.4, 25, 5.8, 11, brick, Surf.Works, 5.8, 3); for (const x of [-11.2, -3, 5.2]) { roof(o, "gable", x, 5.8, -6.4, 11.6, 3, 8.3, 0x4f5a62, true, { surf: Surf.Seams }); box(o, x, 0, -0.84, 5.4, 4.8, 0.2, 0xe9dfc8); box(o, x, 0, -0.78, 4.4, 4.4, 0.2, 0x1c1f24); cyl(o, x, 7, -0.84, 1.7, 0.2, 1.7, 0x7fa4b4, { rx: Math.PI / 2, lod: 1 }); } sign(o, -3, 5, -0.7, 8, 0.9, yellow);
  wall(o, 13, 0, -6.4, 5.4, 9, 9, brick, Surf.House, 3, 2.2); roof(o, "hip", 13, 9, -6.4, 9.8, 2.6, 6.2, 0x4f5a62, true, { surf: Surf.Slate }); for (const x of [-11.2, -3, 5.2]) { for (const s of [-0.72, 0.72]) box(o, x + s, 0.08, 5.8, 0.14, 0.12, 13.2, STEEL); box(o, x, 5.6, 5.6, 0.05, 0.05, 13, DARK, { lod: 1 }); } for (const z of [2, 9.4]) { box(o, -3, 6, z, 22, 0.15, 0.15, STEEL); for (const x of [-14, 8]) box(o, x, 0, z, 0.3, 6.4, 0.3, STEEL); }
  add(o, "tram", -11.2, 0.15, 6, 2.6, 3.3, 11.6, yellow); add(o, "tram", 5.2, 0.15, 4, 2.6, 3.3, 11.6, 0xc4352b); cyl(o, 13.4, 0, 6, 0.3, 5, 0.3, STEEL); sign(o, 13.4, 4.4, 6, 2.6, 1.6, yellow, { a: 1 }); box(o, 12.6, 0, 9.6, 6, 0.3, 3.4, LAWN, { surf: Surf.Grass, b: 1 }); tree(o, r, 11, 9.6, 0.95, 0.2); tree(o, r, 14.4, 9.8, 0.8, 0.2); for (const [x, z] of [[-6, 4], [0.4, 7], [9.6, 2], [-8, 9]] as const) person(o, r, x, z); benchAt(o, 10.4, 5); void CONCRETE; void ball;
  return o;
}
