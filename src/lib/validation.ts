import { z } from "zod";
import type { AppSettings, CollageSettings } from "@/types/collage";

export const ACCEPTED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const ACCEPTED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const;

export const DEFAULT_COLLAGE_SETTINGS: CollageSettings = {
  orientation: "landscape",
  gridColumns: "auto",
  imageSpacing: 10,
  cellPadding: 8,
  imageFit: "contain",
  nameFontSize: 11,
  codeFontSize: 9,
  backgroundColor: "#FFFFFF",
  showCellBorders: true,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  maxUploadCount: 100,
  maxFileSizeMb: 15,
  defaultCollageSettings: DEFAULT_COLLAGE_SETTINGS,
};

export const medicineMetadataSchema = z.object({
  id: z.string().min(1),
  medicineName: z
    .string()
    .trim()
    .min(1, "Medicine name is required.")
    .max(120, "Medicine name must be 120 characters or fewer."),
  productCode: z
    .string()
    .trim()
    .min(1, "Product code is required.")
    .max(60, "Product code must be 60 characters or fewer."),
  selected: z.boolean().default(true),
  source: z.enum(["manual", "zoho"]).default("manual"),
});

export const collageSettingsSchema = z.object({
  orientation: z.enum(["landscape", "portrait"]).default("landscape"),
  gridColumns: z
    .union([z.literal("auto"), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
    .default("auto"),
  imageSpacing: z.number().min(2).max(32).default(10),
  cellPadding: z.number().min(2).max(28).default(8),
  imageFit: z.enum(["contain", "inside"]).default("contain"),
  nameFontSize: z.number().min(6).max(24).default(11),
  codeFontSize: z.number().min(5).max(20).default(9),
  backgroundColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Background colour must be a valid 6-digit hex code.")
    .default("#FFFFFF"),
  showCellBorders: z.boolean().default(true),
});

export const appSettingsSchema = z.object({
  maxUploadCount: z.number().int().min(1).max(200).default(100),
  maxFileSizeMb: z.number().min(1).max(50).default(15),
  defaultCollageSettings: collageSettingsSchema,
});

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(
  file: Pick<File, "name" | "type" | "size">,
  maxFileSizeMb: number
): FileValidationResult {
  const lowerName = file.name.toLowerCase();
  const hasValidExtension = ACCEPTED_IMAGE_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasValidMime =
    file.type === ""
      ? hasValidExtension
      : (ACCEPTED_IMAGE_MIME_TYPES as readonly string[]).includes(
          file.type.toLowerCase()
        );

  if (!hasValidExtension && !hasValidMime) {
    return {
      valid: false,
      error: `"${file.name}" is not a supported image format. Allowed formats: JPG, JPEG, PNG, WebP.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: `"${file.name}" is empty (0 bytes) and cannot be processed.`,
    };
  }

  const maxBytes = maxFileSizeMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the ${maxFileSizeMb} MB file size limit.`,
    };
  }

  return { valid: true };
}
