CREATE OR REPLACE FUNCTION public.evidence_is_attached(_path text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM absence_justifications j WHERE j.attachments @> jsonb_build_array(jsonb_build_object('path',_path))) $$;
REVOKE EXECUTE ON FUNCTION public.evidence_is_attached(text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.evidence_is_attached(text) TO authenticated,service_role;
DROP POLICY IF EXISTS "justif files delete" ON storage.objects;
CREATE POLICY "justif files delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='justification-files' AND owner_id=(select auth.uid())::text AND NOT public.evidence_is_attached(name));
CREATE POLICY "digital permit private events" ON realtime.messages FOR SELECT TO authenticated USING ((select realtime.topic())='digital-permits:'||(select auth.uid())::text);
CREATE OR REPLACE FUNCTION public.notify_digital_permit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE st public.students%ROWTYPE; uid uuid;
BEGIN
SELECT * INTO st FROM public.students WHERE id=NEW.student_id;
FOR uid IN SELECT st.user_id WHERE st.user_id IS NOT NULL UNION SELECT ps.parent_user_id FROM public.parent_student ps WHERE ps.student_id=NEW.student_id UNION SELECT cr.user_id FROM public.class_representatives cr WHERE cr.class_id=st.class_id UNION SELECT ct.teacher_id FROM public.class_teachers ct WHERE ct.class_id=st.class_id LOOP
PERFORM realtime.send('{}'::jsonb,'changed','digital-permits:'||uid::text,true);
END LOOP;
INSERT INTO public.notifications(recipient_id,title,body,channel,status,related_student_id,created_by)
SELECT DISTINCT recipient,'تصريح دخول رقمي','تصريح رقم '||NEW.daily_no::text||' للتلميذ '||st.full_name||' — '||NEW.permit_date::text,'inapp','sent',NEW.student_id,NEW.issued_by
FROM (SELECT st.user_id recipient WHERE st.user_id IS NOT NULL UNION SELECT parent_user_id FROM public.parent_student WHERE student_id=NEW.student_id UNION SELECT user_id FROM public.class_representatives WHERE class_id=st.class_id UNION SELECT teacher_id FROM public.schedule_slots WHERE class_id=st.class_id AND is_active AND weekday=extract(dow FROM NEW.entry_time AT TIME ZONE 'Africa/Algiers')::int AND (NEW.entry_time AT TIME ZONE 'Africa/Algiers')::time BETWEEN start_time AND end_time AND teacher_id IS NOT NULL) q;
RETURN NEW;
END $$;
CREATE TRIGGER notify_digital_permit AFTER INSERT ON public.entry_permits FOR EACH ROW EXECUTE FUNCTION public.notify_digital_permit();