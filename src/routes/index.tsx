import { createFileRoute } from "@tanstack/react-router";
import { LedgerDashboard } from "@/components/ledger-dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "قوائم — مراجعة الميزانية العمومية وقوائم التصفية",
      },
      {
        name: "description",
        content:
          "مساحة عمل مراجعة بمعايير مهنية لكبار المحاسبين: شبكة منظمة للأصول والالتزامات وحقوق الملكية، تحقق لحظي من توازن الميزانية، وضع تصفية بقواعد الأرصدة الصفرية، وتصدير CSV.",
      },
      {
        property: "og:title",
        content: "قوائم — مراجعة الميزانية العمومية وقوائم التصفية",
      },
      {
        property: "og:description",
        content:
          "تحقق لحظي من توازن الميزانية، وتدقيق التصفية بقواعد الأرصدة الصفرية، وتنبيهات مراجعة بالأحمر والأخضر.",
      },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "ar_SA" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <LedgerDashboard />;
}
