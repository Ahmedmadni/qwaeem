import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isAllowedTrialAnalysisUser } from "../src/lib/trial-analysis-access.ts";
import * as XLSX from "xlsx";

test("paid trial analysis denies absent identity or operator configuration", () => {
  assert.equal(isAllowedTrialAnalysisUser(null, "reviewer-alpha"), false);
  assert.equal(isAllowedTrialAnalysisUser("reviewer-alpha", undefined), false);
  assert.equal(isAllowedTrialAnalysisUser("reviewer-alpha", " , "), false);
});

test("paid trial analysis only accepts explicitly authorised verified identities", () => {
  assert.equal(isAllowedTrialAnalysisUser("reviewer-alpha", "reviewer-alpha, reviewer-beta"), true);
  assert.equal(isAllowedTrialAnalysisUser("reviewer-beta", "reviewer-alpha, reviewer-beta"), true);
  assert.equal(isAllowedTrialAnalysisUser("reviewer", "reviewer-alpha, reviewer-beta"), false);
  assert.equal(isAllowedTrialAnalysisUser("reviewer-unlisted", "reviewer-alpha"), false);
});

test("server function retains verified identity middleware and authorises before paid provider", () => {
  const source = readFileSync(new URL("../src/lib/trial-analysis.functions.ts", import.meta.url), "utf8");
  assert.match(source, /\.middleware\(\[requireSupabaseAuth\]\)/);
  const guard = source.indexOf("if (!isAllowedTrialAnalysisUser(context.userId");
  const provider = source.indexOf("await generateResponse(");
  assert.ok(guard >= 0 && provider > guard);
});

test("spreadsheet import uses the publisher's patched SheetJS release", () => {
  assert.equal(XLSX.version, "0.20.3");
});
