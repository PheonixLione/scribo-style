import { useState, useCallback, useEffect } from 'react';
import { Sparkles, AlertTriangle, Loader2, Info, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RenderSettings } from '../docx/types';
import { parseDocx, getPlainText } from '../docx/parser';
import type { ParseResult } from '../docx/types';
import { layoutPages } from '../layout/engine';
import { renderPagePreviewAsync, renderPageAsync, getTemplateImage, verifyTemplateAlignment } from '../render/canvasRenderer';
import { FONT_MAP } from '../docx/types';
import { exportPDF } from '../export/pdfExport';
import { exportPNGZip } from '../export/pngExport';
import FileUpload from '../ui/FileUpload';
import SettingsPanel from '../ui/SettingsPanel';
import PreviewPanel from '../ui/PreviewPanel';
import PaymentPopup from '../ui/PaymentPopup';
import FeedbackButton from '../ui/FeedbackButton';
import { trackVisit, trackGenerate, trackDownload, wasPopupShownThisSession } from '../lib/analytics';


export default function Index() {
  const [file, setFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [settings, setSettings] = useState<RenderSettings>({
    paperStyle: 'template',
    handwritingStyle: 2,
    messiness: 0,
    scanLook: false,
    scanIntensity: 'medium',
    showGridOverlay: false,
    baselineOffsetPx: 2,
  });
  const [previewPages, setPreviewPages] = useState<HTMLCanvasElement[]>([]);
  const [layoutResult, setLayoutResult] = useState<any[] | null>(null);
  const [progress, setProgress] = useState<{
    stage: string;
    current: number;
    total: number;
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [runtimeWarnings, setRuntimeWarnings] = useState<string[]>([]);
  const [showPayPopup, setShowPayPopup] = useState(false);

  // Track visit once per session
  useEffect(() => { trackVisit(); }, []);

  const handleFileSelect = useCallback(async (f: File) => {
    setFile(f);
    setParseResult(null);
    setPreviewPages([]);
    setLayoutResult(null);
    setRuntimeWarnings([]);
    setIsParsing(true);
    try {
      const result = await parseDocx(f);
      setParseResult(result);
    } catch (e) {
      setParseResult({
        blocks: [],
        warnings: ['Failed to parse document: ' + (e as Error).message],
        infos: [],
      });
    }
    setIsParsing(false);
  }, []);

  const handleClear = useCallback(() => {
    setFile(null);
    setParseResult(null);
    setPreviewPages([]);
    setLayoutResult(null);
    setRuntimeWarnings([]);
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!parseResult || parseResult.blocks.length === 0) return;

    setIsGenerating(true);
    setPreviewPages([]);
    setLayoutResult(null);
    setRuntimeWarnings([]);
    setProgress({ stage: 'Loading fonts…', current: 0, total: 0 });

    try {
      trackGenerate();
      await new Promise(r => requestAnimationFrame(r));

      if (settings.paperStyle === 'template' && !settings.notebookImage) {
        setProgress({ stage: 'Loading notebook template…', current: 0, total: 0 });
        await getTemplateImage();
      }

      setProgress({ stage: 'Laying out pages…', current: 0, total: 0 });
      await new Promise(r => requestAnimationFrame(r));

      const { pages: layoutResultPages, fontWarnings } = await layoutPages(
        parseResult.blocks,
        settings
      );

      if (fontWarnings.length > 0) setRuntimeWarnings(fontWarnings);
      setLayoutResult(layoutResultPages);

      const total = layoutResultPages.length;
      const rendered: HTMLCanvasElement[] = [];

      for (let i = 0; i < total; i++) {
        setProgress({ stage: 'Rendering', current: i + 1, total });
        await new Promise(r => requestAnimationFrame(r));
        const canvas = await renderPagePreviewAsync(layoutResultPages[i], settings, i);
        rendered.push(canvas);
      }

      setProgress({ stage: 'Done!', current: total, total });
      await new Promise(r => setTimeout(r, 300));
      setPreviewPages(rendered);
    } catch (e) {
      console.error('Generation failed:', e);
      setRuntimeWarnings([`Generation error: ${(e as Error).message}`]);
    }

    setIsGenerating(false);
    setProgress(null);
  }, [parseResult, settings]);

  /** Export functions render WITHOUT grid overlay */
  const handleExportPDF = useCallback(async () => {
    if (!layoutResult) return;

    // Fail-safe: verify template alignment before export
    if (settings.paperStyle === 'template') {
      const fontFamily = FONT_MAP[settings.handwritingStyle] || 'Caveat';
      for (let i = 0; i < Math.min(layoutResult.length, 3); i++) {
        const err = verifyTemplateAlignment(layoutResult[i], fontFamily);
        if (err) {
          setRuntimeWarnings([`Template alignment failed — export blocked. ${err}`]);
          return;
        }
      }
    }

    trackDownload();
    const exportPages: HTMLCanvasElement[] = [];
    for (let i = 0; i < layoutResult.length; i++) {
      const canvas = await renderPageAsync(layoutResult[i], settings, i);
      // Runtime assert: canvas must be exactly 2480x3508
      if (canvas.width !== 2480 || canvas.height !== 3508) {
        setRuntimeWarnings([`Export blocked: canvas size ${canvas.width}x${canvas.height} is not 2480x3508.`]);
        return;
      }
      exportPages.push(canvas);
    }
    exportPDF(exportPages);
    if (!wasPopupShownThisSession()) {
      setTimeout(() => setShowPayPopup(true), 1000);
    }
  }, [layoutResult, settings]);

  const handleExportPNG = useCallback(async () => {
    if (!layoutResult) return;

    if (settings.paperStyle === 'template') {
      const fontFamily = FONT_MAP[settings.handwritingStyle] || 'Caveat';
      for (let i = 0; i < Math.min(layoutResult.length, 3); i++) {
        const err = verifyTemplateAlignment(layoutResult[i], fontFamily);
        if (err) {
          setRuntimeWarnings([`Template alignment failed — export blocked. ${err}`]);
          return;
        }
      }
    }

    trackDownload();
    const exportPages: HTMLCanvasElement[] = [];
    for (let i = 0; i < layoutResult.length; i++) {
      const canvas = await renderPageAsync(layoutResult[i], settings, i);
      if (canvas.width !== 2480 || canvas.height !== 3508) {
        setRuntimeWarnings([`Export blocked: canvas size ${canvas.width}x${canvas.height} is not 2480x3508.`]);
        return;
      }
      exportPages.push(canvas);
    }
    exportPNGZip(exportPages);
    if (!wasPopupShownThisSession()) {
      setTimeout(() => setShowPayPopup(true), 1000);
    }
  }, [layoutResult, settings]);

  const plainText = parseResult ? getPlainText(parseResult.blocks) : '';
  const allWarnings = [
    ...(parseResult?.warnings ?? []),
    ...runtimeWarnings,
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-display text-foreground tracking-tight">
              NoteScribe
            </h1>
            <p className="text-xs text-muted-foreground">Handwritten Study Notes Generator</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* ── A4 Notice ────────────────────────────────────────────────────── */}
        <section id="a4-notice" className="rounded-xl border border-border bg-[hsl(48_60%_95%)] p-4">
          <div className="flex items-start gap-3">
            <FileText className="h-5 w-5 text-foreground shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-foreground text-sm mb-2">📄 Important Notice</h3>
              <p className="text-sm text-foreground mb-2">
                Before uploading, make sure your document page size is set to <strong>A4</strong>.
              </p>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                How to Set A4 Page Size (in any word processing software):
              </p>
              <ol className="text-sm text-foreground space-y-0.5 list-decimal list-inside">
                <li>Open your document</li>
                <li>Go to <strong>Layout</strong> or <strong>Page Setup</strong></li>
                <li>Click on <strong>Size</strong> (or Paper Size)</li>
                <li>Select <strong>A4 (21 cm × 29.7 cm)</strong></li>
                <li>Save the document before uploading</li>
              </ol>
            </div>
          </div>
        </section>

        {/* ── 1. Upload ──────────────────────────────────────────────────────── */}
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

        {/* ── Info messages ──────────────────────────────────────────────── */}
        {(parseResult?.infos ?? []).length > 0 && (
          <section className="space-y-2">
            {(parseResult?.infos ?? []).map((msg, i) => (
              <div
                key={`info-${i}`}
                className="flex items-start gap-2 text-sm bg-secondary border border-border rounded-lg px-3 py-2"
              >
                <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                <span className="text-foreground">
                  {msg}{' '}
                  <a
                    href="#a4-notice"
                    className="text-primary underline underline-offset-2 hover:text-primary/80"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById('a4-notice')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    Learn how
                  </a>
                </span>
              </div>
            ))}
          </section>
        )}

        {/* ── Warnings ─────────────────────────────────────────────────────── */}
        {allWarnings.length > 0 && (
          <section className="space-y-2">
            {allWarnings.map((w, i) => (
              <div
                key={i}
                className="flex items-start gap-2 text-sm bg-secondary border border-border rounded-lg px-3 py-2"
              >
                <AlertTriangle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span className="text-foreground">{w}</span>
              </div>
            ))}
          </section>
        )}

        {/* ── Content preview ─────────────────────────────────────────────── */}
        {parseResult && parseResult.blocks.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Extracted Content Preview
            </h2>
            <div className="rounded-xl border border-border bg-card p-4 max-h-52 overflow-auto">
              <pre className="text-sm text-foreground whitespace-pre-wrap font-mono leading-relaxed">
                {plainText.slice(0, 2000)}
                {plainText.length > 2000 && '\n…(truncated for display)'}
              </pre>
            </div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
              <Info className="h-3.5 w-3.5" />
              Verify that the extracted text matches your document before generating.
            </p>
          </section>
        )}

        {/* ── 2. Style settings ───────────────────────────────────────────── */}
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

        {/* ── Generate button ──────────────────────────────────────────────── */}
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

        {/* ── Progress ─────────────────────────────────────────────────────── */}
        {progress && (
          <section className="flex flex-col items-center gap-3 py-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium text-foreground">
              {progress.stage}
              {progress.total > 0
                ? ` — Page ${progress.current} of ${progress.total}`
                : ''}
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

        {/* ── 3. Preview & download ────────────────────────────────────────── */}
        {previewPages.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              3. Preview &amp; Download
            </h2>
            <PreviewPanel
              pages={previewPages}
              onDownloadPDF={handleExportPDF}
              onDownloadPNG={handleExportPNG}
            />
          </section>
        )}
      </main>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <footer className="border-t border-border mt-16 py-6">
        <p className="text-center text-xs text-muted-foreground">
          NoteScribe — Handwritten Study Notes Generator
        </p>
      </footer>

      {/* ── Floating feedback button ──────────────────────────────────────── */}
      <FeedbackButton />

      {/* ── Payment intent popup ──────────────────────────────────────────── */}
      <PaymentPopup open={showPayPopup} onClose={() => setShowPayPopup(false)} />
    </div>
  );
}
