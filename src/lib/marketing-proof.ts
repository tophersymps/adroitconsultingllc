import { posts } from "@/data/posts";
import { PUBLICLY_LAUNCHED_SERIES } from "@/lib/atlas-launch";

export type PublicAtlasSeries = (typeof PUBLICLY_LAUNCHED_SERIES)[number];

export interface ProofPostSummary {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
}

export interface PublicAtlasPathSummary {
  slug: PublicAtlasSeries;
  name: string;
  lessonCount: number;
  description: string;
}

const POSTS_BY_SLUG = new Map(posts.map((p) => [p.slug, p]));

export const PUBLIC_ATLAS_SPOTLIGHTS: Record<
  | "salesforce-architect"
  | "sf-agentforce-specialist"
  | "agentic-ai"
  | "sf-data360-consultant"
  | "sf-omni-consultant"
  | "ai-adoption",
  PublicAtlasPathSummary
> = {
  "salesforce-architect": {
    slug: "salesforce-architect",
    name: "Salesforce System Architect Primer",
    lessonCount: 90,
    description:
      "Integration patterns, identity, record locking, data modeling, and governance decisions for enterprise Salesforce orgs.",
  },
  "sf-agentforce-specialist": {
    slug: "sf-agentforce-specialist",
    name: "Salesforce Agentforce Specialist",
    lessonCount: 61,
    description:
      "Prompt builder, Data 360 grounding, topic/action boundaries, permission sets, and agent deployment governance.",
  },
  "agentic-ai": {
    slug: "agentic-ai",
    name: "Agentic AI Implementation Path",
    lessonCount: 90,
    description:
      "Tool-using agent loops, deterministic guardrails, timeout budgets, and eval suites built for reliable operations.",
  },
  "sf-data360-consultant": {
    slug: "sf-data360-consultant",
    name: "Salesforce Data 360 Consultant",
    lessonCount: 52,
    description:
      "Data ingestion, identity resolution, calculated insights, and real-time activation workflows across Data Cloud.",
  },
  "sf-omni-consultant": {
    slug: "sf-omni-consultant",
    name: "Salesforce OmniStudio Consultant Certification",
    lessonCount: 62,
    description:
      "Guided customer portals, FlexCards, OmniScripts, Data Mappers, and Integration Procedures on Experience Cloud.",
  },
  "ai-adoption": {
    slug: "ai-adoption",
    name: "AI Adoption",
    lessonCount: 40,
    description:
      "Practical rollout playbooks, governance, and workflow design for leadership and operations teams adopting AI.",
  },
};

export function resolveProofPosts(slugs: readonly string[]): ProofPostSummary[] {
  const resolved: ProofPostSummary[] = [];
  for (const slug of slugs) {
    const post = POSTS_BY_SLUG.get(slug);
    if (!post || post.status === "draft") continue;
    resolved.push({
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      category: post.category,
      readTime: post.readTime,
    });
  }
  return resolved;
}

export const HOME_PROOF_SLUGS = [
  "salesforce-write-api-failure-modes-2026",
  "state-of-the-stack-december-2026",
  "lwr-publish-is-the-deployment-2026",
] as const;

export const PLATFORM_STRATEGY_PROOF_SLUGS = [
  "salesforce-write-api-failure-modes-2026",
  "salesforce-permission-model-migration-2026",
  "salesforce-field-encryption-boundary-2026",
] as const;

export const OPERATIONAL_INTELLIGENCE_PROOF_SLUGS = [
  "salesforce-flow-run-context-inheritance-2026",
  "salesforce-dual-write-outbox-2026",
  "timeout-deadline-budget-agent-pipeline-2026",
] as const;

export const DIGITAL_EXPERIENCE_PROOF_SLUGS = [
  "lwr-publish-is-the-deployment-2026",
  "nextjs-bundle-import-graph-2026",
  "reflow-zoom-text-resize-2026",
] as const;
