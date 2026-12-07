import { useEffect, useState } from 'react';
import { isTouchInterface } from '../game/platform';

export interface Viewport {
  vw: number;
  vh: number;
  /** Size of the 16:9 battlefield in CSS pixels. */
  w: number;
  h: number;
  portrait: boolean;
  /** Short landscape screens (such as horizontal phones). */
  compact: boolean;
  touch: boolean;
}

function calc(): Viewport {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const portrait = vh > vw * 1.1;
  const compact = !portrait && vh <= 520;
  const w = portrait ? vw : Math.min(vw, (vh * 16) / 9);
  return { vw, vh, w, h: (w * 9) / 16, portrait, compact, touch: isTouchInterface() };
}

function applyRootScale(v: Viewport) {
  // The whole UI is sized in rem, so it scales with the battlefield but never
  // drops below a readable size on small screens.
  const fs = v.portrait ? Math.min(18, Math.max(12, v.vw / 32)) : Math.min(24, Math.max(12, (v.w / 1280) * 16));
  document.documentElement.style.fontSize = `${fs.toFixed(2)}px`;
}

export function useViewport(): Viewport {
  const [v, setV] = useState(calc);
  useEffect(() => {
    const on = () => {
      const n = calc();
      applyRootScale(n);
      setV(n);
    };
    on();
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);
  return v;
}
