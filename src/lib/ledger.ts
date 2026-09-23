export type SectionKey = "assets" | "liabilities" | "equity";

export interface LineItem {
  id: string;
  name: string;
  amount: string;
}

export type LedgerState = Record<SectionKey, LineItem[]>;

export interface Totals {
  assets: number;
  liabilities: number;
  equity: number;
  variance: number;
  balanced: boolean;
}

export type CheckStatus = "cleared" | "review" | "breach";

export interface LiquidationCheck {
  label: string;
  status: CheckStatus;
  detail: string;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const SECTION_META: Record<
  SectionKey,
  { title: string; badge: string; badgeClass: string }
> = {
  assets: {
    title: "الأصول",
    badge: "متداولة + ثابتة",
    badgeClass: "bg-brand/10 text-brand",
  },
  liabilities: {
    title: "الالتزامات",
    badge: "قصيرة + طويلة الأجل",
    badgeClass: "bg-warn/10 text-warn",
  },
  equity: {
    title: "حقوق الملكية",
    badge: "رأس المال",
    badgeClass: "bg-violet-500/10 text-violet-600",
  },
};

export const SECTION_ORDER: SectionKey[] = ["assets", "liabilities", "equity"];

export const DEFAULT_STATE: LedgerState = {
  assets: [
    { id: uid(), name: "النقدية وما في حكمها", amount: "48,250.00" },
    { id: uid(), name: "الذمم المدينة", amount: "112,400.00" },
    { id: uid(), name: "المخزون", amount: "67,300.00" },
    { id: uid(), name: "الآلات والمعدات (صافي)", amount: "130,050.00" },
    { id: uid(), name: "الأصول غير الملموسة", amount: "20,000.00" },
  ],
  liabilities: [
    { id: uid(), name: "الذمم الدائنة", amount: "54,100.00" },
    { id: uid(), name: "مصروفات مستحقة", amount: "22,700.00" },
    { id: uid(), name: "أوراق دفع قصيرة الأجل", amount: "40,000.00" },
    { id: uid(), name: "قروض طويلة الأجل", amount: "18,000.00" },
    { id: uid(), name: "إيرادات مؤجلة", amount: "20,000.00" },
  ],
  equity: [
    { id: uid(), name: "رأس المال المدفوع", amount: "160,000.00" },
    { id: uid(), name: "الأرباح المبقاة", amount: "40,000.00" },
    { id: uid(), name: "الاحتياطي النظامي", amount: "15,000.00" },
    { id: uid(), name: "أسهم الخزينة", amount: "(12,000.00)" },
    { id: uid(), name: "الدخل الشامل الآخر المتراكم", amount: "20,200.00" },
  ],
};

export function parseAmount(raw: string): number {
  const trimmed = raw.trim();
  const neg = /^\(.*\)$/.test(trimmed) || /^-/.test(trimmed) || /^−/.test(trimmed);
  const cleaned = trimmed
    .replace(/[()$,−]/g, "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[٬]/g, "");
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return 0;
  return neg ? -Math.abs(n) : n;
}

export function fmt(n: number): string {
  const abs = Math.abs(n);
  const s = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return n < 0 ? `(${s})` : s;
}

export function computeTotals(state: LedgerState): Totals {
  const sum = (lines: LineItem[]) =>
    lines.reduce((acc, l) => acc + parseAmount(l.amount), 0);
  const assets = sum(state.assets);
  const liabilities = sum(state.liabilities);
  const equity = sum(state.equity);
  const variance = assets - (liabilities + equity);
  return {
    assets,
    liabilities,
    equity,
    variance,
    balanced: Math.abs(variance) < 0.005,
  };
}

// Income-statement-only accounts must be closed before liquidation.
// "Deferred revenue" etc. stay on the balance sheet, so exclude them.
const PL_PATTERN = /(revenue|expense|income|gain|loss|إيراد|مصروف|دخل|ربح|خسارة)/i;
const PL_EXCLUDE = /(deferred|unearned|مؤجل|مستحق|الشامل)/i;
const CONTRA_PATTERN = /(treasury|contra|suspense|خزينة|مقابل|معلق)/i;

export function liquidationChecks(
  state: LedgerState,
  totals: Totals,
): LiquidationCheck[] {
  const checks: LiquidationCheck[] = [];

  checks.push({
    label: "تطابق الميزانية (الأصول = الالتزامات + حقوق الملكية)",
    status: totals.balanced ? "cleared" : "breach",
    detail: totals.balanced ? "الفرق 0.00" : `الفرق ${fmt(totals.variance)}`,
  });

  const plLines = Object.values(state)
    .flat()
    .filter((l) => PL_PATTERN.test(l.name) && !PL_EXCLUDE.test(l.name));
  checks.push({
    label: "إقفال حسابات الإيرادات والمصروفات",
    status: plLines.length ? "review" : "cleared",
    detail: plLines.length
      ? `${plLines.length} بند أرباح وخسائر مفتوح: ${plLines.map((l) => l.name).join("، ")}`
      : "لا توجد حسابات أرباح وخسائر متبقية في الميزانية",
  });

  const contra = state.equity.filter(
    (l) => CONTRA_PATTERN.test(l.name) || parseAmount(l.amount) < 0,
  );
  checks.push({
    label: "تصفير الحسابات المقابلة لحقوق الملكية",
    status: contra.length ? "review" : "cleared",
    detail: contra.length
      ? `مفتوح: ${contra.map((l) => l.name).join("، ")}`
      : "حسابات أسهم الخزينة والحسابات المعلقة مغلقة",
  });

  checks.push({
    label: "تصفية حسابات رأس المال إلى الصفر",
    status: Math.abs(totals.equity) < 0.005 ? "cleared" : "review",
    detail:
      Math.abs(totals.equity) < 0.005
        ? "تم التوزيع بالكامل"
        : `حقوق ملكية متبقية ${fmt(totals.equity)}`,
  });

  return checks;
}

export function overallCheckStatus(checks: LiquidationCheck[]): CheckStatus {
  if (checks.some((c) => c.status === "breach")) return "breach";
  if (checks.some((c) => c.status === "review")) return "review";
  return "cleared";
}

export function buildCsv(state: LedgerState, totals: Totals): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const money = (n: number) => n.toFixed(2);
  const rows: string[] = ["القسم,البند,المبلغ (ر.س)"];
  for (const key of SECTION_ORDER) {
    for (const l of state[key]) {
      rows.push([SECTION_META[key].title, esc(l.name), money(parseAmount(l.amount))].join(","));
    }
    rows.push([SECTION_META[key].title, `إجمالي ${SECTION_META[key].title}`, money(totals[key])].join(","));
  }
  rows.push(
    ["التسوية", "الفرق (الأصول - الالتزامات - حقوق الملكية)", money(totals.variance)].join(","),
  );
  return "﻿" + rows.join("\n");
}

export function downloadCsv(state: LedgerState, totals: Totals) {
  const blob = new Blob([buildCsv(state, totals)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "balance-sheet-audit.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
