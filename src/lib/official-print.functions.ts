import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { requireDailyManagement } from './daily-monitor.functions';
export const getOfficialRoster = createServerFn({method:'POST'})
.middleware([requireSupabaseAuth])
.inputValidator((input:unknown)=>z.object({classId:z.string().uuid()}).parse(input))
.handler(async({context,data})=>{
  await requireDailyManagement(context.supabase,context.userId);
  const students: {id:string;full_name:string;subgroup:string|null;guardian_name:string|null}[]=[];
  for(let start=0;;start+=1000){
    const result=await context.supabase.from('students').select('id,full_name,subgroup,guardian_name').eq('class_id',data.classId).neq('enrollment_status','struck_off').order('full_name').order('id').range(start,start+999);
    if(result.error) throw new Error('تعذر قراءة قائمة القسم.');
    students.push(...(result.data??[]));
    if(!result.data||result.data.length<1000) return students;
  }
});
