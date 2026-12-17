import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { CV, SectionKey } from "../../types/cv.js";
import { applyDecisions } from "./exportCv.js";

type Photo = {
  data: Buffer;
  type: "jpg" | "png" | "gif" | "bmp";
};

function parsePhoto(dataUrl?: string): Photo | null {
  if (!dataUrl) return null;
  const match = /^data:image\/(png|jpe?g|gif|bmp);base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;

  const rawType = match[1].toLowerCase();
  const type = rawType === "jpeg" ? "jpg" : rawType;

  return {
    data: Buffer.from(match[2], "base64"),
    type: type as Photo["type"],
  };
}

function sectionHeading(title: string) {
  return new Paragraph({
    spacing: { before: 260, after: 90 },
    border: {
      top: {
        style: BorderStyle.SINGLE,
        size: 6,
        color: "999999",
        space: 4,
      },
    },
    children: [
      new TextRun({
        text: title,
        bold: true,
        allCaps: true,
        underline: {},
      }),
    ],
  });
}

function bullet(text: string) {
  return new Paragraph({
    text,
    bullet: { level: 0 },
    spacing: { after: 30 },
    alignment: AlignmentType.JUSTIFIED,
  });
}

function labelParagraph(label: string, value: string) {
  return new Paragraph({
    spacing: { after: 20 },
    alignment: AlignmentType.JUSTIFIED,
    children: [
      new TextRun({ text: `${label} : `, bold: true }),
      new TextRun({ text: value }),
    ],
  });
}

function contactParagraph(
  label: string,
  value?: string,
  link?: string,
) {
  if (!value) return null;

  const valueRun = link
    ? new ExternalHyperlink({
        link,
        children: [new TextRun({ text: value, style: "Hyperlink" })],
      })
    : new TextRun({ text: value });

  return new Paragraph({
    spacing: { after: 20 },
    children: [new TextRun({ text: `${label} : `, bold: true }), valueRun],
  });
}

function headerChildren(cv: CV): (Paragraph | Table)[] {
  const photo = parsePhoto(cv.header.foto);
  const info: Paragraph[] = [
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: cv.header.nama || "Nama Lengkap",
          bold: true,
          size: 36,
        }),
      ],
    }),
  ];

  const contacts = [
    contactParagraph("Kontak", cv.header.kontak),
    contactParagraph(
      "Email",
      cv.header.email,
      cv.header.email ? `mailto:${cv.header.email}` : undefined,
    ),
    contactParagraph("LinkedIn", cv.header.linkedin, cv.header.linkedin),
    contactParagraph(
      "Portofolio",
      cv.header.portofolio,
      cv.header.portofolio,
    ),
    contactParagraph("Domisili", cv.header.domisili),
  ].filter((item): item is Paragraph => Boolean(item));

  info.push(...contacts);

  if (!photo) return info;

  return [
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 20, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [
                    new ImageRun({
                      data: photo.data,
                      type: photo.type,
                      transformation: { width: 100, height: 132 },
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 80, type: WidthType.PERCENTAGE },
              children: info,
            }),
          ],
        }),
      ],
    }),
  ];
}

function renderSection(cv: CV, section: SectionKey): Paragraph[] {
  const nodes: Paragraph[] = [];

  if (section === "profil") {
    if (!cv.profil.trim()) return [];
    nodes.push(sectionHeading("Profil"));
    nodes.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 80 },
        children: [new TextRun({ text: cv.profil })],
      }),
    );
    return nodes;
  }

  if (section === "pendidikan") {
    if (cv.pendidikan.length === 0) return [];
    nodes.push(sectionHeading("Pendidikan"));

    for (const entry of cv.pendidikan) {
      nodes.push(
        new Paragraph({
          spacing: { before: 80, after: 30 },
          children: [
            new TextRun({
              text: [entry.gelar, entry.tahun].filter(Boolean).join(" | "),
              bold: true,
            }),
          ],
        }),
      );

      if (entry.institusi) {
        nodes.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [new TextRun({ text: entry.institusi })],
          }),
        );
      }

      for (const point of entry.poin) nodes.push(bullet(point.teksAsli));

      if (entry.bidang) {
        nodes.push(labelParagraph("Bidang", entry.bidang));
      }
    }

    return nodes;
  }

  if (section === "pengalamanKerja") {
    if (cv.pengalamanKerja.length === 0) return [];
    nodes.push(sectionHeading("Pengalaman Kerja"));

    for (const entry of cv.pengalamanKerja) {
      nodes.push(
        new Paragraph({
          spacing: { before: 90, after: 20 },
          children: [
            new TextRun({
              text: [entry.jabatan, entry.perusahaan, entry.lokasi]
                .filter(Boolean)
                .join(" | "),
              bold: true,
            }),
          ],
        }),
      );
      nodes.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: [entry.mulai, entry.selesai]
                .filter(Boolean)
                .join(" – "),
              bold: true,
            }),
          ],
        }),
      );

      for (const point of entry.poin) nodes.push(bullet(point.teksAsli));
    }

    return nodes;
  }

  if (section === "pengalamanOrganisasi") {
    if (cv.pengalamanOrganisasi.length === 0) return [];
    nodes.push(sectionHeading("Pengalaman Organisasi"));

    for (const entry of cv.pengalamanOrganisasi) {
      nodes.push(
        new Paragraph({
          spacing: { before: 90, after: 40 },
          children: [
            new TextRun({
              text: `${
                [entry.peran, entry.organisasi].filter(Boolean).join(" | ")
              }  ${[entry.mulai, entry.selesai].filter(Boolean).join(" – ")}`,
              bold: true,
            }),
          ],
        }),
      );

      if (entry.poin.length > 0) {
        for (const point of entry.poin) nodes.push(bullet(point.teksAsli));
      } else if (entry.deskripsi) {
        nodes.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 60 },
            children: [new TextRun({ text: entry.deskripsi })],
          }),
        );
      }
    }

    return nodes;
  }

  if (
    cv.keahlian.bahasa.length === 0 &&
    cv.keahlian.software.length === 0 &&
    cv.keahlian.lainnya.length === 0 &&
    !cv.keahlian.portofolio
  ) {
    return [];
  }

  nodes.push(sectionHeading("Keahlian"));
  if (cv.keahlian.bahasa.length > 0) {
    nodes.push(labelParagraph("Bahasa", cv.keahlian.bahasa.join(", ")));
  }
  if (cv.keahlian.software.length > 0) {
    nodes.push(labelParagraph("Software", cv.keahlian.software.join(", ")));
  }
  if (cv.keahlian.portofolio) {
    nodes.push(
      new Paragraph({
        spacing: { after: 20 },
        children: [
          new TextRun({ text: "Portofolio : ", bold: true }),
          new ExternalHyperlink({
            link: cv.keahlian.portofolio,
            children: [
              new TextRun({
                text: cv.keahlian.portofolio,
                style: "Hyperlink",
              }),
            ],
          }),
        ],
      }),
    );
  }
  if (cv.keahlian.lainnya.length > 0) {
    nodes.push(labelParagraph("Lainnya", cv.keahlian.lainnya.join(" | ")));
  }

  return nodes;
}

export async function generateDocx(cv: CV, order: string[]) {
  const result = applyDecisions(cv, order);
  const children = headerChildren(result.cv);

  for (const section of result.order) {
    children.push(...renderSection(result.cv, section));
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 22 },
        },
      },
      characterStyles: [
        {
          id: "Hyperlink",
          name: "Hyperlink",
          basedOn: "Default Paragraph Font",
          run: { color: "0563C1", underline: {} },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: {
              top: 1134,
              right: 1134,
              bottom: 1134,
              left: 1134,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
