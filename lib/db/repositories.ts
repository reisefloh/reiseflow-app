import { db } from "./db";

export const newId = () => crypto.randomUUID();

export const repos = {
  profile: db.profile,
  startLocations: db.startLocations,
  cycles: db.cycles,
  schools: db.schools,
  students: db.students,
  visits: db.visits,
  routeCache: db.routeCache,
};
