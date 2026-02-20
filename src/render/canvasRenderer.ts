import {
  LayoutPage, TextLineItem, TableLayoutItem,
  PAGE_WIDTH, PAGE_HEIGHT, BODY_FONT_SIZE, LINE_HEIGHT_FACTOR,
  FONT_MAP, RenderSettings,
} from '../docx/types';
import { drawBackground } from '../paper/backgrounds';
import { applyScanFilter } from '../filters/scanFilter';

function createSeededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Draw the page background.
 * If the user supplied a custom notebook image, stretch it to fill the canvas.
 * Otherwise fall back to the procedural background.
 */
function drawPageBackground(
  ctx: CanvasRenderingContext2D,
  settings: RenderSettings
) {
  if (settings.paperStyle === 'custom' && settings.notebookImage) {
    // Stretch the user's notebook photo to A4 dimensions
    ctx.drawImage(settings.notebookImage, 0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  } else {
    drawBackground(ctx, settings.paperStyle === 'blank' ? 'blank' : 'ruled', PAGE_WIDTH, PAGE_HEIGHT);
  }
}

export function renderPage(page: LayoutPage, settings: RenderSettings, pageIndex: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const fontFamily = FONT_MAP[settings.handwritingStyle] || 'Caveat';

  drawPageBackground(ctx, settings);

  const random = createSeededRandom(pageIndex * 7919 + 42);

  for (const item of page.items) {
    if (item.type === 'text-line') {
      renderTextLine(ctx, item, fontFamily, settings.messiness, random, settings);
    } else if (item.type === 'table') {
      renderTable(ctx, item, fontFamily, settings.messiness, random, settings);
    }
  }

  // No watermark per user request

  if (settings.scanLook) {
    applyScanFilter(canvas, ctx, random);
  }

  return canvas;
}

/**
 * Clamp a text baseline Y so it stays within the notebook line band.
 * For custom images we use the detected line spacing; for ruled paper we
 * use the known 84px spacing starting from 240px.
 */
function clampToLineBand(
  rawY: number,
  fontSize: number,
  settings: RenderSettings
): number {
  let lineSpacing: number;
  let firstLineY: number;

  if (settings.paperStyle === 'custom' && settings.notebookImage) {
    lineSpacing = settings.notebookLineSpacing ?? 84;
    firstLineY  = settings.notebookFirstLineY  ?? 240;
  } else if (settings.paperStyle === 'ruled') {
    lineSpacing = 84;
    firstLineY  = 240;
  } else {
    // Blank page – no constraint
    return rawY;
  }

  // Find the nearest line baseline
  const relY = rawY - firstLineY;
  const lineIndex = Math.round(relY / lineSpacing);
  const snappedBaseline = firstLineY + lineIndex * lineSpacing;

  // Allow up to ±20% of line spacing as jitter but no more
  const maxDrift = lineSpacing * 0.18;
  const drift = Math.max(-maxDrift, Math.min(maxDrift, rawY - snappedBaseline));

  return snappedBaseline + drift;
}

function renderTextLine(
  ctx: CanvasRenderingContext2D,
  item: TextLineItem,
  fontFamily: string,
  messiness: number,
  random: () => number,
  settings: RenderSettings
) {
  const baselineDrift = (random() - 0.5) * 4 * messiness; // reduced from 8 → 4
  const sizeVariance = (random() - 0.5) * 2 * messiness;
  const fontSize = item.fontSize + sizeVariance;
  const rawY = item.y + baselineDrift;
  const y = clampToLineBand(rawY, fontSize, settings);

  ctx.fillStyle = '#1a1a2e';

  if (item.prefix && item.prefixX !== undefined) {
    ctx.font = `${fontSize}px "${fontFamily}"`;
    ctx.save();
    ctx.translate(item.prefixX + (random() - 0.5) * 2 * messiness, y);
    ctx.rotate((random() - 0.5) * 0.02 * messiness);
    ctx.fillText(item.prefix, 0, 0);
    ctx.restore();
  }

  ctx.font = `${fontSize}px "${fontFamily}"`;
  const spaceWidth = ctx.measureText(' ').width;
  let x = item.x;

  for (const word of item.words) {
    if (!word.text || word.text.trim() === '') continue;

    const xJitter = (random() - 0.5) * 5 * messiness;
    // Keep rotation very subtle so text stays on the line
    const rotation = (random() - 0.5) * 0.02 * messiness;
    const wordSizeVar = (random() - 0.5) * 0.8 * messiness;
    const wFontSize = fontSize + wordSizeVar;

    ctx.font = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${wFontSize}px "${fontFamily}"`;

    ctx.save();
    ctx.translate(x + xJitter, y);
    ctx.rotate(rotation);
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
  settings: RenderSettings
) {
  const fontSize = Math.round(BODY_FONT_SIZE * 0.8);
  const lineHeight = Math.round(fontSize * LINE_HEIGHT_FACTOR);
  const cellPadding = 20;

  ctx.strokeStyle = '#3a3a4a';
  ctx.lineWidth = 2;

  for (const row of item.rows) {
    for (const cell of row.cells) {
      ctx.strokeRect(cell.x, cell.y, cell.width, cell.height);
    }
  }

  ctx.fillStyle = '#1a1a2e';

  for (const row of item.rows) {
    for (const cell of row.cells) {
      let textY = cell.y + cellPadding + fontSize;
      for (const line of cell.lines) {
        let textX = cell.x + cellPadding;
        for (const word of line) {
          if (!word.text.trim()) continue;
          const jX = (random() - 0.5) * 3 * messiness;
          const jY = (random() - 0.5) * 2 * messiness; // reduced vertical jitter in tables
          const rot = (random() - 0.5) * 0.015 * messiness;
          ctx.font = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${fontSize}px "${fontFamily}"`;
          ctx.save();
          ctx.translate(textX + jX, textY + jY);
          ctx.rotate(rot);
          ctx.fillText(word.text, 0, 0);
          ctx.restore();
          textX += ctx.measureText(word.text).width + 8;
        }
        textY += lineHeight;
      }
    }
  }
}
