// ---------------------------------------------------------------------------
// Realistic weapon art v2. Each gun is drawn facing +x with the bore on y = 0.
// Same API as before (GUN_ART, drawWeapon, drawWeaponFit): drop-in replacement.
// New: dark outlines, specular edge light, bluing sheen, wear, rivets, details.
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
};

const BLACK = '#1f2227';
const POLY = '#2b2e33';
const WOOD = '#8a5226';
const OD = '#4e5a38';
const BRASS = '#d4a640';

// ---- primitives -----------------------------------------------------------
function path(c: Ctx, p: number[]) {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
}
function rpath(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
/** Fill the current path: vertical gradient + horizontal sheen + edge light + outline. */
function finish(c: Ctx, base: string, x: number, y: number, w: number, h: number, shine = 1) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(base, 42));
  g.addColorStop(0.3, base);
  g.addColorStop(1, shade(base, -46));
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  const s = c.createLinearGradient(x, 0, x + w, 0);
  s.addColorStop(0, 'rgba(255,255,255,0)');
  s.addColorStop(0.28, `rgba(255,255,255,${0.12 * shine})`);
  s.addColorStop(0.5, 'rgba(255,255,255,0)');
  s.addColorStop(0.82, `rgba(255,255,255,${0.07 * shine})`);
  s.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = s;
  c.fillRect(x, y, w, h);
  const e = Math.min(0.9, h / 3);
  c.fillStyle = `rgba(255,255,255,${0.3 * shine})`;
  c.fillRect(x, y, w, e);
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.fillRect(x, y + h - e, w, e);
  c.restore();
  c.lineWidth = 0.55;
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
function dark(c: Ctx, x: number, y: number, w: number, h: number, a = 0.7, r = 0.3) {
  c.fillStyle = `rgba(0,0,0,${a})`;
  rpath(c, x, y, w, h, r);
  c.fill();
}
function lite(c: Ctx, x: number, y: number, w: number, h: number, a = 0.25) {
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.fillRect(x, y, w, h);
}
function pin(c: Ctx, x: number, y: number, r = 0.8) {
  c.fillStyle = '#121417';
  circle(c, x, y, r);
  c.fillStyle = 'rgba(255,255,255,0.45)';
  circle(c, x - r * 0.25, y - r * 0.3, r * 0.4);
}
function glass(c: Ctx, x: number, y: number, w: number, h: number, hue = '120,190,255') {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(${hue},0.95)`);
  g.addColorStop(1, 'rgba(20,50,90,0.9)');
  c.fillStyle = g;
  rpath(c, x, y, w, h, Math.min(w, h) / 2);
  c.fill();
  lite(c, x + w * 0.2, y + h * 0.15, w * 0.3, h * 0.25, 0.7);
}
function grip(c: Ctx, p: number[], base = POLY) {
  shape(c, p, base, 0.5);
  c.save();
  path(c, p);
  c.clip();
  c.strokeStyle = 'rgba(0,0,0,0.38)';
  c.lineWidth = 0.4;
  for (let i = -20; i < 30; i += 1.7) line(c, p[0] + i, p[1], p[0] + i - 12, p[1] + 20);
  c.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let i = -20; i < 30; i += 1.7) line(c, p[0] + i + 0.5, p[1], p[0] + i - 11.5, p[1] + 20);
  c.restore();
}
function wood(c: Ctx, p: number[], base = WOOD) {
  shape(c, p, base, 0.6);
  let y0 = 1e9, y1 = -1e9;
  for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
  c.save();
  path(c, p);
  c.clip();
  c.strokeStyle = 'rgba(38,16,6,0.4)';
  c.lineWidth = 0.5;
  for (let y = y0 + 1; y < y1; y += 1.9) {
    c.beginPath();
    c.moveTo(-60, y);
    c.bezierCurveTo(-20, y + 1.4, 10, y - 1.4, 80, y + 0.7);
    c.stroke();
  }
  c.strokeStyle = 'rgba(255,200,140,0.14)';
  for (let y = y0 + 2; y < y1; y += 3.8) {
    c.beginPath();
    c.moveTo(-60, y);
    c.bezierCurveTo(-20, y - 1, 10, y + 1.2, 80, y);
    c.stroke();
  }
  c.restore();
}
function guard(c: Ctx, x: number, y: number, r: number) {
  c.strokeStyle = 'rgba(0,0,0,0.9)';
  c.lineWidth = 1.9;
  c.beginPath();
  c.arc(x, y, r, 0.1 * Math.PI, 0.95 * Math.PI);
  c.stroke();
  c.strokeStyle = '#4a4f58';
  c.lineWidth = 1.1;
  c.beginPath();
  c.arc(x, y, r, 0.1 * Math.PI, 0.95 * Math.PI);
  c.stroke();
  c.strokeStyle = '#9aa0a8';
  c.lineWidth = 0.35;
  c.beginPath();
  c.arc(x, y, r + 0.3, 0.3 * Math.PI, 0.8 * Math.PI);
  c.stroke();
  // trigger
  c.strokeStyle = '#0d0e10';
  c.lineWidth = 1.1;
  line(c, x - 0.3, y - r + 0.8, x - 1.6, y + 1.2);
}
function rail(c: Ctx, x0: number, x1: number, y: number) {
  blk(c, x0, y - 1.6, x1 - x0, 1.9, BLACK, 0.3);
  c.fillStyle = 'rgba(0,0,0,0.75)';
  for (let x = x0 + 1; x < x1 - 1; x += 2.4) c.fillRect(x, y - 1.6, 1, 1);
}
function mag(c: Ctx, p: [number, number][], base: string, ribs = 0) {
  c.beginPath();
  c.moveTo(p[0][0], p[0][1]);
  c.lineTo(p[1][0], p[1][1]);
  c.quadraticCurveTo(p[2][0], p[2][1], p[3][0], p[3][1]);
  c.lineTo(p[4][0], p[4][1]);
  c.quadraticCurveTo(p[5][0], p[5][1], p[0][0], p[0][1]);
  c.closePath();
  finish(c, base, p[0][0], p[0][1], 14, p[3][1] - p[0][1]);
  c.strokeStyle = 'rgba(255,255,255,0.14)';
  c.lineWidth = 0.5;
  for (let i = 1; i <= ribs; i++) {
    const t = i / (ribs + 1);
    const ax = p[0][0] + (p[5][0] - p[0][0]) * t * 0.5 + (p[4][0] - p[0][0]) * t * 0.9;
    const ay = p[0][1] + (p[3][1] - p[0][1]) * t;
    line(c, ax + 0.6, ay, ax + 5.5, ay + 0.5);
  }
}

export function drawWeapon(c: Ctx, id: WeaponId, time = 0) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  switch (id) {
    case 'pistol': {
      // grip + wood panel
      grip(c, [5, 4, 15, 4, 12.5, 21, 1.5, 20.5]);
      wood(c, [6.4, 6, 13.8, 6, 11.5, 18.4, 3.6, 18], '#7b4a2a');
      pin(c, 10, 8.3, 0.7);
      blk(c, 0.5, 19.6, 13, 2.4, '#16181b', 0.8);
      // frame + trigger guard
      blk(c, 2, 2.5, 28, 5.2, '#23262b', 1);
      guard(c, 19, 7.4, 4.2);
      // slide
      shape(c, [-1.6, -4.8, 35, -4.8, 40, -3, 40, 2, -2, 2, -2.8, -2.4], '#565c66');
      lite(c, 1, -4.2, 33, 0.5, 0.35);
      dark(c, 14, -4.8, 12, 0.7, 0.4);
      // rear serrations
      for (let x = 0; x < 8; x += 1.4) dark(c, x, -4.2, 0.55, 5.6, 0.7, 0.2);
      // ejection port + barrel
      dark(c, 16, -3.8, 9, 3.6, 0.85, 0.5);
      c.fillStyle = '#aeb4bc';
      c.fillRect(17.4, -2, 7, 1.3);
      c.fillStyle = BRASS;
      circle(c, 23.5, -2.7, 0.7);
      // muzzle + slide stop + safety + hammer
      blk(c, 36.2, -2.6, 4.4, 3.2, '#16181b', 0.5);
      c.fillStyle = '#000';
      circle(c, 40.2, -1, 0.8);
      blk(c, 11, 1.6, 4, 1.5, '#2a2d33', 0.5);
      pin(c, 7, -1.6, 1.3);
      blk(c, -3.4, -4, 2.6, 2.8, '#15171a', 0.6);
      // sights with white dots
      shape(c, [-1.2, -4.8, -1.2, -6.8, 2.6, -6.8, 2.6, -4.8], BLACK);
      shape(c, [35.4, -4.8, 36, -7, 38, -7, 38.6, -4.8], BLACK);
      c.fillStyle = '#f2f4f6';
      circle(c, 0.7, -5.8, 0.4);
      circle(c, 37, -6, 0.5);
      break;
    }
    case 'smg': {
      // collapsible stock
      c.strokeStyle = '#08090a';
      c.lineWidth = 2.4;
      line(c, -22, -2.5, -3, -2.5);
      line(c, -22, 3.5, -3, 3.5);
      c.strokeStyle = '#6b717b';
      c.lineWidth = 1.1;
      line(c, -22, -2.7, -3, -2.7);
      line(c, -22, 3.3, -3, 3.3);
      blk(c, -25, -4.4, 4, 11.4, '#1a1c20', 1.2);
      lite(c, -24.4, -3.6, 0.6, 9.4, 0.18);
      // mag + grip
      mag(c, [[14, 3], [19.6, 3], [21, 12], [25.5, 20.4], [19.8, 22], [16, 13]], '#4b5058', 3);
      grip(c, [3, 3, 10.4, 3, 8.4, 16.4, 0, 15.4]);
      guard(c, 12.6, 6.6, 3.6);
      // receiver
      blk(c, -4, -4.5, 31, 8.2, '#3a3e45', 1.4);
      dark(c, 9.5, -2.6, 8, 2.6, 0.85, 0.6);
      lite(c, -3, -4, 29, 0.6, 0.3);
      pin(c, 3, 1.5);
      pin(c, 20, 1.5);
      blk(c, 6, -6.4, 14, 2.2, '#26292e', 1); // cocking tube
      // ribbed handguard with vents
      blk(c, 24, -4.2, 13.5, 8.8, POLY, 1.8);
      for (let x = 25.6; x < 36; x += 2.4) dark(c, x, -2.6, 1.2, 5.4, 0.7, 0.5);
      lite(c, 24.6, -3.8, 12, 0.5, 0.2);
      // barrel + flash hider
      blk(c, 37, -1.6, 9, 3.2, '#5a606a', 0.4);
      blk(c, 44, -2.8, 6.6, 5.6, '#17191c', 0.9);
      dark(c, 46, -2.8, 0.9, 5.6, 0.85);
      dark(c, 48.2, -2.8, 0.9, 5.6, 0.85);
      // sights
      c.fillStyle = BLACK;
      circle(c, 1, -6.6, 2);
      c.fillStyle = '#e8ecef';
      circle(c, 1, -6.6, 0.7);
      shape(c, [32, -4.4, 33, -9, 36.6, -9, 37.6, -4.4], BLACK);
      dark(c, 33.8, -8, 1.6, 3.2, 0.6);
      break;
    }
    case 'shotgun': {
      wood(c, [-4, -2.8, -37, 0.6, -40, 11.6, -35.6, 12.6, -6, 7.4, 0, 7.4]);
      blk(c, -41, 0.2, 3.2, 12.4, '#141414', 0.9);
      lite(c, -39.4, 1.2, 0.5, 10, 0.15);
      // receiver
      blk(c, -4, -4.4, 21, 9.4, '#2b2e33', 1.4);
      dark(c, 6, -2.8, 9, 3, 0.85, 0.5);
      lite(c, -3, -3.9, 19, 0.7, 0.3);
      pin(c, 0, 0.6);
      pin(c, 13, 3.2);
      guard(c, 4, 8, 3.4);
      // barrel + magazine tube
      blk(c, 16, -3.4, 50, 3.6, '#555b64', 0.6);
      blk(c, 16, 0.6, 40, 3.2, '#30343a', 0.6);
      lite(c, 17, -3, 48, 0.5, 0.35);
      blk(c, 54, -0.4, 3, 4.2, '#1d2024', 0.6); // mag cap
      // pump forend
      wood(c, [25, -0.4, 47, -0.4, 47, 7, 25, 7], '#74421f');
      c.strokeStyle = 'rgba(0,0,0,0.55)';
      c.lineWidth = 0.55;
      for (let x = 28; x < 46; x += 2) line(c, x, 0.4, x, 6.4);
      c.strokeStyle = 'rgba(0,0,0,0.9)';
      line(c, 25.4, -0.4, 25.4, 7);
      // bead + muzzle + shell
      c.fillStyle = '#f0e9c8';
      circle(c, 64.8, -4.1, 0.9);
      dark(c, 65.2, -3.4, 0.9, 3.2, 0.8);
      c.fillStyle = '#b8352b';
      rpath(c, 7.5, 6.2, 7, 2.2, 0.8);
      c.fill();
      c.fillStyle = BRASS;
      c.fillRect(7.5, 6.2, 1.8, 2.2);
      break;
    }
    case 'rifle': {
      wood(c, [-6, -3.4, -35, 0, -38, 9.8, -34, 11, -6, 6.4]);
      blk(c, -38.6, -0.2, 2.6, 11, '#1a1a1a', 0.8);
      wood(c, [0, 4, 7.4, 4, 4.6, 16.4, -2, 15.4], '#76441e');
      // banana magazine
      mag(c, [[13, 4], [21.6, 4], [22.6, 13], [29.4, 21], [21.6, 24], [15, 14.6]], '#50555d', 4);
      guard(c, 10, 7.2, 3.4);
      // receiver + dust cover
      blk(c, -6, -4.6, 37, 9.2, '#40444a', 1);
      blk(c, -4, -6.6, 34, 2.6, '#575c64', 1.2);
      c.fillStyle = 'rgba(0,0,0,0.35)';
      for (let x = -2; x < 28; x += 4.2) c.fillRect(x, -6.2, 0.7, 1.8);
      dark(c, 12, -2.2, 9, 2.4, 0.85, 0.5);
      pin(c, -1, 1.5);
      pin(c, 26, 1.5);
      blk(c, 7, 0.4, 2.8, 1.6, '#16181b', 0.4); // safety
      // handguards + gas tube
      wood(c, [31, -3, 47.6, -3, 47.6, 4.4, 31, 4.4], '#8c5228');
      blk(c, 31, -7.4, 19, 3.2, '#4f545c', 1.2);
      c.fillStyle = 'rgba(0,0,0,0.4)';
      for (let x = 33; x < 49; x += 2) c.fillRect(x, -7, 0.7, 2.4);
      // barrel, gas block, sights, brake
      blk(c, 47, -1.6, 18, 3.2, '#5a606a', 0.4);
      blk(c, 51, -4.4, 3.4, 6.4, '#1f2227', 0.8);
      shape(c, [57, -1.6, 57.6, -9.6, 60, -9.6, 60.6, -1.6], '#1b1d21');
      dark(c, 58.4, -8.6, 0.8, 5, 0.7);
      shape(c, [30, -6.6, 31, -9, 38, -9, 39, -6.6], '#1b1d21');
      blk(c, 64, -2.5, 5.8, 5, '#17191c', 0.7);
      dark(c, 65.4, -2.5, 0.8, 5, 0.85);
      dark(c, 67.4, -2.5, 0.8, 5, 0.85);
      break;
    }
    case 'sniper': {
      // stock
      blk(c, -34, -4.2, 26, 13.4, '#2c3035', 2.4);
      blk(c, -36.6, -4.2, 3.4, 13.8, '#0e0f11', 1);
      blk(c, -27, -7.6, 15, 3.8, '#3a3e44', 1.6);
      lite(c, -33, -3.2, 23, 0.8, 0.12);
      dark(c, -30, 3, 14, 3.6, 0.5, 1.6); // thumbhole
      grip(c, [-6, 4, 2, 4, -1, 16.4, -8, 15.4]);
      blk(c, 12, 4, 11.4, 10.4, '#2c3035', 0.8);
      pin(c, 15, 7);
      guard(c, 5, 7.6, 3.6);
      // receiver + bolt
      blk(c, -10, -5.8, 53, 10.4, '#3f444b', 1.6);
      lite(c, -9, -5.2, 51, 0.7, 0.28);
      dark(c, 4, -3, 14, 2.4, 0.85, 0.6);
      blk(c, 10, -3.6, 9, 1.6, '#6b717b', 0.6); // bolt body
      line(c, 18, -2.6, 22, 0.6);
      c.fillStyle = '#9aa0a8';
      circle(c, 22.4, 1, 1.5);
      c.strokeStyle = 'rgba(0,0,0,0.5)';
      c.lineWidth = 0.5;
      for (let x = 26; x < 41; x += 3) line(c, x, -4.5, x, 3.5);
      // barrel with fluting
      blk(c, 42, -2.4, 37, 4.8, '#555b64', 0.5);
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      line(c, 46, -0.8, 76, -0.8);
      line(c, 46, 0.9, 76, 0.9);
      // muzzle brake
      blk(c, 78, -4.4, 10.4, 8.8, '#26292e', 1.2);
      for (const x of [80.8, 84.4]) dark(c, x, -4.4, 1.4, 8.8, 0.9);
      // bipod
      c.strokeStyle = '#0c0d0f';
      c.lineWidth = 2;
      line(c, 40, 4.6, 66, 6.2);
      c.strokeStyle = '#5b616a';
      c.lineWidth = 0.9;
      line(c, 40, 4.4, 66, 6);
      c.strokeStyle = '#0c0d0f';
      c.lineWidth = 2;
      line(c, 40, 5.8, 63, 8.4);
      // scope
      rail(c, -6, 41, -5.8);
      blk(c, 6, -9.6, 3.4, 4.4, BLACK, 0.4);
      blk(c, 28, -9.6, 3.4, 4.4, BLACK, 0.4);
      blk(c, 0, -15.8, 37, 6.8, '#2a2e34', 3.2);
      blk(c, -3, -16.6, 7.6, 8.4, '#1c1f23', 2.2);
      blk(c, 31, -17.2, 9, 9.8, '#1c1f23', 2.2);
      blk(c, 15, -19.2, 4.4, 3.4, '#1c1f23', 0.9); // elevation turret
      blk(c, 24.4, -14.2, 3, 3.8, '#1c1f23', 0.9);
      glass(c, 39.2, -15.8, 1.6, 7.2);
      glass(c, -3.6, -15.2, 1.4, 6.2, '255,120,90');
      lite(c, 4, -14.8, 28, 0.9, 0.35);
      break;
    }
    case 'minigun': {
      // ammo feed chute + brass belt
      c.strokeStyle = '#0c0d0f';
      c.lineWidth = 6.4;
      c.beginPath();
      c.moveTo(0, 8);
      c.quadraticCurveTo(-6, 16, -14, 17);
      c.stroke();
      c.strokeStyle = '#3a3f46';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, 8);
      c.quadraticCurveTo(-6, 16, -14, 17);
      c.stroke();
      for (let i = 0; i < 5; i++) {
        c.fillStyle = BRASS;
        rpath(c, -13 + i * 2.8, 14.4 + (i % 2) * 0.6, 1.7, 3.4, 0.7);
        c.fill();
        c.fillStyle = '#7a5a1c';
        c.fillRect(-13 + i * 2.8, 14.4 + (i % 2) * 0.6, 1.7, 0.8);
      }
      // motor housing
      blk(c, -12, -9, 25, 18, '#41464e', 4.4);
      blk(c, -8, -12.4, 15, 3.6, '#2e3238', 1.2);
      for (let x = -9; x < 9; x += 2.8) dark(c, x, -6, 1.3, 12, 0.5, 0.6);
      lite(c, -10, -8.4, 21, 0.8, 0.28);
      pin(c, -9, -7);
      pin(c, 10, 7);
      // carry handle
      c.strokeStyle = '#08090a';
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(-6, -11.4);
      c.lineTo(-4, -16.4);
      c.lineTo(10, -16.4);
      c.lineTo(12, -11.4);
      c.stroke();
      c.strokeStyle = '#5b616a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-6, -11.4);
      c.lineTo(-4, -16.4);
      c.lineTo(10, -16.4);
      c.lineTo(12, -11.4);
      c.stroke();
      // barrel cluster (spinning)
      const spin = time * 30;
      for (let i = 0; i < 4; i++) {
        const ph = spin + i * 1.571;
        const y = Math.sin(ph) * 5.6;
        const z = Math.cos(ph);
        const base = z > 0 ? '#6a707a' : '#363a41';
        blk(c, 12, y - 1.5, 56, 3, base, 1, z > 0 ? 1.2 : 0.5);
      }
      blk(c, 26, -8.4, 3.6, 16.8, '#24272c', 1);
      blk(c, 44, -8.2, 2.8, 16.4, '#2c3036', 1);
      blk(c, 56, -8.4, 3.6, 16.8, '#24272c', 1);
      blk(c, 66, -9, 5.6, 18, '#1a1d20', 1.6);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = '#000';
        circle(c, 71.4, Math.sin(spin + i * 1.571) * 5.6, 0.8);
      }
      break;
    }
    case 'rocket': {
      // tube
      blk(c, -32, -3.8, 64, 7.6, '#566044', 1.6);
      lite(c, -31, -3.2, 62, 0.7, 0.3);
      for (const x of [-22, 24]) blk(c, x, -4.4, 2, 8.8, '#2a2d30', 0.6);
      // venturi
      shape(c, [-31, -3.8, -40, -6.4, -40, 6.4, -31, 3.8], '#33373b');
      dark(c, -40.4, -5.6, 1, 11.2, 0.9, 0.5);
      // heat guard
      wood(c, [-8, -5, 12, -5, 12, 5, -8, 5], '#765028');
      blk(c, -8.4, -5.4, 1.8, 10.8, '#1b1d20', 0.4);
      blk(c, 10.6, -5.4, 1.8, 10.8, '#1b1d20', 0.4);
      // grips + trigger
      grip(c, [-6, 3.6, 0, 3.6, -2, 15, -8, 14]);
      grip(c, [9, 3.6, 15, 3.6, 13, 14.4, 7, 13.8]);
      guard(c, 3, 6.6, 3);
      // optic
      blk(c, -2, -10.4, 10.4, 5, '#2a2e34', 1.6);
      glass(c, 7.8, -9.8, 1.4, 3.8);
      blk(c, 0, -6.4, 6, 1.6, BLACK, 0.4);
      // warhead
      shape(c, [31, -3.2, 36, -9, 46, -9, 52.4, -2.2, 54.6, 0, 52.4, 2.2, 46, 9, 36, 9, 31, 3.2], OD);
      c.fillStyle = 'rgba(255,255,255,0.2)';
      poly4(c, [37, -8, 45, -8, 49, -4, 36, -4]);
      blk(c, 39, -9.2, 1.6, 18.4, '#1c1d14', 0.3);
      blk(c, 43.6, -9.2, 1, 18.4, '#d4a640', 0.2);
      c.fillStyle = '#d9cf8c';
      circle(c, 52.4, 0, 1.1);
      break;
    }
    case 'plasma': {
      const pulse = 0.65 + Math.sin(time * 8) * 0.25;
      // rear stock
      blk(c, -24, -3.4, 18, 10.4, '#d6dce4', 3.4);
      blk(c, -20, -0.6, 10, 5.2, '#2a2f3d', 2);
      glass(c, -18, 0.2, 6, 2.2, '90,230,255');
      grip(c, [0, 5, 7, 5, 5, 18, -2, 17], '#2a2f3d');
      guard(c, 9.4, 8.2, 3.4);
      // body shell
      c.beginPath();
      c.moveTo(-8, -5);
      c.lineTo(36, -7.2);
      c.quadraticCurveTo(45, -6.4, 47, -2);
      c.lineTo(47, 5.4);
      c.lineTo(-8, 7.4);
      c.closePath();
      finish(c, '#cdd4de', -8, -7, 55, 14.4, 1.6);
      shape(c, [-6, 1, 40, 0.4, 40, 5.8, -6, 7], '#262b38');
      c.fillStyle = 'rgba(255,255,255,0.65)';
      c.fillRect(0, -4.6, 34, 0.8);
      c.fillStyle = '#e9edf2';
      c.fillRect(-4, -2.8, 8, 0.6);
      // energy cells with glow
      for (let i = 0; i < 4; i++) {
        c.fillStyle = `rgba(80,230,255,${pulse * 0.28})`;
        rpath(c, 4.6 + i * 7, 0.6, 8.8, 5.6, 2.4);
        c.fill();
        c.fillStyle = `rgba(110,240,255,${pulse})`;
        rpath(c, 6 + i * 7, 2, 5, 2.6, 1);
        c.fill();
        lite(c, 6.6 + i * 7, 2.3, 3.4, 0.6, 0.6);
      }
      // barrel shroud + emitter
      blk(c, 47, -3.6, 12, 7.2, '#3a4152', 1.4);
      for (let x = 48.6; x < 58; x += 2.4) dark(c, x, -3.6, 1, 7.2, 0.6, 0.3);
      blk(c, 58.4, -5, 4.2, 10, '#262b38', 1.2);
      const gg = c.createRadialGradient(62, 0, 0.2, 62, 0, 4.2);
      gg.addColorStop(0, 'rgba(255,255,255,0.95)');
      gg.addColorStop(0.4, `rgba(95,230,255,${0.5 + pulse * 0.4})`);
      gg.addColorStop(1, 'rgba(95,230,255,0)');
      c.fillStyle = gg;
      circle(c, 62, 0, 4.2);
      rail(c, 2, 30, -6.6);
      break;
    }
  }
}

function poly4(c: Ctx, p: number[]) {
  path(c, p);
  c.fill();
}

/** Draw a weapon scaled to fit a w×h box (used by icons). */
export function drawWeaponFit(c: Ctx, id: WeaponId, w: number, h: number, pad = 0.08, time = 0) {
  const [x0, y0, x1, y1] = GUN_ART[id].bounds;
  const s = Math.min((w * (1 - pad * 2)) / (x1 - x0), (h * (1 - pad * 2)) / (y1 - y0));
  c.save();
  c.translate(w / 2 - ((x0 + x1) / 2) * s, h / 2 - ((y0 + y1) / 2) * s);
  c.scale(s, s);
  drawWeapon(c, id, time);
  c.restore();
}
