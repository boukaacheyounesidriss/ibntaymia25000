export function auditSummary(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function summaryStudentId(value: unknown): string | undefined {
  const id = auditSummary(value)["student_id"];
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : undefined;
}
/** Cached query data must remain JSON-safe; legacy Map data becomes {} after persistence. */
export function activityName(value: unknown, id: string | null | undefined): string {
  if (!id) return "النظام";
  if (value instanceof Map) return typeof value.get(id) === "string" ? value.get(id) : "حساب غير معروف";
  const label = auditSummary(value)[id];
  return typeof label === "string" ? label : "حساب غير معروف";
}
