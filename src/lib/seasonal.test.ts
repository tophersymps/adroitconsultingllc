import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getSeasonForDate,
  getSeasonalIntensity,
  parseSeasonOverride,
  readSeasonalEnabled,
  resolveSeason,
  SEASONAL_STORAGE_KEY,
  subscribeSeasonalEnabled,
  writeSeasonalEnabled,
} from "./seasonal";

describe("getSeasonForDate", () => {
  it("maps active months cleanly and leaves Summer quiet", () => {
    expect(getSeasonForDate(new Date(2026, 11, 1))).toBe("winter");
    expect(getSeasonForDate(new Date(2026, 11, 31))).toBe("winter");
    expect(getSeasonForDate(new Date(2027, 0, 1))).toBe("winter");
    expect(getSeasonForDate(new Date(2024, 1, 29))).toBe("winter");

    expect(getSeasonForDate(new Date(2026, 2, 1))).toBe("spring");
    expect(getSeasonForDate(new Date(2026, 3, 15))).toBe("spring");
    expect(getSeasonForDate(new Date(2026, 4, 31))).toBe("spring");

    expect(getSeasonForDate(new Date(2026, 5, 1))).toBeNull();
    expect(getSeasonForDate(new Date(2026, 6, 15))).toBeNull();
    expect(getSeasonForDate(new Date(2026, 7, 31))).toBeNull();

    expect(getSeasonForDate(new Date(2026, 8, 1))).toBe("autumn");
    expect(getSeasonForDate(new Date(2026, 9, 15))).toBe("autumn");
    expect(getSeasonForDate(new Date(2026, 10, 30))).toBe("autumn");
  });
});

describe("parseSeasonOverride & resolveSeason", () => {
  it("parses valid query overrides case-insensitively and rejects summer or unknown values", () => {
    expect(parseSeasonOverride("?season=winter")).toBe("winter");
    expect(parseSeasonOverride("?season=SPRING")).toBe("spring");
    expect(parseSeasonOverride("?foo=1&season=autumn")).toBe("autumn");
    expect(parseSeasonOverride("?season=off")).toBe("off");
    expect(parseSeasonOverride("?season=summer")).toBeNull();
    expect(parseSeasonOverride("?season=monsoon")).toBeNull();
    expect(parseSeasonOverride("")).toBeNull();
  });

  it("lets query override beat calendar date and returns null for off or Summer", () => {
    const dec = new Date(2026, 11, 4);
    const jul = new Date(2026, 6, 15);
    expect(resolveSeason(dec, "")).toBe("winter");
    expect(resolveSeason(dec, "?season=spring")).toBe("spring");
    expect(resolveSeason(dec, "?season=off")).toBeNull();
    expect(resolveSeason(dec, "?season=summer")).toBe("winter");
    expect(resolveSeason(jul, "")).toBeNull();
    expect(resolveSeason(jul, "?season=winter")).toBe("winter");
  });
});

describe("getSeasonalIntensity", () => {
  it("disables seasonal effects on exams, cram sheets, checks, certificates, admin, and labs", () => {
    expect(getSeasonalIntensity("/atlas/agentic-ai/exam")).toBe("off");
    expect(getSeasonalIntensity("/atlas/agentic-ai/exam/")).toBe("off");
    expect(getSeasonalIntensity("/atlas/sf-agentforce-specialist/cram")).toBe("off");
    expect(getSeasonalIntensity("/atlas/agentic-ai/certificate")).toBe("off");
    expect(getSeasonalIntensity("/atlas/agentic-ai/check/1")).toBe("off");
    expect(getSeasonalIntensity("/admin")).toBe("off");
    expect(getSeasonalIntensity("/admin/users")).toBe("off");
    expect(getSeasonalIntensity("/lab/hubble-field")).toBe("off");
  });

  it("uses subtle intensity on reading routes", () => {
    expect(getSeasonalIntensity("/atlas/agentic-ai/what-is-an-agent")).toBe("subtle");
    expect(getSeasonalIntensity("/atlas/agentic-ai/preview")).toBe("subtle");
    expect(getSeasonalIntensity("/field-notes/acceptance-gate-consulting-delivery-2026")).toBe("subtle");
    expect(getSeasonalIntensity("/preview/atlas/agentic-ai/what-is-an-agent")).toBe("subtle");
    expect(getSeasonalIntensity("/preview/field-notes/some-draft")).toBe("subtle");
  });

  it("uses full intensity on landing, index, service, and settings pages", () => {
    expect(getSeasonalIntensity("/")).toBe("full");
    expect(getSeasonalIntensity("/atlas")).toBe("full");
    expect(getSeasonalIntensity("/atlas/agentic-ai")).toBe("full");
    expect(getSeasonalIntensity("/field-notes")).toBe("full");
    expect(getSeasonalIntensity("/field-notes/categories")).toBe("full");
    expect(getSeasonalIntensity("/tags/salesforce")).toBe("full");
    expect(getSeasonalIntensity("/settings")).toBe("full");
    expect(getSeasonalIntensity("/contact")).toBe("full");
  });
});

describe("seasonal preference store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to enabled, persists toggles, and notifies subscribers", () => {
    expect(readSeasonalEnabled()).toBe(true);

    const listener = vi.fn();
    const unsubscribe = subscribeSeasonalEnabled(listener);

    writeSeasonalEnabled(false);
    expect(window.localStorage.getItem(SEASONAL_STORAGE_KEY)).toBe("off");
    expect(readSeasonalEnabled()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);

    writeSeasonalEnabled(true);
    expect(window.localStorage.getItem(SEASONAL_STORAGE_KEY)).toBe("on");
    expect(readSeasonalEnabled()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    writeSeasonalEnabled(false);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
