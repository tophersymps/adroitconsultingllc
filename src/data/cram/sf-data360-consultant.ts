/**
 * src/data/cram/sf-data360-consultant.ts - the Data 360 Consultant cram sheet.
 *
 * GENERATED from the course curriculum module, then reviewed. Objective text is the
 * official exam-guide wording; each rule is the deciding fact the lessons teach for that
 * objective, and each trap is the misconception the exam prices. Keeping this next to the
 * lessons means a curriculum change cannot silently leave the sheet stale: regenerate it.
 */
import type { CramSheet } from "@/lib/cram-sheets";

export const sfData360ConsultantCram: CramSheet = {
  series: "sf-data360-consultant",
  title: "Salesforce Certified Data 360 Consultant",
  examFacts: {
    scoredQuestions: 60,
    unscoredUpTo: 5,
    minutes: 105,
    passPct: 70,
    versionLabel: "Spring '26",
  },
  domains: [
    { domain: "Solution Positioning", weightPct: 14, examDraw: 8 },
    { domain: "Data 360 Setup and Administration", weightPct: 13, examDraw: 8 },
    { domain: "Data Source Connection and Ingestion", weightPct: 18, examDraw: 11 },
    { domain: "Harmonization and Unification", weightPct: 17, examDraw: 10 },
    { domain: "Data Enhancements, Sharing, and Analysis", weightPct: 18, examDraw: 11 },
    { domain: "Data Activations and Utilization", weightPct: 20, examDraw: 12 },
  ],
  objectives: [
    // Solution Positioning
    {
      id: "sp-1",
      domain: "Solution Positioning",
      objective: "Describe Data 360's key terminology and business value.",
      rules: [
        "Place every term in its stage first: a data stream lands rows in a DLO (Connect), mapping turns the DLO into a DMO and unification links profiles without overwriting sources (Harmonize and Unify), and segments, insights, and data graphs act on it (Analyze and Act).",
        "Position Data 360 as the Salesforce-native CDP powering sales, service, commerce, analytics, and Agentforce: reach for Zero Copy when data lives in a warehouse, and size consumption by usage type across Flex Credits and Data Services credits.",
      ],
      trap: "Believing a unified profile is a golden record that overwrites source values, or that Data 360 is only for marketing. Identity resolution links records behind a system of reference without altering source systems, and the platform serves every Salesforce cloud.",
    },
    {
      id: "sp-2",
      domain: "Solution Positioning",
      objective: "Articulate Data 360's foundational role in generative and predictive AI.",
      rules: [
        "Grounding supplies trusted, current structured and unstructured data via RAG over a vector search index, while the Einstein Trust Layer enforces zero data retention and secure data retrieval that preserves the running user's permissions and FLS.",
        "Predictive and generative models share one home in AI Models (formerly Einstein Studio), and saving a Model Builder or BYOM model only prepares it: predictions become consumable only after the model is activated.",
      ],
      trap: "Believing saving a predictive model makes its predictions available, or that third-party LLMs train on grounded prompts. Saving only readies a model for the activation gate, and the Trust Layer enforces zero data retention while preserving user permissions.",
    },
    {
      id: "sp-3",
      domain: "Solution Positioning",
      objective: "Identify initial use cases for Data 360.",
      rules: [
        "Match the pattern to the requirement: Customer 360 unified profiles are the foundation gated by identity resolution, in-session experiences need real-time identity resolution and real-time actions, and guidance needs Next Best Action over a real-time data graph.",
        "Score candidate first use cases across sales, service, analytics, and advertising on business value, data readiness, and time to deliver: prove one journey with a measurable KPI before unifying every enterprise source.",
      ],
      trap: "Believing every first use case needs real-time processing or enterprise-wide unification up front. Most starting use cases run well on batch segments and daily insights, and unifying every source before proving one journey delays value and burns credits.",
    },
    {
      id: "sp-4",
      domain: "Solution Positioning",
      objective: "Describe the principles of data ethics and governance.",
      rules: [
        "Split governance in two: data spaces and RBAC decide what features and scope a user reaches, while ABAC attaches policies to single-level tags to control which objects, fields, rows, and dynamically masked values the user sees.",
        "Treat Trusted AI principles and consent as design inputs: enforce consent at activation via consent-aware flows, and fulfill data subject rights across CRM and Data 360 through the Salesforce Consent API targeting source individual profiles.",
      ],
      trap: "Believing assigning a data space grants data access, or that consent is enforced only in the destination channel. A data space only sets scope until an access policy grants data access, and Data 360 excludes non-consented records at activation before sharing.",
    },
    // Data 360 Setup and Administration
    {
      id: "sa-1",
      domain: "Data 360 Setup and Administration",
      objective: "Configure Data 360 permissions, permission sets, and organization-wide settings.",
      rules: [
        "Grant Data 360 access through a standard or cloned Data 360 permission set paired with the matching permission set license, never a profile edit; trim Customize Application when cloning Data Cloud Architect for non-admins.",
        "Confirm the Data Spaces add-on license before promising extra spaces, lock the permanent data space prefix before saving, and turn on beta or AI connectors in the Feature Manager before building.",
      ],
      trap: "Believing you can edit a data space prefix after save or grant Data 360 access via a profile. The prefix becomes part of object API names and cannot be changed or deleted once dependent objects exist, and feature access requires a permission set plus license.",
    },
    {
      id: "sa-2",
      domain: "Data 360 Setup and Administration",
      objective: "Apply data governance requirements to platform configuration.",
      rules: [
        "Keep the tag taxonomy at one parent and one child level, tag objects for reach and fields for protection, and remove a tag from every policy before trying to delete it.",
        "Route security to OLS, FLS, or RLS as needed, remember deny always beats allow regardless of creation order, and never apply dynamic data masking to a join key or filter field.",
      ],
      trap: "Believing an allow policy can override a deny policy, or that masking a join key is safe. Deny is always evaluated first and wins, and masking a join key breaks queries and causes record-level security joins to return zero rows.",
    },
    {
      id: "sa-3",
      domain: "Data 360 Setup and Administration",
      objective: "Manage the development lifecycle with available tooling.",
      rules: [
        "Package Data 360 metadata in its own data kit: use a DevOps data kit targeting the exact same data space name for sandbox-to-production promotion, and a standard kit for distribution or cross-space replication.",
        "In a sandbox, run Match Production Licenses first, wait for license sync and provisioning, reactivate connections that arrive inactive without credentials, and deploy DevOps kits via change sets, CLI, or async Connect REST API.",
      ],
      trap: "Believing a standard data kit works in change sets or that sandbox connections arrive active. Standard kits fail in change sets and DevOps kits require exact data space parity, while replicated sandbox connections arrive inactive without authorization credentials.",
    },
    {
      id: "sa-4",
      domain: "Data 360 Setup and Administration",
      objective: "Use tooling to diagnose and troubleshoot common issues.",
      rules: [
        "Read Last Run Status, Refresh History, and the exact error code first: route CRM INVALID_FIELD errors to object/field permissions, SFTP errors to file size or overlapping jobs, Zero Copy timeouts to volume ceilings, and bad rows to the Problem Records DLO.",
        "Triage in order using the right surface: Data Stream Control Center for arrival, Data Explorer for landed correctness, Profile Explorer for unified identity, and Setup Audit Trail across both home and connected orgs for config changes.",
      ],
      trap: "Believing INVALID_FIELD or stream cancellation codes always mean missing Data 360 admin permissions, or editing mappings before inspecting landed data. Verify arrival and data in Data Explorer and Profile Explorer first, and check the connected org's audit trail too.",
    },
    // Data Source Connection and Ingestion
    {
      id: "ing-1",
      domain: "Data Source Connection and Ingestion",
      objective: "Explain data transformation capabilities within Data 360.",
      rules: [
        "Pick the transform type by required latency and logic weight, not delivery pattern: streaming transforms run continuously for light per-record shaping, while batch transforms run manually or on a schedule for joins, filters, and aggregations.",
        "Build batch transforms on the canvas with matching input/output families, filter early before joins and aggregates, and use the transform node for sequential formulas, concatenation, or type conversion.",
        "Write streaming transform SQL carefully with different source and target objects (pinned to one data space for DMO sources), because a streaming transform activates on save and can only be changed by deleting and recreating it.",
      ],
      trap: "Believing a streaming data transform can be edited or rescheduled after saving, or that a streaming source forces a streaming transform. Streaming transforms are immutable once saved, and a streaming stream can feed a batch transform when heavy logic is needed.",
    },
    {
      id: "ing-2",
      domain: "Data Source Connection and Ingestion",
      objective: "Describe processes and considerations for data ingestion from varied sources into Data 360.",
      rules: [
        "Separate the connector (how a source is authenticated and reached) from the data stream (category, refresh mode, schedule, target DLO), and remember mappings are automatic only for standard data bundles, never custom streams.",
        "Lock in stream category (Profile, Engagement with an immutable event time field, or Other) before saving, match refresh mode to the delete path (Incremental Delete Record Flag, Upsert delete file, Full Refresh reload), and map DLO to DMO.",
        "After source schema drift, reopen the stream to fix DLO-to-DMO type mappings before clicking Refresh Now, and treat small incremental boundary re-reads as intentional safety against missed rows.",
      ],
      trap: "Believing a data stream's category or Engagement event time field can be edited after save, or that Refresh Now repairs a schema drift failure. Both settings lock at creation, and rerunning without fixing incompatible DLO-to-DMO mappings fails again.",
    },
    {
      id: "ing-3",
      domain: "Data Source Connection and Ingestion",
      objective: "Describe Data 360's data collaboration capabilities, including Zero Copy.",
      rules: [
        "Zero Copy runs live without storing rows via inbound query or file federation (producing a virtual DLO) and outbound data shares, paying compute at query time rather than ingestion.",
        "Use query federation for any supported external system (spending external compute) and file federation only for supported open table formats (spending Data 360 compute); plan bilateral setup, and remember acceleration caches on a 15-minute to 7-day interval.",
        "Build outbound shares as curated object lists linked to a data share target per external consumer, enforce access in the receiving system because Data 360 policies do not cross the boundary, and ingest instead when workloads are repeated and heavy.",
      ],
      trap: "Believing Zero Copy acceleration delivers real-time freshness or that Data 360 dynamic masking travels with an outbound data share. Cached acceleration lags up to its refresh interval, and outbound shares rely on the external system's own access controls.",
    },
    // Harmonization and Unification
    {
      id: "hu-1",
      domain: "Harmonization and Unification",
      objective: "Define the purpose, process, and supported use cases of unification.",
      rules: [
        "Unification operates on mapped DMOs (never raw streams or DLOs) to link fragmented source records behind a deterministic unified profile and unified link object without altering source systems.",
        "Run the unification pipeline in strict order: harmonize and map, match to form groupings, then reconcile to pick a single display value per field, tuning the ruleset iteratively via the consolidation rate.",
        "Read match rules as AND inside one rule and OR across separate rules; keep contact points (emails, phones) out of reconciliation so all channels remain on the profile for activation source priority.",
        "Only turn on unification when a cross-source use case (segmentation, activation, personalization, analytics) justifies the credit and governance cost, treat consolidation rate as a diagnostic against identity sprawl, and target Unified Individual for audiences.",
      ],
      trap: "Believing multiple match rules act as a priority order or that reconciliation strips duplicate emails and phones. Any matching rule links records (union across rules), and all contact points remain on the unified profile until activation source priority picks one.",
    },
    {
      id: "hu-2",
      domain: "Harmonization and Unification",
      objective: "Model data in Data 360.",
      rules: [
        "Place data in the standard Customer 360 object family by role: Individual for who the person is, Contact Point objects linked through Party for channels, Engagement for interactions, and Consent for permissions.",
        "Separate raw DLO staging from usable DMO model data through mapping, populate required keys like Individual ID from consistent source columns, and map referenced parent objects before objects that point to them.",
        "Create a custom DMO only when data fits no standard subject area, define its primary key and relationship to Individual on Individual ID (fixing cardinality on save), and reference it in the identity resolution ruleset so it joins unification.",
        "Protect unification quality at or before mapping by enforcing unique, non-null primary keys, consistent Individual ID formats, normalized values, freshness timestamps, and currency with amounts.",
      ],
      trap: "Believing a custom DMO joins unification automatically or that storing emails directly on Individual is harmless. A custom DMO needs a relationship to Individual and an explicit ruleset reference, and storing channels on Individual breaks multi-channel deduplication.",
    },
    // Data Enhancements, Sharing, and Analysis
    {
      id: "en-1",
      domain: "Data Enhancements, Sharing, and Analysis",
      objective: "Demonstrate how to enhance data and build insights on unified data.",
      rules: [
        "Enhancement reads mapped and unified DMOs to derive computed metrics without altering source or unified records, using data transforms to prepare inputs before calculated, streaming, or real-time insights run.",
        "Build calculated insights by picking a base object that exposes the needed fields, defining measures and dimensions, and including the Individual dimension whenever the metric must attach per person.",
        "Route by verb and latency: compute with calculated (batch), streaming (rolling window), or real-time (per-event in a real-time data graph) insights; act with data actions; show with enrichments paired with data space permissions and credit awareness.",
      ],
      trap: "Believing a calculated insight without the Individual dimension can personalize per customer, or that calculated insights serve millisecond real-time needs. Without the Individual dimension the metric is a group aggregate, and millisecond needs require Real-Time Insights.",
    },
    {
      id: "en-2",
      domain: "Data Enhancements, Sharing, and Analysis",
      objective: "Explain how to reference Data 360 data from other systems.",
      rules: [
        "Match the cross-system path to relationship and identity key: related list enrichments for one-to-many unified links, direct-DMO related lists for non-person direct links, copy fields for one-to-one values, invocable data graph actions for flows, and Query API for unified or engagement queries (never Profile API for engagement).",
        "Design governance around ownership and freshness: use live related lists when freshness and Data 360 security matter, because copy fields sync on a schedule and inherit only the destination CRM field's FLS and sharing.",
      ],
      trap: "Believing the Profile API queries engagement DMOs or that copy fields keep Data 360 field-level security. Engagement queries require the Query API, and copied CRM fields follow local org FLS while lagging on a sync schedule.",
    },
    {
      id: "en-3",
      domain: "Data Enhancements, Sharing, and Analysis",
      objective: "View and build reports and dashboards using Data 360.",
      rules: [
        "Use a standard Data 360 report for a single object or calculated insight, use a custom report type (joining up to four DMOs including Unified Link) for unified-to-source views, and pick the unified grain for deduplicated customer counts.",
        "Pick the analytics surface by stakeholder: Data 360 reports for single-object grain, Lightning dashboards to blend Data 360 and CRM reports, and Tableau Next with a metadata-only semantic model for governed metrics; remember dashboards inherit viewer access.",
      ],
      trap: "Believing sharing a dashboard folder grants access to the underlying Data 360 objects, or that a semantic model copies data. Viewers without underlying DMO permissions see empty tiles, and a semantic model is metadata-only with no second data store.",
    },
    {
      id: "en-4",
      domain: "Data Enhancements, Sharing, and Analysis",
      objective: "Apply the predictive and generative AI tooling capabilities of Data 360 to customer scenarios.",
      rules: [
        "Execute the predictive chain in AI Models (Model Builder or BYOM) as train, score, consume: avoid target leakage, activate the model, and write scores to a DMO via a predict job or batch transform before segments or flows can use them.",
        "Ground generative prompts with RAG over a connected and chunked search index inside Prompt Builder: customer data never trains the LLM, and the Trust Layer enforces running-user permissions, masking, toxicity scoring, and audit logging.",
      ],
      trap: "Believing a trained predictive model immediately feeds segments without a scoring job, or that raw uploaded files answer prompts without a search index. Segments read scored DMOs written by predict jobs, and RAG requires content to be connected, chunked, and indexed.",
    },
    // Data Activations and Utilization
    {
      id: "ac-1",
      domain: "Data Activations and Utilization",
      objective: "Define basic concepts of segmentation and use cases.",
      rules: [
        "Treat a segment as a rule set evaluated over mapped DMOs (one member per unified profile), using standard scheduled segments for marketing delivery, dynamic segments for API lookups only, and waterfall segments for mutually exclusive tiers.",
        "Design backward from the business goal (audience, condition, action): set Segment On to the expected grain (such as Unified Individual, reaching orders via relationships) and preview counts against the lookback window before publishing.",
      ],
      trap: "Believing a dynamic segment can be scheduled and published to an activation target, or segmenting on Sales Order when you want unique people. Dynamic segments are API-only with no persisted membership, and segmenting on orders returns one row per order.",
    },
    {
      id: "ac-2",
      domain: "Data Activations and Utilization",
      objective: "Manage segments within Data 360.",
      rules: [
        "Select segment type and criteria deliberately: standard segments persist membership (12/24h standard or 1/4h rapid publish on supported targets), bounded by a lookback window where a narrower container window overrides the segment window.",
        "Operate live segments safely: treat counts as last-publish snapshots driven by data, aging out, window, unification, or insight changes; duplicate, adjust, preview, and repoint activations when editing, and retire activations before schedules.",
      ],
      trap: "Believing a lower-than-expected count means broken criteria when a narrower container lookback window is overriding the segment window, or editing a live segment directly under an active campaign instead of duplicating and repointing.",
    },
    {
      id: "ac-3",
      domain: "Data Activations and Utilization",
      objective: "Publish activations within Data 360.",
      rules: [
        "Design backward from the destination: configure an admin-owned activation target with credentials and data space, verify segment/publish compatibility (no dynamic segments, fewer rapid targets), attach an active segment, and restrict contact point source priority.",
        "Monitor production publishes by checking Data 360 job history and verifying at the destination, reconcile segment-vs-activation count gaps as consent or contact-point filtering, and retire safely by pausing the activation before touching schedules or segments.",
      ],
      trap: "Believing consent is enforced when the segment is built or that job history alone proves delivery. Consent is filtered at activation publish time, and only verifying the created file or data extension at the destination confirms end-to-end delivery.",
    },
    {
      id: "ac-4",
      domain: "Data Activations and Utilization",
      objective: "Act on data inside and outside the platform.",
      rules: [
        "Act inside the platform by matching the consumer: use Data Actions for near real-time change events triggered by DMO or CIO updates, and enrichment write-back to surface values on CRM records, respecting that Data 360 is read-only from Flows.",
        "Act outside the platform by consumer shape: push campaign audiences via Activations (noting target-specific limits like one Data 360 Loyalty target per org), expose analytics query access via linked Data Shares, and use file drops only when consumers cannot query.",
      ],
      trap: "Believing a Flow can write back directly to a Data 360 DMO, or that an unlinked Data Share is immediately queryable. Flows can only read DMOs/CIOs and write to CRM objects, and a Data Share must be linked to a data share target before consumers see it.",
    },
    {
      id: "ac-5",
      domain: "Data Activations and Utilization",
      objective: "Use Data 360 in Salesforce flows.",
      rules: [
        "Read Data 360 DMOs and CIOs (never DLOs, never writes) via Get Records on an asynchronous or scheduled path (never Run Immediately), granting Read on the DMO/DMO fields/CIO plus flow permissions to activate.",
        "Build end-to-end Read, Decide, Write Back flows with narrow Data Cloud-triggered start conditions, explicit null/no-records decision outcomes and fault connectors, and check data stream refresh history before blaming flow logic.",
      ],
      trap: "Believing a Data 360 Get Records element can sit on the Run Immediately path or throws an error when no row matches. Immediate paths fail on Data Cloud reads, and an unmatched Get Records returns empty variables silently unless a no-records branch catches it.",
    },
  ],
};
