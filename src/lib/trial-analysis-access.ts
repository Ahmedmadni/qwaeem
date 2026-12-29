/**
 * Explicit operator authorization for the optional, paid trial-analysis service.
 * Not an identity check: callers must use a user ID verified by Supabase Auth.
 * Missing/empty configuration is denied; there is no anonymous fallback.
 */
export function isAllowedTrialAnalysisUser(
  verifiedUserId: unknown,
  allowedUserIds: string | undefined,
): boolean {
  if (typeof verifiedUserId !== "string" || !verifiedUserId || !allowedUserIds) return false;
  const allowed = new Set(allowedUserIds.split(",").map((id) => id.trim()).filter(Boolean));
  return allowed.has(verifiedUserId);
}
