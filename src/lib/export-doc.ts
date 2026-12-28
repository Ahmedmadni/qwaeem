import { strToU8, zipSync } from "fflate";
import type { CompanyProfile } from "./accounting.ts";

/** يبني مستند HTML كامل بترميز عربي وفواصل صفحات من أجل الطباعة وPDF. */
export function buildExportHtml(inner: string, company: CompanyProfile, fontCssHref?: string) {
  return `<!DOCTYPE html>
<html dir="rtl" lang="ar"><head><meta charset="utf-8">
<title>${xmlEscape(company.name || "القوائم المالية")}</title>
${fontCssHref ? `<link rel="stylesheet" href="${xmlEscape(fontCssHref)}">` : ""}
<style>
@page{size:A4;margin:14mm;}
html,body{margin:0;padding:0;background:#fff;}
body{font-family:"IBM Plex Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;line-height:1.7;color:#0f172a;}
.print-document{width:auto!important;padding:0!important;}
.print-cover{page-break-after:always;break-after:page;min-height:245mm;box-sizing:border-box;}
.print-page{page-break-before:always;break-before:page;box-sizing:border-box;}
.print-cover + .print-page{page-break-before:auto;break-before:auto;}
table{width:100%;border-collapse:collapse;margin-bottom:18px;}
th,td{border:1px solid #cbd5e1;padding:6px 8px;font-size:12px;}
th{background:#f1f5f9;}
thead{display:table-header-group;}
tfoot{display:table-footer-group;}
tr,th,td{page-break-inside:avoid;break-inside:avoid;}
h2,h3{page-break-after:avoid;break-after:avoid-page;}
h2{font-size:15px;margin:18px 0 8px;border-right:4px solid #2563eb;padding-right:8px;}
p{orphans:3;widows:3;}
.allow-page-break{page-break-inside:auto!important;break-inside:auto!important;}
.print-document[data-report-status="draft"]::before{content:"مسودة";position:fixed;top:44%;left:26%;transform:rotate(-28deg);font-size:92px;font-weight:800;color:rgba(148,163,184,.10);z-index:20;pointer-events:none;}
</style></head><body>${inner}</body></html>`;
}

const xmlEscape = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

function paragraph(
  text: string,
  options: { bold?: boolean; size?: number; align?: string; keepNext?: boolean } = {},
) {
  const value = text.trim();
  if (!value) return "";
  const size = options.size ?? 22;
  const align = options.align ?? "right";
  return `<w:p><w:pPr><w:bidi/><w:jc w:val="${align}"/><w:spacing w:after="100"/>${options.keepNext ? "<w:keepNext/>" : ""}</w:pPr><w:r><w:rPr><w:rtl/><w:rFonts w:ascii="IBM Plex Sans Arabic" w:hAnsi="IBM Plex Sans Arabic" w:cs="IBM Plex Sans Arabic"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${options.bold ? "<w:b/>" : ""}</w:rPr><w:t xml:space="preserve">${xmlEscape(value)}</w:t></w:r></w:p>`;
}

function tableXml(element: HTMLTableElement) {
  const rows = Array.from(element.rows)
    .map((row) => {
      const isHeaderRow = Array.from(row.cells).some((cell) => cell.tagName === "TH");
      const cells = Array.from(row.cells)
        .map((cell) => {
          const header = cell.tagName === "TH";
          const span = cell.colSpan > 1 ? `<w:gridSpan w:val="${cell.colSpan}"/>` : "";
          return `<w:tc><w:tcPr>${span}<w:tcW w:w="0" w:type="auto"/><w:shd w:fill="${header ? "E2E8F0" : "FFFFFF"}"/></w:tcPr>${paragraph(cell.textContent ?? "", { bold: header, size: 20 }) || paragraph(" ")}</w:tc>`;
        })
        .join("");
      return `<w:tr><w:trPr>${isHeaderRow ? "<w:tblHeader/>" : ""}<w:cantSplit/></w:trPr>${cells}</w:tr>`;
    })
    .join("");
  return `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="autofit"/><w:tblCellMar><w:top w:w="72" w:type="dxa"/><w:left w:w="96" w:type="dxa"/><w:bottom w:w="72" w:type="dxa"/><w:right w:w="96" w:type="dxa"/></w:tblCellMar><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideV w:val="single" w:sz="4" w:color="CBD5E1"/></w:tblBorders></w:tblPr>${rows}</w:tbl>${paragraph(" ")}`;
}

function elementXml(element: Element): string {
  if (element.tagName === "TABLE") return tableXml(element as HTMLTableElement);
  if (element.tagName === "H2")
    return paragraph(element.textContent ?? "", { bold: true, size: 30, keepNext: true });
  if (element.tagName === "H3")
    return paragraph(element.textContent ?? "", { bold: true, size: 24, keepNext: true });
  if (element.tagName === "P") return paragraph(element.textContent ?? "", { size: 20 });
  if (element.tagName === "IMG") return "";
  const children = Array.from(element.children);
  if (!children.length)
    return paragraph(element.textContent ?? "", { bold: element.tagName === "STRONG" });
  return children.map(elementXml).join("");
}

export function documentBodyXml(node: HTMLElement) {
  const sections = Array.from(node.querySelectorAll(":scope > section"));
  return sections
    .map((section, index) => {
      const pageBreak = index ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : "";
      return pageBreak + elementXml(section);
    })
    .join("");
}

/** يبني أرشيف OOXML حقيقياً يمكن اختباره وفك ضغطه كملف DOCX. */
export function buildDocxArchive(bodyXml: string, company: CompanyProfile): Uint8Array {
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${bodyXml}<w:sectPr><w:footerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="794" w:right="794" w:bottom="794" w:left="794" w:header="360" w:footer="360"/><w:bidi/></w:sectPr></w:body></w:document>`;
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlEscape(company.name || "القوائم المالية")}</dc:title><dc:creator>قوائم</dc:creator><cp:keywords>قوائم مالية، زكاة، السعودية</cp:keywords></cp:coreProperties>`;
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`,
    ),
    "word/document.xml": strToU8(documentXml),
    "word/_rels/document.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    "word/styles.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="IBM Plex Sans Arabic" w:hAnsi="IBM Plex Sans Arabic" w:cs="IBM Plex Sans Arabic"/><w:rtl/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:bidi/><w:jc w:val="right"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`,
    ),
    "word/footer1.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>PAGE</w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
    ),
    "docProps/core.xml": strToU8(core),
    "docProps/app.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>قوائم</Application></Properties>`,
    ),
  };
  return zipSync(files, { level: 6 });
}

export function exportWord(node: HTMLElement, company: CompanyProfile) {
  const archive = buildDocxArchive(documentBodyXml(node), company);
  const blob = new Blob([archive.slice().buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `القوائم-المالية-${company.fiscalYear || ""}.docx`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function exportPdf(node: HTMLElement, company: CompanyProfile) {
  const fontLink = document.getElementById("qwaeem-print-fonts");
  const fontHref = fontLink instanceof HTMLLinkElement &&
    new URL(fontLink.href).origin === window.location.origin ? fontLink.href : undefined;
  const html = buildExportHtml(node.innerHTML, company, fontHref);
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:-10000px;top:0;width:800px;height:1100px;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    throw new Error("تعذّر تجهيز مستند الطباعة");
  }
  doc.open();
  doc.write(html);
  doc.close();
  const run = async () => {
    // The isolated print document needs the same bundled font faces. Wait for
    // them to load before opening the native print dialog, with a bounded fallback.
    if (doc.fonts) await Promise.race([doc.fonts.ready, new Promise((resolve) => setTimeout(resolve, 3000))]);
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  };
  if (doc.readyState === "complete") setTimeout(run, 300);
  else frame.onload = () => setTimeout(run, 300);
}
