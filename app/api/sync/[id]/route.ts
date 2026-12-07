const ttl = 5 * 60 * 1000;
const maxSlots = 100;
const maxBody = 20_000;
const idPattern = /^[0-9a-f]{32}$/;
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

type Slot = { offer: string; answer?: string; expires: number };
// One instance is deployed; slots are short-lived and deliberately lost on restart.
const g = globalThis as unknown as { __syncSlots?: Map<string, Slot> };
const slots = (g.__syncSlots ??= new Map<string, Slot>());

function sweep() {
  for (const [id, slot] of slots) if (slot.expires <= Date.now()) slots.delete(id);
}

const fail = (error: string, status: number) => Response.json({ error }, { status, headers });
type Context = { params: Promise<{ id: string }> };

/** Pure signaling relay for the device-to-device transfer. Stores only opaque ciphertext for a few minutes. */
export async function GET(request: Request, { params }: Context) {
  request.headers.get("accept");
  const { id } = await params;
  sweep();
  const slot = idPattern.test(id) ? slots.get(id) : undefined;
  if (!slot) return fail("Unbekannt oder abgelaufen.", 404);
  return Response.json({ offer: slot.offer, answer: slot.answer }, { headers });
}

export async function POST(request: Request, { params }: Context) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail("Ungültige Anfrage.", 403);
  const { id } = await params;
  if (!idPattern.test(id)) return fail("Ungültige Anfrage.", 400);
  const text = await request.text();
  if (text.length > maxBody) return fail("Zu groß.", 413);
  let body: { offer?: unknown; answer?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return fail("Ungültige Anfrage.", 400);
  }
  sweep();
  if (typeof body.offer === "string") {
    if (slots.has(id) || slots.size >= maxSlots) return fail("Nicht möglich.", 409);
    slots.set(id, { offer: body.offer, expires: Date.now() + ttl });
    return Response.json({ ok: true }, { headers });
  }
  const slot = slots.get(id);
  if (!slot) return fail("Unbekannt oder abgelaufen.", 404);
  if (typeof body.answer !== "string") return fail("Ungültige Anfrage.", 400);
  if (slot.answer) return fail("Code wurde bereits verwendet.", 409);
  slot.answer = body.answer;
  return Response.json({ ok: true }, { headers });
}

export async function DELETE(request: Request, { params }: Context) {
  request.headers.get("accept");
  slots.delete((await params).id);
  return Response.json({ ok: true }, { headers });
}
