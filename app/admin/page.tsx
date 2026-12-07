"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCheck, Download, Inbox, LogOut, Mail, MailOpen, RefreshCw, Search, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type Item = { id: string; type: string; message: string; email: string; submittedAt: string; hasAttachment: boolean; read: boolean; done: boolean };
type Filter = "new" | "open" | "all";

const REFRESH_MS = 60_000;
const typeLabels: Record<string, string> = {
  bug: "Fehler",
  feature: "Funktionswunsch",
  question: "Frage",
  "template-request": "Excel-Vorlage",
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" });
};

async function api<T>(url: string, init?: RequestInit): Promise<{ status: number; data: T }> {
  const res = await fetch(url, { ...init, headers: { Accept: "application/json", ...init?.headers }, cache: "no-store" });
  return { status: res.status, data: (await res.json().catch(() => ({}))) as T };
}

function Login({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { status, data } = await api<{ error?: string }>("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ password }),
    }).catch(() => ({ status: 0, data: { error: "Server nicht erreichbar." } as { error?: string } }));
    setBusy(false);
    if (status === 200) onSignedIn();
    else setError(data.error ?? "Anmeldung fehlgeschlagen.");
  }

  return (
    <div className="mx-auto mt-16 w-full max-w-sm">
      <Card>
        <CardHeader>
          <CardTitle>Admin-Anmeldung</CardTitle>
          <CardDescription>Nur für die Verwaltung der Anfragen.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="password">Passwort</Label>
              <Input id="password" type="password" autoComplete="current-password" autoFocus required maxLength={1024} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && <Alert variant="destructive"><AlertDescription role="alert">{error}</AlertDescription></Alert>}
            <Button type="submit" disabled={busy || !password}>{busy ? "Prüfe …" : "Anmelden"}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminPage() {
  const [auth, setAuth] = useState<"loading" | "out" | "in" | "disabled">("loading");
  const [items, setItems] = useState<Item[]>([]);
  const [invalid, setInvalid] = useState(0);
  const [loadedAt, setLoadedAt] = useState<Date>();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("new");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string>();

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const { status, data } = await api<{ requests?: Item[]; invalid?: number }>("/api/admin");
      if (status === 503) setAuth("disabled");
      else if (status === 401) setAuth("out");
      else if (status === 200) {
        setItems(data.requests ?? []);
        setInvalid(data.invalid ?? 0);
        setLoadedAt(new Date());
        setAuth("in");
      } else toast.error("Anfragen konnten nicht geladen werden.");
    } catch {
      toast.error("Server nicht erreichbar.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (auth !== "in") return;
    const timer = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [auth, load]);

  const counts = useMemo(() => ({ new: items.filter((i) => !i.read).length, open: items.filter((i) => !i.done).length, all: items.length }), [items]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => (filter === "new" ? !i.read : filter === "open" ? !i.done : true))
      .filter((i) => !q || `${i.message} ${i.email} ${typeLabels[i.type] ?? i.type}`.toLowerCase().includes(q));
  }, [items, filter, query]);
  const current = items.find((i) => i.id === openId);

  async function review(id: string, patch: Partial<Pick<Item, "read" | "done">>) {
    setItems((all) => all.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    const { status } = await api(`/api/admin/${id}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }).catch(() => ({ status: 0 }));
    if (status === 401) setAuth("out");
    else if (status !== 200) {
      toast.error("Änderung konnte nicht gespeichert werden.");
      void load();
    }
  }

  function open(item: Item) {
    setOpenId(item.id);
    if (!item.read) void review(item.id, { read: true });
  }

  async function logout() {
    await api("/api/admin/logout", { method: "POST" }).catch(() => undefined);
    setItems([]);
    setAuth("out");
  }

  if (auth === "loading") return <div className="h-24 animate-pulse rounded-lg bg-muted" aria-label="Lädt" />;
  if (auth === "disabled") return <Alert variant="destructive"><AlertDescription>Admin ist nicht konfiguriert.</AlertDescription></Alert>;
  if (auth === "out") return <Login onSignedIn={() => void load()} />;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold"><Inbox className="size-6" aria-hidden />Anfragen</h1>
          <p className="text-sm text-muted-foreground">
            {counts.new} neu · {counts.open} offen · {counts.all} gesamt
            {loadedAt && ` · aktualisiert ${loadedAt.toLocaleTimeString("de-DE", { timeStyle: "short" })}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={refreshing}>
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden />Aktualisieren
          </Button>
          <Button variant="ghost" onClick={logout}><LogOut className="size-4" aria-hidden />Abmelden</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="new"><Mail aria-hidden />Neu ({counts.new})</TabsTrigger>
            <TabsTrigger value="open"><MailOpen aria-hidden />Offen ({counts.open})</TabsTrigger>
            <TabsTrigger value="all"><Inbox aria-hidden />Alle ({counts.all})</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input className="pl-8" type="search" placeholder="Suchen …" aria-label="Anfragen durchsuchen" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {invalid > 0 && <Alert><AlertDescription>{invalid} ungültige Anfrage(n) übersprungen.</AlertDescription></Alert>}

      {visible.length === 0 ? (
        <div className="grid justify-items-center gap-2 rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          <MailOpen className="size-8" aria-hidden />
          {items.length === 0 ? "Keine Anfragen vorhanden." : filter === "new" ? "Keine neuen Anfragen. Alles gelesen." : "Keine Treffer."}
        </div>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Status</TableHead>
                <TableHead>Anfrage</TableHead>
                <TableHead className="hidden w-40 sm:table-cell">Eingegangen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((i) => (
                <TableRow key={i.id} className="cursor-pointer" onClick={() => open(i)}>
                  <TableCell className="align-top">
                    {i.done ? <Badge variant="outline">Erledigt</Badge> : i.read ? <Badge variant="secondary">Gelesen</Badge> : <Badge>Neu</Badge>}
                  </TableCell>
                  <TableCell className="max-w-0 align-top whitespace-normal">
                    <button type="button" className={cn("block w-full text-left outline-none focus-visible:underline", !i.read && "font-semibold")} onClick={(e) => { e.stopPropagation(); open(i); }}>
                      {typeLabels[i.type] ?? i.type}{i.hasAttachment && " · Anhang"}
                    </button>
                    <p className="truncate text-sm font-normal text-muted-foreground">{i.message}</p>
                    <p className="text-xs text-muted-foreground sm:hidden">{formatDate(i.submittedAt)}</p>
                  </TableCell>
                  <TableCell className="hidden align-top text-muted-foreground sm:table-cell">{formatDate(i.submittedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!current} onOpenChange={(o) => !o && setOpenId(undefined)}>
        <DialogContent className="sm:max-w-xl">
          {current && (
            <>
              <DialogHeader>
                <DialogTitle>{typeLabels[current.type] ?? current.type}</DialogTitle>
                <DialogDescription>
                  {formatDate(current.submittedAt)} ·{" "}
                  {current.email ? <a className="underline" href={`mailto:${current.email}`}>{current.email}</a> : "Keine E-Mail angegeben"}
                </DialogDescription>
              </DialogHeader>
              <p className="max-h-[50dvh] overflow-y-auto rounded-md bg-muted/50 p-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{current.message}</p>
              {current.hasAttachment && (
                <Button variant="outline" className="w-fit" nativeButton={false} render={<a href={`/api/admin/${current.id}/attachment`} />}>
                  <Download className="size-4" aria-hidden />Anhang herunterladen
                </Button>
              )}
              <DialogFooter>
                <Button variant="ghost" onClick={() => { void review(current.id, { read: false }); setOpenId(undefined); }}>
                  <Mail className="size-4" aria-hidden />Als neu markieren
                </Button>
                {current.done ? (
                  <Button variant="outline" onClick={() => void review(current.id, { done: false })}><Undo2 className="size-4" aria-hidden />Wieder öffnen</Button>
                ) : (
                  <Button onClick={() => { void review(current.id, { done: true }); setOpenId(undefined); }}><CheckCheck className="size-4" aria-hidden />Erledigt</Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
