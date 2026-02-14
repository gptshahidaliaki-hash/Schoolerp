
-- Add gender column to classes and sections for gender-separated support
ALTER TABLE public.classes ADD COLUMN IF NOT EXISTS gender text NOT NULL DEFAULT 'mixed';
ALTER TABLE public.sections ADD COLUMN IF NOT EXISTS gender text NOT NULL DEFAULT 'mixed';
