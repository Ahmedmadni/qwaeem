import {
  CASH_FLOW_CLASSIFICATIONS,
  COUNTERPARTY_CLASSIFICATIONS,
  HOLDING_PURPOSES,
  NOTE_CLASSIFICATIONS,
  STATEMENT_CLASSIFICATIONS,
  TAX_CLASSIFICATIONS,
  ZAKAT_ACCOUNT_CLASSIFICATIONS,
  accountClassificationIssues,
  normalizeAccountClassification,
  recommendedZakatClassification,
  validStatementClassification,
  validZakatClassification,
  type Account,
  type AccountType,
  type CashFlowClassification,
  type CompanyProfile,
  type CounterpartyClassification,
  type HoldingPurpose,
  type NoteClassification,
  type StatementClassification,
  type TaxClassification,
  type ZakatAccountClassification,
} from "./accounting.ts";

export const CLASSIFICATION_RULES_STORAGE_KEY = "qwaeem.classification-rules.v1";

export interface ClassificationRule {
  id: string;
  clientKey: string;
  accountType: AccountType;
  accountCode: string;
  accountName: string;
  statementClass: StatementClassification;
  noteClass: NoteClassification;
  cashFlowClass: CashFlowClassification;
  taxClass: TaxClassification;
  counterpartyClass: CounterpartyClassification;
  holdingPurpose: HoldingPurpose;
  zakatClass: ZakatAccountClassification;
  updatedAt: string;
}

export interface ClassificationRuleLibrary {
  schemaVersion: 1;
  rules: ClassificationRule[];
}

export interface ClassificationRuleApplication {
  accounts: Account[];
  appliedAccountIds: string[];
  skippedAccountIds: string[];
}

const ACCOUNT_TYPES: AccountType[] = [
  "currentAsset",
  "nonCurrentAsset",
  "currentLiability",
  "nonCurrentLiability",
  "equity",
  "revenue",
  "cogs",
  "selling",
  "admin",
  "other",
  "zakat",
];

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

/** يوحّد الاسم للمطابقة الدقيقة مع تحمل اختلافات الكتابة العربية غير المؤثرة. */
export function normalizeClassificationRuleName(value: string): string {
  return normalizeDigits(value)
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ar");
}

export function normalizeClassificationRuleCode(value: string): string {
  return normalizeDigits(value).normalize("NFKC").trim().replace(/\s+/g, "").toLowerCase();
}

/** مفتاح عميل ثابت عبر الفترات، مع تفضيل السجل التجاري لمنع خلط قواعد العملاء. */
export function classificationClientKey(
  company: Pick<CompanyProfile, "crNumber" | "name">,
): string {
  const registration = normalizeClassificationRuleCode(company.crNumber).replace(/[^a-z0-9]/g, "");
  if (registration) return `cr:${registration}`;
  const name = normalizeClassificationRuleName(company.name);
  if (!name) throw new Error("أدخل رقم السجل التجاري أو اسم المنشأة قبل حفظ قواعد التصنيف");
  return `name:${name}`;
}

function ruleIdentity(rule: ClassificationRule): string {
  return [
    rule.clientKey,
    rule.accountType,
    rule.accountCode ? `code:${rule.accountCode}` : `name:${rule.accountName}`,
  ].join("|");
}

function validRule(value: unknown): value is ClassificationRule {
  if (!record(value)) return false;
  const accountType = value["accountType"];
  const statementClass = value["statementClass"];
  const zakatClass = value["zakatClass"];
  return (
    typeof value["id"] === "string" &&
    Boolean(value["id"]) &&
    typeof value["clientKey"] === "string" &&
    Boolean(value["clientKey"]) &&
    typeof accountType === "string" &&
    ACCOUNT_TYPES.includes(accountType as AccountType) &&
    typeof value["accountCode"] === "string" &&
    typeof value["accountName"] === "string" &&
    Boolean(value["accountCode"] || value["accountName"]) &&
    typeof statementClass === "string" &&
    Object.hasOwn(STATEMENT_CLASSIFICATIONS, statementClass) &&
    validStatementClassification(
      accountType as AccountType,
      statementClass as StatementClassification,
    ) &&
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
    typeof zakatClass === "string" &&
    Object.hasOwn(ZAKAT_ACCOUNT_CLASSIFICATIONS, zakatClass) &&
    validZakatClassification(
      accountType as AccountType,
      zakatClass as ZakatAccountClassification,
    ) &&
    typeof value["updatedAt"] === "string" &&
    !Number.isNaN(Date.parse(value["updatedAt"] as string))
  );
}

export function createClassificationRule(
  account: Account,
  clientKey: string,
  updatedAt = new Date().toISOString(),
): ClassificationRule {
  const normalized = normalizeAccountClassification(account);
  const issues = accountClassificationIssues(normalized);
  if (normalized.mappingConfidence !== "confirmed" || issues.length)
    throw new Error(`الحساب «${account.name}» غير مؤكد أو ما زال به استثناء تصنيف`);
  if (normalized.allocations?.length)
    throw new Error(`الحساب «${account.name}» مقسم؛ لا تحفظ مبالغ التوزيع كقاعدة لفترة أخرى`);
  const accountCode = normalizeClassificationRuleCode(normalized.code ?? "");
  const accountName = normalizeClassificationRuleName(normalized.name);
  if (!accountCode && !accountName) throw new Error("لا يمكن حفظ قاعدة دون رقم حساب أو اسم");
  const zakatClass =
    normalized.zakatClass ?? recommendedZakatClassification(normalized.statementClass!);
  return {
    id: `${clientKey}|${normalized.type}|${accountCode || accountName}`,
    clientKey,
    accountType: normalized.type,
    accountCode,
    accountName,
    statementClass: normalized.statementClass!,
    noteClass: normalized.noteClass!,
    cashFlowClass: normalized.cashFlowClass!,
    taxClass: normalized.taxClass!,
    counterpartyClass: normalized.counterpartyClass!,
    holdingPurpose: normalized.holdingPurpose!,
    zakatClass,
    updatedAt,
  };
}

/** يحدّث القاعدة المطابقة بدلاً من تكديس نسخ متعارضة للحساب نفسه. */
export function upsertClassificationRules(
  current: ClassificationRule[],
  incoming: ClassificationRule[],
): ClassificationRule[] {
  const merged = new Map(current.map((rule) => [ruleIdentity(rule), rule]));
  incoming.forEach((rule) => merged.set(ruleIdentity(rule), rule));
  return [...merged.values()].sort((left, right) =>
    `${left.clientKey}|${left.accountCode}|${left.accountName}`.localeCompare(
      `${right.clientKey}|${right.accountCode}|${right.accountName}`,
      "ar",
    ),
  );
}

export function findClassificationRule(
  account: Account,
  rules: ClassificationRule[],
  clientKey: string,
): ClassificationRule | undefined {
  const candidates = rules.filter(
    (rule) => rule.clientKey === clientKey && rule.accountType === account.type,
  );
  const code = normalizeClassificationRuleCode(account.code ?? "");
  if (code) {
    const byCode = candidates.find((rule) => rule.accountCode === code);
    if (byCode) return byCode;
  }
  const name = normalizeClassificationRuleName(account.name);
  return name ? candidates.find((rule) => rule.accountName === name) : undefined;
}

export function applyClassificationRule(account: Account, rule: ClassificationRule): Account {
  if (account.type !== rule.accountType)
    throw new Error(`قاعدة التصنيف غير متوافقة مع نوع الحساب «${account.name}»`);
  return {
    ...account,
    statementClass: rule.statementClass,
    noteClass: rule.noteClass,
    cashFlowClass: rule.cashFlowClass,
    taxClass: rule.taxClass,
    counterpartyClass: rule.counterpartyClass,
    holdingPurpose: rule.holdingPurpose,
    zakatClass: rule.zakatClass,
    mappingSource: "rule",
    mappingConfidence: "inferred",
  };
}

/** يطبق قواعد العميل دون اعتمادها نهائياً، ويحترم التصنيفات اليدوية أو المستوردة ما لم يطلب الإجبار. */
export function applyClassificationRules(
  accounts: Account[],
  rules: ClassificationRule[],
  clientKey: string,
  force = false,
): ClassificationRuleApplication {
  const appliedAccountIds: string[] = [];
  const skippedAccountIds: string[] = [];
  const next = accounts.map((account) => {
    const rule = findClassificationRule(account, rules, clientKey);
    const protectedMapping = ["default", "manual", "imported"].includes(
      account.mappingSource ?? "inferred",
    );
    if (!rule || account.allocations?.length || (!force && protectedMapping)) {
      skippedAccountIds.push(account.id);
      return account;
    }
    appliedAccountIds.push(account.id);
    return applyClassificationRule(account, rule);
  });
  return { accounts: next, appliedAccountIds, skippedAccountIds };
}

export function classificationRuleLibrary(rules: ClassificationRule[]): ClassificationRuleLibrary {
  return { schemaVersion: 1, rules: rules.map((rule) => ({ ...rule })) };
}

export function parseClassificationRuleLibrary(text: string): ClassificationRuleLibrary {
  const value: unknown = JSON.parse(text);
  if (
    !record(value) ||
    value["schemaVersion"] !== 1 ||
    !Array.isArray(value["rules"]) ||
    value["rules"].some((rule) => !validRule(rule))
  )
    throw new Error("ملف قواعد التصنيف غير مدعوم أو يحتوي على قاعدة غير صالحة");
  const rules = value["rules"] as ClassificationRule[];
  const identities = new Set<string>();
  rules.forEach((rule) => {
    const identity = ruleIdentity(rule);
    if (identities.has(identity)) throw new Error("ملف قواعد التصنيف يحتوي على قاعدة مكررة");
    identities.add(identity);
  });
  return classificationRuleLibrary(rules);
}
