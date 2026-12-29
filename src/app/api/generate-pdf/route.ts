import { NextResponse } from "next/server";
import { z } from "zod";
import {
  IngestionValidationError,
  parseCollageMultipartRequest,
} from "@/lib/multipart-ingestion";
import {
  CollageGenerationError,
  generateCollageImage,
} from "@/services/collage.service";
import { ImageProcessingError } from "@/services/image.service";
import { generateSinglePagePdf, PdfGenerationError } from "@/services/pdf.service";

export const runtime = "nodejs";

const jsonPdfRequestSchema = z.object({
  collageBase64: z.string().min(1),
  mimeType: z.enum(["image/png", "image/jpeg"]).default("image/png"),
  orientation: z.enum(["landscape", "portrait"]).default("landscape"),
  medicineCount: z.number().int().min(1),
  gridColumns: z.number().int().min(1).default(1),
  gridRows: z.number().int().min(1).default(1),
  canvasWidth: z.number().int().min(1).default(3508),
  canvasHeight: z.number().int().min(1).default(2480),
  warningMessage: z.string().nullable().default(null),
});

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("application/json")) {
      const body = await request.json();
      const parsed = jsonPdfRequestSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid PDF generation payload." },
          { status: 400 }
        );
      }

      const collageBuffer = Buffer.from(parsed.data.collageBase64, "base64");
      const pdfResult = await generateSinglePagePdf(
        collageBuffer,
        parsed.data.mimeType,
        parsed.data.orientation,
        parsed.data.medicineCount
      );

      const pdfBase64 = Buffer.from(pdfResult.pdfBuffer).toString("base64");

      return NextResponse.json({
        pdfBase64,
        collagePreviewBase64: parsed.data.collageBase64,
        collageMimeType: parsed.data.mimeType,
        filename: pdfResult.filename,
        pageCount: pdfResult.pageCount,
        medicineCount: parsed.data.medicineCount,
        orientation: parsed.data.orientation,
        gridColumns: parsed.data.gridColumns,
        gridRows: parsed.data.gridRows,
        canvasWidth: parsed.data.canvasWidth,
        canvasHeight: parsed.data.canvasHeight,
        pdfFileSizeBytes: pdfResult.pdfBuffer.byteLength,
        warningMessage: parsed.data.warningMessage,
        generatedAt: new Date().toISOString(),
      });
    }

    // Standard full pipeline: ingest multipart images -> Sharp collage -> pdf-lib single-page PDF
    const { items, settings } = await parseCollageMultipartRequest(request);
    const collageResult = await generateCollageImage(items, settings);
    const pdfResult = await generateSinglePagePdf(
      collageResult.imageBuffer,
      collageResult.mimeType,
      collageResult.layoutPlan.orientation,
      collageResult.layoutPlan.itemCount
    );

    const pdfBase64 = Buffer.from(pdfResult.pdfBuffer).toString("base64");
    const collagePreviewBase64 = collageResult.imageBuffer.toString("base64");

    return NextResponse.json({
      pdfBase64,
      collagePreviewBase64,
      collageMimeType: collageResult.mimeType,
      filename: pdfResult.filename,
      pageCount: pdfResult.pageCount,
      medicineCount: collageResult.layoutPlan.itemCount,
      orientation: collageResult.layoutPlan.orientation,
      gridColumns: collageResult.layoutPlan.columns,
      gridRows: collageResult.layoutPlan.rows,
      canvasWidth: collageResult.layoutPlan.canvasWidth,
      canvasHeight: collageResult.layoutPlan.canvasHeight,
      pdfFileSizeBytes: pdfResult.pdfBuffer.byteLength,
      warningMessage: collageResult.layoutPlan.warningMessage,
      generatedAt: collageResult.generatedAt,
    });
  } catch (error) {
    if (error instanceof IngestionValidationError || error instanceof CollageGenerationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof ImageProcessingError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    if (error instanceof PdfGenerationError) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    console.error("[generate-pdf] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to generate the PDF document. Please try again." },
      { status: 500 }
    );
  }
}
