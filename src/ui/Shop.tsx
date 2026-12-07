import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDownToLine, ArrowUpFromLine, Bomb, BrickWall, Coins, Crosshair, Hammer, Heart, Package, Plane, Shield, Snowflake, Sword, Timer,
  TowerControl, Wrench, X,
} from 'lucide-react';
import {
  BASE_UPGRADES, BASTION_TIERS, DEFENSES, ITEMS, MAX_ITEMS, MAX_LEVEL, MAX_LOADOUT, WEAPON_MAP, WEAPONS, armoryTabReady, baseCost, bastionTier, defenseLines, defenseUpgradeCost,
  weaponStats, weaponUpgradeCost,
  type BaseId, type ItemId, type Profile, type TrapId, type TurretId, type WeaponId,
} from '../game/data';
import type { Game } from '../game/engine';
import { sound } from '../game/audio';
import { triggerHaptic } from '../game/platform';
import { TrapIcon, TurretIcon, WeaponIcon } from './icons';

const TABS = [
  { id: 'weapons', label: 'Weapons', icon: Crosshair },
  { id: 'defenses', label: 'Defenses', icon: TowerControl },
  { id: 'base', label: 'Bastion', icon: BrickWall },
  { id: 'supplies', label: 'Supplies', icon: Package },
] as const;
type Tab = (typeof TABS)[number]['id'];

const BASE_ICONS: Record<BaseId, typeof Shield> = {
  wall: BrickWall, armor: Shield, repair: Wrench, thorns: Sword, scavenger: Coins, marksman: Crosshair, reload: Timer,
};
const ITEM_ICONS: Record<ItemId, typeof Shield> = { grenade: Bomb, airstrike: Plane, cryo: Snowflake, kit: Hammer };

const WEAPON_ROLE: Record<WeaponId, string> = {
  pistol: 'Headshot 2×',
  smg: 'Rapid Fire',
  shotgun: 'Knockback',
  rifle: 'Pierce 1',
  sniper: 'Pierce 5',
  minigun: 'Suppress',
  rocket: 'Splash',
  plasma: 'Anti-Armor',
};

interface Stat {
  label: string;
  value: string;
  next?: string;
}

interface CardProps {
  icon: ReactNode;
  showcase?: boolean;
  showcaseTall?: boolean;
  title: string;
  desc: string;
  level: number;
  max: number;
  owned: boolean;
  stats: Stat[];
  cost: number | null;
  label: string;
  coins: number;
  onBuy: () => void;
  badge?: { text: string; tone: 'green' | 'grey' };
  roleTag?: string;
  flash?: boolean;
  extra?: ReactNode;
}

function Card(p: CardProps) {
  const afford = p.cost !== null && p.coins >= p.cost;
  const maxed = p.owned && p.level >= p.max;
  const headerInfo = (
    <>
      <div className="flex items-center justify-between gap-[0.35rem]">
        <span className="truncate text-[0.98rem] font-bold leading-tight">{p.title}</span>
        <div className="flex shrink-0 items-center gap-[0.25rem]">
          {p.roleTag && (
            <span className="rounded border border-white/10 bg-white/[0.06] px-[0.34rem] py-[0.1rem] text-[0.55rem] font-bold uppercase tracking-wider text-bone/70">
              {p.roleTag}
            </span>
          )}
          {p.badge && (
            <span
              className={`rounded px-[0.38rem] py-[0.12rem] text-[0.6rem] font-bold uppercase tracking-wider ${
                p.badge.tone === 'green' ? 'border border-toxic/35 bg-toxic/20 text-toxic' : 'border border-white/10 bg-white/8 text-bone/65'
              }`}
            >
              {p.badge.text}
            </span>
          )}
        </div>
      </div>
      <div className="mt-[0.38rem] flex items-center gap-[0.4rem]">
        <div className="flex flex-1 gap-[0.15rem]" aria-label={`Level ${p.level} of ${p.max}`}>
          {Array.from({ length: p.max }, (_, i) => (
            <span
              key={i}
              className={`h-[0.36rem] flex-1 rounded-sm transition-colors ${
                i < p.level ? (maxed ? 'bg-toxic shadow-[0_0_0.3rem_rgba(166,227,75,0.4)]' : 'bg-gold') : 'bg-white/12'
              }`}
            />
          ))}
        </div>
        {p.max > 1 && (
          <span className={`shrink-0 text-[0.66rem] font-bold tabular-nums ${maxed ? 'text-toxic' : 'text-bone/50'}`}>
            {p.level}/{p.max}
          </span>
        )}
      </div>
    </>
  );

  return (
    <div
      className={`flex flex-col rounded-xl border transition-colors ${
        p.flash ? 'purchase-flash ' : ''
      }${
        p.owned
          ? 'border-toxic/35 bg-gradient-to-b from-toxic/[0.08] to-black/35 shadow-[inset_0_1px_0_rgba(166,227,75,0.12)]'
          : 'border-white/10 bg-black/35 hover:border-white/20'
      }`}
    >
      {p.showcase && (
        <div className={`canvas-grid relative flex w-full shrink-0 items-center justify-center overflow-hidden rounded-t-[calc(0.75rem-1px)] border-b border-white/10 ${p.showcaseTall ? 'h-[5.2rem]' : 'h-[4.5rem]'}`}>
          {p.icon}
        </div>
      )}
      <div className="flex flex-1 flex-col p-[0.65rem]">
        {p.showcase ? (
          headerInfo
        ) : (
          <div className="flex items-center gap-[0.65rem]">
            <div
              className={`flex h-[3.25rem] w-[5.3rem] shrink-0 items-center justify-center rounded-lg border ${
                p.owned
                  ? 'border-white/10 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.06),rgba(0,0,0,0.6))] text-bone'
                  : 'border-white/6 bg-black/45 text-bone/45'
              }`}
            >
              {p.icon}
            </div>
            <div className="min-w-0 flex-1">{headerInfo}</div>
          </div>
        )}

        <p className="mt-[0.5rem] min-h-[2.05rem] text-[0.76rem] leading-snug text-bone/65">{p.desc}</p>

        <dl className="mb-[0.6rem] mt-[0.38rem] space-y-[0.16rem] rounded-lg border border-white/6 bg-black/30 px-[0.55rem] py-[0.4rem] text-[0.76rem]">
          {p.stats.map((s) => (
            <div key={s.label} className="flex items-baseline justify-between gap-2 whitespace-nowrap">
              <dt className="text-bone/50">{s.label}</dt>
              <dd className="font-semibold tabular-nums">
                {s.value}
                {s.next && s.next !== s.value && <span className="font-bold text-toxic"> › {s.next}</span>}
              </dd>
            </div>
          ))}
        </dl>

        {p.extra && <div className="mb-[0.4rem] mt-auto flex gap-[0.35rem]">{p.extra}</div>}

        <button
          className={`btn ${p.extra ? '' : 'mt-auto'} w-full px-[0.6rem] py-[0.5rem] text-[0.84rem] ${
            p.cost === null ? 'btn-ghost' : !afford ? 'btn-ghost cursor-not-allowed text-bone/55' : p.owned ? 'btn-gold' : 'btn-primary'
          }`}
          disabled={p.cost === null}
          aria-disabled={!afford}
          title={p.cost !== null && !afford ? `You need ${(p.cost - p.coins).toLocaleString()} more coins` : undefined}
          onClick={p.onBuy}
        >
          {p.label}
          {p.cost !== null && (
            <span className={`inline-flex items-center gap-[0.25rem] tabular-nums ${afford ? '' : 'text-blood'}`}>
              <Coins className="h-[1em] w-[1em]" />
              {p.cost.toLocaleString()}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

interface ShopProps {
  profile: Profile;
  game?: Game | null;
  closeLabel: string;
  onChange: () => void;
  onClose: () => void;
}

export function Shop({ profile, game, closeLabel, onChange, onClose }: ShopProps) {
  const [tab, setTab] = useState<Tab>('weapons');
  const [swapFor, setSwapFor] = useState<WeaponId | null>(null);
  const [boughtKey, setBoughtKey] = useState<string | null>(null);
  const flashTimer = useRef<number | null>(null);
  const coins = profile.coins;
  const loadout = profile.loadout;
  const tabReady = armoryTabReady(profile);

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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-[0.6rem] backdrop-blur-sm sm:p-[1rem]" role="dialog" aria-modal="true" aria-label="Armory">
      <div className="panel pop-in flex max-h-full w-full max-w-[75rem] flex-col">
        <header className="flex flex-wrap items-center gap-x-[1rem] gap-y-[0.55rem] border-b border-white/10 bg-black/25 px-[1.05rem] py-[0.75rem]">
          <div className="flex items-center gap-[0.75rem]">
            <h2 className="font-display text-[1.65rem] leading-none tracking-wide">ARMORY</h2>
            <div className="flex items-center gap-[0.4rem] rounded-full border border-gold/35 bg-black/55 px-[0.8rem] py-[0.3rem] text-[1.02rem] font-bold text-gold shadow-[0_0_0.8rem_rgba(255,201,74,0.12)]">
              <Coins className="h-[1.05rem] w-[1.05rem]" />
              <span className="tabular-nums">{coins.toLocaleString()}</span>
            </div>
          </div>

          <nav className="order-last flex w-full gap-[0.3rem] rounded-lg border border-white/8 bg-black/35 p-[0.22rem] md:order-none md:ml-[0.5rem] md:w-auto" aria-label="Shop sections">
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id);
                    sound.play('click');
                  }}
                  aria-pressed={active}
                  className={`relative flex flex-1 items-center justify-center gap-[0.4rem] rounded-md px-[0.8rem] py-[0.44rem] text-[0.82rem] font-bold uppercase tracking-wider transition-all md:flex-none ${
                    active ? 'bg-bone text-ink shadow-sm' : 'text-bone/65 hover:bg-white/8 hover:text-bone'
                  }`}
                >
                  <t.icon className="hidden h-[0.95rem] w-[0.95rem] sm:block" />
                  {t.label}
                  {tabReady[t.id] && (
                    <span
                      className={`h-[0.4rem] w-[0.4rem] rounded-full ${active ? 'bg-toxic ring-1 ring-ink/40' : 'bg-gold shadow-[0_0_0.35rem_#ffc94a]'}`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button className="btn btn-primary ml-auto px-[0.95rem] py-[0.5rem] text-[0.84rem]" onClick={onClose}>
            <X className="h-[1rem] w-[1rem]" />
            {closeLabel}
          </button>
        </header>

        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-[0.85rem]">
          <div key={tab} className="tab-fade grid grid-cols-2 gap-[0.65rem] md:grid-cols-4">
          {tab === 'weapons' && (
            <div className="sticky top-[-0.85rem] z-10 col-span-2 -mx-[0.85rem] mb-[0.15rem] flex flex-wrap items-center gap-[0.65rem] border-b border-white/10 bg-[#10141f]/95 px-[1rem] py-[0.58rem] backdrop-blur-md md:col-span-4">
              <div className="mr-[0.35rem]">
                <div className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-toxic">Battle loadout</div>
                <div className="text-[0.74rem] text-bone/60">Carry up to {MAX_LOADOUT} guns · fire the selected slot</div>
              </div>
              <div className="flex flex-1 flex-wrap gap-[0.45rem]">
                {Array.from({ length: MAX_LOADOUT }, (_, i) => {
                  const id = loadout[i];
                  return id ? (
                    <div key={i} className="flex items-center gap-[0.45rem] rounded-lg border border-white/15 bg-black/50 py-[0.24rem] pl-[0.4rem] pr-[0.65rem] shadow-inner">
                      <kbd className="kbd">{i + 1}</kbd>
                      <WeaponIcon id={id} className="h-[1.85rem] w-[4.2rem] object-contain" />
                      <span className="text-[0.78rem] font-semibold">{WEAPON_MAP[id].name}</span>
                    </div>
                  ) : (
                    <div key={i} className="flex h-[2.2rem] min-w-[8.2rem] items-center justify-center gap-[0.35rem] rounded-lg border border-dashed border-white/20 bg-black/25 px-[0.6rem] text-[0.74rem] text-bone/40">
                      <kbd className="kbd opacity-50">{i + 1}</kbd>
                      Empty slot
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'weapons' &&
            WEAPONS.map((w) => {
              const lvl = profile.weapons[w.id];
              const owned = lvl > 0;
              const slot = loadout.indexOf(w.id);
              const cur = weaponStats(w.id, Math.max(1, lvl));
              const nx = owned && lvl < MAX_LEVEL ? weaponStats(w.id, lvl + 1) : null;
              const cost = !owned ? w.cost : lvl < MAX_LEVEL ? weaponUpgradeCost(w.id, lvl) : null;
              const dmg = (d: number) => (w.pellets > 1 ? `${d}×${w.pellets}` : `${d}`);
              return (
                <Card
                  key={w.id}
                  showcase
                  icon={<WeaponIcon id={w.id} className="h-full w-full object-contain px-[0.5rem] py-[0.3rem]" dim={!owned} />}
                  title={w.name}
                  desc={w.desc}
                  level={lvl}
                  max={MAX_LEVEL}
                  owned={owned}
                  coins={coins}
                  cost={cost}
                  label={!owned ? 'Buy' : lvl < MAX_LEVEL ? 'Upgrade' : 'Maxed'}
                  stats={[
                    { label: 'Damage', value: dmg(cur.dmg), next: nx ? dmg(nx.dmg) : undefined },
                    { label: 'Rounds / min', value: `${Math.round(cur.rate * 60)}`, next: nx ? `${Math.round(nx.rate * 60)}` : undefined },
                    { label: 'Magazine', value: `${cur.mag}`, next: nx ? `${nx.mag}` : undefined },
                    { label: 'Reload', value: `${cur.reload.toFixed(1)}s`, next: nx ? `${nx.reload.toFixed(1)}s` : undefined },
                  ]}
                  badge={owned ? (slot >= 0 ? { text: `Slot ${slot + 1}`, tone: 'green' } : { text: 'Storage', tone: 'grey' }) : undefined}
                  roleTag={WEAPON_ROLE[w.id]}
                  flash={boughtKey === `w:${w.id}`}
                  extra={
                    owned ? (
                      slot >= 0 ? (
                        <button
                          className="btn btn-ghost flex-1 px-[0.5rem] py-[0.38rem] text-[0.72rem]"
                          disabled={loadout.length <= 1}
                          title={loadout.length <= 1 ? 'You must carry at least one gun' : 'Move to storage'}
                          onClick={() => stow(w.id)}
                        >
                          <ArrowDownToLine className="h-[0.9rem] w-[0.9rem]" />
                          Stow
                        </button>
                      ) : (
                        <button className="btn btn-ghost flex-1 border-toxic/50 px-[0.5rem] py-[0.38rem] text-[0.72rem] text-toxic hover:bg-toxic/15" onClick={() => equip(w.id)}>
                          <ArrowUpFromLine className="h-[0.9rem] w-[0.9rem]" />
                          {loadout.length < MAX_LOADOUT ? 'Equip' : 'Swap in'}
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
              const cur = defenseLines(d.id, Math.max(1, lvl));
              const nx = owned && lvl < MAX_LEVEL ? defenseLines(d.id, lvl + 1) : null;
              const cost = !owned ? d.cost : lvl < MAX_LEVEL ? defenseUpgradeCost(d.id, lvl) : null;
              return (
                <Card
                  key={d.id}
                  showcase
                  showcaseTall
                  icon={
                    d.kind === 'trap' ? (
                      <TrapIcon id={d.id as TrapId} className={`h-full w-full object-contain ${owned ? '' : 'opacity-65'}`} />
                    ) : (
                      <TurretIcon id={d.id as TurretId} level={lvl} className={`h-full w-full object-contain ${owned ? '' : 'opacity-65'}`} />
                    )
                  }
                  title={d.name}
                  desc={d.desc}
                  level={lvl}
                  max={MAX_LEVEL}
                  owned={owned}
                  coins={coins}
                  cost={cost}
                  label={!owned ? (d.kind === 'turret' ? 'Build' : 'Install') : lvl < MAX_LEVEL ? 'Upgrade' : 'Maxed'}
                  badge={{ text: d.kind === 'turret' ? 'Turret' : 'Trap', tone: owned ? 'green' : 'grey' }}
                  flash={boughtKey === `d:${d.id}`}
                  stats={cur.map(([label, value], i) => ({ label, value, next: nx ? nx[i][1] : undefined }))}
                  onBuy={() => cost !== null && spend(`d:${d.id}`, cost, () => (profile.defenses[d.id] = lvl + 1))}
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
                  stats.push({ label: 'Bastion', value: BASTION_TIERS[cur], next: game && bastionTier(game.level + 1) !== cur ? BASTION_TIERS[bastionTier(game.level + 1)] : undefined });
                }
                return (
                  <Card
                    key={b.id}
                    icon={<Icon className="h-[1.9rem] w-[1.9rem]" />}
                    title={b.name}
                    desc={b.desc}
                    level={lvl}
                    max={b.max}
                    owned={lvl > 0}
                    coins={coins}
                    cost={cost}
                    label={lvl < b.max ? 'Upgrade' : 'Maxed'}
                    flash={boughtKey === `b:${b.id}`}
                    stats={stats}
                    onBuy={() => cost !== null && spend(`b:${b.id}`, cost, () => (profile.base[b.id] = lvl + 1))}
                  />
                );
              })}
              <Card
                icon={<Heart className={`h-[1.9rem] w-[1.9rem] ${live && missing > 0 ? 'text-blood' : ''}`} />}
                title="Emergency Repair"
                desc={live ? 'Pay the crew to patch the wall right now.' : 'Only available during a battle.'}
                level={0}
                max={1}
                owned={false}
                coins={coins}
                cost={live && missing > 0 && repairPay > 0 ? repairPay : null}
                label={!live ? 'In battle only' : missing > 0 ? 'Repair' : 'Wall intact'}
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
                  icon={<Icon className={`h-[1.9rem] w-[1.9rem] ${n > 0 ? 'text-gold' : ''}`} />}
                  title={it.name}
                  desc={it.desc}
                  level={n}
                  max={MAX_ITEMS}
                  owned={n > 0}
                  coins={coins}
                  cost={n < MAX_ITEMS ? it.cost : null}
                  label={n < MAX_ITEMS ? 'Buy one' : 'Full'}
                  badge={{ text: `Key ${it.key}`, tone: n > 0 ? 'green' : 'grey' }}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-[1rem] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Swap loadout">
          <div className="panel pop-in w-full max-w-[35rem] p-[1.3rem]">
            <div className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-gold">Armory rack</div>
            <h3 className="mt-[0.15rem] font-display text-[1.5rem] leading-none tracking-wide">LOADOUT FULL</h3>
            <p className="mt-[0.5rem] text-[0.9rem] text-bone/70">
              You can carry {MAX_LOADOUT} guns. Pick one to send to storage for the <b className="text-bone">{WEAPON_MAP[swapFor].name}</b>.
            </p>
            <div className="mt-[0.9rem] grid gap-[0.5rem]">
              {loadout.map((id, i) => (
                <button
                  key={id}
                  className="group flex items-center gap-[0.75rem] rounded-xl border-2 border-white/12 bg-black/45 px-[0.75rem] py-[0.55rem] text-left transition-all hover:border-blood/70 hover:bg-blood/10 focus-visible:outline-2 focus-visible:outline-gold"
                  onClick={() => replaceSlot(i)}
                >
                  <kbd className="kbd">{i + 1}</kbd>
                  <WeaponIcon id={id} className="h-[2rem] w-[4.6rem]" />
                  <span className="flex-1">
                    <span className="block text-[0.95rem] font-bold">{WEAPON_MAP[id].name}</span>
                    <span className="block text-[0.75rem] text-bone/55">Level {profile.weapons[id]} · goes to storage</span>
                  </span>
                  <span className="rounded-md border border-blood/35 bg-blood/15 px-[0.5rem] py-[0.2rem] text-[0.72rem] font-bold uppercase tracking-wider text-blood transition-colors group-hover:bg-blood group-hover:text-white">
                    Replace
                  </span>
                </button>
              ))}
            </div>
            <button className="btn btn-ghost mt-[0.9rem] w-full text-[0.85rem]" onClick={() => setSwapFor(null)} autoFocus>
              Keep {WEAPON_MAP[swapFor].name} in storage
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
