/**
 * src/lib/nav.ts — single source of truth for the unified Adroit site chrome
 * (build sub-task B1, merger t_953e04ab).
 *
 * Header, Footer, and any "Back to home" CTA read labels + hrefs from this
 * SiteNavModel so the ported marketing pages and the unified chrome never
 * drift. Implements the SiteNavModel contract from @/shared/contracts.
 *
 * Key merger decisions encoded here (ADR-003, arch t_bf0336b5):
 *  - Root "/" is the marketing home (blog redirect removed).
 *  - Services render as a dropdown over the three ServiceSlug pages.
 *  - No external adroit.io self-links remain; Contact, the service pages, and
 *    Privacy are all local routes on the host.
 */
import type { SiteNavModel } from "@/shared/contracts";
import { siteConfig } from "@/lib/seo";

const { blogPath, learnPath } = siteConfig;

export const NAV: SiteNavModel = {
  brand: {
    name: "Adroit Consulting",
    homeHref: "/",
  },
  /** Top-level desktop + mobile items in display order. */
  primary: [
    { label: "Home", href: "/" },
    { label: "Services", href: "platform-strategy" },
    { label: "Field Notes", href: blogPath },
    { label: "The Atlas", href: learnPath },
    { label: "Contact", href: "/contact" },
  ],
  /** Dropdown group label + the three service links (bare ServiceSlug). */
  services: {
    label: "Services",
    links: [
      { label: "Salesforce Platform Strategy", href: "platform-strategy" },
      { label: "Operational Intelligence", href: "operational-intelligence" },
      { label: "Digital Experience", href: "digital-experience" },
    ],
  },
  footer: {
    blog: [
      { label: "All Posts", href: `${blogPath}` },
      { label: "Categories", href: `${blogPath}/categories` },
      { label: "Tags", href: "/tags" },
      { label: "The Atlas", href: learnPath },
    ],
    services: [
      { label: "Salesforce Platform Strategy", href: "platform-strategy" },
      { label: "Salesforce Automation Selector", href: "/tools/automation-selector" },
      { label: "Operational Intelligence", href: "operational-intelligence" },
      { label: "Workflow Savings Estimator", href: "/tools/workflow-savings-estimator" },
      { label: "Digital Experience", href: "digital-experience" },
      { label: "Architecture Blueprints", href: "/blueprints" },
    ],
    company: [
      { label: "Home", href: "/" },
      { label: "Contact", href: "/contact" },
      { label: "How We Make These", href: "/editorial-standards" },
      { label: "Privacy Policy", href: "/privacy" },
    ],
    /**
     * Only profiles the company actually operates belong here. Adroit has no
     * X/Twitter account, so the footer carries LinkedIn alone; listing a handle
     * we do not own sends visitors to an unrelated business.
     */
    social: [
      { title: "LinkedIn", href: "https://www.linkedin.com/company/adroit-io/" },
    ],
  },
  contactEmail: "contact@adroit.io",
};

export default NAV;
