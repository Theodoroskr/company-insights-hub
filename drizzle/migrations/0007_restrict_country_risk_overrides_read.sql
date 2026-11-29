DROP POLICY IF EXISTS "Anyone can read risk overrides" ON public.country_risk_overrides;
CREATE POLICY "Risk staff can read risk overrides" ON public.country_risk_overrides FOR SELECT TO authenticated USING (public.has_permission(auth.uid(), 'risk', false));

CREATE OR REPLACE FUNCTION public.get_country_risk_override(_code text)
RETURNS TABLE(country_code text, fatf text, eu_high_risk boolean, sanctions text[], basel numeric, basel_rank integer, cpi integer, cpi_rank integer, updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT country_code, fatf, eu_high_risk, sanctions, basel, basel_rank, cpi, cpi_rank, updated_at
  FROM public.country_risk_overrides WHERE country_code = upper(_code)
$$;
GRANT EXECUTE ON FUNCTION public.get_country_risk_override(text) TO anon, authenticated;