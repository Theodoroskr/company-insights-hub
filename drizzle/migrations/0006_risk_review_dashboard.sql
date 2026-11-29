CREATE TABLE public.country_risk_overrides (
  country_code text PRIMARY KEY CHECK (country_code ~ '^[A-Z]{2}$'),
  fatf text NOT NULL DEFAULT 'none' CHECK (fatf IN ('black','grey','suspended','none')),
  eu_high_risk boolean NOT NULL DEFAULT false,
  sanctions text[] NOT NULL DEFAULT '{}',
  basel numeric,
  basel_rank integer,
  cpi integer,
  cpi_rank integer,
  note text,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.country_risk_overrides TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.country_risk_overrides TO authenticated;
GRANT ALL ON public.country_risk_overrides TO service_role;
ALTER TABLE public.country_risk_overrides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read risk overrides" ON public.country_risk_overrides FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Risk editors insert overrides" ON public.country_risk_overrides FOR INSERT TO authenticated WITH CHECK (public.has_permission(auth.uid(), 'risk', true));
CREATE POLICY "Risk editors update overrides" ON public.country_risk_overrides FOR UPDATE TO authenticated USING (public.has_permission(auth.uid(), 'risk', true)) WITH CHECK (public.has_permission(auth.uid(), 'risk', true));
CREATE POLICY "Risk editors delete overrides" ON public.country_risk_overrides FOR DELETE TO authenticated USING (public.has_permission(auth.uid(), 'risk', true));

ALTER TABLE public.risk_source_snapshots ADD COLUMN reviewed_at timestamptz, ADD COLUMN reviewed_by uuid;
GRANT UPDATE ON public.risk_source_snapshots TO authenticated;
CREATE POLICY "Risk editors mark sources reviewed" ON public.risk_source_snapshots FOR UPDATE TO authenticated USING (public.has_permission(auth.uid(), 'risk', true)) WITH CHECK (public.has_permission(auth.uid(), 'risk', true));

INSERT INTO public.role_permissions (role, section, can_view, can_edit)
SELECT 'admin', 'risk', true, true
WHERE NOT EXISTS (SELECT 1 FROM public.role_permissions WHERE role = 'admin' AND section = 'risk');