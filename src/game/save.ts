import { newProfile, normalizeLoadout, normalizeTurretLoadout, type Profile } from './data';
import { loadNativeProgressBackup, syncNativeProgressBackup } from './updater';

const KEY = 'last-bastion-save-v1';

export interface AppSettings {
  autoUpdate: boolean;
  touchAimOffset: boolean;
  haptics: boolean;
}

export interface SaveData {
  profile: Profile;
  unlocked: number; // highest campaign level available
  stars: number[]; // stars per level (index = level - 1)
  endlessBest: number;
  kills: number;
  muted: boolean;
  settings: AppSettings;
}

export function freshSave(): SaveData {
  return {
    profile: newProfile(0),
    unlocked: 1,
    stars: [],
    endlessBest: 0,
    kills: 0,
    muted: false,
    settings: { autoUpdate: true, touchAimOffset: true, haptics: true },
  };
}

export function loadSave(): SaveData {
  const d = freshSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const p = JSON.parse(raw) as Partial<SaveData>;
    const pp = (p.profile ?? {}) as Partial<Profile>;
    const out: SaveData = {
      ...d,
      ...p,
      stars: Array.isArray(p.stars) ? p.stars : [],
      settings: { ...d.settings, ...(p.settings ?? {}) },
      profile: {
        ...d.profile,
        ...pp,
        weapons: { ...d.profile.weapons, ...pp.weapons },
        defenses: { ...d.profile.defenses, ...pp.defenses },
        base: { ...d.profile.base, ...pp.base },
        items: { ...d.profile.items, ...pp.items },
        loadout: Array.isArray(pp.loadout) ? [...pp.loadout] : [],
        turretLoadout: Array.isArray(pp.turretLoadout) ? [...pp.turretLoadout] : [],
      },
    };
    normalizeLoadout(out.profile);
    normalizeTurretLoadout(out.profile);
    return out;
  } catch {
    return d;
  }
}

export function writeSave(s: SaveData) {
  try {
    const raw = JSON.stringify(s);
    localStorage.setItem(KEY, raw);
    void syncNativeProgressBackup(raw);
  } catch {
    /* storage unavailable: play without persistence */
  }
}

export async function restoreSaveBackupIfNeeded(): Promise<SaveData | null> {
  try {
    if (localStorage.getItem(KEY) !== null) return null;
    const raw = await loadNativeProgressBackup();
    if (!raw) return null;
    localStorage.setItem(KEY, raw);
    return loadSave();
  } catch {
    return null;
  }
}
