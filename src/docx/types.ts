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
  /** Y positions of every ruled line (top of each lane) */
  lineYPositions: number[];
  /** Gap between two consecutive lines in px */
  lineSpacing: number;
  /** X position of the red margin line */
  marginLineX: number;
  /** Safe text start X (marginLineX + leftPadding) */
  textStartX: number;
  /** Safe text end X */
  textEndX: number;
  /** Total usable notebook rows */
  rowCount: number;
  /** Baseline Y for a given row index (0-based) — rough estimate; renderer overrides with font metrics */
  rowBaseline: (rowIndex: number) => number;
  /** Top of safe zone for row */
  safeTop: (rowIndex: number) => number;
  /** Bottom of safe zone for row */
  safeBottom: (rowIndex: number) => number;
  /** Usable height inside safe zone */
  safeHeight: number;
}

export interface RenderSettings {
  paperStyle: 'blank' | 'ruled' | 'template';
  handwritingStyle: number;
  messiness: number;
  scanLook: boolean;
  scanIntensity?: 'low' | 'medium' | 'high';
  showGridOverlay: boolean;
  /** Baseline offset calibration in px (-4 to +4) — only used for blank paper */
  baselineOffsetPx?: number;
  /** Custom notebook image uploaded by the user */
  notebookImage?: HTMLImageElement | null;
  /** Detected (or user-confirmed) line spacing in canvas px for the custom image */
  notebookLineSpacing?: number;
  /** Y offset of first ruled line in custom image (canvas px) */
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
// HARDCODED TEMPLATE PROFILE for "Ruled Notebook – Classic"
// These values are locked and must NOT be auto-detected.
// ══════════════════════════════════════════════════════════════════════════════
export const TEMPLATE_LEFT_MARGIN_X  = 318;
export const TEMPLATE_LANE_START_Y   = 351;
export const TEMPLATE_LANE_HEIGHT    = 83;
export const TEMPLATE_SAFE_INSET     = 16;
export const TEMPLATE_LEFT_PADDING   = 24;
export const TEMPLATE_RIGHT_BOUNDARY = 2390;
export const TEMPLATE_USABLE_BOTTOM  = PAGE_HEIGHT - 160; // 3348

// Derived constants
export const TEMPLATE_TEXT_START_X = TEMPLATE_LEFT_MARGIN_X + TEMPLATE_LEFT_PADDING; // 342
export const TEMPLATE_TEXT_END_X   = TEMPLATE_RIGHT_BOUNDARY;                        // 2390
export const TEMPLATE_SAFE_HEIGHT  = TEMPLATE_LANE_HEIGHT - TEMPLATE_SAFE_INSET * 2; // 51

// Row count: only rows whose gapBottom <= usableBottomY
export const TEMPLATE_ROW_COUNT = Math.floor(
  (TEMPLATE_USABLE_BOTTOM - TEMPLATE_LANE_START_Y) / TEMPLATE_LANE_HEIGHT
); // 36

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

// ── Grid builder ─────────────────────────────────────────────────────────────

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

  /** Rough baseline estimate — renderer overrides with actual font metrics */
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
    rowBaseline,
    safeTop,
    safeBottom,
    safeHeight,
  };
}

export function buildNotebookGrid(settings: RenderSettings): NotebookGrid {
  // In ruled/template mode, ignore baselineOffsetPx — alignment is strict safeTop+ascent
  const isRuled = settings.paperStyle === 'ruled' || settings.paperStyle === 'template';
  const baselineOffset = isRuled ? 0 : (settings.baselineOffsetPx ?? 2);

  if (settings.paperStyle === 'template') {
    return buildLaneGrid(
      TEMPLATE_LANE_START_Y,
      TEMPLATE_LANE_HEIGHT,
      TEMPLATE_SAFE_INSET,
      TEMPLATE_LEFT_MARGIN_X,
      TEMPLATE_TEXT_START_X,
      TEMPLATE_TEXT_END_X,
      TEMPLATE_USABLE_BOTTOM,
      baselineOffset
    );
  }

  if (settings.paperStyle === 'ruled') {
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

  // Blank paper — virtual grid, no visible lines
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
