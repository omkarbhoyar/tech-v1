"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Download, FileText, History as HistoryIcon, Trash2 } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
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

export default function HistoryPage() {
  const { history, downloadHistoryPdf, deleteHistoryEntry, clearHistory, isHydrated } =
    useWorkspace();
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);

  const handleDownload = async (id: string) => {
    setDownloadMessage(null);
    const ok = await downloadHistoryPdf(id);
    if (!ok) {
      setDownloadMessage(
        "This PDF file is no longer cached in local browser storage. Regenerate it from Create Collage."
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Generation History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Local browser session history of generated single-page medicine collage PDFs.
          </p>
        </div>

        {history.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={() => void clearHistory()}
          >
            <Trash2 className="h-4 w-4" />
            Clear History
          </Button>
        ) : null}
      </div>

      {downloadMessage ? (
        <Alert variant="warning">
          <AlertTitle>File Unavailable</AlertTitle>
          <AlertDescription>{downloadMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>Recent Exports</CardTitle>
          <CardDescription>
            Each export contains all selected medicines on exactly one A4 page.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          {!isHydrated ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading generation history...
            </div>
          ) : history.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <HistoryIcon className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-800">
                No generation history yet
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Generated collage PDFs will appear here for quick re-downloading during
                your browser sessions.
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link href="/create-collage">Create Collage</Link>
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="px-5 py-3">PDF Filename</th>
                    <th className="px-4 py-3">Generated Date</th>
                    <th className="px-4 py-3">Medicines</th>
                    <th className="px-4 py-3">Layout</th>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <FileText className="h-4 w-4 shrink-0 text-blue-600" />
                          <span className="font-medium text-slate-900">
                            {entry.filename}
                          </span>
                          <Badge variant="success" className="text-[11px]">
                            1 page
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {formatDateTime(entry.generatedAt)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-800">
                        {entry.medicineCount} item{entry.medicineCount === 1 ? "" : "s"}
                      </td>
                      <td className="px-4 py-3.5 text-xs capitalize text-slate-600">
                        A4 {entry.orientation} ({entry.gridColumns} × {entry.gridRows})
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {formatFileSize(entry.pdfFileSizeBytes)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {entry.hasDownloadablePdf ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void handleDownload(entry.id)}
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </Button>
                          ) : (
                            <Badge variant="secondary">Expired</Badge>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:text-red-600"
                            title="Delete history entry"
                            onClick={() => void deleteHistoryEntry(entry.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
