import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function escapeJsString(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/'/g, "\\'")
    .replace(/</g, '\\u003c');
}

function platformSdkHtmlPlugin(): Plugin {
  let resolvedCommand: 'build' | 'serve' = 'serve';

  return {
    name: 'city-car-racing-platform-sdk-html',
    configResolved(config) {
      resolvedCommand = config.command;
      if (config.mode === 'y8' && !process.env.VITE_TARGET_PLATFORM) {
        process.env.VITE_TARGET_PLATFORM = 'y8';
      }
    },
    transformIndexHtml(html) {
      const fallbackTarget = resolvedCommand === 'build' ? 'gamemonetize' : 'standalone';
      const target = (process.env.VITE_TARGET_PLATFORM ?? fallbackTarget).trim().toLowerCase();

      if (target === 'android') {
        const androidMeta = '    <meta name="ccr-platform" content="android" />';
        return html.replace('    <!-- PLATFORM_SDK_SCRIPTS -->', androidMeta);
      }

      if (target === 'crazygames') {
        const cgScript =
          '    <script id="crazygames-sdk-v3-script" src="https://sdk.crazygames.com/crazygames-sdk-v3.js" async></script>';
        return html.replace('    <!-- PLATFORM_SDK_SCRIPTS -->', cgScript);
      }

      if (target === 'gamedistribution' || target === 'gd') {
        const gdGameId = escapeJsString(
          (process.env.VITE_GD_GAME_ID ?? '').trim() || 'YOUR_GAMEDISTRIBUTION_GAME_ID',
        );
        const gdScripts = [
          '    <script type="text/javascript">',
          '      window.__CCR_GD_EVENT_QUEUE__ = window.__CCR_GD_EVENT_QUEUE__ || [];',
          '      window["GD_OPTIONS"] = {',
          `        "gameId": "${gdGameId}",`,
          '        "onEvent": function (event) {',
          '          if (typeof window.__CCR_GD_DISPATCH__ === "function") {',
          '            window.__CCR_GD_DISPATCH__(event);',
          '          } else {',
          '            window.__CCR_GD_EVENT_QUEUE__.push(event);',
          '          }',
          '        }',
          '      };',
          '      (function (d, s, id) {',
          '        var js, fjs = d.getElementsByTagName(s)[0];',
          '        if (d.getElementById(id)) return;',
          '        js = d.createElement(s);',
          '        js.id = id;',
          '        js.src = "https://html5.api.gamedistribution.com/main.min.js";',
          '        fjs.parentNode.insertBefore(js, fjs);',
          '      })(document, "script", "gamedistribution-jssdk");',
          '    </script>',
        ].join('\n');
        return html.replace('    <!-- PLATFORM_SDK_SCRIPTS -->', gdScripts);
      }

      if (target === 'gamemonetize' || target === 'gm') {
        const gmGameId = escapeJsString(
          (process.env.VITE_GAMEMONETIZE_GAME_ID ?? '').trim() ||
            'e4c99m05p8w3c8jfru01s8ta224msnsg',
        );
        const gmScripts = [
          '    <script type="text/javascript">',
          '      window.__CCR_GM_EVENT_QUEUE__ = window.__CCR_GM_EVENT_QUEUE__ || [];',
          '      window.SDK_OPTIONS = {',
          `        gameId: "${gmGameId}",`,
          '        onEvent: function (a) {',
          '          switch (a && a.name) {',
          '            case "SDK_GAME_PAUSE":',
          '            case "SDK_GAME_START":',
          '            case "SDK_READY":',
          '            case "SDK_ERROR":',
          '              if (typeof window.__CCR_GM_DISPATCH__ === "function") {',
          '                window.__CCR_GM_DISPATCH__(a);',
          '              } else {',
          '                window.__CCR_GM_EVENT_QUEUE__.push(a);',
          '              }',
          '              break;',
          '            default:',
          '              if (a && typeof window.__CCR_GM_DISPATCH__ === "function") {',
          '                window.__CCR_GM_DISPATCH__(a);',
          '              }',
          '              break;',
          '          }',
          '        }',
          '      };',
          '      (function (a, b, c) {',
          '        var d = a.getElementsByTagName(b)[0];',
          '        a.getElementById(c) || (a = a.createElement(b), a.id = c,',
          '        a.src = "https://api.gamemonetize.com/sdk.js", d.parentNode.insertBefore(a, d));',
          '      })(document, "script", "gamemonetize-sdk");',
          '    </script>',
        ].join('\n');
        return html.replace('    <!-- PLATFORM_SDK_SCRIPTS -->', gmScripts);
      }

      if (target === 'y8') {
        const y8Scripts = [
          '    <script id="y8-sdk-script" src="https://cdn.y8.com/minimal-sdk/2-0/y8.min.js" async></script>',
          '    <script>',
          '      let y8Sdk;',
          '      window.addEventListener("y8sdk.ready", function () {',
          '        if (window.y8 && typeof window.y8.sdk === "function") {',
          '          y8Sdk = window.y8.sdk();',
          '          window.y8Sdk = y8Sdk;',
          '          const appConfig = {',
          '            appId: "6b27890d1023379f930c0a39",',
          '            autoLogin: true',
          '          };',
          '          const adConfig = {',
          '            gameId: "304373",',
          '            preloadAdBreaks: "on",',
          '            sound: "on",',
          '            onReady: function () {}',
          '          };',
          '          y8Sdk.init(appConfig, adConfig);',
          '          y8Sdk.onAuth(function (user, error) {});',
          '        }',
          '      }, { once: true });',
          '      if (window.y8 && window.y8.emitReadyEvent) {',
          '        window.y8.emitReadyEvent();',
          '      }',
          '    </script>',
        ].join('\n');
        return html.replace('    <!-- PLATFORM_SDK_SCRIPTS -->', y8Scripts);
      }

      return html.replace('    <!-- PLATFORM_SDK_SCRIPTS -->\n', '');
    },
  };
}

export default defineConfig(({ mode }) => {
  const isAndroidBuild = mode === 'android' || (process.env.VITE_TARGET_PLATFORM ?? '').trim().toLowerCase() === 'android';

  return {
    base: './',
    plugins: [react(), tailwindcss(), platformSdkHtmlPlugin()],
    resolve: {
      alias: isAndroidBuild
        ? [
            {
              find: './activeAdapter',
              replacement: path.resolve(__dirname, 'src/platform/androidOnlyAdapter.ts'),
            },
          ]
        : [],
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three/examples/jsm/loaders')) {
              return 'three-loaders';
            }
            if (id.includes('node_modules/three')) {
              return 'three-core';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'icons';
            }
            if (id.includes('node_modules/react')) {
              return 'react-vendor';
            }
          },
        },
      },
    },
  };
});
