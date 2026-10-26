// WardFlow Engineering & Infrastructure Master Document — assembly
const {
  Document, Packer, Paragraph, TextRun, Header, Footer, PageNumber,
  NumberFormat, AlignmentType, SectionType, TableOfContents,
} = require("docx");
const fs = require("fs");
const path = require("path");
const { P, EN_FONT, EN_HEAD, buildCoverR1 } = require("./lib");
const A = require("./content-a");
const B = require("./content-b");

const OUT = "/home/z/my-project/download/WardFlow-Engineering-Infrastructure-Master-Document.docx";

const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };

// ── Cover ────────────────────────────────────────────────────────────────────
const coverChildren = buildCoverR1({
  palette: P,
  englishLabel: "TECHNICAL GOVERNANCE DOCUMENT",
  title: "WardFlow Engineering and Infrastructure Master Document",
  subtitle: "A-to-Z infrastructure, engineering controls, security posture, and compliance readiness for EMRAM Stage 7, HIMSS and PDPA review",
  metaLines: [
    "System: WardFlow — Hospital Coordination Platform",
    "Owner: Hospital Internal Technology Team",
    "Classification: Internal — Confidential",
    "Version 1.0 — October 2026",
    "Document custodian: Technical Lead",
  ],
  footerLeft: "WardFlow Technical Documentation Series",
  footerRight: "October 2026",
});

// ── Front matter (TOC) ───────────────────────────────────────────────────────
const frontMatter = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 480, after: 360 },
    children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, font: EN_HEAD, color: P.primary })],
  }),
  new TableOfContents("Table of Contents", {
    hyperlink: true,
    headingStyleRange: "1-3",
  }),
  new Paragraph({
    spacing: { before: 200 },
    children: [new TextRun({
      text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field\".",
      italics: true, size: 18, color: "888888", font: EN_FONT,
    })],
  }),
];

// ── Footers / header ─────────────────────────────────────────────────────────
function pageNumFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: EN_FONT })],
    })],
  });
}
const bodyHeader = new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({
      text: "WardFlow Engineering and Infrastructure Master Document",
      size: 18, color: "808080", font: EN_FONT,
    })],
  })],
});

// ── Body ─────────────────────────────────────────────────────────────────────
const bodyChildren = [
  ...A.section1(),
  ...A.section2(),
  ...A.section3(),
  ...A.section4(),
  ...B.section5(),
  ...B.section6(),
  ...B.section7(),
  ...B.section8(),
  ...B.section9(),
  ...B.section10(),
];

// ── Document ─────────────────────────────────────────────────────────────────
const doc = new Document({
  creator: "WardFlow Technical Team",
  title: "WardFlow Engineering and Infrastructure Master Document",
  description: "A-to-Z infrastructure, controls, security and compliance reference (v1.0)",
  styles: {
    default: {
      document: {
        run: { font: { ascii: "Times New Roman", eastAsia: "SimSun" }, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: { ascii: "Times New Roman", eastAsia: "SimHei" }, size: 32, bold: true, color: P.primary },
        paragraph: { spacing: { before: 400, after: 160, line: 312 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: { ascii: "Times New Roman", eastAsia: "SimHei" }, size: 28, bold: true, color: P.primary },
        paragraph: { spacing: { before: 280, after: 120, line: 312 }, outlineLevel: 1 },
      },
      heading3: {
        run: { font: { ascii: "Times New Roman", eastAsia: "SimHei" }, size: 25, bold: true, color: P.primary },
        paragraph: { spacing: { before: 220, after: 100, line: 312 }, outlineLevel: 2 },
      },
    },
  },
  sections: [
    {
      // Section 1: Cover — margin 0, no header/footer, no page numbers
      properties: {
        page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      children: coverChildren,
    },
    {
      // Section 2: Front matter (TOC) — Roman numerals
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: pgSize, margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN },
        },
      },
      footers: { default: pageNumFooter() },
      children: frontMatter,
    },
    {
      // Section 3: Body — Arabic numerals restarting at 1
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: pgSize, margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: bodyHeader },
      footers: { default: pageNumFooter() },
      children: bodyChildren,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, buf);
  console.log("WROTE", OUT, buf.length, "bytes");
}).catch((e) => {
  console.error("GENERATION FAILED:", e);
  process.exit(1);
});
