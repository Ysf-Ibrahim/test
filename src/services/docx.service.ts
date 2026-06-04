import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { env } from "../config/env";
import type { DocumentTemplate } from "../types/domain";

interface RenderInput {
  requestId: string;
  version: number;
  userName: string;
  userRole: string;
  jurisdiction: string;
  purpose: string;
  answers: Record<string, unknown>;
  assumptions: string[];
  warnings: string[];
  template: DocumentTemplate;
}

function printable(value: unknown) {
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (value === undefined || value === null || value === "") {
    return "Not provided";
  }

  return String(value);
}

function renderTemplateText(text: string, input: RenderInput) {
  const values: Record<string, unknown> = {
    userName: input.userName,
    userRole: input.userRole,
    jurisdiction: input.jurisdiction,
    purpose: input.purpose,
    ...input.answers
  };

  return text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => printable(values[key]));
}

export async function renderDocx(input: RenderInput) {
  await mkdir(env.DOC_STORAGE_DIR, { recursive: true });

  const paragraphs: Paragraph[] = [
    new Paragraph({
      text: input.template.title,
      heading: HeadingLevel.TITLE
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: input.template.introduction,
          italics: true
        })
      ]
    }),
    new Paragraph({
      text: `Purpose: ${input.purpose}`,
      spacing: { before: 240 }
    }),
    new Paragraph({
      text: `Jurisdiction: ${input.jurisdiction}`
    })
  ];

  for (const section of input.template.sections) {
    paragraphs.push(
      new Paragraph({
        text: section.heading,
        heading: HeadingLevel.HEADING_2
      }),
      new Paragraph({
        text: renderTemplateText(section.body, input)
      })
    );
  }

  paragraphs.push(
    new Paragraph({
      text: "Assumptions",
      heading: HeadingLevel.HEADING_2
    }),
    ...input.assumptions.map((assumption) => new Paragraph({ text: assumption, bullet: { level: 0 } })),
    new Paragraph({
      text: "Warnings",
      heading: HeadingLevel.HEADING_2
    }),
    ...input.warnings.map((warning) => new Paragraph({ text: warning, bullet: { level: 0 } }))
  );

  const document = new Document({
    sections: [
      {
        properties: {},
        children: paragraphs
      }
    ]
  });

  const buffer = await Packer.toBuffer(document);
  const fileName = `${input.requestId}-v${input.version}.docx`;
  const storagePath = path.join(env.DOC_STORAGE_DIR, fileName);
  await writeFile(storagePath, buffer);
  const fileStat = await stat(storagePath);

  return {
    fileName,
    storagePath,
    byteSize: fileStat.size
  };
}
