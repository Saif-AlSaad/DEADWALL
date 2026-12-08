import { useEffect, useState } from 'react';
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { isNativeAndroid } from './platform';

export const UPDATE_MANIFEST_URL =
  'https://github.com/Saif-AlSaad/DEADWALL/releases/latest/download/version.json';
export const OFFLINE_APK_URL =
  'https://github.com/Saif-AlSaad/DEADWALL/releases/latest/download/deadwall.apk';
export const RELEASES_PAGE_URL =
  'https://github.com/Saif-AlSaad/DEADWALL/releases';
const GITHUB_API_LATEST_URL =
  'https://api.github.com/repos/Saif-AlSaad/DEADWALL/releases/latest';

export interface RemoteRelease {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  notes?: string;
}

export interface InstalledVersion {
  versionCode: number;
  versionName: string;
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'needs-permission'
  | 'installing'
  | 'error';

export interface UpdateState {
  online: boolean;
  installed: InstalledVersion;
  status: UpdateStatus;
  remote: RemoteRelease | null;
  progress: number;
  error: string | null;
  lastChecked: number | null;
}

interface ApkUpdaterPlugin {
  getVersion(): Promise<InstalledVersion>;
  canInstallPackages(): Promise<{ allowed: boolean }>;
  openInstallSettings(): Promise<void>;
  installDownloaded(): Promise<{ status: 'installing' | 'needs_permission' }>;
  fetchManifest(opts: { url: string }): Promise<{ notFound?: boolean; body?: string }>;
  downloadAndInstall(opts: { url: string }): Promise<{ status: 'installing' | 'needs_permission' }>;
  addListener(
    eventName: 'downloadProgress',
    cb: (data: { progress: number; received: number; total: number }) => void
  ): Promise<PluginListenerHandle>;
}

const ApkUpdater = registerPlugin<ApkUpdaterPlugin>('ApkUpdater');

const FALLBACK_VERSION: InstalledVersion = {
  versionCode: 1,
  versionName: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '1.0.0',
};

let state: UpdateState = {
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  installed: FALLBACK_VERSION,
  status: 'idle',
  remote: null,
  progress: 0,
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

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function isNewer(remote: RemoteRelease, installed: InstalledVersion): boolean {
  if (isNativeAndroid()) return remote.versionCode > installed.versionCode;
  return compareSemver(remote.versionName, installed.versionName) > 0;
}

export async function initUpdater(autoCheck: boolean) {
  autoCheckEnabled = autoCheck;
  if (initialized) return;
  initialized = true;

  if (isNativeAndroid()) {
    try {
      const info = await ApkUpdater.getVersion();
      emit({ installed: info });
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
      const res = await ApkUpdater.fetchManifest({ url: `${UPDATE_MANIFEST_URL}?t=${Date.now()}` });
      if (res.notFound || !res.body) {
        emit({ remote: null, lastChecked: Date.now(), status: 'up-to-date', error: null });
        return;
      }
      remote = JSON.parse(res.body) as RemoteRelease;
    } else {
      const res = await fetch(GITHUB_API_LATEST_URL, {
        cache: 'no-store',
        signal: ctrl.signal,
      });
      if (res.status === 404) {
        emit({ remote: null, lastChecked: Date.now(), status: 'up-to-date', error: null });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rel = (await res.json()) as {
        tag_name?: string;
        body?: string;
        assets?: { name?: string; browser_download_url?: string }[];
      };
      const apk = rel.assets?.find((a) => a.name?.endsWith('.apk'));
      if (rel.tag_name && apk?.browser_download_url) {
        const versionName = rel.tag_name.replace(/^v/i, '');
        remote = {
          versionCode: state.installed.versionCode + (compareSemver(versionName, state.installed.versionName) > 0 ? 1 : 0),
          versionName,
          apkUrl: apk.browser_download_url,
          notes: rel.body?.trim() || undefined,
        };
      } else {
        emit({ remote: null, lastChecked: Date.now(), status: 'up-to-date', error: null });
        return;
      }
    }

    if (!remote || typeof remote.versionCode !== 'number' || !remote.apkUrl) {
      throw new Error('Invalid update manifest');
    }
    emit({
      remote,
      lastChecked: Date.now(),
      status: isNewer(remote, state.installed) ? 'available' : 'up-to-date',
      error: null,
    });
  } catch (err) {
    // Auto background checks stay silent if offline/blocked/not yet published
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

export async function downloadAndInstallUpdate(): Promise<void> {
  const remote = state.remote;
  if (!remote?.apkUrl) return;

  if (!isNativeAndroid()) {
    window.open(remote.apkUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  let progHandle: PluginListenerHandle | null = null;
  emit({ status: 'downloading', progress: 0, error: null });
  try {
    progHandle = await ApkUpdater.addListener('downloadProgress', (d) => {
      emit({ progress: d.progress });
    });
    const res = await ApkUpdater.downloadAndInstall({ url: remote.apkUrl });
    emit({ status: res.status === 'needs_permission' ? 'needs-permission' : 'installing', progress: 100 });
  } catch (err) {
    emit({
      status: 'error',
      error: err instanceof Error ? err.message : 'Download failed',
    });
  } finally {
    void progHandle?.remove();
  }
}

export async function openInstallPermissionSettings(): Promise<void> {
  if (!isNativeAndroid()) return;
  await ApkUpdater.openInstallSettings();
}

export async function installPendingApk(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    const res = await ApkUpdater.installDownloaded();
    emit({ status: res.status === 'needs_permission' ? 'needs-permission' : 'installing', error: null });
  } catch (err) {
    emit({ status: 'error', error: err instanceof Error ? err.message : 'Install failed' });
  }
}

function triggerBrowserDownload(url: string, filename?: string) {
  const a = document.createElement('a');
  a.href = url;
  if (filename) a.download = filename;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Downloads the offline Android APK from the latest GitHub Release (or falls back cleanly). */
export async function downloadOfflineApk(): Promise<{ ok: boolean; url: string; reason?: string }> {
  if (isNativeAndroid()) {
    if (!state.online) {
      return { ok: false, url: OFFLINE_APK_URL, reason: 'Offline — connect to the internet first.' };
    }
    if (state.remote?.apkUrl) {
      await downloadAndInstallUpdate();
      return { ok: true, url: state.remote.apkUrl };
    }
    await checkForUpdates(true);
    if (state.remote?.apkUrl) {
      await downloadAndInstallUpdate();
      return { ok: true, url: state.remote.apkUrl };
    }
    return { ok: false, url: RELEASES_PAGE_URL, reason: 'No published APK release found yet.' };
  }

  if (state.remote?.apkUrl) {
    triggerBrowserDownload(state.remote.apkUrl, 'deadwall.apk');
    return { ok: true, url: state.remote.apkUrl };
  }

  try {
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(GITHUB_API_LATEST_URL, { cache: 'no-store', signal: ctrl.signal });
    window.clearTimeout(t);
    if (res.ok) {
      const rel = (await res.json()) as {
        tag_name?: string;
        body?: string;
        assets?: { name?: string; browser_download_url?: string }[];
      };
      const apk = rel.assets?.find((a) => a.name?.endsWith('.apk'));
      if (apk?.browser_download_url) {
        if (rel.tag_name) {
          const versionName = rel.tag_name.replace(/^v/i, '');
          emit({
            remote: {
              versionCode: state.installed.versionCode,
              versionName,
              apkUrl: apk.browser_download_url,
              notes: rel.body?.trim() || undefined,
            },
          });
        }
        triggerBrowserDownload(apk.browser_download_url, apk.name || 'deadwall.apk');
        return { ok: true, url: apk.browser_download_url };
      }
    }
  } catch {
    /* network or rate limit fallback below */
  }

  return {
    ok: false,
    url: RELEASES_PAGE_URL,
    reason: 'No tagged APK release published yet — open Releases/Actions to download.',
  };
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
