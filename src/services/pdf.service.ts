import { PDFDocument } from "pdf-lib";
import { A4_PDF_POINTS } from "@/lib/layout-calculator";
import { generatePdfFilename } from "@/lib/utils";
import type { PageOrientation } from "@/types/collage";

export class PdfGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdfGenerationError";
  }
}

export interface GeneratedPdfBufferResult {
  pdfBuffer: Uint8Array;
  filename: string;
  pageCount: 1;
  widthPt: number;
  heightPt: number;
}

/**
 * Embeds the single high-resolution collage image onto exactly ONE A4 PDF page
 * using pdf-lib, preserving proportions and page orientation.
 */
export async function generateSinglePagePdf(
  collageImageBuffer: Buffer,
  mimeType: "image/png" | "image/jpeg",
  orientation: PageOrientation,
  medicineCount: number
): Promise<GeneratedPdfBufferResult> {
  if (!collageImageBuffer || collageImageBuffer.length === 0) {
    throw new PdfGenerationError("Collage image buffer is empty; cannot generate PDF.");
  }

  try {
    const pdfDoc = await PDFDocument.create();
    const { width, height } = A4_PDF_POINTS[orientation];

    // Strict invariant: exactly ONE page
    const page = pdfDoc.addPage([width, height]);

    const embeddedImage =
      mimeType === "image/png"
        ? await pdfDoc.embedPng(collageImageBuffer)
        : await pdfDoc.embedJpg(collageImageBuffer);

    // Maintain exact proportions while fitting within the page bounds
    const imgAspect = embeddedImage.width / embeddedImage.height;
    const pageAspect = width / height;

    let drawWidth = width;
    let drawHeight = height;
    if (Math.abs(imgAspect - pageAspect) > 0.005) {
      if (imgAspect > pageAspect) {
        drawWidth = width;
        drawHeight = width / imgAspect;
      } else {
        drawHeight = height;
        drawWidth = height * imgAspect;
      }
    }

    const x = (width - drawWidth) / 2;
    const y = (height - drawHeight) / 2;

    page.drawImage(embeddedImage, {
      x,
      y,
      width: drawWidth,
      height: drawHeight,
    });

    pdfDoc.setTitle(`Medicine Collage (${medicineCount} medicines)`);
    pdfDoc.setCreator("Medicine Collage Generator");
    pdfDoc.setProducer("Medicine Collage Generator (pdf-lib)");
    pdfDoc.setCreationDate(new Date());

    if (pdfDoc.getPageCount() !== 1) {
      throw new PdfGenerationError(
        `PDF page count invariant violated (expected 1, got ${pdfDoc.getPageCount()}).`
      );
    }

    const pdfBytes = await pdfDoc.save();

    return {
      pdfBuffer: pdfBytes,
      filename: generatePdfFilename(new Date()),
      pageCount: 1,
      widthPt: width,
      heightPt: height,
    };
  } catch (error) {
    if (error instanceof PdfGenerationError) {
      throw error;
    }
    throw new PdfGenerationError("Failed to generate single-page PDF document.");
  }
}
