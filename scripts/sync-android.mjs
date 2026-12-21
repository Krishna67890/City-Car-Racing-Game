import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'Android-Web-Build');
const DEST_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'www');

const FORBIDDEN_PATTERNS = [
  /api\.gamemonetize\.com/i,
  /gamemonetize-sdk/i,
  /window\.SDK_OPTIONS/i,
  /sdk\.crazygames\.com/i,
  /crazygames-sdk-v3/i,
  /html5\.api\.gamedistribution\.com/i,
  /gamedistribution-jssdk/i,
  /window\["GD_OPTIONS"\]/i,
  /window\.GD_OPTIONS/i,
  /e4c99m05p8w3c8jfru01s8ta224msnsg/i,
];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(p, out);
    else if (entry.isFile()) out.push(p);
  }
  return out;
}

if (!fs.existsSync(SRC_DIR)) {
  console.error(`[sync-android] Missing build directory: ${SRC_DIR}. Run npm run build:android first.`);
  process.exit(1);
}

fs.rmSync(DEST_DIR, { recursive: true, force: true });
copyDir(SRC_DIR, DEST_DIR);

// Audit text files (HTML, JS, CSS) for forbidden third-party web ad SDKs
const files = walkFiles(DEST_DIR);
const textFiles = files.filter((f) => /\.(html|js|mjs|css|json)$/i.test(f));
const violations = [];

for (const file of textFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const rx of FORBIDDEN_PATTERNS) {
    if (rx.test(content)) {
      violations.push({ file: path.relative(ROOT, file), pattern: String(rx) });
    }
  }
}

const totalBytes = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);
console.log(
  `[sync-android] Synced ${files.length} files (${(totalBytes / (1024 * 1024)).toFixed(2)} MB) -> ${path.relative(ROOT, DEST_DIR)}`,
);

if (violations.length > 0) {
  console.error('[sync-android] FAILED web ad SDK leak audit:');
  for (const v of violations) {
    console.error(`  - ${v.file} matched ${v.pattern}`);
  }
  process.exit(1);
}

console.log('[sync-android] PASS: Zero GameMonetize / CrazyGames / GameDistribution SDK leaks found.');
