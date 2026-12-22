// The game's sign: a red enamel plate with a row of model houses and a little steam train standing on top of it.

const house = (x: number, w: number, hgt: number, wall: string, roof: string, lit = 1) => {
  const y = 66 - hgt, win: string[] = [];
  for (let j = 0; j < Math.floor(hgt / 13); j++) for (let i = 0; i < Math.floor(w / 10); i++)
    win.push(`<rect x="${x + 4.5 + i * ((w - 9) / Math.max(1, Math.floor(w / 10)))}" y="${y + 5 + j * 12}" width="5" height="6.5" rx=".6" fill="${(i + j * 2 + lit) % 3 ? "#ffe2a0" : "#5d7c86"}"/>`);
  return `<rect x="${x}" y="${y}" width="${w}" height="${hgt}" fill="${wall}"/><path d="M${x + w * 0.62} ${y}h${w * 0.38}v${hgt}h${-w * 0.38}z" fill="#000" opacity=".07"/><path d="M${x - 3} ${y + 1}L${x + w / 2} ${y - w * 0.5}L${x + w + 3} ${y + 1}z" fill="${roof}"/><path d="M${x + w / 2} ${y - w * 0.5}L${x + w + 3} ${y + 1}h${-w * 0.38}z" fill="#000" opacity=".16"/>${win.join("")}`;
};
const tree = (x: number, s: number) => `<rect x="${x - 1}" y="${66 - s * 0.35}" width="2" height="${s * 0.35}" fill="#6d4a2a"/><path d="M${x - s * 0.34} ${66 - s * 0.25}L${x} ${66 - s}L${x + s * 0.34} ${66 - s * 0.25}z" fill="#3f7a4a"/><path d="M${x} ${66 - s}L${x + s * 0.34} ${66 - s * 0.25}h${-s * 0.34}z" fill="#000" opacity=".15"/>`;
const ball = (x: number, r: number, c = "#6d9d45") => `<rect x="${x - 1.2}" y="${66 - r}" width="2.4" height="${r}" fill="#6d4a2a"/><circle cx="${x}" cy="${64 - r * 1.5}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.3}" cy="${64 - r * 1.8}" r="${r * 0.45}" fill="#fff" opacity=".22"/>`;
const wheel = (x: number, r: number) => `<circle cx="${x}" cy="${65 - r}" r="${r}" fill="#b9392a"/><circle cx="${x}" cy="${65 - r}" r="${r}" fill="none" stroke="#241c16" stroke-width="1.6"/><circle cx="${x}" cy="${65 - r}" r="1.3" fill="#e8c67a"/>`;

/** The sign as SVG. `smoke` lets the engine puff (off for still pictures). */
export function logoSvg(smoke = true): string {
  const puffs = [0, 1, 2].map((i) => `<circle class="lg-puff" style="--i:${i}" cx="${315 + i * 9}" cy="${20 - i * 6}" r="${5 + i * 1.6}" fill="#fff" opacity="${0.92 - i * 0.2}"/>`).join("");
  return `<svg class="logo-sign${smoke ? " smoking" : ""}" viewBox="0 0 420 152" role="img" aria-label="Blocktown">
  <defs><linearGradient id="lg-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cf4a36"/><stop offset=".45" stop-color="#b93626"/><stop offset="1" stop-color="#982718"/></linearGradient>
  <linearGradient id="lg-brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d996"/><stop offset="1" stop-color="#a97b35"/></linearGradient></defs>
  ${tree(24, 30)}${house(36, 26, 24, "#f2e6cc", "#b5533a")}${house(70, 24, 34, "#d9a05f", "#7b4030", 2)}${ball(104, 7)}
  <path d="M112 66V34h16V66z" fill="#efe6d2"/><path d="M110 35L120 4l10 31z" fill="#48706e"/><path d="M120 4l10 31h-6z" fill="#000" opacity=".16"/><circle cx="120" cy="43" r="4.4" fill="#fffaf0" stroke="#a97b35" stroke-width="1.4"/><path d="M120 40.4V43l1.8 1.2" stroke="#241c16" stroke-width="1" fill="none"/><path d="M120 5v-5" stroke="#d9b36a" stroke-width="1.6"/>
  ${house(128, 32, 20, "#f7efdd", "#48706e")}${tree(168, 26)}${house(176, 28, 40, "#a9c3bd", "#8b3a2a", 1)}${house(208, 24, 26, "#f0d58c", "#6f5a48", 2)}${ball(240, 6, "#86a94b")}
  <g>${puffs}<rect x="252" y="44" width="26" height="15" rx="1.5" fill="#27574f"/><rect x="254" y="46.5" width="22" height="2" fill="#d9b36a"/><path d="M254 44c4-6 18-6 22 0z" fill="#241c16"/>
  <rect x="280" y="36" width="17" height="23" rx="1.5" fill="#27574f"/><rect x="278" y="33.5" width="21" height="3.6" rx="1.6" fill="#241c16"/><rect x="284" y="40" width="9" height="7" rx="1" fill="#ffe2a0"/>
  <rect x="296" y="42" width="34" height="15" rx="5" fill="#2f6a60"/><rect x="296" y="42" width="34" height="4" rx="2" fill="#fff" opacity=".2"/><path d="M303 42v15M319 42v15" stroke="#d9b36a" stroke-width="1.8"/><rect x="312" y="29" width="7" height="13" fill="#241c16"/><rect x="310" y="26.5" width="11" height="3.4" rx="1" fill="#241c16"/><path d="M302 42a4 4 0 018 0z" fill="#d9b36a"/><circle cx="330.500" cy="48" r="2.6" fill="#ffe9b0"/><path d="M330 57l8 8h-10z" fill="#b9392a"/><rect x="278" y="57" width="52" height="3.5" fill="#241c16"/>
  ${wheel(259, 4.4)}${wheel(271, 4.4)}${wheel(287, 6.4)}${wheel(302, 6.4)}${wheel(317, 5)}</g>
  ${house(346, 30, 28, "#f2e6cc", "#b5533a", 2)}${tree(384, 34)}${tree(396, 22)}
  <rect x="6" y="66" width="408" height="82" rx="11" fill="#5a150b"/><rect x="6" y="64" width="408" height="81" rx="11" fill="url(#lg-red)"/><rect x="6.800" y="64.800" width="406.400" height="79.400" rx="10.300" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.6"/>
  <rect x="14" y="72" width="392" height="65" rx="6" fill="none" stroke="#fbf0d8" stroke-width="2.6"/>
  ${[[24, 82], [396, 82], [24, 127], [396, 127]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="url(#lg-brass)" stroke="#5a150b" stroke-width="1"/><path d="M${x - 2.2} ${y + 1.2}l4.400 -2.400" stroke="#5a3d12" stroke-width="1"/>`).join("")}
  <text x="210" y="127.500" text-anchor="middle" font-family="Zilla Slab, Rockwell, Georgia, serif" font-weight="700" font-size="67" textLength="334" lengthAdjust="spacingAndGlyphs" fill="#5a150b" opacity=".55">Blocktown</text>
  <text x="210" y="125" text-anchor="middle" font-family="Zilla Slab, Rockwell, Georgia, serif" font-weight="700" font-size="67" textLength="334" lengthAdjust="spacingAndGlyphs" fill="#fff6e2">Blocktown</text></svg>`;
}
