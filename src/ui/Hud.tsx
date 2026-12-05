import { Bomb, Castle, Coins, Hammer, Pause, Plane, RotateCw, Shield, ShoppingCart, Skull, Snowflake, Volume2, VolumeX } from 'lucide-react';
import { BASTION_TIERS, ITEMS, MAX_LOADOUT, WEAPON_MAP, type ItemId, type Profile, type WeaponId } from '../game/data';
import type { Hud } from '../game/engine';
import { WeaponIcon } from './icons';

const ITEM_ICONS: Record<ItemId, typeof Bomb> = { grenade: Bomb, airstrike: Plane, cryo: Snowflake, kit: Hammer };

/** Thin chrome bar used across the HUD. */
function Bar({ value, color, glow }: { value: number; color: string; glow?: boolean }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="relative h-[0.55rem] w-full overflow-hidden rounded-[0.3rem] bg-black/65 ring-1 ring-white/14 ring-inset">
      <div
        className={`h-full rounded-[0.3rem] transition-[width] duration-150 ${glow ? 'shadow-[0_0_0.55rem_currentColor]' : ''}`}
        style={{ width: `${pct}%`, background: color, color }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[35%] bg-white/18" />
    </div>
  );
}

function Pill({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`chip flex items-center gap-[0.45rem] px-[0.65rem] py-[0.35rem] ${className}`}>{children}</div>;
}

interface TopProps {
  hud: Hud;
  portrait: boolean;
  mode: 'campaign' | 'endless';
  muted: boolean;
  onShop: () => void;
  onPause: () => void;
  onMute: () => void;
}

export function HudTop({ hud, portrait, mode, muted, onShop, onPause, onMute }: TopProps) {
  const pct = hud.maxHp ? hud.hp / hud.maxHp : 0;
  const hpColor = pct > 0.5 ? '#a6e34b' : pct > 0.25 ? '#ffc94a' : '#e5484d';
  const lowHp = pct <= 0.25 && hud.hp > 0;
  const label = mode === 'campaign' ? 'LEVEL' : 'WAVE';

  return (
    <div className={`flex items-start gap-[0.5rem] p-[0.55rem] ${portrait ? 'flex-wrap' : ''}`}>
      {/* wall integrity */}
      <div className={`chip pointer-events-auto flex min-w-[11.5rem] flex-col gap-[0.35rem] px-[0.75rem] py-[0.48rem] ${lowHp ? 'pulse-danger border-blood/60' : ''}`}>
        <div className="flex items-center gap-[0.5rem]">
          <span className={`flex h-[1.95rem] w-[1.95rem] items-center justify-center rounded-md border ${lowHp ? 'border-blood/40 bg-blood/15 text-blood' : 'border-white/10 bg-white/8 text-bone/90'}`}>
            <Castle className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="text-[0.6rem] font-bold uppercase leading-none tracking-[0.18em] text-bone/50">Wall integrity</div>
            <div className="mt-[0.15rem] text-[0.98rem] font-bold leading-none tabular-nums" style={{ color: hpColor }}>
              {hud.hp}
              <span className="text-bone/45"> / {hud.maxHp}</span>
            </div>
          </div>
        </div>
        <Bar value={pct} color={hpColor} glow />
        <div className="flex items-center gap-[0.32rem] text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-bone/50">
          <Shield className="h-[0.78rem] w-[0.78rem] text-toxic/75" aria-hidden="true" />
          {BASTION_TIERS[hud.tier] ?? 'Bastion'}
        </div>
      </div>

      {/* level / wave progress */}
      <div className={`chip pointer-events-auto flex min-w-[10.5rem] flex-col items-center gap-[0.32rem] px-[0.95rem] py-[0.48rem] ${portrait ? 'order-last basis-full' : 'flex-1'}`}>
        <div className="flex items-baseline gap-[0.5rem]">
          <span className="text-[0.64rem] font-bold uppercase tracking-[0.22em] text-bone/50">{label}</span>
          <span className="font-display text-[1.4rem] leading-none tracking-wide">{hud.level}</span>
        </div>
        <div className="relative h-[0.55rem] w-full max-w-[15rem] overflow-hidden rounded-[0.3rem] bg-black/65 ring-1 ring-white/14 ring-inset">
          <div
            className="h-full rounded-[0.3rem] bg-toxic shadow-[0_0_0.5rem_rgba(166,227,75,0.45)] transition-[width] duration-200"
            style={{ width: `${hud.progress * 100}%` }}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[35%] bg-white/18" />
        </div>
        <div className="text-[0.66rem] leading-none tabular-nums text-bone/60">
          {hud.state === 'intermission' ? <span className="font-bold text-toxic">Wave cleared</span> : `${hud.remaining} zombies left`}
          {hud.kills > 0 && <span className="text-bone/38"> · {hud.kills} kills</span>}
        </div>
      </div>

      {/* boss bar */}
      {hud.boss && (
        <div className="chip pointer-events-auto absolute left-1/2 top-[4.8rem] w-[min(31rem,82vw)] -translate-x-1/2 border-blood/50 bg-[linear-gradient(180deg,rgba(45,12,16,0.9),rgba(14,8,12,0.92))] px-[0.8rem] py-[0.45rem] shadow-[0_0.5rem_1.8rem_rgba(229,72,77,0.22)]">
          <div className="flex items-center justify-between gap-[0.4rem] text-[0.74rem] font-bold uppercase tracking-[0.2em] text-blood">
            <span className="flex items-center gap-[0.4rem]">
              <Skull className="h-[1rem] w-[1rem]" aria-hidden="true" />
              {hud.boss.name}
            </span>
            <span className="tabular-nums text-bone/75">{Math.max(0, Math.ceil(hud.boss.pct * 100))}%</span>
          </div>
          <div className="mt-[0.32rem]">
            <Bar value={hud.boss.pct} color="#e5484d" glow />
          </div>
        </div>
      )}

      {/* coins + system buttons */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-[0.4rem]">
        <Pill className="h-[2.55rem] border-gold/30 bg-black/75 shadow-[0_0_0.9rem_rgba(255,201,74,0.1)]">
          <Coins className="h-[1.15rem] w-[1.15rem] text-gold" aria-hidden="true" />
          <span className="text-[1.05rem] font-bold tabular-nums text-gold">{hud.coins.toLocaleString()}</span>
        </Pill>
        <button
          className="hud-btn h-[2.55rem] gap-[0.45rem] border-gold/45 px-[0.75rem] text-[0.78rem] font-bold uppercase tracking-wider text-gold hover:border-gold hover:bg-gold/12"
          onClick={onShop}
          title="Armory (B)"
        >
          <ShoppingCart className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
          <span className="hidden sm:inline">Armory</span>
          <span className="hidden rounded bg-gold/15 px-[0.32rem] py-[0.08rem] text-[0.62rem] font-bold leading-none text-gold/90 sm:inline">B</span>
        </button>
        <button className="hud-btn h-[2.55rem] w-[2.55rem]" onClick={onMute} aria-label={muted ? 'Unmute sound' : 'Mute sound'}>
          {muted ? <VolumeX className="h-[1.15rem] w-[1.15rem] text-bone/60" /> : <Volume2 className="h-[1.15rem] w-[1.15rem]" />}
        </button>
        <button className="hud-btn h-[2.55rem] w-[2.55rem]" onClick={onPause} aria-label="Pause" title="Pause (P)">
          <Pause className="h-[1.15rem] w-[1.15rem]" />
        </button>
      </div>
    </div>
  );
}

interface BottomProps {
  hud: Hud;
  profile: Profile;
  portrait: boolean;
  onWeapon: (id: WeaponId) => void;
  onItem: (id: ItemId) => void;
  onReload: () => void;
}

export function HudBottom({ hud, profile, portrait, onWeapon, onItem, onReload }: BottomProps) {
  const sel = hud.slots.find((s) => s.id === hud.weapon) ?? hud.slots[0];
  const reloading = sel && sel.reload >= 0;
  const lowAmmo = !!sel && sel.mag <= sel.magMax * 0.25;

  return (
    <div
      className={
        portrait
          ? 'flex flex-wrap items-end justify-center gap-[0.5rem] p-[0.55rem]'
          : 'grid grid-cols-[1fr_auto_1fr] items-end gap-[0.5rem] p-[0.55rem]'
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
                className={`flex h-[3.2rem] items-center justify-center rounded-[0.6rem] border-2 border-dashed border-white/12 bg-black/45 ${portrait ? 'w-[4.5rem]' : 'w-[5.2rem]'}`}
                title="Empty slot"
              >
                <span className="text-[0.58rem] font-bold uppercase tracking-wider text-bone/35">Empty</span>
              </div>
            );
          const active = hud.weapon === s.id;
          const low = s.mag <= s.magMax * 0.25;
          return (
            <button
              key={s.id}
              className={`hud-btn relative h-[3.2rem] ${portrait ? 'w-[4.5rem]' : 'w-[5.2rem]'} flex-col gap-[0.1rem] ${
                active ? 'border-toxic bg-toxic/14 shadow-[0_0_1rem_rgba(166,227,75,0.2)]' : ''
              }`}
              onClick={() => onWeapon(s.id)}
              aria-pressed={active}
              aria-label={WEAPON_MAP[s.id].name}
              title={`${WEAPON_MAP[s.id].name} (${i + 1})`}
            >
              <span className={`absolute left-[0.32rem] top-[0.18rem] text-[0.6rem] font-bold leading-none ${active ? 'text-toxic' : 'text-bone/50'}`}>{i + 1}</span>
              <WeaponIcon id={s.id} className={`mt-[0.3rem] w-[3.45rem] ${active ? '' : 'opacity-65'}`} />
              <span className={`text-[0.68rem] font-bold leading-none tabular-nums ${s.reload >= 0 ? 'text-gold' : low ? 'text-blood' : 'text-bone/75'}`}>
                {s.reload >= 0 ? '···' : s.mag}
              </span>
              {active && <span className="absolute inset-x-[0.38rem] bottom-[0.2rem] h-[0.14rem] rounded-full bg-toxic shadow-[0_0_0.35rem_#a6e34b]" />}
            </button>
          );
        })}

        {/* active ammo & reload paired with center loadout */}
        <div className="chip flex h-[3.2rem] items-center gap-[0.55rem] px-[0.65rem]">
          <div className="min-w-[5.4rem]">
            <div className="truncate text-[0.58rem] font-bold uppercase leading-none tracking-[0.14em] text-bone/55">
              {WEAPON_MAP[hud.weapon].name}
            </div>
            {reloading ? (
              <div className="mt-[0.32rem]">
                <Bar value={sel.reload} color="#ffc94a" glow />
                <div className="mt-[0.2rem] text-[0.58rem] font-bold uppercase leading-none tracking-[0.16em] text-gold">Reloading</div>
              </div>
            ) : (
              <div className={`mt-[0.18rem] font-display text-[1.35rem] leading-none tabular-nums ${lowAmmo ? 'text-blood' : ''}`}>
                {sel?.mag ?? 0}
                <span className="text-[0.78rem] text-bone/45"> / {sel?.magMax ?? 0}</span>
              </div>
            )}
          </div>
          <button
            className="hud-btn h-[2.25rem] gap-[0.25rem] px-[0.55rem] text-[0.72rem] font-bold"
            onClick={onReload}
            disabled={!!reloading || !sel || sel.mag >= sel.magMax}
            title="Reload (R)"
            aria-label="Reload active weapon"
          >
            <RotateCw className="h-[0.95rem] w-[0.95rem]" />
            <span>R</span>
          </button>
        </div>
      </div>

      {/* consumables */}
      <div className={`pointer-events-auto flex gap-[0.42rem] ${portrait ? '' : 'justify-self-end'}`} role="toolbar" aria-label="Supplies">
        {ITEMS.map((it) => {
          const Icon = ITEM_ICONS[it.id];
          const n = profile.items[it.id];
          return (
            <button
              key={it.id}
              className={`hud-btn h-[3.2rem] w-[3.2rem] flex-col gap-[0.06rem] ${n > 0 ? 'border-gold/35 text-gold hover:border-gold/75' : ''}`}
              onClick={() => onItem(it.id)}
              disabled={n <= 0}
              aria-label={`${it.name}, ${n} left`}
              title={`${it.name} (${it.key})`}
            >
              <span className="absolute left-[0.32rem] top-[0.18rem] text-[0.6rem] font-bold leading-none text-bone/50">{it.key}</span>
              <Icon className="mt-[0.26rem] h-[1.45rem] w-[1.45rem]" />
              <span className={`text-[0.7rem] font-bold leading-none tabular-nums ${n > 0 ? 'text-gold' : 'text-bone/45'}`}>{n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
