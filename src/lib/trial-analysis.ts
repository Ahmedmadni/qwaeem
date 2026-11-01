import { z } from "zod";
import {
  ACCOUNT_TYPES, STATEMENT_CLASSIFICATIONS, TAX_CLASSIFICATIONS,
  ZAKAT_ACCOUNT_CLASSIFICATIONS, accountClassificationIssues, parseAmount,
  type Account, type CompanyProfile,
} from "./accounting.ts";

const amount = z.number().finite().min(-1e15).max(1e15);
export const trialAnalysisInputSchema = z.object({
  fiscalYear: z.string().max(20),
  accounts: z.array(z.object({
    code: z.string().max(100), name: z.string().max(300),
    type: z.string().max(100).nullable(),
    debit: amount, credit: amount, priorDebit: amount, priorCredit: amount,
    statement: z.string().max(300).nullable(),
    tax: z.string().max(200).nullable(), zakat: z.string().max(200).nullable(),
    issues: z.array(z.string().max(500)).max(40),
    splitAccount: z.boolean(),
  })).min(1, "ميزان المراجعة فارغ").max(1000, "الحد الأقصى للتحليل ١٠٠٠ حساب"),
});
export type TrialAnalysisInput = z.infer<typeof trialAnalysisInputSchema>;
export const trialAnalysisResultSchema = z.object({
  summary: z.string().max(4000),
  findings: z.array(z.object({
    priority: z.enum(["high", "medium", "low"]),
    title: z.string().max(300), evidence: z.string().max(2000),
    recommendation: z.string().max(2000),
  })).max(12),
  limitations: z.array(z.string().max(1000)).max(8),
});
export type TrialAnalysisResult = z.infer<typeof trialAnalysisResultSchema>;

export function buildTrialAnalysisInput(accounts: Account[], company: CompanyProfile): TrialAnalysisInput {
  return trialAnalysisInputSchema.parse({
    fiscalYear: company.fiscalYear,
    accounts: accounts.map((a) => ({
      code: a.code ?? "", name: a.name,
      type: a.typeMissing ? null : ACCOUNT_TYPES.find((item) => item.value === a.type)?.label ?? null,
      debit: parseAmount(a.debit), credit: parseAmount(a.credit),
      priorDebit: parseAmount(a.priorDebit ?? "0"), priorCredit: parseAmount(a.priorCredit ?? "0"),
      statement: a.statementClass ? STATEMENT_CLASSIFICATIONS[a.statementClass].label : null,
      tax: a.taxMissing || !a.taxClass ? null : TAX_CLASSIFICATIONS[a.taxClass],
      zakat: !a.zakatClass || a.zakatClass === "unclassified" ? null : ZAKAT_ACCOUNT_CLASSIFICATIONS[a.zakatClass].label,
      issues: accountClassificationIssues(a), splitAccount: Boolean(a.allocations?.length),
    })),
  });
}

export function analysisTotals(input: TrialAnalysisInput) {
  const debit = input.accounts.reduce((sum, a) => sum + a.debit, 0);
  const credit = input.accounts.reduce((sum, a) => sum + a.credit, 0);
  return { debit, credit, difference: debit - credit, balanced: Math.abs(debit - credit) < 0.005 };
}