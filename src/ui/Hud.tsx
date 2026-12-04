import { Bomb, Castle, Coins, Hammer, Pause, Plane, RotateCw, Shield, ShoppingCart, Skull, Snowflake, Volume2, VolumeX } from 'lucide-react';
import { BASTION_TIERS, ITEMS, MAX_LOADOUT, WEAPON_MAP, type ItemId, type Profile, type WeaponId } from '../game/data';
import type { Hud } from '../game/engine';
import { WeaponIcon } from './icons';

const ITEM_ICONS: Record<ItemId, typeof Bomb> = { grenade: Bomb, airstrike: Plane, cryo: Snowflake, kit: Hammer };

/** Thin chrome bar used across the HUD. */
function Bar({ value, color, glow }: { value: number; color: string; glow?: boolean }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="relative h-[0.55rem] w-full overflow-hidden rounded-[0.3rem] bg-black/60 ring-1 ring-white/12 ring-inset">
      <div
        className={`h-full rounded-[0.3rem] transition-[width] duration-150 ${glow ? 'shadow-[0_0_0.5rem_currentColor]' : ''}`}
        style={{ width: `${pct}%`, background: color, color }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[35%] bg-white/15" />
    </div>
  );
}

function Pill({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`chip flex items-center gap-[0.45rem] px-[0.6rem] py-[0.35rem] ${className}`}>{children}</div>;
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
  const label = mode === 'campaign' ? 'LEVEL' : 'WAVE';

  return (
    <div className={`flex items-start gap-[0.5rem] p-[0.55rem] ${portrait ? 'flex-wrap' : ''}`}>
      {/* wall integrity */}
      <div className="chip pointer-events-auto flex min-w-[11rem] flex-col gap-[0.35rem] px-[0.7rem] py-[0.45rem]">
        <div className="flex items-center gap-[0.45rem]">
          <span className="flex h-[1.9rem] w-[1.9rem] items-center justify-center rounded-md bg-white/8">
            <Castle className="h-[1.15rem] w-[1.15rem] text-bone/85" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="text-[0.62rem] font-bold uppercase leading-none tracking-[0.18em] text-bone/50">Wall integrity</div>
            <div className="mt-[0.15rem] text-[0.95rem] font-bold leading-none tabular-nums" style={{ color: hpColor }}>
              {hud.hp}
              <span className="text-bone/45"> / {hud.maxHp}</span>
            </div>
          </div>
        </div>
        <Bar value={pct} color={hpColor} glow />
        <div className="flex items-center gap-[0.3rem] text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-bone/45">
          <Shield className="h-[0.8rem] w-[0.8rem]" aria-hidden="true" />
          {BASTION_TIERS[hud.tier] ?? 'Bastion'}
        </div>
      </div>

      {/* level / wave progress */}
      <div className={`chip pointer-events-auto flex min-w-[10rem] flex-col items-center gap-[0.3rem] px-[0.9rem] py-[0.45rem] ${portrait ? 'order-last basis-full' : 'flex-1'}`}>
        <div className="flex items-center gap-[0.5rem]">
          <span className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-bone/50">{label}</span>
          <span className="font-display text-[1.35rem] leading-none tracking-wide">{hud.level}</span>
        </div>
        <div className="relative h-[0.55rem] w-full max-w-[14rem] overflow-hidden rounded-[0.3rem] bg-black/60 ring-1 ring-white/12 ring-inset">
          <div className="h-full rounded-[0.3rem] bg-toxic transition-[width] duration-200" style={{ width: `${hud.progress * 100}%` }} />
        </div>
        <div className="text-[0.66rem] leading-none tabular-nums text-bone/55">
          {hud.state === 'intermission' ? <span className="font-bold text-toxic">Wave cleared</span> : `${hud.remaining} zombies left`}
          {hud.kills > 0 && <span className="text-bone/35"> · {hud.kills} kills</span>}
        </div>
      </div>

      {/* boss bar */}
      {hud.boss && (
        <div className="chip pointer-events-auto absolute left-1/2 top-[4.6rem] w-[min(30rem,80vw)] -translate-x-1/2 border-blood/40 px-[0.7rem] py-[0.4rem]">
          <div className="flex items-center justify-center gap-[0.4rem] text-[0.75rem] font-bold uppercase tracking-[0.22em] text-blood">
            <Skull className="h-[1rem] w-[1rem]" aria-hidden="true" />
            {hud.boss.name}
          </div>
          <div className="mt-[0.3rem]">
            <Bar value={hud.boss.pct} color="#e5484d" glow />
          </div>
        </div>
      )}

      {/* coins + system buttons */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-[0.4rem]">
        <Pill className="h-[2.5rem] bg-black/70 ring-1 ring-gold/25">
          <Coins className="h-[1.2rem] w-[1.2rem] text-gold" aria-hidden="true" />
          <span className="text-[1.05rem] font-bold tabular-nums text-gold">{hud.coins.toLocaleString()}</span>
        </Pill>
        <button
          className="hud-btn h-[2.5rem] gap-[0.4rem] border-gold/45 px-[0.7rem] text-[0.78rem] font-bold uppercase tracking-wider text-gold"
          onClick={onShop}
          title="Armory (B)"
        >
          <ShoppingCart className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
          <span className="hidden sm:inline">Armory</span>
        </button>
        <button className="hud-btn h-[2.5rem] w-[2.5rem]" onClick={onMute} aria-label={muted ? 'Unmute sound' : 'Mute sound'}>
          {muted ? <VolumeX className="h-[1.15rem] w-[1.15rem]" /> : <Volume2 className="h-[1.15rem] w-[1.15rem]" />}
        </button>
        <button className="hud-btn h-[2.5rem] w-[2.5rem]" onClick={onPause} aria-label="Pause" title="Pause (P)">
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
  return (
    <div className={`flex flex-wrap items-end gap-[0.5rem] p-[0.55rem] ${portrait ? 'justify-center' : 'justify-between'}`}>
      {/* active weapon + reload */}
      <div className="chip pointer-events-auto flex items-center gap-[0.65rem] px-[0.7rem] py-[0.5rem]">
        <WeaponIcon id={hud.weapon} className="h-[2.1rem] w-[5rem]" />
        <div className="min-w-[6.5rem]">
          <div className="truncate text-[0.68rem] font-bold uppercase leading-none tracking-[0.16em] text-bone/55">{WEAPON_MAP[hud.weapon].name}</div>
          {reloading ? (
            <div className="mt-[0.4rem]">
              <Bar value={sel.reload} color="#ffc94a" />
              <div className="mt-[0.25rem] text-[0.68rem] font-bold uppercase leading-none tracking-[0.18em] text-gold">Reloading</div>
            </div>
          ) : (
            <div className={`mt-[0.25rem] font-display text-[1.7rem] leading-none tabular-nums ${sel && sel.mag <= sel.magMax * 0.25 ? 'text-blood' : ''}`}>
              {sel?.mag ?? 0}
              <span className="text-[0.85rem] text-bone/45"> / {sel?.magMax ?? 0}</span>
            </div>
          )}
        </div>
        <button
          className="hud-btn h-[2.5rem] gap-[0.3rem] px-[0.6rem] text-[0.75rem] font-bold"
          onClick={onReload}
          disabled={!!reloading || !sel || sel.mag >= sel.magMax}
          title="Reload (R)"
          aria-label="Reload active weapon"
        >
          <RotateCw className="h-[1.05rem] w-[1.05rem]" />R
        </button>
      </div>

      {/* loadout dock */}
      <div className="pointer-events-auto flex items-center gap-[0.4rem]" role="toolbar" aria-label="Loadout">
        {Array.from({ length: MAX_LOADOUT }, (_, i) => {
          const s = hud.slots[i];
          if (!s)
            return (
              <div
                key={i}
                className={`flex h-[3.1rem] items-center justify-center rounded-[0.6rem] border-2 border-dashed border-white/12 bg-black/40 ${portrait ? 'w-[4.4rem]' : 'w-[5rem]'}`}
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
              className={`hud-btn relative h-[3.1rem] ${portrait ? 'w-[4.4rem]' : 'w-[5rem]'} flex-col gap-[0.1rem] ${active ? 'border-toxic bg-toxic/12' : ''}`}
              onClick={() => onWeapon(s.id)}
              aria-pressed={active}
              aria-label={WEAPON_MAP[s.id].name}
              title={`${WEAPON_MAP[s.id].name} (${i + 1})`}
            >
              <span className="absolute left-[0.3rem] top-[0.15rem] text-[0.6rem] font-bold leading-none text-bone/55">{i + 1}</span>
              <WeaponIcon id={s.id} className={`mt-[0.3rem] w-[3.4rem] ${active ? '' : 'opacity-65'}`} />
              <span className={`text-[0.68rem] font-bold leading-none tabular-nums ${s.reload >= 0 ? 'text-gold' : low ? 'text-blood' : 'text-bone/75'}`}>
                {s.reload >= 0 ? '···' : s.mag}
              </span>
              {active && <span className="absolute inset-x-[0.35rem] bottom-[0.2rem] h-[0.13rem] rounded-full bg-toxic" />}
            </button>
          );
        })}
      </div>

      {/* consumables */}
      <div className="pointer-events-auto flex gap-[0.4rem]" role="toolbar" aria-label="Supplies">
        {ITEMS.map((it) => {
          const Icon = ITEM_ICONS[it.id];
          const n = profile.items[it.id];
          return (
            <button
              key={it.id}
              className={`hud-btn h-[3.1rem] w-[3.1rem] flex-col gap-[0.05rem] ${n > 0 ? 'text-gold' : ''}`}
              onClick={() => onItem(it.id)}
              disabled={n <= 0}
              aria-label={`${it.name}, ${n} left`}
              title={`${it.name} (${it.key})`}
            >
              <span className="absolute left-[0.3rem] top-[0.15rem] text-[0.6rem] font-bold leading-none text-bone/55">{it.key}</span>
              <Icon className="mt-[0.25rem] h-[1.5rem] w-[1.5rem]" />
              <span className={`text-[0.7rem] font-bold leading-none ${n > 0 ? 'text-gold' : 'text-bone/45'}`}>{n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
