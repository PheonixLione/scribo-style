import {
  LayoutPage, TextLineItem, TableLayoutItem,
  PAGE_WIDTH, PAGE_HEIGHT, BODY_FONT_SIZE,
  FONT_MAP, RenderSettings, NotebookGrid, INK_PRESETS,
} from '../docx/types';
import { drawBackground } from '../paper/backgrounds';
import { applyScanFilter } from '../filters/scanFilter';
import notebookTemplateUrl from '../assets/notebook-template.jpg';

// Preload the notebook template image once
let _templateImage: HTMLImageElement | null = null;
let _templateLoading: Promise<HTMLImageElement> | null = null;

export function getTemplateImage(): Promise<HTMLImageElement> {
  if (_templateImage) return Promise.resolve(_templateImage);
  if (_templateLoading) return _templateLoading;
  _templateLoading = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { _templateImage = img; resolve(img); };
    img.onerror = reject;
    img.src = notebookTemplateUrl;
  });
  return _templateLoading;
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

/** Measure actual ascent and descent for a given font string using Canvas TextMetrics. */
function measureFontMetrics(fontString: string): FontMetrics {
  const cached = _metricsCache.get(fontString);
  if (cached) return cached;

  _metricCtx.font = fontString;
  // Use a sample that includes descenders and ascenders
  const m = _metricCtx.measureText('Aygjpqy|ÁÉÍ');
  const ascent = m.actualBoundingBoxAscent;
  const descent = m.actualBoundingBoxDescent;
  const result: FontMetrics = { ascent, descent, totalHeight: ascent + descent };
  _metricsCache.set(fontString, result);
  return result;
}

/**
 * Compute the max font size that fits within safeHeight.
 * Returns { fontSize, ascent, descent }.
 */
function fitFontSize(
  baseFontSize: number,
  fontFamily: string,
  bold: boolean,
  italic: boolean,
  safeHeight: number
): { fontSize: number; ascent: number; descent: number } {
  let fs = baseFontSize;
  const minFs = Math.max(20, baseFontSize * 0.5);

  for (let i = 0; i < 15; i++) {
    const fontStr = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${fs}px "${fontFamily}"`;
    const m = measureFontMetrics(fontStr);
    if (m.totalHeight <= safeHeight) {
      return { fontSize: fs, ascent: m.ascent, descent: m.descent };
    }
    // Reduce by 2px each iteration
    fs = Math.max(minFs, fs - 2);
  }

  // Fallback: use minimum size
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
  templateImg: HTMLImageElement | null
) {
  if (settings.paperStyle === 'template' && templateImg) {
    ctx.drawImage(templateImg, 0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  } else if (settings.notebookImage) {
    ctx.drawImage(settings.notebookImage, 0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  } else {
    drawBackground(ctx, settings.paperStyle === 'blank' ? 'blank' : 'ruled', PAGE_WIDTH, PAGE_HEIGHT);
  }
}

function drawGridOverlay(ctx: CanvasRenderingContext2D, grid: NotebookGrid) {
  ctx.save();

  // Ruled lines — blue dashed
  ctx.strokeStyle = 'rgba(0, 120, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  for (const lineY of grid.lineYPositions) {
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(PAGE_WIDTH, lineY);
    ctx.stroke();
  }

  // Safe zone boundaries — faint orange
  ctx.strokeStyle = 'rgba(255, 160, 0, 0.15)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  for (let r = 0; r < grid.rowCount; r++) {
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

  // Row baselines — green dashed
  ctx.strokeStyle = 'rgba(0, 200, 80, 0.3)';
  ctx.setLineDash([6, 10]);
  for (let r = 0; r < grid.rowCount; r++) {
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

// ── Public render API ────────────────────────────────────────────────────────

export async function renderPageAsync(
  page: LayoutPage,
  settings: RenderSettings,
  pageIndex: number
): Promise<HTMLCanvasElement> {
  const templateImg = settings.paperStyle === 'template' ? await getTemplateImage() : null;
  return renderPage(page, settings, pageIndex, templateImg, false);
}

export async function renderPagePreviewAsync(
  page: LayoutPage,
  settings: RenderSettings,
  pageIndex: number
): Promise<HTMLCanvasElement> {
  const templateImg = settings.paperStyle === 'template' ? await getTemplateImage() : null;
  return renderPage(page, settings, pageIndex, templateImg, settings.showGridOverlay);
}

export function renderPage(
  page: LayoutPage,
  settings: RenderSettings,
  pageIndex: number,
  templateImg: HTMLImageElement | null = null,
  drawOverlay: boolean = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const fontFamily = FONT_MAP[settings.handwritingStyle] || 'Caveat';
  const grid = page.grid;

  drawPageBackground(ctx, settings, templateImg);

  const neatFactor = Math.min(settings.messiness, 1.0);
  const random = createSeededRandom(pageIndex * 7919 + 42);

  const ink = INK_PRESETS[settings.inkColor] ?? INK_PRESETS.dark;

  for (const item of page.items) {
    if (item.type === 'text-line') {
      renderTextLineSafe(ctx, item, fontFamily, neatFactor, random, grid, ink);
    } else if (item.type === 'table') {
      renderTable(ctx, item, fontFamily, neatFactor, random, grid, ink);
    }
  }

  if (settings.scanLook) {
    applyScanFilter(canvas, ctx, random, settings.scanIntensity ?? 'medium');
  }

  if (drawOverlay) {
    drawGridOverlay(ctx, grid);
  }

  return canvas;
}

// ── Safe text rendering with font metrics ───────────────────────────────────

interface InkRGB { r: number; g: number; b: number }

function renderTextLineSafe(
  ctx: CanvasRenderingContext2D,
  item: TextLineItem,
  fontFamily: string,
  messiness: number,
  random: () => number,
  grid: NotebookGrid,
  ink: InkRGB
) {
  const rowIdx = item.rowIndex;
  const st = grid.safeTop(rowIdx);
  const sb = grid.safeBottom(rowIdx);
  const sh = sb - st;

  const fitted = getFittedSize(item.fontSize, fontFamily, false, false, sh);
  const baselineY = Math.round(st + fitted.ascent);

  // Human factor: even at messiness=0 we apply a base level of imperfection
  // to make it look handwritten, not machine-generated
  const hf = 0.4 + messiness * 0.6;

  // Per-line drift: a gentle consistent drift that affects the whole line
  // simulating how a hand naturally drifts while writing across a page
  const lineDriftY = (random() - 0.5) * 2.0 * hf;
  const lineDriftAngle = (random() - 0.5) * 0.004 * hf;

  // Pen pressure simulation: varies across the line
  const pressureBase = 0.85 + random() * 0.15;

  if (item.prefix && item.prefixX !== undefined) {
    const prefixFitted = getFittedSize(item.fontSize, fontFamily, false, false, sh);
    ctx.font = `${prefixFitted.fontSize}px "${fontFamily}"`;
    ctx.fillStyle = `rgb(${ink.r},${ink.g},${ink.b})`;
    ctx.save();
    ctx.translate(item.prefixX, baselineY + lineDriftY);
    ctx.fillText(item.prefix, 0, 0);
    ctx.restore();
  }

  ctx.font = `${fitted.fontSize}px "${fontFamily}"`;
  const spaceWidth = ctx.measureText(' ').width;
  let x = item.x;

  for (const word of item.words) {
    if (!word.text || word.text.trim() === '') continue;

    const wordFitted = getFittedSize(item.fontSize, fontFamily, word.bold, word.italic, sh);
    const wordFontStr = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${wordFitted.fontSize}px "${fontFamily}"`;

    const wordMetrics = measureFontMetrics(wordFontStr);
    let finalFontSize = wordFitted.fontSize;
    let finalAscent = wordMetrics.ascent;

    if (wordMetrics.totalHeight > sh) {
      const scale = sh / wordMetrics.totalHeight;
      finalFontSize = Math.floor(finalFontSize * scale);
      const recheck = measureFontMetrics(`${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${finalFontSize}px "${fontFamily}"`);
      finalAscent = recheck.ascent;
    }

    // Per-word size variation: subtle, like real handwriting where letter
    // sizes vary naturally
    const sizeVar = Math.round((random() - 0.5) * 3 * hf);
    let useFontSize = Math.max(finalFontSize - 2, Math.min(finalFontSize + 2, finalFontSize + sizeVar));
    const checkStr = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${useFontSize}px "${fontFamily}"`;
    const checkMetrics = measureFontMetrics(checkStr);
    let useAscent = checkMetrics.ascent;
    if (checkMetrics.totalHeight > sh) {
      useFontSize = finalFontSize;
      useAscent = finalAscent;
    }

    const wordBaseline = Math.round(st + useAscent);

    // Progressive drift across the line: text naturally drifts up or down
    const progressiveDrift = lineDriftAngle * (x - item.x);

    // Per-word jitter
    const xJitter = (random() - 0.5) * 2.0 * hf;
    const yJitter = (random() - 0.5) * 2.5 * hf + lineDriftY + progressiveDrift;
    const rotation = (random() - 0.5) * 0.018 * hf + lineDriftAngle * 0.3;

    // Ink variation: pen pressure changes produce lighter/darker strokes
    const pressure = pressureBase + (random() - 0.5) * 0.25 * hf;
    const inkDarken = Math.round((random() - 0.5) * 18 * hf);
    const pressureAlpha = Math.max(0.7, Math.min(1.0, pressure));

    const r = Math.max(0, Math.min(255, ink.r + inkDarken));
    const g = Math.max(0, Math.min(255, ink.g + inkDarken));
    const b = Math.max(0, Math.min(255, ink.b + inkDarken + Math.round(random() * 5 * hf)));

    ctx.globalAlpha = pressureAlpha;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.font = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${useFontSize}px "${fontFamily}"`;

    ctx.save();
    ctx.translate(x + xJitter, wordBaseline + yJitter);
    if (Math.abs(rotation) > 0.0005) {
      ctx.rotate(rotation);
    }

    // Draw text with slight stroke for pen-pressure thickness variation
    if (hf > 0.5 && random() > 0.7) {
      ctx.lineWidth = 0.3 + random() * 0.4 * hf;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.strokeText(word.text, 0, 0);
    }
    ctx.fillText(word.text, 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1.0;

    const wordWidth = ctx.measureText(word.text).width;
    const spaceJitter = (random() - 0.5) * 3.0 * hf;
    x += wordWidth + spaceWidth + spaceJitter;
    wordIdx++;
  }
}

function renderTable(
  ctx: CanvasRenderingContext2D,
  item: TableLayoutItem,
  fontFamily: string,
  messiness: number,
  random: () => number,
  grid: NotebookGrid,
  ink: InkRGB
) {
  const baseFontSize = Math.round(BODY_FONT_SIZE * 0.85);
  const cellPadding = 18;
  const hf = 0.4 + messiness * 0.6;

  ctx.strokeStyle = '#3a3a4a';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([]);

  for (const row of item.rows) {
    for (const cell of row.cells) {
      ctx.strokeRect(cell.x, cell.y, cell.width, cell.height);
    }
  }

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
          const jX = (random() - 0.5) * 1.5 * hf;
          const jY = (random() - 0.5) * 1.5 * hf;
          const wf = getFittedSize(baseFontSize, fontFamily, word.bold, word.italic, cellSafeHeight);

          const inkVar = Math.round((random() - 0.5) * 14 * hf);
          const pressure = 0.8 + random() * 0.2;
          ctx.globalAlpha = Math.max(0.75, pressure);
          ctx.fillStyle = `rgb(${Math.max(0, ink.r + inkVar)},${Math.max(0, ink.g + inkVar)},${Math.max(0, ink.b + inkVar)})`;
          ctx.font = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${wf.fontSize}px "${fontFamily}"`;
          ctx.save();
          ctx.translate(textX + jX, textY + jY);
          const rot = (random() - 0.5) * 0.012 * hf;
          if (Math.abs(rot) > 0.001) ctx.rotate(rot);
          ctx.fillText(word.text, 0, 0);
          ctx.restore();
          ctx.globalAlpha = 1.0;
          textX += ctx.measureText(word.text).width + 7;
        }
        textY += lineSpacingInCell;
      }
    }
  }
}
