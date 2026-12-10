import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { broadcastSchema } from "./push-audience";

export const registerPushToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ token: z.string().min(20).max(4096), userAgent: z.string().max(300).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_tokens").upsert(
      { token: data.token, user_id: context.userId, user_agent: data.userAgent ?? null, last_seen_at: new Date().toISOString() },
      { onConflict: "token" },
    );
    if (error) throw new Error("Could not save device");
    return { ok: true };
  });

export const sendPushBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => broadcastSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("is_management", { _uid: context.userId });
    if (allowed !== true) throw new Error("Forbidden");
    const lovableKey = process.env["LOVABLE_API_KEY"];
    const connKey = process.env["FIREBASE_MESSAGING_API_KEY"];
    if (!lovableKey || !connKey) throw new Error("Push service is not configured");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveAudience, sendToTokens } = await import("./push.server");
    const userIds = await resolveAudience(supabaseAdmin, data.audience);
    const tokens: Array<{ id: string; token: string }> = [];
    for (let i = 0; i < userIds.length; i += 200) {
      for (let from = 0; ; from += 1000) {
        const { data: rows, error } = await supabaseAdmin.from("push_tokens").select("id,token").in("user_id", userIds.slice(i, i + 200)).order("id").range(from, from + 999);
        if (error) throw error;
        tokens.push(...(rows ?? []));
        if (!rows || rows.length < 1000) break;
      }
    }
    const origin = new URL(getRequest().url).origin;
    const link = `${origin}${data.path ?? "/dashboard"}`;
    const { data: receipt, error: receiptError } = await supabaseAdmin.from("push_broadcasts").insert({
      sender_id: context.userId, title: data.title, body: data.body, link: data.path ?? "/dashboard",
      audience: data.audience, recipients: userIds.length, devices: tokens.length,
    }).select("id").single();
    if (receiptError || !receipt) throw new Error("Could not record broadcast");
    for (let i = 0; i < userIds.length; i += 500) {
      const { error: inboxError } = await supabaseAdmin.from("notifications").insert(
        userIds.slice(i, i + 500).map(id => ({ recipient_id: id, title: data.title, body: data.body, channel: "inapp", status: "sent", created_by: context.userId })),
      );
      if (inboxError) throw new Error("Could not save inbox copies");
    }
    const result = tokens.length ? await sendToTokens(supabaseAdmin, tokens, { title: data.title, body: data.body, link }, { lovableKey, connKey }) : { delivered: 0, failed: 0 };
    const { error: updateError } = await supabaseAdmin.from("push_broadcasts").update(result).eq("id", receipt.id);
    if (updateError) throw new Error("Could not record delivery result");
    return { recipients: userIds.length, devices: tokens.length, ...result };
  });
