import { decrypt, derive, encrypt } from "./crypto";

export type Phase = "waiting" | "connecting" | "transferring" | "done";

const ICE: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
const CHUNK = 16 * 1024;
const WAIT_MS = 5 * 60 * 1000;
const CONNECT_MS = 30 * 1000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const aborted = () => new Error("Abgebrochen.");

async function call<T = Record<string, string | undefined>>(id: string, method: "GET" | "POST" | "DELETE", body?: object): Promise<{ status: number; data: T }> {
  const res = await fetch(`/api/sync/${id}`, { method, body: body && JSON.stringify(body), cache: "no-store" });
  return { status: res.status, data: (await res.json().catch(() => ({}))) as T };
}

function gathered(pc: RTCPeerConnection) {
  return new Promise<void>((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    pc.addEventListener("icegatheringstatechange", () => pc.iceGatheringState === "complete" && resolve());
    setTimeout(resolve, 5000);
  });
}

function opened(pc: RTCPeerConnection, ch: RTCDataChannel, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Keine Verbindung möglich. Prüfen Sie, ob beide Geräte im selben WLAN sind, oder nutzen Sie die Sicherungsdatei.")), CONNECT_MS);
    const done = (fn: () => void) => { clearTimeout(timer); fn(); };
    if (ch.readyState === "open") return done(resolve);
    ch.addEventListener("open", () => done(resolve));
    pc.addEventListener("connectionstatechange", () => pc.connectionState === "failed" && done(() => reject(new Error("Verbindung fehlgeschlagen. Das Netzwerk blockiert die direkte Verbindung. Nutzen Sie die Sicherungsdatei."))));
    signal.addEventListener("abort", () => done(() => reject(aborted())));
  });
}

/** Queues incoming messages so none is lost between two awaits. */
function reader(ch: RTCDataChannel, signal: AbortSignal) {
  const queue: string[] = [];
  let wake: (() => void) | undefined;
  let failure: Error | undefined;
  const fail = (error: Error) => { failure = error; wake?.(); };
  ch.addEventListener("message", (e) => { queue.push(String(e.data)); wake?.(); });
  ch.addEventListener("close", () => fail(new Error("Verbindung unterbrochen.")));
  signal.addEventListener("abort", () => fail(aborted()));
  return async function next(): Promise<string> {
    while (!queue.length) {
      if (failure) throw failure;
      await new Promise<void>((resolve) => { wake = resolve; });
    }
    return queue.shift()!;
  };
}

/** Source device: waits for the receiver and pushes the backup JSON over a direct encrypted data channel. */
export async function sendData(code: string, payload: string, onPhase: (p: Phase) => void, signal: AbortSignal): Promise<void> {
  const { id, key } = await derive(code);
  const pc = new RTCPeerConnection({ iceServers: ICE });
  try {
    const ch = pc.createDataChannel("sync");
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    const stored = await call(id, "POST", { offer: await encrypt(key, JSON.stringify(pc.localDescription)) });
    if (stored.status !== 200) throw new Error("Server nicht erreichbar. Bitte erneut versuchen.");
    onPhase("waiting");
    let answer: string | undefined;
    for (const start = Date.now(); !answer; await sleep(1500)) {
      if (signal.aborted) throw aborted();
      if (Date.now() - start > WAIT_MS) throw new Error("Der Code ist abgelaufen.");
      answer = (await call(id, "GET")).data.answer;
    }
    onPhase("connecting");
    await pc.setRemoteDescription(JSON.parse(await decrypt(key, answer)));
    await opened(pc, ch, signal);
    onPhase("transferring");
    const next = reader(ch, signal);
    ch.bufferedAmountLowThreshold = CHUNK * 4;
    const drain = async () => { while (ch.bufferedAmount > CHUNK * 8) await sleep(10); };
    ch.send(`M:${payload.length}`);
    for (let i = 0; i < payload.length; i += CHUNK) {
      await drain();
      ch.send(`D:${payload.slice(i, i + CHUNK)}`);
    }
    ch.send("E");
    if ((await next()) !== "A") throw new Error("Das andere Gerät hat die Daten nicht bestätigt.");
    onPhase("done");
  } finally {
    pc.close();
    void call(id, "DELETE").catch(() => undefined);
  }
}

/** Target device: connects with the code and returns the received backup JSON. */
export async function receiveData(code: string, onPhase: (p: Phase) => void, signal: AbortSignal): Promise<string> {
  const { id, key } = await derive(code);
  const offer = await call(id, "GET");
  if (offer.status !== 200 || !offer.data.offer) throw new Error("Code unbekannt oder abgelaufen.");
  let description: RTCSessionDescriptionInit;
  try {
    description = JSON.parse(await decrypt(key, offer.data.offer));
  } catch {
    throw new Error("Code unbekannt oder abgelaufen.");
  }
  onPhase("connecting");
  const pc = new RTCPeerConnection({ iceServers: ICE });
  try {
    const channel = new Promise<RTCDataChannel>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Keine Verbindung möglich. Prüfen Sie, ob beide Geräte im selben WLAN sind, oder nutzen Sie die Sicherungsdatei.")), CONNECT_MS);
      pc.ondatachannel = (e) => { clearTimeout(timer); resolve(e.channel); };
    });
    await pc.setRemoteDescription(description);
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    const sent = await call(id, "POST", { answer: await encrypt(key, JSON.stringify(pc.localDescription)) });
    if (sent.status === 409) throw new Error("Dieser Code wurde bereits verwendet.");
    if (sent.status !== 200) throw new Error("Server nicht erreichbar. Bitte erneut versuchen.");
    const ch = await channel;
    await opened(pc, ch, signal);
    onPhase("transferring");
    const next = reader(ch, signal);
    const parts: string[] = [];
    let expected = -1;
    for (;;) {
      const message = await next();
      if (message.startsWith("M:")) expected = Number(message.slice(2));
      else if (message.startsWith("D:")) parts.push(message.slice(2));
      else if (message === "E") break;
    }
    const data = parts.join("");
    if (data.length !== expected) throw new Error("Die Übertragung war unvollständig.");
    ch.send("A");
    while (ch.bufferedAmount > 0) await sleep(10);
    await sleep(300);
    onPhase("done");
    return data;
  } finally {
    pc.close();
  }
}
