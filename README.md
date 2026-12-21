# City Car Racing

**City Car Racing** is a browser-playable 3D arcade and circuit racing game built with **React 19, TypeScript, Three.js (`three`), Vite 6, Tailwind CSS, and Express/WebSocket (`ws`)**, powered by exported 3D vehicles, garage models, skies, textures, and audio from the **Unity project (`Assets/`)**.

It is integrated with the **CrazyGames HTML5 SDK v3** while remaining 100% playable locally and offline in standard desktop and mobile browsers.

---

## Key Features

### 3D Garage & Showroom
- Interactive 360° 3D garage showroom (`GarageCanvas.tsx`) with Unity-exported garage & car models (`public/unity-assets/`).
- **12 Factory Sports & Hypercars** (Fury, Diesel, Lagoon, Zegato, Megan, Thunder, Stranger, Caravan, Apex GT-R, Valkyrie RS, Phantom V12, Solaris Evo) plus custom **`.glb` / `.gltf` / `.fbx` 3D car imports**.
- **Stage 1–5 Performance Upgrades** with live engine power calculation (`HP`) and **Live 3D Paint Color Customization** + Paddock Shop liveries.

### 5 Game Modes + 4 Built-in City Circuits
- **Quick Race**: 4-car race against competitive AI opponents on any track.
- **Circuit Racing**: Official 4-lap race with full standings.
- **Time Trial**: Solo hot-lap attack to set personal and track lap records.
- **AI Championship**: 3-round series across *Downtown GP*, *Cyberpunk City*, and *Apex Speedway* with cumulative F1-style points (`10 / 6 / 4 / 2`).
- **Practice Mode**: Free solo laps to learn corners and test car upgrades.
- **4 Tracks + Custom Maps**: *Downtown GP*, *Harbor Sprint*, *Cyberpunk City*, and *Apex Speedway*, plus **`.json` / `.geojson` / `.gpx`** map imports.
- **4 Lighting / Weather Modes**: **Day**, **Night**, **Overcast**, and **Cyberpunk**.

### 4-Player Peer ID Rooms & Profiles
- Host or join **4-player WebSocket rooms** (`server.ts` `/ws`) with shareable `PEER-XXXX` IDs, custom laps/map/weather setup, and automatic AI opponent fill for empty slots.
- Switch anytime between the **4 developer drivers** (*Krishna Patil*, *Krutika Sonawne*, *Girish Sonar*, *Arti Shinde*) or a **personal custom driver name**.
- Start with **0 Coins** — earn Coins by picking up spinning gold coins on the track (`+25c` each) and completing races, challenges, and achievements.

### CrazyGames HTML5 SDK v3
- Safe async SDK initialization (`src/sdk/crazyGames.ts`) with loading screen (`LoadingScreen.tsx`) and seamless local fallback.
- Rewarded Ads (`+150c`, `Try Car Free`, `2x Finish Bonus`) and between-race Midgame Ads with strict audio mute + pause hooks.
- Non-gameplay responsive Banner Ads (`CrazyBanner.tsx`) strictly outside race gameplay.
- Gameplay lifecycle (`loadingStart/Stop`, `gameplayStart/Stop`, `happytime`), optional CrazyGames Account sign-in, Cloud Save merging (`ccr_save_v4`), Leaderboards UI + optional backend proxy (`/api/leaderboards`), and Paddock Shop Xsolla token probe.

---

## Controls

| Action | PC Keyboard | Mobile Touch |
| --- | --- | --- |
| Accelerate | `W` / `Up Arrow` | **Gas** pad |
| Brake / Reverse | `S` / `Down Arrow` | **Brake** pad |
| Steer Left / Right | `A` / `D` or `Left` / `Right` | **Left / Right** arrows |
| Nitrous Boost | `Shift` / `N` | **Nitro** pad |
| Handbrake / Drift | `Space` | — |
| Pause / Resume | `Esc` | **Pause** button |

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000/` in your browser.
- Production full-stack server: `npm run build && npm start`
- Static CrazyGames CDN zip bundle: run `npm run build` and upload the contents of `dist/` (uses relative `./` paths).

---

## Repository Structure

- `src/App.tsx` — Main application shell, SDK lifecycle, race modes, HUD, and Garage UI
- `src/sdk/crazyGames.ts` — CrazyGames HTML5 SDK v3 bridge & fallback manager
- `src/components/RaceCanvas.tsx` — Three.js 3D racing physics, AI, track coins, lap/distance/clean-lap telemetry
- `src/components/GarageCanvas.tsx` — Three.js interactive 3D showroom & live car paint materials
- `src/components/LeaderboardModal.tsx`, `ShopModal.tsx`, `LoadingScreen.tsx`, `CrazyBanner.tsx` — CrazyGames & progression modals
- `src/data/carCatalog.ts` & `src/data/saveManager.ts` — Car specs, tracks, paint swatches, achievements, local + cloud save merge
- `server.ts` — Express + WebSocket 4-player Peer rooms & optional CrazyGames Leaderboard API proxy
- `Assets/`, `Backups/`, `citycars/` — Original Unity project files and visual captures preserved intact

---

## Development Team & Credits

- **Krishna Patil** — Game Developer
- **Krutika Sonawne** — Development Team
- **Girish Sonar** — Development Team
- **Arti Shinde** — Development Team

**Developed as an Engineering Graphics Project**  
**Matoshri College of Engineering & Research Centre, Nashik**  
**© 2026 City Car Racing. All Rights Reserved.**
