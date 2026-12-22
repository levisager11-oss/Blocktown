// Blocktown: starts the game and keeps it running.
import "./ui/style.css";
import { Sfx, Sound } from "./audio/sound";
import { Controls } from "./input/controls";
import { ToolHost, Tools } from "./input/tools";
import { AutoLevel } from "./render/auto";
import { Thumbs } from "./render/thumbs";
import { View } from "./render/view";
import { City, CityOptions, Tone } from "./sim/city";
import type { MapSize } from "./sim/defs";
import type { Lot } from "./sim/lots";
import type { RSeg } from "./sim/roads";
import { deleteCity, freeSlot, listSlots, loadCity, saveCity } from "./sim/save";
import { SHARE_LIMIT, packCity, unpackCity } from "./sim/share";
import { ShareState, achievementInfo, errorKey, getCity, insideToki, onCreationOpened, onShareState, sendAchievement, sendEvent, sendScore, shareCity } from "./toki";
import { browserLang, setLang, t } from "./ui/i18n";
import { Menu, MenuHost, NAMES } from "./ui/menu";
import { GameApi, Settings, UI } from "./ui/ui";

const SETTINGS_KEY = "blocktown.settings";
/** Set once the player has finished or skipped the guided first town. */
const GUIDED_KEY = "blocktown.guided";
/** Set once a returning player has answered the one-time offer of the guided town (yes or no). */
const OFFER_KEY = "blocktown.guideOffer";
/** The slot of a city opened from Toki that is not kept (yet): it is never saved by itself. */
const VISIT = -1;
/** Small pictures of the saved cities, for the list. */
const SHOT_KEY = "blocktown.shot";
const phone = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 600;

function loadSettings(): Settings {
  const base: Settings = { lang: browserLang(), sfx: 0.7, ambience: 0.5, quality: "auto", dayNight: true, advisor: true, pad: false, saver: false, rumble: true };
  try {
    const kept = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<Settings>;
    // Settings from before the graphics looked after themselves hold what used to be the standard: only "high" was a choice.
    if (kept.rumble === undefined && kept.quality !== "high") delete kept.quality;
    return { ...base, ...kept };
  } catch { return base; }
}

class Game implements GameApi, ToolHost, MenuHost {
  settings = loadSettings();
  city: City;
  view: View;
  tools: Tools;
  ui: UI;
  menu: Menu;
  controls: Controls;
  audio = new Sound();
  thumbs: Thumbs;
  private auto: AutoLevel;
  speed = 1;
  /** Is the player using a finger right now (rather than a mouse)? */
  touch = phone;
  /** The save slot of the city being played; 0 while only the backdrop of the menu is shown, VISIT for a copy from Toki. */
  slot = 0;
  shareState: ShareState = "off";
  private lastFanfare = -1e9;
  guided = (() => { try { return !!localStorage.getItem(GUIDED_KEY); } catch { return false; } })();
  private offered = (() => { try { return !!localStorage.getItem(OFFER_KEY); } catch { return true; } })();
  private last = performance.now();
  private uiClock = 0;
  private saveClock = 0;
  private soundClock = 0;
  private thunder = 6;
  private applied = "";
  private skip = 0;

  constructor() {
    setLang(this.settings.lang);
    const canvas = document.getElementById("view") as HTMLCanvasElement;
    this.view = new View(canvas, phone);
    this.auto = new AutoLevel(this.view.renderer.getContext(), phone);
    this.thumbs = new Thumbs(this.view.renderer);
    canvas.classList.add("wait");
    this.city = this.backdrop(4711, "small");
    this.tools = new Tools(this);
    this.ui = new UI(this);
    this.menu = new Menu(this);
    document.body.append(this.menu.el);
    this.controls = new Controls(this.view, this.tools, () => this.audio.unlock());
    this.controls.onEscape = () => this.escape();
    this.controls.onKey = (k) => this.key(k);
    this.view.setCity(this.city);
    this.applySettings();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { this.saveNow(true); this.audio.suspend(); } else { this.audio.resume(); this.last = performance.now(); }
    });
    window.addEventListener("pagehide", () => this.saveNow(true));
    document.addEventListener("pointerdown", (e) => {
      this.audio.unlock();
      const touch = e.pointerType !== "mouse";
      if (touch !== this.touch) { this.touch = touch; this.tools.refresh(); this.ui.refreshTools(); }
    }, { capture: true });
    this.view.onFinished = (lot) => { if (this.playing) { if (Math.hypot(lot.x - this.view.cam.x, lot.z - this.view.cam.z) < 260) this.view.dust(lot.x, lot.z, lot.w, lot.d, 0.6); this.ui.finished(lot); if (Math.random() < 0.35) this.sound("grow"); } };
    this.ui.setVisible(false);
    this.menu.show("main");
    // Toki: can cities be published here, and was the game opened to show one?
    onShareState((state) => { this.shareState = state; this.menu.redraw(); });
    onCreationOpened((id) => { void this.visit(id); });
    requestAnimationFrame((now) => this.loop(now));
  }

  get playing() { return this.slot !== 0; }
  get visiting() { return this.slot === VISIT; }

  /** The town behind the start menu: a copy of the player's last one, or the show town that comes with the game. */
  private show: { slot: number; city: City } | null = null;
  private showing = false;
  home() {
    const last = listSlots().sort((a, b) => b.savedAt - a.savedAt)[0]?.slot ?? 0;
    if (this.playing || (this.showing && this.show?.slot === last)) return;
    const put = (city: City) => {
      this.show = { slot: last, city };
      if (this.playing || !this.menu.atHome) return;
      this.showing = true;
      this.city = city;
      this.view.setCity(city);
      this.view.guide.set(city, null, null);
      this.look(city, 270);
      this.view.goal.pitch = 0.5;
      this.view.cam = { ...this.view.goal };
      this.auto.pause(3);
      requestAnimationFrame(() => this.view.canvas.classList.remove("wait"));
    };
    if (this.show?.slot === last) { put(this.show.city); return; }
    const own = last ? loadCity(last) : null;
    if (own) { put(own); return; }
    fetch("./showtown.txt").then((r) => (r.ok ? r.text() : Promise.reject(new Error("no show town")))).then((text) => unpackCity(text))
      .then((city) => { for (let i = 0; i < 90; i++) city.step(0.25); city.hours = Math.floor(city.hours / 24) * 24 + 17.3; Object.assign(city.weather, { sky: "clear", cloud: 0.1, rain: 0, fog: 0, left: 14 }); put(city); })
      .catch(() => this.view.canvas.classList.remove("wait"));
  }
  /** Looks at the middle of what is built. */
  private look(city: City, dist: number) {
    let x = 0, z = 0, n = 0;
    for (const lot of city.lots.lots.values()) if (lot.kind) { x += lot.x; z += lot.z; n++; }
    if (n) this.view.focus(x / n, z / n, dist, true);
  }
  /** The last picture of a saved city, for the list of cities. */
  shot(slot: number) { try { return localStorage.getItem(SHOT_KEY + slot) ?? ""; } catch { return ""; } }
  private takeShot() {
    if (this.slot <= 0) return;
    try { localStorage.setItem(SHOT_KEY + this.slot, this.view.snapshot(240, 135)); } catch { /* no room: the list shows a drawing */ }
  }

  /** An empty map to look at behind the menu. */
  private backdrop(seed: number, size: MapSize): City {
    return new City({ name: "", seed, size, mode: "chill" });
  }

  private attach(city: City, slot: number) {
    this.showing = false;
    this.show = null;
    this.view.canvas.classList.remove("wait");
    this.city = city;
    this.slot = slot;
    this.auto.pause(4);
    city.onAchievement = (id) => {
      sendAchievement(id);
      // One fanfare, even when several come at once.
      if (performance.now() - this.lastFanfare > 1500) this.sound("achievement");
      this.lastFanfare = performance.now();
      if (!insideToki) {
        const a = achievementInfo(id, this.settings.lang);
        this.ui.achievement(a.name, a.icon);
      }
    };
    city.onScore = (board, value) => sendScore(board, value);
    city.onEvent = (name) => {
      sendEvent(name);
      if (name === "guide-done" || name === "guide-skipped") {
        this.guided = true;
        try { localStorage.setItem(GUIDED_KEY, "1"); } catch { /* storage is off */ }
      }
    };
    this.view.setCity(city);
    this.tools.set({ t: "inspect" });
    this.ui.rebuild();
    this.speed = 1;
    this.saveClock = 0;
  }

  // ------------------------------------------------------------------ menu

  preview(seed: number, size: MapSize) {
    this.showing = false;
    this.view.canvas.classList.remove("wait");
    if (this.playing) this.saveNow(true);
    this.slot = 0;
    this.city = this.backdrop(seed, size);
    this.view.setCity(this.city);
    this.view.guide.set(this.city, null, null);
    this.ui.setVisible(false);
  }

  startNew(opts: CityOptions, guide = false) {
    const slot = freeSlot();
    if (!slot) { this.menu.show("load"); return; }
    const city = new City(opts);
    if (guide && opts.mode !== "chill") city.guide = 0;
    this.attach(city, slot);
    sendEvent("city-founded");
    // Start the view at the highway, where the first road will go (the guide has already looked at its own spot).
    const segs = [...this.city.roads.segs.values()];
    const mid = segs[Math.floor(segs.length / 2)];
    if (city.guide < 0 && mid) this.view.focus(mid.px[0], mid.pz[0], 330, true);
    this.saveNow(true);
    this.enter();
    if (city.guide >= 0) this.ui.guide.relook();
    this.view.cam = { ...this.view.goal };
  }

  /** Players who had cities before the guide came get it offered once on the menu. */
  get offerGuide() { return !this.guided && !this.offered; }
  answerOffer(yes: boolean) {
    this.offered = true;
    try { localStorage.setItem(OFFER_KEY, "1"); } catch { /* storage is off */ }
    if (!yes) { this.menu.redraw(); return; }
    if (freeSlot()) this.startGuided();
    else { this.ui.toast("new.noSlot", "warn"); this.menu.show("load"); }
  }

  /** The big button for new players: a guided town with sensible defaults, no questions asked. */
  startGuided() {
    const seed = Math.floor(Math.random() * 900000) + 100000;
    this.startNew({ name: NAMES[Math.floor(Math.random() * NAMES.length)], seed, size: "medium", mode: "normal" }, true);
  }

  /** Opens a city someone published on Toki, as a copy to look at and build on. */
  async visit(id: string) {
    try {
      const c = await getCity(id);
      if (!c.data) throw Object.assign(new Error("no data"), { code: "gone" });
      const city = await unpackCity(c.data, id);
      if (c.name) city.name = c.name.slice(0, 40);
      if (this.playing) this.saveNow(true);
      this.attach(city, VISIT);
      this.look(city, 480);
      this.enter();
      sendEvent("city-visited");
      this.ui.toast("toki.visiting", "info", { name: city.name });
    } catch (err) {
      const code = (err as { code?: string }).code;
      this.ui.toast(code ? errorKey(err) : "err.broken", "bad");
    }
  }

  /** Keeps the city being visited as one of the player's own. */
  keepCopy() {
    if (!this.visiting) return;
    const slot = freeSlot();
    if (!slot) { this.ui.toast("toki.noSlot", "warn"); this.menu.show("load"); return; }
    this.slot = slot;
    this.saveNow(true);
    this.ui.toast("toki.kept", "good");
    this.sound("notify");
    this.menu.redraw();
  }

  cityName() { return this.city.name; }
  picture() { return this.view.snapshot(480, 270); }

  /** Publishes the open city on Toki. Resolves to "" or the text key of what went wrong. */
  async publish(name: string): Promise<string> {
    try {
      const data = await packCity(this.city);
      if (data.length > SHARE_LIMIT) return "err.too_big";
      await shareCity(name, data, this.picture(), this.city.from || null);
      sendEvent("city-shared");
      sendAchievement("shared");
      this.ui.toast("toki.published", "good", { name });
      this.sound("achievement");
      return "";
    } catch (err) {
      return errorKey(err);
    }
  }

  load(slot: number) {
    if (this.playing) this.saveNow(true);
    const city = loadCity(slot);
    if (!city) { this.ui.toast("note.saveError", "bad"); return; }
    // Coming from its copy behind the menu, the camera glides over to the town.
    const from = this.showing && this.show?.slot === slot ? { ...this.view.cam } : null;
    this.attach(city, slot);
    this.look(city, 420);
    if (from) this.view.cam = from;
    this.enter();
    if (city.guide >= 0) { this.ui.guide.relook(); this.view.cam = { ...this.view.goal }; }
    this.ui.toast("note.welcomeBack", "info", { name: city.name });
  }

  remove(slot: number) {
    deleteCity(slot);
    try { localStorage.removeItem(SHOT_KEY + slot); } catch { /* storage is off */ }
    if (this.show?.slot === slot) this.show = null;
    if (slot === this.slot) {
      this.slot = 0;
      this.preview(this.city.seed, this.city.size);
    }
  }

  private enter() {
    this.menu.hide();
    this.ui.setVisible(true);
    this.controls.blocked = false;
  }
  resume() { if (this.playing) this.enter(); }
  save() { this.saveNow(); this.resume(); }
  click() { this.sound("click"); }
  openPanel(name: "options" | "help") { this.ui.panels.open(name); }

  openMenu() {
    this.sound("open");
    if (this.playing) { this.saveNow(true); this.takeShot(); }
    this.ui.panels.close();
    this.ui.setVisible(false);
    this.controls.blocked = true;
    this.menu.show("main");
  }

  private escape() {
    if (this.ui.modalOpen) { this.ui.closeModal(); return; }
    if (this.ui.panels.current) { this.ui.panels.close(); return; }
    if (this.ui.closeMenus()) return;
    if (this.menu.open) { if (this.playing) this.resume(); return; }
    if (!this.tools.cancel()) this.openMenu();
  }

  private key(k: string) {
    if (this.menu.open) return;
    if (k === " ") this.setSpeed(this.speed ? 0 : 1);
    else if (k === "1") this.setSpeed(1);
    else if (k === "2") this.setSpeed(2);
    else if (k === "3") this.setSpeed(4);
    else if (k === "b") this.tools.set({ t: "bulldoze" });
    else if (k === "Enter") this.tools.yes();
  }

  // ------------------------------------------------------------------ what the tools and the interface ask for

  setSpeed(n: number) { this.speed = n; }
  sound(name: Sfx) { this.audio.play(name); }
  toast(key: string, tone: Tone, args?: Record<string, string | number>) { this.ui.toast(key, tone, args); }
  inspect(target: { lot?: Lot; seg?: RSeg } | null) { this.ui.inspect(target); }
  confirm(key: string, args: Record<string, string | number>, yes: () => void) { this.ui.confirm(key, args, yes); }
  hintChanged() { this.ui?.hintChanged(); }
  toolChanged() { this.ui?.toolChanged(); }
  spent(cost: number, at: { x: number; y: number; z: number }) { this.ui.spent(cost, at); }

  felt(what: "road" | "place" | "gone", at: { x: number; z: number }, w: number, d: number) {
    this.view.dust(at.x, at.z, w, d, what === "road" ? 0.45 : 1.4);
    if (what !== "road") this.view.shake(what === "place" ? 0.55 : 0.7);
    this.buzz(what === "road" ? 12 : what === "place" ? 22 : [18, 40, 26]);
  }
  /** A short buzz of the phone, for players who use a finger. */
  buzz(pattern: number | number[]) {
    if (!this.settings.rumble || !this.touch) return;
    try { navigator.vibrate?.(pattern); } catch { /* not allowed here */ }
  }
  /** A new milestone: paper and fireworks over the town. */
  celebrate() { this.view.celebrate(true); this.buzz([30, 60, 30, 60, 80]); }

  saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* storage is off */ }
    this.applySettings();
  }

  private applySettings() {
    const s = this.settings;
    this.audio.setVolume(s.sfx, s.ambience);
    this.view.dayNight = s.dayNight;
    // The battery saver also keeps the graphics simple (the player's own choice comes back when it is off).
    const quality = s.saver ? "low" : s.quality === "auto" ? this.auto.level : s.quality;
    if (this.view.quality !== quality) { this.view.setQuality(quality); this.auto.pause(); }
    const key = s.lang;
    if (key !== this.applied) {
      const first = this.applied === "";
      this.applied = key;
      setLang(s.lang);
      if (!first) {
        const panel = this.ui.panels.current;
        this.ui.rebuild();
        this.menu.redraw();
        if (panel === "options") this.ui.panels.open("options");
      }
    }
  }

  saveNow(quiet = false) {
    if (!this.playing || this.visiting) return;
    const why = saveCity(this.city, this.slot);
    if (why) this.ui.toast(why === "full" ? "note.saveFull" : "note.saveError", "bad");
    else if (!quiet) { this.ui.toast("note.saved", "good"); this.sound("notify"); }
  }

  // ------------------------------------------------------------------ the loop

  private resize() {
    this.view.resize(window.innerWidth, window.innerHeight);
  }

  private ambience(dt: number) {
    const city = this.city, W = city.weather, v = this.view;
    const near = Math.min(1, 520 / Math.max(120, v.cam.dist));
    const big = Math.min(1, city.stats.pop / 15000);
    let cars = 0;
    for (const a of city.traffic.agents) if (Math.abs(a.x - v.cam.x) + Math.abs(a.z - v.cam.z) < v.cam.dist * 0.9 + 80) cars++;
    const playing = this.playing && !this.menu.open;
    this.audio.ambience({
      traffic: playing ? Math.min(1, cars / 40) * near : 0,
      city: playing ? big * (1 - near * 0.5) : 0,
      nature: (1 - v.night) * (1 - big * 0.7) * (1 - W.rain) * 0.8,
      night: v.night * (1 - W.rain) * (W.season === 3 ? 0.1 : 0.7),
      rain: W.snowing ? 0 : W.rain,
      wind: Math.max(0, W.wind - 0.75) * 1.3 + (W.snowing ? 0.2 : 0),
      fire: playing && city.disasters.fires.size ? 0.8 * near : 0,
    });
    // Thunder and lightning in a storm.
    if (W.sky === "storm" && playing) {
      this.thunder -= dt;
      if (this.thunder <= 0) {
        this.thunder = 5 + Math.random() * 9;
        this.view.lightning();
        this.sound("thunder");
      }
    }
  }

  private loop(now: number) {
    // Saving the battery: at most 30 pictures a second.
    if (this.settings.saver && now - this.last < 1000 / 31) {
      requestAnimationFrame((n) => this.loop(n));
      return;
    }
    if (this.settings.quality === "auto" && !this.settings.saver && this.auto.measure((now - this.last) / 1000)) this.applySettings();
    const dt = Math.max(0, Math.min(0.1, (now - this.last) / 1000));
    this.last = now;
    const inMenu = this.menu.open;
    const paused = inMenu || this.ui.modalOpen || this.ui.popupOpen;
    if (!paused && this.playing && this.speed > 0) this.city.step(dt * this.speed);
    if (inMenu && !this.playing) {
      // The town behind the menu lives on, and turns slowly.
      if (this.showing) this.city.step(dt);
      if (!this.view.calm) this.view.goal.yaw += dt * 0.035;
    }
    // Room for the menu: the town moves over to the free side of the screen.
    const wide = innerWidth >= 760;
    this.view.aside.x = inMenu && wide ? Math.min(0.42, 420 / innerWidth) : 0;
    this.view.aside.y = inMenu && !wide && innerHeight > 560 ? 0.42 : 0;
    this.controls.frame(dt);
    this.tools.frame();
    this.view.busy = this.playing && !inMenu && this.tools.tool.t !== "inspect";
    this.view.frame(dt);
    this.ui.frame();
    this.uiClock += dt;
    if (this.uiClock > 0.25) {
      this.uiClock = 0;
      if (this.playing) this.ui.update();
      if (this.city.over && !this.city.count.overShown) {
        this.city.count.overShown = 1;
        this.ui.toast("note.bankrupt", "bad");
      }
    }
    this.soundClock += dt;
    if (this.soundClock > 0.4) { this.ambience(this.soundClock); this.soundClock = 0; }
    if (this.playing && !paused) {
      this.saveClock += dt;
      if (this.saveClock > 60) { this.saveClock = 0; this.saveNow(true); }
    }
    requestAnimationFrame((n) => this.loop(n));
  }
}

if (new URLSearchParams(location.search).get("record") === "1") {
  // Recording mode for promo videos: a city with no interface (see record.ts).
  void import("./record").then((m) => m.startRecording());
} else {
  const game = new Game();
  (window as unknown as { blocktown: Game }).blocktown = game;
  // Shown in the title of the page while a city is open.
  setInterval(() => { document.title = game.playing ? `${game.city.name} · ${t("game.name")}` : t("game.name"); }, 2000);
}
