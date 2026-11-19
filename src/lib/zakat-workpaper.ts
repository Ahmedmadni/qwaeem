import {
  ZAKAT_ACCOUNT_CLASSIFICATIONS,
  accountPresentationSlices,
  balanceSheet,
  creditBalance,
  debitBalance,
  incomeStatement,
  isAssetType,
  isLiabilityType,
  parseAmount,
  trialBalanceTotals,
  zakatFinancialLinkage,
  type Account,
  type CompanyProfile,
} from "./accounting.ts";

// هذه التصنيفات مراجع أولية للمواد، ولا تعني تحقق شروط الحسم أو الإضافة.
export const ZAKAT_RULES = {
  liability: { label: "التزامات قابلة للنظر في الإضافة", kind: "addition", article: "23، 25، 29" },
  profit: { label: "تسوية صافي الربح/الخسارة المعدل", kind: "profit", article: "23، 60–65" },
  provision: { label: "مخصصات في حكم حقوق الملكية", kind: "addition", article: "24" },
  equityEquivalent: {
    label: "بنود أخرى في حكم حقوق الملكية",
    kind: "addition",
    article: "28، 30، 36",
  },
  equityTreatment: {
    label: "فحص معالجة حقوق الملكية",
    kind: "equityReview",
    article: "37–41",
  },
  fixedAsset: { label: "أصول ثابتة قابلة للنظر في الحسم", kind: "deduction", article: "26، 49" },
  intangible: {
    label: "أصول غير ملموسة قابلة للنظر في الحسم",
    kind: "deduction",
    article: "26، 50",
  },
  investment: {
    label: "استثمارات قابلة للنظر في الحسم",
    kind: "deduction",
    article: "26، 42–47، 77",
  },
  receivable: {
    label: "أرصدة مدينة قابلة للنظر في الحسم",
    kind: "deduction",
    article: "31–35",
  },
  specialAsset: {
    label: "أصول خاصة قابلة للنظر في الحسم",
    kind: "deduction",
    article: "26، 51–56",
  },
} as const;

export type ZakatRule = keyof typeof ZAKAT_RULES;

export const ZAKAT_PROFIT_ADJUSTMENTS = {
  unreportedRevenue: {
    label: "إيرادات غير مصرح بها",
    article: "60",
    sign: "positive",
  },
  overstatedExpense: {
    label: "مصروفات مضخمة مقارنة بالمعلومات الثابتة",
    article: "61",
    sign: "positive",
  },
  unsupportedExpense: {
    label: "مصروف غير مستوفٍ لشروط القبول",
    article: "62",
    sign: "positive",
  },
  badDebtDisallowance: {
    label: "دين معدوم غير مستوفٍ لشروط القبول",
    article: "65",
    sign: "positive",
  },
  revaluation: {
    label: "إعادة تقييم مصروف أو إيراد للقيمة الحقيقية",
    article: "64",
    sign: "signed",
  },
  otherDocumented: {
    label: "تسوية أخرى موثقة على نتيجة النشاط",
    article: "23، 64",
    sign: "signed",
  },
  legacy: {
    label: "تسوية مرحّلة من نسخة قديمة — تحتاج إعادة تصنيف",
    article: "—",
    sign: "signed",
  },
} as const;

export type ZakatProfitAdjustment = keyof typeof ZAKAT_PROFIT_ADJUSTMENTS;

export interface Article60Details {
  declaredRevenue: string;
  verifiedRevenue: string;
  declaredGrossProfit: string;
}

export interface Article61Details {
  declaredExpense: string;
  verifiedExpense: string;
}

export const EXPENSE_CATEGORIES = {
  general: { label: "مصروف عام خاضع لشروط المادة 62", article: "62", special: false },
  depreciation: { label: "قسط استهلاك سنوي لأصل ثابت", article: "48، 63", special: true },
  employeeHousingFinance: {
    label: "عوائد تمويل مساكن الموظفين",
    article: "54، 63",
    special: true,
  },
  ownerWages: { label: "أجور وبدلات المالك المسجلة بالتأمينات", article: "63", special: true },
  boardRemuneration: { label: "مكافآت أعضاء مجلس الإدارة", article: "63", special: true },
  wageDifference: { label: "فرق أجور يزيد عن المسجل بالتأمينات", article: "63", special: true },
  donation: { label: "تبرع مدفوع لجهة مرخصة داخل المملكة", article: "63", special: true },
  employeeEducation: { label: "مصروفات دراسة أبناء الموظفين", article: "63", special: true },
  provision: { label: "مخصص مكوّن خلال العام", article: "63", special: true },
  zakatIncomeTax: { label: "زكاة أو ضريبة دخل مسددة", article: "63", special: true },
} as const;

export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;

export interface ExpenseAcceptanceDetails {
  expenseAmount: string;
  actual: boolean;
  activityRelated: boolean;
  documented: boolean;
  category: ExpenseCategory;
  categoryConditionsVerified: boolean;
}

export interface Article64Details {
  itemKind: "revenue" | "expense";
  recordedAmount: string;
  trueAmount: string;
  valuationBasis: string;
}

export const FIXED_ASSET_CATEGORIES = {
  netFixedAssets: { label: "صافي الأصول الثابتة", article: "49", special: false },
  assetPurchaseAdvances: { label: "دفعات شراء أصول ثابتة", article: "49", special: false },
  spareParts: { label: "مواد غير معدة للبيع كقطع الغيار", article: "49، 52", special: false },
  financeLeaseBot: {
    label: "أصل ممول بعقد تأجير تمويلي لمشروع BOT ونحوه",
    article: "49، 74",
    special: true,
  },
  constructionInProgress: {
    label: "إنشاءات رأسمالية أو مشروع تحت الإنشاء للاستخدام",
    article: "49",
    special: false,
  },
  rightOfUse: { label: "أصل حق استخدام غير متداول", article: "49", special: false },
  contractCosts: { label: "تكاليف عقد غير متداولة", article: "49", special: false },
  investmentProperty: {
    label: "عقار استثماري غير متداول وغير معد للبيع",
    article: "49",
    special: false,
  },
  rawLand: { label: "أرض خام مستخدمة في النشاط وغير معدة للبيع", article: "49", special: false },
  employeeHousing: {
    label: "برنامج تملك مساكن الموظفين",
    article: "49، 53، 54",
    special: true,
  },
} as const;

export type FixedAssetCategory = keyof typeof FIXED_ASSET_CATEGORIES;

export interface FixedAssetDeductionDetails {
  netBookValue: string;
  category: FixedAssetCategory;
  listedInStatements: boolean;
  heldForUse: boolean;
  registeredToTaxpayer: boolean;
  unregisteredException:
    "none" | "transferObstacle" | "businessUse" | "capitalContribution" | "recognizedIncomeExpense";
  categoryConditionsVerified: boolean;
}

export interface IntangibleDeductionDetails {
  netBookValue: string;
  listedInStatements: boolean;
  heldForNonTrading: boolean;
}

export const INVESTMENT_CATEGORIES = {
  localEntity: { label: "استثمار في منشأة داخل المملكة", article: "43" },
  foreignEntity: { label: "استثمار في منشأة خارج المملكة", article: "44، 46" },
  domesticFund: { label: "وحدات في صندوق استثمار داخل المملكة", article: "45، 77" },
  financeFund: { label: "وحدات في صندوق تمويل", article: "42، 45" },
  nonSubjectEntity: { label: "استثمار في منشأة غير خاضعة للزكاة", article: "47" },
  foreignWhollyZakatOwned: {
    label: "منشأة أجنبية مملوكة بالكامل لمكلفين خاضعين للزكاة",
    article: "43، 47",
  },
} as const;

export type InvestmentCategory = keyof typeof INVESTMENT_CATEGORIES;

export interface InvestmentDeductionDetails {
  carryingAmount: string;
  category: InvestmentCategory;
  classifiedNonCurrent: boolean;
  heldForNonTrading: boolean;
  investeeRegistered: boolean;
  investeeSubjectToZakat: boolean;
  zakatPaidSeparately: boolean;
  auditorCertified: boolean;
  minimumBaseApplied: boolean;
  fundOwnerZakatIncluded: boolean;
  whollyOwnedByZakatTaxpayers: boolean;
  article46Alternative: boolean;
  ownershipPercent: string;
  unableCalculateZakat: boolean;
  unableAccessDetails: boolean;
  unableProvideAuditor: boolean;
}

export const LIABILITY_CATEGORIES = {
  nonCurrentDebt: { label: "دين غير متداول", article: "29" },
  customerAdvance: { label: "دفعة مقدمة من عميل مصنفة غير متداولة", article: "29" },
  endOfServiceProvision: { label: "مخصص مكافأة نهاية الخدمة", article: "24، 29" },
  statutoryLeaveProvision: { label: "مخصص الإجازات النظامية وما في حكمه", article: "24، 29" },
  deferredTax: { label: "التزام ضريبي مؤجل", article: "29" },
  contractLiability: { label: "التزام عقد", article: "29" },
  leaseLiability: { label: "التزام عقد إيجار", article: "29" },
  negativeDerivative: { label: "أداة مالية مشتقة سالبة", article: "29" },
  partnerLoan: { label: "قرض شريك مستوفٍ لشروط اعتباره التزاماً", article: "30" },
  currentLiabilityExcess: {
    label: "زيادة الالتزامات المتداولة على الأصول المتداولة",
    article: "29",
  },
  renewedCurrentDebt: { label: "دين متداول مجدد أو معاد جدولته", article: "29" },
} as const;

export type LiabilityCategory = keyof typeof LIABILITY_CATEGORIES;

export interface LiabilityAdditionDetails {
  closingBalance: string;
  category: LiabilityCategory;
  currentAssets: string;
  currentLiabilities: string;
  renewedSameCreditorPurpose: boolean;
  companyKind: "notApplicable" | "listed" | "unlisted" | "singleOwner";
  auditedStatements: boolean;
  classifiedAsLiability: boolean;
  fixedRepaymentTerm: boolean;
  marketRateReturn: boolean;
  notSoleControl: boolean;
}

export const PROVISION_CATEGORIES = {
  general: { label: "مخصص عام في حكم حقوق الملكية", article: "24" },
  endOfService: { label: "مخصص مكافأة نهاية الخدمة", article: "24، 29" },
  statutoryLeave: { label: "مخصص الإجازات النظامية وما في حكمه", article: "24، 29" },
  independentThirdPartyDebt: { label: "مخصص يمثل ديناً مستقراً لغير المالك", article: "24، 29" },
} as const;

export type ProvisionCategory = keyof typeof PROVISION_CATEGORIES;

export interface ProvisionAdditionDetails {
  closingBalance: string;
  category: ProvisionCategory;
}

export const EQUITY_EQUIVALENT_CATEGORIES = {
  partnerLoan: { label: "قرض شريك يعامل كحقوق ملكية", article: "28، 30" },
  pendingDistribution: { label: "أرباح تحت التوزيع لم تودع خلال العام", article: "28، 36" },
  otherReclassified: { label: "بند آخر أعيد تصنيفه في حكم حقوق الملكية", article: "28" },
} as const;

export type EquityEquivalentCategory = keyof typeof EQUITY_EQUIVALENT_CATEGORIES;

export interface EquityEquivalentDetails {
  closingBalance: string;
  category: EquityEquivalentCategory;
  companyKind: "listed" | "unlisted" | "singleOwner";
  auditedStatements: boolean;
  classifiedAsLiability: boolean;
  fixedRepaymentTerm: boolean;
  marketRateReturn: boolean;
  notSoleControl: boolean;
  authorityDistributionDecision: boolean;
  depositedDuringYear: boolean;
  classificationBasis: string;
}

export const EQUITY_TREATMENT_CATEGORIES = {
  distributedProfit: { label: "أرباح موزعة فعلياً", article: "37" },
  realizedUnrealizedProfit: { label: "أرباح محققة أو غير محققة", article: "38" },
  carriedLoss: { label: "خسارة مرحلة", article: "39" },
  treasuryShares: { label: "أسهم خزينة", article: "40" },
  employeeShareProgram: { label: "أسهم خزينة لبرنامج الموظفين", article: "41" },
} as const;

export type EquityTreatmentCategory = keyof typeof EQUITY_TREATMENT_CATEGORIES;

export interface EquityTreatmentDetails {
  amount: string;
  category: EquityTreatmentCategory;
  authorityDecision: boolean;
  paidDuringYear: boolean;
  noTaxAvoidancePurpose: boolean;
  includedInEquity: boolean;
  classifiedInEquity: boolean;
  extraordinaryAssemblyApproved: boolean;
  approvedEmployeePolicy: boolean;
}

export const RECEIVABLE_CATEGORIES = {
  partnerLoan: { label: "قرض شريك مدين أو تمويل مساند", article: "31" },
  governmentOverdue: { label: "مستحق حكومي متأخر", article: "32" },
  otherLoan: { label: "قرض مدين آخر", article: "33" },
  financeLeaseAsset: { label: "أصل مؤجر تمويلياً", article: "35، 74" },
} as const;

export type ReceivableCategory = keyof typeof RECEIVABLE_CATEGORIES;

export interface ReceivableDeductionDetails {
  carryingAmount: string;
  category: ReceivableCategory;
  borrowerKind: "notApplicable" | "listed" | "unlisted" | "singleOwner";
  borrowerFinancialStatements: boolean;
  repaymentTermUnspecified: boolean;
  returnNotMarketRate: boolean;
  taxpayerFullControl: boolean;
  borrowerRegistered: boolean;
  borrowerSubjectToZakat: boolean;
  governmentDelayProven: boolean;
  entitlementDocuments: boolean;
  classifiedCurrent: boolean;
  financeLeaseBotProject: boolean;
  noOffsetApplied: boolean;
}

export const SPECIAL_ASSET_CATEGORIES = {
  biologicalAsset: { label: "أصل حيوي غير متداول وغير معد للبيع", article: "51" },
  spareParts: { label: "مواد غير معدة للبيع كقطع الغيار", article: "49، 52" },
  rawMaterials: { label: "مواد خام متداولة لا تدخل في المنتج النهائي", article: "52" },
  employeeHousing: { label: "مساكن مملوكة لتوفير سكن الموظفين", article: "53" },
  employeeHousingLoan: { label: "قرض ضمن برنامج دعم مساكن الموظفين", article: "54" },
  sukukBond: { label: "صك أو سند غير حكومي يعامل كرأس مال", article: "55" },
  statutoryDeposit: { label: "وديعة نظامية إلزامية دون عائد", article: "56" },
  deferredTaxAsset: { label: "أصل ضريبي مؤجل", article: "26" },
} as const;

export type SpecialAssetCategory = keyof typeof SPECIAL_ASSET_CATEGORIES;

export interface SpecialAssetDeductionDetails {
  carryingAmount: string;
  category: SpecialAssetCategory;
  listedInStatements: boolean;
  classifiedNonCurrent: boolean;
  heldForSale: boolean;
  notForSale: boolean;
  notPartOfFinalProduct: boolean;
  employeeHousingPurpose: boolean;
  interestFreeOrDeferredSale: boolean;
  noFinancialProfitOrExtraFees: boolean;
  unitPriceNotAboveCost: boolean;
  noEarlyTerminationExtras: boolean;
  heldForNonTrading: boolean;
  issuerTreatsAsCapital: boolean;
  issuerDeclaration: boolean;
  legallyRequiredDeposit: boolean;
  noReturn: boolean;
}

export interface BadDebtDetails {
  debtAmount: string;
  annualRevenue: string;
  auditorCertificate: boolean;
  revenueRecognized: boolean;
  businessRelated: boolean;
  notRelatedParty: boolean;
  finalInsolvencyJudgment: boolean;
}

export const EMPTY_ARTICLE_60: Article60Details = {
  declaredRevenue: "0.00",
  verifiedRevenue: "0.00",
  declaredGrossProfit: "0.00",
};

export const EMPTY_ARTICLE_61: Article61Details = {
  declaredExpense: "0.00",
  verifiedExpense: "0.00",
};

export const EMPTY_EXPENSE_ACCEPTANCE: ExpenseAcceptanceDetails = {
  expenseAmount: "0.00",
  actual: false,
  activityRelated: false,
  documented: false,
  category: "general",
  categoryConditionsVerified: false,
};

export const EMPTY_ARTICLE_64: Article64Details = {
  itemKind: "expense",
  recordedAmount: "0.00",
  trueAmount: "0.00",
  valuationBasis: "",
};

export const EMPTY_FIXED_ASSET_DEDUCTION: FixedAssetDeductionDetails = {
  netBookValue: "0.00",
  category: "netFixedAssets",
  listedInStatements: false,
  heldForUse: false,
  registeredToTaxpayer: true,
  unregisteredException: "none",
  categoryConditionsVerified: false,
};

export const EMPTY_INTANGIBLE_DEDUCTION: IntangibleDeductionDetails = {
  netBookValue: "0.00",
  listedInStatements: false,
  heldForNonTrading: false,
};

export const EMPTY_INVESTMENT_DEDUCTION: InvestmentDeductionDetails = {
  carryingAmount: "0.00",
  category: "localEntity",
  classifiedNonCurrent: false,
  heldForNonTrading: false,
  investeeRegistered: false,
  investeeSubjectToZakat: false,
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

export const EMPTY_LIABILITY_ADDITION: LiabilityAdditionDetails = {
  closingBalance: "0.00",
  category: "nonCurrentDebt",
  currentAssets: "0.00",
  currentLiabilities: "0.00",
  renewedSameCreditorPurpose: false,
  companyKind: "notApplicable",
  auditedStatements: false,
  classifiedAsLiability: false,
  fixedRepaymentTerm: false,
  marketRateReturn: false,
  notSoleControl: false,
};

export const EMPTY_PROVISION_ADDITION: ProvisionAdditionDetails = {
  closingBalance: "0.00",
  category: "general",
};

export const EMPTY_EQUITY_EQUIVALENT: EquityEquivalentDetails = {
  closingBalance: "0.00",
  category: "partnerLoan",
  companyKind: "unlisted",
  auditedStatements: false,
  classifiedAsLiability: false,
  fixedRepaymentTerm: false,
  marketRateReturn: false,
  notSoleControl: false,
  authorityDistributionDecision: false,
  depositedDuringYear: false,
  classificationBasis: "",
};

export const EMPTY_EQUITY_TREATMENT: EquityTreatmentDetails = {
  amount: "0.00",
  category: "distributedProfit",
  authorityDecision: false,
  paidDuringYear: false,
  noTaxAvoidancePurpose: false,
  includedInEquity: false,
  classifiedInEquity: false,
  extraordinaryAssemblyApproved: false,
  approvedEmployeePolicy: false,
};

export const EMPTY_RECEIVABLE_DEDUCTION: ReceivableDeductionDetails = {
  carryingAmount: "0.00",
  category: "partnerLoan",
  borrowerKind: "notApplicable",
  borrowerFinancialStatements: false,
  repaymentTermUnspecified: false,
  returnNotMarketRate: false,
  taxpayerFullControl: false,
  borrowerRegistered: false,
  borrowerSubjectToZakat: false,
  governmentDelayProven: false,
  entitlementDocuments: false,
  classifiedCurrent: false,
  financeLeaseBotProject: false,
  noOffsetApplied: false,
};

export const EMPTY_SPECIAL_ASSET_DEDUCTION: SpecialAssetDeductionDetails = {
  carryingAmount: "0.00",
  category: "biologicalAsset",
  listedInStatements: false,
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

export const EMPTY_BAD_DEBT: BadDebtDetails = {
  debtAmount: "0.00",
  annualRevenue: "0.00",
  auditorCertificate: false,
  revenueRecognized: false,
  businessRelated: false,
  notRelatedParty: false,
  finalInsolvencyJudgment: false,
};

export const FINANCE_SOURCE_FIELDS = {
  longTermFinancing: "تمويلات والتزامات تمويلية تستحق بعد سنة أو أكثر",
  issuedDebtInstruments: "أدوات دين مصدرة كالصكوك والسندات المستحقة بعد سنة أو أكثر",
  negativeDerivatives: "القيمة العادلة السالبة للمشتقات المستحقة بعد سنة أو أكثر",
  fundUnitHolderNetAssets: "صافي الموجودات العائدة لمالكي وحدات صناديق التمويل",
  qualifyingFundSources: "مصادر أموال صناديق التمويل المؤهلة الأخرى",
} as const;

export const FINANCE_NON_ZAKAT_ASSET_FIELDS = {
  fixedAndIntangibleAssets: "صافي الأصول الثابتة وغير الملموسة وما في حكمها",
  foreclosedRealEstate: "عقارات آلت بالتنفيذ على رهن",
  domesticZakatInvestments: "استثمارات محلية خاضعة للزكاة",
  registeredFinanceFunds: "استثمارات في صناديق تمويل مسجلة لدى الهيئة",
  domesticInvestmentFunds: "استثمارات في صناديق استثمارية داخل المملكة",
  foreignInvestmentsZakatPaid: "استثمارات خارجية سددت زكاتها بشكل مستقل",
  longTermFinanceReceivables: "تمويلات وديون مقدمة تستحق بعد سنة أو أكثر",
  qualifyingDebtInvestments: "استثمارات أدوات دين مؤهلة للحسم",
  governmentDebtInstruments: "أدوات دين حكومية تتحمل الدولة زكاتها",
  capitalTreatedSukukBonds: "صكوك وسندات تعامل لدى المصدر معاملة رأس المال",
  positiveDerivatives: "القيمة العادلة الموجبة للمشتقات المستحقة بعد سنة أو أكثر",
  statutoryDeposit: "الوديعة النظامية لدى البنك المركزي السعودي",
} as const;

export type FinanceSourceField = keyof typeof FINANCE_SOURCE_FIELDS;
export type FinanceNonZakatAssetField = keyof typeof FINANCE_NON_ZAKAT_ASSET_FIELDS;

export interface FinanceActivityDetails {
  sources: Record<FinanceSourceField, string>;
  nonZakatAssets: Record<FinanceNonZakatAssetField, string>;
  auditedNetValuesConfirmed: boolean;
  sourceEligibilityReviewed: boolean;
  assetEligibilityReviewed: boolean;
  evidence: string;
}

const zeroFinanceSources = (): Record<FinanceSourceField, string> => ({
  longTermFinancing: "0.00",
  issuedDebtInstruments: "0.00",
  negativeDerivatives: "0.00",
  fundUnitHolderNetAssets: "0.00",
  qualifyingFundSources: "0.00",
});

const zeroFinanceNonZakatAssets = (): Record<FinanceNonZakatAssetField, string> => ({
  fixedAndIntangibleAssets: "0.00",
  foreclosedRealEstate: "0.00",
  domesticZakatInvestments: "0.00",
  registeredFinanceFunds: "0.00",
  domesticInvestmentFunds: "0.00",
  foreignInvestmentsZakatPaid: "0.00",
  longTermFinanceReceivables: "0.00",
  qualifyingDebtInvestments: "0.00",
  governmentDebtInstruments: "0.00",
  capitalTreatedSukukBonds: "0.00",
  positiveDerivatives: "0.00",
  statutoryDeposit: "0.00",
});

export const DEFAULT_FINANCE_ACTIVITY: FinanceActivityDetails = {
  sources: zeroFinanceSources(),
  nonZakatAssets: zeroFinanceNonZakatAssets(),
  auditedNetValuesConfirmed: false,
  sourceEligibilityReviewed: false,
  assetEligibilityReviewed: false,
  evidence: "",
};

export interface EstimatedActivityDetails {
  vatTaxableSales: string;
  vatZeroRatedSales: string;
  vatExemptSales: string;
  rettEconomicSales: string;
  averageEmployees: string;
  imports: string;
  vatPurchases: string;
  pointOfSaleSales: string;
  etimadSales: string;
  exportSales: string;
  privateContractSales: string;
  authorityAssessedSales: string;
  registeredCapital: string;
  voluntaryZakat: string;
  sourceDataReviewed: boolean;
  capitalVerified: boolean;
  authorityAdjustmentsReviewed: boolean;
  evidence: string;
}

export const DEFAULT_ESTIMATED_ACTIVITY: EstimatedActivityDetails = {
  vatTaxableSales: "0.00",
  vatZeroRatedSales: "0.00",
  vatExemptSales: "0.00",
  rettEconomicSales: "0.00",
  averageEmployees: "0",
  imports: "0.00",
  vatPurchases: "0.00",
  pointOfSaleSales: "0.00",
  etimadSales: "0.00",
  exportSales: "0.00",
  privateContractSales: "0.00",
  authorityAssessedSales: "0.00",
  registeredCapital: "0.00",
  voluntaryZakat: "0.00",
  sourceDataReviewed: false,
  capitalVerified: false,
  authorityAdjustmentsReviewed: false,
  evidence: "",
};

export const ESTIMATED_SALES_BASIS_LABELS = {
  vatAndRett: "إقرارات ضريبة القيمة المضافة والتصرفات العقارية",
  employees: "متوسط عدد الموظفين × 6,000 ريال",
  imports: "قيمة الاستيرادات × 115%",
  purchases: "مشتريات ضريبة القيمة المضافة × 115%",
  directSales: "نقاط البيع واعتماد والتصدير والعقود الأهلية",
  authority: "المبيعات المعتمدة أو المعدلة من الهيئة",
} as const;

export const CONSOLIDATED_ELIMINATION_CATEGORIES = {
  receivablePayable: "ذمم وقروض وأرصدة بينية",
  investmentEquity: "استثمار مقابل حقوق ملكية",
  revenueExpense: "إيرادات ومصروفات بينية",
  unrealizedProfit: "أرباح غير محققة في أصول أو مخزون المجموعة",
} as const;

export type ConsolidatedEliminationCategory = keyof typeof CONSOLIDATED_ELIMINATION_CATEGORIES;

export interface ConsolidatedGroupMember {
  id: string;
  name: string;
  registrationNumber: string;
  jurisdiction: "saudi" | "foreign";
  role: "parent" | "subsidiary" | "peer";
  directOwnershipPercent: string;
  indirectGroupOwnershipPercent: string;
  financeActivity: boolean;
  informationReturnConfirmed: boolean;
}

export interface ConsolidatedElimination {
  id: string;
  category: ConsolidatedEliminationCategory;
  debitMemberId: string;
  creditMemberId: string;
  amount: string;
  evidence: string;
  reviewed: boolean;
}

export interface ConsolidatedFilingDetails {
  structure: "holding" | "samePartners";
  members: ConsolidatedGroupMember[];
  eliminations: ConsolidatedElimination[];
  samePartnersOwnershipConfirmed: boolean;
  consolidatedStatementsConfirmed: boolean;
  periodsAligned: boolean;
  intercompanyBalancesEliminated: boolean;
  relatedPartyPricingReviewed: boolean;
  financeTreatmentReviewed: boolean;
  noWithdrawalWithoutApprovalConfirmed: boolean;
  evidence: string;
}

export const DEFAULT_CONSOLIDATED_FILING: ConsolidatedFilingDetails = {
  structure: "holding",
  members: [],
  eliminations: [],
  samePartnersOwnershipConfirmed: false,
  consolidatedStatementsConfirmed: false,
  periodsAligned: false,
  intercompanyBalancesEliminated: false,
  relatedPartyPricingReviewed: false,
  financeTreatmentReviewed: false,
  noWithdrawalWithoutApprovalConfirmed: false,
  evidence: "",
};

export interface MergerParty {
  id: string;
  name: string;
  registrationNumber: string;
  role: "acquirer" | "predecessor";
  lastFiledReturnDate: string;
}

export interface MergerDetails {
  transactionType: "newEntity" | "acquisition";
  effectiveDate: string;
  legalReference: string;
  parties: MergerParty[];
  newEntityDocumentsVerified: boolean;
  fiscalYearVerified: boolean;
  lastReturnVerified: boolean;
  balancesTransferredAndReconciled: boolean;
  ownershipAtYearEndReviewed: boolean;
}

export const DEFAULT_MERGER_DETAILS: MergerDetails = {
  transactionType: "newEntity",
  effectiveDate: "",
  legalReference: "",
  parties: [],
  newEntityDocumentsVerified: false,
  fiscalYearVerified: false,
  lastReturnVerified: false,
  balancesTransferredAndReconciled: false,
  ownershipAtYearEndReviewed: false,
};

export interface FilingComplianceDetails {
  plannedSubmissionDate: string;
  authorityDeadline: string;
  attachmentReference: string;
  authorizedSubmitterName: string;
  portalReturnReconciled: boolean;
  supportingDocumentsComplete: boolean;
  arabicDocumentsConfirmed: boolean;
  authorizedCapacityConfirmed: boolean;
  paymentReady: boolean;
  recordsRetentionConfirmed: boolean;
  accuracyRepresentationConfirmed: boolean;
}

export const DEFAULT_FILING_COMPLIANCE: FilingComplianceDetails = {
  plannedSubmissionDate: "",
  authorityDeadline: "",
  attachmentReference: "",
  authorizedSubmitterName: "",
  portalReturnReconciled: false,
  supportingDocumentsComplete: false,
  arabicDocumentsConfirmed: false,
  authorizedCapacityConfirmed: false,
  paymentReady: false,
  recordsRetentionConfirmed: false,
  accuracyRepresentationConfirmed: false,
};

export interface ZakatRuleSet {
  id: string;
  version: string;
  label: string;
  regulation: string;
  decision: string;
  amendmentDecision: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  status: "active" | "superseded";
  verifiedAt: string;
  authorityUrl: string;
  documentUrl: string;
}

/**
 * سجل إصدارات قواعد الاحتساب المعتمدة داخل التطبيق.
 *
 * يثبت المعرّف داخل ملف المشروع ومخرجاته حتى لا تتغير نتيجة فترة محفوظة
 * بصمت عند تحديث القواعد مستقبلاً. تاريخ التحقق أدناه هو تاريخ مراجعة المصدر
 * الرسمي، وليس تاريخ إصدار اللائحة.
 */
export const ZAKAT_RULE_SETS = {
  "zatca-zakat-1445-amended-1248-v1": {
    id: "zatca-zakat-1445-amended-1248-v1",
    version: "1445-1248-v1",
    label: "اللائحة التنفيذية لجباية الزكاة 1445هـ — النص الموحد المعدل",
    regulation: "اللائحة التنفيذية لجباية الزكاة الصادرة عام 1445هـ",
    decision: "قرار وزير المالية رقم (1007) وتاريخ 1445/08/19هـ",
    amendmentDecision: "معدلة بقرار وزير المالية رقم (1248) وتاريخ 1446/10/11هـ",
    effectiveFrom: "2024-01-01",
    effectiveTo: null,
    status: "active",
    verifiedAt: "2026-10-12",
    authorityUrl: "https://zatca.gov.sa/ar/RulesRegulations/Taxes/Pages/ZakatRegulations.aspx",
    documentUrl:
      "https://zatca.gov.sa/ar/RulesRegulations/Taxes/Documents/ZakatRegulation_1445.pdf",
  },
} as const satisfies Record<string, ZakatRuleSet>;

export type ZakatRuleSetId = keyof typeof ZAKAT_RULE_SETS;

export const CURRENT_ZAKAT_RULE_SET_ID: ZakatRuleSetId = "zatca-zakat-1445-amended-1248-v1";

export function resolveZakatRuleSet(ruleSetId: ZakatRuleSetId): ZakatRuleSet {
  const ruleSet = ZAKAT_RULE_SETS[ruleSetId];
  if (!ruleSet) throw new Error("إصدار قواعد الزكاة المحدد غير معروف أو غير مدعوم");
  return ruleSet;
}

export function zakatRuleSetAppliesToPeriod(
  company: Pick<CompanyProfile, "periodStart">,
  ruleSet: ZakatRuleSet,
): boolean {
  return (
    company.periodStart >= ruleSet.effectiveFrom &&
    (ruleSet.effectiveTo === null || company.periodStart <= ruleSet.effectiveTo)
  );
}

export interface ZakatProfile {
  ruleSetId: ZakatRuleSetId;
  method: "accounts" | "estimated";
  activity: "standard" | "finance";
  ownership: "fullZakat" | "mixed";
  zakatOwnershipPercent: string;
  incomeTaxOwnershipPercent: string;
  ownershipEvidence: string;
  ownershipRegisterVerified: boolean;
  indirectOwnershipReviewed: boolean;
  listedMarketExceptionReviewed: boolean;
  financeActivity: FinanceActivityDetails;
  estimatedActivity: EstimatedActivityDetails;
  consolidatedFiling: ConsolidatedFilingDetails;
  mergerDetails: MergerDetails;
  filingCompliance: FilingComplianceDetails;
  filing: "standalone" | "consolidated";
  periodKind: "normal" | "first" | "final" | "merger";
  yearBasis: "gregorian" | "hijri";
}

export const DEFAULT_ZAKAT_PROFILE: ZakatProfile = {
  ruleSetId: CURRENT_ZAKAT_RULE_SET_ID,
  method: "accounts",
  activity: "standard",
  ownership: "fullZakat",
  zakatOwnershipPercent: "100.0000",
  incomeTaxOwnershipPercent: "0.0000",
  ownershipEvidence: "",
  ownershipRegisterVerified: false,
  indirectOwnershipReviewed: false,
  listedMarketExceptionReviewed: false,
  financeActivity: {
    ...DEFAULT_FINANCE_ACTIVITY,
    sources: zeroFinanceSources(),
    nonZakatAssets: zeroFinanceNonZakatAssets(),
  },
  estimatedActivity: { ...DEFAULT_ESTIMATED_ACTIVITY },
  consolidatedFiling: {
    ...DEFAULT_CONSOLIDATED_FILING,
    members: [],
    eliminations: [],
  },
  mergerDetails: { ...DEFAULT_MERGER_DETAILS, parties: [] },
  filingCompliance: { ...DEFAULT_FILING_COMPLIANCE },
  filing: "standalone",
  periodKind: "normal",
  yearBasis: "gregorian",
};

export interface ZakatCertification {
  reviewerName: string;
  reviewedAt: string;
  financialStatementsApproved: boolean;
  workpaperComplete: boolean;
  profitAdjustmentsReviewed: boolean;
  deductionConditionsVerified: boolean;
  liabilityClassificationVerified: boolean;
  relatedPartiesReviewed: boolean;
}

export const DEFAULT_ZAKAT_CERTIFICATION: ZakatCertification = {
  reviewerName: "",
  reviewedAt: "",
  financialStatementsApproved: false,
  workpaperComplete: false,
  profitAdjustmentsReviewed: false,
  deductionConditionsVerified: false,
  liabilityClassificationVerified: false,
  relatedPartiesReviewed: false,
};

export const ZAKAT_CERTIFICATION_LABELS: Record<
  Exclude<keyof ZakatCertification, "reviewerName" | "reviewedAt">,
  string
> = {
  financialStatementsApproved: "اعتماد القوائم المالية والأرصدة النهائية",
  workpaperComplete: "اكتمال بيانات ومسارات ورقة الزكاة والمستندات المؤيدة",
  profitAdjustmentsReviewed: "مراجعة صافي الربح المعدل وفق المواد 60–65",
  deductionConditionsVerified: "التحقق من شروط الحسم والمستندات النظامية",
  liabilityClassificationVerified: "التحقق من تصنيف الالتزامات وتنـسيبها",
  relatedPartiesReviewed: "مراجعة الأطراف المرتبطة وتعليمات تسعير المعاملات",
};

export const ZAKAT_PROFILE_LABELS = {
  accounts: "مكلف حسابات",
  estimated: "مكلف تقديري",
  standard: "نشاط عام",
  finance: "نشاط تمويل",
  fullZakat: "ملكية زكوية بالكامل",
  mixed: "ملكية مختلطة",
  standalone: "إقرار مستقل",
  consolidated: "إقرار موحد",
  normal: "فترة عادية",
  first: "أول نشاط",
  final: "نهاية النشاط",
  merger: "اندماج",
  gregorian: "سنة مالية ميلادية/مختلفة عن الهجرية",
  hijri: "سنة مالية هجرية",
} as const;

function parseOwnershipPercent(raw: string): number {
  const normalized = raw.replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d{1,4})?$/.test(normalized))
    throw new Error("نسبة الملكية يجب أن تكون رقماً بدقة لا تتجاوز أربع خانات عشرية");
  const value = Number(normalized);
  if (!Number.isFinite(value)) throw new Error("نسبة الملكية غير صالحة");
  return value;
}

export function ownershipAssessment(profile: ZakatProfile) {
  if (profile.ownership === "fullZakat") {
    return {
      accepted: true,
      zakatPercent: 100,
      incomeTaxPercent: 0,
      totalPercent: 100,
      failedConditions: [] as string[],
    };
  }
  let zakatPercent = Number.NaN;
  let incomeTaxPercent = Number.NaN;
  try {
    zakatPercent = parseOwnershipPercent(profile.zakatOwnershipPercent);
    incomeTaxPercent = parseOwnershipPercent(profile.incomeTaxOwnershipPercent);
  } catch {
    // تحول أخطاء الإدخال إلى متطلبات واضحة في نطاق المكلف بدلاً من اعتماد نسبة غير صالحة.
  }
  const failedConditions: string[] = [];
  if (!Number.isFinite(zakatPercent) || zakatPercent <= 0 || zakatPercent >= 100)
    failedConditions.push("نسبة الملكية الخاضعة للزكاة يجب أن تكون أكبر من صفر وأقل من 100%");
  if (!Number.isFinite(incomeTaxPercent) || incomeTaxPercent <= 0 || incomeTaxPercent >= 100)
    failedConditions.push("نسبة الملكية الخاضعة لضريبة الدخل يجب أن تكون أكبر من صفر وأقل من 100%");
  const totalPercent = zakatPercent + incomeTaxPercent;
  if (!Number.isFinite(totalPercent) || Math.abs(totalPercent - 100) > 0.0001)
    failedConditions.push("مجموع نسبتي الزكاة وضريبة الدخل يجب أن يساوي 100%");
  if (!profile.ownershipEvidence.trim())
    failedConditions.push("مرجع عقد التأسيس أو سجل المساهمين وتاريخ الملكية مطلوب");
  if (!profile.ownershipRegisterVerified)
    failedConditions.push("التحقق من سجل المساهمين والملكية في نهاية الفترة مطلوب");
  if (!profile.indirectOwnershipReviewed)
    failedConditions.push("مراجعة الملكية المباشرة وغير المباشرة مطلوبة");
  if (!profile.listedMarketExceptionReviewed)
    failedConditions.push("مراجعة استثناء أسهم التداول لغير السعوديين في الشركة المدرجة مطلوبة");
  return {
    accepted: failedConditions.length === 0,
    zakatPercent,
    incomeTaxPercent,
    totalPercent,
    failedConditions,
  };
}

export function consolidatedFilingAssessment(details: ConsolidatedFilingDetails) {
  const failedConditions: string[] = [];
  const memberIds = new Set<string>();
  const registrationNumbers = new Set<string>();
  if (details.members.length < 2) failedConditions.push("يجب إدراج شركتين على الأقل في المجموعة");
  details.members.forEach((member, index) => {
    const label = member.name.trim() || `الشركة رقم ${index + 1}`;
    if (!member.id || memberIds.has(member.id))
      failedConditions.push(`معرّف ${label} فارغ أو مكرر`);
    memberIds.add(member.id);
    if (!member.name.trim()) failedConditions.push(`اسم الشركة رقم ${index + 1} مطلوب`);
    if (!member.registrationNumber.trim())
      failedConditions.push(`رقم السجل أو التسجيل لـ${label} مطلوب`);
    else if (registrationNumbers.has(member.registrationNumber.trim()))
      failedConditions.push(`رقم التسجيل لـ${label} مكرر`);
    registrationNumbers.add(member.registrationNumber.trim());
    if (
      !member.informationReturnConfirmed &&
      (details.structure === "samePartners" || member.role !== "parent")
    )
      failedConditions.push(`تأكيد إقرار المعلومات المنفصل لـ${label} مطلوب`);
  });
  if (details.structure === "holding") {
    const parents = details.members.filter((member) => member.role === "parent");
    if (parents.length !== 1) failedConditions.push("هيكل القابضة يتطلب شركة قابضة واحدة فقط");
    details.members
      .filter((member) => member.role !== "parent")
      .forEach((member) => {
        let direct = Number.NaN;
        let indirect = Number.NaN;
        try {
          direct = parseOwnershipPercent(member.directOwnershipPercent);
          indirect = parseOwnershipPercent(member.indirectGroupOwnershipPercent);
        } catch {
          // تظهر الرسالة الموحدة أدناه.
        }
        if (
          member.role !== "subsidiary" ||
          !Number.isFinite(direct) ||
          !Number.isFinite(indirect) ||
          direct < 0 ||
          indirect < 0 ||
          Math.abs(direct + indirect - 100) > 0.0001
        )
          failedConditions.push(
            `ملكية ${member.name || "الشركة التابعة"} المباشرة وغير المباشرة داخل المجموعة يجب أن تساوي 100%`,
          );
      });
  } else if (!details.samePartnersOwnershipConfirmed) {
    failedConditions.push("تأكيد ملكية جميع الشركات بالكامل للشركاء أنفسهم مطلوب");
  } else {
    if (details.members.some((member) => member.role !== "peer"))
      failedConditions.push("هيكل الشركاء أنفسهم يتطلب تصنيف جميع الشركات كشركات نظيرة");
  }
  if (!details.consolidatedStatementsConfirmed)
    failedConditions.push("تأكيد إعداد قوائم أو ميزان موحد بعد قيود الاستبعاد مطلوب");
  if (!details.periodsAligned)
    failedConditions.push("تأكيد اتساق الفترات المالية وبيانات التوحيد مطلوب");
  if (!details.intercompanyBalancesEliminated)
    failedConditions.push("تأكيد استبعاد الأرصدة والمعاملات والأرباح البينية مطلوب");
  if (!details.relatedPartyPricingReviewed)
    failedConditions.push("مراجعة تعليمات تسعير المعاملات للأطراف المرتبطة مطلوبة");
  if (details.members.some((member) => member.financeActivity) && !details.financeTreatmentReviewed)
    failedConditions.push("مراجعة حكم شركة أنشطة التمويل المدرجة في الإقرار الموحد مطلوبة");
  if (!details.noWithdrawalWithoutApprovalConfirmed)
    failedConditions.push("الإقرار بعدم العدول عن التوحيد دون موافقة الهيئة مطلوب");
  if (!details.evidence.trim())
    failedConditions.push("مرجع هيكل الملكية والقوائم الموحدة وقرار التوحيد مطلوب");
  const eliminationTotalCents = Object.fromEntries(
    (Object.keys(CONSOLIDATED_ELIMINATION_CATEGORIES) as ConsolidatedEliminationCategory[]).map(
      (category) => [category, 0],
    ),
  ) as Record<ConsolidatedEliminationCategory, number>;
  details.eliminations.forEach((elimination, index) => {
    const amountCents = cents(elimination.amount);
    if (amountCents <= 0)
      failedConditions.push(`قيد الاستبعاد رقم ${index + 1}: المبلغ يجب أن يكون أكبر من صفر`);
    if (!memberIds.has(elimination.debitMemberId) || !memberIds.has(elimination.creditMemberId))
      failedConditions.push(`قيد الاستبعاد رقم ${index + 1}: يجب ربط الطرفين بشركات المجموعة`);
    if (elimination.debitMemberId === elimination.creditMemberId)
      failedConditions.push(
        `قيد الاستبعاد رقم ${index + 1}: طرفا القيد يجب أن يكونا شركتين مختلفتين`,
      );
    if (!elimination.evidence.trim())
      failedConditions.push(`قيد الاستبعاد رقم ${index + 1}: مرجع المطابقة مطلوب`);
    if (!elimination.reviewed)
      failedConditions.push(`قيد الاستبعاد رقم ${index + 1}: اعتماد المراجع مطلوب`);
    eliminationTotalCents[elimination.category] += amountCents;
  });
  const eliminationTotals = Object.fromEntries(
    Object.entries(eliminationTotalCents).map(([category, amount]) => [category, amount / 100]),
  ) as Record<ConsolidatedEliminationCategory, number>;
  return {
    accepted: failedConditions.length === 0,
    failedConditions,
    memberCount: details.members.length,
    saudiMemberCount: details.members.filter((member) => member.jurisdiction === "saudi").length,
    foreignMemberCount: details.members.filter((member) => member.jurisdiction === "foreign")
      .length,
    financeMemberCount: details.members.filter((member) => member.financeActivity).length,
    eliminationCount: details.eliminations.length,
    eliminationTotals,
    totalEliminations:
      Object.values(eliminationTotalCents).reduce((total, amount) => total + amount, 0) / 100,
  };
}

export function mergerAssessment(
  details: MergerDetails,
  company: CompanyProfile,
  yearBasis: ZakatProfile["yearBasis"],
  days: number,
) {
  const failedConditions: string[] = [];
  const ids = new Set<string>();
  const registrations = new Set<string>();
  if (details.parties.length < 2) failedConditions.push("يجب إدراج طرفي اندماج على الأقل");
  if (!validReviewDate(details.effectiveDate)) failedConditions.push("تاريخ نفاذ الاندماج مطلوب");
  else if (details.effectiveDate < company.periodStart || details.effectiveDate > company.periodEnd)
    failedConditions.push("تاريخ نفاذ الاندماج يجب أن يقع داخل الفترة المالية");
  if (!details.legalReference.trim())
    failedConditions.push("مرجع قرار الاندماج وعقده أو شهادة نفاذه مطلوب");
  details.parties.forEach((party, index) => {
    const label = party.name.trim() || `الطرف رقم ${index + 1}`;
    if (!party.id || ids.has(party.id)) failedConditions.push(`معرّف ${label} فارغ أو مكرر`);
    ids.add(party.id);
    if (!party.name.trim()) failedConditions.push(`اسم الطرف رقم ${index + 1} مطلوب`);
    if (!party.registrationNumber.trim()) failedConditions.push(`رقم تسجيل ${label} مطلوب`);
    else if (registrations.has(party.registrationNumber.trim()))
      failedConditions.push(`رقم تسجيل ${label} مكرر`);
    registrations.add(party.registrationNumber.trim());
  });
  const acquirers = details.parties.filter((party) => party.role === "acquirer");
  const predecessors = details.parties.filter((party) => party.role === "predecessor");
  if (details.transactionType === "newEntity") {
    if (acquirers.length)
      failedConditions.push("الكيان الجديد لا يصنف أحد الأطراف السابقة كمكلف مستحوذ");
    if (predecessors.length !== details.parties.length)
      failedConditions.push("جميع أطراف الاندماج المنشئ لكيان جديد يجب تصنيفهم كسابقين");
    if (!details.newEntityDocumentsVerified)
      failedConditions.push("التحقق من نشأة كيان جديد ومستندات النفاذ مطلوب");
    if (!details.fiscalYearVerified)
      failedConditions.push("التحقق من بداية ونهاية السنة المالية للكيان الجديد مطلوب");
    if (validReviewDate(details.effectiveDate) && details.effectiveDate !== company.periodStart)
      failedConditions.push("بداية الفترة المالية للكيان الجديد يجب أن تطابق تاريخ نفاذ الاندماج");
  } else {
    if (acquirers.length !== 1)
      failedConditions.push("الاندماج بطريق الاستحواذ يتطلب مكلفاً مستحوذاً واحداً");
    if (!predecessors.length) failedConditions.push("يجب إدراج مكلف مندمج واحد على الأقل");
    const acquirer = acquirers[0];
    if (!acquirer || !validReviewDate(acquirer.lastFiledReturnDate))
      failedConditions.push("تاريخ آخر إقرار للمكلف المستحوذ مطلوب");
    else if (
      validReviewDate(details.effectiveDate) &&
      acquirer.lastFiledReturnDate > details.effectiveDate
    )
      failedConditions.push("تاريخ آخر إقرار للمستحوذ لا يجوز أن يلي تاريخ نفاذ الاندماج");
    if (!details.lastReturnVerified)
      failedConditions.push("التحقق من آخر إقرار مقدم للهيئة للمكلف المستحوذ مطلوب");
  }
  if (!details.balancesTransferredAndReconciled)
    failedConditions.push("مطابقة الأرصدة المنقولة وإقفال حسابات الأطراف مطلوبة");
  if (!details.ownershipAtYearEndReviewed)
    failedConditions.push("مراجعة الملكية الخاضعة في نهاية الفترة بعد الاندماج مطلوبة");
  const periodStart = new Date(`${company.periodStart}T00:00:00Z`);
  const nextGregorianAnniversary = Date.UTC(
    periodStart.getUTCFullYear() + 1,
    periodStart.getUTCMonth(),
    periodStart.getUTCDate(),
  );
  const gregorianYearDays = Math.round(
    (nextGregorianAnniversary - periodStart.getTime()) / 86_400_000,
  );
  const standardYearDays = yearBasis === "hijri" ? 354 : gregorianYearDays;
  const statutoryYears = details.transactionType === "newEntity" && days > standardYearDays ? 2 : 1;
  const rateNumerator =
    details.transactionType === "newEntity"
      ? yearBasis === "hijri"
        ? 25 * statutoryYears
        : 25 * 365 * statutoryYears
      : 25 * days;
  const rateDenominator =
    details.transactionType === "newEntity" && yearBasis === "hijri" ? 1_000 : 354_000;
  return {
    accepted: failedConditions.length === 0,
    failedConditions,
    transactionType: details.transactionType,
    partyCount: details.parties.length,
    statutoryYears,
    standardYearDays,
    periodClassification:
      days < standardYearDays ? "short" : days > standardYearDays ? "long" : "normal",
    rateNumerator,
    rateDenominator,
    effectiveRate: rateNumerator / rateDenominator,
    acquirer: acquirers[0] ?? null,
  };
}

export function zakatScope(profile: ZakatProfile, days: number) {
  const blockers: string[] = [];
  const ownership = ownershipAssessment(profile);
  if (!ownership.accepted)
    blockers.push(`بيانات الملكية المختلطة غير مكتملة: ${ownership.failedConditions.join("، ")}`);
  const consolidatedFiling = consolidatedFilingAssessment(
    profile.filing === "consolidated" ? profile.consolidatedFiling : DEFAULT_CONSOLIDATED_FILING,
  );
  if (profile.filing === "consolidated" && !consolidatedFiling.accepted)
    blockers.push(
      `بيانات الإقرار الموحد غير مكتملة: ${consolidatedFiling.failedConditions.join("، ")}`,
    );
  const finalShortPeriodNotSubject = profile.periodKind === "final" && days < 354;
  const firstShortEstimatedPeriodNotSubject =
    profile.method === "estimated" && profile.periodKind === "first" && days < 354;
  const shortPeriodNotSubject = finalShortPeriodNotSubject || firstShortEstimatedPeriodNotSubject;
  return {
    supported: blockers.length === 0 && !shortPeriodNotSubject,
    blockers,
    finalShortPeriodNotSubject,
    firstShortEstimatedPeriodNotSubject,
    shortPeriodNotSubject,
    ownership,
    consolidatedFiling,
  };
}

export interface ZakatWorkpaperRow {
  id: string;
  rule: ZakatRule;
  amount: string;
  accountId: string;
  /** معرّف شريحة التوزيع عند تقسيم الحساب الواحد على أكثر من معالجة. */
  allocationId?: string;
  evidence: string;
  reviewed: boolean;
  profitType?: ZakatProfitAdjustment;
  article60?: Article60Details;
  article61?: Article61Details;
  expenseAcceptance?: ExpenseAcceptanceDetails;
  article64?: Article64Details;
  badDebt?: BadDebtDetails;
  fixedAssetDeduction?: FixedAssetDeductionDetails;
  intangibleDeduction?: IntangibleDeductionDetails;
  investmentDeduction?: InvestmentDeductionDetails;
  liabilityAddition?: LiabilityAdditionDetails;
  provisionAddition?: ProvisionAdditionDetails;
  equityEquivalent?: EquityEquivalentDetails;
  equityTreatment?: EquityTreatmentDetails;
  receivableDeduction?: ReceivableDeductionDetails;
  specialAssetDeduction?: SpecialAssetDeductionDetails;
}

export type ZakatAuditStatus = "accepted" | "incomplete";

export interface ZakatAuditItem {
  rowId: string;
  rowNumber: number;
  title: string;
  article: string;
  accountId: string;
  accountName: string;
  zakatClassification: string;
  treatment: "profit" | "addition" | "deduction" | "equityReview";
  amount: number;
  proposedImpact: number;
  recognizedImpactBeforeLimits: number;
  approvedImpact: number | null;
  status: ZakatAuditStatus;
  rationale: string;
  requiredDocuments: string[];
  evidence: string;
  reviewed: boolean;
  missingRequirements: string[];
}

function auditRequiredDocuments(row: ZakatWorkpaperRow): string[] {
  const common = ["كشف الحساب أو دفتر الأستاذ ومطابقته بالقوائم المالية"];
  if (row.rule === "profit") {
    const byType: Record<ZakatProfitAdjustment, string[]> = {
      unreportedRevenue: [
        "مطابقة الإيرادات مع الفواتير والإقرارات والمعلومات المتاحة للهيئة",
        "تحليل مجمل الربح وأساس احتساب تسوية المادة 60",
      ],
      overstatedExpense: ["تفصيل المصروف ومطابقته بالفواتير والعقود والمعلومات الثابتة"],
      unsupportedExpense: ["الفاتورة أو العقد أو مستند الإثبات المقبول للمصروف"],
      badDebtDisallowance: [
        "قرار إعدام الدين وأعمار الديون وإجراءات التحصيل",
        "شهادة المحاسب القانوني متى كانت مطلوبة",
      ],
      revaluation: ["مذكرة تحديد القيمة الحقيقية وأساس التقييم والمقارنات المؤيدة"],
      otherDocumented: ["مذكرة التسوية وأساسها النظامي والمستند المؤيد"],
      legacy: ["إعادة تصنيف التسوية وتحديد مادتها ومستندها المؤيد"],
    };
    return [...common, ...byType[row.profitType ?? "legacy"]];
  }
  const byRule: Record<Exclude<ZakatRule, "profit">, string[]> = {
    liability: ["عقد الالتزام وكشف رصيد آخر المدة", "جدول حركة الالتزام والسداد بعد نهاية الفترة"],
    provision: ["جدول حركة المخصص وطبيعته وأساس تكوينه واستخداماته"],
    equityEquivalent: ["العقد أو القرار وأساس تصنيف البند في حكم حقوق الملكية"],
    equityTreatment: [
      "قرار الجمعية أو صاحب الصلاحية ومحضر الاعتماد",
      "كشف حركة حقوق الملكية وإثبات السداد أو التنفيذ عند انطباقه",
    ],
    fixedAsset: [
      "سجل الأصول الثابتة ومطابقة صافي القيمة الدفترية",
      "مستند الملكية أو سند تحقق الاستثناء النظامي",
    ],
    intangible: ["سجل الأصول غير الملموسة والعقد ومطابقة صافي القيمة الدفترية"],
    investment: [
      "القوائم المالية للجهة المستثمر فيها وإثبات الملكية",
      "شهادة التسجيل أو احتساب وسداد الزكاة وشهادة المراجع عند انطباقها",
    ],
    receivable: [
      "كشف أعمار الرصيد ومصادقة الطرف المقابل",
      "العقد والمطالبات والتحصيلات اللاحقة أو إثبات التأخر الحكومي",
    ],
    specialAsset: ["سجل الأصل أو المخزون والعقد ومستند الملكية والاستخدام"],
  };
  return [...common, ...byRule[row.rule]];
}

function auditRationale(row: ZakatWorkpaperRow): string {
  if (row.rule === "profit") {
    if (row.profitType === "unreportedRevenue" && row.article60) {
      const result = article60Calculation(row.article60);
      return `تسوية فرق الإيراد وفق المادة 60 بمبلغ ${result.adjustment.toFixed(2)} ريال.`;
    }
    if (row.profitType === "overstatedExpense" && row.article61)
      return `إضافة فرق المصروف المثبت وفق المادة 61 بمبلغ ${article61Calculation(row.article61).adjustment.toFixed(2)} ريال.`;
    if (row.profitType === "unsupportedExpense" && row.expenseAcceptance) {
      const result = expenseAcceptanceAssessment(row.expenseAcceptance);
      return result.accepted
        ? "المصروف مستوفٍ لشروط القبول؛ لا يصح إدراجه كمصروف غير مقبول."
        : `المصروف غير مستوفٍ: ${result.failedConditions.join("، ")}.`;
    }
    if (row.profitType === "badDebtDisallowance" && row.badDebt) {
      const result = badDebtAssessment(row.badDebt);
      return result.accepted
        ? "الدين المعدوم مستوفٍ لشروط القبول؛ لا يصح إضافته كتسوية موجبة."
        : `الدين المعدوم غير مستوفٍ: ${result.failedConditions.join("، ")}.`;
    }
    if (row.profitType === "revaluation" && row.article64)
      return `فرق إعادة التقييم وفق المادة 64 يبلغ ${article64Calculation(row.article64).adjustment.toFixed(2)} ريال.`;
    return "تسوية على نتيجة النشاط تحتاج ربطاً بالمادة والمستند المؤيد.";
  }
  const result =
    row.rule === "fixedAsset" && row.fixedAssetDeduction
      ? fixedAssetDeductionAssessment(row.fixedAssetDeduction)
      : row.rule === "intangible" && row.intangibleDeduction
        ? intangibleDeductionAssessment(row.intangibleDeduction)
        : row.rule === "investment" && row.investmentDeduction
          ? investmentDeductionAssessment(row.investmentDeduction)
          : row.rule === "liability" && row.liabilityAddition
            ? liabilityAdditionAssessment(row.liabilityAddition)
            : row.rule === "provision" && row.provisionAddition
              ? provisionAdditionAssessment(row.provisionAddition)
              : row.rule === "equityEquivalent" && row.equityEquivalent
                ? equityEquivalentAssessment(row.equityEquivalent)
                : row.rule === "equityTreatment" && row.equityTreatment
                  ? equityTreatmentAssessment(row.equityTreatment)
                  : row.rule === "receivable" && row.receivableDeduction
                    ? receivableDeductionAssessment(row.receivableDeduction)
                    : row.rule === "specialAsset" && row.specialAssetDeduction
                      ? specialAssetDeductionAssessment(row.specialAssetDeduction)
                      : null;
  if (!result) return "بيانات الفحص التفصيلي غير مكتملة.";
  return result.accepted
    ? "استوفت المعالجة شروط الفحص التفصيلي قبل تطبيق حدود الوعاء والتنـسيب."
    : `لم تستوفِ المعالجة: ${result.failedConditions.join("، ")}.`;
}

export function financialPeriodDays(company: CompanyProfile): number {
  const start = Date.parse(`${company.periodStart}T00:00:00Z`);
  const end = Date.parse(`${company.periodEnd}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end)
    throw new Error("الفترة المالية غير صالحة");
  return (end - start) / 86_400_000 + 1;
}

export function zakatRate(profile: ZakatProfile, days: number): number {
  if (!Number.isSafeInteger(days) || days < 1) throw new Error("عدد أيام الفترة الزكوية غير صالح");
  if (profile.method === "estimated") return 0.025;
  if (profile.yearBasis === "hijri" && profile.periodKind === "normal") return 0.025;
  return (0.025 / 354) * days;
}

function cents(raw: string, allowNegative = false): number {
  const value = parseAmount(raw);
  const amount = Math.round(value * 100);
  if ((!allowNegative && value < 0) || !Number.isSafeInteger(amount))
    throw new Error("المبلغ سالب أو يتجاوز حدود الدقة؛ السالب مسموح فقط لتسوية موقعة مصنفة");
  return amount;
}

function prorateCents(amount: number, numerator: number, denominator: number): number {
  if (!denominator || !amount || !numerator) return 0;
  const product = BigInt(amount) * BigInt(numerator);
  return Number((product + BigInt(Math.floor(denominator / 2))) / BigInt(denominator));
}

function multiplyDivideCents(amount: number, numerator: number, denominator: number): number {
  if (!amount || !numerator) return 0;
  const product = BigInt(amount) * BigInt(numerator);
  return Number((product + BigInt(Math.floor(denominator / 2))) / BigInt(denominator));
}

export function financeActivityAssessment(
  details: FinanceActivityDetails,
  financials: {
    totalAssets: number;
    equity: number;
    netProfitBeforeZakat: number;
    grossProfit: number;
  },
) {
  const sourceValues = Object.fromEntries(
    (Object.keys(FINANCE_SOURCE_FIELDS) as FinanceSourceField[]).map((key) => [
      key,
      cents(details.sources[key]),
    ]),
  ) as Record<FinanceSourceField, number>;
  const nonZakatAssetValues = Object.fromEntries(
    (Object.keys(FINANCE_NON_ZAKAT_ASSET_FIELDS) as FinanceNonZakatAssetField[]).map((key) => [
      key,
      cents(details.nonZakatAssets[key]),
    ]),
  ) as Record<FinanceNonZakatAssetField, number>;
  const totalAssetsCents = Math.round(financials.totalAssets * 100);
  const equityCents = Math.round(financials.equity * 100);
  const netProfitBeforeZakatCents = Math.round(financials.netProfitBeforeZakat * 100);
  const grossProfitCents = Math.round(financials.grossProfit * 100);
  const otherSourcesCents = Object.values(sourceValues).reduce((total, value) => total + value, 0);
  const sourcesOfFundsCents = equityCents + otherSourcesCents;
  const nonZakatAssetsCents = Object.values(nonZakatAssetValues).reduce(
    (total, value) => total + value,
    0,
  );
  const zakatAssetsCents = Math.max(totalAssetsCents - nonZakatAssetsCents, 0);
  const failedConditions: string[] = [];
  if (totalAssetsCents <= 0) failedConditions.push("إجمالي الأصول يجب أن يكون أكبر من صفر");
  if (sourcesOfFundsCents < 0) failedConditions.push("إجمالي مصادر الأموال لا يجوز أن يكون سالباً");
  if (nonZakatAssetsCents > totalAssetsCents)
    failedConditions.push("الأصول غير الزكوية والمزكاة تتجاوز إجمالي الأصول");
  if (!details.auditedNetValuesConfirmed)
    failedConditions.push("تأكيد القيم الصافية وفق القوائم المالية المدققة مطلوب");
  if (!details.sourceEligibilityReviewed)
    failedConditions.push("مراجعة أهلية مصادر الأموال وفق المادة 68 مطلوبة");
  if (!details.assetEligibilityReviewed)
    failedConditions.push("مراجعة أهلية الأصول غير الزكوية والمزكاة وفق المادة 70 مطلوبة");
  if (!details.evidence.trim())
    failedConditions.push("مرجع القوائم المدققة وجداول مصادر الأموال والأصول مطلوب");
  const rawBaseCents =
    totalAssetsCents > 0 && sourcesOfFundsCents > 0
      ? prorateCents(sourcesOfFundsCents, zakatAssetsCents, totalAssetsCents)
      : 0;
  let minimumBaseCents: number | null = null;
  let maximumBaseCents: number | null = null;
  let limitBasis: "netProfit" | "grossProfit" | "none" = "none";
  if (netProfitBeforeZakatCents > 0) {
    limitBasis = "netProfit";
    minimumBaseCents = netProfitBeforeZakatCents * 4;
    maximumBaseCents = netProfitBeforeZakatCents * 8;
  } else if (grossProfitCents > 0) {
    limitBasis = "grossProfit";
    minimumBaseCents = multiplyDivideCents(grossProfitCents, 40, 100);
    maximumBaseCents = multiplyDivideCents(grossProfitCents, 80, 100);
  }
  const afterMinimumCents =
    minimumBaseCents === null ? rawBaseCents : Math.max(rawBaseCents, minimumBaseCents);
  const finalBaseCents =
    maximumBaseCents === null ? afterMinimumCents : Math.min(afterMinimumCents, maximumBaseCents);
  return {
    accepted: failedConditions.length === 0,
    failedConditions,
    sourceValues: Object.fromEntries(
      Object.entries(sourceValues).map(([key, value]) => [key, value / 100]),
    ) as Record<FinanceSourceField, number>,
    nonZakatAssetValues: Object.fromEntries(
      Object.entries(nonZakatAssetValues).map(([key, value]) => [key, value / 100]),
    ) as Record<FinanceNonZakatAssetField, number>,
    equity: equityCents / 100,
    otherSources: otherSourcesCents / 100,
    sourcesOfFunds: sourcesOfFundsCents / 100,
    totalAssets: totalAssetsCents / 100,
    nonZakatAssets: nonZakatAssetsCents / 100,
    zakatAssets: zakatAssetsCents / 100,
    zakatAssetRatio: totalAssetsCents > 0 ? zakatAssetsCents / totalAssetsCents : 0,
    rawBase: rawBaseCents / 100,
    netProfitBeforeZakat: netProfitBeforeZakatCents / 100,
    grossProfit: grossProfitCents / 100,
    limitBasis,
    minimumBase: minimumBaseCents === null ? null : minimumBaseCents / 100,
    maximumBase: maximumBaseCents === null ? null : maximumBaseCents / 100,
    minimumApplied: minimumBaseCents !== null && rawBaseCents < minimumBaseCents,
    maximumApplied: maximumBaseCents !== null && afterMinimumCents > maximumBaseCents,
    finalBase: finalBaseCents / 100,
  };
}

function nonNegativeFourDecimalUnits(raw: string, label: string): number {
  const normalized = raw.replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d{1,4})?$/.test(normalized))
    throw new Error(`${label} يجب أن يكون رقماً غير سالب بدقة لا تتجاوز أربع خانات عشرية`);
  const [whole, fraction = ""] = normalized.split(".");
  const units = Number(whole) * 10_000 + Number(fraction.padEnd(4, "0"));
  if (!Number.isSafeInteger(units)) throw new Error(`${label} يتجاوز حدود الدقة`);
  return units;
}

export function estimatedActivityAssessment(details: EstimatedActivityDetails) {
  const vatTaxableSalesCents = cents(details.vatTaxableSales);
  const vatZeroRatedSalesCents = cents(details.vatZeroRatedSales);
  const vatExemptSalesCents = cents(details.vatExemptSales);
  const rettEconomicSalesCents = cents(details.rettEconomicSales);
  const averageEmployeeUnits = nonNegativeFourDecimalUnits(
    details.averageEmployees,
    "متوسط عدد الموظفين",
  );
  const importsCents = cents(details.imports);
  const vatPurchasesCents = cents(details.vatPurchases);
  const pointOfSaleSalesCents = cents(details.pointOfSaleSales);
  const etimadSalesCents = cents(details.etimadSales);
  const exportSalesCents = cents(details.exportSales);
  const privateContractSalesCents = cents(details.privateContractSales);
  const authorityAssessedSalesCents = cents(details.authorityAssessedSales);
  const registeredCapitalCents = cents(details.registeredCapital);
  const voluntaryZakatCents = cents(details.voluntaryZakat);
  const vatSalesCents = vatTaxableSalesCents + vatZeroRatedSalesCents + vatExemptSalesCents;
  const disclosedSalesCents = vatSalesCents + rettEconomicSalesCents;
  const employeeBenchmarkCents = multiplyDivideCents(6_000 * 100, averageEmployeeUnits, 10_000);
  const importBenchmarkCents = multiplyDivideCents(importsCents, 115, 100);
  const purchaseBenchmarkCents = multiplyDivideCents(vatPurchasesCents, 115, 100);
  const directSalesCents =
    pointOfSaleSalesCents + etimadSalesCents + exportSalesCents + privateContractSalesCents;
  const candidates: Array<{
    basis: "vatAndRett" | "employees" | "imports" | "purchases" | "directSales" | "authority";
    value: number;
  }> = [
    { basis: "vatAndRett", value: disclosedSalesCents },
    ...(vatSalesCents === 0
      ? [
          { basis: "employees" as const, value: employeeBenchmarkCents },
          { basis: "imports" as const, value: importBenchmarkCents },
          { basis: "purchases" as const, value: purchaseBenchmarkCents },
          { basis: "directSales" as const, value: directSalesCents },
        ]
      : []),
    { basis: "authority", value: authorityAssessedSalesCents },
  ];
  const selected = candidates.reduce((highest, candidate) =>
    candidate.value > highest.value ? candidate : highest,
  );
  const capitalComponentCents = multiplyDivideCents(selected.value, 1, 8);
  const profitComponentCents = multiplyDivideCents(selected.value, 15, 100);
  const formulaBaseCents = capitalComponentCents + profitComponentCents;
  const finalBaseCents = Math.max(formulaBaseCents, registeredCapitalCents);
  if (
    ![
      vatSalesCents,
      disclosedSalesCents,
      employeeBenchmarkCents,
      importBenchmarkCents,
      purchaseBenchmarkCents,
      directSalesCents,
      selected.value,
      capitalComponentCents,
      profitComponentCents,
      formulaBaseCents,
      finalBaseCents,
    ].every(Number.isSafeInteger)
  )
    throw new Error("تجاوز احتساب المكلف التقديري حدود الدقة الحسابية");
  const failedConditions: string[] = [];
  if (!details.sourceDataReviewed)
    failedConditions.push("مراجعة بيانات القيمة المضافة والتصرفات العقارية ومصادر المبيعات مطلوبة");
  if (!details.capitalVerified)
    failedConditions.push("التحقق من رأس المال في السجلات والتراخيص مطلوب");
  if (!details.authorityAdjustmentsReviewed)
    failedConditions.push("مراجعة الربوط والتعديلات النهائية الصادرة من الهيئة مطلوبة");
  if (!details.evidence.trim())
    failedConditions.push("مرجع الإقرارات والسجلات ومصادر بيانات التقدير مطلوب");
  return {
    accepted: failedConditions.length === 0,
    failedConditions,
    vatTaxableSales: vatTaxableSalesCents / 100,
    vatZeroRatedSales: vatZeroRatedSalesCents / 100,
    vatExemptSales: vatExemptSalesCents / 100,
    vatSales: vatSalesCents / 100,
    rettEconomicSales: rettEconomicSalesCents / 100,
    disclosedSales: disclosedSalesCents / 100,
    averageEmployees: averageEmployeeUnits / 10_000,
    employeeBenchmark: employeeBenchmarkCents / 100,
    imports: importsCents / 100,
    importBenchmark: importBenchmarkCents / 100,
    vatPurchases: vatPurchasesCents / 100,
    purchaseBenchmark: purchaseBenchmarkCents / 100,
    pointOfSaleSales: pointOfSaleSalesCents / 100,
    etimadSales: etimadSalesCents / 100,
    exportSales: exportSalesCents / 100,
    privateContractSales: privateContractSalesCents / 100,
    directSales: directSalesCents / 100,
    authorityAssessedSales: authorityAssessedSalesCents / 100,
    hasVatSales: vatSalesCents > 0,
    salesBasis: selected.basis,
    selectedSales: selected.value / 100,
    capitalComponent: capitalComponentCents / 100,
    profitComponent: profitComponentCents / 100,
    formulaBase: formulaBaseCents / 100,
    registeredCapital: registeredCapitalCents / 100,
    capitalFloorApplied: registeredCapitalCents > formulaBaseCents,
    finalBase: finalBaseCents / 100,
    statutoryRate: 0.025,
    minimumZakat: 500,
    voluntaryZakat: voluntaryZakatCents / 100,
  };
}

export function article60Calculation(details: Article60Details) {
  const declaredRevenueCents = cents(details.declaredRevenue);
  const verifiedRevenueCents = cents(details.verifiedRevenue);
  const declaredGrossProfitCents = cents(details.declaredGrossProfit, true);
  const differenceCents = Math.max(verifiedRevenueCents - declaredRevenueCents, 0);
  const minimumCents = multiplyDivideCents(differenceCents, 15, 100);
  const grossMarginCents =
    declaredRevenueCents > 0
      ? multiplyDivideCents(
          differenceCents,
          Math.max(declaredGrossProfitCents, 0),
          declaredRevenueCents,
        )
      : null;
  const adjustmentCents = Math.max(minimumCents, grossMarginCents ?? 0);
  return {
    declaredRevenue: declaredRevenueCents / 100,
    verifiedRevenue: verifiedRevenueCents / 100,
    declaredGrossProfit: declaredGrossProfitCents / 100,
    difference: differenceCents / 100,
    grossMarginAdjustment: grossMarginCents === null ? null : grossMarginCents / 100,
    minimumAdjustment: minimumCents / 100,
    adjustment: adjustmentCents / 100,
    method:
      grossMarginCents !== null && grossMarginCents > minimumCents
        ? ("grossMargin" as const)
        : ("minimum15" as const),
  };
}

export function article61Calculation(details: Article61Details) {
  const declaredExpenseCents = cents(details.declaredExpense);
  const verifiedExpenseCents = cents(details.verifiedExpense);
  const adjustmentCents = Math.max(declaredExpenseCents - verifiedExpenseCents, 0);
  return {
    declaredExpense: declaredExpenseCents / 100,
    verifiedExpense: verifiedExpenseCents / 100,
    adjustment: adjustmentCents / 100,
  };
}

export function expenseAcceptanceAssessment(details: ExpenseAcceptanceDetails) {
  const expenseCents = cents(details.expenseAmount);
  const categoryRule = EXPENSE_CATEGORIES[details.category];
  const failedConditions: string[] = [];
  if (!details.actual) failedConditions.push("المصروف فعلي");
  if (!details.activityRelated) failedConditions.push("المصروف مرتبط بالنشاط");
  if (!details.documented) failedConditions.push("المصروف مثبت بمستند مقبول");
  if (categoryRule.special && !details.categoryConditionsVerified)
    failedConditions.push(`الشروط الخاصة بفئة «${categoryRule.label}»`);
  return {
    expenseAmount: expenseCents / 100,
    category: details.category,
    categoryRule,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function article64Calculation(details: Article64Details) {
  const recordedCents = cents(details.recordedAmount);
  const trueCents = cents(details.trueAmount);
  const adjustmentCents =
    details.itemKind === "revenue" ? trueCents - recordedCents : recordedCents - trueCents;
  if (!Number.isSafeInteger(adjustmentCents))
    throw new Error("تجاوز فرق إعادة التقييم حدود الدقة الحسابية");
  return {
    itemKind: details.itemKind,
    recordedAmount: recordedCents / 100,
    trueAmount: trueCents / 100,
    adjustment: adjustmentCents / 100,
  };
}

export function fixedAssetDeductionAssessment(details: FixedAssetDeductionDetails) {
  const netBookValueCents = cents(details.netBookValue);
  const categoryRule = FIXED_ASSET_CATEGORIES[details.category];
  const ownershipSatisfied =
    details.registeredToTaxpayer || details.unregisteredException !== "none";
  const failedConditions: string[] = [];
  if (netBookValueCents <= 0) failedConditions.push("صافي القيمة الدفترية أكبر من صفر");
  if (!details.listedInStatements) failedConditions.push("الأصل مدرج في القوائم المالية");
  if (!details.heldForUse) failedConditions.push("الأصل مقتنى للاستخدام وليس لإعادة البيع");
  if (!ownershipSatisfied)
    failedConditions.push("الأصل مسجل باسم المكلف أو تتحقق إحدى حالات الأصل غير المسجل");
  if (categoryRule.special && !details.categoryConditionsVerified)
    failedConditions.push(`الشروط الخاصة بفئة «${categoryRule.label}»`);
  if (details.category === "spareParts" || details.category === "employeeHousing")
    failedConditions.push("استخدم مسار الأصول الخاصة لإكمال الشروط التفصيلية لهذه الفئة");
  return {
    netBookValue: netBookValueCents / 100,
    categoryRule,
    ownershipSatisfied,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function intangibleDeductionAssessment(details: IntangibleDeductionDetails) {
  const netBookValueCents = cents(details.netBookValue);
  const failedConditions: string[] = [];
  if (netBookValueCents <= 0) failedConditions.push("صافي القيمة الدفترية أكبر من صفر");
  if (!details.listedInStatements) failedConditions.push("الأصل مدرج في القوائم المالية");
  if (!details.heldForNonTrading) failedConditions.push("الأصل محتفظ به لغير غرض المتاجرة");
  return {
    netBookValue: netBookValueCents / 100,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function investmentDeductionAssessment(details: InvestmentDeductionDetails) {
  const carryingAmountCents = cents(details.carryingAmount);
  const categoryRule = INVESTMENT_CATEGORIES[details.category];
  const failedConditions: string[] = [];
  if (carryingAmountCents <= 0) failedConditions.push("القيمة الدفترية أكبر من صفر");
  if (!details.classifiedNonCurrent)
    failedConditions.push("الاستثمار مصنف أصلاً غير متداول في القوائم المالية");
  if (!details.heldForNonTrading)
    failedConditions.push("الاستثمار محتفظ به لغير غرض المتاجرة وفق مؤشرات المادة 42");

  if (details.category === "localEntity") {
    if (!details.investeeRegistered)
      failedConditions.push("المنشأة المستثمر فيها مسجلة لدى الهيئة");
    if (!details.investeeSubjectToZakat)
      failedConditions.push("المنشأة المستثمر فيها خاضعة لجباية الزكاة");
  }
  if (details.category === "foreignEntity") {
    if (details.article46Alternative) {
      const ownershipPercent = parseAmount(details.ownershipPercent);
      if (ownershipPercent < 0 || ownershipPercent >= 50)
        failedConditions.push("نسبة الملكية أقل من 50% للمسار البديل في المادة 46");
      if (!details.unableCalculateZakat)
        failedConditions.push("تعذر حساب الزكاة وفق أحكام اللائحة");
      if (!details.unableAccessDetails)
        failedConditions.push("تعذر الوصول إلى البيانات التفصيلية للمنشأة المستثمر فيها");
      if (!details.unableProvideAuditor)
        failedConditions.push("تعذر تزويد المحاسب القانوني بالبيانات التفصيلية");
    } else {
      if (!details.zakatPaidSeparately)
        failedConditions.push("حُسبت وسُددت زكاة الاستثمار الأجنبي بشكل مستقل");
      if (!details.auditorCertified)
        failedConditions.push("احتساب الاستثمار الأجنبي معتمد من محاسب قانوني مرخص");
      if (!details.minimumBaseApplied)
        failedConditions.push("رُوعي الحد الأدنى للوعاء وفق المادة 27");
    }
  }
  if (details.category === "domesticFund") {
    if (!details.zakatPaidSeparately)
      failedConditions.push("حُسبت وسُددت زكاة مالك الوحدة عن استثمار الصندوق");
    if (!details.auditorCertified)
      failedConditions.push("القوائم أو الشهادة معتمدة من محاسب قانوني مرخص");
    if (!details.fundOwnerZakatIncluded)
      failedConditions.push("القوائم أو الشهادة تتضمن احتساب زكاة مالك الوحدة");
  }
  if (details.category === "nonSubjectEntity") {
    if (!details.zakatPaidSeparately)
      failedConditions.push("حُسبت وسُددت زكاة الاستثمار بشكل مستقل");
    if (!details.auditorCertified) failedConditions.push("الاحتساب معتمد من محاسب قانوني مرخص");
    if (!details.minimumBaseApplied)
      failedConditions.push("رُوعي الحد الأدنى للوعاء وفق المادة 27");
  }
  if (details.category === "foreignWhollyZakatOwned") {
    if (!details.whollyOwnedByZakatTaxpayers)
      failedConditions.push("المنشأة الأجنبية مملوكة بالكامل لمكلفين خاضعين للزكاة");
    if (!details.investeeSubjectToZakat)
      failedConditions.push("تحققت معاملة الاستثمار المحلي وشروط الخضوع الزكوي للمستثمر فيها");
  }
  return {
    carryingAmount: carryingAmountCents / 100,
    categoryRule,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function liabilityAdditionAssessment(details: LiabilityAdditionDetails) {
  const closingBalanceCents = cents(details.closingBalance);
  const categoryRule = LIABILITY_CATEGORIES[details.category];
  const failedConditions: string[] = [];
  let expectedAccountType: "currentLiability" | "nonCurrentLiability" =
    details.category === "currentLiabilityExcess" || details.category === "renewedCurrentDebt"
      ? "currentLiability"
      : "nonCurrentLiability";
  if (closingBalanceCents <= 0) failedConditions.push("رصيد آخر المدة أكبر من صفر");

  if (details.category === "currentLiabilityExcess") {
    const currentAssetsCents = cents(details.currentAssets);
    const currentLiabilitiesCents = cents(details.currentLiabilities);
    const excessCents = Math.max(currentLiabilitiesCents - currentAssetsCents, 0);
    if (closingBalanceCents !== excessCents)
      failedConditions.push("المبلغ يساوي فرق زيادة الالتزامات المتداولة على الأصول المتداولة");
  }
  if (details.category === "renewedCurrentDebt" && !details.renewedSameCreditorPurpose)
    failedConditions.push("تجديد أو إعادة جدولة الدين مع الدائن نفسه وللغرض ذاته");
  if (details.category === "partnerLoan") {
    if (details.companyKind === "singleOwner")
      failedConditions.push("قرض المالك في شركة الشخص الواحد يعامل كحقوق ملكية");
    if (details.companyKind === "notApplicable")
      failedConditions.push("حدد نوع الشركة لقرض الشريك");
    if (details.companyKind === "unlisted") {
      if (!details.auditedStatements) failedConditions.push("قوائم مالية معتمدة من محاسب قانوني");
      if (!details.classifiedAsLiability) failedConditions.push("القرض مصنف ضمن الالتزامات");
      if (!details.fixedRepaymentTerm) failedConditions.push("مدة السداد محددة في عقد التمويل");
      if (!details.marketRateReturn) failedConditions.push("عائد التمويل متوافق مع سعر السوق");
      if (!details.notSoleControl)
        failedConditions.push("المنشأة ليست تحت سيطرة تامة من جهة واحدة");
    }
    if (details.companyKind === "listed" && !details.classifiedAsLiability)
      failedConditions.push("تصنيف القرض كالتزام في قوائم الشركة المدرجة");
    expectedAccountType = "nonCurrentLiability";
  }
  return {
    closingBalance: closingBalanceCents / 100,
    categoryRule,
    expectedAccountType,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function provisionAdditionAssessment(details: ProvisionAdditionDetails) {
  const closingBalanceCents = cents(details.closingBalance);
  const categoryRule = PROVISION_CATEGORIES[details.category];
  const failedConditions: string[] = [];
  if (closingBalanceCents <= 0) failedConditions.push("رصيد آخر المدة أكبر من صفر");
  if (details.category !== "general")
    failedConditions.push("هذا المخصص يعامل كالتزام غير متداول ولا كحقوق ملكية");
  return {
    closingBalance: closingBalanceCents / 100,
    categoryRule,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function equityEquivalentAssessment(details: EquityEquivalentDetails) {
  const closingBalanceCents = cents(details.closingBalance);
  const categoryRule = EQUITY_EQUIVALENT_CATEGORIES[details.category];
  const failedConditions: string[] = [];
  if (closingBalanceCents <= 0) failedConditions.push("رصيد آخر المدة أكبر من صفر");
  if (details.category === "partnerLoan") {
    if (details.companyKind === "listed")
      failedConditions.push("قرض الشركة المدرجة يتبع تصنيفه في القوائم المالية");
    const liabilityConditionsSatisfied =
      details.auditedStatements &&
      details.classifiedAsLiability &&
      details.fixedRepaymentTerm &&
      details.marketRateReturn &&
      details.notSoleControl;
    if (details.companyKind === "unlisted" && liabilityConditionsSatisfied)
      failedConditions.push("قرض الشريك مستوفٍ لشروط معاملته كالتزام وليس كحقوق ملكية");
  }
  if (details.category === "pendingDistribution") {
    if (!details.authorityDistributionDecision)
      failedConditions.push("صدر قرار صاحب الصلاحية بتوزيع الأرباح");
    if (details.depositedDuringYear)
      failedConditions.push("الأرباح المودعة في حسابات المساهمين خلال العام لا تعامل كحقوق ملكية");
  }
  if (details.category === "otherReclassified" && !details.classificationBasis.trim())
    failedConditions.push("أساس إعادة التصنيف إلى ما في حكم حقوق الملكية");
  return {
    closingBalance: closingBalanceCents / 100,
    categoryRule,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function equityTreatmentAssessment(details: EquityTreatmentDetails) {
  const amountCents = cents(details.amount);
  const categoryRule = EQUITY_TREATMENT_CATEGORIES[details.category];
  const failedConditions: string[] = [];
  if (amountCents <= 0) failedConditions.push("قيمة البند أكبر من صفر");
  if (details.category === "distributedProfit") {
    if (!details.authorityDecision) failedConditions.push("صدور قرار التوزيع من صاحب الصلاحية");
    if (!details.paidDuringYear) failedConditions.push("توزيع الأرباح فعلياً خلال العام");
    if (!details.noTaxAvoidancePurpose)
      failedConditions.push("عدم كون التوزيع بقصد تخفيض الوعاء الزكوي");
  }
  if (details.category === "realizedUnrealizedProfit" && !details.includedInEquity)
    failedConditions.push("إدراج الأرباح المحققة وغير المحققة ضمن حقوق الملكية");
  if (
    (details.category === "carriedLoss" || details.category === "treasuryShares") &&
    !details.classifiedInEquity
  )
    failedConditions.push("ظهور البند مخفضاً ضمن حقوق الملكية في قائمة المركز المالي");
  if (details.category === "employeeShareProgram") {
    if (!details.classifiedInEquity) failedConditions.push("ظهور أسهم الخزينة مخفضة لحقوق الملكية");
    if (!details.extraordinaryAssemblyApproved)
      failedConditions.push("موافقة الجمعية غير العادية على الشراء والغرض منه");
    if (!details.approvedEmployeePolicy)
      failedConditions.push("وجود سياسة أو لائحة مكافآت معتمدة لبرنامج أسهم الموظفين");
  }
  return {
    amount: amountCents / 100,
    categoryRule,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function receivableDeductionAssessment(details: ReceivableDeductionDetails) {
  const carryingAmountCents = cents(details.carryingAmount);
  const categoryRule = RECEIVABLE_CATEGORIES[details.category];
  const failedConditions: string[] = [];
  if (carryingAmountCents <= 0) failedConditions.push("القيمة الدفترية أكبر من صفر");
  if (!details.noOffsetApplied)
    failedConditions.push("عدم إجراء مقاصة مع رصيد دائن ولو كان الطرف نفسه");

  if (details.category === "partnerLoan") {
    if (!details.borrowerSubjectToZakat)
      failedConditions.push("المدين خاضع لجباية الزكاة لدى الهيئة");
    if (details.borrowerKind === "notApplicable") failedConditions.push("حدد نوع الجهة المدينة");
    if (details.borrowerKind === "listed")
      failedConditions.push("قروض الشركات المدرجة لا تحسم من الوعاء");
    if (details.borrowerKind === "unlisted") {
      if (!details.borrowerFinancialStatements)
        failedConditions.push("وجود قوائم مالية للجهة الممنوحة");
      if (!details.repaymentTermUnspecified)
        failedConditions.push("مدة السداد غير محددة في عقد التمويل");
      if (!details.returnNotMarketRate)
        failedConditions.push("عائد التمويل غير متوافق مع سعر السوق");
      if (!details.taxpayerFullControl)
        failedConditions.push("الجهة الممنوحة تحت السيطرة التامة للمكلف");
    }
    if (details.borrowerKind === "singleOwner" && !details.borrowerRegistered)
      failedConditions.push("المدين مسجل لدى الهيئة");
  }
  if (details.category === "governmentOverdue") {
    if (!details.governmentDelayProven)
      failedConditions.push("ثبوت أن سبب تأخر السداد يرجع إلى الجهة الحكومية");
    if (!details.entitlementDocuments)
      failedConditions.push("مستندات الاستحقاق وتأخر الجهة الحكومية في الصرف");
    if (!details.classifiedCurrent) failedConditions.push("المستحق مصنف ضمن الأصول المتداولة");
  }
  if (details.category === "otherLoan")
    failedConditions.push("القروض المدينة الأخرى لا تحسم وفق المادة 33");
  if (details.category === "financeLeaseAsset" && !details.financeLeaseBotProject)
    failedConditions.push("الأصل المؤجر تمويلياً لا يحسم إلا لمشروع بناء وتشغيل وتحويل مؤهل");

  return {
    carryingAmount: carryingAmountCents / 100,
    categoryRule,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function specialAssetDeductionAssessment(details: SpecialAssetDeductionDetails) {
  const carryingAmountCents = cents(details.carryingAmount);
  const categoryRule = SPECIAL_ASSET_CATEGORIES[details.category];
  const failedConditions: string[] = [];
  if (carryingAmountCents <= 0) failedConditions.push("القيمة الدفترية أكبر من صفر");
  if (!details.listedInStatements) failedConditions.push("الأصل ظاهر في القوائم المالية");

  if (details.category === "biologicalAsset") {
    if (!details.classifiedNonCurrent) failedConditions.push("الأصل الحيوي مصنف غير متداول");
    if (details.heldForSale) failedConditions.push("الأصل الحيوي غير معد للبيع");
  }
  if (details.category === "spareParts" && !details.notForSale)
    failedConditions.push("المواد أو قطع الغيار غير معدة للبيع");
  if (details.category === "rawMaterials") {
    if (!details.notForSale) failedConditions.push("المواد الخام غير معدة للبيع بذاتها");
    if (!details.notPartOfFinalProduct)
      failedConditions.push("المواد الخام ليست جزءاً من المنتج النهائي");
  }
  if (details.category === "employeeHousing") {
    if (!details.classifiedNonCurrent) failedConditions.push("المساكن مصنفة أصلاً غير متداول");
    if (!details.employeeHousingPurpose)
      failedConditions.push("الغرض من المساكن توفير السكن لموظفي المكلف");
  }
  if (details.category === "employeeHousingLoan") {
    if (!details.interestFreeOrDeferredSale)
      failedConditions.push("التمويل قرض حسن أو بيع آجل ضمن برنامج دعم المساكن");
    if (!details.noFinancialProfitOrExtraFees)
      failedConditions.push("لا توجد أرباح مالية أو رسوم زائدة على أصل التمويل");
    if (!details.unitPriceNotAboveCost)
      failedConditions.push("سعر الوحدة على الموظف لا يتجاوز تكلفتها الفعلية");
    if (!details.noEarlyTerminationExtras)
      failedConditions.push("لا مبالغ إضافية على الموظف بما في ذلك الإنهاء المبكر");
  }
  if (details.category === "sukukBond") {
    if (!details.heldForNonTrading) failedConditions.push("الصك أو السند محتفظ به لغير المتاجرة");
    if (!details.issuerTreatsAsCapital)
      failedConditions.push("المصدر يعامل الصك أو السند معاملة رأس المال زكوياً");
    if (!details.issuerDeclaration)
      failedConditions.push("يوجد تصريح من المصدر بمستند تقبله الهيئة عن معاملة رأس المال");
  }
  if (details.category === "statutoryDeposit") {
    if (!details.legallyRequiredDeposit)
      failedConditions.push("المكلف ملزم نظاماً بإيداعها لدى الجهة المختصة");
    if (!details.noReturn) failedConditions.push("لا يستحق المكلف أي عائد على الوديعة");
  }
  return {
    carryingAmount: carryingAmountCents / 100,
    categoryRule,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

export function badDebtAssessment(details: BadDebtDetails) {
  const debtCents = cents(details.debtAmount);
  const revenueCents = cents(details.annualRevenue);
  const withinOnePercent = BigInt(debtCents) * 100n <= BigInt(revenueCents);
  const certificateExempt = withinOnePercent || details.finalInsolvencyJudgment;
  const certificateSatisfied = details.auditorCertificate || certificateExempt;
  const failedConditions: string[] = [];
  if (!certificateSatisfied)
    failedConditions.push("شهادة محاسب قانوني بقرار الشطب أو تحقق أحد إعفاءيها");
  if (!details.revenueRecognized) failedConditions.push("إثبات الاعتراف بالإيراد في سنة استحقاقه");
  if (!details.businessRelated) failedConditions.push("كون الدين ناتجاً عن ممارسة النشاط");
  if (!details.notRelatedParty) failedConditions.push("ألا يكون المدين جهة مرتبطة");
  return {
    debtAmount: debtCents / 100,
    annualRevenue: revenueCents / 100,
    withinOnePercent,
    certificateExempt,
    certificateSatisfied,
    accepted: failedConditions.length === 0,
    failedConditions,
  };
}

function validReviewDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function addUtcDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function filingComplianceAssessment(
  details: FilingComplianceDetails,
  company: CompanyProfile,
  accounts: Account[],
  context: {
    trialBalanced: boolean;
    statementsBalanced: boolean;
    calculationReady: boolean;
    blockingIssues: string[];
    incompleteAuditItems: number;
    zakatDue: number | null;
    method: ZakatProfile["method"];
  },
) {
  const initialDeadline = addUtcDays(company.periodEnd, 120);
  const authorityDeadlineValid =
    !details.authorityDeadline ||
    (validReviewDate(details.authorityDeadline) && details.authorityDeadline >= initialDeadline);
  const finalDeadline =
    authorityDeadlineValid && details.authorityDeadline
      ? details.authorityDeadline
      : initialDeadline;
  const unclassifiedAccounts =
    context.method === "accounts"
      ? accountPresentationSlices(accounts).filter(
          (slice) =>
            !slice.isRemainder &&
            Math.abs(slice.amount) >= 0.005 &&
            slice.zakatClass === "unclassified",
        )
      : [];
  const checks = [
    {
      key: "calculation",
      label: "اكتمال احتساب واعتماد ورقة الزكاة",
      article: "98، 102",
      passed:
        context.calculationReady &&
        context.blockingIssues.length === 0 &&
        context.zakatDue !== null,
      detail:
        context.blockingIssues.join("؛ ") ||
        (context.zakatDue === null ? "لم ينتج مبلغ زكاة معتمد" : "الاحتساب الداخلي مكتمل"),
    },
    {
      key: "statements",
      label: "توازن ميزان المراجعة والقوائم المالية",
      article: "98، 111",
      passed:
        context.method === "estimated" || (context.trialBalanced && context.statementsBalanced),
      detail:
        context.method === "estimated"
          ? "لا يعتمد المسار التقديري على ميزان مكلف الحسابات"
          : context.trialBalanced && context.statementsBalanced
            ? "الميزان والقوائم متوازنة"
            : "يوجد فرق في ميزان المراجعة أو المركز المالي",
    },
    {
      key: "classification",
      label: "تصنيف جميع الحسابات ذات الرصيد زكوياً",
      article: "98، 111",
      passed: unclassifiedAccounts.length === 0,
      detail: unclassifiedAccounts.length
        ? `حسابات غير مصنفة: ${unclassifiedAccounts.map((account) => account.name).join("، ")}`
        : "لا توجد أرصدة غير مصنفة",
    },
    {
      key: "audit",
      label: "اكتمال فحص بنود الإضافات والحسميات",
      article: "98، 111",
      passed: context.incompleteAuditItems === 0,
      detail: context.incompleteAuditItems
        ? `${context.incompleteAuditItems} بند تدقيق غير مكتمل`
        : "سجل التدقيق مكتمل",
    },
    {
      key: "portal",
      label: "مطابقة نموذج بوابة الهيئة مع ورقة العمل",
      article: "102",
      passed: details.portalReturnReconciled,
      detail: details.portalReturnReconciled ? "تمت المطابقة" : "يلزم تأكيد المطابقة",
    },
    {
      key: "attachments",
      label: "اكتمال مستندات الإقرار ومرجع حزمة المرفقات",
      article: "98، 102",
      passed: details.supportingDocumentsComplete && Boolean(details.attachmentReference.trim()),
      detail: details.attachmentReference.trim() || "مرجع حزمة المرفقات غير مسجل",
    },
    {
      key: "arabic",
      label: "المستندات والإيضاحات باللغة العربية",
      article: "99",
      passed: details.arabicDocumentsConfirmed,
      detail: details.arabicDocumentsConfirmed ? "مؤكد" : "يلزم التأكيد",
    },
    {
      key: "authorized",
      label: "التقديم من ذي صفة",
      article: "99",
      passed:
        details.authorizedCapacityConfirmed && Boolean(details.authorizedSubmitterName.trim()),
      detail: details.authorizedSubmitterName.trim() || "اسم مقدم الإقرار غير مسجل",
    },
    {
      key: "payment",
      label: "جاهزية أداء المستحقات الزكوية",
      article: "98، 102",
      passed: details.paymentReady,
      detail: details.paymentReady ? "مؤكد" : "يلزم تأكيد وسيلة السداد",
    },
    {
      key: "retention",
      label: "الاحتفاظ بمستندات الإقرار داخل المملكة عشر سنوات",
      article: "110",
      passed: details.recordsRetentionConfirmed,
      detail: details.recordsRetentionConfirmed ? "مؤكد" : "يلزم التأكيد",
    },
    {
      key: "accuracy",
      label: "إقرار الإدارة بصحة البيانات وقابليتها للإثبات",
      article: "111",
      passed: details.accuracyRepresentationConfirmed,
      detail: details.accuracyRepresentationConfirmed ? "مؤكد" : "يلزم اعتماد الإدارة",
    },
    {
      key: "deadline",
      label: "موعد التقديم ضمن المهلة النظامية",
      article: "102",
      passed:
        authorityDeadlineValid &&
        validReviewDate(details.plannedSubmissionDate) &&
        details.plannedSubmissionDate <= finalDeadline,
      detail: !authorityDeadlineValid
        ? "الموعد المعتمد من الهيئة لا يجوز أن يسبق الموعد النظامي الأولي"
        : !validReviewDate(details.plannedSubmissionDate)
          ? `حدد تاريخ التقديم المخطط قبل ${finalDeadline}`
          : details.plannedSubmissionDate <= finalDeadline
            ? `التقديم مخطط في ${details.plannedSubmissionDate} قبل الموعد ${finalDeadline}`
            : `تاريخ التقديم المخطط يتجاوز الموعد ${finalDeadline}`,
    },
  ];
  return {
    readyToFile: checks.every((check) => check.passed),
    initialDeadline,
    finalDeadline,
    authorityDeadlineApplied: Boolean(details.authorityDeadline && authorityDeadlineValid),
    passedCount: checks.filter((check) => check.passed).length,
    failedCount: checks.filter((check) => !check.passed).length,
    checks,
  };
}

export function zakatWorkpaper(
  company: CompanyProfile,
  accounts: Account[],
  rows: ZakatWorkpaperRow[],
  profile: ZakatProfile = DEFAULT_ZAKAT_PROFILE,
  certification: ZakatCertification = DEFAULT_ZAKAT_CERTIFICATION,
) {
  const ruleSet = resolveZakatRuleSet(profile.ruleSetId);
  const assets = balanceSheet(accounts);
  const income = incomeStatement(accounts);
  const trial = trialBalanceTotals(accounts);
  const accountIds = new Set(accounts.map((a) => a.id));
  const allocated = new Map<string, number>();
  const presentationSlices = accountPresentationSlices(accounts).filter(
    (slice) => !slice.isRemainder,
  );
  const equityCents = Math.round(assets.totalEquity * 100);
  const bookResultCents = Math.round(income.netIncome * 100);
  let additionCents = 0;
  let deductionCents = 0;
  let profitAdjustmentCents = 0;
  let nonCurrentDeductionCents = 0;
  let currentDeductionCents = 0;
  let liabilityAdditionCents = 0;
  let nonCurrentLiabilityAdditionCents = 0;
  let currentStatutoryLiabilityAdditionCents = 0;
  let equityEquivalentLiabilityCents = 0;
  let equityEquivalentAdditionCents = 0;
  const issues: string[] = [];
  const warnings: string[] = [];
  const rowAuditIssues = new Map<string, string[]>();
  const calculationRows =
    profile.method === "estimated" || profile.activity === "finance" ? [] : rows;
  const days = financialPeriodDays(company);
  const scope = zakatScope(profile, days);
  const merger = mergerAssessment(profile.mergerDetails, company, profile.yearBasis, days);
  const effectiveRate = scope.shortPeriodNotSubject
    ? 0
    : profile.periodKind === "merger"
      ? merger.effectiveRate
      : zakatRate(profile, days);
  issues.push(...scope.blockers);
  if (profile.periodKind === "merger" && !merger.accepted)
    issues.push(`بيانات معالجة الاندماج غير مكتملة: ${merger.failedConditions.join("، ")}`);
  if (profile.filing === "consolidated" && profile.consolidatedFiling.structure === "holding") {
    const parent = profile.consolidatedFiling.members.find((member) => member.role === "parent");
    const hasFinanceSubsidiary = profile.consolidatedFiling.members.some(
      (member) => member.role === "subsidiary" && member.financeActivity,
    );
    if (parent && !parent.financeActivity && hasFinanceSubsidiary && profile.activity === "finance")
      issues.push(
        "شركة التمويل التابعة لقابضة غير تمويلية لا تحاسب بمسار أنشطة التمويل عند الإقرار الموحد وفق المادة 16/6",
      );
  }
  if (scope.finalShortPeriodNotSubject)
    warnings.push(
      profile.method === "estimated"
        ? "الفترة النهائية لمكلف التقديري أقل من 354 يوماً؛ لا تخضع وفق المادة 85"
        : "الفترة النهائية أقل من 354 يوماً؛ لا تخضع وفق المادة 15/4، مع وجوب توثيق تاريخ التوقف",
    );
  if (scope.firstShortEstimatedPeriodNotSubject)
    warnings.push("الفترة الأولى لمكلف التقديري أقل من 354 يوماً؛ لا تخضع وفق المادة 85");
  if (profile.method === "accounts" && profile.periodKind === "first" && days < 354)
    warnings.push("الفترة الأولى الأقل من 354 يوماً تخضع وفق المادة 15/3");
  if (profile.periodKind === "merger" && merger.transactionType === "newEntity")
    warnings.push(
      merger.statutoryYears === 2
        ? "فترة الكيان الجديد أطول من سنة معيارية؛ احتسبت كسنتين كاملتين وفق المادة 14/1، ولا يطبق استثناء الفترة النهائية القصيرة"
        : "فترة الكيان الجديد احتسبت كسنة كاملة وفق المادة 14/1، ولا يطبق استثناء الفترة النهائية القصيرة",
    );
  if (profile.periodKind === "merger" && merger.transactionType === "acquisition")
    warnings.push(
      "اتبع الاحتساب السنة المالية للمكلف المستحوذ؛ يجب مطابقة بدايتها مع آخر إقرار مقدم للهيئة وفق المادة 14/2",
    );
  if (profile.method === "accounts" && (!trial.balanced || !assets.balanced))
    issues.push("القوائم غير متوازنة");
  if (!zakatRuleSetAppliesToPeriod(company, ruleSet))
    issues.push(
      `إصدار القواعد «${ruleSet.id}» غير ساري على فترة تبدأ في ${company.periodStart}؛ نطاق السريان يبدأ من ${ruleSet.effectiveFrom}${
        ruleSet.effectiveTo ? ` وينتهي في ${ruleSet.effectiveTo}` : ""
      }`,
    );
  if (profile.method === "accounts" && profile.activity === "standard" && !calculationRows.length)
    warnings.push("لا توجد بنود في ورقة الزكاة؛ يعتمد الصفر فقط بعد تأكيد اكتمال الفحص");
  if (profile.method === "accounts" && profile.activity === "finance" && rows.length)
    warnings.push(
      "بنود ورقة النشاط العام لا تدخل في معادلة أنشطة التمويل؛ استخدم مدخلات المواد 67–70",
    );
  if (profile.method === "estimated" && rows.length)
    warnings.push("بنود مكلف الحسابات لا تدخل في وعاء المكلف التقديري وفق المواد 82–91");
  if (profile.filing === "consolidated" && profile.consolidatedFiling.eliminations.length)
    warnings.push(
      "سجل الاستبعادات البينية للتدقيق فقط؛ يفترض أن أرصدة ميزان المراجعة الموحد تعكس هذه القيود ولا يعاد تطبيقها على الوعاء",
    );
  if (profile.method === "accounts")
    accountPresentationSlices(accounts)
      .filter((slice) => !slice.isRemainder)
      .forEach((slice) => {
        const hasBalance = Math.abs(slice.amount) >= 0.005;
        if (hasBalance && slice.zakatClass === "unclassified")
          warnings.push(`البند «${slice.name}» له رصيد ولم يحدد له تصنيف زكوي تفصيلي`);
        if (
          hasBalance &&
          (slice.zakatClass === "relatedPartyReceivable" ||
            slice.zakatClass === "relatedPartyPayable" ||
            slice.zakatClass === "partnerLoan")
        )
          warnings.push(
            `البند «${slice.name}» مرتبط بطرف ذي علاقة؛ يلزم توثيق العلاقة وتعليمات التسعير`,
          );
        if (
          hasBalance &&
          (slice.zakatClass === "inventoryForUse" ||
            slice.zakatClass === "rawMaterialsNotFinal" ||
            slice.zakatClass === "employeeHousingLoan" ||
            slice.zakatClass === "statutoryDeposit" ||
            slice.zakatClass === "sukukBond")
        )
          warnings.push(
            `البند «${slice.name}» ذو تصنيف قد يؤثر في الحسم؛ اربطه بفحص زكوي ومستند مؤيد`,
          );
      });
  const seen = new Set<string>();
  calculationRows.forEach((row, index) => {
    const issueStart = issues.length;
    if (!row.id || seen.has(row.id)) throw new Error(`معرّف بند زكوي مكرر أو فارغ: ${index + 1}`);
    seen.add(row.id);
    if (!Object.hasOwn(ZAKAT_RULES, row.rule))
      throw new Error(`تصنيف بند زكوي غير معروف: ${index + 1}`);
    const rule = ZAKAT_RULES[row.rule];
    const profitRule =
      row.rule === "profit" ? ZAKAT_PROFIT_ADJUSTMENTS[row.profitType ?? "legacy"] : null;
    const amount = cents(row.amount, profitRule?.sign === "signed");
    if (row.rule === "profit" && (!row.profitType || row.profitType === "legacy"))
      issues.push(`البند ${index + 1}: أعد تصنيف تسوية نتيجة النشاط وفق المواد 60–65`);
    if (row.rule === "profit" && row.profitType === "unreportedRevenue") {
      if (!row.article60) issues.push(`البند ${index + 1}: أكمل بيانات حاسبة المادة 60`);
      else {
        const calculation = article60Calculation(row.article60);
        if (calculation.difference > 0 && calculation.declaredRevenue === 0)
          issues.push(
            `البند ${index + 1}: لا يمكن اشتقاق هامش مجمل الربح مع إيراد مصرح به يساوي صفراً؛ يلزم توثيق المعالجة`,
          );
        if (amount !== Math.round(calculation.adjustment * 100))
          issues.push(`البند ${index + 1}: مبلغ تسوية المادة 60 لا يطابق ناتج الحاسبة`);
      }
    }
    if (row.rule === "profit" && row.profitType === "overstatedExpense") {
      if (!row.article61) issues.push(`البند ${index + 1}: أكمل بيانات حاسبة المادة 61`);
      else {
        const calculation = article61Calculation(row.article61);
        if (amount !== Math.round(calculation.adjustment * 100))
          issues.push(`البند ${index + 1}: مبلغ تسوية المادة 61 لا يطابق فرق المصروفات`);
      }
    }
    if (row.rule === "profit" && row.profitType === "unsupportedExpense") {
      if (!row.expenseAcceptance)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق قبول المصروف للمادتين 62 و63`);
      else {
        const assessment = expenseAcceptanceAssessment(row.expenseAcceptance);
        if (amount !== Math.round(assessment.expenseAmount * 100))
          issues.push(`البند ${index + 1}: مبلغ الإضافة لا يطابق قيمة المصروف المفحوص`);
        if (assessment.accepted)
          issues.push(
            `البند ${index + 1}: المصروف مستوفٍ لشروط القبول؛ لا يسجل ضمن المصروفات غير المقبولة`,
          );
      }
    }
    if (row.rule === "profit" && row.profitType === "revaluation") {
      if (!row.article64) issues.push(`البند ${index + 1}: أكمل بيانات إعادة التقييم للمادة 64`);
      else {
        const calculation = article64Calculation(row.article64);
        if (!row.article64.valuationBasis.trim())
          issues.push(`البند ${index + 1}: اذكر أساس تحديد القيمة الحقيقية للمادة 64`);
        if (calculation.adjustment === 0)
          issues.push(`البند ${index + 1}: لا يوجد فرق قيمة يستلزم تسوية المادة 64`);
        if (amount !== Math.round(calculation.adjustment * 100))
          issues.push(`البند ${index + 1}: مبلغ تسوية المادة 64 لا يطابق فرق إعادة التقييم`);
      }
    }
    if (row.rule === "profit" && row.profitType === "badDebtDisallowance") {
      if (!row.badDebt) issues.push(`البند ${index + 1}: أكمل قائمة تحقق الدين المعدوم للمادة 65`);
      else {
        const assessment = badDebtAssessment(row.badDebt);
        if (amount !== Math.round(assessment.debtAmount * 100))
          issues.push(`البند ${index + 1}: مبلغ الإضافة لا يطابق قيمة الدين المعدوم`);
        if (assessment.accepted)
          issues.push(
            `البند ${index + 1}: الدين مستوفٍ لشروط القبول؛ لا يسجل ضمن الديون المعدومة غير المقبولة`,
          );
      }
    }
    if (row.rule === "fixedAsset") {
      if (!row.fixedAssetDeduction)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق حسم الأصل للمواد 48 و49`);
      else {
        const assessment = fixedAssetDeductionAssessment(row.fixedAssetDeduction);
        if (amount !== Math.round(assessment.netBookValue * 100))
          issues.push(`البند ${index + 1}: مبلغ الحسم لا يطابق صافي القيمة الدفترية للأصل`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: شروط حسم الأصل غير مكتملة: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (row.rule === "intangible") {
      if (!row.intangibleDeduction)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق حسم الأصل غير الملموس للمادة 50`);
      else {
        const assessment = intangibleDeductionAssessment(row.intangibleDeduction);
        if (amount !== Math.round(assessment.netBookValue * 100))
          issues.push(`البند ${index + 1}: مبلغ الحسم لا يطابق صافي قيمة الأصل غير الملموس`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: شروط حسم الأصل غير الملموس غير مكتملة: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (row.rule === "investment") {
      if (!row.investmentDeduction)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق حسم الاستثمار للمواد 42–47`);
      else {
        const assessment = investmentDeductionAssessment(row.investmentDeduction);
        if (amount !== Math.round(assessment.carryingAmount * 100))
          issues.push(`البند ${index + 1}: مبلغ الحسم لا يطابق القيمة الدفترية للاستثمار`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: شروط حسم الاستثمار غير مكتملة: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (row.rule === "receivable") {
      if (!row.receivableDeduction)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق الرصيد المدين للمواد 31–35`);
      else {
        const assessment = receivableDeductionAssessment(row.receivableDeduction);
        if (amount !== Math.round(assessment.carryingAmount * 100))
          issues.push(`البند ${index + 1}: مبلغ الحسم لا يطابق القيمة الدفترية للرصيد المدين`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: شروط حسم الرصيد المدين غير مكتملة: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (row.rule === "specialAsset") {
      if (!row.specialAssetDeduction)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق الأصل الخاص للمواد 51–56`);
      else {
        const assessment = specialAssetDeductionAssessment(row.specialAssetDeduction);
        if (amount !== Math.round(assessment.carryingAmount * 100))
          issues.push(`البند ${index + 1}: مبلغ الحسم لا يطابق القيمة الدفترية للأصل الخاص`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: شروط حسم الأصل الخاص غير مكتملة: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (row.rule === "liability") {
      if (!row.liabilityAddition)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق إضافة الالتزام للمادتين 29 و30`);
      else {
        const assessment = liabilityAdditionAssessment(row.liabilityAddition);
        if (amount !== Math.round(assessment.closingBalance * 100))
          issues.push(`البند ${index + 1}: مبلغ إضافة الالتزام لا يطابق رصيد آخر المدة`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: شروط إضافة الالتزام غير مكتملة: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (row.rule === "provision") {
      if (!row.provisionAddition)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق المخصص للمادة 24`);
      else {
        const assessment = provisionAdditionAssessment(row.provisionAddition);
        if (amount !== Math.round(assessment.closingBalance * 100))
          issues.push(`البند ${index + 1}: مبلغ إضافة المخصص لا يطابق رصيد آخر المدة`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: المخصص غير مؤهل للمعاملة كحقوق ملكية: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (row.rule === "equityEquivalent") {
      if (!row.equityEquivalent)
        issues.push(`البند ${index + 1}: أكمل قائمة تحقق البند في حكم حقوق الملكية`);
      else {
        const assessment = equityEquivalentAssessment(row.equityEquivalent);
        if (amount !== Math.round(assessment.closingBalance * 100))
          issues.push(`البند ${index + 1}: مبلغ البند لا يطابق رصيد آخر المدة`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: شروط المعاملة كحقوق ملكية غير مكتملة: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (row.rule === "equityTreatment") {
      if (!row.equityTreatment)
        issues.push(`البند ${index + 1}: أكمل فحص معالجة حقوق الملكية للمواد 37–41`);
      else {
        const assessment = equityTreatmentAssessment(row.equityTreatment);
        if (amount !== Math.round(assessment.amount * 100))
          issues.push(`البند ${index + 1}: مبلغ الفحص لا يطابق قيمة معالجة حقوق الملكية`);
        if (!assessment.accepted)
          issues.push(
            `البند ${index + 1}: معالجة حقوق الملكية غير مكتملة: ${assessment.failedConditions.join("، ")}`,
          );
      }
    }
    if (rule.kind === "profit") profitAdjustmentCents += amount;
    else if (rule.kind === "addition") {
      additionCents += amount;
      if (row.rule === "liability") {
        liabilityAdditionCents += amount;
        if (
          row.liabilityAddition &&
          liabilityAdditionAssessment(row.liabilityAddition).expectedAccountType ===
            "currentLiability"
        )
          currentStatutoryLiabilityAdditionCents += amount;
        else nonCurrentLiabilityAdditionCents += amount;
      }
      if (row.rule === "provision" || row.rule === "equityEquivalent")
        equityEquivalentAdditionCents += amount;
    } else if (rule.kind === "deduction") deductionCents += amount;
    if (!row.accountId || !accountIds.has(row.accountId))
      issues.push(`البند ${index + 1}: اربطه بحساب موجود في ميزان المراجعة`);
    const account = accounts.find((a) => a.id === row.accountId);
    if (account) {
      const sourceSlices = presentationSlices.filter((slice) => slice.accountId === account.id);
      const sourceSlice = row.allocationId
        ? sourceSlices.find((slice) => slice.id === row.allocationId)
        : account.allocations?.length
          ? undefined
          : sourceSlices[0];
      const sourceType = sourceSlice?.type ?? account.type;
      if (account.allocations?.length && !row.allocationId)
        issues.push(`البند ${index + 1}: اختر جزء التوزيع المحدد من حساب المصدر`);
      if (row.allocationId && !sourceSlice)
        issues.push(`البند ${index + 1}: جزء توزيع حساب المصدر غير موجود`);
      if (!sourceSlice || sourceSlice.zakatClass === "unclassified")
        warnings.push(`البند ${index + 1}: يفضّل استكمال التصنيف الزكوي التفصيلي لحساب المصدر`);
      if (
        (row.rule === "liability" || row.rule === "provision" || row.rule === "equityEquivalent") &&
        !isLiabilityType(sourceType)
      )
        issues.push(`البند ${index + 1}: حساب المصدر ليس التزاماً`);
      if (row.rule === "equityTreatment" && sourceType !== "equity")
        issues.push(`البند ${index + 1}: حساب معالجة المواد 37–41 ليس ضمن حقوق الملكية`);
      if (row.rule === "liability" && row.liabilityAddition) {
        const expectedType = liabilityAdditionAssessment(row.liabilityAddition).expectedAccountType;
        if (sourceType !== expectedType)
          issues.push(
            `البند ${index + 1}: تصنيف حساب الالتزام لا يطابق ${expectedType === "currentLiability" ? "الحالة المتداولة" : "الحالة غير المتداولة"} المختارة`,
          );
      }
      if (
        (row.rule === "fixedAsset" || row.rule === "intangible") &&
        sourceType !== "nonCurrentAsset"
      )
        issues.push(`البند ${index + 1}: حساب المصدر ليس أصلاً غير متداول`);
      if (row.rule === "investment" && !isAssetType(sourceType))
        issues.push(`البند ${index + 1}: حساب الاستثمار ليس أصلاً`);
      if (row.rule === "investment" && sourceType !== "nonCurrentAsset")
        issues.push(`البند ${index + 1}: الاستثمار المحسوم يجب أن يكون مصنفاً غير متداول`);
      if (row.rule === "receivable" && !isAssetType(sourceType))
        issues.push(`البند ${index + 1}: حساب الرصيد المدين ليس أصلاً`);
      if (row.rule === "specialAsset" && !isAssetType(sourceType))
        issues.push(`البند ${index + 1}: حساب الأصل الخاص ليس أصلاً`);
      if (
        row.rule === "receivable" &&
        row.receivableDeduction?.category === "governmentOverdue" &&
        sourceType !== "currentAsset"
      )
        issues.push(`البند ${index + 1}: المستحق الحكومي المتأخر يجب أن يصنف أصلاً متداولاً`);
      if (
        row.rule === "specialAsset" &&
        (row.specialAssetDeduction?.category === "biologicalAsset" ||
          row.specialAssetDeduction?.category === "employeeHousing") &&
        sourceType !== "nonCurrentAsset"
      )
        issues.push(`البند ${index + 1}: فئة الأصل الخاص المختارة يجب أن تصنف غير متداولة`);
      if (
        row.rule === "specialAsset" &&
        row.specialAssetDeduction?.category === "rawMaterials" &&
        sourceType !== "currentAsset"
      )
        issues.push(`البند ${index + 1}: المواد الخام المحسومة يجب أن تصنف أصلاً متداولاً`);
      if (
        row.rule === "profit" &&
        (isAssetType(sourceType) || isLiabilityType(sourceType) || sourceType === "equity")
      )
        issues.push(`البند ${index + 1}: تسوية نتيجة النشاط مرتبطة بحساب مركز مالي`);
      if (row.rule !== "profit" && row.rule !== "equityTreatment") {
        const sourceKey = JSON.stringify([account.id, row.allocationId || ""]);
        allocated.set(sourceKey, (allocated.get(sourceKey) ?? 0) + amount);
      }
      if (rule.kind === "deduction" && sourceType === "nonCurrentAsset")
        nonCurrentDeductionCents += amount;
      if (rule.kind === "deduction" && sourceType === "currentAsset")
        currentDeductionCents += amount;
      if (
        (row.rule === "provision" || row.rule === "equityEquivalent") &&
        sourceType === "nonCurrentLiability"
      )
        equityEquivalentLiabilityCents += amount;
    }
    if (!row.evidence.trim()) issues.push(`البند ${index + 1}: اذكر مرجع المستند والتسوية`);
    if (!row.reviewed) issues.push(`البند ${index + 1}: لم يراجعه المختص`);
    rowAuditIssues.set(row.id, issues.slice(issueStart));
  });
  const reconciliations = [...allocated].map(([sourceKey, amount]) => {
    const [accountId, allocationId] = JSON.parse(sourceKey) as [string, string];
    const account = accounts.find((a) => a.id === accountId)!;
    const allocation = allocationId
      ? presentationSlices.find(
          (slice) => slice.accountId === accountId && slice.id === allocationId,
        )
      : undefined;
    const balance = Math.round(
      (allocation
        ? allocation.amount
        : isAssetType(account.type)
          ? debitBalance(account)
          : creditBalance(account)) * 100,
    );
    if (amount > balance)
      issues.push(
        `المصدر «${allocation?.name ?? account.name}»: مجموع البنود المرتبطة يتجاوز رصيده في المركز المالي`,
      );
    return {
      accountId,
      allocationId,
      accountName: allocation?.name ?? account.name,
      accountBalance: balance / 100,
      allocated: amount / 100,
      difference: (balance - amount) / 100,
    };
  });
  const totalNonCurrentAssetsCents = presentationSlices
    .filter((slice) => slice.type === "nonCurrentAsset")
    .reduce((total, slice) => total + Math.round(slice.amount * 100), 0);
  const totalNonCurrentLiabilitiesCents = presentationSlices
    .filter((slice) => slice.type === "nonCurrentLiability")
    .reduce((total, slice) => total + Math.round(slice.amount * 100), 0);
  const totalCurrentAssetsCents = presentationSlices
    .filter((slice) => slice.type === "currentAsset")
    .reduce((total, slice) => total + Math.round(slice.amount * 100), 0);
  const totalCurrentLiabilitiesCents = presentationSlices
    .filter((slice) => slice.type === "currentLiability")
    .reduce((total, slice) => total + Math.round(slice.amount * 100), 0);
  const eligibleNonCurrentDeductionsCents = Math.min(
    nonCurrentDeductionCents,
    totalNonCurrentAssetsCents,
  );
  const undeductedNonCurrentAssetsCents = Math.max(
    totalNonCurrentAssetsCents - eligibleNonCurrentDeductionsCents,
    0,
  );
  const liabilityPoolCents = Math.max(
    totalNonCurrentLiabilitiesCents - equityEquivalentLiabilityCents,
    0,
  );
  const excludedLiabilitiesCents = Math.min(
    prorateCents(liabilityPoolCents, undeductedNonCurrentAssetsCents, totalNonCurrentAssetsCents),
    undeductedNonCurrentAssetsCents,
  );
  const maximumLiabilityAdditionCents = Math.min(
    Math.max(liabilityPoolCents - excludedLiabilitiesCents, 0),
    deductionCents,
  );
  if (nonCurrentLiabilityAdditionCents > maximumLiabilityAdditionCents)
    issues.push(
      "إضافات الالتزامات المدخلة تتجاوز الحد الأولي وفق تنسيب المادة 25؛ راجع التصنيف وقيم الأصول المحسومة",
    );
  const allowedNonCurrentLiabilityAdditionCents = Math.min(
    nonCurrentLiabilityAdditionCents,
    maximumLiabilityAdditionCents,
  );
  const automaticCurrentLiabilityAdditionCents = Math.min(
    prorateCents(totalCurrentLiabilitiesCents, currentDeductionCents, totalCurrentAssetsCents),
    currentDeductionCents,
  );
  const potentialLiabilityAdditionCents =
    allowedNonCurrentLiabilityAdditionCents +
    currentStatutoryLiabilityAdditionCents +
    automaticCurrentLiabilityAdditionCents;
  const allowedLiabilityAdditionCents = Math.min(potentialLiabilityAdditionCents, deductionCents);
  if (potentialLiabilityAdditionCents > deductionCents)
    issues.push("مجموع إضافات الالتزامات يتجاوز مجموع عناصر الحسم وفق المادة 23");
  const regulatedAdditionCents =
    additionCents - liabilityAdditionCents + allowedLiabilityAdditionCents;
  const calculatedBaseCents =
    equityCents + regulatedAdditionCents + profitAdjustmentCents - deductionCents;
  const adjustedResultCents = bookResultCents + profitAdjustmentCents;
  const totalAssetsCents = Math.round(assets.totalAssets * 100);
  const nonDeductedAssetsCents = Math.max(
    totalAssetsCents - Math.min(deductionCents, totalAssetsCents),
    0,
  );
  const minimumAlternativeCents = nonDeductedAssetsCents + profitAdjustmentCents;
  const minimumApplied = adjustedResultCents > 0 && calculatedBaseCents < adjustedResultCents;
  const afterMinimumCents = Math.max(
    minimumApplied ? Math.min(adjustedResultCents, minimumAlternativeCents) : calculatedBaseCents,
    0,
  );
  const upperLimitCents = Math.max(
    equityCents + equityEquivalentAdditionCents + profitAdjustmentCents,
    0,
  );
  const preliminaryBaseCents = Math.min(afterMinimumCents, upperLimitCents);
  const upperLimitApplied = preliminaryBaseCents < afterMinimumCents;
  const financeActivity = financeActivityAssessment(
    profile.method === "accounts" && profile.activity === "finance"
      ? profile.financeActivity
      : DEFAULT_FINANCE_ACTIVITY,
    {
      totalAssets: assets.totalAssets,
      equity: assets.totalEquity,
      netProfitBeforeZakat: income.netIncome + income.totalZakat,
      grossProfit: income.grossProfit,
    },
  );
  if (profile.method === "accounts" && profile.activity === "finance" && !financeActivity.accepted)
    issues.push(`مسار أنشطة التمويل غير مكتمل: ${financeActivity.failedConditions.join("، ")}`);
  const estimatedActivity = estimatedActivityAssessment(
    profile.method === "estimated" ? profile.estimatedActivity : DEFAULT_ESTIMATED_ACTIVITY,
  );
  if (profile.method === "estimated" && !estimatedActivity.accepted)
    issues.push(`مسار المكلف التقديري غير مكتمل: ${estimatedActivity.failedConditions.join("، ")}`);
  const calculationMode =
    profile.method === "estimated"
      ? ("estimated" as const)
      : profile.activity === "finance"
        ? ("finance" as const)
        : ("standard" as const);
  const activeCalculatedBaseCents =
    calculationMode === "estimated"
      ? Math.round(estimatedActivity.formulaBase * 100)
      : calculationMode === "finance"
        ? Math.round(financeActivity.rawBase * 100)
        : calculatedBaseCents;
  const activePreliminaryBaseCents =
    calculationMode === "estimated"
      ? Math.round(estimatedActivity.finalBase * 100)
      : calculationMode === "finance"
        ? Math.round(financeActivity.finalBase * 100)
        : preliminaryBaseCents;
  const activeMinimumApplied =
    calculationMode === "estimated"
      ? estimatedActivity.capitalFloorApplied
      : calculationMode === "finance"
        ? financeActivity.minimumApplied
        : minimumApplied;
  const activeUpperLimitApplied =
    calculationMode === "finance" ? financeActivity.maximumApplied : upperLimitApplied;
  const zakatOwnershipUnits = scope.ownership.accepted
    ? Math.round(scope.ownership.zakatPercent * 10_000)
    : 0;
  const zakatShareBaseCents = multiplyDivideCents(
    activePreliminaryBaseCents,
    zakatOwnershipUnits,
    1_000_000,
  );
  const nonZakatReferenceShareCents = activePreliminaryBaseCents - zakatShareBaseCents;
  const auditTrail: ZakatAuditItem[] = calculationRows.map((row, index) => {
    const rule = ZAKAT_RULES[row.rule];
    const amountCents = cents(
      row.amount,
      row.rule === "profit" &&
        ZAKAT_PROFIT_ADJUSTMENTS[row.profitType ?? "legacy"].sign === "signed",
    );
    const proposedImpactCents =
      rule.kind === "deduction" ? -amountCents : rule.kind === "equityReview" ? 0 : amountCents;
    const recognizedImpactCents =
      row.rule === "liability"
        ? prorateCents(allowedLiabilityAdditionCents, amountCents, liabilityAdditionCents)
        : proposedImpactCents;
    const missingRequirements = (rowAuditIssues.get(row.id) ?? []).map((item) =>
      item.replace(new RegExp(`^البند ${index + 1}:\\s*`), ""),
    );
    const account = accounts.find((item) => item.id === row.accountId);
    const auditSource = row.allocationId
      ? presentationSlices.find(
          (slice) => slice.accountId === row.accountId && slice.id === row.allocationId,
        )
      : undefined;
    const status: ZakatAuditStatus = missingRequirements.length ? "incomplete" : "accepted";
    return {
      rowId: row.id,
      rowNumber: index + 1,
      title:
        row.rule === "profit"
          ? ZAKAT_PROFIT_ADJUSTMENTS[row.profitType ?? "legacy"].label
          : rule.label,
      article:
        row.rule === "profit"
          ? ZAKAT_PROFIT_ADJUSTMENTS[row.profitType ?? "legacy"].article
          : rule.article,
      accountId: row.accountId,
      accountName: auditSource?.name ?? account?.name ?? "حساب غير معروف",
      zakatClassification: auditSource
        ? ZAKAT_ACCOUNT_CLASSIFICATIONS[auditSource.zakatClass].label
        : account
          ? [
              ...new Set(
                accountPresentationSlices([account])
                  .filter((slice) => !slice.isRemainder && Math.abs(slice.amount) >= 0.005)
                  .map((slice) => ZAKAT_ACCOUNT_CLASSIFICATIONS[slice.zakatClass].label),
              ),
            ].join("، ") ||
            ZAKAT_ACCOUNT_CLASSIFICATIONS[account.zakatClass ?? "unclassified"].label
          : "غير مرتبط",
      treatment: rule.kind,
      amount: amountCents / 100,
      proposedImpact: proposedImpactCents / 100,
      recognizedImpactBeforeLimits: recognizedImpactCents / 100,
      approvedImpact: status === "accepted" ? recognizedImpactCents / 100 : null,
      status,
      rationale: auditRationale(row),
      requiredDocuments: auditRequiredDocuments(row),
      evidence: row.evidence,
      reviewed: row.reviewed,
      missingRequirements,
    };
  });
  const missingApprovals: string[] = [];
  if (!certification.reviewerName.trim()) missingApprovals.push("اسم المراجع");
  if (!validReviewDate(certification.reviewedAt)) missingApprovals.push("تاريخ المراجعة");
  const requiredCertificationKeys: Array<keyof typeof ZAKAT_CERTIFICATION_LABELS> =
    profile.method === "estimated"
      ? ["workpaperComplete"]
      : (Object.keys(ZAKAT_CERTIFICATION_LABELS) as Array<keyof typeof ZAKAT_CERTIFICATION_LABELS>);
  requiredCertificationKeys.forEach((key) => {
    if (!certification[key]) missingApprovals.push(ZAKAT_CERTIFICATION_LABELS[key]);
  });
  const ready = scope.supported && issues.length === 0 && missingApprovals.length === 0;
  let zakatDueCents: number | null = null;
  if (ready) {
    if (profile.method === "estimated") {
      const calculatedEstimatedZakatCents =
        profile.periodKind === "merger" && merger.transactionType === "newEntity"
          ? multiplyDivideCents(zakatShareBaseCents, 25 * merger.statutoryYears, 1_000)
          : multiplyDivideCents(zakatShareBaseCents, 25, 1_000);
      zakatDueCents = Math.max(
        calculatedEstimatedZakatCents,
        500 * 100,
        Math.round(estimatedActivity.voluntaryZakat * 100),
      );
    } else {
      zakatDueCents =
        profile.periodKind === "merger"
          ? multiplyDivideCents(zakatShareBaseCents, merger.rateNumerator, merger.rateDenominator)
          : profile.yearBasis === "hijri" && profile.periodKind === "normal"
            ? multiplyDivideCents(zakatShareBaseCents, 25, 1_000)
            : multiplyDivideCents(zakatShareBaseCents, 25 * days, 354_000);
    }
  }
  if (
    ![
      equityCents,
      bookResultCents,
      additionCents,
      deductionCents,
      profitAdjustmentCents,
      liabilityAdditionCents,
      nonCurrentLiabilityAdditionCents,
      currentStatutoryLiabilityAdditionCents,
      currentDeductionCents,
      automaticCurrentLiabilityAdditionCents,
      potentialLiabilityAdditionCents,
      maximumLiabilityAdditionCents,
      allowedLiabilityAdditionCents,
      regulatedAdditionCents,
      adjustedResultCents,
      totalAssetsCents,
      nonDeductedAssetsCents,
      minimumAlternativeCents,
      afterMinimumCents,
      upperLimitCents,
      preliminaryBaseCents,
      activeCalculatedBaseCents,
      activePreliminaryBaseCents,
      zakatShareBaseCents,
      nonZakatReferenceShareCents,
      ...(zakatDueCents === null ? [] : [zakatDueCents]),
      equityCents + additionCents + profitAdjustmentCents - deductionCents,
    ].every(Number.isSafeInteger)
  )
    throw new Error("تجاوز مجموع ورقة الزكاة حدود الدقة الحسابية");
  const filingCompliance = filingComplianceAssessment(profile.filingCompliance, company, accounts, {
    trialBalanced: trial.balanced,
    statementsBalanced: assets.balanced,
    calculationReady: ready,
    blockingIssues: issues,
    incompleteAuditItems: auditTrail.filter((item) => item.status === "incomplete").length,
    zakatDue: zakatDueCents === null ? null : zakatDueCents / 100,
    method: profile.method,
  });
  // إجمالي قبل الحدين الأدنى والأعلى، وتنسيب الالتزامات، وتعديل الربح، وشروط الحسم.
  return {
    days,
    rate: effectiveRate,
    rateBasisDays:
      profile.method === "estimated" ||
      (profile.periodKind === "merger" && profile.yearBasis === "hijri") ||
      (profile.yearBasis === "hijri" && profile.periodKind === "normal")
        ? null
        : 354,
    scope,
    profile,
    ruleSet,
    equity: equityCents / 100,
    bookResult: bookResultCents / 100,
    financialLinkage: zakatFinancialLinkage(accounts),
    profitAdjustment: profitAdjustmentCents / 100,
    adjustedResult: (bookResultCents + profitAdjustmentCents) / 100,
    additions: additionCents / 100,
    deductions: deductionCents / 100,
    rawSubtotal:
      calculationMode === "estimated"
        ? estimatedActivity.formulaBase
        : calculationMode === "finance"
          ? financeActivity.rawBase
          : (equityCents + additionCents + profitAdjustmentCents - deductionCents) / 100,
    liabilityAllocation: {
      nonCurrentAssets: totalNonCurrentAssetsCents / 100,
      eligibleNonCurrentDeductions: eligibleNonCurrentDeductionsCents / 100,
      undeductedNonCurrentAssets: undeductedNonCurrentAssetsCents / 100,
      nonCurrentLiabilities: totalNonCurrentLiabilitiesCents / 100,
      equityEquivalentLiabilities: equityEquivalentLiabilityCents / 100,
      liabilityPool: liabilityPoolCents / 100,
      excludedLiabilities: excludedLiabilitiesCents / 100,
      maximumLiabilityAddition: maximumLiabilityAdditionCents / 100,
      enteredLiabilityAddition: liabilityAdditionCents / 100,
      enteredNonCurrentLiabilityAddition: nonCurrentLiabilityAdditionCents / 100,
      enteredCurrentStatutoryAddition: currentStatutoryLiabilityAdditionCents / 100,
      currentAssets: totalCurrentAssetsCents / 100,
      currentLiabilities: totalCurrentLiabilitiesCents / 100,
      currentAssetDeductions: currentDeductionCents / 100,
      automaticCurrentLiabilityAddition: automaticCurrentLiabilityAdditionCents / 100,
      allowedLiabilityAddition: allowedLiabilityAdditionCents / 100,
    },
    baseLimits: {
      calculatedBase: activeCalculatedBaseCents / 100,
      nonDeductedAssets:
        calculationMode === "estimated"
          ? estimatedActivity.selectedSales
          : calculationMode === "finance"
            ? financeActivity.zakatAssets
            : nonDeductedAssetsCents / 100,
      minimumAlternative:
        calculationMode === "estimated"
          ? estimatedActivity.registeredCapital
          : calculationMode === "finance"
            ? (financeActivity.minimumBase ?? financeActivity.rawBase)
            : minimumAlternativeCents / 100,
      minimumApplied: activeMinimumApplied,
      afterMinimum:
        calculationMode === "estimated"
          ? estimatedActivity.finalBase
          : calculationMode === "finance"
            ? financeActivity.maximumBase === null
              ? financeActivity.finalBase
              : Math.max(financeActivity.rawBase, financeActivity.minimumBase ?? 0)
            : afterMinimumCents / 100,
      upperLimit:
        calculationMode === "estimated"
          ? estimatedActivity.finalBase
          : calculationMode === "finance"
            ? (financeActivity.maximumBase ?? financeActivity.finalBase)
            : upperLimitCents / 100,
      upperLimitApplied: activeUpperLimitApplied,
      preliminaryBase: activePreliminaryBaseCents / 100,
    },
    calculationMode,
    financeActivity,
    estimatedActivity,
    consolidatedFiling: scope.consolidatedFiling,
    merger,
    filingCompliance,
    ownershipAllocation: {
      ownership: profile.ownership,
      zakatPercent: scope.ownership.zakatPercent,
      incomeTaxPercent: scope.ownership.incomeTaxPercent,
      totalBaseBeforeOwnership: activePreliminaryBaseCents / 100,
      zakatShareBase: zakatShareBaseCents / 100,
      nonZakatReferenceShare: nonZakatReferenceShareCents / 100,
      evidence: profile.ownershipEvidence,
      note:
        profile.ownership === "mixed"
          ? "الحصة غير الزكوية قيمة مرجعية للتسوية فقط وليست وعاء ضريبة الدخل؛ وعاء الضريبة يحتاج احتساباً مستقلاً."
          : "الوعاء خاضع للزكاة بالكامل.",
    },
    certification,
    readiness: { ready, missingApprovals },
    auditTrail,
    auditSummary: {
      acceptedItems: auditTrail.filter((item) => item.status === "accepted").length,
      incompleteItems: auditTrail.filter((item) => item.status === "incomplete").length,
      recognizedImpactBeforeLimits: auditTrail.reduce(
        (total, item) => total + item.recognizedImpactBeforeLimits,
        0,
      ),
      calculatedBase: activeCalculatedBaseCents / 100,
      preliminaryBase: activePreliminaryBaseCents / 100,
      liabilityAllocationApplied: liabilityAdditionCents !== allowedLiabilityAdditionCents,
      minimumApplied: activeMinimumApplied,
      upperLimitApplied: activeUpperLimitApplied,
    },
    reconciliations,
    issues,
    warnings,
    zakatDue: zakatDueCents === null ? null : zakatDueCents / 100,
  };
}

export type ZakatGoldenScenarioId =
  | "accounts-gregorian"
  | "accounts-hijri"
  | "mixed-ownership"
  | "estimated-minimum"
  | "finance-limit"
  | "short-estimated"
  | "inapplicable-rule-set";

export interface ZakatGoldenScenarioDefinition {
  id: ZakatGoldenScenarioId;
  label: string;
  articles: string;
  inputSummary: string;
  expected: {
    calculationMode: "standard" | "finance" | "estimated";
    preliminaryBase: number;
    zakatDue: number | null;
    rate: number;
    scopeSupported: boolean;
    issueIncludes?: string;
  };
}

export const ZAKAT_ENGINE_VALIDATION_PROFILE = {
  id: "qwaeem-zakat-golden-v1",
  version: "1.0.0",
  label: "حزمة حالات القبول الذهبية لمحرك الزكاة",
  ruleSetId: CURRENT_ZAKAT_RULE_SET_ID,
  verifiedAt: "2026-10-13",
  precision: "الريال والهللة؛ المقارنة المالية على مستوى الهللة",
  scenarios: [
    {
      id: "accounts-gregorian",
      label: "مكلف حسابات — سنة ميلادية كاملة",
      articles: "15، 23، 26–28",
      inputSummary: "وعاء 408,000 ريال، ملكية زكوية كاملة، 365 يوماً",
      expected: {
        calculationMode: "standard",
        preliminaryBase: 408_000,
        zakatDue: 10_516.95,
        rate: (0.025 / 354) * 365,
        scopeSupported: true,
      },
    },
    {
      id: "accounts-hijri",
      label: "مكلف حسابات — سنة هجرية",
      articles: "15، 23، 26–28",
      inputSummary: "وعاء 408,000 ريال، ملكية زكوية كاملة، معدل ثابت 2.5%",
      expected: {
        calculationMode: "standard",
        preliminaryBase: 408_000,
        zakatDue: 10_200,
        rate: 0.025,
        scopeSupported: true,
      },
    },
    {
      id: "mixed-ownership",
      label: "ملكية مختلطة — حصة زكوية 60%",
      articles: "6، 15، 70",
      inputSummary: "وعاء 408,000 ريال، 60% زكوي و40% ضريبة دخل",
      expected: {
        calculationMode: "standard",
        preliminaryBase: 408_000,
        zakatDue: 6_310.17,
        rate: (0.025 / 354) * 365,
        scopeSupported: true,
      },
    },
    {
      id: "estimated-minimum",
      label: "مكلف تقديري — الحد الأدنى للزكاة",
      articles: "82–91",
      inputSummary: "مبيعات 10,000 ريال، وعاء تقديري 2,750 ريال",
      expected: {
        calculationMode: "estimated",
        preliminaryBase: 2_750,
        zakatDue: 500,
        rate: 0.025,
        scopeSupported: true,
      },
    },
    {
      id: "finance-limit",
      label: "نشاط تمويل — تطبيق حدود صافي الربح",
      articles: "67–72",
      inputSummary: "مصادر أموال 510,000 ريال وأصول زكوية 204,000 ريال",
      expected: {
        calculationMode: "finance",
        preliminaryBase: 48_000,
        zakatDue: 1_237.29,
        rate: (0.025 / 354) * 365,
        scopeSupported: true,
      },
    },
    {
      id: "short-estimated",
      label: "مكلف تقديري — فترة أولى قصيرة",
      articles: "85",
      inputSummary: "فترة أولى من 1 يناير إلى 31 مارس ومبيعات 100,000 ريال",
      expected: {
        calculationMode: "estimated",
        preliminaryBase: 27_500,
        zakatDue: null,
        rate: 0,
        scopeSupported: false,
      },
    },
    {
      id: "inapplicable-rule-set",
      label: "فترة خارج نطاق إصدار القواعد",
      articles: "حوكمة الإصدار",
      inputSummary: "فترة تبدأ في 2023 باستخدام إصدار نافذ من 2024",
      expected: {
        calculationMode: "standard",
        preliminaryBase: 408_000,
        zakatDue: null,
        rate: (0.025 / 354) * 365,
        scopeSupported: true,
        issueIncludes: "غير ساري",
      },
    },
  ] satisfies ZakatGoldenScenarioDefinition[],
} as const;

const GOLDEN_COMPANY: CompanyProfile = {
  name: "منشأة تحقق افتراضية",
  crNumber: "GOLDEN-CASE",
  vatNumber: "",
  fiscalYear: "2025",
  periodStart: "2025-01-01",
  periodEnd: "2025-12-31",
  logo: "",
};

const GOLDEN_ACCOUNTS: Account[] = [
  {
    id: "golden-cash",
    code: "111020",
    name: "النقدية وما في حكمها",
    type: "currentAsset",
    debit: "408,000.00",
    credit: "0.00",
    statementClass: "bankBalances",
    zakatClass: "cash",
  },
  {
    id: "golden-capital",
    code: "311010",
    name: "رأس المال والأرصدة المتراكمة",
    type: "equity",
    debit: "0.00",
    credit: "402,000.00",
    statementClass: "capital",
    zakatClass: "capital",
  },
  {
    id: "golden-revenue",
    code: "411010",
    name: "إيرادات النشاط",
    type: "revenue",
    debit: "0.00",
    credit: "100,000.00",
    statementClass: "goodsRevenue",
    zakatClass: "salesRevenue",
  },
  {
    id: "golden-expense",
    code: "629990",
    name: "مصروفات النشاط",
    type: "admin",
    debit: "94,000.00",
    credit: "0.00",
    statementClass: "otherAdministrativeExpenses",
    zakatClass: "adminExpense",
  },
];

const GOLDEN_CERTIFICATION: ZakatCertification = {
  reviewerName: "محرك التحقق الآلي",
  reviewedAt: ZAKAT_ENGINE_VALIDATION_PROFILE.verifiedAt,
  financialStatementsApproved: true,
  workpaperComplete: true,
  profitAdjustmentsReviewed: true,
  deductionConditionsVerified: true,
  liabilityClassificationVerified: true,
  relatedPartiesReviewed: true,
};

function goldenScenarioInput(id: ZakatGoldenScenarioId) {
  const acceptedEstimatedActivity: EstimatedActivityDetails = {
    ...DEFAULT_ESTIMATED_ACTIVITY,
    sourceDataReviewed: true,
    capitalVerified: true,
    authorityAdjustmentsReviewed: true,
    evidence: "بيانات تحقق اصطناعية معتمدة",
  };
  let company = { ...GOLDEN_COMPANY };
  let profile: ZakatProfile = { ...DEFAULT_ZAKAT_PROFILE };
  if (id === "accounts-hijri") profile = { ...profile, yearBasis: "hijri" };
  if (id === "mixed-ownership")
    profile = {
      ...profile,
      ownership: "mixed",
      zakatOwnershipPercent: "60.0000",
      incomeTaxOwnershipPercent: "40.0000",
      ownershipEvidence: "سجل ملكية حالة التحقق",
      ownershipRegisterVerified: true,
      indirectOwnershipReviewed: true,
      listedMarketExceptionReviewed: true,
    };
  if (id === "estimated-minimum")
    profile = {
      ...profile,
      method: "estimated",
      estimatedActivity: { ...acceptedEstimatedActivity, vatTaxableSales: "10,000.00" },
    };
  if (id === "finance-limit")
    profile = {
      ...profile,
      activity: "finance",
      financeActivity: {
        ...DEFAULT_FINANCE_ACTIVITY,
        sources: { ...DEFAULT_FINANCE_ACTIVITY.sources, longTermFinancing: "102,000.00" },
        nonZakatAssets: {
          ...DEFAULT_FINANCE_ACTIVITY.nonZakatAssets,
          fixedAndIntangibleAssets: "204,000.00",
        },
        auditedNetValuesConfirmed: true,
        sourceEligibilityReviewed: true,
        assetEligibilityReviewed: true,
        evidence: "بيانات تحقق اصطناعية معتمدة",
      },
    };
  if (id === "short-estimated") {
    company = {
      ...company,
      fiscalYear: "2026",
      periodStart: "2026-01-01",
      periodEnd: "2026-03-31",
    };
    profile = {
      ...profile,
      method: "estimated",
      periodKind: "first",
      estimatedActivity: { ...acceptedEstimatedActivity, vatTaxableSales: "100,000.00" },
    };
  }
  if (id === "inapplicable-rule-set")
    company = {
      ...company,
      fiscalYear: "2023",
      periodStart: "2023-01-01",
      periodEnd: "2023-12-31",
    };
  return { company, profile };
}

export interface ZakatGoldenScenarioResult {
  id: ZakatGoldenScenarioId;
  label: string;
  articles: string;
  inputSummary: string;
  expected: ZakatGoldenScenarioDefinition["expected"];
  actual: ZakatGoldenScenarioDefinition["expected"];
  passed: boolean;
  differences: string[];
}

export function zakatEngineValidationReport() {
  const scenarios: ZakatGoldenScenarioResult[] = ZAKAT_ENGINE_VALIDATION_PROFILE.scenarios.map(
    (scenario) => {
      const { company, profile } = goldenScenarioInput(scenario.id);
      const paper = zakatWorkpaper(company, GOLDEN_ACCOUNTS, [], profile, GOLDEN_CERTIFICATION);
      const actual: ZakatGoldenScenarioDefinition["expected"] = {
        calculationMode: paper.calculationMode,
        preliminaryBase: paper.baseLimits.preliminaryBase,
        zakatDue: paper.zakatDue,
        rate: paper.rate,
        scopeSupported: paper.scope.supported,
      };
      if (
        scenario.expected.issueIncludes &&
        paper.issues.some((issue) => issue.includes(scenario.expected.issueIncludes ?? ""))
      )
        actual.issueIncludes = scenario.expected.issueIncludes;
      const differences: string[] = [];
      if (actual.calculationMode !== scenario.expected.calculationMode)
        differences.push("مسار الاحتساب");
      if (
        Math.round(actual.preliminaryBase * 100) !==
        Math.round(scenario.expected.preliminaryBase * 100)
      )
        differences.push("الوعاء الأولي");
      if (
        actual.zakatDue === null || scenario.expected.zakatDue === null
          ? actual.zakatDue !== scenario.expected.zakatDue
          : Math.round(actual.zakatDue * 100) !== Math.round(scenario.expected.zakatDue * 100)
      )
        differences.push("الزكاة المستحقة");
      if (Math.abs(actual.rate - scenario.expected.rate) > 1e-12) differences.push("المعدل");
      if (actual.scopeSupported !== scenario.expected.scopeSupported)
        differences.push("نطاق الخضوع");
      if (actual.issueIncludes !== scenario.expected.issueIncludes)
        differences.push("رسالة الحوكمة");
      return {
        id: scenario.id,
        label: scenario.label,
        articles: scenario.articles,
        inputSummary: scenario.inputSummary,
        expected: scenario.expected,
        actual,
        passed: differences.length === 0,
        differences,
      };
    },
  );
  return {
    profile: ZAKAT_ENGINE_VALIDATION_PROFILE,
    scenarios,
    passed: scenarios.every((scenario) => scenario.passed),
    passedCount: scenarios.filter((scenario) => scenario.passed).length,
    failedCount: scenarios.filter((scenario) => !scenario.passed).length,
  };
}

/**
 * ملف ربط دلالي بين مخرجات ورقة العمل وأقسام الإقرار في بوابة الهيئة.
 *
 * لا تمثل المعرفات أدناه معرفات تقنية لحقول البوابة؛ إذ لم تنشر الهيئة مخططاً
 * ثابتاً لهذه المعرفات. الغرض هو منع إسقاط أي قيمة أثناء النقل، وإبقاء المطابقة
 * النهائية مع نموذج البوابة خطوة مراجعة صريحة وموثقة.
 */
export interface ZakatReturnMappingProfile {
  id: string;
  ruleSetId: ZakatRuleSetId;
  mappingVersion: string;
  label: string;
  regulation: string;
  decision: string;
  amendmentDecision: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  verifiedAt: string;
  authorityUrl: string;
  documentUrl: string;
  disclaimer: string;
}

function returnMappingProfile(ruleSet: ZakatRuleSet): ZakatReturnMappingProfile {
  const mappingVersion = "semantic-v1";
  return {
    id: `${ruleSet.id}:${mappingVersion}`,
    ruleSetId: ruleSet.id as ZakatRuleSetId,
    mappingVersion,
    label: `مطابقة دلالية لإقرار الزكاة — ${ruleSet.label}`,
    regulation: ruleSet.regulation,
    decision: ruleSet.decision,
    amendmentDecision: ruleSet.amendmentDecision,
    effectiveFrom: ruleSet.effectiveFrom,
    effectiveTo: ruleSet.effectiveTo,
    verifiedAt: ruleSet.verifiedAt,
    authorityUrl: ruleSet.authorityUrl,
    documentUrl: ruleSet.documentUrl,
    disclaimer:
      "هذه مطابقة دلالية قابلة للتدقيق وليست معرفات تقنية لحقول بوابة الهيئة. يجب مطابقة النسخة النهائية مع نموذج البوابة الفعلي قبل التقديم.",
  };
}

export const ZATCA_RETURN_MAPPING_PROFILE = returnMappingProfile(
  resolveZakatRuleSet(CURRENT_ZAKAT_RULE_SET_ID),
);

export type ZakatReturnSection =
  | "taxpayer"
  | "financialData"
  | "taxCalculation"
  | "zakatCalculation"
  | "financialPosition"
  | "transferPricing"
  | "attachments"
  | "declaration";

export const ZAKAT_RETURN_SECTION_LABELS: Record<ZakatReturnSection, string> = {
  taxpayer: "بيانات المكلف والفترة",
  financialData: "البيانات المالية",
  taxCalculation: "مراجعة احتساب الضريبة",
  zakatCalculation: "احتساب الزكاة",
  financialPosition: "المركز المالي",
  transferPricing: "تسعير المعاملات والأطراف ذات العلاقة",
  attachments: "الملخص والمرفقات",
  declaration: "الإقرار بصحة البيانات والتقديم",
};

export type ZakatReturnFieldStatus = "ready" | "reviewRequired" | "blocked" | "notApplicable";

export const ZAKAT_RETURN_FIELD_STATUS_LABELS: Record<ZakatReturnFieldStatus, string> = {
  ready: "جاهز للنقل",
  reviewRequired: "يحتاج مراجعة",
  blocked: "بيانات ناقصة",
  notApplicable: "غير منطبق",
};

export interface ZakatReturnMappingField {
  id: string;
  section: ZakatReturnSection;
  label: string;
  source: string;
  value: string | number | null;
  required: boolean;
  status: ZakatReturnFieldStatus;
  article: string;
  evidence: string;
  issues: string[];
  portalVerificationRequired: boolean;
}

export interface ZakatReturnMappingReport {
  profile: ZakatReturnMappingProfile;
  fields: ZakatReturnMappingField[];
  counts: Record<ZakatReturnFieldStatus, number> & { total: number };
  ready: boolean;
  issues: string[];
}

function hasReturnValue(value: string | number | null): boolean {
  return value !== null && (typeof value === "number" || value.trim().length > 0);
}

export function zakatReturnMappingReport(
  company: CompanyProfile,
  accounts: Account[],
  paper: ReturnType<typeof zakatWorkpaper>,
): ZakatReturnMappingReport {
  const position = balanceSheet(accounts);
  const income = incomeStatement(accounts);
  const slices = accountPresentationSlices(accounts).filter((slice) => !slice.isRemainder);
  const amountByType = (types: Account["type"][]) =>
    slices
      .filter((slice) => types.includes(slice.type))
      .reduce((total, slice) => total + slice.amount, 0);
  const relatedPartySlices = slices.filter(
    (slice) =>
      slice.counterpartyClass === "relatedParty" ||
      slice.zakatClass === "relatedPartyReceivable" ||
      slice.zakatClass === "relatedPartyPayable" ||
      slice.zakatClass === "partnerLoan",
  );
  const relatedPartyAmount = relatedPartySlices.reduce(
    (total, slice) => total + Math.abs(slice.amount),
    0,
  );
  const compliance = paper.profile.filingCompliance;
  const evidence = compliance.attachmentReference.trim() || "غير مسجل";
  const fields: ZakatReturnMappingField[] = [];

  const add = (
    input: Omit<ZakatReturnMappingField, "status" | "issues"> & {
      issues?: string[];
      status?: ZakatReturnFieldStatus;
    },
  ) => {
    const issues = (input.issues ?? []).filter(Boolean);
    let status = input.status;
    if (!status) {
      status = issues.length
        ? "blocked"
        : input.required && !hasReturnValue(input.value)
          ? "blocked"
          : "ready";
    }
    fields.push({ ...input, issues, status });
  };

  add({
    id: "taxpayer.name",
    section: "taxpayer",
    label: "اسم المكلف",
    source: "بيانات المنشأة.الاسم",
    value: company.name.trim() || null,
    required: true,
    article: "99، 102",
    evidence: "بيانات المنشأة والسجل التجاري",
    portalVerificationRequired: true,
  });
  add({
    id: "taxpayer.crNumber",
    section: "taxpayer",
    label: "رقم السجل التجاري",
    source: "بيانات المنشأة.السجل التجاري",
    value: company.crNumber.trim() || null,
    required: true,
    article: "99، 102",
    evidence: "السجل التجاري",
    portalVerificationRequired: true,
  });
  add({
    id: "taxpayer.vatNumber",
    section: "taxpayer",
    label: "الرقم الضريبي",
    source: "بيانات المنشأة.الرقم الضريبي",
    value: company.vatNumber.trim() || null,
    required: false,
    article: "102",
    evidence: "شهادة التسجيل الضريبي",
    portalVerificationRequired: true,
  });
  add({
    id: "taxpayer.fiscalYear",
    section: "taxpayer",
    label: "السنة المالية",
    source: "بيانات المنشأة.السنة المالية",
    value: company.fiscalYear.trim() || null,
    required: true,
    article: "13، 102",
    evidence: "عقد التأسيس والقوائم المالية",
    portalVerificationRequired: true,
  });
  add({
    id: "taxpayer.periodStart",
    section: "taxpayer",
    label: "بداية الفترة",
    source: "بيانات المنشأة.بداية الفترة",
    value: company.periodStart || null,
    required: true,
    article: "13، 14، 102",
    evidence: "القوائم المالية",
    portalVerificationRequired: true,
  });
  add({
    id: "taxpayer.periodEnd",
    section: "taxpayer",
    label: "نهاية الفترة",
    source: "بيانات المنشأة.نهاية الفترة",
    value: company.periodEnd || null,
    required: true,
    article: "13، 14، 102",
    evidence: "القوائم المالية",
    portalVerificationRequired: true,
  });
  add({
    id: "taxpayer.periodDays",
    section: "taxpayer",
    label: "عدد أيام الفترة",
    source: "ورقة الزكاة.days",
    value: paper.days,
    required: true,
    article: "14، 15",
    evidence: "احتساب آلي من تاريخي الفترة",
    portalVerificationRequired: true,
  });

  add({
    id: "financial.revenue",
    section: "financialData",
    label: "إجمالي الإيرادات",
    source: "قائمة الدخل.totalRevenue",
    value: income.totalRevenue,
    required: true,
    article: "98، 111",
    evidence: "ميزان المراجعة والقوائم المالية",
    portalVerificationRequired: true,
  });
  add({
    id: "financial.bookResult",
    section: "financialData",
    label: "صافي الربح أو الخسارة الدفتري بعد الزكاة والضريبة",
    source: "ورقة الزكاة.bookResult",
    value: paper.bookResult,
    required: true,
    article: "17، 59–65",
    evidence: "قائمة الدخل",
    portalVerificationRequired: true,
  });
  add({
    id: "financial.profitAdjustment",
    section: "financialData",
    label: "صافي تسويات نتيجة النشاط",
    source: "ورقة الزكاة.profitAdjustment",
    value: paper.profitAdjustment,
    required: true,
    article: "59–65",
    evidence: "تقرير التدقيق الزكوي التفصيلي",
    portalVerificationRequired: true,
  });
  add({
    id: "financial.adjustedResult",
    section: "financialData",
    label: "نتيجة النشاط المعدلة",
    source: "ورقة الزكاة.adjustedResult",
    value: paper.adjustedResult,
    required: true,
    article: "17، 59–65",
    evidence: "ورقة عمل الزكاة",
    portalVerificationRequired: true,
  });

  add({
    id: "tax.review",
    section: "taxCalculation",
    label: "مراجعة جزء ضريبة الدخل للمكلف المختلط",
    source: "نطاق المكلف.ownership",
    value:
      paper.profile.ownership === "mixed"
        ? `${paper.ownershipAllocation.incomeTaxPercent}% حصة غير زكوية`
        : null,
    required: paper.profile.ownership === "mixed",
    status: paper.profile.ownership === "mixed" ? "reviewRequired" : "notApplicable",
    issues:
      paper.profile.ownership === "mixed"
        ? ["الحصة غير الزكوية ليست وعاء ضريبة دخل، ويلزم إعداد احتساب ضريبي مستقل."]
        : [],
    article: "نطاق خارج احتساب الوعاء الزكوي",
    evidence: paper.ownershipAllocation.evidence || "غير مسجل",
    portalVerificationRequired: true,
  });

  const zakatValues: Array<{
    id: string;
    label: string;
    source: string;
    value: number | null;
    article: string;
  }> = [
    {
      id: "zakat.equity",
      label: "حقوق الملكية الداخلة في الوعاء",
      source: "ورقة الزكاة.equity",
      value: paper.equity,
      article: "23، 24",
    },
    {
      id: "zakat.additions",
      label: "إجمالي الإضافات",
      source: "ورقة الزكاة.additions",
      value: paper.additions,
      article: "23–30",
    },
    {
      id: "zakat.deductions",
      label: "إجمالي الحسميات",
      source: "ورقة الزكاة.deductions",
      value: paper.deductions,
      article: "40–58",
    },
    {
      id: "zakat.calculatedBase",
      label: "الوعاء قبل الحدين",
      source: "ورقة الزكاة.baseLimits.calculatedBase",
      value: paper.baseLimits.calculatedBase,
      article: "17، 23–28",
    },
    {
      id: "zakat.minimumAlternative",
      label: "الحد الأدنى البديل",
      source: "ورقة الزكاة.baseLimits.minimumAlternative",
      value: paper.baseLimits.minimumAlternative,
      article: "27",
    },
    {
      id: "zakat.afterMinimum",
      label: "الوعاء بعد الحد الأدنى",
      source: "ورقة الزكاة.baseLimits.afterMinimum",
      value: paper.baseLimits.afterMinimum,
      article: "27",
    },
    {
      id: "zakat.upperLimit",
      label: "الحد الأعلى للوعاء",
      source: "ورقة الزكاة.baseLimits.upperLimit",
      value: paper.baseLimits.upperLimit,
      article: "28",
    },
    {
      id: "zakat.preliminaryBase",
      label: "الوعاء الأولي بعد الحدود",
      source: "ورقة الزكاة.baseLimits.preliminaryBase",
      value: paper.baseLimits.preliminaryBase,
      article: "27، 28",
    },
    {
      id: "zakat.shareBase",
      label: "حصة الوعاء الخاضعة للزكاة",
      source: "ورقة الزكاة.ownershipAllocation.zakatShareBase",
      value: paper.ownershipAllocation.zakatShareBase,
      article: "نطاق الملكية",
    },
  ];
  zakatValues.forEach((item) =>
    add({
      ...item,
      section: "zakatCalculation",
      required: true,
      evidence: "ورقة عمل الزكاة وتقرير التدقيق",
      portalVerificationRequired: true,
    }),
  );
  add({
    id: "zakat.rate",
    section: "zakatCalculation",
    label: "نسبة الزكاة المطبقة",
    source: "ورقة الزكاة.rate",
    value: `${(paper.rate * 100).toFixed(6).replace(/0+$/, "").replace(/\.$/, "")}%`,
    required: true,
    article: "14، 15، 84",
    evidence: "احتساب مدة الحول ومسار المكلف",
    portalVerificationRequired: true,
  });
  add({
    id: "zakat.due",
    section: "zakatCalculation",
    label: "الزكاة المستحقة",
    source: "ورقة الزكاة.zakatDue",
    value: paper.zakatDue,
    required: true,
    status: paper.zakatDue === null ? "blocked" : "ready",
    issues:
      paper.zakatDue === null
        ? [...paper.issues, ...paper.readiness.missingApprovals].slice(0, 8)
        : [],
    article: "14، 15، 98، 102",
    evidence: paper.certification.reviewerName || "اعتماد المراجع غير مكتمل",
    portalVerificationRequired: true,
  });

  const positionValues = [
    ["position.currentAssets", "الأصول المتداولة", amountByType(["currentAsset"])],
    ["position.nonCurrentAssets", "الأصول غير المتداولة", amountByType(["nonCurrentAsset"])],
    ["position.totalAssets", "إجمالي الأصول", position.totalAssets],
    ["position.currentLiabilities", "الالتزامات المتداولة", amountByType(["currentLiability"])],
    [
      "position.nonCurrentLiabilities",
      "الالتزامات غير المتداولة",
      amountByType(["nonCurrentLiability"]),
    ],
    ["position.totalLiabilities", "إجمالي الالتزامات", position.totalLiabilities],
    ["position.totalEquity", "إجمالي حقوق الملكية شاملاً نتيجة الفترة", position.totalEquity],
  ] as const;
  positionValues.forEach(([id, label, value]) =>
    add({
      id,
      section: "financialPosition",
      label,
      source: `قائمة المركز المالي.${id.split(".")[1]}`,
      value,
      required: true,
      article: "98، 111",
      evidence: "ميزان المراجعة والقوائم المالية",
      portalVerificationRequired: true,
    }),
  );
  add({
    id: "position.balanceCheck",
    section: "financialPosition",
    label: "فرق توازن المركز المالي",
    source: "قائمة المركز المالي.variance",
    value: position.variance,
    required: true,
    status: position.balanced ? "ready" : "blocked",
    issues: position.balanced ? [] : [`المركز المالي غير متوازن بفرق ${position.variance}.`],
    article: "98، 111",
    evidence: "فحص آلي",
    portalVerificationRequired: false,
  });

  add({
    id: "transferPricing.detectedBalances",
    section: "transferPricing",
    label: "أرصدة الأطراف ذات العلاقة المكتشفة",
    source: "شرائح التصنيف.counterpartyClass/zakatClass",
    value: `${relatedPartySlices.length} بند · ${relatedPartyAmount.toFixed(2)} ر.س`,
    required: false,
    article: "22، 29–34",
    evidence: relatedPartySlices.map((slice) => slice.name).join("، ") || "لا توجد أرصدة مكتشفة",
    portalVerificationRequired: true,
  });
  add({
    id: "transferPricing.requirementReview",
    section: "transferPricing",
    label: "تحديد وجوب نموذج تسعير المعاملات والإفصاحات المرتبطة",
    source: "اعتماد الزكاة.relatedPartiesReviewed + الأرصدة المكتشفة",
    value:
      relatedPartySlices.length > 0
        ? "توجد أرصدة أطراف ذات علاقة"
        : paper.certification.relatedPartiesReviewed
          ? "لا توجد أرصدة مصنفة بعد مراجعة الأطراف ذات العلاقة"
          : null,
    required: true,
    status:
      relatedPartySlices.length > 0 || !paper.certification.relatedPartiesReviewed
        ? "reviewRequired"
        : "notApplicable",
    issues:
      relatedPartySlices.length > 0
        ? ["استكمل قرار وجوب نموذج تسعير المعاملات وبياناته من خارج ميزان المراجعة."]
        : !paper.certification.relatedPartiesReviewed
          ? ["أكد مراجعة الأطراف ذات العلاقة قبل تحديد عدم انطباق القسم."]
          : [],
    article: "متطلبات الإقرار بحسب حالة المكلف",
    evidence: paper.certification.relatedPartiesReviewed ? "اعتماد المراجع الزكوي" : "غير مكتمل",
    portalVerificationRequired: true,
  });

  const attachmentChecks: Array<[string, string, boolean, string]> = [
    [
      "attachments.reference",
      "مرجع حزمة المرفقات",
      Boolean(compliance.attachmentReference.trim()),
      compliance.attachmentReference.trim(),
    ],
    [
      "attachments.complete",
      "اكتمال المستندات المؤيدة",
      compliance.supportingDocumentsComplete,
      "تأكيد مسؤول الإعداد",
    ],
    [
      "attachments.arabic",
      "المستندات والإيضاحات باللغة العربية",
      compliance.arabicDocumentsConfirmed,
      "تأكيد مسؤول الإعداد",
    ],
    [
      "attachments.retention",
      "الاحتفاظ بالمستندات داخل المملكة",
      compliance.recordsRetentionConfirmed,
      "تأكيد مسؤول الإعداد",
    ],
  ];
  attachmentChecks.forEach(([id, label, passed, value]) =>
    add({
      id,
      section: "attachments",
      label,
      source: `جاهزية التقديم.${id.split(".")[1]}`,
      value: value || (passed ? "مؤكد" : null),
      required: true,
      status: passed ? "ready" : "blocked",
      issues: passed ? [] : [`${label} غير مكتمل.`],
      article:
        id === "attachments.arabic"
          ? "99"
          : id === "attachments.retention"
            ? "110، 111"
            : "98، 102",
      evidence,
      portalVerificationRequired: id !== "attachments.retention",
    }),
  );

  const declarationChecks: Array<[string, string, boolean, string | null, string]> = [
    [
      "declaration.submitter",
      "اسم مقدم الإقرار ذي الصفة",
      Boolean(compliance.authorizedSubmitterName.trim()),
      compliance.authorizedSubmitterName.trim() || null,
      "99",
    ],
    [
      "declaration.capacity",
      "تأكيد صفة مقدم الإقرار",
      compliance.authorizedCapacityConfirmed,
      compliance.authorizedCapacityConfirmed ? "مؤكد" : null,
      "99",
    ],
    [
      "declaration.accuracy",
      "إقرار الإدارة بصحة البيانات وقابليتها للإثبات",
      compliance.accuracyRepresentationConfirmed,
      compliance.accuracyRepresentationConfirmed ? "مؤكد" : null,
      "111",
    ],
    [
      "declaration.portalReconciled",
      "مطابقة نموذج البوابة مع ورقة العمل",
      compliance.portalReturnReconciled,
      compliance.portalReturnReconciled ? "مؤكد" : null,
      "102",
    ],
    [
      "declaration.payment",
      "جاهزية سداد المستحق",
      compliance.paymentReady,
      compliance.paymentReady ? "مؤكد" : null,
      "98، 102",
    ],
    [
      "declaration.plannedDate",
      "تاريخ التقديم المخطط",
      paper.filingCompliance.checks.find((check) => check.key === "deadline")?.passed ?? false,
      compliance.plannedSubmissionDate || null,
      "102",
    ],
  ];
  declarationChecks.forEach(([id, label, passed, value, article]) =>
    add({
      id,
      section: "declaration",
      label,
      source: `جاهزية التقديم.${id.split(".")[1]}`,
      value,
      required: true,
      status: passed ? "ready" : "blocked",
      issues: passed ? [] : [`${label} غير مكتمل أو غير صالح.`],
      article,
      evidence,
      portalVerificationRequired: true,
    }),
  );
  add({
    id: "declaration.deadline",
    section: "declaration",
    label: "الموعد النهائي المحتسب للتقديم",
    source: "جاهزية التقديم.finalDeadline",
    value: paper.filingCompliance.finalDeadline,
    required: true,
    article: "102",
    evidence: paper.filingCompliance.authorityDeadlineApplied
      ? "موعد معتمد من الهيئة"
      : "120 يوماً من نهاية العام الزكوي",
    portalVerificationRequired: paper.filingCompliance.authorityDeadlineApplied,
  });

  const counts = {
    ready: fields.filter((field) => field.status === "ready").length,
    reviewRequired: fields.filter((field) => field.status === "reviewRequired").length,
    blocked: fields.filter((field) => field.status === "blocked").length,
    notApplicable: fields.filter((field) => field.status === "notApplicable").length,
    total: fields.length,
  };
  const issues = fields.flatMap((field) =>
    field.status === "blocked" || field.status === "reviewRequired"
      ? field.issues.map(
          (issue) => `${ZAKAT_RETURN_SECTION_LABELS[field.section]} — ${field.label}: ${issue}`,
        )
      : [],
  );
  return {
    profile: returnMappingProfile(paper.ruleSet),
    fields,
    counts,
    ready: counts.blocked === 0 && counts.reviewRequired === 0,
    issues,
  };
}
