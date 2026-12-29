import { useEffect, useRef } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

export const isNativeAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export function isTouchInterface(): boolean {
  if (isNativeAndroid()) return true;
  if (typeof window === 'undefined') return false;
  return !!window.matchMedia?.('(pointer: coarse)').matches;
}

let lowPerfLatched = false;

/** Detects budget mobile hardware or sessions that already hit sustained frame drops. */
export function isLowEndDevice(): boolean {
  if (lowPerfLatched) return true;
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  if (typeof mem === 'number' && mem <= 2) return true;
  if (isTouchInterface()) {
    if (typeof mem === 'number' && mem <= 4) return true;
    if (typeof cores === 'number' && cores > 0 && cores <= 4) return true;
  }
  return false;
}

/** Latches low-performance rendering mode (1.0x DPR cap) for the current session. */
export function markLowPerfDevice(): void {
  lowPerfLatched = true;
}

/** Returns safe canvas DPR cap based on viewport class and device capability. */
export function getPreferredMaxDpr(compactOrTouch: boolean): number {
  if (isLowEndDevice()) return 1;
  return compactOrTouch ? 1.5 : 2;
}

let hapticsEnabled = true;
let lastHapticAt = 0;

export function setHapticsEnabled(enabled: boolean) {
  hapticsEnabled = enabled;
}

export function triggerHaptic(kind: 'light' | 'medium' | 'heavy' = 'light', minGapMs = 65) {
  if (!hapticsEnabled || !isNativeAndroid()) return;
  const now = performance.now();
  if (now - lastHapticAt < minGapMs) return;
  lastHapticAt = now;
  const style =
    kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
  void Haptics.impact({ style }).catch(() => {
    /* ignore unsupported devices */
  });
}

/** Registers an Android hardware Back button handler cleanly for the active screen. */
export function useAndroidBack(handler: () => void) {
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    if (!isNativeAndroid()) return;
    let alive = true;
    const listener = App.addListener('backButton', () => {
      if (alive) ref.current();
    });
    return () => {
      alive = false;
      void listener.then((h) => h.remove());
    };
  }, []);
}

/** Notifies when the native app moves between foreground and background. */
export function useAppLifecycle(onBackground: () => void, onForeground?: () => void) {
  const bgRef = useRef(onBackground);
  const fgRef = useRef(onForeground);
  bgRef.current = onBackground;
  fgRef.current = onForeground;

  useEffect(() => {
    if (!isNativeAndroid()) return;
    let alive = true;
    const listener = App.addListener('appStateChange', ({ isActive }) => {
      if (!alive) return;
      if (isActive) fgRef.current?.();
      else bgRef.current();
    });
    return () => {
      alive = false;
      void listener.then((h) => h.remove());
    };
  }, []);
}

export function exitAndroidApp() {
  if (isNativeAndroid()) {
    void App.exitApp();
  }
}

type LockableOrientation = ScreenOrientation & { lock?: (orientation: string) => Promise<void>; unlock?: () => void };
type WebkitFullscreenEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

let userExitedFullscreen = false;

export function ensureNativeFullscreen(): void {
  if (!isNativeAndroid()) return;
  void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  void StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  void StatusBar.hide().catch(() => {});
}

export function shouldAutoEnterLandscape(): boolean {
  return !userExitedFullscreen && !isNativeAndroid() && isTouchInterface();
}

/** Requests fullscreen and locks horizontal landscape orientation when supported (e.g. Android Chrome). */
export async function enterLandscapeFullscreen(): Promise<{ fullscreen: boolean; locked: boolean }> {
  if (isNativeAndroid()) {
    ensureNativeFullscreen();
    return { fullscreen: true, locked: true };
  }
  userExitedFullscreen = false;
  let fullscreen = !!document.fullscreenElement;
  try {
    const el = document.documentElement as WebkitFullscreenEl;
    if (!fullscreen) {
      if (el.requestFullscreen) {
        try {
          await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } catch {
          await el.requestFullscreen();
        }
        fullscreen = !!document.fullscreenElement;
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        fullscreen = !!document.fullscreenElement;
      }
    }
  } catch {
    /* fullscreen not supported */
  }
  let locked = false;
  try {
    const ori = screen.orientation as LockableOrientation | undefined;
    if (ori?.lock) {
      try {
        await ori.lock('landscape');
        locked = true;
      } catch {
        await ori.lock('landscape-primary');
        locked = true;
      }
    }
  } catch {
    /* orientation lock requires fullscreen or supported mobile browser */
  }
  return { fullscreen, locked };
}

export function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      userExitedFullscreen = true;
      try {
        (screen.orientation as LockableOrientation | undefined)?.unlock?.();
      } catch {
        /* ignore */
      }
      void document.exitFullscreen();
    } else {
      void enterLandscapeFullscreen();
    }
  } catch {
    /* not supported */
  }
}
