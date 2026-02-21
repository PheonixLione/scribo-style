type Intensity = 'low' | 'medium' | 'high';

const PRESETS: Record<Intensity, {
  noise: number;       // grain strength 0-50
  vignetteAlpha: number;
  warmTint: number;
  contrast: number;    // 0 = none, 0.15 = strong
  desaturation: number; // 0-1
  dustCount: number;
  bandingAlpha: number;
  blurPasses: number;
}> = {
  low:    { noise: 12,  vignetteAlpha: 0.06, warmTint: 0.02, contrast: 0.04, desaturation: 0.08, dustCount: 8,   bandingAlpha: 0.01, blurPasses: 0 },
  medium: { noise: 22,  vignetteAlpha: 0.12, warmTint: 0.04, contrast: 0.08, desaturation: 0.15, dustCount: 25,  bandingAlpha: 0.025, blurPasses: 1 },
  high:   { noise: 35,  vignetteAlpha: 0.20, warmTint: 0.06, contrast: 0.14, desaturation: 0.25, dustCount: 50,  bandingAlpha: 0.04, blurPasses: 2 },
};

export function applyScanFilter(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  random: () => number,
  intensity: Intensity = 'medium'
) {
  const { width, height } = canvas;
  const P = PRESETS[intensity];

  // 1. Slight contrast boost (multiply blend)
  if (P.contrast > 0) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    const factor = 1 + P.contrast;
    for (let i = 0; i < d.length; i += 4) {
      d[i]     = Math.min(255, Math.max(0, ((d[i] / 255 - 0.5) * factor + 0.5) * 255));
      d[i + 1] = Math.min(255, Math.max(0, ((d[i + 1] / 255 - 0.5) * factor + 0.5) * 255));
      d[i + 2] = Math.min(255, Math.max(0, ((d[i + 2] / 255 - 0.5) * factor + 0.5) * 255));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // 2. Desaturation (scanner-grey feel)
  if (P.desaturation > 0) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    const s = P.desaturation;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i]     = Math.round(d[i] * (1 - s) + lum * s);
      d[i + 1] = Math.round(d[i + 1] * (1 - s) + lum * s);
      d[i + 2] = Math.round(d[i + 2] * (1 - s) + lum * s);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // 3. Noise/grain (sample every 4 pixels for performance)
  {
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (random() - 0.5) * P.noise;
      d[i]     = Math.min(255, Math.max(0, d[i] + n));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // 4. Vignette (edge darkening)
  {
    const grd = ctx.createRadialGradient(
      width / 2, height / 2, Math.min(width, height) * 0.3,
      width / 2, height / 2, Math.min(width, height) * 0.78
    );
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, `rgba(0,0,0,${P.vignetteAlpha})`);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, width, height);
  }

  // 5. Warm tint overlay
  ctx.fillStyle = `rgba(180, 150, 100, ${P.warmTint})`;
  ctx.fillRect(0, 0, width, height);

  // 6. Dust specks
  if (P.dustCount > 0) {
    ctx.fillStyle = 'rgba(60, 50, 40, 0.12)';
    for (let i = 0; i < P.dustCount; i++) {
      const dx = random() * width;
      const dy = random() * height;
      const r = random() * 2.5 + 0.5;
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. Horizontal banding (uneven scanner-lid lighting)
  if (P.bandingAlpha > 0) {
    for (let y = 0; y < height; y += Math.floor(random() * 300 + 200)) {
      const bandH = Math.floor(random() * 80 + 40);
      const alpha = (random() * 0.5 + 0.5) * P.bandingAlpha;
      ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      ctx.fillRect(0, y, width, bandH);
    }
  }

  // 8. Slight blur (softens to mimic scanner optics)
  if (P.blurPasses > 0) {
    ctx.filter = `blur(${P.blurPasses * 0.4}px)`;
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = 'none';
  }
}
