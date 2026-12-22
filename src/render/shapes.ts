// The shapes of the model kit. Every shape fits a 1 x 1 x 1 box standing on the ground (see parts.ts).
// Besides its place and direction, every corner has a fixed colour ("fix"): r, g, b and what to do with it.
//   0: the part's own colour, times r g b     1: always r g b     1.5: glass     2: r g b, shining at night
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Shape } from "./parts";

type Geo = THREE.BufferGeometry;
type Fix = [number, number, number, number];
const OWN: Fix = [1, 1, 1, 0];

/** Gives every corner of a shape the same fixed colour, and leaves only what all shapes have in common. */
function dye(geo: Geo, fix: Fix = OWN): Geo {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.getAttribute("position").count, arr = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) arr.set(fix, i * 4);
  g.setAttribute("aFix", new THREE.BufferAttribute(arr, 4));
  g.deleteAttribute("uv");
  return g;
}
const merge = (list: Geo[]) => mergeGeometries(list)!;

/** A block from its corners: (x0, y0, z0) to (x1, y1, z1), the top optionally drawn in by `tx` and `tz`. */
function block(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, fix: Fix = OWN, tx = 0, tz = 0, bottom = false): Geo {
  const b = [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], t = [[x0 + tx, y1, z1 - tz], [x1 - tx, y1, z1 - tz], [x1 - tx, y1, z0 + tz], [x0 + tx, y1, z0 + tz]];
  const v: number[] = [];
  const quad = (a: number[], q: number[], c: number[], d: number[]) => v.push(...a, ...q, ...c, ...a, ...c, ...d);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(b[i], b[j], t[j], t[i]); }
  quad(t[0], t[1], t[2], t[3]);
  if (bottom) quad(b[3], b[2], b[1], b[0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return dye(g, fix);
}

// Roofs: one shape for all of them. The shader (paint.ts) moves the ridge, so a gable, a hip, a pyramid and a shed are
// drawn together. "fix" holds which end of the ridge a corner belongs to and which slope; -1 marks it as a roof.
function roofKit(): Geo {
  const v: number[] = [], f: number[] = [];
  const at = (x: number, y: number, z: number, face: number) => { v.push(x, y, z); f.push(Math.sign(x), y, face, -1); };
  const slope = (a: [number, number], b: [number, number], face: number, ra: number, rb: number) => {
    at(a[0], 0, a[1], face); at(b[0], 0, b[1], face); at(rb, 1, 0, face); at(a[0], 0, a[1], face); at(rb, 1, 0, face); at(ra, 1, 0, face);
  };
  slope([-0.5, 0.5], [0.5, 0.5], 0, -0.5, 0.5); slope([0.5, -0.5], [-0.5, -0.5], 1, 0.5, -0.5);
  at(0.5, 0, 0.5, 2); at(0.5, 0, -0.5, 2); at(0.5, 1, 0, 2);
  at(-0.5, 0, -0.5, 3); at(-0.5, 0, 0.5, 3); at(-0.5, 1, 0, 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute("aFix", new THREE.Float32BufferAttribute(f, 4));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
// Round things: one shape again, bent by the shader into a cylinder, a cone, a dome, a ball or a cooling tower.
// A corner holds its angle (x, z), how far up it is (y), and in "fix" whether it is on the side (0) or a lid (1 top, 2 bottom).
function roundKit(seg: number, rings: number[], bottom: boolean): Geo {
  const v: number[] = [], f: number[] = [];
  const at = (i: number, t: number, lid: number, r = 1) => { const a = (i / seg) * Math.PI * 2; v.push(Math.sin(a) * r, t, Math.cos(a) * r); f.push(lid, 0, 0, -2); };
  for (let i = 0; i < seg; i++) {
    for (let k = 0; k + 1 < rings.length; k++) {
      const a = rings[k] as number, b = rings[k + 1] as number;
      at(i, a, 0); at(i + 1, a, 0); at(i + 1, b, 0); at(i, a, 0); at(i + 1, b, 0); at(i, b, 0);
    }
    at(i, 1, 1); at(i + 1, 1, 1); at(i, 1, 1, 0);
    if (bottom) { at(i + 1, 0, 2); at(i, 0, 2); at(i, 0, 2, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute("aFix", new THREE.Float32BufferAttribute(f, 4));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
function barrel(seg: number): Geo {
  const tube = new THREE.CylinderGeometry(0.5, 0.5, 1, seg, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  tube.computeBoundingBox();
  // Half a tube, its flat side down, stretched to the full height.
  const b = tube.boundingBox!;
  tube.translate(0, -b.min.y, 0).scale(1, 1 / (b.max.y - b.min.y), 1);
  return dye(tube);
}

/** A number from 0 to 1 that depends on a direction: gives crowns of trees their lumps. */
function lump(x: number, y: number, z: number, s: number): number {
  const f = (a: number) => a - Math.floor(a);
  return f(Math.sin(Math.round(x * 97) * 12.9898 + Math.round(y * 89) * 78.233 + Math.round(z * 83) * 37.719 + s * 11.1) * 43758.5453);
}
/** One lump of leaves: a rough ball that is lighter on top. */
function clump(x: number, y: number, z: number, r: number, detail: number, seed: number, rough = 0.2): Geo {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute("position"), n = g.getAttribute("normal");
  const fix = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const k = r * (1 - rough / 2 + rough * lump(vx, vy, vz, seed));
    p.setXYZ(i, x + vx * k, y + vy * k * 0.92, z + vz * k);
    n.setXYZ(i, vx, vy, vz);
    const light = 0.62 + 0.42 * (vy * 0.5 + 0.5) + 0.12 * (lump(vz, vx, vy, seed + 3) - 0.5);
    fix.set([light, light, light * 0.97, 0], i * 4);
  }
  g.setAttribute("aFix", new THREE.BufferAttribute(fix, 4));
  g.deleteAttribute("uv");
  return g;
}
const BARK: Fix = [0.2, 0.125, 0.07, 1];
function leaf(fine: number): Geo {
  const trunk = dye(new THREE.CylinderGeometry(0.035, 0.07, 0.46, fine ? 6 : 4, 1, true).translate(0, 0.23, 0), BARK);
  if (!fine) return merge([trunk, clump(0, 0.66, 0, 0.4, 0, 1, 0.25)]);
  // A crown of many lumps, big ones low and round the middle, small ones on top; from further away fewer and simpler ones.
  if (fine === 1) return merge([trunk, clump(0, 0.74, 0, 0.27, 0, 1), clump(0.17, 0.56, 0.06, 0.26, 0, 2), clump(-0.13, 0.55, 0.15, 0.25, 0, 3), clump(-0.05, 0.57, -0.18, 0.25, 0, 4)]);
  const list = [trunk, dye(new THREE.CylinderGeometry(0.018, 0.03, 0.3, 4, 1, true).rotateZ(-0.75).translate(0.11, 0.42, 0.02), BARK), dye(new THREE.CylinderGeometry(0.018, 0.03, 0.3, 4, 1, true).rotateZ(0.7).rotateY(0.9).translate(-0.08, 0.42, 0.08), BARK), clump(0, 0.6, 0, 0.26, 0, 9)];
  for (let i = 0; i < 6; i++) { const t = i * 1.047 + 0.3, k = lump(i, 1, 2, 3); list.push(clump(Math.cos(t) * 0.26, 0.47 + k * 0.09, Math.sin(t) * 0.26, 0.17 + 0.05 * lump(i, 5, 1, 2), 1, i, 0.3)); }
  for (let i = 0; i < 4; i++) { const t = i * 1.571 + 0.9; list.push(clump(Math.cos(t) * 0.15, 0.71 + 0.06 * lump(i, 3, 1, 7), Math.sin(t) * 0.15, 0.15 + 0.04 * lump(i, 2, 8, 2), i % 2, 20 + i, 0.3)); }
  list.push(clump(0.02, 0.86, -0.01, 0.135, 1, 31, 0.3));
  return merge(list);
}
function fir(fine: number): Geo {
  const list = [dye(new THREE.CylinderGeometry(0.04, 0.06, 0.2, 5, 1, true).translate(0, 0.1, 0), BARK)];
  const layers = fine > 1 ? 6 : fine ? 4 : 2, seg = fine > 1 ? 13 : fine ? 9 : 6;
  for (let k = 0; k < layers; k++) {
    const t = k / layers, r = 0.5 * (1 - t * 0.72), y = 0.12 + t * 0.72, h = 0.98 - y - (k === layers - 1 ? 0 : (1 - t) * 0.34);
    const g = new THREE.ConeGeometry(r, h, seg, 1, true).toNonIndexed();
    const p = g.getAttribute("position"), fix = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const low = p.getY(i) < 0, x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
      // Branches: the rim of every layer goes in and out, and hangs down a little.
      const jag = low ? (fine > 1 ? 0.78 + 0.42 * lump(Math.cos(a), k, Math.sin(a), 5) : 0.86 + 0.28 * lump(Math.cos(a), k, Math.sin(a), 5)) : 1;
      p.setXYZ(i, x * jag, y + h / 2 + p.getY(i) - (low ? 0.05 * jag : 0), z * jag);
      const light = (low ? 1.08 : 0.72) * (0.86 + t * 0.2);
      fix.set([light, light, light, 0], i * 4);
    }
    g.computeVertexNormals();
    g.setAttribute("aFix", new THREE.BufferAttribute(fix, 4));
    g.deleteAttribute("uv");
    list.push(g);
  }
  return merge(list);
}

function person(fine: boolean): Geo {
  // Skin, hair and trousers differ from figure to figure: the shader paints everything marked "fixed" (Surf.Person),
  // and it swings the legs and arms of those who walk.
  const skin: Fix = [0.86, 0.6, 0.45, 1], cloth: Fix = [0.13, 0.15, 0.2, 1];
  const body = dye(new THREE.CylinderGeometry(0.15, 0.22, 0.4, fine ? 7 : 5, 1, false).scale(1.25, 1, 0.8).translate(0, 0.62, 0));
  const head = dye(new THREE.SphereGeometry(0.125, fine ? 8 : 5, fine ? 6 : 4).scale(1.1, 1.05, 1.15).translate(0, 0.9, 0), skin);
  const legs = [block(-0.19, 0, -0.09, -0.02, 0.45, 0.09, cloth, 0.01, 0), block(0.02, 0, -0.09, 0.19, 0.45, 0.09, cloth, 0.01, 0)];
  const arms = fine ? [block(-0.36, 0.42, -0.07, -0.23, 0.8, 0.07, OWN, 0.02, 0), block(0.23, 0.42, -0.07, 0.36, 0.8, 0.07, OWN, 0.02, 0)] : [];
  return merge([body, head, ...legs, ...arms]);
}

const RUBBER: Fix = [0.035, 0.035, 0.04, 1], GLASS: Fix = [0.09, 0.13, 0.18, 1.5], FRONT: Fix = [1, 0.93, 0.72, 2], BACK: Fix = [0.85, 0.06, 0.04, 2], TRIM: Fix = [0.12, 0.13, 0.15, 1];
/** Wheels standing out a little on both sides; z are the axles, r the radius, both in shares of the vehicle's size. */
function wheels(zs: number[], ry: number, rz: number, w = 0.5): Geo[] {
  const out: Geo[] = [];
  for (const z of zs) for (const s of [-1, 1]) {
    out.push(dye(new THREE.CylinderGeometry(1, 1, 0.16, 12).rotateZ(Math.PI / 2).scale(1, ry, rz).translate(s * (w - 0.07), ry, z), RUBBER));
    out.push(dye(new THREE.CircleGeometry(0.6, 8).rotateY((s * Math.PI) / 2).scale(1, ry, rz).translate(s * (w + 0.012), ry, z), [0.62, 0.64, 0.68, 1]));
  }
  return out;
}
/** A side view (z forwards, y up) pulled out to a width, its edges a little rounded; `taper` draws the top in. */
function profile(pts: [number, number][], x0: number, x1: number, fix: Fix, round = 0, taper = 0, arches: number[] = []): Geo {
  const shape = new THREE.Shape();
  pts.forEach(([z, y], i) => {
    if (!i) { shape.moveTo(z, y); return; }
    // Along the bottom, room for the wheels.
    const from = pts[i - 1]!;
    if (arches.length && y === from[1] && y < 0.2 && z > from[0]) for (const a of arches) shape.absellipse(a, y - 0.02, 0.095, 0.27, Math.PI, 0, true, 0);
    shape.lineTo(z, y);
  });
  const deep = x1 - x0 - round * 2;
  const g = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: round > 0, bevelThickness: round, bevelSize: round * 0.35, bevelOffset: -round * 0.35, bevelSegments: 1, curveSegments: 5 });
  const p = g.getAttribute("position"), y0 = Math.min(...pts.map((q) => q[1])), y1 = Math.max(...pts.map((q) => q[1]));
  // Extruded along z with the outline in x and y: turned so that the outline lies along the car.
  for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = p.getY(i), x = x0 + round + p.getZ(i); p.setXYZ(i, -x * (1 - taper * ((y - y0) / (y1 - y0))), y, z); }
  g.computeVertexNormals();
  return dye(g, fix);
}
/** The windows of a car with its roof and the posts between them. */
function cabin(glass: [number, number][], posts: number[], w: number, taper: number): Geo[] {
  const y0 = glass[0]![1], y1 = glass[1]![1], [rear, back, front, nose] = glass.map((q) => q[0]) as [number, number, number, number], out = [profile(glass, -w, w, GLASS, 0, taper)];
  const lean = (low: number, high: number, t: number): [number, number][] => [[low - t, y0], [high - t, y1], [high + t, y1], [low + t, y0]];
  const side = (q: [number, number][]) => { for (const s of [-1, 1]) out.push(profile(q, s < 0 ? -w - 0.006 : w - 0.03, s < 0 ? -w + 0.03 : w + 0.006, OWN, 0, taper)); };
  side(lean(rear + 0.02, back + 0.015, 0.014)); side(lean(nose - 0.015, front - 0.01, 0.011));
  for (const z of posts) side(lean(z, z, 0.009));
  out.push(profile([[back - 0.02, y1 - 0.02], [back + 0.02, 0.985], [(back + front) / 2, 1], [front - 0.02, 0.98], [front + 0.018, y1 - 0.02]], -w * (1 - taper) - 0.005, w * (1 - taper) + 0.005, OWN, 0.02));
  return out;
}
/** What every car has at its ends: lamps, bumpers, a grille, plates and mirrors. */
function trims(front: number, back: number): Geo[] {
  const out = [block(-0.3, 0.2, 0.49, 0.3, 0.33, 0.507, TRIM), block(-0.13, 0.22, 0.5, 0.13, 0.3, 0.511, [0.9, 0.9, 0.86, 1]), block(-0.13, back - 0.12, -0.512, 0.13, back - 0.03, -0.49, [0.9, 0.9, 0.86, 1]), block(-0.45, 0.13, -0.506, 0.45, 0.22, -0.47, TRIM), block(-0.45, 0.13, 0.47, 0.45, 0.19, 0.506, TRIM)];
  for (const s of [-1, 1]) {
    out.push(block(s < 0 ? -0.45 : 0.27, front - 0.13, 0.478, s < 0 ? -0.27 : 0.45, front - 0.02, 0.503, FRONT), block(s < 0 ? -0.45 : 0.29, back - 0.14, -0.505, s < 0 ? -0.29 : 0.45, back - 0.01, -0.48, BACK));
    out.push(block(s < 0 ? -0.53 : 0.46, 0.56, 0.155, s < 0 ? -0.46 : 0.53, 0.67, 0.185, OWN, 0.01, 0));
  }
  return out;
}
function car(fine: boolean): Geo {
  if (!fine) return merge([
    // body with a bonnet and a boot, the cabin of glass and its roof
    block(-0.47, 0.16, -0.5, 0.47, 0.56, 0.5, OWN, 0.03, 0.02), block(-0.42, 0.55, -0.4, 0.42, 0.94, 0.2, GLASS, 0.07, 0.1), block(-0.35, 0.92, -0.3, 0.35, 1, 0.1, OWN, 0.02, 0.02),
    block(-0.49, 0, -0.39, 0.49, 0.3, -0.23, RUBBER), block(-0.49, 0, 0.23, 0.49, 0.3, 0.39, RUBBER),
    block(-0.44, 0.36, 0.49, -0.24, 0.5, 0.505, FRONT), block(0.24, 0.36, 0.49, 0.44, 0.5, 0.505, FRONT), block(-0.44, 0.38, -0.505, -0.24, 0.5, -0.49, BACK), block(0.24, 0.38, -0.505, 0.44, 0.5, -0.49, BACK),
  ]);
  return merge([
    profile([[-0.49, 0.14], [0.48, 0.14], [0.5, 0.3], [0.495, 0.42], [0.46, 0.51], [0.2, 0.58], [-0.36, 0.61], [-0.485, 0.58], [-0.5, 0.45], [-0.49, 0.14]], -0.47, 0.47, OWN, 0.035, 0, [-0.31, 0.31]),
    ...cabin([[-0.42, 0.59], [-0.27, 0.93], [0.05, 0.93], [0.215, 0.56]], [-0.09], 0.425, 0.17),
    ...wheels([-0.31, 0.31], 0.205, 0.077, 0.475), ...trims(0.5, 0.57), block(-0.4, 0.05, -0.44, 0.4, 0.16, 0.44, TRIM),
  ]);
}
/** A small car with a steep back, or a taller one with rails on its roof. */
function hatch(fine: boolean): Geo {
  if (!fine) return merge([
    block(-0.47, 0.14, -0.5, 0.47, 0.55, 0.5, OWN, 0.03, 0.02), block(-0.43, 0.54, -0.48, 0.43, 0.94, 0.24, GLASS, 0.06, 0.05), block(-0.37, 0.92, -0.42, 0.37, 1, 0.17, OWN, 0.02, 0.02),
    block(-0.49, 0, -0.41, 0.49, 0.28, -0.23, RUBBER), block(-0.49, 0, 0.23, 0.49, 0.28, 0.41, RUBBER),
    block(-0.44, 0.36, 0.49, -0.24, 0.5, 0.505, FRONT), block(0.24, 0.36, 0.49, 0.44, 0.5, 0.505, FRONT), block(-0.44, 0.38, -0.505, -0.3, 0.6, -0.49, BACK), block(0.3, 0.38, -0.505, 0.44, 0.6, -0.49, BACK),
  ]);
  return merge([
    profile([[-0.49, 0.13], [0.48, 0.13], [0.5, 0.3], [0.49, 0.44], [0.45, 0.52], [0.27, 0.57], [-0.47, 0.6], [-0.5, 0.42], [-0.49, 0.13]], -0.47, 0.47, OWN, 0.04, 0, [-0.31, 0.31]),
    ...cabin([[-0.485, 0.585], [-0.43, 0.94], [0.12, 0.94], [0.28, 0.55]], [-0.27, -0.04], 0.43, 0.13),
    ...wheels([-0.31, 0.31], 0.19, 0.085, 0.475), ...trims(0.5, 0.58), block(-0.4, 0.05, -0.44, 0.4, 0.16, 0.44, TRIM),
    block(-0.32, 1, -0.38, -0.29, 1.035, 0.06, TRIM), block(0.29, 1, -0.38, 0.32, 1.035, 0.06, TRIM),
  ]);
}
function van(fine: boolean): Geo {
  return merge([
    block(-0.47, 0.14, -0.5, 0.47, 0.98, 0.26, OWN, 0.03, 0.01), block(-0.47, 0.14, 0.26, 0.47, 0.55, 0.5, OWN, 0.02, 0.02),
    block(-0.45, 0.55, 0.255, 0.45, 0.94, 0.44, GLASS, 0.05, 0.0), block(-0.482, 0.58, -0.02, 0.482, 0.85, 0.2, GLASS),
    ...(fine ? wheels([-0.32, 0.32], 0.17, 0.07) : [block(-0.49, 0, -0.39, 0.49, 0.26, -0.25, RUBBER), block(-0.49, 0, 0.25, 0.49, 0.26, 0.39, RUBBER)]),
    block(-0.44, 0.34, 0.49, -0.26, 0.46, 0.505, FRONT), block(0.26, 0.34, 0.49, 0.44, 0.46, 0.505, FRONT),
    block(-0.46, 0.4, -0.508, -0.34, 0.56, -0.49, BACK), block(0.34, 0.4, -0.508, 0.46, 0.56, -0.49, BACK),
  ]);
}
function truck(fine: boolean): Geo {
  return merge([
    block(-0.5, 0.26, -0.5, 0.5, 1, 0.2, OWN), block(-0.505, 0.6, -0.46, 0.505, 0.72, 0.16, [0.92, 0.93, 0.93, 0]),
    block(-0.46, 0.1, 0.24, 0.46, 0.8, 0.5, [0.82, 0.83, 0.85, 1], 0.03, 0.01), block(-0.44, 0.46, 0.485, 0.44, 0.72, 0.506, GLASS), block(-0.47, 0.46, 0.32, 0.47, 0.7, 0.44, GLASS),
    block(-0.3, 0.12, -0.48, 0.3, 0.26, 0.26, TRIM),
    ...(fine ? wheels([-0.36, -0.22, 0.36], 0.13, 0.05, 0.47) : [block(-0.47, 0, -0.42, 0.47, 0.22, -0.18, RUBBER), block(-0.47, 0, 0.3, 0.47, 0.22, 0.42, RUBBER)]),
    block(-0.42, 0.2, 0.49, -0.26, 0.3, 0.51, FRONT), block(0.26, 0.2, 0.49, 0.42, 0.3, 0.51, FRONT),
    block(-0.46, 0.18, -0.51, -0.3, 0.25, -0.49, BACK), block(0.3, 0.18, -0.51, 0.46, 0.25, -0.49, BACK),
  ]);
}
function bus(fine: boolean): Geo {
  const list = [
    block(-0.49, 0.1, -0.5, 0.49, 0.46, 0.5, OWN), block(-0.485, 0.46, -0.495, 0.485, 0.84, 0.495, GLASS), block(-0.49, 0.84, -0.5, 0.49, 0.96, 0.5, OWN, 0.04, 0.02),
    block(-0.25, 0.96, -0.3, 0.25, 1, -0.08, [0.75, 0.77, 0.8, 1]),
    ...(fine ? wheels([-0.3, 0.33], 0.15, 0.045, 0.46) : [block(-0.48, 0, -0.35, 0.48, 0.2, -0.25, RUBBER), block(-0.48, 0, 0.28, 0.48, 0.2, 0.38, RUBBER)]),
    block(-0.42, 0.2, 0.49, -0.26, 0.3, 0.508, FRONT), block(0.26, 0.2, 0.49, 0.42, 0.3, 0.508, FRONT), block(-0.3, 0.86, 0.49, 0.3, 0.94, 0.508, [1, 0.62, 0.15, 2]),
    block(-0.46, 0.22, -0.508, -0.32, 0.32, -0.49, BACK), block(0.32, 0.22, -0.508, 0.46, 0.32, -0.49, BACK),
  ];
  // Posts between the windows.
  if (fine) for (const z of [-0.36, -0.2, -0.04, 0.12, 0.28]) list.push(block(-0.492, 0.46, z - 0.008, 0.492, 0.84, z + 0.008, OWN));
  return merge(list);
}
function tram(): Geo {
  const list: Geo[] = [];
  for (const [z0, z1] of [[-0.5, -0.18], [-0.165, 0.165], [0.18, 0.5]] as const) {
    list.push(block(-0.48, 0.07, z0, 0.48, 0.42, z1, OWN), block(-0.475, 0.42, z0 + 0.004, 0.475, 0.78, z1 - 0.004, GLASS), block(-0.48, 0.78, z0, 0.48, 0.9, z1, [0.95, 0.95, 0.93, 1], 0.05, 0.006));
    for (let z = z0 + 0.06; z < z1 - 0.02; z += 0.075) list.push(block(-0.485, 0.42, z - 0.004, 0.485, 0.78, z + 0.004, OWN));
  }
  list.push(block(-0.4, 0.12, -0.2, 0.4, 0.84, 0.2, TRIM), block(-0.3, 0, -0.42, 0.3, 0.1, 0.42, RUBBER), block(-0.18, 0.95, -0.03, 0.18, 0.99, -0.02, TRIM), block(-0.03, 0.88, -0.04, 0.03, 0.96, -0.02, TRIM),
    block(-0.42, 0.18, 0.49, -0.26, 0.28, 0.505, FRONT), block(0.26, 0.18, 0.49, 0.42, 0.28, 0.505, FRONT), block(-0.42, 0.18, -0.505, -0.28, 0.28, -0.49, BACK), block(0.28, 0.18, -0.505, 0.42, 0.28, -0.49, BACK));
  return merge(list);
}
function engine(fine: boolean): Geo {
  const BLUE: Fix = [0.12, 0.4, 1, 2], SILVER: Fix = [0.75, 0.78, 0.82, 1];
  return merge([
    block(-0.5, 0.16, -0.5, 0.5, 0.78, 0.18, OWN), block(-0.505, 0.4, -0.44, 0.505, 0.5, 0.5, [0.95, 0.95, 0.92, 1]), block(-0.49, 0.12, 0.2, 0.49, 0.86, 0.5, OWN, 0.02, 0.01),
    block(-0.46, 0.52, 0.49, 0.46, 0.78, 0.508, GLASS), block(-0.5, 0.54, 0.26, 0.5, 0.78, 0.44, GLASS),
    // the ladder on the roof and the blue lights
    block(-0.28, 0.82, -0.48, -0.2, 0.92, 0.34, SILVER), block(0.2, 0.82, -0.48, 0.28, 0.92, 0.34, SILVER), ...[-0.4, -0.26, -0.12, 0.02, 0.16, 0.3].map((z) => block(-0.2, 0.85, z - 0.012, 0.2, 0.89, z + 0.012, SILVER)),
    block(-0.42, 0.86, 0.36, -0.22, 0.99, 0.44, BLUE), block(0.22, 0.86, 0.36, 0.42, 0.99, 0.44, BLUE),
    ...(fine ? wheels([-0.32, 0.33], 0.15, 0.058, 0.47) : [block(-0.48, 0, -0.4, 0.48, 0.22, -0.24, RUBBER), block(-0.48, 0, 0.26, 0.48, 0.22, 0.4, RUBBER)]),
    block(-0.42, 0.22, 0.49, -0.28, 0.32, 0.51, FRONT), block(0.28, 0.22, 0.49, 0.42, 0.32, 0.51, FRONT), block(-0.46, 0.24, -0.51, -0.32, 0.34, -0.49, BACK), block(0.32, 0.24, -0.51, 0.46, 0.34, -0.49, BACK),
  ]);
}
function lamp(): Geo {
  const iron: Fix = [0.1, 0.115, 0.13, 1];
  return merge([
    dye(new THREE.CylinderGeometry(0.035, 0.055, 0.96, 5, 1, true).translate(0, 0.48, -0.42), iron), block(-0.08, 0, -0.5, 0.08, 0.06, -0.34, iron),
    block(-0.028, 0.93, -0.44, 0.028, 0.965, 0.3, iron), block(-0.11, 0.935, 0.12, 0.11, 0.985, 0.5, iron, 0.03, 0.03), block(-0.085, 0.915, 0.16, 0.085, 0.936, 0.46, [1, 0.86, 0.55, 2], 0, 0, true),
  ]);
}
function bench(): Geo {
  const wood: Fix = [0.36, 0.2, 0.1, 1], iron: Fix = [0.1, 0.11, 0.12, 1];
  return merge([block(-0.5, 0.42, -0.2, 0.5, 0.52, 0.5, wood), block(-0.5, 0.6, -0.42, 0.5, 1, -0.3, wood), block(-0.42, 0, -0.4, -0.34, 0.6, 0.4, iron), block(0.34, 0, -0.4, 0.42, 0.6, 0.4, iron)]);
}
function fence(d: number): Geo {
  if (!d) return merge([block(-0.5, 0.25, -0.15, 0.5, 0.95, 0.3), block(-0.5, 0, -0.2, -0.44, 1, 0.4), block(0.1, 0, -0.2, 0.16, 1, 0.4)]);
  const list: Geo[] = [block(-0.5, 0.3, -0.15, 0.5, 0.42, 0.15), block(-0.5, 0.7, -0.15, 0.5, 0.82, 0.15)];
  for (let i = 0; i < 9; i++) { const x = -0.47 + i * 0.1175; list.push(block(x - 0.024, 0, 0.1, x + 0.024, 1, 0.5)); }
  return merge(list);
}
function rotor(): Geo {
  // Three slim blades in the x-y plane round a nose cone; the hub is at the middle of the box.
  const list: Geo[] = [dye(new THREE.ConeGeometry(0.06, 0.5, 8).rotateX(Math.PI / 2).translate(0, 0, 0.2))];
  for (let k = 0; k < 3; k++) list.push(block(-0.032, 0.02, -0.12, 0.032, 0.5, 0.06, OWN, 0.022, 0.05).rotateZ((k * Math.PI * 2) / 3));
  return merge(list).translate(0, 0.5, 0);
}
function flag(): Geo {
  const cloth = new THREE.PlaneGeometry(0.92, 0.26, 8, 1).translate(0.48, 0.85, 0).toNonIndexed();
  const back = cloth.clone(), p = back.getAttribute("position");
  for (let i = 0; i < p.count; i += 3) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, x, y, z); }
  back.computeVertexNormals();
  return merge([dye(cloth), dye(back), dye(new THREE.CylinderGeometry(0.018, 0.028, 1, 5).translate(0, 0.5, 0), [0.75, 0.77, 0.8, 1])]);
}

/** How finely round things are made: 0 far away and for weak phones, 1 normally, 2 for things looked at from close up. */
export type Detail = 0 | 1 | 2;

/** The shapes that are really drawn. Several kinds of roof (and of round things) share one, told apart by a number. */
export type Mould = "box" | "roof" | "round" | Exclude<Shape, "box" | "win" | "gable" | "hip" | "pyramid" | "shed" | "cyl" | "cone" | "dome" | "ball" | "tower">;
const CAST: Partial<Record<Shape, [Mould, number]>> = {
  box: ["box", 0], win: ["box", 0], gable: ["roof", 0], hip: ["roof", 1], pyramid: ["roof", 2], shed: ["roof", 3],
  cyl: ["round", 0], cone: ["round", 1], dome: ["round", 2], ball: ["round", 3], tower: ["round", 4],
};
/** Which mould a shape comes from, and its number there. */
export const cast = (shape: Shape): [Mould, number] => CAST[shape] ?? [shape as Mould, 0];

const made = new Map<string, Geo>();
export function mouldGeometry(mould: Mould, detail: Detail): Geo {
  const key = mould + detail;
  let g = made.get(key);
  if (!g) { g = make(mould, detail); made.set(key, g); }
  return g;
}
function make(mould: Mould, d: Detail): Geo {
  const fine = d > 0;
  switch (mould) {
    case "roof": return roofKit();
    case "round": return d === 0 ? roundKit(8, [0, 0.5, 1], false) : d === 1 ? roundKit(12, [0, 0.35, 0.7, 1], true) : roundKit(20, [0, 0.2, 0.4, 0.6, 0.8, 1], true);
    case "barrel": return barrel(d === 0 ? 6 : 10);
    case "leaf": return leaf(d);
    case "fir": return fir(d);
    case "bush": return merge([clump(0, 0.44, 0, 0.5, d === 0 ? 0 : 1, 7, 0.18)]);
    case "person": return person(d > 0);
    case "car": return car(fine);
    case "hatch": return hatch(fine);
    case "van": return van(fine);
    case "truck": return truck(fine);
    case "bus": return bus(fine);
    case "tram": return tram();
    case "engine": return engine(fine);
    case "lamp": return lamp();
    case "bench": return bench();
    case "fence": return fence(d);
    case "rotor": return rotor();
    case "flag": return flag();
    default: return block(-0.5, 0, -0.5, 0.5, 1, 0.5);
  }
}
