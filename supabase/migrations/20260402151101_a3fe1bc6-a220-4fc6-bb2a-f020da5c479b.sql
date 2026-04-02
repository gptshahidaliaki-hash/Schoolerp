
-- Update has_role function: super_admin inherits admin permissions
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
    AND (role = _role OR (role = 'super_admin' AND _role = 'admin'))
  )
$$;

-- Viewer RLS policies
CREATE POLICY "Viewers can view classes" ON public.classes FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view students" ON public.students FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view attendance_students" ON public.attendance_students FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view attendance_staff" ON public.attendance_staff FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view timetable" ON public.timetable FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view exams" ON public.exams FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view marks" ON public.marks FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view subjects" ON public.subjects FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view profiles" ON public.profiles FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view timetable_periods" ON public.timetable_periods FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Viewers can view sections" ON public.sections FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'viewer'));
