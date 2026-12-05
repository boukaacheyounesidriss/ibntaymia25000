ALTER TABLE public.absence_justifications DROP CONSTRAINT IF EXISTS absence_justifications_status_check;
ALTER TABLE public.absence_justifications ADD CONSTRAINT absence_justifications_status_check CHECK (status IN ('pending','approved','rejected','needs_original'));
ALTER TABLE public.justification_settings ADD CONSTRAINT justification_settings_limits CHECK (original_due_hours BETWEEN 1 AND 8760 AND max_files BETWEEN 1 AND 20 AND length(rules) BETWEEN 1 AND 10000);
CREATE OR REPLACE FUNCTION public.justification_before_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a jsonb; hrs integer; mx integer;
BEGIN
IF auth.uid() IS NULL OR NOT (is_management(auth.uid()) OR can_act_for_student(NEW.student_id)) THEN RAISE EXCEPTION 'PERM_DENIED' USING ERRCODE='42501'; END IF;
SELECT original_due_hours,max_files INTO hrs,mx FROM justification_settings WHERE id;
NEW.submitted_by:=auth.uid();
NEW.submitter_relation:=CASE WHEN EXISTS(SELECT 1 FROM students WHERE id=NEW.student_id AND user_id=auth.uid()) THEN 'student' WHEN can_act_for_student(NEW.student_id) THEN 'parent' ELSE 'management' END;
NEW.status:='pending'; NEW.reviewed_by:=NULL; NEW.reviewed_at:=NULL; NEW.review_note:=NULL;
IF length(btrim(NEW.reason)) < 5 OR length(NEW.reason)>5000 THEN RAISE EXCEPTION 'اكتب سبباً واضحاً (5 إلى 5000 حرف)'; END IF;
IF jsonb_typeof(NEW.attachments) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_ATTACHMENTS'; END IF;
IF jsonb_array_length(NEW.attachments)>coalesce(mx,5) THEN RAISE EXCEPTION 'عدد الملفات أكبر من المسموح'; END IF;
IF jsonb_array_length(NEW.attachments)>0 AND NOT NEW.declaration_accepted THEN RAISE EXCEPTION 'يجب الإقرار بصحة الوثائق'; END IF;
FOR a IN SELECT value FROM jsonb_array_elements(NEW.attachments) LOOP
 IF jsonb_typeof(a) IS DISTINCT FROM 'object' OR coalesce(a->>'path','') NOT LIKE NEW.student_id::text||'/'||NEW.id::text||'/%' OR (a->>'path') LIKE '%..%' OR coalesce(a->>'name','')='' OR coalesce(a->>'type','') !~ '^(image/|video/|application/pdf$)' OR jsonb_typeof(a->'size') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'INVALID_ATTACHMENT'; END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='justification-files' AND o.name=a->>'path' AND o.owner_id=auth.uid()::text) THEN RAISE EXCEPTION 'الملف غير موجود أو لا يخص مرسل الطلب'; END IF;
END LOOP;
IF NEW.record_id IS NOT NULL AND NOT (NEW.record_id=ANY(NEW.record_ids)) THEN NEW.record_ids:=array_append(NEW.record_ids,NEW.record_id); END IF;
IF EXISTS(SELECT 1 FROM unnest(NEW.record_ids) r WHERE NOT EXISTS(SELECT 1 FROM attendance_records ar WHERE ar.id=r AND ar.student_id=NEW.student_id AND ar.status IN ('absent','late'))) THEN RAISE EXCEPTION 'الغيابات المختارة لا تخص هذا التلميذ'; END IF;
IF cardinality(NEW.record_ids)=0 AND NEW.absence_date IS NULL THEN RAISE EXCEPTION 'حدد يوم الغياب أو الحصص'; END IF;
NEW.original_due_at:=now()+make_interval(hours=>coalesce(hrs,48));
RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.guard_justification_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF coalesce(current_setting('app.justification_review',true),'') <> '1' THEN RAISE EXCEPTION 'المراجعة من زر القرار الرسمي فقط' USING ERRCODE='42501'; END IF;
 IF (to_jsonb(NEW)-ARRAY['status','review_note','reviewed_by','reviewed_at','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','review_note','reviewed_by','reviewed_at','updated_at']) THEN RAISE EXCEPTION 'لا يمكن تعديل مستندات الطلب بعد إرساله'; END IF;
 IF NOT is_management(auth.uid()) THEN RAISE EXCEPTION 'PERM_DENIED' USING ERRCODE='42501'; END IF;
 NEW.reviewed_by:=auth.uid(); NEW.reviewed_at:=now();
 RETURN NEW;
END $$;
CREATE TRIGGER guard_justification_review BEFORE UPDATE ON public.absence_justifications FOR EACH ROW EXECUTE FUNCTION public.guard_justification_review();
CREATE OR REPLACE FUNCTION public.review_justification(_id uuid,_decision text,_note text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j absence_justifications; n integer:=0;
BEGIN
IF NOT is_management(auth.uid()) THEN RAISE EXCEPTION 'PERM_DENIED' USING ERRCODE='42501'; END IF;
IF _decision NOT IN ('approved','rejected','needs_original') OR _decision IS NULL THEN RAISE EXCEPTION 'قرار غير معروف'; END IF;
IF _decision IN ('rejected','needs_original') AND coalesce(btrim(_note),'')='' THEN RAISE EXCEPTION 'اكتب سبب القرار'; END IF;
IF length(coalesce(_note,''))>5000 THEN RAISE EXCEPTION 'الملاحظة طويلة'; END IF;
SELECT * INTO j FROM absence_justifications WHERE id=_id FOR UPDATE;
IF j.id IS NULL THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;
IF j.status IN ('approved','rejected') THEN RAISE EXCEPTION 'سبق الفصل في الطلب'; END IF;
PERFORM set_config('app.justification_review','1',true);
UPDATE absence_justifications SET status=_decision,review_note=nullif(btrim(_note),''),reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() WHERE id=_id;
IF _decision='approved' THEN
UPDATE attendance_records SET justified_at=now(),justified_by=auth.uid(),justification_note='تبرير رقمي: '||j.reason WHERE student_id=j.student_id AND justified_at IS NULL AND status IN ('absent','late') AND (id=ANY(j.record_ids) OR (cardinality(j.record_ids)=0 AND j.absence_date IS NOT NULL AND session_id IN (SELECT id FROM attendance_sessions WHERE session_date=j.absence_date)));
GET DIAGNOSTICS n=ROW_COUNT;
END IF;
INSERT INTO notifications(recipient_id,title,body,channel,status,related_student_id,created_by)
SELECT DISTINCT u,'قرار طلب التبرير',CASE _decision WHEN 'approved' THEN 'قُبل التبرير' WHEN 'rejected' THEN 'رُفض التبرير' ELSE 'يُرجى إحضار الوثيقة الأصلية إلى المؤسسة' END||coalesce(' — '||nullif(btrim(_note),''),''),'inapp','sent',j.student_id,auth.uid() FROM (SELECT user_id u FROM students WHERE id=j.student_id AND user_id IS NOT NULL UNION SELECT parent_user_id FROM parent_student WHERE student_id=j.student_id) x;
INSERT INTO activity_audit_log(actor_id,action,table_name,row_id,summary) VALUES(auth.uid(),'review','absence_justifications',_id::text,jsonb_build_object('student_id',j.student_id,'status',_decision,'reason',_note,'records',n));
PERFORM set_config('app.justification_review','',true);
RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.review_justification(uuid,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.review_justification(uuid,text,text) TO authenticated,service_role;
DROP POLICY IF EXISTS "ep read" ON public.entry_permits;
CREATE POLICY "ep read" ON public.entry_permits FOR SELECT TO authenticated USING ((select is_management((select auth.uid()))) OR can_act_for_student(student_id) OR student_id IN (SELECT s.id FROM students s WHERE s.class_id IN (SELECT class_id FROM class_teachers WHERE teacher_id=(select auth.uid()) UNION SELECT class_id FROM class_representatives WHERE user_id=(select auth.uid()))));
CREATE OR REPLACE FUNCTION public.entry_permit_before() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF NOT is_management(auth.uid()) THEN RAISE EXCEPTION 'PERM_DENIED' USING ERRCODE='42501'; END IF;
NEW.issued_by:=auth.uid(); NEW.entry_time:=now(); NEW.permit_date:=(now() AT TIME ZONE 'Africa/Algiers')::date;
IF EXISTS(SELECT 1 FROM unnest(NEW.record_ids) r WHERE NOT EXISTS(SELECT 1 FROM attendance_records ar WHERE ar.id=r AND ar.student_id=NEW.student_id)) THEN RAISE EXCEPTION 'الغيابات لا تخص التلميذ'; END IF;
PERFORM pg_advisory_xact_lock(hashtext('entry_permit:'||NEW.permit_date::text));
SELECT coalesce(max(daily_no),0)+1 INTO NEW.daily_no FROM entry_permits WHERE permit_date=NEW.permit_date;
RETURN NEW;
END $$;