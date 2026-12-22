// The finish of the picture, as if the model were photographed: soft shadows where things meet (ambient occlusion),
// lamps and windows that glow, a lens that blurs what is much nearer or farther than the middle, and a little grading.
// Weak devices skip all this and draw straight to the screen with the same tone curve.
import * as THREE from "three";

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
type Uniforms = Record<string, { value: unknown }>;

export class Post {
  /** How strongly the lens blurs near and far things, 0 to 1. */
  blur = 1;
  /** How strong the glow of lights is. */
  bloom = 0.12;
  /** Shake of the picture, in shares of its height. */
  shake = new THREE.Vector2();
  private main: THREE.WebGLRenderTarget;
  private ao: THREE.WebGLRenderTarget;
  private ao2: THREE.WebGLRenderTarget;
  private down: THREE.WebGLRenderTarget[] = [];
  private up: THREE.WebGLRenderTarget[] = [];
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private aoMat: THREE.ShaderMaterial;
  private aoBlur: THREE.ShaderMaterial;
  private downMat: THREE.ShaderMaterial;
  private upMat: THREE.ShaderMaterial;
  private last: THREE.ShaderMaterial;
  private size = new THREE.Vector2();

  constructor(private renderer: THREE.WebGLRenderer, private shade: boolean, taps: number) {
    const make = (type: THREE.TextureDataType = THREE.HalfFloatType, samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type, samples, depthBuffer: samples > 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.main = make(THREE.HalfFloatType, 4);
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = make(THREE.UnsignedByteType); this.ao2 = make(THREE.UnsignedByteType);
    for (let i = 0; i < 5; i++) { this.down.push(make()); if (i < 4) this.up.push(make()); }
    const tri = new THREE.BufferGeometry();
    tri.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(tri);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const pass = (fragmentShader: string, uniforms: Uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    const DEPTH = "uniform highp sampler2D depth; uniform vec2 nf; float zAt(vec2 uv){ float d = texture2D(depth, uv).r; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }";
    // Ambient occlusion: how much of the space round a point is filled.
    this.aoMat = pass(`varying vec2 vUv; uniform vec2 lens, px; uniform float radius; ${DEPTH}
      vec3 at(vec2 uv){ float z = zAt(uv); return vec3((uv * 2.0 - 1.0) * lens * z, -z); }
      float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){
        float z = zAt(vUv); if (z > nf.y * 0.98) { gl_FragColor = vec4(1.0); return; }
        vec3 p = at(vUv), px1 = at(vUv + vec2(px.x, 0.0)) - p, px2 = p - at(vUv - vec2(px.x, 0.0)), py1 = at(vUv + vec2(0.0, px.y)) - p, py2 = p - at(vUv - vec2(0.0, px.y));
        vec3 n = normalize(cross(abs(px1.z) < abs(px2.z) ? px1 : px2, abs(py1.z) < abs(py2.z) ? py1 : py2));
        float r = radius, screen = r / (z * lens.y) * 0.5, occ = 0.0, a = hash(gl_FragCoord.xy) * 6.283; screen = clamp(screen, px.y * 2.5, 0.09);
        r = screen * 2.0 * z * lens.y;
        for (int i = 0; i < 9; i++) {
          float t = (float(i) + 0.6) / 9.0, b = a + float(i) * 2.4; vec2 o = vec2(cos(b) * lens.y / lens.x, sin(b)) * t * screen;
          vec3 v = at(vUv + o) - p; float d2 = dot(v, v), nd = dot(v, n) - 0.02 * z * 0.02;
          occ += max(0.0, nd / sqrt(d2 + 1e-4) - 0.08) * clamp(1.0 - d2 / (r * r * 2.2), 0.0, 1.0);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - occ / 9.0 * 2.6, 0.0, 1.0)), 1.0);
      }`, { depth: { value: null }, nf: { value: new THREE.Vector2(1, 1000) }, lens: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() }, radius: { value: 5 } });
    this.aoBlur = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 px; ${DEPTH}
      void main(){ float z = zAt(vUv), s = 0.0, w = 0.0; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 uv = vUv + (vec2(float(x), float(y)) + 0.5) * px; float k = 1.0 / (0.004 + abs(zAt(uv) - z) / z); s += texture2D(map, uv).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }`,
      { map: { value: null }, depth: { value: null }, nf: { value: new THREE.Vector2(1, 1000) }, px: { value: new THREE.Vector2() } });
    this.downMat = pass(`uniform sampler2D map; uniform vec2 px; uniform float first; varying vec2 vUv;
      vec3 tap(vec2 o){ vec3 c = min(texture2D(map, vUv + o * px).rgb, vec3(30.0)); return first > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b))) : c; }
      void main(){ vec3 c = tap(vec2(0.0)) * 4.0 + tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0)); c /= 8.0;
        if (first > 0.5) { c = c / max(0.02, 1.0 - max(c.r, max(c.g, c.b))); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.75, 1.9, l); }
        gl_FragColor = vec4(c, 1.0); }`, { map: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.upMat = pass(`uniform sampler2D map, same; uniform vec2 px; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); c += texture2D(map, vUv + vec2(float(x), float(y)) * px).rgb * w; }
        gl_FragColor = vec4(texture2D(same, vUv).rgb + c / 16.0, 1.0); }`, { map: { value: null }, same: { value: null }, px: { value: new THREE.Vector2() } });
    this.last = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false, depthWrite: false,
      uniforms: { map: { value: null }, glow: { value: null }, ao: { value: null }, depth: { value: null }, nf: { value: new THREE.Vector2(1, 1000) }, bloom: { value: 0.1 }, blur: { value: 1 }, focus: { value: 300 }, px: { value: new THREE.Vector2() }, aspect: { value: 1.6 }, time: { value: 0 }, shake: { value: this.shake }, night: { value: 0 } },
      fragmentShader: `uniform sampler2D map, glow, ao; uniform float bloom, blur, focus, aspect, time, night; uniform vec2 px, shake; varying vec2 vUv; ${DEPTH}
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float lens(float z){ float k = z < focus ? (focus - z) / focus * 1.05 : (z - focus) / focus * 0.8; return smoothstep(0.3, 1.5, k) * blur; }
        void main(){
          vec2 uv = vUv + shake; float z = zAt(uv), k = lens(z);
          // What is near the top and the bottom of the picture is a little softer still, like a photo taken from close up.
          k = max(k, smoothstep(0.3, 0.56, abs(uv.y - 0.47)) * 0.55 * blur);
          vec3 c = texture2D(map, uv).rgb;
          ${shade ? "float shade = texture2D(ao, uv).r; shade = mix(shade, 1.0, clamp(dot(c, vec3(0.25)) - 0.55, 0.0, 0.7)); c *= mix(vec3(0.16, 0.15, 0.2), vec3(1.0), shade);" : ""}
          if (k > 0.02) {
            vec3 s = c; float w = 1.0, a = hash(gl_FragCoord.xy) * 6.283;
            for (int i = 0; i < ${taps}; i++) { float t = sqrt((float(i) + 0.5) / float(${taps})), b = a + float(i) * 2.39996; vec2 o = vec2(cos(b), sin(b)) * t * k * 0.0072; o.x /= aspect; vec2 q = uv + o;
              float zq = zAt(q), kq = max(lens(zq), smoothstep(0.3, 0.56, abs(q.y - 0.47)) * 0.55 * blur), m = zq < z * 0.97 ? smoothstep(0.0, 1.0, kq / k + 0.1) : 1.0; s += texture2D(map, q).rgb * m; w += m; }
            c = s / w;
          }
          c += texture2D(glow, uv).rgb * bloom;
          float r = length((vUv - 0.5) * vec2(min(aspect, 1.5), 1.0)); c *= 1.0 - 0.34 * smoothstep(0.42, 1.0, r);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float g = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          gl_FragColor.rgb = mix(vec3(g), gl_FragColor.rgb, 1.07);
          gl_FragColor.rgb += (hash(vUv * 1311.0 + fract(time)) - 0.5) * 0.012;
        }`,
    });
  }

  private run(mat: THREE.Material, target: THREE.WebGLRenderTarget | null) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.scene, this.cam); }

  private fit() {
    const s = this.renderer.getDrawingBufferSize(this.size);
    if (this.main.width === s.x && this.main.height === s.y) return;
    this.main.setSize(s.x, s.y);
    let w = s.x, h = s.y;
    this.ao.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); this.ao2.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    for (let k = 0; k < 5; k++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.down[k]!.setSize(w, h); this.up[k]?.setSize(w, h); }
  }

  render(world: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number, night: number, time: number) {
    this.fit();
    const R = this.renderer, auto = R.shadowMap.autoUpdate, set = (m: THREE.ShaderMaterial, o: Record<string, unknown>) => { for (const k in o) m.uniforms[k]!.value = o[k]; };
    R.setRenderTarget(this.main);
    R.render(world, camera);
    R.shadowMap.autoUpdate = false;
    const nf = new THREE.Vector2(camera.near, camera.far), depth = this.main.depthTexture;
    if (this.shade) {
      const t = Math.tan((camera.fov * Math.PI) / 360), px = new THREE.Vector2(1 / this.ao.width, 1 / this.ao.height);
      set(this.aoMat, { depth, nf, lens: new THREE.Vector2(t * camera.aspect, t), px, radius: Math.min(9, 3.2 + focus * 0.008) });
      this.run(this.aoMat, this.ao);
      set(this.aoBlur, { map: this.ao.texture, depth, nf, px });
      this.run(this.aoBlur, this.ao2);
    }
    let from = this.main;
    for (let k = 0; k < 5; k++) { set(this.downMat, { map: from.texture, px: new THREE.Vector2(1 / from.width, 1 / from.height), first: k ? 0 : 1 }); this.run(this.downMat, this.down[k]!); from = this.down[k]!; }
    for (let k = 3; k >= 0; k--) { set(this.upMat, { map: from.texture, same: this.down[k]!.texture, px: new THREE.Vector2(1 / from.width, 1 / from.height) }); this.run(this.upMat, this.up[k]!); from = this.up[k]!; }
    set(this.last, { map: this.main.texture, glow: from.texture, ao: this.ao2.texture, depth, nf, bloom: this.bloom, blur: this.blur, focus, aspect: this.size.x / this.size.y, time: time % 10, night });
    this.run(this.last, null);
    R.shadowMap.autoUpdate = auto;
  }

  dispose() {
    this.main.depthTexture?.dispose();
    for (const t of [this.main, this.ao, this.ao2, ...this.down, ...this.up]) t.dispose();
    for (const m of [this.aoMat, this.aoBlur, this.downMat, this.upMat, this.last]) m.dispose();
    this.quad.geometry.dispose();
  }
}
