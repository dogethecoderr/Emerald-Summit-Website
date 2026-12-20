// The keynote page's background: the Golden Gate Bridge from pre-dawn to sunrise.
// Scrolling (`setProgress`, 0..1) flies the camera from the water, through the
// near tower, along the deck and up toward the far tower while the sun rises
// behind it. One unit is 10 meters, heights drawn a little taller than life.
//
// It has its own renderer, not the discipline worlds' engine, whose camera only
// orbits a centred object. Reduced motion draws one still frame. It pauses in a
// hidden tab and drops its resolution when frames run long.
import * as THREE from 'three';
import { TAU, clamp01, rng } from '../components/verse/worlds/kit';

const HALF_SPAN = 64;
const SIDE_END = 98;
const TOWER_TOP = 25;
const DECK = 6.7;
const CABLE_X = 1.45;

const SKY_GLSL = /* glsl */ `
  uniform vec3 uSun; uniform float uDawn;
  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 zenith = mix(vec3(0.004, 0.011, 0.05), vec3(0.018, 0.07, 0.26), uDawn);
    vec3 low = mix(vec3(0.02, 0.055, 0.2), vec3(0.1, 0.17, 0.36), uDawn);
    vec3 c = mix(low, zenith, pow(min(h * 1.7, 1.0), 0.55));
    float s = max(dot(d, uSun), 0.0);
    float band = exp(-h * 7.0);
    c = mix(c, vec3(0.95, 0.31, 0.045), pow(s, 4.0) * band * (0.4 + 0.45 * uDawn));
    c = mix(c, vec3(1.25, 0.62, 0.1), pow(s, 40.0) * (0.25 + 0.55 * uDawn));
    return c;
  }
`;

/** The main cable's height at z: a parabola between the towers, a straighter run down each side. */
function cableY(z: number) {
  const a = Math.abs(z);
  if (a <= HALF_SPAN) return 8 + (TOWER_TOP - 8) * (a / HALF_SPAN) ** 2;
  const k = (a - HALF_SPAN) / (SIDE_END - HALF_SPAN);
  return TOWER_TOP + (DECK + 0.6 - TOWER_TOP) * k - Math.sin(k * Math.PI) * 1.4;
}

/** Everything boxy on the bridge, as [x, y, z, width, height, depth, tilt about z or x]. */
type Box = { p: [number, number, number]; s: [number, number, number]; rx?: number; rz?: number };

function bridgeBoxes(): Box[] {
  const out: Box[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, rz = 0) =>
    out.push({ p: [x, y, z], s: [w, h, d], rx, rz });

  for (const tz of [-HALF_SPAN, HALF_SPAN]) {
    for (const x of [-CABLE_X, CABLE_X]) {
      // Each leg steps in as it rises, with a raised rib on every face.
      const steps = [[0.5, 7.2, 1.2, 2], [7.2, 12.4, 1.02, 1.7], [12.4, 17.2, 0.88, 1.45], [17.2, 21.4, 0.76, 1.25], [21.4, TOWER_TOP, 0.66, 1.08]];
      for (const [y0, y1, w, d] of steps) {
        box(x, (y0 + y1) / 2, tz, w, y1 - y0, d);
        box(x, (y0 + y1) / 2, tz, w * 0.42, y1 - y0 - 0.25, d + 0.16);
        box(x, (y0 + y1) / 2, tz, w + 0.12, y1 - y0 - 0.25, d * 0.45);
      }
      box(x, TOWER_TOP + 0.18, tz, 0.9, 0.36, 1.3);
    }
    // Portal struts above the road, thicker toward the bottom, each with its stepped corners.
    for (const [y, h] of [[11.9, 1.5], [16.7, 1.3], [20.9, 1.1], [24.4, 1.1]]) {
      box(0, y, tz, CABLE_X * 2, h, 0.8);
      box(0, y, tz, CABLE_X * 2, h * 0.5, 1);
      for (const side of [-1, 1]) box(side * (CABLE_X - 0.6), y - h / 2 - 0.14, tz, 0.34, 0.3, 0.7);
    }
    // Cross bracing under the road.
    const brace = Math.hypot(CABLE_X * 2, 2.8);
    const tilt = Math.atan2(2.8, CABLE_X * 2);
    for (const y of [2, 4.8]) for (const s of [-1, 1]) box(0, y, tz, brace, 0.3, 0.5, 0, s * tilt);
  }

  // Suspenders, and the truss under the deck.
  for (let z = -SIDE_END + 1.5; z < SIDE_END; z += 1.5) {
    if (Math.abs(Math.abs(z) - HALF_SPAN) < 1) continue;
    const top = cableY(z);
    for (const x of [-CABLE_X, CABLE_X]) if (top - DECK > 0.4) box(x, (top + DECK) / 2, z, 0.05, top - DECK, 0.05);
  }
  for (let z = -148.5, i = 0; z < 150; z += 1.5, i++) {
    for (const x of [-CABLE_X, CABLE_X]) {
      box(x, DECK - 0.6, z, 0.09, 0.09, 1.75, (i % 2 ? 1 : -1) * 0.52);
      box(x, DECK + 0.36, z, 0.05, 0.4, 0.05);
    }
    box(0, DECK - 1, z - 0.75, CABLE_X * 2, 0.09, 0.09);
  }
  for (const x of [-CABLE_X, CABLE_X]) {
    box(x, DECK - 0.05, 0, 0.14, 0.24, 300);
    box(x, DECK - 1, 0, 0.14, 0.14, 300);
    box(x, DECK + 0.56, 0, 0.07, 0.07, 300);
  }
  return out;
}

export interface BridgeScene {
  setProgress(p: number): void;
  dispose(): void;
}

type Key = { at: number; pos: [number, number, number]; look: [number, number, number] };
const PATH: Key[] = [
  { at: 0, pos: [-25, 3.4, 112], look: [2, 13.5, 10] },
  { at: 0.2, pos: [-13, 8, 100], look: [0, 13, 20] },
  { at: 0.35, pos: [0, 9.1, 86], look: [0, 12, 20] },
  // On the centre line well before the tower (z 64), so the curve can't swing into a leg.
  { at: 0.43, pos: [0, 9.1, 73], look: [0, 12, 0] },
  { at: 0.64, pos: [0, 8.9, 22], look: [0, 12, -50] },
  { at: 0.78, pos: [0, 10, -8], look: [0, 13.5, -64] },
  { at: 1, pos: [7, 20, -2], look: [-1, 13, -70] },
];

export function createBridgeScene(canvas: HTMLCanvasElement, reduced: boolean): BridgeScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
  } catch {
    return null; // No WebGL: the page's still picture stays.
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x0b1a44, 0.0062);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(42, 1, 0.4, 2000);
  const sky = { uSun: { value: new THREE.Vector3(0, 0, -1) }, uDawn: { value: 0 } };
  const time = { value: 0 };

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: sky,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vDir; ${SKY_GLSL}
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = skyColor(d);
          c += vec3(3.2, 2.1, 0.95) * smoothstep(0.99915, 0.99945, dot(d, uSun)) * smoothstep(-0.004, 0.004, d.y);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(dome);

  // The bay mirrors the same sky, broken up by ripples that calm with distance.
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1700, 1700).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { ...sky, uTime: time },
      vertexShader: 'varying vec3 vPos; void main() { vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vPos; uniform float uTime; ${SKY_GLSL}
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        // Finer ripples fade out with distance, where they would only shimmer.
        float waves(vec2 p, float dist) {
          // Bent, and each octave turned, so the noise grid never shows as straight lines.
          p += 0.9 * sin(p.yx * 0.83 + uTime * 0.15) + 0.5 * sin(p.yx * 2.1 + vec2(1.7, 4.2));
          mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
          vec2 a = turn * p, b = turn * turn * p, c = turn * turn * turn * p;
          return noise(a * 0.4 + uTime * 0.2) + 0.45 * noise(b * 1.1 - uTime * 0.32) * exp(-dist * 0.012) + 0.2 * noise(c * 2.6 + uTime * 0.5) * exp(-dist * 0.035);
        }
        void main() {
          vec3 toEye = cameraPosition - vPos;
          float dist = length(toEye);
          vec3 v = toEye / dist;
          float rough = 0.3 / (1.0 + dist * 0.016);
          float w = waves(vPos.xz, dist);
          vec3 n = normalize(vec3((w - waves(vPos.xz + vec2(0.35, 0.0), dist)) * rough * 2.0, 1.0, (w - waves(vPos.xz + vec2(0.0, 0.35), dist)) * rough * 2.0));
          vec3 r = reflect(-v, n); r.y = abs(r.y);
          float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
          vec3 deep = mix(vec3(0.003, 0.009, 0.035), vec3(0.008, 0.035, 0.095), uDawn);
          vec3 c = mix(deep, skyColor(normalize(r)), fresnel);
          c += vec3(1.6, 0.85, 0.3) * pow(max(dot(normalize(r), normalize(vec3(uSun.x, max(uSun.y, 0.015), uSun.z))), 0.0), 320.0) * (0.15 + uDawn);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(water);

  // International Orange.
  const paint = new THREE.MeshStandardMaterial({ color: 0xe0561c, roughness: 0.62, metalness: 0.1 });
  const boxes = bridgeBoxes();
  const steel = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), paint, boxes.length);
  const o = new THREE.Object3D();
  boxes.forEach((b, i) => {
    o.position.set(...b.p);
    o.scale.set(...b.s);
    o.rotation.set(b.rx ?? 0, 0, b.rz ?? 0);
    o.updateMatrix();
    steel.setMatrixAt(i, o.matrix);
  });
  steel.frustumCulled = false;
  scene.add(steel);
  for (const x of [-CABLE_X, CABLE_X]) {
    const pts = Array.from({ length: 141 }, (_, i) => {
      const z = -SIDE_END + (i / 140) * SIDE_END * 2;
      return new THREE.Vector3(x, cableY(z), z);
    });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 280, 0.13, 8), paint));
  }
  const road = new THREE.Mesh(new THREE.BoxGeometry(CABLE_X * 2 - 0.1, 0.16, 300), new THREE.MeshStandardMaterial({ color: 0x1a2136, roughness: 0.9 }));
  road.position.y = DECK;
  const concrete = new THREE.MeshStandardMaterial({ color: 0x57617c, roughness: 0.95 });
  scene.add(road);
  for (const z of [-HALF_SPAN, HALF_SPAN]) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.5, 1.5, 28), concrete);
    pier.scale.z = 1.25;
    pier.position.set(0, 0.4, z);
    scene.add(pier);
  }

  // The headlands, low in the middle so the sun has somewhere to rise.
  const rand = rng(27);
  const land = new THREE.PlaneGeometry(520, 170, 130, 42).rotateX(-Math.PI / 2);
  const lp = land.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i);
    const z = lp.getZ(i);
    const edge = clamp01((85 - Math.abs(z)) / 60);
    const away = clamp01((Math.abs(x + 6) - 10) / 90);
    const bumps = 0.62 + 0.22 * Math.sin(x * 0.055 + 1.3) + 0.14 * Math.sin(x * 0.13 + z * 0.07) + 0.1 * Math.sin(z * 0.12 - x * 0.04);
    lp.setY(i, -1.5 + edge * (4.5 + 38 * away) * bumps);
  }
  land.computeVertexNormals();
  const hills = new THREE.Mesh(land, new THREE.MeshStandardMaterial({ color: 0x14264a, roughness: 1 }));
  hills.position.z = -190;
  scene.add(hills);

  // Soft round sprite for the lamps, the traffic and the fog.
  const dot = document.createElement('canvas');
  dot.width = dot.height = 128;
  const g = dot.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.42)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const soft = new THREE.CanvasTexture(dot);

  const points = (pos: number[], color: number, size: number, attenuate = true) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: soft, color, size, sizeAttenuation: attenuate, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: attenuate });
    const p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    scene.add(p);
    return p;
  };
  const lampPos: number[] = [];
  for (let z = -146; z < 147; z += 4) for (const x of [-CABLE_X, CABLE_X]) lampPos.push(x, DECK + 1.5, z);
  for (const z of [-HALF_SPAN, HALF_SPAN]) for (const x of [-CABLE_X, CABLE_X]) lampPos.push(x, TOWER_TOP + 0.9, z);
  const lamps = points(lampPos, 0xffb84a, 1.1);
  const starPos: number[] = [];
  for (let i = 0; i < 420; i++) {
    const a = rand() * TAU;
    const y = 0.08 + rand() * 0.85;
    const r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850);
  }
  const stars = points(starPos, 0xcfdcff, 2.6, false);
  const CARS = 34;
  const lane = () => Array.from({ length: CARS }, () => [0, 0, -150 + rand() * 300]).flat();
  const oncoming = points(lane(), 0xfff0d0, 0.62);
  const leaving = points(lane(), 0xff3b24, 0.5);
  const drive = (p: THREE.Points, x: number, speed: number, t: number) => {
    const a = p.geometry.attributes.position as THREE.BufferAttribute;
    const home = (p.userData.home ??= Array.from({ length: CARS }, (_, i) => a.getZ(i))) as number[];
    for (let i = 0; i < CARS; i++) a.setXYZ(i, x + (i % 2 ? 0.32 : 0), DECK + 0.25, THREE.MathUtils.euclideanModulo(home[i] + speed * t + 150, 300) - 150);
    a.needsUpdate = true;
  };

  // The fog coming in under the deck, kept clear of the camera's own path.
  const fogMat = new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0.2, fog: false });
  const banks = Array.from({ length: canvas.clientWidth < 700 ? 16 : 30 }, () => {
    const s = new THREE.Sprite(fogMat);
    const side = rand() < 0.5 ? -1 : 1;
    s.userData = { x: side * (16 + rand() * 60), speed: 0.35 + rand() * 0.5, at: rand() * TAU };
    s.position.set(s.userData.x, 1 + rand() * 3.4, -105 + rand() * 150);
    s.scale.set(42 + rand() * 46, 7 + rand() * 7, 1);
    scene.add(s);
    return s;
  });

  const ambient = new THREE.HemisphereLight(0x8ea4d8, 0x3a2a30, 1);
  const fill = new THREE.DirectionalLight(0xffb48a, 1);
  fill.position.set(-6, 5, 10);
  const sun = new THREE.DirectionalLight(0xffb347, 1);
  scene.add(ambient, fill, sun);

  const pos = new THREE.CatmullRomCurve3(PATH.map((k) => new THREE.Vector3(...k.pos)), false, 'centripetal');
  const look = new THREE.CatmullRomCurve3(PATH.map((k) => new THREE.Vector3(...k.look)), false, 'centripetal');
  const nightFog = new THREE.Color(0x0a1a48);
  const dayFog = new THREE.Color(0x8a5a3c);
  const nightBank = new THREE.Color(0x4564b4);
  const dayBank = new THREE.Color(0xffb768);
  const target = new THREE.Vector3();

  let want = 0;
  let at = 0;
  let quality = 1;
  let avg = 1 / 60;
  let judged = 0;
  let frame = 0;
  let last = 0;
  const pointer = { x: 0, y: 0, cx: 0, cy: 0 };

  const draw = () => {
    const p = at;
    let i = 0;
    while (i < PATH.length - 2 && p > PATH[i + 1].at) i++;
    const u = (i + clamp01((p - PATH[i].at) / (PATH[i + 1].at - PATH[i].at))) / (PATH.length - 1);
    pos.getPoint(u, camera.position);
    look.getPoint(u, target);
    const t = time.value;
    camera.position.x += pointer.cx * 0.5;
    camera.position.y += Math.sin(t * 0.4) * 0.1 - pointer.cy * 0.25;
    camera.lookAt(target);

    // The setback: light drains and the fog closes in, then both lift for the comeback.
    const setback = Math.exp(-(((p - 0.77) / 0.065) ** 2));
    const rise = 0.16 + 0.84 * THREE.MathUtils.smoothstep(p, 0.1, 0.95);
    const dawn = rise * (1 - 0.8 * setback);
    const el = THREE.MathUtils.degToRad(-0.6 + 8.2 * rise);
    sky.uDawn.value = dawn;
    sky.uSun.value.set(-0.03, Math.sin(el), -Math.cos(el)).normalize();
    sun.position.copy(sky.uSun.value).multiplyScalar(100);
    sun.intensity = 0.8 + 4.2 * dawn;
    fill.intensity = 0.9 + 1.2 * dawn;
    ambient.intensity = 1.1 + 1.3 * dawn;
    fog.density = 0.0055 + 0.016 * setback;
    fog.color.lerpColors(nightFog, dayFog, dawn * 0.8);
    fogMat.opacity = 0.2 + 0.35 * setback;
    fogMat.color.lerpColors(nightBank, dayBank, dawn);
    (lamps.material as THREE.PointsMaterial).opacity = 1 - 0.7 * dawn;
    (stars.material as THREE.PointsMaterial).opacity = Math.max(0, 0.95 - dawn * 1.5);
    drive(oncoming, 0.45, 5, t);
    drive(leaving, -0.75, -5, t);
    for (const s of banks) s.position.x = s.userData.x + Math.sin(t * 0.06 * s.userData.speed + s.userData.at) * 9;
    renderer.render(scene, camera);
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.25 : 1.5) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 58 : 42;
    camera.updateProjectionMatrix();
    draw();
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const dt = Math.min(raw, 0.05);
    time.value += dt;
    const ease = 1 - Math.exp(-dt * 3.5);
    at += (want - at) * ease;
    pointer.cx += (pointer.x - pointer.cx) * ease;
    pointer.cy += (pointer.y - pointer.cy) * ease;
    if (raw < 0.25) {
      avg += (raw - avg) * 0.1;
      judged += raw;
      if (judged > 1 && avg > 1 / 42 && quality > 0.5) {
        judged = 0;
        quality -= 0.125;
        resize();
      }
    }
    draw();
  };
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onVisible = () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (!document.hidden) frame = requestAnimationFrame(tick);
  };

  if (reduced) at = want = 0.12;
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  if (!reduced) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', onVisible);
    onVisible();
  }

  return {
    setProgress(p) {
      if (!reduced) want = clamp01(p);
    },
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVisible);
      scene.traverse((x) => {
        const m = x as Partial<THREE.Mesh>;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
      });
      soft.dispose();
      renderer.dispose();
    },
  };
}
