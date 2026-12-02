import Dexie, { type EntityTable } from "dexie";
import type {
  CourseCycle,
  RouteCacheEntry,
  School,
  StartLocation,
  Student,
  TeacherProfile,
  Visit,
} from "./types";

export class SheetDB extends Dexie {
  profile!: EntityTable<TeacherProfile, "id">;
  startLocations!: EntityTable<StartLocation, "id">;
  cycles!: EntityTable<CourseCycle, "id">;
  schools!: EntityTable<School, "id">;
  students!: EntityTable<Student, "id">;
  visits!: EntityTable<Visit, "id">;
  routeCache!: EntityTable<RouteCacheEntry, "key">;

  constructor(name = "sheet-filler") {
    super(name);
    this.version(1).stores({
      profile: "id",
      startLocations: "id",
      cycles: "id, active",
      schools: "id, cycleId",
      students: "id, cycleId, schoolId",
      visits: "id, cycleId, studentId, date",
      routeCache: "key",
    });
  }
}

export const db = new SheetDB();
