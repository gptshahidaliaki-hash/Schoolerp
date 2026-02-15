
-- Create exams table
CREATE TABLE public.exams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_name TEXT NOT NULL,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2025-2026',
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create exam_subjects junction table
CREATE TABLE public.exam_subjects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  max_marks NUMERIC NOT NULL DEFAULT 100,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (exam_id, subject_id)
);

-- Create marks table
CREATE TABLE public.marks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  marks_obtained NUMERIC NOT NULL DEFAULT 0,
  max_marks NUMERIC NOT NULL DEFAULT 100,
  percentage NUMERIC GENERATED ALWAYS AS (CASE WHEN max_marks > 0 THEN ROUND((marks_obtained / max_marks) * 100, 2) ELSE 0 END) STORED,
  grade TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (exam_id, student_id, subject_id)
);

-- Indexes
CREATE INDEX idx_exams_class_id ON public.exams(class_id);
CREATE INDEX idx_exams_academic_year ON public.exams(academic_year);
CREATE INDEX idx_marks_exam_id ON public.marks(exam_id);
CREATE INDEX idx_marks_student_id ON public.marks(student_id);
CREATE INDEX idx_marks_subject_id ON public.marks(subject_id);

-- Enable RLS
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marks ENABLE ROW LEVEL SECURITY;

-- Exams RLS
CREATE POLICY "Admins can manage exams" ON public.exams FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can view exams" ON public.exams FOR SELECT USING (auth.uid() IS NOT NULL);

-- Exam subjects RLS
CREATE POLICY "Admins can manage exam_subjects" ON public.exam_subjects FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can view exam_subjects" ON public.exam_subjects FOR SELECT USING (auth.uid() IS NOT NULL);

-- Marks RLS
CREATE POLICY "Admins can manage marks" ON public.marks FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Teachers can manage marks for assigned classes" ON public.marks FOR ALL USING (
  has_role(auth.uid(), 'teacher'::app_role) AND EXISTS (
    SELECT 1 FROM public.teacher_assignments ta
    JOIN public.exams e ON e.class_id = ta.class_id
    WHERE ta.teacher_id = auth.uid()
      AND e.id = marks.exam_id
      AND ta.subject_id = marks.subject_id
  )
);

CREATE POLICY "Students can view own marks" ON public.marks FOR SELECT USING (
  auth.uid() IN (SELECT parent_id FROM public.students WHERE id = marks.student_id)
  OR EXISTS (SELECT 1 FROM public.students WHERE id = marks.student_id AND parent_id = auth.uid())
);

CREATE POLICY "Authenticated can view marks" ON public.marks FOR SELECT USING (auth.uid() IS NOT NULL);
