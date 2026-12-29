"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  FileText,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { useWorkspace } from "@/context/workspace-context";
import type { GridColumnsOption, ImageFitOption } from "@/types/collage";
import { cn } from "@/lib/utils";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";

const BACKGROUND_PRESETS = [
  { label: "Pure White", value: "#FFFFFF" },
  { label: "Cool Slate", value: "#F8FAFC" },
  { label: "Soft Grey", value: "#F1F5F9" },
  { label: "Warm Paper", value: "#FAFAF9" },
];

export function CollageSettingsPanel() {
  const router = useRouter();
  const {
    selectedCount,
    selectedMedicines,
    collageSettings,
    updateCollageSettings,
    resetCollageSettings,
    layoutPlan,
    generatePdf,
    isGenerating,
    generationError,
    clearGenerationError,
  } = useWorkspace();

  const [denseWarningModalOpen, setDenseWarningModalOpen] = useState(false);

  const hasMissingFields = selectedMedicines.some(
    (m) => !m.medicineName.trim() || !m.productCode.trim() || !m.imageFile
  );

  const executeGeneration = async () => {
    setDenseWarningModalOpen(false);
    const result = await generatePdf();
    if (result) {
      router.push("/preview");
    }
  };

  const handleGenerateClick = async () => {
    clearGenerationError();
    if (
      layoutPlan.canFit &&
      (layoutPlan.readabilityLevel === "dense" ||
        layoutPlan.readabilityLevel === "critical")
    ) {
      setDenseWarningModalOpen(true);
      return;
    }
    await executeGeneration();
  };

  return (
    <Card className="sticky top-6">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            <CardTitle>Collage Configuration</CardTitle>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetCollageSettings}
            className="h-7 px-2 text-xs text-slate-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>
        <CardDescription>
          Single-page A4 layout and typography settings
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {/* Live Layout Calculation Summary */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Calculated Single-Page Grid
            </span>
            <Badge
              variant={
                !layoutPlan.canFit
                  ? "destructive"
                  : layoutPlan.readabilityLevel === "optimal"
                    ? "success"
                    : layoutPlan.readabilityLevel === "compact"
                      ? "default"
                      : "warning"
              }
            >
              {selectedCount === 0
                ? "0 selected"
                : `${layoutPlan.columns} × ${layoutPlan.rows} grid`}
            </Badge>
          </div>
          {selectedCount > 0 && layoutPlan.canFit ? (
            <p className="mt-1.5 text-[11px] text-slate-500">
              A4 {collageSettings.orientation === "landscape" ? "Landscape" : "Portrait"}{" "}
              · {selectedCount} medicine{selectedCount === 1 ? "" : "s"} · Text:{" "}
              {layoutPlan.effectiveNameFontPt}pt / {layoutPlan.effectiveCodeFontPt}pt
            </p>
          ) : null}
        </div>

        {/* Page Orientation */}
        <div className="space-y-2">
          <Label>Page Orientation</Label>
          <div className="grid grid-cols-2 gap-2">
            {(["landscape", "portrait"] as const).map((orientation) => {
              const active = collageSettings.orientation === orientation;
              return (
                <button
                  key={orientation}
                  type="button"
                  onClick={() => updateCollageSettings({ orientation })}
                  className={cn(
                    "flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors",
                    active
                      ? "border-blue-600 bg-blue-50/70 text-blue-900"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <span className="text-xs font-semibold capitalize">
                    A4 {orientation}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {orientation === "landscape" ? "297 × 210 mm" : "210 × 297 mm"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid Columns */}
        <div className="space-y-2">
          <Label htmlFor="grid-columns-select">Grid Layout</Label>
          <Select
            value={String(collageSettings.gridColumns)}
            onValueChange={(val) =>
              updateCollageSettings({
                gridColumns:
                  val === "auto" ? "auto" : (Number(val) as GridColumnsOption),
              })
            }
          >
            <SelectTrigger id="grid-columns-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Automatic (Optimal Fit)</SelectItem>
              <SelectItem value="2">2 Columns</SelectItem>
              <SelectItem value="3">3 Columns</SelectItem>
              <SelectItem value="4">4 Columns</SelectItem>
              <SelectItem value="5">5 Columns</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Image Fit */}
        <div className="space-y-2">
          <Label htmlFor="image-fit-select">Image Fit (Zero Cropping)</Label>
          <Select
            value={collageSettings.imageFit}
            onValueChange={(val) =>
              updateCollageSettings({ imageFit: val as ImageFitOption })
            }
          >
            <SelectTrigger id="image-fit-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="contain">Fit &amp; Center (Preserve Aspect)</SelectItem>
              <SelectItem value="inside">Fit Without Upscaling</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Spacing & Padding Sliders */}
        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Image Spacing</Label>
              <span className="text-xs tabular-nums text-slate-500">
                {collageSettings.imageSpacing} pt
              </span>
            </div>
            <Slider
              min={2}
              max={28}
              step={1}
              value={[collageSettings.imageSpacing]}
              onValueChange={([val]) => updateCollageSettings({ imageSpacing: val })}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Cell Padding</Label>
              <span className="text-xs tabular-nums text-slate-500">
                {collageSettings.cellPadding} pt
              </span>
            </div>
            <Slider
              min={2}
              max={24}
              step={1}
              value={[collageSettings.cellPadding]}
              onValueChange={([val]) => updateCollageSettings({ cellPadding: val })}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Medicine Name Font Size</Label>
              <span className="text-xs tabular-nums text-slate-500">
                {collageSettings.nameFontSize} pt
              </span>
            </div>
            <Slider
              min={7}
              max={20}
              step={1}
              value={[collageSettings.nameFontSize]}
              onValueChange={([val]) => updateCollageSettings({ nameFontSize: val })}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Product Code Font Size</Label>
              <span className="text-xs tabular-nums text-slate-500">
                {collageSettings.codeFontSize} pt
              </span>
            </div>
            <Slider
              min={6}
              max={16}
              step={1}
              value={[collageSettings.codeFontSize]}
              onValueChange={([val]) => updateCollageSettings({ codeFontSize: val })}
            />
          </div>
        </div>

        {/* Background Colour & Cell Borders */}
        <div className="space-y-3">
          <Label>Background Colour</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={collageSettings.backgroundColor}
              onChange={(e) =>
                updateCollageSettings({
                  backgroundColor: e.target.value.toUpperCase(),
                })
              }
              className="h-9 w-11 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
              aria-label="Pick background colour"
            />
            <Input
              value={collageSettings.backgroundColor}
              onChange={(e) => {
                const v = e.target.value;
                if (/^#[0-9A-Fa-f]{0,6}$/.test(v)) {
                  updateCollageSettings({ backgroundColor: v.toUpperCase() });
                }
              }}
              className="h-9 font-mono text-xs"
              maxLength={7}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {BACKGROUND_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => updateCollageSettings({ backgroundColor: preset.value })}
                className={cn(
                  "flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors",
                  collageSettings.backgroundColor.toUpperCase() === preset.value
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                )}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-slate-300"
                  style={{ backgroundColor: preset.value }}
                />
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
          <div>
            <p className="text-xs font-medium text-slate-800">Show Cell Borders</p>
            <p className="text-[11px] text-slate-500">
              Subtle card frames around each medicine
            </p>
          </div>
          <Switch
            checked={collageSettings.showCellBorders}
            onCheckedChange={(checked) =>
              updateCollageSettings({ showCellBorders: checked })
            }
          />
        </div>

        {/* Readability Warnings / Limitations */}
        {selectedCount > 0 && !layoutPlan.canFit && layoutPlan.limitationMessage ? (
          <Alert variant="destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <AlertTitle>Cannot Fit on Single Page</AlertTitle>
              <AlertDescription>{layoutPlan.limitationMessage}</AlertDescription>
            </div>
          </Alert>
        ) : selectedCount > 0 && layoutPlan.warningMessage ? (
          <Alert
            variant={layoutPlan.readabilityLevel === "compact" ? "info" : "warning"}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <AlertTitle>
                {layoutPlan.readabilityLevel === "compact"
                  ? "Compact Single-Page Scaling"
                  : "Readability Notice"}
              </AlertTitle>
              <AlertDescription>{layoutPlan.warningMessage}</AlertDescription>
            </div>
          </Alert>
        ) : null}

        {generationError ? (
          <Alert variant="destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <AlertTitle>Generation Error</AlertTitle>
              <AlertDescription>{generationError}</AlertDescription>
            </div>
          </Alert>
        ) : null}

        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={
            isGenerating ||
            selectedCount === 0 ||
            !layoutPlan.canFit ||
            hasMissingFields
          }
          onClick={handleGenerateClick}
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating Collage &amp; PDF...
            </>
          ) : (
            <>
              <FileText className="h-4 w-4" />
              Generate PDF ({selectedCount} Medicine{selectedCount === 1 ? "" : "s"})
            </>
          )}
        </Button>

        {hasMissingFields && selectedCount > 0 ? (
          <p className="text-center text-[11px] text-red-600">
            Fill in all required medicine names and product codes before generating.
          </p>
        ) : null}
      </CardContent>

      {/* Confirmation dialog when output density is very high */}
      <Dialog open={denseWarningModalOpen} onOpenChange={setDenseWarningModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dense Single-Page Layout Warning</DialogTitle>
            <DialogDescription>
              {layoutPlan.warningMessage ??
                `Including ${selectedCount} medicines on a single A4 page significantly reduces label and photograph sizes.`}
            </DialogDescription>
          </DialogHeader>
          <p className="text-xs text-slate-600">
            You can proceed to generate the single-page PDF anyway, or cancel to reduce the
            number of selected medicines or switch to Automatic grid layout.
          </p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDenseWarningModalOpen(false)}
            >
              Adjust Settings
            </Button>
            <Button type="button" onClick={executeGeneration}>
              Proceed &amp; Generate PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
