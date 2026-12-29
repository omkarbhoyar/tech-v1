export interface ThumbnailResult {
  thumbnailDataUrl: string;
  width: number;
  height: number;
}

const MAX_THUMB_DIM = 280;

/**
 * Creates a lightweight JPEG thumbnail in browser memory so full-resolution
 * medicine photographs do not need to be decoded into DOM <img> tags.
 */
export async function createLightweightThumbnail(
  file: Blob,
  fileName: string
): Promise<ThumbnailResult> {
  if (typeof window === "undefined") {
    throw new Error("Thumbnail generation is only available in the browser.");
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;

    if (width <= 0 || height <= 0) {
      throw new Error(`"${fileName}" has invalid image dimensions.`);
    }

    const scale = Math.min(1, MAX_THUMB_DIM / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to initialize 2D canvas context.");
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const thumbnailDataUrl = canvas.toDataURL("image/jpeg", 0.78);
    return {
      thumbnailDataUrl,
      width,
      height,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes("invalid image dimensions")) {
      throw error;
    }
    throw new Error(
      `"${fileName}" could not be read as a valid image. Please check that the file is not corrupted.`
    );
  } finally {
    bitmap?.close();
  }
}
