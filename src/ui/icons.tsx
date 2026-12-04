import { useEffect, useRef } from 'react';
import type { TurretId, WeaponId, ZombieId } from '../game/data';
import { drawPortrait, drawTurret } from '../game/render';
import { drawWeaponFit } from '../game/weaponArt';

export function WeaponIcon({ id, className, dim }: { id: WeaponId; className?: string; dim?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    drawWeaponFit(c, id, cv.width, cv.height, 0.04, 0.3);
  }, [id]);
  return <canvas ref={ref} width={256} height={112} className={`${className ?? ''} ${dim ? 'opacity-45 grayscale' : ''}`} aria-hidden="true" />;
}

export function TurretIcon({ id, level, className }: { id: TurretId; level: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(3, 0, 0, 3, 0, 0);
    drawTurret(c, id, 30, 54, Math.max(1, level), -0.3, 0, 1.2);
  }, [id, level]);
  return <canvas ref={ref} width={192} height={192} className={className} aria-hidden="true" />;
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
