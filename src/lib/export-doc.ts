import type { CompanyProfile } from "./accounting.ts";

/** يبني مستند HTML كامل بترميز عربي وفواصل صفحات متوافقة مع Word والطباعة. */
export function buildExportHtml(inner: string, company: CompanyProfile) {
  return `<!DOCTYPE html>
<html dir="rtl" lang="ar"><head><meta charset="utf-8">
<title>${company.name || "القوائم المالية"}</title>
<style>
@page{size:A4;margin:14mm;}
html,body{margin:0;padding:0;background:#fff;}
body{font-family:"Segoe UI","IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;direction:rtl;color:#0f172a;}
.print-document{width:auto!important;padding:0!important;}
.print-cover{page-break-after:always;break-after:page;min-height:245mm;box-sizing:border-box;}
.print-page{page-break-before:always;break-before:page;box-sizing:border-box;}
.print-cover + .print-page{page-break-before:auto;break-before:auto;}
table{width:100%;border-collapse:collapse;margin-bottom:18px;}
th,td{border:1px solid #cbd5e1;padding:6px 8px;font-size:12px;}
th{background:#f1f5f9;}
thead{display:table-header-group;}
tr{page-break-inside:avoid;break-inside:avoid;}
.num{direction:ltr;text-align:left;font-variant-numeric:tabular-nums;}
h2{font-size:15px;margin:18px 0 8px;border-right:4px solid #2563eb;padding-right:8px;}
.strong td{font-weight:bold;background:#f8fafc;}
</style></head><body>${inner}</body></html>`;
}

export function exportWord(inner: string, company: CompanyProfile) {
  const html = buildExportHtml(inner, company);
  const blob = new Blob(["\ufeff", html], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `القوائم-المالية-${company.fiscalYear || ""}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * يفتح نسخة الطباعة في إطار مخفي ويستدعي حوار الطباعة،
 * حيث يختار المستخدم «حفظ بصيغة PDF» — يحافظ على النص العربي قابلًا للبحث.
 */
export function exportPdf(node: HTMLElement, company: CompanyProfile) {
  const html = buildExportHtml(node.innerHTML, company);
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
  const run = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  };
  if (doc.readyState === "complete") setTimeout(run, 300);
  else frame.onload = () => setTimeout(run, 300);
}
