import { useEffect, useReducer, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronRight, Coins, Home, Maximize, Play, RotateCcw, Settings, ShoppingCart, Skull, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import { CAMPAIGN_LEVELS, H, W, armoryTabReady, clamp, type ItemId, type Profile } from '../game/data';
import { Game, type Hud, type Result } from '../game/engine';
import { MOBILE_BATTLE_ZOOM, Renderer, calcCamera } from '../game/render';
import { sound } from '../game/audio';
import { ensureNativeFullscreen, isNativeAndroid, toggleFullscreen, triggerHaptic, useAndroidBack, useAppLifecycle } from '../game/platform';
import type { SaveData } from '../game/save';
import type { UpdateState } from '../game/updater';
import { HudBottom, HudTop } from './Hud';
import { SettingsModal } from './Settings';
import { Shop } from './Shop';
import { useViewport } from './useViewport';

interface Props {
  mode: 'campaign' | 'endless';
  level: number;
  profile: Profile;
  save: SaveData;
  updater: UpdateState;
  best: number;
  muted: boolean;
  touchAimOffset: boolean;
  onMute: () => void;
  onPersist: () => void;
  onFinish: (r: Result) => void;
  onExit: () => void;
  onRetry: () => void;
  onNext: () => void;
  onEndless: () => void;
}

export function GameScreen(p: Props) {
  const vp = useViewport();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const gameRef = useRef<Game | null>(null);
  if (!gameRef.current) gameRef.current = new Game(p.profile, p.mode, p.level);
  const game = gameRef.current;

  const [hud, setHud] = useState<Hud>(() => game.hud());
  const [shop, setShop] = useState(false);
  const [pause, setPause] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [hint, setHint] = useState(p.level === 1);
  const [, force] = useReducer((x: number) => x + 1, 0);
  const finishRef = useRef(p.onFinish);
  const wheelRef = useRef(0);

  useEffect(() => {
    finishRef.current = p.onFinish;
  });

  // engine wiring + main loop
  useEffect(() => {
    game.sfx = (n) => {
      sound.play(n);
      if (n === 'explode') triggerHaptic('heavy', 90);
      else if (n === 'wall') triggerHaptic('light', 220);
      else if (n === 'boss' || n === 'lose' || n === 'win') triggerHaptic('medium', 120);
    };
    game.onEnd = (r) => {
      setResult(r);
      finishRef.current(r);
    };
    const renderer = new Renderer(canvasRef.current!);
    rendererRef.current = renderer;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      game.update(dt);
      renderer.draw(game, { cursor: !game.paused });
      acc += dt;
      if (acc >= 0.1) {
        acc = 0;
        setHud(game.hud());
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [game]);

  const canvasW = vp.portrait ? vp.w : vp.vw;
  const canvasH = vp.portrait ? vp.h : vp.vh;
  const battleZoom = vp.touch || vp.compact ? MOBILE_BATTLE_ZOOM : 1;

  useEffect(() => {
    rendererRef.current?.resize(canvasW, canvasH, battleZoom);
  }, [canvasW, canvasH, battleZoom]);

  useEffect(() => {
    game.paused = shop || pause || !!result;
    if (game.paused) game.input.firing = false;
  }, [game, shop, pause, result]);

  useEffect(() => {
    if (!hint) return;
    const t = window.setTimeout(() => setHint(false), 9000);
    return () => window.clearTimeout(t);
  }, [hint]);

  // auto-pause when the tab or native app loses focus
  useEffect(() => {
    const vis = () => {
      if (document.hidden) {
        setPause(true);
        sound.suspend();
      } else {
        sound.resume();
      }
    };
    const blur = () => {
      game.input.firing = false;
    };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('blur', blur);
    };
  }, [game]);

  useAppLifecycle(
    () => {
      game.input.firing = false;
      setPause(true);
      sound.suspend();
    },
    () => {
      ensureNativeFullscreen();
      sound.resume();
    }
  );

  const openShop = () => {
    sound.play('click');
    setShop(true);
  };
  const closeShop = () => {
    sound.play('click');
    game.syncProfile();
    p.onPersist();
    setShop(false);
  };
  const useItem = (id: ItemId) => {
    if (game.useItem(id)) {
      triggerHaptic(id === 'grenade' || id === 'airstrike' ? 'heavy' : 'medium');
      force();
    } else sound.play('deny');
  };

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === 'p') {
        if (result) return;
        if (shop) closeShop();
        else setPause((v) => !v);
        return;
      }
      if (k === 'b') {
        if (shop) closeShop();
        else openShop();
        return;
      }
      if (shop || pause || result) return;
      if (k >= '1' && k <= '3') {
        const id = p.profile.loadout[Number(k) - 1];
        if (id) game.selectWeapon(id);
      } else if (k === 'r') game.reload();
      else if (k === 'q') useItem('grenade');
      else if (k === 'e') useItem('airstrike');
      else if (k === 'f') useItem('cryo');
      else if (k === 'h') useItem('kit');
      else if (k === 'enter' || k === ' ') {
        if (game.state === 'intermission') game.startNextWave();
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const aim = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const cam = calcCamera(r.width, r.height, battleZoom);
    const touchLift = e.pointerType !== 'mouse' && p.touchAimOffset ? 34 : 0;
    game.input.x = clamp((e.clientX - r.left - cam.ox) / cam.k, 0, W);
    game.input.y = clamp((e.clientY - r.top - cam.oy) / cam.k - touchLift, 0, H);
  };

  const quit = () => {
    // an abandoned endless run still counts towards the best-wave record
    if (p.mode === 'endless' && !result) p.onFinish(game.result());
    p.onExit();
  };

  useAndroidBack(() => {
    if (shop) closeShop();
    else if (settingsOpen) setSettingsOpen(false);
    else if (result) quit();
    else setPause((v) => !v);
  });
  const coarse = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  const lost = result && !result.won;
  const finalWin = result?.won && p.level >= CAMPAIGN_LEVELS;
  const armoryReady = Object.values(armoryTabReady(p.profile)).some(Boolean);
  const lowWall = hud.maxHp > 0 && hud.hp > 0 && hud.hp <= hud.maxHp * 0.25 && !pause && !shop && !result;

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-ink">
      {lowWall && (
        <div
          className="pointer-events-none fixed inset-0 z-[5] animate-pulse bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(229,72,77,0.32)_100%)]"
          aria-hidden="true"
        />
      )}
      <div className="relative flex flex-col" style={{ width: canvasW }}>
        <div className={vp.portrait ? 'safe-area' : 'safe-area pointer-events-none fixed inset-x-0 top-0 z-10'}>
          <HudTop
            hud={hud}
            portrait={vp.portrait}
            compact={vp.compact}
            touch={vp.touch}
            armoryReady={armoryReady}
            mode={p.mode}
            muted={p.muted}
            onShop={openShop}
            onPause={() => setPause(true)}
            onMute={p.onMute}
          />
        </div>

        <div className="relative overflow-hidden" style={{ width: canvasW, height: canvasH }}>
          <canvas
            ref={canvasRef}
            className="block cursor-none touch-none"
            style={{ width: canvasW, height: canvasH }}
            aria-label="Battlefield. Aim with the pointer and hold to fire."
            onPointerDown={(e) => {
              sound.unlock();
              aim(e);
              if (e.pointerType === 'mouse' && e.button === 2) {
                game.reload();
                return;
              }
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              game.input.assist = e.pointerType !== 'mouse';
              game.input.firing = true;
              if (hint) setHint(false);
            }}
            onPointerMove={aim}
            onPointerUp={() => (game.input.firing = false)}
            onPointerCancel={() => (game.input.firing = false)}
            onContextMenu={(e) => e.preventDefault()}
            onWheel={(e) => {
              const now = performance.now();
              if (now - wheelRef.current < 140) return;
              wheelRef.current = now;
              game.cycleWeapon(e.deltaY > 0 ? 1 : -1);
            }}
          />

          {hud.state === 'intermission' && !result && (
            <div className="panel pop-in absolute left-1/2 top-[36%] flex -translate-x-1/2 flex-col items-center gap-[0.65rem] border-toxic/35 px-[1.35rem] py-[1rem] text-center">
              <div className="inline-flex items-center gap-[0.45rem] rounded-full border border-toxic/30 bg-toxic/12 px-[0.65rem] py-[0.18rem] text-[0.72rem] font-bold uppercase tracking-[0.2em] text-toxic">
                Wave cleared
              </div>
              <div className="text-[0.9rem] uppercase tracking-[0.18em] text-bone/75">
                Next wave in <span className="font-display text-[1.15rem] tabular-nums text-gold">{Math.max(0, Math.ceil(hud.inter))}s</span>
              </div>
              <div className="flex gap-[0.55rem]">
                <button className="btn btn-primary text-[0.88rem]" onClick={() => game.startNextWave()}>
                  <Play className="h-[1rem] w-[1rem]" />
                  Start now
                </button>
                <button className="btn btn-gold text-[0.88rem]" onClick={openShop}>
                  <ShoppingCart className="h-[1rem] w-[1rem]" />
                  Armory
                </button>
              </div>
            </div>
          )}

          {hint && !vp.portrait && (
            <div className="chip pointer-events-none absolute bottom-[5.3rem] left-1/2 flex -translate-x-1/2 items-center gap-[0.55rem] whitespace-nowrap px-[0.95rem] py-[0.48rem] text-[0.78rem] text-bone/85">
              {coarse ? (
                <>
                  <b className="text-gold">Touch and hold</b> the field to aim and fire · tap guns below to switch &amp; reload all
                </>
              ) : (
                <>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="kbd">Hold click</kbd> fire
                  </span>
                  <span className="text-white/25">·</span>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="kbd">R</kbd> reload
                  </span>
                  <span className="text-white/25">·</span>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="kbd">1–3</kbd> weapons
                  </span>
                  <span className="text-white/25">·</span>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="kbd">Q</kbd> grenade
                  </span>
                  <span className="text-white/25">·</span>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="kbd">B</kbd> armory
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className={vp.portrait ? 'safe-area' : 'safe-area pointer-events-none fixed inset-x-0 bottom-0 z-10'}>
          <HudBottom
            hud={hud}
            profile={p.profile}
            portrait={vp.portrait}
            touch={vp.touch}
            onWeapon={(id) => {
              triggerHaptic('light');
              game.selectWeapon(id);
              game.reload();
            }}
            onItem={useItem}
          />
        </div>
        {vp.portrait && <p className="px-[1rem] pt-[0.4rem] text-center text-[0.8rem] text-bone/50">Tip: rotate your device for a bigger battlefield.</p>}
      </div>

      {/* ------------------------------------------------------------ pause */}
      {pause && !shop && !result && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#050606]/78 p-[1rem] backdrop-blur-[6px]"
          role="dialog"
          aria-modal="true"
          aria-label="Paused"
        >
          <div
            className={`pop-in my-auto flex w-full flex-col rounded-xl border border-white/10 bg-[#0e1110]/96 shadow-[0_1.5rem_4rem_rgba(0,0,0,0.68)] ${
              vp.compact ? 'max-w-[21.5rem] px-[1.15rem] py-[0.95rem]' : 'max-w-[22.5rem] px-[1.4rem] py-[1.35rem]'
            }`}
          >
            <header>
              <div className="text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-bone/45">
                {p.mode === 'campaign' ? `Level ${p.level} · ${hud.tierName}` : `Endless · Wave ${hud.level}`}
              </div>
              <h2
                className={`mt-[0.18rem] font-display leading-[0.92] tracking-[0.01em] text-bone ${
                  vp.compact ? 'text-[2.15rem]' : 'text-[2.55rem]'
                }`}
              >
                PAUSED
              </h2>
              <div
                className={`flex flex-wrap items-baseline gap-x-[1rem] gap-y-[0.15rem] text-bone/45 ${
                  vp.compact ? 'mt-[0.42rem] text-[0.76rem]' : 'mt-[0.65rem] text-[0.8rem]'
                }`}
              >
                <span>
                  <b className="font-bold tabular-nums text-bone">
                    {Math.round(hud.maxHp > 0 ? (hud.hp / hud.maxHp) * 100 : 0)}%
                  </b>{' '}
                  wall
                </span>
                <span>
                  <b className="font-bold tabular-nums text-bone">{hud.kills.toLocaleString()}</b> kills
                </span>
                <span>
                  <b className="font-bold tabular-nums text-bone">{p.profile.coins.toLocaleString()}</b> coins
                </span>
              </div>
            </header>

            <button
              type="button"
              onClick={() => setPause(false)}
              autoFocus
              className={`group flex w-full cursor-pointer items-center justify-between rounded-xl bg-toxic px-[1.15rem] text-left font-bold text-[#122007] transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.99] ${
                vp.compact ? 'mt-[0.68rem] py-[0.66rem] text-[0.94rem]' : 'mt-[0.95rem] py-[0.8rem] text-[0.98rem]'
              }`}
            >
              <span className="inline-flex items-center gap-[0.55rem]">
                <Play className="h-[1rem] w-[1rem] fill-current" />
                Resume
              </span>
              <ChevronRight className="h-[1.05rem] w-[1.05rem] opacity-75 transition-transform duration-150 group-hover:translate-x-[0.2rem]" />
            </button>

            <nav
              className={`divide-y divide-white/10 border-b border-white/10 ${vp.compact ? 'mt-[0.18rem]' : 'mt-[0.35rem]'}`}
              aria-label="Pause actions"
            >
              <button
                type="button"
                onClick={openShop}
                className={`group flex w-full cursor-pointer items-center gap-[0.72rem] px-0 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                  vp.compact ? 'py-[0.58rem]' : 'py-[0.72rem]'
                }`}
              >
                <ShoppingCart className="h-[1.05rem] w-[1.05rem] shrink-0 text-bone/65 transition-colors group-hover:text-bone" />
                <span className="text-[0.94rem] font-semibold text-bone transition-colors group-hover:text-toxic">
                  Armory
                </span>
                {armoryReady && (
                  <span
                    className="h-[0.36rem] w-[0.36rem] shrink-0 rounded-full bg-toxic shadow-[0_0_0.35rem_#a6e34b]"
                    aria-label="Upgrades available"
                  />
                )}
                <span className="ml-auto truncate text-[0.78rem] tabular-nums text-bone/45">
                  {p.profile.coins.toLocaleString()} coins
                </span>
                <ChevronRight className="h-[0.98rem] w-[0.98rem] shrink-0 text-bone/40 transition-transform duration-150 group-hover:translate-x-[0.18rem] group-hover:text-bone/80" />
              </button>

              <button
                type="button"
                onClick={p.onRetry}
                className={`group flex w-full cursor-pointer items-center gap-[0.72rem] px-0 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                  vp.compact ? 'py-[0.58rem]' : 'py-[0.72rem]'
                }`}
              >
                <RotateCcw className="h-[1.05rem] w-[1.05rem] shrink-0 text-bone/65 transition-colors group-hover:text-bone" />
                <span className="text-[0.94rem] font-semibold text-bone transition-colors group-hover:text-toxic">
                  Restart
                </span>
                <ChevronRight className="ml-auto h-[0.98rem] w-[0.98rem] shrink-0 text-bone/40 transition-transform duration-150 group-hover:translate-x-[0.18rem] group-hover:text-bone/80" />
              </button>

              <button
                type="button"
                onClick={quit}
                className={`group flex w-full cursor-pointer items-center gap-[0.72rem] px-0 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                  vp.compact ? 'py-[0.58rem]' : 'py-[0.72rem]'
                }`}
              >
                <Home className="h-[1.05rem] w-[1.05rem] shrink-0 text-bone/65 transition-colors group-hover:text-bone" />
                <span className="text-[0.94rem] font-semibold text-bone transition-colors group-hover:text-toxic">
                  Quit to menu
                </span>
                <ChevronRight className="ml-auto h-[0.98rem] w-[0.98rem] shrink-0 text-bone/40 transition-transform duration-150 group-hover:translate-x-[0.18rem] group-hover:text-bone/80" />
              </button>
            </nav>

            <footer
              className={`flex items-center justify-between gap-[0.75rem] ${vp.compact ? 'mt-[0.58rem]' : 'mt-[0.82rem]'}`}
            >
              <div className="flex items-center gap-[0.65rem]">
                <button
                  type="button"
                  onClick={p.onMute}
                  aria-label={p.muted ? 'Unmute sound' : 'Mute sound'}
                  title={p.muted ? 'Sound off' : 'Sound on'}
                  className="-m-[0.1rem] cursor-pointer p-[0.35rem] text-bone/65 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  {p.muted ? <VolumeX className="h-[1.12rem] w-[1.12rem]" /> : <Volume2 className="h-[1.12rem] w-[1.12rem]" />}
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Settings"
                  title="Settings"
                  className="-m-[0.1rem] cursor-pointer p-[0.35rem] text-bone/65 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  <Settings className="h-[1.12rem] w-[1.12rem]" />
                </button>
                {!isNativeAndroid() && (
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label="Toggle fullscreen"
                    title="Fullscreen"
                    className="-m-[0.1rem] cursor-pointer p-[0.35rem] text-bone/65 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <Maximize className="h-[1.12rem] w-[1.12rem]" />
                  </button>
                )}
              </div>
              <span className="truncate text-[0.72rem] text-bone/40">
                {p.mode === 'campaign' ? 'Coins kept on quit' : 'Ends this endless run'}
              </span>
            </footer>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------- result */}
      {result && !shop && (
        <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/75 p-[1rem] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Battle report">
          <div className="panel pop-in my-auto w-full max-w-[29rem] p-[1.45rem] text-center">
            <div
              className={`mx-auto flex h-[3.8rem] w-[3.8rem] items-center justify-center rounded-full border ${
                lost
                  ? 'border-blood/40 bg-blood/20 text-blood shadow-[0_0_1.6rem_rgba(229,72,77,0.3)]'
                  : 'border-toxic/40 bg-toxic/20 text-toxic shadow-[0_0_1.6rem_rgba(166,227,75,0.3)]'
              }`}
            >
              {lost ? <Skull className="h-[2rem] w-[2rem]" /> : <Trophy className="h-[2rem] w-[2rem]" />}
            </div>
            <div className="mt-[0.65rem] text-[0.66rem] font-bold uppercase tracking-[0.24em] text-bone/45">Battle report</div>
            <h2 className={`mt-[0.15rem] font-display text-[2.15rem] leading-none tracking-wide ${lost ? 'text-blood' : 'text-toxic'}`}>
              {p.mode === 'endless' ? 'OVERRUN' : lost ? 'OVERRUN' : finalWin ? 'CAMPAIGN COMPLETE' : `LEVEL ${result.level} CLEARED`}
            </h2>
            <p className="mt-[0.5rem] text-[0.92rem] text-bone/70">
              {p.mode === 'endless'
                ? `You survived ${result.level - 1} ${result.level - 1 === 1 ? 'wave' : 'waves'} and fell on wave ${result.level}. Best: ${Math.max(p.best, result.level - 1)}.`
                : lost
                  ? 'The wall fell — but you keep every coin. Upgrade and try again.'
                  : finalWin
                    ? 'The Apex Overlord is dust. The bastion stands. Endless mode awaits.'
                    : 'The bastion holds. Spend your loot before the next assault.'}
            </p>
            {p.mode === 'campaign' && result.won && (
              <div className="mt-[0.85rem] flex justify-center gap-[0.45rem]" aria-label={`${result.stars} of 3 stars`}>
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-[2.25rem] w-[2.25rem] ${s <= result.stars ? 'fill-gold text-gold drop-shadow-[0_0_0.6rem_rgba(255,201,74,0.5)]' : 'text-white/15'}`}
                  />
                ))}
              </div>
            )}
            <dl className="mt-[1rem] grid grid-cols-2 gap-[0.5rem] text-left text-[0.88rem]">
              {[
                { k: 'Kills', v: result.kills.toLocaleString(), gold: false },
                { k: 'Accuracy', v: `${Math.round(result.accuracy * 100)}%`, gold: false },
                { k: 'Headshots', v: result.headshots.toLocaleString(), gold: false },
                { k: 'Wall left', v: `${Math.round(result.hpPct * 100)}%`, gold: false },
                { k: 'Coins looted', v: `+${result.coins.toLocaleString()}`, gold: true },
                { k: p.mode === 'campaign' ? 'Clear bonus' : 'Wave bonuses', v: `+${result.bonus.toLocaleString()}`, gold: true },
              ].map(({ k, v, gold }) => (
                <div key={k} className="flex items-baseline justify-between rounded-lg border border-white/8 bg-black/40 px-[0.75rem] py-[0.48rem]">
                  <dt className="text-bone/55">{k}</dt>
                  <dd className={`font-bold tabular-nums ${gold ? 'text-gold' : ''}`}>{v}</dd>
                </div>
              ))}
            </dl>
            {p.mode === 'campaign' && (
              <div className="mt-[0.75rem] inline-flex items-center justify-center gap-[0.45rem] rounded-full border border-gold/30 bg-black/45 px-[0.85rem] py-[0.3rem] text-[0.92rem] font-bold text-gold tabular-nums">
                <Coins className="h-[1.05rem] w-[1.05rem]" />
                {p.profile.coins.toLocaleString()} coins in the bank
              </div>
            )}
            <div className="mt-[1.1rem] flex flex-col gap-[0.55rem]">
              {p.mode === 'campaign' && result.won && !finalWin && (
                <button className="btn btn-primary text-[1rem]" onClick={p.onNext} autoFocus>
                  Next level
                  <ChevronRight className="h-[1.1rem] w-[1.1rem]" />
                </button>
              )}
              {finalWin && (
                <button className="btn btn-primary text-[1rem]" onClick={p.onEndless} autoFocus>
                  Play endless mode
                  <ChevronRight className="h-[1.1rem] w-[1.1rem]" />
                </button>
              )}
              {lost && (
                <button className="btn btn-primary text-[1rem]" onClick={p.onRetry} autoFocus>
                  <RotateCcw className="h-[1.1rem] w-[1.1rem]" />
                  {p.mode === 'endless' ? 'New run' : 'Try again'}
                </button>
              )}
              {p.mode === 'campaign' && (
                <button className="btn btn-gold text-[1rem]" onClick={openShop}>
                  <ShoppingCart className="h-[1.1rem] w-[1.1rem]" />
                  Armory
                </button>
              )}
              <button className="btn btn-ghost text-[1rem]" onClick={quit}>
                <Home className="h-[1.1rem] w-[1.1rem]" />
                {p.mode === 'campaign' ? 'Level select' : 'Main menu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {shop && <Shop profile={p.profile} game={game} closeLabel={result ? 'Done' : 'Back to battle'} onChange={() => { game.syncProfile(); p.onPersist(); force(); }} onClose={closeShop} />}
      {settingsOpen && (
        <SettingsModal
          save={p.save}
          updater={p.updater}
          onPersist={p.onPersist}
          onMute={p.onMute}
          onFullscreen={!isNativeAndroid() ? toggleFullscreen : undefined}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
