import { useState } from 'react';
import { Download, Maximize, RotateCw, Smartphone } from 'lucide-react';
import { sound } from '../game/audio';
import { enterLandscapeFullscreen, isNativeAndroid } from '../game/platform';
import { downloadOfflineApk } from '../game/updater';
import { useViewport } from './useViewport';

/**
 * Shown only when opened on a touch phone/tablet web browser held vertically.
 * One tap enters fullscreen and locks Android browsers into horizontal landscape mode.
 */
export function LandscapeGate() {
  const vp = useViewport();
  const [dismissed, setDismissed] = useState(false);
  const [apkMsg, setApkMsg] = useState<string | null>(null);

  if (isNativeAndroid() || !vp.touch || !vp.portrait || dismissed) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05060b]/95 p-[1.25rem] backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate to landscape"
    >
      <div className="panel pop-in w-full max-w-[24rem] p-[1.4rem] text-center">
        <div className="mx-auto flex h-[4rem] w-[4rem] items-center justify-center rounded-2xl border border-toxic/35 bg-toxic/12 text-toxic shadow-[0_0_1.6rem_rgba(166,227,75,0.2)]">
          <div className="relative flex items-center justify-center">
            <Smartphone className="h-[2rem] w-[2rem] -rotate-90 transition-transform" />
            <RotateCw className="absolute -right-[0.55rem] -top-[0.45rem] h-[1.05rem] w-[1.05rem] text-gold" />
          </div>
        </div>

        <div className="mt-[0.75rem] text-[0.65rem] font-bold uppercase tracking-[0.22em] text-gold">
          Horizontal Gameplay
        </div>
        <h2 className="mt-[0.15rem] font-display text-[1.85rem] leading-none tracking-wide">
          SWITCH TO LANDSCAPE
        </h2>
        <p className="mt-[0.55rem] text-[0.84rem] leading-snug text-bone/70">
          DEADWALL is built for horizontal fullscreen. Rotate your phone or tap below to lock landscape mode.
        </p>

        <div className="mt-[1.1rem] flex flex-col gap-[0.55rem]">
          <button
            type="button"
            className="btn btn-primary w-full py-[0.75rem] text-[0.92rem]"
            onClick={() => {
              sound.unlock();
              sound.play('click');
              void enterLandscapeFullscreen();
            }}
          >
            <Maximize className="h-[1.05rem] w-[1.05rem]" />
            Enter Landscape Mode
          </button>

          <button
            type="button"
            className="btn btn-gold w-full py-[0.62rem] text-[0.82rem]"
            onClick={async () => {
              sound.unlock();
              sound.play('click');
              const res = await downloadOfflineApk();
              if (!res.ok) {
                setApkMsg(res.reason ?? 'Opening GitHub Releases...');
                window.open(res.url, '_blank', 'noopener,noreferrer');
              }
            }}
          >
            <Download className="h-[0.98rem] w-[0.98rem]" />
            Download Offline Android APK
          </button>

          {apkMsg && <p className="text-[0.72rem] text-gold/85">{apkMsg}</p>}

          <button
            type="button"
            className="mt-[0.2rem] text-[0.76rem] font-semibold text-bone/45 underline-offset-4 hover:text-bone/75 hover:underline"
            onClick={() => setDismissed(true)}
          >
            Continue in portrait anyway
          </button>
        </div>
      </div>
    </div>
  );
}
