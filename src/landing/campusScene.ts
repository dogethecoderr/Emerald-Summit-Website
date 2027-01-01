// The 3D campus behind the "EAF over the years" page and the landing page's past
// years: Emerald High built from blueprint to campus, with each Summit between
// the two building phases it really fell between. One unit is about 2 meters.
// The landing page gets one flight over it (`setProgress`, 0..1). The page gets
// the longer route in campus/tour.ts (`setProgress` in screens of scroll), past
// photos that rise along the way (campus/hang.ts) and once through the gym
// (campus/gym.ts).
//
// Seen from the front (the parking lot on the north side): the camera looks
// south, so +z is north and +x is west. The school is campus/school.ts, what
// stands around it campus/town.ts, the materials campus/surface.ts and the
// people campus/crowd.ts; this file is the light, the camera and the timeline.
import * as THREE from 'three';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { Font, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { clamp01, easeInOutCubic, easeOutCubic, phase } from '../components/verse/worlds/kit';
import { M, type Builder } from './campus/builder';
import { crane, crowd, party } from './campus/crowd';
import { CEILING, createGym } from './campus/gym';
import { Board, type Hung } from './campus/hang';
import letters from './campus/letters.json';
import { school, type Sign } from './campus/school';
import { createSurfaces, type Look, type Surfaces } from './campus/surface';
import { glance, GYM, PHASE_1, PHASE_2, PHASE_3, places, TOUR, TOUR_STOPS } from './campus/tour';
import { land, planting, town, traffic } from './campus/town';
import type { SkyTime } from './skyTime';

/** Where each stop of the landing page's flight sits on its 0..1 timeline. */
export const CAMPUS_STOPS = { start: 0, opens: 0.2, summit25: 0.36, tower: 0.54, summit26: 0.68, arts: 0.84, summit27: 1 } as const;
export type CampusStop = keyof typeof CAMPUS_STOPS;
export { TOUR_STOPS } from './campus/tour';

/** The build clock school.ts is written in, at points on the timeline. */
const CLOCK: { at: number; time: number }[] = [
  { at: PHASE_1[0], time: -1 }, { at: PHASE_1[1], time: 16.2 },
  { at: PHASE_2[0], time: 99 }, { at: PHASE_2[1], time: 108.2 },
  { at: PHASE_3[0], time: 199 }, { at: PHASE_3[1], time: 204.2 },
];
/** How long after each other the photos of a stop rise, in screens of scroll. */
const RISE: Record<string, number> = { arrive25: 0.12, show25: 0.22, eaf: 0.1, day26: 0.16, six26: 0.2 };
const FIELD = { x: 3.4, z: -94.2 };

/** The opening: the plan on a drawing board, whatever the time outside. */
const BLUEPRINT: Partial<Look> = { plan: 1, power: 1.6, elev: 38, turn: 40, fill: 1, exposure: 1, lit: 0 };
/** The light the campus is built in. */
const SKIES: Record<SkyTime, Look> = {
  morning: { top: 0x155fb4, mid: 0x5fa4e0, low: 0xf0e2cc, sun: 0xffdcae, cloud: 0xffffff, fog: 0xa9c8e0, fogSun: 0xf8e6c8, power: 4.8, elev: 27, turn: 62, fill: 0.86, haze: 0.0009, clouds: 0.5, exposure: 0.7, lit: 0.1, plan: 0 },
  day: { top: 0x0f56ae, mid: 0x4d97dc, low: 0xc2def0, sun: 0xfff0da, cloud: 0xffffff, fog: 0xa3c6e2, fogSun: 0xe8eef0, power: 4.8, elev: 48, turn: 36, fill: 0.86, haze: 0.0008, clouds: 0.46, exposure: 0.64, lit: 0, plan: 0 },
  evening: { top: 0x2a5a9c, mid: 0x8fa0c4, low: 0xffc08c, sun: 0xffb27a, cloud: 0xffc7a0, fog: 0xb0a4b0, fogSun: 0xffbb80, power: 4.2, elev: 13, turn: -52, fill: 0.78, haze: 0.0009, clouds: 0.55, exposure: 0.92, lit: 0.55, plan: 0 },
  night: { top: 0x0a1630, mid: 0x1b3262, low: 0x52608e, sun: 0xa9c0f0, cloud: 0x4a5c8c, fog: 0x25355c, fogSun: 0x55659a, power: 0.6, elev: 40, turn: 44, fill: 0.46, haze: 0.0011, clouds: 0.4, exposure: 1.6, lit: 1, plan: 0 },
};
const COLORS: (keyof Look)[] = ['top', 'mid', 'low', 'sun', 'cloud', 'fog', 'fogSun'];
const mixLook = (a: Look, b: Look, k: number): Look => {
  const out = { ...a };
  const [from, to] = [new THREE.Color(), new THREE.Color()];
  for (const key of Object.keys(a) as (keyof Look)[]) {
    out[key] = COLORS.includes(key) ? from.setHex(a[key]).lerp(to.setHex(b[key]), k).getHex() : a[key] + (b[key] - a[key]) * k;
  }
  return out;
};

const VIEWS: { at: number; pos: [number, number, number]; look: [number, number, number] }[] = [
  { at: 0, pos: [-86, 92, 128], look: [-3, 0, -30] },
  { at: 0.1, pos: [-68, 52, 104], look: [10, 0, 2] },
  { at: 0.2, pos: [-52, 30, 86], look: [6, 0, 8] },
  { at: 0.36, pos: [-8.8, 3.3, 46], look: [5.9, 2.1, 36] },
  { at: 0.46, pos: [-60, 40, 40], look: [4, 0, -20] },
  { at: 0.54, pos: [-80, 46, -30], look: [-1, 0, -71] },
  { at: 0.68, pos: [-3.4, 6.2, 34], look: [4.6, 2.6, 2] },
  { at: 0.76, pos: [0, 34, 104], look: [40, 0, 30] },
  { at: 0.84, pos: [22, 24, 92], look: [54, 2, 36] },
  { at: 1, pos: [-66, 50, 110], look: [4, 0, -14] },
];

/** The two entries of a timeline around p, and how far between them it is. */
function between<T extends { at: number }>(list: T[], p: number): [T, T, number] {
  let i = 0;
  while (i < list.length - 2 && p > list[i + 1].at) i++;
  return [list[i], list[i + 1], phase(p, list[i].at, list[i + 1].at)];
}

/** The letters are set a little apart, as the raised ones on the school are. */
const font = new Font({ ...letters, glyphs: Object.fromEntries(Object.entries(letters.glyphs).map(([k, v]) => [k, { ...v, ha: v.ha + 55 }])) } as unknown as FontData);

/** Raised letters on the buildings, in place once the wall is. */
function lettering(b: Builder, signs: Sign[]) {
  for (const { text, F, u, y, h, c, phase: when, big } of signs) {
    const g = new TextGeometry(text, { font, size: h, depth: 0.03, curveSegments: 3 });
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const turn = F.ax === 'z' ? (F.s > 0 ? 0 : Math.PI) : (F.s * Math.PI) / 2;
    const at = F.c + F.s * 0.03;
    const place = new THREE.Matrix4().makeRotationY(turn).setPosition(F.ax === 'x' ? at : u, y - h / 2, F.ax === 'x' ? u : at);
    b.geo(g.translate(-(min.x + max.x) / 2, 0, 0), place, c, M.metal, { at: when === 2 ? 104 : big ? 16 : 14, dur: 0.8, off: [F.ax === 'x' ? F.s * 3 : 0, 0, F.ax === 'z' ? F.s * 3 : 0] });
  }
}

/** The paint on the football field, drawn once: yard lines, numbers, EHS in the middle and EMERALD in both ends. */
function fieldPaint() {
  const S = 34;
  const c = document.createElement('canvas');
  const [w, h] = [(c.width = 25 * S), (c.height = 55 * S)];
  const g = c.getContext('2d')!;
  const yard = (45.72 * S) / 100;
  const end = (h - 45.72 * S) / 2;
  const write = (text: string, size: number, x: number, y: number, turn: number, edge = 0) => {
    const path = new Path2D();
    const shapes = font.generateShapes(text, size);
    let [x0, x1] = [Infinity, -Infinity];
    for (const s of shapes) for (const ring of [s.getPoints(4), ...s.holes.map((q) => q.getPoints(4))]) {
      ring.forEach((p, i) => {
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        if (i) path.lineTo(p.x, -p.y);
        else path.moveTo(p.x, -p.y);
      });
      path.closePath();
    }
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.translate(-(x0 + x1) / 2, size * 0.36);
    if (edge) {
      g.lineWidth = edge;
      g.strokeStyle = '#0a5b32';
      g.stroke(path);
    }
    g.fill(path, 'evenodd');
    g.restore();
  };
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 10; i += 2) g.fillRect(0, end + i * 10 * yard, w, 10 * yard);
  g.fillStyle = 'rgba(6,64,36,.85)';
  g.fillRect(0, 0, w, end);
  g.fillRect(0, h - end, w, end);
  g.fillStyle = '#f4f7f4';
  for (const [x, y, a, b] of [[0, 0, w, 6], [0, h - 6, w, 6], [0, 0, 7, h], [w - 7, 0, 7, h]]) g.fillRect(x, y, a, b);
  for (let i = 0; i <= 20; i++) g.fillRect(0, end + i * 5 * yard - 2, w, i % 20 ? 4 : 7);
  for (let i = 1; i < 100; i++) for (const x of [0.03, 0.35, 0.63, 0.95]) g.fillRect(w * x, end + i * yard - 1, 14, 2);
  for (let i = 1; i < 10; i++) {
    const n = String((i <= 5 ? i : 10 - i) * 10);
    write(n, 52, w * 0.14, end + i * 10 * yard, Math.PI / 2);
    write(n, 52, w * 0.86, end + i * 10 * yard, -Math.PI / 2);
  }
  write('EMERALD', 112, w / 2, end / 2, Math.PI);
  write('EMERALD', 112, w / 2, h - end / 2, 0);
  write('EHS', 270, w / 2, h / 2, Math.PI, 14);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(25, 55), new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0, transparent: true, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(FIELD.x, 0.062, FIELD.z);
  m.receiveShadow = true;
  return m;
}

/** The architects' drawing: the edges of every wall, floor and window, each glowing until the real one stands there. */
function drawing(lines: number[], s: Surfaces) {
  const g = new THREE.BufferGeometry();
  const all = new THREE.InterleavedBuffer(new Float32Array(lines), 4);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(all, 3, 0));
  g.setAttribute('at', new THREE.InterleavedBufferAttribute(all, 1, 3));
  const seen = { value: new THREE.Vector3() };
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uClock: s.uniforms.uClock, uSeen: seen },
    vertexShader: 'attribute float at; uniform float uClock; uniform vec3 uSeen; varying float vA; void main() { vA = (at < 50. ? uSeen.x : at < 150. ? uSeen.y : uSeen.z) * (1. - smoothstep(at - .9, at, uClock)); gl_Position = vA > 0. ? projectionMatrix * modelViewMatrix * vec4(position, 1.) : vec4(2., 2., 2., 1.); }',
    fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(.22, .95, .62, vA * .5); }',
  }));
  m.frustumCulled = false;
  m.renderOrder = 11;
  return { m, seen: seen.value };
}

export interface CampusScene {
  /** Done once every shader is ready, so the first picture is not a slow one. */
  ready: Promise<unknown>;
  setProgress(p: number): void;
  /** The next change of progress is a jump: it goes dark for a moment instead of flying there. */
  cut(): void;
  /** The photo at this point of the window: whose it is, and which one. */
  photoAt(x: number, y: number): { hang: string; n: number } | null;
  setTime(t: SkyTime): void;
  dispose(): void;
}

export function createCampusScene(canvas: HTMLCanvasElement, reduced: boolean, skyTime: SkyTime, pace = 4, photos?: Record<string, Hung[]> | null): CampusScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
  } catch {
    return null; // No WebGL: the page's still picture stays.
  }
  const small = canvas.clientWidth < 700;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Shadows are redrawn only while something is being built or the light changes.
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.8, 2400);

  const { b, signs, lamps, beds, trees } = school();
  lettering(b, signs);
  const surfaces = createSurfaces(lamps, FIELD);
  renderer.toneMapping = THREE.CustomToneMapping;
  const around = town();
  for (const x of [b, around.b]) {
    const { big, small: fine } = x.meshes(surfaces.built, surfaces.depth.built);
    scene.add(big, fine);
    surfaces.addToPlan(big.geometry);
  }
  const field = fieldPaint();
  scene.add(surfaces.dome, field, ...land(surfaces), ...planting(surfaces, trees, beds, around.trees, small), ...traffic(surfaces, around.cars));
  const plans = drawing(b.lines, surfaces);
  scene.add(plans.m);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a64, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -128, right: 128, top: 112, bottom: -112, near: 10, far: 520 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  sun.target.position.set(8, 0, -38);
  scene.add(hemi, sun, sun.target);

  // Tower cranes, up only while their phase is being built.
  const cranes = ([[-2.6, -21.5, 24, PHASE_1, 0.2], [-46, 14, 18, PHASE_1, 0.6], [46, 34, 21, PHASE_1, 2.4], [-3.5, -36, 23, PHASE_2, 0.3], [77.4, 50.4, 21, [PHASE_3[0], 2], 3.4]] as const).map(([x, z, h, [from, to], turn]) => {
    const { g, arm } = crane(surfaces, h);
    g.position.set(x, 0, z);
    scene.add(g);
    return { g, arm, from, to, turn };
  });

  // Summit day. The letters stood in front of the ticket window, facing the way in.
  const LETTERS_AT = new THREE.Vector3(7.1, 0.05, 38.95);
  const ehs = party(LETTERS_AT, -Math.PI / 2, 1.1);
  const guests = crowd(surfaces, small ? 130 : 280, beds, LETTERS_AT);
  scene.add(ehs, guests.group);

  // Glow around the stadium lights after dark.
  const halo = document.createElement('canvas');
  halo.width = halo.height = 64;
  const hg = halo.getContext('2d')!;
  const round = hg.createRadialGradient(32, 32, 0, 32, 32, 32);
  round.addColorStop(0, 'rgba(255,255,255,1)');
  round.addColorStop(0.2, 'rgba(225,240,255,.45)');
  round.addColorStop(1, 'rgba(190,220,255,0)');
  hg.fillStyle = round;
  hg.fillRect(0, 0, 64, 64);
  const glow = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(halo), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
  const glows = [-38.2, 36.1].flatMap((x) => [FIELD.z - 21, FIELD.z + 22].map((z) => {
    const sprite = new THREE.Sprite(glow);
    sprite.position.set(x, 14.9, z);
    sprite.scale.set(13, 9, 1);
    scene.add(sprite);
    return sprite;
  }));

  const flight = {
    pos: new THREE.CatmullRomCurve3(VIEWS.map((v) => new THREE.Vector3(...v.pos)), false, 'centripetal'),
    look: new THREE.CatmullRomCurve3(VIEWS.map((v) => new THREE.Vector3(...v.look)), false, 'centripetal'),
  };
  const target = new THREE.Vector3();
  const stops = Object.values(photos ? TOUR_STOPS : CAMPUS_STOPS);

  // The gym, and the glass by its doors: a pane that keeps this scene off that spot, so the gym drawn before it shows through.
  const gym = photos && createGym();
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(GYM.in.x1 - GYM.in.x0, GYM.in.y1 - GYM.in.y0), new THREE.MeshBasicMaterial({ colorWrite: false }));
  pane.position.set((GYM.in.x0 + GYM.in.x1) / 2, (GYM.in.y0 + GYM.in.y1) / 2, GYM.z + 0.2);
  pane.renderOrder = -100;
  pane.visible = false;
  scene.add(pane);
  const farEnd = GYM.z - GYM.depth;
  const NEAR = camera.near;

  const blank = new THREE.DataTexture(new Uint8Array([222, 228, 220, 255]), 1, 1);
  blank.colorSpace = THREE.SRGBColorSpace;
  blank.needsUpdate = true;
  /** The photos of each stop that is near enough to be set up. */
  const stands = new Map<string, { boards: Board[]; from: number }>();
  const prints: [Board, THREE.Texture][] = [];
  const ray = new THREE.Raycaster();
  let narrow = false;
  let spots = places(narrow);

  let want = 0;
  let at = 0;
  // A jump to another year goes dark and comes up again there, rather than racing through everything between.
  let jumping = false;
  let dark = 0;
  let drawnAt = -1;
  let shadowsDue = false;
  let shadowTurn = false;
  let light = '';
  let exposure = 1;
  // The sky outside, and the change to another one in progress.
  let sky = SKIES[skyTime];
  let skyFrom = sky;
  let skyTo = sky;
  let fade = 1;
  let time = 0;
  let quality = 1;
  let avg = 1 / 60;
  let judged = 0;
  let nextFrame = 0;
  let last = 0;
  let started = false;
  let disposed = false;
  const pointer = { x: 0, y: 0, cx: 0, cy: 0 };

  const setLight = (p: number) => {
    const now = mixLook({ ...sky, ...BLUEPRINT }, sky, easeInOutCubic(phase(p, 0.02, 0.1)));
    // The colors come through the change of light, not halfway between two skies.
    const key = Object.values(now).map((v) => v.toFixed(3)).join();
    if (key === light) return;
    light = key;
    surfaces.setLook(now);
    exposure = now.exposure;
    hemi.color.copy(surfaces.uniforms.uMid.value).lerp(surfaces.uniforms.uLow.value, 0.45);
    hemi.groundColor.setHex(now.sun).multiplyScalar(0.42);
    hemi.intensity = now.fill * 3.3;
    sun.color.setHex(now.sun);
    sun.intensity = now.power;
    sun.position.copy(sun.target.position).addScaledVector(surfaces.uniforms.uSunD.value, 250);
    shadowsDue = true;
  };

  /** Sets up the photos of the stops near `at`, and clears away the ones far behind or ahead. */
  const furnish = () => {
    for (const [stop, list] of Object.entries(spots)) {
      const from = TOUR_STOPS[stop];
      const near = at > from - 3.2 && at < from + 3.6;
      if (near && !stands.has(stop)) {
        const boards = photos![stop].slice(0, list.length).map((x, n) => new Board(x, n, list[n], blank, small ? 720 : 1080, stop === 'gym25' ? CEILING : undefined));
        for (const b of boards) {
          (b.mirror ? gym!.scene : scene).add(b.group, ...(b.mirror ? [b.mirror] : []));
          void b.load((board, map) => {
            if (disposed) return map.dispose();
            prints.push([board, map]);
          });
        }
        stands.set(stop, { boards, from });
      } else if (!near && stands.has(stop)) clear(stop);
    }
    // To the graphics card one at a time, so scrolling stays smooth.
    for (const [board, map] of prints.splice(0, 1)) {
      renderer.initTexture(map);
      board.show(map);
    }
    for (const [stop, { boards, from }] of stands) {
      // Up one after another just before you get there, and gone once you are well past.
      boards.forEach((b, n) => {
        if (!b.mirror) b.rise(at > from + 2.6 ? 0 : phase(at, from - 1 + n * RISE[stop], from - 0.45 + n * RISE[stop]));
        b.dim(1 - dark);
      });
    }
  };
  const clear = (stop: string) => {
    for (const b of stands.get(stop)!.boards) b.dispose();
    stands.delete(stop);
  };

  /** Where the camera is and what it looks at, how much is built and who is about. */
  const aim = () => {
    if (photos) {
      const shot = TOUR.shot(at);
      camera.position.set(...shot.pos);
      target.set(...shot.look);
      return shot;
    }
    const [v0, , k] = between(VIEWS, at);
    const u = (VIEWS.indexOf(v0) + k) / (VIEWS.length - 1);
    flight.pos.getPoint(u, camera.position);
    flight.look.getPoint(u, target);
    return { p: at, near: 0, people: Math.max(phase(at, 0.28, 0.33) - phase(at, 0.39, 0.42), phase(at, 0.6, 0.65) - phase(at, 0.71, 0.74), phase(at, 0.93, 0.99)) };
  };

  /** The part of the picture the gym's glass takes up, from -1 to 1 each way (all of it when some of the glass is beside you), or null when it is out of view. */
  const corner = new THREE.Vector3();
  const glass = () => {
    let [x0, y0, x1, y1] = [1, 1, -1, -1];
    let beside = 0;
    for (const [cx, cy] of [[GYM.in.x0, GYM.in.y0], [GYM.in.x1, GYM.in.y0], [GYM.in.x0, GYM.in.y1], [GYM.in.x1, GYM.in.y1]]) {
      corner.set(cx, cy, GYM.z + 0.2).applyMatrix4(camera.matrixWorldInverse);
      if (corner.z > -0.05) {
        beside++;
        continue;
      }
      corner.applyMatrix4(camera.projectionMatrix);
      [x0, x1, y0, y1] = [Math.min(x0, corner.x), Math.max(x1, corner.x), Math.min(y0, corner.y), Math.max(y1, corner.y)];
    }
    if (beside) return beside < 4 ? [-1, -1, 1, 1] : null;
    return x0 < 1 && x1 > -1 && y0 < 1 && y1 > -1 ? [x0, y0, x1, y1] : null;
  };
  /** Only that part needs drawing twice. */
  const cropTo = ([x0, y0, x1, y1]: number[]) => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const px = (v: number, size: number) => ((Math.max(-1, Math.min(1, v)) + 1) / 2) * size;
    renderer.setScissor(px(x0, w) - 2, px(y0, h) - 2, px(x1, w) - px(x0, w) + 4, px(y1, h) - px(y0, h) + 4);
    renderer.setScissorTest(true);
  };

  /** Leaves out everything on this side of the gym's far window, whichever way the camera is turned (the near plane laid along that wall). */
  const wall = new THREE.Plane();
  const clip = new THREE.Vector4();
  const fromFarWindow = () => {
    wall.normal.set(0, 0, -1);
    wall.constant = farEnd - 0.4;
    wall.applyMatrix4(camera.matrixWorldInverse);
    const m = camera.projectionMatrix.elements;
    const { x, y, z } = wall.normal;
    clip.set(x, y, z, wall.constant);
    clip.multiplyScalar(2 / (x * ((Math.sign(x) + m[8]) / m[0]) + y * ((Math.sign(y) + m[9]) / m[5]) - z + wall.constant * ((1 + m[10]) / m[14])));
    [m[2], m[6], m[10], m[14]] = [clip.x, clip.y, clip.z + 1, clip.w];
  };

  const draw = () => {
    // With reduced motion the page shows the photos itself.
    if (photos && !reduced) furnish();
    const { p, people, near } = aim();
    const far = Math.min(1, camera.position.distanceTo(target) / 90);
    // An upright screen is narrow, so it stands back from the close views.
    if (camera.aspect < 1) camera.position.lerp(target, -0.7 * (1 - far) * (1 - near));
    // The landing page's view sways a little; the page's own stays level and still.
    if (!photos) {
      camera.position.x += pointer.cx * 1.6 * far;
      camera.position.y += (Math.sin(time * 0.3) * 0.25 - pointer.cy) * far;
    }
    camera.lookAt(target);
    if (photos) camera.rotateOnWorldAxis(camera.up, -glance(pointer.cx));
    camera.updateMatrixWorld();

    const { x, z } = camera.position;
    // Right at a doorway it fills the whole view, however far the cursor has turned it, and that is when the two scenes trade places.
    const inside = !!gym && Math.abs(x - GYM.x) < 8 && z < GYM.z + 0.6 && z > farEnd + 0.9;
    const peek = gym && !inside && z > GYM.z && z < GYM.z + 50 && at < TOUR_STOPS.gym25 ? glass() : null;
    if (gym && (inside || peek)) {
      gym.setSky(sky.mid, sky.low, sky.lit);
      gym.veil(1 - dark);
    }
    if (gym && (inside || peek)) {
      // What shows of the campus through the far window first, and the gym over it.
      renderer.clear();
      if (peek) cropTo(peek);
      fromFarWindow();
      pane.visible = false;
      campus(p, people);
      camera.updateProjectionMatrix();
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(gym.scene, camera);
      if (peek) {
        // Still outside: the campus again, everywhere but in the glass.
        renderer.setScissorTest(false);
        renderer.clearDepth();
        // Up at the glass it has to see closer than usual, or the pane would be cut away.
        camera.near = Math.min(NEAR, Math.max(0.05, (z - GYM.z - 0.2) * 0.35));
        camera.updateProjectionMatrix();
        pane.visible = true;
        campus(p, people);
        pane.visible = false;
        camera.near = NEAR;
        camera.updateProjectionMatrix();
      }
      renderer.autoClear = true;
    } else {
      // On the way out through the far window, the wall around it stays out of the picture until it is behind you.
      const leaving = !!gym && Math.abs(x - GYM.x) < 8 && z <= farEnd + 0.9 && z > farEnd - 0.3;
      if (leaving) fromFarWindow();
      campus(p, people);
      if (leaving) camera.updateProjectionMatrix();
    }
  };

  const campus = (p: number, people: number) => {
    surfaces.uniforms.uDrift.value = time * 0.004;
    const summit = clamp01(people);
    if (Math.abs(at - drawnAt) > 1e-5) {
      drawnAt = at;
      setLight(p);
      const [c0, c1, ck] = between(CLOCK, p);
      const clock = c0.time + (c1.time - c0.time) * ck;
      if (clock !== surfaces.uniforms.uClock.value) {
        surfaces.uniforms.uClock.value = clock;
        shadowsDue = true;
      }
      field.visible = clock > 105.8;
      const second = phase(p, 0.46, 0.53);
      surfaces.uniforms.uLampOn.value.set(phase(p, 0.13, 0.19), second, second * phase(surfaces.uniforms.uLit.value, 0.5, 1) * 0.9);
      glow.opacity = second * phase(surfaces.uniforms.uLit.value, 0.5, 1) * 0.9;
      field.material.emissiveIntensity = glow.opacity * 0.75;
      // Smaller from close by, where it would white out the field behind it.
      for (const g of glows) {
        g.visible = glow.opacity > 0;
        const size = Math.min(1, g.position.distanceTo(camera.position) / 130);
        g.scale.set(13 * size, 9 * size, 1);
      }

      // The whole plan shows at the start; the later phases fade off it and are drawn again just before their work begins.
      const open = 1 - phase(p, 0.03, 0.09);
      plans.seen.set(1, Math.max(0.4 * open, phase(p, PHASE_2[0] - 0.035, PHASE_2[0])), Math.max(0.4 * open, phase(p, PHASE_3[0] - 0.035, PHASE_3[0])));
      for (const c of cranes) {
        const up = easeInOutCubic(phase(p, c.from - 0.02, c.from + 0.015) * (1 - phase(p, c.to - 0.02, c.to + 0.01)));
        if (up !== c.g.scale.y) shadowsDue = true;
        c.g.visible = up > 0;
        c.g.scale.set(1, Math.max(0.001, up), 1);
      }
      // The lit letters were there in '25.
      ehs.visible = summit > 0 && p < 0.5;
      guests.group.visible = summit > 0;
      ehs.scale.setScalar(Math.max(0.001, easeOutCubic(summit)));
    }
    for (const c of cranes) if (c.g.visible) c.arm.rotation.y = c.turn + Math.sin(time * 0.12 + c.turn) * 0.7;
    if (summit > 0) guests.update(time, summit);
    // Shadows follow at half the frame rate while things move, and always catch up once they stop.
    if (shadowsDue && (reduced || (shadowTurn = !shadowTurn))) {
      surfaces.drawPlan(renderer);
      renderer.shadowMap.needsUpdate = true;
      shadowsDue = false;
    }
    renderer.toneMappingExposure = exposure * (1 - dark);
    renderer.render(scene, camera);
  };

  /** The words sit on the left (on a phone, at the bottom), so the campus moves over to make room for them. */
  const lens = (w: number, h: number) => {
    camera.fov = w < h ? 50 : 34;
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else camera.setViewOffset(w, h, 0, h * (photos ? 0.14 : 0.24), w, h);
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    lens(w, h);
    if (narrow !== w < h) {
      narrow = w < h;
      spots = places(narrow);
      for (const stop of [...stands.keys()]) clear(stop);
    }
    if (started) draw();
  };

  const tick = (now: number) => {
    nextFrame = requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const dt = Math.min(raw, 0.05);
    time += dt;
    if (fade < 1) {
      fade = Math.min(1, fade + dt / 1.2);
      sky = mixLook(skyFrom, skyTo, easeInOutCubic(fade));
      drawnAt = -1;
    }
    const ease = 1 - Math.exp(-dt * pace);
    if (jumping) {
      dark = Math.min(1, dark + dt / 0.25);
      if (dark === 1) {
        at = want;
        jumping = false;
      }
    } else {
      dark = Math.max(0, dark - dt / 0.45);
      at = Math.abs(want - at) < 1e-4 ? want : at + (want - at) * ease;
    }
    // On the page the view turns with the cursor, at its own gentle speed however fast the scroll is.
    const turn = photos ? 1 - Math.exp(-dt * 4) : ease;
    pointer.cx += (pointer.x - pointer.cx) * turn;
    pointer.cy += (pointer.y - pointer.cy) * turn;
    if (raw < 0.25) {
      // Capped, so one long frame (loading, another tab) can't lower the resolution by itself.
      avg += (Math.min(raw, 0.05) - avg) * 0.05;
      judged += raw;
      if (judged > 2.5 && avg > 1 / 36 && quality > 0.625) {
        judged = 0;
        quality -= 0.1875;
        resize();
      }
    }
    draw();
  };
  const onMove = (e: PointerEvent) => {
    // A finger is scrolling, not looking round, and the page behind an open photo keeps still.
    if (photos && (e.pointerType === 'touch' || (e.target instanceof Element && e.target.closest('.st, .st-overlay')))) return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  /** Straight ahead again once the cursor leaves the window. */
  const onLeave = () => {
    pointer.x = pointer.y = 0;
  };
  let onScreen = true;
  const onVisible = () => {
    cancelAnimationFrame(nextFrame);
    last = 0;
    if (started && !document.hidden && onScreen) nextFrame = requestAnimationFrame(tick);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  // Scrolled out of view, it stops drawing.
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (!reduced) onVisible();
  });
  io.observe(canvas);
  resize();
  if (!reduced) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVisible);
  }
  // Every shader up front, so none is built in the middle of a scroll.
  const ready = Promise.all([renderer.compileAsync(scene, camera), gym && renderer.compileAsync(gym.scene, camera)]).then(() => {
    if (disposed) return;
    started = true;
    // The page opens where it stands, not gliding in from the start.
    if (photos) at = want;
    drawnAt = -1;
    draw();
    if (!reduced) onVisible();
  });

  return {
    ready,
    setProgress(p) {
      if (!reduced) {
        want = Math.max(0, Math.min(stops[stops.length - 1], p));
        return;
      }
      // Reduced motion: one still picture per stop, no flying or building.
      const still = stops.reduce((x, y) => (Math.abs(y - p) < Math.abs(x - p) ? y : x));
      if (still === at && drawnAt >= 0) return;
      at = still;
      if (started) draw();
    },
    cut() {
      jumping = !reduced;
    },
    photoAt(x, y) {
      if (!started || jumping) return null;
      const box = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), camera);
      const shown = [...stands].flatMap(([hang, { boards }]) => boards.map((b, n) => ({ hang, n, mesh: b.mesh, on: b.group.visible }))).filter((b) => b.on);
      const [hit] = ray.intersectObjects(shown.map((b) => b.mesh));
      const b = hit && shown.find((q) => q.mesh === hit.object);
      return b ? { hang: b.hang, n: b.n } : null;
    },
    setTime(t) {
      if (SKIES[t] === skyTo) return;
      skyFrom = sky;
      skyTo = SKIES[t];
      fade = 0;
      if (!reduced) return;
      sky = skyTo;
      fade = 1;
      drawnAt = -1;
      if (started) draw();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(nextFrame);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisible);
      for (const stop of [...stands.keys()]) clear(stop);
      gym?.dispose();
      for (const [, map] of prints) map.dispose();
      blank.dispose();
      scene.traverse((x) => {
        const m = x as Partial<THREE.InstancedMesh>;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
        if (m.isInstancedMesh) m.dispose?.();
      });
      surfaces.dispose();
      field.material.map?.dispose();
      glow.map?.dispose();
      renderer.dispose();
    },
  };
}
