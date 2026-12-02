"use client";

import { useSyncExternalStore } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const KEY = "rka-theme";
type Theme = "system" | "light" | "dark";

export function applyTheme(t: Theme) {
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
const read = (): Theme => (localStorage.getItem(KEY) as Theme | null) ?? "light";

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);

  function change(t: Theme) {
    localStorage.setItem(KEY, t);
    window.dispatchEvent(new Event("storage"));
    applyTheme(t);
  }

  return (
    <div className="grid gap-3">
      <Label>Darstellung</Label>
      <RadioGroup value={theme} onValueChange={(v) => change(v as Theme)} className="grid gap-2">
        <Label className="flex items-center gap-2"><RadioGroupItem value="system" /> Wie das Gerät</Label>
        <Label className="flex items-center gap-2"><RadioGroupItem value="light" /> Hell</Label>
        <Label className="flex items-center gap-2"><RadioGroupItem value="dark" /> Dunkel</Label>
      </RadioGroup>
    </div>
  );
}
