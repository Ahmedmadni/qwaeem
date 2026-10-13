import * as XLSX from "xlsx";
import {
  CASH_FLOW_CLASSIFICATIONS,
  COUNTERPARTY_CLASSIFICATIONS,
  HOLDING_PURPOSES,
  MAPPING_CONFIDENCE_LEVELS,
  MAPPING_SOURCE_LABELS,
  NOTE_CLASSIFICATIONS,
  STATEMENT_CLASSIFICATIONS,
  TAX_CLASSIFICATIONS,
  TYPE_LABEL,
  ZAKAT_ACCOUNT_CLASSIFICATIONS,
  normalizeAccountClassification,
  parseAmount,
  type Account,
  type AccountAllocation,
} from "./accounting.ts";
import { canonicalStringify } from "./audit-fingerprint.ts";
import { ZAKAT_RULES, type ZakatWorkpaperRow } from "./zakat-workpaper.ts";
import {
  compareProjectSnapshots,
  type ProjectAuditMetrics,
  type ProjectSnapshot,
  type ProjectVersionComparison,
} from "./project.ts";

export type ProjectDifferenceStatus = "added" | "removed" | "changed";
export type AccountMatchBasis = "code" | "id" | "nameType";

export interface AccountDifference {
  key: string;
  status: ProjectDifferenceStatus;
  matchBasis: AccountMatchBasis | null;
  referenceAccountId: string | null;
  currentAccountId: string | null;
  referenceCode: string;
  currentCode: string;
  referenceName: string;
  currentName: string;
  referenceType: string;
  currentType: string;
  referenceDebit: number;
  currentDebit: number;
  debitDelta: number;
  referenceCredit: number;
  currentCredit: number;
  creditDelta: number;
  referencePriorDebit: number;
  currentPriorDebit: number;
  priorDebitDelta: number;
  referencePriorCredit: number;
  currentPriorCredit: number;
  priorCreditDelta: number;
  referenceOpeningBalance: number;
  currentOpeningBalance: number;
  openingBalanceDelta: number;
  changedFields: string[];
}

export interface ClassificationDifference {
  key: string;
  status: ProjectDifferenceStatus;
  accountCode: string;
  accountName: string;
  allocationLabel: string;
  field: string;
  referenceValue: string;
  currentValue: string;
}

export interface ZakatDifference {
  key: string;
  status: ProjectDifferenceStatus;
  rule: string;
  account: string;
  referenceAmount: number;
  currentAmount: number;
  amountDelta: number;
  changedFields: string[];
  referenceEvidence: string;
  currentEvidence: string;
}

export type ContextDifferenceSection =
  | "company"
  | "cashFlow"
  | "disclosures"
  | "approval"
  | "finalReview"
  | "zakatProfile"
  | "zakatCertification";

export interface ContextDifference {
  key: string;
  section: ContextDifferenceSection;
  sectionLabel: string;
  item: string;
  field: string;
  referenceValue: string;
  currentValue: string;
}

export interface DetailedProjectVersionComparison extends ProjectVersionComparison {
  referenceCompany: string;
  currentCompany: string;
  referencePeriod: string;
  currentPeriod: string;
  accountDifferences: AccountDifference[];
  classificationDifferences: ClassificationDifference[];
  zakatDifferences: ZakatDifference[];
  contextDifferences: ContextDifference[];
  warnings: string[];
  detailCount: number;
  counts: {
    accounts: { added: number; removed: number; changed: number };
    classifications: number;
    zakat: { added: number; removed: number; changed: number };
    context: number;
  };
}

interface AccountMatch {
  reference: Account | null;
  current: Account | null;
  basis: AccountMatchBasis | null;
}

const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
const easternDigits = "۰۱۲۳۴۵۶۷۸۹";

function normalizeDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String(arabicDigits.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(easternDigits.indexOf(digit)));
}

function normalizeCode(value?: string) {
  return normalizeDigits(value ?? "")
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("ar")
    .replace(/[\s\-_/\\.]+/g, "");
}

function normalizeName(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("ar");
}

function uniqueIndex<T>(items: T[], keyOf: (item: T) => string) {
  const buckets = new Map<string, T[]>();
  items.forEach((item) => {
    const key = keyOf(item);
    if (!key) return;
    buckets.set(key, [...(buckets.get(key) ?? []), item]);
  });
  const unique = new Map<string, T>();
  const duplicateKeys: string[] = [];
  buckets.forEach((values, key) => {
    if (values.length === 1) unique.set(key, values[0]!);
    else duplicateKeys.push(key);
  });
  return { unique, duplicateKeys };
}

function matchAccounts(reference: Account[], current: Account[]) {
  const matches: AccountMatch[] = [];
  const warnings: string[] = [];
  const referenceRemaining = new Map(reference.map((account) => [account.id, account]));
  const currentRemaining = new Map(current.map((account) => [account.id, account]));

  const useMatch = (
    referenceAccount: Account,
    currentAccount: Account,
    basis: AccountMatchBasis,
  ) => {
    if (!referenceRemaining.has(referenceAccount.id) || !currentRemaining.has(currentAccount.id))
      return;
    matches.push({ reference: referenceAccount, current: currentAccount, basis });
    referenceRemaining.delete(referenceAccount.id);
    currentRemaining.delete(currentAccount.id);
  };

  const referenceCodes = uniqueIndex(reference, (account) => normalizeCode(account.code));
  const currentCodes = uniqueIndex(current, (account) => normalizeCode(account.code));
  if (referenceCodes.duplicateKeys.length)
    warnings.push(
      `توجد أرقام حسابات مكررة في النسخة المرجعية (${referenceCodes.duplicateKeys.length})؛ لم تستخدم للمطابقة الآلية.`,
    );
  if (currentCodes.duplicateKeys.length)
    warnings.push(
      `توجد أرقام حسابات مكررة في النسخة الحالية (${currentCodes.duplicateKeys.length})؛ لم تستخدم للمطابقة الآلية.`,
    );
  referenceCodes.unique.forEach((referenceAccount, code) => {
    const currentAccount = currentCodes.unique.get(code);
    if (currentAccount) useMatch(referenceAccount, currentAccount, "code");
  });

  [...referenceRemaining.values()].forEach((referenceAccount) => {
    const currentAccount = currentRemaining.get(referenceAccount.id);
    if (currentAccount) useMatch(referenceAccount, currentAccount, "id");
  });

  const referenceNames = uniqueIndex(
    [...referenceRemaining.values()],
    (account) => `${normalizeName(account.name)}|${account.type}`,
  );
  const currentNames = uniqueIndex(
    [...currentRemaining.values()],
    (account) => `${normalizeName(account.name)}|${account.type}`,
  );
  if (referenceNames.duplicateKeys.length || currentNames.duplicateKeys.length)
    warnings.push("تعذر استخدام بعض الأسماء المتكررة للمطابقة؛ راجع الحسابات المضافة والمحذوفة.");
  referenceNames.unique.forEach((referenceAccount, nameType) => {
    const currentAccount = currentNames.unique.get(nameType);
    if (currentAccount) useMatch(referenceAccount, currentAccount, "nameType");
  });

  [...referenceRemaining.values()].forEach((account) =>
    matches.push({ reference: account, current: null, basis: null }),
  );
  [...currentRemaining.values()].forEach((account) =>
    matches.push({ reference: null, current: account, basis: null }),
  );
  return { matches, warnings };
}

const amount = (value?: string) => parseAmount(value ?? "0.00");
const differentAmount = (reference?: string, current?: string) =>
  Math.abs(amount(reference) - amount(current)) >= 0.005;
const sameValue = (reference: unknown, current: unknown) => {
  if (reference === current) return true;
  if (reference === undefined || current === undefined) return false;
  return canonicalStringify(reference) === canonicalStringify(current);
};

function accountDifference(match: AccountMatch, index: number): AccountDifference | null {
  const reference = match.reference;
  const current = match.current;
  const changedFields: string[] = [];
  if (reference && current) {
    if ((reference.code ?? "") !== (current.code ?? "")) changedFields.push("رقم الحساب");
    if (reference.name !== current.name) changedFields.push("اسم الحساب");
    if (reference.type !== current.type) changedFields.push("نوع الحساب");
    if (differentAmount(reference.debit, current.debit)) changedFields.push("مدين حالي");
    if (differentAmount(reference.credit, current.credit)) changedFields.push("دائن حالي");
    if (differentAmount(reference.priorDebit, current.priorDebit)) changedFields.push("مدين مقارن");
    if (differentAmount(reference.priorCredit, current.priorCredit))
      changedFields.push("دائن مقارن");
    if (differentAmount(reference.openingBalance, current.openingBalance))
      changedFields.push("رصيد أول المدة");
    if (!changedFields.length) return null;
  } else changedFields.push(reference ? "حذف الحساب" : "إضافة الحساب");

  const status: ProjectDifferenceStatus = !reference ? "added" : !current ? "removed" : "changed";
  const referenceDebit = amount(reference?.debit);
  const currentDebit = amount(current?.debit);
  const referenceCredit = amount(reference?.credit);
  const currentCredit = amount(current?.credit);
  const referencePriorDebit = amount(reference?.priorDebit);
  const currentPriorDebit = amount(current?.priorDebit);
  const referencePriorCredit = amount(reference?.priorCredit);
  const currentPriorCredit = amount(current?.priorCredit);
  const referenceOpeningBalance = amount(reference?.openingBalance);
  const currentOpeningBalance = amount(current?.openingBalance);
  return {
    key: `account-${reference?.id ?? "none"}-${current?.id ?? "none"}-${index}`,
    status,
    matchBasis: match.basis,
    referenceAccountId: reference?.id ?? null,
    currentAccountId: current?.id ?? null,
    referenceCode: reference?.code ?? "",
    currentCode: current?.code ?? "",
    referenceName: reference?.name ?? "",
    currentName: current?.name ?? "",
    referenceType: reference ? TYPE_LABEL[reference.type] : "",
    currentType: current ? TYPE_LABEL[current.type] : "",
    referenceDebit,
    currentDebit,
    debitDelta: currentDebit - referenceDebit,
    referenceCredit,
    currentCredit,
    creditDelta: currentCredit - referenceCredit,
    referencePriorDebit,
    currentPriorDebit,
    priorDebitDelta: currentPriorDebit - referencePriorDebit,
    referencePriorCredit,
    currentPriorCredit,
    priorCreditDelta: currentPriorCredit - referencePriorCredit,
    referenceOpeningBalance,
    currentOpeningBalance,
    openingBalanceDelta: currentOpeningBalance - referenceOpeningBalance,
    changedFields,
  };
}

const classificationFields = [
  ["type", "نوع الحساب"],
  ["statementClass", "التصنيف المالي الهرمي"],
  ["noteClass", "إيضاح القوائم"],
  ["cashFlowClass", "التدفق النقدي"],
  ["taxClass", "التصنيف الضريبي"],
  ["counterpartyClass", "الطرف المقابل"],
  ["holdingPurpose", "غرض الاحتفاظ"],
  ["zakatClass", "التصنيف الزكوي"],
  ["zakatFlag", "علامة المراجعة الزكوية"],
  ["mappingConfidence", "ثقة الربط"],
  ["mappingSource", "مصدر الربط"],
] as const;

function classificationLabel(field: string, value: unknown) {
  if (value === undefined || value === null || value === "") return "—";
  const key = String(value);
  if (field === "type") return TYPE_LABEL[key as keyof typeof TYPE_LABEL] ?? key;
  if (field === "statementClass") {
    const definition = STATEMENT_CLASSIFICATIONS[key as keyof typeof STATEMENT_CLASSIFICATIONS];
    return definition
      ? `${definition.level1} ← ${definition.level2} ← ${definition.line} ← ${definition.label}`
      : key;
  }
  if (field === "noteClass")
    return NOTE_CLASSIFICATIONS[key as keyof typeof NOTE_CLASSIFICATIONS] ?? key;
  if (field === "cashFlowClass")
    return CASH_FLOW_CLASSIFICATIONS[key as keyof typeof CASH_FLOW_CLASSIFICATIONS] ?? key;
  if (field === "taxClass")
    return TAX_CLASSIFICATIONS[key as keyof typeof TAX_CLASSIFICATIONS] ?? key;
  if (field === "counterpartyClass")
    return COUNTERPARTY_CLASSIFICATIONS[key as keyof typeof COUNTERPARTY_CLASSIFICATIONS] ?? key;
  if (field === "holdingPurpose")
    return HOLDING_PURPOSES[key as keyof typeof HOLDING_PURPOSES] ?? key;
  if (field === "zakatClass") {
    const definition =
      ZAKAT_ACCOUNT_CLASSIFICATIONS[key as keyof typeof ZAKAT_ACCOUNT_CLASSIFICATIONS];
    return definition ? `${definition.label} — مادة ${definition.article}` : key;
  }
  if (field === "mappingConfidence")
    return MAPPING_CONFIDENCE_LEVELS[key as keyof typeof MAPPING_CONFIDENCE_LEVELS] ?? key;
  if (field === "mappingSource")
    return MAPPING_SOURCE_LABELS[key as keyof typeof MAPPING_SOURCE_LABELS] ?? key;
  if (field === "zakatFlag" || field === "reviewed") return value ? "نعم" : "لا";
  return key;
}

function allocationSummary(allocation: AccountAllocation) {
  return `${allocation.label || "جزء دون وصف"} · ${classificationLabel("statementClass", allocation.statementClass)} · الحالي ${amount(allocation.amount).toFixed(2)} · المقارن ${amount(allocation.priorAmount).toFixed(2)} · ${classificationLabel("zakatClass", allocation.zakatClass)}`;
}

function matchAllocations(reference: AccountAllocation[], current: AccountAllocation[]) {
  const matches: Array<{
    reference: AccountAllocation | null;
    current: AccountAllocation | null;
  }> = [];
  const referenceRemaining = new Map(reference.map((allocation) => [allocation.id, allocation]));
  const currentRemaining = new Map(current.map((allocation) => [allocation.id, allocation]));
  [...referenceRemaining.values()].forEach((referenceAllocation) => {
    const currentAllocation = currentRemaining.get(referenceAllocation.id);
    if (!currentAllocation) return;
    matches.push({ reference: referenceAllocation, current: currentAllocation });
    referenceRemaining.delete(referenceAllocation.id);
    currentRemaining.delete(currentAllocation.id);
  });
  const referenceLabels = uniqueIndex([...referenceRemaining.values()], (allocation) =>
    normalizeName(allocation.label),
  );
  const currentLabels = uniqueIndex([...currentRemaining.values()], (allocation) =>
    normalizeName(allocation.label),
  );
  referenceLabels.unique.forEach((referenceAllocation, label) => {
    const currentAllocation = currentLabels.unique.get(label);
    if (!currentAllocation) return;
    matches.push({ reference: referenceAllocation, current: currentAllocation });
    referenceRemaining.delete(referenceAllocation.id);
    currentRemaining.delete(currentAllocation.id);
  });
  [...referenceRemaining.values()].forEach((allocation) =>
    matches.push({ reference: allocation, current: null }),
  );
  [...currentRemaining.values()].forEach((allocation) =>
    matches.push({ reference: null, current: allocation }),
  );
  return matches;
}

function classificationDifferences(matches: AccountMatch[]) {
  const rows: ClassificationDifference[] = [];
  matches.forEach((match, accountIndex) => {
    const reference = match.reference ? normalizeAccountClassification(match.reference) : null;
    const current = match.current ? normalizeAccountClassification(match.current) : null;
    const account = current ?? reference;
    if (!account) return;
    const accountCode = account.code ?? "";
    const accountName = account.name;
    if (!reference || !current) {
      rows.push({
        key: `classification-account-${account.id}-${accountIndex}`,
        status: reference ? "removed" : "added",
        accountCode,
        accountName,
        allocationLabel: "",
        field: "الحساب وتصنيفاته",
        referenceValue: reference
          ? classificationLabel("statementClass", reference.statementClass)
          : "—",
        currentValue: current ? classificationLabel("statementClass", current.statementClass) : "—",
      });
      return;
    }
    classificationFields.forEach(([field, label]) => {
      if (sameValue(reference[field], current[field])) return;
      rows.push({
        key: `classification-${reference.id}-${field}`,
        status: "changed",
        accountCode: current.code ?? reference.code ?? "",
        accountName: current.name || reference.name,
        allocationLabel: "",
        field: label,
        referenceValue: classificationLabel(field, reference[field]),
        currentValue: classificationLabel(field, current[field]),
      });
    });

    matchAllocations(reference.allocations ?? [], current.allocations ?? []).forEach(
      (allocationMatch, allocationIndex) => {
        const referenceAllocation = allocationMatch.reference;
        const currentAllocation = allocationMatch.current;
        const allocation = currentAllocation ?? referenceAllocation;
        if (!allocation) return;
        if (!referenceAllocation || !currentAllocation) {
          rows.push({
            key: `allocation-${reference.id}-${allocation.id}-${allocationIndex}`,
            status: referenceAllocation ? "removed" : "added",
            accountCode: current.code ?? reference.code ?? "",
            accountName: current.name || reference.name,
            allocationLabel: allocation.label,
            field: "شريحة توزيع",
            referenceValue: referenceAllocation ? allocationSummary(referenceAllocation) : "—",
            currentValue: currentAllocation ? allocationSummary(currentAllocation) : "—",
          });
          return;
        }
        const fields = [
          ["label", "وصف شريحة التوزيع"],
          ["statementClass", "بند توزيع القوائم"],
          ["amount", "قيمة التوزيع الحالية"],
          ["priorAmount", "قيمة التوزيع المقارنة"],
          ["noteClass", "إيضاح التوزيع"],
          ["cashFlowClass", "تدفق التوزيع"],
          ["taxClass", "تصنيف التوزيع الضريبي"],
          ["counterpartyClass", "طرف التوزيع المقابل"],
          ["holdingPurpose", "غرض الاحتفاظ للتوزيع"],
          ["zakatClass", "تصنيف التوزيع الزكوي"],
        ] as const;
        fields.forEach(([field, label]) => {
          const different =
            field === "amount" || field === "priorAmount"
              ? differentAmount(referenceAllocation[field], currentAllocation[field])
              : !sameValue(referenceAllocation[field], currentAllocation[field]);
          if (!different) return;
          rows.push({
            key: `allocation-${reference.id}-${referenceAllocation.id}-${field}`,
            status: "changed",
            accountCode: current.code ?? reference.code ?? "",
            accountName: current.name || reference.name,
            allocationLabel: currentAllocation.label || referenceAllocation.label,
            field: label,
            referenceValue:
              field === "amount" || field === "priorAmount"
                ? amount(referenceAllocation[field]).toFixed(2)
                : classificationLabel(field, referenceAllocation[field]),
            currentValue:
              field === "amount" || field === "priorAmount"
                ? amount(currentAllocation[field]).toFixed(2)
                : classificationLabel(field, currentAllocation[field]),
          });
        });
      },
    );
  });
  return rows;
}

function accountIdentity(accountId: string, snapshot: ProjectSnapshot) {
  const account = snapshot.accounts.find((item) => item.id === accountId);
  if (!account) return accountId || "دون حساب مرتبط";
  const code = normalizeCode(account.code);
  return code ? `code:${code}` : `name:${normalizeName(account.name)}|${account.type}`;
}

function accountDisplay(accountId: string, snapshot: ProjectSnapshot) {
  const account = snapshot.accounts.find((item) => item.id === accountId);
  if (!account) return accountId || "دون حساب مرتبط";
  return `${account.code ? `${account.code} — ` : ""}${account.name}`;
}

function zakatBusinessKey(row: ZakatWorkpaperRow, snapshot: ProjectSnapshot) {
  const account = snapshot.accounts.find((item) => item.id === row.accountId);
  const allocation = account?.allocations?.find((item) => item.id === row.allocationId);
  return [
    row.rule,
    accountIdentity(row.accountId, snapshot),
    allocation ? normalizeName(allocation.label) : (row.allocationId ?? ""),
    row.profitType ?? "",
  ].join("|");
}

function matchZakatRows(reference: ProjectSnapshot, current: ProjectSnapshot) {
  const matches: Array<{
    reference: ZakatWorkpaperRow | null;
    current: ZakatWorkpaperRow | null;
  }> = [];
  const referenceRemaining = new Map(reference.zakatRows.map((row) => [row.id, row]));
  const currentRemaining = new Map(current.zakatRows.map((row) => [row.id, row]));
  [...referenceRemaining.values()].forEach((referenceRow) => {
    const currentRow = currentRemaining.get(referenceRow.id);
    if (!currentRow) return;
    matches.push({ reference: referenceRow, current: currentRow });
    referenceRemaining.delete(referenceRow.id);
    currentRemaining.delete(currentRow.id);
  });
  const referenceKeys = uniqueIndex([...referenceRemaining.values()], (row) =>
    zakatBusinessKey(row, reference),
  );
  const currentKeys = uniqueIndex([...currentRemaining.values()], (row) =>
    zakatBusinessKey(row, current),
  );
  referenceKeys.unique.forEach((referenceRow, key) => {
    const currentRow = currentKeys.unique.get(key);
    if (!currentRow) return;
    matches.push({ reference: referenceRow, current: currentRow });
    referenceRemaining.delete(referenceRow.id);
    currentRemaining.delete(currentRow.id);
  });
  [...referenceRemaining.values()].forEach((row) =>
    matches.push({ reference: row, current: null }),
  );
  [...currentRemaining.values()].forEach((row) => matches.push({ reference: null, current: row }));
  return matches;
}

function zakatDifferences(reference: ProjectSnapshot, current: ProjectSnapshot) {
  const rows: ZakatDifference[] = [];
  matchZakatRows(reference, current).forEach((match, index) => {
    const referenceRow = match.reference;
    const currentRow = match.current;
    const row = currentRow ?? referenceRow;
    if (!row) return;
    const changedFields: string[] = [];
    if (referenceRow && currentRow) {
      if (referenceRow.rule !== currentRow.rule) changedFields.push("قاعدة المعالجة");
      if (differentAmount(referenceRow.amount, currentRow.amount)) changedFields.push("المبلغ");
      if (
        accountIdentity(referenceRow.accountId, reference) !==
        accountIdentity(currentRow.accountId, current)
      )
        changedFields.push("الحساب المرتبط");
      if ((referenceRow.allocationId ?? "") !== (currentRow.allocationId ?? ""))
        changedFields.push("شريحة التوزيع");
      if (referenceRow.evidence !== currentRow.evidence) changedFields.push("مرجع المستند");
      if (referenceRow.reviewed !== currentRow.reviewed) changedFields.push("حالة المراجعة");
      if ((referenceRow.profitType ?? "") !== (currentRow.profitType ?? ""))
        changedFields.push("نوع تسوية الربح");
      const omitSimple = (value: ZakatWorkpaperRow) => {
        const {
          id: _id,
          rule: _rule,
          amount: _amount,
          accountId: _accountId,
          allocationId: _allocationId,
          evidence: _evidence,
          reviewed: _reviewed,
          profitType: _profitType,
          ...details
        } = value;
        return details;
      };
      if (
        canonicalStringify(omitSimple(referenceRow)) !== canonicalStringify(omitSimple(currentRow))
      )
        changedFields.push("تفاصيل الشروط والمعالجة");
      if (!changedFields.length) return;
    } else changedFields.push(referenceRow ? "حذف بند زكوي" : "إضافة بند زكوي");
    const referenceAmount = amount(referenceRow?.amount);
    const currentAmount = amount(currentRow?.amount);
    rows.push({
      key: `zakat-${referenceRow?.id ?? "none"}-${currentRow?.id ?? "none"}-${index}`,
      status: !referenceRow ? "added" : !currentRow ? "removed" : "changed",
      rule: ZAKAT_RULES[row.rule].label,
      account: currentRow
        ? accountDisplay(currentRow.accountId, current)
        : accountDisplay(referenceRow!.accountId, reference),
      referenceAmount,
      currentAmount,
      amountDelta: currentAmount - referenceAmount,
      changedFields,
      referenceEvidence: referenceRow?.evidence ?? "",
      currentEvidence: currentRow?.evidence ?? "",
    });
  });
  return rows;
}

const sectionLabels: Record<ContextDifferenceSection, string> = {
  company: "بيانات المنشأة والفترة",
  cashFlow: "تسويات التدفقات النقدية",
  disclosures: "الإيضاحات المتممة",
  approval: "إصدار واعتماد الحزمة",
  finalReview: "سجل المراجعة النهائية",
  zakatProfile: "إعدادات الإقرار الزكوي",
  zakatCertification: "اعتماد ورقة الزكاة",
};

const fieldLabels: Record<string, string> = {
  name: "الاسم",
  crNumber: "السجل التجاري",
  vatNumber: "الرقم الضريبي",
  fiscalYear: "السنة المالية",
  periodStart: "بداية الفترة",
  periodEnd: "نهاية الفترة",
  logo: "شعار المنشأة",
  status: "الحالة",
  version: "رقم الإصدار",
  preparedBy: "معدّ القوائم",
  preparedAt: "تاريخ الإعداد",
  reviewedBy: "المراجع",
  reviewedAt: "تاريخ المراجعة",
  approvedBy: "المعتمد",
  approvedAt: "تاريخ الاعتماد",
  notes: "ملاحظات الإصدار",
  accountingPolicy: "السياسة المحاسبية",
  details: "التفصيل النوعي",
  evidence: "مرجع المستند",
  reviewed: "حالة المراجعة",
  amount: "المبلغ",
  category: "الفئة",
  description: "الوصف",
  accountId: "الحساب المرتبط",
};

function printableValue(value: unknown) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (typeof value === "object") return canonicalStringify(value);
  return String(value);
}

function deepDifferences(
  reference: unknown,
  current: unknown,
  path = "",
): Array<{ path: string; referenceValue: string; currentValue: string }> {
  if (sameValue(reference, current)) return [];
  if (
    reference &&
    current &&
    typeof reference === "object" &&
    typeof current === "object" &&
    !Array.isArray(reference) &&
    !Array.isArray(current)
  ) {
    const referenceRecord = reference as Record<string, unknown>;
    const currentRecord = current as Record<string, unknown>;
    const keys = [
      ...new Set([...Object.keys(referenceRecord), ...Object.keys(currentRecord)]),
    ].sort();
    return keys.flatMap((key) =>
      deepDifferences(referenceRecord[key], currentRecord[key], path ? `${path}.${key}` : key),
    );
  }
  return [
    {
      path: path || "القيمة",
      referenceValue: printableValue(reference),
      currentValue: printableValue(current),
    },
  ];
}

function contextRows(
  section: ContextDifferenceSection,
  item: string,
  reference: unknown,
  current: unknown,
  keyPrefix: string,
) {
  return deepDifferences(reference, current).map((difference, index): ContextDifference => {
    const pathParts = difference.path.split(".");
    const field = pathParts.map((part) => fieldLabels[part] ?? part).join(" ← ");
    return {
      key: `${keyPrefix}-${index}-${difference.path}`,
      section,
      sectionLabel: sectionLabels[section],
      item,
      field,
      referenceValue: difference.referenceValue,
      currentValue: difference.currentValue,
    };
  });
}

function matchRecordRows<T extends { id: string }>(
  reference: T[],
  current: T[],
  businessKey: (value: T) => string,
) {
  const matches: Array<{ reference: T | null; current: T | null }> = [];
  const referenceRemaining = new Map(reference.map((row) => [row.id, row]));
  const currentRemaining = new Map(current.map((row) => [row.id, row]));
  [...referenceRemaining.values()].forEach((referenceRow) => {
    const currentRow = currentRemaining.get(referenceRow.id);
    if (!currentRow) return;
    matches.push({ reference: referenceRow, current: currentRow });
    referenceRemaining.delete(referenceRow.id);
    currentRemaining.delete(currentRow.id);
  });
  const referenceKeys = uniqueIndex([...referenceRemaining.values()], businessKey);
  const currentKeys = uniqueIndex([...currentRemaining.values()], businessKey);
  referenceKeys.unique.forEach((referenceRow, key) => {
    const currentRow = currentKeys.unique.get(key);
    if (!currentRow) return;
    matches.push({ reference: referenceRow, current: currentRow });
    referenceRemaining.delete(referenceRow.id);
    currentRemaining.delete(currentRow.id);
  });
  [...referenceRemaining.values()].forEach((row) =>
    matches.push({ reference: row, current: null }),
  );
  [...currentRemaining.values()].forEach((row) => matches.push({ reference: null, current: row }));
  return matches;
}

function buildContextDifferences(reference: ProjectSnapshot, current: ProjectSnapshot) {
  const rows: ContextDifference[] = [
    ...contextRows("company", "بيانات المنشأة", reference.company, current.company, "company"),
    ...contextRows(
      "approval",
      "اعتماد الحزمة",
      reference.reportApproval,
      current.reportApproval,
      "approval",
    ),
    ...contextRows(
      "finalReview",
      "متابعة الاستثناءات",
      reference.finalReviewActions,
      current.finalReviewActions,
      "final-review",
    ),
    ...contextRows(
      "zakatProfile",
      "ملف الإقرار",
      reference.zakatProfile,
      current.zakatProfile,
      "zakat-profile",
    ),
    ...contextRows(
      "zakatCertification",
      "اعتماد ورقة العمل",
      reference.zakatCertification,
      current.zakatCertification,
      "zakat-certification",
    ),
  ];
  matchRecordRows(
    reference.cashFlowAdjustments,
    current.cashFlowAdjustments,
    (row) => `${row.category}|${normalizeName(row.description)}`,
  ).forEach((match, index) => {
    const item =
      match.current?.description || match.reference?.description || `التسوية ${index + 1}`;
    rows.push(
      ...contextRows(
        "cashFlow",
        item,
        match.reference ?? null,
        match.current ?? null,
        `cash-flow-${index}`,
      ),
    );
  });
  matchRecordRows(
    reference.noteDisclosures,
    current.noteDisclosures,
    (row) => row.noteClass,
  ).forEach((match, index) => {
    const noteClass = match.current?.noteClass ?? match.reference?.noteClass;
    const item = noteClass ? NOTE_CLASSIFICATIONS[noteClass] : `الإيضاح ${index + 1}`;
    rows.push(
      ...contextRows(
        "disclosures",
        item,
        match.reference ?? null,
        match.current ?? null,
        `disclosure-${index}`,
      ),
    );
  });
  return rows;
}

export function compareProjectSnapshotsDetailed(
  reference: ProjectSnapshot,
  current: ProjectSnapshot,
): DetailedProjectVersionComparison {
  const summary = compareProjectSnapshots(reference, current);
  const accountMatches = matchAccounts(reference.accounts, current.accounts);
  const accountDifferences = accountMatches.matches
    .map(accountDifference)
    .filter((row): row is AccountDifference => row !== null);
  const classifications = classificationDifferences(accountMatches.matches);
  const zakat = zakatDifferences(reference, current);
  const context = buildContextDifferences(reference, current);
  const countStatus = <T extends { status: ProjectDifferenceStatus }>(items: T[]) => ({
    added: items.filter((item) => item.status === "added").length,
    removed: items.filter((item) => item.status === "removed").length,
    changed: items.filter((item) => item.status === "changed").length,
  });
  return {
    ...summary,
    referenceCompany: reference.company.name,
    currentCompany: current.company.name,
    referencePeriod: `${reference.company.periodStart} — ${reference.company.periodEnd}`,
    currentPeriod: `${current.company.periodStart} — ${current.company.periodEnd}`,
    accountDifferences,
    classificationDifferences: classifications,
    zakatDifferences: zakat,
    contextDifferences: context,
    warnings: accountMatches.warnings,
    detailCount: accountDifferences.length + classifications.length + zakat.length + context.length,
    counts: {
      accounts: countStatus(accountDifferences),
      classifications: classifications.length,
      zakat: countStatus(zakat),
      context: context.length,
    },
  };
}

type Row = (string | number)[];

function sheetFrom(rows: Row[], widths: number[]) {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = widths.map((width) => ({ wch: width }));
  return sheet;
}

const statusLabels: Record<ProjectDifferenceStatus, string> = {
  added: "مضاف",
  removed: "محذوف",
  changed: "متغير",
};

const matchBasisLabels: Record<AccountMatchBasis, string> = {
  code: "رقم الحساب",
  id: "المعرف الداخلي",
  nameType: "الاسم ونوع الحساب",
};

function metricRows(reference: ProjectAuditMetrics, current: ProjectAuditMetrics): Row[] {
  const metrics: Array<[string, keyof ProjectAuditMetrics]> = [
    ["إجمالي المدين", "totalDebit"],
    ["إجمالي الدائن", "totalCredit"],
    ["صافي الربح (الخسارة)", "netIncome"],
    ["إجمالي الأصول", "totalAssets"],
    ["إجمالي الالتزامات", "totalLiabilities"],
    ["إجمالي حقوق الملكية", "totalEquity"],
    ["صافي التغير في النقد", "netCashChange"],
    ["الوعاء الزكوي", "zakatBase"],
    ["الزكاة المستحقة", "zakatDue"],
  ];
  return metrics.map(([label, key]) => {
    const referenceValue = reference[key];
    const currentValue = current[key];
    return [
      label,
      referenceValue ?? "غير معتمدة",
      currentValue ?? "غير معتمدة",
      referenceValue === null || currentValue === null ? "—" : currentValue - referenceValue,
    ];
  });
}

export function buildProjectComparisonWorkbook(comparison: DetailedProjectVersionComparison) {
  const accountCounts = comparison.counts.accounts;
  const zakatCounts = comparison.counts.zakat;
  const summaryRows: Row[] = [
    ["تقرير مقارنة نسخ مشروع قوائم"],
    ["المنشأة المرجعية", comparison.referenceCompany || "—"],
    ["فترة النسخة المرجعية", comparison.referencePeriod],
    ["معرف تدقيق النسخة المرجعية", comparison.referenceAuditId],
    ["المنشأة الحالية", comparison.currentCompany || "—"],
    ["فترة النسخة الحالية", comparison.currentPeriod],
    ["معرف تدقيق النسخة الحالية", comparison.currentAuditId],
    ["النتيجة", comparison.identical ? "مطابقة تماماً" : "توجد فروقات"],
    ["المسارات الرقابية المتغيرة", comparison.changedCount],
    ["إجمالي الفروقات التفصيلية", comparison.detailCount],
    ["الحسابات المضافة", accountCounts.added],
    ["الحسابات المحذوفة", accountCounts.removed],
    ["الحسابات المتغيرة", accountCounts.changed],
    ["فروقات التصنيف والتوزيع", comparison.counts.classifications],
    ["بنود الزكاة المضافة", zakatCounts.added],
    ["بنود الزكاة المحذوفة", zakatCounts.removed],
    ["بنود الزكاة المتغيرة", zakatCounts.changed],
    ["فروقات البيانات والإيضاحات والاعتماد", comparison.counts.context],
    [""],
    ["المسار الرقابي", "الحالة"],
    ...comparison.changes.map((change) => [change.label, change.changed ? "متغير" : "مطابق"]),
    [""],
    ["المؤشر", "النسخة المرجعية", "النسخة الحالية", "الفرق"],
    ...metricRows(comparison.referenceMetrics, comparison.currentMetrics),
    ...(comparison.warnings.length
      ? [[""], ["تنبيهات المطابقة"], ...comparison.warnings.map((warning) => [warning])]
      : []),
    [""],
    [
      "نطاق التقرير",
      "يعرض الفروقات القابلة للتدقيق بين النسختين، ولا يمثل توقيعاً رقمياً أو اعتماداً مهنياً مستقلاً.",
    ],
  ];
  const accountRows: Row[] = [
    [
      "الحالة",
      "أساس المطابقة",
      "رقم الحساب المرجعي",
      "رقم الحساب الحالي",
      "اسم الحساب المرجعي",
      "اسم الحساب الحالي",
      "نوع الحساب المرجعي",
      "نوع الحساب الحالي",
      "الحقول المتغيرة",
      "مدين مرجعي",
      "مدين حالي",
      "فرق المدين",
      "دائن مرجعي",
      "دائن حالي",
      "فرق الدائن",
      "مدين مقارن مرجعي",
      "مدين مقارن حالي",
      "فرق المدين المقارن",
      "دائن مقارن مرجعي",
      "دائن مقارن حالي",
      "فرق الدائن المقارن",
      "أول المدة المرجعي",
      "أول المدة الحالي",
      "فرق أول المدة",
    ],
    ...comparison.accountDifferences.map((row) => [
      statusLabels[row.status],
      row.matchBasis ? matchBasisLabels[row.matchBasis] : "—",
      row.referenceCode || "—",
      row.currentCode || "—",
      row.referenceName || "—",
      row.currentName || "—",
      row.referenceType || "—",
      row.currentType || "—",
      row.changedFields.join("، "),
      row.referenceDebit,
      row.currentDebit,
      row.debitDelta,
      row.referenceCredit,
      row.currentCredit,
      row.creditDelta,
      row.referencePriorDebit,
      row.currentPriorDebit,
      row.priorDebitDelta,
      row.referencePriorCredit,
      row.currentPriorCredit,
      row.priorCreditDelta,
      row.referenceOpeningBalance,
      row.currentOpeningBalance,
      row.openingBalanceDelta,
    ]),
  ];
  const classificationRows: Row[] = [
    ["الحالة", "رقم الحساب", "اسم الحساب", "شريحة التوزيع", "البعد", "المرجع", "الحالي"],
    ...comparison.classificationDifferences.map((row) => [
      statusLabels[row.status],
      row.accountCode || "—",
      row.accountName,
      row.allocationLabel || "—",
      row.field,
      row.referenceValue,
      row.currentValue,
    ]),
  ];
  const zakatRows: Row[] = [
    [
      "الحالة",
      "المعالجة الزكوية",
      "الحساب",
      "الحقول المتغيرة",
      "المبلغ المرجعي",
      "المبلغ الحالي",
      "الفرق",
      "مستند المرجع",
      "مستند الحالي",
    ],
    ...comparison.zakatDifferences.map((row) => [
      statusLabels[row.status],
      row.rule,
      row.account,
      row.changedFields.join("، "),
      row.referenceAmount,
      row.currentAmount,
      row.amountDelta,
      row.referenceEvidence || "—",
      row.currentEvidence || "—",
    ]),
  ];
  const contextRowsData: Row[] = [
    ["القسم", "البند", "الحقل", "النسخة المرجعية", "النسخة الحالية"],
    ...comparison.contextDifferences.map((row) => [
      row.sectionLabel,
      row.item,
      row.field,
      row.referenceValue,
      row.currentValue,
    ]),
  ];
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, sheetFrom(summaryRows, [42, 40, 24, 24]), "ملخص المقارنة");
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFrom(accountRows, [12, 20, 18, 18, 30, 30, 22, 22, 38, ...Array(15).fill(18)]),
    "فروقات الحسابات",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFrom(classificationRows, [12, 18, 30, 24, 30, 56, 56]),
    "فروقات التصنيف",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFrom(zakatRows, [12, 34, 34, 38, 18, 18, 18, 34, 34]),
    "فروقات الزكاة",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFrom(contextRowsData, [34, 34, 34, 72, 72]),
    "فروقات أخرى",
  );
  return workbook;
}

export function exportProjectComparisonWorkbook(comparison: DetailedProjectVersionComparison) {
  const year = comparison.currentPeriod.slice(0, 4).replace(/\D/g, "") || "نسختين";
  XLSX.writeFile(buildProjectComparisonWorkbook(comparison), `مقارنة-نسخ-المشروع-${year}.xlsx`);
}
