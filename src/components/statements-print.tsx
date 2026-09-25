import { forwardRef } from "react";
import {
  TYPE_LABEL,
  balanceSheet,
  fmt,
  incomeStatement,
  parseAmount,
  trialBalanceTotals,
  type Account,
  type CompanyProfile,
  type FinancialNote,
} from "@/lib/accounting";
import {
  ZAKAT_PROFILE_LABELS,
  ZAKAT_PROFIT_ADJUSTMENTS,
  ZAKAT_RULES,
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
  receivableDeductionAssessment,
  specialAssetDeductionAssessment,
  type ZakatCertification,
  type ZakatProfile,
  type ZakatWorkpaperRow,
} from "@/lib/zakat-workpaper";

const th: React.CSSProperties = {
  border: "1px solid #cbd5e1",
  padding: "6px 8px",
  fontSize: 12,
  background: "#f1f5f9",
  fontWeight: 700,
};
const td: React.CSSProperties = {
  border: "1px solid #cbd5e1",
  padding: "6px 8px",
  fontSize: 12,
};
const num: React.CSSProperties = {
  ...td,
  direction: "ltr",
  textAlign: "left",
  fontVariantNumeric: "tabular-nums",
};
const strongTd: React.CSSProperties = { ...td, fontWeight: 700, background: "#f8fafc" };
const strongNum: React.CSSProperties = { ...num, fontWeight: 700, background: "#f8fafc" };
const table: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  marginBottom: 18,
};
const h2: React.CSSProperties = {
  fontSize: 15,
  margin: "18px 0 8px",
  borderRight: "4px solid #2563eb",
  paddingRight: 8,
  color: "#0f172a",
};

function Line({ name, amount, strong }: { name: string; amount: number; strong?: boolean }) {
  return (
    <tr>
      <td style={strong ? strongTd : td}>{name || "—"}</td>
      <td style={strong ? strongNum : num}>{fmt(amount)}</td>
    </tr>
  );
}

export const StatementsPrint = forwardRef<
  HTMLDivElement,
  {
    accounts: Account[];
    company: CompanyProfile;
    notes: FinancialNote[];
    zakatRows: ZakatWorkpaperRow[];
    zakatProfile: ZakatProfile;
    zakatCertification: ZakatCertification;
    zakatDue: number | null;
  }
>(function StatementsPrint(
  { accounts, company, notes, zakatRows, zakatProfile, zakatCertification, zakatDue },
  ref,
) {
  const tb = trialBalanceTotals(accounts);
  const is = incomeStatement(accounts);
  const bs = balanceSheet(accounts);

  return (
    <div
      ref={ref}
      dir="rtl"
      style={{
        width: 780,
        padding: 28,
        background: "#ffffff",
        color: "#0f172a",
        fontFamily: '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif',
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          borderBottom: "2px solid #2563eb",
          paddingBottom: 12,
          marginBottom: 10,
        }}
      >
        {company.logo ? (
          <img src={company.logo} alt="" style={{ height: 56, width: "auto" }} />
        ) : null}
        <div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>{company.name || "—"}</div>
          <div style={{ fontSize: 11, color: "#475569" }}>
            السجل التجاري: {company.crNumber || "—"} · الرقم الضريبي: {company.vatNumber || "—"}
          </div>
          <div style={{ fontSize: 11, color: "#475569" }}>
            القوائم المالية للفترة من {company.periodStart} إلى {company.periodEnd} · جميع المبالغ
            بالريال السعودي
          </div>
        </div>
      </div>

      <h2 style={h2}>ميزان المراجعة</h2>
      <table style={table}>
        <thead>
          <tr>
            <th style={th}>اسم الحساب</th>
            <th style={th}>نوع الحساب</th>
            <th style={th}>مدين</th>
            <th style={th}>دائن</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((a) => (
            <tr key={a.id}>
              <td style={td}>{a.name || "—"}</td>
              <td style={td}>{TYPE_LABEL[a.type]}</td>
              <td style={num}>{fmt(parseAmount(a.debit))}</td>
              <td style={num}>{fmt(parseAmount(a.credit))}</td>
            </tr>
          ))}
          <tr>
            <td style={strongTd}>الإجمالي</td>
            <td style={strongTd} />
            <td style={strongNum}>{fmt(tb.totalDebit)}</td>
            <td style={strongNum}>{fmt(tb.totalCredit)}</td>
          </tr>
        </tbody>
      </table>

      <h2 style={h2}>قائمة الدخل</h2>
      <table style={table}>
        <thead>
          <tr>
            <th style={th}>البيان</th>
            <th style={th}>المبلغ (ر.س)</th>
          </tr>
        </thead>
        <tbody>
          {is.revenues.map((l) => (
            <Line key={l.id} name={l.name} amount={l.amount} />
          ))}
          <Line name="إجمالي الإيرادات" amount={is.totalRevenue} strong />
          {is.cogs.map((l) => (
            <Line key={l.id} name={l.name} amount={-l.amount} />
          ))}
          <Line name="مجمل الربح" amount={is.grossProfit} strong />
          {is.selling.map((l) => (
            <Line key={l.id} name={l.name} amount={-l.amount} />
          ))}
          {is.admin.map((l) => (
            <Line key={l.id} name={l.name} amount={-l.amount} />
          ))}
          <Line name="إجمالي المصاريف التشغيلية" amount={-is.totalOperatingExpenses} strong />
          <Line name="الربح التشغيلي" amount={is.operatingProfit} strong />
          {is.other.map((l) => (
            <Line key={l.id} name={l.name} amount={-l.amount} />
          ))}
          {is.zakat.map((l) => (
            <Line key={l.id} name={l.name} amount={-l.amount} />
          ))}
          <Line name="صافي الربح (الخسارة)" amount={is.netIncome} strong />
        </tbody>
      </table>

      <h2 style={h2}>قائمة المركز المالي</h2>
      <table style={table}>
        <thead>
          <tr>
            <th style={th}>البيان</th>
            <th style={th}>المبلغ (ر.س)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={strongTd} colSpan={2}>
              الأصول
            </td>
          </tr>
          {bs.assets.map((l) => (
            <Line key={l.id} name={l.name} amount={l.amount} />
          ))}
          <Line name="إجمالي الأصول" amount={bs.totalAssets} strong />
          <tr>
            <td style={strongTd} colSpan={2}>
              الالتزامات
            </td>
          </tr>
          {bs.liabilities.map((l) => (
            <Line key={l.id} name={l.name} amount={l.amount} />
          ))}
          <Line name="إجمالي الالتزامات" amount={bs.totalLiabilities} strong />
          <tr>
            <td style={strongTd} colSpan={2}>
              حقوق الملكية
            </td>
          </tr>
          {bs.equity.map((l) => (
            <Line key={l.id} name={l.name} amount={l.amount} />
          ))}
          <Line name="إجمالي حقوق الملكية" amount={bs.totalEquity} strong />
          <Line
            name="إجمالي الالتزامات وحقوق الملكية"
            amount={bs.totalLiabilities + bs.totalEquity}
            strong
          />
        </tbody>
      </table>

      <h2 style={h2}>
        ورقة عمل زكوية — {zakatDue === null ? "مسودة غير معتمدة" : "اعتماد داخلي مكتمل"}
      </h2>
      <p style={{ fontSize: 11, color: "#475569" }}>
        {ZAKAT_PROFILE_LABELS[zakatProfile.method]} · {ZAKAT_PROFILE_LABELS[zakatProfile.activity]}{" "}
        · {ZAKAT_PROFILE_LABELS[zakatProfile.ownership]} ·{" "}
        {ZAKAT_PROFILE_LABELS[zakatProfile.filing]} · {ZAKAT_PROFILE_LABELS[zakatProfile.yearBasis]}{" "}
        · {ZAKAT_PROFILE_LABELS[zakatProfile.periodKind]}
      </p>
      <p style={{ fontSize: 11, color: "#475569" }}>
        المراجع: {zakatCertification.reviewerName || "—"} · تاريخ المراجعة:{" "}
        {zakatCertification.reviewedAt || "—"}
      </p>
      <table style={table}>
        <thead>
          <tr>
            <th style={th}>التصنيف والمادة</th>
            <th style={th}>الحساب والمبلغ والمستند</th>
          </tr>
        </thead>
        <tbody>
          {zakatRows.map((row) => (
            <tr key={row.id}>
              <td style={td}>
                {ZAKAT_RULES[row.rule].label} — مادة {ZAKAT_RULES[row.rule].article}
                {row.rule === "profit"
                  ? ` · ${ZAKAT_PROFIT_ADJUSTMENTS[row.profitType ?? "legacy"].label}`
                  : ""}
              </td>
              <td style={td}>
                {accounts.find((a) => a.id === row.accountId)?.name || "حساب غير معروف"} ·{" "}
                {row.amount} ر.س · {row.evidence || "لا يوجد مستند"} ·{" "}
                {row.reviewed ? "مراجع" : "غير مراجع"}
                {row.profitType === "unreportedRevenue" && row.article60 && (
                  <>
                    <br />
                    المادة 60: المصرح {fmt(article60Calculation(row.article60).declaredRevenue)} ·
                    المثبت {fmt(article60Calculation(row.article60).verifiedRevenue)} · الفرق{" "}
                    {fmt(article60Calculation(row.article60).difference)} · الطريقة{" "}
                    {article60Calculation(row.article60).method === "grossMargin"
                      ? "هامش مجمل الربح"
                      : "15%"}
                  </>
                )}
                {row.profitType === "overstatedExpense" && row.article61 && (
                  <>
                    <br />
                    المادة 61: المصرح {fmt(article61Calculation(row.article61).declaredExpense)} ·
                    المثبت {fmt(article61Calculation(row.article61).verifiedExpense)} · الفرق{" "}
                    {fmt(article61Calculation(row.article61).adjustment)}
                  </>
                )}
                {row.profitType === "unsupportedExpense" && row.expenseAcceptance && (
                  <>
                    <br />
                    المادتان 62 و63:{" "}
                    {expenseAcceptanceAssessment(row.expenseAcceptance).categoryRule.label} ·
                    النتيجة{" "}
                    {expenseAcceptanceAssessment(row.expenseAcceptance).accepted
                      ? "مقبول"
                      : "غير مقبول"}
                  </>
                )}
                {row.profitType === "revaluation" && row.article64 && (
                  <>
                    <br />
                    المادة 64:{" "}
                    {article64Calculation(row.article64).itemKind === "revenue"
                      ? "إيراد"
                      : "مصروف"}{" "}
                    · المسجل {fmt(article64Calculation(row.article64).recordedAmount)} · الحقيقي{" "}
                    {fmt(article64Calculation(row.article64).trueAmount)} · الفرق{" "}
                    {fmt(article64Calculation(row.article64).adjustment)} · الأساس{" "}
                    {row.article64.valuationBasis || "غير مذكور"}
                  </>
                )}
                {row.profitType === "badDebtDisallowance" && row.badDebt && (
                  <>
                    <br />
                    المادة 65: حد 1%{" "}
                    {badDebtAssessment(row.badDebt).withinOnePercent ? "متحقق" : "غير متحقق"} ·
                    الشهادة{" "}
                    {badDebtAssessment(row.badDebt).certificateSatisfied
                      ? "مستوفاة/معفاة"
                      : "مطلوبة"}{" "}
                    · النتيجة {badDebtAssessment(row.badDebt).accepted ? "مقبول" : "غير مقبول"}
                  </>
                )}
                {row.rule === "fixedAsset" && row.fixedAssetDeduction && (
                  <>
                    <br />
                    المادتان 48 و49:{" "}
                    {fixedAssetDeductionAssessment(row.fixedAssetDeduction).categoryRule.label} ·
                    صافي القيمة{" "}
                    {fmt(fixedAssetDeductionAssessment(row.fixedAssetDeduction).netBookValue)} ·
                    النتيجة{" "}
                    {fixedAssetDeductionAssessment(row.fixedAssetDeduction).accepted
                      ? "حسم مؤهل"
                      : "غير مؤهل"}
                  </>
                )}
                {row.rule === "intangible" && row.intangibleDeduction && (
                  <>
                    <br />
                    المادة 50: صافي القيمة{" "}
                    {fmt(intangibleDeductionAssessment(row.intangibleDeduction).netBookValue)} ·
                    النتيجة{" "}
                    {intangibleDeductionAssessment(row.intangibleDeduction).accepted
                      ? "حسم مؤهل"
                      : "غير مؤهل"}
                  </>
                )}
                {row.rule === "investment" && row.investmentDeduction && (
                  <>
                    <br />
                    المواد 42–47:{" "}
                    {investmentDeductionAssessment(row.investmentDeduction).categoryRule.label} ·
                    القيمة الدفترية{" "}
                    {fmt(investmentDeductionAssessment(row.investmentDeduction).carryingAmount)} ·
                    النتيجة{" "}
                    {investmentDeductionAssessment(row.investmentDeduction).accepted
                      ? "حسم مؤهل"
                      : "غير مؤهل"}
                  </>
                )}
                {row.rule === "liability" && row.liabilityAddition && (
                  <>
                    <br />
                    المادتان 29 و30:{" "}
                    {liabilityAdditionAssessment(row.liabilityAddition).categoryRule.label} · رصيد
                    آخر المدة{" "}
                    {fmt(liabilityAdditionAssessment(row.liabilityAddition).closingBalance)} ·
                    النتيجة{" "}
                    {liabilityAdditionAssessment(row.liabilityAddition).accepted
                      ? "مؤهل قبل التنسيب"
                      : "غير مؤهل"}
                  </>
                )}
                {row.rule === "provision" && row.provisionAddition && (
                  <>
                    <br />
                    المادة 24:{" "}
                    {provisionAdditionAssessment(row.provisionAddition).categoryRule.label} ·
                    النتيجة{" "}
                    {provisionAdditionAssessment(row.provisionAddition).accepted
                      ? "في حكم حقوق الملكية"
                      : "يعامل كالتزام"}
                  </>
                )}
                {row.rule === "equityEquivalent" && row.equityEquivalent && (
                  <>
                    <br />
                    المواد 28 و30 و36:{" "}
                    {equityEquivalentAssessment(row.equityEquivalent).categoryRule.label} · النتيجة{" "}
                    {equityEquivalentAssessment(row.equityEquivalent).accepted
                      ? "في حكم حقوق الملكية"
                      : "غير مؤهل"}
                  </>
                )}
                {row.rule === "receivable" && row.receivableDeduction && (
                  <>
                    <br />
                    المواد 31–35:{" "}
                    {receivableDeductionAssessment(row.receivableDeduction).categoryRule.label} ·
                    القيمة الدفترية{" "}
                    {fmt(receivableDeductionAssessment(row.receivableDeduction).carryingAmount)} ·
                    النتيجة{" "}
                    {receivableDeductionAssessment(row.receivableDeduction).accepted
                      ? "حسم مؤهل"
                      : "غير مؤهل"}
                  </>
                )}
                {row.rule === "specialAsset" && row.specialAssetDeduction && (
                  <>
                    <br />
                    المواد 26 و51–56:{" "}
                    {
                      specialAssetDeductionAssessment(row.specialAssetDeduction).categoryRule.label
                    }{" "}
                    · القيمة الدفترية{" "}
                    {fmt(specialAssetDeductionAssessment(row.specialAssetDeduction).carryingAmount)}{" "}
                    · النتيجة{" "}
                    {specialAssetDeductionAssessment(row.specialAssetDeduction).accepted
                      ? "حسم مؤهل"
                      : "غير مؤهل"}
                  </>
                )}
              </td>
            </tr>
          ))}
          <tr>
            <td style={strongTd}>نتيجة النشاط والتسويات</td>
            <td style={strongTd}>
              الدفتري: {fmt(is.netIncome)} ر.س · التسويات:{" "}
              {fmt(
                zakatRows
                  .filter((row) => row.rule === "profit")
                  .reduce((total, row) => total + parseAmount(row.amount), 0),
              )}{" "}
              ر.س · المعدل الأولي:{" "}
              {fmt(
                is.netIncome +
                  zakatRows
                    .filter((row) => row.rule === "profit")
                    .reduce((total, row) => total + parseAmount(row.amount), 0),
              )}{" "}
              ر.س
            </td>
          </tr>
          <tr>
            <td style={td}>الزكاة المستحقة</td>
            <td style={zakatDue === null ? td : strongTd}>
              {zakatDue === null ? "غير معتمدة" : `${fmt(zakatDue)} ر.س`}
            </td>
          </tr>
        </tbody>
      </table>

      {notes.length > 0 && (
        <>
          <h2 style={h2}>الإيضاحات المتممة للقوائم المالية</h2>
          <table style={table}>
            <tbody>
              {notes.map((n) => (
                <tr key={n.id}>
                  <td style={td}>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>{n.title}</div>
                    <div style={{ lineHeight: 1.8 }}>{n.body}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
});
