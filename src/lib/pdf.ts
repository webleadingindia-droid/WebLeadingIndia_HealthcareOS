// A small PDF writer for invoices and receipts: A4, built-in Helvetica, no dependencies.
// The built-in fonts cover Latin characters only; anything else prints as "?" (use the browser's Print for those).
export interface PdfLine { text: string; right?: string; bold?: boolean; size?: number; gap?: number; rule?: boolean }

const clean = (s: string) => s.replace(/₹\s?/g, "Rs. ").replace(/[–—−]/g, "-").replace(/·/g, "|").replace(/[^\x20-\x7e]/g, "?").replace(/([\\()])/g, "\\$1");
// Average Helvetica glyph width is close enough for right-aligned amounts of digits and short words.
const width = (s: string, size: number) => [...s].reduce((w, c) => w + (/[0-9]/.test(c) ? 0.556 : /[ .,|]/.test(c) ? 0.278 : /[A-Z]/.test(c) ? 0.68 : 0.5), 0) * size;

export function buildPdf(lines: PdfLine[]): string {
  const pages: string[] = [];
  let body = "", y = 790;
  for (const line of lines) {
    const size = line.size ?? 10;
    const step = size + (line.gap ?? 7);
    if (y - step < 50) { pages.push(body); body = ""; y = 790; }
    y -= step;
    if (line.rule) body += `0.8 G 50 ${y + size + 3} m 545 ${y + size + 3} l S\n`;
    const font = line.bold ? "F2" : "F1";
    body += `BT /${font} ${size} Tf 50 ${y} Td (${clean(line.text.slice(0, 90))}) Tj ET\n`;
    if (line.right !== undefined) body += `BT /${font} ${size} Tf ${(545 - width(clean(line.right), size)).toFixed(1)} ${y} Td (${clean(line.right)}) Tj ET\n`;
  }
  pages.push(body);

  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    ...pages.flatMap((content, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}endstream`,
    ]),
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  return `${out}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
}

export function downloadPdf(name: string, lines: PdfLine[]) {
  const url = URL.createObjectURL(new Blob([buildPdf(lines)], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${name}.pdf`; a.click();
  URL.revokeObjectURL(url);
}
