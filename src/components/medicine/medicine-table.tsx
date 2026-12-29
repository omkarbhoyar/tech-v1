"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckSquare,
  ImagePlus,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import { ACCEPTED_IMAGE_EXTENSIONS } from "@/lib/validation";
import { cn, formatFileSize } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function MedicineTable() {
  const {
    medicines,
    selectedCount,
    totalCount,
    updateMedicine,
    replaceMedicinePhoto,
    removeMedicine,
    clearAllMedicines,
    selectAllMedicines,
    deselectAllMedicines,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = useState("");
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter(
      (m) =>
        m.medicineName.toLowerCase().includes(q) ||
        m.productCode.toLowerCase().includes(q) ||
        m.fileName.toLowerCase().includes(q)
    );
  }, [medicines, searchQuery]);

  const missingMetadataCount = useMemo(
    () =>
      medicines.filter(
        (m) => m.selected && (!m.medicineName.trim() || !m.productCode.trim())
      ).length,
    [medicines]
  );

  const triggerReplacePhoto = (medicineId: string) => {
    replaceTargetIdRef.current = medicineId;
    setReplaceError(null);
    replaceInputRef.current?.click();
  };

  return (
    <div className="space-y-4">
      <input
        ref={replaceInputRef}
        type="file"
        accept={ACCEPTED_IMAGE_EXTENSIONS.join(",")}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          const targetId = replaceTargetIdRef.current;
          e.target.value = "";
          if (!file || !targetId) return;
          const res = await replaceMedicinePhoto(targetId, file);
          if (!res.ok) {
            setReplaceError(res.error ?? "Failed to replace photograph.");
          }
        }}
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            Uploaded: {totalCount}
          </Badge>
          <Badge variant={selectedCount > 0 ? "default" : "secondary"} className="text-xs">
            Selected: {selectedCount}
          </Badge>
          {missingMetadataCount > 0 ? (
            <Badge variant="destructive" className="gap-1 text-xs">
              <AlertCircle className="h-3 w-3" />
              {missingMetadataCount} missing required fields
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter name or code..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={totalCount === 0 || selectedCount === totalCount}
            onClick={selectAllMedicines}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            Select All
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={selectedCount === 0}
            onClick={deselectAllMedicines}
          >
            <Square className="h-3.5 w-3.5" />
            Deselect All
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={totalCount === 0}
            onClick={() => setConfirmClearOpen(true)}
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All
          </Button>
        </div>
      </div>

      {replaceError ? (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          <span>{replaceError}</span>
          <button
            type="button"
            onClick={() => setReplaceError(null)}
            className="font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Empty State */}
      {medicines.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-800">
            No medicine photographs uploaded yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Upload one or more medicine photographs above to enter names, product codes,
            and build your collage.
          </p>
        </div>
      ) : filteredMedicines.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            No medicines match &ldquo;{searchQuery}&rdquo;
          </p>
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => setSearchQuery("")}
          >
            Clear search filter
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="w-10 px-4 py-3 text-center">Use</th>
                  <th className="w-20 px-3 py-3">Photo</th>
                  <th className="min-w-[200px] px-3 py-3">
                    Medicine Name <span className="text-red-500">*</span>
                  </th>
                  <th className="min-w-[145px] px-3 py-3">
                    Product Code <span className="text-red-500">*</span>
                  </th>
                  <th className="hidden px-3 py-3 md:table-cell">File Info</th>
                  <th className="w-36 px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMedicines.map((med) => {
                  const nameMissing = med.selected && !med.medicineName.trim();
                  const codeMissing = med.selected && !med.productCode.trim();

                  return (
                    <tr
                      key={med.id}
                      className={cn(
                        "transition-colors hover:bg-slate-50/70",
                        !med.selected && "bg-slate-50/40 opacity-70"
                      )}
                    >
                      <td className="px-4 py-3 text-center">
                        <Checkbox
                          checked={med.selected}
                          onCheckedChange={(checked) =>
                            updateMedicine(med.id, { selected: Boolean(checked) })
                          }
                          aria-label={`Select ${med.medicineName || med.fileName}`}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                          {med.thumbnailDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={med.thumbnailDataUrl}
                              alt={med.medicineName || med.fileName}
                              className="h-full w-full object-contain"
                              loading="lazy"
                            />
                          ) : (
                            <span className="text-[10px] text-slate-400">No img</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          value={med.medicineName}
                          onChange={(e) =>
                            updateMedicine(med.id, { medicineName: e.target.value })
                          }
                          placeholder="e.g. Paracetamol 500mg"
                          className={cn(
                            "h-8 text-xs",
                            nameMissing && "border-red-400 focus-visible:border-red-500"
                          )}
                        />
                        {nameMissing ? (
                          <p className="mt-1 text-[11px] text-red-600">
                            Medicine name is required
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          value={med.productCode}
                          onChange={(e) =>
                            updateMedicine(med.id, { productCode: e.target.value })
                          }
                          placeholder="e.g. MED001"
                          className={cn(
                            "h-8 font-mono text-xs",
                            codeMissing && "border-red-400 focus-visible:border-red-500"
                          )}
                        />
                        {codeMissing ? (
                          <p className="mt-1 text-[11px] text-red-600">
                            Product code is required
                          </p>
                        ) : null}
                      </td>
                      <td className="hidden px-3 py-2.5 md:table-cell">
                        <p className="max-w-[170px] truncate text-xs font-medium text-slate-700">
                          {med.fileName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {med.width && med.height ? `${med.width}×${med.height} · ` : ""}
                          {formatFileSize(med.fileSize)}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:text-blue-600"
                            title="Replace photograph"
                            onClick={() => triggerReplacePhoto(med.id)}
                          >
                            <ImagePlus className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:text-red-600"
                            title="Remove medicine"
                            onClick={() => removeMedicine(med.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirm Clear All */}
      <Dialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear all uploaded medicines?</DialogTitle>
            <DialogDescription>
              This removes all {totalCount} uploaded medicine entries and their photographs
              from your workspace. Generated PDFs in History are preserved.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmClearOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                await clearAllMedicines();
                setConfirmClearOpen(false);
              }}
            >
              Clear All ({totalCount})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
