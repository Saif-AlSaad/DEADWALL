// Realistic 2D defense turret & trap art (drawn at mount point, barrel pivot ~26px up).
// Features 3 visual upgrade tiers across levels 1–5:
//   Lv 1–2: Base military hardware
//   Lv 3–4: Mk.II Heavy (reactive armor skirts, extra barrels/tanks/tubes, upgraded optics)
//   Lv 5:   Mk.III Elite (gold tactical trim, auxiliary weapon arrays, overcharged emitters)

import type { TrapId, TurretId } from './data';
import { circle, ellipse, glowSprite, hgrad, line, metal, poly, rr, shade, vgrad, type Ctx } from './gfx';

const OD = '#535b3d';
const OD_DARK = '#363c27';
const OD_LIGHT = '#758059';
const STEEL = '#5a626e';
const GUNMETAL = '#343942';
const GOLD = '#eab642';

function groundShadow(c: Ctx, rx: number, ry: number, oy = 1) {
  const sp = glowSprite('rgba(0,0,0,0.65)', 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0)', 48);
  c.drawImage(sp, -rx, oy - ry, rx * 2, ry * 2);
}

function rivet(c: Ctx, x: number, y: number, r = 0.75) {
  c.fillStyle = 'rgba(0,0,0,0.65)';
  circle(c, x + 0.25, y + 0.3, r);
  c.fillStyle = '#9aa3b0';
  circle(c, x, y, r * 0.82);
  c.fillStyle = 'rgba(255,255,255,0.45)';
  circle(c, x - r * 0.25, y - r * 0.25, r * 0.35);
}

const PED_X0 = -24;
const PED_Y0 = -30;
const PED_W = 48;
const PED_H = 42;
const PED_SCALE = 2;
const pedestalCache = new Map<string, HTMLCanvasElement>();

function drawPedestalRaw(c: Ctx, armoredOD: boolean, level: number) {
  const mk2 = level >= 3;
  const mk3 = level >= 5;

  groundShadow(c, mk3 ? 21 : mk2 ? 19.5 : 18, 7.8, 1.5);

  if (mk3) {
    c.fillStyle = '#242932';
    poly(c, [-19.5, -0.5, -13.5, -5.2, -12.0, 1.2, -18.5, 2.2]);
    poly(c, [19.5, -0.5, 13.5, -5.2, 12.0, 1.2, 18.5, 2.2]);
    c.fillStyle = '#5f6876';
    poly(c, [-18.5, -1.2, -13.5, -4.6, -12.8, -0.6, -17.8, 0.8]);
    poly(c, [18.5, -1.2, 13.5, -4.6, 12.8, -0.6, 17.8, 0.8]);
  }

  c.fillStyle = '#181b20';
  ellipse(c, 0, -1, mk2 ? 16.0 : 15.0, 6.2);
  c.fillStyle = hgrad(c, -15, 15, [
    [0, '#2e333b'],
    [0.25, '#68717e'],
    [0.48, '#8d96a4'],
    [0.72, '#4f5661'],
    [1, '#23272e'],
  ]);
  ellipse(c, 0, -2.5, mk2 ? 15.2 : 14.2, 5.4);

  c.fillStyle = vgrad(c, -7, 1, [
    [0, '#7c8593'],
    [0.5, '#4b525d'],
    [1, '#292d34'],
  ]);
  ellipse(c, 0, -3.5, mk2 ? 13.8 : 13.0, 4.7);

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    rivet(c, Math.cos(a) * (mk2 ? 12.0 : 11.2), -3.1 + Math.sin(a) * 3.8, 0.72);
  }

  c.fillStyle = hgrad(c, -10.5, 10.5, [
    [0, '#272b32'],
    [0.32, '#7d8694'],
    [0.58, '#4e5560'],
    [1, '#1e2127'],
  ]);
  c.fillRect(-10.2, -7.2, 20.4, 3.6);
  ellipse(c, 0, -3.6, 10.2, 3.3);

  if (armoredOD) {
    c.fillStyle = hgrad(c, -9.6, 9.6, [
      [0, '#2e3422'],
      [0.26, '#5f6946'],
      [0.46, '#7a855c'],
      [0.72, '#495136'],
      [1, '#23271a'],
    ]);
  } else {
    c.fillStyle = hgrad(c, -9.6, 9.6, [
      [0, '#2d323a'],
      [0.28, '#77818f'],
      [0.48, '#9aa4b2'],
      [0.74, '#4c535e'],
      [1, '#22262c'],
    ]);
  }
  c.fillRect(-9.4, -20.5, 18.8, 13.6);

  c.strokeStyle = 'rgba(15,18,22,0.52)';
  c.lineWidth = 0.85;
  line(c, -3.6, -20.2, -3.6, -7.1);
  line(c, 3.6, -20.2, 3.6, -7.1);
  c.strokeStyle = 'rgba(255,255,255,0.12)';
  c.lineWidth = 0.6;
  line(c, -3.0, -20.0, -3.0, -7.3);
  line(c, 4.2, -20.0, 4.2, -7.3);

  if (mk2) {
    c.fillStyle = vgrad(c, -19, -7, [
      [0, '#5a6370'],
      [0.5, '#3a414c'],
      [1, '#1f232a'],
    ]);
    poly(c, [-12.2, -18.0, -9.2, -19.4, -9.2, -7.4, -12.8, -6.2]);
    poly(c, [12.2, -18.0, 9.2, -19.4, 9.2, -7.4, 12.8, -6.2]);
    rivet(c, -10.8, -15.5, 0.55);
    rivet(c, -11.0, -9.2, 0.55);
    rivet(c, 10.8, -15.5, 0.55);
    rivet(c, 11.0, -9.2, 0.55);
  }

  for (const rx of [-7.2, -1.2, 1.2, 7.2]) {
    rivet(c, rx, -18.5, 0.52);
    rivet(c, rx, -8.8, 0.52);
  }

  if (mk3) {
    c.fillStyle = GOLD;
    c.fillRect(-9.2, -14.8, 18.4, 1.4);
    c.fillStyle = '#20242b';
    rr(c, -3.2, -12.6, 6.4, 3.2, 0.8);
    c.fillStyle = '#62f28b';
    circle(c, -1.4, -11.0, 0.78);
    c.fillStyle = '#ffc94a';
    circle(c, 1.4, -11.0, 0.78);
  }

  c.fillStyle = hgrad(c, -10, 10, [
    [0, '#2a2e35'],
    [0.35, '#86909e'],
    [0.65, '#545b67'],
    [1, '#22252b'],
  ]);
  ellipse(c, 0, -20.5, 9.8, 3.1);
  if (mk3) {
    c.strokeStyle = GOLD;
    c.lineWidth = 0.8;
    c.beginPath();
    c.ellipse(0, -20.5, 9.6, 2.9, 0, 0.15, Math.PI - 0.15);
    c.stroke();
  }
  c.fillStyle = '#252930';
  ellipse(c, 0, -21.2, 7.6, 2.3);
  c.fillStyle = hgrad(c, -6.5, 6.5, [
    [0, '#2d323a'],
    [0.35, '#808996'],
    [0.68, '#4a505b'],
    [1, '#1e2127'],
  ]);
  c.fillRect(-6.2, -25.2, 12.4, 4.4);
  ellipse(c, 0, -25.2, 6.2, 1.9);
}

function getPedestalSprite(armoredOD: boolean, level: number): HTMLCanvasElement {
  const tier = level >= 5 ? 3 : level >= 3 ? 2 : 1;
  const key = `${armoredOD ? 'od' : 'st'}_${tier}`;
  const hit = pedestalCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = PED_W * PED_SCALE;
  cv.height = PED_H * PED_SCALE;
  const ctx = cv.getContext('2d')!;
  ctx.scale(PED_SCALE, PED_SCALE);
  ctx.translate(-PED_X0, -PED_Y0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawPedestalRaw(ctx, armoredOD, level);
  pedestalCache.set(key, cv);
  return cv;
}

function pedestal(c: Ctx, armoredOD = true, level = 1) {
  const sp = getPedestalSprite(armoredOD, level);
  c.drawImage(sp, PED_X0, PED_Y0, PED_W, PED_H);
}

export function drawTurret(
  c: Ctx,
  id: TurretId,
  x: number,
  y: number,
  level: number,
  angle: number,
  flash: number,
  time: number,
) {
  const mk2 = level >= 3;
  const mk3 = level >= 5;

  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  switch (id) {
    case 'gun': {
      pedestal(c, true, level);
      c.translate(2, -27);
      c.rotate(angle);

      const recoil = flash > 0 ? -1.8 : 0;

      c.fillStyle = metal(c, -2, 8, GUNMETAL);
      rr(c, -6, 0, 11, 6.5, 1.4);

      if (mk3) {
        c.fillStyle = '#232830';
        circle(c, -8.5, 9.2, 6.4);
        c.fillStyle = metal(c, 3, 15, OD);
        circle(c, -8.5, 9.2, 5.4);
        rivet(c, -8.5, 9.2, 1.4);
        c.strokeStyle = GOLD;
        c.lineWidth = 0.7;
        c.beginPath();
        c.arc(-8.5, 9.2, 3.6, 0, Math.PI * 2);
        c.stroke();
      } else {
        c.fillStyle = metal(c, 2, 13.5, OD);
        rr(c, -13, 2.2, mk2 ? 13.0 : 11.2, mk2 ? 11.4 : 9.8, 1.4);
        c.strokeStyle = 'rgba(0,0,0,0.45)';
        c.lineWidth = 0.7;
        c.strokeRect(-12.6, 2.6, (mk2 ? 13.0 : 11.2) - 0.8, (mk2 ? 11.4 : 9.8) - 0.8);
        c.strokeStyle = 'rgba(255,255,255,0.14)';
        line(c, -11.4, 4.6, -3.2, 10.6);
        line(c, -3.2, 4.6, -11.4, 10.6);
        c.fillStyle = '#d8cb94';
        c.fillRect(-11.5, 3.6, 8.5, 1.0);
      }

      const beltJitter = flash > 0 ? Math.sin(time * 75) * 0.55 : 0;
      for (let i = 0; i < 6; i++) {
        const bx = -4.2 + i * 1.45;
        const by = 2.6 - i * 0.75 + Math.sin(i * 0.7) * 0.8 + beltJitter;
        c.fillStyle = '#30343b';
        c.fillRect(bx - 0.3, by - 0.3, 1.5, 3.5);
        c.fillStyle = '#d6a645';
        c.fillRect(bx, by, 1.15, 2.4);
        c.fillStyle = '#f5d98a';
        c.fillRect(bx + 0.15, by + 0.2, 0.45, 1.6);
        c.fillStyle = '#a86928';
        c.fillRect(bx + 0.15, by - 0.7, 0.85, 0.9);
      }

      const barrelYs = mk3 ? [-5.2, -0.8, 3.6] : mk2 ? [-3.8, 1.9] : [-0.9];
      for (const by of barrelYs) {
        c.fillStyle = metal(c, by - 1.3, by + 1.3, '#414752');
        rr(c, 7 + recoil, by - 1.25, mk3 ? 30 : 27, 2.5, 0.6);
        c.fillStyle = 'rgba(255,255,255,0.18)';
        c.fillRect(8 + recoil, by - 0.95, mk3 ? 27 : 24, 0.5);

        c.fillStyle = metal(c, by - 2.1, by + 2.1, '#2b3038');
        rr(c, 7.5 + recoil, by - 2.05, 18.0, 4.1, 1.0);
        c.fillStyle = '#111317';
        for (let hx = 9.6; hx < 24.0; hx += 2.35) {
          circle(c, hx + recoil, by - 0.65, 0.56);
          circle(c, hx + 1.1 + recoil, by + 0.68, 0.56);
        }

        c.fillStyle = mk3
          ? hgrad(c, 33, 39, [[0, '#44507a'], [0.5, '#b8763e'], [1, '#22262d']])
          : metal(c, by - 1.9, by + 1.9, '#22262d');
        const mx = (mk3 ? 34.5 : 31.8) + recoil;
        rr(c, mx, by - 1.85, 4.2, 3.7, 0.6);
        c.fillStyle = '#101216';
        c.fillRect(mx + 1.1, by - 1.2, 1.6, 2.4);
      }

      c.fillStyle = metal(c, -7.8, 6.8, mk2 ? '#363c47' : '#3b414b');
      rr(c, -15 + recoil * 0.4, -7.0, 25.0, mk2 ? 12.2 : 11.0, 1.8);
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(-13.8 + recoil * 0.4, -6.3, 21.5, 1.0);
      c.fillStyle = '#20242b';
      rr(c, -9.5 + recoil * 0.4, -3.8, 12.5, 3.4, 0.7);
      c.fillStyle = '#1f2329';
      rr(c, -18.5 + recoil * 0.4, -4.6, 3.8, 7.2, 1.0);

      c.fillStyle = '#20242b';
      c.fillRect(-10.5 + recoil * 0.4, -8.2, 15, 1.4);
      c.fillStyle = metal(c, -13.0, -7.8, '#2f343d');
      rr(c, -9.5 + recoil * 0.4, mk2 ? -13.4 : -12.2, mk2 ? 11.4 : 9.6, mk2 ? 5.2 : 4.4, 1.2);
      c.fillStyle = '#191c22';
      rr(c, (mk2 ? 1.0 : -0.4) + recoil * 0.4, -12.8, 2.4, 5.4, 0.6);
      c.fillStyle = mk3 ? 'rgba(255,80,80,0.95)' : 'rgba(90,230,150,0.85)';
      c.fillRect((mk2 ? 2.6 : 1.2) + recoil * 0.4, -11.9, 0.9, 3.4);
      if (mk3) {
        c.strokeStyle = 'rgba(255,60,60,0.38)';
        c.lineWidth = 0.8;
        line(c, 3.5 + recoil * 0.4, -10.2, 42, -10.2);
      }

      const topY = mk2 ? -17.2 : -15.0;
      c.fillStyle = '#222619';
      poly(c, [1.2, topY, 9.8, topY + 2.0, 14.2, 11.8, 6.0, 13.6]);
      c.fillStyle = vgrad(c, topY, 13, [
        [0, OD_LIGHT],
        [0.45, OD],
        [1, OD_DARK],
      ]);
      poly(c, [2.0, topY + 0.7, 9.0, topY + 2.5, 13.2, 11.0, 6.5, 12.6]);
      if (mk2) {
        c.fillStyle = '#363d47';
        poly(c, [1.6, topY + 0.4, 9.4, topY + 2.2, 12.8, topY - 0.8, 5.2, topY - 2.2]);
      }
      if (mk3) {
        c.fillStyle = GOLD;
        poly(c, [3.6, -12.2, 10.0, -10.6, 10.6, -8.4, 4.2, -10.0]);
      }
      c.strokeStyle = 'rgba(235,240,210,0.34)';
      c.lineWidth = 1.0;
      line(c, 2.4, topY + 1.0, 6.8, 12.0);
      rivet(c, 4.2, -11.5, 0.55);
      rivet(c, 6.4, -1.0, 0.55);
      rivet(c, 8.4, 9.6, 0.55);

      if (flash > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        const tipX = mk3 ? 38.5 : 35.5;
        const gunGlow = glowSprite('rgba(255,245,200,0.95)', 'rgba(255,180,75,0.6)', 'rgba(255,110,30,0)', 48);
        for (const by of barrelYs) {
          c.drawImage(gunGlow, tipX - 13, by - 15, 30, 30);
          c.fillStyle = 'rgba(255,225,135,0.95)';
          poly(c, [tipX, by - 4.0, tipX + 16, by, tipX, by + 4.0, tipX + 4, by]);
          c.fillStyle = 'rgba(255,255,245,0.98)';
          poly(c, [tipX, by - 2.0, tipX + 9.5, by, tipX, by + 2.0, tipX + 2.5, by]);
        }
        c.restore();
      }
      break;
    }

    case 'frost': {
      groundShadow(c, mk3 ? 20 : 16, 6.8, 1.5);
      const pulse = 0.55 + Math.sin(time * 3.2) * 0.2 + (flash > 0 ? 0.55 : 0);

      c.save();
      c.globalCompositeOperation = 'lighter';
      const auraR = mk3 ? 38 : mk2 ? 33 : 28;
      const auraSp = glowSprite('rgba(120,225,255,0.34)', 'rgba(90,205,255,0.14)', 'rgba(80,190,255,0)', 48);
      c.globalAlpha = Math.min(1, pulse * (mk3 ? 1.15 : 0.85));
      c.drawImage(auraSp, -auraR, -34 - auraR, auraR * 2, auraR * 2);
      c.globalAlpha = 1;
      c.restore();

      if (mk2) {
        for (const side of [-1, 1]) {
          const sx = side * 13.6;
          c.strokeStyle = '#5f6978';
          c.lineWidth = 2.0;
          line(c, side * 9.5, -36, sx, -34);
          line(c, side * 9.5, -16, sx, -18);
          c.fillStyle = hgrad(c, sx - 3.6, sx + 3.6, [
            [0, '#2c343e'],
            [0.4, '#b8c8d8'],
            [1, '#232a33'],
          ]);
          rr(c, sx - 3.4, -37.5, 6.8, 22.0, 3.0);
          c.fillStyle = `rgba(95,225,255,${0.7 + pulse * 0.25})`;
          rr(c, sx - 1.5, -31.5, 3.0, 10.5, 1.2);
        }
      }

      c.fillStyle = '#1b1f25';
      ellipse(c, 0, -1.2, mk2 ? 15.2 : 13.5, 4.8);
      c.fillStyle = hgrad(c, -14, 14, [
        [0, '#363d47'],
        [0.35, '#9aa6b4'],
        [0.65, '#687382'],
        [1, '#2a3038'],
      ]);
      ellipse(c, 0, -2.5, mk2 ? 14.2 : 12.6, 4.1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        rivet(c, Math.cos(a) * 10.6, -2.3 + Math.sin(a) * 3.1, 0.58);
      }

      c.fillStyle = hgrad(c, -10.5, 10.5, [
        [0, '#39424d'],
        [0.24, '#9aa7b5'],
        [0.44, '#d9e3ec'],
        [0.68, '#7c8896'],
        [1, '#2e353f'],
      ]);
      rr(c, -10.2, -52, 20.4, 50, 7.5);

      for (const bandY of [-44, -20.5]) {
        c.fillStyle = hgrad(c, -11, 11, [
          [0, '#22272f'],
          [0.35, '#67717f'],
          [0.65, '#434b56'],
          [1, '#1b1f26'],
        ]);
        rr(c, -11.0, bandY, 22.0, 3.2, 0.8);
        if (mk3) {
          c.fillStyle = GOLD;
          c.fillRect(-10.8, bandY + 1.1, 21.6, 0.9);
        }
        rivet(c, -7.8, bandY + 1.6, 0.48);
        rivet(c, 0, bandY + 1.6, 0.48);
        rivet(c, 7.8, bandY + 1.6, 0.48);
      }

      c.fillStyle = '#252c35';
      rr(c, -6.4, -39.2, 12.8, 17.4, 3.0);
      c.fillStyle = '#071f2e';
      rr(c, -5.2, -38.0, 10.4, 15.0, 2.2);

      const liqGrad = vgrad(c, -37, -23, [
        [0, `rgba(175,248,255,${0.82 + pulse * 0.18})`],
        [0.5, `rgba(52,195,250,${0.88 + pulse * 0.12})`],
        [1, 'rgba(18,110,175,0.95)'],
      ]);
      c.fillStyle = liqGrad;
      const lvlOffset = Math.sin(time * 2.4) * 0.9;
      rr(c, -4.6, -35.8 + lvlOffset, 9.2, 12.4 - lvlOffset, 1.8);

      c.fillStyle = 'rgba(220,250,255,0.8)';
      for (let i = 0; i < (mk3 ? 6 : 4); i++) {
        const bx = -2.8 + ((i * 2.1) % 5.8);
        const by = -24.2 - ((time * (mk3 ? 11 : 7) + i * 2.5) % 10.5);
        circle(c, bx, by, 0.65 + (i % 2) * 0.35);
      }
      c.fillStyle = 'rgba(255,255,255,0.45)';
      rr(c, -4.1, -37.2, 1.35, 13.0, 0.6);

      const vx = mk2 ? 17.2 : 10.0;
      c.fillStyle = '#38404a';
      c.fillRect(vx, -25.4, 2.2, 2.2);
      c.fillStyle = '#b9332b';
      ellipse(c, vx + 2.8, -24.3, 1.4, 2.9);

      c.fillStyle = 'rgba(215,242,255,0.85)';
      poly(c, [
        -10.3, -16.8, -7.2, -13.8, -4.4, -17.0, -1.2, -13.2,
        2.0, -16.6, 5.2, -13.6, 8.2, -16.8, 10.3, -15.4,
        10.3, -4.0, -10.3, -4.0,
      ]);

      c.fillStyle = hgrad(c, -4, 4, [
        [0, '#353c46'],
        [0.45, '#b8c3d0'],
        [1, '#262b33'],
      ]);
      c.fillRect(-3.4, -56.5, 6.8, 5.2);

      if (mk2) {
        c.strokeStyle = '#9fe7ff';
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(0, -56.5, 9.8, 2.2, 0, 0, Math.PI * 2);
        c.stroke();
      }

      c.fillStyle = hgrad(c, -12, 12, [
        [0, '#3b434e'],
        [0.38, '#cdd8e2'],
        [0.72, '#7d8896'],
        [1, '#2a3038'],
      ]);
      const dishW = mk3 ? 13.4 : 11.2;
      poly(c, [-dishW, -59.5, dishW, -59.5, 5.8, -55.2, -5.8, -55.2]);
      ellipse(c, 0, -59.5, dishW, 2.6);

      if (mk3) {
        for (const side of [-1, 1]) {
          const fy = -63.5 + Math.sin(time * 4 + side) * 1.4;
          c.fillStyle = 'rgba(165,242,255,0.92)';
          poly(c, [side * 12.2, fy - 4.5, side * 15.6, fy, side * 12.2, fy + 4.5, side * 9.8, fy]);
        }
      }

      c.save();
      c.globalCompositeOperation = 'lighter';
      const dr = mk3 ? 19 : 14;
      const dishSp = glowSprite('rgba(225,254,255,0.95)', 'rgba(95,225,255,0.52)', 'rgba(60,190,255,0)', 48);
      c.globalAlpha = Math.min(1, pulse + 0.2);
      c.drawImage(dishSp, -dr, -61.0 - dr, dr * 2, dr * 2);
      c.globalAlpha = 1;
      c.restore();
      break;
    }

    case 'mortar': {
      groundShadow(c, mk3 ? 23 : 19, 7.0, 2);

      c.fillStyle = '#1b1f25';
      poly(c, [-18, -1, -7, -6.4, 6, -1.5, -5.5, 4.4]);
      c.fillStyle = vgrad(c, -6, 4, [
        [0, '#6a7380'],
        [0.5, '#464d57'],
        [1, '#262a31'],
      ]);
      poly(c, [-17, -2.2, -7, -7.0, 5.0, -2.4, -5.2, 2.8]);
      c.fillStyle = '#242830';
      ellipse(c, -6.4, -2.6, 3.8, 1.8);

      if (mk3) {
        c.fillStyle = '#252a33';
        rr(c, -21.5, -18.5, 9.6, 15.2, 1.4);
        for (let s = 0; s < 3; s++) {
          const sx = -19.6 + s * 2.8;
          c.fillStyle = OD_LIGHT;
          rr(c, sx, -16.8, 2.0, 9.8, 0.9);
          c.fillStyle = GOLD;
          c.fillRect(sx, -15.0, 2.0, 1.4);
          c.fillStyle = '#d4dbe4';
          circle(c, sx + 1.0, -17.0, 0.95);
        }
        c.fillStyle = '#474f5c';
        c.fillRect(-22.0, -10.5, 10.6, 1.8);
      }

      c.strokeStyle = '#181b20';
      c.lineWidth = mk2 ? 3.4 : 3.0;
      line(c, 8.2, -26.5, 15.6, 0.5);
      line(c, 8.2, -26.5, 3.2, 1.8);
      c.strokeStyle = '#5f6875';
      c.lineWidth = 1.7;
      line(c, 8.2, -26.5, 15.6, 0.5);
      line(c, 8.2, -26.5, 3.2, 1.8);

      c.strokeStyle = '#383e47';
      c.lineWidth = 1.4;
      line(c, 5.4, -10.5, 12.6, -11.5);
      c.fillStyle = '#2c3139';
      rr(c, 4.8, -28.6, 6.2, 3.4, 0.9);
      c.fillStyle = '#252930';
      ellipse(c, 3.2, 2.2, 2.4, 0.9);
      ellipse(c, 15.6, 0.9, 2.4, 0.9);

      if (mk2) {
        c.fillStyle = vgrad(c, -28, -8, [
          [0, OD_LIGHT],
          [0.5, OD],
          [1, OD_DARK],
        ]);
        poly(c, [9.2, -27.0, 15.8, -25.0, 18.2, -9.2, 11.4, -10.8]);
        if (mk3) {
          c.fillStyle = GOLD;
          poly(c, [10.4, -23.0, 15.6, -21.4, 16.0, -19.2, 10.8, -20.8]);
        }
        rivet(c, 11.4, -24.5, 0.55);
        rivet(c, 13.0, -12.6, 0.55);
      }

      const kick = flash > 0 ? -2.4 : 0;
      c.save();
      c.translate(-5.8, -3.5);
      c.rotate(-1.02);

      if (mk2) {
        c.fillStyle = metal(c, -8.5, -5.2, '#4d5563');
        rr(c, 4.0 + kick * 0.4, -8.2, 20.5, 2.8, 0.8);
        c.fillStyle = '#b4becb';
        c.fillRect(24.0 + kick * 0.4, -7.4, 5.5, 1.2);
      }

      c.fillStyle = metal(c, -5.2, 5.2, '#3a4048');
      rr(c, -2.5 + kick, -5.0, 7.5, 10.0, 2.2);

      const halfW = mk3 ? 6.2 : 5.2;
      c.fillStyle = vgrad(c, -halfW, halfW, [
        [0, OD_LIGHT],
        [0.32, '#8b976b'],
        [0.62, OD],
        [1, OD_DARK],
      ]);
      rr(c, 3.5 + kick, -halfW, mk3 ? 38.5 : 36.0, halfW * 2, 1.8);

      if (mk3) {
        c.fillStyle = '#2d333c';
        for (let fx = 10; fx <= 18; fx += 2.6) {
          c.fillRect(fx + kick, -halfW - 1.0, 1.4, halfW * 2 + 2.0);
        }
      }

      c.fillStyle = metal(c, -halfW - 0.8, halfW + 0.8, '#363c44');
      rr(c, 20.5 + kick, -halfW - 0.8, 4.6, halfW * 2 + 1.6, 0.9);

      c.fillStyle = mk3 ? GOLD : '#c9be62';
      c.fillRect(32.5 + kick, -halfW + 0.2, 2.8, halfW * 2 - 0.4);
      if (mk3) c.fillRect(28.5 + kick, -halfW + 0.2, 1.8, halfW * 2 - 0.4);

      c.fillStyle = metal(c, -halfW - 1.0, halfW + 1.0, '#2d323a');
      rr(c, (mk3 ? 39.8 : 37.8) + kick, -halfW - 1.0, 6.2, halfW * 2 + 2.0, 1.3);
      c.fillStyle = '#111317';
      ellipse(c, (mk3 ? 45.6 : 43.2) + kick, 0, 1.6, halfW - 0.4);
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.fillRect(5.0 + kick, -halfW + 1.3, 31.0, 1.3);
      c.restore();

      c.fillStyle = '#20242b';
      rr(c, -4.6, -34.2, mk2 ? 7.2 : 5.8, 6.6, 1.1);
      c.fillStyle = '#4e5663';
      rr(c, -3.4, -37.8, mk2 ? 4.8 : 3.6, 4.0, 0.9);
      c.fillStyle = '#6cf08a';
      circle(c, -1.0, -35.8, mk2 ? 1.3 : 1.05);

      if (flash > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        const br = mk3 ? 24 : 18;
        const mGlow = glowSprite('rgba(255,248,215,0.98)', 'rgba(255,175,70,0.72)', 'rgba(255,95,20,0)', 48);
        c.drawImage(mGlow, 19 - br, -47 - br, br * 2, br * 2);
        c.restore();
      }
      break;
    }

    case 'tesla': {
      pedestal(c, true, level);

      if (mk2) {
        for (const side of [-1, 1]) {
          const px = side * 12.2;
          c.strokeStyle = '#3b424d';
          c.lineWidth = 2.0;
          line(c, side * 7.5, -24, px, -26);
          c.fillStyle = hgrad(c, px - 2.6, px + 2.6, [
            [0, '#5c2a0e'],
            [0.45, '#f0a25a'],
            [1, '#471e09'],
          ]);
          rr(c, px - 2.4, -40.5, 4.8, 15.5, 1.2);
          c.fillStyle = '#a8b7c9';
          circle(c, px, -41.5, 2.4);
          if (mk3) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = 'rgba(130,210,255,0.75)';
            circle(c, px, -41.5, 4.5);
            c.restore();
          }
        }
      }

      for (let i = 0; i < 4; i++) {
        const iy = -27.2 - i * 3.1;
        c.fillStyle = hgrad(c, -8.5, 8.5, [
          [0, '#4d3b2c'],
          [0.32, '#cfa87e'],
          [0.52, '#ebd1b0'],
          [0.78, '#8a6849'],
          [1, '#3b2c20'],
        ]);
        ellipse(c, 0, iy, 7.2 - i * 0.2, 2.0);
      }

      c.fillStyle = hgrad(c, -6.8, 6.8, [
        [0, '#5c2a0e'],
        [0.26, '#d97e38'],
        [0.46, '#ffbe7d'],
        [0.72, '#b55a1e'],
        [1, '#471e09'],
      ]);
      rr(c, -6.4, -49.2, 12.8, 11.4, 1.2);
      c.strokeStyle = 'rgba(62,22,5,0.68)';
      c.lineWidth = 0.65;
      for (let wy = -48.2; wy <= -38.4; wy += 1.25) line(c, -6.3, wy, 6.3, wy + 0.35);

      for (let i = 0; i < 4; i++) {
        const iy = -51.4 - i * 2.9;
        c.fillStyle = hgrad(c, -8, 8, [
          [0, '#4d3b2c'],
          [0.34, '#d1ab81'],
          [0.54, '#ecd3b3'],
          [0.78, '#8a6849'],
          [1, '#3b2c20'],
        ]);
        ellipse(c, 0, iy, 6.6, 1.9);
      }

      if (mk2) {
        c.fillStyle = hgrad(c, -11, 11, [
          [0, '#38414e'],
          [0.45, '#dbe6f2'],
          [1, '#2a313b'],
        ]);
        ellipse(c, 0, -58.2, 10.6, 2.8);
      }

      const torW = mk3 ? 15.2 : 13.2;
      c.fillStyle = hgrad(c, -torW, torW, [
        [0, '#38414e'],
        [0.25, '#9fb0c4'],
        [0.46, '#eef6ff'],
        [0.72, '#6f7e91'],
        [1, '#2a313b'],
      ]);
      ellipse(c, 0, -64.2, torW, 4.8);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      ellipse(c, -1.5, -65.6, torW * 0.58, 1.4);
      c.fillStyle = '#252c36';
      ellipse(c, 0, -64.4, 4.2, 1.3);

      if (mk3) {
        c.fillStyle = GOLD;
        rr(c, -2.0, -71.5, 4.0, 6.5, 1.0);
        c.fillStyle = '#e8f6ff';
        circle(c, 0, -72.8, 2.2);
      }

      const glow = flash > 0 ? 0.9 : (mk3 ? 0.52 : 0.34) + Math.sin(time * 9) * 0.1;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const corR = flash > 0 ? 25 : mk3 ? 21 : 16;
      const corSp = glowSprite(
        'rgba(195,235,255,0.9)',
        mk3 ? 'rgba(115,135,255,0.55)' : 'rgba(75,165,255,0.5)',
        'rgba(40,120,255,0)',
        48
      );
      c.globalAlpha = Math.min(1, glow);
      c.drawImage(corSp, -corR, -66.5 - corR, corR * 2, corR * 2);
      c.globalAlpha = 1;

      const arcCount = (flash > 0 ? 3 : 2) + (mk3 ? 2 : mk2 ? 1 : 0);
      for (let a = 0; a < arcCount; a++) {
        const seed = Math.floor(time * 18) + a * 19;
        c.strokeStyle = a % 2 === 0 ? 'rgba(230,248,255,0.96)' : mk3 ? 'rgba(155,175,255,0.9)' : 'rgba(105,195,255,0.85)';
        c.lineWidth = a === 0 ? 1.3 : 0.9;
        c.beginPath();
        const startX = -11 + (a * 22) / Math.max(1, arcCount - 1);
        c.moveTo(startX, -65.5);
        for (let s = 1; s <= 5; s++) {
          const px = startX + s * (a % 2 === 0 ? 3.8 : -3.4) + Math.sin(seed * 3.1 + s * 4.7) * 3.8;
          const py = -67.0 - Math.sin((s / 5) * Math.PI) * (flash > 0 || mk3 ? 11.5 : 7.5) + Math.cos(seed * 2.3 + s * 5.1) * 2.4;
          c.lineTo(px, py);
        }
        c.stroke();
      }
      c.restore();
      break;
    }

    case 'flame': {
      pedestal(c, true, level);

      c.fillStyle = hgrad(c, -6, 6, [
        [0, '#2a2f38'],
        [0.4, '#7d8694'],
        [1, '#20242b'],
      ]);
      poly(c, [-5.2, -24.5, 4.8, -24.5, 3.2, -32.2, -4.6, -32.2]);

      c.translate(0, -31.5);
      c.rotate(angle * 0.85);

      c.strokeStyle = '#181b21';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(-16.5, 6.5);
      c.quadraticCurveTo(-11.0, 14.2, -3.5, 4.2);
      c.stroke();
      c.strokeStyle = '#7c8594';
      c.lineWidth = 1.1;
      c.stroke();

      if (mk2) {
        c.fillStyle = hgrad(c, -26, -19, [
          [0, '#591a16'],
          [0.4, '#d95438'],
          [1, '#3d110e'],
        ]);
        rr(c, -25.2, -12.6, 6.8, 19.6, 3.0);
      }
      c.fillStyle = hgrad(c, -21, -13, [
        [0, '#591a16'],
        [0.35, '#c94538'],
        [0.68, '#962c24'],
        [1, '#42120f'],
      ]);
      rr(c, -20.8, -11.4, 7.6, 18.6, 3.4);

      c.fillStyle = hgrad(c, -15, -7, [
        [0, '#2c3320'],
        [0.35, '#7c8a5a'],
        [0.68, '#545e3c'],
        [1, '#23281a'],
      ]);
      rr(c, -14.8, -11.4, 7.8, 18.6, 3.4);

      c.fillStyle = '#383f4a';
      rr(c, mk2 ? -25.8 : -21.4, -7.8, mk2 ? 19.2 : 14.8, 2.1, 0.5);
      rr(c, mk2 ? -25.8 : -21.4, 1.6, mk2 ? 19.2 : 14.8, 2.1, 0.5);
      c.fillStyle = '#cfa042';
      rr(c, -18.4, -14.0, 9.4, 2.6, 0.7);
      c.fillStyle = '#252a32';
      c.fillRect(-19.2, -15.2, 3.4, 1.2);
      c.fillRect(-12.6, -15.2, 3.4, 1.2);

      c.fillStyle = '#1d2128';
      circle(c, -11.0, -2.6, 3.1);
      c.fillStyle = '#e5ebf2';
      circle(c, -11.0, -2.6, 2.35);
      c.strokeStyle = '#c42e26';
      c.lineWidth = 0.85;
      line(c, -11.0, -2.6, -9.6, -3.9);

      c.fillStyle = metal(c, -7, 5, '#3b424d');
      rr(c, -7.5, -6.2, 16.5, 10.6, 1.5);
      if (mk3) {
        c.fillStyle = 'rgba(255,130,35,0.88)';
        for (let vx = -5.5; vx <= 1.5; vx += 2.6) rr(c, vx, -4.4, 1.6, 3.4, 0.5);
      }
      rivet(c, -2.5, 1.8, 1.1);

      const nozzleYs = mk3 ? [-4.8, -0.8, 3.2] : mk2 ? [-3.4, 1.8] : [-0.8];
      for (const ny of nozzleYs) {
        c.fillStyle = metal(c, ny - 1.8, ny + 1.8, '#464e5b');
        rr(c, 8.5, ny - 1.7, mk3 ? 19.5 : 17.5, 3.4, 0.85);
        c.fillStyle = '#111419';
        for (let hx = 11.2; hx < (mk3 ? 25.5 : 23.5); hx += 2.6) {
          circle(c, hx, ny - 0.55, 0.52);
          circle(c, hx + 1.2, ny + 0.6, 0.52);
        }
        const tipX = mk3 ? 26.5 : 24.5;
        c.fillStyle = hgrad(c, tipX, tipX + 8, [
          [0, '#44507a'],
          [0.45, mk3 ? GOLD : '#b8763e'],
          [1, '#7a4822'],
        ]);
        rr(c, tipX, ny - 2.0, 7.6, 4.0, 0.8);
        c.fillStyle = '#12151a';
        circle(c, tipX + 3.0, ny, 0.65);
        circle(c, tipX + 5.6, ny, 0.65);
      }

      const pilotX = mk3 ? 34.8 : 32.8;
      c.strokeStyle = '#b88b3a';
      c.lineWidth = 1.15;
      c.beginPath();
      c.moveTo(18.0, 4.8);
      c.lineTo(pilotX - 3.0, 5.6);
      c.lineTo(pilotX, 3.2);
      c.stroke();

      const sTop = mk2 ? -16.8 : -14.8;
      c.fillStyle = '#222619';
      poly(c, [0.8, sTop, 8.6, sTop + 1.8, 13.0, 10.6, 5.8, 12.2]);
      c.fillStyle = vgrad(c, sTop, 12, [
        [0, OD_LIGHT],
        [0.48, OD],
        [1, OD_DARK],
      ]);
      poly(c, [1.5, sTop + 0.6, 7.8, sTop + 2.2, 12.0, 9.8, 6.2, 11.2]);
      if (mk3) {
        c.fillStyle = GOLD;
        poly(c, [3.2, -12.6, 9.2, -11.0, 9.8, -8.8, 3.8, -10.4]);
      }
      c.strokeStyle = 'rgba(235,240,210,0.34)';
      c.lineWidth = 0.95;
      line(c, 1.8, sTop + 1.0, 6.4, 10.6);
      rivet(c, 3.8, -10.8, 0.52);
      rivet(c, 7.8, 8.6, 0.52);

      const flick = Math.sin(time * 22) * 1.1;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const pr = mk3 ? 10 : 7.5;
      const pSp = glowSprite(
        mk3 ? 'rgba(220,245,255,0.98)' : 'rgba(255,245,190,0.95)',
        'rgba(255,135,35,0.68)',
        'rgba(255,70,10,0)',
        48
      );
      c.drawImage(pSp, pilotX + 1.5 - pr, 0.5 - pr, pr * 2, pr * 2);
      c.fillStyle = 'rgba(255,145,40,0.92)';
      poly(c, [pilotX, 2.8, pilotX + 2.4 + flick * 0.5, -5.8 - flick * 0.4, pilotX + 4.4, 2.2]);
      c.fillStyle = 'rgba(105,215,255,0.96)';
      circle(c, pilotX + 0.8, 2.0, mk3 ? 1.7 : 1.35);

      if (flash > 0) {
        const jetLen = (mk3 ? 36 : 28) + Math.sin(time * 40) * 5;
        const jg = c.createRadialGradient(pilotX, -0.5, 2, pilotX + 12, -0.5, jetLen);
        jg.addColorStop(0, 'rgba(255,252,225,0.98)');
        jg.addColorStop(0.35, 'rgba(255,165,45,0.88)');
        jg.addColorStop(0.75, 'rgba(235,65,15,0.48)');
        jg.addColorStop(1, 'rgba(180,25,0,0)');
        c.fillStyle = jg;
        poly(c, [pilotX - 2, -4.0, pilotX + jetLen, -12.5, pilotX + 2 + jetLen, 0, pilotX + jetLen, 11.5, pilotX - 2, 4.0]);
      }
      c.restore();
      break;
    }

    case 'missile': {
      pedestal(c, true, level);

      c.fillStyle = '#2d333d';
      rr(c, 5.2, -31.8, 5.4, 5.4, 1.0);
      c.fillStyle = vgrad(c, -41, -29, [
        [0, '#8d996d'],
        [0.5, OD],
        [1, OD_DARK],
      ]);
      ellipse(c, 12.6, -34.6, 4.6, 6.2);
      c.fillStyle = '#262b33';
      ellipse(c, 13.4, -34.6, 3.4, 4.8);
      c.save();
      c.globalCompositeOperation = 'lighter';
      const rSp = glowSprite('rgba(165,255,185,0.98)', 'rgba(55,235,110,0.55)', 'rgba(30,190,80,0)', 32);
      c.drawImage(rSp, 16.2 - 5.2, -34.6 - 5.2, 10.4, 10.4);
      c.restore();
      c.fillStyle = '#9effb3';
      circle(c, 16.0, -34.6, 1.35);

      c.fillStyle = hgrad(c, -10, 8, [
        [0, '#2a2f38'],
        [0.4, '#7d8694'],
        [1, '#20242b'],
      ]);
      poly(c, [-6.5, -24.5, 5.5, -24.5, 3.0, -34.0, -9.2, -34.0]);

      c.save();
      c.translate(-1.5, -42.5);
      c.rotate(-0.34 + angle * 0.42);

      const podH = mk3 ? 25.0 : mk2 ? 20.6 : 16.4;
      const podTop = -podH / 2;

      if (mk3) {
        c.fillStyle = '#38404d';
        rr(c, -6.0, podTop - 5.2, 4.2, 5.2, 0.8);
        c.fillStyle = GOLD;
        rr(c, -12.5, podTop - 7.6, 17.5, 2.8, 0.9);
        c.fillStyle = '#6cf08a';
        circle(c, 5.2, podTop - 6.2, 1.1);
      }

      c.fillStyle = vgrad(c, podTop, podTop + podH, [
        [0, OD_LIGHT],
        [0.42, OD],
        [1, OD_DARK],
      ]);
      rr(c, -21.5, podTop, 37.5, podH, 2.2);

      c.fillStyle = metal(c, podTop - 0.6, podTop + podH + 0.6, '#4c5461');
      rr(c, -14.2, podTop - 0.6, 3.4, podH + 1.2, 0.7);
      rr(c, -0.8, podTop - 0.6, 3.4, podH + 1.2, 0.7);
      if (mk3) {
        c.fillStyle = GOLD;
        c.fillRect(-13.2, podTop, 1.4, podH);
        c.fillRect(0.2, podTop, 1.4, podH);
      }

      c.fillStyle = '#20242b';
      rr(c, -20.2, podTop + 3.4, 5.0, podH - 6.8, 0.8);
      c.strokeStyle = '#535b68';
      c.lineWidth = 0.8;
      for (let ly = podTop + 5.2; ly <= podTop + podH - 4.8; ly += 2.4) line(c, -19.4, ly, -16.0, ly);

      c.fillStyle = metal(c, podTop - 0.8, podTop + podH + 0.8, '#5a6370');
      rr(c, 12.2, podTop - 0.8, 9.8, podH + 1.6, 2.0);
      c.fillStyle = '#14171c';
      rr(c, 13.6, podTop + 1.0, 7.2, podH - 2.0, 1.2);

      const rowYs = mk3 ? [-7.2, 0.0, 7.2] : mk2 ? [-5.0, 4.2] : [-3.4, 3.4];
      const colXs = mk3 ? [14.8, 17.6, 20.2] : mk2 ? [15.4, 18.6] : [16.8];
      for (const my of rowYs) {
        for (const mx of colXs) {
          c.fillStyle = '#4a525f';
          circle(c, mx, my, mk3 ? 1.8 : 2.1);
          c.fillStyle = '#cf342b';
          poly(c, [mx, my - 1.6, mx + 3.6, my, mx, my + 1.6]);
          c.fillStyle = 'rgba(255,210,190,0.55)';
          circle(c, mx + 1.1, my - 0.45, 0.5);
        }
      }

      c.fillStyle = metal(c, -3, 14, '#565e6b');
      rr(c, -7.8, -2.5, 5.2, 15.2, 1.8);
      rivet(c, -5.2, 0.2, 1.4);

      if (flash > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        const fr = mk3 ? 23 : 18;
        const fSp = glowSprite('rgba(255,248,210,0.98)', 'rgba(255,160,55,0.75)', 'rgba(255,80,15,0)', 48);
        c.drawImage(fSp, 26 - fr, -fr, fr * 2, fr * 2);
        const bSp = glowSprite('rgba(255,210,130,0.88)', 'rgba(255,140,40,0.35)', 'rgba(255,100,20,0)', 32);
        c.drawImage(bSp, -24 - 14, -14, 28, 28);
        c.restore();
      }
      c.restore();
      break;
    }

    default: {
      // Laser turret
      pedestal(c, true, level);
      c.fillStyle = hgrad(c, -7, 7, [
        [0, '#2c313a'],
        [0.4, '#929ca9'],
        [0.75, '#555d69'],
        [1, '#23272e'],
      ]);
      poly(c, [-5.5, -24.5, 4.5, -24.5, 2.2, -33.5, -5.8, -32.2]);
      rivet(c, -2.0, -30.5, 1.15);

      c.translate(0, -33);
      c.rotate(angle);

      const finCount = mk2 ? 7 : 5;
      for (let i = 0; i < finCount; i++) {
        const fx = (mk2 ? -22.5 : -19.5) + i * 2.2;
        c.fillStyle = '#1c2026';
        rr(c, fx, -9.2, 1.6, 16.4, 0.4);
        c.fillStyle = mk3 ? 'rgba(255,95,85,0.45)' : 'rgba(255,255,255,0.16)';
        c.fillRect(fx + 0.25, -8.5, 0.45, 15.0);
      }

      c.fillStyle = vgrad(c, -9, 7, [
        [0, '#eef2f6'],
        [0.32, '#bcc4cf'],
        [0.68, '#6f7885'],
        [1, '#313640'],
      ]);
      c.beginPath();
      c.moveTo(-8.2, -8.6);
      c.lineTo(6.8, -7.4);
      c.quadraticCurveTo(13.5, -6.2, 14.0, -1.0);
      c.quadraticCurveTo(13.6, 4.6, 8.2, 5.4);
      c.lineTo(-8.2, 6.4);
      c.closePath();
      c.fill();

      if (mk2) {
        c.fillStyle = '#252a33';
        rr(c, -4.5, -12.6, 11.2, 4.4, 1.2);
        c.fillStyle = '#ff4b55';
        circle(c, 6.2, -10.4, 1.4);
      }

      c.fillStyle = '#252a33';
      rr(c, -7.2, 1.8, 16.5, 4.4, 1.0);
      c.fillStyle = '#474f5c';
      for (let rx = -5.5; rx <= 6.5; rx += 2.4) c.fillRect(rx, 4.6, 1.3, 1.5);

      if (mk3) {
        c.fillStyle = GOLD;
        poly(c, [-6.0, -4.8, 9.0, -4.4, 9.8, -3.0, -5.2, -3.4]);
        for (let ci = 0; ci < 3; ci++) {
          c.fillStyle = 'rgba(255,85,85,0.92)';
          rr(c, -5.2 + ci * 4.4, -1.2, 3.2, 2.4, 0.7);
        }
      } else {
        c.fillStyle = shade('#e5484d', -25);
        poly(c, [-5.5, -0.8, 10.5, -0.8, 12.2, 1.2, -4.0, 1.2]);
        c.fillStyle = 'rgba(255,140,145,0.45)';
        c.fillRect(-4.5, -0.6, 14.2, 0.5);
      }

      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fillRect(-6.8, -7.7, 13.5, 0.9);

      c.fillStyle = metal(c, -4.4, 4.0, '#2d323c');
      rr(c, 11.8, -4.3, mk3 ? 16.5 : 13.2, 8.2, 1.5);
      c.fillStyle = '#181b21';
      c.fillRect(14.6, -4.3, 1.2, 8.2);
      c.fillRect(18.0, -4.3, 1.2, 8.2);

      if (mk2) {
        c.fillStyle = '#535c6b';
        rr(c, 14.0, -6.2, mk3 ? 16.5 : 13.5, 2.0, 0.6);
        rr(c, 14.0, 3.8, mk3 ? 16.5 : 13.5, 2.0, 0.6);
      }

      const tipX = mk3 ? 28.4 : 25.0;
      c.fillStyle = '#15181e';
      ellipse(c, tipX, -0.2, 1.8, 3.8);

      const charge = flash > 0 ? 1.0 : (mk3 ? 0.75 : 0.55) + Math.sin(time * 10) * 0.14;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const glowR = flash > 0 ? (mk3 ? 18 : 13) : (mk3 ? 10.5 : 7.5) + Math.sin(time * 10) * 1.1;
      const lensSp = glowSprite('rgba(255,225,225,0.98)', 'rgba(255,55,65,0.78)', 'rgba(255,20,30,0)', 48);
      c.globalAlpha = charge;
      c.drawImage(lensSp, tipX + 0.2 - glowR, -0.2 - glowR, glowR * 2, glowR * 2);
      c.globalAlpha = 1;
      c.restore();

      c.fillStyle = '#ff9ea3';
      ellipse(c, tipX + 0.1, -0.2, 1.2, 2.4);
      break;
    }
  }

  c.restore();

  // Level indicator pips
  for (let i = 0; i < level; i++) {
    const px = x - (level - 1) * 2.5 + i * 5;
    c.fillStyle = 'rgba(0,0,0,0.65)';
    circle(c, px, y + 9.4, 2.0);
    c.fillStyle = '#ffc94a';
    circle(c, px, y + 9, 1.65);
    c.fillStyle = 'rgba(255,255,230,0.65)';
    circle(c, px - 0.45, y + 8.55, 0.55);
  }
}

export function drawTrap(c: Ctx, id: TrapId | 'barbed_wire' | 'minefield' | 'fire_trench', x: number, y: number, time: number) {
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  switch (id) {
    case 'wire':
    case 'barbed_wire': {
      c.fillStyle = '#23201c';
      ellipse(c, 0, 2, 24, 6);
      c.fillStyle = '#38322a';
      ellipse(c, 0, 0.8, 21, 4.4);
      for (const px of [-13, 0, 13]) {
        c.strokeStyle = '#1b1714';
        c.lineWidth = 3.0;
        line(c, px - 4.5, 2, px + 4.5, -13);
        line(c, px + 4.5, 2, px - 4.5, -13);
        c.strokeStyle = '#5c4b3f';
        c.lineWidth = 1.6;
        line(c, px - 4.5, 2, px + 4.5, -13);
        line(c, px + 4.5, 2, px - 4.5, -13);
      }
      for (let i = -16; i <= 16; i += 4.5) {
        c.strokeStyle = 'rgba(18,20,24,0.85)';
        c.lineWidth = 1.8;
        c.beginPath();
        c.ellipse(i, -6.5, 5.2, 7.2, 0.25, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = '#8b939e';
        c.lineWidth = 0.85;
        c.beginPath();
        c.ellipse(i, -6.5, 5.2, 7.2, 0.25, 0, Math.PI * 2);
        c.stroke();
      }
      break;
    }

    case 'mines':
    case 'minefield': {
      c.fillStyle = '#211d19';
      ellipse(c, 0, 1.5, 25, 8.2);
      c.fillStyle = '#342d25';
      ellipse(c, 0, 0.5, 22, 6.5);
      const mines = [
        [-13, -1.5, OD],
        [-3.5, 2.8, OD],
        [6.5, -0.8, STEEL],
        [15, 1.6, STEEL],
      ] as const;
      const blink = Math.sin(time * 5) > 0.25;
      for (const [mx, my, col] of mines) {
        c.fillStyle = '#15171b';
        ellipse(c, mx, my + 0.9, 5.4, 2.8);
        c.fillStyle = metal(c, my - 2.5, my + 2.5, col);
        ellipse(c, mx, my, 5.0, 2.4);
        c.fillStyle = shade(col, -25);
        ellipse(c, mx, my - 0.5, 3.0, 1.3);
        c.fillStyle = blink ? '#ff3b3b' : '#5e1a1a';
        circle(c, mx + 2.1, my - 0.6, 0.72);
      }
      break;
    }

    case 'trench':
    case 'fire_trench': {
      c.fillStyle = '#181412';
      rr(c, -22, -4, 44, 14, 3);
      c.fillStyle = '#4c525c';
      rr(c, -20, -2.8, 40, 11.4, 2.2);
      c.fillStyle = '#120d0a';
      rr(c, -17.5, -1.2, 35, 8.2, 1.5);
      c.strokeStyle = '#36322f';
      c.lineWidth = 1.2;
      for (let gx = -14; gx <= 14; gx += 4) line(c, gx, -0.8, gx, 6.6);
      c.save();
      c.globalCompositeOperation = 'lighter';
      const flameSp = glowSprite('rgba(255,245,180,0.95)', 'rgba(255,130,30,0.72)', 'rgba(200,35,0,0)', 48);
      for (let i = 0; i < 6; i++) {
        const fx = -13 + i * 5.2 + Math.sin(time * 9 + i * 2) * 1.1;
        const fh = 11 + Math.sin(time * 13 + i * 1.9) * 3.5;
        c.drawImage(flameSp, fx - fh * 0.55, 4.5 - fh * 1.25, fh * 1.1, fh * 1.35);
      }
      c.restore();
      break;
    }
  }

  c.restore();
}
