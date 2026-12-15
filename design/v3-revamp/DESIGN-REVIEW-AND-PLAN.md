# Adroit Consulting: v3 Design Review & Kinetic Weave Plan

**Branch:** `v3_DesignRevamp`  
**Scope:** Focused design review, legacy constellation cleanup findings, and two browser-verified Kinetic Weave v3 variations  
**Constraint:** Analysis, planning, ideas, and mockups first (no production edits in `src/`, `DESIGN.md`, or `CHANGELOG.md`)

---

## 1. Correction & Legacy Cleanup Finding

The team retired the constellation / starfield visual direction previously used for learner progression. During our codebase audit, we confirmed that legacy constellation modules remain wired into live routes:
- `src/app/profile/page.tsx` (lines 18, 19, 43, 98) still imports and renders `LockedSkyTeaser` and `FullSkySection` (which renders `ProfileCyberConstellation.tsx`).
- `src/app/lab/hubble-field/` and `src/components/Constellations/` remain active in the source tree.

**Action for implementation phase:** Remove those remaining constellation imports and legacy lab routes when implementing v3. Both Kinetic Weave variations contain zero constellation or starfield motifs.

---

## 2. Why Current v2 (and Standard Redesigns) Feel Like a Safe B2B Template

Adroit v2 has strong engineering fundamentals: semantic tokens in `src/app/globals.css`, `force-static` + ISR caching on public hubs, WCAG 2.2 AA contrast discipline, and real product depth (Automation Selector, Workflow Savings Estimator, 3-page Blueprints, 200+ Field Notes with audio narration, and The Atlas).

Yet when an executive or technical buyer lands on `/`, the page feels clean rather than unforgettable:
1. **Predictable SaaS Vertical Rhythm (`src/app/page.tsx`):** Dark orb + generic `tsparticles` hero, centered 3-line statement, 3 Heroicon cards, 3 numbered steps (`01/02/03`), 3+2 proof cards, 3 centered icon columns, and a dark footer CTA.
2. **Untapped Brand Geometry:** Adroit's emblem (`public/adroit-logo-fullcolor-256.png`) is a sharp **interlocking 45-degree diamond A+C weave**. Replacing generic orbs and `tsparticles` with physics, lattices, and signal pulses derived directly from that weave creates instant brand ownership.
3. **Static Below-the-Fold Diagrams:** Flat boxes fail to match a kinetic hero. Live 60fps HTML5 Canvas simulations let buyers watch Flow collisions resolve, test AI confidence gates, and explore edge delivery.
4. **Surface Contrast & Reading Discipline:** Warm/off-white surfaces soften the institutional edge. Deep obsidian-navy (`#050B16` / `#0B1D3A`) drives dramatic marketing sections, while **pure crisp white (`#FFFFFF`)** anchors the Editorial Reading Sanctuary for Field Notes and The Atlas.
5. **DESIGN.md Rule Drift:** `src/app/page.tsx`, `src/app/blueprints/page.tsx`, and `src/app/atlas/page.tsx` contain `01/02/03` step prefixes and em-dashes disallowed by `DESIGN.md`.

---

## 3. Two Elevated Variations of "The Kinetic Weave"

### Variation 1A: "Obsidian Horizon" (`mockup-v3-weave-obsidian.html`)
- **Hero:** Asymmetric 100vh 3D Diamond-Weave Physics Hero with dual interlocking A+C diamond strands, racing crimson/ice signal pulses, pointer spotlight, and a **Chaos to Orchestrated** morph dock.
- **Below-the-Fold Immersion:**
  - **Live 60fps Animated Canvas Client Story Stage:** Scroll-choreographed 3-chapter stage (`IntersectionObserver` + clickable pills) featuring a live `Fragmented Collisions` vs. `Ordered Domain Lanes` toggle, a real-time **AI Confidence Threshold Slider (`75%`–`98%`)** splitting Outbox vs. Human Review packets, and animated Edge verification rings.
  - **3D Perspective-Tilt Specular Monolith Cards** with an expandable Studio Deep-Dive Drawer.
  - **Interactive Client Diagnostic & 90-Day Console** pairing Primary Bottleneck + Organization Scale (`Growth`, `Mid-Market`, `Enterprise`).
  - **Crisp Pure-White (`#FFFFFF`) Editorial Reading Sanctuary** for Field Notes (with inline playable Audio Narration waveform) and The Atlas curricula.

### Variation 1B: "Editorial Monolith" (`mockup-v3-weave-editorial.html`)
- **Hero:** Centered monumental 100vh 3D Diamond Core behind a protective obsidian radial scrim, paired with **4 Interactive Lens Pills** (`All Systems`, `Salesforce Core`, `AI & Operations`, `Digital Experience`) that shift the lattice spectrum, speed, and live executive readout.
- **Below-the-Fold Immersion:**
  - **Widescreen Cinema Architecture Reel:** Full-width 60fps animated `<canvas>` simulation across 3 core engineering patterns with an integrated **Legacy vs. Adroit v3** live toggle.
  - **Embedded Two-Tool Client Workbench:** Interactive tabs for the **Salesforce Automation Selector** and **Workflow Savings & Capacity Estimator** (with animated SVG radial capacity ring).
  - **Horizontal Engagement Cadence** (`Discovery Call`, `Fixed-Scope Diagnostic`, `Focused Delivery Sprints` with zero `01/02/03` prefixes) and **Pure-White (`#FFFFFF`) Editorial Reading Sanctuary**.

---

## 4. Usability, Performance & DESIGN.md Guardrails

1. **Effortless Navigability:** Crisp sticky 5-item primary nav (`Home`, `Services` 2-column Mega-Menu, `Field Notes`, `The Atlas`, `Contact`), `⌘K` Command Center, Theme toggle, and primary CTA.
2. **Static Performance (`force-static` + ISR):** Keep `export const dynamic = "force-static"` and `revalidate = 3600` on `/`, `/field-notes`, and `/atlas`. All physics and simulation canvases hydrate as isolated client islands.
3. **Accessibility & Motion Discipline:** Every interactive canvas includes keyboard-accessible sibling controls, WCAG 2.2 AA contrast across obsidian and pure-white surfaces, `prefers-reduced-motion: reduce` fallbacks, and opt-in Web Audio synth muted by default.
4. **DESIGN.md Compliance:** Zero em-dashes or spaced en-dashes, zero `01`/`02`/`03` prefixes, zero warm beige/off-white surfaces, and semantic tokens throughout.
