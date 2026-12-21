# Testing & Verification Checklist

## Part A: Locally Verified in Workspace

- [x] **TypeScript Compilation & Vite Production Build (`npm run build` / `compile_applet`)**: Passed with 0 errors (`dist/` built cleanly at ~34 MB).
- [x] **ESLint Validation (`npm run lint` / `lint_applet`)**: Passed with 0 errors and 0 warnings.
- [x] **Relative Subpath Compatibility (`dist/index.html`)**: Verified all JS/CSS assets emit `./assets/...` relative URLs and Unity asset requests use `import.meta.env.BASE_URL`.
- [x] **Server Routes (`curl` against port 3000)**:
  - `GET /` -> `200 OK`
  - `GET /api/rooms` -> `200 OK` (`{"rooms":[]}`)
  - `GET /api/leaderboards?category=fastest_lap` -> `200 OK` (`configured: false` honest fallback when API keys are unset)
  - `POST /api/leaderboards/submit` -> `400` on invalid payload, `200 OK` (`configured: false`) when API keys are unset
- [x] **Secret Hygiene**: Verified no API keys exist in client code or `.env.example`; `.gitignore` excludes `.env`, `node_modules/`, and `dist/`.
- [x] **Existing Assets Preserved**: Verified `Assets/`, `Backups/`, `citycars/` captures, and `public/unity-assets/` remain intact.

---

## Part B: Manual / Portal Checks Required Outside Local Sandbox

These items require the **CrazyGames Developer Portal / QA Tool** or physical target devices to validate end-to-end:

- [ ] **CrazyGames QA Tool Boot & Lifecycle**: Confirm `loadingStart()`, `loadingStop()`, `gameplayStart()`, `gameplayStop()`, and `happytime()` show green in the CrazyGames SDK inspector.
- [ ] **Live Midgame & Rewarded Video Ads**: Verify ad overlays render via CrazyGames QA Tool, `soundEngine` mutes during playback and unmutes afterward, rewarded `+150c` / `Try Car Free` / `2x Finish Bonus` grant rewards only on `adFinished`, and closing/erroring an ad does not grant coins.
- [ ] **Responsive Banner Ad (`cg-banner-garage`)**: Verify banner displays in the Garage without overlapping controls and clears upon starting a race.
- [ ] **CrazyGames Account & Cloud Save Sync**: Sign in via `ProfileModal`, earn coins/lap records on Browser A, and verify `ccr_save_v4` syncs to Browser B.
- [ ] **Global Leaderboards with Portal API Keys**: Configure `CRAZYGAMES_GAME_ID` and `CRAZYGAMES_LEADERBOARD_API_KEY` on a live Node host and verify top-20 scores fetch and submit cleanly.
- [ ] **In-Game Purchases (Xsolla)**: Test `SDK.user.getXsollaUserToken()` and Pay Station widget URL inside a CrazyGames-enabled merchant project.
- [ ] **Multi-Device 3D Playtest**: Verify touch pads, fullscreen toggle, all 5 race modes (`Quick Race`, `Circuit`, `Time Trial`, `AI Championship`, `Practice`), Cyberpunk City weather, custom `.glb`/`.fbx` car import, `.json`/`.gpx` map import, and 4-player Peer ID rooms across desktop Chrome/Firefox/Edge and Android mobile browsers.
