# Android APK Build & Auto-Update Release Guide

DEADWALL uses **Capacitor + GitHub Actions** (`Option A`) to build signed Android APKs automatically in the cloud without requiring Android Studio on your development PC.

## 1. One-Time Keystore Setup (for Save-Preserving Auto-Updates)

Android only allows an in-app APK update to install over an existing installation (and preserve player save data) if both APKs are signed with the **exact same keystore**.

Run the generator script using your installed JDK:

```powershell
.\scripts\create-android-keystore.ps1
```

Then add these 4 Repository Secrets on GitHub (**Settings -> Secrets and variables -> Actions**):
- `RELEASE_KEYSTORE_BASE64` (base64 text written to `release-keystore/RELEASE_KEYSTORE_BASE64.txt`)
- `RELEASE_KEYSTORE_PASSWORD`
- `RELEASE_KEY_ALIAS` (`deadwall`)
- `RELEASE_KEY_PASSWORD`

> Keep `release-keystore/` safely backed up outside the repository (it is ignored by `.gitignore`).

## 2. How APKs & Auto-Updates Are Published

1. **Every push to `main`** runs [.github/workflows/android-apk.yml](.github/workflows/android-apk.yml) and uploads `deadwall.apk` + `version.json` under the workflow run's **Artifacts** (`deadwall-android-apk`).
2. **Publishing a live update for players**:
   - Bump `"version"` in `package.json` (e.g., `"1.0.1"`), commit to `main`, and push a matching tag:
     ```bash
     git tag v1.0.1
     git push origin v1.0.1
     ```
   - Or manually run **Build & Release Android APK** in GitHub Actions with **Publish APK & version.json as a GitHub Release** checked.
3. Any installed Android APK automatically checks:
   - `https://github.com/Saif-AlSaad/DEADWALL/releases/latest/download/version.json`
   when the player comes online (if Auto-Update is enabled in Settings), downloads `deadwall.apk` with progress tracking, and launches Android's installer.
