/**
 * `unwrapImageParagraphs` — the rehype pass that keeps `<figure>` out of `<p>`.
 *
 * `Figure` is the MDX `img` override and renders a block-level `<figure>`;
 * remark wraps a standalone markdown image in a paragraph, so without this
 * plugin the server HTML is `<p><figure>…</figure></p>`, which React rejects
 * at hydration ("In HTML, <figure> cannot be a descendant of <p>").
 *
 * `renderMdx` compiles through the real next-mdx-remote pipeline and serialises
 * to HTML; intrinsic `img` (no components map) is the same node the MDX
 * components map later swaps for `Figure`, so the paragraph shape asserted here
 * is exactly the shape React hydrates.
 */
import { describe, expect, it } from "vitest";
import { unwrapImageParagraphs } from "@/components/MDX/image-paragraph-plugins";
import { parseHtml, renderMdx } from "@/test-utils/mdx";

const PLUGINS = [unwrapImageParagraphs];

async function render(mdx: string) {
  return parseHtml(await renderMdx(mdx, PLUGINS));
}

describe("unwrapImageParagraphs", () => {
  it("hoists a standalone image out of its paragraph and leaves no empty <p>", async () => {
    const dom = await render("![Diagram](/diagrams/a.png)");

    expect(dom.querySelectorAll("img")).toHaveLength(1);
    expect(dom.querySelectorAll("p")).toHaveLength(0);
    expect(dom.querySelector("p img")).toBeNull();
    expect(dom.querySelector("img")?.parentElement).toBe(dom);
  });

  it("keeps the prose paragraphs around a block image", async () => {
    const dom = await render(
      ["Intro paragraph.", "", "![Diagram](/diagrams/a.png)", "", "Outro paragraph."].join("\n"),
    );

    const paragraphs = Array.from(dom.querySelectorAll("p")).map(
      (el) => el.textContent,
    );
    expect(paragraphs).toEqual(["Intro paragraph.", "Outro paragraph."]);
    expect(dom.querySelector("p img")).toBeNull();
    expect(dom.querySelectorAll("img")).toHaveLength(1);
  });

  it("hoists an image out of a paragraph that also carries prose", async () => {
    const dom = await render("Before ![Diagram](/diagrams/a.png) after.");

    // The image is a sibling block; the text on either side stays as its own
    // paragraph rather than being dropped or left wrapping a block element.
    expect(dom.querySelectorAll("p img")).toHaveLength(0);
    expect(dom.querySelectorAll("img")).toHaveLength(1);
    expect(
      Array.from(dom.querySelectorAll("p")).map((el) => el.textContent?.trim()),
    ).toEqual(["Before", "after."]);
  });

  it("keeps a trailing footnote marker after the hoisted image", async () => {
    const dom = await render(
      [
        "![Diagram](/diagrams/a.png)[^4]",
        "",
        "[^4]: A source — https://example.com/source",
      ].join("\n"),
    );

    expect(dom.querySelectorAll("img")).toHaveLength(1);
    expect(dom.querySelector("p img")).toBeNull();

    // The citation still renders, and it renders in a paragraph of its own.
    const marker = dom.querySelector("p a[data-footnote-ref]");
    expect(marker?.getAttribute("href")).toBe("#user-content-fn-4");
    expect(marker?.closest("p")?.querySelector("img")).toBeNull();
    expect(dom.querySelectorAll("section[data-footnotes]")).toHaveLength(1);
  });

  it("leaves a paragraph with no image alone", async () => {
    const dom = await render("Just prose, no media at all.");

    expect(dom.querySelectorAll("p")).toHaveLength(1);
    expect(dom.querySelectorAll("img")).toHaveLength(0);
  });

  it("recurses into list items and block quotes", async () => {
    const dom = await render(
      ["- item one", "", "- ![In a list](/diagrams/a.png)", "", "> ![In a quote](/diagrams/b.png)"].join(
        "\n",
      ),
    );

    expect(dom.querySelectorAll("li p img")).toHaveLength(0);
    expect(dom.querySelectorAll("blockquote p img")).toHaveLength(0);
    expect(dom.querySelectorAll("li img")).toHaveLength(1);
    expect(dom.querySelectorAll("blockquote img")).toHaveLength(1);
  });
});
