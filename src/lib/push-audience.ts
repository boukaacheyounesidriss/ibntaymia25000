import { z } from "zod";

export const ROLE_OPTIONS = [
  "admin", "director", "supervisor", "digital_advisor", "teacher",
  "student", "parent", "gate_monitor", "class_rep", "class_rep_deputy", "developer",
] as const;

export const audienceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("all") }),
  z.object({ kind: z.literal("roles"), roles: z.array(z.enum(ROLE_OPTIONS)).min(1).max(11) }),
  z.object({
    kind: z.literal("classes"),
    classIds: z.array(z.string().uuid()).min(1).max(100),
    include: z.array(z.enum(["students", "parents", "teachers"])).min(1).max(3),
  }),
]);
export type Audience = z.infer<typeof audienceSchema>;

export const broadcastSchema = z.object({
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(500),
  path: z.enum(["/dashboard", "/dashboard/inbox", "/dashboard/calendar"]).optional(),
  audience: audienceSchema,
});

/** Unique, non-empty user ids. */
export function uniqueUserIds(ids: Array<string | null | undefined>): string[] {
  return [...new Set(ids.filter((x): x is string => typeof x === "string" && x.length > 0))];
}

/** FCM token errors that mean the token must be dropped instead of retried. */
export function isStaleTokenError(status: number, body: string): boolean {
  if (status === 404) return true;
  return status === 400 && /UNREGISTERED|registration token is not a valid|INVALID_ARGUMENT/i.test(body);
}
