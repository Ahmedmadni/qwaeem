import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import * as XLSX from "xlsx";
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_COMPANY,
  FULL_DEFAULT_ACCOUNT_TEMPLATE,
  NOTE_CLASSIFICATIONS,
  STATEMENT_CLASSIFICATIONS,
  ZAKAT_ACCOUNT_CLASSIFICATIONS,
  accountClassificationIssues,
  accountPresentationSlices,
  applyAccountStatementClassification,
  balanceSheet,
  cashFlowStatement,
  clientMissingRequirements,
  classificationDefaults,
  classificationReviewSummary,
  completeStatementAccounts,
  confirmAccountClassification,
  createAccountAllocation,
  createCashFlowAdjustment,
  createNoteDisclosure,
  deliveryReadinessReport,
  equityChangesStatement,
  financialNoteReferenceMap,
  generateNotes,
  incomeStatement,
  noteDisclosureRequirements,
  noteDisclosureSchedules,
  parseAmount,
  parseTrialBalanceFile,
  suggestAccountClassification,
  trialBalanceTotals,
  validZakatClassification,
} from "../src/lib/accounting.ts";
import { buildDocxArchive, buildExportHtml } from "../src/lib/export-doc.ts";
import {
  compareProjectSnapshots,
  createProjectAuditFingerprint,
  createProjectSnapshot,
  parseProjectSnapshot,
} from "../src/lib/project.ts";
import {
  buildProjectComparisonWorkbook,
  compareProjectSnapshotsDetailed,
} from "../src/lib/project-comparison.ts";
import { canonicalStringify, sha256Hex } from "../src/lib/audit-fingerprint.ts";
import {
  buildFinalReviewWorkbook,
  finalReviewRegister,
  syncFinalReviewActions,
  updateFinalReviewAction,
  validFinalReviewAction,
} from "../src/lib/final-review.ts";
import {
  DEFAULT_REPORT_APPROVAL,
  invalidateReportApproval,
  reportApprovalReadiness,
  validateReportApproval,
} from "../src/lib/report-approval.ts";
import {
  applyClassificationRules,
  classificationClientKey,
  classificationRuleLibrary,
  createClassificationRule,
  normalizeClassificationRuleName,
  parseClassificationRuleLibrary,
  upsertClassificationRules,
} from "../src/lib/classification-rules.ts";
import {
  DEFAULT_ESTIMATED_ACTIVITY,
  DEFAULT_CONSOLIDATED_FILING,
  DEFAULT_MERGER_DETAILS,
  DEFAULT_FILING_COMPLIANCE,
  DEFAULT_FINANCE_ACTIVITY,
  EMPTY_SPECIAL_ASSET_DEDUCTION,
  DEFAULT_ZAKAT_CERTIFICATION,
  DEFAULT_ZAKAT_PROFILE,
  CURRENT_ZAKAT_RULE_SET_ID,
  ZAKAT_RULE_SETS,
  ZAKAT_ENGINE_VALIDATION_PROFILE,
  ZAKAT_RETURN_SECTION_LABELS,
  article60Calculation,
  article61Calculation,
  article64Calculation,
  badDebtAssessment,
  expenseAcceptanceAssessment,
  fixedAssetDeductionAssessment,
  financialPeriodDays,
  estimatedActivityAssessment,
  consolidatedFilingAssessment,
  financeActivityAssessment,
  intangibleDeductionAssessment,
  investmentDeductionAssessment,
  liabilityAdditionAssessment,
  ownershipAssessment,
  provisionAdditionAssessment,
  equityEquivalentAssessment,
  equityTreatmentAssessment,
  receivableDeductionAssessment,
  specialAssetDeductionAssessment,
  zakatRate,
  zakatEngineValidationReport,
  zakatReturnMappingReport,
  zakatScope,
  zakatWorkpaper,
  type ZakatProfile,
  type ZakatWorkpaperRow,
} from "../src/lib/zakat-workpaper.ts";

const APPROVED_ZAKAT = {
  ...DEFAULT_ZAKAT_CERTIFICATION,
  reviewerName: "مراجع زكوي",
  reviewedAt: "2026-09-24",
  financialStatementsApproved: true,
  workpaperComplete: true,
  profitAdjustmentsReviewed: true,
  deductionConditionsVerified: true,
  liabilityClassificationVerified: true,
  relatedPartiesReviewed: true,
};

test("example trial balance reconciles through income and financial position", () => {
  const tb = trialBalanceTotals(DEFAULT_ACCOUNTS);
  const income = incomeStatement(DEFAULT_ACCOUNTS);
  const position = balanceSheet(DEFAULT_ACCOUNTS);
  assert.equal(tb.totalDebit, 1_484_000);
  assert.equal(tb.totalCredit, 1_484_000);
  assert.equal(tb.priorBalanced, true);
  assert.equal(income.totalZakat, 18_000);
  assert.equal(income.netIncomeBeforeZakat, 24_000);
  assert.equal(income.totalZakat, 18_000);
  assert.equal(income.netIncome, 6_000);
  assert.equal(position.totalAssets, 826_000);
  assert.equal(position.totalLiabilities, 418_000);
  assert.equal(position.totalEquity, 408_000);
  assert.equal(position.variance, 0);
  assert.equal(position.priorBalanced, true);
});

test("comparative profit rolls into comparative equity and reconciles the financial position", () => {
  const selectedIds = {
    asset: DEFAULT_ACCOUNTS.find((account) => account.type === "currentAsset")!.id,
    liability: DEFAULT_ACCOUNTS.find((account) => account.type === "currentLiability")!.id,
    equity: DEFAULT_ACCOUNTS.find((account) => account.type === "equity")!.id,
    revenue: DEFAULT_ACCOUNTS.find((account) => account.type === "revenue")!.id,
    expense: DEFAULT_ACCOUNTS.find((account) => account.type === "cogs")!.id,
  };
  const accounts = DEFAULT_ACCOUNTS.map((account) => ({
    ...account,
    debit: "0.00",
    credit: "0.00",
    openingBalance: account.id === selectedIds.equity ? "40.00" : "0.00",
    priorDebit:
      account.id === selectedIds.asset
        ? "100.00"
        : account.id === selectedIds.expense
          ? "20.00"
          : "0.00",
    priorCredit:
      account.id === selectedIds.liability
        ? "60.00"
        : account.id === selectedIds.equity
          ? "10.00"
          : account.id === selectedIds.revenue
            ? "50.00"
            : "0.00",
  }));

  const trialBalance = trialBalanceTotals(accounts);
  const position = balanceSheet(accounts);
  assert.equal(trialBalance.totalPriorDebit, 120);
  assert.equal(trialBalance.totalPriorCredit, 120);
  assert.equal(trialBalance.priorBalanced, true);
  assert.equal(position.priorNetIncome, 30);
  assert.equal(position.priorTotalAssets, 100);
  assert.equal(position.priorTotalLiabilities, 60);
  assert.equal(position.priorTotalEquity, 40);
  assert.equal(position.priorVariance, 0);
  assert.equal(position.priorBalanced, true);
  const equityChanges = equityChangesStatement(accounts);
  assert.equal(equityChanges.priorPeriodClosing, 40);
  assert.equal(equityChanges.openingPriorVariance, 0);
  assert.equal(equityChanges.openingReconciled, true);
  assert.equal(equityChanges.closingReconciled, true);
  assert.equal(equityChanges.balanced, true);
  assert.equal(
    deliveryReadinessReport(accounts).checks.find((check) => check.id === "equityChanges")?.ready,
    true,
  );
});

test("comparative imbalances block delivery and appear in client requirements", () => {
  const firstId = DEFAULT_ACCOUNTS[0]!.id;
  const accounts = DEFAULT_ACCOUNTS.map((account) => ({
    ...account,
    debit: "0.00",
    credit: "0.00",
    priorDebit: account.id === firstId ? "25.00" : "0.00",
    priorCredit: "0.00",
  }));

  const totals = trialBalanceTotals(accounts);
  assert.equal(totals.balanced, true);
  assert.equal(totals.priorBalanced, false);
  assert.equal(totals.priorVariance, 25);
  const readiness = deliveryReadinessReport(accounts);
  assert.equal(readiness.checks.find((check) => check.id === "trialBalance")?.ready, false);
  assert.match(
    readiness.checks.find((check) => check.id === "trialBalance")?.detail ?? "",
    /الفترة المقارنة/,
  );
  const requirements = clientMissingRequirements(accounts);
  assert.ok(requirements.some((item) => item.id === "trial-balance-prior"));
  assert.ok(requirements.some((item) => item.id === "financial-position-prior"));
});

test("statement export restores every taxonomy account with zero balances only", () => {
  const actual = [{ ...DEFAULT_ACCOUNTS[0]!, debit: "25.00", credit: "0.00" }];
  const completed = completeStatementAccounts(actual);
  assert.equal(completed.length, Object.keys(STATEMENT_CLASSIFICATIONS).length);
  assert.equal(
    new Set(completed.map((account) => account.statementClass)).size,
    Object.keys(STATEMENT_CLASSIFICATIONS).length,
  );
  const actualAccount = completed.find((account) => account.id === actual[0]!.id);
  assert.equal(actualAccount?.debit, "25.00");
  assert.ok(
    completed
      .filter((account) => account.id !== actual[0]!.id)
      .every(
        (account) =>
          account.debit === "0.00" &&
          account.credit === "0.00" &&
          account.priorDebit === "0.00" &&
          account.priorCredit === "0.00",
      ),
  );
  assert.equal(trialBalanceTotals(completed).totalDebit, 25);
});

test("full default chart covers all classifications in order with a zakat mapping", () => {
  const classifications = Object.entries(STATEMENT_CLASSIFICATIONS).sort(
    ([, left], [, right]) => left.order - right.order,
  );
  assert.equal(FULL_DEFAULT_ACCOUNT_TEMPLATE.length, classifications.length);
  assert.deepEqual(
    FULL_DEFAULT_ACCOUNT_TEMPLATE.map((account) => account.statementClass),
    classifications.map(([statementClass]) => statementClass),
  );
  assert.equal(new Set(FULL_DEFAULT_ACCOUNT_TEMPLATE.map((account) => account.code)).size, 93);
  assert.ok(
    FULL_DEFAULT_ACCOUNT_TEMPLATE.every((account) => account.zakatClass !== "unclassified"),
  );
});

test("Word and PDF wrapper defines a company cover and hard page breaks", () => {
  const html = buildExportHtml(
    '<section class="print-cover">company</section><section class="print-page">statement</section>',
    DEFAULT_COMPANY,
  );
  assert.match(html, /\.print-cover\{page-break-after:always/);
  assert.match(html, /\.print-page\{page-break-before:always/);
  assert.match(html, /thead\{display:table-header-group/);
  assert.match(html, /tfoot\{display:table-footer-group/);
  assert.match(html, /h2,h3\{page-break-after:avoid/);
  assert.match(html, /\.allow-page-break\{page-break-inside:auto!important/);
  assert.match(html, /data-report-status="draft"/);
  assert.match(html, /class="print-cover"/);
});

test("equity changes reconcile opening balances, movements and financial position", () => {
  const statement = equityChangesStatement(DEFAULT_ACCOUNTS);
  assert.equal(statement.totalOpening, 396_000);
  assert.equal(statement.totalMovement, 12_000);
  assert.equal(statement.totalClosing, balanceSheet(DEFAULT_ACCOUNTS).totalEquity);
  assert.equal(statement.closingReconciled, true);
  assert.equal(statement.openingReconciled, false);
  assert.equal(statement.openingPriorVariance, 396_000);
});

test("DOCX export is a real OOXML ZIP package with page numbering", () => {
  const archive = buildDocxArchive(
    "<w:p><w:r><w:t>قائمة اختبار</w:t></w:r></w:p>",
    DEFAULT_COMPANY,
  );
  assert.equal(String.fromCharCode(...archive.slice(0, 2)), "PK");
  const files = unzipSync(archive);
  assert.ok(files["word/document.xml"]);
  assert.ok(files["word/footer1.xml"]);
  assert.match(strFromU8(files["word/document.xml"]!), /قائمة اختبار/);
  assert.match(strFromU8(files["word/footer1.xml"]!), /PAGE/);
});

test("report package approval separates draft exports from complete final releases", () => {
  const draftReadiness = reportApprovalReadiness(DEFAULT_REPORT_APPROVAL);
  assert.equal(draftReadiness.effectiveStatus, "draft");
  assert.equal(draftReadiness.readyForFinal, false);
  assert.doesNotThrow(() => validateReportApproval(DEFAULT_REPORT_APPROVAL));

  const complete = {
    ...DEFAULT_REPORT_APPROVAL,
    status: "final" as const,
    version: "1.0",
    preparedBy: "معد القوائم",
    preparedAt: "2026-10-06",
    reviewedBy: "المراجع",
    reviewedAt: "2026-10-06",
    approvedBy: "صاحب الصلاحية",
    approvedAt: "2026-10-06",
  };
  assert.equal(reportApprovalReadiness(complete).effectiveStatus, "final");
  const restored = parseProjectSnapshot(
    JSON.stringify(
      createProjectSnapshot(
        DEFAULT_COMPANY,
        DEFAULT_ACCOUNTS,
        [],
        DEFAULT_ZAKAT_PROFILE,
        DEFAULT_ZAKAT_CERTIFICATION,
        [],
        [],
        complete,
      ),
    ),
  );
  assert.deepEqual(restored.reportApproval, complete);

  const incompleteFinal = { ...DEFAULT_REPORT_APPROVAL, status: "final" as const };
  assert.throws(() => validateReportApproval(incompleteFinal), /لا يمكن إصدار نسخة نهائية/);
  const invalidated = invalidateReportApproval(complete);
  assert.equal(invalidated.status, "draft");
  assert.equal(invalidated.reviewedAt, "");
  assert.equal(invalidated.approvedAt, "");

  const legacy = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  legacy["schemaVersion"] = 26;
  delete legacy["reportApproval"];
  assert.deepEqual(
    parseProjectSnapshot(JSON.stringify(legacy)).reportApproval,
    DEFAULT_REPORT_APPROVAL,
  );

  const malformed = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  delete (malformed["reportApproval"] as Record<string, unknown>)["preparedBy"];
  assert.throws(
    () => parseProjectSnapshot(JSON.stringify(malformed)),
    /بيانات اعتماد حزمة القوائم غير صالحة/,
  );
});

test("delivery readiness consolidates all final-release checks", () => {
  const readiness = deliveryReadinessReport(
    DEFAULT_ACCOUNTS,
    [],
    [],
    { ready: false, missingApprovals: ["اعتماد المختص الزكوي"] },
    DEFAULT_REPORT_APPROVAL,
  );

  assert.equal(readiness.checks.length, 9);
  assert.equal(readiness.readyForFinal, false);
  assert.equal(readiness.completed + readiness.pending, readiness.checks.length);
  assert.equal(readiness.checks.find((check) => check.id === "trialBalance")?.ready, true);
  assert.equal(readiness.checks.find((check) => check.id === "equityChanges")?.ready, false);
  assert.equal(readiness.checks.find((check) => check.id === "zakat")?.ready, false);
  assert.equal(readiness.checks.find((check) => check.id === "zakatEngine")?.ready, true);
  assert.match(
    readiness.checks.find((check) => check.id === "zakat")?.detail ?? "",
    /اعتماد المختص الزكوي/,
  );
  assert.equal(readiness.checks.find((check) => check.id === "approval")?.ready, false);
});

test("client missing-requirements list expands blockers into actionable rows", () => {
  const accounts = DEFAULT_ACCOUNTS.map((account, index) =>
    index === 0
      ? {
          ...account,
          mappingConfidence: "reviewRequired" as const,
          zakatClass: "unclassified" as const,
        }
      : account,
  );
  const requirements = clientMissingRequirements(
    accounts,
    [],
    [],
    {
      ready: false,
      issues: ["مرجع الملكية غير مكتمل"],
      missingApprovals: ["اسم المراجع"],
    },
    DEFAULT_REPORT_APPROVAL,
  );

  assert.ok(requirements.some((item) => item.area === "تصنيف الحسابات"));
  assert.ok(requirements.some((item) => item.area === "الإيضاحات"));
  assert.ok(requirements.some((item) => item.id === "equity-opening-reconciliation"));
  assert.ok(
    requirements.some((item) => item.area === "الزكاة" && item.detail === "مرجع الملكية غير مكتمل"),
  );
  assert.ok(requirements.some((item) => item.area === "الاعتماد"));
  assert.ok(requirements.every((item) => item.requiredAction && item.responsibleParty));
});

test("final review register tracks, reopens and automatically closes derived exceptions", () => {
  const requirements = clientMissingRequirements(
    DEFAULT_ACCOUNTS,
    [],
    [],
    { ready: false, issues: ["مرجع الملكية غير مكتمل"] },
    DEFAULT_REPORT_APPROVAL,
  );
  const firstTimestamp = "2026-10-13T05:00:00.000Z";
  let actions = syncFinalReviewActions(requirements, [], firstTimestamp);
  assert.equal(actions.length, requirements.length);
  assert.ok(actions.every(validFinalReviewAction));
  const target = actions.find((action) => action.area === "الزكاة")!;
  assert.equal(validFinalReviewAction({ ...target, status: "documented" }), false);
  assert.equal(validFinalReviewAction({ ...target, requirementDigest: "0".repeat(64) }), false);
  actions = updateFinalReviewAction(
    actions,
    target.requirementId,
    {
      status: "documented",
      response: "تمت مراجعة مستند الملكية",
      evidence: "ملف-الملكية-01.pdf",
      owner: "المختص الزكوي",
    },
    "2026-10-13T05:10:00.000Z",
  );
  assert.equal(
    actions.find((action) => action.requirementId === target.requirementId)?.status,
    "documented",
  );
  assert.throws(
    () =>
      updateFinalReviewAction(actions, target.requirementId, {
        evidence: "",
      }),
    /توثيق المعالجة يتطلب/,
  );

  const changedRequirements = requirements.map((requirement) =>
    requirement.id === target.requirementId
      ? { ...requirement, detail: `${requirement.detail} — تحديث` }
      : requirement,
  );
  actions = syncFinalReviewActions(changedRequirements, actions, "2026-10-13T05:20:00.000Z");
  const reopened = actions.find((action) => action.requirementId === target.requirementId)!;
  assert.equal(reopened.status, "pending");
  assert.equal(reopened.revision, 2);
  assert.equal(reopened.evidence, "ملف-الملكية-01.pdf");

  const remainingRequirements = changedRequirements.filter(
    (requirement) => requirement.id !== target.requirementId,
  );
  actions = syncFinalReviewActions(remainingRequirements, actions, "2026-10-13T05:30:00.000Z");
  const closed = actions.find((action) => action.requirementId === target.requirementId)!;
  assert.equal(closed.status, "closed");
  assert.equal(closed.closedAt, "2026-10-13T05:30:00.000Z");
  const register = finalReviewRegister(remainingRequirements, actions);
  assert.equal(register.closed, 1);

  const workbook = buildFinalReviewWorkbook(DEFAULT_COMPANY, remainingRequirements, actions);
  assert.deepEqual(workbook.SheetNames, [
    "ملخص المراجعة",
    "السجل الكامل",
    "المتطلبات المفتوحة",
    "سجل الإغلاق",
  ]);
  const closedRows = XLSX.utils.sheet_to_json<(string | number)[]>(
    workbook.Sheets["سجل الإغلاق"]!,
    { header: 1, raw: true },
  );
  assert.ok(closedRows.some((row) => row[0] === "مغلق بعد زوال الاستثناء"));
});

test("schema 30 preserves the final review audit trail and migrates verified schema 29", () => {
  const requirements = clientMissingRequirements(DEFAULT_ACCOUNTS);
  const actions = syncFinalReviewActions(requirements, [], "2026-10-13T06:00:00.000Z");
  const snapshot = createProjectSnapshot(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    DEFAULT_ZAKAT_PROFILE,
    DEFAULT_ZAKAT_CERTIFICATION,
    [],
    [],
    DEFAULT_REPORT_APPROVAL,
    actions,
  );
  assert.equal(snapshot.schemaVersion, 30);
  assert.equal(
    parseProjectSnapshot(JSON.stringify(snapshot)).finalReviewActions.length,
    actions.length,
  );
  const tampered = structuredClone(snapshot);
  tampered.finalReviewActions[0]!.response = "تعديل غير موثق";
  assert.throws(() => parseProjectSnapshot(JSON.stringify(tampered)), /فشلت مطابقة بصمة التدقيق/);

  const current = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  const {
    auditFingerprint: _currentFingerprint,
    finalReviewActions: _currentReview,
    ...currentContent
  } = current;
  const legacyContent = { ...currentContent, schemaVersion: 29 as const };
  const legacy = {
    ...legacyContent,
    auditFingerprint: createProjectAuditFingerprint(legacyContent),
  };
  const migrated = parseProjectSnapshot(JSON.stringify(legacy));
  assert.equal(migrated.schemaVersion, 30);
  assert.deepEqual(migrated.finalReviewActions, []);
});

test("articles 37 to 41 validate equity treatment without duplicating the zakat base", () => {
  const details = {
    amount: "72,000.00",
    category: "realizedUnrealizedProfit" as const,
    authorityDecision: false,
    paidDuringYear: false,
    noTaxAvoidancePurpose: false,
    includedInEquity: true,
    classifiedInEquity: false,
    extraordinaryAssemblyApproved: false,
    approvedEmployeePolicy: false,
  };
  assert.equal(equityTreatmentAssessment(details).accepted, true);
  const withoutReview = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, []);
  const withReview = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [
    {
      id: "equity-38",
      rule: "equityTreatment",
      amount: "72,000.00",
      accountId: DEFAULT_ACCOUNTS[10]!.id,
      evidence: "كشف الأرباح وحقوق الملكية",
      reviewed: true,
      equityTreatment: details,
    },
  ]);
  assert.equal(withReview.rawSubtotal, withoutReview.rawSubtotal);
  assert.ok(!withReview.issues.some((issue) => issue.includes("معالجة حقوق الملكية غير مكتملة")));
});

test("detailed zakat account classifications cover related parties, finance and inventory use", () => {
  assert.equal(ZAKAT_ACCOUNT_CLASSIFICATIONS.relatedPartyReceivable.article, "22، 31–34");
  assert.equal(ZAKAT_ACCOUNT_CLASSIFICATIONS.relatedPartyPayable.article, "22، 29، 30");
  assert.equal(ZAKAT_ACCOUNT_CLASSIFICATIONS.bankFinanceNonCurrent.article, "25، 29");
  assert.equal(ZAKAT_ACCOUNT_CLASSIFICATIONS.inventoryForUse.article, "49، 52");
  assert.equal(validZakatClassification("currentAsset", "relatedPartyReceivable"), true);
  assert.equal(validZakatClassification("revenue", "relatedPartyReceivable"), false);
});

test("multi-dimensional taxonomy links ledger accounts to statements, notes, cash flow and tax", () => {
  const bank = DEFAULT_ACCOUNTS[0]!;
  assert.equal(bank.code, "111020");
  assert.equal(bank.statementClass, "bankBalances");
  assert.equal(bank.noteClass, "cashEquivalents");
  assert.equal(bank.cashFlowClass, "cashEquivalent");
  assert.equal(bank.counterpartyClass, "bank");
  assert.equal(bank.mappingConfidence, "confirmed");
  assert.equal(STATEMENT_CLASSIFICATIONS.bankBalances.line, "النقد وما في حكمه");
});

test("financial statements aggregate ledger accounts by presentation line and keep zero lines", () => {
  const accounts = [
    {
      ...DEFAULT_ACCOUNTS[0]!,
      id: "bank-a",
      name: "البنك الأول",
      debit: "60.00",
      credit: "0.00",
      priorDebit: "45.00",
    },
    {
      ...DEFAULT_ACCOUNTS[0]!,
      id: "bank-b",
      name: "البنك الثاني",
      debit: "40.00",
      credit: "0.00",
      priorDebit: "30.00",
    },
  ];
  const position = balanceSheet(accounts);
  const cash = position.assets.find((line) => line.id === "SOFP.A.CA.CASH");
  assert.equal(cash?.amount, 100);
  assert.equal(cash?.priorAmount, 75);
  assert.ok(position.assets.some((line) => line.id === "SOFP.A.CA.INVENTORY"));
  assert.equal(position.assets.find((line) => line.id === "SOFP.A.CA.INVENTORY")?.amount, 0);
});

test("changing a statement class supplies consistent reporting dimensions", () => {
  const defaults = classificationDefaults("relatedPartyPayables", "manual");
  assert.equal(defaults.type, "currentLiability");
  assert.equal(defaults.noteClass, "relatedParties");
  assert.equal(defaults.counterpartyClass, "relatedParty");
  assert.equal(defaults.mappingConfidence, "confirmed");
});

test("classification review queue separates ready, suggested and blocking accounts", () => {
  const confirmed = DEFAULT_ACCOUNTS[0]!;
  const inferred = {
    ...DEFAULT_ACCOUNTS[1]!,
    id: "inferred",
    mappingConfidence: "inferred" as const,
  };
  const blocking = {
    ...DEFAULT_ACCOUNTS[2]!,
    id: "blocking",
    mappingConfidence: "reviewRequired" as const,
    zakatClass: "unclassified" as const,
  };
  const summary = classificationReviewSummary([confirmed, inferred, blocking]);
  assert.deepEqual(summary, {
    total: 3,
    ready: 1,
    confirmed: 1,
    inferred: 1,
    reviewRequired: 1,
    unclassifiedZakat: 1,
    allocationIssues: 0,
    ruleMatched: 0,
  });
  assert.deepEqual(accountClassificationIssues(confirmed), []);
  assert.ok(accountClassificationIssues(inferred).some((issue) => issue.includes("مقترح آلياً")));
  assert.ok(accountClassificationIssues(blocking).some((issue) => issue.includes("الزكوي")));
  const exceptionNote = generateNotes([inferred, blocking], DEFAULT_COMPANY).find(
    (note) => note.id === "mapping-review",
  );
  assert.match(exceptionNote?.body ?? "", /مقترح آلياً/);
  assert.match(exceptionNote?.body ?? "", /التصنيف الزكوي غير مكتمل/);
});

test("automatic, bulk and confirmation helpers preserve balances and apply all dimensions", () => {
  const source = {
    ...DEFAULT_ACCOUNTS[5]!,
    id: "related-payable-suggestion",
    name: "ذمم دائنة لشركة شقيقة طرف ذي علاقة",
    statementClass: "tradePayables" as const,
    zakatClass: "tradePayable" as const,
  };
  const suggested = suggestAccountClassification(source);
  assert.equal(suggested.statementClass, "relatedPartyPayables");
  assert.equal(suggested.noteClass, "relatedParties");
  assert.equal(suggested.zakatClass, "relatedPartyPayable");
  assert.equal(suggested.credit, source.credit);
  assert.equal(suggested.mappingConfidence, "inferred");

  const classified = applyAccountStatementClassification(source, "customerAdvances");
  assert.equal(classified.statementClass, "customerAdvances");
  assert.equal(classified.zakatClass, "contractLiability");
  assert.equal(classified.mappingConfidence, "confirmed");
  assert.throws(() => applyAccountStatementClassification(source, "bankBalances"), /غير متوافق/);

  const confirmed = confirmAccountClassification(suggested);
  assert.equal(confirmed.mappingConfidence, "confirmed");
  assert.equal(confirmed.mappingSource, "manual");
  assert.deepEqual(accountClassificationIssues(confirmed), []);
});

test("client classification rules match exact account code across periods and still require confirmation", () => {
  const clientKey = classificationClientKey(DEFAULT_COMPANY);
  const source = {
    ...DEFAULT_ACCOUNTS[1]!,
    id: "source-receivable",
    name: "ذمم مدينة - فرع الرياض",
    code: "١١٢٠١٠",
    statementClass: "relatedPartyReceivables" as const,
    noteClass: "relatedParties" as const,
    counterpartyClass: "relatedParty" as const,
    zakatClass: "relatedPartyReceivable" as const,
    mappingSource: "manual" as const,
    mappingConfidence: "confirmed" as const,
  };
  const rule = createClassificationRule(source, clientKey, "2026-10-04T00:00:00.000Z");
  const nextPeriod = {
    ...source,
    id: "next-period-receivable",
    name: "اسم الحساب المعدل",
    code: "112010",
    debit: "80.00",
    mappingSource: "inferred" as const,
    mappingConfidence: "reviewRequired" as const,
    statementClass: "tradeReceivables" as const,
    zakatClass: "tradeReceivable" as const,
  };
  const result = applyClassificationRules([nextPeriod], [rule], clientKey);
  assert.deepEqual(result.appliedAccountIds, [nextPeriod.id]);
  assert.equal(result.accounts[0]?.statementClass, "relatedPartyReceivables");
  assert.equal(result.accounts[0]?.zakatClass, "relatedPartyReceivable");
  assert.equal(result.accounts[0]?.mappingSource, "rule");
  assert.equal(result.accounts[0]?.mappingConfidence, "inferred");
  assert.equal(result.accounts[0]?.debit, "80.00");
  assert.match(accountClassificationIssues(result.accounts[0]!).join(" "), /قاعدة محفوظة/);
  const restoredProject = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, result.accounts)),
  );
  assert.equal(restoredProject.schemaVersion, 30);
  assert.equal(restoredProject.accounts[0]?.mappingSource, "rule");
});

test("classification rules are isolated per client and use normalized Arabic names as fallback", () => {
  const clientKey = classificationClientKey({ name: "شركة الأمان", crNumber: "" });
  const otherClientKey = classificationClientKey({ name: "شركة أخرى", crNumber: "" });
  assert.equal(normalizeClassificationRuleName("ذِمَم مَدينة—تجارية"), "ذمم مدينه تجاريه");
  const source = {
    ...DEFAULT_ACCOUNTS[1]!,
    code: "",
    name: "ذِمَم مَدينة—تجارية",
  };
  const rule = createClassificationRule(source, clientKey, "2026-10-04T00:00:00.000Z");
  const target = {
    ...source,
    id: "name-match",
    name: "ذمم مدينة تجارية",
    mappingSource: "inferred" as const,
    mappingConfidence: "reviewRequired" as const,
  };
  assert.equal(applyClassificationRules([target], [rule], clientKey).appliedAccountIds.length, 1);
  assert.equal(
    applyClassificationRules([target], [rule], otherClientKey).appliedAccountIds.length,
    0,
  );
});

test("classification rule library validates, merges updates and protects explicit imports", () => {
  const clientKey = classificationClientKey(DEFAULT_COMPANY);
  const original = createClassificationRule(
    DEFAULT_ACCOUNTS[0]!,
    clientKey,
    "2026-10-03T00:00:00.000Z",
  );
  const updated = createClassificationRule(
    { ...DEFAULT_ACCOUNTS[0]!, name: "البنك الرئيسي" },
    clientKey,
    "2026-10-04T00:00:00.000Z",
  );
  const merged = upsertClassificationRules([original], [updated]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.accountName, "البنك الرئيسي");
  const restored = parseClassificationRuleLibrary(
    JSON.stringify(classificationRuleLibrary(merged)),
  );
  assert.deepEqual(restored.rules, merged);
  const explicitImport = {
    ...DEFAULT_ACCOUNTS[0]!,
    mappingSource: "imported" as const,
    mappingConfidence: "inferred" as const,
  };
  assert.equal(
    applyClassificationRules([explicitImport], restored.rules, clientKey).appliedAccountIds.length,
    0,
  );
  assert.equal(
    applyClassificationRules([explicitImport], restored.rules, clientKey, true).appliedAccountIds
      .length,
    1,
  );
  assert.throws(
    () => parseClassificationRuleLibrary('{"schemaVersion":1,"rules":[{}]}'),
    /غير صالح/,
  );
});

test("generated notes include mapped disclosure sections even when balances are zero", () => {
  const notes = generateNotes(DEFAULT_ACCOUNTS, DEFAULT_COMPANY);
  const references = financialNoteReferenceMap(notes);
  const cash = notes.find((note) => note.noteClass === "cashEquivalents");
  const leases = notes.find((note) => note.noteClass === "leases");
  assert.equal(cash?.currentAmount, 148_000);
  assert.ok(cash?.body.includes("النقد وما في حكمه"));
  assert.equal(cash?.schedule?.currentAmount, 148_000);
  assert.ok(cash?.schedule?.rows.some((row) => row.source === "template"));
  assert.equal(leases?.currentAmount, 0);
  assert.equal(leases?.schedule?.currentAmount, 0);
  assert.equal(references.cashEquivalents, 1);
  assert.equal(Object.keys(references).length, Object.keys(NOTE_CLASSIFICATIONS).length);
  assert.ok(
    [...balanceSheet(DEFAULT_ACCOUNTS).assets, ...balanceSheet(DEFAULT_ACCOUNTS).liabilities]
      .map((line) => references[line.noteClass])
      .every((reference) => typeof reference === "number"),
  );
  assert.ok(
    [
      ...incomeStatement(DEFAULT_ACCOUNTS).revenues,
      ...incomeStatement(DEFAULT_ACCOUNTS).cogs,
      ...incomeStatement(DEFAULT_ACCOUNTS).selling,
      ...incomeStatement(DEFAULT_ACCOUNTS).admin,
      ...incomeStatement(DEFAULT_ACCOUNTS).other,
      ...incomeStatement(DEFAULT_ACCOUNTS).zakat,
    ]
      .map((line) => references[line.noteClass])
      .every((reference) => typeof reference === "number"),
  );
});

test("specialized disclosure schedules cover every note and reconcile actual and zero rows", () => {
  const schedules = noteDisclosureSchedules(DEFAULT_ACCOUNTS);
  assert.equal(schedules.length, Object.keys(NOTE_CLASSIFICATIONS).length);
  assert.ok(schedules.every((schedule) => schedule.rows.at(-1)?.source === "total"));
  assert.ok(schedules.every((schedule) => schedule.columns.length === 6));

  const cash = schedules.find((schedule) => schedule.noteClass === "cashEquivalents")!;
  const bank = cash.rows.find(
    (row) => row.source === "account" && String(row.values.account).includes("111020"),
  );
  assert.equal(bank?.values.currentAmount, 148_000);
  assert.equal(cash.currentAmount, 148_000);
  assert.equal(cash.rows.at(-1)?.values.currentAmount, cash.currentAmount);
  assert.ok(cash.rows.some((row) => row.source === "template" && row.values.currentAmount === 0));

  const inventory = schedules.find((schedule) => schedule.noteClass === "inventory")!;
  assert.ok(inventory.columns.some((column) => column.key === "holdingPurpose"));
  assert.ok(inventory.columns.some((column) => column.key === "zakatClass"));
  assert.equal(inventory.currentAmount, 96_000);
});

test("disclosure schedules link account allocations to the exact note without duplicating balances", () => {
  const account = {
    ...DEFAULT_ACCOUNTS[0]!,
    id: "disclosure-allocation-account",
    debit: "100.00",
    priorDebit: "80.00",
    allocations: [
      createAccountAllocation("bankBalances", "60.00", "50.00", "رصيد تشغيلي"),
      createAccountAllocation("otherCurrentAssets", "40.00", "30.00", "رصيد مقيد"),
    ],
  };
  const schedules = noteDisclosureSchedules([account]);
  const cash = schedules.find((schedule) => schedule.noteClass === "cashEquivalents")!;
  const otherAssets = schedules.find((schedule) => schedule.noteClass === "otherAssets")!;
  assert.equal(cash.currentAmount, 60);
  assert.equal(cash.priorAmount, 50);
  assert.ok(
    cash.rows.some(
      (row) => row.source === "account" && String(row.values.account).includes("رصيد تشغيلي"),
    ),
  );
  assert.equal(otherAssets.currentAmount, 40);
  assert.equal(otherAssets.priorAmount, 30);
  assert.equal(cash.currentAmount + otherAssets.currentAmount, 100);
});

test("trial-balance import reads account codes, comparative balances and reporting dimensions", async () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      [
        "رقم الحساب",
        "اسم الحساب",
        "نوع الحساب",
        "التصنيف المالي التفصيلي",
        "التصنيف الزكوي",
        "مدين حالي",
        "دائن حالي",
        "مدين مقارن",
        "دائن مقارن",
      ],
      [
        "211020",
        "شركة شقيقة — رصيد دائن",
        "التزامات متداولة",
        "ذمم دائنة لأطراف ذات علاقة",
        "ذمم دائنة لطرف ذي علاقة",
        0,
        80000,
        0,
        70000,
      ],
    ]),
    "ميزان المراجعة",
  );
  const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const accounts = await parseTrialBalanceFile(
    new File([bytes], "trial-balance.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  assert.equal(accounts[0]?.code, "211020");
  assert.equal(accounts[0]?.statementClass, "relatedPartyPayables");
  assert.equal(accounts[0]?.noteClass, "relatedParties");
  assert.equal(accounts[0]?.counterpartyClass, "relatedParty");
  assert.equal(accounts[0]?.priorCredit, "70,000.00");
  assert.equal(accounts[0]?.mappingConfidence, "confirmed");
});

test("trial-balance import reads opening equity balances from the full template", async () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      [
        "رقم الحساب",
        "اسم الحساب",
        "نوع الحساب",
        "التصنيف المالي التفصيلي",
        "التصنيف الزكوي",
        "مدين حالي",
        "دائن حالي",
        "رصيد أول المدة للملكية",
      ],
      ["311010", "رأس المال المدفوع", "حقوق ملكية", "رأس المال", "رأس المال", 0, 300000, 250000],
    ]),
    "ميزان المراجعة",
  );
  const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const accounts = await parseTrialBalanceFile(
    new File([bytes], "opening-equity.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  assert.equal(accounts[0]?.openingBalance, "250,000.00");
});

test("schema 21 projects migrate safely to the multi-dimensional account taxonomy", () => {
  const old = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  old["schemaVersion"] = 21;
  old["accounts"] = (old["accounts"] as Array<Record<string, unknown>>).map((account) => {
    const migrated = { ...account };
    for (const key of [
      "code",
      "priorDebit",
      "priorCredit",
      "statementClass",
      "noteClass",
      "cashFlowClass",
      "taxClass",
      "counterpartyClass",
      "holdingPurpose",
      "mappingConfidence",
      "mappingSource",
    ])
      delete migrated[key];
    return migrated;
  });
  const restored = parseProjectSnapshot(JSON.stringify(old));
  assert.equal(restored.schemaVersion, 30);
  assert.equal(restored.accounts[0]?.statementClass, "cashOnHand");
  assert.equal(restored.accounts[0]?.priorDebit, "0.00");
  assert.equal(restored.accounts[0]?.mappingSource, "inferred");
});

test("one ledger account can be allocated across statement, note, cash-flow and zakat classes", () => {
  const account = {
    ...DEFAULT_ACCOUNTS[0]!,
    id: "split-bank-account",
    debit: "100.00",
    credit: "0.00",
    priorDebit: "80.00",
    priorCredit: "0.00",
    allocations: [
      createAccountAllocation("bankBalances", "60.00", "40.00", "رصيد متاح"),
      createAccountAllocation("statutoryDeposits", "40.00", "40.00", "وديعة نظامية"),
    ],
  };
  const slices = accountPresentationSlices([account]);
  assert.equal(slices.length, 2);
  assert.equal(slices.find((slice) => slice.statementClass === "bankBalances")?.amount, 60);
  assert.equal(
    slices.find((slice) => slice.statementClass === "statutoryDeposits")?.zakatClass,
    "statutoryDeposit",
  );

  const position = balanceSheet([account]);
  assert.equal(position.totalAssets, 100);
  assert.equal(position.assets.find((line) => line.id === "SOFP.A.CA.CASH")?.amount, 60);
  assert.equal(
    position.assets.find((line) => line.id === "SOFP.A.NCA.STATUTORY_DEPOSITS")?.amount,
    40,
  );
  const notes = generateNotes([account], DEFAULT_COMPANY);
  assert.equal(notes.find((note) => note.noteClass === "cashEquivalents")?.currentAmount, 60);
  assert.equal(notes.find((note) => note.noteClass === "otherAssets")?.currentAmount, 40);

  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, [account])),
  );
  assert.equal(restored.schemaVersion, 30);
  assert.equal(restored.accounts[0]?.allocations?.length, 2);
  assert.equal(restored.accounts[0]?.allocations?.[1]?.statementClass, "statutoryDeposits");
});

test("project validation rejects an allocation that does not equal the account balance", () => {
  const account = {
    ...DEFAULT_ACCOUNTS[0]!,
    id: "unbalanced-split",
    debit: "100.00",
    credit: "0.00",
    priorDebit: "80.00",
    priorCredit: "0.00",
    allocations: [
      createAccountAllocation("bankBalances", "50.00", "40.00", "متاح"),
      createAccountAllocation("statutoryDeposits", "40.00", "40.00", "مقيد"),
    ],
  };
  assert.throws(
    () => createProjectSnapshot(DEFAULT_COMPANY, [account]),
    /توزيع الحساب.*لا يساوي رصيده/,
  );
});

test("zakat workpaper links a review to the exact allocated source and balance", () => {
  const account = {
    ...DEFAULT_ACCOUNTS[0]!,
    id: "zakat-split-source",
    debit: "100.00",
    credit: "0.00",
    priorDebit: "80.00",
    priorCredit: "0.00",
    allocations: [
      createAccountAllocation("bankBalances", "60.00", "40.00", "رصيد متاح"),
      createAccountAllocation("statutoryDeposits", "40.00", "40.00", "وديعة نظامية"),
    ],
  };
  const statutoryAllocation = account.allocations[1]!;
  const row: ZakatWorkpaperRow = {
    id: "statutory-deposit-review",
    rule: "specialAsset",
    amount: "40.00",
    accountId: account.id,
    allocationId: statutoryAllocation.id,
    evidence: "شهادة الجهة المختصة",
    reviewed: true,
    specialAssetDeduction: {
      ...EMPTY_SPECIAL_ASSET_DEDUCTION,
      carryingAmount: "40.00",
      category: "statutoryDeposit",
      listedInStatements: true,
      classifiedNonCurrent: true,
      legallyRequiredDeposit: true,
      noReturn: true,
    },
  };
  const paper = zakatWorkpaper(DEFAULT_COMPANY, [account], [row]);
  assert.equal(paper.reconciliations[0]?.accountBalance, 40);
  assert.match(paper.reconciliations[0]?.accountName ?? "", /وديعة نظامية/);
  assert.match(paper.auditTrail[0]?.zakatClassification ?? "", /وديعة نظامية/);
  assert.ok(!paper.issues.some((issue) => issue.includes("اختر جزء التوزيع")));
  assert.ok(!paper.issues.some((issue) => issue.includes("يجب أن تصنف غير متداولة")));
});

test("trial-balance import attaches and validates the optional allocation sheet", async () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      [
        "رقم الحساب",
        "اسم الحساب",
        "نوع الحساب",
        "التصنيف المالي التفصيلي",
        "مدين حالي",
        "دائن حالي",
        "مدين مقارن",
        "دائن مقارن",
      ],
      [111020, "حساب بنكي متعدد الأغراض", "أصول متداولة", "الحسابات البنكية", 100, 0, 80, 0],
    ]),
    "ميزان المراجعة",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      [
        "رقم الحساب",
        "اسم الحساب",
        "وصف الجزء",
        "بند القوائم",
        "رصيد حالي",
        "رصيد مقارن",
        "التصنيف الزكوي",
      ],
      [111020, "حساب بنكي متعدد الأغراض", "متاح", "الحسابات البنكية", 60, 40, "نقدية وما في حكمها"],
      [111020, "حساب بنكي متعدد الأغراض", "نظامي", "ودائع نظامية", 40, 40, "وديعة نظامية"],
    ]),
    "توزيعات الحسابات",
  );
  const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const accounts = await parseTrialBalanceFile(
    new File([bytes], "allocated-trial-balance.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  assert.equal(accounts[0]?.allocations?.length, 2);
  assert.equal(accounts[0]?.allocations?.[1]?.statementClass, "statutoryDeposits");
  assert.equal(balanceSheet(accounts).totalAssets, 100);
});

test("indirect cash-flow statement reconciles current and comparative cash balances", () => {
  const accounts = [
    {
      ...DEFAULT_ACCOUNTS[0]!,
      id: "cash",
      debit: "100.00",
      credit: "0.00",
      priorDebit: "50.00",
      priorCredit: "0.00",
    },
    {
      ...DEFAULT_ACCOUNTS[9]!,
      id: "capital",
      debit: "0.00",
      credit: "50.00",
      priorDebit: "0.00",
      priorCredit: "50.00",
    },
    {
      ...DEFAULT_ACCOUNTS[12]!,
      id: "revenue",
      debit: "0.00",
      credit: "100.00",
      priorDebit: "0.00",
      priorCredit: "0.00",
    },
    {
      ...DEFAULT_ACCOUNTS[16]!,
      id: "expense",
      debit: "50.00",
      credit: "0.00",
      priorDebit: "0.00",
      priorCredit: "0.00",
    },
  ];
  const statement = cashFlowStatement(accounts);
  assert.equal(statement.netIncome, 50);
  assert.equal(statement.netOperatingCashFlow, 50);
  assert.equal(statement.actualCashChange, 50);
  assert.equal(statement.reconciliationVariance, 0);
  assert.equal(statement.balanced, true);
  assert.deepEqual(statement.issues, []);
});

test("cash-flow statement remains a draft without comparative balances", () => {
  const statement = cashFlowStatement(DEFAULT_ACCOUNTS);
  assert.equal(statement.hasComparativeData, false);
  assert.equal(statement.balanced, false);
  assert.ok(statement.issues.some((issue) => issue.includes("أرصدة مقارنة")));
});

test("reviewed manual cash-flow adjustments reconcile and persist with evidence", () => {
  const accounts = [
    {
      ...DEFAULT_ACCOUNTS[0]!,
      id: "adjusted-cash",
      debit: "100.00",
      credit: "0.00",
      priorDebit: "50.00",
      priorCredit: "0.00",
    },
    {
      ...DEFAULT_ACCOUNTS[9]!,
      id: "unchanged-capital",
      debit: "0.00",
      credit: "50.00",
      priorDebit: "0.00",
      priorCredit: "50.00",
    },
    {
      ...DEFAULT_ACCOUNTS[12]!,
      id: "cash-revenue",
      debit: "0.00",
      credit: "100.00",
      priorDebit: "0.00",
      priorCredit: "0.00",
    },
  ];
  const adjustment = {
    ...createCashFlowAdjustment("financing"),
    description: "سداد تمويل غير ظاهر منفصلاً في ميزان المقارنة",
    amount: "(50.00)",
    evidence: "كشف البنك والقيد CF-001",
    reviewed: true,
  };
  const statement = cashFlowStatement(accounts, [adjustment]);
  assert.equal(statement.netIncome, 100);
  assert.equal(statement.netFinancingCashFlow, -50);
  assert.equal(statement.netCashChange, 50);
  assert.equal(statement.actualCashChange, 50);
  assert.equal(statement.balanced, true);

  const restored = parseProjectSnapshot(
    JSON.stringify(
      createProjectSnapshot(
        DEFAULT_COMPANY,
        DEFAULT_ACCOUNTS,
        [],
        DEFAULT_ZAKAT_PROFILE,
        DEFAULT_ZAKAT_CERTIFICATION,
        [adjustment],
      ),
    ),
  );
  assert.equal(restored.schemaVersion, 30);
  assert.deepEqual(restored.cashFlowAdjustments, [adjustment]);
});

test("cash-flow adjustment stays unapproved without description, evidence and review", () => {
  const adjustment = createCashFlowAdjustment("investing");
  const statement = cashFlowStatement(DEFAULT_ACCOUNTS, [adjustment]);
  assert.equal(statement.balanced, false);
  assert.ok(statement.issues.some((issue) => issue.includes("الوصف مطلوب")));
  assert.ok(statement.issues.some((issue) => issue.includes("مرجع المستند مطلوب")));
  assert.ok(statement.issues.some((issue) => issue.includes("لم يراجعها المختص")));
});

test("conditional note questionnaires follow balances, enrich notes and persist", () => {
  const requirements = noteDisclosureRequirements(DEFAULT_ACCOUNTS);
  const cashRequirement = requirements.find(
    (requirement) => requirement.noteClass === "cashEquivalents",
  );
  assert.equal(cashRequirement?.currentAmount, 148_000);
  assert.equal(cashRequirement?.priorAmount, 0);

  const disclosure = {
    ...createNoteDisclosure("cashEquivalents"),
    accountingPolicy: "تقاس الأرصدة البنكية بالتكلفة المطفأة.",
    details: "تتكون من حسابات جارية متاحة للاستخدام دون قيود.",
    evidence: "مطابقة بنكية WP-CASH-01",
    reviewed: true,
  };
  const notes = generateNotes(DEFAULT_ACCOUNTS, DEFAULT_COMPANY, [disclosure]);
  const cashNote = notes.find((note) => note.noteClass === "cashEquivalents");
  assert.match(cashNote?.body ?? "", /تقاس الأرصدة البنكية بالتكلفة المطفأة/);
  assert.match(cashNote?.body ?? "", /WP-CASH-01/);
  assert.ok(notes.some((note) => note.id === "disclosure-readiness"));

  const restored = parseProjectSnapshot(
    JSON.stringify(
      createProjectSnapshot(
        DEFAULT_COMPANY,
        DEFAULT_ACCOUNTS,
        [],
        DEFAULT_ZAKAT_PROFILE,
        DEFAULT_ZAKAT_CERTIFICATION,
        [],
        [disclosure],
      ),
    ),
  );
  assert.equal(restored.schemaVersion, 30);
  assert.deepEqual(restored.noteDisclosures, [disclosure]);
});

test("project snapshots preserve detailed zakat classes and equity reviews", () => {
  const row: ZakatWorkpaperRow = {
    id: "equity-review-backup",
    rule: "equityTreatment",
    amount: "72,000.00",
    accountId: DEFAULT_ACCOUNTS[10]!.id,
    evidence: "كشف حقوق الملكية",
    reviewed: true,
    equityTreatment: {
      amount: "72,000.00",
      category: "realizedUnrealizedProfit",
      authorityDecision: false,
      paidDuringYear: false,
      noTaxAvoidancePurpose: false,
      includedInEquity: true,
      classifiedInEquity: false,
      extraordinaryAssemblyApproved: false,
      approvedEmployeePolicy: false,
    },
  };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row])),
  );
  assert.equal(restored.schemaVersion, 30);
  assert.equal(restored.accounts[0]!.zakatClass, "cash");
  assert.deepEqual(restored.zakatRows[0]!.equityTreatment, row.equityTreatment);
});

test("unreviewed worksheet cannot return a statutory zakat liability", () => {
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, []);
  assert.equal(result.zakatDue, null);
});

test("approved workpaper calculates zakat to halala and respects the year basis", () => {
  const gregorian = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(gregorian.readiness.ready, true);
  assert.equal(gregorian.baseLimits.preliminaryBase, 408_000);
  assert.equal(gregorian.zakatDue, 10_516.95);

  const hijri = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    { ...DEFAULT_ZAKAT_PROFILE, yearBasis: "hijri" },
    APPROVED_ZAKAT,
  );
  assert.equal(hijri.zakatDue, 10_200);
});

test("return mapping covers every semantic portal section and preserves zero values", () => {
  const paper = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  const report = zakatReturnMappingReport(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, paper);
  assert.equal(paper.ruleSet.id, CURRENT_ZAKAT_RULE_SET_ID);
  assert.equal(report.profile.ruleSetId, CURRENT_ZAKAT_RULE_SET_ID);
  assert.equal(
    report.profile.amendmentDecision,
    ZAKAT_RULE_SETS[CURRENT_ZAKAT_RULE_SET_ID].amendmentDecision,
  );
  assert.equal(report.profile.documentUrl, ZAKAT_RULE_SETS[CURRENT_ZAKAT_RULE_SET_ID].documentUrl);
  assert.deepEqual(
    new Set(report.fields.map((field) => field.section)),
    new Set(Object.keys(ZAKAT_RETURN_SECTION_LABELS)),
  );
  assert.equal(report.fields.find((field) => field.id === "zakat.due")?.value, 10_516.95);
  assert.equal(report.fields.find((field) => field.id === "zakat.due")?.status, "ready");
  assert.equal(report.fields.find((field) => field.id === "position.balanceCheck")?.value, 0);
  assert.equal(
    report.fields.find((field) => field.id === "position.balanceCheck")?.status,
    "ready",
  );
  assert.equal(
    report.fields.find((field) => field.id === "transferPricing.requirementReview")?.status,
    "notApplicable",
  );
  assert.equal(
    report.counts.ready +
      report.counts.reviewRequired +
      report.counts.blocked +
      report.counts.notApplicable,
    report.counts.total,
  );
});

test("golden zakat acceptance suite preserves statutory paths and halala results", () => {
  const report = zakatEngineValidationReport();
  assert.equal(report.profile, ZAKAT_ENGINE_VALIDATION_PROFILE);
  assert.equal(report.profile.ruleSetId, CURRENT_ZAKAT_RULE_SET_ID);
  assert.equal(report.scenarios.length, 7);
  assert.equal(report.passed, true);
  assert.equal(report.passedCount, 7);
  assert.equal(report.failedCount, 0);
  assert.deepEqual(
    report.scenarios.map((scenario) => [scenario.id, scenario.actual.zakatDue]),
    [
      ["accounts-gregorian", 10_516.95],
      ["accounts-hijri", 10_200],
      ["mixed-ownership", 6_310.17],
      ["estimated-minimum", 500],
      ["finance-limit", 1_237.29],
      ["short-estimated", null],
      ["inapplicable-rule-set", null],
    ],
  );
  assert.ok(report.scenarios.every((scenario) => scenario.differences.length === 0));
});

test("return mapping blocks an unapproved liability instead of exporting a false zero", () => {
  const paper = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, []);
  const report = zakatReturnMappingReport(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, paper);
  const due = report.fields.find((field) => field.id === "zakat.due");
  assert.equal(due?.value, null);
  assert.equal(due?.status, "blocked");
  assert.ok((due?.issues.length ?? 0) > 0);
  assert.equal(report.ready, false);
});

test("related-party balances force an explicit transfer-pricing review", () => {
  const accounts = DEFAULT_ACCOUNTS.map((account, index) =>
    index === 0
      ? {
          ...account,
          statementClass: "relatedPartyReceivables" as const,
          zakatClass: "relatedPartyReceivable" as const,
          counterpartyClass: "relatedParty" as const,
        }
      : account,
  );
  const paper = zakatWorkpaper(
    DEFAULT_COMPANY,
    accounts,
    [],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  const report = zakatReturnMappingReport(DEFAULT_COMPANY, accounts, paper);
  const review = report.fields.find((field) => field.id === "transferPricing.requirementReview");
  assert.equal(review?.status, "reviewRequired");
  assert.match(String(review?.value), /توجد أرصدة/);
  assert.equal(report.ready, false);
});

test("a missing approval or blocking issue prevents a zakat liability", () => {
  const missing = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], DEFAULT_ZAKAT_PROFILE, {
    ...APPROVED_ZAKAT,
    relatedPartiesReviewed: false,
  });
  assert.equal(missing.zakatDue, null);
  assert.ok(missing.readiness.missingApprovals.some((item) => item.includes("الأطراف المرتبطة")));

  const row: ZakatWorkpaperRow = {
    id: "unreviewed",
    rule: "fixedAsset",
    amount: "1,000.00",
    accountId: DEFAULT_ACCOUNTS[3]!.id,
    evidence: "سجل الأصول",
    reviewed: false,
  };
  const blocked = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(blocked.zakatDue, null);
  assert.ok(blocked.issues.some((item) => item.includes("لم يراجعه")));
});

test("invalid money is rejected rather than silently changed to zero", () => {
  assert.equal(parseAmount("١٢٣٫٤٥"), 123.45);
  assert.equal(parseAmount("(1,234.50)"), -1234.5);
  assert.throws(() => parseAmount("1x"), /مبلغ غير صالح/);
  assert.throws(() => parseAmount("1,23"), /مبلغ غير صالح/);
  assert.throws(() => parseAmount("1 2"), /مبلغ غير صالح/);
  assert.throws(() => parseAmount("12.345"), /مبلغ غير صالح/);
});

test("negative adjusted-profit difference remains signed, other deductions stay positive", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "profit",
      rule: "profit",
      profitType: "revaluation",
      amount: "(125.25)",
      accountId: DEFAULT_ACCOUNTS[17]!.id,
      evidence: "تسوية الربح",
      reviewed: true,
      article64: {
        itemKind: "expense",
        recordedAmount: "1,000.00",
        trueAmount: "1,125.25",
        valuationBasis: "مطابقة عقد الخدمة مع الفاتورة",
      },
    },
  ];
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows);
  assert.equal(result.bookResult, 6_000);
  assert.equal(result.profitAdjustment, -125.25);
  assert.equal(result.adjustedResult, 5_874.75);
  assert.equal(result.rawSubtotal, 407_874.75);
  assert.throws(
    () => zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [{ ...rows[0]!, rule: "fixedAsset" }]),
    /سالب/,
  );
});

test("profit adjustments stay separate from balance-sheet additions", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "profit-addback",
      rule: "profit",
      profitType: "unsupportedExpense",
      amount: "1,500.25",
      accountId: DEFAULT_ACCOUNTS[16]!.id,
      evidence: "مصروف غير مؤيد - ورقة فحص 4",
      reviewed: true,
    },
    {
      id: "liability",
      rule: "liability",
      amount: "2,000.10",
      accountId: DEFAULT_ACCOUNTS[8]!.id,
      evidence: "كشف القرض",
      reviewed: true,
    },
  ];
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows);
  assert.equal(result.profitAdjustment, 1_500.25);
  assert.equal(result.adjustedResult, 7_500.25);
  assert.equal(result.additions, 2_000.1);
  assert.equal(result.rawSubtotal, 411_500.35);
});

test("positive-only profit adjustments reject negative amounts", () => {
  const row: ZakatWorkpaperRow = {
    id: "unsupported-expense",
    rule: "profit",
    profitType: "unsupportedExpense",
    amount: "-1.00",
    accountId: DEFAULT_ACCOUNTS[16]!.id,
    evidence: "مستند فحص المصروف",
    reviewed: true,
  };
  assert.throws(() => zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row]), /سالب/);
});

test("article 60 uses the higher of gross-margin and fifteen-percent adjustments", () => {
  const grossMargin = article60Calculation({
    declaredRevenue: "1,000.00",
    verifiedRevenue: "1,400.00",
    declaredGrossProfit: "300.00",
  });
  assert.equal(grossMargin.difference, 400);
  assert.equal(grossMargin.grossMarginAdjustment, 120);
  assert.equal(grossMargin.minimumAdjustment, 60);
  assert.equal(grossMargin.adjustment, 120);
  assert.equal(grossMargin.method, "grossMargin");

  const minimum = article60Calculation({
    declaredRevenue: "1,000.00",
    verifiedRevenue: "1,400.00",
    declaredGrossProfit: "100.00",
  });
  assert.equal(minimum.adjustment, 60);
  assert.equal(minimum.method, "minimum15");
  assert.equal(
    article60Calculation({
      declaredRevenue: "1,500.00",
      verifiedRevenue: "1,400.00",
      declaredGrossProfit: "300.00",
    }).adjustment,
    0,
  );
});

test("article 60 workpaper amount must equal the calculator result", () => {
  const row: ZakatWorkpaperRow = {
    id: "article-60",
    rule: "profit",
    profitType: "unreportedRevenue",
    amount: "120.00",
    accountId: DEFAULT_ACCOUNTS[17]!.id,
    evidence: "مطابقة الإيرادات مع معلومات الهيئة",
    reviewed: true,
    article60: {
      declaredRevenue: "1,000.00",
      verifiedRevenue: "1,400.00",
      declaredGrossProfit: "300.00",
    },
  };
  const valid = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(valid.profitAdjustment, 120);
  assert.ok(!valid.issues.some((issue) => issue.includes("المادة 60")));
  const mismatch = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [{ ...row, amount: "119.99" }],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(mismatch.zakatDue, null);
  assert.ok(mismatch.issues.some((issue) => issue.includes("لا يطابق ناتج الحاسبة")));
});

test("article 61 adds only the excess of declared over verified expenses", () => {
  const overstated = article61Calculation({
    declaredExpense: "1,200.50",
    verifiedExpense: "900.25",
  });
  assert.equal(overstated.adjustment, 300.25);
  assert.equal(
    article61Calculation({
      declaredExpense: "800.00",
      verifiedExpense: "900.00",
    }).adjustment,
    0,
  );
});

test("article 61 workpaper amount must equal the expense difference", () => {
  const row: ZakatWorkpaperRow = {
    id: "article-61",
    rule: "profit",
    profitType: "overstatedExpense",
    amount: "300.25",
    accountId: DEFAULT_ACCOUNTS[16]!.id,
    evidence: "مطابقة المصروفات مع معلومات الهيئة",
    reviewed: true,
    article61: {
      declaredExpense: "1,200.50",
      verifiedExpense: "900.25",
    },
  };
  const valid = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(valid.profitAdjustment, 300.25);
  assert.ok(!valid.issues.some((issue) => issue.includes("المادة 61")));
  const mismatch = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [{ ...row, amount: "300.24" }],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(mismatch.zakatDue, null);
  assert.ok(mismatch.issues.some((issue) => issue.includes("لا يطابق فرق المصروفات")));
});

test("articles 62 and 63 require core and category-specific expense conditions", () => {
  const general = expenseAcceptanceAssessment({
    expenseAmount: "500.00",
    actual: true,
    activityRelated: true,
    documented: true,
    category: "general",
    categoryConditionsVerified: false,
  });
  assert.equal(general.accepted, true);

  const undocumented = expenseAcceptanceAssessment({
    expenseAmount: "500.00",
    actual: true,
    activityRelated: true,
    documented: false,
    category: "general",
    categoryConditionsVerified: false,
  });
  assert.equal(undocumented.accepted, false);
  assert.ok(undocumented.failedConditions.some((condition) => condition.includes("مستند")));

  const donation = expenseAcceptanceAssessment({
    expenseAmount: "500.00",
    actual: true,
    activityRelated: true,
    documented: true,
    category: "donation",
    categoryConditionsVerified: false,
  });
  assert.equal(donation.accepted, false);
  assert.ok(donation.failedConditions.some((condition) => condition.includes("تبرع")));
});

test("unsupported-expense add-back is blocked when acceptance conditions are satisfied", () => {
  const row: ZakatWorkpaperRow = {
    id: "article-62",
    rule: "profit",
    profitType: "unsupportedExpense",
    amount: "500.00",
    accountId: DEFAULT_ACCOUNTS[16]!.id,
    evidence: "ورقة فحص المصروف",
    reviewed: true,
    expenseAcceptance: {
      expenseAmount: "500.00",
      actual: true,
      activityRelated: true,
      documented: false,
      category: "general",
      categoryConditionsVerified: false,
    },
  };
  const disallowed = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(disallowed.profitAdjustment, 500);
  assert.ok(!disallowed.issues.some((issue) => issue.includes("المصروف مستوفٍ")));

  const accepted = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [
      {
        ...row,
        expenseAcceptance: { ...row.expenseAcceptance!, documented: true },
      },
    ],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(accepted.zakatDue, null);
  assert.ok(accepted.issues.some((issue) => issue.includes("المصروف مستوفٍ")));
});

test("article 64 computes signed revenue and expense revaluation differences", () => {
  const revenue = article64Calculation({
    itemKind: "revenue",
    recordedAmount: "1,000.00",
    trueAmount: "1,250.25",
    valuationBasis: "عقد البيع",
  });
  assert.equal(revenue.adjustment, 250.25);
  assert.equal(
    article64Calculation({
      itemKind: "revenue",
      recordedAmount: "1,250.25",
      trueAmount: "1,000.00",
      valuationBasis: "عقد البيع",
    }).adjustment,
    -250.25,
  );
  assert.equal(
    article64Calculation({
      itemKind: "expense",
      recordedAmount: "1,250.25",
      trueAmount: "1,000.00",
      valuationBasis: "فاتورة المورد",
    }).adjustment,
    250.25,
  );
});

test("article 64 requires a documented basis and an exact calculated amount", () => {
  const row: ZakatWorkpaperRow = {
    id: "article-64",
    rule: "profit",
    profitType: "revaluation",
    amount: "250.25",
    accountId: DEFAULT_ACCOUNTS[17]!.id,
    evidence: "ورقة إعادة التقييم",
    reviewed: true,
    article64: {
      itemKind: "revenue",
      recordedAmount: "1,000.00",
      trueAmount: "1,250.25",
      valuationBasis: "عقد البيع ومصادقة العميل",
    },
  };
  const valid = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(valid.profitAdjustment, 250.25);
  assert.ok(!valid.issues.some((issue) => issue.includes("المادة 64")));

  const mismatch = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [{ ...row, amount: "250.24", article64: { ...row.article64!, valuationBasis: "" } }],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(mismatch.zakatDue, null);
  assert.ok(mismatch.issues.some((issue) => issue.includes("أساس تحديد")));
  assert.ok(mismatch.issues.some((issue) => issue.includes("لا يطابق فرق إعادة التقييم")));
});

test("article 65 evaluates the one-percent and insolvency certificate exemptions", () => {
  const base = {
    debtAmount: "100.00",
    annualRevenue: "10,000.00",
    auditorCertificate: false,
    revenueRecognized: true,
    businessRelated: true,
    notRelatedParty: true,
    finalInsolvencyJudgment: false,
  };
  const onePercent = badDebtAssessment(base);
  assert.equal(onePercent.withinOnePercent, true);
  assert.equal(onePercent.certificateExempt, true);
  assert.equal(onePercent.accepted, true);

  const aboveLimit = badDebtAssessment({ ...base, debtAmount: "100.01" });
  assert.equal(aboveLimit.withinOnePercent, false);
  assert.equal(aboveLimit.accepted, false);
  assert.ok(aboveLimit.failedConditions.some((condition) => condition.includes("شهادة")));
  assert.equal(
    badDebtAssessment({
      ...base,
      debtAmount: "100.01",
      finalInsolvencyJudgment: true,
    }).accepted,
    true,
  );
});

test("article 65 accepts add-back only when the bad debt fails acceptance conditions", () => {
  const row: ZakatWorkpaperRow = {
    id: "bad-debt",
    rule: "profit",
    profitType: "badDebtDisallowance",
    amount: "1,500.00",
    accountId: DEFAULT_ACCOUNTS[16]!.id,
    evidence: "كشف فحص الديون المعدومة",
    reviewed: true,
    badDebt: {
      debtAmount: "1,500.00",
      annualRevenue: "100,000.00",
      auditorCertificate: false,
      revenueRecognized: true,
      businessRelated: true,
      notRelatedParty: false,
      finalInsolvencyJudgment: false,
    },
  };
  const disallowed = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(disallowed.profitAdjustment, 1_500);
  assert.ok(!disallowed.issues.some((issue) => issue.includes("الدين مستوفٍ")));

  const accepted = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [
      {
        ...row,
        badDebt: {
          ...row.badDebt!,
          auditorCertificate: true,
          notRelatedParty: true,
        },
      },
    ],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(accepted.zakatDue, null);
  assert.ok(accepted.issues.some((issue) => issue.includes("الدين مستوفٍ")));
});

test("articles 48 and 49 require use, net book value and ownership support", () => {
  const accepted = fixedAssetDeductionAssessment({
    netBookValue: "100,000.00",
    category: "netFixedAssets",
    listedInStatements: true,
    heldForUse: true,
    registeredToTaxpayer: true,
    unregisteredException: "none",
    categoryConditionsVerified: false,
  });
  assert.equal(accepted.accepted, true);

  const unregistered = fixedAssetDeductionAssessment({
    netBookValue: "100,000.00",
    category: "netFixedAssets",
    listedInStatements: true,
    heldForUse: true,
    registeredToTaxpayer: false,
    unregisteredException: "businessUse",
    categoryConditionsVerified: false,
  });
  assert.equal(unregistered.accepted, true);

  const resale = fixedAssetDeductionAssessment({
    netBookValue: "100,000.00",
    category: "netFixedAssets",
    listedInStatements: true,
    heldForUse: false,
    registeredToTaxpayer: true,
    unregisteredException: "none",
    categoryConditionsVerified: false,
  });
  assert.equal(resale.accepted, false);
  assert.ok(resale.failedConditions.some((condition) => condition.includes("إعادة البيع")));
});

test("fixed-asset deduction is approved only at the verified net book value", () => {
  const row: ZakatWorkpaperRow = {
    id: "fixed-asset-48",
    rule: "fixedAsset",
    amount: "100,000.00",
    accountId: DEFAULT_ACCOUNTS[3]!.id,
    evidence: "سجل الأصول ومطابقة دفتر الأستاذ",
    reviewed: true,
    fixedAssetDeduction: {
      netBookValue: "100,000.00",
      category: "netFixedAssets",
      listedInStatements: true,
      heldForUse: true,
      registeredToTaxpayer: true,
      unregisteredException: "none",
      categoryConditionsVerified: false,
    },
  };
  const valid = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.ok(!valid.issues.some((issue) => issue.includes("شروط حسم الأصل")));
  assert.notEqual(valid.zakatDue, null);

  const mismatch = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [{ ...row, amount: "99,999.99" }],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(mismatch.zakatDue, null);
  assert.ok(mismatch.issues.some((issue) => issue.includes("صافي القيمة الدفترية")));
});

test("article 50 permits intangible deduction only when held for non-trading", () => {
  const accepted = intangibleDeductionAssessment({
    netBookValue: "10,000.00",
    listedInStatements: true,
    heldForNonTrading: true,
  });
  assert.equal(accepted.accepted, true);
  assert.equal(
    intangibleDeductionAssessment({
      netBookValue: "10,000.00",
      listedInStatements: true,
      heldForNonTrading: false,
    }).accepted,
    false,
  );

  const row: ZakatWorkpaperRow = {
    id: "intangible-50",
    rule: "intangible",
    amount: "10,000.00",
    accountId: DEFAULT_ACCOUNTS[4]!.id,
    evidence: "سجل الأصول غير الملموسة",
    reviewed: true,
    intangibleDeduction: {
      netBookValue: "10,000.00",
      listedInStatements: true,
      heldForNonTrading: true,
    },
  };
  const valid = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.ok(!valid.issues.some((issue) => issue.includes("غير الملموس غير مكتملة")));
  assert.notEqual(valid.zakatDue, null);
});

test("articles 42 and 43 require a non-trading local investment in a registered zakat entity", () => {
  const accepted = investmentDeductionAssessment({
    carryingAmount: "10,000.00",
    category: "localEntity",
    classifiedNonCurrent: true,
    heldForNonTrading: true,
    investeeRegistered: true,
    investeeSubjectToZakat: true,
    zakatPaidSeparately: false,
    auditorCertified: false,
    minimumBaseApplied: false,
    fundOwnerZakatIncluded: false,
    whollyOwnedByZakatTaxpayers: false,
    article46Alternative: false,
    ownershipPercent: "0.00",
    unableCalculateZakat: false,
    unableAccessDetails: false,
    unableProvideAuditor: false,
  });
  assert.equal(accepted.accepted, true);
  assert.equal(
    investmentDeductionAssessment({
      ...acceptedDetails(),
      investeeRegistered: false,
    }).accepted,
    false,
  );
});

function acceptedDetails() {
  return {
    carryingAmount: "10,000.00",
    category: "localEntity" as const,
    classifiedNonCurrent: true,
    heldForNonTrading: true,
    investeeRegistered: true,
    investeeSubjectToZakat: true,
    zakatPaidSeparately: false,
    auditorCertified: false,
    minimumBaseApplied: false,
    fundOwnerZakatIncluded: false,
    whollyOwnedByZakatTaxpayers: false,
    article46Alternative: false,
    ownershipPercent: "0.00",
    unableCalculateZakat: false,
    unableAccessDetails: false,
    unableProvideAuditor: false,
  };
}

test("articles 44 and 46 enforce foreign-investment certification or the narrow alternative", () => {
  const normal = investmentDeductionAssessment({
    ...acceptedDetails(),
    category: "foreignEntity",
    zakatPaidSeparately: true,
    auditorCertified: true,
    minimumBaseApplied: true,
  });
  assert.equal(normal.accepted, true);

  const alternative = {
    ...acceptedDetails(),
    category: "foreignEntity" as const,
    article46Alternative: true,
    ownershipPercent: "49.99",
    unableCalculateZakat: true,
    unableAccessDetails: true,
    unableProvideAuditor: true,
  };
  assert.equal(investmentDeductionAssessment(alternative).accepted, true);
  assert.equal(
    investmentDeductionAssessment({ ...alternative, ownershipPercent: "50.00" }).accepted,
    false,
  );
});

test("articles 45 and 77 require audited owner-zakat support for domestic funds", () => {
  const accepted = investmentDeductionAssessment({
    ...acceptedDetails(),
    category: "domesticFund",
    zakatPaidSeparately: true,
    auditorCertified: true,
    fundOwnerZakatIncluded: true,
  });
  assert.equal(accepted.accepted, true);
  assert.equal(
    investmentDeductionAssessment({
      ...acceptedDetails(),
      category: "domesticFund",
      zakatPaidSeparately: true,
      auditorCertified: true,
      fundOwnerZakatIncluded: false,
    }).accepted,
    false,
  );
});

test("investment deduction is approved only at its verified carrying amount", () => {
  const row: ZakatWorkpaperRow = {
    id: "investment-43",
    rule: "investment",
    amount: "10,000.00",
    accountId: DEFAULT_ACCOUNTS[4]!.id,
    evidence: "قوائم المستثمر فيها وشهادة التسجيل",
    reviewed: true,
    investmentDeduction: acceptedDetails(),
  };
  const valid = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [row],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.ok(!valid.issues.some((issue) => issue.includes("شروط حسم الاستثمار")));
  assert.notEqual(valid.zakatDue, null);

  const mismatch = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [{ ...row, amount: "9,999.99" }],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.equal(mismatch.zakatDue, null);
  assert.ok(mismatch.issues.some((issue) => issue.includes("القيمة الدفترية للاستثمار")));
});

test("article 25 liability allocation caps additions against deductions", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "asset-deduction",
      rule: "fixedAsset",
      amount: "300,000.00",
      accountId: DEFAULT_ACCOUNTS[3]!.id,
      evidence: "سجل الأصول",
      reviewed: true,
    },
    {
      id: "long-debt",
      rule: "liability",
      amount: "180,000.00",
      accountId: DEFAULT_ACCOUNTS[8]!.id,
      evidence: "كشف القرض",
      reviewed: true,
    },
  ];
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows);
  assert.equal(result.liabilityAllocation.nonCurrentAssets, 370_000);
  assert.equal(result.liabilityAllocation.eligibleNonCurrentDeductions, 300_000);
  assert.equal(result.liabilityAllocation.undeductedNonCurrentAssets, 70_000);
  assert.equal(result.liabilityAllocation.excludedLiabilities, 41_621.62);
  assert.equal(result.liabilityAllocation.maximumLiabilityAddition, 178_378.38);
  assert.equal(result.liabilityAllocation.allowedLiabilityAddition, 178_378.38);
  assert.equal(result.baseLimits.calculatedBase, 286_378.38);
  assert.equal(result.baseLimits.preliminaryBase, 286_378.38);
  assert.ok(result.issues.some((issue) => issue.includes("المادة 25")));
});

test("article 27 applies the adjusted-profit minimum when the calculated base is lower", () => {
  const accounts = DEFAULT_ACCOUNTS.map((account) => ({ ...account }));
  accounts[0]!.debit = "48,000.00";
  accounts[9]!.credit = "200,000.00";
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "fixed-assets",
      rule: "fixedAsset",
      amount: "310,000.00",
      accountId: accounts[3]!.id,
      evidence: "سجل الممتلكات والآلات والمعدات",
      reviewed: true,
    },
    {
      id: "intangibles",
      rule: "intangible",
      amount: "60,000.00",
      accountId: accounts[4]!.id,
      evidence: "سجل الأصول غير الملموسة",
      reviewed: true,
    },
  ];
  const result = zakatWorkpaper(DEFAULT_COMPANY, accounts, rows);
  assert.equal(result.baseLimits.calculatedBase, -62_000);
  assert.equal(result.baseLimits.nonDeductedAssets, 356_000);
  assert.equal(result.baseLimits.minimumAlternative, 356_000);
  assert.equal(result.baseLimits.minimumApplied, true);
  assert.equal(result.baseLimits.afterMinimum, 6_000);
  assert.equal(result.baseLimits.upperLimit, 308_000);
  assert.equal(result.baseLimits.preliminaryBase, 6_000);
});

test("article 28 upper limit includes items treated as equity", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "partner-loan-equity",
      rule: "equityEquivalent",
      amount: "20,000.00",
      accountId: DEFAULT_ACCOUNTS[8]!.id,
      evidence: "عقد قرض الشريك غير المستوفي لشروط الالتزام",
      reviewed: true,
    },
  ];
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows);
  assert.equal(result.baseLimits.upperLimit, 428_000);
  assert.equal(result.baseLimits.preliminaryBase, 428_000);
});

function acceptedLiabilityDetails() {
  return {
    closingBalance: "20,000.00",
    category: "nonCurrentDebt" as const,
    currentAssets: "0.00",
    currentLiabilities: "0.00",
    renewedSameCreditorPurpose: false,
    companyKind: "notApplicable" as const,
    auditedStatements: false,
    classifiedAsLiability: false,
    fixedRepaymentTerm: false,
    marketRateReturn: false,
    notSoleControl: false,
  };
}

test("article 29 distinguishes non-current liabilities from the two current exceptions", () => {
  assert.equal(liabilityAdditionAssessment(acceptedLiabilityDetails()).accepted, true);

  const excess = liabilityAdditionAssessment({
    ...acceptedLiabilityDetails(),
    category: "currentLiabilityExcess",
    closingBalance: "30,000.00",
    currentAssets: "70,000.00",
    currentLiabilities: "100,000.00",
  });
  assert.equal(excess.accepted, true);
  assert.equal(excess.expectedAccountType, "currentLiability");
  assert.equal(
    liabilityAdditionAssessment({
      ...acceptedLiabilityDetails(),
      category: "currentLiabilityExcess",
      closingBalance: "29,999.99",
      currentAssets: "70,000.00",
      currentLiabilities: "100,000.00",
    }).accepted,
    false,
  );
  assert.equal(
    liabilityAdditionAssessment({
      ...acceptedLiabilityDetails(),
      category: "renewedCurrentDebt",
      renewedSameCreditorPurpose: false,
    }).accepted,
    false,
  );
});

test("article 30 classifies partner loans from the company and financing conditions", () => {
  const liability = liabilityAdditionAssessment({
    ...acceptedLiabilityDetails(),
    category: "partnerLoan",
    companyKind: "unlisted",
    auditedStatements: true,
    classifiedAsLiability: true,
    fixedRepaymentTerm: true,
    marketRateReturn: true,
    notSoleControl: true,
  });
  assert.equal(liability.accepted, true);

  const equity = equityEquivalentAssessment({
    closingBalance: "20,000.00",
    category: "partnerLoan",
    companyKind: "unlisted",
    auditedStatements: true,
    classifiedAsLiability: true,
    fixedRepaymentTerm: false,
    marketRateReturn: true,
    notSoleControl: true,
    authorityDistributionDecision: false,
    depositedDuringYear: false,
    classificationBasis: "",
  });
  assert.equal(equity.accepted, true);
  assert.equal(
    equityEquivalentAssessment({
      ...equityDetails(),
      auditedStatements: true,
      classifiedAsLiability: true,
      fixedRepaymentTerm: true,
      marketRateReturn: true,
      notSoleControl: true,
    }).accepted,
    false,
  );
});

function equityDetails() {
  return {
    closingBalance: "20,000.00",
    category: "partnerLoan" as const,
    companyKind: "unlisted" as const,
    auditedStatements: false,
    classifiedAsLiability: false,
    fixedRepaymentTerm: false,
    marketRateReturn: false,
    notSoleControl: false,
    authorityDistributionDecision: false,
    depositedDuringYear: false,
    classificationBasis: "",
  };
}

test("articles 24 and 36 separate equity-like provisions and undistributed declared profits", () => {
  assert.equal(
    provisionAdditionAssessment({ closingBalance: "15,000.00", category: "general" }).accepted,
    true,
  );
  assert.equal(
    provisionAdditionAssessment({
      closingBalance: "15,000.00",
      category: "endOfService",
    }).accepted,
    false,
  );
  assert.equal(
    equityEquivalentAssessment({
      ...equityDetails(),
      category: "pendingDistribution",
      authorityDistributionDecision: true,
      depositedDuringYear: false,
    }).accepted,
    true,
  );
  assert.equal(
    equityEquivalentAssessment({
      ...equityDetails(),
      category: "pendingDistribution",
      authorityDistributionDecision: true,
      depositedDuringYear: true,
    }).accepted,
    false,
  );
});

test("liability addition requires the closing balance and matching statement classification", () => {
  const row: ZakatWorkpaperRow = {
    id: "liability-29",
    rule: "liability",
    amount: "20,000.00",
    accountId: DEFAULT_ACCOUNTS[8]!.id,
    evidence: "عقد التمويل وكشف الرصيد",
    reviewed: true,
    liabilityAddition: acceptedLiabilityDetails(),
  };
  const valid = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row]);
  assert.ok(!valid.issues.some((issue) => issue.includes("شروط إضافة الالتزام")));

  const mismatch = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [
    { ...row, amount: "19,999.99" },
  ]);
  assert.ok(mismatch.issues.some((issue) => issue.includes("رصيد آخر المدة")));

  const wrongClassification = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [
    { ...row, accountId: DEFAULT_ACCOUNTS[5]!.id },
  ]);
  assert.ok(wrongClassification.issues.some((issue) => issue.includes("غير المتداولة")));
});

function partnerReceivableDetails() {
  return {
    carryingAmount: "50,000.00",
    category: "partnerLoan" as const,
    borrowerKind: "unlisted" as const,
    borrowerFinancialStatements: true,
    repaymentTermUnspecified: true,
    returnNotMarketRate: true,
    taxpayerFullControl: true,
    borrowerRegistered: false,
    borrowerSubjectToZakat: true,
    governmentDelayProven: false,
    entitlementDocuments: false,
    classifiedCurrent: false,
    financeLeaseBotProject: false,
    noOffsetApplied: true,
  };
}

test("article 31 allows only qualifying partner receivables from zakat-subject borrowers", () => {
  assert.equal(receivableDeductionAssessment(partnerReceivableDetails()).accepted, true);
  assert.equal(
    receivableDeductionAssessment({
      ...partnerReceivableDetails(),
      borrowerKind: "listed",
    }).accepted,
    false,
  );
  assert.equal(
    receivableDeductionAssessment({
      ...partnerReceivableDetails(),
      borrowerSubjectToZakat: false,
    }).accepted,
    false,
  );
});

test("articles 32 to 35 enforce government evidence, no offset, and the finance-lease exception", () => {
  const government = receivableDeductionAssessment({
    ...partnerReceivableDetails(),
    category: "governmentOverdue",
    governmentDelayProven: true,
    entitlementDocuments: true,
    classifiedCurrent: true,
  });
  assert.equal(government.accepted, true);
  assert.equal(
    receivableDeductionAssessment({
      ...partnerReceivableDetails(),
      category: "otherLoan",
    }).accepted,
    false,
  );
  assert.equal(
    receivableDeductionAssessment({
      ...partnerReceivableDetails(),
      category: "financeLeaseAsset",
      financeLeaseBotProject: false,
    }).accepted,
    false,
  );
  assert.equal(
    receivableDeductionAssessment({
      ...partnerReceivableDetails(),
      noOffsetApplied: false,
    }).accepted,
    false,
  );
});

test("article 25 automatically adds current liabilities when a current asset is deducted", () => {
  const row: ZakatWorkpaperRow = {
    id: "government-receivable-32",
    rule: "receivable",
    amount: "50,000.00",
    accountId: DEFAULT_ACCOUNTS[1]!.id,
    evidence: "مطالبة حكومية وإثبات تأخر الصرف",
    reviewed: true,
    receivableDeduction: {
      ...partnerReceivableDetails(),
      category: "governmentOverdue",
      governmentDelayProven: true,
      entitlementDocuments: true,
      classifiedCurrent: true,
    },
  };
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row]);
  assert.equal(result.liabilityAllocation.currentAssets, 456_000);
  assert.equal(result.liabilityAllocation.currentLiabilities, 198_000);
  assert.equal(result.liabilityAllocation.currentAssetDeductions, 50_000);
  assert.equal(result.liabilityAllocation.automaticCurrentLiabilityAddition, 21_710.53);
  assert.ok(!result.issues.some((issue) => issue.includes("شروط حسم الرصيد المدين")));
});

function specialAssetDetails() {
  return {
    carryingAmount: "20,000.00",
    category: "deferredTaxAsset" as const,
    listedInStatements: true,
    classifiedNonCurrent: false,
    heldForSale: false,
    notForSale: false,
    notPartOfFinalProduct: false,
    employeeHousingPurpose: false,
    interestFreeOrDeferredSale: false,
    noFinancialProfitOrExtraFees: false,
    unitPriceNotAboveCost: false,
    noEarlyTerminationExtras: false,
    heldForNonTrading: false,
    issuerTreatsAsCapital: false,
    issuerDeclaration: false,
    legallyRequiredDeposit: false,
    noReturn: false,
  };
}

test("articles 51 and 52 distinguish deductible biological assets and materials from inventory", () => {
  assert.equal(
    specialAssetDeductionAssessment({
      ...specialAssetDetails(),
      category: "biologicalAsset",
      classifiedNonCurrent: true,
    }).accepted,
    true,
  );
  assert.equal(
    specialAssetDeductionAssessment({
      ...specialAssetDetails(),
      category: "biologicalAsset",
      classifiedNonCurrent: true,
      heldForSale: true,
    }).accepted,
    false,
  );
  assert.equal(
    specialAssetDeductionAssessment({
      ...specialAssetDetails(),
      category: "rawMaterials",
      notForSale: true,
      notPartOfFinalProduct: true,
    }).accepted,
    true,
  );
  assert.equal(
    fixedAssetDeductionAssessment({
      netBookValue: "20,000.00",
      category: "spareParts",
      listedInStatements: true,
      heldForUse: true,
      registeredToTaxpayer: true,
      unregisteredException: "none",
      categoryConditionsVerified: false,
    }).accepted,
    false,
  );
});

test("articles 53 to 56 enforce employee-housing, capital-instrument and deposit conditions", () => {
  assert.equal(
    specialAssetDeductionAssessment({
      ...specialAssetDetails(),
      category: "employeeHousingLoan",
      interestFreeOrDeferredSale: true,
      noFinancialProfitOrExtraFees: true,
      unitPriceNotAboveCost: true,
      noEarlyTerminationExtras: true,
    }).accepted,
    true,
  );
  assert.equal(
    specialAssetDeductionAssessment({
      ...specialAssetDetails(),
      category: "sukukBond",
      heldForNonTrading: true,
      issuerTreatsAsCapital: true,
      issuerDeclaration: true,
    }).accepted,
    true,
  );
  assert.equal(
    specialAssetDeductionAssessment({
      ...specialAssetDetails(),
      category: "statutoryDeposit",
      legallyRequiredDeposit: true,
      noReturn: false,
    }).accepted,
    false,
  );
  assert.equal(specialAssetDeductionAssessment(specialAssetDetails()).accepted, true);
});

test("current raw-material deduction triggers the article 25 current-liability addition", () => {
  const row: ZakatWorkpaperRow = {
    id: "raw-material-52",
    rule: "specialAsset",
    amount: "20,000.00",
    accountId: DEFAULT_ACCOUNTS[2]!.id,
    evidence: "كشف المواد الخام واستخداماتها",
    reviewed: true,
    specialAssetDeduction: {
      ...specialAssetDetails(),
      category: "rawMaterials",
      notForSale: true,
      notPartOfFinalProduct: true,
    },
  };
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row]);
  assert.equal(result.liabilityAllocation.currentAssetDeductions, 20_000);
  assert.equal(result.liabilityAllocation.automaticCurrentLiabilityAddition, 8_684.21);
  assert.ok(!result.issues.some((issue) => issue.includes("شروط حسم الأصل الخاص")));
});

test("reconciliation warns on excessive or wrongly classified balance-sheet items", () => {
  const id = DEFAULT_ACCOUNTS[3]!.id;
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "a",
      rule: "fixedAsset",
      amount: "200,000",
      accountId: id,
      evidence: "أ",
      reviewed: true,
    },
    {
      id: "b",
      rule: "intangible",
      amount: "120,000",
      accountId: id,
      evidence: "ب",
      reviewed: true,
    },
    {
      id: "c",
      rule: "fixedAsset",
      amount: "10",
      accountId: DEFAULT_ACCOUNTS[0]!.id,
      evidence: "ج",
      reviewed: true,
    },
  ];
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows);
  assert.equal(result.reconciliations.find((item) => item.accountId === id)?.difference, -10_000);
  assert.ok(result.issues.some((issue) => issue.includes("يتجاوز رصيده")));
  assert.ok(result.issues.some((issue) => issue.includes("ليس أصلاً غير متداول")));
  assert.equal(result.zakatDue, null);
});

test("a saved project restores its fiscal dates and balances", () => {
  const file = JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS));
  const restored = parseProjectSnapshot(file);
  assert.equal(restored.company.periodStart, "2025-01-01");
  assert.equal(restored.company.periodEnd, "2025-12-31");
  assert.equal(balanceSheet(restored.accounts).variance, 0);
});

test("audit fingerprint uses canonical SHA-256 values for Arabic and reordered objects", () => {
  assert.equal(
    sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  assert.equal(
    sha256Hex("قوائم"),
    "6dcd2bcfdc70a372cd885c8a8e90deca4381bad46b9ef91bfda4d1b8dd61a692",
  );
  assert.equal(
    canonicalStringify({ b: 2, a: { y: 2, x: 1 } }),
    canonicalStringify({ a: { x: 1, y: 2 }, b: 2 }),
  );
});

test("schema 30 project fingerprints are deterministic and reject changed saved content", () => {
  const first = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  const second = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  assert.deepEqual(first.auditFingerprint, second.auditFingerprint);
  assert.match(first.auditFingerprint.auditId, /^QW-[A-F0-9]{16}$/);
  assert.equal(first.auditFingerprint.packageHash.length, 64);
  assert.equal(
    parseProjectSnapshot(JSON.stringify(first)).auditFingerprint.auditId,
    first.auditFingerprint.auditId,
  );

  const changed = structuredClone(first);
  changed.accounts[0]!.debit = "500,001.00";
  assert.throws(() => parseProjectSnapshot(JSON.stringify(changed)), /فشلت مطابقة بصمة التدقيق/);

  const missing = structuredClone(first) as unknown as Record<string, unknown>;
  delete missing["auditFingerprint"];
  assert.throws(() => parseProjectSnapshot(JSON.stringify(missing)), /بصمة التدقيق/);
});

test("schema 28 projects migrate to a verified schema 30 fingerprint", () => {
  const legacy = structuredClone(
    createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS),
  ) as unknown as Record<string, unknown>;
  legacy["schemaVersion"] = 28;
  delete legacy["auditFingerprint"];
  const migrated = parseProjectSnapshot(JSON.stringify(legacy));
  assert.equal(migrated.schemaVersion, 30);
  assert.match(migrated.auditFingerprint.auditId, /^QW-[A-F0-9]{16}$/);
});

test("project comparison isolates classification changes and reports output impact", () => {
  const reference = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  const reclassified = reference.accounts.map((account, index) =>
    index === 0 ? applyAccountStatementClassification(account, "tradeReceivables") : account,
  );
  const current = createProjectSnapshot(DEFAULT_COMPANY, reclassified);
  const comparison = compareProjectSnapshots(reference, current);
  assert.equal(comparison.identical, false);
  assert.equal(comparison.changes.find((change) => change.id === "balances")?.changed, false);
  assert.equal(comparison.changes.find((change) => change.id === "classifications")?.changed, true);
  assert.equal(comparison.changes.find((change) => change.id === "zakat")?.changed, true);
  assert.equal(comparison.changes.find((change) => change.id === "outputs")?.changed, true);
  assert.equal(compareProjectSnapshots(reference, reference).identical, true);
});

test("detailed project comparison matches independent imports and exports an auditable workbook", () => {
  const reference = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  const currentAccounts = DEFAULT_ACCOUNTS.map((account, index) => ({
    ...account,
    id: `imported-${index}`,
    ...(index === 0
      ? {
          name: `${account.name} الرئيسي`,
          debit: String(parseAmount(account.debit) + 100),
          statementClass: "tradeReceivables" as const,
        }
      : index === 1
        ? { debit: String(parseAmount(account.debit) - 100) }
        : {}),
  }));
  currentAccounts.push({
    id: "imported-zero-account",
    code: "119999",
    name: "حساب صفري جديد",
    debit: "0.00",
    credit: "0.00",
    priorDebit: "0.00",
    priorCredit: "0.00",
    ...classificationDefaults("otherCurrentAssets", "manual"),
    zakatClass: "otherCurrentAsset",
  });
  const current = createProjectSnapshot(
    DEFAULT_COMPANY,
    currentAccounts,
    [
      {
        id: "new-zakat-row",
        rule: "liability",
        amount: "0.00",
        accountId: currentAccounts[8]!.id,
        evidence: "مرجع جديد",
        reviewed: false,
      },
    ],
    DEFAULT_ZAKAT_PROFILE,
    DEFAULT_ZAKAT_CERTIFICATION,
    [],
    [],
    { ...DEFAULT_REPORT_APPROVAL, notes: "تحديث نطاق المراجعة" },
  );

  const comparison = compareProjectSnapshotsDetailed(reference, current);
  assert.equal(comparison.identical, false);
  assert.equal(comparison.counts.accounts.added, 1);
  assert.equal(comparison.counts.accounts.removed, 0);
  assert.equal(comparison.counts.accounts.changed, 2);
  assert.equal(
    comparison.accountDifferences.find((row) => row.currentCode === DEFAULT_ACCOUNTS[0]!.code)
      ?.matchBasis,
    "code",
  );
  assert.ok(
    comparison.classificationDifferences.some(
      (row) =>
        row.accountCode === DEFAULT_ACCOUNTS[0]!.code && row.field === "التصنيف المالي الهرمي",
    ),
  );
  assert.equal(comparison.counts.zakat.added, 1);
  assert.ok(
    comparison.contextDifferences.some(
      (row) => row.section === "approval" && row.field === "ملاحظات الإصدار",
    ),
  );
  assert.ok(comparison.detailCount >= 6);

  const workbook = buildProjectComparisonWorkbook(comparison);
  assert.deepEqual(workbook.SheetNames, [
    "ملخص المقارنة",
    "فروقات الحسابات",
    "فروقات التصنيف",
    "فروقات الزكاة",
    "فروقات أخرى",
  ]);
  const summaryRows = XLSX.utils.sheet_to_json<(string | number)[]>(
    workbook.Sheets["ملخص المقارنة"]!,
    { header: 1, raw: true },
  );
  assert.ok(
    summaryRows.some(
      (row) =>
        row[0] === "معرف تدقيق النسخة المرجعية" && row[1] === reference.auditFingerprint.auditId,
    ),
  );
  const accountRows = XLSX.utils.sheet_to_json<(string | number)[]>(
    workbook.Sheets["فروقات الحسابات"]!,
    { header: 1, raw: true },
  );
  assert.ok(accountRows.some((row) => row[3] === "119999" && row[0] === "مضاف"));
});

test("detailed account matching falls back to stable id then unique name and type", () => {
  const reference = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  const idMatchedAccounts = DEFAULT_ACCOUNTS.map((account, index) =>
    index === 0 ? { ...account, code: "NEW-CODE" } : account,
  );
  const idComparison = compareProjectSnapshotsDetailed(
    reference,
    createProjectSnapshot(DEFAULT_COMPANY, idMatchedAccounts),
  );
  assert.equal(
    idComparison.accountDifferences.find((row) => row.currentCode === "NEW-CODE")?.matchBasis,
    "id",
  );

  const nameMatchedAccounts = DEFAULT_ACCOUNTS.map((account, index) =>
    index === 0 ? { ...account, id: "new-id", code: "" } : account,
  );
  const nameComparison = compareProjectSnapshotsDetailed(
    reference,
    createProjectSnapshot(DEFAULT_COMPANY, nameMatchedAccounts),
  );
  assert.equal(
    nameComparison.accountDifferences.find((row) => row.currentAccountId === "new-id")?.matchBasis,
    "nameType",
  );
});

test("project import rejects duplicate ids, unknown types and invalid dates", () => {
  const snapshot = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  snapshot.accounts[1]!.id = snapshot.accounts[0]!.id;
  assert.throws(() => parseProjectSnapshot(JSON.stringify(snapshot)), /معرّف مكرر/);
  snapshot.accounts[1]!.id = "different";
  snapshot.accounts[1]!.type = "not-a-type" as (typeof snapshot.accounts)[1]["type"];
  assert.throws(() => parseProjectSnapshot(JSON.stringify(snapshot)), /تصنيف الحساب/);
  snapshot.accounts[1]!.type = "currentAsset";
  snapshot.company.periodEnd = "2025-02-30";
  assert.throws(() => parseProjectSnapshot(JSON.stringify(snapshot)), /تاريخا بداية/);
});

test("workpaper preserves evidence, uses halalas, and never reports zakat due", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "liab",
      rule: "liability",
      amount: "1,000.10",
      accountId: DEFAULT_ACCOUNTS[8]!.id,
      evidence: "كشف قرض 1",
      reviewed: true,
    },
    {
      id: "asset",
      rule: "fixedAsset",
      amount: "200.05",
      accountId: DEFAULT_ACCOUNTS[3]!.id,
      evidence: "سجل الأصل 2",
      reviewed: true,
    },
  ];
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows);
  assert.equal(result.days, 365);
  assert.equal(result.rawSubtotal, 408_800.05);
  assert.equal(result.zakatDue, null);
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows)),
  );
  assert.deepEqual(restored.zakatRows, rows);
});

test("workpaper warns when source or review is missing and rejects inapplicable rule sets", () => {
  const row: ZakatWorkpaperRow = {
    id: "x",
    rule: "intangible",
    amount: "10",
    accountId: "missing",
    evidence: "",
    reviewed: false,
  };
  const company = {
    ...DEFAULT_COMPANY,
    fiscalYear: "2023",
    periodStart: "2023-01-01",
    periodEnd: "2023-12-31",
  };
  const result = zakatWorkpaper(company, DEFAULT_ACCOUNTS, [row]);
  assert.ok(result.issues.some((issue) => issue.includes("غير ساري")));
  assert.equal(result.zakatDue, null);
  assert.ok(result.issues.some((issue) => issue.includes("مستند")));
  assert.throws(
    () => zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [{ ...row, amount: "-10" }]),
    /سالب/,
  );
  assert.equal(financialPeriodDays({ ...DEFAULT_COMPANY, periodEnd: "2025-01-01" }), 1);
  assert.equal(
    financialPeriodDays({ ...DEFAULT_COMPANY, periodStart: "2024-01-01", periodEnd: "2024-12-31" }),
    366,
  );
  assert.throws(
    () =>
      parseProjectSnapshot(
        JSON.stringify({
          ...createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS),
          zakatRows: [{ ...row, rule: "toString" }],
        }),
      ),
    /ورقة الزكاة/,
  );
});

test("version one backups migrate to empty workpaper", () => {
  const old: Record<string, unknown> = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  old["schemaVersion"] = 1;
  delete old["zakatRows"];
  assert.deepEqual(parseProjectSnapshot(JSON.stringify(old)).zakatRows, []);
  assert.deepEqual(parseProjectSnapshot(JSON.stringify(old)).zakatProfile, DEFAULT_ZAKAT_PROFILE);
});

test("taxpayer scope supports finance activities and handles short periods", () => {
  assert.equal(zakatScope(DEFAULT_ZAKAT_PROFILE, 365).supported, true);
  const finance = zakatScope({ ...DEFAULT_ZAKAT_PROFILE, activity: "finance" }, 365);
  assert.equal(finance.supported, true);
  assert.equal(finance.blockers.length, 0);
  const finalShort = zakatScope({ ...DEFAULT_ZAKAT_PROFILE, periodKind: "final" }, 100);
  assert.equal(finalShort.finalShortPeriodNotSubject, true);
  const firstShort = zakatWorkpaper(
    { ...DEFAULT_COMPANY, fiscalYear: "2025", periodStart: "2025-01-01", periodEnd: "2025-03-01" },
    DEFAULT_ACCOUNTS,
    [],
    { ...DEFAULT_ZAKAT_PROFILE, periodKind: "first" },
  );
  assert.ok(firstShort.warnings.some((warning) => warning.includes("تخضع")));
  assert.equal(firstShort.zakatDue, null);
});

test("zakat rate follows article 15 for Hijri and day-count financial years", () => {
  assert.equal(zakatRate({ ...DEFAULT_ZAKAT_PROFILE, yearBasis: "hijri" }, 355), 0.025);
  assert.equal(zakatRate(DEFAULT_ZAKAT_PROFILE, 354), 0.025);
  assert.equal(zakatRate(DEFAULT_ZAKAT_PROFILE, 365), (0.025 / 354) * 365);
  assert.equal(
    zakatRate({ ...DEFAULT_ZAKAT_PROFILE, yearBasis: "hijri", periodKind: "first" }, 100),
    (0.025 / 354) * 100,
  );
  assert.throws(() => zakatRate(DEFAULT_ZAKAT_PROFILE, 0), /أيام/);
});

test("project backups preserve and validate taxpayer scope", () => {
  const profile = { ...DEFAULT_ZAKAT_PROFILE, ownership: "mixed" as const };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], profile)),
  );
  assert.deepEqual(restored.zakatProfile, profile);
  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid as unknown as Record<string, unknown>)["zakatProfile"] = {
    ...DEFAULT_ZAKAT_PROFILE,
    method: "unknown",
  };
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /نطاق المكلف/);
});

test("schema 30 locks the zakat rule set and schema 27 migrates to the current version", () => {
  const snapshot = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  assert.equal(snapshot.schemaVersion, 30);
  assert.equal(snapshot.zakatProfile.ruleSetId, CURRENT_ZAKAT_RULE_SET_ID);

  const legacy = structuredClone(snapshot) as unknown as Record<string, unknown>;
  legacy["schemaVersion"] = 27;
  const legacyProfile = legacy["zakatProfile"] as Record<string, unknown>;
  delete legacyProfile["ruleSetId"];
  assert.equal(
    parseProjectSnapshot(JSON.stringify(legacy)).zakatProfile.ruleSetId,
    CURRENT_ZAKAT_RULE_SET_ID,
  );

  const missing = structuredClone(snapshot) as unknown as Record<string, unknown>;
  delete (missing["zakatProfile"] as Record<string, unknown>)["ruleSetId"];
  assert.throws(() => parseProjectSnapshot(JSON.stringify(missing)), /إصدار قواعد الزكاة/);

  const unknown = structuredClone(snapshot) as unknown as Record<string, unknown>;
  (unknown["zakatProfile"] as Record<string, unknown>)["ruleSetId"] = "unknown-rule-set";
  assert.throws(() => parseProjectSnapshot(JSON.stringify(unknown)), /نطاق المكلف/);
});

test("mixed ownership requires a complete 100 percent ownership reconciliation", () => {
  const incomplete = ownershipAssessment({
    ...DEFAULT_ZAKAT_PROFILE,
    ownership: "mixed",
    zakatOwnershipPercent: "60.0000",
    incomeTaxOwnershipPercent: "35.0000",
  });
  assert.equal(incomplete.accepted, false);
  assert.ok(incomplete.failedConditions.some((condition) => condition.includes("100%")));

  const accepted = ownershipAssessment({
    ...DEFAULT_ZAKAT_PROFILE,
    ownership: "mixed",
    zakatOwnershipPercent: "60.0000",
    incomeTaxOwnershipPercent: "40.0000",
    ownershipEvidence: "سجل المساهمين في 31-12-2026",
    ownershipRegisterVerified: true,
    indirectOwnershipReviewed: true,
    listedMarketExceptionReviewed: true,
  });
  assert.equal(accepted.accepted, true);
  assert.equal(accepted.totalPercent, 100);
});

test("mixed ownership applies zakat only to the verified zakat share of the base", () => {
  const full = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  const mixedProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    ownership: "mixed" as const,
    zakatOwnershipPercent: "60.0000",
    incomeTaxOwnershipPercent: "40.0000",
    ownershipEvidence: "عقد التأسيس وسجل المساهمين في نهاية الفترة",
    ownershipRegisterVerified: true,
    indirectOwnershipReviewed: true,
    listedMarketExceptionReviewed: true,
  };
  const mixed = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], mixedProfile, APPROVED_ZAKAT);
  assert.equal(mixed.scope.supported, true);
  assert.equal(
    mixed.ownershipAllocation.zakatShareBase,
    Math.round(full.baseLimits.preliminaryBase * 60) / 100,
  );
  assert.equal(
    mixed.ownershipAllocation.nonZakatReferenceShare,
    full.baseLimits.preliminaryBase - mixed.ownershipAllocation.zakatShareBase,
  );
  assert.ok((mixed.zakatDue ?? 0) < (full.zakatDue ?? 0));
  assert.match(mixed.ownershipAllocation.note, /ليست وعاء ضريبة الدخل/);
});

test("incomplete mixed ownership blocks a statutory zakat result", () => {
  const result = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...DEFAULT_ZAKAT_PROFILE,
      ownership: "mixed",
      zakatOwnershipPercent: "70.0000",
      incomeTaxOwnershipPercent: "20.0000",
    },
    APPROVED_ZAKAT,
  );
  assert.equal(result.scope.supported, false);
  assert.equal(result.zakatDue, null);
  assert.ok(result.scope.blockers.some((blocker) => blocker.includes("الملكية المختلطة")));
});

test("schema 16 preserves mixed ownership audit data and schema 15 gains safe defaults", () => {
  const profile = {
    ...DEFAULT_ZAKAT_PROFILE,
    ownership: "mixed" as const,
    zakatOwnershipPercent: "75.0000",
    incomeTaxOwnershipPercent: "25.0000",
    ownershipEvidence: "سجل مساهمين معتمد",
    ownershipRegisterVerified: true,
    indirectOwnershipReviewed: true,
    listedMarketExceptionReviewed: true,
  };
  const snapshot = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], profile);
  assert.deepEqual(parseProjectSnapshot(JSON.stringify(snapshot)).zakatProfile, profile);

  const old = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  old["schemaVersion"] = 15;
  const oldProfile = { ...(old["zakatProfile"] as ZakatProfile) } as Record<string, unknown>;
  delete oldProfile["zakatOwnershipPercent"];
  delete oldProfile["incomeTaxOwnershipPercent"];
  delete oldProfile["ownershipEvidence"];
  delete oldProfile["ownershipRegisterVerified"];
  delete oldProfile["indirectOwnershipReviewed"];
  delete oldProfile["listedMarketExceptionReviewed"];
  old["zakatProfile"] = oldProfile;
  const restored = parseProjectSnapshot(JSON.stringify(old));
  assert.equal(restored.zakatProfile.zakatOwnershipPercent, "100.0000");
  assert.equal(restored.zakatProfile.incomeTaxOwnershipPercent, "0.0000");
});

test("version three backups gain the default Gregorian rate basis", () => {
  const old: Record<string, unknown> = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  old["schemaVersion"] = 3;
  const profile = { ...(old["zakatProfile"] as ZakatProfile) } as Record<string, unknown>;
  delete profile["yearBasis"];
  old["zakatProfile"] = profile;
  assert.equal(parseProjectSnapshot(JSON.stringify(old)).zakatProfile.yearBasis, "gregorian");
});

test("version five profit adjustments migrate as legacy and require reclassification", () => {
  const old: Record<string, unknown> = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [
    {
      id: "old-profit-adjustment",
      rule: "profit",
      profitType: "revaluation",
      amount: "100.00",
      accountId: DEFAULT_ACCOUNTS[16]!.id,
      evidence: "ورقة قديمة",
      reviewed: true,
    },
  ]);
  old["schemaVersion"] = 5;
  delete (old["zakatRows"] as Array<Record<string, unknown>>)[0]!["profitType"];
  const restored = parseProjectSnapshot(JSON.stringify(old));
  assert.equal(restored.zakatRows[0]!.profitType, "legacy");
  const result = zakatWorkpaper(
    restored.company,
    restored.accounts,
    restored.zakatRows,
    restored.zakatProfile,
    restored.zakatCertification,
  );
  assert.equal(result.readiness.ready, false);
  assert.ok(result.issues.some((issue) => issue.includes("أعد تصنيف")));
});

test("current project schema rejects unknown profit adjustment classifications", () => {
  const snapshot = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (snapshot.zakatRows as unknown[]).push({
    id: "invalid-profit-adjustment",
    rule: "profit",
    profitType: "unknown",
    amount: "100.00",
    accountId: DEFAULT_ACCOUNTS[16]!.id,
    evidence: "مرجع",
    reviewed: true,
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(snapshot)), /ورقة الزكاة/);
});

test("project backups preserve and validate article 60 audit inputs", () => {
  const row: ZakatWorkpaperRow = {
    id: "article-60-backup",
    rule: "profit",
    profitType: "unreportedRevenue",
    amount: "60.00",
    accountId: DEFAULT_ACCOUNTS[17]!.id,
    evidence: "مطابقة الإيرادات",
    reviewed: true,
    article60: {
      declaredRevenue: "1,000.00",
      verifiedRevenue: "1,400.00",
      declaredGrossProfit: "100.00",
    },
  };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row])),
  );
  assert.deepEqual(restored.zakatRows[0]!.article60, row.article60);

  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid.zakatRows as unknown[]).push({
    ...row,
    article60: { declaredRevenue: 1_000 },
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /ورقة الزكاة/);
});

test("project backups preserve and validate articles 61 to 63 audit inputs", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "article-61-backup",
      rule: "profit",
      profitType: "overstatedExpense",
      amount: "300.00",
      accountId: DEFAULT_ACCOUNTS[16]!.id,
      evidence: "مطابقة المصروفات",
      reviewed: true,
      article61: { declaredExpense: "1,200.00", verifiedExpense: "900.00" },
    },
    {
      id: "article-62-backup",
      rule: "profit",
      profitType: "unsupportedExpense",
      amount: "500.00",
      accountId: DEFAULT_ACCOUNTS[16]!.id,
      evidence: "فحص المستندات",
      reviewed: true,
      expenseAcceptance: {
        expenseAmount: "500.00",
        actual: true,
        activityRelated: true,
        documented: false,
        category: "donation",
        categoryConditionsVerified: false,
      },
    },
  ];
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows)),
  );
  assert.deepEqual(restored.zakatRows[0]!.article61, rows[0]!.article61);
  assert.deepEqual(restored.zakatRows[1]!.expenseAcceptance, rows[1]!.expenseAcceptance);

  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid.zakatRows as unknown[]).push({
    ...rows[1],
    expenseAcceptance: { ...rows[1]!.expenseAcceptance, category: "unknown" },
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /ورقة الزكاة/);
});

test("project backups preserve and validate article 64 revaluation inputs", () => {
  const row: ZakatWorkpaperRow = {
    id: "article-64-backup",
    rule: "profit",
    profitType: "revaluation",
    amount: "250.00",
    accountId: DEFAULT_ACCOUNTS[17]!.id,
    evidence: "إعادة تقييم الإيراد",
    reviewed: true,
    article64: {
      itemKind: "revenue",
      recordedAmount: "1,000.00",
      trueAmount: "1,250.00",
      valuationBasis: "عقد ومصادقة",
    },
  };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row])),
  );
  assert.deepEqual(restored.zakatRows[0]!.article64, row.article64);

  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid.zakatRows as unknown[]).push({
    ...row,
    article64: { ...row.article64, itemKind: "asset" },
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /ورقة الزكاة/);
});

test("project backups preserve and validate asset deduction reviews", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "fixed-asset-backup",
      rule: "fixedAsset",
      amount: "100,000.00",
      accountId: DEFAULT_ACCOUNTS[3]!.id,
      evidence: "سجل الأصول",
      reviewed: true,
      fixedAssetDeduction: {
        netBookValue: "100,000.00",
        category: "netFixedAssets",
        listedInStatements: true,
        heldForUse: true,
        registeredToTaxpayer: true,
        unregisteredException: "none",
        categoryConditionsVerified: false,
      },
    },
    {
      id: "intangible-backup",
      rule: "intangible",
      amount: "10,000.00",
      accountId: DEFAULT_ACCOUNTS[4]!.id,
      evidence: "سجل الأصول غير الملموسة",
      reviewed: true,
      intangibleDeduction: {
        netBookValue: "10,000.00",
        listedInStatements: true,
        heldForNonTrading: true,
      },
    },
  ];
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows)),
  );
  assert.deepEqual(restored.zakatRows[0]!.fixedAssetDeduction, rows[0]!.fixedAssetDeduction);
  assert.deepEqual(restored.zakatRows[1]!.intangibleDeduction, rows[1]!.intangibleDeduction);

  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid.zakatRows as unknown[]).push({
    ...rows[0],
    fixedAssetDeduction: { ...rows[0]!.fixedAssetDeduction, category: "unknown" },
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /ورقة الزكاة/);
});

test("project backups preserve and validate investment deduction reviews", () => {
  const row: ZakatWorkpaperRow = {
    id: "investment-backup",
    rule: "investment",
    amount: "10,000.00",
    accountId: DEFAULT_ACCOUNTS[4]!.id,
    evidence: "قوائم المستثمر فيها",
    reviewed: true,
    investmentDeduction: acceptedDetails(),
  };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row])),
  );
  assert.deepEqual(restored.zakatRows[0]!.investmentDeduction, row.investmentDeduction);

  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid.zakatRows as unknown[]).push({
    ...row,
    investmentDeduction: { ...row.investmentDeduction, category: "unknown" },
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /ورقة الزكاة/);
});

test("project backups preserve and validate liability and equity classification reviews", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "liability-backup",
      rule: "liability",
      amount: "20,000.00",
      accountId: DEFAULT_ACCOUNTS[8]!.id,
      evidence: "عقد تمويل",
      reviewed: true,
      liabilityAddition: acceptedLiabilityDetails(),
    },
    {
      id: "equity-equivalent-backup",
      rule: "equityEquivalent",
      amount: "20,000.00",
      accountId: DEFAULT_ACCOUNTS[8]!.id,
      evidence: "قرض شريك",
      reviewed: true,
      equityEquivalent: equityDetails(),
    },
    {
      id: "provision-backup",
      rule: "provision",
      amount: "15,000.00",
      accountId: DEFAULT_ACCOUNTS[8]!.id,
      evidence: "كشف المخصص",
      reviewed: true,
      provisionAddition: { closingBalance: "15,000.00", category: "general" },
    },
  ];
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows)),
  );
  assert.deepEqual(restored.zakatRows[0]!.liabilityAddition, rows[0]!.liabilityAddition);
  assert.deepEqual(restored.zakatRows[1]!.equityEquivalent, rows[1]!.equityEquivalent);
  assert.deepEqual(restored.zakatRows[2]!.provisionAddition, rows[2]!.provisionAddition);

  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid.zakatRows as unknown[]).push({
    ...rows[0],
    liabilityAddition: { ...rows[0]!.liabilityAddition, category: "unknown" },
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /ورقة الزكاة/);
});

test("project backups preserve and validate receivable deduction reviews", () => {
  const row: ZakatWorkpaperRow = {
    id: "receivable-backup",
    rule: "receivable",
    amount: "50,000.00",
    accountId: DEFAULT_ACCOUNTS[1]!.id,
    evidence: "ملف قرض الشريك",
    reviewed: true,
    receivableDeduction: partnerReceivableDetails(),
  };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row])),
  );
  assert.deepEqual(restored.zakatRows[0]!.receivableDeduction, row.receivableDeduction);

  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid.zakatRows as unknown[]).push({
    ...row,
    receivableDeduction: { ...row.receivableDeduction, category: "unknown" },
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /ورقة الزكاة/);
});

test("project backups preserve and validate special-asset deduction reviews", () => {
  const row: ZakatWorkpaperRow = {
    id: "special-asset-backup",
    rule: "specialAsset",
    amount: "20,000.00",
    accountId: DEFAULT_ACCOUNTS[4]!.id,
    evidence: "كشف الأصل الضريبي المؤجل",
    reviewed: true,
    specialAssetDeduction: specialAssetDetails(),
  };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row])),
  );
  assert.deepEqual(restored.zakatRows[0]!.specialAssetDeduction, row.specialAssetDeduction);

  const invalid = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  (invalid.zakatRows as unknown[]).push({
    ...row,
    specialAssetDeduction: { ...row.specialAssetDeduction, category: "unknown" },
  });
  assert.throws(() => parseProjectSnapshot(JSON.stringify(invalid)), /ورقة الزكاة/);
});

test("project backups preserve approvals and older versions reopen unapproved", () => {
  const approved = createProjectSnapshot(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  assert.deepEqual(
    parseProjectSnapshot(JSON.stringify(approved)).zakatCertification,
    APPROVED_ZAKAT,
  );

  const old: Record<string, unknown> = { ...approved, schemaVersion: 4 };
  delete old["zakatCertification"];
  assert.deepEqual(
    parseProjectSnapshot(JSON.stringify(old)).zakatCertification,
    DEFAULT_ZAKAT_CERTIFICATION,
  );
});

test("zakat audit trail explains articles, documents, and approved impact per item", () => {
  const row: ZakatWorkpaperRow = {
    id: "audit-fixed-asset",
    rule: "fixedAsset",
    amount: "100,000.00",
    accountId: DEFAULT_ACCOUNTS[3]!.id,
    evidence: "سجل الأصول رقم FA-2026 ومطابقة الأستاذ",
    reviewed: true,
    fixedAssetDeduction: {
      netBookValue: "100,000.00",
      category: "netFixedAssets",
      listedInStatements: true,
      heldForUse: true,
      registeredToTaxpayer: true,
      unregisteredException: "none",
      categoryConditionsVerified: false,
    },
  };
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row]);
  const item = result.auditTrail[0]!;
  assert.equal(item.article, "26، 49");
  assert.equal(item.status, "accepted");
  assert.equal(item.proposedImpact, -100_000);
  assert.equal(item.approvedImpact, -100_000);
  assert.match(item.zakatClassification, /ممتلكات وآلات ومعدات/);
  assert.ok(item.requiredDocuments.some((document) => document.includes("سجل الأصول")));
  assert.deepEqual(item.missingRequirements, []);
});

test("zakat audit trail blocks approval when evidence or specialist review is missing", () => {
  const row: ZakatWorkpaperRow = {
    id: "audit-incomplete",
    rule: "fixedAsset",
    amount: "100,000.00",
    accountId: DEFAULT_ACCOUNTS[3]!.id,
    evidence: "",
    reviewed: false,
    fixedAssetDeduction: {
      netBookValue: "100,000.00",
      category: "netFixedAssets",
      listedInStatements: true,
      heldForUse: true,
      registeredToTaxpayer: true,
      unregisteredException: "none",
      categoryConditionsVerified: false,
    },
  };
  const item = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row]).auditTrail[0]!;
  assert.equal(item.status, "incomplete");
  assert.equal(item.approvedImpact, null);
  assert.ok(item.missingRequirements.some((requirement) => requirement.includes("المستند")));
  assert.ok(item.missingRequirements.some((requirement) => requirement.includes("المختص")));
});

test("zakat audit trail reports liability impact after article 25 allocation", () => {
  const rows: ZakatWorkpaperRow[] = [
    {
      id: "audit-liability-allocation",
      rule: "liability",
      amount: "220,000.00",
      accountId: DEFAULT_ACCOUNTS[8]!.id,
      evidence: "عقد التمويل وكشف رصيد آخر المدة",
      reviewed: true,
      liabilityAddition: { ...acceptedLiabilityDetails(), closingBalance: "220,000.00" },
    },
    {
      id: "audit-deduction-allocation",
      rule: "fixedAsset",
      amount: "100,000.00",
      accountId: DEFAULT_ACCOUNTS[3]!.id,
      evidence: "سجل الأصول",
      reviewed: true,
      fixedAssetDeduction: {
        netBookValue: "100,000.00",
        category: "netFixedAssets",
        listedInStatements: true,
        heldForUse: true,
        registeredToTaxpayer: true,
        unregisteredException: "none",
        categoryConditionsVerified: false,
      },
    },
  ];
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, rows);
  const liability = result.auditTrail[0]!;
  assert.equal(liability.proposedImpact, 220_000);
  assert.equal(
    liability.recognizedImpactBeforeLimits,
    result.liabilityAllocation.allowedLiabilityAddition,
  );
  assert.ok(liability.recognizedImpactBeforeLimits < liability.proposedImpact);
  assert.equal(result.auditSummary.liabilityAllocationApplied, true);
});

function acceptedFinanceActivity() {
  return {
    ...DEFAULT_FINANCE_ACTIVITY,
    sources: {
      ...DEFAULT_FINANCE_ACTIVITY.sources,
      longTermFinancing: "600.00",
    },
    nonZakatAssets: {
      ...DEFAULT_FINANCE_ACTIVITY.nonZakatAssets,
      fixedAndIntangibleAssets: "200.00",
    },
    auditedNetValuesConfirmed: true,
    sourceEligibilityReviewed: true,
    assetEligibilityReviewed: true,
    evidence: "قوائم مالية مدققة وجدولا مصادر الأموال والأصول",
  };
}

test("finance activity applies article 67 formula and article 71 net-profit limits", () => {
  const result = financeActivityAssessment(acceptedFinanceActivity(), {
    totalAssets: 1_000,
    equity: 400,
    netProfitBeforeZakat: 50,
    grossProfit: 100,
  });
  assert.equal(result.accepted, true);
  assert.equal(result.sourcesOfFunds, 1_000);
  assert.equal(result.zakatAssets, 800);
  assert.equal(result.zakatAssetRatio, 0.8);
  assert.equal(result.rawBase, 800);
  assert.equal(result.limitBasis, "netProfit");
  assert.equal(result.minimumBase, 200);
  assert.equal(result.maximumBase, 400);
  assert.equal(result.maximumApplied, true);
  assert.equal(result.finalBase, 400);
});

test("finance activity applies article 71 gross-profit limits when net profit is absent", () => {
  const result = financeActivityAssessment(acceptedFinanceActivity(), {
    totalAssets: 1_000,
    equity: 400,
    netProfitBeforeZakat: 0,
    grossProfit: 200,
  });
  assert.equal(result.limitBasis, "grossProfit");
  assert.equal(result.minimumBase, 80);
  assert.equal(result.maximumBase, 160);
  assert.equal(result.finalBase, 160);
});

test("finance activity uses article 67 result without limits under article 72", () => {
  const result = financeActivityAssessment(acceptedFinanceActivity(), {
    totalAssets: 1_000,
    equity: 400,
    netProfitBeforeZakat: 0,
    grossProfit: 0,
  });
  assert.equal(result.limitBasis, "none");
  assert.equal(result.minimumBase, null);
  assert.equal(result.maximumBase, null);
  assert.equal(result.finalBase, 800);
});

test("finance workpaper uses its statutory path and ignores general adjustment rows", () => {
  const profile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    activity: "finance",
    financeActivity: {
      ...acceptedFinanceActivity(),
      sources: {
        ...DEFAULT_FINANCE_ACTIVITY.sources,
        longTermFinancing: "220,000.00",
      },
      nonZakatAssets: {
        ...DEFAULT_FINANCE_ACTIVITY.nonZakatAssets,
        fixedAndIntangibleAssets: "370,000.00",
      },
    },
  };
  const row: ZakatWorkpaperRow = {
    id: "ignored-general-adjustment",
    rule: "fixedAsset",
    amount: "100,000.00",
    accountId: DEFAULT_ACCOUNTS[3]!.id,
    evidence: "سجل الأصول",
    reviewed: true,
  };
  const result = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [row], profile, APPROVED_ZAKAT);
  assert.equal(result.calculationMode, "finance");
  assert.equal(result.financeActivity.rawBase, 346_692.49);
  assert.equal(result.financeActivity.finalBase, 192_000);
  assert.equal(result.baseLimits.preliminaryBase, 192_000);
  assert.equal(result.auditTrail.length, 0);
  assert.ok(result.warnings.some((warning) => warning.includes("لا تدخل في معادلة أنشطة التمويل")));
  assert.ok((result.zakatDue ?? 0) > 0);
});

test("incomplete finance review blocks the statutory zakat result", () => {
  const result = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    { ...DEFAULT_ZAKAT_PROFILE, activity: "finance" },
    APPROVED_ZAKAT,
  );
  assert.equal(result.financeActivity.accepted, false);
  assert.equal(result.zakatDue, null);
  assert.ok(result.issues.some((issue) => issue.includes("مسار أنشطة التمويل غير مكتمل")));
});

test("schema 30 preserves finance reviews and schema 16 gains safe finance defaults", () => {
  const profile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    activity: "finance",
    financeActivity: acceptedFinanceActivity(),
  };
  const snapshot = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], profile);
  const restored = parseProjectSnapshot(JSON.stringify(snapshot));
  assert.equal(restored.schemaVersion, 30);
  assert.deepEqual(restored.zakatProfile.financeActivity, profile.financeActivity);

  const old = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  old["schemaVersion"] = 16;
  const oldProfile = { ...(old["zakatProfile"] as ZakatProfile) } as Record<string, unknown>;
  delete oldProfile["financeActivity"];
  old["zakatProfile"] = oldProfile;
  assert.deepEqual(
    parseProjectSnapshot(JSON.stringify(old)).zakatProfile.financeActivity,
    DEFAULT_FINANCE_ACTIVITY,
  );
});

function acceptedEstimatedActivity() {
  return {
    ...DEFAULT_ESTIMATED_ACTIVITY,
    sourceDataReviewed: true,
    capitalVerified: true,
    authorityAdjustmentsReviewed: true,
    evidence: "إقرارات القيمة المضافة والتصرفات العقارية والسجل التجاري",
  };
}

test("estimated taxpayer uses VAT and RETT sales in the article 89 formula", () => {
  const result = estimatedActivityAssessment({
    ...acceptedEstimatedActivity(),
    vatTaxableSales: "800,000.00",
    vatZeroRatedSales: "100,000.00",
    vatExemptSales: "50,000.00",
    rettEconomicSales: "50,000.00",
    registeredCapital: "200,000.00",
  });
  assert.equal(result.accepted, true);
  assert.equal(result.salesBasis, "vatAndRett");
  assert.equal(result.selectedSales, 1_000_000);
  assert.equal(result.capitalComponent, 125_000);
  assert.equal(result.profitComponent, 150_000);
  assert.equal(result.formulaBase, 275_000);
  assert.equal(result.capitalFloorApplied, false);
  assert.equal(result.finalBase, 275_000);
});

test("estimated taxpayer selects the highest article 89 benchmark without VAT sales", () => {
  const result = estimatedActivityAssessment({
    ...acceptedEstimatedActivity(),
    averageEmployees: "10.5",
    imports: "100,000.00",
    vatPurchases: "200,000.00",
    pointOfSaleSales: "250,000.00",
    privateContractSales: "50,000.00",
    authorityAssessedSales: "280,000.00",
  });
  assert.equal(result.hasVatSales, false);
  assert.equal(result.employeeBenchmark, 63_000);
  assert.equal(result.importBenchmark, 115_000);
  assert.equal(result.purchaseBenchmark, 230_000);
  assert.equal(result.directSales, 300_000);
  assert.equal(result.salesBasis, "directSales");
  assert.equal(result.selectedSales, 300_000);
  assert.equal(result.formulaBase, 82_500);
});

test("estimated taxpayer base cannot fall below registered capital", () => {
  const result = estimatedActivityAssessment({
    ...acceptedEstimatedActivity(),
    vatTaxableSales: "100,000.00",
    registeredCapital: "200,000.00",
  });
  assert.equal(result.formulaBase, 27_500);
  assert.equal(result.capitalFloorApplied, true);
  assert.equal(result.finalBase, 200_000);
});

test("estimated workpaper applies fixed 2.5 percent, SAR 500 minimum, and voluntary increase", () => {
  const baseProfile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    method: "estimated",
    estimatedActivity: {
      ...acceptedEstimatedActivity(),
      vatTaxableSales: "10,000.00",
    },
  };
  const minimum = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    baseProfile,
    APPROVED_ZAKAT,
  );
  assert.equal(minimum.calculationMode, "estimated");
  assert.equal(minimum.rate, 0.025);
  assert.equal(minimum.estimatedActivity.finalBase, 2_750);
  assert.equal(minimum.zakatDue, 500);

  const voluntary = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...baseProfile,
      estimatedActivity: { ...baseProfile.estimatedActivity, voluntaryZakat: "700.00" },
    },
    APPROVED_ZAKAT,
  );
  assert.equal(voluntary.zakatDue, 700);
});

test("estimated first and final short periods are not subject under article 85", () => {
  const company = {
    ...DEFAULT_COMPANY,
    fiscalYear: "2026",
    periodStart: "2026-01-01",
    periodEnd: "2026-03-31",
  };
  const profile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    method: "estimated",
    periodKind: "first",
    estimatedActivity: {
      ...acceptedEstimatedActivity(),
      vatTaxableSales: "100,000.00",
    },
  };
  const result = zakatWorkpaper(company, DEFAULT_ACCOUNTS, [], profile, APPROVED_ZAKAT);
  assert.equal(result.scope.firstShortEstimatedPeriodNotSubject, true);
  assert.equal(result.scope.supported, false);
  assert.equal(result.rate, 0);
  assert.equal(result.zakatDue, null);
});

test("incomplete estimated review blocks the statutory zakat result", () => {
  const result = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    { ...DEFAULT_ZAKAT_PROFILE, method: "estimated" },
    APPROVED_ZAKAT,
  );
  assert.equal(result.estimatedActivity.accepted, false);
  assert.equal(result.zakatDue, null);
  assert.ok(result.issues.some((issue) => issue.includes("مسار المكلف التقديري غير مكتمل")));
});

test("schema 30 preserves estimated reviews and schema 17 gains safe defaults", () => {
  const profile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    method: "estimated",
    estimatedActivity: {
      ...acceptedEstimatedActivity(),
      vatTaxableSales: "450,000.00",
      registeredCapital: "100,000.00",
    },
  };
  const snapshot = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], profile);
  const restored = parseProjectSnapshot(JSON.stringify(snapshot));
  assert.equal(restored.schemaVersion, 30);
  assert.deepEqual(restored.zakatProfile.estimatedActivity, profile.estimatedActivity);

  const old = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  old["schemaVersion"] = 17;
  const oldProfile = { ...(old["zakatProfile"] as ZakatProfile) } as Record<string, unknown>;
  delete oldProfile["estimatedActivity"];
  old["zakatProfile"] = oldProfile;
  assert.deepEqual(
    parseProjectSnapshot(JSON.stringify(old)).zakatProfile.estimatedActivity,
    DEFAULT_ESTIMATED_ACTIVITY,
  );
});

function acceptedConsolidatedFiling() {
  return {
    ...DEFAULT_CONSOLIDATED_FILING,
    structure: "holding" as const,
    members: [
      {
        id: "parent",
        name: "الشركة القابضة",
        registrationNumber: "1010000001",
        jurisdiction: "saudi" as const,
        role: "parent" as const,
        directOwnershipPercent: "0.0000",
        indirectGroupOwnershipPercent: "0.0000",
        financeActivity: false,
        informationReturnConfirmed: false,
      },
      {
        id: "subsidiary",
        name: "الشركة التابعة",
        registrationNumber: "1010000002",
        jurisdiction: "saudi" as const,
        role: "subsidiary" as const,
        directOwnershipPercent: "100.0000",
        indirectGroupOwnershipPercent: "0.0000",
        financeActivity: false,
        informationReturnConfirmed: true,
      },
    ],
    eliminations: [],
    consolidatedStatementsConfirmed: true,
    periodsAligned: true,
    intercompanyBalancesEliminated: true,
    relatedPartyPricingReviewed: true,
    financeTreatmentReviewed: true,
    noWithdrawalWithoutApprovalConfirmed: true,
    evidence: "هيكل ملكية وقوائم مالية موحدة معتمدة",
  };
}

test("article 16 accepts a holding group with fully owned direct or indirect subsidiaries", () => {
  const direct = consolidatedFilingAssessment(acceptedConsolidatedFiling());
  assert.equal(direct.accepted, true);
  assert.equal(direct.memberCount, 2);

  const details = acceptedConsolidatedFiling();
  details.members[1] = {
    ...details.members[1]!,
    directOwnershipPercent: "60.0000",
    indirectGroupOwnershipPercent: "40.0000",
    jurisdiction: "foreign",
  };
  const indirect = consolidatedFilingAssessment(details);
  assert.equal(indirect.accepted, true);
  assert.equal(indirect.foreignMemberCount, 1);
});

test("article 16 rejects a subsidiary that is not fully owned", () => {
  const details = acceptedConsolidatedFiling();
  details.members[1] = {
    ...details.members[1]!,
    directOwnershipPercent: "99.0000",
  };
  const result = consolidatedFilingAssessment(details);
  assert.equal(result.accepted, false);
  assert.ok(result.failedConditions.some((condition) => condition.includes("100%")));
});

test("same-partner consolidated filing requires explicit full common ownership", () => {
  const details = acceptedConsolidatedFiling();
  details.structure = "samePartners";
  details.members = details.members.map((member) => ({
    ...member,
    role: "peer" as const,
    informationReturnConfirmed: true,
  }));
  assert.equal(consolidatedFilingAssessment(details).accepted, false);
  details.samePartnersOwnershipConfirmed = true;
  assert.equal(consolidatedFilingAssessment(details).accepted, true);
  details.members[0] = {
    ...details.members[0]!,
    role: "parent",
    informationReturnConfirmed: false,
  };
  assert.equal(consolidatedFilingAssessment(details).accepted, false);
});

test("consolidated elimination register validates counterparties and audit evidence", () => {
  const details = acceptedConsolidatedFiling();
  details.eliminations = [
    {
      id: "elim-1",
      category: "receivablePayable",
      debitMemberId: "parent",
      creditMemberId: "subsidiary",
      amount: "50,000.00",
      evidence: "مطابقة أرصدة موقعة من الشركتين",
      reviewed: true,
    },
  ];
  const accepted = consolidatedFilingAssessment(details);
  assert.equal(accepted.accepted, true);
  assert.equal(accepted.eliminationTotals.receivablePayable, 50_000);
  assert.equal(accepted.totalEliminations, 50_000);

  details.eliminations[0] = {
    ...details.eliminations[0]!,
    creditMemberId: "parent",
    evidence: "",
    reviewed: false,
  };
  const blocked = consolidatedFilingAssessment(details);
  assert.equal(blocked.accepted, false);
  assert.ok(blocked.failedConditions.some((condition) => condition.includes("شركتين مختلفتين")));
});

test("consolidated filing uses the already-eliminated trial balance without a second adjustment", () => {
  const standalone = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    DEFAULT_ZAKAT_PROFILE,
    APPROVED_ZAKAT,
  );
  const consolidated = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...DEFAULT_ZAKAT_PROFILE,
      filing: "consolidated",
      consolidatedFiling: {
        ...acceptedConsolidatedFiling(),
        eliminations: [
          {
            id: "elim-audit-only",
            category: "investmentEquity",
            debitMemberId: "parent",
            creditMemberId: "subsidiary",
            amount: "300,000.00",
            evidence: "قيد توحيد مثبت مسبقاً في الميزان",
            reviewed: true,
          },
        ],
      },
    },
    APPROVED_ZAKAT,
  );
  assert.equal(consolidated.scope.supported, true);
  assert.equal(consolidated.consolidatedFiling.totalEliminations, 300_000);
  assert.equal(consolidated.baseLimits.preliminaryBase, standalone.baseLimits.preliminaryBase);
  assert.equal(consolidated.zakatDue, standalone.zakatDue);
});

test("finance subsidiary under a non-finance parent cannot use the finance path when consolidated", () => {
  const details = acceptedConsolidatedFiling();
  details.members[1] = { ...details.members[1]!, financeActivity: true };
  const result = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...DEFAULT_ZAKAT_PROFILE,
      filing: "consolidated",
      activity: "finance",
      consolidatedFiling: details,
    },
    APPROVED_ZAKAT,
  );
  assert.equal(result.zakatDue, null);
  assert.ok(result.issues.some((issue) => issue.includes("16/6")));
});

test("schema 30 preserves consolidated filing and schema 18 gains safe defaults", () => {
  const profile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    filing: "consolidated",
    consolidatedFiling: acceptedConsolidatedFiling(),
  };
  const snapshot = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], profile);
  const restored = parseProjectSnapshot(JSON.stringify(snapshot));
  assert.equal(restored.schemaVersion, 30);
  assert.deepEqual(restored.zakatProfile.consolidatedFiling, profile.consolidatedFiling);

  const old = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  old["schemaVersion"] = 18;
  const oldProfile = { ...(old["zakatProfile"] as ZakatProfile) } as Record<string, unknown>;
  delete oldProfile["consolidatedFiling"];
  old["zakatProfile"] = oldProfile;
  assert.deepEqual(
    parseProjectSnapshot(JSON.stringify(old)).zakatProfile.consolidatedFiling,
    DEFAULT_CONSOLIDATED_FILING,
  );
});

function acceptedMerger(transactionType: "newEntity" | "acquisition" = "newEntity") {
  return {
    ...DEFAULT_MERGER_DETAILS,
    transactionType,
    effectiveDate: "2025-01-01",
    legalReference: "قرار الاندماج 14/2025 وشهادة النفاذ",
    parties: [
      {
        id: "merger-a",
        name: transactionType === "acquisition" ? "الشركة المستحوذة" : "الشركة السابقة الأولى",
        registrationNumber: "1010101010",
        role: transactionType === "acquisition" ? ("acquirer" as const) : ("predecessor" as const),
        lastFiledReturnDate: transactionType === "acquisition" ? "2024-12-31" : "",
      },
      {
        id: "merger-b",
        name: "الشركة المندمجة",
        registrationNumber: "2020202020",
        role: "predecessor" as const,
        lastFiledReturnDate: "",
      },
    ],
    newEntityDocumentsVerified: transactionType === "newEntity",
    fiscalYearVerified: transactionType === "newEntity",
    lastReturnVerified: transactionType === "acquisition",
    balancesTransferredAndReconciled: true,
    ownershipAtYearEndReviewed: true,
  };
}

test("new-entity merger short period is charged as a full year under article 14", () => {
  const company = {
    ...DEFAULT_COMPANY,
    periodStart: "2025-01-01",
    periodEnd: "2025-04-10",
  };
  const result = zakatWorkpaper(
    company,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...DEFAULT_ZAKAT_PROFILE,
      periodKind: "merger",
      yearBasis: "hijri",
      mergerDetails: acceptedMerger(),
    },
    APPROVED_ZAKAT,
  );
  assert.equal(result.days, 100);
  assert.equal(result.merger.statutoryYears, 1);
  assert.equal(result.rate, 0.025);
  assert.equal(result.zakatDue, 10_200);
  assert.equal(result.readiness.ready, true);
});

test("new-entity merger long Gregorian period is charged as two full years", () => {
  const company = {
    ...DEFAULT_COMPANY,
    fiscalYear: "2026",
    periodEnd: "2026-06-30",
  };
  const result = zakatWorkpaper(
    company,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...DEFAULT_ZAKAT_PROFILE,
      periodKind: "merger",
      mergerDetails: acceptedMerger(),
    },
    APPROVED_ZAKAT,
  );
  assert.equal(result.merger.statutoryYears, 2);
  assert.ok(Math.abs(result.rate - (0.025 / 354) * 365 * 2) < 1e-12);
  assert.equal(result.zakatDue, 21_033.9);
});

test("a complete Gregorian leap year is not misclassified as a two-year merger period", () => {
  const company = {
    ...DEFAULT_COMPANY,
    fiscalYear: "2024",
    periodStart: "2024-01-01",
    periodEnd: "2024-12-31",
  };
  const details = { ...acceptedMerger(), effectiveDate: "2024-01-01" };
  const result = zakatWorkpaper(
    company,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...DEFAULT_ZAKAT_PROFILE,
      periodKind: "merger",
      mergerDetails: details,
    },
    APPROVED_ZAKAT,
  );
  assert.equal(result.days, 366);
  assert.equal(result.merger.standardYearDays, 366);
  assert.equal(result.merger.statutoryYears, 1);
});

test("acquisition merger follows the acquirer's period and requires its last return", () => {
  const profile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    periodKind: "merger",
    mergerDetails: acceptedMerger("acquisition"),
  };
  const valid = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], profile, APPROVED_ZAKAT);
  assert.equal(valid.merger.accepted, true);
  assert.ok(Math.abs(valid.rate - (0.025 / 354) * 365) < 1e-12);

  const invalid = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...profile,
      mergerDetails: {
        ...profile.mergerDetails,
        lastReturnVerified: false,
        parties: profile.mergerDetails.parties.map((party) => ({
          ...party,
          lastFiledReturnDate: "",
        })),
      },
    },
    APPROVED_ZAKAT,
  );
  assert.equal(invalid.zakatDue, null);
  assert.ok(invalid.issues.some((issue) => issue.includes("آخر إقرار")));
});

test("schema 30 preserves merger treatment and schema 19 gains safe defaults", () => {
  const profile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    periodKind: "merger",
    mergerDetails: acceptedMerger(),
  };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], profile)),
  );
  assert.equal(restored.schemaVersion, 30);
  assert.deepEqual(restored.zakatProfile.mergerDetails, profile.mergerDetails);

  const old = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  old["schemaVersion"] = 19;
  const oldProfile = { ...(old["zakatProfile"] as ZakatProfile) } as Record<string, unknown>;
  delete oldProfile["mergerDetails"];
  old["zakatProfile"] = oldProfile;
  assert.deepEqual(
    parseProjectSnapshot(JSON.stringify(old)).zakatProfile.mergerDetails,
    DEFAULT_MERGER_DETAILS,
  );
});

function acceptedFilingCompliance() {
  return {
    ...DEFAULT_FILING_COMPLIANCE,
    plannedSubmissionDate: "2026-04-30",
    attachmentReference: "حزمة الإقرار ZK-2025-001",
    authorizedSubmitterName: "المدير المالي — مفوض بالتقديم",
    portalReturnReconciled: true,
    supportingDocumentsComplete: true,
    arabicDocumentsConfirmed: true,
    authorizedCapacityConfirmed: true,
    paymentReady: true,
    recordsRetentionConfirmed: true,
    accuracyRepresentationConfirmed: true,
  };
}

test("pre-filing gate reconciles calculation, documents, authority and the 120-day deadline", () => {
  const result = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    { ...DEFAULT_ZAKAT_PROFILE, filingCompliance: acceptedFilingCompliance() },
    APPROVED_ZAKAT,
  );
  assert.equal(result.filingCompliance.initialDeadline, "2026-04-30");
  assert.equal(result.filingCompliance.readyToFile, true);
  assert.equal(result.filingCompliance.failedCount, 0);
  assert.equal(result.filingCompliance.passedCount, result.filingCompliance.checks.length);
});

test("pre-filing gate rejects a late planned filing and an invalid authority extension", () => {
  const late = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...DEFAULT_ZAKAT_PROFILE,
      filingCompliance: {
        ...acceptedFilingCompliance(),
        plannedSubmissionDate: "2026-05-01",
      },
    },
    APPROVED_ZAKAT,
  );
  assert.equal(late.filingCompliance.readyToFile, false);
  assert.equal(
    late.filingCompliance.checks.find((check) => check.key === "deadline")?.passed,
    false,
  );

  const invalidExtension = zakatWorkpaper(
    DEFAULT_COMPANY,
    DEFAULT_ACCOUNTS,
    [],
    {
      ...DEFAULT_ZAKAT_PROFILE,
      filingCompliance: {
        ...acceptedFilingCompliance(),
        authorityDeadline: "2026-04-29",
      },
    },
    APPROVED_ZAKAT,
  );
  assert.equal(invalidExtension.filingCompliance.authorityDeadlineApplied, false);
  assert.equal(invalidExtension.filingCompliance.readyToFile, false);
});

test("pre-filing gate blocks a material account without a zakat classification", () => {
  const accounts = DEFAULT_ACCOUNTS.map((account, index) =>
    index === 0 ? { ...account, zakatClass: "unclassified" as const } : account,
  );
  const result = zakatWorkpaper(
    DEFAULT_COMPANY,
    accounts,
    [],
    { ...DEFAULT_ZAKAT_PROFILE, filingCompliance: acceptedFilingCompliance() },
    APPROVED_ZAKAT,
  );
  assert.equal(result.readiness.ready, true);
  assert.equal(result.filingCompliance.readyToFile, false);
  assert.equal(
    result.filingCompliance.checks.find((check) => check.key === "classification")?.passed,
    false,
  );
});

test("schema 30 preserves pre-filing evidence and schema 20 gains safe defaults", () => {
  const profile: ZakatProfile = {
    ...DEFAULT_ZAKAT_PROFILE,
    filingCompliance: acceptedFilingCompliance(),
  };
  const restored = parseProjectSnapshot(
    JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, [], profile)),
  );
  assert.equal(restored.schemaVersion, 30);
  assert.deepEqual(restored.zakatProfile.filingCompliance, profile.filingCompliance);

  const old = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS) as unknown as Record<
    string,
    unknown
  >;
  old["schemaVersion"] = 20;
  const oldProfile = { ...(old["zakatProfile"] as ZakatProfile) } as Record<string, unknown>;
  delete oldProfile["filingCompliance"];
  old["zakatProfile"] = oldProfile;
  assert.deepEqual(
    parseProjectSnapshot(JSON.stringify(old)).zakatProfile.filingCompliance,
    DEFAULT_FILING_COMPLIANCE,
  );
});

test("accrued revenue is a current asset under receivables and an operating cash-flow item", async () => {
  const { STATEMENT_CLASSIFICATIONS, inferStatementClassification } = await import(
    "../src/lib/account-taxonomy.ts"
  );
  assert.equal(inferStatementClassification("إيرادات مستحقة", "currentAsset"), "accruedRevenue");
  const def = STATEMENT_CLASSIFICATIONS.accruedRevenue;
  assert.equal(def.accountType, "currentAsset");
  assert.equal(def.noteClass, "receivables");
  assert.equal(def.cashFlowClass, "operating");
});

test("income statement separates net income before and after zakat", () => {
  const is = incomeStatement(DEFAULT_ACCOUNTS);
  assert.equal(is.netIncomeBeforeZakat, is.operatingProfit - is.totalOther);
  assert.equal(is.netIncome, is.netIncomeBeforeZakat - is.totalZakat);
  assert.ok(is.totalZakat > 0, "default accounts include a zakat expense");
});

test("balance sheet groups current and non-current subtotals that sum to the totals", () => {
  const bs = balanceSheet(DEFAULT_ACCOUNTS);
  assert.equal(bs.totalCurrentAssets + bs.totalNonCurrentAssets, bs.totalAssets);
  assert.equal(bs.totalCurrentLiabilities + bs.totalNonCurrentLiabilities, bs.totalLiabilities);
  assert.deepEqual([...bs.currentAssets, ...bs.nonCurrentAssets].map((l) => l.id), bs.assets.map((l) => l.id));
  assert.deepEqual([...bs.currentLiabilities, ...bs.nonCurrentLiabilities].map((l) => l.id), bs.liabilities.map((l) => l.id));
  assert.equal(
    bs.priorTotalCurrentAssets + bs.priorTotalNonCurrentAssets,
    bs.priorTotalAssets,
  );
});


test("print document escapes a literal company title and references bundled fonts", () => {
  const html = buildExportHtml("<section>sample</section>", { ...DEFAULT_COMPANY, name: "شركة <اختبار> & شركاؤها" }, "/assets/fonts.css");
  assert.match(html, /<title>شركة &lt;اختبار&gt; &amp; شركاؤها<\/title>/);
  assert.match(html, /<link rel="stylesheet" href="\/assets\/fonts\.css">/);
});
