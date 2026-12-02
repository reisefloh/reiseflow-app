import { db } from "./db";
import { newId } from "./repositories";
import type { Address, StartLocation, TeacherProfile } from "./types";

export const ZFSL_ADDRESS: Address = {
  label: "ZfsL Dortmund",
  street: "Otto-Hahn-Str. 37",
  postcode: "44227",
  city: "Dortmund",
};

export const emptyProfile = (): TeacherProfile => ({
  id: "profile",
  fullName: "",
  homeAddress: { street: "", postcode: "", city: "" },
  stillTeachingAtSchool: false,
  bankName: "",
  iban: "",
  bic: "",
  accountKnown: false,
  setupComplete: false,
});

export async function getProfile(): Promise<TeacherProfile> {
  return (await db.profile.get("profile")) ?? emptyProfile();
}

export async function saveProfile(patch: Partial<TeacherProfile>): Promise<TeacherProfile> {
  const next = { ...(await getProfile()), ...patch, id: "profile" as const };
  await db.profile.put(next);
  return next;
}

export const listStartLocations = () => db.startLocations.toArray();

export async function setDefaultStartLocation(id: string) {
  await saveProfile({ defaultStartLocationId: id });
}

let seeding: Promise<unknown> = Promise.resolve();

/** Creates Zuhause, own school (if set) and ZfsL when none exist yet; keeps the default valid. */
export function seedStartLocations(profile: TeacherProfile): Promise<StartLocation[]> {
  // runs one at a time: the wizard, settings page and StrictMode all call it, and parallel runs created duplicates
  const run = seeding.then(() => seed(profile));
  seeding = run.catch(() => undefined);
  return run;
}

async function seed(profile: TeacherProfile): Promise<StartLocation[]> {
  const existing = await listStartLocations();
  // heal duplicates of the built-in kinds from earlier runs
  for (const kind of ["home", "own-school", "zfsl"] as const) {
    const [keep, ...dupes] = existing.filter((s) => s.kind === kind);
    for (const d of dupes) {
      await db.visits.filter((v) => v.departureStartLocationId === d.id).modify({ departureStartLocationId: keep.id });
      if (profile.defaultStartLocationId === d.id) await saveProfile({ defaultStartLocationId: keep.id });
      await db.startLocations.delete(d.id);
      existing.splice(existing.indexOf(d), 1);
    }
  }
  const ensure = async (kind: StartLocation["kind"], name: string, address?: Address) => {
    const found = existing.find((s) => s.kind === kind);
    if (!address) return;
    if (found) {
      if (kind !== "zfsl") await db.startLocations.put({ ...found, address });
      return;
    }
    await db.startLocations.add({ id: newId(), kind, name, address });
  };
  await ensure("home", "Zuhause", profile.homeAddress);
  await ensure("own-school", "Meine Schule", profile.dienststelleAddress);
  await ensure("zfsl", "ZfsL Dortmund", ZFSL_ADDRESS);
  if (!profile.dienststelleAddress) {
    const s = existing.find((x) => x.kind === "own-school");
    if (s) await db.startLocations.delete(s.id);
  }
  const all = await listStartLocations();
  const current = (await getProfile()).defaultStartLocationId;
  if (!all.some((s) => s.id === current)) {
    await setDefaultStartLocation(all.find((s) => s.kind === "home")?.id ?? all[0].id);
  }
  return listStartLocations();
}
