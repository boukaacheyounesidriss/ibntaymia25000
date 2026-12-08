import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { resolveAudience, sendToTokens } from "@/lib/push.server";

afterEach(() => vi.unstubAllGlobals());

describe("push sending", () => {
  it("keeps outbound concurrency at six and sends to each selected device once", async () => {
    let active = 0;
    let maximum = 0;
    const seen: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init: RequestInit) => {
      active++;
      maximum = Math.max(maximum, active);
      const payload = JSON.parse(String(init.body)) as { message: { token: string } };
      seen.push(payload.message.token);
      await new Promise(resolve => setTimeout(resolve, 1));
      active--;
      return new Response("{}", { status: 200 });
    }));
    const tokens = Array.from({ length: 13 }, (_, i) => ({ id: String(i), token: `fake-device-${i}` }));
    const result = await sendToTokens({} as SupabaseClient<Database>, tokens, { title: "اجتماع", body: "غداً", link: "https://example.org/dashboard" }, { lovableKey: "test", connKey: "test" });
    expect(maximum).toBe(6);
    expect(seen).toHaveLength(13);
    expect(new Set(seen).size).toBe(13);
    expect(result).toEqual({ delivered: 13, failed: 0 });
  });

  it("includes all account categories without requiring a built-in role", async () => {
    const from = vi.fn(() => ({ select: () => ({ order: () => ({ range: async () => ({ data: [{ id: "parent" }, { id: "teacher" }, { id: "student" }, { id: "staff" }, { id: "custom-role-only" }], error: null }) }) }) }));
    const ids = await resolveAudience({ from } as unknown as SupabaseClient<Database>, { kind: "all" });
    expect(from).toHaveBeenCalledWith("profiles");
    expect(ids).toEqual(["parent", "teacher", "student", "staff", "custom-role-only"]);
  });
});