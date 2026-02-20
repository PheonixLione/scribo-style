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
}

export interface RenderSettings {
  paperStyle: 'blank' | 'ruled' | 'custom';
  handwritingStyle: number;
  messiness: number;
  scanLook: boolean;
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
  y: number;
  words: LayoutWord[];
  fontSize: number;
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
}

// ── Page dimensions ────────────────────────────────────────────────────────────
export const PAGE_WIDTH = 2480;
export const PAGE_HEIGHT = 3508;
export const MARGIN_LEFT = 360;  // 1.2 in @ 300 dpi
export const MARGIN_RIGHT = 240; // 0.8 in
export const MARGIN_TOP = 240;
export const MARGIN_BOTTOM = 240;
export const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT; // 1880
export const BODY_FONT_SIZE = 62; // ≈15 pt @ 300 dpi
export const LINE_HEIGHT_FACTOR = 1.35;
export const BODY_LINE_HEIGHT = Math.round(BODY_FONT_SIZE * LINE_HEIGHT_FACTOR); // 84

// ── Heading geometry ───────────────────────────────────────────────────────────
export const HEADING_SIZES: Record<number, number> = { 1: 84, 2: 74, 3: 68 };
export const HEADING_SPACE_BEFORE: Record<number, number> = { 1: 80, 2: 60, 3: 45 };
export const HEADING_SPACE_AFTER: Record<number, number> = { 1: 40, 2: 30, 3: 22 };

// ── Font maps – must match the Google Fonts loaded in index.html ────────────────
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
