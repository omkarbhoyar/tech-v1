import type {
  CellPlacement,
  CollageSettings,
  GridLayoutPlan,
  PageOrientation,
  ReadabilityLevel,
} from "@/types/collage";

/**
 * A4 dimensions in PDF points (72 DPI) and Sharp collage pixels (300 DPI).
 */
export const A4_PDF_POINTS: Record<PageOrientation, { width: number; height: number }> = {
  landscape: { width: 841.89, height: 595.28 },
  portrait: { width: 595.28, height: 841.89 },
};

export const A4_CANVAS_PX: Record<PageOrientation, { width: number; height: number }> = {
  landscape: { width: 3508, height: 2480 },
  portrait: { width: 2480, height: 3508 },
};

const DPI_SCALE = A4_CANVAS_PX.landscape.width / A4_PDF_POINTS.landscape.width; // ~4.1667
const BASE_PAGE_MARGIN_PT = 18;
const MIN_VIABLE_IMAGE_DIM_PX = 48;
const MIN_READABLE_NAME_PT = 7.2;
const MIN_READABLE_CODE_PT = 6.2;

interface GridCandidate {
  columns: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  imageBoxWidth: number;
  imageBoxHeight: number;
  spacingPx: number;
  cellPaddingPx: number;
  effectiveNameFontPt: number;
  effectiveCodeFontPt: number;
  textBlockHeightPx: number;
  score: number;
}

function evaluateGridCandidate(
  itemCount: number,
  columns: number,
  canvasWidth: number,
  canvasHeight: number,
  pageMarginPx: number,
  settings: CollageSettings
): GridCandidate | null {
  const rows = Math.ceil(itemCount / columns);

  const usableWidth = canvasWidth - pageMarginPx * 2;
  const usableHeight = canvasHeight - pageMarginPx * 2;

  // Intelligently adapt spacing and cell padding for denser grids so we don't starve images
  const densityFactor = Math.min(1, 24 / Math.max(columns * rows, 1));
  const spacingScale = Math.max(0.35, Math.min(1, 0.45 + densityFactor * 0.55));
  const paddingScale = Math.max(0.4, Math.min(1, 0.5 + densityFactor * 0.5));

  const spacingPx = Math.max(6, Math.round(settings.imageSpacing * DPI_SCALE * spacingScale));
  const cellPaddingPx = Math.max(6, Math.round(settings.cellPadding * DPI_SCALE * paddingScale));

  const totalGapX = spacingPx * Math.max(0, columns - 1);
  const totalGapY = spacingPx * Math.max(0, rows - 1);

  const cellWidth = Math.floor((usableWidth - totalGapX) / columns);
  const cellHeight = Math.floor((usableHeight - totalGapY) / rows);

  if (cellWidth <= cellPaddingPx * 2 + 20 || cellHeight <= cellPaddingPx * 2 + 20) {
    return null;
  }

  // Compute font scaling: shrink gracefully only when cell size requires it
  const maxAllowedTextHeight = Math.max(26, Math.floor(cellHeight * 0.34));
  const requestedNamePx = settings.nameFontSize * DPI_SCALE;
  const requestedCodePx = settings.codeFontSize * DPI_SCALE;
  const requestedTextBlockHeight = Math.round(requestedNamePx * 1.45 + requestedCodePx * 1.45 + 10);

  let fontScale = 1;
  if (requestedTextBlockHeight > maxAllowedTextHeight) {
    fontScale = maxAllowedTextHeight / requestedTextBlockHeight;
  }
  // Also limit font size relative to cell width and grid density so long names stay readable without early truncation
  const widthBasedMaxNamePx = Math.max(14, cellWidth * 0.082);
  if (requestedNamePx * fontScale > widthBasedMaxNamePx && rows * columns > 6) {
    fontScale = Math.min(fontScale, widthBasedMaxNamePx / requestedNamePx);
  }
  fontScale = Math.max(0.38, Math.min(1, fontScale));

  const effectiveNameFontPt = Number((settings.nameFontSize * fontScale).toFixed(1));
  const effectiveCodeFontPt = Number((settings.codeFontSize * fontScale).toFixed(1));
  const nameFontPx = effectiveNameFontPt * DPI_SCALE;
  const codeFontPx = effectiveCodeFontPt * DPI_SCALE;

  const textGapAbove = Math.max(6, Math.round(cellPaddingPx * 0.55));
  const textBlockHeightPx = Math.round(nameFontPx * 1.42 + codeFontPx * 1.4 + textGapAbove);

  const imageBoxWidth = Math.floor(cellWidth - cellPaddingPx * 2);
  const imageBoxHeight = Math.floor(cellHeight - cellPaddingPx * 2 - textBlockHeightPx);

  if (imageBoxWidth < 16 || imageBoxHeight < 16) {
    return null;
  }

  // Score: maximize usable photo footprint while avoiding extreme aspect ratios
  const minSide = Math.min(imageBoxWidth, imageBoxHeight);
  const maxSide = Math.max(imageBoxWidth, imageBoxHeight);
  const aspectRatio = maxSide / minSide;
  const aspectPenalty = aspectRatio > 1.75 ? 1 / Math.pow(aspectRatio / 1.75, 0.75) : 1;

  // Prefer filling the grid cleanly when area is comparable (e.g. 6x5 for 30, 5x3 for 15, 4x2 for 8)
  const emptySlots = columns * rows - itemCount;
  const fillEfficiency = itemCount / (columns * rows);
  const emptySlotFactor = 0.85 + 0.15 * fillEfficiency - Math.min(0.08, emptySlots * 0.008);

  const effectivePhotoArea = imageBoxWidth * imageBoxHeight * 0.78 + minSide * minSide * 0.22;
  const score = effectivePhotoArea * aspectPenalty * emptySlotFactor;

  return {
    columns,
    rows,
    cellWidth,
    cellHeight,
    imageBoxWidth,
    imageBoxHeight,
    spacingPx,
    cellPaddingPx,
    effectiveNameFontPt,
    effectiveCodeFontPt,
    textBlockHeightPx,
    score,
  };
}

export function calculateGridLayout(
  itemCount: number,
  settings: CollageSettings
): GridLayoutPlan {
  const canvas = A4_CANVAS_PX[settings.orientation];
  const pdfPts = A4_PDF_POINTS[settings.orientation];
  const pageMarginPx = Math.round(
    BASE_PAGE_MARGIN_PT * DPI_SCALE * (itemCount > 36 ? 0.7 : 1)
  );

  if (itemCount <= 0) {
    return {
      itemCount: 0,
      orientation: settings.orientation,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      pdfWidthPt: pdfPts.width,
      pdfHeightPt: pdfPts.height,
      columns: 1,
      rows: 1,
      pageMarginPx,
      spacingPx: Math.round(settings.imageSpacing * DPI_SCALE),
      cellPaddingPx: Math.round(settings.cellPadding * DPI_SCALE),
      cellWidth: canvas.width - pageMarginPx * 2,
      cellHeight: canvas.height - pageMarginPx * 2,
      effectiveNameFontPt: settings.nameFontSize,
      effectiveCodeFontPt: settings.codeFontSize,
      imageBoxWidth: 0,
      imageBoxHeight: 0,
      readabilityLevel: "optimal",
      canFit: false,
      warningMessage: null,
      limitationMessage: "Select at least one medicine photograph to generate a collage.",
      cells: [],
    };
  }

  let best: GridCandidate | null = null;

  if (settings.gridColumns === "auto") {
    const maxColsToCheck = Math.min(itemCount, 14);
    for (let cols = 1; cols <= maxColsToCheck; cols++) {
      const candidate = evaluateGridCandidate(
        itemCount,
        cols,
        canvas.width,
        canvas.height,
        pageMarginPx,
        settings
      );
      if (candidate && (!best || candidate.score > best.score)) {
        best = candidate;
      }
    }
  } else {
    const forcedCols = Math.min(settings.gridColumns, Math.max(1, itemCount));
    best = evaluateGridCandidate(
      itemCount,
      forcedCols,
      canvas.width,
      canvas.height,
      pageMarginPx,
      settings
    );
  }

  if (!best) {
    return {
      itemCount,
      orientation: settings.orientation,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      pdfWidthPt: pdfPts.width,
      pdfHeightPt: pdfPts.height,
      columns: settings.gridColumns === "auto" ? 1 : settings.gridColumns,
      rows: itemCount,
      pageMarginPx,
      spacingPx: 8,
      cellPaddingPx: 8,
      cellWidth: 0,
      cellHeight: 0,
      effectiveNameFontPt: 0,
      effectiveCodeFontPt: 0,
      imageBoxWidth: 0,
      imageBoxHeight: 0,
      readabilityLevel: "critical",
      canFit: false,
      warningMessage: null,
      limitationMessage:
        `Cannot fit ${itemCount} medicines on a single A4 ${settings.orientation} page with ${
          settings.gridColumns === "auto" ? "automatic" : `${settings.gridColumns}-column`
        } layout. Switch to Automatic Grid or reduce the number of selected medicines.`,
      cells: [],
    };
  }

  // Center the entire grid block nicely inside the printable page area
  const gridTotalWidth = best.columns * best.cellWidth + (best.columns - 1) * best.spacingPx;
  const gridTotalHeight = best.rows * best.cellHeight + (best.rows - 1) * best.spacingPx;
  const startX = Math.floor((canvas.width - gridTotalWidth) / 2);
  const startY = Math.floor((canvas.height - gridTotalHeight) / 2);

  const nameFontSizePx = Math.round(best.effectiveNameFontPt * DPI_SCALE);
  const codeFontSizePx = Math.round(best.effectiveCodeFontPt * DPI_SCALE);
  const textGapAbove = Math.max(6, Math.round(best.cellPaddingPx * 0.55));

  const cells: CellPlacement[] = [];
  for (let i = 0; i < itemCount; i++) {
    const row = Math.floor(i / best.columns);
    const col = i % best.columns;
    const cellX = startX + col * (best.cellWidth + best.spacingPx);
    const cellY = startY + row * (best.cellHeight + best.spacingPx);

    const imgX = cellX + best.cellPaddingPx;
    const imgY = cellY + best.cellPaddingPx;
    const textY = imgY + best.imageBoxHeight + textGapAbove;
    const textWidth = best.imageBoxWidth;

    const nameCenterY = textY + Math.round(nameFontSizePx * 0.78);
    const codeCenterY = textY + Math.round(nameFontSizePx * 1.42 + codeFontSizePx * 0.76);

    cells.push({
      index: i,
      row,
      col,
      x: cellX,
      y: cellY,
      width: best.cellWidth,
      height: best.cellHeight,
      imageBox: {
        x: imgX,
        y: imgY,
        width: best.imageBoxWidth,
        height: best.imageBoxHeight,
      },
      textBox: {
        x: imgX,
        y: textY,
        width: textWidth,
        height: best.textBlockHeightPx,
        nameFontSizePx,
        codeFontSizePx,
        nameCenterY,
        codeCenterY,
      },
    });
  }

  // Evaluate readability & single-page constraints
  const minImgDim = Math.min(best.imageBoxWidth, best.imageBoxHeight);
  const canFit = minImgDim >= MIN_VIABLE_IMAGE_DIM_PX && best.effectiveNameFontPt >= 4.5;

  let readabilityLevel: ReadabilityLevel = "optimal";
  let warningMessage: string | null = null;
  let limitationMessage: string | null = null;

  if (!canFit) {
    readabilityLevel = "critical";
    limitationMessage =
      `With ${itemCount} medicines in a ${best.columns} × ${best.rows} grid on one A4 ${settings.orientation} page, each image area shrinks to ${best.imageBoxWidth}×${best.imageBoxHeight}px and cannot remain legible. ${
        settings.gridColumns !== "auto"
          ? "Try switching Grid Layout to Automatic, "
          : "Try "
      }reducing spacing/padding or selecting fewer medicines per page.`;
  } else if (
    best.effectiveNameFontPt < MIN_READABLE_NAME_PT ||
    best.effectiveCodeFontPt < MIN_READABLE_CODE_PT ||
    minImgDim < 125 ||
    itemCount > 45
  ) {
    readabilityLevel = itemCount > 65 || minImgDim < 90 ? "critical" : "dense";
    warningMessage =
      `Dense single-page layout (${best.columns} × ${best.rows} for ${itemCount} medicines): font sizes scaled to ${best.effectiveNameFontPt}pt / ${best.effectiveCodeFontPt}pt to keep everything on 1 page. Small labels may be harder to read when printed.`;
  } else if (itemCount > 24 || best.effectiveNameFontPt < settings.nameFontSize * 0.88) {
    readabilityLevel = "compact";
    warningMessage =
      `Compact layout (${best.columns} × ${best.rows}): text slightly scaled to ${best.effectiveNameFontPt}pt / ${best.effectiveCodeFontPt}pt so all ${itemCount} medicines fit cleanly on one A4 page.`;
  }

  return {
    itemCount,
    orientation: settings.orientation,
    canvasWidth: canvas.width,
    canvasHeight: canvas.height,
    pdfWidthPt: pdfPts.width,
    pdfHeightPt: pdfPts.height,
    columns: best.columns,
    rows: best.rows,
    pageMarginPx,
    spacingPx: best.spacingPx,
    cellPaddingPx: best.cellPaddingPx,
    cellWidth: best.cellWidth,
    cellHeight: best.cellHeight,
    effectiveNameFontPt: best.effectiveNameFontPt,
    effectiveCodeFontPt: best.effectiveCodeFontPt,
    imageBoxWidth: best.imageBoxWidth,
    imageBoxHeight: best.imageBoxHeight,
    readabilityLevel,
    canFit,
    warningMessage,
    limitationMessage,
    cells,
  };
}
