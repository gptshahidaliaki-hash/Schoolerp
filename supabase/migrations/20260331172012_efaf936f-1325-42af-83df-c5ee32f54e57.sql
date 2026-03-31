
-- Add student_id column with auto-generation
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS student_id text UNIQUE;

-- Create sequence for student IDs
CREATE SEQUENCE IF NOT EXISTS student_id_seq START 1;

-- Set sequence to max existing
DO $$
DECLARE max_num integer;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(student_id FROM 5) AS integer)), 0) INTO max_num
  FROM public.students WHERE student_id IS NOT NULL AND student_id ~ '^STU-[0-9]+$';
  IF max_num > 0 THEN
    PERFORM setval('student_id_seq', max_num);
  END IF;
END $$;

-- Function to auto-generate student_id
CREATE OR REPLACE FUNCTION public.generate_student_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.student_id IS NULL OR NEW.student_id = '' THEN
    NEW.student_id := 'STU-' || LPAD(nextval('student_id_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_generate_student_id ON public.students;
CREATE TRIGGER trg_generate_student_id
  BEFORE INSERT ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.generate_student_id();

-- Add is_demo flag to students
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Add employment_status to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS employment_status text NOT NULL DEFAULT 'Active';

-- Add is_demo to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Add is_demo to classes
ALTER TABLE public.classes ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Add is_demo to sections
ALTER TABLE public.sections ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Add is_demo to subjects
ALTER TABLE public.subjects ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Add is_demo to teacher_assignments
ALTER TABLE public.teacher_assignments ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Add sibling discount fields to student_fees
ALTER TABLE public.student_fees ADD COLUMN IF NOT EXISTS sibling_discount_percent numeric NOT NULL DEFAULT 0;
ALTER TABLE public.student_fees ADD COLUMN IF NOT EXISTS discount_amount numeric NOT NULL DEFAULT 0;

-- Add sibling_discount config to school_settings
ALTER TABLE public.school_settings ADD COLUMN IF NOT EXISTS sibling_discount_2nd numeric NOT NULL DEFAULT 0;
ALTER TABLE public.school_settings ADD COLUMN IF NOT EXISTS sibling_discount_3rd numeric NOT NULL DEFAULT 0;

-- Generate student_id for existing students that don't have one
UPDATE public.students SET student_id = 'STU-' || LPAD(nextval('student_id_seq')::text, 4, '0') WHERE student_id IS NULL;
