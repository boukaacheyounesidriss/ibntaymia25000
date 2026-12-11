import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, RefreshCw, Ticket, FileText } from 'lucide-react';
import { getDailyMonitor } from '@/lib/daily-monitor.functions';
import { schoolClock, monitorStatus, attendanceTotals } from '@/lib/daily-monitor';
import { useAuth } from '@/lib/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

export const Route = createFileRoute('/dashboard/daily-monitor')({ component: DailyMonitor, head: () => ({ meta: [ { title:'المتابعة اليومية للإدارة — إداروم' }, { name:'description',content:'متابعة تسجيل الحصص وغياب الأساتذة والتلاميذ في ثانوية تقي الدين ابن تيمية.' }, { property:'og:title',content:'المتابعة اليومية للإدارة — إداروم' }, { property:'og:description',content:'متابعة اليوم الدراسي والحصص التي تنتظر تسجيل الحضور.' }, { property:'og:type',content:'website' }, { name:'twitter:card',content:'summary' }, { name:'robots',content:'noindex' } ] }) });
function DailyMonitor() {
  const {t} = useTranslation();
  const {user}=useAuth();
  const fetchDaily = useServerFn(getDailyMonitor);
  const [date,setDate]=useState(() => schoolClock().date);
  const [filter,setFilter]=useState('all');
  const [search,setSearch]=useState('');
  const query=useQuery({queryKey:['daily-monitor',user?.id,date],enabled:!!user && !!date,meta:{persist:false},refetchInterval:30_000,queryFn:()=>fetchDaily({data:{date}})});
  const data=query.data;
  const rows=(data?.slots??[]).map(slot=>({...slot,status:monitorStatus(slot,data?.sessions??[],data?.absences??[],data?.decisions??[],date)})).sort((a,b)=>a.start_time.localeCompare(b.start_time));
  const total=attendanceTotals(data?.records??[]);
  const recorded=rows.filter(r=>r.status==='recorded').length;
  const expected=rows.filter(r=>r.status!=='cancelled').length;
  const teacherName=(id:string|null)=>data?.teachers.find(teacher=>teacher.id===id)?.full_name??t('monitor.unassigned');
  const shown=rows.filter(r=>(filter==='all'||r.status===filter)&&[r.classes?.name,r.subject,teacherName(r.teacher_id)].join(' ').toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="flex items-center gap-2 text-2xl font-bold"><Activity className="size-6 text-primary"/>{t('monitor.title')}</h1><p className="mt-1 text-sm text-muted-foreground">{t('monitor.subtitle')}</p></div><Button variant="outline" disabled={query.isFetching} onClick={()=>void query.refetch()}><RefreshCw className={`size-4 ${query.isFetching?'animate-spin':''}`}/>{t('monitor.refresh')}</Button></div>
    <div className="flex flex-wrap items-end gap-3"><label className="text-sm">{t('monitor.date')}<Input aria-label={t('monitor.date')} type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><Button asChild variant="outline"><Link to="/dashboard/absence-report"><FileText className="size-4"/>{t('monitor.absenceReport')}</Link></Button><Button asChild variant="outline"><Link to="/dashboard/entry-permits"><Ticket className="size-4"/>{t('monitor.permits')}</Link></Button><Button asChild variant="outline"><Link to="/dashboard/free-periods">{t('monitor.freePeriods')}</Link></Button><Button asChild variant="outline"><Link to="/dashboard/official-documents">{t('monitor.documents')}</Link></Button></div>
    {query.isPending&&<p role="status">{t('monitor.loading')}</p>}
    {query.isError&&<div role="alert" className="border border-destructive p-4"><p>{t('monitor.error')}</p><Button variant="outline" onClick={()=>void query.refetch()}>{t('monitor.refresh')}</Button></div>}
    {data&&<>
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">{[[t('monitor.recorded'),`${recorded} / ${expected}`],[t('monitor.overdue'),rows.filter(r=>r.status==='overdue'||r.status==='partial').length],[t('monitor.absentStudents'),total.absent],[t('monitor.lateStudents'),total.late],[t('monitor.absentTeachers'),new Set(data.absences.map(a=>a.teacher_id)).size]].map(([label,value])=><div key={label} className="rounded-md border border-border bg-card p-4"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-2 text-2xl font-bold tabular-nums">{value}</dd></div>)}</dl>
    <div className="space-y-2"><progress aria-label={t('monitor.recorded')} max={Math.max(1,expected)} value={recorded} className="h-2 w-full accent-primary"/><p className="text-sm text-muted-foreground">{t('monitor.updated')}: {new Date(data.fetchedAt).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})} · {t('monitor.permits')}: {data.permits}</p></div>
    <div className="flex flex-wrap gap-3"><Input className="max-w-sm" aria-label={t('monitor.search')} placeholder={t('monitor.search')} value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label={t('monitor.filter')} className="h-10 max-w-full rounded-md border border-input bg-background px-3 text-sm" value={filter} onChange={e=>setFilter(e.target.value)}>{['all','overdue','partial','recorded','pending','upcoming','uncovered','cancelled'].map(status=><option key={status} value={status}>{t(`monitor.status.${status}`)}</option>)}</select></div>
    {shown.length===0&&<p className="py-8 text-center text-muted-foreground">{t('monitor.empty')}</p>}
    <div className="divide-y divide-border border-y border-border">{shown.map(row=>{const decision=data.decisions.find(d=>d.slot_id===row.id);return <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0 space-y-1"><p className="font-semibold">{row.classes?.name??'—'} · {row.subject} {row.group_label!=='all'&&<span className="text-sm">({row.group_label.toUpperCase()})</span>}</p><p className="text-sm text-muted-foreground"><span dir="ltr">{row.start_time.slice(0,5)}–{row.end_time.slice(0,5)}</span> · {teacherName(row.teacher_id)}</p>{decision?.decision==='substitute'&&<p className="text-sm">{t('monitor.substitute')}: {teacherName(decision.substitute_teacher_id)}</p>}</div><Badge variant={['overdue','uncovered','partial'].includes(row.status)?'destructive':'secondary'} className="whitespace-normal">{t(`monitor.status.${row.status}`)}</Badge></div>})}</div>
    {data.sessions.some(s=>!s.slot_id)&&<p className="text-sm text-muted-foreground">{t('monitor.unlinked',{count:data.sessions.filter(s=>!s.slot_id).length})}</p>}
    </>}
  </div>;
}
