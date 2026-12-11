# KaryaSprout Candidate Android App

Standalone Capacitor Android application wrapping the **KaryaSprout User Portal** (`apps/user-portal`) for students and early-career builders.

- **Package ID:** `in.karyasprout.app`
- **Firebase Android App:** Registered in project `karyasprout` (`android/app/google-services.json`) with debug SHA-1/SHA-256 fingerprints for native Google Sign-In.
- **Included Features:** Liquid splash screen, Email/Password & native Google Sign-In, Discover internships/jobs with city/stipend/work-mode filters & resume apply, Applications tracker, real-time Inbox chat, Young Talent Posts feed (reactions, comments, repost, share), Builder Profile with Resume Score & 3D Avatars, Public Leaderboard, and Founder Office Hours.

## Built APK Location

After running a debug build, the installable APK is generated at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

## Running & Pointing to Your Server

1. Make sure the KaryaSprout backend and user portal are running from the repo root:
   ```powershell
   npm run start
   ```
2. Choose the target server URL:
   - **Android Emulator (default):** Uses `http://10.0.2.2:3000` (which maps to your PC's `localhost:3000`, and automatically routes API calls to `http://10.0.2.2:4000`).
   - **Physical Android Phone (same Wi-Fi):** Find your PC's LAN IP (e.g. `192.168.1.25`), then sync & rebuild:
     ```powershell
     $env:KS_APP_URL = "http://192.168.1.25:3000"
     npx cap sync android
     ```
   - **Production Deployment:**
     ```powershell
     $env:KS_APP_URL = "https://app.karyasprout.in"
     npx cap sync android
     ```

## Building the APK

```powershell
cd mobile\karyasprout-android
npx cap sync android
cd android
$env:JAVA_HOME = "C:\Program Files\Java\jdk-17"
.\gradlew.bat assembleDebug
```

## Installing on a Connected Phone or Emulator

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

