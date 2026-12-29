import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft, ChevronRight, CircleHelp, Crosshair, Infinity as InfinityIcon, Lock, Maximize, Play, Settings, ShoppingCart, Star,
  Volume2, VolumeX,
} from 'lucide-react';
import { BASTION_TIERS, CAMPAIGN_LEVELS, ZOMBIE_LIST, ZOMBIES, bastionTier, clamp, newProfile, type ZombieId } from '../game/data';
import { Game } from '../game/engine';
import { MOBILE_BATTLE_ZOOM, Renderer } from '../game/render';
import { bossFor, isBossLevel, newTypeAt, typesAt } from '../game/waves';
import type { SaveData } from '../game/save';
import { sound } from '../game/audio';
import { ensureNativeFullscreen, enterLandscapeFullscreen, exitAndroidApp, getPreferredMaxDpr, isNativeAndroid, shouldAutoEnterLandscape, toggleFullscreen, triggerHaptic, useAndroidBack, useAppLifecycle } from '../game/platform';
import type { UpdateState } from '../game/updater';
import { ZombiePortrait } from './icons';
import { SettingsModal } from './Settings';
import { Shop } from './Shop';
import { useViewport, type Viewport } from './useViewport';

/** A live, self-playing battle behind the menus. Pauses when covered by overlays. */
function AttractBackground({ vp, tier, active }: { vp: Viewport; tier: number; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const gameRef = useRef<Game | null>(null);
  const tierRef = useRef(tier);
  tierRef.current = tier;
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
    gameRef.current = game;
    rendererRef.current = renderer;
    renderer.resize(Math.min(cw, 1600), Math.min(ch, 900), vp.touch || vp.compact ? MOBILE_BATTLE_ZOOM : 1, getPreferredMaxDpr(vp.touch || vp.compact));
    game.update(0.016);
    renderer.draw(game, { cursor: false, attract: true, tier: tierRef.current });
  }, []);

  const attractZoom = vp.touch || vp.compact ? MOBILE_BATTLE_ZOOM : 1;
  const maxDpr = getPreferredMaxDpr(vp.touch || vp.compact);

  useEffect(() => {
    const r = rendererRef.current;
    const g = gameRef.current;
    if (!r) return;
    r.resize(Math.min(cw, 1600), Math.min(ch, 900), attractZoom, maxDpr);
    if (g && !active) r.draw(g, { cursor: false, attract: true, tier: tierRef.current });
  }, [cw, ch, attractZoom, maxDpr, active]);

  useEffect(() => {
    const r = rendererRef.current;
    const g = gameRef.current;
    if (!r || !g) return;
    if (!active) {
      r.draw(g, { cursor: false, attract: true, tier: tierRef.current });
      return;
    }
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      g.update(dt);
      r.draw(g, { cursor: false, attract: true, tier: tierRef.current });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active]);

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
  const [showAllHorde, setShowAllHorde] = useState(false);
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
  const hordesCount = Math.min(3 + Math.floor(sel / 5), 7);
  const hordeList = boss ? [boss, ...roster] : roster;
  const shown = inspectId ? ZOMBIES[inspectId] : (boss ?? fresh ?? roster[roster.length - 1]);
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
      <AttractBackground vp={vp} tier={bastionTier(current)} active={view === 'main' && !armory && !settingsOpen && !help} />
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
            gateExiting ? 'pointer-events-none scale-[1.03] opacity-0' : 'cursor-pointer opacity-100'
          }`}
          onClick={handleEnter}
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {EMBERS.map((e, i) => (
              <span
                key={i}
                className="ember-float absolute rounded-full bg-gold shadow-[0_0_0.6rem_#ff8a2b]"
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

          <div className="gate-in relative flex max-w-[36rem] flex-col items-center">
            <div className="inline-flex items-center gap-[0.42rem] text-[0.66rem] font-semibold uppercase tracking-[0.28em] text-bone/65 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
              <Crosshair className="h-[0.78rem] w-[0.78rem] text-toxic" />
              <span>Zombie siege defense</span>
            </div>

            <h1
              className={`mt-[0.55rem] whitespace-nowrap font-display leading-[0.88] tracking-[0.02em] text-bone drop-shadow-[0_0.25rem_0_rgba(0,0,0,0.85)] ${
                vp.compact ? 'text-[3.7rem]' : 'text-[4.6rem] sm:text-[5.8rem]'
              }`}
            >
              DEAD<span className="text-toxic">WALL</span>
            </h1>

            <div className={`flex flex-wrap items-baseline justify-center gap-x-[1rem] gap-y-[0.18rem] text-bone/65 drop-shadow-[0_1px_8px_rgba(0,0,0,0.95)] ${vp.compact ? 'mt-[0.45rem] text-[0.8rem]' : 'mt-[0.6rem] text-[0.88rem]'}`}>
              {save.kills > 0 ? (
                <>
                  <span>
                    <b className="font-bold tabular-nums text-bone">Level {current}</b> / {CAMPAIGN_LEVELS}
                  </span>
                  <span className="text-bone/30">·</span>
                  <span>
                    <b className="font-bold tabular-nums text-bone">{totalStars}</b> stars
                  </span>
                  <span className="text-bone/30">·</span>
                  <span>
                    <b className="font-bold tabular-nums text-bone">{save.kills.toLocaleString()}</b> kills
                  </span>
                </>
              ) : (
                <span>Hold the wall. Survive the night.</span>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleEnter();
              }}
              className={`group inline-flex cursor-pointer items-center gap-[0.65rem] rounded-xl bg-toxic font-bold text-[#122007] shadow-[0_0.45rem_1.8rem_rgba(166,227,75,0.22)] transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.98] ${
                vp.compact ? 'mt-[1.1rem] px-[1.5rem] py-[0.72rem] text-[0.94rem]' : 'mt-[1.35rem] px-[1.85rem] py-[0.84rem] text-[0.98rem]'
              }`}
            >
              <Play className="h-[0.98rem] w-[0.98rem] fill-current" />
              <span>{vp.touch ? 'Tap to enter' : 'Click to enter'}</span>
              <ChevronRight className="h-[1rem] w-[1rem] opacity-75 transition-transform duration-150 group-hover:translate-x-[0.2rem]" />
            </button>
          </div>
        </div>
      )}

      {showGate && !gateExiting && (
        <div className="safe-area pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-end p-[0.75rem]">
          <button
            type="button"
            aria-label={save.muted ? 'Unmute sound' : 'Mute sound'}
            title={save.muted ? 'Sound off' : 'Sound on'}
            onClick={() => {
              sound.unlock();
              onMute();
            }}
            className="pointer-events-auto inline-flex h-[2.4rem] w-[2.4rem] cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#0e1110]/85 text-bone/75 shadow-[0_0.35rem_1.2rem_rgba(0,0,0,0.4)] backdrop-blur-[6px] transition-colors hover:border-white/25 hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {save.muted ? <VolumeX className="h-[1.05rem] w-[1.05rem] text-bone/45" /> : <Volume2 className="h-[1.05rem] w-[1.05rem]" />}
          </button>
        </div>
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
        <div className="safe-area fixed inset-0 z-10 bg-[#0a0c0c]">
          <div
            className={`pop-in flex h-full w-full flex-col ${
              vp.compact
                ? 'px-[clamp(0.9rem,3vw,1.6rem)] py-[clamp(0.55rem,2.2vh,0.9rem)]'
                : 'px-[clamp(1.1rem,3.2vw,2.75rem)] py-[clamp(0.9rem,3vh,2rem)]'
            }`}
          >
            {/* Top bar */}
            <header className={`flex shrink-0 items-center justify-between gap-[0.8rem] ${vp.compact ? 'mb-[0.75rem]' : 'mb-[1.45rem]'}`}>
              <div className="flex items-baseline gap-[0.95rem]">
                <button
                  type="button"
                  onClick={click(() => setView('main'))}
                  className="inline-flex items-center gap-[0.42rem] text-[0.84rem] font-semibold text-bone/70 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  <ArrowLeft className="h-[0.95rem] w-[0.95rem]" />
                  <span>Menu</span>
                </button>
                <h2 className={`font-display leading-none tracking-wide text-bone ${vp.compact ? 'text-[1.75rem]' : 'text-[2.15rem]'}`}>
                  CAMPAIGN
                </h2>
                {!vp.compact && (
                  <span className="hidden text-[0.78rem] text-bone/45 md:inline">
                    {CAMPAIGN_LEVELS} sectors · 5 eras
                  </span>
                )}
              </div>

              <div className="flex items-center gap-[0.95rem]">
                <span className="text-[0.82rem] text-bone/50">
                  <b className="font-bold tabular-nums text-bone">{totalStars}</b> / {CAMPAIGN_LEVELS * 3} stars
                </span>
                <button
                  type="button"
                  onClick={click(() => setArmory(true))}
                  className="inline-flex items-center gap-[0.45rem] rounded-lg border border-white/15 bg-white/[0.02] px-[0.85rem] py-[0.45rem] text-[0.8rem] font-semibold text-bone transition-colors hover:border-white/35 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  <span>
                    Armory · {save.profile.coins.toLocaleString()}
                    {!vp.compact && <span className="hidden sm:inline"> coins</span>}
                  </span>
                  {!vp.compact && <ChevronRight className="h-[0.88rem] w-[0.88rem] text-bone/55" />}
                </button>
              </div>
            </header>

            {/* Body split */}
            <div className={`min-h-0 flex flex-1 ${vp.portrait ? 'thin-scroll flex-col gap-[1rem] overflow-y-auto' : vp.compact ? 'flex-row gap-[1.1rem]' : 'flex-row gap-[clamp(1.25rem,2.6vw,2.4rem)]'}`}>
              {/* Left: Era underline tabs + 2x5 Level Grid */}
              <div className="flex min-w-0 flex-1 flex-col">
                <div className={`grid grid-cols-5 ${vp.compact ? 'gap-[0.55rem]' : 'gap-[0.8rem]'}`} role="tablist" aria-label="Bastion eras">
                  {tiers.map((t, i) => {
                    const selected = tierSel === i;
                    const eraLocked = t.from > save.unlocked;
                    let eraStars = 0;
                    for (let lv = t.from; lv <= t.to; lv++) eraStars += save.stars[lv - 1] ?? 0;
                    return (
                      <button
                        key={t.name}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => {
                          setTierSel(i);
                          setSel(clamp(current, t.from, t.to));
                          setInspectId(null);
                          setShowAllHorde(false);
                          sound.play('click');
                        }}
                        className="group flex flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                      >
                        <div className={`text-[0.64rem] font-semibold uppercase tracking-[0.1em] tabular-nums transition-colors ${selected ? 'text-bone' : eraLocked ? 'text-bone/30' : 'text-bone/45 group-hover:text-bone/75'}`}>
                          ERA {i + 1} · {eraStars}/30
                        </div>
                        <div
                          className={`mt-[0.15rem] w-full truncate text-[0.78rem] font-semibold leading-tight transition-colors ${
                            selected ? 'text-bone' : eraLocked ? 'text-bone/30' : 'text-bone/50 group-hover:text-bone/80'
                          }`}
                        >
                          {t.name}
                        </div>
                        <span
                          className={`mt-[0.42rem] block h-[2px] w-full rounded-full transition-colors ${
                            selected ? 'bg-toxic shadow-[0_0_0.5rem_rgba(166,227,75,0.45)]' : 'bg-white/10 group-hover:bg-white/25'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div
                  key={tierSel}
                  className={`tab-fade grid grid-cols-5 ${vp.compact ? 'mt-[0.75rem] min-h-0 flex-1 grid-rows-2 gap-[0.55rem]' : 'mt-[1.15rem] content-start gap-[0.75rem]'}`}
                >
                  {Array.from({ length: 10 }, (_, i) => {
                    const n = tier.from + i;
                    const isBoss = isBossLevel(n);
                    const lvStars = save.stars[n - 1] ?? 0;
                    const lvLocked = n > save.unlocked;
                    const active = sel === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={lvLocked}
                        onClick={() => {
                          setSel(n);
                          setInspectId(null);
                          setShowAllHorde(false);
                          sound.play('click');
                        }}
                        onDoubleClick={() => !lvLocked && onCampaign(n)}
                        aria-pressed={active}
                        aria-label={`Level ${n}${isBoss ? ', boss' : ''}${lvLocked ? ', locked' : `, ${lvStars} stars`}`}
                        className={`group relative flex flex-col items-center justify-center rounded-xl transition-all duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                          vp.compact ? 'h-full min-h-[4.4rem]' : 'h-[clamp(5.2rem,21vh,8.4rem)]'
                        } ${
                          lvLocked
                            ? 'cursor-not-allowed border border-white/6 bg-transparent text-bone/25'
                            : active
                              ? 'border-2 border-toxic bg-toxic/[0.04] text-bone shadow-[0_0_1.2rem_rgba(166,227,75,0.12)]'
                              : 'border border-white/10 bg-white/[0.015] text-bone hover:border-white/35 hover:bg-white/[0.04]'
                        }`}
                      >
                        {lvLocked ? (
                          <div className="flex flex-col items-center gap-[0.28rem]">
                            <Lock className="h-[0.95rem] w-[0.95rem]" />
                            <span className="text-[0.68rem] font-semibold tabular-nums">{n}</span>
                          </div>
                        ) : (
                          <>
                            <span className={`font-display leading-none transition-transform group-hover:scale-105 ${vp.compact ? 'text-[1.75rem]' : 'text-[2.1rem]'}`}>
                              {n}
                            </span>
                            {isBoss ? (
                              <span className="mt-[0.35rem] text-[0.62rem] font-bold uppercase tracking-[0.16em] text-toxic">
                                Boss
                              </span>
                            ) : (
                              <span className="mt-[0.38rem] flex gap-[0.18rem]">
                                {[1, 2, 3].map((sp) => (
                                  <Star
                                    key={sp}
                                    className={`h-[0.72rem] w-[0.72rem] ${
                                      sp <= lvStars ? 'fill-bone text-bone' : 'fill-white/15 text-white/15'
                                    }`}
                                  />
                                ))}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Minimal Mission Briefing Rail */}
              <aside
                className={`flex shrink-0 flex-col ${
                  vp.portrait
                    ? 'w-full border-t border-white/10 pt-[1rem]'
                    : vp.compact
                      ? 'w-[18.2rem] border-l border-white/10 pl-[1.1rem]'
                      : 'w-[clamp(19rem,26vw,23.5rem)] border-l border-white/10 pl-[clamp(1.25rem,2.4vw,2rem)]'
                }`}
              >
                {vp.compact ? (
                  <>
                    <div>
                      <h3 className="font-display text-[2.4rem] leading-[0.88] tracking-wide text-bone">
                        LEVEL {sel}
                      </h3>
                      <div className="mt-[0.25rem] text-[0.78rem]">
                        <span className="font-semibold text-toxic">{boss ? 'Boss' : `Era ${tierSel + 1}`}</span>
                        <span className="text-bone/45"> · {tier.name}</span>
                      </div>
                    </div>

                    <div className="mt-[0.85rem]">
                      <div className="text-[0.98rem] font-bold leading-tight text-bone">{shown.name}</div>
                      <p className="mt-[0.22rem] line-clamp-2 text-[0.78rem] leading-snug text-bone/55">{shown.desc}</p>
                    </div>

                    <div className="mt-[0.7rem] space-y-[0.18rem] text-[0.74rem] text-bone/50">
                      <div>
                        <b className="font-semibold tabular-nums text-bone">{hordesCount}</b> hordes ·{' '}
                        <b className="font-semibold tabular-nums text-bone">{stars} / 3</b> stars ·{' '}
                        <b className="font-semibold tabular-nums text-bone">+{reward}</b> bonus
                      </div>
                      <div className="truncate text-bone/45">
                        {roster.slice(0, 4).map((z) => z.name).join(', ')}
                        {roster.length > 4 ? ` +${roster.length - 4}` : ''}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="text-[0.64rem] font-semibold uppercase tracking-[0.18em] text-bone/45">
                        Mission briefing
                      </div>
                      <h3 className="mt-[0.25rem] font-display text-[2.95rem] leading-[0.9] tracking-wide text-bone">
                        LEVEL {sel}
                      </h3>
                      <div className="mt-[0.3rem] text-[0.84rem]">
                        <span className="font-semibold text-toxic">{boss ? 'Boss level' : `Era ${tierSel + 1}`}</span>
                        <span className="text-bone/50"> · {tier.name}</span>
                      </div>
                    </div>

                    <div className="my-[1rem] border-t border-white/10" />

                    <div>
                      <div className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-bone/45">
                        {shownIsBoss ? 'Boss' : shown.id === fresh?.id ? 'New threat' : inspectId ? 'Horde intel' : 'Threat'}
                      </div>
                      <div className="mt-[0.28rem] text-[1.15rem] font-bold leading-tight text-bone">{shown.name}</div>
                      <p className="mt-[0.25rem] text-[0.82rem] leading-snug text-bone/55">{shown.desc}</p>
                    </div>

                    <div className="mt-[1.05rem]">
                      <div className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-bone/45">
                        In the horde
                      </div>
                      <div className="mt-[0.45rem] flex flex-wrap gap-[0.38rem]">
                        {(showAllHorde ? hordeList : hordeList.slice(0, 6)).map((z) => {
                          const active = shown.id === z.id;
                          return (
                            <button
                              type="button"
                              key={z.id}
                              onClick={() => {
                                setInspectId(z.id);
                                sound.play('click');
                              }}
                              className={`cursor-pointer rounded-md border px-[0.55rem] py-[0.22rem] text-[0.74rem] font-medium transition-colors ${
                                active
                                  ? 'border-white/45 bg-white/[0.08] text-bone'
                                  : 'border-white/12 bg-transparent text-bone/65 hover:border-white/30 hover:text-bone'
                              }`}
                            >
                              {z.name}
                            </button>
                          );
                        })}
                        {!showAllHorde && hordeList.length > 6 && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowAllHorde(true);
                              sound.play('click');
                            }}
                            className="cursor-pointer rounded-md border border-white/12 px-[0.55rem] py-[0.22rem] text-[0.74rem] font-medium text-bone/50 transition-colors hover:border-white/30 hover:text-bone"
                          >
                            +{hordeList.length - 6}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="my-[1rem] border-t border-white/10" />

                    <dl className="flex items-baseline gap-[1.75rem]">
                      <div>
                        <dt className="text-[0.7rem] text-bone/45">Hordes</dt>
                        <dd className="mt-[0.14rem] text-[1.05rem] font-bold tabular-nums text-bone">{hordesCount}</dd>
                      </div>
                      <div>
                        <dt className="text-[0.7rem] text-bone/45">Stars</dt>
                        <dd className="mt-[0.14rem] text-[1.05rem] font-bold tabular-nums text-bone">{stars} / 3</dd>
                      </div>
                      <div>
                        <dt className="text-[0.7rem] text-bone/45">Bonus</dt>
                        <dd className="mt-[0.14rem] text-[1.05rem] font-bold tabular-nums text-bone">+{reward}</dd>
                      </div>
                    </dl>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    sound.play('click');
                    triggerHaptic('medium');
                    if (shouldAutoEnterLandscape()) void enterLandscapeFullscreen();
                    onCampaign(sel);
                  }}
                  className={`mt-auto flex w-full items-center justify-center gap-[0.55rem] rounded-xl bg-toxic font-bold text-[#122007] transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.99] ${
                    vp.compact ? 'py-[0.74rem] text-[0.95rem]' : 'py-[0.92rem] text-[1rem]'
                  }`}
                >
                  <Play className="h-[0.95rem] w-[0.95rem]" />
                  <span>Defend</span>
                </button>
              </aside>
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

      {armory && <Shop profile={save.profile} unlockedLevel={save.unlocked} closeLabel="Done" onChange={onPersist} onClose={click(() => setArmory(false))} />}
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
