import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';

export function ensureExportDir(): string {
  const dir = path.join(process.cwd(), 'exports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h];
          const str = val === null || val === undefined ? '' : String(val);
          return str.includes(',') || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
        })
        .join(',')
    ),
  ];
  return lines.join('\n');
}

export async function generatePdf(
  title: string,
  sections: { heading: string; lines: string[] }[]
): Promise<string> {
  const dir = ensureExportDir();
  const filename = `${title.replace(/\s+/g, '_').toLowerCase()}_${Date.now()}.pdf`;
  const filepath = path.join(dir, filename);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    doc.fontSize(20).text('TZW LTD - Fire Extinguisher Management', { align: 'center' });
    doc.moveDown();
    doc.fontSize(16).text(title, { align: 'center' });
    doc.fontSize(10).text(`Generated: ${new Date().toISOString()}`, { align: 'center' });
    doc.moveDown(2);

    for (const section of sections) {
      doc.fontSize(14).text(section.heading, { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(10);
      for (const line of section.lines) {
        doc.text(line);
      }
      doc.moveDown();
    }

    doc.end();
    stream.on('finish', () => resolve(filepath));
    stream.on('error', reject);
  });
}
