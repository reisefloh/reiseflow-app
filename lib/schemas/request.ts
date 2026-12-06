import { z } from "zod";

export const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
export const requestTypes = ["bug", "feature", "question", "template-request"] as const;

const fileTypes: Record<string, string[]> = {
  pdf: ["application/pdf"],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  xls: ["application/vnd.ms-excel"],
};

export function validAttachment(file: File): boolean {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const allowed = fileTypes[extension];
  return Boolean(
    file.name.includes(".") &&
      allowed &&
      (!file.type || allowed.includes(file.type)) &&
      file.size > 0 &&
      file.size <= MAX_UPLOAD_SIZE,
  );
}

export const requestSchema = z.object({
  type: z.enum(requestTypes),
  message: z.string().trim().min(10, "Bitte geben Sie mindestens 10 Zeichen ein.").max(500),
  email: z.union([z.literal(""), z.email("Bitte geben Sie eine gültige E-Mail-Adresse ein.")]),
  attachment: z
    .custom<File>((value) => typeof File !== "undefined" && value instanceof File)
    .refine(validAttachment, "Bitte wählen Sie eine PDF- oder Excel-Datei bis 5 MB.")
    .optional(),
});
