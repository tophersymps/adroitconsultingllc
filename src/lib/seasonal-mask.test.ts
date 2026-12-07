import { describe, it, expect } from "vitest";
import {
  FEATHER_X_PX,
  INSET_PX,
  calcMaskVisibility,
  collectSeasonalMaskZones,
  type SeasonalMaskZones,
} from "./seasonal-mask";

describe("calcMaskVisibility", () => {
  const zones: SeasonalMaskZones = {
    heroRects: [{ left: 200, top: 64, right: 920, bottom: 380 }],
    maskRects: [{ left: 200, top: 420, right: 920, bottom: 1400 }],
  };

  it("always returns 1 inside hero rectangles even if overlapping a mask rect", () => {
    const overlapping: SeasonalMaskZones = {
      heroRects: [{ left: 200, top: 64, right: 920, bottom: 480 }],
      maskRects: [{ left: 200, top: 420, right: 920, bottom: 1400 }],
    };
    expect(calcMaskVisibility(560, 450, overlapping)).toBe(1);
    expect(calcMaskVisibility(350, 200, zones)).toBe(1);
  });

  it("returns 0 inside the inset core of a mask rectangle", () => {
    expect(calcMaskVisibility(560, 700, zones)).toBe(0);
    expect(calcMaskVisibility(200 + INSET_PX, 420 + INSET_PX, zones)).toBe(0);
    expect(calcMaskVisibility(920 - INSET_PX, 1400 - INSET_PX, zones)).toBe(0);
  });

  it("returns 1 in side gutters outside the feather band", () => {
    expect(calcMaskVisibility(50, 700, zones)).toBe(1);
    expect(calcMaskVisibility(1100, 700, zones)).toBe(1);
    const leftEdgeOuter = 200 + INSET_PX - FEATHER_X_PX;
    expect(calcMaskVisibility(leftEdgeOuter, 700, zones)).toBe(1);
  });

  it("fades smoothly and monotonically across the feather band", () => {
    const innerLeft = 200 + INSET_PX;
    const mid = calcMaskVisibility(innerLeft - FEATHER_X_PX * 0.5, 700, zones);
    const closer = calcMaskVisibility(innerLeft - FEATHER_X_PX * 0.25, 700, zones);
    const farther = calcMaskVisibility(innerLeft - FEATHER_X_PX * 0.75, 700, zones);

    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(closer).toBeLessThan(mid);
    expect(mid).toBeLessThan(farther);
  });
});

describe("collectSeasonalMaskZones", () => {
  function mockRect(left: number, top: number, right: number, bottom: number) {
    return {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
      x: left,
      y: top,
      toJSON: () => ({}),
    };
  }

  it("collects explicit data-seasonal-hero and data-seasonal-mask with scroll offsets", () => {
    document.body.innerHTML = `
      <main>
        <div id="hero" data-seasonal-hero="true">Hero</div>
        <div id="body" data-seasonal-mask="true">Body</div>
      </main>
    `;
    document.getElementById("hero")!.getBoundingClientRect = () =>
      mockRect(100, -50, 900, 200);
    document.getElementById("body")!.getBoundingClientRect = () =>
      mockRect(100, 220, 900, 900);

    const zones = collectSeasonalMaskZones(document, 10, 200);
    expect(zones.heroRects).toEqual([
      { left: 110, top: 150, right: 910, bottom: 400 },
    ]);
    expect(zones.maskRects).toEqual([
      { left: 110, top: 420, right: 910, bottom: 1100 },
    ]);
  });

  it("falls back to main article / form when no explicit data-seasonal-mask exists", () => {
    document.body.innerHTML = `
      <main>
        <article id="article">Reading column</article>
        <form id="contact-form">Contact form</form>
      </main>
    `;
    document.getElementById("article")!.getBoundingClientRect = () =>
      mockRect(240, 120, 960, 800);
    document.getElementById("contact-form")!.getBoundingClientRect = () =>
      mockRect(240, 820, 960, 1100);

    const zones = collectSeasonalMaskZones(document, 0, 0);
    expect(zones.heroRects).toEqual([]);
    expect(zones.maskRects).toEqual([
      { left: 240, top: 120, right: 960, bottom: 800 },
      { left: 240, top: 820, right: 960, bottom: 1100 },
    ]);
  });
});
