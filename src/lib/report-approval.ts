export const REPORT_PACKAGE_STATUSES = {
  draft: "مسودة للمراجعة",
  final: "نسخة نهائية معتمدة",
} as const;

export type ReportPackageStatus = keyof typeof REPORT_PACKAGE_STATUSES;

export interface ReportApproval {
  status: ReportPackageStatus;
  version: string;
  preparedBy: string;
  preparedAt: string;
  reviewedBy: string;
  reviewedAt: string;
  approvedBy: string;
  approvedAt: string;
  notes: string;
}

export const DEFAULT_REPORT_APPROVAL: ReportApproval = {
  status: "draft",
  version: "1.0",
  preparedBy: "",
  preparedAt: "",
  reviewedBy: "",
  reviewedAt: "",
  approvedBy: "",
  approvedAt: "",
  notes: "",
};

const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export function normalizeReportApproval(value?: Partial<ReportApproval> | null): ReportApproval {
  return { ...DEFAULT_REPORT_APPROVAL, ...(value ?? {}) };
}

export function reportApprovalReadiness(value: ReportApproval) {
  const approval = normalizeReportApproval(value);
  const missing: string[] = [];
  if (!approval.version.trim()) missing.push("رقم الإصدار");
  if (!approval.preparedBy.trim()) missing.push("اسم معدّ القوائم");
  if (!validDate(approval.preparedAt)) missing.push("تاريخ الإعداد");
  if (!approval.reviewedBy.trim()) missing.push("اسم المراجع");
  if (!validDate(approval.reviewedAt)) missing.push("تاريخ المراجعة");
  if (!approval.approvedBy.trim()) missing.push("اسم المعتمد");
  if (!validDate(approval.approvedAt)) missing.push("تاريخ الاعتماد");
  return {
    readyForFinal: missing.length === 0,
    missing,
    effectiveStatus:
      approval.status === "final" && missing.length === 0 ? ("final" as const) : ("draft" as const),
  };
}

export function validateReportApproval(value: ReportApproval): void {
  const approval = value;
  if (!Object.hasOwn(REPORT_PACKAGE_STATUSES, approval.status))
    throw new Error("حالة حزمة القوائم غير صالحة");
  const stringFields: Array<keyof Omit<ReportApproval, "status">> = [
    "version",
    "preparedBy",
    "preparedAt",
    "reviewedBy",
    "reviewedAt",
    "approvedBy",
    "approvedAt",
    "notes",
  ];
  if (stringFields.some((key) => typeof approval[key] !== "string"))
    throw new Error("بيانات اعتماد حزمة القوائم غير صالحة");
  for (const [label, date] of [
    ["تاريخ الإعداد", approval.preparedAt],
    ["تاريخ المراجعة", approval.reviewedAt],
    ["تاريخ الاعتماد", approval.approvedAt],
  ] as const) {
    if (date && !validDate(date)) throw new Error(`${label} غير صالح`);
  }
  if (approval.status === "final") {
    const readiness = reportApprovalReadiness(approval);
    if (!readiness.readyForFinal)
      throw new Error(`لا يمكن إصدار نسخة نهائية قبل استكمال: ${readiness.missing.join("، ")}`);
  }
}

/** يعيد النسخة النهائية إلى مسودة عند تغير البيانات المالية مع الاحتفاظ بأسماء المسؤولين. */
export function invalidateReportApproval(value: ReportApproval): ReportApproval {
  if (value.status === "draft") return value;
  return { ...value, status: "draft", reviewedAt: "", approvedAt: "" };
}
