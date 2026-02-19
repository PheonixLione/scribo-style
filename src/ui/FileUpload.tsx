import { useCallback, useState } from 'react';
import { Upload, FileText, X } from 'lucide-react';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  file: File | null;
  onClear: () => void;
  isProcessing: boolean;
}

export default function FileUpload({ onFileSelect, file, onClear, isProcessing }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validate = useCallback((f: File) => {
    if (!f.name.toLowerCase().endsWith('.docx')) {
      setError('Only .docx files are accepted.');
      return false;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError('File must be under 10MB.');
      return false;
    }
    setError(null);
    return true;
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f && validate(f)) onFileSelect(f);
  }, [onFileSelect, validate]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f && validate(f)) onFileSelect(f);
  }, [onFileSelect, validate]);

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
        <FileText className="h-8 w-8 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground truncate">{file.name}</p>
          <p className="text-sm text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
        </div>
        {!isProcessing && (
          <button onClick={onClear} className="p-1 rounded-lg hover:bg-secondary transition-colors">
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <label
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 cursor-pointer transition-all ${
          isDragging
            ? 'border-primary bg-primary/5 scale-[1.01]'
            : 'border-border hover:border-primary/50 hover:bg-card'
        }`}
      >
        <Upload className={`h-10 w-10 ${isDragging ? 'text-primary' : 'text-muted-foreground'}`} />
        <div className="text-center">
          <p className="font-medium text-foreground">Drop your .docx file here</p>
          <p className="text-sm text-muted-foreground mt-1">or click to browse • Max 10MB</p>
        </div>
        <input type="file" accept=".docx" onChange={handleChange} className="hidden" />
      </label>
      {error && <p className="text-destructive text-sm mt-2">{error}</p>}
    </div>
  );
}
