import { useRef, useState, useCallback } from 'react';
import { RenderSettings, FONT_MAP, FONT_LABELS, INK_PRESETS, InkColor } from '../docx/types';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { BookOpen, Upload, X, Loader2, ImageIcon } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { loadImageFromFile, detectNotebookLines } from '../lib/notebookDetector';

interface SettingsPanelProps {
  settings: RenderSettings;
  onChange: (settings: RenderSettings) => void;
}

export default function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [detectionInfo, setDetectionInfo] = useState<string | null>(null);

  const handleNotebookUpload = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setIsDetecting(true);
    setDetectionInfo(null);
    try {
      const img = await loadImageFromFile(file);
      const detection = detectNotebookLines(img);
      setUploadedFileName(file.name);
      setDetectionInfo(
        `Detected ${detection.linePositions.length} lines, spacing ~${detection.lineSpacing}px` +
        (detection.marginX ? `, margin at ${detection.marginX}px` : '')
      );
      onChange({
        ...settings,
        paperStyle: 'blank',
        notebookImage: detection.image,
        notebookLinePositions: detection.linePositions,
        notebookLineSpacing: detection.lineSpacing,
        notebookFirstLineY: detection.firstLineY,
        notebookMarginX: detection.marginX ?? undefined,
      });
    } catch (e) {
      setDetectionInfo('Failed to process image. Try a clearer photo.');
    }
    setIsDetecting(false);
  }, [settings, onChange]);

  const handleClearNotebook = useCallback(() => {
    setUploadedFileName(null);
    setDetectionInfo(null);
    onChange({
      ...settings,
      notebookImage: null,
      notebookLinePositions: undefined,
      notebookLineSpacing: undefined,
      notebookFirstLineY: undefined,
      notebookMarginX: undefined,
    });
  }, [settings, onChange]);

  const isCustomNotebook = !!settings.notebookImage;

  return (
    <div className="space-y-6">
      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">Paper Style</Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            onClick={() => onChange({ ...settings, paperStyle: 'blank', notebookImage: null, notebookLinePositions: undefined })}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'blank' && !isCustomNotebook
                ? 'border-primary bg-primary/5 shadow-sm'
                : 'border-border hover:border-primary/30 bg-card'
            }`}
          >
            <div className="h-14 rounded-lg mb-2 bg-amber-50/80" />
            <p className="font-medium text-sm">Blank Paper</p>
          </button>

          <button
            onClick={() => onChange({ ...settings, paperStyle: 'ruled', notebookImage: null, notebookLinePositions: undefined })}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'ruled' && !isCustomNotebook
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

          <button
            onClick={() => onChange({ ...settings, paperStyle: 'template', notebookImage: null, notebookLinePositions: undefined })}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'template' && !isCustomNotebook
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
              <p className="font-medium text-sm">Ruled Notebook -- Classic</p>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Built-in notebook template</p>
          </button>

          <div
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              isCustomNotebook
                ? 'border-primary bg-primary/5 shadow-sm'
                : 'border-border border-dashed hover:border-primary/30 bg-card'
            }`}
          >
            {!isCustomNotebook ? (
              <button
                className="w-full"
                onClick={() => fileRef.current?.click()}
                disabled={isDetecting}
              >
                <div className="h-14 rounded-lg mb-2 bg-muted/50 flex items-center justify-center">
                  {isDetecting ? (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  ) : (
                    <Upload className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  <p className="font-medium text-sm">Your Notebook</p>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Upload a photo of your notebook page
                </p>
              </button>
            ) : (
              <div>
                <div className="h-14 rounded-lg mb-2 overflow-hidden bg-muted/30 flex items-center justify-center relative">
                  {settings.notebookImage && (
                    <img
                      src={settings.notebookImage.src}
                      alt="Notebook"
                      className="h-full w-auto object-contain"
                    />
                  )}
                  <button
                    onClick={handleClearNotebook}
                    className="absolute top-1 right-1 p-1 rounded-full bg-background/80 hover:bg-background border border-border"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-primary" />
                  <p className="font-medium text-sm truncate">{uploadedFileName}</p>
                </div>
                {detectionInfo && (
                  <p className="text-xs text-muted-foreground mt-0.5">{detectionInfo}</p>
                )}
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleNotebookUpload(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </div>

      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">Ink Color</Label>
        <div className="flex gap-3">
          {(Object.keys(INK_PRESETS) as InkColor[]).map((color) => {
            const preset = INK_PRESETS[color];
            return (
              <button
                key={color}
                onClick={() => onChange({ ...settings, inkColor: color })}
                className={`flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 transition-all ${
                  settings.inkColor === color
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/30 bg-card'
                }`}
              >
                <div
                  className="w-4 h-4 rounded-full border border-border/50"
                  style={{ backgroundColor: `rgb(${preset.r},${preset.g},${preset.b})` }}
                />
                <span className="text-sm font-medium">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">Handwriting Style</Label>
        <div className="grid grid-cols-1 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((style) => (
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

      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
          <div>
            <Label className="text-sm font-semibold text-foreground">Scan Look</Label>
            <p className="text-xs text-muted-foreground">Realistic scanned document effect</p>
          </div>
          <Switch
            checked={settings.scanLook}
            onCheckedChange={(v) => onChange({ ...settings, scanLook: v })}
          />
        </div>

        {settings.scanLook && (
          <div className="rounded-xl border border-border bg-card px-4 py-3">
            <Label className="text-sm font-semibold text-foreground mb-2 block">Scan Intensity</Label>
            <Select
              value={settings.scanIntensity ?? 'medium'}
              onValueChange={(v) => onChange({ ...settings, scanIntensity: v as 'low' | 'medium' | 'high' })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low -- Subtle</SelectItem>
                <SelectItem value="medium">Medium -- Default</SelectItem>
                <SelectItem value="high">High -- Heavy scan</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {settings.paperStyle === 'blank' && !isCustomNotebook && (
        <div>
          <Label className="text-sm font-semibold text-foreground mb-3 block">
            Advanced: Baseline Offset ({settings.baselineOffsetPx ?? 2}px)
          </Label>
          <div className="flex items-center gap-4">
            <span className="text-xs text-muted-foreground w-8">-4</span>
            <Slider
              value={[settings.baselineOffsetPx ?? 2]}
              onValueChange={([v]) => onChange({ ...settings, baselineOffsetPx: v })}
              min={-4}
              max={4}
              step={1}
              className="flex-1"
            />
            <span className="text-xs text-muted-foreground w-8 text-right">+4</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1.5">
            Fine-tune vertical text position (blank paper only).
          </p>
        </div>
      )}

      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
        <div>
          <Label className="text-sm font-semibold text-foreground">Show Grid Overlay</Label>
          <p className="text-xs text-muted-foreground">Debug: shows ruled lines and baselines (preview only)</p>
        </div>
        <Switch
          checked={settings.showGridOverlay}
          onCheckedChange={(v) => onChange({ ...settings, showGridOverlay: v })}
        />
      </div>
    </div>
  );
}
