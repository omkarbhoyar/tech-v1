"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  History,
  Images,
  LayoutGrid,
  Plus,
} from "lucide-react";
import { triggerBlobDownload, useWorkspace } from "@/context/workspace-context";
import { formatDateTime, formatFileSize } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function DashboardView() {
  const {
    totalCount,
    selectedCount,
    latestPreview,
    history,
    isHydrated,
  } = useWorkspace();

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of uploaded medicine photographs and generated single-page PDF
            collages.
          </p>
        </div>

        <Button asChild size="lg">
          <Link href="/create-collage">
            <Plus className="h-4 w-4" />
            Create New Collage
          </Link>
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Uploaded Medicines
            </CardTitle>
            <Images className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-slate-900">
              {isHydrated ? totalCount : "—"}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Photographs stored in current workspace
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Selected Medicines
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-slate-900">
              {isHydrated ? selectedCount : "—"}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Included in the next single-page PDF
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Last Generated Collage
            </CardTitle>
            <FileText className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold text-slate-900">
              {latestPreview
                ? `${latestPreview.medicineCount} Medicines`
                : "None yet"}
            </div>
            <p className="mt-1 truncate text-xs text-slate-500">
              {latestPreview
                ? `${latestPreview.gridColumns} × ${latestPreview.gridRows} · A4 ${latestPreview.orientation}`
                : "Generate your first collage PDF"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Generation History
            </CardTitle>
            <History className="h-4 w-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-slate-900">
              {isHydrated ? history.length : "—"}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Single-page PDFs saved locally
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Last Generated Collage Preview Card */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <CardTitle>Last Generated Collage</CardTitle>
              <CardDescription>
                {latestPreview
                  ? `${latestPreview.filename} · Generated ${formatDateTime(latestPreview.generatedAt)}`
                  : "No collage PDF has been generated in this browser yet."}
              </CardDescription>
            </div>
            {latestPreview ? (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/preview">Open Preview</Link>
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    triggerBlobDownload(
                      latestPreview.pdfDownloadUrl,
                      latestPreview.filename
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </Button>
              </div>
            ) : null}
          </CardHeader>

          <CardContent className="pt-5">
            {latestPreview ? (
              <div className="space-y-4">
                <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-100/70 p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={latestPreview.collagePreviewUrl}
                    alt="Last generated medicine collage"
                    className="max-h-80 w-auto rounded border border-slate-200 bg-white object-contain shadow-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <Badge variant="success">1 Page PDF</Badge>
                  <Badge variant="secondary">
                    {latestPreview.medicineCount} medicines
                  </Badge>
                  <Badge variant="secondary">
                    Grid {latestPreview.gridColumns} × {latestPreview.gridRows}
                  </Badge>
                  <Badge variant="secondary">
                    {formatFileSize(latestPreview.pdfFileSizeBytes)}
                  </Badge>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-14 text-center">
                <LayoutGrid className="h-8 w-8 text-slate-400" />
                <p className="mt-3 text-sm font-medium text-slate-800">
                  Ready to build your first medicine collage
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Upload up to {100} medicine photographs, enter their names and product
                  codes, and export a single-page A4 PDF.
                </p>
                <Button asChild className="mt-4" size="sm">
                  <Link href="/create-collage">
                    Start Creating
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions & Workflow Summary */}
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>
              Common workflows for creating and managing collages
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-5">
            <Link
              href="/create-collage"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Upload &amp; Arrange Medicines
                </p>
                <p className="text-xs text-slate-500">
                  Add photos, edit codes, configure grid
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/preview"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Inspect Latest PDF Preview
                </p>
                <p className="text-xs text-slate-500">
                  Verify layout and download PDF
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/history"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">
                  View Generation History
                </p>
                <p className="text-xs text-slate-500">
                  {history.length} saved session export{history.length === 1 ? "" : "s"}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/settings"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Configure Upload &amp; Defaults
                </p>
                <p className="text-xs text-slate-500">
                  Adjust upload limits and default layout
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
