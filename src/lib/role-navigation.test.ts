import { describe, expect, it } from "vitest";
import { canAccess, defaultLandingFor } from "./nav-config";

describe("owner-only permissions page", () => {
  it("blocks non-owner administrators and developers even at a manually typed URL", () => {
    expect(canAccess("/dashboard/permissions", ["admin", "developer"], "another-user")).toBe(false);
    expect(canAccess("/dashboard/permissions/", ["student"], "another-user")).toBe(false);
    expect(canAccess("/dashboard/permissions", ["admin"], "178bd57a-486c-46a5-b395-4199bde4b4f3")).toBe(true);
  });
});

describe("digital advisor navigation", () => {
  it("can reach supervisor operations with the actual assigned role", () => {
    expect(canAccess("/dashboard/absence-report", ["digital_advisor"])).toBe(true);
    expect(canAccess("/dashboard/claim-codes", ["digital_advisor"])).toBe(true);
    expect(defaultLandingFor(["digital_advisor"])).toBe("/dashboard/supervisor");
  });
  it("does not gain owner role management or raw technical access", () => {
    expect(canAccess("/dashboard/permissions", ["digital_advisor"], "another-user")).toBe(false);
    expect(canAccess("/dashboard/data", ["digital_advisor"])).toBe(false);
  });
});

describe("digital workflow navigation", () => {
 it("lets students and parents submit documents but not review them", () => { expect(canAccess("/dashboard/justifications", ["student"])).toBe(true); expect(canAccess("/dashboard/justifications", ["parent"])).toBe(true); expect(canAccess("/dashboard/justification-review", ["parent"])).toBe(false); expect(canAccess("/dashboard/justification-review", ["student"])).toBe(false); });
 it("lets the class representative view permits without reviewing documents", () => { expect(canAccess("/dashboard/my-permits", ["class_rep"])).toBe(true); expect(canAccess("/dashboard/justification-review", ["class_rep"])).toBe(false); });
 it("allows supervisors to review without gaining the owner audit page", () => { expect(canAccess("/dashboard/justification-review", ["supervisor"])).toBe(true); expect(canAccess("/dashboard/activity", ["supervisor"], "another-user")).toBe(false); });
});

 describe("daily administration pages", () => {
  it("allows supervisors to monitor and print", () => { expect(canAccess("/dashboard/daily-monitor", ["supervisor"])).toBe(true); expect(canAccess("/dashboard/official-documents", ["digital_advisor"])).toBe(true); });
  it("does not give students or parents access to school-wide monitoring", () => { expect(canAccess("/dashboard/daily-monitor", ["student"])).toBe(false); expect(canAccess("/dashboard/official-documents", ["parent"])).toBe(false); });
 });
