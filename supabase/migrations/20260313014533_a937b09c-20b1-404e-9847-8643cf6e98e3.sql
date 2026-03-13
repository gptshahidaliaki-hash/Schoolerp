
-- Add national_id to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS national_id text DEFAULT '';

-- Add status and photo_url to students table
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Active';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS photo_url text DEFAULT NULL;

-- Create student_promotion_history table
CREATE TABLE IF NOT EXISTS public.student_promotion_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year text NOT NULL,
  previous_class_id uuid REFERENCES public.classes(id),
  new_class_id uuid REFERENCES public.classes(id),
  promotion_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_promotion_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage promotion history" ON public.student_promotion_history
  FOR ALL TO public USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated can view promotion history" ON public.student_promotion_history
  FOR SELECT TO public USING (auth.uid() IS NOT NULL);

-- Create student-photos storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('student-photos', 'student-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for student-photos
CREATE POLICY "Admins can upload student photos" ON storage.objects
  FOR INSERT TO public WITH CHECK (bucket_id = 'student-photos' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update student photos" ON storage.objects
  FOR UPDATE TO public USING (bucket_id = 'student-photos' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete student photos" ON storage.objects
  FOR DELETE TO public USING (bucket_id = 'student-photos' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view student photos" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'student-photos');
