// The menus: the start screen, founding a new city, the list of saved cities, cities shared on Toki.
import type { CityOptions } from "../sim/city";
import type { MapSize, Mode } from "../sim/defs";
import { SlotInfo, freeSlot, listSlots } from "../sim/save";
import { seedFromText } from "../sim/util";
import { Creation, ShareState, errorKey, listCities, reportCity, takeDownCity } from "../toki";
import { fill, h } from "./dom";
import { num, t } from "./i18n";
import { IconName, icon } from "./icons";

export interface MenuHost {
  /** Is a real city (not just the backdrop) loaded? */
  playing: boolean;
  resume(): void;
  startNew(opts: CityOptions, guide: boolean): void;
  /** One tap to a guided first town with sensible defaults. */
  startGuided(): void;
  load(slot: number): void;
  /** Is the city open a visit (a copy of a city from Toki that is not kept yet)? */
  visiting: boolean;
  keepCopy(): void;
  /** Opens a city from Toki as a copy. */
  visit(id: string): Promise<void>;
  /** Publishes the open city; resolves to "" or the text key of what went wrong. */
  publish(name: string): Promise<string>;
  /** A picture of the city for publishing. */
  picture(): string;
  cityName(): string;
  shareState: ShareState;
  /** Has the player finished (or skipped) the guide once? */
  guided: boolean;
  /** Should the menu offer the guided town once (to players who had cities before it came)? */
  offerGuide: boolean;
  answerOffer(yes: boolean): void;
  remove(slot: number): void;
  save(): void;
  preview(seed: number, size: MapSize): void;
  openPanel(name: "options" | "help"): void;
  confirm(key: string, args: Record<string, string | number>, yes: () => void): void;
  click(): void;
}

export const NAMES = ["Brookfield", "Maple Bay", "Stonebridge", "Lindenau", "Sonnental", "Riverton", "Pinecrest", "Kieselbach", "Oakhaven", "Windmere", "Blockheim", "Silverlake", "Falkenried", "Ambergate", "Rosenau", "Northpoint"];
const MODE_ICON: Record<Mode, IconName> = { chill: "palm", normal: "buildings", hard: "flame" };

type Screen = "main" | "new" | "load" | "toki" | "publish";

export class Menu {
  el = h("div", { class: "menu hidden" });
  private screen: Screen = "main";
  private draft = { name: "", mode: "normal" as Mode, size: "medium" as MapSize, seed: 0, guide: true };
  private shared: { list: "new" | "friends" | "mine"; items: Creation[]; next: string | null; loading: boolean; error: string; open: string; asked: number } =
    { list: "new", items: [], next: null, loading: false, error: "", open: "", asked: 0 };
  private pub = { name: "", picture: "", busy: false, error: "" };

  constructor(readonly host: MenuHost) {}

  get open() { return !this.el.classList.contains("hidden"); }
  show(screen: Screen = "main") {
    this.screen = screen;
    this.el.classList.remove("hidden");
    if (screen === "toki") this.loadShared(this.shared.list, true);
    if (screen === "publish") this.pub = { name: this.host.cityName().slice(0, 40), picture: this.host.picture(), busy: false, error: "" };
    this.draw();
  }
  hide() { this.el.classList.add("hidden"); }
  redraw() { if (this.open) this.draw(); }

  private button(label: string, act: () => void, cls = "", ico?: IconName): HTMLElement {
    return h("button", { class: "menu-btn-big " + cls, onclick: () => { this.host.click(); act(); } },
      ico ? icon(ico, "mi") : null, h("span", { class: "ml" }, label));
  }

  private draw() {
    if (this.screen === "new") return this.drawNew();
    if (this.screen === "load") return this.drawLoad();
    if (this.screen === "toki") return this.drawShared();
    if (this.screen === "publish") return this.drawPublish();
    const host = this.host, slots = listSlots().sort((a, b) => b.savedAt - a.savedAt);
    const items: HTMLElement[] = [];
    if (host.playing) {
      items.push(this.button(t("menu.resume"), () => host.resume(), "primary hero", "play"));
      if (host.visiting) items.push(this.button(t("menu.keep"), () => host.keepCopy(), "", "copy"));
      else items.push(this.button(t("menu.save"), () => host.save(), "", "save"));
      if (host.shareState === "ready") items.push(this.button(t("menu.publish"), () => this.show("publish"), "", "upload"));
    } else if (slots.length) {
      items.push(this.button(`${t("menu.continue")}: ${slots[0].name}`, () => host.load(slots[0].slot), "primary hero", "play"));
    }
    // A first-time player gets one big button that goes straight into a guided town.
    if (!host.playing && !slots.length) items.push(this.button(t("menu.start"), () => { if (freeSlot()) host.startGuided(); else this.show("load"); }, "primary hero", "play"));
    items.push(this.button(t("menu.new"), () => this.startDraft(), "", "plus"));
    if (slots.length) items.push(this.button(t("menu.load"), () => this.show("load"), "", "folder"));
    if (host.shareState !== "off") items.push(this.button(t("menu.toki"), () => this.show("toki"), "", "globe"));
    items.push(this.button(t("menu.options"), () => host.openPanel("options"), "", "settings"));
    items.push(this.button(t("menu.help"), () => host.openPanel("help"), "", "book"));
    if (document.fullscreenEnabled) items.push(this.button(t("menu.fullscreen"), () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => {}); }, "", "maximize"));
    // Once, for players who already had cities when the guided town came: try it or not, then never again.
    const offer = !host.playing && slots.length && host.offerGuide
      ? h("div", { class: "offer" }, h("b", null, icon("sparkles"), t("offer.title")), h("p", null, t("offer.text")),
        h("div", { class: "row" },
          h("button", { class: "primary", onclick: () => { host.click(); host.answerOffer(true); } }, t("offer.try")),
          h("button", { onclick: () => { host.click(); host.answerOffer(false); } }, t("offer.no"))))
      : null;
    fill(this.el, h("div", { class: "menu-card main" },
      h("div", { class: "logo" }, h("span", { class: "blocks" }, h("i"), h("i"), h("i")), h("div", null, h("h1", null, t("game.name")), h("p", null, t("game.tagline")))),
      offer,
      h("div", { class: "menu-list" }, ...items)));
  }

  private startDraft() {
    if (!freeSlot()) { this.show("load"); return; }
    this.draft = { name: NAMES[Math.floor(Math.random() * NAMES.length)], mode: "normal", size: "medium", seed: Math.floor(Math.random() * 900000) + 100000, guide: !this.host.guided };
    this.host.preview(this.draft.seed, this.draft.size);
    this.show("new");
  }

  private drawNew() {
    const d = this.draft, host = this.host;
    const name = h("input", { type: "text", maxLength: 24, value: d.name, "aria-label": t("new.name") });
    name.addEventListener("input", () => { d.name = name.value; });
    const seed = h("input", { type: "text", maxLength: 16, value: String(d.seed), "aria-label": t("new.seed") });
    seed.addEventListener("change", () => { d.seed = seedFromText(seed.value || "0"); host.preview(d.seed, d.size); });
    const pick = <T extends string>(options: T[], current: T, label: (o: T) => HTMLElement | string, set: (o: T) => void, cls: string) =>
      h("div", { class: "pick " + cls }, ...options.map((o) => h("button", { class: o === current ? "on" : "", onclick: () => { host.click(); set(o); this.draw(); } }, label(o))));
    fill(this.el, h("div", { class: "menu-card wide new" },
      h("h2", null, t("new.title")),
      h("div", { class: "cols" },
        h("div", { class: "col" },
          h("label", { class: "field" }, h("span", null, t("new.name")), name),
          h("div", { class: "field" }, h("span", null, t("new.size")),
            pick<MapSize>(["small", "medium", "large"], d.size, (s) => t("size." + s), (s) => { d.size = s; host.preview(d.seed, d.size); }, "sizes")),
          h("label", { class: "field" }, h("span", null, t("new.seed")),
            h("div", { class: "seed" }, seed, h("button", { onclick: () => { host.click(); d.seed = Math.floor(Math.random() * 900000) + 100000; host.preview(d.seed, d.size); this.draw(); } }, icon("dice"), t("new.roll"))),
            h("small", null, t("new.seedHint"))),
          d.mode === "chill" ? null : this.guideToggle()),
        h("div", { class: "col" },
          h("div", { class: "field" }, h("span", null, t("new.mode")),
            pick<Mode>(["chill", "normal", "hard"], d.mode, (m) => h("span", null, h("b", null, icon(MODE_ICON[m], "mode-ic"), t("mode." + m)), h("small", null, t("mode." + m + ".d"))), (m) => { d.mode = m; }, "modes")))),
      h("div", { class: "row" },
        this.button(t("new.start"), () => host.startNew({ name: d.name.trim() || NAMES[0], mode: d.mode, size: d.size, seed: d.seed }, d.guide && d.mode !== "chill"), "primary"),
        this.button(t("ui.back"), () => this.show("main")))));
  }

  // ------------------------------------------------------------------ cities on Toki

  private loadShared(list: "new" | "friends" | "mine", fresh: boolean) {
    const S = this.shared;
    if (fresh) { S.list = list; S.items = []; S.next = null; S.error = ""; S.open = ""; }
    S.loading = true;
    const asked = ++S.asked;
    listCities(list, fresh ? null : S.next).then((r) => {
      if (asked !== S.asked) return;
      S.items.push(...(r.items ?? []));
      S.next = r.next ?? null;
      S.loading = false;
      if (this.screen === "toki") this.draw();
    }).catch((err) => {
      if (asked !== S.asked) return;
      S.loading = false;
      S.error = errorKey(err);
      if (this.screen === "toki") this.draw();
    });
  }

  private drawShared() {
    const S = this.shared, host = this.host;
    const lists: ("new" | "friends" | "mine")[] = host.shareState === "ready" ? ["new", "friends", "mine"] : ["new"];
    const tabs = h("div", { class: "pick tabs" }, ...lists.map((l) => h("button", { class: l === S.list ? "on" : "", onclick: () => { host.click(); this.loadShared(l, true); this.draw(); } }, t("toki." + l))));
    const card = (c: Creation) => {
      const open = S.open === c.id;
      const actions = open ? h("div", { class: "c-act" },
        h("button", { class: "primary", onclick: () => { host.click(); void host.visit(c.id); } }, icon("play"), t("toki.visit")),
        c.mine
          ? h("button", { class: "danger", onclick: () => host.confirm("toki.confirmTakeDown", { name: c.name }, () => {
            takeDownCity(c.id).then(() => { S.items = S.items.filter((x) => x.id !== c.id); S.error = "toki.takenDown"; this.draw(); }).catch((err) => { S.error = errorKey(err); this.draw(); });
          }) }, icon("trash"), t("toki.takeDown"))
          : h("button", { onclick: () => { reportCity(c.id).then((yes) => { if (yes) { S.error = "toki.reported"; this.draw(); } }).catch((err) => { S.error = errorKey(err); this.draw(); }); } }, icon("flag"), t("toki.report"))) : null;
      return h("div", { class: "c-card" + (open ? " open" : "") },
        h("button", { class: "c-main", onclick: () => { host.click(); S.open = open ? "" : c.id; this.draw(); } },
          c.picture ? h("img", { src: c.picture, alt: "", loading: "lazy" }) : h("span", { class: "c-pic" }, icon("buildings")),
          h("span", { class: "c-txt" }, h("b", null, c.name), h("small", null, t("toki.by", { name: c.by || "?" })))),
        actions);
    };
    const body: (HTMLElement | null)[] = [];
    if (S.items.length) body.push(h("div", { class: "c-grid" }, ...S.items.map(card)));
    else if (!S.loading && !S.error) body.push(h("p", { class: "note" }, t(S.list === "mine" ? "toki.emptyMine" : "toki.empty")));
    if (S.loading) body.push(h("p", { class: "note" }, t("toki.loading")));
    if (S.error) body.push(h("p", { class: S.error.startsWith("err.") ? "alert" : "note" }, t(S.error)));
    if (host.shareState === "login") body.push(h("p", { class: "note" }, t("toki.login")));
    fill(this.el, h("div", { class: "menu-card wide toki" },
      h("h2", null, t("menu.toki")), tabs,
      h("div", { class: "c-list" }, ...body),
      h("div", { class: "row" },
        S.next && !S.loading ? this.button(t("toki.more"), () => this.loadShared(S.list, false)) : null,
        this.button(t("ui.back"), () => this.show("main")))));
    // Keep the buttons of the city just opened in sight.
    this.el.querySelector(".c-card.open .c-act")?.scrollIntoView({ block: "nearest" });
  }

  private drawPublish() {
    const P = this.pub, host = this.host;
    const name = h("input", { type: "text", maxLength: 40, value: P.name, "aria-label": t("toki.name") });
    name.addEventListener("input", () => { P.name = name.value; });
    const go = () => {
      const n = P.name.trim();
      if (!n || P.busy) return;
      P.busy = true; P.error = "";
      this.draw();
      host.publish(n).then((why) => {
        P.busy = false;
        if (why) { P.error = why; this.draw(); } else this.show("main");
      });
    };
    fill(this.el, h("div", { class: "menu-card wide publish" },
      h("h2", null, t("toki.publishTitle")),
      P.picture ? h("img", { class: "pub-pic", src: P.picture, alt: "" }) : null,
      h("label", { class: "field" }, h("span", null, t("toki.name")), name),
      h("p", { class: "note" }, t("toki.publishNote")),
      P.error ? h("p", { class: "alert" }, t(P.error)) : null,
      h("div", { class: "row" },
        this.button(P.busy ? t("toki.publishing") : t("toki.publish"), go, "primary" + (P.busy ? " busy" : ""), "upload"),
        this.button(t("ui.back"), () => this.show("main")))));
  }

  /** Whether the new city starts with the guided first steps (not in chill mode). */
  private guideToggle(): HTMLElement {
    const d = this.draft;
    const input = h("input", { type: "checkbox", checked: d.guide, "aria-label": t("new.guideOn") });
    input.addEventListener("change", () => { d.guide = input.checked; this.host.click(); });
    return h("label", { class: "toggle guide-toggle" }, h("span", null, t("new.guideOn")), input);
  }

  private drawLoad() {
    const host = this.host, slots = listSlots().sort((a, b) => b.savedAt - a.savedAt);
    const card = (s: SlotInfo) => h("div", { class: "slot" },
      h("div", null, h("b", null, s.name), h("small", null, t("load.info", { pop: num(s.pop), day: s.day + 1, mode: t("mode." + s.mode) }))),
      h("button", { class: "primary", onclick: () => { host.click(); host.load(s.slot); } }, t("load.play")),
      h("button", { class: "danger", title: t("load.delete"), "aria-label": t("load.delete"), onclick: () => host.confirm("confirm.deleteCity", { name: s.name }, () => { host.remove(s.slot); this.draw(); }) }, icon("trash")));
    fill(this.el, h("div", { class: "menu-card wide" },
      h("h2", null, t("load.title")),
      ...(slots.length ? slots.map(card) : [h("p", { class: "note" }, t("load.empty"))]),
      !freeSlot() ? h("p", { class: "note" }, t("new.noSlot")) : null,
      h("div", { class: "row" }, freeSlot() ? this.button(t("menu.new"), () => this.startDraft()) : null, this.button(t("ui.back"), () => this.show("main")))));
  }
}
