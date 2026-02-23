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

export type InkColor = 'dark' | 'blue' | 'black';

export const INK_PRESETS: Record<InkColor, { r: number; g: number; b: number; label: string }> = {
  dark:  { r: 26,  g: 26,  b: 46,  label: 'Dark Blue-Black' },
  blue:  { r: 10,  g: 40,  b: 160, label: 'Blue Ink' },
  black: { r: 15,  g: 15,  b: 18,  label: 'Black Ink' },
};

export interface RenderSettings {
  paperStyle: 'blank' | 'ruled' | 'template';
  handwritingStyle: number;
  messiness: number;
  inkColor: InkColor;
  scanLook: boolean;
  scanIntensity?: 'low' | 'medium' | 'high';
  showGridOverlay: boolean;
  baselineOffsetPx?: number;
  notebookImage?: HTMLImageElement | null;
  notebookLineSpacing?: number;
  notebookFirstLineY?: number;
  notebookLinePositions?: number[];
  notebookMarginX?: number;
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

// ── Template notebook grid (measured from notebook-template.jpg: 1131×1600) ──
// Scale factors: x = 2480/1131 ≈ 2.1927, y = 3508/1600 ≈ 2.1925
// Line positions measured from actual image pixel analysis.
// Average spacing ≈ 84 canvas px, but exact positions are used to avoid drift.
// Red margin line at img x≈142 → canvas x≈311
export const TEMPLATE_LINE_POSITIONS: number[] = [
  346, 432, 515, 599, 684, 767, 851, 934,
  1020, 1103, 1186, 1269, 1355, 1438, 1522, 1607,
  1690, 1774, 1857, 1943, 2026, 2109, 2195, 2278,
  2361, 2445, 2530, 2613, 2697, 2780, 2866, 2949,
  3032, 3118, 3201, 3284, 3368, 3453,
];
export const TEMPLATE_LINE_SPACING  = 84;
export const TEMPLATE_FIRST_LINE_Y  = 346;
export const TEMPLATE_LAST_LINE_Y   = PAGE_HEIGHT - 40;
export const TEMPLATE_MARGIN_LINE_X = 318;
export const TEMPLATE_TEXT_START_X  = TEMPLATE_MARGIN_LINE_X + 24;
export const TEMPLATE_TEXT_END_X    = PAGE_WIDTH - 140;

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
  6: 'Architects Daughter',
  7: 'Shadows Into Light',
  8: 'Homemade Apple',
};

export const FONT_LABELS: Record<number, string> = {
  1: 'Casual Flow',
  2: 'Neat Print',
  3: 'Natural',
  4: 'Expressive',
  5: 'Playful',
  6: 'Architect',
  7: 'Soft Pen',
  8: 'Ballpoint',
};

export const FONT_PREVIEW: Record<number, string> = {
  1: 'The quick brown fox',
  2: 'The quick brown fox',
  3: 'The quick brown fox',
  4: 'The quick brown fox',
  5: 'The quick brown fox',
  6: 'The quick brown fox',
  7: 'The quick brown fox',
  8: 'The quick brown fox',
};

// ── Grid builder ─────────────────────────────────────────────────────────────
export function buildNotebookGrid(settings: RenderSettings): NotebookGrid {
  let lineSpacing: number;
  let marginLineX: number;
  let textStartX: number;
  let textEndX: number;
  let lineYPositions: number[];

  if (settings.paperStyle === 'template') {
    lineSpacing  = TEMPLATE_LINE_SPACING;
    marginLineX  = TEMPLATE_MARGIN_LINE_X;
    textStartX   = TEMPLATE_TEXT_START_X;
    textEndX     = TEMPLATE_TEXT_END_X;
    lineYPositions = [...TEMPLATE_LINE_POSITIONS];
  } else if (settings.paperStyle === 'ruled') {
    lineSpacing  = RULED_LINE_SPACING;
    marginLineX  = RULED_MARGIN_LINE_X;
    textStartX   = RULED_TEXT_START_X;
    textEndX     = RULED_TEXT_END_X;
    lineYPositions = [];
    for (let y = RULED_FIRST_LINE_Y; y < PAGE_HEIGHT - 20; y += lineSpacing) {
      lineYPositions.push(y);
    }
  } else if (settings.notebookImage) {
    lineSpacing  = settings.notebookLineSpacing ?? TEMPLATE_LINE_SPACING;
    marginLineX  = settings.notebookMarginX ?? TEMPLATE_MARGIN_LINE_X;
    textStartX   = marginLineX + 24;
    textEndX     = PAGE_WIDTH - 140;
    if (settings.notebookLinePositions && settings.notebookLinePositions.length > 2) {
      lineYPositions = [...settings.notebookLinePositions];
    } else {
      const firstLineY = settings.notebookFirstLineY ?? TEMPLATE_FIRST_LINE_Y;
      lineYPositions = [];
      for (let y = firstLineY; y < PAGE_HEIGHT - 20; y += lineSpacing) {
        lineYPositions.push(y);
      }
    }
  } else {
    lineSpacing  = RULED_LINE_SPACING;
    marginLineX  = RULED_MARGIN_LINE_X;
    textStartX   = RULED_TEXT_START_X;
    textEndX     = RULED_TEXT_END_X;
    lineYPositions = [];
    for (let y = RULED_FIRST_LINE_Y; y < PAGE_HEIGHT - 20; y += lineSpacing) {
      lineYPositions.push(y);
    }
  }

  const rowCount = Math.max(lineYPositions.length - 1, 0);
  const safeHeight = lineSpacing - SAFE_ZONE_INSET * 2;
  const isRuled = settings.paperStyle === 'ruled' || settings.paperStyle === 'template' || !!settings.notebookImage;
  const baselineOffset = isRuled ? 0 : (settings.baselineOffsetPx ?? 2);

  const safeTop = (rowIndex: number): number => {
    const topLine = lineYPositions[rowIndex] ?? lineYPositions[lineYPositions.length - 1] + lineSpacing;
    return topLine + SAFE_ZONE_INSET;
  };

  const safeBottom = (rowIndex: number): number => {
    const bottomLine = lineYPositions[rowIndex + 1]
      ?? (lineYPositions[rowIndex] ?? lineYPositions[lineYPositions.length - 1] + lineSpacing) + lineSpacing;
    return bottomLine - SAFE_ZONE_INSET;
  };

  const rowBaseline = (rowIndex: number): number => {
    const st = safeTop(rowIndex);
    const sb = safeBottom(rowIndex);
    return Math.round(st + (sb - st) * 0.65) + baselineOffset;
  };

  return { lineYPositions, lineSpacing, marginLineX, textStartX, textEndX, rowCount, rowBaseline, safeTop, safeBottom, safeHeight };
}
