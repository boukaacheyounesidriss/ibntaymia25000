CREATE TABLE public.legal_threshold_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),student_id uuid NOT NULL REFERENCES public.students(id),academic_year text NOT NULL,level integer NOT NULL CHECK(level BETWEEN 1 AND 4),unjustified_days integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(student_id,academic_year,level));
GRANT SELECT ON public.legal_threshold_events TO authenticated;
GRANT ALL ON public.legal_threshold_events TO service_role;
ALTER TABLE public.legal_threshold_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "threshold events management" ON public.legal_threshold_events FOR SELECT TO authenticated USING ((select public.is_management((select auth.uid()))));
CREATE INDEX legal_threshold_events_student_idx ON public.legal_threshold_events(student_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.notify_absence_threshold() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE st students%ROWTYPE; cfg legal_notice_settings%ROWTYPE; days integer; yr text; thresholds integer[]; i integer; event_id uuid;
BEGIN
IF NEW.status<>'absent' OR NEW.justified_at IS NOT NULL THEN RETURN NEW; END IF;
IF TG_OP='UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status AND OLD.justified_at IS NOT DISTINCT FROM NEW.justified_at THEN RETURN NEW; END IF;
SELECT * INTO st FROM students WHERE id=NEW.student_id;
IF st.enrollment_status<>'active' THEN RETURN NEW; END IF;
SELECT * INTO cfg FROM legal_notice_settings WHERE id;
IF cfg.id IS NULL THEN RETURN NEW; END IF;
SELECT coalesce(nullif(academic_year,''),'current') INTO yr FROM institution_settings WHERE id;
yr:=coalesce(yr,'current');
PERFORM pg_advisory_xact_lock(hashtext('legal-threshold:'||NEW.student_id::text||yr));
SELECT count(DISTINCT s.session_date)::integer INTO days FROM attendance_records r JOIN attendance_sessions s ON s.id=r.session_id WHERE r.student_id=NEW.student_id AND r.status='absent' AND r.justified_at IS NULL;
thresholds:=ARRAY[cfg.notice1_days,cfg.notice2_days,cfg.notice3_days,cfg.strike_off_days];
FOR i IN 1..4 LOOP
IF days>=thresholds[i] THEN
INSERT INTO legal_threshold_events(student_id,academic_year,level,unjustified_days) VALUES(NEW.student_id,yr,i,days) ON CONFLICT(student_id,academic_year,level) DO NOTHING RETURNING id INTO event_id;
IF event_id IS NOT NULL THEN
INSERT INTO notifications(recipient_id,title,body,channel,status,related_student_id,created_by)
SELECT DISTINCT uid,'تنبيه عتبة الغياب: '||st.full_name,'بلغ التلميذ '||st.full_name||' عتبة '||thresholds[i]::text||' أيام غير مبررة ('||days::text||' أيام حالياً). يرجى مراجعة الإدارة والمسار القانوني. التنبيه ليس إشعاراً قانونياً مُسلَّماً ولا قرار شطب.','inapp','sent',st.id,auth.uid()
FROM (SELECT user_id uid FROM user_roles WHERE role IN ('admin','director','supervisor','digital_advisor') UNION SELECT parent_user_id FROM parent_student WHERE student_id=st.id) u;
END IF;
END IF;
END LOOP;
RETURN NEW;
END $$;
CREATE TRIGGER notify_absence_threshold AFTER INSERT OR UPDATE ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.notify_absence_threshold();