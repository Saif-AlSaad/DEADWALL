import { useEffect, useRef } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export const isNativeAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export function isTouchInterface(): boolean {
  if (isNativeAndroid()) return true;
  if (typeof window === 'undefined') return false;
  return !!window.matchMedia?.('(pointer: coarse)').matches;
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

/** Requests fullscreen and locks horizontal landscape orientation when supported (e.g. Android Chrome). */
export async function enterLandscapeFullscreen(): Promise<void> {
  if (isNativeAndroid()) return;
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      try {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } catch {
        await el.requestFullscreen();
      }
    }
  } catch {
    /* fullscreen not supported */
  }
  try {
    const ori = screen.orientation as LockableOrientation | undefined;
    await ori?.lock?.('landscape');
  } catch {
    /* orientation lock requires fullscreen or supported mobile browser */
  }
}

export function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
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
