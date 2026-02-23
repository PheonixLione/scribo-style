export interface InlineRun {
  text: string;
  bold: boolean;
  italic: boolean;
}

export interface DocBlock {
  type: 'heading' | 'paragraph' | 'list-item' | 'table' | 'page-break' | 'empty-line';
  runs: InlineRun[];
  level?: number;
  listType?: 'bullet' | 'numbered';
  listIndex?: number;
  tableData?: TableData;
}

export interface TableData {
  rows: TableRowData[];
  hasMergedCells: boolean;
}

export interface TableRowData {
  cells: TableCellData[];
}

export interface TableCellData {
  runs: InlineRun[];
  colSpan: number;
  rowSpan: number;
}

export interface ParseResult {
  blocks: DocBlock[];
  warnings: string[];
  infos: string[];
}

// ── Notebook Row Grid ───────────────────────────────────────────────────────

export interface NotebookGrid {
  /** Y positions of every ruled line */
  lineYPositions: number[];
  /** Average gap between two consecutive lines in px */
  lineSpacing: number;
  /** X position of the red margin line */
  marginLineX: number;
  /** Safe text start X */
  textStartX: number;
  /** Safe text end X */
  textEndX: number;
  /** Total usable writing rows (gaps between lines) */
  rowCount: number;
  /** Safe inset px inside each gap */
  safeInset: number;
  /** safeTop for a given row index */
  safeTop: (rowIndex: number) => number;
  /** safeBottom for a given row index */
  safeBottom: (rowIndex: number) => number;
  /** safeHeight for a given row index */
  safeHeightForRow: (rowIndex: number) => number;
  /** Rough baseline Y — renderer overrides with font metrics */
  rowBaseline: (rowIndex: number) => number;
  /** Legacy compat — average safe height */
  safeHeight: number;
}

export interface RenderSettings {
  paperStyle: 'blank' | 'ruled' | 'template';
  handwritingStyle: number;
  messiness: number;
  scanLook: boolean;
  scanIntensity?: 'low' | 'medium' | 'high';
  showGridOverlay: boolean;
  /** Baseline offset calibration in px — only used for blank paper */
  baselineOffsetPx?: number;
  /** Custom notebook image uploaded by the user */
  notebookImage?: HTMLImageElement | null;
  /** Detected line spacing for custom image */
  notebookLineSpacing?: number;
  /** Y offset of first ruled line in custom image */
  notebookFirstLineY?: number;
}

export interface LayoutWord {
  text: string;
  bold: boolean;
  italic: boolean;
}

export interface TextLineItem {
  type: 'text-line';
  x: number;
  /** Absolute baseline Y — already computed from row grid */
  y: number;
  words: LayoutWord[];
  fontSize: number;
  /** Row index this line occupies */
  rowIndex: number;
  prefix?: string;
  prefixX?: number;
}

export interface TableLayoutCell {
  x: number;
  y: number;
  width: number;
  height: number;
  lines: LayoutWord[][];
}

export interface TableLayoutRow {
  cells: TableLayoutCell[];
  y: number;
  height: number;
}

export interface TableLayoutItem {
  type: 'table';
  x: number;
  y: number;
  rows: TableLayoutRow[];
  colWidths: number[];
  totalHeight: number;
  totalWidth: number;
}

export type PageItem = TextLineItem | TableLayoutItem;

export interface LayoutPage {
  items: PageItem[];
  /** The notebook grid used for this page */
  grid: NotebookGrid;
}

// ── Page dimensions ─────────────────────────────────────────────────────────
export const PAGE_WIDTH  = 2480;
export const PAGE_HEIGHT = 3508;

// ══════════════════════════════════════════════════════════════════════════════
// EXPLICIT RULED LINE MAP for "Ruled Notebook – Classic"
// These Y positions are the ONLY source of truth. No laneHeight math.
// ══════════════════════════════════════════════════════════════════════════════
export const TEMPLATE_RULED_LINES_Y: number[] = [
  349.43, 433.361, 517.293, 601.225, 685.156, 769.088, 853.02, 936.951,
  1020.883, 1104.814, 1188.746, 1272.678, 1356.609, 1440.541, 1524.473,
  1608.404, 1692.336, 1776.268, 1860.199, 1944.131, 2028.062, 2111.994,
  2195.926, 2279.857, 2363.789, 2447.721, 2531.652, 2615.584, 2697.803,
  2783.447, 2865.666, 2949.598, 3035.242, 3117.461, 3201.393, 3285.324,
];

export const TEMPLATE_LEFT_MARGIN_X  = 312;
export const TEMPLATE_SAFE_INSET     = 16;
export const TEMPLATE_LEFT_PADDING   = 24;
export const TEMPLATE_RIGHT_BOUNDARY = 2390;
export const TEMPLATE_USABLE_BOTTOM  = PAGE_HEIGHT - 160; // 3348

export const TEMPLATE_TEXT_START_X = TEMPLATE_LEFT_MARGIN_X + TEMPLATE_LEFT_PADDING; // 336
export const TEMPLATE_TEXT_END_X   = TEMPLATE_RIGHT_BOUNDARY;                        // 2390

// Compute usable row count: only gaps where gapBottom <= usableBottomY
function computeTemplateRowCount(): number {
  let count = 0;
  for (let i = 0; i < TEMPLATE_RULED_LINES_Y.length - 1; i++) {
    if (TEMPLATE_RULED_LINES_Y[i + 1] <= TEMPLATE_USABLE_BOTTOM) {
      count++;
    } else {
      break;
    }
  }
  return count;
}
export const TEMPLATE_ROW_COUNT = computeTemplateRowCount();

// ── Ruled paper grid (procedurally generated, same lane system) ─────────────
export const RULED_LANE_START_Y   = 240;
export const RULED_LANE_HEIGHT    = 84;
export const RULED_SAFE_INSET     = 16;
export const RULED_MARGIN_LINE_X  = 340;
export const RULED_LEFT_PADDING   = 24;
export const RULED_RIGHT_BOUNDARY = PAGE_WIDTH - 90;
export const RULED_TEXT_START_X   = RULED_MARGIN_LINE_X + RULED_LEFT_PADDING;
export const RULED_TEXT_END_X     = RULED_RIGHT_BOUNDARY;
export const RULED_USABLE_BOTTOM  = PAGE_HEIGHT - 160;
export const RULED_SAFE_HEIGHT    = RULED_LANE_HEIGHT - RULED_SAFE_INSET * 2;
export const RULED_ROW_COUNT      = Math.floor(
  (RULED_USABLE_BOTTOM - RULED_LANE_START_Y) / RULED_LANE_HEIGHT
);

// ── Body font ───────────────────────────────────────────────────────────────
export const BODY_FONT_SIZE    = 52;
export const LINE_HEIGHT_FACTOR = 1.0;
export const BODY_LINE_HEIGHT  = BODY_FONT_SIZE;

// ── Heading geometry ─────────────────────────────────────────────────────────
export const HEADING_SIZES: Record<number, number> = { 1: 72, 2: 62, 3: 56 };

// ── Font maps ────────────────────────────────────────────────────────────────
export const FONT_MAP: Record<number, string> = {
  1: 'Caveat',
  2: 'Patrick Hand',
  3: 'Kalam',
  4: 'Gloria Hallelujah',
  5: 'Indie Flower',
};

export const FONT_LABELS: Record<number, string> = {
  1: 'Casual Flow',
  2: 'Neat Print',
  3: 'Natural',
  4: 'Expressive',
  5: 'Playful',
};

export const FONT_PREVIEW: Record<number, string> = {
  1: 'The quick brown fox',
  2: 'The quick brown fox',
  3: 'The quick brown fox',
  4: 'The quick brown fox',
  5: 'The quick brown fox',
};

// ── Grid builders ────────────────────────────────────────────────────────────

/**
 * Build a grid from an explicit array of ruled line Y positions.
 * Each "row" is the gap between ruledLinesY[k] and ruledLinesY[k+1].
 */
function buildExplicitLineGrid(
  ruledLinesY: number[],
  safeInset: number,
  marginLineX: number,
  textStartX: number,
  textEndX: number,
  usableBottomY: number,
): NotebookGrid {
  // Only include rows where gapBottom <= usableBottomY
  let rowCount = 0;
  for (let i = 0; i < ruledLinesY.length - 1; i++) {
    if (ruledLinesY[i + 1] <= usableBottomY) rowCount++;
    else break;
  }

  const safeTop = (rowIndex: number): number => {
    return ruledLinesY[rowIndex] + safeInset;
  };

  const safeBottom = (rowIndex: number): number => {
    return ruledLinesY[rowIndex + 1] - safeInset;
  };

  const safeHeightForRow = (rowIndex: number): number => {
    return safeBottom(rowIndex) - safeTop(rowIndex);
  };

  const rowBaseline = (rowIndex: number): number => {
    const st = safeTop(rowIndex);
    const sb = safeBottom(rowIndex);
    return Math.round(st + (sb - st) * 0.65);
  };

  // Average line spacing for compat
  const avgSpacing = ruledLinesY.length >= 2
    ? (ruledLinesY[ruledLinesY.length - 1] - ruledLinesY[0]) / (ruledLinesY.length - 1)
    : 84;

  const avgSafeHeight = avgSpacing - safeInset * 2;

  return {
    lineYPositions: [...ruledLinesY],
    lineSpacing: avgSpacing,
    marginLineX,
    textStartX,
    textEndX,
    rowCount,
    safeInset,
    safeTop,
    safeBottom,
    safeHeightForRow,
    rowBaseline,
    safeHeight: avgSafeHeight,
  };
}

/**
 * Build a uniform lane-based grid (for ruled and blank paper).
 */
function buildLaneGrid(
  laneStartY: number,
  laneHeight: number,
  safeInset: number,
  marginLineX: number,
  textStartX: number,
  textEndX: number,
  usableBottomY: number,
  baselineOffset: number
): NotebookGrid {
  const rowCount = Math.floor((usableBottomY - laneStartY) / laneHeight);
  const safeHeight = laneHeight - safeInset * 2;

  const lineYPositions: number[] = [];
  for (let i = 0; i <= rowCount; i++) {
    lineYPositions.push(laneStartY + i * laneHeight);
  }

  const safeTop = (rowIndex: number): number => {
    return laneStartY + rowIndex * laneHeight + safeInset;
  };

  const safeBottom = (rowIndex: number): number => {
    return laneStartY + rowIndex * laneHeight + laneHeight - safeInset;
  };

  const safeHeightForRow = (_rowIndex: number): number => safeHeight;

  const rowBaseline = (rowIndex: number): number => {
    const st = safeTop(rowIndex);
    const sb = safeBottom(rowIndex);
    return Math.round(st + (sb - st) * 0.65) + baselineOffset;
  };

  return {
    lineYPositions,
    lineSpacing: laneHeight,
    marginLineX,
    textStartX,
    textEndX,
    rowCount,
    safeInset,
    safeTop,
    safeBottom,
    safeHeightForRow,
    rowBaseline,
    safeHeight,
  };
}

export function buildNotebookGrid(settings: RenderSettings): NotebookGrid {
  if (settings.paperStyle === 'template') {
    // Use EXPLICIT ruled line map — NO laneHeight math
    return buildExplicitLineGrid(
      TEMPLATE_RULED_LINES_Y,
      TEMPLATE_SAFE_INSET,
      TEMPLATE_LEFT_MARGIN_X,
      TEMPLATE_TEXT_START_X,
      TEMPLATE_TEXT_END_X,
      TEMPLATE_USABLE_BOTTOM,
    );
  }

  // Ruled/blank: ignore baselineOffsetPx for ruled
  const isRuled = settings.paperStyle === 'ruled';
  const baselineOffset = isRuled ? 0 : (settings.baselineOffsetPx ?? 2);

  if (isRuled) {
    return buildLaneGrid(
      RULED_LANE_START_Y,
      RULED_LANE_HEIGHT,
      RULED_SAFE_INSET,
      RULED_MARGIN_LINE_X,
      RULED_TEXT_START_X,
      RULED_TEXT_END_X,
      RULED_USABLE_BOTTOM,
      baselineOffset
    );
  }

  // Blank paper — virtual grid
  return buildLaneGrid(
    RULED_LANE_START_Y,
    RULED_LANE_HEIGHT,
    RULED_SAFE_INSET,
    RULED_MARGIN_LINE_X,
    RULED_TEXT_START_X,
    RULED_TEXT_END_X,
    RULED_USABLE_BOTTOM,
    settings.baselineOffsetPx ?? 2
  );
}
