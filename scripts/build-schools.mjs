// Builds public/data/schulen-nrw.json from the official NRW open data (DL-DE-BY 2.0, MSB NRW).
import { writeFile, mkdir } from "node:fs/promises";
import proj4 from "proj4";

const URL = "https://www.schulministerium.nrw.de/BiPo/OpenData/Schuldaten/schuldaten.csv";
proj4.defs("EPSG:25832", "+proj=utm +zone=32 +ellps=GRS80 +units=m +no_defs");

const res = await fetch(URL);
if (!res.ok) throw new Error(`Download fehlgeschlagen: ${res.status}`);
const text = await res.text();

const lines = text.split(/\r?\n/).filter(Boolean).slice(1); // first line is "sep=;"
const split = (l) => l.replace(/^"|"$/g, "").split('";"');
const head = lines[0].split(";").filter(Boolean);
const ix = Object.fromEntries(head.map((h, i) => [h, i]));

const out = [];
for (const l of lines.slice(1)) {
  const c = split(l);
  const name = [c[ix.Schulbezeichnung_1], c[ix.Schulbezeichnung_2], c[ix.Schulbezeichnung_3]].filter(Boolean).join(" ").trim();
  if (!name || !c[ix.Strasse]) continue;
  let lat = null;
  let lon = null;
  const e = Number(c[ix.UTMRechtswert]);
  const n = Number(c[ix.UTMHochwert]);
  if (c[ix.EPSG] === "EPSG:25832" && e && n) {
    const [x, y] = proj4("EPSG:25832", "WGS84", [e, n]);
    lon = +x.toFixed(5);
    lat = +y.toFixed(5);
  }
  out.push([c[ix.Schulnummer], name, c[ix.Strasse], c[ix.PLZ], c[ix.Ort], lat, lon]);
}

await mkdir("public/data", { recursive: true });
await writeFile("public/data/schulen-nrw.json", JSON.stringify(out));
console.log(`${out.length} Schulen geschrieben`);
