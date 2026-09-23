import * as XLSX from "xlsx";

export type AccountType =
  | "asset"
  | "liability"
  | "equity"
  | "revenue"
  | "expense";

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  debit: string;
  credit: string;
  /** أصل ثابت (للأصول) أو التزام طويل الأجل (للالتزامات) — يستخدم في الوعاء الزكوي */
  zakatFlag?: boolean;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "asset", label: "أصول" },
  { value: "liability", label: "التزامات" },
  { value: "equity", label: "حقوق ملكية" },
  { value: "revenue", label: "إيرادات" },
  { value: "expense", label: "مصروفات" },
];

export const TYPE_LABEL: Record<AccountType, string> = {
  asset: "أصول",
  liability: "التزامات",
  equity: "حقوق ملكية",
  revenue: "إيرادات",
  expense: "مصروفات",
};

export const TYPE_BADGE: Record<AccountType, string> = {
  asset: "bg-brand/10 text-brand",
  liability: "bg-warn/10 text-warn",
  equity: "bg-violet-500/10 text-violet-600",
  revenue: "bg-good/10 text-good",
  expense: "bg-rose-500/10 text-rose-600",
};

export const ZAKAT_RATE = 0.025;

export const DEFAULT_ACCOUNTS: Account[] = [
  { id: uid(), name: "النقدية وما في حكمها", type: "asset", debit: "148,000.00", credit: "0.00" },
  { id: uid(), name: "الذمم المدينة", type: "asset", debit: "212,000.00", credit: "0.00" },
  { id: uid(), name: "المخزون", type: "asset", debit: "96,000.00", credit: "0.00" },
  { id: uid(), name: "الممتلكات والآلات والمعدات (صافي)", type: "asset", debit: "310,000.00", credit: "0.00", zakatFlag: true },
  { id: uid(), name: "الأصول غير الملموسة", type: "asset", debit: "60,000.00", credit: "0.00", zakatFlag: true },
  { id: uid(), name: "الذمم الدائنة", type: "liability", debit: "0.00", credit: "134,000.00" },
  { id: uid(), name: "مصروفات مستحقة", type: "liability", debit: "0.00", credit: "46,000.00" },
  { id: uid(), name: "مخصص الزكاة", type: "liability", debit: "0.00", credit: "18,000.00" },
  { id: uid(), name: "قروض طويلة الأجل", type: "liability", debit: "0.00", credit: "220,000.00", zakatFlag: true },
  { id: uid(), name: "رأس المال المدفوع", type: "equity", debit: "0.00", credit: "300,000.00" },
  { id: uid(), name: "الأرباح المبقاة", type: "equity", debit: "0.00", credit: "72,000.00" },
  { id: uid(), name: "الاحتياطي النظامي", type: "equity", debit: "0.00", credit: "30,000.00" },
  { id: uid(), name: "إيرادات المبيعات", type: "revenue", debit: "0.00", credit: "640,000.00" },
  { id: uid(), name: "إيرادات أخرى", type: "revenue", debit: "0.00", credit: "24,000.00" },
  { id: uid(), name: "تكلفة المبيعات", type: "expense", debit: "352,000.00", credit: "0.00" },
  { id: uid(), name: "مصروفات بيع وتسويق", type: "expense", debit: "84,000.00", credit: "0.00" },
  { id: uid(), name: "مصروفات عمومية وإدارية", type: "expense", debit: "126,000.00", credit: "0.00" },
  { id: uid(), name: "مصروف الإهلاك", type: "expense", debit: "72,000.00", credit: "0.00" },
  { id: uid(), name: "أعباء تمويلية", type: "expense", debit: "24,000.00", credit: "0.00" },
];

export function parseAmount(raw: string): number {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return 0;
  const neg = /^\(.*\)$/.test(trimmed) || /^[-−]/.test(trimmed);
  const cleaned = trimmed
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[()$,−\-٬\s]/g, "");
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

const EPS = 0.005;
export const isZero = (n: number) => Math.abs(n) < EPS;

/** الرصيد بالطبيعة المدينة */
export const debitBalance = (a: Account) =>
  parseAmount(a.debit) - parseAmount(a.credit);
/** الرصيد بالطبيعة الدائنة */
export const creditBalance = (a: Account) =>
  parseAmount(a.credit) - parseAmount(a.debit);

export interface TrialBalanceTotals {
  totalDebit: number;
  totalCredit: number;
  variance: number;
  balanced: boolean;
}

export function trialBalanceTotals(accounts: Account[]): TrialBalanceTotals {
  const totalDebit = accounts.reduce((s, a) => s + parseAmount(a.debit), 0);
  const totalCredit = accounts.reduce((s, a) => s + parseAmount(a.credit), 0);
  const variance = totalDebit - totalCredit;
  return { totalDebit, totalCredit, variance, balanced: isZero(variance) };
}

export interface StatementLine {
  id: string;
  name: string;
  amount: number;
}

export interface IncomeStatement {
  revenues: StatementLine[];
  expenses: StatementLine[];
  totalRevenue: number;
  totalExpense: number;
  netIncome: number;
}

export function incomeStatement(accounts: Account[]): IncomeStatement {
  const revenues = accounts
    .filter((a) => a.type === "revenue")
    .map((a) => ({ id: a.id, name: a.name, amount: creditBalance(a) }));
  const expenses = accounts
    .filter((a) => a.type === "expense")
    .map((a) => ({ id: a.id, name: a.name, amount: debitBalance(a) }));
  const totalRevenue = revenues.reduce((s, l) => s + l.amount, 0);
  const totalExpense = expenses.reduce((s, l) => s + l.amount, 0);
  return {
    revenues,
    expenses,
    totalRevenue,
    totalExpense,
    netIncome: totalRevenue - totalExpense,
  };
}

export interface BalanceSheet {
  assets: StatementLine[];
  liabilities: StatementLine[];
  equity: StatementLine[];
  netIncome: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  variance: number;
  balanced: boolean;
}

export const RETAINED_PATTERN = /(الأرباح المبقاة|أرباح مبقاة|retained)/i;

export function balanceSheet(accounts: Account[]): BalanceSheet {
  const { netIncome } = incomeStatement(accounts);
  const assets = accounts
    .filter((a) => a.type === "asset")
    .map((a) => ({ id: a.id, name: a.name, amount: debitBalance(a) }));
  const liabilities = accounts
    .filter((a) => a.type === "liability")
    .map((a) => ({ id: a.id, name: a.name, amount: creditBalance(a) }));

  const equityAccounts = accounts.filter((a) => a.type === "equity");
  const retainedIndex = equityAccounts.findIndex((a) =>
    RETAINED_PATTERN.test(a.name),
  );
  const equity: StatementLine[] = equityAccounts.map((a) => ({
    id: a.id,
    name: a.name,
    amount: creditBalance(a),
  }));
  if (retainedIndex >= 0) {
    equity.splice(retainedIndex + 1, 0, {
      id: "net-income",
      name: "صافي ربح (خسارة) الفترة — مرحّل من قائمة الدخل",
      amount: netIncome,
    });
  } else {
    equity.push({
      id: "net-income",
      name: "الأرباح المبقاة — صافي ربح (خسارة) الفترة",
      amount: netIncome,
    });
  }

  const totalAssets = assets.reduce((s, l) => s + l.amount, 0);
  const totalLiabilities = liabilities.reduce((s, l) => s + l.amount, 0);
  const totalEquity = equity.reduce((s, l) => s + l.amount, 0);
  const variance = totalAssets - (totalLiabilities + totalEquity);
  return {
    assets,
    liabilities,
    equity,
    netIncome,
    totalAssets,
    totalLiabilities,
    totalEquity,
    variance,
    balanced: isZero(variance),
  };
}

export interface ZakatResult {
  equityWithIncome: number;
  longTermLiabilities: number;
  fixedAssets: number;
  additions: number;
  deductions: number;
  zakatBase: number;
  zakatDue: number;
  netIncome: number;
}

export function zakatDeclaration(accounts: Account[]): ZakatResult {
  const bs = balanceSheet(accounts);
  const longTermLiabilities = accounts
    .filter((a) => a.type === "liability" && a.zakatFlag)
    .reduce((s, a) => s + creditBalance(a), 0);
  const fixedAssets = accounts
    .filter((a) => a.type === "asset" && a.zakatFlag)
    .reduce((s, a) => s + debitBalance(a), 0);
  const additions = bs.totalEquity + longTermLiabilities;
  const rawBase = additions - fixedAssets;
  const zakatBase = Math.max(rawBase, 0);
  return {
    equityWithIncome: bs.totalEquity,
    longTermLiabilities,
    fixedAssets,
    additions,
    deductions: fixedAssets,
    zakatBase,
    zakatDue: zakatBase * ZAKAT_RATE,
    netIncome: bs.netIncome,
  };
}

/* ---------------- تصدير Excel ---------------- */

type Row = (string | number)[];

function sheetFrom(rows: Row[], widths: number[]) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = widths.map((w) => ({ wch: w }));
  return ws;
}

export function exportWorkbook(accounts: Account[]) {
  const tb = trialBalanceTotals(accounts);
  const is = incomeStatement(accounts);
  const bs = balanceSheet(accounts);
  const zk = zakatDeclaration(accounts);
  const r2 = (n: number) => Math.round(n * 100) / 100;

  const tbRows: Row[] = [
    ["ميزان المراجعة"],
    ["اسم الحساب", "نوع الحساب", "مدين", "دائن"],
    ...accounts.map((a) => [
      a.name,
      TYPE_LABEL[a.type],
      r2(parseAmount(a.debit)),
      r2(parseAmount(a.credit)),
    ]),
    ["الإجمالي", "", r2(tb.totalDebit), r2(tb.totalCredit)],
    ["الفرق", "", r2(tb.variance), ""],
  ];

  const isRows: Row[] = [
    ["قائمة الدخل"],
    ["البند", "المبلغ (ر.س)"],
    ["الإيرادات", ""],
    ...is.revenues.map((l) => [l.name, r2(l.amount)]),
    ["إجمالي الإيرادات", r2(is.totalRevenue)],
    ["المصروفات", ""],
    ...is.expenses.map((l) => [l.name, r2(l.amount)]),
    ["إجمالي المصروفات", r2(is.totalExpense)],
    ["صافي الربح (الخسارة)", r2(is.netIncome)],
  ];

  const bsRows: Row[] = [
    ["قائمة المركز المالي"],
    ["البند", "المبلغ (ر.س)"],
    ["الأصول", ""],
    ...bs.assets.map((l) => [l.name, r2(l.amount)]),
    ["إجمالي الأصول", r2(bs.totalAssets)],
    ["الالتزامات", ""],
    ...bs.liabilities.map((l) => [l.name, r2(l.amount)]),
    ["إجمالي الالتزامات", r2(bs.totalLiabilities)],
    ["حقوق الملكية", ""],
    ...bs.equity.map((l) => [l.name, r2(l.amount)]),
    ["إجمالي حقوق الملكية", r2(bs.totalEquity)],
    ["إجمالي الالتزامات وحقوق الملكية", r2(bs.totalLiabilities + bs.totalEquity)],
    ["الفرق", r2(bs.variance)],
  ];

  const zkRows: Row[] = [
    ["الإقرار الزكوي — الوعاء الزكوي التقديري"],
    ["البند", "المبلغ (ر.س)"],
    ["حقوق الملكية (شاملة صافي الدخل)", r2(zk.equityWithIncome)],
    ["الالتزامات طويلة الأجل", r2(zk.longTermLiabilities)],
    ["إجمالي الإضافات", r2(zk.additions)],
    ["يُخصم: صافي الأصول الثابتة", r2(zk.fixedAssets)],
    ["الوعاء الزكوي", r2(zk.zakatBase)],
    ["نسبة الزكاة", "2.5%"],
    ["الزكاة المستحقة", r2(zk.zakatDue)],
    ["صافي الربح (الخسارة) للفترة", r2(zk.netIncome)],
  ];

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, sheetFrom(tbRows, [38, 14, 16, 16]), "ميزان المراجعة");
  XLSX.utils.book_append_sheet(wb, sheetFrom(isRows, [42, 18]), "قائمة الدخل");
  XLSX.utils.book_append_sheet(wb, sheetFrom(bsRows, [46, 18]), "المركز المالي");
  XLSX.utils.book_append_sheet(wb, sheetFrom(zkRows, [40, 18]), "الإقرار الزكوي");
  XLSX.writeFile(wb, "القوائم-المالية-والإقرار-الزكوي.xlsx");
}
