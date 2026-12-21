# CrazyGames SDK v3 Integration Architecture

`City Car Racing` integrates **CrazyGames HTML5 SDK v3** strictly inside the playable browser runtime (`src/sdk/crazyGames.ts`), leaving the Unity editor source assets (`Assets/`) untouched.

---

## 1. Script Loading & Initialization (`index.html` & `src/sdk/crazyGames.ts`)

- `index.html` loads `<script id="crazygames-sdk-v3-script" src="https://sdk.crazygames.com/crazygames-sdk-v3.js" async></script>`.
- `crazyGames.init()` enforces:
  - **Single-init lock** (`initPromise` / `initialized` guard) to prevent duplicate initialization.
  - **2.4s timeout guard** so local offline/sandboxed browsers never hang waiting for external CDN scripts.
  - **Environment detection**: `'crazygames' | 'local' | 'disabled' | 'standalone'`.
  - **Feature probing**: Safely checks `sdk.user.isUserAccountAvailable`, `sdk.user.getUser()`, installs `addAuthListener`, and probes `sdk.data.getItem('__cg_probe__')` to detect whether the Data module is enabled.

---

## 2. Game Lifecycle & Auto-Pause Events

- **Boot Loading**:
  - `crazyGames.loadingStart()` runs on app mount (`App.tsx`) while `LoadingScreen.tsx` displays initialization and save-sync progress.
  - `crazyGames.loadingStop()` runs as soon as `init()` and cloud-save merge complete.
- **Gameplay Active State**:
  - `RaceCanvas.tsx` fires `onRaceStart()` -> `crazyGames.gameplayStart()` as soon as the `4-3-2-1` starting lights clear.
  - `App.tsx` tracks `screen === 'race' && !racePaused && !raceResult && !adBusy` and immediately calls `crazyGames.gameplayStop()` on pause, exit, race finish, or ad start.
- **Celebration Trigger**:
  - `crazyGames.happytime()` is called on major victories (1st place finish in AI/Circuit/Peer races, Championship series title, or beating a track lap record).
- **Focus Loss Protection**:
  - `document.visibilitychange` and `window.blur` automatically mute `soundEngine.setFocusMuted(true)` and pause solo races (`setRacePaused(true)`).

---

## 3. Video Ads & Audio Synchronization (`src/audio/soundEngine.ts`)

- `crazyGames.requestAd('midgame' | 'rewarded')`:
  - Uses an `adInFlight` mutex to block concurrent ad requests.
  - In `adStarted`: invokes `gameplayStop()`, `onPause()`, and `soundEngine.setAdMuted(true)` (suspending `AudioContext` and muting looping music/engine gains while preserving user volume sliders).
  - In `adFinished`: rewards **only** when `type === 'rewarded'`, restores audio (`setAdMuted(false)`), and resolves `'rewarded'` / `'completed'`.
  - In `adError` / exceptions: restores audio cleanly and resolves `'error'` without granting rewards or crashing.

---

## 4. Responsive Banners (`src/components/CrazyBanner.tsx`)

- Requests a responsive banner (`requestResponsiveBanner` with fallback to `728x90`) on `cg-banner-garage` with a `20.5s` per-container cooldown.
- Automatically invokes `clearBanner(containerId)` on unmount or when switching out of the Garage (so banners **never** overlay active 3D racing).
- Hidden cleanly in `standalone` / `disabled` environments so offline play has zero broken placeholders.

---

## 5. Cloud Data Merge & Leaderboards (`src/data/saveManager.ts`, `server.ts`)

- `persistSaveData()` writes `city_car_racing_save_v4` to `localStorage` and mirrors a compact cloud payload to `crazyGames.writeCloudItem('ccr_save_v4', ...)`.
- `loadMergedCloudSave()` merges local and cloud saves monotonically (preserving highest coins, XP, unlocked cars/cosmetics, upgrades, achievements, and fastest per-map lap/race times).
- `server.ts` provides validated `GET /api/leaderboards` and `POST /api/leaderboards/submit` proxy endpoints using server-only `CRAZYGAMES_GAME_ID` and `CRAZYGAMES_LEADERBOARD_API_KEY` env vars.
