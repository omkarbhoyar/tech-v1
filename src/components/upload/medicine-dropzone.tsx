"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileImage, UploadCloud } from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { ACCEPTED_IMAGE_EXTENSIONS } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function MedicineDropzone() {
  const {
    addMedicineFiles,
    uploadProgress,
    totalCount,
    appSettings,
  } = useWorkspace();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [lastAddedCount, setLastAddedCount] = useState<number | null>(null);

  const handleFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setUploadErrors([]);
    setLastAddedCount(null);

    const outcome = await addMedicineFiles(files);
    if (outcome.errors.length > 0) {
      setUploadErrors(outcome.errors);
    }
    if (outcome.addedCount > 0) {
      setLastAddedCount(outcome.addedCount);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    await handleFiles(e.dataTransfer.files);
  };

  const remainingSlots = Math.max(0, appSettings.maxUploadCount - totalCount);
  const progressPct =
    uploadProgress.total > 0
      ? Math.round((uploadProgress.processed / uploadProgress.total) * 100)
      : 0;

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={cn(
          "relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
          isDragging
            ? "border-blue-600 bg-blue-50/70"
            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_IMAGE_EXTENSIONS.join(",")}
          className="hidden"
          onChange={async (e) => {
            await handleFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
          <UploadCloud className="h-6 w-6" />
        </div>

        <h3 className="mt-3 text-sm font-semibold text-slate-900">
          Drag &amp; drop medicine photographs here
        </h3>
        <p className="mt-1 max-w-md text-xs text-slate-500">
          Supports multiple JPG, JPEG, PNG, and WebP files up to{" "}
          {appSettings.maxFileSizeMb} MB each ({remainingSlots} of{" "}
          {appSettings.maxUploadCount} slots remaining).
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploadProgress.active || remainingSlots === 0}
            onClick={() => inputRef.current?.click()}
          >
            <FileImage className="h-4 w-4 text-blue-600" />
            Browse Files
          </Button>
        </div>

        {uploadProgress.active ? (
          <div className="mt-5 w-full max-w-md space-y-2 text-left">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="truncate font-medium">
                Processing {uploadProgress.currentFileName}...
              </span>
              <span className="shrink-0 tabular-nums">
                {uploadProgress.processed}/{uploadProgress.total} ({progressPct}%)
              </span>
            </div>
            <Progress value={progressPct} />
          </div>
        ) : null}
      </div>

      {lastAddedCount !== null && uploadErrors.length === 0 ? (
        <Alert variant="success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div>
            <AlertTitle>
              Added {lastAddedCount} medicine photograph
              {lastAddedCount === 1 ? "" : "s"}
            </AlertTitle>
            <AlertDescription>
              Review or edit the medicine names and product codes below before generating
              your single-page PDF.
            </AlertDescription>
          </div>
        </Alert>
      ) : null}

      {uploadErrors.length > 0 ? (
        <Alert variant="destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div className="space-y-1">
            <AlertTitle>
              {lastAddedCount && lastAddedCount > 0
                ? `Added ${lastAddedCount} file(s) with ${uploadErrors.length} issue(s)`
                : "Some files could not be uploaded"}
            </AlertTitle>
            <AlertDescription>
              <ul className="list-disc space-y-0.5 pl-4">
                {uploadErrors.slice(0, 6).map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
                {uploadErrors.length > 6 ? (
                  <li>And {uploadErrors.length - 6} more file error(s).</li>
                ) : null}
              </ul>
            </AlertDescription>
          </div>
        </Alert>
      ) : null}
    </div>
  );
}
