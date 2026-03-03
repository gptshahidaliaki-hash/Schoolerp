
-- Fee types table
CREATE TABLE public.fee_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fee_name text NOT NULL,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  amount numeric NOT NULL DEFAULT 0,
  frequency text NOT NULL DEFAULT 'monthly',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.fee_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage fee_types" ON public.fee_types FOR ALL USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view fee_types" ON public.fee_types FOR SELECT USING (auth.uid() IS NOT NULL);

-- Student fees table
CREATE TABLE public.student_fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  fee_type_id uuid NOT NULL REFERENCES public.fee_types(id) ON DELETE CASCADE,
  total_amount numeric NOT NULL DEFAULT 0,
  paid_amount numeric NOT NULL DEFAULT 0,
  remaining_amount numeric GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(student_id, fee_type_id)
);

ALTER TABLE public.student_fees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage student_fees" ON public.student_fees FOR ALL USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view student_fees" ON public.student_fees FOR SELECT USING (auth.uid() IS NOT NULL);

-- Payments table
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  fee_type_id uuid NOT NULL REFERENCES public.fee_types(id) ON DELETE CASCADE,
  amount_paid numeric NOT NULL DEFAULT 0,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text NOT NULL DEFAULT 'cash',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage payments" ON public.payments FOR ALL USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view payments" ON public.payments FOR SELECT USING (auth.uid() IS NOT NULL);

-- Indexes
CREATE INDEX idx_fee_types_class ON public.fee_types(class_id);
CREATE INDEX idx_student_fees_student ON public.student_fees(student_id);
CREATE INDEX idx_student_fees_fee_type ON public.student_fees(fee_type_id);
CREATE INDEX idx_payments_student ON public.payments(student_id);
CREATE INDEX idx_payments_fee_type ON public.payments(fee_type_id);
CREATE INDEX idx_payments_date ON public.payments(payment_date);

-- Trigger to update paid_amount on student_fees when payment is inserted
CREATE OR REPLACE FUNCTION public.update_student_fee_on_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.student_fees
  SET paid_amount = paid_amount + NEW.amount_paid
  WHERE student_id = NEW.student_id AND fee_type_id = NEW.fee_type_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_update_fee_on_payment
AFTER INSERT ON public.payments
FOR EACH ROW
EXECUTE FUNCTION public.update_student_fee_on_payment();
