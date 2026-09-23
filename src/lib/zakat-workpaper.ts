import {
  balanceSheet,
  parseAmount,
  trialBalanceTotals,
  type Account,
  type CompanyProfile,
} from "./accounting.ts";

// هذه التصنيفات مراجع أولية للمواد، ولا تعني تحقق شروط الحسم أو الإضافة.
export const ZAKAT_RULES = {
  liability: { label: "التزامات قابلة للنظر في الإضافة", kind: "addition", article: "23، 25، 29" },
  profit: { label: "فرق الربح المعدل عن الدفتري", kind: "addition", article: "23" },
  provision: { label: "مخصصات في حكم حقوق الملكية", kind: "addition", article: "24" },
  fixedAsset: { label: "أصول ثابتة قابلة للنظر في الحسم", kind: "deduction", article: "26، 49" },
  intangible: {
    label: "أصول غير ملموسة قابلة للنظر في الحسم",
    kind: "deduction",
    article: "26، 50",
  },
  investment: { label: "استثمارات قابلة للنظر في الحسم", kind: "deduction", article: "26، 43–45" },
} as const;

export type ZakatRule = keyof typeof ZAKAT_RULES;

export interface ZakatWorkpaperRow {
  id: string;
  rule: ZakatRule;
  amount: string;
  accountId: string;
  evidence: string;
  reviewed: boolean;
}

export function financialPeriodDays(company: CompanyProfile): number {
  const start = Date.parse(`${company.periodStart}T00:00:00Z`);
  const end = Date.parse(`${company.periodEnd}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end)
    throw new Error("الفترة المالية غير صالحة");
  return (end - start) / 86_400_000 + 1;
}

function cents(raw: string): number {
  const value = parseAmount(raw);
  const amount = Math.round(value * 100);
  if (value < 0 || !Number.isSafeInteger(amount))
    throw new Error("بنود ورقة الزكاة تقبل مبالغ موجبة ضمن حدود الدقة الحسابية فقط");
  return amount;
}

export function zakatWorkpaper(
  company: CompanyProfile,
  accounts: Account[],
  rows: ZakatWorkpaperRow[],
) {
  const assets = balanceSheet(accounts);
  const trial = trialBalanceTotals(accounts);
  const accountIds = new Set(accounts.map((a) => a.id));
  const equityCents = Math.round(assets.totalEquity * 100);
  let additionCents = 0;
  let deductionCents = 0;
  const issues: string[] = [];
  if (!trial.balanced || !assets.balanced) issues.push("القوائم غير متوازنة");
  if (company.periodStart < "2024-01-01")
    issues.push("تتطلب هذه الفترة مرجع قواعد سابقاً للائحة 1445هـ");
  if (!rows.length) issues.push("لم تُدخل تسويات الوعاء أو أدلتها بعد");
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    if (!row.id || seen.has(row.id)) throw new Error(`معرّف بند زكوي مكرر أو فارغ: ${index + 1}`);
    seen.add(row.id);
    if (!Object.hasOwn(ZAKAT_RULES, row.rule))
      throw new Error(`تصنيف بند زكوي غير معروف: ${index + 1}`);
    const rule = ZAKAT_RULES[row.rule];
    const amount = cents(row.amount);
    if (rule.kind === "addition") additionCents += amount;
    else deductionCents += amount;
    if (!row.accountId || !accountIds.has(row.accountId))
      issues.push(`البند ${index + 1}: اربطه بحساب موجود في ميزان المراجعة`);
    if (!row.evidence.trim()) issues.push(`البند ${index + 1}: اذكر مرجع المستند والتسوية`);
    if (!row.reviewed) issues.push(`البند ${index + 1}: لم يراجعه المختص`);
  });
  if (
    ![
      equityCents,
      additionCents,
      deductionCents,
      equityCents + additionCents - deductionCents,
    ].every(Number.isSafeInteger)
  )
    throw new Error("تجاوز مجموع ورقة الزكاة حدود الدقة الحسابية");
  // إجمالي قبل الحدين الأدنى والأعلى، وتنسيب الالتزامات، وتعديل الربح، وشروط الحسم.
  return {
    days: financialPeriodDays(company),
    equity: equityCents / 100,
    additions: additionCents / 100,
    deductions: deductionCents / 100,
    rawSubtotal: (equityCents + additionCents - deductionCents) / 100,
    issues,
    zakatDue: null as null,
  };
}
