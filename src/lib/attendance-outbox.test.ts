import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mock.rpc, auth: { getSession: mock.getSession } } }));
import { flushAttendanceOutbox, queueAttendance, readOutbox, type QueuedAttendance } from "./attendance-outbox";
const item = (user = "teacher-1"): Omit<QueuedAttendance, "id" | "queued_at"> => ({
  user_id: user, label: "Class A",
  session: { class_id: "class-a", teacher_id: user, session_date: "2026-11-29", period: "1", subject: "Maths", slot_id: "slot-a", session_type: "regular", group_scope: "all", note: null },
  marks: [{ student_id: "student-a", status: "absent" }, { student_id: "student-b", status: "present" }],
});
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks();
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  vi.stubGlobal("crypto", { randomUUID: () => `receipt-${Math.random()}` });
  mock.getSession.mockResolvedValue({ data: { session: { user: { id: "teacher-1" } } } });
  mock.rpc.mockResolvedValue({ data: "receipt", error: null });
});
describe("offline teacher attendance", () => {
  it("keeps marks on the phone offline and automatically uploads them when online", async () => {
    Object.defineProperty(navigator, "onLine", { value: false });
    const queued = queueAttendance(item());
    expect(await flushAttendanceOutbox()).toBe(0);
    expect(readOutbox()[0]?.marks[0]?.status).toBe("absent");
    expect(mock.rpc).not.toHaveBeenCalled();
    Object.defineProperty(navigator, "onLine", { value: true });
    expect(await flushAttendanceOutbox()).toBe(1);
    expect(mock.rpc).toHaveBeenCalledWith("submit_teacher_attendance", { _id: queued.id, _session: queued.session, _marks: queued.marks });
    expect(readOutbox()).toEqual([]);
  });
  it("reuses exactly the same receipt after a lost response, preventing duplicate classes", async () => {
    const queued = queueAttendance(item());
    mock.rpc.mockResolvedValueOnce({ error: { message: "Failed to fetch" } });
    expect(await flushAttendanceOutbox()).toBe(0);
    expect(readOutbox()[0]?.id).toBe(queued.id);
    expect(await flushAttendanceOutbox()).toBe(1);
    expect(mock.rpc.mock.calls[0]?.[1]).toEqual(mock.rpc.mock.calls[1]?.[1]);
  });
  it("never sends another account's pending attendance", async () => {
    queueAttendance(item("teacher-2"));
    expect(await flushAttendanceOutbox()).toBe(0);
    expect(mock.rpc).not.toHaveBeenCalled();
    expect(readOutbox()).toHaveLength(1);
  });
  it("keeps rejected attendance and shows the actual permission error instead of losing it", async () => {
    queueAttendance(item());
    mock.rpc.mockResolvedValue({ error: { code: "42501", message: "PERM_DENIED" } });
    expect(await flushAttendanceOutbox()).toBe(0);
    expect(readOutbox()[0]?.error).toBe("PERM_DENIED");
  });
});
