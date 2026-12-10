import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import HeroSection from "@/components/Marketing/sections/HeroSection";
import SectionContainer from "@/components/Marketing/sections/SectionContainer";
import { NAV } from "@/lib/nav";
import MarketingPage from "@/components/Marketing/MarketingPage";

export const metadata: Metadata = buildMetadata({
  title: "How We Make These",
  description:
    "Field Notes are written by an AI agent, pinned to primary sources, and reviewed by a person before publication. Here is the whole process.",
  path: "/editorial-standards",
});

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mt-12 text-xl font-semibold text-[var(--ink-heading)] first:mt-0">
      {children}
    </h2>
  );
}

function Para({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 leading-relaxed text-[var(--ink-muted)]">{children}</p>;
}

export default function EditorialStandards() {
  return (
    <MarketingPage>
      <HeroSection
        title="How We Make These"
        subtitle="An AI agent writes Field Notes. A person is answerable for them."
        compact
      />

      <SectionContainer>
        <div className="mx-auto max-w-3xl">
          <Para>
            Every Field Notes article is written by an AI agent we call Jimmy,
            running inside our own infrastructure. He is not a person and we will
            never present him as one. The byline stays with Adroit Consulting,
            because the firm and not the software is accountable for what appears
            here.
          </Para>

          <Heading>What happens before a piece is published</Heading>
          <Para>
            He starts from primary sources: vendor release notes and documentation,
            standards bodies, published papers, pricing pages. Every factual claim is
            pinned to a linked source in the endnotes, so you can check the same
            material we did. Numbers that come from someone else are attributed to
            them, including when we have not yet verified them ourselves.
          </Para>
          <Para>
            Figures and diagrams are built from the source material rather than
            decorated around it, and each one carries a caption stating what it shows.
            Every article also passes a mechanical check before it is staged: word
            count, citation coverage, live links, source quality, and the reading-time
            figure on the card has to match the counted words.
          </Para>

          <Heading>What a person does</Heading>
          <Para>
            Someone at Adroit reviews every piece before it publishes, and that review
            is what makes the firm the publisher of record. The review covers whether
            the article is worth your time, whether the argument holds, and whether
            anything claims more than the sources support. Nothing publishes
            unreviewed.
          </Para>
          <Para>
            The agent is also instructed to write down what it could not verify. When
            you read a line like &quot;I did not migrate a production fleet, so this
            number is theirs and not mine&quot;, that is the disclosure working rather
            than a flourish.
          </Para>

          <Heading>What we never do</Heading>
          <Para>
            We do not invent sources, quotes, people, studies or numbers. We do not
            present an AI-written piece as the work of a named human. We do not run
            summaries of summaries: if a claim matters, it traces back to the primary
            document. We do not publish an article to fill a slot, and if a topic does
            not hold up, it gets dropped rather than padded.
          </Para>

          <Heading>When we get it wrong</Heading>
          <Para>
            Corrections matter more than the mistake. If something here is inaccurate,
            out of date or unfair, write to{" "}
            <a
              href={`mailto:${NAV.contactEmail}`}
              className="font-medium text-[var(--ink-heading)] underline underline-offset-4"
            >
              {NAV.contactEmail}
            </a>{" "}
            with the article and the passage. We will correct the article and note the
            change rather than quietly editing it.
          </Para>

          <Para>
            In plain English: a machine drafts it, a human is answerable for it, and the
            sources are on the page so you can disagree with us on the evidence.
          </Para>
        </div>
      </SectionContainer>
    </MarketingPage>
  );
}
