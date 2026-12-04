import { useEffect, useReducer, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronRight, Coins, Home, Maximize, Play, RotateCcw, ShoppingCart, Skull, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import { CAMPAIGN_LEVELS, H, W, type ItemId, type Profile } from '../game/data';
import { Game, type Hud, type Result } from '../game/engine';
import { Renderer } from '../game/render';
import { sound } from '../game/audio';
import { HudBottom, HudTop } from './Hud';
import { Shop } from './Shop';
import { useViewport } from './useViewport';

interface Props {
  mode: 'campaign' | 'endless';
  level: number;
  profile: Profile;
  best: number;
  muted: boolean;
  onMute: () => void;
  onPersist: () => void;
  onFinish: (r: Result) => void;
  onExit: () => void;
  onRetry: () => void;
  onNext: () => void;
  onEndless: () => void;
}

export function toggleFullscreen() {
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  } catch {
    /* not supported */
  }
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
    game.sfx = (n) => sound.play(n);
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

  useEffect(() => {
    rendererRef.current?.resize(vp.w, vp.h);
  }, [vp.w, vp.h]);

  useEffect(() => {
    game.paused = shop || pause || !!result;
    if (game.paused) game.input.firing = false;
  }, [game, shop, pause, result]);

  useEffect(() => {
    if (!hint) return;
    const t = window.setTimeout(() => setHint(false), 9000);
    return () => window.clearTimeout(t);
  }, [hint]);

  // auto-pause when the tab loses focus
  useEffect(() => {
    const vis = () => {
      if (document.hidden) setPause(true);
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
    if (game.useItem(id)) force();
    else sound.play('deny');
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
    game.input.x = ((e.clientX - r.left) / r.width) * W;
    game.input.y = ((e.clientY - r.top) / r.height) * H;
  };

  const quit = () => {
    // an abandoned endless run still counts towards the best-wave record
    if (p.mode === 'endless' && !result) p.onFinish(game.result());
    p.onExit();
  };
  const coarse = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  const lost = result && !result.won;
  const finalWin = result?.won && p.level >= CAMPAIGN_LEVELS;

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-ink">
      <div className="relative flex flex-col" style={{ width: vp.w }}>
        <div className={vp.portrait ? '' : 'pointer-events-none absolute inset-x-0 top-0 z-10'}>
          <HudTop hud={hud} portrait={vp.portrait} mode={p.mode} muted={p.muted} onShop={openShop} onPause={() => setPause(true)} onMute={p.onMute} />
        </div>

        <div className="relative overflow-hidden" style={{ width: vp.w, height: vp.h }}>
          <canvas
            ref={canvasRef}
            className="block cursor-none touch-none"
            style={{ width: vp.w, height: vp.h }}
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
            <div className="chip pop-in absolute left-1/2 top-[38%] flex -translate-x-1/2 flex-col items-center gap-[0.6rem] px-[1.2rem] py-[0.9rem] text-center">
              <div className="text-[0.85rem] uppercase tracking-[0.18em] text-bone/70">
                Next wave in <span className="font-bold tabular-nums text-gold">{Math.max(0, Math.ceil(hud.inter))}s</span>
              </div>
              <div className="flex gap-[0.5rem]">
                <button className="btn btn-primary text-[0.9rem]" onClick={() => game.startNextWave()}>
                  <Play className="h-[1rem] w-[1rem]" />
                  Start now
                </button>
                <button className="btn btn-gold text-[0.9rem]" onClick={openShop}>
                  <ShoppingCart className="h-[1rem] w-[1rem]" />
                  Armory
                </button>
              </div>
            </div>
          )}

          {hint && !vp.portrait && (
            <div className="chip pointer-events-none absolute bottom-[5.2rem] left-1/2 -translate-x-1/2 whitespace-nowrap px-[0.9rem] py-[0.45rem] text-[0.8rem] text-bone/85">
              {coarse ? (
                <>
                  <b className="text-gold">Touch and hold</b> the field to aim and fire · tap the buttons below for gear
                </>
              ) : (
                <>
                  <b className="text-gold">Hold click</b> to fire · <b className="text-gold">R</b> reload · <b className="text-gold">1–3</b> weapons ·{' '}
                  <b className="text-gold">Q</b> grenade · <b className="text-gold">B</b> armory
                </>
              )}
            </div>
          )}
        </div>

        <div className={vp.portrait ? '' : 'pointer-events-none absolute inset-x-0 bottom-0 z-10'}>
          <HudBottom hud={hud} profile={p.profile} portrait={vp.portrait} onWeapon={(id) => game.selectWeapon(id)} onItem={useItem} onReload={() => game.reload()} />
        </div>
        {vp.portrait && <p className="px-[1rem] pt-[0.4rem] text-center text-[0.8rem] text-bone/50">Tip: rotate your device for a bigger battlefield.</p>}
      </div>

      {/* ------------------------------------------------------------ pause */}
      {pause && !shop && !result && (
        <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/70 p-[1rem] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Paused">
          <div className="panel pop-in my-auto flex w-full max-w-[22rem] flex-col gap-[0.6rem] p-[1.3rem]">
            <h2 className="mb-[0.3rem] text-center font-display text-[2.2rem] leading-none tracking-wide">PAUSED</h2>
            <button className="btn btn-primary text-[1rem]" onClick={() => setPause(false)} autoFocus>
              <Play className="h-[1.1rem] w-[1.1rem]" />
              Resume
            </button>
            <button className="btn btn-gold text-[1rem]" onClick={openShop}>
              <ShoppingCart className="h-[1.1rem] w-[1.1rem]" />
              Armory
            </button>
            <button className="btn btn-ghost text-[1rem]" onClick={p.onRetry}>
              <RotateCcw className="h-[1.1rem] w-[1.1rem]" />
              Restart
            </button>
            <div className="flex gap-[0.6rem]">
              <button className="btn btn-ghost flex-1 text-[0.9rem]" onClick={p.onMute}>
                {p.muted ? <VolumeX className="h-[1.1rem] w-[1.1rem]" /> : <Volume2 className="h-[1.1rem] w-[1.1rem]" />}
                {p.muted ? 'Muted' : 'Sound'}
              </button>
              <button className="btn btn-ghost flex-1 text-[0.9rem]" onClick={toggleFullscreen}>
                <Maximize className="h-[1.1rem] w-[1.1rem]" />
                Full
              </button>
            </div>
            <button className="btn btn-ghost text-[1rem]" onClick={quit}>
              <Home className="h-[1.1rem] w-[1.1rem]" />
              Quit to menu
            </button>
            <p className="mt-[0.3rem] text-center text-[0.78rem] leading-snug text-bone/55">
              {p.mode === 'campaign' ? 'Coins you earned so far are kept if you quit.' : 'Quitting ends this endless run.'}
            </p>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------- result */}
      {result && !shop && (
        <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/70 p-[1rem] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Battle report">
          <div className="panel pop-in my-auto w-full max-w-[28rem] p-[1.4rem] text-center">
            <div className={`mx-auto flex h-[3.6rem] w-[3.6rem] items-center justify-center rounded-full ${lost ? 'bg-blood/20 text-blood' : 'bg-toxic/20 text-toxic'}`}>
              {lost ? <Skull className="h-[2rem] w-[2rem]" /> : <Trophy className="h-[2rem] w-[2rem]" />}
            </div>
            <h2 className={`mt-[0.7rem] font-display text-[2.1rem] leading-none tracking-wide ${lost ? 'text-blood' : 'text-toxic'}`}>
              {p.mode === 'endless' ? 'OVERRUN' : lost ? 'OVERRUN' : finalWin ? 'CAMPAIGN COMPLETE' : `LEVEL ${result.level} CLEARED`}
            </h2>
            <p className="mt-[0.5rem] text-[0.95rem] text-bone/70">
              {p.mode === 'endless'
                ? `You survived ${result.level - 1} ${result.level - 1 === 1 ? 'wave' : 'waves'} and fell on wave ${result.level}. Best: ${Math.max(p.best, result.level - 1)}.`
                : lost
                  ? 'The wall fell — but you keep every coin. Upgrade and try again.'
                  : finalWin
                    ? 'The Dead King is dust. The bastion stands. Endless mode awaits.'
                    : 'The bastion holds. Spend your loot before the next assault.'}
            </p>
            {p.mode === 'campaign' && result.won && (
              <div className="mt-[0.8rem] flex justify-center gap-[0.4rem]" aria-label={`${result.stars} of 3 stars`}>
                {[1, 2, 3].map((s) => (
                  <Star key={s} className={`h-[2.2rem] w-[2.2rem] ${s <= result.stars ? 'fill-gold text-gold' : 'text-white/20'}`} />
                ))}
              </div>
            )}
            <dl className="mt-[1rem] grid grid-cols-2 gap-[0.5rem] text-left text-[0.9rem]">
              {[
                ['Kills', result.kills.toLocaleString()],
                ['Accuracy', `${Math.round(result.accuracy * 100)}%`],
                ['Headshots', result.headshots.toLocaleString()],
                ['Wall left', `${Math.round(result.hpPct * 100)}%`],
                ['Coins looted', `+${result.coins.toLocaleString()}`],
                [p.mode === 'campaign' ? 'Clear bonus' : 'Wave bonuses', `+${result.bonus.toLocaleString()}`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between rounded-md bg-black/35 px-[0.7rem] py-[0.45rem]">
                  <dt className="text-bone/55">{k}</dt>
                  <dd className="font-bold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            {p.mode === 'campaign' && (
              <div className="mt-[0.7rem] flex items-center justify-center gap-[0.4rem] text-[0.95rem] font-bold text-gold">
                <Coins className="h-[1.1rem] w-[1.1rem]" />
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
    </div>
  );
}
