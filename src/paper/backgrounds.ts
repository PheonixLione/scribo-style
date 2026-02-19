export function drawBackground(
  ctx: CanvasRenderingContext2D,
  style: 'blank' | 'ruled',
  width: number,
  height: number
) {
  // Off-white paper base
  ctx.fillStyle = '#faf8f3';
  ctx.fillRect(0, 0, width, height);

  // Subtle paper texture
  ctx.fillStyle = 'rgba(0, 0, 0, 0.008)';
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = Math.random() * 3 + 1;
    ctx.fillRect(x, y, s, s);
  }

  if (style === 'ruled') {
    const lineSpacing = 84;
    const startY = 240;
    const endY = height - 240;

    ctx.strokeStyle = 'rgba(120, 160, 220, 0.3)';
    ctx.lineWidth = 1.5;
    for (let y = startY; y <= endY; y += lineSpacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(220, 80, 80, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(340, 0);
    ctx.lineTo(340, height);
    ctx.stroke();
  }
}
