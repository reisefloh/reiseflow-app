import { useSyncExternalStore } from "react";

export interface InstallEvent extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" } | void>;
}

export type InstallState = { event: InstallEvent | null; installed: boolean };

let state: InstallState = { event: null, installed: false };
const listeners = new Set<() => void>();
const set = (next: Partial<InstallState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export const isIos = () =>
  typeof navigator !== "undefined" &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const isStandalone = () =>
  typeof window !== "undefined" &&
  ((navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia("(display-mode: standalone)").matches);

let started = false;
/** Captures the browser's install event once, so every page (not only the one open at that moment) can offer the installation. */
export function startInstallTracking(onPrompt?: (e: InstallEvent) => void) {
  if (started) return;
  started = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    set({ event: e as InstallEvent });
    onPrompt?.(e as InstallEvent);
  });
  window.addEventListener("appinstalled", () => set({ event: null, installed: true }));
}

/** Opens the native install dialog; the event is single-use, so it is dropped afterwards. */
export async function promptInstall() {
  const ev = state.event;
  if (!ev) return;
  set({ event: null });
  await ev.prompt();
}

export function useInstall(): InstallState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}
