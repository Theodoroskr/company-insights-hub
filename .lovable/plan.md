# Fix the link preview shown when the site is shared

## What is wrong now
When a link to the site is shared (WhatsApp, LinkedIn, Slack, email), the preview reads the fixed text in the site's first page, which still says:

- Title: "Companies House Cyprus"
- Description: "A multi-tenant platform for purchasing company reports, KYB, structure reports, certificates, and monitoring subscriptions worldwide."
- Author / X handle: "Lovable" / "@Lovable"

## What will change
1. Title everywhere in the preview: **Infocredit World — Company Reports, KYB & Certificates** (the same title the home page already uses).
2. Description: **Order company reports, KYB checks, structure reports and official certificates for companies worldwide. Trusted risk intelligence since 1972.**
3. Author: **Infocredit Group Ltd**.
4. Remove the "@Lovable" X handle (no Infocredit handle is on record; one can be added later).
5. Remove the leftover template notes in that file.

Nothing else on the site changes: page titles inside the site, per-country branding, prices and checkout stay as they are.

## After the change
- I will check that the served page carries the new title and description.
- The live site shows the new preview only after you publish.
- Apps such as WhatsApp and LinkedIn remember old previews for a while, so a link shared before may keep the old text for some time; new shares pick up the new one.

## Good to know
- The preview is the same for every country address of the site, because sharing apps read one fixed page. Per-country previews would need a larger rebuild and are not part of this plan.
- The preview picture is not changed here; the site keeps the automatic picture it has today.

## Optional ideas
- A branded preview picture (navy background, Infocredit World name) instead of the automatic screenshot.
- Add your X / LinkedIn handle if you have one.

## Technical details
- Edit only `index.html`: `<title>`, `meta name="description"`, `meta name="author"`, `og:title`, `og:description`, `twitter:title`, `twitter:description`; delete `twitter:site` and the two TODO comments; keep `og:type`, `twitter:card`, favicon and font links.
- No `og:image`, canonical or `og:url` is added (none exists today; hosting injects the preview image).
- Verify with a request to the dev server and the newest build entry, then commit.
