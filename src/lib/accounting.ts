import * as XLSX from "xlsx";

export type AccountType =
  | "currentAsset"
  | "nonCurrentAsset"
  | "currentLiability"
  | "nonCurrentLiability"
  | "equity"
  | "revenue"
  | "cogs"
  | "selling"
  | "admin"
  | "other"
  | "zakat";

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  debit: string;
  credit: string;
}

export interface CompanyProfile {
  name: string;
  crNumber: string;
  vatNumber: string;
  fiscalYear: string;
  logo: string; // data URL
}

export const DEFAULT_COMPANY: CompanyProfile = {
  name: "شركة قوائم للتجارة والمقاولات",
  crNumber: "1010123456",
  vatNumber: "300012345600003",
  fiscalYear: "2025",
  logo: "",
};

export const uid = () => Math.random().toString(36).slice(2, 10);

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "currentAsset", label: "أصول متداولة" },
  { value: "nonCurrentAsset", label: "أصول غير متداولة" },
  { value: "currentLiability", label: "التزامات متداولة" },
  { value: "nonCurrentLiability", label: "التزامات غير متداولة" },
  { value: "equity", label: "حقوق ملكية" },
  { value: "revenue", label: "إيرادات" },
  { value: "cogs", label: "تكلفة الإيرادات" },
  { value: "selling", label: "مصاريف بيع وتسويق" },
  { value: "admin", label: "مصاريف إدارية وعمومية" },
  { value: "other", label: "مصروفات أخرى وتمويلية" },
  { value: "zakat", label: "مصروف الزكاة" },
];

export const TYPE_LABEL: Record<AccountType, string> = {
  currentAsset: "أصول متداولة",
  nonCurrentAsset: "أصول غير متداولة",
  currentLiability: "التزامات متداولة",
  nonCurrentLiability: "التزامات غير متداولة",
  equity: "حقوق ملكية",
  revenue: "إيرادات",
  cogs: "تكلفة الإيرادات",
  selling: "مصاريف بيع وتسويق",
  admin: "مصاريف إدارية وعمومية",
  other: "مصروفات أخرى وتمويلية",
  zakat: "مصروف الزكاة",
};

/** ألوان مميزة لكل نوع حساب (شارات ميزان المراجعة والقوائم) */
export const TYPE_BADGE: Record<AccountType, string> = {
  currentAsset: "bg-green-100 text-green-700 ring-1 ring-green-200",
  nonCurrentAsset: "bg-emerald-600/15 text-emerald-800 ring-1 ring-emerald-300",
  currentLiability: "bg-orange-100 text-orange-700 ring-1 ring-orange-200",
  nonCurrentLiability: "bg-amber-500/20 text-amber-800 ring-1 ring-amber-300",
  equity: "bg-purple-100 text-purple-700 ring-1 ring-purple-200",
  revenue: "bg-blue-100 text-blue-700 ring-1 ring-blue-200",
  cogs: "bg-red-100 text-red-700 ring-1 ring-red-200",
  selling: "bg-pink-100 text-pink-700 ring-1 ring-pink-200",
  admin: "bg-rose-200/70 text-rose-800 ring-1 ring-rose-300",
  other: "bg-red-200/60 text-red-800 ring-1 ring-red-300",
  zakat: "bg-slate-200 text-slate-700 ring-1 ring-slate-300",
};

/** لون خفيف لخلفية صف الحساب حسب نوعه */
export const TYPE_ROW: Record<AccountType, string> = {
  currentAsset: "bg-green-50/60",
  nonCurrentAsset: "bg-emerald-50/70",
  currentLiability: "bg-orange-50/60",
  nonCurrentLiability: "bg-amber-50/70",
  equity: "bg-purple-50/60",
  revenue: "bg-blue-50/60",
  cogs: "bg-red-50/60",
  selling: "bg-pink-50/60",
  admin: "bg-rose-50/70",
  other: "bg-red-50/40",
  zakat: "bg-slate-100/70",
};

export const ASSET_TYPES: AccountType[] = ["currentAsset", "nonCurrentAsset"];
export const LIABILITY_TYPES: AccountType[] = [
  "currentLiability",
  "nonCurrentLiability",
];
export const EXPENSE_TYPES: AccountType[] = [
  "cogs",
  "selling",
  "admin",
  "other",
  "zakat",
];
export const isAssetType = (t: AccountType) => ASSET_TYPES.includes(t);
export const isLiabilityType = (t: AccountType) => LIABILITY_TYPES.includes(t);
export const isExpenseType = (t: AccountType) => EXPENSE_TYPES.includes(t);

export const ZAKAT_RATE = 0.025;

export const DEFAULT_ACCOUNTS: Account[] = [
  { id: uid(), name: "النقدية وما في حكمها", type: "currentAsset", debit: "148,000.00", credit: "0.00" },
  { id: uid(), name: "الذمم المدينة", type: "currentAsset", debit: "212,000.00", credit: "0.00" },
  { id: uid(), name: "المخزون", type: "currentAsset", debit: "96,000.00", credit: "0.00" },
  { id: uid(), name: "الممتلكات والآلات والمعدات (صافي)", type: "nonCurrentAsset", debit: "310,000.00", credit: "0.00" },
  { id: uid(), name: "الأصول غير الملموسة", type: "nonCurrentAsset", debit: "60,000.00", credit: "0.00" },
  { id: uid(), name: "الذمم الدائنة", type: "currentLiability", debit: "0.00", credit: "134,000.00" },
  { id: uid(), name: "مصروفات مستحقة", type: "currentLiability", debit: "0.00", credit: "46,000.00" },
  { id: uid(), name: "مخصص الزكاة", type: "currentLiability", debit: "0.00", credit: "18,000.00" },
  { id: uid(), name: "قروض طويلة الأجل", type: "nonCurrentLiability", debit: "0.00", credit: "220,000.00" },
  { id: uid(), name: "رأس المال المدفوع", type: "equity", debit: "0.00", credit: "300,000.00" },
  { id: uid(), name: "الأرباح المبقاة", type: "equity", debit: "0.00", credit: "72,000.00" },
  { id: uid(), name: "الاحتياطي النظامي", type: "equity", debit: "0.00", credit: "30,000.00" },
  { id: uid(), name: "إيرادات المبيعات", type: "revenue", debit: "0.00", credit: "640,000.00" },
  { id: uid(), name: "إيرادات أخرى", type: "revenue", debit: "0.00", credit: "24,000.00" },
  { id: uid(), name: "تكلفة المبيعات", type: "cogs", debit: "352,000.00", credit: "0.00" },
  { id: uid(), name: "مصروفات بيع وتسويق", type: "selling", debit: "84,000.00", credit: "0.00" },
  { id: uid(), name: "مصروفات عمومية وإدارية", type: "admin", debit: "108,000.00", credit: "0.00" },
  { id: uid(), name: "مصروف الإهلاك", type: "admin", debit: "72,000.00", credit: "0.00" },
  { id: uid(), name: "أعباء تمويلية", type: "other", debit: "24,000.00", credit: "0.00" },
  { id: uid(), name: "مصروف الزكاة", type: "zakat", debit: "18,000.00", credit: "0.00" },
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
  cogs: StatementLine[];
  selling: StatementLine[];
  admin: StatementLine[];
  other: StatementLine[];
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  totalSelling: number;
  totalAdmin: number;
  totalOperatingExpenses: number;
  operatingProfit: number;
  totalOther: number;
  totalExpense: number;
  netIncome: number;
  grossMargin: number;
  operatingMargin: number;
  netMargin: number;
}

const linesOf = (accounts: Account[], type: AccountType, credit = false) =>
  accounts
    .filter((a) => a.type === type)
    .map((a) => ({
      id: a.id,
      name: a.name,
      amount: credit ? creditBalance(a) : debitBalance(a),
    }));

const sum = (ls: StatementLine[]) => ls.reduce((s, l) => s + l.amount, 0);

export function incomeStatement(accounts: Account[]): IncomeStatement {
  const revenues = linesOf(accounts, "revenue", true);
  const cogs = linesOf(accounts, "cogs");
  const selling = linesOf(accounts, "selling");
  const admin = linesOf(accounts, "admin");
  const other = linesOf(accounts, "other");

  const totalRevenue = sum(revenues);
  const totalCogs = sum(cogs);
  const grossProfit = totalRevenue - totalCogs;
  const totalSelling = sum(selling);
  const totalAdmin = sum(admin);
  const totalOperatingExpenses = totalSelling + totalAdmin;
  const operatingProfit = grossProfit - totalOperatingExpenses;
  const totalOther = sum(other);
  const netIncome = operatingProfit - totalOther;
  const pct = (n: number) => (totalRevenue ? n / totalRevenue : 0);

  return {
    revenues,
    cogs,
    selling,
    admin,
    other,
    totalRevenue,
    totalCogs,
    grossProfit,
    totalSelling,
    totalAdmin,
    totalOperatingExpenses,
    operatingProfit,
    totalOther,
    totalExpense: totalCogs + totalOperatingExpenses + totalOther,
    netIncome,
    grossMargin: pct(grossProfit),
    operatingMargin: pct(operatingProfit),
    netMargin: pct(netIncome),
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
  const assets = linesOf(accounts, "asset");
  const liabilities = linesOf(accounts, "liability", true);

  const equityAccounts = accounts.filter((a) => a.type === "equity");
  const retainedIndex = equityAccounts.findIndex((a) =>
    RETAINED_PATTERN.test(a.name),
  );
  const equity: StatementLine[] = equityAccounts.map((a) => ({
    id: a.id,
    name: a.name,
    amount: creditBalance(a),
  }));
  const netLine = {
    id: "net-income",
    name:
      retainedIndex >= 0
        ? "صافي ربح (خسارة) الفترة — مرحّل من قائمة الدخل"
        : "الأرباح المبقاة — صافي ربح (خسارة) الفترة",
    amount: netIncome,
  };
  if (retainedIndex >= 0) equity.splice(retainedIndex + 1, 0, netLine);
  else equity.push(netLine);

  const totalAssets = sum(assets);
  const totalLiabilities = sum(liabilities);
  const totalEquity = sum(equity);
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
  const zakatBase = Math.max(additions - fixedAssets, 0);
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

/* ---------------- استيراد ميزان المراجعة ---------------- */

const TYPE_ALIASES: { re: RegExp; type: AccountType }[] = [
  { re: /(تكلفة|تكاليف|cogs|cost of)/i, type: "cogs" },
  { re: /(بيع|تسويق|selling|marketing)/i, type: "selling" },
  { re: /(إدار|اداري|عمومي|g&a|admin|general)/i, type: "admin" },
  { re: /(إيراد|ايراد|مبيعات|revenue|sales|income)/i, type: "revenue" },
  { re: /(حقوق|رأس المال|راس المال|احتياطي|equity|capital)/i, type: "equity" },
  { re: /(التزام|مطلوب|دائن|قرض|liabilit|payable|loan)/i, type: "liability" },
  { re: /(أصل|اصول|أصول|مدين|نقد|مخزون|asset|cash)/i, type: "asset" },
  { re: /(مصروف|مصاريف|expense|تمويل|finance)/i, type: "other" },
];

function normalizeType(raw: unknown): AccountType {
  const s = String(raw ?? "").trim();
  if (!s) return "asset";
  const exact = ACCOUNT_TYPES.find((t) => t.value === s || t.label === s);
  if (exact) return exact.value;
  for (const a of TYPE_ALIASES) if (a.re.test(s)) return a.type;
  return "asset";
}

const pick = (row: Record<string, unknown>, keys: RegExp) => {
  const k = Object.keys(row).find((key) => keys.test(key.trim()));
  return k ? row[k] : undefined;
};

/** يقرأ ملف CSV أو Excel ويحوّله إلى حسابات ميزان المراجعة */
export async function parseTrialBalanceFile(file: File): Promise<Account[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", codepage: 65001 });
  const first = wb.SheetNames[0];
  if (!first) throw new Error("الملف لا يحتوي على أوراق عمل");
  const ws = wb.Sheets[first];
  if (!ws) throw new Error("تعذر قراءة ورقة العمل");
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: "",
  });

  const accounts: Account[] = [];
  for (const row of json) {
    const name = String(
      pick(row, /(اسم الحساب|الحساب|account|name|البيان)/i) ?? "",
    ).trim();
    if (!name) continue;
    const debit = parseAmount(
      String(pick(row, /(مدين|debit|dr)/i) ?? "0"),
    );
    const credit = parseAmount(
      String(pick(row, /(دائن|credit|cr)/i) ?? "0"),
    );
    if (!name && !debit && !credit) continue;
    if (/^(الإجمالي|الاجمالي|المجموع|total|الفرق)/i.test(name)) continue;
    const type = normalizeType(
      pick(row, /(نوع الحساب|النوع|type|التصنيف|category)/i) ?? name,
    );
    const zakatRaw = String(pick(row, /(زكوي|zakat|ثابت|طويل)/i) ?? "").trim();
    const account: Account = {
      id: uid(),
      name,
      type,
      debit: fmt(debit),
      credit: fmt(credit),
    };
    if (/^(نعم|1|true|yes|y)$/i.test(zakatRaw)) account.zakatFlag = true;
    accounts.push(account);
  }
  if (!accounts.length)
    throw new Error(
      "لم يتم العثور على حسابات. تأكد من وجود أعمدة: اسم الحساب، نوع الحساب، مدين، دائن",
    );
  return accounts;
}

/** قالب استيراد فارغ */
export function downloadImportTemplate() {
  const rows: Row[] = [
    ["اسم الحساب", "نوع الحساب", "مدين", "دائن", "زكوي"],
    ["النقدية وما في حكمها", "أصول", 100000, 0, ""],
    ["الممتلكات والآلات والمعدات (صافي)", "أصول", 250000, 0, "نعم"],
    ["الذمم الدائنة", "التزامات", 0, 80000, ""],
    ["رأس المال المدفوع", "حقوق ملكية", 0, 270000, ""],
    ["إيرادات المبيعات", "إيرادات", 0, 500000, ""],
    ["تكلفة المبيعات", "تكلفة الإيرادات", 300000, 0, ""],
    ["مصروفات بيع وتسويق", "مصاريف بيع وتسويق", 60000, 0, ""],
    ["مصروفات عمومية وإدارية", "مصاريف إدارية وعمومية", 140000, 0, ""],
  ];
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, sheetFrom(rows, [40, 24, 16, 16, 10]), "ميزان المراجعة");
  XLSX.writeFile(wb, "قالب-ميزان-المراجعة.xlsx");
}

/* ---------------- تصدير Excel ---------------- */

type Row = (string | number)[];

function sheetFrom(rows: Row[], widths: number[]) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = widths.map((w) => ({ wch: w }));
  return ws;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function companyRows(c: CompanyProfile, title: string): Row[] {
  return [
    [c.name || "—"],
    [`السجل التجاري: ${c.crNumber || "—"} · الرقم الضريبي: ${c.vatNumber || "—"}`],
    [`${title} · السنة المالية ${c.fiscalYear || "—"}`],
    [""],
  ];
}

export function exportWorkbook(
  accounts: Account[],
  company: CompanyProfile,
  notes: FinancialNote[] = [],
) {
  const tb = trialBalanceTotals(accounts);
  const is = incomeStatement(accounts);
  const bs = balanceSheet(accounts);
  const zk = zakatDeclaration(accounts);

  const tbRows: Row[] = [
    ...companyRows(company, "ميزان المراجعة"),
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
    ...companyRows(company, "قائمة الدخل"),
    ["البند", "المبلغ (ر.س)"],
    ["الإيرادات", ""],
    ...is.revenues.map((l) => [l.name, r2(l.amount)]),
    ["إجمالي الإيرادات", r2(is.totalRevenue)],
    ["تكلفة الإيرادات", ""],
    ...is.cogs.map((l) => [l.name, r2(-l.amount)]),
    ["إجمالي تكلفة الإيرادات", r2(-is.totalCogs)],
    ["مجمل الربح", r2(is.grossProfit)],
    ["المصاريف التشغيلية", ""],
    ...is.selling.map((l) => [l.name, r2(-l.amount)]),
    ...is.admin.map((l) => [l.name, r2(-l.amount)]),
    ["إجمالي المصاريف التشغيلية", r2(-is.totalOperatingExpenses)],
    ["الربح التشغيلي", r2(is.operatingProfit)],
    ["مصروفات أخرى وتمويلية", ""],
    ...is.other.map((l) => [l.name, r2(-l.amount)]),
    ["صافي الربح (الخسارة)", r2(is.netIncome)],
  ];

  const bsRows: Row[] = [
    ...companyRows(company, "قائمة المركز المالي"),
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
    ...companyRows(company, "الإقرار الزكوي — الوعاء الزكوي التقديري"),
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
  XLSX.utils.book_append_sheet(wb, sheetFrom(tbRows, [38, 22, 16, 16]), "ميزان المراجعة");
  XLSX.utils.book_append_sheet(wb, sheetFrom(isRows, [42, 18]), "قائمة الدخل");
  XLSX.utils.book_append_sheet(wb, sheetFrom(bsRows, [46, 18]), "المركز المالي");
  XLSX.utils.book_append_sheet(wb, sheetFrom(zkRows, [40, 18]), "الإقرار الزكوي");
  if (notes.length) {
    const nRows: Row[] = [
      ...companyRows(company, "الإيضاحات المتممة"),
      ["الإيضاح", "النص"],
      ...notes.map((n) => [n.title, n.body]),
    ];
    XLSX.utils.book_append_sheet(wb, sheetFrom(nRows, [34, 110]), "الإيضاحات المتممة");
  }
  XLSX.writeFile(wb, `القوائم-المالية-${company.fiscalYear || ""}.xlsx`);
}

/* ---------------- الإيضاحات المتممة ---------------- */

export interface FinancialNote {
  id: string;
  title: string;
  body: string;
}

const pctText = (n: number) => `${(n * 100).toFixed(1)}%`;

export function generateNotes(
  accounts: Account[],
  company: CompanyProfile,
): FinancialNote[] {
  const is = incomeStatement(accounts);
  const bs = balanceSheet(accounts);
  const zk = zakatDeclaration(accounts);
  const tb = trialBalanceTotals(accounts);
  const name = company.name || "المنشأة";
  const fy = company.fiscalYear || "الحالية";
  const find = (re: RegExp) =>
    accounts.filter((a) => re.test(a.name)).reduce(
      (s, a) => s + Math.abs(debitBalance(a) || creditBalance(a)),
      0,
    );
  const receivables = find(/(ذمم\s*ال?مدينة|الذمم المدينة|مدينون|receivab)/i);
  const inventory = find(/(مخزون|بضاعة|inventor)/i);
  const depreciation = find(/(إهلاك|اهلاك|استهلاك|deprec)/i);
  const ppe = accounts
    .filter((a) => a.type === "asset" && a.zakatFlag)
    .reduce((s, a) => s + debitBalance(a), 0);
  const loans = zk.longTermLiabilities;

  const notes: FinancialNote[] = [
    {
      id: "n1",
      title: "1 · معلومات عن المنشأة",
      body: `${name}، سجل تجاري رقم ${company.crNumber || "—"} والرقم الضريبي ${company.vatNumber || "—"}، منشأة قائمة في المملكة العربية السعودية. تغطي هذه القوائم المالية السنة المنتهية في 31 ديسمبر ${fy}، وتُعرض جميع المبالغ بالريال السعودي ما لم يُذكر خلاف ذلك.`,
    },
    {
      id: "n2",
      title: "2 · أسس الإعداد",
      body: `أُعدّت القوائم المالية وفقًا للمعايير الدولية للتقرير المالي (IFRS) المعتمدة في المملكة العربية السعودية والمعايير والإصدارات الأخرى المعتمدة من الهيئة السعودية للمراجعين والمحاسبين (SOCPA)، وعلى أساس التكلفة التاريخية ومبدأ الاستحقاق ومبدأ الاستمرارية. بلغ إجمالي أرصدة ميزان المراجعة ${fmt(tb.totalDebit)} ر.س مدينة مقابل ${fmt(tb.totalCredit)} ر.س دائنة${tb.balanced ? "، وهو متوازن" : `، بفرق قدره ${fmt(tb.variance)} ر.س يستوجب المراجعة قبل الاعتماد`}.`,
    },
    {
      id: "n3",
      title: "3 · الإيرادات وتكلفة الإيرادات",
      body: `تُعترف الإيرادات وفق المعيار الدولي للتقرير المالي رقم 15 عند نقل السيطرة على البضاعة أو الخدمة للعميل. بلغت الإيرادات للفترة ${fmt(is.totalRevenue)} ر.س مقابل تكلفة إيرادات قدرها ${fmt(is.totalCogs)} ر.س، ليصل مجمل الربح إلى ${fmt(is.grossProfit)} ر.س بهامش ${pctText(is.grossMargin)} من الإيرادات.`,
    },
    {
      id: "n4",
      title: "4 · المصاريف التشغيلية ونتيجة الأعمال",
      body: `بلغت مصاريف البيع والتسويق ${fmt(is.totalSelling)} ر.س والمصاريف الإدارية والعمومية ${fmt(is.totalAdmin)} ر.س، بإجمالي مصاريف تشغيلية قدره ${fmt(is.totalOperatingExpenses)} ر.س. وعليه بلغ الربح التشغيلي ${fmt(is.operatingProfit)} ر.س بهامش ${pctText(is.operatingMargin)}، وبعد المصروفات الأخرى والأعباء التمويلية البالغة ${fmt(is.totalOther)} ر.س بلغ ${is.netIncome >= 0 ? "صافي الربح" : "صافي الخسارة"} ${fmt(is.netIncome)} ر.س بهامش ${pctText(is.netMargin)}.`,
    },
    {
      id: "n5",
      title: "5 · الممتلكات والآلات والمعدات وسياسة الإهلاك",
      body: `تُقاس الممتلكات والآلات والمعدات بالتكلفة ناقصًا الإهلاك المتراكم وخسائر الانخفاض في القيمة. يُحتسب الإهلاك بطريقة القسط الثابت على مدى الأعمار الإنتاجية المقدرة للأصول (المباني 20–33 سنة، الآلات والمعدات 5–10 سنوات، السيارات 4–5 سنوات، الأثاث والأجهزة 4–7 سنوات). بلغ صافي القيمة الدفترية للأصول الثابتة وغير الملموسة ${fmt(ppe)} ر.س${depreciation ? `، وبلغ مصروف الإهلاك والاستهلاك المحمّل على الفترة ${fmt(depreciation)} ر.س` : ""}.`,
    },
    {
      id: "n6",
      title: "6 · المخزون والذمم المدينة",
      body: `يُقاس المخزون بالتكلفة أو صافي القيمة القابلة للتحقق أيهما أقل، وبلغ رصيده ${fmt(inventory)} ر.س. وتُقاس الذمم المدينة بالتكلفة المطفأة ناقصًا مخصص الخسائر الائتمانية المتوقعة وفق المعيار الدولي رقم 9، وبلغ رصيدها ${fmt(receivables)} ر.س، وتمثل ${bs.totalAssets ? pctText(receivables / bs.totalAssets) : "0.0%"} من إجمالي الأصول.`,
    },
    {
      id: "n7",
      title: "7 · الزكاة الشرعية",
      body: `تخضع المنشأة لأحكام وأنظمة هيئة الزكاة والضريبة والجمارك. احتُسب الوعاء الزكوي التقديري على أساس حقوق الملكية البالغة ${fmt(zk.equityWithIncome)} ر.س مضافًا إليها الالتزامات طويلة الأجل ${fmt(zk.longTermLiabilities)} ر.س ومخصومًا منها صافي الأصول الثابتة ${fmt(zk.fixedAssets)} ر.س، ليبلغ ${fmt(zk.zakatBase)} ر.س. وعليه تبلغ الزكاة المستحقة بنسبة 2.5% مبلغ ${fmt(zk.zakatDue)} ر.س، ويُحمّل المبلغ على قائمة الدخل ويُدرج ضمن المطلوبات المتداولة.`,
    },
    {
      id: "n8",
      title: "8 · القروض والالتزامات",
      body: loans
        ? `بلغت الالتزامات طويلة الأجل ${fmt(loans)} ر.س، وتُقاس لاحقًا بالتكلفة المطفأة باستخدام طريقة معدل الفائدة الفعلي. بلغ إجمالي الالتزامات ${fmt(bs.totalLiabilities)} ر.س، وتمثل ${bs.totalAssets ? pctText(bs.totalLiabilities / bs.totalAssets) : "0.0%"} من إجمالي الأصول.`
        : `لا توجد التزامات طويلة الأجل مسجلة في تاريخ القوائم المالية. بلغ إجمالي الالتزامات المتداولة ${fmt(bs.totalLiabilities)} ر.س.`,
    },
    {
      id: "n9",
      title: "9 · حقوق الملكية",
      body: `بلغ إجمالي حقوق الملكية ${fmt(bs.totalEquity)} ر.س شاملةً ${is.netIncome >= 0 ? "صافي ربح" : "صافي خسارة"} الفترة البالغ ${fmt(is.netIncome)} ر.س المرحّل إلى الأرباح المبقاة. وتُجنّب المنشأة احتياطيًا نظاميًا وفقًا لنظام الشركات في المملكة العربية السعودية.`,
    },
    {
      id: "n10",
      title: "10 · مراجعة الاتساق والأحداث اللاحقة",
      body: `${bs.balanced ? "تتوازن قائمة المركز المالي: الأصول تساوي مجموع الالتزامات وحقوق الملكية." : `يوجد فرق قدره ${fmt(bs.variance)} ر.س بين الأصول ومجموع الالتزامات وحقوق الملكية يستلزم تسويته قبل الاعتماد.`} لم تقع أحداث لاحقة جوهرية بعد تاريخ قائمة المركز المالي تستوجب الإفصاح أو التعديل حتى تاريخ اعتماد هذه القوائم.`,
    },
  ];

  const anomalies = detectAnomalies(accounts);
  if (anomalies.length) {
    notes.push({
      id: "n11",
      title: "11 · ملاحظات المراجعة على الأرصدة",
      body: anomalies.join(" · "),
    });
  }
  return notes;
}

/** ملاحظات آلية على الأرصدة الشاذة في ميزان المراجعة */
export function detectAnomalies(accounts: Account[]): string[] {
  const out: string[] = [];
  const is = incomeStatement(accounts);
  const tb = trialBalanceTotals(accounts);
  if (!tb.balanced)
    out.push(`ميزان المراجعة غير متوازن بفرق ${fmt(tb.variance)} ر.س`);
  for (const a of accounts) {
    const d = parseAmount(a.debit);
    const c = parseAmount(a.credit);
    if (d > 0 && c > 0)
      out.push(`الحساب «${a.name}» يحمل رصيدًا مدينًا ودائنًا في آنٍ واحد`);
    if (!a.name.trim() && (d || c)) out.push("يوجد حساب بمبلغ دون اسم");
    if ((a.type === "asset" || isExpenseType(a.type)) && debitBalance(a) < 0)
      out.push(`الحساب «${a.name}» ذو طبيعة مدينة لكنه يظهر برصيد دائن`);
    if ((a.type === "liability" || a.type === "equity" || a.type === "revenue") && creditBalance(a) < 0)
      out.push(`الحساب «${a.name}» ذو طبيعة دائنة لكنه يظهر برصيد مدين`);
  }
  if (is.totalRevenue && is.grossMargin < 0)
    out.push("مجمل الربح سالب: تكلفة الإيرادات تتجاوز الإيرادات");
  if (is.totalRevenue && is.totalOperatingExpenses / is.totalRevenue > 0.6)
    out.push("المصاريف التشغيلية تتجاوز 60% من الإيرادات وتستدعي التحليل");
  if (!accounts.some((a) => a.type === "cogs") && is.totalRevenue)
    out.push("لا توجد حسابات تكلفة إيرادات مقابل الإيرادات المسجلة");
  return out;
}
