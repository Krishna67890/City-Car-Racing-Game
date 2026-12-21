import { build } from 'vite';

process.env.NODE_ENV = 'production';
process.env.VITE_TARGET_PLATFORM = 'y8';

async function run() {
  try {
    await build({
      mode: 'y8',
      build: {
        outDir: 'Y8-Game-Build',
      },
    });
    console.log('[build-y8] Vite build completed successfully.');
  } catch (err) {
    console.error('[build-y8] Vite build failed:', err);
    process.exit(1);
  }
}

run();
