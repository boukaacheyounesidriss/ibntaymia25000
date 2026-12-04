CREATE OR REPLACE FUNCTION public.can_act_for_student(_sid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM students WHERE id = _sid AND user_id = auth.uid())
      OR EXISTS (SELECT 1 FROM parent_student WHERE student_id = _sid AND parent_user_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.can_act_for_student(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_act_for_student(uuid) TO authenticated, service_role;

CREATE TABLE public.justification_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  rules text NOT NULL DEFAULT 'يجب إحضار أصل الشهادة الطبية أو الوثيقة إلى المؤسسة خلال 48 ساعة.
كل وثيقة مزوّرة أو معدّلة أو قديمة أو مولّدة بالذكاء الاصطناعي تعرّض صاحبها للمتابعة الإدارية والقانونية.
التبرير الرقمي لا يصبح مقبولاً إلا بعد مصادقة الإدارة.',
  original_due_hours integer NOT NULL DEFAULT 48,
  max_files integer NOT NULL DEFAULT 5,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, UPDATE ON public.justification_settings TO authenticated;
GRANT ALL ON public.justification_settings TO service_role;
ALTER TABLE public.justification_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY js_read ON public.justification_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY js_update ON public.justification_settings FOR UPDATE TO authenticated
  USING ((select public.is_management((select auth.uid())))) WITH CHECK ((select public.is_management((select auth.uid()))));
INSERT INTO public.justification_settings(id) VALUES (true) ON CONFLICT DO NOTHING;

ALTER TABLE public.absence_justifications
  ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS record_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS submitted_by uuid,
  ADD COLUMN IF NOT EXISTS submitter_relation text,
  ADD COLUMN IF NOT EXISTS declaration_accepted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS original_due_at timestamptz;
CREATE INDEX IF NOT EXISTS absence_justifications_student_idx ON public.absence_justifications (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS absence_justifications_status_idx ON public.absence_justifications (status, created_at DESC);

CREATE OR REPLACE FUNCTION public.justification_before_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a jsonb; hrs int; mx int;
BEGIN
  SELECT original_due_hours, max_files INTO hrs, mx FROM justification_settings WHERE id;
  NEW.submitted_by := auth.uid();
  IF NOT is_management(auth.uid()) THEN
    NEW.status := 'pending'; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.review_note := NULL;
    IF NOT NEW.declaration_accepted AND jsonb_array_length(NEW.attachments) > 0 THEN
      RAISE EXCEPTION 'يجب الإقرار بصحة الوثائق قبل الإرسال';
    END IF;
  END IF;
  IF jsonb_typeof(NEW.attachments) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_ATTACHMENTS'; END IF;
  IF jsonb_array_length(NEW.attachments) > COALESCE(mx, 5) THEN RAISE EXCEPTION 'عدد الملفات أكبر من المسموح (%)', COALESCE(mx,5); END IF;
  FOR a IN SELECT value FROM jsonb_array_elements(NEW.attachments) LOOP
    IF (a->>'path') IS NULL OR (a->>'path') NOT LIKE NEW.student_id::text || '/%' OR (a->>'path') LIKE '%..%' THEN
      RAISE EXCEPTION 'INVALID_ATTACHMENT_OWNER'; END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM unnest(NEW.record_ids) r WHERE NOT EXISTS (SELECT 1 FROM attendance_records ar WHERE ar.id = r AND ar.student_id = NEW.student_id)) THEN
    RAISE EXCEPTION 'الغيابات المختارة لا تخص هذا التلميذ';
  END IF;
  IF NEW.record_id IS NOT NULL AND NOT (NEW.record_id = ANY(NEW.record_ids)) THEN
    NEW.record_ids := array_append(NEW.record_ids, NEW.record_id);
  END IF;
  NEW.original_due_at := now() + make_interval(hours => COALESCE(hrs, 48));
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS justification_before_insert ON public.absence_justifications;
CREATE TRIGGER justification_before_insert BEFORE INSERT ON public.absence_justifications
  FOR EACH ROW EXECUTE FUNCTION public.justification_before_insert();

DROP POLICY IF EXISTS "justif staff all" ON public.absence_justifications;
CREATE POLICY "justif staff all" ON public.absence_justifications FOR ALL TO authenticated
  USING ((select public.is_management((select auth.uid())))) WITH CHECK ((select public.is_management((select auth.uid()))));

CREATE OR REPLACE FUNCTION public.review_justification(_id uuid, _decision text, _note text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j absence_justifications; n int := 0;
BEGIN
  IF NOT is_management(auth.uid()) THEN RAISE EXCEPTION 'PERM_DENIED: المراجعة للإدارة فقط' USING ERRCODE='42501'; END IF;
  IF _decision NOT IN ('approved','rejected','needs_original') THEN RAISE EXCEPTION 'قرار غير معروف'; END IF;
  IF _decision IN ('rejected','needs_original') AND COALESCE(btrim(_note),'') = '' THEN RAISE EXCEPTION 'اكتب سبب القرار للولي'; END IF;
  SELECT * INTO j FROM absence_justifications WHERE id = _id FOR UPDATE;
  IF j.id IS NULL THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;
  UPDATE absence_justifications SET status = _decision, review_note = NULLIF(btrim(_note),''), reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now() WHERE id = _id;
  IF _decision = 'approved' THEN
    UPDATE attendance_records SET justified_at = now(), justified_by = auth.uid(),
      justification_note = 'تبرير رقمي: ' || j.reason
     WHERE student_id = j.student_id AND justified_at IS NULL AND status IN ('absent','late')
       AND (id = ANY(j.record_ids) OR (cardinality(j.record_ids) = 0 AND j.absence_date IS NOT NULL
            AND session_id IN (SELECT id FROM attendance_sessions WHERE session_date = j.absence_date)));
    GET DIAGNOSTICS n = ROW_COUNT;
  END IF;
  INSERT INTO notifications (recipient_id, title, body, channel, status, related_student_id, created_by)
  SELECT DISTINCT u, 'قرار طلب التبرير',
    CASE _decision WHEN 'approved' THEN 'قُبل التبرير' WHEN 'rejected' THEN 'رُفض التبرير' ELSE 'يُرجى إحضار الوثيقة الأصلية إلى المؤسسة' END
      || COALESCE(' — ' || NULLIF(btrim(_note),''), ''), 'inapp', 'sent', j.student_id, auth.uid()
  FROM (SELECT user_id u FROM students WHERE id = j.student_id AND user_id IS NOT NULL
        UNION SELECT parent_user_id FROM parent_student WHERE student_id = j.student_id) x;
  INSERT INTO activity_audit_log(actor_id, action, table_name, row_id, summary)
  VALUES (auth.uid(), 'review', 'absence_justifications', _id::text, jsonb_build_object('student_id', j.student_id, 'status', _decision, 'reason', _note, 'records', n));
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.review_justification(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_justification(uuid, text, text) TO authenticated, service_role;

DROP POLICY IF EXISTS "ep read" ON public.entry_permits;
CREATE POLICY "ep read" ON public.entry_permits FOR SELECT TO authenticated USING (
  public.is_management(auth.uid()) OR public.has_role(auth.uid(), 'teacher'::app_role)
  OR public.can_act_for_student(student_id)
  OR EXISTS (SELECT 1 FROM class_representatives cr JOIN students s ON s.class_id = cr.class_id
             WHERE cr.user_id = auth.uid() AND s.id = entry_permits.student_id)
);

CREATE POLICY "justif files insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'justification-files' AND (
    public.is_management(auth.uid()) OR public.can_act_for_student(((storage.foldername(name))[1])::uuid))
);
CREATE POLICY "justif files read" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'justification-files' AND (
    public.is_management(auth.uid()) OR public.can_act_for_student(((storage.foldername(name))[1])::uuid))
);
CREATE POLICY "justif files delete" ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'justification-files' AND owner_id = auth.uid()::text
);