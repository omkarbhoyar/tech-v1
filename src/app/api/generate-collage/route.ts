import { NextResponse } from "next/server";
import {
  IngestionValidationError,
  parseCollageMultipartRequest,
} from "@/lib/multipart-ingestion";
import {
  CollageGenerationError,
  generateCollageImage,
} from "@/services/collage.service";
import { ImageProcessingError } from "@/services/image.service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { items, settings } = await parseCollageMultipartRequest(request);
    const result = await generateCollageImage(items, settings);

    const { cells: _cells, ...layoutSummary } = result.layoutPlan;
    void _cells;

    return NextResponse.json({
      collageBase64: result.imageBuffer.toString("base64"),
      mimeType: result.mimeType,
      width: result.layoutPlan.canvasWidth,
      height: result.layoutPlan.canvasHeight,
      layoutPlan: layoutSummary,
      medicineCount: result.layoutPlan.itemCount,
      orientation: result.layoutPlan.orientation,
      generatedAt: result.generatedAt,
    });
  } catch (error) {
    if (error instanceof IngestionValidationError || error instanceof CollageGenerationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof ImageProcessingError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }

    console.error("[generate-collage] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to generate collage image. Please verify your uploaded photographs and try again." },
      { status: 500 }
    );
  }
}
