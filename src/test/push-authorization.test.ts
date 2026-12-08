import { expect, it, vi } from "vitest";

// Execute the real handler but replace only the RPC builder to expose it to this unit test.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = { middleware: () => builder, inputValidator: () => builder, handler: (handler: unknown) => handler };
    return builder;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => new Request("https://example.org/") }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { sendPushBroadcast } from "@/lib/push.functions";

it("rejects a signed-in non-management user before resolving recipients or sending", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
  const handler = sendPushBroadcast as unknown as (input: unknown) => Promise<unknown>;
  await expect(handler({ data: { title: "اجتماع", body: "غداً", audience: { kind: "all" } }, context: { supabase: { rpc }, userId: "student-id" } })).rejects.toThrow("Forbidden");
  expect(rpc).toHaveBeenCalledWith("is_management", { _uid: "student-id" });
});