// ---------------------------------------------------------------------------
// Realistic-ish procedural 2D zombie art: articulated two-segment limbs with
// anatomical joints, directional moonlight shading (upper-right key/rim),
// silhouette outlines, tattered costumes, wounds, hinged jaws, and unique
// equipment/props for all 16 zombie archetypes.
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

  // Base volume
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

  // Subtle silhouette stroke along both edges
  c.strokeStyle = OUTLINE;
  c.lineWidth = 0.75;
  line(c, x0 + nx * hw0, y0 + ny * hw0, x1 + nx * hw1, y1 + ny * hw1);
  line(c, x0 - nx * hw0, y0 - ny * hw0, x1 - nx * hw1, y1 - ny * hw1);

  // Core shadow on the side facing away from upper-right moonlight (+0.65, -0.76)
  const s = nx * 0.65 - ny * 0.76 > 0 ? -1 : 1;
  c.fillStyle = SHADOW_COL;
  c.beginPath();
  c.moveTo(x0 + s * nx * hw0, y0 + s * ny * hw0);
  c.lineTo(x1 + s * nx * hw1, y1 + s * ny * hw1);
  c.lineTo(x1 - s * nx * hw1 * 0.08, y1 - s * ny * hw1 * 0.08);
  c.lineTo(x0 - s * nx * hw0 * 0.08, y0 - s * ny * hw0 * 0.08);
  c.closePath();
  c.fill();

  // Moonlight rim highlight on the opposite edge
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

/** Two-bone limb with subtle joint crease. Returns end point [ex, ey] and joint [kx, ky]. */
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
    // Subtle joint shadow crease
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
  // Opposable thumb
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
    // Sole
    c.fillStyle = shade(color, -24);
    c.fillRect(-s * 1.72, s * 0.02, s * 2.44, s * 0.2);
    // Toe cap or armor plate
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

  // Muscular / sinewy neck with tendon line
  seg(c, col, hx + r * 0.28, hy + r * 1.38, hx + r * 0.06, hy + r * 0.38, r * 0.78, r * 0.68, shade(skin, -15));
  if (!flash) {
    c.strokeStyle = shade(skin, -34);
    c.lineWidth = 0.7;
    line(c, hx - r * 0.05, hy + r * 0.55, hx + r * 0.12, hy + r * 1.25);
  }

  // Ear with inner fold
  c.fillStyle = col(shade(skin, -18));
  ellipse(c, hx + r * 0.34, hy + r * 0.04, r * 0.22, r * 0.33, 0.1);
  if (!flash) {
    c.fillStyle = shade(skin, -36);
    ellipse(c, hx + r * 0.32, hy + r * 0.05, r * 0.1, r * 0.16, 0.1);
  }

  // Hinged slack lower jaw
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

  // Dark mouth cavity + gums + uneven teeth
  c.fillStyle = col(type === 'screamer' ? '#2c0512' : '#180809');
  poly(c, [
    hx - r * 0.97, hy + r * 0.34,
    hx - r * 0.26, hy + r * 0.44,
    hx - r * 0.34, hy + r * 0.6 + jawOpen * 0.92,
    hx - r * 0.94, hy + r * 0.68 + jawOpen * 0.92,
  ]);

  // Saliva / blood strands when jaw is wide open
  if (!flash && jawOpen > 1.3) {
    c.strokeStyle = type === 'spitter' ? 'rgba(195,255,70,0.72)' : 'rgba(130,18,22,0.65)';
    c.lineWidth = 0.6;
    line(c, hx - r * 0.72, hy + r * 0.4, hx - r * 0.74, hy + r * 0.62 + jawOpen * 0.85);
    line(c, hx - r * 0.48, hy + r * 0.44, hx - r * 0.5, hy + r * 0.58 + jawOpen * 0.85);
  }

  // Upper & lower jagged teeth
  c.fillStyle = col(BONE);
  for (let i = 0; i < 4; i++) {
    const tx = hx - r * 0.92 + i * r * 0.16;
    const hTop = r * (0.12 + (i % 2) * 0.05);
    const hBot = r * (0.1 + ((i + 1) % 2) * 0.05);
    c.fillRect(tx, hy + r * 0.35, r * 0.11, hTop);
    c.fillRect(tx + r * 0.02, hy + r * 0.52 + jawOpen * 0.88 - hBot * 0.4, r * 0.1, hBot);
  }

  // Cranium with volumetric moonlight shading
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
    // Cheekbone / zygomatic highlight & temple hollow
    c.fillStyle = shade(skin, -24);
    ellipse(c, hx - r * 0.22, hy + r * 0.16, r * 0.28, r * 0.18, -0.2);
    c.fillStyle = 'rgba(218, 236, 255, 0.2)';
    ellipse(c, hx + r * 0.36, hy - r * 0.48, r * 0.36, r * 0.24, -0.45);
    // Necrotic veins / bruising
    c.strokeStyle = 'rgba(55, 45, 78, 0.45)';
    c.lineWidth = 0.55;
    line(c, hx - r * 0.08, hy - r * 0.78, hx + r * 0.12, hy - r * 0.34);
    line(c, hx + r * 0.12, hy - r * 0.34, hx - r * 0.06, hy - r * 0.06);
  }

  // Heavy brow ridge & deep sunken orbital socket
  c.fillStyle = col(shade(skin, -46));
  ellipse(c, hx - r * 0.52, hy - r * 0.1, r * 0.32, r * 0.24, -0.15);
  c.fillStyle = col('#160e0f');
  ellipse(c, hx - r * 0.56, hy - r * 0.05, r * 0.22, r * 0.16);

  // Eye (with additive moonlight/supernatural glow for special types)
  if (L.glow && !flash) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = L.eye + '66';
    circle(c, hx - r * 0.6, hy - r * 0.06, r * 0.46);
    c.restore();
  }
  c.fillStyle = col(L.eye);
  circle(c, hx - r * 0.6, hy - r * 0.06, r * (L.glow ? 0.13 : 0.095));
  if (!flash && !L.glow) {
    c.fillStyle = '#1b1a18';
    circle(c, hx - r * 0.63, hy - r * 0.06, r * 0.04);
  }

  // Rotted nasal cavity
  c.fillStyle = col('#24120f');
  poly(c, [hx - r * 0.92, hy + r * 0.04, hx - r * 1.04, hy + r * 0.27, hx - r * 0.79, hy + r * 0.25]);

  // Cheek tear / blood smear on mouth
  if (!flash && (type === 'walker' || type === 'runner' || type === 'crawler' || type === 'butcher')) {
    c.fillStyle = 'rgba(94, 17, 20, 0.75)';
    ellipse(c, hx - r * 0.78, hy + r * 0.84 + jawOpen * 0.7, r * 0.18, r * 0.14);
  }

  // Scalp wound exposing skull bone (on unhelmeted variants)
  if (!flash && v > 0.38 && type !== 'armored' && type !== 'jugg' && type !== 'titan' && !L.robe) {
    c.fillStyle = '#632220';
    ellipse(c, hx + r * 0.16, hy - r * 0.64, r * 0.32, r * 0.19, 0.28);
    c.fillStyle = shade(BONE, -18);
    ellipse(c, hx + r * 0.19, hy - r * 0.65, r * 0.16, r * 0.09, 0.28);
  }

  // Hair (patchy tufts or long wind-swept strands)
  if (L.hair) {
    c.strokeStyle = col(L.hair);
    c.lineCap = 'round';
    const long = type === 'screamer' || type === 'runner' || type === 'phantom';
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
  const strideAmp = type === 'runner' ? 0.64 : type === 'bloater' || type === 'jugg' || type === 'titan' ? 0.34 : 0.46;
  const bendAmp = type === 'runner' ? 0.95 : 0.72;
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
  const armoredBoots = type === 'armored' || type === 'jugg' || type === 'king';
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Flowing royal / arch-mage cape behind body
  if (type === 'king' || type === 'lich') {
    const sway1 = Math.sin(time * 2.2) * 2.6;
    const sway2 = Math.sin(time * 2.7 + 0.9) * 3.8;
    c.fillStyle = col(type === 'king' ? '#420b14' : '#180d2e');
    c.beginPath();
    c.moveTo(2, hipY - th + 2);
    c.quadraticCurveTo(bw * 1.15 + sway1, hipY - th * 0.35, bw * 0.95 + sway2, -1 + floatBob * 0.5);
    c.lineTo(bw * 0.35 + sway2 * 0.5, -2 + floatBob * 0.5);
    c.lineTo(bw * 0.1 + sway2 * 0.3, -0.5 + floatBob * 0.5);
    c.lineTo(-3, -1.5 + floatBob * 0.5);
    c.closePath();
    c.fill();
    if (!flash) {
      c.strokeStyle = type === 'king' ? '#8c6b28' : '#52388a';
      c.lineWidth = 0.8;
      c.stroke();
    }
  }

  // Legs (or ethereal wisp tail for phantom)
  if (type === 'phantom') {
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
      c.fillStyle = 'rgba(180, 255, 250, 0.25)';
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
        type === 'armored' || type === 'jugg' || type === 'king' ? shade(L.pants, 12) : pants;
      const [fx, fy, kx, ky] = limb(c, col, px, hipY, g.a1, g.a2, lg.l1, lg.l2, L.legW, pants, shinCol);
      shoe(c, col, fx, fy, L.legW * 0.56, back ? shade(L.shoes, -10) : L.shoes, g.a2 - Math.PI / 2, armoredBoots);

      if (!flash) {
        if (type === 'walker' && !back) {
          // Ripped jeans knee exposing bruised skin
          c.fillStyle = shade(L.skin, -10);
          ellipse(c, kx - 0.6, ky, L.legW * 0.34, L.legW * 0.42);
          c.strokeStyle = shade(L.pants, 15);
          c.lineWidth = 0.6;
          line(c, kx - 2.2, ky - 1.5, kx + 1.2, ky - 1.5);
          line(c, kx - 2.0, ky + 1.8, kx + 1.4, ky + 1.8);
        } else if (type === 'runner') {
          // Track pants athletic side stripe
          c.strokeStyle = 'rgba(220,225,235,0.45)';
          c.lineWidth = 0.9;
          line(c, px, hipY, kx, ky);
        } else if (type === 'armored' || type === 'jugg') {
          // Tactical knee pad
          c.fillStyle = type === 'jugg' ? '#636870' : '#253145';
          ellipse(c, kx - 0.8, ky, L.legW * 0.42, L.legW * 0.48);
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
  const droop = type === 'runner' ? 0.88 : type === 'bloater' ? 0.58 : type === 'screamer' ? 0.35 : 0.22;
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
    const lowerArm = type === 'jugg' || type === 'armored' ? '#222a36' : shade(L.skin, -26);
    const [ex, ey] = limb(c, col, shX + 3.2, shY, a1, a2, L.armLen * 0.5, L.armLen * 0.52, L.armW, sleeve, lowerArm);
    hand(c, col, ex, ey, a2, L.armW * 0.44, shade(L.skin, -24), type === 'screamer' || type === 'lich');
  }

  // Robe skirt (necro / lich)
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
      // Center vertical robe fold & rune trim
      c.fillStyle = type === 'lich' ? '#b89438' : '#584485';
      poly(c, [-2.2, -3, 2.2, -3, 3.2, skirtBot - 2, -3.2, skirtBot - 2]);
    }
    tornHem(c, col, -bw * 0.54 - 6.5, bw * 0.54 + 6.5, skirtBot, 3.8, L.pants, v);
  }

  // Anatomical torso: curved deltoid shoulders tapering to waist & pelvis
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
    // Volumetric torso shading: core shadow front/left, moonlight rim back/right
    c.fillStyle = SHADOW_COL;
    poly(c, [-ww * 0.92, 3.5, -sw, -th + 6, -sw + 5.5, -th + 1, -ww * 0.18, 3.5]);
    c.fillStyle = 'rgba(215, 232, 255, 0.16)';
    poly(c, [sw - 2.6, -th + 5, sw, -th + 6, ww * 0.92, 3.5, ww * 0.92 - 2.6, 3.5]);
    // Pelvis / belt shadow
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.fillRect(-ww * 0.9, 0.5, ww * 1.8, 2.5);
  }

  // Archetype-specific torso costume, wounds, armor, & props
  const midY = -th * 0.5;
  switch (type) {
    case 'walker': {
      // Plaid flannel shirt lines, collar, torn ribcage wound
      if (!flash) {
        c.strokeStyle = shade(L.cloth, -28);
        c.lineWidth = 0.65;
        for (let i = -sw + 3; i < sw; i += 4) line(c, i, -th + 1, i - 0.8, 2.5);
        for (let j = -th + 5; j < 2; j += 5) line(c, -ww, j, ww, j);
        // Shirt collar
        c.fillStyle = shade(L.cloth, -16);
        poly(c, [-5, -th, 0, -th + 4.5, 5, -th]);
      }
      // Open chest wound + glistening ribs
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
      // Bunched hoodie collar, drawstrings, frantic bloodied chest
      c.fillStyle = col(shade(L.cloth, -22));
      ellipse(c, 2.5, -th + 1.2, sw * 0.72, 3.6);
      if (!flash) {
        c.strokeStyle = '#d6cfc0';
        c.lineWidth = 0.8;
        line(c, -2.5, -th + 3, -4.2, -th + 10.5);
        line(c, -0.8, -th + 3, -1.8, -th + 9.2);
        // Hoodie pocket seam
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
      // Sculpted pecs, abs, heavy work overalls with brass buttons & stitched autopsy scar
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
      // Work overalls bib & straps
      c.fillStyle = col(L.cloth);
      c.fillRect(-ww, -4.5, ww * 2, 7.5);
      c.fillRect(-sw + 3.2, -th + 1, 3.2, th - 4.5);
      c.fillRect(sw - 6.4, -th + 1, 3.2, th - 4.5);
      c.fillStyle = col('#c8ad56');
      circle(c, -sw + 4.8, -5.5, 1.15);
      circle(c, sw - 4.8, -5.5, 1.15);
      // Heavy stitched scar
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
      // Hospital gown pattern + pulsing bioluminescent acid throat sac + drips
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
        // Acid droplet falling from sac
        const dropY = ((time * 18) % 10);
        c.fillStyle = '#d8ff5a';
        circle(c, -6.2, -th + 4.5 + dropY, 0.9 * (1 - dropY / 12));
      }
      break;
    }
    case 'bloater': {
      // Distended gas belly, purple necrotic veins, glowing pus boils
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
      // Glowing pustules with wet highlights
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
      // Tactical SWAT Kevlar vest, chest pouches, POLICE band, pauldron
      c.fillStyle = col('#131b27');
      poly(c, [-sw + 0.4, -th + 2.8, sw - 0.4, -th + 2.8, ww + 0.6, 1.5, -ww - 0.6, 1.5]);
      c.fillStyle = col('#243247');
      rr(c, -ww + 0.8, -th + 5.5, ww * 2 - 1.6, 6.2, 1.2);
      rr(c, -ww + 0.8, -th + 13.2, ww * 2 - 1.6, 6.2, 1.2);
      // White POLICE patch
      c.fillStyle = col('#e1e7f0');
      c.fillRect(-ww + 1.8, -th + 7.5, ww * 2 - 3.6, 1.8);
      // Magazine pouches on belt
      c.fillStyle = col('#1b2535');
      c.fillRect(-ww + 1, -2.5, 3.6, 4);
      c.fillRect(-ww + 5.5, -2.5, 3.6, 4);
      // Armored shoulder pauldron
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
      // Gaunt tattered dress, prominent collarbones & ribs
      tornHem(c, col, -ww - 2.5, ww + 2.5, 3.2, 7.8, L.cloth, v);
      if (!flash) {
        c.strokeStyle = shade(L.skin, -30);
        c.lineWidth = 0.75;
        for (let i = 0; i < 3; i++) {
          line(c, -3.2, -th + 4 + i * 2.3, 3.2, -th + 4.5 + i * 2.3);
        }
        // Dark tattered shawl straps
        c.fillStyle = shade(L.cloth, -15);
        poly(c, [-sw, -th + 4, -1, -th + 9, sw, -th + 4, sw, -th + 1, -sw, -th + 1]);
      }
      break;
    }
    case 'necro':
    case 'lich': {
      // Occult mantle, gilded/runic sash & belt
      c.fillStyle = col(type === 'lich' ? '#c9a442' : '#655099');
      c.fillRect(-ww, -6.2, ww * 2, 2.4);
      c.fillRect(-1.4, -th + 2, 2.8, th - 7);
      if (!flash) {
        // Layered shoulder mantle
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
      // Heavy EOD bomb-disposal armor plates, blast collar, hazard stripe & rivets
      c.fillStyle = col('#52575e');
      rr(c, -sw - 1, -th - 2.5, sw * 2 + 2, 4.2, 2); // Blast collar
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
      // Hazard amber stripe
      c.fillStyle = col('#c98e2c');
      c.fillRect(-sw + 0.5, -th + 9.8, sw * 2 - 1, 1.6);
      break;
    }
    case 'phantom': {
      // Translucent tattered shroud with glowing spectral core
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
      // Heavy blood-drenched canvas butcher's apron & shoulder hook/chain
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
      // Apron neck strap & meat hook on shoulder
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
    case 'abom': {
      // Mutated stitched flesh-golem with gaping toothed belly-maw & bone spurs
      const p = 1 + Math.sin(time * 4.2) * 0.045;
      c.fillStyle = col(shade(L.skin, -10));
      ellipse(c, -1, midY + 2, (sw + 3.4) * p, (th * 0.5 + 3.2) * p);
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.85;
        c.stroke();
      }
      // Gaping belly maw
      c.fillStyle = col('#24080a');
      ellipse(c, -5.8, midY + 3, 6.2, 7.6);
      c.fillStyle = col(BONE);
      for (let i = 0; i < 4; i++) {
        poly(c, [-10 + i * 2.6, midY - 3.6, -8.7 + i * 2.6, midY + 0.6, -7.4 + i * 2.6, midY - 3.6]);
        poly(c, [-10 + i * 2.6, midY + 9.6, -8.7 + i * 2.6, midY + 5.4, -7.4 + i * 2.6, midY + 9.6]);
      }
      // Surgical stitches & glowing boils
      if (!flash) {
        c.strokeStyle = '#281810';
        c.lineWidth = 0.9;
        line(c, 4, -th + 3, 8.2, -1.5);
        for (let i = 0; i < 6; i++) {
          line(c, 3 + i * 0.7, -th + 4 + i * 3.1, 7.2 + i * 0.7, -th + 3 + i * 3.1);
        }
        // Protruding shoulder bone spur
        c.fillStyle = BONE;
        poly(c, [sw - 3, -th + 3, sw + 4, -th - 4, sw, -th + 7]);
      }
      c.fillStyle = col('#eadb75');
      circle(c, 7.2, midY - 6, 2.6);
      circle(c, 9.0, midY + 6.8, 2.0);
      break;
    }
    case 'titan': {
      // Craggy basalt stone chest plates with pulsing molten magma fissures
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
      // Royal gunmetal cuirass, gold filigree, spiked pauldrons & crimson tabard
      c.fillStyle = col('#525760');
      poly(c, [-sw + 1, -th + 2, sw - 1, -th + 2, ww, 0.5, -ww, 0.5]);
      if (!flash) {
        c.fillStyle = 'rgba(255, 255, 255, 0.18)';
        poly(c, [2, -th + 3, sw - 2, -th + 3, ww - 1, -0.5, 4, -0.5]);
      }
      // Crimson royal tabard
      c.fillStyle = col('#7d1824');
      poly(c, [-3.4, -th + 4, 3.4, -th + 4, 4.2, 5.5, 0, 8.2, -4.2, 5.5]);
      // Gold belt & pauldrons
      c.fillStyle = col('#d4ad4c');
      c.fillRect(-ww, -4.2, ww * 2, 2.5);
      rr(c, -sw - 2.4, -th - 0.5, 9.5, 7.2, 3);
      rr(c, sw - 7.1, -th - 0.5, 9.5, 7.2, 3);
      if (!flash) {
        // Pauldron spikes
        c.fillStyle = '#e3c46b';
        poly(c, [-sw - 1, -th, -sw - 4, -th - 4.5, -sw + 2, -th - 0.5]);
        poly(c, [sw + 1, -th, sw + 4, -th - 4.5, sw - 2, -th - 0.5]);
      }
      break;
    }
    default:
      break;
  }

  // Head
  const r = L.headR;
  const hx = -2.2 - (type === 'runner' ? 2.2 : 0);
  const hy = -th - r + 2.2 + (type === 'brute' || type === 'jugg' || type === 'titan' ? 2.4 : 0);
  const jaw =
    (type === 'screamer' ? 3.8 : 1.25) +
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
      // Tactical riot helmet + polycarbonate visor
      c.fillStyle = col('#1a2332');
      c.beginPath();
      c.arc(hx, hy, r + 1.6, Math.PI * 0.9, Math.PI * 2.1);
      c.fill();
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.75;
        c.stroke();
      }
      c.fillStyle = col('rgba(148, 202, 245, 0.44)');
      rr(c, hx - r - 1.8, hy - r * 0.35, r * 1.32, r * 1.18, 1.2);
      if (!flash) {
        c.fillStyle = 'rgba(255, 255, 255, 0.55)';
        c.fillRect(hx - r - 1.1, hy - r * 0.28, 1.1, r * 0.92);
      }
      break;
    }
    case 'jugg': {
      // Heavy EOD blast helmet + narrow glowing slit
      c.fillStyle = col('#5b6169');
      c.beginPath();
      c.arc(hx, hy, r + 1.8, Math.PI * 0.82, Math.PI * 2.18);
      c.fill();
      if (!flash) {
        c.strokeStyle = OUTLINE;
        c.lineWidth = 0.8;
        c.stroke();
      }
      c.fillStyle = col('#181a1f');
      rr(c, hx - r - 1.6, hy - r * 0.28, r * 1.15, r * 0.42, 0.8);
      c.fillStyle = col('#ff8a38');
      c.fillRect(hx - r - 1.1, hy - r * 0.18, r * 0.75, r * 0.18);
      break;
    }
    case 'necro':
    case 'lich': {
      // Deep shadowed occult hood
      c.fillStyle = col(L.cloth);
      c.beginPath();
      c.moveTo(hx - r * 0.25, hy - r - 3.4);
      c.quadraticCurveTo(hx + r + 6.5, hy - r, hx + r + 3.2, hy + r + 4.2);
      c.lineTo(hx + 1.2, hy + r + 1.6);
      c.quadraticCurveTo(hx + r * 0.5, hy, hx - r * 0.96, hy - r * 0.68);
      c.closePath();
      c.fill();
      if (!flash) {
        c.strokeStyle = type === 'lich' ? '#c9a442' : '#584485';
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
      }
      break;
    }
    case 'butcher': {
      // Soiled cloth butcher cap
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
    case 'titan': {
      // Jagged basalt rock crest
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
      // Tarnished 5-point royal gold crown with glowing ruby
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
  const lowerArm = type === 'jugg' || type === 'armored' ? '#263040' : L.skin;
  const [ex, ey] = limb(c, col, shX - 1.2, shY + 1, a1, a2, L.armLen * 0.5, L.armLen * 0.52, L.armW, sleeve, lowerArm);

  // Tattered sleeve cuff
  if (!L.shirtless && !L.robe && type !== 'jugg' && type !== 'armored' && !flash) {
    const mx = shX - 1.2 + Math.cos(a1) * L.armLen * 0.46;
    const my = shY + 1 + Math.sin(a1) * L.armLen * 0.46;
    c.fillStyle = shade(L.cloth, -14);
    ellipse(c, mx, my, L.armW * 0.64, L.armW * 0.48, a1);
  }
  hand(c, col, ex, ey, a2, L.armW * 0.48, L.skin, type === 'screamer' || type === 'lich');

  // Held equipment / weapons
  switch (type) {
    case 'armored': {
      // Polycarbonate SWAT riot shield with frame, bolts, and glare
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
      // Massive notched steel meat cleaver with blood edge & wooden grip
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
        // Hanging hole on blade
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
    case 'necro':
    case 'lich': {
      // Gnarled / gilded staff with skull totem & pulsing arcane orb
      c.strokeStyle = col(type === 'lich' ? '#634c26' : '#4a3826');
      c.lineWidth = 2.1;
      line(c, ex, ey - 23, ex + 1.2, ey + 15);
      // Skull totem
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
        // Orbiting arcane mote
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
      // Craggy stone boulder fist with magma crack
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
      // Notched medieval greatsword with gold crossguard & ruby pommel
      c.save();
      c.translate(ex, ey);
      c.rotate(-slam * 0.75);
      // Blade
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
      // Gold crossguard & pommel
      c.strokeStyle = col('#d4ad4c');
      c.lineWidth = 2.0;
      line(c, 4.2, -1.8, -4.2, 2.2);
      c.fillStyle = col('#d9202a');
      circle(c, 1.4, -3.6, 1.2);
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

  // Trailing severed stumps with raw wound & exposed femur bone ends
  seg(c, col, 8, -6.2, 22.5, -3.2, 5.4, 4.4, shade(L.pants, -16));
  seg(c, col, 8, -5.0, 18.5 + s * 2.2, -1.6, 5.4, 4.4, L.pants);
  c.fillStyle = col('#681e1c');
  circle(c, 23, -3.1, 2.5);
  c.fillStyle = col(BONE);
  ellipse(c, 25.4, -2.7, 2.2, 1.25);
  if (!flash) {
    // Trailing blood smear on ground
    c.fillStyle = 'rgba(92, 16, 20, 0.45)';
    ellipse(c, 18, -0.4, 9, 1.8);
  }

  // Back pulling arm
  const [bx, by] = limb(
    c, col, -4, -9.2,
    Math.PI - 0.38 + s * 0.44, Math.PI * 0.6 + s * 0.32,
    7.4, 8.2, 4.0,
    shade(L.cloth, -20), shade(L.skin, -25)
  );
  hand(c, col, bx, by, Math.PI, 2.0, shade(L.skin, -25));

  // Low dragging torso with exposed spine vertebrae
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

  // Snarling forward head
  head(c, col, 'crawler', L, -15.4, -12.2, 6.7, 1.5 + s * 0.65, phase, v);

  // Front clawing arm
  const [fx, fy] = limb(
    c, col, -6, -10.2,
    Math.PI - 0.58 - s * 0.44, Math.PI * 0.62 - s * 0.32,
    7.4, 8.2, 4.3,
    L.cloth, L.skin
  );
  hand(c, col, fx, fy, Math.PI, 2.15, L.skin);
}

// ------------------------------------------------------------- public API

/** Draws a zombie with feet at (x, y), facing left. */
export function drawZombie(
  c: Ctx,
  z: ZView,
  time: number,
  rot = 0,
  alpha = 1,
  shadow = true
) {
  const L = LOOKS[z.type];
  const v = ((((z.id ?? 7) * 0.6180339) % 1) + 1) % 1;
  c.save();
  c.translate(z.x, z.y);

  // Ground contact shadow
  if (shadow) {
    const rx = (z.type === 'crawler' ? 25 : L.bulk * 1.05) * z.sc;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, L.floating ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.48)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    ellipse(c, 0, 0, rx, 5.2 * z.sc);
  }

  if (rot) c.rotate(rot);
  c.scale(z.sc, z.sc);

  let a = alpha;
  if (z.phased) a *= 0.2;
  else if (z.type === 'phantom') a *= 0.74;
  if (z.spawnT > 0) a *= clamp(1 - z.spawnT / 0.6, 0, 1);
  c.globalAlpha = a;

  const flash = z.hitFlash > 0;
  const col: Col = flash ? () => '#ffffff' : (s) => s;
  const tall = L.legLen + L.torsoH + L.headR * 2;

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
  if (z.freezeT > 0) {
    const w = z.type === 'crawler' ? 26 : L.bulk * 0.56 + 6;
    const h = z.type === 'crawler' ? 22 : tall + 4;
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

  c.restore();
}

/** Portrait used by menus. */
export function drawPortrait(c: Ctx, type: ZombieId, w: number, h: number, time: number) {
  c.clearRect(0, 0, w, h);
  const def = ZOMBIES[type];
  const L = LOOKS[type];
  const tall = type === 'crawler' ? 28 : L.legLen + L.torsoH + L.headR * 2 + 12;
  const wide = type === 'crawler' ? 56 : L.bulk * 2.2 + 18;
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
    time
  );
}
