// The plans of every building: which parts from the kit (models/) stand where. blueprint() is all the rest of the
// game needs; the drawing of the plans is spread over models/homes, shops, works, civic and landmarks.
import { Kind, Zone } from "../sim/defs";
import type { Part } from "./parts";
import { Out, Rand, mulberry32 } from "./models/kit";
import { resHigh, resLow } from "./models/homes";
import { comHigh, comLow, office } from "./models/shops";
import { coal, farm, forestry, incinerator, industry, landfill, nuclear, oil, ore, outlet, pump, recycling, septic, solar, treatment, waterTower, wind } from "./models/works";
import { bigPark, busDepot, clinic, fire, highSchool, hospital, metro, park, playground, plaza, police, school, tramDepot, university } from "./models/civic";
import { airport, arena, cathedral, cityHall, ferris, harbour, monument, opera, plane, rocket, skyTower, space, stadium, tvTower, wheelParts } from "./models/landmarks";

export { plane, rocket, wheelParts, mulberry32 };

// ---------------------------------------------------------------- the plan for each kind
function build(kind: number, level: number, r: Rand): Out | null {
  const l = Math.min(3, Math.max(1, Math.round(level) || 1));
  switch (kind) {
    case Zone.ResLow: return resLow(l, r);
    case Zone.ResHigh: return resHigh(l, r);
    case Zone.ComLow: return comLow(l, r);
    case Zone.ComHigh: return comHigh(l, r);
    case Zone.Industry: return industry(l, r);
    case Zone.Office: return office(l, r);
    case Zone.Farm: return farm(r);
    case Zone.Forestry: return forestry(r);
    case Zone.Ore: return ore(r);
    case Zone.Oil: return oil(r);
    case Kind.Wind: return wind();
    case Kind.Coal: return coal(r);
    case Kind.Solar: return solar(r);
    case Kind.Nuclear: return nuclear(r);
    case Kind.Pump: return pump();
    case Kind.Tower: return waterTower();
    case Kind.Outlet: return outlet();
    case Kind.Septic: return septic();
    case Kind.Treatment: return treatment();
    case Kind.Landfill: return landfill(r);
    case Kind.Incinerator: return incinerator();
    case Kind.Recycling: return recycling(r);
    case Kind.Police: return police(1, r);
    case Kind.PoliceHQ: return police(2, r);
    case Kind.Fire: return fire(1, r);
    case Kind.FireHQ: return fire(2, r);
    case Kind.Clinic: return clinic(r);
    case Kind.Hospital: return hospital(r);
    case Kind.School: return school(r);
    case Kind.HighSchool: return highSchool(r);
    case Kind.University: return university(r);
    case Kind.Park: return park(r);
    case Kind.Playground: return playground(r);
    case Kind.Plaza: return plaza(r);
    case Kind.BigPark: return bigPark(r);
    case Kind.Stadium: return stadium(r);
    case Kind.BusDepot: return busDepot(r);
    case Kind.Metro: return metro(r);
    case Kind.Monument: return monument(r);
    case Kind.Arena: return arena(r);
    case Kind.Harbour: return harbour(r);
    case Kind.SkyTower: return skyTower(r);
    case Kind.Airport: return airport(r);
    case Kind.TramDepot: return tramDepot(r);
    case Kind.CityHall: return cityHall(r);
    case Kind.Ferris: return ferris(r);
    case Kind.TvTower: return tvTower(r);
    case Kind.Cathedral: return cathedral(r);
    case Kind.Opera: return opera(r);
    case Kind.Space: return space(r);
    default: return null;
  }
}

// ---------------------------------------------------------------- finishing touches
/** Swap left and right. */
function mirror(parts: Part[]): void {
  for (const p of parts) {
    p.x = -p.x;
    if (p.ry) p.ry = -p.ry;
    if (p.rz) p.rz = -p.rz;
  }
}

/** How far a part reaches sideways (x) and in depth (z) from the middle of the plot, turns included. */
function reach(p: Part): { x: number; z: number } {
  const ry = p.ry ?? 0, rx = p.rx ?? 0, rz = p.rz ?? 0;
  let mx = 0, mz = 0;
  for (const cx of [-0.5, 0.5]) for (const cy of [0, 1]) for (const cz of [-0.5, 0.5]) {
    let x = cx * p.sx, y = cy * p.sy, z = cz * p.sz;
    let t = x * Math.cos(ry) + z * Math.sin(ry);
    z = -x * Math.sin(ry) + z * Math.cos(ry); x = t;
    t = y * Math.cos(rx) - z * Math.sin(rx);
    z = y * Math.sin(rx) + z * Math.cos(rx); y = t;
    t = x * Math.cos(rz) - y * Math.sin(rz);
    x = t;
    mx = Math.max(mx, Math.abs(p.x + x));
    mz = Math.max(mz, Math.abs(p.z + z));
  }
  return { x: mx, z: mz };
}

/** If the plot is smaller than the plan expects, shrink the plan sideways so nothing pokes out. */
function fit(parts: Part[], w: number, d: number): void {
  let f = 1;
  for (const p of parts) {
    // Leaves, people and other small things may hang over the edge a little.
    if (p.lod || p.shape === "leaf" || p.shape === "fir" || p.shape === "flag") continue;
    const e = reach(p);
    if (e.x > 1e-6) f = Math.min(f, Math.max(0.2, (w / 2 - 0.1)) / e.x);
    if (e.z > 1e-6) f = Math.min(f, Math.max(0.2, (d / 2 - 0.1)) / e.z);
  }
  if (f >= 1) return;
  for (const p of parts) {
    p.x *= f; p.z *= f; p.sx *= f; p.sz *= f;
  }
}

/** The parts of a building. Same arguments, same result (the variant gives the randomness). */
export function blueprint(kind: number, level: number, variant: number, w: number, d: number): Part[] {
  const r = mulberry32(((variant & 255) + 1) * 2654435761 + kind * 40503);
  const flip = r() < 0.5;
  const parts = build(kind, level, r);
  if (!parts) {
    return [{ shape: "box", x: 0, y: 0, z: 0, sx: Math.max(1, Math.min(6, w - 1.2)), sy: 4, sz: Math.max(1, Math.min(6, d - 1.2)), color: 0x9aa0a6 }];
  }
  if (flip) mirror(parts);
  fit(parts, w, d);
  return parts;
}
