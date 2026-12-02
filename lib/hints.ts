"use client";

import { useSyncExternalStore } from "react";

const KEY = "rka-hints";

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/** First-run hints are on until the user switches them off (here or in Einstellungen). */
export function useHintsOn(): boolean {
  return useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) !== "off", () => false);
}

export function setHintsOn(on: boolean) {
  if (on) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, "off");
  window.dispatchEvent(new Event("storage"));
}
