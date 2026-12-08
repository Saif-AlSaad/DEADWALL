import { useEffect, useState } from 'react';
import { registerPlugin } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { isNativeAndroid } from './platform';

const PUBLIC_BASE_URL = 'https://saif-alsaad.github.io/DEADWALL';
export const UPDATE_MANIFEST_URL = `${PUBLIC_BASE_URL}/version.json`;
export const DEFAULT_BUNDLE_URL = `${PUBLIC_BASE_URL}/index.html`;
export const APK_DOWNLOAD_URL =
  'https://github.com/Saif-AlSaad/DEADWALL/releases/latest/download/DEADWALL.apk';

export const APP_BUILD_HASH: string =
  typeof __DEADWALL_BUILD_HASH__ !== 'undefined' ? __DEADWALL_BUILD_HASH__ : 'dev';

export interface RemoteRelease {
  version: string;
  versionName?: string;
  bundleUrl: string;
  builtAt?: string;
}

export interface InstalledVersion {
  versionCode: number;
  versionName: string;
  buildHash: string;
  usingOta?: boolean;
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'applying'
  | 'error';

export interface UpdateState {
  online: boolean;
  installed: InstalledVersion;
  status: UpdateStatus;
  remote: RemoteRelease | null;
  error: string | null;
  lastChecked: number | null;
}

interface ApkUpdaterPlugin {
  getVersion(): Promise<{ versionCode: number; versionName: string; usingOta?: boolean; otaVersion?: string }>;
  checkUpdate(opts: { manifestUrl: string }): Promise<{
    online: boolean;
    version?: string;
    versionName?: string;
    bundleUrl?: string;
    builtAt?: string;
  }>;
  applyUpdate(opts: { bundleUrl: string; version: string }): Promise<{ updated: boolean; version: string; path: string }>;
  saveProgressBackup(opts: { snapshot: string }): Promise<void>;
  loadProgressBackup(): Promise<{ snapshot: string | null }>;
}

const ApkUpdater = registerPlugin<ApkUpdaterPlugin>('ApkUpdater');

const FALLBACK_VERSION: InstalledVersion = {
  versionCode: 1,
  versionName: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '1.0.0',
  buildHash: APP_BUILD_HASH,
};

let state: UpdateState = {
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  installed: FALLBACK_VERSION,
  status: 'idle',
  remote: null,
  error: null,
  lastChecked: null,
};

const listeners = new Set<() => void>();
let initialized = false;
let autoCheckEnabled = true;

function emit(patch: Partial<UpdateState>) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

export async function syncNativeProgressBackup(rawSaveJson: string): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await ApkUpdater.saveProgressBackup({ snapshot: rawSaveJson });
  } catch {
    /* ignore native backup failures */
  }
}

export async function loadNativeProgressBackup(): Promise<string | null> {
  if (!isNativeAndroid()) return null;
  try {
    const res = await ApkUpdater.loadProgressBackup();
    return res?.snapshot ?? null;
  } catch {
    return null;
  }
}

export async function initUpdater(autoCheck: boolean) {
  autoCheckEnabled = autoCheck;
  if (initialized) return;
  initialized = true;

  if (isNativeAndroid()) {
    try {
      const info = await ApkUpdater.getVersion();
      emit({
        installed: {
          versionCode: info.versionCode,
          versionName: info.versionName,
          buildHash: info.otaVersion || APP_BUILD_HASH,
          usingOta: info.usingOta,
        },
      });
    } catch {
      /* fallback version already set */
    }
    try {
      const status = await Network.getStatus();
      emit({ online: status.connected });
      void Network.addListener('networkStatusChange', (s) => {
        const wasOffline = !state.online;
        emit({ online: s.connected });
        if (s.connected && wasOffline && autoCheckEnabled) {
          void checkForUpdates(false);
        }
      });
    } catch {
      /* ignore network plugin error */
    }
  } else if (typeof window !== 'undefined') {
    const onNet = () => {
      const wasOffline = !state.online;
      emit({ online: navigator.onLine });
      if (navigator.onLine && wasOffline && autoCheckEnabled) {
        void checkForUpdates(false);
      }
    };
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
  }

  if (autoCheckEnabled && state.online) {
    void checkForUpdates(false);
  }
}

export function setAutoCheckPreference(enabled: boolean) {
  autoCheckEnabled = enabled;
  if (enabled && state.online && state.status === 'idle') {
    void checkForUpdates(false);
  }
}

export async function checkForUpdates(manual = false): Promise<void> {
  if (!state.online) {
    if (manual) emit({ status: 'error', error: 'You are offline. Connect to the internet to check for updates.' });
    return;
  }
  if (state.status === 'checking' || state.status === 'downloading') return;
  if (!manual && state.lastChecked && Date.now() - state.lastChecked < 10 * 60 * 1000) return;

  emit({ status: 'checking', error: null });
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 8000);

  try {
    let remote: RemoteRelease | null = null;
    if (isNativeAndroid()) {
      const res = await ApkUpdater.checkUpdate({ manifestUrl: UPDATE_MANIFEST_URL });
      if (!res.online || !res.version) {
        emit({
          status: manual ? 'error' : 'idle',
          error: manual ? 'Could not reach update server. Check connection and try again.' : null,
        });
        return;
      }
      remote = {
        version: res.version,
        versionName: res.versionName || undefined,
        bundleUrl: res.bundleUrl || DEFAULT_BUNDLE_URL,
        builtAt: res.builtAt,
      };
    } else {
      const res = await fetch(`${UPDATE_MANIFEST_URL}?t=${Date.now()}`, {
        cache: 'no-store',
        signal: ctrl.signal,
      });
      if (res.status === 404) {
        emit({ remote: null, lastChecked: Date.now(), status: 'up-to-date', error: null });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      remote = (await res.json()) as RemoteRelease;
    }

    if (!remote || !remote.version) {
      throw new Error('Invalid update manifest');
    }
    const isNewer = remote.version !== state.installed.buildHash;
    emit({
      remote,
      lastChecked: Date.now(),
      status: isNewer ? 'available' : 'up-to-date',
      error: null,
    });
  } catch (err) {
    if (manual) {
      emit({
        status: 'error',
        error: err instanceof Error ? `Update check failed (${err.message})` : 'Update check failed',
      });
    } else {
      emit({ status: 'idle', error: null });
    }
  } finally {
    window.clearTimeout(timer);
  }
}

export async function downloadAndInstallUpdate(onBeforeReload?: () => Promise<void> | void): Promise<void> {
  const remote = state.remote;
  if (!remote) return;

  if (!isNativeAndroid()) {
    window.location.reload();
    return;
  }

  emit({ status: 'downloading', error: null });
  try {
    if (onBeforeReload) await onBeforeReload();
    emit({ status: 'applying' });
    await ApkUpdater.applyUpdate({
      bundleUrl: remote.bundleUrl || DEFAULT_BUNDLE_URL,
      version: remote.version,
    });
    window.location.reload();
  } catch (err) {
    emit({
      status: 'error',
      error: err instanceof Error ? err.message : 'Update failed',
    });
  }
}

export function useUpdateState(autoCheck: boolean): UpdateState {
  const [, bump] = useState(0);

  useEffect(() => {
    const onChange = () => bump((n) => n + 1);
    listeners.add(onChange);
    void initUpdater(autoCheck);
    return () => {
      listeners.delete(onChange);
    };
  }, [autoCheck]);

  useEffect(() => {
    setAutoCheckPreference(autoCheck);
  }, [autoCheck]);

  return state;
}
