CREATE OR REPLACE FUNCTION public.search_saved_companies(search_country text, search_query text)
RETURNS TABLE (
  id uuid,
  icg_code text,
  name text,
  reg_no text,
  vat_no text,
  status text,
  country_code text,
  slug text,
  cached_at timestamptz,
  legal_form text,
  name_latin text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    c.id,
    c.icg_code,
    c.name,
    c.reg_no,
    c.vat_no,
    c.status,
    c.country_code,
    c.slug,
    c.cached_at,
    c.legal_form,
    c.raw_source_json->>'name_latin' AS name_latin
  FROM public.companies c
  WHERE c.country_code = upper(search_country)
    AND (
      c.tenant_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.tenants t
        WHERE t.id = c.tenant_id AND t.is_active IS TRUE
      )
    )
    AND (
      c.name ILIKE '%' || search_query || '%'
      OR c.reg_no ILIKE '%' || search_query || '%'
      OR c.raw_source_json->>'name_latin' ILIKE '%' || search_query || '%'
    )
  ORDER BY c.name, c.id
  LIMIT 10;
$function$;

REVOKE ALL ON FUNCTION public.search_saved_companies(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_saved_companies(text, text) TO anon, authenticated, service_role;
