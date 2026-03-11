
-- Timetable periods
CREATE TABLE public.timetable_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_number integer NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(period_number)
);

ALTER TABLE public.timetable_periods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage timetable_periods" ON public.timetable_periods FOR ALL USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view timetable_periods" ON public.timetable_periods FOR SELECT USING (auth.uid() IS NOT NULL);

-- Timetable
CREATE TABLE public.timetable (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  section_id uuid REFERENCES public.sections(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL,
  period_id uuid NOT NULL REFERENCES public.timetable_periods(id) ON DELETE CASCADE,
  day_of_week text NOT NULL CHECK (day_of_week IN ('Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(class_id, section_id, period_id, day_of_week)
);

ALTER TABLE public.timetable ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage timetable" ON public.timetable FOR ALL USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view timetable" ON public.timetable FOR SELECT USING (auth.uid() IS NOT NULL);

-- Teacher substitutions
CREATE TABLE public.teacher_substitutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  section_id uuid REFERENCES public.sections(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  period_id uuid NOT NULL REFERENCES public.timetable_periods(id) ON DELETE CASCADE,
  original_teacher_id uuid NOT NULL,
  substitute_teacher_id uuid NOT NULL,
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.teacher_substitutions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage substitutions" ON public.teacher_substitutions FOR ALL USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Teachers can view own substitutions" ON public.teacher_substitutions FOR SELECT USING (auth.uid() = original_teacher_id OR auth.uid() = substitute_teacher_id);
