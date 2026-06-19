import { jsPDF } from "jspdf";
import type { ArtifactSection } from "@/types";

/**
 * Génère un PDF à partir d'un titre et de sections.
 * Marges 20mm, titre 18pt gras, sections 14pt gras, contenu 11pt,
 * numérotation des pages.
 */
export function generatePdf(
  title: string,
  sections: ArtifactSection[],
): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - margin;

  let cursorY = margin;

  const ensureSpace = (needed: number): void => {
    if (cursorY + needed > bottomLimit) {
      doc.addPage();
      cursorY = margin;
    }
  };

  const writeLines = (
    text: string,
    fontSize: number,
    fontStyle: "normal" | "bold",
    lineGap: number,
  ): void => {
    doc.setFont("helvetica", fontStyle);
    doc.setFontSize(fontSize);
    const lineHeight = fontSize * 0.3528 * 1.25; // pt → mm, interligne 1.25
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, margin, cursorY);
      cursorY += lineHeight;
    }
    cursorY += lineGap;
  };

  // Titre principal.
  writeLines(title, 18, "bold", 4);

  for (const section of sections) {
    if (section.heading) {
      ensureSpace(8);
      writeLines(section.heading, 14, "bold", 2);
    }
    const paragraphs = section.content.split(/\n{2,}/);
    for (const para of paragraphs) {
      const text = para.trim();
      if (!text) continue;
      writeLines(text, 11, "normal", 3);
    }
  }

  // Numérotation des pages.
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(
      `Page ${i} / ${pageCount}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: "center" },
    );
  }

  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}
