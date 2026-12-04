// ---------------------------------------------------------------------------
// Realistic weapon art. Each gun is drawn facing +x with the bore on y = 0.
// The same drawing is used for the hero (scaled 0.5) and for shop/HUD icons.
// ---------------------------------------------------------------------------
import type { WeaponId } from './data';
import { circle, line, metal, poly, rr, shade, vgrad, type Ctx } from './gfx';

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

const STEEL = '#3b3f46';
const BLACK = '#24272c';
const POLY = '#2c2f33';
const WOOD = '#7a4a26';
const OD = '#4e5638';

function wood(c: Ctx, pts: number[], y0: number, y1: number, base = WOOD) {
  c.fillStyle = vgrad(c, y0, y1, [
    [0, shade(base, 40)],
    [0.4, base],
    [1, shade(base, -40)],
  ]);
  poly(c, pts);
  // grain
  c.save();
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.clip();
  c.strokeStyle = 'rgba(40,20,8,0.35)';
  c.lineWidth = 0.6;
  for (let y = y0 + 1.5; y < y1; y += 2.2) {
    c.beginPath();
    c.moveTo(-60, y);
    c.bezierCurveTo(-20, y + 1.2, 10, y - 1.2, 80, y + 0.6);
    c.stroke();
  }
  c.restore();
}

function part(c: Ctx, x: number, y: number, w: number, h: number, base: string, r = 1) {
  c.fillStyle = metal(c, y, y + h, base);
  rr(c, x, y, w, h, r);
}

function grip(c: Ctx, pts: number[], base = POLY) {
  c.fillStyle = base;
  poly(c, pts);
  // stippling texture
  c.fillStyle = 'rgba(255,255,255,0.07)';
  const minX = Math.min(pts[0], pts[2], pts[4], pts[6]);
  const maxY = Math.max(pts[1], pts[3], pts[5], pts[7]);
  for (let i = 0; i < 10; i++) c.fillRect(minX + 1 + ((i * 3.7) % 7), pts[1] + 2 + ((i * 5.3) % (maxY - pts[1] - 3)), 0.8, 0.8);
}

function triggerGuard(c: Ctx, x: number, y: number, r: number) {
  c.strokeStyle = BLACK;
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(x, y, r, 0.1 * Math.PI, 0.95 * Math.PI);
  c.stroke();
  c.strokeStyle = '#111';
  c.lineWidth = 1;
  line(c, x - 0.5, y - r + 0.5, x - 1.5, y + 1);
}

function rail(c: Ctx, x0: number, x1: number, y: number) {
  part(c, x0, y - 1.6, x1 - x0, 1.8, BLACK, 0.3);
  c.fillStyle = 'rgba(0,0,0,0.6)';
  for (let x = x0 + 1; x < x1 - 1; x += 2.4) c.fillRect(x, y - 1.6, 1, 0.9);
}

export function drawWeapon(c: Ctx, id: WeaponId, time = 0) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  switch (id) {
    case 'pistol': {
      grip(c, [5, 4, 15, 4, 12, 21, 1, 20]);
      c.fillStyle = '#5a3e26';
      poly(c, [6, 6, 13.5, 6, 11, 18, 3, 17.5]);
      part(c, 2, 2.5, 26, 5, BLACK, 1);
      triggerGuard(c, 18.5, 7.5, 4);
      part(c, -2, -4.8, 41, 6.8, '#4a4f57', 1.2);
      part(c, 31, -3.4, 9, 3.6, STEEL, 0.6);
      c.fillStyle = 'rgba(0,0,0,0.55)';
      for (let x = 1; x < 9; x += 1.6) c.fillRect(x, -4.4, 0.7, 5.6);
      c.fillRect(17, -2.2, 6, 2.2); // ejection port
      c.fillStyle = BLACK;
      c.fillRect(0, -6.5, 3, 1.8);
      c.fillRect(36, -6.3, 1.6, 1.6);
      c.fillStyle = '#d7dbe0';
      circle(c, 37, -5.6, 0.45);
      break;
    }
    case 'smg': {
      // collapsible stock
      c.strokeStyle = '#1a1c20';
      c.lineWidth = 1.6;
      line(c, -22, -2.5, -3, -2.5);
      line(c, -22, 3.5, -3, 3.5);
      part(c, -24, -4, 3.5, 10, POLY, 1);
      grip(c, [3, 3, 10, 3, 8, 16, 0, 15]);
      // curved magazine
      c.fillStyle = metal(c, 3, 20, BLACK);
      c.beginPath();
      c.moveTo(14, 3);
      c.lineTo(19.5, 3);
      c.quadraticCurveTo(21, 12, 25, 20);
      c.lineTo(19.5, 21.5);
      c.quadraticCurveTo(16, 13, 14, 3);
      c.fill();
      triggerGuard(c, 12, 6.5, 3.4);
      part(c, -4, -4.5, 30, 8, '#33363c', 1.4);
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(10, -2.4, 7, 2.4);
      // ribbed handguard
      part(c, 24, -4, 13, 8.5, POLY, 1.6);
      c.fillStyle = 'rgba(255,255,255,0.08)';
      for (let x = 25.5; x < 36; x += 2.2) c.fillRect(x, -3.4, 0.9, 7.4);
      part(c, 37, -1.6, 9, 3.2, STEEL, 0.4);
      part(c, 44, -2.6, 6, 5.2, BLACK, 0.8);
      // sights
      c.fillStyle = BLACK;
      circle(c, 1, -6.4, 1.8);
      poly(c, [33, -4.5, 34, -8.5, 36, -8.5, 37, -4.5]);
      break;
    }
    case 'shotgun': {
      wood(c, [-4, -2.5, -38, 1, -40, 11, -36, 12, -6, 7, 0, 7], -3, 12);
      part(c, -40.5, 0.5, 2.6, 11.5, '#1a1a1a', 0.8);
      part(c, -4, -4, 20, 9, BLACK, 1.2);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fillRect(-2, -3.4, 16, 1);
      triggerGuard(c, 4, 8, 3.2);
      part(c, 14, -3, 52, 3.4, STEEL, 0.6);
      part(c, 14, 0.8, 42, 3, '#2f3238', 0.6);
      // pump forend
      wood(c, [26, 0, 45, 0, 45, 6.4, 26, 6.4], 0, 6.4, '#6a3f20');
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.lineWidth = 0.6;
      for (let x = 28; x < 44; x += 2) line(c, x, 0.6, x, 5.8);
      c.fillStyle = '#e8e2c8';
      circle(c, 64.5, -3.4, 0.8);
      break;
    }
    case 'rifle': {
      wood(c, [-6, -3, -36, 0, -38, 9.5, -34, 10.5, -6, 6], -3, 10.5);
      c.fillStyle = '#1e1e1e';
      c.fillRect(-38.5, -0.2, 2.4, 10.4);
      wood(c, [0, 4, 7, 4, 4, 16, -2, 15], 4, 16, '#6e4020');
      // banana magazine
      c.fillStyle = metal(c, 4, 22, '#2e3136');
      c.beginPath();
      c.moveTo(13, 4);
      c.lineTo(21, 4);
      c.quadraticCurveTo(22, 13, 28, 20.5);
      c.lineTo(21, 23);
      c.quadraticCurveTo(15, 14, 13, 4);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.12)';
      c.lineWidth = 0.6;
      for (let i = 0; i < 4; i++) line(c, 15 + i * 1.6, 6 + i * 4, 21 + i * 1.8, 6 + i * 4);
      triggerGuard(c, 10, 7, 3.2);
      part(c, -6, -4.5, 37, 9, '#3a3d42', 1);
      part(c, -4, -6.2, 33, 2.4, '#4a4e55', 1.2); // dust cover
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(12, -2, 8, 2);
      // handguard + gas tube
      wood(c, [31, -3, 47, -3, 47, 4, 31, 4], -3, 4, '#7d4a24');
      part(c, 31, -7.2, 18, 3, STEEL, 1);
      part(c, 47, -1.5, 18, 3, STEEL, 0.4);
      c.fillStyle = BLACK;
      poly(c, [57, -1.5, 57.5, -9, 59.5, -9, 60, -1.5]);
      part(c, 64, -2.3, 5, 4.6, BLACK, 0.6);
      c.fillStyle = 'rgba(0,0,0,0.7)';
      c.fillRect(65.5, -1.5, 0.8, 3);
      c.fillRect(67, -1.5, 0.8, 3);
      break;
    }
    case 'sniper': {
      // stock with cheek rest and monopod
      part(c, -34, -4, 26, 13, '#2a2d31', 2);
      part(c, -36, -4, 3, 13.5, '#111', 1);
      part(c, -26, -7, 14, 3.5, '#32353a', 1.4);
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(-32, -3, 22, 1);
      grip(c, [-6, 4, 2, 4, -1, 16, -8, 15]);
      part(c, 12, 4, 11, 10, '#2e3136', 0.8);
      triggerGuard(c, 5, 7.5, 3.4);
      part(c, -10, -5.5, 52, 10, '#3d4147', 1.6);
      c.fillStyle = 'rgba(0,0,0,0.45)';
      for (let x = 26; x < 40; x += 3) c.fillRect(x, -3.5, 1.8, 6);
      part(c, 42, -2, 37, 4, STEEL, 0.5);
      // muzzle brake
      part(c, 78, -4, 10, 8, '#2a2d31', 1.2);
      c.fillStyle = 'rgba(0,0,0,0.8)';
      c.fillRect(80.5, -4, 1.4, 8);
      c.fillRect(84, -4, 1.4, 8);
      // folded bipod
      c.strokeStyle = '#1b1d20';
      c.lineWidth = 1.4;
      line(c, 40, 4.5, 64, 6);
      line(c, 40, 5.5, 62, 8);
      // scope
      rail(c, -6, 40, -5.4);
      part(c, 6, -9, 3, 4, BLACK, 0.4);
      part(c, 28, -9, 3, 4, BLACK, 0.4);
      part(c, 0, -15.5, 36, 6.4, '#25282d', 3);
      part(c, -2, -16, 7, 7.4, '#1d2024', 2);
      part(c, 30, -16.4, 8, 8.2, '#1d2024', 2);
      part(c, 15, -18, 4, 3, '#1d2024', 0.8);
      c.fillStyle = 'rgba(120,180,255,0.6)';
      rr(c, 37.2, -15.4, 1, 6.2, 0.5);
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.fillRect(2, -14.6, 30, 1);
      break;
    }
    case 'minigun': {
      // ammo feed chute
      c.strokeStyle = '#2b2e33';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, 8);
      c.quadraticCurveTo(-6, 16, -14, 17);
      c.stroke();
      c.fillStyle = '#c99a3a';
      for (let i = 0; i < 4; i++) c.fillRect(-12 + i * 3, 14.5 + (i % 2), 1.6, 3);
      // motor housing
      part(c, -12, -9, 24, 18, '#3a3e45', 4);
      part(c, -8, -12, 14, 3.2, '#2e3136', 1);
      c.fillStyle = 'rgba(0,0,0,0.4)';
      for (let x = -9; x < 9; x += 2.6) c.fillRect(x, -6, 1.2, 12);
      // carry handle
      c.strokeStyle = '#1d1f23';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(-6, -11);
      c.lineTo(-4, -16);
      c.lineTo(10, -16);
      c.lineTo(12, -11);
      c.stroke();
      // barrel cluster
      const spin = time * 30;
      for (let i = 0; i < 3; i++) {
        const y = -5.5 + i * 5.5 + Math.sin(spin + i * 2.1) * 0.4;
        part(c, 12, y - 1.6, 56, 3.2, i === 1 ? '#4a4f57' : STEEL, 1);
      }
      part(c, 26, -8, 3, 16, '#2a2d31', 0.8);
      part(c, 56, -8, 3, 16, '#2a2d31', 0.8);
      part(c, 66, -8.4, 5, 16.8, '#1f2226', 1.4);
      break;
    }
    case 'rocket': {
      // tube
      c.fillStyle = metal(c, -3.6, 3.6, '#4a5040');
      rr(c, -32, -3.6, 64, 7.2, 1.4);
      // flared venturi
      c.fillStyle = metal(c, -6, 6, '#2c2f32');
      poly(c, [-31, -3.8, -40, -6, -40, 6, -31, 3.8]);
      // wooden heat guard
      wood(c, [-8, -4.8, 12, -4.8, 12, 4.8, -8, 4.8], -4.8, 4.8, '#6a4424');
      c.fillStyle = '#1d1f22';
      c.fillRect(-8, -5, 1.4, 10);
      c.fillRect(10.6, -5, 1.4, 10);
      // grips + trigger
      grip(c, [-6, 3.6, 0, 3.6, -2, 15, -8, 14]);
      grip(c, [9, 3.6, 15, 3.6, 13, 14, 7, 13.5]);
      triggerGuard(c, 3, 6.5, 2.8);
      // optic
      part(c, -2, -10, 10, 4.6, '#2a2d31', 1.4);
      c.fillStyle = 'rgba(120,180,255,0.6)';
      c.fillRect(7.6, -9.4, 0.8, 3.4);
      // warhead
      c.fillStyle = metal(c, -8.6, 8.6, OD);
      poly(c, [31, -3, 36, -8.6, 46, -8.6, 52, -2, 54, 0, 52, 2, 46, 8.6, 36, 8.6, 31, 3]);
      c.fillStyle = 'rgba(255,255,255,0.18)';
      poly(c, [37, -7.6, 45, -7.6, 49, -3.6, 36, -3.6]);
      c.fillStyle = '#2a2a1e';
      c.fillRect(39, -8.6, 1.4, 17.2);
      break;
    }
    case 'plasma': {
      part(c, -24, -3, 18, 10, '#cfd5dd', 3);
      c.fillStyle = '#2c3140';
      rr(c, -20, -0.5, 10, 5, 2);
      grip(c, [0, 5, 7, 5, 5, 18, -2, 17], '#2c3140');
      triggerGuard(c, 9, 8, 3.2);
      // body shell
      c.fillStyle = metal(c, -7, 7, '#c9d0d9');
      c.beginPath();
      c.moveTo(-8, -5);
      c.lineTo(36, -7);
      c.quadraticCurveTo(44, -6, 46, -2);
      c.lineTo(46, 5);
      c.lineTo(-8, 7);
      c.closePath();
      c.fill();
      c.fillStyle = '#2c3140';
      poly(c, [-6, 1, 40, 0.5, 40, 5.6, -6, 6.6]);
      // energy cells
      const pulse = 0.65 + Math.sin(time * 8) * 0.25;
      for (let i = 0; i < 4; i++) {
        c.fillStyle = `rgba(80,230,255,${pulse})`;
        rr(c, 6 + i * 7, 2, 5, 2.6, 1);
      }
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fillRect(0, -4.4, 34, 0.8);
      // barrel shroud + emitter
      part(c, 46, -3.4, 12, 6.8, '#3a4050', 1.4);
      c.fillStyle = 'rgba(0,0,0,0.5)';
      for (let x = 48; x < 57; x += 2.4) c.fillRect(x, -3.4, 1, 6.8);
      part(c, 58, -4.6, 4, 9.2, '#2c3140', 1.2);
      c.fillStyle = `rgba(95,230,255,${0.5 + pulse * 0.4})`;
      circle(c, 62, 0, 1.6);
      rail(c, 2, 30, -6.4);
      break;
    }
  }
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
