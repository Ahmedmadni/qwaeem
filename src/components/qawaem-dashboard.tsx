import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ZakatArticlesGuide } from "@/components/zakat-articles-guide";
import { TrialBalanceAnalyzer } from "@/components/trial-balance-analyzer";
import { TypeClassificationSettings } from "@/components/type-classification-settings";
import { Button } from "@/components/ui/button";
import { SlidersHorizontal } from "lucide-react";
import { TYPE_DEFAULTS_STORAGE_KEY, applyTypeDefaults, parseTypeDefaults, type TypeClassificationDefaults } from "@/lib/type-classification-defaults";
import { applyTrialClassificationProposals } from "@/lib/trial-analysis";
import {
  ACCOUNT_TYPES,
  DEFAULT_ACCOUNTS,
  DEFAULT_COMPANY,
  CASH_FLOW_CLASSIFICATIONS,
  CASH_FLOW_ADJUSTMENT_CATEGORIES,
  COUNTERPARTY_CLASSIFICATIONS,
  HOLDING_PURPOSES,
  MAPPING_CONFIDENCE_LEVELS,
  MAPPING_SOURCE_LABELS,
  NOTE_CLASSIFICATIONS,
  STATEMENT_CLASSIFICATIONS,
  TAX_CLASSIFICATIONS,
  TYPE_BADGE,
  ZAKAT_ACCOUNT_CLASSIFICATIONS,
  accountClassificationIssues,
  accountAllocationTotals,
  applyAccountStatementClassification,
  balanceSheet,
  zakatFinancialLinkage,
  cashFlowStatement,
  classificationDefaults,
  classificationReviewSummary,
  clientMissingRequirements,
  confirmAccountClassification,
  createAccountAllocation,
  createCashFlowAdjustment,
  createNoteDisclosure,
  deliveryReadinessReport,
  downloadImportTemplate,
  type TrialBalanceMode,
  equityChangesStatement,
  exportClientMissingRequirementsWorkbook,
  exportWorkbook,
  fmt,
  generateNotes,
  incomeStatement,
  inferStatementClassification,
  normalizeAccountClassification,
  naturalAccountBalance,
  noteDisclosureRequirements,
  noteDisclosureSchedules,
  parseAmount,
  parseTrialBalanceFile,
  recommendedZakatClassification,
  trialBalanceTotals,
  uid,
  validZakatClassification,
  statementClassificationsForType,
  statementClassificationsForFamily,
  suggestAccountClassification,
  zakatClassificationsForType,
  type Account,
  type AccountAllocation,
  type AccountType,
  type CashFlowLine,
  type CashFlowAdjustment,
  type CompanyProfile,
  type ClientMissingRequirement,
  type DeliveryReadiness,
  type DeliveryReadinessCheck,
  type FinancialNote,
  type NoteDisclosure,
  type NoteDisclosureSchedule,
  type NoteClassification,
  type StatementLine,
  type StatementClassification,
  type ZakatAccountClassification,
} from "@/lib/accounting";
import { StatementsPrint } from "@/components/statements-print";
import { exportPdf, exportWord } from "@/lib/export-doc";
import { createProjectSnapshot, parseProjectSnapshot, validateProject } from "@/lib/project";
import {
  compareProjectSnapshotsDetailed,
  exportProjectComparisonWorkbook,
  type DetailedProjectVersionComparison,
  type ProjectDifferenceStatus,
} from "@/lib/project-comparison";
import {
  FINAL_REVIEW_STATUSES,
  exportFinalReviewWorkbook,
  finalReviewRegister,
  syncFinalReviewActions,
  updateFinalReviewAction,
  type FinalReviewAction,
  type FinalReviewStatus,
} from "@/lib/final-review";
import {
  DEFAULT_REPORT_APPROVAL,
  REPORT_PACKAGE_STATUSES,
  invalidateReportApproval,
  reportApprovalReadiness,
  type ReportApproval,
} from "@/lib/report-approval";
import {
  CLASSIFICATION_RULES_STORAGE_KEY,
  applyClassificationRules,
  classificationClientKey,
  classificationRuleLibrary,
  createClassificationRule,
  parseClassificationRuleLibrary,
  upsertClassificationRules,
  type ClassificationRule,
} from "@/lib/classification-rules";
import {
  DEFAULT_ZAKAT_CERTIFICATION,
  DEFAULT_ZAKAT_PROFILE,
  DEFAULT_CONSOLIDATED_FILING,
  DEFAULT_MERGER_DETAILS,
  EMPTY_ARTICLE_60,
  EMPTY_ARTICLE_61,
  EMPTY_ARTICLE_64,
  EMPTY_BAD_DEBT,
  EMPTY_EXPENSE_ACCEPTANCE,
  EMPTY_FIXED_ASSET_DEDUCTION,
  EMPTY_INTANGIBLE_DEDUCTION,
  EMPTY_INVESTMENT_DEDUCTION,
  EMPTY_LIABILITY_ADDITION,
  EMPTY_PROVISION_ADDITION,
  EMPTY_EQUITY_EQUIVALENT,
  EMPTY_EQUITY_TREATMENT,
  EMPTY_RECEIVABLE_DEDUCTION,
  EMPTY_SPECIAL_ASSET_DEDUCTION,
  ESTIMATED_SALES_BASIS_LABELS,
  CONSOLIDATED_ELIMINATION_CATEGORIES,
  FINANCE_NON_ZAKAT_ASSET_FIELDS,
  FINANCE_SOURCE_FIELDS,
  EXPENSE_CATEGORIES,
  FIXED_ASSET_CATEGORIES,
  INVESTMENT_CATEGORIES,
  LIABILITY_CATEGORIES,
  PROVISION_CATEGORIES,
  EQUITY_EQUIVALENT_CATEGORIES,
  EQUITY_TREATMENT_CATEGORIES,
  RECEIVABLE_CATEGORIES,
  SPECIAL_ASSET_CATEGORIES,
  ZAKAT_CERTIFICATION_LABELS,
  ZAKAT_RETURN_FIELD_STATUS_LABELS,
  ZAKAT_RETURN_SECTION_LABELS,
  ZAKAT_PROFIT_ADJUSTMENTS,
  ZAKAT_RULES,
  article60Calculation,
  article61Calculation,
  article64Calculation,
  badDebtAssessment,
  expenseAcceptanceAssessment,
  fixedAssetDeductionAssessment,
  intangibleDeductionAssessment,
  investmentDeductionAssessment,
  liabilityAdditionAssessment,
  ownershipAssessment,
  provisionAdditionAssessment,
  equityEquivalentAssessment,
  equityTreatmentAssessment,
  receivableDeductionAssessment,
  specialAssetDeductionAssessment,
  zakatReturnMappingReport,
  zakatWorkpaper,
  type Article60Details,
  type Article61Details,
  type Article64Details,
  type BadDebtDetails,
  type ExpenseAcceptanceDetails,
  type EstimatedActivityDetails,
  type ConsolidatedGroupMember,
  type ConsolidatedElimination,
  type MergerParty,
  type FixedAssetDeductionDetails,
  type FinanceNonZakatAssetField,
  type FinanceSourceField,
  type IntangibleDeductionDetails,
  type InvestmentDeductionDetails,
  type LiabilityAdditionDetails,
  type ProvisionAdditionDetails,
  type EquityEquivalentDetails,
  type EquityTreatmentDetails,
  type ReceivableDeductionDetails,
  type SpecialAssetDeductionDetails,
  type ZakatCertification,
  type ZakatProfile,
  type ZakatWorkpaperRow,
} from "@/lib/zakat-workpaper";

type TabKey = "trial" | "income" | "balance" | "equity" | "cashflow" | "zakat" | "guide" | "notes";

type TrialBalanceBulkAction =
  | { kind: "suggest" }
  | { kind: "confirm" }
  | { kind: "saveRules" }
  | { kind: "applyRules" }
  | { kind: "classify"; statementClass: StatementClassification };

const TABS: { key: TabKey; label: string; sub: string }[] = [
  { key: "trial", label: "ميزان المراجعة", sub: "إدخال الحسابات" },
  { key: "income", label: "قائمة الدخل", sub: "مجمل وتشغيلي" },
  { key: "balance", label: "قائمة المركز المالي", sub: "تُحتسب تلقائيًا" },
  { key: "equity", label: "التغيرات في الملكية", sub: "أول المدة والحركة" },
  { key: "cashflow", label: "التدفقات النقدية", sub: "حالي ومقارن" },
  { key: "zakat", label: "ورقة الزكاة", sub: "حساب واعتماد" },
  { key: "guide", label: "دليل المواد الزكوية", sub: "شرح ومقارنة" },
  { key: "notes", label: "الإيضاحات المتممة", sub: "مسودة آلية" },
];

const PRIMARY_TABS = TABS.filter((item) => item.key !== "guide");

function newProjectCompany(): CompanyProfile {
  const fiscalYear = String(new Date().getFullYear());
  return {
    name: "",
    crNumber: "",
    vatNumber: "",
    fiscalYear,
    periodStart: `${fiscalYear}-01-01`,
    periodEnd: `${fiscalYear}-12-31`,
    logo: "",
  };
}

function newProjectAccounts(): Account[] {
  return DEFAULT_ACCOUNTS.map((account) => ({
    ...account,
    debit: "0.00",
    credit: "0.00",
    priorDebit: "0.00",
    priorCredit: "0.00",
    ...(account.type === "equity" ? { openingBalance: "0.00" } : {}),
    allocations: [],
  }));
}

function safeArticle60(details?: Article60Details) {
  if (!details) return null;
  try {
    return article60Calculation(details);
  } catch {
    return null;
  }
}

function safeBadDebt(details?: BadDebtDetails) {
  if (!details) return null;
  try {
    return badDebtAssessment(details);
  } catch {
    return null;
  }
}

function safeArticle61(details?: Article61Details) {
  if (!details) return null;
  try {
    return article61Calculation(details);
  } catch {
    return null;
  }
}

function safeExpenseAcceptance(details?: ExpenseAcceptanceDetails) {
  if (!details) return null;
  try {
    return expenseAcceptanceAssessment(details);
  } catch {
    return null;
  }
}

function safeArticle64(details?: Article64Details) {
  if (!details) return null;
  try {
    return article64Calculation(details);
  } catch {
    return null;
  }
}

function safeFixedAssetDeduction(details?: FixedAssetDeductionDetails) {
  if (!details) return null;
  try {
    return fixedAssetDeductionAssessment(details);
  } catch {
    return null;
  }
}

function safeIntangibleDeduction(details?: IntangibleDeductionDetails) {
  if (!details) return null;
  try {
    return intangibleDeductionAssessment(details);
  } catch {
    return null;
  }
}

function safeInvestmentDeduction(details?: InvestmentDeductionDetails) {
  if (!details) return null;
  try {
    return investmentDeductionAssessment(details);
  } catch {
    return null;
  }
}

function safeLiabilityAddition(details?: LiabilityAdditionDetails) {
  if (!details) return null;
  try {
    return liabilityAdditionAssessment(details);
  } catch {
    return null;
  }
}

function safeProvisionAddition(details?: ProvisionAdditionDetails) {
  if (!details) return null;
  try {
    return provisionAdditionAssessment(details);
  } catch {
    return null;
  }
}

function safeEquityEquivalent(details?: EquityEquivalentDetails) {
  if (!details) return null;
  try {
    return equityEquivalentAssessment(details);
  } catch {
    return null;
  }
}

function safeEquityTreatment(details?: EquityTreatmentDetails) {
  if (!details) return null;
  try {
    return equityTreatmentAssessment(details);
  } catch {
    return null;
  }
}

function safeReceivableDeduction(details?: ReceivableDeductionDetails) {
  if (!details) return null;
  try {
    return receivableDeductionAssessment(details);
  } catch {
    return null;
  }
}

function safeSpecialAssetDeduction(details?: SpecialAssetDeductionDetails) {
  if (!details) return null;
  try {
    return specialAssetDeductionAssessment(details);
  } catch {
    return null;
  }
}

export function QawaemDashboard() {
  const [accounts, setAccounts] = useState<Account[]>(DEFAULT_ACCOUNTS);
  useEffect(() => {
    if (accounts === DEFAULT_ACCOUNTS) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [accounts]);
  const [company, setCompany] = useState<CompanyProfile>(DEFAULT_COMPANY);
  const [notes, setNotes] = useState<FinancialNote[]>([]);
  const [zakatRows, setZakatRows] = useState<ZakatWorkpaperRow[]>([]);
  const [cashFlowAdjustments, setCashFlowAdjustments] = useState<CashFlowAdjustment[]>([]);
  const [noteDisclosures, setNoteDisclosures] = useState<NoteDisclosure[]>([]);
  const [reportApproval, setReportApproval] = useState<ReportApproval>(DEFAULT_REPORT_APPROVAL);
  const [finalReviewActions, setFinalReviewActions] = useState<FinalReviewAction[]>([]);
  const [classificationRules, setClassificationRules] = useState<ClassificationRule[]>([]);
  const [classificationRulesLoaded, setClassificationRulesLoaded] = useState(false);
  const [zakatProfile, setZakatProfile] = useState<ZakatProfile>(DEFAULT_ZAKAT_PROFILE);
  const [zakatCertification, setZakatCertification] = useState<ZakatCertification>(
    DEFAULT_ZAKAT_CERTIFICATION,
  );
  const [tab, setTab] = useState<TabKey>("trial");
  const [tbMode, setTbMode] = useState<TrialBalanceMode>("detailed");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [typeSettingsOpen, setTypeSettingsOpen] = useState(false);
  const [typeDefaults, setTypeDefaults] = useState<TypeClassificationDefaults>({});
  const [typeDefaultsLoaded, setTypeDefaultsLoaded] = useState(false);
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [projectComparison, setProjectComparison] =
    useState<DetailedProjectVersionComparison | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const projectRef = useRef<HTMLInputElement>(null);
  const comparisonRef = useRef<HTMLInputElement>(null);
  const rulesRef = useRef<HTMLInputElement>(null);

  const clientKey = useMemo(() => {
    try {
      return classificationClientKey(company);
    } catch {
      return "";
    }
  }, [company]);
  const clientRuleCount = classificationRules.filter((rule) => rule.clientKey === clientKey).length;

  useEffect(() => {
    setTypeDefaultsLoaded(false);
    setTypeDefaults({});
    try {
      if (clientKey) {
        const saved = window.localStorage.getItem(`${TYPE_DEFAULTS_STORAGE_KEY}:${clientKey}`);
        if (saved) setTypeDefaults(parseTypeDefaults(JSON.parse(saved)));
      }
    } catch {
      setMsg({ kind: "err", text: "تعذر قراءة قواعد التصنيف الافتراضي؛ أعد حفظها من الإعدادات." });
    } finally { setTypeDefaultsLoaded(true); }
  }, [clientKey]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CLASSIFICATION_RULES_STORAGE_KEY);
      if (saved) setClassificationRules(parseClassificationRuleLibrary(saved).rules);
    } catch {
      setMsg({
        kind: "err",
        text: "تعذّر قراءة مكتبة التصنيف المحلية؛ يمكنك استيراد نسخة سليمة من المكتبة",
      });
    } finally {
      setClassificationRulesLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!classificationRulesLoaded) return;
    try {
      window.localStorage.setItem(
        CLASSIFICATION_RULES_STORAGE_KEY,
        JSON.stringify(classificationRuleLibrary(classificationRules)),
      );
    } catch {
      setMsg({
        kind: "err",
        text: "تعذّر حفظ مكتبة التصنيف محلياً؛ نزّل نسخة القواعد قبل إغلاق الصفحة",
      });
    }
  }, [classificationRules, classificationRulesLoaded]);

  const tb = useMemo(() => trialBalanceTotals(accounts), [accounts]);
  const is = useMemo(() => incomeStatement(accounts), [accounts]);
  const bs = useMemo(() => balanceSheet(accounts), [accounts]);
  const equityChanges = useMemo(() => equityChangesStatement(accounts), [accounts]);
  const cashFlow = useMemo(
    () => cashFlowStatement(accounts, cashFlowAdjustments),
    [accounts, cashFlowAdjustments],
  );
  const effectiveNotes = useMemo(
    () => (notes.length ? notes : generateNotes(accounts, company, noteDisclosures)),
    [notes, accounts, company, noteDisclosures],
  );
  const zakatPaper = useMemo(() => {
    try {
      return zakatWorkpaper(company, accounts, zakatRows, zakatProfile, zakatCertification);
    } catch {
      return null;
    }
  }, [company, accounts, zakatRows, zakatProfile, zakatCertification]);
  const deliveryReadiness = useMemo(
    () =>
      deliveryReadinessReport(
        accounts,
        cashFlowAdjustments,
        noteDisclosures,
        zakatPaper?.readiness ?? { ready: false, missingApprovals: ["ورقة العمل غير متاحة"] },
        reportApproval,
      ),
    [accounts, cashFlowAdjustments, noteDisclosures, zakatPaper, reportApproval],
  );
  const companyDataReady = Boolean(
    company.name.trim() &&
    company.crNumber.trim() &&
    company.fiscalYear.trim() &&
    company.periodStart &&
    company.periodEnd,
  );
  const trialBalanceReady = Boolean(
    deliveryReadiness.checks.find((check) => check.id === "trialBalance")?.ready &&
    deliveryReadiness.checks.find((check) => check.id === "classification")?.ready,
  );
  const finalReviewRequirements = useMemo(
    () =>
      clientMissingRequirements(
        accounts,
        cashFlowAdjustments,
        noteDisclosures,
        zakatPaper
          ? {
              ready: zakatPaper.readiness.ready,
              missingApprovals: zakatPaper.readiness.missingApprovals,
              issues: zakatPaper.issues,
            }
          : {
              ready: false,
              issues: ["تعذر تجهيز ورقة العمل الزكوية؛ راجع بيانات المنشأة والفترة"],
            },
        reportApproval,
      ),
    [accounts, cashFlowAdjustments, noteDisclosures, zakatPaper, reportApproval],
  );
  useEffect(() => {
    setFinalReviewActions((current) => syncFinalReviewActions(finalReviewRequirements, current));
  }, [finalReviewRequirements]);
  const finalReview = useMemo(
    () => finalReviewRegister(finalReviewRequirements, finalReviewActions),
    [finalReviewRequirements, finalReviewActions],
  );
  const currentProjectSnapshot = useMemo(() => {
    try {
      return createProjectSnapshot(
        company,
        accounts,
        zakatRows,
        zakatProfile,
        zakatCertification,
        cashFlowAdjustments,
        noteDisclosures,
        reportApproval,
        finalReviewActions,
      );
    } catch {
      return null;
    }
  }, [
    company,
    accounts,
    zakatRows,
    zakatProfile,
    zakatCertification,
    cashFlowAdjustments,
    noteDisclosures,
    reportApproval,
    finalReviewActions,
  ]);

  const invalidateReportPackage = () =>
    setReportApproval((current) => invalidateReportApproval(current));

  const invalidateZakatCertification = () => {
    setZakatCertification((current) => ({
      ...DEFAULT_ZAKAT_CERTIFICATION,
      reviewerName: current.reviewerName,
    }));
    invalidateReportPackage();
  };

  const update = (id: string, patch: Partial<Account>) => {
    setNotes([]);
    invalidateZakatCertification();
    setAccounts((s) => s.map((a) => {
      if (a.id !== id) return a;
      const next = { ...a, ...patch };
      if (patch.type && (patch.type !== a.type || a.typeMissing)) return applyTypeDefaults([next], typeDefaults, "new")[0] ?? next;
      return next;
    }));
  };
  const saveTypeDefaults = (draft: TypeClassificationDefaults, applyExisting: boolean) => {
    try {
      if (!clientKey) throw new Error("أدخل اسم المنشأة أو سجلها التجاري أولاً.");
      const valid = parseTypeDefaults(draft);
      window.localStorage.setItem(`${TYPE_DEFAULTS_STORAGE_KEY}:${clientKey}`, JSON.stringify(valid));
      setTypeDefaults(valid);
      if (applyExisting) {
        const next = applyTypeDefaults(accounts, valid);
        const count = next.filter((account, index) => account !== accounts[index]).length;
        if (count) { setNotes([]); invalidateZakatCertification(); setAccounts(next); }
        setMsg({ kind: "ok", text: `حُفظت القواعد؛ عُبئت التصنيفات الناقصة في ${count} حسابًا دون تغيير الأرصدة أو التصنيفات المحددة.` });
      } else setMsg({ kind: "ok", text: "حُفظت القواعد للحسابات الجديدة والاستيراد القادم؛ لم تتغير الحسابات الحالية." });
      return true;
    } catch (error) {
      setMsg({ kind: "err", text: error instanceof Error ? error.message : "تعذر حفظ قواعد التصنيف على هذا الجهاز." });
      return false;
    }
  };
  const add = () => {
    setNotes([]);
    invalidateZakatCertification();
    setAccounts((s) => [
      ...s,
      ...applyTypeDefaults([{
        id: uid(),
        code: "",
        name: "",
        debit: "0.00",
        credit: "0.00",
        priorDebit: "0.00",
        priorCredit: "0.00",
        ...classificationDefaults("otherCurrentAssets", "manual"),
        mappingConfidence: "reviewRequired",
        zakatClass: "unclassified",
      }], typeDefaults, "new"),
    ]);
  };
  const remove = (id: string) => {
    setNotes([]);
    invalidateZakatCertification();
    setAccounts((s) => s.filter((a) => a.id !== id));
  };
  const bulkUpdate = (ids: string[], action: TrialBalanceBulkAction) => {
    if (!ids.length) return;
    const selected = new Set(ids);
    if (action.kind === "saveRules") {
      if (!clientKey) {
        setMsg({ kind: "err", text: "أدخل رقم السجل التجاري أو اسم المنشأة أولاً" });
        return;
      }
      const nextRules: ClassificationRule[] = [];
      let skipped = 0;
      accounts.forEach((account) => {
        if (!selected.has(account.id)) return;
        try {
          nextRules.push(createClassificationRule(account, clientKey));
        } catch {
          skipped += 1;
        }
      });
      if (!nextRules.length) {
        setMsg({
          kind: "err",
          text: "لم تحفظ قواعد: أكد التصنيف المالي والزكوي أولاً، ولا تحدد حسابات ذات توزيعات",
        });
        return;
      }
      setClassificationRules((current) => upsertClassificationRules(current, nextRules));
      setMsg({
        kind: "ok",
        text: `حُفظت ${nextRules.length} قاعدة لهذا العميل${skipped ? `، وتجاوز النظام ${skipped} حسابًا غير مؤهل` : ""}`,
      });
      return;
    }
    if (action.kind === "applyRules") {
      if (!clientKey) {
        setMsg({ kind: "err", text: "أدخل رقم السجل التجاري أو اسم المنشأة أولاً" });
        return;
      }
      const result = applyClassificationRules(
        accounts.filter((account) => selected.has(account.id)),
        classificationRules,
        clientKey,
        true,
      );
      const replacements = new Map(result.accounts.map((account) => [account.id, account]));
      if (!result.appliedAccountIds.length) {
        setMsg({ kind: "err", text: "لا توجد قاعدة مطابقة للحسابات المحددة لدى هذا العميل" });
        return;
      }
      setNotes([]);
      invalidateZakatCertification();
      setAccounts((current) => current.map((account) => replacements.get(account.id) ?? account));
      setMsg({
        kind: "ok",
        text: `طُبقت ${result.appliedAccountIds.length} قاعدة كمقترحات؛ يلزم تأكيدها بعد المراجعة`,
      });
      return;
    }
    setNotes([]);
    invalidateZakatCertification();
    setAccounts((current) =>
      current.map((account) => {
        if (!selected.has(account.id)) return account;
        if (action.kind === "suggest") return suggestAccountClassification(account);
        if (action.kind === "confirm") return confirmAccountClassification(account);
        return applyAccountStatementClassification(account, action.statementClass);
      }),
    );
    setMsg({
      kind: "ok",
      text:
        action.kind === "suggest"
          ? `أعيد اقتراح تصنيف ${ids.length} حسابًا؛ راجع النتائج قبل التأكيد`
          : action.kind === "confirm"
            ? `تم تأكيد الربط الحالي لـ${ids.length} حسابًا`
            : `تم تطبيق التصنيف الجماعي على ${ids.length} حسابًا`,
    });
  };

  const onImport = async (file: File) => {
    try {
      const imported = await parseTrialBalanceFile(file);
      const ruleResult = clientKey
        ? applyClassificationRules(imported, classificationRules, clientKey)
        : { accounts: imported, appliedAccountIds: [] };
      const classified = applyTypeDefaults(ruleResult.accounts, typeDefaults);
      validateProject(company, classified);
      setAccounts(classified);
      setZakatRows([]);
      setCashFlowAdjustments([]);
      setNoteDisclosures([]);
      setZakatCertification(DEFAULT_ZAKAT_CERTIFICATION);
      setReportApproval(DEFAULT_REPORT_APPROVAL);
      setFinalReviewActions([]);
      setNotes([]);
      setProjectComparison(null);
      setTab("trial");
      setMsg({
        kind: "ok",
        text: `تم استيراد ${imported.length} حسابًا${
          ruleResult.appliedAccountIds.length
            ? ` وتطبيق ${ruleResult.appliedAccountIds.length} قاعدة محفوظة كمقترحات للمراجعة`
            : " بنجاح"
        }`,
      });
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message || "تعذّر قراءة الملف" });
    }
  };

  const saveClassificationRuleLibrary = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(classificationRuleLibrary(classificationRules), null, 2)], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `قوائم-مكتبة-التصنيف-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg({
      kind: "ok",
      text: `تم تنزيل نسخة من مكتبة التصنيف (${classificationRules.length} قاعدة)`,
    });
  };

  const openClassificationRuleLibrary = async (file: File) => {
    try {
      if (file.size > 2_000_000) throw new Error("ملف القواعد يتجاوز 2 ميجابايت");
      const imported = parseClassificationRuleLibrary(await file.text());
      setClassificationRules((current) => upsertClassificationRules(current, imported.rules));
      setMsg({ kind: "ok", text: `تم استيراد ودمج ${imported.rules.length} قاعدة تصنيف` });
    } catch (error) {
      setMsg({ kind: "err", text: `تعذّر استيراد القواعد: ${(error as Error).message}` });
    }
  };

  const saveProject = () => {
    try {
      const reviewActions = syncFinalReviewActions(finalReviewRequirements, finalReviewActions);
      if (reviewActions !== finalReviewActions) setFinalReviewActions(reviewActions);
      const snapshot = createProjectSnapshot(
        company,
        accounts,
        zakatRows,
        zakatProfile,
        zakatCertification,
        cashFlowAdjustments,
        noteDisclosures,
        reportApproval,
        reviewActions,
      );
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `قوائم-مشروع-${company.periodEnd}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg({
        kind: "ok",
        text: `تم تنزيل نسخة المشروع والتحقق منها بالبصمة ${snapshot.auditFingerprint.auditId}`,
      });
      return true;
    } catch (error) {
      setMsg({ kind: "err", text: (error as Error).message });
      return false;
    }
  };

  const startNewProject = () => {
    setCompany(newProjectCompany());
    setAccounts(newProjectAccounts());
    setNotes([]);
    setZakatRows([]);
    setCashFlowAdjustments([]);
    setNoteDisclosures([]);
    setReportApproval(DEFAULT_REPORT_APPROVAL);
    setFinalReviewActions([]);
    setZakatProfile(DEFAULT_ZAKAT_PROFILE);
    setZakatCertification(DEFAULT_ZAKAT_CERTIFICATION);
    setProjectComparison(null);
    setNewProjectOpen(false);
    setReadinessOpen(false);
    setSettingsOpen(true);
    setTab("trial");
    setMsg({
      kind: "ok",
      text: "تم بدء ملف عميل جديد بميزان صفري؛ أدخل بيانات المنشأة ثم استورد ميزان المراجعة",
    });
  };

  const openProject = async (file: File) => {
    try {
      if (file.size > 5_000_000) throw new Error("ملف المشروع يتجاوز 5 ميجابايت");
      const snapshot = parseProjectSnapshot(await file.text());
      setCompany(snapshot.company);
      setAccounts(snapshot.accounts);
      setZakatRows(snapshot.zakatRows);
      setZakatProfile(snapshot.zakatProfile);
      setZakatCertification(snapshot.zakatCertification);
      setCashFlowAdjustments(snapshot.cashFlowAdjustments);
      setNoteDisclosures(snapshot.noteDisclosures);
      setReportApproval(snapshot.reportApproval);
      setFinalReviewActions(snapshot.finalReviewActions);
      setNotes([]);
      setProjectComparison(null);
      setTab("trial");
      setMsg({
        kind: "ok",
        text: `فُتح ملف المشروع بعد مطابقة بصمته ${snapshot.auditFingerprint.auditId}`,
      });
    } catch (error) {
      setMsg({ kind: "err", text: `تعذّر فتح المشروع: ${(error as Error).message}` });
    }
  };

  const compareProjectVersion = async (file: File) => {
    try {
      if (file.size > 5_000_000) throw new Error("ملف المشروع يتجاوز 5 ميجابايت");
      const reference = parseProjectSnapshot(await file.text());
      const reviewActions = syncFinalReviewActions(finalReviewRequirements, finalReviewActions);
      if (reviewActions !== finalReviewActions) setFinalReviewActions(reviewActions);
      const current = createProjectSnapshot(
        company,
        accounts,
        zakatRows,
        zakatProfile,
        zakatCertification,
        cashFlowAdjustments,
        noteDisclosures,
        reportApproval,
        reviewActions,
      );
      const comparison = compareProjectSnapshotsDetailed(reference, current);
      setProjectComparison(comparison);
      setMsg({
        kind: "ok",
        text: comparison.identical
          ? "النسخة المختارة مطابقة تماماً للنسخة الحالية"
          : `اكتملت المقارنة: ${comparison.detailCount} فرقاً تفصيلياً في ${comparison.changedCount} من 5 مسارات رقابية`,
      });
    } catch (error) {
      setProjectComparison(null);
      setMsg({ kind: "err", text: `تعذّرت مقارنة النسخة: ${(error as Error).message}` });
    }
  };

  const canExport = () => {
    try {
      createProjectSnapshot(
        company,
        accounts,
        zakatRows,
        zakatProfile,
        zakatCertification,
        cashFlowAdjustments,
        noteDisclosures,
        reportApproval,
        syncFinalReviewActions(finalReviewRequirements, finalReviewActions),
      );
    } catch (error) {
      setMsg({ kind: "err", text: (error as Error).message });
      return false;
    }
    if (!tb.balanced || !tb.priorBalanced || !bs.balanced || !bs.priorBalanced) {
      setMsg({
        kind: "err",
        text: "أصلح فروق ميزان المراجعة والمركز المالي للفترتين الحالية والمقارنة قبل التصدير",
      });
      return false;
    }
    if (reportApproval.status === "final" && !deliveryReadiness.readyForFinal) {
      const pending = deliveryReadiness.checks
        .filter((check) => !check.ready)
        .map((check) => check.label)
        .join("، ");
      setMsg({
        kind: "err",
        text: `لا يمكن إصدار نسخة نهائية قبل استكمال جاهزية التسليم: ${pending}`,
      });
      return false;
    }
    return true;
  };

  const doPdf = async () => {
    if (!canExport()) return;
    if (!printRef.current) return;
    setBusy("pdf");
    try {
      exportPdf(printRef.current, company);
      setMsg({
        kind: "ok",
        text: "تم تجهيز القوائم للطباعة — اختر «حفظ بصيغة PDF» من نافذة الطباعة",
      });
    } catch {
      setMsg({ kind: "err", text: "تعذّر إنشاء ملف PDF" });
    } finally {
      setBusy(null);
    }
  };

  const doWord = () => {
    if (!canExport()) return;
    if (!printRef.current) return;
    exportWord(printRef.current, company);
    setMsg({ kind: "ok", text: "تم تصدير ملف Word" });
  };

  const doExcel = () => {
    if (!canExport()) return;
    let snapshot: ReturnType<typeof createProjectSnapshot>;
    try {
      const reviewActions = syncFinalReviewActions(finalReviewRequirements, finalReviewActions);
      if (reviewActions !== finalReviewActions) setFinalReviewActions(reviewActions);
      snapshot = createProjectSnapshot(
        company,
        accounts,
        zakatRows,
        zakatProfile,
        zakatCertification,
        cashFlowAdjustments,
        noteDisclosures,
        reportApproval,
        reviewActions,
      );
    } catch {
      setMsg({ kind: "err", text: "تعذّر إنشاء بصمة تدقيق للحزمة؛ راجع بيانات المشروع" });
      return;
    }
    exportWorkbook(
      accounts,
      company,
      snapshot.auditFingerprint,
      effectiveNotes,
      zakatRows,
      zakatProfile,
      zakatCertification,
      cashFlowAdjustments,
      noteDisclosures,
      reportApproval,
      tbMode,
    );
    setMsg({ kind: "ok", text: "تم تصدير ملف Excel" });
  };

  const doMissingRequirements = () => {
    const count = exportClientMissingRequirementsWorkbook(
      accounts,
      company,
      cashFlowAdjustments,
      noteDisclosures,
      zakatPaper
        ? {
            ready: zakatPaper.readiness.ready,
            missingApprovals: zakatPaper.readiness.missingApprovals,
            issues: zakatPaper.issues,
          }
        : {
            ready: false,
            issues: ["تعذر تجهيز ورقة العمل الزكوية؛ راجع بيانات المنشأة والفترة"],
          },
      reportApproval,
    );
    setMsg({
      kind: "ok",
      text: count
        ? `تم تنزيل قائمة النواقص وبها ${count} متطلباً مفتوحاً`
        : "تم تنزيل قائمة النواقص؛ لا توجد متطلبات مفتوحة",
    });
  };

  const doFinalReviewRegister = () => {
    exportFinalReviewWorkbook(
      company,
      finalReviewRequirements,
      syncFinalReviewActions(finalReviewRequirements, finalReviewActions),
    );
    setMsg({
      kind: "ok",
      text: `تم تنزيل سجل المراجعة النهائية: ${finalReview.currentRequirements} متطلب مفتوح و${finalReview.closed} بند مغلق`,
    });
  };

  const changeFinalReviewAction = (
    requirementId: string,
    patch: Partial<Pick<FinalReviewAction, "status" | "response" | "evidence" | "owner">>,
  ) => {
    try {
      setFinalReviewActions(updateFinalReviewAction(finalReviewActions, requirementId, patch));
    } catch (error) {
      setMsg({ kind: "err", text: (error as Error).message });
    }
  };

  const resolveFinalReviewRequirement = (requirement: ClientMissingRequirement) => {
    if (requirement.area === "الاعتماد") {
      setSettingsOpen(true);
    } else if (requirement.area === "الزكاة") {
      setTab("zakat");
    } else if (requirement.area === "الإيضاحات") {
      setTab("notes");
    } else if (requirement.area === "التدفقات النقدية") {
      setTab("cashflow");
    } else if (requirement.area === "تصنيف الحسابات") {
      setTab("trial");
    } else if (requirement.id.startsWith("equity-")) {
      setTab("equity");
    } else if (requirement.id.startsWith("financial-position")) {
      setTab("balance");
    } else {
      setTab("trial");
    }
    setReadinessOpen(false);
  };

  const doNotes = () => {
    setBusy("notes");
    setTimeout(() => {
      setNotes(generateNotes(accounts, company, noteDisclosures));
      setBusy(null);
      setMsg({ kind: "ok", text: "تم توليد الإيضاحات المتممة" });
    }, 450);
  };

  return (
    <div dir="rtl" className="min-h-screen w-full bg-slate-50 text-slate-900">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-32 h-[520px] w-[520px] rounded-full bg-blue-300/40 blur-3xl" />
        <div className="absolute -right-24 top-40 h-[460px] w-[460px] rounded-full bg-cyan-300/40 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[380px] w-[380px] rounded-full bg-indigo-300/30 blur-3xl" />
      </div>

      {/* نسخة الطباعة (خارج الشاشة) لتصدير PDF وWord */}
      <div
        aria-hidden
        data-testid="print-export-root"
        className="pointer-events-none fixed top-0 opacity-0"
        style={{ right: -10000 }}
      >
        <StatementsPrint
          ref={printRef}
          accounts={accounts}
          company={company}
          notes={effectiveNotes}
          zakatRows={zakatRows}
          zakatProfile={zakatProfile}
          zakatCertification={zakatCertification}
          zakatDue={zakatPaper?.zakatDue ?? null}
          cashFlowAdjustments={cashFlowAdjustments}
          reportApproval={reportApproval}
          deliveryReadiness={deliveryReadiness}
          auditFingerprint={currentProjectSnapshot?.auditFingerprint ?? null}
          zakatSummary={
            zakatPaper
              ? {
                  days: zakatPaper.days,
                  rate: zakatPaper.rate,
                  equity: zakatPaper.equity,
                  bookResult: zakatPaper.bookResult,
                  profitAdjustment: zakatPaper.profitAdjustment,
                  adjustedResult: zakatPaper.adjustedResult,
                  additions: zakatPaper.additions,
                  deductions: zakatPaper.deductions,
                  rawSubtotal: zakatPaper.rawSubtotal,
                  calculatedBase: zakatPaper.baseLimits.calculatedBase,
                  preliminaryBase: zakatPaper.baseLimits.preliminaryBase,
                  zakatDue: zakatPaper.zakatDue,
                  ownershipAllocation: zakatPaper.ownershipAllocation,
                  auditTrail: zakatPaper.auditTrail,
                  auditSummary: zakatPaper.auditSummary,
                  financeActivity: zakatPaper.financeActivity,
                  estimatedActivity: zakatPaper.estimatedActivity,
                  consolidatedFiling: zakatPaper.consolidatedFiling,
                  merger: zakatPaper.merger,
                  readiness: zakatPaper.readiness,
                }
              : null
          }
        />
      </div>

      <div className="relative mx-auto max-w-[1440px] px-3 py-5 sm:px-6 sm:py-6">
        <header className="relative z-30 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/70 bg-white/60 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            {company.logo ? (
              <img
                src={company.logo}
                alt="شعار المنشأة"
                className="size-11 shrink-0 rounded-xl object-contain ring-1 ring-slate-200"
              />
            ) : (
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/30">
                <span className="text-lg font-extrabold">ق</span>
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                {company.name || "قوائم"} — القوائم المالية والإقرار الزكوي
              </h1>
              <p className="truncate text-xs font-medium text-slate-500">
                س.ت <bdi dir="ltr">{company.crNumber || "—"}</bdi> · الرقم الضريبي <bdi dir="ltr">{company.vatNumber || "—"}</bdi> · السنة
                المالية <bdi dir="ltr">{company.fiscalYear || "—"}</bdi>
              </p>
              {currentProjectSnapshot && (
                <p
                  data-testid="current-audit-id"
                  className="mt-1 truncate font-mono text-[10px] font-semibold text-blue-700"
                  title={currentProjectSnapshot.auditFingerprint.packageHash}
                >
                  بصمة التدقيق: {currentProjectSnapshot.auditFingerprint.auditId}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onImport(f);
                e.target.value = "";
              }}
            />
            <input
              ref={projectRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void openProject(file);
                e.target.value = "";
              }}
            />
            <input
              ref={comparisonRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              data-testid="project-comparison-input"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void compareProjectVersion(file);
                event.target.value = "";
              }}
            />
            <input
              ref={rulesRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void openClassificationRuleLibrary(file);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              data-testid="delivery-readiness-toggle"
              aria-expanded={readinessOpen}
              onClick={() => setReadinessOpen((value) => !value)}
              className={`flex min-h-11 min-w-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                deliveryReadiness.readyForFinal
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              جاهزية التسليم
              <span className="rounded-md bg-white/80 px-1.5 py-0.5 font-mono tabular-nums">
                {deliveryReadiness.completed}/{deliveryReadiness.checks.length}
              </span>
            </button>
            <div
              role="radiogroup"
              aria-label="شكل ميزان المراجعة"
              className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-bold"
            >
              {(
                [
                  ["simple", "ميزان مبسط"],
                  ["detailed", "ميزان تفصيلي"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={tbMode === value}
                  onClick={() => setTbMode(value)}
                  className={`rounded-md px-2.5 py-1.5 transition ${
                    tbMode === value ? "bg-brand text-primary-foreground" : "text-slate-600"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <ToolBtn onClick={() => setSettingsOpen((v) => !v)}>بيانات المنشأة</ToolBtn>
            <ToolBtn onClick={() => fileRef.current?.click()} primary>
              استيراد الميزان
            </ToolBtn>
            <ActionMenu label="تصدير النتائج" testId="export-actions" primary>
              <MenuAction onClick={doExcel}>تصدير Excel</MenuAction>
              <MenuAction onClick={doPdf} disabled={busy === "pdf"}>
                {busy === "pdf" ? "جارٍ إنشاء PDF…" : "تصدير PDF"}
              </MenuAction>
              <MenuAction onClick={doWord}>تصدير Word</MenuAction>
            </ActionMenu>
            <ActionMenu label="أدوات إضافية" testId="additional-actions">
              <MenuAction onClick={() => setNewProjectOpen(true)}>بدء ملف عميل جديد</MenuAction>
              <MenuAction onClick={() => downloadImportTemplate("simple")}>
                تنزيل القالب المبسط
              </MenuAction>
              <MenuAction onClick={() => downloadImportTemplate("detailed")}>
                تنزيل القالب التفصيلي
              </MenuAction>
              <MenuAction onClick={saveProject}>حفظ مشروع</MenuAction>
              <MenuAction onClick={() => projectRef.current?.click()}>فتح مشروع</MenuAction>
              <MenuAction onClick={() => comparisonRef.current?.click()}>مقارنة نسخة</MenuAction>
              <MenuAction onClick={() => setTab("guide")}>دليل المواد الزكوية</MenuAction>
            </ActionMenu>
          </div>
        </header>

        <div className="mb-4 flex justify-end">
          <Button variant="outline" disabled={!typeDefaultsLoaded} onClick={() => setTypeSettingsOpen(true)}><SlidersHorizontal />إعدادات التصنيف الافتراضي</Button>
        </div>
        {typeSettingsOpen && <TypeClassificationSettings key={clientKey} defaults={typeDefaults} companyName={company.name} onClose={() => setTypeSettingsOpen(false)} onSave={saveTypeDefaults} />}

        {newProjectOpen && (
          <NewProjectDialog
            onCancel={() => setNewProjectOpen(false)}
            onSaveAndCreate={() => {
              if (saveProject()) startNewProject();
              else setNewProjectOpen(false);
            }}
            onCreate={startNewProject}
          />
        )}

        <SimpleWorkflow
          companyReady={companyDataReady}
          trialReady={trialBalanceReady}
          deliveryReady={deliveryReadiness.readyForFinal}
          onCompany={() => {
            setSettingsOpen(true);
            setReadinessOpen(false);
          }}
          onTrial={() => {
            setTab("trial");
            setReadinessOpen(false);
          }}
          onDelivery={() => setReadinessOpen(true)}
        />

        {msg && (
          <div
            className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-semibold ${
              msg.kind === "ok"
                ? "border-emerald-300/60 bg-emerald-50 text-emerald-800"
                : "border-red-300/60 bg-red-50 text-red-800"
            }`}
          >
            <span className="min-w-0">{msg.text}</span>
            <button
              type="button"
              onClick={() => setMsg(null)}
              className="shrink-0 opacity-60 hover:opacity-100"
              aria-label="إغلاق"
            >
              ✕
            </button>
          </div>
        )}

        {projectComparison && (
          <ProjectComparisonCard
            comparison={projectComparison}
            stale={
              currentProjectSnapshot?.auditFingerprint.auditId !== projectComparison.currentAuditId
            }
            onClose={() => setProjectComparison(null)}
          />
        )}

        {settingsOpen && (
          <div className="mb-4">
            <CompanySettings
              company={company}
              onChange={(updated) => {
                setNotes([]);
                invalidateZakatCertification();
                setCompany(updated);
              }}
            />
            <div className="mt-4">
              <ReportApprovalSettings approval={reportApproval} onChange={setReportApproval} />
            </div>
          </div>
        )}

        {readinessOpen && (
          <div className="mb-4">
            <DeliveryReadinessPanel
              readiness={deliveryReadiness}
              reportStatus={reportApproval.status}
              onExport={doMissingRequirements}
              onResolve={(check) => {
                if (check.id === "approval") {
                  setSettingsOpen(true);
                } else {
                  const target: Partial<Record<DeliveryReadinessCheck["id"], TabKey>> = {
                    trialBalance: "trial",
                    financialPosition: "balance",
                    classification: "trial",
                    cashFlow: "cashflow",
                    disclosures: "notes",
                    zakat: "zakat",
                  };
                  const nextTab = target[check.id];
                  if (nextTab) setTab(nextTab);
                }
                setReadinessOpen(false);
              }}
            />
            <div className="mt-4">
              <FinalReviewRegisterPanel
                register={finalReview}
                requirements={finalReviewRequirements}
                onChange={changeFinalReviewAction}
                onResolve={resolveFinalReviewRequirement}
                onExport={doFinalReviewRegister}
              />
            </div>
          </div>
        )}

        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi label="إجمالي المدين" value={fmt(tb.totalDebit)} />
          <Kpi label="إجمالي الدائن" value={fmt(tb.totalCredit)} />
          <Kpi
            label="مجمل الربح"
            value={fmt(is.grossProfit)}
            tone={is.grossProfit >= 0 ? "good" : "bad"}
          />
          <Kpi
            label="الربح التشغيلي"
            value={fmt(is.operatingProfit)}
            tone={is.operatingProfit >= 0 ? "good" : "bad"}
          />
          <Kpi
            label="الزكاة المستحقة"
            value={
              zakatPaper?.zakatDue === null || zakatPaper?.zakatDue === undefined
                ? "غير معتمدة"
                : fmt(zakatPaper.zakatDue)
            }
            tone="brand"
          />
        </div>

        <StatusBanner
          balanced={tb.balanced}
          variance={tb.variance}
          priorBalanced={tb.priorBalanced}
          priorVariance={tb.priorVariance}
          bsBalanced={bs.balanced}
          bsVariance={bs.variance}
          bsPriorBalanced={bs.priorBalanced}
          bsPriorVariance={bs.priorVariance}
        />

        <nav className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-white/70 bg-white/60 p-2 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:grid-cols-3 lg:grid-cols-7">
          {PRIMARY_TABS.map((t) => (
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
          <>
          <TrialBalanceAnalyzer accounts={accounts} company={company} onApply={(proposals, fingerprint) => {
            const next = applyTrialClassificationProposals(accounts, proposals, fingerprint, company.fiscalYear);
            setNotes([]);
            invalidateZakatCertification();
            setAccounts(next);
          }} />
          <TrialBalanceTab
            accounts={accounts}
            totals={tb}
            onUpdate={update}
            onBulkUpdate={bulkUpdate}
            clientRuleCount={clientRuleCount}
            onExportRules={saveClassificationRuleLibrary}
            onImportRules={() => rulesRef.current?.click()}
            onAdd={add}
            onRemove={remove}
            simple={tbMode === "simple"}
          />
          </>
        )}
        {tab === "income" && <IncomeTab is={is} />}
        {tab === "balance" && <BalanceTab bs={bs} linkage={zakatFinancialLinkage(accounts)} />}
        {tab === "equity" && <EquityChangesTab statement={equityChanges} />}
        {tab === "cashflow" && (
          <CashFlowTab
            statement={cashFlow}
            adjustments={cashFlowAdjustments}
            onChange={(next) => {
              setCashFlowAdjustments(next);
              invalidateReportPackage();
            }}
          />
        )}
        {tab === "zakat" && (
          <ZakatTab
            company={company}
            accounts={accounts}
            rows={zakatRows}
            onChange={(nextRows) => {
              setZakatRows(nextRows);
              invalidateZakatCertification();
            }}
            profile={zakatProfile}
            certification={zakatCertification}
            onCertificationChange={(next) => {
              setZakatCertification(next);
              invalidateReportPackage();
            }}
            onProfileChange={(nextProfile) => {
              setZakatProfile(nextProfile);
              setZakatRows((current) => current.map((row) => ({ ...row, reviewed: false })));
              invalidateZakatCertification();
            }}
          />
        )}
        {tab === "guide" && <ZakatArticlesGuide />}
        {tab === "notes" && (
          <NotesTab
            accounts={accounts}
            notes={notes}
            disclosures={noteDisclosures}
            busy={busy === "notes"}
            onDisclosuresChange={(next) => {
              setNoteDisclosures(next);
              setNotes([]);
              invalidateReportPackage();
            }}
            onGenerate={doNotes}
          />
        )}

        <p className="mt-6 text-center text-[11px] font-medium text-slate-400">
          قوائم · النتيجة الزكوية اعتماد داخلي لورقة العمل ولا تغني عن الإقرار المقدم للهيئة
        </p>
      </div>
    </div>
  );
}

/* ---------- عناصر مشتركة ---------- */

function ProjectComparisonCard({
  comparison,
  stale,
  onClose,
}: {
  comparison: DetailedProjectVersionComparison;
  stale: boolean;
  onClose: () => void;
}) {
  type Filter = "all" | "accounts" | "classifications" | "zakat" | "context";
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const metrics = [
    { label: "إجمالي المدين", key: "totalDebit" as const },
    { label: "صافي الربح (الخسارة)", key: "netIncome" as const },
    { label: "إجمالي الأصول", key: "totalAssets" as const },
    { label: "الوعاء الزكوي", key: "zakatBase" as const },
    { label: "الزكاة المستحقة", key: "zakatDue" as const },
  ];
  const metricValue = (value: number | null) => (value === null ? "غير معتمدة" : fmt(value));
  const statusLabel: Record<ProjectDifferenceStatus, string> = {
    added: "مضاف",
    removed: "محذوف",
    changed: "متغير",
  };
  const detailRows = useMemo(
    () => [
      ...comparison.accountDifferences.map((row) => ({
        key: row.key,
        category: "accounts" as const,
        categoryLabel: "الأرصدة والحسابات",
        status: row.status,
        account: row.currentCode || row.referenceCode || "—",
        item: row.currentName || row.referenceName,
        field: row.changedFields.join("، "),
        reference: `${row.referenceDebit.toFixed(2)} مدين · ${row.referenceCredit.toFixed(2)} دائن`,
        current: `${row.currentDebit.toFixed(2)} مدين · ${row.currentCredit.toFixed(2)} دائن`,
        delta: `${row.debitDelta.toFixed(2)} مدين · ${row.creditDelta.toFixed(2)} دائن`,
      })),
      ...comparison.classificationDifferences.map((row) => ({
        key: row.key,
        category: "classifications" as const,
        categoryLabel: "التصنيفات والتوزيعات",
        status: row.status,
        account: row.accountCode || "—",
        item: `${row.accountName}${row.allocationLabel ? ` · ${row.allocationLabel}` : ""}`,
        field: row.field,
        reference: row.referenceValue,
        current: row.currentValue,
        delta: "—",
      })),
      ...comparison.zakatDifferences.map((row) => ({
        key: row.key,
        category: "zakat" as const,
        categoryLabel: "مدخلات الزكاة",
        status: row.status,
        account: row.account,
        item: row.rule,
        field: row.changedFields.join("، "),
        reference: `${row.referenceAmount.toFixed(2)}${row.referenceEvidence ? ` · ${row.referenceEvidence}` : ""}`,
        current: `${row.currentAmount.toFixed(2)}${row.currentEvidence ? ` · ${row.currentEvidence}` : ""}`,
        delta: row.amountDelta.toFixed(2),
      })),
      ...comparison.contextDifferences.map((row) => ({
        key: row.key,
        category: "context" as const,
        categoryLabel: row.sectionLabel,
        status: "changed" as const,
        account: "—",
        item: row.item,
        field: row.field,
        reference: row.referenceValue,
        current: row.currentValue,
        delta: "—",
      })),
    ],
    [comparison],
  );
  const normalizedSearch = search.trim().toLocaleLowerCase("ar");
  const visibleRows = detailRows.filter(
    (row) =>
      (filter === "all" || row.category === filter) &&
      (!normalizedSearch ||
        [row.categoryLabel, row.account, row.item, row.field, row.reference, row.current]
          .join(" ")
          .toLocaleLowerCase("ar")
          .includes(normalizedSearch)),
  );
  const filters: Array<{ key: Filter; label: string; count: number }> = [
    { key: "all", label: "كل الفروقات", count: detailRows.length },
    { key: "accounts", label: "الأرصدة", count: comparison.accountDifferences.length },
    {
      key: "classifications",
      label: "التصنيفات",
      count: comparison.classificationDifferences.length,
    },
    { key: "zakat", label: "الزكاة", count: comparison.zakatDifferences.length },
    { key: "context", label: "البيانات والإيضاحات", count: comparison.contextDifferences.length },
  ];

  return (
    <section
      data-testid="project-comparison"
      className="mb-4 rounded-2xl border border-blue-200 bg-white/80 p-4 shadow-lg shadow-blue-900/5 backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">مقارنة نسختي المشروع</h2>
          <p className="mt-1 text-xs text-slate-500">
            المرجع <span className="font-mono">{comparison.referenceAuditId}</span> · الحالي{" "}
            <span className="font-mono">{comparison.currentAuditId}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="project-comparison-export"
            disabled={stale}
            onClick={() => exportProjectComparisonWorkbook(comparison)}
            className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
            title={stale ? "أعد المقارنة بعد آخر تعديل قبل التصدير" : undefined}
          >
            تصدير تقرير الفروقات Excel
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-500"
          >
            إغلاق
          </button>
        </div>
      </div>
      {stale && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          تغيرت البيانات الحالية بعد إجراء المقارنة؛ أعد اختيار الملف لتحديث النتيجة.
        </p>
      )}
      {comparison.warnings.map((warning) => (
        <p
          key={warning}
          className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800"
        >
          {warning}
        </p>
      ))}
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {comparison.changes.map((change) => (
          <div
            key={change.id}
            data-comparison-change={change.id}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
              change.changed
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <span className="block">{change.label}</span>
            <span className="mt-1 block text-[11px]">{change.changed ? "تغير" : "مطابق"}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[620px] text-right text-xs">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-3 py-2 font-bold">المؤشر</th>
              <th className="px-3 py-2 font-bold">النسخة المرجعية</th>
              <th className="px-3 py-2 font-bold">النسخة الحالية</th>
              <th className="px-3 py-2 font-bold">الفرق</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {metrics.map(({ label, key }) => {
              const reference = comparison.referenceMetrics[key];
              const current = comparison.currentMetrics[key];
              return (
                <tr key={key}>
                  <td className="px-3 py-2 font-semibold text-slate-700">{label}</td>
                  <td className="px-3 py-2 font-mono text-slate-600">{metricValue(reference)}</td>
                  <td className="px-3 py-2 font-mono text-slate-900">{metricValue(current)}</td>
                  <td className="px-3 py-2 font-mono text-slate-700">
                    {reference === null || current === null ? "—" : fmt(current - reference)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ابحث برقم الحساب أو الاسم أو البعد المتغير…"
            className="min-w-[260px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-blue-400"
          />
          {filters.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${
                filter === item.key
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {item.label} · {item.count}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          المطابقة تبدأ برقم الحساب الفريد، ثم المعرف الداخلي، ثم الاسم ونوع الحساب؛ لتدعم النسخ
          الناتجة عن استيرادات مستقلة.
        </p>
      </div>
      <div
        data-testid="project-comparison-details"
        className="mt-3 max-h-[460px] overflow-auto rounded-xl border border-slate-200"
      >
        <table className="w-full min-w-[1120px] text-right text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600">
            <tr>
              <th className="px-3 py-2 font-bold">القسم</th>
              <th className="px-3 py-2 font-bold">الحالة</th>
              <th className="px-3 py-2 font-bold">الحساب</th>
              <th className="px-3 py-2 font-bold">البند</th>
              <th className="px-3 py-2 font-bold">التغيير</th>
              <th className="px-3 py-2 font-bold">النسخة المرجعية</th>
              <th className="px-3 py-2 font-bold">النسخة الحالية</th>
              <th className="px-3 py-2 font-bold">الفرق</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {visibleRows.map((row) => (
              <tr key={row.key} data-comparison-detail={row.category}>
                <td className="px-3 py-2 font-semibold text-slate-700">{row.categoryLabel}</td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                      row.status === "added"
                        ? "bg-emerald-100 text-emerald-800"
                        : row.status === "removed"
                          ? "bg-red-100 text-red-800"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {statusLabel[row.status]}
                  </span>
                </td>
                <td className="max-w-[220px] px-3 py-2 font-mono text-slate-600">{row.account}</td>
                <td className="max-w-[240px] px-3 py-2 font-semibold text-slate-700">{row.item}</td>
                <td className="max-w-[280px] px-3 py-2 text-slate-600">{row.field}</td>
                <td className="max-w-[320px] px-3 py-2 text-slate-500">{row.reference}</td>
                <td className="max-w-[320px] px-3 py-2 text-slate-800">{row.current}</td>
                <td className="px-3 py-2 font-mono text-slate-700">{row.delta}</td>
              </tr>
            ))}
            {!visibleRows.length && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-sm text-slate-400">
                  <p>
                    {comparison.identical
                      ? "لا توجد فروقات تفصيلية؛ النسختان متطابقتان."
                      : "لا توجد فروقات تطابق البحث أو المرشح الحالي."}
                  </p>
                  {!comparison.identical && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setFilter("all");
                      }}
                      className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100"
                    >
                      مسح البحث وعرض كل الفروقات
                    </button>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ToolBtn({
  children,
  onClick,
  primary,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`max-sm:min-h-11 max-sm:min-w-11 rounded-xl px-3.5 py-2 text-xs font-bold transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-50 ${
        primary
          ? "bg-gradient-to-r from-slate-800 to-slate-950 text-white shadow-md shadow-slate-900/20"
          : "border border-slate-200 bg-white/70 text-slate-600 hover:text-slate-900"
      }`}
    >
      {children}
    </button>
  );
}

function ActionMenu({
  label,
  testId,
  primary,
  children,
}: {
  label: string;
  testId: string;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details data-testid={testId} className="group relative">
      <summary
        className={`flex max-sm:min-h-11 max-sm:min-w-11 cursor-pointer list-none items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden ${
          primary
            ? "bg-gradient-to-r from-slate-800 to-slate-950 text-white shadow-md shadow-slate-900/20"
            : "border border-slate-200 bg-white/70 text-slate-600 hover:text-slate-900"
        }`}
      >
        {label}
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">
          ⌄
        </span>
      </summary>
      <div className="absolute end-0 z-40 mt-2 grid min-w-52 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/15">
        {children}
      </div>
    </details>
  );
}

function MenuAction({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => {
        event.currentTarget.closest("details")?.removeAttribute("open");
        onClick();
      }}
      className="max-sm:min-h-11 rounded-lg px-3 py-2 text-right text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function SimpleWorkflow({
  companyReady,
  trialReady,
  deliveryReady,
  onCompany,
  onTrial,
  onDelivery,
}: {
  companyReady: boolean;
  trialReady: boolean;
  deliveryReady: boolean;
  onCompany: () => void;
  onTrial: () => void;
  onDelivery: () => void;
}) {
  const steps = [
    {
      id: "company",
      label: "بيانات المنشأة",
      description: "أدخل بيانات العميل والفترة المالية",
      ready: companyReady,
      onClick: onCompany,
    },
    {
      id: "trial",
      label: "استيراد وتصنيف الميزان",
      description: "راجع التصنيف واعتمد الحسابات",
      ready: trialReady,
      onClick: onTrial,
    },
    {
      id: "delivery",
      label: "المراجعة والتسليم",
      description: "أغلق النواقص ثم صدّر النتائج",
      ready: deliveryReady,
      onClick: onDelivery,
    },
  ];

  return (
    <section
      data-testid="simple-workflow"
      aria-label="مسار إعداد القوائم"
      className="mb-4 rounded-2xl border border-blue-100 bg-blue-50/70 p-3 shadow-sm"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">مسار العمل المختصر</h2>
          <p className="text-[11px] font-medium text-slate-500">
            ثلاث خطوات فقط من ميزان المراجعة إلى القوائم والإقرار الزكوي
          </p>
        </div>
        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700">
          {steps.filter((step) => step.ready).length} من 3 مكتملة
        </span>
      </div>
      <div className="grid gap-2 md:grid-cols-3">
        {steps.map((step, index) => (
          <button
            key={step.id}
            type="button"
            data-workflow-step={step.id}
            data-workflow-ready={step.ready}
            onClick={step.onClick}
            className="flex items-center gap-3 rounded-xl border border-white bg-white/90 p-3 text-right transition-colors hover:border-blue-200 hover:bg-white"
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                step.ready ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
              }`}
              aria-hidden="true"
            >
              {step.ready ? "✓" : index + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-extrabold text-slate-800">{step.label}</span>
              <span className="block truncate text-[11px] font-medium text-slate-500">
                {step.description}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function NewProjectDialog({
  onCancel,
  onSaveAndCreate,
  onCreate,
}: {
  onCancel: () => void;
  onSaveAndCreate: () => void;
  onCreate: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
      data-testid="new-project-dialog"
      className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section className="w-full max-w-lg rounded-2xl border border-white/80 bg-white p-5 shadow-2xl shadow-slate-950/30">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="new-project-title" className="text-base font-extrabold text-slate-900">
              بدء ملف عميل جديد
            </h2>
            <p className="mt-1 text-xs leading-6 text-slate-600">
              سيُمسح ملف العمل الحالي من الشاشة، بما فيه بيانات المنشأة والميزان والإيضاحات وورقة
              الزكاة وسجل المراجعة. مكتبة قواعد التصنيف الخاصة بكل عميل ستبقى محفوظة.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق نافذة المشروع الجديد"
            className="shrink-0 rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold leading-6 text-amber-900">
          لحماية عملك، اختر تنزيل نسخة قبل البدء إذا كانت البيانات الحالية تخص عميلاً فعلياً.
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            بدء دون حفظ
          </button>
          <button
            type="button"
            onClick={onSaveAndCreate}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800"
          >
            تنزيل نسخة ثم البدء
          </button>
        </div>
      </section>
    </div>
  );
}

function CompanySettings({
  company,
  onChange,
}: {
  company: CompanyProfile;
  onChange: (c: CompanyProfile) => void;
}) {
  const set = (patch: Partial<CompanyProfile>) => onChange({ ...company, ...patch });
  const onLogo = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => set({ logo: String(reader.result || "") });
    reader.readAsDataURL(file);
  };
  return (
    <Card title="بيانات المنشأة والعلامة التجارية" badge="تظهر في كل القوائم المصدَّرة">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="اسم المنشأة" value={company.name} onChange={(v) => set({ name: v })} />
        <Field
          label="رقم السجل التجاري"
          value={company.crNumber}
          onChange={(v) => set({ crNumber: v })}
        />
        <Field
          label="الرقم الضريبي"
          value={company.vatNumber}
          onChange={(v) => set({ vatNumber: v })}
        />
        <div className="text-xs font-semibold text-slate-600">
          السنة المالية
          <br />
          <span className="mt-1 block rounded-lg border border-slate-200 bg-slate-100 p-2">
            {company.fiscalYear}
          </span>
        </div>
        <label className="text-xs font-semibold text-slate-600">
          بداية الفترة
          <input
            type="date"
            value={company.periodStart}
            onChange={(e) => set({ periodStart: e.target.value })}
            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2"
          />
        </label>
        <label className="text-xs font-semibold text-slate-600">
          نهاية الفترة
          <input
            type="date"
            value={company.periodEnd}
            onChange={(e) =>
              set({ periodEnd: e.target.value, fiscalYear: e.target.value.slice(0, 4) })
            }
            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2"
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="grid size-16 place-items-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white/60">
          {company.logo ? (
            <img src={company.logo} alt="شعار المنشأة" className="size-full object-contain" />
          ) : (
            <span className="text-[10px] font-semibold text-slate-300">لا يوجد شعار</span>
          )}
        </div>
        <label className="cursor-pointer rounded-xl border border-slate-200 bg-white/70 px-3.5 py-2 text-xs font-bold text-slate-600 hover:text-slate-900">
          رفع الشعار
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onLogo(f);
              e.target.value = "";
            }}
          />
        </label>
        {company.logo && (
          <button
            type="button"
            onClick={() => set({ logo: "" })}
            className="text-xs font-bold text-slate-400 hover:text-bad"
          >
            إزالة الشعار
          </button>
        )}
      </div>
    </Card>
  );
}

function ReportApprovalSettings({
  approval,
  onChange,
}: {
  approval: ReportApproval;
  onChange: (approval: ReportApproval) => void;
}) {
  const readiness = reportApprovalReadiness(approval);
  const set = (patch: Partial<ReportApproval>) => onChange({ ...approval, ...patch });
  return (
    <Card
      title="إصدار واعتماد حزمة القوائم"
      testId="report-approval-settings"
      badge={
        readiness.effectiveStatus === "final"
          ? "نسخة نهائية مكتملة"
          : readiness.readyForFinal
            ? "جاهزة للتحويل إلى نهائي"
            : "مسودة للمراجعة"
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-[11px] font-bold text-slate-400">حالة الحزمة</span>
          <select
            value={approval.status}
            onChange={(event) => set({ status: event.target.value as ReportApproval["status"] })}
            className="w-full rounded-lg border border-slate-200 bg-white/70 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-brand/30"
          >
            {Object.entries(REPORT_PACKAGE_STATUSES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="رقم الإصدار"
          value={approval.version}
          onChange={(version) => set({ version })}
        />
        <Field
          label="معدّ القوائم"
          value={approval.preparedBy}
          onChange={(preparedBy) => set({ preparedBy })}
        />
        <DateField
          label="تاريخ الإعداد"
          value={approval.preparedAt}
          onChange={(preparedAt) => set({ preparedAt })}
        />
        <Field
          label="المراجع"
          value={approval.reviewedBy}
          onChange={(reviewedBy) => set({ reviewedBy })}
        />
        <DateField
          label="تاريخ المراجعة"
          value={approval.reviewedAt}
          onChange={(reviewedAt) => set({ reviewedAt })}
        />
        <Field
          label="المعتمد"
          value={approval.approvedBy}
          onChange={(approvedBy) => set({ approvedBy })}
        />
        <DateField
          label="تاريخ الاعتماد"
          value={approval.approvedAt}
          onChange={(approvedAt) => set({ approvedAt })}
        />
      </div>
      <label className="mt-3 block">
        <span className="mb-1 block text-[11px] font-bold text-slate-400">ملاحظات الإصدار</span>
        <textarea
          value={approval.notes}
          onChange={(event) => set({ notes: event.target.value })}
          rows={2}
          className="w-full rounded-lg border border-slate-200 bg-white/70 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-brand/30"
        />
      </label>
      {!readiness.readyForFinal && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          النسخة النهائية تحتاج: {readiness.missing.join("، ")}.
        </p>
      )}
    </Card>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold text-slate-400">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white/70 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-brand/30"
      />
    </label>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold text-slate-400">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white/70 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-brand/30"
      />
    </label>
  );
}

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
      <p className="truncate text-[11px] font-semibold text-slate-600">{label}</p>
      <p
        dir="ltr"
        className={`mt-1 text-right font-mono text-lg font-bold tabular-nums sm:text-xl ${color}`}
      >
        {value}
      </p>
    </div>
  );
}

function DeliveryReadinessPanel({
  readiness,
  reportStatus,
  onExport,
  onResolve,
}: {
  readiness: DeliveryReadiness;
  reportStatus: ReportApproval["status"];
  onExport: () => void;
  onResolve: (check: DeliveryReadinessCheck) => void;
}) {
  const finalReady = readiness.readyForFinal && reportStatus === "final";
  return (
    <Card
      title="مركز جاهزية التسليم"
      badge={`${readiness.completed} من ${readiness.checks.length} فحوص مكتملة`}
      testId="delivery-readiness-panel"
    >
      <div
        className={`mb-4 rounded-xl border px-4 py-3 text-sm font-bold ${
          finalReady
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : readiness.readyForFinal
              ? "border-blue-200 bg-blue-50 text-blue-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
        }`}
      >
        {finalReady
          ? "الحزمة مكتملة وجاهزة للتسليم النهائي"
          : readiness.readyForFinal
            ? "اكتملت الفحوص؛ راجع بيانات الاعتماد ثم حوّل الحزمة إلى نسخة نهائية"
            : `بقي ${readiness.pending} فحص قبل السماح بالإصدار النهائي`}
      </div>
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {readiness.checks.map((check) => (
          <div
            key={check.id}
            data-readiness-check={check.id}
            className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
              check.ready ? "border-emerald-100 bg-emerald-50/60" : "border-amber-200 bg-white/80"
            }`}
          >
            <div className="min-w-0">
              <p
                className={`text-xs font-bold ${check.ready ? "text-emerald-800" : "text-slate-800"}`}
              >
                {check.ready ? "مكتمل — " : "معلق — "}
                {check.label}
              </p>
              <p className="mt-1 text-[11px] leading-5 text-slate-500">{check.detail}</p>
            </div>
            {!check.ready && (
              <button
                type="button"
                onClick={() => onResolve(check)}
                className="shrink-0 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
              >
                معالجة
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
        <p className="text-[11px] leading-5 text-slate-500">
          يمكن تصدير المسودة أثناء العمل، أما النسخة النهائية فلا تصدر قبل اكتمال جميع الفحوص.
        </p>
        <button
          type="button"
          data-testid="export-missing-requirements"
          onClick={onExport}
          className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800"
        >
          تنزيل قائمة النواقص Excel
        </button>
      </div>
    </Card>
  );
}

function FinalReviewRegisterPanel({
  register,
  requirements,
  onChange,
  onResolve,
  onExport,
}: {
  register: ReturnType<typeof finalReviewRegister>;
  requirements: ClientMissingRequirement[];
  onChange: (
    requirementId: string,
    patch: Partial<Pick<FinalReviewAction, "status" | "response" | "evidence" | "owner">>,
  ) => void;
  onResolve: (requirement: ClientMissingRequirement) => void;
  onExport: () => void;
}) {
  type Filter = "open" | "awaitingClient" | "underReview" | "documented" | "closed" | "all";
  const [filter, setFilter] = useState<Filter>("open");
  const [search, setSearch] = useState("");
  const requirementById = new Map(requirements.map((requirement) => [requirement.id, requirement]));
  const normalizedSearch = search.trim().toLocaleLowerCase("ar");
  const visible = register.entries.filter((entry) => {
    const matchesFilter =
      filter === "all" ||
      (filter === "open" && entry.open) ||
      (filter === "closed" && !entry.open) ||
      (entry.open && entry.status === filter);
    return (
      matchesFilter &&
      (!normalizedSearch ||
        [
          entry.area,
          entry.item,
          entry.detail,
          entry.requiredAction,
          entry.responsibleParty,
          entry.owner,
          entry.response,
          entry.evidence,
        ]
          .join(" ")
          .toLocaleLowerCase("ar")
          .includes(normalizedSearch))
    );
  });
  const filters: Array<{ key: Filter; label: string; count: number }> = [
    { key: "open", label: "المفتوحة", count: register.currentRequirements },
    { key: "awaitingClient", label: "بانتظار العميل", count: register.awaitingClient },
    { key: "underReview", label: "قيد المراجعة", count: register.underReview },
    { key: "documented", label: "موثقة", count: register.documented },
    { key: "closed", label: "المغلقة", count: register.closed },
    { key: "all", label: "السجل الكامل", count: register.entries.length },
  ];
  const editableStatuses = Object.entries(FINAL_REVIEW_STATUSES).filter(
    ([status]) => status !== "closed",
  ) as Array<[Exclude<FinalReviewStatus, "closed">, string]>;

  return (
    <Card
      title="سجل المراجعة النهائية والاستثناءات"
      badge={`${register.currentRequirements} مفتوح · ${register.closed} مغلق`}
      testId="final-review-register"
    >
      <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs leading-6 text-blue-900">
        حالة المتابعة تساعدك على إدارة ملف العميل، لكنها لا تتجاوز ضوابط النظام. يبقى الاستثناء
        مفتوحاً حتى تصحيح مصدره واجتياز فحص الجاهزية، ثم يغلق آلياً مع الاحتفاظ بسجل المعالجة
        والإثبات.
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-5">
        <ClassificationKpi
          label="متطلبات مفتوحة"
          value={register.currentRequirements}
          tone={register.currentRequirements ? "bad" : "good"}
        />
        <ClassificationKpi label="لم يبدأ" value={register.pending} tone="bad" />
        <ClassificationKpi label="بانتظار العميل" value={register.awaitingClient} tone="brand" />
        <ClassificationKpi label="قيد المراجعة" value={register.underReview} tone="brand" />
        <ClassificationKpi label="سجل الإغلاق" value={register.closed} tone="good" />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="ابحث بالبند أو المسؤول أو مرجع الإثبات…"
          className="min-w-[260px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-blue-400"
        />
        {filters.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${
              filter === item.key
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            {item.label} · {item.count}
          </button>
        ))}
      </div>
      <div className="space-y-3" data-testid="final-review-items">
        {visible.map((entry) => {
          const requirement = requirementById.get(entry.requirementId);
          return (
            <article
              key={entry.requirementId}
              data-final-review-status={entry.open ? entry.status : "closed"}
              className={`rounded-xl border p-3 ${
                entry.open ? "border-amber-200 bg-white" : "border-emerald-200 bg-emerald-50/50"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">
                      {entry.area}
                    </span>
                    <span
                      className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                        entry.open
                          ? "bg-amber-100 text-amber-900"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {entry.open ? "استثناء نظامي مفتوح" : "مغلق آلياً"}
                    </span>
                    {entry.revision > 1 && (
                      <span className="rounded-full bg-red-50 px-2 py-1 text-[10px] font-bold text-red-700">
                        أعيد فتحه · مراجعة {entry.revision}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{entry.item}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">{entry.detail}</p>
                  <p className="mt-1 text-[11px] leading-5 text-blue-800">
                    الإجراء المطلوب: {entry.requiredAction}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    المسؤول المطلوب: {entry.responsibleParty}
                  </p>
                </div>
                {entry.open && requirement && (
                  <button
                    type="button"
                    onClick={() => onResolve(requirement)}
                    className="shrink-0 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
                  >
                    معالجة المصدر
                  </button>
                )}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 lg:grid-cols-[190px_180px_1fr_1fr]">
                <label className="text-[10px] font-bold text-slate-500">
                  حالة المتابعة
                  <select
                    value={entry.open ? entry.status : "closed"}
                    disabled={!entry.open}
                    onChange={(event) =>
                      onChange(entry.requirementId, {
                        status: event.target.value as FinalReviewStatus,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-800 disabled:bg-slate-100"
                  >
                    {entry.open ? (
                      editableStatuses.map(([status, label]) => (
                        <option key={status} value={status}>
                          {label}
                        </option>
                      ))
                    ) : (
                      <option value="closed">{FINAL_REVIEW_STATUSES.closed}</option>
                    )}
                  </select>
                </label>
                <label className="text-[10px] font-bold text-slate-500">
                  مسؤول المتابعة
                  <input
                    value={entry.owner}
                    disabled={!entry.open}
                    onChange={(event) =>
                      onChange(entry.requirementId, { owner: event.target.value })
                    }
                    placeholder="اسم المسؤول"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 disabled:bg-slate-100"
                  />
                </label>
                <label className="text-[10px] font-bold text-slate-500">
                  مرجع الإثبات
                  <input
                    value={entry.evidence}
                    disabled={!entry.open}
                    onChange={(event) =>
                      onChange(entry.requirementId, { evidence: event.target.value })
                    }
                    placeholder="اسم الملف أو رقم المستند أو رابط المرجع"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 disabled:bg-slate-100"
                  />
                </label>
                <label className="text-[10px] font-bold text-slate-500">
                  المعالجة المنفذة
                  <textarea
                    value={entry.response}
                    disabled={!entry.open}
                    onChange={(event) =>
                      onChange(entry.requirementId, { response: event.target.value })
                    }
                    placeholder="اشرح ما تم تنفيذه أو نتيجة مراجعة المستند"
                    rows={2}
                    className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs leading-5 text-slate-800 disabled:bg-slate-100"
                  />
                </label>
              </div>
              <p className="mt-2 text-[10px] text-slate-400">
                آخر تحديث: {entry.updatedAt.slice(0, 19).replace("T", " ")}
                {entry.closedAt
                  ? ` · أغلق في ${entry.closedAt.slice(0, 19).replace("T", " ")}`
                  : ""}
              </p>
            </article>
          );
        })}
        {!visible.length && (
          <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-400">
            <p>لا توجد بنود تطابق البحث أو حالة المتابعة المحددة.</p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
              className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100"
            >
              مسح البحث وعرض السجل الكامل
            </button>
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
        <p className="text-[11px] leading-5 text-slate-500">
          يتضمن التقرير الملخص والسجل الكامل والمتطلبات المفتوحة وسجل الإغلاق.
        </p>
        <button
          type="button"
          data-testid="export-final-review-register"
          onClick={onExport}
          className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800"
        >
          تصدير سجل المراجعة Excel
        </button>
      </div>
    </Card>
  );
}

function StatusBanner({
  balanced,
  variance,
  priorBalanced,
  priorVariance,
  bsBalanced,
  bsVariance,
  bsPriorBalanced,
  bsPriorVariance,
}: {
  balanced: boolean;
  variance: number;
  priorBalanced: boolean;
  priorVariance: number;
  bsBalanced: boolean;
  bsVariance: number;
  bsPriorBalanced: boolean;
  bsPriorVariance: number;
}) {
  const ok = balanced && priorBalanced && bsBalanced && bsPriorBalanced;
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
            ? "ميزانا المراجعة والمركز المالي متوازنان للفترتين"
            : !balanced
              ? "ميزان المراجعة الحالي غير متوازن"
              : !priorBalanced
                ? "ميزان المراجعة المقارن غير متوازن"
                : !bsBalanced
                  ? "قائمة المركز المالي الحالية غير متوازنة"
                  : "قائمة المركز المالي المقارنة غير متوازنة"}
        </p>
        <p className="truncate text-xs font-medium opacity-80">
          {ok
            ? "الحالية والمقارنة: المدين = الدائن · الأصول = الالتزامات + حقوق الملكية"
            : !balanced
              ? <>فرق ميزان المراجعة الحالي: <bdi dir="ltr">{fmt(variance)} ر.س</bdi></>
              : !priorBalanced
                ? <>فرق ميزان المراجعة المقارن: <bdi dir="ltr">{fmt(priorVariance)} ر.س</bdi></>
                : !bsBalanced
                  ? <>فرق المركز المالي الحالي: <bdi dir="ltr">{fmt(bsVariance)} ر.س</bdi></>
                  : <>فرق المركز المالي المقارن: <bdi dir="ltr">{fmt(bsPriorVariance)} ر.س</bdi></>}
        </p>
      </div>
    </div>
  );
}

function Card({
  title,
  badge,
  testId,
  children,
}: {
  title: string;
  badge?: string;
  testId?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      data-testid={testId}
      className="rounded-2xl border border-white/70 bg-white/60 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-xl sm:p-5"
    >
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
  hint?: ReactNode;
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
        <bdi dir="ltr">{fmt(amount)}</bdi>
      </span>
    </div>
  );
}

const rows = (lines: StatementLine[], negate = false) =>
  lines.map((l) => (
    <Row
      key={l.id}
      name={l.name || "—"}
      amount={negate ? -l.amount : l.amount}
      hint={<>الفترة المقارنة: <bdi dir="ltr">{fmt(negate ? -l.priorAmount : l.priorAmount)} ر.س</bdi></>}
    />
  ));

/* ---------- ميزان المراجعة ---------- */

function TrialBalanceTab({
  accounts,
  totals,
  onUpdate,
  onBulkUpdate,
  clientRuleCount,
  onExportRules,
  onImportRules,
  onAdd,
  onRemove,
  simple,
}: {
  accounts: Account[];
  totals: ReturnType<typeof trialBalanceTotals>;
  onUpdate: (id: string, patch: Partial<Account>) => void;
  onBulkUpdate: (ids: string[], action: TrialBalanceBulkAction) => void;
  clientRuleCount: number;
  onExportRules: () => void;
  onImportRules: () => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  simple: boolean;
}) {
  const gridCols = simple
    ? "grid-cols-[32px_90px_220px_155px_110px_110px_110px_110px_36px]"
    : "grid-cols-[32px_90px_220px_300px_155px_250px_110px_110px_110px_110px_110px_100px_36px]";
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    | "all"
    | "exceptions"
    | "reviewRequired"
    | "inferred"
    | "confirmed"
    | "rules"
    | "unclassified"
    | "allocated"
    | "nonZero"
  >("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatementClass, setBulkStatementClass] = useState<StatementClassification | "">("");
  const summary = useMemo(() => classificationReviewSummary(accounts), [accounts]);
  const existingIds = useMemo(() => new Set(accounts.map((account) => account.id)), [accounts]);
  const activeSelectedIds = selectedIds.filter((id) => existingIds.has(id));
  const activeSelectedSet = new Set(activeSelectedIds);
  const activeSelected = accounts.filter((account) => activeSelectedSet.has(account.id));
  const selectedTypes = new Set(activeSelected.map((account) => account.type));
  const bulkClassificationOptions =
    selectedTypes.size === 1
      ? statementClassificationsForType(activeSelected[0]!.type)
      : ([] as ReturnType<typeof statementClassificationsForType>);
  const normalizedSearch = search.trim().toLocaleLowerCase("ar");
  const visibleAccounts = accounts.filter((account) => {
    const normalized = normalizeAccountClassification(account);
    const definition = STATEMENT_CLASSIFICATIONS[normalized.statementClass!];
    const zakat =
      ZAKAT_ACCOUNT_CLASSIFICATIONS[
        account.zakatClass ?? recommendedZakatClassification(normalized.statementClass!)
      ];
    const matchesSearch =
      !normalizedSearch ||
      [account.code, account.name, definition.label, definition.line, zakat.label]
        .join(" ")
        .toLocaleLowerCase("ar")
        .includes(normalizedSearch);
    if (!matchesSearch) return false;
    if (filter === "exceptions") return accountClassificationIssues(account).length > 0;
    if (filter === "reviewRequired") return normalized.mappingConfidence === "reviewRequired";
    if (filter === "inferred") return normalized.mappingConfidence === "inferred";
    if (filter === "confirmed") return normalized.mappingConfidence === "confirmed";
    if (filter === "rules") return normalized.mappingSource === "rule";
    if (filter === "unclassified")
      return (
        (account.zakatClass ?? recommendedZakatClassification(normalized.statementClass!)) ===
        "unclassified"
      );
    if (filter === "allocated") return Boolean(account.allocations?.length);
    if (filter === "nonZero")
      return [
        account.debit,
        account.credit,
        account.priorDebit ?? "0.00",
        account.priorCredit ?? "0.00",
        account.openingBalance ?? "0.00",
      ].some((amount) => parseAmount(amount) !== 0);
    return true;
  });
  const visibleIds = visibleAccounts.map((account) => account.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => activeSelectedSet.has(id));
  const toggleSelected = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  const runBulkAction = (action: TrialBalanceBulkAction) => {
    onBulkUpdate(activeSelectedIds, action);
    setSelectedIds([]);
    setBulkStatementClass("");
  };
  const filterButtons: Array<{
    key: typeof filter;
    label: string;
    count: number;
    tone?: "bad" | "warn" | "good";
  }> = [
    { key: "all", label: "الكل", count: summary.total },
    {
      key: "exceptions",
      label: "قائمة الاستثناءات",
      count: summary.total - summary.ready,
      tone: summary.total === summary.ready ? "good" : "bad",
    },
    { key: "reviewRequired", label: "يحتاج مراجعة", count: summary.reviewRequired, tone: "warn" },
    { key: "inferred", label: "مقترح آليًا", count: summary.inferred },
    { key: "confirmed", label: "مؤكد", count: summary.confirmed, tone: "good" },
    { key: "rules", label: "من قاعدة محفوظة", count: summary.ruleMatched },
    {
      key: "unclassified",
      label: "غير مصنف زكويًا",
      count: summary.unclassifiedZakat,
      tone: "bad",
    },
    {
      key: "allocated",
      label: "حسابات مقسمة",
      count: accounts.filter((account) => account.allocations?.length).length,
    },
    {
      key: "nonZero",
      label: "ذو رصيد",
      count: accounts.filter((account) =>
        [account.debit, account.credit, account.priorDebit ?? "0", account.priorCredit ?? "0"].some(
          (amount) => parseAmount(amount) !== 0,
        ),
      ).length,
    },
  ];
  return (
    <Card title="ميزان المراجعة" badge={`${visibleAccounts.length} من ${accounts.length} حساب`}>
      <div className="mb-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <ClassificationKpi label="جاهز" value={summary.ready} tone="good" />
          <ClassificationKpi
            label="استثناءات"
            value={summary.total - summary.ready}
            tone={summary.total === summary.ready ? "good" : "bad"}
          />
          <ClassificationKpi label="مقترح آليًا" value={summary.inferred} tone="brand" />
          <ClassificationKpi label="قواعد العميل" value={clientRuleCount} tone="brand" />
          <ClassificationKpi
            label="توزيع غير متطابق"
            value={summary.allocationIssues}
            tone={summary.allocationIssues ? "bad" : "good"}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ابحث برقم الحساب أو الاسم أو التصنيف…"
            aria-label="البحث في حسابات ميزان المراجعة"
            className="min-w-[260px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-hidden focus:border-brand/40 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          />
          {filterButtons
            .filter((item) => ["all", "exceptions", "nonZero"].includes(item.key))
            .map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                  filter === item.key
                    ? "border-slate-900 bg-slate-900 text-white"
                    : item.tone === "bad" && item.count
                      ? "border-red-200 bg-red-50 text-red-700"
                      : item.tone === "good"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {item.label} · {item.count}
              </button>
            ))}
          <details className="w-full rounded-lg border border-slate-200 bg-white/70 p-2">
            <summary className="cursor-pointer list-none text-[11px] font-bold text-slate-600 [&::-webkit-details-marker]:hidden">
              مرشحات تصنيف إضافية ⌄
            </summary>
            <div className="mt-2 flex flex-wrap gap-2 border-t border-slate-100 pt-2">
              {filterButtons
                .filter((item) => !["all", "exceptions", "nonZero"].includes(item.key))
                .map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilter(item.key)}
                    className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                      filter === item.key
                        ? "border-slate-900 bg-slate-900 text-white"
                        : item.tone === "bad" && item.count
                          ? "border-red-200 bg-red-50 text-red-700"
                          : item.tone === "warn" && item.count
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : item.tone === "good"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {item.label} · {item.count}
                  </button>
                ))}
            </div>
          </details>
        </div>
        <details
          data-testid="bulk-classification-actions"
          className="rounded-lg border border-blue-100 bg-blue-50/70 p-2"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-1 text-xs font-bold text-blue-950 [&::-webkit-details-marker]:hidden">
            <span>إجراءات الحسابات المحددة</span>
            <span className="rounded-full bg-white px-2 py-1 text-[10px] text-blue-700">
              {activeSelectedIds.length} محدد
            </span>
          </summary>
          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-blue-100 pt-2">
            <button
              type="button"
              disabled={!activeSelectedIds.length}
              onClick={() => runBulkAction({ kind: "suggest" })}
              className="rounded-md bg-sky-600 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40"
            >
              إعادة الاقتراح الآلي
            </button>
            <button
              type="button"
              disabled={!activeSelectedIds.length}
              onClick={() => runBulkAction({ kind: "confirm" })}
              className="rounded-md bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40"
            >
              تأكيد الربط الحالي
            </button>
            <button
              type="button"
              disabled={!activeSelectedIds.length}
              onClick={() => runBulkAction({ kind: "saveRules" })}
              className="rounded-md bg-violet-700 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40"
              title="يحفظ الحسابات المؤكدة وغير المقسمة لهذا العميل فقط"
            >
              حفظ كقواعد للعميل
            </button>
            <button
              type="button"
              disabled={!activeSelectedIds.length || !clientRuleCount}
              onClick={() => runBulkAction({ kind: "applyRules" })}
              className="rounded-md bg-cyan-700 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40"
            >
              تطبيق قواعد العميل
            </button>
            <select
              value={bulkStatementClass}
              disabled={selectedTypes.size !== 1}
              onChange={(event) =>
                setBulkStatementClass(event.target.value as StatementClassification | "")
              }
              className="min-w-[260px] rounded-md border border-blue-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-800 disabled:opacity-50"
            >
              <option value="">
                {selectedTypes.size > 1
                  ? "حدد حسابات من النوع نفسه"
                  : "اختر تصنيفًا ماليًا جماعيًا"}
              </option>
              {bulkClassificationOptions.map(([key, definition]) => (
                <option key={key} value={key}>
                  {definition.code} — {definition.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!bulkStatementClass || !activeSelectedIds.length}
              onClick={() =>
                bulkStatementClass &&
                runBulkAction({ kind: "classify", statementClass: bulkStatementClass })
              }
              className="rounded-md bg-indigo-700 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40"
            >
              تطبيق التصنيف
            </button>
            <button
              type="button"
              disabled={!activeSelectedIds.length}
              onClick={() => setSelectedIds([])}
              className="px-2 py-2 text-[11px] font-bold text-slate-500 disabled:opacity-40"
            >
              إلغاء التحديد
            </button>
            <span className="h-6 w-px bg-blue-200" />
            <button
              type="button"
              onClick={onExportRules}
              className="px-2 py-2 text-[11px] font-bold text-blue-800 hover:underline"
            >
              تنزيل مكتبة القواعد
            </button>
            <button
              type="button"
              onClick={onImportRules}
              className="px-2 py-2 text-[11px] font-bold text-blue-800 hover:underline"
            >
              استيراد مكتبة قواعد
            </button>
          </div>
        </details>
      </div>
      <div className="overflow-x-auto">
        <div className={simple ? "tb-simple min-w-[1000px]" : "min-w-[1940px]"}>
          <div className={`grid ${gridCols} gap-2 border-b border-slate-200 pb-2 text-[11px] font-bold text-slate-400`}>
            <input
              type="checkbox"
              aria-label="تحديد كل الحسابات الظاهرة"
              checked={allVisibleSelected}
              onChange={() =>
                setSelectedIds((current) =>
                  allVisibleSelected
                    ? current.filter((id) => !visibleIds.includes(id))
                    : [...new Set([...current, ...visibleIds])],
                )
              }
              className="size-4 self-center accent-blue-600"
            />
            <span>رقم الحساب</span>
            <span>اسم الحساب</span>
            <span data-adv>التصنيف المالي الهرمي</span>
            <span>نوع الحساب</span>
            <span data-adv>التصنيف الزكوي التفصيلي</span>
            <span className="text-left">مدين حالي</span>
            <span className="text-left">دائن حالي</span>
            <span className="text-left">مدين مقارن</span>
            <span className="text-left">دائن مقارن</span>
            <span data-adv className="text-left">أول المدة للملكية</span>
            <span data-adv>ثقة الربط</span>
            <span />
          </div>

          {visibleAccounts.map((a) => {
            const normalized = normalizeAccountClassification(a);
            const definition = STATEMENT_CLASSIFICATIONS[normalized.statementClass!];
            const classificationIssues = accountClassificationIssues(a);
            return (
              <div key={a.id}>
                <div
                  className={`group grid ${gridCols} items-center gap-2 border-b border-slate-100 py-2 ${
                    activeSelectedSet.has(a.id) ? "bg-blue-50/80" : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    aria-label={`تحديد ${a.name || "الحساب"}`}
                    checked={activeSelectedSet.has(a.id)}
                    onChange={() => toggleSelected(a.id)}
                    className="size-4 accent-blue-600"
                  />
                  <input
                    value={a.code ?? ""}
                    aria-label={`رقم الحساب — ${a.name || "الحساب"}`}
                    placeholder="1001"
                    onChange={(e) => onUpdate(a.id, { code: e.target.value })}
                    className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-left font-mono text-xs outline-none focus:border-brand/40"
                    dir="ltr"
                  />
                  <div className="min-w-0">
                    <input
                      value={a.name}
                      placeholder="اسم الحساب"
                      onChange={(e) => onUpdate(a.id, { name: e.target.value })}
                      className="w-full bg-transparent text-sm font-medium text-slate-700 outline-none placeholder:text-slate-300 focus:text-slate-900"
                    />
                    {classificationIssues.length > 0 && (
                      <p
                        className="mt-1 truncate text-[10px] font-bold text-amber-700"
                        title={classificationIssues.join(" · ")}
                      >
                        {classificationIssues.join(" · ")}
                      </p>
                    )}
                  </div>

                  <div data-adv className="min-w-0">
                    <select
                      value={normalized.statementClass}
                      onChange={(event) => {
                        const statementClass = event.target.value as StatementClassification;
                        onUpdate(a.id, {
                          ...classificationDefaults(statementClass, "manual"),
                          zakatClass: recommendedZakatClassification(statementClass),
                        });
                      }}
                      className="w-full rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-950 outline-none"
                    >
                      {statementClassificationsForType(a.type).map(([key, item]) => (
                        <option key={key} value={key}>
                          {item.code} — {item.label}
                        </option>
                      ))}
                    </select>
                    <p
                      className="mt-1 truncate text-[10px] text-slate-500"
                      title={`${definition.level1} ← ${definition.level2} ← ${definition.line}`}
                    >
                      {definition.level1} ← {definition.level2} ← {definition.line}
                    </p>
                    <p
                      className="truncate text-[10px] text-slate-400"
                      title={`${NOTE_CLASSIFICATIONS[normalized.noteClass!]} · ${CASH_FLOW_CLASSIFICATIONS[normalized.cashFlowClass!]} · ${TAX_CLASSIFICATIONS[normalized.taxClass!]} · ${HOLDING_PURPOSES[normalized.holdingPurpose!]}`}
                    >
                      إيضاح: {NOTE_CLASSIFICATIONS[normalized.noteClass!]} · تدفق:{" "}
                      {CASH_FLOW_CLASSIFICATIONS[normalized.cashFlowClass!]}
                    </p>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                      className="mt-1 text-[10px] font-bold text-brand hover:underline"
                    >
                      {expandedId === a.id ? "إغلاق الأبعاد المتقدمة" : "تعديل الأبعاد المتقدمة"}
                    </button>
                  </div>

                  <select
                    value={a.typeMissing ? "" : a.type}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const type = e.target.value as AccountType;
                      const zakatClass = a.zakatClass ?? "unclassified";
                      const statementClass = inferStatementClassification(a.name, type);
                      onUpdate(a.id, {
                        ...classificationDefaults(statementClass, "inferred"),
                        type,
                        typeMissing: false,
                        allocations: [],
                        mappingConfidence: "inferred",
                        zakatClass: validZakatClassification(type, zakatClass)
                          ? zakatClass
                          : "unclassified",
                      });
                    }}
                    className={`rounded-md px-2 py-1 text-xs font-bold outline-none ${a.typeMissing ? "border border-dashed border-amber-400 bg-white text-slate-400" : TYPE_BADGE[a.type]}`}
                  >
                    {a.typeMissing && (
                      <option value="" className="bg-white text-slate-400">
                        — اختر النوع —
                      </option>
                    )}
                    {ACCOUNT_TYPES.map((t) => (
                      <option key={t.value} value={t.value} className="bg-white text-slate-700">
                        {t.label}
                      </option>
                    ))}
                  </select>

                  <select
                    data-adv
                    value={a.zakatClass ?? "unclassified"}
                    onChange={(event) =>
                      onUpdate(a.id, {
                        zakatClass: event.target.value as ZakatAccountClassification,
                      })
                    }
                    title={`المادة ${ZAKAT_ACCOUNT_CLASSIFICATIONS[a.zakatClass ?? "unclassified"].article}`}
                    className="rounded-md border border-indigo-100 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-900 outline-none"
                  >
                    {zakatClassificationsForType(a.type).map(([key, classification]) => (
                      <option key={key} value={key}>
                        {key === "unclassified"
                          ? "— اختر التصنيف الزكوي —"
                          : `${classification.label} — مادة ${classification.article}`}
                      </option>
                    ))}
                  </select>

                  <AmountInput value={a.debit} onChange={(v) => onUpdate(a.id, { debit: v })} />
                  <AmountInput value={a.credit} onChange={(v) => onUpdate(a.id, { credit: v })} />
                  <AmountInput
                    value={a.priorDebit ?? "0.00"}
                    onChange={(v) => onUpdate(a.id, { priorDebit: v })}
                  />
                  <AmountInput
                    value={a.priorCredit ?? "0.00"}
                    onChange={(v) => onUpdate(a.id, { priorCredit: v })}
                  />
                  <div data-adv>
                    {a.type === "equity" ? (
                      <AmountInput
                        value={a.openingBalance ?? "0.00"}
                        onChange={(v) => onUpdate(a.id, { openingBalance: v })}
                      />
                    ) : (
                      <span className="block text-center text-xs text-slate-300">—</span>
                    )}
                  </div>

                  <span
                    data-adv
                    title={`مصدر الربط: ${MAPPING_SOURCE_LABELS[normalized.mappingSource!]}`}
                    className={`rounded-full px-2 py-1 text-center text-[10px] font-bold ${
                      normalized.mappingConfidence === "confirmed"
                        ? "bg-emerald-100 text-emerald-800"
                        : normalized.mappingConfidence === "reviewRequired"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    {MAPPING_CONFIDENCE_LEVELS[normalized.mappingConfidence!]}
                    {normalized.mappingSource === "rule" ? " · قاعدة" : ""}
                  </span>

                  <button
                    type="button"
                    aria-label={`حذف ${a.name || "الحساب"}`}
                    onClick={() => onRemove(a.id)}
                    className="rounded-md px-1 text-slate-300 transition hover:text-bad"
                  >
                    ✕
                  </button>
                </div>

                {!simple && expandedId === a.id && (
                  <div className="mb-2 grid grid-cols-2 gap-3 rounded-xl border border-sky-100 bg-sky-50/60 p-3 lg:grid-cols-6">
                    <ClassificationSelect
                      label="إيضاح القوائم"
                      value={normalized.noteClass!}
                      options={NOTE_CLASSIFICATIONS}
                      onChange={(value) =>
                        onUpdate(a.id, {
                          noteClass: value as NonNullable<Account["noteClass"]>,
                          mappingSource: "manual",
                          mappingConfidence: "confirmed",
                        })
                      }
                    />
                    <ClassificationSelect
                      label="التدفق النقدي"
                      value={normalized.cashFlowClass!}
                      options={CASH_FLOW_CLASSIFICATIONS}
                      onChange={(value) =>
                        onUpdate(a.id, {
                          cashFlowClass: value as NonNullable<Account["cashFlowClass"]>,
                          mappingSource: "manual",
                          mappingConfidence: "confirmed",
                        })
                      }
                    />
                    <ClassificationSelect
                      label="التصنيف الضريبي"
                      value={a.taxMissing ? "" : normalized.taxClass!}
                      options={TAX_CLASSIFICATIONS}
                      allowEmpty={Boolean(a.taxMissing)}
                      onChange={(value) =>
                        value &&
                        onUpdate(a.id, {
                          taxMissing: false,
                          taxClass: value as NonNullable<Account["taxClass"]>,
                          mappingSource: "manual",
                          mappingConfidence: "confirmed",
                        })
                      }
                    />
                    <ClassificationSelect
                      label="نوع الطرف المقابل"
                      value={normalized.counterpartyClass!}
                      options={COUNTERPARTY_CLASSIFICATIONS}
                      onChange={(value) =>
                        onUpdate(a.id, {
                          counterpartyClass: value as NonNullable<Account["counterpartyClass"]>,
                          mappingSource: "manual",
                          mappingConfidence: "confirmed",
                        })
                      }
                    />
                    <ClassificationSelect
                      label="غرض الاحتفاظ"
                      value={normalized.holdingPurpose!}
                      options={HOLDING_PURPOSES}
                      onChange={(value) =>
                        onUpdate(a.id, {
                          holdingPurpose: value as NonNullable<Account["holdingPurpose"]>,
                          mappingSource: "manual",
                          mappingConfidence: "confirmed",
                        })
                      }
                    />
                    <ClassificationSelect
                      label="ثقة الربط"
                      value={normalized.mappingConfidence!}
                      options={MAPPING_CONFIDENCE_LEVELS}
                      onChange={(value) =>
                        onUpdate(a.id, {
                          mappingConfidence: value as NonNullable<Account["mappingConfidence"]>,
                          mappingSource: "manual",
                        })
                      }
                    />
                    <AllocationEditor account={normalized} onUpdate={onUpdate} />
                  </div>
                )}
              </div>
            );
          })}

          {!visibleAccounts.length && (
            <div role="status" className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm font-semibold text-slate-400">
              {accounts.length === 0
                ? "لا توجد حسابات في ميزان المراجعة. أضف حسابًا باستخدام «إضافة حساب» أو استورد ملف الميزان للبدء."
                : "لا توجد حسابات تطابق البحث أو الفلتر الحالي. امسح البحث أو اختر «الكل» لعرض الحسابات."}
            </div>
          )}

          <div className={`grid ${gridCols} items-center gap-2 border-t-2 border-slate-900/10 pt-3 text-sm font-bold`}>
            <span />
            <span />
            <span>الإجمالي</span>
            <span data-adv />
            <span />
            <span data-adv />
            <span dir="ltr" className="text-left font-mono tabular-nums">
              {fmt(totals.totalDebit)}
            </span>
            <span dir="ltr" className="text-left font-mono tabular-nums">
              {fmt(totals.totalCredit)}
            </span>
            <span dir="ltr" className="text-left font-mono tabular-nums">
              {fmt(totals.totalPriorDebit)}
            </span>
            <span dir="ltr" className="text-left font-mono tabular-nums">
              {fmt(totals.totalPriorCredit)}
            </span>
            <span data-adv />
            <span data-adv />
            <span />
          </div>
        </div>
      </div>

      <div
        className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${
          totals.balanced && totals.priorBalanced ? "bg-good/10 text-good" : "bg-bad/10 text-bad"
        }`}
      >
        <span>
          {totals.balanced && totals.priorBalanced
            ? "ميزانا الفترة الحالية والمقارنة متوازنان"
            : !totals.balanced
              ? "ميزان الفترة الحالية غير متوازن"
              : "ميزان الفترة المقارنة غير متوازن"}
        </span>
        <span className="font-mono tabular-nums">
          فرق الحالي <bdi dir="ltr">{fmt(totals.variance)}</bdi> · فرق المقارن <bdi dir="ltr">{fmt(totals.priorVariance)}</bdi>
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

function ClassificationKpi({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "good" | "bad" | "brand";
}) {
  const palette =
    tone === "good"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : tone === "bad"
        ? "border-red-200 bg-red-50 text-red-800"
        : "border-blue-200 bg-blue-50 text-blue-800";
  return (
    <div className={`rounded-lg border px-3 py-2 ${palette}`}>
      <p className="text-[10px] font-bold opacity-70">{label}</p>
      <p className="mt-0.5 font-mono text-lg font-black tabular-nums">{value}</p>
    </div>
  );
}

function ClassificationSelect({
  label,
  value,
  options,
  onChange,
  allowEmpty,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (value: string) => void;
  allowEmpty?: boolean;
}) {
  return (
    <label className="text-[11px] font-bold text-slate-600">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none"
      >
        {allowEmpty && <option value="">— غير محدد —</option>}
        {Object.entries(options).map(([key, optionLabel]) => (
          <option key={key} value={key}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function AllocationEditor({
  account,
  onUpdate,
}: {
  account: Account;
  onUpdate: (id: string, patch: Partial<Account>) => void;
}) {
  const allocations = account.allocations ?? [];
  const availableClasses = statementClassificationsForFamily(account.type);
  const totals = accountAllocationTotals(account);
  const setAllocations = (next: AccountAllocation[]) =>
    onUpdate(account.id, { allocations: next, mappingSource: "manual" });
  const updateAllocation = (id: string, patch: Partial<AccountAllocation>) =>
    setAllocations(
      allocations.map((allocation) =>
        allocation.id === id ? { ...allocation, ...patch } : allocation,
      ),
    );

  if (!allocations.length)
    return (
      <div className="col-span-2 rounded-xl border border-dashed border-indigo-200 bg-white/70 p-3 lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-700">توزيع رصيد الحساب على عدة بنود</p>
            <p className="mt-1 text-[11px] text-slate-500">
              استخدم التوزيع عند احتواء حساب واحد على جزء متداول وغير متداول، أو أكثر من معالجة
              مالية أو زكوية.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const primary = account.statementClass!;
              const secondary =
                availableClasses.find(([statementClass]) => statementClass !== primary)?.[0] ??
                primary;
              setAllocations([
                createAccountAllocation(
                  primary,
                  fmt(naturalAccountBalance(account)),
                  fmt(naturalAccountBalance(account, true)),
                  "الرصيد الأساسي",
                ),
                createAccountAllocation(secondary, "0.00", "0.00", "جزء إضافي"),
              ]);
            }}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            تقسيم الرصيد
          </button>
        </div>
      </div>
    );

  return (
    <div className="col-span-2 rounded-xl border border-indigo-200 bg-white/80 p-3 lg:col-span-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-800">شرائح توزيع الرصيد</p>
          <p className="mt-1 text-[11px] text-slate-500">
            يجب أن يساوي مجموع الحالي والمقارن رصيد الحساب تمامًا قبل حفظ المشروع أو تصديره.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAllocations([])}
          className="text-[11px] font-bold text-slate-500 hover:text-bad"
        >
          إلغاء التقسيم
        </button>
      </div>

      <div className="space-y-3">
        {allocations.map((allocation, index) => {
          const definition = STATEMENT_CLASSIFICATIONS[allocation.statementClass];
          return (
            <div
              key={allocation.id}
              className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-2 md:grid-cols-[150px_minmax(260px,1fr)_130px_130px_minmax(230px,1fr)_36px]"
            >
              <label className="text-[10px] font-bold text-slate-500">
                وصف الجزء
                <input
                  value={allocation.label}
                  onChange={(event) =>
                    updateAllocation(allocation.id, { label: event.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 outline-none"
                />
              </label>
              <label className="text-[10px] font-bold text-slate-500">
                بند القوائم
                <select
                  value={allocation.statementClass}
                  onChange={(event) => {
                    const statementClass = event.target.value as StatementClassification;
                    const defaults = classificationDefaults(statementClass, "manual");
                    updateAllocation(allocation.id, {
                      statementClass,
                      noteClass: defaults.noteClass,
                      cashFlowClass: defaults.cashFlowClass,
                      taxClass: defaults.taxClass,
                      counterpartyClass: defaults.counterpartyClass,
                      holdingPurpose: defaults.holdingPurpose,
                      zakatClass: recommendedZakatClassification(statementClass),
                    });
                  }}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none"
                >
                  {availableClasses.map(([key, item]) => (
                    <option key={key} value={key}>
                      {item.code} — {item.label}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block truncate font-normal text-slate-400">
                  {definition.level1} ← {definition.level2} ← {definition.line}
                </span>
              </label>
              <label className="text-[10px] font-bold text-slate-500">
                الحالي
                <span className="mt-1 block">
                  <AmountInput
                    value={allocation.amount}
                    onChange={(amount) => updateAllocation(allocation.id, { amount })}
                  />
                </span>
              </label>
              <label className="text-[10px] font-bold text-slate-500">
                المقارن
                <span className="mt-1 block">
                  <AmountInput
                    value={allocation.priorAmount}
                    onChange={(priorAmount) => updateAllocation(allocation.id, { priorAmount })}
                  />
                </span>
              </label>
              <label className="text-[10px] font-bold text-slate-500">
                المعالجة الزكوية للجزء
                <select
                  value={allocation.zakatClass}
                  onChange={(event) =>
                    updateAllocation(allocation.id, {
                      zakatClass: event.target.value as ZakatAccountClassification,
                    })
                  }
                  className="mt-1 w-full rounded-md border border-indigo-100 bg-indigo-50 px-2 py-1.5 text-xs font-semibold text-indigo-900 outline-none"
                >
                  {zakatClassificationsForType(definition.accountType).map(
                    ([key, classification]) => (
                      <option key={key} value={key}>
                        {classification.label} — مادة {classification.article}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <button
                type="button"
                aria-label={`حذف الجزء ${index + 1}`}
                onClick={() =>
                  setAllocations(allocations.filter((item) => item.id !== allocation.id))
                }
                className="self-end rounded-md px-2 py-2 text-slate-400 hover:text-bad"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>

      <div
        className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-[11px] font-bold ${
          totals.balanced ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"
        }`}
      >
        <span>
          {totals.balanced
            ? "التوزيع متطابق مع رصيد الحساب"
            : "يوجد فرق غير موزع؛ سيبقى مؤقتًا في البند الأساسي ولن يسمح باعتماد المشروع"}
        </span>
        <span className="font-mono">
          فرق الحالي <bdi dir="ltr">{fmt(totals.variance)}</bdi> · فرق المقارن <bdi dir="ltr">{fmt(totals.priorVariance)}</bdi>
        </span>
      </div>
      <button
        type="button"
        onClick={() =>
          setAllocations([
            ...allocations,
            createAccountAllocation(account.statementClass!, "0.00", "0.00", "جزء إضافي"),
          ])
        }
        className="mt-3 rounded-lg border border-dashed border-indigo-300 px-3 py-2 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50"
      >
        + إضافة جزء توزيع
      </button>
    </div>
  );
}

function AmountInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      value={value}
      inputMode="decimal"
      dir="ltr"
      onChange={(e) => {
        try {
          parseAmount(e.target.value);
          onChange(e.target.value);
        } catch {
          // لا يُقبل إدخال غير رقمي أو ذو كسور تتجاوز هللتين.
        }
      }}
      onBlur={(e) => onChange(fmt(parseAmount(e.target.value)))}
      className="w-full rounded-md bg-white/60 px-2 py-1 text-left font-mono text-sm font-semibold tabular-nums text-slate-900 outline-none focus:ring-2 focus:ring-brand/30"
    />
  );
}

/* ---------- قائمة الدخل ---------- */

const pctText = (n: number) => `${(n * 100).toFixed(1)}%`;

function IncomeTab({ is }: { is: ReturnType<typeof incomeStatement> }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Card title="قائمة الدخل" badge="مرحّلة من ميزان المراجعة">
          <SectionLabel text="الإيرادات" />
          {is.revenues.length ? rows(is.revenues) : <Empty />}
          <Row name="إجمالي الإيرادات" amount={is.totalRevenue} strong />

          <SectionLabel text="تكلفة الإيرادات" />
          {is.cogs.length ? rows(is.cogs, true) : <Empty />}
          <Row
            name="مجمل الربح"
            amount={is.grossProfit}
            strong
            tone={is.grossProfit >= 0 ? "good" : "bad"}
            hint={`هامش مجمل الربح ${pctText(is.grossMargin)}`}
          />

          <SectionLabel text="المصاريف التشغيلية" />
          {is.selling.length ? rows(is.selling, true) : null}
          {is.admin.length ? rows(is.admin, true) : null}
          {!is.selling.length && !is.admin.length && <Empty />}
          <Row name="إجمالي المصاريف التشغيلية" amount={-is.totalOperatingExpenses} />
          <Row
            name="الربح التشغيلي"
            amount={is.operatingProfit}
            strong
            tone={is.operatingProfit >= 0 ? "good" : "bad"}
            hint={`الهامش التشغيلي ${pctText(is.operatingMargin)}`}
          />

          <SectionLabel text="مصروفات أخرى وتمويلية" />
          {is.other.length ? rows(is.other, true) : <Empty />}
          <Row
            name={is.netIncomeBeforeZakat >= 0 ? "صافي الربح قبل الزكاة" : "صافي الخسارة قبل الزكاة"}
            amount={is.netIncomeBeforeZakat}
            strong
            tone={is.netIncomeBeforeZakat >= 0 ? "good" : "bad"}
          />
          <SectionLabel text="مصروف الزكاة المسجل" />
          {is.zakat.length ? rows(is.zakat, true) : <Empty />}
          <Row
            name={is.netIncome >= 0 ? "صافي الربح بعد الزكاة" : "صافي الخسارة بعد الزكاة"}
            amount={is.netIncome}
            strong
            tone={is.netIncome >= 0 ? "good" : "bad"}
            hint="يُرحّل تلقائيًا إلى الأرباح المبقاة في قائمة المركز المالي"
          />
        </Card>
      </div>
      <Card title="مؤشرات الربحية">
        <Row name="إجمالي الإيرادات" amount={is.totalRevenue} />
        <Row name="تكلفة الإيرادات" amount={-is.totalCogs} />
        <Row name="مصاريف بيع وتسويق" amount={-is.totalSelling} />
        <Row name="مصاريف إدارية وعمومية" amount={-is.totalAdmin} />
        <Row name="مصروفات أخرى وتمويلية" amount={-is.totalOther} />
        <Row name="صافي الربح قبل الزكاة" amount={is.netIncomeBeforeZakat} />
        <Row name="مصروف الزكاة المسجل" amount={-is.totalZakat} />
        <div className="mt-4 space-y-2">
          <Margin label="هامش مجمل الربح" v={is.grossMargin} />
          <Margin label="الهامش التشغيلي" v={is.operatingMargin} />
          <Margin label="هامش صافي الربح" v={is.netMargin} />
        </div>
      </Card>
    </div>
  );
}

function Margin({ label, v }: { label: string; v: number }) {
  const pos = v >= 0;
  return (
    <div className="rounded-xl bg-slate-900/[0.03] px-3 py-2">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="text-slate-500">{label}</span>
        <span dir="ltr" className={`font-mono ${pos ? "text-good" : "text-bad"}`}>
          {pctText(v)}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full ${pos ? "bg-good" : "bg-bad"}`}
          style={{ width: `${Math.min(Math.abs(v) * 100, 100)}%` }}
        />
      </div>
    </div>
  );
}

function SectionLabel({ text }: { text: string }) {
  return (
    <p className="mt-4 mb-1 border-r-2 border-brand/40 pr-2 text-[11px] font-bold text-slate-400">
      {text}
    </p>
  );
}

/* ---------- المركز المالي ---------- */

function BalanceTab({ bs, linkage }: { bs: ReturnType<typeof balanceSheet>; linkage: ReturnType<typeof zakatFinancialLinkage> }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card title="الأصول">
        <SectionLabel text="الأصول غير المتداولة" />
        {bs.nonCurrentAssets.length ? rows(bs.nonCurrentAssets) : <Empty />}
        <Row name="إجمالي الأصول غير المتداولة" amount={bs.totalNonCurrentAssets} />
        <SectionLabel text="الأصول المتداولة" />
        {bs.currentAssets.length ? rows(bs.currentAssets) : <Empty />}
        <Row name="إجمالي الأصول المتداولة" amount={bs.totalCurrentAssets} />
        <Row name="إجمالي الأصول" amount={bs.totalAssets} strong />
      </Card>
      <Card title="الالتزامات">
        <SectionLabel text="الالتزامات غير المتداولة" />
        {bs.nonCurrentLiabilities.length ? rows(bs.nonCurrentLiabilities) : <Empty />}
        <Row name="إجمالي الالتزامات غير المتداولة" amount={bs.totalNonCurrentLiabilities} />
        <SectionLabel text="الالتزامات المتداولة" />
        {bs.currentLiabilities.length ? rows(bs.currentLiabilities) : <Empty />}
        <Row name="إجمالي الالتزامات المتداولة" amount={bs.totalCurrentLiabilities} />
        <Row name="إجمالي الالتزامات" amount={bs.totalLiabilities} strong />
        <div data-testid="zakat-provision-linkage" className="mt-4 border-t border-border pt-3">
          <SectionLabel text="مطابقة مصروف ومخصص الزكاة" />
          <Row name="مصروف الزكاة — قائمة الدخل" amount={linkage.expense} />
          <Row name="مخصص الزكاة — المركز المالي" amount={linkage.provision} />
          <Row name="رصيد المخصص المقارن" amount={linkage.priorProvision} />
          <Row name="حركة تحتاج مطابقة مع السداد والتسويات" amount={linkage.unreconciledMovement} />
          {!linkage.hasProvision && linkage.expense !== 0 && <p role="status" className="text-sm text-warn">يوجد مصروف زكاة دون حساب مخصص زكاة مصنف؛ راجع قيد الإثبات.</p>}
        </div>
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
            hint={bs.balanced ? "القائمة متوازنة" : "راجع ميزان المراجعة: يوجد فرق في الأرصدة"}
          />
        </Card>
      </div>
    </div>
  );
}

function EquityChangesTab({ statement }: { statement: ReturnType<typeof equityChangesStatement> }) {
  return (
    <Card
      title="قائمة التغيرات في حقوق الملكية"
      badge={statement.balanced ? "متصالحة مع المقارن والمركز المالي" : "تحتاج مطابقة"}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 text-slate-600">
              <th className="border p-2 text-right">البند</th>
              <th className="border p-2">رصيد أول المدة</th>
              <th className="border p-2">الحركة خلال الفترة</th>
              <th className="border p-2">رصيد آخر المدة</th>
            </tr>
          </thead>
          <tbody>
            {statement.lines.map((line) => (
              <tr key={line.id}>
                <td className="border p-2 font-semibold">{line.name}</td>
                <td dir="ltr" className="border p-2 text-left font-mono">
                  {fmt(line.openingBalance)}
                </td>
                <td dir="ltr" className="border p-2 text-left font-mono">
                  {fmt(line.movement)}
                </td>
                <td dir="ltr" className="border p-2 text-left font-mono">
                  {fmt(line.closingBalance)}
                </td>
              </tr>
            ))}
            <tr className="bg-slate-50 font-bold">
              <td className="border p-2">الإجمالي</td>
              <td dir="ltr" className="border p-2 text-left font-mono">
                {fmt(statement.totalOpening)}
              </td>
              <td dir="ltr" className="border p-2 text-left font-mono">
                {fmt(statement.totalMovement)}
              </td>
              <td dir="ltr" className="border p-2 text-left font-mono">
                {fmt(statement.totalClosing)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div
          className={`rounded-xl px-3 py-2 text-xs font-bold ${
            statement.openingReconciled
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-800"
          }`}
        >
          <p>مطابقة أول المدة مع نهاية الفترة المقارنة</p>
          <p dir="ltr" className="mt-1 font-mono">
            {fmt(statement.totalOpening)} − {fmt(statement.priorPeriodClosing)} ={" "}
            {fmt(statement.openingPriorVariance)}
          </p>
        </div>
        <div
          className={`rounded-xl px-3 py-2 text-xs font-bold ${
            statement.closingReconciled
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-800"
          }`}
        >
          <p>مطابقة آخر المدة مع المركز المالي الحالي</p>
          <p dir="ltr" className="mt-1 font-mono">
            {fmt(statement.totalClosing)} − {fmt(statement.currentFinancialPosition)} ={" "}
            {fmt(statement.closingPositionVariance)}
          </p>
        </div>
      </div>
    </Card>
  );
}

const cashFlowRows = (lines: CashFlowLine[]) =>
  lines.map((line) => <Row key={line.id} name={line.name} amount={line.amount} />);

function CashFlowTab({
  statement,
  adjustments,
  onChange,
}: {
  statement: ReturnType<typeof cashFlowStatement>;
  adjustments: CashFlowAdjustment[];
  onChange: (adjustments: CashFlowAdjustment[]) => void;
}) {
  const patchAdjustment = (id: string, changes: Partial<CashFlowAdjustment>) =>
    onChange(
      adjustments.map((adjustment) =>
        adjustment.id === id ? { ...adjustment, ...changes } : adjustment,
      ),
    );
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Card
          title="قائمة التدفقات النقدية — الطريقة غير المباشرة"
          badge={statement.balanced ? "متصالحة مع النقد" : "مسودة تحتاج مراجعة"}
        >
          <SectionLabel text="التدفقات من الأنشطة التشغيلية" />
          <Row name="صافي ربح (خسارة) الفترة" amount={statement.netIncome} />
          <SectionLabel text="تسويات البنود غير النقدية" />
          {cashFlowRows(statement.nonCashAdjustments)}
          <Row name="إجمالي تسويات البنود غير النقدية" amount={statement.totalNonCashAdjustments} />
          <SectionLabel text="التغيرات في رأس المال العامل" />
          {cashFlowRows(statement.workingCapitalChanges)}
          <Row
            name="إجمالي التغيرات في رأس المال العامل"
            amount={statement.totalWorkingCapitalChanges}
          />
          <Row
            name="صافي النقد من الأنشطة التشغيلية"
            amount={statement.netOperatingCashFlow}
            strong
          />

          <SectionLabel text="التدفقات من الأنشطة الاستثمارية" />
          {cashFlowRows(statement.investingActivities)}
          <Row
            name="صافي النقد من الأنشطة الاستثمارية"
            amount={statement.netInvestingCashFlow}
            strong
          />

          <SectionLabel text="التدفقات من الأنشطة التمويلية" />
          {cashFlowRows(statement.financingActivities)}
          <Row
            name="صافي النقد من الأنشطة التمويلية"
            amount={statement.netFinancingCashFlow}
            strong
          />
          <Row name="صافي التغير في النقد وما في حكمه" amount={statement.netCashChange} strong />
        </Card>
      </div>
      <div className="space-y-4">
        <Card title="مطابقة النقد" badge={statement.balanced ? "متطابق" : "غير متطابق"}>
          <Row name="النقد أول الفترة" amount={statement.cashAtBeginning} />
          <Row name="صافي التغير المحتسب" amount={statement.netCashChange} />
          <Row name="النقد آخر الفترة" amount={statement.cashAtEnd} />
          <Row
            name="فرق المطابقة"
            amount={statement.reconciliationVariance}
            strong
            tone={statement.balanced ? "good" : "bad"}
          />
        </Card>
        <Card title="فحوص الاعتماد">
          {statement.issues.length ? (
            <div className="space-y-2">
              {statement.issues.map((issue) => (
                <p
                  key={issue}
                  className="rounded-lg bg-amber-50 p-3 text-xs font-semibold text-amber-900"
                >
                  {issue}
                </p>
              ))}
            </div>
          ) : (
            <p className="rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              تمت مطابقة القائمة مع حركة النقد، ولا توجد ملاحظات تصنيف مانعة.
            </p>
          )}
        </Card>
      </div>
      <div className="lg:col-span-3">
        <Card title="سجل تسويات التدفقات النقدية" badge={`${adjustments.length} تسوية يدوية`}>
          <p className="mb-3 text-xs leading-6 text-slate-600">
            استخدم موجب للتدفق الداخل أو الإضافة لصافي الربح، وسالب للتدفق الخارج. لا تعتمد التسوية
            في حالة القائمة إلا بعد إدخال مرجع المستند واعتماد المراجع.
          </p>
          {adjustments.length ? (
            <div className="space-y-2">
              {adjustments.map((adjustment, index) => (
                <div
                  key={adjustment.id}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-[220px_minmax(240px,1fr)_140px_minmax(220px,1fr)_120px_36px]"
                >
                  <label className="text-[11px] font-bold text-slate-600">
                    نوع التسوية
                    <select
                      value={adjustment.category}
                      onChange={(event) =>
                        patchAdjustment(adjustment.id, {
                          category: event.target.value as CashFlowAdjustment["category"],
                          reviewed: false,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
                    >
                      {Object.entries(CASH_FLOW_ADJUSTMENT_CATEGORIES).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-[11px] font-bold text-slate-600">
                    البيان
                    <input
                      value={adjustment.description}
                      onChange={(event) =>
                        patchAdjustment(adjustment.id, {
                          description: event.target.value,
                          reviewed: false,
                        })
                      }
                      placeholder="مثال: شراء آلات مدفوع نقداً"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-slate-600">
                    المبلغ
                    <span className="mt-1 block">
                      <AmountInput
                        value={adjustment.amount}
                        onChange={(amount) =>
                          patchAdjustment(adjustment.id, { amount, reviewed: false })
                        }
                      />
                    </span>
                  </label>
                  <label className="text-[11px] font-bold text-slate-600">
                    مرجع المستند
                    <input
                      value={adjustment.evidence}
                      onChange={(event) =>
                        patchAdjustment(adjustment.id, {
                          evidence: event.target.value,
                          reviewed: false,
                        })
                      }
                      placeholder="رقم القيد/كشف البنك/العقد"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
                    />
                  </label>
                  <label className="flex items-center gap-2 self-end rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={adjustment.reviewed}
                      onChange={(event) =>
                        patchAdjustment(adjustment.id, { reviewed: event.target.checked })
                      }
                    />
                    راجعها المختص
                  </label>
                  <button
                    type="button"
                    aria-label={`حذف تسوية التدفق ${index + 1}`}
                    onClick={() =>
                      onChange(adjustments.filter((item) => item.id !== adjustment.id))
                    }
                    className="self-end rounded-lg px-2 py-2 text-slate-400 hover:text-bad"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
              لا توجد تسويات يدوية. أضفها فقط للحركات التي لا يمكن اشتقاقها بدقة من ميزاني المراجعة
              الحالي والمقارن.
            </p>
          )}
          <button
            type="button"
            onClick={() => onChange([...adjustments, createCashFlowAdjustment()])}
            className="mt-3 rounded-lg border border-dashed border-brand/40 px-4 py-2 text-xs font-bold text-brand hover:bg-brand/5"
          >
            + إضافة تسوية تدفق
          </button>
        </Card>
      </div>
    </div>
  );
}

/* ---------- الإقرار الزكوي ---------- */

type InvestmentBooleanKey =
  | "investeeRegistered"
  | "investeeSubjectToZakat"
  | "zakatPaidSeparately"
  | "auditorCertified"
  | "minimumBaseApplied"
  | "fundOwnerZakatIncluded"
  | "whollyOwnedByZakatTaxpayers"
  | "unableCalculateZakat"
  | "unableAccessDetails"
  | "unableProvideAuditor";

function InvestmentChecks({
  details,
  checks,
  onChange,
}: {
  details: InvestmentDeductionDetails;
  checks: readonly (readonly [InvestmentBooleanKey, string])[];
  onChange: (changes: Partial<InvestmentDeductionDetails>) => void;
}) {
  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      {checks.map(([key, label]) => (
        <label
          key={key}
          className="flex items-start gap-2 rounded-lg border border-violet-100 bg-white p-2 text-xs"
        >
          <input
            type="checkbox"
            checked={details[key]}
            onChange={(event) => onChange({ [key]: event.target.checked })}
            className="mt-0.5"
          />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}

type SpecialAssetBooleanKey = Exclude<
  keyof SpecialAssetDeductionDetails,
  "carryingAmount" | "category"
>;

function specialAssetChecks(
  category: SpecialAssetDeductionDetails["category"],
): readonly (readonly [SpecialAssetBooleanKey, string])[] {
  const common = [["listedInStatements", "الأصل ظاهر في القوائم المالية"]] as const;
  const specific: Record<
    SpecialAssetDeductionDetails["category"],
    readonly (readonly [SpecialAssetBooleanKey, string])[]
  > = {
    biologicalAsset: [
      ["classifiedNonCurrent", "مصنف ضمن الأصول غير المتداولة"],
      ["heldForSale", "الأصل معد للبيع — يمنع الحسم عند التحديد"],
    ],
    spareParts: [["notForSale", "المواد أو قطع الغيار غير معدة للبيع"]],
    rawMaterials: [
      ["notForSale", "المواد الخام غير معدة للبيع بذاتها"],
      ["notPartOfFinalProduct", "ليست جزءاً من المنتج النهائي"],
    ],
    employeeHousing: [
      ["classifiedNonCurrent", "المساكن مصنفة أصلاً غير متداول"],
      ["employeeHousingPurpose", "الغرض منها توفير السكن للموظفين"],
    ],
    employeeHousingLoan: [
      ["interestFreeOrDeferredSale", "التمويل قرض حسن أو بيع آجل ضمن برنامج المساكن"],
      ["noFinancialProfitOrExtraFees", "دون أرباح مالية أو رسوم زائدة"],
      ["unitPriceNotAboveCost", "سعر الوحدة لا يتجاوز التكلفة الفعلية"],
      ["noEarlyTerminationExtras", "لا مبالغ إضافية بما فيها الإنهاء المبكر"],
    ],
    sukukBond: [
      ["heldForNonTrading", "الصك أو السند محتفظ به لغير المتاجرة"],
      ["issuerTreatsAsCapital", "المصدر يعامله كرأس مال زكوياً"],
      ["issuerDeclaration", "يوجد تصريح من المصدر بمستند تقبله الهيئة"],
    ],
    statutoryDeposit: [
      ["legallyRequiredDeposit", "الإيداع إلزامي لدى الجهة المختصة نظاماً"],
      ["noReturn", "لا يستحق المكلف أي عائد عليها"],
    ],
    deferredTaxAsset: [],
  };
  return [...common, ...specific[category]];
}

function SpecialAssetChecks({
  details,
  checks,
  onChange,
}: {
  details: SpecialAssetDeductionDetails;
  checks: readonly (readonly [SpecialAssetBooleanKey, string])[];
  onChange: (changes: Partial<SpecialAssetDeductionDetails>) => void;
}) {
  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      {checks.map(([key, label]) => (
        <label
          key={key}
          className="flex items-start gap-2 rounded-lg border border-teal-100 bg-white p-2 text-xs"
        >
          <input
            type="checkbox"
            checked={details[key]}
            onChange={(event) => onChange({ [key]: event.target.checked })}
            className="mt-0.5"
          />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}

type PartnerLoanDetails = Pick<
  LiabilityAdditionDetails,
  | "companyKind"
  | "auditedStatements"
  | "classifiedAsLiability"
  | "fixedRepaymentTerm"
  | "marketRateReturn"
  | "notSoleControl"
>;

function PartnerLoanFields({
  details,
  includeNotApplicable = false,
  onChange,
}: {
  details: PartnerLoanDetails;
  includeNotApplicable?: boolean;
  onChange: (changes: Partial<PartnerLoanDetails>) => void;
}) {
  return (
    <div className="mt-2">
      <label className="block text-xs font-semibold">
        نوع الشركة
        <select
          value={details.companyKind}
          onChange={(event) =>
            onChange({ companyKind: event.target.value as PartnerLoanDetails["companyKind"] })
          }
          className="mt-1 w-full rounded-lg border p-2"
        >
          {includeNotApplicable && <option value="notApplicable">غير محدد</option>}
          <option value="listed">شركة مدرجة في السوق المالية</option>
          <option value="unlisted">شركة أموال غير مدرجة أو شركة أشخاص</option>
          <option value="singleOwner">شركة شخص واحد أو مؤسسة فردية</option>
        </select>
      </label>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {(
          [
            ["auditedStatements", "قوائم مالية معتمدة من محاسب قانوني في المملكة"],
            ["classifiedAsLiability", "القرض مصنف ضمن الالتزامات"],
            ["fixedRepaymentTerm", "مدة السداد محددة في عقد التمويل"],
            ["marketRateReturn", "عائد التمويل متوافق مع سعر السوق"],
            ["notSoleControl", "المنشأة ليست تحت سيطرة تامة من جهة واحدة"],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-start gap-2 rounded-lg border border-purple-100 bg-white p-2 text-xs"
          >
            <input
              type="checkbox"
              checked={details[key]}
              onChange={(event) => onChange({ [key]: event.target.checked })}
              className="mt-0.5"
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function ProfileSelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="text-xs font-semibold text-slate-600">
      {label}
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 disabled:bg-slate-100"
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function ZakatTab({
  company,
  accounts,
  rows,
  onChange,
  profile,
  onProfileChange,
  certification,
  onCertificationChange,
}: {
  company: CompanyProfile;
  accounts: Account[];
  rows: ZakatWorkpaperRow[];
  onChange: (rows: ZakatWorkpaperRow[]) => void;
  profile: ZakatProfile;
  onProfileChange: (profile: ZakatProfile) => void;
  certification: ZakatCertification;
  onCertificationChange: (certification: ZakatCertification) => void;
}) {
  let paper: ReturnType<typeof zakatWorkpaper> | null = null;
  let error = "";
  try {
    paper = zakatWorkpaper(company, accounts, rows, profile, certification);
  } catch (cause) {
    error = (cause as Error).message;
  }
  const returnMapping = paper ? zakatReturnMappingReport(company, accounts, paper) : null;
  const patch = (id: string, changes: Partial<ZakatWorkpaperRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  const selectProfitType = (
    row: ZakatWorkpaperRow,
    profitType: keyof typeof ZAKAT_PROFIT_ADJUSTMENTS,
  ) => {
    onChange(
      rows.map((item) => {
        if (item.id !== row.id) return item;
        const {
          article60: _article60,
          article61: _article61,
          expenseAcceptance: _expenseAcceptance,
          article64: _article64,
          badDebt: _badDebt,
          fixedAssetDeduction: _fixedAssetDeduction,
          intangibleDeduction: _intangibleDeduction,
          investmentDeduction: _investmentDeduction,
          liabilityAddition: _liabilityAddition,
          provisionAddition: _provisionAddition,
          equityEquivalent: _equityEquivalent,
          equityTreatment: _equityTreatment,
          receivableDeduction: _receivableDeduction,
          specialAssetDeduction: _specialAssetDeduction,
          ...base
        } = item;
        return {
          ...base,
          profitType,
          amount:
            profitType === "unreportedRevenue" ||
            profitType === "overstatedExpense" ||
            profitType === "unsupportedExpense" ||
            profitType === "revaluation" ||
            profitType === "badDebtDisallowance"
              ? "0.00"
              : item.amount,
          ...(profitType === "unreportedRevenue" ? { article60: { ...EMPTY_ARTICLE_60 } } : {}),
          ...(profitType === "overstatedExpense" ? { article61: { ...EMPTY_ARTICLE_61 } } : {}),
          ...(profitType === "unsupportedExpense"
            ? { expenseAcceptance: { ...EMPTY_EXPENSE_ACCEPTANCE } }
            : {}),
          ...(profitType === "revaluation" ? { article64: { ...EMPTY_ARTICLE_64 } } : {}),
          ...(profitType === "badDebtDisallowance" ? { badDebt: { ...EMPTY_BAD_DEBT } } : {}),
          reviewed: false,
        };
      }),
    );
  };
  const updateArticle60 = (row: ZakatWorkpaperRow, changes: Partial<Article60Details>) => {
    const article60 = { ...(row.article60 ?? EMPTY_ARTICLE_60), ...changes };
    let amount = row.amount;
    try {
      amount = article60Calculation(article60).adjustment.toFixed(2);
    } catch {
      /* يبقى الإدخال الخام ظاهراً حتى يكتمل رقماً صالحاً */
    }
    patch(row.id, { article60, amount, reviewed: false });
  };
  const updateBadDebt = (row: ZakatWorkpaperRow, changes: Partial<BadDebtDetails>) => {
    const badDebt = { ...(row.badDebt ?? EMPTY_BAD_DEBT), ...changes };
    patch(row.id, { badDebt, amount: badDebt.debtAmount, reviewed: false });
  };
  const updateArticle61 = (row: ZakatWorkpaperRow, changes: Partial<Article61Details>) => {
    const article61 = { ...(row.article61 ?? EMPTY_ARTICLE_61), ...changes };
    let amount = row.amount;
    try {
      amount = article61Calculation(article61).adjustment.toFixed(2);
    } catch {
      /* يبقى الإدخال الخام ظاهراً حتى يكتمل رقماً صالحاً */
    }
    patch(row.id, { article61, amount, reviewed: false });
  };
  const updateExpenseAcceptance = (
    row: ZakatWorkpaperRow,
    changes: Partial<ExpenseAcceptanceDetails>,
  ) => {
    const expenseAcceptance = {
      ...(row.expenseAcceptance ?? EMPTY_EXPENSE_ACCEPTANCE),
      ...changes,
    };
    patch(row.id, {
      expenseAcceptance,
      amount: expenseAcceptance.expenseAmount,
      reviewed: false,
    });
  };
  const updateArticle64 = (row: ZakatWorkpaperRow, changes: Partial<Article64Details>) => {
    const article64 = { ...(row.article64 ?? EMPTY_ARTICLE_64), ...changes };
    let amount = row.amount;
    try {
      amount = article64Calculation(article64).adjustment.toFixed(2);
    } catch {
      /* يبقى الإدخال الخام ظاهراً حتى يكتمل رقماً صالحاً */
    }
    patch(row.id, { article64, amount, reviewed: false });
  };
  const updateFixedAssetDeduction = (
    row: ZakatWorkpaperRow,
    changes: Partial<FixedAssetDeductionDetails>,
  ) => {
    const fixedAssetDeduction = {
      ...(row.fixedAssetDeduction ?? EMPTY_FIXED_ASSET_DEDUCTION),
      ...changes,
    };
    patch(row.id, {
      fixedAssetDeduction,
      amount: fixedAssetDeduction.netBookValue,
      reviewed: false,
    });
  };
  const updateIntangibleDeduction = (
    row: ZakatWorkpaperRow,
    changes: Partial<IntangibleDeductionDetails>,
  ) => {
    const intangibleDeduction = {
      ...(row.intangibleDeduction ?? EMPTY_INTANGIBLE_DEDUCTION),
      ...changes,
    };
    patch(row.id, {
      intangibleDeduction,
      amount: intangibleDeduction.netBookValue,
      reviewed: false,
    });
  };
  const updateInvestmentDeduction = (
    row: ZakatWorkpaperRow,
    changes: Partial<InvestmentDeductionDetails>,
  ) => {
    const investmentDeduction = {
      ...(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION),
      ...changes,
    };
    patch(row.id, {
      investmentDeduction,
      amount: investmentDeduction.carryingAmount,
      reviewed: false,
    });
  };
  const updateLiabilityAddition = (
    row: ZakatWorkpaperRow,
    changes: Partial<LiabilityAdditionDetails>,
  ) => {
    const liabilityAddition = {
      ...(row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION),
      ...changes,
    };
    patch(row.id, {
      liabilityAddition,
      amount: liabilityAddition.closingBalance,
      reviewed: false,
    });
  };
  const updateProvisionAddition = (
    row: ZakatWorkpaperRow,
    changes: Partial<ProvisionAdditionDetails>,
  ) => {
    const provisionAddition = {
      ...(row.provisionAddition ?? EMPTY_PROVISION_ADDITION),
      ...changes,
    };
    patch(row.id, {
      provisionAddition,
      amount: provisionAddition.closingBalance,
      reviewed: false,
    });
  };
  const updateEquityEquivalent = (
    row: ZakatWorkpaperRow,
    changes: Partial<EquityEquivalentDetails>,
  ) => {
    const equityEquivalent = {
      ...(row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT),
      ...changes,
    };
    patch(row.id, {
      equityEquivalent,
      amount: equityEquivalent.closingBalance,
      reviewed: false,
    });
  };
  const updateEquityTreatment = (
    row: ZakatWorkpaperRow,
    changes: Partial<EquityTreatmentDetails>,
  ) => {
    const equityTreatment = {
      ...(row.equityTreatment ?? EMPTY_EQUITY_TREATMENT),
      ...changes,
    };
    patch(row.id, {
      equityTreatment,
      amount: equityTreatment.amount,
      reviewed: false,
    });
  };
  const updateReceivableDeduction = (
    row: ZakatWorkpaperRow,
    changes: Partial<ReceivableDeductionDetails>,
  ) => {
    const receivableDeduction = {
      ...(row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION),
      ...changes,
    };
    patch(row.id, {
      receivableDeduction,
      amount: receivableDeduction.carryingAmount,
      reviewed: false,
    });
  };
  const updateSpecialAssetDeduction = (
    row: ZakatWorkpaperRow,
    changes: Partial<SpecialAssetDeductionDetails>,
  ) => {
    const specialAssetDeduction = {
      ...(row.specialAssetDeduction ?? EMPTY_SPECIAL_ASSET_DEDUCTION),
      ...changes,
    };
    patch(row.id, {
      specialAssetDeduction,
      amount: specialAssetDeduction.carryingAmount,
      reviewed: false,
    });
  };
  const updateFinanceSource = (key: FinanceSourceField, value: string) =>
    onProfileChange({
      ...profile,
      financeActivity: {
        ...profile.financeActivity,
        sources: { ...profile.financeActivity.sources, [key]: value },
      },
    });
  const updateFinanceAsset = (key: FinanceNonZakatAssetField, value: string) =>
    onProfileChange({
      ...profile,
      financeActivity: {
        ...profile.financeActivity,
        nonZakatAssets: { ...profile.financeActivity.nonZakatAssets, [key]: value },
      },
    });
  const updateEstimatedActivity = (key: keyof EstimatedActivityDetails, value: string | boolean) =>
    onProfileChange({
      ...profile,
      estimatedActivity: { ...profile.estimatedActivity, [key]: value },
    });
  const certificationEntries: Array<[keyof typeof ZAKAT_CERTIFICATION_LABELS, string]> =
    profile.method === "estimated"
      ? [["workpaperComplete", ZAKAT_CERTIFICATION_LABELS.workpaperComplete]]
      : (Object.entries(ZAKAT_CERTIFICATION_LABELS) as Array<
          [keyof typeof ZAKAT_CERTIFICATION_LABELS, string]
        >);
  const updateConsolidatedMember = (id: string, changes: Partial<ConsolidatedGroupMember>) =>
    onProfileChange({
      ...profile,
      consolidatedFiling: {
        ...profile.consolidatedFiling,
        members: profile.consolidatedFiling.members.map((member) =>
          member.id === id ? { ...member, ...changes } : member,
        ),
      },
    });
  const updateConsolidatedElimination = (id: string, changes: Partial<ConsolidatedElimination>) =>
    onProfileChange({
      ...profile,
      consolidatedFiling: {
        ...profile.consolidatedFiling,
        eliminations: profile.consolidatedFiling.eliminations.map((elimination) =>
          elimination.id === id ? { ...elimination, ...changes } : elimination,
        ),
      },
    });
  const updateMergerParty = (id: string, changes: Partial<MergerParty>) =>
    onProfileChange({
      ...profile,
      mergerDetails: {
        ...profile.mergerDetails,
        parties: profile.mergerDetails.parties.map((party) =>
          party.id === id ? { ...party, ...changes } : party,
        ),
      },
    });
  return (
    <div className="space-y-4">
      <Card title="نطاق المكلف والفترة" badge="يحدد مسار القواعد">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <ProfileSelect
            label="طريقة المحاسبة"
            value={profile.method}
            onChange={(value) => {
              const method = value as ZakatProfile["method"];
              onProfileChange({
                ...profile,
                method,
                activity: method === "estimated" ? "standard" : profile.activity,
              });
            }}
            options={[
              ["accounts", "مكلف حسابات"],
              ["estimated", "مكلف تقديري"],
            ]}
          />
          <ProfileSelect
            label="نوع النشاط"
            value={profile.activity}
            disabled={profile.method === "estimated"}
            onChange={(value) =>
              onProfileChange({ ...profile, activity: value as ZakatProfile["activity"] })
            }
            options={[
              ["standard", "نشاط عام"],
              ["finance", "نشاط تمويل"],
            ]}
          />
          <ProfileSelect
            label="الملكية"
            value={profile.ownership}
            onChange={(value) =>
              onProfileChange({ ...profile, ownership: value as ZakatProfile["ownership"] })
            }
            options={[
              ["fullZakat", "زكوية بالكامل"],
              ["mixed", "مختلطة"],
            ]}
          />
          <ProfileSelect
            label="نوع الإقرار"
            value={profile.filing}
            onChange={(value) => {
              const filing = value as ZakatProfile["filing"];
              const needsMembers =
                filing === "consolidated" && profile.consolidatedFiling.members.length === 0;
              onProfileChange({
                ...profile,
                filing,
                consolidatedFiling: needsMembers
                  ? {
                      ...DEFAULT_CONSOLIDATED_FILING,
                      members: [
                        {
                          id: uid(),
                          name: company.name,
                          registrationNumber: company.crNumber,
                          jurisdiction: "saudi",
                          role: "parent",
                          directOwnershipPercent: "0.0000",
                          indirectGroupOwnershipPercent: "0.0000",
                          financeActivity: profile.activity === "finance",
                          informationReturnConfirmed: false,
                        },
                        {
                          id: uid(),
                          name: "",
                          registrationNumber: "",
                          jurisdiction: "saudi",
                          role: "subsidiary",
                          directOwnershipPercent: "100.0000",
                          indirectGroupOwnershipPercent: "0.0000",
                          financeActivity: false,
                          informationReturnConfirmed: false,
                        },
                      ],
                      eliminations: [],
                    }
                  : profile.consolidatedFiling,
              });
            }}
            options={[
              ["standalone", "مستقل"],
              ["consolidated", "موحد"],
            ]}
          />
          <ProfileSelect
            label="أساس السنة"
            value={profile.yearBasis}
            disabled={profile.method === "estimated"}
            onChange={(value) =>
              onProfileChange({ ...profile, yearBasis: value as ZakatProfile["yearBasis"] })
            }
            options={[
              ["gregorian", "ميلادية/مختلفة عن الهجرية"],
              ["hijri", "هجرية"],
            ]}
          />
          <ProfileSelect
            label="حالة الفترة"
            value={profile.periodKind}
            onChange={(value) => {
              const periodKind = value as ZakatProfile["periodKind"];
              const needsParties =
                periodKind === "merger" && profile.mergerDetails.parties.length === 0;
              onProfileChange({
                ...profile,
                periodKind,
                mergerDetails: needsParties
                  ? {
                      ...DEFAULT_MERGER_DETAILS,
                      effectiveDate: company.periodStart,
                      parties: [
                        {
                          id: uid(),
                          name: company.name,
                          registrationNumber: company.crNumber,
                          role: "predecessor",
                          lastFiledReturnDate: "",
                        },
                        {
                          id: uid(),
                          name: "",
                          registrationNumber: "",
                          role: "predecessor",
                          lastFiledReturnDate: "",
                        },
                      ],
                    }
                  : profile.mergerDetails,
              });
            }}
            options={[
              ["normal", "عادية"],
              ["first", "أول نشاط"],
              ["final", "نهاية النشاط"],
              ["merger", "اندماج"],
            ]}
          />
        </div>
        {profile.ownership === "mixed" && (
          <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
            <div className="mb-3">
              <p className="text-sm font-bold text-indigo-950">فصل الملكية المختلطة</p>
              <p className="mt-1 text-xs text-slate-600">
                تُستخدم النسبة الزكوية لتحديد حصة الوعاء الخاضعة للزكاة فقط؛ ولا تمثل الحصة الأخرى
                وعاء ضريبة الدخل.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold">
                نسبة الملكية الخاضعة للزكاة (%)
                <input
                  inputMode="decimal"
                  dir="ltr"
                  value={profile.zakatOwnershipPercent}
                  onChange={(event) =>
                    onProfileChange({ ...profile, zakatOwnershipPercent: event.target.value })
                  }
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
              <label className="text-xs font-semibold">
                نسبة الملكية الخاضعة لضريبة الدخل (%)
                <input
                  inputMode="decimal"
                  dir="ltr"
                  value={profile.incomeTaxOwnershipPercent}
                  onChange={(event) =>
                    onProfileChange({ ...profile, incomeTaxOwnershipPercent: event.target.value })
                  }
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
              <label className="text-xs font-semibold sm:col-span-2 lg:col-span-1">
                مرجع الملكية وتاريخها
                <input
                  value={profile.ownershipEvidence}
                  onChange={(event) =>
                    onProfileChange({ ...profile, ownershipEvidence: event.target.value })
                  }
                  className="mt-1 w-full rounded-lg border p-2"
                  placeholder="عقد التأسيس/سجل المساهمين في نهاية الفترة"
                />
              </label>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["ownershipRegisterVerified", "تم التحقق من سجل المساهمين في نهاية الفترة"],
                  ["indirectOwnershipReviewed", "تمت مراجعة الملكية المباشرة وغير المباشرة"],
                  [
                    "listedMarketExceptionReviewed",
                    "تمت مراجعة استثناء أسهم التداول لغير السعوديين في الشركات المدرجة",
                  ],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-start gap-2 rounded-lg border bg-white p-2 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={profile[key]}
                    onChange={(event) =>
                      onProfileChange({ ...profile, [key]: event.target.checked })
                    }
                    className="mt-0.5"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {(() => {
              const assessment = ownershipAssessment(profile);
              return (
                <p
                  className={`mt-3 text-xs font-semibold ${assessment.accepted ? "text-emerald-700" : "text-amber-800"}`}
                >
                  {assessment.accepted
                    ? `النسب مكتملة: زكاة ${assessment.zakatPercent.toFixed(4)}% · ضريبة دخل ${assessment.incomeTaxPercent.toFixed(4)}%`
                    : assessment.failedConditions.join(" · ")}
                </p>
              );
            })()}
          </div>
        )}
        {profile.periodKind === "merger" && (
          <div className="mt-4 space-y-4 rounded-xl border border-cyan-200 bg-cyan-50/40 p-4">
            <div>
              <p className="text-sm font-bold text-cyan-950">معالجة الاندماج — المادة 14</p>
              <p className="mt-1 text-xs text-slate-600">
                يحدد نوع العملية ما إذا كانت الفترة تحتسب سنة أو سنتين كاملتين، أو تتبع السنة
                المالية للمكلف المستحوذ.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <ProfileSelect
                label="نوع الاندماج"
                value={profile.mergerDetails.transactionType}
                onChange={(value) => {
                  const transactionType = value as "newEntity" | "acquisition";
                  onProfileChange({
                    ...profile,
                    mergerDetails: {
                      ...profile.mergerDetails,
                      transactionType,
                      parties: profile.mergerDetails.parties.map((party, index) => ({
                        ...party,
                        role:
                          transactionType === "acquisition" && index === 0
                            ? "acquirer"
                            : "predecessor",
                        lastFiledReturnDate:
                          transactionType === "acquisition" && index === 0
                            ? party.lastFiledReturnDate
                            : "",
                      })),
                    },
                  });
                }}
                options={[
                  ["newEntity", "كيان جديد"],
                  ["acquisition", "استحواذ مكلف على آخر"],
                ]}
              />
              <label className="text-xs font-semibold">
                تاريخ نفاذ الاندماج
                <input
                  type="date"
                  dir="ltr"
                  value={profile.mergerDetails.effectiveDate}
                  onChange={(event) =>
                    onProfileChange({
                      ...profile,
                      mergerDetails: {
                        ...profile.mergerDetails,
                        effectiveDate: event.target.value,
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
              <label className="text-xs font-semibold">
                مرجع قرار/عقد الاندماج
                <input
                  value={profile.mergerDetails.legalReference}
                  onChange={(event) =>
                    onProfileChange({
                      ...profile,
                      mergerDetails: {
                        ...profile.mergerDetails,
                        legalReference: event.target.value,
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border p-2"
                  placeholder="رقم القرار وتاريخه أو شهادة النفاذ"
                />
              </label>
            </div>
            <div className="space-y-2">
              {profile.mergerDetails.parties.map((party, index) => (
                <div
                  key={party.id}
                  className="grid gap-2 rounded-lg border bg-white p-3 sm:grid-cols-2 lg:grid-cols-5"
                >
                  <label className="text-xs font-semibold">
                    اسم الطرف
                    <input
                      value={party.name}
                      onChange={(event) =>
                        updateMergerParty(party.id, { name: event.target.value })
                      }
                      className="mt-1 w-full rounded-lg border p-2"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    السجل/التسجيل
                    <input
                      dir="ltr"
                      value={party.registrationNumber}
                      onChange={(event) =>
                        updateMergerParty(party.id, { registrationNumber: event.target.value })
                      }
                      className="mt-1 w-full rounded-lg border p-2"
                    />
                  </label>
                  <ProfileSelect
                    label="الدور"
                    value={party.role}
                    disabled={profile.mergerDetails.transactionType === "newEntity"}
                    onChange={(value) =>
                      updateMergerParty(party.id, {
                        role: value as MergerParty["role"],
                        lastFiledReturnDate: value === "acquirer" ? party.lastFiledReturnDate : "",
                      })
                    }
                    options={[
                      ["acquirer", "مكلف مستحوذ"],
                      ["predecessor", "مكلف مندمج/سابق"],
                    ]}
                  />
                  <label className="text-xs font-semibold">
                    آخر إقرار للمستحوذ
                    <input
                      type="date"
                      dir="ltr"
                      disabled={party.role !== "acquirer"}
                      value={party.lastFiledReturnDate}
                      onChange={(event) =>
                        updateMergerParty(party.id, { lastFiledReturnDate: event.target.value })
                      }
                      className="mt-1 w-full rounded-lg border p-2 disabled:bg-slate-100"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={profile.mergerDetails.parties.length <= 2}
                    onClick={() =>
                      onProfileChange({
                        ...profile,
                        mergerDetails: {
                          ...profile.mergerDetails,
                          parties: profile.mergerDetails.parties.filter(
                            (item) => item.id !== party.id,
                          ),
                        },
                      })
                    }
                    className="self-end rounded-lg border px-3 py-2 text-xs text-rose-700 disabled:opacity-40"
                  >
                    حذف الطرف {index + 1}
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onProfileChange({
                    ...profile,
                    mergerDetails: {
                      ...profile.mergerDetails,
                      parties: [
                        ...profile.mergerDetails.parties,
                        {
                          id: uid(),
                          name: "",
                          registrationNumber: "",
                          role: "predecessor",
                          lastFiledReturnDate: "",
                        },
                      ],
                    },
                  })
                }
                className="rounded-lg border border-cyan-300 bg-white px-3 py-2 text-xs font-bold text-cyan-900"
              >
                إضافة طرف اندماج
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ["newEntityDocumentsVerified", "تم التحقق من نشأة الكيان الجديد ومستندات النفاذ"],
                  ["fiscalYearVerified", "تم التحقق من السنة المالية للكيان الجديد"],
                  ["lastReturnVerified", "تم التحقق من آخر إقرار للمكلف المستحوذ"],
                  ["balancesTransferredAndReconciled", "تمت مطابقة الأرصدة المنقولة والإقفالات"],
                  ["ownershipAtYearEndReviewed", "تمت مراجعة الملكية في نهاية الفترة"],
                ] as const
              ).map(([key, label]) => {
                const disabled =
                  (key === "lastReturnVerified" &&
                    profile.mergerDetails.transactionType !== "acquisition") ||
                  ((key === "newEntityDocumentsVerified" || key === "fiscalYearVerified") &&
                    profile.mergerDetails.transactionType !== "newEntity");
                return (
                  <label
                    key={key}
                    className="flex items-start gap-2 rounded-lg border bg-white p-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={disabled ? false : profile.mergerDetails[key]}
                      onChange={(event) =>
                        onProfileChange({
                          ...profile,
                          mergerDetails: {
                            ...profile.mergerDetails,
                            [key]: event.target.checked,
                          },
                        })
                      }
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
            {paper && (
              <p
                className={`rounded-lg p-3 text-xs font-semibold ${paper.merger.accepted ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}
              >
                {paper.merger.accepted
                  ? `المعالجة مكتملة مبدئياً: ${paper.merger.statutoryYears} سنة نظامية، ومعدل ${(paper.merger.effectiveRate * 100).toFixed(6)}%.`
                  : paper.merger.failedConditions.join(" · ")}
              </p>
            )}
          </div>
        )}
        {profile.filing === "consolidated" && (
          <div className="mt-4 space-y-4 rounded-xl border border-violet-200 bg-violet-50/40 p-4">
            <div>
              <p className="text-sm font-bold text-violet-950">الإقرار الزكوي الموحد — المادة 16</p>
              <p className="mt-1 text-xs text-slate-600">
                لا تُدرج إلا الشركات المملوكة بالكامل. سجل الاستبعادات أدناه للتدقيق، ويفترض أن
                ميزان المراجعة المستورد موحد ويعكس قيود الاستبعاد فعلياً.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <ProfileSelect
                label="هيكل المجموعة"
                value={profile.consolidatedFiling.structure}
                onChange={(value) => {
                  const structure = value as "holding" | "samePartners";
                  onProfileChange({
                    ...profile,
                    consolidatedFiling: {
                      ...profile.consolidatedFiling,
                      structure,
                      members: profile.consolidatedFiling.members.map((member, index) => ({
                        ...member,
                        role:
                          structure === "holding"
                            ? index === 0
                              ? "parent"
                              : "subsidiary"
                            : "peer",
                        directOwnershipPercent:
                          structure === "holding" && index > 0 ? "100.0000" : "0.0000",
                        indirectGroupOwnershipPercent: "0.0000",
                      })),
                    },
                  });
                }}
                options={[
                  ["holding", "شركة قابضة وشركات تابعة"],
                  ["samePartners", "شركات مملوكة للشركاء أنفسهم"],
                ]}
              />
              <label className="text-xs font-semibold">
                مرجع هيكل الملكية والقوائم الموحدة
                <input
                  value={profile.consolidatedFiling.evidence}
                  onChange={(event) =>
                    onProfileChange({
                      ...profile,
                      consolidatedFiling: {
                        ...profile.consolidatedFiling,
                        evidence: event.target.value,
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border p-2"
                  placeholder="عقود التأسيس، سجل الملكية، القوائم الموحدة وقرار التوحيد"
                />
              </label>
            </div>
            <div className="space-y-3">
              {profile.consolidatedFiling.members.map((member, index) => (
                <div key={member.id} className="rounded-lg border border-violet-200 bg-white p-3">
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="text-xs font-semibold">
                      اسم الشركة
                      <input
                        value={member.name}
                        onChange={(event) =>
                          updateConsolidatedMember(member.id, { name: event.target.value })
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                      />
                    </label>
                    <label className="text-xs font-semibold">
                      السجل التجاري/رقم التسجيل
                      <input
                        value={member.registrationNumber}
                        onChange={(event) =>
                          updateConsolidatedMember(member.id, {
                            registrationNumber: event.target.value,
                          })
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                      />
                    </label>
                    <ProfileSelect
                      label="الدولة"
                      value={member.jurisdiction}
                      onChange={(value) =>
                        updateConsolidatedMember(member.id, {
                          jurisdiction: value as ConsolidatedGroupMember["jurisdiction"],
                        })
                      }
                      options={[
                        ["saudi", "داخل المملكة"],
                        ["foreign", "خارج المملكة"],
                      ]}
                    />
                    <ProfileSelect
                      label="الدور"
                      value={member.role}
                      disabled={profile.consolidatedFiling.structure === "samePartners"}
                      onChange={(value) =>
                        updateConsolidatedMember(member.id, {
                          role: value as ConsolidatedGroupMember["role"],
                        })
                      }
                      options={[
                        ["parent", "قابضة"],
                        ["subsidiary", "تابعة"],
                        ["peer", "مملوكة للشركاء أنفسهم"],
                      ]}
                    />
                    {profile.consolidatedFiling.structure === "holding" &&
                      member.role === "subsidiary" && (
                        <>
                          <label className="text-xs font-semibold">
                            ملكية القابضة المباشرة (%)
                            <input
                              inputMode="decimal"
                              dir="ltr"
                              value={member.directOwnershipPercent}
                              onChange={(event) =>
                                updateConsolidatedMember(member.id, {
                                  directOwnershipPercent: event.target.value,
                                })
                              }
                              className="mt-1 w-full rounded-lg border p-2"
                            />
                          </label>
                          <label className="text-xs font-semibold">
                            ملكية شركات المجموعة غير المباشرة (%)
                            <input
                              inputMode="decimal"
                              dir="ltr"
                              value={member.indirectGroupOwnershipPercent}
                              onChange={(event) =>
                                updateConsolidatedMember(member.id, {
                                  indirectGroupOwnershipPercent: event.target.value,
                                })
                              }
                              className="mt-1 w-full rounded-lg border p-2"
                            />
                          </label>
                        </>
                      )}
                    <label className="flex items-start gap-2 rounded-lg border p-2 text-xs">
                      <input
                        type="checkbox"
                        checked={member.financeActivity}
                        onChange={(event) =>
                          updateConsolidatedMember(member.id, {
                            financeActivity: event.target.checked,
                          })
                        }
                      />
                      شركة تمارس نشاط تمويل
                    </label>
                    {member.role !== "parent" && (
                      <label className="flex items-start gap-2 rounded-lg border p-2 text-xs">
                        <input
                          type="checkbox"
                          checked={member.informationReturnConfirmed}
                          onChange={(event) =>
                            updateConsolidatedMember(member.id, {
                              informationReturnConfirmed: event.target.checked,
                            })
                          }
                        />
                        تأكيد إقرار المعلومات المنفصل
                      </label>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onProfileChange({
                        ...profile,
                        consolidatedFiling: {
                          ...profile.consolidatedFiling,
                          members: profile.consolidatedFiling.members.filter(
                            (item) => item.id !== member.id,
                          ),
                          eliminations: profile.consolidatedFiling.eliminations.filter(
                            (item) =>
                              item.debitMemberId !== member.id && item.creditMemberId !== member.id,
                          ),
                        },
                      })
                    }
                    className="mt-2 text-xs font-semibold text-red-700"
                  >
                    حذف الشركة {index + 1}
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onProfileChange({
                    ...profile,
                    consolidatedFiling: {
                      ...profile.consolidatedFiling,
                      members: [
                        ...profile.consolidatedFiling.members,
                        {
                          id: uid(),
                          name: "",
                          registrationNumber: "",
                          jurisdiction: "saudi",
                          role:
                            profile.consolidatedFiling.structure === "holding"
                              ? "subsidiary"
                              : "peer",
                          directOwnershipPercent:
                            profile.consolidatedFiling.structure === "holding"
                              ? "100.0000"
                              : "0.0000",
                          indirectGroupOwnershipPercent: "0.0000",
                          financeActivity: false,
                          informationReturnConfirmed: false,
                        },
                      ],
                    },
                  })
                }
                className="rounded-lg border border-violet-300 px-4 py-2 text-xs font-bold"
              >
                + إضافة شركة للمجموعة
              </button>
            </div>
            <div className="space-y-3">
              <p className="text-xs font-bold text-violet-950">سجل قيود الاستبعاد البينية</p>
              {profile.consolidatedFiling.eliminations.map((elimination, index) => (
                <div key={elimination.id} className="rounded-lg border bg-white p-3">
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    <ProfileSelect
                      label="نوع الاستبعاد"
                      value={elimination.category}
                      onChange={(value) =>
                        updateConsolidatedElimination(elimination.id, {
                          category: value as ConsolidatedElimination["category"],
                        })
                      }
                      options={Object.entries(CONSOLIDATED_ELIMINATION_CATEGORIES)}
                    />
                    {(
                      [
                        ["debitMemberId", "الطرف المدين"],
                        ["creditMemberId", "الطرف الدائن"],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="text-xs font-semibold">
                        {label}
                        <select
                          value={elimination[key]}
                          onChange={(event) =>
                            updateConsolidatedElimination(elimination.id, {
                              [key]: event.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border p-2"
                        >
                          <option value="">اختر الشركة</option>
                          {profile.consolidatedFiling.members.map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.name || member.registrationNumber || "شركة غير مسماة"}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                    <label className="text-xs font-semibold">
                      المبلغ
                      <input
                        inputMode="decimal"
                        dir="ltr"
                        value={elimination.amount}
                        onChange={(event) =>
                          updateConsolidatedElimination(elimination.id, {
                            amount: event.target.value,
                            reviewed: false,
                          })
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                      />
                    </label>
                    <label className="text-xs font-semibold">
                      مرجع المطابقة
                      <input
                        value={elimination.evidence}
                        onChange={(event) =>
                          updateConsolidatedElimination(elimination.id, {
                            evidence: event.target.value,
                            reviewed: false,
                          })
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                      />
                    </label>
                    <label className="flex items-center gap-2 rounded-lg border p-2 text-xs">
                      <input
                        type="checkbox"
                        checked={elimination.reviewed}
                        onChange={(event) =>
                          updateConsolidatedElimination(elimination.id, {
                            reviewed: event.target.checked,
                          })
                        }
                      />
                      تمت مطابقة واعتماد القيد
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onProfileChange({
                        ...profile,
                        consolidatedFiling: {
                          ...profile.consolidatedFiling,
                          eliminations: profile.consolidatedFiling.eliminations.filter(
                            (item) => item.id !== elimination.id,
                          ),
                        },
                      })
                    }
                    className="mt-2 text-xs font-semibold text-red-700"
                  >
                    حذف الاستبعاد {index + 1}
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={profile.consolidatedFiling.members.length < 2}
                onClick={() => {
                  const [first, second] = profile.consolidatedFiling.members;
                  if (!first || !second) return;
                  onProfileChange({
                    ...profile,
                    consolidatedFiling: {
                      ...profile.consolidatedFiling,
                      eliminations: [
                        ...profile.consolidatedFiling.eliminations,
                        {
                          id: uid(),
                          category: "receivablePayable",
                          debitMemberId: first.id,
                          creditMemberId: second.id,
                          amount: "0.00",
                          evidence: "",
                          reviewed: false,
                        },
                      ],
                    },
                  });
                }}
                className="rounded-lg border border-violet-300 px-4 py-2 text-xs font-bold disabled:opacity-50"
              >
                + إضافة قيد استبعاد
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ["samePartnersOwnershipConfirmed", "جميع الشركات مملوكة بالكامل للشركاء أنفسهم"],
                  [
                    "consolidatedStatementsConfirmed",
                    "القوائم أو الميزان الموحد يعكس قيود الاستبعاد",
                  ],
                  ["periodsAligned", "تمت مطابقة الفترات والسياسات المستخدمة في التوحيد"],
                  [
                    "intercompanyBalancesEliminated",
                    "استُبعدت الأرصدة والمعاملات والأرباح البينية",
                  ],
                  ["relatedPartyPricingReviewed", "تمت مراجعة تعليمات تسعير المعاملات"],
                  ["financeTreatmentReviewed", "تمت مراجعة حكم شركات أنشطة التمويل داخل المجموعة"],
                  [
                    "noWithdrawalWithoutApprovalConfirmed",
                    "لن يتم العدول عن التوحيد دون موافقة الهيئة",
                  ],
                ] as const
              )
                .filter(
                  ([key]) =>
                    key !== "samePartnersOwnershipConfirmed" ||
                    profile.consolidatedFiling.structure === "samePartners",
                )
                .map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-start gap-2 rounded-lg border bg-white p-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={profile.consolidatedFiling[key]}
                      onChange={(event) =>
                        onProfileChange({
                          ...profile,
                          consolidatedFiling: {
                            ...profile.consolidatedFiling,
                            [key]: event.target.checked,
                          },
                        })
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
            </div>
            {paper && (
              <p
                className={`rounded-lg p-3 text-xs font-semibold ${paper.consolidatedFiling.accepted ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}
              >
                {paper.consolidatedFiling.accepted
                  ? `المجموعة مؤهلة مبدئياً: ${paper.consolidatedFiling.memberCount} شركات، و${paper.consolidatedFiling.eliminationCount} قيود استبعاد موثقة.`
                  : paper.consolidatedFiling.failedConditions.join(" · ")}
              </p>
            )}
          </div>
        )}
        {profile.method === "estimated" && (
          <div className="mt-4 space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <div>
              <p className="text-sm font-bold text-amber-950">
                محرك المكلف التقديري — المواد 82–91
              </p>
              <p className="mt-1 text-xs text-slate-600">
                تُعتمد المبيعات من بيانات القيمة المضافة والتصرفات العقارية، وعند عدم وجود مبيعات
                قيمة مضافة يستخدم النظام أعلى معيار من مؤشرات المادة 89.
              </p>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold text-amber-950">
                المبيعات المفصح عنها — المادة 89/2
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    ["vatTaxableSales", "مبيعات قيمة مضافة خاضعة"],
                    ["vatZeroRatedSales", "مبيعات خاضعة لنسبة الصفر"],
                    ["vatExemptSales", "مبيعات معفاة من القيمة المضافة"],
                    ["rettEconomicSales", "تصرفات عقارية لأنشطة اقتصادية"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-xs font-semibold">
                    {label}
                    <input
                      inputMode="decimal"
                      dir="ltr"
                      value={profile.estimatedActivity[key]}
                      onChange={(event) => updateEstimatedActivity(key, event.target.value)}
                      className="mt-1 w-full rounded-lg border p-2"
                    />
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold text-amber-950">
                معايير التقدير عند عدم وجود مبيعات قيمة مضافة — المادة 89/3
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    ["averageEmployees", "متوسط عدد الموظفين"],
                    ["imports", "قيمة الاستيرادات"],
                    ["vatPurchases", "مشتريات ضريبة القيمة المضافة"],
                    ["pointOfSaleSales", "مبيعات نقاط البيع"],
                    ["etimadSales", "مبيعات منصة اعتماد"],
                    ["exportSales", "مبيعات التصدير"],
                    ["privateContractSales", "مبيعات العقود الأهلية"],
                    ["authorityAssessedSales", "مبيعات معتمدة/معدلة من الهيئة"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-xs font-semibold">
                    {label}
                    <input
                      inputMode="decimal"
                      dir="ltr"
                      value={profile.estimatedActivity[key]}
                      onChange={(event) => updateEstimatedActivity(key, event.target.value)}
                      className="mt-1 w-full rounded-lg border p-2"
                    />
                  </label>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold">
                رأس المال في السجلات أو التراخيص
                <input
                  inputMode="decimal"
                  dir="ltr"
                  value={profile.estimatedActivity.registeredCapital}
                  onChange={(event) =>
                    updateEstimatedActivity("registeredCapital", event.target.value)
                  }
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
              <label className="text-xs font-semibold">
                الزكاة التي يختار المكلف زيادتها إليها — المادة 90
                <input
                  inputMode="decimal"
                  dir="ltr"
                  value={profile.estimatedActivity.voluntaryZakat}
                  onChange={(event) =>
                    updateEstimatedActivity("voluntaryZakat", event.target.value)
                  }
                  className="mt-1 w-full rounded-lg border p-2"
                />
              </label>
              <label className="text-xs font-semibold">
                مرجع الإقرارات والسجلات ومصادر البيانات
                <input
                  value={profile.estimatedActivity.evidence}
                  onChange={(event) => updateEstimatedActivity("evidence", event.target.value)}
                  className="mt-1 w-full rounded-lg border p-2"
                  placeholder="إقرارات VAT/RETT، التأمينات، الجمارك، السجل التجاري"
                />
              </label>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["sourceDataReviewed", "تمت مراجعة مصادر المبيعات والإقرارات المرتبطة"],
                  ["capitalVerified", "تم التحقق من رأس المال في السجلات والتراخيص"],
                  ["authorityAdjustmentsReviewed", "تمت مراجعة ربوط وتعديلات الهيئة النهائية"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-start gap-2 rounded-lg border bg-white p-2 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={profile.estimatedActivity[key]}
                    onChange={(event) => updateEstimatedActivity(key, event.target.checked)}
                    className="mt-0.5"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {paper && (
              <div className="rounded-lg border border-amber-200 bg-white p-3 text-xs">
                <p className="mb-2 font-bold text-amber-950">
                  معيار المبيعات المختار:{" "}
                  {ESTIMATED_SALES_BASIS_LABELS[paper.estimatedActivity.salesBasis]}
                </p>
                <Row name="المبيعات المعتمدة" amount={paper.estimatedActivity.selectedSales} />
                <Row name="الوعاء وفق المعادلة" amount={paper.estimatedActivity.formulaBase} />
                <Row name="رأس المال المسجل" amount={paper.estimatedActivity.registeredCapital} />
                <Row name="الوعاء النهائي" amount={paper.estimatedActivity.finalBase} strong />
              </div>
            )}
          </div>
        )}
        {profile.method === "accounts" && profile.activity === "finance" && (
          <div className="mt-4 space-y-4 rounded-xl border border-cyan-200 bg-cyan-50/40 p-4">
            <div>
              <p className="text-sm font-bold text-cyan-950">محرك أنشطة التمويل — المواد 66–72</p>
              <p className="mt-1 text-xs text-slate-600">
                حقوق الملكية تؤخذ تلقائياً من القوائم، وأدخل بقية مصادر الأموال والأصول غير الزكوية
                بالقيم الصافية في نهاية الفترة.
              </p>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold text-cyan-950">مصادر الأموال — المادة 68</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(Object.keys(FINANCE_SOURCE_FIELDS) as FinanceSourceField[]).map((key) => (
                  <label key={key} className="text-xs font-semibold">
                    {FINANCE_SOURCE_FIELDS[key]}
                    <input
                      inputMode="decimal"
                      dir="ltr"
                      value={profile.financeActivity.sources[key]}
                      onChange={(event) => updateFinanceSource(key, event.target.value)}
                      className="mt-1 w-full rounded-lg border p-2"
                    />
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold text-cyan-950">
                الأصول غير الزكوية والمزكاة — المادة 70
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(Object.keys(FINANCE_NON_ZAKAT_ASSET_FIELDS) as FinanceNonZakatAssetField[]).map(
                  (key) => (
                    <label key={key} className="text-xs font-semibold">
                      {FINANCE_NON_ZAKAT_ASSET_FIELDS[key]}
                      <input
                        inputMode="decimal"
                        dir="ltr"
                        value={profile.financeActivity.nonZakatAssets[key]}
                        onChange={(event) => updateFinanceAsset(key, event.target.value)}
                        className="mt-1 w-full rounded-lg border p-2"
                      />
                    </label>
                  ),
                )}
              </div>
            </div>
            <label className="block text-xs font-semibold">
              مرجع القوائم المدققة وجداول التصنيف
              <input
                value={profile.financeActivity.evidence}
                onChange={(event) =>
                  onProfileChange({
                    ...profile,
                    financeActivity: { ...profile.financeActivity, evidence: event.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border p-2"
                placeholder="القوائم المدققة وجدول المواد 68 و70"
              />
            </label>
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["auditedNetValuesConfirmed", "القيم صافية ومطابقة للقوائم المالية المدققة"],
                  ["sourceEligibilityReviewed", "تمت مراجعة أهلية مصادر الأموال وفق المادة 68"],
                  ["assetEligibilityReviewed", "تمت مراجعة أهلية الأصول وفق المادة 70"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-start gap-2 rounded-lg border bg-white p-2 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={profile.financeActivity[key]}
                    onChange={(event) =>
                      onProfileChange({
                        ...profile,
                        financeActivity: {
                          ...profile.financeActivity,
                          [key]: event.target.checked,
                        },
                      })
                    }
                    className="mt-0.5"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {paper && (
              <div className="rounded-lg border border-cyan-200 bg-white p-3 text-xs">
                <Row name="إجمالي مصادر الأموال" amount={paper.financeActivity.sourcesOfFunds} />
                <Row name="إجمالي الأصول" amount={paper.financeActivity.totalAssets} />
                <Row
                  name="الأصول غير الزكوية والمزكاة"
                  amount={paper.financeActivity.nonZakatAssets}
                />
                <Row name="الأصول الزكوية" amount={paper.financeActivity.zakatAssets} />
                <Row name="الوعاء قبل الحدود" amount={paper.financeActivity.rawBase} strong />
              </div>
            )}
          </div>
        )}
        {paper && !paper.scope.supported && (
          <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-800">
            هذا المسار غير مدعوم للاحتساب حالياً. {paper.scope.blockers.join(" · ")}
            {paper.scope.finalShortPeriodNotSubject
              ? ` · الفترة النهائية القصيرة لا تخضع وفق ${profile.method === "estimated" ? "المادة 85" : "المادة 15/4"}.`
              : paper.scope.firstShortEstimatedPeriodNotSubject
                ? " · الفترة الأولى القصيرة لمكلف التقديري لا تخضع وفق المادة 85."
                : ""}
          </div>
        )}
      </Card>
      <Card title="اعتماد ورقة الزكاة" badge="بوابة إلزامية قبل إظهار المستحق">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">
            اسم المراجع المسؤول
            <input
              value={certification.reviewerName}
              onChange={(event) =>
                onCertificationChange({ ...certification, reviewerName: event.target.value })
              }
              className="mt-1 w-full rounded-lg border p-2"
              placeholder="الاسم الكامل"
            />
          </label>
          <label className="text-xs font-semibold">
            تاريخ المراجعة
            <input
              type="date"
              value={certification.reviewedAt}
              onChange={(event) =>
                onCertificationChange({ ...certification, reviewedAt: event.target.value })
              }
              className="mt-1 w-full rounded-lg border p-2"
            />
          </label>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {certificationEntries.map(([key, label]) => (
            <label
              key={key}
              className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs font-semibold"
            >
              <input
                type="checkbox"
                checked={certification[key]}
                onChange={(event) =>
                  onCertificationChange({ ...certification, [key]: event.target.checked })
                }
                className="mt-0.5"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
        {paper && !paper.readiness.ready && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            الاعتماد غير مكتمل:{" "}
            {paper.readiness.missingApprovals.join(" · ") || "توجد ملاحظات مانعة"}
          </p>
        )}
      </Card>
      <Card
        title="ورقة عمل الزكاة"
        badge={paper?.readiness.ready ? "اعتماد داخلي مكتمل" : "مسودة غير معتمدة"}
      >
        <p className="mb-3 text-sm text-slate-600">
          تسجل البنود مع الحساب ومرجع المستند والمادة. الأرقام أدناه جمع حسابي قبل شروط الحسم وتنسيب
          الالتزامات وتعديل الربح وحدود الوعاء؛ لا تمثل وعاءً نظامياً أو مبلغاً مستحقاً.
        </p>
        <p className="mb-3 text-xs text-slate-500">
          مرجع التصنيف:{" "}
          <a
            href="https://zatca.gov.sa/ar/RulesRegulations/Taxes/Pages/ZakatRegulations.aspx"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            اللائحة التنفيذية لجباية الزكاة 1445هـ
          </a>
          . فترة القوائم: {company.periodStart} إلى {company.periodEnd}
          {paper
            ? ` (${paper.days} يوماً، نسبة الفترة ${(paper.rate * 100).toLocaleString("ar-SA", {
                minimumFractionDigits: 4,
                maximumFractionDigits: 6,
              })}%)`
            : ""}
          .
        </p>
        {profile.method === "estimated" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            هذا المسار يستخدم بيانات المبيعات ورأس المال ومعايير التقدير وفق المواد 82–91. بنود
            الإضافات والحسميات الخاصة بمكلف الحسابات لا تدخل في معادلته.
          </div>
        ) : profile.activity === "finance" ? (
          <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs text-cyan-900">
            هذا المسار يستخدم مدخلات أنشطة التمويل أعلاه وفق المواد 67–70. بنود الإضافات والحسميات
            العامة لا تدخل في معادلته.
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {rows.map((row, index) => (
                <div key={row.id} className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    <label className="text-xs font-semibold">
                      التصنيف والمادة
                      <select
                        value={row.rule}
                        onChange={(e) => {
                          const rule = e.target.value as ZakatWorkpaperRow["rule"];
                          const positiveAmount = parseAmount(row.amount) < 0 ? "0.00" : row.amount;
                          onChange(
                            rows.map((item) => {
                              if (item.id !== row.id) return item;
                              const {
                                profitType: _profitType,
                                article60: _article60,
                                article61: _article61,
                                expenseAcceptance: _expenseAcceptance,
                                article64: _article64,
                                badDebt: _badDebt,
                                fixedAssetDeduction: _fixedAssetDeduction,
                                intangibleDeduction: _intangibleDeduction,
                                investmentDeduction: _investmentDeduction,
                                liabilityAddition: _liabilityAddition,
                                provisionAddition: _provisionAddition,
                                equityEquivalent: _equityEquivalent,
                                equityTreatment: _equityTreatment,
                                receivableDeduction: _receivableDeduction,
                                specialAssetDeduction: _specialAssetDeduction,
                                ...base
                              } = item;
                              const next = {
                                ...base,
                                rule,
                                amount: positiveAmount,
                                reviewed: false,
                              };
                              if (rule === "profit")
                                return {
                                  ...next,
                                  profitType: "unsupportedExpense" as const,
                                  expenseAcceptance: {
                                    ...EMPTY_EXPENSE_ACCEPTANCE,
                                    expenseAmount: positiveAmount,
                                  },
                                };
                              if (rule === "fixedAsset")
                                return {
                                  ...next,
                                  fixedAssetDeduction: {
                                    ...EMPTY_FIXED_ASSET_DEDUCTION,
                                    netBookValue: positiveAmount,
                                  },
                                };
                              if (rule === "intangible")
                                return {
                                  ...next,
                                  intangibleDeduction: {
                                    ...EMPTY_INTANGIBLE_DEDUCTION,
                                    netBookValue: positiveAmount,
                                  },
                                };
                              if (rule === "investment")
                                return {
                                  ...next,
                                  investmentDeduction: {
                                    ...EMPTY_INVESTMENT_DEDUCTION,
                                    carryingAmount: positiveAmount,
                                  },
                                };
                              if (rule === "liability")
                                return {
                                  ...next,
                                  liabilityAddition: {
                                    ...EMPTY_LIABILITY_ADDITION,
                                    closingBalance: positiveAmount,
                                  },
                                };
                              if (rule === "provision")
                                return {
                                  ...next,
                                  provisionAddition: {
                                    ...EMPTY_PROVISION_ADDITION,
                                    closingBalance: positiveAmount,
                                  },
                                };
                              if (rule === "equityEquivalent")
                                return {
                                  ...next,
                                  equityEquivalent: {
                                    ...EMPTY_EQUITY_EQUIVALENT,
                                    closingBalance: positiveAmount,
                                  },
                                };
                              if (rule === "equityTreatment")
                                return {
                                  ...next,
                                  equityTreatment: {
                                    ...EMPTY_EQUITY_TREATMENT,
                                    amount: positiveAmount,
                                  },
                                };
                              if (rule === "receivable")
                                return {
                                  ...next,
                                  receivableDeduction: {
                                    ...EMPTY_RECEIVABLE_DEDUCTION,
                                    carryingAmount: positiveAmount,
                                  },
                                };
                              if (rule === "specialAsset")
                                return {
                                  ...next,
                                  specialAssetDeduction: {
                                    ...EMPTY_SPECIAL_ASSET_DEDUCTION,
                                    carryingAmount: positiveAmount,
                                  },
                                };
                              return next;
                            }),
                          );
                        }}
                        className="mt-1 w-full rounded-lg border p-2"
                      >
                        {Object.entries(ZAKAT_RULES).map(([key, rule]) => (
                          <option key={key} value={key}>
                            {rule.label} (مادة {rule.article})
                          </option>
                        ))}
                      </select>
                    </label>
                    {row.rule === "profit" && (
                      <label className="text-xs font-semibold">
                        نوع تسوية الربح
                        <select
                          value={row.profitType ?? "legacy"}
                          onChange={(event) => {
                            const profitType = event.target
                              .value as keyof typeof ZAKAT_PROFIT_ADJUSTMENTS;
                            selectProfitType(row, profitType);
                          }}
                          className="mt-1 w-full rounded-lg border p-2"
                        >
                          {Object.entries(ZAKAT_PROFIT_ADJUSTMENTS).map(([key, adjustment]) => (
                            <option key={key} value={key} disabled={key === "legacy"}>
                              {adjustment.label} (مادة {adjustment.article})
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="text-xs font-semibold">
                      المبلغ (ر.س)
                      <input
                        inputMode="decimal"
                        dir="ltr"
                        value={row.amount}
                        readOnly={
                          row.rule === "fixedAsset" ||
                          row.rule === "intangible" ||
                          row.rule === "investment" ||
                          row.rule === "liability" ||
                          row.rule === "provision" ||
                          row.rule === "equityEquivalent" ||
                          row.rule === "equityTreatment" ||
                          row.rule === "receivable" ||
                          row.rule === "specialAsset" ||
                          row.profitType === "unreportedRevenue" ||
                          row.profitType === "overstatedExpense" ||
                          row.profitType === "unsupportedExpense" ||
                          row.profitType === "revaluation" ||
                          row.profitType === "badDebtDisallowance"
                        }
                        onChange={(e) => {
                          try {
                            const amount = parseAmount(e.target.value);
                            const signed =
                              row.rule === "profit" &&
                              ZAKAT_PROFIT_ADJUSTMENTS[row.profitType ?? "legacy"].sign ===
                                "signed";
                            if (signed || amount >= 0)
                              patch(row.id, { amount: e.target.value, reviewed: false });
                          } catch {
                            /* إدخال غير صالح */
                          }
                        }}
                        className="mt-1 w-full rounded-lg border p-2 read-only:bg-slate-100"
                      />
                    </label>
                    <label className="text-xs font-semibold">
                      حساب المصدر
                      <select
                        value={row.accountId}
                        onChange={(e) => {
                          const accountId = e.target.value;
                          const sourceAccount = accounts.find(
                            (account) => account.id === accountId,
                          );
                          patch(row.id, {
                            accountId,
                            allocationId: sourceAccount?.allocations?.[0]?.id ?? "",
                            reviewed: false,
                          });
                        }}
                        className="mt-1 w-full rounded-lg border p-2"
                      >
                        <option value="">اختر حساباً</option>
                        {accounts.map((account) => (
                          <option key={account.id} value={account.id}>
                            {account.name || account.id} —{" "}
                            {account.allocations?.length
                              ? `موزع على ${account.allocations.length} أجزاء`
                              : ZAKAT_ACCOUNT_CLASSIFICATIONS[account.zakatClass ?? "unclassified"]
                                  .label}
                          </option>
                        ))}
                      </select>
                    </label>
                    {(accounts.find((account) => account.id === row.accountId)?.allocations
                      ?.length ?? 0) > 0 && (
                      <label className="text-xs font-semibold">
                        جزء التوزيع المصدر
                        <select
                          value={row.allocationId ?? ""}
                          onChange={(event) =>
                            patch(row.id, {
                              allocationId: event.target.value,
                              reviewed: false,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-indigo-200 bg-indigo-50 p-2"
                        >
                          <option value="">اختر الجزء المحدد</option>
                          {(
                            accounts.find((account) => account.id === row.accountId)?.allocations ??
                            []
                          ).map((allocation) => (
                            <option key={allocation.id} value={allocation.id}>
                              {allocation.label || "جزء غير مسمى"} — {allocation.amount} ر.س —{" "}
                              {ZAKAT_ACCOUNT_CLASSIFICATIONS[allocation.zakatClass].label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="text-xs font-semibold">
                      مرجع المستند وسبب المعالجة
                      <input
                        value={row.evidence}
                        onChange={(e) =>
                          patch(row.id, { evidence: e.target.value, reviewed: false })
                        }
                        className="mt-1 w-full rounded-lg border p-2"
                        placeholder="رقم المستند أو التسوية"
                      />
                    </label>
                  </div>
                  {row.profitType === "unreportedRevenue" && (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <p className="text-xs font-bold text-amber-900">
                        حاسبة المادة 60 — يثبت المبلغ تلقائياً على الأعلى بين هامش مجمل الربح و15%
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        {(
                          [
                            ["declaredRevenue", "الإيراد المصرح به"],
                            ["verifiedRevenue", "الإيراد المثبت بالمعلومات"],
                            ["declaredGrossProfit", "مجمل الربح المصرح به"],
                          ] as const
                        ).map(([key, label]) => (
                          <label key={key} className="text-xs font-semibold">
                            {label} (ر.س)
                            <input
                              inputMode="decimal"
                              dir="ltr"
                              value={(row.article60 ?? EMPTY_ARTICLE_60)[key]}
                              onChange={(event) =>
                                updateArticle60(row, { [key]: event.target.value })
                              }
                              className="mt-1 w-full rounded-lg border p-2"
                            />
                          </label>
                        ))}
                      </div>
                      {safeArticle60(row.article60) ? (
                        <p className="mt-2 text-xs text-amber-900">
                          فرق الإيراد: {fmt(safeArticle60(row.article60)!.difference)} ر.س · بهامش
                          مجمل الربح:{" "}
                          {safeArticle60(row.article60)!.grossMarginAdjustment === null
                            ? "غير قابل للاحتساب"
                            : `${fmt(safeArticle60(row.article60)!.grossMarginAdjustment!)} ر.س`}{" "}
                          · حد 15%: {fmt(safeArticle60(row.article60)!.minimumAdjustment)} ر.س ·
                          المعتمد: {fmt(safeArticle60(row.article60)!.adjustment)} ر.س
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-red-700">أكمل القيم بصيغة رقمية صحيحة.</p>
                      )}
                    </div>
                  )}
                  {row.profitType === "overstatedExpense" && (
                    <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-3">
                      <p className="text-xs font-bold text-orange-900">
                        حاسبة المادة 61 — يضاف الفرق فقط عندما يتجاوز المصروف المصرح به المعلومات
                        المثبتة
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {(
                          [
                            ["declaredExpense", "المصروف المصرح به"],
                            ["verifiedExpense", "المصروف المثبت بالمعلومات"],
                          ] as const
                        ).map(([key, label]) => (
                          <label key={key} className="text-xs font-semibold">
                            {label} (ر.س)
                            <input
                              inputMode="decimal"
                              dir="ltr"
                              value={(row.article61 ?? EMPTY_ARTICLE_61)[key]}
                              onChange={(event) =>
                                updateArticle61(row, { [key]: event.target.value })
                              }
                              className="mt-1 w-full rounded-lg border p-2"
                            />
                          </label>
                        ))}
                      </div>
                      {safeArticle61(row.article61) ? (
                        <p className="mt-2 text-xs text-orange-900">
                          فرق المصروفات المضاف: {fmt(safeArticle61(row.article61)!.adjustment)} ر.س
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-red-700">أكمل القيم بصيغة رقمية صحيحة.</p>
                      )}
                    </div>
                  )}
                  {row.profitType === "unsupportedExpense" && (
                    <div className="mt-3 rounded-lg border border-yellow-200 bg-yellow-50 p-3">
                      <p className="text-xs font-bold text-yellow-900">
                        فحص المادتين 62 و63 — يسجل البند إضافة فقط عند عدم استيفاء شروط القبول
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          قيمة المصروف المفحوص (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={
                              (row.expenseAcceptance ?? EMPTY_EXPENSE_ACCEPTANCE).expenseAmount
                            }
                            onChange={(event) =>
                              updateExpenseAcceptance(row, { expenseAmount: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          فئة المصروف
                          <select
                            value={(row.expenseAcceptance ?? EMPTY_EXPENSE_ACCEPTANCE).category}
                            onChange={(event) =>
                              updateExpenseAcceptance(row, {
                                category: event.target
                                  .value as ExpenseAcceptanceDetails["category"],
                                categoryConditionsVerified: false,
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(EXPENSE_CATEGORIES).map(([key, category]) => (
                              <option key={key} value={key}>
                                {category.label} (مادة {category.article})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {(
                          [
                            ["actual", "المصروف فعلي"],
                            ["activityRelated", "مرتبط بنشاط المكلف"],
                            ["documented", "مثبت بمستند تقبله الهيئة"],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-start gap-2 rounded-lg border border-yellow-100 bg-white p-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={(row.expenseAcceptance ?? EMPTY_EXPENSE_ACCEPTANCE)[key]}
                              onChange={(event) =>
                                updateExpenseAcceptance(row, { [key]: event.target.checked })
                              }
                              className="mt-0.5"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                        {EXPENSE_CATEGORIES[
                          (row.expenseAcceptance ?? EMPTY_EXPENSE_ACCEPTANCE).category
                        ].special && (
                          <label className="flex items-start gap-2 rounded-lg border border-yellow-100 bg-white p-2 text-xs">
                            <input
                              type="checkbox"
                              checked={
                                (row.expenseAcceptance ?? EMPTY_EXPENSE_ACCEPTANCE)
                                  .categoryConditionsVerified
                              }
                              onChange={(event) =>
                                updateExpenseAcceptance(row, {
                                  categoryConditionsVerified: event.target.checked,
                                })
                              }
                              className="mt-0.5"
                            />
                            <span>تحققت الشروط النظامية الخاصة بهذه الفئة ومستنداتها</span>
                          </label>
                        )}
                      </div>
                      {safeExpenseAcceptance(row.expenseAcceptance) && (
                        <p className="mt-2 text-xs text-yellow-900">
                          النتيجة:{" "}
                          {safeExpenseAcceptance(row.expenseAcceptance)!.accepted
                            ? "مصروف مقبول"
                            : "إضافة زكوية"}
                          {safeExpenseAcceptance(row.expenseAcceptance)!.failedConditions.length
                            ? ` · غير مستوفى: ${safeExpenseAcceptance(row.expenseAcceptance)!.failedConditions.join("، ")}`
                            : ""}
                        </p>
                      )}
                    </div>
                  )}
                  {row.profitType === "revaluation" && (
                    <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3">
                      <p className="text-xs font-bold text-indigo-900">
                        حاسبة المادة 64 — تقارن القيمة المسجلة بالقيمة الحقيقية المثبتة
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        <label className="text-xs font-semibold">
                          نوع البند
                          <select
                            value={(row.article64 ?? EMPTY_ARTICLE_64).itemKind}
                            onChange={(event) =>
                              updateArticle64(row, {
                                itemKind: event.target.value as Article64Details["itemKind"],
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            <option value="revenue">إيراد</option>
                            <option value="expense">مصروف</option>
                          </select>
                        </label>
                        {(
                          [
                            ["recordedAmount", "القيمة المسجلة"],
                            ["trueAmount", "القيمة الحقيقية"],
                          ] as const
                        ).map(([key, label]) => (
                          <label key={key} className="text-xs font-semibold">
                            {label} (ر.س)
                            <input
                              inputMode="decimal"
                              dir="ltr"
                              value={(row.article64 ?? EMPTY_ARTICLE_64)[key]}
                              onChange={(event) =>
                                updateArticle64(row, { [key]: event.target.value })
                              }
                              className="mt-1 w-full rounded-lg border p-2"
                            />
                          </label>
                        ))}
                      </div>
                      <label className="mt-2 block text-xs font-semibold">
                        أساس تحديد القيمة الحقيقية والمستند المؤيد
                        <input
                          value={(row.article64 ?? EMPTY_ARTICLE_64).valuationBasis}
                          onChange={(event) =>
                            updateArticle64(row, { valuationBasis: event.target.value })
                          }
                          className="mt-1 w-full rounded-lg border p-2"
                          placeholder="مثال: عقد، فاتورة، تقييم مستقل أو مطابقة خارجية"
                        />
                      </label>
                      {safeArticle64(row.article64) ? (
                        <p className="mt-2 text-xs text-indigo-900">
                          فرق إعادة التقييم: {fmt(safeArticle64(row.article64)!.adjustment)} ر.س ·{" "}
                          {safeArticle64(row.article64)!.adjustment > 0
                            ? "زيادة في صافي الربح المعدل"
                            : safeArticle64(row.article64)!.adjustment < 0
                              ? "تخفيض في صافي الربح المعدل"
                              : "لا توجد تسوية"}
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-red-700">أكمل القيم بصيغة رقمية صحيحة.</p>
                      )}
                    </div>
                  )}
                  {row.profitType === "badDebtDisallowance" && (
                    <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3">
                      <p className="text-xs font-bold text-rose-900">
                        قائمة تحقق المادة 65 — يسجل البند إضافة فقط عند عدم استيفاء شروط القبول
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          قيمة الدين المعدوم (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={(row.badDebt ?? EMPTY_BAD_DEBT).debtAmount}
                            onChange={(event) =>
                              updateBadDebt(row, { debtAmount: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          إيرادات السنة (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={(row.badDebt ?? EMPTY_BAD_DEBT).annualRevenue}
                            onChange={(event) =>
                              updateBadDebt(row, { annualRevenue: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {(
                          [
                            ["auditorCertificate", "شهادة محاسب قانوني تؤكد قرار صاحب الصلاحية"],
                            ["revenueRecognized", "سبق الاعتراف بالإيراد في سنة استحقاقه"],
                            ["businessRelated", "الدين ناتج عن ممارسة النشاط"],
                            ["notRelatedParty", "المدين ليس جهة مرتبطة"],
                            ["finalInsolvencyJudgment", "حكم نهائي بإفلاس المدين أو إعساره"],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-start gap-2 rounded-lg border border-rose-100 bg-white p-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={(row.badDebt ?? EMPTY_BAD_DEBT)[key]}
                              onChange={(event) =>
                                updateBadDebt(row, { [key]: event.target.checked })
                              }
                              className="mt-0.5"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                      {safeBadDebt(row.badDebt) && (
                        <p className="mt-2 text-xs text-rose-900">
                          حد 1%:{" "}
                          {safeBadDebt(row.badDebt)!.withinOnePercent ? "متحقق" : "غير متحقق"} ·
                          حالة شهادة المحاسب:{" "}
                          {safeBadDebt(row.badDebt)!.certificateSatisfied
                            ? "مستوفاة/معفاة"
                            : "مطلوبة"}{" "}
                          · النتيجة:{" "}
                          {safeBadDebt(row.badDebt)!.accepted ? "مصروف مقبول" : "إضافة زكوية"}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "liability" && (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <p className="text-xs font-bold text-amber-900">
                        فحص إضافة الالتزام — المادتان 29 و30
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          رصيد آخر المدة (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={
                              (row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION).closingBalance
                            }
                            onChange={(event) =>
                              updateLiabilityAddition(row, { closingBalance: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          نوع الالتزام
                          <select
                            value={(row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION).category}
                            onChange={(event) =>
                              updateLiabilityAddition(row, {
                                category: event.target
                                  .value as LiabilityAdditionDetails["category"],
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(LIABILITY_CATEGORIES).map(([key, category]) => (
                              <option key={key} value={key}>
                                {category.label} (مادة {category.article})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {(row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION).category ===
                        "currentLiabilityExcess" && (
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {(
                            [
                              ["currentAssets", "إجمالي الأصول المتداولة"],
                              ["currentLiabilities", "إجمالي الالتزامات المتداولة"],
                            ] as const
                          ).map(([key, label]) => (
                            <label key={key} className="text-xs font-semibold">
                              {label} (ر.س)
                              <input
                                inputMode="decimal"
                                dir="ltr"
                                value={(row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION)[key]}
                                onChange={(event) =>
                                  updateLiabilityAddition(row, { [key]: event.target.value })
                                }
                                className="mt-1 w-full rounded-lg border p-2"
                              />
                            </label>
                          ))}
                        </div>
                      )}
                      {(row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION).category ===
                        "renewedCurrentDebt" && (
                        <label className="mt-2 flex items-start gap-2 rounded-lg border border-amber-100 bg-white p-2 text-xs">
                          <input
                            type="checkbox"
                            checked={
                              (row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION)
                                .renewedSameCreditorPurpose
                            }
                            onChange={(event) =>
                              updateLiabilityAddition(row, {
                                renewedSameCreditorPurpose: event.target.checked,
                              })
                            }
                            className="mt-0.5"
                          />
                          <span>جُدد أو أعيدت جدولته مع الدائن نفسه وللغرض ذاته</span>
                        </label>
                      )}
                      {(row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION).category ===
                        "partnerLoan" && (
                        <PartnerLoanFields
                          details={row.liabilityAddition ?? EMPTY_LIABILITY_ADDITION}
                          includeNotApplicable
                          onChange={(changes) => updateLiabilityAddition(row, changes)}
                        />
                      )}
                      {safeLiabilityAddition(row.liabilityAddition) && (
                        <p className="mt-2 text-xs text-amber-900">
                          النتيجة:{" "}
                          {safeLiabilityAddition(row.liabilityAddition)!.accepted
                            ? "إضافة مؤهلة قبل تنسيب المادة 25"
                            : `غير مؤهلة: ${safeLiabilityAddition(row.liabilityAddition)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "provision" && (
                    <div className="mt-3 rounded-lg border border-fuchsia-200 bg-fuchsia-50 p-3">
                      <p className="text-xs font-bold text-fuchsia-900">
                        فحص معاملة المخصص كحقوق ملكية — المادة 24
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          رصيد آخر المدة (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={
                              (row.provisionAddition ?? EMPTY_PROVISION_ADDITION).closingBalance
                            }
                            onChange={(event) =>
                              updateProvisionAddition(row, { closingBalance: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          نوع المخصص
                          <select
                            value={(row.provisionAddition ?? EMPTY_PROVISION_ADDITION).category}
                            onChange={(event) =>
                              updateProvisionAddition(row, {
                                category: event.target
                                  .value as ProvisionAdditionDetails["category"],
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(PROVISION_CATEGORIES).map(([key, category]) => (
                              <option key={key} value={key}>
                                {category.label} (مادة {category.article})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {safeProvisionAddition(row.provisionAddition) && (
                        <p className="mt-2 text-xs text-fuchsia-900">
                          النتيجة:{" "}
                          {safeProvisionAddition(row.provisionAddition)!.accepted
                            ? "يعامل كحقوق ملكية"
                            : `يعامل كالتزام غير متداول: ${safeProvisionAddition(row.provisionAddition)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "equityEquivalent" && (
                    <div className="mt-3 rounded-lg border border-purple-200 bg-purple-50 p-3">
                      <p className="text-xs font-bold text-purple-900">
                        فحص البند في حكم حقوق الملكية — المواد 28 و30 و36
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          رصيد آخر المدة (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={(row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT).closingBalance}
                            onChange={(event) =>
                              updateEquityEquivalent(row, { closingBalance: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          نوع البند
                          <select
                            value={(row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT).category}
                            onChange={(event) =>
                              updateEquityEquivalent(row, {
                                category: event.target.value as EquityEquivalentDetails["category"],
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(EQUITY_EQUIVALENT_CATEGORIES).map(([key, category]) => (
                              <option key={key} value={key}>
                                {category.label} (مادة {category.article})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {(row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT).category ===
                        "partnerLoan" && (
                        <PartnerLoanFields
                          details={row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT}
                          onChange={(changes) =>
                            updateEquityEquivalent(row, changes as Partial<EquityEquivalentDetails>)
                          }
                        />
                      )}
                      {(row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT).category ===
                        "pendingDistribution" && (
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {(
                            [
                              ["authorityDistributionDecision", "صدر قرار صاحب الصلاحية بالتوزيع"],
                              [
                                "depositedDuringYear",
                                "أودعت الأرباح في حسابات المساهمين خلال العام",
                              ],
                            ] as const
                          ).map(([key, label]) => (
                            <label
                              key={key}
                              className="flex items-start gap-2 rounded-lg border border-purple-100 bg-white p-2 text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={(row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT)[key]}
                                onChange={(event) =>
                                  updateEquityEquivalent(row, { [key]: event.target.checked })
                                }
                                className="mt-0.5"
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                      {(row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT).category ===
                        "otherReclassified" && (
                        <label className="mt-2 block text-xs font-semibold">
                          أساس إعادة التصنيف
                          <input
                            value={
                              (row.equityEquivalent ?? EMPTY_EQUITY_EQUIVALENT).classificationBasis
                            }
                            onChange={(event) =>
                              updateEquityEquivalent(row, {
                                classificationBasis: event.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                            placeholder="طبيعة البند والمعيار أو المستند المؤيد"
                          />
                        </label>
                      )}
                      {safeEquityEquivalent(row.equityEquivalent) && (
                        <p className="mt-2 text-xs text-purple-900">
                          النتيجة:{" "}
                          {safeEquityEquivalent(row.equityEquivalent)!.accepted
                            ? "يعامل كحقوق ملكية"
                            : `غير مؤهل: ${safeEquityEquivalent(row.equityEquivalent)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "equityTreatment" && (
                    <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3">
                      <p className="text-xs font-bold text-indigo-900">
                        فحص معالجة حقوق الملكية — المواد 37–41
                      </p>
                      <p className="mt-1 text-[11px] text-indigo-700">
                        هذا فحص تصنيف ولا يضيف أو يحسم المبلغ مرة أخرى من الوعاء.
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          قيمة البند (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={(row.equityTreatment ?? EMPTY_EQUITY_TREATMENT).amount}
                            onChange={(event) =>
                              updateEquityTreatment(row, { amount: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          المعالجة النظامية
                          <select
                            value={(row.equityTreatment ?? EMPTY_EQUITY_TREATMENT).category}
                            onChange={(event) =>
                              updateEquityTreatment(row, {
                                category: event.target.value as EquityTreatmentDetails["category"],
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(EQUITY_TREATMENT_CATEGORIES).map(([key, category]) => (
                              <option key={key} value={key}>
                                {category.label} (مادة {category.article})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {((row.equityTreatment ?? EMPTY_EQUITY_TREATMENT).category ===
                        "distributedProfit"
                          ? [
                              ["authorityDecision", "صدر قرار التوزيع من صاحب الصلاحية"],
                              ["paidDuringYear", "تم التوزيع فعلياً خلال العام"],
                              ["noTaxAvoidancePurpose", "التوزيع ليس بقصد تخفيض الوعاء"],
                            ]
                          : (row.equityTreatment ?? EMPTY_EQUITY_TREATMENT).category ===
                              "realizedUnrealizedProfit"
                            ? [["includedInEquity", "الأرباح مدرجة ضمن حقوق الملكية"]]
                            : (row.equityTreatment ?? EMPTY_EQUITY_TREATMENT).category ===
                                "employeeShareProgram"
                              ? [
                                  ["classifiedInEquity", "أسهم الخزينة مخفضة لحقوق الملكية"],
                                  [
                                    "extraordinaryAssemblyApproved",
                                    "موافقة الجمعية غير العادية على الشراء والغرض",
                                  ],
                                  [
                                    "approvedEmployeePolicy",
                                    "سياسة أو لائحة معتمدة لبرنامج أسهم الموظفين",
                                  ],
                                ]
                              : [["classifiedInEquity", "البند ظاهر مخفضاً ضمن حقوق الملكية"]]
                        ).map(([rawKey, label]) => {
                          const key = rawKey as Exclude<
                            keyof EquityTreatmentDetails,
                            "amount" | "category"
                          >;
                          return (
                            <label
                              key={key}
                              className="flex items-start gap-2 rounded-lg border border-indigo-100 bg-white p-2 text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={(row.equityTreatment ?? EMPTY_EQUITY_TREATMENT)[key]}
                                onChange={(event) =>
                                  updateEquityTreatment(row, { [key]: event.target.checked })
                                }
                                className="mt-0.5"
                              />
                              <span>{label}</span>
                            </label>
                          );
                        })}
                      </div>
                      {safeEquityTreatment(row.equityTreatment) && (
                        <p className="mt-2 text-xs text-indigo-900">
                          النتيجة:{" "}
                          {safeEquityTreatment(row.equityTreatment)!.accepted
                            ? "المعالجة متوافقة"
                            : `غير مكتملة: ${safeEquityTreatment(row.equityTreatment)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "receivable" && (
                    <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3">
                      <p className="text-xs font-bold text-sky-900">
                        فحص حسم الرصيد المدين — المواد 31–35
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          القيمة الدفترية (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={
                              (row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION).carryingAmount
                            }
                            onChange={(event) =>
                              updateReceivableDeduction(row, { carryingAmount: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          نوع الرصيد
                          <select
                            value={(row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION).category}
                            onChange={(event) =>
                              updateReceivableDeduction(row, {
                                category: event.target
                                  .value as ReceivableDeductionDetails["category"],
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(RECEIVABLE_CATEGORIES).map(([key, category]) => (
                              <option key={key} value={key}>
                                {category.label} (مادة {category.article})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <label className="mt-2 flex items-start gap-2 rounded-lg border border-sky-100 bg-white p-2 text-xs">
                        <input
                          type="checkbox"
                          checked={
                            (row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION).noOffsetApplied
                          }
                          onChange={(event) =>
                            updateReceivableDeduction(row, {
                              noOffsetApplied: event.target.checked,
                            })
                          }
                          className="mt-0.5"
                        />
                        <span>لم تجر مقاصة مع رصيد دائن ولو كان الطرف نفسه — المادة 34</span>
                      </label>
                      {(row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION).category ===
                        "partnerLoan" && (
                        <div className="mt-2">
                          <label className="block text-xs font-semibold">
                            نوع الجهة المدينة
                            <select
                              value={
                                (row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION).borrowerKind
                              }
                              onChange={(event) =>
                                updateReceivableDeduction(row, {
                                  borrowerKind: event.target
                                    .value as ReceivableDeductionDetails["borrowerKind"],
                                })
                              }
                              className="mt-1 w-full rounded-lg border p-2"
                            >
                              <option value="notApplicable">غير محدد</option>
                              <option value="listed">شركة مدرجة</option>
                              <option value="unlisted">شركة غير مدرجة أو شركة أشخاص</option>
                              <option value="singleOwner">شركة شخص واحد أو مؤسسة فردية</option>
                            </select>
                          </label>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {(
                              [
                                ["borrowerSubjectToZakat", "المدين خاضع لجباية الزكاة لدى الهيئة"],
                                ["borrowerFinancialStatements", "توجد قوائم مالية للجهة الممنوحة"],
                                ["repaymentTermUnspecified", "مدة السداد غير محددة في العقد"],
                                ["returnNotMarketRate", "العائد غير متوافق مع سعر السوق"],
                                ["taxpayerFullControl", "الجهة الممنوحة تحت السيطرة التامة للمكلف"],
                                ["borrowerRegistered", "المدين مسجل لدى الهيئة"],
                              ] as const
                            ).map(([key, label]) => (
                              <label
                                key={key}
                                className="flex items-start gap-2 rounded-lg border border-sky-100 bg-white p-2 text-xs"
                              >
                                <input
                                  type="checkbox"
                                  checked={
                                    (row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION)[key]
                                  }
                                  onChange={(event) =>
                                    updateReceivableDeduction(row, { [key]: event.target.checked })
                                  }
                                  className="mt-0.5"
                                />
                                <span>{label}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                      {(row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION).category ===
                        "governmentOverdue" && (
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {(
                            [
                              [
                                "governmentDelayProven",
                                "ثبت أن سبب التأخر يرجع إلى الجهة الحكومية",
                              ],
                              ["entitlementDocuments", "توجد مستندات الاستحقاق وتأخر الصرف"],
                              ["classifiedCurrent", "مصنف ضمن الأصول المتداولة"],
                            ] as const
                          ).map(([key, label]) => (
                            <label
                              key={key}
                              className="flex items-start gap-2 rounded-lg border border-sky-100 bg-white p-2 text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={
                                  (row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION)[key]
                                }
                                onChange={(event) =>
                                  updateReceivableDeduction(row, { [key]: event.target.checked })
                                }
                                className="mt-0.5"
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                      {(row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION).category ===
                        "financeLeaseAsset" && (
                        <label className="mt-2 flex items-start gap-2 rounded-lg border border-sky-100 bg-white p-2 text-xs">
                          <input
                            type="checkbox"
                            checked={
                              (row.receivableDeduction ?? EMPTY_RECEIVABLE_DEDUCTION)
                                .financeLeaseBotProject
                            }
                            onChange={(event) =>
                              updateReceivableDeduction(row, {
                                financeLeaseBotProject: event.target.checked,
                              })
                            }
                            className="mt-0.5"
                          />
                          <span>الأصل ضمن مشروع بناء وتشغيل وتحويل مستوفٍ للمادة 74</span>
                        </label>
                      )}
                      {safeReceivableDeduction(row.receivableDeduction) && (
                        <p className="mt-2 text-xs text-sky-900">
                          النتيجة:{" "}
                          {safeReceivableDeduction(row.receivableDeduction)!.accepted
                            ? "حسم مؤهل"
                            : `غير مؤهل: ${safeReceivableDeduction(row.receivableDeduction)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "specialAsset" && (
                    <div className="mt-3 rounded-lg border border-teal-200 bg-teal-50 p-3">
                      <p className="text-xs font-bold text-teal-900">
                        فحص حسم الأصول الخاصة — المواد 26 و51–56
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          القيمة الدفترية (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={
                              (row.specialAssetDeduction ?? EMPTY_SPECIAL_ASSET_DEDUCTION)
                                .carryingAmount
                            }
                            onChange={(event) =>
                              updateSpecialAssetDeduction(row, {
                                carryingAmount: event.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          فئة الأصل
                          <select
                            value={
                              (row.specialAssetDeduction ?? EMPTY_SPECIAL_ASSET_DEDUCTION).category
                            }
                            onChange={(event) =>
                              updateSpecialAssetDeduction(row, {
                                category: event.target
                                  .value as SpecialAssetDeductionDetails["category"],
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(SPECIAL_ASSET_CATEGORIES).map(([key, category]) => (
                              <option key={key} value={key}>
                                {category.label} (مادة {category.article})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <SpecialAssetChecks
                        details={row.specialAssetDeduction ?? EMPTY_SPECIAL_ASSET_DEDUCTION}
                        checks={specialAssetChecks(
                          (row.specialAssetDeduction ?? EMPTY_SPECIAL_ASSET_DEDUCTION).category,
                        )}
                        onChange={(changes) => updateSpecialAssetDeduction(row, changes)}
                      />
                      {safeSpecialAssetDeduction(row.specialAssetDeduction) && (
                        <p className="mt-2 text-xs text-teal-900">
                          النتيجة:{" "}
                          {safeSpecialAssetDeduction(row.specialAssetDeduction)!.accepted
                            ? "حسم مؤهل"
                            : `غير مؤهل: ${safeSpecialAssetDeduction(row.specialAssetDeduction)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "fixedAsset" && (
                    <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <p className="text-xs font-bold text-emerald-900">
                        فحص حسم الأصل غير المتداول — المواد 48 و49
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          صافي القيمة الظاهرة في القوائم (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={
                              (row.fixedAssetDeduction ?? EMPTY_FIXED_ASSET_DEDUCTION).netBookValue
                            }
                            onChange={(event) =>
                              updateFixedAssetDeduction(row, { netBookValue: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          فئة الأصل
                          <select
                            value={
                              (row.fixedAssetDeduction ?? EMPTY_FIXED_ASSET_DEDUCTION).category
                            }
                            onChange={(event) =>
                              updateFixedAssetDeduction(row, {
                                category: event.target
                                  .value as FixedAssetDeductionDetails["category"],
                                categoryConditionsVerified: false,
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(FIXED_ASSET_CATEGORIES).map(([key, category]) => (
                              <option
                                key={key}
                                value={key}
                                disabled={key === "spareParts" || key === "employeeHousing"}
                              >
                                {category.label} (مادة {category.article})
                                {key === "spareParts" || key === "employeeHousing"
                                  ? " — استخدم مسار الأصول الخاصة"
                                  : ""}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {(
                          [
                            ["listedInStatements", "الأصل مدرج في القوائم المالية"],
                            ["heldForUse", "مقتنى للاستخدام وليس لإعادة البيع"],
                            ["registeredToTaxpayer", "الأصل مسجل باسم المكلف"],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-start gap-2 rounded-lg border border-emerald-100 bg-white p-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={
                                (row.fixedAssetDeduction ?? EMPTY_FIXED_ASSET_DEDUCTION)[key]
                              }
                              onChange={(event) =>
                                updateFixedAssetDeduction(row, { [key]: event.target.checked })
                              }
                              className="mt-0.5"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                        {FIXED_ASSET_CATEGORIES[
                          (row.fixedAssetDeduction ?? EMPTY_FIXED_ASSET_DEDUCTION).category
                        ].special && (
                          <label className="flex items-start gap-2 rounded-lg border border-emerald-100 bg-white p-2 text-xs">
                            <input
                              type="checkbox"
                              checked={
                                (row.fixedAssetDeduction ?? EMPTY_FIXED_ASSET_DEDUCTION)
                                  .categoryConditionsVerified
                              }
                              onChange={(event) =>
                                updateFixedAssetDeduction(row, {
                                  categoryConditionsVerified: event.target.checked,
                                })
                              }
                              className="mt-0.5"
                            />
                            <span>تحققت الشروط الخاصة بهذه الفئة ومستنداتها</span>
                          </label>
                        )}
                      </div>
                      {!(row.fixedAssetDeduction ?? EMPTY_FIXED_ASSET_DEDUCTION)
                        .registeredToTaxpayer && (
                        <label className="mt-2 block text-xs font-semibold">
                          حالة السماح للأصل غير المسجل باسم المكلف
                          <select
                            value={
                              (row.fixedAssetDeduction ?? EMPTY_FIXED_ASSET_DEDUCTION)
                                .unregisteredException
                            }
                            onChange={(event) =>
                              updateFixedAssetDeduction(row, {
                                unregisteredException: event.target
                                  .value as FixedAssetDeductionDetails["unregisteredException"],
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            <option value="none">لا توجد حالة مثبتة</option>
                            <option value="transferObstacle">يوجد مانع حال دون نقل الملكية</option>
                            <option value="businessUse">الأصل مستخدم في نشاط الشركة</option>
                            <option value="capitalContribution">
                              الأصل حصة عينية في رأس المال
                            </option>
                            <option value="recognizedIncomeExpense">
                              إيرادات الأصل أو مصروفاته معترف بها في القوائم
                            </option>
                          </select>
                        </label>
                      )}
                      {safeFixedAssetDeduction(row.fixedAssetDeduction) && (
                        <p className="mt-2 text-xs text-emerald-900">
                          النتيجة:{" "}
                          {safeFixedAssetDeduction(row.fixedAssetDeduction)!.accepted
                            ? "حسم مؤهل"
                            : `غير مؤهل: ${safeFixedAssetDeduction(row.fixedAssetDeduction)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "intangible" && (
                    <div className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50 p-3">
                      <p className="text-xs font-bold text-cyan-900">
                        فحص حسم الأصل غير الملموس — المادة 50
                      </p>
                      <label className="mt-2 block text-xs font-semibold">
                        صافي القيمة الظاهرة في القوائم (ر.س)
                        <input
                          inputMode="decimal"
                          dir="ltr"
                          value={
                            (row.intangibleDeduction ?? EMPTY_INTANGIBLE_DEDUCTION).netBookValue
                          }
                          onChange={(event) =>
                            updateIntangibleDeduction(row, { netBookValue: event.target.value })
                          }
                          className="mt-1 w-full rounded-lg border p-2"
                        />
                      </label>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {(
                          [
                            ["listedInStatements", "الأصل مدرج في القوائم المالية"],
                            ["heldForNonTrading", "محتفظ به لغير غرض المتاجرة"],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-start gap-2 rounded-lg border border-cyan-100 bg-white p-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={(row.intangibleDeduction ?? EMPTY_INTANGIBLE_DEDUCTION)[key]}
                              onChange={(event) =>
                                updateIntangibleDeduction(row, { [key]: event.target.checked })
                              }
                              className="mt-0.5"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                      {safeIntangibleDeduction(row.intangibleDeduction) && (
                        <p className="mt-2 text-xs text-cyan-900">
                          النتيجة:{" "}
                          {safeIntangibleDeduction(row.intangibleDeduction)!.accepted
                            ? "حسم مؤهل"
                            : `غير مؤهل: ${safeIntangibleDeduction(row.intangibleDeduction)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  {row.rule === "investment" && (
                    <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50 p-3">
                      <p className="text-xs font-bold text-violet-900">
                        فحص حسم الاستثمار — المواد 42–47 و77
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="text-xs font-semibold">
                          القيمة الدفترية الظاهرة في القوائم (ر.س)
                          <input
                            inputMode="decimal"
                            dir="ltr"
                            value={
                              (row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION).carryingAmount
                            }
                            onChange={(event) =>
                              updateInvestmentDeduction(row, { carryingAmount: event.target.value })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          />
                        </label>
                        <label className="text-xs font-semibold">
                          نوع الاستثمار
                          <select
                            value={(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION).category}
                            onChange={(event) =>
                              updateInvestmentDeduction(row, {
                                category: event.target
                                  .value as InvestmentDeductionDetails["category"],
                                article46Alternative: false,
                              })
                            }
                            className="mt-1 w-full rounded-lg border p-2"
                          >
                            {Object.entries(INVESTMENT_CATEGORIES).map(([key, category]) => (
                              <option key={key} value={key}>
                                {category.label} (مادة {category.article})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {(
                          [
                            ["classifiedNonCurrent", "مصنف أصلاً غير متداول في القوائم المالية"],
                            [
                              "heldForNonTrading",
                              "محتفظ به لغير غرض المتاجرة وفق مؤشرات المادة 42",
                            ],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-start gap-2 rounded-lg border border-violet-100 bg-white p-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION)[key]}
                              onChange={(event) =>
                                updateInvestmentDeduction(row, { [key]: event.target.checked })
                              }
                              className="mt-0.5"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                      {(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION).category ===
                        "localEntity" && (
                        <InvestmentChecks
                          details={row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION}
                          checks={[
                            ["investeeRegistered", "المنشأة المستثمر فيها مسجلة لدى الهيئة"],
                            ["investeeSubjectToZakat", "المنشأة المستثمر فيها خاضعة لجباية الزكاة"],
                          ]}
                          onChange={(changes) => updateInvestmentDeduction(row, changes)}
                        />
                      )}
                      {(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION).category ===
                        "foreignEntity" && (
                        <>
                          <label className="mt-2 flex items-start gap-2 rounded-lg border border-violet-100 bg-white p-2 text-xs">
                            <input
                              type="checkbox"
                              checked={
                                (row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION)
                                  .article46Alternative
                              }
                              onChange={(event) =>
                                updateInvestmentDeduction(row, {
                                  article46Alternative: event.target.checked,
                                })
                              }
                              className="mt-0.5"
                            />
                            <span>تطبيق المسار البديل للمادة 46 لتعذر الاحتساب التفصيلي</span>
                          </label>
                          {(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION)
                            .article46Alternative ? (
                            <>
                              <label className="mt-2 block text-xs font-semibold">
                                نسبة الملكية (%)
                                <input
                                  inputMode="decimal"
                                  dir="ltr"
                                  value={
                                    (row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION)
                                      .ownershipPercent
                                  }
                                  onChange={(event) =>
                                    updateInvestmentDeduction(row, {
                                      ownershipPercent: event.target.value,
                                    })
                                  }
                                  className="mt-1 w-full rounded-lg border p-2"
                                />
                              </label>
                              <InvestmentChecks
                                details={row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION}
                                checks={[
                                  ["unableCalculateZakat", "تعذر حساب الزكاة وفق أحكام اللائحة"],
                                  [
                                    "unableAccessDetails",
                                    "تعذر الوصول للبيانات التفصيلية للمستثمر فيها",
                                  ],
                                  ["unableProvideAuditor", "تعذر تزويد المحاسب القانوني بالبيانات"],
                                ]}
                                onChange={(changes) => updateInvestmentDeduction(row, changes)}
                              />
                            </>
                          ) : (
                            <InvestmentChecks
                              details={row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION}
                              checks={[
                                ["zakatPaidSeparately", "حُسبت وسُددت الزكاة عن الاستثمار مستقلاً"],
                                ["auditorCertified", "الاحتساب معتمد من محاسب قانوني مرخص"],
                                ["minimumBaseApplied", "رُوعي الحد الأدنى للوعاء وفق المادة 27"],
                              ]}
                              onChange={(changes) => updateInvestmentDeduction(row, changes)}
                            />
                          )}
                        </>
                      )}
                      {(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION).category ===
                        "domesticFund" && (
                        <InvestmentChecks
                          details={row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION}
                          checks={[
                            ["zakatPaidSeparately", "حُسبت وسُددت زكاة مالك الوحدة عن الاستثمار"],
                            ["auditorCertified", "القوائم أو الشهادة معتمدة من محاسب قانوني"],
                            [
                              "fundOwnerZakatIncluded",
                              "تتضمن القوائم أو الشهادة احتساب زكاة المالك",
                            ],
                          ]}
                          onChange={(changes) => updateInvestmentDeduction(row, changes)}
                        />
                      )}
                      {(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION).category ===
                        "nonSubjectEntity" && (
                        <InvestmentChecks
                          details={row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION}
                          checks={[
                            ["zakatPaidSeparately", "حُسبت وسُددت زكاة الاستثمار مستقلاً"],
                            ["auditorCertified", "الاحتساب معتمد من محاسب قانوني مرخص"],
                            ["minimumBaseApplied", "رُوعي الحد الأدنى للوعاء وفق المادة 27"],
                          ]}
                          onChange={(changes) => updateInvestmentDeduction(row, changes)}
                        />
                      )}
                      {(row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION).category ===
                        "foreignWhollyZakatOwned" && (
                        <InvestmentChecks
                          details={row.investmentDeduction ?? EMPTY_INVESTMENT_DEDUCTION}
                          checks={[
                            ["whollyOwnedByZakatTaxpayers", "مملوكة بالكامل لمكلفين خاضعين للزكاة"],
                            [
                              "investeeSubjectToZakat",
                              "تحققت معاملة الاستثمار المحلي وشروط الخضوع",
                            ],
                          ]}
                          onChange={(changes) => updateInvestmentDeduction(row, changes)}
                        />
                      )}
                      {safeInvestmentDeduction(row.investmentDeduction) && (
                        <p className="mt-2 text-xs text-violet-900">
                          النتيجة:{" "}
                          {safeInvestmentDeduction(row.investmentDeduction)!.accepted
                            ? "حسم مؤهل"
                            : `غير مؤهل: ${safeInvestmentDeduction(row.investmentDeduction)!.failedConditions.join("، ")}`}
                        </p>
                      )}
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={row.reviewed}
                        onChange={(e) => patch(row.id, { reviewed: e.target.checked })}
                      />
                      راجعه المختص
                    </label>
                    <button
                      type="button"
                      onClick={() => onChange(rows.filter((item) => item.id !== row.id))}
                      className="text-red-700"
                    >
                      حذف البند {index + 1}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                onChange([
                  ...rows,
                  {
                    id: uid(),
                    rule: "liability",
                    amount: "0.00",
                    accountId: "",
                    evidence: "",
                    reviewed: false,
                    liabilityAddition: { ...EMPTY_LIABILITY_ADDITION },
                  },
                ])
              }
              className="mt-3 rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold"
            >
              + إضافة بند للورقة
            </button>
          </>
        )}
      </Card>
      <Card title="مطابقة حسابية أولية وحالة الأدلة">
        {error ? (
          <p className="text-red-700">{error}</p>
        ) : (
          paper && (
            <>
              {paper.calculationMode === "estimated" ? (
                <>
                  <Row
                    name="المبيعات المختارة للتقدير"
                    amount={paper.estimatedActivity.selectedSales}
                  />
                  <Row name="رأس المال المسجل" amount={paper.estimatedActivity.registeredCapital} />
                  <Row name="الحد الأدنى للزكاة" amount={paper.estimatedActivity.minimumZakat} />
                </>
              ) : paper.calculationMode === "finance" ? (
                <>
                  <Row name="حقوق الملكية وفق القائمة" amount={paper.financeActivity.equity} />
                  <Row
                    name="صافي الربح قبل أثر مخصص الزكاة"
                    amount={paper.financeActivity.netProfitBeforeZakat}
                  />
                  <Row name="إجمالي الربح" amount={paper.financeActivity.grossProfit} />
                </>
              ) : (
                <>
                  <Row name="حقوق الملكية وفق القائمة" amount={paper.equity} />
                  <div data-testid="zakat-profit-linkage">
                    <Row name="حقوق الملكية قبل نتيجة الفترة" amount={paper.financialLinkage.equityBeforeCurrentProfit} />
                    <Row name="صافي الربح بعد الزكاة — مرتبط بقائمة الدخل" amount={paper.financialLinkage.netIncomeAfterZakat} />
                    <Row name="حقوق الملكية شاملة صافي الربح بعد الزكاة — أساس الوعاء" amount={paper.financialLinkage.equityIncludingCurrentProfit} />
                  </div>
                  <Row
                    name="صافي الربح/الخسارة الدفتري بعد الزكاة والضريبة"
                    amount={paper.bookResult}
                  />
                  <Row name="صافي تسويات نتيجة النشاط" amount={paper.profitAdjustment} />
                  <Row
                    name="صافي الربح/الخسارة المعدل الأولي"
                    amount={paper.adjustedResult}
                    strong
                  />
                  <Row name="مجموع بنود الإضافة المدخلة" amount={paper.additions} />
                  <Row name="مجموع بنود الحسم المدخلة" amount={-paper.deductions} />
                </>
              )}
              <p className="py-2 text-xs text-slate-600">
                نسبة الزكاة للفترة:{" "}
                {(paper.rate * 100).toLocaleString("ar-SA", {
                  minimumFractionDigits: 4,
                  maximumFractionDigits: 6,
                })}
                %
                {paper.rateBasisDays
                  ? ` = 2.5% ÷ ${paper.rateBasisDays} × ${paper.days} يوم`
                  : paper.calculationMode === "estimated"
                    ? " (نسبة ثابتة للمكلف التقديري — المادة 84)"
                    : " (سنة هجرية كاملة)"}
              </p>
              <Row
                name={
                  paper.calculationMode === "estimated"
                    ? "الوعاء وفق معادلة المادة 89 قبل حد رأس المال"
                    : paper.calculationMode === "finance"
                      ? "الوعاء وفق معادلة المادة 67 قبل الحدود"
                      : "نتيجة الجمع الأولي — ليست الوعاء النظامي"
                }
                amount={paper.rawSubtotal}
                strong
              />
              {paper.calculationMode === "standard" ? (
                <>
                  <div className="mt-4 rounded-lg border border-slate-200 p-3 text-xs">
                    <p className="mb-2 font-bold">
                      اختبار تنسيب الالتزامات غير المتداولة — المادة 25
                    </p>
                    <Row
                      name="إجمالي الأصول غير المتداولة"
                      amount={paper.liabilityAllocation.nonCurrentAssets}
                    />
                    <Row
                      name="الحسميات غير المتداولة المؤهلة أولياً"
                      amount={paper.liabilityAllocation.eligibleNonCurrentDeductions}
                    />
                    <Row
                      name="التزامات مستبعدة بالتنسيب"
                      amount={-paper.liabilityAllocation.excludedLiabilities}
                    />
                    <Row
                      name="الحد الأقصى الأولي لإضافة الالتزامات"
                      amount={paper.liabilityAllocation.maximumLiabilityAddition}
                      strong
                    />
                    <Row
                      name="إضافات الالتزامات المدخلة"
                      amount={paper.liabilityAllocation.enteredLiabilityAddition}
                    />
                    <Row
                      name="حسميات الأصول المتداولة"
                      amount={paper.liabilityAllocation.currentAssetDeductions}
                    />
                    <Row
                      name="إضافة الالتزامات المتداولة التلقائية"
                      amount={paper.liabilityAllocation.automaticCurrentLiabilityAddition}
                    />
                    <Row
                      name="إضافات الالتزامات المقبولة في الحساب الأولي"
                      amount={paper.liabilityAllocation.allowedLiabilityAddition}
                    />
                  </div>
                  <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50/40 p-3 text-xs">
                    <p className="mb-2 font-bold text-blue-900">
                      اختبار الحدين الأدنى والأعلى — المادتان 27 و28
                    </p>
                    <Row name="الوعاء قبل الحدين" amount={paper.baseLimits.calculatedBase} />
                    <Row name="الأصول غير المحسومة" amount={paper.baseLimits.nonDeductedAssets} />
                    <Row
                      name="الوعاء البديل للحد الأدنى"
                      amount={paper.baseLimits.minimumAlternative}
                    />
                    <Row
                      name={`الوعاء بعد الحد الأدنى${paper.baseLimits.minimumApplied ? " — مطبق" : ""}`}
                      amount={paper.baseLimits.afterMinimum}
                    />
                    <Row name="الحد الأعلى للوعاء" amount={paper.baseLimits.upperLimit} />
                    <Row
                      name={`الوعاء الأولي بعد الحدين${
                        paper.baseLimits.upperLimitApplied ? " — طُبق الحد الأعلى" : ""
                      }`}
                      amount={paper.baseLimits.preliminaryBase}
                      strong
                    />
                  </div>
                </>
              ) : paper.calculationMode === "finance" ? (
                <div className="mt-4 rounded-lg border border-cyan-200 bg-cyan-50/40 p-3 text-xs">
                  <p className="mb-2 font-bold text-cyan-950">
                    احتساب أنشطة التمويل — المواد 67–72
                  </p>
                  <Row name="حقوق الملكية" amount={paper.financeActivity.equity} />
                  <Row name="مصادر الأموال الأخرى" amount={paper.financeActivity.otherSources} />
                  <Row
                    name="إجمالي مصادر الأموال — المادة 68"
                    amount={paper.financeActivity.sourcesOfFunds}
                    strong
                  />
                  <Row name="إجمالي الأصول" amount={paper.financeActivity.totalAssets} />
                  <Row
                    name="الأصول غير الزكوية والمزكاة — المادة 70"
                    amount={-paper.financeActivity.nonZakatAssets}
                  />
                  <Row
                    name="الأصول الزكوية — المادة 69"
                    amount={paper.financeActivity.zakatAssets}
                  />
                  <p className="py-2 text-slate-600">
                    نسبة الأصول الزكوية:{" "}
                    {(paper.financeActivity.zakatAssetRatio * 100).toLocaleString("ar-SA", {
                      maximumFractionDigits: 6,
                    })}
                    %
                  </p>
                  <Row name="الوعاء وفق معادلة المادة 67" amount={paper.financeActivity.rawBase} />
                  {paper.financeActivity.minimumBase !== null && (
                    <Row
                      name={`الحد الأدنى — المادة 71${paper.financeActivity.minimumApplied ? " (مطبق)" : ""}`}
                      amount={paper.financeActivity.minimumBase}
                    />
                  )}
                  {paper.financeActivity.maximumBase !== null && (
                    <Row
                      name={`الحد الأعلى — المادة 71${paper.financeActivity.maximumApplied ? " (مطبق)" : ""}`}
                      amount={paper.financeActivity.maximumBase}
                    />
                  )}
                  <Row
                    name="الوعاء بعد حدود أنشطة التمويل"
                    amount={paper.financeActivity.finalBase}
                    strong
                  />
                </div>
              ) : (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-xs">
                  <p className="mb-2 font-bold text-amber-950">
                    احتساب المكلف التقديري — المواد 84–90
                  </p>
                  <p className="mb-2 text-slate-600">
                    معيار المبيعات:{" "}
                    {ESTIMATED_SALES_BASIS_LABELS[paper.estimatedActivity.salesBasis]}
                  </p>
                  <Row name="المبيعات المختارة" amount={paper.estimatedActivity.selectedSales} />
                  <Row
                    name="جزء رأس المال — المبيعات ÷ 8"
                    amount={paper.estimatedActivity.capitalComponent}
                  />
                  <Row
                    name="جزء الربح — المبيعات × 15%"
                    amount={paper.estimatedActivity.profitComponent}
                  />
                  <Row name="نتيجة المعادلة" amount={paper.estimatedActivity.formulaBase} />
                  <Row
                    name={`رأس المال المسجل${paper.estimatedActivity.capitalFloorApplied ? " — طُبق كحد أدنى" : ""}`}
                    amount={paper.estimatedActivity.registeredCapital}
                  />
                  <Row name="الوعاء النهائي" amount={paper.estimatedActivity.finalBase} strong />
                  <Row
                    name="الحد الأدنى للزكاة — المادة 86"
                    amount={paper.estimatedActivity.minimumZakat}
                  />
                  {paper.estimatedActivity.voluntaryZakat > 0 && (
                    <Row
                      name="الزكاة التي اختار المكلف زيادتها — المادة 90"
                      amount={paper.estimatedActivity.voluntaryZakat}
                    />
                  )}
                </div>
              )}
              <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 text-xs">
                <p className="mb-2 font-bold text-indigo-950">توزيع الوعاء حسب الملكية</p>
                <Row
                  name={`نسبة الملكية الخاضعة للزكاة (${paper.ownershipAllocation.zakatPercent.toLocaleString("ar-SA", { maximumFractionDigits: 4 })}%)`}
                  amount={paper.ownershipAllocation.zakatShareBase}
                  strong
                />
                {paper.profile.ownership === "mixed" && (
                  <>
                    <Row
                      name={`الحصة المرجعية غير الزكوية (${paper.ownershipAllocation.incomeTaxPercent.toLocaleString("ar-SA", { maximumFractionDigits: 4 })}%)`}
                      amount={paper.ownershipAllocation.nonZakatReferenceShare}
                    />
                    <p className="mt-2 leading-5 text-indigo-900">
                      {paper.ownershipAllocation.note}
                    </p>
                  </>
                )}
              </div>
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/30 p-3 text-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-emerald-950">تقرير التدقيق الزكوي لكل بند</p>
                    <p className="mt-1 text-slate-600">
                      يوضح المادة وسبب المعالجة والمستندات والأثر قبل حدود الوعاء.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <span className="rounded-full bg-emerald-100 px-2 py-1 font-bold text-emerald-800">
                      مكتمل: {paper.auditSummary.acceptedItems}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-1 font-bold text-amber-800">
                      غير مكتمل: {paper.auditSummary.incompleteItems}
                    </span>
                  </div>
                </div>
                {paper.auditTrail.length === 0 ? (
                  <p className="rounded-lg bg-white p-3 text-slate-500">
                    {paper.calculationMode === "estimated"
                      ? paper.estimatedActivity.accepted
                        ? "اكتملت مراجعة بيانات المكلف التقديري ومعايير المادة 89."
                        : `نواقص المسار التقديري: ${paper.estimatedActivity.failedConditions.join("؛ ")}`
                      : paper.calculationMode === "finance"
                        ? paper.financeActivity.accepted
                          ? "اكتملت مراجعة مدخلات مصادر الأموال والأصول التمويلية وفق المواد 67–70."
                          : `نواقص مسار التمويل: ${paper.financeActivity.failedConditions.join("؛ ")}`
                        : "أضف بنود ورقة الزكاة ليظهر تقرير التدقيق التفصيلي."}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {paper.auditTrail.map((item) => (
                      <div key={item.rowId} className="rounded-lg border bg-white p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900">
                              {item.rowNumber}. {item.title} — المادة {item.article}
                            </p>
                            <p className="mt-1 text-slate-500">
                              {item.accountName} · {item.zakatClassification}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2 py-1 font-bold ${
                              item.status === "accepted"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {item.status === "accepted" ? "مكتمل" : "غير مكتمل"}
                          </span>
                        </div>
                        <p className="mt-2 leading-6 text-slate-700">{item.rationale}</p>
                        <div className="mt-2 grid gap-2 sm:grid-cols-3">
                          <div className="rounded-md bg-slate-50 p-2">
                            <span className="block text-slate-500">الأثر المقترح</span>
                            <strong>{fmt(item.proposedImpact)} ر.س</strong>
                          </div>
                          <div className="rounded-md bg-slate-50 p-2">
                            <span className="block text-slate-500">المحتسب قبل الحدود</span>
                            <strong>{fmt(item.recognizedImpactBeforeLimits)} ر.س</strong>
                          </div>
                          <div className="rounded-md bg-slate-50 p-2">
                            <span className="block text-slate-500">الأثر المعتمد</span>
                            <strong>
                              {item.approvedImpact === null
                                ? "غير معتمد"
                                : `${fmt(item.approvedImpact)} ر.س`}
                            </strong>
                          </div>
                        </div>
                        <p className="mt-2 text-slate-600">
                          <strong>المستندات المطلوبة:</strong> {item.requiredDocuments.join("؛ ")}
                        </p>
                        {item.missingRequirements.length > 0 && (
                          <p className="mt-2 text-amber-800">
                            <strong>النواقص:</strong> {item.missingRequirements.join("؛ ")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {paper.reconciliations.length > 0 && (
                <div className="mt-4 overflow-x-auto text-xs">
                  <p className="mb-2 font-bold">ربط البنود بأرصدة الحسابات الظاهرة</p>
                  <table className="w-full border-collapse text-right">
                    <thead>
                      <tr>
                        <th className="border p-2">الحساب</th>
                        <th className="border p-2">رصيده</th>
                        <th className="border p-2">البنود المربوطة</th>
                        <th className="border p-2">الفرق</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paper.reconciliations.map((item) => (
                        <tr key={`${item.accountId}-${item.allocationId || "account"}`}>
                          <td className="border p-2">{item.accountName}</td>
                          <td className="border p-2">{fmt(item.accountBalance)}</td>
                          <td className="border p-2">{fmt(item.allocated)}</td>
                          <td className="border p-2">{fmt(item.difference)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {paper.issues.length > 0 && (
                <ul className="mt-3 list-inside list-disc text-xs text-amber-800">
                  {paper.issues.map((issue, index) => (
                    <li key={index}>{issue}</li>
                  ))}
                </ul>
              )}
              {paper.warnings.length > 0 && (
                <ul className="mt-3 list-inside list-disc text-xs text-blue-800">
                  {paper.warnings.map((warning, index) => (
                    <li key={index}>{warning}</li>
                  ))}
                </ul>
              )}
            </>
          )
        )}
        {paper?.zakatDue === null || paper?.zakatDue === undefined ? (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            الزكاة المستحقة غير معتمدة حتى اكتمال جميع التأكيدات وزوال الملاحظات المانعة.
          </p>
        ) : (
          <div className="mt-3 rounded-lg bg-emerald-50 p-4 text-emerald-900">
            <p className="text-xs font-bold">الزكاة المستحقة المحسوبة</p>
            <p className="mt-1 text-2xl font-extrabold">{fmt(paper.zakatDue)} ر.س</p>
            <p className="mt-1 text-xs">
              حصة الوعاء الزكوية {fmt(paper.ownershipAllocation.zakatShareBase)} × نسبة الزكاة{" "}
              {(paper.rate * 100).toLocaleString("ar-SA", { maximumFractionDigits: 6 })}%
            </p>
          </div>
        )}
      </Card>
      {returnMapping && (
        <Card
          testId="zakat-return-mapping"
          title="مطابقة الإقرار الزكوي"
          badge={returnMapping.ready ? "جاهز للمطابقة النهائية" : "توجد نقاط قبل التقديم"}
        >
          <div data-testid="zakat-return-mapping-summary" className="grid gap-3 sm:grid-cols-5">
            {[
              ["إجمالي الحقول", returnMapping.counts.total, "bg-slate-50 text-slate-800"],
              ["جاهز للنقل", returnMapping.counts.ready, "bg-emerald-50 text-emerald-800"],
              ["يحتاج مراجعة", returnMapping.counts.reviewRequired, "bg-blue-50 text-blue-800"],
              ["بيانات ناقصة", returnMapping.counts.blocked, "bg-amber-50 text-amber-800"],
              ["غير منطبق", returnMapping.counts.notApplicable, "bg-slate-50 text-slate-500"],
            ].map(([label, value, tone]) => (
              <div key={String(label)} className={`rounded-xl p-3 ${tone}`}>
                <p className="text-[11px] font-bold">{label}</p>
                <p className="mt-1 text-xl font-extrabold">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-6 text-blue-900">
            <p className="font-bold">{returnMapping.profile.label}</p>
            <p>{returnMapping.profile.disclaimer}</p>
            <p>
              الإصدار: {returnMapping.profile.id} · آخر تحقق مرجعي:{" "}
              {returnMapping.profile.verifiedAt}
            </p>
          </div>
          <div className="mt-4 space-y-3">
            {(
              Object.keys(ZAKAT_RETURN_SECTION_LABELS) as Array<
                keyof typeof ZAKAT_RETURN_SECTION_LABELS
              >
            ).map((section) => {
              const sectionFields = returnMapping.fields.filter(
                (field) => field.section === section,
              );
              const sectionExceptions = sectionFields.filter(
                (field) => field.status === "blocked" || field.status === "reviewRequired",
              ).length;
              return (
                <details
                  key={section}
                  className="rounded-xl border bg-white"
                  open={sectionExceptions > 0}
                >
                  <summary className="cursor-pointer px-4 py-3 text-sm font-bold">
                    {ZAKAT_RETURN_SECTION_LABELS[section]} · {sectionFields.length} حقل
                    {sectionExceptions > 0 ? ` · ${sectionExceptions} استثناء` : ""}
                  </summary>
                  <div className="overflow-x-auto border-t">
                    <table className="w-full min-w-[980px] border-collapse text-right text-xs">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="border-b p-2">الحقل الدلالي المستهدف</th>
                          <th className="border-b p-2">القيمة</th>
                          <th className="border-b p-2">مصدرها داخل النظام</th>
                          <th className="border-b p-2">الحالة</th>
                          <th className="border-b p-2">المادة/الأساس</th>
                          <th className="border-b p-2">الدليل والملاحظة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sectionFields.map((field) => (
                          <tr key={field.id} className="align-top">
                            <td className="border-b p-2">
                              <p className="font-bold">{field.label}</p>
                              <p className="mt-1 font-mono text-[10px] text-slate-500">
                                {field.id}
                              </p>
                            </td>
                            <td className="border-b p-2 font-semibold">
                              {typeof field.value === "number"
                                ? field.value.toLocaleString("ar-SA", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })
                                : (field.value ?? "—")}
                            </td>
                            <td className="border-b p-2">{field.source}</td>
                            <td className="border-b p-2">
                              <span
                                className={`inline-flex rounded-full px-2 py-1 font-bold ${
                                  field.status === "ready"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : field.status === "blocked"
                                      ? "bg-amber-100 text-amber-900"
                                      : field.status === "reviewRequired"
                                        ? "bg-blue-100 text-blue-900"
                                        : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {ZAKAT_RETURN_FIELD_STATUS_LABELS[field.status]}
                              </span>
                              {field.portalVerificationRequired && (
                                <p className="mt-1 text-[10px] text-slate-500">
                                  مطابقة البوابة مطلوبة
                                </p>
                              )}
                            </td>
                            <td className="border-b p-2">{field.article}</td>
                            <td className="border-b p-2">
                              <p>{field.evidence}</p>
                              {field.issues.length > 0 && (
                                <ul className="mt-1 list-inside list-disc text-amber-800">
                                  {field.issues.map((issue) => (
                                    <li key={issue}>{issue}</li>
                                  ))}
                                </ul>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ---------- الإيضاحات المتممة ---------- */

function NotesTab({
  accounts,
  notes,
  disclosures,
  busy,
  onDisclosuresChange,
  onGenerate,
}: {
  accounts: Account[];
  notes: FinancialNote[];
  disclosures: NoteDisclosure[];
  busy: boolean;
  onDisclosuresChange: (disclosures: NoteDisclosure[]) => void;
  onGenerate: () => void;
}) {
  const requirements = noteDisclosureRequirements(accounts);
  const schedules = useMemo(
    () =>
      new Map(noteDisclosureSchedules(accounts).map((schedule) => [schedule.noteClass, schedule])),
    [accounts],
  );
  const requiredClasses = new Set(requirements.map((requirement) => requirement.noteClass));
  const [optionalClass, setOptionalClass] = useState<NoteClassification>("otherAssets");
  const displayedClasses = [
    ...new Set([
      ...requirements.map((requirement) => requirement.noteClass),
      ...disclosures.map((disclosure) => disclosure.noteClass),
    ]),
  ];
  const updateDisclosure = (noteClass: NoteClassification, changes: Partial<NoteDisclosure>) => {
    const existing = disclosures.find((disclosure) => disclosure.noteClass === noteClass);
    if (existing)
      onDisclosuresChange(
        disclosures.map((disclosure) =>
          disclosure.noteClass === noteClass ? { ...disclosure, ...changes } : disclosure,
        ),
      );
    else onDisclosuresChange([...disclosures, { ...createNoteDisclosure(noteClass), ...changes }]);
  };
  const completeRequired = requirements.filter((requirement) => {
    const disclosure = disclosures.find((item) => item.noteClass === requirement.noteClass);
    return (
      disclosure?.accountingPolicy.trim() &&
      disclosure.details.trim() &&
      disclosure.evidence.trim() &&
      disclosure.reviewed
    );
  }).length;
  return (
    <Card
      title="الإيضاحات المتممة للقوائم المالية"
      badge={`${completeRequired}/${requirements.length} إيضاح جوهري مكتمل`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900/[0.03] px-4 py-3">
        <p className="min-w-0 text-xs font-medium text-slate-500">
          حدد النظام الإيضاحات المطلوبة من أرصدة الفترة الحالية والمقارنة. أكمل السياسة والتفصيل
          والمستند واعتماد المختص، ثم ولّد النص النهائي المدمج بالأرقام.
        </p>
        <button
          type="button"
          onClick={onGenerate}
          disabled={busy}
          className="shrink-0 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/25 transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? "جارٍ التوليد…" : "توليد مسودة الملخص"}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white/70 p-3">
        <label className="min-w-[260px] flex-1 text-[11px] font-bold text-slate-600">
          إضافة إيضاح اختياري لا يظهر من الأرصدة
          <select
            value={optionalClass}
            onChange={(event) => setOptionalClass(event.target.value as NoteClassification)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
          >
            {(Object.entries(NOTE_CLASSIFICATIONS) as Array<[NoteClassification, string]>).map(
              ([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ),
            )}
          </select>
        </label>
        <button
          type="button"
          disabled={displayedClasses.includes(optionalClass)}
          onClick={() => onDisclosuresChange([...disclosures, createNoteDisclosure(optionalClass)])}
          className="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700 disabled:opacity-40"
        >
          + إضافة الإيضاح
        </button>
      </div>

      {displayedClasses.length > 0 && (
        <div className="mb-5 space-y-3">
          {displayedClasses.map((noteClass) => {
            const requirement = requirements.find((item) => item.noteClass === noteClass);
            const disclosure = disclosures.find((item) => item.noteClass === noteClass);
            const complete = Boolean(
              disclosure?.accountingPolicy.trim() &&
              disclosure.details.trim() &&
              disclosure.evidence.trim() &&
              disclosure.reviewed,
            );
            return (
              <div
                key={noteClass}
                className={`rounded-xl border p-4 ${complete ? "border-emerald-200 bg-emerald-50/40" : "border-amber-200 bg-amber-50/40"}`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      {NOTE_CLASSIFICATIONS[noteClass]}
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {requirement
                        ? <>مطلوب بسبب رصيد حالي <bdi dir="ltr">{fmt(requirement.currentAmount)}</bdi> ومقارن <bdi dir="ltr">{fmt(requirement.priorAmount)} ر.س</bdi></>
                        : "إيضاح اختياري أضافه المستخدم"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${complete ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}
                  >
                    {complete ? "مكتمل ومراجع" : "غير مكتمل"}
                  </span>
                </div>
                <div className="grid gap-3 lg:grid-cols-2">
                  <label className="text-[11px] font-bold text-slate-600">
                    السياسة المحاسبية المطبقة
                    <textarea
                      value={disclosure?.accountingPolicy ?? ""}
                      onChange={(event) =>
                        updateDisclosure(noteClass, {
                          accountingPolicy: event.target.value,
                          reviewed: false,
                        })
                      }
                      rows={3}
                      placeholder="أساس القياس والاعتراف والعرض المطبق فعلياً"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs leading-6"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-slate-600">
                    التفصيل النوعي المطلوب
                    <textarea
                      value={disclosure?.details ?? ""}
                      onChange={(event) =>
                        updateDisclosure(noteClass, {
                          details: event.target.value,
                          reviewed: false,
                        })
                      }
                      rows={3}
                      placeholder="طبيعة الرصيد، الأطراف، الشروط، الضمانات أو الحركة المهمة"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs leading-6"
                    />
                  </label>
                </div>
                <DisclosureScheduleTable schedule={schedules.get(noteClass)!} />
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label className="w-full min-w-0 text-[11px] font-bold text-slate-600 sm:min-w-[280px] sm:flex-1">
                    مرجع المستند المؤيد
                    <input
                      value={disclosure?.evidence ?? ""}
                      onChange={(event) =>
                        updateDisclosure(noteClass, {
                          evidence: event.target.value,
                          reviewed: false,
                        })
                      }
                      placeholder="كشف، عقد، محضر، جدول حركة أو رقم ملف العمل"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"
                    />
                  </label>
                  <label className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={disclosure?.reviewed ?? false}
                      onChange={(event) =>
                        updateDisclosure(noteClass, { reviewed: event.target.checked })
                      }
                    />
                    راجعه المختص
                  </label>
                  {!requiredClasses.has(noteClass) && (
                    <button
                      type="button"
                      onClick={() =>
                        onDisclosuresChange(
                          disclosures.filter((item) => item.noteClass !== noteClass),
                        )
                      }
                      className="mt-4 text-xs font-bold text-bad"
                    >
                      حذف الإيضاح الاختياري
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {notes.length === 0 ? (
        <p className="py-10 text-center text-sm font-medium text-slate-400">
          لم يتم توليد الإيضاحات بعد. اضغط زر التوليد لإنشائها من بياناتك.
        </p>
      ) : (
        <div className="space-y-3">
          {notes.map((n) => (
            <article key={n.id} className="rounded-xl border border-slate-200 bg-white/70 p-4">
              <h3 className="mb-1.5 text-sm font-bold text-slate-800">{n.title}</h3>
              <p className="text-[13px] leading-7 text-slate-600">{n.body}</p>
            </article>
          ))}
        </div>
      )}
    </Card>
  );
}

function DisclosureScheduleTable({ schedule }: { schedule: NoteDisclosureSchedule }) {
  const accountRows = schedule.rows.filter((row) => row.source === "account").length;
  const templateRows = schedule.rows.filter((row) => row.source === "template").length;
  return (
    <details className="mt-3 rounded-xl border border-slate-200 bg-white/80">
      <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-bold text-slate-700">
        جدول الإفصاح المرتبط بالأرصدة · {accountRows} حساب فعلي · {templateRows} بند صفري مرجعي
      </summary>
      <div className="border-t border-slate-100 p-3">
        <p className="mb-2 text-[11px] leading-5 text-slate-500">{schedule.description}</p>
        <div className="overflow-x-auto">
          <table className="min-w-[920px] w-full border-collapse text-[11px]">
            <thead>
              <tr>
                {schedule.columns.map((column) => (
                  <th
                    key={column.key}
                    className={`border border-slate-200 bg-slate-50 px-2 py-2 font-bold text-slate-600 ${column.kind === "amount" ? "text-left" : "text-right"}`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {schedule.rows.map((row) => (
                <tr
                  key={row.id}
                  className={
                    row.source === "total"
                      ? "bg-slate-100 font-black text-slate-900"
                      : row.source === "template"
                        ? "text-slate-400"
                        : "text-slate-700"
                  }
                >
                  {schedule.columns.map((column) => {
                    const value = row.values[column.key];
                    return (
                      <td
                        key={column.key}
                        dir={column.kind === "amount" ? "ltr" : undefined}
                        className={`border border-slate-200 px-2 py-1.5 ${column.kind === "amount" ? "text-left font-mono tabular-nums" : "text-right"}`}
                      >
                        {column.kind === "amount" ? fmt(Number(value ?? 0)) : String(value ?? "")}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

function Empty() {
  return <p className="py-4 text-sm text-slate-300">لا توجد حسابات من هذا النوع</p>;
}
