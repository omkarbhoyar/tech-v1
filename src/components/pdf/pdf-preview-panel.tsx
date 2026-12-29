"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  FileCheck2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { triggerBlobDownload, useWorkspace } from "@/context/workspace-context";
import { formatDateTime, formatFileSize } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function PdfPreviewPanel() {
  const {
    latestPreview,
    selectedCount,
    generatePdf,
    isGenerating,
    generationError,
  } = useWorkspace();

  if (!latestPreview) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <FileCheck2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            No generated collage PDF yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Upload medicine photographs and click Generate PDF on the Create Collage
            page to inspect and download your single-page PDF.
          </p>
          <Button asChild className="mt-5">
            <Link href="/create-collage">Go to Create Collage</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Action & Summary Bar */}
      <Card>
        <CardHeader className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{latestPreview.filename}</CardTitle>
              <Badge variant="success">
                {latestPreview.pageCount} Page (Single-Page PDF)
              </Badge>
            </div>
            <CardDescription className="mt-1">
              Generated {formatDateTime(latestPreview.generatedAt)} · Exact collage
              embedded in the PDF
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/create-collage">
                <ArrowLeft className="h-4 w-4" />
                Return to Editing
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isGenerating || selectedCount === 0}
              onClick={() => void generatePdf()}
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Regenerate Collage
            </Button>
            <Button
              type="button"
              onClick={() =>
                triggerBlobDownload(
                  latestPreview.pdfDownloadUrl,
                  latestPreview.filename
                )
              }
            >
              <Download className="h-4 w-4" />
              Download PDF
            </Button>
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-2 gap-4 pt-5 sm:grid-cols-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Medicines
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {latestPreview.medicineCount}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Orientation
            </p>
            <p className="mt-1 text-lg font-semibold capitalize text-slate-900">
              A4 {latestPreview.orientation}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Grid Layout
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {latestPreview.gridColumns} × {latestPreview.gridRows}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              PDF Pages
            </p>
            <p className="mt-1 text-lg font-semibold text-emerald-700">
              {latestPreview.pageCount}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              PDF File Size
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {formatFileSize(latestPreview.pdfFileSizeBytes)}
            </p>
          </div>
        </CardContent>
      </Card>

      {latestPreview.warningMessage ? (
        <Alert variant="warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <AlertTitle>Layout Density Notice</AlertTitle>
            <AlertDescription>{latestPreview.warningMessage}</AlertDescription>
          </div>
        </Alert>
      ) : null}

      {generationError ? (
        <Alert variant="destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <AlertTitle>Regeneration Failed</AlertTitle>
            <AlertDescription>{generationError}</AlertDescription>
          </div>
        </Alert>
      ) : null}

      {/* Visual Sheet Preview matching the exact embedded collage image */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-slate-700">
            Single-Page A4 Collage Preview ({latestPreview.canvasWidth} ×{" "}
            {latestPreview.canvasHeight} px)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-100/80 p-4 sm:p-8">
            <div className="overflow-hidden rounded-md border border-slate-300 bg-white shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={latestPreview.collagePreviewUrl}
                alt={`Generated medicine collage (${latestPreview.medicineCount} medicines)`}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
