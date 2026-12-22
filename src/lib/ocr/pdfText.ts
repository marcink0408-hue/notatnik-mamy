// Tekst wprost z PDF (bez OCR i limitów). Pusty wynik = skan, trzeba użyć OCR.
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";

export async function pdfTextPages(file: File): Promise<string[]> {
  GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}pdf.worker.min.mjs`;
  const doc = await getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    const rows = new Map<number, { x: number; s: string }[]>();
    for (const item of content.items as any[]) {
      const y = Math.round(item.transform[5] / 3);
      rows.set(y, [...(rows.get(y) || []), { x: item.transform[4], s: item.str }]);
    }
    pages.push([...rows.entries()].sort((a, b) => b[0] - a[0])
      .map(([, row]) => row.sort((a, b) => a.x - b.x).map((c) => c.s).join(" ")).join("\n"));
  }
  return pages.join("").trim().length > 80 ? pages : [];
}
