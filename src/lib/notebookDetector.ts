import { PAGE_WIDTH, PAGE_HEIGHT } from '../docx/types';

export interface NotebookDetection {
  linePositions: number[];
  lineSpacing: number;
  firstLineY: number;
  marginX: number | null;
  image: HTMLImageElement;
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function detectNotebookLines(img: HTMLImageElement): NotebookDetection {
  const canvas = document.createElement('canvas');
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  canvas.width = srcW;
  canvas.height = srcH;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, srcW, srcH);
  const { data, width, height } = imageData;

  const scaleX = PAGE_WIDTH / srcW;
  const scaleY = PAGE_HEIGHT / srcH;

  const stripLeft = Math.round(width * 0.25);
  const stripRight = Math.round(width * 0.75);
  const stripWidth = stripRight - stripLeft;

  const rowBrightness = new Float64Array(height);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let x = stripLeft; x < stripRight; x++) {
      const idx = (y * width + x) * 4;
      sum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    }
    rowBrightness[y] = sum / stripWidth;
  }

  const smoothed = new Float64Array(height);
  const kernelSize = 3;
  for (let y = 0; y < height; y++) {
    let sum = 0;
    let count = 0;
    for (let k = -kernelSize; k <= kernelSize; k++) {
      const yy = y + k;
      if (yy >= 0 && yy < height) {
        sum += rowBrightness[yy];
        count++;
      }
    }
    smoothed[y] = sum / count;
  }

  const derivative = new Float64Array(height);
  for (let y = 1; y < height - 1; y++) {
    derivative[y] = smoothed[y - 1] - 2 * smoothed[y] + smoothed[y + 1];
  }

  const medianBrightness = [...rowBrightness].sort((a, b) => a - b)[Math.floor(height / 2)];

  const candidateLines: number[] = [];
  const minDistance = Math.max(8, Math.round(height * 0.015));

  for (let y = 5; y < height - 5; y++) {
    if (rowBrightness[y] < medianBrightness - 1.5) {
      if (derivative[y] > 0.05) {
        if (candidateLines.length === 0 || y - candidateLines[candidateLines.length - 1] >= minDistance) {
          candidateLines.push(y);
        }
      }
    }
  }

  if (candidateLines.length < 3) {
    return detectByBrightnessMinima(rowBrightness, height, scaleX, scaleY, img, srcW);
  }

  const spacings = [];
  for (let i = 1; i < candidateLines.length; i++) {
    spacings.push(candidateLines[i] - candidateLines[i - 1]);
  }
  spacings.sort((a, b) => a - b);
  const medianSpacing = spacings[Math.floor(spacings.length / 2)];

  const consistent: number[] = [candidateLines[0]];
  for (let i = 1; i < candidateLines.length; i++) {
    const gap = candidateLines[i] - consistent[consistent.length - 1];
    if (Math.abs(gap - medianSpacing) < medianSpacing * 0.35) {
      consistent.push(candidateLines[i]);
    } else if (gap > medianSpacing * 1.5 && gap < medianSpacing * 2.5) {
      consistent.push(candidateLines[i]);
    }
  }

  if (consistent.length < 3) {
    return detectByBrightnessMinima(rowBrightness, height, scaleX, scaleY, img, srcW);
  }

  const consistentSpacings = [];
  for (let i = 1; i < consistent.length; i++) {
    consistentSpacings.push(consistent[i] - consistent[i - 1]);
  }
  const avgSpacing = consistentSpacings.reduce((a, b) => a + b, 0) / consistentSpacings.length;

  const linePositions = consistent.map(y => Math.round(y * scaleY));
  const lineSpacing = Math.round(avgSpacing * scaleY);
  const firstLineY = linePositions[0];

  const marginX = detectMarginLine(data, width, height, scaleX);

  return {
    linePositions,
    lineSpacing,
    firstLineY,
    marginX,
    image: img,
  };
}

function detectByBrightnessMinima(
  rowBrightness: Float64Array,
  height: number,
  scaleX: number,
  scaleY: number,
  img: HTMLImageElement,
  srcW: number
): NotebookDetection {
  const minima: Array<{ y: number; val: number }> = [];
  for (let y = 5; y < height - 5; y++) {
    if (rowBrightness[y] < rowBrightness[y - 1] &&
        rowBrightness[y] < rowBrightness[y + 1] &&
        rowBrightness[y] < rowBrightness[y - 2] &&
        rowBrightness[y] < rowBrightness[y + 2]) {
      minima.push({ y, val: rowBrightness[y] });
    }
  }

  minima.sort((a, b) => a.val - b.val);
  const top = minima.slice(0, Math.min(80, minima.length));
  top.sort((a, b) => a.y - b.y);

  if (top.length < 3) {
    const spacing = Math.round(height / 40);
    const lines: number[] = [];
    for (let y = Math.round(height * 0.08); y < height * 0.95; y += spacing) {
      lines.push(Math.round(y * scaleY));
    }
    return {
      linePositions: lines,
      lineSpacing: Math.round(spacing * scaleY),
      firstLineY: lines[0],
      marginX: null,
      image: img,
    };
  }

  const spacings: number[] = [];
  for (let i = 1; i < top.length; i++) {
    spacings.push(top[i].y - top[i - 1].y);
  }
  spacings.sort((a, b) => a - b);
  const medSpacing = spacings[Math.floor(spacings.length / 2)];

  const filtered = [top[0].y];
  for (let i = 1; i < top.length; i++) {
    const gap = top[i].y - filtered[filtered.length - 1];
    if (Math.abs(gap - medSpacing) < medSpacing * 0.4) {
      filtered.push(top[i].y);
    }
  }

  const linePositions = filtered.map(y => Math.round(y * scaleY));
  const fSpacings = [];
  for (let i = 1; i < filtered.length; i++) {
    fSpacings.push(filtered[i] - filtered[i - 1]);
  }
  const avgSpacing = fSpacings.length > 0
    ? fSpacings.reduce((a, b) => a + b, 0) / fSpacings.length
    : height / 40;

  return {
    linePositions,
    lineSpacing: Math.round(avgSpacing * scaleY),
    firstLineY: linePositions[0],
    marginX: null,
    image: img,
  };
}

function detectMarginLine(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  scaleX: number
): number | null {
  const leftRegion = Math.round(width * 0.25);
  const startY = Math.round(height * 0.15);
  const endY = Math.round(height * 0.85);
  const sampleHeight = endY - startY;

  const colRedness = new Float64Array(leftRegion);
  for (let x = 0; x < leftRegion; x++) {
    let totalRedness = 0;
    for (let y = startY; y < endY; y++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      totalRedness += r - (g + b) / 2;
    }
    colRedness[x] = totalRedness / sampleHeight;
  }

  let maxRedness = -Infinity;
  let marginCol = -1;
  for (let x = Math.round(width * 0.05); x < leftRegion; x++) {
    if (colRedness[x] > maxRedness) {
      maxRedness = colRedness[x];
      marginCol = x;
    }
  }

  if (maxRedness > 15) {
    return Math.round(marginCol * scaleX);
  }

  return null;
}
