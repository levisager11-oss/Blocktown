import { describe, expect, it } from "vitest";
import { City } from "../src/sim/city";
import { Kind, Road, Zone } from "../src/sim/defs";
import { GUIDE_STEPS, guidePlan, guidePowerSpot, guideSideStreet, guideStep } from "../src/sim/guide";
import { deserialize, serialize } from "../src/sim/save";
import { anchorAt, placeNear, run } from "./helpers";

const steps = (c: City) => guideStep(c);

describe("the guided first town", () => {
  it("finds a place for the first streets on many maps", () => {
    for (const seed of [101, 2024, 31337, 4711, 55555, 777777, 123456, 900001]) {
      const city = new City({ name: "T", seed, size: "medium", mode: "normal" });
      const plan = guidePlan(city);
      expect(plan, "seed " + seed).not.toBeNull();
    }
  });

  it("walks a new player through the steps, with a reward for each", () => {
    const city = new City({ name: "T", seed: 2024, size: "medium", mode: "normal" });
    city.guide = 0;
    const events: string[] = [];
    city.onEvent = (n) => events.push(n);
    const plan = guidePlan(city)!;
    const money0 = city.money;

    // 1. The first street, as the guide suggests it.
    const p1 = city.planRoad(plan.anchor, { x: plan.bx, z: plan.bz }, null, Road.Street);
    expect(p1.ok).toBe(true);
    city.buildRoad(p1);
    run(city, 0.02);
    expect(steps(city)).toBe("homes");

    // 2. Homes along it: they go up within seconds.
    let homes = 0;
    for (const lot of city.lots.lots.values()) if (!lot.custom && homes < 10) { city.setZone(lot, Zone.ResLow); homes++; }
    run(city, 0.02);
    expect(steps(city)).toBe("power");
    run(city, 0.25);
    expect([...city.lots.lots.values()].filter((l) => l.kind === Zone.ResLow && l.built >= 1).length).toBeGreaterThanOrEqual(3);

    // 3. Power, where the guide points.
    const spot = guidePowerSpot(city, plan)!;
    expect(spot).not.toBeNull();
    const at = city.placement(Kind.Wind, spot.x, spot.z);
    expect(at.ok).toBe(true);
    city.place(Kind.Wind, at);
    run(city, 0.02);
    expect(steps(city)).toBe("street");

    // 4. A side street.
    const side = guideSideStreet(city, plan)!;
    expect(side).not.toBeNull();
    const p2 = city.planRoad(anchorAt(city, side.ax, side.az), { x: side.bx, z: side.bz }, null, Road.Street);
    expect(p2.ok).toBe(true);
    city.buildRoad(p2);
    run(city, 0.02);
    expect(steps(city)).toBe("jobs");

    // 5. Shops and industry.
    let c = 0, i = 0;
    for (const lot of city.lots.lots.values()) {
      if (lot.custom || lot.zone) continue;
      if (c < 3) { city.setZone(lot, Zone.ComLow); c++; } else if (i < 3) { city.setZone(lot, Zone.Industry); i++; }
    }
    run(city, 0.02);
    expect(steps(city)).toBe("hamlet");

    // 6. The town grows to a hamlet by itself once there is room for it.
    for (const lot of city.lots.lots.values()) if (!lot.custom && !lot.zone) city.setZone(lot, Zone.ResLow);
    for (let d = 0; d < 6 && steps(city) === "hamlet"; d++) run(city, 1);
    expect(city.milestone).toBeGreaterThanOrEqual(1);
    expect(steps(city)).toBe("water");

    // 7. Water and sewage. 8. A park.
    expect(placeNear(city, Kind.Tower, plan.bx, plan.bz)).toBe(true);
    expect(placeNear(city, Kind.Septic, plan.cx, plan.cz)).toBe(true);
    run(city, 0.02);
    expect(steps(city)).toBe("park");
    expect(placeNear(city, Kind.Park, plan.bx, plan.bz)).toBe(true);
    run(city, 0.02);
    expect(city.guide).toBe(-1);
    for (const s of GUIDE_STEPS) expect(events).toContain(s === "park" ? "guide-done" : "guide-" + s);
    expect(events).toContain("level-1");
    // Every step paid something, on top of what the town earned and spent.
    expect(city.money).toBeGreaterThan(money0 - 60000);
  });

  it("keeps the step in the save, and old saves have no guide", () => {
    const city = new City({ name: "T", seed: 2024, size: "small", mode: "normal" });
    city.guide = 3;
    expect(deserialize(serialize(city)).guide).toBe(3);
    const old = JSON.parse(serialize(city));
    delete old.guide;
    expect(deserialize(JSON.stringify(old)).guide).toBe(-1);
  });
});
