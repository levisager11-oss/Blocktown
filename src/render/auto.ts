// Finds the level of graphics a device can draw smoothly. It starts in the middle, steps down as soon as pictures come
// too slowly, and tries the finest level the next time the game starts when there was time to spare.
import type { QualityLevel } from "./view";

const KEY = "blocktown.auto", DAYS = 30, LEVELS: QualityLevel[] = ["low", "medium", "high"];
interface Kept { level: QualityLevel; top: QualityLevel; at: number; on: string }

export class AutoLevel {
  level: QualityLevel;
  /** The finest level that is still worth a try on this device. */
  private top: QualityLevel = "high";
  private sum = 0;
  private n = 0;
  private slow = 0;
  private smooth = 0;
  private rest = 2;
  /** Which device this is: saves follow the player to others, what one of them can draw does not. */
  private device: string;

  constructor(gl: WebGLRenderingContext | WebGL2RenderingContext, private phone: boolean) {
    this.level = "medium";
    let name = "";
    try { const e = gl.getExtension("WEBGL_debug_renderer_info"); name = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* not told */ }
    this.device = `${name} ${screen.width}x${screen.height}`.slice(0, 90);
    // Without a graphics chip only the simplest drawing is smooth.
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) { this.level = "low"; this.top = "low"; }
    else if (phone && ((navigator as { deviceMemory?: number }).deviceMemory ?? 4) < 4) this.level = "low";
    try {
      const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Kept | null;
      if (k && k.on === this.device && LEVELS.includes(k.level) && LEVELS.includes(k.top) && Date.now() - k.at < DAYS * 864e5) { this.top = k.top; this.level = k.level; }
    } catch { /* storage is off */ }
  }

  private keep(level = this.level) { try { localStorage.setItem(KEY, JSON.stringify({ level, top: this.top, at: Date.now(), on: this.device } satisfies Kept)); } catch { /* storage is off */ } }

  /** Something heavy just happened (loading, a new level): don't measure for a moment. */
  pause(seconds = 2) { this.rest = Math.max(this.rest, seconds); this.sum = this.n = 0; }

  /** Takes the time between two pictures (seconds). Returns true when the level has changed. */
  measure(dt: number): boolean {
    if (dt > 0.6 || document.hidden) { this.pause(1); return false; }
    if (this.rest > 0) { this.rest -= dt; return false; }
    this.sum += dt; this.n++;
    if (this.sum < 2) return false;
    const mean = this.sum / this.n, i = LEVELS.indexOf(this.level);
    this.sum = this.n = 0;
    if (mean > 1 / 38) {
      this.smooth = 0;
      if (++this.slow < 2 || i === 0) return false;
      this.slow = 0;
      this.level = LEVELS[i - 1]!;
      this.top = this.level;
      this.keep();
      this.pause(3);
      return true;
    }
    this.slow = 0;
    // Smooth for a minute: next time the game may start one level finer (phones stop at the middle one).
    if (mean < 1 / 55 && ++this.smooth === 30) {
      const most = Math.min(LEVELS.indexOf(this.top), this.phone ? 1 : 2);
      this.keep(LEVELS[Math.min(most, i + 1)]);
    }
    return false;
  }
}
