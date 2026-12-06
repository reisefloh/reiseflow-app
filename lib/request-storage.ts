import path from "node:path";

export function uploadDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "/opt/reisefloh/uploads/templates");
}

export function uploadLimit() {
  const value = Number(process.env.UPLOAD_MAX_SIZE);
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, 5 * 1024 * 1024) : 5 * 1024 * 1024;
}

export function retentionDays() {
  const value = Number(process.env.UPLOAD_RETENTION_DAYS);
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, 30) : 30;
}
