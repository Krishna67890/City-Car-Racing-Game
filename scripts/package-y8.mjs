import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const buildDir = path.join(rootDir, 'Y8-Game-Build');
const zipPath = path.join(rootDir, 'City-Car-Racing-Y8.zip');

if (!fs.existsSync(buildDir)) {
  console.error('[package-y8] Error: Y8-Game-Build/ directory not found. Run npm run build:y8 first.');
  process.exit(1);
}

const indexPath = path.join(buildDir, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('[package-y8] Error: index.html missing at Y8-Game-Build/ root.');
  process.exit(1);
}

function removeProhibitedFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removeProhibitedFiles(fullPath);
    } else if (entry.isFile() && /\.(fbx|hdr)$/i.test(entry.name)) {
      console.log(`[package-y8] Removing prohibited file: ${fullPath}`);
      fs.unlinkSync(fullPath);
    }
  }
}

removeProhibitedFiles(buildDir);

const html = fs.readFileSync(indexPath, 'utf8');
if (!html.includes('cdn.y8.com/minimal-sdk/2-0/y8.min.js') || !html.includes('304373') || !html.includes('6b27890d1023379f930c0a39')) {
  console.error('[package-y8] Error: Y8-Game-Build/index.html is missing Y8 SDK script or credentials.');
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
  '            if name.lower().endswith((".fbx", ".hdr")): continue',
  '            rel = os.path.relpath(full, src)',
  '            zf.write(full, rel)',
].join('\n');

const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
try {
  execFileSync(pythonCmd, ['-c', pyScript, buildDir, zipPath], { stdio: 'inherit' });
} catch {
  execFileSync('python', ['-c', pyScript, buildDir, zipPath], { stdio: 'inherit' });
}

const stat = fs.statSync(zipPath);
const sizeMb = stat.size / (1024 * 1024);
console.log(`[package-y8] Successfully created ${path.basename(zipPath)} (${sizeMb.toFixed(2)} MB) with ZERO FBX and ZERO HDR files.`);
