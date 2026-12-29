import { z } from "zod";
import { collageSettingsSchema, medicineMetadataSchema } from "@/lib/validation";
import type { CollageSettings } from "@/types/collage";
import type { MedicineIngestionItem } from "@/types/medicine";

export class IngestionValidationError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "IngestionValidationError";
    this.statusCode = statusCode;
  }
}

const rawItemSchema = medicineMetadataSchema.extend({
  fileKey: z.string().min(1),
});

export interface ParsedCollageRequest {
  items: MedicineIngestionItem[];
  settings: CollageSettings;
}

/**
 * Parses multipart/form-data requests containing medicine metadata and image files
 * into normalized MedicineIngestionItem[] decoupled from the collage engine.
 */
export async function parseCollageMultipartRequest(
  request: Request
): Promise<ParsedCollageRequest> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    throw new IngestionValidationError(
      "Invalid upload payload. Please submit multipart form data with medicine images."
    );
  }

  const rawSettingsStr = formData.get("settings");
  let parsedSettingsInput: unknown = {};
  if (typeof rawSettingsStr === "string" && rawSettingsStr.trim()) {
    try {
      parsedSettingsInput = JSON.parse(rawSettingsStr);
    } catch {
      throw new IngestionValidationError("Invalid collage configuration format.");
    }
  }

  const settingsResult = collageSettingsSchema.safeParse(parsedSettingsInput);
  if (!settingsResult.success) {
    const firstIssue = settingsResult.error.issues[0];
    throw new IngestionValidationError(
      firstIssue?.message ?? "Invalid collage settings provided."
    );
  }

  const rawItemsStr = formData.get("items");
  if (typeof rawItemsStr !== "string" || !rawItemsStr.trim()) {
    throw new IngestionValidationError("No medicine entries were submitted.");
  }

  let rawItemsJson: unknown;
  try {
    rawItemsJson = JSON.parse(rawItemsStr);
  } catch {
    throw new IngestionValidationError("Medicine metadata payload is malformed.");
  }

  const itemsArrayResult = z.array(rawItemSchema).min(1, "At least one medicine is required.").safeParse(rawItemsJson);
  if (!itemsArrayResult.success) {
    const firstIssue = itemsArrayResult.error.issues[0];
    throw new IngestionValidationError(
      firstIssue?.message ?? "One or more medicine entries are missing required fields."
    );
  }

  const items: MedicineIngestionItem[] = [];
  for (const meta of itemsArrayResult.data) {
    const entry = formData.get(meta.fileKey);
    if (!(entry instanceof File)) {
      if (meta.selected) {
        throw new IngestionValidationError(
          `Photograph is missing for "${meta.medicineName}".`
        );
      }
      continue;
    }

    const arrayBuffer = await entry.arrayBuffer();
    items.push({
      id: meta.id,
      medicineName: meta.medicineName,
      productCode: meta.productCode,
      imageBuffer: Buffer.from(arrayBuffer),
      fileName: entry.name || `${meta.productCode}.jpg`,
      mimeType: entry.type || "image/jpeg",
      selected: meta.selected,
      source: meta.source,
    });
  }

  return {
    items,
    settings: settingsResult.data,
  };
}
