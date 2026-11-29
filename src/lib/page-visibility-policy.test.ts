import { describe, expect, it } from "vitest";
import { pageIsHidden, type VisibilityRule } from "./page-visibility-policy";
import { canAccess } from "./nav-config";
const page = "/dashboard/attendance";
const rule = (target_type: string, target: string, hidden: boolean): VisibilityRule => ({ page, target_type, target, hidden });
describe("owner page visibility controls", () => {
  it("hides a page for everyone", () => {
    expect(pageIsHidden(page, [rule("all", "", true)], "teacher-1", ["teacher"], false)).toBe(true);
  });
  it("targets the selected role without hiding the page for another role", () => {
    expect(pageIsHidden(page, [rule("role", "teacher", true)], "teacher-1", ["teacher"], false)).toBe(true);
    expect(pageIsHidden(page, [rule("role", "teacher", true)], "supervisor-1", ["supervisor"], false)).toBe(false);
  });
  it("targets one person and allows an explicit person exception to a role rule", () => {
    const rules = [rule("role", "teacher", true), rule("user", "teacher-1", false)];
    expect(pageIsHidden(page, rules, "teacher-1", ["teacher"], false)).toBe(false);
    expect(pageIsHidden(page, rules, "teacher-2", ["teacher"], false)).toBe(true);
  });
  it("never locks the owner out or removes the safe dashboard destination", () => {
    expect(pageIsHidden(page, [rule("all", "", true)], "owner", [], true)).toBe(false);
    expect(pageIsHidden("/dashboard", [{ ...rule("all", "", true), page: "/dashboard" }], "teacher-1", [], false)).toBe(false);
  });
  it("showing a page does not grant a teacher owner-only permission management", () => {
    expect(canAccess("/dashboard/permissions", ["teacher"], "teacher-1")).toBe(false);
    expect(canAccess("/dashboard/my-sessions", ["teacher"], "teacher-1")).toBe(true);
    expect(canAccess("/dashboard/my-sessions", ["student"], "student-1")).toBe(false);
  });
});
