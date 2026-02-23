import { RenderSettings, FONT_MAP, FONT_LABELS } from '../docx/types';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { BookOpen } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface SettingsPanelProps {
  settings: RenderSettings;
  onChange: (settings: RenderSettings) => void;
}

export default function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  return (
    <div className="space-y-6">
      {/* ── Paper Style ─────────────────────────────────────────────────── */}
      <div>
        <Label className="text-sm font-semibold text-foreground mb-3 block">Paper Style</Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Blank */}
          <button
            onClick={() => onChange({ ...settings, paperStyle: 'blank', notebookImage: null })}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'blank'
                ? 'border-primary bg-primary/5 shadow-sm'
                : 'border-border hover:border-primary/30 bg-card'
            }`}
          >
            <div className="h-14 rounded-lg mb-2 bg-amber-50/80" />
            <p className="font-medium text-sm">Blank Paper</p>
          </button>

          {/* Ruled */}
          <button
            onClick={() => onChange({ ...settings, paperStyle: 'ruled', notebookImage: null })}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'ruled'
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
            onClick={() => onChange({ ...settings, paperStyle: 'template', notebookImage: null })}
            className={`relative rounded-xl border-2 p-4 text-left transition-all ${
              settings.paperStyle === 'template'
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
              <p className="font-medium text-sm">Ruled Notebook – Classic</p>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Built-in notebook template</p>
          </button>
        </div>
      </div>

      {/* ── Handwriting Style ─────────────────────────────────────────────── */}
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
                <SelectItem value="low">Low — Subtle</SelectItem>
                <SelectItem value="medium">Medium — Default</SelectItem>
                <SelectItem value="high">High — Heavy scan</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* ── Advanced: Baseline Offset (blank paper only) ─────────────────── */}
      {settings.paperStyle === 'blank' && (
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

      {/* ── Grid Overlay (debug) ──────────────────────────────────────────── */}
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
