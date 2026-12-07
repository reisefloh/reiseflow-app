"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const KEY = "rka-theme";
type Theme = "light" | "dark";

export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle("dark", t === "dark");
}

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
// anything but "dark" (incl. the retired "system") counts as light
const read = (): Theme => (localStorage.getItem(KEY) === "dark" ? "dark" : "light");

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? Moon : Sun;
  const label = next === "dark" ? "Dunkel" : "Hell";

  function change(t: Theme) {
    localStorage.setItem(KEY, t);
    window.dispatchEvent(new Event("storage"));
    applyTheme(t);
  }

  return (
    <Button variant="ghost" size="icon" className={className} onClick={() => change(next)} aria-label={`Design wechseln: ${label}`} title={`Design wechseln: ${label}`}>
      <Icon aria-hidden />
    </Button>
  );
}