import {
  ACCOUNT_TYPES,
  CASH_FLOW_CLASSIFICATIONS,
  CASH_FLOW_ADJUSTMENT_CATEGORIES,
  COUNTERPARTY_CLASSIFICATIONS,
  HOLDING_PURPOSES,
  MAPPING_CONFIDENCE_LEVELS,
  NOTE_CLASSIFICATIONS,
  STATEMENT_CLASSIFICATIONS,
  TAX_CLASSIFICATIONS,
  ZAKAT_ACCOUNT_CLASSIFICATIONS,
  accountAllocationTotals,
  accountClassificationFamily,
  balanceSheet,
  cashFlowStatement,
  equityChangesStatement,
  incomeStatement,
  normalizeAccountClassification,
  normalizeAccountAllocation,
  parseAmount,
  trialBalanceTotals,
  validStatementClassification,
  validZakatClassification,
  type Account,
  type CashFlowAdjustment,
  type CompanyProfile,
  type NoteDisclosure,
} from "./accounting.ts";
import {
  DEFAULT_ZAKAT_PROFILE,
  DEFAULT_FINANCE_ACTIVITY,
  DEFAULT_ESTIMATED_ACTIVITY,
  DEFAULT_CONSOLIDATED_FILING,
  DEFAULT_MERGER_DETAILS,
  DEFAULT_FILING_COMPLIANCE,
  DEFAULT_ZAKAT_CERTIFICATION,
  ZAKAT_RULE_SETS,
  CONSOLIDATED_ELIMINATION_CATEGORIES,
  FINANCE_NON_ZAKAT_ASSET_FIELDS,
  FINANCE_SOURCE_FIELDS,
  EXPENSE_CATEGORIES,
  FIXED_ASSET_CATEGORIES,
  INVESTMENT_CATEGORIES,
  LIABILITY_CATEGORIES,
  PROVISION_CATEGORIES,
  RECEIVABLE_CATEGORIES,
  SPECIAL_ASSET_CATEGORIES,
  EQUITY_EQUIVALENT_CATEGORIES,
  EQUITY_TREATMENT_CATEGORIES,
  ZAKAT_CERTIFICATION_LABELS,
  ZAKAT_PROFIT_ADJUSTMENTS,
  zakatWorkpaper,
  ZAKAT_RULES,
  type ZakatProfile,
  type ZakatCertification,
  type ZakatWorkpaperRow,
} from "./zakat-workpaper.ts";
import {
  DEFAULT_REPORT_APPROVAL,
  normalizeReportApproval,
  validateReportApproval,
  type ReportApproval,
} from "./report-approval.ts";
import {
  createAuditFingerprint,
  validAuditFingerprint,
  type AuditFingerprint,
} from "./audit-fingerprint.ts";
import { validFinalReviewAction, type FinalReviewAction } from "./final-review.ts";

export interface ProjectSnapshot {
  schemaVersion: 30;
  company: CompanyProfile;
  accounts: Account[];
  zakatRows: ZakatWorkpaperRow[];
  zakatProfile: ZakatProfile;
  zakatCertification: ZakatCertification;
  cashFlowAdjustments: CashFlowAdjustment[];
  noteDisclosures: NoteDisclosure[];
  reportApproval: ReportApproval;
  finalReviewActions: FinalReviewAction[];
  auditFingerprint: AuditFingerprint;
}

type ProjectSnapshotContent = Omit<ProjectSnapshot, "auditFingerprint">;
export type AuditableProjectContent = Omit<
  ProjectSnapshotContent,
  "schemaVersion" | "finalReviewActions"
> & {
  schemaVersion: 29 | 30;
  finalReviewActions?: FinalReviewAction[];
};

export interface ProjectAuditMetrics {
  totalDebit: number;
  totalCredit: number;
  netIncome: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  netCashChange: number;
  zakatBase: number;
  zakatDue: number | null;
}

export interface ProjectVersionComparison {
  identical: boolean;
  changedCount: number;
  referenceAuditId: string;
  currentAuditId: string;
  changes: Array<{
    id: "balances" | "classifications" | "disclosures" | "zakat" | "outputs";
    label: string;
    changed: boolean;
  }>;
  referenceMetrics: ProjectAuditMetrics;
  currentMetrics: ProjectAuditMetrics;
}

function projectAuditAnalysis(content: AuditableProjectContent) {
  const trialBalance = trialBalanceTotals(content.accounts);
  const income = incomeStatement(content.accounts);
  const position = balanceSheet(content.accounts);
  const equityChanges = equityChangesStatement(content.accounts);
  const cashFlow = cashFlowStatement(content.accounts, content.cashFlowAdjustments);
  const zakat = zakatWorkpaper(
    content.company,
    content.accounts,
    content.zakatRows,
    content.zakatProfile,
    content.zakatCertification,
  );
  const metrics: ProjectAuditMetrics = {
    totalDebit: trialBalance.totalDebit,
    totalCredit: trialBalance.totalCredit,
    netIncome: income.netIncome,
    totalAssets: position.totalAssets,
    totalLiabilities: position.totalLiabilities,
    totalEquity: position.totalEquity,
    netCashChange: cashFlow.netCashChange,
    zakatBase: zakat.baseLimits.preliminaryBase,
    zakatDue: zakat.zakatDue,
  };
  return { metrics, income, position, equityChanges, cashFlow };
}

function projectAuditMetrics(content: AuditableProjectContent): ProjectAuditMetrics {
  return projectAuditAnalysis(content).metrics;
}

export function createProjectAuditFingerprint(content: AuditableProjectContent): AuditFingerprint {
  const { metrics, income, position, equityChanges, cashFlow } = projectAuditAnalysis(content);
  return createAuditFingerprint({
    balances: {
      company: content.company,
      accounts: content.accounts.map((account) => ({
        id: account.id,
        code: account.code,
        name: account.name,
        type: account.type,
        debit: account.debit,
        credit: account.credit,
        priorDebit: account.priorDebit,
        priorCredit: account.priorCredit,
        openingBalance: account.openingBalance,
      })),
      cashFlowAdjustments: content.cashFlowAdjustments,
    },
    classifications: content.accounts.map((account) => ({
      id: account.id,
      type: account.type,
      statementClass: account.statementClass,
      noteClass: account.noteClass,
      cashFlowClass: account.cashFlowClass,
      taxClass: account.taxClass,
      counterpartyClass: account.counterpartyClass,
      holdingPurpose: account.holdingPurpose,
      zakatClass: account.zakatClass,
      zakatFlag: account.zakatFlag,
      mappingConfidence: account.mappingConfidence,
      mappingSource: account.mappingSource,
      allocations: account.allocations,
    })),
    disclosures: {
      noteDisclosures: content.noteDisclosures,
      reportApproval: content.reportApproval,
      ...(content.finalReviewActions ? { finalReviewActions: content.finalReviewActions } : {}),
    },
    zakat: {
      rows: content.zakatRows,
      profile: content.zakatProfile,
      certification: content.zakatCertification,
      accountInputs: content.accounts.map((account) => ({
        id: account.id,
        type: account.type,
        debit: account.debit,
        credit: account.credit,
        zakatClass: account.zakatClass,
        allocations: account.allocations,
      })),
      result: { base: metrics.zakatBase, due: metrics.zakatDue },
    },
    outputs: {
      ...metrics,
      income,
      position,
      equityChanges,
      cashFlow,
    },
    package: content,
  });
}

export function compareProjectSnapshots(
  reference: ProjectSnapshot,
  current: ProjectSnapshot,
): ProjectVersionComparison {
  const referenceFingerprint = reference.auditFingerprint;
  const currentFingerprint = current.auditFingerprint;
  const changes: ProjectVersionComparison["changes"] = [
    {
      id: "balances",
      label: "الأرصدة وبيانات الفترة",
      changed: referenceFingerprint.balancesHash !== currentFingerprint.balancesHash,
    },
    {
      id: "classifications",
      label: "التصنيفات والتوزيعات",
      changed: referenceFingerprint.classificationsHash !== currentFingerprint.classificationsHash,
    },
    {
      id: "disclosures",
      label: "الإيضاحات والاعتماد",
      changed: referenceFingerprint.disclosuresHash !== currentFingerprint.disclosuresHash,
    },
    {
      id: "zakat",
      label: "مدخلات ونتيجة الزكاة",
      changed: referenceFingerprint.zakatHash !== currentFingerprint.zakatHash,
    },
    {
      id: "outputs",
      label: "مخرجات القوائم",
      changed: referenceFingerprint.outputsHash !== currentFingerprint.outputsHash,
    },
  ];
  return {
    identical: referenceFingerprint.packageHash === currentFingerprint.packageHash,
    changedCount: changes.filter((change) => change.changed).length,
    referenceAuditId: referenceFingerprint.auditId,
    currentAuditId: currentFingerprint.auditId,
    changes,
    referenceMetrics: projectAuditMetrics(reference),
    currentMetrics: projectAuditMetrics(current),
  };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validAllocationRecord(value: unknown): boolean {
  if (!record(value)) return false;
  const statementClass = value["statementClass"];
  return (
    typeof value["id"] === "string" &&
    typeof value["label"] === "string" &&
    typeof statementClass === "string" &&
    Object.hasOwn(STATEMENT_CLASSIFICATIONS, statementClass) &&
    typeof value["amount"] === "string" &&
    typeof value["priorAmount"] === "string" &&
    typeof value["noteClass"] === "string" &&
    Object.hasOwn(NOTE_CLASSIFICATIONS, value["noteClass"]) &&
    typeof value["cashFlowClass"] === "string" &&
    Object.hasOwn(CASH_FLOW_CLASSIFICATIONS, value["cashFlowClass"]) &&
    typeof value["taxClass"] === "string" &&
    Object.hasOwn(TAX_CLASSIFICATIONS, value["taxClass"]) &&
    typeof value["counterpartyClass"] === "string" &&
    Object.hasOwn(COUNTERPARTY_CLASSIFICATIONS, value["counterpartyClass"]) &&
    typeof value["holdingPurpose"] === "string" &&
    Object.hasOwn(HOLDING_PURPOSES, value["holdingPurpose"]) &&
    typeof value["zakatClass"] === "string" &&
    Object.hasOwn(ZAKAT_ACCOUNT_CLASSIFICATIONS, value["zakatClass"])
  );
}

function validCashFlowAdjustment(value: unknown): value is CashFlowAdjustment {
  return (
    record(value) &&
    typeof value["id"] === "string" &&
    typeof value["category"] === "string" &&
    Object.hasOwn(CASH_FLOW_ADJUSTMENT_CATEGORIES, value["category"]) &&
    typeof value["description"] === "string" &&
    typeof value["amount"] === "string" &&
    typeof value["evidence"] === "string" &&
    typeof value["reviewed"] === "boolean"
  );
}

function validNoteDisclosure(value: unknown): value is NoteDisclosure {
  return (
    record(value) &&
    typeof value["id"] === "string" &&
    typeof value["noteClass"] === "string" &&
    Object.hasOwn(NOTE_CLASSIFICATIONS, value["noteClass"]) &&
    typeof value["accountingPolicy"] === "string" &&
    typeof value["details"] === "string" &&
    typeof value["evidence"] === "string" &&
    typeof value["reviewed"] === "boolean"
  );
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validFinanceActivity(value: unknown): boolean {
  if (!record(value) || !record(value["sources"]) || !record(value["nonZakatAssets"])) return false;
  const sources = value["sources"];
  const nonZakatAssets = value["nonZakatAssets"];
  return (
    Object.keys(FINANCE_SOURCE_FIELDS).every((key) => typeof sources[key] === "string") &&
    Object.keys(FINANCE_NON_ZAKAT_ASSET_FIELDS).every(
      (key) => typeof nonZakatAssets[key] === "string",
    ) &&
    typeof value["auditedNetValuesConfirmed"] === "boolean" &&
    typeof value["sourceEligibilityReviewed"] === "boolean" &&
    typeof value["assetEligibilityReviewed"] === "boolean" &&
    typeof value["evidence"] === "string"
  );
}

function validEstimatedActivity(value: unknown): boolean {
  if (!record(value)) return false;
  const stringFields = [
    "vatTaxableSales",
    "vatZeroRatedSales",
    "vatExemptSales",
    "rettEconomicSales",
    "averageEmployees",
    "imports",
    "vatPurchases",
    "pointOfSaleSales",
    "etimadSales",
    "exportSales",
    "privateContractSales",
    "authorityAssessedSales",
    "registeredCapital",
    "voluntaryZakat",
    "evidence",
  ];
  const booleanFields = ["sourceDataReviewed", "capitalVerified", "authorityAdjustmentsReviewed"];
  return (
    stringFields.every((key) => typeof value[key] === "string") &&
    booleanFields.every((key) => typeof value[key] === "boolean")
  );
}

function validConsolidatedFiling(value: unknown): boolean {
  if (!record(value) || !Array.isArray(value["members"]) || !Array.isArray(value["eliminations"]))
    return false;
  return (
    value["members"].every(
      (member: unknown) =>
        record(member) &&
        typeof member["id"] === "string" &&
        typeof member["name"] === "string" &&
        typeof member["registrationNumber"] === "string" &&
        ["saudi", "foreign"].includes(String(member["jurisdiction"])) &&
        ["parent", "subsidiary", "peer"].includes(String(member["role"])) &&
        typeof member["directOwnershipPercent"] === "string" &&
        typeof member["indirectGroupOwnershipPercent"] === "string" &&
        typeof member["financeActivity"] === "boolean" &&
        typeof member["informationReturnConfirmed"] === "boolean",
    ) &&
    value["eliminations"].every(
      (elimination: unknown) =>
        record(elimination) &&
        typeof elimination["id"] === "string" &&
        typeof elimination["category"] === "string" &&
        Object.hasOwn(CONSOLIDATED_ELIMINATION_CATEGORIES, elimination["category"]) &&
        typeof elimination["debitMemberId"] === "string" &&
        typeof elimination["creditMemberId"] === "string" &&
        typeof elimination["amount"] === "string" &&
        typeof elimination["evidence"] === "string" &&
        typeof elimination["reviewed"] === "boolean",
    ) &&
    ["holding", "samePartners"].includes(String(value["structure"])) &&
    typeof value["samePartnersOwnershipConfirmed"] === "boolean" &&
    typeof value["consolidatedStatementsConfirmed"] === "boolean" &&
    typeof value["periodsAligned"] === "boolean" &&
    typeof value["intercompanyBalancesEliminated"] === "boolean" &&
    typeof value["relatedPartyPricingReviewed"] === "boolean" &&
    typeof value["financeTreatmentReviewed"] === "boolean" &&
    typeof value["noWithdrawalWithoutApprovalConfirmed"] === "boolean" &&
    typeof value["evidence"] === "string"
  );
}

function validMergerDetails(value: unknown): boolean {
  if (!record(value) || !Array.isArray(value["parties"])) return false;
  return (
    ["newEntity", "acquisition"].includes(String(value["transactionType"])) &&
    typeof value["effectiveDate"] === "string" &&
    typeof value["legalReference"] === "string" &&
    value["parties"].every(
      (party: unknown) =>
        record(party) &&
        typeof party["id"] === "string" &&
        typeof party["name"] === "string" &&
        typeof party["registrationNumber"] === "string" &&
        ["acquirer", "predecessor"].includes(String(party["role"])) &&
        typeof party["lastFiledReturnDate"] === "string",
    ) &&
    typeof value["newEntityDocumentsVerified"] === "boolean" &&
    typeof value["fiscalYearVerified"] === "boolean" &&
    typeof value["lastReturnVerified"] === "boolean" &&
    typeof value["balancesTransferredAndReconciled"] === "boolean" &&
    typeof value["ownershipAtYearEndReviewed"] === "boolean"
  );
}

function validFilingCompliance(value: unknown): boolean {
  if (!record(value)) return false;
  return (
    [
      "plannedSubmissionDate",
      "authorityDeadline",
      "attachmentReference",
      "authorizedSubmitterName",
    ].every((key) => typeof value[key] === "string") &&
    [
      "portalReturnReconciled",
      "supportingDocumentsComplete",
      "arabicDocumentsConfirmed",
      "authorizedCapacityConfirmed",
      "paymentReady",
      "recordsRetentionConfirmed",
      "accuracyRepresentationConfirmed",
    ].every((key) => typeof value[key] === "boolean")
  );
}

export function validateProject(company: CompanyProfile, accounts: Account[]): void {
  if (!company.name.trim()) throw new Error("اسم المنشأة مطلوب");
  if (!validDate(company.periodStart) || !validDate(company.periodEnd))
    throw new Error("تاريخا بداية الفترة ونهايتها مطلوبان بصيغة صحيحة");
  if (company.periodStart > company.periodEnd) throw new Error("تاريخ نهاية الفترة يسبق بدايتها");
  if (company.fiscalYear !== company.periodEnd.slice(0, 4))
    throw new Error("السنة المالية لا تطابق تاريخ نهاية الفترة");
  if (!accounts.length) throw new Error("ميزان المراجعة فارغ");
  const ids = new Set<string>();
  const types = new Set(ACCOUNT_TYPES.map((type) => type.value));
  accounts.forEach((account, index) => {
    if (!account.id || ids.has(account.id))
      throw new Error(`معرّف مكرر أو فارغ في الحساب رقم ${index + 1}`);
    ids.add(account.id);
    if (!account.name.trim()) throw new Error(`اسم الحساب رقم ${index + 1} فارغ`);
    if (!types.has(account.type)) throw new Error(`تصنيف الحساب «${account.name}» غير معروف`);
    if (
      account.statementClass !== undefined &&
      (!Object.hasOwn(STATEMENT_CLASSIFICATIONS, account.statementClass) ||
        !validStatementClassification(account.type, account.statementClass))
    )
      throw new Error(`التصنيف المالي للحساب «${account.name}» غير متوافق مع نوعه المحاسبي`);
    const dimensionChecks: Array<[string, unknown, object]> = [
      ["تصنيف الإيضاح", account.noteClass, NOTE_CLASSIFICATIONS],
      ["تصنيف التدفق النقدي", account.cashFlowClass, CASH_FLOW_CLASSIFICATIONS],
      ["التصنيف الضريبي", account.taxClass, TAX_CLASSIFICATIONS],
      ["نوع الطرف المقابل", account.counterpartyClass, COUNTERPARTY_CLASSIFICATIONS],
      ["غرض الاحتفاظ", account.holdingPurpose, HOLDING_PURPOSES],
      ["ثقة الربط", account.mappingConfidence, MAPPING_CONFIDENCE_LEVELS],
    ];
    dimensionChecks.forEach(([label, value, catalog]) => {
      if (value !== undefined && (typeof value !== "string" || !Object.hasOwn(catalog, value)))
        throw new Error(`${label} للحساب «${account.name}» غير صالح`);
    });
    if (
      account.mappingSource !== undefined &&
      !["default", "inferred", "imported", "rule", "manual"].includes(account.mappingSource)
    )
      throw new Error(`مصدر الربط للحساب «${account.name}» غير صالح`);
    if (
      account.zakatClass !== undefined &&
      (!Object.hasOwn(ZAKAT_ACCOUNT_CLASSIFICATIONS, account.zakatClass) ||
        !validZakatClassification(account.type, account.zakatClass))
    )
      throw new Error(`التصنيف الزكوي للحساب «${account.name}» غير متوافق مع نوعه المحاسبي`);
    parseAmount(account.debit);
    parseAmount(account.credit);
    if (account.priorDebit !== undefined) parseAmount(account.priorDebit);
    if (account.priorCredit !== undefined) parseAmount(account.priorCredit);
    if (account.openingBalance !== undefined) parseAmount(account.openingBalance);
    if (account.allocations?.length) {
      const allocationIds = new Set<string>();
      account.allocations.forEach((rawAllocation, allocationIndex) => {
        const allocation = normalizeAccountAllocation(rawAllocation);
        if (!allocation.id || allocationIds.has(allocation.id))
          throw new Error(
            `معرّف توزيع مكرر أو فارغ في الحساب «${account.name}» عند السطر ${allocationIndex + 1}`,
          );
        allocationIds.add(allocation.id);
        const targetType = STATEMENT_CLASSIFICATIONS[allocation.statementClass].accountType;
        if (accountClassificationFamily(targetType) !== accountClassificationFamily(account.type))
          throw new Error(
            `بند التوزيع «${allocation.label || allocationIndex + 1}» في الحساب «${account.name}» لا ينتمي إلى عائلة الحساب المحاسبية`,
          );
        parseAmount(allocation.amount);
        parseAmount(allocation.priorAmount);
        if (!validZakatClassification(targetType, allocation.zakatClass))
          throw new Error(
            `التصنيف الزكوي لتوزيع «${allocation.label || allocationIndex + 1}» في الحساب «${account.name}» غير متوافق مع بند العرض`,
          );
      });
      const totals = accountAllocationTotals(account);
      if (!totals.balanced)
        throw new Error(
          `توزيع الحساب «${account.name}» لا يساوي رصيده: فرق الحالي ${totals.variance.toFixed(2)} وفرق المقارن ${totals.priorVariance.toFixed(2)}`,
        );
    }
  });
}

export function createProjectSnapshot(
  company: CompanyProfile,
  accounts: Account[],
  zakatRows: ZakatWorkpaperRow[] = [],
  zakatProfile: ZakatProfile = DEFAULT_ZAKAT_PROFILE,
  zakatCertification: ZakatCertification = DEFAULT_ZAKAT_CERTIFICATION,
  cashFlowAdjustments: CashFlowAdjustment[] = [],
  noteDisclosures: NoteDisclosure[] = [],
  reportApproval: ReportApproval = DEFAULT_REPORT_APPROVAL,
  finalReviewActions: FinalReviewAction[] = [],
): ProjectSnapshot {
  validateProject(company, accounts);
  const normalizedRows = zakatRows.map((row) =>
    row.rule === "profit" && !row.profitType ? { ...row, profitType: "legacy" as const } : row,
  );
  zakatWorkpaper(company, accounts, normalizedRows, zakatProfile, zakatCertification);
  const cashFlowAdjustmentIds = new Set<string>();
  const noteDisclosureIds = new Set<string>();
  const disclosedNoteClasses = new Set<string>();
  const finalReviewActionIds = new Set<string>();
  const normalizedReportApproval = normalizeReportApproval(reportApproval);
  validateReportApproval(normalizedReportApproval);
  const content: ProjectSnapshotContent = {
    schemaVersion: 30,
    company: { ...company },
    accounts: accounts.map((account) => {
      const normalized = normalizeAccountClassification({ ...account });
      if (normalized.allocations)
        normalized.allocations = normalized.allocations.map((allocation) => ({ ...allocation }));
      return normalized;
    }),
    zakatRows: normalizedRows.map((row) => ({
      ...row,
      ...(row.article60 ? { article60: { ...row.article60 } } : {}),
      ...(row.article61 ? { article61: { ...row.article61 } } : {}),
      ...(row.expenseAcceptance ? { expenseAcceptance: { ...row.expenseAcceptance } } : {}),
      ...(row.article64 ? { article64: { ...row.article64 } } : {}),
      ...(row.badDebt ? { badDebt: { ...row.badDebt } } : {}),
      ...(row.fixedAssetDeduction ? { fixedAssetDeduction: { ...row.fixedAssetDeduction } } : {}),
      ...(row.intangibleDeduction ? { intangibleDeduction: { ...row.intangibleDeduction } } : {}),
      ...(row.investmentDeduction ? { investmentDeduction: { ...row.investmentDeduction } } : {}),
      ...(row.liabilityAddition ? { liabilityAddition: { ...row.liabilityAddition } } : {}),
      ...(row.provisionAddition ? { provisionAddition: { ...row.provisionAddition } } : {}),
      ...(row.equityEquivalent ? { equityEquivalent: { ...row.equityEquivalent } } : {}),
      ...(row.equityTreatment ? { equityTreatment: { ...row.equityTreatment } } : {}),
      ...(row.receivableDeduction ? { receivableDeduction: { ...row.receivableDeduction } } : {}),
      ...(row.specialAssetDeduction
        ? { specialAssetDeduction: { ...row.specialAssetDeduction } }
        : {}),
    })),
    zakatProfile: {
      ...zakatProfile,
      financeActivity: {
        ...zakatProfile.financeActivity,
        sources: { ...zakatProfile.financeActivity.sources },
        nonZakatAssets: { ...zakatProfile.financeActivity.nonZakatAssets },
      },
      estimatedActivity: { ...zakatProfile.estimatedActivity },
      consolidatedFiling: {
        ...zakatProfile.consolidatedFiling,
        members: zakatProfile.consolidatedFiling.members.map((member) => ({ ...member })),
        eliminations: zakatProfile.consolidatedFiling.eliminations.map((elimination) => ({
          ...elimination,
        })),
      },
      mergerDetails: {
        ...zakatProfile.mergerDetails,
        parties: zakatProfile.mergerDetails.parties.map((party) => ({ ...party })),
      },
      filingCompliance: { ...zakatProfile.filingCompliance },
    },
    zakatCertification: { ...zakatCertification },
    cashFlowAdjustments: cashFlowAdjustments.map((adjustment, index) => {
      if (!validCashFlowAdjustment(adjustment))
        throw new Error(`تسوية التدفق النقدي رقم ${index + 1} غير صالحة`);
      if (!adjustment.id || cashFlowAdjustmentIds.has(adjustment.id))
        throw new Error(`معرّف تسوية التدفق النقدي رقم ${index + 1} مكرر أو فارغ`);
      cashFlowAdjustmentIds.add(adjustment.id);
      parseAmount(adjustment.amount);
      return { ...adjustment };
    }),
    noteDisclosures: noteDisclosures.map((disclosure, index) => {
      if (!validNoteDisclosure(disclosure))
        throw new Error(`إجابة الإيضاح رقم ${index + 1} غير صالحة`);
      if (!disclosure.id || noteDisclosureIds.has(disclosure.id))
        throw new Error(`معرّف إجابة الإيضاح رقم ${index + 1} مكرر أو فارغ`);
      if (disclosedNoteClasses.has(disclosure.noteClass))
        throw new Error(
          `توجد أكثر من إجابة للإيضاح «${NOTE_CLASSIFICATIONS[disclosure.noteClass]}»`,
        );
      noteDisclosureIds.add(disclosure.id);
      disclosedNoteClasses.add(disclosure.noteClass);
      return { ...disclosure };
    }),
    reportApproval: { ...normalizedReportApproval },
    finalReviewActions: finalReviewActions.map((action, index) => {
      if (!validFinalReviewAction(action))
        throw new Error(`إجراء المراجعة النهائية رقم ${index + 1} غير صالح`);
      if (finalReviewActionIds.has(action.requirementId))
        throw new Error(`يوجد إجراء مراجعة نهائية مكرر للمتطلب «${action.requirementId}»`);
      finalReviewActionIds.add(action.requirementId);
      return { ...action };
    }),
  };
  return { ...content, auditFingerprint: createProjectAuditFingerprint(content) };
}

export function parseProjectSnapshot(text: string): ProjectSnapshot {
  const value: unknown = JSON.parse(text);
  if (
    !record(value) ||
    ![
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26,
      27, 28, 29, 30,
    ].includes(value["schemaVersion"] as number) ||
    !record(value["company"]) ||
    !Array.isArray(value["accounts"])
  )
    throw new Error("ملف المشروع غير مدعوم أو غير مكتمل");
  const sourceSchemaVersion = Number(value["schemaVersion"]);
  const sourceAuditFingerprint = value["auditFingerprint"];
  if (sourceSchemaVersion >= 29 && !validAuditFingerprint(sourceAuditFingerprint))
    throw new Error("بصمة التدقيق في ملف المشروع مفقودة أو غير صالحة");
  const company = value["company"];
  const companyKeys = [
    "name",
    "crNumber",
    "vatNumber",
    "fiscalYear",
    "periodStart",
    "periodEnd",
    "logo",
  ];
  if (companyKeys.some((key) => typeof company[key] !== "string"))
    throw new Error("بيانات المنشأة في ملف المشروع غير صالحة");
  if (
    value["accounts"].some(
      (a: unknown) =>
        !record(a) ||
        typeof a["id"] !== "string" ||
        typeof a["name"] !== "string" ||
        typeof a["type"] !== "string" ||
        typeof a["debit"] !== "string" ||
        typeof a["credit"] !== "string" ||
        (a["code"] !== undefined && typeof a["code"] !== "string") ||
        (a["priorDebit"] !== undefined && typeof a["priorDebit"] !== "string") ||
        (a["priorCredit"] !== undefined && typeof a["priorCredit"] !== "string") ||
        (a["openingBalance"] !== undefined && typeof a["openingBalance"] !== "string") ||
        (a["statementClass"] !== undefined &&
          (typeof a["statementClass"] !== "string" ||
            !Object.hasOwn(STATEMENT_CLASSIFICATIONS, a["statementClass"]))) ||
        (a["noteClass"] !== undefined &&
          (typeof a["noteClass"] !== "string" ||
            !Object.hasOwn(NOTE_CLASSIFICATIONS, a["noteClass"]))) ||
        (a["cashFlowClass"] !== undefined &&
          (typeof a["cashFlowClass"] !== "string" ||
            !Object.hasOwn(CASH_FLOW_CLASSIFICATIONS, a["cashFlowClass"]))) ||
        (a["taxClass"] !== undefined &&
          (typeof a["taxClass"] !== "string" ||
            !Object.hasOwn(TAX_CLASSIFICATIONS, a["taxClass"]))) ||
        (a["counterpartyClass"] !== undefined &&
          (typeof a["counterpartyClass"] !== "string" ||
            !Object.hasOwn(COUNTERPARTY_CLASSIFICATIONS, a["counterpartyClass"]))) ||
        (a["holdingPurpose"] !== undefined &&
          (typeof a["holdingPurpose"] !== "string" ||
            !Object.hasOwn(HOLDING_PURPOSES, a["holdingPurpose"]))) ||
        (a["mappingConfidence"] !== undefined &&
          (typeof a["mappingConfidence"] !== "string" ||
            !Object.hasOwn(MAPPING_CONFIDENCE_LEVELS, a["mappingConfidence"]))) ||
        (a["mappingSource"] !== undefined &&
          !["default", "inferred", "imported", "rule", "manual"].includes(
            String(a["mappingSource"]),
          )) ||
        (a["allocations"] !== undefined &&
          (!Array.isArray(a["allocations"]) ||
            a["allocations"].some((allocation: unknown) => !validAllocationRecord(allocation)))) ||
        (a["zakatClass"] !== undefined &&
          (typeof a["zakatClass"] !== "string" ||
            !Object.hasOwn(ZAKAT_ACCOUNT_CLASSIFICATIONS, a["zakatClass"]))) ||
        (a["zakatFlag"] !== undefined && typeof a["zakatFlag"] !== "boolean"),
    )
  )
    throw new Error("بيانات الحسابات في ملف المشروع غير صالحة");
  const cashFlowAdjustments: unknown =
    Number(value["schemaVersion"]) >= 24 ? value["cashFlowAdjustments"] : [];
  if (
    !Array.isArray(cashFlowAdjustments) ||
    cashFlowAdjustments.some((adjustment) => !validCashFlowAdjustment(adjustment))
  )
    throw new Error("بيانات تسويات التدفقات النقدية في ملف المشروع غير صالحة");
  (cashFlowAdjustments as CashFlowAdjustment[]).forEach((adjustment) =>
    parseAmount(adjustment.amount),
  );
  const noteDisclosures: unknown =
    Number(value["schemaVersion"]) >= 25 ? value["noteDisclosures"] : [];
  if (
    !Array.isArray(noteDisclosures) ||
    noteDisclosures.some((disclosure) => !validNoteDisclosure(disclosure))
  )
    throw new Error("بيانات استبيانات الإيضاحات في ملف المشروع غير صالحة");
  if (Number(value["schemaVersion"]) >= 27 && !record(value["reportApproval"]))
    throw new Error("بيانات اعتماد حزمة القوائم غير صالحة");
  const reportApproval =
    Number(value["schemaVersion"]) >= 27
      ? (value["reportApproval"] as unknown as ReportApproval)
      : DEFAULT_REPORT_APPROVAL;
  validateReportApproval(reportApproval);
  const finalReviewActions: unknown = sourceSchemaVersion >= 30 ? value["finalReviewActions"] : [];
  if (
    !Array.isArray(finalReviewActions) ||
    finalReviewActions.some((action) => !validFinalReviewAction(action)) ||
    new Set((finalReviewActions as FinalReviewAction[]).map((action) => action.requirementId))
      .size !== finalReviewActions.length
  )
    throw new Error("بيانات سجل المراجعة النهائية في ملف المشروع غير صالحة");
  const rows: unknown = value["schemaVersion"] === 1 ? [] : value["zakatRows"];
  if (
    !Array.isArray(rows) ||
    rows.some(
      (row: unknown) =>
        !record(row) ||
        typeof row["id"] !== "string" ||
        typeof row["rule"] !== "string" ||
        !Object.hasOwn(ZAKAT_RULES, row["rule"]) ||
        typeof row["amount"] !== "string" ||
        typeof row["accountId"] !== "string" ||
        (row["allocationId"] !== undefined && typeof row["allocationId"] !== "string") ||
        typeof row["evidence"] !== "string" ||
        typeof row["reviewed"] !== "boolean" ||
        (row["profitType"] !== undefined &&
          (typeof row["profitType"] !== "string" ||
            !Object.hasOwn(ZAKAT_PROFIT_ADJUSTMENTS, row["profitType"]))) ||
        (Number(value["schemaVersion"]) >= 6 &&
          row["rule"] === "profit" &&
          typeof row["profitType"] !== "string") ||
        (row["article60"] !== undefined &&
          (!record(row["article60"]) ||
            typeof row["article60"]["declaredRevenue"] !== "string" ||
            typeof row["article60"]["verifiedRevenue"] !== "string" ||
            typeof row["article60"]["declaredGrossProfit"] !== "string")) ||
        (row["article61"] !== undefined &&
          (!record(row["article61"]) ||
            typeof row["article61"]["declaredExpense"] !== "string" ||
            typeof row["article61"]["verifiedExpense"] !== "string")) ||
        (row["expenseAcceptance"] !== undefined &&
          (!record(row["expenseAcceptance"]) ||
            typeof row["expenseAcceptance"]["expenseAmount"] !== "string" ||
            typeof row["expenseAcceptance"]["actual"] !== "boolean" ||
            typeof row["expenseAcceptance"]["activityRelated"] !== "boolean" ||
            typeof row["expenseAcceptance"]["documented"] !== "boolean" ||
            typeof row["expenseAcceptance"]["category"] !== "string" ||
            !Object.hasOwn(EXPENSE_CATEGORIES, row["expenseAcceptance"]["category"]) ||
            typeof row["expenseAcceptance"]["categoryConditionsVerified"] !== "boolean")) ||
        (row["article64"] !== undefined &&
          (!record(row["article64"]) ||
            !["revenue", "expense"].includes(String(row["article64"]["itemKind"])) ||
            typeof row["article64"]["recordedAmount"] !== "string" ||
            typeof row["article64"]["trueAmount"] !== "string" ||
            typeof row["article64"]["valuationBasis"] !== "string")) ||
        (row["badDebt"] !== undefined &&
          (!record(row["badDebt"]) ||
            typeof row["badDebt"]["debtAmount"] !== "string" ||
            typeof row["badDebt"]["annualRevenue"] !== "string" ||
            typeof row["badDebt"]["auditorCertificate"] !== "boolean" ||
            typeof row["badDebt"]["revenueRecognized"] !== "boolean" ||
            typeof row["badDebt"]["businessRelated"] !== "boolean" ||
            typeof row["badDebt"]["notRelatedParty"] !== "boolean" ||
            typeof row["badDebt"]["finalInsolvencyJudgment"] !== "boolean")) ||
        (row["fixedAssetDeduction"] !== undefined &&
          (!record(row["fixedAssetDeduction"]) ||
            typeof row["fixedAssetDeduction"]["netBookValue"] !== "string" ||
            typeof row["fixedAssetDeduction"]["category"] !== "string" ||
            !Object.hasOwn(FIXED_ASSET_CATEGORIES, row["fixedAssetDeduction"]["category"]) ||
            typeof row["fixedAssetDeduction"]["listedInStatements"] !== "boolean" ||
            typeof row["fixedAssetDeduction"]["heldForUse"] !== "boolean" ||
            typeof row["fixedAssetDeduction"]["registeredToTaxpayer"] !== "boolean" ||
            ![
              "none",
              "transferObstacle",
              "businessUse",
              "capitalContribution",
              "recognizedIncomeExpense",
            ].includes(String(row["fixedAssetDeduction"]["unregisteredException"])) ||
            typeof row["fixedAssetDeduction"]["categoryConditionsVerified"] !== "boolean")) ||
        (row["intangibleDeduction"] !== undefined &&
          (!record(row["intangibleDeduction"]) ||
            typeof row["intangibleDeduction"]["netBookValue"] !== "string" ||
            typeof row["intangibleDeduction"]["listedInStatements"] !== "boolean" ||
            typeof row["intangibleDeduction"]["heldForNonTrading"] !== "boolean")) ||
        (row["investmentDeduction"] !== undefined &&
          (!record(row["investmentDeduction"]) ||
            typeof row["investmentDeduction"]["carryingAmount"] !== "string" ||
            typeof row["investmentDeduction"]["category"] !== "string" ||
            !Object.hasOwn(INVESTMENT_CATEGORIES, row["investmentDeduction"]["category"]) ||
            typeof row["investmentDeduction"]["classifiedNonCurrent"] !== "boolean" ||
            typeof row["investmentDeduction"]["heldForNonTrading"] !== "boolean" ||
            typeof row["investmentDeduction"]["investeeRegistered"] !== "boolean" ||
            typeof row["investmentDeduction"]["investeeSubjectToZakat"] !== "boolean" ||
            typeof row["investmentDeduction"]["zakatPaidSeparately"] !== "boolean" ||
            typeof row["investmentDeduction"]["auditorCertified"] !== "boolean" ||
            typeof row["investmentDeduction"]["minimumBaseApplied"] !== "boolean" ||
            typeof row["investmentDeduction"]["fundOwnerZakatIncluded"] !== "boolean" ||
            typeof row["investmentDeduction"]["whollyOwnedByZakatTaxpayers"] !== "boolean" ||
            typeof row["investmentDeduction"]["article46Alternative"] !== "boolean" ||
            typeof row["investmentDeduction"]["ownershipPercent"] !== "string" ||
            typeof row["investmentDeduction"]["unableCalculateZakat"] !== "boolean" ||
            typeof row["investmentDeduction"]["unableAccessDetails"] !== "boolean" ||
            typeof row["investmentDeduction"]["unableProvideAuditor"] !== "boolean")) ||
        (row["liabilityAddition"] !== undefined &&
          (!record(row["liabilityAddition"]) ||
            typeof row["liabilityAddition"]["closingBalance"] !== "string" ||
            typeof row["liabilityAddition"]["category"] !== "string" ||
            !Object.hasOwn(LIABILITY_CATEGORIES, row["liabilityAddition"]["category"]) ||
            typeof row["liabilityAddition"]["currentAssets"] !== "string" ||
            typeof row["liabilityAddition"]["currentLiabilities"] !== "string" ||
            typeof row["liabilityAddition"]["renewedSameCreditorPurpose"] !== "boolean" ||
            !["notApplicable", "listed", "unlisted", "singleOwner"].includes(
              String(row["liabilityAddition"]["companyKind"]),
            ) ||
            typeof row["liabilityAddition"]["auditedStatements"] !== "boolean" ||
            typeof row["liabilityAddition"]["classifiedAsLiability"] !== "boolean" ||
            typeof row["liabilityAddition"]["fixedRepaymentTerm"] !== "boolean" ||
            typeof row["liabilityAddition"]["marketRateReturn"] !== "boolean" ||
            typeof row["liabilityAddition"]["notSoleControl"] !== "boolean")) ||
        (row["provisionAddition"] !== undefined &&
          (!record(row["provisionAddition"]) ||
            typeof row["provisionAddition"]["closingBalance"] !== "string" ||
            typeof row["provisionAddition"]["category"] !== "string" ||
            !Object.hasOwn(PROVISION_CATEGORIES, row["provisionAddition"]["category"]))) ||
        (row["equityEquivalent"] !== undefined &&
          (!record(row["equityEquivalent"]) ||
            typeof row["equityEquivalent"]["closingBalance"] !== "string" ||
            typeof row["equityEquivalent"]["category"] !== "string" ||
            !Object.hasOwn(EQUITY_EQUIVALENT_CATEGORIES, row["equityEquivalent"]["category"]) ||
            !["listed", "unlisted", "singleOwner"].includes(
              String(row["equityEquivalent"]["companyKind"]),
            ) ||
            typeof row["equityEquivalent"]["auditedStatements"] !== "boolean" ||
            typeof row["equityEquivalent"]["classifiedAsLiability"] !== "boolean" ||
            typeof row["equityEquivalent"]["fixedRepaymentTerm"] !== "boolean" ||
            typeof row["equityEquivalent"]["marketRateReturn"] !== "boolean" ||
            typeof row["equityEquivalent"]["notSoleControl"] !== "boolean" ||
            typeof row["equityEquivalent"]["authorityDistributionDecision"] !== "boolean" ||
            typeof row["equityEquivalent"]["depositedDuringYear"] !== "boolean" ||
            typeof row["equityEquivalent"]["classificationBasis"] !== "string")) ||
        (row["receivableDeduction"] !== undefined &&
          (!record(row["receivableDeduction"]) ||
            typeof row["receivableDeduction"]["carryingAmount"] !== "string" ||
            typeof row["receivableDeduction"]["category"] !== "string" ||
            !Object.hasOwn(RECEIVABLE_CATEGORIES, row["receivableDeduction"]["category"]) ||
            !["notApplicable", "listed", "unlisted", "singleOwner"].includes(
              String(row["receivableDeduction"]["borrowerKind"]),
            ) ||
            typeof row["receivableDeduction"]["borrowerFinancialStatements"] !== "boolean" ||
            typeof row["receivableDeduction"]["repaymentTermUnspecified"] !== "boolean" ||
            typeof row["receivableDeduction"]["returnNotMarketRate"] !== "boolean" ||
            typeof row["receivableDeduction"]["taxpayerFullControl"] !== "boolean" ||
            typeof row["receivableDeduction"]["borrowerRegistered"] !== "boolean" ||
            typeof row["receivableDeduction"]["borrowerSubjectToZakat"] !== "boolean" ||
            typeof row["receivableDeduction"]["governmentDelayProven"] !== "boolean" ||
            typeof row["receivableDeduction"]["entitlementDocuments"] !== "boolean" ||
            typeof row["receivableDeduction"]["classifiedCurrent"] !== "boolean" ||
            typeof row["receivableDeduction"]["financeLeaseBotProject"] !== "boolean" ||
            typeof row["receivableDeduction"]["noOffsetApplied"] !== "boolean")) ||
        (row["specialAssetDeduction"] !== undefined &&
          (!record(row["specialAssetDeduction"]) ||
            typeof row["specialAssetDeduction"]["carryingAmount"] !== "string" ||
            typeof row["specialAssetDeduction"]["category"] !== "string" ||
            !Object.hasOwn(SPECIAL_ASSET_CATEGORIES, row["specialAssetDeduction"]["category"]) ||
            typeof row["specialAssetDeduction"]["listedInStatements"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["classifiedNonCurrent"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["heldForSale"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["notForSale"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["notPartOfFinalProduct"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["employeeHousingPurpose"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["interestFreeOrDeferredSale"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["noFinancialProfitOrExtraFees"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["unitPriceNotAboveCost"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["noEarlyTerminationExtras"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["heldForNonTrading"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["issuerTreatsAsCapital"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["issuerDeclaration"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["legallyRequiredDeposit"] !== "boolean" ||
            typeof row["specialAssetDeduction"]["noReturn"] !== "boolean")) ||
        (row["equityTreatment"] !== undefined &&
          (!record(row["equityTreatment"]) ||
            typeof row["equityTreatment"]["amount"] !== "string" ||
            typeof row["equityTreatment"]["category"] !== "string" ||
            !Object.hasOwn(EQUITY_TREATMENT_CATEGORIES, row["equityTreatment"]["category"]) ||
            typeof row["equityTreatment"]["authorityDecision"] !== "boolean" ||
            typeof row["equityTreatment"]["paidDuringYear"] !== "boolean" ||
            typeof row["equityTreatment"]["noTaxAvoidancePurpose"] !== "boolean" ||
            typeof row["equityTreatment"]["includedInEquity"] !== "boolean" ||
            typeof row["equityTreatment"]["classifiedInEquity"] !== "boolean" ||
            typeof row["equityTreatment"]["extraordinaryAssemblyApproved"] !== "boolean" ||
            typeof row["equityTreatment"]["approvedEmployeePolicy"] !== "boolean")),
    )
  )
    throw new Error("بيانات ورقة الزكاة في ملف المشروع غير صالحة");
  const normalizedRows = (rows as ZakatWorkpaperRow[]).map((row) =>
    row.rule === "profit" && !row.profitType ? { ...row, profitType: "legacy" as const } : row,
  );
  const sourceProfile: unknown =
    Number(value["schemaVersion"]) >= 3 ? value["zakatProfile"] : DEFAULT_ZAKAT_PROFILE;
  if (
    Number(value["schemaVersion"]) >= 28 &&
    (!record(sourceProfile) || typeof sourceProfile["ruleSetId"] !== "string")
  )
    throw new Error("إصدار قواعد الزكاة في ملف المشروع غير صالح");
  const sourceFinanceActivity = record(sourceProfile) ? sourceProfile["financeActivity"] : null;
  const sourceEstimatedActivity = record(sourceProfile) ? sourceProfile["estimatedActivity"] : null;
  const sourceConsolidatedFiling = record(sourceProfile)
    ? sourceProfile["consolidatedFiling"]
    : null;
  const sourceMergerDetails = record(sourceProfile) ? sourceProfile["mergerDetails"] : null;
  const sourceFilingCompliance = record(sourceProfile) ? sourceProfile["filingCompliance"] : null;
  const profile: unknown = record(sourceProfile)
    ? {
        ...DEFAULT_ZAKAT_PROFILE,
        ...sourceProfile,
        financeActivity: record(sourceFinanceActivity)
          ? {
              ...DEFAULT_FINANCE_ACTIVITY,
              ...sourceFinanceActivity,
              sources: record(sourceFinanceActivity["sources"])
                ? { ...DEFAULT_FINANCE_ACTIVITY.sources, ...sourceFinanceActivity["sources"] }
                : DEFAULT_FINANCE_ACTIVITY.sources,
              nonZakatAssets: record(sourceFinanceActivity["nonZakatAssets"])
                ? {
                    ...DEFAULT_FINANCE_ACTIVITY.nonZakatAssets,
                    ...sourceFinanceActivity["nonZakatAssets"],
                  }
                : DEFAULT_FINANCE_ACTIVITY.nonZakatAssets,
            }
          : DEFAULT_FINANCE_ACTIVITY,
        estimatedActivity: record(sourceEstimatedActivity)
          ? { ...DEFAULT_ESTIMATED_ACTIVITY, ...sourceEstimatedActivity }
          : DEFAULT_ESTIMATED_ACTIVITY,
        consolidatedFiling: record(sourceConsolidatedFiling)
          ? {
              ...DEFAULT_CONSOLIDATED_FILING,
              ...sourceConsolidatedFiling,
              members: Array.isArray(sourceConsolidatedFiling["members"])
                ? sourceConsolidatedFiling["members"]
                : [],
              eliminations: Array.isArray(sourceConsolidatedFiling["eliminations"])
                ? sourceConsolidatedFiling["eliminations"]
                : [],
            }
          : DEFAULT_CONSOLIDATED_FILING,
        mergerDetails: record(sourceMergerDetails)
          ? {
              ...DEFAULT_MERGER_DETAILS,
              ...sourceMergerDetails,
              parties: Array.isArray(sourceMergerDetails["parties"])
                ? sourceMergerDetails["parties"]
                : [],
            }
          : DEFAULT_MERGER_DETAILS,
        filingCompliance: record(sourceFilingCompliance)
          ? { ...DEFAULT_FILING_COMPLIANCE, ...sourceFilingCompliance }
          : DEFAULT_FILING_COMPLIANCE,
      }
    : sourceProfile;
  if (
    !record(profile) ||
    typeof profile["ruleSetId"] !== "string" ||
    !Object.hasOwn(ZAKAT_RULE_SETS, profile["ruleSetId"]) ||
    !["accounts", "estimated"].includes(String(profile["method"])) ||
    !["standard", "finance"].includes(String(profile["activity"])) ||
    !["fullZakat", "mixed"].includes(String(profile["ownership"])) ||
    typeof profile["zakatOwnershipPercent"] !== "string" ||
    typeof profile["incomeTaxOwnershipPercent"] !== "string" ||
    typeof profile["ownershipEvidence"] !== "string" ||
    typeof profile["ownershipRegisterVerified"] !== "boolean" ||
    typeof profile["indirectOwnershipReviewed"] !== "boolean" ||
    typeof profile["listedMarketExceptionReviewed"] !== "boolean" ||
    !validFinanceActivity(profile["financeActivity"]) ||
    !validEstimatedActivity(profile["estimatedActivity"]) ||
    !validConsolidatedFiling(profile["consolidatedFiling"]) ||
    !validMergerDetails(profile["mergerDetails"]) ||
    !validFilingCompliance(profile["filingCompliance"]) ||
    !["standalone", "consolidated"].includes(String(profile["filing"])) ||
    !["normal", "first", "final", "merger"].includes(String(profile["periodKind"])) ||
    !["gregorian", "hijri"].includes(String(profile["yearBasis"]))
  )
    throw new Error("بيانات نطاق المكلف الزكوي غير صالحة");
  const sourceCertification: unknown =
    Number(value["schemaVersion"]) >= 5 ? value["zakatCertification"] : DEFAULT_ZAKAT_CERTIFICATION;
  if (
    !record(sourceCertification) ||
    typeof sourceCertification["reviewerName"] !== "string" ||
    typeof sourceCertification["reviewedAt"] !== "string" ||
    Object.keys(ZAKAT_CERTIFICATION_LABELS).some(
      (key) => typeof sourceCertification[key] !== "boolean",
    )
  )
    throw new Error("بيانات اعتماد ورقة الزكاة غير صالحة");
  const snapshot = value as unknown as ProjectSnapshot;
  validateProject(snapshot.company, snapshot.accounts);
  const normalizedAccounts = snapshot.accounts.map(normalizeAccountClassification);
  validateProject(snapshot.company, normalizedAccounts);
  const restored = createProjectSnapshot(
    snapshot.company,
    normalizedAccounts,
    normalizedRows,
    profile as unknown as ZakatProfile,
    sourceCertification as unknown as ZakatCertification,
    cashFlowAdjustments as CashFlowAdjustment[],
    noteDisclosures as NoteDisclosure[],
    reportApproval,
    finalReviewActions as FinalReviewAction[],
  );
  const fingerprintToVerify =
    sourceSchemaVersion === 29
      ? createProjectAuditFingerprint({
          schemaVersion: 29,
          company: restored.company,
          accounts: restored.accounts,
          zakatRows: restored.zakatRows,
          zakatProfile: restored.zakatProfile,
          zakatCertification: restored.zakatCertification,
          cashFlowAdjustments: restored.cashFlowAdjustments,
          noteDisclosures: restored.noteDisclosures,
          reportApproval: restored.reportApproval,
        })
      : restored.auditFingerprint;
  if (
    sourceSchemaVersion >= 29 &&
    validAuditFingerprint(sourceAuditFingerprint) &&
    (Object.keys(fingerprintToVerify) as Array<keyof AuditFingerprint>).some(
      (key) => fingerprintToVerify[key] !== sourceAuditFingerprint[key],
    )
  )
    throw new Error("فشلت مطابقة بصمة التدقيق؛ ربما تغير محتوى ملف المشروع بعد حفظه أو تعرض للتلف");
  return restored;
}
