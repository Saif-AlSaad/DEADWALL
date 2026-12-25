import { useEffect, useRef } from 'react';
import type { TrapId, TurretId, WeaponId, ZombieId } from '../game/data';
import { drawPortrait, drawTrap, drawTurret } from '../game/render';
import { drawWeaponFit } from '../game/weaponArt';

const TICK_MS = 50; // ~20 FPS for decorative preview canvases
type TickerCb = (t: number) => void;

const tickerCbs = new Set<TickerCb>();
let tickerRaf = 0;
let tickerStart = 0;
let tickerLast = 0;

function runTicker(now: number) {
  if (tickerCbs.size === 0) {
    tickerRaf = 0;
    return;
  }
  if (now - tickerLast >= TICK_MS) {
    tickerLast = now;
    const t = (now - tickerStart) / 1000;
    tickerCbs.forEach((cb) => cb(t));
  }
  tickerRaf = requestAnimationFrame(runTicker);
}

function subscribeTicker(cb: TickerCb): () => void {
  tickerCbs.add(cb);
  if (!tickerRaf) {
    tickerStart = performance.now();
    tickerLast = tickerStart - TICK_MS;
    tickerRaf = requestAnimationFrame(runTicker);
  }
  return () => {
    tickerCbs.delete(cb);
    if (tickerCbs.size === 0 && tickerRaf) {
      cancelAnimationFrame(tickerRaf);
      tickerRaf = 0;
    }
  };
}

/** Shared hook: draws once immediately, then animates on the shared 20 FPS ticker only while visible. */
function usePreviewCanvas(
  ref: React.RefObject<HTMLCanvasElement | null>,
  draw: (cv: HTMLCanvasElement, c: CanvasRenderingContext2D, t: number) => void,
  animated: boolean,
  deps: readonly unknown[]
) {
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d');
    if (!c) return;

    const render = (t: number) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      draw(cv, c, t);
    };

    const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!animated || reduced) {
      render(1.2);
      return;
    }

    render(0.3);
    let unsub: (() => void) | null = null;
    const start = () => {
      if (!unsub) unsub = subscribeTicker(render);
    };
    const stop = () => {
      if (unsub) {
        unsub();
        unsub = null;
      }
    };

    if (typeof IntersectionObserver !== 'undefined') {
      const obs = new IntersectionObserver(
        (entries) => {
          const vis = entries[0]?.isIntersecting ?? true;
          if (vis) start();
          else stop();
        },
        { rootMargin: '64px' }
      );
      obs.observe(cv);
      return () => {
        stop();
        obs.disconnect();
      };
    }

    start();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function WeaponIcon({ id, className, dim }: { id: WeaponId; className?: string; dim?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const animated = !dim && (id === 'minigun' || id === 'plasma' || id === 'shredder' || id === 'arc_cannon' || id === 'railgun');
  usePreviewCanvas(
    ref,
    (cv, c, t) => {
      c.clearRect(0, 0, cv.width, cv.height);
      drawWeaponFit(c, id, cv.width, cv.height, 0.03, t);
    },
    animated,
    [id, dim]
  );
  return <canvas ref={ref} width={384} height={160} className={`${className ?? ''} ${dim ? 'opacity-45 grayscale' : ''}`} aria-hidden="true" />;
}

const TURRET_FIT: Record<TurretId, { x: number; y: number; s: number; aim: boolean }> = {
  gun: { x: 168, y: 194, s: 3.75, aim: true },
  mortar: { x: 188, y: 196, s: 3.75, aim: false },
  frost: { x: 190, y: 204, s: 2.7, aim: false },
  tesla: { x: 192, y: 206, s: 2.55, aim: false },
  laser: { x: 178, y: 196, s: 3.75, aim: true },
  flame: { x: 184, y: 198, s: 3.15, aim: true },
  missile: { x: 190, y: 200, s: 3.05, aim: true },
};

export function TurretIcon({ id, level, className }: { id: TurretId; level: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fit = TURRET_FIT[id];
  const lv = Math.max(1, level);
  usePreviewCanvas(
    ref,
    (cv, c, t) => {
      c.clearRect(0, 0, cv.width, cv.height);
      c.setTransform(fit.s, 0, 0, fit.s, 0, 0);
      const angle = fit.aim ? -0.22 + Math.sin(t * 1.4) * 0.16 : -0.22;
      drawTurret(c, id, fit.x / fit.s, fit.y / fit.s, lv, angle, 0, t);
    },
    true,
    [id, level]
  );
  return <canvas ref={ref} width={384} height={224} className={className} aria-hidden="true" />;
}

export function TrapIcon({ id, className }: { id: TrapId; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  usePreviewCanvas(
    ref,
    (cv, c, t) => {
      c.clearRect(0, 0, cv.width, cv.height);
      c.setTransform(6.8, 0, 0, 6.8, 0, 0);
      drawTrap(c, id, cv.width / 13.6, (cv.height * 0.65) / 6.8, t);
    },
    true,
    [id]
  );
  return <canvas ref={ref} width={384} height={224} className={className} aria-hidden="true" />;
}

export function ZombiePortrait({ type, className, res = 224 }: { type: ZombieId; className?: string; res?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  usePreviewCanvas(
    ref,
    (cv, c, t) => {
      drawPortrait(c, type, cv.width, cv.height, t);
    },
    true,
    [type, res]
  );
  return <canvas ref={ref} width={res} height={res} className={className} aria-hidden="true" />;
}
