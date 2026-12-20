// City goals: things to aim for after the first town, from easy to hard. Three are shown at a time; each pays a
// reward when it is done (not in chill mode). Done goals are kept in city.count as "goal.<id>".
import { Kind, PLACE_BY_KIND } from "./defs";
import type { City } from "./city";
import { hasKind, landmarkLot } from "./landmarks";

export interface Goal {
  id: string;
  /** What is needed, and how much of it the city has. */
  need: number;
  have: (c: City) => number;
  reward: number;
  /** A building it asks for, so the list can say when it unlocks. */
  kind?: Kind;
}

const pop = (c: City) => c.stats.pop;
const built = (kind: Kind) => (c: City) => (landmarkLot(c, kind) ? 1 : 0);
const parks = (c: City) => [Kind.Park, Kind.Playground, Kind.Plaza, Kind.BigPark].reduce((s, k) => s + (c.count["placed" + k] ?? 0), 0);

/** In order: the first three not yet done are the ones shown. The texts are "goal.<id>" with {n} for `need`. */
export const GOALS: Goal[] = [
  { id: "pop350", need: 350, have: pop, reward: 2500 },
  { id: "parks", need: 4, have: parks, reward: 2500 },
  { id: "monument", need: 1, have: built(Kind.Monument), reward: 5000, kind: Kind.Monument },
  { id: "bus", need: 1, have: (c) => c.count.busLines ?? 0, reward: 4000 },
  { id: "pop3200", need: 3200, have: pop, reward: 8000 },
  { id: "arena", need: 1, have: built(Kind.Arena), reward: 10000, kind: Kind.Arena },
  { id: "match", need: 1, have: (c) => c.count.matches ?? 0, reward: 6000 },
  { id: "tourists", need: 1000, have: (c) => c.count.tourists ?? 0, reward: 8000 },
  { id: "harbour", need: 1, have: built(Kind.Harbour), reward: 14000, kind: Kind.Harbour },
  { id: "pop10k", need: 10000, have: pop, reward: 15000 },
  { id: "stadium", need: 1, have: built(Kind.Stadium), reward: 16000, kind: Kind.Stadium },
  { id: "crowd", need: 10000, have: (c) => c.best.crowd ?? 0, reward: 15000 },
  { id: "tower", need: 1, have: built(Kind.SkyTower), reward: 25000, kind: Kind.SkyTower },
  { id: "airport", need: 1, have: built(Kind.Airport), reward: 35000, kind: Kind.Airport },
  { id: "touristDay", need: 1500, have: (c) => c.best.touristsDay ?? 0, reward: 30000 },
  { id: "landmarks", need: 6, have: (c) => c.count.landmarks ?? 0, reward: 50000 },
  { id: "pop50k", need: 50000, have: pop, reward: 60000 },
];

export const goalDone = (city: City, g: Goal) => (city.count["goal." + g.id] ?? 0) > 0;
export const goalProgress = (city: City, g: Goal) => Math.max(0, Math.min(1, g.have(city) / g.need));

/** The goals shown now: the first three not done. */
export function activeGoals(city: City, n = 3): Goal[] {
  return GOALS.filter((g) => !goalDone(city, g)).slice(0, n);
}

/** Once a game hour: marks goals as done and pays their rewards. */
export function checkGoals(city: City) {
  for (const g of GOALS) {
    if (goalDone(city, g) || g.have(city) < g.need) continue;
    city.count["goal." + g.id] = 1;
    city.bump("goals");
    if (!city.chill) city.money += g.reward;
    city.emit(city.chill ? "note.goalChill" : "note.goal", "good", { name: "@goal." + g.id, n: g.need, reward: g.reward });
  }
}

/** Can the building a goal asks for be built yet (and is it not there already)? */
export function goalLocked(city: City, g: Goal): number {
  if (g.kind === undefined) return -1;
  const def = PLACE_BY_KIND.get(g.kind);
  return def && !city.unlocked(def.unlock) && !hasKind(city, g.kind) ? def.unlock : -1;
}
