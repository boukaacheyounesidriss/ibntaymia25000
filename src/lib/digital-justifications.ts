export const JUSTIFICATION_BUCKET = "justification-files";
export type EvidenceFile = { path: string; name: string; type: string; size: number };
export type ReviewDecision = "approved" | "rejected" | "needs_original";
export function evidenceMime(file: Pick<File, "name" | "type">): string | null {
  // Never serve executable markup or SVG as evidence.
  const ext = file.name.split(".").pop()?.toLowerCase();
  const types: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", pdf: "application/pdf", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", m4v: "video/mp4" };
  return ext ? types[ext] ?? null : null;
}
export function readEvidence(value: unknown): EvidenceFile[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((a: unknown) => {
    if (!a || typeof a !== "object") return [];
    const r = a as Record<string, unknown>;
    if (typeof r["path"] !== "string" || r["path"].includes("..") || typeof r["name"] !== "string" || typeof r["type"] !== "string" || typeof r["size"] !== "number") return [];
    return [{ path: r["path"], name: r["name"], type: r["type"], size: r["size"] }];
  });
}
export function canReview(status: string): boolean { return status === "pending" || status === "needs_original"; }
export function reviewNeedsNote(decision: ReviewDecision): boolean { return decision !== "approved"; }
export function ownedEvidencePath(path: string, studentId: string, requestId: string): boolean {
  return path.startsWith(`${studentId}/${requestId}/`) && !path.includes("..");
}
