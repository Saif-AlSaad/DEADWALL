import { useEffect, useReducer, useRef, useState } from 'react';
import { CAMPAIGN_LEVELS, newProfile, type Profile } from './game/data';
import type { Result } from './game/engine';
import { freshSave, loadSave, restoreSaveBackupIfNeeded, writeSave, type SaveData } from './game/save';
import { sound } from './game/audio';
import { ensureNativeFullscreen, enterLandscapeFullscreen, setHapticsEnabled, shouldAutoEnterLandscape } from './game/platform';
import { useUpdateState } from './game/updater';
import { GameScreen } from './ui/GameScreen';
import { LandscapeGate } from './ui/LandscapeGate';
import { MenuScreen } from './ui/Menu';

interface Session {
  mode: 'campaign' | 'endless';
  level: number;
  profile: Profile;
  key: number;
}

const ENDLESS_START_COINS = 250;

export default function App() {
  const saveRef = useRef<SaveData | null>(null);
  if (!saveRef.current) saveRef.current = loadSave();
  const save = saveRef.current;

  const [, bump] = useReducer((x: number) => x + 1, 0);
  const [entered, setEntered] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [menuView, setMenuView] = useState<'main' | 'levels'>('main');
  const updater = useUpdateState(save.settings.autoUpdate);

  const persist = () => {
    writeSave(save);
    bump();
  };

  useEffect(() => {
    sound.setMuted(save.muted);
    setHapticsEnabled(save.settings.haptics);
    ensureNativeFullscreen();
    void restoreSaveBackupIfNeeded().then((restored) => {
      if (restored) {
        saveRef.current = restored;
        bump();
      }
    });
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    const lockLandscapeOnGesture = () => {
      if (shouldAutoEnterLandscape() && (!document.fullscreenElement || window.innerHeight > window.innerWidth)) {
        void enterLandscapeFullscreen();
      }
    };
    window.addEventListener('click', lockLandscapeOnGesture);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', lockLandscapeOnGesture);
    };
  }, [save, save.settings.haptics]);

  const toggleMute = () => {
    save.muted = !save.muted;
    sound.setMuted(save.muted);
    persist();
  };

  const startCampaign = (level: number) => {
    setSession({ mode: 'campaign', level: Math.min(level, CAMPAIGN_LEVELS), profile: save.profile, key: Date.now() });
  };
  const startEndless = () => {
    setSession({ mode: 'endless', level: 1, profile: newProfile(ENDLESS_START_COINS), key: Date.now() });
  };

  const onFinish = (r: Result) => {
    save.kills += r.kills;
    if (r.mode === 'campaign' && r.won) {
      save.stars[r.level - 1] = Math.max(save.stars[r.level - 1] ?? 0, r.stars);
      for (let i = 0; i < save.stars.length; i++) save.stars[i] = save.stars[i] ?? 0;
      save.unlocked = Math.max(save.unlocked, Math.min(CAMPAIGN_LEVELS, r.level + 1));
    }
    if (r.mode === 'endless') save.endlessBest = Math.max(save.endlessBest, r.level - 1);
    persist();
  };

  if (session) {
    return (
      <>
        <GameScreen
          key={session.key}
          mode={session.mode}
          level={session.level}
          profile={session.profile}
          save={save}
          updater={updater}
          best={save.endlessBest}
          muted={save.muted}
          touchAimOffset={save.settings.touchAimOffset}
          onMute={toggleMute}
          onPersist={persist}
          onFinish={onFinish}
          onRetry={() => (session.mode === 'campaign' ? startCampaign(session.level) : startEndless())}
          onNext={() => startCampaign(session.level + 1)}
          onEndless={startEndless}
          onExit={() => {
            persist();
            setMenuView(session.mode === 'campaign' ? 'levels' : 'main');
            setSession(null);
          }}
        />
        <LandscapeGate />
      </>
    );
  }

  return (
    <>
      <MenuScreen
        save={save}
        updater={updater}
        entered={entered}
        onEnter={() => setEntered(true)}
        view={menuView}
        setView={setMenuView}
        onCampaign={startCampaign}
        onEndless={startEndless}
        onPersist={persist}
        onMute={toggleMute}
        onReset={() => {
          const muted = save.muted;
          const settings = { ...save.settings };
          Object.assign(save, freshSave(), { muted, settings });
          persist();
        }}
      />
      {entered && <LandscapeGate />}
    </>
  );
}
