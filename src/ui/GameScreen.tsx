import { useEffect, useMemo, useReducer, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronRight, Coins, Home, Maximize, Play, RotateCcw, Settings, ShoppingCart, Skull, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import { CAMPAIGN_LEVELS, H, W, armoryTabReady, clamp, type ItemId, type Profile } from '../game/data';
import { Game, type Hud, type Result } from '../game/engine';
import { MOBILE_BATTLE_ZOOM, Renderer, calcCamera } from '../game/render';
import { sound } from '../game/audio';
import { ensureNativeFullscreen, getPreferredMaxDpr, isLowEndDevice, isNativeAndroid, markLowPerfDevice, toggleFullscreen, triggerHaptic, useAndroidBack, useAppLifecycle } from '../game/platform';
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
  const [lowPerf, setLowPerf] = useState(() => isLowEndDevice());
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
    let slowCount = 0;
    let slowSum = 0;
    let latched = isLowEndDevice();
    const frame = (now: number) => {
      const rawMs = now - last;
      const dt = Math.min(0.1, rawMs / 1000);
      last = now;
      game.update(dt);
      renderer.draw(game, { cursor: !game.paused });
      if (!latched && !game.paused && !document.hidden && rawMs > 0 && rawMs < 100) {
        slowSum += rawMs;
        slowCount++;
        if (slowCount >= 45) {
          if (slowSum / slowCount > 22) {
            latched = true;
            markLowPerfDevice();
            setLowPerf(true);
          }
          slowCount = 0;
          slowSum = 0;
        }
      }
      acc += dt;
      if (acc >= 0.1) {
        acc = 0;
        if (!game.paused) setHud(game.hud());
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [game]);

  const canvasW = vp.portrait ? vp.w : vp.vw;
  const canvasH = vp.portrait ? vp.h : vp.vh;
  const battleZoom = vp.touch || vp.compact ? MOBILE_BATTLE_ZOOM : 1;

  const maxDpr = lowPerf ? 1 : getPreferredMaxDpr(vp.touch || vp.compact);

  useEffect(() => {
    rendererRef.current?.resize(canvasW, canvasH, battleZoom, maxDpr);
  }, [canvasW, canvasH, battleZoom, maxDpr]);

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
  const armoryReady = useMemo(
    () => Object.values(armoryTabReady(p.profile, p.save.unlocked)).some(Boolean),
    [p.profile, p.save.unlocked, hud.coins, shop]
  );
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
            <div className="pop-in absolute left-1/2 top-[34%] flex -translate-x-1/2 flex-col items-center gap-[0.55rem] rounded-xl border border-white/10 bg-[#0e1110]/96 px-[1.35rem] py-[1rem] text-center shadow-[0_1.2rem_3rem_rgba(0,0,0,0.62)]">
              <div className="text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-toxic">
                Wave cleared
              </div>
              <div className="text-[0.84rem] text-bone/55">
                Next wave in <b className="font-bold tabular-nums text-bone">{Math.max(0, Math.ceil(hud.inter))}s</b>
              </div>
              <div className="mt-[0.15rem] flex gap-[0.5rem]">
                <button
                  type="button"
                  onClick={() => game.startNextWave()}
                  className="inline-flex cursor-pointer items-center gap-[0.42rem] rounded-lg bg-toxic px-[1rem] py-[0.52rem] text-[0.84rem] font-bold text-[#122007] transition-all hover:brightness-105 active:scale-[0.98]"
                >
                  <Play className="h-[0.92rem] w-[0.92rem] fill-current" />
                  Start now
                </button>
                <button
                  type="button"
                  onClick={openShop}
                  className="inline-flex cursor-pointer items-center gap-[0.42rem] rounded-lg border border-white/15 bg-white/[0.04] px-[1rem] py-[0.52rem] text-[0.84rem] font-semibold text-bone transition-colors hover:border-toxic/50 hover:text-toxic active:scale-[0.98]"
                >
                  <ShoppingCart className="h-[0.92rem] w-[0.92rem]" />
                  Armory
                </button>
              </div>
            </div>
          )}

          {hint && !vp.portrait && (
            <div className="pointer-events-none absolute bottom-[4.9rem] left-1/2 flex -translate-x-1/2 items-center gap-[0.55rem] whitespace-nowrap rounded-xl border border-white/10 bg-[#0e1110]/94 px-[0.85rem] py-[0.42rem] text-[0.74rem] text-bone/65 shadow-[0_0.4rem_1.2rem_rgba(0,0,0,0.4)]">
              {coarse ? (
                <>
                  <b className="font-semibold text-bone">Touch and hold</b> to aim &amp; fire · tap guns to switch &amp; reload
                </>
              ) : (
                <>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="rounded border border-white/12 bg-white/[0.07] px-[0.36rem] py-[0.1rem] text-[0.66rem] font-semibold leading-none text-bone">Hold click</kbd> fire
                  </span>
                  <span className="text-white/18">·</span>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="rounded border border-white/12 bg-white/[0.07] px-[0.34rem] py-[0.1rem] text-[0.66rem] font-semibold leading-none text-bone">R</kbd> reload
                  </span>
                  <span className="text-white/18">·</span>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="rounded border border-white/12 bg-white/[0.07] px-[0.34rem] py-[0.1rem] text-[0.66rem] font-semibold leading-none text-bone">1–3</kbd> weapons
                  </span>
                  <span className="text-white/18">·</span>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="rounded border border-white/12 bg-white/[0.07] px-[0.34rem] py-[0.1rem] text-[0.66rem] font-semibold leading-none text-bone">Q</kbd> grenade
                  </span>
                  <span className="text-white/18">·</span>
                  <span className="flex items-center gap-[0.3rem]">
                    <kbd className="rounded border border-white/12 bg-white/[0.07] px-[0.34rem] py-[0.1rem] text-[0.66rem] font-semibold leading-none text-bone">B</kbd> armory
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
        <div
          className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#050606]/78 p-[1rem] backdrop-blur-[6px]"
          role="dialog"
          aria-modal="true"
          aria-label="Battle report"
        >
          <div
            className={`pop-in my-auto w-full rounded-xl border border-white/10 bg-[#0e1110]/96 shadow-[0_1.5rem_4rem_rgba(0,0,0,0.68)] ${
              vp.compact ? 'max-w-[27rem] px-[1.2rem] py-[0.95rem]' : 'max-w-[26.5rem] px-[1.45rem] py-[1.4rem]'
            }`}
          >
            <header className="flex items-start justify-between gap-[0.85rem]">
              <div className="min-w-0">
                <div className="text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-bone/45">
                  Battle report
                </div>
                <h2
                  className={`mt-[0.16rem] font-display leading-[0.92] tracking-[0.01em] ${
                    lost ? 'text-blood' : 'text-toxic'
                  } ${vp.compact ? 'text-[1.85rem]' : 'text-[2.2rem]'}`}
                >
                  {p.mode === 'endless' ? 'OVERRUN' : lost ? 'OVERRUN' : finalWin ? 'CAMPAIGN COMPLETE' : `LEVEL ${result.level} CLEARED`}
                </h2>
              </div>
              <div
                className={`flex shrink-0 items-center justify-center rounded-xl border ${
                  vp.compact ? 'h-[2.6rem] w-[2.6rem]' : 'h-[3rem] w-[3rem]'
                } ${
                  lost
                    ? 'border-blood/35 bg-blood/12 text-blood'
                    : 'border-toxic/35 bg-toxic/12 text-toxic'
                }`}
              >
                {lost ? <Skull className={vp.compact ? 'h-[1.35rem] w-[1.35rem]' : 'h-[1.55rem] w-[1.55rem]'} /> : <Trophy className={vp.compact ? 'h-[1.35rem] w-[1.35rem]' : 'h-[1.55rem] w-[1.55rem]'} />}
              </div>
            </header>

            <p className={`text-bone/55 ${vp.compact ? 'mt-[0.35rem] text-[0.78rem]' : 'mt-[0.45rem] text-[0.85rem]'} leading-snug`}>
              {p.mode === 'endless'
                ? `Survived ${result.level - 1} ${result.level - 1 === 1 ? 'wave' : 'waves'} · fell on wave ${result.level} · Best: ${Math.max(p.best, result.level - 1)}.`
                : lost
                  ? 'The wall fell — every coin is kept. Upgrade and try again.'
                  : finalWin
                    ? 'The Apex Overlord is dust. Endless mode awaits.'
                    : 'The bastion holds. Spend your loot before the next assault.'}
            </p>

            {p.mode === 'campaign' && result.won && (
              <div className={`flex items-center gap-[0.35rem] ${vp.compact ? 'mt-[0.55rem]' : 'mt-[0.75rem]'}`} aria-label={`${result.stars} of 3 stars`}>
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`${vp.compact ? 'h-[1.45rem] w-[1.45rem]' : 'h-[1.65rem] w-[1.65rem]'} ${
                      s <= result.stars ? 'fill-gold text-gold' : 'text-white/15'
                    }`}
                  />
                ))}
                <span className="ml-[0.3rem] text-[0.74rem] font-medium text-bone/45 tabular-nums">
                  {result.stars} / 3 stars
                </span>
              </div>
            )}

            <dl className={`grid grid-cols-2 gap-[0.4rem] text-left ${vp.compact ? 'mt-[0.62rem] text-[0.78rem]' : 'mt-[0.85rem] text-[0.82rem]'}`}>
              {[
                { k: 'Kills', v: result.kills.toLocaleString(), gold: false },
                { k: 'Accuracy', v: `${Math.round(result.accuracy * 100)}%`, gold: false },
                { k: 'Headshots', v: result.headshots.toLocaleString(), gold: false },
                { k: 'Wall left', v: `${Math.round(result.hpPct * 100)}%`, gold: false },
                { k: 'Coins looted', v: `+${result.coins.toLocaleString()}`, gold: true },
                { k: p.mode === 'campaign' ? 'Clear bonus' : 'Wave bonuses', v: `+${result.bonus.toLocaleString()}`, gold: true },
              ].map(({ k, v, gold }) => (
                <div
                  key={k}
                  className={`flex items-baseline justify-between rounded-lg border border-white/8 bg-white/[0.03] ${
                    vp.compact ? 'px-[0.65rem] py-[0.36rem]' : 'px-[0.75rem] py-[0.44rem]'
                  }`}
                >
                  <dt className="text-bone/45">{k}</dt>
                  <dd className={`font-bold tabular-nums ${gold ? 'text-gold' : 'text-bone'}`}>{v}</dd>
                </div>
              ))}
            </dl>

            <div className={vp.compact ? 'mt-[0.7rem]' : 'mt-[0.95rem]'}>
              {p.mode === 'campaign' && result.won && !finalWin && (
                <button
                  type="button"
                  onClick={p.onNext}
                  autoFocus
                  className={`group flex w-full cursor-pointer items-center justify-between rounded-xl bg-toxic px-[1.15rem] font-bold text-[#122007] transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.99] ${
                    vp.compact ? 'py-[0.62rem] text-[0.9rem]' : 'py-[0.78rem] text-[0.96rem]'
                  }`}
                >
                  <span>Next level</span>
                  <ChevronRight className="h-[1.05rem] w-[1.05rem] opacity-75 transition-transform duration-150 group-hover:translate-x-[0.2rem]" />
                </button>
              )}
              {finalWin && (
                <button
                  type="button"
                  onClick={p.onEndless}
                  autoFocus
                  className={`group flex w-full cursor-pointer items-center justify-between rounded-xl bg-toxic px-[1.15rem] font-bold text-[#122007] transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.99] ${
                    vp.compact ? 'py-[0.62rem] text-[0.9rem]' : 'py-[0.78rem] text-[0.96rem]'
                  }`}
                >
                  <span>Play endless mode</span>
                  <ChevronRight className="h-[1.05rem] w-[1.05rem] opacity-75 transition-transform duration-150 group-hover:translate-x-[0.2rem]" />
                </button>
              )}
              {lost && (
                <button
                  type="button"
                  onClick={p.onRetry}
                  autoFocus
                  className={`group flex w-full cursor-pointer items-center justify-between rounded-xl bg-toxic px-[1.15rem] font-bold text-[#122007] transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-[0.99] ${
                    vp.compact ? 'py-[0.62rem] text-[0.9rem]' : 'py-[0.78rem] text-[0.96rem]'
                  }`}
                >
                  <span className="inline-flex items-center gap-[0.5rem]">
                    <RotateCcw className="h-[0.98rem] w-[0.98rem]" />
                    {p.mode === 'endless' ? 'New run' : 'Try again'}
                  </span>
                  <ChevronRight className="h-[1.05rem] w-[1.05rem] opacity-75 transition-transform duration-150 group-hover:translate-x-[0.2rem]" />
                </button>
              )}

              <nav className={`divide-y divide-white/10 border-b border-white/10 ${vp.compact ? 'mt-[0.18rem]' : 'mt-[0.3rem]'}`}>
                {p.mode === 'campaign' && (
                  <button
                    type="button"
                    onClick={openShop}
                    className={`group flex w-full cursor-pointer items-center gap-[0.7rem] text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                      vp.compact ? 'py-[0.5rem]' : 'py-[0.65rem]'
                    }`}
                  >
                    <ShoppingCart className="h-[1rem] w-[1rem] shrink-0 text-bone/65 group-hover:text-bone" />
                    <span className="text-[0.9rem] font-semibold text-bone group-hover:text-toxic">Armory</span>
                    <span className="ml-auto inline-flex items-center gap-[0.32rem] text-[0.78rem] tabular-nums text-bone/45">
                      <Coins className="h-[0.82rem] w-[0.82rem] text-gold" />
                      {p.profile.coins.toLocaleString()} coins
                    </span>
                    <ChevronRight className="h-[0.95rem] w-[0.95rem] shrink-0 text-bone/40 transition-transform duration-150 group-hover:translate-x-[0.18rem]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={quit}
                  className={`group flex w-full cursor-pointer items-center gap-[0.7rem] text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                    vp.compact ? 'py-[0.5rem]' : 'py-[0.65rem]'
                  }`}
                >
                  <Home className="h-[1rem] w-[1rem] shrink-0 text-bone/65 group-hover:text-bone" />
                  <span className="text-[0.9rem] font-semibold text-bone group-hover:text-toxic">
                    {p.mode === 'campaign' ? 'Level select' : 'Main menu'}
                  </span>
                  <ChevronRight className="ml-auto h-[0.95rem] w-[0.95rem] shrink-0 text-bone/40 transition-transform duration-150 group-hover:translate-x-[0.18rem]" />
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}

      {shop && <Shop profile={p.profile} unlockedLevel={p.save.unlocked} game={game} closeLabel={result ? 'Done' : 'Back to battle'} onChange={() => { game.syncProfile(); p.onPersist(); force(); }} onClose={closeShop} />}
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
