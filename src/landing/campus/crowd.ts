// Summit day: the lit EHS letters and balloons by the ticket window, and people
// talking in small groups or walking in from the lot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, clamp01, rng } from '../../components/verse/worlds/kit';
import { M, paint, type Pt } from './builder';
import { copies, type Bed, type Copy } from './town';
import type { Surfaces } from './surface';

/** The letters that stood at the entrance, traced from a photo: outline and bulbs, ten high. */
const LETTERS: { x: number; line: Pt[]; bulbs: Pt[] }[] = [
  {
    x: 0,
    line: [[0, 0], [6, 0], [6, 2.9], [4, 2.9], [4, 1.8], [2.5, 1.8], [2.5, 4], [5, 4], [5, 6], [2.5, 6], [2.5, 8.1], [4, 8.1], [4, 7.1], [6, 7.1], [6, 10], [0, 10], [0, 8], [0.7, 8], [0.7, 2], [0, 2]],
    bulbs: [[1.5, 1], [3.2, 1], [5, 1], [5, 2.2], [1.6, 3], [1.6, 5], [3, 5], [4.3, 5], [1.6, 7], [1.5, 9], [3.2, 9], [5, 9], [5, 7.8]],
  },
  {
    x: 6.5,
    line: [[0, 0], [3, 0], [3, 2.2], [2.5, 2.2], [2.5, 4], [4.3, 4], [4.3, 2.2], [3.8, 2.2], [3.8, 0], [6.8, 0], [6.8, 2.2], [6.2, 2.2], [6.2, 7.8], [6.8, 7.8], [6.8, 10], [3.8, 10], [3.8, 7.8], [4.3, 7.8], [4.3, 6.1], [2.5, 6.1], [2.5, 7.8], [3, 7.8], [3, 10], [0, 10], [0, 7.8], [0.6, 7.8], [0.6, 2.2], [0, 2.2]],
    bulbs: [[1.5, 1], [5.3, 1], [1.5, 3], [5.3, 3], [1.5, 5], [3.4, 5], [5.3, 5], [1.5, 7], [5.3, 7], [1.5, 9], [5.3, 9]],
  },
  {
    x: 13.7,
    line: [[0, 2.5], [1.1, 0], [4.9, 0], [6.4, 2.2], [6.4, 4.5], [5.1, 5.7], [2.1, 5.7], [2.1, 8.1], [4.3, 8.1], [4.3, 7.1], [6.4, 7.1], [5.1, 10], [1.2, 10], [0, 7.6], [0, 5.1], [1.6, 3.7], [4.2, 3.7], [4.2, 1.8], [1.9, 1.8], [1.9, 2.5]],
    bulbs: [[1.2, 1.2], [3, 0.9], [4.8, 1.2], [5.3, 3], [4.7, 4.6], [3, 4.7], [1.5, 4.9], [1.1, 6.6], [1.5, 8.8], [3, 9.1], [4.7, 8.8], [5.2, 7.8]],
  },
];

export function party(at: THREE.Vector3, turn: number, high: number) {
  const g = new THREE.Group();
  g.position.copy(at);
  g.rotation.y = turn;
  const k = high / 10;
  const letters = mergeGeometries(LETTERS.map(({ x, line }) => new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([u, v]) => new THREE.Vector2(u + x - 10, v))), { depth: 1.5, bevelEnabled: false })));
  const white = new THREE.Mesh(letters.scale(k, k, k), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffdfa8, emissiveIntensity: 0.32, roughness: 0.6 }));
  const bulbs = mergeGeometries(LETTERS.flatMap(({ x, bulbs: b }) => b.map(([u, v]) => new THREE.IcosahedronGeometry(0.2, 1).translate(u + x - 10, v, 1.6))));
  const lit = new THREE.Mesh(bulbs.scale(k, k, k), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.2, 2) }));
  white.castShadow = true;
  g.add(white, lit);
  // Balloons at both ends: green on top, white below, some silver.
  const rand = rng(7);
  const spots: [number, THREE.Matrix4][] = Array.from({ length: 58 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const v = rand() ** 0.8 * 8.4;
    const o = new THREE.Object3D();
    o.position.set((side * (12 + (rand() - 0.35) * 3.4)) * k, (0.8 + v) * k, (rand() - 0.35) * 3 * k);
    o.scale.setScalar((0.72 + rand() * 0.5) * k);
    o.updateMatrix();
    return [rand() < 0.2 ? 0xb9bec2 : v > 3.6 ? 0x0a6b2f : 0xf4f5f3, o.matrix];
  });
  const balloons = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.28 }), spots.length);
  spots.forEach(([hex, m], i) => {
    balloons.setMatrixAt(i, m);
    balloons.setColorAt(i, new THREE.Color(hex));
  });
  balloons.castShadow = true;
  balloons.frustumCulled = false;
  g.add(balloons);
  return g;
}

/** Ways people walk, start to finish. */
const ROUTES: Pt[][] = [
  [[-36, 46], [-24, 40], [-15, 32], [-12.8, 22]],
  [[-14, 56], [-11, 44], [-9, 33], [-7.2, 22]],
  [[-4, 60], [-7, 42], [-8.6, 32], [-7, 22]],
  [[8, 56], [0.5, 46], [0.6, 37], [0.6, 28], [3.5, 21], [6, 17.4]],
  [[-8, 40], [-1.5, 36.5], [0.8, 31], [1.6, 20], [-0.8, 9.5], [-1.4, -4], [-1.6, -14.6]],
  [[34, 1.6], [16, 1.4], [6.4, 3.6], [1.8, 13], [3.4, 21], [6, 17.4]],
];
/** Where people stand and talk: x0, x1, z0, z1. */
const AREAS = [[0.4, 8, 30.6, 39.6], [-20, -5.6, 24.6, 29.2], [1, 8, 12, 24], [-3, 8, -4, 5], [-4.4, -1.6, 26.6, 30]];
/** The columns of the entrance canopy. */
const COLUMNS: Pt[] = [[3.1, 35.6], [4.95, 35.6], [6.8, 35.6]];

export function crowd(s: Surfaces, count: number, beds: Bed[], keepOff: THREE.Vector3) {
  const rand = rng(12);
  const limb = (r: number, len: number, y: number, z = 0) => new THREE.CapsuleGeometry(r, len, 1, 6).translate(0, y, z);
  const orb = (r: number, y: number, z: number) => new THREE.SphereGeometry(r, 9, 6).translate(0, y, z);
  const body = (...parts: THREE.BufferGeometry[]) => paint(mergeGeometries(parts.map((g) => g.toNonIndexed())), 0xffffff);
  const hair = () => orb(0.066, 0.852, -0.012).scale(0.97, 1.03, 1);
  const shapes = {
    torso: body(new THREE.CapsuleGeometry(0.092, 0.18, 2, 9).scale(1.18, 1, 0.72).translate(0, 0.565, 0), new THREE.CapsuleGeometry(0.036, 0.16, 1, 6).rotateZ(Math.PI / 2).translate(0, 0.66, 0)),
    head: body(orb(0.06, 0.835, 0.004).scale(0.92, 1.05, 1), new THREE.CylinderGeometry(0.026, 0.03, 0.08, 7).translate(0, 0.76, 0)),
    short: body(hair()),
    long: body(hair(), new THREE.CapsuleGeometry(0.046, 0.11, 1, 6).scale(1.15, 1, 0.6).translate(0, 0.76, -0.045)),
    arm: body(limb(0.025, 0.2, -0.13)),
    leg: body(limb(0.043, 0.33, -0.21), new THREE.BoxGeometry(0.07, 0.045, 0.16).translate(0, -0.42, 0.03)),
  };
  const pick = (tones: number[]) => tones[Math.floor(rand() * tones.length)];
  const people = Array.from({ length: count }, () => ({
    skin: pick([0x8d5a3c, 0xb97f56, 0xe3b48c, 0x6b4430, 0xd19a70, 0xa8714c]),
    hair: pick([0x15110f, 0x1f1713, 0x2c1d15, 0x17120f, 0x4a3324, 0x8c8a86]),
    // The Summit's own mix: dark suits and hoodies, white shirts, some green.
    top: pick([0x1f2a37, 0x1b1c20, 0xeeeae2, 0x0b7a45, 0x4f6f9f, 0x7a7f86, 0x8c3f38, 0xb9c7d6, 0x20232b, 0xd8d2c4, 0x35506e]),
    pants: pick([0x232a38, 0x2f3f5c, 0x1c1d20, 0x8a7a62, 0x4a4f57]),
    tall: 0.94 + rand() * 0.16,
    long: rand() < 0.45,
  }));
  type Person = (typeof people)[number];
  const group = new THREE.Group();
  const add = (g: THREE.BufferGeometry, tone: (p: Person) => number) => {
    const m = copies(g.clone(), people.map((p): Copy => [0, -50, 0, 0, 1, tone(p), -99]), s.each);
    group.add(m);
    return m;
  };
  const torso = add(shapes.torso, (p) => p.top);
  const head = add(shapes.head, (p) => p.skin);
  const short = add(shapes.short, (p) => p.hair);
  const long = add(shapes.long, (p) => p.hair);
  const arms = [-1, 1].map((side) => ({ side, mesh: add(shapes.arm, (p) => p.top) }));
  const legs = [-1, 1].map((side) => ({ side, mesh: add(shapes.leg, (p) => p.pants) }));
  // They move while the real shadows stand still, so each has a soft patch under the feet.
  const patches = new THREE.InstancedMesh(new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2).translate(0, 0.012, 0), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false }), count);
  patches.frustumCulled = false;
  group.add(patches);

  // Groups of two to four, clear of the planting and the letters.
  const free = (x: number, z: number) => !beds.some(({ ring }) => {
    const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    return x > Math.min(...xs) - 0.6 && x < Math.max(...xs) + 0.6 && z > Math.min(...zs) - 0.6 && z < Math.max(...zs) + 0.6;
  }) && Math.hypot(x - keepOff.x, z - keepOff.z) > 2.2 && COLUMNS.every((c) => Math.hypot(x - c[0], z - c[1]) > 0.9);
  const groups = Array.from({ length: Math.ceil(count / 4) }, () => {
    let [x, z] = [0, 0];
    do {
      const [x0, x1, z0, z1] = AREAS[Math.floor(rand() ** 1.4 * AREAS.length)];
      [x, z] = [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)];
    } while (!free(x, z));
    return { x, z, size: 2 + Math.floor(rand() * 3), turn: rand() * TAU, taken: 0 };
  });
  const paths = ROUTES.map((r) => new THREE.CatmullRomCurve3(r.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'));
  const walks = people.map((_, i) => {
    const g = i % 2 ? undefined : groups.find((x) => x.taken < x.size);
    if (g) {
      const a = g.turn + (g.taken++ / g.size) * TAU;
      return { x: g.x + Math.sin(a) * 0.4, z: g.z + Math.cos(a) * 0.4, turn: a + Math.PI };
    }
    const path = paths[Math.floor(rand() * paths.length)];
    return { path, start: rand(), speed: (0.55 + rand() * 0.25) / path.getLength(), side: (rand() - 0.5) * 2.4 };
  });

  const o = new THREE.Object3D();
  const joint = new THREE.Object3D();
  const m = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const [spot, way] = [new THREE.Vector3(), new THREE.Vector3()];
  const meshes = [torso, head, short, long, patches, ...arms.map((x) => x.mesh), ...legs.map((x) => x.mesh)];
  return {
    group,
    /** `here` is 0..1: they arrive and leave one after another. */
    update(time: number, here: number) {
      people.forEach((p, i) => {
        const w = walks[i];
        let stride = 0;
        if (w.path) {
          const k = (w.start + time * w.speed) % 1;
          w.path.getPointAt(k, spot);
          w.path.getTangentAt(k, way);
          const step = time * 6.8 + i;
          stride = Math.sin(step) * 0.52;
          // Side by side on the way, closing in at the door.
          const side = w.side * (1 - k * 0.75);
          o.position.set(spot.x + way.z * side, 0.05 + Math.abs(Math.cos(step)) * 0.016, spot.z - way.x * side);
          o.rotation.y = Math.atan2(way.x, way.z);
        } else {
          o.position.set(w.x!, 0.05, w.z!);
          o.rotation.y = w.turn! + Math.sin(time * 0.5 + i) * 0.12;
        }
        o.scale.setScalar(clamp01(here * 1.6 - (i / count) * 0.6) * p.tall * 1.02 || 0.0001);
        o.updateMatrix();
        for (const x of [torso, head, patches]) x.setMatrixAt(i, o.matrix);
        short.setMatrixAt(i, p.long ? hidden : o.matrix);
        long.setMatrixAt(i, p.long ? o.matrix : hidden);
        const swing = (list: typeof arms, x: number, y: number, angle: number, spread: number) => {
          for (const { side, mesh } of list) {
            joint.position.set(side * x, y, 0);
            joint.rotation.set(side * angle, 0, side * spread);
            joint.updateMatrix();
            mesh.setMatrixAt(i, m.multiplyMatrices(o.matrix, joint.matrix));
          }
        };
        swing(arms, 0.128, 0.665, w.path ? -stride * 0.8 : 0.12, 0.1);
        swing(legs, 0.05, 0.445, stride, 0);
      });
      for (const x of meshes) x.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A tower crane; `arm` is the part that swings. */
export function crane(s: Surfaces, h: number) {
  const g = new THREE.Group();
  const arm = new THREE.Group();
  const o = new THREE.Object3D();
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  // Each half is merged into one mesh: drawn bar by bar, five cranes cost more than the whole campus.
  const bars = new Map<THREE.Object3D, THREE.BufferGeometry[]>([[g, []], [arm, []]]);
  const bar = (parent: THREE.Object3D, x: number, y: number, w: number, high: number, d: number, tilt = 0, z = 0) => {
    o.position.set(x, y, z);
    o.scale.set(w, high, d);
    o.rotation.set(0, 0, tilt);
    o.updateMatrix();
    bars.get(parent)!.push(box.clone().applyMatrix4(o.matrix));
  };
  // Lattice mast: four legs and zigzag braces.
  for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) bar(g, x, 0, 0.13, h, 0.13, 0, z);
  for (let y = 0; y < h - 1; y += 1.1) for (const z of [-0.45, 0.45]) {
    const left = (y / 1.1) % 2 < 1;
    bar(g, left ? -0.45 : 0.45, y, 0.08, 1.42, 0.08, left ? -0.69 : 0.69, z);
  }
  arm.position.y = h;
  for (const z of [-0.35, 0.35]) bar(arm, 7, 0, 21, 0.12, 0.1, 0, z);
  bar(arm, 7, 1.05, 19, 0.12, 0.12);
  for (let i = 0; i < 17; i++) bar(arm, -2 + i * 1.12, 0.1, 0.07, 1.2, 0.07, i % 2 ? 0.6 : -0.6);
  bar(arm, 0, 0, 0.3, 3.2, 0.3);
  bar(arm, 0.9, -1.4, 1, 1.3, 0.9);
  bar(arm, -4.6, -1.2, 1.8, 1.5, 1.2);
  bar(arm, 12, -7, 0.05, 7, 0.05);
  bar(arm, 12, -7.5, 1.6, 0.4, 0.5);
  for (const [parent, list] of bars) {
    const m = new THREE.Mesh(paint(mergeGeometries(list), 0xf2b632, M.metal), s.still);
    m.castShadow = true;
    parent.add(m);
  }
  g.add(arm);
  return { g, arm };
}
