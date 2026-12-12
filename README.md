# DEADWALL

A fast-paced **2D wall-defense zombie shooter** built with React, TypeScript, HTML5 Canvas, and Capacitor. Hold the barricade across a **50-level campaign** or test how long you survive in **Endless Mode** — playable directly in the browser or offline as a native landscape Android APK.

- **Play Online:** https://saif-alsaad.github.io/DEADWALL/
- **Download Android APK (Offline):** https://github.com/Saif-AlSaad/DEADWALL/releases/latest/download/DEADWALL.apk

---

## Features

- **Two Game Modes:**
  - **50-Level Campaign** spanning **5 Bastion Tiers** (*Timber Palisade*, *Stone Rampart*, *Iron Bastion*, *Steel Bunker*, *Grand Citadel* — automatically rebuilt every 10 levels), plus replayable 3-star ratings.
  - **Endless Survival** with scaling waves and persistent best-wave tracking.
- **8 Upgradeable Weapons** (5 upgrade tiers each; carry up to 3 in your active loadout):
  - *M9 Pistol*, *MP5 SMG*, *Boomstick*, *AK Rifle*, *.50 Sniper*, *Minigun*, *RPG Launcher*, and *Plasma Rifle*.
- **8 Automated Defenses:**
  - **5 Turrets:** *Gun Turret*, *Cryo Tower*, *Mortar*, *Tesla Coil*, *Laser Turret*.
  - **3 Field Traps:** *Barbed Wire*, *Minefield*, *Fire Trench*.
- **7 Base Upgrades:** *Fortify Walls*, *Plating*, *Repair Crew*, *Wall Spikes*, *Scavenger*, *Marksman*, and *Quick Hands*.
- **4 Tactical Items:** *Frag Grenade*, *Airstrike*, *Cryo Bomb*, and *Repair Kit*.
- **22 Zombie Archetypes:** 16 regular infected (*Walker*, *Runner*, *Crawler*, *Brute*, *Spitter*, *Bloater*, *Riot Zombie*, *Screamer*, *Necromancer*, *Juggernaut*, *Phantom*, *Hazmat*, *Stalker*, *Pyro*, *Warden*, *Plague Doctor*) and **6 Bosses** (*The Butcher*, *Abomination*, *Stone Titan*, *The Lich*, *The Dead King*, *Apex Overlord*).
- **100% Offline & Self-Contained:** Uses `vite-plugin-singlefile`, bundled local fonts (`@fontsource/black-ops-one`, `@fontsource/chakra-petch`), procedural Canvas 2D artwork, and synthesized WebAudio sound effects with zero external runtime assets required.
- **Mobile & Native Android Ready:**
  - Landscape-locked immersive fullscreen APK via Capacitor 9 with haptic feedback and Android hardware back-button support.
  - Built-in **Auto-Updater** (`ApkUpdaterPlugin` + deterministic build hash) that fetches updated bundles when online while preserving coins, stars, and Armory progress via dual local + native backup storage.
  - Mobile web support with `LandscapeGate`, touch-aim vertical offset option, and one-tap APK download from Settings.

---

## Controls

| Action | Desktop | Touch / Android |
| :--- | :--- | :--- |
| **Aim & Fire** | Move mouse + Hold Left Click | Touch & drag on battlefield (optional *Touch Aim Offset* in Settings) |
| **Switch Weapon** | `1` / `2` / `3` | Tap weapon slot on bottom HUD |
| **Reload** | `R` | Tap `Reload` button |
| **Use Items** | `Q` (Frag) · `E` (Airstrike) · `F` (Cryo) · `H` (Repair Kit) | Tap item buttons on bottom HUD |
| **Armory / Shop** | `B` | Tap cart button on top HUD |
| **Start Next Wave** | `Space` or `Enter` | Tap next-wave button |
| **Pause** | `P` or `Esc` | Tap pause button or Android Back button |

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.9, Tailwind CSS v4, Lucide React
- **Rendering & Audio:** Custom 1280×720 procedural HTML5 Canvas 2D engine (`src/game/render.ts`) & WebAudio synthesizer (`src/game/audio.ts`)
- **Build System:** Vite 7 + `vite-plugin-singlefile` + deterministic SHA-256 build hash (`version.json` manifest)
- **Mobile Runtime:** Capacitor 9 (`@capacitor/android`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/network`, `@capacitor/status-bar`)
- **CI/CD:** GitHub Actions for [GitHub Pages deployment](.github/workflows/deploy.yml) and [Android APK builds & releases](.github/workflows/android-apk.yml)

---

## Project Structure

```text
├── .github/workflows/
│   ├── android-apk.yml        # Automated CI APK build & GitHub Release publisher
│   └── deploy.yml             # Automated GitHub Pages build & deploy
├── android/                   # Capacitor Android project & ApkUpdaterPlugin
├── docs/
│   └── ANDROID_RELEASE.md     # Signing keystore & APK release setup guide
├── public/                    # Web manifest, icons, and static PWA assets
├── scripts/
│   └── create-android-keystore.ps1
├── src/
│   ├── game/
│   │   ├── audio.ts           # Procedural WebAudio sound effects
│   │   ├── data.ts            # Weapons, defenses, upgrades, items & zombie balance
│   │   ├── engine.ts          # Core combat simulation, physics & wave state
│   │   ├── gfx.ts             # Rendering helpers & shared canvas utilities
│   │   ├── platform.ts        # Capacitor native bridges (haptics, fullscreen, back key)
│   │   ├── render.ts          # Battlefield, bastion, HUD & FX Canvas renderer
│   │   ├── save.ts            # LocalStorage persistence & native backup sync
│   │   ├── turretArt.ts       # Procedural turret & trap sprites
│   │   ├── updater.ts         # Version check & OTA bundle updater
│   │   ├── waves.ts           # Campaign & Endless wave generation
│   │   ├── weaponArt.ts       # Procedural weapon & projectile rendering
│   │   └── zombieArt.ts       # Procedural rendering for all 22 zombie types
│   └── ui/
│       ├── GameScreen.tsx     # Battle loop, pointer/keyboard handlers & modals
│       ├── Hud.tsx            # Top & bottom combat HUD
│       ├── LandscapeGate.tsx  # Portrait orientation prompt & APK download card
│       ├── Menu.tsx           # Title screen, campaign map & Endless launcher
│       ├── Settings.tsx       # Audio, controls, updates & APK download modal
│       ├── Shop.tsx           # Armory (weapons, defenses, base upgrades, items)
│       └── useViewport.ts     # Responsive 16:9 viewport scaling
├── capacitor.config.ts
├── package.json
└── vite.config.ts
```

---

## Local Development

### Prerequisites

- **Node.js 24+** (required by `@capacitor/cli` v9) and `npm`
- *(Optional for local Android builds)* **JDK 21** and Android SDK

### Setup & Run

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Typecheck and create single-file production build (dist/index.html + dist/version.json)
npx tsc --noEmit
npm run build

# Preview production build locally
npm run preview
```

### Android Sync & Build

```bash
# Build web assets and sync into android/
npm run cap:sync
```

For automated signed APK releases, keystore generation (`scripts/create-android-keystore.ps1`), and in-app OTA update publishing, see [docs/ANDROID_RELEASE.md](docs/ANDROID_RELEASE.md).

---

## Author

<div align="center">

### **Saif Al Saad**
**Software Engineering · Daffodil International University**  
Dhaka, Bangladesh

[![GitHub Profile](https://img.shields.io/badge/GitHub-Saif--AlSaad-181717?style=flat&logo=github)](https://github.com/Saif-AlSaad)
[![Email](https://img.shields.io/badge/Email-alsaad15062002%40gmail.com-EA4335?style=flat&logo=gmail&logoColor=white)](mailto:alsaad15062002@gmail.com)
[![Repository](https://img.shields.io/badge/Repository-DEADWALL-e5484d?style=flat&logo=git)](https://github.com/Saif-AlSaad/DEADWALL)

</div>
