/** All school-day comparisons use the institution's Algeria time zone. */
export function schoolClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const part = (name: string) => parts.find(p => p.type === name)?.value ?? '';
  return { date: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` };
}
export function weekdayFor(date: string) { return new Date(`${date}T12:00:00+01:00`).getUTCDay(); }
export type MonitorSlot = { id: string; class_id: string; teacher_id: string | null; subject: string; start_time: string; end_time: string; group_label: string; classes: { name: string } | null };
export type MonitorSession = { id: string; slot_id: string | null; group_scope: string };
export type MonitorAbsence = { teacher_id: string; slot_ids: string[] | null };
export type MonitorDecision = { slot_id: string; decision: string; substitute_teacher_id: string | null };
export type MonitorStatus = 'recorded' | 'partial' | 'overdue' | 'pending' | 'upcoming' | 'uncovered' | 'cancelled';
export function slotRecorded(slot: MonitorSlot, sessions: MonitorSession[]) {
  const scopes = sessions.filter(s => s.slot_id === slot.id).map(s => s.group_scope);
  if (scopes.includes('all') || scopes.includes('merged')) return true;
  if (slot.group_label === 'g1' || slot.group_label === 'g2') return scopes.includes(slot.group_label);
  return scopes.includes('g1') && scopes.includes('g2');
}
export function monitorStatus(slot: MonitorSlot, sessions: MonitorSession[], absences: MonitorAbsence[], decisions: MonitorDecision[], date: string, now = schoolClock()): MonitorStatus {
  if (slotRecorded(slot, sessions)) return 'recorded';
  const decision = decisions.find(d => d.slot_id === slot.id);
  if (decision && ['dismissed', 'study_room'].includes(decision.decision)) return 'cancelled';
  const absent = absences.some(a => a.teacher_id === slot.teacher_id && (!a.slot_ids?.length || a.slot_ids.includes(slot.id)));
  if ((!slot.teacher_id || absent) && !(decision?.decision === 'substitute' && decision.substitute_teacher_id)) return 'uncovered';
  if (sessions.some(s => s.slot_id === slot.id)) return 'partial';
  if (date > now.date || (date === now.date && slot.start_time.slice(0, 5) > now.time)) return 'upcoming';
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return date < now.date || minutes(now.time) - minutes(slot.start_time) >= 15 ? 'overdue' : 'pending';
}
export function attendanceTotals(records: { student_id: string; status: string }[]) {
  return { absent: new Set(records.filter(r => r.status === 'absent').map(r => r.student_id)).size, late: new Set(records.filter(r => r.status === 'late').map(r => r.student_id)).size };
}
