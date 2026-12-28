import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import * as XLSX from "xlsx";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveTitle(/قوائم/);
});

async function clickMenuAction(page: Page, menuTestId: string, actionName: string) {
  const menu = page.getByTestId(menuTestId);
  if ((await menu.getAttribute("open")) === null) await menu.locator("summary").click();
  await menu.getByRole("button", { name: actionName, exact: true }).click();
}

test("المسار الافتراضي مختصر والأدوات المتقدمة اختيارية", async ({ page }) => {
  const workflow = page.getByTestId("simple-workflow");
  await expect(workflow).toBeVisible();
  await expect(workflow.locator("[data-workflow-step]")).toHaveCount(3);
  await expect(workflow).toContainText("ثلاث خطوات فقط");
  await expect(page.getByRole("button", { name: "استيراد الميزان" })).toBeVisible();
  await expect(page.locator("nav").getByRole("button")).toHaveCount(7);

  const bulkActions = page.getByTestId("bulk-classification-actions");
  await expect(bulkActions.getByRole("button", { name: "إعادة الاقتراح الآلي" })).toBeHidden();

  const additionalActions = page.getByTestId("additional-actions");
  await expect(additionalActions.getByRole("button", { name: "حفظ مشروع" })).toBeHidden();
  await additionalActions.locator("summary").click();
  await expect(additionalActions.getByRole("button", { name: "حفظ مشروع" })).toBeVisible();
  await expect(
    additionalActions.getByRole("button", { name: "دليل المواد الزكوية" }),
  ).toBeVisible();
});

test("بدء ملف عميل جديد يمسح بيانات المشروع السابق بأمان", async ({ page }) => {
  const additionalActions = page.getByTestId("additional-actions");
  await additionalActions.locator("summary").click();
  await additionalActions.getByRole("button", { name: "بدء ملف عميل جديد" }).click();

  const dialog = page.getByTestId("new-project-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("بيانات المنشأة والميزان والإيضاحات وورقة الزكاة");
  await dialog.getByRole("button", { name: "إلغاء", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { name: /شركة قوائم للتجارة والمقاولات/ })).toBeVisible();

  await additionalActions.locator("summary").click();
  await additionalActions.getByRole("button", { name: "بدء ملف عميل جديد" }).click();
  const backupPromise = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "تنزيل نسخة ثم البدء" }).click();
  const backup = await backupPromise;
  expect(backup.suggestedFilename()).toMatch(/^قوائم-مشروع-\d{4}-\d{2}-\d{2}\.json$/);

  await expect(page.getByText(/تم بدء ملف عميل جديد بميزان صفري/)).toBeVisible();
  await expect(page.getByLabel("اسم المنشأة")).toHaveValue("");
  await expect(page.getByTestId("current-audit-id")).toHaveCount(0);
  await expect(
    page.getByTestId("simple-workflow").locator('[data-workflow-step="company"]'),
  ).toHaveAttribute("data-workflow-ready", "false");
  await expect(page.getByText("20 من 20 حساب", { exact: true })).toBeVisible();
});

test("متطلبات PWA متاحة للتثبيت والعمل دون اتصال", async ({ page, request }) => {
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest.webmanifest",
  );
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1d4ed8");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    "/icons/apple-touch-icon.png",
  );

  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBe(true);
  const manifest = (await manifestResponse.json()) as Record<string, unknown>;
  expect(manifest["name"]).toContain("قوائم");
  expect(manifest["display"]).toBe("standalone");
  expect(manifest["dir"]).toBe("rtl");
  expect(manifest["lang"]).toBe("ar-SA");
  const icons = manifest["icons"] as Array<Record<string, unknown>>;
  expect(icons.some((icon) => icon["sizes"] === "192x192")).toBe(true);
  expect(icons.some((icon) => icon["sizes"] === "512x512")).toBe(true);
  expect(icons.some((icon) => icon["purpose"] === "maskable")).toBe(true);

  const serviceWorkerResponse = await request.get("/sw.js");
  expect(serviceWorkerResponse.ok()).toBe(true);
  const serviceWorker = await serviceWorkerResponse.text();
  expect(serviceWorker).toContain('self.addEventListener("install"');
  expect(serviceWorker).toContain('self.addEventListener("fetch"');
  expect(serviceWorker).toContain('caches.match("/offline.html")');

  for (const icon of icons) {
    const iconResponse = await request.get(String(icon["src"]));
    expect(iconResponse.ok()).toBe(true);
  }
});

test("واجهة عربية ومطابقة الإقرار تعرض الحقول وحالات الجاهزية", async ({ page }) => {
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("heading", { name: /القوائم المالية والإقرار الزكوي/ }),
  ).toBeVisible();
  const readinessToggle = page.getByTestId("delivery-readiness-toggle");
  await expect(readinessToggle).toContainText(/\d\/9/);
  await readinessToggle.click();
  const readinessPanel = page.getByTestId("delivery-readiness-panel");
  await expect(readinessPanel).toBeVisible();
  await expect(readinessPanel.locator("[data-readiness-check]")).toHaveCount(9);
  const requirementsDownload = page.waitForEvent("download");
  await readinessPanel.getByTestId("export-missing-requirements").click();
  const requirementsFile = await requirementsDownload;
  expect(requirementsFile.suggestedFilename()).toMatch(/^قائمة-نواقص-العميل-\d{4}\.xlsx$/);
  const requirementsPath = await requirementsFile.path();
  expect(requirementsPath).not.toBeNull();
  const requirementsWorkbook = XLSX.read(await readFile(requirementsPath!));
  const requirementsSheet = requirementsWorkbook.Sheets["قائمة النواقص"];
  expect(requirementsSheet).toBeDefined();
  const requirementRows = XLSX.utils.sheet_to_json<(string | number)[]>(requirementsSheet!, {
    header: 1,
    raw: true,
  });
  expect(requirementRows.some((row) => row[0] === "إجمالي المتطلبات المفتوحة")).toBe(true);
  const finalReview = page.getByTestId("final-review-register");
  await expect(finalReview).toBeVisible();
  const firstReviewItem = finalReview.locator("[data-final-review-status]").first();
  await expect(firstReviewItem).toBeVisible();
  await firstReviewItem.getByPlaceholder("اسم المسؤول").fill("أحمد المراجع");
  await firstReviewItem
    .getByPlaceholder("اسم الملف أو رقم المستند أو رابط المرجع")
    .fill("WP-FINAL-01");
  await firstReviewItem
    .getByPlaceholder("اشرح ما تم تنفيذه أو نتيجة مراجعة المستند")
    .fill("تمت مراجعة المستند وربطه ببند العمل");
  await firstReviewItem.getByLabel("حالة المتابعة").selectOption("documented");
  await expect(firstReviewItem).toHaveAttribute("data-final-review-status", "documented");

  const finalReviewDownloadPromise = page.waitForEvent("download");
  await finalReview.getByTestId("export-final-review-register").click();
  const finalReviewDownload = await finalReviewDownloadPromise;
  expect(finalReviewDownload.suggestedFilename()).toMatch(/^سجل-المراجعة-النهائية-\d{4}\.xlsx$/);
  const finalReviewPath = await finalReviewDownload.path();
  expect(finalReviewPath).not.toBeNull();
  const finalReviewWorkbook = XLSX.read(await readFile(finalReviewPath!));
  expect(finalReviewWorkbook.SheetNames).toEqual([
    "ملخص المراجعة",
    "السجل الكامل",
    "المتطلبات المفتوحة",
    "سجل الإغلاق",
  ]);
  const finalReviewRows = XLSX.utils.sheet_to_json<(string | number)[]>(
    finalReviewWorkbook.Sheets["السجل الكامل"]!,
    { header: 1, raw: true },
  );
  expect(finalReviewRows.some((row) => row[1] === "تم توثيق المعالجة")).toBe(true);
  const zakatReadiness = readinessPanel.locator('[data-readiness-check="zakat"]');
  await expect(zakatReadiness).toContainText("معلق");
  await zakatReadiness.getByRole("button", { name: "معالجة" }).click();

  const zakatTab = page.getByRole("button", { name: "ورقة الزكاة حساب واعتماد" });
  await expect(zakatTab).toHaveAttribute("aria-current", "true");

  const mapping = page.getByTestId("zakat-return-mapping");
  await expect(mapping.getByRole("heading", { name: "مطابقة الإقرار الزكوي" })).toBeVisible();
  await expect(mapping).toContainText("44");
  await expect(mapping).toContainText("بيانات المكلف والفترة");
  await expect(mapping).toContainText("احتساب الزكاة");
  await expect(mapping).toContainText("تسعير المعاملات والأطراف ذات العلاقة");
  await expect(mapping).toContainText("هذه مطابقة دلالية قابلة للتدقيق");
  await expect(mapping).toContainText("zatca-zakat-1445-amended-1248-v1");
});

test("التخطيط المرجعي يحافظ على غلاف مستقل وقائمة دخل واضحة", async ({ page }) => {
  await expect(page.getByTestId("current-audit-id")).toBeVisible();
  const exportRoot = page.getByTestId("print-export-root");
  await exportRoot.evaluate((element) => {
    const root = element as HTMLElement;
    root.style.position = "relative";
    root.style.right = "auto";
    root.style.opacity = "1";
    root.style.pointerEvents = "auto";
  });

  const print = page.getByTestId("statements-print");
  const sections = print.locator(":scope > section");
  await expect(sections).toHaveCount(13);
  await expect(print.locator('[data-print-section="company-cover"]')).toContainText(
    "بيانات المنشأة",
  );
  await expect(print.locator('[data-print-section="company-cover"]')).not.toContainText(
    "ميزان المراجعة",
  );
  await expect(print.locator('[data-print-section="company-cover"]')).not.toContainText(
    "سجل إصدار واعتماد حزمة القوائم",
  );
  await expect(print.locator('[data-print-section="report-approval"]')).toContainText(
    "مسودة للمراجعة",
  );
  await expect(print.locator('[data-print-section="audit-fingerprint"]')).toContainText("QW-");
  await expect(print.locator('[data-print-section="package-index"]')).toContainText(
    "فهرس حزمة القوائم",
  );
  await expect(print.locator('[data-print-section="delivery-readiness"]')).toContainText(
    "جاهزية تسليم حزمة القوائم",
  );
  await expect(print.locator("section.print-page")).toHaveCount(12);
  await expect(
    print.locator('[data-print-section="income-statement"] th').filter({ hasText: "إيضاح" }),
  ).toHaveCount(1);
  await expect(
    print.locator('[data-print-section="financial-position"] th').filter({ hasText: "إيضاح" }),
  ).toHaveCount(1);

  await expect.poll(() => page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((font) => font.family.includes("IBM Plex Sans Arabic") && font.status === "loaded"); })).toBe(true);
  await expect(print.locator('[data-print-section="company-cover"]')).toHaveScreenshot(
    "company-cover.png",
  );
  const incomePrint = print.locator('[data-print-section="income-statement"]');
  await expect(incomePrint.getByRole("row").filter({ hasText: "صافي الربح (الخسارة) قبل الزكاة" })).toContainText("24,000.00");
  await expect(incomePrint.getByRole("row").filter({ hasText: "مصروف الزكاة" })).toContainText("(18,000.00)");
  await expect(incomePrint.getByRole("row").filter({ hasText: "صافي الربح (الخسارة) بعد الزكاة" })).toContainText("6,000.00");
  await expect(incomePrint).toHaveScreenshot(
    "income-statement.png",
    { maxDiffPixelRatio: 0.04 },
  );
});

test("تصدير Word ينتج DOCX كاملاً بفواصل صفحات وبنود صفرية", async ({ page }) => {
  const downloadPromise = page.waitForEvent("download");
  await clickMenuAction(page, "export-actions", "تصدير Word");
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^القوائم-المالية-\d{4}\.docx$/);

  const path = await download.path();
  expect(path).not.toBeNull();
  const archive = unzipSync(new Uint8Array(await readFile(path!)));
  const documentXml = strFromU8(archive["word/document.xml"]!);
  expect(documentXml).toContain("بيانات المنشأة");
  expect(documentXml).toContain("سجل إصدار واعتماد حزمة القوائم");
  expect(documentXml).toContain("بصمة التدقيق وسلامة الحزمة");
  expect(documentXml).toMatch(/QW-[A-F0-9]{16}/);
  expect(documentXml).toContain("فهرس حزمة القوائم");
  expect(documentXml).toContain("جاهزية تسليم حزمة القوائم");
  expect(documentXml).toContain("مسودة للمراجعة");
  expect(documentXml).toContain("ميزان المراجعة");
  expect(documentXml).toContain("الإقرار وورقة العمل الزكوية");
  expect(documentXml).toContain("zatca-zakat-1445-amended-1248-v1");
  expect(documentXml).toContain("قرار وزير المالية رقم (1248)");
  expect(documentXml).toContain("qwaeem-zakat-golden-v1");
  expect(documentXml).toContain("7/7 ناجحة");
  expect(documentXml).toContain("إيضاح (1)");
  expect(documentXml).toContain("0.00");
  expect(documentXml.match(/w:br w:type="page"/g)?.length).toBe(12);
  expect(documentXml).toContain("<w:tblHeader/>");
  expect(documentXml).toContain("<w:cantSplit/>");
  expect(documentXml).toContain("<w:keepNext/>");
});

test("تصدير Excel يربط بنود القوائم بأرقام الإيضاحات", async ({ page }) => {
  const downloadPromise = page.waitForEvent("download");
  await clickMenuAction(page, "export-actions", "تصدير Excel");
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();

  const workbook = XLSX.read(await readFile(path!));
  const incomeSheet = workbook.Sheets["قائمة الدخل"];
  const notesSheet = workbook.Sheets["الإيضاحات المتممة"];
  const returnMappingSheet = workbook.Sheets["مطابقة الإقرار"];
  const engineValidationSheet = workbook.Sheets["تحقق محرك الزكاة"];
  const auditFingerprintSheet = workbook.Sheets["بصمة التدقيق"];
  expect(incomeSheet).toBeDefined();
  expect(notesSheet).toBeDefined();
  expect(returnMappingSheet).toBeDefined();
  expect(engineValidationSheet).toBeDefined();
  expect(auditFingerprintSheet).toBeDefined();
  expect(workbook.Sheets["اعتماد الحزمة"]).toBeDefined();
  expect(workbook.Sheets["فهرس الحزمة"]).toBeDefined();
  expect(workbook.Sheets["جاهزية التسليم"]).toBeDefined();

  const incomeRows = XLSX.utils.sheet_to_json<(string | number)[]>(incomeSheet!, {
    header: 1,
    raw: true,
  });
  const header = incomeRows.find((row) => row[0] === "البند");
  const revenue = incomeRows.find((row) => row[0] === "إيرادات بيع البضائع");
  expect(header?.[1]).toBe("إيضاح");
  expect(typeof revenue?.[1]).toBe("number");

  const noteRows = XLSX.utils.sheet_to_json<(string | number)[]>(notesSheet!, {
    header: 1,
    raw: true,
  });
  expect(noteRows.some((row) => String(row[0] ?? "").startsWith("إيضاح (1) —"))).toBe(true);

  const returnMappingRows = XLSX.utils.sheet_to_json<(string | number)[]>(returnMappingSheet!, {
    header: 1,
    raw: true,
  });
  expect(
    returnMappingRows.some(
      (row) => row[0] === "معرف مجموعة القواعد" && row[1] === "zatca-zakat-1445-amended-1248-v1",
    ),
  ).toBe(true);

  const engineValidationRows = XLSX.utils.sheet_to_json<(string | number)[]>(
    engineValidationSheet!,
    { header: 1, raw: true },
  );
  expect(
    engineValidationRows.some(
      (row) => row[0] === "معرف الحزمة" && row[1] === "qwaeem-zakat-golden-v1",
    ),
  ).toBe(true);
  expect(engineValidationRows.filter((row) => row[10] === "ناجحة").length).toBe(7);

  const auditFingerprintRows = XLSX.utils.sheet_to_json<(string | number)[]>(
    auditFingerprintSheet!,
    { header: 1, raw: true },
  );
  expect(
    auditFingerprintRows.some(
      (row) => row[0] === "معرف التدقيق" && /^QW-[A-F0-9]{16}$/.test(String(row[1])),
    ),
  ).toBe(true);
  expect(
    auditFingerprintRows.some(
      (row) => row[0] === "بصمة ملف المشروع الكاملة" && String(row[1]).length === 64,
    ),
  ).toBe(true);
});

test("حفظ المشروع ومقارنته بنفس النسخة يثبت التطابق بالبصمة", async ({ page }) => {
  await expect(page.getByTestId("current-audit-id")).toContainText(/QW-[A-F0-9]{16}/);
  const downloadPromise = page.waitForEvent("download");
  await clickMenuAction(page, "additional-actions", "حفظ مشروع");
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();

  const saved = JSON.parse(await readFile(path!, "utf8")) as Record<string, unknown>;
  expect(saved["schemaVersion"]).toBe(30);
  expect(saved["auditFingerprint"]).toBeDefined();
  expect(Array.isArray(saved["finalReviewActions"])).toBe(true);
  expect((saved["finalReviewActions"] as unknown[]).length).toBeGreaterThan(0);

  await page.getByTestId("project-comparison-input").setInputFiles(path!);
  const comparison = page.getByTestId("project-comparison");
  await expect(page.getByText("النسخة المختارة مطابقة تماماً للنسخة الحالية")).toBeVisible();
  await expect(comparison.locator("[data-comparison-change]")).toHaveCount(5);
  await expect(
    comparison.locator("[data-comparison-change]").filter({ hasText: "مطابق" }),
  ).toHaveCount(5);
  await expect(page.getByTestId("project-comparison-details")).toContainText(
    "لا توجد فروقات تفصيلية؛ النسختان متطابقتان.",
  );

  const comparisonDownloadPromise = page.waitForEvent("download");
  await page.getByTestId("project-comparison-export").click();
  const comparisonDownload = await comparisonDownloadPromise;
  expect(comparisonDownload.suggestedFilename()).toMatch(/^مقارنة-نسخ-المشروع-\d{4}\.xlsx$/);
  const comparisonPath = await comparisonDownload.path();
  expect(comparisonPath).not.toBeNull();
  const comparisonWorkbook = XLSX.read(await readFile(comparisonPath!));
  expect(comparisonWorkbook.SheetNames).toEqual([
    "ملخص المقارنة",
    "فروقات الحسابات",
    "فروقات التصنيف",
    "فروقات الزكاة",
    "فروقات أخرى",
  ]);
  const comparisonSummary = XLSX.utils.sheet_to_json<(string | number)[]>(
    comparisonWorkbook.Sheets["ملخص المقارنة"]!,
    { header: 1, raw: true },
  );
  expect(comparisonSummary.some((row) => row[0] === "النتيجة" && row[1] === "مطابقة تماماً")).toBe(
    true,
  );
});

test("النسخة النهائية تتطلب اعتماداً كاملاً وجاهزية شاملة", async ({ page }) => {
  await page.getByRole("button", { name: "بيانات المنشأة", exact: true }).click();
  const approval = page.getByTestId("report-approval-settings");
  await approval.getByLabel("حالة الحزمة").selectOption("final");
  await clickMenuAction(page, "export-actions", "تصدير Word");
  await expect(page.getByText(/لا يمكن إصدار نسخة نهائية قبل استكمال/)).toBeVisible();

  await approval.getByLabel("معدّ القوائم").fill("أحمد المعد");
  await approval.getByLabel("تاريخ الإعداد").fill("2026-10-06");
  await approval.getByLabel("المراجع", { exact: true }).fill("محمد المراجع");
  await approval.getByLabel("تاريخ المراجعة").fill("2026-10-06");
  await approval.getByLabel("المعتمد", { exact: true }).fill("مدير الاعتماد");
  await approval.getByLabel("تاريخ الاعتماد").fill("2026-10-06");

  await clickMenuAction(page, "export-actions", "تصدير Word");
  await expect(
    page.getByText(/لا يمكن إصدار نسخة نهائية قبل استكمال جاهزية التسليم/),
  ).toBeVisible();

  await approval.getByLabel("حالة الحزمة").selectOption("draft");

  const downloadPromise = page.waitForEvent("download");
  await clickMenuAction(page, "export-actions", "تصدير Word");
  const download = await downloadPromise;
  const path = await download.path();
  const archive = unzipSync(new Uint8Array(await readFile(path!)));
  const documentXml = strFromU8(archive["word/document.xml"]!);
  expect(documentXml).toContain("مسودة للمراجعة");
  expect(documentXml).toContain("أحمد المعد");
  expect(documentXml).toContain("محمد المراجع");
  expect(documentXml).toContain("مدير الاعتماد");
});

test("تصدير PDF ينتج مستنداً فعلياً متعدد الصفحات", async ({ page }) => {
  await clickMenuAction(page, "export-actions", "تصدير PDF");
  const printFrame = page.locator('iframe[style*="right: -10000px"]');
  await expect(printFrame).toHaveCount(1);
  const frameHandle = await printFrame.elementHandle();
  const frame = await frameHandle?.contentFrame();
  expect(frame).not.toBeNull();
  const html = await frame!.content();
  expect(html).toContain('data-print-section="company-cover"');
  expect(html).toContain('data-print-section="notes"');

  await expect(
    page.getByText("تم تجهيز القوائم للطباعة — اختر «حفظ بصيغة PDF» من نافذة الطباعة"),
  ).toBeVisible();

  await page.setContent(html, { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
  const pageCount = pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  expect(pdf.byteLength).toBeGreaterThan(100_000);
  expect(pageCount).toBeGreaterThanOrEqual(12);
});


test("استيراد ميزان اختبار متزن من Excel يحفظ الرقم والاسم والأرصدة", async ({ page }) => {
  const worksheet = XLSX.utils.aoa_to_sheet([
    ["رقم الحساب", "اسم الحساب", "نوع الحساب", "مدين", "دائن"],
    ["1103", "نقدية اختبار", "currentAsset", 1250, 0],
    ["3101", "رأس مال اختبار", "equity", 0, 1250],
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Synthetic");
  const data = Buffer.from(XLSX.write(workbook, { type: "array", bookType: "xlsx" }));
  await page.locator('input[type="file"][accept=".csv,.xlsx,.xls"]').setInputFiles({
    name: "synthetic-trial-balance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: data,
  });
  await expect(page.getByText(/تم استيراد 2 حسابًا/)).toBeVisible();

  const save = page.waitForEvent("download");
  await clickMenuAction(page, "additional-actions", "حفظ مشروع");
  const saved = JSON.parse(await readFile((await (await save).path())!, "utf8")) as {
    accounts: Array<{ code: string; name: string; type: string; debit: string; credit: string }>;
  };
  expect(saved.accounts.map(({ code, name, type, debit, credit }) => ({ code, name, type, debit, credit }))).toEqual([
    { code: "1103", name: "نقدية اختبار", type: "currentAsset", debit: "1,250.00", credit: "0.00" },
    { code: "3101", name: "رأس مال اختبار", type: "equity", debit: "0.00", credit: "1,250.00" },
  ]);
});

test("المحلل المدفوع للضيف لا يرسل ميزان المراجعة", async ({ page }) => {
  const analyzer = page.getByRole("region", { name: "محلل ميزان المراجعة بالذكاء الاصطناعي" });
  await analyzer.getByRole("button", { name: "فتح المحلل" }).click();
  await analyzer.getByRole("button", { name: "تحليل ميزان المراجعة", exact: true }).click();
  await expect(analyzer.getByRole("alert")).toContainText("يلزم تسجيل الدخول بحساب صرّح له");
  await expect(analyzer.getByTestId("trial-analysis-result")).toHaveCount(0);
});
