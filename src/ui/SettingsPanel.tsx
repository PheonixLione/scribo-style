import { useCallback, useRef, useState } from 'react';
import { RenderSettings, FONT_MAP, FONT_LABELS } from '../docx/types';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ImagePlus, X, AlertTriangle } from 'lucide-react';

interface SettingsPanelProps {
  settings: RenderSettings;
  onChange: (settings: RenderSettings) => void;
}

/** Detect horizontal ruled lines in a greyscale image via row-brightness variance. */
function detectLines(img: HTMLImageElement): { lineSpacing: number; firstLineY: number } {
  const W = 400;
  const H = Math.round(img.naturalHeight * (W / img.naturalWidth));

  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = W;
  tmpCanvas.height = H;
  const tmpCtx = tmpCanvas.getContext('2d')!;
  tmpCtx.drawImage(img, 0, 0, W, H);
  const data = tmpCtx.getImageData(0, 0, W, H).data;

  // Average brightness per row
  const rowBrightness: number[] = [];
  for (let y = 0; y < H; y++) {
    let sum = 0;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
    }
    rowBrightness.push(sum / W);
  }

  // Find dark rows (lines) – below average brightness significantly
  const avgBrightness = rowBrightness.reduce((a, b) => a + b, 0) / H;
  const threshold = avgBrightness * 0.92;
  const darkRows: number[] = [];
  for (let y = 1; y < H - 1; y++) {
    if (rowBrightness[y] < threshold && rowBrightness[y] <= rowBrightness[y - 1] && rowBrightness[y] <= rowBrightness[y + 1]) {
      darkRows.push(y);
    }
  }

  if (darkRows.length < 2) {
    // Fallback: assume standard ruled spacing
    const scale = 3508 / H;
    return { lineSpacing: 84, firstLineY: 240 };
  }

  // Cluster nearby dark rows into single lines
  const lines: number[] = [darkRows[0]];
  for (let i = 1; i < darkRows.length; i++) {
    if (darkRows[i] - lines[lines.length - 1] > 5) {
      lines.push(darkRows[i]);
    }
  }

  // Median spacing
  const spacings = lines.slice(1).map((y, i) => y - lines[i]);
  spacings.sort((a, b) => a - b);
  const medianSpacing = spacings[Math.floor(spacings.length / 2)];

  // Scale from thumbnail to A4 canvas
  const scale = 3508 / H;
  return {
    lineSpacing: Math.round(medianSpacing * scale),
    firstLineY: Math.round(lines[0] * scale),
  };
}

export default function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageWarning, setImageWarning] = useState<string | null>(null);

  const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageWarning('Please upload an image file (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setImageWarning('Image must be under 20 MB.');
      return;
    }

    setImageWarning(null);
    const url = URL.createObjectURL(file);
    setImagePreviewUrl(url);

    const img = new Image();
    img.onload = () => {
      const { lineSpacing, firstLineY } = detectLines(img);
      onChange({
        ...settings,
        paperStyle: 'custom',
        notebookImage: img,
        notebookLineSpacing: lineSpacing,
        notebookFirstLineY: firstLineY,
      });
    };
    img.src = url;
  }, [settings, onChange]);

  const handleRemoveImage = useCallback(() => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImagePreviewUrl(null);
    setImageWarning(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onChange({ ...settings, paperStyle: 'ruled', notebookImage: null });
  }, [imagePreviewUrl, settings, onChange]);

  return (
    <div className="space-y-6">
      {/* ── Notebook Image Upload ─────────────────────────────────────── */}
      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">
          Your Notebook Page (optional)
        </Label>
        <p className="text-xs text-muted-foreground mb-3">
          Upload a photo of your notebook page — it will be used as the background for every page.
          The image is automatically scaled to A4.
        </p>

        {imagePreviewUrl ? (
          <div className="relative rounded-xl border border-border bg-card overflow-hidden">
            <img
              src={imagePreviewUrl}
              alt="Notebook page preview"
              className="w-full h-40 object-cover"
            />
            <button
              onClick={handleRemoveImage}
              className="absolute top-2 right-2 rounded-full bg-background/80 p-1 border border-border hover:bg-secondary transition-colors"
              title="Remove image"
            >
              <X className="h-4 w-4 text-foreground" />
            </button>
            <div className="px-3 py-2 text-xs text-muted-foreground bg-card/90 border-t border-border">
              Lines detected · spacing {settings.notebookLineSpacing ?? '—'}px · first line at {settings.notebookFirstLineY ?? '—'}px
            </div>
          </div>
        ) : (
          <label
            className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-card bg-transparent p-6 cursor-pointer transition-all"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="h-8 w-8 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">Upload notebook photo</span>
            <span className="text-xs text-muted-foreground">JPG, PNG or WEBP • Max 20 MB</span>
          </label>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleImageUpload}
        />

        {imageWarning && (
          <div className="flex items-center gap-2 mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {imageWarning}
          </div>
        )}
      </div>

      {/* ── Paper Style (only shown when no custom image) ─────────────── */}
      {!imagePreviewUrl && (
        <div>
          <Label className="text-sm font-semibold text-foreground mb-3 block">Paper Style</Label>
          <div className="grid grid-cols-2 gap-3">
            {(['blank', 'ruled'] as const).map((style) => (
              <button
                key={style}
                onClick={() => onChange({ ...settings, paperStyle: style })}
                className={`relative rounded-xl border-2 p-4 text-left transition-all ${
                  settings.paperStyle === style
                    ? 'border-primary bg-primary/5 shadow-sm'
                    : 'border-border hover:border-primary/30 bg-card'
                }`}
              >
                <div
                  className="h-16 rounded-lg mb-2 bg-amber-50/80"
                  style={style === 'ruled' ? {
                    backgroundImage: 'repeating-linear-gradient(transparent, transparent 11px, rgba(120,160,220,0.3) 11px, rgba(120,160,220,0.3) 12px)',
                    borderLeft: '2px solid rgba(220,80,80,0.3)',
                  } : {}}
                />
                <p className="font-medium text-sm">{style === 'ruled' ? 'Ruled Notebook' : 'Blank Paper'}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Handwriting Style ─────────────────────────────────────────── */}
      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">Handwriting Style</Label>
        <div className="grid grid-cols-1 gap-2">
          {[1, 2, 3, 4, 5].map((style) => (
            <button
              key={style}
              onClick={() => onChange({ ...settings, handwritingStyle: style })}
              className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
                settings.handwritingStyle === style
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/30 bg-card'
              }`}
            >
              <span className="text-xs font-mono text-muted-foreground w-6">#{style}</span>
              <span
                className="text-lg flex-1"
                style={{ fontFamily: `"${FONT_MAP[style]}", cursive` }}
              >
                The quick brown fox
              </span>
              <span className="text-xs text-muted-foreground">{FONT_LABELS[style]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Messiness ─────────────────────────────────────────────────── */}
      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">Handwriting Neatness</Label>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-10">Neat</span>
          <Slider
            value={[settings.messiness]}
            onValueChange={([v]) => onChange({ ...settings, messiness: v })}
            min={0}
            max={1}
            step={0.05}
            className="flex-1"
          />
          <span className="text-xs text-muted-foreground w-10 text-right">Messy</span>
        </div>
      </div>

      {/* ── Scan Look ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
        <div>
          <Label className="text-sm font-semibold text-foreground">Scan Look</Label>
          <p className="text-xs text-muted-foreground">Adds subtle noise & vignette</p>
        </div>
        <Switch
          checked={settings.scanLook}
          onCheckedChange={(v) => onChange({ ...settings, scanLook: v })}
        />
      </div>
    </div>
  );
}
