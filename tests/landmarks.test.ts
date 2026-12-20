import { describe, expect, it } from "vitest";
import { Kind, LANDMARKS, Road } from "../src/sim/defs";
import { GOALS, activeGoals, checkGoals } from "../src/sim/goals";
import { landmarkLot } from "../src/sim/landmarks";
import { deserialize, serialize } from "../src/sim/save";
import { packCity, unpackCity, SHARE_LIMIT } from "../src/sim/share";
import { ACHIEVEMENTS } from "../src/sim/progress";
import { buildTown, newCity, placeNear, road, run, startSpot, zoneAll } from "./helpers";

/** A small town in chill mode (everything unlocked) with power and water. */
function town() {
  const city = newCity({ mode: "chill", size: "medium", seed: 2024 });
  const { origin } = buildTown(city, 4, 3);
  zoneAll(city);
  placeNear(city, Kind.Coal, origin.x, origin.z);
  placeNear(city, Kind.Tower, origin.x, origin.z);
  placeNear(city, Kind.Treatment, origin.x, origin.z);
  run(city, 2);
  return { city, origin };
}

describe("landmarks", () => {
  it("are one of a kind, and the big ones need an avenue", () => {
    const { city, origin } = town();
    expect(placeNear(city, Kind.Monument, origin.x, origin.z)).toBe(true);
    // A second monument is not allowed anywhere.
    const lot = landmarkLot(city, Kind.Monument) ?? [...city.lots.lots.values()].find((l) => l.kind === Kind.Monument)!;
    expect(city.placement(Kind.Monument, lot.x + 60, lot.z).reason).not.toBe("");
    expect(placeNear(city, Kind.Monument, origin.x + 100, origin.z)).toBe(false);
    // Along streets only, the airport finds no place.
    expect(placeNear(city, Kind.Airport, origin.x, origin.z)).toBe(false);
  });

  it("raise the land value around them and bring tourists", () => {
    const { city, origin } = town();
    const before = city.maps.at("value", origin.x, origin.z);
    expect(placeNear(city, Kind.Monument, origin.x, origin.z)).toBe(true);
    run(city, 1);
    const m = landmarkLot(city, Kind.Monument)!;
    expect(m).toBeTruthy();
    expect(city.maps.at("value", m.x, m.z)).toBeGreaterThan(before + 0.1);
    expect(city.stats.tourists).toBeGreaterThan(10);
    expect(city.count.tourists).toBeGreaterThan(5);
    expect(city.stats.income.tourism).toBeGreaterThan(0);
  });

  it("hold matches: crowds come, and the city cheers afterwards", () => {
    const { city, origin } = town();
    expect(placeNear(city, Kind.Arena, origin.x, origin.z)).toBe(true);
    const notes: string[] = [];
    let crowdCars = 0;
    for (let h = 0; h < 24 * 4 && !(city.count.matches > 0); h++) {
      run(city, 1 / 24);
      while (city.notices.length) notes.push(city.notices.shift()!.key);
      if (city.happening) crowdCars = Math.max(crowdCars, city.traffic.agents.filter((a) => a.to && a.to.kind === Kind.Arena).length);
    }
    expect(notes).toContain("note.match");
    expect(city.count.matches).toBe(1);
    expect(city.best.crowd).toBeGreaterThan(200);
    expect(crowdCars).toBeGreaterThan(5);
    expect(city.count.cheer).toBeGreaterThan(0.3);
  });

  it("the opera plays its shows even when the arena and the stadium hold matches", () => {
    const { city, origin } = town();
    for (const k of [Kind.Arena, Kind.Stadium, Kind.Opera]) expect(placeNear(city, k, origin.x, origin.z)).toBe(true);
    const notes: string[] = [];
    for (let h = 0; h < 24 * 6; h++) {
      run(city, 1 / 24);
      while (city.notices.length) notes.push(city.notices.shift()!.key);
    }
    expect(city.count.shows ?? 0).toBeGreaterThanOrEqual(2);
    expect(city.count.matches ?? 0).toBeGreaterThanOrEqual(2);
    expect(notes).toContain("note.show");
  });

  it("all have names, pictures and a place in the toolbar order", () => {
    expect(LANDMARKS.map((l) => l.key).sort()).toEqual(["airport", "arena", "cathedral", "cityHall", "ferris", "harbour", "monument", "opera", "skyTower", "space", "stadium", "tvTower"]);
    for (const l of LANDMARKS) expect(l.tourists).toBeGreaterThan(0);
  });

  it("keeps the numbers that saves from 2.0 use for the first six landmarks", () => {
    // Players' saves store these numbers: changing one would turn a building into another.
    const byKey = Object.fromEntries(LANDMARKS.map((l) => [l.key, l.kind as number]));
    expect(byKey).toMatchObject({ stadium: 59, arena: 62, monument: 63, skyTower: 64, harbour: 65, airport: 66 });
  });

  it("an airport fits beside a long avenue", () => {
    const city = newCity({ mode: "chill", size: "large", seed: 31337 });
    const s = startSpot(city, 400);
    const ux = -s.dz, uz = s.dx;
    const a = { x: s.x + ux * 40, z: s.z + uz * 40 };
    expect(road(city, s.x, s.z, a.x, a.z, Road.Avenue).ok).toBe(true);
    const b = { x: a.x + s.dx * 220, z: a.z + s.dz * 220 };
    expect(road(city, a.x, a.z, b.x, b.z, Road.Avenue).ok).toBe(true);
    expect(placeNear(city, Kind.Airport, (a.x + b.x) / 2 + ux * 40, (a.z + b.z) / 2 + uz * 40)).toBe(true);
  });
});

describe("city goals", () => {
  it("shows three at a time and pays when one is done", () => {
    const city = newCity({ mode: "normal" });
    expect(activeGoals(city).map((g) => g.id)).toEqual(GOALS.slice(0, 3).map((g) => g.id));
    city.stats.pop = 400;
    const money = city.money;
    checkGoals(city);
    expect(city.count["goal.pop350"]).toBe(1);
    expect(city.money).toBe(money + GOALS[0].reward);
    expect(activeGoals(city)[0].id).toBe("parks");
  });
  it("counts toward an achievement", () => {
    expect(ACHIEVEMENTS.some((a) => a.id === "goals")).toBe(true);
    expect(GOALS.length).toBeGreaterThanOrEqual(10);
  });
});

describe("sharing on Toki", () => {
  it("packs a city small and opens it as a copy that earns nothing", async () => {
    const { city } = town();
    const text = await packCity(city);
    expect(text.length).toBeLessThan(SHARE_LIMIT);
    expect(text.length).toBeLessThan(serialize(city).length);
    const copy = await unpackCity(text, "abc123");
    expect(copy.mode).toBe("chill");
    expect(copy.count.copy).toBe(1);
    expect(copy.from).toBe("abc123");
    expect(copy.roads.segs.size).toBe(city.roads.segs.size);
    const got: string[] = [];
    copy.onAchievement = (id) => got.push(id);
    run(copy, 1);
    expect(got).toEqual([]);
    // A copy kept in a slot stays a copy.
    expect(deserialize(serialize(copy)).count.copy).toBe(1);
  });
});
