// The paint shop: one material for everything on the model. It draws bricks, roof tiles, windows, paving and so on
// by itself, from the number (`Surf`) every part carries, so a model with thousands of details stays a few simple
// shapes. All sizes are in metres on the part, so a window is as big on a hut as on a tower.
import * as THREE from "three";

/** What the whole model has in common: the time of day, the season, the snow. Shared by every material made here. */
export const paint = {
  /** 0 by day, 1 in the dark. */
  uNight: { value: 0 },
  /** How many of the windows are lit in the dark, 0 to 1: many in the evening, few before dawn. */
  uLit: { value: 0.6 },
  uTime: { value: 0 },
  uSnow: { value: 0 },
  uAutumn: { value: 0 },
  uWinter: { value: 0 },
  uSpring: { value: 0 },
  uWet: { value: 0 },
  uWind: { value: 0.5 },
  /** What glass reflects: the sky above and the town below. */
  uSkyCol: { value: new THREE.Color(0.55, 0.72, 0.9) },
  uTownCol: { value: new THREE.Color(0.28, 0.3, 0.27) },
};

const HEAD = /* glsl */ `
#include <common>
varying vec3 vLoc; varying vec4 vFix; varying vec3 vObjN;
flat varying vec4 vInst; flat varying vec4 vSurf; flat varying vec3 vSize;
uniform float uTime, uWind;
#ifdef USE_INSTANCING
attribute vec4 aSurf;
#endif
attribute vec4 aFix;
vec3 sPos, sNor;
// Puts the corner where it belongs on its part. Roofs and round things get their form here, blades turn, flags wave, people walk.
void shapeIt() {
  sPos = position; sNor = normal; vFix = aFix;
  #ifdef USE_INSTANCING
  vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vSurf = aSurf; vInst = vec4(instanceMatrix[3].xyz, 0.0);
  float form = floor(vSurf.x / 64.0); vSurf.x -= form * 64.0;
  #else
  vSize = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vSurf = vec4(0.0); vInst = vec4(0.0); float form = 0.0;
  #endif
  if (aFix.a < -1.5) {
    float t = position.y, lid = aFix.r, r = 0.5, y = t; vec2 d = position.xz; vec3 n = vec3(d.x, 0.0, d.y);
    if (form > 0.5 && form < 1.5) { r = 0.5 * (1.0 - t); n.y = 0.5; }
    else if (form > 1.5 && form < 2.5) { float a = t * 1.5708; r = 0.5 * cos(a); y = sin(a); n = vec3(d.x * r * 4.0, y, d.y * r * 4.0); }
    else if (form > 2.5 && form < 3.5) { float a = t * 3.14159; r = 0.5 * sin(a); y = 0.5 - 0.5 * cos(a); n = vec3(d.x * r, y - 0.5, d.y * r); }
    else if (form > 3.5) { r = 0.5 - 0.17 * sin(min(1.0, t * 1.25) * 1.5708) + max(0.0, t - 0.8) * 0.12; n.y = 0.25 * (1.0 - t); }
    if (lid > 0.5) { n = vec3(0.0, lid > 1.5 ? -1.0 : 1.0, 0.0); if (form > 3.5 && lid < 1.5) y = 0.96; }
    sPos = vec3(d.x * r, y, d.y * r); sNor = normalize(n + vec3(0.0, 1e-5, 0.0)); vFix = vec4(1.0, 1.0, 1.0, 0.0); vInst.w = 1.0;
  } else if (aFix.a < -0.5) {
    float hip = max(0.0, 0.5 - 0.46 * vSize.z / vSize.x);
    float rx = form < 0.5 || form > 2.5 ? 0.5 : form < 1.5 ? hip : 0.0, rz = form > 2.5 ? -0.5 : 0.0;
    if (aFix.g > 0.5) sPos = vec3(aFix.r * rx, 1.0, rz);
    sNor = normalize(aFix.b < 0.5 ? vec3(0.0, 0.5 - rz, 1.0) : aFix.b < 1.5 ? vec3(0.0, 0.5 + rz, -1.0) : aFix.b < 2.5 ? vec3(1.0, 0.5 - rx, 0.0) : vec3(-1.0, 0.5 - rx, 0.0));
    vFix = vec4(1.0, 1.0, 1.0, 0.0);
  }
  if (vSurf.x > 28.5 && vSurf.x < 29.5) {
    float t = uTime * (0.5 + uWind * 1.1) + vSurf.w * 40.0, c = cos(t), s = sin(t); vec2 p = sPos.xy - vec2(0.0, 0.5);
    sPos.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + vec2(0.0, 0.5); sNor.xy = vec2(c * sNor.x - s * sNor.y, s * sNor.x + c * sNor.y);
  } else if (vSurf.x > 29.5 && vSurf.x < 30.5) sPos.z += sin(uTime * 5.0 + sPos.x * 7.0 + vSurf.w * 30.0) * 0.07 * sPos.x;
  else if (vSurf.x > 30.5 && vSurf.x < 31.5 && vSurf.y > 0.5 && abs(sPos.x) > 0.01) {
    float swing = sin(uTime * 9.0 + vSurf.w * 60.0), side = sPos.x > 0.0 ? 1.0 : -1.0;
    if (aFix.a > 0.5 && sPos.y < 0.5) sPos.z += swing * side * (0.46 - sPos.y) * 0.75;
    else if (abs(sPos.x) > 0.22 && sPos.y < 0.78) sPos.z -= swing * side * (0.8 - sPos.y) * 0.7;
    sPos.y += abs(cos(uTime * 9.0 + vSurf.w * 60.0)) * 0.03;
  }
  vLoc = sPos * vSize;
  vObjN = normalize(sNor / vSize);
}
`;

const TOOLS = /* glsl */ `
#include <common>
varying vec3 vLoc; varying vec4 vFix; varying vec3 vObjN;
flat varying vec4 vInst; flat varying vec4 vSurf; flat varying vec3 vSize;
uniform float uNight, uLit, uTime, uSnow, uAutumn, uWinter, uSpring, uWet;
uniform vec3 uSkyCol, uTownCol;
float h1(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
// 1 between a and b, with soft edges as wide as a pixel (w).
float band(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }
// How much of a pattern this fine can still be seen: 1 near, 0 once it is smaller than a pixel.
float h3d(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3d(i), h3d(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h3d(i + vec3(0.0, 1.0, 0.0)), h3d(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(h3d(i + vec3(0.0, 0.0, 1.0)), h3d(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h3d(i + vec3(0.0, 1.0, 1.0)), h3d(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
float seen(float w) { return 1.0 - smoothstep(0.3, 0.9, w); }
float gEmit; vec3 gLight; float gShine;
// What a mirror facing this way shows: the sky with a few clouds, and the town below.
vec3 mirrored(vec3 R, float tilt) {
  float ry = dot(R, viewMatrix[1].xyz) + tilt; vec3 c = mix(uTownCol, uSkyCol, smoothstep(-0.5, 0.2, ry));
  #ifndef LITE
  vec3 W = R * mat3(viewMatrix); vec2 q = W.xz / (0.35 + abs(W.y)); c = mix(c, vec3(dot(uSkyCol, vec3(0.45))) + uSkyCol * 0.35, 0.55 * smoothstep(0.48, 0.8, noise(q * 1.7 + uTime * 0.01) * 0.65 + noise(q * 4.3) * 0.35) * smoothstep(-0.1, 0.3, ry));
  #endif
  return c;
}
`;

const BODY = /* glsl */ `
#include <color_fragment>
gEmit = 0.0; gLight = vec3(0.0); gShine = 0.0;
{
  vec3 base = diffuseColor.rgb * vFix.rgb;
  float fixed1 = min(1.0, vFix.a);
  int kind = int(vSurf.x + 0.5);
  float seed = fract(vSurf.w), A = vSurf.y, B = vSurf.z;
  // Empty and unfinished buildings: no light in the windows, and the empty ones are weathered.
  float dead = step(0.99, vSurf.w), worn = step(1.99, vSurf.w);
  vec3 p = vLoc, n = vObjN, S = vSize;
  vec3 V = normalize(vViewPosition);
  vec3 up = viewMatrix[1].xyz;
  bool side = abs(n.y) < 0.5;
  // u runs along the face, v up the wall or up the slope of the roof.
  vec2 across = side || n.y < 0.98 ? normalize(vec2(n.z, -n.x) + vec2(1e-5, 0.0)) : vec2(1.0, 0.0);
  float u = dot(p.xz, across), v = n.y > 0.98 ? p.z : p.y / max(0.25, sqrt(max(0.0, 1.0 - n.y * n.y)));
  vec2 g = vec2(u, v);
  vec2 wide = n.y > 0.98 ? S.xz : vec2(abs(across.x) * S.x + abs(across.y) * S.z, S.y);
  // Round things: along the face means round the outside.
  float du = length(vec2(dFdx(u), dFdy(u)));
  if (vInst.w > 0.5 && n.y < 0.98) { float R = max(S.x, S.z) * 0.5, a1 = atan(p.x, p.z), a2 = atan(-p.x, -p.z); u = a1 * R; du = R * min(length(vec2(dFdx(a1), dFdy(a1))), length(vec2(dFdx(a2), dFdy(a2)))); wide = vec2(6.2832 * R, S.y); side = abs(n.y) < 0.55; }
  g.x = u;
  vec2 px = max(vec2(du, length(vec2(dFdx(v), dFdy(v)))), vec2(1e-4));
  float pxm = max(px.x, px.y);
  vec3 col = base;

  if (fixed1 < 0.5) {
  if (kind == 0) { col *= 0.97 + 0.06 * noise(g * 1.7 + seed * 40.0); }
  #ifndef LITE
  else if (kind == 1) { col *= 0.94 + 0.09 * noise(g * 0.9 + seed * 50.0) + 0.03 * noise(g * 6.0); }
  #endif
  else if (kind == 2) {
    vec2 q = g / vec2(0.72, 0.3); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
    vec2 w = px / vec2(0.72, 0.3), f = fract(q); float s = seen(max(w.x, w.y));
    float m = band(f.x, 0.06, 0.94, w.x) * band(f.y, 0.12, 0.88, w.y);
    col = mix(col * 0.98, mix(mix(col, vec3(0.75, 0.7, 0.62), 0.45), col * (0.82 + 0.34 * h2(vec2(floor(q.x), row) + seed * 7.0)), m), s);
  }
  else if (kind == 3) {
    float w = px.y / 0.42, f = fract(g.y / 0.42);
    col *= mix(0.95, (0.93 + 0.1 * h1(floor(g.y / 0.42) + seed * 31.0)) * (1.0 - 0.34 * band(f, 0.0, 0.14, w)), seen(w));
  }
  else if (kind == 4) {
    vec2 q = g / vec2(3.2, 3.0), w = px / vec2(3.2, 3.0), f = fract(q);
    col *= mix(1.0, 1.0 - 0.2 * (1.0 - band(f.x, 0.02, 0.98, w.x) * band(f.y, 0.02, 0.98, w.y)), seen(max(w.x, w.y)));
    col *= 0.93 + 0.12 * noise(g * 0.55 + seed * 60.0);
  }
  else if (kind == 5) {
    float w = px.x / 0.5, f = fract(g.x / 0.5);
    col *= mix(0.95, 0.84 + 0.24 * abs(f * 2.0 - 1.0), seen(w)) * (0.95 + 0.08 * noise(vec2(g.x * 0.4, g.y * 0.12) + seed * 20.0));
  }
  else if ((kind == 6 || kind == 7) && !(side)) {
    vec2 c = kind == 6 ? vec2(0.55, 0.62) : vec2(0.8, 0.55);
    vec2 q = g / c, w = px / c; float row = floor(q.y); if (kind == 7) q.x += mod(row, 2.0) * 0.5;
    vec2 f = fract(q); float s = seen(max(w.x, w.y));
    float tile = 0.84 + 0.3 * h2(vec2(floor(q.x), row) + seed * 13.0);
    float lip = kind == 6 ? 0.7 + 0.42 * sin(3.14159 * f.x) : 1.0 - 0.22 * (1.0 - band(f.x, 0.05, 0.95, w.x));
    col *= mix(0.98, tile * lip * (0.72 + 0.36 * smoothstep(0.0, 0.35, f.y)), s);
    col *= 0.9 + 0.2 * noise(g * 0.35 + seed * 9.0);
  }
  else if (kind == 8 && !side) {
    float w = px.x / 0.95, f = fract(g.x / 0.95);
    col *= mix(1.0, 1.0 + 0.2 * band(f, 0.0, 0.1, w) - 0.2 * band(f, 0.1, 0.24, w), seen(w)); gShine = 0.35;
  }
  else if (kind == 9) {
    if (n.y > 0.9) {
      // A flat roof: a raised rim, its shadow, and gravel with a few seams.
      vec2 e = S.xz * 0.5 - abs(p.xz); float d = min(e.x, e.y);
      float rim = 1.0 - smoothstep(0.36 - pxm, 0.36 + pxm, d);
      vec3 gravel = mix(col, vec3(dot(col, vec3(0.33))), 0.55) * (0.7 + 0.2 * noise(p.xz * 3.7 + seed * 30.0) + 0.12 * noise(p.xz * 0.35 + seed * 5.0));
      vec2 q = p.xz / 2.6, w = px / 2.6, f = fract(q);
      gravel *= 1.0 - 0.12 * seen(max(w.x, w.y)) * (1.0 - band(f.x, 0.03, 0.97, w.x) * band(f.y, 0.03, 0.97, w.y));
      gravel *= 0.62 + 0.38 * smoothstep(0.36, 1.15, d);
      col = mix(gravel, col * 1.08, rim);
    } else col *= 0.94;
  }
  else if (kind == 10) {
    float m = noise(g * 0.55 + vInst.xz * 0.1), f = noise(g * 5.0 + vInst.xz);
    col *= 0.78 + 0.2 * m + 0.24 * f * seen(pxm * 2.5);
    #ifndef LITE
    // Tiny flowers in the lawn.
    vec2 c = floor(g * 1.6), o = fract(g * 1.6) - 0.3 - 0.4 * vec2(h2(c + 3.0), h2(c + 9.0)); float r = h2(c + vInst.xz);
    if (B > 0.5 && r > 0.8) col = mix(col, r > 0.93 ? vec3(0.9, 0.75, 0.2) : r > 0.87 ? vec3(0.85, 0.35, 0.4) : vec3(0.9), (1.0 - smoothstep(0.12, 0.2, length(o))) * seen(pxm * 4.0));
    #endif
    col = mix(col, vec3(0.42, 0.36, 0.2) * (0.6 + 0.5 * f), uWinter * 0.45);
  }
  else if (kind == 11) {
    float c = A > 0.0 ? A : 1.5; vec2 q = g / vec2(c, c * 0.75), w = px / vec2(c, c * 0.75); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 f = fract(q);
    float s = seen(max(w.x, w.y));
    col *= mix(0.95, (0.9 + 0.16 * h2(floor(q) + seed * 17.0)) * (1.0 - 0.26 * (1.0 - band(f.x, 0.05, 0.95, w.x) * band(f.y, 0.06, 0.94, w.y))), s);
  }
  else if (kind == 12) {
    col *= 0.88 + 0.12 * noise(g * 0.6 + seed * 7.0) + 0.1 * noise(g * 7.0) * seen(pxm * 4.0);
    // Parking bays: B is their width.
    if (B > 0.5) { float w = px.x / B, f = fract((u + wide.x * 0.5) / B); col = mix(col, vec3(0.82), 0.75 * (band(f, 0.0, 0.05, w) + band(f, 0.95, 1.0, w)) * seen(w * 2.0) * step(abs(v), wide.y * 0.44)); }
  }
  else if (kind == 13) {
    // Leaves. Broad-leaved trees (B = 1) follow the seasons.
    float r = seed; col = diffuseColor.rgb;
    if (B > 0.5) {
      vec3 fall = mix(vec3(0.82, 0.32, 0.05), mix(vec3(0.85, 0.55, 0.06), vec3(0.62, 0.12, 0.05), step(0.62, r)), step(0.35, r));
      col = mix(col, fall, uAutumn * (0.55 + 0.45 * h1(r * 91.0)));
      col = mix(col, r > 0.6 ? vec3(0.86, 0.45, 0.55) : r > 0.42 ? vec3(0.85, 0.82, 0.8) : col * vec3(1.15, 1.1, 0.8), uSpring * 0.85);
      col = mix(col, vec3(0.3, 0.22, 0.15), uWinter * 0.8);
    }
    // Foliage like the foam and flock on model trees: clumps, small leaves, dark gaps between them.
    float cl = noise3(p * 1.3 + seed * 40.0), s1 = seen(pxm * 3.6), s2 = seen(pxm * 8.0);
    #ifdef LITE
    col *= vFix.rgb * (0.74 + 0.4 * cl);
    #else
    float sm = noise3(p * 4.2 + seed * 90.0), sp = noise3(p * 10.0);
    // The rim of every clump is ragged: leaves stick out, light falls through.
    if (vFix.a < 0.5 && abs(dot(normalize(vNormal), V)) < (sp * 0.75 + sm * 0.35 - 0.22) * 0.75 * s1) discard;
    col *= vFix.rgb * (0.7 + 0.36 * cl + (sm - 0.5) * 0.8 * s1 + (sp - 0.5) * 0.75 * s2);
    col = mix(col, col * vec3(1.4, 1.28, 0.8), smoothstep(0.58, 0.8, sm * 0.6 + sp * 0.4) * s1 * 0.75);
    #endif
  }
  else if (kind == 14) {
    float a = noise(p.xz * 1.3 + uTime * 0.25), b = noise(p.xz * 1.9 - uTime * 0.21 + 7.0);
    col = mix(col * 0.75, vec3(0.75, 0.95, 1.0), smoothstep(0.1, 0.0, abs(a - b)) * 0.5); gShine = 0.8;
  }
  else if (kind == 15) {
    float c = A > 0.0 ? A : 0.8, w = px.x / c, f = fract(u / c);
    col = mix(col, vec3(0.93, 0.92, 0.88), mix(0.5, band(f, 0.25, 0.75, w), seen(w)));
  }
  else if (kind == 16) {
    // A sign: letters as light shapes, a frame, and light in the evening.
    if (n.z > 0.5 || (A > 0.5 && n.z < -0.5)) {
      vec2 e = wide * 0.5 - vec2(abs(u), abs(v - S.y * 0.5)); float h = S.y;
      float cw = h * 0.52, w = px.x / cw; vec2 q = vec2(u / cw + 40.0, (v - h * 0.24) / (h * 0.52)); float c = floor(q.x), r = h1(c * 7.3 + seed * 113.0); vec2 f = vec2(fract(q.x), q.y);
      float ink = band(f.x, 0.14, 0.34, w) + (r > 0.4 ? band(f.x, 0.62, 0.82, w) : 0.0) + band(f.x, 0.14, 0.82, w) * (band(f.y, 0.78, 1.0, w) * step(0.3, r) + band(f.y, 0.0, 0.2, w) * step(r, 0.75) + band(f.y, 0.4, 0.6, w) * step(0.5, fract(r * 7.0)));
      ink = min(1.0, ink) * band(q.y, 0.0, 1.0, w) * step(0.12, h1(c * 3.1 + seed * 57.0)) * step(cw * 1.05, wide.x * 0.5 - abs((c + 0.5 - 40.0) * cw) + cw * 0.5);
      float lum = dot(col, vec3(0.3, 0.6, 0.1));
      vec3 word = lum > 0.42 ? vec3(0.07, 0.09, 0.13) : vec3(0.98, 0.95, 0.86);
      col = mix(col, word, ink * mix(0.6, 1.0, seen(w * 1.5)));
      gLight = (lum > 0.42 ? col * 0.9 : mix(col * 0.5, word * 1.7, ink)) * uNight; 
    } else col *= 0.7;
  }
  else if (kind == 17) { gLight = col * (0.15 + 1.9 * uNight); }
  else if (kind == 18) {
    if (n.y > 0.3) { vec2 q = p.xz / vec2(1.25, 0.8), w = vec2(pxm) / vec2(1.25, 0.8), f = fract(q);
      col = mix(col * 0.9, vec3(0.6, 0.68, 0.78), 0.55 * seen(max(w.x, w.y)) * (1.0 - band(f.x, 0.05, 0.95, w.x) * band(f.y, 0.07, 0.93, w.y))); gShine = 1.0; }
  }
  else if (kind == 19) {
    // A field: furrows along x with plants on them.
    float c = A > 0.0 ? A : 0.9, w = px.y / c, f = fract(p.z / c);
    float plant = band(f, 0.22, 0.78, w + 0.1) * (0.72 + 0.4 * noise(p.xz * vec2(2.2, 1.0) + seed * 21.0));
    col = mix(vec3(0.27, 0.17, 0.09), col, mix(0.62, plant, seen(w * 1.2)));
  }
  else if (kind >= 20 && kind <= 28 && side) {
    float H = S.y, W = wide.x, fl = A > 0.0 ? A : 3.0, cw = B > 0.0 ? B : 2.4;
    float rows = max(1.0, floor(H / fl + 0.3)), cols = max(1.0, floor(W / cw + 0.35));
    vec2 cs = vec2(W / cols, H / rows);
    vec2 q = vec2((u + W * 0.5) / cs.x, p.y / cs.y), cell = floor(q); vec2 m = fract(q) * cs, w = px;
    cell = clamp(cell, vec2(0.0), vec2(cols - 1.0, rows - 1.0));
    vec2 nq = vInst.w > 0.5 ? vec2(0.0) : floor(n.xz * 2.0 + 0.5);
    float r = h2(cell + floor(vec2(seed * 91.0 + nq.x * 5.0, seed * 370.0 + nq.y * 9.0))), r2 = h1(r * 313.0 + 1.7);
    // The opening in the wall, in metres inside one cell; what stands round it depends on the kind of house.
    vec4 o = vec4(0.27, 0.73, 0.3, 0.8) * cs.xxyy; float fr = 0.09, nx = 2.0, ny = 1.0, lit = uLit; vec3 trim = vec3(0.9, 0.89, 0.85); bool arch = false; float glass = 0.0;
    vec3 wall = col;
    float far = seen(max(px.x / cs.x, px.y / cs.y) * 1.5);
    if (kind == 20) {
      float hw = min(0.62, cs.x * 0.3); o = vec4(cs.x * 0.5 - hw, cs.x * 0.5 + hw, 0.95, min(2.45, cs.y - 0.35)); fr = 0.12; ny = 2.0;
      // Shutters beside the windows of some houses.
      if (h1(seed * 77.0) > 0.45) { float s1 = band(abs(m.x - cs.x * 0.5), hw + 0.04, hw + 0.5, w.x) * band(m.y, o.z - 0.05, o.w + 0.05, w.y); float t = h1(seed * 31.0);
        wall = mix(wall, (t > 0.66 ? vec3(0.1, 0.22, 0.14) : t > 0.33 ? vec3(0.12, 0.2, 0.32) : vec3(0.36, 0.12, 0.09)) * (0.8 + 0.3 * step(0.5, fract(m.y * 5.0))), s1 * far); }
      wall *= 0.95 + 0.08 * noise(g * 1.1 + seed * 50.0);
    } else if (kind == 21) {
      o = vec4(cs.x * 0.2, cs.x * 0.8, 0.8, cs.y - 0.45); fr = 0.1; nx = r2 > 0.5 ? 2.0 : 3.0; if (r2 > 0.8) o.z = 0.18;
      wall *= mix(1.0, 1.0 - 0.14 * band(m.y, 0.0, 0.16, w.y) + 0.1 * band(m.y, 0.16, 0.3, w.y), far) * (0.95 + 0.08 * noise(g * 0.7 + seed * 50.0));
    } else if (kind == 22) {
      o = vec4(0.05, cs.x - 0.05, 0.62, cs.y - 0.05); fr = 0.05; nx = 1.0; trim = mix(col, vec3(0.75, 0.8, 0.84), 0.6); glass = 1.0;
      wall = col * (0.5 + 0.1 * h1(cell.y + seed * 9.0));
    } else if (kind == 23) {
      o = vec4(0.0, cs.x, 1.0, cs.y - 0.35); fr = 0.06; nx = 1.0; trim = vec3(0.28, 0.31, 0.34); glass = 0.6;
      wall *= 0.96 + 0.07 * noise(g * vec2(0.3, 2.0) + seed * 50.0);
    } else if (kind == 24) {
      o = vec4(0.09, cs.x - 0.09, 0.4, cs.y - 0.5); fr = 0.09; nx = 1.0; trim = vec3(0.13, 0.15, 0.18); lit = 0.92; glass = 0.35;
    } else if (kind == 25) {
      o = vec4(cs.x * 0.14, cs.x * 0.86, cs.y * 0.46, cs.y * 0.84); fr = 0.08; nx = 4.0; ny = 3.0; trim = vec3(0.3, 0.33, 0.36); lit = uLit * 0.7;
      float c = fract(g.x / 0.5); wall *= mix(0.95, 0.88 + 0.18 * abs(c * 2.0 - 1.0), seen(px.x / 0.5));
    } else if (kind == 26) {
      o = vec4(cs.x * 0.27, cs.x * 0.73, 0.7, cs.y - 0.5); fr = 0.12; ny = 3.0; arch = true; trim = mix(col, vec3(1.0), 0.5);
      vec2 b = g / vec2(1.5, 0.7); b.x += mod(floor(b.y), 2.0) * 0.5; vec2 bw = px / vec2(1.5, 0.7), bf = fract(b);
      wall *= mix(1.0, (0.92 + 0.12 * h2(floor(b))) * (1.0 - 0.2 * (1.0 - band(bf.x, 0.03, 0.97, bw.x) * band(bf.y, 0.05, 0.95, bw.y))), seen(max(bw.x, bw.y)));
      wall *= 1.0 + 0.13 * band(m.y, 0.0, 0.25, w.y) * far;
    } else if (kind == 27) {
      o = vec4(cs.x * 0.15, cs.x * 0.85, cs.y * 0.17, cs.y * 0.86); fr = 0.07; nx = r2 > 0.6 ? 2.0 : 1.0; trim = vec3(0.24, 0.27, 0.3);
      wall *= 0.96 + 0.07 * noise(g * 0.8 + seed * 50.0);
    } else { o = vec4(0.0, W, 0.0, H); m = vec2(u + W * 0.5, p.y); fr = min(0.12, W * 0.12); nx = max(1.0, floor(W / 1.3 + 0.4)); ny = H > 1.9 ? 1.0 : 2.0; trim = B > 0.5 ? vec3(0.15, 0.17, 0.2) : vec3(0.92, 0.91, 0.87); lit = A > 0.0 ? A : 0.75; cs = vec2(W, H); }
    float in1 = band(m.x, o.x, o.y, w.x) * band(m.y, o.z, o.w, w.y);
    vec2 c0 = vec2((o.x + o.y) * 0.5, o.w - (o.y - o.x) * 0.5);
    if (arch) in1 *= m.y > c0.y ? 1.0 - smoothstep(-w.x, w.x, length(m - c0) - (o.y - o.x) * 0.5) : 1.0;
    // Glazing bars, then the glass between them.
    vec2 t = (m - o.xz) / max(vec2(0.01), o.yw - o.xz);
    float in2 = band(m.x, o.x + fr, o.y - fr, w.x) * band(m.y, o.z + fr, o.w - fr, w.y);
    vec2 bars = abs(fract(t * vec2(nx, ny) - 0.5) - 0.5) / vec2(nx, ny) * (o.yw - o.xz);
    float bar = max(nx > 1.5 ? 1.0 - smoothstep(fr * 0.3 - w.x, fr * 0.3 + w.x, bars.x) : 0.0, ny > 1.5 ? 1.0 - smoothstep(fr * 0.3 - w.y, fr * 0.3 + w.y, bars.y) : 0.0);
    in2 *= 1.0 - bar * far;
    // By day glass is dark with a sheen of sky; every pane sits a little differently.
    vec3 N = normalize(vNormal); vec3 R = reflect(-V, N);
    vec3 mirror = mirrored(R, (r - 0.5) * 0.3);
    float fres = 0.12 + 0.12 * glass + 0.76 * pow(1.0 - clamp(dot(V, N), 0.0, 1.0), 3.0);
    vec3 goods = vec3(1.0);
    vec3 pane = mix(vec3(0.045, 0.06, 0.08), base * 0.55, glass) * (0.7 + 0.6 * r);
    #ifndef LITE
    // Curtains and blinds, and in shops the goods in the window.
    if (kind == 20 || kind == 21 || kind == 27 || kind == 26) {
      float cur = r2 > 0.5 ? max(1.0 - smoothstep(0.16, 0.24, t.x), smoothstep(0.76, 0.84, t.x)) : r2 > 0.28 ? smoothstep(0.55 + r * 0.3, 0.57 + r * 0.3, t.y) : 0.0;
      pane = mix(pane, vec3(0.72, 0.69, 0.62) * (0.6 + 0.4 * r), cur * 0.55 * far);
    }
    if (kind == 24) {
      // Shelves with goods of different sizes behind the glass, and a lighter back wall.
      float sh = p.y * 1.25, row = floor(sh), wd = 0.34 + 0.3 * h1(row + seed * 17.0), k = floor(u / wd), z = h2(vec2(k, row) + seed * 29.0), fy = fract(sh), fx = fract(u / wd), tall = 0.35 + 0.45 * fract(z * 7.3);
      vec3 good = mix(vec3(0.5), 0.5 + 0.5 * cos(6.283 * (z + vec3(0.0, 0.33, 0.67))), 0.62) * 0.42;
      float s0 = seen(pxm * 2.4), gd = step(0.22, z) * band(fx, 0.12, 0.88, pxm / wd) * band(fy, 0.08, 0.08 + tall, pxm * 1.25) * step(t.y, 0.7) * s0, plank = band(fy, 0.0, 0.07, pxm * 1.25) * step(t.y, 0.75) * s0;
      pane = mix(pane, vec3(0.16, 0.13, 0.1), 0.5); pane = mix(pane, vec3(0.3, 0.22, 0.14), plank * 0.7); pane = mix(pane, good, 0.75 * gd); goods = mix(vec3(1.0), 0.45 + good * 1.6, gd);
    }
    #endif
    // The wall above throws a shadow on the glass, the sill below catches the light.
    float recess = smoothstep(0.0, 0.34, o.w - m.y);
    pane *= mix(1.0, 0.55 + 0.45 * recess, far * (1.0 - glass * 0.6));
    if (kind == 20 || kind == 21 || kind == 26) {
      float sill = band(m.x, o.x - 0.12, o.y + 0.12, w.x) * band(m.y, o.z - 0.17, o.z, w.y), under = band(m.x, o.x - 0.1, o.y + 0.1, w.x) * band(m.y, o.z - 0.42, o.z - 0.17, w.y);
      wall = mix(wall * (1.0 - 0.25 * under * far), trim, sill * far);
    }
    col = mix(wall, mix(trim, pane, in2), in1);
    // Lit rooms: warm, some of them cooler, lighter towards the lamp at the ceiling.
    // In offices whole floors are lit or dark, and every house has its own habits.
    float who = kind == 22 || kind == 23 ? mix(r, h2(vec2(cell.y, seed * 61.0)), 0.55) : r; if (kind == 22 || kind == 23) lit *= 0.3 + 0.55 * h1(seed * 43.0); else if (kind < 24) lit *= 0.55 + 0.75 * h1(seed * 43.0);
    float on = smoothstep(0.0, 0.08, lit - who) * uNight * (1.0 - dead);
    vec3 warm = mix(vec3(1.0, 0.46, 0.13), vec3(1.0, 0.68, 0.32), r2); if (r2 > 0.92) warm = vec3(0.42, 0.62, 1.0); if (glass > 0.5) warm = mix(warm, vec3(1.0, 0.72, 0.42), 0.5) * (0.3 + 0.8 * fract(r * 7.7));
    float room = 0.55 + 0.6 * smoothstep(0.0, 0.9, t.y) + 0.25 * (1.0 - abs(t.x * 2.0 - 1.0));
    #ifndef LITE
    if (kind != 24 && kind != 28) room *= 1.0 - 0.45 * step(0.45, r2) * (1.0 - smoothstep(0.18, 0.26, abs(t.x - 0.3 - 0.4 * r2))) * step(t.y, 0.55) * far;
    #endif
    gLight = warm * goods * room * on * in1 * in2 * (kind == 24 ? 0.72 : 0.78);
    gLight += mirror * mix(vec3(1.0), 0.5 + base * 1.3, glass * 0.8) * clamp(fres + (r2 - 0.5) * 0.08, 0.0, 1.0) * (0.55 + 0.25 * glass) * in1 * in2 * (1.0 - 0.5 * dead) * (1.0 - 0.7 * on);
    col *= 1.0 - 0.6 * on * in1 * in2;
  }
  else if (kind == 32) { col *= 0.88 + 0.16 * noise(g * 1.2 + seed * 9.0) + 0.08 * noise(g * 9.0) * seen(pxm * 5.0); }
  else if (kind == 33) { float w = pxm / 0.9, f = fract((u + v) / 0.9); col = mix(vec3(0.05), col, mix(0.5, band(f, 0.25, 0.75, w), seen(w))); }
  else if (kind == 34) {
    // A football pitch: mown stripes and white lines.
    vec2 h = S.xz * 0.5, a = abs(p.xz); col *= 0.92 + 0.16 * step(0.5, fract(p.x / 5.0)) + 0.06 * noise(p.xz * 3.0);
    float lw = 0.16 + pxm * 0.5; vec2 e = h - 1.4 - a;
    float l = max(max(step(abs(e.x), lw) * step(0.0, e.y + lw), step(abs(e.y), lw) * step(0.0, e.x + lw)), step(a.x, lw) * step(0.0, e.y));
    l = max(l, 1.0 - smoothstep(lw, lw + pxm, abs(length(p.xz) - h.y * 0.27))); l = max(l, step(abs(a.y - h.y * 0.5), lw) * step(h.x * 0.76, a.x) * step(0.0, e.x)); l = max(l, step(abs(a.x - h.x * 0.76), lw) * step(a.y, h.y * 0.5));
    col = mix(col, vec3(0.92), l * 0.85);
  }
  else if (kind == 37 && !side) {
    // A free plot: turf in the colour of its zone, marked out with a light line and a faint sign of its kind.
    vec2 e = S.xz * 0.5 - abs(p.xz); float d = min(e.x, e.y), run = abs(e.x) < abs(e.y) ? p.z : p.x;
    vec3 turf = mix(col, vec3(0.16, 0.26, 0.07), 0.42) * (0.78 + 0.3 * noise(p.xz * 0.6 + vInst.xz * 0.1) + 0.2 * (noise(p.xz * 5.0) - 0.5) * seen(pxm * 4.0));
    float line = band(d, 0.35, 0.75, pxm) * mix(0.6, step(0.3, fract(run / 2.2)), seen(pxm / 1.2));
    col = mix(turf, mix(col, vec3(1.0), 0.72), line * 0.9);
  }
  else if (kind == 36) { col *= 0.7 + 0.42 * noise(g * 2.6 + seed * 9.0) + 0.14 * noise(g * 11.0) * seen(pxm * 6.0); }
  } else {
    // Corners with a colour of their own: wheels, trunks, faces, glass, lamps.
    col = vFix.rgb;
    if (kind == 31) {
      // Skin and hair, from the figure's own number.
      float hair = smoothstep(0.93, 0.95, p.y / S.y); float t = h1(seed * 71.0);
      if (p.y / S.y > 0.78) { col = mix(vec3(0.9, 0.66, 0.5), vec3(0.24, 0.12, 0.07), t * t); col = mix(col, t > 0.6 ? vec3(0.04, 0.03, 0.03) : mix(vec3(0.5, 0.3, 0.1), vec3(0.08, 0.05, 0.03), h1(seed * 19.0)), hair); }
      else col = mix(vec3(0.07, 0.09, 0.16), vec3(0.35, 0.28, 0.2), h1(seed * 7.0));
    }
    if (vFix.a > 1.25 && vFix.a < 1.75) { vec3 N = normalize(vNormal); vec3 R = reflect(-V, N); gLight = mirrored(R, 0.0) * (0.14 + 0.6 * pow(1.0 - clamp(dot(V, N), 0.0, 1.0), 3.0)); }
    if (vFix.a > 1.75) gLight = col * (0.12 + 2.1 * uNight);
  }

  // Edges of blocks catch the light, as on anything cast or cut; the foot of a wall is a little darker.
  #ifndef LITE
  if (vFix.a < 0.5 && kind != 13 && vSurf.x < 28.5) {
    vec3 h = S * 0.5, d = h - abs(p - vec3(0.0, h.y, 0.0)), an = abs(n);
    d += step(0.6, an) * 99.0; float e = min(d.x, min(d.y, d.z)), k = min(0.16, min(S.x, min(S.y, S.z)) * 0.3);
    if (p.y > 0.3 && abs(an.x + an.y + an.z - 1.0) < 0.02) col *= 1.0 + 0.22 * (1.0 - smoothstep(k * 0.4, k + pxm, e)) * min(1.0, k / pxm);
  }
  #endif
  if (side && vFix.a < 0.5) col *= 0.74 + 0.26 * smoothstep(-0.2, 3.2, p.y + (kind == 13 ? 3.0 : 0.0));

  if (worn > 0.5) { float d = dot(col, vec3(0.33)); col = mix(col, vec3(d * 0.75, d * 0.72, d * 0.66), 0.6) * (0.55 + 0.45 * noise(g * 0.7 + seed * 40.0)); }

  // Snow lies on everything that faces up.
  vec3 wn = normalize(vNormal); float lie = dot(wn, up);
  if (uSnow > 0.01 && kind != 37 && kind != 14 && kind != 31 && kind != 29) {
    float cover = smoothstep(0.3, 0.75, lie + (noise(g * 0.8 + seed * 11.0) - 0.5) * 0.4) * smoothstep(0.0, 0.5, uSnow * 1.5 - noise(g * 0.45 + vInst.xz * 0.05) * 0.5);
    if (vFix.a > 0.5) cover *= 0.4; if (kind == 12) cover *= 0.45; if (kind == 13) cover *= 0.8;
    col = mix(col, vec3(0.86, 0.9, 0.97), cover); gLight *= 1.0 - cover * 0.8;
  }
  col *= 1.0 - 0.22 * uWet * smoothstep(0.5, 0.9, lie);
  diffuseColor.rgb = col;
}
`;
const GLOW = /* glsl */ `
#include <emissivemap_fragment>
totalEmissiveRadiance += gLight;
if (gShine > 0.0) { vec3 R = reflect(-normalize(vViewPosition), normal); float s = smoothstep(-0.2, 0.9, dot(R, viewMatrix[1].xyz)); totalEmissiveRadiance += uSkyCol * gShine * 0.22 * s * (1.0 - uNight * 0.8); }
`;

/** The paint shop's material. `lite` leaves out the finest details, for weak phones. */
export function paintMaterial(lite: boolean): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial();
  if (lite) m.defines = { ...m.defines, LITE: "" };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paint);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", HEAD)
      .replace("#include <beginnormal_vertex>", "shapeIt();\nvec3 objectNormal = sNor;").replace("#include <begin_vertex>", "vec3 transformed = sPos;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", TOOLS).replace("#include <color_fragment>", BODY).replace("#include <emissivemap_fragment>", GLOW);
  };
  m.customProgramCacheKey = () => "paint" + (lite ? "-lite" : "");
  return m;
}
/** The same shapes for the shadow picture. */
export function paintShadow(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paint);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", HEAD).replace("#include <begin_vertex>", "shapeIt();\nvec3 transformed = sPos;");
  };
  m.customProgramCacheKey = () => "paint-shadow";
  return m;
}
