// ---------------------------------------------------------------------------
// Realistic weapon art v5 — 12 weapons (8 classic + 4 high-tier endgame guns).
// Each gun is drawn facing +x with the bore on y = 0.
// Drop-in compatible API: GUN_ART, drawWeapon, drawWeaponFit.
// New WeaponIds: 'grenade' | 'shredder' | 'arc_cannon' | 'railgun'
// ---------------------------------------------------------------------------
import type { WeaponId } from './data';
import { circle, line, shade, type Ctx } from './gfx';

export interface GunArt {
  muzzle: number;
  bounds: [number, number, number, number]; // x0, y0, x1, y1
  rear: [number, number]; // trigger hand
  front: [number, number]; // support hand
}

export const GUN_ART: Record<WeaponId, GunArt> = {
  pistol: { muzzle: 40, bounds: [-3, -8, 42, 22], rear: [9, 9], front: [11, 13] },
  smg: { muzzle: 50, bounds: [-24, -10, 52, 22], rear: [6, 9], front: [27, 5] },
  shotgun: { muzzle: 66, bounds: [-40, -6, 68, 13], rear: [-2, 6], front: [35, 5] },
  rifle: { muzzle: 69, bounds: [-38, -10, 70, 23], rear: [3, 9], front: [38, 4] },
  sniper: { muzzle: 87, bounds: [-36, -16, 88, 16], rear: [-1, 9], front: [30, 5] },
  minigun: { muzzle: 71, bounds: [-14, -17, 72, 18], rear: [2, 12], front: [4, -14] },
  rocket: { muzzle: 52, bounds: [-40, -10, 54, 18], rear: [-4, 9], front: [12, 8] },
  plasma: { muzzle: 62, bounds: [-24, -10, 64, 20], rear: [3, 10], front: [30, 7] },
  // ---- 4 High-Tier Endgame Weapons ----
  grenade: { muzzle: 56, bounds: [-38, -16, 58, 18], rear: [-6, 9], front: [30, 10] },
  shredder: { muzzle: 68, bounds: [-36, -14, 70, 21], rear: [-2, 10], front: [29, 10] },
  arc_cannon: { muzzle: 68, bounds: [-34, -12, 72, 17], rear: [-6, 9], front: [24, 7] },
  railgun: { muzzle: 74, bounds: [-38, -12, 76, 17], rear: [-6, 9], front: [28, 7] },
};

const BLACK = '#181b20';
const POLY = '#252930';
const BLUED = '#495260';
const CHROME = '#aeb8c6';
const WOOD = '#8e4d20';
const WOOD_DEEP = '#663414';
const OD = '#4c5a35';
const BRASS = '#dfb144';
const COPPER = '#c9763b';

// ---- core drawing primitives ----------------------------------------------
function path(c: Ctx, p: number[]) {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
}

function rpath(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, Math.max(0, w / 2), Math.max(0, h / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** Anisotropic machined metal / polymer plate shading with bevel edge highlights. */
function finish(c: Ctx, base: string, x: number, y: number, w: number, h: number, shine = 1) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(base, Math.round(52 * Math.min(1.25, shine))));
  g.addColorStop(0.18, shade(base, Math.round(24 * Math.min(1.25, shine))));
  g.addColorStop(0.48, base);
  g.addColorStop(0.82, shade(base, -36));
  g.addColorStop(1, shade(base, -56));
  c.fillStyle = g;
  c.fill();

  c.save();
  c.clip();
  const s = c.createLinearGradient(x, y, x + w, y + h * 0.4);
  s.addColorStop(0, 'rgba(255,255,255,0)');
  s.addColorStop(0.22, `rgba(255,255,255,${0.16 * shine})`);
  s.addColorStop(0.42, 'rgba(0,0,0,0.09)');
  s.addColorStop(0.72, `rgba(255,255,255,${0.10 * shine})`);
  s.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = s;
  c.fillRect(x, y, w, h);

  const e = Math.min(0.85, h / 3.2);
  c.fillStyle = `rgba(255,255,255,${0.36 * shine})`;
  c.fillRect(x, y, w, e);
  c.fillStyle = 'rgba(0,0,0,0.44)';
  c.fillRect(x, y + h - e, w, e);
  c.restore();

  c.lineWidth = 0.55;
  c.strokeStyle = 'rgba(4,5,7,0.95)';
  c.stroke();
}

/** True 3D cylindrical tube shading (barrels, scopes, gas tubes, drums). */
function cyl(c: Ctx, x: number, y: number, w: number, h: number, base: string, r = 0.5, shine = 1.15) {
  rpath(c, x, y, w, h, r);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(base, -18));
  g.addColorStop(0.24, shade(base, Math.round(62 * shine)));
  g.addColorStop(0.42, shade(base, 14));
  g.addColorStop(0.74, shade(base, -48));
  g.addColorStop(0.92, shade(base, -22));
  g.addColorStop(1, shade(base, -58));
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 0.5;
  c.strokeStyle = 'rgba(5,6,8,0.92)';
  c.stroke();
}

function blk(c: Ctx, x: number, y: number, w: number, h: number, base: string, r = 1, shine = 1) {
  rpath(c, x, y, w, h, r);
  finish(c, base, x, y, w, h, shine);
}

function shape(c: Ctx, p: number[], base: string, shine = 1) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < p.length; i += 2) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
    y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
  }
  path(c, p);
  finish(c, base, x0, y0, x1 - x0, y1 - y0, shine);
}

function dark(c: Ctx, x: number, y: number, w: number, h: number, a = 0.78, r = 0.3) {
  c.fillStyle = `rgba(0,0,0,${a})`;
  rpath(c, x, y, w, h, r);
  c.fill();
}

function lite(c: Ctx, x: number, y: number, w: number, h: number, a = 0.3) {
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.fillRect(x, y, w, h);
}

function pin(c: Ctx, x: number, y: number, r = 0.78) {
  c.fillStyle = 'rgba(0,0,0,0.9)';
  circle(c, x, y, r * 1.18);
  c.fillStyle = '#535b68';
  circle(c, x, y, r * 0.82);
  c.fillStyle = 'rgba(255,255,255,0.6)';
  circle(c, x - r * 0.28, y - r * 0.28, r * 0.36);
}

function glass(c: Ctx, x: number, y: number, w: number, h: number, hue = '95,195,255') {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, `rgba(${hue},0.98)`);
  g.addColorStop(0.42, `rgba(${hue},0.65)`);
  g.addColorStop(1, 'rgba(10,22,46,0.98)');
  c.fillStyle = g;
  rpath(c, x, y, w, h, Math.min(w, h) / 2);
  c.fill();
  lite(c, x + w * 0.14, y + h * 0.14, w * 0.36, h * 0.25, 0.82);
}

function grip(c: Ctx, p: number[], base = POLY) {
  shape(c, p, base, 0.45);
  c.save();
  path(c, p);
  c.clip();
  c.strokeStyle = 'rgba(0,0,0,0.48)';
  c.lineWidth = 0.42;
  for (let i = -22; i < 32; i += 1.55) {
    line(c, p[0] + i, p[1], p[0] + i - 12, p[1] + 20);
    line(c, p[0] + i - 12, p[1], p[0] + i, p[1] + 20);
  }
  c.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let i = -22; i < 32; i += 1.55) {
    line(c, p[0] + i + 0.45, p[1], p[0] + i - 11.55, p[1] + 20);
  }
  c.restore();
}

function wood(c: Ctx, p: number[], base = WOOD) {
  shape(c, p, base, 0.72);
  let y0 = 1e9, y1 = -1e9;
  for (let i = 1; i < p.length; i += 2) {
    y0 = Math.min(y0, p[i]);
    y1 = Math.max(y1, p[i]);
  }
  c.save();
  path(c, p);
  c.clip();
  c.strokeStyle = 'rgba(30,10,3,0.52)';
  c.lineWidth = 0.58;
  for (let y = y0 + 0.7; y < y1; y += 1.65) {
    c.beginPath();
    c.moveTo(-60, y);
    c.bezierCurveTo(-18, y + 1.6, 14, y - 1.6, 80, y + 0.8);
    c.stroke();
  }
  c.strokeStyle = 'rgba(255,212,155,0.22)';
  c.lineWidth = 0.45;
  for (let y = y0 + 1.5; y < y1; y += 3.1) {
    c.beginPath();
    c.moveTo(-60, y);
    c.bezierCurveTo(-16, y - 1.2, 14, y + 1.2, 80, y);
    c.stroke();
  }
  c.restore();
}

function guard(c: Ctx, x: number, y: number, r: number, squared = false) {
  c.strokeStyle = 'rgba(0,0,0,0.95)';
  c.lineWidth = 2.0;
  c.beginPath();
  if (squared) {
    c.moveTo(x - r, y - 0.8);
    c.quadraticCurveTo(x - r * 0.6, y + r, x + r * 0.65, y + r);
    c.lineTo(x + r * 1.15, y + r * 0.65);
    c.lineTo(x + r * 0.85, y - 0.8);
  } else {
    c.arc(x, y, r, 0.08 * Math.PI, 0.96 * Math.PI);
  }
  c.stroke();
  c.strokeStyle = '#565e6b';
  c.lineWidth = 1.05;
  c.stroke();
  c.strokeStyle = '#12151a';
  c.lineWidth = 1.25;
  c.beginPath();
  c.moveTo(x - 0.2, y - r + 0.9);
  c.quadraticCurveTo(x - 0.4, y + 0.4, x - 1.7, y + 1.6);
  c.stroke();
  c.strokeStyle = '#9aa3b0';
  c.lineWidth = 0.35;
  c.stroke();
}

function rail(c: Ctx, x0: number, x1: number, y: number) {
  blk(c, x0, y - 1.8, x1 - x0, 2.0, BLACK, 0.25, 0.9);
  c.fillStyle = 'rgba(0,0,0,0.86)';
  for (let x = x0 + 1.0; x < x1 - 1.0; x += 2.1) c.fillRect(x, y - 1.8, 0.95, 1.05);
  lite(c, x0 + 0.3, y - 1.6, x1 - x0 - 0.6, 0.32, 0.25);
}

function mag(c: Ctx, p: [number, number][], base: string, ribs = 0) {
  c.beginPath();
  c.moveTo(p[0][0], p[0][1]);
  c.lineTo(p[1][0], p[1][1]);
  c.quadraticCurveTo(p[2][0], p[2][1], p[3][0], p[3][1]);
  c.lineTo(p[4][0], p[4][1]);
  c.quadraticCurveTo(p[5][0], p[5][1], p[0][0], p[0][1]);
  c.closePath();
  finish(c, base, p[0][0], p[0][1], 14, p[3][1] - p[0][1], 1.0);
  for (let i = 1; i <= ribs; i++) {
    const t = i / (ribs + 1);
    const ax = p[0][0] + (p[5][0] - p[0][0]) * t * 0.5 + (p[4][0] - p[0][0]) * t * 0.9;
    const ay = p[0][1] + (p[3][1] - p[0][1]) * t;
    c.strokeStyle = 'rgba(0,0,0,0.52)';
    c.lineWidth = 0.65;
    line(c, ax + 0.5, ay, ax + 5.8, ay + 0.5);
    c.strokeStyle = 'rgba(255,255,255,0.18)';
    c.lineWidth = 0.38;
    line(c, ax + 0.5, ay + 0.55, ax + 5.8, ay + 1.05);
  }
}

export function drawWeapon(c: Ctx, id: WeaponId, time = 0) {
  c.lineCap = 'round';
  c.lineJoin = 'round';

  switch (id) {
    case 'pistol': {
      shape(c, [4.0, 2.8, 15.2, 2.8, 13.0, 19.8, 13.8, 20.8, 0.8, 20.2, 1.8, 18.8, 3.6, 8.8], '#23272e', 0.8);
      blk(c, 0.5, 19.6, 13.4, 2.3, '#14171c', 0.8, 0.7);
      c.strokeStyle = '#474f5c';
      c.lineWidth = 0.85;
      line(c, 1.4, 20.6, 0.2, 21.6);
      wood(c, [5.4, 5.2, 13.8, 5.2, 11.6, 18.4, 3.0, 17.8], '#874921');
      c.save();
      path(c, [6.2, 6.6, 12.8, 6.6, 10.9, 17.2, 4.1, 16.7]);
      c.clip();
      c.strokeStyle = 'rgba(24,9,3,0.42)';
      c.lineWidth = 0.38;
      for (let i = -8; i < 18; i += 1.45) {
        line(c, 5 + i, 6, 1 + i, 18);
        line(c, 1 + i, 6, 11 + i, 18);
      }
      c.restore();
      pin(c, 9.8, 7.6, 0.75);
      pin(c, 7.2, 16.0, 0.75);
      shape(c, [-1.4, 1.8, 34.4, 1.8, 34.0, 6.4, 21.8, 6.4, 15.0, 5.8, 2.2, 5.6, -0.4, 3.6], '#292e36', 1.0);
      dark(c, 22.8, 5.0, 10.2, 1.3, 0.82, 0.25);
      for (let rx = 24.0; rx < 32.5; rx += 2.2) lite(c, rx, 5.2, 0.9, 0.8, 0.22);
      guard(c, 18.8, 7.4, 4.1, true);
      cyl(c, 12.0, -4.4, 29.0, 3.6, '#848f9e', 0.6, 1.35);
      c.fillStyle = BRASS;
      circle(c, 18.2, -2.5, 0.78);
      c.fillStyle = '#07080a';
      circle(c, 40.7, -2.6, 0.85);
      cyl(c, 34.0, -0.2, 3.6, 1.5, '#59616e', 0.4, 1.0);
      shape(c, [
        -2.2, -5.0, 13.4, -5.0, 15.0, -1.5, 29.8, -1.5, 31.2, -4.9,
        36.2, -4.9, 37.8, -3.4, 37.8, 2.0, -2.2, 2.0, -3.0, -2.0,
      ], '#464e5b', 1.25);
      lite(c, -1.2, -4.4, 13.8, 0.55, 0.42);
      lite(c, 14.8, -1.1, 15.2, 0.45, 0.32);
      for (let x = -0.2; x < 7.8; x += 1.35) {
        dark(c, x, -4.2, 0.55, 5.4, 0.8, 0.2);
        lite(c, x + 0.55, -4.1, 0.25, 5.2, 0.18);
      }
      blk(c, 21.8, 2.5, 3.2, 1.4, '#3a414d', 0.4);
      blk(c, 11.4, 1.5, 5.2, 1.4, '#363d48', 0.45);
      shape(c, [6.4, -2.6, 10.6, -2.2, 10.2, -0.4, 6.0, -0.8], '#1f232a', 0.9);
      c.fillStyle = '#d93d3d';
      circle(c, 9.4, -1.3, 0.45);
      shape(c, [-3.6, -4.4, -1.4, -4.8, -1.0, -1.4, -3.4, -1.8], '#1c2026', 1.0);
      shape(c, [-1.4, -5.0, -1.2, -7.2, 2.8, -7.2, 3.0, -5.0], BLACK, 0.85);
      shape(c, [33.4, -4.9, 34.4, -7.1, 36.2, -7.1, 36.8, -4.9], BLACK, 0.85);
      c.fillStyle = '#f5f8fc';
      circle(c, 0.8, -6.1, 0.45);
      circle(c, 35.3, -6.1, 0.48);
      break;
    }

    case 'smg': {
      cyl(c, -23.0, -1.4, 21.0, 2.0, '#5a6270', 0.4, 1.1);
      shape(c, [-25.0, -4.6, -21.2, -4.6, -20.6, 7.6, -24.4, 8.2, -25.4, 2.0], '#191c22', 0.7);
      for (let ry = -3.4; ry < 7.0; ry += 1.6) dark(c, -25.2, ry, 1.0, 0.7, 0.75);
      mag(c, [[13.2, 3.0], [19.4, 3.0], [21.2, 12.2], [25.6, 20.8], [19.6, 22.0], [15.4, 13.0]], '#424852', 3);
      blk(c, 19.2, 20.6, 6.8, 1.6, '#171a20', 0.5);
      shape(c, [-2.2, 1.8, 13.6, 1.8, 12.6, 5.6, 10.0, 5.6, 7.8, 16.6, -0.4, 15.6, 2.2, 5.4, -2.0, 4.6], '#22262d', 0.65);
      grip(c, [2.4, 4.8, 9.8, 4.8, 7.6, 16.2, 0.0, 15.3], '#1f232a');
      guard(c, 12.4, 6.5, 3.5);
      blk(c, 4.2, 2.2, 2.8, 1.3, '#5c6472', 0.4);
      c.fillStyle = '#e04242';
      circle(c, 7.8, 2.8, 0.45);
      c.fillStyle = '#dce2ea';
      circle(c, 9.2, 2.8, 0.35);
      blk(c, -4.4, -4.4, 29.2, 6.8, '#393f49', 1.2, 1.2);
      dark(c, -3.4, -1.1, 25.0, 1.5, 0.55, 0.4);
      dark(c, 9.2, -3.2, 8.6, 2.8, 0.9, 0.55);
      cyl(c, 10.0, -2.6, 6.8, 1.6, '#7c8594', 0.35, 1.3);
      pin(c, -1.8, 0.6, 0.72);
      pin(c, 14.2, 2.4, 0.72);
      cyl(c, 5.2, -6.9, 30.8, 2.7, '#343a44', 0.9, 1.15);
      shape(c, [24.0, -6.8, 27.6, -9.2, 29.4, -8.2, 26.2, -5.8], '#1b1f26', 0.95);
      shape(c, [20.6, -4.4, 37.8, -3.6, 37.4, 2.6, 22.8, 5.6, 19.8, 2.4], '#23272f', 0.72);
      for (let x = 23.8; x < 35.4; x += 2.6) dark(c, x, -2.5, 1.2, 3.8, 0.72, 0.45);
      lite(c, 21.8, -3.6, 14.8, 0.55, 0.24);
      cyl(c, 37.4, -1.7, 7.6, 3.4, '#596270', 0.4, 1.25);
      blk(c, 43.4, -2.6, 7.4, 5.2, '#1a1e24', 0.8, 1.0);
      for (const sx of [45.0, 47.0, 49.0]) dark(c, sx, -2.4, 0.85, 4.8, 0.9);
      blk(c, -0.4, -8.6, 4.0, 4.2, '#23272e', 1.4, 1.0);
      c.fillStyle = '#e5ebf2';
      circle(c, 1.6, -6.6, 0.65);
      shape(c, [33.0, -4.2, 34.4, -9.6, 37.8, -9.6, 38.8, -4.2], BLACK, 0.9);
      dark(c, 35.0, -8.4, 2.0, 3.2, 0.75, 0.8);
      break;
    }

    case 'shotgun': {
      wood(c, [
        -3.5, -2.6, -11.5, -2.4, -37.2, -0.8, -40.2, 11.4, -35.8, 12.6,
        -12.5, 7.2, -6.2, 8.6, -0.8, 7.2, 0.8, 3.8,
      ], WOOD);
      blk(c, -41.2, -1.0, 3.4, 13.4, '#14161a', 1.0, 0.5);
      for (let py = 1.0; py < 11.0; py += 2.2) dark(c, -40.8, py, 1.6, 0.9, 0.85);
      shape(c, [-4.2, -4.4, 16.8, -4.4, 17.6, 4.8, -2.4, 4.8, -4.8, 1.2], '#292f38', 1.25);
      dark(c, 5.2, -3.2, 9.6, 3.0, 0.9, 0.5);
      cyl(c, 5.8, -2.7, 8.2, 2.0, CHROME, 0.35, 1.45);
      guard(c, 3.8, 7.8, 3.3);
      pin(c, 0.2, 0.6, 0.7);
      pin(c, 12.6, 3.0, 0.7);
      blk(c, -1.6, 1.0, 14.8, 3.6, '#181b21', 0.6, 0.7);
      for (let s = 0; s < 4; s++) {
        const sx = -0.6 + s * 3.4;
        c.fillStyle = '#c42b23';
        rpath(c, sx, 1.4, 2.4, 4.2, 0.45);
        c.fill();
        c.fillStyle = BRASS;
        c.fillRect(sx, 1.4, 2.4, 1.15);
      }
      cyl(c, 16.4, -3.7, 50.2, 3.6, '#4c5460', 0.5, 1.3);
      cyl(c, 17.2, -4.4, 30.8, 3.2, '#232830', 0.7, 1.1);
      for (let hx = 19.2; hx < 46.5; hx += 2.4) {
        c.fillStyle = '#090b0e';
        circle(c, hx, -2.8, 0.68);
      }
      cyl(c, 16.4, 0.4, 42.4, 3.3, '#2d333d', 0.5, 1.05);
      blk(c, 56.2, -0.4, 3.4, 4.6, '#1b1f25', 0.6, 0.95);
      blk(c, 51.0, -3.9, 2.4, 8.0, '#22262e', 0.4, 0.95);
      wood(c, [24.2, -0.6, 47.2, -0.6, 48.0, 3.2, 47.0, 7.2, 24.4, 7.2, 23.4, 3.2], WOOD_DEEP);
      for (let x = 26.8; x < 46.2; x += 2.1) {
        c.strokeStyle = 'rgba(0,0,0,0.68)';
        c.lineWidth = 0.75;
        line(c, x, 0.2, x, 6.4);
        c.strokeStyle = 'rgba(255,210,155,0.22)';
        c.lineWidth = 0.35;
        line(c, x + 0.65, 0.4, x + 0.65, 6.2);
      }
      c.fillStyle = '#fae8a2';
      circle(c, 65.0, -4.5, 0.98);
      dark(c, 65.6, -3.6, 1.1, 3.4, 0.88);
      break;
    }

    case 'rifle': {
      wood(c, [-5.8, -3.2, -35.6, -0.4, -38.4, 9.8, -34.2, 11.2, -6.0, 6.2], '#9b5222');
      blk(c, -39.0, -0.6, 2.8, 11.6, '#191d23', 0.8, 0.8);
      blk(c, 0.4, 3.8, 6.8, 1.4, '#242930', 0.3);
      grip(c, [0.4, 4.6, 7.2, 4.6, 4.4, 16.8, -2.0, 15.8], '#733b1a');
      mag(c, [[12.6, 3.8], [21.6, 3.8], [23.2, 13.0], [29.8, 21.4], [21.8, 24.2], [14.8, 14.4]], '#444b56', 4);
      guard(c, 9.8, 7.2, 3.3);
      blk(c, -6.2, -4.4, 37.0, 8.8, '#383e48', 0.9, 1.2);
      shape(c, [-5.6, -4.4, -3.4, -6.8, 28.8, -6.8, 30.2, -4.4], '#4e5664', 1.25);
      for (let x = -1.5; x < 26.5; x += 4.2) dark(c, x, -6.3, 0.8, 1.8, 0.45);
      dark(c, 11.4, -3.2, 10.4, 2.8, 0.88, 0.45);
      cyl(c, 12.2, -2.6, 8.6, 1.7, CHROME, 0.35, 1.4);
      shape(c, [1.0, 1.2, 17.4, -1.2, 18.2, 0.4, 1.4, 2.6], '#232830', 1.0);
      dark(c, 15.4, 1.6, 4.2, 1.4, 0.62, 0.5);
      pin(c, -1.8, 1.6, 0.72);
      pin(c, 26.4, 1.6, 0.72);
      wood(c, [30.8, -2.6, 47.4, -2.6, 46.8, 4.6, 31.2, 4.6], '#9c5624');
      wood(c, [31.2, -7.0, 46.8, -7.0, 46.8, -4.1, 31.2, -4.1], '#84461c');
      dark(c, 32.0, -3.9, 14.0, 1.1, 0.82, 0.3);
      blk(c, 46.6, -7.2, 2.4, 11.8, '#282d35', 0.45, 1.0);
      cyl(c, 48.2, -1.7, 16.8, 3.4, BLUED, 0.4, 1.3);
      cyl(c, 48.4, 2.2, 14.6, 1.1, '#39404b', 0.3, 0.9);
      shape(c, [48.8, -7.0, 52.4, -7.0, 54.8, -1.7, 51.0, -1.7], '#22272f', 1.05);
      shape(c, [57.2, -1.7, 57.8, -9.8, 60.6, -9.8, 61.2, -1.7], '#1a1e24', 0.95);
      dark(c, 58.6, -8.8, 1.0, 5.2, 0.78);
      shape(c, [29.8, -6.8, 30.8, -9.2, 38.2, -9.2, 39.2, -6.8], '#1c2026', 0.9);
      shape(c, [64.2, -2.4, 69.8, -2.4, 68.2, 2.4, 64.2, 2.4], '#1a1d23', 1.0);
      dark(c, 65.6, -2.4, 0.85, 4.8, 0.88);
      break;
    }

    case 'sniper': {
      shape(c, [
        -35.0, -4.2, -7.5, -4.2, -7.5, 4.2, -14.0, 4.2, -17.5, 9.4,
        -35.0, 9.8, -36.8, 3.0,
      ], '#262b33', 0.95);
      dark(c, -31.2, 1.4, 13.8, 5.4, 0.82, 1.8);
      blk(c, -37.2, -4.4, 3.2, 14.4, '#111317', 1.0, 0.55);
      blk(c, -25.4, -5.8, 1.8, 2.2, '#626b78', 0.3);
      blk(c, -16.8, -5.8, 1.8, 2.2, '#626b78', 0.3);
      blk(c, -28.0, -8.8, 16.2, 3.6, '#39404b', 1.5, 1.05);
      grip(c, [-6.2, 4.0, 1.6, 4.0, -0.8, 16.4, -7.8, 15.6], '#1f232a');
      blk(c, 11.4, 4.0, 12.6, 10.8, '#2b303a', 0.8, 1.0);
      for (const mx of [13.4, 16.6, 19.8]) dark(c, mx, 5.4, 1.3, 8.0, 0.52, 0.4);
      guard(c, 4.8, 7.6, 3.6);
      blk(c, -9.8, -5.8, 53.6, 10.2, '#3b424d', 1.4, 1.2);
      dark(c, 3.6, -3.4, 14.8, 2.8, 0.9, 0.55);
      cyl(c, 9.2, -3.5, 9.6, 1.9, CHROME, 0.4, 1.4);
      c.strokeStyle = '#181c22';
      c.lineWidth = 1.7;
      line(c, 18.0, -2.5, 22.0, 1.0);
      c.fillStyle = '#b4bcc8';
      circle(c, 22.5, 1.3, 1.6);
      for (let x = 25.0; x < 41.5; x += 3.2) dark(c, x, -3.2, 1.8, 4.8, 0.72, 0.65);
      cyl(c, 42.6, -2.6, 35.4, 5.2, '#626b79', 0.5, 1.35);
      c.strokeStyle = 'rgba(0,0,0,0.58)';
      c.lineWidth = 0.7;
      line(c, 45.2, -1.0, 75.8, -1.0);
      line(c, 45.2, 1.05, 75.8, 1.05);
      shape(c, [77.2, -5.0, 85.4, -5.0, 88.2, -2.2, 88.2, 2.2, 85.4, 5.0, 77.2, 5.0], '#252a32', 1.2);
      for (const bx of [79.6, 83.2]) {
        shape(c, [bx, -4.6, bx + 2.0, -4.6, bx + 1.2, 4.6, bx - 0.8, 4.6], '#0d0f13', 0.2);
      }
      cyl(c, 40.0, 4.4, 26.8, 1.8, '#4e5664', 0.5, 1.0);
      blk(c, 65.2, 4.0, 3.0, 3.2, '#14171c', 0.8);
      c.strokeStyle = '#12151a';
      c.lineWidth = 1.8;
      line(c, 40.2, 5.8, 63.4, 8.4);
      rail(c, -6.5, 42.5, -5.8);
      blk(c, 6.2, -9.8, 3.4, 4.6, BLACK, 0.4, 0.95);
      blk(c, 27.6, -9.8, 3.4, 4.6, BLACK, 0.4, 0.95);
      cyl(c, 0.2, -15.4, 34.0, 6.0, '#2a3038', 1.4, 1.2);
      cyl(c, -4.2, -16.4, 8.6, 8.0, '#1c2027', 1.4, 1.1);
      shape(c, [28.0, -15.4, 33.0, -17.4, 41.2, -17.4, 41.2, -7.4, 33.0, -7.4, 28.0, -9.4], '#1f242c', 1.2);
      blk(c, 15.0, -19.2, 4.6, 3.8, '#232830', 0.8, 1.0);
      blk(c, 23.6, -14.2, 3.2, 4.0, '#232830', 0.8, 1.0);
      glass(c, 40.2, -16.4, 1.8, 8.0, '85,195,255');
      glass(c, -4.6, -15.4, 1.4, 6.0, '255,130,80');
      break;
    }

    case 'minigun': {
      c.strokeStyle = '#090b0e';
      c.lineWidth = 6.8;
      c.beginPath();
      c.moveTo(1, 7.5);
      c.quadraticCurveTo(-5.5, 15.8, -14.2, 16.8);
      c.stroke();
      c.strokeStyle = '#3d4450';
      c.lineWidth = 5.0;
      c.stroke();
      for (let i = 0; i < 6; i++) {
        const bx = -13.4 + i * 2.45;
        const by = 14.0 + (i % 2) * 0.55;
        c.fillStyle = BRASS;
        rpath(c, bx, by, 1.6, 3.6, 0.65);
        c.fill();
        c.fillStyle = '#fff2ba';
        c.fillRect(bx + 0.3, by + 0.5, 0.4, 2.2);
        c.fillStyle = COPPER;
        c.fillRect(bx + 0.15, by - 0.55, 1.3, 0.85);
      }
      cyl(c, -13.0, -9.4, 26.2, 18.8, '#414854', 4.2, 1.25);
      blk(c, -9.0, -12.8, 16.4, 3.8, '#2b3038', 1.2, 1.05);
      for (let x = -9.6; x < 9.4; x += 2.6) dark(c, x, -6.2, 1.2, 12.4, 0.56, 0.5);
      blk(c, -15.4, -4.2, 3.0, 8.4, '#1b1f26', 0.8, 0.9);
      c.fillStyle = '#e03e3e';
      circle(c, -14.2, -1.6, 0.85);
      pin(c, -9.4, -7.2, 0.82);
      pin(c, 10.2, 7.2, 0.82);
      c.strokeStyle = '#07080a';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(-6.2, -11.4);
      c.lineTo(-4.0, -16.6);
      c.lineTo(10.4, -16.6);
      c.lineTo(12.2, -11.4);
      c.stroke();
      c.strokeStyle = '#687180';
      c.lineWidth = 1.65;
      c.stroke();
      blk(c, -1.8, -17.6, 9.8, 2.3, '#1e2228', 0.9, 0.65);
      const spin = time * 28;
      const barrels: { y: number; z: number }[] = [];
      for (let i = 0; i < 6; i++) {
        const ph = spin + (i * Math.PI) / 3;
        barrels.push({ y: Math.sin(ph) * 6.2, z: Math.cos(ph) });
      }
      barrels.sort((a, b) => a.z - b.z);
      for (const b of barrels) {
        const base = b.z > 0.25 ? '#7c8696' : b.z > -0.25 ? '#525966' : '#2f343d';
        cyl(c, 12.4, b.y - 1.35, 56.0, 2.7, base, 0.8, b.z > 0 ? 1.35 : 0.6);
        c.fillStyle = 'rgba(70,95,155,0.28)';
        c.fillRect(60.0, b.y - 1.2, 7.2, 2.4);
      }
      blk(c, 25.0, -8.8, 4.0, 17.6, '#232830', 1.0, 1.1);
      blk(c, 43.4, -8.6, 3.2, 17.2, '#2d333d', 1.0, 1.1);
      blk(c, 55.6, -8.8, 4.0, 17.6, '#232830', 1.0, 1.1);
      blk(c, 65.6, -9.4, 6.0, 18.8, '#1a1e24', 1.6, 1.1);
      for (const b of barrels) {
        c.fillStyle = '#050608';
        circle(c, 71.2, b.y, 0.76);
      }
      break;
    }

    case 'rocket': {
      cyl(c, -31.8, -3.7, 63.8, 7.4, '#566442', 1.2, 1.25);
      cyl(c, -14.0, -4.5, 22.0, 9.0, '#4c593a', 1.4, 1.2);
      for (const x of [-22.4, 24.4]) blk(c, x, -4.6, 2.4, 9.2, '#282d35', 0.55, 1.0);
      shape(c, [-31.0, -3.7, -40.2, -6.8, -40.2, 6.8, -31.0, 3.7], '#353b44', 1.15);
      dark(c, -40.5, -5.8, 1.2, 11.6, 0.92, 0.5);
      wood(c, [-8.2, -5.3, 12.4, -5.3, 12.4, 5.3, -8.2, 5.3], '#855326');
      blk(c, -8.6, -5.7, 2.0, 11.4, '#1b1f26', 0.45, 0.95);
      blk(c, 10.6, -5.7, 2.0, 11.4, '#1b1f26', 0.45, 0.95);
      grip(c, [-6.0, 3.8, 0.2, 3.8, -2.0, 15.2, -8.2, 14.2], '#2b221e');
      grip(c, [9.0, 3.8, 15.2, 3.8, 13.0, 14.6, 7.0, 13.8], '#2b221e');
      guard(c, 3.0, 6.8, 3.1);
      blk(c, -1.8, -6.5, 6.6, 1.8, BLACK, 0.4, 0.85);
      cyl(c, -2.8, -10.8, 11.6, 5.2, '#2a303a', 1.4, 1.1);
      blk(c, -4.8, -11.2, 2.6, 6.0, '#14171c', 1.0, 0.6);
      glass(c, 8.2, -10.1, 1.5, 3.9, '95,205,255');
      blk(c, 26.8, -8.2, 1.6, 4.4, '#1e2228', 0.4);
      cyl(c, 28.0, -2.8, 5.4, 5.6, '#39404b', 0.4, 1.1);
      shape(c, [
        31.8, -3.2, 36.2, -9.2, 45.6, -9.2, 51.8, -2.6, 54.6, -0.7,
        54.6, 0.7, 51.8, 2.6, 45.6, 9.2, 36.2, 9.2, 31.8, 3.2,
      ], OD, 1.28);
      c.fillStyle = 'rgba(255,255,255,0.24)';
      path(c, [36.8, -8.0, 45.0, -8.0, 49.0, -4.0, 35.8, -4.0]);
      c.fill();
      blk(c, 39.2, -9.3, 1.6, 18.6, '#181a12', 0.25, 0.7);
      blk(c, 43.4, -9.3, 1.2, 18.6, '#e5b642', 0.2, 1.0);
      blk(c, 51.6, -1.6, 3.2, 3.2, '#d2d8e0', 0.8, 1.4);
      break;
    }

    case 'plasma': {
      const pulse = 0.65 + Math.sin(time * 8) * 0.25;
      shape(c, [-24.2, -3.6, -6.0, -4.2, -6.0, 7.2, -22.8, 7.4, -24.8, 4.4], '#c9d2de', 1.35);
      blk(c, -25.2, -3.6, 2.4, 11.0, '#181c24', 0.8, 0.65);
      blk(c, -20.2, -0.8, 10.6, 5.4, '#212734', 1.8, 0.9);
      glass(c, -18.4, 0.2, 6.8, 2.2, '85,235,255');
      grip(c, [-0.2, 4.8, 7.2, 4.8, 4.8, 18.0, -2.2, 17.0], '#222836');
      guard(c, 9.6, 8.2, 3.4, true);
      blk(c, -7.8, -4.8, 55.6, 12.2, '#222836', 2.0, 0.95);
      shape(c, [
        -7.8, -5.2, 36.4, -7.4, 46.8, -5.8, 47.4, -1.2,
        36.0, -1.2, 33.4, -0.2, 4.2, -0.2, 2.2, -1.6, -7.8, -1.6,
      ], '#d2dbe6', 1.45);
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.fillRect(-2.0, -5.0, 37.0, 0.85);
      c.fillStyle = '#e88b2e';
      c.fillRect(36.8, -5.4, 2.4, 3.4);
      pin(c, -3.8, -3.2, 0.65);
      pin(c, 33.0, -4.4, 0.65);
      dark(c, 4.2, -0.2, 29.2, 5.8, 0.92, 1.2);
      for (let i = 0; i < 4; i++) {
        const cx = 6.2 + i * 6.8;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = `rgba(65,228,255,${pulse * 0.42})`;
        rpath(c, cx - 1.4, -0.4, 7.6, 6.2, 2.2);
        c.fill();
        c.restore();
        c.fillStyle = `rgba(125,246,255,${pulse})`;
        rpath(c, cx, 0.9, 4.8, 3.4, 1.0);
        c.fill();
        lite(c, cx + 0.6, 1.3, 3.4, 0.75, 0.8);
        if (i < 3) blk(c, cx + 5.2, 0.2, 1.1, 4.8, COPPER, 0.3, 1.1);
      }
      rail(c, 1.0, 31.0, -6.8);
      shape(c, [9.6, -7.2, 12.0, -10.8, 22.0, -10.8, 23.2, -7.2], '#222836', 1.05);
      glass(c, 19.6, -10.1, 2.2, 2.6, '90,238,255');
      blk(c, 46.8, -4.6, 15.2, 3.2, '#3b4456', 0.8, 1.25);
      blk(c, 46.8, 1.4, 15.2, 3.2, '#3b4456', 0.8, 1.25);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(110,242,255,${0.75 + pulse * 0.25})`;
      c.fillRect(46.8, -1.0, 15.6, 2.0);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillRect(47.2, -0.4, 15.0, 0.8);
      c.restore();
      for (const rx of [49.4, 53.6, 57.8]) {
        blk(c, rx, -5.0, 1.6, 10.0, '#242a38', 0.4, 1.05);
        c.fillStyle = COPPER;
        c.fillRect(rx + 0.35, -4.4, 0.9, 1.2);
        c.fillRect(rx + 0.35, 3.2, 0.9, 1.2);
      }
      c.save();
      c.globalCompositeOperation = 'lighter';
      const gg = c.createRadialGradient(62.2, 0, 0.3, 62.2, 0, 5.8);
      gg.addColorStop(0, 'rgba(255,255,255,0.98)');
      gg.addColorStop(0.35, `rgba(95,235,255,${0.6 + pulse * 0.35})`);
      gg.addColorStop(1, 'rgba(95,235,255,0)');
      c.fillStyle = gg;
      circle(c, 62.2, 0, 5.8);
      c.restore();
      break;
    }

    // ---- 4 NEW HIGH-TIER ENDGAME WEAPONS ----------------------------------
    case 'grenade': {
      // M32 Rotary 40mm Grenade Launcher
      // Collapsible AR-style buffer stock + ribbed buttpad
      cyl(c, -32.0, -3.2, 22.0, 4.4, '#363c46', 0.6, 1.05);
      shape(c, [-36.6, -4.2, -17.0, -4.2, -17.0, 3.2, -25.0, 4.6, -34.0, 10.6, -36.6, 10.2], '#292e36', 0.85);
      dark(c, -33.2, 0.6, 11.4, 2.8, 0.78, 1.0);
      blk(c, -37.8, -4.4, 2.4, 15.0, '#14171c', 0.8, 0.55);

      // Rear hinged frame + ergonomic grip + trigger guard
      shape(c, [-14.0, -3.2, 1.5, -5.2, 1.5, 4.6, -12.0, 4.6], '#3a414c', 1.15);
      pin(c, -9.8, -0.6, 1.05);
      grip(c, [-9.8, 4.2, -3.0, 4.2, -7.2, 16.6, -13.6, 15.2], '#23272f');
      guard(c, 1.2, 7.6, 3.4, true);

      // Chunky 6-chamber revolving steel cylinder drum with visible brass 40mm grenade rims
      blk(c, 0.8, -6.2, 22.8, 18.2, '#23272f', 2.2, 1.0);
      // Visible brass 40mm cartridge rims at rear of cylinder
      for (const cy of [-3.2, 2.8, 8.6]) {
        cyl(c, 2.4, cy - 2.1, 3.6, 4.2, BRASS, 0.5, 1.35);
      }
      // Three visible scalloped steel cylinder chambers
      for (const cy of [-3.4, 2.8, 8.8]) {
        cyl(c, 4.8, cy - 2.4, 15.8, 4.8, '#4a525f', 1.2, 1.25);
      }
      // Heavy cylinder yoke frame & top bridge
      blk(c, 20.6, -7.2, 3.6, 20.4, '#363d48', 0.8, 1.15);
      cyl(c, -3.0, -7.6, 25.0, 2.6, '#434a56', 0.7, 1.15);

      // Iconic flip-up ladder quadrant sight on top of cylinder bridge
      blk(c, 4.8, -9.6, 11.4, 2.4, '#242830', 0.4, 0.9);
      blk(c, 5.4, -16.4, 2.2, 7.2, '#3a414c', 0.4, 1.0);
      blk(c, 13.6, -16.4, 2.2, 7.2, '#3a414c', 0.4, 1.0);
      blk(c, 6.6, -12.6, 8.0, 1.4, '#23272f', 0.3);

      // Stubby heavy 40mm barrel + quad-rail vented handguard + vertical foregrip
      blk(c, 24.0, -4.6, 21.8, 9.2, '#2d333d', 1.0, 1.1);
      rail(c, 24.4, 45.2, -4.6);
      for (let vx = 26.2; vx < 43.4; vx += 3.2) {
        dark(c, vx, -2.6, 1.8, 2.2, 0.82, 0.4);
        dark(c, vx, 0.8, 1.8, 2.2, 0.82, 0.4);
      }
      // Vertical foregrip
      grip(c, [30.4, 4.6, 36.2, 4.6, 35.8, 16.8, 30.8, 16.8], '#20242c');
      // Heavy 40mm muzzle barrel & dual-port brake
      cyl(c, 45.4, -3.2, 11.2, 6.4, '#4e5664', 0.6, 1.3);
      blk(c, 51.8, -3.8, 5.2, 7.6, '#232830', 0.8, 1.05);
      dark(c, 53.0, -2.4, 1.2, 4.8, 0.88, 0.3);
      dark(c, 55.0, -2.4, 1.2, 4.8, 0.88, 0.3);
      break;
    }

    case 'shredder': {
      // Hyper-Shredder: twin over-under barrels, rear double-drum C-Mag + brass belt, glowing heat vents
      // Tactical bullpup rear stock
      shape(c, [-35.2, -4.6, -12.0, -4.6, -12.0, 4.4, -22.0, 4.4, -29.0, 10.0, -35.2, 10.0], '#2b313a', 0.9);
      dark(c, -32.2, 1.2, 8.8, 4.2, 0.78, 1.2);
      blk(c, -36.4, -4.8, 2.4, 15.0, '#14171c', 0.8, 0.55);

      // Rear massive vented double-drum C-Mag + exposed gleaming brass feed belt
      // Back drum (offset)
      c.fillStyle = '#1b1f26';
      circle(c, -10.4, 12.6, 7.4);
      c.strokeStyle = '#090b0e';
      c.lineWidth = 0.7;
      c.stroke();
      // Front drum with cooling perforations
      const dg = c.createRadialGradient(-16.2, 10.6, 1.2, -15.0, 12.6, 8.4);
      dg.addColorStop(0, '#6e7785');
      dg.addColorStop(0.55, '#3b424d');
      dg.addColorStop(1, '#1c2026');
      c.fillStyle = dg;
      circle(c, -15.0, 12.6, 8.2);
      c.strokeStyle = '#07090c';
      c.lineWidth = 0.8;
      c.stroke();
      pin(c, -15.0, 12.6, 2.2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        c.fillStyle = '#111419';
        circle(c, -15.0 + Math.cos(a) * 5.4, 12.6 + Math.sin(a) * 5.4, 0.9);
      }
      // Visible brass cartridge belt feeding from drum into bullpup breech
      blk(c, -19.2, -2.2, 8.4, 8.2, '#1d2128', 0.8, 0.8);
      for (let by = -1.2; by <= 4.4; by += 1.85) {
        cyl(c, -18.4, by, 5.2, 1.35, BRASS, 0.3, 1.35);
        cyl(c, -13.2, by + 0.15, 1.8, 1.05, COPPER, 0.3, 1.2);
      }

      // Main heavy machined upper receiver + grip + angled foregrip
      blk(c, -13.0, -5.6, 38.0, 10.2, '#3d4450', 1.2, 1.2);
      dark(c, 3.0, -3.2, 11.2, 2.4, 0.85, 0.5);
      cyl(c, 4.2, -2.6, 8.4, 1.4, '#7d8796', 0.3, 1.3);
      grip(c, [-5.6, 4.4, 1.2, 4.4, -2.4, 16.6, -8.8, 15.6], '#22262e');
      guard(c, 4.8, 7.6, 3.3, true);
      grip(c, [26.8, 5.2, 32.8, 5.2, 29.2, 16.0, 23.8, 15.0], '#20242c');

      // Top Picatinny rail + compact holographic reflex sight + iron posts
      rail(c, -8.0, 44.0, -5.6);
      shape(c, [2.0, -7.2, 5.8, -13.2, 15.4, -13.2, 16.8, -7.2], '#252a33', 1.1);
      glass(c, 12.8, -12.4, 2.4, 4.4, '255,145,75');
      blk(c, -6.2, -10.2, 2.0, 3.2, '#22262e', 0.4);
      blk(c, 40.4, -10.2, 2.2, 3.2, '#22262e', 0.4);

      // Heavy vented heat-shroud with glowing ember-orange cooling slots
      blk(c, 22.0, -5.6, 25.4, 11.0, '#2e343e', 1.2, 1.15);
      const heat = 0.65 + Math.sin(time * 6) * 0.2;
      for (let hx = 25.0; hx < 44.0; hx += 5.2) {
        dark(c, hx, -3.6, 3.4, 2.4, 0.85, 0.8);
        dark(c, hx, 1.2, 3.4, 2.4, 0.85, 0.8);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = `rgba(255,125,45,${heat * 0.78})`;
        rpath(c, hx + 0.4, -3.2, 2.6, 1.6, 0.6);
        c.fill();
        rpath(c, hx + 0.4, 1.6, 2.6, 1.6, 0.6);
        c.fill();
        c.restore();
      }

      // Stacked over-under twin fluted barrels + dual ported muzzle brakes
      for (const by of [-2.8, 2.4]) {
        cyl(c, 47.0, by - 1.5, 14.5, 3.0, '#5f6876', 0.4, 1.35);
        // Subtle heat tint near brake
        c.fillStyle = 'rgba(215,115,65,0.26)';
        c.fillRect(54.0, by - 1.3, 6.5, 2.6);
        blk(c, 60.4, by - 1.9, 7.6, 3.8, '#232830', 0.6, 1.1);
        dark(c, 62.0, by - 1.3, 1.3, 2.6, 0.88, 0.3);
        dark(c, 64.6, by - 1.3, 1.3, 2.6, 0.88, 0.3);
      }
      break;
    }

    case 'arc_cannon': {
      // Arc-Storm Tesla Cannon: violet-blue glass core, wound copper coil, 3-pronged forked tungsten arc emitter
      const pulse = 0.68 + Math.sin(time * 10) * 0.25;

      // Industrial thumbhole stock with rear copper-vented battery cell
      shape(c, [-33.4, -4.6, -4.0, -4.6, -4.0, 5.2, -10.8, 15.8, -16.8, 14.8, -33.4, 9.6], '#2b313a', 1.0);
      dark(c, -21.8, 1.8, 11.2, 8.6, 0.85, 2.2); // thumbhole
      blk(c, -31.8, -1.6, 7.4, 8.2, '#222730', 1.0, 0.9);
      for (let vy = -0.4; vy <= 4.8; vy += 1.6) {
        c.fillStyle = COPPER;
        c.fillRect(-30.6, vy, 5.0, 0.9);
      }
      blk(c, -34.8, -4.8, 2.4, 14.6, '#14171c', 0.8, 0.55);

      // Heavy armored receiver + lower capacitor box + pressure/voltage gauge
      blk(c, -10.0, -6.4, 34.4, 12.6, '#39414d', 1.4, 1.2);
      rail(c, -6.0, 22.0, -6.4);
      guard(c, 0.8, 7.8, 3.4, true);
      blk(c, 6.2, 5.6, 12.6, 6.4, '#242932', 1.0, 0.95);
      // Small analog voltage gauge
      c.fillStyle = '#12151a';
      circle(c, -5.2, -0.8, 2.6);
      c.fillStyle = '#cdd6e2';
      circle(c, -5.2, -0.8, 1.9);
      c.strokeStyle = '#181b20';
      c.lineWidth = 0.7;
      line(c, -5.2, -0.8, -4.0, -2.0);

      // Glowing electric-blue/violet pressurized glass capacitor core in mid-receiver
      blk(c, 0.2, -4.6, 19.6, 8.8, '#1a1f28', 1.6, 0.9);
      const coreG = c.createLinearGradient(0, -3.6, 0, 3.2);
      coreG.addColorStop(0, `rgba(170,195,255,${0.95 * pulse})`);
      coreG.addColorStop(0.5, `rgba(90,115,255,${0.95})`);
      coreG.addColorStop(1, 'rgba(38,42,125,0.98)');
      c.fillStyle = coreG;
      rpath(c, 1.8, -3.4, 16.4, 6.4, 1.4);
      c.fill();
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(140,180,255,${0.42 * pulse})`;
      rpath(c, 0.4, -4.6, 19.2, 8.8, 2.2);
      c.fill();
      c.strokeStyle = 'rgba(235,248,255,0.95)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(2.4, -0.2);
      for (let s = 1; s <= 5; s++) {
        c.lineTo(2.4 + s * 3.0, -0.2 + Math.sin(time * 26 + s * 3.1) * 1.6);
      }
      c.stroke();
      c.restore();

      // Wound glossy copper induction coil barrel + steel clamping rings + lower forend
      cyl(c, 24.0, -4.6, 26.2, 9.2, COPPER, 0.8, 1.35);
      c.strokeStyle = 'rgba(58,20,4,0.72)';
      c.lineWidth = 0.65;
      for (let cx = 25.2; cx < 49.4; cx += 1.45) line(c, cx, -4.4, cx, 4.4);
      blk(c, 35.8, -5.2, 3.4, 10.4, '#2d333d', 0.6, 1.15);
      blk(c, 48.8, -5.6, 5.4, 11.2, '#3a424f', 1.0, 1.2);
      // Lower ribbed tactical forend
      blk(c, 21.8, 4.6, 21.4, 4.6, '#232830', 1.0, 0.85);
      // Braided power conduit cable
      c.strokeStyle = '#181c22';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(-24.0, 2.2);
      c.quadraticCurveTo(-14.0, 6.2, -9.2, -1.0);
      c.stroke();

      // Dramatic 3-pronged forked tungsten arc emitter
      shape(c, [53.2, -4.8, 61.6, -10.8, 69.2, -8.2, 64.4, -6.4, 58.6, -4.2], '#4b5463', 1.25);
      shape(c, [53.2, 4.8, 61.6, 10.8, 69.2, 8.2, 64.4, 6.4, 58.6, 4.2], '#4b5463', 1.25);
      shape(c, [53.6, -1.5, 68.8, 0.0, 53.6, 1.5], CHROME, 1.4);

      // Live crackling violet-blue lightning arcs leaping between emitter prongs
      c.save();
      c.globalCompositeOperation = 'lighter';
      const ag = c.createRadialGradient(64.0, 0, 1, 64.0, 0, 10.5);
      ag.addColorStop(0, `rgba(225,240,255,${0.9 * pulse})`);
      ag.addColorStop(0.45, `rgba(115,140,255,${0.55 * pulse})`);
      ag.addColorStop(1, 'rgba(75,90,255,0)');
      c.fillStyle = ag;
      circle(c, 64.0, 0, 10.5);

      const seed = Math.floor(time * 20);
      c.strokeStyle = 'rgba(215,235,255,0.95)';
      c.lineWidth = 1.1;
      for (const targetY of [-7.8, 7.8]) {
        c.beginPath();
        c.moveTo(64.5, 0);
        for (let s = 1; s <= 4; s++) {
          const t = s / 4;
          c.lineTo(
            64.5 + t * 4.2 + Math.sin(seed * 2.7 + s * 4.3 + targetY) * 1.6,
            t * targetY + Math.cos(seed * 3.1 + s * 3.7) * 1.4,
          );
        }
        c.stroke();
      }
      c.restore();
      break;
    }

    case 'railgun': {
      // Gauss Railgun: dark titanium chassis, glowing amber-orange capacitor banks, twin open-gap accelerator rails
      const charge = 0.72 + Math.sin(time * 7.5) * 0.22;

      // Heavy armored dark-titanium stock + rear modular battery pack with amber LED
      shape(c, [-36.6, -4.8, -6.0, -4.8, -6.0, 5.2, -12.6, 15.8, -18.8, 14.6, -36.6, 10.2], '#2a3038', 1.0);
      dark(c, -23.0, 1.8, 10.6, 8.6, 0.85, 2.0); // thumbhole cutout
      blk(c, -34.2, -1.0, 9.6, 9.4, '#21262e', 1.2, 0.95);
      c.fillStyle = `rgba(255,175,65,${charge})`;
      c.fillRect(-31.8, 0.6, 4.8, 1.3);
      blk(c, -38.0, -5.0, 2.6, 15.4, '#13161b', 0.8, 0.55);

      // Main armored titanium receiver + angled capacitor magazine + top rail
      blk(c, -12.0, -6.8, 42.0, 12.2, '#3d4552', 1.4, 1.25);
      rail(c, -4.0, 26.0, -6.8);
      blk(c, -6.6, -8.8, 3.0, 2.2, '#252a33', 0.5);
      guard(c, 0.6, 7.6, 3.4, true);
      shape(c, [6.4, 5.2, 18.2, 5.2, 16.4, 13.4, 7.4, 12.2], '#252a33', 0.95);

      // Exposed glowing amber-orange capacitor chamber + copper induction collar
      blk(c, 3.2, -4.4, 14.6, 6.2, '#181b22', 1.2, 0.85);
      c.save();
      c.globalCompositeOperation = 'lighter';
      const capG = c.createLinearGradient(0, -3.8, 0, 1.4);
      capG.addColorStop(0, `rgba(255,235,165,${0.95 * charge})`);
      capG.addColorStop(0.5, `rgba(255,140,35,${0.95 * charge})`);
      capG.addColorStop(1, 'rgba(185,65,10,0.9)');
      c.fillStyle = capG;
      rpath(c, 4.6, -3.2, 11.8, 3.8, 1.0);
      c.fill();
      c.fillStyle = `rgba(255,145,40,${0.32 * charge})`;
      rpath(c, 2.4, -4.8, 16.2, 7.0, 2.0);
      c.fill();
      c.restore();
      // Copper induction coil ring
      cyl(c, 22.8, -4.6, 6.8, 7.8, COPPER, 0.6, 1.35);
      c.strokeStyle = 'rgba(55,18,4,0.68)';
      c.lineWidth = 0.65;
      for (let cx = 24.0; cx < 29.0; cx += 1.4) line(c, cx, -4.4, cx, 3.0);

      // Long twin parallel open-gap electromagnetic accelerator rails (upper & lower)
      shape(c, [28.0, -6.6, 73.6, -6.6, 75.4, -4.8, 75.4, -2.2, 28.0, -2.2], '#4b5463', 1.35);
      shape(c, [28.0, 2.2, 75.4, 2.2, 75.4, 4.8, 73.6, 6.6, 28.0, 6.6], '#3a424f', 1.25);
      // Lower tactical handguard rail under bottom accelerator rail
      blk(c, 24.0, 6.6, 32.0, 3.2, '#222730', 0.8, 0.85);
      // Machined rail ribs
      for (let rx = 34.0; rx < 68.0; rx += 6.2) {
        dark(c, rx, -5.8, 3.2, 1.6, 0.72, 0.35);
        dark(c, rx, 4.2, 3.2, 1.6, 0.72, 0.35);
      }

      // Open glowing amber-orange electromagnetic channel & crackling energy arc down y = 0
      dark(c, 29.6, -2.1, 44.8, 4.2, 0.85, 0.4);
      c.save();
      c.globalCompositeOperation = 'lighter';
      const chanG = c.createLinearGradient(30, 0, 74, 0);
      chanG.addColorStop(0, `rgba(255,155,45,${0.85 * charge})`);
      chanG.addColorStop(0.7, `rgba(255,195,95,${0.7 * charge})`);
      chanG.addColorStop(1, 'rgba(255,120,25,0.15)');
      c.fillStyle = chanG;
      c.fillRect(30.0, -1.6, 44.0, 3.2);

      // Jagged amber lightning bolt crackling between the rails
      const rSeed = Math.floor(time * 22);
      c.strokeStyle = 'rgba(255,242,195,0.96)';
      c.lineWidth = 1.05;
      c.beginPath();
      c.moveTo(30.4, 0);
      for (let s = 1; s <= 9; s++) {
        const rx = 30.4 + s * 4.7;
        const ry = Math.sin(rSeed * 2.9 + s * 4.1) * 1.65;
        c.lineTo(rx, ry);
      }
      c.stroke();
      c.restore();
      break;
    }
  }
}

/** Draw a weapon scaled to fit a w×h box (used by Armory icons). */
export function drawWeaponFit(c: Ctx, id: WeaponId, w: number, h: number, pad = 0.08, time = 0) {
  const [x0, y0, x1, y1] = GUN_ART[id].bounds;
  const s = Math.min((w * (1 - pad * 2)) / (x1 - x0), (h * (1 - pad * 2)) / (y1 - y0));
  c.save();
  c.translate(w / 2 - ((x0 + x1) / 2) * s, h / 2 - ((y0 + y1) / 2) * s);
  c.scale(s, s);
  drawWeapon(c, id, time);
  c.restore();
}