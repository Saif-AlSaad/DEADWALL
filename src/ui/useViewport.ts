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
  // The whole UI is sized in rem; keep Android/touch screens comfortably large without crowding short viewports.
  const minFs = v.touch ? Math.min(14.5, Math.max(13, v.vh / 28)) : 12;
  const fs = v.portrait
    ? Math.min(18, Math.max(13, v.vw / 30))
    : Math.min(24, Math.max(minFs, (v.w / 1280) * 16));
  document.documentElement.style.fontSize = `${fs.toFixed(2)}px`;
}

export function useViewport(): Viewport {
  const [v, setV] = useState(calc);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const n = calc();
      applyRootScale(n);
      setV((prev) =>
        prev.vw === n.vw &&
        prev.vh === n.vh &&
        prev.portrait === n.portrait &&
        prev.compact === n.compact &&
        prev.touch === n.touch
          ? prev
          : n
      );
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);
  return v;
}
