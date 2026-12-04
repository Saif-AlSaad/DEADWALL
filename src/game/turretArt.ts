// Realistic 2D defense turret & trap art (drawn at mount point, barrel pivot ~26px up).
// Drop-in replacement matching ./data and ./gfx exports.

import type { TrapId, TurretId } from './data';
import { circle, ellipse, hgrad, line, metal, poly, rr, shade, vgrad, type Ctx } from './gfx';

const OD = '#535b3d';
const OD_DARK = '#363c27';
const OD_LIGHT = '#758059';
const STEEL = '#5a626e';
const GUNMETAL = '#343942';

function groundShadow(c: Ctx, rx: number, ry: number, oy = 1) {
  c.save();
  const g = c.createRadialGradient(0, oy, rx * 0.15, 0, oy, rx);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  ellipse(c, 0, oy, rx, ry);
  c.restore();
}

function rivet(c: Ctx, x: number, y: number, r = 0.75) {
  c.fillStyle = 'rgba(0,0,0,0.65)';
  circle(c, x + 0.25, y + 0.3, r);
  c.fillStyle = '#9aa3b0';
  circle(c, x, y, r * 0.82);
  c.fillStyle = 'rgba(255,255,255,0.45)';
  circle(c, x - r * 0.25, y - r * 0.25, r * 0.35);
}

function pedestal(c: Ctx, armoredOD = true) {
  groundShadow(c, 18, 7.5, 1.5);

  // Heavy outer steel slewing flange
  c.fillStyle = '#181b20';
  ellipse(c, 0, -1, 15.2, 6.2);
  c.fillStyle = hgrad(c, -14.5, 14.5, [
    [0, '#2e333b'],
    [0.25, '#68717e'],
    [0.48, '#8d96a4'],
    [0.72, '#4f5661'],
    [1, '#23272e'],
  ]);
  ellipse(c, 0, -2.5, 14.4, 5.4);

  // Upper flange rim
  c.fillStyle = vgrad(c, -7, 1, [
    [0, '#7c8593'],
    [0.5, '#4b525d'],
    [1, '#292d34'],
  ]);
  ellipse(c, 0, -3.5, 13.2, 4.7);

  // Perimeter mounting bolts
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const bx = Math.cos(a) * 11.4;
    const by = -3.1 + Math.sin(a) * 3.8;
    rivet(c, bx, by, 0.72);
  }

  // Lower drum collar
  c.fillStyle = hgrad(c, -10.5, 10.5, [
    [0, '#272b32'],
    [0.32, '#7d8694'],
    [0.58, '#4e5560'],
    [1, '#1e2127'],
  ]);
  c.fillRect(-10.2, -7.2, 20.4, 3.6);
  ellipse(c, 0, -3.6, 10.2, 3.3);

  // Armored cylindrical drum body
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

  // Vertical armor plate seams & subtle weathering
  c.strokeStyle = 'rgba(15,18,22,0.5)';
  c.lineWidth = 0.85;
  line(c, -3.6, -20.2, -3.6, -7.1);
  line(c, 3.6, -20.2, 3.6, -7.1);
  c.strokeStyle = 'rgba(255,255,255,0.12)';
  c.lineWidth = 0.6;
  line(c, -3.0, -20.0, -3.0, -7.3);
  line(c, 4.2, -20.0, 4.2, -7.3);

  // Drum rivets
  for (const rx of [-7.2, -1.2, 1.2, 7.2]) {
    rivet(c, rx, -18.5, 0.52);
    rivet(c, rx, -8.8, 0.52);
  }

  // Top steel slewing cap & neck
  c.fillStyle = hgrad(c, -10, 10, [
    [0, '#2a2e35'],
    [0.35, '#86909e'],
    [0.65, '#545b67'],
    [1, '#22252b'],
  ]);
  ellipse(c, 0, -20.5, 9.8, 3.1);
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
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  switch (id) {
    case 'gun': {
      pedestal(c, true);
      c.translate(2, -27);
      c.rotate(angle);

      const recoil = flash > 0 ? -1.8 : 0;
      const twin = level >= 3;

      // Support trunnion cradle
      c.fillStyle = metal(c, -2, 8, GUNMETAL);
      rr(c, -6, 0, 11, 6.5, 1.4);

      // Side-mounted olive-drab ammo can
      c.fillStyle = metal(c, 2, 13.5, OD);
      rr(c, -13, 2.2, 11.5, 10.2, 1.4);
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.lineWidth = 0.7;
      c.strokeRect(-12.6, 2.6, 10.7, 9.4);
      // Stamped X-rib & lid latch
      c.strokeStyle = 'rgba(255,255,255,0.14)';
      line(c, -11.4, 4.6, -3.2, 10.6);
      line(c, -3.2, 4.6, -11.4, 10.6);
      c.fillStyle = '#d8cb94';
      c.fillRect(-11.5, 3.6, 8.5, 1.0);

      // Curved brass linked ammo belt feeding into receiver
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

      // Heavy machine gun barrels & perforated cooling jackets
      const barrelYs = twin ? [-3.8, 1.9] : [-0.9];
      for (const by of barrelYs) {
        // Inner heavy steel barrel
        c.fillStyle = metal(c, by - 1.4, by + 1.4, '#414752');
        rr(c, 7 + recoil, by - 1.35, 27, 2.7, 0.6);
        c.fillStyle = 'rgba(255,255,255,0.18)';
        c.fillRect(8 + recoil, by - 1.05, 24, 0.55);

        // Perforated tubular cooling jacket
        c.fillStyle = metal(c, by - 2.35, by + 2.35, '#2b3038');
        rr(c, 7.5 + recoil, by - 2.3, 17.5, 4.6, 1.1);
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.fillRect(8.5 + recoil, by - 1.85, 15.5, 0.65);

        // Dual row cooling perforations
        c.fillStyle = '#111317';
        for (let hx = 9.6; hx < 23.8; hx += 2.35) {
          circle(c, hx + recoil, by - 0.75, 0.62);
          circle(c, hx + 1.1 + recoil, by + 0.78, 0.62);
        }

        // Slotted muzzle brake
        c.fillStyle = metal(c, by - 2.0, by + 2.0, '#22262d');
        rr(c, 31.8 + recoil, by - 1.95, 3.8, 3.9, 0.6);
        c.fillStyle = '#101216';
        c.fillRect(32.8 + recoil, by - 1.3, 1.5, 2.6);
      }

      // Main receiver body
      c.fillStyle = metal(c, -7.5, 6.5, '#3b414b');
      rr(c, -15 + recoil * 0.4, -6.8, 24.5, 11.2, 1.8);
      // Receiver bevel & panel grooves
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(-13.8 + recoil * 0.4, -6.1, 21.5, 1.0);
      c.fillStyle = '#20242b';
      rr(c, -9.5 + recoil * 0.4, -3.8, 12.5, 3.4, 0.7);
      // Rear spade grip & buffer cap
      c.fillStyle = '#1f2329';
      rr(c, -18.5 + recoil * 0.4, -4.6, 3.8, 7.2, 1.0);
      c.fillStyle = '#6c7582';
      c.fillRect(-17.8 + recoil * 0.4, -3.5, 1.1, 5.0);

      // Top Picatinny rail + tactical optic
      c.fillStyle = '#20242b';
      c.fillRect(-10.5 + recoil * 0.4, -8.0, 14, 1.4);
      c.fillStyle = metal(c, -12.5, -7.8, '#2f343d');
      rr(c, -9.2 + recoil * 0.4, -12.2, 9.6, 4.4, 1.2);
      c.fillStyle = '#191c22';
      rr(c, -0.4 + recoil * 0.4, -12.6, 2.2, 5.2, 0.6);
      // Optic lens glow
      c.fillStyle = 'rgba(90,230,150,0.85)';
      c.fillRect(1.2 + recoil * 0.4, -11.7, 0.85, 3.2);

      // Angled armored olive-drab gun shield (drawn cleanly around barrels)
      c.fillStyle = '#222619';
      poly(c, [1.5, -15.2, 9.6, -13.2, 13.8, 11.4, 6.2, 13.4]);
      c.fillStyle = vgrad(c, -14.5, 13, [
        [0, OD_LIGHT],
        [0.45, OD],
        [1, OD_DARK],
      ]);
      poly(c, [2.2, -14.5, 8.8, -12.6, 12.8, 10.6, 6.6, 12.4]);
      // Shield beveled edge highlight & rivets
      c.strokeStyle = 'rgba(235,240,210,0.34)';
      c.lineWidth = 1.0;
      line(c, 2.5, -14.0, 6.8, 11.8);
      c.strokeStyle = 'rgba(0,0,0,0.4)';
      line(c, 8.6, -12.3, 12.5, 10.3);
      rivet(c, 4.2, -11.5, 0.55);
      rivet(c, 6.4, -1.0, 0.55);
      rivet(c, 8.4, 9.6, 0.55);

      // Multi-layer directional muzzle flash
      if (flash > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (const by of barrelYs) {
          const g = c.createRadialGradient(36, by, 1, 38, by, 15);
          g.addColorStop(0, 'rgba(255,245,200,0.95)');
          g.addColorStop(0.35, 'rgba(255,180,75,0.65)');
          g.addColorStop(1, 'rgba(255,110,30,0)');
          c.fillStyle = g;
          circle(c, 38, by, 15);

          c.fillStyle = 'rgba(255,225,135,0.95)';
          poly(c, [35.5, by - 4.2, 51, by, 35.5, by + 4.2, 39.5, by]);
          c.fillStyle = 'rgba(255,255,245,0.98)';
          poly(c, [35.5, by - 2.1, 44.5, by, 35.5, by + 2.1, 37.8, by]);
        }
        c.restore();
      }
      break;
    }

    case 'frost': {
      groundShadow(c, 16, 6.5, 1.5);
      const pulse = 0.55 + Math.sin(time * 3.2) * 0.2 + (flash > 0 ? 0.55 : 0);

      // Ambient cryo aura
      c.save();
      c.globalCompositeOperation = 'lighter';
      const aura = c.createRadialGradient(0, -34, 4, 0, -34, 30);
      aura.addColorStop(0, `rgba(120,225,255,${0.26 * pulse})`);
      aura.addColorStop(1, 'rgba(80,190,255,0)');
      c.fillStyle = aura;
      circle(c, 0, -34, 30);
      c.restore();

      // Base mounting flange
      c.fillStyle = '#1b1f25';
      ellipse(c, 0, -1.2, 13.5, 4.8);
      c.fillStyle = hgrad(c, -13, 13, [
        [0, '#363d47'],
        [0.35, '#9aa6b4'],
        [0.65, '#687382'],
        [1, '#2a3038'],
      ]);
      ellipse(c, 0, -2.5, 12.6, 4.1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        rivet(c, Math.cos(a) * 10.4, -2.3 + Math.sin(a) * 3.1, 0.58);
      }

      // Pressurized brushed-steel cryo tank
      c.fillStyle = hgrad(c, -10.5, 10.5, [
        [0, '#39424d'],
        [0.24, '#9aa7b5'],
        [0.44, '#d9e3ec'],
        [0.68, '#7c8896'],
        [1, '#2e353f'],
      ]);
      rr(c, -10.2, -52, 20.4, 50, 7.5);

      // Upper and lower bolted dark steel retaining bands
      for (const bandY of [-44, -20.5]) {
        c.fillStyle = hgrad(c, -11, 11, [
          [0, '#22272f'],
          [0.35, '#67717f'],
          [0.65, '#434b56'],
          [1, '#1b1f26'],
        ]);
        rr(c, -11.0, bandY, 22.0, 3.2, 0.8);
        rivet(c, -7.8, bandY + 1.6, 0.48);
        rivet(c, 0, bandY + 1.6, 0.48);
        rivet(c, 7.8, bandY + 1.6, 0.48);
      }

      // Recessed armored glass viewport
      c.fillStyle = '#252c35';
      rr(c, -6.4, -39.2, 12.8, 17.4, 3.0);
      c.fillStyle = '#071f2e';
      rr(c, -5.2, -38.0, 10.4, 15.0, 2.2);

      // Glowing icy-blue liquid coolant with animated bubbles
      const liqGrad = vgrad(c, -37, -23, [
        [0, `rgba(145,238,255,${0.75 + pulse * 0.22})`],
        [0.5, `rgba(52,190,245,${0.85 + pulse * 0.14})`],
        [1, 'rgba(18,110,175,0.95)'],
      ]);
      c.fillStyle = liqGrad;
      const lvlOffset = Math.sin(time * 2.4) * 0.9;
      rr(c, -4.6, -35.8 + lvlOffset, 9.2, 12.4 - lvlOffset, 1.8);

      // Rising cryo bubbles
      c.fillStyle = 'rgba(220,250,255,0.75)';
      for (let i = 0; i < 4; i++) {
        const bx = -2.6 + ((i * 2.1) % 5.4);
        const by = -24.2 - ((time * 7 + i * 3.1) % 10.5);
        circle(c, bx, by, 0.65 + (i % 2) * 0.35);
      }

      // Crisp glass reflection streak
      c.fillStyle = 'rgba(255,255,255,0.42)';
      rr(c, -4.1, -37.2, 1.35, 13.0, 0.6);

      // Red side pressure valve wheel
      c.fillStyle = '#38404a';
      c.fillRect(10.0, -25.4, 2.6, 2.2);
      c.fillStyle = '#b9332b';
      ellipse(c, 13.2, -24.3, 1.4, 2.9);
      c.fillStyle = '#ef665b';
      ellipse(c, 12.9, -24.9, 0.6, 1.3);

      // Frost & icicle crust around lower tank
      c.fillStyle = 'rgba(215,242,255,0.82)';
      poly(c, [
        -10.3, -16.8, -7.2, -14.2, -4.4, -17.0, -1.2, -13.6,
        2.0, -16.6, 5.2, -14.0, 8.2, -16.8, 10.3, -15.6,
        10.3, -4.0, -10.3, -4.0,
      ]);
      // Subtle frost shadow
      c.fillStyle = 'rgba(130,185,220,0.45)';
      poly(c, [-10.2, -10.5, -5.0, -8.5, 0.5, -10.2, 6.2, -8.4, 10.2, -9.8, 10.2, -4.0, -10.2, -4.0]);

      // Top cryo emitter stem & concave dish
      c.fillStyle = hgrad(c, -4, 4, [
        [0, '#353c46'],
        [0.45, '#b8c3d0'],
        [1, '#262b33'],
      ]);
      c.fillRect(-3.4, -56.5, 6.8, 5.2);

      // Concave dish housing
      c.fillStyle = hgrad(c, -11, 11, [
        [0, '#3b434e'],
        [0.38, '#cdd8e2'],
        [0.72, '#7d8896'],
        [1, '#2a3038'],
      ]);
      poly(c, [-11.2, -59.5, 11.2, -59.5, 5.8, -55.2, -5.8, -55.2]);
      ellipse(c, 0, -59.5, 11.2, 2.5);

      // Glowing cryo emitter core
      c.save();
      c.globalCompositeOperation = 'lighter';
      const dishGlow = c.createRadialGradient(0, -60.5, 1, 0, -60.5, 14);
      dishGlow.addColorStop(0, `rgba(210,252,255,${0.95 * Math.min(1, pulse + 0.25)})`);
      dishGlow.addColorStop(0.5, `rgba(95,225,255,${0.48 * pulse})`);
      dishGlow.addColorStop(1, 'rgba(60,190,255,0)');
      c.fillStyle = dishGlow;
      circle(c, 0, -60.5, 14);
      c.restore();
      break;
    }

    case 'mortar': {
      groundShadow(c, 19, 6.5, 2);

      // Heavy angled steel baseplate
      c.fillStyle = '#1b1f25';
      poly(c, [-17, -1, -7, -6.2, 5, -1.5, -5.5, 4.2]);
      c.fillStyle = vgrad(c, -6, 4, [
        [0, '#6a7380'],
        [0.5, '#464d57'],
        [1, '#262a31'],
      ]);
      poly(c, [-16, -2.2, -7, -6.8, 4.2, -2.4, -5.2, 2.6]);
      // Baseplate socket cup
      c.fillStyle = '#242830';
      ellipse(c, -6.4, -2.6, 3.8, 1.8);

      // Braced tubular steel bipod legs
      c.strokeStyle = '#181b20';
      c.lineWidth = 3.0;
      line(c, 8.2, -26.5, 15.2, 0.5);
      line(c, 8.2, -26.5, 3.2, 1.8);
      c.strokeStyle = '#5f6875';
      c.lineWidth = 1.65;
      line(c, 8.2, -26.5, 15.2, 0.5);
      line(c, 8.2, -26.5, 3.2, 1.8);

      // Cross-brace & elevation collar
      c.strokeStyle = '#383e47';
      c.lineWidth = 1.4;
      line(c, 5.4, -10.5, 12.6, -11.5);
      c.fillStyle = '#2c3139';
      rr(c, 4.8, -28.6, 6.2, 3.4, 0.9);
      // Bipod spiked feet
      c.fillStyle = '#252930';
      ellipse(c, 3.2, 2.2, 2.4, 0.9);
      ellipse(c, 15.2, 0.9, 2.4, 0.9);

      // Heavy angled mortar tube with recoil compression
      const kick = flash > 0 ? -2.2 : 0;
      c.save();
      c.translate(-5.8, -3.5);
      c.rotate(-1.02);

      // Breech cap
      c.fillStyle = metal(c, -5.2, 5.2, '#3a4048');
      rr(c, -2.5 + kick, -4.8, 7.5, 9.6, 2.2);

      // Main OD green tube
      c.fillStyle = vgrad(c, -5.5, 5.5, [
        [0, OD_LIGHT],
        [0.32, '#8b976b'],
        [0.62, OD],
        [1, OD_DARK],
      ]);
      rr(c, 3.5 + kick, -5.2, 36, 10.4, 1.8);

      // Lower steel collar clamp
      c.fillStyle = metal(c, -5.8, 5.8, '#363c44');
      rr(c, 19.5 + kick, -5.9, 4.4, 11.8, 0.9);

      // Tactical yellow-olive identification band
      c.fillStyle = '#c9be62';
      c.fillRect(32.0 + kick, -5.0, 2.6, 10.0);

      // Reinforced dark gunmetal muzzle collar
      c.fillStyle = metal(c, -6.2, 6.2, '#2d323a');
      rr(c, 37.8 + kick, -6.0, 5.8, 12.0, 1.3);
      // Dark bore opening
      c.fillStyle = '#111317';
      ellipse(c, 43.2 + kick, 0, 1.5, 4.8);

      // Specular tube highlight
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.fillRect(5.0 + kick, -3.8, 31.0, 1.3);
      c.restore();

      // Side optical sight unit
      c.fillStyle = '#20242b';
      rr(c, -4.2, -33.5, 5.8, 6.2, 1.1);
      c.fillStyle = '#4e5663';
      rr(c, -3.2, -36.8, 3.6, 3.6, 0.9);
      c.fillStyle = '#6cf08a';
      circle(c, -1.4, -35.0, 1.05);

      // Mortar firing concussion flash
      if (flash > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        const blast = c.createRadialGradient(17, -43, 2, 18, -45, 18);
        blast.addColorStop(0, 'rgba(255,245,205,0.95)');
        blast.addColorStop(0.45, 'rgba(255,175,70,0.65)');
        blast.addColorStop(1, 'rgba(255,95,20,0)');
        c.fillStyle = blast;
        circle(c, 18, -45, 18);
        c.restore();
      }
      break;
    }

    case 'tesla': {
      pedestal(c, true);

      // Lower stacked ribbed ceramic insulator discs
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

      // Central tightly wound glossy copper induction coil
      c.fillStyle = hgrad(c, -6.6, 6.6, [
        [0, '#5c2a0e'],
        [0.26, '#d97e38'],
        [0.46, '#ffbe7d'],
        [0.72, '#b55a1e'],
        [1, '#471e09'],
      ]);
      rr(c, -6.2, -49.2, 12.4, 11.4, 1.2);
      // Fine copper wire windings
      c.strokeStyle = 'rgba(62,22,5,0.68)';
      c.lineWidth = 0.65;
      for (let wy = -48.2; wy <= -38.4; wy += 1.25) {
        line(c, -6.1, wy, 6.1, wy + 0.35);
      }

      // Upper ceramic insulator discs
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

      // Polished brushed-steel toroid dome
      c.fillStyle = hgrad(c, -13.5, 13.5, [
        [0, '#38414e'],
        [0.25, '#9fb0c4'],
        [0.46, '#eef6ff'],
        [0.72, '#6f7e91'],
        [1, '#2a313b'],
      ]);
      ellipse(c, 0, -64.2, 13.2, 4.6);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      ellipse(c, -1.5, -65.6, 7.6, 1.4);
      c.fillStyle = '#252c36';
      ellipse(c, 0, -64.4, 4.2, 1.3);

      // Electric-blue corona glow & jagged lightning arcs
      const glow = flash > 0 ? 0.85 : 0.34 + Math.sin(time * 9) * 0.1;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const corona = c.createRadialGradient(0, -65.5, 2, 0, -65.5, flash > 0 ? 22 : 16);
      corona.addColorStop(0, `rgba(175,230,255,${glow})`);
      corona.addColorStop(0.55, `rgba(75,165,255,${glow * 0.55})`);
      corona.addColorStop(1, 'rgba(40,120,255,0)');
      c.fillStyle = corona;
      circle(c, 0, -65.5, flash > 0 ? 22 : 16);

      const arcCount = flash > 0 ? 3 : 2;
      for (let a = 0; a < arcCount; a++) {
        const seed = Math.floor(time * 16) + a * 17;
        c.strokeStyle = a === 0 ? 'rgba(225,248,255,0.95)' : 'rgba(105,195,255,0.85)';
        c.lineWidth = a === 0 ? 1.25 : 0.9;
        c.beginPath();
        const startX = -10 + a * 9;
        c.moveTo(startX, -65.5);
        for (let s = 1; s <= 5; s++) {
          const px = startX + s * (a === 0 ? 4.2 : -3.4) + Math.sin(seed * 3.1 + s * 4.7) * 3.6;
          const py = -66.5 - Math.sin((s / 5) * Math.PI) * (flash > 0 ? 11.5 : 7.5) + Math.cos(seed * 2.3 + s * 5.1) * 2.4;
          c.lineTo(px, py);
        }
        c.stroke();
      }
      c.restore();
      break;
    }

    default: {
      // Laser turret
      pedestal(c, true);

      // Articulated brushed-steel pivot yoke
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

      // Rear dark machined heat-sink cooling fins
      for (let i = 0; i < 5; i++) {
        const fx = -19.5 + i * 2.4;
        c.fillStyle = '#1c2026';
        rr(c, fx, -8.8, 1.7, 15.8, 0.4);
        c.fillStyle = 'rgba(255,255,255,0.16)';
        c.fillRect(fx + 0.25, -8.3, 0.45, 14.8);
      }

      // Contoured silver-grey armored housing
      c.fillStyle = vgrad(c, -9, 7, [
        [0, '#eef2f6'],
        [0.32, '#bcc4cf'],
        [0.68, '#6f7885'],
        [1, '#313640'],
      ]);
      c.beginPath();
      c.moveTo(-8.2, -8.4);
      c.lineTo(6.5, -7.2);
      c.quadraticCurveTo(13.2, -6.2, 13.8, -1.0);
      c.quadraticCurveTo(13.4, 4.4, 8.2, 5.2);
      c.lineTo(-8.2, 6.2);
      c.closePath();
      c.fill();

      // Dark tactical lower chassis & rail
      c.fillStyle = '#252a33';
      rr(c, -7.2, 1.8, 16.5, 4.4, 1.0);
      c.fillStyle = '#474f5c';
      for (let rx = -5.5; rx <= 6.5; rx += 2.4) {
        c.fillRect(rx, 4.6, 1.3, 1.5);
      }

      // Crimson tactical accent stripe
      c.fillStyle = shade('#e5484d', -25);
      poly(c, [-5.5, -0.8, 10.5, -0.8, 12.2, 1.2, -4.0, 1.2]);
      c.fillStyle = 'rgba(255,140,145,0.45)';
      c.fillRect(-4.5, -0.6, 14.2, 0.5);

      // Top specular rim highlight
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fillRect(-6.8, -7.5, 13.5, 0.9);

      // Heavy dark gunmetal emitter barrel shroud
      c.fillStyle = metal(c, -4.4, 4.0, '#2d323c');
      rr(c, 11.8, -4.3, 13.2, 8.2, 1.5);
      // Barrel shroud rib rings
      c.fillStyle = '#181b21';
      c.fillRect(14.6, -4.3, 1.2, 8.2);
      c.fillRect(18.0, -4.3, 1.2, 8.2);
      // Dark emitter aperture bezel
      c.fillStyle = '#15181e';
      ellipse(c, 25.0, -0.2, 1.8, 3.8);

      // Glowing crimson focusing lens & energy bloom
      const charge = flash > 0 ? 1.0 : 0.55 + Math.sin(time * 10) * 0.14;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const glowR = flash > 0 ? 13 : 7.5 + Math.sin(time * 10) * 1.1;
      const lensGlow = c.createRadialGradient(25.2, -0.2, 0.8, 25.2, -0.2, glowR);
      lensGlow.addColorStop(0, `rgba(255,215,215,${0.95 * charge})`);
      lensGlow.addColorStop(0.35, `rgba(255,55,65,${0.72 * charge})`);
      lensGlow.addColorStop(1, 'rgba(255,20,30,0)');
      c.fillStyle = lensGlow;
      circle(c, 25.2, -0.2, glowR);
      c.restore();

      c.fillStyle = '#ff9ea3';
      ellipse(c, 25.1, -0.2, 1.1, 2.2);
      break;
    }
  }

  c.restore();

  // Level indicator pips (preserved at y + 9 for drop-in UI/world compatibility)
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

export type TrapArtId = TrapId | 'barbed_wire' | 'minefield' | 'fire_trench';

export function drawTrap(c: Ctx, id: TrapArtId, x: number, y: number, time: number) {
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  switch (id) {
    case 'wire':
    case 'barbed_wire': {
      // Dirt & gravel berm
      c.fillStyle = '#23201c';
      ellipse(c, 0, 2, 24, 6);
      c.fillStyle = '#38322a';
      ellipse(c, 0, 0.8, 21, 4.4);

      // Rusted iron X-frame pickets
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

      // Layered concertina razor-wire coils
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
      // Disturbed dark soil strip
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
      // Scorched earth rim
      c.fillStyle = '#181412';
      rr(c, -22, -4, 44, 14, 3);
      // Reinforced steel trench walls
      c.fillStyle = '#4c525c';
      rr(c, -20, -2.8, 40, 11.4, 2.2);
      c.fillStyle = '#120d0a';
      rr(c, -17.5, -1.2, 35, 8.2, 1.5);

      // Charred iron grates
      c.strokeStyle = '#36322f';
      c.lineWidth = 1.2;
      for (let gx = -14; gx <= 14; gx += 4) {
        line(c, gx, -0.8, gx, 6.6);
      }

      // Animated roaring flames & embers
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const fx = -13 + i * 5.2 + Math.sin(time * 9 + i * 2) * 1.1;
        const fh = 11 + Math.sin(time * 13 + i * 1.9) * 3.5;
        const fg = c.createRadialGradient(fx, 2, 1, fx, -fh * 0.35, fh);
        fg.addColorStop(0, 'rgba(255,245,180,0.95)');
        fg.addColorStop(0.45, 'rgba(255,130,30,0.75)');
        fg.addColorStop(1, 'rgba(200,35,0,0)');
        c.fillStyle = fg;
        poly(c, [fx - 4.2, 4.5, fx, -fh, fx + 4.2, 4.5]);
      }
      c.restore();
      break;
    }
  }

  c.restore();
}
