// How everything in the 3D campus is drawn: one material for concrete, ribbed
// metal, glass with lit rooms behind it, turf and the rest (M in builder.ts),
// the sky, and the color grade. Patterns come from one small noise picture and
// the soft shade under roofs from a height map, so it stays quick on phones.
import * as THREE from 'three';
import { rng } from '../../components/verse/worlds/kit';

/** The ground the height map and the lamp map cover: x, z, width, depth. */
export const AREA = { x: -72, z: -146, w: 164, d: 220 };
const TALLEST = 20;

/** A tiling noise picture: r and g are cloudy, b is fine grain. */
function noiseTexture() {
  const N = 256;
  const rand = rng(5);
  const layer = (cells: number) => {
    const grid = Float32Array.from({ length: cells * cells }, rand);
    const size = N / cells;
    return (x: number, y: number) => {
      const [u, v] = [x / size, y / size];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const s = (f: number) => f * f * (3 - 2 * f);
      const [fu, fv] = [s(u - i), s(v - j)];
      const at = (a: number, b: number) => grid[(a % cells) + (b % cells) * cells];
      return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
    };
  };
  const cloudy = () => {
    const octaves = [8, 16, 32, 64].map(layer);
    return (x: number, y: number) => octaves.reduce((sum, f, i) => sum + f(x, y) * 0.5 ** (i + 1), 0);
  };
  const [r, g, b] = [cloudy(), cloudy(), layer(64)];
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data.set([r(x, y) * 255, g(x, y) * 255, b(x, y) * 255, 255], (y * N + x) * 4);
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** A clump of leaves (left half) and a tuft of grass (right half), for the planting. */
function leafTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S * 2;
  c.height = S;
  const g = c.getContext('2d')!;
  const rand = rng(8);
  for (let i = 0; i < 150; i++) {
    const a = rand() * 6.283;
    const r = Math.sqrt(rand()) * S * 0.42;
    const l = Math.round(120 + rand() * 135);
    g.fillStyle = `rgb(${l},${l},${l})`;
    g.beginPath();
    g.ellipse(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, 7, 3.6, rand() * 3.14, 0, 6.284);
    g.fill();
  }
  for (let i = 0; i < 46; i++) {
    const x = S * (1.5 + (rand() - 0.5) * 0.3);
    const lean = (rand() - 0.5) * S * 0.75;
    const top = S * (0.04 + rand() * 0.5);
    const l = Math.round(130 + rand() * 125);
    g.strokeStyle = `rgb(${l},${l},${l})`;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(x, S);
    g.quadraticCurveTo(x + lean * 0.2, S * 0.5, x + lean, top);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** Warm light on the ground around each lamp, worked out once: r and g for the lamps of building phases 1 and 2, b for the stadium. */
function lampTexture(lamps: Lamp[], field: { x: number; z: number }) {
  const [w, h] = [AREA.w * 1.5, AREA.d * 1.5];
  const sum = new Float32Array(w * h * 3);
  const [sx, sz] = [AREA.w / w, AREA.d / h];
  for (const { x, y, z, power, phase } of lamps) {
    const R = 11;
    for (let j = Math.max(0, Math.floor((z - R - AREA.z) / sz)); j < Math.min(h, (z + R - AREA.z) / sz); j++) {
      for (let i = Math.max(0, Math.floor((x - R - AREA.x) / sx)); i < Math.min(w, (x + R - AREA.x) / sx); i++) {
        const q = (AREA.x + (i + 0.5) * sx - x) ** 2 + (AREA.z + (j + 0.5) * sz - z) ** 2;
        if (q < R * R) sum[(j * w + i) * 3 + phase - 1] += ((power * y) / Math.sqrt(q + y * y) / (q + y * y + 1.2)) * (1 - q / (R * R));
      }
    }
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const d = Math.hypot((AREA.x + i * sx - field.x) / 40, (AREA.z + j * sz - field.z) / 52);
    sum[(j * w + i) * 3 + 2] = THREE.MathUtils.smoothstep(1.25 - d, 0, 0.7);
  }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.min(255, sum[i * 3 + k] * (k < 2 ? 160 : 255));
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export interface Lamp { x: number; y: number; z: number; power: number; phase: 1 | 2 }

/** The light of one time of day. `turn` is the sun's bearing: positive east, negative west. */
export interface Look {
  top: number; mid: number; low: number; sun: number; cloud: number; fog: number; fogSun: number;
  power: number; elev: number; turn: number; fill: number; haze: number; clouds: number; exposure: number;
  /** How far the windows and lamps are lit, and how far everything is still a drawing. */
  lit: number; plan: number;
}

const BUILD = /* glsl */ `
attribute vec4 aPiv; attribute vec4 aWhen; attribute vec4 aOff; uniform float uClock;
vec3 buildAt(vec3 p) {
  vec3 when = aWhen.xyz * .01 - vec3(100., 0., 100.);
  float k = clamp((uClock - when.x) / max(when.y, .01) + 1., 0., 1.);
  if (k <= 0. || uClock > when.z) return vec3(0., -60., 0.);
  vec3 piv = aPiv.xyz / 40.;
  if (aWhen.w > 1.5) return piv + (p - piv) * (1. - pow(1. - k, 3.));
  if (aWhen.w > .5) return piv + (p - piv) * vec3(1., max(.0001, 1. - pow(1. - k, 3.)), 1.);
  return piv + (p - piv) * min(1., .25 + k * 2.) + aOff.xyz * .125 * (1. - pow(k, 2.6));
}`;
/** Trees, cars and people come in one by one at their own moment. */
const POP = /* glsl */ `
attribute float iAt; uniform float uClock;
float popped() { float k = clamp((uClock - iAt) / .9 + 1., 0., 1.); return k <= 0. ? 0. : 1. - pow(1. - k, 3.) * (1. + 1.2 * k); }`;

const NOISE = /* glsl */ `
uniform sampler2D uNoise;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float fbm(vec2 p) { return texture2D(uNoise, p * .125).r; }
float grain(vec2 p) { return texture2D(uNoise, p * .015625).b; }`;

const SKY = /* glsl */ `
uniform vec3 uTop, uMid, uLow, uSunC, uCloudC, uSunD; uniform float uClouds, uGlow, uDrift, uPlan;
vec3 skyAt(vec3 d, float detail) {
  float y = d.y;
  vec3 c = mix(uLow, uMid, smoothstep(-.02, .17, y));
  c = mix(c, uTop, smoothstep(.08, .6, y));
  float s = max(dot(d, uSunD), 0.);
  c += uSunC * (pow(s, 6.) * .10 + pow(s, 40.) * .35) * uGlow;
  if (y > .015) {
    vec2 p = d.xz / (y + .12) * 1.15 + vec2(uDrift, 0.);
    float n = fbm(p * vec2(1., 1.7) + fbm(p * .7) * .9 * detail);
    float k = smoothstep(1. - uClouds * .95, 1.32 - uClouds * .95, n) * smoothstep(.015, .16, y);
    vec3 lit = mix(uCloudC, mix(uMid, uCloudC, .45), smoothstep(.45, .95, n) * .75) + uSunC * pow(s, 10.) * .45 * uGlow;
    c = mix(c, lit, k * .86);
  }
  c = mix(c, uLow * vec3(.42, .40, .36), smoothstep(0., -.08, y));
  return mix(c, mix(vec3(.004, .035, .026), vec3(.001, .008, .006), smoothstep(-.05, .5, y)), uPlan);
}`;

const HAZE = /* glsl */ `
uniform vec3 uFogC, uFogS; uniform float uHaze;
vec3 haze(vec3 c, vec3 at) {
  vec3 v = at - cameraPosition;
  float d = length(v);
  float f = (1. - exp(-pow(d * uHaze, 1.25))) * mix(1., .55, smoothstep(0., 60., at.y));
  vec3 far = mix(uFogC, uFogS, pow(max(dot(v / d, uSunD), 0.), 6.));
  return mix(c, mix(far, vec3(.004, .035, .026), uPlan), clamp(f, 0., 1.));
}`;

const SURFACES = /* glsl */ `
varying vec3 vO; varying vec3 vN0; varying vec3 vW; varying vec4 vC; flat varying float vM;
uniform sampler2D uHeights, uLampMap; uniform vec4 uArea; uniform float uLit; uniform vec3 uLampOn;
float gShine; vec3 gBump; vec3 gEm;
float line(float x, float w, float s) {
  float d = abs(fract(x / s - .5) - .5) * s, f = fwidth(x) * .75;
  return (1. - smoothstep(w - f * .5, w + f, d)) * min(1., w * 2. / max(f, 1e-5));
}
// A pretend classroom behind each window, so the glass has depth.
vec3 room(vec3 p, vec3 rd, vec3 n, out float id) {
  vec3 t = abs(n.x) > .5 ? vec3(0, 0, 1) : vec3(1, 0, 0);
  vec2 q = vec2(dot(p, t), p.y); vec3 r = vec3(dot(rd, t), rd.y, -dot(rd, n)); vec3 sz = vec3(4.4, 2.8, 3.4);
  vec2 c = floor(q / sz.xy);
  id = h21(c + vec2(n.x * 3. + n.z * 7., floor((abs(n.x) > .5 ? p.x : p.z) * .3)));
  vec3 o = vec3(q - c * sz.xy, 0.), inv = 1. / max(abs(r), 1e-4);
  float tx = (r.x > 0. ? sz.x - o.x : o.x) * inv.x, ty = (r.y > 0. ? sz.y - o.y : o.y) * inv.y, tz = sz.z * inv.z;
  float tm = min(tx, min(ty, tz));
  vec3 h = o + r * tm, wall = id < .35 ? vec3(.80, .62, .22) : id < .6 ? vec3(.72, .30, .16) : vec3(.78, .76, .70), c0;
  if (tm == tz) {
    c0 = mix(vec3(.80, .78, .72), wall, step(.45, h21(c + 3.)));
    vec2 b = h.xy - vec2(2.2, 1.55);
    if (abs(b.x) < 1.05 && abs(b.y) < .42) c0 = id > .5 ? vec3(.17, .49, .84) : vec3(.95);
    if (h.y < .8) c0 *= .55;
  } else if (tm == ty) {
    c0 = r.y > 0. ? vec3(.62) + step(abs(fract(h.x / 2.2) - .5), .09) * step(.4, h.z) * step(h.z, 3.) * 5. : vec3(.20);
  } else c0 = wall * .85;
  return c0 * mix(1., .45, h.z / sz.z);
}
void surface(inout vec3 c) {
  gShine = 0.; gBump = vec3(0.); gEm = vec3(0.);
  vec3 N0 = normalize(vN0), an = abs(N0);
  int m = int(vM + .5);
  vec2 w = an.y > .6 ? vO.xz : (an.x > .5 ? vO.zy : vO.xy);
  if (m == 1) {
    if (an.y < .6) {
      float j = max(line(w.y + .02, .012, .92), line(w.x, .012, 2.3));
      c *= (1. - .42 * j) * (.965 + .07 * fbm(vec2(w.x * 2.3, w.y * .35)));
    } else c *= .93 + .1 * fbm(vO.xz * 1.2);
  } else if (m == 2 || m == 3) {
    if (an.y < .6) {
      float u = m == 2 ? w.x : w.y, P = m == 2 ? .22 : .26, ph = u / P * 6.28318, k = clamp(1. - fwidth(u) / P * 1.6, 0., 1.);
      gBump = (m == 2 ? (an.x > .5 ? vec3(0, 0, 1) : vec3(1, 0, 0)) : vec3(0, 1, 0)) * cos(ph) * .75 * k;
      c *= 1. - .22 * k * smoothstep(.2, 1., -sin(ph));
    }
  } else if (m == 4) {
    float j = max(line(w.x, .011, 2.4), line(w.y, .011, 2.4));
    c *= (.90 + .10 * h21(floor(w / 2.4 + .5))) * (.86 + .24 * fbm(w * .22)) * (1. - .45 * j) * (.95 + .1 * grain(w * 9.));
  } else if (m == 5) {
    c *= .74 + .4 * fbm(w * .35) + .18 * (grain(w * 26.) - .5);
  } else if (m == 6) {
    c *= .90 + .1 * fbm(w * .4);
    c = mix(c, c * vec3(.80, .74, .66), smoothstep(.45, .75, fbm(w * .9 + 20.)) * .35);
    c *= 1. - .16 * max(line(w.x, .012, 3.1), line(w.y, .012, 6.));
  } else if (m == 7) {
    float id; vec3 r = room(vO, normalize(vW - cameraPosition), N0, id);
    gEm = mix(r * .05, r * vec3(1., .86, .64) * .62 * step(.22, id) * (.55 + .45 * fract(id * 17.)), uLit);
    c = vec3(.012, .018, .018); gShine = 1.;
  } else if (m == 8) c *= .86 + .26 * fbm(w * 1.6) + .08 * (grain(w * 30.) - .5);
  else if (m == 9) {
    vec2 q = vO.xz - vec2(3.4, -94.2); q.y -= clamp(q.y, -17.5, 17.5);
    float lane = length(q) - 19.6;
    c = mix(c * (.88 + .22 * fbm(w * .8)), vec3(.86), line(lane, .022, .61) * step(-.1, lane) * step(lane, 5.55) * .9);
  } else if (m == 10) c *= .55 + .9 * (grain(w * 7.) * .6 + grain(w * 19.) * .4);
  else if (m == 11) gEm = c * mix(.15, 6., smoothstep(.25, .8, uLit));
  else if (m == 12) {
    float g = max(line(w.x, .02, .3), line(w.y, .02, .42));
    c *= 1. - .4 * g; gEm = c * (1. - .45 * g) * mix(.05, 1.05, uLit) * vec3(1., .93, .78);
  } else if (m == 13) gShine = .12;
  else if (m == 14) {
    if (an.y < .6) {
      // Homes: windows, garage doors and floor lines, all drawn on.
      vec2 g = vec2(w.x / 1.9, w.y / 1.6), i = floor(g), f = fract(g); float r = h21(i + floor(vO.xz * .05));
      vec2 a = abs(f - vec2(.5, .56));
      float win = step(a.x, .23) * step(a.y, .25) * step(.12, r), trim = step(a.x, .27) * step(a.y, .30) * step(.12, r) - win;
      if (w.y < 1.3 && w.y > 0.) { win = trim = 0.; c = mix(c, vec3(.62, .60, .56) * (r > .5 ? 1. : .45), step(abs(f.x - .5), .36) * step(w.y, 1.12) * .9); }
      c = mix(c * (.93 + .1 * fbm(w * .7)), vec3(.88), trim * .8);
      if (win > .5) { c = vec3(.05, .07, .08); gShine = .5; gEm = vec3(1., .66, .32) * uLit * step(.52, fract(r * 7.3)) * .75; }
      c = mix(c, vec3(.82), min(step(abs(w.y - 1.63), .07) + step(abs(w.y - 3.23), .07), 1.) * .55);
    }
  } else if (m == 15) c *= .85 + .28 * fbm(w * 1.1);
  else if (m == 17) c *= (.62 + .5 * fbm(w * .12) + .32 * fbm(w * .9) + .18 * (grain(w * 6.) - .5)) * (1. - .10 * smoothstep(.6, 1., sin((w.x * .3 + w.y + fbm(w * .08) * 9.) * 3.4)));
  else if (m == 18) { c *= 1. - .25 * line(w.x, .03, .55); gShine = .2; }
}
float heightAt(vec2 p, float lod) {
  vec2 u = (p - uArea.xy) * uArea.zw;
  return u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ? 0. : textureLod(uHeights, u, lod).r * ${TALLEST.toFixed(1)};
}
// How much sky a point sees: less at the foot of a wall and under a roof.
float openSky(vec3 p, vec3 n) {
  float o = .42 * clamp((heightAt(p.xz + n.xz * .5, 1.6) - p.y - .1) / 2., 0., 1.)
    + .26 * clamp((heightAt(p.xz + n.xz * 1.6, 3.2) - p.y) / 4., 0., 1.)
    + .22 * clamp((heightAt(p.xz + n.xz * 4., 4.8) - p.y) / 7., 0., 1.);
  return 1. - o;
}
vec3 lampLight(vec3 p, vec3 n) {
  vec2 u = (p.xz + n.xz * .9 - uArea.xy) * uArea.zw;
  if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return vec3(0.);
  vec3 l = texture2D(uLampMap, u).rgb * uLampOn;
  return vec3(1., .83, .58) * (l.r + l.g) * 1.7 * smoothstep(7., 3., p.y) * (n.y < -.5 ? .6 : 1.) + vec3(.86, .94, 1.) * l.b * (.35 + .65 * max(n.y, 0.));
}`;

const GRADE = /* glsl */ `vec3 CustomToneMapping(vec3 color) {
  vec3 c = color * toneMappingExposure;
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = pow(c, vec3(1. / 2.2));
  c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, .96);
  c = clamp((c - .5) * 1.04 + .5, 0., 1.);
  return pow(c, vec3(2.2));
}`;

/** Materials that share one set of lights, clocks and pictures. */
export function createSurfaces(lamps: Lamp[], field: { x: number; z: number }) {
  // The hook three.js leaves for a custom curve; only renderers that ask for CustomToneMapping use it.
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, GRADE);
  const noise = noiseTexture();
  const leaves = leafTexture();
  const lampMap = lampTexture(lamps, field);
  const heights = new THREE.WebGLRenderTarget(512, 688, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const c = () => ({ value: new THREE.Color() });
  const uniforms = {
    uClock: { value: 0 }, uNoise: { value: noise }, uLeaf: { value: leaves }, uHeights: { value: heights.texture }, uLampMap: { value: lampMap },
    uArea: { value: new THREE.Vector4(AREA.x, AREA.z, 1 / AREA.w, 1 / AREA.d) },
    uTop: c(), uMid: c(), uLow: c(), uSunC: c(), uCloudC: c(), uFogC: c(), uFogS: c(),
    uSunD: { value: new THREE.Vector3(0, 1, 0) }, uClouds: { value: 0.5 }, uGlow: { value: 1 }, uDrift: { value: 0 }, uHaze: { value: 0.001 },
    uLit: { value: 0 }, uPlan: { value: 0 }, uLampOn: { value: new THREE.Vector3() },
  };

  /** built: parts of the campus. each: instanced things. foliage: instanced leaf cards. still: plain shapes. */
  const make = (kind: 'built' | 'each' | 'foliage' | 'still') => {
    const m = new THREE.MeshLambertMaterial({ side: kind === 'foliage' ? THREE.DoubleSide : THREE.FrontSide, alphaToCoverage: kind === 'foliage' });
    if (kind === 'foliage') {
      // The alpha softens the leaves' edges; kept out of the canvas, or the page would show through them.
      Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    }
    const each = kind === 'each' || kind === 'foliage';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 aCol; varying vec3 vO; varying vec3 vN0; varying vec3 vW; varying vec4 vC; flat varying float vM; ${kind === 'foliage' ? 'attribute vec2 aUv;' : ''}\n${kind === 'built' ? BUILD : each ? POP : ''}`)
        .replace('#include <color_vertex>', `vC = vec4(pow(aCol.rgb / 255., vec3(2.2)), 0.); vM = aCol.a; ${each ? 'vC.rgb *= instanceColor;' : ''} ${kind === 'foliage' ? 'vLeaf = aUv;' : ''}`)
        .replace('#include <begin_vertex>', `vec3 transformed = ${kind === 'built' ? 'buildAt(position)' : each ? 'position * popped()' : 'position'}; vN0 = normal; vO = position;`)
        .replace('#include <fog_vertex>', `vec4 wq = vec4(transformed, 1.); ${each ? 'wq = instanceMatrix * wq; vN0 = mat3(instanceMatrix) * normal;' : ''} vW = (modelMatrix * wq).xyz; ${kind === 'built' ? '' : 'vO = vW;'}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}\n${SKY}\n${HAZE}\n${SURFACES}`)
        .replace('#include <color_fragment>', kind === 'foliage'
          ? 'vec4 leaf = texture2D(uLeaf, vLeaf); vec2 px = fwidth(vLeaf) * vec2(256., 128.); float a = leaf.a * (1. + max(0., log2(max(px.x, px.y))) * .3); diffuseColor = vec4(vC.rgb * leaf.r * 1.25, clamp((a - .5) / max(fwidth(a), .001) + .5, 0., 1.)); if (diffuseColor.a < .05) discard; gShine = 0.; gBump = gEm = vec3(0.);'
          : 'diffuseColor.rgb = vC.rgb; surface(diffuseColor.rgb);')
        .replace('#include <normal_fragment_maps>', kind === 'foliage' ? 'normal = normalize(vNormal);' : 'normal = normalize(normal + (viewMatrix * vec4(gBump, 0.)).xyz);')
        .replace('#include <aomap_fragment>', `
          vec3 wn = normalize(vN0);
          float open = openSky(vW, wn);
          reflectedLight.indirectDiffuse *= open;
          totalEmissiveRadiance += gEm;
          if (uLit > .01) totalEmissiveRadiance += diffuseColor.rgb * lampLight(vW, wn);
          if (gShine > 0.) {
            vec3 rd = normalize(vW - cameraPosition), up = reflect(rd, wn);
            up.y = abs(up.y);
            float fr = .07 + .93 * pow(1. - max(dot(-rd, wn), 0.), 5.);
            totalEmissiveRadiance = mix(totalEmissiveRadiance, skyAt(up, 0.) * mix(.5, 1., open), fr * gShine);
          }`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.008, .066, .05) * (.2 + 1.1 * dot(gl_FragColor.rgb, vec3(.33))), uPlan);
          gl_FragColor.rgb = haze(gl_FragColor.rgb, vW);`);
      if (kind === 'foliage') {
        s.vertexShader = s.vertexShader.replace('varying vec3 vO;', 'varying vec2 vLeaf; varying vec3 vO;');
        s.fragmentShader = s.fragmentShader.replace('varying vec3 vO;', 'uniform sampler2D uLeaf; varying vec2 vLeaf; varying vec3 vO;');
      }
    };
    m.customProgramCacheKey = () => `campus-${kind}`;
    return m;
  };
  /** The same shapes for the shadow map. */
  const makeDepth = (kind: 'built' | 'each' | 'foliage') => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: kind === 'foliage' ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uClock: uniforms.uClock, uLeaf: uniforms.uLeaf });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${kind === 'built' ? BUILD : POP}\n${kind === 'foliage' ? 'attribute vec2 aUv; varying vec2 vLeaf;' : ''}`)
        .replace('#include <begin_vertex>', `vec3 transformed = ${kind === 'built' ? 'buildAt(position)' : 'position * popped()'}; ${kind === 'foliage' ? 'vLeaf = aUv;' : ''}`);
      if (kind === 'foliage') {
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uLeaf; varying vec2 vLeaf;')
          .replace('#include <map_fragment>', 'if (texture2D(uLeaf, vLeaf).a < .35) discard;');
      }
    };
    m.customProgramCacheKey = () => `campus-depth-${kind}`;
    return m;
  };

  const built = make('built');
  const each = make('each');
  const foliage = make('foliage');
  const still = make('still');
  const depth = { built: makeDepth('built'), each: makeDepth('each'), foliage: makeDepth('foliage') };

  const height = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uClock: uniforms.uClock },
    vertexShader: `${BUILD} varying float vH; void main() { vec3 p = buildAt(position); vH = p.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying float vH; void main() { gl_FragColor = vec4(clamp(vH / ${TALLEST.toFixed(1)}, 0., 1.), 0., 0., 1.); }`,
  });
  // Straight down, top and bottom swapped so that z runs up the picture (which turns the faces inside out, hence DoubleSide).
  const above = new THREE.OrthographicCamera(-AREA.w / 2, AREA.w / 2, -AREA.d / 2, AREA.d / 2, 1, 90);
  above.position.set(AREA.x + AREA.w / 2, 60, AREA.z + AREA.d / 2);
  above.rotation.x = -Math.PI / 2;
  const plan = new THREE.Scene();

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `${NOISE}\n${SKY}\nuniform float uLit; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD), c = skyAt(d, 1.);
        c += uSunC * smoothstep(.9996, .9999, dot(d, uSunD)) * 14. * uGlow * (1. - uPlan) * (1. - uLit);
        if (uLit > .9 && d.y > 0.) {
          vec2 q = d.xz / (d.y + .35) * 150.;
          c += smoothstep(.988, 1., h21(floor(q))) * smoothstep(.42, 0., length(fract(q) - .5)) * smoothstep(.1, .5, d.y) * (1. - uPlan);
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.frustumCulled = false;
  // Last, so only the sky that shows is worked out.
  dome.renderOrder = 10;

  return {
    uniforms, built, each, foliage, still, depth, dome,
    /** Shapes the height map is made from. */
    addToPlan(geometry: THREE.BufferGeometry) {
      const m = new THREE.Mesh(geometry, height);
      m.frustumCulled = false;
      plan.add(m);
    },
    drawPlan(renderer: THREE.WebGLRenderer) {
      const tone = renderer.toneMapping;
      const auto = renderer.shadowMap.needsUpdate;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(heights);
      renderer.setClearColor(0, 1);
      renderer.clear();
      renderer.render(plan, above);
      renderer.setRenderTarget(null);
      renderer.toneMapping = tone;
      renderer.shadowMap.needsUpdate = auto;
    },
    setLook(l: Look) {
      const u = uniforms;
      u.uTop.value.setHex(l.top);
      u.uMid.value.setHex(l.mid);
      u.uLow.value.setHex(l.low);
      u.uSunC.value.setHex(l.sun);
      u.uCloudC.value.setHex(l.cloud);
      u.uFogC.value.setHex(l.fog);
      u.uFogS.value.setHex(l.fogSun);
      u.uClouds.value = l.clouds;
      u.uGlow.value = Math.min(1, l.power / 4);
      u.uHaze.value = l.haze;
      u.uLit.value = l.lit * (1 - l.plan);
      u.uPlan.value = l.plan;
      const e = THREE.MathUtils.degToRad(l.elev);
      const a = THREE.MathUtils.degToRad(l.turn);
      u.uSunD.value.set(-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    },
    dispose() {
      for (const t of [noise, leaves, lampMap, heights, height]) t.dispose();
    },
  };
}
export type Surfaces = ReturnType<typeof createSurfaces>;
