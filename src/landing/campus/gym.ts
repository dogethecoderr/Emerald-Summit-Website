// The gym the route flies through, matched by eye to the Summit's own photos. It
// stands where the real one does (GYM in tour.ts), in a scene of its own: you see
// into it through the glass by its front doors and out of it by a high window at
// the far end, so there is no cut on the way in or out. It is one mesh with its
// light worked out in the shader, so being indoors costs less than the campus.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, type Vec3 } from './builder';
import { GYM } from './tour';

/** What a surface is made of; the shader below draws each one. */
const R = { paint: 0, court: 1, lamp: 4, glass: 5, deck: 7 } as const;

/** Half as wide as the room, and how high it is. */
const [w, h] = [8.4, 5.8];
export const CEILING = h;
const depth = GYM.depth;

const PINE = 0x123f2b;
const STEEL = 0xd5d8d6;

class Parts {
  private list: THREE.BufferGeometry[] = [];
  /** `d` runs into the room. */
  box(x0: number, y0: number, d0: number, x1: number, y1: number, d1: number, hex: number, mat: number = R.paint) {
    this.list.push(paint(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(d1 - d0)).translate((x0 + x1) / 2, (y0 + y1) / 2, -(d0 + d1) / 2), hex, mat));
  }
  /** A straight bar between two points. */
  bar(a: Vec3, b: Vec3, thick: number, hex: number) {
    const [from, to] = [new THREE.Vector3(a[0], a[1], -a[2]), new THREE.Vector3(b[0], b[1], -b[2])];
    const m = new THREE.Matrix4().lookAt(from, to, Math.abs(from.x - to.x) + Math.abs(from.z - to.z) < 0.01 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).setPosition(from.clone().lerp(to, 0.5));
    this.list.push(paint(new THREE.BoxGeometry(thick, thick, from.distanceTo(to)).applyMatrix4(m), hex));
  }
  disc(x: number, y: number, d: number, r: number, high: number, hex: number, mat: number = R.paint) {
    this.list.push(paint(new THREE.CylinderGeometry(r, r, high, 20).translate(x, y, -d), hex, mat));
  }
  done() {
    return mergeGeometries(this.list);
  }
}

/** The bleachers are out on one side and folded away on the other; the steel is open above. */
function build(p: Parts) {
  const WALL = 0xd9d4c8;
  p.box(-w - 0.3, 0, -0.1, -w, h, depth, WALL);
  p.box(w, 0, -0.1, w + 0.3, h, depth, WALL);
  p.box(-w, h, -0.1, w, h + 0.3, depth, 0x2b2f31, R.deck);
  // The far wall, round the window you leave by.
  const [x0, x1, y0, y1] = [GYM.out.x0 - GYM.x, GYM.out.x1 - GYM.x, GYM.out.y0, GYM.out.y1];
  p.box(-w, 0, depth, w, y0, depth + 0.3, WALL);
  p.box(-w, y1, depth, w, h, depth + 0.3, WALL);
  p.box(-w, y0, depth, x0, y1, depth + 0.3, WALL);
  p.box(x1, y0, depth, w, y1, depth + 0.3, WALL);
  for (const x of [x0, x1]) p.box(x - 0.09, y0, depth - 0.1, x + 0.09, y1, depth + 0.32, 0x3a4040);
  for (const y of [y0, y1]) p.box(x0 - 0.09, y - 0.09, depth - 0.1, x1 + 0.09, y + 0.09, depth + 0.32, 0x3a4040);
  p.box(-w, 1.75, depth - 0.06, w, 1.95, depth, PINE);
  // Folded bleachers at the far end, with their pale steps.
  p.box(-w, 0, depth - 0.5, w, 1.75, depth, 0x10231c);
  for (let y = 0.2; y < 1.7; y += 0.22) p.box(-w, y, depth - 0.54, w, y + 0.03, depth - 0.5, 0x1d4a36);
  for (const x of [-6, -3.6, 3.6, 6]) for (let y = 0.1; y < 1.7; y += 0.11) p.box(x - 0.22, y, depth - 0.57, x + 0.22, y + 0.045, depth - 0.54, 0xb9bfba);
  // Out on the left.
  for (let i = 0; i < 8; i++) {
    const x = -w + 3.6 - i * 0.44;
    p.box(-w, 0, 3, x, 0.22 + i * 0.27, depth - 2, i % 2 ? 0x0f3524 : 0x0c2c1e);
    p.box(x - 0.3, 0.22 + i * 0.27, 3, x - 0.04, 0.27 + i * 0.27, depth - 2, 0x1a6b45);
    for (let d = 6; d < depth - 3; d += 5.2) p.box(x - 0.44, 0.22 + i * 0.27, d - 0.3, x + 0.02, 0.29 + i * 0.27, d + 0.3, 0xc3c8c3);
  }
  // The right side: pads, and braces in the wall above them.
  p.box(w - 0.12, 0.1, 0, w, 1.7, depth, PINE);
  for (let d = 1; d < depth; d += 1.2) p.box(w - 0.14, 0.1, d - 0.012, w - 0.1, 1.7, d + 0.012, 0x0a2b1c);
  for (let d = 2; d < depth - 3; d += 7.4) {
    p.box(w - 0.24, 1.7, d - 0.12, w, h, d + 0.12, STEEL);
    p.bar([w - 0.12, 1.8, d], [w - 0.12, h - 0.4, d + 3.7], 0.16, STEEL);
    p.bar([w - 0.12, 1.8, d + 7.4], [w - 0.12, h - 0.4, d + 3.7], 0.16, STEEL);
  }
  // High windows down both sides, framed: bare, the near end looks like a hole in the wall.
  for (const s of [-1, 1]) {
    p.box(s * (w - 0.02), 4.7, 4, s * (w - 0.04), 5.5, depth - 4, 0xffffff, R.glass);
    for (const y of [4.7, 5.5]) p.box(s * w, y - 0.07, 3.93, s * (w - 0.1), y + 0.07, depth - 3.93, 0x3a4040);
    for (let d = 4; d <= depth - 4; d += 1.5) p.box(s * w, 4.7, d - 0.05, s * (w - 0.1), 5.5, d + 0.05, 0x3a4040);
  }
  // Trusses, with round lights between them.
  for (let d = 2.4; d < depth; d += 4.4) {
    p.box(-w, h - 0.22, d - 0.07, w, h - 0.1, d + 0.07, 0x6d7472);
    p.box(-w, h - 0.98, d - 0.07, w, h - 0.88, d + 0.07, 0x6d7472);
    for (let i = 0; i < 12; i++) {
      const x = -w + (i * w) / 6;
      p.bar([x, i % 2 ? h - 0.2 : h - 0.92, d], [x + w / 6, i % 2 ? h - 0.92 : h - 0.2, d], 0.05, 0x6d7472);
    }
    for (const x of [-5.4, -1.8, 1.8, 5.4]) p.disc(x, h - 1.02, d + 2.2, 0.3, 0.12, 0xfff8e8, R.lamp);
  }
  // A hoop, folded up by the wall.
  p.box(w - 1.5, 3.1, depth / 2 - 0.7, w - 1.44, 4, depth / 2 + 0.7, 0xf2f4f2);
  p.bar([w - 1.4, 3.6, depth / 2], [w, 4.4, depth / 2], 0.09, 0x6d7472);
  p.disc(w - 1.85, 3.25, depth / 2, 0.23, 0.03, 0xd0532a);
}

const VERTEX = /* glsl */ `
attribute vec4 aCol; varying vec3 vC; flat varying float vM; varying vec3 vP; varying vec3 vN; varying vec3 vE;
void main() {
  vC = aCol.rgb / 255.; vM = aCol.a; vP = position; vN = normal;
  vec4 w = modelMatrix * vec4(position, 1.); vE = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** Written straight in screen colors: no lights and no tone curve, so rooms look the same on every device. */
const FRAGMENT = /* glsl */ `
uniform vec3 uRoom, uHigh, uLow; uniform float uLit, uVeil, uMirror, uCourt;
varying vec3 vC; flat varying float vM; varying vec3 vP; varying vec3 vN; varying vec3 vE;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + 1.), f.x), f.y); }
// A line of width w around d = 0, faded out once it is thinner than a dot.
float line(float d, float w) { float a = fwidth(d); return smoothstep(w + a, w, abs(d)) * min(1., w * 2.5 / a); }
void main() {
  vec3 n = normalize(vN), c = vC, p = vP; float d = -p.z, lit = 1.; int m = int(vM + .5);
  vec2 q = abs(n.y) > .5 ? vec2(p.x, d) : abs(n.x) > .5 ? vec2(d, p.y) : vec2(p.x, p.y);
  if (m == 1) {
    float plank = floor(p.x / .11), end = floor(d / 1.9 + h21(vec2(plank, 3.)) * 7.);
    c *= .93 + .12 * h21(vec2(plank, end)) + .03 * noise(vec2(p.x * 60., d * 3.));
    c = mix(c, c * .8, line(abs(fract(p.x / .11) - .5) - .5, .02) * .5);
    float side = abs(abs(p.x) - 4.55), far = length(vec2(p.x, d - uCourt));
    vec3 green = vec3(.03, .3, .19);
    c = mix(c, green, max(line(side, .05), max(line(d - uCourt, .05), line(far - 1.55, .05))) * step(abs(p.x), 4.62));
    c = mix(c, vec3(.08, .16, .3), smoothstep(1.32, 1.3, far) * step(.92, far) * .9);
    c = mix(c, vec3(.45, .36, .27), line(abs(p.x) - 3.3, .025) * .7);
  } else if (m == 5) {
    // Outside: sky, and the pale and green walls of the next building.
    float y = p.y / 3.2, far = noise(vec2(d * .6 + p.x, 2.)) * .25;
    vec3 wall = mix(vec3(.78, .8, .77), vec3(.1, .42, .27), step(.32, y) * step(y, .42));
    c = mix(mix(wall * mix(1., .28, uLit), uLow, .3), mix(uLow, uHigh, smoothstep(.5, 2., y)), smoothstep(.52 + far, .54 + far, y));
    lit = 1.; m = 4;
  } else if (m == 7) {
    c *= .78 + .3 * smoothstep(.2, .5, abs(fract(d / .3) - .5));
  }
  if (m != 4) {
    // Darker towards every corner, brighter under the lights.
    vec3 far = vec3(uRoom.x - abs(p.x), min(p.y, uRoom.y - p.y), uRoom.z - d);
    vec3 soft = mix(vec3(.62), vec3(1.), smoothstep(vec3(0.), vec3(1.7, 1.2, 1.9), max(far, 0.)));
    lit = (abs(n.x) > .5 ? soft.y * soft.z : abs(n.y) > .5 ? soft.x * soft.z : soft.x * soft.y);
    if (n.y > .5) lit *= .9 + .2 * smoothstep(.2, 1., .5 + .5 * cos(d * 2.244)) * smoothstep(uRoom.x, 0., abs(p.x));
    else if (n.y < -.5) lit *= .86; else lit *= abs(n.x) > .5 ? .92 : 1.;
    lit *= mix(1.04, .86, uLit);
    c *= mix(vec3(1.), vec3(1.03, .99, .92), uLit) * lit;
  }
  float alpha = 1.;
  if (uMirror > 0.) { float up = max(normalize(vE).y, 0.); alpha = mix(.96, .62, pow(1. - up, 5.) * uMirror); }
  c += (h21(gl_FragCoord.xy) - .5) / 160.;
  gl_FragColor = vec4(c * uVeil, alpha);
}`;

export function createGym() {
  const scene = new THREE.Scene();
  const shared = { uHigh: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uLit: { value: 0 }, uVeil: { value: 1 }, uRoom: { value: new THREE.Vector3(w, h, depth) }, uCourt: { value: depth / 2 } };
  const material = (mirror: number) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: mirror > 0, uniforms: { ...shared, uMirror: { value: mirror } } });
  const parts = new Parts();
  build(parts);
  const things = parts.done();
  const solid = new THREE.Mesh(things, material(0));
  const floor = new THREE.Mesh(paint(new THREE.PlaneGeometry(w * 2, depth + 0.4).rotateX(-Math.PI / 2).translate(0, 0, -depth / 2), 0xdcb888, R.court), material(1));
  floor.renderOrder = 1;
  // The gym again, upside down under a floor that lets a little of it through.
  const below = new THREE.Mesh(things, material(0));
  below.scale.y = -1;
  below.renderOrder = -1;
  for (const m of [solid, floor, below]) {
    m.position.set(GYM.x, 0, GYM.z);
    m.frustumCulled = false;
    scene.add(m);
  }
  return {
    scene,
    /** The sky in the windows, as screen colors, and how far it is night. */
    setSky(high: number, low: number, lit: number) {
      shared.uHigh.value.setHex(high, THREE.NoColorSpace);
      shared.uLow.value.setHex(low, THREE.NoColorSpace);
      shared.uLit.value = lit;
    },
    veil(light: number) {
      shared.uVeil.value = light;
    },
    dispose() {
      for (const m of [solid, floor, below]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
