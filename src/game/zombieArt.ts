// ---------------------------------------------------------------------------
// Realistic-ish procedural zombie art: two-segment limbs with knees/elbows,
// volumetric shading (moonlight from upper right), torn clothes, wounds,
// sunken eyes and slack jaws. Every type has its own costume and silhouette.
// ---------------------------------------------------------------------------
import { clamp, ZOMBIES, type ZombieId } from './data';
import { circle, ellipse, line, poly, rr, shade, type Ctx } from './gfx';

type Col = (s: string) => string;

export interface ZView {
  id?: number;
  type: ZombieId;
  x: number;
  y: number;
  sc: number;
  anim: number;
  atkAnim: number;
  hitFlash: number;
  freezeT: number;
  phased: boolean;
  enraged: boolean;
  chargeT: number;
  spawnT: number;
}

interface Look {
  skin: string;
  cloth: string;
  pants: string;
  shoes: string;
  hair: string | null;
  eye: string;
  glow: boolean;
  bulk: number;
  torsoH: number;
  legLen: number;
  headR: number;
  lean: number;
  armLen: number;
  armW: number;
  legW: number;
  shirtless?: boolean;
  robe?: boolean;
}

const BASE: Look = {
  skin: '#8d9a7a', cloth: '#4f5f6e', pants: '#3b3f4a', shoes: '#2a2420', hair: '#2b2621', eye: '#d9dcc6', glow: false,
  bulk: 15, torsoH: 22, legLen: 22, headR: 7, lean: 0.14, armLen: 18, armW: 4.6, legW: 5.6,
};
const DIFF: Record<ZombieId, Partial<Look>> = {
  walker: {},
  runner: { skin: '#a3a487', cloth: '#7a2e2a', pants: '#2c2d33', hair: '#4a3626', bulk: 12, lean: 0.5, armLen: 16, armW: 3.8, legW: 4.7 },
  crawler: { skin: '#8a8f78', cloth: '#6b5a40', pants: '#3a3028', hair: null },
  brute: { skin: '#7c8a69', cloth: '#3f4a5c', pants: '#3f4a5c', hair: null, bulk: 26, torsoH: 26, headR: 6.6, armLen: 20, armW: 9, legW: 8.6, lean: 0.22, shirtless: true },
  spitter: { skin: '#94a26c', cloth: '#9aaeb2', pants: '#7d9196', hair: '#1f1d1a', eye: '#e8ff7a', glow: true },
  bloater: { skin: '#a89a6a', cloth: '#6e5a3a', pants: '#4a3c2a', hair: null, bulk: 26, torsoH: 24, headR: 6.6, armLen: 14, lean: 0.04 },
  armored: { skin: '#7e8c72', cloth: '#1e2735', pants: '#1a222e', shoes: '#111', hair: null, bulk: 17, eye: '#ff6a4d', glow: true },
  screamer: { skin: '#c3c4b4', cloth: '#4a2c3a', pants: '#3a2430', hair: '#121010', bulk: 12, headR: 7.6, eye: '#ff3d6a', glow: true },
  necro: { skin: '#9aa898', cloth: '#2e2440', pants: '#241b34', hair: null, bulk: 16, eye: '#d59bff', glow: true, lean: 0.05, robe: true },
  jugg: { skin: '#5a7a52', cloth: '#4d5258', pants: '#33373d', shoes: '#1d1f22', hair: null, bulk: 27, torsoH: 26, armW: 9.6, legW: 9.4, headR: 6.8, eye: '#ff8a3d', glow: true, lean: 0.18 },
  phantom: { skin: '#9fe8e2', cloth: '#3e9aab', pants: '#2c6f80', shoes: '#2c6f80', hair: '#c8fffb', bulk: 13, eye: '#ffffff', glow: true, lean: 0.32 },
  butcher: { skin: '#8a9468', cloth: '#5a3a30', pants: '#3a2d2a', hair: null, bulk: 25, torsoH: 25, armW: 8.6, legW: 8.2, eye: '#ff4d4d', glow: true },
  abom: { skin: '#a69c5e', cloth: '#5e5230', pants: '#4a3f22', hair: null, bulk: 28, torsoH: 26, armW: 8.4, legW: 8.8, eye: '#e0ff4d', glow: true, headR: 6.4, lean: 0.08, shirtless: true },
  titan: { skin: '#7e838a', cloth: '#62676e', pants: '#555a61', shoes: '#4a4e55', hair: null, bulk: 28, torsoH: 26, armW: 10.4, legW: 9.8, eye: '#ffb84d', glow: true, headR: 6.6, lean: 0.14, shirtless: true },
  lich: { skin: '#c4cbbb', cloth: '#2a1c4e', pants: '#1c1236', hair: null, bulk: 17, eye: '#e0b0ff', glow: true, lean: 0.03, robe: true },
  king: { skin: '#7d9a68', cloth: '#6e1a24', pants: '#2c1c1c', shoes: '#1a1212', hair: null, bulk: 25, torsoH: 25, armW: 9, legW: 8.6, eye: '#ff3030', glow: true, headR: 7.6 },
};
const LOOKS = Object.fromEntries((Object.keys(DIFF) as ZombieId[]).map((k) => [k, { ...BASE, ...DIFF[k] }])) as Record<ZombieId, Look>;

const BLOOD = '#5c1214';
const BONE = '#d8cfae';

// ----------------------------------------------------------- primitives

/** Tapered limb segment with core shadow (front/left) and moon rim (back/right). */
function seg(c: Ctx, col: Col, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, color: string) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  c.fillStyle = col(color);
  c.beginPath();
  c.moveTo(x0 + (nx * w0) / 2, y0 + (ny * w0) / 2);
  c.lineTo(x1 + (nx * w1) / 2, y1 + (ny * w1) / 2);
  c.lineTo(x1 - (nx * w1) / 2, y1 - (ny * w1) / 2);
  c.lineTo(x0 - (nx * w0) / 2, y0 - (ny * w0) / 2);
  c.closePath();
  c.fill();
  circle(c, x0, y0, w0 / 2);
  circle(c, x1, y1, w1 / 2);
  // shadow side: the side whose normal points away from the light (+x, -y)
  const s = nx * 0.6 - ny * 0.8 > 0 ? -1 : 1;
  c.fillStyle = col('rgba(0,0,0,0.3)');
  c.beginPath();
  c.moveTo(x0 + (s * nx * w0) / 2, y0 + (s * ny * w0) / 2);
  c.lineTo(x1 + (s * nx * w1) / 2, y1 + (s * ny * w1) / 2);
  c.lineTo(x1 - s * nx * w1 * 0.05, y1 - s * ny * w1 * 0.05);
  c.lineTo(x0 - s * nx * w0 * 0.05, y0 - s * ny * w0 * 0.05);
  c.closePath();
  c.fill();
  c.strokeStyle = col('rgba(205,220,255,0.2)');
  c.lineWidth = 0.8;
  line(c, x0 - (s * nx * w0) / 2.3, y0 - (s * ny * w0) / 2.3, x1 - (s * nx * w1) / 2.3, y1 - (s * ny * w1) / 2.3);
}

/** Two-bone limb. Returns end point. ang = direction of the first bone (radians, screen space). */
function limb(c: Ctx, col: Col, x: number, y: number, a1: number, a2: number, l1: number, l2: number, w: number, upper: string, lower: string): [number, number] {
  const kx = x + Math.cos(a1) * l1;
  const ky = y + Math.sin(a1) * l1;
  const ex = kx + Math.cos(a2) * l2;
  const ey = ky + Math.sin(a2) * l2;
  seg(c, col, kx, ky, ex, ey, w * 0.86, w * 0.68, lower);
  seg(c, col, x, y, kx, ky, w, w * 0.88, upper);
  return [ex, ey];
}

function hand(c: Ctx, col: Col, x: number, y: number, a: number, r: number, skin: string) {
  c.fillStyle = col(shade(skin, -8));
  circle(c, x, y, r);
  c.strokeStyle = col(shade(skin, -22));
  c.lineWidth = r * 0.55;
  c.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const fa = a + i * 0.35;
    line(c, x, y, x + Math.cos(fa) * r * 2.1, y + Math.sin(fa) * r * 2.1 + r * 0.4);
  }
}

function blood(c: Ctx, col: Col, x: number, y: number, r: number) {
  c.fillStyle = col('rgba(92,18,20,0.85)');
  ellipse(c, x, y, r, r * 0.8);
  c.fillStyle = col('rgba(40,6,8,0.7)');
  ellipse(c, x - r * 0.2, y + r * 0.1, r * 0.5, r * 0.4);
  c.fillRect(x - r * 0.15, y, r * 0.3, r * 1.6);
}

/** Jagged torn hem along the bottom of a garment. */
function tornHem(c: Ctx, col: Col, x0: number, x1: number, y: number, depth: number, color: string, seed: number) {
  c.fillStyle = col(color);
  c.beginPath();
  c.moveTo(x0, y - 1);
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const d = ((Math.sin(seed * 9.1 + i * 2.7) + 1) / 2) * depth;
    c.lineTo(x, y + (i % 2 ? d : d * 0.3));
  }
  c.lineTo(x1, y - 1);
  c.closePath();
  c.fill();
}

// ----------------------------------------------------------------- head

function head(c: Ctx, col: Col, type: ZombieId, L: Look, hx: number, hy: number, r: number, jaw: number, time: number, v: number) {
  const skin = L.skin;
  // neck
  seg(c, col, hx + r * 0.25, hy + r * 1.35, hx + r * 0.05, hy + r * 0.4, r * 0.75, r * 0.7, shade(skin, -14));
  // ear
  c.fillStyle = col(shade(skin, -18));
  ellipse(c, hx + r * 0.3, hy + r * 0.05, r * 0.2, r * 0.3);
  // jaw (slack, hanging open)
  c.fillStyle = col(shade(skin, -12));
  poly(c, [hx - r * 0.95, hy + r * 0.3, hx + r * 0.1, hy + r * 0.55, hx - r * 0.05, hy + r * 1.05 + jaw, hx - r * 0.85, hy + r * 0.92 + jaw]);
  // mouth cavity + teeth
  c.fillStyle = col('#1a0b0b');
  poly(c, [hx - r * 0.98, hy + r * 0.38, hx - r * 0.35, hy + r * 0.46, hx - r * 0.4, hy + r * 0.62 + jaw * 0.9, hx - r * 0.95, hy + r * 0.66 + jaw * 0.9]);
  c.fillStyle = col(BONE);
  for (let i = 0; i < 3; i++) {
    c.fillRect(hx - r * 0.92 + i * r * 0.18, hy + r * 0.38, r * 0.12, r * 0.14);
    c.fillRect(hx - r * 0.9 + i * r * 0.18, hy + r * 0.52 + jaw * 0.9, r * 0.12, r * 0.12);
  }
  // cranium with spherical shading
  c.fillStyle = col(shade(skin, -26));
  ellipse(c, hx, hy, r * 0.95, r);
  c.fillStyle = col(skin);
  ellipse(c, hx + r * 0.12, hy - r * 0.08, r * 0.8, r * 0.86);
  c.fillStyle = col('rgba(220,235,255,0.14)');
  ellipse(c, hx + r * 0.35, hy - r * 0.45, r * 0.35, r * 0.25);
  // veins / bruising
  c.strokeStyle = col('rgba(60,50,80,0.45)');
  c.lineWidth = 0.6;
  line(c, hx - r * 0.1, hy - r * 0.8, hx + r * 0.1, hy - r * 0.35);
  line(c, hx + r * 0.1, hy - r * 0.35, hx - r * 0.05, hy - r * 0.05);
  // brow ridge, sunken socket, eye
  c.fillStyle = col(shade(skin, -45));
  ellipse(c, hx - r * 0.52, hy - r * 0.08, r * 0.3, r * 0.24);
  c.fillStyle = col('#1d1414');
  ellipse(c, hx - r * 0.56, hy - r * 0.04, r * 0.2, r * 0.16);
  if (L.glow && col('#000') === '#000') {
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = L.eye + '55';
    circle(c, hx - r * 0.6, hy - r * 0.05, r * 0.42);
    c.globalCompositeOperation = 'source-over';
  }
  c.fillStyle = col(L.eye);
  circle(c, hx - r * 0.6, hy - r * 0.05, r * 0.09 + (L.glow ? r * 0.04 : 0));
  // nose (rotted)
  c.fillStyle = col('#2a1612');
  poly(c, [hx - r * 0.92, hy + r * 0.05, hx - r * 1.02, hy + r * 0.28, hx - r * 0.8, hy + r * 0.26]);
  // scalp wound
  if (v > 0.4 && type !== 'armored' && type !== 'jugg' && !L.robe) {
    c.fillStyle = col('#6a2a26');
    ellipse(c, hx + r * 0.15, hy - r * 0.62, r * 0.32, r * 0.2, 0.3);
    c.fillStyle = col(shade(BONE, -20));
    ellipse(c, hx + r * 0.18, hy - r * 0.64, r * 0.16, r * 0.09, 0.3);
  }
  // patchy hair
  if (L.hair) {
    c.strokeStyle = col(L.hair);
    c.lineWidth = 1.2;
    c.lineCap = 'round';
    const long = type === 'screamer' || type === 'runner' || type === 'phantom';
    for (let i = 0; i < (long ? 8 : 5); i++) {
      const a = -2.6 + i * 0.32;
      const sx = hx + Math.cos(a) * r * 0.92;
      const sy = hy + Math.sin(a) * r * 0.95;
      const len = long ? r * (1.4 + (i % 3) * 0.5) : r * 0.45;
      line(c, sx, sy, sx + (long ? r * 0.35 : Math.cos(a) * len), sy + (long ? len + Math.sin(time * 2 + i) * 0.6 : Math.sin(a) * len));
    }
  }
}

// ------------------------------------------------------------- humanoid

function legs(phase: number, L: Look) {
  const l1 = L.legLen * 0.52;
  const l2 = L.legLen * 0.52;
  const out: { a1: number; a2: number; fx: number; fy: number }[] = [];
  for (const off of [0, Math.PI]) {
    const p = phase + off;
    const t = Math.sin(p) * 0.45; // thigh swing from vertical (positive = forward/left)
    const bend = 0.12 + Math.max(0, Math.sin(p + 1.3)) * 0.75;
    const a1 = Math.PI / 2 + t;
    const a2 = a1 - bend;
    const fx = Math.cos(a1) * l1 + Math.cos(a2) * l2;
    const fy = Math.sin(a1) * l1 + Math.sin(a2) * l2;
    out.push({ a1, a2, fx, fy });
  }
  return { l1, l2, out, depth: Math.max(out[0].fy, out[1].fy) };
}

function shoe(c: Ctx, col: Col, x: number, y: number, s: number, color: string) {
  c.fillStyle = col(color);
  poly(c, [x + s * 0.5, y - s * 0.9, x - s * 1.6, y - s * 0.5, x - s * 1.7, y + s * 0.15, x + s * 0.7, y + s * 0.15]);
}

function drawHumanoid(c: Ctx, col: Col, type: ZombieId, L: Look, phase: number, atk: number, time: number, v: number) {
  const lg = legs(phase, L);
  const hipY = -lg.depth;
  const th = L.torsoH;
  const bw = L.bulk;
  const slam = atk > 0 ? Math.sin((1 - atk) * Math.PI) : 0;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // cape behind everything
  if (type === 'king' || type === 'lich') {
    c.fillStyle = col(type === 'king' ? '#3d0c14' : '#1a1030');
    c.beginPath();
    c.moveTo(2, hipY - th + 2);
    c.quadraticCurveTo(bw * 1.1 + Math.sin(time * 2) * 2, hipY - th * 0.3, bw * 0.9 + Math.sin(time * 2.4) * 3, -1);
    c.lineTo(-2, -1);
    c.closePath();
    c.fill();
  }

  // legs
  if (!L.robe) {
    const order = lg.out[0].fx > lg.out[1].fx ? [0, 1] : [1, 0];
    order.forEach((k, idx) => {
      const g = lg.out[k];
      const back = idx === 0;
      const px = back ? 2 : -2;
      const pants = back ? shade(L.pants, -18) : L.pants;
      const [fx, fy] = limb(c, col, px, hipY, g.a1, g.a2, lg.l1, lg.l2, L.legW, pants, type === 'armored' || type === 'jugg' ? shade(L.pants, 10) : pants);
      shoe(c, col, fx, fy, L.legW * 0.55, back ? shade(L.shoes, -10) : L.shoes);
      if (type === 'walker' && !back) {
        // torn knee showing skin
        const kx = px + Math.cos(g.a1) * lg.l1;
        const ky = hipY + Math.sin(g.a1) * lg.l1;
        c.fillStyle = col(shade(L.skin, -10));
        ellipse(c, kx - 0.5, ky, L.legW * 0.32, L.legW * 0.4);
      }
    });
  }

  c.save();
  c.translate(0, hipY + (L.robe ? Math.sin(time * 3) * 1.4 - 1 : 0));
  c.rotate(-L.lean);
  const shY = -th + 4;
  const shX = -1;
  const droop = type === 'runner' ? 0.85 : type === 'bloater' ? 0.55 : 0.2;
  const armA = (base: number) => Math.PI - base;

  // back arm
  {
    const a1 = armA(droop * 0.5 - Math.sin(phase) * 0.18 - slam * 0.9);
    const a2 = a1 + 0.35 - slam * 0.3;
    const sleeve = L.shirtless || L.robe ? (L.robe ? shade(L.cloth, -20) : shade(L.skin, -25)) : shade(L.cloth, -25);
    const [ex, ey] = limb(c, col, shX + 3, shY, a1, a2, L.armLen * 0.5, L.armLen * 0.52, L.armW, sleeve, shade(L.skin, -28));
    hand(c, col, ex, ey, a2, L.armW * 0.45, shade(L.skin, -25));
  }

  // robe skirt
  if (L.robe) {
    c.fillStyle = col(L.pants);
    poly(c, [-bw / 2, -3, bw / 2, -3, bw / 2 + 6 + Math.sin(phase), -hipY + 1, -bw / 2 - 6 - Math.sin(phase), -hipY + 1]);
    c.fillStyle = col('rgba(0,0,0,0.3)');
    poly(c, [-bw / 2, -3, -2, -3, -4, -hipY + 1, -bw / 2 - 6 - Math.sin(phase), -hipY + 1]);
    tornHem(c, col, -bw / 2 - 6, bw / 2 + 6, -hipY, 3, L.pants, v);
  }

  // torso: shoulders wider than waist
  const sw = bw / 2 + 1;
  const ww = bw / 2 - 1.5;
  const torsoCol = L.shirtless ? L.skin : L.cloth;
  c.fillStyle = col(torsoCol);
  c.beginPath();
  c.moveTo(-ww, 3);
  c.lineTo(-sw, -th + 6);
  c.quadraticCurveTo(-sw + 1, -th, -sw + 6, -th);
  c.lineTo(sw - 6, -th);
  c.quadraticCurveTo(sw - 1, -th, sw, -th + 6);
  c.lineTo(ww, 3);
  c.closePath();
  c.fill();
  // shading: front (left) in shadow, back rim-lit
  c.fillStyle = col('rgba(0,0,0,0.28)');
  poly(c, [-ww, 3, -sw, -th + 6, -sw + 5, -th + 1, -ww * 0.2, 3]);
  c.fillStyle = col('rgba(210,225,255,0.12)');
  poly(c, [sw - 2.5, -th + 5, sw, -th + 6, ww, 3, ww - 2.5, 3]);

  const midY = -th / 2;
  switch (type) {
    case 'walker':
    case 'runner': {
      // collar/hood + exposed ribs through a tear
      if (type === 'runner') {
        c.fillStyle = col(shade(L.cloth, -20));
        ellipse(c, 2, -th + 1, sw * 0.7, 3.5);
        c.strokeStyle = col('#c9c2b0');
        c.lineWidth = 0.8;
        line(c, -3, -th + 3, -4, -th + 10);
      } else {
        c.strokeStyle = col(shade(L.cloth, -30));
        c.lineWidth = 0.7;
        for (let i = -sw + 3; i < sw; i += 4) line(c, i, -th + 1, i - 1, 2);
      }
      c.fillStyle = col('#3a1514');
      ellipse(c, -2, midY + 1, 4, 5);
      c.strokeStyle = col(BONE);
      c.lineWidth = 1;
      for (let i = 0; i < 3; i++) line(c, -5, midY - 2 + i * 2.4, 1, midY - 1 + i * 2.4);
      blood(c, col, 3, midY - 4, 2.4);
      tornHem(c, col, -ww - 0.5, ww + 0.5, 3, 4, L.cloth, v);
      break;
    }
    case 'brute':
      // pectorals, abs, overall straps, stitched scar
      c.fillStyle = col(shade(L.skin, -20));
      ellipse(c, -4, -th + 9, 5, 3.4);
      ellipse(c, 5, -th + 9, 5, 3.4);
      c.strokeStyle = col(shade(L.skin, -30));
      c.lineWidth = 0.8;
      line(c, 0, -th + 13, 0, 1);
      line(c, -4, -6, 4, -6);
      line(c, -4, -1, 4, -1);
      c.fillStyle = col(L.cloth);
      c.fillRect(-ww, -4, ww * 2, 7);
      c.fillRect(-sw + 3, -th + 1, 3, th - 4);
      c.fillRect(sw - 6, -th + 1, 3, th - 4);
      c.fillStyle = col('#b8a050');
      circle(c, -sw + 4.5, -6, 1);
      circle(c, sw - 4.5, -6, 1);
      c.strokeStyle = col('#4a1c1c');
      c.lineWidth = 0.9;
      line(c, -8, -th + 6, 6, -th + 16);
      for (let i = 0; i < 5; i++) line(c, -7 + i * 3, -th + 5.5 + i * 2.1, -5.5 + i * 3, -th + 8.5 + i * 2.1);
      break;
    case 'spitter': {
      // hospital gown + swollen acid throat sac
      c.strokeStyle = col('rgba(60,80,90,0.5)');
      c.lineWidth = 0.6;
      for (let i = 0; i < 4; i++) line(c, -sw + 3 + i * 4, -th + 4, -sw + 2 + i * 4, 2);
      tornHem(c, col, -ww - 0.5, ww + 0.5, 3, 5, L.cloth, v);
      blood(c, col, -2, midY + 4, 2);
      const p = 0.85 + Math.sin(time * 6) * 0.15;
      c.fillStyle = col('#8fae3a');
      ellipse(c, -4, -th + 1, 5 * p, 4.2 * p);
      c.fillStyle = col('#d8ff5a');
      ellipse(c, -5, -th + 0.5, 3 * p, 2.4 * p);
      c.strokeStyle = col('#4e6a1a');
      c.lineWidth = 0.6;
      line(c, -7, -th - 1, -2, -th + 3);
      break;
    }
    case 'bloater': {
      const p = 1 + Math.sin(time * 5) * 0.05;
      c.fillStyle = col(shade(L.skin, -14));
      ellipse(c, -2, midY + 2, (sw + 4) * p, (th / 2 + 3) * p);
      c.fillStyle = col(L.skin);
      ellipse(c, 0, midY, (sw + 1) * p, (th / 2) * p);
      c.strokeStyle = col('rgba(90,60,110,0.55)');
      c.lineWidth = 0.7;
      line(c, -8, midY - 6, -2, midY + 2);
      line(c, -2, midY + 2, -6, midY + 8);
      line(c, 4, midY - 8, 7, midY);
      c.fillStyle = col('#e9d97a');
      for (const [px, py, pr] of [[-9, -3, 2.6], [-3, 5, 2.2], [5, -6, 2], [8, 4, 1.6], [-6, -9, 1.6]] as const) {
        circle(c, px, midY + py, pr);
        c.fillStyle = col('rgba(255,255,230,0.6)');
        circle(c, px + pr * 0.3, midY + py - pr * 0.3, pr * 0.35);
        c.fillStyle = col('#e9d97a');
      }
      tornHem(c, col, -sw + 2, sw - 2, -th + 6, 4, L.cloth, v);
      break;
    }
    case 'armored':
      // riot vest with plates and POLICE band
      c.fillStyle = col('#141b26');
      poly(c, [-sw + 0.5, -th + 3, sw - 0.5, -th + 3, ww + 0.5, 1, -ww - 0.5, 1]);
      c.fillStyle = col('#253246');
      c.fillRect(-ww + 1, -th + 6, ww * 2 - 2, 6);
      c.fillRect(-ww + 1, -th + 14, ww * 2 - 2, 6);
      c.fillStyle = col('#d7dde6');
      c.fillRect(-ww + 1.5, -th + 8, ww * 2 - 3, 1.6);
      c.fillStyle = col('#2e3d55');
      ellipse(c, -sw + 2, -th + 4, 4, 3);
      break;
    case 'screamer':
      tornHem(c, col, -ww - 2, ww + 2, 3, 7, L.cloth, v);
      c.strokeStyle = col(shade(L.skin, -30));
      c.lineWidth = 0.7;
      for (let i = 0; i < 3; i++) line(c, -3, -th + 4 + i * 2.2, 3, -th + 4.5 + i * 2.2);
      break;
    case 'necro':
    case 'lich':
      c.fillStyle = col(type === 'lich' ? '#b8963c' : '#5b4a86');
      c.fillRect(-ww, -6, ww * 2, 2.2);
      c.fillRect(-1.2, -th + 2, 2.2, th - 7);
      c.fillStyle = col('rgba(0,0,0,0.3)');
      c.fillRect(-sw + 1, -th + 2, 2, th);
      break;
    case 'jugg':
      // bomb-disposal style armour plates with rivets
      for (const [yy, hh] of [[-th + 1, 10], [-th + 12, 7], [-th + 20, 5]] as const) {
        c.fillStyle = col('#6b7078');
        rr(c, -sw, yy, sw * 2, hh, 2.5);
        c.fillStyle = col('rgba(255,255,255,0.18)');
        c.fillRect(-sw + 1, yy + 0.5, sw * 2 - 2, 1.2);
        c.fillStyle = col('#2f3237');
        circle(c, -sw + 2.5, yy + hh / 2, 0.9);
        circle(c, sw - 2.5, yy + hh / 2, 0.9);
      }
      c.fillStyle = col('#8a6a3a');
      c.fillRect(-sw, -th + 10, sw * 2, 1.2);
      break;
    case 'phantom':
      tornHem(c, col, -ww - 2, ww + 2, 3, 8, L.cloth, v);
      break;
    case 'butcher':
      // stained apron, meat hooks
      c.fillStyle = col('#c9bea6');
      poly(c, [-sw + 2, -th + 5, sw - 3, -th + 5, ww + 1, 6, -ww - 1, 6]);
      blood(c, col, -4, -th + 13, 3.4);
      blood(c, col, 3, -5, 2.6);
      blood(c, col, -6, -1, 1.8);
      c.strokeStyle = col('#8a8f98');
      c.lineWidth = 1;
      line(c, -sw + 2, -th + 5, -2, -th - 1);
      break;
    case 'abom': {
      const p = 1 + Math.sin(time * 4) * 0.04;
      c.fillStyle = col(shade(L.skin, -10));
      ellipse(c, -1, midY + 2, (sw + 3) * p, (th / 2 + 3) * p);
      // belly maw
      c.fillStyle = col('#240b0c');
      ellipse(c, -6, midY + 3, 6, 7.5);
      c.fillStyle = col(BONE);
      for (let i = 0; i < 4; i++) {
        poly(c, [-10 + i * 2.6, midY - 3.5, -8.7 + i * 2.6, midY + 0.5, -7.4 + i * 2.6, midY - 3.5]);
        poly(c, [-10 + i * 2.6, midY + 9.5, -8.7 + i * 2.6, midY + 5.5, -7.4 + i * 2.6, midY + 9.5]);
      }
      // surgical stitches
      c.strokeStyle = col('#2a1a12');
      c.lineWidth = 0.8;
      line(c, 4, -th + 3, 8, -2);
      for (let i = 0; i < 6; i++) line(c, 3 + i * 0.7, -th + 4 + i * 3.2, 7 + i * 0.7, -th + 3 + i * 3.2);
      c.fillStyle = col('#e9d97a');
      circle(c, 7, midY - 6, 2.6);
      circle(c, 9, midY + 7, 2);
      break;
    }
    case 'titan':
      // stone hide with glowing fissures
      c.fillStyle = col('#9aa0a8');
      poly(c, [-sw, -th + 2, -2, -th, 0, -th + 10, -sw + 2, -th + 13]);
      poly(c, [3, -th + 3, sw, -th + 2, sw - 1, -th + 14, 4, -th + 11]);
      c.fillStyle = col('#6c7178');
      poly(c, [-ww, -8, 2, -10, 3, 2, -ww, 3]);
      c.strokeStyle = col('#ff9a3d');
      c.lineWidth = 1.2;
      line(c, -6, -8, -1, -3);
      line(c, -1, -3, -4, 2);
      line(c, 5, -10, 8, -4);
      line(c, 8, -4, 6, 1);
      break;
    case 'king':
      // armour cuirass + gold trims
      c.fillStyle = col('#5a5e66');
      poly(c, [-sw + 1, -th + 2, sw - 1, -th + 2, ww, 0, -ww, 0]);
      c.fillStyle = col('rgba(255,255,255,0.15)');
      poly(c, [2, -th + 3, sw - 2, -th + 3, ww - 1, -1, 4, -1]);
      c.fillStyle = col('#c9a34a');
      c.fillRect(-ww, -4, ww * 2, 2.4);
      rr(c, -sw - 2, -th, 9, 7, 3);
      rr(c, sw - 7, -th, 9, 7, 3);
      c.fillStyle = col('#7a1e28');
      c.fillRect(-1.5, -th + 4, 3, th - 9);
      break;
    default:
      break;
  }

  // head
  const r = L.headR;
  const hx = -2 - (type === 'runner' ? 2 : 0);
  const hy = -th - r + 2 + (type === 'brute' || type === 'jugg' || type === 'titan' ? 2.5 : 0);
  const jaw = (type === 'screamer' ? 3.2 : 1.2) + Math.sin(time * 3 + v * 9) * 0.8 + slam * 1.5;
  head(c, col, type, L, hx, hy, r, jaw, time, v);

  // headgear
  switch (type) {
    case 'armored':
      c.fillStyle = col('#1c2533');
      c.beginPath();
      c.arc(hx, hy, r + 1.4, Math.PI * 0.92, Math.PI * 2.08);
      c.fill();
      c.fillStyle = col('rgba(150,200,240,0.45)');
      c.fillRect(hx - r - 1.6, hy - r * 0.35, r * 1.3, r * 1.15);
      c.fillStyle = col('rgba(255,255,255,0.5)');
      c.fillRect(hx - r - 1, hy - r * 0.3, 1, r * 0.9);
      break;
    case 'jugg':
      c.fillStyle = col('#5d6269');
      c.beginPath();
      c.arc(hx, hy, r + 1.6, Math.PI * 0.85, Math.PI * 2.15);
      c.fill();
      c.fillStyle = col('#1a1c20');
      c.fillRect(hx - r - 1.4, hy - r * 0.25, r * 1.1, r * 0.35);
      c.fillStyle = col('#ff8a3d');
      c.fillRect(hx - r - 1, hy - r * 0.2, r * 0.7, r * 0.18);
      break;
    case 'necro':
    case 'lich':
      c.fillStyle = col(L.cloth);
      c.beginPath();
      c.moveTo(hx - r * 0.2, hy - r - 3);
      c.quadraticCurveTo(hx + r + 6, hy - r, hx + r + 3, hy + r + 4);
      c.lineTo(hx + 1, hy + r + 1.5);
      c.quadraticCurveTo(hx + r * 0.5, hy, hx - r * 0.95, hy - r * 0.7);
      c.closePath();
      c.fill();
      if (type === 'lich') {
        c.fillStyle = col('#d4af4a');
        for (let i = 0; i < 3; i++) poly(c, [hx - 5 + i * 4, hy - r + 0.5, hx - 3 + i * 4, hy - r - 6, hx - 1 + i * 4, hy - r + 0.5]);
      }
      break;
    case 'butcher':
      c.fillStyle = col('#c9bea6');
      c.beginPath();
      c.arc(hx, hy - 0.5, r, Math.PI * 1.02, Math.PI * 1.98);
      c.fill();
      c.strokeStyle = col('#7a6f5a');
      c.lineWidth = 0.6;
      line(c, hx - r * 0.8, hy - r * 0.4, hx + r * 0.6, hy - r * 0.55);
      break;
    case 'titan':
      c.fillStyle = col('#9ba0a8');
      poly(c, [hx - r, hy - 2, hx - 3, hy - r - 5, hx, hy - r, hx + 4, hy - r - 4, hx + r, hy - 2]);
      break;
    case 'king':
      c.fillStyle = col('#d9b450');
      poly(c, [hx - r, hy - r * 0.45, hx - r - 1, hy - r - 6, hx - 3, hy - r - 1, hx, hy - r - 7, hx + 3, hy - r - 1, hx + r + 1, hy - r - 6, hx + r, hy - r * 0.45]);
      c.fillStyle = col('rgba(255,255,255,0.35)');
      c.fillRect(hx - r, hy - r * 0.8, r * 2, 1);
      c.fillStyle = col('#c0272d');
      circle(c, hx, hy - r - 1, 1.5);
      break;
    default:
      break;
  }

  // front arm + held item
  const a1 = armA(droop - Math.sin(phase) * -0.18 - slam * 1.1);
  const a2 = a1 + 0.3 - slam * 0.4;
  const sleeve = L.shirtless ? L.skin : L.robe ? L.cloth : type === 'jugg' ? '#6b7078' : L.cloth;
  const [ex, ey] = limb(c, col, shX - 1, shY + 1, a1, a2, L.armLen * 0.5, L.armLen * 0.52, L.armW, sleeve, type === 'jugg' || type === 'armored' ? '#2a3240' : L.skin);
  if (!L.shirtless && !L.robe && type !== 'jugg' && type !== 'armored') {
    // tattered sleeve end
    const mx = shX - 1 + Math.cos(a1) * L.armLen * 0.45;
    const my = shY + 1 + Math.sin(a1) * L.armLen * 0.45;
    c.fillStyle = col(shade(L.cloth, -12));
    ellipse(c, mx, my, L.armW * 0.62, L.armW * 0.5, a1);
  }
  hand(c, col, ex, ey, a2, L.armW * 0.48, L.skin);

  switch (type) {
    case 'armored': {
      // transparent riot shield
      c.save();
      c.translate(ex - 2, ey - 6);
      c.fillStyle = col('rgba(160,200,230,0.32)');
      rr(c, -4, -14, 6, 30, 2);
      c.strokeStyle = col('rgba(30,40,60,0.9)');
      c.lineWidth = 1.2;
      c.strokeRect(-4, -14, 6, 30);
      c.fillStyle = col('rgba(255,255,255,0.75)');
      c.font = 'bold 3px sans-serif';
      c.fillRect(-3.4, -5, 4.6, 2.4);
      c.restore();
      break;
    }
    case 'butcher':
      c.fillStyle = col('#c3c8cf');
      poly(c, [ex - 1, ey - 13, ex + 9, ey - 14, ex + 9, ey - 1, ex - 1, ey - 2]);
      c.fillStyle = col('rgba(255,255,255,0.5)');
      c.fillRect(ex - 1, ey - 13, 10, 1.2);
      c.fillStyle = col(BLOOD);
      c.fillRect(ex - 1, ey - 6, 9, 2.2);
      c.strokeStyle = col('#4a3020');
      c.lineWidth = 2.4;
      line(c, ex + 3, ey - 1, ex + 3, ey + 5);
      break;
    case 'necro':
    case 'lich': {
      c.strokeStyle = col('#4a3a28');
      c.lineWidth = 2;
      line(c, ex, ey - 22, ex + 1, ey + 14);
      // skull totem + orb
      c.fillStyle = col(BONE);
      circle(c, ex, ey - 22, 3);
      c.fillStyle = col('#1d1414');
      circle(c, ex - 1.1, ey - 22.4, 0.8);
      circle(c, ex + 1.1, ey - 22.4, 0.8);
      if (col('#000') === '#000') {
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(181,107,255,0.35)';
        circle(c, ex, ey - 27, 7 + Math.sin(time * 6) * 1.5);
        c.globalCompositeOperation = 'source-over';
      }
      c.fillStyle = col(type === 'lich' ? '#e0b0ff' : '#b56bff');
      circle(c, ex, ey - 27, 2.8);
      break;
    }
    case 'titan':
      c.fillStyle = col('#8d929a');
      circle(c, ex, ey, 6);
      c.fillStyle = col('#6c7178');
      circle(c, ex - 2, ey + 1.5, 3);
      break;
    case 'king':
      c.strokeStyle = col('#9aa0aa');
      c.lineWidth = 2.6;
      line(c, ex, ey, ex - 6, ey + 18);
      c.strokeStyle = col('#c9a34a');
      c.lineWidth = 1.6;
      line(c, ex + 3, ey - 2, ex - 3, ey + 2);
      break;
    default:
      break;
  }
  c.restore();
}

function drawCrawler(c: Ctx, col: Col, L: Look, phase: number, v: number) {
  const s = Math.sin(phase);
  c.lineCap = 'round';
  // leg stumps with bone ends dragging behind
  seg(c, col, 8, -6, 22, -3, 5.4, 4.6, shade(L.pants, -15));
  seg(c, col, 8, -5, 18 + s * 2, -1.5, 5.4, 4.6, L.pants);
  c.fillStyle = col('#6a2420');
  circle(c, 23, -3, 2.4);
  c.fillStyle = col(BONE);
  ellipse(c, 25, -2.6, 2, 1.2);
  // back arm pulling
  const [bx, by] = limb(c, col, -4, -9, Math.PI - 0.4 + s * 0.4, Math.PI * 0.6 + s * 0.3, 7, 8, 4, shade(L.cloth, -20), shade(L.skin, -25));
  hand(c, col, bx, by, Math.PI, 2, shade(L.skin, -25));
  // torso lying low, spine visible through torn shirt
  c.save();
  c.translate(0, -9);
  c.rotate(-0.1);
  c.fillStyle = col(L.cloth);
  rr(c, -11, -6, 24, 12, 5);
  c.fillStyle = col('rgba(0,0,0,0.3)');
  rr(c, -11, 0, 24, 6, 3);
  c.fillStyle = col('#3a1514');
  ellipse(c, 4, -4, 6, 2.6);
  c.fillStyle = col(BONE);
  for (let i = 0; i < 4; i++) circle(c, 0 + i * 2.6, -4.2, 0.9);
  tornHem(c, col, 9, 14, 0, 3, L.cloth, v);
  c.restore();
  head(c, col, 'crawler', L, -15, -12, 6.6, 1.4 + s * 0.6, phase, v);
  const [fx, fy] = limb(c, col, -6, -10, Math.PI - 0.6 - s * 0.4, Math.PI * 0.62 - s * 0.3, 7, 8, 4.2, L.cloth, L.skin);
  hand(c, col, fx, fy, Math.PI, 2.1, L.skin);
}

/** Draws a zombie with feet at (x, y), facing left. */
export function drawZombie(c: Ctx, z: ZView, time: number, rot = 0, alpha = 1, shadow = true) {
  const L = LOOKS[z.type];
  const v = (((z.id ?? 7) * 0.6180339) % 1 + 1) % 1;
  c.save();
  c.translate(z.x, z.y);
  if (shadow) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, (z.type === 'crawler' ? 24 : L.bulk) * z.sc);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    ellipse(c, 0, 0, (z.type === 'crawler' ? 24 : L.bulk) * z.sc, 5 * z.sc);
  }
  if (rot) c.rotate(rot);
  c.scale(z.sc, z.sc);
  let a = alpha;
  if (z.phased) a *= 0.18;
  else if (z.type === 'phantom') a *= 0.72;
  if (z.spawnT > 0) a *= clamp(1 - z.spawnT / 0.6, 0, 1);
  c.globalAlpha = a;
  const flash = z.hitFlash > 0;
  const col: Col = flash ? () => '#ffffff' : (s) => s;
  const tall = L.legLen + L.torsoH + L.headR * 2;
  if ((z.chargeT > 0 || z.enraged) && !flash) {
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(255,40,40,0.22)';
    ellipse(c, 0, -tall * 0.5, L.bulk * 1.25, tall * 0.62);
    c.globalCompositeOperation = 'source-over';
  }
  if (z.type === 'crawler') drawCrawler(c, col, L, z.anim, v);
  else drawHumanoid(c, col, z.type, L, z.anim, z.atkAnim > 0 ? clamp(z.atkAnim / 0.32, 0, 1) : 0, time, v);
  if (z.freezeT > 0) {
    c.globalAlpha = a * 0.5;
    c.fillStyle = '#aee6ff';
    if (z.type === 'crawler') rr(c, -24, -21, 52, 22, 5);
    else rr(c, -L.bulk / 2 - 6, -tall - 1, L.bulk + 12, tall + 2, 6);
    c.globalAlpha = a * 0.8;
    c.fillStyle = '#ffffff';
    c.fillRect(-L.bulk / 2 - 3, -tall * 0.85, 2, tall * 0.3);
  }
  c.restore();
}

/** Portrait used by menus. */
export function drawPortrait(c: Ctx, type: ZombieId, w: number, h: number, time: number) {
  c.clearRect(0, 0, w, h);
  const def = ZOMBIES[type];
  const tall = type === 'crawler' ? 30 : 66;
  const sc = Math.min((h * 0.78) / tall, (w * 0.8) / (type === 'crawler' ? 56 : 46));
  drawZombie(c, { id: 3, type, x: w * 0.54, y: h * 0.92, sc, anim: time * (2 + def.speed * 0.06), atkAnim: 0, hitFlash: 0, freezeT: 0, phased: false, enraged: false, chargeT: 0, spawnT: 0 }, time);
}
