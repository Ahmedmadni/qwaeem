import { useMemo, useState } from "react";
import {
  ACCOUNT_TYPES,
  DEFAULT_ACCOUNTS,
  TYPE_BADGE,
  TYPE_LABEL,
  ZAKAT_RATE,
  balanceSheet,
  exportWorkbook,
  fmt,
  incomeStatement,
  parseAmount,
  trialBalanceTotals,
  uid,
  zakatDeclaration,
  type Account,
  type AccountType,
  type StatementLine,
} from "@/lib/accounting";

type TabKey = "trial" | "income" | "balance" | "zakat";

const TABS: { key: TabKey; label: string; sub: string }[] = [
  { key: "trial", label: "ميزان المراجعة", sub: "إدخال الحسابات" },
  { key: "income", label: "قائمة الدخل", sub: "تُحتسب تلقائيًا" },
  { key: "balance", label: "قائمة المركز المالي", sub: "تُحتسب تلقائيًا" },
  { key: "zakat", label: "الإقرار الزكوي", sub: "هيئة الزكاة والضريبة" },
];

export function QawaemDashboard() {
  const [accounts, setAccounts] = useState<Account[]>(DEFAULT_ACCOUNTS);
  const [tab, setTab] = useState<TabKey>("trial");

  const tb = useMemo(() => trialBalanceTotals(accounts), [accounts]);
  const is = useMemo(() => incomeStatement(accounts), [accounts]);
  const bs = useMemo(() => balanceSheet(accounts), [accounts]);
  const zk = useMemo(() => zakatDeclaration(accounts), [accounts]);

  const update = (id: string, patch: Partial<Account>) =>
    setAccounts((s) => s.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  const add = () =>
    setAccounts((s) => [
      ...s,
      { id: uid(), name: "", type: "asset", debit: "0.00", credit: "0.00" },
    ]);
  const remove = (id: string) =>
    setAccounts((s) => s.filter((a) => a.id !== id));

  return (
    <div dir="rtl" className="min-h-screen w-full bg-slate-50 text-slate-900">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-32 h-[520px] w-[520px] rounded-full bg-blue-300/40 blur-3xl" />
        <div className="absolute -right-24 top-40 h-[460px] w-[460px] rounded-full bg-cyan-300/40 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[380px] w-[380px] rounded-full bg-indigo-300/30 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-6">
        {/* الترويسة */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/70 bg-white/60 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/30">
              <span className="text-lg font-extrabold">ق</span>
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                قوائم — مولّد القوائم المالية والإقرار الزكوي
              </h1>
              <p className="truncate text-xs font-medium text-slate-500">
                وفق المعايير المحاسبية السعودية · السنة المالية 2025
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => exportWorkbook(accounts)}
            className="rounded-xl bg-gradient-to-r from-slate-800 to-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-slate-900/20 transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            تصدير إلى Excel
          </button>
        </header>

        {/* شريط الحالة */}
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi
            label="إجمالي المدين"
            value={fmt(tb.totalDebit)}
          />
          <Kpi label="إجمالي الدائن" value={fmt(tb.totalCredit)} />
          <Kpi
            label="صافي الربح (الخسارة)"
            value={fmt(is.netIncome)}
            tone={is.netIncome >= 0 ? "good" : "bad"}
          />
          <Kpi
            label="الزكاة المستحقة (2.5%)"
            value={fmt(zk.zakatDue)}
            tone="brand"
          />
        </div>

        <StatusBanner
          balanced={tb.balanced}
          variance={tb.variance}
          bsBalanced={bs.balanced}
          bsVariance={bs.variance}
        />

        {/* التبويبات */}
        <nav className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-white/70 bg-white/60 p-2 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:grid-cols-4">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-current={tab === t.key}
              className={`rounded-xl px-3 py-2 text-right transition-colors ${
                tab === t.key
                  ? "bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/25"
                  : "text-slate-600 hover:bg-white/80"
              }`}
            >
              <span className="block text-sm font-bold">{t.label}</span>
              <span
                className={`block text-[11px] ${tab === t.key ? "text-white/75" : "text-slate-400"}`}
              >
                {t.sub}
              </span>
            </button>
          ))}
        </nav>

        {tab === "trial" && (
          <TrialBalanceTab
            accounts={accounts}
            totals={tb}
            onUpdate={update}
            onAdd={add}
            onRemove={remove}
          />
        )}
        {tab === "income" && <IncomeTab is={is} />}
        {tab === "balance" && <BalanceTab bs={bs} />}
        {tab === "zakat" && <ZakatTab zk={zk} />}

        <p className="mt-6 text-center text-[11px] font-medium text-slate-400">
          قوائم · الأرقام لأغراض العرض · الوعاء الزكوي تقديري ولا يغني عن الإقرار
          المعتمد من هيئة الزكاة والضريبة والجمارك
        </p>
      </div>
    </div>
  );
}

/* ---------- عناصر مشتركة ---------- */

function Kpi({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "bad" | "brand";
}) {
  const color =
    tone === "good"
      ? "text-good"
      : tone === "bad"
        ? "text-bad"
        : tone === "brand"
          ? "text-brand"
          : "text-slate-900";
  return (
    <div className="rounded-2xl border border-white/70 bg-white/60 p-3 shadow-sm backdrop-blur-xl">
      <p className="truncate text-[11px] font-semibold text-slate-400">{label}</p>
      <p
        dir="ltr"
        className={`mt-1 text-right font-mono text-lg font-bold tabular-nums sm:text-xl ${color}`}
      >
        {value}
      </p>
    </div>
  );
}

function StatusBanner({
  balanced,
  variance,
  bsBalanced,
  bsVariance,
}: {
  balanced: boolean;
  variance: number;
  bsBalanced: boolean;
  bsVariance: number;
}) {
  const ok = balanced && bsBalanced;
  const cls = ok
    ? "border-emerald-300/60 bg-gradient-to-l from-emerald-50/80 to-teal-50/70 text-emerald-800"
    : "border-red-300/60 bg-gradient-to-l from-red-50/80 to-rose-50/60 text-red-800";
  return (
    <div
      className={`mb-5 flex items-center gap-3 rounded-2xl border p-4 shadow-sm backdrop-blur-md transition-colors ${cls}`}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/60">
        <span
          className={`size-3 rounded-full ring-4 ${ok ? "bg-good ring-good/20" : "bg-bad ring-bad/20"}`}
        />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold">
          {ok
            ? "ميزان المراجعة والمركز المالي متوازنان"
            : !balanced
              ? "ميزان المراجعة غير متوازن"
              : "قائمة المركز المالي غير متوازنة"}
        </p>
        <p className="truncate text-xs font-medium opacity-80">
          {ok
            ? "مجموع المدين = مجموع الدائن · الأصول = الالتزامات + حقوق الملكية"
            : !balanced
              ? `الفرق بين المدين والدائن: ${fmt(variance)} ر.س`
              : `فرق المركز المالي: ${fmt(bsVariance)} ر.س`}
        </p>
      </div>
    </div>
  );
}

function Card({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/70 bg-white/60 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-700">{title}</h2>
        {badge && (
          <span className="rounded-md bg-slate-900/5 px-2 py-0.5 text-[11px] font-bold text-slate-500">
            {badge}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

function Row({
  name,
  amount,
  strong,
  tone,
  hint,
}: {
  name: string;
  amount: number;
  strong?: boolean;
  tone?: "good" | "bad" | "brand";
  hint?: string;
}) {
  const color =
    tone === "good"
      ? "text-good"
      : tone === "bad"
        ? "text-bad"
        : tone === "brand"
          ? "text-brand"
          : "text-slate-900";
  return (
    <div
      className={`flex items-center justify-between gap-3 py-2 ${
        strong ? "border-t-2 border-slate-900/10 font-bold" : "border-b border-slate-100"
      }`}
    >
      <div className="min-w-0">
        <p
          className={`truncate text-sm ${strong ? "font-bold text-slate-900" : "font-medium text-slate-600"}`}
        >
          {name}
        </p>
        {hint && <p className="truncate text-[11px] text-slate-400">{hint}</p>}
      </div>
      <span
        dir="ltr"
        className={`shrink-0 font-mono text-sm tabular-nums ${strong ? "text-base font-bold" : "font-semibold"} ${color}`}
      >
        {fmt(amount)}
      </span>
    </div>
  );
}

const rows = (lines: StatementLine[]) =>
  lines.map((l) => <Row key={l.id} name={l.name || "—"} amount={l.amount} />);

/* ---------- ميزان المراجعة ---------- */

function TrialBalanceTab({
  accounts,
  totals,
  onUpdate,
  onAdd,
  onRemove,
}: {
  accounts: Account[];
  totals: ReturnType<typeof trialBalanceTotals>;
  onUpdate: (id: string, patch: Partial<Account>) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <Card title="ميزان المراجعة" badge={`${accounts.length} حساب`}>
      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-[minmax(0,1fr)_130px_120px_120px_36px] gap-2 border-b border-slate-200 pb-2 text-[11px] font-bold text-slate-400">
            <span>اسم الحساب</span>
            <span>نوع الحساب</span>
            <span className="text-left">مدين</span>
            <span className="text-left">دائن</span>
            <span />
          </div>

          {accounts.map((a) => {
            const flagLabel =
              a.type === "asset"
                ? "أصل ثابت"
                : a.type === "liability"
                  ? "طويل الأجل"
                  : null;
            return (
              <div
                key={a.id}
                className="group grid grid-cols-[minmax(0,1fr)_130px_120px_120px_36px] items-center gap-2 border-b border-slate-100 py-1.5"
              >
                <div className="min-w-0">
                  <input
                    value={a.name}
                    placeholder="اسم الحساب"
                    onChange={(e) => onUpdate(a.id, { name: e.target.value })}
                    className="w-full bg-transparent text-sm font-medium text-slate-700 outline-none placeholder:text-slate-300 focus:text-slate-900"
                  />
                  {flagLabel && (
                    <label className="mt-0.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-400">
                      <input
                        type="checkbox"
                        checked={!!a.zakatFlag}
                        onChange={(e) =>
                          onUpdate(a.id, { zakatFlag: e.target.checked })
                        }
                        className="size-3 accent-blue-600"
                      />
                      {flagLabel} (للوعاء الزكوي)
                    </label>
                  )}
                </div>

                <select
                  value={a.type}
                  onChange={(e) =>
                    onUpdate(a.id, { type: e.target.value as AccountType })
                  }
                  className={`rounded-md px-2 py-1 text-xs font-bold outline-none ${TYPE_BADGE[a.type]}`}
                >
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t.value} value={t.value} className="bg-white text-slate-700">
                      {t.label}
                    </option>
                  ))}
                </select>

                <AmountInput
                  value={a.debit}
                  onChange={(v) => onUpdate(a.id, { debit: v })}
                />
                <AmountInput
                  value={a.credit}
                  onChange={(v) => onUpdate(a.id, { credit: v })}
                />

                <button
                  type="button"
                  aria-label={`حذف ${a.name || "الحساب"}`}
                  onClick={() => onRemove(a.id)}
                  className="rounded-md px-1 text-slate-300 transition hover:text-bad"
                >
                  ✕
                </button>
              </div>
            );
          })}

          <div className="grid grid-cols-[minmax(0,1fr)_130px_120px_120px_36px] items-center gap-2 border-t-2 border-slate-900/10 pt-3 text-sm font-bold">
            <span>الإجمالي</span>
            <span />
            <span dir="ltr" className="text-left font-mono tabular-nums">
              {fmt(totals.totalDebit)}
            </span>
            <span dir="ltr" className="text-left font-mono tabular-nums">
              {fmt(totals.totalCredit)}
            </span>
            <span />
          </div>
        </div>
      </div>

      <div
        className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${
          totals.balanced
            ? "bg-good/10 text-good"
            : "bg-bad/10 text-bad"
        }`}
      >
        <span>
          {totals.balanced
            ? "الميزان متوازن: مجموع المدين = مجموع الدائن"
            : "الميزان غير متوازن"}
        </span>
        <span dir="ltr" className="font-mono tabular-nums">
          الفرق {fmt(totals.variance)}
        </span>
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="mt-3 w-full rounded-lg border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-400 transition-colors hover:border-brand/40 hover:text-brand"
      >
        + إضافة حساب
      </button>
    </Card>
  );
}

function AmountInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      value={value}
      inputMode="decimal"
      dir="ltr"
      onChange={(e) => onChange(e.target.value)}
      onBlur={(e) => onChange(fmt(parseAmount(e.target.value)))}
      className="w-full rounded-md bg-white/60 px-2 py-1 text-left font-mono text-sm font-semibold tabular-nums text-slate-900 outline-none focus:ring-2 focus:ring-brand/30"
    />
  );
}

/* ---------- قائمة الدخل ---------- */

function IncomeTab({ is }: { is: ReturnType<typeof incomeStatement> }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card title="الإيرادات" badge="مرحّلة من ميزان المراجعة">
        {is.revenues.length ? rows(is.revenues) : <Empty />}
        <Row name="إجمالي الإيرادات" amount={is.totalRevenue} strong />
      </Card>
      <Card title="المصروفات" badge="مرحّلة من ميزان المراجعة">
        {is.expenses.length ? rows(is.expenses) : <Empty />}
        <Row name="إجمالي المصروفات" amount={is.totalExpense} strong />
      </Card>
      <div className="lg:col-span-2">
        <Card title="صافي الربح / الخسارة">
          <Row name="إجمالي الإيرادات" amount={is.totalRevenue} />
          <Row name="ناقصًا: إجمالي المصروفات" amount={-is.totalExpense} />
          <Row
            name={is.netIncome >= 0 ? "صافي الربح" : "صافي الخسارة"}
            amount={is.netIncome}
            strong
            tone={is.netIncome >= 0 ? "good" : "bad"}
            hint="يُرحّل تلقائيًا إلى الأرباح المبقاة في قائمة المركز المالي"
          />
        </Card>
      </div>
    </div>
  );
}

/* ---------- المركز المالي ---------- */

function BalanceTab({ bs }: { bs: ReturnType<typeof balanceSheet> }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card title="الأصول">
        {bs.assets.length ? rows(bs.assets) : <Empty />}
        <Row name="إجمالي الأصول" amount={bs.totalAssets} strong />
      </Card>
      <Card title="الالتزامات">
        {bs.liabilities.length ? rows(bs.liabilities) : <Empty />}
        <Row name="إجمالي الالتزامات" amount={bs.totalLiabilities} strong />
      </Card>
      <Card title="حقوق الملكية" badge="شاملة صافي الدخل">
        {bs.equity.map((l) =>
          l.id === "net-income" ? (
            <Row
              key={l.id}
              name={l.name || "—"}
              amount={l.amount}
              tone={l.amount >= 0 ? "good" : "bad"}
            />
          ) : (
            <Row key={l.id} name={l.name || "—"} amount={l.amount} />
          ),
        )}
        <Row name="إجمالي حقوق الملكية" amount={bs.totalEquity} strong />
      </Card>
      <div className="lg:col-span-3">
        <Card title="التحقق اللحظي للميزانية" badge="الأصول = الالتزامات + حقوق الملكية">
          <Row name="إجمالي الأصول" amount={bs.totalAssets} />
          <Row
            name="إجمالي الالتزامات وحقوق الملكية"
            amount={bs.totalLiabilities + bs.totalEquity}
          />
          <Row
            name="الفرق"
            amount={bs.variance}
            strong
            tone={bs.balanced ? "good" : "bad"}
            hint={
              bs.balanced
                ? "القائمة متوازنة"
                : "راجع ميزان المراجعة: يوجد فرق في الأرصدة"
            }
          />
        </Card>
      </div>
    </div>
  );
}

/* ---------- الإقرار الزكوي ---------- */

function ZakatTab({ zk }: { zk: ReturnType<typeof zakatDeclaration> }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Card title="احتساب الوعاء الزكوي" badge="هيئة الزكاة والضريبة والجمارك">
          <Row
            name="حقوق الملكية (شاملة صافي دخل الفترة)"
            amount={zk.equityWithIncome}
          />
          <Row
            name="يُضاف: الالتزامات طويلة الأجل"
            amount={zk.longTermLiabilities}
            hint="الحسابات المُعلّمة كـ«طويل الأجل» في ميزان المراجعة"
          />
          <Row name="إجمالي الإضافات" amount={zk.additions} />
          <Row
            name="يُخصم: صافي الأصول الثابتة"
            amount={-zk.fixedAssets}
            hint="الحسابات المُعلّمة كـ«أصل ثابت» في ميزان المراجعة"
          />
          <Row
            name="الوعاء الزكوي"
            amount={zk.zakatBase}
            strong
            tone="brand"
          />
        </Card>
      </div>
      <Card title="الزكاة المستحقة">
        <div className="rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-5 text-center text-white shadow-md shadow-blue-500/25">
          <p className="text-xs font-semibold text-white/80">
            الوعاء الزكوي × {(ZAKAT_RATE * 100).toFixed(1)}%
          </p>
          <p dir="ltr" className="mt-2 font-mono text-3xl font-bold tabular-nums">
            {fmt(zk.zakatDue)}
          </p>
          <p className="mt-1 text-xs font-semibold text-white/80">ريال سعودي</p>
        </div>
        <div className="mt-4">
          <Row name="الوعاء الزكوي" amount={zk.zakatBase} />
          <Row name="صافي ربح (خسارة) الفترة" amount={zk.netIncome} />
        </div>
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-700">
          الاحتساب تقديري وفق القاعدة العامة: حقوق الملكية + الالتزامات طويلة
          الأجل − صافي الأصول الثابتة. قد تنطبق إضافات وحسميات أخرى حسب لائحة
          جباية الزكاة.
        </p>
      </Card>
    </div>
  );
}

function Empty() {
  return <p className="py-4 text-sm text-slate-300">لا توجد حسابات من هذا النوع</p>;
}
