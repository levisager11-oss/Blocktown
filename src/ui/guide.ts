// The card of the guided first town: what to do next, a reward for each step, and marks on the map.
import { Kind, Zone } from "../sim/defs";
import type { City } from "../sim/city";
import type { Box } from "../sim/geom";
import { GUIDE_REWARD, GUIDE_STEPS, GuidePlan, GuideStep, guidePlan, guidePowerSpot, guideProgress, guideSideStreet, guideStep } from "../sim/guide";
import { fill, h } from "./dom";
import { money, t } from "./i18n";
import { icon } from "./icons";
import type { UI } from "./ui";

/** Steps whose progress bar means something (the others are done in one go). */
const PARTIAL: GuideStep[] = ["homes", "jobs", "hamlet", "water"];

export class GuideCard {
  el = h("div", { class: "guide hidden" });
  private city: City | null = null;
  private shown = -2;
  private plan: GuidePlan | null = null;
  private bar = h("i");
  private doneUntil = 0;
  private finishedUntil = 0;
  private timer = 0;
  private markKey = "";
  private power: Box | null = null;
  private side: { ax: number; az: number; bx: number; bz: number } | null = null;
  /** Where the camera was sent the last time the guide looked at its marks. */
  private looked: { x: number; z: number; dist: number } | null = null;

  /** A finger or button is down: changing the tool now would turn the end of a drag into something else. */
  private pressed = false;
  private later: (() => void) | null = null;

  constructor(readonly ui: UI) {
    window.addEventListener("pointerdown", () => { this.pressed = true; }, { capture: true });
    const up = () => {
      this.pressed = false;
      const f = this.later;
      this.later = null;
      if (f) setTimeout(f, 60);
    };
    window.addEventListener("pointerup", up, { capture: true });
    window.addEventListener("pointercancel", up, { capture: true });
  }

  /** Is the card on screen (the advisor makes room for it)? */
  get open() { return !this.el.classList.contains("hidden"); }

  /** A few times a second. */
  update() {
    const city = this.ui.city;
    if (city !== this.city) {
      this.city = city;
      this.shown = -2;
      this.plan = city.guide >= 0 ? guidePlan(city) : null;
      this.doneUntil = this.finishedUntil = 0;
      this.markKey = "";
    }
    if (city.guide !== this.shown) {
      const before = this.shown;
      this.shown = city.guide;
      if (before >= 0) this.celebrate(GUIDE_STEPS[before], city.guide < 0);
      else this.draw();
      if (city.guide >= 0) this.enter(before === -2);
    }
    const step = guideStep(city);
    if (step && PARTIAL.includes(step)) this.bar.style.width = Math.round(guideProgress(city, step) * 100) + "%";
    this.marks();
  }

  /** A new step begins: pick the tool it needs (and on the first step, look at where the street goes). */
  private enter(first: boolean) {
    const step = guideStep(this.ui.city);
    if (!step) return;
    // Steps with marks on the map also move the camera to them.
    const go = () => {
      if (guideStep(this.ui.city) !== step) return;
      this.choose(step);
      if (first || step === "road" || step === "power" || step === "street") this.look(step);
    };
    if (this.pressed) this.later = go; else go();
    if (step === "hamlet" && this.ui.game.speed === 1) this.ui.game.setSpeed(2);
  }

  private choose(step: GuideStep) {
    const ui = this.ui;
    if (step === "road" || step === "street") ui.choose("roads");
    else if (step === "homes" || step === "hamlet") ui.choose("zones", { t: "zone", zone: Zone.ResLow });
    else if (step === "jobs") ui.choose("zones", { t: "zone", zone: Zone.ComLow });
    else if (step === "power") ui.choose("power", { t: "place", kind: Kind.Wind });
    else if (step === "water") ui.choose("water", { t: "place", kind: Kind.Tower });
    else if (step === "park") ui.choose("parks", { t: "place", kind: Kind.Park });
  }

  /** Moves the camera to where the step happens, clear of the card and the tools. */
  private look(step: GuideStep) {
    const view = this.ui.game.view, p = this.plan;
    this.markKey = "";
    this.marks();
    const pts: { x: number; z: number }[] = [];
    if (step === "road" && p) pts.push({ x: p.ax, z: p.az }, { x: p.bx, z: p.bz });
    else if (step === "power" && this.power) pts.push({ x: this.power.x, z: this.power.z }, ...(p ? [{ x: p.ax, z: p.az }] : []));
    else if ((step === "street" || step === "hamlet") && this.side) pts.push({ x: this.side.ax, z: this.side.az }, { x: this.side.bx, z: this.side.bz });
    else if (p) pts.push({ x: p.ax, z: p.az }, { x: p.bx, z: p.bz });
    if (!pts.length) return;
    const { top, bottom, left, right } = this.ui.freeArea();
    // On a short screen (a phone on its side, Toki's small box) the strip of map left between the bars is narrow:
    // keep smaller margins, or the marks would be pushed under the bars.
    const m = innerHeight < 480 ? 10 : 34;
    view.fit(pts, top + m + 6, bottom + m, left ? left + m : 0, right ? right + m : 0);
    this.looked = { x: view.goal.x, z: view.goal.z, dist: view.goal.dist };
  }

  /** Looks at the current step again (once the interface is on screen and its size is known). */
  relook() {
    const step = guideStep(this.ui.city);
    if (step) this.look(step);
  }

  private skip() {
    this.ui.confirm("guide.skipConfirm", {}, () => {
      const city = this.ui.city;
      city.guide = -1;
      this.shown = -1;
      city.onEvent("guide-skipped");
      this.draw();
    });
  }

  private celebrate(step: GuideStep, finished: boolean) {
    const game = this.ui.game, reward = this.ui.city.chill ? 0 : GUIDE_REWARD[step];
    game.sound("step");
    this.doneUntil = performance.now() + 1700;
    if (finished) this.finishedUntil = this.doneUntil + 9000;
    const coins = h("span", { class: "coins" }, ...[0, 1, 2, 3, 4, 5].map((i) => {
      const el = h("i", null, icon("coins"));
      el.style.setProperty("--i", String(i));
      return el;
    }));
    fill(this.el, h("div", { class: "g-done" }, icon("check", "g-check"), h("b", null, t("guide.done")), reward ? h("span", { class: "g-money" }, t("guide.reward", { reward: money(reward) })) : null, coins));
    this.el.className = "guide done";
    this.ui.bump("money");
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.draw();
      // The next step looked at its marks while the short "done" card was up; the step's card is taller (on a
      // small screen that matters), so look again, unless the player has moved the camera since.
      const step = guideStep(this.ui.city), g = this.ui.game.view.goal, l = this.looked;
      if (step && (step === "power" || step === "street") && l && Math.hypot(g.x - l.x, g.z - l.z) < 1 && Math.abs(g.dist - l.dist) < 1) this.look(step);
    }, 1750);
  }

  private draw() {
    const city = this.ui.city, step = guideStep(city), now = performance.now();
    if (now < this.doneUntil) return;
    if (!step) {
      if (now < this.finishedUntil) {
        this.el.className = "guide finished";
        fill(this.el,
          h("div", { class: "g-head" }, icon("trophy", "g-ico"), h("span", null, t("guide.title")),
            h("button", { class: "x", title: t("ui.close"), "aria-label": t("ui.close"), onclick: () => { this.finishedUntil = 0; this.draw(); } }, icon("x"))),
          h("p", null, t("guide.finished")),
          h("div", { class: "g-row" }, h("button", { class: "primary", onclick: () => { this.ui.game.sound("click"); this.finishedUntil = 0; this.draw(); this.ui.panels.open("goals"); } }, icon("target"), t("panel.goals"))));
        clearTimeout(this.timer);
        this.timer = window.setTimeout(() => this.draw(), this.finishedUntil - now + 50);
      } else {
        this.el.className = "guide hidden";
        clear(this.el);
      }
      this.ui.root.classList.remove("one-tool");
      this.ui.guideChanged();
      return;
    }
    const n = GUIDE_STEPS.indexOf(step), reward = city.chill ? 0 : GUIDE_REWARD[step];
    // Steps where the guide picks the one tool needed (on tiny screens the row of choices then makes room for the map).
    this.ui.root.classList.toggle("one-tool", step !== "jobs" && step !== "water");
    this.bar = h("i");
    this.el.className = "guide";
    fill(this.el,
      h("div", { class: "g-head" },
        h("span", { class: "g-dots" }, ...GUIDE_STEPS.map((_, i) => h("i", { class: i < n ? "on" : i === n ? "now" : "" }))),
        h("span", { class: "g-step" }, t("guide.step", { n: n + 1, all: GUIDE_STEPS.length })),
        reward ? h("span", { class: "g-reward" }, icon("coins"), t("guide.reward", { reward: money(reward) })) : null,
        h("button", { class: "x", title: t("guide.skip"), "aria-label": t("guide.skip"), onclick: () => this.skip() }, icon("x"))),
      h("p", null, t("guide." + step, { n: 120 })),
      PARTIAL.includes(step) ? h("div", { class: "track" }, this.bar) : null,
      h("div", { class: "g-row" }, h("button", { class: "primary", title: t("guide.show"), "aria-label": t("guide.show"), onclick: () => { this.ui.game.sound("click"); this.choose(step); this.look(step); } }, icon("pin"), h("span", null, t("guide.show")))));
    this.bar.style.width = Math.round(guideProgress(city, step) * 100) + "%";
    this.ui.guideChanged();
  }

  /** The marks on the map: the street to draw, or the spot for the wind turbine. */
  private marks() {
    const city = this.ui.city, view = this.ui.game.view, step = guideStep(city);
    const key = (step ?? "-") + ":" + city.roads.version + ":" + city.zoneVersion + ":" + city.footprint;
    if (key === this.markKey) return;
    this.markKey = key;
    this.power = step === "power" ? guidePowerSpot(city, this.plan) : null;
    this.side = step === "street" || step === "hamlet" ? guideSideStreet(city, this.plan) : null;
    const p = this.plan;
    const road = step === "road" && p ? { ax: p.ax, az: p.az, bx: p.bx, bz: p.bz } : this.side;
    view.guide.set(city, road, this.power);
  }

  /** The menu or another city: no marks. */
  hideMarks(city: City) {
    this.markKey = "";
    this.ui.game.view.guide.set(city, null, null);
  }
}

function clear(el: HTMLElement) { while (el.firstChild) el.removeChild(el.firstChild); }
