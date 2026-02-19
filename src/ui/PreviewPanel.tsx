import { useState } from 'react';
import { Download, FileImage, ZoomIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

interface PreviewPanelProps {
  pages: HTMLCanvasElement[];
  onDownloadPDF: () => void;
  onDownloadPNG: () => void;
}

export default function PreviewPanel({ pages, onDownloadPDF, onDownloadPNG }: PreviewPanelProps) {
  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [thumbnails] = useState<string[]>(() =>
    pages.map(c => c.toDataURL('image/jpeg', 0.3))
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="font-semibold text-foreground">
          Generated Pages ({pages.length})
        </h3>
        <div className="flex gap-2">
          <Button onClick={onDownloadPDF} size="sm" className="gap-2">
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
          <Button onClick={onDownloadPNG} variant="outline" size="sm" className="gap-2">
            <FileImage className="h-4 w-4" />
            PNGs (ZIP)
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {thumbnails.map((url, i) => (
          <button
            key={i}
            onClick={() => setSelectedPage(i)}
            className="group relative aspect-[210/297] rounded-lg border border-border overflow-hidden hover:border-primary/50 transition-all hover:shadow-md bg-white"
          >
            <img src={url} alt={`Page ${i + 1}`} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/10 transition-colors flex items-center justify-center">
              <ZoomIn className="h-6 w-6 text-foreground opacity-0 group-hover:opacity-70 transition-opacity" />
            </div>
            <span className="absolute bottom-1 right-2 text-xs font-mono text-muted-foreground bg-background/80 px-1.5 py-0.5 rounded">
              {i + 1}
            </span>
          </button>
        ))}
      </div>

      <Dialog open={selectedPage !== null} onOpenChange={() => setSelectedPage(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-2">
          {selectedPage !== null && (
            <div className="overflow-auto max-h-[85vh]">
              <img
                src={pages[selectedPage]?.toDataURL('image/png')}
                alt={`Page ${selectedPage + 1}`}
                className="w-full"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
