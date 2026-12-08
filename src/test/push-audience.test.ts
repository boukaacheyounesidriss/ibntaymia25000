import { describe, expect, it } from "vitest";
import { broadcastSchema, isStaleTokenError, uniqueUserIds } from "@/lib/push-audience";

describe("push audience", () => {
  it("dedupes recipients so nobody gets the same notification twice", () => {
    expect(uniqueUserIds(["a", "b", "a", null, ""])).toEqual(["a", "b"]);
  });
  it("accepts broadcasts to everyone, roles or classes", () => {
    expect(broadcastSchema.safeParse({ title: "اجتماع", body: "غداً", audience: { kind: "all" } }).success).toBe(true);
    expect(broadcastSchema.safeParse({ title: "اجتماع", body: "غداً", audience: { kind: "roles", roles: ["teacher"] } }).success).toBe(true);
  });
  it("rejects external links and empty audiences", () => {
    expect(broadcastSchema.safeParse({ title: "x", body: "y", path: "//evil.com", audience: { kind: "all" } }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "x", body: "y", audience: { kind: "roles", roles: [] } }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "x", body: "y", path: "/\\evil.com", audience: { kind: "all" } }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "x", body: "y", audience: { kind: "classes", classIds: [], include: ["parents"] } }).success).toBe(false);
  });
  it("drops only unregistered device tokens", () => {
    expect(isStaleTokenError(404, "")).toBe(true);
    expect(isStaleTokenError(400, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}')).toBe(true);
    expect(isStaleTokenError(500, "boom")).toBe(false);
  });
});
