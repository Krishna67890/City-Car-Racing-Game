# CrazyGames Developer Portal Setup Guide

This guide explains how to configure **City Car Racing** in the [CrazyGames Developer Portal](https://developer.crazygames.com/) and optionally connect the backend Leaderboard proxy.

---

## 1. Preparing the Build Package (`dist/`)

1. Run a clean production build:
   ```bash
   npm run build
   ```
2. Verify `dist/` contains:
   - `index.html` (referencing relative `./assets/...` paths thanks to `base: './'` in `vite.config.ts`)
   - `assets/` (split JS/CSS chunks)
   - `unity-assets/` (audio, cars, city, garage, sky, textures — ~34 MB total `dist/` footprint)
3. Zip the **contents** of `dist/` (so `index.html` sits at the root of the `.zip`, NOT inside a `dist/` subfolder) and upload it in **Builds -> Upload HTML5 build**.

---

## 2. Enabling CrazyGames SDK v3 Features in the Portal

In your game's Developer Portal dashboard:

1. **SDK Version**: Keep HTML5 SDK v3 enabled (`https://sdk.crazygames.com/crazygames-sdk-v3.js` is loaded asynchronously in `index.html`).
2. **Ads (Video + Banners)**:
   - **Midgame Ads**: Triggered only on post-race transitions (`Open Garage`, `Race Again`, or auto-return timer expiry) — never mid-race.
   - **Rewarded Ads**:
     - Garage header `+150c` Free Coins button
     - Collection showroom `Watch Ad · Try This Car Free`
     - Post-Race `Watch Ad · 2x Finish Bonus`
   - **Banners**: Responsive banner (`cg-banner-garage`) renders exclusively in the non-gameplay Garage menu and clears automatically on unmount or when starting a race.
3. **User Accounts & Cloud Data (`Save Sync`)**:
   - Enable **CrazyGames Account** and **Data Module** in the portal to synchronize `ccr_save_v4` across devices.
   - If the Data module is disabled, `src/sdk/crazyGames.ts` catches `dataModuleDisabled` and falls back to `localStorage` without errors.
4. **Leaderboards (Optional Server Integration)**:
   - Client builds uploaded statically to the CrazyGames CDN do not run `server.ts`.
   - If you deploy `server.ts` on a Node.js host and enable **CrazyGames Leaderboards**, set the following **server-only** environment variables (never prefix with `VITE_`):
     - `CRAZYGAMES_GAME_ID`
     - `CRAZYGAMES_LEADERBOARD_API_KEY`
   - The client queries `./api/leaderboards` and posts scores via `./api/leaderboards/submit`. When unset or on static CDN hosting, the UI displays career & per-track lap records honestly without fabricating rankings.
5. **In-Game Purchases (Xsolla)**:
   - Enable **In-Game Purchases** in the CrazyGames Portal and configure your Xsolla merchant Pay Station project.
   - The Shop modal (`src/components/ShopModal.tsx`) verifies `SDK.user.getXsollaUserToken()` cleanly and unlocks coin-earnable paint liveries offline/locally without simulating fake real-money purchases.

---

## 3. Using the CrazyGames QA Tool

Before submitting for review:
1. Open the **CrazyGames QA Tool** (or upload a draft build to the Portal preview).
2. Test in **Local / CrazyGames QA** mode:
   - Verify the Boot Loading screen triggers `loadingStart()` -> `loadingStop()`.
   - Start a race and verify `gameplayStart()` fires when the `4-3-2-1` countdown ends.
   - Press `Esc` / Pause, switch tabs, or finish the race and verify `gameplayStop()` fires.
   - Trigger a Rewarded Ad (`+150c`) and Midgame Ad and confirm audio mutes during the ad and unmutes afterward.
   - Confirm `cg-banner-garage` displays cleanly in the Garage and disappears completely when entering a race.
