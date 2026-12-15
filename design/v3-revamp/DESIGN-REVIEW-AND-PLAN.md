# Adroit Consulting: v3 Design Review & Immersive Experience Plan

**Branch:** `v3_DesignRevamp`  
**Scope:** Focused design review, legacy cleanup findings, immersive experience ideation, and two full-viewport interactive v3 mockups  
**Constraint:** Analysis, planning, ideas, and mockups first (no production edits in `src/`, `DESIGN.md`, or `CHANGELOG.md`)

---

## 1. Correction & Legacy Cleanup Finding

The team retired the constellation / starfield visual direction previously used for learner progression. During our codebase audit, we confirmed that legacy constellation modules remain wired into live routes:
- `src/app/profile/page.tsx` (lines 18, 19, 43, 98) still imports and renders `LockedSkyTeaser` and `FullSkySection` (which renders `ProfileCyberConstellation.tsx`).
- `src/app/lab/hubble-field/` and `src/components/Constellations/` remain active in the source tree.

**Action for implementation phase:** Remove those remaining constellation imports and legacy lab routes when implementing v3. Both v3 concepts below contain zero constellation or starfield motifs.

---

## 2. Why Current v2 (and Standard Redesigns) Feel Like a Safe B2B Template

Adroit v2 has strong engineering discipline: semantic tokens in `src/app/globals.css`, `force-static` + ISR caching on public hubs, WCAG 2.2 AA contrast discipline, and genuine product depth (Automation Selector, Workflow Savings Estimator, 3-page Blueprints, 200+ Field Notes with audio narration, and The Atlas).

Yet when an executive or technical buyer lands on `/`, the page feels clean rather than unforgettable:
1. **Predictable SaaS Vertical Rhythm (`src/app/page.tsx`):** Dark orb + generic `tsparticles` hero, centered 3-line statement, 3 Heroicon cards, 3 numbered steps (`01/02/03`), 3+2 proof cards, 3 centered icon columns, and a dark footer CTA. Small inline tabs or sliders on top of that layout still read like a tidy template.
2. **Untapped Brand Geometry:** Adroit's actual emblem (`public/adroit-logo-fullcolor-256.png`) is a sharp **interlocking 45-degree diamond A+C weave**. None of that geometric tension or depth drives the visual world.
3. **No Immersive Narrative Arc:** Buyers read bullet lists about untangling Salesforce sprawl, confining AI inside deterministic guardrails, and accelerating digital portals, instead of being visually drawn through that transformation.
4. **Palette & Typographic Restraint:** Warm/off-white surfaces soften the institutional edge. Deep obsidian-navy (`#050B16` / `#0B1D3A`) paired with pure crisp white (`#FFFFFF`), ice steel (`#38BDF8`), Adroit Signal Crimson (`#C8102E`), and `Newsreader` italic accents creates immediate flagship gravity.
5. **DESIGN.md Rule Drift:** `src/app/page.tsx`, `src/app/blueprints/page.tsx`, and `src/app/atlas/page.tsx` contain `01/02/03` step prefixes and em-dashes disallowed by `DESIGN.md`.

---

## 3. What Creates True "That Was an Experience" Immersion

Drawing a client in without sacrificing navigability relies on four synchronized qualities:
1. **100vh Spatial Opening:** Replace passive floating orbs with a live, volumetric 3D-projected visual world derived directly from Adroit's **45-degree diamond A-C weave** or an interactive **2.5D Isometric Operations Campus**.
2. **Scroll-Choreographed Storytelling (Zero Scroll-Jacking):** Native vertical scrolling drives a sticky, live-morphing visual stage alongside concise executive chapters, so every scroll feels responsive and purposeful.
3. **Physical Tactile Inspection:** Draggable architectural X-ray curtains, 3D specular-sheen monolith cards, live load-spike simulations, and modular 2.5D stack builders make technical architecture feel tangible.
4. **Atmospheric Restraint & Optional Audio Feedback:** Pure obsidian-navy + pure white contrast (no beige or off-white), crisp 5-item navigation + Services Mega-Menu + `⌘K` Command Center, and optional Web Audio tactile synth feedback (muted by default).

---

## 4. Two Full Immersive v3 Concepts

### Concept 1: "The Kinetic Weave: Cinematic Spatial Showcase" (`mockup-v3-kinetic-weave.html`)
- **Palette:** Deep obsidian-navy default (`#050B16`) with crisp pure-white (`#FFFFFF`) light mode toggle, liquid glass surfaces, steel ice (`#38BDF8`), and Adroit Signal Crimson (`#C8102E`).
- **Immersive Highlights:**
  1. **100vh 3D Diamond-Weave Physics Hero:** ~160 luminous 3D-projected diamond facets and interlocking beams orbit with pointer parallax and volumetric crimson/ice light. Dragging the **Chaos to Orchestrated** morph scrubber (or clicking **"Orchestrate System"**) sweeps scattered fragments via spring physics into a rotating **3D Interlocking Adroit Diamond Core** while executive metrics animate.
  2. **Scroll-Choreographed Client Story Chapters:** Three concise chapters (*Untangle the Core*, *Guarded Intelligence*, *Velocity That Converts*) paired with a sticky, live-morphing visual stage driven by `IntersectionObserver` + instant chapter pills.
  3. **3D Perspective-Tilt Specular Monolith Cards:** Real pointer-tracked `rotateX/rotateY` tilt, cursor-following edge sheen, and an expandable **Studio Deep-Dive Drawer** linking to Automation Selector, Savings Estimator, and Blueprints.
  4. **90-Day Modernization Simulator:** Interactive client console where selecting a primary bottleneck assembles a real-time 90-day roadmap (*2-Week Diagnostic -> Sprint 1 -> Sprint 2 -> Enablement*) with exact client-owned deliverables.
  5. **Editorial Showcase:** Real Field Notes with playable **Audio Narration waveform preview** + Atlas curriculum cards.

### Concept 2: "The Living Isometric Campus: Interactive 2.5D Spatial World" (`mockup-v3-isometric-world.html`)
- **Palette:** Deep obsidian-navy default (`#050C1A`) with pure crisp white (`#FFFFFF`) light mode toggle, crisp architectural gridlines, and signal crimson conduits.
- **Immersive Highlights:**
  1. **100vh Interactive 2.5D Isometric Operations Campus:** Four connected zones (*CRM Core Tower*, *Automation Engine*, *Experience Pavilion*, *Knowledge Vault*) with live flowing data packets, pointer parallax, clickable building elevation, and a live simulation pair: **"Simulate Load Spike"** vs. **"Deploy Adroit Architecture"** (which raises a glowing Outbox & Guardrail prism out of the floor with spring physics).
  2. **Full-Bleed Draggable Architectural X-Ray Curtain:** Slide a glowing crimson handle (mouse, touch, or keyboard arrows) smoothly between *Legacy Workarounds* and *Adroit Coordinated Architecture*.
  3. **2.5D "Assemble Your Architecture" Modular Tower Pedestal:** Click capability modules to physically drop and snap crisp 2.5D isometric blocks onto a glowing pedestal with spring bounce, generating a live **Engagement Scope & Blueprint PDF Match**.
  4. **3D Fanned Physical Monograph Gallery:** Hover to fan real Field Notes monographs in 3D perspective, and click to pull and flip between Cover Summary and Architecture Takeaway.

---

## 5. Usability, Performance & DESIGN.md Guardrails

1. **Effortless Navigability:** Keep the sticky 5-item primary nav (`Home`, `Services` 2-column Mega-Menu, `Field Notes`, `The Atlas`, `Contact`), `⌘K` Command Center, Theme toggle, and primary CTA clear at every scroll depth.
2. **Static Performance (`force-static` + ISR):** Keep `export const dynamic = "force-static"` and `revalidate = 3600` on `/`, `/field-notes`, and `/atlas`. All canvases and interactive stages hydrate as isolated client islands.
3. **Accessibility & Motion Discipline:** Every canvas action has a keyboard-accessible sibling control (`Tab`, `Enter`, Left/Right arrows), WCAG 2.2 AA contrast holds across both themes, `prefers-reduced-motion: reduce` halts continuous motion cleanly, and Web Audio synth stays muted until explicitly enabled.
4. **DESIGN.md Compliance:** Zero em-dashes or spaced en-dashes, zero `01`/`02`/`03` prefixes, zero warm beige/off-white surfaces, and semantic tokens throughout.
