import { REGULAR_ZOMBIES, type Mode, type ZombieDef, type ZombieId } from './data';

export interface SpawnEntry {
  t: number;
  type: ZombieId;
}

export interface WaveSpec {
  entries: SpawnEntry[];
  hordes: number[];
  hpMul: number;
  bossHpMul: number;
  coinMul: number;
  dmgMul: number;
  speedMul: number;
  boss?: ZombieId;
  newType?: ZombieId;
}

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const BOSS_ORDER: ZombieId[] = [
  'butcher', 'abom', 'titan', 'lich', 'king',
  'frostlord', 'broodmother', 'dreadnought', 'reaper',
];
const ENDLESS_BOSS_ORDER: ZombieId[] = [...BOSS_ORDER, 'overlord'];
export const isBossLevel = (n: number) => n > 0 && n % 5 === 0;
export const bossFor = (n: number): ZombieId =>
  n === 50
    ? 'overlord'
    : n > 50
      ? ENDLESS_BOSS_ORDER[(n / 5 - 11) % ENDLESS_BOSS_ORDER.length]
      : BOSS_ORDER[(n / 5 - 1) % BOSS_ORDER.length];
export const newTypeAt = (n: number): ZombieDef | undefined => REGULAR_ZOMBIES.find((z) => z.unlock === n);
export const typesAt = (n: number): ZombieDef[] => REGULAR_ZOMBIES.filter((z) => z.unlock <= n);

function cap(d: ZombieDef, n: number): number {
  if (d.id === 'necro' || d.id === 'plague') return 1 + Math.floor(n / 8);
  if (d.id === 'jugg' || d.id === 'warden') return 1 + Math.floor(n / 6);
  if (d.id === 'screamer') return 2 + Math.floor(n / 5);
  return 9999;
}

export function buildWave(n: number, mode: Mode): WaveSpec {
  const rng = mode === 'campaign' ? mulberry32(n * 7919 + 13) : Math.random;
  const boss = isBossLevel(n);
  let budget = 14 + 7 * n + 0.32 * n * n;
  if (boss) budget *= 0.65;
  budget = Math.min(budget, 520);

  const pool = typesAt(n);
  const list: ZombieId[] = [];
  const counts: Partial<Record<ZombieId, number>> = {};
  const add = (d: ZombieDef) => {
    list.push(d.id);
    counts[d.id] = (counts[d.id] ?? 0) + 1;
    budget -= d.threat;
  };

  // Showcase the newly introduced zombie type.
  const fresh = newTypeAt(n);
  if (fresh) {
    const k = Math.min(cap(fresh, n), Math.max(2, Math.round((budget * 0.22) / fresh.threat)));
    for (let i = 0; i < k; i++) add(fresh);
  }

  let guard = 0;
  while (budget >= 1 && guard++ < 3000) {
    const opts = pool.filter((d) => d.threat <= budget + 0.3 && (counts[d.id] ?? 0) < cap(d, n));
    if (!opts.length) break;
    let tot = 0;
    const ws = opts.map((d) => {
      let w = d.weight;
      if (d.id === 'walker') w *= Math.max(0.35, 1 - n * 0.03);
      if (n - d.unlock <= 2 && d.unlock > 1) w *= 1.6;
      tot += w;
      return w;
    });
    let r = rng() * tot;
    let pick = opts[opts.length - 1];
    for (let i = 0; i < opts.length; i++) {
      r -= ws[i];
      if (r <= 0) {
        pick = opts[i];
        break;
      }
    }
    add(pick);
  }

  // Tiered campaign density scaling (keeping levels 1-15 unchanged and bosses at 1):
  //   16-25: 1.20x
  //   26-30: 1.20 * 1.10 = 1.32x
  //   31-35: 1.32 * 1.15 = 1.518x (+15% on previous)
  //   36-40: 1.44 * 1.15 = 1.656x (+15% on previous)
  //   41-45: 1.44 * 1.20 = 1.728x (+20% on previous)
  //   46-50: 1.56 * 1.28 = 1.9968x (+28% on previous)
  if (n >= 16 && n <= 50 && list.length > 0) {
    const mult =
      n <= 25 ? 1.2
      : n <= 30 ? 1.2 * 1.1
      : n <= 35 ? 1.2 * 1.1 * 1.15
      : n <= 40 ? 1.2 * 1.2 * 1.15
      : n <= 45 ? 1.2 * 1.2 * 1.2
      : 1.2 * 1.3 * 1.28;
    const extra = Math.round(list.length * (mult - 1));
    const baseLen = list.length;
    for (let i = 0; i < extra; i++) {
      list.push(list[Math.floor(rng() * baseLen)]);
    }
  }

  // Shuffle
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }

  // Split into hordes (surges with breathing room in between).
  const S = Math.min(3 + Math.floor(n / 5), 7);
  const hordeLen = 5 + Math.min(n, 24) * 0.3;
  const gap = 6.5;
  const weights = Array.from({ length: S }, (_, k) => 1 + 0.3 * k);
  const wsum = weights.reduce((a, b) => a + b, 0);
  const entries: SpawnEntry[] = [];
  const hordes: number[] = [];
  let idx = 0;
  for (let k = 0; k < S; k++) {
    const start = 1.5 + k * (hordeLen + gap);
    hordes.push(start);
    const m = k === S - 1 ? list.length - idx : Math.round((list.length * weights[k]) / wsum);
    for (let j = 0; j < m && idx < list.length; j++, idx++) {
      entries.push({ t: start + (j / Math.max(1, m)) * hordeLen + rng() * 0.6, type: list[idx] });
    }
  }
  const bossType = boss ? bossFor(n) : undefined;
  if (bossType) entries.push({ t: hordes[S - 1] + 1, type: bossType });
  entries.sort((a, b) => a.t - b.t);

  // Difficulty grows steadily across the whole 50-level campaign, then keeps
  // climbing in endless mode.
  const x = n - 1;
  const late = n > 50 ? 0.02 * (n - 50) * (n - 50) : 0;
  const hpMul = 1 + 0.14 * x + 0.0022 * x * x + late;
  // Levels 1-50 have 10 unique bosses, so keep campaign HP scaling smooth without a cycle jump.
  const cycle = n > 50 ? Math.floor((n - 51) / 50) : 0;
  const bossHp = 1 + 0.8 * Math.max(0, cycle) + 0.03 * x;
  return {
    entries,
    hordes,
    hpMul,
    bossHpMul: boss ? bossHp * (1 + late * 0.5) : 1,
    coinMul: 1 + 0.05 * (n - 1),
    dmgMul: 1 + 0.06 * x + 0.0006 * x * x,
    speedMul: 1 + 0.01 * Math.min(n, 30),
    boss: bossType,
    newType: fresh?.id,
  };
}
