// ---------------------------------------------------------------------------
// Static game data & balance. Pure module: no DOM access, safe to run headless.
// ---------------------------------------------------------------------------

export const W = 1280;
export const H = 720;
export const HORIZON = 300;
export const WALL_X = 252;
export const LANE_TOP = 352;
export const LANE_BOTTOM = 632;
export const HERO_X = 140;
export const HERO_Y = 220;
export const WIRE_X0 = 292;
export const WIRE_X1 = 352;
export const TRENCH_X0 = 404;
export const TRENCH_X1 = 444;
export const MAX_LEVEL = 5;
export const CAMPAIGN_LEVELS = 50;
export const MAX_ITEMS = 9;

export type Mode = 'campaign' | 'endless' | 'attract';
export type DamageType = 'bullet' | 'explosive' | 'energy' | 'fire';

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const round5 = (v: number) => Math.round(v / 5) * 5;

// ------------------------------------------------------------------ WEAPONS

export type WeaponId =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'sniper'
  | 'minigun'
  | 'rocket'
  | 'plasma'
  | 'grenade'
  | 'shredder'
  | 'arc_cannon'
  | 'railgun';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  desc: string;
  cost: number;
  dmg: number;
  rate: number; // shots per second
  mag: number;
  reload: number; // seconds
  spread: number; // radians
  pellets: number;
  pierce: number;
  speed: number;
  splash: number;
  knock: number;
  shake: number;
  crit: number; // headshot multiplier
  type: DamageType;
  len: number; // barrel length for rendering
  /** Campaign level that must be completed before this weapon unlocks. */
  unlockAfterLevel?: number;
}

export const WEAPONS: WeaponDef[] = [
  { id: 'pistol', name: 'M9 Pistol', desc: 'Reliable sidearm. Rewards headshots.', cost: 0, dmg: 16, rate: 3.6, mag: 12, reload: 1.0, spread: 0.012, pellets: 1, pierce: 0, speed: 1700, splash: 0, knock: 30, shake: 1, crit: 2, type: 'bullet', len: 20 },
  { id: 'smg', name: 'MP5 SMG', desc: 'Sprays light rounds very fast.', cost: 250, dmg: 10, rate: 12, mag: 32, reload: 1.4, spread: 0.05, pellets: 1, pierce: 0, speed: 1700, splash: 0, knock: 15, shake: 1, crit: 1.8, type: 'bullet', len: 25 },
  { id: 'shotgun', name: 'Boomstick', desc: '8 pellets. Shreds and shoves packs.', cost: 550, dmg: 13, rate: 1.5, mag: 6, reload: 1.9, spread: 0.13, pellets: 8, pierce: 0, speed: 1500, splash: 0, knock: 170, shake: 5, crit: 1.4, type: 'bullet', len: 33 },
  { id: 'rifle', name: 'AK Rifle', desc: 'Accurate, punchy, pierces one body.', cost: 1200, dmg: 24, rate: 9, mag: 30, reload: 1.6, spread: 0.025, pellets: 1, pierce: 1, speed: 2000, splash: 0, knock: 25, shake: 1.5, crit: 1.8, type: 'bullet', len: 34 },
  { id: 'sniper', name: '.50 Sniper', desc: 'Punches through five. Huge headshots.', cost: 2000, dmg: 190, rate: 1.2, mag: 5, reload: 2.1, spread: 0, pellets: 1, pierce: 5, speed: 3000, splash: 0, knock: 120, shake: 5, crit: 2.5, type: 'bullet', len: 43 },
  { id: 'minigun', name: 'Minigun', desc: 'A wall of lead. Enormous magazine.', cost: 3800, dmg: 17, rate: 24, mag: 180, reload: 3.2, spread: 0.06, pellets: 1, pierce: 0, speed: 2000, splash: 0, knock: 20, shake: 1.2, crit: 1.6, type: 'bullet', len: 35 },
  { id: 'rocket', name: 'RPG Launcher', desc: 'Explodes where you aim. Ignores armor.', cost: 5200, dmg: 260, rate: 0.9, mag: 3, reload: 2.6, spread: 0.01, pellets: 1, pierce: 0, speed: 900, splash: 105, knock: 200, shake: 8, crit: 1, type: 'explosive', len: 26 },
  { id: 'plasma', name: 'Plasma Rifle', desc: 'Energy bolts melt armor, pierce three.', cost: 8500, dmg: 75, rate: 7, mag: 40, reload: 2.0, spread: 0.015, pellets: 1, pierce: 3, speed: 1600, splash: 0, knock: 40, shake: 2, crit: 1.8, type: 'energy', len: 31 },
  { id: 'grenade', name: 'M32 Rotary GL', desc: '6-round 40mm rotary launcher. Ignores armor.', cost: 11000, dmg: 216, rate: 2.47, mag: 6, reload: 2.7, spread: 0.03, pellets: 1, pierce: 0, speed: 979, splash: 124, knock: 216, shake: 7, crit: 1, type: 'explosive', len: 28, unlockAfterLevel: 30 },
  { id: 'shredder', name: 'Hyper-Shredder', desc: '1,891 RPM twin-barrel caseless storm.', cost: 14000, dmg: 26, rate: 31.52, mag: 232, reload: 2.8, spread: 0.065, pellets: 1, pierce: 0, speed: 2311, splash: 0, knock: 26, shake: 1.4, crit: 1.7, type: 'bullet', len: 34, unlockAfterLevel: 30 },
  { id: 'arc_cannon', name: 'Arc-Storm Cannon', desc: 'Chain lightning jumps 6 targets and slows.', cost: 18000, dmg: 140, rate: 3.64, mag: 19, reload: 2.2, spread: 0.01, pellets: 1, pierce: 0, speed: 2704, splash: 0, knock: 31, shake: 2.5, crit: 1.5, type: 'energy', len: 34, unlockAfterLevel: 40 },
  { id: 'railgun', name: 'Gauss Railgun', desc: 'Hyper-velocity slug pierces the entire lane.', cost: 24000, dmg: 728, rate: 85 / 60, mag: 15, reload: 2.3, spread: 0, pellets: 1, pierce: 99, speed: 4494, splash: 0, knock: 193, shake: 9, crit: 2.5, type: 'energy', len: 37, unlockAfterLevel: 40 },
];
export const WEAPON_MAP = Object.fromEntries(WEAPONS.map((w) => [w.id, w])) as Record<WeaponId, WeaponDef>;

export function isWeaponUnlocked(id: WeaponId, unlockedLevel: number): boolean {
  const req = WEAPON_MAP[id].unlockAfterLevel ?? 0;
  return unlockedLevel > req;
}

export interface WeaponStats {
  dmg: number;
  rate: number;
  mag: number;
  reload: number;
}

export function weaponStats(id: WeaponId, level: number): WeaponStats {
  const d = WEAPON_MAP[id];
  const l = Math.max(1, level) - 1;
  return {
    dmg: Math.round(d.dmg * (1 + 0.25 * l)),
    rate: d.rate * (1 + 0.07 * l),
    mag: Math.round(d.mag * (1 + 0.15 * l)),
    reload: d.reload * (1 - 0.06 * l),
  };
}

/** Cost to upgrade from `level` to `level + 1`. */
export function weaponUpgradeCost(id: WeaponId, level: number): number {
  const base = Math.max(WEAPON_MAP[id].cost, 320);
  return round5(base * [0.5, 0.8, 1.2, 1.7][clamp(level - 1, 0, 3)]);
}

// ----------------------------------------------------------------- DEFENSES

export type TurretId = 'gun' | 'mortar' | 'frost' | 'tesla' | 'laser' | 'flame' | 'missile';
export type TrapId = 'wire' | 'trench' | 'mines';
export type DefenseId = TurretId | TrapId;

export interface DefenseDef {
  id: DefenseId;
  kind: 'turret' | 'trap';
  name: string;
  desc: string;
  cost: number;
  /** Campaign level that must be completed before this defense unlocks. */
  unlockAfterLevel?: number;
}

export const DEFENSES: DefenseDef[] = [
  { id: 'gun', kind: 'turret', name: 'Gun Turret', desc: 'Auto-fires at the closest zombie.', cost: 400 },
  { id: 'frost', kind: 'turret', name: 'Cryo Tower', desc: 'Chilling pulses slow everything near the wall.', cost: 900 },
  { id: 'mortar', kind: 'turret', name: 'Mortar', desc: 'Lobs shells that blast whole packs.', cost: 1300 },
  { id: 'tesla', kind: 'turret', name: 'Tesla Coil', desc: 'Chain lightning jumps between targets.', cost: 2400 },
  { id: 'laser', kind: 'turret', name: 'Laser Turret', desc: 'Melts the toughest target. Ignores armor.', cost: 4200 },
  { id: 'flame', kind: 'turret', name: 'Inferno Turret', desc: 'Sweeps a wall of fire across close packs.', cost: 6760, unlockAfterLevel: 30 },
  { id: 'missile', kind: 'turret', name: 'MLRS Missile Pod', desc: 'Launches homing micro-rocket salvos.', cost: 10260, unlockAfterLevel: 40 },
  { id: 'wire', kind: 'trap', name: 'Barbed Wire', desc: 'Slows and cuts zombies at the wall.', cost: 300 },
  { id: 'mines', kind: 'trap', name: 'Minefield', desc: 'Fresh mines are planted every wave.', cost: 500 },
  { id: 'trench', kind: 'trap', name: 'Fire Trench', desc: 'Anything crossing it is set ablaze.', cost: 800 },
];
export const DEFENSE_MAP = Object.fromEntries(DEFENSES.map((d) => [d.id, d])) as Record<DefenseId, DefenseDef>;

export function isDefenseUnlocked(id: DefenseId, unlockedLevel: number): boolean {
  const req = DEFENSE_MAP[id].unlockAfterLevel ?? 0;
  return unlockedLevel > req;
}

export const TURRET_IDS: TurretId[] = ['tesla', 'gun', 'laser', 'frost', 'mortar', 'flame', 'missile'];
export const MAX_TURRET_LOADOUT = 5;
export const TURRET_X = 218;
export const TURRET_SLOT_YS: number[] = [356, 436, 516, 596, 676];

const TURRET_BASE: Record<TurretId, { dmg: number; rate: number; range: number; splash: number; chains: number; slow: number; salvo?: number }> = {
  gun: { dmg: 11, rate: 3.2, range: 560, splash: 0, chains: 0, slow: 0 },
  mortar: { dmg: 85, rate: 0.4, range: 900, splash: 85, chains: 0, slow: 0 },
  frost: { dmg: 4, rate: 0.6, range: 400, splash: 0, chains: 0, slow: 0.3 },
  tesla: { dmg: 42, rate: 0.9, range: 440, splash: 0, chains: 3, slow: 0 },
  laser: { dmg: 110, rate: 1, range: 720, splash: 0, chains: 0, slow: 0 },
  flame: { dmg: 40, rate: 4.16, range: 374, splash: 0, chains: 0, slow: 0 },
  missile: { dmg: 157, rate: 0.49, range: 994, splash: 81, chains: 0, slow: 0, salvo: 2 },
};

export function turretStats(id: TurretId, level: number) {
  const b = TURRET_BASE[id];
  const l = Math.max(1, level) - 1;
  return {
    dmg: Math.round(b.dmg * (1 + 0.4 * l)),
    rate: b.rate * (1 + 0.12 * l),
    range: Math.round((b.range + 30 * l) * 1.1),
    splash: b.splash ? b.splash + 6 * l : 0,
    chains: b.chains ? b.chains + Math.floor(l / 2) + (l >= 1 ? 1 : 0) : 0,
    slow: b.slow ? b.slow + 0.05 * l : 0,
    salvo: b.salvo ? b.salvo + Math.floor(l / 2) : 0,
  };
}

export function trapStats(id: TrapId, level: number) {
  const l = Math.max(1, level);
  return {
    slow: id === 'wire' ? 0.25 + 0.05 * l : 0,
    dps: id === 'wire' ? 4 + 4 * l : id === 'trench' ? 10 + 9 * l : 0,
    count: id === 'mines' ? 2 + 2 * l : 0,
    dmg: id === 'mines' ? 110 + 50 * l : 0,
  };
}

export function defenseUpgradeCost(id: DefenseId, level: number): number {
  return round5(DEFENSE_MAP[id].cost * (0.6 + 0.45 * level));
}

/** Short stat lines for the shop. */
export function defenseLines(id: DefenseId, level: number): [string, string][] {
  const lv = Math.max(1, level);
  if (id === 'wire') {
    const s = trapStats('wire', lv);
    return [['Slow', `${Math.round(s.slow * 100)}%`], ['Dmg/s', `${s.dps}`]];
  }
  if (id === 'trench') return [['Burn/s', `${trapStats('trench', lv).dps}`], ['Lasts', '3s']];
  if (id === 'mines') {
    const s = trapStats('mines', lv);
    return [['Mines', `${s.count}`], ['Blast', `${s.dmg}`]];
  }
  const s = turretStats(id, lv);
  switch (id) {
    case 'gun':
      return [['Dmg', `${s.dmg}`], ['Rate', `${s.rate.toFixed(1)}/s`], ['Range', `${s.range}`]];
    case 'mortar':
      return [['Blast', `${s.dmg}`], ['Radius', `${s.splash}`], ['Range', `${s.range}`]];
    case 'frost':
      return [['Slow', `${Math.round(s.slow * 100)}%`], ['Range', `${s.range}`]];
    case 'tesla':
      return [['Dmg', `${s.dmg}`], ['Chains', `${s.chains}`], ['Range', `${s.range}`]];
    case 'flame':
      return [['Dmg/s', `${Math.round(s.dmg * s.rate)}`], ['Burn', `${Math.round(s.dmg * 0.45)}/s`], ['Range', `${s.range}`]];
    case 'missile':
      return [['Blast', `${s.dmg}`], ['Salvo', `${s.salvo}`], ['Range', `${s.range}`]];
    default:
      return [['Dmg/s', `${s.dmg}`], ['Range', `${s.range}`]];
  }
}

// ------------------------------------------------------------ BASE UPGRADES

export type BaseId = 'wall' | 'armor' | 'repair' | 'thorns' | 'scavenger' | 'marksman' | 'reload';

export interface BaseDef {
  id: BaseId;
  name: string;
  desc: string;
  max: number;
  cost: number;
  growth: number;
  effect: (lvl: number) => string;
}

export const wallMaxHp = (lvl: number) => 200 + 90 * lvl + 14 * lvl * lvl;
/** The bastion is rebuilt in a new style every 10 campaign levels. */
export const BASTION_TIERS = ['Timber Palisade', 'Stone Rampart', 'Iron Bastion', 'Steel Bunker', 'Grand Citadel'];
export const bastionTier = (level: number) => clamp(Math.floor((Math.max(1, level) - 1) / 10), 0, 4);

export const BASE_UPGRADES: BaseDef[] = [
  { id: 'wall', name: 'Fortify Walls', desc: 'More wall health, and your crew patches it during battle.', max: 10, cost: 150, growth: 1.5, effect: (l) => `${wallMaxHp(l)} HP` },
  { id: 'armor', name: 'Plating', desc: 'Reduces all damage the wall takes.', max: 5, cost: 300, growth: 1.7, effect: (l) => `-${l * 8}% dmg` },
  { id: 'repair', name: 'Repair Crew', desc: 'Engineers patch the wall during battle.', max: 5, cost: 250, growth: 1.7, effect: (l) => `+${(l * 0.8).toFixed(1)} HP/s` },
  { id: 'thorns', name: 'Wall Spikes', desc: 'Zombies that hit the wall get hurt back.', max: 5, cost: 200, growth: 1.6, effect: (l) => `${l * 10} dmg/hit` },
  { id: 'scavenger', name: 'Scavenger', desc: 'Loot more coins from every kill.', max: 5, cost: 300, growth: 1.8, effect: (l) => `+${l * 10}% coins` },
  { id: 'marksman', name: 'Marksman', desc: 'Your own weapons hit harder.', max: 5, cost: 350, growth: 1.8, effect: (l) => `+${l * 10}% dmg` },
  { id: 'reload', name: 'Quick Hands', desc: 'Reload every weapon faster.', max: 5, cost: 250, growth: 1.7, effect: (l) => `-${l * 8}% time` },
];
export const BASE_MAP = Object.fromEntries(BASE_UPGRADES.map((d) => [d.id, d])) as Record<BaseId, BaseDef>;
export const baseCost = (id: BaseId, lvl: number) => round5(BASE_MAP[id].cost * Math.pow(BASE_MAP[id].growth, lvl));

// -------------------------------------------------------------------- ITEMS

export type ItemId = 'grenade' | 'airstrike' | 'cryo' | 'kit';
export interface ItemDef {
  id: ItemId;
  name: string;
  desc: string;
  cost: number;
  key: string;
}
export const ITEMS: ItemDef[] = [
  { id: 'grenade', name: 'Frag Grenade', desc: 'Thrown at your crosshair. Big blast radius.', cost: 45, key: 'Q' },
  { id: 'airstrike', name: 'Airstrike', desc: 'A bombing run carpets the whole field.', cost: 260, key: 'E' },
  { id: 'cryo', name: 'Cryo Bomb', desc: 'Freezes every zombie solid for 5 seconds.', cost: 150, key: 'F' },
  { id: 'kit', name: 'Repair Kit', desc: 'Instantly restores 40% of your wall.', cost: 130, key: 'H' },
];

// ------------------------------------------------------------------ ZOMBIES

export type ZombieId =
  | 'walker' | 'runner' | 'crawler' | 'brute' | 'spitter' | 'bloater' | 'armored' | 'screamer' | 'necro' | 'jugg' | 'phantom'
  | 'hazmat' | 'stalker' | 'pyro' | 'warden' | 'plague'
  | 'butcher' | 'abom' | 'titan' | 'lich' | 'king'
  | 'frostlord' | 'broodmother' | 'dreadnought' | 'reaper'
  | 'overlord';

export interface ZombieDef {
  id: ZombieId;
  name: string;
  desc: string;
  unlock: number;
  threat: number;
  weight: number;
  hp: number;
  speed: number;
  dmg: number;
  atkRate: number; // seconds between melee hits
  coin: number;
  w: number;
  h: number;
  scale: number;
  armor?: number;
  boss?: boolean;
  blood: string;
  ranged?: { min: number; max: number; dmg: number; interval: number; shot: 'acid' | 'rock' | 'bolt' };
  ability?: {
    aura?: boolean;
    charge?: number;
    enrage?: boolean;
    summon?: { type: ZombieId | 'mix'; count: number; interval: number };
  };
}

const RED = '#8f1d22';
export const ZOMBIE_LIST: ZombieDef[] = [
  { id: 'walker', name: 'Walker', desc: 'Slow and weak alone. They never come alone.', unlock: 1, threat: 1, weight: 10, hp: 42, speed: 34, dmg: 5, atkRate: 1.2, coin: 6, w: 22, h: 56, scale: 1, blood: RED },
  { id: 'runner', name: 'Runner', desc: 'Fragile, but sprints straight for the wall.', unlock: 2, threat: 1.2, weight: 6, hp: 28, speed: 88, dmg: 4, atkRate: 0.9, coin: 7, w: 20, h: 54, scale: 1, blood: RED },
  { id: 'crawler', name: 'Crawler', desc: 'Drags itself low to the ground. Hard to hit.', unlock: 3, threat: 1, weight: 5, hp: 24, speed: 56, dmg: 4, atkRate: 1.0, coin: 7, w: 40, h: 20, scale: 1, blood: RED },
  { id: 'brute', name: 'Brute', desc: 'A slab of dead muscle. Soaks bullets, hits hard.', unlock: 4, threat: 4, weight: 3, hp: 260, speed: 24, dmg: 16, atkRate: 1.5, coin: 24, w: 30, h: 58, scale: 1.3, blood: RED },
  { id: 'spitter', name: 'Spitter', desc: 'Stops at range and lobs acid over your defenses.', unlock: 6, threat: 2, weight: 4, hp: 60, speed: 32, dmg: 5, atkRate: 1.2, coin: 14, w: 22, h: 56, scale: 1, blood: '#86b82f', ranged: { min: 520, max: 760, dmg: 7, interval: 2.4, shot: 'acid' } },
  { id: 'bloater', name: 'Bloater', desc: 'Bursts on your wall. Pop it early and it wrecks its friends.', unlock: 8, threat: 2.5, weight: 3, hp: 95, speed: 27, dmg: 45, atkRate: 0.3, coin: 16, w: 30, h: 54, scale: 1.15, blood: '#b6a12f' },
  { id: 'armored', name: 'Riot Zombie', desc: 'Riot gear halves bullet damage. Use blasts or energy.', unlock: 11, threat: 4, weight: 3, hp: 170, speed: 28, dmg: 10, atkRate: 1.2, coin: 28, w: 24, h: 58, scale: 1.1, armor: 0.5, blood: RED },
  { id: 'screamer', name: 'Screamer', desc: 'Its shriek sends nearby zombies into a frenzy.', unlock: 13, threat: 2.5, weight: 2, hp: 75, speed: 36, dmg: 5, atkRate: 1.2, coin: 20, w: 20, h: 58, scale: 1, blood: RED, ability: { aura: true } },
  { id: 'necro', name: 'Necromancer', desc: 'Hangs back and raises the dead until you stop it.', unlock: 16, threat: 6, weight: 1, hp: 170, speed: 20, dmg: 5, atkRate: 2, coin: 45, w: 24, h: 60, scale: 1.1, blood: '#7b3fb0', ranged: { min: 800, max: 960, dmg: 6, interval: 3, shot: 'bolt' }, ability: { summon: { type: 'walker', count: 2, interval: 6 } } },
  { id: 'jugg', name: 'Juggernaut', desc: 'A plated colossus. Bring everything you have.', unlock: 18, threat: 10, weight: 0.8, hp: 1100, speed: 17, dmg: 40, atkRate: 1.6, coin: 90, w: 32, h: 60, scale: 1.75, armor: 0.25, blood: RED },
  { id: 'phantom', name: 'Phantom', desc: 'Flickers out of reality. Untouchable while faded.', unlock: 21, threat: 2.5, weight: 3, hp: 85, speed: 62, dmg: 6, atkRate: 1.0, coin: 26, w: 22, h: 56, scale: 1, blood: '#5fd6d0' },
  { id: 'hazmat', name: 'Hazmat', desc: 'Torn NBC suit, cracked gas mask, and leaking toxic tank.', unlock: 26, threat: 4.5, weight: 2.5, hp: 260, speed: 32, dmg: 14, atkRate: 1.1, coin: 38, w: 24, h: 58, scale: 1.15, armor: 0.65, blood: '#7dff4d', ranged: { min: 500, max: 740, dmg: 12, interval: 2.3, shot: 'acid' } },
  { id: 'stalker', name: 'Stalker', desc: 'Deep hunting crouch with a razor-sharp bone blade.', unlock: 31, threat: 3.5, weight: 2.5, hp: 150, speed: 94, dmg: 14, atkRate: 0.75, coin: 40, w: 20, h: 54, scale: 1.05, blood: RED },
  { id: 'pyro', name: 'Pyro', desc: 'Charred firefighter suit with molten core. Charges the wall.', unlock: 36, threat: 5.5, weight: 2, hp: 380, speed: 34, dmg: 22, atkRate: 1.1, coin: 52, w: 26, h: 58, scale: 1.2, armor: 0.6, blood: '#ff6a14', ability: { charge: 8 } },
  { id: 'warden', name: 'Warden', desc: 'Caged executioner with iron armor and a spiked flail.', unlock: 41, threat: 11, weight: 0.9, hp: 1450, speed: 22, dmg: 48, atkRate: 1.4, coin: 110, w: 30, h: 60, scale: 1.65, armor: 0.3, blood: RED },
  { id: 'plague', name: 'Plague Doctor', desc: 'Swings a miasma censer, bolsters packs, and raises crawlers.', unlock: 46, threat: 7, weight: 1, hp: 290, speed: 22, dmg: 10, atkRate: 1.8, coin: 65, w: 24, h: 60, scale: 1.15, blood: '#5eff8a', ranged: { min: 760, max: 940, dmg: 11, interval: 2.5, shot: 'bolt' }, ability: { aura: true, summon: { type: 'crawler', count: 2, interval: 6.5 } } },
  // Bosses
  { id: 'butcher', name: 'The Butcher', desc: 'Charges the wall in bursts of rage.', unlock: 999, threat: 0, weight: 0, hp: 2900, speed: 22, dmg: 26, atkRate: 1.3, coin: 350, w: 28, h: 58, scale: 2.3, boss: true, blood: RED, ability: { charge: 7 } },
  { id: 'abom', name: 'Abomination', desc: 'A bloated hive that births crawlers.', unlock: 999, threat: 0, weight: 0, hp: 9500, speed: 18, dmg: 40, atkRate: 1.5, coin: 800, w: 32, h: 58, scale: 2.7, boss: true, blood: '#a8a02f', ability: { summon: { type: 'crawler', count: 3, interval: 5 } } },
  { id: 'titan', name: 'Stone Titan', desc: 'Hurls boulders from afar. Shrugs off bullets.', unlock: 999, threat: 0, weight: 0, hp: 17000, speed: 16, dmg: 50, atkRate: 1.5, coin: 1400, w: 32, h: 58, scale: 3.1, boss: true, armor: 0.3, blood: '#6a6f76', ranged: { min: 640, max: 700, dmg: 42, interval: 3.2, shot: 'rock' } },
  { id: 'lich', name: 'The Lich', desc: 'Lord of the risen. Summons an army around itself.', unlock: 999, threat: 0, weight: 0, hp: 30000, speed: 15, dmg: 30, atkRate: 1.5, coin: 2200, w: 26, h: 60, scale: 2.6, boss: true, blood: '#7b3fb0', ranged: { min: 820, max: 860, dmg: 24, interval: 2, shot: 'bolt' }, ability: { summon: { type: 'mix', count: 4, interval: 6.5 } } },
  { id: 'king', name: 'The Dead King', desc: 'The first of the dead. Charges, summons, and enrages.', unlock: 999, threat: 0, weight: 0, hp: 60000, speed: 15, dmg: 70, atkRate: 1.3, coin: 5000, w: 30, h: 60, scale: 3.3, boss: true, blood: RED, ability: { charge: 9, enrage: true, summon: { type: 'runner', count: 3, interval: 8 } } },
  { id: 'frostlord', name: 'Frost Sovereign', desc: 'Glacial plate armor, ice crown, and crystalline Frost Halberd.', unlock: 999, threat: 0, weight: 0, hp: 68500, speed: 20, dmg: 62, atkRate: 1.3, coin: 6000, w: 28, h: 58, scale: 2.3, armor: 0.15, boss: true, blood: '#84ecff', ability: { charge: 7 } },
  { id: 'broodmother', name: 'Broodmother', desc: 'Chitinous hive matriarch with pulsing egg sacs and crawler swarms.', unlock: 999, threat: 0, weight: 0, hp: 81000, speed: 17, dmg: 66, atkRate: 1.4, coin: 7000, w: 32, h: 58, scale: 2.7, armor: 0.15, boss: true, blood: '#a83c7c', ability: { summon: { type: 'crawler', count: 3, interval: 5 } } },
  { id: 'dreadnought', name: 'Dreadnought', desc: 'Armored military exosuit that hurls siege blasts and shrugs off bullets.', unlock: 999, threat: 0, weight: 0, hp: 96000, speed: 16, dmg: 70, atkRate: 1.4, coin: 8200, w: 32, h: 58, scale: 3.1, boss: true, armor: 0.35, blood: '#6a6f76', ranged: { min: 640, max: 700, dmg: 44, interval: 3.2, shot: 'rock' } },
  { id: 'reaper', name: 'Void Harvester', desc: 'Levitating horned wraith that fires soul bolts and raises an army.', unlock: 999, threat: 0, weight: 0, hp: 113000, speed: 16, dmg: 56, atkRate: 1.4, coin: 9500, w: 26, h: 60, scale: 2.6, armor: 0.25, boss: true, blood: '#38ffbe', ranged: { min: 820, max: 860, dmg: 34, interval: 2, shot: 'bolt' }, ability: { summon: { type: 'mix', count: 4, interval: 6.5 } } },
  { id: 'overlord', name: 'Apex Overlord', desc: 'Obsidian demonic plate, pulsing void-core, and crimson reaper scythe.', unlock: 999, threat: 0, weight: 0, hp: 140000, speed: 15, dmg: 88, atkRate: 1.2, coin: 12000, w: 32, h: 62, scale: 3.5, boss: true, armor: 0.45, blood: '#ff2442', ability: { charge: 9, enrage: true, summon: { type: 'mix', count: 4, interval: 7 } } },
];
export const ZOMBIES = Object.fromEntries(ZOMBIE_LIST.map((z) => [z.id, z])) as Record<ZombieId, ZombieDef>;
export const REGULAR_ZOMBIES = ZOMBIE_LIST.filter((z) => !z.boss);

// ------------------------------------------------------------------ PROFILE

export interface Profile {
  coins: number;
  weapons: Record<WeaponId, number>;
  defenses: Record<DefenseId, number>;
  base: Record<BaseId, number>;
  items: Record<ItemId, number>;
  /** Guns carried into battle (max MAX_LOADOUT). The rest stay in storage. */
  loadout: WeaponId[];
  equipped: WeaponId;
  /** Turrets mounted on the 5 wall slots (max MAX_TURRET_LOADOUT). The rest stay in storage. */
  turretLoadout: TurretId[];
}

export const MAX_LOADOUT = 3;

/** Keep the loadout valid: owned, unique, 1..3 guns, and containing the equipped gun. */
export function normalizeLoadout(p: Profile) {
  const owned = WEAPONS.filter((w) => p.weapons[w.id] > 0).map((w) => w.id);
  let lo = (Array.isArray(p.loadout) ? p.loadout : []).filter((id, i, a) => owned.includes(id) && a.indexOf(id) === i);
  if (!lo.length) {
    // legacy saves: equipped gun first, then the most valuable owned guns
    const rest = owned.filter((id) => id !== p.equipped).sort((a, b) => WEAPON_MAP[b].cost - WEAPON_MAP[a].cost);
    lo = owned.includes(p.equipped) ? [p.equipped, ...rest] : rest;
  }
  lo = lo.slice(0, MAX_LOADOUT);
  if (!lo.length) lo = ['pistol'];
  if (!lo.includes(p.equipped)) p.equipped = lo[0];
  p.loadout = lo;
}

/** Keep deployed turrets valid: owned, unique, up to MAX_TURRET_LOADOUT (5). */
export function normalizeTurretLoadout(p: Profile) {
  const owned = TURRET_IDS.filter((id) => p.defenses[id] > 0);
  let lo = (Array.isArray(p.turretLoadout) ? p.turretLoadout : []).filter(
    (id, i, a) => owned.includes(id) && a.indexOf(id) === i
  );
  if (!lo.length && owned.length) {
    // legacy saves: auto-deploy up to 5 highest-tier owned turrets
    lo = [...owned].sort((a, b) => DEFENSE_MAP[b].cost - DEFENSE_MAP[a].cost).slice(0, MAX_TURRET_LOADOUT);
  }
  p.turretLoadout = lo.slice(0, MAX_TURRET_LOADOUT);
}

export function armoryTabReady(p: Profile, unlockedLevel = 999): {
  weapons: boolean;
  defenses: boolean;
  base: boolean;
  supplies: boolean;
} {
  const c = p.coins;
  return {
    weapons: WEAPONS.some((w) => {
      if (!isWeaponUnlocked(w.id, unlockedLevel) && p.weapons[w.id] <= 0) return false;
      const lv = p.weapons[w.id];
      const cost = lv <= 0 ? w.cost : lv < MAX_LEVEL ? weaponUpgradeCost(w.id, lv) : Infinity;
      return c >= cost;
    }),
    defenses: DEFENSES.some((d) => {
      if (!isDefenseUnlocked(d.id, unlockedLevel) && p.defenses[d.id] <= 0) return false;
      const lv = p.defenses[d.id];
      const cost = lv <= 0 ? d.cost : lv < MAX_LEVEL ? defenseUpgradeCost(d.id, lv) : Infinity;
      return c >= cost;
    }),
    base: BASE_UPGRADES.some((b) => {
      const lv = p.base[b.id];
      return lv < b.max && c >= baseCost(b.id, lv);
    }),
    supplies: ITEMS.some((it) => p.items[it.id] < MAX_ITEMS && c >= it.cost),
  };
}

export function newProfile(coins = 0): Profile {
  return {
    coins,
    weapons: {
      pistol: 1, smg: 0, shotgun: 0, rifle: 0, sniper: 0, minigun: 0, rocket: 0, plasma: 0,
      grenade: 0, shredder: 0, arc_cannon: 0, railgun: 0,
    },
    defenses: { gun: 0, mortar: 0, frost: 0, tesla: 0, laser: 0, flame: 0, missile: 0, wire: 0, trench: 0, mines: 0 },
    base: { wall: 0, armor: 0, repair: 0, thorns: 0, scavenger: 0, marksman: 0, reload: 0 },
    items: { grenade: 2, airstrike: 0, cryo: 0, kit: 0 },
    loadout: ['pistol'],
    equipped: 'pistol',
    turretLoadout: [],
  };
}
