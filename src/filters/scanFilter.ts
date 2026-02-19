export function applyScanFilter(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  random: () => number
) {
  const { width, height } = canvas;

  // 1. Noise/grain (sample every few pixels for performance)
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 16) {
    const noise = (random() - 0.5) * 18;
    data[i] = Math.min(255, Math.max(0, data[i] + noise));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. Vignette
  const gradient = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.35,
    width / 2, height / 2, Math.min(width, height) * 0.75
  );
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // 3. Warm tint
  ctx.fillStyle = 'rgba(180, 150, 100, 0.03)';
  ctx.fillRect(0, 0, width, height);
}
