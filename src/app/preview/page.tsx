"use client";

import React from "react";
import { PdfPreviewPanel } from "@/components/pdf/pdf-preview-panel";

export default function PreviewPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          PDF Preview
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Inspect the generated single-page A4 medicine collage before downloading your
          PDF.
        </p>
      </div>

      <PdfPreviewPanel />
    </div>
  );
}
