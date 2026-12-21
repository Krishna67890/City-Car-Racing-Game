import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const buildDir = path.join(rootDir, 'GameDistribution-Build');
const zipPath = path.join(rootDir, 'City-Car-Racing-GameDistribution.zip');

if (!fs.existsSync(buildDir)) {
  console.error('[package-gd] Error: GameDistribution-Build/ directory not found. Run npm run build:gd first.');
  process.exit(1);
}

const indexPath = path.join(buildDir, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('[package-gd] Error: index.html missing at GameDistribution-Build/ root.');
  process.exit(1);
}

const html = fs.readFileSync(indexPath, 'utf8');
if (!html.includes('html5.api.gamedistribution.com/main.min.js') || !html.includes('GD_OPTIONS')) {
  console.error('[package-gd] Error: GameDistribution-Build/index.html is missing GD_OPTIONS or main.min.js.');
  process.exit(1);
}
if (html.includes('crazygames-sdk')) {
  console.error('[package-gd] Error: CrazyGames script found inside GameDistribution-Build/index.html.');
  process.exit(1);
}

if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

const pyScript = [
  'import os, sys, zipfile',
  'src = sys.argv[1]',
  'out = sys.argv[2]',
  'with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:',
  '    for cur, _, files in os.walk(src):',
  '        for name in sorted(files):',
  '            full = os.path.join(cur, name)',
  '            rel = os.path.relpath(full, src)',
  '            zf.write(full, rel)',
].join('\n');

execFileSync('python3', ['-c', pyScript, buildDir, zipPath], { stdio: 'inherit' });

const stat = fs.statSync(zipPath);
const sizeMb = stat.size / (1024 * 1024);
console.log(`[package-gd] Created ${path.basename(zipPath)} (${sizeMb.toFixed(2)} MB)`);
if (sizeMb >= 500) {
  console.error('[package-gd] Error: ZIP exceeds GameDistribution 500 MB limit.');
  process.exit(1);
}
if (html.includes('YOUR_GAMEDISTRIBUTION_GAME_ID')) {
  console.warn(
    '[package-gd] NOTE: GD_OPTIONS.gameId is still YOUR_GAMEDISTRIBUTION_GAME_ID. Set VITE_GD_GAME_ID=<your-32-char-id> and re-run npm run zip:gd before uploading.',
  );
}
