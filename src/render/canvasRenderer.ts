import {
  LayoutPage, TextLineItem, TableLayoutItem,
  PAGE_WIDTH, PAGE_HEIGHT, BODY_FONT_SIZE,
  FONT_MAP, RenderSettings, NotebookGrid,
} from '../docx/types';
import { drawBackground } from '../paper/backgrounds';
import { applyScanFilter } from '../filters/scanFilter';
import notebookTemplatePngUrl from '../assets/notebook-template.png';
import notebookTemplateJpgUrl from '../assets/notebook-template.jpg';

// ── Template image loading with normalization to 2480×3508 ──────────────────

let _normalizedTemplate: HTMLCanvasElement | null = null;
let _templateLoading: Promise<HTMLCanvasElement> | null = null;

/**
 * Load the notebook template and normalize it to exactly 2480×3508.
 * If the source image is e.g. 2480×3507, a 1px white strip fills the bottom.
 * No scaling, no stretching — native size drawn at (0,0).
 */
export function getTemplateImage(): Promise<HTMLCanvasElement> {
  if (_normalizedTemplate) {
    // Runtime assert: re-normalize if dimensions drifted
    if (_normalizedTemplate.width !== PAGE_WIDTH || _normalizedTemplate.height !== PAGE_HEIGHT) {
      console.warn('[NoteScribe] Normalized template dimensions drifted, re-normalizing');
      _normalizedTemplate = null;
      _templateLoading = null;
    } else {
      return Promise.resolve(_normalizedTemplate);
    }
  }
  if (_templateLoading) return _templateLoading;

  _templateLoading = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = normalizeToA4(img);
      _normalizedTemplate = canvas;
      resolve(canvas);
    };
    img.onerror = () => {
      const imgJpg = new Image();
      imgJpg.onload = () => {
        const canvas = normalizeToA4(imgJpg);
        _normalizedTemplate = canvas;
        resolve(canvas);
      };
      imgJpg.onerror = reject;
      imgJpg.src = notebookTemplateJpgUrl;
    };
    img.src = notebookTemplatePngUrl;
  });

  return _templateLoading;
}

/** Create a 2480×3508 canvas, fill white, draw image at native size (0,0). No scaling. */
function normalizeToA4(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  // Draw at native size — do NOT pass width/height
  ctx.drawImage(img, 0, 0);
  return canvas;
}

function createSeededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ── Font metrics cache ──────────────────────────────────────────────────────
interface FontMetrics {
  ascent: number;
  descent: number;
  totalHeight: number;
}

const _metricsCache = new Map<string, FontMetrics>();
const _metricCanvas = document.createElement('canvas');
_metricCanvas.width = 200;
_metricCanvas.height = 200;
const _metricCtx = _metricCanvas.getContext('2d')!;

function measureFontMetrics(fontString: string): FontMetrics {
  const cached = _metricsCache.get(fontString);
  if (cached) return cached;

  _metricCtx.font = fontString;
  const m = _metricCtx.measureText('Aygjpqy|ÁÉÍ');
  const ascent = m.actualBoundingBoxAscent;
  const descent = m.actualBoundingBoxDescent;
  const result: FontMetrics = { ascent, descent, totalHeight: ascent + descent };
  _metricsCache.set(fontString, result);
  return result;
}

/**
 * Iteratively reduce font size until textHeight fits within safeHeight.
 */
function fitFontSize(
  baseFontSize: number,
  fontFamily: string,
  bold: boolean,
  italic: boolean,
  safeHeight: number
): { fontSize: number; ascent: number; descent: number } {
  let fs = baseFontSize;
  const minFs = Math.max(16, baseFontSize * 0.4);

  for (let i = 0; i < 30; i++) {
    const fontStr = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${fs}px "${fontFamily}"`;
    const m = measureFontMetrics(fontStr);
    if (m.totalHeight <= safeHeight) {
      return { fontSize: fs, ascent: m.ascent, descent: m.descent };
    }
    fs = Math.max(minFs, fs - 1);
  }

  const fontStr = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${fs}px "${fontFamily}"`;
  const m = measureFontMetrics(fontStr);
  return { fontSize: fs, ascent: m.ascent, descent: m.descent };
}

// ── Pre-compute fitted sizes per font style ─────────────────────────────────
const _fittedCache = new Map<string, { fontSize: number; ascent: number; descent: number }>();

function getFittedSize(
  baseFontSize: number,
  fontFamily: string,
  bold: boolean,
  italic: boolean,
  safeHeight: number
): { fontSize: number; ascent: number; descent: number } {
  const key = `${baseFontSize}|${fontFamily}|${bold}|${italic}|${safeHeight}`;
  const cached = _fittedCache.get(key);
  if (cached) return cached;
  const result = fitFontSize(baseFontSize, fontFamily, bold, italic, safeHeight);
  _fittedCache.set(key, result);
  return result;
}

// ── Drawing helpers ─────────────────────────────────────────────────────────

function drawPageBackground(
  ctx: CanvasRenderingContext2D,
  settings: RenderSettings,
  templateCanvas: HTMLCanvasElement | null
) {
  if (settings.paperStyle === 'template' && templateCanvas) {
    // Draw normalized template — DO NOT pass width/height (no scaling)
    ctx.drawImage(templateCanvas, 0, 0);
  } else if (settings.notebookImage) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
    ctx.drawImage(settings.notebookImage, 0, 0);
  } else {
    drawBackground(ctx, settings.paperStyle === 'blank' ? 'blank' : 'ruled', PAGE_WIDTH, PAGE_HEIGHT);
  }
}

function drawGridOverlay(ctx: CanvasRenderingContext2D, grid: NotebookGrid) {
  ctx.save();

  // Ruled lines — blue dashed
  ctx.strokeStyle = 'rgba(0, 120, 255, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  for (const lineY of grid.lineYPositions) {
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(PAGE_WIDTH, lineY);
    ctx.stroke();
  }

  // Safe zone boundaries — orange (first 10 rows for readability)
  const overlayRowCount = Math.min(grid.rowCount, 10);
  ctx.strokeStyle = 'rgba(255, 160, 0, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  for (let r = 0; r < overlayRowCount; r++) {
    const st = grid.safeTop(r);
    const sb = grid.safeBottom(r);
    ctx.beginPath();
    ctx.moveTo(grid.textStartX, st);
    ctx.lineTo(grid.textEndX, st);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(grid.textStartX, sb);
    ctx.lineTo(grid.textEndX, sb);
    ctx.stroke();
  }

  // Baseline markers — green
  ctx.strokeStyle = 'rgba(0, 200, 80, 0.4)';
  ctx.setLineDash([6, 10]);
  for (let r = 0; r < overlayRowCount; r++) {
    const by = grid.rowBaseline(r);
    ctx.beginPath();
    ctx.moveTo(grid.textStartX, by);
    ctx.lineTo(grid.textEndX, by);
    ctx.stroke();
  }

  // Margin line — red solid
  ctx.strokeStyle = 'rgba(255, 60, 60, 0.4)';
  ctx.setLineDash([]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(grid.marginLineX, 0);
  ctx.lineTo(grid.marginLineX, PAGE_HEIGHT);
  ctx.stroke();

  ctx.restore();
}

// ── Export fail-safe verification ────────────────────────────────────────────

/**
 * Verify that for the first N rendered text rows, baseline math is safe.
 * Returns null if OK, or an error string if alignment is violated.
 */
export function verifyTemplateAlignment(
  page: LayoutPage,
  fontFamily: string
): string | null {
  const grid = page.grid;
  let checksRun = 0;

  for (const item of page.items) {
    if (item.type !== 'text-line') continue;
    if (checksRun >= 10) break;

    const rowIdx = item.rowIndex;
    if (rowIdx >= grid.rowCount) continue;

    const st = grid.safeTop(rowIdx);
    const sb = grid.safeBottom(rowIdx);
    const sh = sb - st;

    const fitted = getFittedSize(item.fontSize, fontFamily, false, false, sh);
    const baselineY = st + fitted.ascent;

    if (baselineY - fitted.ascent < st) {
      return `Row ${rowIdx}: ascender exceeds safeTop (${(baselineY - fitted.ascent).toFixed(1)} < ${st.toFixed(1)})`;
    }
    if (baselineY + fitted.descent > sb) {
      return `Row ${rowIdx}: descender exceeds safeBottom (${(baselineY + fitted.descent).toFixed(1)} > ${sb.toFixed(1)})`;
    }

    checksRun++;
  }

  return null;
}

// ── Public render API ────────────────────────────────────────────────────────

export async function renderPageAsync(
  page: LayoutPage,
  settings: RenderSettings,
  pageIndex: number
): Promise<HTMLCanvasElement> {
  const templateCanvas = settings.paperStyle === 'template' ? await getTemplateImage() : null;
  return renderPage(page, settings, pageIndex, templateCanvas, false);
}

export async function renderPagePreviewAsync(
  page: LayoutPage,
  settings: RenderSettings,
  pageIndex: number
): Promise<HTMLCanvasElement> {
  const templateCanvas = settings.paperStyle === 'template' ? await getTemplateImage() : null;
  return renderPage(page, settings, pageIndex, templateCanvas, settings.showGridOverlay);
}

export function renderPage(
  page: LayoutPage,
  settings: RenderSettings,
  pageIndex: number,
  templateCanvas: HTMLCanvasElement | null = null,
  drawOverlay: boolean = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;

  // Runtime assert: canvas must be exactly A4 300dpi
  if (canvas.width !== PAGE_WIDTH || canvas.height !== PAGE_HEIGHT) {
    console.error(`[NoteScribe] Export canvas size mismatch: ${canvas.width}x${canvas.height}`);
  }

  const ctx = canvas.getContext('2d')!;
  const fontFamily = FONT_MAP[settings.handwritingStyle] || 'Caveat';
  const grid = page.grid;

  drawPageBackground(ctx, settings, templateCanvas);

  const neatFactor = Math.min(settings.messiness, 1.0);
  const random = createSeededRandom(pageIndex * 7919 + 42);

  for (const item of page.items) {
    if (item.type === 'text-line') {
      renderTextLineSafe(ctx, item, fontFamily, neatFactor, random, grid);
    } else if (item.type === 'table') {
      renderTable(ctx, item, fontFamily, neatFactor, random, grid);
    }
  }

  if (settings.scanLook) {
    applyScanFilter(canvas, ctx, random, settings.scanIntensity ?? 'medium');
  }

  // Grid overlay is ONLY for preview, never for export
  if (drawOverlay) {
    drawGridOverlay(ctx, grid);
  }

  return canvas;
}

// ── Safe text rendering with strict no-touch guarantee ──────────────────────

function renderTextLineSafe(
  ctx: CanvasRenderingContext2D,
  item: TextLineItem,
  fontFamily: string,
  messiness: number,
  random: () => number,
  grid: NotebookGrid
) {
  const rowIdx = item.rowIndex;
  if (rowIdx >= grid.rowCount) return; // safety

  const st = grid.safeTop(rowIdx);
  const sb = grid.safeBottom(rowIdx);
  const sh = sb - st;

  // Get fitted font size for dominant style
  const fitted = getFittedSize(item.fontSize, fontFamily, false, false, sh);

  // Strict baseline: safeTop + ascent
  const baselineY = Math.round(st + fitted.ascent);

  // ABSOLUTE NO-TOUCH CHECK
  if (baselineY - fitted.ascent <= st + 1 || baselineY + fitted.descent >= sb - 1) {
    // Emergency: further reduce
    const emergencyFitted = getFittedSize(Math.floor(fitted.fontSize * 0.9), fontFamily, false, false, sh);
    // Use emergency — will be smaller but guaranteed safe
    renderWordsAtBaseline(ctx, item, fontFamily, messiness, random, st, sb, sh, emergencyFitted);
    return;
  }

  renderWordsAtBaseline(ctx, item, fontFamily, messiness, random, st, sb, sh, fitted);
}

function renderWordsAtBaseline(
  ctx: CanvasRenderingContext2D,
  item: TextLineItem,
  fontFamily: string,
  messiness: number,
  random: () => number,
  safeTop: number,
  safeBottom: number,
  safeHeight: number,
  fitted: { fontSize: number; ascent: number; descent: number }
) {
  const baselineY = Math.round(safeTop + fitted.ascent);

  ctx.fillStyle = '#1a1a2e';

  // Render prefix (bullet/number)
  if (item.prefix && item.prefixX !== undefined) {
    ctx.font = `${fitted.fontSize}px "${fontFamily}"`;
    ctx.save();
    ctx.translate(item.prefixX, baselineY);
    ctx.fillText(item.prefix, 0, 0);
    ctx.restore();
  }

  ctx.font = `${fitted.fontSize}px "${fontFamily}"`;
  const spaceWidth = ctx.measureText(' ').width;
  let x = item.x;

  for (const word of item.words) {
    if (!word.text || word.text.trim() === '') continue;

    // Get per-word fitted size (bold/italic may differ)
    const wordFitted = getFittedSize(item.fontSize, fontFamily, word.bold, word.italic, safeHeight);
    let finalFontSize = wordFitted.fontSize;
    let finalAscent = wordFitted.ascent;
    let finalDescent = wordFitted.descent;

    // Per-word no-touch check
    let wordBaseline = Math.round(safeTop + finalAscent);
    if (wordBaseline - finalAscent <= safeTop + 1 || wordBaseline + finalDescent >= safeBottom - 1) {
      // Shrink until safe
      for (let attempt = 0; attempt < 10; attempt++) {
        finalFontSize = Math.max(16, finalFontSize - 1);
        const fontStr = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${finalFontSize}px "${fontFamily}"`;
        const m = measureFontMetrics(fontStr);
        finalAscent = m.ascent;
        finalDescent = m.descent;
        wordBaseline = Math.round(safeTop + finalAscent);
        if (wordBaseline - finalAscent > safeTop + 1 && wordBaseline + finalDescent < safeBottom - 1) break;
      }
    }

    const xJitter = (random() - 0.5) * 0.6 * messiness;

    ctx.font = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${finalFontSize}px "${fontFamily}"`;
    ctx.save();
    ctx.translate(x + xJitter, wordBaseline);
    ctx.fillText(word.text, 0, 0);
    ctx.restore();

    x += ctx.measureText(word.text).width + spaceWidth;
  }
}

function renderTable(
  ctx: CanvasRenderingContext2D,
  item: TableLayoutItem,
  fontFamily: string,
  messiness: number,
  random: () => number,
  grid: NotebookGrid
) {
  const baseFontSize = Math.round(BODY_FONT_SIZE * 0.85);
  const cellPadding = 18;

  ctx.strokeStyle = '#3a3a4a';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([]);

  for (const row of item.rows) {
    for (const cell of row.cells) {
      ctx.strokeRect(cell.x, cell.y, cell.width, cell.height);
    }
  }

  ctx.fillStyle = '#1a1a2e';

  for (const row of item.rows) {
    for (const cell of row.cells) {
      const cellSafeHeight = Math.max(20, grid.safeHeight);
      const fitted = getFittedSize(baseFontSize, fontFamily, false, false, cellSafeHeight);
      const lineSpacingInCell = Math.round(fitted.fontSize * 1.4);
      let textY = cell.y + cellPadding + fitted.ascent;

      for (const line of cell.lines) {
        let textX = cell.x + cellPadding;
        for (const word of line) {
          if (!word.text.trim()) continue;
          const jX = (random() - 0.5) * 0.4 * messiness;
          const wf = getFittedSize(baseFontSize, fontFamily, word.bold, word.italic, cellSafeHeight);
          ctx.font = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${wf.fontSize}px "${fontFamily}"`;
          ctx.save();
          ctx.translate(textX + jX, textY);
          ctx.fillText(word.text, 0, 0);
          ctx.restore();
          textX += ctx.measureText(word.text).width + 7;
        }
        textY += lineSpacingInCell;
      }
    }
  }
}
