/**
 * Header — public mobile nav toggle tests (t_c4c0a710).
 *
 * The public Header ships a mobile hamburger drawer below md. This suite
 * locks the WAI-ARIA disclosure contract at the component level so the
 * touch-target hardening (mobile sweep) can't regress the toggle behavior:
 * the hamburger exposes `aria-controls="mobile-nav"` + a synced
 * `aria-expanded`, opening renders the drawer, and tapping a drawer link
 * closes it. The drawer is fully server-render-coupled state (no API), so
 * the assertions run headless without a viewport.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Header from "./Header";
import { ThemeProvider } from "@/components/Theme/ThemeProvider";
import { DEFAULT_FEATURE_FLAGS } from "@/lib/feature-flags";
import {
  __resetFeatureFlagsCacheForTests,
  setCachedFeatureFlags,
} from "@/lib/hooks/useFeatureFlags";

vi.mock("next/navigation", () => ({
  usePathname: () => "/field-notes",
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, isLoading: false, refresh: vi.fn() }),
  notifyAuthChanged: vi.fn(),
}));

function renderHeader() {
  return render(
    <ThemeProvider>
      <Header />
    </ThemeProvider>,
  );
}

describe("Header mobile nav toggle (t_c4c0a710)", () => {
  beforeEach(() => {
    __resetFeatureFlagsCacheForTests();
  });

  it("renders a hamburger wired to the mobile drawer via aria-controls/aria-expanded", () => {
    renderHeader();
    const hamburger = screen.getByRole("button", { name: "Toggle menu" });
    expect(hamburger).toHaveAttribute("aria-controls", "mobile-nav");
    expect(hamburger).toHaveAttribute("aria-expanded", "false");
    // Drawer is closed on load.
    expect(screen.queryByRole("navigation", { name: "Mobile" })).toBeNull();
  });

  it("stacks the three bars vertically (flex-col) so the hamburger glyph renders as stacked lines, not one long row (t_ec2ae7ae)", () => {
    renderHeader();
    const hamburger = screen.getByRole("button", { name: "Toggle menu" });
    // Regression lock for the live deploy bug: the toggle was inline-flex
    // without flex-col, so its three 20x2px bars laid out side-by-side as a
    // single ~60px horizontal line. flex-col restores vertical stacking.
    expect(hamburger.className).toContain("inline-flex");
    expect(hamburger.className).toContain("flex-col");
    // Touch target preserved (WCAG 2.5.8): min-w-[44px] h-11 unchanged.
    expect(hamburger.className).toContain("min-w-[44px]");
    expect(hamburger.className).toContain("h-11");
    // Exactly three bars inside the toggle.
    expect(hamburger.querySelectorAll("span")).toHaveLength(3);
  });

  it("opens the drawer and flips aria-expanded on tap", async () => {
    const user = userEvent.setup();
    renderHeader();
    const hamburger = screen.getByRole("button", { name: "Toggle menu" });

    await user.click(hamburger);
    expect(hamburger).toHaveAttribute("aria-expanded", "true");
    const drawer = screen.getByRole("navigation", { name: "Mobile" });
    expect(drawer).toHaveAttribute("id", "mobile-nav");
    // Unified nav surface present inside the drawer (Home is the marketing root).
    expect(
      within(drawer).getByRole("link", { name: "Home" }),
    ).toBeInTheDocument();
  });

  it("closes the drawer when a drawer link is tapped", async () => {
    const user = userEvent.setup();
    renderHeader();
    const hamburger = screen.getByRole("button", { name: "Toggle menu" });

    await user.click(hamburger);
    expect(hamburger).toHaveAttribute("aria-expanded", "true");
    const drawer = screen.getByRole("navigation", { name: "Mobile" });
    expect(drawer).toBeInTheDocument();

    await user.click(within(drawer).getByRole("link", { name: "Home" }));
    expect(hamburger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Mobile" })).toBeNull();
  });

  it("keeps the drawer closed after re-opening + toggling back", async () => {
    const user = userEvent.setup();
    renderHeader();
    const hamburger = screen.getByRole("button", { name: "Toggle menu" });

    await user.click(hamburger);
    expect(hamburger).toHaveAttribute("aria-expanded", "true");
    await user.click(hamburger);
    expect(hamburger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Mobile" })).toBeNull();
  });
});

describe("Header disclosure Escape-close + focus management (t_befe5aac F1)", () => {
  it("closes the mobile drawer on Escape and returns focus to the hamburger", async () => {
    const user = userEvent.setup();
    renderHeader();
    const hamburger = screen.getByRole("button", { name: "Toggle menu" });

    await user.click(hamburger);
    expect(hamburger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("navigation", { name: "Mobile" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(hamburger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Mobile" })).toBeNull();
    expect(hamburger).toHaveFocus();
  });

  it("closes the mobile drawer on Escape fired from inside (a drawer link) and refocuses the toggle", async () => {
    const user = userEvent.setup();
    renderHeader();
    const hamburger = screen.getByRole("button", { name: "Toggle menu" });

    await user.click(hamburger);
    const drawer = screen.getByRole("navigation", { name: "Mobile" });
    // Focus lands on a drawer link (the Escape handler lives on the panel).
    within(drawer).getByRole("link", { name: "Home" }).focus();
    expect(within(drawer).getByRole("link", { name: "Home" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(hamburger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Mobile" })).toBeNull();
    expect(hamburger).toHaveFocus();
  });

  it("closes the desktop Services disclosure on Escape and returns focus to the Services trigger", async () => {
    const user = userEvent.setup();
    renderHeader();
    const services = screen.getByRole("button", { name: /services/i });

    // Keyboard activation: focus the trigger and press Enter (no mouseenter,
    // which would hover-open and leave onClick to toggle it back closed).
    services.focus();
    await user.keyboard("{Enter}");
    expect(services).toHaveAttribute("aria-expanded", "true");
    // A service link is exposed (the disclosure panel is open).
    expect(screen.getByRole("link", { name: "Salesforce Platform Strategy" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(services).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Salesforce Platform Strategy" })).toBeNull();
    expect(services).toHaveFocus();
  });

  it("keeps service links reachable by Tab while the disclosure is open and aria-expanded stays in sync", async () => {
    const user = userEvent.setup();
    renderHeader();
    const services = screen.getByRole("button", { name: /services/i });

    services.focus();
    await user.keyboard("{Enter}");
    expect(services).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("link", { name: "Salesforce Platform Strategy" }),
    ).toBeInTheDocument();

    // Tab from the open trigger moves focus forward onto the first disclosure link.
    await user.tab();
    expect(screen.getByRole("link", { name: "Salesforce Platform Strategy" })).toHaveFocus();
    expect(
      screen.getByRole("link", { name: "Architecture Blueprints" }),
    ).toHaveAttribute("href", "/blueprints");
    expect(
      screen.getByRole("link", { name: "Salesforce Automation Selector" }),
    ).toHaveAttribute("href", "/tools/automation-selector");
    // Toggling the trigger again keeps aria-expanded accurate.
    await user.click(services);
    expect(services).toHaveAttribute("aria-expanded", "false");
  });

  it("includes Architecture Blueprints in the mobile drawer navigation", async () => {
    const user = userEvent.setup();
    renderHeader();
    await user.click(screen.getByRole("button", { name: "Toggle menu" }));
    const drawer = screen.getByRole("navigation", { name: "Mobile" });
    expect(
      within(drawer).getByRole("link", { name: "Architecture Blueprints" }),
    ).toHaveAttribute("href", "/blueprints");
    expect(
      within(drawer).getByRole("link", { name: "Salesforce Automation Selector" }),
    ).toHaveAttribute("href", "/tools/automation-selector");
  });

  it("hides Salesforce Automation Selector in desktop and mobile nav when feature flag is disabled", async () => {
    setCachedFeatureFlags({
      ...DEFAULT_FEATURE_FLAGS,
      salesforce_automation_selector: false,
    });
    const user = userEvent.setup();
    renderHeader();

    const services = screen.getByRole("button", { name: /services/i });
    services.focus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("link", { name: "Salesforce Platform Strategy" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Salesforce Automation Selector" }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", { name: "Workflow Savings Estimator" }),
    ).toBeNull();

    await user.click(screen.getByRole("button", { name: "Toggle menu" }));
    const drawer = screen.getByRole("navigation", { name: "Mobile" });
    expect(
      within(drawer).queryByRole("link", {
        name: "Salesforce Automation Selector",
      }),
    ).toBeNull();
    expect(
      within(drawer).queryByRole("link", {
        name: "Workflow Savings Estimator",
      }),
    ).toBeNull();
    __resetFeatureFlagsCacheForTests();
  });

  it("shows Workflow Savings Estimator under Operational Intelligence when feature flag is enabled", async () => {
    setCachedFeatureFlags({
      ...DEFAULT_FEATURE_FLAGS,
      workflow_savings_estimator: true,
    });
    const user = userEvent.setup();
    renderHeader();

    const services = screen.getByRole("button", { name: /services/i });
    services.focus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("link", { name: "Workflow Savings Estimator" }),
    ).toHaveAttribute("href", "/tools/workflow-savings-estimator");

    await user.click(screen.getByRole("button", { name: "Toggle menu" }));
    const drawer = screen.getByRole("navigation", { name: "Mobile" });
    expect(
      within(drawer).getByRole("link", { name: "Workflow Savings Estimator" }),
    ).toHaveAttribute("href", "/tools/workflow-savings-estimator");
    __resetFeatureFlagsCacheForTests();
  });
});