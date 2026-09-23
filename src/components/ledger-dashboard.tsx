import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_STATE,
  SECTION_META,
  SECTION_ORDER,
  buildCsv,
  computeTotals,
  downloadCsv,
  fmt,
  liquidationChecks,
  overallCheckStatus,
  parseAmount,
  uid,
  type LedgerState,
  type LineItem,
  type SectionKey,
} from "@/lib/ledger";

type BannerTone = "good" | "warn" | "bad";

const BANNER_STYLES: Record<
  BannerTone,
  { card: string; dot: string; title: string; sub: string }
> = {
  good: {
    card: "border-emerald-300/60 bg-gradient-to-r from-emerald-50/80 to-teal-50/70",
    dot: "bg-good ring-good/20",
    title: "text-emerald-800",
    sub: "text-emerald-600/80",
  },
  warn: {
    card: "border-amber-300/60 bg-gradient-to-r from-amber-50/80 to-orange-50/60",
    dot: "bg-warn ring-warn/20",
    title: "text-amber-800",
    sub: "text-amber-600/80",
  },
  bad: {
    card: "border-red-300/60 bg-gradient-to-r from-red-50/80 to-rose-50/60",
    dot: "bg-bad ring-bad/20",
    title: "text-red-800",
    sub: "text-red-600/80",
  },
};

export function LedgerDashboard() {
  const [state, setState] = useState<LedgerState>(DEFAULT_STATE);
  const [liquidation, setLiquidation] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const totals = useMemo(() => computeTotals(state), [state]);
  const checks = useMemo(() => liquidationChecks(state, totals), [state, totals]);
  const liqStatus = overallCheckStatus(checks);

  const updateLine = (section: SectionKey, id: string, patch: Partial<LineItem>) =>
    setState((s) => ({
      ...s,
      [section]: s[section].map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));

  const addLine = (section: SectionKey) =>
    setState((s) => ({
      ...s,
      [section]: [...s[section], { id: uid(), name: "", amount: "0.00" }],
    }));

  const removeLine = (section: SectionKey, id: string) =>
    setState((s) => ({ ...s, [section]: s[section].filter((l) => l.id !== id) }));

  const banner = (): { tone: BannerTone; title: string; sub: string } => {
    if (!totals.balanced) {
      return {
        tone: "bad",
        title: "الميزانية غير متوازنة",
        sub: `الفرق ${fmt(totals.variance)} · يجب أن تتساوى الأصول مع الالتزامات + حقوق الملكية`,
      };
    }
    if (liquidation && liqStatus === "review") {
      return {
        tone: "warn",
        title: "متوازنة — يلزم مراجعة بنود التصفية",
        sub: `${checks.filter((c) => c.status !== "cleared").length} بند (بنود) بحاجة إلى مراجعة قبل التوزيع النهائي`,
      };
    }
    if (liquidation && liqStatus === "breach") {
      return {
        tone: "bad",
        title: "فشل التحقق من قائمة التصفية",
        sub: "يجب أن يكون فرق الميزانية 0.00 قبل التوزيع",
      };
    }
    return liquidation
      ? {
          tone: "good",
          title: "تم التحقق من قائمة التصفية",
          sub: "تم استيفاء جميع قواعد الأرصدة الصفرية · جاهزة للتوزيع النهائي",
        }
      : {
          tone: "good",
          title: "الميزانية متوازنة",
          sub: "الأصول = الالتزامات + حقوق الملكية · تمت التسوية بفرق 0.00",
        };
  };

  const b = banner();
  const bs = BANNER_STYLES[b.tone];

  const time = now
    ? now.toLocaleTimeString("ar-SA", { hour12: false })
    : null;

  return (
    <div dir="rtl" className="min-h-screen w-full bg-slate-50 text-slate-900">
      {/* Ambient blur field */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-32 h-[520px] w-[520px] rounded-full bg-blue-300/40 blur-3xl" />
        <div className="absolute -right-24 top-40 h-[460px] w-[460px] rounded-full bg-cyan-300/40 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[380px] w-[380px] rounded-full bg-indigo-300/30 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {/* Header */}
        <header className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-white/70 bg-white/60 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:flex sm:flex-wrap sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/30">
              <span className="text-lg font-extrabold tracking-tight">ق</span>
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
                قوائم — منصة المراجعة المالية
              </h1>
              <p className="truncate text-xs font-medium text-slate-500">
                شبكة إدخال الميزانية العمومية · السنة المالية 2025 · شركة الأفق القابضة
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 backdrop-blur-md transition-colors ${
                liquidation
                  ? "border-amber-300/70 bg-amber-50/80"
                  : "border-white/70 bg-white/50"
              }`}
            >
              <span
                className={`text-xs font-semibold ${
                  liquidation ? "text-amber-700" : "text-slate-500"
                }`}
              >
                وضع التصفية
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={liquidation}
                aria-label="تبديل وضع التصفية"
                onClick={() => setLiquidation((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  liquidation ? "bg-gradient-to-r from-amber-500 to-orange-500" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block size-5 rounded-full bg-white shadow transition-transform duration-200 ${
                    liquidation ? "-translate-x-[22px]" : "-translate-x-0.5"
                  }`}
                />
              </button>
              <span
                className={`text-[10px] font-bold tracking-wider ${
                  liquidation ? "text-amber-600" : "text-slate-400"
                }`}
              >
                {liquidation ? "مفعّل" : "معطّل"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => downloadCsv(state, totals)}
              className="rounded-xl bg-gradient-to-r from-slate-800 to-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-slate-900/20 transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              تصدير CSV
            </button>
          </div>
        </header>

        {/* Status banner */}
        <div
          className={`mb-6 flex flex-col gap-3 rounded-2xl border p-4 shadow-sm backdrop-blur-md transition-colors duration-300 sm:flex-row sm:items-center sm:justify-between ${bs.card}`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/60">
              <span className={`size-3 rounded-full ring-4 ${bs.dot}`} />
            </span>
            <div className="min-w-0">
              <p className={`text-sm font-bold ${bs.title}`}>{b.title}</p>
              <p className={`truncate text-xs font-medium ${bs.sub}`}>{b.sub}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 self-start rounded-lg bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-500 sm:self-auto">
            <span className={`size-2 rounded-full ${bs.dot}`} />
            {liquidation ? "مراجعة التصفية" : "مباشر"}
            <span className="text-slate-300">·</span>
            <span dir="ltr" className="font-mono tabular-nums">{time ?? "--:--:--"}</span>
          </div>
        </div>

        {/* Three-column entry grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {SECTION_ORDER.map((key) => (
            <AccountSection
              key={key}
              section={key}
              lines={state[key]}
              onLineChange={updateLine}
              onAdd={addLine}
              onRemove={removeLine}
            />
          ))}
        </div>

        {/* Balance check + liquidation rules */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-white/70 bg-white/60 p-5 shadow-lg shadow-slate-900/5 backdrop-blur-xl lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-bold tracking-wide text-slate-500">
                التحقق اللحظي للميزانية
              </h2>
              <span dir="ltr" className="font-mono text-[11px] font-semibold text-slate-400">
                A = L + E
              </span>
            </div>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
              <BalanceFigure label="الأصول" value={fmt(totals.assets)} />
              <span className="mb-1 text-xl font-bold text-slate-300">=</span>
              <BalanceFigure label="الالتزامات" value={fmt(totals.liabilities)} />
              <span className="mb-1 text-xl font-bold text-slate-300">+</span>
              <BalanceFigure label="حقوق الملكية" value={fmt(totals.equity)} />
              <span className="mb-1 text-xl font-bold text-slate-300">=</span>
              <BalanceFigure
                label="الفرق"
                value={fmt(totals.variance)}
                tone={totals.balanced ? "good" : "bad"}
              />
            </div>
          </section>

          <section
            className={`rounded-2xl border p-5 shadow-lg backdrop-blur-xl transition-colors duration-300 lg:col-span-5 ${
              liquidation
                ? "border-amber-300/50 bg-gradient-to-br from-amber-50/80 to-orange-50/60 shadow-amber-900/5"
                : "border-white/70 bg-white/50 shadow-slate-900/5"
            }`}
          >
            <div className="mb-3 flex items-center gap-2">
              <span
                className={`grid size-7 place-items-center rounded-lg ${
                  liquidation ? "bg-amber-500/15 text-amber-600" : "bg-slate-500/10 text-slate-400"
                }`}
              >
                <span className={`size-2.5 rounded-sm ${liquidation ? "bg-amber-500" : "bg-slate-400"}`} />
              </span>
              <h2
                className={`text-xs font-bold tracking-wide ${
                  liquidation ? "text-amber-700" : "text-slate-400"
                }`}
              >
                وضع التصفية — قواعد الأرصدة الصفرية
              </h2>
            </div>
            {liquidation ? (
              <div className="space-y-2">
                {checks.map((c) => (
                  <div
                    key={c.label}
                    className="flex items-center justify-between gap-3 rounded-lg bg-white/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-700">{c.label}</p>
                      <p className="truncate text-[11px] text-slate-400">{c.detail}</p>
                    </div>
                    <CheckBadge status={c.status} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white/40 px-4 py-6 text-center">
                <p className="text-sm font-medium text-slate-500">
                  فعّل وضع التصفية للتحقق من قواعد الأرصدة الصفرية
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  يتحقق من إقفال حسابات الأرباح والخسائر، والحسابات المقابلة لحقوق الملكية، وتصفية رأس المال إلى الصفر
                </p>
              </div>
            )}
          </section>
        </div>

        <p className="mt-6 text-center text-[11px] font-medium text-slate-400">
          قوائم · مساحة عمل المراجعة الداخلية · الأرقام لأغراض التوضيح
        </p>
      </div>
    </div>
  );
}

function BalanceFigure({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "bad";
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-wide text-slate-400">
        {label}
      </p>
      <p
        dir="ltr"
        className={`text-right font-mono text-2xl font-bold tabular-nums ${
          tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : "text-slate-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function CheckBadge({ status }: { status: "cleared" | "review" | "breach" }) {
  const styles = {
    cleared: "bg-good/10 text-good",
    review: "bg-warn/10 text-warn",
    breach: "bg-bad/10 text-bad",
  }[status];
  return (
    <span
      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${styles}`}
    >
      {status === "cleared" ? "مستوفى" : status === "review" ? "قيد المراجعة" : "مخالفة"}
    </span>
  );
}

function AccountSection({
  section,
  lines,
  onLineChange,
  onAdd,
  onRemove,
}: {
  section: SectionKey;
  lines: LineItem[];
  onLineChange: (section: SectionKey, id: string, patch: Partial<LineItem>) => void;
  onAdd: (section: SectionKey) => void;
  onRemove: (section: SectionKey, id: string) => void;
}) {
  const meta = SECTION_META[section];
  const total = lines.reduce((acc, l) => acc + parseAmount(l.amount), 0);

  return (
    <section className="rounded-2xl border border-white/70 bg-white/60 p-5 shadow-lg shadow-slate-900/5 backdrop-blur-xl lg:col-span-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-bold tracking-wide text-slate-500">
          {meta.title}
        </h2>
        <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}>
          {meta.badge}
        </span>
      </div>
      <div className="divide-y divide-slate-100">
        {lines.map((line) => (
          <div key={line.id} className="group flex items-center gap-2 py-1.5">
            <input
              value={line.name}
              placeholder="اسم الحساب"
              onChange={(e) => onLineChange(section, line.id, { name: e.target.value })}
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-700 outline-none placeholder:text-slate-300 focus:text-slate-900"
            />
            <input
              value={line.amount}
              inputMode="decimal"
              dir="ltr"
              onChange={(e) => onLineChange(section, line.id, { amount: e.target.value })}
              onBlur={(e) =>
                onLineChange(section, line.id, {
                  amount: fmt(parseAmount(e.target.value)),
                })
              }
              className="w-28 shrink-0 bg-transparent text-right font-mono text-sm font-semibold tabular-nums text-slate-900 outline-none focus:underline focus:decoration-brand/40 focus:decoration-dotted focus:underline-offset-4 sm:w-32"
            />
            <button
              type="button"
              aria-label={`حذف ${line.name || "البند"} من ${meta.title}`}
              onClick={() => onRemove(section, line.id)}
              className="shrink-0 rounded-md px-1 text-slate-300 opacity-0 transition hover:text-bad focus-visible:opacity-100 group-hover:opacity-100"
            >
              ✕
            </button>
          </div>
        ))}
        {lines.length === 0 && (
          <p className="py-3 text-sm text-slate-300">لا توجد بنود</p>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between border-t-2 border-slate-900/10 pt-3">
        <span className="text-sm font-bold text-slate-900">إجمالي {meta.title}</span>
        <span dir="ltr" className="font-mono text-base font-bold tabular-nums text-slate-900">
          {fmt(total)}
        </span>
      </div>
      <button
        type="button"
        onClick={() => onAdd(section)}
        className="mt-2 w-full rounded-lg border border-dashed border-slate-300 py-1.5 text-xs font-semibold text-slate-400 transition-colors hover:border-brand/40 hover:text-brand"
      >
        + إضافة بند
      </button>
    </section>
  );
}
