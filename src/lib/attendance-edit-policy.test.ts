import { describe, expect, it } from "vitest";
import { attendanceEditState } from "./attendance-edit-policy";
const saved = "2026-11-29T06:00:00Z";
const now = new Date("2026-11-29T06:30:00Z").getTime();
describe("teacher attendance edit limits", () => {
  it("allows exactly one edit, then locks the recorded class", () => {
    expect(attendanceEditState(saved, 0, { max: 1, hours: 1 }, now).canEdit).toBe(true);
    expect(attendanceEditState(saved, 1, { max: 1, hours: 1 }, now).canEdit).toBe(false);
  });
  it("locks editing after the configured one-hour window", () => {
    expect(attendanceEditState(saved, 0, { max: 1, hours: 1 }, new Date("2026-11-29T07:00:01Z").getTime()).expired).toBe(true);
  });
  it("treats a zero-hour limit as unlimited time, not immediate expiry", () => {
    expect(attendanceEditState(saved, 0, { max: 1, hours: 0 }, now + 86_400_000).canEdit).toBe(true);
  });
  it("lets the owner disable all teacher edits with zero allowed edits", () => {
    expect(attendanceEditState(saved, 0, { max: 0, hours: 1 }, now).canEdit).toBe(false);
  });
});
