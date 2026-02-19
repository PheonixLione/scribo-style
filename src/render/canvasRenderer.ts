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

export function renderPage(page: LayoutPage, settings: RenderSettings, pageIndex: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const fontFamily = FONT_MAP[settings.handwritingStyle] || 'Caveat';

  drawBackground(ctx, settings.paperStyle, PAGE_WIDTH, PAGE_HEIGHT);

  const random = createSeededRandom(pageIndex * 7919 + 42);

  for (const item of page.items) {
    if (item.type === 'text-line') {
      renderTextLine(ctx, item, fontFamily, settings.messiness, random);
    } else if (item.type === 'table') {
      renderTable(ctx, item, fontFamily, settings.messiness, random);
    }
  }

  drawWatermark(ctx);

  if (settings.scanLook) {
    applyScanFilter(canvas, ctx, random);
  }

  return canvas;
}

function renderTextLine(
  ctx: CanvasRenderingContext2D,
  item: TextLineItem,
  fontFamily: string,
  messiness: number,
  random: () => number
) {
  const baselineDrift = (random() - 0.5) * 8 * messiness;
  const sizeVariance = (random() - 0.5) * 2 * messiness;
  const fontSize = item.fontSize + sizeVariance;
  const y = item.y + baselineDrift;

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
    const rotation = (random() - 0.5) * 0.035 * messiness;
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
  random: () => number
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
          const jY = (random() - 0.5) * 3 * messiness;
          const rot = (random() - 0.5) * 0.02 * messiness;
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

function drawWatermark(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.font = '36px Arial, sans-serif';
  ctx.fillStyle = 'rgba(140, 140, 140, 0.45)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Generated Study Notes', PAGE_WIDTH - 60, PAGE_HEIGHT - 50);
  ctx.restore();
}
