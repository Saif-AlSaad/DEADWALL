// ---------------------------------------------------------------------------
// Realistic Military Flamethrower VFX ('flame') — companion for turretArt.ts.
// Simulates pressurized liquid napalm:
//   - Tight flickering incandescent core cone anchored at the nozzle tip
//   - Velocity-stretched directional flame tongues (no blobby circles)
//   - Heavy burning fuel droplets arcing with gravity onto the ground
//   - Dark oily diesel smoke billowing off the outer rolling flame front
//   - Soft ambient firelight glow cached via glowSprite()
// Tiers:
//   - Lv 1–2 (Base):        Focused single-nozzle M2 napalm jet
//   - Lv 3–4 (Mk.II Heavy): Wide twin-nozzle roaring flame wall
//   - Lv 5   (Mk.III Elite): Massive triple-nozzle high-pressure inferno stream
// ---------------------------------------------------------------------------
import { circle, ellipse, glowSprite, poly, type Ctx } from './gfx';

export interface FlameParticle {
  kind: 'flame' | 'drop' | 'ember' | 'smoke' | 'lick';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  grow: number;
  life: number;
  maxLife: number;
  seed: number;
  groundY?: number;
}

export interface JetAnchor {
  px: number;
  py: number;
  angle: number;
  level: number;
  life: number;
}

export interface ScorchMark {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface InfernoTierSpec {
  range: number;
  coneHalfAngle: number;
  muzzleDist: number;
  nozzleOffsets: number[];
  speed: number;
  spread: number;
  particlesPerTick: number;
  startRadius: number;
  growRate: number;
  particleLife: number;
  isElite: boolean;
}

/** Returns firing geometry and particle parameters for a given turret level (1–5). */
export function getInfernoTierSpec(level: number): InfernoTierSpec {
  if (level >= 5) {
    return {
      range: 520,
      coneHalfAngle: 0.27,
      muzzleDist: 34,
      nozzleOffsets: [-4.8, -0.8, 3.2],
      speed: 650,
      spread: 0.19,
      particlesPerTick: 5,
      startRadius: 5.4,
      growRate: 28,
      particleLife: 0.85,
      isElite: true,
    };
  }
  if (level >= 3) {
    return {
      range: 460,
      coneHalfAngle: 0.23,
      muzzleDist: 32,
      nozzleOffsets: [-3.4, 1.8],
      speed: 560,
      spread: 0.16,
      particlesPerTick: 4,
      startRadius: 4.8,
      growRate: 24,
      particleLife: 0.76,
      isElite: false,
    };
  }
  return {
    range: 390,
    coneHalfAngle: 0.19,
    muzzleDist: 30,
    nozzleOffsets: [-0.8],
    speed: 480,
    spread: 0.13,
    particlesPerTick: 3,
    startRadius: 4.2,
    growRate: 20,
    particleLife: 0.68,
    isElite: false,
  };
}

/** Checks whether a target point lies inside the active Inferno Turret flame cone. */
export function isPointInFlameCone(
  mountX: number,
  mountY: number,
  angle: number,
  level: number,
  targetX: number,
  targetY: number,
): boolean {
  const spec = getInfernoTierSpec(level);
  const px = mountX + 2;
  const py = mountY - 26;
  const dx = targetX - px;
  const dy = targetY - py;
  const dist = Math.hypot(dx, dy);
  if (dist > spec.range) return false;
  let diff = Math.atan2(dy, dx) - angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= spec.coneHalfAngle;
}

const FLAME_COLORS = ['#fffce0', '#ffc648', '#fa6212', '#b02008'] as const;
const DROP_OUTER = '#ffa82a';
const DROP_CORE = '#fff8c8';
const LICK_OUTER = '#f56c12';
const LICK_CORE = '#ffeea5';
const SMOKE_COLOR = '#181210';
const SCORCH_COLOR = '#0a0806';
const EMBER_HOT = '#ffe48f';
const EMBER_COOL = '#ff7b24';

const ribbonCache = new Map<number, HTMLCanvasElement>();

function getRibbonSprite(level: number): HTMLCanvasElement {
  const tier = level >= 5 ? 5 : level >= 3 ? 3 : 1;
  let cv = ribbonCache.get(tier);
  if (cv) return cv;
  const spec = getInfernoTierSpec(tier);
  const len = 185 + tier * 26 + 16;
  const wide = 10 + tier * 2.8 + 4;
  const pad = 6;
  cv = document.createElement('canvas');
  cv.width = Math.ceil(len + pad * 2);
  cv.height = Math.ceil(wide * 2 + pad * 2);
  const c = cv.getContext('2d')!;
  c.translate(pad, wide + pad);

  const outerG = c.createLinearGradient(0, 0, len, 0);
  outerG.addColorStop(0, 'rgba(255, 225, 130, 0.92)');
  outerG.addColorStop(0.28, 'rgba(255, 130, 22, 0.72)');
  outerG.addColorStop(0.7, 'rgba(215, 48, 10, 0.36)');
  outerG.addColorStop(1, 'rgba(180, 25, 0, 0)');
  c.fillStyle = outerG;
  poly(c, [-2, -spec.startRadius * 0.9, len * 0.52, -wide, len, 0, len * 0.52, wide, -2, spec.startRadius * 0.9]);

  const coreG = c.createLinearGradient(0, 0, len * 0.55, 0);
  coreG.addColorStop(0, 'rgba(255, 255, 238, 0.98)');
  coreG.addColorStop(0.45, 'rgba(255, 212, 92, 0.85)');
  coreG.addColorStop(1, 'rgba(255, 110, 20, 0)');
  c.fillStyle = coreG;
  poly(c, [-1, -spec.startRadius * 0.45, len * 0.3, -wide * 0.38, len * 0.58, 0, len * 0.3, wide * 0.38, -1, spec.startRadius * 0.45]);

  ribbonCache.set(tier, cv);
  return cv;
}

/** Draws realistic flickering fire tongues wrapping a burning zombie (caller manages 'lighter' blend). */
export function drawBurnOverlay(
  c: Ctx,
  x: number,
  y: number,
  scale: number,
  time: number,
  _elite: boolean,
  phase = 0,
): void {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);

  const sway = Math.sin(time * 24 + phase) * 3.0;
  const sway2 = Math.cos(time * 18 + phase * 1.6) * 2.4;

  // Deep roaring orange-red outer lick
  c.globalAlpha = 0.58;
  c.fillStyle = '#eb480e';
  poly(c, [-9.5, -10, -2.5 + sway, -48, 8.5, -12]);

  // Golden mid-flame tongue
  c.globalAlpha = 0.72;
  c.fillStyle = '#ffa020';
  poly(c, [-6.5, -12, 2.5 + sway2, -39, 7.5, -14]);

  // Incandescent yellow-white core
  c.globalAlpha = 0.88;
  c.fillStyle = '#fff4af';
  poly(c, [-4.0, -14, -1.0 - sway * 0.45, -31, 3.8, -16]);

  c.restore();
}

/** Stateful VFX manager for realistic liquid-napalm Inferno Turrets. */
export class InfernoFxSystem {
  particles: FlameParticle[] = [];
  scorchMarks: ScorchMark[] = [];
  private jets: JetAnchor[] = [];
  private emitCarry = 0;
  private time = 0;
  private readonly maxParticles: number;
  private readonly maxScorch: number;

  constructor(maxParticles?: number, maxScorch = 40) {
    if (maxParticles !== undefined) {
      this.maxParticles = maxParticles;
    } else {
      const coarse = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
      this.maxParticles = coarse ? 260 : 380;
    }
    this.maxScorch = maxScorch;
  }

  clear(): void {
    this.particles.length = 0;
    this.scorchMarks.length = 0;
    this.jets.length = 0;
    this.emitCarry = 0;
  }

  emitStream(
    mountX: number,
    mountY: number,
    angle: number,
    level: number,
    groundY: number,
    dt: number,
  ): void {
    const spec = getInfernoTierSpec(level);
    const px = mountX + 2;
    const py = mountY - 26;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Track active jet anchor for seamless incandescent nozzle core ribbon
    const tipX = px + cosA * spec.muzzleDist;
    const tipY = py + sinA * spec.muzzleDist;
    this.jets.push({ px: tipX, py: tipY, angle, level, life: 0.055 });
    if (this.jets.length > 4) this.jets.shift();

    // Frame-rate independent emission normalized to 60 FPS
    this.emitCarry += spec.particlesPerTick * (dt * 60);
    const count = Math.min(10, Math.floor(this.emitCarry));
    this.emitCarry -= count;

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const off = spec.nozzleOffsets[i % spec.nozzleOffsets.length];
      const mx = tipX - sinA * off;
      const my = tipY + cosA * off;
      const spreadFactor = (Math.random() - 0.5 + (Math.random() - 0.5)) * 0.5;
      const a = angle + spreadFactor * spec.spread;
      const sp = spec.speed * (0.76 + Math.random() * 0.42);
      const maxLife = spec.particleLife * (0.72 + Math.random() * 0.42);

      // Core pressurized flame tongue
      this.particles.push({
        kind: 'flame',
        x: mx,
        y: my,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: spec.startRadius * (0.8 + Math.random() * 0.45),
        grow: spec.growRate * (0.85 + Math.random() * 0.35),
        life: maxLife,
        maxLife,
        seed: Math.random() * 100,
      });

      // Heavy burning liquid napalm droplet arcing down with gravity
      if (Math.random() < (spec.isElite ? 0.24 : 0.16) && this.particles.length < this.maxParticles) {
        const dropSp = sp * (0.55 + Math.random() * 0.45);
        const da = angle + (Math.random() - 0.35) * spec.spread * 1.4;
        this.particles.push({
          kind: 'drop',
          x: mx + cosA * 10,
          y: my + sinA * 10,
          vx: Math.cos(da) * dropSp,
          vy: Math.sin(da) * dropSp + 12,
          r: 2.2 + Math.random() * 2.0,
          grow: 0,
          life: 0.75 + Math.random() * 0.45,
          maxLife: 1.2,
          seed: Math.random() * 100,
          groundY: groundY + 12 + Math.random() * 145,
        });
      }

      // Fast flying fiery embers peeling off the stream
      if (Math.random() < 0.28 && this.particles.length < this.maxParticles) {
        this.particles.push({
          kind: 'ember',
          x: mx + cosA * (16 + Math.random() * 28),
          y: my + sinA * (16 + Math.random() * 28),
          vx: Math.cos(a) * sp * (0.95 + Math.random() * 0.35),
          vy: Math.sin(a) * sp * 0.9 - 18 - Math.random() * 35,
          r: 1.1 + Math.random() * 1.3,
          grow: 0,
          life: 0.45 + Math.random() * 0.4,
          maxLife: 0.85,
          seed: Math.random() * 100,
        });
      }
    }

    // Thick rolling dark oily diesel smoke billowing above the outer jet
    if (Math.random() < 0.65 * (dt * 60) && this.particles.length < this.maxParticles) {
      const dist = spec.range * (0.38 + Math.random() * 0.48);
      const jitterY = (Math.random() - 0.5) * 26;
      this.particles.push({
        kind: 'smoke',
        x: px + cosA * dist,
        y: py + sinA * dist + jitterY - 6,
        vx: cosA * (38 + Math.random() * 35) + (Math.random() - 0.5) * 20,
        vy: -36 - Math.random() * 32,
        r: 9 + Math.random() * 9,
        grow: 20 + Math.random() * 10,
        life: 0.85 + Math.random() * 0.55,
        maxLife: 1.4,
        seed: Math.random() * 100,
      });
    }

    // Ground scorch marks underneath the flame path
    if (Math.random() < 0.3 * (dt * 60)) {
      if (this.scorchMarks.length >= this.maxScorch) this.scorchMarks.shift();
      const dist = 85 + Math.random() * (spec.range - 95);
      this.scorchMarks.push({
        x: px + cosA * dist,
        y: groundY + Math.random() * 130,
        r: 12 + Math.random() * 16,
        life: 3.0,
        maxLife: 3.0,
      });
    }
  }

  emitBurnEmber(x: number, y: number, _elite: boolean): void {
    if (this.particles.length >= this.maxParticles) return;
    this.particles.push({
      kind: 'ember',
      x: x + (Math.random() - 0.5) * 12,
      y: y - Math.random() * 10,
      vx: (Math.random() - 0.5) * 20,
      vy: -32 - Math.random() * 42,
      r: 1.2 + Math.random() * 1.4,
      grow: 0,
      life: 0.45 + Math.random() * 0.2,
      maxLife: 0.65,
      seed: Math.random() * 100,
    });
  }

  emitKillBurst(x: number, y: number, _elite: boolean): void {
    for (let i = 0; i < 14; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 95;
      this.particles.push({
        kind: i % 4 === 0 ? 'smoke' : 'ember',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 45,
        r: i % 4 === 0 ? 7 + Math.random() * 5 : 1.6 + Math.random() * 2.1,
        grow: i % 4 === 0 ? 14 : 0,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        seed: Math.random() * 100,
      });
    }
  }

  update(dt: number): void {
    this.time += dt;

    // O(1) swap-and-pop removal for jets, particles, and scorch marks
    for (let i = this.jets.length - 1; i >= 0; i--) {
      this.jets[i].life -= dt;
      if (this.jets[i].life <= 0) {
        const last = this.jets.pop()!;
        if (i < this.jets.length) this.jets[i] = last;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        const last = this.particles.pop()!;
        if (i < this.particles.length) this.particles[i] = last;
        continue;
      }

      if (p.kind === 'flame') {
        // Turbulent curling + gentle thermal lift + longer pressurized carry
        const age = 1 - p.life / p.maxLife;
        const drag = Math.pow(0.972, dt * 60);
        p.vx *= drag;
        p.vy *= drag;
        p.vy -= (16 + age * 36) * dt;
        p.vy += Math.sin(this.time * 18 + p.seed + age * 9) * (32 * age) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.grow * (0.65 + age * 0.7) * dt;
      } else if (p.kind === 'drop') {
        // Liquid napalm arcs down under gravity, sizzling on the dirt
        p.vx *= Math.pow(0.982, dt * 60);
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.groundY && p.y >= p.groundY) {
          p.kind = 'lick';
          p.y = p.groundY;
          p.vx *= 0.08;
          p.vy = -12;
          p.r = 4.2 + Math.random() * 2.5;
          p.life = Math.min(p.life, 0.55 + Math.random() * 0.4);
          p.maxLife = p.life;
        }
      } else if (p.kind === 'lick') {
        p.x += p.vx * dt;
        p.vy *= 0.9;
        p.r *= Math.pow(0.98, dt * 60);
      } else if (p.kind === 'smoke') {
        p.vx *= Math.pow(0.975, dt * 60);
        p.vy -= 18 * dt;
        p.x += p.vx * dt + Math.sin(this.time * 4 + p.seed) * 14 * dt;
        p.y += p.vy * dt;
        p.r += p.grow * dt;
      } else {
        p.vx *= Math.pow(0.985, dt * 60);
        p.vy -= 16 * dt;
        p.x += p.vx * dt + Math.sin(this.time * 12 + p.seed) * 18 * dt;
        p.y += p.vy * dt;
      }
    }

    for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
      const s = this.scorchMarks[i];
      s.life -= dt;
      if (s.life <= 0) {
        const last = this.scorchMarks.pop()!;
        if (i < this.scorchMarks.length) this.scorchMarks[i] = last;
      }
    }
  }

  drawScorchMarks(c: Ctx): void {
    if (!this.scorchMarks.length) return;
    c.fillStyle = SCORCH_COLOR;
    for (let i = 0; i < this.scorchMarks.length; i++) {
      const s = this.scorchMarks[i];
      const a = Math.min(0.42, (s.life / s.maxLife) * 0.42);
      c.globalAlpha = a;
      ellipse(c, s.x, s.y, s.r, s.r * 0.34);
    }
    c.globalAlpha = 1;
  }

  drawParticles(c: Ctx): void {
    const ps = this.particles;
    if (!ps.length && !this.jets.length) return;

    // 1. Soft translucent diesel soot billowing behind the bright flame front
    c.fillStyle = SMOKE_COLOR;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.kind !== 'smoke') continue;
      const t = 1 - p.life / p.maxLife;
      const a = Math.sin(t * Math.PI) * 0.22;
      if (a <= 0.01) continue;
      c.globalAlpha = a;
      circle(c, p.x, p.y, p.r);
    }
    c.globalAlpha = 1;

    // 2. Single batched additive pass for ambient glow, cached nozzle ribbon & particles
    c.save();
    c.globalCompositeOperation = 'lighter';
    if (this.jets.length) {
      const ambientSp = glowSprite('rgba(255,165,60,0.30)', 'rgba(220,75,18,0.12)', 'rgba(0,0,0,0)', 64);
      for (let i = 0; i < this.jets.length; i++) {
        const j = this.jets[i];
        const spec = getInfernoTierSpec(j.level);
        const midX = j.px + Math.cos(j.angle) * (spec.range * 0.38);
        const midY = j.py + Math.sin(j.angle) * (spec.range * 0.38);
        const rad = 115 + j.level * 12;
        c.drawImage(ambientSp, midX - rad, midY - rad * 0.65, rad * 2, rad * 1.3);

        // 3. Cached liquid-fuel jet ribbon directly off the nozzle (zero per-frame gradient)
        const ribbon = getRibbonSprite(j.level);
        const flick = Math.sin(this.time * 54) * 0.021;
        const scaleX = 0.96 + Math.sin(this.time * 43) * 0.06;
        c.save();
        c.translate(j.px, j.py);
        c.rotate(j.angle + flick);
        c.scale(scaleX, 1);
        c.drawImage(ribbon, -6, -ribbon.height / 2);
        c.restore();
      }
    }

    // 4. Velocity-stretched directional flame tongues, burning droplets & sparks (zero rgba strings)
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.kind === 'flame') {
        const t = 1 - p.life / p.maxLife;
        const speed = Math.hypot(p.vx, p.vy);
        const ang = Math.atan2(p.vy, p.vx);
        const stretch = 1.0 + Math.max(0, 1 - t * 1.45) * Math.min(2.1, speed / 220);
        const rx = p.r * stretch;
        const ry = p.r * (0.72 + t * 0.28);
        const alpha = Math.max(0, (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88) * 0.82);

        if (t < 0.16) {
          c.fillStyle = FLAME_COLORS[0];
          c.globalAlpha = alpha;
        } else if (t < 0.38) {
          c.fillStyle = FLAME_COLORS[1];
          c.globalAlpha = alpha * 0.92;
        } else if (t < 0.68) {
          c.fillStyle = FLAME_COLORS[2];
          c.globalAlpha = alpha * 0.78;
        } else {
          c.fillStyle = FLAME_COLORS[3];
          c.globalAlpha = alpha * 0.52;
        }

        c.beginPath();
        c.ellipse(p.x, p.y, rx, ry, ang, 0, Math.PI * 2);
        c.fill();
      } else if (p.kind === 'drop') {
        const ang = Math.atan2(p.vy, p.vx);
        c.globalAlpha = 0.92;
        c.fillStyle = DROP_OUTER;
        c.beginPath();
        c.ellipse(p.x, p.y, p.r * 2.1, p.r * 0.75, ang, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 0.95;
        c.fillStyle = DROP_CORE;
        circle(c, p.x, p.y, p.r * 0.65);
      } else if (p.kind === 'lick') {
        const t = 1 - p.life / p.maxLife;
        const a = Math.max(0, (1 - t) * 0.8);
        const h = p.r * (1.7 + Math.sin(this.time * 28 + p.seed) * 0.5);
        const sway = Math.sin(this.time * 22 + p.seed) * 1.8;
        c.globalAlpha = a * 0.85;
        c.fillStyle = LICK_OUTER;
        ellipse(c, p.x, p.y + 1, p.r * 1.35, p.r * 0.42);
        c.beginPath();
        c.moveTo(p.x - p.r * 0.9, p.y);
        c.quadraticCurveTo(p.x - p.r * 0.4, p.y - h * 0.65, p.x + sway, p.y - h);
        c.quadraticCurveTo(p.x + p.r * 0.5, p.y - h * 0.5, p.x + p.r * 0.9, p.y);
        c.closePath();
        c.fill();
        c.globalAlpha = a;
        c.fillStyle = LICK_CORE;
        ellipse(c, p.x, p.y + 0.5, p.r * 0.65, p.r * 0.24);
      } else if (p.kind === 'ember') {
        const a = Math.max(0, p.life / p.maxLife);
        c.globalAlpha = a;
        c.fillStyle = a > 0.5 ? EMBER_HOT : EMBER_COOL;
        circle(c, p.x, p.y, p.r);
      }
    }
    c.globalAlpha = 1;
    c.restore();
  }
}
