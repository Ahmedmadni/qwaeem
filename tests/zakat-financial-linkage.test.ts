import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ACCOUNTS, DEFAULT_COMPANY, incomeStatement, balanceSheet, zakatFinancialLinkage } from "../src/lib/accounting.ts";
import { zakatWorkpaper } from "../src/lib/zakat-workpaper.ts";

test("after-zakat profit enters zakat equity exactly once and updates with expenses", () => {
  const paper = zakatWorkpaper(DEFAULT_COMPANY, DEFAULT_ACCOUNTS, []);
  assert.equal(paper.bookResult, 6000);
  assert.equal(paper.equity, balanceSheet(DEFAULT_ACCOUNTS).totalEquity);
  assert.equal(paper.financialLinkage.equityBeforeCurrentProfit + 6000, paper.equity);
  const changed = DEFAULT_ACCOUNTS.map((a) => a.type === "zakat" ? { ...a, debit: "20000.00" } : a);
  const updated = zakatWorkpaper(DEFAULT_COMPANY, changed, []);
  assert.equal(updated.bookResult, 4000);
  assert.equal(updated.equity, paper.equity - 2000);
  assert.equal(updated.bookResult, incomeStatement(changed).netIncome);
});

test("zakat expense reconciles to provision without overwriting balances", () => {
  const before = JSON.stringify(DEFAULT_ACCOUNTS);
  const linkage = zakatFinancialLinkage(DEFAULT_ACCOUNTS);
  assert.equal(linkage.expense, 18000);
  assert.equal(linkage.provision, 18000);
  assert.equal(linkage.unreconciledMovement, 0);
  const changed = DEFAULT_ACCOUNTS.map((a) => a.statementClass === "zakatPayable" ? { ...a, credit: "15000.00", priorCredit: "5000.00" } : a);
  const result = zakatFinancialLinkage(changed);
  assert.equal(result.provision, 15000);
  assert.equal(result.priorProvision, 5000);
  assert.equal(result.unreconciledMovement, 8000);
  assert.equal(JSON.stringify(DEFAULT_ACCOUNTS), before);
});