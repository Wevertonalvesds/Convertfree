import { jsPDF } from 'jspdf';
import { ConversionOptions, DocumentFormat } from '../types/converter.ts';
import { loadImage } from './imageConverter.ts';

/**
 * Parses simple Markdown into HTML
 */
export function markdownToHtml(md: string): string {
  let html = md
    // Escape HTML
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // Headers
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    // Bold & Italic
    .replace(/\*\*\*(.*?)\*\*\*/gim, '<b><i>$1</i></b>')
    .replace(/\*\*(.*?)\*\*/gim, '<b>$1</b>')
    .replace(/\*(.*?)\*/gim, '<i>$1</i>')
    // Inline code
    .replace(/`([^`]+)`/gim, '<code>$1</code>')
    // Blockquote
    .replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>')
    // Horizontal Rule
    .replace(/^(?:---|\*\*\*|___)$/gim, '<hr />')
    // Unordered lists
    .replace(/^\s*[\-\*]\s+(.*)$/gim, '<li>$1</li>')
    // Line breaks
    .replace(/\n\n+/g, '</p><p>')
    .replace(/\n/g, '<br />');

  // Wrap list items
  html = html.replace(/(<li>.*?<\/li>)+/g, '<ul>$&</ul>');
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Document</title><style>body{font-family:system-ui,sans-serif;line-height:1.6;padding:2rem;max-width:800px;margin:auto;color:#1e293b;}code{background:#f1f5f9;padding:2px 6px;border-radius:4px;font-family:monospace;}blockquote{border-left:4px solid #cbd5e1;padding-left:1rem;color:#64748b;margin:1rem 0;}</style></head><body><p>${html}</p></body></html>`;
}

/**
 * Strips HTML tags to plain text
 */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return doc.body.textContent || '';
}

/**
 * Parses CSV to JSON Array
 */
export function csvToJson(csv: string, delimiter: string = ','): Record<string, unknown>[] {
  const lines = csv.split(/\r\n|\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  // Parse header
  const headers = parseCsvLine(lines[0], delimiter);
  const result: Record<string, unknown>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i], delimiter);
    if (values.length === 0) continue;
    const row: Record<string, unknown> = {};
    headers.forEach((header, idx) => {
      let val: string | number | boolean = values[idx] !== undefined ? values[idx] : '';
      // Type inference
      if (!isNaN(Number(val)) && val.trim() !== '') {
        val = Number(val);
      } else if (val.toLowerCase() === 'true') {
        val = true;
      } else if (val.toLowerCase() === 'false') {
        val = false;
      }
      row[header] = val;
    });
    result.push(row);
  }

  return result;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Converts JSON array to CSV format
 */
export function jsonToCsv(jsonStr: string, delimiter: string = ','): string {
  let data: unknown;
  try {
    data = JSON.parse(jsonStr);
  } catch {
    throw new Error('Arquivo JSON inválido. Verifique a formatação do texto.');
  }

  if (!Array.isArray(data)) {
    if (typeof data === 'object' && data !== null) {
      data = [data];
    } else {
      throw new Error('JSON deve conter uma lista ou objeto estruturado para exportar em CSV.');
    }
  }

  const items = data as Record<string, unknown>[];
  if (items.length === 0) return '';

  const headers = Array.from(new Set(items.flatMap((item) => Object.keys(item))));
  const csvRows: string[] = [];

  // Headers
  csvRows.push(headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(delimiter));

  // Rows
  for (const item of items) {
    const row = headers.map((header) => {
      const val = item[header];
      if (val === undefined || val === null) return '""';
      const strVal = typeof val === 'object' ? JSON.stringify(val) : String(val);
      return `"${strVal.replace(/"/g, '""')}"`;
    });
    csvRows.push(row.join(delimiter));
  }

  return csvRows.join('\n');
}

/**
 * Converts JSON or CSV to XML format
 */
export function dataToXml(data: unknown, rootName: string = 'root', itemName: string = 'item'): string {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<${rootName}>\n`;

  const buildXml = (obj: unknown, indent: string): string => {
    let inner = '';
    if (Array.isArray(obj)) {
      for (const item of obj) {
        inner += `${indent}<${itemName}>\n${buildXml(item, indent + '  ')}${indent}</${itemName}>\n`;
      }
    } else if (typeof obj === 'object' && obj !== null) {
      for (const [key, value] of Object.entries(obj)) {
        const sanitizedKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
        if (typeof value === 'object' && value !== null) {
          inner += `${indent}<${sanitizedKey}>\n${buildXml(value, indent + '  ')}${indent}</${sanitizedKey}>\n`;
        } else {
          const valStr = String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          inner += `${indent}<${sanitizedKey}>${valStr}</${sanitizedKey}>\n`;
        }
      }
    } else {
      inner += `${indent}${String(obj)}\n`;
    }
    return inner;
  };

  xml += buildXml(data, '  ');
  xml += `</${rootName}>`;
  return xml;
}

/**
 * Converts text or markdown into a structured PDF
 */
export function textToPdf(
  text: string,
  title: string,
  options: ConversionOptions
): Blob {
  const pdf = new jsPDF({
    orientation: options.docOrientation || 'portrait',
    unit: 'pt',
    format: options.docPageFormat || 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  const fontSize = options.docFontSize || 11;

  // Header Title
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(title.replace(/\.[^/.]+$/, ''), margin, margin + 10);

  pdf.setDrawColor(220, 226, 235);
  pdf.setLineWidth(1);
  pdf.line(margin, margin + 20, pageWidth - margin, margin + 20);

  // Body Text
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(fontSize);
  const lineHeight = fontSize * 1.5;

  const lines = pdf.splitTextToSize(text, contentWidth);
  let y = margin + 45;
  let pageNumber = 1;

  for (let i = 0; i < lines.length; i++) {
    if (y + lineHeight > pageHeight - margin) {
      // Add Footer on current page
      pdf.setFontSize(9);
      pdf.setTextColor(140, 150, 160);
      pdf.text(`Página ${pageNumber}`, pageWidth / 2, pageHeight - 20, { align: 'center' });

      pdf.addPage();
      pageNumber++;
      y = margin + 20;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(30, 41, 59);
    }
    pdf.text(lines[i], margin, y);
    y += lineHeight;
  }

  // Footer for last page
  pdf.setFontSize(9);
  pdf.setTextColor(140, 150, 160);
  pdf.text(`Página ${pageNumber}`, pageWidth / 2, pageHeight - 20, { align: 'center' });

  return pdf.output('blob');
}

/**
 * Merges multiple images into a single multi-page PDF document
 */
export async function imagesToPdf(
  files: File[],
  options: ConversionOptions,
  onProgress?: (percent: number, msg: string) => void
): Promise<Blob> {
  const pdf = new jsPDF({
    orientation: options.docOrientation || 'portrait',
    unit: 'pt',
    format: options.docPageFormat || 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  for (let i = 0; i < files.length; i++) {
    onProgress?.(Math.round(((i + 1) / files.length) * 90), `Adicionando imagem ${i + 1} de ${files.length} ao PDF...`);
    if (i > 0) pdf.addPage();

    const img = await loadImage(files[i]);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

    // Calculate aspect-ratio contained within page margins
    const margin = 30;
    const availWidth = pageWidth - margin * 2;
    const availHeight = pageHeight - margin * 2;
    const scale = Math.min(availWidth / canvas.width, availHeight / canvas.height);
    const renderW = canvas.width * scale;
    const renderH = canvas.height * scale;
    const x = (pageWidth - renderW) / 2;
    const y = (pageHeight - renderH) / 2;

    pdf.addImage(dataUrl, 'JPEG', x, y, renderW, renderH);
  }

  onProgress?.(100, 'PDF unificado gerado!');
  return pdf.output('blob');
}

/**
 * Main Document Converter Entrypoint
 */
export async function convertDocument(
  file: File,
  targetFormat: DocumentFormat,
  options: ConversionOptions,
  onProgress?: (percent: number, msg: string) => void
): Promise<{ blob: Blob; mimeType: string }> {
  onProgress?.(20, 'Lendo conteúdo do documento...');
  const textContent = await file.text();

  onProgress?.(50, `Convertendo para .${targetFormat.toUpperCase()}...`);

  let resultBlob: Blob;
  let mimeType: string;

  switch (targetFormat) {
    case 'pdf': {
      mimeType = 'application/pdf';
      resultBlob = textToPdf(textContent, file.name, options);
      break;
    }

    case 'html': {
      mimeType = 'text/html';
      const html = markdownToHtml(textContent);
      resultBlob = new Blob([html], { type: 'text/html;charset=utf-8' });
      break;
    }

    case 'md': {
      mimeType = 'text/markdown';
      // If original was HTML, strip or keep structure
      const isHtml = file.name.endsWith('.html') || file.name.endsWith('.htm');
      const mdContent = isHtml ? htmlToText(textContent) : textContent;
      resultBlob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
      break;
    }

    case 'txt': {
      mimeType = 'text/plain';
      const cleanText = htmlToText(textContent);
      resultBlob = new Blob([cleanText], { type: 'text/plain;charset=utf-8' });
      break;
    }

    case 'csv': {
      mimeType = 'text/csv';
      const csvData = jsonToCsv(textContent, options.docCsvDelimiter || ',');
      resultBlob = new Blob([csvData], { type: 'text/csv;charset=utf-8' });
      break;
    }

    case 'json': {
      mimeType = 'application/json';
      const isCsv = file.name.endsWith('.csv') || textContent.includes(',');
      let jsonStr = '';
      if (isCsv) {
        const parsed = csvToJson(textContent, options.docCsvDelimiter || ',');
        jsonStr = JSON.stringify(parsed, null, options.docPrettyJson !== false ? 2 : 0);
      } else {
        // Pretty print json
        const parsed = JSON.parse(textContent);
        jsonStr = JSON.stringify(parsed, null, 2);
      }
      resultBlob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      break;
    }

    case 'xml': {
      mimeType = 'application/xml';
      let data: unknown;
      if (file.name.endsWith('.csv')) {
        data = csvToJson(textContent, options.docCsvDelimiter || ',');
      } else {
        try {
          data = JSON.parse(textContent);
        } catch {
          data = { content: textContent };
        }
      }
      const xmlString = dataToXml(data);
      resultBlob = new Blob([xmlString], { type: 'application/xml;charset=utf-8' });
      break;
    }

    case 'rtf': {
      mimeType = 'application/rtf';
      const rtfHeader = '{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0\\fnil\\fcharset0 Helvetica;}}\\viewkind4\\uc1\\pard\\lang1046\\f0\\fs22 ';
      const escapedText = textContent.replace(/\\/g, '\\\\').replace(/{/g, '\\{').replace(/}/g, '\\}').replace(/\n/g, '\\par\n');
      const rtfContent = rtfHeader + escapedText + '}';
      resultBlob = new Blob([rtfContent], { type: 'application/rtf;charset=utf-8' });
      break;
    }

    default:
      throw new Error(`Formato de documento não suportado: ${targetFormat}`);
  }

  onProgress?.(100, 'Documento convertido com sucesso!');
  return { blob: resultBlob, mimeType };
}
