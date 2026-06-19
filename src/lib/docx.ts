import {
  AlignmentType,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from "docx";
import type { ArtifactSection } from "@/types";

/**
 * Génère un document Word (.docx) à partir d'un titre et de sections.
 * Retourne le Buffer prêt à être écrit sur disque.
 */
export async function generateDocx(
  title: string,
  sections: ArtifactSection[],
): Promise<Buffer> {
  const bodyChildren: Paragraph[] = [];

  // Titre principal (Heading1).
  bodyChildren.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 240 },
      children: [new TextRun({ text: title, bold: true, size: 36 })],
    }),
  );

  for (const section of sections) {
    if (section.heading) {
      bodyChildren.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
          children: [
            new TextRun({ text: section.heading, bold: true, size: 28 }),
          ],
        }),
      );
    }

    const paragraphs = section.content.split(/\n{2,}/);
    for (const para of paragraphs) {
      const text = para.trim();
      if (!text) continue;
      bodyChildren.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 120, line: 276 },
          children: [new TextRun({ text, size: 22 })],
        }),
      );
    }
  }

  const doc = new Document({
    creator: "LocalMind",
    title,
    sections: [
      {
        properties: {},
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: title, italics: true, size: 18 }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: "Page ", size: 18 }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 18 }),
                  new TextRun({ text: " / ", size: 18 }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18 }),
                ],
              }),
            ],
          }),
        },
        children: bodyChildren,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
