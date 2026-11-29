# Operator line to footer only + stronger homepage hero

## 1. "Operated by Infocredit Group Ltd · Reg. HE4404" — footer only
- Remove the line from the grey coverage bar under the homepage hero (the bar keeps its three coverage facts).
- Add it to the footer bottom row next to the copyright, on every country site: "© {year} {brand}. All rights reserved. · Operated by Infocredit Group Ltd · Reg. HE4404" (registration number only, no address).
- Invoices, report disclaimers and the About page keep their legal wording; those are documents, not page chrome.

## 2. Hero redesign — "wow" while staying institutional
Keep the house rules: solid navy, no glow, mesh or gradient text, Lucide icons only, only real figures.

Layout (desktop), two columns on a solid navy band with a fine hairline grid:

```text
┌───────────────────────────────────────────────┬──────────────────────────────┐
│ ● OFFICIAL REGISTRY DATA · {N} JURISDICTIONS  │  ┌ SAMPLE DOSSIER ─────────┐ │
│                                               │  │ OFFICIAL REGISTER · GB  │ │
│ Know any company,                             │  │ ACME HOLDINGS LIMITED   │ │
│ anywhere. (typing animation, 50ms)            │  │ Reg. No.  01234567      │ │
│                                               │  │ Status    ● Active      │ │
│ Subtitle (tenant copy)                        │  │ Officers  4 · PSC 2     │ │
│                                               │  │ Screening ✓ Clear       │ │
│ [ Country ▾ | Search company or reg. no. ] →  │  │ Report ready · PDF      │ │
│                                               │  └─────────────────────────┘ │
│ Popular: Cyprus · United Kingdom · Greece ·   │   (cycles 3 sample cards,    │
│          Malta · Romania · UAE  (chips)       │    gentle fade, labelled     │
│                                               │    "Sample")                 │
│ Instant UK reports · AML screening · 200+     │                              │
└───────────────────────────────────────────────┴──────────────────────────────┘
```

- Left: eyebrow showing the real jurisdiction count from the countries list; larger, tighter headline with the existing 50ms typing effect; search stays the main action.
- "Popular" country chips under the search: one click pre-selects that country in the search (Global site only; country sites show their locked country instead).
- Right: a "Sample dossier" card in the same style as the new company-page summary panel, cycling through 3 clearly labelled sample companies (fake names, marked "Sample"), so visitors see what they get before searching. Hidden on mobile.
- Remove the old mesh/world-map background layers; replace with a static hairline grid (thin slate lines, no blur).
- Country sites get the same layout with their own flag/name and their own sample card.

## 3. Not changed here
- The "10,000+ reports / 500+ clients / 99.9% / ISO 27001" strip below the hero is still waiting for your real figures.

## Technical details
- `RegistryStatusBar.tsx`: delete the operator `<div>`.
- `Footer.tsx`: append operator text to the bottom-row copyright `<p>` (mono for HE4404).
- `HomePage.tsx`: grid `lg:grid-cols-[1.15fr_1fr]`; new `HeroSampleDossier` component in `src/components/home/` (static sample data, 6s interval, `prefers-reduced-motion` disables cycling); chips call `SearchWidget` via a new `defaultCountry`/controlled prop (`key` remount to apply).
- Remove `.hero-mesh`, `.hero-world-map` usages; add `.hero-hairline-grid` in `index.css` using CSS variables.
- Verify with Playwright: footer contains operator line on `/`, status bar does not; chip click sets the search country; sample card visible at 1280px, hidden at 390px.
