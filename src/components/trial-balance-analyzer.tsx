import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BrainCircuit, Check, ChevronDown, ChevronUp, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeTrialBalance } from "@/lib/trial-analysis.functions";
import { supabase } from "@/integrations/supabase/client";
import { buildTrialAnalysisInput, type ClassificationProposal, type TrialAnalysisResult } from "@/lib/trial-analysis";
import { ACCOUNT_TYPES, STATEMENT_CLASSIFICATIONS, TAX_CLASSIFICATIONS, ZAKAT_ACCOUNT_CLASSIFICATIONS, type Account, type CompanyProfile } from "@/lib/accounting";
import { Checkbox } from "@/components/ui/checkbox";

const priorityLabels = { high: "أولوية عالية", medium: "أولوية متوسطة", low: "أولوية منخفضة" };
const priorityColors = { high: "text-bad bg-bad/10", medium: "text-warn bg-warn/10", low: "text-brand bg-brand/10" };

export function TrialBalanceAnalyzer({ accounts, company, onApply }: { accounts: Account[]; company: CompanyProfile; onApply: (proposals: ClassificationProposal[], fingerprint: string) => void }) {
  const analyze = useServerFn(analyzeTrialBalance);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [applied, setApplied] = useState(false);
  const [report, setReport] = useState<{ result: TrialAnalysisResult; fingerprint: string; time: string } | null>(null);
  const fingerprint = JSON.stringify({ accounts, fiscalYear: company.fiscalYear });
  const stale = report !== null && report.fingerprint !== fingerprint;

  async function run() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setApplied(false); setSelected([]);
    const snapshot = fingerprint;
    try {
      // Do not send financial input without a local authenticated session. This
      // is only a UX safeguard; the server also verifies identity and authorization.
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setError("يلزم تسجيل الدخول بحساب صرّح له مسؤول مساحة العمل باستخدام التحليل المدفوع. يمكنك متابعة إعداد القوائم محليًا دون تسجيل الدخول.");
        return;
      }
      const input = buildTrialAnalysisInput(accounts, company);
      const response = await analyze({ data: input });
      if (response.error || !response.result) setError(response.error ?? "تعذر إعداد تقرير التحليل. حاول مرة أخرى.");
      else { setReport({ result: response.result, fingerprint: snapshot, time: new Date().toLocaleString("ar-SA") }); setSelected(response.result.classifications.map((item) => item.accountId)); }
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
        <p className="text-sm text-muted-foreground">مراجعة استرشادية وليست رأي تدقيق أو اعتماداً للقوائم. تُرسل أسماء الحسابات وأرصدتها وتصنيفاتها لخدمة الذكاء الاصطناعي عند طلب التحليل، دون الشعار أو أرقام التسجيل. يتطلب إرسالها جلسة مصادقة وحسابًا سمح به مسؤول مساحة العمل؛ تبقى القوائم الأساسية والحفظ المحلي متاحين دون حساب.</p>
        <Button onClick={run} disabled={busy || accounts.length === 0} aria-busy={busy}>
          {busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : error || report ? <RefreshCw /> : <BrainCircuit />}
          {busy ? "جارٍ تحليل ميزان المراجعة…" : error ? "إعادة محاولة التحليل" : report ? "إعادة تحليل الميزان" : "تحليل ميزان المراجعة"}
        </Button>
        <div aria-live="polite">
          {busy && <p className="mt-3 text-sm text-muted-foreground">جارٍ إعداد ملاحظات المراجعة…</p>}
          {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
          {applied && <p role="status" className="mt-3 text-sm text-brand">أُدرجت التصنيفات المختارة كمقترحات للمراجعة؛ لم تتغير الأرصدة.</p>}
          {stale && <p role="status" className="mt-3 border-r-2 border-warn pr-3 text-sm text-warn">تغيرت بيانات الميزان بعد هذا التحليل؛ التقرير السابق غير محدث.</p>}
        </div>
        {report && <div className="space-y-4" data-testid="trial-analysis-result">
          <div className="space-y-3 border-b border-border pb-4">
            <h3 className="font-bold">تصنيفات الحسابات المقترحة</h3>
            {report.result.classifications.length === 0 && <p className="text-sm text-muted-foreground">لا توجد تصنيفات يمكن اقتراحها بثقة من البيانات المتاحة.</p>}
            {report.result.classifications.map((proposal) => {
              const account = accounts.find((item) => item.id === proposal.accountId);
              const definition = STATEMENT_CLASSIFICATIONS[proposal.statementClass];
              return <label key={proposal.accountId} className="flex min-w-0 items-start gap-3 border-b border-border py-3">
                <Checkbox aria-label={`إدراج تصنيف ${account?.name ?? proposal.accountId}`} checked={selected.includes(proposal.accountId)} disabled={stale || busy || applied} onCheckedChange={(checked) => setSelected((current) => checked === true ? [...current, proposal.accountId] : current.filter((id) => id !== proposal.accountId))} />
                <div className="min-w-0 space-y-1 break-words text-sm">
                  <p className="font-bold">{account?.code} {account?.name}</p>
                  <p>{ACCOUNT_TYPES.find((item) => item.value === definition.accountType)?.label} — {definition.label}</p>
                  <p className="text-muted-foreground">ضريبي: {proposal.taxClass === null ? "يتطلب مراجعة" : TAX_CLASSIFICATIONS[proposal.taxClass]}؛ زكوي: {proposal.zakatClass === null ? "يتطلب مراجعة" : ZAKAT_ACCOUNT_CLASSIFICATIONS[proposal.zakatClass].label}</p>
                  <p>{proposal.reason}</p>
                </div>
              </label>;
            })}
            {report.result.classifications.length > 0 && <Button disabled={busy || stale || applied || selected.length === 0} onClick={() => {
              try { onApply(report.result.classifications.filter((item) => selected.includes(item.accountId)), report.fingerprint); setApplied(true); }
              catch { setError("تغيرت بيانات الميزان أو تعذر التحقق من التصنيفات؛ أعد التحليل قبل الإدراج."); }
            }}><Check />اعتماد وإدراج التصنيفات المختارة ({selected.length})</Button>}
          </div>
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