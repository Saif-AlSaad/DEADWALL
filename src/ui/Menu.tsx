import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft, ChevronRight, CircleHelp, Coins, Crosshair, Infinity as InfinityIcon, Lock, Maximize, Play, Settings, Shield, ShoppingCart, Skull, Star,
  Volume2, VolumeX,
} from 'lucide-react';
import { BASTION_TIERS, CAMPAIGN_LEVELS, ZOMBIE_LIST, ZOMBIES, bastionTier, clamp, newProfile, type ZombieId } from '../game/data';
import { Game } from '../game/engine';
import { MOBILE_BATTLE_ZOOM, Renderer } from '../game/render';
import { bossFor, isBossLevel, newTypeAt, typesAt } from '../game/waves';
import type { SaveData } from '../game/save';
import { sound } from '../game/audio';
import { ensureNativeFullscreen, enterLandscapeFullscreen, exitAndroidApp, isNativeAndroid, shouldAutoEnterLandscape, toggleFullscreen, triggerHaptic, useAndroidBack, useAppLifecycle } from '../game/platform';
import type { UpdateState } from '../game/updater';
import { ZombiePortrait } from './icons';
import { SettingsModal } from './Settings';
import { Shop } from './Shop';
import { useViewport, type Viewport } from './useViewport';

/** A live, self-playing battle behind the menus. */
function AttractBackground({ vp }: { vp: Viewport }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const ch = Math.max(vp.vh, (vp.vw * 9) / 16);
  const cw = (ch * 16) / 9;

  useEffect(() => {
    const prof = newProfile(0);
    prof.weapons.smg = 1;
    prof.loadout = ['pistol', 'smg'];
    prof.equipped = 'smg';
    prof.defenses.gun = 2;
    prof.defenses.tesla = 2;
    prof.defenses.wire = 2;
    prof.base.wall = 3;
    const game = new Game(prof, 'attract', 1);
    const renderer = new Renderer(ref.current!);
    rendererRef.current = renderer;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      game.update(dt);
      renderer.draw(game, { cursor: false, attract: true });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const attractZoom = vp.touch || vp.compact ? MOBILE_BATTLE_ZOOM : 1;

  useEffect(() => {
    rendererRef.current?.resize(Math.min(cw, 1600), Math.min(ch, 900), attractZoom);
  }, [cw, ch, attractZoom]);

  return <canvas ref={ref} className="absolute left-0 top-1/2 -translate-y-1/2" style={{ width: cw, height: ch }} aria-hidden="true" />;
}

function MenuRow({
  icon,
  title,
  meta,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  meta?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-[0.75rem] px-0 py-[0.68rem] text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:py-[0.8rem]"
    >
      <span className="shrink-0 text-bone/65 transition-colors group-hover:text-bone">{icon}</span>
      <span className="text-[0.98rem] font-semibold text-bone transition-colors group-hover:text-toxic">{title}</span>
      {meta && <span className="ml-auto truncate text-[0.8rem] text-bone/45">{meta}</span>}
      <ChevronRight
        className={`${meta ? '' : 'ml-auto'} h-[1rem] w-[1rem] shrink-0 text-bone/40 transition-transform duration-150 group-hover:translate-x-[0.18rem] group-hover:text-bone/80`}
      />
    </button>
  );
}

const CONTROLS: [string, string[]][] = [
  ['Aim', ['Mouse', 'Touch field']],
  ['Fire', ['Hold Left Click', 'Hold Finger']],
  ['Reload all', ['R', 'Right Click', 'Tap Gun']],
  ['Switch weapon', ['1 – 3', 'Scroll', 'Tap Slot']],
  ['Grenade · Airstrike', ['Q', 'E']],
  ['Cryo bomb · Repair kit', ['F', 'H']],
  ['Armory', ['B']],
  ['Pause / Back', ['P', 'Esc', 'Back']],
];
const TIPS = [
  'Aim for the head: headshots deal up to 2.5× damage.',
  'Every kill pays coins. Spend them in the Armory on guns, turrets, traps and wall upgrades.',
  'Pop Bloaters while they are inside the pack. Their blast hurts other zombies.',
  'Riot Zombies and Juggernauts shrug off bullets. Use explosives, plasma, tesla or laser.',
  'You carry 3 guns into battle. Swap your loadout in the Armory to counter each wave.',
  'Lose a level? You keep the coins. Upgrade and go again.',
  'Finish with more wall health for more stars.',
];

interface MenuProps {
  save: SaveData;
  updater: UpdateState;
  entered: boolean;
  onEnter: () => void;
  view: 'main' | 'levels';
  setView: (v: 'main' | 'levels') => void;
  onCampaign: (level: number) => void;
  onEndless: () => void;
  onPersist: () => void;
  onMute: () => void;
  onReset: () => void;
}

const EMBERS = [
  { left: '12%', bottom: '8%', size: '0.28rem', dur: '4.4s', delay: '0s' },
  { left: '22%', bottom: '4%', size: '0.22rem', dur: '3.6s', delay: '0.8s' },
  { left: '34%', bottom: '10%', size: '0.32rem', dur: '5.1s', delay: '1.4s' },
  { left: '48%', bottom: '5%', size: '0.2rem', dur: '3.9s', delay: '0.4s' },
  { left: '64%', bottom: '9%', size: '0.26rem', dur: '4.7s', delay: '1.9s' },
  { left: '78%', bottom: '6%', size: '0.22rem', dur: '4.1s', delay: '1.1s' },
];

export function MenuScreen({ save, updater, entered, onEnter, view, setView, onCampaign, onEndless, onPersist, onMute, onReset }: MenuProps) {
  const vp = useViewport();
  const [gateExiting, setGateExiting] = useState(false);
  const gateTimerRef = useRef<number | null>(null);
  const [armory, setArmory] = useState(false);
  const [help, setHelp] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'controls' | 'system' | undefined>(undefined);
  const [helpTab, setHelpTab] = useState<'manual' | 'bestiary'>('manual');
  const current = Math.min(save.unlocked, CAMPAIGN_LEVELS);
  const totalStars = save.stars.reduce((a, b) => a + (b ?? 0), 0);
  const [sel, setSel] = useState(current);
  const [inspectId, setInspectId] = useState<ZombieId | null>(null);
  const [tierSel, setTierSel] = useState(bastionTier(current));
  const tiers = BASTION_TIERS.map((name, i) => ({ name, from: i * 10 + 1, to: i * 10 + 10 }));
  // the era shown in the panel always follows the selected level
  const tier = tiers[bastionTier(sel)];
  const stars = save.stars[sel - 1] ?? 0;
  const click = (fn: () => void) => () => {
    sound.unlock();
    sound.play('click');
    triggerHaptic('light');
    fn();
  };
  const openSettings = (tab?: 'controls' | 'system') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const boss = isBossLevel(sel) ? ZOMBIES[bossFor(sel)] : null;
  const fresh = newTypeAt(sel);
  const roster = typesAt(sel);
  const featured = boss ?? fresh ?? roster[roster.length - 1];
  const shown = inspectId ? ZOMBIES[inspectId] : featured;
  const shownIsBoss = !!shown.boss;
  const reward = (60 + 30 * sel) * (boss ? 2 : 1);

  useAndroidBack(() => {
    if (armory) setArmory(false);
    else if (settingsOpen) setSettingsOpen(false);
    else if (help) setHelp(false);
    else if (view === 'levels') setView('main');
    else exitAndroidApp();
  });

  useAppLifecycle(
    () => sound.suspend(),
    () => {
      ensureNativeFullscreen();
      sound.resume();
    }
  );

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) sound.suspend();
      else sound.resume();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const handleEnter = () => {
    if (entered || gateExiting) return;
    sound.unlock();
    sound.play('enter');
    triggerHaptic('medium');
    if (isNativeAndroid()) {
      ensureNativeFullscreen();
    } else if (shouldAutoEnterLandscape()) {
      void enterLandscapeFullscreen();
    }
    setGateExiting(true);
    gateTimerRef.current = window.setTimeout(() => {
      onEnter();
    }, 320);
  };

  useEffect(() => {
    sound.startMenuMusic();
    return () => sound.stopMenuMusic();
  }, []);

  useEffect(() => {
    return () => {
      if (gateTimerRef.current !== null) window.clearTimeout(gateTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (entered || gateExiting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleEnter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const showGate = !entered;

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink">
      <AttractBackground vp={vp} />
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          showGate && !gateExiting
            ? 'bg-[radial-gradient(circle_at_35%_52%,rgba(5,6,11,0.14)_0%,rgba(5,6,11,0.62)_62%,rgba(5,6,11,0.9)_100%)]'
            : vp.portrait
              ? 'bg-gradient-to-b from-black/35 via-black/70 to-black/95'
              : 'bg-[linear-gradient(90deg,rgba(5,6,11,0.08)_0%,rgba(5,6,11,0.42)_44%,rgba(8,10,12,0.92)_62%,rgba(8,10,12,0.97)_100%)]'
        }`}
      />

      {showGate && (
        <div
          className={`safe-area fixed inset-0 z-30 flex select-none flex-col items-center justify-center overflow-hidden p-[1.2rem] text-center transition-all duration-300 ${
            gateExiting ? 'pointer-events-none scale-[1.04] opacity-0' : 'cursor-pointer opacity-100'
          }`}
          onClick={handleEnter}
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {EMBERS.map((e, i) => (
              <span
                key={i}
                className="ember-float absolute rounded-full bg-gold shadow-[0_0_0.65rem_#ff8a2b]"
                style={
                  {
                    left: e.left,
                    bottom: e.bottom,
                    width: e.size,
                    height: e.size,
                    '--ember-dur': e.dur,
                    '--ember-delay': e.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          <div className="gate-in relative flex max-w-[34rem] flex-col items-center">
            <div className="inline-flex items-center gap-[0.45rem] rounded-full border border-gold/35 bg-black/55 px-[0.8rem] py-[0.26rem] text-[0.68rem] font-bold uppercase tracking-[0.28em] text-gold shadow-[0_0.3rem_1rem_rgba(0,0,0,0.45)] backdrop-blur-md">
              <Crosshair className="h-[0.8rem] w-[0.8rem]" />
              Zombie siege defense
            </div>

            <h1
              className={`mt-[0.7rem] font-display leading-[0.84] tracking-wider drop-shadow-[0_0.35rem_0_rgba(0,0,0,0.88)] ${
                vp.compact ? 'text-[3.8rem]' : 'text-[4.8rem] sm:text-[6rem]'
              }`}
            >
              DEAD <span className="text-toxic drop-shadow-[0_0_1.6rem_rgba(166,227,75,0.34)]">WALL</span>
            </h1>

            <p className="mt-[0.55rem] rounded-full border border-white/10 bg-black/45 px-[0.9rem] py-[0.3rem] text-[0.78rem] font-semibold tracking-wide text-bone/85 backdrop-blur-sm sm:text-[0.86rem]">
              {save.kills > 0
                ? `Frontier Level ${current}/${CAMPAIGN_LEVELS} · ${totalStars}★ · ${save.kills.toLocaleString()} Zombies Slain`
                : 'Hold the barricade. Upgrade your arsenal. Survive the night.'}
            </p>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleEnter();
              }}
              className="btn btn-primary gate-beacon mt-[1.3rem] px-[1.9rem] py-[0.88rem] text-[1.02rem] tracking-[0.14em] sm:px-[2.2rem] sm:py-[0.95rem] sm:text-[1.1rem]"
              autoFocus
            >
              <Play className="h-[1.15rem] w-[1.15rem] fill-current" />
              {vp.touch ? 'Tap to Enter' : 'Click to Enter'}
            </button>
          </div>
        </div>
      )}

      {showGate && !gateExiting && (
        <button
          type="button"
          aria-label={save.muted ? 'Unmute sound' : 'Mute sound'}
          onClick={() => {
            sound.unlock();
            onMute();
          }}
          className="btn btn-ghost fixed right-[1rem] top-[1rem] z-40 px-[0.65rem] py-[0.45rem] text-[0.75rem]"
        >
          {save.muted ? <VolumeX className="h-[0.95rem] w-[0.95rem]" /> : <Volume2 className="h-[0.95rem] w-[0.95rem]" />}
          <span className="hidden sm:inline">{save.muted ? 'Sound off' : 'Sound on'}</span>
        </button>
      )}

      {(!showGate || gateExiting) && view === 'main' && (
        <div className="safe-area fixed inset-0 z-10">
          <div
            className={`thin-scroll flex h-full w-full overflow-y-auto ${
              vp.portrait
                ? 'items-center justify-center p-[1.25rem]'
                : vp.compact
                  ? 'items-center justify-end py-[0.55rem] pl-[1rem] pr-[clamp(1.25rem,4.5vw,3rem)]'
                  : 'items-center justify-end py-[1.5rem] pl-[1.5rem] pr-[clamp(2rem,6vw,5.5rem)]'
            }`}
          >
            <main className={`pop-in my-auto flex w-full flex-col ${vp.compact ? 'max-w-[23rem]' : 'max-w-[23.5rem]'}`}>
              <header>
                <h1
                  className={`whitespace-nowrap font-display leading-[0.9] tracking-[0.01em] text-bone drop-shadow-[0_0.25rem_0_rgba(0,0,0,0.8)] ${
                    vp.compact ? 'text-[3.05rem]' : 'text-[3.35rem]'
                  }`}
                >
                  DEAD<span className="text-toxic">WALL</span>
                </h1>
                <p className={`mt-[0.36rem] leading-snug text-bone/55 ${vp.compact ? 'text-[0.84rem]' : 'text-[0.88rem]'}`}>
                  Hold the wall. Arm up before the next horde.
                </p>

                <div className={`flex flex-wrap items-baseline gap-x-[1.15rem] gap-y-[0.2rem] text-bone/45 ${vp.compact ? 'mt-[0.65rem] text-[0.82rem]' : 'mt-[1rem] text-[0.84rem]'}`}>
                  <span>
                    <b className="font-bold tabular-nums text-bone">Level {current}</b> / {CAMPAIGN_LEVELS}
                  </span>
                  <span>
                    <b className="font-bold tabular-nums text-bone">{totalStars}</b> stars
                  </span>
                  <span>
                    <b className="font-bold tabular-nums text-bone">{save.profile.coins.toLocaleString()}</b> coins
                  </span>
                </div>
              </header>

              <button
                type="button"
                onClick={click(() => setView('levels'))}
                className={`group flex w-full items-center justify-between rounded-xl bg-toxic px-[1.2rem] text-left font-bold text-[#122007] transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.99] ${
                  vp.compact ? 'mt-[0.78rem] py-[0.76rem] text-[0.98rem]' : 'mt-[1.1rem] py-[0.92rem] text-[1rem]'
                }`}
              >
                <span>{current === 1 && totalStars === 0 ? 'Start campaign' : 'Continue campaign'}</span>
                <ChevronRight className="h-[1.08rem] w-[1.08rem] opacity-75 transition-transform duration-150 group-hover:translate-x-[0.2rem]" />
              </button>

              <nav className={`divide-y divide-white/10 border-b border-white/10 ${vp.compact ? 'mt-[0.25rem]' : 'mt-[0.45rem]'}`} aria-label="Main menu">
                <MenuRow
                  icon={<InfinityIcon className="h-[1.08rem] w-[1.08rem]" />}
                  title="Endless"
                  meta={save.endlessBest > 0 ? `Best: ${save.endlessBest} waves` : 'Survival'}
                  onClick={click(() => {
                    if (shouldAutoEnterLandscape()) void enterLandscapeFullscreen();
                    onEndless();
                  })}
                />
                <MenuRow
                  icon={<ShoppingCart className="h-[1.08rem] w-[1.08rem]" />}
                  title="Armory"
                  meta={`${save.profile.coins.toLocaleString()} coins`}
                  onClick={click(() => setArmory(true))}
                />
                <MenuRow
                  icon={<CircleHelp className="h-[1.08rem] w-[1.08rem]" />}
                  title="How to play"
                  onClick={click(() => {
                    setHelpTab('manual');
                    setHelp(true);
                  })}
                />
              </nav>

              <footer className={`flex items-center justify-between gap-[0.8rem] ${vp.compact ? 'mt-[0.65rem]' : 'mt-[1rem]'}`}>
                <div className="flex items-center gap-[0.75rem]">
                  <button
                    type="button"
                    onClick={onMute}
                    aria-label={save.muted ? 'Unmute sound' : 'Mute sound'}
                    title={save.muted ? 'Sound off' : 'Sound on'}
                    className="p-[0.25rem] text-bone/65 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    {save.muted ? <VolumeX className="h-[1.15rem] w-[1.15rem]" /> : <Volume2 className="h-[1.15rem] w-[1.15rem]" />}
                  </button>
                  <button
                    type="button"
                    onClick={click(() => openSettings())}
                    aria-label="Settings"
                    title="Settings"
                    className="relative p-[0.25rem] text-bone/65 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <Settings className="h-[1.15rem] w-[1.15rem]" />
                    {updater.status === 'available' && (
                      <span className="absolute right-[0.05rem] top-[0.05rem] h-[0.4rem] w-[0.4rem] rounded-full bg-gold shadow-[0_0_0.35rem_#ffc94a]" aria-hidden="true" />
                    )}
                  </button>
                  {!isNativeAndroid() && (
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      aria-label="Fullscreen"
                      title="Fullscreen"
                      className="p-[0.25rem] text-bone/65 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                    >
                      <Maximize className="h-[1.15rem] w-[1.15rem]" />
                    </button>
                  )}
                </div>

                {updater.status === 'available' && updater.remote && (
                  <button
                    type="button"
                    onClick={click(() => openSettings('system'))}
                    className="text-[0.82rem] font-medium text-bone/65 underline underline-offset-4 transition-colors hover:text-gold"
                  >
                    Update available
                  </button>
                )}
              </footer>
            </main>
          </div>
        </div>
      )}

      {(!showGate || gateExiting) && view === 'levels' && (
        <div className="safe-area fixed inset-0 z-10 flex items-center justify-center">
          <div className="flex h-full w-full items-center justify-center p-[0.7rem] sm:p-[1.2rem]">
          <div className="panel pop-in flex max-h-full w-full max-w-[74rem] flex-col">
            <header className="flex flex-wrap items-center gap-[0.7rem] border-b border-white/10 bg-black/20 px-[1.1rem] py-[0.75rem]">
              <button className="btn btn-ghost px-[0.75rem] py-[0.48rem] text-[0.82rem]" onClick={click(() => setView('main'))}>
                <ArrowLeft className="h-[1rem] w-[1rem]" />
                Menu
              </button>
              <div className="flex items-baseline gap-[0.6rem]">
                <h2 className="font-display text-[1.65rem] leading-none tracking-wide">CAMPAIGN</h2>
                <span className="hidden text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-bone/45 sm:inline">
                  {CAMPAIGN_LEVELS} sectors · 5 eras
                </span>
              </div>
              <div className="ml-auto flex items-center gap-[0.55rem]">
                <span className="flex items-center gap-[0.35rem] rounded-full border border-gold/25 bg-black/45 px-[0.7rem] py-[0.32rem] text-[0.92rem] font-bold text-gold tabular-nums">
                  <Star className="h-[0.95rem] w-[0.95rem] fill-gold" />
                  {totalStars} / {CAMPAIGN_LEVELS * 3}
                </span>
                <button className="btn btn-gold px-[0.85rem] py-[0.48rem] text-[0.82rem]" onClick={click(() => setArmory(true))}>
                  <Coins className="h-[1rem] w-[1rem]" />
                  {save.profile.coins.toLocaleString()} · Armory
                </button>
              </div>
            </header>

            <div className={`thin-scroll flex gap-[1rem] overflow-y-auto p-[1rem] ${vp.portrait ? 'flex-col' : 'flex-row'}`}>
              <div className="flex min-w-0 flex-1 flex-col gap-[0.8rem]">
                <div className="grid grid-cols-5 gap-[0.35rem]" role="tablist" aria-label="Bastion eras">
                  {tiers.map((t, i) => {
                    const selected = tierSel === i;
                    const eraLocked = t.from > save.unlocked;
                    const eraColors = ['#d99b52', '#9da8b8', '#78a2d4', '#64d2b4', '#ffc94a'];
                    const accent = eraColors[i] ?? '#a6e34b';
                    let eraStars = 0;
                    for (let lv = t.from; lv <= t.to; lv++) eraStars += save.stars[lv - 1] ?? 0;
                    return (
                      <button
                        key={t.name}
                        role="tab"
                        aria-selected={selected}
                        onClick={() => {
                          setTierSel(i);
                          setSel(clamp(current, t.from, t.to));
                          setInspectId(null);
                          sound.play('click');
                        }}
                        style={selected ? { borderColor: accent, boxShadow: `0 0 1rem ${accent}24` } : undefined}
                        className={`relative flex flex-col items-start overflow-hidden rounded-lg border px-[0.65rem] pb-[0.5rem] pt-[0.42rem] text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                          selected
                            ? 'bg-white/[0.09] text-bone'
                            : eraLocked
                              ? 'border-white/8 bg-black/25 text-bone/35 hover:border-white/20 hover:text-bone/60'
                              : 'border-white/10 bg-black/35 text-bone/70 hover:border-white/30 hover:text-bone'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between text-[0.62rem] font-bold uppercase tracking-wider opacity-80">
                          <span style={selected ? { color: accent } : undefined}>Era {i + 1}</span>
                          <span className="tabular-nums text-gold">{eraStars}/30★</span>
                        </div>
                        <span className="mt-[0.14rem] hidden w-full truncate text-[0.76rem] font-bold uppercase tracking-wide sm:block">{t.name}</span>
                        <span className="mt-[0.28rem] block h-[0.18rem] w-full overflow-hidden rounded-full bg-white/10">
                          <span className="block h-full rounded-full transition-[width] duration-200" style={{ width: `${(eraStars / 30) * 100}%`, background: accent }} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div key={tierSel} className="tab-fade grid grid-cols-5 content-start gap-[0.55rem]">
                  {Array.from({ length: 10 }, (_, i) => {
                    const n = tier.from + i;
                    const isBoss = isBossLevel(n);
                    const lvStars = save.stars[n - 1] ?? 0;
                    const lvLocked = n > save.unlocked;
                    const active = sel === n;
                    const isFrontier = n === current && !lvLocked;
                    const bossShort = isBoss ? (ZOMBIES[bossFor(n)].name.split(' ').pop() ?? 'Boss') : '';
                    return (
                      <button
                        key={n}
                        disabled={lvLocked}
                        onClick={() => { setSel(n); setInspectId(null); sound.play('click'); }}
                        onDoubleClick={() => !lvLocked && onCampaign(n)}
                        aria-pressed={active}
                        aria-label={`Level ${n}${isBoss ? `, boss ${bossShort}` : ''}${lvLocked ? ', locked' : `, ${lvStars} stars`}`}
                        className={`group relative flex h-[5.1rem] flex-col items-center justify-center rounded-xl border-2 transition-all duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                          lvLocked
                            ? 'cursor-not-allowed border-white/5 bg-black/30 text-bone/25'
                            : active
                              ? isBoss
                                ? 'border-blood bg-gradient-to-b from-blood/30 to-blood/15 text-bone shadow-[0_0_1.2rem_rgba(229,72,77,0.28)]'
                                : 'border-toxic bg-gradient-to-b from-toxic/22 to-toxic/8 text-bone shadow-[0_0_1.2rem_rgba(166,227,75,0.22)]'
                              : isBoss
                                ? 'border-blood/35 bg-blood/10 text-bone hover:border-blood/80 hover:bg-blood/18'
                                : 'border-white/10 bg-white/[0.04] text-bone hover:border-white/40 hover:bg-white/[0.08]'
                        }`}
                      >
                        {isBoss && !lvLocked && (
                          <span className="absolute right-[0.3rem] top-[0.26rem] max-w-[4.2rem] truncate rounded bg-blood/25 px-[0.26rem] py-[0.06rem] text-[0.5rem] font-bold uppercase tracking-wider text-blood">
                            {bossShort}
                          </span>
                        )}
                        {isFrontier && !active && (
                          <span className="absolute left-[0.4rem] top-[0.35rem] h-[0.4rem] w-[0.4rem] rounded-full bg-toxic shadow-[0_0_0.45rem_#a6e34b]" />
                        )}
                        {lvLocked ? (
                          <div className="flex flex-col items-center gap-[0.25rem]">
                            <Lock className="h-[1.15rem] w-[1.15rem]" />
                            <span className="text-[0.65rem] font-bold tabular-nums opacity-60">{n}</span>
                          </div>
                        ) : (
                          <>
                            <span className="flex items-center gap-[0.25rem] font-display text-[1.6rem] leading-none transition-transform group-hover:scale-105">
                              {isBoss && <Skull className="h-[1.05rem] w-[1.05rem] text-blood" />}
                              {n}
                            </span>
                            <span className="mt-[0.4rem] flex gap-[0.12rem]">
                              {[1, 2, 3].map((sp) => (
                                <Star key={sp} className={`h-[0.82rem] w-[0.82rem] ${sp <= lvStars ? 'fill-gold text-gold drop-shadow-[0_0_0.25rem_rgba(255,201,74,0.45)]' : 'text-white/15'}`} />
                              ))}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <aside className={`flex shrink-0 flex-col rounded-xl border border-white/12 bg-black/45 p-[1.05rem] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] ${vp.portrait ? 'w-full' : 'w-[24rem]'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-bone/45">Mission briefing</div>
                    <h3 className="mt-[0.15rem] font-display text-[1.8rem] leading-none tracking-wide">LEVEL {sel}</h3>
                  </div>
                  {boss ? (
                    <span className="inline-flex items-center gap-[0.3rem] rounded-md bg-blood px-[0.55rem] py-[0.25rem] text-[0.72rem] font-bold uppercase tracking-widest text-white shadow-[0_0_0.9rem_rgba(229,72,77,0.4)]">
                      <Skull className="h-[0.85rem] w-[0.85rem]" />
                      Boss
                    </span>
                  ) : (
                    <span className="rounded-md border border-toxic/30 bg-toxic/12 px-[0.55rem] py-[0.22rem] text-[0.7rem] font-bold uppercase tracking-wider text-toxic">
                      Era {tierSel + 1} · {tier.name}
                    </span>
                  )}
                </div>

                {boss && (
                  <div className="mt-[0.45rem] flex items-center gap-[0.45rem] text-[0.72rem] font-bold uppercase tracking-[0.16em] text-toxic">
                    <Shield className="h-[0.85rem] w-[0.85rem]" />
                    {tier.name}
                  </div>
                )}

                <div className="mt-[0.85rem] flex gap-[0.85rem] rounded-lg border border-white/8 bg-black/40 p-[0.65rem]">
                  <div className={`relative shrink-0 overflow-hidden rounded-lg p-[0.15rem] ${shownIsBoss ? 'bg-blood/15 ring-1 ring-blood/45' : 'bg-white/5 ring-1 ring-white/12'}`}>
                    <ZombiePortrait key={shown.id} type={shown.id} className="h-[7rem] w-[7rem] rounded-md" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`text-[0.68rem] font-bold uppercase tracking-[0.2em] ${shownIsBoss ? 'text-blood' : shown.id === fresh?.id ? 'text-toxic' : 'text-bone/50'}`}>
                      {shownIsBoss ? 'Boss fight' : shown.id === fresh?.id ? 'New threat' : inspectId ? 'Horde intel' : 'Latest threat'}
                    </div>
                    <div className="mt-[0.2rem] text-[1.18rem] font-bold leading-tight">{shown.name}</div>
                    <p className="mt-[0.3rem] text-[0.82rem] leading-snug text-bone/70">{shown.desc}</p>
                  </div>
                </div>

                <div className="mt-[0.9rem] flex items-center justify-between text-[0.68rem] font-bold uppercase tracking-[0.2em] text-bone/45">
                  <span>In the horde</span>
                  <span className="text-[0.62rem] font-medium normal-case tracking-normal text-bone/40">Click to inspect</span>
                </div>
                <div className="mt-[0.4rem] flex flex-wrap gap-[0.32rem]">
                  {boss && (
                    <button
                      type="button"
                      onClick={() => { setInspectId(boss.id); sound.play('click'); }}
                      className={`cursor-pointer rounded-md border px-[0.5rem] py-[0.22rem] text-[0.74rem] font-semibold transition-colors ${
                        shown.id === boss.id
                          ? 'border-blood bg-blood/25 text-white'
                          : 'border-blood/40 bg-blood/12 text-blood hover:border-blood'
                      }`}
                    >
                      {boss.name}
                    </button>
                  )}
                  {roster.map((z) => {
                    const active = shown.id === z.id;
                    return (
                      <button
                        type="button"
                        key={z.id}
                        onClick={() => { setInspectId(z.id); sound.play('click'); }}
                        className={`cursor-pointer rounded-md border px-[0.5rem] py-[0.22rem] text-[0.74rem] font-semibold transition-colors ${
                          active
                            ? 'border-toxic bg-toxic/20 text-toxic'
                            : z.id === fresh?.id
                              ? 'border-toxic/35 bg-toxic/12 text-toxic/85 hover:border-toxic'
                              : 'border-white/8 bg-white/[0.06] text-bone/80 hover:border-white/30 hover:text-bone'
                        }`}
                      >
                        {z.name}
                      </button>
                    );
                  })}
                </div>

                <dl className="mt-[0.9rem] grid grid-cols-3 gap-[0.45rem] text-[0.85rem]">
                  <div className="rounded-lg border border-white/8 bg-black/45 px-[0.6rem] py-[0.45rem]">
                    <dt className="text-[0.68rem] uppercase tracking-wider text-bone/45">Hordes</dt>
                    <dd className="mt-[0.15rem] text-[1rem] font-bold tabular-nums">{Math.min(3 + Math.floor(sel / 5), 7)}</dd>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-black/45 px-[0.6rem] py-[0.45rem]">
                    <dt className="text-[0.68rem] uppercase tracking-wider text-bone/45">Stars</dt>
                    <dd className="mt-[0.15rem] text-[1rem] font-bold tabular-nums text-gold">{stars} / 3</dd>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-black/45 px-[0.6rem] py-[0.45rem]">
                    <dt className="text-[0.68rem] uppercase tracking-wider text-bone/45">Bonus</dt>
                    <dd className="mt-[0.15rem] text-[1rem] font-bold tabular-nums text-gold">+{reward}</dd>
                  </div>
                </dl>

                <button
                  className="btn btn-primary mt-auto pt-[0.82rem] pb-[0.82rem] text-[1.1rem] tracking-wider"
                  style={{ marginTop: '1rem' }}
                  onClick={() => {
                    if (shouldAutoEnterLandscape()) void enterLandscapeFullscreen();
                    onCampaign(sel);
                  }}
                >
                  <Play className="h-[1.2rem] w-[1.2rem]" />
                  Defend
                </button>
              </aside>
            </div>
          </div>
        </div>
      </div>
      )}

      {help && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/80 p-[0.8rem] backdrop-blur-sm sm:p-[1rem]" role="dialog" aria-modal="true" aria-label="How to play">
          <div className={`panel pop-in my-auto flex max-h-full w-full flex-col ${helpTab === 'bestiary' ? 'max-w-[66rem]' : 'max-w-[48rem]'}`}>
            <div className="flex flex-wrap items-center justify-between gap-[0.7rem] border-b border-white/10 bg-black/20 px-[1.3rem] py-[0.9rem]">
              <div>
                <div className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-toxic">
                  {helpTab === 'manual' ? 'Field manual' : `Horde intel · ${ZOMBIE_LIST.length} archetypes`}
                </div>
                <h2 className="mt-[0.15rem] font-display text-[1.75rem] leading-none tracking-wide">
                  {helpTab === 'manual' ? 'HOW TO PLAY' : 'ZOMBIE BESTIARY'}
                </h2>
              </div>
              <div className="flex items-center gap-[0.6rem]">
                <nav className="flex gap-[0.25rem] rounded-lg border border-white/10 bg-black/40 p-[0.2rem]" aria-label="Help sections">
                  <button
                    type="button"
                    aria-pressed={helpTab === 'manual'}
                    onClick={click(() => setHelpTab('manual'))}
                    className={`rounded-md px-[0.75rem] py-[0.4rem] text-[0.78rem] font-bold uppercase tracking-wider transition-colors ${
                      helpTab === 'manual' ? 'bg-bone text-ink' : 'text-bone/65 hover:text-bone'
                    }`}
                  >
                    Controls &amp; Tips
                  </button>
                  <button
                    type="button"
                    aria-pressed={helpTab === 'bestiary'}
                    onClick={click(() => setHelpTab('bestiary'))}
                    className={`rounded-md px-[0.75rem] py-[0.4rem] text-[0.78rem] font-bold uppercase tracking-wider transition-colors ${
                      helpTab === 'bestiary' ? 'bg-bone text-ink' : 'text-bone/65 hover:text-bone'
                    }`}
                  >
                    Bestiary ({ZOMBIE_LIST.length})
                  </button>
                </nav>
                <button className="btn btn-primary px-[1rem] py-[0.52rem] text-[0.85rem]" onClick={click(() => setHelp(false))} autoFocus>
                  Got it
                </button>
              </div>
            </div>

            {helpTab === 'manual' ? (
              <div key="manual" className={`tab-fade thin-scroll grid gap-[1.3rem] overflow-y-auto p-[1.3rem] ${vp.portrait ? '' : 'grid-cols-2'}`}>
                <section>
                  <h3 className="text-[0.75rem] font-bold uppercase tracking-[0.22em] text-toxic">Controls</h3>
                  <dl className="mt-[0.55rem] space-y-[0.35rem] text-[0.88rem]">
                    {CONTROLS.map(([label, keys]) => (
                      <div key={label} className="flex items-center justify-between gap-[0.8rem] rounded-lg border border-white/8 bg-black/40 px-[0.7rem] py-[0.42rem]">
                        <dt className="font-semibold text-bone/90">{label}</dt>
                        <dd className="flex flex-wrap justify-end gap-[0.3rem]">
                          {keys.map((key) => (
                            <kbd key={key} className="kbd">{key}</kbd>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
                <section>
                  <h3 className="text-[0.75rem] font-bold uppercase tracking-[0.22em] text-toxic">Survival tips</h3>
                  <ul className="mt-[0.55rem] space-y-[0.45rem] text-[0.88rem] leading-snug text-bone/80">
                    {TIPS.map((t, i) => (
                      <li key={t} className="flex items-start gap-[0.55rem] rounded-lg border border-white/6 bg-black/30 px-[0.65rem] py-[0.45rem]">
                        <span className="mt-[0.08rem] flex h-[1.25rem] w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-gold/15 text-[0.68rem] font-bold text-gold">
                          {i + 1}
                        </span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            ) : (
              <div key="bestiary" className="tab-fade thin-scroll min-h-0 flex-1 overflow-y-auto p-[1rem]">
                <div className="grid grid-cols-2 gap-[0.65rem] md:grid-cols-4">
                  {ZOMBIE_LIST.map((z) => (
                    <div
                      key={z.id}
                      className={`flex flex-col rounded-xl border ${
                        z.boss ? 'border-blood/40 bg-gradient-to-b from-blood/[0.1] to-black/40' : 'border-white/10 bg-black/35'
                      }`}
                    >
                      <div className="canvas-grid relative flex h-[7.2rem] w-full shrink-0 items-center justify-center overflow-hidden rounded-t-[calc(0.75rem-1px)] border-b border-white/10">
                        <ZombiePortrait type={z.id} className="h-[6.6rem] w-[6.6rem]" />
                        <span
                          className={`absolute left-[0.45rem] top-[0.45rem] rounded px-[0.38rem] py-[0.12rem] text-[0.58rem] font-bold uppercase tracking-wider ${
                            z.boss ? 'bg-blood text-white' : 'border border-white/12 bg-black/75 text-bone/80'
                          }`}
                        >
                          {z.boss ? 'Boss' : `Lv ${z.unlock}`}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col p-[0.65rem]">
                        <div className="text-[0.95rem] font-bold leading-tight">{z.name}</div>
                        <p className="mt-[0.28rem] min-h-[2rem] text-[0.74rem] leading-snug text-bone/65">{z.desc}</p>
                        <dl className="mt-auto grid grid-cols-3 gap-[0.25rem] pt-[0.5rem] text-center text-[0.7rem]">
                          <div className="rounded bg-black/45 px-[0.25rem] py-[0.25rem]">
                            <dt className="text-[0.58rem] uppercase text-bone/45">HP</dt>
                            <dd className="font-bold tabular-nums">{z.hp.toLocaleString()}</dd>
                          </div>
                          <div className="rounded bg-black/45 px-[0.25rem] py-[0.25rem]">
                            <dt className="text-[0.58rem] uppercase text-bone/45">Spd</dt>
                            <dd className="font-bold tabular-nums">{z.speed}</dd>
                          </div>
                          <div className="rounded bg-black/45 px-[0.25rem] py-[0.25rem]">
                            <dt className="text-[0.58rem] uppercase text-bone/45">Dmg</dt>
                            <dd className="font-bold tabular-nums text-blood">{z.dmg}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {armory && <Shop profile={save.profile} closeLabel="Done" onChange={onPersist} onClose={click(() => setArmory(false))} />}
      {settingsOpen && (
        <SettingsModal
          save={save}
          updater={updater}
          initialTab={settingsTab}
          onPersist={onPersist}
          onMute={onMute}
          onFullscreen={!isNativeAndroid() ? toggleFullscreen : undefined}
          onReset={() => {
            onReset();
            setSel(1);
          }}
          onClose={click(() => setSettingsOpen(false))}
        />
      )}
    </div>
  );
}
