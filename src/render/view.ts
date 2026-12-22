// The 3D view of the city: camera, sun and sky, and all the things drawn in it.
import * as THREE from "three";
import type { City } from "../sim/city";
import type { Lot } from "../sim/lots";
import { clamp, lerp, smoothstep } from "../sim/util";
import { Animations } from "./anim";
import { Cars, People, Puffs, Sky, Smoke, Wild } from "./fx";
import { Land, paintSun, paintSunCol } from "./land";
import { LotsMesh } from "./lotsMesh";
import { GuideMarks, InfoLayer, InfoView, Preview } from "./overlay";
import { paint } from "./paint";
import { Post } from "./post";
import { RoadsMesh } from "./roadsMesh";
import type { Detail } from "./shapes";

export type QualityLevel = "low" | "medium" | "high";
export interface Camera { x: number; z: number; dist: number; yaw: number; pitch: number }

// The light in the room: the backdrop behind the model (above and at the horizon), the sun and the moon.
const TOP_DAY = new THREE.Color(0x3f8fd0), TOP_DUSK = new THREE.Color(0x4a5590), TOP_NIGHT = new THREE.Color(0x070b1c), TOP_GREY = new THREE.Color(0x8494a3);
const LOW_DAY = new THREE.Color(0xcfe3ec), LOW_DUSK = new THREE.Color(0xf4a469), LOW_NIGHT = new THREE.Color(0x1a2138), LOW_GREY = new THREE.Color(0xb4bdc4), GREY_NIGHT = new THREE.Color(0x12151f);
const SUN_LOW = new THREE.Color(0xff9a52), SUN_HIGH = new THREE.Color(0xfff0d6), MOON = new THREE.Color(0x7f9bff), TOWN = new THREE.Color(0xffa64d);

/** What each level of the graphics draws: how sharp, how detailed, how far. */
const LEVELS: Record<QualityLevel, { dpr: number; lite: boolean; detail: Detail; near: number; trees: number; shadow: number; post: boolean; people: number }> = {
  low: { dpr: 1, lite: true, detail: 0, near: 170, trees: 0.5, shadow: 0, post: false, people: 60 },
  medium: { dpr: 1.5, lite: false, detail: 1, near: 520, trees: 1, shadow: 2048, post: true, people: 260 },
  high: { dpr: 2, lite: false, detail: 2, near: 900, trees: 1, shadow: 4096, post: true, people: 420 },
};

export class View {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 2, 9000);
  cam: Camera = { x: 0, z: 0, dist: 420, yaw: 0.6, pitch: 0.85 };
  goal: Camera = { ...this.cam };
  /** How far the picture is moved aside for a menu lying over it (parts of half the screen, to the right and up). */
  aside = { x: 0, y: 0 };
  private shifted = { x: 0, y: 0 };
  city: City | null = null;
  infoView: InfoView = "";
  showEmpty = false;
  showTransit = false;
  dayNight = true;
  /** 0 by day, 1 in the dark: windows and street lights follow it. */
  night = 0;
  preview = new Preview();
  guide = new GuideMarks();
  quality: QualityLevel = "medium";

  private sun = new THREE.DirectionalLight(0xffffff, 2.6);
  private hemi = new THREE.HemisphereLight(0xcfe6ff, 0x6b7a55, 1);
  private land: Land | null = null;
  private roads = new RoadsMesh();
  private lots = new LotsMesh();
  /** Called when a building is finished. */
  set onFinished(fn: (lot: Lot) => void) { this.lots.onFinished = fn; }
  private cars: Cars;
  private sky: Sky;
  private people: People;
  private puffs: Puffs;
  private smoke = new Smoke();
  private wild = new Wild();
  private post: Post | null = null;
  private dome: THREE.Mesh;
  private domeCol = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, night: { value: 0 } };
  private time = 0;
  private tick = 0;
  private shakeNow = 0;
  /** Less blur while something is being built, so everything the player aims at is sharp. */
  busy = false;
  private blur = 1;
  /** No shaking and no sudden moves, for players who asked their device for that. */
  calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  private anims = new Animations();
  private info: InfoLayer | null = null;
  private world = new THREE.Group();
  private ray = new THREE.Raycaster();
  private v = new THREE.Vector3();
  private lightCol = new THREE.Color();
  private flash = 0;
  private targetY = 0;
  private w = 1;
  private h = 1;

  constructor(readonly canvas: HTMLCanvasElement, private phone: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, powerPreference: "high-performance" });
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.cars = new Cars(phone ? 900 : 2200, () => this.roads.ends);
    this.sky = new Sky(phone ? 1400 : 3200);
    this.people = new People(phone ? 200 : 420);
    this.puffs = new Puffs(phone ? 700 : 1600);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.domeCol,
      vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); }",
      fragmentShader: `uniform vec3 top, low; uniform float night; varying vec3 vD;
        float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){ vec3 d = normalize(vD); float k = smoothstep(-0.02, 0.6, d.y); vec3 c = mix(low, top, pow(k, 0.7));
          vec3 q = d * 160.0, i = floor(q); float s = h3(i); c += vec3(0.9, 0.95, 1.0) * step(0.9965, s) * (1.0 - smoothstep(0.1, 0.45, length(fract(q) - 0.5))) * night * smoothstep(0.02, 0.3, d.y) * 1.6;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.scene.add(this.dome);
    this.scene.add(this.sun, this.sun.target, this.hemi, this.world);
    this.scene.fog = new THREE.Fog(0x9ed2f7, 600, 4000);
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.7;
    this.world.add(this.roads.group, this.lots.group, this.cars.mesh, this.people.group, this.sky.points, this.puffs.points, this.wild.group, this.anims.group, this.preview.group, this.guide.group);
    this.setQuality(phone ? "low" : "medium");
  }

  setQuality(q: QualityLevel) {
    const old = LEVELS[this.quality], L = LEVELS[q];
    this.quality = q;
    const R = this.renderer, dpr = window.devicePixelRatio || 1;
    R.setPixelRatio(Math.min(dpr, L.dpr));
    R.shadowMap.enabled = L.shadow > 0;
    this.sun.castShadow = L.shadow > 0;
    if (L.shadow && this.sun.shadow.mapSize.x !== L.shadow) { this.sun.shadow.mapSize.set(L.shadow, L.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.sun.shadow.radius = L.shadow > 2048 ? 2.2 : 1.6;
    R.setSize(this.w, this.h, false);
    if (this.post && (!L.post || old !== L)) { this.post.dispose(); this.post = null; }
    if (L.post && !this.post) this.post = new Post(R, true, q === "high" ? 26 : 16);
    this.lots.setQuality(L.lite, L.detail, L.near);
    this.roads.setQuality(L.lite, L.detail, L.near);
    this.cars.setQuality(L.lite, L.detail);
    this.people.setQuality(L.lite, L.detail, Math.min(this.phone ? 160 : 999, L.people));
    if (this.city) this.setCity(this.city);
  }

  setCity(city: City) {
    const keepCamera = this.city === city, L = LEVELS[this.quality];
    this.city = city;
    if (this.land) { this.world.remove(this.land.group); this.land.dispose(); }
    if (this.info) this.world.remove(this.info.mesh);
    this.land = new Land(city, L.lite, L.detail, L.trees, L.near);
    this.info = new InfoLayer(city, this.land.mesh.geometry);
    this.world.add(this.land.group, this.info.mesh);
    this.lots.refresh();
    this.anims.clear();
    if (!keepCamera) {
      const s = city.terrain.size;
      this.cam = { x: s / 2, z: s / 2, dist: s * 0.75, yaw: 0.6, pitch: 0.85 };
      this.goal = { ...this.cam };
    }
  }

  resize(w: number, h: number) {
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // A narrow phone screen held upright sees less to the sides: widen the angle a little.
    this.camera.fov = w < h ? 46 : 38;
    this.camera.updateProjectionMatrix();
  }

  /** Jumps (or glides) to a spot. */
  focus(x: number, z: number, dist?: number, instant = false) {
    this.goal.x = x; this.goal.z = z;
    if (dist) this.goal.dist = dist;
    if (instant) this.cam = { ...this.goal };
  }

  /**
   * Glides the camera so that all the points show between `top` and `bottom` (pixels kept free at the top and the
   * bottom of the screen, where the interface is), keeping the angle the player looks from.
   */
  fit(points: { x: number; z: number }[], top: number, bottom: number, left = 0, right = 0, minDist = 150) {
    const city = this.city;
    if (!city || !points.length) return;
    const keep = { ...this.cam }, keepY = this.targetY;
    let cx = points.reduce((s, p) => s + p.x, 0) / points.length, cz = points.reduce((s, p) => s + p.z, 0) / points.length;
    let dist = Math.max(minDist, Math.min(this.goal.dist, 420));
    const avail = Math.max(40, this.h - top - bottom), yaw = this.goal.yaw, pitch = this.goal.pitch;
    for (let it = 0; it < 8; it++) {
      this.cam = { x: cx, z: cz, dist, yaw, pitch };
      this.targetY = Math.max(city.terrain.heightAt(cx, cz), 0);
      this.placeCamera(0);
      this.camera.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of points) {
        const q = this.v.set(p.x, city.terrain.heightAt(p.x, p.z), p.z).project(this.camera);
        const sx = (q.x * 0.5 + 0.5) * this.w, sy = (-q.y * 0.5 + 0.5) * this.h;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      // Metres on the ground per pixel of the screen, near the middle.
      const mpp = (dist * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) / this.h;
      const dy = (y0 + y1) / 2 - (top + avail / 2), dx = (x0 + x1) / 2 - (left + this.w - right) / 2;
      // Lower on the screen is nearer the camera: move the middle towards it (and sideways).
      cx += Math.sin(yaw) * dy * mpp / Math.sin(pitch) + Math.cos(yaw) * dx * mpp;
      cz += Math.cos(yaw) * dy * mpp / Math.sin(pitch) - Math.sin(yaw) * dx * mpp;
      const need = Math.max((y1 - y0) / avail, (x1 - x0) / (Math.max(120, this.w - left - right) * 0.85));
      if (need > 0.85 || need < 0.6) dist = Math.max(minDist, Math.min(1400, dist * Math.min(1.8, Math.max(0.6, need / 0.75))));
    }
    this.cam = keep;
    this.targetY = keepY;
    this.goal.x = cx; this.goal.z = cz; this.goal.dist = dist;
  }

  lightning() { this.flash = 1; }

  /** Shakes the picture a little, for a moment (0 to 1). */
  shake(power: number) { if (!this.calm) this.shakeNow = Math.min(1, Math.max(this.shakeNow, power)); }
  /** Dust round a plot where something was put up or torn down. */
  dust(x: number, z: number, w: number, d: number, amount = 1) { if (this.city) this.puffs.dust(x, this.city.terrain.heightAt(x, z), z, w, d, amount); }
  /** Coloured paper over the middle of the view, for something to celebrate. */
  celebrate(big = false) {
    const k = this.cam.dist / 300, R = this.v.set(Math.cos(this.cam.yaw), 0, -Math.sin(this.cam.yaw));
    for (const s of [-1, 1]) this.puffs.confetti(this.cam.x + R.x * s * 60 * k, this.targetY + 4, this.cam.z + R.z * s * 60 * k, big ? 130 : 70, Math.max(0.8, k * 1.5));
    if (big) this.rockets = this.calm ? 3 : 9;
  }
  private rockets = 0;
  private rocketWait = 0;

  private placeCamera(dt: number) {
    const city = this.city!, c = this.cam, g = this.goal, s = city.terrain.size;
    g.x = clamp(g.x, 0, s); g.z = clamp(g.z, 0, s);
    g.dist = clamp(g.dist, 45, s * 1.5);
    g.pitch = clamp(g.pitch, 0.3, 1.5);
    const k = 1 - Math.exp(-dt * 14);
    c.x += (g.x - c.x) * k; c.z += (g.z - c.z) * k; c.dist += (g.dist - c.dist) * k;
    c.yaw += (g.yaw - c.yaw) * k; c.pitch += (g.pitch - c.pitch) * k;
    const ty = Math.max(city.terrain.heightAt(c.x, c.z), 0);
    this.targetY += (ty - this.targetY) * Math.min(1, dt * 5);
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    this.camera.position.set(c.x + Math.sin(c.yaw) * cp * c.dist, this.targetY + sp * c.dist, c.z + Math.cos(c.yaw) * cp * c.dist);
    // Never below the ground.
    const cx = clamp(this.camera.position.x, 0, s), cz = clamp(this.camera.position.z, 0, s);
    const floor = city.terrain.heightAt(cx, cz) + 4;
    if (this.camera.position.x === cx && this.camera.position.z === cz && this.camera.position.y < floor) this.camera.position.y = floor;
    this.camera.lookAt(c.x, this.targetY, c.z);
    this.camera.near = Math.max(2, c.dist * 0.02);
    this.camera.far = c.dist * 4 + 5000;
    this.camera.updateProjectionMatrix();
    const S = this.shifted, near = dt > 0 ? 1 - Math.exp(-dt * 4) : 1;
    S.x += (this.aside.x - S.x) * near; S.y += (this.aside.y - S.y) * near;
    if (Math.abs(S.x) + Math.abs(S.y) > 0.002) {
      const P = this.camera.projectionMatrix;
      P.elements[8] -= S.x; P.elements[9] -= S.y;
      this.camera.projectionMatrixInverse.copy(P).invert();
    }
  }

  private light(dt: number) {
    const city = this.city!, W = city.weather;
    const hour = this.dayNight ? city.hour : 13;
    // The sun is up from 6 to 20.
    const phase = (hour - 6) / 14;
    const el = Math.sin(Math.PI * phase);
    const up = phase > 0 && phase < 1;
    const day = up ? smoothstep(-0.02, 0.3, el) : 0;
    this.night = up ? smoothstep(0.3, 0.04, el) : 1;
    const az = Math.PI * (up ? phase : (((hour + 4) % 24) / 10)) + 0.5;
    const e = up ? Math.max(0.12, el) * 1.1 : 0.7;
    const dir = this.dir.set(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e) * 0.8 + 0.25).normalize();
    const c = this.cam;
    this.sun.position.set(c.x + dir.x * 1500, this.targetY + dir.y * 1500, c.z + dir.z * 1500);
    this.sun.target.position.set(c.x, this.targetY, c.z);
    const cloud = W.cloud, night = this.night;
    this.sun.color.copy(up ? SUN_LOW : MOON).lerp(up ? SUN_HIGH : MOON, smoothstep(0.02, 0.5, el));
    this.sun.intensity = lerp(0.55, 3.9, day) * (1 - cloud * 0.72);
    this.flash = Math.max(0, this.flash - dt * 5);
    this.hemi.intensity = lerp(1.05, 1.5, day) * (1 + cloud * 0.25) + this.flash * 3;
    this.hemi.color.setRGB(lerp(0.2, 0.72, day), lerp(0.27, 0.84, day), lerp(0.62, 1, day));
    this.hemi.groundColor.setRGB(lerp(0.14, 0.5, day), lerp(0.13, 0.43, day), lerp(0.2, 0.32, day));
    // The backdrop, and the haze that far things fade into.
    const dusk = up ? smoothstep(0.42, 0.04, el) * (1 - cloud * 0.8) : 0, top = this.domeCol.top.value, low = this.domeCol.low.value;
    top.copy(TOP_NIGHT).lerp(TOP_DAY, day).lerp(TOP_DUSK, dusk * 0.8).lerp(day > 0.5 ? TOP_GREY : GREY_NIGHT, cloud * 0.8);
    low.copy(LOW_NIGHT).lerp(LOW_DAY, day).lerp(LOW_DUSK, dusk * 0.9).lerp(day > 0.5 ? LOW_GREY : GREY_NIGHT, cloud * 0.75);
    if (this.flash > 0) { top.lerp(SUN_HIGH, this.flash * 0.5); low.lerp(SUN_HIGH, this.flash * 0.5); }
    this.domeCol.night.value = night * (1 - cloud);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(low);
    const far = c.dist * 3 + 2600, near = c.dist * 1.15 + 420;
    fog.near = lerp(near, c.dist * 0.5 + 40, W.fog * 0.85 + W.rain * 0.3);
    fog.far = lerp(far, c.dist * 1.4 + 420, W.fog * 0.9 + W.rain * 0.35);
    if (this.sun.castShadow) {
      const r = clamp(c.dist * 0.8, 90, 950), S = this.sun.shadow, cam = S.camera;
      cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = 200; cam.far = 3000;
      cam.updateProjectionMatrix();
      S.normalBias = 0.25 + r * 0.0011; S.bias = -0.0002;
      // The shadows move in whole steps of their own grid, so their edges don't crawl while the camera glides.
      const grid = (r * 2) / S.mapSize.x, f = dir, rx = this.right.set(f.z, 0, -f.x).normalize(), ry = this.upv.crossVectors(f, rx), t = this.sun.target.position;
      const a = t.dot(rx), b = t.dot(ry);
      t.addScaledVector(rx, Math.round(a / grid) * grid - a).addScaledVector(ry, Math.round(b / grid) * grid - b);
      this.sun.position.copy(t).addScaledVector(f, 1500);
    }
    // What the painted materials need to know.
    const set = <K extends keyof typeof paint>(k: K, v: number) => { (paint[k] as { value: number }).value = v; };
    set("uNight", night);
    // How many windows are lit: most in the evening, few deep in the night.
    const h = hour, evening = h >= 16 || h < 6 ? (h >= 16 ? smoothstep(16, 19.5, h) * (1 - smoothstep(21.5, 24, h) * 0.55) : lerp(0.2, 0.45, smoothstep(2.5, 0, h)) + smoothstep(4.5, 6, h) * 0.2) : smoothstep(8.5, 6, h) * 0.45;
    set("uLit", Math.max(evening, (cloud > 0.6 ? 0.18 : 0.04)));
    set("uSnow", W.snowCover);
    const season = W.season;
    set("uSpring", season === 0 ? 1 : 0); set("uAutumn", season === 2 ? 1 : 0); set("uWinter", season === 3 ? 1 : 0);
    set("uWet", W.snowing ? 0 : W.rain);
    set("uWind", W.wind);
    paint.uSkyCol.value.copy(top).lerp(low, 0.45);
    paint.uTownCol.value.copy(TOWN).multiplyScalar(0.16 * night * Math.min(1, 0.3 + city.stats.pop / 6000));
    paintSun.value.copy(dir);
    paintSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.5);
    this.lightCol.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.2).add(top.clone().lerp(low, 0.6).multiplyScalar(this.hemi.intensity * 0.32));
    this.renderer.toneMappingExposure = lerp(1.12, 0.92, day);
  }
  private dir = new THREE.Vector3();
  private right = new THREE.Vector3();
  private upv = new THREE.Vector3();

  /** Draws one picture. `dt` is real time, for smooth camera moves. */
  frame(dt: number) {
    const city = this.city;
    if (!city || !this.land || !this.info) return;
    this.time += dt;
    paint.uTime.value = this.time % 3600;
    this.placeCamera(dt);
    this.light(dt);
    const eye = this.camera.position, c = this.cam, night = this.night, much = LEVELS[this.quality].lite ? 0.35 : 1;
    this.land.update(city, dt, eye);
    this.roads.update(city, night, this.infoView === "traffic", dt, eye);
    this.lots.update(city, eye, this.showEmpty, dt);
    this.cars.update(city, night, eye);
    this.people.update(city, this.roads.walks, c.x, c.z, c.dist, night, dt);
    this.wild.update(city, dt, c.x, c.z, c.dist, night);
    this.anims.update(city, dt);
    const W = city.weather;
    this.smoke.update(city, this.puffs, this.lots, this.land.board.steam, c.x, c.z, c.dist, dt, much);
    this.fireworks(dt);
    this.puffs.update(dt, this.renderer.domElement.height, this.camera.fov, W.wind, this.lightCol);
    const spread = clamp(this.cam.dist * 1.6, 160, 1500);
    this.sky.update(dt, W.rain, W.snowing, W.wind, this.cam.x, this.targetY, this.cam.z, spread);
    this.info.update(city, this.infoView);
    this.guide.frame(dt, this.cam.dist);
    this.shakeNow = Math.max(0, this.shakeNow - dt * 2.6);
    this.draw(dt);
  }

  private fireworks(dt: number) {
    if (!this.rockets) return;
    this.rocketWait -= dt;
    if (this.rocketWait > 0) return;
    this.rocketWait = 0.25 + Math.random() * 0.4;
    this.rockets--;
    const k = this.cam.dist / 300, a = Math.random() * 6.283, r = Math.random() * 70 * k, C = [[0.95, 0.08, 0.05], [0.08, 0.3, 0.95], [1, 0.55, 0.05], [0.08, 0.7, 0.14], [0.85, 0.1, 0.6]] as [number, number, number][];
    this.puffs.burst(this.cam.x + Math.cos(a) * r, this.targetY + (55 + Math.random() * 35) * Math.max(0.7, k), this.cam.z + Math.sin(a) * r, C[Math.floor(Math.random() * C.length)]!, Math.max(0.8, k * 1.2), this.night);
  }

  private draw(dt: number) {
    const post = this.post, R = this.renderer;
    // On the middle level the shadows are drawn for every second picture only.
    R.shadowMap.autoUpdate = this.quality === "high" || this.tick++ % 2 === 0;
    if (!post) { R.setRenderTarget(null); R.render(this.scene, this.camera); return; }
    // Seen from far up, or while building, the lens blurs less.
    const want = (this.busy ? 0.35 : 1) * lerp(1, 0.55, smoothstep(500, 1200, this.cam.dist)) * lerp(1, 0.45, smoothstep(0.95, 1.4, this.cam.pitch));
    this.blur += (want - this.blur) * Math.min(1, dt * 4 + (dt === 0 ? 1 : 0));
    post.blur = this.blur;
    post.bloom = lerp(0.05, 0.2, this.night);
    const s = this.shakeNow * this.shakeNow * 0.006, t = this.time * 47;
    post.shake.set(Math.sin(t) * s, Math.sin(t * 1.37 + 1) * s);
    post.render(this.scene, this.camera, this.cam.dist, this.night, this.time);
  }

  /** A small picture of what the camera sees now (for sharing), as a JPEG data address. */
  snapshot(width = 480, height = 270): string {
    if (!this.city) return "";
    this.preview.group.visible = this.guide.group.visible = false;
    this.draw(0);
    const src = this.renderer.domElement, out = document.createElement("canvas");
    out.width = width; out.height = height;
    const g = out.getContext("2d");
    this.preview.group.visible = this.guide.group.visible = true;
    if (!g) return "";
    // Cut the middle of the view to the picture's shape.
    const sw = src.width, sh = src.height, want = width / height;
    let cw = sw, ch = sw / want;
    if (ch > sh) { ch = sh; cw = sh * want; }
    g.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, width, height);
    try { return out.toDataURL("image/jpeg", 0.78); } catch { return ""; }
  }

  // ------------------------------------------------------------------ pointing at things

  private aim(clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    return this.ray.ray;
  }

  /** The spot on the land (or the water) under a point of the screen. */
  groundAt(clientX: number, clientY: number): { x: number; y: number; z: number } | null {
    const city = this.city;
    if (!city) return null;
    const ray = this.aim(clientX, clientY), T = city.terrain;
    if (ray.direction.y > -0.02) return null;
    const height = (x: number, z: number) => Math.max(T.heightAt(x, z), city.waterLevel);
    let t = Math.max(0, (ray.origin.y - 70) / -ray.direction.y), prev = t;
    const p = this.v;
    for (let i = 0; i < 400; i++) {
      p.copy(ray.direction).multiplyScalar(t).add(ray.origin);
      if (p.y <= height(p.x, p.z)) {
        // Close in on the exact spot.
        let lo = prev, hi = t;
        for (let k = 0; k < 14; k++) {
          const mid = (lo + hi) / 2;
          p.copy(ray.direction).multiplyScalar(mid).add(ray.origin);
          if (p.y <= height(p.x, p.z)) hi = mid; else lo = mid;
        }
        p.copy(ray.direction).multiplyScalar(hi).add(ray.origin);
        return { x: p.x, y: height(p.x, p.z), z: p.z };
      }
      prev = t;
      t += 1.5 + t * 0.012;
    }
    return null;
  }

  /** The plot under a point of the screen. Tall buildings can be hit anywhere on them. */
  lotAt(clientX: number, clientY: number): Lot | null {
    const city = this.city, hit = this.groundAt(clientX, clientY);
    if (!city || !hit) return null;
    const ray = this.aim(clientX, clientY);
    const tGround = (hit.y - ray.origin.y) / ray.direction.y;
    const p = this.v;
    for (let back = 70 / -ray.direction.y; back >= 0; back -= 1.5) {
      p.copy(ray.direction).multiplyScalar(tGround - back).add(ray.origin);
      const lot = city.lots.at(p.x, p.z);
      if (lot && lot.kind && p.y <= lot.y + (this.lots.heights.get(lot.id) ?? 0) + 0.5) return lot;
    }
    return city.lots.at(hit.x, hit.z);
  }

  /** Where a point of the world is on the screen. */
  project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const p = this.v.set(x, y, z).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (p.x * 0.5 + 0.5) * r.width, y: r.top + (-p.y * 0.5 + 0.5) * r.height, visible: p.z > -1 && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 };
  }

  heightOf(lot: Lot): number { return this.lots.heights.get(lot.id) ?? 0; }
}
