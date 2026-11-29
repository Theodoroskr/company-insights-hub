# AGENTS.md

Technical rules for this project.

- Internal SECURITY DEFINER functions (`admin_set_user_password`, `handle_new_user`) revoke EXECUTE from PUBLIC/anon/authenticated; only service_role/owner may call. Keep `get_my_role` callable by all roles for RLS evaluation.
- pg_net is non-relocatable in `public`; ignore its linter warning.
- All prices (listings, product pages, cart, checkout, confirmations) must be computed via `src/lib/pricing.ts` (`getCountryPricing`, `priceProduct`, `priceCertificateOrder`) — prevents fee/VAT drift.
- AI features call Lovable AI Gateway from Edge Functions via `supabase/functions/_shared/responses.ts` (streamed Responses API, model `openai/gpt-6-astra`, system prompt passed as `instructions`) — one helper keeps gateway headers/options consistent.
- Staff access levels live in `public.user_roles` (enum `app_role`) with per-section rights in `public.role_permissions`, checked via `has_role`/`is_staff`/`has_permission` — never trust `profiles.role`, which is only a display mirror and is user-writable in principle.
- Staff RLS policies use `has_permission(auth.uid(), '<section>', need_edit)` keyed to the admin section (orders, fulfillment, customers, audit_logs, products, promo_codes, certificates) — so the User Rights screen is the single source of who can view or edit each table.
- Prepaid credit and enterprise monthly invoicing are settled only through SECURITY DEFINER RPCs (`purchase_credit_bundle`, `pay_order_with_wallet`, `pay_order_on_account`, `generate_monthly_invoices`) that check `auth.uid()`/`has_permission` internally — wallets and ledgers are never client-writable; their "signed-in users can execute" linter warnings are intentional. Wallet is per user, EUR, shared across all tenants.
- Staff wallet changes go only through `admin_adjust_user_wallet` (checks `has_permission(...,'customers',true)`, writes ledger + audit log); bundle tiers and the screening add-on price live in `public.pricing_settings` (row `global`), loaded into `src/lib/pricing.ts` before app render and read by `purchase_credit_bundle` — so admin edits apply everywhere without code changes.
- Background API4ALL functions (poll-order-status, fetch-report) mint a fresh token per run via GET /token/{API4ALL_CLIENT_ID} with Basic auth, same as api4all-proxy — a new token invalidates older ones, so a shared DB token cache goes stale. Ready orders carry the report inline (details[].report, base64 UTF-16LE JSON); the poller stores it directly.
- Report collection: create-api4all-order kicks targeted poll-order-status hops ({order_item_id, attempt}, ~30s→9.5min, stops when done); the 15-min cron stays as backstop — avoids an always-on cron.
- AML screening (`complyadvantage-screen`) screens the company plus directors/officers only — never shareholders or UBOs. For API4ALL global reports it unwraps `Company[0]` (name from `GeneralInfo[0].Name`, directors from `Administrators`, inactive = `Active === 0` or `EndDate` set); UK bundles use top-level `officers`/`psc`. Service-role calls may force a re-run.
- Order/report edge functions (fetch-report, fulfill-uk-report, create-api4all-order, create-payment-intent, complyadvantage-screen) authorize via `supabase/functions/_shared/order-auth.ts` (service role, staff, owner, or guest order <30 min) — internal callers must send the service-role key; the 15-min poller cron proves itself with the vault `poll_cron_secret` header checked by `check_cron_secret`.
- `companies-house-uk` serves visitors only officers/filing-history/charges/psc for UK companies already in `public.companies` (1h in-memory cache); search and live profile fetches are service-role/staff only — keeps public company pages working without an open registry proxy.
- `public.companies` is readable by everyone only for rows with no tenant or an active tenant (staff see all) — company pages stay public for visitors and search engines without a blanket `USING (true)` rule.
- Investigation requests for companies not in the directory create a placeholder row via SECURITY DEFINER `create_investigation_company` (signed-in only, icg_code prefixed `INV:`) — companies stay client-read-only; these items are fulfilled manually by staff.
- A trigger on `user_roles` (`prevent_self_super_admin_removal`) blocks signed-in users from deleting or changing their own `super_admin` row — prevents admins locking themselves out via the Customers role dropdown.
- Global report pricing/SLA by subject-company country via `src/lib/regionalPricing.ts` — consistent regional terms.
- Admin Order Status shares `orders` access; delivery from reports/screening.
- Checkout persists orders and all lines atomically via `create_checkout_order`; derive ownership only from `auth.uid()` so guests need no parent-order SELECT.
- Search scope: `src/lib/searchCountries.ts` + URL country codes; country tenants override scope (no silent fallback).
- Customer-facing UI uses Lucide icons, never emoji glyphs, and solid navy heroes without gradient/mesh/glow effects; homepage trust strip (RegistryStatusBar) shows only figures derived from real data — keeps an institutional, non-template look.
- Report downloads without a supplier PDF are rendered by `supabase/functions/download-report/reportLayout.ts` into sectioned tables (empty fields hidden, unmapped fields as label: value) — customers never see raw supplier data.
- Country pages take hero/accent colours from the flag via `src/lib/flagTheme.ts` (user-requested navy exception).
- Country risk on /country/:code comes only from `src/lib/countryRisk.ts` (FATF, EU high-risk list, EU/UN/OFAC programmes, Basel AML Index, CPI) with source + date per value; old `countries` risk columns unused.
- Monthly `check-risk-sources` fingerprints source pages (`risk_source_snapshots`), alerts super_admins; values stay human-reviewed — pages can't be parsed reliably.
- App.tsx routes: React.lazy + one Suspense (HomePage eager).
- Country risk: `countryRisk.ts` = defaults; staff rows in `country_risk_overrides` (section `risk`) override via `useCountryRisk` — no code edits per alert.
