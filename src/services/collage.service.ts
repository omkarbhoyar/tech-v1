import sharp, { type OverlayOptions } from "sharp";
import { calculateGridLayout } from "@/lib/layout-calculator";
import { resizeMedicinePhotoForCell, ImageProcessingError } from "@/services/image.service";
import type { CollageSettings, GridLayoutPlan } from "@/types/collage";
import type { MedicineIngestionItem } from "@/types/medicine";

export class CollageGenerationError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "CollageGenerationError";
    this.statusCode = statusCode;
  }
}

export interface GeneratedCollageBufferResult {
  imageBuffer: Buffer;
  mimeType: "image/png";
  layoutPlan: GridLayoutPlan;
  generatedAt: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateLabel(text: string, maxWidthPx: number, fontSizePx: number): string {
  const cleaned = text.trim();
  if (!cleaned) return "";
  // Proportional sans-serif average character width estimate
  const avgCharWidth = fontSizePx * 0.49;
  const maxChars = Math.max(6, Math.floor(maxWidthPx / avgCharWidth));
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return `${cleaned.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const sanitized = hex.replace("#", "");
  const r = Number.parseInt(sanitized.slice(0, 2), 16) || 255;
  const g = Number.parseInt(sanitized.slice(2, 4), 16) || 255;
  const b = Number.parseInt(sanitized.slice(4, 6), 16) || 255;
  return { r, g, b };
}

function isDarkColor(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

function buildOverlaySvg(
  layoutPlan: GridLayoutPlan,
  items: MedicineIngestionItem[],
  settings: CollageSettings
): string {
  const darkBg = isDarkColor(settings.backgroundColor);
  const nameColor = darkBg ? "#F8FAFC" : "#0F172A";
  const codeColor = darkBg ? "#CBD5E1" : "#475569";
  const borderColor = darkBg ? "#334155" : "#E2E8F0";
  const imageFrameFill = darkBg ? "rgba(255,255,255,0.04)" : "#F8FAFC";
  const cellRadius = Math.max(6, Math.round(Math.min(layoutPlan.cellWidth, layoutPlan.cellHeight) * 0.025));

  const cellElements = layoutPlan.cells
    .map((cell, index) => {
      const item = items[index];
      if (!item) return "";

      const displayName = escapeXml(
        truncateLabel(item.medicineName, cell.textBox.width, cell.textBox.nameFontSizePx)
      );
      const displayCode = escapeXml(
        truncateLabel(`Code: ${item.productCode}`, cell.textBox.width, cell.textBox.codeFontSizePx)
      );

      const textCenterX = Math.round(cell.x + cell.width / 2);

      const borderRect = settings.showCellBorders
        ? `<rect x="${cell.x}" y="${cell.y}" width="${cell.width}" height="${cell.height}" rx="${cellRadius}" ry="${cellRadius}" fill="none" stroke="${borderColor}" stroke-width="2" />`
        : "";

      const photoBackdrop = `<rect x="${cell.imageBox.x}" y="${cell.imageBox.y}" width="${cell.imageBox.width}" height="${cell.imageBox.height}" rx="${Math.max(4, Math.round(cellRadius * 0.7))}" fill="${imageFrameFill}" />`;

      const nameText = `<text x="${textCenterX}" y="${cell.textBox.nameCenterY}" text-anchor="middle" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="${cell.textBox.nameFontSizePx}" font-weight="600" fill="${nameColor}">${displayName}</text>`;

      const codeText = `<text x="${textCenterX}" y="${cell.textBox.codeCenterY}" text-anchor="middle" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="${cell.textBox.codeFontSizePx}" font-weight="500" fill="${codeColor}">${displayCode}</text>`;

      return `${photoBackdrop}${borderRect}${nameText}${codeText}`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layoutPlan.canvasWidth}" height="${layoutPlan.canvasHeight}" viewBox="0 0 ${layoutPlan.canvasWidth} ${layoutPlan.canvasHeight}">
${cellElements}
</svg>`;
}

/**
 * Generates a single high-resolution collage image buffer using Sharp.
 * Accepts normalized MedicineIngestionItem[] so it works identically for
 * manual uploads and future external integrations (e.g. Zoho).
 */
export async function generateCollageImage(
  allItems: MedicineIngestionItem[],
  settings: CollageSettings
): Promise<GeneratedCollageBufferResult> {
  const selectedItems = allItems.filter((item) => item.selected);

  if (selectedItems.length === 0) {
    throw new CollageGenerationError(
      "Please select at least one medicine to include in the collage.",
      400
    );
  }

  for (const item of selectedItems) {
    if (!item.medicineName.trim()) {
      throw new CollageGenerationError(
        `Medicine name is required for all selected items (missing on "${item.fileName ?? item.id}").`,
        400
      );
    }
    if (!item.productCode.trim()) {
      throw new CollageGenerationError(
        `Product code is required for "${item.medicineName}".`,
        400
      );
    }
  }

  const layoutPlan = calculateGridLayout(selectedItems.length, settings);
  if (!layoutPlan.canFit) {
    throw new CollageGenerationError(
      layoutPlan.limitationMessage ??
        "The selected medicines cannot fit legibly onto a single A4 page.",
      400
    );
  }

  // Process images in small batches to keep peak memory bounded on large uploads (30-100 images)
  const BATCH_SIZE = 6;
  const photoComposites: OverlayOptions[] = [];

  for (let start = 0; start < selectedItems.length; start += BATCH_SIZE) {
    const slice = selectedItems.slice(start, start + BATCH_SIZE);
    const batchResults = await Promise.all(
      slice.map(async (item, offset) => {
        const index = start + offset;
        const cell = layoutPlan.cells[index];
        const fitted = await resizeMedicinePhotoForCell(
          item.imageBuffer,
          item.fileName ?? item.medicineName,
          cell.imageBox.width,
          cell.imageBox.height,
          settings.imageFit
        );

        const left = Math.round(cell.imageBox.x + (cell.imageBox.width - fitted.width) / 2);
        const top = Math.round(cell.imageBox.y + (cell.imageBox.height - fitted.height) / 2);

        return {
          input: fitted.buffer,
          left,
          top,
        };
      })
    );

    photoComposites.push(...batchResults);
  }

  try {
    const bg = hexToRgb(settings.backgroundColor);
    const overlaySvg = buildOverlaySvg(layoutPlan, selectedItems, settings);
    const overlayBuffer = Buffer.from(overlaySvg, "utf-8");

    const baseCanvas = sharp({
      create: {
        width: layoutPlan.canvasWidth,
        height: layoutPlan.canvasHeight,
        channels: 4,
        background: { r: bg.r, g: bg.g, b: bg.b, alpha: 1 },
      },
    });

    // Draw backdrop + borders + text SVG first, then place medicine photos inside each imageBox
    const imageBuffer = await baseCanvas
      .composite([{ input: overlayBuffer, left: 0, top: 0 }, ...photoComposites])
      .png({ compressionLevel: 6 })
      .toBuffer();

    return {
      imageBuffer,
      mimeType: "image/png",
      layoutPlan,
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof CollageGenerationError || error instanceof ImageProcessingError) {
      throw error;
    }
    throw new CollageGenerationError(
      "An unexpected error occurred while compositing the medicine collage.",
      500
    );
  }
}
