import sharp from "sharp";
import type { ImageFitOption } from "@/types/collage";

export interface ValidatedImageMetadata {
  width: number;
  height: number;
  format: string;
}

export class ImageProcessingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageProcessingError";
  }
}

const ALLOWED_SHARP_FORMATS = new Set(["jpeg", "jpg", "png", "webp"]);

/**
 * Validates that an uploaded buffer is a readable, non-corrupt JPG/PNG/WebP image
 * and returns its normalized dimensions after EXIF auto-orientation.
 */
export async function inspectAndValidateImage(
  buffer: Buffer,
  fileName: string
): Promise<ValidatedImageMetadata> {
  if (!buffer || buffer.length === 0) {
    throw new ImageProcessingError(`"${fileName}" is empty and cannot be processed.`);
  }

  try {
    const image = sharp(buffer, { failOn: "error" });
    const metadata = await image.metadata();

    if (!metadata.format || !ALLOWED_SHARP_FORMATS.has(metadata.format.toLowerCase())) {
      throw new ImageProcessingError(
        `"${fileName}" has an unsupported format (${metadata.format ?? "unknown"}). Please upload JPG, PNG, or WebP images.`
      );
    }

    if (!metadata.width || !metadata.height || metadata.width <= 0 || metadata.height <= 0) {
      throw new ImageProcessingError(`"${fileName}" has invalid image dimensions.`);
    }

    // Account for EXIF orientation 5-8 which swap width and height
    const swapped = metadata.orientation !== undefined && metadata.orientation >= 5 && metadata.orientation <= 8;
    return {
      width: swapped ? metadata.height : metadata.width,
      height: swapped ? metadata.width : metadata.height,
      format: metadata.format,
    };
  } catch (error) {
    if (error instanceof ImageProcessingError) {
      throw error;
    }
    throw new ImageProcessingError(
      `"${fileName}" appears to be corrupted or unreadable. Please replace it with a valid image.`
    );
  }
}

export interface FittedImageResult {
  buffer: Buffer;
  width: number;
  height: number;
}

/**
 * Resizes a medicine photograph to fit cleanly inside the target cell box
 * while strictly preserving aspect ratio and never cropping or stretching.
 */
export async function resizeMedicinePhotoForCell(
  inputBuffer: Buffer,
  fileName: string,
  targetWidth: number,
  targetHeight: number,
  imageFit: ImageFitOption
): Promise<FittedImageResult> {
  await inspectAndValidateImage(inputBuffer, fileName);

  const safeWidth = Math.max(16, Math.floor(targetWidth));
  const safeHeight = Math.max(16, Math.floor(targetHeight));

  try {
    // Both "contain" and "inside" preserve aspect ratio and never crop.
    // "contain" scales up or down to fit tightly within the box;
    // "inside" with withoutEnlargement avoids upscaling small images.
    const { data, info } = await sharp(inputBuffer, { failOn: "error" })
      .rotate() // Respect EXIF orientation
      .resize({
        width: safeWidth,
        height: safeHeight,
        fit: "inside",
        withoutEnlargement: imageFit === "inside",
      })
      .png({ compressionLevel: 5 })
      .toBuffer({ resolveWithObject: true });

    return {
      buffer: data,
      width: info.width,
      height: info.height,
    };
  } catch (error) {
    if (error instanceof ImageProcessingError) {
      throw error;
    }
    throw new ImageProcessingError(
      `Failed to process photograph "${fileName}". Please verify the file is not corrupted.`
    );
  }
}
