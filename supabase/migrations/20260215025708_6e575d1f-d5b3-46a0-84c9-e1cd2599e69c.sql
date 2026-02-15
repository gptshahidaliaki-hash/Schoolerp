
-- Create attendance_students table
CREATE TABLE public.attendance_students (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  section_id UUID REFERENCES public.sections(id) ON DELETE SET NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late')),
  marked_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (student_id, date)
);

-- Create attendance_staff table
CREATE TABLE public.attendance_staff (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'leave')),
  marked_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, date)
);

-- Indexes
CREATE INDEX idx_attendance_students_date ON public.attendance_students(date);
CREATE INDEX idx_attendance_students_class ON public.attendance_students(class_id);
CREATE INDEX idx_attendance_students_student ON public.attendance_students(student_id);
CREATE INDEX idx_attendance_staff_date ON public.attendance_staff(date);
CREATE INDEX idx_attendance_staff_user ON public.attendance_staff(user_id);

-- RLS for attendance_students
ALTER TABLE public.attendance_students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage student attendance"
ON public.attendance_students FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Teachers can mark attendance for assigned classes"
ON public.attendance_students FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'teacher'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.teacher_assignments
    WHERE teacher_id = auth.uid() AND class_id = attendance_students.class_id
  )
);

CREATE POLICY "Teachers can update attendance for assigned classes"
ON public.attendance_students FOR UPDATE
USING (
  has_role(auth.uid(), 'teacher'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.teacher_assignments
    WHERE teacher_id = auth.uid() AND class_id = attendance_students.class_id
  )
);

CREATE POLICY "Teachers can view attendance for assigned classes"
ON public.attendance_students FOR SELECT
USING (
  has_role(auth.uid(), 'teacher'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.teacher_assignments
    WHERE teacher_id = auth.uid() AND class_id = attendance_students.class_id
  )
);

CREATE POLICY "Parents can view own children attendance"
ON public.attendance_students FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.students
    WHERE students.id = attendance_students.student_id AND students.parent_id = auth.uid()
  )
);

-- RLS for attendance_staff
ALTER TABLE public.attendance_staff ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage staff attendance"
ON public.attendance_staff FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Staff can view own attendance"
ON public.attendance_staff FOR SELECT
USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_attendance_students_updated_at
BEFORE UPDATE ON public.attendance_students
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_attendance_staff_updated_at
BEFORE UPDATE ON public.attendance_staff
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
