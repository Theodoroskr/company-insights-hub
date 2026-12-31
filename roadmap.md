# Roadmap

- [x] Clarify screening name matches, distinguish other watchlists, and show saved hit details; desktop/mobile simulated-result checks and four classification tests passed.

- [x] Greece search: homepage/full-search hint and Latin-letter matching for saved Greek names; Marinopoulos checked on desktop/mobile; Greek spelling, registration numbers and country scope verified; 23 search tests passed.

- [x] SEO review: verified corrected contact details and factual homepage coverage; Google Search Console connected, live ownership verified, property added and sitemap submitted; both findings marked fixed.

- [x] Handle registry timeouts with one retry and a non-crashing unavailable outcome; verified live four-country ICAP search, partial-results retry and homepage outage message; 20 tests passed. Profile refresh and both staff health screens checked in code.

- [x] Fix cross-site saved search and rejected-token recovery; verified live Cyprus/Greece/Romania lookup, saved Cyprus match and simulated outage retry; 15 focused tests passed

- [x] Fix guest order-item RLS failure with atomic checkout creation; verify guest and signed-in ownership

- [x] Require country selection on Global; alphabetical picker; results search across up to five chosen countries; verify country-site locks

- [x] Add admin Order Status page with payment, per-report status, and delivery progress; verify with live orders

- [x] Fix AML screening to read directors (Administrators) from Cyprus/global API4ALL report shape — company + directors only, no shareholders/UBOs
- [x] Deploy complyadvantage-screen and re-run screening for LAIKO - COSMOS TRADING LIMITED order item (a7731554-b258-40b5-afae-ec55e4058deb)
- [x] Verify entities_screened > 1 and results stored correctly (7 entities, clear)
- [x] Regional pricing for global Profile/Credit/Due Diligence reports + delivery terms per region
- [ ] Confirm real delivery times per region (placeholders in use) — waiting on user

- [ ] Security batch 2: committed admin password, public company data/UK lookups
- [x] Connect real Stripe card checkout and confirmed-payment fulfilment; browser-tested paid UK report delivery
- [x] Assess Revolut payment options: Revolut Pay is available through Stripe; no separate connector

- [x] Polish mobile search, navigation and footer; align directory counts and remove unverified trust claims; verified at 320, 390, 1183 and 1280px

- [x] Adapt storefront reference: compact navigation, globe and shortcuts, clearer search states, wider report list and mobile ordering; verified desktop/mobile, live company ordering, saved suggestions and partial-error retries

- [x] Add the uploaded Infocredit Group logo to the About page only; keep Infocredit World as the site header logo; desktop/mobile image and overflow checks passed

- [x] Add an API4ALL data and API availability page with official documentation and sandbox links; desktop/mobile route, logo and link checks passed

- [x] Update Contact with approved offices, validated message storage, number verification, optional news consent and staff inbox; desktop/mobile, live submission and owner notification verified.
- [ ] Connect infocreditworld.com — waiting for domain setup confirmation.

- [x] Checkout: real EU VAT number check (VIES) and automatic closing of unpaid orders when a credit / on-account payment fails; tests, live VAT checks and a signed-in failed-payment run passed.
- [x] Order prices, VAT, total and exchange rate are now worked out on the server; altered totals, fake VAT numbers, fake upgrades and direct database calls are refused; tests plus live guest checkouts on the Global and Cyprus sites passed.
- [ ] Publish so the live site uses the new checkout (the old live checkout can no longer save orders) — waiting on user.
- [ ] Cyprus site removes VAT for Cyprus businesses with a confirmed VAT number; confirm with the accountant whether domestic sales should keep VAT — waiting on user.
- [ ] Clear the 5 unsent, 3 failed and 11 unscreened test order lines — waiting on user's choice (close as tests / deliver).
- [ ] Remove unused payment functions and unrouted legacy pages — waiting on user go-ahead.

- [x] End-to-end guest checkout test (30 Dec): search → company → order window → cart → details → payment on Global, Cyprus and phone size; test card payment and report delivery; all totals matched the server. Test orders removed.
- [x] Fixed the four serious problems from that test (30 Dec): guests get a private order page with downloads; UK report PDF laid out in sections; paid Urgent saved as Urgent; certificates cost the same on both routes (VAT on fees only, pending the user's answer). Server orders, the delivered PDF and the browser flow were checked; test orders removed.
- [ ] Order emails (confirmation and "report ready") — waiting on the user to set up an email domain.
- [ ] Smaller problems from that test, waiting on user go-ahead: details-step summary keeps VAT after exemption; Terms link at checkout is a 404; dead screening tick on the UK + AML report in the cart; order window shows certificates at €40 but adds €80; invalid email only refused at payment; screening text mentions shareholders.

- [x] Website-only fictional sample report: populated page, footer/product/pricing/company sample links, 3 eligibility tests and desktop/mobile browser checks passed; no PDF.
