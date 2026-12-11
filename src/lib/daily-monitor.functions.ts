import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { weekdayFor } from './daily-monitor';

export const dailyDateSchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => { const date = new Date(`${value}T12:00:00Z`); return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value; }) });
export async function requireDailyManagement(db: { rpc: (name: 'is_management', input: { _uid: string }) => PromiseLike<{ data: unknown; error: unknown }> }, userId: string) {
  const { data, error } = await db.rpc('is_management', { _uid: userId });
  if (error || data !== true) throw new Error('هذه الصفحة مخصصة لإدارة المؤسسة.');
}
async function pages<T>(read: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await read(start, start + 999);
    if (error) throw new Error('تعذر تحميل المتابعة اليومية.');
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}
export const getDailyMonitor = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => dailyDateSchema.parse(input))
  .handler(async ({ context, data }) => {
    const db = context.supabase;
    await requireDailyManagement(db, context.userId);
    const [slots, sessions, records, absences, decisions, teachers, permits] = await Promise.all([
      pages((a,b) => db.from('schedule_slots').select('id,class_id,teacher_id,subject,start_time,end_time,group_label,classes(name)').eq('weekday', weekdayFor(data.date)).eq('is_active',true).order('id').range(a,b)),
      pages((a,b) => db.from('attendance_sessions').select('id,slot_id,group_scope').eq('session_date',data.date).order('id').range(a,b)),
      pages((a,b) => db.from('attendance_records').select('student_id,status,attendance_sessions!inner(session_date)').eq('attendance_sessions.session_date',data.date).in('status',['absent','late']).order('id').range(a,b)),
      pages((a,b) => db.from('teacher_absences').select('teacher_id,slot_ids').eq('absence_date',data.date).order('id').range(a,b)),
      pages((a,b) => db.from('free_period_decisions').select('slot_id,decision,substitute_teacher_id').eq('decision_date',data.date).order('id').range(a,b)),
      db.rpc('list_teachers'),
      db.from('entry_permits').select('id',{ count:'exact',head:true }).eq('permit_date',data.date),
    ]);
    if (teachers.error || permits.error) throw new Error('تعذر تحميل المتابعة اليومية.');
    return { slots, sessions, records: records.map(r => ({student_id:r.student_id,status:r.status})), absences, decisions, teachers: teachers.data ?? [], permits: permits.count ?? 0, fetchedAt: new Date().toISOString() };
  });
