# Speed up the preview

## What I found
- The preview was rebuilding for the latest change when you checked. Until that build finishes, the preview keeps showing the previous version, which feels slow.
- The app loads every page at startup, around 60 pages and admin screens, even when you only open the homepage. That makes the first load heavy.
- The font is imported in the wrong place in the main stylesheet, so a warning fires on every edit. That adds noise and extra work.
- The company page is one very large file of about 1,800 lines, so each edit to it reloads a lot of code.

## Steps
1. Load pages on demand: each page and the admin area download only when visited, with a small loading state while they arrive.
2. Move the font import to the top of the stylesheet, which removes the repeated warning.
3. Split the company page into smaller pieces (the summary panel, the sidebar with report options, the compliance tab and the gated sections) without changing what it shows.
4. Check that the homepage, search, a company page, checkout and admin still open correctly, and compare load size before and after.

## Technical details
- `src/App.tsx`: convert the route page imports to `React.lazy` and wrap `<Routes>` in `<Suspense>`. Keep the layout and providers eager.
- `src/index.css`: move `@import url(...Inter...)` above the `@tailwind` directives.
- `src/pages/CompanyProfilePage.tsx`: extract `DossierSummary`, `CertificateMultiSelect`, `ProductSection`, the sidebar and the compliance tab into `src/components/company/`.
- Check bundle size with `vite build` before and after.

## Optional ideas
- Lazy-load heavy chart and graph components, such as the director relationship graph, inside the company page.
