import { createFileRoute } from "@tanstack/react-router";
import { QawaemDashboard } from "@/components/qawaem-dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "قوائم — مولّد القوائم المالية والإقرار الزكوي",
      },
      {
        name: "description",
        content:
          "منصة محاسبية عربية: ميزان مراجعة تفاعلي، قائمة دخل وقائمة مركز مالي تُولَّدان تلقائياً، واحتساب الوعاء الزكوي بنسبة 2.5% مع تصدير كامل إلى Excel.",
      },
      {
        property: "og:title",
        content: "قوائم — مولّد القوائم المالية والإقرار الزكوي",
      },
      {
        property: "og:description",
        content:
          "ميزان المراجعة، قائمة الدخل، المركز المالي، والإقرار الزكوي وفق الممارسات المحاسبية السعودية مع تصدير Excel.",
      },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "ar_SA" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <QawaemDashboard />;
}
