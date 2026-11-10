import { z } from "zod";
import {
  ACCOUNT_TYPES, STATEMENT_CLASSIFICATIONS, TAX_CLASSIFICATIONS,
  ZAKAT_ACCOUNT_CLASSIFICATIONS, accountClassificationIssues, parseAmount, classificationDefaults, validZakatClassification,
  type Account, type CompanyProfile, type StatementClassification, type TaxClassification, type ZakatAccountClassification,
} from "./accounting.ts";

const amount = z.number().finite().min(-1e15).max(1e15);
export const trialAnalysisInputSchema = z.object({
  fiscalYear: z.string().max(20),
  accounts: z.array(z.object({
    id: z.string().min(1).max(100), code: z.string().max(100), name: z.string().max(300),
    type: z.string().max(100).nullable(),
    debit: amount, credit: amount, priorDebit: amount, priorCredit: amount,
    statement: z.string().max(300).nullable(),
    tax: z.string().max(200).nullable(), zakat: z.string().max(200).nullable(),
    issues: z.array(z.string().max(500)).max(40),
    splitAccount: z.boolean(),
  })).min(1, "ميزان المراجعة فارغ").max(1000, "الحد الأقصى للتحليل ١٠٠٠ حساب"),
});
export type TrialAnalysisInput = z.infer<typeof trialAnalysisInputSchema>;
export const classificationProposalSchema = z.object({
  accountId: z.string().min(1).max(100),
  statementClass: z.custom<StatementClassification>((value) => typeof value === "string" && Object.hasOwn(STATEMENT_CLASSIFICATIONS, value)),
  taxClass: z.custom<TaxClassification>((value) => typeof value === "string" && Object.hasOwn(TAX_CLASSIFICATIONS, value)).nullable(),
  zakatClass: z.custom<ZakatAccountClassification>((value) => typeof value === "string" && Object.hasOwn(ZAKAT_ACCOUNT_CLASSIFICATIONS, value)).nullable(),
  reason: z.string().max(1000),
});
export type ClassificationProposal = z.infer<typeof classificationProposalSchema>;
export const trialAnalysisResultSchema = z.object({
  summary: z.string().max(4000),
  findings: z.array(z.object({
    priority: z.enum(["high", "medium", "low"]),
    title: z.string().max(300), evidence: z.string().max(2000),
    recommendation: z.string().max(2000),
  })).max(12),
  limitations: z.array(z.string().max(1000)).max(8),
  classifications: z.array(classificationProposalSchema).max(1000),
});
export type TrialAnalysisResult = z.infer<typeof trialAnalysisResultSchema>;

export function buildTrialAnalysisInput(accounts: Account[], company: CompanyProfile): TrialAnalysisInput {
  return trialAnalysisInputSchema.parse({
    fiscalYear: company.fiscalYear,
    accounts: accounts.map((a) => ({
      id: a.id, code: a.code ?? "", name: a.name,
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

export function validateClassificationProposals(input: TrialAnalysisInput, proposals: ClassificationProposal[]) {
  const seen = new Set<string>();
  for (const proposal of proposals) {
    const account = input.accounts.find((item) => item.id === proposal.accountId);
    if (!account || account.splitAccount || seen.has(proposal.accountId)) throw new Error("Invalid classification target");
    seen.add(proposal.accountId);
    const type = STATEMENT_CLASSIFICATIONS[proposal.statementClass].accountType;
    if (proposal.zakatClass !== null && !validZakatClassification(type, proposal.zakatClass)) throw new Error("Incompatible zakat classification");
  }
  return proposals;
}

/** Explicit approval only; never copy model-provided balances or account identity. */
export function applyTrialClassificationProposals(accounts: Account[], proposals: ClassificationProposal[], expectedFingerprint: string, fiscalYear: string): Account[] {
  if (JSON.stringify({ accounts, fiscalYear }) !== expectedFingerprint) throw new Error("Stale classification proposals");
  const parsed = proposals.map((proposal) => classificationProposalSchema.parse(proposal));
  validateClassificationProposals(trialAnalysisInputSchema.parse({ fiscalYear, accounts: accounts.map((account) => ({
    id: account.id, code: account.code ?? "", name: account.name, type: null, statement: null, tax: null, zakat: null,
    debit: parseAmount(account.debit), credit: parseAmount(account.credit), priorDebit: parseAmount(account.priorDebit ?? "0"), priorCredit: parseAmount(account.priorCredit ?? "0"),
    issues: [], splitAccount: Boolean(account.allocations?.length),
  })) }), parsed);
  const byId = new Map(parsed.map((proposal) => [proposal.accountId, proposal]));
  return accounts.map((account) => {
    const proposal = byId.get(account.id);
    if (!proposal) return account;
    const defaults = classificationDefaults(proposal.statementClass, "inferred");
    const next: Account = { ...account, ...defaults, typeMissing: false, mappingConfidence: "inferred" };
    if (proposal.taxClass !== null) { next.taxClass = proposal.taxClass; next.taxMissing = false; }
    else {
      if (account.taxClass !== undefined) next.taxClass = account.taxClass;
      else delete next.taxClass;
      if (account.taxMissing !== undefined) next.taxMissing = account.taxMissing;
    }
    if (proposal.zakatClass !== null) next.zakatClass = proposal.zakatClass;
    return next;
  });
}

export function analysisTotals(input: TrialAnalysisInput) {
  const debit = input.accounts.reduce((sum, a) => sum + a.debit, 0);
  const credit = input.accounts.reduce((sum, a) => sum + a.credit, 0);
  return { debit, credit, difference: debit - credit, balanced: Math.abs(debit - credit) < 0.005 };
}