# Build & Deployment Guide

## Prerequisites
- **Node.js** 18+ (LTS 20/22 recommended)
- **npm** (or Bun, lockfile `bun.lock` included)

---

## 1. Local Development

Install dependencies and start the combined Express + WebSocket + Vite dev server on port `3000`:

```bash
npm install
npm run dev
```

This serves:
- Vite React + TypeScript frontend at `http://127.0.0.1:3000/`
- WebSocket 4-player Peer rooms at `ws://127.0.0.1:3000/ws`
- Room discovery at `GET /api/rooms`
- Leaderboard API proxy at `GET /api/leaderboards` and `POST /api/leaderboards/submit`

---

## 2. Type-Checking, Linting & Production Build

Run ESLint, TypeScript (`tsc`), and Vite production bundling:

```bash
npm run lint
npm run build
```

### Production Bundle Details
- `vite.config.ts` sets `base: './'` so all chunk imports and `public/unity-assets/` paths resolve safely even when hosted under subpaths on CrazyGames CDN.
- Code splitting (`manualChunks`) produces focused chunks:
  - `react-vendor-*.js`
  - `three-core-*.js`
  - `three-loaders-*.js` (FBX/GLTF/RGBE loaders)
  - `icons-*.js`
  - `index-*.js` & `index-*.css`
- Total `dist/` output size: **~34 MB** (includes `dist/unity-assets/` containing exported `.fbx`, `.hdr`, `.mp3`/`.wav`, and `.png`/`.jpg` assets).

---

## 3. Deployment Options

### Option A: CrazyGames Static HTML5 CDN Upload
1. Run `npm run build`.
2. Zip the contents of `dist/` (making sure `index.html` is at archive root).
3. Upload the `.zip` in CrazyGames Developer Portal.
4. Note: In static CDN hosting without a Node backend, solo modes (`Quick Race`, `Circuit`, `Time Trial`, `AI Championship`, `Practice`) work fully offline/in-browser, and `src/net/multiplayerClient.ts` caps failed `/ws` probes after 2 attempts so it never spams the console.

### Option B: Full-Stack Node.js Server (Peer Rooms + Leaderboard Proxy)
1. Copy `.env.example` to `.env` and optionally populate:
   ```env
   CRAZYGAMES_GAME_ID=your_game_id
   CRAZYGAMES_LEADERBOARD_API_KEY=your_server_api_key
   ```
2. Build and start the server:
   ```bash
   npm run build
   npm start
   ```
3. Server binds to `0.0.0.0:3000`, serves `dist/`, handles WebSocket rooms at `/ws`, and proxies CrazyGames Leaderboard requests securely server-side.
