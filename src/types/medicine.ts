export type MedicineSource = "manual" | "zoho";

/**
 * Common Medicine data structure shared across manual uploads
 * and future external integrations (e.g. Zoho Inventory / CRM).
 */
export interface Medicine {
  id: string;
  medicineName: string;
  productCode: string;
  imageFile: File | null;
  thumbnailDataUrl?: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  width?: number;
  height?: number;
  selected: boolean;
  source: MedicineSource;
  createdAt: string;
}

/**
 * Server-side ingestion payload for collage generation.
 * Decouples image source (multipart upload, Zoho API fetch, etc.) from rendering.
 */
export interface MedicineIngestionItem {
  id: string;
  medicineName: string;
  productCode: string;
  imageBuffer: Buffer;
  fileName?: string;
  mimeType?: string;
  selected: boolean;
  source: MedicineSource;
}

export interface MedicineMetadataUpdate {
  medicineName?: string;
  productCode?: string;
  selected?: boolean;
}
