import { useEffect, useRef } from 'react';
import type { TrapId, TurretId, WeaponId, ZombieId } from '../game/data';
import { drawPortrait, drawTrap, drawTurret } from '../game/render';
import { drawWeaponFit } from '../game/weaponArt';

export function WeaponIcon({ id, className, dim }: { id: WeaponId; className?: string; dim?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d')!;
    const animated = !dim && (id === 'minigun' || id === 'plasma') && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const renderFrame = (t: number) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      drawWeaponFit(c, id, cv.width, cv.height, 0.08, t);
    };
    if (!animated) {
      renderFrame(0.3);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      renderFrame((now - t0) / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [id, dim]);
  return <canvas ref={ref} width={256} height={112} className={`${className ?? ''} ${dim ? 'opacity-45 grayscale' : ''}`} aria-hidden="true" />;
}

const TURRET_FIT: Record<TurretId, { x: number; y: number; s: number; aim: boolean }> = {
  gun: { x: 112, y: 130, s: 2.35, aim: true },
  mortar: { x: 124, y: 130, s: 2.35, aim: false },
  frost: { x: 128, y: 138, s: 1.65, aim: false },
  tesla: { x: 128, y: 140, s: 1.62, aim: false },
  laser: { x: 120, y: 130, s: 2.35, aim: true },
};

export function TurretIcon({ id, level, className }: { id: TurretId; level: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d')!;
    const fit = TURRET_FIT[id];
    const lv = Math.max(1, level);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const renderFrame = (t: number) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      c.setTransform(fit.s, 0, 0, fit.s, 0, 0);
      const angle = fit.aim && !reduced ? -0.22 + Math.sin(t * 1.4) * 0.16 : -0.25;
      drawTurret(c, id, fit.x / fit.s, fit.y / fit.s, lv, angle, 0, t);
    };
    if (reduced) {
      renderFrame(1.2);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      renderFrame((now - t0) / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [id, level]);
  return <canvas ref={ref} width={256} height={160} className={className} aria-hidden="true" />;
}

export function TrapIcon({ id, className }: { id: TrapId; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d')!;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const renderFrame = (t: number) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      c.setTransform(3.6, 0, 0, 3.6, 0, 0);
      drawTrap(c, id, cv.width / 7.2, (cv.height * 0.62) / 3.6, t);
    };
    if (reduced) {
      renderFrame(1.2);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      renderFrame((now - t0) / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [id]);
  return <canvas ref={ref} width={256} height={160} className={className} aria-hidden="true" />;
}

export function ZombiePortrait({ type, className }: { type: ZombieId; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d')!;
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      drawPortrait(c, type, cv.width, cv.height, (now - t0) / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [type]);
  return <canvas ref={ref} width={320} height={320} className={className} aria-hidden="true" />;
}
