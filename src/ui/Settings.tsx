import { useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Download,
  Maximize,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Vibrate,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { sound } from '../game/audio';
import { isNativeAndroid, setHapticsEnabled, triggerHaptic } from '../game/platform';
import type { SaveData } from '../game/save';
import {
  checkForUpdates,
  downloadAndInstallUpdate,
  downloadOfflineApk,
  installPendingApk,
  openInstallPermissionSettings,
  RELEASES_PAGE_URL,
  type UpdateState,
} from '../game/updater';

type SettingsTab = 'controls' | 'system';

interface SettingsModalProps {
  save: SaveData;
  updater: UpdateState;
  initialTab?: SettingsTab;
  onPersist: () => void;
  onMute: () => void;
  onFullscreen?: () => void;
  onReset?: () => void;
  onClose: () => void;
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-[1.65rem] w-[3rem] shrink-0 cursor-pointer rounded-full border transition-colors ${
        checked ? 'border-toxic/60 bg-toxic/25' : 'border-white/15 bg-black/50'
      }`}
    >
      <span
        className={`block h-[1.18rem] w-[1.18rem] rounded-full transition-transform ${
          checked ? 'translate-x-[1.52rem] bg-toxic shadow-[0_0_0.45rem_#a6e34b]' : 'translate-x-[0.2rem] bg-bone/55'
        }`}
      />
    </button>
  );
}

export function SettingsModal({
  save,
  updater,
  initialTab,
  onPersist,
  onMute,
  onFullscreen,
  onReset,
  onClose,
}: SettingsModalProps) {
  const defaultTab: SettingsTab =
    initialTab ??
    (updater.status === 'available' || updater.status === 'downloading' || updater.status === 'needs-permission'
      ? 'system'
      : 'controls');
  const [tab, setTab] = useState<SettingsTab>(defaultTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const [apkBusy, setApkBusy] = useState(false);
  const [apkNote, setApkNote] = useState<string | null>(null);
  const native = isNativeAndroid();

  const onDownloadOfflineApk = async () => {
    sound.play('click');
    triggerHaptic('medium');
    setApkBusy(true);
    setApkNote(null);
    const res = await downloadOfflineApk();
    setApkBusy(false);
    if (!res.ok) {
      setApkNote(res.reason ?? 'No tagged release APK published yet.');
    } else if (!native) {
      setApkNote('Download started (`deadwall.apk`). Install to play offline in landscape fullscreen.');
    }
  };

  const toggleTouchOffset = () => {
    sound.play('click');
    triggerHaptic('light');
    save.settings.touchAimOffset = !save.settings.touchAimOffset;
    onPersist();
  };

  const toggleHaptics = () => {
    sound.play('click');
    const next = !save.settings.haptics;
    save.settings.haptics = next;
    setHapticsEnabled(next);
    if (next) triggerHaptic('medium');
    onPersist();
  };

  const toggleAutoUpdate = () => {
    sound.play('click');
    triggerHaptic('light');
    save.settings.autoUpdate = !save.settings.autoUpdate;
    onPersist();
  };

  const hasUpdateAlert =
    updater.status === 'available' ||
    updater.status === 'downloading' ||
    updater.status === 'needs-permission' ||
    updater.status === 'installing';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/80 p-[0.65rem] backdrop-blur-sm sm:p-[1rem]"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="panel pop-in my-auto flex max-h-full w-full max-w-[36rem] flex-col">
        <div className="flex flex-wrap items-center justify-between gap-[0.6rem] border-b border-white/10 bg-black/25 px-[1.15rem] py-[0.8rem]">
          <div>
            <div className="text-[0.62rem] font-bold uppercase tracking-[0.22em] text-toxic">System &amp; Controls</div>
            <h2 className="mt-[0.08rem] font-display text-[1.6rem] leading-none tracking-wide">SETTINGS</h2>
          </div>

          <div className="flex items-center gap-[0.55rem]">
            <nav className="flex gap-[0.2rem] rounded-lg border border-white/10 bg-black/45 p-[0.18rem]" aria-label="Settings sections">
              <button
                type="button"
                aria-pressed={tab === 'controls'}
                onClick={() => { sound.play('click'); setTab('controls'); }}
                className={`rounded-md px-[0.68rem] py-[0.36rem] text-[0.74rem] font-bold uppercase tracking-wider transition-colors ${
                  tab === 'controls' ? 'bg-bone text-ink' : 'text-bone/65 hover:text-bone'
                }`}
              >
                Controls &amp; Audio
              </button>
              <button
                type="button"
                aria-pressed={tab === 'system'}
                onClick={() => { sound.play('click'); setTab('system'); }}
                className={`relative rounded-md px-[0.68rem] py-[0.36rem] text-[0.74rem] font-bold uppercase tracking-wider transition-colors ${
                  tab === 'system' ? 'bg-bone text-ink' : 'text-bone/65 hover:text-bone'
                }`}
              >
                Updates &amp; Save
                {hasUpdateAlert && (
                  <span className="ml-[0.35rem] inline-block h-[0.42rem] w-[0.42rem] rounded-full bg-gold align-middle" aria-hidden="true" />
                )}
              </button>
            </nav>

            <button type="button" className="btn btn-primary px-[0.85rem] py-[0.45rem] text-[0.8rem]" onClick={onClose} autoFocus>
              <X className="h-[0.95rem] w-[0.95rem]" />
              Done
            </button>
          </div>
        </div>

        <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-[0.65rem] overflow-y-auto p-[1rem]">
          {tab === 'controls' ? (
            <>
              <div className="flex items-center justify-between gap-[0.8rem] rounded-xl border border-white/10 bg-black/35 px-[0.85rem] py-[0.62rem]">
                <div className="flex items-center gap-[0.65rem]">
                  {save.muted ? <VolumeX className="h-[1.15rem] w-[1.15rem] text-bone/50" /> : <Volume2 className="h-[1.15rem] w-[1.15rem] text-toxic" />}
                  <div>
                    <div className="text-[0.88rem] font-bold leading-tight">Sound Effects</div>
                    <div className="text-[0.72rem] text-bone/55">Weapons, explosions, and UI alerts</div>
                  </div>
                </div>
                <Toggle checked={!save.muted} onChange={onMute} label="Toggle sound effects" />
              </div>

              <div className="flex items-center justify-between gap-[0.8rem] rounded-xl border border-white/10 bg-black/35 px-[0.85rem] py-[0.62rem]">
                <div className="flex items-center gap-[0.65rem]">
                  <Crosshair className="h-[1.15rem] w-[1.15rem] text-gold" />
                  <div>
                    <div className="text-[0.88rem] font-bold leading-tight">Touch Aim Offset</div>
                    <div className="text-[0.72rem] text-bone/55">Raises crosshair slightly above your finger on touchscreens</div>
                  </div>
                </div>
                <Toggle checked={save.settings.touchAimOffset} onChange={toggleTouchOffset} label="Toggle touch aim offset" />
              </div>

              <div className="flex items-center justify-between gap-[0.8rem] rounded-xl border border-white/10 bg-black/35 px-[0.85rem] py-[0.62rem]">
                <div className="flex items-center gap-[0.65rem]">
                  <Vibrate className="h-[1.15rem] w-[1.15rem] text-toxic" />
                  <div>
                    <div className="text-[0.88rem] font-bold leading-tight">Haptic Feedback</div>
                    <div className="text-[0.72rem] text-bone/55">Tactile vibration on Android impacts, blasts, and purchases</div>
                  </div>
                </div>
                <Toggle checked={save.settings.haptics} onChange={toggleHaptics} label="Toggle haptic feedback" />
              </div>

              {!native && onFullscreen && (
                <div className="flex items-center justify-between gap-[0.8rem] rounded-xl border border-white/10 bg-black/35 px-[0.85rem] py-[0.62rem]">
                  <div className="flex items-center gap-[0.65rem]">
                    <Maximize className="h-[1.15rem] w-[1.15rem] text-bone/80" />
                    <div>
                      <div className="text-[0.88rem] font-bold leading-tight">Display Fullscreen</div>
                      <div className="text-[0.72rem] text-bone/55">Expand battlefield across the screen</div>
                    </div>
                  </div>
                  <button type="button" className="btn btn-ghost px-[0.75rem] py-[0.42rem] text-[0.75rem]" onClick={onFullscreen}>
                    Toggle
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="rounded-xl border border-white/10 bg-black/40 p-[0.82rem]">
                <div className="flex items-center justify-between gap-[0.6rem]">
                  <div className="flex min-w-0 flex-1 items-center gap-[0.55rem]">
                    <Smartphone className="h-[1.15rem] w-[1.15rem] shrink-0 text-toxic" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-[0.4rem] text-[0.88rem] font-bold leading-tight">
                        <span>v{updater.installed.versionName}</span>
                        <span className="text-[0.72rem] font-semibold text-bone/50">
                          (Build {updater.installed.versionCode} · {native ? 'APK' : 'Web'})
                        </span>
                        <span
                          className={`inline-flex items-center gap-[0.25rem] rounded-full border px-[0.45rem] py-[0.08rem] text-[0.6rem] font-bold uppercase tracking-wider ${
                            updater.online ? 'border-toxic/35 bg-toxic/12 text-toxic' : 'border-white/15 bg-white/5 text-bone/55'
                          }`}
                        >
                          {updater.online ? <Wifi className="h-[0.68rem] w-[0.68rem]" /> : <WifiOff className="h-[0.68rem] w-[0.68rem]" />}
                          {updater.online ? 'Online' : 'Offline'}
                        </span>
                      </div>
                      <div className="mt-[0.12rem] text-[0.72rem] text-bone/55">Play offline anytime; updates automatically online</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost shrink-0 px-[0.75rem] py-[0.42rem] text-[0.73rem]"
                    disabled={updater.status === 'checking' || updater.status === 'downloading'}
                    onClick={() => {
                      sound.play('click');
                      void checkForUpdates(true);
                    }}
                  >
                    <RefreshCw className={`h-[0.88rem] w-[0.88rem] ${updater.status === 'checking' ? 'animate-spin' : ''}`} />
                    {updater.status === 'checking' ? 'Checking...' : 'Check update'}
                  </button>
                </div>

                {updater.status === 'available' && updater.remote && (
                  <div className="mt-[0.65rem] rounded-lg border border-gold/40 bg-gold/10 p-[0.7rem]">
                    <div className="flex flex-wrap items-center justify-between gap-[0.5rem]">
                      <div>
                        <div className="text-[0.84rem] font-bold text-gold">
                          New version available: v{updater.remote.versionName}
                        </div>
                        {updater.remote.notes && <p className="mt-[0.15rem] text-[0.74rem] text-bone/80">{updater.remote.notes}</p>}
                      </div>
                      <button
                        type="button"
                        className="btn btn-gold px-[0.8rem] py-[0.45rem] text-[0.76rem]"
                        onClick={() => {
                          sound.play('click');
                          triggerHaptic('medium');
                          void downloadAndInstallUpdate();
                        }}
                      >
                        <Download className="h-[0.92rem] w-[0.92rem]" />
                        {native ? 'Download & Install' : 'Download APK'}
                      </button>
                    </div>
                  </div>
                )}

                {updater.status === 'downloading' && (
                  <div className="mt-[0.65rem] rounded-lg border border-gold/35 bg-black/50 p-[0.68rem]">
                    <div className="flex items-center justify-between text-[0.76rem] font-bold text-gold">
                      <span>Downloading update APK...</span>
                      <span className="tabular-nums">{updater.progress}%</span>
                    </div>
                    <div className="mt-[0.35rem] h-[0.48rem] w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-gold transition-[width] duration-150" style={{ width: `${updater.progress}%` }} />
                    </div>
                  </div>
                )}

                {updater.status === 'needs-permission' && (
                  <div className="mt-[0.65rem] rounded-lg border border-gold/45 bg-gold/10 p-[0.7rem] text-[0.76rem]">
                    <div className="flex items-center gap-[0.45rem] font-bold text-gold">
                      <ShieldAlert className="h-[0.98rem] w-[0.98rem]" />
                      Allow app installs from this source to finish updating.
                    </div>
                    <div className="mt-[0.5rem] flex flex-wrap gap-[0.45rem]">
                      <button
                        type="button"
                        className="btn btn-gold px-[0.72rem] py-[0.4rem] text-[0.73rem]"
                        onClick={() => void openInstallPermissionSettings()}
                      >
                        Open Permission Settings
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary px-[0.72rem] py-[0.4rem] text-[0.73rem]"
                        onClick={() => void installPendingApk()}
                      >
                        Install Downloaded APK
                      </button>
                    </div>
                  </div>
                )}

                {updater.status === 'installing' && (
                  <div className="mt-[0.6rem] rounded-lg border border-toxic/35 bg-toxic/10 px-[0.68rem] py-[0.45rem] text-[0.76rem] text-toxic">
                    Installer opened. Confirm installation on Android to update — your save data is preserved.
                  </div>
                )}

                {updater.status === 'up-to-date' && (
                  <div className="mt-[0.6rem] flex items-center gap-[0.42rem] rounded-lg border border-toxic/30 bg-toxic/10 px-[0.68rem] py-[0.44rem] text-[0.76rem] text-toxic">
                    <CheckCircle2 className="h-[0.92rem] w-[0.92rem] shrink-0" />
                    You are running the latest version.
                  </div>
                )}

                {updater.status === 'error' && updater.error && (
                  <div className="mt-[0.6rem] rounded-lg border border-blood/40 bg-blood/12 px-[0.68rem] py-[0.44rem] text-[0.74rem] text-blood">
                    {updater.error}
                  </div>
                )}

                <div className="mt-[0.65rem] flex items-center justify-between border-t border-white/8 pt-[0.6rem]">
                  <div>
                    <div className="text-[0.84rem] font-semibold">Auto-update when online</div>
                    <div className="text-[0.72rem] text-bone/50">Checks for new APK releases on startup or reconnect</div>
                  </div>
                  <Toggle checked={save.settings.autoUpdate} onChange={toggleAutoUpdate} label="Toggle auto-update when online" />
                </div>
              </div>

              {/* Offline APK download section */}
              <div className="rounded-xl border border-gold/25 bg-gradient-to-r from-gold/[0.08] via-black/35 to-black/35 p-[0.8rem]">
                <div className="flex flex-wrap items-center justify-between gap-[0.6rem]">
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.86rem] font-bold leading-tight text-gold">
                      Offline Android APK
                    </div>
                    <div className="mt-[0.12rem] text-[0.72rem] text-bone/65">
                      {native
                        ? 'Download latest APK installer to play offline or update manually'
                        : 'Install the APK to launch automatically in horizontal fullscreen offline'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-gold shrink-0 px-[0.78rem] py-[0.44rem] text-[0.74rem]"
                    disabled={apkBusy}
                    onClick={() => void onDownloadOfflineApk()}
                  >
                    <Download className="h-[0.9rem] w-[0.9rem]" />
                    {apkBusy ? 'Fetching...' : 'Download APK'}
                  </button>
                </div>
                {apkNote && (
                  <div className="mt-[0.55rem] flex flex-wrap items-center justify-between gap-[0.4rem] rounded-lg border border-white/10 bg-black/45 px-[0.65rem] py-[0.42rem] text-[0.72rem] text-bone/80">
                    <span>{apkNote}</span>
                    <a
                      href={RELEASES_PAGE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-gold underline underline-offset-2"
                    >
                      Open Releases
                    </a>
                  </div>
                )}
              </div>

              {onReset && (
                <div className="flex flex-wrap items-center justify-between gap-[0.6rem] rounded-xl border border-white/10 bg-black/35 px-[0.85rem] py-[0.62rem]">
                  <div>
                    <div className="text-[0.86rem] font-bold leading-tight">Reset Progress</div>
                    <div className="text-[0.72rem] text-bone/55">Clears campaign stars, coins, and armory upgrades</div>
                  </div>
                  {confirmReset ? (
                    <div className="flex items-center gap-[0.35rem]">
                      <button
                        type="button"
                        className="btn btn-danger px-[0.72rem] py-[0.42rem] text-[0.74rem]"
                        onClick={() => {
                          onReset();
                          setConfirmReset(false);
                          onClose();
                        }}
                      >
                        Erase All
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost px-[0.68rem] py-[0.42rem] text-[0.74rem]"
                        onClick={() => setConfirmReset(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost px-[0.75rem] py-[0.42rem] text-[0.75rem] text-bone/75 hover:border-blood/50 hover:text-blood"
                      onClick={() => setConfirmReset(true)}
                    >
                      <RotateCcw className="h-[0.88rem] w-[0.88rem]" />
                      Reset Save
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
