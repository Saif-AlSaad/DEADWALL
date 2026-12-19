import { Bomb, Castle, Coins, Hammer, Pause, Plane, ShoppingCart, Skull, Snowflake, Volume2, VolumeX } from 'lucide-react';
import { BASTION_TIERS, ITEMS, MAX_LOADOUT, WEAPON_MAP, ZOMBIES, type ItemId, type Profile, type WeaponId } from '../game/data';
import type { Hud } from '../game/engine';
import { WeaponIcon, ZombiePortrait } from './icons';

const ITEM_ICONS: Record<ItemId, typeof Bomb> = { grenade: Bomb, airstrike: Plane, cryo: Snowflake, kit: Hammer };

/** Slim flat progress bar matching the tactical carbon theme. */
function Bar({ value, color }: { value: number; color: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="relative h-[0.28rem] w-full overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full transition-[width] duration-150"
        style={{ width: `${pct}%`, background: color }}
      />
    </div>
  );
}

interface TopProps {
  hud: Hud;
  portrait: boolean;
  compact: boolean;
  touch: boolean;
  armoryReady: boolean;
  mode: 'campaign' | 'endless';
  muted: boolean;
  onShop: () => void;
  onPause: () => void;
  onMute: () => void;
}

export function HudTop({ hud, portrait, compact, touch, armoryReady, mode, muted, onShop, onPause, onMute }: TopProps) {
  const pct = hud.maxHp ? hud.hp / hud.maxHp : 0;
  const hpColor = pct > 0.5 ? '#a6e34b' : pct > 0.25 ? '#ffc94a' : '#e5484d';
  const lowHp = pct <= 0.25 && hud.hp > 0;
  const label = mode === 'campaign' ? 'Level' : 'Wave';
  const freshDef = hud.newType ? ZOMBIES[hud.newType] : null;
  const tierName = BASTION_TIERS[hud.tier] ?? 'Bastion';
  const iconBtnSize = touch ? 'h-[2.6rem] w-[2.6rem]' : 'h-[2.35rem] w-[2.35rem]';
  const surface = 'rounded-xl border border-white/10 bg-[#0e1110]/88 shadow-[0_0.4rem_1.4rem_rgba(0,0,0,0.42)] backdrop-blur-[6px]';

  return (
    <div
      className={
        portrait
          ? 'flex flex-wrap items-start justify-between gap-[0.45rem] p-[0.5rem]'
          : `grid grid-cols-[1fr_auto_1fr] items-start gap-[0.5rem] ${compact ? 'px-[0.5rem] py-[0.38rem]' : 'px-[0.7rem] py-[0.58rem]'}`
      }
    >
      {/* left spacer keeps watchtower & hero completely unobstructed */}
      {!portrait && <div aria-hidden="true" />}

      {/* merged Wall Integrity + Level / Wave pill centered in the top bar */}
      <div
        title={`${tierName} · Wall ${hud.hp}/${hud.maxHp}`}
        className={`${surface} pointer-events-auto flex items-center justify-self-center ${
          portrait
            ? 'order-last basis-full justify-center gap-[0.75rem] px-[0.8rem] py-[0.44rem]'
            : compact
              ? 'gap-[0.65rem] px-[0.75rem] py-[0.38rem]'
              : 'gap-[0.85rem] px-[0.95rem] py-[0.46rem]'
        } ${lowHp ? 'pulse-danger border-blood/55' : ''}`}
      >
        {/* wall health */}
        <div className="flex items-center gap-[0.46rem]">
          <span
            className={`flex shrink-0 items-center justify-center rounded-lg border ${
              compact ? 'h-[1.6rem] w-[1.6rem]' : 'h-[1.8rem] w-[1.8rem]'
            } ${lowHp ? 'border-blood/40 bg-blood/15 text-blood' : 'border-white/10 bg-white/[0.04]'}`}
            style={lowHp ? undefined : { color: hpColor }}
          >
            <Castle className={compact ? 'h-[0.9rem] w-[0.9rem]' : 'h-[1rem] w-[1rem]'} aria-hidden="true" />
          </span>
          <div className={`flex flex-col gap-[0.22rem] ${compact ? 'min-w-[5.2rem]' : 'min-w-[6.4rem]'}`}>
            <div className="flex items-baseline justify-between gap-[0.4rem] leading-none">
              <span className="text-[0.54rem] font-semibold uppercase tracking-[0.14em] text-bone/45">Wall</span>
              <span className={`font-bold tabular-nums ${compact ? 'text-[0.78rem]' : 'text-[0.84rem]'}`} style={{ color: hpColor }}>
                {hud.hp}
                <span className="font-medium text-bone/38">/{hud.maxHp}</span>
              </span>
            </div>
            <Bar value={pct} color={hpColor} />
          </div>
        </div>

        <span className="h-[1.9rem] w-px shrink-0 bg-white/12" aria-hidden="true" />

        {/* level / wave progress */}
        <div className={`flex flex-col gap-[0.22rem] ${compact ? 'min-w-[6.2rem]' : 'min-w-[7.6rem]'}`}>
          <div className="flex items-baseline justify-between gap-[0.45rem] leading-none">
            <span className="inline-flex items-baseline gap-[0.28rem]">
              <span className="text-[0.54rem] font-semibold uppercase tracking-[0.16em] text-bone/45">
                {mode === 'campaign' ? 'Lvl' : label}
              </span>
              <span className={`font-display leading-none tracking-wide text-bone ${compact ? 'text-[0.96rem]' : 'text-[1.08rem]'}`}>
                {hud.level}
              </span>
            </span>
            <span className="text-[0.6rem] font-medium leading-none tabular-nums text-bone/48">
              {hud.state === 'intermission' ? (
                <span className="font-semibold text-toxic">Cleared</span>
              ) : (
                `${hud.remaining} left`
              )}
            </span>
          </div>
          <Bar value={hud.progress} color="#a6e34b" />
        </div>
      </div>

      {/* boss bar */}
      {hud.boss && (
        <div className={`pop-in pointer-events-auto fixed left-1/2 z-10 w-[min(28rem,82vw)] -translate-x-1/2 rounded-xl border border-blood/45 bg-[#120b0b]/94 px-[0.85rem] py-[0.5rem] shadow-[0_0.5rem_1.8rem_rgba(0,0,0,0.55)] backdrop-blur-[6px] ${compact ? 'top-[3.9rem]' : 'top-[4.35rem]'}`}>
          <div className="flex items-center justify-between gap-[0.4rem] text-[0.7rem] font-bold uppercase tracking-[0.18em] text-blood">
            <span className="flex items-center gap-[0.4rem]">
              <Skull className="h-[0.95rem] w-[0.95rem]" aria-hidden="true" />
              {hud.boss.name}
            </span>
            <span className="tabular-nums text-bone/75">{Math.max(0, Math.ceil(hud.boss.pct * 100))}%</span>
          </div>
          <div className="mt-[0.34rem]">
            <Bar value={hud.boss.pct} color="#e5484d" />
          </div>
        </div>
      )}

      {/* new enemy debut toast */}
      {!hud.boss && freshDef && hud.newType && (
        <div className={`pop-in pointer-events-none fixed left-1/2 z-10 flex max-w-[min(26rem,82vw)] -translate-x-1/2 items-center gap-[0.6rem] rounded-xl border border-toxic/35 bg-[#0e1110]/94 px-[0.75rem] py-[0.42rem] shadow-[0_0.5rem_1.8rem_rgba(0,0,0,0.55)] backdrop-blur-[6px] ${compact ? 'top-[3.95rem]' : 'top-[4.4rem]'}`}>
          <ZombiePortrait type={hud.newType} className="h-[2.2rem] w-[2.2rem] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-[0.4rem]">
              <span className="rounded bg-toxic/15 px-[0.32rem] py-[0.06rem] text-[0.54rem] font-bold uppercase tracking-wider text-toxic">
                New threat
              </span>
              <span className="truncate text-[0.82rem] font-bold leading-none text-bone">{freshDef.name}</span>
            </div>
            <p className="mt-[0.18rem] truncate text-[0.66rem] leading-none text-bone/55">{freshDef.desc}</p>
          </div>
        </div>
      )}

      {/* coins + system buttons */}
      <div className="pointer-events-auto flex items-center justify-end justify-self-end gap-[0.38rem]">
        <div
          className={`${surface} flex items-center gap-[0.38rem] ${
            touch ? 'h-[2.6rem] px-[0.7rem]' : 'h-[2.35rem] px-[0.68rem]'
          }`}
        >
          <Coins className="h-[0.98rem] w-[0.98rem] text-gold" aria-hidden="true" />
          <span className="text-[0.92rem] font-bold tabular-nums text-bone">{hud.coins.toLocaleString()}</span>
        </div>

        <button
          type="button"
          onClick={onShop}
          title={touch ? 'Armory' : 'Armory (B)'}
          className={`${surface} relative inline-flex cursor-pointer items-center gap-[0.42rem] font-semibold text-bone transition-colors hover:border-toxic/55 hover:bg-[#141917] hover:text-toxic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.97] ${
            touch ? 'h-[2.6rem] px-[0.78rem] text-[0.8rem]' : 'h-[2.35rem] px-[0.72rem] text-[0.78rem]'
          }`}
        >
          <ShoppingCart className="h-[0.98rem] w-[0.98rem]" aria-hidden="true" />
          <span className="hidden sm:inline">Armory</span>
          {!touch && (
            <span className="hidden rounded bg-white/[0.08] px-[0.3rem] py-[0.1rem] text-[0.6rem] font-semibold leading-none text-bone/55 sm:inline">
              B
            </span>
          )}
          {armoryReady && (
            <span
              className="absolute right-[0.26rem] top-[0.26rem] h-[0.38rem] w-[0.38rem] rounded-full bg-toxic shadow-[0_0_0.4rem_#a6e34b]"
              aria-label="Upgrades available"
            />
          )}
        </button>

        <button
          type="button"
          onClick={onMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className={`${surface} inline-flex cursor-pointer items-center justify-center text-bone/75 transition-colors hover:border-white/25 hover:bg-[#141917] hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.96] ${iconBtnSize}`}
        >
          {muted ? <VolumeX className="h-[1.05rem] w-[1.05rem] text-bone/45" /> : <Volume2 className="h-[1.05rem] w-[1.05rem]" />}
        </button>

        <button
          type="button"
          onClick={onPause}
          aria-label="Pause"
          title={touch ? 'Pause' : 'Pause (P)'}
          className={`${surface} inline-flex cursor-pointer items-center justify-center text-bone/75 transition-colors hover:border-white/25 hover:bg-[#141917] hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.96] ${iconBtnSize}`}
        >
          <Pause className="h-[1.05rem] w-[1.05rem]" />
        </button>
      </div>
    </div>
  );
}

interface BottomProps {
  hud: Hud;
  profile: Profile;
  portrait: boolean;
  touch: boolean;
  onWeapon: (id: WeaponId) => void;
  onItem: (id: ItemId) => void;
}

export function HudBottom({ hud, profile, portrait, touch, onWeapon, onItem }: BottomProps) {
  const cardH = touch ? 'h-[3.45rem]' : 'h-[3.2rem]';
  return (
    <div
      className={
        portrait
          ? 'flex flex-wrap items-end justify-center gap-[0.45rem] p-[0.5rem]'
          : 'grid grid-cols-[1fr_auto_1fr] items-end gap-[0.5rem] px-[0.7rem] py-[0.58rem]'
      }
    >
      {!portrait && <div aria-hidden="true" />}

      {/* center dock: loadout slots + active ammo & reload */}
      <div className="pointer-events-auto flex flex-wrap items-end justify-center gap-[0.42rem]" role="toolbar" aria-label="Loadout">
        {Array.from({ length: MAX_LOADOUT }, (_, i) => {
          const s = hud.slots[i];
          if (!s)
            return (
              <div
                key={i}
                className={`flex ${cardH} items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0a0c0c]/45 ${portrait ? 'w-[4.5rem]' : 'w-[5.25rem]'}`}
                title="Empty slot"
              >
                <span className="text-[0.56rem] font-semibold uppercase tracking-[0.14em] text-bone/25">Empty</span>
              </div>
            );
          const active = hud.weapon === s.id;
          const low = s.mag <= s.magMax * 0.25;
          return (
            <button
              key={s.id}
              type="button"
              className={`relative flex ${cardH} ${
                portrait ? 'w-[4.5rem]' : touch ? 'w-[5.5rem]' : 'w-[5.25rem]'
              } cursor-pointer flex-col items-center justify-center gap-[0.12rem] overflow-hidden rounded-xl border backdrop-blur-[6px] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.97] ${
                active
                  ? 'border-toxic/75 bg-[#121814]/94 shadow-[0_0.35rem_1.2rem_rgba(0,0,0,0.45)]'
                  : s.reload < 0 && low
                    ? 'border-blood/50 bg-[#0e1110]/88 hover:border-blood/75'
                    : 'border-white/10 bg-[#0e1110]/86 hover:border-white/25 hover:bg-[#141917]/92'
              }`}
              onClick={() => onWeapon(s.id)}
              aria-pressed={active}
              aria-label={WEAPON_MAP[s.id].name}
              title={`${WEAPON_MAP[s.id].name} (${i + 1}) · Click or R to reload all`}
            >
              <span className={`absolute left-[0.36rem] top-[0.2rem] text-[0.58rem] font-bold leading-none ${active ? 'text-toxic' : 'text-bone/40'}`}>
                {i + 1}
              </span>
              <WeaponIcon id={s.id} className={`mt-[0.28rem] w-[3.45rem] ${active ? '' : 'opacity-65'}`} />
              <span className={`text-[0.66rem] font-bold leading-none tabular-nums ${s.reload >= 0 ? 'text-gold' : low ? 'text-blood' : active ? 'text-bone' : 'text-bone/65'}`}>
                {s.reload >= 0 ? (
                  `${Math.max(0.1, s.reloadLeft).toFixed(1)}s`
                ) : (
                  <>
                    {s.mag}
                    <span className="font-medium text-bone/35">/{s.magMax}</span>
                  </>
                )}
              </span>
              {s.reload >= 0 ? (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
                  <span className="block h-full bg-gold" style={{ width: `${Math.max(0, Math.min(1, s.reload)) * 100}%` }} />
                </span>
              ) : (
                active && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-toxic" />
              )}
            </button>
          );
        })}
      </div>

      {/* consumables */}
      <div className={`pointer-events-auto flex gap-[0.42rem] ${portrait ? '' : 'justify-self-end'}`} role="toolbar" aria-label="Supplies">
        {ITEMS.map((it) => {
          const Icon = ITEM_ICONS[it.id];
          const n = profile.items[it.id];
          const cooling = n > 0 && hud.itemCd > 0;
          return (
            <button
              key={it.id}
              type="button"
              className={`group relative flex ${
                touch ? 'h-[3.45rem] w-[3.45rem]' : 'h-[3.2rem] w-[3.2rem]'
              } flex-col items-center justify-center gap-[0.1rem] overflow-hidden rounded-xl border backdrop-blur-[6px] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                n > 0 && !cooling
                  ? 'cursor-pointer border-white/16 bg-[#0e1110]/88 text-bone hover:border-toxic/55 hover:bg-[#141917]/94 hover:text-toxic active:scale-[0.96]'
                  : 'cursor-not-allowed border-white/8 bg-[#0a0c0c]/60 text-bone/30'
              }`}
              onClick={() => onItem(it.id)}
              disabled={n <= 0 || cooling}
              aria-label={`${it.name}, ${n} left`}
              title={touch ? it.name : `${it.name} (${it.key})`}
            >
              {cooling && (
                <span
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70 transition-[height] duration-75"
                  style={{ height: `${hud.itemCd * 100}%` }}
                />
              )}
              {!touch && (
                <span className={`absolute left-[0.34rem] top-[0.2rem] z-10 text-[0.58rem] font-semibold leading-none ${n > 0 ? 'text-bone/45' : 'text-bone/25'}`}>
                  {it.key}
                </span>
              )}
              <Icon className={`relative z-10 ${touch ? 'mt-[0.06rem]' : 'mt-[0.24rem]'} h-[1.35rem] w-[1.35rem] ${cooling ? 'opacity-40' : ''}`} />
              <span className={`relative z-10 text-[0.68rem] font-bold leading-none tabular-nums ${cooling ? 'text-bone/75' : n > 0 ? 'text-gold' : 'text-bone/30'}`}>
                {cooling ? `${hud.itemCdSec.toFixed(1)}s` : n}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
