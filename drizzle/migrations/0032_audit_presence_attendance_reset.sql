CREATE TABLE public.activity_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid,
  action text NOT NULL,
  table_name text NOT NULL,
  row_id text,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.activity_audit_log TO authenticated;
GRANT ALL ON public.activity_audit_log TO service_role;
ALTER TABLE public.activity_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY aal_owner_sel ON public.activity_audit_log FOR SELECT TO authenticated USING ((select public.is_role_owner()));
CREATE INDEX activity_audit_log_created_idx ON public.activity_audit_log (created_at DESC);
CREATE INDEX activity_audit_log_actor_idx ON public.activity_audit_log (actor_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.log_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; s jsonb;
BEGIN
  r := to_jsonb(COALESCE(NEW, OLD));
  s := CASE TG_TABLE_NAME
    WHEN 'attendance_records' THEN jsonb_build_object('student_id', r->'student_id', 'session_id', r->'session_id', 'status', r->'status',
         'old_status', CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD)->'status' END, 'justified', r->'justified_at')
    WHEN 'attendance_sessions' THEN jsonb_build_object('class_id', r->'class_id', 'date', r->'session_date', 'period', r->'period', 'subject', r->'subject')
    WHEN 'entry_permits' THEN jsonb_build_object('student_id', r->'student_id', 'kind', r->'kind', 'justified', r->'justified', 'reason', r->'reason')
    ELSE jsonb_build_object('student_id', r->'student_id', 'status', r->'status')
  END;
  IF TG_OP='UPDATE' AND to_jsonb(NEW) - 'updated_at' = to_jsonb(OLD) - 'updated_at' THEN RETURN NEW; END IF;
  INSERT INTO activity_audit_log(actor_id, action, table_name, row_id, summary)
  VALUES (auth.uid(), lower(TG_OP), TG_TABLE_NAME, r->>'id', s);
  RETURN COALESCE(NEW, OLD);
END $$;
REVOKE ALL ON FUNCTION public.log_activity() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_audit_att_records AFTER INSERT OR UPDATE OR DELETE ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.log_activity();
CREATE TRIGGER trg_audit_att_sessions AFTER INSERT OR UPDATE OR DELETE ON public.attendance_sessions FOR EACH ROW EXECUTE FUNCTION public.log_activity();
CREATE TRIGGER trg_audit_entry_permits AFTER INSERT OR UPDATE OR DELETE ON public.entry_permits FOR EACH ROW EXECUTE FUNCTION public.log_activity();
CREATE TRIGGER trg_audit_justifications AFTER INSERT OR UPDATE OR DELETE ON public.absence_justifications FOR EACH ROW EXECUTE FUNCTION public.log_activity();

CREATE TABLE public.user_presence (
  user_id uuid PRIMARY KEY,
  last_seen timestamptz NOT NULL DEFAULT now(),
  current_path text,
  user_agent text
);
GRANT SELECT, INSERT, UPDATE ON public.user_presence TO authenticated;
GRANT ALL ON public.user_presence TO service_role;
ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;
CREATE POLICY up_sel ON public.user_presence FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.is_role_owner()));
CREATE POLICY up_ins ON public.user_presence FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY up_upd ON public.user_presence FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX user_presence_last_seen_idx ON public.user_presence (last_seen DESC);

CREATE OR REPLACE FUNCTION public.reset_attendance(_from date, _to date, _class uuid, _confirm text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); n integer;
BEGIN
  IF uid IS NULL OR NOT (is_role_owner() OR (has_permission(uid,'attendance.reset') AND NOT has_role(uid,'admin') AND NOT has_role(uid,'developer')) OR (has_role(uid,'admin') AND EXISTS(SELECT 1 FROM user_permission_overrides WHERE user_id=uid AND permission='attendance.reset' AND allowed))) THEN
    RAISE EXCEPTION 'PERM_DENIED: تصفير الغياب غير مسموح لحسابك' USING ERRCODE='42501';
  END IF;
  IF _confirm IS DISTINCT FROM 'تصفير' THEN RAISE EXCEPTION 'اكتب كلمة التأكيد «تصفير»'; END IF;
  IF _from IS NULL OR _to IS NULL OR _to < _from THEN RAISE EXCEPTION 'حدد فترة صحيحة'; END IF;
  PERFORM set_config('app.attendance_reset','1',true);
  DELETE FROM attendance_sessions WHERE session_date BETWEEN _from AND _to AND (_class IS NULL OR class_id=_class);
  GET DIAGNOSTICS n = ROW_COUNT;
  INSERT INTO activity_audit_log(actor_id, action, table_name, summary)
  VALUES (uid, 'reset', 'attendance_sessions', jsonb_build_object('from',_from,'to',_to,'class_id',_class,'sessions',n));
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.reset_attendance(date,date,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_attendance(date,date,uuid,text) TO authenticated;