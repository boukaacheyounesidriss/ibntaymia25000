CREATE OR REPLACE FUNCTION public.is_staff(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = _uid AND role NOT IN ('parent','student'))
$$;
CREATE OR REPLACE FUNCTION public.my_family_class_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT class_id FROM students WHERE user_id = auth.uid() AND class_id IS NOT NULL
  UNION
  SELECT s.class_id FROM parent_student ps JOIN students s ON s.id = ps.student_id
   WHERE ps.parent_user_id = auth.uid() AND s.class_id IS NOT NULL
$$;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.my_family_class_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.my_family_class_ids() TO authenticated, service_role;

DROP POLICY IF EXISTS "perm read" ON public.role_permissions;
CREATE POLICY "perm read" ON public.role_permissions FOR SELECT TO authenticated
USING (role IN (SELECT public.get_user_roles((select auth.uid()))) OR (select public.is_management((select auth.uid()))) OR (select public.is_role_owner()));

DROP POLICY IF EXISTS "custom_permissions_read" ON public.custom_role_permissions;
CREATE POLICY "custom_permissions_read" ON public.custom_role_permissions FOR SELECT TO authenticated
USING (role_key IN (SELECT role_key FROM public.custom_user_roles WHERE user_id = (select auth.uid())) OR (select public.is_management((select auth.uid()))) OR (select public.is_role_owner()));

DROP POLICY IF EXISTS "role_definitions_read" ON public.role_definitions;
CREATE POLICY "role_definitions_read" ON public.role_definitions FOR SELECT TO authenticated
USING (builtin OR key IN (SELECT role_key FROM public.custom_user_roles WHERE user_id = (select auth.uid())) OR (select public.is_management((select auth.uid()))) OR (select public.is_role_owner()));

DROP POLICY IF EXISTS "homework read" ON public.homework;
CREATE POLICY "homework read" ON public.homework FOR SELECT TO authenticated
USING ((select public.is_staff((select auth.uid()))) OR class_id IN (SELECT public.my_family_class_ids()));

DROP POLICY IF EXISTS "schedule read" ON public.schedule_slots;
CREATE POLICY "schedule read" ON public.schedule_slots FOR SELECT TO authenticated
USING ((select public.is_staff((select auth.uid()))) OR class_id IN (SELECT public.my_family_class_ids()));

DROP POLICY IF EXISTS "reception read" ON public.teacher_reception_hours;
CREATE POLICY "reception read" ON public.teacher_reception_hours FOR SELECT TO authenticated
USING ((select public.is_staff((select auth.uid()))) OR teacher_id IN (
  SELECT ss.teacher_id FROM public.schedule_slots ss WHERE ss.class_id IN (SELECT public.my_family_class_ids())
  UNION SELECT ct.teacher_id FROM public.class_teachers ct WHERE ct.class_id IN (SELECT public.my_family_class_ids())));

DROP POLICY IF EXISTS "acs read" ON public.access_settings;
CREATE POLICY "acs read" ON public.access_settings FOR SELECT TO authenticated
USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "js_read" ON public.justification_settings;
CREATE POLICY "js_read" ON public.justification_settings FOR SELECT TO authenticated
USING (id AND (select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated read institution identity" ON public.institution_settings;
CREATE POLICY "Authenticated read institution identity" ON public.institution_settings FOR SELECT TO authenticated
USING (id AND (select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "sm_read" ON public.site_maintenance;
CREATE POLICY "sm_read" ON public.site_maintenance FOR SELECT TO anon, authenticated
USING (id);