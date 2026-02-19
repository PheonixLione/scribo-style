import { FONT_MAP } from '../docx/types';

/**
 * Waits for all handwriting fonts (at commonly used sizes) to be ready.
 * Falls back gracefully if a font fails to load.
 * Returns a set of font families that failed, so callers can warn the user.
 */
export async function loadHandwritingFonts(style: number): Promise<Set<string>> {
  const failed = new Set<string>();

  // First give the browser time to finish its own font loading
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise(r => setTimeout(r, 3000)), // max 3 s wait
    ]);
  } catch (_) {
    // ignore
  }

  const family = FONT_MAP[style] || 'Caveat';
  const sizes = [52, 62, 68, 74, 84];
  const variants = ['', 'bold ', 'italic '];

  const checks = sizes.flatMap(sz =>
    variants.map(v =>
      document.fonts
        .load(`${v}${sz}px "${family}"`)
        .catch(() => {
          failed.add(family);
        })
    )
  );

  await Promise.allSettled(checks);

  // Verify the font actually loaded (check() is synchronous after load())
  if (!document.fonts.check(`62px "${family}"`)) {
    failed.add(family);
  }

  return failed;
}

/**
 * Quick synchronous check: is this font currently available in the browser?
 */
export function isFontAvailable(family: string): boolean {
  return document.fonts.check(`62px "${family}"`);
}
