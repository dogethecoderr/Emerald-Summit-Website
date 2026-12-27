// The photos along the route: each is printed on a white board with its caption.
// Outside they rise out of the ground like the school does; in the gym they hang.
// Only the boards near you are kept in memory.
import * as THREE from 'three';
import { easeOutCubic } from '../../components/verse/worlds/kit';
import type { Place } from './tour';

/** A photo and its caption. `tag` is a small line above it, such as the discipline. */
export interface HungPhoto { photo: { src: string; width: number; height: number }; headline: string; tag?: string }
/** Words painted on a board, where there is no photo to show. */
export interface HungWords { big: string; small: string }
export type Hung = HungPhoto | HungWords;

const PAPER = '#f6f8f3';
const INK = '#06281b';
const GREEN = '#0b7a45';
/** Painted boards take turns: ground, big words, small words. */
const PAINTS = [['#0b7a45', '#ffffff', '#ffffff'], ['#f6f8f3', '#0b7a45', '#06281b'], ['#a8e05f', '#06281b', '#06281b']];

const face = (weight: number, px: number) => `${weight} ${px}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-display') || 'sans-serif'}`;

/** Text on as many lines as it needs, each `high` below the last. Returns where the next line would go. */
function write(c: CanvasRenderingContext2D, text: string, x: number, y: number, wide: number, high: number) {
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > wide) {
      c.fillText(line, x, y);
      y += high;
      line = word;
    } else line = next;
  }
  c.fillText(line, x, y);
  return y + high;
}

export class Board {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** The same board upside down, for a floor that shines. */
  readonly mirror?: THREE.Group;
  private readonly back: THREE.MeshBasicMaterial;
  private readonly w: number;
  private readonly h: number;
  private wanted = false;

  /** `ceiling` is what it hangs from; without one it stands on posts. */
  constructor(private readonly what: Hung, private readonly n: number, private readonly at: Place, blank: THREE.Texture, private readonly px: number, ceiling?: number) {
    const photo = 'photo' in what ? what.photo : null;
    const shape = photo ? photo.width / photo.height : 4 / 3;
    // The caption's strip is part of the board.
    this.w = photo ? Math.min(2.9, 2.1 * shape) : 2.7;
    this.h = photo ? this.w / shape + ('tag' in what && what.tag ? 0.58 : 0.44) : 1.95;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.w, this.h), new THREE.MeshBasicMaterial({ map: blank, toneMapped: false, fog: false }));
    this.back = new THREE.MeshBasicMaterial({ color: 0xdfe3dc, toneMapped: false, fog: false });
    const back = new THREE.Mesh(new THREE.BoxGeometry(this.w + 0.06, this.h + 0.06, 0.05), this.back);
    back.position.z = -0.032;
    this.group.add(this.mesh, back);
    const [from, to, thick] = ceiling ? [this.h / 2, (ceiling - at.y) / at.size, 0.02] : [-at.y / at.size, -this.h / 2, 0.07];
    for (const x of [-0.42, 0.42]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(thick, Math.max(0.01, to - from), thick), this.back);
      post.position.set(x * this.w, (from + to) / 2, -0.04);
      this.group.add(post);
    }
    this.group.scale.setScalar(at.size);
    this.group.rotation.y = (at.turn * Math.PI) / 180;
    this.group.position.set(at.x, at.y, at.z);
    if (ceiling) {
      this.mirror = new THREE.Group().add(this.group.clone());
      this.mirror.scale.y = -1;
      this.mirror.renderOrder = -1;
    }
  }

  /** `up` is 0 (still under the ground) to 1. */
  rise(up: number) {
    this.group.visible = up > 0;
    this.group.position.y = this.at.y - (1 - easeOutCubic(up)) * (this.at.y + (this.h * this.at.size) / 2 + 0.2);
  }

  dim(light: number) {
    this.mesh.material.color.setScalar(light);
    this.back.color.setHex(0xdfe3dc).multiplyScalar(light);
  }

  /** Fetches the photo and prints the board; `done` gets it, to be sent to the graphics card one at a time. */
  async load(done: (b: Board, t: THREE.Texture) => void) {
    if (this.wanted) return;
    this.wanted = true;
    try {
      let img: HTMLImageElement | null = null;
      if ('photo' in this.what) {
        img = new Image();
        img.src = this.what.photo.src;
        await img.decode();
      }
      await Promise.all([face(700, 40), face(900, 40)].map((f) => document.fonts.load(f)));
      if (!this.wanted) return;
      const map = new THREE.CanvasTexture(this.print(img));
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      done(this, map);
    } catch {
      this.wanted = false; // Offline or gone: the board stays blank and is tried again next time.
    }
  }

  show(map: THREE.Texture) {
    if (!this.wanted) return map.dispose();
    this.mesh.material.map = map;
  }

  dispose() {
    this.wanted = false;
    this.group.removeFromParent();
    this.mirror?.removeFromParent();
    this.mesh.material.map?.dispose();
    this.group.traverse((x) => {
      if (!(x instanceof THREE.Mesh)) return;
      x.geometry.dispose();
      x.material.dispose();
    });
  }

  private print(img: HTMLImageElement | null) {
    const canvas = document.createElement('canvas');
    const unit = this.px / this.w;
    canvas.width = this.px;
    canvas.height = Math.round(this.h * unit);
    const c = canvas.getContext('2d')!;
    if ('photo' in this.what && img) {
      const { photo, headline, tag } = this.what;
      const edge = 0.07 * unit;
      c.fillStyle = PAPER;
      c.fillRect(0, 0, canvas.width, canvas.height);
      const high = ((canvas.width - edge * 2) * photo.height) / photo.width;
      c.drawImage(img, edge, edge, canvas.width - edge * 2, high);
      let y = edge + high + (tag ? 0.17 : 0.24) * unit;
      if (tag) {
        c.fillStyle = GREEN;
        c.font = face(700, 0.125 * unit);
        c.fillText(tag, edge * 1.4, y);
        y += 0.2 * unit;
      }
      c.fillStyle = INK;
      // A long caption is set smaller rather than cut.
      let size = 0.19 * unit;
      c.font = face(700, size);
      const room = canvas.width - edge * 2.8;
      size *= Math.min(1, room / c.measureText(headline).width);
      c.font = face(700, size);
      c.fillText(headline, edge * 1.4, y);
    } else if ('big' in this.what) {
      const [ground, big, small] = PAINTS[this.n % PAINTS.length];
      c.fillStyle = ground;
      c.fillRect(0, 0, canvas.width, canvas.height);
      const left = 0.2 * unit;
      const room = canvas.width - left * 2;
      c.fillStyle = big;
      let size = 0.8 * unit;
      c.font = face(900, size);
      size *= Math.min(1, room / c.measureText(this.what.big).width);
      c.font = face(900, size);
      c.fillText(this.what.big, left * 0.9, 0.84 * unit);
      c.fillStyle = small;
      c.font = face(700, 0.2 * unit);
      write(c, this.what.small, left, 1.2 * unit, room, 0.25 * unit);
    }
    return canvas;
  }
}
