/**
 * page.test.tsx — /contact client success check (t_4e558b40, t_cff95740 finding 1).
 *
 * Regression lock for the client branch logic: `/api/contact` returns
 * `{ ok: true }` on success (ContactSubmitResult contract), so the client must
 * gate on `json.ok`, not `json.success`. Previously `!json.success` was always
 * true, making the "Thank you for your inquiry" success panel unreachable.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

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

// Marketing chrome renders real HTML via framer-motion; stub it to keep the
// test focused on the contact form branch logic and avoid motion/effect deps.
vi.mock("@/components/Marketing/MarketingPage", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="marketing-page">{children}</div>
  ),
}));
vi.mock("@/components/Marketing/sections/HeroSection", () => ({
  default: () => <div data-testid="hero" />,
}));
vi.mock("@/components/Marketing/sections/SectionContainer", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="section">{children}</div>
  ),
}));
vi.mock("@/components/Marketing/effects/ScrollReveal", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="reveal">{children}</div>
  ),
}));
vi.mock("next/script", () => ({
  default: () => null,
}));

import Contact from "./page";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("/contact client success check (t_4e558b40)", () => {
  it("shows the success panel when the API returns { ok: true }", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(<Contact />);
    const form = container.querySelector("form")!;
    fireEvent.submit(form);

    // Success panel becomes reachable — this is the regression being locked.
    expect(await screen.findByText("Thank you for your inquiry")).toBeInTheDocument();
    expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contact",
      expect.objectContaining({ method: "POST" }),
    );

    vi.unstubAllGlobals();
  });

  it("shows the error panel when the API returns { ok: false }", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ ok: false, error: "reCAPTCHA verification failed. Please try again.", status: 400 }),
      }),
    );

    const { container } = render(<Contact />);
    fireEvent.submit(container.querySelector("form")!);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("reCAPTCHA verification failed. Please try again.");
    expect(screen.queryByText("Thank you for your inquiry")).not.toBeInTheDocument();

    vi.unstubAllGlobals();
  });
});

describe("/contact submit status announcement (t_befe5aac F2)", () => {
  it("announces the error via role=alert", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ ok: false, error: "Something went wrong. Please try again.", status: 400 }),
      }),
    );
    const { container } = render(<Contact />);
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
    vi.unstubAllGlobals();
  });

  it("announces success via role=status and moves focus to the success region", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }),
    );
    const { container } = render(<Contact />);
    fireEvent.submit(container.querySelector("form")!);

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Thank you for your inquiry");
    // Focus was moved to the success heading for screen-reader + keyboard users.
    // That move happens in a useEffect, so it lands in a task after the commit
    // that inserts the status region: `findByRole` can resolve before React has
    // flushed the passive effect, so a bare toHaveFocus() here is a race. Await it.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Thank you for your inquiry" })).toHaveFocus(),
    );

    vi.unstubAllGlobals();
  });

  it("pre-selects Service Interest from ?service= query parameter", () => {
    window.history.replaceState(
      null,
      "",
      "/contact?service=Salesforce+Platform+Strategy",
    );
    render(<Contact />);
    expect(
      (screen.getByLabelText(/Service Interest/i) as HTMLSelectElement).value,
    ).toBe("Salesforce Platform Strategy");
    window.history.replaceState(null, "", "/contact");
  });

  it("pre-fills Message / Business Context from ?context= query parameter", () => {
    window.history.replaceState(
      null,
      "",
      "/contact?service=Operational+Intelligence&context=Score+18%2F20+Automate+First",
    );
    render(<Contact />);
    expect(
      (screen.getByLabelText(/Service Interest/i) as HTMLSelectElement).value,
    ).toBe("Operational Intelligence");
    expect(
      (screen.getByLabelText(/Message \/ Business Context/i) as HTMLTextAreaElement).value,
    ).toBe("Score 18/20 Automate First");
    window.history.replaceState(null, "", "/contact");
  });
});

describe("/contact picklist polish and static sidebar", () => {
  it("renders single-line appearance-none select controls with custom chevron padding", () => {
    render(<Contact />);
    const service = screen.getByLabelText(/Service Interest/i);
    const timeline = screen.getByLabelText(/Project Timeline/i);

    expect(service.className).toContain("appearance-none");
    expect(service.className).toContain("pr-10");
    expect(timeline.className).toContain("appearance-none");
    expect(timeline.className).toContain("pr-10");

    fireEvent.change(timeline, { target: { value: "30-60 Days" } });
    expect((timeline as HTMLSelectElement).value).toBe("30-60 Days");
  });

  it("renders a static commitment-free sidebar that stays unchanged across Service Interest selections", () => {
    render(<Contact />);
    const aside = screen.getByRole("complementary", { name: "What to expect" });

    const initialText = aside.textContent ?? "";
    expect(initialText).toContain("What happens after you reach out");
    expect(initialText).toContain("Response within one business day");
    expect(initialText).toContain("Short intro conversation");
    expect(initialText).toContain("Tailored next step, only if it fits");
    expect(initialText).toContain("Prefer direct outreach?");
    expect(
      within(aside).getByRole("link", { name: /Browse Architecture Blueprints/i }),
    ).toHaveAttribute("href", "/blueprints");

    expect(initialText).not.toMatch(/2-Week|Fixed-Scope|\$/i);

    const service = screen.getByLabelText(/Service Interest/i);
    for (const option of [
      "Salesforce Platform Strategy",
      "Operational Intelligence",
      "Digital Experience",
      "AI & Agentforce",
      "Multiple Services",
    ]) {
      fireEvent.change(service, { target: { value: option } });
      expect(aside.textContent).toBe(initialText);
    }
  });
});
