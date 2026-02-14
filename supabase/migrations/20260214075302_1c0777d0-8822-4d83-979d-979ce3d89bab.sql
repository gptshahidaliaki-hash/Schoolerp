
-- Classes table
CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can view classes" ON public.classes FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins can manage classes" ON public.classes FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Sections table
CREATE TABLE public.sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  class_id uuid REFERENCES public.classes(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can view sections" ON public.sections FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins can manage sections" ON public.sections FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Students table
CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  gender text NOT NULL DEFAULT 'male',
  date_of_birth date,
  class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
  section_id uuid REFERENCES public.sections(id) ON DELETE SET NULL,
  parent_id uuid,
  phone text DEFAULT '',
  address text DEFAULT '',
  admission_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage students" ON public.students FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can view students" ON public.students FOR SELECT USING (has_role(auth.uid(), 'teacher'::app_role));
CREATE POLICY "Parents can view own children" ON public.students FOR SELECT USING (auth.uid() = parent_id);

CREATE TRIGGER update_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Student documents table
CREATE TABLE public.student_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  file_name text NOT NULL,
  file_url text NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.student_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage student documents" ON public.student_documents FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can view student documents" ON public.student_documents FOR SELECT USING (has_role(auth.uid(), 'teacher'::app_role));

-- Storage bucket for student documents
INSERT INTO storage.buckets (id, name, public) VALUES ('student-documents', 'student-documents', false);

CREATE POLICY "Admins can upload student documents" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'student-documents' AND has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can view student documents" ON storage.objects FOR SELECT USING (bucket_id = 'student-documents' AND has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete student documents" ON storage.objects FOR DELETE USING (bucket_id = 'student-documents' AND has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can view student docs" ON storage.objects FOR SELECT USING (bucket_id = 'student-documents' AND has_role(auth.uid(), 'teacher'::app_role));
