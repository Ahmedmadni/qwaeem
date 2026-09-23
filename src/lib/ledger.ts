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
    title: "Assets",
    badge: "Current + Fixed",
    badgeClass: "bg-brand/10 text-brand",
  },
  liabilities: {
    title: "Liabilities",
    badge: "Short + Long",
    badgeClass: "bg-warn/10 text-warn",
  },
  equity: {
    title: "Equity",
    badge: "Capital",
    badgeClass: "bg-violet-500/10 text-violet-600",
  },
};

export const SECTION_ORDER: SectionKey[] = ["assets", "liabilities", "equity"];

export const DEFAULT_STATE: LedgerState = {
  assets: [
    { id: uid(), name: "Cash & bank", amount: "48,250.00" },
    { id: uid(), name: "Accounts receivable", amount: "112,400.00" },
    { id: uid(), name: "Inventory", amount: "67,300.00" },
    { id: uid(), name: "Equipment (net)", amount: "130,050.00" },
    { id: uid(), name: "Intangible assets", amount: "20,000.00" },
  ],
  liabilities: [
    { id: uid(), name: "Accounts payable", amount: "54,100.00" },
    { id: uid(), name: "Accrued wages", amount: "22,700.00" },
    { id: uid(), name: "Short-term notes", amount: "40,000.00" },
    { id: uid(), name: "Long-term debt", amount: "18,000.00" },
    { id: uid(), name: "Deferred revenue", amount: "20,000.00" },
  ],
  equity: [
    { id: uid(), name: "Paid-in capital", amount: "160,000.00" },
    { id: uid(), name: "Retained earnings", amount: "40,000.00" },
    { id: uid(), name: "Surplus reserves", amount: "15,000.00" },
    { id: uid(), name: "Treasury stock", amount: "(12,000.00)" },
    { id: uid(), name: "Accum. OCI", amount: "20,200.00" },
  ],
};

export function parseAmount(raw: string): number {
  const trimmed = raw.trim();
  const neg = /^\(.*\)$/.test(trimmed) || /^-/.test(trimmed);
  const cleaned = trimmed.replace(/[()$,]/g, "");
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
const PL_PATTERN = /\b(revenue|expense|income|gain|loss)\b/i;
const PL_EXCLUDE = /deferred|unearned/i;
const CONTRA_PATTERN = /treasury|contra|suspense/i;

export function liquidationChecks(
  state: LedgerState,
  totals: Totals,
): LiquidationCheck[] {
  const checks: LiquidationCheck[] = [];

  checks.push({
    label: "Balance sheet reconciles (A = L + E)",
    status: totals.balanced ? "cleared" : "breach",
    detail: totals.balanced ? "Variance $0.00" : `Variance ${fmt(totals.variance)}`,
  });

  const plLines = Object.values(state)
    .flat()
    .filter((l) => PL_PATTERN.test(l.name) && !PL_EXCLUDE.test(l.name));
  checks.push({
    label: "Revenue & expense accounts cleared",
    status: plLines.length ? "review" : "cleared",
    detail: plLines.length
      ? `${plLines.length} open P&L line(s): ${plLines.map((l) => l.name).join(", ")}`
      : "No P&L accounts remain on the sheet",
  });

  const contra = state.equity.filter(
    (l) => CONTRA_PATTERN.test(l.name) || parseAmount(l.amount) < 0,
  );
  checks.push({
    label: "Contra-equity accounts zeroed",
    status: contra.length ? "review" : "cleared",
    detail: contra.length
      ? `Open: ${contra.map((l) => l.name).join(", ")}`
      : "Treasury & suspense accounts clear",
  });

  checks.push({
    label: "Capital accounts net to zero",
    status: Math.abs(totals.equity) < 0.005 ? "cleared" : "review",
    detail:
      Math.abs(totals.equity) < 0.005
        ? "Fully distributed"
        : `Remaining equity ${fmt(totals.equity)}`,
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
  const rows: string[] = ["Section,Line Item,Amount (USD)"];
  for (const key of SECTION_ORDER) {
    for (const l of state[key]) {
      rows.push([SECTION_META[key].title, esc(l.name), money(parseAmount(l.amount))].join(","));
    }
    rows.push([SECTION_META[key].title, `Total ${SECTION_META[key].title}`, money(totals[key])].join(","));
  }
  rows.push(
    ["Reconciliation", "Variance (Assets - Liabilities - Equity)", money(totals.variance)].join(","),
  );
  return rows.join("\n");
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
