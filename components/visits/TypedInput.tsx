"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";

/** Free-text field for a value with a canonical form: shows `format(value)` and commits `parse(text)` on blur/Enter. Unparsable text commits "". */
export function TypedInput({
  id, value, onCommit, parse, format, placeholder, inputMode, className,
}: {
  id: string;
  value: string;
  onCommit: (v: string) => void;
  parse: (raw: string) => string | null;
  format: (v: string) => string;
  placeholder?: string;
  inputMode?: "numeric" | "text";
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && draft.trim() !== "" && parse(draft) === null;

  function commit() {
    if (draft === null) return;
    onCommit(draft.trim() === "" ? "" : (parse(draft) ?? ""));
    if (parse(draft) !== null || draft.trim() === "") setDraft(null);
  }

  return (
    <Input
      id={id}
      className={className}
      inputMode={inputMode}
      placeholder={placeholder}
      autoComplete="off"
      aria-invalid={invalid || undefined}
      value={draft ?? (value ? format(value) : "")}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter" && draft !== null) { e.preventDefault(); commit(); } }}
    />
  );
}
