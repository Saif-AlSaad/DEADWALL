// ---------------------------------------------------------------------------
// Canvas renderer. All art is procedural: no image assets.
// ---------------------------------------------------------------------------
import {
  W, H, HORIZON, WALL_X, LANE_TOP, LANE_BOTTOM, HERO_X, HERO_Y, WIRE_X0, WIRE_X1, TRENCH_X0, TRENCH_X1,
  TURRET_SLOT_YS, TURRET_X, clamp,
} from './data';
import type { Game, Zombie } from './engine';
import { TAU, circle, ellipse, glowSprite, line, metal, poly, rr, shade, srand, vgrad, type Ctx } from './gfx';
import { drawZombie } from './zombieArt';
import { drawTurret } from './turretArt';
import { drawBurnOverlay } from './infernoFx';
import { isLowEndDevice } from './platform';
import { GUN_ART, drawWeapon } from './weaponArt';
export { drawPortrait } from './zombieArt';
export { drawTrap, drawTurret } from './turretArt';

const M = 16; // background bleed margin so screen shake never shows an edge
const UI_FONT = '"Chakra Petch", system-ui, sans-serif';
const DISPLAY_FONT = '"Black Ops One", Impact, sans-serif';
const SLOT_TOP = Math.min(...TURRET_SLOT_YS);
const SLOT_BOT = Math.max(...TURRET_SLOT_YS);
const TRAP_Y0 = Math.min(LANE_TOP - 16, SLOT_TOP - 20);
const TRAP_Y1 = Math.max(LANE_BOTTOM + 14, SLOT_BOT + 20);

// ============================================================== BACKGROUND

const PAL = [
  { wall: '#7a5330', dark: '#4b3119', light: '#94693d' },
  { wall: '#7c818e', dark: '#535865', light: '#9da3b0' },
  { wall: '#5d687f', dark: '#39415a', light: '#8794af' },
  { wall: '#6f757c', dark: '#494e54', light: '#8b9199' },
  { wall: '#6a7383', dark: '#4a515f', light: '#8f98a8' },
];

interface ScenePalette {
  sky: [string, string, string, string];
  cloud: string;
  moonGlow: string;
  moonBody: string;
  moonCrater: string;
  moonR: number;
  skyline: string;
  windowLit: string;
  hill: string;
  tree: string;
  ground: [string, string, string, string];
  track: string;
  grassA: string;
  grassB: string;
  stoneA: string;
  stoneB: string;
  marker: string;
  markerAlt: string;
  haze: string;
  yard: string;
  yardShade: string;
}

const SCENES: ScenePalette[] = [
  // Era 1 (Lv 1-10): Timber Palisade — Dusk Forest Outpost
  {
    sky: ['#070a1c', '#1a183f', '#4c2448', '#9c433e'],
    cloud: 'rgba(26,18,48,0.58)',
    moonGlow: 'rgba(255,226,165,0.34)',
    moonBody: '#f8ebd0',
    moonCrater: 'rgba(176,154,112,0.45)',
    moonR: 48,
    skyline: '#191433',
    windowLit: 'rgba(255,190,100,0.48)',
    hill: '#131622',
    tree: '#0c1018',
    ground: ['#21261e', '#2e3525', '#3a3728', '#25231a'],
    track: 'rgba(155,132,92,0.09)',
    grassA: '#547338',
    grassB: '#415c2b',
    stoneA: '#5d574a',
    stoneB: '#4b453b',
    marker: '#4e3b2a',
    markerAlt: '#3e2d20',
    haze: 'rgba(175,90,75,0.2)',
    yard: '#2c251d',
    yardShade: 'rgba(255,215,150,0.05)',
  },
  // Era 2 (Lv 11-20): Stone Rampart — Midnight Ruins
  {
    sky: ['#050716', '#14143a', '#3c1c45', '#8d3342'],
    cloud: 'rgba(18,14,40,0.6)',
    moonGlow: 'rgba(255,236,190,0.34)',
    moonBody: '#f4ecd0',
    moonCrater: 'rgba(176,164,132,0.5)',
    moonR: 52,
    skyline: '#1c1334',
    windowLit: 'rgba(255,170,90,0.55)',
    hill: '#110c22',
    tree: '#0c0919',
    ground: ['#211c24', '#302a29', '#3e372b', '#2b261e'],
    track: 'rgba(165,140,100,0.075)',
    grassA: '#4b5c35',
    grassB: '#3b4a2c',
    stoneA: '#57524a',
    stoneB: '#474239',
    marker: '#3b3945',
    markerAlt: '#32303b',
    haze: 'rgba(160,70,90,0.22)',
    yard: '#2a2520',
    yardShade: 'rgba(255,255,255,0.045)',
  },
  // Era 3 (Lv 21-30): Iron Bastion — Industrial Smog & Foundry
  {
    sky: ['#08090e', '#171923', '#362322', '#823f1f'],
    cloud: 'rgba(24,22,26,0.68)',
    moonGlow: 'rgba(255,175,110,0.3)',
    moonBody: '#e9b784',
    moonCrater: 'rgba(145,95,62,0.48)',
    moonR: 50,
    skyline: '#1a1b24',
    windowLit: 'rgba(255,135,55,0.62)',
    hill: '#15141a',
    tree: '#101014',
    ground: ['#1d1c20', '#29272b', '#322e30', '#201e20'],
    track: 'rgba(120,128,142,0.085)',
    grassA: '#504b3e',
    grassB: '#3d3930',
    stoneA: '#5b616c',
    stoneB: '#434852',
    marker: '#4c515c',
    markerAlt: '#694433',
    haze: 'rgba(190,95,45,0.22)',
    yard: '#23242a',
    yardShade: 'rgba(160,180,210,0.045)',
  },
  // Era 4 (Lv 31-40): Steel Bunker — Toxic Wasteland
  {
    sky: ['#040c10', '#0a2029', '#123839', '#27614c'],
    cloud: 'rgba(12,30,36,0.62)',
    moonGlow: 'rgba(155,245,200,0.28)',
    moonBody: '#d4f2df',
    moonCrater: 'rgba(105,155,130,0.48)',
    moonR: 50,
    skyline: '#0e1f26',
    windowLit: 'rgba(120,245,165,0.52)',
    hill: '#0b181e',
    tree: '#081216',
    ground: ['#171e23', '#212a30', '#2a3338', '#191f23'],
    track: 'rgba(95,115,125,0.1)',
    grassA: '#3e6350',
    grassB: '#2d4d3e',
    stoneA: '#556069',
    stoneB: '#3f4850',
    marker: '#465058',
    markerAlt: '#665b33',
    haze: 'rgba(65,180,125,0.2)',
    yard: '#1f2429',
    yardShade: 'rgba(160,210,200,0.04)',
  },
  // Era 5 (Lv 41-50): Grand Citadel — Blood Moon Apocalypse
  {
    sky: ['#0d0308', '#260814', '#581122', '#a11f2e'],
    cloud: 'rgba(34,10,20,0.68)',
    moonGlow: 'rgba(245,70,80,0.42)',
    moonBody: '#e85860',
    moonCrater: 'rgba(128,24,36,0.55)',
    moonR: 62,
    skyline: '#220b16',
    windowLit: 'rgba(255,110,75,0.65)',
    hill: '#190810',
    tree: '#12050b',
    ground: ['#181216', '#251b1f', '#2f2023', '#1a1214'],
    track: 'rgba(140,65,75,0.09)',
    grassA: '#54353a',
    grassB: '#3d252a',
    stoneA: '#4e464d',
    stoneB: '#3a3339',
    marker: '#2e2730',
    markerAlt: '#4a202b',
    haze: 'rgba(210,45,60,0.26)',
    yard: '#1e1b21',
    yardShade: 'rgba(255,210,150,0.045)',
  },
];

function pine(c: Ctx, x: number, y: number, h: number) {
  poly(c, [x, y - h, x - h * 0.28, y, x + h * 0.28, y]);
  poly(c, [x, y - h * 1.18, x - h * 0.2, y - h * 0.45, x + h * 0.2, y - h * 0.45]);
}

function tree(c: Ctx, x: number, y: number, len: number, ang: number, depth: number, r: () => number) {
  const x1 = x + Math.cos(ang) * len;
  const y1 = y + Math.sin(ang) * len;
  c.lineWidth = Math.max(1, depth * 1.6);
  line(c, x, y, x1, y1);
  if (depth <= 1) return;
  const n = 2 + (r() < 0.4 ? 1 : 0);
  for (let i = 0; i < n; i++) tree(c, x1, y1, len * (0.55 + r() * 0.2), ang + (r() - 0.5) * 1.5, depth - 1, r);
}

function paintBackground(c: Ctx, tier: number, padX = M) {
  const sc = SCENES[clamp(tier, 0, SCENES.length - 1)];
  const r = srand(1337 + tier * 101);
  // --- sky
  let g = c.createLinearGradient(0, -M, 0, HORIZON + 10);
  g.addColorStop(0, sc.sky[0]);
  g.addColorStop(0.5, sc.sky[1]);
  g.addColorStop(0.82, sc.sky[2]);
  g.addColorStop(1, sc.sky[3]);
  c.fillStyle = g;
  c.fillRect(-padX, -M, W + 2 * padX, HORIZON + 10 + M);
  c.fillStyle = tier === 4 ? '#ffd6d6' : '#ffffff';
  for (let i = 0; i < 120; i++) {
    c.globalAlpha = (tier === 2 ? 0.1 : 0.2) + r() * 0.65;
    const s = r() < 0.12 ? 2 : 1.2;
    c.fillRect(r() * W, r() * 235, s, s);
  }
  if (padX > M) {
    const sr = srand(9001 + tier * 37);
    const extra = Math.ceil((padX - M) / 10);
    for (let i = 0; i < extra; i++) {
      c.globalAlpha = (tier === 2 ? 0.1 : 0.2) + sr() * 0.65;
      const s = sr() < 0.12 ? 2 : 1.2;
      const side = i % 2 === 0 ? -padX + sr() * (padX - M) : W + M + sr() * (padX - M);
      c.fillRect(side, sr() * 235, s, s);
    }
  }
  c.globalAlpha = 1;
  // --- moon
  const mx = 1012;
  const my = tier === 4 ? 112 : 106;
  const mr = sc.moonR;
  g = c.createRadialGradient(mx, my, mr * 0.55, mx, my, 240);
  g.addColorStop(0, sc.moonGlow);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(mx - 240, my - 240, 480, 480);
  c.fillStyle = sc.moonBody;
  circle(c, mx, my, mr);
  c.fillStyle = sc.moonCrater;
  circle(c, mx - mr * 0.35, my - mr * 0.22, mr * 0.19);
  circle(c, mx + mr * 0.29, my + mr * 0.32, mr * 0.14);
  circle(c, mx + mr * 0.4, my - mr * 0.4, mr * 0.1);
  circle(c, mx - mr * 0.14, my + mr * 0.45, mr * 0.08);
  // --- clouds / ash haze
  c.fillStyle = sc.cloud;
  for (let i = 0; i < 7; i++) {
    const cx = r() * W;
    const cy = 36 + r() * 175;
    for (let j = 0; j < 5; j++) ellipse(c, cx + j * 40 - 80 + r() * 20, cy + r() * 10, 52 + r() * 40, 9 + r() * 8);
  }
  // --- era skyline silhouettes
  let x = 230;
  while (x < W + padX) {
    if (tier === 0) {
      // distant ridge pines + occasional timber outpost cabin
      const ph = 30 + r() * 44;
      c.fillStyle = sc.skyline;
      pine(c, x + 12, HORIZON + 4, ph);
      if (r() < 0.18) {
        c.fillRect(x + 26, HORIZON - 24, 34, 28);
        poly(c, [x + 22, HORIZON - 24, x + 43, HORIZON - 40, x + 64, HORIZON - 24]);
        c.fillStyle = sc.windowLit;
        c.fillRect(x + 36, HORIZON - 16, 6, 7);
      }
      x += 22 + r() * 24;
    } else if (tier === 2) {
      // industrial foundry: smokestacks + sawtooth factory roofs
      const bw = 42 + r() * 68;
      const bh = 28 + r() * 66;
      c.fillStyle = sc.skyline;
      c.fillRect(x, HORIZON - bh, bw, bh + 12);
      if (r() < 0.65) poly(c, [x, HORIZON - bh, x + bw * 0.35, HORIZON - bh - 16, x + bw * 0.35, HORIZON - bh, x + bw * 0.7, HORIZON - bh - 16, x + bw, HORIZON - bh]);
      if (r() < 0.6) c.fillRect(x + bw * 0.72, HORIZON - bh - 34 - r() * 24, 8, 40 + r() * 24);
      c.fillStyle = sc.windowLit;
      const wn = 1 + Math.floor(r() * 3);
      for (let i = 0; i < wn; i++) c.fillRect(x + 6 + i * 12, HORIZON - bh + 10, 6, 5);
      x += bw + 14 + r() * 30;
    } else if (tier === 3) {
      // toxic wasteland: radar domes, radio pylons & shattered concrete overpasses
      const bw = 34 + r() * 60;
      const bh = 24 + r() * 58;
      c.fillStyle = sc.skyline;
      if (r() < 0.4) {
        c.fillRect(x, HORIZON - bh, bw, bh + 12);
        c.beginPath();
        c.arc(x + bw / 2, HORIZON - bh, bw * 0.36, Math.PI, 0);
        c.fill();
      } else {
        c.fillRect(x, HORIZON - bh, bw, bh + 12);
        c.fillRect(x + bw * 0.45, HORIZON - bh - 32, 3, 34);
        c.fillRect(x + bw * 0.3, HORIZON - bh - 22, bw * 0.34, 2);
      }
      c.fillStyle = sc.windowLit;
      if (r() < 0.65) circle(c, x + bw * 0.46, HORIZON - bh - 33, 2);
      x += bw + 20 + r() * 38;
    } else if (tier === 4) {
      // blood-moon gothic cathedral spires & shattered monoliths
      const bw = 28 + r() * 54;
      const bh = 36 + r() * 88;
      c.fillStyle = sc.skyline;
      c.fillRect(x, HORIZON - bh, bw, bh + 12);
      poly(c, [x + 2, HORIZON - bh, x + bw * 0.5, HORIZON - bh - 26 - r() * 22, x + bw - 2, HORIZON - bh]);
      c.fillStyle = sc.windowLit;
      if (r() < 0.7) {
        rr(c, x + bw * 0.5 - 3, HORIZON - bh + 12, 6, 14, 3);
      }
      x += bw + 14 + r() * 30;
    } else {
      const bw = 26 + r() * 60;
      const bh = 18 + r() * 88;
      c.fillStyle = sc.skyline;
      c.fillRect(x, HORIZON - bh, bw, bh + 12);
      if (r() < 0.55) poly(c, [x, HORIZON - bh, x + bw * 0.3, HORIZON - bh - 8 - r() * 12, x + bw * 0.55, HORIZON - bh]);
      c.fillStyle = sc.windowLit;
      const wn = Math.floor(r() * 3);
      for (let i = 0; i < wn; i++) c.fillRect(x + 4 + r() * (bw - 10), HORIZON - bh + 6 + r() * (bh - 12), 3, 4);
      x += bw + r() * 34;
    }
  }
  // --- hills + trees
  c.fillStyle = sc.hill;
  c.beginPath();
  c.moveTo(-padX, HORIZON + 14);
  for (x = -padX; x <= W + padX; x += 30) c.lineTo(x, HORIZON - 5 - Math.sin(x * 0.011) * 9 - Math.sin(x * 0.031 + 2) * 6);
  c.lineTo(W + padX, HORIZON + 14);
  c.fill();
  c.strokeStyle = sc.tree;
  c.lineCap = 'round';
  const treeCount = tier === 0 ? 15 : tier >= 2 && tier <= 3 ? 6 : 11;
  for (let i = 0; i < treeCount; i++) tree(c, 300 + r() * 960, HORIZON + 4 + r() * 10, 26 + r() * 22, -Math.PI / 2 + (r() - 0.5) * 0.3, 4, r);

  // --- ground
  g = c.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, sc.ground[0]);
  g.addColorStop(0.14, sc.ground[1]);
  g.addColorStop(0.6, sc.ground[2]);
  g.addColorStop(1, sc.ground[3]);
  c.fillStyle = g;
  c.fillRect(-padX, HORIZON + 4, W + 2 * padX, H - HORIZON + M);
  for (let i = 0; i < 30; i++) {
    c.fillStyle = r() < 0.6 ? 'rgba(0,0,0,0.12)' : 'rgba(150,125,85,0.065)';
    ellipse(c, r() * W, HORIZON + 30 + r() * 400, 40 + r() * 110, 7 + r() * 18);
  }
  // era-specific lane track / road
  c.fillStyle = sc.track;
  c.beginPath();
  c.moveTo(WALL_X, 452);
  for (let tx = WALL_X; tx <= W + padX; tx += 40) c.lineTo(tx, 452 + Math.sin(tx * 0.013) * 14 - (tx - WALL_X) * 0.012);
  for (let tx = W + padX; tx >= WALL_X; tx -= 40) c.lineTo(tx, 540 + Math.sin(tx * 0.017 + 1) * 16 + (tx - WALL_X) * 0.012);
  c.closePath();
  c.fill();
  if (tier === 3) {
    // weathered road hazard dashes + toxic pools
    c.fillStyle = 'rgba(210,180,65,0.22)';
    for (let tx = WALL_X + 60; tx < W + padX; tx += 90) c.fillRect(tx, 492, 42, 4);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = 'rgba(85,220,130,0.14)';
      ellipse(c, 420 + r() * 820, 360 + r() * 260, 18 + r() * 26, 7 + r() * 9);
    }
  } else if (tier === 4) {
    // faint glowing volcanic magma cracks in basalt floor
    c.strokeStyle = 'rgba(235,65,45,0.24)';
    c.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      let fx = 340 + r() * 900;
      let fy = 350 + r() * 290;
      c.beginPath();
      c.moveTo(fx, fy);
      for (let j = 0; j < 4; j++) {
        fx += 24 + r() * 34;
        fy += (r() - 0.5) * 26;
        c.lineTo(fx, fy);
      }
      c.stroke();
    }
  }
  for (let i = 0; i < 170; i++) {
    const tx = 262 + r() * (W - 250);
    const ty = HORIZON + 26 + r() * 400;
    const s = 0.7 + ((ty - HORIZON) / 420) * 0.7;
    c.strokeStyle = r() < 0.5 ? sc.grassA : sc.grassB;
    c.lineWidth = 1.4;
    line(c, tx, ty, tx - 3 * s, ty - 6 * s);
    line(c, tx, ty, tx + 0.5 * s, ty - 8 * s);
    line(c, tx, ty, tx + 4 * s, ty - 5 * s);
  }
  for (let i = 0; i < 60; i++) {
    c.fillStyle = r() < 0.5 ? sc.stoneA : sc.stoneB;
    ellipse(c, 262 + r() * (W - 250), HORIZON + 30 + r() * 400, 2 + r() * 4, 1.4 + r() * 2);
  }
  // back-edge scenario props along HORIZON + 18..38
  for (let i = 0; i < 16; i++) {
    const tx = 300 + r() * 960;
    const ty = 318 + r() * 20;
    c.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(c, tx + 2, ty, 9, 2.5);
    c.fillStyle = r() < 0.5 ? sc.marker : sc.markerAlt;
    if (tier === 2 || tier === 3) {
      // industrial barrels & concrete barriers
      rr(c, tx - 7, ty - 12, 14, 12, 2);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fillRect(tx - 6, ty - 10, 12, 2);
    } else if (tier === 4) {
      // jagged dark obelisk markers
      poly(c, [tx - 5, ty, tx - 2, ty - 22, tx + 2, ty - 22, tx + 5, ty]);
    } else if (tier === 0 || r() < 0.5) {
      c.fillRect(tx - 1.5, ty - 18, 3, 18);
      c.fillRect(tx - 6, ty - 13, 12, 3);
    } else {
      rr(c, tx - 6, ty - 14, 12, 14, 5);
    }
  }
  // horizon haze
  g = c.createLinearGradient(0, HORIZON - 30, 0, HORIZON + 100);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.35, sc.haze);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(-padX, HORIZON - 30, W + 2 * padX, 130);

  paintCastle(c, tier, r, padX, sc);

  // foreground falloff
  g = c.createLinearGradient(0, 640, 0, H + M);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.6)');
  c.fillStyle = g;
  c.fillRect(-padX, 640, W + 2 * padX, H - 640 + M);
}

function bricks(c: Ctx, x: number, y: number, w: number, h: number, bh: number, bw: number, r: () => number = srand(5)) {
  // individually tinted blocks with bevel + mortar lines
  let row = 0;
  for (let yy = y; yy < y + h; yy += bh, row++) {
    for (let xx = x - (row % 2 ? bw / 2 : 0); xx < x + w; xx += bw) {
      const x0 = Math.max(x, xx);
      const x1 = Math.min(x + w, xx + bw);
      const t = r();
      c.fillStyle = t < 0.5 ? `rgba(0,0,0,${0.04 + t * 0.16})` : `rgba(255,240,220,${(t - 0.5) * 0.12})`;
      c.fillRect(x0, yy, x1 - x0, Math.min(bh, y + h - yy));
      c.fillStyle = 'rgba(255,255,255,0.07)';
      c.fillRect(x0 + 1, yy + 1, x1 - x0 - 2, 1);
      if (r() < 0.12) {
        c.fillStyle = 'rgba(70,95,50,0.35)';
        c.fillRect(x0 + r() * (x1 - x0 - 4), yy + bh - 3, 4 + r() * 5, 2.4);
      }
    }
  }
  c.strokeStyle = 'rgba(15,12,10,0.4)';
  c.lineWidth = 1;
  row = 0;
  for (let yy = y + bh; yy < y + h; yy += bh, row++) {
    line(c, x, yy, x + w, yy);
    for (let xx = x + (row % 2 ? bw / 2 : bw); xx < x + w; xx += bw) line(c, xx, yy - bh, xx, yy);
  }
}

function paintCastle(c: Ctx, tier: number, r: () => number, padX = M, sc: ScenePalette = SCENES[1]) {
  // courtyard
  c.fillStyle = sc.yard;
  c.fillRect(-padX, HORIZON + 6, 214 + padX, H - HORIZON + M);
  c.fillStyle = sc.yardShade;
  for (let i = 0; i < 80; i++) ellipse(c, r() * 200, HORIZON + 24 + r() * 400, 6 + r() * 7, 2.5 + r() * 2.5);
  // supply crates + tent in the yard
  c.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(c, 70, 610, 62, 12);
  c.fillStyle = tier >= 3 ? '#464d56' : '#5c6b45';
  poly(c, [14, 606, 66, 528, 126, 606]);
  c.fillStyle = tier >= 3 ? '#343a42' : '#48553a';
  poly(c, [66, 528, 126, 606, 88, 606]);
  c.fillStyle = '#1c1a17';
  poly(c, [52, 606, 66, 566, 78, 606]);
  for (const [bx, by, bs] of [[136, 650, 30], [160, 668, 24], [112, 676, 22]] as const) {
    c.fillStyle = tier >= 2 ? '#505660' : '#6e5231';
    c.fillRect(bx, by - bs, bs, bs);
    c.strokeStyle = tier >= 2 ? '#2c3038' : '#3f2e1a';
    c.lineWidth = 2;
    c.strokeRect(bx + 1, by - bs + 1, bs - 2, bs - 2);
    line(c, bx + 1, by - bs + 1, bx + bs - 1, by - 1);
  }

  // --- keep & watchtower (rebuilt for each 10-level era)
  if (tier === 0) {
    // Timber outpost: log cabin keep + braced timber watchtower
    c.fillStyle = 'rgba(0,0,0,0.35)';
    ellipse(c, 70, 452, 90, 14);
    for (let y = 262; y < 448; y += 10) {
      c.fillStyle = y % 20 === 0 ? '#78502e' : '#654123';
      c.fillRect(8, y, 102, 9);
      c.fillStyle = 'rgba(255,215,160,0.08)';
      c.fillRect(8, y, 102, 1.5);
    }
    c.fillStyle = '#5a3a1e';
    poly(c, [-6, 266, 59, 198, 124, 266]);
    c.fillStyle = '#402814';
    poly(c, [59, 198, 124, 266, 94, 266]);
    for (const wx of [30, 74]) {
      c.fillStyle = '#2a1c12';
      rr(c, wx - 2, 298, 20, 26, 4);
      c.fillStyle = '#ffcc66';
      rr(c, wx, 300, 16, 22, 3);
    }
    c.fillStyle = '#432b16';
    rr(c, 42, 390, 34, 60, 6);
    // wooden watchtower
    c.fillStyle = '#5c3c20';
    c.fillRect(110, 250, 10, 228);
    c.fillRect(164, 250, 10, 228);
    c.fillStyle = '#482e17';
    c.fillRect(120, 252, 44, 224);
    c.strokeStyle = '#704b2a';
    c.lineWidth = 4;
    line(c, 115, 270, 169, 345);
    line(c, 169, 270, 115, 345);
    line(c, 115, 360, 169, 440);
    line(c, 169, 360, 115, 440);
    c.fillStyle = '#8b5e34';
    c.fillRect(97, 238, 88, 14);
    c.fillStyle = '#4a3019';
    c.fillRect(97, 251, 88, 4);
    c.fillRect(102, 228, 7, 10);
    c.fillRect(172, 228, 7, 10);
  } else if (tier === 3) {
    // Steel Bunker: reinforced concrete command block covering watchtower footprint (x = 2..184)
    c.fillStyle = 'rgba(0,0,0,0.4)';
    ellipse(c, 90, 456, 108, 16);
    c.fillStyle = vgrad(c, 250, 456, [[0, '#868c92'], [0.5, '#666c72'], [1, '#44484d']]);
    c.fillRect(10, 250, 166, 206);
    c.fillStyle = 'rgba(0,0,0,0.14)';
    for (let i = 0; i < 160; i++) ellipse(c, 12 + r() * 162, 252 + r() * 200, 1 + r() * 2, 1 + r() * 1.4);
    c.strokeStyle = 'rgba(20,22,26,0.5)';
    c.lineWidth = 1;
    for (let y = 250; y < 456; y += 46) line(c, 10, y, 176, y);
    c.fillStyle = vgrad(c, 232, 252, [[0, '#5d6268'], [1, '#33373c']]);
    c.fillRect(2, 232, 182, 20);
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.fillRect(2, 232, 182, 3);
    c.fillStyle = '#2a2e33';
    c.fillRect(2, 250, 182, 4);
    for (const [sx, sy] of [[30, 300], [116, 300], [30, 380], [116, 380]] as const) {
      c.fillStyle = '#14171c';
      c.fillRect(sx, sy, 28, 9);
      c.fillStyle = '#a9b4c0';
      c.fillRect(sx + 1, sy + 1, 26, 2.4);
      c.fillStyle = '#8f959c';
      c.fillRect(sx + 1, sy + 6, 26, 1.4);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = i % 2 ? '#7c8288' : '#6f757b';
        ellipse(c, sx + 3 + i * 5.5, sy - 3.5, 4.2, 3);
      }
    }
    c.fillStyle = '#22262c';
    c.fillRect(62, 392, 50, 64);
    c.strokeStyle = '#4e545c';
    c.lineWidth = 1.4;
    c.strokeRect(62, 392, 50, 64);
    c.fillStyle = '#c9a34a';
    circle(c, 98, 424, 3);
    c.strokeStyle = '#3a3f46';
    c.lineWidth = 3;
    line(c, 74, 232, 74, 130);
    c.strokeStyle = '#c9a34a';
    c.lineWidth = 1.4;
    line(c, 66, 152, 82, 152);
    line(c, 68, 168, 80, 168);
  } else {
    // Stone (tier 1), Iron (tier 2), or Grand Imperial Citadel (tier 4)
    const isIron = tier === 2;
    const isCitadel = tier === 4;
    c.fillStyle = 'rgba(0,0,0,0.38)';
    ellipse(c, 70, 452, 92, 14);
    c.fillStyle = isIron
      ? vgrad(c, 258, 450, [[0, '#4d5669'], [0.6, '#394152'], [1, '#262b38']])
      : isCitadel
        ? vgrad(c, 258, 450, [[0, '#3e4452'], [0.6, '#2e3340'], [1, '#1d2029']])
        : vgrad(c, 258, 450, [[0, '#54596a'], [0.6, '#43475a'], [1, '#2f323f']]);
    c.fillRect(6, 258, 106, 192);
    bricks(c, 6, 258, 106, 192, 14, 26, r);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.fillRect(6, 258, 14, 192);
    c.fillStyle = isIron
      ? vgrad(c, 194, 264, [[0, '#626d82'], [1, '#313847']])
      : isCitadel
        ? vgrad(c, 176, 264, [[0, '#7c2432'], [1, '#44121c']])
        : vgrad(c, 194, 264, [[0, '#9c3f3a'], [1, '#63211f']]);
    const peakY = isCitadel ? 176 : 194;
    poly(c, [-8, 264, 58, peakY, 124, 264]);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    poly(c, [58, peakY, 124, 264, 96, 264]);
    if (isCitadel) {
      c.strokeStyle = '#d4af4a';
      c.lineWidth = 2;
      line(c, 58, peakY - 12, 58, peakY + 4);
    }
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.lineWidth = 1;
    for (let i = 1; i < 6; i++) line(c, 58 - i * 11, peakY + i * ((264 - peakY) / 6), 58 + i * 11, peakY + i * ((264 - peakY) / 6));
    for (const wx of [30, 76]) {
      c.fillStyle = '#241a12';
      rr(c, wx - 2, 296, 20, 30, 9);
      c.fillStyle = isIron ? '#ff9d48' : isCitadel ? '#ff6452' : '#ffcb66';
      rr(c, wx, 298, 16, 26, 8);
      c.strokeStyle = '#3a2718';
      c.lineWidth = 1.5;
      line(c, wx + 8, 298, wx + 8, 324);
      line(c, wx, 311, wx + 16, 311);
    }
    c.fillStyle = isCitadel ? '#2a161a' : '#35241a';
    rr(c, 42, 388, 34, 62, 14);
    c.strokeStyle = '#1f150e';
    c.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) line(c, 42 + i * 8.5, 394, 42 + i * 8.5, 450);
    c.fillStyle = '#c9a34a';
    circle(c, 70, 422, 2);
    c.fillStyle = isIron
      ? vgrad(c, 250, 478, [[0, '#5a657a'], [1, '#303747']])
      : isCitadel
        ? vgrad(c, 250, 478, [[0, '#464d5e'], [1, '#252935']])
        : vgrad(c, 250, 478, [[0, '#666c7a'], [1, '#3c404c']]);
    c.fillRect(106, 250, 70, 228);
    bricks(c, 106, 250, 70, 228, 15, 24, r);
    c.fillStyle = 'rgba(0,0,0,0.24)';
    c.fillRect(160, 250, 16, 228);
    c.fillStyle = '#10111a';
    rr(c, 136, 300, 9, 28, 4);
    rr(c, 136, 384, 9, 28, 4);
    c.fillStyle = isCitadel ? '#d4af4a' : isIron ? '#68748a' : '#7b8191';
    c.fillRect(97, 238, 88, 14);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.fillRect(97, 251, 88, 4);
    c.fillRect(100, 255, 6, 10);
    c.fillRect(176, 255, 6, 10);
  }

  // --- perimeter wall
  const x0 = 204;
  const x1 = WALL_X;
  const top = 326;
  const hh = H - top + M;
  const bot = H + M;
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.fillRect(x1, top + 8, 18, hh);
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.fillRect(x0 - 5, top, 5, hh);
  if (tier === 0) {
    // wooden walkway planks
    for (let y = top; y < bot; y += 9) {
      const t = r();
      c.fillStyle = `rgb(${110 + t * 30},${78 + t * 20},${46 + t * 14})`;
      c.fillRect(x0, y, x1 - x0 - 14, 8);
      c.fillStyle = 'rgba(255,230,190,0.1)';
      c.fillRect(x0, y, x1 - x0 - 14, 1);
      c.fillStyle = 'rgba(30,18,8,0.5)';
      c.fillRect(x0, y + 8, x1 - x0 - 14, 1);
      c.fillStyle = '#2a2420';
      circle(c, x0 + 4, y + 4, 0.8);
      circle(c, x1 - 19, y + 4, 0.8);
    }
    // sharpened log palisade: log tops with growth rings
    for (let y = top - 2; y < bot; y += 12.5) {
      const lx = x1 - 7;
      const ly = y + 6;
      const g = c.createRadialGradient(lx - 1.5, ly - 1.5, 0.5, lx, ly, 7.5);
      g.addColorStop(0, '#c89a62');
      g.addColorStop(0.55, '#9a6c3c');
      g.addColorStop(0.8, '#6a4524');
      g.addColorStop(1, '#3a2614');
      c.fillStyle = g;
      circle(c, lx, ly, 7.4);
      c.strokeStyle = 'rgba(70,40,18,0.55)';
      c.lineWidth = 0.6;
      for (const rad of [2, 3.8, 5.4]) {
        c.beginPath();
        c.arc(lx, ly, rad, 0, Math.PI * 2);
        c.stroke();
      }
      c.strokeStyle = 'rgba(30,18,8,0.6)';
      line(c, lx, ly, lx + 5, ly - 3);
    }
    c.strokeStyle = '#b39b6a';
    c.lineWidth = 1.6;
    for (let y = top + 30; y < bot; y += 75) line(c, x1 - 15, y, x1 + 1, y + 4);
  } else if (tier === 3) {
    // steel bunker: corrugated concrete + steel revetment
    c.fillStyle = vgrad(c, top, bot, [[0, '#7f848a'], [0.5, '#63686e'], [1, '#494d52']]);
    c.fillRect(x0, top, x1 - x0 - 16, hh);
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 200; i++) ellipse(c, x0 + r() * (x1 - x0 - 16), top + r() * hh, 1 + r() * 2.5, 1 + r() * 1.6);
    // corrugated steel plating
    c.fillStyle = vgrad(c, top, bot, [[0, '#9aa3ad'], [0.4, '#666d76'], [1, '#454b53']]);
    c.fillRect(x1 - 16, top, 16, hh);
    for (let y = top; y < bot; y += 12) {
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.fillRect(x1 - 16, y, 16, 2);
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.fillRect(x1 - 16, y + 9, 16, 3);
    }
    // rivets + rust
    for (let y = top + 6; y < bot; y += 22) {
      c.fillStyle = '#c9ced6';
      circle(c, x1 - 11, y, 1);
      circle(c, x1 - 3, y + 8, 1);
      c.fillStyle = 'rgba(150,80,30,0.4)';
      c.fillRect(x1 - 15 + r() * 6, y + 4, 1.6, 8 + r() * 12);
    }
    // fire step + coiled wire
    c.fillStyle = '#4a4f55';
    c.fillRect(x0, top - 6, 24, 8);
    for (let i = 0; i < 5; i++) {
      const wx = x0 + 12 + i * 16;
      const wy = top - 16;
      c.strokeStyle = '#a8adb4';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(wx, wy, 5, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = 0.7;
      c.beginPath();
      c.arc(wx + 2, wy - 1, 4, 0, Math.PI * 2);
      c.stroke();
    }
  } else if (tier === 4) {
    // grand citadel: outer curtain wall, inner wall, crenellated gilded stone
    c.fillStyle = vgrad(c, top, bot, [[0, '#6a7383'], [0.5, '#525a68'], [1, '#3a4150']]);
    c.fillRect(x0, top, x1 - x0 - 34, hh);
    for (let i = 0; i < 160; i++) {
      c.fillStyle = r() < 0.6 ? 'rgba(0,0,0,0.12)' : 'rgba(255,240,210,0.08)';
      ellipse(c, x0 + r() * (x1 - x0 - 34), top + r() * hh, 2 + r() * 4, 1.5 + r() * 2.5);
    }
    // inner wall with tall merlons
    c.fillStyle = vgrad(c, top - 8, bot, [[0, '#8f98a8'], [0.45, '#6d7686'], [1, '#4a515f']]);
    c.fillRect(x1 - 32, top - 8, 16, hh);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.fillRect(x1 - 32, top - 8, 16, 3);
    for (let y = top - 8; y < bot; y += 30) {
      c.fillStyle = 'rgba(255,255,255,0.2)';
      c.fillRect(x1 - 32, y, 16, 2.4);
      c.fillStyle = 'rgba(0,0,0,0.32)';
      c.fillRect(x1 - 32, y + 22, 16, 2.4);
    }
    // outer parapet + gilded trims + banners
    for (let y = top - 6; y < bot; y += 28) {
      c.fillStyle = vgrad(c, y, y + 22, [[0, '#9aa3b3'], [1, '#6b7280']]);
      c.fillRect(x1 - 16, y, 16, 22);
      c.fillStyle = 'rgba(255,255,255,0.26)';
      c.fillRect(x1 - 16, y, 16, 2);
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.fillRect(x1 - 16, y + 19, 16, 3);
      c.fillStyle = '#d4af4a';
      c.fillRect(x1 - 16, y + 9, 16, 1.6);
      if (r() < 0.4) {
        c.fillStyle = 'rgba(90,120,70,0.5)';
        c.fillRect(x1 - 15, y + 16, 5 + r() * 7, 3);
      }
      if (y % 56 === 0) {
        c.fillStyle = '#8e2230';
        poly(c, [x1 - 14, y + 12, x1 - 2, y + 12, x1 - 2, y + 34, x1 - 14, y + 30]);
        c.fillStyle = '#d4af4a';
        circle(c, x1 - 8, y + 22, 2.2);
      }
    }
    // braziers on the walkway
    for (const by of [top + 90, top + 300]) {
      c.fillStyle = '#2c2f36';
      c.fillRect(x0 + 16, by, 3, 16);
      c.fillStyle = '#ffb347';
      poly(c, [x0 + 12, by, x0 + 17 + Math.sin(by) * 1.5, by - 18, x0 + 22, by]);
    }
  } else {
    // flagstone walkway
    const P2 = tier === 1 ? ['#8f95a1', '#7d838f', '#9aa0ab', '#868b96'] : ['#6f7a90', '#5f6a80', '#7b869b', '#68738a'];
    for (let y = top; y < bot; y += 14) {
      let x = x0;
      while (x < x1 - 20) {
        const w = Math.min(10 + r() * 14, x1 - 20 - x);
        c.fillStyle = P2[Math.floor(r() * 4)];
        c.fillRect(x + 0.6, y + 0.6, w - 1.2, 12.8);
        c.fillStyle = 'rgba(255,255,255,0.1)';
        c.fillRect(x + 0.6, y + 0.6, w - 1.2, 1.2);
        c.fillStyle = 'rgba(0,0,0,0.18)';
        c.fillRect(x + 0.6, y + 11.6, w - 1.2, 1.8);
        x += w;
      }
    }
    c.fillStyle = 'rgba(25,22,20,0.5)';
    c.fillRect(x1 - 20, top, 2, hh);
    if (tier === 1) {
      // crenellated stone parapet
      for (let y = top - 2; y < bot; y += 30) {
        c.fillStyle = '#4c515c';
        c.fillRect(x1 - 18, y + 20, 18, 10);
        c.fillStyle = vgrad(c, y, y + 20, [[0, '#a7adb8'], [1, '#6f7581']]);
        c.fillRect(x1 - 18, y, 18, 20);
        c.fillStyle = 'rgba(255,255,255,0.28)';
        c.fillRect(x1 - 18, y, 18, 2);
        c.fillRect(x1 - 18, y, 2, 20);
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.fillRect(x1 - 18, y + 17, 18, 3);
        c.fillRect(x1 - 3, y, 3, 20);
        c.strokeStyle = 'rgba(20,18,16,0.35)';
        c.lineWidth = 0.8;
        line(c, x1 - 18, y + 10, x1, y + 10);
        line(c, x1 - 9 + (r() - 0.5) * 4, y, x1 - 9, y + 10);
        if (r() < 0.35) {
          c.fillStyle = 'rgba(80,110,60,0.45)';
          c.fillRect(x1 - 17, y + 15, 6 + r() * 8, 3);
        }
      }
    } else {
      // riveted iron plating with rust streaks and spikes
      for (let y = top - 2; y < bot; y += 26) {
        c.fillStyle = vgrad(c, y, y + 24, [[0, '#9aa6bc'], [0.45, '#66728a'], [1, '#3e475a']]);
        c.fillRect(x1 - 19, y, 19, 24);
        c.fillStyle = 'rgba(255,255,255,0.3)';
        c.fillRect(x1 - 19, y, 19, 1.4);
        c.fillStyle = 'rgba(0,0,0,0.45)';
        c.fillRect(x1 - 19, y + 23, 19, 1.4);
        for (const [rx, ry] of [[3, 3], [15, 3], [3, 20], [15, 20]] as const) {
          c.fillStyle = '#2a3040';
          circle(c, x1 - 19 + rx, y + ry, 1.1);
          c.fillStyle = 'rgba(200,210,230,0.5)';
          circle(c, x1 - 19.3 + rx, y + ry - 0.3, 0.45);
        }
        c.fillStyle = 'rgba(140,70,30,0.35)';
        c.fillRect(x1 - 15 + r() * 8, y + 4, 1.4, 10 + r() * 10);
        c.fillStyle = vgrad(c, y + 9, y + 15, [[0, '#e1e6ee'], [1, '#7a8292']]);
        poly(c, [x1, y + 9, x1 + 15, y + 12, x1, y + 15]);
      }
      c.fillStyle = '#b8933a';
      c.fillRect(x0, top, 2, hh);
    }
  }
  // corner bastion cap
  c.fillStyle = vgrad(c, top - 16, top + 6, [[0, PAL[tier].light], [1, PAL[tier].dark]]);
  c.fillRect(x0 - 8, top - 16, x1 - x0 + 10, 22);
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fillRect(x0 - 8, top - 16, x1 - x0 + 10, 2);
  bricks(c, x0 - 8, top - 16, x1 - x0 + 10, 22, 11, 16, r);
  // sandbag emplacements (5 spacious turret mounts)
  for (const sy of TURRET_SLOT_YS) {
    c.fillStyle = 'rgba(0,0,0,0.35)';
    ellipse(c, TURRET_X + 3, sy + 6, 33, 25);
    // concrete pad
    c.fillStyle = vgrad(c, sy - 18, sy + 14, [[0, '#7d7f80'], [1, '#4c4e50']]);
    ellipse(c, TURRET_X, sy - 2, 22, 15);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(c, TURRET_X, sy - 2, 15, 9.5);
    // ring of sandbags
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bx = TURRET_X + Math.cos(a) * 25;
      const by = sy - 1 + Math.sin(a) * 18;
      const t = r();
      c.fillStyle = `rgb(${128 + t * 25},${112 + t * 20},${78 + t * 15})`;
      ellipse(c, bx, by, 7, 4.6, a + Math.PI / 2);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      ellipse(c, bx + 1, by + 1.6, 6, 2.4, a + Math.PI / 2);
      c.fillStyle = 'rgba(255,245,215,0.18)';
      ellipse(c, bx - 1, by - 1.4, 4, 1.6, a + Math.PI / 2);
    }
  }
}

// ==================================================================== HERO

function drawHero(c: Ctx, g: Game) {
  const h = g.hero;
  const x = HERO_X;
  const fy = 239;
  const skin = '#d9a77f';
  const id = g.profile.equipped;
  const art = GUN_ART[id];
  c.lineCap = 'round';
  // legs (mostly hidden by battlements) + body armour
  c.fillStyle = '#3a4250';
  c.fillRect(x - 10, fy - 14, 5, 14);
  c.fillRect(x - 3, fy - 14, 5, 14);
  c.fillStyle = vgrad(c, fy - 32, fy - 10, [[0, '#6b7650'], [1, '#434b31']]);
  rr(c, x - 13, fy - 32, 16, 22, 4);
  c.fillStyle = vgrad(c, fy - 30, fy - 14, [[0, '#4d553a'], [1, '#2f3523']]);
  rr(c, x - 12, fy - 30, 14, 15, 3);
  c.fillStyle = '#6e6448';
  c.fillRect(x - 11, fy - 22, 4, 5);
  c.fillRect(x - 6, fy - 22, 4, 5);
  // head, helmet with goggles
  c.fillStyle = skin;
  circle(c, x - 4, fy - 37, 5.8);
  c.fillStyle = 'rgba(0,0,0,0.25)';
  circle(c, x - 6, fy - 36, 4);
  c.fillStyle = vgrad(c, fy - 45, fy - 36, [[0, '#7a8460'], [1, '#4a5236']]);
  c.beginPath();
  c.arc(x - 4, fy - 38, 7, Math.PI * 1.0, Math.PI * 2.0);
  c.fill();
  c.fillRect(x - 11.5, fy - 38.6, 15, 2.2);
  c.fillStyle = '#1d2024';
  c.fillRect(x - 9, fy - 42, 7, 2.4);
  c.fillStyle = 'rgba(140,200,255,0.6)';
  c.fillRect(x - 8.4, fy - 41.6, 2.4, 1.4);
  // two spare guns slung over the shoulders (drawn behind the soldier)
  const spare = g.profile.loadout.filter((w) => w !== id);
  spare.forEach((wid, i) => {
    c.save();
    c.translate(x - 10 + i * 6, fy - 32);
    c.rotate(i === 0 ? -1.35 : -0.85);
    c.scale(0.24, 0.24);
    drawWeapon(c, wid, g.time);
    c.restore();
  });

  // weapon + arms
  c.save();
  c.translate(HERO_X, HERO_Y);
  c.rotate(h.angle);
  c.translate(-h.recoil * 4, 0);
  const s = 0.5;
  const sh: [number, number] = [-7, 2];
  const fr: [number, number] = [-4, 5];
  const rear = [art.rear[0] * s, art.rear[1] * s];
  const front = [art.front[0] * s, art.front[1] * s];
  c.strokeStyle = '#4a5236';
  c.lineWidth = 4;
  line(c, sh[0], sh[1], rear[0], rear[1]);
  c.save();
  c.scale(s, s);
  drawWeapon(c, id, g.time);
  c.restore();
  c.strokeStyle = '#5a6442';
  c.lineWidth = 4;
  line(c, fr[0], fr[1], front[0], front[1]);
  c.fillStyle = '#2a2a24';
  circle(c, rear[0], rear[1], 2);
  circle(c, front[0], front[1], 2);
  if (h.flash > 0) {
    const L = art.muzzle * s + 2;
    c.globalCompositeOperation = 'lighter';
    if (id === 'plasma') {
      c.fillStyle = 'rgba(95,230,255,0.9)';
      poly(c, [L, -5, L + 18, 0, L, 5, L + 5, 0]);
      c.fillStyle = 'rgba(95,230,255,0.3)';
      circle(c, L + 4, 0, 14);
    } else if (id === 'arc_cannon') {
      c.fillStyle = 'rgba(150,175,255,0.95)';
      poly(c, [L, -6, L + 20, 0, L, 6, L + 6, 0]);
      c.fillStyle = 'rgba(110,130,255,0.35)';
      circle(c, L + 5, 0, 16);
    } else if (id === 'railgun') {
      c.fillStyle = 'rgba(255,220,130,0.95)';
      poly(c, [L - 2, -6, L + 34, 0, L - 2, 6, L + 10, 0]);
      c.fillStyle = 'rgba(255,155,45,0.38)';
      circle(c, L + 6, 0, 18);
    } else if (id === 'shredder') {
      const fy = Math.floor(g.time * 30) % 2 === 0 ? -1.8 : 1.4;
      c.fillStyle = 'rgba(255,190,110,0.95)';
      poly(c, [L, fy - 4, L + 16, fy, L, fy + 4, L + 4, fy]);
      c.fillStyle = 'rgba(255,140,60,0.3)';
      circle(c, L + 3, fy, 12);
    } else {
      c.fillStyle = 'rgba(255,225,150,0.95)';
      poly(c, [L, -5, L + 18, 0, L, 5, L + 5, 0]);
      c.fillStyle = 'rgba(255,190,90,0.3)';
      circle(c, L + 4, 0, 14);
    }
    c.globalCompositeOperation = 'source-over';
  }
  c.restore();
  // stone battlements in front of the hero's legs
  for (let i = 0; i < 4; i++) {
    const bx = 97 + i * 24.6;
    c.fillStyle = vgrad(c, 228, 240, [[0, '#8f95a3'], [1, '#5c6170']]);
    c.fillRect(bx, 228, 14, 12);
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.fillRect(bx, 228, 14, 1.6);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(bx + 11, 229, 3, 11);
  }
}

// ================================================================ RENDERER

export interface DrawOpts {
  cursor: boolean;
  attract?: boolean;
  tier?: number;
}

export const MOBILE_BATTLE_ZOOM = 1.25;

/** Computes uniform world-to-pixel camera transform centered on the active bastion & lane. */
export function calcCamera(width: number, height: number, zoom = 1) {
  const k = Math.min(width / W, height / H) * zoom;
  const visW = width / k;
  const visH = height / k;
  const camX = visW >= W ? (W - visW) / 2 : Math.min(48, Math.max(0, (W - visW) * 0.2));
  const camY = visH >= H ? (H - visH) / 2 : clamp(H - visH - 6, 0, Math.max(0, H - visH));
  return { k, ox: -camX * k, oy: -camY * k, visW, visH, camX, camY };
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: Ctx;
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  private decalCanvas: HTMLCanvasElement | null = null;
  private decalCtx: Ctx | null = null;
  private decalGame: Game | null = null;
  private decalSeqSeen = 0;
  private trenchGlowGrad: CanvasGradient | null = null;
  private vigGrad: CanvasGradient | null = null;
  private dangerGrad: CanvasGradient | null = null;
  private sortedZombies: Zombie[] = [];
  private crackCount = -1;
  private crackPaths: number[][] = [];
  private zoom = 1;
  private calm = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(cssW: number, cssH: number, zoom = 1, maxDpr = 2) {
    this.zoom = zoom;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(2, Math.round(cssW * dpr));
    const h = Math.max(2, Math.round(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private paintStaticTraps(c: Ctx, wireLv: number, trenchLv: number) {
    const y0 = TRAP_Y0;
    const y1 = TRAP_Y1;
    if (trenchLv > 0) {
      // Scorched earth rim + reinforced steel trench walls + charred iron grates
      c.fillStyle = '#181412';
      rr(c, TRENCH_X0 - 2, y0 - 2, TRENCH_X1 - TRENCH_X0 + 4, y1 - y0 + 4, 10);
      c.fillStyle = '#4c525c';
      rr(c, TRENCH_X0 + 1, y0 + 1, TRENCH_X1 - TRENCH_X0 - 2, y1 - y0 - 2, 8);
      c.fillStyle = '#120d0a';
      rr(c, TRENCH_X0 + 5, y0 + 5, TRENCH_X1 - TRENCH_X0 - 10, y1 - y0 - 10, 6);
      c.strokeStyle = '#36322f';
      c.lineWidth = 1.5;
      for (let gx = TRENCH_X0 + 10; gx <= TRENCH_X1 - 10; gx += 6) line(c, gx, y0 + 6, gx, y1 - 6);
      for (let gy = y0 + 14; gy <= y1 - 10; gy += 16) line(c, TRENCH_X0 + 6, gy, TRENCH_X1 - 6, gy);
    }
    if (wireLv > 0) {
      const rows = Math.min(4, 2 + Math.floor(wireLv / 2));
      for (let i = 0; i < rows; i++) {
        const wx = WIRE_X0 + 8 + (i * (WIRE_X1 - WIRE_X0 - 16)) / Math.max(1, rows - 1);
        c.fillStyle = '#23201c';
        rr(c, wx - 7, y0 - 2, 14, y1 - y0 + 4, 6);
        c.fillStyle = '#38322a';
        rr(c, wx - 5, y0, 10, y1 - y0, 5);
        for (let py = y0 + 12; py < y1 - 8; py += 52) {
          c.strokeStyle = '#1b1714';
          c.lineWidth = 3.0;
          line(c, wx - 5, py + 3, wx + 5, py - 11);
          line(c, wx + 5, py + 3, wx - 5, py - 11);
          c.strokeStyle = '#5c4b3f';
          c.lineWidth = 1.6;
          line(c, wx - 5, py + 3, wx + 5, py - 11);
          line(c, wx + 5, py + 3, wx - 5, py - 11);
        }
        for (let cy = y0 + 6; cy <= y1 - 6; cy += 7.5) {
          c.strokeStyle = 'rgba(18,20,24,0.85)';
          c.lineWidth = 1.8;
          c.beginPath();
          c.ellipse(wx, cy - 3, 6.2, 4.6, 0.2, 0, TAU);
          c.stroke();
          c.strokeStyle = '#8b939e';
          c.lineWidth = 0.9;
          c.beginPath();
          c.ellipse(wx, cy - 3, 6.2, 4.6, 0.2, 0, TAU);
          c.stroke();
        }
      }
    }
  }

  private ensureBg(k: number, tier: number, padX: number, wireLv: number, trenchLv: number) {
    const key = `${this.canvas.width}:${this.canvas.height}:${this.zoom}:${tier}:${wireLv}:${trenchLv}`;
    if (key === this.bgKey && this.bg) return;
    this.bgKey = key;
    const b = this.bg ?? document.createElement('canvas');
    b.width = Math.ceil((W + 2 * padX) * k);
    b.height = Math.ceil((H + 2 * M) * k);
    const c = b.getContext('2d')!;
    c.setTransform(k, 0, 0, k, padX * k, M * k);
    paintBackground(c, tier, padX);
    this.paintStaticTraps(c, wireLv, trenchLv);
    this.bg = b;
  }

  draw(g: Game, o: DrawOpts) {
    const c = this.ctx;
    const { k, ox, oy, visW, visH, camX, camY } = calcCamera(this.canvas.width, this.canvas.height, this.zoom);
    const padX = Math.max(M, Math.ceil(Math.max(0, -camX, camX + visW - W)) + M);
    const padY = Math.max(M, Math.ceil(Math.max(0, -camY, camY + visH - H)) + M);
    const tier = o.tier ?? g.tier;
    this.ensureBg(k, tier, padX, g.profile.defenses.wire, g.profile.defenses.trench);
    const t = g.time;
    const sh = this.calm ? 0 : Math.min(g.shake, 12);
    const sx = sh ? (Math.random() - 0.5) * sh * 1.3 : 0;
    const sy = sh ? (Math.random() - 0.5) * sh * 1.3 : 0;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#05060b';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.bg!, Math.round(ox + (sx - padX) * k), Math.round(oy + (sy - M) * k));
    c.setTransform(k, 0, 0, k, ox + sx * k, oy + sy * k);

    this.drawDecals(c, g);
    g.infernoFx.drawScorchMarks(c);
    this.drawTraps(c, g, t);
    this.drawCastleFx(c, g, t, tier);
    for (const tu of g.turrets) drawTurret(c, tu.id, tu.x, tu.y - 4, tu.level, tu.angle, tu.flash, t);
    drawHero(c, g);
    this.drawActors(c, g, t);
    this.drawBeams(c, g, t);
    this.drawProjectiles(c, g);
    this.drawFx(c, g);
    if (g.plane >= 0) this.drawPlane(c, g.plane, Math.max(74, camY + 34));

    // --- screen-space overlays (no shake)
    c.setTransform(k, 0, 0, k, ox, oy);
    c.globalAlpha = 1;
    if (!this.vigGrad) {
      const vg = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, Math.max(W, H) * 0.95);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.5)');
      this.vigGrad = vg;
    }
    c.fillStyle = this.vigGrad;
    c.fillRect(-padX, -padY, W + 2 * padX, H + 2 * padY);
    if (g.freezeFx > 0) {
      c.fillStyle = `rgba(165,225,255,${(g.freezeFx / 0.6) * 0.35})`;
      c.fillRect(-padX, -padY, W + 2 * padX, H + 2 * padY);
    }
    const hpPct = g.baseHp / g.baseMax;
    if (!o.attract && hpPct < 0.35 && g.state !== 'won') {
      const a = clamp((0.35 - Math.max(0, hpPct)) * 1.3 * (0.7 + Math.sin(t * 6) * 0.3), 0, 0.55);
      if (!this.dangerGrad) {
        const rg = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, Math.max(W, H) * 0.9);
        rg.addColorStop(0, 'rgba(255,0,0,0)');
        rg.addColorStop(1, 'rgba(255,20,20,1)');
        this.dangerGrad = rg;
      }
      c.globalAlpha = a;
      c.fillStyle = this.dangerGrad;
      c.fillRect(-padX, -padY, W + 2 * padX, H + 2 * padY);
      c.globalAlpha = 1;
    }
    if (!o.attract) this.drawBanner(c, g, camY, visH);
    if (o.cursor && !o.attract) this.drawCursor(c, g);
  }

  private drawDecals(c: Ctx, g: Game) {
    if (!this.decalCanvas) {
      const dc = document.createElement('canvas');
      dc.width = W;
      dc.height = H;
      this.decalCanvas = dc;
      this.decalCtx = dc.getContext('2d')!;
    }
    const dc = this.decalCtx!;
    if (this.decalGame !== g || g.decalSeq < this.decalSeqSeen) {
      this.decalGame = g;
      this.decalSeqSeen = 0;
      dc.clearRect(0, 0, W, H);
    }
    const fresh = g.decalSeq - this.decalSeqSeen;
    if (fresh > 0) {
      const start = Math.max(0, g.decals.length - fresh);
      dc.globalAlpha = 0.55;
      for (let i = start; i < g.decals.length; i++) {
        const d = g.decals[i];
        dc.fillStyle = d.color;
        dc.beginPath();
        dc.ellipse(d.x, d.y, d.r, d.r * 0.42, 0, 0, TAU);
        dc.fill();
        dc.beginPath();
        dc.ellipse(d.x + Math.cos(d.rot) * d.r * 0.8, d.y + Math.sin(d.rot) * d.r * 0.3, d.r * 0.4, d.r * 0.18, 0, 0, TAU);
        dc.fill();
      }
      dc.globalAlpha = 1;
      this.decalSeqSeen = g.decalSeq;
    }
    if (this.decalSeqSeen > 0) c.drawImage(this.decalCanvas, 0, 0, W, H);
  }

  private drawTraps(c: Ctx, g: Game, t: number) {
    const D = g.profile.defenses;
    const y0 = TRAP_Y0;
    const y1 = TRAP_Y1;
    if (D.trench > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      if (!this.trenchGlowGrad) {
        const gl = c.createLinearGradient(TRENCH_X0 - 38, 0, TRENCH_X1 + 38, 0);
        gl.addColorStop(0, 'rgba(255,110,30,0)');
        gl.addColorStop(0.5, 'rgba(255,120,35,1)');
        gl.addColorStop(1, 'rgba(255,110,30,0)');
        this.trenchGlowGrad = gl;
      }
      c.globalAlpha = 0.16 + Math.sin(t * 7) * 0.03;
      c.fillStyle = this.trenchGlowGrad;
      c.fillRect(TRENCH_X0 - 38, y0 - 18, TRENCH_X1 - TRENCH_X0 + 76, y1 - y0 + 28);

      const n = 3 + D.trench;
      const flameSp = glowSprite('rgba(255,245,180,0.9)', 'rgba(255,130,30,0.65)', 'rgba(200,35,0,0)', 48);
      c.globalAlpha = 0.9;
      for (let y = y0 + 16; y < y1 - 4; y += 13) {
        const f = 0.65 + 0.35 * Math.sin(t * 10 + y * 0.65);
        const fh = (n + 10) * f + 6;
        const fx = (TRENCH_X0 + TRENCH_X1) / 2 + Math.sin(t * 8 + y * 0.4) * 3.5;
        c.drawImage(flameSp, fx - fh * 0.6, y - fh * 1.18, fh * 1.2, fh * 1.38);
      }
      c.restore();
    }
    const mineCache = this.getMineSprites();
    for (let i = 0; i < g.mines.length; i++) {
      const m = g.mines[i];
      c.drawImage(mineCache[i & 1], m.x - 12, m.y - 5, 24, 13);
      c.fillStyle = Math.sin(t * 5 + m.x) > 0.25 ? '#ff3b3b' : '#5e1a1a';
      circle(c, m.x + 2.4, m.y - 0.7, 1.0);
    }
  }

  private mineSprites: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
  private getMineSprites(): [HTMLCanvasElement, HTMLCanvasElement] {
    if (this.mineSprites) return this.mineSprites;
    const make = (col: string) => {
      const cv = document.createElement('canvas');
      cv.width = 48;
      cv.height = 26;
      const mc = cv.getContext('2d')!;
      mc.scale(2, 2);
      mc.translate(12, 5);
      mc.fillStyle = '#211d19';
      ellipse(mc, 0, 1.5, 11, 5.2);
      mc.fillStyle = '#342d25';
      ellipse(mc, 0, 0.6, 9, 4.0);
      mc.fillStyle = '#15171b';
      ellipse(mc, 0, 0.9, 6.8, 3.3);
      mc.fillStyle = metal(mc, -3, 3, col);
      ellipse(mc, 0, 0, 6.4, 2.9);
      mc.fillStyle = shade(col, -25);
      ellipse(mc, 0, -0.6, 3.8, 1.6);
      return cv;
    };
    this.mineSprites = [make('#535b3d'), make('#5a626e')];
    return this.mineSprites;
  }

  private drawCastleFx(c: Ctx, g: Game, t: number, tier: number) {
    // era flag or blinking bunker beacon
    if (tier === 3) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      c.fillStyle = pulse > 0.4 ? '#ff3b3b' : '#6e1919';
      circle(c, 74, 128, 3.2);
      if (pulse > 0.4) {
        c.globalCompositeOperation = 'lighter';
        c.drawImage(glowSprite('rgba(255,60,60,0.45)', undefined, 'rgba(255,60,60,0)', 48), 52, 106, 44, 44);
        c.globalCompositeOperation = 'source-over';
      }
    } else {
      c.strokeStyle = tier === 0 ? '#5c3c20' : tier === 4 ? '#c9a34a' : '#2a2d36';
      c.lineWidth = 2.5;
      line(c, 102, 240, 102, 168);
      c.fillStyle = tier === 0 ? '#5a783b' : tier === 2 ? '#c46a28' : tier === 4 ? '#9e192a' : '#b8323a';
      c.beginPath();
      c.moveTo(103, 170);
      for (let i = 0; i <= 6; i++) c.lineTo(103 + i * 6, 170 + Math.sin(t * 4 + i * 0.9) * (i * 0.6));
      for (let i = 6; i >= 0; i--) c.lineTo(103 + i * 6, 190 + Math.sin(t * 4 + i * 0.9 + 0.6) * (i * 0.6));
      c.closePath();
      c.fill();
      c.fillStyle = tier === 4 ? '#ffd257' : '#efe6d0';
      circle(c, 117, 180 + Math.sin(t * 4 + 2) * 1.2, 3.2);
    }
    // torches & glowing lights
    {
      const tx = 190;
      const ty = 318;
      c.fillStyle = '#3a2a1c';
      c.fillRect(tx - 1.5, ty - 4, 3, 14);
      c.fillStyle = tier === 3 ? '#7cf0a8' : '#ffb347';
      poly(c, [tx - 4, ty - 3, tx + Math.sin(t * 11) * 1.5, ty - 14 - Math.sin(t * 13) * 2, tx + 4, ty - 3]);
    }
    c.globalCompositeOperation = 'lighter';
    const fl = 0.85 + Math.sin(t * 12) * 0.08 + Math.sin(t * 7.3) * 0.07;
    const glowRgb = tier === 3 ? '120,230,175' : tier === 4 ? '255,110,75' : '255,180,80';
    const lightSp = glowSprite(`rgba(${glowRgb},1)`, undefined, `rgba(${glowRgb},0)`, 64);
    const lights: readonly [number, number, number, number][] =
      tier === 3
        ? [[44, 305, 55, 0.16], [130, 305, 55, 0.16], [190, 312, 85, 0.24]]
        : [[38, 311, 70, 0.26], [84, 311, 70, 0.26], [190, 312, 95, 0.3], [59, 420, 60, 0.12]];
    for (const [lx, ly, lr, la] of lights) {
      const rr2 = lr * fl;
      c.globalAlpha = la * fl;
      c.drawImage(lightSp, lx - rr2, ly - rr2, rr2 * 2, rr2 * 2);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    // battle damage (crack geometry cached until crack count changes)
    const hp = clamp(g.baseHp / g.baseMax, 0, 1);
    const cracks = Math.floor((1 - hp) * 9);
    if (cracks !== this.crackCount) {
      this.crackCount = cracks;
      this.crackPaths.length = 0;
      const r = srand(99);
      for (let i = 0; i < cracks; i++) {
        let cx = WALL_X - 2 - r() * 10;
        let cy = 340 + r() * 350;
        const pts = [cx, cy];
        for (let j = 0; j < 5; j++) {
          cx -= 4 + r() * 8;
          cy += (r() - 0.5) * 18;
          pts.push(cx, cy);
        }
        this.crackPaths.push(pts);
      }
    }
    if (this.crackPaths.length > 0) {
      c.strokeStyle = 'rgba(10,8,8,0.75)';
      c.lineWidth = 1.6;
      for (const pts of this.crackPaths) {
        c.beginPath();
        c.moveTo(pts[0], pts[1]);
        for (let j = 2; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1]);
        c.stroke();
      }
    }
    if (g.wallFlash > 0) {
      c.fillStyle = `rgba(255,255,255,${(g.wallFlash / 0.12) * 0.35})`;
      c.fillRect(204, 326, WALL_X - 204, H - 326);
    }
  }

  private drawActors(c: Ctx, g: Game, t: number) {
    const maxDrawCorpses = this.zoom > 1 ? 14 : 20;
    const cStart = Math.max(0, g.corpses.length - maxDrawCorpses);
    for (let i = cStart; i < g.corpses.length; i++) {
      const co = g.corpses[i];
      const p = clamp(co.t / 0.24, 0, 1);
      const a = co.t < 0.42 ? 1 : clamp(1 - (co.t - 0.42) / 0.43, 0, 1);
      if (a <= 0.02) continue;
      const z = co.z;
      if (z.hitFlash > 0) z.hitFlash = 0;
      if (z.chargeT > 0) z.chargeT = 0;
      if (z.enraged) z.enraged = false;
      if (z.freezeT > 0) z.freezeT = 0;
      drawZombie(c, z, 0, (p * Math.PI) / 2, a * 0.9, false);
    }
    const list = this.sortedZombies;
    list.length = 0;
    for (let i = 0; i < g.zombies.length; i++) {
      const z = g.zombies[i];
      if (!z.dead) list.push(z);
    }
    list.sort((a, b) => a.y - b.y);
    const crowdLod = list.length > 36 || isLowEndDevice();
    let hasBurn = false;
    for (let i = 0; i < list.length; i++) {
      const z = list[i];
      drawZombie(c, z, t, 0, 1, true, true, crowdLod);
      if (z.burnT > 0) hasBurn = true;
      this.drawStatus(c, z);
    }
    if (hasBurn) {
      // Single batched additive pass for all burning zombie overlays
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < list.length; i++) {
        const z = list[i];
        if (z.burnT > 0) drawBurnOverlay(c, z.x, z.y, z.sc * 1.05, t, !!z.burnElite, z.anim);
      }
      c.globalCompositeOperation = 'source-over';
    }
    c.globalAlpha = 1;
  }

  private drawStatus(c: Ctx, z: Zombie) {
    if (z.hp >= z.maxHp || z.phased) {
      if (z.slowT <= 0 && z.buffT <= 0) return;
    }
    const bw = clamp(z.w * 1.1, 22, 90);
    const by = z.y - z.h - 9;
    if (z.hp < z.maxHp) {
      c.fillStyle = 'rgba(0,0,0,0.65)';
      c.fillRect(z.x - bw / 2 - 1, by - 1, bw + 2, 5);
      const f = clamp(z.hp / z.maxHp, 0, 1);
      c.fillStyle = z.def.boss ? '#e5484d' : f > 0.5 ? '#9be15d' : f > 0.25 ? '#ffc94a' : '#e5484d';
      c.fillRect(z.x - bw / 2, by, bw * f, 3);
    }
    if (z.slowT > 0 && z.freezeT <= 0) {
      c.fillStyle = '#8fdcff';
      c.fillRect(z.x - bw / 2 - 6, by - 1, 4, 4);
    }
    if (z.buffT > 0) {
      c.fillStyle = '#ff5a7a';
      poly(c, [z.x + bw / 2 + 2, by + 3, z.x + bw / 2 + 5, by - 3, z.x + bw / 2 + 8, by + 3]);
    }
  }

  private drawBeams(c: Ctx, g: Game, t: number) {
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    for (const tu of g.turrets) {
      if (tu.id !== 'laser' || !tu.beamOn) continue;
      const ox = tu.x + 2 + Math.cos(tu.angle) * 24;
      const oy = tu.y - 30 + Math.sin(tu.angle) * 24;
      c.strokeStyle = `rgba(255,60,60,${0.3 + Math.sin(t * 40) * 0.08})`;
      c.lineWidth = 7;
      line(c, ox, oy, tu.beamX, tu.beamY);
      c.strokeStyle = 'rgba(255,215,215,0.95)';
      c.lineWidth = 2;
      line(c, ox, oy, tu.beamX, tu.beamY);
      c.fillStyle = 'rgba(255,120,90,0.6)';
      circle(c, tu.beamX, tu.beamY, 7 + Math.sin(t * 30) * 2);
    }
    for (const b of g.bolts) {
      const a = b.life / b.max;
      const glow = b.color === '#a6b8ff' ? `rgba(130,150,255,${0.4 * a})` : `rgba(120,190,255,${0.35 * a})`;
      const core = b.color === '#a6b8ff' ? `rgba(240,245,255,${a})` : `rgba(235,247,255,${a})`;
      for (const [lw, st] of [[6, glow], [2, core]] as const) {
        c.strokeStyle = st;
        c.lineWidth = lw;
        c.beginPath();
        c.moveTo(b.pts[0], b.pts[1]);
        for (let i = 2; i < b.pts.length; i += 2) c.lineTo(b.pts[i], b.pts[i + 1]);
        c.stroke();
      }
    }
    c.globalCompositeOperation = 'source-over';
  }

  private drawProjectiles(c: Ctx, g: Game) {
    c.lineCap = 'round';
    for (const p of g.projectiles) {
      if (p.kind === 'bullet') {
        const len = Math.min(26, p.dist);
        c.strokeStyle = 'rgba(255,214,120,0.35)';
        c.lineWidth = 3.4;
        line(c, p.x - p.dx * len, p.y - p.dy * len, p.x, p.y);
        c.strokeStyle = '#fff3c4';
        c.lineWidth = 1.5;
        line(c, p.x - p.dx * len * 0.6, p.y - p.dy * len * 0.6, p.x, p.y);
      } else if (p.kind === 'plasma') {
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(70,220,255,0.5)';
        c.lineWidth = 8;
        line(c, p.x - p.dx * 20, p.y - p.dy * 20, p.x, p.y);
        c.strokeStyle = '#e6fbff';
        c.lineWidth = 2.5;
        line(c, p.x - p.dx * 12, p.y - p.dy * 12, p.x, p.y);
        c.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'arc') {
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(115,140,255,0.55)';
        c.lineWidth = 8;
        line(c, p.x - p.dx * 26, p.y - p.dy * 26, p.x, p.y);
        c.strokeStyle = '#e8f0ff';
        c.lineWidth = 2.6;
        line(c, p.x - p.dx * 16, p.y - p.dy * 16, p.x, p.y);
        c.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'rail') {
        const len = Math.min(96, Math.max(24, p.dist));
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(255,145,40,0.48)';
        c.lineWidth = 10;
        line(c, p.x - p.dx * len, p.y - p.dy * len, p.x, p.y);
        c.strokeStyle = '#fff3d1';
        c.lineWidth = 3;
        line(c, p.x - p.dx * len * 0.85, p.y - p.dy * len * 0.85, p.x, p.y);
        c.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'grenade') {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(Math.atan2(p.dy, p.dx));
        c.fillStyle = '#384231';
        c.fillRect(-5, -3.5, 8, 7);
        c.fillStyle = '#dfb144';
        poly(c, [3, -3.5, 8, 0, 3, 3.5]);
        c.fillStyle = 'rgba(255,180,80,0.6)';
        circle(c, -6, 0, 2.5);
        c.restore();
      } else if (p.kind === 'missile') {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(Math.atan2(p.dy, p.dx));
        c.fillStyle = '#ffb347';
        poly(c, [-7, -2.2, -16 - Math.random() * 5, 0, -7, 2.2]);
        c.fillStyle = '#d4dbe4';
        c.fillRect(-7, -2.1, 10, 4.2);
        c.fillStyle = '#cf342b';
        poly(c, [3, -2.5, 9, 0, 3, 2.5]);
        c.restore();
      } else {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(Math.atan2(p.dy, p.dx));
        c.fillStyle = '#ffb347';
        poly(c, [-10, -3, -22 - Math.random() * 8, 0, -10, 3]);
        c.fillStyle = '#56633d';
        c.fillRect(-10, -3, 14, 6);
        c.fillStyle = '#9c2b2b';
        poly(c, [4, -3.5, 12, 0, 4, 3.5]);
        c.restore();
      }
    }
    for (const l of g.lobs) {
      if (l.delay > 0 || l.kind === 'fuse') continue;
      const gx = l.sx + (l.tx - l.sx) * l.t;
      c.fillStyle = `rgba(0,0,0,${0.12 + l.t * 0.25})`;
      ellipse(c, l.enemy ? gx : gx, l.enemy ? Math.max(l.y + 20, l.ty + 14) : l.ty, 7, 3);
      switch (l.kind) {
        case 'grenade':
          c.fillStyle = '#3f4d2c';
          circle(c, l.x, l.y, 5);
          c.fillStyle = '#c9ced6';
          c.fillRect(l.x - 1.5, l.y - 8, 3, 4);
          break;
        case 'mortar':
          c.fillStyle = '#2a2d36';
          circle(c, l.x, l.y, 5.5);
          c.fillStyle = '#ffb347';
          circle(c, l.x, l.y, 2);
          break;
        case 'bomb':
          c.save();
          c.translate(l.x, l.y);
          c.rotate(Math.atan2(l.ty - l.sy, l.tx - l.sx));
          c.fillStyle = '#23262f';
          c.beginPath();
          c.ellipse(0, 0, 13, 5, 0, 0, TAU);
          c.fill();
          poly(c, [-10, 0, -17, -6, -14, 0, -17, 6]);
          c.restore();
          break;
        case 'acid':
          c.fillStyle = 'rgba(182,255,74,0.35)';
          circle(c, l.x, l.y, 9);
          c.fillStyle = '#c8ff5a';
          circle(c, l.x, l.y, 5);
          break;
        case 'bolt':
          c.globalCompositeOperation = 'lighter';
          c.fillStyle = 'rgba(181,107,255,0.45)';
          circle(c, l.x, l.y, 12);
          c.globalCompositeOperation = 'source-over';
          c.fillStyle = '#ecd6ff';
          circle(c, l.x, l.y, 4.5);
          break;
        default:
          c.fillStyle = '#6b7078';
          circle(c, l.x, l.y, 13);
          c.fillStyle = '#8e939b';
          circle(c, l.x - 3, l.y - 4, 7);
          break;
      }
    }
  }

  private drawFx(c: Ctx, g: Game) {
    g.infernoFx.drawParticles(c);
    const ps = g.particles;
    let hasGlow = false;
    // Pass 1: normal-blended particles
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.kind === 3) {
        hasGlow = true;
        continue;
      }
      const a = clamp(p.life / p.max, 0, 1);
      if (p.kind === 0) {
        c.globalAlpha = Math.min(1, a * 2);
        c.fillStyle = p.color;
        c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else if (p.kind === 1) {
        c.globalAlpha = a * 0.42;
        c.fillStyle = p.color;
        circle(c, p.x, p.y, p.size * (1 + (1 - a) * 1.8));
      } else {
        c.globalAlpha = a;
        c.strokeStyle = p.color;
        c.lineWidth = p.size;
        line(c, p.x, p.y, p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      }
    }
    // Pass 2: single batched additive pass for all kind === 3 glow particles
    if (hasGlow) {
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        if (p.kind !== 3) continue;
        const a = clamp(p.life / p.max, 0, 1);
        c.globalAlpha = a * 0.8;
        if (p.size > 18) {
          const rad = p.size * 1.25;
          c.drawImage(glowSprite('#fff6d8', p.color, 'rgba(0,0,0,0)', 64), p.x - rad, p.y - rad, rad * 2, rad * 2);
        } else {
          c.fillStyle = p.color;
          circle(c, p.x, p.y, p.size);
        }
      }
      c.globalCompositeOperation = 'source-over';
    }
    c.globalAlpha = 1;
    for (const r of g.rings) {
      const f = 1 - r.life / r.max;
      const rad = r.maxR * (0.25 + 0.75 * Math.sqrt(f));
      c.globalAlpha = (1 - f) * 0.9;
      c.strokeStyle = r.color;
      c.lineWidth = 2 + (1 - f) * 5;
      c.beginPath();
      c.ellipse(r.x, r.y, rad, rad * 0.6, 0, 0, TAU);
      c.stroke();
      if (r.maxR < 300) {
        c.globalAlpha = (1 - f) * 0.16;
        c.fillStyle = r.color;
        c.fill();
      }
    }
    const texts = g.texts;
    if (texts.length > 0) {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      // Batch by font size so c.font is assigned only once per size tier instead of per popup
      const sizes = [12, 14, 18, 26];
      let drawn = 0;
      for (let si = 0; si < sizes.length; si++) {
        const sz = sizes[si];
        let fontSet = false;
        for (let i = 0; i < texts.length; i++) {
          const tx = texts[i];
          if (tx.size !== sz) continue;
          if (!fontSet) {
            c.font = `700 ${sz}px ${UI_FONT}`;
            fontSet = true;
          }
          c.globalAlpha = clamp(tx.life / (tx.max * 0.5), 0, 1);
          c.fillStyle = 'rgba(0,0,0,0.82)';
          c.fillText(tx.text, tx.x + 1, tx.y + 1);
          c.fillStyle = tx.color;
          c.fillText(tx.text, tx.x, tx.y);
          drawn++;
        }
      }
      if (drawn < texts.length) {
        for (let i = 0; i < texts.length; i++) {
          const tx = texts[i];
          if (tx.size === 12 || tx.size === 14 || tx.size === 18 || tx.size === 26) continue;
          c.font = `700 ${tx.size}px ${UI_FONT}`;
          c.globalAlpha = clamp(tx.life / (tx.max * 0.5), 0, 1);
          c.fillStyle = 'rgba(0,0,0,0.82)';
          c.fillText(tx.text, tx.x + 1, tx.y + 1);
          c.fillStyle = tx.color;
          c.fillText(tx.text, tx.x, tx.y);
        }
      }
      c.globalAlpha = 1;
    }
  }

  private drawPlane(c: Ctx, p: number, py = 74) {
    const x = -180 + p * 1300;
    c.fillStyle = 'rgba(0,0,0,0.22)';
    ellipse(c, x - 60, 500, 90, 16);
    c.save();
    c.translate(x, py);
    c.fillStyle = '#12141c';
    poly(c, [70, 0, 30, -7, -50, -6, -64, -22, -72, -22, -66, 0, -72, 5, -50, 6, 30, 7]);
    poly(c, [10, 0, -22, 34, -34, 34, -16, 0]);
    poly(c, [10, 0, -22, -22, -32, -22, -16, 0]);
    c.fillStyle = '#ffb347';
    circle(c, -70, 0, 4);
    c.restore();
  }

  private drawBanner(c: Ctx, g: Game, camY = 0, visH = H) {
    const b = g.banner;
    if (b.t <= 0 || !b.text) return;
    const p = 1 - b.t / b.dur;
    const a = clamp(Math.min(p / 0.1, b.t / 0.45), 0, 1);
    const hh = b.sub ? 104 : 74;
    const y0 = Math.max(96, camY + visH * 0.14);
    c.globalAlpha = a;
    const gr = c.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.25, 'rgba(0,0,0,0.62)');
    gr.addColorStop(0.75, 'rgba(0,0,0,0.62)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr;
    c.fillRect(0, y0, W, hh);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const slide = (1 - Math.min(1, p / 0.12)) * 40;
    c.font = `400 50px ${DISPLAY_FONT}`;
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,0,0,0.85)';
    c.strokeText(b.text, W / 2 + slide, y0 + 38);
    c.fillStyle = b.color;
    c.fillText(b.text, W / 2 + slide, y0 + 38);
    if (b.sub) {
      c.font = `600 19px ${UI_FONT}`;
      c.fillStyle = '#efe6d0';
      c.fillText(b.sub, W / 2 - slide, y0 + 80, W - 160);
    }
    c.globalAlpha = 1;
  }

  private drawCursor(c: Ctx, g: Game) {
    const x = g.input.x;
    const y = g.input.y;
    c.lineCap = 'butt';
    for (const [lw, st] of [[4.5, 'rgba(0,0,0,0.6)'], [2, '#ffffff']] as const) {
      c.strokeStyle = st;
      c.lineWidth = lw;
      c.beginPath();
      c.arc(x, y, 12, 0, TAU);
      c.stroke();
      line(c, x - 20, y, x - 8, y);
      line(c, x + 8, y, x + 20, y);
      line(c, x, y - 20, x, y - 8);
      line(c, x, y + 8, x, y + 20);
    }
    c.fillStyle = '#ff4d4d';
    circle(c, x, y, 2.2);
    const reload = g.equippedReload();
    if (reload >= 0) {
      const f = reload;
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.lineWidth = 6;
      c.beginPath();
      c.arc(x, y, 26, 0, TAU);
      c.stroke();
      c.strokeStyle = '#ffc94a';
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + f * TAU);
      c.stroke();
      c.font = `700 12px ${UI_FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(0,0,0,0.8)';
      c.strokeText('RELOADING', x, y + 42);
      c.fillStyle = '#ffc94a';
      c.fillText('RELOADING', x, y + 42);
    }
  }
}
