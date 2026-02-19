import { jsPDF } from 'jspdf';

export async function exportPDF(pages: HTMLCanvasElement[]): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  pdf.setProperties({
    title: 'Generated Study Notes',
    subject: 'Generated Study Notes',
    author: 'NoteScribe',
    keywords: 'Generated Study Notes',
    creator: 'NoteScribe - Generated Study Notes',
  });

  for (let i = 0; i < pages.length; i++) {
    if (i > 0) pdf.addPage();
    const imgData = pages[i].toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
  }

  pdf.save('study-notes.pdf');
}
