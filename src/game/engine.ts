// ---------------------------------------------------------------------------
// Game simulation. Pure logic (no DOM) so it can be unit/soak tested headless.
// ---------------------------------------------------------------------------
import {
  BASTION_TIERS, W, H, HORIZON, WALL_X, LANE_TOP, LANE_BOTTOM, HERO_X, HERO_Y, WIRE_X0, WIRE_X1, TRENCH_X0, TRENCH_X1,
  TURRET_SLOT_YS, TURRET_X, bastionTier, WEAPONS, WEAPON_MAP, ZOMBIES, REGULAR_ZOMBIES,
  clamp, normalizeLoadout, normalizeTurretLoadout, rand, trapStats, turretStats, wallMaxHp, weaponStats,
  type DamageType, type ItemId, type Mode, type Profile, type TurretId, type WeaponId, type ZombieDef, type ZombieId,
} from './data';
import { buildWave, isBossLevel, type WaveSpec } from './waves';
import type { SfxName } from './audio';
import { InfernoFxSystem } from './infernoFx';

export type GameState = 'playing' | 'intermission' | 'won' | 'lost';

export interface Zombie {
  id: number;
  type: ZombieId;
  def: ZombieDef;
  x: number;
  y: number;
  sc: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  speed: number;
  dmg: number;
  coin: number;
  stopX: number;
  state: 'walk' | 'attack';
  atkT: number;
  atkAnim: number;
  anim: number;
  hitFlash: number;
  slowT: number;
  slowAmt: number;
  freezeT: number;
  burnT: number;
  burnDps: number;
  burnElite?: boolean;
  buffT: number;
  knock: number;
  chargeT: number;
  spT: number;
  sumT: number;
  auraT: number;
  phased: boolean;
  phaseT: number;
  enraged: boolean;
  dead: boolean;
  summoned: boolean;
  spawnT: number;
}

/** Per-weapon battle state, so several guns can fire at once. */
export interface SlotState {
  cd: number;
  reloadT: number;
}

export interface Projectile {
  x: number;
  y: number;
  dx: number;
  dy: number;
  speed: number;
  dmg: number;
  type: DamageType;
  kind: 'bullet' | 'rocket' | 'plasma' | 'grenade' | 'arc' | 'rail' | 'missile';
  pierce: number;
  hit: number[] | null;
  splash: number;
  maxDist: number;
  dist: number;
  crit: number;
  knock: number;
  hero: boolean;
  counted: boolean;
  dead: boolean;
  targetId?: number;
}

export type LobKind = 'grenade' | 'mortar' | 'acid' | 'rock' | 'bolt' | 'bomb' | 'fuse';
export interface Lob {
  kind: LobKind;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  x: number;
  y: number;
  t: number;
  dur: number;
  arc: number;
  delay: number;
  dmg: number;
  radius: number;
  enemy: boolean;
  style: 'fire' | 'acid';
}

/** kind: 0 square, 1 smoke, 2 spark streak, 3 additive glow */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  g: number;
  kind: 0 | 1 | 2 | 3;
  floor: number;
}

export interface FloatText {
  x: number;
  y: number;
  vy: number;
  life: number;
  max: number;
  text: string;
  color: string;
  size: number;
  zid?: number;
  val?: number;
  coin?: boolean;
}
export interface Decal {
  x: number;
  y: number;
  r: number;
  color: string;
  rot: number;
}
export interface Ring {
  x: number;
  y: number;
  maxR: number;
  life: number;
  max: number;
  color: string;
}
export interface Bolt {
  pts: number[];
  life: number;
  max: number;
  color: string;
}
export interface Corpse {
  z: Zombie;
  t: number;
}
export interface Mine {
  x: number;
  y: number;
}
export interface Turret {
  id: TurretId;
  level: number;
  x: number;
  y: number;
  angle: number;
  cd: number;
  flash: number;
  beamOn: boolean;
  beamX: number;
  beamY: number;
  tick: number;
}

export interface Result {
  won: boolean;
  mode: Mode;
  level: number;
  kills: number;
  coins: number;
  bonus: number;
  accuracy: number;
  headshots: number;
  hpPct: number;
  stars: number;
}

export interface HudSlot {
  id: WeaponId;
  mag: number;
  magMax: number;
  reload: number;
  reloadLeft: number;
}

export interface Hud {
  hp: number;
  maxHp: number;
  coins: number;
  level: number;
  state: GameState;
  progress: number;
  remaining: number;
  boss: { name: string; pct: number } | null;
  newType: ZombieId | null;
  itemCd: number; // 0..1 remaining fraction
  itemCdSec: number;
  weapon: WeaponId;
  mag: number;
  magMax: number;
  reload: number; // 0..1 while reloading, -1 otherwise
  slots: HudSlot[];
  inter: number;
  kills: number;
  tier: number;
  tierName: string;
}

const blank = (): Omit<Zombie, 'id' | 'type' | 'def' | 'x' | 'y' | 'sc' | 'w' | 'h' | 'hp' | 'maxHp' | 'speed' | 'dmg' | 'coin' | 'stopX'> => ({
  state: 'walk', atkT: 0.4, atkAnim: 0, anim: Math.random() * 6, hitFlash: 0, slowT: 0, slowAmt: 0, freezeT: 0,
  burnT: 0, burnDps: 0, buffT: 0, knock: 0, chargeT: 0, spT: 4, sumT: 3.5, auraT: 0, phased: false, phaseT: 2,
  enraged: false, dead: false, summoned: false, spawnT: 0,
});

/** Earliest intersection parameter t in [0, 1] of segment (x0,y0)->(x1,y1) with AABB, or -1 if none. */
function segAabb(x0: number, y0: number, x1: number, y1: number, minX: number, minY: number, maxX: number, maxY: number): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let tMin = 0;
  let tMax = 1;
  if (dx === 0) {
    if (x0 < minX || x0 > maxX) return -1;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x0) * inv;
    let t2 = (maxX - x0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return -1;
  }
  if (dy === 0) {
    if (y0 < minY || y0 > maxY) return -1;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - y0) * inv;
    let t2 = (maxY - y0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return -1;
  }
  return tMin;
}

export class Game {
  profile: Profile;
  mode: Mode;
  level: number;
  wave: WaveSpec;
  waveTime = 0;
  waveKills = 0;
  spawnIdx = 0;
  hordeIdx = 0;
  time = 0;
  paused = false;
  state: GameState = 'playing';

  zombies: Zombie[] = [];
  pending: Zombie[] = [];
  projectiles: Projectile[] = [];
  lobs: Lob[] = [];
  particles: Particle[] = [];
  infernoFx = new InfernoFxSystem();
  texts: FloatText[] = [];
  decals: Decal[] = [];
  decalSeq = 0;
  rings: Ring[] = [];
  bolts: Bolt[] = [];
  corpses: Corpse[] = [];
  mines: Mine[] = [];
  turrets: Turret[] = [];

  baseHp = 0;
  baseMax = 0;
  input = { x: 820, y: 460, firing: false, assist: false };
  hero = { angle: 0.2, recoil: 0, flash: 0 };
  mags: Record<WeaponId, number>;
  shake = 0;
  wallFlash = 0;
  freezeFx = 0;
  slowmo = 0;
  plane = -1;
  banner = { text: '', sub: '', t: 0, dur: 1, color: '#efe6d0' };
  stats = { kills: 0, shots: 0, hits: 0, headshots: 0, coins: 0, bonus: 0 };
  inter = 0;
  boss: Zombie | null = null;
  auto = false;
  autoJitter = 0;
  sfx: (n: SfxName) => void = () => {};
  onEnd: (r: Result) => void = () => {};

  /** Independent timing for each carried gun. */
  slots = {} as Record<WeaponId, SlotState>;
  private endT = 0;
  private ended = false;
  private itemCd = 0;
  private itemCdMax = 0;
  private attractT = 0;
  private mineLvl = 0;
  private nextId = 1;
  private hitBuf: { z: Zombie; t: number; hx: number; hy: number }[] = [];

  constructor(profile: Profile, mode: Mode, level: number) {
    this.profile = profile;
    this.mode = mode;
    this.level = level;
    this.mags = {} as Record<WeaponId, number>;
    for (const w of WEAPONS) {
      this.mags[w.id] = weaponStats(w.id, profile.weapons[w.id]).mag;
      this.slots[w.id] = { cd: 0, reloadT: 0 };
    }
    this.wave = buildWave(Math.max(1, level), mode);
    this.syncProfile();
    this.baseHp = this.baseMax;
    if (mode === 'attract') {
      this.auto = true;
      this.wave.entries = [];
      this.wave.hpMul = 2.2; // sturdier extras so the menu battle stays busy
    } else {
      this.startWave();
    }
  }

  // ------------------------------------------------------------------ flow

  private say(text: string, sub = '', dur = 2.6, color = '#efe6d0') {
    this.banner = { text, sub, t: dur, dur, color };
  }

  private startWave() {
    this.wave = buildWave(this.level, this.mode);
    this.waveTime = 0;
    this.waveKills = 0;
    this.spawnIdx = 0;
    this.hordeIdx = 1;
    this.state = 'playing';
    this.mines = [];
    this.mineLvl = 0;
    this.topUpMines();
    const eraStart = this.mode === 'campaign' && (this.level - 1) % 10 === 0;
    const title = this.mode === 'campaign'
      ? eraStart
        ? `LEVEL ${this.level} · ${BASTION_TIERS[this.tier].toUpperCase()}`
        : `LEVEL ${this.level}`
      : `WAVE ${this.level}`;
    if (this.wave.boss) {
      this.say(title, `Boss approaching: ${ZOMBIES[this.wave.boss].name}`, 3.4, '#ff6b6b');
    } else if (this.wave.newType) {
      const d = ZOMBIES[this.wave.newType];
      this.say(title, `New threat: ${d.name} — ${d.desc}`, 4.2);
    } else {
      this.say(title, eraStart ? `New scenario: ${BASTION_TIERS[this.tier]}` : 'Hold the wall', 2.6);
    }
    this.sfx('horde');
  }

  private topUpMines() {
    const lvl = this.profile.defenses.mines;
    if (lvl <= this.mineLvl) return;
    const have = this.mineLvl > 0 ? trapStats('mines', this.mineLvl).count : 0;
    const want = trapStats('mines', lvl).count;
    for (let i = have; i < want; i++) this.mines.push({ x: rand(480, 1060), y: rand(LANE_TOP + 8, LANE_BOTTOM - 4) });
    this.mineLvl = lvl;
  }

  /** Re-read the profile after purchases. */
  syncProfile() {
    const P = this.profile;
    const was = P.equipped;
    normalizeLoadout(P);
    if (P.equipped !== was) {
      for (const w of P.loadout) this.slots[w].reloadT = 0;
      if (this.mags[P.equipped] <= 0) this.reload();
    }
    const max = wallMaxHp(P.base.wall);
    if (this.baseMax && max > this.baseMax) this.baseHp += max - this.baseMax;
    this.baseMax = max;
    normalizeTurretLoadout(P);
    const prev = this.turrets;
    const next: Turret[] = [];
    for (let i = 0; i < P.turretLoadout.length; i++) {
      const id = P.turretLoadout[i];
      const lvl = P.defenses[id];
      if (lvl <= 0) continue;
      let t = prev.find((q) => q.id === id);
      if (!t) {
        t = { id, level: lvl, x: TURRET_X, y: TURRET_SLOT_YS[i], angle: 0, cd: 0.5, flash: 0, beamOn: false, beamX: 0, beamY: 0, tick: 0 };
      } else {
        t.level = lvl;
        t.x = TURRET_X;
        t.y = TURRET_SLOT_YS[i];
      }
      next.push(t);
    }
    this.turrets = next;
    if (this.mode !== 'attract' && this.state !== 'won' && this.state !== 'lost' && this.wave) this.topUpMines();
  }

  startNextWave() {
    if (this.state !== 'intermission') return;
    this.level++;
    this.startWave();
  }

  private waveCleared() {
    const boss = isBossLevel(this.level);
    if (this.mode === 'campaign') {
      const bonus = (60 + 30 * this.level) * (boss ? 2 : 1);
      this.profile.coins += bonus;
      this.stats.bonus += bonus;
      this.state = 'won';
      this.endT = 1.7;
      this.say('LEVEL CLEAR', 'The bastion holds', 2.2, '#b6f36a');
    } else {
      const bonus = 30 + 12 * this.level + (boss ? 150 : 0);
      this.profile.coins += bonus;
      this.stats.bonus += bonus;
      this.baseHp = Math.min(this.baseMax, this.baseHp + this.baseMax * 0.15);
      this.state = 'intermission';
      this.inter = 12;
      this.say(`WAVE ${this.level} CLEARED`, `+${bonus} coins · wall patched up`, 2.6, '#b6f36a');
    }
    this.sfx('win');
  }

  private lose() {
    this.state = 'lost';
    this.baseHp = 0;
    this.endT = 2.3;
    this.input.firing = false;
    this.say('THE BASTION HAS FALLEN', '', 2.6, '#ff6b6b');
    this.sfx('lose');
    for (let i = 0; i < 7; i++) {
      this.lobs.push({ kind: 'fuse', sx: 0, sy: 0, tx: rand(60, 250), ty: rand(260, 640), x: 0, y: 0, t: 0, dur: 0.01, arc: 0, delay: i * 0.22, dmg: 0, radius: 70, enemy: false, style: 'fire' });
    }
  }

  result(): Result {
    const hpPct = clamp(this.baseHp / this.baseMax, 0, 1);
    return {
      won: this.state === 'won',
      mode: this.mode,
      level: this.level,
      kills: this.stats.kills,
      coins: this.stats.coins,
      bonus: this.stats.bonus,
      accuracy: this.stats.shots ? Math.min(1, this.stats.hits / this.stats.shots) : 0,
      headshots: this.stats.headshots,
      hpPct,
      stars: hpPct >= 0.8 ? 3 : hpPct >= 0.4 ? 2 : 1,
    };
  }

  /** Bastion style for the current level (0..4). */
  get tier() {
    return bastionTier(this.mode === 'campaign' ? this.level : this.level);
  }

  /** Zero-allocation reload progress (0..1) for the equipped weapon, or -1 if not reloading. */
  equippedReload(): number {
    const id = this.profile.equipped;
    const s = this.slots[id];
    if (s.reloadT <= 0) return -1;
    const st = weaponStats(id, this.profile.weapons[id]);
    return 1 - s.reloadT / (st.reload * (1 - 0.08 * this.profile.base.reload));
  }

  hud(): Hud {
    const id = this.profile.equipped;
    const st = weaponStats(id, this.profile.weapons[id]);
    const slots = this.profile.loadout.map((w) => {
      const st2 = weaponStats(w, this.profile.weapons[w]);
      const s = this.slots[w];
      return {
        id: w,
        mag: this.mags[w],
        magMax: st2.mag,
        reload: s.reloadT > 0 ? 1 - s.reloadT / (st2.reload * (1 - 0.08 * this.profile.base.reload)) : -1,
        reloadLeft: s.reloadT > 0 ? s.reloadT : 0,
      };
    });
    const total = this.wave.entries.length;
    return {
      hp: Math.max(0, Math.ceil(this.baseHp)),
      maxHp: this.baseMax,
      coins: this.profile.coins,
      level: this.level,
      state: this.state,
      progress: total ? clamp(this.waveKills / total, 0, 1) : 1,
      remaining: Math.max(0, total - this.waveKills),
      tier: this.tier,
      tierName: BASTION_TIERS[this.tier],
      boss: this.boss && !this.boss.dead ? { name: this.boss.def.name, pct: clamp(this.boss.hp / this.boss.maxHp, 0, 1) } : null,
      newType: this.mode === 'campaign' && this.state === 'playing' && this.waveTime < 5.5 ? (this.wave.newType ?? null) : null,
      itemCd: this.itemCd > 0 && this.itemCdMax > 0 ? clamp(this.itemCd / this.itemCdMax, 0, 1) : 0,
      itemCdSec: Math.max(0, this.itemCd),
      weapon: id,
      mag: this.mags[id],
      magMax: st.mag,
      reload: this.slots[id].reloadT > 0 ? 1 - this.slots[id].reloadT / (st.reload * (1 - 0.08 * this.profile.base.reload)) : -1,
      slots,
      inter: this.inter,
      kills: this.stats.kills,
    };
  }

  // ---------------------------------------------------------------- update

  update(raw: number) {
    if (this.paused) return;
    let dt = Math.min(raw, 0.05);
    if (this.slowmo > 0) {
      this.slowmo -= dt;
      dt *= 0.3;
    }
    this.time += dt;
    this.shake *= Math.pow(0.86, dt * 60);
    if (this.shake < 0.05) this.shake = 0;
    if (this.wallFlash > 0) this.wallFlash -= dt;
    if (this.freezeFx > 0) this.freezeFx -= dt;
    if (this.banner.t > 0) this.banner.t -= dt;
    if (this.itemCd > 0) this.itemCd = Math.max(0, this.itemCd - dt);
    if (this.plane >= 0) {
      this.plane += dt;
      if (this.plane > 1.6) this.plane = -1;
    }

    if (this.mode === 'attract') this.updateAttract(dt);
    else this.updateFlow(dt);
    if (this.auto) this.autopilot();

    this.updateHero(dt);
    this.updateTurrets(dt);
    this.updateZombies(dt);
    this.updateProjectiles(dt);
    this.updateLobs(dt);
    this.updateFx(dt);

    if (this.pending.length) {
      this.zombies.push(...this.pending);
      this.pending.length = 0;
    }
    let alive = 0;
    for (const z of this.zombies) if (!z.dead) this.zombies[alive++] = z;
    this.zombies.length = alive;

    const regen = this.profile.base.repair;
    if (regen > 0 && this.state === 'playing' && this.baseHp < this.baseMax) {
      this.baseHp = Math.min(this.baseMax, this.baseHp + regen * 0.8 * dt);
    }
    if (this.state === 'playing' && this.baseHp < this.baseMax * 0.35 && Math.random() < dt * 6) {
      this.smoke(rand(200, WALL_X), rand(330, 690), 1);
    }
  }

  private updateFlow(dt: number) {
    if (this.state === 'playing') {
      this.waveTime += dt;
      const es = this.wave.entries;
      if (this.spawnIdx < es.length && this.zombies.length === 0 && es[this.spawnIdx].t - this.waveTime > 1.2) {
        this.waveTime = es[this.spawnIdx].t - 1.2;
      }
      const hs = this.wave.hordes;
      while (this.hordeIdx < hs.length && this.waveTime >= hs[this.hordeIdx] - 0.6) {
        const last = this.hordeIdx === hs.length - 1;
        if (last && this.wave.boss) {
          this.say(ZOMBIES[this.wave.boss].name.toUpperCase(), 'Boss incoming!', 3, '#ff6b6b');
          this.sfx('boss');
        } else {
          this.say(last ? 'FINAL HORDE' : `HORDE ${this.hordeIdx + 1} / ${hs.length}`, '', 1.8, last ? '#ffb25e' : '#efe6d0');
          this.sfx('horde');
        }
        this.hordeIdx++;
      }
      while (this.spawnIdx < es.length && es[this.spawnIdx].t <= this.waveTime) {
        this.spawn(es[this.spawnIdx].type);
        this.spawnIdx++;
      }
      if (this.spawnIdx >= es.length && this.zombies.length === 0 && this.pending.length === 0) this.waveCleared();
    } else if (this.state === 'intermission') {
      this.inter -= dt;
      if (this.inter <= 0) this.startNextWave();
    } else if (!this.ended) {
      this.endT -= dt;
      if (this.endT <= 0) {
        this.ended = true;
        this.onEnd(this.result());
      }
    }
  }

  private updateAttract(dt: number) {
    this.attractT -= dt;
    if (this.attractT <= 0 && this.zombies.length < 22) {
      this.attractT = rand(0.45, 1.1);
      const pool: ZombieId[] = ['walker', 'walker', 'walker', 'runner', 'crawler', 'brute', 'walker', 'spitter', 'bloater'];
      this.spawn(pool[Math.floor(Math.random() * pool.length)]);
    }
  }

  private autopilot() {
    let best: Zombie | null = null;
    for (const z of this.zombies) {
      if (z.dead || z.phased || z.x > (this.mode === 'attract' ? 700 : W - 30)) continue;
      if (!best || z.x < best.x) best = z;
    }
    if (best) {
      const j = this.autoJitter;
      this.input.x = best.x - (best.state === 'walk' ? best.speed * 0.12 : 0) + rand(-j, j);
      this.input.y = best.y - best.h * 0.6 + rand(-j, j);
      this.input.firing = true;
    } else {
      this.input.firing = false;
    }
  }

  // ----------------------------------------------------------------- spawn

  spawn(type: ZombieId, at?: { x: number; y: number }, summoned = false): Zombie {
    const def = ZOMBIES[type];
    const top = def.boss ? LANE_TOP + 150 : LANE_TOP;
    const bottom = def.boss ? LANE_BOTTOM - 30 : LANE_BOTTOM;
    const y = at ? clamp(at.y, LANE_TOP, LANE_BOTTOM) : rand(top, bottom);
    const depth = 0.96 + (0.24 * (y - LANE_TOP)) / (LANE_BOTTOM - LANE_TOP);
    const sc = def.scale * depth;
    const hp = def.hp * (def.boss ? this.wave.bossHpMul : this.wave.hpMul) * (summoned ? 0.6 : 1);
    const z: Zombie = {
      ...blank(),
      id: this.nextId++,
      type,
      def,
      x: at ? at.x : W + 30 + Math.random() * 50 + (def.boss ? 60 : 0),
      y,
      sc,
      w: def.w * sc,
      h: def.h * sc,
      hp,
      maxHp: hp,
      speed: def.speed * rand(0.88, 1.12) * this.wave.speedMul,
      dmg: def.dmg * this.wave.dmgMul,
      coin: summoned ? Math.ceil(def.coin * 0.25) : def.coin,
      stopX: def.ranged ? rand(def.ranged.min, def.ranged.max) : WALL_X + 8 + def.w * sc * 0.5 + rand(0, 14),
      summoned,
      spawnT: summoned ? 0.6 : 0,
    };
    if (def.boss) this.boss = z;
    (summoned ? this.pending : this.zombies).push(z);
    return z;
  }

  private summon(src: Zombie, type: ZombieId | 'mix', count: number) {
    if (this.zombies.length + this.pending.length > 130) return;
    for (let i = 0; i < count; i++) {
      let t: ZombieId;
      if (type === 'mix') {
        const pool = REGULAR_ZOMBIES.filter((d) => d.threat <= 4 && d.id !== 'necro' && d.unlock <= this.level);
        t = pool[Math.floor(Math.random() * pool.length)].id;
      } else t = type;
      const x = src.x + rand(-90, 40);
      const y = clamp(src.y + rand(-110, 110), LANE_TOP, LANE_BOTTOM);
      this.spawn(t, { x, y }, true);
      this.rings.push({ x, y, maxR: 34, life: 0.5, max: 0.5, color: '#b56bff' });
      for (let k = 0; k < 6; k++) this.particles.push({ x, y, vx: rand(-40, 40), vy: rand(-120, -30), life: 0.6, max: 0.6, size: 3, color: '#b56bff', g: 0, kind: 3, floor: 0 });
    }
  }

  // ------------------------------------------------------------------ hero

  selectWeapon(id: WeaponId) {
    const P = this.profile;
    if (P.weapons[id] <= 0 || !P.loadout.includes(id) || P.equipped === id) return;
    P.equipped = id;
    this.slots[id].cd = Math.max(this.slots[id].cd, 0.15);
    this.sfx('click');
  }

  cycleWeapon(dir: number) {
    const lo = this.profile.loadout;
    if (lo.length < 2) return;
    const i = lo.indexOf(this.profile.equipped);
    this.selectWeapon(lo[(i + dir + lo.length) % lo.length]);
  }

  /** Reloads all carried weapons that are not already full or reloading. */
  reload() {
    let any = false;
    for (const id of this.profile.loadout) {
      if (this.reloadGun(id, false)) any = true;
    }
    if (any) this.sfx('reload');
  }

  /** Reload one specific carried gun (each gun reloads independently). */
  reloadGun(id: WeaponId, playSfx = true): boolean {
    const st = weaponStats(id, this.profile.weapons[id]);
    const s = this.slots[id];
    if (!s || s.reloadT > 0 || this.mags[id] >= st.mag) return false;
    s.reloadT = st.reload * (1 - 0.08 * this.profile.base.reload);
    if (playSfx && id === this.profile.equipped) this.sfx('reload');
    return true;
  }

  private updateHero(dt: number) {
    const P = this.profile;
    let ax = this.input.x;
    let ay = this.input.y;
    if (this.input.assist) {
      let bdSq = 70 * 70;
      for (const z of this.zombies) {
        if (z.dead || z.phased) continue;
        const cy = z.y - z.h * 0.6;
        const dx = z.x - ax;
        const dy = cy - ay;
        const dSq = dx * dx + dy * dy;
        if (dSq < bdSq) {
          bdSq = dSq;
          ax = z.x;
          ay = cy;
        }
      }
    }
    this.hero.angle = clamp(Math.atan2(ay - HERO_Y, ax - HERO_X), -1.25, 1.5);
    if (this.hero.recoil > 0) this.hero.recoil = Math.max(0, this.hero.recoil - dt * 9);
    if (this.hero.flash > 0) this.hero.flash -= dt;
    const can = this.state === 'playing' || this.state === 'intermission';
    if (!can) return;
    for (const id of P.loadout) {
      const s = this.slots[id];
      const st = weaponStats(id, P.weapons[id]);
      if (s.cd > 0) s.cd -= dt;
      if (s.reloadT > 0) {
        s.reloadT -= dt;
        if (s.reloadT <= 0) this.mags[id] = st.mag;
      }
      if (this.mags[id] > st.mag) this.mags[id] = st.mag;
    }
    if (!this.input.firing) return;
    const id = P.equipped;
    const st = weaponStats(id, P.weapons[id]);
    const s = this.slots[id];
    if (s.cd > 0 || s.reloadT > 0) return;
    if (this.mags[id] <= 0) {
      this.reloadGun(id);
      return;
    }
    const aimA = this.hero.angle;
    const def = WEAPON_MAP[id];
    const mx = HERO_X + Math.cos(aimA) * def.len;
    const my = HERO_Y + Math.sin(aimA) * def.len;
    const dmg = st.dmg * (1 + 0.1 * P.base.marksman);
    for (let i = 0; i < def.pellets; i++) {
      const a = aimA + (Math.random() - 0.5) * 2 * def.spread;
      const kind: Projectile['kind'] =
        id === 'rocket' ? 'rocket'
        : id === 'plasma' ? 'plasma'
        : id === 'grenade' ? 'grenade'
        : id === 'arc_cannon' ? 'arc'
        : id === 'railgun' ? 'rail'
        : 'bullet';
      this.projectiles.push({
        x: mx, y: my, dx: Math.cos(a), dy: Math.sin(a), speed: def.speed * rand(0.95, 1.05), dmg, type: def.type,
        kind,
        pierce: def.pierce, hit: def.pierce > 0 ? [] : null, splash: def.splash,
        maxDist: def.splash ? (ay < HORIZON ? 2500 : Math.max(60, Math.hypot(ax - mx, ay - my))) : 0,
        dist: 0, crit: def.crit, knock: def.knock, hero: true, counted: false, dead: false,
      });
    }
    this.stats.shots += def.pellets;
    this.mags[id]--;
    s.cd = 1 / st.rate;
    this.hero.recoil = 1;
    this.hero.flash = 0.05;
    this.shake = Math.min(12, this.shake + def.shake * 0.35);
    this.sfx(id);
    if (id !== 'rocket' && id !== 'plasma' && id !== 'grenade' && id !== 'arc_cannon' && id !== 'railgun' && this.particles.length < 600) {
      this.particles.push({ x: HERO_X + 4, y: HERO_Y - 2, vx: rand(-90, -30), vy: rand(-160, -90), life: 0.7, max: 0.7, size: 2, color: '#e8c15a', g: 700, kind: 0, floor: 238 });
    }
    if (this.mags[id] <= 0) this.reloadGun(id);
  }

  // ----------------------------------------------------------------- items

  useItem(id: ItemId): boolean {
    const P = this.profile;
    if ((this.state !== 'playing' && this.state !== 'intermission') || this.itemCd > 0 || P.items[id] <= 0) return false;
    const scale = 1 + 0.08 * (this.level - 1);
    switch (id) {
      case 'grenade': {
        const tx = clamp(this.input.x, WALL_X + 40, W - 10);
        const ty = clamp(this.input.y, LANE_TOP - 10, LANE_BOTTOM + 20);
        this.lobs.push({ kind: 'grenade', sx: HERO_X + 10, sy: HERO_Y - 8, tx, ty, x: HERO_X, y: HERO_Y, t: 0, dur: 0.75, arc: 130, delay: 0, dmg: 240 * scale, radius: 115, enemy: false, style: 'fire' });
        this.itemCd = this.itemCdMax = 0.35;
        this.sfx('throw');
        break;
      }
      case 'airstrike': {
        for (let i = 0; i < 10; i++) {
          const x = 360 + i * 92 + rand(-25, 25);
          const y = rand(LANE_TOP + 20, LANE_BOTTOM - 10);
          this.lobs.push({ kind: 'bomb', sx: x - 150, sy: -50, tx: x, ty: y, x: 0, y: 0, t: 0, dur: 0.5, arc: 0, delay: 0.45 + i * 0.11, dmg: 420 * scale, radius: 125, enemy: false, style: 'fire' });
        }
        this.plane = 0;
        this.itemCd = this.itemCdMax = 2;
        this.sfx('jet');
        break;
      }
      case 'cryo': {
        for (const z of this.zombies) if (!z.dead) z.freezeT = 5;
        this.freezeFx = 0.6;
        this.rings.push({ x: WALL_X, y: 490, maxR: 1100, life: 0.7, max: 0.7, color: '#aee8ff' });
        this.itemCd = this.itemCdMax = 1;
        this.sfx('freeze');
        break;
      }
      case 'kit': {
        if (this.baseHp >= this.baseMax) return false;
        this.baseHp = Math.min(this.baseMax, this.baseHp + this.baseMax * 0.4);
        for (let i = 0; i < 16; i++) this.particles.push({ x: rand(190, WALL_X), y: rand(340, 680), vx: 0, vy: rand(-70, -30), life: 0.9, max: 0.9, size: 4, color: '#7dff8a', g: 0, kind: 3, floor: 0 });
        this.itemCd = this.itemCdMax = 0.5;
        this.sfx('heal');
        break;
      }
    }
    P.items[id]--;
    return true;
  }

  // --------------------------------------------------------------- turrets

  private pick(ox: number, oy: number, range: number, mode: 'first' | 'strong'): Zombie | null {
    let best: Zombie | null = null;
    let bv = Infinity;
    const rangeSq = range * range;
    for (const z of this.zombies) {
      if (z.dead || z.phased || z.spawnT > 0 || z.x > W - 15) continue;
      const dx = z.x - ox;
      const dy = z.y - z.h * 0.5 - oy;
      if (dx * dx + dy * dy > rangeSq) continue;
      const v = mode === 'first' ? z.x : -z.hp;
      if (v < bv) {
        bv = v;
        best = z;
      }
    }
    return best;
  }

  private updateTurrets(dt: number) {
    for (const t of this.turrets) {
      const st = turretStats(t.id, t.level);
      t.cd -= dt;
      if (t.flash > 0) t.flash -= dt;
      const ox = t.x + 2;
      const oy = t.y - 26;
      if (this.state === 'lost') {
        t.beamOn = false;
        continue;
      }
      switch (t.id) {
        case 'gun': {
          const z = this.pick(ox, oy, st.range, 'first');
          if (!z) break;
          const d = Math.hypot(z.x - ox, z.y - oy);
          const lead = z.state === 'walk' && z.freezeT <= 0 ? z.speed * (d / 1500) : 0;
          const a = Math.atan2(z.y - z.h * 0.55 - oy, z.x - lead - ox);
          t.angle = a;
          if (t.cd <= 0) {
            t.cd = 1 / st.rate;
            t.flash = 0.05;
            const sp = a + rand(-0.02, 0.02);
            this.projectiles.push({ x: ox + Math.cos(a) * 26, y: oy + Math.sin(a) * 26, dx: Math.cos(sp), dy: Math.sin(sp), speed: 1500, dmg: st.dmg, type: 'bullet', kind: 'bullet', pierce: 0, hit: null, splash: 0, maxDist: 0, dist: 0, crit: 1, knock: 10, hero: false, counted: true, dead: false });
            this.sfx('turret');
          }
          break;
        }
        case 'mortar': {
          if (t.cd > 0) break;
          const z = this.pick(ox, oy, st.range, 'first');
          if (!z) break;
          t.cd = 1 / st.rate;
          t.flash = 0.12;
          const moving = z.state === 'walk' && z.freezeT <= 0;
          const tx = Math.max(z.stopX, z.x - (moving ? z.speed * 0.9 : 0));
          this.lobs.push({ kind: 'mortar', sx: ox + 14, sy: oy - 16, tx, ty: z.y, x: ox, y: oy, t: 0, dur: 0.95, arc: 190, delay: 0, dmg: st.dmg, radius: st.splash, enemy: false, style: 'fire' });
          this.smoke(ox + 16, oy - 18, 3);
          this.sfx('mortar');
          break;
        }
        case 'frost': {
          if (t.cd > 0) break;
          let any = false;
          const frostRangeSq = st.range * st.range;
          for (const z of this.zombies) {
            if (z.dead) continue;
            const dx = z.x - t.x;
            const dy = (z.y - t.y) * 1.2;
            if (dx * dx + dy * dy > frostRangeSq) continue;
            any = true;
            z.slowT = 2.2;
            z.slowAmt = Math.max(z.slowAmt, st.slow);
            if (!z.phased) this.damage(z, st.dmg, 'energy', { silent: true });
          }
          if (any) {
            t.cd = 1 / st.rate;
            t.flash = 0.4;
            this.rings.push({ x: t.x, y: t.y, maxR: st.range, life: 0.6, max: 0.6, color: '#8fdcff' });
          }
          break;
        }
        case 'tesla': {
          if (t.cd > 0) break;
          let cur = this.pick(ox, oy, st.range, 'first');
          if (!cur) break;
          t.cd = 1 / st.rate;
          t.flash = 0.18;
          let px = ox;
          let py = oy - 12;
          const hit: Zombie[] = [];
          for (let i = 0; i < st.chains && cur; i++) {
            hit.push(cur);
            const cx: number = cur.x;
            const cy: number = cur.y - cur.h * 0.55;
            this.addBolt(px, py, cx, cy);
            this.damage(cur, st.dmg * Math.pow(0.85, i), 'energy');
            px = cx;
            py = cy;
            let next: Zombie | null = null;
            const chainMax = Math.round(190 * 1.1);
            let ndSq = chainMax * chainMax;
            for (const z of this.zombies) {
              if (z.dead || z.phased || hit.includes(z) || z.x > W - 15) continue;
              const dx = z.x - cx;
              const dy = z.y - z.h * 0.55 - cy;
              const dSq = dx * dx + dy * dy;
              if (dSq < ndSq) {
                ndSq = dSq;
                next = z;
              }
            }
            cur = next;
          }
          this.sfx('zap');
          break;
        }
        case 'laser': {
          const z = this.pick(ox, oy, st.range, 'strong');
          if (!z) {
            t.beamOn = false;
            break;
          }
          t.beamOn = true;
          t.beamX = z.x;
          t.beamY = z.y - z.h * 0.55;
          t.angle = Math.atan2(t.beamY - oy, t.beamX - ox);
          t.tick += dt;
          while (t.tick >= 0.2) {
            t.tick -= 0.2;
            this.damage(z, st.dmg * 0.2, 'energy');
            this.sparks(t.beamX, t.beamY, 2, '#ff8a6b');
          }
          break;
        }
        case 'flame': {
          const z = this.pick(ox, oy, st.range, 'first');
          if (!z) {
            const idle = 0.08 + Math.sin(this.time * 1.4) * 0.06;
            t.angle += (idle - t.angle) * Math.min(1, dt * 4);
            break;
          }
          const fx0 = t.x;
          const fy0 = t.y - 35.5;
          const sweep = Math.sin(this.time * 5.2) * 0.11;
          const targetA = clamp(Math.atan2(z.y - z.h * 0.5 - fy0, z.x - fx0) + sweep, -0.55, 0.55);
          t.angle += (targetA - t.angle) * Math.min(1, dt * 10);
          t.flash = 0.2;
          // Match exact drawTurret(tu.x, tu.y - 4) + (-31.5) pivot + (angle * 0.85) rotation
          this.infernoFx.emitStream(t.x - 2, t.y - 9.5, t.angle * 0.85, t.level, clamp(t.y + 12, LANE_TOP, LANE_BOTTOM), dt);
          this.sfx('flame');
          if (t.cd > 0) break;
          t.cd = 1 / st.rate;
          const rangeSq = st.range * st.range;
          const burnDps = st.dmg * 0.45;
          const isElite = t.level >= 5;
          for (const target of this.zombies) {
            if (target.dead || target.phased || target.spawnT > 0 || target.x > W - 10) continue;
            const dx = target.x - ox;
            const dy = target.y - target.h * 0.5 - oy;
            if (dx * dx + dy * dy > rangeSq) continue;
            const ta = Math.atan2(dy, dx);
            if (Math.abs(ta - t.angle) > 0.34) continue;
            this.damage(target, st.dmg, 'fire', { silent: true });
            target.burnT = Math.max(target.burnT, 3);
            target.burnDps = Math.max(target.burnDps, burnDps);
            target.burnElite = target.burnElite || isElite;
          }
          break;
        }
        case 'missile': {
          const z = this.pick(ox, oy, st.range, 'strong');
          if (!z) break;
          const a = clamp(Math.atan2(z.y - z.h * 0.5 - oy, z.x - ox), -0.95, 0.5);
          t.angle = a;
          if (t.cd > 0) break;
          t.cd = 1 / st.rate;
          t.flash = 0.22;
          const count = st.salvo || 2;
          for (let i = 0; i < count; i++) {
            const spreadA = a + (i - (count - 1) / 2) * 0.16 - 0.18;
            this.projectiles.push({
              x: ox + 10, y: oy - 16 + (i - (count - 1) / 2) * 5,
              dx: Math.cos(spreadA), dy: Math.sin(spreadA),
              speed: 580 + rand(-30, 50), dmg: st.dmg, type: 'explosive',
              kind: 'missile', pierce: 0, hit: null, splash: st.splash,
              maxDist: 1600, dist: 0, crit: 1, knock: 140, hero: false, counted: true, dead: false,
              targetId: z.id,
            });
          }
          this.smoke(ox + 12, oy - 16, 4);
          this.sfx('missile');
          break;
        }
      }
    }
  }

  private addBolt(x0: number, y0: number, x1: number, y1: number, color = '#9fd8ff') {
    const pts: number[] = [x0, y0];
    const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 28));
    for (let i = 1; i < n; i++) {
      const f = i / n;
      pts.push(x0 + (x1 - x0) * f + rand(-11, 11), y0 + (y1 - y0) * f + rand(-11, 11));
    }
    pts.push(x1, y1);
    this.bolts.push({ pts, life: 0.16, max: 0.16, color });
    this.sparks(x1, y1, 4, color);
  }

  private chainArc(first: Zombie, hx: number, hy: number, dmg: number, knock: number, crit: number, hero: boolean) {
    const head = crit > 1 && first.type !== 'crawler' && first.y - hy > first.h * 0.74;
    if (head && hero) this.stats.headshots++;
    const hit: Zombie[] = [];
    let cur: Zombie | null = first;
    let px = hx;
    let py = hy;
    const maxChain = 6;
    const jumpMaxSq = 220 * 220;
    for (let i = 0; i < maxChain && cur; i++) {
      hit.push(cur);
      const cx = cur.x;
      const cy = cur.y - cur.h * 0.55;
      if (i > 0) this.addBolt(px, py, cx, cy, '#a6b8ff');
      else this.sparks(hx, hy, 5, '#c2d0ff');
      const mult = i === 0 && head ? crit : Math.pow(0.82, i);
      this.damage(cur, dmg * mult, 'energy', { crit: i === 0 && head, knock: i === 0 ? knock : 0 });
      cur.slowT = Math.max(cur.slowT, 0.45);
      cur.slowAmt = Math.max(cur.slowAmt, 0.45);
      px = cx;
      py = cy;
      let next: Zombie | null = null;
      let ndSq = jumpMaxSq;
      for (const z of this.zombies) {
        if (z.dead || z.phased || z.spawnT > 0 || hit.includes(z) || z.x > W - 10) continue;
        const dx = z.x - cx;
        const dy = z.y - z.h * 0.55 - cy;
        const dSq = dx * dx + dy * dy;
        if (dSq < ndSq) {
          ndSq = dSq;
          next = z;
        }
      }
      cur = next;
    }
  }

  // --------------------------------------------------------------- zombies

  private updateZombies(dt: number) {
    const P = this.profile;
    const wire = P.defenses.wire > 0 ? trapStats('wire', P.defenses.wire) : null;
    const trench = P.defenses.trench > 0 ? trapStats('trench', P.defenses.trench) : null;
    const mineDmg = P.defenses.mines > 0 ? trapStats('mines', P.defenses.mines).dmg : 0;

    for (const z of this.zombies) {
      if (z.dead) continue;
      if (z.hitFlash > 0) z.hitFlash -= dt;
      if (z.atkAnim > 0) z.atkAnim -= dt;
      if (z.spawnT > 0) {
        z.spawnT -= dt;
        continue;
      }
      if (z.burnT > 0) {
        z.burnT -= dt;
        this.damage(z, z.burnDps * dt, 'fire', { silent: true });
        if (Math.random() < 0.35 * (dt * 60)) {
          this.infernoFx.emitBurnEmber(z.x, z.y - z.h * 0.55, !!z.burnElite);
        }
        if (z.dead) continue;
        if (z.burnT <= 0) z.burnElite = false;
      }
      let mult = 1;
      if (z.freezeT > 0) {
        z.freezeT -= dt;
        mult = z.def.boss ? 0.4 : 0;
      }
      if (z.slowT > 0) {
        z.slowT -= dt;
        mult *= 1 - z.slowAmt * (z.def.boss ? 0.5 : 1);
        if (z.slowT <= 0) z.slowAmt = 0;
      }
      if (z.buffT > 0) {
        z.buffT -= dt;
        mult *= 1.45;
      }
      if (z.enraged) mult *= 1.5;
      const act = mult > 0 ? dt : 0;

      if (z.type === 'phantom' && act > 0) {
        z.phaseT -= dt;
        if (z.phaseT <= 0) {
          z.phased = !z.phased;
          z.phaseT = z.phased ? 1.3 : 2.6;
        }
      }
      if (z.knock > 0) {
        z.x = Math.min(W + 40, z.x + z.knock * dt);
        z.knock -= 520 * dt;
      }

      const ab = z.def.ability;
      if (ab && act > 0) {
        if (ab.aura) {
          z.auraT -= dt;
          if (z.auraT <= 0) {
            z.auraT = 0.4;
            for (const o of this.zombies) {
              if (o !== z && !o.dead && !o.def.boss && Math.abs(o.x - z.x) < 170 && Math.abs(o.y - z.y) < 120) o.buffT = 0.6;
            }
          }
        }
        if (ab.summon && z.x < W - 40) {
          z.sumT -= dt;
          if (z.sumT <= 0) {
            z.sumT = ab.summon.interval;
            this.summon(z, ab.summon.type, ab.summon.count);
          }
        }
        if (ab.charge && z.state === 'walk') {
          z.spT -= dt;
          if (z.spT <= 0 && z.x - z.stopX > 160 && z.x < W - 30) {
            z.spT = ab.charge;
            z.chargeT = 1.3;
            this.rings.push({ x: z.x, y: z.y, maxR: 120, life: 0.5, max: 0.5, color: '#ff5a5a' });
            this.sfx('boss');
          }
        }
        if (ab.enrage && !z.enraged && z.hp < z.maxHp * 0.5) {
          z.enraged = true;
          this.say(`${z.def.name.toUpperCase()} IS ENRAGED`, '', 2.2, '#ff6b6b');
          this.rings.push({ x: z.x, y: z.y, maxR: 220, life: 0.7, max: 0.7, color: '#ff3d3d' });
          this.shake = 12;
          this.sfx('boss');
        }
      }

      if (z.x > z.stopX) {
        z.state = 'walk';
        let sp = z.speed * mult;
        if (z.chargeT > 0) {
          z.chargeT -= dt;
          sp *= 3.2;
        }
        z.x -= sp * dt;
        z.anim += dt * (sp > 0 ? 2 + sp * 0.11 : 0);
        if (wire && z.x > WIRE_X0 && z.x < WIRE_X1) {
          z.slowT = Math.max(z.slowT, 0.25);
          z.slowAmt = Math.max(z.slowAmt, wire.slow);
          this.damage(z, wire.dps * dt, 'fire', { silent: true });
        }
        if (trench && z.x > TRENCH_X0 && z.x < TRENCH_X1) {
          z.burnT = 3;
          z.burnDps = trench.dps;
        }
        if (mineDmg && this.mines.length) {
          for (let i = 0; i < this.mines.length; i++) {
            const m = this.mines[i];
            if (Math.abs(z.x - m.x) < 16 + z.w * 0.3 && Math.abs(z.y - m.y) < 20) {
              this.mines.splice(i, 1);
              this.explode(m.x, m.y, 90, mineDmg, 'fire');
              break;
            }
          }
        }
      } else {
        z.state = 'attack';
        z.chargeT = 0;
        z.anim += act * 2;
        // stuck inside the wire while attacking still hurts
        if (wire && z.x < WIRE_X1 && z.x > WIRE_X0) this.damage(z, wire.dps * dt * 0.5, 'fire', { silent: true });
        z.atkT -= act * (z.enraged ? 1.4 : 1);
        if (z.atkT <= 0 && !z.dead) this.zombieAttack(z);
      }
    }
  }

  private zombieAttack(z: Zombie) {
    const r = z.def.ranged;
    if (r) {
      z.atkT = r.interval;
      z.atkAnim = 0.35;
      const sx = z.x - 8 * z.sc;
      const sy = z.y - z.h * 0.78;
      const tx = WALL_X - 16 + rand(-12, 6);
      const ty = clamp(z.y - 24 + rand(-40, 40), 335, 690);
      const d = Math.hypot(tx - sx, ty - sy);
      this.lobs.push({ kind: r.shot, sx, sy, tx, ty, x: sx, y: sy, t: 0, dur: clamp(d / 560, 0.5, 1.3), arc: 50 + d * 0.14, delay: 0, dmg: r.dmg * this.wave.dmgMul, radius: 0, enemy: true, style: r.shot === 'acid' ? 'acid' : 'fire' });
      this.sfx('spit');
    } else if (z.type === 'bloater') {
      z.dead = true;
      if (!z.summoned) this.waveKills++;
      this.explodeFx(z.x - 8, z.y - 10, 80, 'acid');
      this.damageBase(z.dmg, null, z.y - 20);
      this.sfx('explode');
    } else {
      z.atkT = z.def.atkRate;
      z.atkAnim = 0.3;
      this.damageBase(z.dmg, z, z.y - z.h * 0.4);
    }
  }

  damageBase(amount: number, attacker: Zombie | null, y: number) {
    if (this.mode === 'attract') {
      this.debris(y);
      return;
    }
    if (this.state !== 'playing') return;
    const P = this.profile;
    const a = amount * (1 - 0.08 * P.base.armor);
    this.baseHp -= a;
    this.wallFlash = 0.12;
    this.shake = Math.min(12, this.shake + 1.2 + a * 0.06);
    this.sfx('wall');
    this.debris(y);
    if (attacker && P.base.thorns > 0) this.damage(attacker, 10 * P.base.thorns, 'explosive');
    if (this.baseHp <= 0) this.lose();
  }

  private debris(y: number) {
    if (this.particles.length > 560) return;
    for (let i = 0; i < 4; i++) {
      this.particles.push({ x: WALL_X + 2, y: clamp(y, 330, 700) + rand(-8, 8), vx: rand(20, 110), vy: rand(-120, -20), life: 0.6, max: 0.6, size: rand(2, 4), color: Math.random() < 0.5 ? '#8a8f9c' : '#5c5346', g: 500, kind: 0, floor: 0 });
    }
  }

  damage(z: Zombie, amount: number, type: DamageType, o: { crit?: boolean; knock?: number; silent?: boolean } = {}) {
    if (z.dead) return;
    if (type === 'bullet' && z.def.armor) amount *= 1 - z.def.armor;
    z.hp -= amount;
    if (!o.silent) {
      z.hitFlash = 0.07;
      let merged = false;
      if (!o.crit) {
        for (let i = this.texts.length - 1; i >= 0; i--) {
          const tx = this.texts[i];
          if (tx.zid === z.id && !tx.coin && tx.color === '#ffffff' && tx.life > tx.max - 0.16) {
            const total = (tx.val ?? 0) + amount;
            tx.val = total;
            tx.text = String(Math.max(1, Math.round(total)));
            tx.life = tx.max;
            tx.x = z.x + rand(-5, 5);
            tx.y = z.y - z.h - 6;
            merged = true;
            break;
          }
        }
      }
      if (!merged && this.texts.length < 48) {
        this.texts.push({
          x: z.x + rand(-9, 9), y: z.y - z.h - 6, vy: -46, life: 0.65, max: 0.65,
          text: String(Math.max(1, Math.round(amount))), color: o.crit ? '#ffd34a' : '#ffffff', size: o.crit ? 18 : 12,
          zid: z.id, val: amount,
        });
      }
    }
    if (o.knock && !z.def.boss) z.knock = Math.max(z.knock, o.knock / (z.def.scale * z.def.scale));
    if (z.hp <= 0) this.kill(z);
  }

  private kill(z: Zombie) {
    z.dead = true;
    z.hp = 0;
    this.stats.kills++;
    if (!z.summoned) this.waveKills++;
    if (this.mode !== 'attract') {
      const coin = Math.max(1, Math.round(z.coin * this.wave.coinMul * (1 + 0.1 * this.profile.base.scavenger)));
      this.profile.coins += coin;
      this.stats.coins += coin;
      if (z.def.boss || this.texts.length < 64) {
        this.texts.push({ x: z.x, y: z.y - z.h - 18, vy: -34, life: 1, max: 1, text: `+${coin}`, color: '#ffc94a', size: z.def.boss ? 26 : 14, coin: true });
      }
      this.sfx('coin');
    }
    this.blood(z.x, z.y - z.h * 0.5, z.def.boss ? 40 : 9, z.def.blood, z.y);
    if (z.burnT > 0) this.infernoFx.emitKillBurst(z.x, z.y - z.h * 0.45, !!z.burnElite);
    this.decals.push({ x: z.x + rand(-6, 6), y: z.y + rand(-2, 3), r: (10 + Math.random() * 8) * z.sc, color: z.def.blood, rot: Math.random() * 3 });
    this.decalSeq++;
    if (this.decals.length > 90) this.decals.shift();
    this.corpses.push({ z, t: 0 });
    if (this.corpses.length > 20) this.corpses.shift();
    this.sfx('die');
    if (z.type === 'bloater') {
      this.lobs.push({ kind: 'fuse', sx: 0, sy: 0, tx: z.x, ty: z.y, x: 0, y: 0, t: 0, dur: 0.01, arc: 0, delay: 0.12, dmg: 75 * this.wave.hpMul, radius: 95, enemy: false, style: 'acid' });
    }
    if (z.def.boss) {
      if (this.boss === z) this.boss = null;
      this.slowmo = 1.1;
      this.shake = 12;
      this.say(`${z.def.name.toUpperCase()} SLAIN`, '', 2.4, '#ffc94a');
      for (let i = 0; i < 5; i++) {
        this.lobs.push({ kind: 'fuse', sx: 0, sy: 0, tx: z.x + rand(-50, 50), ty: z.y - rand(0, z.h * 0.8), x: 0, y: 0, t: 0, dur: 0.01, arc: 0, delay: i * 0.1, dmg: 0, radius: 80, enemy: false, style: 'fire' });
      }
    }
  }

  explode(x: number, y: number, r: number, dmg: number, style: 'fire' | 'acid') {
    if (dmg > 0) {
      for (const z of this.zombies) {
        if (z.dead || z.phased) continue;
        const rr = r + z.w * 0.4;
        const dx = z.x - x;
        const dy = (z.y - y) * 1.4;
        const dSq = dx * dx + dy * dy;
        if (dSq < rr * rr) {
          const d = Math.sqrt(dSq);
          this.damage(z, dmg * (1 - (0.55 * d) / rr), 'explosive', { knock: 150 });
        }
      }
    }
    this.explodeFx(x, y, r, style);
    this.sfx('explode');
  }

  private explodeFx(x: number, y: number, r: number, style: 'fire' | 'acid') {
    const acid = style === 'acid';
    this.rings.push({ x, y, maxR: r, life: 0.35, max: 0.35, color: acid ? '#c8ff5a' : '#ffd08a' });
    this.shake = Math.min(12, this.shake + r * 0.07);
    if (this.particles.length < 600) {
      this.particles.push({ x, y: y - 10, vx: 0, vy: 0, life: 0.22, max: 0.22, size: r * 0.9, color: acid ? '#b6ff4a' : '#ffb347', g: 0, kind: 3, floor: 0 });
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = rand(80, 320);
        this.particles.push({ x, y: y - 8, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6 - 90, life: rand(0.3, 0.7), max: 0.7, size: rand(2, 4), color: acid ? '#d6ff7a' : Math.random() < 0.5 ? '#ffd35e' : '#ff7a2d', g: 300, kind: 2, floor: 0 });
      }
      this.smoke(x, y - 10, 6);
    }
    this.decals.push({ x, y, r: r * 0.45, color: acid ? '#3d4a16' : '#15120f', rot: Math.random() * 3 });
    this.decalSeq++;
    if (this.decals.length > 90) this.decals.shift();
  }

  // ----------------------------------------------------------- projectiles

  private updateProjectiles(dt: number) {
    const zombies = this.zombies;
    const hitBuf = this.hitBuf;
    for (const p of this.projectiles) {
      if (p.kind === 'missile') {
        const maxRangeSq = 460 * 460;
        let best: Zombie | null = null;
        if (p.targetId !== undefined) {
          for (let i = 0; i < zombies.length; i++) {
            const z = zombies[i];
            if (z.id !== p.targetId) continue;
            if (!z.dead && !z.phased && z.spawnT <= 0 && z.x <= W - 5) {
              const dx = z.x - p.x;
              const dy = z.y - z.h * 0.5 - p.y;
              if (dx * dx + dy * dy <= maxRangeSq) best = z;
            }
            break;
          }
        }
        if (!best) {
          let bdSq = maxRangeSq;
          for (let i = 0; i < zombies.length; i++) {
            const z = zombies[i];
            if (z.dead || z.phased || z.spawnT > 0 || z.x > W - 5) continue;
            const dx = z.x - p.x;
            const dy = z.y - z.h * 0.5 - p.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < bdSq) {
              bdSq = dSq;
              best = z;
            }
          }
          p.targetId = best?.id;
        }
        if (best) {
          const tx = best.x - p.x;
          const ty = best.y - best.h * 0.5 - p.y;
          const tl = Math.hypot(tx, ty) || 1;
          const turn = Math.min(1, dt * 6.5);
          const nx = p.dx + (tx / tl - p.dx) * turn;
          const ny = p.dy + (ty / tl - p.dy) * turn;
          const nl = Math.hypot(nx, ny) || 1;
          p.dx = nx / nl;
          p.dy = ny / nl;
        }
      }
      const total = p.speed * dt;
      const x0 = p.x;
      const y0 = p.y;
      let move = total;
      let reachMax = false;
      if (p.splash && p.dist + total >= p.maxDist) {
        move = Math.max(0, p.maxDist - p.dist);
        reachMax = true;
      }
      const x1 = x0 + p.dx * move;
      const y1 = y0 + p.dy * move;
      p.dist += move;

      if (p.pierce <= 0) {
        // Fast path: find earliest hit along segment with zero extra allocations.
        let bestT = 2;
        let bestZ: Zombie | null = null;
        for (let i = 0; i < zombies.length; i++) {
          const z = zombies[i];
          if (z.dead || z.phased || z.spawnT > 0) continue;
          const hw = z.w * 0.5 + 3;
          const t = segAabb(x0, y0, x1, y1, z.x - hw, z.y - z.h, z.x + hw, z.y);
          if (t >= 0 && t < bestT) {
            if (p.hit && p.hit.includes(z.id)) continue;
            bestT = t;
            bestZ = z;
          }
        }
        if (bestZ) {
          const hx = x0 + (x1 - x0) * bestT;
          const hy = y0 + (y1 - y0) * bestT;
          p.x = hx;
          p.y = hy;
          if (p.hero && !p.counted) {
            p.counted = true;
            this.stats.hits++;
          }
          if (p.splash) {
            this.explode(bestZ.x, bestZ.y, p.splash, p.dmg, 'fire');
          } else if (p.kind === 'arc') {
            this.chainArc(bestZ, hx, hy, p.dmg, p.knock, p.crit, p.hero);
          } else {
            const head = p.crit > 1 && bestZ.type !== 'crawler' && bestZ.y - hy > bestZ.h * 0.74;
            if (head && p.hero) this.stats.headshots++;
            this.damage(bestZ, p.dmg * (head ? p.crit : 1), p.type, { crit: head, knock: p.knock });
            if (bestZ.def.armor && p.type === 'bullet') this.sparks(hx, hy, 3, '#ffe9a3');
            else this.blood(hx, hy, 3, bestZ.def.blood, bestZ.y);
          }
          p.dead = true;
        } else {
          p.x = x1;
          p.y = y1;
          if (reachMax && p.splash) {
            this.explode(p.x, p.y, p.splash, p.dmg, 'fire');
            p.dead = true;
          }
        }
      } else {
        // Piercing path: collect all segment hits sorted front-to-back.
        hitBuf.length = 0;
        for (let i = 0; i < zombies.length; i++) {
          const z = zombies[i];
          if (z.dead || z.phased || z.spawnT > 0) continue;
          const hw = z.w * 0.5 + 3;
          const t = segAabb(x0, y0, x1, y1, z.x - hw, z.y - z.h, z.x + hw, z.y);
          if (t < 0) continue;
          if (p.hit && p.hit.includes(z.id)) continue;
          hitBuf.push({ z, t, hx: x0 + (x1 - x0) * t, hy: y0 + (y1 - y0) * t });
        }
        if (hitBuf.length > 1) hitBuf.sort((a, b) => a.t - b.t);
        p.x = x1;
        p.y = y1;
        for (let i = 0; i < hitBuf.length; i++) {
          const { z, hx, hy } = hitBuf[i];
          if (p.hero && !p.counted) {
            p.counted = true;
            this.stats.hits++;
          }
          const head = p.crit > 1 && z.type !== 'crawler' && z.y - hy > z.h * 0.74;
          if (head && p.hero) this.stats.headshots++;
          this.damage(z, p.dmg * (head ? p.crit : 1), p.type, { crit: head, knock: p.knock });
          if (z.def.armor && p.type === 'bullet') this.sparks(hx, hy, 3, '#ffe9a3');
          else if (p.kind === 'rail') this.sparks(hx, hy, 5, '#ffd47a');
          else this.blood(hx, hy, 3, z.def.blood, z.y);
          if (p.hit) p.hit.push(z.id);
          if (p.pierce-- <= 0) {
            p.x = hx;
            p.y = hy;
            p.dead = true;
            break;
          }
        }
      }

      if ((p.kind === 'rocket' || p.kind === 'missile') && !p.dead && this.particles.length < 600) {
        this.particles.push({ x: p.x - p.dx * 8, y: p.y - p.dy * 8, vx: rand(-10, 10), vy: rand(-20, 0), life: p.kind === 'missile' ? 0.32 : 0.5, max: p.kind === 'missile' ? 0.32 : 0.5, size: p.kind === 'missile' ? 3 : 4, color: p.kind === 'missile' ? '#d4d8de' : '#b9b9b9', g: 0, kind: 1, floor: 0 });
      }
      if (p.x > W + 40 || p.x < -40 || p.y > H + 40 || p.y < -40) p.dead = true;
    }
    let n = 0;
    for (const p of this.projectiles) if (!p.dead) this.projectiles[n++] = p;
    this.projectiles.length = n;
  }

  private updateLobs(dt: number) {
    let n = 0;
    for (const l of this.lobs) {
      if (l.delay > 0) {
        l.delay -= dt;
        this.lobs[n++] = l;
        continue;
      }
      l.t += dt / l.dur;
      if (l.t >= 1) {
        if (l.enemy) {
          this.damageBase(l.dmg, null, l.ty);
          this.sparks(l.tx, l.ty, 6, l.kind === 'acid' ? '#b6ff4a' : l.kind === 'bolt' ? '#c77dff' : '#b0b0b0');
          if (l.kind === 'rock') {
            this.shake = Math.min(12, this.shake + 5);
            this.smoke(l.tx, l.ty, 4);
          }
        } else {
          this.explode(l.tx, l.ty, l.radius, l.dmg, l.style);
        }
        continue;
      }
      const f = l.t;
      l.x = l.sx + (l.tx - l.sx) * f;
      l.y = l.sy + (l.ty - l.sy) * f - Math.sin(f * Math.PI) * l.arc;
      this.lobs[n++] = l;
    }
    this.lobs.length = n;
  }

  // -------------------------------------------------------------------- fx

  private blood(x: number, y: number, count: number, color: string, floor: number) {
    if (this.particles.length > 560) return;
    for (let i = 0; i < count; i++) {
      this.particles.push({ x, y, vx: rand(-40, 150), vy: rand(-170, 30), life: rand(0.4, 0.8), max: 0.8, size: rand(2, 4.5), color, g: 620, kind: 0, floor });
    }
  }

  private sparks(x: number, y: number, count: number, color: string) {
    if (this.particles.length > 560) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(60, 240);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.12, 0.3), max: 0.3, size: 2, color, g: 200, kind: 2, floor: 0 });
    }
  }

  private smoke(x: number, y: number, count: number) {
    if (this.particles.length > 560) return;
    for (let i = 0; i < count; i++) {
      this.particles.push({ x: x + rand(-10, 10), y: y + rand(-8, 8), vx: rand(-22, 22), vy: rand(-60, -18), life: rand(0.6, 1.3), max: 1.3, size: rand(7, 14), color: '#3c3a3a', g: 0, kind: 1, floor: 0 });
    }
  }

  private updateFx(dt: number) {
    this.infernoFx.update(dt);
    let n = 0;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.floor && p.y >= p.floor && p.vy > 0) {
        p.y = p.floor;
        p.vx = 0;
        p.vy = 0;
        p.g = 0;
      }
      this.particles[n++] = p;
    }
    this.particles.length = n;

    n = 0;
    for (const t of this.texts) {
      t.life -= dt;
      if (t.life <= 0) continue;
      t.y += t.vy * dt;
      this.texts[n++] = t;
    }
    this.texts.length = n;

    n = 0;
    for (const r of this.rings) {
      r.life -= dt;
      if (r.life > 0) this.rings[n++] = r;
    }
    this.rings.length = n;

    n = 0;
    for (const b of this.bolts) {
      b.life -= dt;
      if (b.life > 0) this.bolts[n++] = b;
    }
    this.bolts.length = n;

    n = 0;
    for (const c of this.corpses) {
      c.t += dt;
      if (c.t < 0.85) this.corpses[n++] = c;
    }
    this.corpses.length = n;
  }
}
