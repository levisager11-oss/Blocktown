// Landmarks: one of each per city. They draw tourists, and the stadium and the arena hold matches and shows
// that bring crowds (and traffic) for a few hours, ticket money, and a happier city for a day after.
import { DAY_SECONDS, Kind, PLACE_BY_KIND, PlaceDef } from "./defs";
import type { City } from "./city";
import type { Lot } from "./lots";
import { clamp01 } from "./util";

/** A match or a show going on right now. */
export interface Happening { lot: number; kind: Kind; start: number; end: number; crowd: number }

/** Is there a building of this kind in the city (also one still being built)? */
export function hasKind(city: City, kind: Kind): boolean {
  for (const lot of city.lots.lots.values()) if (lot.kind === kind) return true;
  return false;
}

/** The landmark of a kind that stands, if there is one (from the list worked out once a game hour). */
export function landmarkLot(city: City, kind: Kind): Lot | null {
  for (const lot of city.landmarks) if (lot.kind === kind && city.lots.lots.get(lot.id) === lot) return lot;
  return null;
}

/** Finds the landmarks that stand (called once a game hour, and after loading). */
export function findLandmarks(city: City) {
  city.landmarks.length = 0;
  for (const lot of city.lots.lots.values()) {
    if (lot.kind < Kind.Wind || lot.built < 1) continue;
    if (PLACE_BY_KIND.get(lot.kind)?.landmark) city.landmarks.push(lot);
  }
  city.count.landmarks = new Set(city.landmarks.map((l) => l.kind)).size;
}

/** How many tourists a landmark brings a day, given how the city is doing. */
export function touristsOf(city: City, def: PlaceDef, lot: Lot): number {
  const works = city.serviceStrength(lot);
  if (works <= 0 || !def.tourists) return 0;
  return def.tourists * works * cityAppeal(city);
}

/** How much visitors like the city: happy people, flowing traffic, and a way in by plane or boat. */
export function cityAppeal(city: City): number {
  const st = city.stats;
  let f = (0.45 + 0.55 * st.happy) * (0.55 + 0.45 * st.flow);
  if (landmarkLot(city, Kind.Airport)) f *= 1.6;
  if (landmarkLot(city, Kind.Harbour)) f *= 1.15;
  return f;
}

/** Once a game hour: tourists, and the start and end of matches and shows. */
export function landmarkHour(city: City) {
  const st = city.stats, count = city.count;
  findLandmarks(city);
  let tourists = 0;
  for (const lot of city.landmarks) tourists += touristsOf(city, PLACE_BY_KIND.get(lot.kind)!, lot);
  st.tourists = tourists;
  // Tourists are counted as they come, over the day.
  const now = tourists / 24;
  count.tourists = (count.tourists ?? 0) + now;
  count.touristsToday = (count.touristsToday ?? 0) + now;
  // After a big match the whole city is in a good mood for about a day.
  if (count.cheer) count.cheer = count.cheer < 0.02 ? 0 : count.cheer * 0.93;

  const ev = city.happening;
  const hour = city.hours;
  if (ev) {
    const lot = city.lots.lots.get(ev.lot);
    if (lot && lot.kind === ev.kind && hour < ev.end) return;
    city.happening = null;
    if (lot && lot.kind === ev.kind) finish(city, ev, lot);
    // Over: another venue may start in the same hour (the opera at 19:00 after a stadium match).
  }
  // A new match or show starts at its hour on its days.
  const day = city.day, h = Math.floor(city.hour);
  for (const lot of city.landmarks) {
    const def = PLACE_BY_KIND.get(lot.kind)!;
    const v = def.venue;
    if (!v || h !== v.start || !venueDay(day, v) || city.serviceStrength(lot) <= 0) continue;
    // Who comes: many of the city's own people, and fans from out of town.
    const fans = Math.round(Math.min(v.crowd, st.pop * 0.42 + tourists * 2) * (0.75 + 0.25 * st.happy));
    if (fans < 200) continue;
    city.happening = { lot: lot.id, kind: lot.kind, start: hour, end: hour + v.hours, crowd: fans };
    city.emit(def.kind === Kind.Opera ? "note.show" : "note.match", "good", { name: "@lm.at." + def.key, n: fans }, { x: lot.x, z: lot.z });
    break;
  }
}

/** Does this venue play on this day? The opera plays on the days between the arena's matches. */
export function venueDay(day: number, v: { every: number; shift?: number }): boolean {
  return (day + 1 + (v.shift ?? 0)) % v.every === 0;
}

/** A match or show is over: tickets are paid and people are happy. */
function finish(city: City, ev: Happening, lot: Lot) {
  const def = PLACE_BY_KIND.get(ev.kind);
  if (!def?.venue) return;
  const money = Math.round(ev.crowd * def.venue.ticket * city.modeRules().income);
  if (!city.chill) city.money += money;
  if (def.kind !== Kind.Opera) city.bump("matches");
  city.best.crowd = Math.max(city.best.crowd ?? 0, ev.crowd);
  city.count.cheer = clamp01(Math.max(city.count.cheer ?? 0, 0.4 + ev.crowd / 25000));
  const show = def.kind === Kind.Opera;
  if (show) city.bump("shows");
  city.emit(show ? (city.chill ? "note.showOverChill" : "note.showOver") : city.chill ? "note.matchOverChill" : "note.matchOver", "good", { name: "@lm.at." + def.key, n: ev.crowd, money }, { x: lot.x, z: lot.z });
}

/** Once a day: the tourists of the day go into the records. */
export function landmarkDay(city: City) {
  const today = Math.round(city.count.touristsToday ?? 0);
  city.count.touristsToday = 0;
  city.best.touristsDay = Math.max(city.best.touristsDay ?? 0, today);
  if (city.ranked && today > 0) city.onScore("tourists", today);
}

/** Cars a second that come to a match (positive) or leave it (negative), for the traffic. */
export function crowdTraffic(city: City): { lot: Lot; rate: number } | null {
  const ev = city.happening;
  if (!ev) return null;
  const lot = city.lots.lots.get(ev.lot);
  if (!lot) return null;
  const length = ev.end - ev.start, t = (city.hours - ev.start) / length;
  // People arrive over the first half, stay for the match and leave in the last part.
  const cars = ev.crowd * 0.22, hourSec = DAY_SECONDS / 24;
  if (t < 0.5) return { lot, rate: cars / (length * 0.5 * hourSec) };
  if (t > 0.75) return { lot, rate: -cars / (length * 0.25 * hourSec) };
  return null;
}
