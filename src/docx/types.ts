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
export const SAFE_ZONE_INSET = 10; // px inset from each ruled line (10px at 300 DPI)

export interface NotebookGrid {
  /** Y positions of every ruled line (top of line) */
  lineYPositions: number[];
  /** Gap between two consecutive lines in px */
  lineSpacing: number;
  /** X position of the red margin line */
  marginLineX: number;
  /** Safe text start X (marginLineX + safeGap) */
  textStartX: number;
  /** Safe text end X */
  textEndX: number;
  /** Total usable notebook rows (lineYPositions.length - 1) */
  rowCount: number;
  /** Baseline Y for a given row index (0-based) — computed from font metrics */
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
  /** Baseline offset calibration in px (-4 to +4) */
  baselineOffsetPx?: number;
  /** Custom notebook image uploaded by the user, stretched to A4 */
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

// ── Template notebook grid (measured from page.docx template image) ─────────
// The template image is 794 × 1123 px (standard A4 at 96 dpi preview).
// Ruled lines start at y ≈ 88px in the preview image.
// Line spacing ≈ 26px in preview image.
// Scale factor to canvas: 3508 / 1123 ≈ 3.1238
// First line at canvas: 88 * 3.1238 ≈ 275 px  → rounded to 280
// Spacing at canvas:    26 * 3.1238 ≈  81 px  → rounded to 81
// Red margin line at preview x ≈ 107px → canvas: 107 * (2480/794) ≈ 334 px
//
// We use these as the definitive constants for the template grid.
export const TEMPLATE_LINE_SPACING  = 81;   // px between consecutive ruled lines
export const TEMPLATE_FIRST_LINE_Y  = 280;  // Y of the first ruled line
export const TEMPLATE_LAST_LINE_Y   = PAGE_HEIGHT - 40; // approximate
export const TEMPLATE_MARGIN_LINE_X = 334;  // X of the red vertical margin line
export const TEMPLATE_TEXT_START_X  = TEMPLATE_MARGIN_LINE_X + 24; // 20px safe gap
export const TEMPLATE_TEXT_END_X    = PAGE_WIDTH - 140;            // right margin

// ── Ruled paper grid (procedurally generated) ───────────────────────────────
export const RULED_LINE_SPACING  = 84;
export const RULED_FIRST_LINE_Y  = 240;
export const RULED_MARGIN_LINE_X = 340;
export const RULED_TEXT_START_X  = RULED_MARGIN_LINE_X + 24;
export const RULED_TEXT_END_X    = PAGE_WIDTH - 140;

// ── Body font (fits nicely inside notebook rows) ────────────────────────────
// Font size is chosen so the ascender+descender fits inside one row gap.
// Template row gap = 81 px. A font-size of ~52 px (≈13pt @ 300dpi) leaves
// ≈14px clear above and below — comfortably between the lines.
export const BODY_FONT_SIZE    = 52;
export const LINE_HEIGHT_FACTOR = 1.0;  // layout always uses one grid row per line
export const BODY_LINE_HEIGHT  = BODY_FONT_SIZE; // kept for compat

// ── Heading geometry ─────────────────────────────────────────────────────────
// Headings occupy more rows to fit their larger font size.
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
export function buildNotebookGrid(settings: RenderSettings): NotebookGrid {
  let lineSpacing: number;
  let firstLineY: number;
  let marginLineX: number;
  let textStartX: number;
  let textEndX: number;

  if (settings.paperStyle === 'template') {
    lineSpacing  = TEMPLATE_LINE_SPACING;
    firstLineY   = TEMPLATE_FIRST_LINE_Y;
    marginLineX  = TEMPLATE_MARGIN_LINE_X;
    textStartX   = TEMPLATE_TEXT_START_X;
    textEndX     = TEMPLATE_TEXT_END_X;
  } else if (settings.paperStyle === 'ruled') {
    lineSpacing  = RULED_LINE_SPACING;
    firstLineY   = RULED_FIRST_LINE_Y;
    marginLineX  = RULED_MARGIN_LINE_X;
    textStartX   = RULED_TEXT_START_X;
    textEndX     = RULED_TEXT_END_X;
  } else if (settings.notebookImage) {
    lineSpacing  = settings.notebookLineSpacing ?? TEMPLATE_LINE_SPACING;
    firstLineY   = settings.notebookFirstLineY  ?? TEMPLATE_FIRST_LINE_Y;
    marginLineX  = TEMPLATE_MARGIN_LINE_X;
    textStartX   = marginLineX + 24;
    textEndX     = PAGE_WIDTH - 140;
  } else {
    // Blank paper — virtual grid, no visible lines
    lineSpacing  = RULED_LINE_SPACING;
    firstLineY   = RULED_FIRST_LINE_Y;
    marginLineX  = RULED_MARGIN_LINE_X;
    textStartX   = RULED_TEXT_START_X;
    textEndX     = RULED_TEXT_END_X;
  }

  const lineYPositions: number[] = [];
  for (let y = firstLineY; y < PAGE_HEIGHT - 20; y += lineSpacing) {
    lineYPositions.push(y);
  }

  const rowCount = Math.max(lineYPositions.length - 1, 0);
  const safeHeight = lineSpacing - SAFE_ZONE_INSET * 2;
  // In ruled/template mode, ignore baselineOffsetPx — alignment is strict safeTop+ascent
  const isRuled = settings.paperStyle === 'ruled' || settings.paperStyle === 'template';
  const baselineOffset = isRuled ? 0 : (settings.baselineOffsetPx ?? 2);

  const safeTop = (rowIndex: number): number => {
    const topLine = lineYPositions[rowIndex] ?? firstLineY + rowIndex * lineSpacing;
    return topLine + SAFE_ZONE_INSET;
  };

  const safeBottom = (rowIndex: number): number => {
    const bottomLine = lineYPositions[rowIndex + 1] ?? (lineYPositions[rowIndex] ?? firstLineY + rowIndex * lineSpacing) + lineSpacing;
    return bottomLine - SAFE_ZONE_INSET;
  };

  /**
   * Baseline Y for row — in ruled modes this is strictly safeTop + ascent (computed by renderer).
   * This default uses 65% as a rough estimate; the renderer overrides with font metrics.
   */
  const rowBaseline = (rowIndex: number): number => {
    const st = safeTop(rowIndex);
    const sb = safeBottom(rowIndex);
    return Math.round(st + (sb - st) * 0.65) + baselineOffset;
  };

  return { lineYPositions, lineSpacing, marginLineX, textStartX, textEndX, rowCount, rowBaseline, safeTop, safeBottom, safeHeight };
}
