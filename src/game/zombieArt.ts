// ---------------------------------------------------------------------------
// Realistic-ish procedural 2D zombie art: articulated two-segment limbs with
// anatomical joints, directional moonlight shading (upper-right key/rim),
// silhouette outlines, tattered costumes, wounds, hinged jaws, and unique
// equipment/props for all 22 zombie archetypes (17 base + 5 bosses).
//
// Add these 6 new ZombieId keys to ./data.ts if not already present:
//   Post-elite base: 'hazmat' | 'stalker' | 'pyro' | 'warden' | 'plague'
//   Final boss:      'overlord'
// ---------------------------------------------------------------------------
import { clamp, ZOMBIES, type ZombieId } from './data';
import { circle, ellipse, glowSprite, line, poly, rr, shade, TAU, type Ctx } from './gfx';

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
  floating?: boolean;
}

const BASE: Look = {
  skin: '#8b9978',
  cloth: '#4b5c6b',
  pants: '#363b47',
  shoes: '#25201c',
  hair: '#29231e',
  eye: '#dce0c8',
  glow: false,
  bulk: 15,
  torsoH: 22,
  legLen: 22,
  headR: 7,
  lean: 0.14,
  armLen: 18,
  armW: 4.6,
  legW: 5.6,
};

const DIFF: Record<ZombieId, Partial<Look>> = {
  // --- Original 12 Base Zombies ---
  walker: {},
  runner: {
    skin: '#a1a384', cloth: '#7d2a26', pants: '#272930', shoes: '#33363e', hair: '#453122',
    bulk: 12, lean: 0.46, armLen: 16.5, armW: 3.8, legW: 4.8,
  },
  crawler: {
    skin: '#868d74', cloth: '#68563c', pants: '#362c24', hair: null,
  },
  brute: {
    skin: '#788865', cloth: '#3b485c', pants: '#354154', shoes: '#1f1c19', hair: null,
    bulk: 26, torsoH: 26, headR: 6.7, armLen: 20.5, armW: 9.0, legW: 8.6, lean: 0.22, shirtless: true,
  },
  spitter: {
    skin: '#90a268', cloth: '#95acb0', pants: '#748a8f', shoes: '#2c3032', hair: '#1c1a18',
    eye: '#e8ff70', glow: true, lean: 0.22,
  },
  bloater: {
    skin: '#a89a66', cloth: '#6b5636', pants: '#463826', shoes: '#241e18', hair: null,
    bulk: 26, torsoH: 24, headR: 6.5, armLen: 14.5, armW: 5.4, legW: 6.8, lean: 0.04,
  },
  armored: {
    skin: '#7b8a6f', cloth: '#1b2534', pants: '#17202d', shoes: '#101318', hair: null,
    bulk: 17.5, armW: 5.4, legW: 6.2, eye: '#ff5e42', glow: true, lean: 0.1,
  },
  screamer: {
    skin: '#c4c7b8', cloth: '#4a2638', pants: '#361c2a', shoes: '#1f161b', hair: '#121012',
    bulk: 11.5, torsoH: 22, headR: 7.4, armLen: 19, armW: 3.6, legW: 4.5, eye: '#ff3668', glow: true, lean: 0.18,
  },
  necro: {
    skin: '#95a594', cloth: '#2c2042', pants: '#211734', shoes: '#161024', hair: null,
    bulk: 16, torsoH: 23, eye: '#d699ff', glow: true, lean: 0.06, robe: true,
  },
  jugg: {
    skin: '#57774f', cloth: '#4b5158', pants: '#32363d', shoes: '#1a1c20', hair: null,
    bulk: 27.5, torsoH: 26.5, armLen: 20, armW: 9.6, legW: 9.4, headR: 6.8, eye: '#ff8a38', glow: true, lean: 0.16,
  },
  phantom: {
    skin: '#9cebe4', cloth: '#3693a6', pants: '#25697a', shoes: '#25697a', hair: '#d2fffc',
    bulk: 13, torsoH: 22, eye: '#ffffff', glow: true, lean: 0.28, floating: true,
  },
  butcher: {
    skin: '#869265', cloth: '#54352c', pants: '#352825', shoes: '#1b1513', hair: null,
    bulk: 24.5, torsoH: 25, armLen: 19.5, armW: 8.4, legW: 8.0, headR: 7.0, eye: '#ff4646', glow: true, lean: 0.16,
  },

  // --- 5 New Post-Elite Base Zombies ---
  hazmat: {
    skin: '#8fa16e', cloth: '#bfa02c', pants: '#9c8122', shoes: '#191b1e', hair: null,
    bulk: 19, torsoH: 23.5, legLen: 22, headR: 7.2, armLen: 18.5, armW: 5.8, legW: 6.4,
    eye: '#7dff4d', glow: true, lean: 0.14,
  },
  stalker: {
    skin: '#6e7570', cloth: '#1c1f26', pants: '#15171c', shoes: '#111216', hair: '#0e1014',
    bulk: 12.5, torsoH: 21.5, legLen: 23, headR: 6.6, armLen: 21, armW: 3.9, legW: 4.8,
    eye: '#ff3b30', glow: true, lean: 0.54,
  },
  pyro: {
    skin: '#3d3634', cloth: '#2b2625', pants: '#211d1c', shoes: '#141212', hair: null,
    bulk: 20, torsoH: 24, legLen: 22, headR: 7.0, armLen: 19, armW: 6.2, legW: 6.6,
    eye: '#ff8c1a', glow: true, lean: 0.18,
  },
  warden: {
    skin: '#7c847d', cloth: '#383d46', pants: '#292d34', shoes: '#16181c', hair: null,
    bulk: 24, torsoH: 25.5, legLen: 23, headR: 7.2, armLen: 20, armW: 8.0, legW: 7.8,
    eye: '#73d6ff', glow: true, lean: 0.12,
  },
  plague: {
    skin: '#949e8a', cloth: '#29332c', pants: '#1e2620', shoes: '#141715', hair: null,
    bulk: 16.5, torsoH: 23.5, legLen: 22, headR: 7.1, armLen: 18.5, armW: 4.8, legW: 5.6,
    eye: '#5eff8a', glow: true, lean: 0.08, robe: true,
  },

  // --- 4 Boss Zombies ---
  abom: {
    skin: '#a3995b', cloth: '#5a4e2c', pants: '#453b20', shoes: '#241f16', hair: null,
    bulk: 28, torsoH: 26, armLen: 20, armW: 8.6, legW: 8.8, eye: '#e2ff4a', glow: true, headR: 6.4, lean: 0.08, shirtless: true,
  },
  titan: {
    skin: '#787e86', cloth: '#5d636b', pants: '#4f555d', shoes: '#3e4249', hair: null,
    bulk: 28.5, torsoH: 27, armLen: 21, armW: 10.4, legW: 9.8, eye: '#ffb642', glow: true, headR: 6.6, lean: 0.13, shirtless: true,
  },
  lich: {
    skin: '#c4ccb9', cloth: '#25174a', pants: '#190f35', shoes: '#120b26', hair: null,
    bulk: 17, torsoH: 24, eye: '#e4b4ff', glow: true, lean: 0.03, robe: true, floating: true,
  },
  king: {
    skin: '#7a9865', cloth: '#6d1822', pants: '#2a1a1c', shoes: '#171011', hair: null,
    bulk: 25.5, torsoH: 25.5, armLen: 20, armW: 9.0, legW: 8.6, eye: '#ff2b2b', glow: true, headR: 7.5, lean: 0.1,
  },

  // --- 4 New Boss Zombies (Levels 30, 35, 40, 45) ---
  frostlord: {
    skin: '#95bed4', cloth: '#1b304a', pants: '#132338', shoes: '#0d1826', hair: null,
    bulk: 26.5, torsoH: 26.5, legLen: 23.5, armLen: 21, armW: 8.8, legW: 8.6, headR: 7.3,
    eye: '#6ef7ff', glow: true, lean: 0.09,
  },
  broodmother: {
    skin: '#6e5c6b', cloth: '#3a233d', pants: '#29172c', shoes: '#190e1c', hair: null,
    bulk: 29, torsoH: 27, legLen: 22.5, armLen: 20, armW: 7.4, legW: 8.2, headR: 7.0,
    eye: '#ff5ea8', glow: true, lean: 0.16,
  },
  dreadnought: {
    skin: '#748269', cloth: '#3b4638', pants: '#282f28', shoes: '#1a1e1c', hair: null,
    bulk: 29, torsoH: 27, legLen: 23, armLen: 21, armW: 9.8, legW: 9.6, headR: 7.0,
    eye: '#ff3b30', glow: true, lean: 0.11,
  },
  reaper: {
    skin: '#dcd6c4', cloth: '#15131f', pants: '#0e0c16', shoes: '#0b0a10', hair: null,
    bulk: 16, torsoH: 24.5, legLen: 23, armLen: 21.5, armW: 4.8, legW: 5.2, headR: 7.5,
    eye: '#38ffbe', glow: true, lean: 0.14, floating: true,
  },

  // --- Final Boss Zombie ---
  overlord: {
    skin: '#4f4656', cloth: '#1a1522', pants: '#14101b', shoes: '#0e0b13', hair: null,
    bulk: 29.5, torsoH: 28, legLen: 24.5, armLen: 22, armW: 9.8, legW: 9.2, headR: 7.8,
    eye: '#ff2442', glow: true, lean: 0.06,
  },
};

const LOOKS = Object.fromEntries(
  (Object.keys(DIFF) as ZombieId[]).map((k) => [k, { ...BASE, ...DIFF[k] }])
) as Record<ZombieId, Look>;

const BLOOD = '#5e1114';
const BONE = '#dcd3b2';
const OUTLINE = 'rgba(10, 12, 18, 0.58)';
const RIM_COL = 'rgba(205, 226, 255, 0.26)';
const SHADOW_COL = 'rgba(8, 10, 16, 0.34)';

// ----------------------------------------------------------- primitives

function isFlash(col: Col): boolean {
  return col('#000') !== '#000';
}

/** Tapered limb segment with dark silhouette edge, core shadow (left/front), and moon rim (right/back). */
function seg(
  c: Ctx,
  col: Col,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number,
  color: string
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  const hw0 = w0 * 0.5;
  const hw1 = w1 * 0.5;

  c.fillStyle = col(color);
  c.beginPath();
  c.moveTo(x0 + nx * hw0, y0 + ny * hw0);
  c.lineTo(x1 + nx * hw1, y1 + ny * hw1);
  c.lineTo(x1 - nx * hw1, y1 - ny * hw1);
  c.lineTo(x0 - nx * hw0, y0 - ny * hw0);
  c.closePath();
  c.fill();
  circle(c, x0, y0, hw0);
  circle(c, x1, y1, hw1);

  if (isFlash(col)) return;

  c.strokeStyle = OUTLINE;
  c.lineWidth = 0.75;
  line(c, x0 + nx * hw0, y0 + ny * hw0, x1 + nx * hw1, y1 + ny * hw1);
  line(c, x0 - nx * hw0, y0 - ny * hw0, x1 - nx * hw1, y1 - ny * hw1);

  const s = nx * 0.65 - ny * 0.76 > 0 ? -1 : 1;
  c.fillStyle = SHADOW_COL;
  c.beginPath();
  c.moveTo(x0 + s * nx * hw0, y0 + s * ny * hw0);
  c.lineTo(x1 + s * nx * hw1, y1 + s * ny * hw1);
  c.lineTo(x1 - s * nx * hw1 * 0.08, y1 - s * ny * hw1 * 0.08);
  c.lineTo(x0 - s * nx * hw0 * 0.08, y0 - s * ny * hw0 * 0.08);
  c.closePath();
  c.fill();

  c.strokeStyle = RIM_COL;
  c.lineWidth = 0.85;
  line(
    c,
    x0 - s * nx * hw0 * 0.84,
    y0 - s * ny * hw0 * 0.84,
    x1 - s * nx * hw1 * 0.84,
    y1 - s * ny * hw1 * 0.84
  );
}

/** Two-bone limb with subtle joint crease. Returns [ex, ey, kx, ky]. */
function limb(
  c: Ctx,
  col: Col,
  x: number,
  y: number,
  a1: number,
  a2: number,
  l1: number,
  l2: number,
  w: number,
  upper: string,
  lower: string
): [number, number, number, number] {
  const kx = x + Math.cos(a1) * l1;
  const ky = y + Math.sin(a1) * l1;
  const ex = kx + Math.cos(a2) * l2;
  const ey = ky + Math.sin(a2) * l2;
  seg(c, col, kx, ky, ex, ey, w * 0.86, w * 0.66, lower);
  seg(c, col, x, y, kx, ky, w, w * 0.86, upper);
  if (!isFlash(col)) {
    c.fillStyle = 'rgba(0,0,0,0.22)';
    circle(c, kx, ky, w * 0.22);
  }
  return [ex, ey, kx, ky];
}

/** Articulated clawed zombie hand with palm, hooked thumb, and 3 curved fingers. */
function hand(c: Ctx, col: Col, x: number, y: number, a: number, r: number, skin: string, bony = false) {
  c.fillStyle = col(shade(skin, -8));
  ellipse(c, x, y, r * 1.05, r * 0.85, a);
  if (!isFlash(col)) {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 0.6;
    c.stroke();
  }
  c.strokeStyle = col(shade(skin, -22));
  c.lineWidth = Math.max(0.9, r * (bony ? 0.38 : 0.46));
  c.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const fa = a + i * 0.32;
    const len1 = r * (bony ? 1.55 : 1.25);
    const len2 = r * (bony ? 1.15 : 0.9);
    const jx = x + Math.cos(fa) * len1;
    const jy = y + Math.sin(fa) * len1;
    const fx = jx + Math.cos(fa - 0.45) * len2;
    const fy = jy + Math.sin(fa - 0.45) * len2 + r * 0.35;
    c.beginPath();
    c.moveTo(x + Math.cos(fa) * r * 0.4, y + Math.sin(fa) * r * 0.4);
    c.lineTo(jx, jy);
    c.lineTo(fx, fy);
    c.stroke();
  }
  const ta = a - 0.85;
  line(c, x, y, x + Math.cos(ta) * r * 1.25, y + Math.sin(ta) * r * 1.25);
}

/** Layered blood stain with dark coagulated center and drip trail. */
function blood(c: Ctx, col: Col, x: number, y: number, r: number) {
  c.fillStyle = col('rgba(98, 16, 20, 0.88)');
  ellipse(c, x, y, r, r * 0.78);
  c.fillStyle = col('rgba(42, 5, 8, 0.78)');
  ellipse(c, x - r * 0.18, y + r * 0.08, r * 0.52, r * 0.4);
  c.fillStyle = col('rgba(98, 16, 20, 0.82)');
  c.fillRect(x - r * 0.16, y, r * 0.28, r * 1.75);
  circle(c, x - r * 0.02, y + r * 1.75, r * 0.18);
}

/** Jagged tattered cloth hem with deterministic variation. */
function tornHem(
  c: Ctx,
  col: Col,
  x0: number,
  x1: number,
  y: number,
  depth: number,
  color: string,
  seed: number
) {
  c.fillStyle = col(color);
  c.beginPath();
  c.moveTo(x0, y - 1);
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const d = ((Math.sin(seed * 11.3 + i * 2.9) + 1) * 0.5) * depth;
    c.lineTo(x, y + (i % 2 ? d : d * 0.26));
  }
  c.lineTo(x1, y - 1);
  c.closePath();
  c.fill();
  if (!isFlash(col)) {
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.lineWidth = 0.6;
    c.stroke();
  }
}

/** Structured boot/shoe aligned to the ankle with sole and heel. */
function shoe(
  c: Ctx,
  col: Col,
  x: number,
  y: number,
  s: number,
  color: string,
  ankleTilt: number,
  armored = false
) {
  c.save();
  c.translate(x, y);
  c.rotate(clamp(ankleTilt * 0.35, -0.32, 0.32));
  c.fillStyle = col(color);
  c.beginPath();
  c.moveTo(s * 0.62, -s * 0.92);
  c.lineTo(-s * 0.55, -s * 0.82);
  c.quadraticCurveTo(-s * 1.45, -s * 0.68, -s * 1.72, -s * 0.12);
  c.lineTo(-s * 1.72, s * 0.18);
  c.lineTo(s * 0.72, s * 0.18);
  c.closePath();
  c.fill();
  if (!isFlash(col)) {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 0.7;
    c.stroke();
    c.fillStyle = shade(color, -24);
    c.fillRect(-s * 1.72, s * 0.02, s * 2.44, s * 0.2);
    c.fillStyle = armored ? '#5a626d' : 'rgba(210,225,255,0.14)';
    ellipse(c, -s * 1.25, -s * 0.22, s * 0.42, s * 0.22, -0.2);
  }
  c.restore();
}

// ----------------------------------------------------------------- head

function head(
  c: Ctx,
  col: Col,
  type: ZombieId,
  L: Look,
  hx: number,
  hy: number,
  r: number,
  jaw: number,
  time: number,
  v: number
) {
  const skin = L.skin;
  const flash = isFlash(col);

  seg(c, col, hx + r * 0.28, hy + r * 1.38, hx + r * 0.06, hy + r * 0.38, r * 0.78, r * 0.68, shade(skin, -15));
  if (!flash) {
    c.strokeStyle = shade(skin, -34);
    c.lineWidth = 0.7;
    line(c, hx - r * 0.05, hy + r * 0.55, hx + r * 0.12, hy + r * 1.25);
  }

  c.fillStyle = col(shade(skin, -18));
  ellipse(c, hx + r * 0.34, hy + r * 0.04, r * 0.22, r * 0.33, 0.1);
  if (!flash) {
    c.fillStyle = shade(skin, -36);
    ellipse(c, hx + r * 0.32, hy + r * 0.05, r * 0.1, r * 0.16, 0.1);
  }

  const jawOpen = clamp(jaw, 0, r * 0.85);
  c.fillStyle = col(shade(skin, -14));
  poly(c, [
    hx - r * 0.96, hy + r * 0.28,
    hx + r * 0.14, hy + r * 0.48,
    hx - r * 0.02, hy + r * 1.04 + jawOpen,
    hx - r * 0.82, hy + r * 0.94 + jawOpen,
    hx - r * 0.98, hy + r * 0.68 + jawOpen * 0.85,
  ]);
  if (!flash) {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 0.65;
    c.stroke();
  }

  c.fillStyle = col(type === 'screamer' ? '#2c0512' : type === 'pyro' ? '#3d1205' : '#180809');
  poly(c, [
    hx - r * 0.97, hy + r * 0.34,
    hx - r * 0.26, hy + r * 0.44,
    hx - r * 0.34, hy + r * 0.6 + jawOpen * 0.92,
    hx - r * 0.94, hy + r * 0.68 + jawOpen * 0.92,
  ]);

  if (!flash && jawOpen > 1.3 && type !== 'hazmat' && type !== 'plague' && type !== 'reaper') {
    c.strokeStyle = type === 'spitter' ? 'rgba(195,255,70,0.72)' : 'rgba(130,18,22,0.65)';
    c.lineWidth = 0.6;
    line(c, hx - r * 0.72, hy + r * 0.4, hx - r * 0.74, hy + r * 0.62 + jawOpen * 0.85);
    line(c, hx - r * 0.48, hy + r * 0.44, hx - r * 0.5, hy + r * 0.58 + jawOpen * 0.85);
  }

  c.fillStyle = col(BONE);
  for (let i = 0; i < 4; i++) {
    const tx = hx - r * 0.92 + i * r * 0.16;
    const hTop = r * (0.12 + (i % 2) * 0.05);
    const hBot = r * (0.1 + ((i + 1) % 2) * 0.05);
    c.fillRect(tx, hy + r * 0.35, r * 0.11, hTop);
    c.fillRect(tx + r * 0.02, hy + r * 0.52 + jawOpen * 0.88 - hBot * 0.4, r * 0.1, hBot);
  }

  c.fillStyle = col(shade(skin, -26));
  ellipse(c, hx, hy - r * 0.02, r * 0.96, r * 0.98);
  if (!flash) {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 0.8;
    c.stroke();
  }
  c.fillStyle = col(skin);
  ellipse(c, hx + r * 0.1, hy - r * 0.1, r * 0.82, r * 0.84);
  if (!flash) {
    c.fillStyle = shade(skin, -24);
    ellipse(c, hx - r * 0.22, hy + r * 0.16, r * 0.28, r * 0.18, -0.2);
    c.fillStyle = 'rgba(218, 236, 255, 0.2)';
    ellipse(c, hx + r * 0.36, hy - r * 0.48, r * 0.36, r * 0.24, -0.45);
    c.strokeStyle = type === 'pyro' ? 'rgba(255, 130, 30, 0.65)' : 'rgba(55, 45, 78, 0.45)';
    c.lineWidth = type === 'pyro' ? 0.85 : 0.55;
    line(c, hx - r * 0.08, hy - r * 0.78, hx + r * 0.12, hy - r * 0.34);
    line(c, hx + r * 0.12, hy - r * 0.34, hx - r * 0.06, hy - r * 0.06);
  }

  c.fillStyle = col(shade(skin, -46));
  ellipse(c, hx - r * 0.52, hy - r * 0.1, r * 0.32, r * 0.24, -0.15);
  c.fillStyle = col('#160e0f');
  ellipse(c, hx - r * 0.56, hy - r * 0.05, r * 0.22, r * 0.16);

  if (L.glow && !flash) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = L.eye + '66';
    circle(c, hx - r * 0.6, hy - r * 0.06, r * (type === 'overlord' || type === 'reaper' ? 0.58 : 0.46));
    c.restore();
  }
  c.fillStyle = col(L.eye);
  circle(c, hx - r * 0.6, hy - r * 0.06, r * (L.glow ? 0.13 : 0.095));
  if (!flash && !L.glow) {
    c.fillStyle = '#1b1a18';
    circle(c, hx - r * 0.63, hy - r * 0.06, r * 0.04);
  }

  // Broodmother extra insectoid cluster eyes
  if (type === 'broodmother' && !flash) {
    c.fillStyle = '#ffc247';
    circle(c, hx - r * 0.35, hy - r * 0.34, r * 0.11);
    circle(c, hx - r * 0.72, hy - r * 0.28, r * 0.09);
    circle(c, hx - r * 0.34, hy + r * 0.12, r * 0.09);
  }

  c.fillStyle = col('#24120f');
  poly(c, [hx - r * 0.92, hy + r * 0.04, hx - r * 1.04, hy + r * 0.27, hx - r * 0.79, hy + r * 0.25]);

  if (!flash && (type === 'walker' || type === 'runner' || type === 'crawler' || type === 'butcher' || type === 'stalker')) {
    c.fillStyle = 'rgba(94, 17, 20, 0.75)';
    ellipse(c, hx - r * 0.78, hy + r * 0.84 + jawOpen * 0.7, r * 0.18, r * 0.14);
  }

  const helmeted =
    type === 'armored' || type === 'jugg' || type === 'titan' || type === 'hazmat' ||
    type === 'warden' || type === 'plague' || type === 'overlord' ||
    type === 'frostlord' || type === 'broodmother' || type === 'dreadnought' || type === 'reaper' || L.robe;
  if (!flash && v > 0.38 && !helmeted) {
    c.fillStyle = '#632220';
    ellipse(c, hx + r * 0.16, hy - r * 0.64, r * 0.32, r * 0.19, 0.28);
    c.fillStyle = shade(BONE, -18);
    ellipse(c, hx + r * 0.19, hy - r * 0.65, r * 0.16, r * 0.09, 0.28);
  }

  if (L.hair) {
    c.strokeStyle = col(L.hair);
    c.lineCap = 'round';
    const long = type === 'screamer' || type === 'runner' || type === 'phantom' || type === 'stalker';
    const count = long ? 10 : 6;
    c.lineWidth = long ? 1.35 : 1.15;
    for (let i = 0; i < count; i++) {
      const a = -2.65 + i * (long ? 0.27 : 0.36);
      const sx = hx + Math.cos(a) * r * 0.9;
      const sy = hy + Math.sin(a) * r * 0.92;
      if (long) {
        const len = r * (1.5 + (i % 3) * 0.45);
        const wave = Math.sin(time * 3.4 + i * 0.8) * 1.2;
        c.beginPath();
        c.moveTo(sx, sy);
        c.quadraticCurveTo(sx + r * 0.55, sy + len * 0.45, sx + r * 0.42 + wave, sy + len);
        c.stroke();
      } else {
        const len = r * (0.35 + (i % 2) * 0.2);
        line(c, sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      }
    }
  }
}

// ------------------------------------------------------------- humanoid

function legs(phase: number, L: Look, type: ZombieId) {
  const l1 = L.legLen * 0.52;
  const l2 = L.legLen * 0.52;
  const strideAmp =
    type === 'runner' || type === 'stalker'
      ? 0.66
      : type === 'bloater' || type === 'jugg' || type === 'titan' || type === 'overlord' || type === 'dreadnought'
        ? 0.34
        : 0.46;
  const bendAmp = type === 'runner' || type === 'stalker' ? 0.96 : 0.72;
  const out: { a1: number; a2: number; fx: number; fy: number }[] = [];
  for (const off of [0, Math.PI]) {
    const p = phase + off;
    const t = Math.sin(p) * strideAmp;
    const bend = 0.14 + Math.max(0, Math.sin(p + 1.25)) * bendAmp;
    const a1 = Math.PI / 2 + t;
    const a2 = a1 - bend;
    const fx = Math.cos(a1) * l1 + Math.cos(a2) * l2;
    const fy = Math.sin(a1) * l1 + Math.sin(a2) * l2;
    out.push({ a1, a2, fx, fy });
  }
  return { l1, l2, out, depth: Math.max(out[0].fy, out[1].fy) };
}

function drawHumanoid(
  c: Ctx,
  col: Col,
  type: ZombieId,
  L: Look,
  phase: number,
  atk: number,
  time: number,
  v: number
) {
  const flash = isFlash(col);
  const lg = legs(phase, L, type);
  const floatBob = L.floating ? Math.sin(time * 3.2) * 2.2 - 3.5 : 0;
  const hipY = -lg.depth + floatBob;
  const th = L.torsoH;
  const bw = L.bulk;
  const slam = atk > 0 ? Math.sin((1 - atk) * Math.PI) : 0;
  const armoredBoots =
    type === 'armored' || type === 'jugg' || type === 'king' || type === 'warden' ||
    type === 'overlord' || type === 'frostlord' || type === 'dreadnought';
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Back-mounted gear / capes / wings behind body
  if (type === 'king' || type === 'lich' || type === 'stalker' || type === 'overlord' || type === 'frostlord') {
    const sway1 = Math.sin(time * 2.2) * 2.6;
    const sway2 = Math.sin(time * 2.7 + 0.9) * 3.8;
    if (type === 'overlord') {
      // Sweeping jagged apocalyptic void-crimson wings/mantle
      const wingFlap = Math.sin(time * 2.4) * 3.2;
      c.fillStyle = col('#240814');
      c.beginPath();
      c.moveTo(4, hipY - th + 3);
      c.lineTo(bw * 1.45 + wingFlap, hipY - th - 10);
      c.quadraticCurveTo(bw * 1.6 + wingFlap, hipY - th * 0.25, bw * 1.15 + sway2, -4);
      c.lineTo(bw * 0.65 + sway2 * 0.6, hipY - th * 0.15);
      c.lineTo(bw * 0.35 + sway2 * 0.4, -2);
      c.lineTo(-4, -3);
      c.closePath();
      c.fill();
      if (!flash) {
        c.strokeStyle = '#ff2442';
        c.lineWidth = 1.05;
        line(c, 4, hipY - th + 3, bw * 1.45 + wingFlap, hipY - th - 10);
        c.strokeStyle = 'rgba(255, 36, 66, 0.35)';
        c.lineWidth = 0.85;
        line(c, 8, hipY - th + 6, bw * 1.15 + sway2, -4);
      }
    } else {
      c.fillStyle = col(
        type === 'king' ? '#420b14' : type === 'lich' ? '#180d2e' : type === 'frostlord' ? '#12263d' : '#111318'
      );
      c.beginPath();
      c.moveTo(2, hipY - th + 2);
      c.quadraticCurveTo(bw * 1.15 + sway1, hipY - th * 0.35, bw * 0.95 + sway2, -1 + floatBob * 0.5);
      c.lineTo(bw * 0.35 + sway2 * 0.5, -2 + floatBob * 0.5);
      c.lineTo(bw * 0.1 + sway2 * 0.3, -0.5 + floatBob * 0.5);
      c.lineTo(-3, -1.5 + floatBob * 0.5);
      c.closePath();
      c.fill();
      if (!flash && type !== 'stalker') {
        c.strokeStyle = type === 'king' ? '#8c6b28' : type === 'frostlord' ? '#6ef7ff' : '#52388a';
        c.lineWidth = 0.8;
        c.stroke();
      }
    }
  } else if (type === 'broodmother') {
    // 4 articulated chitinous spider-like legs jutting from back
    c.save();
    c.translate(0, hipY);
    c.rotate(-L.lean);
    for (let i = 0; i < 4; i++) {
      const wiggle = Math.sin(time * 4.2 + i * 1.4) * 2.2;
      const sx = bw * 0.25;
      const sy = -th + 5 + i * 4.5;
      const mx = bw * 0.95 + (i % 2) * 5;
      const my = sy - 11 + i * 3 + wiggle;
      const ex = mx + 7 + (i % 2) * 3;
      const ey = my + 12 + wiggle * 0.5;
      seg(c, col, sx, sy, mx, my, 3.0, 2.2, '#2d1830');
      seg(c, col, mx, my, ex, ey, 2.2, 1.0, '#4c2650');
    }
    c.restore();
  } else if (type === 'dreadnought') {
    // Shoulder-mounted missile pod & radar antenna behind torso
    c.save();
    c.translate(0, hipY);
    c.rotate(-L.lean);
    const px = bw * 0.25;
    const py = -th - 11;
    c.fillStyle = col('#2b3329');
    rr(c, px, py, 10.5, 11.5, 1.8);
    if (!flash) {
      c.strokeStyle = OUTLINE;
      c.lineWidth = 0.8;
      c.stroke();
      c.fillStyle = '#c94032';
      circle(c, px + 3, py + 3.2, 1.4);
      circle(c, px + 7.2, py + 3.2, 1.4);
      circle(c, px + 3, py + 7.6, 1.4);
      circle(c, px + 7.2, py + 7.6, 1.4);
      c.strokeStyle = '#7e8a7d';
      c.lineWidth = 1.0;
      line(c, px + 9, py, px + 11, py - 9);
      c.fillStyle = '#ff3b30';
      circle(c, px + 11, py - 9, 1.1);
    }
    c.restore();
  } else if (type === 'hazmat' || type === 'pyro') {
    // Pressurized tank on back (chemical tank for hazmat, fuel canister for pyro)
    c.save();
    c.translate(0, hipY);
    c.rotate(-L.lean);
    const tx = bw * 0.42;
    const ty = -th + 3;
    c.fillStyle = col(type === 'hazmat' ? '#4a5448' : '#5e221a');
    rr(c, tx, ty, 7.2, 16, 3.2);
    if (!flash) {
      c.strokeStyle = OUTLINE;
      c.lineWidth = 0.8;
      c.stroke();
      c.fillStyle = type === 'hazmat' ? '#7dff4d' : '#ff8c1a';
      c.fillRect(tx + 1.4, ty + 4.5, 4.4, 3.2);
      // Leaking toxic mist or rising ember sparks from tank valve
      const p = (time * 1.8) % 1;
      c.fillStyle = type === 'hazmat'
        ? `rgba(125, 255, 77, ${(1 - p) * 0.55})`
        : `rgba(255, 140, 26, ${(1 - p) * 0.7})`;
      circle(c, tx + 3.6 + Math.sin(time * 5) * 1.6, ty - 2 - p * 9, 2.2 + p * 2.5);
    }
    c.restore();
  }

  // Legs (or ethereal wisp tail for phantom & reaper)
  if (type === 'phantom' || type === 'reaper') {
    const wisp = Math.sin(time * 4.2) * 2.5;
    c.fillStyle = col(L.pants);
    c.beginPath();
    c.moveTo(-bw * 0.48, hipY - 2);
    c.quadraticCurveTo(-bw * 0.35 + wisp, hipY + lg.depth * 0.55, -3 + wisp * 1.3, -2 + floatBob * 0.4);
    c.quadraticCurveTo(3 + wisp * 0.8, hipY + lg.depth * 0.72, bw * 0.45 + wisp, -3 + floatBob * 0.4);
    c.quadraticCurveTo(bw * 0.55, hipY + lg.depth * 0.4, bw * 0.48, hipY - 2);
    c.closePath();
    c.fill();
    if (!flash) {
      c.fillStyle = type === 'reaper' ? 'rgba(56, 255, 190, 0.22)' : 'rgba(180, 255, 250, 0.25)';
      ellipse(c, 1 + wisp * 0.5, hipY + lg.depth * 0.45, bw * 0.32, lg.depth * 0.36);
    }
  } else if (!L.robe) {
    const order = lg.out[0].fx > lg.out[1].fx ? [0, 1] : [1, 0];
    order.forEach((k, idx) => {
      const g = lg.out[k];
      const back = idx === 0;
      const px = back ? 2.2 : -2.2;
      const pants = back ? shade(L.pants, -18) : L.pants;
      const shinCol =
        type === 'armored' || type === 'jugg' || type === 'king' || type === 'warden' ||
        type === 'overlord' || type === 'frostlord' || type === 'dreadnought'
          ? shade(L.pants, 14)
          : pants;
      const [fx, fy, kx, ky] = limb(c, col, px, hipY, g.a1, g.a2, lg.l1, lg.l2, L.legW, pants, shinCol);
      shoe(c, col, fx, fy, L.legW * 0.56, back ? shade(L.shoes, -10) : L.shoes, g.a2 - Math.PI / 2, armoredBoots);

      if (!flash) {
        if (type === 'walker' && !back) {
          c.fillStyle = shade(L.skin, -10);
          ellipse(c, kx - 0.6, ky, L.legW * 0.34, L.legW * 0.42);
          c.strokeStyle = shade(L.pants, 15);
          c.lineWidth = 0.6;
          line(c, kx - 2.2, ky - 1.5, kx + 1.2, ky - 1.5);
          line(c, kx - 2.0, ky + 1.8, kx + 1.4, ky + 1.8);
        } else if (type === 'runner') {
          c.strokeStyle = 'rgba(220,225,235,0.45)';
          c.lineWidth = 0.9;
          line(c, px, hipY, kx, ky);
        } else if (type === 'pyro') {
          // Reflective firefighter leg stripe
          c.strokeStyle = '#d4b83b';
          c.lineWidth = 1.6;
          line(c, kx - 1.8, ky + 4, kx + 1.8, ky + 4);
        } else if (type === 'dreadnought') {
          // Hydraulic piston bar on mech shin
          c.strokeStyle = '#9aa39a';
          c.lineWidth = 1.4;
          line(c, kx + 2.5, ky, fx + 2.5, fy - 2);
        } else if (type === 'armored' || type === 'jugg' || type === 'warden' || type === 'overlord' || type === 'frostlord') {
          c.fillStyle =
            type === 'overlord' ? '#3a1a2e' : type === 'frostlord' ? '#58c8eb' : type === 'jugg' ? '#636870' : '#253145';
          ellipse(c, kx - 0.8, ky, L.legW * 0.44, L.legW * 0.5);
          if (type === 'overlord') {
            c.fillStyle = '#ff2442';
            circle(c, kx - 0.8, ky, 1.1);
          }
        }
      }
    });
  }

  // Upper body transform
  c.save();
  const swayRot = Math.sin(phase) * 0.035;
  c.translate(0, hipY);
  c.rotate(-L.lean - slam * 0.14 + swayRot);
  const shY = -th + 4.5;
  const shX = -1;
  const droop =
    type === 'runner'
      ? 0.88
      : type === 'stalker'
        ? 0.78
        : type === 'bloater'
          ? 0.58
          : type === 'screamer'
            ? 0.35
            : 0.22;
  const armA = (base: number) => Math.PI - base;

  // Back arm
  {
    const a1 = armA(droop * 0.52 - Math.sin(phase) * 0.22 - slam * 0.95);
    const a2 = a1 + 0.38 - slam * 0.32;
    const sleeve = L.shirtless
      ? shade(L.skin, -24)
      : L.robe
        ? shade(L.cloth, -18)
        : shade(L.cloth, -24);
    const lowerArm =
      type === 'jugg' || type === 'armored' || type === 'hazmat' || type === 'warden' ||
      type === 'overlord' || type === 'frostlord' || type === 'dreadnought'
        ? shade(L.cloth, -22)
        : shade(L.skin, -26);
    const [ex, ey] = limb(c, col, shX + 3.2, shY, a1, a2, L.armLen * 0.5, L.armLen * 0.52, L.armW, sleeve, lowerArm);
    hand(
      c,
      col,
      ex,
      ey,
      a2,
      L.armW * 0.44,
      type === 'hazmat' ? '#1c1f22' : shade(L.skin, -24),
      type === 'screamer' || type === 'lich' || type === 'stalker' || type === 'reaper'
    );
  }

  // Robe / coat skirt (necro / lich / plague)
  if (L.robe) {
    const skirtBot = -hipY + (L.floating ? -1 : 1);
    const sway = Math.sin(phase) * 1.4;
    c.fillStyle = col(L.pants);
    poly(c, [
      -bw * 0.48, -3,
      bw * 0.48, -3,
      bw * 0.54 + 6.5 + sway, skirtBot,
      -bw * 0.54 - 6.5 - sway, skirtBot,
    ]);
    if (!flash) {
      c.strokeStyle = OUTLINE;
      c.lineWidth = 0.75;
      c.stroke();
      c.fillStyle = SHADOW_COL;
      poly(c, [-bw * 0.48, -3, -1.5, -3, -4, skirtBot, -bw * 0.54 - 6.5 - sway, skirtBot]);
      c.fillStyle = type === 'lich' ? '#b89438' : type === 'plague' ? '#4a3a26' : '#584485';
      poly(c, [-2.2, -3, 2.2, -3, 3.2, skirtBot - 2, -3.2, skirtBot - 2]);
    }
    tornHem(c, col, -bw * 0.54 - 6.5, bw * 0.54 + 6.5, skirtBot, 3.8, L.pants, v);
  }

  // Anatomical torso
  const sw = bw * 0.5 + 1.4;
  const ww = bw * 0.5 - 1.6;
  const torsoCol = L.shirtless ? L.skin : L.cloth;
  c.fillStyle = col(torsoCol);
  c.beginPath();
  c.moveTo(-ww * 0.92, 3.5);
  c.quadraticCurveTo(-ww - 0.8, -th * 0.35, -sw, -th + 6);
  c.quadraticCurveTo(-sw + 0.8, -th - 0.4, -sw + 6, -th);
  c.lineTo(sw - 6, -th);
  c.quadraticCurveTo(sw - 0.8, -th - 0.4, sw, -th + 6);
  c.quadraticCurveTo(ww + 0.8, -th * 0.35, ww * 0.92, 3.5);
  c.closePath();
  c.fill();

  if (!flash) {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 0.85;
    c.stroke();
    c.fillStyle = SHADOW_COL;
    poly(c, [-ww * 0.92, 3.5, -sw, -th + 6, -sw + 5.5, -th + 1, -ww * 0.18, 3.5]);
    c.fillStyle = 'rgba(215, 232, 255, 0.16)';
    poly(c, [sw - 2.6, -th + 5, sw, -th + 6, ww * 0.92, 3.5, ww * 0.92 - 2.6, 3.5]);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.fillRect(-ww * 0.9, 0.5, ww * 1.8, 2.5);
  }

  // Archetype-specific torso costume, wounds, armor & details
  const midY = -th * 0.5;
  switch (type) {
    case 'walker': {
      if (!flash) {
        c.strokeStyle = shade(L.cloth, -28);
        c.lineWidth = 0.65;
        for (let i = -sw + 3; i < sw; i += 4) line(c, i, -th + 1, i - 0.8, 2.5);
        for (let j = -th + 5; j < 2; j += 5) line(c, -ww, j, ww, j);
        c.fillStyle = shade(L.cloth, -16);
        poly(c, [-5, -th, 0, -th + 4.5, 5, -th]);
      }
      c.fillStyle = col('#381112');
      ellipse(c, -2, midY + 1, 4.2, 5.2);
      c.strokeStyle = col(BONE);
      c.lineWidth = 1.05;
      for (let i = 0; i < 3; i++) line(c, -5, midY - 2 + i * 2.4, 1.2, midY - 1.2 + i * 2.4);
      blood(c, col, 3.2, midY - 3.5, 2.4);
      tornHem(c, col, -ww - 0.5, ww + 0.5, 3.2, 4.2, L.cloth, v);
      break;
    }
    case 'runner': {
      c.fillStyle = col(shade(L.cloth, -22));
      ellipse(c, 2.5, -th + 1.2, sw * 0.72, 3.6);
      if (!flash) {
        c.strokeStyle = '#d6cfc0';
        c.lineWidth = 0.8;
        line(c, -2.5, -th + 3, -4.2, -th + 10.5);
        line(c, -0.8, -th + 3, -1.8, -th + 9.2);
        c.strokeStyle = shade(L.cloth, -26);
        c.lineWidth = 0.7;
        line(c, -ww + 1.5, -4, ww - 1.5, -4);
      }
      blood(c, col, -2.2, midY + 1, 2.8);
      blood(c, col, 2.4, midY - 4, 1.8);
      tornHem(c, col, -ww - 0.5, ww + 0.5, 3.2, 3.5, L.cloth, v);
      break;
    }
    case 'brute': {
      if (!flash) {
        c.fillStyle = shade(L.skin, -18);
        ellipse(c, -4.5, -th + 9, 5.4, 3.6);
        ellipse(c, 5.0, -th + 9, 5.4, 3.6);
        c.strokeStyle = shade(L.skin, -32);
        c.lineWidth = 0.85;
        line(c, 0, -th + 13, 0, 0);
        line(c, -4.5, -7, 4.5, -7);
        line(c, -4.2, -2.5, 4.2, -2.5);
      }
      c.fillStyle = col(L.cloth);
      c.fillRect(-ww, -4.5, ww * 2, 7.5);
      c.fillRect(-sw + 3.2, -th + 1, 3.2, th - 4.5);
      c.fillRect(sw - 6.4, -th + 1, 3.2, th - 4.5);
      c.fillStyle = col('#c8ad56');
      circle(c, -sw + 4.8, -5.5, 1.15);
      circle(c, sw - 4.8, -5.5, 1.15);
      if (!flash) {
        c.strokeStyle = '#4a1818';
        c.lineWidth = 1.0;
        line(c, -8.5, -th + 5.5, 6.5, -th + 16.5);
        for (let i = 0; i < 6; i++) {
          line(c, -7.8 + i * 2.6, -th + 5 + i * 1.9, -6.2 + i * 2.6, -th + 8 + i * 1.9);
        }
      }
      break;
    }
    case 'spitter': {
      if (!flash) {
        c.strokeStyle = 'rgba(56, 78, 88, 0.52)';
        c.lineWidth = 0.65;
        for (let i = 0; i < 4; i++) line(c, -sw + 3 + i * 4, -th + 4, -sw + 2 + i * 4, 2);
      }
      tornHem(c, col, -ww - 0.5, ww + 0.5, 3.2, 5.2, L.cloth, v);
      blood(c, col, -2, midY + 4, 2.0);
      const pulse = 0.88 + Math.sin(time * 6.5) * 0.14;
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(195, 255, 65, 0.28)';
        ellipse(c, -4.5, -th + 1.2, 7.2 * pulse, 5.8 * pulse);
        c.restore();
      }
      c.fillStyle = col('#82a832');
      ellipse(c, -4.2, -th + 1.2, 5.2 * pulse, 4.3 * pulse);
      c.fillStyle = col('#dcff5e');
      ellipse(c, -5.0, -th + 0.6, 3.0 * pulse, 2.4 * pulse);
      if (!flash) {
        c.strokeStyle = '#486614';
        c.lineWidth = 0.65;
        line(c, -7.2, -th - 0.8, -2.0, -th + 3.2);
        const dropY = (time * 18) % 10;
        c.fillStyle = '#d8ff5a';
        circle(c, -6.2, -th + 4.5 + dropY, 0.9 * (1 - dropY / 12));
      }
      break;
    }
    case 'bloater': {
      const p = 1 + Math.sin(time * 4.8) * 0.055;
      c.fillStyle = col(shade(L.skin, -15));
      ellipse(c, -2.5, midY + 2.5, (sw + 4.5) * p, (th * 0.5 + 3.5) * p);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.8;
        c.stroke();
      }
      c.fillStyle = col(L.skin);
      ellipse(c, 0, midY + 0.5, (sw + 1.2) * p, (th * 0.5 + 0.4) * p);
      if (!flash) {
        c.strokeStyle = 'rgba(88, 52, 112, 0.6)';
        c.lineWidth = 0.75;
        line(c, -9, midY - 5, -2.5, midY + 2);
        line(c, -2.5, midY + 2, -6.5, midY + 8.5);
        line(c, 4, midY - 8, 7.5, midY);
      }
      for (const [px, py, pr] of [
        [-9.2, -2.8, 2.7], [-3.2, 5.2, 2.4], [5.2, -5.8, 2.1], [8.2, 4.0, 1.7], [-6.0, -8.8, 1.7],
      ] as const) {
        c.fillStyle = col('#ebdc78');
        circle(c, px, midY + py, pr * p);
        if (!flash) {
          c.fillStyle = 'rgba(255, 255, 232, 0.72)';
          circle(c, px + pr * 0.3, midY + py - pr * 0.3, pr * 0.35);
        }
      }
      tornHem(c, col, -sw + 1.5, sw - 1.5, -th + 6.2, 4.4, L.cloth, v);
      break;
    }
    case 'armored': {
      c.fillStyle = col('#131b27');
      poly(c, [-sw + 0.4, -th + 2.8, sw - 0.4, -th + 2.8, ww + 0.6, 1.5, -ww - 0.6, 1.5]);
      c.fillStyle = col('#243247');
      rr(c, -ww + 0.8, -th + 5.5, ww * 2 - 1.6, 6.2, 1.2);
      rr(c, -ww + 0.8, -th + 13.2, ww * 2 - 1.6, 6.2, 1.2);
      c.fillStyle = col('#e1e7f0');
      c.fillRect(-ww + 1.8, -th + 7.5, ww * 2 - 3.6, 1.8);
      c.fillStyle = col('#1b2535');
      c.fillRect(-ww + 1, -2.5, 3.6, 4);
      c.fillRect(-ww + 5.5, -2.5, 3.6, 4);
      c.fillStyle = col('#2d3e57');
      ellipse(c, -sw + 2, -th + 4.5, 4.4, 3.2);
      if (!flash) {
        c.strokeStyle = 'rgba(210, 230, 255, 0.25)';
        c.lineWidth = 0.7;
        line(c, -ww + 1.5, -th + 6, ww - 1.5, -th + 6);
      }
      break;
    }
    case 'screamer': {
      tornHem(c, col, -ww - 2.5, ww + 2.5, 3.2, 7.8, L.cloth, v);
      if (!flash) {
        c.strokeStyle = shade(L.skin, -30);
        c.lineWidth = 0.75;
        for (let i = 0; i < 3; i++) line(c, -3.2, -th + 4 + i * 2.3, 3.2, -th + 4.5 + i * 2.3);
        c.fillStyle = shade(L.cloth, -15);
        poly(c, [-sw, -th + 4, -1, -th + 9, sw, -th + 4, sw, -th + 1, -sw, -th + 1]);
      }
      break;
    }
    case 'necro':
    case 'lich': {
      c.fillStyle = col(type === 'lich' ? '#c9a442' : '#655099');
      c.fillRect(-ww, -6.2, ww * 2, 2.4);
      c.fillRect(-1.4, -th + 2, 2.8, th - 7);
      if (!flash) {
        c.fillStyle = shade(L.cloth, 10);
        poly(c, [-sw - 1, -th + 5, -sw + 2, -th, sw - 2, -th, sw + 1, -th + 5, 0, -th + 8]);
        c.strokeStyle = type === 'lich' ? '#d9b54e' : '#8566c9';
        c.lineWidth = 0.75;
        line(c, -sw - 1, -th + 5, 0, -th + 8);
        line(c, 0, -th + 8, sw + 1, -th + 5);
      }
      break;
    }
    case 'jugg': {
      c.fillStyle = col('#52575e');
      rr(c, -sw - 1, -th - 2.5, sw * 2 + 2, 4.2, 2);
      for (const [yy, hh] of [[-th + 1.5, 10], [-th + 12.5, 7], [-th + 20.5, 5.2]] as const) {
        c.fillStyle = col('#6c727a');
        rr(c, -sw, yy, sw * 2, hh, 2.4);
        if (!flash) {
          c.strokeStyle = OUTLINE;
          c.lineWidth = 0.7;
          c.stroke();
          c.fillStyle = 'rgba(255, 255, 255, 0.2)';
          c.fillRect(-sw + 1.2, yy + 0.7, sw * 2 - 2.4, 1.3);
          c.fillStyle = '#2c3036';
          circle(c, -sw + 2.6, yy + hh * 0.5, 0.95);
          circle(c, sw - 2.6, yy + hh * 0.5, 0.95);
        }
      }
      c.fillStyle = col('#c98e2c');
      c.fillRect(-sw + 0.5, -th + 9.8, sw * 2 - 1, 1.6);
      break;
    }
    case 'phantom': {
      tornHem(c, col, -ww - 2.4, ww + 2.4, 3.2, 8.5, L.cloth, v);
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(170, 255, 250, 0.24)';
        ellipse(c, 0, midY, sw * 0.65, th * 0.38);
        c.restore();
      }
      break;
    }
    case 'butcher': {
      c.fillStyle = col('#ccc0a6');
      poly(c, [-sw + 2, -th + 4.5, sw - 3, -th + 4.5, ww + 1.4, 6.2, -ww - 1.4, 6.2]);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.7;
        c.stroke();
      }
      blood(c, col, -4.2, -th + 13, 3.6);
      blood(c, col, 3.2, -5.2, 2.8);
      blood(c, col, -6.4, -0.5, 2.0);
      c.strokeStyle = col('#8a7e68');
      c.lineWidth = 1.2;
      line(c, -sw + 2.5, -th + 4.8, -2, -th - 0.8);
      line(c, sw - 3.5, -th + 4.8, 3, -th - 0.8);
      if (!flash) {
        c.strokeStyle = '#9aa1ab';
        c.lineWidth = 1.3;
        c.beginPath();
        c.arc(sw - 3, -th + 5, 2.6, 0.2, Math.PI * 1.4);
        c.stroke();
      }
      break;
    }

    // --- 5 New Post-Elite Base Zombie Torsos ---
    case 'hazmat': {
      // Yellow NBC suit seam, biohazard chest emblem, black harness & ruptured slime tear
      if (!flash) {
        c.strokeStyle = '#3c3618';
        c.lineWidth = 0.85;
        line(c, -1, -th + 1, -1, 2.5);
        // Harness straps
        c.fillStyle = '#1e2124';
        c.fillRect(-sw + 2.5, -th + 1, 2.4, th - 1);
        c.fillRect(sw - 5, -th + 1, 2.4, th - 1);
        c.fillRect(-ww, -5, ww * 2, 2.4);
        // Biohazard patch
        c.fillStyle = '#1e2124';
        circle(c, -2.5, midY - 2.5, 2.8);
        c.fillStyle = '#e8c838';
        circle(c, -2.5, midY - 2.5, 1.3);
        // Glowing green chemical leak stain
        c.fillStyle = 'rgba(115, 240, 68, 0.72)';
        ellipse(c, 2.5, midY + 4, 3.4, 2.4);
      }
      break;
    }
    case 'stalker': {
      // Dark tattered stealth harness with glowing red slash scars
      if (!flash) {
        c.strokeStyle = '#2d3340';
        c.lineWidth = 1.2;
        line(c, -sw + 1, -th + 2, ww - 1, 1);
        line(c, sw - 1, -th + 2, -ww + 1, 1);
        c.fillStyle = '#4a1216';
        ellipse(c, -1.5, midY, 3.2, 2.2, -0.3);
      }
      tornHem(c, col, -ww - 1.5, ww + 1.5, 3.2, 6.2, L.cloth, v);
      break;
    }
    case 'pyro': {
      // Charred firefighter turnout coat with yellow reflective bands & glowing ember chest crack
      if (!flash) {
        c.fillStyle = '#c4a830';
        c.fillRect(-ww, -3.5, ww * 2, 2.2);
        c.fillRect(-sw + 1, -th + 10, sw * 2 - 2, 1.8);
        // Glowing molten rib fissure
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(255, 120, 20, 0.45)';
        ellipse(c, -2.2, midY - 2, 5.2, 6.2);
        c.restore();
        c.fillStyle = '#ff6a14';
        poly(c, [-5, midY - 5, -1, midY - 6, 1, midY + 1, -4, midY + 3]);
        c.fillStyle = '#ffe066';
        ellipse(c, -2, midY - 2, 1.8, 2.4);
      }
      tornHem(c, col, -ww - 0.5, ww + 0.5, 3.2, 4.5, L.cloth, v);
      break;
    }
    case 'warden': {
      // Heavy iron-riveted prison executioner breastplate & draped chains
      c.fillStyle = col('#2d3139');
      rr(c, -sw + 0.5, -th + 2, sw * 2 - 1, th - 3, 2.2);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.8;
        c.stroke();
        // Diagonal rusted chain across chest
        c.strokeStyle = '#7c828d';
        c.lineWidth = 1.6;
        c.setLineDash([2.2, 1.6]);
        line(c, -sw + 2, -th + 3, ww - 1, 1);
        c.setLineDash([]);
        // Spiked iron shoulder guard
        c.fillStyle = '#484e59';
        ellipse(c, -sw + 1.5, -th + 4, 4.8, 3.6);
        c.fillStyle = '#8b929e';
        poly(c, [-sw - 1, -th + 2, -sw - 4.5, -th - 2.5, -sw + 2, -th + 1]);
      }
      break;
    }
    case 'plague': {
      // Leather plague-doctor greatcoat, bandolier of glowing emerald vials & heavy capelet
      if (!flash) {
        c.fillStyle = '#1d241f';
        poly(c, [-sw - 1.5, -th + 6.5, -sw + 2, -th, sw - 2, -th, sw + 1.5, -th + 6.5, 0, -th + 10]);
        c.strokeStyle = '#4a3a26';
        c.lineWidth = 1.5;
        line(c, -sw + 2, -th + 4, ww - 1, 0);
        // Glowing green potion vials on bandolier
        for (let i = 0; i < 3; i++) {
          const vx = -sw + 5 + i * 4.2;
          const vy = -th + 7 + i * 4.2;
          c.fillStyle = '#5eff8a';
          rr(c, vx - 1, vy - 1.6, 2.0, 3.2, 0.7);
        }
      }
      break;
    }

    // --- 4 Boss Torsos ---
    case 'abom': {
      const p = 1 + Math.sin(time * 4.2) * 0.045;
      c.fillStyle = col(shade(L.skin, -10));
      ellipse(c, -1, midY + 2, (sw + 3.4) * p, (th * 0.5 + 3.2) * p);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.85;
        c.stroke();
      }
      c.fillStyle = col('#24080a');
      ellipse(c, -5.8, midY + 3, 6.2, 7.6);
      c.fillStyle = col(BONE);
      for (let i = 0; i < 4; i++) {
        poly(c, [-10 + i * 2.6, midY - 3.6, -8.7 + i * 2.6, midY + 0.6, -7.4 + i * 2.6, midY - 3.6]);
        poly(c, [-10 + i * 2.6, midY + 9.6, -8.7 + i * 2.6, midY + 5.4, -7.4 + i * 2.6, midY + 9.6]);
      }
      if (!flash) {
        c.strokeStyle = '#281810';
        c.lineWidth = 0.9;
        line(c, 4, -th + 3, 8.2, -1.5);
        for (let i = 0; i < 6; i++) {
          line(c, 3 + i * 0.7, -th + 4 + i * 3.1, 7.2 + i * 0.7, -th + 3 + i * 3.1);
        }
        c.fillStyle = BONE;
        poly(c, [sw - 3, -th + 3, sw + 4, -th - 4, sw, -th + 7]);
      }
      c.fillStyle = col('#eadb75');
      circle(c, 7.2, midY - 6, 2.6);
      circle(c, 9.0, midY + 6.8, 2.0);
      break;
    }
    case 'titan': {
      c.fillStyle = col('#9ca3ac');
      poly(c, [-sw - 0.5, -th + 2, -2, -th - 0.5, 0, -th + 10.5, -sw + 1.5, -th + 13.5]);
      poly(c, [2.5, -th + 2.5, sw + 0.5, -th + 1.5, sw - 1, -th + 14.5, 4, -th + 11.5]);
      c.fillStyle = col('#686d75');
      poly(c, [-ww, -8.5, 2.5, -10.5, 3.2, 2.5, -ww, 3.2]);
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(255, 140, 40, 0.55)';
        c.lineWidth = 2.2;
        line(c, -6.5, -8.5, -1, -3);
        line(c, -1, -3, -4, 2.5);
        line(c, 4.8, -10.5, 8.2, -4);
        line(c, 8.2, -4, 6, 1.5);
        c.restore();
      }
      c.strokeStyle = col('#ffae42');
      c.lineWidth = 1.15;
      line(c, -6.5, -8.5, -1, -3);
      line(c, -1, -3, -4, 2.5);
      line(c, 4.8, -10.5, 8.2, -4);
      line(c, 8.2, -4, 6, 1.5);
      break;
    }
    case 'king': {
      c.fillStyle = col('#525760');
      poly(c, [-sw + 1, -th + 2, sw - 1, -th + 2, ww, 0.5, -ww, 0.5]);
      if (!flash) {
        c.fillStyle = 'rgba(255, 255, 255, 0.18)';
        poly(c, [2, -th + 3, sw - 2, -th + 3, ww - 1, -0.5, 4, -0.5]);
      }
      c.fillStyle = col('#7d1824');
      poly(c, [-3.4, -th + 4, 3.4, -th + 4, 4.2, 5.5, 0, 8.2, -4.2, 5.5]);
      c.fillStyle = col('#d4ad4c');
      c.fillRect(-ww, -4.2, ww * 2, 2.5);
      rr(c, -sw - 2.4, -th - 0.5, 9.5, 7.2, 3);
      rr(c, sw - 7.1, -th - 0.5, 9.5, 7.2, 3);
      if (!flash) {
        c.fillStyle = '#e3c46b';
        poly(c, [-sw - 1, -th, -sw - 4, -th - 4.5, -sw + 2, -th - 0.5]);
        poly(c, [sw + 1, -th, sw + 4, -th - 4.5, sw - 2, -th - 0.5]);
      }
      break;
    }

    // --- 4 New Boss Torsos (Levels 30, 35, 40, 45) ---
    case 'frostlord': {
      c.fillStyle = col('#244163');
      poly(c, [-sw + 0.5, -th + 2, sw - 0.5, -th + 2, ww, 1, -ww, 1]);
      if (!flash) {
        c.strokeStyle = '#6ef7ff';
        c.lineWidth = 0.85;
        c.stroke();
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(110, 247, 255, 0.35)';
        circle(c, -1.5, midY - 2, 6.2);
        c.restore();
      }
      c.fillStyle = col('#a8f9ff');
      poly(c, [-1.5, midY - 6.5, 2.4, midY - 2, -1.5, midY + 2.8, -5.4, midY - 2]);
      c.fillStyle = col('rgba(140, 232, 255, 0.85)');
      poly(c, [-sw - 1, -th + 4, -sw - 5.5, -th - 7.5, -sw + 3, -th - 1]);
      poly(c, [sw + 1, -th + 4, sw + 5.5, -th - 8.5, sw - 3, -th - 1]);
      break;
    }
    case 'broodmother': {
      const p = 1 + Math.sin(time * 5.2) * 0.06;
      c.fillStyle = col('#4a294f');
      ellipse(c, -1, midY + 2.5, (sw + 3.2) * p, (th * 0.5 + 3) * p);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.85;
        c.stroke();
        c.strokeStyle = '#241228';
        c.lineWidth = 1.0;
        for (let i = 0; i < 3; i++) line(c, -sw + 2, -th + 6 + i * 5.5, sw - 2, -th + 7 + i * 5.5);
      }
      for (const [ex, ey, er, ec] of [
        [-8, -2, 3.0, '#ff5ea8'], [-2, 5.5, 2.8, '#ffc247'], [6, -5, 2.5, '#ff5ea8'], [7.5, 4.5, 2.2, '#ffc247'], [-4.5, -8, 2.0, '#ff85c0'],
      ] as const) {
        c.fillStyle = col(ec);
        circle(c, ex, midY + ey, er * p);
        if (!flash) {
          c.fillStyle = 'rgba(255, 255, 255, 0.65)';
          circle(c, ex + er * 0.25, midY + ey - er * 0.25, er * 0.32);
        }
      }
      break;
    }
    case 'dreadnought': {
      c.fillStyle = col('#455242');
      rr(c, -sw - 0.5, -th + 1, sw * 2 + 1, th - 1.5, 2.8);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.9;
        c.stroke();
        c.fillStyle = '#1b1f24';
        circle(c, -2, midY - 2, 5.4);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(72, 235, 255, 0.45)';
        circle(c, -2, midY - 2, 5.2);
        c.restore();
        c.fillStyle = '#8ef5ff';
        circle(c, -2, midY - 2, 2.8);
        c.fillStyle = '#d4a62a';
        c.fillRect(-ww + 1, -3.5, ww * 2 - 2, 2.2);
        c.fillStyle = '#536150';
        rr(c, -sw - 3, -th, 8.5, 8, 2);
        rr(c, sw - 5.5, -th, 8.5, 8, 2);
      }
      break;
    }
    case 'reaper': {
      tornHem(c, col, -ww - 3, ww + 3, 3.2, 9.5, L.cloth, v);
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(56, 255, 190, 0.34)';
        ellipse(c, -1, midY - 1, 5.5, 7.2);
        c.restore();
        c.strokeStyle = BONE;
        c.lineWidth = 1.1;
        for (let i = 0; i < 4; i++) {
          line(c, -5.5, -th + 5 + i * 3.4, 3.5, -th + 5.5 + i * 3.4);
        }
        c.fillStyle = '#201c2e';
        poly(c, [-sw - 2, -th + 5, -sw + 2, -th - 1, sw - 2, -th - 1, sw + 2, -th + 5, 0, -th + 9]);
      }
      break;
    }

    // --- Final Boss Torso: Apex Overlord ---
    case 'overlord': {
      const pulse = 0.85 + Math.sin(time * 5.2) * 0.15;
      // Obsidian jagged demonic breastplate
      c.fillStyle = col('#241c30');
      poly(c, [-sw - 0.5, -th + 2, sw + 0.5, -th + 2, ww + 0.5, 2, -ww - 0.5, 2]);
      if (!flash) {
        c.strokeStyle = '#5c2b48';
        c.lineWidth = 0.9;
        c.stroke();
      }
      // Pulsing crimson eldritch void-core inside armored ribcage
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = `rgba(255, 36, 66, ${0.42 * pulse})`;
        circle(c, -1.5, midY - 2, 8.5 * pulse);
        c.restore();
      }
      c.fillStyle = col('#ff2442');
      poly(c, [-1.5, midY - 7.5, 3.2, midY - 2, -1.5, midY + 4, -6.2, midY - 2]);
      c.fillStyle = col('#ffd1dc');
      circle(c, -1.5, midY - 2, 2.0 * pulse);
      // Armored rib bars over core
      c.strokeStyle = col('#382b47');
      c.lineWidth = 1.4;
      line(c, -7.5, midY - 4.5, 4.5, midY - 4.5);
      line(c, -7.0, midY + 0.5, 4.0, midY + 0.5);
      // Jagged colossal shoulder pauldrons with crimson rune trim
      c.fillStyle = col('#2d223b');
      poly(c, [-sw - 5, -th + 5, -sw - 2, -th - 5.5, -sw + 8, -th - 1, -sw + 6, -th + 7]);
      poly(c, [sw + 5, -th + 5, sw + 2, -th - 5.5, sw - 8, -th - 1, sw - 6, -th + 7]);
      if (!flash) {
        c.strokeStyle = '#ff2442';
        c.lineWidth = 0.9;
        line(c, -sw - 2, -th - 5.5, -sw + 6, -th + 5);
        line(c, sw + 2, -th - 5.5, sw - 6, -th + 5);
      }
      // Waist war-skirt & rune belt
      c.fillStyle = col('#381426');
      poly(c, [-ww, 0, ww, 0, ww + 2.5, 8.5, 0, 11.5, -ww - 2.5, 8.5]);
      c.fillStyle = col('#c9a442');
      c.fillRect(-ww, -3.5, ww * 2, 2.2);
      break;
    }
    default:
      break;
  }

  // Head
  const r = L.headR;
  const hx = -2.2 - (type === 'runner' || type === 'stalker' ? 2.2 : 0);
  const hy =
    -th - r + 2.2 +
    (type === 'brute' || type === 'jugg' || type === 'titan' || type === 'warden' ||
     type === 'overlord' || type === 'dreadnought'
      ? 2.4
      : 0);
  const jaw =
    (type === 'screamer' ? 3.8 : type === 'overlord' ? 2.0 : 1.25) +
    Math.sin(time * 3.2 + v * 9) * 0.8 +
    slam * 1.8;
  head(c, col, type, L, hx, hy, r, jaw, time, v);

  // Screamer sonic wave shimmer
  if (type === 'screamer' && !flash) {
    const wPulse = (time * 2.2) % 1;
    c.strokeStyle = `rgba(255, 54, 104, ${(1 - wPulse) * 0.55})`;
    c.lineWidth = 1.1;
    c.beginPath();
    c.arc(hx - r * 1.1, hy + r * 0.6, 3 + wPulse * 11, Math.PI * 0.72, Math.PI * 1.28);
    c.stroke();
  }

  // Headgear
  switch (type) {
    case 'armored': {
      c.fillStyle = col('#1a2332');
      c.beginPath();
      c.arc(hx, hy, r + 1.6, Math.PI * 0.9, Math.PI * 2.1);
      c.fill();
      if (!flash) { c.strokeStyle = OUTLINE; c.lineWidth = 0.75; c.stroke(); }
      c.fillStyle = col('rgba(148, 202, 245, 0.44)');
      rr(c, hx - r - 1.8, hy - r * 0.35, r * 1.32, r * 1.18, 1.2);
      if (!flash) {
        c.fillStyle = 'rgba(255, 255, 255, 0.55)';
        c.fillRect(hx - r - 1.1, hy - r * 0.28, 1.1, r * 0.92);
      }
      break;
    }
    case 'jugg': {
      c.fillStyle = col('#5b6169');
      c.beginPath();
      c.arc(hx, hy, r + 1.8, Math.PI * 0.82, Math.PI * 2.18);
      c.fill();
      if (!flash) { c.strokeStyle = OUTLINE; c.lineWidth = 0.8; c.stroke(); }
      c.fillStyle = col('#181a1f');
      rr(c, hx - r - 1.6, hy - r * 0.28, r * 1.15, r * 0.42, 0.8);
      c.fillStyle = col('#ff8a38');
      c.fillRect(hx - r - 1.1, hy - r * 0.18, r * 0.75, r * 0.18);
      break;
    }
    case 'necro':
    case 'lich':
    case 'reaper': {
      c.fillStyle = col(L.cloth);
      c.beginPath();
      c.moveTo(hx - r * 0.25, hy - r - 3.4);
      c.quadraticCurveTo(hx + r + 6.5, hy - r, hx + r + 3.2, hy + r + 4.2);
      c.lineTo(hx + 1.2, hy + r + 1.6);
      c.quadraticCurveTo(hx + r * 0.5, hy, hx - r * 0.96, hy - r * 0.68);
      c.closePath();
      c.fill();
      if (!flash) {
        c.strokeStyle = type === 'lich' ? '#c9a442' : type === 'reaper' ? '#38ffbe' : '#584485';
        c.lineWidth = 0.75;
        c.stroke();
      }
      if (type === 'lich') {
        c.fillStyle = col('#dbb448');
        for (let i = 0; i < 3; i++) {
          poly(c, [
            hx - 5.2 + i * 4.2, hy - r + 0.6,
            hx - 3.1 + i * 4.2, hy - r - 6.6,
            hx - 1.0 + i * 4.2, hy - r + 0.6,
          ]);
        }
      } else if (type === 'reaper') {
        c.fillStyle = col(BONE);
        poly(c, [hx - 2, hy - r - 1, hx - 6.5, hy - r - 8.5, hx + 1, hy - r - 2.5]);
        poly(c, [hx + 3, hy - r - 1, hx + 8.5, hy - r - 7.5, hx + 5.5, hy - r + 0.5]);
      }
      break;
    }
    case 'butcher': {
      c.fillStyle = col('#ccc0a6');
      c.beginPath();
      c.arc(hx, hy - 0.6, r + 0.4, Math.PI * 1.02, Math.PI * 1.98);
      c.fill();
      if (!flash) {
        c.strokeStyle = '#786d58';
        c.lineWidth = 0.7;
        line(c, hx - r * 0.82, hy - r * 0.42, hx + r * 0.62, hy - r * 0.56);
      }
      break;
    }
    case 'hazmat': {
      // Yellow NBC hood + cracked gas mask snout + glowing toxic green visor
      c.fillStyle = col(L.cloth);
      c.beginPath();
      c.arc(hx, hy, r + 1.5, Math.PI * 0.65, Math.PI * 2.25);
      c.fill();
      if (!flash) { c.strokeStyle = OUTLINE; c.lineWidth = 0.75; c.stroke(); }
      // Gas mask faceplate & filter canister
      c.fillStyle = col('#1e2226');
      rr(c, hx - r - 1.8, hy - r * 0.3, r * 1.25, r * 1.15, 1.5);
      circle(c, hx - r - 1.6, hy + r * 0.72, r * 0.38); // Respirator canister
      c.fillStyle = col('#7dff4d');
      ellipse(c, hx - r * 0.65, hy - r * 0.04, r * 0.32, r * 0.22);
      if (!flash) {
        c.strokeStyle = '#181a1c';
        c.lineWidth = 0.5;
        line(c, hx - r * 0.85, hy - r * 0.2, hx - r * 0.5, hy + r * 0.14); // Cracked lens
      }
      break;
    }
    case 'pyro': {
      // Charred firefighter helmet with glowing ember crack
      c.fillStyle = col('#381d18');
      c.beginPath();
      c.arc(hx, hy - 0.6, r + 1.5, Math.PI * 0.95, Math.PI * 2.05);
      c.fill();
      // Extended back neck brim
      poly(c, [hx - r - 2.2, hy - 0.5, hx + r + 3.2, hy - 0.2, hx + r + 2.6, hy + 1.8, hx - r - 1.8, hy + 1.0]);
      if (!flash) {
        c.strokeStyle = '#ff9024';
        c.lineWidth = 0.9;
        line(c, hx - 2, hy - r - 1.2, hx + 1, hy - r + 2.5);
      }
      break;
    }
    case 'warden': {
      // Rusted barred iron-maiden cage helmet with cold blue eyes peering through
      c.fillStyle = col('#3e434d');
      rr(c, hx - r - 1.2, hy - r - 1.2, r * 2 + 2.2, r * 2 + 2.6, 3.2);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.8;
        c.stroke();
        // Dark face opening with vertical iron bars
        c.fillStyle = '#101318';
        c.fillRect(hx - r - 0.6, hy - r * 0.38, r * 1.15, r * 1.2);
        c.fillStyle = '#73d6ff';
        circle(c, hx - r * 0.58, hy - r * 0.04, 1.35);
        c.strokeStyle = '#6e7582';
        c.lineWidth = 0.95;
        for (let i = 0; i < 3; i++) {
          const bx = hx - r + 0.5 + i * 2.3;
          line(c, bx, hy - r * 0.42, bx, hy + r * 0.85);
        }
      }
      break;
    }
    case 'plague': {
      // Wide-brimmed tattered hat + iconic bone-white curved beak mask
      c.fillStyle = col('#1b211d');
      ellipse(c, hx, hy - r * 0.72, r * 1.85, r * 0.34);
      rr(c, hx - r * 0.9, hy - r * 1.65, r * 1.8, r * 1.0, 2);
      // Curved bone beak mask
      c.fillStyle = col('#d9d2be');
      poly(c, [
        hx - r * 0.35, hy - r * 0.45,
        hx - r * 1.95, hy + r * 0.35,
        hx - r * 1.1, hy + r * 0.72,
        hx - r * 0.25, hy + r * 0.52,
      ]);
      if (!flash) { c.strokeStyle = OUTLINE; c.lineWidth = 0.7; c.stroke(); }
      c.fillStyle = col('#5eff8a');
      circle(c, hx - r * 0.62, hy - r * 0.05, r * 0.18);
      break;
    }
    case 'titan': {
      c.fillStyle = col('#9ca2ab');
      poly(c, [
        hx - r, hy - 1.8,
        hx - 3.4, hy - r - 5.5,
        hx - 0.2, hy - r - 0.5,
        hx + 3.8, hy - r - 4.8,
        hx + r, hy - 1.8,
      ]);
      break;
    }
    case 'king': {
      c.fillStyle = col('#deb84e');
      poly(c, [
        hx - r - 0.2, hy - r * 0.42,
        hx - r - 1.3, hy - r - 6.4,
        hx - 3.2, hy - r - 1.2,
        hx, hy - r - 7.8,
        hx + 3.2, hy - r - 1.2,
        hx + r + 1.3, hy - r - 6.4,
        hx + r + 0.2, hy - r * 0.42,
      ]);
      if (!flash) {
        c.strokeStyle = '#6e5214';
        c.lineWidth = 0.65;
        c.stroke();
        c.fillStyle = 'rgba(255, 255, 255, 0.38)';
        c.fillRect(hx - r, hy - r * 0.78, r * 2, 1.1);
      }
      c.fillStyle = col('#d9202a');
      circle(c, hx, hy - r - 1.2, 1.65);
      break;
    }
    case 'frostlord': {
      c.fillStyle = col('#94ecff');
      poly(c, [
        hx - r, hy - r * 0.35,
        hx - r - 2.2, hy - r - 7.5,
        hx - 2.8, hy - r - 1.5,
        hx + 0.5, hy - r - 9.2,
        hx + 3.6, hy - r - 1.5,
        hx + r + 2.0, hy - r - 6.8,
        hx + r, hy - r * 0.35,
      ]);
      if (!flash) {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 0.65;
        c.stroke();
      }
      break;
    }
    case 'broodmother': {
      c.fillStyle = col('#381d3d');
      poly(c, [hx - r * 0.7, hy - r * 0.4, hx - 1, hy - r - 6, hx + r + 2.5, hy - r * 0.6, hx + r * 0.8, hy + 1]);
      c.fillStyle = col('#241028');
      poly(c, [hx - r * 0.85, hy + r * 0.5, hx - r * 1.45, hy + r * 0.95, hx - r * 0.75, hy + r * 0.95]);
      break;
    }
    case 'dreadnought': {
      c.fillStyle = col('#384236');
      rr(c, hx - r - 1.5, hy - r - 1.4, r * 2 + 2.8, r * 2 + 2.2, 3.0);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.85;
        c.stroke();
        c.fillStyle = '#141816';
        rr(c, hx - r - 1.2, hy - r * 0.32, r * 1.15, r * 0.55, 0.8);
        c.fillStyle = '#ff3b30';
        circle(c, hx - r * 0.72, hy - r * 0.05, 1.65);
      }
      break;
    }
    case 'overlord': {
      // Sweeping obsidian demonic horns + levitating burning crimson crown-halo
      c.fillStyle = col('#22182d');
      c.beginPath();
      c.arc(hx, hy - 0.5, r + 1.5, Math.PI * 0.88, Math.PI * 2.12);
      c.fill();
      // Left & right curved obsidian horns
      c.fillStyle = col('#181121');
      poly(c, [hx - r * 0.6, hy - r * 0.6, hx - r * 1.45, hy - r * 2.0, hx - r * 0.15, hy - r * 1.0]);
      poly(c, [hx + r * 0.5, hy - r * 0.6, hx + r * 1.55, hy - r * 2.15, hx + r * 0.95, hy - r * 0.4]);
      if (!flash) {
        const hover = Math.sin(time * 4.5) * 1.2;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(255, 36, 66, 0.85)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(hx, hy - r * 1.75 + hover, r * 0.95, r * 0.28, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      break;
    }
    default:
      break;
  }

  // Front arm + held weapon/equipment
  const a1 = armA(droop - Math.sin(phase) * -0.2 - slam * 1.18);
  const a2 = a1 + 0.32 - slam * 0.45;
  const sleeve = L.shirtless
    ? L.skin
    : L.robe
      ? L.cloth
      : type === 'jugg'
        ? '#6c727a'
        : L.cloth;
  const lowerArm =
    type === 'jugg' || type === 'armored' || type === 'hazmat' || type === 'warden' ||
    type === 'overlord' || type === 'frostlord' || type === 'dreadnought'
      ? shade(L.cloth, -12)
      : L.skin;
  const [ex, ey] = limb(c, col, shX - 1.2, shY + 1, a1, a2, L.armLen * 0.5, L.armLen * 0.52, L.armW, sleeve, lowerArm);

  if (
    !L.shirtless && !L.robe && type !== 'jugg' && type !== 'armored' && type !== 'hazmat' &&
    type !== 'overlord' && type !== 'frostlord' && type !== 'dreadnought' && !flash
  ) {
    const mx = shX - 1.2 + Math.cos(a1) * L.armLen * 0.46;
    const my = shY + 1 + Math.sin(a1) * L.armLen * 0.46;
    c.fillStyle = shade(L.cloth, -14);
    ellipse(c, mx, my, L.armW * 0.64, L.armW * 0.48, a1);
  }
  if (type !== 'dreadnought') {
    hand(
      c,
      col,
      ex,
      ey,
      a2,
      L.armW * 0.48,
      type === 'hazmat' ? '#1c1f22' : L.skin,
      type === 'screamer' || type === 'lich' || type === 'stalker' || type === 'reaper'
    );
  }

  // Held weapons & signature props
  switch (type) {
    case 'armored': {
      c.save();
      c.translate(ex - 2.2, ey - 6);
      c.fillStyle = col('rgba(160, 206, 238, 0.34)');
      rr(c, -4.5, -15, 6.8, 32, 2.2);
      c.strokeStyle = col('rgba(26, 36, 54, 0.94)');
      c.lineWidth = 1.4;
      c.strokeRect(-4.5, -15, 6.8, 32);
      if (!flash) {
        c.fillStyle = 'rgba(255, 255, 255, 0.78)';
        c.fillRect(-3.6, -5.5, 5.0, 2.5);
        c.strokeStyle = 'rgba(255, 255, 255, 0.32)';
        c.lineWidth = 0.8;
        line(c, -3.5, -13, 1.2, -9);
        line(c, -3.5, 4, 1.2, 8);
      }
      c.restore();
      break;
    }
    case 'butcher': {
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.7);
      c.fillStyle = col('#c8ced6');
      poly(c, [-1.2, -14.5, 9.8, -15.5, 9.8, -1.2, -1.2, -2.2]);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.75;
        c.stroke();
        c.fillStyle = 'rgba(255, 255, 255, 0.55)';
        c.fillRect(-1.0, -14.4, 10.4, 1.3);
        c.fillStyle = '#2a221f';
        circle(c, 7.6, -12.6, 1.0);
      }
      c.fillStyle = col(BLOOD);
      c.fillRect(-1.0, -6.2, 10.4, 2.5);
      c.strokeStyle = col('#4a2d1c');
      c.lineWidth = 2.6;
      line(c, 3.2, -1.2, 3.2, 5.8);
      c.restore();
      break;
    }
    case 'stalker': {
      // Elongated razor-sharp pale bone blade extending from forearm
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.65);
      c.fillStyle = col(BONE);
      poly(c, [1, -1.5, -15, 2.5, -11, 5.2, 2, 1.8]);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.7;
        c.stroke();
        c.fillStyle = BLOOD;
        poly(c, [-9, 1.2, -15, 2.5, -11, 5.2, -7.5, 3.8]);
      }
      c.restore();
      break;
    }
    case 'pyro': {
      // Burning molten flame engulfing front fist
      if (!flash) {
        const flick = Math.sin(time * 14) * 1.8;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(255, 95, 15, 0.55)';
        ellipse(c, ex - 1, ey - 3, 6.2, 7.8 + flick * 0.4);
        c.fillStyle = 'rgba(255, 215, 70, 0.78)';
        ellipse(c, ex - 1, ey - 2, 3.4, 4.6 - flick * 0.3);
        c.restore();
      }
      break;
    }
    case 'warden': {
      // Heavy spiked iron flail / mace on dangling chain
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.8);
      c.strokeStyle = col('#525864');
      c.lineWidth = 2.0;
      line(c, 0, -4, -3, 10);
      const swing = Math.sin(time * 4.5 + phase) * 2.5;
      c.strokeStyle = col('#7d8491');
      c.lineWidth = 1.2;
      line(c, -3, 10, -5 + swing, 18);
      c.fillStyle = col('#383d46');
      circle(c, -5 + swing, 20, 4.2);
      if (!flash) {
        c.strokeStyle = '#9aa1ad';
        c.lineWidth = 1.1;
        for (let i = 0; i < 6; i++) {
          const sa = (i * Math.PI) / 3;
          line(c, -5 + swing + Math.cos(sa) * 3.5, 20 + Math.sin(sa) * 3.5, -5 + swing + Math.cos(sa) * 6.0, 20 + Math.sin(sa) * 6.0);
        }
      }
      c.restore();
      break;
    }
    case 'plague': {
      // Brass plague censer lantern swinging noxious emerald miasma
      const swing = Math.sin(time * 3.5 + phase) * 2.2;
      c.strokeStyle = col('#8a723a');
      c.lineWidth = 1.1;
      line(c, ex, ey, ex - 2 + swing, ey + 11);
      c.fillStyle = col('#b89642');
      poly(c, [ex - 5 + swing, ey + 11, ex + 1 + swing, ey + 11, ex + 2.5 + swing, ey + 16, ex - 6.5 + swing, ey + 16]);
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(94, 255, 138, 0.36)';
        circle(c, ex - 2 + swing, ey + 14, 6.2 + Math.sin(time * 5) * 1.2);
        c.restore();
        c.fillStyle = '#5eff8a';
        circle(c, ex - 2 + swing, ey + 14, 1.8);
      }
      break;
    }
    case 'necro':
    case 'lich': {
      c.strokeStyle = col(type === 'lich' ? '#634c26' : '#4a3826');
      c.lineWidth = 2.1;
      line(c, ex, ey - 23, ex + 1.2, ey + 15);
      c.fillStyle = col(BONE);
      circle(c, ex, ey - 22.5, 3.2);
      c.fillStyle = col('#180e0f');
      circle(c, ex - 1.1, ey - 22.8, 0.85);
      circle(c, ex + 1.1, ey - 22.8, 0.85);
      const orbY = ey - 28;
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = type === 'lich' ? 'rgba(218, 145, 255, 0.42)' : 'rgba(181, 107, 255, 0.36)';
        circle(c, ex, orbY, 7.5 + Math.sin(time * 6) * 1.6);
        c.restore();
        const mx = ex + Math.cos(time * 4.5) * 5.2;
        const my = orbY + Math.sin(time * 4.5) * 2.4;
        c.fillStyle = '#f2d9ff';
        circle(c, mx, my, 1.0);
      }
      c.fillStyle = col(type === 'lich' ? '#e6b8ff' : '#b86eff');
      circle(c, ex, orbY, 2.9);
      break;
    }
    case 'titan': {
      c.fillStyle = col('#8a9099');
      poly(c, [
        ex - 6.2, ey - 2.5, ex - 3.2, ey - 6.2, ex + 3.8, ey - 5.5,
        ex + 6.2, ey - 0.5, ex + 3.2, ey + 5.8, ex - 4.2, ey + 5.2,
      ]);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.8;
        c.stroke();
        c.strokeStyle = '#ff9f38';
        c.lineWidth = 1.0;
        line(c, ex - 3, ey - 2, ex + 1.5, ey + 2.5);
      }
      break;
    }
    case 'king': {
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.75);
      c.fillStyle = col('#a2a9b5');
      poly(c, [-1.4, 2, 1.4, 2, -4.6, 22, -7.2, 24.5, -7.4, 20.5]);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.65;
        c.stroke();
        c.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        c.lineWidth = 0.8;
        line(c, 0.2, 2.5, -5.8, 21.5);
      }
      c.strokeStyle = col('#d4ad4c');
      c.lineWidth = 2.0;
      line(c, 4.2, -1.8, -4.2, 2.2);
      c.fillStyle = col('#d9202a');
      circle(c, 1.4, -3.6, 1.2);
      c.restore();
      break;
    }
    case 'frostlord': {
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.75);
      c.strokeStyle = col('#2b486b');
      c.lineWidth = 2.4;
      line(c, 1, -24, -1, 20);
      c.fillStyle = col('#84ecff');
      poly(c, [1, -22, -11.5, -24.5, -14, -14, -9, -9, 1, -13]);
      poly(c, [1, -22, 6, -27.5, 2.5, -18]);
      if (!flash) {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 0.9;
        line(c, -11.5, -24.5, -14, -14);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(110, 247, 255, 0.34)';
        circle(c, -7, -17, 7.5);
        c.restore();
      }
      c.restore();
      break;
    }
    case 'broodmother': {
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.7);
      c.fillStyle = col('#3a1c40');
      poly(c, [1, -2, -14, 1.5, -12, 6.2, 1, 2.5]);
      if (!flash) {
        c.strokeStyle = '#ff5ea8';
        c.lineWidth = 1.0;
        line(c, -14, 1.5, -12, 6.2);
        const drop = (time * 16) % 9;
        c.fillStyle = '#ff5ea8';
        circle(c, -12.5, 6.5 + drop, 1.0 * (1 - drop / 10));
      }
      c.restore();
      break;
    }
    case 'dreadnought': {
      c.save();
      c.translate(ex, ey);
      c.rotate(a2 - Math.PI);
      c.fillStyle = col('#2a3036');
      rr(c, -8, -4.8, 12, 9.6, 2.0);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.8;
        c.stroke();
      }
      c.fillStyle = col('#5e6670');
      c.fillRect(-20, -3.5, 13, 1.8);
      c.fillRect(-20, -0.9, 13, 1.8);
      c.fillRect(-20, 1.7, 13, 1.8);
      c.fillStyle = col('#353c42');
      c.fillRect(-16.5, -4.2, 2.4, 8.4);
      if (!flash) {
        c.fillStyle = '#ff6b2b';
        c.fillRect(-20.6, -3.5, 1.4, 7.0);
      }
      c.restore();
      break;
    }
    case 'reaper': {
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.8);
      c.strokeStyle = col('#232030');
      c.lineWidth = 2.0;
      line(c, 1, -24, -1, 22);
      c.fillStyle = col('#38ffbe');
      poly(c, [1, -24, -10.5, -20, -5, -14.5, 0.6, -16]);
      poly(c, [-1, 22, 8.5, 17, 3.5, 13, -0.6, 14.5]);
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(56, 255, 190, 0.36)';
        circle(c, -4, -19, 6.5);
        circle(c, 3, 17, 5.2);
        c.restore();
      }
      c.restore();
      break;
    }
    case 'overlord': {
      // Colossal crimson-edged Soul Reaper Scythe
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.85);
      // Obsidian shaft
      c.strokeStyle = col('#2b2138');
      c.lineWidth = 2.6;
      line(c, 1.5, -24, -2.5, 22);
      // Sweeping curved reaper blade
      c.fillStyle = col('#403452');
      c.beginPath();
      c.moveTo(1.5, -24);
      c.quadraticCurveTo(-12, -28, -22, -14);
      c.quadraticCurveTo(-11, -18, 0.5, -18.5);
      c.closePath();
      c.fill();
      if (!flash) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(255, 36, 66, 0.85)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(1.5, -24);
        c.quadraticCurveTo(-12, -28, -22, -14);
        c.stroke();
        c.restore();
      }
      // Crimson crystal pommel
      c.fillStyle = col('#ff2442');
      circle(c, 1.5, -24, 2.4);
      c.restore();
      break;
    }
    default:
      break;
  }

  c.restore();
}

// ------------------------------------------------------------- crawler

function drawCrawler(c: Ctx, col: Col, L: Look, phase: number, v: number) {
  const flash = isFlash(col);
  const s = Math.sin(phase);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  seg(c, col, 8, -6.2, 22.5, -3.2, 5.4, 4.4, shade(L.pants, -16));
  seg(c, col, 8, -5.0, 18.5 + s * 2.2, -1.6, 5.4, 4.4, L.pants);
  c.fillStyle = col('#681e1c');
  circle(c, 23, -3.1, 2.5);
  c.fillStyle = col(BONE);
  ellipse(c, 25.4, -2.7, 2.2, 1.25);
  if (!flash) {
    c.fillStyle = 'rgba(92, 16, 20, 0.45)';
    ellipse(c, 18, -0.4, 9, 1.8);
  }

  const [bx, by] = limb(
    c, col, -4, -9.2,
    Math.PI - 0.38 + s * 0.44, Math.PI * 0.6 + s * 0.32,
    7.4, 8.2, 4.0,
    shade(L.cloth, -20), shade(L.skin, -25)
  );
  hand(c, col, bx, by, Math.PI, 2.0, shade(L.skin, -25));

  c.save();
  c.translate(0, -9.2);
  c.rotate(-0.12);
  c.fillStyle = col(L.cloth);
  rr(c, -11.5, -6.2, 24.5, 12.2, 5.2);
  if (!flash) {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 0.8;
    c.stroke();
    c.fillStyle = SHADOW_COL;
    rr(c, -11.5, 0, 24.5, 6, 3);
  }
  c.fillStyle = col('#381112');
  ellipse(c, 4, -4.2, 6.4, 2.8);
  c.fillStyle = col(BONE);
  for (let i = 0; i < 4; i++) circle(c, -0.2 + i * 2.7, -4.3, 0.98);
  tornHem(c, col, 9.2, 14.5, 0, 3.4, L.cloth, v);
  c.restore();

  head(c, col, 'crawler', L, -15.4, -12.2, 6.7, 1.5 + s * 0.65, phase, v);

  const [fx, fy] = limb(
    c, col, -6, -10.2,
    Math.PI - 0.58 - s * 0.44, Math.PI * 0.62 - s * 0.32,
    7.4, 8.2, 4.3,
    L.cloth, L.skin
  );
  hand(c, col, fx, fy, Math.PI, 2.15, L.skin);
}

// ------------------------------------------------------------- sprite cache

const WALK_FRAMES = 8;
const ATK_FRAMES = 2;
const TOTAL_FRAMES = WALK_FRAMES + ATK_FRAMES;
const SPRITE_SCALE = 1.5;

interface SpriteSheet {
  canvas: HTMLCanvasElement;
  flash: HTMLCanvasElement | null;
  cw: number; // cell width (px)
  ch: number; // cell height (px)
  lw: number; // logical width
  lh: number; // logical height
  ax: number; // logical anchor X (feet)
  ay: number; // logical anchor Y (feet)
}

const spriteCache = new Map<ZombieId, SpriteSheet>();

function getSpriteSheet(type: ZombieId): SpriteSheet | null {
  const def = ZOMBIES[type];
  if (def.boss) return null;
  const cached = spriteCache.get(type);
  if (cached) return cached;

  const L = LOOKS[type];
  const isCrawler = type === 'crawler';
  const halfW = isCrawler ? 36 : Math.ceil(Math.max(46, L.bulk * 1.9 + 26));
  const topH = isCrawler ? 38 : Math.ceil(L.legLen + L.torsoH + L.headR * 2 + 28);
  const botH = 14;
  const lw = halfW * 2;
  const lh = topH + botH;
  const cw = Math.ceil(lw * SPRITE_SCALE);
  const ch = Math.ceil(lh * SPRITE_SCALE);

  const canvas = document.createElement('canvas');
  canvas.width = cw * TOTAL_FRAMES;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const identity: Col = (s) => s;
  for (let i = 0; i < TOTAL_FRAMES; i++) {
    ctx.save();
    ctx.translate(i * cw + halfW * SPRITE_SCALE, topH * SPRITE_SCALE);
    ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
    if (isCrawler) {
      const phase = i < WALK_FRAMES ? (i / WALK_FRAMES) * TAU : i === WALK_FRAMES ? 1.2 : 2.8;
      drawCrawler(ctx, identity, L, phase, 0.5);
    } else {
      const isAtk = i >= WALK_FRAMES;
      const phase = isAtk ? 0.6 : (i / WALK_FRAMES) * TAU;
      const atk = isAtk ? (i === WALK_FRAMES ? 0.55 : 0.92) : 0;
      drawHumanoid(ctx, identity, type, L, phase, atk, 0, 0.5);
    }
    ctx.restore();
  }

  const sheet: SpriteSheet = { canvas, flash: null, cw, ch, lw, lh, ax: halfW, ay: topH };
  spriteCache.set(type, sheet);
  return sheet;
}

function getFlashSheet(sheet: SpriteSheet): HTMLCanvasElement {
  if (sheet.flash) return sheet.flash;
  const fc = document.createElement('canvas');
  fc.width = sheet.canvas.width;
  fc.height = sheet.canvas.height;
  const fctx = fc.getContext('2d')!;
  fctx.drawImage(sheet.canvas, 0, 0);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = '#ffffff';
  fctx.fillRect(0, 0, fc.width, fc.height);
  sheet.flash = fc;
  return fc;
}

function drawIceCrystal(c: Ctx, type: ZombieId, L: Look, tall: number, a: number) {
  const w = type === 'crawler' ? 26 : L.bulk * 0.56 + 6;
  const h = type === 'crawler' ? 22 : tall + 4;
  c.save();
  c.globalAlpha = a * 0.46;
  c.fillStyle = '#a4e4ff';
  poly(c, [
    -w, 1,
    -w - 2, -h * 0.65,
    -w * 0.4, -h - 3,
    w * 0.45, -h - 1,
    w + 2, -h * 0.58,
    w, 1,
  ]);
  c.strokeStyle = '#e0f7ff';
  c.lineWidth = 1.1;
  c.stroke();
  c.globalAlpha = a * 0.72;
  c.fillStyle = '#ffffff';
  poly(c, [-w * 0.65, -h * 0.82, -w * 0.35, -h * 0.88, -w * 0.5, -h * 0.35]);
  poly(c, [w * 0.2, -h * 0.7, w * 0.5, -h * 0.55, w * 0.25, -h * 0.2]);
  c.restore();
}

// ------------------------------------------------------------- public API

/** Draws a zombie with feet at (x, y), facing left. */
export function drawZombie(
  c: Ctx,
  z: ZView,
  time: number,
  rot = 0,
  alpha = 1,
  shadow = true,
  useSprite = true
) {
  const L = LOOKS[z.type];
  const v = ((((z.id ?? 7) * 0.6180339) % 1) + 1) % 1;
  c.save();
  c.translate(z.x, z.y);

  if (shadow) {
    const rx = (z.type === 'crawler' ? 25 : L.bulk * 1.05) * z.sc;
    const ry = 5.2 * z.sc;
    const sp = glowSprite(L.floating ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.48)', undefined, 'rgba(0,0,0,0)', 48);
    c.drawImage(sp, -rx, -ry, rx * 2, ry * 2);
  }

  if (rot) c.rotate(rot);
  c.scale(z.sc, z.sc);

  let a = alpha;
  if (z.phased) a *= 0.2;
  else if (z.type === 'phantom') a *= 0.74;
  if (z.spawnT > 0) a *= clamp(1 - z.spawnT / 0.6, 0, 1);
  c.globalAlpha = a;

  const flash = z.hitFlash > 0;
  const tall = L.legLen + L.torsoH + L.headR * 2;

  // Fast cached sprite path for regular (non-boss) zombies
  if (useSprite && z.chargeT <= 0 && !z.enraged) {
    const sheet = getSpriteSheet(z.type);
    if (sheet) {
      let frameIdx: number;
      if (z.atkAnim > 0) {
        const atk = clamp(z.atkAnim / 0.32, 0, 1);
        frameIdx = atk >= 0.65 ? WALK_FRAMES + 1 : WALK_FRAMES;
      } else {
        const u = (((z.anim / TAU) % 1) + 1) % 1;
        frameIdx = Math.floor(u * WALK_FRAMES) % WALK_FRAMES;
      }
      const fy = L.floating ? Math.sin(time * 3.2) * 2.2 : 0;
      const src = flash ? getFlashSheet(sheet) : sheet.canvas;
      c.drawImage(src, frameIdx * sheet.cw, 0, sheet.cw, sheet.ch, -sheet.ax, -sheet.ay + fy, sheet.lw, sheet.lh);
      if (z.freezeT > 0) drawIceCrystal(c, z.type, L, tall, a);
      c.restore();
      return;
    }
  }

  const col: Col = flash ? () => '#ffffff' : (s) => s;

  // Ambient boss auras
  if (!flash) {
    if (z.type === 'overlord') {
      const pulse = 1 + Math.sin(time * 4.5) * 0.08;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(200, 20, 60, 0.14)';
      ellipse(c, 0, -tall * 0.52, L.bulk * 1.45 * pulse, tall * 0.66 * pulse);
      c.restore();
    } else if (z.type === 'frostlord') {
      const pulse = 1 + Math.sin(time * 3.8) * 0.06;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(110, 247, 255, 0.12)';
      ellipse(c, 0, -tall * 0.5, L.bulk * 1.3 * pulse, tall * 0.58 * pulse);
      c.restore();
    } else if (z.type === 'reaper') {
      const pulse = 1 + Math.sin(time * 4.2) * 0.08;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(56, 255, 190, 0.12)';
      ellipse(c, 0, -tall * 0.52, L.bulk * 1.45 * pulse, tall * 0.6 * pulse);
      c.restore();
    }
  }

  // Enraged / charging crimson aura
  if ((z.chargeT > 0 || z.enraged) && !flash) {
    const pulse = 1 + Math.sin(time * 9) * 0.08;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(255, 38, 38, 0.24)';
    ellipse(c, 0, -tall * 0.5, L.bulk * 1.3 * pulse, tall * 0.62 * pulse);
    c.restore();
  }

  if (z.type === 'crawler') {
    drawCrawler(c, col, L, z.anim, v);
  } else {
    drawHumanoid(
      c,
      col,
      z.type,
      L,
      z.anim,
      z.atkAnim > 0 ? clamp(z.atkAnim / 0.32, 0, 1) : 0,
      time,
      v
    );
  }

  // Faceted ice crystal freeze encasement
  if (z.freezeT > 0) drawIceCrystal(c, z.type, L, tall, a);

  c.restore();
}

/** Portrait used by menus. */
export function drawPortrait(c: Ctx, type: ZombieId, w: number, h: number, time: number) {
  c.clearRect(0, 0, w, h);
  const def = ZOMBIES[type];
  const L = LOOKS[type];
  const extraH = type === 'overlord' || type === 'frostlord' || type === 'dreadnought' ? 20 : 12;
  const extraW = type === 'overlord' || type === 'broodmother' ? 32 : 18;
  const tall = type === 'crawler' ? 28 : L.legLen + L.torsoH + L.headR * 2 + extraH;
  const wide = type === 'crawler' ? 56 : L.bulk * 2.2 + extraW;
  const sc = Math.min((h * 0.8) / tall, (w * 0.82) / wide);
  drawZombie(
    c,
    {
      id: 3,
      type,
      x: w * 0.54,
      y: h * 0.91,
      sc,
      anim: time * (2 + def.speed * 0.06),
      atkAnim: 0,
      hitFlash: 0,
      freezeT: 0,
      phased: false,
      enraged: false,
      chargeT: 0,
      spawnT: 0,
    },
    time,
    0,
    1,
    true,
    false
  );
}