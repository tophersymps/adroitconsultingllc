import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { getBlueprintBySlug } from "@/lib/blueprints";
import * as analytics from "@/lib/analytics";
import BlueprintDownloadCard from "./BlueprintDownloadCard";

describe("BlueprintDownloadCard", () => {
  const blueprint = getBlueprintBySlug("salesforce-agentforce-readiness")!;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the 1-field email option alongside the ungated window-shopping download link", () => {
    const downloadSpy = vi
      .spyOn(analytics, "trackBlueprintDownload")
      .mockImplementation(() => {});

    render(<BlueprintDownloadCard blueprint={blueprint} />);

    expect(screen.getByLabelText("Work Email")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Email me the PDF" }),
    ).toBeInTheDocument();

    expect(screen.getByText(/Just window shopping\?/i)).toBeInTheDocument();
    const directLink = screen.getByRole("link", {
      name: /download the PDF directly/i,
    });
    expect(directLink).toHaveAttribute(
      "href",
      "/resources/adroit-salesforce-agentforce-readiness-checklist.pdf",
    );

    fireEvent.click(directLink);
    expect(downloadSpy).toHaveBeenCalledWith({
      slug: "salesforce-agentforce-readiness",
      source: "direct",
    });
  });

  it("submits email to /api/blueprints/request and displays confirmation with PDF download link", async () => {
    const emailReqSpy = vi
      .spyOn(analytics, "trackBlueprintEmailRequest")
      .mockImplementation(() => {});
    const downloadSpy = vi
      .spyOn(analytics, "trackBlueprintDownload")
      .mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          emailed: true,
          downloadUrl: blueprint.pdfPath,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<BlueprintDownloadCard blueprint={blueprint} />);

    fireEvent.change(screen.getByLabelText("Work Email"), {
      target: { value: "vp@acme.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Email me the PDF" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Sent — check your inbox",
      );
    });

    expect(emailReqSpy).toHaveBeenCalledWith({
      slug: "salesforce-agentforce-readiness",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/blueprints/request",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          slug: "salesforce-agentforce-readiness",
          email: "vp@acme.com",
          website: "",
        }),
      }),
    );

    const confirmDownloadLink = screen.getByRole("link", {
      name: /Download PDF \(3 pages\)/i,
    });
    expect(confirmDownloadLink).toHaveAttribute("href", blueprint.pdfPath);
    fireEvent.click(confirmDownloadLink);
    expect(downloadSpy).toHaveBeenCalledWith({
      slug: "salesforce-agentforce-readiness",
      source: "email-confirm",
    });
  });
});
