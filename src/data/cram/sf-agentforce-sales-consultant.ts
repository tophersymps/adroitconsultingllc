/**
 * src/data/cram/sf-agentforce-sales-consultant.ts - the Agentforce Sales Consultant cram sheet.
 *
 * GENERATED from the course curriculum module, then reviewed. Objective text is the
 * official exam-guide wording; each rule is the deciding fact the lessons teach for that
 * objective, and each trap is the misconception the exam prices. Keeping this next to the
 * lessons means a curriculum change cannot silently leave the sheet stale: regenerate it.
 */
import type { CramSheet } from "@/lib/cram-sheets";

export const sfAgentforceSalesConsultantCram: CramSheet = {
  series: "sf-agentforce-sales-consultant",
  title: "Salesforce Certified Agentforce Sales Consultant",
  examFacts: {
    scoredQuestions: 60,
    unscoredUpTo: 5,
    minutes: 105,
    passPct: 73,
    versionLabel: "Summer '25",
  },
  domains: [
    { domain: "Sales Lifecycle", weightPct: 20, examDraw: 12 },
    { domain: "Consulting and Implementation Strategies", weightPct: 25, examDraw: 15 },
    { domain: "Practical Application of Agentforce Sales Expertise", weightPct: 24, examDraw: 14 },
    { domain: "Data Management", weightPct: 18, examDraw: 11 },
    { domain: "Predictive and Generative AI", weightPct: 13, examDraw: 8 },
  ],
  objectives: [
    // Sales Lifecycle
    {
      id: "sl-1",
      domain: "Sales Lifecycle",
      objective: "Given business requirements or KPIs, map them to Agentforce Sales capabilities.",
      rules: [
        "Match the requirement's verb and metric to the right layer: core CRM objects for pipeline mechanics, Einstein scoring to rank and predict, Sales Engagement and Inbox for rep touches and mailbox logging, and Agentforce agents to reason and act.",
        "Name the constraining resource when weighing options: route unstructured conversational work to an agent, keep deterministic audit-heavy approvals in Flow or Approval Processes, fix data retrieval before tuning prompts, and never disable the Trust Layer.",
      ],
      trap: "Believing a better prompt fixes missing data or that an autonomous agent fits audit-heavy approvals. If an agent lacks retrieval access no prompt wording grounds it, and repeatable auditable processes belong in Flow or Approval Processes.",
    },
    {
      id: "sl-2",
      domain: "Sales Lifecycle",
      objective: "Explain the end-to-end sales and marketing process and implementation considerations.",
      rules: [
        "Trace the selling spine from Lead to Opportunity to Quote to Close: configure campaign influence models with time windows for multi-touch attribution, map forecast categories from stages under a separate forecast hierarchy, and activate territory models to grant access.",
        "Clear prerequisites before go-live: lock lead matching and conversion mapping early, standardize campaign member statuses, build the forecast hierarchy and quotas before enabling forecasts, and sequence rollout as data, configuration, pilot, then access.",
      ],
      trap: "Believing the forecast hierarchy mirrors the role hierarchy, or that a planning territory model grants access. Collaborative Forecasts uses its own separate hierarchy, and Enterprise Territory Management adds access only after activation and assignment rules run.",
    },
    {
      id: "sl-3",
      domain: "Sales Lifecycle",
      objective: "Identify when to use Agentforce Sales features and related products.",
      rules: [
        "Route by requested output: Sales Engagement for multi-touch cadences and call lists, Inbox for mailbox logging, Enterprise Territory Management for account ownership, Opportunity Forecasting for quota roll-ups, predictive Einstein for scores, and generative Einstein for drafted text.",
        "Check three gates before recommending a feature: confirm the org owns the required license, confirm permission sets are assigned so Work Queues and tools populate, and match ranking verbs to predictive AI vs drafting verbs to generative AI.",
      ],
      trap: "Believing generative AI produces numeric propensity scores or that Sales Engagement cadences enforce field data quality. Only predictive Einstein models return propensity scores, and cadences drive rep activity without requiring fields or forecasting revenue.",
    },
    {
      id: "sl-4",
      domain: "Sales Lifecycle",
      objective: "Identify ways to transform business outcomes and sales KPIs into reports and dashboards.",
      rules: [
        "Start every KPI with the report type that exposes both objects and relationships, build ratios like win rate with summary formulas on summary or matrix reports, and verify every source report shares any field used by a dashboard filter.",
        "Diagnose production report failures in order: a tabular or joined report cannot feed a dashboard tile, scheduled reports run as the specified user (emptying subscriptions if scoped wrong), and dynamic dashboards show per-viewer scope while consuming org entitlements.",
      ],
      trap: "Believing a joined report can power a dashboard component or that a dynamic dashboard can be scheduled and subscribed to. Joined and tabular reports cannot back dashboard tiles, and dynamic dashboards cannot be scheduled or subscribed.",
    },
    // Consulting and Implementation Strategies
    {
      id: "ci-1",
      domain: "Consulting and Implementation Strategies",
      objective: "Assess user experience, communication, training, and change management readiness and establish success metrics.",
      rules: [
        "Retire readiness risks before go-live: observe real users to assess UX (noting Dynamic Forms takes over the fields section from page layouts), write three-part baseline metrics (source, target, date) with the business before launch, and recruit user champions.",
        "Under delivery pressure, put user training on a Partial Copy sandbox (reserving the single Full sandbox for integration and UAT), blend short role-based sessions with in-app guidance and 30-day refreshers, and track outcome metrics or agent escalations instead of logins.",
      ],
      trap: "Believing success metrics should be set after go-live, or that logins measure adoption. Post-launch metrics lose the pre-implementation baseline, and logins prove authentication only rather than feature adoption or business outcomes.",
    },
    {
      id: "ci-2",
      domain: "Consulting and Implementation Strategies",
      objective: "Determine deployment considerations and select the right release management path.",
      rules: [
        "Keep metadata, enablement, and data separate: change sets carry metadata only (no records, no deletes, no versions), choose sandboxes by refresh interval and data copy limits, and run validate-only deploys against production with local Apex tests (75% coverage).",
        "Pick the deployment path by org count and history: change sets for one simple org pair, unlocked packages for multi-org distribution (readable source), managed packages to hide IP, and source-driven CI/CD for audited backlogs, loading data separately parent-to-child via external ID upsert.",
      ],
      trap: "Believing change sets can delete components or move records, or that unlocked packages hide intellectual property. Deletions require Metadata API or manual removal, data loads run separately, and only managed packages conceal source code.",
    },
    {
      id: "ci-3",
      domain: "Consulting and Implementation Strategies",
      objective: "Diagnose post-implementation adoption, review access, and plan continuous improvement.",
      rules: [
        "Diagnose adoption across the four-stage funnel (provisioned, activated, engaged, proficient) by checking permissions and Login As first, reading Login History for presence, Lightning Usage App for real usage, and Agent Analytics for escalation topics.",
        "Compute effective access as the union of profile plus all permission sets (so hardening a profile never subtracts a permission set grant; unassign or mute in a permission set group), audit the agent user alongside humans, and leave an improvement plan with owner, cadence, metric, and intake path.",
      ],
      trap: "Believing a restrictive profile removes access granted by a permission set, or that low logins mean user resistance. Effective access is additive except for muting inside a permission set group, and missing permission sets look identical to low adoption.",
    },
    {
      id: "ci-4",
      domain: "Consulting and Implementation Strategies",
      objective: "Use the project management lifecycle to deliver a successful solution on time and within scope.",
      rules: [
        "Separate what (requirements document) from how (design document), choose methodology by constraints (Waterfall for locked scope, Scrum for flex, Kanban for support), match sandbox refresh cadence to testing, and close UAT with a signed acceptance document.",
        "Control delivery with an explicit SOW boundary, route every scope addition (creep or gain) through a formal change request with triple-constraint impact analysis, and pair high-scoring RAID risks with both a mitigation (reduce likelihood) and a contingency (reserve if it hits).",
      ],
      trap: "Believing zero defects is the UAT exit criterion or that absorbing small client changes builds goodwill. UAT exits on zero Sev-1 blockers plus signed acceptance of deferred items, and unlogged changes drain contingency needed for real risks.",
    },
    {
      id: "ci-5",
      domain: "Consulting and Implementation Strategies",
      objective: "Conduct discovery workshops, analyze business requirements, define solutions, and prioritize use cases.",
      rules: [
        "Run discovery as a bounded phase: map stakeholders on a power/interest grid, pair workshops (with a scribe and parking lot) with direct user observation rather than surveys alone, capture business outcomes with acceptance criteria, and escalate cross-team conflicts to the accountable owner.",
        "Prioritize the backlog with an explicit framework (MoSCoW with forcing constraints, Value/Effort, WSJF, or Kano), estimate value before effort, gate sequencing on data readiness rather than hype, and prove the stack with a thin end-to-end walking skeleton.",
      ],
      trap: "Believing a legacy workaround is a requirement or that a pilot on clean dummy data proves readiness. Always ask why to uncover the underlying business outcome, and fix dirty CRM data before launching high-visibility use cases onto unreliable records.",
    },
    // Practical Application of Agentforce Sales Expertise
    {
      id: "pa-1",
      domain: "Practical Application of Agentforce Sales Expertise",
      objective: "Construct an end-to-end sales process from Lead to Opportunity to Quote to Close.",
      rules: [
        "Lead conversion permanently converts the lead (no undo), creates Account, Contact, and optional Opportunity under the new owner's profile default record type unless automated, and relies on Record Types plus Sales Processes to control visible Stages while Path coaches and validation rules enforce.",
        "Build the back half in order (Product2, active Standard Price Book entry, custom PricebookEntry, OpportunityLineItem, Quote, Approval Process, Close gate): only one Quote syncs per Opportunity at a time, and unsynced Quote edits never touch the Opportunity.",
      ],
      trap: "Believing Lead record types carry automatically on conversion or that multiple Quotes can sync to an Opportunity simultaneously. Created records take the new owner's default record type, and syncing a new Quote immediately demotes the previous one.",
    },
    {
      id: "pa-2",
      domain: "Practical Application of Agentforce Sales Expertise",
      objective: "Determine when to extend declarative development with custom development, third-party tools, or Salesforce products.",
      rules: [
        "Default to declarative tools (before-save Flow for fast field updates, after-save Flow for related records, Screen Flow, Schedule-triggered Flow): remember validation rules evaluate fields hidden by FLS and run after before-save Flows, while Dynamic Forms require Lightning pages.",
        "Extend with the lightest justified option and state the trade: bulkified Apex or Batch Apex for high-volume/complex logic, LWC for custom UI, AppExchange when buy beats build (noting managed package Apex shares org governor limits and is locked), and standard Activity Capture (capturing EmailMessage/Task in current defaults).",
      ],
      trap: "Believing a before-save Flow bypasses validation rules, FLS hides a field from a validation formula, or managed package Apex has separate governor limits. Validation rules run after before-save Flows across all fields, and packaged Apex consumes your org's CPU and limits.",
    },
    {
      id: "pa-3",
      domain: "Practical Application of Agentforce Sales Expertise",
      objective: "Identify the appropriate security model for a set of business requirements.",
      rules: [
        "Diagnose access by layer (object permission, FLS, record sharing): OWD sets the floor (never lowered by sharing rules), role hierarchy opens upward when enabled (never controlling report folders), and most permissive wins.",
        "Choose teams by scope and permissions by tier: Account Teams cover an account and children, Opportunity Teams cover one deal only (no parent account access), Opportunity Splits allocate forecast credit, and permission set groups with muting sets bundle and trim persona grants without cloning profiles.",
      ],
      trap: "Believing a sharing rule can restrict access below OWD, or that an Opportunity Team member automatically gains Account access. Sharing only opens access upward/outward, and muting a permission in a permission set group only subtracts it from that group.",
    },
    {
      id: "pa-4",
      domain: "Practical Application of Agentforce Sales Expertise",
      objective: "Outline the capabilities, use cases, and design considerations of Products, Price Books, Opportunity Products, Quotes, and multi-currency.",
      rules: [
        "Model the catalog cleanly: Product2 holds product details while PricebookEntry holds price per book and currency (requiring an active Standard Price Book entry first), line TotalPrice equals Quantity times SalesPrice times (1 - discount), and Opportunity Amount is a read-only rollup while lines exist.",
        "Enable Quotes in Setup so QuoteLineItems resolve via PricebookEntry with two-way live sync while active (replacing a synced quote replaces opportunity lines); assign one currency per deal, and enable dated exchange rates so historical totals do not shift retroactively.",
      ],
      trap: "Believing you can load Amount directly onto an Opportunity that has line items, or that Quote sync is one-way. Product line items overwrite manual Opportunity Amount via rollup, and live Quote sync updates both records bidirectionally until stopped or replaced.",
    },
    {
      id: "pa-5",
      domain: "Practical Application of Agentforce Sales Expertise",
      objective: "Determine how to support business and sales process scenarios for Campaigns, Leads, and Opportunities.",
      rules: [
        "Separate campaign and lead constructs: CampaignMember links Leads or Contacts with response status, Primary Campaign Source or Customizable Campaign Influence attributes revenue, active assignment rules route Web-to-Lead, and converted Leads stay read-only to preserve source attribution.",
        "Use distinct Opportunity Record Types and Sales Processes for separate sales motions, trace forecast numbers to Stage-to-Forecast-Category mappings (not stage names), track buyers with Opportunity Contact Roles (one primary), and use Opportunity Splits totaling 100% when multiple reps share forecast credit.",
      ],
      trap: "Believing forecasts follow stage labels instead of mapped forecast categories, or that team member overlay fields feed split forecasts. Renaming a stage without updating its forecast category changes nothing, and only validated Opportunity Splits reach split forecasts.",
    },
    // Data Management
    {
      id: "dm-1",
      domain: "Data Management",
      objective: "Explain the use cases and considerations for data migrations and integrations.",
      rules: [
        "Separate migration (one-time move retiring a source, cleansed in source and timed in a Full sandbox with cutover/rollback) from integration (ongoing sync when both systems stay live), preserving source keys in External ID fields because Salesforce IDs change across orgs.",
        "Pick the load tool by volume (Import Wizard up to 50k records, Data Loader up to 5M, Bulk API 2.0 or ETL beyond), load parents before children, upsert on External ID for safe reruns, and remember Data Loader still triggers duplicate rules without UI alerts.",
        "Select integration patterns by latency and direction: synchronous REST for immediate UI answers (watching the 25 concurrent 20s+ call cap), Bulk API 2.0 for large nightly batches, CDC/Platform Events for outbound fan-out, and External IDs for idempotent retries.",
      ],
      trap: "Believing Data Loader bypasses duplicate rules, or that Change Data Capture imports ERP changes into Salesforce. Duplicate rules run on API and bulk loads (failing rows silently), and CDC only publishes Salesforce changes outward to subscribers.",
    },
    {
      id: "dm-2",
      domain: "Data Management",
      objective: "Outline the scalability implications of a solution.",
      rules: [
        "Keep Large Data Volume queries and reports selective on indexed fields: standard indexes trigger below 30% of the first million (15% above), custom indexes require stricter thresholds (10% / 5%, capped at 333,333 rows), and Support-built skinny tables speed reads by removing joins and soft-deleted rows.",
        "Pair every scale pressure with its lever: archive early for storage limits, flatten deep role hierarchies and excess sharing rules to cut recalculation cost, push events instead of polling to save daily API requests, and move heavy jobs to Batch or Queueable Apex.",
      ],
      trap: "Believing a skinny table and a custom index do the same job, or that standard and custom indexes share selectivity thresholds. Skinny tables denormalize hot fields to speed reads, custom indexes accelerate selective filters under stricter limits, and unindexed filters scan regardless of row count.",
    },
    {
      id: "dm-3",
      domain: "Data Management",
      objective: "Discuss approaches for managing sales data quality in Salesforce.",
      rules: [
        "Classify data issues across the six dimensions (completeness, accuracy, consistency, uniqueness, validity, timeliness) before picking controls, measure completeness with reports, and remember standard Field History Tracking covers 20 fields (18-24 months) vs 200 fields in Field Audit Trail.",
        "Enforce quality beyond UI-only page layout requirements using validation rules and universally required fields, standardize picklists/formats, pair matching rules (what matches) with duplicate rules (what action runs, noting Quick Create/Self-Reg/undelete gaps), and assign a data steward.",
      ],
      trap: "Believing page-layout required fields protect data loaded through Data Loader or APIs, or swapping matching and duplicate rules. Page-layout requirements are UI-only, while matching rules define duplicates and duplicate rules decide the block or alert action.",
    },
    // Predictive and Generative AI
    {
      id: "pg-1",
      domain: "Predictive and Generative AI",
      objective: "Understand what generative AI tools are available in Agentforce Sales.",
      rules: [
        "Assemble custom Agentforce agents from four parts (role/context, disjoint topics, actions from Flows/Apex/prompts/APIs, and instructions): the Atlas reasoning engine routes solely among attached actions and grounds answers in structured CRM objects or Data Cloud search indexes.",
        "Pick the lightest generative tool by decision complexity: Prompt Builder templates (Sales Email, Field Generation, Record Summary, Flex) for single grounded outputs and agents for multi-step open requests, with the Einstein Trust Layer mediating both hosted and BYOM calls.",
      ],
      trap: "Believing an agent can invent actions not attached to its topic, or that Bring Your Own Model bypasses the Einstein Trust Layer. An agent is bounded by its configured actions, and the Trust Layer enforces masking, zero data retention, and audit around every external model call.",
    },
    {
      id: "pg-2",
      domain: "Predictive and Generative AI",
      objective: "Understand what predictive AI tools are available in Agentforce Sales.",
      rules: [
        "Check exact thresholds and schedules: Einstein Lead Scoring requires 1,000 leads in 200 days with 120 converted (scores cannot be bulk-exported, and over-segmenting thin data loses global fallback), while Opportunity Scoring needs 200 closed won and 200 closed lost with mapped stage types and EAC signals.",
        "Separate the three predictive outputs: shipped scorers return a ranking score, Einstein Discovery (now managed in Data Cloud) predicts custom targets with no shipped scorer, Next Best Action recommends next steps via strategy rules, and Conversation Insights analyzes call transcripts with consent.",
      ],
      trap: "Believing Lead Scoring shares Opportunity Scoring's 200/200 threshold, that lead scores can be exported in bulk, or that disabling Activity Capture leaves predictive scores untouched. Activity Capture feeds the scoring models, and a score ranks records while Next Best Action recommends actions.",
    },
    {
      id: "pg-3",
      domain: "Predictive and Generative AI",
      objective: "Identify ethical challenges of AI and apply Salesforce's Trusted AI Principles to sales scenarios.",
      rules: [
        "Map each sales AI risk to its concrete control: audit proxy fields (like postal code) and outcome distributions for historical bias, pair rep explainability (factors) with customer AI disclosure, verify lawful consent alongside zero data retention, and add human review gates for hallucinations.",
        "Translate every Trusted AI Principle into an operational Trust Layer control and ongoing cadence: grounding for accuracy, disclosure for honesty, human override for empowerment, masking for security, segment monitoring for inclusivity, and named model owners for ongoing drift checks.",
      ],
      trap: "Believing removing demographic fields eliminates bias, zero data retention replaces lawful consent, or toxicity scoring catches factual hallucinations. Proxy variables still carry bias, ZDR only governs model provider storage, and toxicity filters safety rather than factual accuracy.",
    },
  ],
};
