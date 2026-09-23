import { createFileRoute } from "@tanstack/react-router";
import { LedgerDashboard } from "@/components/ledger-dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "LedgerForge — Balance Sheet & Liquidation Audit",
      },
      {
        name: "description",
        content:
          "Audit-grade balance sheet workspace for senior accountants: structured Assets, Liabilities and Equity grid, real-time A = L + E reconciliation, liquidation mode with zero-balance validation, and CSV export.",
      },
      {
        property: "og:title",
        content: "LedgerForge — Balance Sheet & Liquidation Audit",
      },
      {
        property: "og:description",
        content:
          "Real-time balance sheet reconciliation, liquidation zero-balance validation and red/green audit alerts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <LedgerDashboard />;
}
