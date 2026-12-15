# Adroit Consulting: v3 Design Review & Revamp Plan

**Branch:** `v3_DesignRevamp`  
**Scope:** Focused design review, experience-factor ideation, phased revamp plan, and interactive v3 mockups  
**Constraint:** Analysis, planning, ideas, and mockups first (no production code edits in `src/` or `DESIGN.md` yet)

---

## 1. Executive Diagnosis: Why Adroit Looks "Great, Yet Familiar"

Adroit's current site (`v2`) has strong engineering fundamentals: semantic tokens in `src/app/globals.css`, clean light/dark theme parity, `force-static` + ISR caching on public hubs, WCAG 2.2 AA contrast discipline, and real domain depth across Field Notes, The Atlas, Architecture Blueprints, and interactive decision tools.

Yet when a prospective buyer lands on `/`, the site feels indistinguishable from hundreds of modern consulting and AI-agency templates. Four structural patterns cause that sameness:

1. **The SaaS Boilerplate Cadence (`src/app/page.tsx`)**  
   The homepage marches through a predictable vertical stack:
   - Full-bleed dark hero with floating orbs + generic `tsparticles` mesh (`GradientMesh.tsx` + `ParticleNetwork.tsx`)
   - Centered 3-line value statement
   - 3 symmetric Heroicon pillar cards (`ServiceCard.tsx`)
   - 3 symmetric process cards (`HOW_WE_WORK`)
   - 3 Field Notes + 2 Atlas cards (`ProofOfCraftSection.tsx`)
   - 3 centered icon-above-title columns (`Why Adroit`)
   - Centered dark closing banner (`CTABlock.tsx`)  
   Every section has the exact same visual cadence, symmetric spacing, and passive click-through posture. There is nothing to touch, test, toggle, or explore on the landing page.

2. **Adroit's Crown Jewels Are Hidden Behind Sub-Routes or Login**  
   The things that genuinely differentiate Adroit from every other Salesforce/AI boutique are buried:
   - **The Constellation & Hubble Observatory System** (`ProfileCyberConstellation.tsx`, `StarChart.tsx`, `HubbleFieldLab.tsx`, `SeriesTronRoadmap.tsx`) only lives inside authenticated `/profile` and `/lab/hubble-field`, while the front door uses generic `tsparticles`.
   - **Live Interactive Tools & Diagnostics** (`AutomationSelector.tsx` at `/tools/automation-selector`, `WorkflowSavingsEstimator.tsx` at `/tools/workflow-savings-estimator`, and the 3 interactive rubrics at `/blueprints/[slug]`) are tucked as indented sub-links inside the `Services` dropdown (`Header.tsx:140-170`) rather than showcased on `/`.
   - **Synced Audio Narration & Deep Curriculum** across 200+ Field Notes and 6+ Atlas series (`/api/audio/[slug]`) are represented on `/` by static text cards with zero tactile preview.

3. **Underused Editorial Typographic Voice**  
   `src/app/layout.tsx:18-23` already loads `Newsreader` (`--font-display-serif`, weights 400/500/600, normal and italic) alongside `Inter`, yet `Newsreader` is only applied to `.cx-rank-display` in `FullSkySection.tsx`. Using `Inter` alone everywhere makes an opinionated engineering consultancy read like a generic dashboard template.

4. **Rule Drift & Brand Split**  
   - `src/app/globals.css` carries two parallel red/navy pairs from the marketing merger (`#0B1D3A`/`#C8102E` for blog/app vs. `#A50044`/`#004D98` for marketing bands).
   - Several live routes violate `DESIGN.md` rules: numbered step prefixes (`01 · 45 Minutes`, `02 · 2 Weeks`, `03 · 4–12 Weeks` in `src/app/page.tsx:116-135` and `01`/`02`/`03` in `src/app/blueprints/page.tsx:52`) and em-dashes (`src/app/page.tsx:121,235`, `src/app/atlas/page.tsx:237`, `src/app/blueprints/page.tsx:26`).

---

## 2. Design Audit Scorecard (Current v2)

| Dimension | Score | What Works Well | Where It Falls Short |
|---|---:|---|---|
| **Visual Distinctiveness** | **5.5 / 10** | Crisp navy/red palette, disciplined card spacing, clean dark mode | Generic `GradientMesh` + `tsparticles` hero, Heroicon 3-up cards, `Inter`-only marketing typography |
| **Usability & Navigability** | **8.5 / 10** | Clear 5-item top nav (`NAV.primary`), `⌘K` search, sticky header, `FloatingNav` | Interactive tools and blueprints are buried inside `Services` dropdown sub-indents; no intent-based routing |
| **Experience & Fun Factor** | **4.5 / 10** *(8.5 on `/profile`)* | Hubble/Tron starfield (`ProfileCyberConstellation.tsx`), `SeasonalEffects.tsx`, `check-pop` spring moments | Marketing & landing surfaces are completely passive; zero playful or tactile interaction on `/` |
| **Editorial Authority** | **8.0 / 10** | Strong technical copy, real 200+ Field Notes, ungated 3-page Blueprints, audio narration | `Newsreader` serif goes unused on editorial headlines; audio narration has no preview outside article pages |
| **Conversion & Interactive Proof** | **6.0 / 10** | Diagnostic tools & blueprint PDFs exist and work well once found | Visitors must already know `/tools/*` exists; no "try before you book" micro-interaction on `/` |
| **Technical & A11y Discipline** | **9.0 / 10** | `force-static` + ISR, WCAG AA contrast guard (`check-design-doc.mjs`), focus rings, reduced motion | Minor `DESIGN.md` copy drift (em-dashes, `01/02/03` labels) and dual red/navy marketing tokens |

---

## 3. Top 10 "Experience Factor" Ideas (Ranked)

These ideas increase memorability and tactile engagement while preserving Adroit's institutional trust, speed, and navigability.

| # | Idea | Target Surface | Impact | Effort | Usability Risk | Description |
|---:|---|---|---:|---:|---:|---|
| 1 | **Interactive System Architecture Hero Sandbox** | `/` Hero | Very High | Medium | Low | Replace passive `tsparticles` with an interactive Before/After schematic toggle (`Fragmented` vs. `Adroit v3`) across 3 client scenarios (`Salesforce Org`, `Ops & Agentforce`, `Digital Experience`) with clickable nodes and live telemetry deltas. |
| 2 | **Constellation Navigator Hero (Unified Brand Sky)** | `/`, `/atlas`, `/profile` | Very High | Medium | Low | Extend Adroit's Hubble/Constellation visual language (`direction-brief.md`) to the front door using a steep-magnitude custom canvas with 5 clickable brand constellations and an observatory inspection card. |
| 3 | **Homepage Live Architecture Workbench (Mini-Tools)** | `/` Services & Tools | Very High | Low-Med | Low | Embed a lightweight 3-choice Automation Selector and single-slider Capacity Estimator directly on `/`, deep-linking into `/tools/automation-selector` and `/tools/workflow-savings-estimator` with prefilled URL state. |
| 4 | **"Plot Your Route" Intent Filter Bar** | `/` Below Hero | High | Low | Very Low | Add a 1-click buyer intent row (*Fix Salesforce sprawl*, *Automate ops with AI*, *Learn in The Atlas*, *Read Field Notes & Tools*) that highlights matching pillars and pre-selects the relevant tool/blueprint without replacing top nav. |
| 5 | **Editorial Typography Pairing (`Newsreader` + `Inter` + `Mono`)** | Site-wide | High | Low | None | Activate the already-loaded `Newsreader` italic serif (`--font-display-serif`) for expressive emphasis phrases in display headlines, quotes, and rank titles while keeping UI controls in `Inter`. |
| 6 | **Interactive Sprint Artifact Scrubber** | `/` How We Work | High | Low-Med | Low | Replace the 3 static step cards (`HOW_WE_WORK`) with an interactive 3-stage phase rail (`Discovery Call`, `Fixed-Scope Diagnostic`, `Focused Delivery Sprints`) that previews concrete artifacts (Bottleneck Map, 90-Day Risk Register, Delivery Checklist). |
| 7 | **Optional "X-Ray / Blueprint Spec" Mode (`B` key)** | Header + `/` | High | Medium | Very Low | An opt-in toggle in the header (or `B` shortcut) that overlays subtle architectural grid lines, component measurements, and audited delivery chain telemetry (`force-static`, `WCAG 2.2 AA`, `P95`) for technical buyers who love craft. |
| 8 | **Field Notes Magazine Spread + Audio Preview** | `/`, `/field-notes` | Med-High | Low-Med | Low | Upgrade `ProofOfCraftSection` into an asymmetric editorial spread featuring a lead story with an inline playable waveform preview wired to existing `/api/audio/[slug]`. |
| 9 | **Atlas "Ignite Your Sky" Interactive Teaser** | `/`, `/atlas` | Med-High | Medium | Low | Let prospective learners click 1 to 6 sample lesson stars on a mini `Salesforce Agentforce Specialist` constellation right on `/` or `/atlas` to experience the signature `check-pop` and rank progression (`Starseed` to `Explorer`) before signing in. |
| 10 | **Command-Center `⌘K` Quick Actions + Services Mega-Menu** | `Header.tsx`, `SearchOverlay.tsx` | Medium | Low | None | Upgrade the `Services` dropdown into a structured 2-column mega-menu surfacing Tools and Blueprints clearly, and add quick actions (`Toggle Blueprint Mode`, `Jump to Estimator`, `Dark Mode`) inside `⌘K`. |

---

## 4. Two Full v3 Directions & Recommended Hybrid

To evaluate distinct aesthetic and experiential postures before touching production code, two full-page interactive HTML mockups were designed and built in this folder.

### Concept A: "The Architectural Drafting Studio" (`mockup-v3-atelier.html`)
- **Posture:** Editorial confidence meets interactive engineering workbench. Light-first warm drafting paper (`#F8F6F1`) paired with Adroit Deep Navy (`#0B1D3A`) and Signal Red (`#C8102E`), plus `Newsreader` italic display accents.
- **Signature Interactions:**
  - **Asymmetric Split Hero** with a mechanical **Before / After System Architecture Sandbox** across 3 scenarios (`Salesforce Org`, `Ops & Agentforce`, `Digital Experience`).
  - **Interactive Bento Capability Grid** containing a live 3-choice Flow/Apex/Agentforce micro-heuristic, an inline manual-hours savings slider, and a clickable Delivery Chain Inspector (`LWR & Next.js`, `CDN & ISR`, `WCAG 2.2 AA`, `Security Audit`).
  - **Sprint Deliverable Scrubber** previewing actual client artifacts instead of generic numbered step cards.
  - **Magazine Field Notes Spread** with inline playable Audio Narration waveform preview + Atlas Course shelf.
  - **X-Ray Blueprint Spec Mode (`B`)** & full `⌘K` Command Palette.

### Concept B: "The Living Observatory" (`mockup-v3-observatory.html`)
- **Posture:** Makes Adroit's existing Atlas/Hubble constellation identity the unifying thread from first visit to learner profile.
- **Signature Interactions:**
  - **Custom Constellation Navigator Hero** (HTML5 `<canvas>`, adhering strictly to `design/hubble-field/direction-brief.md`: steep spectral star magnitudes OBAFGKM, diffraction spikes on brightest stars only, faint asterism lines, no cyan HUD or arcade glow). Clicking or tabbing between 5 constellations (*Platform Strategy*, *Operational Intelligence*, *Digital Experience*, *The Atlas*, *Field Notes*) updates the live Observatory Inspection Card.
  - **"Plot Your Route" Intent Switcher** below the hero that highlights matching services, focuses the right workbench tool, and guides buyers in one click.
  - **Live Architecture Workbench** (deep-navy interactive panel with working tabs for **Salesforce Automation Selector** and **Workflow Savings & Capacity Estimator** with live SVG capacity ring).
  - **The Atlas "Ignite Your Sky" Interactive Preview** where visitors can click sample lesson stars to watch them ignite in signal red with `check-pop` spring physics and advance a live preview rank badge.

### Recommended v3 Hybrid Strategy ("Atelier + Observatory")
Rather than choosing strictly one over the other, the strongest v3 production path combines the best elements of both:
1. **Use Concept A's editorial warmth, `Newsreader` + `Inter` + `Mono` hierarchy, Interactive Bento Capabilities, Sprint Scrubber, Magazine Audio Spread, and optional X-Ray Spec Mode** across the light-surface reading and consulting sections.
2. **Use Concept B's custom Constellation Navigator canvas (or Before/After + Constellation toggle)** in dark-band heroes and `/atlas`, retiring generic `tsparticles` completely, and include the **"Plot Your Route" intent bar** and **Atlas Star-Ignition teaser** so the marketing site and Atlas feel built by one studio.

---

## 5. Non-Negotiable Guardrails (Usability, Performance, Accessibility, Brand)

1. **Navigation Clarity Comes First:** Keep the 5-item primary nav (`Home`, `Services`, `Field Notes`, `The Atlas`, `Contact`), `⌘K` search, Theme toggle, and Auth control intact. Experience features must *augment* clarity, never hide links behind mystery-meat canvas clicks (every canvas node must have visible, keyboard-accessible pill tabs alongside it).
2. **Static Performance (`force-static` + ISR):** `/`, `/field-notes`, and `/atlas` must keep `export const dynamic = "force-static"` and `revalidate = 3600`. All interactive sandboxes, sliders, and canvases mount as self-contained client islands without `cookies()`, `headers()`, or `useSearchParams()`.
3. **Accessibility (WCAG 2.2 AA):** All text holds >= 4.5:1 contrast, interactive controls hold >= 44px touch targets on mobile, `:focus-visible` keeps the 2px red focus ring, and `prefers-reduced-motion: reduce` disables particle drift, parallax, and spring scales.
4. **DESIGN.md Discipline:**
   - Zero em-dashes or spaced en-dashes in copy (commas, colons, parentheses only).
   - Zero `01` / `02` / `03` heading prefixes.
   - One primary interactive accent per view (`#C8102E` light / `#F05066` dark), reconciling `#A50044` carmine drift into a single coherent brand red system or documented band alias.
   - All new tokens documented in `DESIGN.md` and validated via `npm run check:design`.

---

## 6. Phased Implementation Roadmap (Next Steps After Mockup Review)

- **Phase 1: Foundation & Polish (1 week)**
  - Activate `Newsreader` italic display accents via a semantic `.font-editorial-accent` utility.
  - Clean up `01/02/03` prefixes and em-dashes in `src/app/page.tsx`, `src/app/blueprints/page.tsx`, and `src/app/atlas/page.tsx`.
  - Upgrade `Header.tsx` Services dropdown into the structured 2-column Services + Tools + Blueprints mega-menu, and add quick actions to `SearchOverlay.tsx` (`⌘K`).
  - Replace generic Heroicons in `ServiceCard.tsx` and `Why Adroit` with bespoke geometric architectural SVG marks.

- **Phase 2: Signature Experience Islands (2 to 3 weeks)**
  - Implement the selected Hero island (System Architecture Sandbox and/or Constellation Navigator canvas) behind feature flags or directly on `/`, retiring `ParticleNetwork.tsx`.
  - Embed the compact Automation Selector + Savings Estimator micro-workbench on `/`, linking into `/tools/*` via URL query params (`encodeSelectorParams` / `encodeEstimatorParams`).
  - Replace `HOW_WE_WORK` with the interactive Sprint Artifact Scrubber, and upgrade `ProofOfCraftSection.tsx` with the Magazine Spread + inline `/api/audio/[slug]` preview.

- **Phase 3: Rollout, Delight & Verification (1 to 2 weeks)**
  - Add the optional Blueprint X-Ray Spec mode (`B` key) and Atlas Star-Ignition interactive preview on `/atlas`.
  - Update `DESIGN.md` and `src/app/globals.css`, verify `npm run check:design`, run Vitest suite, and audit Core Web Vitals + Playwright light/dark/mobile screenshots.
