// Realistic defense turret art (drawn at a mount point, barrel pivot ~26px up).
import type { TurretId } from './data';
import { circle, ellipse, hgrad, line, metal, poly, rr, shade, vgrad, type Ctx } from './gfx';

const OD = '#4f5739';
const STEEL = '#565c66';

function pedestal(c: Ctx) {
  // steel slewing ring + armoured pedestal
  c.fillStyle = '#1b1d22';
  ellipse(c, 0, -2, 14, 8);
  c.fillStyle = vgrad(c, -6, 2, [[0, '#6b717c'], [1, '#2c3036']]);
  ellipse(c, 0, -4, 12.5, 6.5);
  c.fillStyle = '#2c3036';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    circle(c, Math.cos(a) * 10, -4 + Math.sin(a) * 5, 0.8);
  }
  c.fillStyle = hgrad(c, -6, 6, [[0, '#3a3f47'], [0.35, '#7a818d'], [0.6, '#565c66'], [1, '#2a2e34']]);
  c.fillRect(-5.5, -22, 11, 18);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.fillRect(-5.5, -9, 11, 1.2);
  c.fillStyle = hgrad(c, -8, 8, [[0, '#3a3f47'], [0.4, '#868d99'], [1, '#2a2e34']]);
  ellipse(c, 0, -22, 8, 3.2);
}

export function drawTurret(c: Ctx, id: TurretId, x: number, y: number, level: number, angle: number, flash: number, time: number) {
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  pedestal(c);
  c.translate(2, -26);
  switch (id) {
    case 'gun': {
      c.rotate(angle);
      // ammo can + belt
      c.fillStyle = metal(c, 2, 14, OD);
      rr(c, -12, 2, 11, 10, 1.2);
      c.fillStyle = '#e6d9a8';
      c.fillRect(-11, 5, 9, 1);
      c.fillStyle = '#c99a3a';
      for (let i = 0; i < 4; i++) c.fillRect(-1 + i * 2.2, 3 + i * 0.6, 1.4, 3.2);
      // barrels
      const twin = level >= 3;
      for (const by of twin ? [-4.2, 2.2] : [-1]) {
        c.fillStyle = metal(c, by - 1.4, by + 1.4, '#3a3e45');
        rr(c, 8, by - 1.5, 26, 3, 0.6);
        // perforated cooling jacket
        c.fillStyle = metal(c, by - 2.6, by + 2.6, '#2c3036');
        rr(c, 8, by - 2.6, 13, 5.2, 1.2);
        c.fillStyle = 'rgba(0,0,0,0.7)';
        for (let hx = 9.5; hx < 20; hx += 2.4) circle(c, hx, by, 0.75);
        c.fillStyle = '#1d1f23';
        c.fillRect(32, by - 2, 3, 4);
      }
      // receiver
      c.fillStyle = metal(c, -8, 8, '#454a52');
      rr(c, -9, -7, 19, 13, 2);
      c.fillStyle = 'rgba(255,255,255,0.15)';
      c.fillRect(-8, -6.4, 16, 1);
      c.fillStyle = '#1d1f23';
      c.fillRect(-12, -2, 3, 5);
      // armoured gun shield
      c.fillStyle = metal(c, -14, 12, OD);
      poly(c, [3, -14, 7, -13, 7, 12, 3, 13]);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fillRect(6, -12.5, 1, 24);
      // optic
      c.fillStyle = '#1d1f23';
      rr(c, -4, -11, 7, 4, 1);
      c.fillStyle = 'rgba(255,90,90,0.8)';
      c.fillRect(2.4, -10.4, 0.8, 2.6);
      if (flash > 0) {
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(255,220,140,0.95)';
        for (const by of twin ? [-4.2, 2.2] : [-1]) poly(c, [35, by - 4, 48, by, 35, by + 4, 38, by]);
        c.fillStyle = 'rgba(255,180,80,0.3)';
        circle(c, 38, -1, 12);
        c.globalCompositeOperation = 'source-over';
      }
      break;
    }
    case 'mortar': {
      // baseplate + bipod + tube
      c.fillStyle = metal(c, 4, 10, '#3e434b');
      ellipse(c, -4, 8, 13, 4);
      c.strokeStyle = '#2a2d32';
      c.lineWidth = 1.8;
      line(c, 8, -10, 14, 8);
      line(c, 8, -10, 4, 9);
      line(c, 6, -2, 12, -1);
      c.save();
      c.rotate(-0.95);
      c.fillStyle = metal(c, -5, 5, OD);
      rr(c, -10, -5, 34, 10, 2);
      c.fillStyle = metal(c, -6, 6, '#3a402a');
      rr(c, 22, -6, 5, 12, 1.4);
      c.fillStyle = 'rgba(255,255,255,0.15)';
      c.fillRect(-8, -4, 28, 1.2);
      c.fillStyle = '#e8dcae';
      c.fillRect(4, -5, 1.4, 10);
      c.restore();
      // sight unit
      c.fillStyle = '#1d1f23';
      rr(c, -4, -6, 6, 5, 1);
      c.fillStyle = 'rgba(120,200,120,0.8)';
      c.fillRect(-3.4, -5.2, 1.2, 1.2);
      if (flash > 0) {
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = 'rgba(255,200,120,0.6)';
        circle(c, 16, -22, 9);
        c.globalCompositeOperation = 'source-over';
      }
      break;
    }
    case 'frost': {
      const p = 0.55 + Math.sin(time * 3) * 0.2 + (flash > 0 ? 0.5 : 0);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(120,210,255,${0.16 * p})`;
      circle(c, -1, -8, 24);
      c.globalCompositeOperation = 'source-over';
      // pressurised cryo tank
      c.fillStyle = hgrad(c, -10, 8, [[0, '#4a5560'], [0.35, '#c9d4de'], [0.7, '#8e9aa6'], [1, '#3a434c']]);
      rr(c, -10, -24, 18, 28, 6);
      // glass window with coolant
      c.fillStyle = '#0c2a3a';
      rr(c, -6, -18, 10, 16, 3);
      c.fillStyle = `rgba(90,210,255,${0.55 + p * 0.3})`;
      rr(c, -5, -12 + Math.sin(time * 2) * 1, 8, 9, 2.4);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillRect(-4.6, -17, 1, 13);
      // bands + valves
      c.fillStyle = '#2c333b';
      c.fillRect(-10, -21, 18, 2);
      c.fillRect(-10, 0, 18, 2);
      c.fillStyle = '#d0453a';
      circle(c, 6.5, -5, 1.6);
      // emitter dish
      c.fillStyle = metal(c, -30, -24, STEEL);
      ellipse(c, -1, -26, 10, 3);
      c.fillStyle = `rgba(190,240,255,${0.6 + p * 0.3})`;
      ellipse(c, -1, -27, 5, 1.6);
      // frost on the tank
      c.fillStyle = 'rgba(230,248,255,0.7)';
      for (let i = 0; i < 6; i++) circle(c, -9 + i * 3.2, 3 - (i % 2) * 1.5, 1.2);
      break;
    }
    case 'tesla': {
      // ceramic insulator stack
      for (let i = 0; i < 3; i++) {
        c.fillStyle = metal(c, -2 + i * -5, 2 + i * -5, '#d9d2c3');
        ellipse(c, -1, 2 - i * 5, 7 - i * 0.8, 2.3);
      }
      c.fillStyle = hgrad(c, -5, 3, [[0, '#4a3f36'], [0.5, '#8a7a68'], [1, '#3a3028']]);
      c.fillRect(-4, -12, 6, 14);
      // copper coil
      c.fillStyle = hgrad(c, -7, 5, [[0, '#6b3a1a'], [0.4, '#e09a5a'], [0.7, '#b8682e'], [1, '#5a2e12']]);
      c.fillRect(-6, -28, 10, 16);
      c.strokeStyle = 'rgba(60,25,8,0.7)';
      c.lineWidth = 0.6;
      for (let yy = -27; yy < -12; yy += 1.4) line(c, -6, yy, 4, yy + 0.5);
      // toroid
      c.fillStyle = hgrad(c, -10, 8, [[0, '#4a5058'], [0.4, '#d3d9e1'], [1, '#3a3f46']]);
      ellipse(c, -1, -30, 10, 4);
      c.fillStyle = '#2a2e34';
      ellipse(c, -1, -30.5, 4, 1.4);
      const glow = flash > 0 ? 0.7 : 0.25 + Math.sin(time * 9) * 0.07;
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(150,210,255,${glow})`;
      circle(c, -1, -32, flash > 0 ? 16 : 11);
      if (flash > 0 || Math.sin(time * 13) > 0.6) {
        c.strokeStyle = 'rgba(210,240,255,0.9)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-1, -32);
        for (let i = 1; i <= 4; i++) c.lineTo(-1 + Math.sin(time * 40 + i) * 6, -32 - i * 3 + Math.cos(time * 33 + i) * 2);
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      break;
    }
    default: {
      // laser turret
      c.rotate(angle);
      // heat sink fins
      c.fillStyle = '#2a2e35';
      for (let i = 0; i < 5; i++) c.fillRect(-14 + i * 2.6, -9, 1.4, 18);
      c.fillStyle = metal(c, -8, 8, '#d3d8de');
      c.beginPath();
      c.moveTo(-10, -8);
      c.lineTo(10, -6);
      c.quadraticCurveTo(14, -5, 14, 0);
      c.quadraticCurveTo(14, 5, 10, 6);
      c.lineTo(-10, 8);
      c.closePath();
      c.fill();
      c.fillStyle = '#2c3140';
      c.fillRect(-6, 2, 14, 2.4);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillRect(-8, -6.6, 16, 0.8);
      c.fillStyle = metal(c, -3.4, 3.4, '#3a3f4a');
      rr(c, 12, -3.4, 12, 6.8, 1.4);
      c.fillStyle = shade('#e5484d', -40);
      c.fillRect(-5, -4, 10, 1.4);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(255,70,70,0.5)';
      circle(c, 24, 0, 5.5 + Math.sin(time * 12));
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#ffb0b0';
      circle(c, 24, 0, 2.2);
      break;
    }
  }
  c.restore();
  c.fillStyle = '#ffc94a';
  for (let i = 0; i < level; i++) circle(c, x - (level - 1) * 2.5 + i * 5, y + 9, 1.7);
}
