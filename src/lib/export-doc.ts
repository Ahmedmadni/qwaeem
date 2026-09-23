import type { CompanyProfile } from "./accounting";

/** يبني مستند HTML كامل بترميز عربي من أجل PDF / Word */
function wrapHtml(inner: string, company: CompanyProfile) {
  return `<!DOCTYPE html>
<html dir="rtl" lang="ar"><head><meta charset="utf-8">
<title>${company.name || "القوائم المالية"}</title>
<style>
body{font-family:"Segoe UI","IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;direction:rtl;color:#0f172a;}
table{width:100%;border-collapse:collapse;margin-bottom:18px;}
th,td{border:1px solid #cbd5e1;padding:6px 8px;font-size:12px;}
th{background:#f1f5f9;}
.num{direction:ltr;text-align:left;font-variant-numeric:tabular-nums;}
h2{font-size:15px;margin:18px 0 8px;border-right:4px solid #2563eb;padding-right:8px;}
.strong td{font-weight:bold;background:#f8fafc;}
</style></head><body>${inner}</body></html>`;
}

export function exportWord(inner: string, company: CompanyProfile) {
  const html = wrapHtml(inner, company);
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
  const html = wrapHtml(
    `<style>@page{size:A4;margin:14mm;} body{margin:0;} table{page-break-inside:auto;} tr{page-break-inside:avoid;}</style>${node.innerHTML}`,
    company,
  );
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
