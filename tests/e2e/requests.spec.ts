import { expect, test } from "@playwright/test";

test("Anfrage im Footer validieren und senden", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route("**/api/requests", async (route) => {
    expect(route.request().postData()).toContain("Meine Vorlage für das ZfsL");
    await route.fulfill({ json: { success: true, downloadUrl: "https://example.test/download?token=private" } });
  });
  await page.goto("/hilfe");
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });
  await page.locator("footer").getByRole("button", { name: "Anfrage senden" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("Nachricht").fill("Meine Vorlage für das ZfsL");
  await expect(dialog.getByText("26 / 500 Zeichen", { exact: false })).toBeVisible();
  await dialog.getByLabel("Datei anhängen (optional)").setInputFiles({
    name: "vorlage.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4"),
  });
  await dialog.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(dialog.getByText("Ihre Anfrage wurde gespeichert.", { exact: false })).toBeVisible();
  const link = dialog.getByRole("link", { name: /GitHub-Issue vorbereiten/ });
  await expect(link).toHaveAttribute("href", /github\.com\/reisefloh\/reiseflow-app\/issues\/new/);
  expect(new URL((await link.getAttribute("href"))!).searchParams.get("body")).toContain("token=private");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Anfrage über die Hilfe zeigt Serverfehler an", async ({ page }) => {
  await page.route("**/api/requests", (route) => route.fulfill({ status: 500, json: { error: "Speichern fehlgeschlagen" } }));
  await page.goto("/hilfe");
  await page.getByRole("region", { name: "Anfrage senden" }).getByRole("button", { name: "Anfrage senden" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nachricht").fill("Eine ausreichend lange Frage");
  await dialog.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Speichern fehlgeschlagen");
});
