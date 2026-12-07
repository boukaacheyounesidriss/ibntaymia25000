import type { SupabaseClient } from "@supabase/supabase-js";
import { isStaleTokenError, uniqueUserIds, type Audience } from "./push-audience";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";
const PAGE = 1000;

async function pageAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await fetchPage(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = SupabaseClient<any>;

export async function resolveAudience(admin: Admin, a: Audience): Promise<string[]> {
  if (a.kind === "all") {
    const rows = await pageAll<{ user_id: string }>((f, t) => admin.from("user_roles").select("user_id").range(f, t));
    return uniqueUserIds(rows.map((r) => r.user_id));
  }
  if (a.kind === "roles") {
    const rows = await pageAll<{ user_id: string }>((f, t) =>
      admin.from("user_roles").select("user_id").in("role", a.roles).range(f, t));
    return uniqueUserIds(rows.map((r) => r.user_id));
  }
  const ids: Array<string | null> = [];
  if (a.include.includes("students") || a.include.includes("parents")) {
    const students = await pageAll<{ id: string; user_id: string | null }>((f, t) =>
      admin.from("students").select("id,user_id").in("class_id", a.classIds).range(f, t));
    if (a.include.includes("students")) ids.push(...students.map((s) => s.user_id));
    if (a.include.includes("parents") && students.length) {
      const sids = students.map((s) => s.id);
      for (let i = 0; i < sids.length; i += 200) {
        const { data, error } = await admin.from("parent_student").select("parent_user_id").in("student_id", sids.slice(i, i + 200));
        if (error) throw error;
        ids.push(...(data ?? []).map((p: { parent_user_id: string | null }) => p.parent_user_id));
      }
    }
  }
  if (a.include.includes("teachers")) {
    const { data, error } = await admin.from("class_teachers").select("teacher_id").in("class_id", a.classIds);
    if (error) throw error;
    ids.push(...(data ?? []).map((r: { teacher_id: string | null }) => r.teacher_id));
  }
  return uniqueUserIds(ids);
}

export async function sendToTokens(
  admin: Admin,
  tokens: Array<{ id: string; token: string }>,
  msg: { title: string; body: string; link: string },
): Promise<{ delivered: number; failed: number }> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connKey = process.env["FIREBASE_MESSAGING_API_KEY"];
  if (!lovableKey || !connKey) throw new Error("Push service is not configured");
  let delivered = 0;
  let failed = 0;
  const stale: string[] = [];
  for (let i = 0; i < tokens.length; i += 25) {
    await Promise.all(tokens.slice(i, i + 25).map(async (t) => {
      const res = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: {
            token: t.token,
            notification: { title: msg.title, body: msg.body },
            data: { link: msg.link },
            webpush: { fcm_options: { link: msg.link }, notification: { icon: "/icon-192.png", badge: "/icon-192.png", dir: "auto" } },
          },
        }),
      }).catch(() => null);
      if (res?.ok) { delivered++; return; }
      failed++;
      if (res) {
        const text = await res.text();
        if (isStaleTokenError(res.status, text)) stale.push(t.id);
        else console.error(`FCM send failed [${res.status}]: ${text}`);
      }
    }));
  }
  if (stale.length) await admin.from("push_tokens").delete().in("id", stale);
  return { delivered, failed };
}
