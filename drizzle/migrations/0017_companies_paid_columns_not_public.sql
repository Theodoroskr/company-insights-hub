REVOKE SELECT ON public.companies FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, tenant_id, icg_code, country_code, name, reg_no, vat_no, status, legal_form, slug, cached_at, meta_title, meta_description)
  ON public.companies TO anon, authenticated;
COMMENT ON TABLE public.companies IS 'registered_address, directors_json and raw_source_json are paid content: not selectable by anon/authenticated, served only through the get-company function.';