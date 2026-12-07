import { useEffect, useRef } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export const isNativeAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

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
