import { expect, test } from "@playwright/test";

test("shows all ZfsL locations by district and only allows Dortmund", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/einrichtung");
  await page.getByRole("button", { name: "Los geht’s" }).click();

  const selector = page.getByRole("combobox", { name: "Ihr ZfsL" });
  await expect(selector.locator('[data-slot="select-value"]')).toHaveText("Dortmund");
  await selector.click();

  const districts = {
    Arnsberg: ["Arnsberg", "Bochum", "Dortmund", "Hagen", "Hamm", "Lüdenscheid", "Siegen"],
    Detmold: ["Bielefeld", "Detmold", "Minden", "Paderborn"],
    Düsseldorf: ["Düsseldorf", "Duisburg", "Essen", "Kleve", "Krefeld", "Mönchengladbach", "Neuss", "Oberhausen", "Solingen"],
    Köln: ["Aachen", "Bonn", "Düren", "Engelskirchen", "Jülich", "Köln", "Leverkusen", "Siegburg"],
    Münster: ["Bocholt", "Gelsenkirchen", "Münster", "Recklinghausen", "Rheine"],
  };
  await expect(page.getByRole("option")).toHaveCount(33);
  for (const [district, locations] of Object.entries(districts)) {
    const group = page.getByRole("group", { name: `Regierungsbezirk ${district}` });
    await expect(group.getByRole("option")).toHaveCount(locations.length);
    for (const location of locations) {
      const option = group.getByRole("option", { name: location === "Dortmund" ? location : `${location} Wird demnächst unterstützt`, exact: true });
      if (location === "Dortmund") await expect(option).toBeEnabled();
      else await expect(option).toBeDisabled();
    }
  }
  const longOption = page.getByRole("option", { name: "Mönchengladbach Wird demnächst unterstützt" });
  expect(await longOption.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(selector.locator('[data-slot="select-value"]')).toHaveText("Dortmund");
});
