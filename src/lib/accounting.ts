import * as XLSX from "xlsx";
import {
  CASH_FLOW_CLASSIFICATIONS,
  COUNTERPARTY_CLASSIFICATIONS,
  HOLDING_PURPOSES,
  MAPPING_CONFIDENCE_LEVELS,
  MAPPING_SOURCE_LABELS,
  NOTE_CLASSIFICATIONS,
  STATEMENT_CLASSIFICATIONS,
  STATEMENT_PRESENTATION_LINES,
  TAX_CLASSIFICATIONS,
  inferStatementClassification,
  resolveStatementClassification,
  statementClassificationPath,
  statementClassificationsForType,
  validStatementClassification,
  type AccountType,
  type CashFlowClassification,
  type CounterpartyClassification,
  type HoldingPurpose,
  type MappingConfidence,
  type MappingSource,
  type NoteClassification,
  type StatementClassification,
  type TaxClassification,
} from "./account-taxonomy.ts";
import {
  DEFAULT_ZAKAT_CERTIFICATION,
  DEFAULT_ZAKAT_PROFILE,
  FINANCE_NON_ZAKAT_ASSET_FIELDS,
  FINANCE_SOURCE_FIELDS,
  ESTIMATED_SALES_BASIS_LABELS,
  CONSOLIDATED_ELIMINATION_CATEGORIES,
  ZAKAT_RETURN_FIELD_STATUS_LABELS,
  ZAKAT_RETURN_SECTION_LABELS,
  ZAKAT_PROFILE_LABELS,
  ZAKAT_PROFIT_ADJUSTMENTS,
  article60Calculation,
  article61Calculation,
  article64Calculation,
  badDebtAssessment,
  expenseAcceptanceAssessment,
  fixedAssetDeductionAssessment,
  intangibleDeductionAssessment,
  investmentDeductionAssessment,
  liabilityAdditionAssessment,
  provisionAdditionAssessment,
  equityEquivalentAssessment,
  equityTreatmentAssessment,
  receivableDeductionAssessment,
  specialAssetDeductionAssessment,
  zakatEngineValidationReport,
  zakatReturnMappingReport,
  zakatWorkpaper,
  type ZakatCertification,
  type ZakatProfile,
  type ZakatWorkpaperRow,
} from "./zakat-workpaper.ts";
import {
  DEFAULT_REPORT_APPROVAL,
  REPORT_PACKAGE_STATUSES,
  reportApprovalReadiness,
  type ReportApproval,
} from "./report-approval.ts";
import type { AuditFingerprint } from "./audit-fingerprint.ts";

export {
  CASH_FLOW_CLASSIFICATIONS,
  COUNTERPARTY_CLASSIFICATIONS,
  HOLDING_PURPOSES,
  MAPPING_CONFIDENCE_LEVELS,
  MAPPING_SOURCE_LABELS,
  NOTE_CLASSIFICATIONS,
  STATEMENT_CLASSIFICATIONS,
  TAX_CLASSIFICATIONS,
  inferStatementClassification,
  resolveStatementClassification,
  statementClassificationPath,
  statementClassificationsForType,
  validStatementClassification,
};
export type {
  AccountType,
  CashFlowClassification,
  CounterpartyClassification,
  HoldingPurpose,
  MappingConfidence,
  MappingSource,
  NoteClassification,
  StatementClassification,
  TaxClassification,
};

export const ZAKAT_ACCOUNT_CLASSIFICATIONS = {
  unclassified: { label: "غير مصنف زكوياً", article: "—", types: [] as AccountType[] },
  cash: { label: "نقدية وما في حكمها", article: "17، 26", types: ["currentAsset"] },
  tradeReceivable: { label: "ذمم مدينة تجارية", article: "17، 26", types: ["currentAsset"] },
  receivableAllowance: {
    label: "مخصص خسائر ائتمانية مقابل للذمم",
    article: "17، 65",
    types: ["currentAsset"],
  },
  relatedPartyReceivable: {
    label: "ذمم مدينة لطرف ذي علاقة",
    article: "22، 31–34",
    types: ["currentAsset", "nonCurrentAsset"],
  },
  governmentReceivable: { label: "مستحقات حكومية متأخرة", article: "32", types: ["currentAsset"] },
  otherReceivable: {
    label: "أرصدة مدينة وقروض أخرى",
    article: "33، 34",
    types: ["currentAsset", "nonCurrentAsset"],
  },
  inventoryForSale: { label: "مخزون تجاري معد للبيع", article: "26، 52", types: ["currentAsset"] },
  inventoryForUse: {
    label: "مواد أو قطع غيار للاستخدام وغير معدة للبيع",
    article: "49، 52",
    types: ["currentAsset", "nonCurrentAsset"],
  },
  rawMaterialsNotFinal: {
    label: "مواد خام لا تدخل في المنتج النهائي",
    article: "52",
    types: ["currentAsset"],
  },
  prepayments: {
    label: "مصروفات ودفعات مقدمة",
    article: "17، 26",
    types: ["currentAsset", "nonCurrentAsset"],
  },
  taxReceivable: {
    label: "أرصدة ضريبية مدينة تحتاج فحص المعالجة",
    article: "17، 31–35",
    types: ["currentAsset", "nonCurrentAsset"],
  },
  otherCurrentAsset: {
    label: "أصل متداول آخر يحتاج فحص المعالجة",
    article: "17، 26",
    types: ["currentAsset"],
  },
  otherNonCurrentAsset: {
    label: "أصل غير متداول آخر يحتاج فحص شروط الحسم",
    article: "17، 26",
    types: ["nonCurrentAsset"],
  },
  fixedAssets: { label: "ممتلكات وآلات ومعدات", article: "48، 49", types: ["nonCurrentAsset"] },
  rightOfUseAsset: { label: "أصل حق استخدام", article: "49", types: ["nonCurrentAsset"] },
  investmentProperty: {
    label: "عقار استثماري غير معد للبيع",
    article: "49",
    types: ["nonCurrentAsset"],
  },
  intangibleAsset: { label: "أصل غير ملموس", article: "50", types: ["nonCurrentAsset"] },
  deferredTaxAsset: { label: "أصل ضريبي مؤجل", article: "26", types: ["nonCurrentAsset"] },
  localInvestment: {
    label: "استثمار في منشأة داخل المملكة",
    article: "42، 43",
    types: ["nonCurrentAsset"],
  },
  foreignInvestment: {
    label: "استثمار في منشأة خارج المملكة",
    article: "42، 44، 46",
    types: ["nonCurrentAsset"],
  },
  fundInvestment: { label: "استثمار في صندوق", article: "45، 75–79", types: ["nonCurrentAsset"] },
  employeeHousingAsset: { label: "مساكن موظفين", article: "53", types: ["nonCurrentAsset"] },
  employeeHousingLoan: {
    label: "تمويل مساكن موظفين",
    article: "54",
    types: ["currentAsset", "nonCurrentAsset"],
  },
  statutoryDeposit: {
    label: "وديعة نظامية",
    article: "56",
    types: ["currentAsset", "nonCurrentAsset"],
  },
  sukukBond: {
    label: "صكوك أو سندات غير حكومية",
    article: "55",
    types: ["currentAsset", "nonCurrentAsset"],
  },
  tradePayable: { label: "ذمم دائنة تجارية", article: "23، 25، 29", types: ["currentLiability"] },
  relatedPartyPayable: {
    label: "ذمم دائنة لطرف ذي علاقة",
    article: "22، 29، 30",
    types: ["currentLiability", "nonCurrentLiability"],
  },
  bankFinanceCurrent: {
    label: "تمويل بنكي متداول",
    article: "25، 29",
    types: ["currentLiability"],
  },
  bankFinanceNonCurrent: {
    label: "تمويل بنكي غير متداول",
    article: "25، 29",
    types: ["nonCurrentLiability"],
  },
  partnerLoan: {
    label: "قرض مالك أو شريك",
    article: "28، 30",
    types: ["currentLiability", "nonCurrentLiability", "equity"],
  },
  accruedExpenses: { label: "مصروفات مستحقة", article: "25، 29", types: ["currentLiability"] },
  employeePayable: {
    label: "مستحقات موظفين",
    article: "22، 25، 29",
    types: ["currentLiability"],
  },
  taxPayable: {
    label: "التزامات ضريبية مستحقة",
    article: "22، 25، 29",
    types: ["currentLiability", "nonCurrentLiability"],
  },
  zakatProvision: {
    label: "مخصص أو التزام زكوي",
    article: "23، 24، 63",
    types: ["currentLiability", "nonCurrentLiability"],
  },
  declaredDividends: {
    label: "أرباح معلنة واجبة التوزيع",
    article: "36",
    types: ["currentLiability"],
  },
  otherCurrentLiability: {
    label: "التزام متداول آخر يحتاج فحص الإضافة",
    article: "22، 25، 29",
    types: ["currentLiability"],
  },
  otherNonCurrentLiability: {
    label: "التزام غير متداول آخر يحتاج فحص الإضافة",
    article: "22، 25، 29",
    types: ["nonCurrentLiability"],
  },
  eosProvision: {
    label: "مخصص مكافأة نهاية الخدمة",
    article: "24، 29",
    types: ["nonCurrentLiability"],
  },
  leaveProvision: {
    label: "مخصص إجازات نظامية",
    article: "24، 29",
    types: ["currentLiability", "nonCurrentLiability"],
  },
  generalProvision: {
    label: "مخصص عام",
    article: "24",
    types: ["currentLiability", "nonCurrentLiability"],
  },
  contractLiability: {
    label: "التزام عقد",
    article: "29",
    types: ["currentLiability", "nonCurrentLiability"],
  },
  leaseLiability: {
    label: "التزام عقد إيجار",
    article: "29",
    types: ["currentLiability", "nonCurrentLiability"],
  },
  deferredTaxLiability: {
    label: "التزام ضريبي مؤجل",
    article: "29",
    types: ["nonCurrentLiability"],
  },
  capital: { label: "رأس المال", article: "23، 28", types: ["equity"] },
  retainedEarnings: { label: "أرباح مبقاة أو تحت التوزيع", article: "36–38", types: ["equity"] },
  statutoryReserve: { label: "احتياطي نظامي أو آخر", article: "23، 38", types: ["equity"] },
  treasuryShares: { label: "أسهم خزينة", article: "40، 41", types: ["equity"] },
  unrealizedGains: { label: "أرباح محققة أو غير محققة", article: "38", types: ["equity"] },
  carriedLoss: { label: "خسائر مرحلة", article: "39", types: ["equity"] },
  salesRevenue: { label: "إيرادات مبيعات أو نشاط", article: "59، 60", types: ["revenue"] },
  otherRevenue: { label: "إيرادات أخرى", article: "59، 60، 64", types: ["revenue"] },
  costOfSales: { label: "تكلفة المبيعات", article: "61–64", types: ["cogs"] },
  sellingExpense: { label: "مصروفات بيع وتسويق", article: "61–64", types: ["selling"] },
  adminExpense: { label: "مصروفات عمومية وإدارية", article: "61–65", types: ["admin"] },
  financeCost: { label: "تكاليف تمويل", article: "61–64", types: ["other"] },
  incomeTaxExpense: { label: "مصروف ضريبة الدخل", article: "23، 63", types: ["other"] },
  zakatExpense: { label: "مصروف الزكاة", article: "23، 63", types: ["zakat"] },
} as const;

export type ZakatAccountClassification = keyof typeof ZAKAT_ACCOUNT_CLASSIFICATIONS;

export function zakatClassificationsForType(type: AccountType) {
  return Object.entries(ZAKAT_ACCOUNT_CLASSIFICATIONS).filter(
    ([key, classification]) =>
      key === "unclassified" || (classification.types as readonly AccountType[]).includes(type),
  ) as Array<
    [ZakatAccountClassification, (typeof ZAKAT_ACCOUNT_CLASSIFICATIONS)[ZakatAccountClassification]]
  >;
}

export function validZakatClassification(
  type: AccountType,
  classification: ZakatAccountClassification,
) {
  return (
    classification === "unclassified" ||
    (ZAKAT_ACCOUNT_CLASSIFICATIONS[classification].types as readonly AccountType[]).includes(type)
  );
}

const STATEMENT_ZAKAT_DEFAULTS: Partial<
  Record<StatementClassification, ZakatAccountClassification>
> = {
  cashOnHand: "cash",
  bankBalances: "cash",
  shortTermDeposits: "cash",
  restrictedCash: "cash",
  tradeReceivables: "tradeReceivable",
  accruedRevenue: "tradeReceivable",
  relatedPartyReceivables: "relatedPartyReceivable",
  governmentReceivables: "governmentReceivable",
  employeeReceivables: "otherReceivable",
  otherReceivables: "otherReceivable",
  allowanceExpectedCreditLosses: "receivableAllowance",
  commercialInventory: "inventoryForSale",
  rawMaterials: "inventoryForSale",
  workInProgress: "inventoryForSale",
  finishedGoods: "inventoryForSale",
  inventoryForUse: "inventoryForUse",
  prepayments: "prepayments",
  vatReceivable: "taxReceivable",
  otherCurrentAssets: "otherCurrentAsset",
  land: "fixedAssets",
  buildings: "fixedAssets",
  machineryEquipment: "fixedAssets",
  vehicles: "fixedAssets",
  furnitureFixtures: "fixedAssets",
  computers: "fixedAssets",
  accumulatedDepreciation: "fixedAssets",
  constructionInProgress: "fixedAssets",
  rightOfUseAssets: "rightOfUseAsset",
  investmentProperty: "investmentProperty",
  intangibleAssets: "intangibleAsset",
  localInvestments: "localInvestment",
  foreignInvestments: "foreignInvestment",
  fundInvestments: "fundInvestment",
  employeeHousing: "employeeHousingAsset",
  statutoryDeposits: "statutoryDeposit",
  deferredTaxAssets: "deferredTaxAsset",
  otherNonCurrentAssets: "otherNonCurrentAsset",
  tradePayables: "tradePayable",
  relatedPartyPayables: "relatedPartyPayable",
  accruedExpenses: "accruedExpenses",
  employeePayables: "employeePayable",
  customerAdvances: "contractLiability",
  currentContractLiabilities: "contractLiability",
  currentBankFinance: "bankFinanceCurrent",
  currentLeaseLiabilities: "leaseLiability",
  vatPayable: "taxPayable",
  zakatPayable: "zakatProvision",
  withholdingTaxPayable: "taxPayable",
  dividendsPayable: "declaredDividends",
  otherCurrentLiabilities: "otherCurrentLiability",
  nonCurrentBankFinance: "bankFinanceNonCurrent",
  nonCurrentRelatedPartyPayables: "relatedPartyPayable",
  nonCurrentLeaseLiabilities: "leaseLiability",
  endOfServiceProvision: "eosProvision",
  leaveProvision: "leaveProvision",
  nonCurrentContractLiabilities: "contractLiability",
  deferredTaxLiabilities: "deferredTaxLiability",
  otherNonCurrentLiabilities: "otherNonCurrentLiability",
  capital: "capital",
  additionalCapital: "capital",
  statutoryReserve: "statutoryReserve",
  otherReserves: "statutoryReserve",
  retainedEarnings: "retainedEarnings",
  accumulatedLosses: "carriedLoss",
  treasuryShares: "treasuryShares",
  revaluationReserve: "unrealizedGains",
  goodsRevenue: "salesRevenue",
  servicesRevenue: "salesRevenue",
  contractRevenue: "salesRevenue",
  rentalRevenue: "otherRevenue",
  otherOperatingRevenue: "otherRevenue",
  salesReturns: "salesRevenue",
  costOfGoods: "costOfSales",
  directMaterials: "costOfSales",
  directLabor: "costOfSales",
  subcontractCosts: "costOfSales",
  otherDirectCosts: "costOfSales",
  sellingMarketingExpenses: "sellingExpense",
  salariesExpenses: "adminExpense",
  rentExpenses: "adminExpense",
  professionalFees: "adminExpense",
  utilitiesExpenses: "adminExpense",
  maintenanceExpenses: "adminExpense",
  travelExpenses: "adminExpense",
  depreciationExpenses: "adminExpense",
  amortizationExpenses: "adminExpense",
  impairmentExpenses: "adminExpense",
  otherAdministrativeExpenses: "adminExpense",
  financeCosts: "financeCost",
  disposalGainLoss: "financeCost",
  otherExpenses: "financeCost",
  incomeTaxExpense: "incomeTaxExpense",
  zakatExpense: "zakatExpense",
};

export function recommendedZakatClassification(
  statementClass: StatementClassification,
): ZakatAccountClassification {
  return STATEMENT_ZAKAT_DEFAULTS[statementClass] ?? "unclassified";
}

export interface Account {
  id: string;
  /** رقم الحساب كما ورد في ميزان المراجعة، دون إعادة ترقيم تلقائية. */
  code?: string;
  name: string;
  type: AccountType;
  debit: string;
  credit: string;
  /** أرصدة الفترة المقارنة، وتظل صفراً إذا لم يرفق المستخدم ميزاناً مقارناً. */
  priorDebit?: string;
  priorCredit?: string;
  /** رصيد أول الفترة لحسابات حقوق الملكية، ويستخدم في قائمة التغيرات فقط. */
  openingBalance?: string;
  statementClass?: StatementClassification;
  noteClass?: NoteClassification;
  cashFlowClass?: CashFlowClassification;
  taxClass?: TaxClassification;
  counterpartyClass?: CounterpartyClassification;
  holdingPurpose?: HoldingPurpose;
  mappingConfidence?: MappingConfidence;
  mappingSource?: MappingSource;
  /** تقسيم اختياري لرصيد الحساب على أكثر من بند عرض أو معالجة. */
  allocations?: AccountAllocation[];
  zakatClass?: ZakatAccountClassification;
  zakatFlag?: boolean; // علامة أولية للمراجعة، لا تحدد المعالجة النظامية وحدها
  /** نوع الحساب ترك فارغاً في ملف الاستيراد؛ يُعرض فارغاً حتى يحدده المستخدم. */
  typeMissing?: boolean;
  /** التصنيف الضريبي ترك فارغاً في ملف الاستيراد؛ يُعرض فارغاً حتى يحدده المستخدم. */
  taxMissing?: boolean;
}

export interface AccountAllocation {
  id: string;
  label: string;
  statementClass: StatementClassification;
  amount: string;
  priorAmount: string;
  noteClass: NoteClassification;
  cashFlowClass: CashFlowClassification;
  taxClass: TaxClassification;
  counterpartyClass: CounterpartyClassification;
  holdingPurpose: HoldingPurpose;
  zakatClass: ZakatAccountClassification;
}

export interface AccountClassificationDefaults {
  type: AccountType;
  statementClass: StatementClassification;
  noteClass: NoteClassification;
  cashFlowClass: CashFlowClassification;
  taxClass: TaxClassification;
  counterpartyClass: CounterpartyClassification;
  holdingPurpose: HoldingPurpose;
  mappingConfidence: MappingConfidence;
  mappingSource: MappingSource;
}

export function classificationDefaults(
  statementClass: StatementClassification,
  mappingSource: MappingSource = "inferred",
): AccountClassificationDefaults {
  const definition = STATEMENT_CLASSIFICATIONS[statementClass];
  return {
    type: definition.accountType,
    statementClass,
    noteClass: definition.noteClass,
    cashFlowClass: definition.cashFlowClass,
    taxClass: definition.taxClass,
    counterpartyClass: definition.counterpartyClass,
    holdingPurpose: definition.holdingPurpose,
    mappingConfidence:
      mappingSource === "manual" || mappingSource === "default" ? "confirmed" : "inferred",
    mappingSource,
  };
}

/** يكمل أبعاد التصنيف للحسابات القديمة دون تغيير الأرصدة أو الاسم الأصلي. */
export function normalizeAccountClassification(account: Account): Account {
  const statementClass = resolveStatementClassification(
    account.statementClass,
    account.name,
    account.type,
  );
  const defaults = classificationDefaults(statementClass, account.mappingSource ?? "inferred");
  const normalized: Account = {
    ...account,
    code: account.code ?? "",
    priorDebit: account.priorDebit ?? "0.00",
    priorCredit: account.priorCredit ?? "0.00",
    statementClass,
    noteClass: account.noteClass ?? defaults.noteClass,
    cashFlowClass: account.cashFlowClass ?? defaults.cashFlowClass,
    taxClass: account.taxClass ?? defaults.taxClass,
    counterpartyClass: account.counterpartyClass ?? defaults.counterpartyClass,
    holdingPurpose: account.holdingPurpose ?? defaults.holdingPurpose,
    mappingConfidence: account.mappingConfidence ?? defaults.mappingConfidence,
    mappingSource: account.mappingSource ?? defaults.mappingSource,
  };
  if (account.allocations)
    normalized.allocations = account.allocations.map((allocation) =>
      normalizeAccountAllocation(allocation),
    );
  return normalized;
}

export type AccountClassificationFamily = "asset" | "liability" | "equity" | "revenue" | "expense";

export function accountClassificationFamily(type: AccountType): AccountClassificationFamily {
  if (isAssetType(type)) return "asset";
  if (isLiabilityType(type)) return "liability";
  if (type === "equity") return "equity";
  if (type === "revenue") return "revenue";
  return "expense";
}

export function statementClassificationsForFamily(type: AccountType) {
  const family = accountClassificationFamily(type);
  return (
    Object.entries(STATEMENT_CLASSIFICATIONS) as Array<
      [StatementClassification, (typeof STATEMENT_CLASSIFICATIONS)[StatementClassification]]
    >
  ).filter(([, definition]) => accountClassificationFamily(definition.accountType) === family);
}

export function naturalAccountBalance(account: Account, prior = false) {
  if (isAssetType(account.type) || isExpenseType(account.type))
    return prior ? priorDebitBalance(account) : debitBalance(account);
  return prior ? priorCreditBalance(account) : creditBalance(account);
}

export function normalizeAccountAllocation(allocation: AccountAllocation): AccountAllocation {
  const defaults = classificationDefaults(allocation.statementClass, "manual");
  return {
    ...allocation,
    label: allocation.label ?? "",
    amount: allocation.amount ?? "0.00",
    priorAmount: allocation.priorAmount ?? "0.00",
    noteClass: allocation.noteClass ?? defaults.noteClass,
    cashFlowClass: allocation.cashFlowClass ?? defaults.cashFlowClass,
    taxClass: allocation.taxClass ?? defaults.taxClass,
    counterpartyClass: allocation.counterpartyClass ?? defaults.counterpartyClass,
    holdingPurpose: allocation.holdingPurpose ?? defaults.holdingPurpose,
    zakatClass: allocation.zakatClass ?? recommendedZakatClassification(allocation.statementClass),
  };
}

export function createAccountAllocation(
  statementClass: StatementClassification,
  amount = "0.00",
  priorAmount = "0.00",
  label = "",
): AccountAllocation {
  const defaults = classificationDefaults(statementClass, "manual");
  return {
    id: uid(),
    label,
    statementClass,
    amount,
    priorAmount,
    noteClass: defaults.noteClass,
    cashFlowClass: defaults.cashFlowClass,
    taxClass: defaults.taxClass,
    counterpartyClass: defaults.counterpartyClass,
    holdingPurpose: defaults.holdingPurpose,
    zakatClass: recommendedZakatClassification(statementClass),
  };
}

export function accountAllocationTotals(account: Account) {
  const allocations = account.allocations ?? [];
  const allocatedAmount = allocations.reduce(
    (total, allocation) => total + parseAmount(allocation.amount),
    0,
  );
  const allocatedPriorAmount = allocations.reduce(
    (total, allocation) => total + parseAmount(allocation.priorAmount),
    0,
  );
  const accountAmount = naturalAccountBalance(account);
  const accountPriorAmount = naturalAccountBalance(account, true);
  return {
    accountAmount,
    accountPriorAmount,
    allocatedAmount,
    allocatedPriorAmount,
    variance: accountAmount - allocatedAmount,
    priorVariance: accountPriorAmount - allocatedPriorAmount,
    balanced:
      allocations.length > 0 &&
      isZero(accountAmount - allocatedAmount) &&
      isZero(accountPriorAmount - allocatedPriorAmount),
  };
}

export interface CompanyProfile {
  name: string;
  crNumber: string;
  vatNumber: string;
  fiscalYear: string;
  periodStart: string;
  periodEnd: string;
  logo: string; // data URL
}

export const DEFAULT_COMPANY: CompanyProfile = {
  name: "شركة قوائم للتجارة والمقاولات",
  crNumber: "1010123456",
  vatNumber: "300012345600003",
  fiscalYear: "2025",
  periodStart: "2025-01-01",
  periodEnd: "2025-12-31",
  logo: "",
};

export const uid = () => Math.random().toString(36).slice(2, 10);

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "currentAsset", label: "أصول متداولة" },
  { value: "nonCurrentAsset", label: "أصول غير متداولة" },
  { value: "currentLiability", label: "التزامات متداولة" },
  { value: "nonCurrentLiability", label: "التزامات غير متداولة" },
  { value: "equity", label: "حقوق ملكية" },
  { value: "revenue", label: "إيرادات" },
  { value: "cogs", label: "تكلفة الإيرادات" },
  { value: "selling", label: "مصاريف بيع وتسويق" },
  { value: "admin", label: "مصاريف إدارية وعمومية" },
  { value: "other", label: "مصروفات أخرى وتمويلية" },
  { value: "zakat", label: "مصروف الزكاة" },
];

export const TYPE_LABEL: Record<AccountType, string> = {
  currentAsset: "أصول متداولة",
  nonCurrentAsset: "أصول غير متداولة",
  currentLiability: "التزامات متداولة",
  nonCurrentLiability: "التزامات غير متداولة",
  equity: "حقوق ملكية",
  revenue: "إيرادات",
  cogs: "تكلفة الإيرادات",
  selling: "مصاريف بيع وتسويق",
  admin: "مصاريف إدارية وعمومية",
  other: "مصروفات أخرى وتمويلية",
  zakat: "مصروف الزكاة",
};

/** ألوان مميزة لكل نوع حساب (شارات ميزان المراجعة والقوائم) */
export const TYPE_BADGE: Record<AccountType, string> = {
  currentAsset: "bg-green-100 text-green-700 ring-1 ring-green-200",
  nonCurrentAsset: "bg-emerald-600/15 text-emerald-800 ring-1 ring-emerald-300",
  currentLiability: "bg-orange-100 text-orange-700 ring-1 ring-orange-200",
  nonCurrentLiability: "bg-amber-500/20 text-amber-800 ring-1 ring-amber-300",
  equity: "bg-purple-100 text-purple-700 ring-1 ring-purple-200",
  revenue: "bg-blue-100 text-blue-700 ring-1 ring-blue-200",
  cogs: "bg-red-100 text-red-700 ring-1 ring-red-200",
  selling: "bg-pink-100 text-pink-700 ring-1 ring-pink-200",
  admin: "bg-rose-200/70 text-rose-800 ring-1 ring-rose-300",
  other: "bg-red-200/60 text-red-800 ring-1 ring-red-300",
  zakat: "bg-slate-200 text-slate-700 ring-1 ring-slate-300",
};

/** لون خفيف لخلفية صف الحساب حسب نوعه */
export const TYPE_ROW: Record<AccountType, string> = {
  currentAsset: "bg-green-50/60",
  nonCurrentAsset: "bg-emerald-50/70",
  currentLiability: "bg-orange-50/60",
  nonCurrentLiability: "bg-amber-50/70",
  equity: "bg-purple-50/60",
  revenue: "bg-blue-50/60",
  cogs: "bg-red-50/60",
  selling: "bg-pink-50/60",
  admin: "bg-rose-50/70",
  other: "bg-red-50/40",
  zakat: "bg-slate-100/70",
};

export const ASSET_TYPES: AccountType[] = ["currentAsset", "nonCurrentAsset"];
export const LIABILITY_TYPES: AccountType[] = ["currentLiability", "nonCurrentLiability"];
export const EXPENSE_TYPES: AccountType[] = ["cogs", "selling", "admin", "other", "zakat"];
export const isAssetType = (t: AccountType) => ASSET_TYPES.includes(t);
export const isLiabilityType = (t: AccountType) => LIABILITY_TYPES.includes(t);
export const isExpenseType = (t: AccountType) => EXPENSE_TYPES.includes(t);

const DEFAULT_ACCOUNT_ROWS: Account[] = [
  {
    id: uid(),
    code: "111020",
    name: "النقدية وما في حكمها",
    type: "currentAsset",
    debit: "148,000.00",
    credit: "0.00",
    statementClass: "bankBalances",
    zakatClass: "cash",
  },
  {
    id: uid(),
    code: "112010",
    name: "الذمم المدينة",
    type: "currentAsset",
    debit: "212,000.00",
    credit: "0.00",
    statementClass: "tradeReceivables",
    zakatClass: "tradeReceivable",
  },
  {
    id: uid(),
    code: "113010",
    name: "المخزون",
    type: "currentAsset",
    debit: "96,000.00",
    credit: "0.00",
    statementClass: "commercialInventory",
    zakatClass: "inventoryForSale",
  },
  {
    id: uid(),
    code: "121030",
    name: "الممتلكات والآلات والمعدات (صافي)",
    type: "nonCurrentAsset",
    debit: "310,000.00",
    credit: "0.00",
    statementClass: "machineryEquipment",
    zakatClass: "fixedAssets",
  },
  {
    id: uid(),
    code: "125010",
    name: "الأصول غير الملموسة",
    type: "nonCurrentAsset",
    debit: "60,000.00",
    credit: "0.00",
    statementClass: "intangibleAssets",
    zakatClass: "intangibleAsset",
  },
  {
    id: uid(),
    code: "211010",
    name: "الذمم الدائنة",
    type: "currentLiability",
    debit: "0.00",
    credit: "134,000.00",
    statementClass: "tradePayables",
    zakatClass: "tradePayable",
  },
  {
    id: uid(),
    code: "212010",
    name: "مصروفات مستحقة",
    type: "currentLiability",
    debit: "0.00",
    credit: "46,000.00",
    statementClass: "accruedExpenses",
    zakatClass: "accruedExpenses",
  },
  {
    id: uid(),
    code: "215020",
    name: "مخصص الزكاة",
    type: "currentLiability",
    debit: "0.00",
    credit: "18,000.00",
    statementClass: "zakatPayable",
    zakatClass: "generalProvision",
  },
  {
    id: uid(),
    code: "221010",
    name: "قروض طويلة الأجل",
    type: "nonCurrentLiability",
    debit: "0.00",
    credit: "220,000.00",
    statementClass: "nonCurrentBankFinance",
    zakatClass: "bankFinanceNonCurrent",
  },
  {
    id: uid(),
    code: "311010",
    name: "رأس المال المدفوع",
    type: "equity",
    debit: "0.00",
    credit: "300,000.00",
    openingBalance: "300,000.00",
    statementClass: "capital",
    zakatClass: "capital",
  },
  {
    id: uid(),
    code: "313010",
    name: "الأرباح المبقاة",
    type: "equity",
    debit: "0.00",
    credit: "72,000.00",
    openingBalance: "66,000.00",
    statementClass: "retainedEarnings",
    zakatClass: "retainedEarnings",
  },
  {
    id: uid(),
    code: "312010",
    name: "الاحتياطي النظامي",
    type: "equity",
    debit: "0.00",
    credit: "30,000.00",
    openingBalance: "30,000.00",
    statementClass: "statutoryReserve",
    zakatClass: "statutoryReserve",
  },
  {
    id: uid(),
    code: "411010",
    name: "إيرادات المبيعات",
    type: "revenue",
    debit: "0.00",
    credit: "640,000.00",
    statementClass: "goodsRevenue",
    zakatClass: "salesRevenue",
  },
  {
    id: uid(),
    code: "419010",
    name: "إيرادات أخرى",
    type: "revenue",
    debit: "0.00",
    credit: "24,000.00",
    statementClass: "otherOperatingRevenue",
    zakatClass: "otherRevenue",
  },
  {
    id: uid(),
    code: "511010",
    name: "تكلفة المبيعات",
    type: "cogs",
    debit: "352,000.00",
    credit: "0.00",
    statementClass: "costOfGoods",
    zakatClass: "costOfSales",
  },
  {
    id: uid(),
    code: "611010",
    name: "مصروفات بيع وتسويق",
    type: "selling",
    debit: "84,000.00",
    credit: "0.00",
    statementClass: "sellingMarketingExpenses",
    zakatClass: "sellingExpense",
  },
  {
    id: uid(),
    code: "629990",
    name: "مصروفات عمومية وإدارية",
    type: "admin",
    debit: "108,000.00",
    credit: "0.00",
    statementClass: "otherAdministrativeExpenses",
    zakatClass: "adminExpense",
  },
  {
    id: uid(),
    code: "622010",
    name: "مصروف الإهلاك",
    type: "admin",
    debit: "72,000.00",
    credit: "0.00",
    statementClass: "depreciationExpenses",
    zakatClass: "adminExpense",
  },
  {
    id: uid(),
    code: "631010",
    name: "أعباء تمويلية",
    type: "other",
    debit: "24,000.00",
    credit: "0.00",
    statementClass: "financeCosts",
    zakatClass: "financeCost",
  },
  {
    id: uid(),
    code: "641010",
    name: "مصروف الزكاة",
    type: "zakat",
    debit: "18,000.00",
    credit: "0.00",
    statementClass: "zakatExpense",
    zakatClass: "zakatExpense",
  },
];

export const DEFAULT_ACCOUNTS: Account[] = DEFAULT_ACCOUNT_ROWS.map((account, index) =>
  normalizeAccountClassification({
    ...account,
    id: `default-${account.code || index + 1}`,
    mappingSource: "default",
    mappingConfidence: "confirmed",
  }),
);

/**
 * دليل الحسابات المرجعي الكامل المستخدم في القوالب والمخرجات.
 * لا يمثل أرصدة فعلية، ولا يحفظ داخل مشروع المستخدم إلا إذا استورده بنفسه.
 */
export const FULL_DEFAULT_ACCOUNT_TEMPLATE: Account[] = (
  Object.entries(STATEMENT_CLASSIFICATIONS) as Array<
    [StatementClassification, (typeof STATEMENT_CLASSIFICATIONS)[StatementClassification]]
  >
)
  .sort(([, left], [, right]) => left.order - right.order)
  .map(([statementClass, definition]) => ({
    id: `statement-template-${statementClass}`,
    code: definition.code,
    name: definition.label,
    debit: "0.00",
    credit: "0.00",
    priorDebit: "0.00",
    priorCredit: "0.00",
    ...(definition.accountType === "equity" ? { openingBalance: "0.00" } : {}),
    ...classificationDefaults(statementClass, "default"),
    zakatClass: recommendedZakatClassification(statementClass),
    zakatFlag: false,
  }));

/**
 * يبني نموذج التصدير الكامل دون التأثير في دفاتر المستخدم.
 * كل تصنيف مالي غير مستخدم يضاف كحساب مرجعي صفري، بينما تبقى الحسابات
 * الفعلية وقيمها كما أدخلها المستخدم. يرتب الناتج وفق تسلسل الدليل المرجعي.
 */
export function completeStatementAccounts(accounts: Account[]): Account[] {
  const normalizedAccounts = accounts.map(normalizeAccountClassification);
  const byClassification = new Map<StatementClassification, Account[]>();
  normalizedAccounts.forEach((account) => {
    const statementClass = account.statementClass!;
    byClassification.set(statementClass, [
      ...(byClassification.get(statementClass) ?? []),
      account,
    ]);
  });

  return FULL_DEFAULT_ACCOUNT_TEMPLATE.flatMap((template) => {
    const actual = byClassification.get(template.statementClass!);
    return actual?.length ? actual : [{ ...template }];
  });
}

export interface ClassificationReviewSummary {
  total: number;
  ready: number;
  confirmed: number;
  inferred: number;
  reviewRequired: number;
  unclassifiedZakat: number;
  allocationIssues: number;
  ruleMatched: number;
}

/** أسباب بقاء الحساب في قائمة استثناءات التصنيف قبل اعتماد القوائم. */
export function accountClassificationIssues(account: Account): string[] {
  const normalized = normalizeAccountClassification(account);
  const issues: string[] = [];
  if (account.typeMissing) issues.push("نوع الحساب غير محدد");
  if (account.taxMissing) issues.push("التصنيف الضريبي غير محدد");
  if (normalized.mappingConfidence === "reviewRequired") issues.push("الربط المالي يحتاج مراجعة");
  else if (normalized.mappingConfidence === "inferred")
    issues.push(
      normalized.mappingSource === "rule"
        ? "الربط من قاعدة محفوظة ولم يؤكد"
        : "الربط مقترح آلياً ولم يؤكد",
    );
  const zakatClass =
    account.zakatClass ?? recommendedZakatClassification(normalized.statementClass!);
  if (zakatClass === "unclassified" || !validZakatClassification(account.type, zakatClass))
    issues.push("التصنيف الزكوي غير مكتمل");
  if (account.allocations?.length && !accountAllocationTotals(account).balanced)
    issues.push("توزيع الرصيد غير متطابق");
  return issues;
}

export function classificationReviewSummary(accounts: Account[]): ClassificationReviewSummary {
  const normalized = accounts.map(normalizeAccountClassification);
  return {
    total: accounts.length,
    ready: accounts.filter((account) => accountClassificationIssues(account).length === 0).length,
    confirmed: normalized.filter((account) => account.mappingConfidence === "confirmed").length,
    inferred: normalized.filter((account) => account.mappingConfidence === "inferred").length,
    reviewRequired: normalized.filter((account) => account.mappingConfidence === "reviewRequired")
      .length,
    unclassifiedZakat: accounts.filter((account) => {
      const normalizedAccount = normalizeAccountClassification(account);
      return (
        (account.zakatClass ??
          recommendedZakatClassification(normalizedAccount.statementClass!)) === "unclassified"
      );
    }).length,
    allocationIssues: accounts.filter(
      (account) => account.allocations?.length && !accountAllocationTotals(account).balanced,
    ).length,
    ruleMatched: normalized.filter((account) => account.mappingSource === "rule").length,
  };
}

/** يعيد تطبيق محرك الاقتراح على اسم الحساب ونوعه دون المساس بأرصدة الحساب أو توزيعاته. */
export function suggestAccountClassification(account: Account): Account {
  const statementClass = inferStatementClassification(account.name, account.type);
  const fallback = inferStatementClassification("", account.type);
  return {
    ...account,
    ...classificationDefaults(statementClass, "inferred"),
    mappingConfidence: statementClass === fallback ? "reviewRequired" : "inferred",
    zakatClass: recommendedZakatClassification(statementClass),
  };
}

/** يطبق بنداً مالياً محدداً وجميع أبعاده التابعة على حساب واحد. */
export function applyAccountStatementClassification(
  account: Account,
  statementClass: StatementClassification,
): Account {
  if (!validStatementClassification(account.type, statementClass))
    throw new Error(`التصنيف المالي غير متوافق مع الحساب «${account.name}»`);
  return {
    ...account,
    ...classificationDefaults(statementClass, "manual"),
    zakatClass: recommendedZakatClassification(statementClass),
  };
}

/** يثبت أن المختص راجع الربط الحالي، مع إبقاء أي استثناء زكوي ظاهراً بصورة مستقلة. */
export function confirmAccountClassification(account: Account): Account {
  return {
    ...normalizeAccountClassification(account),
    mappingSource: "manual",
    mappingConfidence: "confirmed",
  };
}

export function parseAmount(raw: string): number {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return 0;
  if (/^[-−.]$/.test(trimmed)) return 0;
  const normalized = trimmed
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/٬/g, ",")
    .replace(/٫/g, ".")
    .replace(/−/g, "-");
  const neg = /^\(.*\)$/.test(normalized) || /^-/.test(normalized);
  const body = (
    normalized.startsWith("(") ? normalized.slice(1, -1) : normalized.replace(/^-/, "")
  ).replace(/^\$/, "");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/.test(body))
    throw new Error(`مبلغ غير صالح: ${raw}`);
  const n = Number(body.replace(/,/g, ""));
  if (!Number.isFinite(n)) throw new Error(`مبلغ غير صالح: ${raw}`);
  return neg ? -n : n;
}

export function fmt(n: number): string {
  const abs = Math.abs(n);
  const s = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return n < 0 ? `(${s})` : s;
}

const EPS = 0.005;
export const isZero = (n: number) => Math.abs(n) < EPS;

/** الرصيد بالطبيعة المدينة */
export const debitBalance = (a: Account) => parseAmount(a.debit) - parseAmount(a.credit);
/** الرصيد بالطبيعة الدائنة */
export const creditBalance = (a: Account) => parseAmount(a.credit) - parseAmount(a.debit);
/** الرصيد المقارن بالطبيعة المدينة */
export const priorDebitBalance = (a: Account) =>
  parseAmount(a.priorDebit ?? "0.00") - parseAmount(a.priorCredit ?? "0.00");
/** الرصيد المقارن بالطبيعة الدائنة */
export const priorCreditBalance = (a: Account) =>
  parseAmount(a.priorCredit ?? "0.00") - parseAmount(a.priorDebit ?? "0.00");

export interface AccountPresentationSlice {
  id: string;
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  statementClass: StatementClassification;
  noteClass: NoteClassification;
  cashFlowClass: CashFlowClassification;
  taxClass: TaxClassification;
  counterpartyClass: CounterpartyClassification;
  holdingPurpose: HoldingPurpose;
  zakatClass: ZakatAccountClassification;
  amount: number;
  priorAmount: number;
  isRemainder: boolean;
}

/**
 * يحول كل حساب إلى شرائح عرض. إذا كان التوزيع الجاري غير مكتمل أثناء التحرير
 * يبقى الفرق مؤقتاً على التصنيف الأساسي حتى لا تختل القوائم، بينما يمنع تحقق
 * المشروع التصدير النهائي إلى أن يصبح الفرق صفراً.
 */
export function accountPresentationSlices(accounts: Account[]): AccountPresentationSlice[] {
  return accounts.map(normalizeAccountClassification).flatMap((account) => {
    const primaryDefaults = classificationDefaults(account.statementClass!, "manual");
    const primary = {
      accountId: account.id,
      code: account.code ?? "",
      name: account.name,
      type: primaryDefaults.type,
      statementClass: account.statementClass!,
      noteClass: account.noteClass ?? primaryDefaults.noteClass,
      cashFlowClass: account.cashFlowClass ?? primaryDefaults.cashFlowClass,
      taxClass: account.taxClass ?? primaryDefaults.taxClass,
      counterpartyClass: account.counterpartyClass ?? primaryDefaults.counterpartyClass,
      holdingPurpose: account.holdingPurpose ?? primaryDefaults.holdingPurpose,
      zakatClass: account.zakatClass ?? recommendedZakatClassification(account.statementClass!),
    };
    if (!account.allocations?.length)
      return [
        {
          id: `${account.id}-primary`,
          ...primary,
          amount: naturalAccountBalance(account),
          priorAmount: naturalAccountBalance(account, true),
          isRemainder: false,
        },
      ];

    const slices: AccountPresentationSlice[] = account.allocations.map((raw, index) => {
      const allocation = normalizeAccountAllocation(raw);
      const defaults = classificationDefaults(allocation.statementClass, "manual");
      return {
        id: allocation.id || `${account.id}-allocation-${index}`,
        accountId: account.id,
        code: account.code ?? "",
        name: allocation.label ? `${account.name} — ${allocation.label}` : account.name,
        type: defaults.type,
        statementClass: allocation.statementClass,
        noteClass: allocation.noteClass,
        cashFlowClass: allocation.cashFlowClass,
        taxClass: allocation.taxClass,
        counterpartyClass: allocation.counterpartyClass,
        holdingPurpose: allocation.holdingPurpose,
        zakatClass: allocation.zakatClass,
        amount: parseAmount(allocation.amount),
        priorAmount: parseAmount(allocation.priorAmount),
        isRemainder: false,
      };
    });
    const totals = accountAllocationTotals(account);
    if (!isZero(totals.variance) || !isZero(totals.priorVariance))
      slices.push({
        id: `${account.id}-unallocated`,
        ...primary,
        name: `${account.name} — فرق غير موزع`,
        amount: totals.variance,
        priorAmount: totals.priorVariance,
        isRemainder: true,
      });
    return slices;
  });
}

export interface TrialBalanceTotals {
  totalDebit: number;
  totalCredit: number;
  variance: number;
  balanced: boolean;
  totalPriorDebit: number;
  totalPriorCredit: number;
  priorVariance: number;
  priorBalanced: boolean;
}

export function trialBalanceTotals(accounts: Account[]): TrialBalanceTotals {
  const totalDebit = accounts.reduce((s, a) => s + parseAmount(a.debit), 0);
  const totalCredit = accounts.reduce((s, a) => s + parseAmount(a.credit), 0);
  const variance = totalDebit - totalCredit;
  const totalPriorDebit = accounts.reduce(
    (sum, account) => sum + parseAmount(account.priorDebit ?? "0.00"),
    0,
  );
  const totalPriorCredit = accounts.reduce(
    (sum, account) => sum + parseAmount(account.priorCredit ?? "0.00"),
    0,
  );
  const priorVariance = totalPriorDebit - totalPriorCredit;
  return {
    totalDebit,
    totalCredit,
    variance,
    balanced: isZero(variance),
    totalPriorDebit,
    totalPriorCredit,
    priorVariance,
    priorBalanced: isZero(priorVariance),
  };
}

export interface StatementLine {
  id: string;
  name: string;
  amount: number;
  priorAmount: number;
  level1: string;
  level2: string;
  noteClass: NoteClassification;
}

export interface IncomeStatement {
  revenues: StatementLine[];
  cogs: StatementLine[];
  selling: StatementLine[];
  admin: StatementLine[];
  other: StatementLine[];
  zakat: StatementLine[];
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  totalSelling: number;
  totalAdmin: number;
  totalOperatingExpenses: number;
  operatingProfit: number;
  totalOther: number;
  totalZakat: number;
  totalExpense: number;
  netIncomeBeforeZakat: number;
  netIncome: number;
  grossMargin: number;
  operatingMargin: number;
  netMargin: number;
}

const linesOf = (accounts: Account[], type: AccountType, _credit = false): StatementLine[] => {
  const presentationLines = STATEMENT_PRESENTATION_LINES.filter(
    (line) => line.accountType === type,
  );
  const slices = accountPresentationSlices(accounts).filter((slice) => slice.type === type);
  return presentationLines.map((line) => {
    const matched = slices.filter((slice) => {
      const definition = STATEMENT_CLASSIFICATIONS[slice.statementClass];
      return definition.lineCode === line.id;
    });
    return {
      id: line.id,
      name: line.name,
      amount: matched.reduce((total, slice) => total + slice.amount, 0),
      priorAmount: matched.reduce((total, slice) => total + slice.priorAmount, 0),
      level1: line.level1,
      level2: line.level2,
      noteClass: line.noteClass,
    };
  });
};

const sum = (ls: StatementLine[]) => ls.reduce((s, l) => s + l.amount, 0);

export function incomeStatement(accounts: Account[]): IncomeStatement {
  const revenues = linesOf(accounts, "revenue", true);
  const cogs = linesOf(accounts, "cogs");
  const selling = linesOf(accounts, "selling");
  const admin = linesOf(accounts, "admin");
  const other = linesOf(accounts, "other");
  const zakat = linesOf(accounts, "zakat");

  const totalRevenue = sum(revenues);
  const totalCogs = sum(cogs);
  const grossProfit = totalRevenue - totalCogs;
  const totalSelling = sum(selling);
  const totalAdmin = sum(admin);
  const totalOperatingExpenses = totalSelling + totalAdmin;
  const operatingProfit = grossProfit - totalOperatingExpenses;
  const totalOther = sum(other);
  const totalZakat = sum(zakat);
  const netIncomeBeforeZakat = operatingProfit - totalOther;
  const netIncome = netIncomeBeforeZakat - totalZakat;
  const pct = (n: number) => (totalRevenue ? n / totalRevenue : 0);

  return {
    revenues,
    cogs,
    selling,
    admin,
    other,
    zakat,
    totalRevenue,
    totalCogs,
    grossProfit,
    totalSelling,
    totalAdmin,
    totalOperatingExpenses,
    operatingProfit,
    totalOther,
    totalZakat,
    totalExpense: totalCogs + totalOperatingExpenses + totalOther + totalZakat,
    netIncomeBeforeZakat,
    netIncome,
    grossMargin: pct(grossProfit),
    operatingMargin: pct(operatingProfit),
    netMargin: pct(netIncome),
  };
}

export interface BalanceSheet {
  assets: StatementLine[];
  liabilities: StatementLine[];
  equity: StatementLine[];
  currentAssets: StatementLine[];
  nonCurrentAssets: StatementLine[];
  currentLiabilities: StatementLine[];
  nonCurrentLiabilities: StatementLine[];
  netIncome: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalCurrentAssets: number;
  totalNonCurrentAssets: number;
  totalCurrentLiabilities: number;
  totalNonCurrentLiabilities: number;
  variance: number;
  balanced: boolean;
  priorNetIncome: number;
  priorTotalAssets: number;
  priorTotalLiabilities: number;
  priorTotalEquity: number;
  priorTotalCurrentAssets: number;
  priorTotalNonCurrentAssets: number;
  priorTotalCurrentLiabilities: number;
  priorTotalNonCurrentLiabilities: number;
  priorVariance: number;
  priorBalanced: boolean;
}

export const RETAINED_PATTERN = /(الأرباح المبقاة|أرباح مبقاة|retained)/i;

export function balanceSheet(accounts: Account[]): BalanceSheet {
  const income = incomeStatement(accounts);
  const { netIncome } = income;
  const priorTotal = (lines: StatementLine[]) =>
    lines.reduce((total, line) => total + line.priorAmount, 0);
  const priorNetIncome =
    priorTotal(income.revenues) -
    priorTotal([
      ...income.cogs,
      ...income.selling,
      ...income.admin,
      ...income.other,
      ...income.zakat,
    ]);
  const currentAssets = linesOf(accounts, "currentAsset");
  const nonCurrentAssets = linesOf(accounts, "nonCurrentAsset");
  const currentLiabilities = linesOf(accounts, "currentLiability", true);
  const nonCurrentLiabilities = linesOf(accounts, "nonCurrentLiability", true);
  const assets = [...currentAssets, ...nonCurrentAssets];
  const liabilities = [...currentLiabilities, ...nonCurrentLiabilities];

  const equity: StatementLine[] = linesOf(accounts, "equity", true);
  const retainedIndex = equity.findIndex((line) => line.id === "SOFP.E.RETAINED");
  const netLine = {
    id: "net-income",
    name:
      retainedIndex >= 0
        ? "صافي ربح (خسارة) الفترة — مرحّل من قائمة الدخل"
        : "الأرباح المبقاة — صافي ربح (خسارة) الفترة",
    amount: netIncome,
    priorAmount: priorNetIncome,
    level1: "حقوق الملكية",
    level2: "نتيجة الفترة",
    noteClass: "equity" as const,
  };
  if (retainedIndex >= 0) equity.splice(retainedIndex + 1, 0, netLine);
  else equity.push(netLine);

  const totalAssets = sum(assets);
  const totalLiabilities = sum(liabilities);
  const totalEquity = sum(equity);
  const variance = totalAssets - (totalLiabilities + totalEquity);
  const priorTotalAssets = priorTotal(assets);
  const priorTotalLiabilities = priorTotal(liabilities);
  const priorTotalEquity = priorTotal(equity);
  const priorVariance = priorTotalAssets - (priorTotalLiabilities + priorTotalEquity);
  return {
    assets,
    liabilities,
    equity,
    currentAssets,
    nonCurrentAssets,
    currentLiabilities,
    nonCurrentLiabilities,
    netIncome,
    totalAssets,
    totalLiabilities,
    totalEquity,
    totalCurrentAssets: sum(currentAssets),
    totalNonCurrentAssets: sum(nonCurrentAssets),
    totalCurrentLiabilities: sum(currentLiabilities),
    totalNonCurrentLiabilities: sum(nonCurrentLiabilities),
    variance,
    balanced: isZero(variance),
    priorNetIncome,
    priorTotalAssets,
    priorTotalLiabilities,
    priorTotalEquity,
    priorTotalCurrentAssets: priorTotal(currentAssets),
    priorTotalNonCurrentAssets: priorTotal(nonCurrentAssets),
    priorTotalCurrentLiabilities: priorTotal(currentLiabilities),
    priorTotalNonCurrentLiabilities: priorTotal(nonCurrentLiabilities),
    priorVariance,
    priorBalanced: isZero(priorVariance),
  };
}

/** Closing provision is not necessarily the current expense: opening balances and payments matter. */
export function zakatFinancialLinkage(accounts: Account[]) {
  const income = incomeStatement(accounts);
  const balance = balanceSheet(accounts);
  const provisions = accountPresentationSlices(accounts).filter((slice) => slice.statementClass === "zakatPayable" && !slice.isRemainder);
  const provision = provisions.reduce((total, slice) => total + slice.amount, 0);
  const priorProvision = provisions.reduce((total, slice) => total + slice.priorAmount, 0);
  return {
    netIncomeAfterZakat: income.netIncome,
    equityBeforeCurrentProfit: balance.totalEquity - income.netIncome,
    equityIncludingCurrentProfit: balance.totalEquity,
    expense: income.totalZakat,
    provision,
    priorProvision,
    provisionMovement: provision - priorProvision,
    unreconciledMovement: priorProvision + income.totalZakat - provision,
    hasProvision: provisions.length > 0,
  };
}

export interface EquityChangeLine {
  id: string;
  name: string;
  openingBalance: number;
  movement: number;
  closingBalance: number;
}

/** قائمة التغيرات في حقوق الملكية المتصالحة مع قائمة المركز المالي. */
export function equityChangesStatement(accounts: Account[]) {
  const income = incomeStatement(accounts);
  const position = balanceSheet(accounts);
  const lines: EquityChangeLine[] = accounts
    .filter((account) => account.type === "equity")
    .map((account) => {
      const openingBalance = parseAmount(account.openingBalance ?? "0.00");
      const closingBalance = creditBalance(account);
      return {
        id: account.id,
        name: account.name,
        openingBalance,
        movement: closingBalance - openingBalance,
        closingBalance,
      };
    });
  lines.push({
    id: "net-income-change",
    name: "صافي ربح (خسارة) الفترة",
    openingBalance: 0,
    movement: income.netIncome,
    closingBalance: income.netIncome,
  });
  const total = (
    key: keyof Pick<EquityChangeLine, "openingBalance" | "movement" | "closingBalance">,
  ) => lines.reduce((sum, line) => sum + line[key], 0);
  const totalOpening = total("openingBalance");
  const totalMovement = total("movement");
  const totalClosing = total("closingBalance");
  const priorPeriodClosing = position.priorTotalEquity;
  const currentFinancialPosition = position.totalEquity;
  const openingPriorVariance = totalOpening - priorPeriodClosing;
  const closingPositionVariance = totalClosing - currentFinancialPosition;
  return {
    lines,
    totalOpening,
    totalMovement,
    totalClosing,
    priorPeriodClosing,
    currentFinancialPosition,
    openingPriorVariance,
    closingPositionVariance,
    openingReconciled: isZero(openingPriorVariance),
    closingReconciled: isZero(closingPositionVariance),
    balanced: isZero(openingPriorVariance) && isZero(closingPositionVariance),
  };
}

export interface CashFlowLine {
  id: string;
  name: string;
  amount: number;
}

export const CASH_FLOW_ADJUSTMENT_CATEGORIES = {
  nonCash: "تسوية بند غير نقدي",
  operating: "تسوية نشاط تشغيلي",
  investing: "تدفق نشاط استثماري",
  financing: "تدفق نشاط تمويلي",
} as const;

export type CashFlowAdjustmentCategory = keyof typeof CASH_FLOW_ADJUSTMENT_CATEGORIES;

export interface CashFlowAdjustment {
  id: string;
  category: CashFlowAdjustmentCategory;
  description: string;
  /** موجب للتدفق الداخل أو الإضافة، وسالب للتدفق الخارج أو العكس. */
  amount: string;
  evidence: string;
  reviewed: boolean;
}

export function createCashFlowAdjustment(
  category: CashFlowAdjustmentCategory = "investing",
): CashFlowAdjustment {
  return {
    id: uid(),
    category,
    description: "",
    amount: "0.00",
    evidence: "",
    reviewed: false,
  };
}

export interface CashFlowStatement {
  netIncome: number;
  nonCashAdjustments: CashFlowLine[];
  workingCapitalChanges: CashFlowLine[];
  investingActivities: CashFlowLine[];
  financingActivities: CashFlowLine[];
  totalNonCashAdjustments: number;
  totalWorkingCapitalChanges: number;
  netOperatingCashFlow: number;
  netInvestingCashFlow: number;
  netFinancingCashFlow: number;
  netCashChange: number;
  cashAtBeginning: number;
  cashAtEnd: number;
  actualCashChange: number;
  reconciliationVariance: number;
  hasComparativeData: boolean;
  balanced: boolean;
  issues: string[];
}

const BALANCE_SHEET_TYPES: AccountType[] = [
  "currentAsset",
  "nonCurrentAsset",
  "currentLiability",
  "nonCurrentLiability",
  "equity",
];

function cashMovement(slice: AccountPresentationSlice) {
  if (isAssetType(slice.type)) return slice.priorAmount - slice.amount;
  if (isLiabilityType(slice.type) || slice.type === "equity")
    return slice.amount - slice.priorAmount;
  if (isExpenseType(slice.type)) return slice.amount;
  return -slice.amount;
}

function cashFlowCategoryLines(
  slices: AccountPresentationSlice[],
  cashFlowClass: CashFlowClassification,
  accountTypes: AccountType[],
): CashFlowLine[] {
  const presentationLines = STATEMENT_PRESENTATION_LINES.filter((line) => {
    if (!accountTypes.includes(line.accountType)) return false;
    return Object.values(STATEMENT_CLASSIFICATIONS).some(
      (definition) =>
        definition.lineCode === line.id &&
        definition.cashFlowClass === cashFlowClass &&
        accountTypes.includes(definition.accountType),
    );
  });
  return presentationLines.map((line) => ({
    id: `cash-flow-${cashFlowClass}-${line.id}`,
    name: line.name,
    amount: slices
      .filter((slice) => {
        const definition = STATEMENT_CLASSIFICATIONS[slice.statementClass];
        return (
          definition.lineCode === line.id &&
          slice.cashFlowClass === cashFlowClass &&
          accountTypes.includes(slice.type)
        );
      })
      .reduce((total, slice) => total + cashMovement(slice), 0),
  }));
}

/**
 * قائمة تدفقات نقدية أولية بالطريقة غير المباشرة. تعتمد على ميزاني مراجعة
 * حالي ومقارن وتصنيف التدفق لكل حساب، وتبقى مسودة إلى أن يتصالح صافي الحركة
 * مع النقد وما في حكمه وتراجع الحركات غير النقدية والاستبعادات.
 */
export function cashFlowStatement(
  accounts: Account[],
  adjustments: CashFlowAdjustment[] = [],
): CashFlowStatement {
  const normalized = accounts.map(normalizeAccountClassification);
  const slices = accountPresentationSlices(normalized);
  const income = incomeStatement(normalized);
  const manualLines = (category: CashFlowAdjustmentCategory): CashFlowLine[] =>
    adjustments
      .filter((adjustment) => adjustment.category === category)
      .map((adjustment) => ({
        id: `cash-flow-adjustment-${adjustment.id}`,
        name: adjustment.description || "تسوية يدوية غير مسماة",
        amount: parseAmount(adjustment.amount),
      }));
  const nonCashAdjustments = [
    ...cashFlowCategoryLines(slices, "nonCash", EXPENSE_TYPES),
    ...manualLines("nonCash"),
  ];
  const workingCapitalChanges = [
    ...cashFlowCategoryLines(slices, "operating", BALANCE_SHEET_TYPES),
    ...manualLines("operating"),
  ];
  const investingActivities = [
    ...cashFlowCategoryLines(slices, "investing", BALANCE_SHEET_TYPES),
    ...manualLines("investing"),
  ];
  const financingActivities = [
    ...cashFlowCategoryLines(slices, "financing", BALANCE_SHEET_TYPES),
    ...manualLines("financing"),
  ];
  const total = (lines: CashFlowLine[]) => lines.reduce((sum, line) => sum + line.amount, 0);
  const totalNonCashAdjustments = total(nonCashAdjustments);
  const totalWorkingCapitalChanges = total(workingCapitalChanges);
  const netOperatingCashFlow =
    income.netIncome + totalNonCashAdjustments + totalWorkingCapitalChanges;
  const netInvestingCashFlow = total(investingActivities);
  const netFinancingCashFlow = total(financingActivities);
  const netCashChange = netOperatingCashFlow + netInvestingCashFlow + netFinancingCashFlow;
  const cashAccounts = slices.filter((slice) => slice.cashFlowClass === "cashEquivalent");
  const cashAtBeginning = cashAccounts.reduce((sum, slice) => sum + slice.priorAmount, 0);
  const cashAtEnd = cashAccounts.reduce((sum, slice) => sum + slice.amount, 0);
  const actualCashChange = cashAtEnd - cashAtBeginning;
  const reconciliationVariance = actualCashChange - netCashChange;
  const hasComparativeData = normalized.some(
    (account) =>
      !isZero(parseAmount(account.priorDebit ?? "0.00")) ||
      !isZero(parseAmount(account.priorCredit ?? "0.00")),
  );
  const issues: string[] = [];
  if (!hasComparativeData)
    issues.push("لا توجد أرصدة مقارنة غير صفرية؛ لا يمكن اعتماد قائمة التدفقات النقدية");
  const reviewRequired = normalized.filter(
    (account) => account.mappingConfidence === "reviewRequired",
  );
  if (reviewRequired.length)
    issues.push(
      `يلزم مراجعة تصنيف التدفق للحسابات: ${reviewRequired.map((account) => account.name).join("، ")}`,
    );
  adjustments.forEach((adjustment, index) => {
    if (!adjustment.description.trim()) issues.push(`تسوية التدفق ${index + 1}: الوصف مطلوب`);
    if (!adjustment.evidence.trim()) issues.push(`تسوية التدفق ${index + 1}: مرجع المستند مطلوب`);
    if (!adjustment.reviewed) issues.push(`تسوية التدفق ${index + 1}: لم يراجعها المختص`);
  });
  if (!isZero(reconciliationVariance))
    issues.push(
      `صافي التدفقات لا يتصالح مع حركة النقد بفارق ${fmt(reconciliationVariance)} ر.س؛ راجع الحركات غير النقدية وعمليات شراء/استبعاد الأصول والتمويلات`,
    );
  return {
    netIncome: income.netIncome,
    nonCashAdjustments,
    workingCapitalChanges,
    investingActivities,
    financingActivities,
    totalNonCashAdjustments,
    totalWorkingCapitalChanges,
    netOperatingCashFlow,
    netInvestingCashFlow,
    netFinancingCashFlow,
    netCashChange,
    cashAtBeginning,
    cashAtEnd,
    actualCashChange,
    reconciliationVariance,
    hasComparativeData,
    balanced: hasComparativeData && isZero(reconciliationVariance) && issues.length === 0,
    issues,
  };
}

/* ---------------- استيراد ميزان المراجعة ---------------- */

const TYPE_ALIASES: { re: RegExp; type: AccountType }[] = [
  { re: /(مصروف الزكاة|zakat expense)/i, type: "zakat" },
  { re: /(تكلفة|تكاليف|cogs|cost of)/i, type: "cogs" },
  { re: /(بيع|تسويق|selling|marketing)/i, type: "selling" },
  { re: /(إدار|اداري|عمومي|g&a|admin|general)/i, type: "admin" },
  { re: /(إيراد|ايراد|مبيعات|revenue|sales|income)/i, type: "revenue" },
  { re: /(حقوق|رأس المال|راس المال|احتياطي|equity|capital)/i, type: "equity" },
  {
    re: /(قرض طويل|قروض طويلة|التزام غير متداول|non.?current liabilit|long.?term loan)/i,
    type: "nonCurrentLiability",
  },
  { re: /(التزام|مطلوب|دائن|قرض|liabilit|payable|loan)/i, type: "currentLiability" },
  {
    re: /(أصل ثابت|أصول غير متداولة|ممتلكات|أصول غير ملموسة|non.?current asset|fixed asset)/i,
    type: "nonCurrentAsset",
  },
  { re: /(أصل|اصول|أصول|مدين|نقد|مخزون|asset|cash)/i, type: "currentAsset" },
  { re: /(مصروف|مصاريف|expense|تمويل|finance)/i, type: "other" },
];

/** الفئات العامة للميزان المبسط */
const GENERIC_TYPES: Record<string, AccountType> = {
  أصول: "currentAsset",
  اصول: "currentAsset",
  الأصول: "currentAsset",
  التزامات: "currentLiability",
  الالتزامات: "currentLiability",
  خصوم: "currentLiability",
  "حقوق ملكية": "equity",
  "حقوق الملكية": "equity",
  إيرادات: "revenue",
  ايرادات: "revenue",
  الإيرادات: "revenue",
  مصروفات: "admin",
  المصروفات: "admin",
  مصاريف: "admin",
};

function normalizeType(raw: unknown): AccountType {
  const s = String(raw ?? "").trim();
  if (!s) throw new Error("نوع الحساب مطلوب");
  const exact = ACCOUNT_TYPES.find((t) => t.value === s || t.label === s);
  if (exact) return exact.value;
  const generic = GENERIC_TYPES[s];
  if (generic) return generic;
  const taxonomyMatch = (
    Object.values(STATEMENT_CLASSIFICATIONS) as Array<
      (typeof STATEMENT_CLASSIFICATIONS)[StatementClassification]
    >
  )
    .filter((definition) => definition.keywords.source !== ".*")
    .sort((left, right) => right.keywords.source.length - left.keywords.source.length)
    .find((definition) => definition.keywords.test(s));
  if (taxonomyMatch) return taxonomyMatch.accountType;
  for (const a of TYPE_ALIASES) if (a.re.test(s)) return a.type;
  throw new Error(`نوع الحساب غير معروف: ${s}`);
}

function inferZakatClassification(name: string, type: AccountType): ZakatAccountClassification {
  const aliases: Array<[RegExp, ZakatAccountClassification]> = [
    [
      /(طرف ذي علاقة|أطراف ذات علاقة|شريك).*(مدين|مستحق)|ذمم مدينة.*(طرف|شريك)/i,
      "relatedPartyReceivable",
    ],
    [
      /(طرف ذي علاقة|أطراف ذات علاقة|شريك).*(دائن|مستحق)|ذمم دائنة.*(طرف|شريك)/i,
      "relatedPartyPayable",
    ],
    [/(حكوم|جهة حكومية).*(مدين|مستحق)|مستحقات حكومية/i, "governmentReceivable"],
    [/(مخزون|بضاعة).*(بيع|تجاري)|بضاعة آخر المدة/i, "inventoryForSale"],
    [/(قطع غيار|مواد).*(استخدام|غير معدة للبيع)/i, "inventoryForUse"],
    [/(مواد خام).*(لا تدخل|غير داخلة)/i, "rawMaterialsNotFinal"],
    [/(تمويل|قرض).*(بنك|مصرف).*(متداول|قصير)/i, "bankFinanceCurrent"],
    [/(تمويل|قرض).*(بنك|مصرف|طويل)/i, "bankFinanceNonCurrent"],
    [/(ذمم دائنة|مورد)/i, "tradePayable"],
    [/(ذمم مدينة|عميل)/i, "tradeReceivable"],
    [/(نقد|بنك|صندوق)/i, "cash"],
    [/(ممتلكات|آلات|معدات|أصل ثابت)/i, "fixedAssets"],
    [/(غير ملموس|شهرة|برنامج)/i, "intangibleAsset"],
    [/(رأس المال|راس المال)/i, "capital"],
    [/(أرباح مبقاة|مرحلة)/i, type === "equity" ? "retainedEarnings" : "unclassified"],
  ];
  const match = aliases.find(([pattern]) => pattern.test(name))?.[1] ?? "unclassified";
  return validZakatClassification(type, match) ? match : "unclassified";
}

function normalizeZakatClassification(
  raw: unknown,
  name: string,
  type: AccountType,
  statementClass?: StatementClassification,
): ZakatAccountClassification {
  const text = String(raw ?? "").trim();
  if (!text) {
    const recommended = statementClass
      ? recommendedZakatClassification(statementClass)
      : "unclassified";
    return recommended !== "unclassified" && validZakatClassification(type, recommended)
      ? recommended
      : inferZakatClassification(name, type);
  }
  const match = (
    Object.entries(ZAKAT_ACCOUNT_CLASSIFICATIONS) as Array<
      [
        ZakatAccountClassification,
        (typeof ZAKAT_ACCOUNT_CLASSIFICATIONS)[ZakatAccountClassification],
      ]
    >
  ).find(([key, value]) => key === text || value.label === text)?.[0];
  if (!match || !validZakatClassification(type, match))
    throw new Error(`التصنيف الزكوي غير متوافق مع الحساب «${name}»: ${text}`);
  return match;
}

function normalizeStatementClassificationValue(
  raw: unknown,
  name: string,
  type: AccountType,
): StatementClassification {
  const text = String(raw ?? "").trim();
  if (!text) return inferStatementClassification(name, type);
  const match = (
    Object.entries(STATEMENT_CLASSIFICATIONS) as Array<
      [StatementClassification, (typeof STATEMENT_CLASSIFICATIONS)[StatementClassification]]
    >
  ).find(
    ([key, definition]) =>
      key === text ||
      definition.code === text ||
      definition.label === text ||
      statementClassificationPath(key) === text,
  )?.[0];
  if (!match || !validStatementClassification(type, match))
    throw new Error(`التصنيف المالي غير متوافق مع الحساب «${name}»: ${text}`);
  return match;
}

function normalizeAllocationStatementClassification(
  raw: unknown,
  account: Account,
): StatementClassification {
  const text = String(raw ?? "").trim();
  if (!text) return account.statementClass!;
  const match = (
    Object.entries(STATEMENT_CLASSIFICATIONS) as Array<
      [StatementClassification, (typeof STATEMENT_CLASSIFICATIONS)[StatementClassification]]
    >
  ).find(
    ([key, definition]) =>
      key === text ||
      definition.code === text ||
      definition.label === text ||
      statementClassificationPath(key) === text,
  )?.[0];
  if (
    !match ||
    accountClassificationFamily(STATEMENT_CLASSIFICATIONS[match].accountType) !==
      accountClassificationFamily(account.type)
  )
    throw new Error(`بند توزيع غير متوافق مع الحساب «${account.name}»: ${text}`);
  return match;
}

function normalizeEnumValue<T extends string>(
  raw: unknown,
  values: Record<T, string>,
  fallback: T,
  field: string,
  accountName: string,
): T {
  const text = String(raw ?? "").trim();
  if (!text) return fallback;
  const match = (Object.entries(values) as Array<[T, string]>).find(
    ([key, label]) => key === text || label === text,
  )?.[0];
  if (!match) throw new Error(`${field} غير معروف للحساب «${accountName}»: ${text}`);
  return match;
}

const pick = (row: Record<string, unknown>, keys: RegExp) => {
  const k = Object.keys(row).find((key) => keys.test(key.trim()));
  return k ? row[k] : undefined;
};

/** يقرأ ملف CSV أو Excel ويحوّله إلى حسابات ميزان المراجعة */
export async function parseTrialBalanceFile(file: File): Promise<Account[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", codepage: 65001 });
  const first = wb.SheetNames[0];
  if (!first) throw new Error("الملف لا يحتوي على أوراق عمل");
  const ws = wb.Sheets[first];
  if (!ws) throw new Error("تعذر قراءة ورقة العمل");
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: "",
  });

  const accounts: Account[] = [];
  for (const row of json) {
    const name = String(pick(row, /^(اسم الحساب|الحساب|اسم|account name|account|name|البيان)$/i) ?? pick(row, /(اسم|name|البيان)/i) ?? "").trim();
    if (!name) continue;
    const debit = parseAmount(
      String(pick(row, /^(مدين|مدين حالي|debit|current debit|dr)$/i) ?? "0"),
    );
    const credit = parseAmount(
      String(pick(row, /^(دائن|دائن حالي|credit|current credit|cr)$/i) ?? "0"),
    );
    const priorDebit = parseAmount(String(pick(row, /(مدين.*(مقارن|سابق)|prior debit)/i) ?? "0"));
    const priorCredit = parseAmount(String(pick(row, /(دائن.*(مقارن|سابق)|prior credit)/i) ?? "0"));
    if (!name && !debit && !credit) continue;
    if (/^(الإجمالي|الاجمالي|المجموع|total|الفرق)/i.test(name)) continue;
    const rawType = String(pick(row, /^(نوع الحساب|النوع|type|category)$/i) ?? "").trim();
    const typeMissing = !rawType;
    let type: AccountType;
    if (rawType) type = normalizeType(rawType);
    else {
      // يبقى فارغاً للمستخدم؛ القيمة الداخلية مؤقتة حتى يحدده من الميزان.
      try {
        type = normalizeType(name);
      } catch {
        type = debit >= credit ? "currentAsset" : "currentLiability";
      }
    }
    const rawStatementClass = pick(
      row,
      /(التصنيف المالي التفصيلي|بند القوائم|statement class|financial classification)/i,
    );
    const statementClass = normalizeStatementClassificationValue(rawStatementClass, name, type);
    const defaults = classificationDefaults(
      statementClass,
      String(rawStatementClass ?? "").trim() ? "imported" : "inferred",
    );
    const rawZakat = String(
      pick(row, /(التصنيف الزكوي|zakat class|zakat classification)/i) ?? "",
    ).trim();
    const zakatClass: ZakatAccountClassification = rawZakat
      ? normalizeZakatClassification(rawZakat, name, type, statementClass)
      : "unclassified";
    const taxMissing = !String(pick(row, /(التصنيف الضريبي|tax class)/i) ?? "").trim();
    const account: Account = {
      id: uid(),
      code: String(pick(row, /(رقم الحساب|كود الحساب|account code)/i) ?? "").trim(),
      name,
      type,
      debit: fmt(debit),
      credit: fmt(credit),
      priorDebit: fmt(priorDebit),
      priorCredit: fmt(priorCredit),
      ...(type === "equity"
        ? {
            openingBalance: fmt(
              parseAmount(
                String(
                  pick(row, /(رصيد.*(أول|اول).*(المدة|الفترة)|opening (balance|equity))/i) ?? "0",
                ),
              ),
            ),
          }
        : {}),
      statementClass,
      noteClass: normalizeEnumValue(
        pick(row, /(تصنيف الإيضاح|note class)/i),
        NOTE_CLASSIFICATIONS,
        defaults.noteClass!,
        "تصنيف الإيضاح",
        name,
      ),
      cashFlowClass: normalizeEnumValue(
        pick(row, /(تصنيف التدفق النقدي|cash.?flow class)/i),
        CASH_FLOW_CLASSIFICATIONS,
        defaults.cashFlowClass!,
        "تصنيف التدفق النقدي",
        name,
      ),
      taxClass: normalizeEnumValue(
        pick(row, /(التصنيف الضريبي|tax class)/i),
        TAX_CLASSIFICATIONS,
        defaults.taxClass!,
        "التصنيف الضريبي",
        name,
      ),
      counterpartyClass: normalizeEnumValue(
        pick(row, /(نوع الطرف المقابل|counterparty class)/i),
        COUNTERPARTY_CLASSIFICATIONS,
        defaults.counterpartyClass!,
        "نوع الطرف المقابل",
        name,
      ),
      holdingPurpose: normalizeEnumValue(
        pick(row, /(غرض الاحتفاظ|holding purpose)/i),
        HOLDING_PURPOSES,
        defaults.holdingPurpose!,
        "غرض الاحتفاظ",
        name,
      ),
      mappingConfidence:
        statementClass === inferStatementClassification("", type) &&
        !String(rawStatementClass ?? "").trim()
          ? "reviewRequired"
          : String(rawStatementClass ?? "").trim()
            ? "confirmed"
            : "inferred",
      mappingSource: String(rawStatementClass ?? "").trim() ? "imported" : "inferred",
      zakatClass,
      ...(typeMissing ? { typeMissing: true } : {}),
      ...(taxMissing ? { taxMissing: true } : {}),
    };
    accounts.push(account);
  }
  if (!accounts.length)
    throw new Error(
      "لم يتم العثور على حسابات. تأكد من وجود أعمدة: اسم الحساب، نوع الحساب، مدين، دائن",
    );

  const allocationSheetName = wb.SheetNames.find((name) => /توزيع|allocation/i.test(name));
  const allocationSheet = allocationSheetName ? wb.Sheets[allocationSheetName] : undefined;
  if (allocationSheet) {
    const allocationRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(allocationSheet, {
      defval: "",
    });
    for (const row of allocationRows) {
      const code = String(pick(row, /(رقم الحساب|كود الحساب|account code)/i) ?? "").trim();
      const accountName = String(
        pick(row, /^(اسم الحساب|الحساب|account|account name)$/i) ?? "",
      ).trim();
      if (!code && !accountName) continue;
      const candidates = accounts.filter(
        (account) => (code && account.code === code) || (!code && account.name === accountName),
      );
      if (candidates.length !== 1)
        throw new Error(
          `تعذر ربط توزيع الحساب «${code || accountName}» بحساب واحد في ميزان المراجعة`,
        );
      const account = candidates[0]!;
      const statementClass = normalizeAllocationStatementClassification(
        pick(
          row,
          /(التصنيف المالي التفصيلي|بند القوائم|statement class|financial classification)/i,
        ),
        account,
      );
      const defaults = classificationDefaults(statementClass, "imported");
      const targetType = defaults.type;
      const allocation: AccountAllocation = {
        id: uid(),
        label: String(pick(row, /(وصف الجزء|وصف التوزيع|allocation label|label)/i) ?? "").trim(),
        statementClass,
        amount: fmt(
          parseAmount(
            String(pick(row, /^(رصيد حالي|المبلغ الحالي|current amount|amount)$/i) ?? "0"),
          ),
        ),
        priorAmount: fmt(
          parseAmount(String(pick(row, /^(رصيد مقارن|المبلغ المقارن|prior amount)$/i) ?? "0")),
        ),
        noteClass: normalizeEnumValue(
          pick(row, /(تصنيف الإيضاح|note class)/i),
          NOTE_CLASSIFICATIONS,
          defaults.noteClass,
          "تصنيف الإيضاح",
          account.name,
        ),
        cashFlowClass: normalizeEnumValue(
          pick(row, /(تصنيف التدفق النقدي|cash.?flow class)/i),
          CASH_FLOW_CLASSIFICATIONS,
          defaults.cashFlowClass,
          "تصنيف التدفق النقدي",
          account.name,
        ),
        taxClass: normalizeEnumValue(
          pick(row, /(التصنيف الضريبي|tax class)/i),
          TAX_CLASSIFICATIONS,
          defaults.taxClass,
          "التصنيف الضريبي",
          account.name,
        ),
        counterpartyClass: normalizeEnumValue(
          pick(row, /(نوع الطرف المقابل|counterparty class)/i),
          COUNTERPARTY_CLASSIFICATIONS,
          defaults.counterpartyClass,
          "نوع الطرف المقابل",
          account.name,
        ),
        holdingPurpose: normalizeEnumValue(
          pick(row, /(غرض الاحتفاظ|holding purpose)/i),
          HOLDING_PURPOSES,
          defaults.holdingPurpose,
          "غرض الاحتفاظ",
          account.name,
        ),
        zakatClass: normalizeZakatClassification(
          pick(row, /(التصنيف الزكوي|zakat class|zakat classification)/i),
          account.name,
          targetType,
          statementClass,
        ),
      };
      account.allocations = [...(account.allocations ?? []), allocation];
    }
    accounts
      .filter((account) => account.allocations?.length)
      .forEach((account) => {
        const totals = accountAllocationTotals(account);
        if (!totals.balanced)
          throw new Error(
            `توزيعات الحساب «${account.name}» لا تطابق رصيده: فرق الحالي ${fmt(totals.variance)} وفرق المقارن ${fmt(totals.priorVariance)}`,
          );
      });
  }
  return accounts;
}

/** قالب استيراد كامل يغطي جميع التصنيفات المالية بأرصدة صفرية */
export type TrialBalanceMode = "simple" | "detailed";

/** قالب مبسط للمنشآت الصغيرة: خمس فئات رئيسية فقط، وتُستنتج بقية التصنيفات آلياً عند الاستيراد */
function downloadSimpleImportTemplate() {
  const rows: Row[] = [
    ["رقم الحساب", "اسم الحساب", "نوع الحساب", "مدين حالي", "دائن حالي", "مدين مقارن", "دائن مقارن"],
    [1101, "النقدية بالصندوق والبنوك", "أصول متداولة", 120000, 0, 90000, 0],
    [1102, "الذمم المدينة", "أصول متداولة", 80000, 0, 70000, 0],
    [1103, "إيرادات مستحقة", "أصول متداولة", 15000, 0, 10000, 0],
    [1201, "الممتلكات والمعدات", "أصول غير متداولة", 150000, 0, 160000, 0],
    [2101, "الذمم الدائنة", "التزامات متداولة", 0, 60000, 0, 55000],
    [3101, "رأس المال", "حقوق ملكية", 0, 200000, 0, 200000],
    [4101, "إيرادات المبيعات", "إيرادات", 0, 400000, 0, 0],
    [5101, "تكلفة المبيعات", "تكلفة الإيرادات", 230000, 0, 0, 0],
    [5201, "مصروفات إدارية وعمومية", "مصاريف إدارية وعمومية", 65000, 0, 0, 0],
  ];
  const guide: Row[] = [
    ["أنواع الحساب المقبولة"],
    ...ACCOUNT_TYPES.map((t) => [t.label]),
    [""],
    ["يكفي أيضاً كتابة: أصول، التزامات، حقوق ملكية، إيرادات، مصروفات"],
  ];
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, sheetFrom(rows, [14, 34, 24, 16, 16, 16, 16]), "ميزان المراجعة");
  XLSX.utils.book_append_sheet(wb, sheetFrom(guide, [60]), "أنواع الحسابات");
  XLSX.writeFile(wb, "قالب-ميزان-مبسط.xlsx");
}

export function downloadImportTemplate(mode: TrialBalanceMode = "detailed") {
  if (mode === "simple") return downloadSimpleImportTemplate();
  const exampleRows: Row[] = [
    [
      "رقم الحساب",
      "اسم الحساب",
      "نوع الحساب",
      "التصنيف المالي التفصيلي",
      "تصنيف الإيضاح",
      "تصنيف التدفق النقدي",
      "التصنيف الضريبي",
      "نوع الطرف المقابل",
      "غرض الاحتفاظ",
      "التصنيف الزكوي",
      "مدين حالي",
      "دائن حالي",
      "مدين مقارن",
      "دائن مقارن",
    ],
    [
      111020,
      "البنك الأهلي — جاري",
      "أصول متداولة",
      "الحسابات البنكية",
      "النقد وما في حكمه",
      "نقد وما في حكمه",
      "لا يوجد تصنيف ضريبي مباشر",
      "بنك أو جهة تمويل",
      "للاستخدام في النشاط",
      "نقدية وما في حكمها",
      100000,
      0,
      85000,
      0,
    ],
    [
      113010,
      "مخزون بضائع",
      "أصول متداولة",
      "مخزون تجاري معد للبيع",
      "المخزون",
      "أنشطة تشغيلية",
      "لا يوجد تصنيف ضريبي مباشر",
      "مورد",
      "معد للبيع",
      "مخزون تجاري معد للبيع",
      150000,
      0,
      125000,
      0,
    ],
    [
      211020,
      "شركة شقيقة — رصيد دائن",
      "التزامات متداولة",
      "ذمم دائنة لأطراف ذات علاقة",
      "الأطراف ذات العلاقة",
      "أنشطة تشغيلية",
      "لا يوجد تصنيف ضريبي مباشر",
      "طرف ذو علاقة",
      "للاستخدام في النشاط",
      "ذمم دائنة لطرف ذي علاقة",
      0,
      80000,
      0,
      70000,
    ],
    [
      311010,
      "رأس المال المدفوع",
      "حقوق ملكية",
      "رأس المال",
      "حقوق الملكية",
      "أنشطة تمويلية",
      "لا يوجد تصنيف ضريبي مباشر",
      "مالك أو شريك",
      "لا ينطبق",
      "رأس المال",
      0,
      270000,
      0,
      270000,
    ],
    [
      411010,
      "إيرادات المبيعات",
      "إيرادات",
      "إيرادات بيع بضائع",
      "الإيرادات",
      "أنشطة تشغيلية",
      "ضريبة قيمة مضافة — مخرجات",
      "عميل",
      "معد للبيع",
      "إيرادات مبيعات أو نشاط",
      0,
      500000,
      0,
      440000,
    ],
    [
      511010,
      "تكلفة المبيعات",
      "تكلفة الإيرادات",
      "تكلفة البضاعة المباعة",
      "تكلفة الإيرادات",
      "أنشطة تشغيلية",
      "ضريبة قيمة مضافة — مدخلات",
      "مورد",
      "معد للبيع",
      "تكلفة المبيعات",
      300000,
      0,
      260000,
      0,
    ],
  ];
  const rows: Row[] = [
    [...exampleRows[0]!, "رصيد أول المدة للملكية"],
    ...FULL_DEFAULT_ACCOUNT_TEMPLATE.map((account) => {
      const normalized = normalizeAccountClassification(account);
      const definition = STATEMENT_CLASSIFICATIONS[normalized.statementClass!];
      const zakat = ZAKAT_ACCOUNT_CLASSIFICATIONS[account.zakatClass ?? "unclassified"];
      return [
        account.code ?? "",
        account.name,
        TYPE_LABEL[account.type],
        definition.label,
        NOTE_CLASSIFICATIONS[normalized.noteClass!],
        CASH_FLOW_CLASSIFICATIONS[normalized.cashFlowClass!],
        TAX_CLASSIFICATIONS[normalized.taxClass!],
        COUNTERPARTY_CLASSIFICATIONS[normalized.counterpartyClass!],
        HOLDING_PURPOSES[normalized.holdingPurpose!],
        zakat.label,
        0,
        0,
        0,
        0,
        account.type === "equity" ? 0 : "",
      ];
    }),
  ];
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(
    wb,
    sheetFrom(rows, [15, 34, 22, 40, 34, 24, 30, 22, 22, 36, 16, 16, 16, 16, 24]),
    "ميزان المراجعة",
  );
  XLSX.utils.book_append_sheet(
    wb,
    sheetFrom(exampleRows, [15, 34, 22, 40, 34, 24, 30, 22, 22, 36, 16, 16, 16, 16]),
    "مثال تعبئة",
  );
  const allocationTemplateRows: Row[] = [
    [
      "رقم الحساب",
      "اسم الحساب",
      "وصف الجزء",
      "بند القوائم",
      "رصيد حالي",
      "رصيد مقارن",
      "تصنيف الإيضاح",
      "تصنيف التدفق النقدي",
      "التصنيف الضريبي",
      "نوع الطرف المقابل",
      "غرض الاحتفاظ",
      "التصنيف الزكوي",
    ],
    [
      111020,
      "البنك الأهلي — جاري",
      "رصيد متاح",
      "الحسابات البنكية",
      80000,
      70000,
      "",
      "",
      "",
      "",
      "",
      "نقدية وما في حكمها",
    ],
    [
      111020,
      "البنك الأهلي — جاري",
      "وديعة نظامية طويلة الأجل",
      "ودائع نظامية",
      20000,
      15000,
      "",
      "",
      "",
      "",
      "",
      "وديعة نظامية",
    ],
  ];
  XLSX.utils.book_append_sheet(
    wb,
    sheetFrom(allocationTemplateRows, [15, 34, 28, 40, 16, 16, 30, 24, 28, 22, 22, 36]),
    "توزيعات الحسابات",
  );
  XLSX.writeFile(wb, "قالب-ميزان-المراجعة-الكامل.xlsx");
}

/* ---------------- تصدير Excel ---------------- */

type Row = (string | number)[];

function sheetFrom(rows: Row[], widths: number[]) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = widths.map((w) => ({ wch: w }));
  return ws;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function companyRows(c: CompanyProfile, title: string): Row[] {
  return [
    [c.name || "—"],
    [`السجل التجاري: ${c.crNumber || "—"} · الرقم الضريبي: ${c.vatNumber || "—"}`],
    [`${title} · الفترة من ${c.periodStart} إلى ${c.periodEnd}`],
    [""],
  ];
}

export function exportWorkbook(
  accounts: Account[],
  company: CompanyProfile,
  auditFingerprint: AuditFingerprint,
  notes: FinancialNote[] = [],
  zakatRows: ZakatWorkpaperRow[] = [],
  zakatProfile: ZakatProfile = DEFAULT_ZAKAT_PROFILE,
  zakatCertification: ZakatCertification = DEFAULT_ZAKAT_CERTIFICATION,
  cashFlowAdjustments: CashFlowAdjustment[] = [],
  noteDisclosures: NoteDisclosure[] = [],
  reportApproval: ReportApproval = DEFAULT_REPORT_APPROVAL,
  tbMode: TrialBalanceMode = "detailed",
) {
  const exportAccounts = completeStatementAccounts(accounts);
  const tb = trialBalanceTotals(accounts);
  const is = incomeStatement(accounts);
  const bs = balanceSheet(accounts);
  const equityChanges = equityChangesStatement(accounts);
  const cashFlow = cashFlowStatement(accounts, cashFlowAdjustments);
  const zakatPaper = zakatWorkpaper(company, accounts, zakatRows, zakatProfile, zakatCertification);
  const zakatReturnMapping = zakatReturnMappingReport(company, accounts, zakatPaper);
  const zakatEngineValidation = zakatEngineValidationReport();
  const prior = (lines: StatementLine[]) =>
    lines.reduce((total, line) => total + line.priorAmount, 0);
  const noteReferences = financialNoteReferenceMap(notes);
  const noteReference = (line: StatementLine) => noteReferences[line.noteClass] ?? "";

  const tbRows: Row[] = [
    ...companyRows(company, "ميزان المراجعة"),
    [
      "رقم الحساب",
      "اسم الحساب",
      "المستوى الأول",
      "المستوى الثاني",
      "بند القوائم",
      "التفصيل",
      "الإيضاح",
      "التدفق النقدي",
      "التصنيف الضريبي",
      "الطرف المقابل",
      "غرض الاحتفاظ",
      "التصنيف الزكوي",
      "المادة",
      "مدين حالي",
      "دائن حالي",
      "مدين مقارن",
      "دائن مقارن",
      "رصيد أول المدة للملكية",
      "ثقة الربط",
    ],
    ...exportAccounts.map((a) => [
      a.code ?? "",
      a.name,
      STATEMENT_CLASSIFICATIONS[resolveStatementClassification(a.statementClass, a.name, a.type)]
        .level1,
      STATEMENT_CLASSIFICATIONS[resolveStatementClassification(a.statementClass, a.name, a.type)]
        .level2,
      STATEMENT_CLASSIFICATIONS[resolveStatementClassification(a.statementClass, a.name, a.type)]
        .line,
      STATEMENT_CLASSIFICATIONS[resolveStatementClassification(a.statementClass, a.name, a.type)]
        .label,
      NOTE_CLASSIFICATIONS[normalizeAccountClassification(a).noteClass!],
      CASH_FLOW_CLASSIFICATIONS[normalizeAccountClassification(a).cashFlowClass!],
      a.taxMissing ? "" : TAX_CLASSIFICATIONS[normalizeAccountClassification(a).taxClass!],
      COUNTERPARTY_CLASSIFICATIONS[normalizeAccountClassification(a).counterpartyClass!],
      HOLDING_PURPOSES[normalizeAccountClassification(a).holdingPurpose!],
      ZAKAT_ACCOUNT_CLASSIFICATIONS[a.zakatClass ?? "unclassified"].label,
      ZAKAT_ACCOUNT_CLASSIFICATIONS[a.zakatClass ?? "unclassified"].article,
      r2(parseAmount(a.debit)),
      r2(parseAmount(a.credit)),
      r2(parseAmount(a.priorDebit ?? "0.00")),
      r2(parseAmount(a.priorCredit ?? "0.00")),
      a.type === "equity" ? r2(parseAmount(a.openingBalance ?? "0.00")) : "",
      MAPPING_CONFIDENCE_LEVELS[normalizeAccountClassification(a).mappingConfidence!],
    ]),
    [
      "",
      "الإجمالي",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      r2(tb.totalDebit),
      r2(tb.totalCredit),
      r2(tb.totalPriorDebit),
      r2(tb.totalPriorCredit),
      "",
      "",
    ],
    [
      "",
      "الفرق",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      r2(tb.variance),
      "",
      r2(tb.priorVariance),
      "",
      "",
      "",
    ],
  ];

  const mappingSummary = classificationReviewSummary(accounts);
  const classificationReviewRows: Row[] = [
    ...companyRows(company, "تقرير مراجعة تصنيف ميزان المراجعة"),
    ["إجمالي الحسابات", mappingSummary.total],
    ["جاهز للاعتماد", mappingSummary.ready],
    ["إجمالي الاستثناءات", mappingSummary.total - mappingSummary.ready],
    ["مقترح آلياً", mappingSummary.inferred],
    ["يحتاج مراجعة", mappingSummary.reviewRequired],
    ["غير مصنف زكوياً", mappingSummary.unclassifiedZakat],
    ["توزيع غير متطابق", mappingSummary.allocationIssues],
    [""],
    [
      "رقم الحساب",
      "اسم الحساب",
      "نوع الحساب",
      "المستوى الأول",
      "المستوى الثاني",
      "بند القوائم",
      "التفصيل",
      "التصنيف الزكوي",
      "المادة",
      "ثقة الربط",
      "مصدر الربط",
      "الحالة",
      "أسباب الاستثناء",
    ],
    ...accounts.map((account) => {
      const normalized = normalizeAccountClassification(account);
      const definition = STATEMENT_CLASSIFICATIONS[normalized.statementClass!];
      const zakatClass =
        account.zakatClass ?? recommendedZakatClassification(normalized.statementClass!);
      const issues = accountClassificationIssues(account);
      return [
        account.code ?? "",
        account.name,
        TYPE_LABEL[account.type],
        definition.level1,
        definition.level2,
        definition.line,
        definition.label,
        ZAKAT_ACCOUNT_CLASSIFICATIONS[zakatClass].label,
        ZAKAT_ACCOUNT_CLASSIFICATIONS[zakatClass].article,
        MAPPING_CONFIDENCE_LEVELS[normalized.mappingConfidence!],
        MAPPING_SOURCE_LABELS[normalized.mappingSource!],
        issues.length ? "استثناء يحتاج معالجة" : "جاهز للاعتماد",
        issues.join("؛ ") || "لا يوجد",
      ];
    }),
  ];

  const allocationRows: Row[] = [
    ...companyRows(company, "سجل توزيع أرصدة الحسابات"),
    [
      "رقم الحساب",
      "اسم الحساب",
      "وصف الجزء",
      "المستوى الأول",
      "المستوى الثاني",
      "بند القوائم",
      "التفصيل",
      "رصيد حالي",
      "رصيد مقارن",
      "الإيضاح",
      "التدفق النقدي",
      "التصنيف الضريبي",
      "الطرف المقابل",
      "غرض الاحتفاظ",
      "التصنيف الزكوي",
      "المادة",
      "حالة المطابقة",
    ],
    ...accounts.flatMap((account) => {
      const totals = accountAllocationTotals(account);
      return (account.allocations ?? []).map((rawAllocation) => {
        const allocation = normalizeAccountAllocation(rawAllocation);
        const definition = STATEMENT_CLASSIFICATIONS[allocation.statementClass];
        return [
          account.code ?? "",
          account.name,
          allocation.label,
          definition.level1,
          definition.level2,
          definition.line,
          definition.label,
          r2(parseAmount(allocation.amount)),
          r2(parseAmount(allocation.priorAmount)),
          NOTE_CLASSIFICATIONS[allocation.noteClass],
          CASH_FLOW_CLASSIFICATIONS[allocation.cashFlowClass],
          TAX_CLASSIFICATIONS[allocation.taxClass],
          COUNTERPARTY_CLASSIFICATIONS[allocation.counterpartyClass],
          HOLDING_PURPOSES[allocation.holdingPurpose],
          ZAKAT_ACCOUNT_CLASSIFICATIONS[allocation.zakatClass].label,
          ZAKAT_ACCOUNT_CLASSIFICATIONS[allocation.zakatClass].article,
          totals.balanced
            ? "متطابق"
            : `فرق الحالي ${r2(totals.variance)}؛ المقارن ${r2(totals.priorVariance)}`,
        ];
      });
    }),
  ];

  const isRows: Row[] = [
    ...companyRows(company, "قائمة الدخل"),
    ["البند", "إيضاح", "الفترة الحالية (ر.س)", "الفترة المقارنة (ر.س)"],
    ["الإيرادات", ""],
    ...is.revenues.map((l) => [l.name, noteReference(l), r2(l.amount), r2(l.priorAmount)]),
    ["إجمالي الإيرادات", "", r2(is.totalRevenue), r2(prior(is.revenues))],
    ["تكلفة الإيرادات", ""],
    ...is.cogs.map((l) => [l.name, noteReference(l), r2(-l.amount), r2(-l.priorAmount)]),
    ["إجمالي تكلفة الإيرادات", "", r2(-is.totalCogs), r2(-prior(is.cogs))],
    ["مجمل الربح", "", r2(is.grossProfit), r2(prior(is.revenues) - prior(is.cogs))],
    ["المصاريف التشغيلية", ""],
    ...is.selling.map((l) => [l.name, noteReference(l), r2(-l.amount), r2(-l.priorAmount)]),
    ...is.admin.map((l) => [l.name, noteReference(l), r2(-l.amount), r2(-l.priorAmount)]),
    [
      "إجمالي المصاريف التشغيلية",
      "",
      r2(-is.totalOperatingExpenses),
      r2(-prior([...is.selling, ...is.admin])),
    ],
    [
      "الربح التشغيلي",
      "",
      r2(is.operatingProfit),
      r2(prior(is.revenues) - prior(is.cogs) - prior([...is.selling, ...is.admin])),
    ],
    ["مصروفات أخرى وتمويلية", ""],
    ...is.other.map((l) => [l.name, noteReference(l), r2(-l.amount), r2(-l.priorAmount)]),
    [
      "صافي الربح (الخسارة) قبل الزكاة",
      "",
      r2(is.netIncomeBeforeZakat),
      r2(prior(is.revenues) - prior([...is.cogs, ...is.selling, ...is.admin, ...is.other])),
    ],
    ["مصروف الزكاة", ""],
    ...is.zakat.map((l) => [l.name, noteReference(l), r2(-l.amount), r2(-l.priorAmount)]),
    [
      "صافي الربح (الخسارة) بعد الزكاة",
      "",
      r2(is.netIncome),
      r2(
        prior(is.revenues) -
          prior([...is.cogs, ...is.selling, ...is.admin, ...is.other, ...is.zakat]),
      ),
    ],
  ];

  const bsRows: Row[] = [
    ...companyRows(company, "قائمة المركز المالي"),
    ["البند", "إيضاح", "الفترة الحالية (ر.س)", "الفترة المقارنة (ر.س)"],
    ["الأصول غير المتداولة", ""],
    ...bs.nonCurrentAssets.map((l) => [l.name, noteReference(l), r2(l.amount), r2(l.priorAmount)]),
    ["إجمالي الأصول غير المتداولة", "", r2(bs.totalNonCurrentAssets), r2(bs.priorTotalNonCurrentAssets)],
    ["الأصول المتداولة", ""],
    ...bs.currentAssets.map((l) => [l.name, noteReference(l), r2(l.amount), r2(l.priorAmount)]),
    ["إجمالي الأصول المتداولة", "", r2(bs.totalCurrentAssets), r2(bs.priorTotalCurrentAssets)],
    ["إجمالي الأصول", "", r2(bs.totalAssets), r2(bs.priorTotalAssets)],
    ["الالتزامات غير المتداولة", ""],
    ...bs.nonCurrentLiabilities.map((l) => [l.name, noteReference(l), r2(l.amount), r2(l.priorAmount)]),
    ["إجمالي الالتزامات غير المتداولة", "", r2(bs.totalNonCurrentLiabilities), r2(bs.priorTotalNonCurrentLiabilities)],
    ["الالتزامات المتداولة", ""],
    ...bs.currentLiabilities.map((l) => [l.name, noteReference(l), r2(l.amount), r2(l.priorAmount)]),
    ["إجمالي الالتزامات المتداولة", "", r2(bs.totalCurrentLiabilities), r2(bs.priorTotalCurrentLiabilities)],
    ["إجمالي الالتزامات", "", r2(bs.totalLiabilities), r2(bs.priorTotalLiabilities)],
    ["حقوق الملكية", ""],
    ...bs.equity.map((l) => [l.name, noteReference(l), r2(l.amount), r2(l.priorAmount)]),
    ["إجمالي حقوق الملكية", "", r2(bs.totalEquity), r2(bs.priorTotalEquity)],
    [
      "إجمالي الالتزامات وحقوق الملكية",
      "",
      r2(bs.totalLiabilities + bs.totalEquity),
      r2(bs.priorTotalLiabilities + bs.priorTotalEquity),
    ],
    ["الفرق", "", r2(bs.variance), r2(bs.priorVariance)],
  ];

  const equityRows: Row[] = [
    ...companyRows(company, "قائمة التغيرات في حقوق الملكية"),
    ["البند", "رصيد أول المدة", "الحركة خلال الفترة", "رصيد آخر المدة"],
    ...equityChanges.lines.map((line) => [
      line.name,
      r2(line.openingBalance),
      r2(line.movement),
      r2(line.closingBalance),
    ]),
    [
      "الإجمالي",
      r2(equityChanges.totalOpening),
      r2(equityChanges.totalMovement),
      r2(equityChanges.totalClosing),
    ],
    ["حقوق الملكية في نهاية الفترة المقارنة", r2(equityChanges.priorPeriodClosing), "", ""],
    ["فرق أول المدة عن نهاية المقارنة", r2(equityChanges.openingPriorVariance), "", ""],
    ["حقوق الملكية بحسب المركز المالي الحالي", "", "", r2(equityChanges.currentFinancialPosition)],
    ["فرق آخر المدة عن المركز المالي", "", "", r2(equityChanges.closingPositionVariance)],
  ];

  const cashFlowRows: Row[] = [
    ...companyRows(company, "قائمة التدفقات النقدية — الطريقة غير المباشرة"),
    ["البيان", "المبلغ (ر.س)"],
    ["الأنشطة التشغيلية", ""],
    ["صافي ربح (خسارة) الفترة", r2(cashFlow.netIncome)],
    ...cashFlow.nonCashAdjustments.map((line) => [line.name, r2(line.amount)]),
    ["إجمالي تسويات البنود غير النقدية", r2(cashFlow.totalNonCashAdjustments)],
    ...cashFlow.workingCapitalChanges.map((line) => [line.name, r2(line.amount)]),
    ["إجمالي التغيرات في رأس المال العامل", r2(cashFlow.totalWorkingCapitalChanges)],
    ["صافي النقد من الأنشطة التشغيلية", r2(cashFlow.netOperatingCashFlow)],
    ["الأنشطة الاستثمارية", ""],
    ...cashFlow.investingActivities.map((line) => [line.name, r2(line.amount)]),
    ["صافي النقد من الأنشطة الاستثمارية", r2(cashFlow.netInvestingCashFlow)],
    ["الأنشطة التمويلية", ""],
    ...cashFlow.financingActivities.map((line) => [line.name, r2(line.amount)]),
    ["صافي النقد من الأنشطة التمويلية", r2(cashFlow.netFinancingCashFlow)],
    ["صافي التغير في النقد وما في حكمه", r2(cashFlow.netCashChange)],
    ["النقد وما في حكمه أول الفترة", r2(cashFlow.cashAtBeginning)],
    ["النقد وما في حكمه آخر الفترة", r2(cashFlow.cashAtEnd)],
    ["فرق المطابقة", r2(cashFlow.reconciliationVariance)],
    ["حالة القائمة", cashFlow.balanced ? "متصالحة" : "مسودة تحتاج مراجعة"],
    ["ملاحظات الاعتماد", cashFlow.issues.join("؛ ") || "لا توجد ملاحظات"],
  ];

  const cashFlowAdjustmentRows: Row[] = [
    ...companyRows(company, "سجل تسويات التدفقات النقدية"),
    ["نوع التسوية", "البيان", "المبلغ (ر.س)", "مرجع المستند", "حالة المراجعة"],
    ...cashFlowAdjustments.map((adjustment) => [
      CASH_FLOW_ADJUSTMENT_CATEGORIES[adjustment.category],
      adjustment.description,
      r2(parseAmount(adjustment.amount)),
      adjustment.evidence,
      adjustment.reviewed ? "راجعه المختص" : "غير مراجع",
    ]),
  ];

  const zkRows: Row[] = [
    ...companyRows(
      company,
      zakatPaper.readiness.ready
        ? "ورقة عمل زكوية — اعتماد داخلي مكتمل"
        : "ورقة عمل زكوية — مسودة غير معتمدة",
    ),
    [
      "نطاق المكلف",
      [
        ZAKAT_PROFILE_LABELS[zakatProfile.method],
        ZAKAT_PROFILE_LABELS[zakatProfile.activity],
        ZAKAT_PROFILE_LABELS[zakatProfile.ownership],
        ZAKAT_PROFILE_LABELS[zakatProfile.filing],
        ZAKAT_PROFILE_LABELS[zakatProfile.yearBasis],
        ZAKAT_PROFILE_LABELS[zakatProfile.periodKind],
      ].join(" · "),
    ],
    ["حالة الاعتماد", zakatPaper.readiness.ready ? "مكتمل" : "غير مكتمل"],
    ["نسبة الملكية الخاضعة للزكاة", zakatPaper.ownershipAllocation.zakatPercent],
    ["نسبة الملكية الخاضعة لضريبة الدخل", zakatPaper.ownershipAllocation.incomeTaxPercent],
    ["مرجع الملكية", zakatPaper.ownershipAllocation.evidence || "—"],
    ["المراجع", zakatCertification.reviewerName || "—"],
    ["تاريخ المراجعة", zakatCertification.reviewedAt || "—"],
    ["الزكاة المستحقة", zakatPaper.zakatDue === null ? "غير معتمدة" : r2(zakatPaper.zakatDue)],
    ["صافي الربح/الخسارة الدفتري بعد الزكاة والضريبة", r2(zakatPaper.bookResult)],
    ["حقوق الملكية قبل نتيجة الفترة", r2(zakatPaper.equity - zakatPaper.bookResult)],
    ["حقوق الملكية شاملة صافي الربح بعد الزكاة", r2(zakatPaper.equity)],
    ["مصروف الزكاة المسجل", r2(zakatFinancialLinkage(accounts).expense)],
    ["مخصص الزكاة المسجل بالمركز المالي", r2(zakatFinancialLinkage(accounts).provision)],
    ["حركة المخصص غير المتصالحة مع المصروف (سداد أو تسويات تتطلب مراجعة)", r2(zakatFinancialLinkage(accounts).unreconciledMovement)],
    ["صافي تسويات نتيجة النشاط", r2(zakatPaper.profitAdjustment)],
    ["صافي الربح/الخسارة المعدل الأولي", r2(zakatPaper.adjustedResult)],
    [
      "الحد الأقصى الأولي لإضافة الالتزامات - المادة 25",
      r2(zakatPaper.liabilityAllocation.maximumLiabilityAddition),
    ],
    ["إضافات الالتزامات المدخلة", r2(zakatPaper.liabilityAllocation.enteredLiabilityAddition)],
    ["حسميات الأصول المتداولة", r2(zakatPaper.liabilityAllocation.currentAssetDeductions)],
    [
      "إضافة الالتزامات المتداولة التلقائية",
      r2(zakatPaper.liabilityAllocation.automaticCurrentLiabilityAddition),
    ],
    [
      "إضافات الالتزامات المقبولة في الحساب الأولي",
      r2(zakatPaper.liabilityAllocation.allowedLiabilityAddition),
    ],
    ["الوعاء قبل الحدين", r2(zakatPaper.baseLimits.calculatedBase)],
    ["الأصول غير المحسومة", r2(zakatPaper.baseLimits.nonDeductedAssets)],
    ["الوعاء البديل للحد الأدنى - المادة 27", r2(zakatPaper.baseLimits.minimumAlternative)],
    ["الوعاء بعد الحد الأدنى", r2(zakatPaper.baseLimits.afterMinimum)],
    ["الحد الأعلى للوعاء - المادة 28", r2(zakatPaper.baseLimits.upperLimit)],
    ["الوعاء الأولي بعد الحدين", r2(zakatPaper.baseLimits.preliminaryBase)],
    ["حصة الوعاء الخاضعة للزكاة", r2(zakatPaper.ownershipAllocation.zakatShareBase)],
    [
      "الحصة المرجعية غير الزكوية — ليست وعاء ضريبة دخل",
      r2(zakatPaper.ownershipAllocation.nonZakatReferenceShare),
    ],
    ["رمز القاعدة", "الحساب", "المبلغ", "مرجع المستند", "راجعه المختص", "تفاصيل الفحص"],
    ...zakatRows.map((row) => {
      let details = "";
      if (row.profitType === "unreportedRevenue" && row.article60) {
        const calculation = article60Calculation(row.article60);
        details = `مصرح: ${r2(calculation.declaredRevenue)}؛ مثبت: ${r2(calculation.verifiedRevenue)}؛ فرق: ${r2(calculation.difference)}؛ طريقة: ${calculation.method === "grossMargin" ? "هامش مجمل الربح" : "15%"}`;
      }
      if (row.profitType === "overstatedExpense" && row.article61) {
        const calculation = article61Calculation(row.article61);
        details = `مصرح: ${r2(calculation.declaredExpense)}؛ مثبت: ${r2(calculation.verifiedExpense)}؛ الفرق المضاف: ${r2(calculation.adjustment)}`;
      }
      if (row.profitType === "unsupportedExpense" && row.expenseAcceptance) {
        const assessment = expenseAcceptanceAssessment(row.expenseAcceptance);
        details = `الفئة: ${assessment.categoryRule.label}؛ النتيجة: ${assessment.accepted ? "مقبول" : "غير مقبول"}؛ الشروط غير المستوفاة: ${assessment.failedConditions.join("، ") || "لا يوجد"}`;
      }
      if (row.profitType === "revaluation" && row.article64) {
        const calculation = article64Calculation(row.article64);
        details = `النوع: ${calculation.itemKind === "revenue" ? "إيراد" : "مصروف"}؛ المسجل: ${r2(calculation.recordedAmount)}؛ الحقيقي: ${r2(calculation.trueAmount)}؛ الفرق: ${r2(calculation.adjustment)}؛ الأساس: ${row.article64.valuationBasis}`;
      }
      if (row.profitType === "badDebtDisallowance" && row.badDebt) {
        const assessment = badDebtAssessment(row.badDebt);
        details = `الدين: ${r2(assessment.debtAmount)}؛ الإيرادات: ${r2(assessment.annualRevenue)}؛ 1%: ${assessment.withinOnePercent ? "متحقق" : "غير متحقق"}؛ النتيجة: ${assessment.accepted ? "مقبول" : "غير مقبول"}`;
      }
      if (row.rule === "fixedAsset" && row.fixedAssetDeduction) {
        const assessment = fixedAssetDeductionAssessment(row.fixedAssetDeduction);
        details = `الفئة: ${assessment.categoryRule.label}؛ صافي القيمة: ${r2(assessment.netBookValue)}؛ الملكية: ${assessment.ownershipSatisfied ? "مستوفاة" : "غير مستوفاة"}؛ النتيجة: ${assessment.accepted ? "مؤهل" : "غير مؤهل"}`;
      }
      if (row.rule === "intangible" && row.intangibleDeduction) {
        const assessment = intangibleDeductionAssessment(row.intangibleDeduction);
        details = `صافي القيمة: ${r2(assessment.netBookValue)}؛ النتيجة: ${assessment.accepted ? "مؤهل" : "غير مؤهل"}؛ الشروط غير المستوفاة: ${assessment.failedConditions.join("، ") || "لا يوجد"}`;
      }
      if (row.rule === "investment" && row.investmentDeduction) {
        const assessment = investmentDeductionAssessment(row.investmentDeduction);
        details = `الفئة: ${assessment.categoryRule.label}؛ القيمة الدفترية: ${r2(assessment.carryingAmount)}؛ النتيجة: ${assessment.accepted ? "مؤهل" : "غير مؤهل"}؛ الشروط غير المستوفاة: ${assessment.failedConditions.join("، ") || "لا يوجد"}`;
      }
      if (row.rule === "liability" && row.liabilityAddition) {
        const assessment = liabilityAdditionAssessment(row.liabilityAddition);
        details = `الفئة: ${assessment.categoryRule.label}؛ رصيد آخر المدة: ${r2(assessment.closingBalance)}؛ النتيجة: ${assessment.accepted ? "مؤهل قبل التنسيب" : "غير مؤهل"}؛ الشروط غير المستوفاة: ${assessment.failedConditions.join("، ") || "لا يوجد"}`;
      }
      if (row.rule === "provision" && row.provisionAddition) {
        const assessment = provisionAdditionAssessment(row.provisionAddition);
        details = `الفئة: ${assessment.categoryRule.label}؛ رصيد آخر المدة: ${r2(assessment.closingBalance)}؛ النتيجة: ${assessment.accepted ? "في حكم حقوق الملكية" : "يعامل كالتزام"}`;
      }
      if (row.rule === "equityEquivalent" && row.equityEquivalent) {
        const assessment = equityEquivalentAssessment(row.equityEquivalent);
        details = `الفئة: ${assessment.categoryRule.label}؛ رصيد آخر المدة: ${r2(assessment.closingBalance)}؛ النتيجة: ${assessment.accepted ? "في حكم حقوق الملكية" : "غير مؤهل"}؛ الشروط غير المستوفاة: ${assessment.failedConditions.join("، ") || "لا يوجد"}`;
      }
      if (row.rule === "equityTreatment" && row.equityTreatment) {
        const assessment = equityTreatmentAssessment(row.equityTreatment);
        details = `الفئة: ${assessment.categoryRule.label}؛ القيمة: ${r2(assessment.amount)}؛ النتيجة: ${assessment.accepted ? "المعالجة متوافقة" : "غير مكتملة"}؛ الشروط غير المستوفاة: ${assessment.failedConditions.join("، ") || "لا يوجد"}`;
      }
      if (row.rule === "receivable" && row.receivableDeduction) {
        const assessment = receivableDeductionAssessment(row.receivableDeduction);
        details = `الفئة: ${assessment.categoryRule.label}؛ القيمة الدفترية: ${r2(assessment.carryingAmount)}؛ النتيجة: ${assessment.accepted ? "مؤهل" : "غير مؤهل"}؛ الشروط غير المستوفاة: ${assessment.failedConditions.join("، ") || "لا يوجد"}`;
      }
      if (row.rule === "specialAsset" && row.specialAssetDeduction) {
        const assessment = specialAssetDeductionAssessment(row.specialAssetDeduction);
        details = `الفئة: ${assessment.categoryRule.label}؛ القيمة الدفترية: ${r2(assessment.carryingAmount)}؛ النتيجة: ${assessment.accepted ? "مؤهل" : "غير مؤهل"}؛ الشروط غير المستوفاة: ${assessment.failedConditions.join("، ") || "لا يوجد"}`;
      }
      const sourceAccount = accounts.find((account) => account.id === row.accountId);
      const sourceAllocation = sourceAccount?.allocations?.find(
        (allocation) => allocation.id === row.allocationId,
      );
      return [
        row.rule === "profit"
          ? ZAKAT_PROFIT_ADJUSTMENTS[row.profitType ?? "legacy"].label
          : row.rule,
        sourceAllocation
          ? `${sourceAccount?.name ?? "حساب غير معروف"} — ${sourceAllocation.label || "جزء توزيع"}`
          : (sourceAccount?.name ?? "حساب غير معروف"),
        r2(parseAmount(row.amount)),
        row.evidence,
        row.reviewed ? "نعم" : "لا",
        details,
      ];
    }),
  ];

  const auditRows: Row[] = [
    ...companyRows(company, "تقرير التدقيق الزكوي التفصيلي"),
    ["حالة التقرير", zakatPaper.readiness.ready ? "جاهز للاعتماد" : "مسودة غير مكتملة"],
    ["بنود مكتملة", zakatPaper.auditSummary.acceptedItems],
    ["بنود غير مكتملة", zakatPaper.auditSummary.incompleteItems],
    ["الوعاء قبل الحدود", r2(zakatPaper.auditSummary.calculatedBase)],
    ["الوعاء الأولي بعد الحدود", r2(zakatPaper.auditSummary.preliminaryBase)],
    ["نسبة الملكية الزكوية", zakatPaper.ownershipAllocation.zakatPercent],
    ["حصة الوعاء الخاضعة للزكاة", r2(zakatPaper.ownershipAllocation.zakatShareBase)],
    [""],
    [
      "رقم البند",
      "البند",
      "المادة",
      "الحساب",
      "التصنيف الزكوي",
      "المعالجة",
      "المبلغ",
      "الأثر المقترح",
      "الأثر المحتسب قبل الحدود",
      "الأثر المعتمد",
      "الحالة",
      "سبب المعالجة",
      "المستندات المطلوبة",
      "المستند المرفق/المرجع",
      "النواقص",
    ],
    ...zakatPaper.auditTrail.map((item) => [
      item.rowNumber,
      item.title,
      item.article,
      item.accountName,
      item.zakatClassification,
      item.treatment === "profit"
        ? "تسوية نتيجة النشاط"
        : item.treatment === "addition"
          ? "إضافة"
          : item.treatment === "deduction"
            ? "حسم"
            : "فحص دون أثر مكرر",
      r2(item.amount),
      r2(item.proposedImpact),
      r2(item.recognizedImpactBeforeLimits),
      item.approvedImpact === null ? "غير معتمد" : r2(item.approvedImpact),
      item.status === "accepted" ? "مكتمل" : "غير مكتمل",
      item.rationale,
      item.requiredDocuments.join("؛ "),
      item.evidence || "—",
      item.missingRequirements.join("؛ ") || "لا يوجد",
    ]),
  ];

  const returnMappingRows: Row[] = [
    ...companyRows(company, "مطابقة حقول الإقرار الزكوي"),
    ["ملف المطابقة", zakatReturnMapping.profile.label],
    ["معرف الإصدار", zakatReturnMapping.profile.id],
    ["معرف مجموعة القواعد", zakatReturnMapping.profile.ruleSetId],
    ["إصدار مخطط المطابقة", zakatReturnMapping.profile.mappingVersion],
    ["اللائحة المرجعية", zakatReturnMapping.profile.regulation],
    ["قرار الإصدار", zakatReturnMapping.profile.decision],
    ["قرار التعديل", zakatReturnMapping.profile.amendmentDecision],
    ["سريان اللائحة من", zakatReturnMapping.profile.effectiveFrom],
    ["سريان اللائحة إلى", zakatReturnMapping.profile.effectiveTo ?? "مستمرة"],
    ["آخر تحقق مرجعي", zakatReturnMapping.profile.verifiedAt],
    ["رابط صفحة الهيئة", zakatReturnMapping.profile.authorityUrl],
    ["رابط النص الرسمي", zakatReturnMapping.profile.documentUrl],
    [
      "حالة المطابقة",
      zakatReturnMapping.ready ? "جاهز للمطابقة النهائية" : "توجد نقاط قبل التقديم",
    ],
    ["إجمالي الحقول", zakatReturnMapping.counts.total],
    ["جاهز للنقل", zakatReturnMapping.counts.ready],
    ["يحتاج مراجعة", zakatReturnMapping.counts.reviewRequired],
    ["بيانات ناقصة", zakatReturnMapping.counts.blocked],
    ["غير منطبق", zakatReturnMapping.counts.notApplicable],
    ["تنبيه", zakatReturnMapping.profile.disclaimer],
    [""],
    [
      "قسم الإقرار",
      "المعرف الداخلي",
      "الحقل الدلالي المستهدف",
      "القيمة",
      "مصدر القيمة داخل النظام",
      "الحالة",
      "مطلوب",
      "مطابقة البوابة",
      "المادة/الأساس",
      "الدليل",
      "الملاحظات",
    ],
    ...zakatReturnMapping.fields.map((field) => [
      ZAKAT_RETURN_SECTION_LABELS[field.section],
      field.id,
      field.label,
      field.value === null ? "—" : typeof field.value === "number" ? r2(field.value) : field.value,
      field.source,
      ZAKAT_RETURN_FIELD_STATUS_LABELS[field.status],
      field.required ? "نعم" : "لا",
      field.portalVerificationRequired ? "مطلوبة" : "لا يلزم",
      field.article,
      field.evidence,
      field.issues.join("؛ ") || "لا يوجد",
    ]),
  ];

  const engineValidationRows: Row[] = [
    ...companyRows(company, "سجل تحقق محرك الزكاة"),
    ["حزمة التحقق", zakatEngineValidation.profile.label],
    ["معرف الحزمة", zakatEngineValidation.profile.id],
    ["إصدار الحزمة", zakatEngineValidation.profile.version],
    ["إصدار القواعد", zakatEngineValidation.profile.ruleSetId],
    ["تاريخ آخر تحقق", zakatEngineValidation.profile.verifiedAt],
    ["دقة المقارنة", zakatEngineValidation.profile.precision],
    ["النتيجة", zakatEngineValidation.passed ? "جميع الحالات ناجحة" : "توجد حالات فاشلة"],
    ["الحالات الناجحة", zakatEngineValidation.passedCount],
    ["الحالات الفاشلة", zakatEngineValidation.failedCount],
    [""],
    [
      "معرف الحالة",
      "الحالة",
      "المدخلات المرجعية",
      "المواد",
      "مسار الاحتساب",
      "الوعاء المتوقع",
      "الوعاء الفعلي",
      "الزكاة المتوقعة",
      "الزكاة الفعلية",
      "المعدل الفعلي",
      "النتيجة",
      "الفروقات",
    ],
    ...zakatEngineValidation.scenarios.map((scenario) => [
      scenario.id,
      scenario.label,
      scenario.inputSummary,
      scenario.articles,
      scenario.actual.calculationMode,
      r2(scenario.expected.preliminaryBase),
      r2(scenario.actual.preliminaryBase),
      scenario.expected.zakatDue === null ? "غير مستحقة" : r2(scenario.expected.zakatDue),
      scenario.actual.zakatDue === null ? "غير مستحقة" : r2(scenario.actual.zakatDue),
      `${(scenario.actual.rate * 100).toFixed(6)}%`,
      scenario.passed ? "ناجحة" : "فاشلة",
      scenario.differences.join("؛ ") || "لا يوجد",
    ]),
  ];

  const financeRows: Row[] = [
    ...companyRows(company, "احتساب زكاة أنشطة التمويل — المواد 66–72"),
    ["مصادر الأموال", "المبلغ"],
    ["حقوق الملكية", r2(zakatPaper.financeActivity.equity)],
    ...Object.entries(FINANCE_SOURCE_FIELDS).map(([key, label]) => [
      label,
      r2(zakatPaper.financeActivity.sourceValues[key as keyof typeof FINANCE_SOURCE_FIELDS]),
    ]),
    ["إجمالي مصادر الأموال", r2(zakatPaper.financeActivity.sourcesOfFunds)],
    [""],
    ["الأصول غير الزكوية والمزكاة", "المبلغ"],
    ...Object.entries(FINANCE_NON_ZAKAT_ASSET_FIELDS).map(([key, label]) => [
      label,
      r2(
        zakatPaper.financeActivity.nonZakatAssetValues[
          key as keyof typeof FINANCE_NON_ZAKAT_ASSET_FIELDS
        ],
      ),
    ]),
    ["إجمالي الأصول", r2(zakatPaper.financeActivity.totalAssets)],
    ["إجمالي الأصول غير الزكوية والمزكاة", r2(zakatPaper.financeActivity.nonZakatAssets)],
    ["الأصول الزكوية", r2(zakatPaper.financeActivity.zakatAssets)],
    ["نسبة الأصول الزكوية", r2(zakatPaper.financeActivity.zakatAssetRatio * 100)],
    ["الوعاء وفق المادة 67", r2(zakatPaper.financeActivity.rawBase)],
    [
      "الحد الأدنى وفق المادة 71",
      zakatPaper.financeActivity.minimumBase === null
        ? "غير مطبق"
        : r2(zakatPaper.financeActivity.minimumBase),
    ],
    [
      "الحد الأعلى وفق المادة 71",
      zakatPaper.financeActivity.maximumBase === null
        ? "غير مطبق"
        : r2(zakatPaper.financeActivity.maximumBase),
    ],
    ["الوعاء النهائي قبل توزيع الملكية", r2(zakatPaper.financeActivity.finalBase)],
    ["حصة الوعاء الخاضعة للزكاة", r2(zakatPaper.ownershipAllocation.zakatShareBase)],
    ["مرجع القوائم والجداول", zakatProfile.financeActivity.evidence || "—"],
  ];

  const estimatedRows: Row[] = [
    ...companyRows(company, "احتساب زكاة المكلف التقديري — المواد 82–91"),
    ["البند", "القيمة"],
    ["مبيعات قيمة مضافة خاضعة", r2(zakatPaper.estimatedActivity.vatTaxableSales)],
    ["مبيعات خاضعة لنسبة الصفر", r2(zakatPaper.estimatedActivity.vatZeroRatedSales)],
    ["مبيعات معفاة", r2(zakatPaper.estimatedActivity.vatExemptSales)],
    ["مبيعات التصرفات العقارية الاقتصادية", r2(zakatPaper.estimatedActivity.rettEconomicSales)],
    ["متوسط عدد الموظفين", zakatPaper.estimatedActivity.averageEmployees],
    ["معيار الموظفين × 6,000", r2(zakatPaper.estimatedActivity.employeeBenchmark)],
    ["قيمة الاستيرادات", r2(zakatPaper.estimatedActivity.imports)],
    ["معيار الاستيرادات × 115%", r2(zakatPaper.estimatedActivity.importBenchmark)],
    ["مشتريات القيمة المضافة", r2(zakatPaper.estimatedActivity.vatPurchases)],
    ["معيار المشتريات × 115%", r2(zakatPaper.estimatedActivity.purchaseBenchmark)],
    ["إجمالي المبيعات المباشرة", r2(zakatPaper.estimatedActivity.directSales)],
    [
      "المبيعات المعتمدة/المعدلة من الهيئة",
      r2(zakatPaper.estimatedActivity.authorityAssessedSales),
    ],
    [
      "معيار المبيعات المختار",
      ESTIMATED_SALES_BASIS_LABELS[zakatPaper.estimatedActivity.salesBasis],
    ],
    ["المبيعات المختارة للتقدير", r2(zakatPaper.estimatedActivity.selectedSales)],
    ["جزء رأس المال — المبيعات ÷ 8", r2(zakatPaper.estimatedActivity.capitalComponent)],
    ["جزء الربح — المبيعات × 15%", r2(zakatPaper.estimatedActivity.profitComponent)],
    ["الوعاء وفق المعادلة", r2(zakatPaper.estimatedActivity.formulaBase)],
    ["رأس المال المسجل", r2(zakatPaper.estimatedActivity.registeredCapital)],
    [
      "هل طُبق رأس المال كحد أدنى؟",
      zakatPaper.estimatedActivity.capitalFloorApplied ? "نعم" : "لا",
    ],
    ["الوعاء النهائي قبل توزيع الملكية", r2(zakatPaper.estimatedActivity.finalBase)],
    ["حصة الوعاء الخاضعة للزكاة", r2(zakatPaper.ownershipAllocation.zakatShareBase)],
    ["نسبة الزكاة — المادة 84", "2.5%"],
    ["الحد الأدنى للزكاة — المادة 86", r2(zakatPaper.estimatedActivity.minimumZakat)],
    [
      "الزكاة التي اختار المكلف زيادتها — المادة 90",
      r2(zakatPaper.estimatedActivity.voluntaryZakat),
    ],
    ["الزكاة المستحقة", zakatPaper.zakatDue === null ? "غير معتمدة" : r2(zakatPaper.zakatDue)],
    ["مرجع البيانات", zakatProfile.estimatedActivity.evidence || "—"],
  ];

  const consolidatedRows: Row[] = [
    ...companyRows(company, "سجل الإقرار الزكوي الموحد — المادة 16"),
    [
      "هيكل المجموعة",
      zakatProfile.consolidatedFiling.structure === "holding"
        ? "قابضة وتابعات"
        : "مملوكة للشركاء أنفسهم",
    ],
    ["مرجع الملكية والتوحيد", zakatProfile.consolidatedFiling.evidence || "—"],
    ["حالة الأهلية", zakatPaper.consolidatedFiling.accepted ? "مكتمل مبدئياً" : "غير مكتمل"],
    ["عدد الشركات", zakatPaper.consolidatedFiling.memberCount],
    ["داخل المملكة", zakatPaper.consolidatedFiling.saudiMemberCount],
    ["خارج المملكة", zakatPaper.consolidatedFiling.foreignMemberCount],
    ["شركات أنشطة التمويل", zakatPaper.consolidatedFiling.financeMemberCount],
    ["النواقص", zakatPaper.consolidatedFiling.failedConditions.join("؛ ") || "لا يوجد"],
    [""],
    [
      "الشركة",
      "السجل/التسجيل",
      "الدولة",
      "الدور",
      "ملكية مباشرة %",
      "ملكية غير مباشرة %",
      "نشاط تمويل",
      "إقرار المعلومات",
    ],
    ...zakatProfile.consolidatedFiling.members.map((member) => [
      member.name,
      member.registrationNumber,
      member.jurisdiction === "saudi" ? "داخل المملكة" : "خارج المملكة",
      member.role === "parent"
        ? "قابضة"
        : member.role === "subsidiary"
          ? "تابعة"
          : "مملوكة للشركاء أنفسهم",
      member.directOwnershipPercent,
      member.indirectGroupOwnershipPercent,
      member.financeActivity ? "نعم" : "لا",
      member.role === "parent"
        ? "غير مطلوب"
        : member.informationReturnConfirmed
          ? "مؤكد"
          : "غير مؤكد",
    ]),
    [""],
    ["فئة الاستبعاد", "الطرف المدين", "الطرف الدائن", "المبلغ", "المرجع", "مراجع"],
    ...zakatProfile.consolidatedFiling.eliminations.map((elimination) => [
      CONSOLIDATED_ELIMINATION_CATEGORIES[elimination.category],
      zakatProfile.consolidatedFiling.members.find(
        (member) => member.id === elimination.debitMemberId,
      )?.name || "—",
      zakatProfile.consolidatedFiling.members.find(
        (member) => member.id === elimination.creditMemberId,
      )?.name || "—",
      r2(parseAmount(elimination.amount)),
      elimination.evidence,
      elimination.reviewed ? "نعم" : "لا",
    ]),
    ["إجمالي الاستبعادات الموثقة", r2(zakatPaper.consolidatedFiling.totalEliminations)],
  ];

  const mergerRows: Row[] = [
    ...companyRows(company, "معالجة الاندماج — المادة 14"),
    [
      "نوع العملية",
      zakatProfile.mergerDetails.transactionType === "newEntity"
        ? "اندماج منشئ لكيان جديد"
        : "استحواذ مكلف على مكلف آخر",
    ],
    ["تاريخ النفاذ", zakatProfile.mergerDetails.effectiveDate || "—"],
    ["مرجع الاندماج", zakatProfile.mergerDetails.legalReference || "—"],
    ["حالة المعالجة", zakatPaper.merger.accepted ? "مكتملة مبدئياً" : "غير مكتملة"],
    ["تصنيف الفترة", zakatPaper.merger.periodClassification],
    ["عدد السنوات النظامية", zakatPaper.merger.statutoryYears],
    ["المعدل الفعلي", `${(zakatPaper.merger.effectiveRate * 100).toFixed(6)}%`],
    ["النواقص", zakatPaper.merger.failedConditions.join("؛ ") || "لا يوجد"],
    [""],
    ["الطرف", "السجل/التسجيل", "الدور", "تاريخ آخر إقرار"],
    ...zakatProfile.mergerDetails.parties.map((party) => [
      party.name,
      party.registrationNumber,
      party.role === "acquirer" ? "مكلف مستحوذ" : "مكلف مندمج/سابق",
      party.lastFiledReturnDate || "—",
    ]),
    [""],
    [
      "التحقق من مستندات الكيان الجديد",
      zakatProfile.mergerDetails.newEntityDocumentsVerified ? "نعم" : "لا",
    ],
    ["التحقق من السنة المالية", zakatProfile.mergerDetails.fiscalYearVerified ? "نعم" : "لا"],
    ["التحقق من آخر إقرار", zakatProfile.mergerDetails.lastReturnVerified ? "نعم" : "لا"],
    [
      "مطابقة الأرصدة المنقولة",
      zakatProfile.mergerDetails.balancesTransferredAndReconciled ? "نعم" : "لا",
    ],
    [
      "مراجعة الملكية بنهاية الفترة",
      zakatProfile.mergerDetails.ownershipAtYearEndReviewed ? "نعم" : "لا",
    ],
  ];

  const requiredNoteClasses = new Set(
    noteDisclosureRequirements(accounts).map((requirement) => requirement.noteClass),
  );
  const noteDisclosureRows: Row[] = [
    ...companyRows(company, "سجل استكمال الإيضاحات"),
    [
      "الإيضاح",
      "مطلوب من الأرصدة",
      "السياسة المحاسبية",
      "التفصيل النوعي",
      "مرجع المستند",
      "حالة المراجعة",
    ],
    ...noteDisclosures.map((disclosure) => [
      NOTE_CLASSIFICATIONS[disclosure.noteClass],
      requiredNoteClasses.has(disclosure.noteClass) ? "نعم" : "اختياري",
      disclosure.accountingPolicy,
      disclosure.details,
      disclosure.evidence,
      disclosure.reviewed ? "راجعه المختص" : "غير مراجع",
    ]),
  ];

  const reportApprovalState = reportApprovalReadiness(reportApproval);
  const reportApprovalRows: Row[] = [
    ...companyRows(company, "سجل إصدار واعتماد حزمة القوائم"),
    ["حالة الحزمة", REPORT_PACKAGE_STATUSES[reportApprovalState.effectiveStatus]],
    ["رقم الإصدار", reportApproval.version || "—"],
    ["معدّ القوائم", reportApproval.preparedBy || "—"],
    ["تاريخ الإعداد", reportApproval.preparedAt || "—"],
    ["المراجع", reportApproval.reviewedBy || "—"],
    ["تاريخ المراجعة", reportApproval.reviewedAt || "—"],
    ["المعتمد", reportApproval.approvedBy || "—"],
    ["تاريخ الاعتماد", reportApproval.approvedAt || "—"],
    ["جاهزية الإصدار النهائي", reportApprovalState.readyForFinal ? "مكتملة" : "غير مكتملة"],
    ["البيانات الناقصة", reportApprovalState.missing.join("؛ ") || "لا يوجد"],
    ["ملاحظات الإصدار", reportApproval.notes || "—"],
  ];

  const auditFingerprintRows: Row[] = [
    ...companyRows(company, "بصمة التدقيق وسلامة الحزمة"),
    ["معرف التدقيق", auditFingerprint.auditId],
    ["إصدار آلية البصمة", auditFingerprint.version],
    ["بصمة الأرصدة وبيانات الفترة", auditFingerprint.balancesHash],
    ["بصمة التصنيفات والتوزيعات", auditFingerprint.classificationsHash],
    ["بصمة الإيضاحات والاعتماد", auditFingerprint.disclosuresHash],
    ["بصمة مدخلات ونتيجة الزكاة", auditFingerprint.zakatHash],
    ["بصمة مخرجات القوائم", auditFingerprint.outputsHash],
    ["بصمة ملف المشروع الكاملة", auditFingerprint.packageHash],
    [
      "نطاق البصمة",
      "تثبت تطابق محتوى الحزمة المحفوظ وتكشف التغيير أو التلف؛ ولا تمثل توقيعاً رقمياً صادراً من جهة خارجية.",
    ],
  ];

  const deliveryReadiness = deliveryReadinessReport(
    accounts,
    cashFlowAdjustments,
    noteDisclosures,
    zakatPaper.readiness,
    reportApproval,
  );
  const deliveryReadinessRows: Row[] = [
    ...companyRows(company, "جاهزية تسليم حزمة القوائم"),
    ["النتيجة", deliveryReadiness.readyForFinal ? "جاهزة للإصدار النهائي" : "تحتاج استكمالاً"],
    ["الفحوص المكتملة", deliveryReadiness.completed],
    ["الفحوص المعلقة", deliveryReadiness.pending],
    [""],
    ["الفحص", "الحالة", "التفصيل"],
    ...deliveryReadiness.checks.map((check) => [
      check.label,
      check.ready ? "مكتمل" : "يتطلب استكمالاً",
      check.detail,
    ]),
  ];

  const workbookSections = [
    "اعتماد الحزمة",
    "بصمة التدقيق",
    "فهرس الحزمة",
    "جاهزية التسليم",
    "ميزان المراجعة",
    "مراجعة التصنيف",
    ...(allocationRows.length > 5 ? ["توزيعات الحسابات"] : []),
    "قائمة الدخل",
    "المركز المالي",
    "تغيرات حقوق الملكية",
    "التدفقات النقدية",
    ...(cashFlowAdjustments.length ? ["تسويات التدفقات"] : []),
    "ورقة زكاة أولية",
    "تقرير التدقيق الزكوي",
    "مطابقة الإقرار",
    "تحقق محرك الزكاة",
    ...(zakatProfile.method === "accounts" && zakatProfile.activity === "finance"
      ? ["احتساب أنشطة التمويل"]
      : []),
    ...(zakatProfile.method === "estimated" ? ["احتساب المكلف التقديري"] : []),
    ...(zakatProfile.filing === "consolidated" ? ["الإقرار الموحد"] : []),
    ...(zakatProfile.periodKind === "merger" ? ["معالجة الاندماج"] : []),
    ...(notes.length ? ["الإيضاحات المتممة"] : []),
    ...(noteDisclosures.length ? ["استكمال الإيضاحات"] : []),
  ];
  const packageIndexRows: Row[] = [
    ...companyRows(company, "فهرس حزمة القوائم"),
    ["الترتيب", "القسم / ورقة العمل", "حالة الإدراج"],
    ...workbookSections.map((section, index) => [index + 1, section, "مدرج في الحزمة"]),
  ];

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, sheetFrom(reportApprovalRows, [34, 72]), "اعتماد الحزمة");
  XLSX.utils.book_append_sheet(wb, sheetFrom(auditFingerprintRows, [38, 90]), "بصمة التدقيق");
  XLSX.utils.book_append_sheet(wb, sheetFrom(packageIndexRows, [12, 48, 22]), "فهرس الحزمة");
  XLSX.utils.book_append_sheet(
    wb,
    sheetFrom(deliveryReadinessRows, [38, 24, 90]),
    "جاهزية التسليم",
  );
  const simpleTbRows: Row[] = [
    ...companyRows(company, "ميزان المراجعة المبسط"),
    ["رقم الحساب", "اسم الحساب", "نوع الحساب", "مدين حالي", "دائن حالي", "مدين مقارن", "دائن مقارن"],
    ...accounts.map((a) => [
      a.code ?? "",
      a.name,
      a.typeMissing ? "" : TYPE_LABEL[a.type],
      r2(parseAmount(a.debit)),
      r2(parseAmount(a.credit)),
      r2(parseAmount(a.priorDebit ?? "0.00")),
      r2(parseAmount(a.priorCredit ?? "0.00")),
    ]),
    [
      "",
      "الإجمالي",
      "",
      r2(tb.totalDebit),
      r2(tb.totalCredit),
      r2(tb.totalPriorDebit),
      r2(tb.totalPriorCredit),
    ],
  ];
  XLSX.utils.book_append_sheet(
    wb,
    tbMode === "simple"
      ? sheetFrom(simpleTbRows, [14, 34, 24, 16, 16, 16, 16])
      : sheetFrom(
          tbRows,
          [15, 34, 18, 22, 34, 34, 30, 22, 28, 22, 22, 36, 14, 16, 16, 16, 16, 24, 18],
        ),
    "ميزان المراجعة",
  );
  XLSX.utils.book_append_sheet(
    wb,
    sheetFrom(classificationReviewRows, [15, 34, 22, 18, 24, 34, 36, 38, 16, 20, 26, 24, 60]),
    "مراجعة التصنيف",
  );
  if (allocationRows.length > 5)
    XLSX.utils.book_append_sheet(
      wb,
      sheetFrom(
        allocationRows,
        [15, 30, 24, 18, 22, 30, 34, 16, 16, 28, 22, 26, 22, 22, 36, 14, 30],
      ),
      "توزيعات الحسابات",
    );
  XLSX.utils.book_append_sheet(wb, sheetFrom(isRows, [42, 12, 18, 18]), "قائمة الدخل");
  XLSX.utils.book_append_sheet(wb, sheetFrom(bsRows, [46, 12, 18, 18]), "المركز المالي");
  XLSX.utils.book_append_sheet(wb, sheetFrom(equityRows, [42, 18, 18, 18]), "تغيرات حقوق الملكية");
  XLSX.utils.book_append_sheet(wb, sheetFrom(cashFlowRows, [70, 24]), "التدفقات النقدية");
  if (cashFlowAdjustments.length)
    XLSX.utils.book_append_sheet(
      wb,
      sheetFrom(cashFlowAdjustmentRows, [28, 54, 20, 42, 18]),
      "تسويات التدفقات",
    );
  XLSX.utils.book_append_sheet(wb, sheetFrom(zkRows, [28, 38, 18, 48, 16, 72]), "ورقة زكاة أولية");
  XLSX.utils.book_append_sheet(
    wb,
    sheetFrom(auditRows, [12, 32, 14, 30, 34, 24, 16, 18, 22, 18, 16, 64, 70, 44, 70]),
    "تقرير التدقيق الزكوي",
  );
  XLSX.utils.book_append_sheet(
    wb,
    sheetFrom(returnMappingRows, [34, 34, 50, 22, 42, 20, 12, 20, 22, 48, 70]),
    "مطابقة الإقرار",
  );
  XLSX.utils.book_append_sheet(
    wb,
    sheetFrom(engineValidationRows, [28, 38, 54, 18, 20, 18, 18, 18, 18, 18, 14, 34]),
    "تحقق محرك الزكاة",
  );
  if (zakatProfile.method === "accounts" && zakatProfile.activity === "finance")
    XLSX.utils.book_append_sheet(wb, sheetFrom(financeRows, [72, 22]), "احتساب أنشطة التمويل");
  if (zakatProfile.method === "estimated")
    XLSX.utils.book_append_sheet(wb, sheetFrom(estimatedRows, [72, 28]), "احتساب المكلف التقديري");
  if (zakatProfile.filing === "consolidated")
    XLSX.utils.book_append_sheet(
      wb,
      sheetFrom(consolidatedRows, [34, 24, 20, 24, 18, 20, 16, 20]),
      "الإقرار الموحد",
    );
  if (zakatProfile.periodKind === "merger")
    XLSX.utils.book_append_sheet(wb, sheetFrom(mergerRows, [42, 30, 26, 24]), "معالجة الاندماج");
  if (notes.length) {
    const nRows: Row[] = [
      ...companyRows(company, "الإيضاحات المتممة"),
      ...notes.flatMap((note): Row[] => {
        const reference = note.noteClass ? noteReferences[note.noteClass] : undefined;
        const rows: Row[] = [
          [
            reference
              ? `إيضاح (${reference}) — ${note.title.replace(/^إيضاح — /, "")}`
              : note.title,
          ],
          [note.body],
        ];
        if (note.schedule) {
          rows.push(
            [note.schedule.title],
            [note.schedule.description],
            note.schedule.columns.map((column) => column.label),
            ...note.schedule.rows.map((row) =>
              note.schedule!.columns.map((column) => row.values[column.key] ?? ""),
            ),
          );
        }
        rows.push([""]);
        return rows;
      }),
    ];
    XLSX.utils.book_append_sheet(
      wb,
      sheetFrom(nRows, [42, 40, 28, 46, 20, 20]),
      "الإيضاحات المتممة",
    );
  }
  if (noteDisclosures.length)
    XLSX.utils.book_append_sheet(
      wb,
      sheetFrom(noteDisclosureRows, [32, 18, 70, 80, 44, 18]),
      "استكمال الإيضاحات",
    );
  XLSX.writeFile(wb, `القوائم-المالية-${company.fiscalYear || ""}.xlsx`);
}

/* ---------------- الإيضاحات المتممة ---------------- */

export interface FinancialNote {
  id: string;
  title: string;
  body: string;
  noteClass?: NoteClassification;
  currentAmount?: number;
  priorAmount?: number;
  schedule?: NoteDisclosureSchedule;
}

/**
 * يخصص أرقاماً متسلسلة للإيضاحات المالية فقط، مع استبعاد ملاحظات الرقابة
 * الآلية من الترقيم حتى تظل مراجع بنود القوائم ثابتة وقابلة للتدقيق.
 */
export function financialNoteReferenceMap(notes: FinancialNote[]) {
  const references: Partial<Record<NoteClassification, number>> = {};
  let nextReference = 1;
  notes.forEach((note) => {
    if (!note.noteClass || references[note.noteClass] !== undefined) return;
    references[note.noteClass] = nextReference;
    nextReference += 1;
  });
  return references;
}

export interface NoteDisclosureScheduleColumn {
  key: string;
  label: string;
  kind: "text" | "amount";
}

export interface NoteDisclosureScheduleRow {
  id: string;
  source: "account" | "template" | "total";
  values: Record<string, string | number>;
}

export interface NoteDisclosureSchedule {
  noteClass: NoteClassification;
  title: string;
  description: string;
  columns: NoteDisclosureScheduleColumn[];
  rows: NoteDisclosureScheduleRow[];
  currentAmount: number;
  priorAmount: number;
}

export interface NoteDisclosure {
  id: string;
  noteClass: NoteClassification;
  accountingPolicy: string;
  details: string;
  evidence: string;
  reviewed: boolean;
}

export interface NoteDisclosureRequirement {
  noteClass: NoteClassification;
  title: string;
  currentAmount: number;
  priorAmount: number;
}

export interface DeliveryReadinessCheck {
  id:
    | "trialBalance"
    | "financialPosition"
    | "equityChanges"
    | "classification"
    | "cashFlow"
    | "disclosures"
    | "zakat"
    | "zakatEngine"
    | "approval";
  label: string;
  ready: boolean;
  detail: string;
}

export interface DeliveryReadiness {
  readyForFinal: boolean;
  completed: number;
  pending: number;
  checks: DeliveryReadinessCheck[];
}

export interface ZakatReadinessInput {
  ready: boolean;
  missingApprovals?: string[];
  issues?: string[];
}

export interface ClientMissingRequirement {
  id: string;
  area:
    "القوائم المالية" | "تصنيف الحسابات" | "التدفقات النقدية" | "الإيضاحات" | "الزكاة" | "الاعتماد";
  item: string;
  detail: string;
  requiredAction: string;
  responsibleParty: "فريق الإعداد" | "العميل / فريق الإعداد" | "المختص الزكوي";
}

/**
 * يجمع فحوص التسليم النهائية في نتيجة واحدة قابلة للعرض في الشاشة وكل صيغ التصدير.
 * لا يمنع هذا التقرير تصدير المسودة؛ إنما يمنع وصفها بأنها نهائية قبل اكتمال جميع البنود.
 */
export function deliveryReadinessReport(
  accounts: Account[],
  cashFlowAdjustments: CashFlowAdjustment[] = [],
  noteDisclosures: NoteDisclosure[] = [],
  zakatReadiness: ZakatReadinessInput = { ready: false },
  reportApproval: ReportApproval = DEFAULT_REPORT_APPROVAL,
): DeliveryReadiness {
  const trialBalance = trialBalanceTotals(accounts);
  const position = balanceSheet(accounts);
  const equityChanges = equityChangesStatement(accounts);
  const mapping = classificationReviewSummary(accounts);
  const cashFlow = cashFlowStatement(accounts, cashFlowAdjustments);
  const requiredDisclosures = noteDisclosureRequirements(accounts);
  const completedDisclosureClasses = new Set(
    noteDisclosures
      .filter(
        (item) =>
          item.accountingPolicy.trim() &&
          item.details.trim() &&
          item.evidence.trim() &&
          item.reviewed,
      )
      .map((item) => item.noteClass),
  );
  const completedDisclosures = requiredDisclosures.filter((item) =>
    completedDisclosureClasses.has(item.noteClass),
  ).length;
  const approval = reportApprovalReadiness(reportApproval);
  const engineValidation = zakatEngineValidationReport();

  const checks: DeliveryReadinessCheck[] = [
    {
      id: "trialBalance",
      label: "اتزان ميزان المراجعة",
      ready: trialBalance.balanced && trialBalance.priorBalanced,
      detail:
        trialBalance.balanced && trialBalance.priorBalanced
          ? "الفترتان الحالية والمقارنة متزنتان"
          : [
              !trialBalance.balanced ? `فرق الفترة الحالية ${fmt(trialBalance.variance)} ر.س` : "",
              !trialBalance.priorBalanced
                ? `فرق الفترة المقارنة ${fmt(trialBalance.priorVariance)} ر.س`
                : "",
            ]
              .filter(Boolean)
              .join("؛ "),
    },
    {
      id: "financialPosition",
      label: "اتزان قائمة المركز المالي",
      ready: position.balanced && position.priorBalanced,
      detail:
        position.balanced && position.priorBalanced
          ? "الفترتان الحالية والمقارنة متزنتان"
          : [
              !position.balanced ? `فرق الفترة الحالية ${fmt(position.variance)} ر.س` : "",
              !position.priorBalanced
                ? `فرق الفترة المقارنة ${fmt(position.priorVariance)} ر.س`
                : "",
            ]
              .filter(Boolean)
              .join("؛ "),
    },
    {
      id: "equityChanges",
      label: "مطابقة التغيرات في حقوق الملكية",
      ready: equityChanges.balanced,
      detail: equityChanges.balanced
        ? "أول المدة مطابق للمقارن وآخر المدة مطابق للمركز المالي"
        : [
            !equityChanges.openingReconciled
              ? `فرق أول المدة عن نهاية المقارنة ${fmt(equityChanges.openingPriorVariance)} ر.س`
              : "",
            !equityChanges.closingReconciled
              ? `فرق آخر المدة عن المركز المالي ${fmt(equityChanges.closingPositionVariance)} ر.س`
              : "",
          ]
            .filter(Boolean)
            .join("؛ "),
    },
    {
      id: "classification",
      label: "اعتماد تصنيف الحسابات",
      ready: mapping.total > 0 && mapping.ready === mapping.total,
      detail: `${mapping.ready} من ${mapping.total} حساب جاهز`,
    },
    {
      id: "cashFlow",
      label: "مطابقة التدفقات النقدية",
      ready: cashFlow.balanced,
      detail: cashFlow.balanced
        ? "متصالحة"
        : cashFlow.issues.join("؛ ") || `فرق ${fmt(cashFlow.reconciliationVariance)} ر.س`,
    },
    {
      id: "disclosures",
      label: "استكمال الإيضاحات المطلوبة",
      ready: completedDisclosures === requiredDisclosures.length,
      detail: `${completedDisclosures} من ${requiredDisclosures.length} إيضاح مكتمل`,
    },
    {
      id: "zakat",
      label: "اعتماد ورقة العمل الزكوية",
      ready: zakatReadiness.ready,
      detail: zakatReadiness.ready
        ? "مكتملة ومعتمدة داخلياً"
        : zakatReadiness.missingApprovals?.join("؛ ") || "تحتاج استكمال الفحوص والاعتماد",
    },
    {
      id: "zakatEngine",
      label: "سلامة محرك الاحتساب الزكوي",
      ready: engineValidation.passed,
      detail: engineValidation.passed
        ? `${engineValidation.passedCount} من ${engineValidation.scenarios.length} حالات قبول ذهبية ناجحة`
        : `فشلت ${engineValidation.failedCount} حالة: ${engineValidation.scenarios
            .filter((scenario) => !scenario.passed)
            .map((scenario) => scenario.label)
            .join("؛ ")}`,
    },
    {
      id: "approval",
      label: "بيانات الإصدار والاعتماد",
      ready: approval.readyForFinal,
      detail: approval.readyForFinal ? "مكتملة" : approval.missing.join("؛ "),
    },
  ];
  const completed = checks.filter((check) => check.ready).length;
  return {
    readyForFinal: completed === checks.length,
    completed,
    pending: checks.length - completed,
    checks,
  };
}

/** يبني قائمة تفصيلية واحدة بالنواقص المطلوب إغلاقها قبل تسليم النسخة النهائية. */
export function clientMissingRequirements(
  accounts: Account[],
  cashFlowAdjustments: CashFlowAdjustment[] = [],
  noteDisclosures: NoteDisclosure[] = [],
  zakatReadiness: ZakatReadinessInput = { ready: false },
  reportApproval: ReportApproval = DEFAULT_REPORT_APPROVAL,
): ClientMissingRequirement[] {
  const requirements: ClientMissingRequirement[] = [];
  const trialBalance = trialBalanceTotals(accounts);
  if (!trialBalance.balanced)
    requirements.push({
      id: "trial-balance",
      area: "القوائم المالية",
      item: "فرق ميزان المراجعة",
      detail: `الفرق الحالي ${fmt(trialBalance.variance)} ر.س`,
      requiredAction: "راجع الأرصدة المدينة والدائنة وصحح الفرق قبل التصدير",
      responsibleParty: "فريق الإعداد",
    });
  if (!trialBalance.priorBalanced)
    requirements.push({
      id: "trial-balance-prior",
      area: "القوائم المالية",
      item: "فرق ميزان المراجعة — الفترة المقارنة",
      detail: `الفرق المقارن ${fmt(trialBalance.priorVariance)} ر.س`,
      requiredAction: "راجع الأرصدة المدينة والدائنة المقارنة وصحح الفرق قبل التصدير",
      responsibleParty: "فريق الإعداد",
    });

  const position = balanceSheet(accounts);
  if (!position.balanced)
    requirements.push({
      id: "financial-position",
      area: "القوائم المالية",
      item: "فرق قائمة المركز المالي",
      detail: `الفرق الحالي ${fmt(position.variance)} ر.س`,
      requiredAction: "راجع تصنيف الأصول والالتزامات وحقوق الملكية وصافي نتيجة الفترة",
      responsibleParty: "فريق الإعداد",
    });
  if (!position.priorBalanced)
    requirements.push({
      id: "financial-position-prior",
      area: "القوائم المالية",
      item: "فرق قائمة المركز المالي — الفترة المقارنة",
      detail: `الفرق المقارن ${fmt(position.priorVariance)} ر.س`,
      requiredAction: "راجع تصنيف الأصول والالتزامات وحقوق الملكية وصافي نتيجة الفترة المقارنة",
      responsibleParty: "فريق الإعداد",
    });

  const equityChanges = equityChangesStatement(accounts);
  if (!equityChanges.openingReconciled)
    requirements.push({
      id: "equity-opening-reconciliation",
      area: "القوائم المالية",
      item: "مطابقة رصيد أول المدة لحقوق الملكية",
      detail: `رصيد أول المدة ${fmt(equityChanges.totalOpening)} ر.س مقابل نهاية الفترة المقارنة ${fmt(equityChanges.priorPeriodClosing)} ر.س؛ الفرق ${fmt(equityChanges.openingPriorVariance)} ر.س`,
      requiredAction:
        "أدخل أرصدة أول المدة الصحيحة وراجع توزيعات الأرباح أو الترحيلات الافتتاحية إن وجدت",
      responsibleParty: "العميل / فريق الإعداد",
    });
  if (!equityChanges.closingReconciled)
    requirements.push({
      id: "equity-closing-reconciliation",
      area: "القوائم المالية",
      item: "مطابقة آخر المدة لحقوق الملكية",
      detail: `إجمالي قائمة التغيرات ${fmt(equityChanges.totalClosing)} ر.س مقابل المركز المالي ${fmt(equityChanges.currentFinancialPosition)} ر.س؛ الفرق ${fmt(equityChanges.closingPositionVariance)} ر.س`,
      requiredAction: "راجع حركات حقوق الملكية وصافي نتيجة الفترة وربطها بالمركز المالي",
      responsibleParty: "فريق الإعداد",
    });

  accounts.forEach((account) => {
    const issues = accountClassificationIssues(account);
    if (!issues.length) return;
    requirements.push({
      id: `classification-${account.id}`,
      area: "تصنيف الحسابات",
      item: `${account.code ? `${account.code} — ` : ""}${account.name || "حساب بلا اسم"}`,
      detail: issues.join("؛ "),
      requiredAction: "راجع التصنيف المالي والزكوي والتوزيعات ثم أكد الربط",
      responsibleParty: "فريق الإعداد",
    });
  });

  const cashFlow = cashFlowStatement(accounts, cashFlowAdjustments);
  if (!cashFlow.balanced) {
    const issues = cashFlow.issues.length
      ? [...new Set(cashFlow.issues)]
      : [`فرق المطابقة ${fmt(cashFlow.reconciliationVariance)} ر.س`];
    issues.forEach((issue, index) =>
      requirements.push({
        id: `cash-flow-${index + 1}`,
        area: "التدفقات النقدية",
        item: "مطابقة قائمة التدفقات النقدية",
        detail: issue,
        requiredAction: "استكمل الرصيد المقارن أو التسوية الموثقة ثم أعد المطابقة",
        responsibleParty: "العميل / فريق الإعداد",
      }),
    );
  }

  noteDisclosureRequirements(accounts).forEach((required) => {
    const disclosure = noteDisclosures.find((item) => item.noteClass === required.noteClass);
    const missing: string[] = [];
    if (!disclosure?.accountingPolicy.trim()) missing.push("السياسة المحاسبية");
    if (!disclosure?.details.trim()) missing.push("التفصيل النوعي");
    if (!disclosure?.evidence.trim()) missing.push("مرجع المستند");
    if (!disclosure?.reviewed) missing.push("مراجعة المختص");
    if (!missing.length) return;
    requirements.push({
      id: `disclosure-${required.noteClass}`,
      area: "الإيضاحات",
      item: required.title,
      detail: `الناقص: ${missing.join("، ")}`,
      requiredAction: "استكمل بيانات الإيضاح ومستنده ثم أكد المراجعة",
      responsibleParty: "العميل / فريق الإعداد",
    });
  });

  if (!zakatReadiness.ready) {
    const zakatIssues = [
      ...(zakatReadiness.issues ?? []),
      ...(zakatReadiness.missingApprovals ?? []),
    ].filter((value, index, all) => value.trim() && all.indexOf(value) === index);
    (zakatIssues.length ? zakatIssues : ["ورقة العمل تحتاج استكمال الفحوص والاعتماد"]).forEach(
      (issue, index) =>
        requirements.push({
          id: `zakat-${index + 1}`,
          area: "الزكاة",
          item: "متطلب ورقة العمل الزكوية",
          detail: issue,
          requiredAction: "استكمل المستند أو الفحص المطلوب ثم اعتمد ورقة العمل الزكوية",
          responsibleParty: "المختص الزكوي",
        }),
    );
  }

  const approval = reportApprovalReadiness(reportApproval);
  approval.missing.forEach((missing, index) =>
    requirements.push({
      id: `approval-${index + 1}`,
      area: "الاعتماد",
      item: missing,
      detail: "بيان مطلوب لإصدار النسخة النهائية",
      requiredAction: `أدخل ${missing} في قسم بيانات المنشأة والاعتماد`,
      responsibleParty: "فريق الإعداد",
    }),
  );
  return requirements;
}

export function exportClientMissingRequirementsWorkbook(
  accounts: Account[],
  company: CompanyProfile,
  cashFlowAdjustments: CashFlowAdjustment[] = [],
  noteDisclosures: NoteDisclosure[] = [],
  zakatReadiness: ZakatReadinessInput = { ready: false },
  reportApproval: ReportApproval = DEFAULT_REPORT_APPROVAL,
) {
  const requirements = clientMissingRequirements(
    accounts,
    cashFlowAdjustments,
    noteDisclosures,
    zakatReadiness,
    reportApproval,
  );
  const rows: Row[] = [
    ...companyRows(company, "قائمة نواقص العميل والتسليم"),
    ["إجمالي المتطلبات المفتوحة", requirements.length],
    [""],
    ["م", "المجال", "البند", "التفصيل", "الإجراء المطلوب", "المسؤول"],
    ...(requirements.length
      ? requirements.map((requirement, index) => [
          index + 1,
          requirement.area,
          requirement.item,
          requirement.detail,
          requirement.requiredAction,
          requirement.responsibleParty,
        ])
      : [[1, "—", "لا توجد متطلبات مفتوحة", "الحزمة مستوفية لفحوص الإصدار النهائي", "—", "—"]]),
  ];
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, sheetFrom(rows, [8, 24, 38, 72, 72, 24]), "قائمة النواقص");
  XLSX.writeFile(workbook, `قائمة-نواقص-العميل-${company.fiscalYear || ""}.xlsx`);
  return requirements.length;
}

export function createNoteDisclosure(noteClass: NoteClassification): NoteDisclosure {
  return {
    id: uid(),
    noteClass,
    accountingPolicy: "",
    details: "",
    evidence: "",
    reviewed: false,
  };
}

/** الإيضاحات ذات الرصيد في الفترة الحالية أو المقارنة هي الإيضاحات المطلوبة فعلياً. */
export function noteDisclosureRequirements(accounts: Account[]): NoteDisclosureRequirement[] {
  const income = incomeStatement(accounts);
  const position = balanceSheet(accounts);
  const lines = [
    ...position.assets,
    ...position.liabilities,
    ...position.equity.filter((line) => line.id !== "net-income"),
    ...income.revenues,
    ...income.cogs,
    ...income.selling,
    ...income.admin,
    ...income.other,
    ...income.zakat,
  ];
  return (Object.entries(NOTE_CLASSIFICATIONS) as Array<[NoteClassification, string]>)
    .map(([noteClass, title]) => {
      const related = lines.filter((line) => line.noteClass === noteClass);
      return {
        noteClass,
        title,
        currentAmount: related.reduce((total, line) => total + line.amount, 0),
        priorAmount: related.reduce((total, line) => total + line.priorAmount, 0),
      };
    })
    .filter(
      (requirement) => !isZero(requirement.currentAmount) || !isZero(requirement.priorAmount),
    );
}

const DISCLOSURE_SCHEDULE_DESCRIPTIONS: Record<NoteClassification, string> = {
  cashEquivalents: "تفصيل مكونات النقد بحسب الحساب والجهة المقابلة والمعالجة الزكوية.",
  receivables: "تفصيل الذمم المدينة حسب البند والطرف المقابل والمعالجة الزكوية.",
  inventory: "تفصيل المخزون حسب نوعه وغرض الاحتفاظ والمعالجة الزكوية.",
  propertyPlantEquipment: "تفصيل فئات الممتلكات والآلات والمعدات وصافي أرصدتها الدفترية.",
  leases: "تفصيل أرصدة عقود الإيجار بين المتداول وغير المتداول.",
  investmentProperty: "تفصيل العقارات الاستثمارية وغرض الاحتفاظ بها.",
  intangibleAssets: "تفصيل فئات الأصول غير الملموسة وغرض الاحتفاظ بها.",
  investments: "تفصيل الاستثمارات بحسب الفئة وغرض الاحتفاظ والمعالجة الزكوية.",
  relatedParties: "تفصيل أرصدة الأطراف ذات العلاقة حسب طبيعة الحساب والطرف المقابل.",
  otherAssets: "تفصيل الأصول الأخرى بحسب بند العرض وغرض الاحتفاظ.",
  payables: "تفصيل الذمم الدائنة حسب البند والطرف المقابل والمعالجة الزكوية.",
  financing: "تفصيل التمويلات بحسب التصنيف المتداول وغير المتداول.",
  employeeBenefits: "تفصيل التزامات ومصروفات منافع الموظفين حسب طبيعتها.",
  contractBalances: "تفصيل أصول والتزامات العقود بحسب بند العرض.",
  taxesZakat: "تفصيل أرصدة الزكاة والضرائب حسب النوع والمعالجة الزكوية.",
  otherLiabilities: "تفصيل الالتزامات الأخرى بين المتداول وغير المتداول.",
  equity: "تفصيل مكونات حقوق الملكية وأرصدة كل مكون.",
  revenue: "تفصيل الإيرادات بحسب بند العرض والتصنيف الضريبي والزكوي.",
  costOfRevenue: "تفصيل تكلفة الإيرادات بحسب طبيعة البند والمعالجة الضريبية والزكوية.",
  operatingExpenses: "تفصيل المصروفات التشغيلية بحسب طبيعة البند والمعالجة الضريبية والزكوية.",
  financeCosts: "تفصيل تكاليف التمويل بحسب طبيعة البند والمعالجة الضريبية والزكوية.",
  otherIncomeExpense: "تفصيل الإيرادات والمصروفات الأخرى بحسب طبيعتها ومعالجتها.",
};

const scheduleColumn = (
  key: string,
  label: string,
  kind: "text" | "amount" = "text",
): NoteDisclosureScheduleColumn => ({ key, label, kind });

const SCHEDULE_ACCOUNT_COLUMN = scheduleColumn("account", "الحساب / البند المرجعي");
const SCHEDULE_DETAIL_COLUMN = scheduleColumn("detail", "التفصيل");
const SCHEDULE_CURRENT_COLUMN = scheduleColumn("currentAmount", "الفترة الحالية", "amount");
const SCHEDULE_PRIOR_COLUMN = scheduleColumn("priorAmount", "الفترة المقارنة", "amount");

function noteScheduleColumns(noteClass: NoteClassification): NoteDisclosureScheduleColumn[] {
  const dimensions: Record<NoteClassification, NoteDisclosureScheduleColumn[]> = {
    cashEquivalents: [
      scheduleColumn("counterparty", "الجهة المقابلة"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    receivables: [
      scheduleColumn("counterparty", "الطرف المقابل"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    inventory: [
      scheduleColumn("holdingPurpose", "غرض الاحتفاظ"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    propertyPlantEquipment: [
      scheduleColumn("holdingPurpose", "غرض الاحتفاظ"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    leases: [
      scheduleColumn("maturity", "التصنيف الزمني"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    investmentProperty: [
      scheduleColumn("holdingPurpose", "غرض الاحتفاظ"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    intangibleAssets: [
      scheduleColumn("holdingPurpose", "غرض الاحتفاظ"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    investments: [
      scheduleColumn("holdingPurpose", "غرض الاحتفاظ"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    relatedParties: [
      scheduleColumn("nature", "طبيعة الرصيد"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    otherAssets: [
      scheduleColumn("holdingPurpose", "غرض الاحتفاظ"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    payables: [
      scheduleColumn("counterparty", "الطرف المقابل"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    financing: [
      scheduleColumn("maturity", "التصنيف الزمني"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    employeeBenefits: [
      scheduleColumn("maturity", "التصنيف الزمني"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    contractBalances: [
      scheduleColumn("nature", "طبيعة الرصيد"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    taxesZakat: [
      scheduleColumn("taxClass", "التصنيف الضريبي"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    otherLiabilities: [
      scheduleColumn("maturity", "التصنيف الزمني"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    equity: [
      scheduleColumn("nature", "طبيعة الرصيد"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    revenue: [
      scheduleColumn("taxClass", "التصنيف الضريبي"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    costOfRevenue: [
      scheduleColumn("taxClass", "التصنيف الضريبي"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    operatingExpenses: [
      scheduleColumn("taxClass", "التصنيف الضريبي"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    financeCosts: [
      scheduleColumn("taxClass", "التصنيف الضريبي"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
    otherIncomeExpense: [
      scheduleColumn("taxClass", "التصنيف الضريبي"),
      scheduleColumn("zakatClass", "المعالجة الزكوية"),
    ],
  };
  return [
    SCHEDULE_ACCOUNT_COLUMN,
    SCHEDULE_DETAIL_COLUMN,
    ...dimensions[noteClass],
    SCHEDULE_CURRENT_COLUMN,
    SCHEDULE_PRIOR_COLUMN,
  ];
}

/**
 * يبني جداول الإفصاح من الحسابات وتوزيعاتها، ويضيف كل تصنيف مرجعي غير مستخدم
 * كصف صفري حتى تظل بنية الإيضاح كاملة دون اختلاق حركة أو رصيد.
 */
export function noteDisclosureSchedules(accounts: Account[]): NoteDisclosureSchedule[] {
  const slices = accountPresentationSlices(accounts);
  return (Object.entries(NOTE_CLASSIFICATIONS) as Array<[NoteClassification, string]>).map(
    ([noteClass, title]) => {
      const actual = slices.filter((slice) => slice.noteClass === noteClass);
      const actualClasses = new Set(actual.map((slice) => slice.statementClass));
      const templates = (
        Object.entries(STATEMENT_CLASSIFICATIONS) as Array<
          [StatementClassification, (typeof STATEMENT_CLASSIFICATIONS)[StatementClassification]]
        >
      )
        .filter(
          ([statementClass, definition]) =>
            definition.noteClass === noteClass && !actualClasses.has(statementClass),
        )
        .map(([statementClass, definition]) => {
          const defaults = classificationDefaults(statementClass, "default");
          return {
            id: `note-template-${statementClass}`,
            code: definition.code,
            name: definition.label,
            type: defaults.type,
            statementClass,
            counterpartyClass: defaults.counterpartyClass,
            holdingPurpose: defaults.holdingPurpose,
            taxClass: defaults.taxClass,
            zakatClass: recommendedZakatClassification(statementClass),
            amount: 0,
            priorAmount: 0,
            source: "template" as const,
          };
        });
      const sources = [
        ...actual.map((slice) => ({ ...slice, source: "account" as const })),
        ...templates,
      ].sort((left, right) => {
        const orderDifference =
          STATEMENT_CLASSIFICATIONS[left.statementClass].order -
          STATEMENT_CLASSIFICATIONS[right.statementClass].order;
        return orderDifference || left.code.localeCompare(right.code, "ar");
      });
      const currentAmount = actual.reduce((total, slice) => total + slice.amount, 0);
      const priorAmount = actual.reduce((total, slice) => total + slice.priorAmount, 0);
      const rows: NoteDisclosureScheduleRow[] = sources.map((source) => {
        const definition = STATEMENT_CLASSIFICATIONS[source.statementClass];
        const zakat = ZAKAT_ACCOUNT_CLASSIFICATIONS[source.zakatClass];
        const maturity = ["currentAsset", "currentLiability"].includes(source.type)
          ? "متداول"
          : ["nonCurrentAsset", "nonCurrentLiability"].includes(source.type)
            ? "غير متداول"
            : TYPE_LABEL[source.type];
        return {
          id: source.id,
          source: source.source,
          values: {
            account: `${source.code ? `${source.code} — ` : ""}${source.name}`,
            detail: definition.label,
            nature: TYPE_LABEL[source.type],
            maturity,
            counterparty: COUNTERPARTY_CLASSIFICATIONS[source.counterpartyClass],
            holdingPurpose: HOLDING_PURPOSES[source.holdingPurpose],
            taxClass: TAX_CLASSIFICATIONS[source.taxClass],
            zakatClass: `${zakat.label} — مادة ${zakat.article}`,
            currentAmount: source.amount,
            priorAmount: source.priorAmount,
          },
        };
      });
      rows.push({
        id: `note-total-${noteClass}`,
        source: "total",
        values: {
          account: "الإجمالي",
          detail: "",
          nature: "",
          maturity: "",
          counterparty: "",
          holdingPurpose: "",
          taxClass: "",
          zakatClass: "",
          currentAmount,
          priorAmount,
        },
      });
      return {
        noteClass,
        title: `جدول تفصيلي — ${title}`,
        description: `${DISCLOSURE_SCHEDULE_DESCRIPTIONS[noteClass]} البنود المرجعية غير المستخدمة تظهر بصفر، ولا تمثل قيوداً أو أرصدة فعلية.`,
        columns: noteScheduleColumns(noteClass),
        rows,
        currentAmount,
        priorAmount,
      };
    },
  );
}

const pctText = (n: number) => `${(n * 100).toFixed(1)}%`;

export function generateNotes(
  accounts: Account[],
  company: CompanyProfile,
  disclosures: NoteDisclosure[] = [],
): FinancialNote[] {
  const income = incomeStatement(accounts);
  const bs = balanceSheet(accounts);
  const tb = trialBalanceTotals(accounts);
  const normalized = accounts.map(normalizeAccountClassification);
  const disclosureSchedules = new Map(
    noteDisclosureSchedules(accounts).map((schedule) => [schedule.noteClass, schedule]),
  );
  const statementLines = [
    ...bs.assets,
    ...bs.liabilities,
    ...bs.equity.filter((line) => line.id !== "net-income"),
    ...income.revenues,
    ...income.cogs,
    ...income.selling,
    ...income.admin,
    ...income.other,
    ...income.zakat,
  ];
  const requiredNoteClasses = new Set(
    noteDisclosureRequirements(accounts).map((requirement) => requirement.noteClass),
  );
  const notes: FinancialNote[] = [
    {
      id: "summary",
      title: "ملخص أرقام مستخرجة من ميزان المراجعة — مسودة للمراجعة",
      body: `المنشأة: ${company.name || "—"}، السنة: ${company.fiscalYear || "—"}. إجمالي المدين ${fmt(tb.totalDebit)} ر.س وإجمالي الدائن ${fmt(tb.totalCredit)} ر.س. الإيرادات ${fmt(income.totalRevenue)} ر.س، مصروف الزكاة المسجل ${fmt(income.totalZakat)} ر.س، وصافي نتيجة الفترة ${fmt(income.netIncome)} ر.س. الأصول ${fmt(bs.totalAssets)} ر.س، الالتزامات ${fmt(bs.totalLiabilities)} ر.س، وحقوق الملكية شاملة نتيجة الفترة ${fmt(bs.totalEquity)} ر.س. هذه مسودة أرقام فقط؛ تحتاج السياسات والإفصاحات والأحداث اللاحقة إلى إثبات ومراجعة مستقلة.`,
    },
  ];
  (Object.entries(NOTE_CLASSIFICATIONS) as Array<[NoteClassification, string]>).forEach(
    ([noteClass, title]) => {
      const lines = statementLines.filter((line) => line.noteClass === noteClass);
      if (!lines.length) return;
      const currentAmount = lines.reduce((total, line) => total + line.amount, 0);
      const priorAmount = lines.reduce((total, line) => total + line.priorAmount, 0);
      const lineDetails = lines
        .map((line) => `${line.name}: ${fmt(line.amount)} ر.س (مقارن ${fmt(line.priorAmount)} ر.س)`)
        .join("؛ ");
      const accountDetails = normalized
        .flatMap((account) => {
          if (!account.allocations?.length)
            return account.noteClass === noteClass
              ? [`${account.code ? `${account.code} — ` : ""}${account.name}`]
              : [];
          return account.allocations
            .map(normalizeAccountAllocation)
            .filter((allocation) => allocation.noteClass === noteClass)
            .map(
              (allocation) =>
                `${account.code ? `${account.code} — ` : ""}${account.name}${allocation.label ? ` (${allocation.label})` : ""}: ${fmt(parseAmount(allocation.amount))} ر.س`,
            );
        })
        .join("، ");
      const disclosure = disclosures.find((item) => item.noteClass === noteClass);
      const disclosureText = disclosure
        ? ` السياسة المحاسبية: ${disclosure.accountingPolicy || "غير مستكملة"}. التفصيل النوعي: ${disclosure.details || "غير مستكمل"}. مرجع المستند: ${disclosure.evidence || "غير مرفق"}. حالة المراجعة: ${disclosure.reviewed ? "راجعه المختص" : "لم يراجعه المختص"}.`
        : requiredNoteClasses.has(noteClass)
          ? " لم تستكمل إجابات هذا الإيضاح الجوهري بعد."
          : " لا يوجد رصيد حالي أو مقارن يتطلب تفصيلاً نوعياً إضافياً.";
      notes.push({
        id: `note-${noteClass}`,
        title: `إيضاح — ${title}`,
        body: `${lineDetails}. الحسابات المرتبطة بهذا الإيضاح: ${accountDetails || "لا توجد حسابات ذات رصيد، وتعرض البنود بقيمة صفر"}.${disclosureText}`,
        noteClass,
        currentAmount,
        priorAmount,
        schedule: disclosureSchedules.get(noteClass)!,
      });
    },
  );
  const required = noteDisclosureRequirements(accounts);
  const incomplete = required.filter((requirement) => {
    const disclosure = disclosures.find((item) => item.noteClass === requirement.noteClass);
    return (
      !disclosure?.accountingPolicy.trim() ||
      !disclosure.details.trim() ||
      !disclosure.evidence.trim() ||
      !disclosure.reviewed
    );
  });
  if (incomplete.length)
    notes.push({
      id: "disclosure-readiness",
      title: "إيضاحات جوهرية غير مكتملة",
      body: `يلزم استكمال السياسة والتفصيل والمستند والمراجعة للإيضاحات التالية قبل الاعتماد: ${incomplete.map((item) => item.title).join("، ")}.`,
    });
  const anomalies = detectAnomalies(accounts);
  if (anomalies.length)
    notes.push({ id: "anomalies", title: "فحوص أولية تحتاج مراجعة", body: anomalies.join(" · ") });
  const classificationExceptions = accounts.filter(
    (account) => accountClassificationIssues(account).length > 0,
  );
  if (classificationExceptions.length)
    notes.push({
      id: "mapping-review",
      title: "استثناءات تصنيف ميزان المراجعة",
      body: classificationExceptions
        .map(
          (account) =>
            `${account.code ? `${account.code} — ` : ""}${account.name}: ${accountClassificationIssues(account).join("، ")}`,
        )
        .join("، "),
    });
  return notes;
}

/** ملاحظات آلية على الأرصدة الشاذة في ميزان المراجعة */
export function detectAnomalies(accounts: Account[]): string[] {
  const out: string[] = [];
  const is = incomeStatement(accounts);
  const tb = trialBalanceTotals(accounts);
  if (!tb.balanced) out.push(`ميزان المراجعة غير متوازن بفرق ${fmt(tb.variance)} ر.س`);
  if (!tb.priorBalanced)
    out.push(`ميزان المراجعة المقارن غير متوازن بفرق ${fmt(tb.priorVariance)} ر.س`);
  const position = balanceSheet(accounts);
  if (!position.priorBalanced)
    out.push(`المركز المالي المقارن غير متوازن بفرق ${fmt(position.priorVariance)} ر.س`);
  for (const a of accounts) {
    const d = parseAmount(a.debit);
    const c = parseAmount(a.credit);
    if (d > 0 && c > 0) out.push(`الحساب «${a.name}» يحمل رصيدًا مدينًا ودائنًا في آنٍ واحد`);
    if (!a.name.trim() && (d || c)) out.push("يوجد حساب بمبلغ دون اسم");
    if ((isAssetType(a.type) || isExpenseType(a.type)) && debitBalance(a) < 0)
      out.push(`الحساب «${a.name}» ذو طبيعة مدينة لكنه يظهر برصيد دائن`);
    if (
      (isLiabilityType(a.type) || a.type === "equity" || a.type === "revenue") &&
      creditBalance(a) < 0
    )
      out.push(`الحساب «${a.name}» ذو طبيعة دائنة لكنه يظهر برصيد مدين`);
  }
  if (is.totalRevenue && is.grossMargin < 0)
    out.push("مجمل الربح سالب: تكلفة الإيرادات تتجاوز الإيرادات");
  if (is.totalRevenue && is.totalOperatingExpenses / is.totalRevenue > 0.6)
    out.push("المصاريف التشغيلية تتجاوز 60% من الإيرادات وتستدعي التحليل");
  if (!accounts.some((a) => a.type === "cogs") && is.totalRevenue)
    out.push("لا توجد حسابات تكلفة إيرادات مقابل الإيرادات المسجلة");
  return out;
}
