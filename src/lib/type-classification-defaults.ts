import { ACCOUNT_TYPES, TAX_CLASSIFICATIONS, ZAKAT_ACCOUNT_CLASSIFICATIONS, validZakatClassification, type Account, type AccountType, type TaxClassification, type ZakatAccountClassification } from "./accounting.ts";

export interface TypeClassificationDefault {
  taxClass: TaxClassification | "";
  zakatClass: ZakatAccountClassification;
}
export type TypeClassificationDefaults = Partial<Record<AccountType, TypeClassificationDefault>>;
export const TYPE_DEFAULTS_STORAGE_KEY = "qwaeem.type-classification-defaults.v1";

export function parseTypeDefaults(value: unknown): TypeClassificationDefaults {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("قواعد التصنيف غير صالحة");
  const result: TypeClassificationDefaults = {};
  for (const { value: type } of ACCOUNT_TYPES) {
    const rule = (value as Record<string, unknown>)[type];
    if (rule === undefined) continue;
    if (!rule || typeof rule !== "object" || Array.isArray(rule)) throw new Error("قاعدة تصنيف غير صالحة");
    const { taxClass, zakatClass } = rule as Record<string, unknown>;
    if (typeof taxClass !== "string" || (taxClass !== "" && !Object.hasOwn(TAX_CLASSIFICATIONS, taxClass)) || typeof zakatClass !== "string" || !Object.hasOwn(ZAKAT_ACCOUNT_CLASSIFICATIONS, zakatClass) || !validZakatClassification(type, zakatClass as ZakatAccountClassification)) throw new Error("التصنيف غير متوافق مع نوع الحساب");
    result[type] = { taxClass: taxClass as TaxClassification | "", zakatClass: zakatClass as ZakatAccountClassification };
  }
  return result;
}

/** Missing-only application preserves explicit imported/manual classifications and split accounts. */
export function applyTypeDefaults(accounts: Account[], defaults: TypeClassificationDefaults, mode: "missing" | "new" = "missing"): Account[] {
  return accounts.map((account) => {
    const rule = defaults[account.type];
    if (!rule || account.typeMissing || account.allocations?.length) return account;
    const tax = rule.taxClass !== "" && (mode === "new" || account.taxMissing || !account.taxClass);
    const zakat = rule.zakatClass !== "unclassified" && (mode === "new" || !account.zakatClass || account.zakatClass === "unclassified");
    if (!tax && !zakat) return account;
    return { ...account, ...(tax ? { taxClass: rule.taxClass as TaxClassification, taxMissing: false } : {}), ...(zakat ? { zakatClass: rule.zakatClass } : {}), mappingConfidence: "inferred" };
  });
}