// @vitest-environment node
import { describe, expect, it } from "vitest";
import { decrypt, derive, encrypt, newCode, normalizeCode } from "@/lib/sync/crypto";

describe("sync crypto", () => {
  it("normalizes codes", () => {
    const c = newCode();
    expect(c).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    expect(normalizeCode(c.toLowerCase().replace("-", " "))).toBe(normalizeCode(c));
  });

  it("round-trips and rejects wrong key", async () => {
    const a = await derive("AAAAA-BBBBB");
    const b = await derive("AAAAA-BBBBC");
    expect(a.id).toMatch(/^[0-9a-f]{32}$/);
    expect(a.id).not.toBe(b.id);
    const ct = await encrypt(a.key, "hallo");
    expect(await decrypt(a.key, ct)).toBe("hallo");
    await expect(decrypt(b.key, ct)).rejects.toBeTruthy();
  });
});
