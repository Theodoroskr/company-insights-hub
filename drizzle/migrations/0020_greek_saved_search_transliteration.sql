CREATE OR REPLACE FUNCTION public.greek_search_text(value text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path = ''
AS $function$
  SELECT lower(translate(
    replace(replace(replace(replace(
      translate(upper(normalize(value, NFC)), 'ΆΈΉΊΌΎΏΪΫ', 'ΑΕΗΙΟΥΩΙΥ'),
      'ΟΥ', 'OU'), 'Θ', 'TH'), 'Χ', 'CH'), 'Ψ', 'PS'),
    'ΑΒΓΔΕΖΗΙΚΛΜΝΞΟΠΡΣΤΥΦΩ', 'AVGDEZIIKLMNXOPRSTYFO'
  ));
$function$;
REVOKE ALL ON FUNCTION public.greek_search_text(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.greek_search_text(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.search_saved_companies(search_country text, search_query text)
RETURNS TABLE (id uuid, icg_code text, name text, reg_no text, vat_no text, status text, country_code text, slug text, cached_at timestamptz, legal_form text, name_latin text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT c.id, c.icg_code, c.name, c.reg_no, c.vat_no, c.status,
    c.country_code, c.slug, c.cached_at, c.legal_form,
    COALESCE(NULLIF(c.raw_source_json->>'name_latin', ''),
      CASE WHEN c.country_code = 'GR' THEN upper(public.greek_search_text(c.name)) END) AS name_latin
  FROM public.companies c
  WHERE c.country_code = upper(search_country)
    AND (c.tenant_id IS NULL OR EXISTS (
      SELECT 1 FROM public.tenants t WHERE t.id = c.tenant_id AND t.is_active IS TRUE
    ))
    AND length(trim(search_query)) >= 2
    AND (c.name ILIKE '%' || search_query || '%'
      OR c.reg_no ILIKE '%' || search_query || '%'
      OR c.raw_source_json->>'name_latin' ILIKE '%' || search_query || '%'
      OR (c.country_code = 'GR' AND public.greek_search_text(c.name) LIKE '%' || public.greek_search_text(search_query) || '%'))
  ORDER BY c.name, c.id
  LIMIT 10;
$function$;
REVOKE ALL ON FUNCTION public.search_saved_companies(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_saved_companies(text, text) TO anon, authenticated, service_role;