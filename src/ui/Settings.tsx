import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Crosshair,
  Download,
  Globe,
  Maximize,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Vibrate,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { sound } from '../game/audio';
import { isNativeAndroid, setHapticsEnabled, triggerHaptic } from '../game/platform';
import { writeSave, type SaveData } from '../game/save';
import {
  APK_DOWNLOAD_URL,
  checkForUpdates,
  downloadAndInstallUpdate,
  type UpdateState,
} from '../game/updater';
import { useViewport } from './useViewport';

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
      className={`relative h-[1.35rem] w-[2.4rem] shrink-0 cursor-pointer rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
        checked
          ? 'border-toxic bg-toxic'
          : 'border-white/15 bg-white/[0.08]'
      }`}
    >
      <span
        className={`block h-[0.95rem] w-[0.95rem] rounded-full transition-transform duration-150 ${
          checked
            ? 'translate-x-[1.18rem] bg-[#122007]'
            : 'translate-x-[0.16rem] bg-bone/60'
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
  const vp = useViewport();
  const defaultTab: SettingsTab =
    initialTab ??
    (updater.status === 'available' || updater.status === 'downloading' || updater.status === 'applying'
      ? 'system'
      : 'controls');
  const [tab, setTab] = useState<SettingsTab>(defaultTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const native = isNativeAndroid();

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
    updater.status === 'applying';

  const rowPy = vp.compact ? 'py-[0.58rem]' : 'py-[0.74rem]';
  const busy = updater.status === 'checking' || updater.status === 'downloading' || updater.status === 'applying';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#050606]/78 p-[0.8rem] backdrop-blur-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div
        className={`pop-in my-auto flex max-h-full w-full flex-col rounded-xl border border-white/10 bg-[#0e1110]/96 shadow-[0_1.5rem_4rem_rgba(0,0,0,0.68)] ${
          vp.compact ? 'max-w-[23rem] px-[1.1rem] pb-[0.8rem] pt-[0.85rem]' : 'max-w-[24.5rem] px-[1.35rem] pb-[1rem] pt-[1.15rem]'
        }`}
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-[0.6rem]">
          <h2 className={`font-display leading-none tracking-wide text-bone ${vp.compact ? 'text-[1.5rem]' : 'text-[1.75rem]'}`}>
            SETTINGS
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            title="Close"
            autoFocus
            className="flex h-[2rem] w-[2rem] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-bone/65 transition-colors hover:border-white/25 hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <X className="h-[1rem] w-[1rem]" />
          </button>
        </header>

        {/* Underline Tabs */}
        <nav
          className={`flex shrink-0 items-center gap-[1.25rem] border-b border-white/10 ${vp.compact ? 'mt-[0.55rem]' : 'mt-[0.8rem]'}`}
          aria-label="Settings sections"
        >
          <button
            type="button"
            aria-pressed={tab === 'controls'}
            onClick={() => { sound.play('click'); setTab('controls'); }}
            className={`relative flex shrink-0 cursor-pointer items-center gap-[0.42rem] pb-[0.5rem] text-[0.82rem] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
              tab === 'controls' ? 'text-bone' : 'text-bone/45 hover:text-bone/80'
            }`}
          >
            <SlidersHorizontal className="h-[0.88rem] w-[0.88rem]" />
            <span>Controls</span>
            {tab === 'controls' && (
              <span className="absolute inset-x-0 bottom-[-1px] h-[2px] rounded-full bg-toxic shadow-[0_0_0.5rem_rgba(166,227,75,0.45)]" />
            )}
          </button>

          <button
            type="button"
            aria-pressed={tab === 'system'}
            onClick={() => { sound.play('click'); setTab('system'); }}
            className={`relative flex shrink-0 cursor-pointer items-center gap-[0.42rem] pb-[0.5rem] text-[0.82rem] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
              tab === 'system' ? 'text-bone' : 'text-bone/45 hover:text-bone/80'
            }`}
          >
            <RefreshCw className="h-[0.86rem] w-[0.86rem]" />
            <span>System</span>
            {hasUpdateAlert && (
              <span
                className="h-[0.38rem] w-[0.38rem] rounded-full bg-gold shadow-[0_0_0.35rem_#ffc94a]"
                aria-label="Update available"
              />
            )}
            {tab === 'system' && (
              <span className="absolute inset-x-0 bottom-[-1px] h-[2px] rounded-full bg-toxic shadow-[0_0_0.5rem_rgba(166,227,75,0.45)]" />
            )}
          </button>
        </nav>

        {/* Body */}
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
          {tab === 'controls' ? (
            <div className="divide-y divide-white/10">
              <div className={`flex items-center justify-between gap-[0.8rem] ${rowPy}`}>
                <div className="flex items-center gap-[0.68rem]">
                  {save.muted
                    ? <VolumeX className="h-[1.08rem] w-[1.08rem] shrink-0 text-bone/40" />
                    : <Volume2 className="h-[1.08rem] w-[1.08rem] shrink-0 text-toxic" />}
                  <span className="text-[0.9rem] font-semibold text-bone">Sound</span>
                </div>
                <Toggle checked={!save.muted} onChange={onMute} label="Toggle sound" />
              </div>

              <div className={`flex items-center justify-between gap-[0.8rem] ${rowPy}`}>
                <div className="flex items-center gap-[0.68rem]">
                  <Crosshair className={`h-[1.08rem] w-[1.08rem] shrink-0 ${save.settings.touchAimOffset ? 'text-toxic' : 'text-bone/40'}`} />
                  <span className="text-[0.9rem] font-semibold text-bone">Aim offset</span>
                </div>
                <Toggle checked={save.settings.touchAimOffset} onChange={toggleTouchOffset} label="Toggle touch aim offset" />
              </div>

              <div className={`flex items-center justify-between gap-[0.8rem] ${rowPy}`}>
                <div className="flex items-center gap-[0.68rem]">
                  <Vibrate className={`h-[1.08rem] w-[1.08rem] shrink-0 ${save.settings.haptics ? 'text-toxic' : 'text-bone/40'}`} />
                  <span className="text-[0.9rem] font-semibold text-bone">Haptics</span>
                </div>
                <Toggle checked={save.settings.haptics} onChange={toggleHaptics} label="Toggle haptic feedback" />
              </div>

              {!native && onFullscreen && (
                <div className={`flex items-center justify-between gap-[0.8rem] ${rowPy}`}>
                  <div className="flex items-center gap-[0.68rem]">
                    <Maximize className="h-[1.08rem] w-[1.08rem] shrink-0 text-bone/65" />
                    <span className="text-[0.9rem] font-semibold text-bone">Fullscreen</span>
                  </div>
                  <button
                    type="button"
                    onClick={onFullscreen}
                    aria-label="Toggle fullscreen"
                    title="Toggle fullscreen"
                    className="inline-flex h-[1.95rem] w-[2.4rem] cursor-pointer items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-bone/75 transition-colors hover:border-toxic/55 hover:text-toxic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <Maximize className="h-[0.92rem] w-[0.92rem]" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {/* Version + online + check button */}
              <div className={`flex flex-col gap-[0.52rem] ${rowPy}`}>
                <div className="flex items-center justify-between gap-[0.65rem]">
                  <div className="flex min-w-0 items-center gap-[0.65rem]">
                    {native
                      ? <Smartphone className="h-[1.08rem] w-[1.08rem] shrink-0 text-toxic" />
                      : <Globe className="h-[1.08rem] w-[1.08rem] shrink-0 text-toxic" />}
                    <div className="flex min-w-0 items-center gap-[0.45rem]">
                      <span className="text-[0.9rem] font-bold tabular-nums text-bone">
                        v{updater.installed.versionName}
                      </span>
                      <span className="truncate text-[0.72rem] tabular-nums text-bone/40">
                        {updater.installed.buildHash}
                      </span>
                      <span
                        title={updater.online ? 'Online' : 'Offline'}
                        aria-label={updater.online ? 'Online' : 'Offline'}
                        className={`inline-flex h-[1.2rem] w-[1.2rem] shrink-0 items-center justify-center rounded-full border ${
                          updater.online
                            ? 'border-toxic/35 bg-toxic/12 text-toxic'
                            : 'border-white/12 bg-white/[0.04] text-bone/45'
                        }`}
                      >
                        {updater.online ? <Wifi className="h-[0.68rem] w-[0.68rem]" /> : <WifiOff className="h-[0.68rem] w-[0.68rem]" />}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      sound.play('click');
                      void checkForUpdates(true);
                    }}
                    aria-label="Check for updates"
                    title="Check for updates"
                    className="inline-flex h-[1.95rem] w-[2.4rem] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-bone/75 transition-colors hover:border-toxic/55 hover:text-toxic disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <RefreshCw className={`h-[0.9rem] w-[0.9rem] ${updater.status === 'checking' ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {updater.status === 'available' && updater.remote && (
                  <div className="flex items-center justify-between gap-[0.6rem] rounded-lg border border-gold/35 bg-gold/[0.08] px-[0.72rem] py-[0.46rem]">
                    <span className="truncate text-[0.78rem] font-semibold tabular-nums text-gold">
                      Update · {updater.remote.version}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        sound.play('click');
                        triggerHaptic('medium');
                        void downloadAndInstallUpdate(() => writeSave(save));
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-[0.35rem] rounded-md bg-toxic px-[0.68rem] py-[0.32rem] text-[0.74rem] font-bold text-[#122007] transition-all hover:brightness-105 active:scale-[0.98]"
                    >
                      <Download className="h-[0.82rem] w-[0.82rem]" />
                      {native ? 'Update' : 'Reload'}
                    </button>
                  </div>
                )}

                {(updater.status === 'downloading' || updater.status === 'applying') && (
                  <div className="flex items-center gap-[0.45rem] rounded-lg border border-gold/30 bg-gold/[0.06] px-[0.72rem] py-[0.42rem] text-[0.76rem] font-medium text-gold">
                    <RefreshCw className="h-[0.82rem] w-[0.82rem] animate-spin shrink-0" />
                    <span>{updater.status === 'applying' ? 'Applying...' : 'Downloading...'}</span>
                  </div>
                )}

                {updater.status === 'up-to-date' && (
                  <div className="flex items-center gap-[0.42rem] rounded-lg border border-toxic/30 bg-toxic/[0.07] px-[0.72rem] py-[0.4rem] text-[0.76rem] font-medium text-toxic">
                    <CheckCircle2 className="h-[0.86rem] w-[0.86rem] shrink-0" />
                    <span>Up to date</span>
                  </div>
                )}

                {updater.status === 'error' && updater.error && (
                  <div className="rounded-lg border border-blood/35 bg-blood/10 px-[0.72rem] py-[0.4rem] text-[0.74rem] text-blood">
                    {updater.error}
                  </div>
                )}
              </div>

              {/* Auto-update toggle */}
              <div className={`flex items-center justify-between gap-[0.8rem] ${rowPy}`}>
                <div className="flex items-center gap-[0.68rem]">
                  <RefreshCw className={`h-[1.02rem] w-[1.02rem] shrink-0 ${save.settings.autoUpdate ? 'text-toxic' : 'text-bone/40'}`} />
                  <span className="text-[0.9rem] font-semibold text-bone">Auto-update</span>
                </div>
                <Toggle checked={save.settings.autoUpdate} onChange={toggleAutoUpdate} label="Toggle auto-update" />
              </div>

              {/* Offline Android APK (web only) */}
              {!native && (
                <div className={`flex items-center justify-between gap-[0.8rem] ${rowPy}`}>
                  <div className="flex items-center gap-[0.68rem]">
                    <Smartphone className="h-[1.05rem] w-[1.05rem] shrink-0 text-gold" />
                    <span className="text-[0.9rem] font-semibold text-bone">Android APK</span>
                  </div>
                  <a
                    href={APK_DOWNLOAD_URL}
                    download="DEADWALL.apk"
                    onClick={() => {
                      sound.play('click');
                      triggerHaptic('medium');
                    }}
                    aria-label="Download offline Android APK"
                    title="Download offline Android APK"
                    className="inline-flex h-[1.95rem] shrink-0 items-center gap-[0.34rem] rounded-lg border border-white/14 bg-white/[0.05] px-[0.62rem] text-[0.76rem] font-semibold text-bone no-underline transition-colors hover:border-toxic/55 hover:text-toxic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    <Download className="h-[0.86rem] w-[0.86rem]" />
                    <span>APK</span>
                  </a>
                </div>
              )}

              {/* Reset save */}
              {onReset && (
                <div className={`flex items-center justify-between gap-[0.8rem] ${rowPy}`}>
                  <div className="flex items-center gap-[0.68rem]">
                    <RotateCcw className="h-[1.02rem] w-[1.02rem] shrink-0 text-bone/50" />
                    <span className="text-[0.9rem] font-semibold text-bone">
                      {confirmReset ? 'Erase save?' : 'Reset save'}
                    </span>
                  </div>
                  {confirmReset ? (
                    <div className="flex items-center gap-[0.38rem]">
                      <button
                        type="button"
                        aria-label="Confirm erase save"
                        title="Confirm erase"
                        onClick={() => {
                          onReset();
                          setConfirmReset(false);
                          onClose();
                        }}
                        className="inline-flex h-[1.95rem] w-[2.15rem] cursor-pointer items-center justify-center rounded-lg border border-blood/60 bg-blood/20 text-blood transition-colors hover:bg-blood hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                      >
                        <Check className="h-[0.92rem] w-[0.92rem]" />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel reset"
                        title="Cancel"
                        onClick={() => setConfirmReset(false)}
                        className="inline-flex h-[1.95rem] w-[2.15rem] cursor-pointer items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-bone/70 transition-colors hover:border-white/25 hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                      >
                        <X className="h-[0.92rem] w-[0.92rem]" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label="Reset save progress"
                      title="Reset save"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex h-[1.95rem] w-[2.4rem] cursor-pointer items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-bone/65 transition-colors hover:border-blood/50 hover:text-blood focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                    >
                      <Trash2 className="h-[0.88rem] w-[0.88rem]" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
