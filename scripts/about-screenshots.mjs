// Erzeugt die Screenshots für /ueber aus erfundenen Beispieldaten.
// Aufruf: npm run dev (in einem zweiten Terminal), dann `node scripts/about-screenshots.mjs`.
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = new URL("../public/about/", import.meta.url).pathname;

const addr = (street, postcode, city) => ({ street, postcode, city });
const home = addr("Musterstraße 12", "44137", "Dortmund");
const schools = [
  { id: "s1", name: "Gesamtschule Beispielstadt", address: addr("Schulstraße 5", "44263", "Dortmund") },
  { id: "s2", name: "Goethe-Gymnasium", address: addr("Parkallee 20", "44795", "Bochum") },
  { id: "s3", name: "Realschule am Ring", address: addr("Ringstraße 8", "58095", "Hagen") },
];
const students = [
  { id: "a", name: "Anna Beispiel", schoolId: "s1" },
  { id: "b", name: "Ben Muster", schoolId: "s2" },
  { id: "c", name: "Clara Probe", schoolId: "s3" },
];
// Termine relativ zu heute, damit „Als Nächstes“ (nächste 7 Tage) immer gefüllt ist; nur Werktage.
const dayOffset = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + (offset < 0 ? -1 : 1));
  return d.toLocaleDateString("sv-SE");
};
// [Person, Tag, Start, Ende, einfache Strecke in km, geplant]
const trips = [
  ["a", -50, "08:15", "09:45", 18, false],
  ["b", -38, "09:00", "10:30", 34, false],
  ["c", -25, "10:00", "11:30", 46, false],
  ["a", -12, "08:15", "09:45", 18, false],
  ["b", -5, "09:00", "10:30", 34, false],
  ["a", 1, "08:15", "09:45", 18, true],
  ["c", 2, "10:30", "12:00", 46, true],
  ["b", 4, "09:00", "10:30", 34, true],
].map(([studentId, offset, startTime, endTime, km, planned]) => [studentId, dayOffset(offset), startTime, endTime, km, planned]);

const addressKey = (a) => [a.street, a.postcode, a.city].map((x) => x.toLowerCase().replace(/\s+/g, " ").trim()).join("|");
// Strecken-Cache, damit die Prognose („Noch zu erwarten“) ohne Routing-Dienst rechnen kann.
const oneWayKm = { s1: 18, s2: 34, s3: 46 };
const routes = schools.map((s) => ({ key: `${addressKey(home)}>${addressKey(s.address)}`, oneWayKm: oneWayKm[s.id], oneWayMin: Math.round(oneWayKm[s.id] * 1.4), fetchedAt: new Date().toISOString() }));
const cycleStart = dayOffset(-60);
const cycleEnd = dayOffset(120);

async function seed(page) {
  await page.goto(`${BASE}/zyklus`);
  await page.getByRole("heading", { name: /Reisefloh rechnet ab/ }).waitFor();
  await page.evaluate(async ({ home, schools, students, trips, routes, cycleStart, cycleEnd }) => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("sheet-filler");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const names = ["profile", "startLocations", "cycles", "schools", "students", "visits", "routeCache"];
    const tx = database.transaction(names, "readwrite");
    tx.objectStore("profile").put({
      id: "profile", fullName: "Maria Beispiel", homeAddress: home, stillTeachingAtSchool: false,
      bankName: "Musterbank", iban: "DE02120300000000202051", bic: "BYLADEM1001", accountKnown: false,
      defaultStartLocationId: "home", setupComplete: true,
    });
    tx.objectStore("startLocations").put({ id: "home", kind: "home", name: "Zuhause", address: home });
    tx.objectStore("cycles").put({ id: "cycle", name: "Durchgang 2026", startDate: cycleStart, endDate: cycleEnd, active: true, visitsPerStudent: 4 });
    for (const r of routes) tx.objectStore("routeCache").put(r);
    for (const s of schools) tx.objectStore("schools").put({ ...s, cycleId: "cycle" });
    for (const s of students) tx.objectStore("students").put({ ...s, cycleId: "cycle" });
    trips.forEach(([studentId, date, startTime, endTime, oneWay, planned], i) => {
      const school = schools.find((s) => s.id === students.find((x) => x.id === studentId).schoolId);
      tx.objectStore("visits").put({
        id: `v${i}`, cycleId: "cycle", studentId, date, purpose: "Unterrichtsbesuch",
        departure: home, destination: school.address, startTime, endTime, vehicle: "car",
        distanceKm: oneWay * 2, distanceSource: "computed", passengers: 0,
        ...(planned ? { planned: true, gross: { netStart: startTime, netEnd: endTime, driveMin: Math.round(oneWay * 1.4), prepMin: 0, postMin: 0 } } : {}),
      });
    });
    await new Promise((resolve, reject) => {
      tx.oncomplete = () => { database.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    });
  }, { home, schools, students, trips, routes, cycleStart, cycleEnd });
}

// clipHeight: Höhe des Ausschnitts der (sehr langen) Abrechnung in CSS-Pixeln.
const variants = [
  { suffix: "", viewport: { width: 1200, height: 800 }, scale: 1, clipHeight: 1100 },
  { suffix: "-mobil", viewport: { width: 390, height: 844 }, scale: 2, clipHeight: 1500 },
];

const browser = await chromium.launch();
for (const { suffix, viewport, scale, clipHeight } of variants) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, isMobile: suffix !== "", locale: "de-DE", timezoneId: "Europe/Berlin" });
  const page = await context.newPage();
  await seed(page);
  for (const [path, name, clip] of [["/zyklus", "durchgang", undefined], ["/abrechnung", "abrechnung", { x: 0, y: 0, width: viewport.width, height: clipHeight }]]) {
    await page.goto(`${BASE}${path}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; } @media (max-width: 767px) { nav[aria-label=\"Hauptmenü\"] { display: none !important; } }" });
    await page.screenshot({ path: `${OUT}${name}${suffix}.png`, fullPage: true, clip });
  }
  await context.close();
}
await browser.close();
