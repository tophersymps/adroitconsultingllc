import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SiteFeaturesPanel from "./SiteFeaturesPanel";
import { FEATURE_FLAG_REGISTRY } from "@/lib/feature-flags";
import { __resetFeatureFlagsCacheForTests } from "@/lib/hooks/useFeatureFlags";

const INITIAL_ITEMS = FEATURE_FLAG_REGISTRY.map((def) => ({
  ...def,
  enabled: true,
  updatedAt: "2026-12-07T10:00:00.000Z",
  updatedBy: null,
}));

describe("SiteFeaturesPanel", () => {
  beforeEach(() => {
    __resetFeatureFlagsCacheForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    __resetFeatureFlagsCacheForTests();
  });

  it("loads features and toggles a flag via PATCH /api/admin/features", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          features: INITIAL_ITEMS,
          flags: {
            salesforce_automation_selector: true,
            workflow_savings_estimator: false,
            seasonal_effects: true,
            course_payments: false,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          feature: {
            ...INITIAL_ITEMS.find((d) => d.key === "seasonal_effects")!,
            enabled: false,
            updatedAt: "2026-12-07T16:40:00.000Z",
          },
          flags: {
            salesforce_automation_selector: true,
            workflow_savings_estimator: false,
            seasonal_effects: false,
            course_payments: false,
          },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<SiteFeaturesPanel />);

    const seasonalSwitch = await screen.findByRole("switch", {
      name: "Toggle Seasonal Effects",
    });
    expect(seasonalSwitch).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("switch", {
        name: "Toggle Salesforce Automation Selector",
      }),
    ).toHaveAttribute("aria-checked", "true");

    fireEvent.click(seasonalSwitch);

    await waitFor(() => {
      expect(seasonalSwitch).toHaveAttribute("aria-checked", "false");
    });
    expect(
      screen.getByText(/Seasonal Effects is now hidden on the site\./i),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/features",
      expect.objectContaining({ method: "PATCH" }),
    );
  });

  it("displays an error banner if updating a toggle fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          features: INITIAL_ITEMS,
          flags: {
            salesforce_automation_selector: true,
            workflow_savings_estimator: false,
            seasonal_effects: true,
            course_payments: false,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: "Database unavailable" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<SiteFeaturesPanel />);

    const selectorSwitch = await screen.findByRole("switch", {
      name: "Toggle Salesforce Automation Selector",
    });
    fireEvent.click(selectorSwitch);

    expect(
      await screen.findByText("Database unavailable"),
    ).toBeInTheDocument();
    expect(selectorSwitch).toHaveAttribute("aria-checked", "true");
  });
});
