// Recording mode for promo videos (?record=1&scene=<n>&seed=<number>).
// Only loaded with ?record=1: the normal game never runs this. It shows a city with no interface,
// run by the automatic mayor from the tests, with the camera flying a planned path. The recorder
// in toki-clips drives time itself and reads `window.__record`.
import { Kind, SEASON_DAYS } from "./sim/defs";
import { City } from "./sim/city";
import type { Lot } from "./sim/lots";
import { View } from "./render/view";
import { Bot } from "../tests/bot";
import { placeNear } from "../tests/helpers";

interface Shot { x: number; z: number; dist: number; yaw: number; pitch: number }
interface SceneInfo { id: number; name: string; about: string }
interface Moment { t: number; kind: string; text: string }

const SCENES: SceneInfo[] = [
  { id: 0, name: "boomtown", about: "Time-lapse: a young town next to the highway grows street by street, new houses and shops rise out of the ground while the camera circles and pulls back." },
  { id: 1, name: "skyline", about: "A big city at sunset turning to night: towers light up, street lights and car headlights glow, the camera sweeps low past the skyline." },
  { id: 2, name: "traffic", about: "Close to the street: cars, lorries and buses drive between real buildings and queue at crossings, the camera glides along a busy road." },
  { id: 3, name: "winter", about: "Snow falls on a busy city, roofs and fields turn white, then evening lights come on." },
  { id: 4, name: "fire", about: "A building catches fire, flames and smoke rise, a fire engine races through the streets to put it out." },
];

/** A small seeded random number generator, so a seed always gives the same video. */
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function startRecording() {
  const q = new URLSearchParams(location.search);
  const sceneId = Math.max(0, Math.min(SCENES.length - 1, Number(q.get("scene") ?? 0) || 0));
  const seed = Math.floor(Number(q.get("seed") ?? 1)) || 1;
  const rnd = mulberry32(seed);
  // The simulation and the mayor use Math.random: make it follow the seed too.
  Math.random = mulberry32(seed * 7919 + 13);
  const scene = SCENES[sceneId];
  const moments: Moment[] = [];
  const rec = {
    ready: false,
    canvas: null as HTMLCanvasElement | null,
    scene,
    scenes: SCENES,
    seed,
    moments,
    stats: {} as Record<string, number>,
  };
  (window as unknown as { __record: typeof rec }).__record = rec;
  document.getElementById("ui")?.remove();

  const canvas = document.getElementById("view") as HTMLCanvasElement;
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block";
  document.body.style.cssText = "margin:0;overflow:hidden;background:#000";
  rec.canvas = canvas;

  // Each scene starts from a city the mayor has already grown for a while.
  const days = [6, 230, 160, 200, 170][sceneId];
  const city = new City({ name: "Blocktown", seed: 1000 + seed, size: "small", mode: "chill" });
  const bot = new Bot(city);
  bot.play(days);
  // Let the first pictures settle (buildings, cars) before the scene is set up.
  for (let i = 0; i < 40; i++) city.step(0.25);
  if (sceneId === 4) {
    // Chill mode has no disasters, but this scene is about one: make sure a fire station is near.
    city.disastersOn = true;
  }

  const view = new View(canvas, false);
  view.setQuality((q.get("q") as "high") ?? "medium");
  view.setCity(city);
  const fit = () => view.resize(innerWidth, innerHeight);
  fit();
  window.addEventListener("resize", fit);

  // Places worth looking at.
  const built = [...city.lots.lots.values()].filter((l) => l.kind && l.built > 0.5);
  const centre = (() => {
    let x = 0, z = 0;
    for (const l of built) { x += l.x; z += l.z; }
    return built.length ? { x: x / built.length, z: z / built.length } : bot.P(0, 0);
  })();
  const tallest = built.filter((l) => l.kind < 20).sort((a, b) => b.level - a.level || a.id - b.id);
  const downtown = (() => {
    const top = tallest.slice(0, 25);
    if (!top.length) return centre;
    let x = 0, z = 0;
    for (const l of top) { x += l.x; z += l.z; }
    return { x: x / top.length, z: z / top.length };
  })();
  const yaw0 = rnd() * Math.PI * 2;
  const spin = rnd() < 0.5 ? -1 : 1;

  let t = 0;
  let speed = 1;
  let shot: (t: number) => Shot;
  let tick: (t: number, dt: number) => void = () => {};
  // An hour of the game passes in 2.5 seconds: far too fast for a video. The picture shows
  // the hour a scene asks for, while the simulation keeps its own clock.
  let showHour: ((t: number) => number) | null = null;

  switch (scene.name) {
    case "boomtown": {
      // Grow a day of the city every 1.2 seconds, the mayor adding streets as it goes.
      speed = 50;
      let nextDay = 0;
      tick = (time) => {
        if (time >= nextDay) {
          nextDay += 1.2;
          const rows = bot.rows;
          bot.day();
          if (bot.rows > rows) moments.push({ t: time, kind: "build", text: "new street" });
        }
      };
      const o = bot.P(1, 0);
      // Days fly by here: keep the light of a sunny afternoon instead of flickering day and night.
      view.dayNight = false;
      shot = (time) => ({ x: mix(o.x, centre.x, ease(time / 40)), z: mix(o.z, centre.z, ease(time / 40)), dist: mix(170, 520, ease(time / 60)), yaw: yaw0 + spin * time * 0.05, pitch: mix(0.62, 0.92, ease(time / 60)) });
      break;
    }
    case "skyline": {
      // Late afternoon, then sunset and night while the camera sweeps past the towers.
      speed = 1;
      city.weather.sky = "clear"; city.weather.cloud = 0.05; city.weather.rain = 0; city.weather.left = 999;
      showHour = (time) => 18.8 + time * 0.12; // sunset, then night within 10 seconds
      tick = (time) => {
        if (time >= 18 && !moments.some((m) => m.kind === "lights")) moments.push({ t: time, kind: "lights", text: "night falls, the city lights up" });
      };
      shot = (time) => ({ x: downtown.x, z: downtown.z, dist: mix(150, 210, ease(time / 70)), yaw: yaw0 + spin * time * 0.035, pitch: mix(0.46, 0.6, ease(time / 70)) });
      break;
    }
    case "traffic": {
      speed = 1;
      city.hours = Math.floor(city.hours / 24) * 24 + 8;
      showHour = (time) => 9.5 + time * 0.02;
      city.weather.sky = "clear"; city.weather.cloud = 0.1; city.weather.rain = 0; city.weather.left = 999;
      // The busiest road near the middle.
      let best = { x: centre.x, z: centre.z, dx: 1, dz: 0 }, score = -1;
      const p = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };
      for (const seg of city.roads.segs.values()) {
        city.roads.pos(seg, seg.len / 2, p);
        let n = 0;
        for (const a of city.traffic.agents) if (Math.abs(a.x - p.x) + Math.abs(a.z - p.z) < 90) n++;
        const s = n - Math.hypot(p.x - centre.x, p.z - centre.z) * 0.05;
        if (s > score && seg.len > 60) { score = s; best = { x: p.x, z: p.z, dx: p.dx, dz: p.dz }; }
      }
      const along = Math.atan2(best.dx, best.dz);
      shot = (time) => ({ x: best.x + best.dx * (time - 30) * 2.2, z: best.z + best.dz * (time - 30) * 2.2, dist: mix(95, 150, ease(time / 60)), yaw: along + Math.PI / 2 * spin + time * 0.02 * spin, pitch: 0.42 });
      break;
    }
    case "winter": {
      speed = 4;
      // Deep in winter, snowing, from early afternoon into the evening.
      let d = city.day;
      while (Math.floor(d / SEASON_DAYS) % 4 !== 3) d++;
      city.hours = (d + 1) * 24 + 13.5;
      showHour = (time) => 15 + time * 0.12;
      const W = city.weather;
      W.sky = "snow"; W.left = 999; W.cloud = 0.8; W.rain = 0.55; W.snowCover = 0.55; W.wind = 0.8;
      tick = (time) => {
        if (W.snowCover > 0.98 && !moments.some((m) => m.kind === "white")) moments.push({ t: time, kind: "white", text: "city covered in snow" });
      };
      shot = (time) => ({ x: downtown.x, z: downtown.z, dist: mix(260, 190, ease(time / 60)), yaw: yaw0 + spin * time * 0.04, pitch: mix(0.7, 0.5, ease(time / 60)) });
      break;
    }
    default: {
      // fire
      speed = 1;
      showHour = (time) => 20.6 + time * 0.01;
      city.weather.sky = "clear"; city.weather.cloud = 0.1; city.weather.rain = 0; city.weather.left = 999;
      // A building a short drive from a fire station.
      let station = [...city.lots.lots.values()].find((l) => l.kind === Kind.Fire);
      if (!station) { placeNear(city, Kind.Fire, centre.x, centre.z); station = [...city.lots.lots.values()].find((l) => l.kind === Kind.Fire); }
      const s = station ?? { x: centre.x, z: centre.z };
      const options = built.filter((l) => l.kind < 20 && l.level >= 2).map((l) => ({ l, d: Math.hypot(l.x - s.x, l.z - s.z) })).filter((o) => o.d > 120 && o.d < 330);
      const target: Lot | undefined = options.length ? options[Math.floor(rnd() * options.length)].l : tallest[0];
      let lit = false;
      tick = (time) => {
        if (!lit && time > 0.3 && target) {
          // A small block on fire, already burning well, so the flames show from the start.
          city.disasters.setOnFire(target);
          const near = city.lots.near(target.x, target.z, 16).filter((l) => l !== target && l.kind && l.kind < 20 && l.built >= 1).slice(0, 2);
          for (const l of near) city.disasters.setOnFire(l);
          for (const l of [target, ...near]) if (l.fire) l.fire = 0.45;
          lit = true;
          moments.push({ t: time, kind: "fire", text: "buildings catch fire" });
        }
        if (lit && target && !city.disasters.fires.has(target) && !moments.some((m) => m.kind === "out")) moments.push({ t: time, kind: "out", text: "fire put out" });
      };
      const fx = target?.x ?? centre.x, fz = target?.z ?? centre.z;
      shot = (time) => ({ x: fx, z: fz, dist: mix(95, 170, ease(time / 55)), yaw: yaw0 + spin * time * 0.06, pitch: mix(0.5, 0.72, ease(time / 55)) });
      break;
    }
  }

  const place = (time: number) => {
    const s = shot(time);
    view.goal = { ...s };
    view.cam = { ...s };
  };
  place(0);

  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (rec.ready) {
      t += dt;
      tick(t, dt);
      city.step(dt * speed);
      place(t);
    }
    const real = city.hours;
    if (showHour) city.hours = Math.floor(real / 24) * 24 + showHour(t);
    view.frame(dt);
    city.hours = real;
    rec.stats = { pop: Math.round(city.stats.pop), day: city.day, hour: Math.round(city.hour * 10) / 10, cars: city.traffic.agents.length };
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  rec.ready = true;
}
