import { useState, useCallback } from 'react';
import { Sparkles, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RenderSettings } from '../docx/types';
import { parseDocx, getPlainText } from '../docx/parser';
import type { ParseResult } from '../docx/types';
import { layoutPages } from '../layout/engine';
import { renderPage } from '../render/canvasRenderer';
import { exportPDF } from '../export/pdfExport';
import { exportPNGZip } from '../export/pngExport';
import FileUpload from '../ui/FileUpload';
import SettingsPanel from '../ui/SettingsPanel';
import PreviewPanel from '../ui/PreviewPanel';

export default function Index() {
  const [file, setFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [settings, setSettings] = useState<RenderSettings>({
    paperStyle: 'ruled',
    handwritingStyle: 1,
    messiness: 0.3,
    scanLook: true,
  });
  const [pages, setPages] = useState<HTMLCanvasElement[]>([]);
  const [progress, setProgress] = useState<{ stage: string; current: number; total: number } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleFileSelect = useCallback(async (f: File) => {
    setFile(f);
    setParseResult(null);
    setPages([]);
    setIsParsing(true);
    try {
      const result = await parseDocx(f);
      setParseResult(result);
    } catch (e) {
      setParseResult({ blocks: [], warnings: ['Failed to parse document: ' + (e as Error).message] });
    }
    setIsParsing(false);
  }, []);

  const handleClear = useCallback(() => {
    setFile(null);
    setParseResult(null);
    setPages([]);
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!parseResult || parseResult.blocks.length === 0) return;
    setIsGenerating(true);
    setPages([]);
    setProgress({ stage: 'Laying out pages…', current: 0, total: 0 });

    try {
      await new Promise(r => requestAnimationFrame(r));
      const layoutResult = await layoutPages(parseResult.blocks, settings.handwritingStyle);
      const total = layoutResult.length;
      const rendered: HTMLCanvasElement[] = [];

      for (let i = 0; i < total; i++) {
        setProgress({ stage: 'Rendering', current: i + 1, total });
        await new Promise(r => requestAnimationFrame(r));
        const canvas = renderPage(layoutResult[i], settings, i);
        rendered.push(canvas);
      }

      setProgress({ stage: 'Done!', current: total, total });
      await new Promise(r => setTimeout(r, 200));
      setPages(rendered);
    } catch (e) {
      console.error('Generation failed:', e);
    }

    setIsGenerating(false);
    setProgress(null);
  }, [parseResult, settings]);

  const plainText = parseResult ? getPlainText(parseResult.blocks) : '';

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-display text-foreground tracking-tight">NoteScribe</h1>
            <p className="text-xs text-muted-foreground">Handwritten Study Notes Generator</p>
          </div>
        </div>
      </header>

      {/* Disclaimer */}
      <div className="bg-amber-50 border-b border-amber-200">
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          <p className="text-xs text-amber-800">
            For personal study notes only. Do not submit as handwritten work.
          </p>
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* Upload */}
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            1. Upload Document
          </h2>
          <FileUpload
            onFileSelect={handleFileSelect}
            file={file}
            onClear={handleClear}
            isProcessing={isParsing || isGenerating}
          />
          {isParsing && (
            <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Parsing document…
            </div>
          )}
        </section>

        {/* Warnings */}
        {parseResult && parseResult.warnings.length > 0 && (
          <section className="space-y-2">
            {parseResult.warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2 text-sm bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <span className="text-amber-800">{w}</span>
              </div>
            ))}
          </section>
        )}

        {/* Content Preview */}
        {parseResult && parseResult.blocks.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Extracted Content Preview
            </h2>
            <div className="rounded-xl border border-border bg-card p-4 max-h-48 overflow-auto">
              <pre className="text-sm text-foreground whitespace-pre-wrap font-mono leading-relaxed">
                {plainText.slice(0, 2000)}
                {plainText.length > 2000 && '…'}
              </pre>
            </div>
          </section>
        )}

        {/* Settings */}
        {parseResult && parseResult.blocks.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              2. Customize Style
            </h2>
            <div className="rounded-xl border border-border bg-card p-5">
              <SettingsPanel settings={settings} onChange={setSettings} />
            </div>
          </section>
        )}

        {/* Generate Button */}
        {parseResult && parseResult.blocks.length > 0 && !isGenerating && (
          <section className="flex justify-center">
            <Button
              size="lg"
              onClick={handleGenerate}
              className="gap-2 px-8 text-base font-semibold"
            >
              <Sparkles className="h-5 w-5" />
              Generate Notes
            </Button>
          </section>
        )}

        {/* Progress */}
        {progress && (
          <section className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium text-foreground">
              {progress.stage}
              {progress.total > 0 && ` — Page ${progress.current} of ${progress.total}`}
            </p>
            {progress.total > 0 && (
              <div className="w-64 h-2 bg-secondary rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
            )}
          </section>
        )}

        {/* Preview */}
        {pages.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              3. Preview & Download
            </h2>
            <PreviewPanel
              pages={pages}
              onDownloadPDF={() => exportPDF(pages)}
              onDownloadPNG={() => exportPNGZip(pages)}
            />
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16 py-6">
        <p className="text-center text-xs text-muted-foreground">
          NoteScribe — For personal study use only. Generated content is watermarked.
        </p>
      </footer>
    </div>
  );
}
