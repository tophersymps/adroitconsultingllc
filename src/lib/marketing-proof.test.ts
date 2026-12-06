import { describe, it, expect } from "vitest";
import { PUBLICLY_LAUNCHED_SERIES } from "./atlas-launch";
import {
  DIGITAL_EXPERIENCE_PROOF_SLUGS,
  HOME_PROOF_SLUGS,
  OPERATIONAL_INTELLIGENCE_PROOF_SLUGS,
  PLATFORM_STRATEGY_PROOF_SLUGS,
  PUBLIC_ATLAS_SPOTLIGHTS,
  resolveProofPosts,
} from "./marketing-proof";

describe("marketing-proof curated references", () => {
  it("resolves every curated Field Notes slug to a published post", () => {
    const groups = [
      HOME_PROOF_SLUGS,
      PLATFORM_STRATEGY_PROOF_SLUGS,
      OPERATIONAL_INTELLIGENCE_PROOF_SLUGS,
      DIGITAL_EXPERIENCE_PROOF_SLUGS,
    ];

    for (const slugs of groups) {
      const resolved = resolveProofPosts(slugs);
      expect(resolved).toHaveLength(slugs.length);
      for (const post of resolved) {
        expect(post.title.length).toBeGreaterThan(0);
        expect(post.excerpt.length).toBeGreaterThan(0);
      }
    }
  });

  it("references only publicly launched Atlas series (never stealth series)", () => {
    const allowed = new Set<string>(PUBLICLY_LAUNCHED_SERIES);
    for (const path of Object.values(PUBLIC_ATLAS_SPOTLIGHTS)) {
      expect(allowed.has(path.slug)).toBe(true);
    }
  });
});
