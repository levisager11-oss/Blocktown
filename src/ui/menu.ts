// The menus: the start screen, founding a new city, the list of saved cities, cities shared on Toki.
import type { CityOptions } from "../sim/city";
import { MAP_SIZES, MapSize, Mode } from "../sim/defs";
import { MAX_SLOTS, SlotInfo, freeSlot, listSlots } from "../sim/save";
import { seedFromText } from "../sim/util";
import { Creation, ShareState, errorKey, listCities, reportCity, takeDownCity } from "../toki";
import { fill, h } from "./dom";
import { num, t } from "./i18n";
import { icon } from "./icons";
import { logoSvg } from "./logo";

export interface MenuHost {
  /** Is a real city (not just the backdrop) loaded? */
  playing: boolean;
  resume(): void;
  startNew(opts: CityOptions, guide: boolean): void;
  /** One tap to a guided first town with sensible defaults. */
  startGuided(): void;
  load(slot: number): void;
  /** Back to the town that stands behind the start menu (after looking at land for a new city). */
  home(): void;
  /** The last picture taken of a saved city, or "". */
  shot(slot: number): string;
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
const MODE_ICON: Record<Mode, string> = { chill: "sun", normal: "city", hard: "fire" };

/** How large the little boards for choosing a map size are drawn. */
const BOARD: Record<MapSize, number> = { small: 22, medium: 30, large: 39 };

type Screen = "main" | "new" | "load" | "toki" | "publish";

export class Menu {
  el = h("div", { class: "menu hidden" });
  private screen: Screen = "main";
  private draft = { name: "", mode: "normal" as Mode, size: "medium" as MapSize, seed: 0, guide: true };
  private shared: { list: "new" | "friends" | "mine"; items: Creation[]; next: string | null; loading: boolean; error: string; open: string; asked: number } =
    { list: "new", items: [], next: null, loading: false, error: "", open: "", asked: 0 };
  private pub = { name: "", picture: "", busy: false, error: "" };

  constructor(readonly host: MenuHost) { setInterval(() => { if (this.open) this.tick(); }, 5000); }

  get open() { return !this.el.classList.contains("hidden"); }
  /** Does the town behind the menu show (and not the land for a new city)? */
  get atHome() { return this.open && this.screen !== "new"; }
  show(screen: Screen = "main") {
    this.screen = screen;
    this.el.classList.remove("hidden");
    if (screen === "toki") this.loadShared(this.shared.list, true);
    if (screen === "publish") this.pub = { name: this.host.cityName().slice(0, 40), picture: this.host.picture(), busy: false, error: "" };
    this.draw();
  }
  hide() { this.el.classList.add("hidden"); }
  redraw() { if (this.open) this.draw(); }

  /** A line of the departure board. */
  private button(label: string, act: () => void, ic: string, sub = ""): HTMLElement {
    return h("button", { class: "dep", onclick: () => { this.host.click(); act(); } }, icon(ic), label, sub ? h("span", { class: "sub" }, sub) : null);
  }
  /** The first line: where to go now, with the town's name in split-flap letters. */
  private first(label: string, act: () => void, name = "", small = ""): HTMLElement {
    const short = name.length <= 14;
    return h("button", { class: "dep first", "aria-label": name ? `${label}: ${name}` : label, onclick: () => { this.host.click(); act(); } }, icon("play"),
      h("span", { class: "two" }, label,
        name ? (short ? h("span", { class: "flap" }, ...[...name].map((c, i) => h("i", { style: { "--i": String(i) } }, c === " " ? "\u00a0" : c))) : h("small", null, name)) : small ? h("small", null, small) : null));
  }

  private draw() {
    if (this.screen === "new") return this.drawNew();
    if (this.screen === "load") return this.drawLoad();
    if (this.screen === "toki") return this.drawShared();
    if (this.screen === "publish") return this.drawPublish();
    const host = this.host, slots = listSlots().sort((a, b) => b.savedAt - a.savedAt);
    if (!host.playing) host.home();
    const items: HTMLElement[] = [];
    if (host.playing) {
      items.push(this.first(t("menu.resume"), () => host.resume(), host.cityName()));
      if (host.visiting) items.push(this.button(t("menu.keep"), () => host.keepCopy(), "copy"));
      else items.push(this.button(t("menu.save"), () => host.save(), "save"));
      if (host.shareState === "ready") items.push(this.button(t("menu.publish"), () => this.show("publish"), "upload"));
    } else if (slots.length) {
      items.push(this.first(t("menu.continue"), () => host.load(slots[0].slot), slots[0].name));
    } else {
      // A first-time player gets one big button that goes straight into a guided town.
      items.push(this.first(t("menu.start"), () => { if (freeSlot()) host.startGuided(); else this.show("load"); }, "", t("menu.startHint")));
    }
    items.push(this.button(t("menu.new"), () => this.startDraft(), "hammer"));
    if (slots.length) items.push(this.button(t("menu.load"), () => this.show("load"), "city", t("menu.slots", { n: slots.length, of: MAX_SLOTS })));
    if (host.shareState !== "off") items.push(this.button(t("menu.toki"), () => this.show("toki"), "globe"));
    items.push(this.button(t("menu.options"), () => host.openPanel("options"), "gear"));
    items.push(this.button(t("menu.help"), () => host.openPanel("help"), "help"));
    if (document.fullscreenEnabled) items.push(this.button(t("menu.fullscreen"), () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => {}); }, "full"));
    // Once, for players who already had cities when the guided town came: try it or not, then never again.
    const offer = !host.playing && slots.length && host.offerGuide
      ? h("div", { class: "offer" }, h("b", null, icon("star"), t("offer.title")), h("p", null, t("offer.text")),
        h("div", { class: "row" },
          h("button", { class: "btn green small", onclick: () => { host.click(); host.answerOffer(true); } }, icon("play"), t("offer.try")),
          h("button", { class: "btn small", onclick: () => { host.click(); host.answerOffer(false); } }, t("offer.no"))))
      : null;
    fill(this.el, h("div", { class: "menu-card main" },
      h("h1", { class: "logo", html: logoSvg() }),
      offer,
      h("div", { class: "board" }, h("div", { class: "board-in" },
        h("div", { class: "board-top" }, t("menu.board"), this.clock),
        h("div", { class: "menu-list" }, ...items)))));
    this.tick();
  }

  /** The board's clock shows the real time. */
  private clock = h("time");
  private tick() {
    const now = new Date();
    this.clock.textContent = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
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
    const big = (label: string, act: () => void, cls: string, ic = "") => h("button", { class: "btn " + cls, onclick: () => { host.click(); act(); } }, ic ? icon(ic) : null, label);
    fill(this.el, h("div", { class: "menu-card wide" },
      h("h2", null, t("new.title")),
      h("label", { class: "field" }, h("span", null, t("new.name")), name),
      h("div", { class: "field" }, h("span", null, t("new.mode")),
        pick<Mode>(["chill", "normal", "hard"], d.mode, (m) => h("span", null, h("b", null, icon(MODE_ICON[m]), t("mode." + m)), h("small", null, t("mode." + m + ".d"))), (m) => { d.mode = m; }, "modes")),
      h("div", { class: "field" }, h("span", null, t("new.size")),
        pick<MapSize>(["small", "medium", "large"], d.size, (s) => h("span", { style: { display: "contents" } }, h("i", { style: { width: BOARD[s] + "px", height: BOARD[s] + "px" } }), t("size." + s), h("small", null, (MAP_SIZES[s] * 8 / 1000).toLocaleString(t("lang.code"), { maximumFractionDigits: 1 }) + " km")), (s) => { d.size = s; host.preview(d.seed, d.size); }, "sizes")),
      h("label", { class: "field" }, h("span", null, t("new.seed")),
        h("div", { class: "seed" }, seed, big(t("new.roll"), () => { d.seed = Math.floor(Math.random() * 900000) + 100000; host.preview(d.seed, d.size); this.draw(); }, "purple small", "turnR")),
        h("small", null, t("new.seedHint"))),
      d.mode === "chill" ? null : this.guideToggle(),
      h("div", { class: "row" },
        big(t("new.start"), () => host.startNew({ name: d.name.trim() || NAMES[0], mode: d.mode, size: d.size, seed: d.seed }, d.guide && d.mode !== "chill"), "green", "hammer"),
        big(t("ui.back"), () => this.show("main"), "", ""))));
  }

  private drawLoad() {
    const host = this.host, slots = listSlots().sort((a, b) => b.savedAt - a.savedAt);
    const card = (s: SlotInfo) => {
      const shot = host.shot(s.slot);
      return h("div", { class: "slot" },
        h("button", { class: "shot", "aria-label": `${t("load.play")}: ${s.name}`, onclick: () => { host.click(); host.load(s.slot); } }, shot ? h("img", { src: shot, alt: "" }) : icon(MODE_ICON[s.mode])),
        h("div", null, h("b", null, s.name), h("small", null, t("load.info", { pop: num(s.pop), day: s.day + 1, mode: t("mode." + s.mode) })),
          h("div", { class: "c-act" },
            h("button", { class: "btn green small", onclick: () => { host.click(); host.load(s.slot); } }, icon("play"), t("load.play")),
            h("button", { class: "btn red small", title: t("load.delete"), "aria-label": `${t("load.delete")}: ${s.name}`, onclick: () => host.confirm("confirm.deleteCity", { name: s.name }, () => { host.remove(s.slot); this.draw(); }) }, icon("trash")))));
    };
    fill(this.el, h("div", { class: "menu-card wide" },
      h("h2", null, t("load.title")),
      ...(slots.length ? slots.map(card) : [h("p", { class: "note" }, t("load.empty"))]),
      !freeSlot() ? h("p", { class: "note" }, t("new.noSlot")) : null,
      h("div", { class: "row" }, freeSlot() ? h("button", { class: "btn gold", onclick: () => { host.click(); this.startDraft(); } }, icon("hammer"), t("menu.new")) : null,
        h("button", { class: "btn", onclick: () => { host.click(); this.show("main"); } }, t("ui.back")))));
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
    const tabs = h("div", { class: "seg" }, ...lists.map((l) => h("button", { class: l === S.list ? "on" : "", onclick: () => { host.click(); this.loadShared(l, true); this.draw(); } }, t("toki." + l))));
    const card = (c: Creation) => {
      const open = S.open === c.id;
      const actions = open ? h("div", { class: "c-act" },
        h("button", { class: "btn green small", onclick: () => { host.click(); void host.visit(c.id); } }, icon("play"), t("toki.visit")),
        c.mine
          ? h("button", { class: "btn red small", onclick: () => host.confirm("toki.confirmTakeDown", { name: c.name }, () => {
            takeDownCity(c.id).then(() => { S.items = S.items.filter((x) => x.id !== c.id); S.error = "toki.takenDown"; this.draw(); }).catch((err) => { S.error = errorKey(err); this.draw(); });
          }) }, icon("trash"), t("toki.takeDown"))
          : h("button", { class: "btn small", onclick: () => { reportCity(c.id).then((yes) => { if (yes) { S.error = "toki.reported"; this.draw(); } }).catch((err) => { S.error = errorKey(err); this.draw(); }); } }, icon("flag"), t("toki.report"))) : null;
      return h("div", { class: "c-card" + (open ? " open" : "") },
        h("button", { class: "c-main", onclick: () => { host.click(); S.open = open ? "" : c.id; this.draw(); } },
          c.picture ? h("img", { src: c.picture, alt: "", loading: "lazy" }) : h("span", { class: "c-pic" }, icon("city")),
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
        S.next && !S.loading ? h("button", { class: "btn", onclick: () => { host.click(); this.loadShared(S.list, false); } }, t("toki.more")) : null,
        h("button", { class: "btn", onclick: () => { host.click(); this.show("main"); } }, t("ui.back")))));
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
        // Done: back to the city, where the good news shows (over the menu it would cover the logo).
        if (why) { P.error = why; this.draw(); } else { this.show("main"); host.resume(); }
      });
    };
    fill(this.el, h("div", { class: "menu-card wide publish" },
      h("h2", null, t("toki.publishTitle")),
      P.picture ? h("img", { class: "pub-pic", src: P.picture, alt: "" }) : null,
      h("label", { class: "field" }, h("span", null, t("toki.name")), name),
      h("p", { class: "note" }, t("toki.publishNote")),
      P.error ? h("p", { class: "alert" }, t(P.error)) : null,
      h("div", { class: "row" },
        h("button", { class: "btn purple" + (P.busy ? " busy" : ""), disabled: P.busy, onclick: () => { host.click(); go(); } }, icon("upload"), P.busy ? t("toki.publishing") : t("toki.publish")),
        h("button", { class: "btn", onclick: () => { host.click(); this.show("main"); } }, t("ui.back")))));
  }

  /** Whether the new city starts with the guided first steps (not in chill mode). */
  private guideToggle(): HTMLElement {
    const d = this.draft;
    const input = h("input", { type: "checkbox", checked: d.guide, "aria-label": t("new.guideOn") });
    input.addEventListener("change", () => { d.guide = input.checked; this.host.click(); });
    return h("label", { class: "toggle guide-toggle" }, h("span", null, t("new.guideOn")), h("span", { class: "switch" }, input, h("i")));
  }
}
