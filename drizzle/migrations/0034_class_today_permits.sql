CREATE OR REPLACE FUNCTION public.class_today_permits(_class uuid)
RETURNS TABLE(id uuid, daily_no integer, student_id uuid, student_name text, kind text, justified boolean, reason text, period text, entry_time timestamptz, permit_date date)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (is_management(auth.uid()) OR teaches_class(auth.uid(), _class)
          OR EXISTS (SELECT 1 FROM schedule_slots WHERE class_id = _class AND teacher_id = auth.uid())
          OR EXISTS (SELECT 1 FROM class_representatives WHERE user_id = auth.uid() AND class_id = _class)) THEN
    RAISE EXCEPTION 'PERM_DENIED' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT p.id, p.daily_no, p.student_id, s.full_name, p.kind, p.justified, p.reason, p.period, p.entry_time, p.permit_date
    FROM entry_permits p JOIN students s ON s.id = p.student_id
   WHERE s.class_id = _class AND p.permit_date = (now() AT TIME ZONE 'Africa/Algiers')::date
   ORDER BY p.entry_time DESC;
END $$;
REVOKE EXECUTE ON FUNCTION public.class_today_permits(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.class_today_permits(uuid) TO authenticated, service_role;