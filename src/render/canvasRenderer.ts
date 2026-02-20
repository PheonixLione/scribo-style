import {
  LayoutPage, TextLineItem, TableLayoutItem,
  PAGE_WIDTH, PAGE_HEIGHT, BODY_FONT_SIZE,
  FONT_MAP, RenderSettings, NotebookGrid,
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

/**
 * Draw the page background:
 * - 'template': use the bundled notebook-template.jpg (already loaded)
 * - 'ruled': procedural ruled paper
 * - 'blank': plain off-white
 * - user custom image: stretch to fill
 */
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

/**
 * Draw a faint grid overlay showing ruled line positions and row baselines.
 */
function drawGridOverlay(ctx: CanvasRenderingContext2D, grid: NotebookGrid) {
  // Ruled lines — semi-transparent blue
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 120, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  for (const lineY of grid.lineYPositions) {
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(PAGE_WIDTH, lineY);
    ctx.stroke();
  }

  // Row baselines — semi-transparent green
  ctx.strokeStyle = 'rgba(0, 200, 80, 0.3)';
  ctx.setLineDash([6, 10]);
  for (let r = 0; r < grid.rowCount; r++) {
    const by = grid.rowBaseline(r);
    ctx.beginPath();
    ctx.moveTo(grid.textStartX, by);
    ctx.lineTo(grid.textEndX, by);
    ctx.stroke();
  }

  // Margin line — semi-transparent red
  ctx.strokeStyle = 'rgba(255, 60, 60, 0.4)';
  ctx.setLineDash([]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(grid.marginLineX, 0);
  ctx.lineTo(grid.marginLineX, PAGE_HEIGHT);
  ctx.stroke();

  ctx.restore();
}

export async function renderPageAsync(
  page: LayoutPage,
  settings: RenderSettings,
  pageIndex: number
): Promise<HTMLCanvasElement> {
  const templateImg = settings.paperStyle === 'template' ? await getTemplateImage() : null;
  return renderPage(page, settings, pageIndex, templateImg);
}

export function renderPage(
  page: LayoutPage,
  settings: RenderSettings,
  pageIndex: number,
  templateImg: HTMLImageElement | null = null
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const fontFamily = FONT_MAP[settings.handwritingStyle] || 'Caveat';
  const grid = page.grid;

  drawPageBackground(ctx, settings, templateImg);

  if (settings.showGridOverlay) {
    drawGridOverlay(ctx, grid);
  }

  // Very neat: near-zero messiness regardless of slider when rendering per-word
  // We expose the messiness factor but clamp it tightly
  const neatFactor = Math.min(settings.messiness, 1.0);

  const random = createSeededRandom(pageIndex * 7919 + 42);

  for (const item of page.items) {
    if (item.type === 'text-line') {
      renderTextLine(ctx, item, fontFamily, neatFactor, random, grid);
    } else if (item.type === 'table') {
      renderTable(ctx, item, fontFamily, neatFactor, random);
    }
  }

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
  random: () => number,
  grid: NotebookGrid
) {
  // Neat student: baseline is exactly the grid baseline — zero drift
  // Only allow the tiniest horizontal jitter controlled by messiness
  const y = item.y; // already grid-snapped from layout engine
  const fontSize = item.fontSize;

  ctx.fillStyle = '#1a1a2e';

  if (item.prefix && item.prefixX !== undefined) {
    ctx.font = `${fontSize}px "${fontFamily}"`;
    ctx.save();
    ctx.translate(item.prefixX, y);
    ctx.fillText(item.prefix, 0, 0);
    ctx.restore();
  }

  ctx.font = `${fontSize}px "${fontFamily}"`;
  const spaceWidth = ctx.measureText(' ').width;
  let x = item.x;

  for (const word of item.words) {
    if (!word.text || word.text.trim() === '') continue;

    // Near-zero jitter: max 0.3px horizontal, 0 vertical, 0 rotation
    const xJitter = (random() - 0.5) * 0.6 * messiness; // max ±0.3px at messiness=1
    // Zero rotation for neat appearance
    const rotation = 0;

    ctx.font = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${fontSize}px "${fontFamily}"`;

    ctx.save();
    ctx.translate(x + xJitter, y);
    if (rotation !== 0) ctx.rotate(rotation);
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
  const fontSize = Math.round(BODY_FONT_SIZE * 0.85);
  const cellPadding = 18;

  // Draw grid borders — clean, no jitter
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
      // Compute text start Y: top of cell + padding + fontSize
      const lineSpacingInCell = Math.round(fontSize * 1.4);
      let textY = cell.y + cellPadding + fontSize;

      for (const line of cell.lines) {
        let textX = cell.x + cellPadding;
        for (const word of line) {
          if (!word.text.trim()) continue;
          // Near-zero jitter in tables too
          const jX = (random() - 0.5) * 0.4 * messiness;
          ctx.font = `${word.italic ? 'italic ' : ''}${word.bold ? 'bold ' : ''}${fontSize}px "${fontFamily}"`;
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
