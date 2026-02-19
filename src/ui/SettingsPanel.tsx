import { RenderSettings, FONT_MAP, FONT_LABELS } from '../docx/types';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

interface SettingsPanelProps {
  settings: RenderSettings;
  onChange: (settings: RenderSettings) => void;
}

export default function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  return (
    <div className="space-y-6">
      {/* Paper Style */}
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

      {/* Handwriting Style */}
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

      {/* Messiness */}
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

      {/* Scan Look */}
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
