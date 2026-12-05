import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Camera, Upload, Send, X, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { friendlyError } from "@/lib/friendly-error";
import { JUSTIFICATION_BUCKET, canReview, evidenceMime, reviewNeedsNote, type ReviewDecision, type EvidenceFile } from "@/lib/digital-justifications";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { JustificationFiles } from "@/components/JustificationFiles";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function JustificationsPortal({ management = false }: { management?: boolean }) {
 const { user }=useAuth(); const { t }=useTranslation(); const qc=useQueryClient();
 const [studentId,setStudentId]=useState(""); const [date,setDate]=useState(""); const [reason,setReason]=useState(""); const [accepted,setAccepted]=useState(false); const [files,setFiles]=useState<File[]>([]); const [picked,setPicked]=useState<string[]>([]); const [busy,setBusy]=useState(false);
 const [note,setNote]=useState<Record<string,string>>({}); const [reviewBusy,setReviewBusy]=useState<string | null>(null); const [status,setStatus]=useState("all");
 const uploadRef=useRef<HTMLInputElement>(null); const cameraRef=useRef<HTMLInputElement>(null); const receipt=useRef<string | null>(null);
 const [rulesDraft,setRulesDraft]=useState<string | null>(null); const [hours,setHours]=useState<number | null>(null); const [maxFiles,setMaxFiles]=useState<number | null>(null); const [savingRules,setSavingRules]=useState(false);
 const settings=useQuery({queryKey:["justification-settings",user?.id],enabled:!!user,queryFn:async()=>{const {data,error}=await supabase.from("justification_settings").select("rules,original_due_hours,max_files").eq("id",true).single(); if(error)throw error;return data;}});
 const students=useQuery({queryKey:["justification-students",user?.id],enabled:!!user&&!management,queryFn:async()=>{
  if(!user)return [];
  const [self,links]=await Promise.all([supabase.from("students").select("id,full_name").eq("user_id",user.id),supabase.from("parent_student").select("student_id").eq("parent_user_id",user.id)]);
  if(self.error)throw self.error;if(links.error)throw links.error;
  const ids=links.data.map(r=>r.student_id);const kids=ids.length?await supabase.from("students").select("id,full_name").in("id",ids):{data:[],error:null};if(kids.error)throw kids.error;
  return [...new Map([...(self.data??[]),...(kids.data??[])].map(s=>[s.id,s])).values()];
 }});
 const chosen=studentId || students.data?.[0]?.id || "";
 const records=useQuery({queryKey:["justification-records",user?.id,chosen,date],enabled:!!chosen&&!management,queryFn:async()=>{
  let query=supabase.from("attendance_records").select("id,status,attendance_sessions!inner(session_date,period,subject)").eq("student_id",chosen).is("justified_at",null).in("status",["absent","late"]).order("created_at",{ascending:false}).limit(200);
  if(date)query=query.eq("attendance_sessions.session_date",date);
  const {data,error}=await query;if(error)throw error;return data??[];
 }});
 const requests=useQuery({queryKey:["digital-justifications",user?.id,management,chosen],enabled:!!user&&(management||!!chosen),meta:{persist:false},refetchInterval:30_000,queryFn:async()=>{
  let query=supabase.from("absence_justifications").select("id,student_id,absence_date,reason,status,review_note,reviewed_at,submitted_by,submitter_relation,original_due_at,created_at,attachments,record_ids,students(full_name,classes(name))").order("created_at",{ascending:false}).limit(200);
  if(!management)query=query.eq("student_id",chosen);
  const {data,error}=await query;if(error)throw error;return data??[];
 }});
 const refresh=async()=>{await Promise.all([qc.invalidateQueries({queryKey:["digital-justifications"]}),qc.invalidateQueries({queryKey:["justification-records"]}),qc.invalidateQueries({queryKey:["child-justif"]}),qc.invalidateQueries({queryKey:["my-justif"]}),qc.invalidateQueries({queryKey:["absence-report"]}),qc.invalidateQueries({queryKey:["qa-blocked"]}),qc.invalidateQueries({queryKey:["kiosk-blocked"]})]);};
 const addFiles=(list:FileList|null)=>{if(!list)return; const selected=Array.from(list); if(selected.some(f=>!evidenceMime(f)))return toast.error(t("digital.bad_type"));if(selected.some(f=>f.size>50*1024*1024))return toast.error(t("digital.file_too_large"));if(files.length+selected.length>(settings.data?.max_files??5))return toast.error(t("digital.max_files",{count:settings.data?.max_files??5}));setFiles([...files,...selected]);};
 const send=async()=>{
  if(!user||!chosen||!accepted||reason.trim().length<5||(!date&&!picked.length)||!settings.data)return;
  if(!navigator.onLine)return toast.error(t("digital.needs_connection"));
  setBusy(true);const id=receipt.current??crypto.randomUUID();receipt.current=id;
  try{
   // Re-read the durable receipt first: an interrupted response must not duplicate a request.
   const old=await supabase.from("absence_justifications").select("id").eq("id",id).maybeSingle();if(old.error)throw old.error;
   if(!old.data){
    const attachments:EvidenceFile[]=[];
    for(let i=0;i<files.length;i++){const file=files[i];if(!file)continue;const type=evidenceMime(file);if(!type)throw new Error(t("digital.bad_type"));const ext=file.name.split(".").pop()?.toLowerCase()??"file";const path=`${chosen}/${id}/${i}.${ext}`;
     const upload=await supabase.storage.from(JUSTIFICATION_BUCKET).upload(path,file,{contentType:type,upsert:false});
     if(upload.error&&upload.error.statusCode!=="409")throw upload.error;
     attachments.push({path,name:file.name,type,size:file.size});
    }
    const {error}=await supabase.from("absence_justifications").insert({id,student_id:chosen,absence_date:date||null,record_ids:picked,reason:reason.trim(),declaration_accepted:true,attachments});if(error)throw error;
   }
   receipt.current=null;setReason("");setFiles([]);setAccepted(false);setPicked([]);toast.success(t("digital.sent"));await refresh();
  }catch(e){toast.error(friendlyError(e));}finally{setBusy(false);}
 };
 const review=async(id:string,decision:ReviewDecision)=>{
  if(reviewNeedsNote(decision)&&!note[id]?.trim())return toast.error(t("digital.note_required"));
  setReviewBusy(id);try{const {error}=await supabase.rpc("review_justification",{_id:id,_decision:decision,_note:note[id]??""});if(error)throw error;toast.success(t("digital.decision_saved"));await refresh();}catch(e){toast.error(friendlyError(e));}finally{setReviewBusy(null);}
 };
 const saveRules=async()=>{if(!settings.data||!user)return;setSavingRules(true);try{const {error}=await supabase.from("justification_settings").update({rules:rulesDraft??settings.data.rules,original_due_hours:hours??settings.data.original_due_hours,max_files:maxFiles??settings.data.max_files,updated_by:user.id,updated_at:new Date().toISOString()}).eq("id",true);if(error)throw error;await settings.refetch();toast.success(t("digital.rules_saved"));}catch(e){toast.error(friendlyError(e));}finally{setSavingRules(false);}};
 return <div className="mx-auto max-w-4xl space-y-6">
  <h1 className="font-display text-2xl font-bold">{t(management?"digital.review_title":"digital.justifications_title")}</h1>
  {settings.isError&&<p className="text-sm text-destructive">{t("digital.load_failed")} <Button variant="outline" onClick={()=>void settings.refetch()}>{t("digital.retry")}</Button></p>}
  {settings.data&&<section className="space-y-3 border-y py-4"><h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-primary"/>{t("digital.rules_title")}</h2>
   {management?<><Textarea aria-label={t("digital.rules_title")} maxLength={10000} rows={6} value={rulesDraft??settings.data.rules} onChange={e=>setRulesDraft(e.target.value)}/><div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm">{t("digital.original_hours")}<Input type="number" min={1} max={8760} value={hours??settings.data.original_due_hours} onChange={e=>setHours(Number(e.target.value))}/></label><label className="space-y-1 text-sm">{t("digital.file_count")}<Input type="number" min={1} max={20} value={maxFiles??settings.data.max_files} onChange={e=>setMaxFiles(Number(e.target.value))}/></label></div><Button disabled={savingRules} onClick={()=>void saveRules()}>{t("digital.save_rules")}</Button></>:<><p className="whitespace-pre-wrap text-sm leading-relaxed">{settings.data.rules}</p><p className="text-sm text-muted-foreground">{t("digital.original_deadline",{hours:settings.data.original_due_hours})}</p></>}
  </section>}
  {!management&&<section className="space-y-4">
   {(students.isPending)?<p>{t("digital.loading")}</p>:students.isError?<p className="text-destructive">{t("digital.load_failed")}</p>:!students.data?.length?<p className="text-muted-foreground">{t("digital.not_linked")}</p>:<>
    <label className="block text-sm font-medium">{t("digital.student")}<Select value={chosen} disabled={busy||!!receipt.current} onValueChange={v=>{setStudentId(v);setPicked([]);}}><SelectTrigger className="mt-1"><SelectValue/></SelectTrigger><SelectContent>{students.data.map(s=><SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}</SelectContent></Select></label>
    <label className="block text-sm font-medium">{t("digital.absence_date")}<Input className="mt-1" type="date" disabled={busy} value={date} onChange={e=>{setDate(e.target.value);setPicked([]);}}/></label>
    <div className="space-y-2"><h2 className="text-sm font-medium">{t("digital.select_periods")}</h2>{records.isError?<p className="text-destructive">{t("digital.load_failed")}</p>:records.data?.map(r=><label key={r.id} className="flex items-start gap-2 border-b py-2 text-sm"><Checkbox disabled={busy} checked={picked.includes(r.id)} onCheckedChange={v=>setPicked(v===true?[...picked,r.id]:picked.filter(x=>x!==r.id))}/><span>{r.attendance_sessions?.session_date} · {r.attendance_sessions?.period} · {r.attendance_sessions?.subject} · {t(`digital.${r.status}`)}</span></label>)}<p className="text-xs text-muted-foreground">{t("digital.date_scope")}</p></div>
    <label className="block text-sm font-medium">{t("digital.reason")}<Textarea className="mt-1" rows={4} maxLength={5000} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/></label>
    <input ref={uploadRef} type="file" className="hidden" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/webm,application/pdf" multiple onChange={e=>{addFiles(e.target.files);e.target.value="";}}/><input ref={cameraRef} type="file" className="hidden" accept="image/*" capture="environment" onChange={e=>{addFiles(e.target.files);e.target.value="";}}/>
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>uploadRef.current?.click()}><Upload className="h-4 w-4"/>{t("digital.attach")}</Button><Button variant="outline" disabled={busy} onClick={()=>cameraRef.current?.click()}><Camera className="h-4 w-4"/>{t("digital.camera")}</Button></div>
    {files.map((f,i)=><div key={`${f.name}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm"><span className="truncate">{f.name}</span><Button variant="ghost" size="icon" disabled={busy||!!receipt.current} aria-label={t("digital.remove_file")} onClick={()=>setFiles(files.filter((_,j)=>j!==i))}><X className="h-4 w-4"/></Button></div>)}
    <label className="flex items-start gap-2 text-sm"><Checkbox checked={accepted} disabled={busy} onCheckedChange={v=>setAccepted(v===true)}/><span>{t("digital.declaration")}</span></label>
    <Button className="min-h-11 w-full sm:w-auto" disabled={busy||!accepted||reason.trim().length<5||(!date&&!picked.length)||!settings.data||records.isError} onClick={()=>void send()}><Send className="h-4 w-4"/>{t(busy?"digital.sending":"digital.submit")}</Button>
   </>}
  </section>}
  <section className="space-y-3 border-t pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{t("digital.requests")}</h2>{management&&<Select value={status} onValueChange={setStatus}><SelectTrigger className="w-48"><SelectValue/></SelectTrigger><SelectContent>{["all","pending","needs_original","approved","rejected"].map(x=><SelectItem key={x} value={x}>{t(`digital.${x}`)}</SelectItem>)}</SelectContent></Select>}</div>
   {requests.isPending&&<p>{t("digital.loading")}</p>}{requests.isError&&<div className="text-sm text-destructive">{t("digital.load_failed")}<Button variant="outline" onClick={()=>void requests.refetch()}>{t("digital.retry")}</Button></div>}
   {requests.data?.filter(r=>status==="all"||r.status===status).map(r=><article key={r.id} className="space-y-3 rounded-lg border bg-card p-4"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{r.students?.full_name}</h3><span className="text-sm text-muted-foreground">{r.students?.classes?.name} · {r.absence_date}</span><Badge variant={r.status==="rejected"?"destructive":"secondary"}>{t(`digital.${r.status}`)}</Badge></div><p className="whitespace-pre-wrap break-words text-sm">{r.reason}</p><p className="text-xs text-muted-foreground">{t("digital.submitted_as")} {t(`digital.${r.submitter_relation??"legacy"}`)} · {new Date(r.created_at).toLocaleString()} · {t("digital.period_count",{count:r.record_ids.length})}</p>{r.original_due_at&&<p className="text-xs text-muted-foreground">{t("digital.original_by")} {new Date(r.original_due_at).toLocaleString()}</p>}<JustificationFiles value={r.attachments}/>{r.review_note&&<p className="border-s-2 border-primary ps-3 text-sm">{r.review_note}</p>}
    {management&&canReview(r.status)&&<div className="space-y-2"><p className="text-xs text-destructive">{t("digital.review_warning")}</p><Textarea rows={2} aria-label={t("digital.review_note")} maxLength={5000} value={note[r.id]??""} onChange={e=>setNote({...note,[r.id]:e.target.value})}/><div className="flex flex-wrap gap-2">{(["approved","needs_original","rejected"] as const).map(d=><Button key={d} disabled={!!reviewBusy} variant={d==="rejected"?"destructive":d==="approved"?"default":"outline"} onClick={()=>void review(r.id,d)}>{t(`digital.action_${d}`)}</Button>)}</div></div>}
   </article>)}
   {!requests.isPending&&!requests.isError&&requests.data?.length===0&&<p className="text-sm text-muted-foreground">{t("digital.no_requests")}</p>}
  </section>
 </div>;
}
