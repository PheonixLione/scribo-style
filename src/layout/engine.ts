import {
  DocBlock, InlineRun, LayoutWord, TextLineItem, TableLayoutItem,
  TableLayoutRow, TableLayoutCell, PageItem, LayoutPage,
  PAGE_HEIGHT, BODY_FONT_SIZE, HEADING_SIZES,
  FONT_MAP, NotebookGrid, RenderSettings, buildNotebookGrid,
} from '../docx/types';
import { loadHandwritingFonts, isFontAvailable } from '../lib/fontLoader';

const measureCanvas = document.createElement('canvas');
measureCanvas.width = 4;
measureCanvas.height = 4;
const measureCtx = measureCanvas.getContext('2d')!;

interface FontMetrics {
  ascent: number;
  descent: number;
  totalHeight: number;
}

const _metricsCache = new Map<string, FontMetrics>();

function measureFontMetrics(fontString: string): FontMetrics {
  const cached = _metricsCache.get(fontString);
  if (cached) return cached;
  measureCtx.font = fontString;
  const m = measureCtx.measureText('Aygjpqy|');
  const result: FontMetrics = {
    ascent: m.actualBoundingBoxAscent,
    descent: m.actualBoundingBoxDescent,
    totalHeight: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
  };
  _metricsCache.set(fontString, result);
  return result;
}

function fitFontSize(
  baseFontSize: number,
  fontFamily: string,
  bold: boolean,
  italic: boolean,
  safeHeight: number
): number {
  let fs = baseFontSize;
  const minFs = Math.max(20, baseFontSize * 0.5);
  for (let i = 0; i < 15; i++) {
    const fontStr = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${fs}px "${fontFamily}"`;
    const m = measureFontMetrics(fontStr);
    if (m.totalHeight <= safeHeight) return fs;
    fs = Math.max(minFs, fs - 2);
  }
  return fs;
}

const _fittedCache = new Map<string, number>();

function getFittedFontSize(
  baseFontSize: number,
  fontFamily: string,
  bold: boolean,
  italic: boolean,
  safeHeight: number
): number {
  const key = `${baseFontSize}|${fontFamily}|${bold}|${italic}|${safeHeight}`;
  const cached = _fittedCache.get(key);
  if (cached !== undefined) return cached;
  const result = fitFontSize(baseFontSize, fontFamily, bold, italic, safeHeight);
  _fittedCache.set(key, result);
  return result;
}

function measureWord(
  text: string,
  fontSize: number,
  fontFamily: string,
  bold: boolean,
  italic: boolean
): number {
  measureCtx.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${fontSize}px "${fontFamily}"`;
  return measureCtx.measureText(text).width;
}

function wrapToLines(
  runs: InlineRun[],
  maxWidth: number,
  fontSize: number,
  fontFamily: string,
  forceBold: boolean,
  safeHeight?: number
): LayoutWord[][] {
  const allWords: LayoutWord[] = [];

  for (const run of runs) {
    if (!run.text || run.text === '\f') continue;
    const segments = run.text.split(/\n/);
    for (let s = 0; s < segments.length; s++) {
      if (s > 0) allWords.push({ text: '\n', bold: false, italic: false });
      for (const w of segments[s].split(/\s+/).filter(Boolean)) {
        allWords.push({ text: w, bold: run.bold || forceBold, italic: run.italic });
      }
    }
  }

  if (allWords.length === 0) return [];

  const effectiveFontSize = safeHeight
    ? getFittedFontSize(fontSize, fontFamily, forceBold, false, safeHeight)
    : fontSize;

  const lines: LayoutWord[][] = [];
  let currentLine: LayoutWord[] = [];
  let currentWidth = 0;

  measureCtx.font = `${forceBold ? 'bold ' : ''}${effectiveFontSize}px "${fontFamily}"`;
  const spaceWidth = measureCtx.measureText(' ').width;

  for (const word of allWords) {
    if (word.text === '\n') {
      lines.push(currentLine.length > 0 ? currentLine : [{ text: '', bold: false, italic: false }]);
      currentLine = [];
      currentWidth = 0;
      continue;
    }

    const wordFontSize = safeHeight
      ? getFittedFontSize(fontSize, fontFamily, word.bold || forceBold, word.italic, safeHeight)
      : fontSize;
    const wordWidth = measureWord(word.text, wordFontSize, fontFamily, word.bold || forceBold, word.italic);
    const needed = currentLine.length > 0 ? spaceWidth + wordWidth : wordWidth;

    if (currentWidth + needed > maxWidth && currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = [word];
      currentWidth = wordWidth;
    } else {
      currentLine.push(word);
      currentWidth += needed;
    }
  }

  if (currentLine.length > 0) lines.push(currentLine);
  return lines;
}

export interface LayoutResult {
  pages: LayoutPage[];
  fontWarnings: string[];
}

export async function layoutPages(
  blocks: DocBlock[],
  settings: RenderSettings
): Promise<LayoutResult> {
  const requestedFamily = FONT_MAP[settings.handwritingStyle] || 'Caveat';
  const fontWarnings: string[] = [];

  // Load fonts with graceful fallback
  const failedFonts = await loadHandwritingFonts(settings.handwritingStyle);
  let fontFamily = requestedFamily;

  if (failedFonts.has(requestedFamily) || !isFontAvailable(requestedFamily)) {
    fontFamily = 'Caveat';
    if (!isFontAvailable('Caveat')) fontFamily = 'cursive';
    fontWarnings.push(
      `Font "${requestedFamily}" could not be loaded. Using "${fontFamily}" as fallback.`
    );
  }

  // Build the notebook grid for this page template
  const grid = buildNotebookGrid(settings);
  const contentWidth = grid.textEndX - grid.textStartX;

  const pages: LayoutPage[] = [];
  let items: PageItem[] = [];

  // Current row index (0-based) within the notebook grid
  let rowIndex = 0;

  function newPage() {
    pages.push({ items, grid });
    items = [];
    rowIndex = 0;
  }

  /** Advance rowIndex by `n` rows. If we exceed available rows, start new page. */
  function advanceRows(n: number) {
    rowIndex += n;
    if (rowIndex >= grid.rowCount && items.length > 0) newPage();
  }

  /** Ensure there are at least `n` rows remaining on the current page. */
  function ensureRows(n: number) {
    if (rowIndex + n > grid.rowCount && items.length > 0) newPage();
  }

  for (const block of blocks) {
    // ── Explicit page break ─────────────────────────────────────────────────
    if (block.type === 'page-break') { newPage(); continue; }

    // ── Empty line = skip one notebook row ─────────────────────────────────
    if (block.type === 'empty-line') {
      advanceRows(1);
      continue;
    }

    // ── Heading ─────────────────────────────────────────────────────────────
    if (block.type === 'heading') {
      const level = block.level || 1;
      const fontSize = HEADING_SIZES[level] || BODY_FONT_SIZE;

      // How many notebook rows does this font size need?
      // Heading rows: H1=2 rows, H2=1 row, H3=1 row (font is larger, uses up more space)
      const rowsPerLine = level === 1 ? 2 : 1;

      // Space before heading = skip 1 row (paragraph gap)
      advanceRows(1);

      const lines = wrapToLines(block.runs, contentWidth, fontSize, fontFamily, true, grid.safeHeight);
      for (const line of lines) {
        ensureRows(rowsPerLine);
        const baselineY = grid.rowBaseline(rowIndex + (rowsPerLine === 2 ? 1 : 0));
        items.push({
          type: 'text-line',
          x: grid.textStartX,
          y: baselineY,
          words: line,
          fontSize,
          rowIndex,
        } as TextLineItem);
        advanceRows(rowsPerLine);
      }
      // Space after heading = skip 1 row
      advanceRows(1);
      continue;
    }

    // ── Paragraph ───────────────────────────────────────────────────────────
    if (block.type === 'paragraph') {
      const lines = wrapToLines(block.runs, contentWidth, BODY_FONT_SIZE, fontFamily, false, grid.safeHeight);
      for (const line of lines) {
        ensureRows(1);
        items.push({
          type: 'text-line',
          x: grid.textStartX,
          y: grid.rowBaseline(rowIndex),
          words: line,
          fontSize: BODY_FONT_SIZE,
          rowIndex,
        } as TextLineItem);
        advanceRows(1);
      }
      advanceRows(1);
      continue;
    }

    // ── List item ───────────────────────────────────────────────────────────
    if (block.type === 'list-item') {
      const level = block.level || 0;
      const indent = level * 100;
      const bulletColWidth = 80;
      const availWidth = contentWidth - indent - bulletColWidth;
      const prefix = block.listType === 'numbered' ? `${block.listIndex}. ` : '• ';
      const lines = wrapToLines(block.runs, Math.max(availWidth, 100), BODY_FONT_SIZE, fontFamily, false, grid.safeHeight);

      for (let i = 0; i < lines.length; i++) {
        ensureRows(1);
        items.push({
          type: 'text-line',
          x: grid.textStartX + indent + bulletColWidth,
          y: grid.rowBaseline(rowIndex),
          words: lines[i],
          fontSize: BODY_FONT_SIZE,
          rowIndex,
          prefix: i === 0 ? prefix : undefined,
          prefixX: grid.textStartX + indent,
        } as TextLineItem);
        advanceRows(1);
      }
      // Small gap after list item (half row — stay on next row anyway)
      continue;
    }

    // ── Table ───────────────────────────────────────────────────────────────
    if (block.type === 'table' && block.tableData) {
      const tbl = layoutTable(block.tableData, grid, rowIndex, contentWidth, fontFamily);

      // Check if whole table fits; if not, start new page
      if (rowIndex + tbl.rowsUsed > grid.rowCount && items.length > 0) {
        newPage();
        const t2 = layoutTable(block.tableData, grid, rowIndex, contentWidth, fontFamily);
        items.push(t2.item);
        rowIndex = t2.rowsUsed;
      } else {
        items.push(tbl.item);
        rowIndex = tbl.rowsUsed;
      }
      // Gap after table
      advanceRows(1);
      continue;
    }
  }

  if (items.length > 0) pages.push({ items, grid });
  if (pages.length === 0) pages.push({ items: [], grid });

  return { pages, fontWarnings };
}

interface TableResult {
  item: TableLayoutItem;
  rowsUsed: number;
}

function layoutTable(
  tableData: any,
  grid: NotebookGrid,
  startRowIndex: number,
  maxWidth: number,
  fontFamily: string
): TableResult {
  const numCols = Math.max(...tableData.rows.map((r: any) => r.cells.length), 1);
  const colWidth = maxWidth / numCols;
  const cellPadding = 18;
  const fontSize = Math.round(BODY_FONT_SIZE * 0.85);

  // Each table row height snaps to notebook rows
  // Minimum 1 notebook row per table row; more if text wraps
  const rows: TableLayoutRow[] = [];
  let currentRowIndex = startRowIndex;

  for (const row of tableData.rows) {
    const cells: TableLayoutCell[] = [];
    let maxTextRows = 1; // minimum 1 notebook row

    // First pass: measure how many text lines each cell needs
    for (let c = 0; c < row.cells.length; c++) {
      const cell = row.cells[c];
      const contentWidth = colWidth - cellPadding * 2;
      const lines = wrapToLines(
        cell.runs,
        Math.max(contentWidth, 50),
        fontSize,
        fontFamily,
        false,
        grid.safeHeight
      );
      maxTextRows = Math.max(maxTextRows, lines.length);
    }

    // Snap row height to notebook rows
    // Each text line needs 1 notebook row + cellPadding on top and bottom
    const notebookRowsNeeded = maxTextRows + 1; // +1 for padding headroom
    const rowTopY    = grid.rowBaseline(currentRowIndex) - Math.round(grid.lineSpacing * 0.5);
    const rowBottomY = grid.rowBaseline(currentRowIndex + notebookRowsNeeded - 1) + Math.round(grid.lineSpacing * 0.45);
    const rowHeight  = rowBottomY - rowTopY;
    const rowY       = rowTopY;

    // Second pass: build cells
    for (let c = 0; c < row.cells.length; c++) {
      const cell = row.cells[c];
      const cellX = grid.textStartX + c * colWidth;
      const contentWidth = colWidth - cellPadding * 2;
      const lines = wrapToLines(
        cell.runs,
        Math.max(contentWidth, 50),
        fontSize,
        fontFamily,
        false,
        grid.safeHeight
      );
      cells.push({ x: cellX, y: rowY, width: colWidth, height: rowHeight, lines });
    }

    rows.push({ cells, y: rowY, height: rowHeight });
    currentRowIndex += notebookRowsNeeded;
  }

  const totalHeight = rows.length > 0
    ? (rows[rows.length - 1].y + rows[rows.length - 1].height) - rows[0].y
    : 0;

  return {
    item: {
      type: 'table',
      x: grid.textStartX,
      y: rows[0]?.y ?? grid.rowBaseline(startRowIndex),
      rows,
      colWidths: Array(numCols).fill(colWidth),
      totalHeight,
      totalWidth: maxWidth,
    },
    rowsUsed: currentRowIndex,
  };
}
