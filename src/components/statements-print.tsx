import { forwardRef } from "react";
import {
  CASH_FLOW_ADJUSTMENT_CATEGORIES,
  STATEMENT_CLASSIFICATIONS,
  ZAKAT_ACCOUNT_CLASSIFICATIONS,
  accountAllocationTotals,
  balanceSheet,
  cashFlowStatement,
  completeStatementAccounts,
  equityChangesStatement,
  financialNoteReferenceMap,
  fmt,
  incomeStatement,
  normalizeAccountAllocation,
  parseAmount,
  resolveStatementClassification,
  trialBalanceTotals,
  zakatFinancialLinkage,
  type Account,
  type CashFlowAdjustment,
  type CompanyProfile,
  type DeliveryReadiness,
  type FinancialNote,
} from "@/lib/accounting";
import {
  ZAKAT_CERTIFICATION_LABELS,
  FINANCE_NON_ZAKAT_ASSET_FIELDS,
  FINANCE_SOURCE_FIELDS,
  ESTIMATED_SALES_BASIS_LABELS,
  CONSOLIDATED_ELIMINATION_CATEGORIES,
  ZAKAT_PROFILE_LABELS,
  ZAKAT_PROFIT_ADJUSTMENTS,
  ZAKAT_RULES,
  article60Calculation,
  article61Calculation,
  article64Calculation,
  badDebtAssessment,
  expenseAcceptanceAssessment,
  fixedAssetDeductionAssessment,
  financeActivityAssessment,
  estimatedActivityAssessment,
  consolidatedFilingAssessment,
  mergerAssessment,
  intangibleDeductionAssessment,
  investmentDeductionAssessment,
  liabilityAdditionAssessment,
  provisionAdditionAssessment,
  equityEquivalentAssessment,
  equityTreatmentAssessment,
  receivableDeductionAssessment,
  resolveZakatRuleSet,
  specialAssetDeductionAssessment,
  zakatEngineValidationReport,
  type ZakatCertification,
  type ZakatAuditItem,
  type ZakatProfile,
  type ZakatWorkpaperRow,
} from "@/lib/zakat-workpaper";
import {
  REPORT_PACKAGE_STATUSES,
  reportApprovalReadiness,
  type ReportApproval,
} from "@/lib/report-approval";
import type { AuditFingerprint } from "@/lib/audit-fingerprint";

const th: React.CSSProperties = {
  border: "1px solid #cbd5e1",
  padding: "6px 8px",
  fontSize: 12,
  background: "#f1f5f9",
  fontWeight: 700,
};
const td: React.CSSProperties = { border: "1px solid #cbd5e1", padding: "6px 8px", fontSize: 12 };
const num: React.CSSProperties = {
  ...td,
  direction: "ltr",
  textAlign: "left",
  fontVariantNumeric: "tabular-nums",
};
const strongTd: React.CSSProperties = { ...td, fontWeight: 700, background: "#f8fafc" };
const strongNum: React.CSSProperties = { ...num, fontWeight: 700, background: "#f8fafc" };
const table: React.CSSProperties = { width: "100%", borderCollapse: "collapse", marginBottom: 18 };
const h2: React.CSSProperties = {
  fontSize: 18,
  margin: "0 0 14px",
  borderRight: "4px solid #2563eb",
  paddingRight: 8,
  color: "#0f172a",
};
const page: React.CSSProperties = { pageBreakBefore: "always", breakBefore: "page", paddingTop: 4 };

function Line({ name, amount, strong }: { name: string; amount: number; strong?: boolean }) {
  return (
    <tr>
      <td style={strong ? strongTd : td}>{name || "—"}</td>
      <td style={strong ? strongNum : num}>{fmt(amount)}</td>
    </tr>
  );
}

function ComparativeLine({
  name,
  noteReference,
  amount,
  priorAmount,
  strong,
}: {
  name: string;
  noteReference?: number | undefined;
  amount: number;
  priorAmount: number;
  strong?: boolean;
}) {
  return (
    <tr>
      <td style={strong ? strongTd : td}>{name || "—"}</td>
      <td style={{ ...(strong ? strongTd : td), textAlign: "center" }}>{noteReference ?? ""}</td>
      <td style={strong ? strongNum : num}>{fmt(amount)}</td>
      <td style={strong ? strongNum : num}>{fmt(priorAmount)}</td>
    </tr>
  );
}

const DETAIL_LABELS: Record<string, string> = {
  declaredRevenue: "الإيراد المصرح به",
  verifiedRevenue: "الإيراد المثبت",
  declaredGrossProfit: "مجمل الربح المصرح به",
  declaredExpense: "المصروف المصرح به",
  verifiedExpense: "المصروف المثبت",
  expenseAmount: "قيمة المصروف",
  recordedAmount: "القيمة المسجلة",
  trueAmount: "القيمة الحقيقية",
  valuationBasis: "أساس التقييم",
  netBookValue: "صافي القيمة الدفترية",
  carryingAmount: "القيمة الدفترية",
  closingBalance: "رصيد آخر المدة",
  currentAssets: "الأصول المتداولة",
  currentLiabilities: "الالتزامات المتداولة",
  ownershipPercent: "نسبة الملكية",
  debtAmount: "قيمة الدين",
  annualRevenue: "الإيراد السنوي",
  category: "الفئة النظامية",
  companyKind: "نوع الشركة",
  borrowerKind: "نوع المقترض",
  itemKind: "نوع البند",
  actual: "مصروف فعلي",
  activityRelated: "مرتبط بالنشاط",
  documented: "مثبت بمستند",
  listedInStatements: "ظاهر في القوائم المالية",
  heldForUse: "محتفظ به للاستخدام",
  heldForNonTrading: "محتفظ به لغير المتاجرة",
  classifiedNonCurrent: "مصنف غير متداول",
  classifiedCurrent: "مصنف متداول",
  categoryConditionsVerified: "تحققت شروط الفئة",
  registeredToTaxpayer: "مسجل باسم المكلف",
  auditedStatements: "قوائم مالية مراجعة",
  classifiedAsLiability: "مصنف محاسبياً كالتزام",
  authorityDecision: "قرار التوزيع من صاحب الصلاحية",
  paidDuringYear: "تم التوزيع خلال العام",
  noTaxAvoidancePurpose: "ليس بقصد تخفيض الوعاء",
  includedInEquity: "مدرج ضمن حقوق الملكية",
  classifiedInEquity: "مصنف ضمن حقوق الملكية",
  extraordinaryAssemblyApproved: "موافقة الجمعية غير العادية",
  approvedEmployeePolicy: "سياسة برنامج الموظفين معتمدة",
  fixedRepaymentTerm: "له أجل سداد محدد",
  marketRateReturn: "عائده بسعر السوق",
  notSoleControl: "لا يخضع للسيطرة المنفردة",
  unregisteredException: "استثناء عدم التسجيل",
  renewedSameCreditorPurpose: "التجديد للدائن والغرض نفسيهما",
  investeeRegistered: "المنشأة المستثمر فيها مسجلة",
  investeeSubjectToZakat: "المنشأة المستثمر فيها خاضعة للزكاة",
  zakatPaidSeparately: "سددت الزكاة بصورة مستقلة",
  auditorCertified: "شهادة مراجع الحسابات",
  minimumBaseApplied: "طبق الحد الأدنى للوعاء",
  fundOwnerZakatIncluded: "زكاة مالك الصندوق مشمولة",
  whollyOwnedByZakatTaxpayers: "مملوكة بالكامل لمكلفين زكويين",
  article46Alternative: "تطبيق بديل المادة 46",
  unableCalculateZakat: "تعذر احتساب الزكاة",
  unableAccessDetails: "تعذر الوصول للتفاصيل",
  unableProvideAuditor: "تعذر تقديم شهادة المراجع",
  authorityDistributionDecision: "صدر قرار توزيع",
  depositedDuringYear: "أودع خلال العام",
  classificationBasis: "أساس التصنيف",
  borrowerFinancialStatements: "للمقترض قوائم مالية",
  repaymentTermUnspecified: "أجل السداد غير محدد",
  returnNotMarketRate: "العائد ليس بسعر السوق",
  taxpayerFullControl: "سيطرة كاملة للمكلف",
  borrowerRegistered: "المقترض مسجل",
  borrowerSubjectToZakat: "المقترض خاضع للزكاة",
  governmentDelayProven: "تأخر الجهة الحكومية مثبت",
  entitlementDocuments: "مستندات الاستحقاق متوفرة",
  financeLeaseBotProject: "مشروع تأجير تمويلي/BOT",
  noOffsetApplied: "لم تطبق المقاصة",
  heldForSale: "محتفظ به للبيع",
  notForSale: "غير معد للبيع",
  notPartOfFinalProduct: "لا يدخل في المنتج النهائي",
  employeeHousingPurpose: "لغرض إسكان الموظفين",
  interestFreeOrDeferredSale: "دون عائد/بيع مؤجل",
  noFinancialProfitOrExtraFees: "دون ربح أو رسوم إضافية",
  unitPriceNotAboveCost: "سعر الوحدة لا يتجاوز التكلفة",
  noEarlyTerminationExtras: "لا زيادات عند الإنهاء المبكر",
  issuerTreatsAsCapital: "يعامله المصدر كرأس مال",
  issuerDeclaration: "إقرار المصدر متوفر",
  legallyRequiredDeposit: "وديعة مطلوبة نظاماً",
  noReturn: "دون عائد",
  auditorCertificate: "شهادة المراجع متوفرة",
  revenueRecognized: "سبق إثباته ضمن الإيراد",
  businessRelated: "مرتبط بالنشاط",
  notRelatedParty: "ليس لطرف مرتبط",
  finalInsolvencyJudgment: "حكم إعسار نهائي",
};
const MONEY_KEYS = /amount|revenue|expense|profit|value|balance|assets|liabilities|percent|debt/i;

function detailObject(row: ZakatWorkpaperRow): object | null {
  return (
    row.article60 ??
    row.article61 ??
    row.expenseAcceptance ??
    row.article64 ??
    row.badDebt ??
    row.fixedAssetDeduction ??
    row.intangibleDeduction ??
    row.investmentDeduction ??
    row.liabilityAddition ??
    row.provisionAddition ??
    row.equityEquivalent ??
    row.equityTreatment ??
    row.receivableDeduction ??
    row.specialAssetDeduction ??
    null
  );
}

function displayDetailValue(key: string, value: unknown) {
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (typeof value === "string" && MONEY_KEYS.test(key)) {
    try {
      return fmt(parseAmount(value));
    } catch {
      return value || "0.00";
    }
  }
  return String(value || "—");
}

function assessmentSummary(row: ZakatWorkpaperRow) {
  if (row.article60) {
    const result = article60Calculation(row.article60);
    return `فرق الإيراد ${fmt(result.difference)}، التسوية ${fmt(result.adjustment)}`;
  }
  if (row.article61) return `التسوية ${fmt(article61Calculation(row.article61).adjustment)}`;
  if (row.expenseAcceptance)
    return `نتيجة القبول: ${expenseAcceptanceAssessment(row.expenseAcceptance).accepted ? "مقبول" : "غير مقبول"}`;
  if (row.article64)
    return `فرق إعادة التقييم ${fmt(article64Calculation(row.article64).adjustment)}`;
  if (row.badDebt)
    return `نتيجة الدين المعدوم: ${badDebtAssessment(row.badDebt).accepted ? "مقبول" : "غير مقبول"}`;
  if (row.fixedAssetDeduction)
    return `نتيجة الحسم: ${fixedAssetDeductionAssessment(row.fixedAssetDeduction).accepted ? "مؤهل" : "غير مؤهل"}`;
  if (row.intangibleDeduction)
    return `نتيجة الحسم: ${intangibleDeductionAssessment(row.intangibleDeduction).accepted ? "مؤهل" : "غير مؤهل"}`;
  if (row.investmentDeduction)
    return `نتيجة الحسم: ${investmentDeductionAssessment(row.investmentDeduction).accepted ? "مؤهل" : "غير مؤهل"}`;
  if (row.liabilityAddition)
    return `نتيجة الإضافة: ${liabilityAdditionAssessment(row.liabilityAddition).accepted ? "مؤهل قبل التنسيب" : "غير مؤهل"}`;
  if (row.provisionAddition)
    return `التصنيف: ${provisionAdditionAssessment(row.provisionAddition).accepted ? "في حكم حقوق الملكية" : "التزام"}`;
  if (row.equityEquivalent)
    return `التصنيف: ${equityEquivalentAssessment(row.equityEquivalent).accepted ? "في حكم حقوق الملكية" : "غير مؤهل"}`;
  if (row.equityTreatment)
    return `نتيجة الفحص: ${equityTreatmentAssessment(row.equityTreatment).accepted ? "المعالجة متوافقة" : "غير مكتملة"}`;
  if (row.receivableDeduction)
    return `نتيجة الحسم: ${receivableDeductionAssessment(row.receivableDeduction).accepted ? "مؤهل" : "غير مؤهل"}`;
  if (row.specialAssetDeduction)
    return `نتيجة الحسم: ${specialAssetDeductionAssessment(row.specialAssetDeduction).accepted ? "مؤهل" : "غير مؤهل"}`;
  return "لا توجد بيانات فحص تفصيلية إضافية";
}

export interface ZakatPrintSummary {
  days: number;
  rate: number;
  equity: number;
  bookResult: number;
  profitAdjustment: number;
  adjustedResult: number;
  additions: number;
  deductions: number;
  rawSubtotal: number;
  calculatedBase: number;
  preliminaryBase: number;
  zakatDue: number | null;
  ownershipAllocation: {
    zakatPercent: number;
    incomeTaxPercent: number;
    zakatShareBase: number;
    nonZakatReferenceShare: number;
    evidence: string;
    note: string;
  };
  auditTrail: ZakatAuditItem[];
  auditSummary: {
    acceptedItems: number;
    incompleteItems: number;
    liabilityAllocationApplied: boolean;
    minimumApplied: boolean;
    upperLimitApplied: boolean;
  };
  financeActivity: ReturnType<typeof financeActivityAssessment>;
  estimatedActivity: ReturnType<typeof estimatedActivityAssessment>;
  consolidatedFiling: ReturnType<typeof consolidatedFilingAssessment>;
  merger: ReturnType<typeof mergerAssessment>;
  readiness: { ready: boolean; missingApprovals: string[] };
}

export const StatementsPrint = forwardRef<
  HTMLDivElement,
  {
    accounts: Account[];
    company: CompanyProfile;
    notes: FinancialNote[];
    zakatRows: ZakatWorkpaperRow[];
    zakatProfile: ZakatProfile;
    zakatCertification: ZakatCertification;
    zakatDue: number | null;
    cashFlowAdjustments: CashFlowAdjustment[];
    reportApproval: ReportApproval;
    deliveryReadiness: DeliveryReadiness;
    auditFingerprint?: AuditFingerprint | null;
    zakatSummary?: ZakatPrintSummary | null;
  }
>(function StatementsPrint(
  {
    accounts,
    company,
    notes,
    zakatRows,
    zakatProfile,
    zakatCertification,
    zakatDue,
    cashFlowAdjustments,
    reportApproval,
    deliveryReadiness,
    auditFingerprint,
    zakatSummary,
  },
  ref,
) {
  const exportAccounts = completeStatementAccounts(accounts);
  const tb = trialBalanceTotals(exportAccounts);
  const income = incomeStatement(exportAccounts);
  const position = balanceSheet(exportAccounts);
  const equityChanges = equityChangesStatement(exportAccounts);
  const cashFlow = cashFlowStatement(exportAccounts, cashFlowAdjustments);
  const noteReferences = financialNoteReferenceMap(notes);
  const reportApprovalState = reportApprovalReadiness(reportApproval);
  const zakatRuleSet = resolveZakatRuleSet(zakatProfile.ruleSetId);
  const zakatEngineValidation = zakatEngineValidationReport();
  const allocatedAccounts = exportAccounts.filter((account) => account.allocations?.length);
  const packageSections = [
    "بيانات المنشأة",
    "سجل إصدار واعتماد الحزمة",
    ...(auditFingerprint ? ["بصمة التدقيق وسلامة الحزمة"] : []),
    "فهرس حزمة القوائم",
    "جاهزية التسليم",
    "ميزان المراجعة",
    ...(allocatedAccounts.length ? ["سجل توزيع أرصدة الحسابات"] : []),
    "قائمة الدخل",
    "قائمة المركز المالي",
    "قائمة التغيرات في حقوق الملكية",
    "قائمة التدفقات النقدية",
    ...(cashFlowAdjustments.length ? ["سجل تسويات التدفقات النقدية"] : []),
    "الإقرار وورقة العمل الزكوية",
    "تقرير التدقيق الزكوي التفصيلي",
    ...(notes.length ? ["الإيضاحات المتممة للقوائم المالية"] : []),
  ];
  const prior = (lines: Array<{ priorAmount: number }>) =>
    lines.reduce((total, line) => total + line.priorAmount, 0);
  const priorRevenue = prior(income.revenues);
  const priorCogs = prior(income.cogs);
  const priorOperatingExpenses = prior([...income.selling, ...income.admin]);
  const priorNetIncomeBeforeZakat =
    priorRevenue - prior([...income.cogs, ...income.selling, ...income.admin, ...income.other]);
  const priorNetIncome = priorNetIncomeBeforeZakat - prior(income.zakat);

  return (
    <div
      ref={ref}
      data-testid="statements-print"
      data-report-status={reportApprovalState.effectiveStatus}
      className="print-document"
      dir="rtl"
      style={{
        width: 780,
        padding: 28,
        boxSizing: "border-box",
        background: "#fff",
        color: "#0f172a",
        fontFamily: '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif',
      }}
    >
      <section
        className="print-cover"
        data-print-section="company-cover"
        style={{
          minHeight: 980,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          {company.logo ? (
            <img src={company.logo} alt="" style={{ maxHeight: 110, maxWidth: 220 }} />
          ) : null}
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 18 }}>{company.name || "—"}</div>
        </div>
        <h2 style={{ ...h2, textAlign: "center", borderRight: 0, paddingRight: 0 }}>
          بيانات المنشأة
        </h2>
        <table style={table}>
          <tbody>
            <tr>
              <td style={strongTd}>اسم المنشأة</td>
              <td style={td}>{company.name || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>السجل التجاري</td>
              <td style={num}>{company.crNumber || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>الرقم الضريبي</td>
              <td style={num}>{company.vatNumber || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>السنة المالية</td>
              <td style={num}>{company.fiscalYear || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>بداية الفترة</td>
              <td style={num}>{company.periodStart || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>نهاية الفترة</td>
              <td style={num}>{company.periodEnd || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>عملة العرض</td>
              <td style={td}>الريال السعودي</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="print-page" data-print-section="report-approval" style={page}>
        <h2 style={h2}>سجل إصدار واعتماد حزمة القوائم</h2>
        <div
          style={{
            marginBottom: 14,
            border: `1px solid ${reportApprovalState.effectiveStatus === "final" ? "#10b981" : "#f59e0b"}`,
            background: reportApprovalState.effectiveStatus === "final" ? "#ecfdf5" : "#fffbeb",
            color: reportApprovalState.effectiveStatus === "final" ? "#065f46" : "#92400e",
            padding: 10,
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          {REPORT_PACKAGE_STATUSES[reportApprovalState.effectiveStatus]}
          {reportApproval.status === "final" && !reportApprovalState.readyForFinal
            ? " — أُعيدت للعرض كمسودة لعدم اكتمال الاعتماد"
            : ""}
        </div>
        <table style={table}>
          <tbody>
            <tr>
              <td style={strongTd}>رقم الإصدار</td>
              <td style={td}>{reportApproval.version || "—"}</td>
              <td style={strongTd}>حالة الحزمة</td>
              <td style={td}>{REPORT_PACKAGE_STATUSES[reportApprovalState.effectiveStatus]}</td>
            </tr>
            <tr>
              <td style={strongTd}>معدّ القوائم</td>
              <td style={td}>{reportApproval.preparedBy || "—"}</td>
              <td style={strongTd}>تاريخ الإعداد</td>
              <td style={num}>{reportApproval.preparedAt || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>المراجع</td>
              <td style={td}>{reportApproval.reviewedBy || "—"}</td>
              <td style={strongTd}>تاريخ المراجعة</td>
              <td style={num}>{reportApproval.reviewedAt || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>المعتمد</td>
              <td style={td}>{reportApproval.approvedBy || "—"}</td>
              <td style={strongTd}>تاريخ الاعتماد</td>
              <td style={num}>{reportApproval.approvedAt || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>ملاحظات الإصدار</td>
              <td style={td} colSpan={3}>
                {reportApproval.notes || "—"}
              </td>
            </tr>
          </tbody>
        </table>
        {!reportApprovalState.readyForFinal && (
          <p style={{ fontSize: 11, color: "#92400e" }}>
            يلزم استكمال البيانات التالية قبل إصدار نسخة نهائية:{" "}
            {reportApprovalState.missing.join("، ")}.
          </p>
        )}
      </section>

      {auditFingerprint && (
        <section className="print-page" data-print-section="audit-fingerprint" style={page}>
          <h2 style={h2}>بصمة التدقيق وسلامة الحزمة</h2>
          <p style={{ margin: "0 0 14px", fontSize: 11, lineHeight: 1.8, color: "#475569" }}>
            تستخدم البصمة للتحقق من أن ملف المشروع والأرصدة والتصنيفات ونتيجة الزكاة لم تتغير بعد
            الحفظ. وهي أداة سلامة داخلية وليست توقيعاً رقمياً صادراً من جهة خارجية.
          </p>
          <table style={table} data-testid="audit-fingerprint">
            <tbody>
              {[
                ["معرف التدقيق", auditFingerprint.auditId],
                ["إصدار آلية البصمة", auditFingerprint.version],
                ["الأرصدة وبيانات الفترة", auditFingerprint.balancesHash],
                ["التصنيفات والتوزيعات", auditFingerprint.classificationsHash],
                ["الإيضاحات والاعتماد", auditFingerprint.disclosuresHash],
                ["مدخلات ونتيجة الزكاة", auditFingerprint.zakatHash],
                ["مخرجات القوائم", auditFingerprint.outputsHash],
                ["ملف المشروع الكامل", auditFingerprint.packageHash],
              ].map(([label, value]) => (
                <tr key={label}>
                  <td style={{ ...strongTd, width: 180 }}>{label}</td>
                  <td
                    style={{
                      ...td,
                      direction: "ltr",
                      textAlign: "left",
                      fontFamily: '"IBM Plex Sans Arabic", monospace',
                      fontSize: 10,
                      wordBreak: "break-all",
                    }}
                  >
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="print-page" data-print-section="package-index" style={page}>
        <h2 style={h2}>فهرس حزمة القوائم</h2>
        <p style={{ margin: "0 0 14px", fontSize: 11, lineHeight: 1.8, color: "#475569" }}>
          يعرض هذا الفهرس ترتيب الأقسام الفعلي في الحزمة. يبدأ كل قسم رئيسي في صفحة مستقلة، وقد يمتد
          ميزان المراجعة أو الإيضاحات إلى صفحات إضافية بحسب حجم بيانات المنشأة.
        </p>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>الترتيب</th>
              <th style={th}>القسم</th>
              <th style={th}>طريقة العرض</th>
            </tr>
          </thead>
          <tbody>
            {packageSections.map((section, index) => (
              <tr key={section}>
                <td style={num}>{index + 1}</td>
                <td style={td}>{section}</td>
                <td style={td}>بداية مستقلة داخل الحزمة</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="print-page" data-print-section="delivery-readiness" style={page}>
        <h2 style={h2}>جاهزية تسليم حزمة القوائم</h2>
        <div
          style={{
            marginBottom: 14,
            border: `1px solid ${deliveryReadiness.readyForFinal ? "#10b981" : "#f59e0b"}`,
            background: deliveryReadiness.readyForFinal ? "#ecfdf5" : "#fffbeb",
            color: deliveryReadiness.readyForFinal ? "#065f46" : "#92400e",
            padding: 10,
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          {deliveryReadiness.readyForFinal
            ? reportApprovalState.effectiveStatus === "final"
              ? "الحزمة جاهزة للتسليم النهائي"
              : "الفحوص مكتملة؛ غيّر حالة الحزمة إلى نسخة نهائية عند الاعتماد"
            : `الحزمة تحتاج استكمال ${deliveryReadiness.pending} من ${deliveryReadiness.checks.length} فحوص`}
        </div>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>الفحص</th>
              <th style={th}>الحالة</th>
              <th style={th}>التفصيل</th>
            </tr>
          </thead>
          <tbody>
            {deliveryReadiness.checks.map((check) => (
              <tr key={check.id}>
                <td style={strongTd}>{check.label}</td>
                <td style={{ ...td, color: check.ready ? "#047857" : "#b45309", fontWeight: 700 }}>
                  {check.ready ? "مكتمل" : "يتطلب استكمالاً"}
                </td>
                <td style={td}>{check.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: 11, lineHeight: 1.8, color: "#475569" }}>
          هذه الصفحة أداة رقابة داخلية. يبقى التحقق من متطلبات الفترة ومطابقة نموذج التقديم الفعلي
          ومراجعة المختص خطوات لازمة قبل الإيداع لدى الجهة المختصة.
        </p>
      </section>

      <section className="print-page" data-print-section="trial-balance" style={page}>
        <h2 style={h2}>ميزان المراجعة</h2>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>رقم</th>
              <th style={th}>اسم الحساب</th>
              <th style={th}>بند القوائم المالية</th>
              <th style={th}>التصنيف الزكوي والمادة</th>
              <th style={th}>مدين حالي</th>
              <th style={th}>دائن حالي</th>
              <th style={th}>مدين مقارن</th>
              <th style={th}>دائن مقارن</th>
            </tr>
          </thead>
          <tbody>
            {exportAccounts.map((account) => (
              <tr key={account.id}>
                <td style={num}>{account.code || "—"}</td>
                <td style={td}>{account.name || "—"}</td>
                <td style={td}>
                  {
                    STATEMENT_CLASSIFICATIONS[
                      resolveStatementClassification(
                        account.statementClass,
                        account.name,
                        account.type,
                      )
                    ].line
                  }
                </td>
                <td style={td}>
                  {ZAKAT_ACCOUNT_CLASSIFICATIONS[account.zakatClass ?? "unclassified"].label} —{" "}
                  {ZAKAT_ACCOUNT_CLASSIFICATIONS[account.zakatClass ?? "unclassified"].article}
                </td>
                <td style={num}>{fmt(parseAmount(account.debit))}</td>
                <td style={num}>{fmt(parseAmount(account.credit))}</td>
                <td style={num}>{fmt(parseAmount(account.priorDebit ?? "0.00"))}</td>
                <td style={num}>{fmt(parseAmount(account.priorCredit ?? "0.00"))}</td>
              </tr>
            ))}
            <tr>
              <td style={strongTd} />
              <td style={strongTd}>الإجمالي</td>
              <td style={strongTd} />
              <td style={strongTd} />
              <td style={strongNum}>{fmt(tb.totalDebit)}</td>
              <td style={strongNum}>{fmt(tb.totalCredit)}</td>
              <td style={strongNum}>{fmt(tb.totalPriorDebit)}</td>
              <td style={strongNum}>{fmt(tb.totalPriorCredit)}</td>
            </tr>
            <tr>
              <td style={strongTd} />
              <td style={strongTd}>الفرق</td>
              <td style={strongTd} />
              <td style={strongTd} />
              <td style={strongNum}>{fmt(tb.variance)}</td>
              <td style={strongNum} />
              <td style={strongNum}>{fmt(tb.priorVariance)}</td>
              <td style={strongNum} />
            </tr>
          </tbody>
        </table>
      </section>

      {allocatedAccounts.length > 0 && (
        <section className="print-page" data-print-section="account-allocations" style={page}>
          <h2 style={h2}>دليل توزيع أرصدة الحسابات</h2>
          <p style={{ fontSize: 11, color: "#475569", margin: "0 0 12px" }}>
            يوضح هذا السجل الأجزاء التي وزع عليها الحساب الواحد لأغراض العرض والإيضاحات والمعالجة
            الزكوية.
          </p>
          <table style={table}>
            <thead>
              <tr>
                <th style={th}>الحساب</th>
                <th style={th}>وصف الجزء</th>
                <th style={th}>بند القوائم</th>
                <th style={th}>الحالي</th>
                <th style={th}>المقارن</th>
                <th style={th}>المعالجة الزكوية</th>
                <th style={th}>المطابقة</th>
              </tr>
            </thead>
            <tbody>
              {allocatedAccounts.flatMap((account) => {
                const totals = accountAllocationTotals(account);
                return (account.allocations ?? []).map((rawAllocation) => {
                  const allocation = normalizeAccountAllocation(rawAllocation);
                  const definition = STATEMENT_CLASSIFICATIONS[allocation.statementClass];
                  const zakat = ZAKAT_ACCOUNT_CLASSIFICATIONS[allocation.zakatClass];
                  return (
                    <tr key={`${account.id}-${allocation.id}`}>
                      <td style={td}>
                        {account.code ? `${account.code} — ` : ""}
                        {account.name}
                      </td>
                      <td style={td}>{allocation.label || "—"}</td>
                      <td style={td}>{definition.line}</td>
                      <td style={num}>{fmt(parseAmount(allocation.amount))}</td>
                      <td style={num}>{fmt(parseAmount(allocation.priorAmount))}</td>
                      <td style={td}>
                        {zakat.label} — {zakat.article}
                      </td>
                      <td style={td}>
                        {totals.balanced
                          ? "متطابق"
                          : `فرق ${fmt(totals.variance)} / ${fmt(totals.priorVariance)}`}
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </section>
      )}

      <section className="print-page" data-print-section="income-statement" style={page}>
        <h2 style={h2}>قائمة الدخل</h2>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>البيان</th>
              <th style={{ ...th, width: 58 }}>إيضاح</th>
              <th style={th}>الفترة الحالية (ر.س)</th>
              <th style={th}>الفترة المقارنة (ر.س)</th>
            </tr>
          </thead>
          <tbody>
            {income.revenues.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={line.amount}
                priorAmount={line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="إجمالي الإيرادات"
              amount={income.totalRevenue}
              priorAmount={priorRevenue}
              strong
            />
            {income.cogs.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={-line.amount}
                priorAmount={-line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="مجمل الربح"
              amount={income.grossProfit}
              priorAmount={priorRevenue - priorCogs}
              strong
            />
            {income.selling.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={-line.amount}
                priorAmount={-line.priorAmount}
              />
            ))}
            {income.admin.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={-line.amount}
                priorAmount={-line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="إجمالي المصاريف التشغيلية"
              amount={-income.totalOperatingExpenses}
              priorAmount={-priorOperatingExpenses}
              strong
            />
            <ComparativeLine
              name="الربح التشغيلي"
              amount={income.operatingProfit}
              priorAmount={priorRevenue - priorCogs - priorOperatingExpenses}
              strong
            />
            {income.other.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={-line.amount}
                priorAmount={-line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="صافي الربح (الخسارة) قبل الزكاة"
              amount={income.netIncomeBeforeZakat}
              priorAmount={priorNetIncomeBeforeZakat}
              strong
            />
            {income.zakat.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={-line.amount}
                priorAmount={-line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="صافي الربح (الخسارة) بعد الزكاة"
              amount={income.netIncome}
              priorAmount={priorNetIncome}
              strong
            />
          </tbody>
        </table>
      </section>

      <section className="print-page" data-print-section="financial-position" style={page}>
        <h2 style={h2}>قائمة المركز المالي</h2>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>البيان</th>
              <th style={{ ...th, width: 58 }}>إيضاح</th>
              <th style={th}>الفترة الحالية (ر.س)</th>
              <th style={th}>الفترة المقارنة (ر.س)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={strongTd} colSpan={4}>
                الأصول غير المتداولة
              </td>
            </tr>
            {position.nonCurrentAssets.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={line.amount}
                priorAmount={line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="إجمالي الأصول غير المتداولة"
              amount={position.totalNonCurrentAssets}
              priorAmount={position.priorTotalNonCurrentAssets}
              strong
            />
            <tr>
              <td style={strongTd} colSpan={4}>
                الأصول المتداولة
              </td>
            </tr>
            {position.currentAssets.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={line.amount}
                priorAmount={line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="إجمالي الأصول المتداولة"
              amount={position.totalCurrentAssets}
              priorAmount={position.priorTotalCurrentAssets}
              strong
            />
            <ComparativeLine
              name="إجمالي الأصول"
              amount={position.totalAssets}
              priorAmount={position.priorTotalAssets}
              strong
            />
            <tr>
              <td style={strongTd} colSpan={4}>
                الالتزامات غير المتداولة
              </td>
            </tr>
            {position.nonCurrentLiabilities.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={line.amount}
                priorAmount={line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="إجمالي الالتزامات غير المتداولة"
              amount={position.totalNonCurrentLiabilities}
              priorAmount={position.priorTotalNonCurrentLiabilities}
              strong
            />
            <tr>
              <td style={strongTd} colSpan={4}>
                الالتزامات المتداولة
              </td>
            </tr>
            {position.currentLiabilities.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={line.amount}
                priorAmount={line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="إجمالي الالتزامات المتداولة"
              amount={position.totalCurrentLiabilities}
              priorAmount={position.priorTotalCurrentLiabilities}
              strong
            />
            <ComparativeLine
              name="إجمالي الالتزامات"
              amount={position.totalLiabilities}
              priorAmount={position.priorTotalLiabilities}
              strong
            />
            <tr>
              <td style={strongTd} colSpan={4}>
                حقوق الملكية
              </td>
            </tr>
            {position.equity.map((line) => (
              <ComparativeLine
                key={line.id}
                name={line.name}
                noteReference={noteReferences[line.noteClass]}
                amount={line.amount}
                priorAmount={line.priorAmount}
              />
            ))}
            <ComparativeLine
              name="إجمالي حقوق الملكية"
              amount={position.totalEquity}
              priorAmount={position.priorTotalEquity}
              strong
            />
            <ComparativeLine
              name="إجمالي الالتزامات وحقوق الملكية"
              amount={position.totalLiabilities + position.totalEquity}
              priorAmount={position.priorTotalLiabilities + position.priorTotalEquity}
              strong
            />
            <ComparativeLine
              name="الفرق"
              amount={position.variance}
              priorAmount={position.priorVariance}
              strong
            />
          </tbody>
        </table>
      </section>

      <section className="print-page" data-print-section="equity-changes" style={page}>
        <h2 style={h2}>قائمة التغيرات في حقوق الملكية</h2>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>البند</th>
              <th style={th}>رصيد أول المدة</th>
              <th style={th}>الحركة خلال الفترة</th>
              <th style={th}>رصيد آخر المدة</th>
            </tr>
          </thead>
          <tbody>
            {equityChanges.lines.map((line) => (
              <tr key={line.id}>
                <td style={td}>{line.name}</td>
                <td style={num}>{fmt(line.openingBalance)}</td>
                <td style={num}>{fmt(line.movement)}</td>
                <td style={num}>{fmt(line.closingBalance)}</td>
              </tr>
            ))}
            <tr>
              <td style={strongTd}>الإجمالي</td>
              <td style={strongNum}>{fmt(equityChanges.totalOpening)}</td>
              <td style={strongNum}>{fmt(equityChanges.totalMovement)}</td>
              <td style={strongNum}>{fmt(equityChanges.totalClosing)}</td>
            </tr>
            <tr>
              <td style={strongTd}>حقوق الملكية في نهاية الفترة المقارنة</td>
              <td style={strongNum}>{fmt(equityChanges.priorPeriodClosing)}</td>
              <td style={strongNum} />
              <td style={strongNum} />
            </tr>
            <tr>
              <td style={strongTd}>فرق أول المدة عن نهاية المقارنة</td>
              <td style={strongNum}>{fmt(equityChanges.openingPriorVariance)}</td>
              <td style={strongNum} />
              <td style={strongNum} />
            </tr>
            <tr>
              <td style={strongTd}>حقوق الملكية بحسب المركز المالي الحالي</td>
              <td style={strongNum} />
              <td style={strongNum} />
              <td style={strongNum}>{fmt(equityChanges.currentFinancialPosition)}</td>
            </tr>
            <tr>
              <td style={strongTd}>فرق آخر المدة عن المركز المالي</td>
              <td style={strongNum} />
              <td style={strongNum} />
              <td style={strongNum}>{fmt(equityChanges.closingPositionVariance)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="print-page" data-print-section="cash-flows" style={page}>
        <h2 style={h2}>قائمة التدفقات النقدية — الطريقة غير المباشرة</h2>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>البيان</th>
              <th style={th}>المبلغ (ر.س)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={strongTd} colSpan={2}>
                الأنشطة التشغيلية
              </td>
            </tr>
            <Line name="صافي ربح (خسارة) الفترة" amount={cashFlow.netIncome} />
            {cashFlow.nonCashAdjustments.map((line) => (
              <Line key={line.id} name={line.name} amount={line.amount} />
            ))}
            {cashFlow.workingCapitalChanges.map((line) => (
              <Line key={line.id} name={line.name} amount={line.amount} />
            ))}
            <Line
              name="صافي النقد من الأنشطة التشغيلية"
              amount={cashFlow.netOperatingCashFlow}
              strong
            />
            <tr>
              <td style={strongTd} colSpan={2}>
                الأنشطة الاستثمارية
              </td>
            </tr>
            {cashFlow.investingActivities.map((line) => (
              <Line key={line.id} name={line.name} amount={line.amount} />
            ))}
            <Line
              name="صافي النقد من الأنشطة الاستثمارية"
              amount={cashFlow.netInvestingCashFlow}
              strong
            />
            <tr>
              <td style={strongTd} colSpan={2}>
                الأنشطة التمويلية
              </td>
            </tr>
            {cashFlow.financingActivities.map((line) => (
              <Line key={line.id} name={line.name} amount={line.amount} />
            ))}
            <Line
              name="صافي النقد من الأنشطة التمويلية"
              amount={cashFlow.netFinancingCashFlow}
              strong
            />
            <Line name="صافي التغير في النقد وما في حكمه" amount={cashFlow.netCashChange} strong />
            <Line name="النقد وما في حكمه أول الفترة" amount={cashFlow.cashAtBeginning} />
            <Line name="النقد وما في حكمه آخر الفترة" amount={cashFlow.cashAtEnd} strong />
            <Line name="فرق المطابقة" amount={cashFlow.reconciliationVariance} strong />
          </tbody>
        </table>
        {cashFlow.issues.length > 0 && (
          <div
            style={{
              border: "1px solid #f59e0b",
              background: "#fffbeb",
              padding: 10,
              fontSize: 11,
            }}
          >
            <strong>ملاحظات قبل الاعتماد:</strong> {cashFlow.issues.join(" · ")}
          </div>
        )}
      </section>

      {cashFlowAdjustments.length > 0 && (
        <section className="print-page" data-print-section="cash-flow-adjustments" style={page}>
          <h2 style={h2}>سجل تسويات التدفقات النقدية</h2>
          <table style={table}>
            <thead>
              <tr>
                <th style={th}>النوع</th>
                <th style={th}>البيان</th>
                <th style={th}>المبلغ</th>
                <th style={th}>مرجع المستند</th>
                <th style={th}>المراجعة</th>
              </tr>
            </thead>
            <tbody>
              {cashFlowAdjustments.map((adjustment) => (
                <tr key={adjustment.id}>
                  <td style={td}>{CASH_FLOW_ADJUSTMENT_CATEGORIES[adjustment.category]}</td>
                  <td style={td}>{adjustment.description || "—"}</td>
                  <td style={num}>{fmt(parseAmount(adjustment.amount))}</td>
                  <td style={td}>{adjustment.evidence || "—"}</td>
                  <td style={td}>{adjustment.reviewed ? "راجعه المختص" : "غير مراجع"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="print-page" data-print-section="zakat-workpaper" style={page}>
        <h2 style={h2}>الإقرار وورقة العمل الزكوية</h2>
        <table style={table} data-testid="zakat-rule-set">
          <tbody>
            <tr>
              <td style={strongTd}>إصدار قواعد الاحتساب</td>
              <td style={td} colSpan={3}>
                {zakatRuleSet.label}
              </td>
            </tr>
            <tr>
              <td style={strongTd}>المعرف المثبت</td>
              <td style={td}>{zakatRuleSet.id}</td>
              <td style={strongTd}>نطاق السريان</td>
              <td style={td}>
                من {zakatRuleSet.effectiveFrom} إلى {zakatRuleSet.effectiveTo ?? "مستمرة"}
              </td>
            </tr>
            <tr>
              <td style={strongTd}>قرار الإصدار</td>
              <td style={td}>{zakatRuleSet.decision}</td>
              <td style={strongTd}>قرار التعديل</td>
              <td style={td}>{zakatRuleSet.amendmentDecision}</td>
            </tr>
            <tr>
              <td style={strongTd}>آخر تحقق من المصدر الرسمي</td>
              <td style={td}>{zakatRuleSet.verifiedAt}</td>
              <td style={strongTd}>إصدار السجل</td>
              <td style={td}>{zakatRuleSet.version}</td>
            </tr>
          </tbody>
        </table>
        <table style={table} data-testid="zakat-engine-validation">
          <thead>
            <tr>
              <th style={th} colSpan={4}>
                سجل تحقق محرك الاحتساب — {zakatEngineValidation.profile.id}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={strongTd}>الحالة</td>
              <td style={td}>
                {zakatEngineValidation.passed ? "جميع الحالات ناجحة" : "توجد حالات فاشلة"}
              </td>
              <td style={strongTd}>آخر تحقق</td>
              <td style={td}>{zakatEngineValidation.profile.verifiedAt}</td>
            </tr>
            <tr>
              <td style={strongTd}>إصدار القواعد</td>
              <td style={td}>{zakatEngineValidation.profile.ruleSetId}</td>
              <td style={strongTd}>نتيجة الحالات</td>
              <td style={td}>
                {zakatEngineValidation.passedCount}/{zakatEngineValidation.scenarios.length} ناجحة
              </td>
            </tr>
            {zakatEngineValidation.scenarios.map((scenario) => (
              <tr key={scenario.id}>
                <td style={td}>{scenario.label}</td>
                <td style={td}>{scenario.articles}</td>
                <td style={num}>
                  {scenario.actual.zakatDue === null ? "غير مستحقة" : fmt(scenario.actual.zakatDue)}
                </td>
                <td style={td}>{scenario.passed ? "ناجحة" : scenario.differences.join("؛ ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table style={table}>
          <tbody>
            <tr>
              <td style={strongTd}>طريقة المحاسبة</td>
              <td style={td}>{ZAKAT_PROFILE_LABELS[zakatProfile.method]}</td>
              <td style={strongTd}>نوع النشاط</td>
              <td style={td}>{ZAKAT_PROFILE_LABELS[zakatProfile.activity]}</td>
            </tr>
            <tr>
              <td style={strongTd}>الملكية</td>
              <td style={td}>{ZAKAT_PROFILE_LABELS[zakatProfile.ownership]}</td>
              <td style={strongTd}>نوع الإقرار</td>
              <td style={td}>{ZAKAT_PROFILE_LABELS[zakatProfile.filing]}</td>
            </tr>
            <tr>
              <td style={strongTd}>أساس السنة</td>
              <td style={td}>{ZAKAT_PROFILE_LABELS[zakatProfile.yearBasis]}</td>
              <td style={strongTd}>نوع الفترة</td>
              <td style={td}>{ZAKAT_PROFILE_LABELS[zakatProfile.periodKind]}</td>
            </tr>
          </tbody>
        </table>
        {zakatProfile.ownership === "mixed" && (
          <table style={table}>
            <tbody>
              <tr>
                <td style={strongTd}>نسبة الملكية الخاضعة للزكاة</td>
                <td style={num}>{zakatSummary?.ownershipAllocation.zakatPercent ?? 0}%</td>
                <td style={strongTd}>نسبة الملكية الخاضعة لضريبة الدخل</td>
                <td style={num}>{zakatSummary?.ownershipAllocation.incomeTaxPercent ?? 0}%</td>
              </tr>
              <tr>
                <td style={strongTd}>مرجع الملكية</td>
                <td style={td} colSpan={3}>
                  {zakatSummary?.ownershipAllocation.evidence || "—"}
                </td>
              </tr>
            </tbody>
          </table>
        )}
        {zakatProfile.periodKind === "merger" && (
          <>
            <h3 style={{ fontSize: 14 }}>معالجة الاندماج — المادة 14</h3>
            <table style={table}>
              <tbody>
                <tr>
                  <td style={strongTd}>نوع العملية</td>
                  <td style={td}>
                    {zakatProfile.mergerDetails.transactionType === "newEntity"
                      ? "اندماج منشئ لكيان جديد"
                      : "استحواذ مكلف على مكلف آخر"}
                  </td>
                  <td style={strongTd}>تاريخ النفاذ</td>
                  <td style={td}>{zakatProfile.mergerDetails.effectiveDate || "—"}</td>
                </tr>
                <tr>
                  <td style={strongTd}>السنوات النظامية المحتسبة</td>
                  <td style={num}>{zakatSummary?.merger.statutoryYears ?? 0}</td>
                  <td style={strongTd}>المعدل الفعلي</td>
                  <td style={num}>
                    {((zakatSummary?.merger.effectiveRate ?? 0) * 100).toFixed(6)}%
                  </td>
                </tr>
                <tr>
                  <td style={strongTd}>مرجع الاندماج</td>
                  <td style={td} colSpan={3}>
                    {zakatProfile.mergerDetails.legalReference || "—"}
                  </td>
                </tr>
              </tbody>
            </table>
            <table style={table}>
              <thead>
                <tr>
                  <th style={th}>الطرف</th>
                  <th style={th}>السجل/التسجيل</th>
                  <th style={th}>الدور</th>
                  <th style={th}>آخر إقرار</th>
                </tr>
              </thead>
              <tbody>
                {zakatProfile.mergerDetails.parties.map((party) => (
                  <tr key={party.id}>
                    <td style={td}>{party.name || "—"}</td>
                    <td style={td}>{party.registrationNumber || "—"}</td>
                    <td style={td}>
                      {party.role === "acquirer" ? "مكلف مستحوذ" : "مكلف مندمج/سابق"}
                    </td>
                    <td style={td}>{party.lastFiledReturnDate || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {zakatProfile.filing === "consolidated" && (
          <>
            <h3 style={{ fontSize: 14 }}>بيانات الإقرار الزكوي الموحد — المادة 16</h3>
            <table style={table}>
              <thead>
                <tr>
                  <th style={th}>الشركة</th>
                  <th style={th}>السجل/التسجيل</th>
                  <th style={th}>الدولة</th>
                  <th style={th}>الدور</th>
                  <th style={th}>الملكية المباشرة</th>
                  <th style={th}>الملكية غير المباشرة</th>
                  <th style={th}>إقرار المعلومات</th>
                </tr>
              </thead>
              <tbody>
                {zakatProfile.consolidatedFiling.members.map((member) => (
                  <tr key={member.id}>
                    <td style={td}>{member.name || "—"}</td>
                    <td style={td}>{member.registrationNumber || "—"}</td>
                    <td style={td}>
                      {member.jurisdiction === "saudi" ? "داخل المملكة" : "خارج المملكة"}
                    </td>
                    <td style={td}>
                      {member.role === "parent"
                        ? "قابضة"
                        : member.role === "subsidiary"
                          ? "تابعة"
                          : "مملوكة للشركاء أنفسهم"}
                    </td>
                    <td style={num}>{member.directOwnershipPercent}%</td>
                    <td style={num}>{member.indirectGroupOwnershipPercent}%</td>
                    <td style={td}>
                      {member.role === "parent"
                        ? "غير مطلوب"
                        : member.informationReturnConfirmed
                          ? "مؤكد"
                          : "غير مؤكد"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3 style={{ fontSize: 14 }}>سجل الاستبعادات البينية</h3>
            <table style={table}>
              <thead>
                <tr>
                  <th style={th}>الفئة</th>
                  <th style={th}>الطرف المدين</th>
                  <th style={th}>الطرف الدائن</th>
                  <th style={th}>المبلغ</th>
                  <th style={th}>المرجع</th>
                  <th style={th}>المراجعة</th>
                </tr>
              </thead>
              <tbody>
                {zakatProfile.consolidatedFiling.eliminations.length ? (
                  zakatProfile.consolidatedFiling.eliminations.map((elimination) => (
                    <tr key={elimination.id}>
                      <td style={td}>
                        {CONSOLIDATED_ELIMINATION_CATEGORIES[elimination.category]}
                      </td>
                      <td style={td}>
                        {zakatProfile.consolidatedFiling.members.find(
                          (member) => member.id === elimination.debitMemberId,
                        )?.name || "—"}
                      </td>
                      <td style={td}>
                        {zakatProfile.consolidatedFiling.members.find(
                          (member) => member.id === elimination.creditMemberId,
                        )?.name || "—"}
                      </td>
                      <td style={num}>{fmt(parseAmount(elimination.amount))}</td>
                      <td style={td}>{elimination.evidence || "—"}</td>
                      <td style={td}>{elimination.reviewed ? "معتمد" : "غير معتمد"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td style={td} colSpan={6}>
                      لا توجد قيود استبعاد مسجلة
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <table style={table}>
              <tbody>
                <Line
                  name="عدد شركات المجموعة"
                  amount={zakatSummary?.consolidatedFiling.memberCount ?? 0}
                />
                <Line
                  name="إجمالي الاستبعادات الموثقة"
                  amount={zakatSummary?.consolidatedFiling.totalEliminations ?? 0}
                  strong
                />
              </tbody>
            </table>
          </>
        )}
        {zakatProfile.method === "estimated" && (
          <>
            <h3 style={{ fontSize: 14 }}>احتساب المكلف التقديري — المواد 82–91</h3>
            <table style={table}>
              <tbody>
                <tr>
                  <td style={strongTd}>معيار المبيعات المختار</td>
                  <td style={td} colSpan={3}>
                    {zakatSummary
                      ? ESTIMATED_SALES_BASIS_LABELS[zakatSummary.estimatedActivity.salesBasis]
                      : "—"}
                  </td>
                </tr>
                <Line
                  name="مبيعات القيمة المضافة"
                  amount={zakatSummary?.estimatedActivity.vatSales ?? 0}
                />
                <Line
                  name="مبيعات التصرفات العقارية الاقتصادية"
                  amount={zakatSummary?.estimatedActivity.rettEconomicSales ?? 0}
                />
                <Line
                  name="المبيعات المختارة للتقدير"
                  amount={zakatSummary?.estimatedActivity.selectedSales ?? 0}
                  strong
                />
                <Line
                  name="جزء رأس المال — المبيعات ÷ 8"
                  amount={zakatSummary?.estimatedActivity.capitalComponent ?? 0}
                />
                <Line
                  name="جزء الربح — المبيعات × 15%"
                  amount={zakatSummary?.estimatedActivity.profitComponent ?? 0}
                />
                <Line
                  name="الوعاء وفق المعادلة"
                  amount={zakatSummary?.estimatedActivity.formulaBase ?? 0}
                />
                <Line
                  name="رأس المال المسجل"
                  amount={zakatSummary?.estimatedActivity.registeredCapital ?? 0}
                />
                <Line
                  name="الوعاء النهائي قبل توزيع الملكية"
                  amount={zakatSummary?.estimatedActivity.finalBase ?? 0}
                  strong
                />
                <Line
                  name="الحد الأدنى للزكاة"
                  amount={zakatSummary?.estimatedActivity.minimumZakat ?? 500}
                />
                <Line
                  name="الزكاة التي اختار المكلف زيادتها"
                  amount={zakatSummary?.estimatedActivity.voluntaryZakat ?? 0}
                />
              </tbody>
            </table>
          </>
        )}
        {zakatProfile.method === "accounts" && zakatProfile.activity === "finance" && (
          <>
            <h3 style={{ fontSize: 14 }}>احتساب أنشطة التمويل — المواد 67–72</h3>
            <table style={table}>
              <tbody>
                <Line name="حقوق الملكية" amount={zakatSummary?.financeActivity.equity ?? 0} />
                {Object.entries(FINANCE_SOURCE_FIELDS).map(([key, label]) => (
                  <Line
                    key={key}
                    name={label}
                    amount={
                      zakatSummary?.financeActivity.sourceValues[
                        key as keyof typeof FINANCE_SOURCE_FIELDS
                      ] ?? 0
                    }
                  />
                ))}
                <Line
                  name="إجمالي مصادر الأموال"
                  amount={zakatSummary?.financeActivity.sourcesOfFunds ?? 0}
                  strong
                />
                <Line
                  name="إجمالي الأصول"
                  amount={zakatSummary?.financeActivity.totalAssets ?? 0}
                />
                {Object.entries(FINANCE_NON_ZAKAT_ASSET_FIELDS).map(([key, label]) => (
                  <Line
                    key={key}
                    name={label}
                    amount={
                      zakatSummary?.financeActivity.nonZakatAssetValues[
                        key as keyof typeof FINANCE_NON_ZAKAT_ASSET_FIELDS
                      ] ?? 0
                    }
                  />
                ))}
                <Line
                  name="إجمالي الأصول غير الزكوية والمزكاة"
                  amount={zakatSummary?.financeActivity.nonZakatAssets ?? 0}
                />
                <Line
                  name="الأصول الزكوية"
                  amount={zakatSummary?.financeActivity.zakatAssets ?? 0}
                />
                <Line
                  name="الوعاء وفق المادة 67"
                  amount={zakatSummary?.financeActivity.rawBase ?? 0}
                />
                <Line
                  name="الوعاء بعد حدود المادة 71 أو حكم المادة 72"
                  amount={zakatSummary?.financeActivity.finalBase ?? 0}
                  strong
                />
              </tbody>
            </table>
          </>
        )}
        <h3 style={{ fontSize: 14 }}>ملخص الاحتساب</h3>
        <table style={table}>
          <tbody>
            <Line name="عدد أيام الفترة" amount={zakatSummary?.days ?? 0} />
            <Line name="نسبة الزكاة (%)" amount={(zakatSummary?.rate ?? 0) * 100} />
            <Line name="حقوق الملكية" amount={zakatSummary?.equity ?? 0} />
            <Line name="حقوق الملكية قبل نتيجة الفترة" amount={zakatFinancialLinkage(accounts).equityBeforeCurrentProfit} />
            <Line name="صافي الربح بعد الزكاة — مرتبط بقائمة الدخل" amount={income.netIncome} />
            <Line name="مصروف الزكاة المسجل" amount={income.totalZakat} />
            <Line name="مخصص الزكاة المسجل بالمركز المالي" amount={zakatFinancialLinkage(accounts).provision} />
            <Line name="حركة المخصص المطلوب مطابقتها مع السداد والتسويات" amount={zakatFinancialLinkage(accounts).unreconciledMovement} />
            <Line
              name="نتيجة النشاط الدفترية"
              amount={zakatSummary?.bookResult ?? income.netIncome}
            />
            <Line name="تسويات نتيجة النشاط" amount={zakatSummary?.profitAdjustment ?? 0} />
            <Line
              name="نتيجة النشاط المعدلة"
              amount={zakatSummary?.adjustedResult ?? income.netIncome}
            />
            <Line name="الإضافات" amount={zakatSummary?.additions ?? 0} />
            <Line name="الحسميات" amount={zakatSummary?.deductions ?? 0} />
            <Line name="الإجمالي قبل حدود الوعاء" amount={zakatSummary?.rawSubtotal ?? 0} />
            <Line name="الوعاء المحسوب" amount={zakatSummary?.calculatedBase ?? 0} />
            <Line name="الوعاء الأولي بعد الحدود" amount={zakatSummary?.preliminaryBase ?? 0} />
            <Line
              name="حصة الوعاء الخاضعة للزكاة"
              amount={zakatSummary?.ownershipAllocation.zakatShareBase ?? 0}
              strong
            />
            {zakatProfile.ownership === "mixed" && (
              <Line
                name="الحصة المرجعية غير الزكوية — ليست وعاء ضريبة دخل"
                amount={zakatSummary?.ownershipAllocation.nonZakatReferenceShare ?? 0}
              />
            )}
            <Line
              name={zakatDue === null ? "الزكاة المستحقة (غير معتمدة)" : "الزكاة المستحقة"}
              amount={zakatDue ?? 0}
              strong
            />
          </tbody>
        </table>

        <h3 style={{ fontSize: 14 }}>بنود الإقرار المدخلة</h3>
        {zakatRows.length === 0 ? (
          <table style={table}>
            <tbody>
              <tr>
                <td style={td}>لا توجد بنود مدخلة</td>
                <td style={num}>0.00</td>
              </tr>
            </tbody>
          </table>
        ) : (
          zakatRows.map((row, index) => {
            const details = detailObject(row);
            const sourceAccount = accounts.find((account) => account.id === row.accountId);
            const sourceAllocation = sourceAccount?.allocations?.find(
              (allocation) => allocation.id === row.allocationId,
            );
            return (
              <div key={row.id} style={{ marginBottom: 16, pageBreakInside: "avoid" }}>
                <table style={table}>
                  <tbody>
                    <tr>
                      <td style={strongTd}>البند {index + 1}</td>
                      <td style={td}>
                        {ZAKAT_RULES[row.rule].label} — المادة {ZAKAT_RULES[row.rule].article}
                      </td>
                    </tr>
                    <tr>
                      <td style={strongTd}>الحساب</td>
                      <td style={td}>
                        {sourceAccount
                          ? `${sourceAccount.name}${sourceAllocation ? ` — ${sourceAllocation.label || "جزء توزيع"}` : ""}`
                          : "حساب غير معروف"}
                      </td>
                    </tr>
                    <tr>
                      <td style={strongTd}>نوع التسوية</td>
                      <td style={td}>
                        {row.rule === "profit"
                          ? ZAKAT_PROFIT_ADJUSTMENTS[row.profitType ?? "legacy"].label
                          : ZAKAT_RULES[row.rule].kind === "addition"
                            ? "إضافة"
                            : ZAKAT_RULES[row.rule].kind === "deduction"
                              ? "حسم"
                              : "فحص حقوق ملكية دون أثر مكرر"}
                      </td>
                    </tr>
                    <tr>
                      <td style={strongTd}>المبلغ</td>
                      <td style={num}>{fmt(parseAmount(row.amount))}</td>
                    </tr>
                    <tr>
                      <td style={strongTd}>المستند</td>
                      <td style={td}>{row.evidence || "—"}</td>
                    </tr>
                    <tr>
                      <td style={strongTd}>حالة المراجعة</td>
                      <td style={td}>{row.reviewed ? "مراجع" : "غير مراجع"}</td>
                    </tr>
                    <tr>
                      <td style={strongTd}>نتيجة الفحص</td>
                      <td style={td}>{assessmentSummary(row)}</td>
                    </tr>
                    {details &&
                      Object.entries(details).map(([key, value]) => (
                        <tr key={key}>
                          <td style={strongTd}>{DETAIL_LABELS[key] || key}</td>
                          <td style={MONEY_KEYS.test(key) ? num : td}>
                            {displayDetailValue(key, value)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            );
          })
        )}

        <h3 style={{ fontSize: 14 }}>اعتماد المراجعة</h3>
        <table style={table}>
          <tbody>
            <tr>
              <td style={strongTd}>اسم المراجع</td>
              <td style={td}>{zakatCertification.reviewerName || "—"}</td>
            </tr>
            <tr>
              <td style={strongTd}>تاريخ المراجعة</td>
              <td style={num}>{zakatCertification.reviewedAt || "—"}</td>
            </tr>
            {(
              Object.keys(ZAKAT_CERTIFICATION_LABELS) as Array<
                keyof typeof ZAKAT_CERTIFICATION_LABELS
              >
            ).map((key) => (
              <tr key={key}>
                <td style={strongTd}>{ZAKAT_CERTIFICATION_LABELS[key]}</td>
                <td style={td}>{zakatCertification[key] ? "نعم" : "لا"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="print-page" data-print-section="zakat-audit" style={page}>
        <h2 style={h2}>تقرير التدقيق الزكوي التفصيلي</h2>
        <table style={table}>
          <tbody>
            <tr>
              <td style={strongTd}>البنود المكتملة</td>
              <td style={num}>{zakatSummary?.auditSummary.acceptedItems ?? 0}</td>
              <td style={strongTd}>البنود غير المكتملة</td>
              <td style={num}>{zakatSummary?.auditSummary.incompleteItems ?? 0}</td>
            </tr>
            <tr>
              <td style={strongTd}>تنسيب الالتزامات</td>
              <td style={td}>
                {zakatSummary?.auditSummary.liabilityAllocationApplied ? "مطبق" : "غير مطبق"}
              </td>
              <td style={strongTd}>حدود الوعاء</td>
              <td style={td}>
                {zakatSummary?.auditSummary.minimumApplied ? "الحد الأدنى مطبق" : "—"}
                {zakatSummary?.auditSummary.upperLimitApplied ? " · الحد الأعلى مطبق" : ""}
              </td>
            </tr>
          </tbody>
        </table>
        {(zakatSummary?.auditTrail ?? []).length === 0 ? (
          <p style={{ fontSize: 12 }}>لا توجد بنود زكوية مدخلة.</p>
        ) : (
          zakatSummary?.auditTrail.map((item) => (
            <div key={item.rowId} style={{ marginBottom: 18, pageBreakInside: "avoid" }}>
              <table style={table}>
                <tbody>
                  <tr>
                    <td style={strongTd}>البند {item.rowNumber}</td>
                    <td style={td}>
                      {item.title} — المادة {item.article}
                    </td>
                  </tr>
                  <tr>
                    <td style={strongTd}>الحساب والتصنيف</td>
                    <td style={td}>
                      {item.accountName} · {item.zakatClassification}
                    </td>
                  </tr>
                  <tr>
                    <td style={strongTd}>حالة الفحص</td>
                    <td style={td}>{item.status === "accepted" ? "مكتمل" : "غير مكتمل"}</td>
                  </tr>
                  <tr>
                    <td style={strongTd}>سبب المعالجة</td>
                    <td style={td}>{item.rationale}</td>
                  </tr>
                  <tr>
                    <td style={strongTd}>الأثر المقترح على الوعاء</td>
                    <td style={num}>{fmt(item.proposedImpact)}</td>
                  </tr>
                  <tr>
                    <td style={strongTd}>الأثر المحتسب قبل حدود الوعاء</td>
                    <td style={num}>{fmt(item.recognizedImpactBeforeLimits)}</td>
                  </tr>
                  <tr>
                    <td style={strongTd}>الأثر المعتمد</td>
                    <td style={num}>
                      {item.approvedImpact === null ? "غير معتمد" : fmt(item.approvedImpact)}
                    </td>
                  </tr>
                  <tr>
                    <td style={strongTd}>المستندات المطلوبة</td>
                    <td style={td}>{item.requiredDocuments.join("؛ ")}</td>
                  </tr>
                  <tr>
                    <td style={strongTd}>المرجع المقدم</td>
                    <td style={td}>{item.evidence || "—"}</td>
                  </tr>
                  <tr>
                    <td style={strongTd}>النواقص</td>
                    <td style={td}>{item.missingRequirements.join("؛ ") || "لا يوجد"}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))
        )}
      </section>

      {notes.length > 0 && (
        <section className="print-page" data-print-section="notes" style={page}>
          <h2 style={h2}>الإيضاحات المتممة للقوائم المالية</h2>
          {notes.map((note) => (
            <div key={note.id} style={{ marginBottom: 22 }}>
              <h3
                style={{
                  margin: "0 0 6px",
                  paddingBottom: 5,
                  borderBottom: "1px solid #cbd5e1",
                  fontSize: 14,
                  color: "#1e293b",
                }}
              >
                {note.noteClass && noteReferences[note.noteClass]
                  ? `إيضاح (${noteReferences[note.noteClass]}) — ${note.title.replace(/^إيضاح — /, "")}`
                  : note.title}
              </h3>
              <p style={{ margin: "0 0 10px", fontSize: 12, lineHeight: 1.8 }}>{note.body}</p>
              {note.schedule && (
                <div className="allow-page-break">
                  <p
                    style={{
                      margin: "0 0 5px",
                      fontSize: 11,
                      fontWeight: 700,
                      pageBreakAfter: "avoid",
                      breakAfter: "avoid-page",
                    }}
                  >
                    {note.schedule.title}
                  </p>
                  <p
                    style={{
                      margin: "0 0 8px",
                      fontSize: 9,
                      color: "#64748b",
                      pageBreakAfter: "avoid",
                      breakAfter: "avoid-page",
                    }}
                  >
                    {note.schedule.description}
                  </p>
                  <table style={{ ...table, marginBottom: 8 }}>
                    <thead>
                      <tr>
                        {note.schedule.columns.map((column) => (
                          <th
                            key={column.key}
                            style={{
                              ...th,
                              fontSize: 9,
                              textAlign: column.kind === "amount" ? "left" : "right",
                            }}
                          >
                            {column.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {note.schedule.rows.map((row) => (
                        <tr key={row.id}>
                          {note.schedule!.columns.map((column) => {
                            const value = row.values[column.key];
                            const baseStyle =
                              column.kind === "amount"
                                ? row.source === "total"
                                  ? strongNum
                                  : num
                                : row.source === "total"
                                  ? strongTd
                                  : td;
                            return (
                              <td
                                key={column.key}
                                style={{
                                  ...baseStyle,
                                  fontSize: 9,
                                  color: row.source === "template" ? "#94a3b8" : undefined,
                                }}
                              >
                                {column.kind === "amount"
                                  ? fmt(Number(value ?? 0))
                                  : String(value ?? "")}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
});
