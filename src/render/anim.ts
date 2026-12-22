// Landmarks that move: the big wheel turns, planes take off and land at the airport, a ship sails from the
// harbour, and now and then a rocket lifts off from the space centre.
import * as THREE from "three";
import { Kind } from "../sim/defs";
import type { City } from "../sim/city";
import type { Lot } from "../sim/lots";
import { plane, rocket, wheelParts } from "./blueprints";
import { Part, Surf } from "./parts";
import { assemble } from "./pools";

/** Turns a list of parts into one thing that can be moved (its middle at dx, dy, dz of the plan). */
const build = (parts: Part[], dx = 0, dy = 0, dz = 0): THREE.Group => assemble(parts, 1, dx, dy, dz);

interface Thing { lot: Lot; root: THREE.Group; update(dt: number, t: number): void }

export class Animations {
  group = new THREE.Group();
  private things = new Map<number, Thing>();
  private key = "";
  private t = 0;

  update(city: City, dt: number) {
    this.t += dt;
    const key = city.lots.version + ":" + city.look;
    if (key !== this.key) {
      this.key = key;
      this.sync(city);
    }
    for (const th of this.things.values()) th.update(dt, this.t);
  }

  /** Makes the moving things of new landmarks, and takes away those of landmarks that are gone. */
  private sync(city: City) {
    const seen = new Set<number>();
    for (const lot of city.lots.lots.values()) {
      if (lot.built < 1 || lot.flags & (16 | 128)) continue; // abandoned or burnt
      if (lot.kind !== Kind.Ferris && lot.kind !== Kind.Airport && lot.kind !== Kind.Harbour && lot.kind !== Kind.Space) continue;
      seen.add(lot.id);
      if (this.things.has(lot.id)) continue;
      const th = this.make(city, lot);
      if (!th) continue;
      th.root.position.set(lot.x, lot.y, lot.z);
      th.root.rotation.y = -lot.ang;
      this.group.add(th.root);
      this.things.set(lot.id, th);
    }
    for (const [id, th] of this.things) if (!seen.has(id)) { this.group.remove(th.root); this.things.delete(id); }
  }

  private make(city: City, lot: Lot): Thing | null {
    const root = new THREE.Group();
    if (lot.kind === Kind.Ferris) {
      // The same wheel as in the model, turning round its hub; the cabins hang straight down.
      const hub = 15, R = 12.5, z = 0.4;
      const parts: Part[] = [];
      wheelParts(parts, 0, z, hub, R, 0);
      const cabins = parts.filter((p) => p.shape === "box" && p.sx > 1.2);
      const frame = build(parts.filter((p) => !cabins.includes(p)), 0, hub, 0);
      frame.position.y = hub;
      root.add(frame);
      const cabinObjs = cabins.map((c) => { const g = build([{ ...c, x: 0, y: -2.1, z: 0 }]); root.add(g); return g; });
      return { lot, root, update: (dt, t) => {
        const a = t * 0.12;
        frame.rotation.z = a;
        cabinObjs.forEach((g, i) => {
          const b = a + (i / cabinObjs.length) * Math.PI * 2;
          g.position.set(Math.cos(b) * R, hub + Math.sin(b) * R, z);
        });
      } };
    }
    if (lot.kind === Kind.Space) {
      const parts: Part[] = [];
      rocket(parts, 0, 0, 0);
      const r = build(parts);
      r.position.set(-24, 1.5, -14);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 8).rotateX(Math.PI).translate(0, -4.5, 0), new THREE.MeshBasicMaterial({ color: 0xffb03a }));
      flame.visible = false;
      r.add(flame);
      root.add(r);
      // A launch every few minutes: up, faster and faster, then a new rocket stands on the pad.
      const period = 150, offset = (lot.id * 37) % period;
      return { lot, root, update: (_dt, t) => {
        const k = (t + offset) % period;
        const fly = Math.max(0, k - (period - 22));
        r.position.y = 1.5 + fly * fly * 3;
        flame.visible = fly > 0;
        flame.scale.y = 1 + Math.sin(t * 40) * 0.25;
        r.visible = r.position.y < 1600;
      } };
    }
    if (lot.kind === Kind.Airport) {
      const parts: Part[] = [];
      plane(parts, 0, 0, 0x2f6fb5);
      const p = build(parts);
      root.add(p);
      // Take off along the runway and climb away; later come back and land.
      const period = 70, offset = (lot.id * 13) % period;
      return { lot, root, update: (_dt, t) => {
        const k = (t + offset) % period;
        if (k < 4) {
          // Waiting at the start of the runway, turning round after the last landing.
          const turn = Math.min(1, k / 3);
          p.position.set(-36, 0, -22);
          p.rotation.set(0, Math.PI * (1 - turn * turn * (3 - 2 * turn)), 0);
          p.visible = true;
        } else if (k < 30) {
          // Taking off: roll, lift off, climb.
          const q = k - 4;
          const x = -36 + q * q * 1.2 + q * 2;
          const up = Math.max(0, x - 10);
          p.position.set(x, up * 0.22, -22);
          p.rotation.set(0, 0, up > 0 ? 0.18 : 0);
          p.visible = x < 1200;
        } else if (k < 40) p.visible = false;
        else {
          // Landing: come down onto the runway from the far end, and roll to a stop where the next one takes off.
          const s2 = Math.min(1, ((k - 40) / 30) * 1.15);
          const ease = 1 - (1 - s2) * (1 - s2);
          const x = 900 - 936 * ease;
          const h = Math.max(0, (x + 10) * 0.12);
          p.position.set(x, h, -22);
          p.rotation.set(0, Math.PI, h > 0 ? -0.08 : 0);
          p.visible = true;
        }
      } };
    }
    if (lot.kind === Kind.Harbour) {
      // A ship sails out across the water and back. Find which way the water lies.
      const T = city.terrain;
      const cos = Math.cos(-lot.ang), sin = Math.sin(-lot.ang);
      const world = (px: number, pz: number) => ({ x: lot.x + px * cos + pz * sin, z: lot.z - px * sin + pz * cos });
      let best: { dx: number; dz: number; len: number } | null = null;
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2, dx = Math.cos(ang), dz = Math.sin(ang);
        let start = -1, len = 0;
        for (let d = 10; d < 420; d += 6) {
          const w = world(dx * d, dz * d);
          const wet = T.inside(w.x, w.z, 4) && T.heightAt(w.x, w.z) < -1.2;
          if (wet && start < 0) start = d;
          if (start >= 0) { if (wet) len = d - start; else break; }
        }
        if (start >= 0 && start < 90 && len > 60 && (!best || len > best.len)) best = { dx, dz, len: Math.min(len, 320) };
      }
      if (!best) return null;
      const parts: Part[] = [
        // Hull with a red band at the waterline and a pointed bow, the bridge at the back, containers on deck.
        { shape: "box", x: 0, y: -1.5, z: -1.5, sx: 7, sy: 3.6, sz: 23, color: 0x24426e }, { shape: "box", x: 0, y: -1.6, z: -1.5, sx: 7.1, sy: 1.7, sz: 23.1, color: 0xb23a2c },
        { shape: "box", x: 0, y: -1.5, z: 10, sx: 4.95, sy: 3.7, sz: 4.95, color: 0x24426e, ry: Math.PI / 4 }, { shape: "box", x: 0, y: 2.1, z: -1.5, sx: 6.6, sy: 0.3, sz: 22.6, color: 0x9a7446, surf: Surf.Planks },
        { shape: "win", x: 0, y: 2.2, z: -10, sx: 6, sy: 6, sz: 4.4, color: 0xf5f6f4, surf: Surf.Ribbon, a: 2 }, { shape: "box", x: 0, y: 8.2, z: -9.8, sx: 7.4, sy: 1.6, sz: 2.6, color: 0xf5f6f4, surf: Surf.Ribbon, a: 1.6 },
        { shape: "cyl", x: 0, y: 8.2, z: -12.2, sx: 1.7, sy: 3.2, sz: 1.7, color: 0xd94f4f }, { shape: "cyl", x: 0, y: 10.6, z: -12.2, sx: 1.8, sy: 0.8, sz: 1.8, color: 0x2c323b }, { shape: "box", x: 0, y: 9.8, z: -9.4, sx: 0.2, sy: 4, sz: 0.2, color: 0xc9ced4 },
      ];
      const tones = [0xe07a2f, 0x3f7fd0, 0x4aa86a, 0xc8372d, 0xe9b83a, 0x8d959e];
      for (let row = 0; row < 3; row++) for (let i = 0; i < 2; i++) for (let k = 0; k < 2 - (row === 2 ? 1 : 0); k++) parts.push({ shape: "box", x: (i - 0.5) * 2.7, y: 2.4 + k * 2.55, z: -4.4 + row * 5.9, sx: 2.5, sy: 2.5, sz: 5.6, color: tones[(row * 5 + i * 3 + k * 2) % tones.length] as number, surf: Surf.Metal });
      const ship = build(parts);
      root.add(ship);
      const { dx, dz, len } = best;
      const startD = 40;
      return { lot, root, update: (_dt, t) => {
        const k = ((t * 6 + lot.id * 50) % (len * 2)) / len;
        const out = k < 1;
        const d = startD + (out ? k : 2 - k) * (len - 20);
        const w = world(dx * d, dz * d);
        const y = T.heightAt(w.x, w.z);
        ship.visible = y < -1;
        // Back into plot space, since the root stands on the plot.
        ship.position.set(dx * d, city.waterLevel - lot.y + Math.sin(t * 1.3) * 0.25, dz * d);
        ship.rotation.y = Math.atan2(dx, dz) + (out ? 0 : Math.PI);
      } };
    }
    return null;
  }

  clear() {
    for (const th of this.things.values()) this.group.remove(th.root);
    this.things.clear();
    this.key = "";
  }
}
