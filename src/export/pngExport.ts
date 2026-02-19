import JSZip from 'jszip';

export async function exportPNGZip(pages: HTMLCanvasElement[]): Promise<void> {
  const zip = new JSZip();

  for (let i = 0; i < pages.length; i++) {
    const blob = await new Promise<Blob>((resolve) => {
      pages[i].toBlob((b) => resolve(b!), 'image/png');
    });
    zip.file(`page-${String(i + 1).padStart(3, '0')}.png`, blob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'study-notes-pages.zip';
  a.click();
  URL.revokeObjectURL(url);
}
