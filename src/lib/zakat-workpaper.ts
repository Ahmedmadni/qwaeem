import {
  balanceSheet,
  creditBalance,
  debitBalance,
  isAssetType,
  isLiabilityType,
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

function cents(raw: string, allowNegative = false): number {
  const value = parseAmount(raw);
  const amount = Math.round(value * 100);
  if ((!allowNegative && value < 0) || !Number.isSafeInteger(amount))
    throw new Error("المبلغ سالب أو يتجاوز حدود الدقة؛ فرق الربح المعدل وحده قد يكون سالباً");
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
  const allocated = new Map<string, number>();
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
    const amount = cents(row.amount, row.rule === "profit");
    if (rule.kind === "addition") additionCents += amount;
    else deductionCents += amount;
    if (!row.accountId || !accountIds.has(row.accountId))
      issues.push(`البند ${index + 1}: اربطه بحساب موجود في ميزان المراجعة`);
    const account = accounts.find((a) => a.id === row.accountId);
    if (account) {
      if ((row.rule === "liability" || row.rule === "provision") && !isLiabilityType(account.type))
        issues.push(`البند ${index + 1}: حساب المصدر ليس التزاماً`);
      if (
        (row.rule === "fixedAsset" || row.rule === "intangible") &&
        account.type !== "nonCurrentAsset"
      )
        issues.push(`البند ${index + 1}: حساب المصدر ليس أصلاً غير متداول`);
      if (row.rule === "investment" && !isAssetType(account.type))
        issues.push(`البند ${index + 1}: حساب الاستثمار ليس أصلاً`);
      if (row.rule !== "profit")
        allocated.set(account.id, (allocated.get(account.id) ?? 0) + amount);
    }
    if (!row.evidence.trim()) issues.push(`البند ${index + 1}: اذكر مرجع المستند والتسوية`);
    if (!row.reviewed) issues.push(`البند ${index + 1}: لم يراجعه المختص`);
  });
  const reconciliations = [...allocated].map(([accountId, amount]) => {
    const account = accounts.find((a) => a.id === accountId)!;
    const balance = Math.round(
      (isAssetType(account.type) ? debitBalance(account) : creditBalance(account)) * 100,
    );
    if (amount > balance)
      issues.push(`الحساب «${account.name}»: مجموع البنود المرتبطة يتجاوز رصيده في المركز المالي`);
    return {
      accountId,
      accountName: account.name,
      accountBalance: balance / 100,
      allocated: amount / 100,
      difference: (balance - amount) / 100,
    };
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
    reconciliations,
    issues,
    zakatDue: null as null,
  };
}
