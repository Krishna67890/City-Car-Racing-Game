import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const buildDir = path.join(rootDir, 'GameMonetize-Build');
const zipPath = path.join(rootDir, 'City-Car-Racing-GameMonetize.zip');

if (!fs.existsSync(buildDir)) {
  console.error('[package-gm] Error: GameMonetize-Build/ directory not found. Run npm run build:gm first.');
  process.exit(1);
}

const indexPath = path.join(buildDir, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('[package-gm] Error: index.html missing at GameMonetize-Build/ root.');
  process.exit(1);
}

const html = fs.readFileSync(indexPath, 'utf8');
if (
  !html.includes('https://api.gamemonetize.com/sdk.js') ||
  !html.includes('window.SDK_OPTIONS') ||
  !html.includes('gamemonetize-sdk')
) {
  console.error('[package-gm] Error: GameMonetize-Build/index.html is missing SDK_OPTIONS or api.gamemonetize.com/sdk.js.');
  process.exit(1);
}
if (html.includes('crazygames-sdk') || html.includes('gamedistribution-jssdk')) {
  console.error('[package-gm] Error: Another platform SDK script was found inside GameMonetize-Build/index.html.');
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
  '    for cur, dirs, files in os.walk(src):',
  '        rel_cur = os.path.relpath(cur, src)',
  '        if rel_cur == "assets" and "aistudio" in dirs:',
  '            dirs.remove("aistudio")',
  '        for name in sorted(files):',
  '            full = os.path.join(cur, name)',
  '            rel = os.path.relpath(full, src)',
  '            zf.write(full, rel)',
].join('\n');

execFileSync('python3', ['-c', pyScript, buildDir, zipPath], { stdio: 'inherit' });

const stat = fs.statSync(zipPath);
const sizeMb = stat.size / (1024 * 1024);
console.log(`[package-gm] Created ${path.basename(zipPath)} (${sizeMb.toFixed(2)} MB)`);
if (sizeMb >= 500) {
  console.error('[package-gm] Error: ZIP exceeds 500 MB limit.');
  process.exit(1);
}
if (html.includes('YOUR_ACTUAL_GAME_ID') || html.includes('your_game_id_here')) {
  console.error('[package-gm] Error: Placeholder GameMonetize Game ID detected in GameMonetize-Build/index.html.');
  process.exit(1);
}
if (/ (src|href)="\/(assets|unity-assets)\//.test(html)) {
  console.error('[package-gm] Error: Absolute root asset path detected in GameMonetize-Build/index.html.');
  process.exit(1);
}
