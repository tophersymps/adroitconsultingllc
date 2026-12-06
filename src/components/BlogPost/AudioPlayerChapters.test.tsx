import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AudioPlayer from "./AudioPlayer";

const STABLE_USER = { id: "u1", email: "reader@example.com", isAdmin: false };

vi.mock("@/lib/hooks/useAuth", () => ({
  useAuth: () => ({
    user: STABLE_USER,
    isLoading: false,
  }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe("AudioPlayer chapter jumps & active section sync", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.scrollTo = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () =>
        new Response(
          JSON.stringify({
            segments: [
              { text: "Architecture Overview", startSec: 0, endSec: 5 },
              { text: "Intro paragraph text here.", startSec: 5, endSec: 20 },
              { text: "Guardrail Enforcement", startSec: 20, endSec: 30 },
              { text: "Guardrail details text here.", startSec: 30, endSec: 65 },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("extracts chapters, updates active chapter on timeupdate, and jumps audio + scroll on click", async () => {
    render(
      <main>
        <article>
          <AudioPlayer slug="guardrail-post" hasAudio />
          <h2>Architecture Overview</h2>
          <p>Intro paragraph text here.</p>
          <h2>Guardrail Enforcement</h2>
          <p>Guardrail details text here.</p>
        </article>
      </main>,
    );

    const chaptersBtn = await screen.findByRole("button", {
      name: /Chapters \(2\)/i,
    });
    expect(chaptersBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(chaptersBtn);
    expect(chaptersBtn).toHaveAttribute("aria-expanded", "true");

    const ch1 = screen.getByRole("button", { name: /Architecture Overview/i });
    const ch2 = screen.getByRole("button", { name: /Guardrail Enforcement/i });
    expect(ch1).toHaveAttribute("aria-current", "true");
    expect(ch2).not.toHaveAttribute("aria-current");
    expect(ch2).toHaveTextContent("0:20");

    const audio = document.querySelector("audio") as HTMLAudioElement;
    audio.play = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(audio, "currentTime", {
      configurable: true,
      writable: true,
      value: 25,
    });
    fireEvent.timeUpdate(audio);

    await waitFor(() => {
      expect(ch2).toHaveAttribute("aria-current", "true");
      expect(ch1).not.toHaveAttribute("aria-current");
    });

    fireEvent.click(ch1);
    expect(audio.currentTime).toBe(0);
    expect(ch1).toHaveAttribute("aria-current", "true");
    expect(audio.play).toHaveBeenCalled();
    expect(window.scrollTo).toHaveBeenCalled();
  });
});
