/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TARGET_PLATFORM?: string;
  readonly VITE_GD_GAME_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
