import mammoth from 'mammoth';
import { DocBlock, InlineRun, ParseResult, TableRowData, TableCellData } from './types';

export async function parseDocx(file: File): Promise<ParseResult> {
  const arrayBuffer = await file.arrayBuffer();
  const warnings: string[] = [];
  const infos: string[] = [];

  infos.push('Output is generated in A4. For best page matching, set your DOCX to A4 and add page breaks where needed.');

  const result = await mammoth.convertToHtml({ arrayBuffer });

  result.messages.forEach(msg => {
    if (msg.type === 'warning') {
      warnings.push(msg.message);
    }
  });

  const html = result.value;
  const domParser = new DOMParser();
  const doc = domParser.parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild || doc.body;

  const blocks: DocBlock[] = [];
  for (let i = 0; i < root.children.length; i++) {
    blocks.push(...parseElement(root.children[i], warnings));
  }

  if (blocks.length === 0) {
    warnings.push('No content could be extracted from the document.');
  }

  return { blocks, warnings, infos };
}

function parseElement(el: Element, warnings: string[]): DocBlock[] {
  const tag = el.tagName.toLowerCase();

  if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
    return [{ type: 'heading', level: parseInt(tag[1]), runs: extractRuns(el) }];
  }

  if (tag === 'p') {
    const runs = extractRuns(el);
    const hasPageBreak = runs.some(r => r.text.includes('\f'));
    if (hasPageBreak) {
      const result: DocBlock[] = [];
      const buf: InlineRun[] = [];
      for (const run of runs) {
        if (run.text.includes('\f')) {
          if (buf.length > 0) { result.push({ type: 'paragraph', runs: [...buf] }); buf.length = 0; }
          result.push({ type: 'page-break', runs: [] });
          const after = run.text.split('\f')[1];
          if (after?.trim()) buf.push({ text: after, bold: run.bold, italic: run.italic });
        } else {
          buf.push(run);
        }
      }
      if (buf.length > 0) result.push({ type: 'paragraph', runs: buf });
      return result;
    }
    const text = runs.map(r => r.text).join('').trim();
    if (!text) return [{ type: 'empty-line', runs: [] }];
    return [{ type: 'paragraph', runs }];
  }

  if (tag === 'ul' || tag === 'ol') {
    return parseList(el, tag === 'ol' ? 'numbered' : 'bullet', 0, warnings);
  }

  if (tag === 'table') return [parseTable(el, warnings)];

  const runs = extractRuns(el);
  if (runs.length > 0 && runs.some(r => r.text.trim())) {
    return [{ type: 'paragraph', runs }];
  }
  return [];
}

function extractRuns(el: Element): InlineRun[] {
  const runs: InlineRun[] = [];
  function walk(node: Node, bold: boolean, italic: boolean) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || '';
      if (text) runs.push({ text, bold, italic });
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const elem = node as Element;
      const t = elem.tagName.toLowerCase();
      let b = bold, it = italic;
      if (t === 'strong' || t === 'b') b = true;
      if (t === 'em' || t === 'i') it = true;
      if (t === 'br') { runs.push({ text: '\n', bold, italic }); return; }
      for (let c = 0; c < elem.childNodes.length; c++) walk(elem.childNodes[c], b, it);
    }
  }
  for (let c = 0; c < el.childNodes.length; c++) walk(el.childNodes[c], false, false);
  return runs;
}

function parseList(el: Element, listType: 'bullet' | 'numbered', level: number, warnings: string[]): DocBlock[] {
  const blocks: DocBlock[] = [];
  let index = 0;
  for (let i = 0; i < el.children.length; i++) {
    const li = el.children[i];
    if (li.tagName.toLowerCase() !== 'li') continue;
    index++;
    const directRuns: InlineRun[] = [];
    const nested: DocBlock[] = [];
    for (let c = 0; c < li.childNodes.length; c++) {
      const child = li.childNodes[c];
      if (child.nodeType === Node.ELEMENT_NODE) {
        const ct = (child as Element).tagName.toLowerCase();
        if (ct === 'ul' || ct === 'ol') {
          nested.push(...parseList(child as Element, ct === 'ol' ? 'numbered' : 'bullet', Math.min(level + 1, 2), warnings));
          continue;
        }
      }
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent || '';
        if (text) directRuns.push({ text, bold: false, italic: false });
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        directRuns.push(...extractRuns(child as Element));
      }
    }
    if (directRuns.length > 0 && directRuns.some(r => r.text.trim())) {
      blocks.push({ type: 'list-item', listType, level, listIndex: index, runs: directRuns });
    }
    blocks.push(...nested);
  }
  return blocks;
}

function parseTable(el: Element, warnings: string[]): DocBlock {
  const rows: TableRowData[] = [];
  let hasMergedCells = false;
  el.querySelectorAll('tr').forEach(tr => {
    const cells: TableCellData[] = [];
    tr.querySelectorAll('td, th').forEach(td => {
      const colSpan = parseInt(td.getAttribute('colspan') || '1');
      const rowSpan = parseInt(td.getAttribute('rowspan') || '1');
      if (colSpan > 1 || rowSpan > 1) hasMergedCells = true;
      cells.push({ runs: extractRuns(td), colSpan, rowSpan });
    });
    if (cells.length > 0) rows.push({ cells });
  });
  if (hasMergedCells) warnings.push('Merged table cells detected. Rendering as best-effort.');
  return { type: 'table', runs: [], tableData: { rows, hasMergedCells } };
}

export function getPlainText(blocks: DocBlock[]): string {
  return blocks.map(block => {
    if (block.type === 'page-break') return '--- PAGE BREAK ---';
    if (block.type === 'empty-line') return '';
    if (block.type === 'table' && block.tableData) {
      return block.tableData.rows.map(row =>
        row.cells.map(cell => cell.runs.map(r => r.text).join('')).join(' | ')
      ).join('\n');
    }
    const prefix = block.type === 'list-item'
      ? (block.listType === 'bullet' ? '• ' : `${block.listIndex}. `)
      : '';
    const indent = block.type === 'list-item' && block.level ? '  '.repeat(block.level) : '';
    return indent + prefix + block.runs.map(r => r.text).join('');
  }).join('\n');
}
