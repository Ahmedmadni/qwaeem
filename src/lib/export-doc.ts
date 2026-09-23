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

export async function exportPdf(node: HTMLElement, company: CompanyProfile) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  const canvas = await html2canvas(node, {
    scale: 2,
    backgroundColor: "#ffffff",
    useCORS: true,
  });
  const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const imgH = (canvas.height * pw) / canvas.width;
  const img = canvas.toDataURL("image/jpeg", 0.92);
  let left = imgH;
  let pos = 0;
  pdf.addImage(img, "JPEG", 0, 0, pw, imgH);
  left -= ph;
  while (left > 0) {
    pos -= ph;
    pdf.addPage();
    pdf.addImage(img, "JPEG", 0, pos, pw, imgH);
    left -= ph;
  }
  pdf.save(`القوائم-المالية-${company.fiscalYear || ""}.pdf`);
}
