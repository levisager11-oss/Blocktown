// The show town behind the start menu: laid out by hand (well, in code) and grown for a while. Only used while
// developing (dev.html?show=1): the finished town is kept in public/showtown.txt as a packed city.
import { City } from "./sim/city";
import { Kind, Road, Zone } from "./sim/defs";
import { placeNear, road, run, seedRandom } from "../tests/helpers";

interface P { x: number; z: number }
const C: P = { x: 540, z: 672 };
const at = (r: number, a: number): P => ({ x: C.x + Math.cos(a) * r, z: C.z + Math.sin(a) * r });

export function showTown(days = 24): { city: City; failed: string[] } {
  const back = seedRandom(77);
  const city = new City({ name: "Lindenau", seed: 21, size: "small", mode: "chill" });
  city.milestone = 11;
  city.reached = city.reached.map(() => -999);
  const failed: string[] = [];
  const go = (a: P, b: P, type = Road.Street, c: P | null = null) => {
    const r = road(city, a.x, a.z, b.x, b.z, type, c);
    if (!r.ok) failed.push(`${Math.round(a.x)},${Math.round(a.z)}>${Math.round(b.x)},${Math.round(b.z)}:${r.reason}`);
  };
  /** A road through points, bent smoothly at each. */
  const line = (pts: P[], type = Road.Street) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], p = pts[i - 1] ?? a, n = pts[i + 2] ?? b;
      // The control point lies where the directions at both ends meet, roughly.
      const k = 0.13, c = { x: (a.x + b.x) / 2 + (a.x - p.x - (n.x - b.x)) * k, z: (a.z + b.z) / 2 + (a.z - p.z - (n.z - b.z)) * k };
      go(a, b, type, Math.hypot(c.x - (a.x + b.x) / 2, c.z - (a.z + b.z) / 2) > 2 ? c : null);
    }
  };
  const ring = (r: number, n: number, type: Road, from = 0) => {
    for (let i = 0; i < n; i++) {
      const a = from + (i / n) * Math.PI * 2, b = from + ((i + 1) / n) * Math.PI * 2, m = (a + b) / 2;
      go(at(r, a), at(r, b), type, at(r / Math.cos((b - a) / 2), m));
    }
  };
  // The old town: two rings round the cathedral, with lanes between them.
  ring(66, 8, Road.Avenue);
  ring(136, 8, Road.TramAvenue);
  for (let i = 0; i < 8; i++) go(at(66, (i * Math.PI) / 4), at(136, (i * Math.PI) / 4), i % 2 ? Road.Street : i === 6 ? Road.Avenue : Road.Street);
  go(at(66, Math.PI / 2), at(66, -Math.PI / 2), Road.Avenue);
  // Back lanes in the outer blocks.
  for (let i = 1; i < 8; i += 2) go(at(66, ((i + 0.5) * Math.PI) / 4), at(136, ((i + 0.5) * Math.PI) / 4));
  // The avenue in from the highway.
  line([{ x: 506.88, z: 418.4 }, { x: 540, z: 478 }, at(136, -Math.PI / 2)], Road.Avenue);
  // The riverside, and streets down to it.
  const quay: P[] = [{ x: 540, z: 478 }, { x: 640, z: 478 }, { x: 716, z: 540 }, { x: 756, z: 612 }, { x: 764, z: 690 }, { x: 738, z: 770 }, { x: 676, z: 832 }, { x: 596, z: 866 }];
  line(quay, Road.Avenue);
  go(at(136, 0), quay[4], Road.Avenue);
  go(at(136, -Math.PI / 4), quay[2]);
  go(at(136, Math.PI / 4), quay[6]);
  go(at(136, Math.PI / 2), quay[7]);
  go({ x: 700, z: 676 }, { x: 676, z: 832 }, Road.Street, { x: 706, z: 756 });
  go({ x: 706, z: 676 }, { x: 640, z: 478 }, Road.Street, { x: 690, z: 560 });
  // Two bridges to the new quarter with its towers.
  for (const way of [[quay[4], { x: 796, z: 686 }, { x: 856, z: 680 }, { x: 896, z: 676 }], [quay[2], { x: 736, z: 540 }, { x: 826, z: 516 }, { x: 884, z: 520.5 }]] as P[][]) for (let i = 0; i < 3; i++) go(way[i], way[i + 1], Road.Avenue);
  for (let j = 0; j < 5; j++) {
    const z = 470 + j * 50.5;
    if (j < 4) for (const x of [884, 966]) go({ x: x + j * 4, z }, { x: x + (j + 1) * 4, z: z + 50.5 }, x === 884 ? Road.Avenue : Road.Street);
    go({ x: 884 + j * 4, z }, { x: 966 + j * 4, z });
  }
  // The garden suburb in the west, with winding lanes.
  const west = at(136, Math.PI);
  line([west, { x: 330, z: 690 }, { x: 250, z: 660 }, { x: 170, z: 676 }]);
  line([at(136, Math.PI * 1.25), { x: 380, z: 540 }, { x: 300, z: 548 }, { x: 236, z: 590 }, { x: 250, z: 660 }]);
  line([at(136, Math.PI * 0.75), { x: 380, z: 806 }, { x: 300, z: 796 }, { x: 236, z: 744 }, { x: 250, z: 660 }]);
  line([{ x: 300, z: 548 }, { x: 316, z: 618 }, { x: 330, z: 690 }, { x: 318, z: 744 }, { x: 300, z: 796 }]);
  line([{ x: 380, z: 806 }, { x: 440, z: 862 }, { x: 520, z: 872 }, { x: 596, z: 866 }]);
  line([{ x: 236, z: 590 }, { x: 160, z: 560 }]);
  line([{ x: 324, z: 650 }, { x: 370, z: 620 }, { x: 380, z: 540 }]);
  line([{ x: 330, z: 690 }, { x: 376, z: 736 }, { x: 380, z: 806 }]);
  line([{ x: 170, z: 676 }, { x: 160, z: 620 }, { x: 160, z: 560 }]);
  line([{ x: 170, z: 676 }, { x: 180, z: 730 }, { x: 236, z: 744 }]);
  // Works and stores by the highway.
  line([{ x: 380, z: 540 }, { x: 400, z: 490 }, { x: 540, z: 478 }]);
  // Big things first, then everything that serves the town.
  const put = (k: Kind, x: number, z: number) => { if (!placeNear(city, k, x, z)) failed.push("kind " + k); };
  put(Kind.Cathedral, C.x + 26, C.z);
  put(Kind.CityHall, C.x - 26, C.z);
  put(Kind.Ferris, 720, 600);
  put(Kind.Opera, 790, 690);
  put(Kind.Stadium, 330, 860);
  put(Kind.Harbour, 560, 900);
  put(Kind.SkyTower, 930, 560);
  put(Kind.BigPark, 690, 720);
  put(Kind.University, 420, 560);
  put(Kind.Hospital, 630, 520);
  for (const [k, x, z] of [[Kind.Park, 330, 640], [Kind.Plaza, 600, 640], [Kind.Playground, 270, 700], [Kind.Park, 460, 780], [Kind.Playground, 700, 560], [Kind.Park, 930, 640], [Kind.Plaza, 900, 520], [Kind.School, 400, 760], [Kind.HighSchool, 610, 820], [Kind.Fire, 480, 510], [Kind.Police, 590, 790], [Kind.Clinic, 280, 600], [Kind.TramDepot, 430, 500], [Kind.Wind, 160, 600], [Kind.Wind, 170, 690], [Kind.Wind, 150, 640], [Kind.Wind, 200, 580], [Kind.Solar, 420, 470], [Kind.Pump, 650, 880], [Kind.Outlet, 500, 900], [Kind.Tower, 240, 740], [Kind.Recycling, 380, 480]] as [Kind, number, number][]) put(k, x, z);
  // Out of sight: enough power and water for everyone.
  line([{ x: 966 + 16, z: 672 }, { x: 984, z: 720 }]);
  for (const k of [Kind.Nuclear, Kind.Treatment, Kind.Tower, Kind.Tower, Kind.Tower, Kind.Pump, Kind.Pump, Kind.Incinerator]) put(k, 984, 730);
  for (let i = 0; i < 6; i++) put(Kind.Wind, 150 + i * 14, 560 + (i % 3) * 40);
  // What goes where.
  let n = 0;
  for (const lot of city.lots.lots.values()) {
    if (lot.zone || lot.custom) continue;
    const d = Math.hypot(lot.x - C.x, lot.z - C.z), k = (n++ * 0.61803) % 1;
    let z = Zone.ResLow;
    if (lot.x > 850) z = k < 0.45 ? Zone.Office : k < 0.75 ? Zone.ComHigh : Zone.ResHigh;
    else if (d < 100) z = k < 0.6 ? Zone.ComLow : Zone.ResLow;
    else if (d < 170) z = k < 0.3 ? Zone.ComLow : k < 0.62 ? Zone.ResHigh : Zone.ResLow;
    else if (lot.x > 560) z = k < 0.55 ? Zone.ResHigh : k < 0.75 ? Zone.ComLow : Zone.ResLow;
    else if (lot.z < 512) z = Zone.Industry;
    else z = k < 0.1 ? Zone.ComLow : Zone.ResLow;
    city.setZone(lot, z);
  }
  // A tram round the old town.
  const tram = [...city.roads.segs.values()].filter((g) => g.type === Road.TramAvenue);
  city.transit.addLine(false, tram.filter((_, i) => i % 2 === 0).map((g) => ({ x: g.px[2], z: g.pz[2], seg: g.id, s: g.cum[2] })), true);
  run(city, days);
  // Every plot is built on: this is a show town.
  let m = 0;
  for (const lot of city.lots.lots.values()) {
    if (!lot.kind && lot.zone) { lot.kind = lot.zone as number as Kind; lot.variant = Math.floor(Math.random() * 256); }
    if (lot.kind && !lot.custom) lot.level = Math.max(lot.level, lot.x > 850 ? 1 + ((m * 7) % 3) : 1 + ((m * 5) % 3 ? 1 : 0) + ((m * 11) % 7 === 0 ? 1 : 0));
    // The old town stays low; the towers stand across the river.
    if (lot.kind && !lot.custom && lot.zone === Zone.ResHigh && lot.x < 850) lot.level = (m * 7) % 5 === 0 ? 2 : 1;
    if (lot.kind) lot.built = 1;
    m++;
  }
  run(city, 0.4);
  back();
  // Spring in full bloom, on a clear afternoon.
  city.hours += 24 * 2.6;
  city.weather.sky = "clear"; city.weather.cloud = 0.08; city.weather.rain = 0; city.weather.fog = 0; city.weather.snowCover = 0;
  return { city, failed };
}
