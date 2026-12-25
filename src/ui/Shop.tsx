import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, Bomb, BrickWall, Coins, Crosshair, Hammer, Heart, Plane, Shield, Snowflake, Sword, Timer,
  Wrench,
} from 'lucide-react';
import {
  BASE_UPGRADES, BASTION_TIERS, DEFENSE_MAP, DEFENSES, ITEMS, MAX_ITEMS, MAX_LEVEL, MAX_LOADOUT, MAX_TURRET_LOADOUT,
  WEAPON_MAP, WEAPONS, armoryTabReady, baseCost, bastionTier,
  defenseLines, defenseUpgradeCost, isDefenseUnlocked, isWeaponUnlocked, weaponStats, weaponUpgradeCost,
  type BaseId, type DefenseId, type ItemId, type Profile, type TrapId, type TurretId, type WeaponId,
} from '../game/data';
import type { Game } from '../game/engine';
import { sound } from '../game/audio';
import { triggerHaptic } from '../game/platform';
import { TrapIcon, TurretIcon, WeaponIcon } from './icons';
import { useViewport } from './useViewport';

const TABS = [
  { id: 'weapons', label: 'Weapons' },
  { id: 'defenses', label: 'Defenses' },
  { id: 'base', label: 'Bastion' },
  { id: 'supplies', label: 'Supplies' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const BASE_ICONS: Record<BaseId, typeof Shield> = {
  wall: BrickWall, armor: Shield, repair: Wrench, thorns: Sword, scavenger: Coins, marksman: Crosshair, reload: Timer,
};
const ITEM_ICONS: Record<ItemId, typeof Shield> = { grenade: Bomb, airstrike: Plane, cryo: Snowflake, kit: Hammer };

const WEAPON_ROLE: Record<WeaponId, string> = {
  pistol: 'Headshot 2×',
  smg: 'Rapid fire',
  shotgun: 'Knockback',
  rifle: 'Pierce 1',
  sniper: 'Pierce 5',
  minigun: 'Suppress',
  rocket: 'Splash',
  plasma: 'Anti-armor',
  grenade: 'Cluster',
  shredder: 'Twin ROF',
  arc_cannon: 'Chain 6',
  railgun: 'Pierce ∞',
};

const DEFENSE_ROLE: Record<DefenseId, string> = {
  gun: 'Single target',
  frost: 'Slow aura',
  mortar: 'Area blast',
  tesla: 'Chain arc',
  laser: 'Armor melt',
  flame: 'Cone burn',
  missile: 'Homing salvo',
  wire: 'Slow trap',
  mines: 'Explosive',
  trench: 'Burn zone',
};

const BASE_ROLE: Record<BaseId, string> = {
  wall: 'Max HP',
  armor: 'Mitigation',
  repair: 'Regen',
  thorns: 'Retaliate',
  scavenger: 'Loot bonus',
  marksman: 'Firepower',
  reload: 'Handling',
};

interface Stat {
  label: string;
  value: string;
  next?: string;
}

interface CardProps {
  art: ReactNode;
  tallArt?: boolean;
  compact?: boolean;
  title: string;
  status?: { text: string; active?: boolean };
  roleTag?: string;
  desc: string;
  level: number;
  max: number;
  owned: boolean;
  stats: Stat[];
  cost: number | null;
  actionLabel: string;
  coins: number;
  onBuy: () => void;
  flash?: boolean;
  secondaryAction?: ReactNode;
}

function Card(p: CardProps) {
  const afford = p.cost !== null && p.coins >= p.cost;
  const maxed = p.owned && p.level >= p.max;
  const actionText = p.cost !== null ? `${p.actionLabel} · ${p.cost.toLocaleString()}` : p.actionLabel;

  return (
    <div
      className={`flex flex-col rounded-xl border bg-[#0e1110] transition-colors ${
        p.compact ? 'p-[0.58rem]' : 'p-[0.75rem]'
      } ${
        p.flash ? 'purchase-flash ' : ''
      }${p.owned ? 'border-white/15' : 'border-white/10 hover:border-white/20'}`}
    >
      {/* Top artwork strip */}
      <div
        className={`flex w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/8 bg-[#131716] ${
          p.tallArt
            ? p.compact
              ? 'h-[6.9rem] px-[0.25rem] py-[0.15rem]'
              : 'h-[7.2rem] px-[0.3rem] py-[0.2rem]'
            : 'h-[3.5rem] px-[0.6rem]'
        }`}
      >
        {p.art}
      </div>

      {/* Title & right-aligned inline status */}
      <div className={`${p.compact ? 'mt-[0.42rem]' : 'mt-[0.58rem]'} flex items-baseline justify-between gap-[0.45rem]`}>
        <h3 className={`truncate font-bold leading-tight text-bone ${p.compact ? 'text-[0.82rem]' : 'text-[0.86rem]'}`}>{p.title}</h3>
        {p.status && (
          <span
            className={`shrink-0 font-semibold ${p.compact ? 'text-[0.62rem]' : 'text-[0.65rem]'} ${
              p.status.active ? 'text-toxic' : 'text-bone/40'
            }`}
          >
            {p.status.text}
          </span>
        )}
      </div>

      {/* Segmented progress bar + n/max */}
      <div className="mt-[0.26rem] flex items-center gap-[0.45rem]">
        <div className="flex flex-1 gap-[0.16rem]" aria-label={`Level ${p.level} of ${p.max}`}>
          {Array.from({ length: p.max }, (_, i) => (
            <span
              key={i}
              className={`h-[2px] flex-1 rounded-full transition-colors ${
                i < p.level ? 'bg-toxic' : 'bg-white/12'
              }`}
            />
          ))}
        </div>
        {p.max > 1 && (
          <span className={`shrink-0 text-[0.6rem] font-semibold tabular-nums ${maxed ? 'text-toxic' : 'text-bone/45'}`}>
            {p.level}/{p.max}
          </span>
        )}
      </div>

      {/* Role tag + description */}
      <p
        className={`text-bone/55 ${
          p.compact
            ? 'mt-[0.34rem] truncate text-[0.64rem] leading-tight'
            : 'mt-[0.42rem] min-h-[1.85rem] text-[0.68rem] leading-[1.3]'
        }`}
      >
        {p.roleTag && (
          <>
            <span className="font-semibold text-toxic">{p.roleTag}</span>
            <span className="text-bone/35"> · </span>
          </>
        )}
        {p.desc}
      </p>

      {/* Clean key-value stats */}
      <dl
        className={
          p.compact
            ? 'mb-[0.45rem] mt-[0.34rem] grid grid-cols-2 gap-x-[0.7rem] gap-y-[0.1rem] text-[0.64rem]'
            : 'mb-[0.58rem] mt-[0.38rem] space-y-[0.14rem] text-[0.69rem]'
        }
      >
        {p.stats.map((s) => (
          <div key={s.label} className="flex items-baseline justify-between gap-1.5 whitespace-nowrap">
            <dt className="text-bone/45">{s.label}</dt>
            <dd className="font-semibold tabular-nums text-bone">
              {s.value}
              {s.next && s.next !== s.value && (
                <>
                  <span className="text-bone/35"> → </span>
                  <span className="font-bold text-toxic">{s.next}</span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>

      {/* Action buttons pinned to bottom */}
      <div className={`mt-auto ${p.compact && p.secondaryAction ? 'grid grid-cols-2 gap-[0.35rem]' : 'flex flex-col gap-[0.34rem]'}`}>
        {p.secondaryAction}
        <button
          type="button"
          disabled={p.cost === null}
          aria-disabled={!afford}
          title={p.cost !== null && !afford ? `You need ${(p.cost - p.coins).toLocaleString()} more coins` : undefined}
          onClick={p.onBuy}
          className={`flex w-full items-center justify-center rounded-lg font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
            p.compact ? 'py-[0.42rem] text-[0.71rem]' : 'py-[0.46rem] text-[0.75rem]'
          } ${
            p.cost === null
              ? 'cursor-default border border-white/8 bg-white/[0.03] text-bone/40'
              : afford
                ? 'cursor-pointer bg-toxic text-[#122007] hover:brightness-105 active:scale-[0.99]'
                : 'cursor-not-allowed border border-white/10 bg-white/[0.04] text-bone/45'
          }`}
        >
          {actionText}
        </button>
      </div>
    </div>
  );
}

interface ShopProps {
  profile: Profile;
  unlockedLevel?: number;
  game?: Game | null;
  closeLabel: string;
  onChange: () => void;
  onClose: () => void;
}

export function Shop({ profile, unlockedLevel = 999, game, closeLabel, onChange, onClose }: ShopProps) {
  const vp = useViewport();
  const [tab, setTab] = useState<Tab>('weapons');
  const [swapFor, setSwapFor] = useState<WeaponId | null>(null);
  const [swapTurretFor, setSwapTurretFor] = useState<TurretId | null>(null);
  const [boughtKey, setBoughtKey] = useState<string | null>(null);
  const flashTimer = useRef<number | null>(null);
  const coins = profile.coins;
  const loadout = profile.loadout;
  const turretLoadout = profile.turretLoadout;
  const tabReady = armoryTabReady(profile, unlockedLevel);

  useEffect(() => () => {
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
  }, []);

  const flashCard = (key: string) => {
    setBoughtKey(key);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setBoughtKey(null), 450);
  };

  const commit = () => {
    if (game) game.syncProfile();
    onChange();
  };
  const equip = (id: WeaponId) => {
    if (loadout.includes(id)) return;
    if (loadout.length < MAX_LOADOUT) {
      profile.loadout = [...loadout, id];
      sound.play('reload');
      commit();
    } else setSwapFor(id);
  };
  const replaceSlot = (i: number) => {
    if (!swapFor) return;
    const lo = [...loadout];
    const out = lo[i];
    lo[i] = swapFor;
    profile.loadout = lo;
    if (profile.equipped === out) profile.equipped = swapFor;
    setSwapFor(null);
    sound.play('reload');
    commit();
  };
  const stow = (id: WeaponId) => {
    if (loadout.length <= 1) return;
    profile.loadout = loadout.filter((w) => w !== id);
    if (profile.equipped === id) profile.equipped = profile.loadout[0];
    sound.play('click');
    commit();
  };
  const deployTurret = (id: TurretId) => {
    if (turretLoadout.includes(id)) return;
    if (turretLoadout.length < MAX_TURRET_LOADOUT) {
      profile.turretLoadout = [...turretLoadout, id];
      sound.play('reload');
      commit();
    } else setSwapTurretFor(id);
  };
  const replaceTurretSlot = (i: number) => {
    if (!swapTurretFor) return;
    const lo = [...turretLoadout];
    lo[i] = swapTurretFor;
    profile.turretLoadout = lo;
    setSwapTurretFor(null);
    sound.play('reload');
    commit();
  };
  const stowTurret = (id: TurretId) => {
    profile.turretLoadout = turretLoadout.filter((t) => t !== id);
    sound.play('click');
    commit();
  };

  const spend = (key: string, cost: number, apply: () => void) => {
    if (profile.coins < cost) {
      sound.play('deny');
      triggerHaptic('light');
      return;
    }
    profile.coins -= cost;
    apply();
    sound.play('buy');
    triggerHaptic('medium');
    flashCard(key);
    commit();
  };

  const live = !!game && (game.state === 'playing' || game.state === 'intermission');
  const missing = live && game ? Math.max(0, Math.ceil(game.baseMax - game.baseHp)) : 0;
  const repairPay = Math.min(Math.ceil(missing * 0.5), coins);

  return (
    <div className="safe-area fixed inset-0 z-40 bg-[#0a0c0c]" role="dialog" aria-modal="true" aria-label="Armory">
      <div
        className={`pop-in flex h-full w-full flex-col ${
          vp.compact
            ? 'px-[clamp(0.9rem,3vw,1.6rem)] pt-[clamp(0.55rem,2vh,0.85rem)]'
            : 'px-[clamp(1rem,3.2vw,2.75rem)] pt-[clamp(0.85rem,2.6vh,1.75rem)]'
        }`}
      >
        {/* Minimal Header */}
        <header className={`flex shrink-0 items-center justify-between gap-[0.8rem] ${vp.compact ? 'mb-[0.65rem]' : 'mb-[1rem]'}`}>
          <div className="flex items-baseline gap-[0.95rem]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-[0.42rem] text-[0.84rem] font-semibold text-bone/70 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              <ArrowLeft className="h-[0.95rem] w-[0.95rem]" />
              <span>{closeLabel}</span>
            </button>
            <h2 className={`font-display leading-none tracking-wide text-bone ${vp.compact ? 'text-[1.75rem]' : 'text-[2.1rem]'}`}>
              ARMORY
            </h2>
          </div>

          <div className="flex items-center gap-[0.38rem] text-[0.86rem]">
            <Coins className="h-[0.95rem] w-[0.95rem] text-bone/50" />
            <b className="font-bold tabular-nums text-bone">{coins.toLocaleString()}</b>
            <span className="text-bone/45">coins</span>
          </div>
        </header>

        {/* Underline Tabs */}
        <nav
          className="flex shrink-0 items-center gap-[1.35rem] overflow-x-auto border-b border-white/10"
          aria-label="Shop sections"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  sound.play('click');
                }}
                aria-pressed={active}
                className={`relative flex shrink-0 items-center gap-[0.42rem] pb-[0.58rem] text-[0.86rem] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                  active ? 'text-bone' : 'text-bone/50 hover:text-bone/80'
                }`}
              >
                <span>{t.label}</span>
                {tabReady[t.id] && (
                  <span
                    className="h-[0.36rem] w-[0.36rem] rounded-full bg-toxic shadow-[0_0_0.35rem_#a6e34b]"
                    aria-label="Upgrades available"
                  />
                )}
                {active && (
                  <span className="absolute inset-x-0 bottom-[-1px] h-[2px] rounded-full bg-toxic shadow-[0_0_0.5rem_rgba(166,227,75,0.45)]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content Area */}
        <div className={`thin-scroll min-h-0 flex-1 overflow-y-auto ${vp.compact ? 'pb-[0.85rem] pt-[0.65rem]' : 'pb-[1.5rem] pt-[0.9rem]'}`}>
          {tab === 'weapons' && (
            <div className="mb-[0.8rem] flex flex-wrap items-center gap-x-[1.1rem] gap-y-[0.3rem]">
              <span className="text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-bone/45">
                Loadout · Carry up to {MAX_LOADOUT} guns
              </span>
              <div className="flex flex-wrap items-center gap-x-[0.95rem] gap-y-[0.25rem]">
                {Array.from({ length: MAX_LOADOUT }, (_, i) => {
                  const id = loadout[i];
                  return (
                    <span key={i} className="inline-flex items-baseline gap-[0.35rem] text-[0.8rem]">
                      <span className={`font-bold tabular-nums ${id ? 'text-toxic' : 'text-bone/30'}`}>{i + 1}</span>
                      <span className={id ? 'font-semibold text-bone' : 'text-bone/35'}>
                        {id ? WEAPON_MAP[id].name : 'Empty'}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'defenses' && (
            <div className="mb-[0.8rem] flex flex-wrap items-center gap-x-[1.1rem] gap-y-[0.3rem]">
              <span className="text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-bone/45">
                Wall slots · Deploy up to {MAX_TURRET_LOADOUT} turrets
              </span>
              <div className="flex flex-wrap items-center gap-x-[0.95rem] gap-y-[0.25rem]">
                {Array.from({ length: MAX_TURRET_LOADOUT }, (_, i) => {
                  const id = turretLoadout[i];
                  return (
                    <span key={i} className="inline-flex items-baseline gap-[0.35rem] text-[0.8rem]">
                      <span className={`font-bold tabular-nums ${id ? 'text-toxic' : 'text-bone/30'}`}>{i + 1}</span>
                      <span className={id ? 'font-semibold text-bone' : 'text-bone/35'}>
                        {id ? DEFENSE_MAP[id].name : 'Empty'}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div key={tab} className={`tab-fade grid gap-[0.75rem] ${vp.portrait ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'}`}>
            {tab === 'weapons' &&
              WEAPONS.map((w) => {
                const lvl = profile.weapons[w.id];
                const owned = lvl > 0;
                const reqLvl = w.unlockAfterLevel ?? 0;
                const gated = !owned && !isWeaponUnlocked(w.id, unlockedLevel);
                const slot = loadout.indexOf(w.id);
                const cur = weaponStats(w.id, Math.max(1, lvl));
                const nx = owned && lvl < MAX_LEVEL ? weaponStats(w.id, lvl + 1) : null;
                const cost = gated ? null : !owned ? w.cost : lvl < MAX_LEVEL ? weaponUpgradeCost(w.id, lvl) : null;
                const dmg = (d: number) => (w.pellets > 1 ? `${d}×${w.pellets}` : `${d}`);
                return (
                  <Card
                    key={w.id}
                    tallArt
                    compact={vp.compact}
                    art={<WeaponIcon id={w.id} className="h-full w-full object-contain" dim={!owned} />}
                    title={w.name}
                    status={
                      owned
                        ? slot >= 0
                          ? { text: `Slot ${slot + 1}`, active: true }
                          : { text: 'Storage' }
                        : gated
                          ? { text: `Beat Lv ${reqLvl}` }
                          : { text: 'Locked' }
                    }
                    roleTag={WEAPON_ROLE[w.id]}
                    desc={gated ? `Unlocks after completing Level ${reqLvl}.` : w.desc}
                    level={lvl}
                    max={MAX_LEVEL}
                    owned={owned}
                    coins={coins}
                    cost={cost}
                    actionLabel={gated ? `Beat Lv ${reqLvl}` : !owned ? 'Buy' : lvl < MAX_LEVEL ? 'Upgrade' : 'Maxed'}
                    stats={[
                      { label: 'Damage', value: dmg(cur.dmg), next: nx ? dmg(nx.dmg) : undefined },
                      { label: 'Rounds / min', value: `${Math.round(cur.rate * 60)}`, next: nx ? `${Math.round(nx.rate * 60)}` : undefined },
                      { label: 'Magazine', value: `${cur.mag}`, next: nx ? `${nx.mag}` : undefined },
                      { label: 'Reload', value: `${cur.reload.toFixed(1)}s`, next: nx ? `${nx.reload.toFixed(1)}s` : undefined },
                    ]}
                    flash={boughtKey === `w:${w.id}`}
                    secondaryAction={
                      owned ? (
                        slot >= 0 ? (
                          <button
                            type="button"
                            disabled={loadout.length <= 1}
                            title={loadout.length <= 1 ? 'You must carry at least one gun' : 'Move to storage'}
                            onClick={() => stow(w.id)}
                            className="flex w-full cursor-pointer items-center justify-center gap-[0.35rem] rounded-lg border border-white/14 bg-transparent py-[0.42rem] text-[0.72rem] font-semibold text-bone/80 transition-colors hover:border-white/35 hover:text-bone disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <ArrowDown className="h-[0.78rem] w-[0.78rem]" />
                            <span>Stow</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => equip(w.id)}
                            className="flex w-full cursor-pointer items-center justify-center gap-[0.35rem] rounded-lg border border-toxic/45 bg-transparent py-[0.42rem] text-[0.72rem] font-semibold text-toxic transition-colors hover:bg-toxic/10"
                          >
                            <ArrowUp className="h-[0.78rem] w-[0.78rem]" />
                            <span>{loadout.length < MAX_LOADOUT ? 'Equip' : 'Swap in'}</span>
                          </button>
                        )
                      ) : undefined
                    }
                    onBuy={() =>
                      cost !== null &&
                      spend(`w:${w.id}`, cost, () => {
                        profile.weapons[w.id] = lvl + 1;
                        if (!owned) {
                          if (profile.loadout.length < MAX_LOADOUT) {
                            profile.loadout = [...profile.loadout, w.id];
                            profile.equipped = w.id;
                          } else {
                            setSwapFor(w.id);
                          }
                        }
                      })
                    }
                  />
                );
              })}

            {tab === 'defenses' &&
              DEFENSES.map((d) => {
                const lvl = profile.defenses[d.id];
                const owned = lvl > 0;
                const isTurret = d.kind === 'turret';
                const tSlot = isTurret ? turretLoadout.indexOf(d.id as TurretId) : -1;
                const reqLvl = d.unlockAfterLevel ?? 0;
                const gated = !owned && !isDefenseUnlocked(d.id, unlockedLevel);
                const cur = defenseLines(d.id, Math.max(1, lvl));
                const nx = owned && lvl < MAX_LEVEL ? defenseLines(d.id, lvl + 1) : null;
                const cost = gated ? null : !owned ? d.cost : lvl < MAX_LEVEL ? defenseUpgradeCost(d.id, lvl) : null;
                return (
                  <Card
                    key={d.id}
                    tallArt
                    compact={vp.compact}
                    art={
                      d.kind === 'trap' ? (
                        <TrapIcon id={d.id as TrapId} className={`h-full w-full object-contain ${owned ? '' : 'opacity-65'}`} />
                      ) : (
                        <TurretIcon id={d.id as TurretId} level={lvl} className={`h-full w-full object-contain ${gated ? 'opacity-45 grayscale' : owned ? '' : 'opacity-65'}`} />
                      )
                    }
                    title={d.name}
                    status={
                      owned
                        ? isTurret
                          ? tSlot >= 0
                            ? { text: `Slot ${tSlot + 1}`, active: true }
                            : { text: 'Storage' }
                          : { text: 'Active', active: true }
                        : gated
                          ? { text: `Beat Lv ${reqLvl}` }
                          : { text: isTurret ? 'Turret' : 'Trap' }
                    }
                    roleTag={DEFENSE_ROLE[d.id]}
                    desc={gated ? `Unlocks after completing Level ${reqLvl}.` : d.desc}
                    level={lvl}
                    max={MAX_LEVEL}
                    owned={owned}
                    coins={coins}
                    cost={cost}
                    actionLabel={
                      gated
                        ? `Beat Lv ${reqLvl}`
                        : !owned
                          ? isTurret ? 'Build' : 'Install'
                          : lvl < MAX_LEVEL ? 'Upgrade' : 'Maxed'
                    }
                    flash={boughtKey === `d:${d.id}`}
                    stats={cur.map(([label, value], i) => ({ label, value, next: nx ? nx[i][1] : undefined }))}
                    secondaryAction={
                      owned && isTurret ? (
                        tSlot >= 0 ? (
                          <button
                            type="button"
                            onClick={() => stowTurret(d.id as TurretId)}
                            className="flex w-full cursor-pointer items-center justify-center gap-[0.35rem] rounded-lg border border-white/14 bg-transparent py-[0.42rem] text-[0.72rem] font-semibold text-bone/80 transition-colors hover:border-white/35 hover:text-bone"
                          >
                            <ArrowDown className="h-[0.78rem] w-[0.78rem]" />
                            <span>Stow</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => deployTurret(d.id as TurretId)}
                            className="flex w-full cursor-pointer items-center justify-center gap-[0.35rem] rounded-lg border border-toxic/45 bg-transparent py-[0.42rem] text-[0.72rem] font-semibold text-toxic transition-colors hover:bg-toxic/10"
                          >
                            <ArrowUp className="h-[0.78rem] w-[0.78rem]" />
                            <span>{turretLoadout.length < MAX_TURRET_LOADOUT ? 'Deploy' : 'Swap in'}</span>
                          </button>
                        )
                      ) : undefined
                    }
                    onBuy={() =>
                      cost !== null &&
                      spend(`d:${d.id}`, cost, () => {
                        profile.defenses[d.id] = lvl + 1;
                        if (!owned && isTurret) {
                          const tid = d.id as TurretId;
                          if (profile.turretLoadout.length < MAX_TURRET_LOADOUT) {
                            profile.turretLoadout = [...profile.turretLoadout, tid];
                          } else {
                            setSwapTurretFor(tid);
                          }
                        }
                      })
                    }
                  />
                );
              })}

            {tab === 'base' && (
              <>
                {BASE_UPGRADES.map((b) => {
                  const lvl = profile.base[b.id];
                  const cost = lvl < b.max ? baseCost(b.id, lvl) : null;
                  const Icon = BASE_ICONS[b.id];
                  const stats: Stat[] = [
                    { label: 'Effect', value: lvl > 0 || b.id === 'wall' ? b.effect(lvl) : 'None', next: lvl < b.max ? b.effect(lvl + 1) : undefined },
                  ];
                  if (b.id === 'wall') {
                    const cur = bastionTier(game ? game.level : 1);
                    stats.push({
                      label: 'Bastion',
                      value: BASTION_TIERS[cur],
                      next: game && bastionTier(game.level + 1) !== cur ? BASTION_TIERS[bastionTier(game.level + 1)] : undefined,
                    });
                  }
                  return (
                    <Card
                      key={b.id}
                      compact={vp.compact}
                      art={<Icon className={`h-[1.75rem] w-[1.75rem] ${lvl > 0 ? 'text-toxic' : 'text-bone/50'}`} />}
                      title={b.name}
                      status={lvl >= b.max ? { text: 'Maxed', active: true } : lvl > 0 ? { text: 'Active', active: true } : { text: 'Tier 0' }}
                      roleTag={BASE_ROLE[b.id]}
                      desc={b.desc}
                      level={lvl}
                      max={b.max}
                      owned={lvl > 0}
                      coins={coins}
                      cost={cost}
                      actionLabel={lvl < b.max ? 'Upgrade' : 'Maxed'}
                      flash={boughtKey === `b:${b.id}`}
                      stats={stats}
                      onBuy={() => cost !== null && spend(`b:${b.id}`, cost, () => (profile.base[b.id] = lvl + 1))}
                    />
                  );
                })}
                <Card
                  compact={vp.compact}
                  art={<Heart className={`h-[1.75rem] w-[1.75rem] ${live && missing > 0 ? 'text-blood' : 'text-bone/45'}`} />}
                  title="Emergency Repair"
                  status={{ text: live ? 'Battle' : 'Standby', active: live && missing > 0 }}
                  roleTag="Instant fix"
                  desc={live ? 'Pay the crew to patch the wall right now.' : 'Only available during a battle.'}
                  level={live && missing === 0 ? 1 : 0}
                  max={1}
                  owned={false}
                  coins={coins}
                  cost={live && missing > 0 && repairPay > 0 ? repairPay : null}
                  actionLabel={!live ? 'In battle only' : missing > 0 ? 'Repair' : 'Wall intact'}
                  flash={boughtKey === 'b:repair_now'}
                  stats={[
                    { label: 'Wall', value: live && game ? `${Math.ceil(game.baseHp)} / ${game.baseMax}` : '—' },
                    { label: 'Restores', value: live ? `+${Math.min(missing, repairPay * 2)} HP` : '—' },
                  ]}
                  onBuy={() =>
                    game &&
                    repairPay > 0 &&
                    spend('b:repair_now', repairPay, () => {
                      game.baseHp = Math.min(game.baseMax, game.baseHp + repairPay * 2);
                    })
                  }
                />
              </>
            )}

            {tab === 'supplies' &&
              ITEMS.map((it) => {
                const n = profile.items[it.id];
                const Icon = ITEM_ICONS[it.id];
                return (
                  <Card
                    key={it.id}
                    compact={vp.compact}
                    art={<Icon className={`h-[1.75rem] w-[1.75rem] ${n > 0 ? 'text-toxic' : 'text-bone/50'}`} />}
                    title={it.name}
                    status={n > 0 ? { text: `Key ${it.key}`, active: true } : { text: `Key ${it.key}` }}
                    roleTag="Tactical"
                    desc={it.desc}
                    level={n}
                    max={MAX_ITEMS}
                    owned={n > 0}
                    coins={coins}
                    cost={n < MAX_ITEMS ? it.cost : null}
                    actionLabel={n < MAX_ITEMS ? 'Buy one' : 'Full'}
                    flash={boughtKey === `s:${it.id}`}
                    stats={[
                      { label: 'In stock', value: `${n} / ${MAX_ITEMS}` },
                      { label: 'Hotkey', value: it.key },
                    ]}
                    onBuy={() => n < MAX_ITEMS && spend(`s:${it.id}`, it.cost, () => (profile.items[it.id] = n + 1))}
                  />
                );
              })}
          </div>
        </div>
      </div>

      {swapFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-[1rem] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Swap loadout">
          <div className="w-full max-w-[34rem] rounded-xl border border-white/12 bg-[#0e1110] p-[1.3rem] shadow-2xl">
            <div className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-toxic">Armory rack</div>
            <h3 className="mt-[0.15rem] font-display text-[1.5rem] leading-none tracking-wide text-bone">LOADOUT FULL</h3>
            <p className="mt-[0.45rem] text-[0.86rem] text-bone/65">
              You can carry {MAX_LOADOUT} guns. Pick one to send to storage for <b className="text-bone">{WEAPON_MAP[swapFor].name}</b>.
            </p>
            <div className="mt-[0.9rem] grid gap-[0.45rem]">
              {loadout.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  className="group flex items-center gap-[0.75rem] rounded-xl border border-white/12 bg-[#131716] px-[0.8rem] py-[0.55rem] text-left transition-colors hover:border-blood/60 hover:bg-blood/10 focus-visible:outline-2 focus-visible:outline-gold"
                  onClick={() => replaceSlot(i)}
                >
                  <span className="font-bold tabular-nums text-toxic">{i + 1}</span>
                  <WeaponIcon id={id} className="h-[1.9rem] w-[4.4rem]" />
                  <span className="flex-1">
                    <span className="block text-[0.92rem] font-bold text-bone">{WEAPON_MAP[id].name}</span>
                    <span className="block text-[0.72rem] text-bone/50">Level {profile.weapons[id]} · moves to storage</span>
                  </span>
                  <span className="text-[0.72rem] font-semibold text-blood">Replace</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="mt-[0.85rem] w-full rounded-lg border border-white/12 py-[0.55rem] text-[0.82rem] font-semibold text-bone/75 transition-colors hover:border-white/30 hover:text-bone"
              onClick={() => setSwapFor(null)}
              autoFocus
            >
              Keep {WEAPON_MAP[swapFor].name} in storage
            </button>
          </div>
        </div>
      )}
      {swapTurretFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-[1rem] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Swap turret">
          <div className="w-full max-w-[34rem] rounded-xl border border-white/12 bg-[#0e1110] p-[1.3rem] shadow-2xl">
            <div className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-toxic">Bastion wall</div>
            <h3 className="mt-[0.15rem] font-display text-[1.5rem] leading-none tracking-wide text-bone">WALL SLOTS FULL</h3>
            <p className="mt-[0.45rem] text-[0.86rem] text-bone/65">
              You can deploy {MAX_TURRET_LOADOUT} turrets at once. Pick one to move to storage for <b className="text-bone">{DEFENSE_MAP[swapTurretFor].name}</b>.
            </p>
            <div className="mt-[0.9rem] grid gap-[0.45rem]">
              {turretLoadout.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  className="group flex items-center gap-[0.75rem] rounded-xl border border-white/12 bg-[#131716] px-[0.8rem] py-[0.55rem] text-left transition-colors hover:border-blood/60 hover:bg-blood/10 focus-visible:outline-2 focus-visible:outline-gold"
                  onClick={() => replaceTurretSlot(i)}
                >
                  <span className="font-bold tabular-nums text-toxic">{i + 1}</span>
                  <TurretIcon id={id} level={profile.defenses[id]} className="h-[2.4rem] w-[4rem] object-contain" />
                  <span className="flex-1">
                    <span className="block text-[0.92rem] font-bold text-bone">{DEFENSE_MAP[id].name}</span>
                    <span className="block text-[0.72rem] text-bone/50">Level {profile.defenses[id]} · moves to storage</span>
                  </span>
                  <span className="text-[0.72rem] font-semibold text-blood">Replace</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="mt-[0.85rem] w-full rounded-lg border border-white/12 py-[0.55rem] text-[0.82rem] font-semibold text-bone/75 transition-colors hover:border-white/30 hover:text-bone"
              onClick={() => setSwapTurretFor(null)}
              autoFocus
            >
              Keep {DEFENSE_MAP[swapTurretFor].name} in storage
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
