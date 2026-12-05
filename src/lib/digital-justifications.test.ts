import { describe, expect, it } from "vitest";
import { canReview, evidenceMime, ownedEvidencePath, reviewNeedsNote } from "./digital-justifications";
import { activityName, auditSummary, summaryStudentId } from "./activity-data";
describe("digital justification rules", () => {
 it("accepts photos, videos and PDFs", () => {
  expect(evidenceMime({name:"medical.PDF",type:""})).toBe("application/pdf");
  expect(evidenceMime({name:"photo.JPG",type:"image/jpeg"})).toBe("image/jpeg");
  expect(evidenceMime({name:"guardian.mov",type:"video/quicktime"})).toBe("video/quicktime");
 });
 it("rejects executable uploads even with a spoofed image MIME", () => { expect(evidenceMime({name:"fake.html",type:"image/jpeg"})).toBeNull(); expect(evidenceMime({name:"fake.svg",type:"image/svg+xml"})).toBeNull(); });
 it("never reviews a finalized approval or rejection again", () => { expect(canReview("approved")).toBe(false); expect(canReview("rejected")).toBe(false); expect(canReview("needs_original")).toBe(true); });
 it("requires a reason for rejection and an original-document request", () => { expect(reviewNeedsNote("rejected")).toBe(true); expect(reviewNeedsNote("needs_original")).toBe(true); expect(reviewNeedsNote("approved")).toBe(false); });
 it("scopes each file to its student and request", () => { expect(ownedEvidencePath("a/r/x.pdf","a","r")).toBe(true); expect(ownedEvidencePath("b/r/x.pdf","a","r")).toBe(false); expect(ownedEvidencePath("a/r/../x.pdf","a","r")).toBe(false); });
});
describe("activity cache regression", () => {
 it("can read names after a JSON cache roundtrip without Map.get crashing", () => { const data=JSON.parse(JSON.stringify({ abc: "اسم رسمي" })); expect(activityName(data,"abc")).toBe("اسم رسمي"); expect(activityName(JSON.parse(JSON.stringify(new Map([["abc","اسم رسمي"]]))),"abc")).toBe("حساب غير معروف"); });
 it("rejects malformed summary IDs instead of querying them as UUIDs", () => { expect(summaryStudentId({student_id:{bad:true}})).toBeUndefined(); expect(summaryStudentId({student_id:"178bd57a-486c-46a5-b395-4199bde4b4f3"})).toBe("178bd57a-486c-46a5-b395-4199bde4b4f3"); expect(auditSummary(null)).toEqual({}); });
});
