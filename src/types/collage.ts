export type PageOrientation = "landscape" | "portrait";

export type GridColumnsOption = "auto" | 2 | 3 | 4 | 5;

export type ImageFitOption = "contain" | "inside";

export interface CollageSettings {
  orientation: PageOrientation;
  gridColumns: GridColumnsOption;
  imageSpacing: number; // Logical px (at 72 DPI base, scaled to 300 DPI)
  cellPadding: number; // Logical px (at 72 DPI base, scaled to 300 DPI)
  imageFit: ImageFitOption;
  nameFontSize: number; // Logical pt (scaled to 300 DPI)
  codeFontSize: number; // Logical pt (scaled to 300 DPI)
  backgroundColor: string; // Hex color, default #FFFFFF
  showCellBorders: boolean;
}

export interface AppSettings {
  maxUploadCount: number;
  maxFileSizeMb: number;
  defaultCollageSettings: CollageSettings;
}

export type ReadabilityLevel = "optimal" | "compact" | "dense" | "critical";

export interface CellPlacement {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  imageBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  textBox: {
    x: number;
    y: number;
    width: number;
    height: number;
    nameFontSizePx: number;
    codeFontSizePx: number;
    nameCenterY: number;
    codeCenterY: number;
  };
}

export interface GridLayoutPlan {
  itemCount: number;
  orientation: PageOrientation;
  canvasWidth: number;
  canvasHeight: number;
  pdfWidthPt: number;
  pdfHeightPt: number;
  columns: number;
  rows: number;
  pageMarginPx: number;
  spacingPx: number;
  cellPaddingPx: number;
  cellWidth: number;
  cellHeight: number;
  effectiveNameFontPt: number;
  effectiveCodeFontPt: number;
  imageBoxWidth: number;
  imageBoxHeight: number;
  readabilityLevel: ReadabilityLevel;
  canFit: boolean;
  warningMessage: string | null;
  limitationMessage: string | null;
  cells: CellPlacement[];
}

export interface GeneratedCollageOutput {
  collageBase64: string;
  mimeType: "image/png" | "image/jpeg";
  width: number;
  height: number;
  layoutPlan: Omit<GridLayoutPlan, "cells">;
  medicineCount: number;
  orientation: PageOrientation;
  generatedAt: string;
}

export interface GeneratedPdfResult {
  pdfBase64: string;
  collagePreviewBase64: string;
  collageMimeType: "image/png" | "image/jpeg";
  filename: string;
  pageCount: 1;
  medicineCount: number;
  orientation: PageOrientation;
  gridColumns: number;
  gridRows: number;
  canvasWidth: number;
  canvasHeight: number;
  pdfFileSizeBytes: number;
  warningMessage: string | null;
  generatedAt: string;
}

export interface GenerationHistoryEntry {
  id: string;
  generatedAt: string;
  medicineCount: number;
  orientation: PageOrientation;
  gridColumns: number;
  gridRows: number;
  filename: string;
  pageCount: 1;
  pdfFileSizeBytes: number;
  hasDownloadablePdf: boolean;
}
