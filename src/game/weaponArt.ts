// ---------------------------------------------------------------------------
// Realistic weapon art v4 — high-detail hard-surface silhouettes & materials.
// Each gun is drawn facing +x with the bore on y = 0.
// 100% drop-in compatible API: GUN_ART, drawWeapon, drawWeaponFit.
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
  pistol: { muzzle: 40, bounds: [-4, -8, 42, 23], rear: [9, 9], front: [11, 13] },
  smg: { muzzle: 50, bounds: [-26, -10, 52, 23], rear: [6, 9], front: [27, 5] },
  shotgun: { muzzle: 66, bounds: [-42, -6, 68, 13.5], rear: [-2, 6], front: [35, 5] },
  rifle: { muzzle: 69, bounds: [-40, -10.5, 71, 25], rear: [3, 9], front: [38, 4] },
  sniper: { muzzle: 87, bounds: [-38, -20, 89, 17], rear: [-1, 9], front: [30, 5] },
  minigun: { muzzle: 71, bounds: [-16, -18.5, 72.5, 18.5], rear: [2, 12], front: [4, -14] },
  rocket: { muzzle: 52, bounds: [-41, -12, 55.5, 16], rear: [-4, 9], front: [12, 8] },
  plasma: { muzzle: 62, bounds: [-26, -12, 68, 19], rear: [3, 10], front: [30, 7] },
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
  // Diagonal brushed-metal reflection band
  const s = c.createLinearGradient(x, y, x + w, y + h * 0.4);
  s.addColorStop(0, 'rgba(255,255,255,0)');
  s.addColorStop(0.22, `rgba(255,255,255,${0.16 * shine})`);
  s.addColorStop(0.42, 'rgba(0,0,0,0.09)');
  s.addColorStop(0.72, `rgba(255,255,255,${0.10 * shine})`);
  s.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = s;
  c.fillRect(x, y, w, h);

  // Crisp top specular rim + subtle bottom bounce shadow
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

/** True 3D cylindrical tube shading (barrels, scopes, gas tubes, launch tubes). */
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

  // Curved steel trigger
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
      // Beretta M9A1 / 92FS: open-top exposed barrel, sculpted grip, combat trigger guard
      // Sculpted alloy grip frame with curved backstrap & magwell flare
      shape(c, [4.0, 2.8, 15.2, 2.8, 13.0, 19.8, 13.8, 20.8, 0.8, 20.2, 1.8, 18.8, 3.6, 8.8], '#23272e', 0.8);
      // Extended magazine basepad + lanyard loop
      blk(c, 0.5, 19.6, 13.4, 2.3, '#14171c', 0.8, 0.7);
      c.strokeStyle = '#474f5c';
      c.lineWidth = 0.85;
      line(c, 1.4, 20.6, 0.2, 21.6);

      // Contoured checkered walnut grip panel with brass-ring screws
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

      // Sculpted lower frame + beavertail tang + Picatinny under-rail
      shape(c, [-1.4, 1.8, 34.4, 1.8, 34.0, 6.4, 21.8, 6.4, 15.0, 5.8, 2.2, 5.6, -0.4, 3.6], '#292e36', 1.0);
      dark(c, 22.8, 5.0, 10.2, 1.3, 0.82, 0.25);
      for (let rx = 24.0; rx < 32.5; rx += 2.2) lite(c, rx, 5.2, 0.9, 0.8, 0.22);
      // Squared M9 combat trigger guard
      guard(c, 18.8, 7.4, 4.1, true);

      // Exposed cylindrical stainless-blued barrel visible through the M9 open-top slide
      cyl(c, 12.0, -4.4, 29.0, 3.6, '#848f9e', 0.6, 1.35);
      // Chambered brass case rim + dark muzzle crown
      c.fillStyle = BRASS;
      circle(c, 18.2, -2.5, 0.78);
      c.fillStyle = '#07080a';
      circle(c, 40.7, -2.6, 0.85);
      // Recoil spring guide rod under barrel
      cyl(c, 34.0, -0.2, 3.6, 1.5, '#59616e', 0.4, 1.0);

      // Iconic M9 open-top slide (rear block + lower rail + front nose bridge)
      shape(c, [
        -2.2, -5.0, 13.4, -5.0, 15.0, -1.5, 29.8, -1.5, 31.2, -4.9,
        36.2, -4.9, 37.8, -3.4, 37.8, 2.0, -2.2, 2.0, -3.0, -2.0,
      ], '#464e5b', 1.25);
      lite(c, -1.2, -4.4, 13.8, 0.55, 0.42);
      lite(c, 14.8, -1.1, 15.2, 0.45, 0.32);
      // Rear angled slide serrations
      for (let x = -0.2; x < 7.8; x += 1.35) {
        dark(c, x, -4.2, 0.55, 5.4, 0.8, 0.2);
        lite(c, x + 0.55, -4.1, 0.25, 5.2, 0.18);
      }
      // Slide-mounted wing safety/decocker, takedown lever, slide release, skeletonized hammer
      blk(c, 21.8, 2.5, 3.2, 1.4, '#3a414d', 0.4);
      blk(c, 11.4, 1.5, 5.2, 1.4, '#363d48', 0.45);
      shape(c, [6.4, -2.6, 10.6, -2.2, 10.2, -0.4, 6.0, -0.8], '#1f232a', 0.9);
      c.fillStyle = '#d93d3d';
      circle(c, 9.4, -1.3, 0.45);
      // Spur hammer
      shape(c, [-3.6, -4.4, -1.4, -4.8, -1.0, -1.4, -3.4, -1.8], '#1c2026', 1.0);
      // Combat 3-dot sights
      shape(c, [-1.4, -5.0, -1.2, -7.2, 2.8, -7.2, 3.0, -5.0], BLACK, 0.85);
      shape(c, [33.4, -4.9, 34.4, -7.1, 36.2, -7.1, 36.8, -4.9], BLACK, 0.85);
      c.fillStyle = '#f5f8fc';
      circle(c, 0.8, -6.1, 0.45);
      circle(c, 35.3, -6.1, 0.48);
      break;
    }

    case 'smg': {
      // H&K MP5A3: sloped triangular tropical handguard, tubular cocking housing, curved mag, A3 sliding stock
      // Retractable A3 steel buttstock rails + ribbed rubber buttpad
      cyl(c, -23.0, -1.4, 21.0, 2.0, '#5a6270', 0.4, 1.1);
      shape(c, [-25.0, -4.6, -21.2, -4.6, -20.6, 7.6, -24.4, 8.2, -25.4, 2.0], '#191c22', 0.7);
      for (let ry = -3.4; ry < 7.0; ry += 1.6) dark(c, -25.2, ry, 1.0, 0.7, 0.75);

      // Curved 30-rd stamped steel magazine with witness ribs & floorplate
      mag(c, [[13.2, 3.0], [19.4, 3.0], [21.2, 12.2], [25.6, 20.8], [19.6, 22.0], [15.4, 13.0]], '#424852', 3);
      blk(c, 19.2, 20.6, 6.8, 1.6, '#171a20', 0.5);

      // Contoured Navy polymer lower receiver + angled checkered grip + selector
      shape(c, [-2.2, 1.8, 13.6, 1.8, 12.6, 5.6, 10.0, 5.6, 7.8, 16.6, -0.4, 15.6, 2.2, 5.4, -2.0, 4.6], '#22262d', 0.65);
      grip(c, [2.4, 4.8, 9.8, 4.8, 7.6, 16.2, 0.0, 15.3], '#1f232a');
      guard(c, 12.4, 6.5, 3.5);
      // Selector switch + red/white pictograms
      blk(c, 4.2, 2.2, 2.8, 1.3, '#5c6472', 0.4);
      c.fillStyle = '#e04242';
      circle(c, 7.8, 2.8, 0.45);
      c.fillStyle = '#dce2ea';
      circle(c, 9.2, 2.8, 0.35);

      // Stamped steel upper receiver with recessed stock groove & ejection port
      blk(c, -4.4, -4.4, 29.2, 6.8, '#393f49', 1.2, 1.2);
      dark(c, -3.4, -1.1, 25.0, 1.5, 0.55, 0.4); // A3 stock rail channel
      dark(c, 9.2, -3.2, 8.6, 2.8, 0.9, 0.55);
      cyl(c, 10.0, -2.6, 6.8, 1.6, '#7c8594', 0.35, 1.3); // fluted bolt carrier
      pin(c, -1.8, 0.6, 0.72);
      pin(c, 14.2, 2.4, 0.72);

      // Iconic upper tubular cocking housing + angled folding charging handle
      cyl(c, 5.2, -6.9, 30.8, 2.7, '#343a44', 0.9, 1.15);
      shape(c, [24.0, -6.8, 27.6, -9.2, 29.4, -8.2, 26.2, -5.8], '#1b1f26', 0.95);

      // Iconic sloped triangular "tropical" wide polymer handguard
      shape(c, [20.6, -4.4, 37.8, -3.6, 37.4, 2.6, 22.8, 5.6, 19.8, 2.4], '#23272f', 0.72);
      for (let x = 23.8; x < 35.4; x += 2.6) dark(c, x, -2.5, 1.2, 3.8, 0.72, 0.45);
      lite(c, 21.8, -3.6, 14.8, 0.55, 0.24);

      // Tri-lug exposed barrel + slotted birdcage flash hider
      cyl(c, 37.4, -1.7, 7.6, 3.4, '#596270', 0.4, 1.25);
      blk(c, 43.4, -2.6, 7.4, 5.2, '#1a1e24', 0.8, 1.0);
      for (const sx of [45.0, 47.0, 49.0]) dark(c, sx, -2.4, 0.85, 4.8, 0.9);

      // Rotary H&K diopter rear sight drum + hooded front sight post
      blk(c, -0.4, -8.6, 4.0, 4.2, '#23272e', 1.4, 1.0);
      c.fillStyle = '#e5ebf2';
      circle(c, 1.6, -6.6, 0.65);
      shape(c, [33.0, -4.2, 34.4, -9.6, 37.8, -9.6, 38.8, -4.2], BLACK, 0.9);
      dark(c, 35.0, -8.4, 2.0, 3.2, 0.75, 0.8);
      break;
    }

    case 'shotgun': {
      // Tactical Trench Boomstick: sculpted walnut stock, perforated barrel heat shield, side-saddle 12ga shells
      // Sculpted walnut field stock with curved pistol-grip wrist & cheek comb
      wood(c, [
        -3.5, -2.6, -11.5, -2.4, -37.2, -0.8, -40.2, 11.4, -35.8, 12.6,
        -12.5, 7.2, -6.2, 8.6, -0.8, 7.2, 0.8, 3.8,
      ], WOOD);
      // Ventilated rubber recoil pad
      blk(c, -41.2, -1.0, 3.4, 13.4, '#14161a', 1.0, 0.5);
      for (let py = 1.0; py < 11.0; py += 2.2) dark(c, -40.8, py, 1.6, 0.9, 0.85);

      // Rounded-back blued steel receiver + chrome bolt + tactical 4-shell side-saddle
      shape(c, [-4.2, -4.4, 16.8, -4.4, 17.6, 4.8, -2.4, 4.8, -4.8, 1.2], '#292f38', 1.25);
      dark(c, 5.2, -3.2, 9.6, 3.0, 0.9, 0.5);
      cyl(c, 5.8, -2.7, 8.2, 2.0, CHROME, 0.35, 1.45);
      guard(c, 3.8, 7.8, 3.3);
      pin(c, 0.2, 0.6, 0.7);
      pin(c, 12.6, 3.0, 0.7);

      // 4-shell matte side-saddle carrier on receiver
      blk(c, -1.6, 1.0, 14.8, 3.6, '#181b21', 0.6, 0.7);
      for (let s = 0; s < 4; s++) {
        const sx = -0.6 + s * 3.4;
        c.fillStyle = '#c42b23';
        rpath(c, sx, 1.4, 2.4, 4.2, 0.45);
        c.fill();
        c.fillStyle = BRASS;
        c.fillRect(sx, 1.4, 2.4, 1.15);
      }

      // Full-length blued barrel + perforated tactical trench heat shield
      cyl(c, 16.4, -3.7, 50.2, 3.6, '#4c5460', 0.5, 1.3);
      // Perforated top barrel heat shield
      cyl(c, 17.2, -4.4, 30.8, 3.2, '#232830', 0.7, 1.1);
      for (let hx = 19.2; hx < 46.5; hx += 2.4) {
        c.fillStyle = '#090b0e';
        circle(c, hx, -2.8, 0.68);
      }

      // Underbarrel tube magazine + dual action bars + figure-8 clamp + knurled cap
      cyl(c, 16.4, 0.4, 42.4, 3.3, '#2d333d', 0.5, 1.05);
      blk(c, 56.2, -0.4, 3.4, 4.6, '#1b1f25', 0.6, 0.95);
      blk(c, 51.0, -3.9, 2.4, 8.0, '#22262e', 0.4, 0.95);

      // Deeply ribbed walnut corncob pump forend
      wood(c, [24.2, -0.6, 47.2, -0.6, 48.0, 3.2, 47.0, 7.2, 24.4, 7.2, 23.4, 3.2], WOOD_DEEP);
      for (let x = 26.8; x < 46.2; x += 2.1) {
        c.strokeStyle = 'rgba(0,0,0,0.68)';
        c.lineWidth = 0.75;
        line(c, x, 0.2, x, 6.4);
        c.strokeStyle = 'rgba(255,210,155,0.22)';
        c.lineWidth = 0.35;
        line(c, x + 0.65, 0.4, x + 0.65, 6.2);
      }

      // Front brass bead + dark muzzle bore
      c.fillStyle = '#fae8a2';
      circle(c, 65.0, -4.5, 0.98);
      dark(c, 65.6, -3.6, 1.1, 3.4, 0.88);
      break;
    }

    case 'rifle': {
      // Iconic AKM / AK-47: Russian-amber laminated wood, curved banana mag, long selector, 45° gas block, cleaning rod
      // Angled laminated wood buttstock + steel buttplate + sling swivel
      wood(c, [-5.8, -3.2, -35.6, -0.4, -38.4, 9.8, -34.2, 11.2, -6.0, 6.2], '#9b5222');
      blk(c, -39.0, -0.6, 2.8, 11.6, '#191d23', 0.8, 0.8);
      // Slender checkered walnut/Bakelite pistol grip with ferrule
      blk(c, 0.4, 3.8, 6.8, 1.4, '#242930', 0.3);
      grip(c, [0.4, 4.6, 7.2, 4.6, 4.4, 16.8, -2.0, 15.8], '#733b1a');

      // Pronounced curved 30-rd ribbed steel banana magazine
      mag(c, [[12.6, 3.8], [21.6, 3.8], [23.2, 13.0], [29.8, 21.4], [21.8, 24.2], [14.8, 14.4]], '#444b56', 4);
      guard(c, 9.8, 7.2, 3.3);

      // Stamped steel receiver + stepped ribbed dust cover + chrome bolt + long curved selector
      blk(c, -6.2, -4.4, 37.0, 8.8, '#383e48', 0.9, 1.2);
      shape(c, [-5.6, -4.4, -3.4, -6.8, 28.8, -6.8, 30.2, -4.4], '#4e5664', 1.25);
      for (let x = -1.5; x < 26.5; x += 4.2) dark(c, x, -6.3, 0.8, 1.8, 0.45);
      // Ejection port + gleaming chrome AK bolt carrier & charging knob
      dark(c, 11.4, -3.2, 10.4, 2.8, 0.88, 0.45);
      cyl(c, 12.2, -2.6, 8.6, 1.7, CHROME, 0.35, 1.4);
      // Iconic long stamped safety/selector lever sweeping across receiver
      shape(c, [1.0, 1.2, 17.4, -1.2, 18.2, 0.4, 1.4, 2.6], '#232830', 1.0);
      dark(c, 15.4, 1.6, 4.2, 1.4, 0.62, 0.5); // magwell dimple
      pin(c, -1.8, 1.6, 0.72);
      pin(c, 26.4, 1.6, 0.72);

      // Two-piece vented laminated wood handguards (upper gas cover + lower palm swell)
      wood(c, [30.8, -2.6, 47.4, -2.6, 46.8, 4.6, 31.2, 4.6], '#9c5624');
      wood(c, [31.2, -7.0, 46.8, -7.0, 46.8, -4.1, 31.2, -4.1], '#84461c');
      dark(c, 32.0, -3.9, 14.0, 1.1, 0.82, 0.3); // cooling vent slot
      blk(c, 46.6, -7.2, 2.4, 11.8, '#282d35', 0.45, 1.0);

      // Cylindrical barrel + underbarrel cleaning rod + 45° gas block + hooded front sight + slant brake
      cyl(c, 48.2, -1.7, 16.8, 3.4, BLUED, 0.4, 1.3);
      cyl(c, 48.4, 2.2, 14.6, 1.1, '#39404b', 0.3, 0.9); // cleaning rod
      shape(c, [48.8, -7.0, 52.4, -7.0, 54.8, -1.7, 51.0, -1.7], '#22272f', 1.05);
      shape(c, [57.2, -1.7, 57.8, -9.8, 60.6, -9.8, 61.2, -1.7], '#1a1e24', 0.95);
      dark(c, 58.6, -8.8, 1.0, 5.2, 0.78);
      // Rear tangent leaf sight block
      shape(c, [29.8, -6.8, 30.8, -9.2, 38.2, -9.2, 39.2, -6.8], '#1c2026', 0.9);
      // Classic AKM slant muzzle brake
      shape(c, [64.2, -2.4, 69.8, -2.4, 68.2, 2.4, 64.2, 2.4], '#1a1d23', 1.0);
      dark(c, 65.6, -2.4, 0.85, 4.8, 0.88);
      break;
    }

    case 'sniper': {
      // Heavy .50 Cal anti-materiel precision rifle (Barrett / AWM chassis)
      // Skeletonized tactical precision chassis stock + adjustable cheek riser + monopod recess
      shape(c, [
        -35.0, -4.2, -7.5, -4.2, -7.5, 4.2, -14.0, 4.2, -17.5, 9.4,
        -35.0, 9.8, -36.8, 3.0,
      ], '#262b33', 0.95);
      // Thumbhole / skeletonized weight cutout
      dark(c, -31.2, 1.4, 13.8, 5.4, 0.82, 1.8);
      // Shock-absorbing ribbed rubber buttpad
      blk(c, -37.2, -4.4, 3.2, 14.4, '#111317', 1.0, 0.55);
      // Adjustable cheek riser on twin steel posts
      blk(c, -25.4, -5.8, 1.8, 2.2, '#626b78', 0.3);
      blk(c, -16.8, -5.8, 1.8, 2.2, '#626b78', 0.3);
      blk(c, -28.0, -8.8, 16.2, 3.6, '#39404b', 1.5, 1.05);

      // Vertical precision grip + heavy fluted .50 BMG box magazine
      grip(c, [-6.2, 4.0, 1.6, 4.0, -0.8, 16.4, -7.8, 15.6], '#1f232a');
      blk(c, 11.4, 4.0, 12.6, 10.8, '#2b303a', 0.8, 1.0);
      for (const mx of [13.4, 16.6, 19.8]) dark(c, mx, 5.4, 1.3, 8.0, 0.52, 0.4);
      guard(c, 4.8, 7.6, 3.6);

      // Monolithic machined upper receiver + M-LOK vented free-float handguard
      blk(c, -9.8, -5.8, 53.6, 10.2, '#3b424d', 1.4, 1.2);
      // Bolt-action cutout + stainless bolt body + tactical oversized bolt knob
      dark(c, 3.6, -3.4, 14.8, 2.8, 0.9, 0.55);
      cyl(c, 9.2, -3.5, 9.6, 1.9, CHROME, 0.4, 1.4);
      c.strokeStyle = '#181c22';
      c.lineWidth = 1.7;
      line(c, 18.0, -2.5, 22.0, 1.0);
      c.fillStyle = '#b4bcc8';
      circle(c, 22.5, 1.3, 1.6);
      // M-LOK diagonal handguard cooling slots
      for (let x = 25.0; x < 41.5; x += 3.2) dark(c, x, -3.2, 1.8, 4.8, 0.72, 0.65);

      // Heavy fluted stainless-contrast precision barrel
      cyl(c, 42.6, -2.6, 35.4, 5.2, '#626b79', 0.5, 1.35);
      c.strokeStyle = 'rgba(0,0,0,0.58)';
      c.lineWidth = 0.7;
      line(c, 45.2, -1.0, 75.8, -1.0);
      line(c, 45.2, 1.05, 75.8, 1.05);

      // Massive Barrett-style dual-chamber arrowhead tank muzzle brake
      shape(c, [77.2, -5.0, 85.4, -5.0, 88.2, -2.2, 88.2, 2.2, 85.4, 5.0, 77.2, 5.0], '#252a32', 1.2);
      for (const bx of [79.6, 83.2]) {
        shape(c, [bx, -4.6, bx + 2.0, -4.6, bx + 1.2, 4.6, bx - 0.8, 4.6], '#0d0f13', 0.2);
      }

      // Folded heavy-duty tactical bipod with notched legs & rubber skid feet
      cyl(c, 40.0, 4.4, 26.8, 1.8, '#4e5664', 0.5, 1.0);
      blk(c, 65.2, 4.0, 3.0, 3.2, '#14171c', 0.8);
      c.strokeStyle = '#12151a';
      c.lineWidth = 1.8;
      line(c, 40.2, 5.8, 63.4, 8.4);

      // Full-length Picatinny rail + 5-25x tactical scope with cantilevered rings & multi-coated glass
      rail(c, -6.5, 42.5, -5.8);
      blk(c, 6.2, -9.8, 3.4, 4.6, BLACK, 0.4, 0.95);
      blk(c, 27.6, -9.8, 3.4, 4.6, BLACK, 0.4, 0.95);
      cyl(c, 0.2, -15.4, 34.0, 6.0, '#2a3038', 1.4, 1.2);
      // Ocular bell + magnification ring
      cyl(c, -4.2, -16.4, 8.6, 8.0, '#1c2027', 1.4, 1.1);
      // Flared objective bell + extended sunshade
      shape(c, [28.0, -15.4, 33.0, -17.4, 41.2, -17.4, 41.2, -7.4, 33.0, -7.4, 28.0, -9.4], '#1f242c', 1.2);
      // Knurled elevation & windage turrets
      blk(c, 15.0, -19.2, 4.6, 3.8, '#232830', 0.8, 1.0);
      blk(c, 23.6, -14.2, 3.2, 4.0, '#232830', 0.8, 1.0);
      glass(c, 40.2, -16.4, 1.8, 8.0, '85,195,255');
      glass(c, -4.6, -15.4, 1.4, 6.0, '255,130,80');
      break;
    }

    case 'minigun': {
      // M134D Vulcan 6-barrel rotary cannon: motor dome, articulated brass belt chute, 6 depth-sorted barrels
      // Curved articulated metallic ammo feed chute + gleaming linked 7.62mm brass rounds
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

      // Rear cylindrical electric drive motor + ribbed delinker feeder housing
      cyl(c, -13.0, -9.4, 26.2, 18.8, '#414854', 4.2, 1.25);
      blk(c, -9.0, -12.8, 16.4, 3.8, '#2b3038', 1.2, 1.05);
      for (let x = -9.6; x < 9.4; x += 2.6) dark(c, x, -6.2, 1.2, 12.4, 0.56, 0.5);
      // Rear spade trigger grip + red guarded fire switch
      blk(c, -15.4, -4.2, 3.0, 8.4, '#1b1f26', 0.8, 0.9);
      c.fillStyle = '#e03e3e';
      circle(c, -14.2, -1.6, 0.85);
      pin(c, -9.4, -7.2, 0.82);
      pin(c, 10.2, 7.2, 0.82);

      // Heavy-duty tubular chainsaw forward carry handle with rubber grip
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

      // 6-barrel depth-sorted rotary cluster with realistic cylindrical shading & heat-blued tips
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
        // Subtle heat-blued barrel tips
        c.fillStyle = 'rgba(70,95,155,0.28)';
        c.fillRect(60.0, b.y - 1.2, 7.2, 2.4);
      }

      // Three machined heavy barrel retainer clamps + ventilated flash suppressor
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
      // RPG-7V2: tapered combustion chamber, flared exhaust venturi, laminated wood heat guard, PGO-7 optic, PG-7V warhead
      // Cylindrical olive-drab steel launch tube + widened central combustion chamber
      cyl(c, -31.8, -3.7, 63.8, 7.4, '#566442', 1.2, 1.25);
      cyl(c, -14.0, -4.5, 22.0, 9.0, '#4c593a', 1.4, 1.2);
      for (const x of [-22.4, 24.4]) blk(c, x, -4.6, 2.4, 9.2, '#282d35', 0.55, 1.0);

      // Flared rear exhaust venturi cone with dark blast throat
      shape(c, [-31.0, -3.7, -40.2, -6.8, -40.2, 6.8, -31.0, 3.7], '#353b44', 1.15);
      dark(c, -40.5, -5.8, 1.2, 11.6, 0.92, 0.5);

      // Laminated wood heat-shield jacket with twin bolted steel hose clamps
      wood(c, [-8.2, -5.3, 12.4, -5.3, 12.4, 5.3, -8.2, 5.3], '#855326');
      blk(c, -8.6, -5.7, 2.0, 11.4, '#1b1f26', 0.45, 0.95);
      blk(c, 10.6, -5.7, 2.0, 11.4, '#1b1f26', 0.45, 0.95);

      // Dual Bakelite/polymer grips + trigger guard
      grip(c, [-6.0, 3.8, 0.2, 3.8, -2.0, 15.2, -8.2, 14.2], '#2b221e');
      grip(c, [9.0, 3.8, 15.2, 3.8, 13.0, 14.6, 7.0, 13.8], '#2b221e');
      guard(c, 3.0, 6.8, 3.1);

      // Authentic PGO-7 side optical sight with rubber eyecup & sapphire lens
      blk(c, -1.8, -6.5, 6.6, 1.8, BLACK, 0.4, 0.85);
      cyl(c, -2.8, -10.8, 11.6, 5.2, '#2a303a', 1.4, 1.1);
      blk(c, -4.8, -11.2, 2.6, 6.0, '#14171c', 1.0, 0.6); // rubber eyecup
      glass(c, 8.2, -10.1, 1.5, 3.9, '95,205,255');

      // Flip-up front iron sight tower
      blk(c, 26.8, -8.2, 1.6, 4.4, '#1e2228', 0.4);

      // Unmistakable PG-7V HEAT warhead with booster collar, ogive cone, stencil bands & piezoelectric nose fuse
      cyl(c, 28.0, -2.8, 5.4, 5.6, '#39404b', 0.4, 1.1);
      shape(c, [
        31.8, -3.2, 36.2, -9.2, 45.6, -9.2, 51.8, -2.6, 54.6, -0.7,
        54.6, 0.7, 51.8, 2.6, 45.6, 9.2, 36.2, 9.2, 31.8, 3.2,
      ], OD, 1.28);
      // Specular warhead highlight + ordnance stencil bands
      c.fillStyle = 'rgba(255,255,255,0.24)';
      path(c, [36.8, -8.0, 45.0, -8.0, 49.0, -4.0, 35.8, -4.0]);
      c.fill();
      blk(c, 39.2, -9.3, 1.6, 18.6, '#181a12', 0.25, 0.7);
      blk(c, 43.4, -9.3, 1.2, 18.6, '#e5b642', 0.2, 1.0);
      // Metallic nose impact fuse
      blk(c, 51.6, -1.6, 3.2, 3.2, '#d2d8e0', 0.8, 1.4);
      break;
    }

    case 'plasma': {
      // Industrial-military directed-energy plasma rifle: layered titanium armor, exposed cryo-plasma core, split magnetic rails
      const pulse = 0.65 + Math.sin(time * 8) * 0.25;

      // Angled titanium-ceramic stock with dark carbon recoil pad & glowing rear charge cell
      shape(c, [-24.2, -3.6, -6.0, -4.2, -6.0, 7.2, -22.8, 7.4, -24.8, 4.4], '#c9d2de', 1.35);
      blk(c, -25.2, -3.6, 2.4, 11.0, '#181c24', 0.8, 0.65);
      blk(c, -20.2, -0.8, 10.6, 5.4, '#212734', 1.8, 0.9);
      glass(c, -18.4, 0.2, 6.8, 2.2, '85,235,255');

      // Tactical carbon grip + squared futuristic trigger guard
      grip(c, [-0.2, 4.8, 7.2, 4.8, 4.8, 18.0, -2.2, 17.0], '#222836');
      guard(c, 9.6, 8.2, 3.4, true);

      // Dark carbon-composite inner chassis
      blk(c, -7.8, -4.8, 55.6, 12.2, '#222836', 2.0, 0.95);

      // Sculpted matte-titanium upper & lower armored shrouds with chamfered seams
      shape(c, [
        -7.8, -5.2, 36.4, -7.4, 46.8, -5.8, 47.4, -1.2,
        36.0, -1.2, 33.4, -0.2, 4.2, -0.2, 2.2, -1.6, -7.8, -1.6,
      ], '#d2dbe6', 1.45);
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.fillRect(-2.0, -5.0, 37.0, 0.85);
      // Orange-amber tactical caution stripe on upper shroud
      c.fillStyle = '#e88b2e';
      c.fillRect(36.8, -5.4, 2.4, 3.4);
      pin(c, -3.8, -3.2, 0.65);
      pin(c, 33.0, -4.4, 0.65);

      // Exposed armored cryo-plasma core chamber with glowing cyan capacitor coils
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
        // Copper containment ring between coils
        if (i < 3) blk(c, cx + 5.2, 0.2, 1.1, 4.8, COPPER, 0.3, 1.1);
      }

      // Top Picatinny rail + sleek holographic reflex optic
      rail(c, 1.0, 31.0, -6.8);
      shape(c, [9.6, -7.2, 12.0, -10.8, 22.0, -10.8, 23.2, -7.2], '#222836', 1.05);
      glass(c, 19.6, -10.1, 2.2, 2.6, '90,238,255');

      // Split upper & lower magnetic accelerator rails with central ionized plasma channel
      blk(c, 46.8, -4.6, 15.2, 3.2, '#3b4456', 0.8, 1.25);
      blk(c, 46.8, 1.4, 15.2, 3.2, '#3b4456', 0.8, 1.25);
      // Glowing ionized plasma channel right down y = 0
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(110,242,255,${0.75 + pulse * 0.25})`;
      c.fillRect(46.8, -1.0, 15.6, 2.0);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillRect(47.2, -0.4, 15.0, 0.8);
      c.restore();

      // Accelerator copper-titanium barrel rings
      for (const rx of [49.4, 53.6, 57.8]) {
        blk(c, rx, -5.0, 1.6, 10.0, '#242a38', 0.4, 1.05);
        c.fillStyle = COPPER;
        c.fillRect(rx + 0.35, -4.4, 0.9, 1.2);
        c.fillRect(rx + 0.35, 3.2, 0.9, 1.2);
      }

      // Pulsing plasma emitter corona at muzzle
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
