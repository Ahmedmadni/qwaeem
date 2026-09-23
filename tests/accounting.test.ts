import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_ACCOUNTS,
  balanceSheet,
  incomeStatement,
  parseAmount,
  trialBalanceTotals,
  zakatDeclaration,
} from "../src/lib/accounting.ts";

test("example trial balance reconciles through income and financial position", () => {
  const tb = trialBalanceTotals(DEFAULT_ACCOUNTS);
  const income = incomeStatement(DEFAULT_ACCOUNTS);
  const position = balanceSheet(DEFAULT_ACCOUNTS);
  assert.equal(tb.totalDebit, 1_484_000);
  assert.equal(tb.totalCredit, 1_484_000);
  assert.equal(income.totalZakat, 18_000);
  assert.equal(income.netIncome, 6_000);
  assert.equal(position.totalAssets, 826_000);
  assert.equal(position.totalLiabilities, 418_000);
  assert.equal(position.totalEquity, 408_000);
  assert.equal(position.variance, 0);
});

test("unreviewed worksheet cannot return a statutory zakat liability", () => {
  const result = zakatDeclaration(DEFAULT_ACCOUNTS);
  assert.equal(result.zakatDue, null);
});

test("invalid money is rejected rather than silently changed to zero", () => {
  assert.equal(parseAmount("١٢٣٫٤٥".replace("٫", ".")), 123.45);
  assert.throws(() => parseAmount("1x"), /مبلغ غير صالح/);
  assert.throws(() => parseAmount("12.345"), /مبلغ غير صالح/);
});
