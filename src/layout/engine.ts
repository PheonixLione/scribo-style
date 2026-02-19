import {
  DocBlock, InlineRun, LayoutWord, TextLineItem, TableLayoutItem,
  TableLayoutRow, TableLayoutCell, PageItem, LayoutPage,
  PAGE_HEIGHT, MARGIN_LEFT, MARGIN_TOP, MARGIN_BOTTOM,
  CONTENT_WIDTH, BODY_FONT_SIZE, LINE_HEIGHT_FACTOR, BODY_LINE_HEIGHT,
  FONT_MAP, HEADING_SIZES, HEADING_SPACE_BEFORE, HEADING_SPACE_AFTER,
} from '../docx/types';
import { loadHandwritingFonts, isFontAvailable } from '../lib/fontLoader';

// Shared off-screen measurement canvas
const measureCanvas = document.createElement('canvas');
measureCanvas.width = 4;
measureCanvas.height = 4;
const measureCtx = measureCanvas.getContext('2d')!;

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
  forceBold: boolean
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

  const lines: LayoutWord[][] = [];
  let currentLine: LayoutWord[] = [];
  let currentWidth = 0;

  measureCtx.font = `${forceBold ? 'bold ' : ''}${fontSize}px "${fontFamily}"`;
  const spaceWidth = measureCtx.measureText(' ').width;

  for (const word of allWords) {
    if (word.text === '\n') {
      lines.push(currentLine.length > 0 ? currentLine : [{ text: '', bold: false, italic: false }]);
      currentLine = [];
      currentWidth = 0;
      continue;
    }

    const wordWidth = measureWord(word.text, fontSize, fontFamily, word.bold, word.italic);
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
  handwritingStyle: number
): Promise<LayoutResult> {
  const requestedFamily = FONT_MAP[handwritingStyle] || 'Caveat';
  const fontWarnings: string[] = [];

  // Load fonts with graceful fallback
  const failedFonts = await loadHandwritingFonts(handwritingStyle);
  let fontFamily = requestedFamily;

  if (failedFonts.has(requestedFamily) || !isFontAvailable(requestedFamily)) {
    fontFamily = 'Caveat'; // first fallback
    if (!isFontAvailable('Caveat')) {
      fontFamily = 'cursive'; // system fallback
    }
    fontWarnings.push(
      `Font "${requestedFamily}" could not be loaded. Using "${fontFamily}" as fallback.`
    );
  }

  const pages: LayoutPage[] = [];
  let items: PageItem[] = [];
  let cursorY = MARGIN_TOP;
  const pageBottom = PAGE_HEIGHT - MARGIN_BOTTOM;

  function newPage() {
    pages.push({ items });
    items = [];
    cursorY = MARGIN_TOP;
  }

  function ensureSpace(height: number) {
    if (cursorY + height > pageBottom && items.length > 0) newPage();
  }

  for (const block of blocks) {
    if (block.type === 'page-break') { newPage(); continue; }

    if (block.type === 'empty-line') {
      cursorY += BODY_LINE_HEIGHT * 0.5;
      if (cursorY > pageBottom) newPage();
      continue;
    }

    if (block.type === 'heading') {
      const level = block.level || 1;
      const fontSize = HEADING_SIZES[level] || BODY_FONT_SIZE;
      const lineHeight = Math.round(fontSize * LINE_HEIGHT_FACTOR);
      cursorY += HEADING_SPACE_BEFORE[level] || 40;
      ensureSpace(lineHeight);
      const lines = wrapToLines(block.runs, CONTENT_WIDTH, fontSize, fontFamily, true);
      for (const line of lines) {
        ensureSpace(lineHeight);
        items.push({
          type: 'text-line',
          x: MARGIN_LEFT,
          y: cursorY + fontSize,
          words: line,
          fontSize,
        } as TextLineItem);
        cursorY += lineHeight;
      }
      cursorY += HEADING_SPACE_AFTER[level] || 20;
      continue;
    }

    if (block.type === 'paragraph') {
      const lines = wrapToLines(block.runs, CONTENT_WIDTH, BODY_FONT_SIZE, fontFamily, false);
      for (const line of lines) {
        ensureSpace(BODY_LINE_HEIGHT);
        items.push({
          type: 'text-line',
          x: MARGIN_LEFT,
          y: cursorY + BODY_FONT_SIZE,
          words: line,
          fontSize: BODY_FONT_SIZE,
        } as TextLineItem);
        cursorY += BODY_LINE_HEIGHT;
      }
      cursorY += 25;
      continue;
    }

    if (block.type === 'list-item') {
      const level = block.level || 0;
      const indent = level * 80;
      const bulletSpace = 80;
      const availWidth = CONTENT_WIDTH - indent - bulletSpace;
      const prefix = block.listType === 'numbered' ? `${block.listIndex}. ` : '• ';
      const lines = wrapToLines(block.runs, availWidth, BODY_FONT_SIZE, fontFamily, false);
      for (let i = 0; i < lines.length; i++) {
        ensureSpace(BODY_LINE_HEIGHT);
        items.push({
          type: 'text-line',
          x: MARGIN_LEFT + indent + bulletSpace,
          y: cursorY + BODY_FONT_SIZE,
          words: lines[i],
          fontSize: BODY_FONT_SIZE,
          prefix: i === 0 ? prefix : undefined,
          prefixX: MARGIN_LEFT + indent,
        } as TextLineItem);
        cursorY += BODY_LINE_HEIGHT;
      }
      cursorY += 10;
      continue;
    }

    if (block.type === 'table' && block.tableData) {
      const tbl = layoutTable(block.tableData, MARGIN_LEFT, cursorY, CONTENT_WIDTH, fontFamily);
      if (cursorY + tbl.totalHeight > pageBottom && items.length > 0) {
        newPage();
        const t2 = layoutTable(block.tableData, MARGIN_LEFT, cursorY, CONTENT_WIDTH, fontFamily);
        items.push(t2);
        cursorY += t2.totalHeight + 20;
      } else {
        items.push(tbl);
        cursorY += tbl.totalHeight + 20;
      }
      continue;
    }
  }

  if (items.length > 0) pages.push({ items });
  if (pages.length === 0) pages.push({ items: [] });

  return { pages, fontWarnings };
}

function layoutTable(
  tableData: any,
  startX: number,
  startY: number,
  maxWidth: number,
  fontFamily: string
): TableLayoutItem {
  const numCols = Math.max(...tableData.rows.map((r: any) => r.cells.length), 1);
  const colWidth = maxWidth / numCols;
  const cellPadding = 20;
  const fontSize = Math.round(BODY_FONT_SIZE * 0.8);
  const lineHeight = Math.round(fontSize * LINE_HEIGHT_FACTOR);

  const rows: TableLayoutRow[] = [];
  let y = startY;

  for (const row of tableData.rows) {
    let maxH = lineHeight + cellPadding * 2;
    const cells: TableLayoutCell[] = [];

    for (let c = 0; c < row.cells.length; c++) {
      const cell = row.cells[c];
      const cellX = startX + c * colWidth;
      const contentWidth = colWidth - cellPadding * 2;
      const lines = wrapToLines(
        cell.runs,
        Math.max(contentWidth, 50),
        fontSize,
        fontFamily,
        false
      );
      const h = Math.max(lines.length, 1) * lineHeight + cellPadding * 2;
      maxH = Math.max(maxH, h);
      cells.push({ x: cellX, y, width: colWidth, height: 0, lines });
    }

    for (const cell of cells) cell.height = maxH;
    rows.push({ cells, y, height: maxH });
    y += maxH;
  }

  return {
    type: 'table',
    x: startX,
    y: startY,
    rows,
    colWidths: Array(numCols).fill(colWidth),
    totalHeight: y - startY,
    totalWidth: maxWidth,
  };
}
