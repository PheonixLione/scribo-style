import { useCallback, useRef, useState } from 'react';
import { RenderSettings, FONT_MAP, FONT_LABELS } from '../docx/types';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ImagePlus, X, AlertTriangle, BookOpen } from 'lucide-react';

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

  const rowBrightness: number[] = [];
  for (let y = 0; y < H; y++) {
    let sum = 0;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
    }
    rowBrightness.push(sum / W);
  }

  const avgBrightness = rowBrightness.reduce((a, b) => a + b, 0) / H;
  const threshold = avgBrightness * 0.92;
  const darkRows: number[] = [];
  for (let y = 1; y < H - 1; y++) {
    if (
      rowBrightness[y] < threshold &&
      rowBrightness[y] <= rowBrightness[y - 1] &&
      rowBrightness[y] <= rowBrightness[y + 1]
    ) {
      darkRows.push(y);
    }
  }

  if (darkRows.length < 2) {
    return { lineSpacing: 81, firstLineY: 280 };
  }

  const lines: number[] = [darkRows[0]];
  for (let i = 1; i < darkRows.length; i++) {
    if (darkRows[i] - lines[lines.length - 1] > 5) {
      lines.push(darkRows[i]);
    }
  }

  const spacings = lines.slice(1).map((y, i) => y - lines[i]);
  spacings.sort((a, b) => a - b);
  const medianSpacing = spacings[Math.floor(spacings.length / 2)];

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
        paperStyle: 'template', // treat uploaded image as template mode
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

  const usingCustomImage = !!imagePreviewUrl;

  return (
    <div className="space-y-6">
      {/* ── Paper Style ─────────────────────────────────────────────────── */}
      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">Paper Style</Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Blank */}
          <button
            onClick={() => { handleRemoveImage(); onChange({ ...settings, paperStyle: 'blank', notebookImage: null }); }}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'blank' && !usingCustomImage
                ? 'border-primary bg-primary/5 shadow-sm'
                : 'border-border hover:border-primary/30 bg-card'
            }`}
          >
            <div className="h-14 rounded-lg mb-2 bg-amber-50/80" />
            <p className="font-medium text-sm">Blank Paper</p>
          </button>

          {/* Ruled */}
          <button
            onClick={() => { handleRemoveImage(); onChange({ ...settings, paperStyle: 'ruled', notebookImage: null }); }}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'ruled' && !usingCustomImage
                ? 'border-primary bg-primary/5 shadow-sm'
                : 'border-border hover:border-primary/30 bg-card'
            }`}
          >
            <div
              className="h-14 rounded-lg mb-2 bg-amber-50/80"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(transparent, transparent 11px, rgba(120,160,220,0.3) 11px, rgba(120,160,220,0.3) 12px)',
                borderLeft: '2px solid rgba(220,80,80,0.3)',
              }}
            />
            <p className="font-medium text-sm">Ruled Notebook</p>
          </button>

          {/* Template (bundled page.docx image) */}
          <button
            onClick={() => { handleRemoveImage(); onChange({ ...settings, paperStyle: 'template', notebookImage: null }); }}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'template' && !usingCustomImage
                ? 'border-primary bg-primary/5 shadow-sm'
                : 'border-border hover:border-primary/30 bg-card'
            }`}
          >
            <div className="h-14 rounded-lg mb-2 overflow-hidden bg-white border border-border/40">
              <div
                className="h-full w-full"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(transparent, transparent 9px, rgba(40,60,120,0.2) 9px, rgba(40,60,120,0.2) 10px)',
                  borderLeft: '3px solid rgba(220,60,60,0.35)',
                }}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <p className="font-medium text-sm">My Template</p>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Uses uploaded page.docx</p>
          </button>
        </div>
      </div>

      {/* ── Custom Notebook Image Upload ─────────────────────────────────── */}
      <div>
        <Label className="text-sm font-semibold text-foreground mb-2 block">
          Your Own Notebook Photo (optional override)
        </Label>
        <p className="text-xs text-muted-foreground mb-3">
          Upload a photo of your notebook page to override the template. Lines are auto-detected.
        </p>

        {usingCustomImage ? (
          <div className="relative rounded-xl border border-border bg-card overflow-hidden">
            <img
              src={imagePreviewUrl!}
              alt="Notebook page preview"
              className="w-full h-36 object-cover"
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
            className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-card bg-transparent p-5 cursor-pointer transition-all"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="h-7 w-7 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">Upload notebook photo</span>
            <span className="text-xs text-muted-foreground">JPG, PNG or WEBP · Max 20 MB</span>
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
          <div className="flex items-center gap-2 mt-2 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {imageWarning}
          </div>
        )}
      </div>

      {/* ── Handwriting Style ─────────────────────────────────────────────── */}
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

      {/* ── Messiness ─────────────────────────────────────────────────────── */}
      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">
          Handwriting Neatness
        </Label>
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
        <p className="text-xs text-muted-foreground mt-1.5">
          Text always stays within notebook lines regardless of this setting.
        </p>
      </div>

      {/* ── Scan Look ─────────────────────────────────────────────────────── */}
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

      {/* ── Grid Overlay (debug) ──────────────────────────────────────────── */}
      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
        <div>
          <Label className="text-sm font-semibold text-foreground">Show Grid Overlay</Label>
          <p className="text-xs text-muted-foreground">Debug: shows ruled lines and baselines</p>
        </div>
        <Switch
          checked={settings.showGridOverlay}
          onCheckedChange={(v) => onChange({ ...settings, showGridOverlay: v })}
        />
      </div>
    </div>
  );
}
