import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider } from "@/components/Theme/ThemeProvider";
import SeasonalEffects from "./SeasonalEffects";
import SeasonalToggle from "./SeasonalToggle";
import { SEASONAL_STORAGE_KEY, writeSeasonalEnabled } from "@/lib/seasonal";
import { DEFAULT_FEATURE_FLAGS } from "@/lib/feature-flags";
import {
  __resetFeatureFlagsCacheForTests,
  setCachedFeatureFlags,
} from "@/lib/hooks/useFeatureFlags";

let mockPathname = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

function installMatchMedia(reducedMotion = false) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches:
        query === "(prefers-reduced-motion: reduce)" ? reducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

describe("SeasonalEffects", () => {
  beforeEach(() => {
    mockPathname = "/";
    window.localStorage.clear();
    window.history.replaceState({}, "", "/");
    installMatchMedia(false);
    __resetFeatureFlagsCacheForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    window.history.replaceState({}, "", "/");
    vi.restoreAllMocks();
    __resetFeatureFlagsCacheForTests();
  });

  it("renders a full-intensity seasonal canvas on landing pages", () => {
    window.history.replaceState({}, "", "/?season=winter");
    const { container } = render(
      <ThemeProvider>
        <SeasonalEffects />
      </ThemeProvider>,
    );
    const canvas = container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("data-season")).toBe("winter");
    expect(canvas?.getAttribute("data-intensity")).toBe("full");
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    expect(canvas?.className).toContain("z-30");
    expect(canvas?.className).not.toContain("z-40");
  });

  it("uses subtle intensity on reading pages and turns off on exams, cram, admin, and labs", () => {
    window.history.replaceState({}, "", "/atlas/agentic-ai/what-is-an-agent?season=autumn");
    mockPathname = "/atlas/agentic-ai/what-is-an-agent";
    const { container, rerender } = render(
      <ThemeProvider>
        <SeasonalEffects />
      </ThemeProvider>,
    );
    expect(container.querySelector("canvas")?.getAttribute("data-intensity")).toBe("subtle");
    expect(container.querySelector("canvas")?.getAttribute("data-season")).toBe("autumn");

    for (const offPath of [
      "/atlas/agentic-ai/exam",
      "/atlas/salesforce-data-architect/cram",
      "/admin/courses",
      "/lab/hubble-field",
    ]) {
      mockPathname = offPath;
      rerender(
        <ThemeProvider>
          <SeasonalEffects />
        </ThemeProvider>,
      );
      expect(container.querySelector("canvas")).toBeNull();
    }
  });

  it("skips Summer quiet months unless previewed with a valid season", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
    const { container } = render(
      <ThemeProvider>
        <SeasonalEffects />
        <SeasonalToggle variant="settings" />
      </ThemeProvider>,
    );
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.getByText(/Summer.*Quiet/i)).toBeInTheDocument();
  });

  it("respects ?season=off and prefers-reduced-motion", () => {
    window.history.replaceState({}, "", "/?season=off");
    const { container, rerender } = render(
      <ThemeProvider>
        <SeasonalEffects />
      </ThemeProvider>,
    );
    expect(container.querySelector("canvas")).toBeNull();

    window.history.replaceState({}, "", "/?season=spring");
    installMatchMedia(true);
    rerender(
      <ThemeProvider>
        <SeasonalEffects />
      </ThemeProvider>,
    );
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("syncs footer and settings toggles with the canvas live and handles pointer/scroll events", () => {
    window.history.replaceState({}, "", "/?season=spring");
    const { container } = render(
      <ThemeProvider>
        <SeasonalEffects />
        <SeasonalToggle variant="footer" />
        <SeasonalToggle variant="settings" />
      </ThemeProvider>,
    );

    expect(container.querySelector("canvas")).not.toBeNull();
    fireEvent.pointerMove(window, { clientX: 200, clientY: 300 });
    fireEvent.scroll(window);
    fireEvent.pointerLeave(window);

    const switches = screen.getAllByRole("switch");
    expect(switches).toHaveLength(2);
    expect(switches[0]).toHaveAttribute("aria-checked", "true");
    expect(switches[1]).toHaveAttribute("aria-checked", "true");

    // Turn off via footer toggle -> updates settings toggle + removes canvas
    fireEvent.click(switches[0]);
    expect(window.localStorage.getItem(SEASONAL_STORAGE_KEY)).toBe("off");
    expect(switches[0]).toHaveAttribute("aria-checked", "false");
    expect(switches[1]).toHaveAttribute("aria-checked", "false");
    expect(container.querySelector("canvas")).toBeNull();

    // Turn back on via settings toggle -> restores canvas
    fireEvent.click(switches[1]);
    expect(window.localStorage.getItem(SEASONAL_STORAGE_KEY)).toBe("on");
    expect(switches[0]).toHaveAttribute("aria-checked", "true");
    expect(container.querySelector("canvas")).not.toBeNull();
  });

  it("disables toggles cleanly when prefers-reduced-motion is active", () => {
    installMatchMedia(true);
    writeSeasonalEnabled(true);
    render(
      <ThemeProvider>
        <SeasonalToggle variant="footer" />
        <SeasonalToggle variant="settings" />
      </ThemeProvider>,
    );

    for (const sw of screen.getAllByRole("switch")) {
      expect(sw).toBeDisabled();
      expect(sw).toHaveAttribute("aria-checked", "false");
    }
  });

  it("hides canvas and toggles site-wide when admin seasonal_effects flag is false", () => {
    window.history.replaceState({}, "", "/?season=winter");
    setCachedFeatureFlags({
      ...DEFAULT_FEATURE_FLAGS,
      seasonal_effects: false,
    });
    const { container } = render(
      <ThemeProvider>
        <SeasonalEffects />
        <SeasonalToggle variant="footer" />
        <SeasonalToggle variant="settings" />
      </ThemeProvider>,
    );
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
  });
});
