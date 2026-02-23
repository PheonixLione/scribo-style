import {
  RULED_LINE_SPACING, RULED_FIRST_LINE_Y, RULED_MARGIN_LINE_X,
} from '../docx/types';

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  style: 'blank' | 'ruled',
  width: number,
  height: number
) {
  ctx.fillStyle = '#faf8f3';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.008)';
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = Math.random() * 3 + 1;
    ctx.fillRect(x, y, s, s);
  }

  if (style === 'ruled') {
    const endY = height - RULED_FIRST_LINE_Y;

    ctx.strokeStyle = 'rgba(120, 160, 220, 0.3)';
    ctx.lineWidth = 1.5;
    for (let y = RULED_FIRST_LINE_Y; y <= endY; y += RULED_LINE_SPACING) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(220, 80, 80, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(RULED_MARGIN_LINE_X, 0);
    ctx.lineTo(RULED_MARGIN_LINE_X, height);
    ctx.stroke();
  }
}
