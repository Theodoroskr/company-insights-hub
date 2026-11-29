CREATE TABLE public.risk_source_snapshots (
  source_key text PRIMARY KEY,
  url text NOT NULL,
  content_hash text,
  last_checked_at timestamptz,
  last_changed_at timestamptz,
  last_error text
);
ALTER TABLE public.risk_source_snapshots ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.risk_source_snapshots TO authenticated;
GRANT ALL ON public.risk_source_snapshots TO service_role;
CREATE POLICY "Staff can view risk source checks" ON public.risk_source_snapshots
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));