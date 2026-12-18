//https://daveceddia.com/react-image-tag/
declare module '*.jpg';
declare module '*.png';
declare module '*.jpeg';
declare module '*.gif';

// vite-plugin-pwa virtual module
declare module 'virtual:pwa-register' {
  export interface RegisterSWOptions {
    immediate?: boolean;
    onNeedRefresh?: () => void;
    onOfflineReady?: () => void;
    onRegistered?: (
      registration: ServiceWorkerRegistration | undefined,
    ) => void;
    onRegisterError?: (error: Error) => void;
  }

  export function registerSW(
    options?: RegisterSWOptions,
  ): (reloadPage?: boolean) => Promise<void>;
}

// The app's own build (scripts/buildInfo.ts, defined in vite.config.ts)
declare const __BUILD_INFO__: import('./interfaces/BuildInfo').BuildInfo;
