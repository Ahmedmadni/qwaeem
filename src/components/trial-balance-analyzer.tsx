import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BrainCircuit, ChevronDown, ChevronUp, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeTrialBalance } from "@/lib/trial-analysis.functions";
import { buildTrialAnalysisInput, type TrialAnalysisResult } from "@/lib/trial-analysis";
import type { Account, CompanyProfile } from "@/lib/accounting";

const priorityLabels = { high: "أولوية عالية", medium: "أولوية متوسطة", low: "أولوية منخفضة" };
const priorityColors = { high: "text-bad bg-bad/10", medium: "text-warn bg-warn/10", low: "text-brand bg-brand/10" };

export function TrialBalanceAnalyzer({ accounts, company }: { accounts: Account[]; company: CompanyProfile }) {
  const analyze = useServerFn(analyzeTrialBalance);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<{ result: TrialAnalysisResult; fingerprint: string; time: string } | null>(null);
  const fingerprint = JSON.stringify({ accounts, fiscalYear: company.fiscalYear });
  const stale = report !== null && report.fingerprint !== fingerprint;

  async function run() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError("");
    const snapshot = fingerprint;
    try {
      const input = buildTrialAnalysisInput(accounts, company);
      const response = await analyze({ data: input });
      if (response.error || !response.result) setError(response.error ?? "لم يصل تقرير التحليل.");
      else setReport({ result: response.result, fingerprint: snapshot, time: new Date().toLocaleString("ar-SA") });
    } catch (failure) {
      setError(failure instanceof Error && failure.name === "ZodError"
        ? "تحقق من بيانات الحسابات؛ يقبل المحلل من حساب واحد إلى ١٠٠٠ حساب بأسماء لا تتجاوز ٣٠٠ حرف."
        : "تعذر الاتصال بخدمة التحليل؛ لم تتغير أرصدة الميزان.");
    } finally { lock.current = false; setBusy(false); }
  }

  return (
    <section className="mb-4 border-y border-border bg-background px-4 py-3" aria-label="محلل ميزان المراجعة بالذكاء الاصطناعي" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <BrainCircuit className="size-5 shrink-0 text-brand" />
          <h2 className="text-sm font-bold">محلل ميزان المراجعة بالذكاء الاصطناعي</h2>
        </div>
        <Button variant="outline" size="sm" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? <ChevronUp /> : <ChevronDown />}{open ? "إغلاق المحلل" : "فتح المحلل"}
        </Button>
      </div>
      {open && <div className="mt-4 space-y-4">
        <p className="text-sm text-muted-foreground">مراجعة استرشادية وليست رأي تدقيق أو اعتماداً للقوائم. تُرسل أسماء الحسابات وأرصدتها وتصنيفاتها لخدمة الذكاء الاصطناعي عند طلب التحليل، دون الشعار أو أرقام التسجيل.</p>
        <Button onClick={run} disabled={busy || accounts.length === 0}>
          {busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : report ? <RefreshCw /> : <BrainCircuit />}
          {busy ? "جارٍ تحليل ميزان المراجعة…" : report ? "إعادة تحليل الميزان" : "تحليل ميزان المراجعة"}
        </Button>
        <div aria-live="polite">
          {busy && <p className="mt-3 text-sm text-muted-foreground">جارٍ إعداد ملاحظات المراجعة…</p>}
          {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
          {stale && <p role="status" className="mt-3 border-r-2 border-warn pr-3 text-sm text-warn">تغيرت بيانات الميزان بعد هذا التحليل؛ التقرير السابق غير محدث.</p>}
        </div>
        {report && <div className="space-y-4" data-testid="trial-analysis-result">
          <div className="border-b border-border pb-4">
            <h3 className="font-bold">ملخص المراجعة</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{report.result.summary}</p>
            <p className="mt-2 text-xs text-muted-foreground">وقت التحليل: {report.time}</p>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {report.result.findings.map((finding, index) => <article key={index} className="min-w-0 rounded-md border border-border p-4">
              <span className={`text-xs ${priorityColors[finding.priority]} px-2 py-1`}>{priorityLabels[finding.priority]}</span>
              <h3 className="mt-3 break-words text-sm font-bold">{finding.title}</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">{finding.evidence}</p>
              <p className="mt-3 break-words text-sm text-muted-foreground"><strong className="text-foreground">إجراء المراجعة: </strong>{finding.recommendation}</p>
            </article>)}
          </div>
          <div className="border-t border-border pt-3">
            <h3 className="text-sm font-bold">حدود التحليل</h3>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-muted-foreground">{report.result.limitations.map((item, i) => <li key={i}>{item}</li>)}</ul>
          </div>
        </div>}
      </div>}
    </section>
  );
}