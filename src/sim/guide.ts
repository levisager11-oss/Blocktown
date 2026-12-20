// The guided first town: a few small steps (a street, homes, power, jobs, water, a park), each with a reward,
// before the player is let loose. city.guide is the step the player is on, or -1 when there is no guide.
import { Kind, LOT_D, Road, Zone } from "./defs";
import type { City } from "./city";
import type { Box } from "./geom";
import { hasKind } from "./landmarks";
import type { Anchor } from "./roads";

export const GUIDE_STEPS = ["road", "homes", "power", "street", "jobs", "hamlet", "water", "park"] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];
/** Money for finishing each step (not in chill mode). */
export const GUIDE_REWARD: Record<GuideStep, number> = { road: 1000, homes: 800, power: 1500, street: 1000, jobs: 1500, hamlet: 0, water: 2000, park: 1500 };
/** How many plots each zoning step asks for. */
export const GUIDE_HOMES = 8;
export const GUIDE_JOBS = 2;

/** Where the guide suggests the first street (A on the highway to B) and a side street (B to C). */
export interface GuidePlan { ax: number; az: number; bx: number; bz: number; cx: number; cz: number; anchor: Anchor }

export const guideStep = (city: City): GuideStep | null => (city.guide >= 0 && city.guide < GUIDE_STEPS.length ? GUIDE_STEPS[city.guide] : null);

function zoned(city: City, zone: Zone): number {
  let n = 0;
  for (const lot of city.lots.lots.values()) if (lot.zone === zone && !lot.custom) n++;
  return n;
}
function placed(city: City, kinds: Kind[]): boolean {
  return kinds.some((k) => (city.count["placed" + k] ?? 0) > 0 && hasKind(city, k));
}
/** A road the player built that leads to the highway. */
function roadsToHighway(city: City): number {
  let n = 0;
  for (const seg of city.roads.segs.values()) if (!seg.fixed && city.roads.reachesOutside(city.roads.componentOf(seg.id))) n++;
  return n;
}

/** How far the player is with a step, 0 to 1 (1 = done). */
export function guideProgress(city: City, step: GuideStep): number {
  switch (step) {
    case "road": return roadsToHighway(city) > 0 ? 1 : 0;
    case "homes": return Math.min(1, zoned(city, Zone.ResLow) / GUIDE_HOMES);
    case "power": return placed(city, [Kind.Wind, Kind.Coal, Kind.Solar, Kind.Nuclear]) ? 1 : 0;
    case "street": return (city.count.roads ?? 0) >= 2 ? 1 : 0;
    case "jobs": return (Math.min(GUIDE_JOBS, zoned(city, Zone.ComLow)) + Math.min(GUIDE_JOBS, zoned(city, Zone.Industry))) / (GUIDE_JOBS * 2);
    case "hamlet": return city.milestone >= 1 ? 1 : Math.min(0.99, city.stats.pop / 120);
    case "water": return ((placed(city, [Kind.Pump, Kind.Tower]) ? 1 : 0) + (placed(city, [Kind.Outlet, Kind.Septic, Kind.Treatment]) ? 1 : 0)) / 2;
    case "park": return placed(city, [Kind.Park, Kind.Playground, Kind.Plaza, Kind.BigPark]) ? 1 : 0;
  }
}

/** Moves the guide on when a step is done (several at once if the player was quicker than the guide). */
export function guideCheck(city: City) {
  let step = guideStep(city);
  while (step && guideProgress(city, step) >= 1) {
    if (!city.chill) city.money += GUIDE_REWARD[step];
    city.onEvent(step === "park" ? "guide-done" : "guide-" + step);
    city.guide++;
    if (city.guide >= GUIDE_STEPS.length) city.guide = -1;
    step = guideStep(city);
  }
}

/** Where the guide suggests the first streets: a flat, dry stretch beside the highway, near the middle of the map. */
export function guidePlan(city: City): GuidePlan | null {
  const T = city.terrain, S = T.size, roads = city.roads;
  const p = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };
  const L = 150, side2 = 110;
  let best: GuidePlan | null = null, bestScore = -Infinity;
  const tried: { score: number; plan: GuidePlan }[] = [];
  for (const seg of roads.segs.values()) {
    if (!seg.fixed) continue;
    for (let s = 40; s < seg.len - 40; s += 22) {
      roads.pos(seg, s, p);
      for (const side of [1, -1]) {
        const nx = -p.dz * side, nz = p.dx * side;
        for (const along of [1, -1]) {
          const tx = p.dx * along, tz = p.dz * along;
          let score = 0;
          for (let u = 16; u <= L + 30; u += 16)
            for (let v = -50; v <= side2 + 30; v += 18) {
              const x = p.x + nx * u + tx * v, z = p.z + nz * u + tz * v;
              if (!T.inside(x, z, 14) || T.heightAt(x, z) < 1.6) { score -= 8; continue; }
              score -= T.slopeAt(x, z) * 12;
            }
          score -= Math.hypot(p.x - S / 2, p.z - S / 2) * 0.02;
          const hit = roads.nearestSeg(p.x, p.z, 3);
          if (!hit || hit.seg.id !== seg.id) continue;
          const plan: GuidePlan = {
            ax: hit.x, az: hit.z, bx: p.x + nx * L, bz: p.z + nz * L, cx: p.x + nx * L + tx * side2, cz: p.z + nz * L + tz * side2,
            anchor: { x: hit.x, z: hit.z, seg: seg.id, t: hit.t },
          };
          tried.push({ score, plan });
        }
      }
    }
  }
  // Only the best few are checked with the real road rules (that takes longer).
  tried.sort((a, b) => b.score - a.score);
  for (const { score, plan } of tried.slice(0, 24)) {
    if (score <= bestScore) continue;
    const first = city.planRoad(plan.anchor, { x: plan.bx, z: plan.bz }, null, Road.Street);
    const second = city.planRoad({ x: plan.bx, z: plan.bz }, { x: plan.cx, z: plan.cz }, null, Road.Street);
    if (!first.ok || !second.ok) continue;
    best = plan;
    bestScore = score;
    break;
  }
  return best;
}

/** A spot beside the player's streets for the first power plant, near the suggested one: on free land if there is
 * any, else on a zoned plot, and only if the street is full on a house (the turbine then takes its place). */
export function guidePowerSpot(city: City, plan: GuidePlan | null): Box | null {
  const segs = [...city.roads.segs.values()].filter((s) => !s.fixed);
  const p = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };
  let best: Box | null = null, bd = Infinity;
  const want = plan ? { x: plan.ax + (plan.bx - plan.ax) * 0.35, z: plan.az + (plan.bz - plan.az) * 0.35 } : null;
  for (const seg of segs) {
    for (let s = 4; s < seg.len; s += 8) {
      city.roads.pos(seg, s, p);
      for (const side of [1, -1]) {
        const x = p.x - p.dz * side * (LOT_D * 0.9), z = p.z + p.dx * side * (LOT_D * 0.9);
        const spot = city.placement(Kind.Wind, x, z);
        if (!spot.ok || !spot.box) continue;
        const d = (want ? Math.hypot(spot.box.x - want.x, spot.box.z - want.z) : s) + spot.clears.filter((l) => l.zone).length * 150 + spot.clears.filter((l) => l.kind).length * 3000;
        if (d < bd) { bd = d; best = spot.box; }
      }
    }
  }
  return best;
}

/** Where the guide suggests a side street: on from the far end of the player's first street. */
export function guideSideStreet(city: City, plan: GuidePlan | null): { ax: number; az: number; bx: number; bz: number } | null {
  const own = [...city.roads.segs.values()].filter((s) => !s.fixed);
  if (!own.length) return null;
  // The end of a street farthest from the highway.
  let ex = 0, ez = 0, far = -1;
  for (const seg of own) {
    for (const id of [seg.a, seg.b]) {
      const node = city.roads.nodes.get(id);
      if (!node || node.segs.length > 1) continue;
      const hit = city.roads.nearestSeg(node.x, node.z, 400, (s) => !s.fixed);
      const d = hit ? hit.d : 0;
      if (d > far) { far = d; ex = node.x; ez = node.z; }
    }
  }
  if (far < 0) return null;
  const dirs: [number, number][] = [];
  if (plan) { const l = Math.hypot(plan.cx - plan.bx, plan.cz - plan.bz) || 1; dirs.push([(plan.cx - plan.bx) / l, (plan.cz - plan.bz) / l]); dirs.push([-dirs[0][0], -dirs[0][1]]); }
  for (let a = 0; a < 8; a++) dirs.push([Math.cos(a * Math.PI / 4), Math.sin(a * Math.PI / 4)]);
  const start = city.roads.nearestNode(ex, ez, 2);
  if (!start) return null;
  for (const [dx, dz] of dirs) {
    const bx = ex + dx * 110, bz = ez + dz * 110;
    const plan2 = city.planRoad({ x: ex, z: ez, node: start.id }, { x: bx, z: bz }, null, Road.Street);
    if (plan2.ok) return { ax: ex, az: ez, bx, bz };
  }
  return null;
}
