// Where a vehicle is drawn. In the simulation a car waits at the very middle of a crossing and turns on the spot.
// For the picture every car hangs back a little, so that it stands behind the line, and steers round corners in an arc.
// Nothing here changes how traffic flows.
import { ROADS } from "../sim/defs";
import type { City } from "../sim/city";
import type { RSeg } from "../sim/roads";
import { type Agent, Veh, laneOffset } from "../sim/traffic";

export interface Pose { x: number; y: number; z: number; ang: number; pitch: number }
/** How the ends of a road meet its crossings: metres to the edge, and whether there is a zebra crossing. */
export interface Ends { cut: Map<number, [number, number]>; zebra: Map<number, [boolean, boolean]> }
interface Leg { seg: RSeg; dir: number; lane: number }
interface State { legs: Leg[]; s: number; lag: number }
interface Spot { x: number; y: number; z: number; dx: number; dz: number }

const P: Spot = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };
const spot = (): Spot => ({ x: 0, y: 0, z: 0, dx: 0, dz: 0 });
const A = spot(), B = spot(), C = spot();

export class Drive {
  private cars = new WeakMap<Agent, State>();
  constructor(private ends: () => Ends) {}

  /** The place on a lane, `s` metres along in the direction of travel. */
  private lane(city: City, leg: Leg, s: number, out: Spot): Spot {
    const { seg, dir } = leg;
    city.roads.pos(seg, dir ? seg.len - s : s, P);
    const dx = dir ? -P.dx : P.dx, dz = dir ? -P.dz : P.dz, off = laneOffset(seg.type, leg.lane);
    out.x = P.x - dz * off; out.z = P.z + dx * off; out.y = P.y; out.dx = dx; out.dz = dz;
    return out;
  }
  /** Metres from the end of a road (0: where the car comes in, 1: where it leaves) to the edge of the crossing there. */
  private edge(leg: Leg, end: 0 | 1): number { return this.ends().cut.get(leg.seg.id)?.[leg.dir ? 1 - end : end] ?? 0; }

  /** How far before the middle of the next crossing the car should wait. */
  private hold(city: City, a: Agent, size: number): number {
    for (let i = a.i; i < Math.min(a.segs.length, a.i + 4); i++) {
      if (i === a.segs.length - 1) return 0;
      const seg = a.segs[i]!, dir = a.dirs[i]!, node = city.roads.nodes.get(dir ? seg.a : seg.b);
      if (!node || node.segs.length < 3) continue;
      const end = dir ? 0 : 1, E = this.ends();
      return Math.min(seg.len * 0.7, (E.cut.get(seg.id)?.[end] ?? 0) + (E.zebra.get(seg.id)?.[end] ? 3.9 : 0) + Math.min(size, 9) / 2);
    }
    return 0;
  }

  pose(city: City, a: Agent, size: number, out: Pose): Pose {
    const seg = a.segs[a.i]!, dir = a.dirs[a.i]!, want = this.hold(city, a, size);
    let st = this.cars.get(a), last = st?.legs[st.legs.length - 1];
    if (st && last && (last.seg !== seg || last.dir !== dir)) {
      // On to the next road, or somewhere else altogether (a bus with a new way from its stop).
      const end = last.dir ? last.seg.a : last.seg.b, start = dir ? seg.b : seg.a;
      if (end !== start) st = undefined;
      else {
        const went = last.seg.len - st.s + a.s;
        st.legs.push({ seg, dir, lane: a.lane });
        if (st.legs.length > 4) st.legs.shift();
        this.follow(st, want, went);
        st.s = a.s;
      }
    } else if (st) {
      if (a.s < st.s - 6) st = undefined;
      else { last!.lane = a.lane; this.follow(st, want, a.s - st.s); st.s = a.s; }
    }
    if (!st) {
      // Seen for the first time: just setting off, or already on the way (a city that was loaded).
      const legs: Leg[] = [];
      for (let i = Math.max(0, a.i - 2); i <= a.i; i++) legs.push({ seg: a.segs[i]!, dir: a.dirs[i]!, lane: i === a.i ? a.lane : Math.min(a.lane, a.kind === Veh.Tram ? 9 : ROADS[a.segs[i]!.type]!.lanes - 1) });
      st = { legs, s: a.s, lag: a.i > 0 || a.time > 3 ? Math.min(want, a.i > 0 ? 99 : a.s) : 0 };
      this.cars.set(a, st);
    }

    // Back along the way by the distance the picture hangs behind.
    let i = st.legs.length - 1, s = a.s - st.lag;
    while (s < 0 && i > 0) { i--; s += st.legs[i]!.seg.len; }
    s = Math.max(0, s);
    const leg = st.legs[i]!, before = st.legs[i - 1];
    let after = st.legs[i + 1];
    if (!after && a.i + 1 < a.segs.length) { const n = a.segs[a.i + 1]!; after = { seg: n, dir: a.dirs[a.i + 1]!, lane: a.kind === Veh.Tram ? a.lane : Math.min(a.lane, ROADS[n.type]!.lanes - 1) }; }
    const r0 = before ? this.edge(leg, 0) : 0, r1 = after ? this.edge(leg, 1) : 0;
    if (after && s > leg.seg.len - r1 && r1 > 0.5) { const r2 = this.edge(after, 0); return this.arc(city, leg, r1, after, r2, (s - leg.seg.len + r1) / (r1 + r2), out); }
    if (before && s < r0) { const rb = this.edge(before, 1); return this.arc(city, before, rb, leg, r0, (rb + s) / (rb + r0), out); }
    // On the open road: the direction from a little behind to a little ahead, so bends are round too.
    const h = Math.min(2.2, size * 0.32);
    this.lane(city, leg, s, C); this.lane(city, leg, Math.max(0, s - h), A); this.lane(city, leg, Math.min(leg.seg.len, s + h), B);
    out.x = C.x; out.y = C.y; out.z = C.z;
    const dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz);
    out.ang = l > 0.2 ? Math.atan2(dx, dz) : Math.atan2(C.dx, C.dz);
    out.pitch = l > 0.2 ? Math.atan2(B.y - A.y, l) : 0;
    return out;
  }

  /** The gap to the simulated place grows and shrinks only while the car moves, so it never rolls backwards. */
  private follow(st: State, want: number, went: number) {
    const w = Math.max(0, went), d = want - st.lag;
    st.lag += Math.max(-0.6 * w, Math.min(0.7 * w, d));
  }

  /** Through a crossing, from the edge of one road to the edge of the next, `t` from 0 to 1. */
  private arc(city: City, from: Leg, r1: number, to: Leg, r2: number, t: number, out: Pose): Pose {
    this.lane(city, from, from.seg.len - r1, A); this.lane(city, to, r2, B);
    t = Math.max(0, Math.min(1, t));
    const gap = Math.hypot(B.x - A.x, B.z - A.z), m = Math.max(4, gap * (1 + 0.17 * (1 - (A.dx * B.dx + A.dz * B.dz))));
    const t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * m, c = 3 * t2 - 2 * t3, d = (t3 - t2) * m;
    out.x = A.x * a + A.dx * b + B.x * c + B.dx * d; out.z = A.z * a + A.dz * b + B.z * c + B.dz * d; out.y = A.y + (B.y - A.y) * t;
    const e = 6 * (t2 - t), f = (3 * t2 - 4 * t + 1) * m, g = (3 * t2 - 2 * t) * m;
    const dx = (A.x - B.x) * e + A.dx * f + B.dx * g, dz = (A.z - B.z) * e + A.dz * f + B.dz * g;
    out.ang = Math.atan2(dx, dz); out.pitch = Math.atan2(B.y - A.y, Math.max(1, r1 + r2));
    return out;
  }
}
