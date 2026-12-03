/**
 * src/data/cram/salesforce-data-architect.ts - the Platform Data Architect cram sheet.
 *
 * GENERATED from the course curriculum module, then reviewed. Objective text is the
 * official exam-guide wording; each rule is the deciding fact the lessons teach for that
 * objective, and each trap is the misconception the exam prices. Keeping this next to the
 * lessons means a curriculum change cannot silently leave the sheet stale: regenerate it.
 */
import type { CramSheet } from "@/lib/cram-sheets";

export const salesforceDataArchitectCram: CramSheet = {
  series: "salesforce-data-architect",
  title: "Salesforce Certified Platform Data Architect",
  examFacts: {
    scoredQuestions: 60,
    unscoredUpTo: 5,
    minutes: 105,
    passPct: 58,
    versionLabel: "Spring '26",
  },
  domains: [
    { domain: "Data Modeling / Database Design", weightPct: 25, examDraw: 15 },
    { domain: "Master Data Management", weightPct: 5, examDraw: 3 },
    { domain: "Salesforce Data Management", weightPct: 25, examDraw: 15 },
    { domain: "Data Governance", weightPct: 10, examDraw: 6 },
    { domain: "Large Data Volume Considerations", weightPct: 20, examDraw: 12 },
    { domain: "Data Migration", weightPct: 15, examDraw: 9 },
  ],
  objectives: [
    // Data Modeling / Database Design
    {
      id: "dm-1",
      domain: "Data Modeling / Database Design",
      objective:
        "Compare and contrast standard vs. custom objects, field and relationship types, normalization vs. denormalization, and the Salesforce common data model for a given scenario.",
      rules: [
        "Pick the relationship before the features: master-detail hands ownership, sharing, cascade delete, and roll-up summaries to the parent; lookup leaves the child independent.",
        "Extend standard objects before building custom ones, denormalize stable read-heavy values to avoid multi-hop joins, and treat Person Accounts as an irreversible org-wide commitment.",
      ],
      trap: "Believing a lookup relationship can drive a native Roll-Up Summary field or that a record type enforces data integrity. Roll-ups require master-detail, and record types only filter UI picklists and layouts; database integrity requires validation rules or field-level requiredness.",
    },
    {
      id: "dm-2",
      domain: "Data Modeling / Database Design",
      objective:
        "Given a customer scenario with security and sharing constraints, design a scalable data model that obeys the Salesforce sharing model.",
      rules: [
        "Start with a Private OWD baseline and open upward via role hierarchy or outward via sharing rules and teams; remember the role hierarchy grants upward visibility, never lateral.",
        "Work backward from who must see the child: if a child stays visible while its parent is restricted, choose a lookup with its own sharing rules over master-detail, and solve 'see totals' with reports rather than opening row access.",
      ],
      trap: "Believing master-detail is just a stronger link or that role hierarchies share across peers. Master-detail strips the child's Owner field and locks its visibility to the parent, while role hierarchies never grant lateral visibility across branches.",
    },
    {
      id: "dm-3",
      domain: "Data Modeling / Database Design",
      objective:
        "Compare and contrast techniques and tools for capturing, maintaining, and governing business and technical metadata on the Salesforce Platform.",
      rules: [
        "Keep the artifacts distinct: the business glossary defines business meaning, the data dictionary documents technical schema, lineage traces origin to target, taxonomy structures categories, and classification drives protection.",
        "Setup Audit Trail tracks configuration changes while Field History tracks record data changes; govern metadata in source control via the Metadata and Tooling APIs and reconcile catalogs on a schedule.",
      ],
      trap: "Believing the business glossary and technical data dictionary are interchangeable, or that Setup Audit Trail records customer data edits. Glossary owns business terms and dictionary owns schema; Setup Audit Trail logs metadata changes only.",
    },
    {
      id: "dm-4",
      domain: "Data Modeling / Database Design",
      objective:
        "Given a customer scenario, compare and contrast Big Objects versus standard, custom, External, or off-platform stores, including Async SOQL, partitioning, and indexing.",
      rules: [
        "Big Objects trade triggers, validation rules, roll-ups, and standard reports for billion-row scale, and query performance depends strictly on filtering index fields as a contiguous prefix or using Async SOQL.",
        "Use Big Objects for append-only on-platform archival or aggregate-and-report pipelines and always delete archived rows from the hot source; use sObjects for interactive workflows and off-platform stores for warehouse analytics.",
      ],
      trap: "Believing Big Objects behave like larger custom objects or that archiving without deleting helps performance. Big Objects lack triggers, roll-ups, and interactive editing, and an archive only relieves the hot object after source rows are purged.",
    },
    {
      id: "dm-5",
      domain: "Data Modeling / Database Design",
      objective:
        "Given a customer scenario, identify and explain data skew (ownership, lookup, and account skew) and recommend design patterns and mitigation techniques to avoid record locking and sharing recalculation issues.",
      rules: [
        "Data skew strikes when one owner or parent collects over 10,000 children: distribute records across owners, avoid mass reparenting, and beware live roll-up summaries that serialize parent locks on every child write.",
        "Fix skew structurally by reshaping the model with polymorphic lookups, junction objects, intermediate shard parents, or denormalized values rather than relying only on off-peak schedules.",
        "At extreme multi-million-row skew, split hot parents, move detail rows to Big Objects, replace live roll-ups with scheduled aggregates, and use Bulk API serial mode, parent-grouped batches, and deferred sharing during loads.",
      ],
      trap: "Believing deferring sharing calculations or adding a Roll-Up Summary fixes data skew. Deferring sharing only shrinks a load's blast radius while leaving the hotspot intact, and a live roll-up actually amplifies parent row-lock contention on skewed children.",
    },
    // Master Data Management
    {
      id: "md-1",
      domain: "Master Data Management",
      objective:
        "Compare and contrast Master Data Management implementation styles, harmonization, canonical modeling, and hierarchy management across multiple sources.",
      rules: [
        "Place MDM styles on the centralization spectrum: Registry stores cross-references only, Consolidation builds a read-mostly analytics hub, Co-existence syncs bidirectionally, and Centralized makes the hub the transaction author.",
        "Execute MDM in strict order: harmonize formats and code sets first, map through a canonical model to turn N-times-M integrations into N-plus-M, then consolidate; model multiple simultaneous hierarchies with a junction object.",
      ],
      trap: "Believing Registry stores full attribute copies or that Centralized works without modifying source applications. Registry holds identity cross-references only, and Centralized requires source systems to stop authoring and consume from the hub.",
    },
    {
      id: "md-2",
      domain: "Master Data Management",
      objective:
        "Given a customer scenario, recommend techniques to establish a golden record and system of truth in a single org, including identity resolution, survivorship rules, matching thresholds, and reference-data enrichment.",
      rules: [
        "Match deterministically on stable External IDs before falling back to fuzzy matching via Matching and Duplicate Rules, define system of truth per attribute, and treat record merges as irreversible.",
        "Configure survivorship rules per attribute rather than globally, weight strong identifiers above weak ones with a three-band threshold (auto-merge, steward review, no match), and feed external enrichment below trusted internal systems.",
      ],
      trap: "Believing record merges are reversible from the Recycle Bin or that one global survivorship rule fits all fields. Merging permanently reparents children and cannot be undone by restoring the loser, and survivorship must rank authority attribute by attribute.",
    },
    {
      id: "md-3",
      domain: "Master Data Management",
      objective:
        "Recommend approaches and criteria for consolidating attributes from multiple sources, maintaining traceability and common business-rule context, and deciding between declarative Salesforce capabilities and dedicated MDM tooling.",
      rules: [
        "Follow the five-step consolidation flow (harmonize, resolve identity, apply cascading per-attribute survivorship, persist golden record and cross-reference, publish), store winning-source provenance, and back exceptions with stewards.",
        "Preserve traceability with cross-references and provenance, harmonize shared reference data for common business-rule context, and keep single-org, single-domain needs declarative while reserving dedicated MDM hubs for multi-domain, noisy, multi-system scale.",
      ],
      trap: "Believing 'most recent wins' is sufficient for attribute consolidation or that every duplicate problem warrants third-party MDM software. Recency fails without entry discipline and provenance, and single-org deduplication belongs in native Duplicate Rules and External IDs.",
    },
    // Salesforce Data Management
    {
      id: "sm-1",
      domain: "Salesforce Data Management",
      objective:
        "Given a customer scenario, recommend the appropriate combination of Salesforce license types to access standard and custom objects while balancing cost, access, and platform limits.",
      rules: [
        "CRM-edition licenses unlock standard CRM objects (Opportunity, Case) plus custom objects; Platform licenses reach custom objects only, and external collaborators belong on restricted Experience Cloud licenses.",
        "Split user groups into distinct license pools based on each role's actual object needs, verify API entitlements for integration accounts, and pair the license ceiling with sharing and FLS for record and field visibility.",
      ],
      trap: "Believing Platform licenses can access Opportunities or Cases, or that a license alone grants record visibility. Platform licenses exclude core CRM objects, and a license only opens the object ceiling while OWD, sharing, and FLS govern access.",
    },
    {
      id: "sm-2",
      domain: "Salesforce Data Management",
      objective:
        "Given a customer scenario, recommend techniques to enforce data consistency and persist data reliably across systems using validation, keys, idempotent writes, and upsert.",
      rules: [
        "Enforce consistency at the database layer: page-layout requiredness is UI-only and bypassed by Data Loader and APIs, whereas field-level required, validation rules, unique external IDs, and restricted picklists guard every entry path.",
        "Use immutable surrogate or stable External IDs rather than Salesforce Record IDs or mutable natural keys like email, and make integrations idempotent with upsert so retries never create duplicates.",
      ],
      trap: "Believing a field marked Required on a page layout protects API loads or that an email address makes a safe External ID. Page-layout requirements are skipped by APIs and Flows, and mutating a natural key turns idempotent upserts into duplicate factories.",
    },
    {
      id: "sm-3",
      domain: "Salesforce Data Management",
      objective:
        "Given a scenario with multiple systems of interaction, recommend techniques to maintain a single view of the customer on Salesforce, including master record management, Change Data Capture, merging, and deduplication.",
      rules: [
        "Prevent dual-authoring update loops by assigning one system of record per attribute, and use Change Data Capture (CDC) events for near-real-time propagation while reserving Field Audit Trail for compliance history.",
        "Repair fragmented customer views by backing up before irreversible merges, pairing every backlog cleanup with active duplicate and matching rules, and tuning thresholds with a steward review band so shared household attributes do not over-merge.",
      ],
      trap: "Believing Change Data Capture and Field Audit Trail serve the same purpose, or that deduplicating a backlog prevents future duplicates. CDC streams change events to downstream subscribers in near real time, whereas Field Audit Trail retains compliance history; prevention requires active matching and duplicate rules.",
    },
    {
      id: "sm-4",
      domain: "Salesforce Data Management",
      objective:
        "Given a customer scenario, recommend a design to consolidate and/or leverage data from multiple Salesforce instances, deciding when consolidation is preferable to integration and vice versa.",
      rules: [
        "Remember that record IDs change on org consolidation so relink via External IDs, assign one master org per shared entity to prevent bidirectional sync loops, and use Data Pipelines or Data Connect when zero-copy sharing fits.",
        "Weigh residency laws, process divergence, release cadence, and timeline before merging orgs; if the sole goal is cross-org reporting, unify analytics via Data Connect or a warehouse instead of running a multi-org migration.",
      ],
      trap: "Believing consolidating multiple orgs is always preferable or is the right way to get unified cross-org reporting. Data residency rules and divergent business processes often require separate integrated orgs, and cross-org dashboards are solved with analytics or Data Connect without migrating.",
    },
    // Data Governance
    {
      id: "gv-1",
      domain: "Data Governance",
      objective:
        "Given a customer scenario, recommend an approach for designing a GDPR-compliant data model, covering identification, classification, consent, retention, field controls, encryption, and right to erasure.",
      rules: [
        "Inventory personal and special-category data across structured fields and free text (Notes, Case descriptions, Files), classify sensitivity tiers, and treat right to erasure as a cross-object, cross-system finding and purge process.",
        "Operationalize GDPR by tying consent withdrawal to halting processing, enforcing per-category retention schedules instead of keeping data forever, pairing FLS with Platform Encryption (noting search and sort limits), and extending erasure to files and downstream stores.",
      ],
      trap: "Believing Shield Platform Encryption alone makes an org GDPR compliant or that deleting a Contact record fulfills the right to erasure. Encryption does not restrict authorized users or enforce retention, and deleting one record leaves PII behind in free-text fields, Files, logs, and downstream systems.",
    },
    {
      id: "gv-2",
      domain: "Data Governance",
      objective:
        "Compare and contrast approaches and considerations for designing and implementing an enterprise data governance program, including framework, stewardship roles, policies, data dictionary, quality metrics, and tooling.",
      rules: [
        "Governance is decision rights and accountabilities (owners, stewards, custodians) backed by executive authority and SDLC gates; start with one pilot domain to prove value rather than launching enterprise-wide at once.",
        "Keep the data dictionary audited against the org, pair the six quality metrics (accuracy, completeness, consistency, timeliness, uniqueness, validity) with SLA-backed issue resolution, and define roles and standards before buying catalog tools.",
      ],
      trap: "Believing buying a data catalog tool or tracking quality metrics alone constitutes governance. Software without assigned stewards and binding standards sits empty, and measuring a duplicate rate without an issue-resolution workflow fixes nothing.",
    },
    // Large Data Volume Considerations
    {
      id: "lv-1",
      domain: "Large Data Volume Considerations",
      objective:
        "Given a customer scenario, design a data model and queries that scale for large data volumes using skinny tables, custom indexes, selective SOQL, denormalization, and careful record-type and picklist governance.",
      rules: [
        "Keep queries selective via standard or support-requested custom indexes, request skinny tables to narrow wide objects on hot queries, and avoid record-type sprawl and unindexed multi-select picklists.",
        "Design for the query rather than the entity: replace negative filters, leading-wildcard LIKEs, and multi-hop report joins with positive indexed filters and denormalized fields, and validate performance at full-sandbox scale.",
      ],
      trap: "Believing multi-select picklists can be indexed or that query selectivity tested on 10,000 rows guarantees performance at 10 million. Multi-select picklists are stored as unindexed strings, and non-selective full scans only surface at production-representative volume.",
    },
    {
      id: "lv-2",
      domain: "Large Data Volume Considerations",
      objective:
        "Given a customer scenario, recommend an optimal data archiving and purging plan, deciding what to archive, when, where, and how to satisfy storage and compliance requirements.",
      rules: [
        "Sequence archiving strictly as copy-verify-delete so the hot object actually shrinks, pair every archive target (Big Object, off-platform store, custom archive) with a retrieval path, and enforce category-level retention limits.",
        "Classify cold records by value and access frequency, encode statutory minimum retention floors and legal holds so purges never delete too early, archive or clean up child references before deleting parents, and keep a logged rollback plan.",
      ],
      trap: "Believing copying old records to a Big Object without deleting the source records improves performance, or that retention policies only specify maximum age. Leaving source rows in place doubles storage without helping query scans, and statutory minimums override aggressive purges.",
    },
    {
      id: "lv-3",
      domain: "Large Data Volume Considerations",
      objective:
        "Given a customer scenario, decide when to use virtualized data and choose among External Objects, Salesforce Connect adapters (OData, cross-org, custom), Data Connect, and copying data into Salesforce.",
      rules: [
        "Virtualize volatile, residency-bound, or massive datasets via Salesforce Connect External Objects (OData, cross-org, custom Apex) or zero-copy Data Connect, accepting no roll-up summaries, no validation rules, and no standard master-detail child support.",
        "Copy data into Salesforce when you need heavy writes, native Flows and triggers, validation rules, or fast reporting decoupled from external API rate limits; use a hybrid design to copy the hot slice and virtualize the rest.",
      ],
      trap: "Believing External Objects support native validation rules, roll-up summaries, and high-speed reporting independent of the source. Virtualization leaves the data remote, inheriting external latency and rate limits while giving up native sObject automation.",
    },
    // Data Migration
    {
      id: "mg-1",
      domain: "Data Migration",
      objective:
        "Given a customer scenario, recommend techniques and methods for ensuring high data quality at load time, including profiling, cleansing, deduplication, transformation, mapping, stewardship, and reconciliation.",
      rules: [
        "Follow the quality-first sequence (profile, cleanse, deduplicate in staging, transform via a versioned mapping contract, load through validation gates, reconcile) and review rejects files rather than trusting silent loader success.",
        "Start from post-migration business truths: resolve cross-source identity before loading so multi-source loads do not recreate duplicates, load parents before children via External IDs, and account for every row as loaded, merged, or rejected.",
      ],
      trap: "Believing it is faster to load raw extracts and let Salesforce duplicate rules clean them up afterward. Post-load deduplication creates live merge risk at scale; profiling, identity resolution, and deduplication belong in staging before insert.",
    },
    {
      id: "mg-2",
      domain: "Data Migration",
      objective:
        "Compare and contrast techniques for improving performance when migrating large data volumes into Salesforce, including Bulk API modes, batch sizing, ETL tools, incremental vs. big-bang strategies, and cutover planning.",
      rules: [
        "Switch to asynchronous Bulk API once volumes pass the low thousands, load parents before parent-grouped children to prevent row-lock contention (falling back to serial mode if needed), defer sharing, and watch bulk batch limits.",
        "Prefer an initial full load plus continuous delta syncs over a single big-bang freeze for large critical orgs, rehearse and time the final delta sync, and keep the legacy system read-only through a defined rollback window.",
      ],
      trap: "Believing maximum parallel Bulk API concurrency always loads fastest or that decommissioning the legacy system at cutover is clean. Uncoordinated parallel child loads trigger 'unable to obtain row lock' failures and exhaust limits, while immediate decommissioning destroys the rollback path.",
    },
    {
      id: "mg-3",
      domain: "Data Migration",
      objective:
        "Compare and contrast techniques for exporting data from Salesforce (full, incremental, archival), and recommend migration governance controls for cutover, rollback, and post-go-live validation.",
      rules: [
        "Match the export tool to the job (Data Export Service for coarse scheduled backups, Data Loader for scoped pulls, Bulk API queries for LDV warehouse feeds, reports for analysis) and remember exports honor the running user's FLS and sharing.",
        "Seed once then run SystemModstamp incremental exports paired with CDC delete events or ID reconciliation so deletes are never missed, chunk large exports to avoid QUERY_TIMEOUT, and reconcile archival exports before deleting source rows.",
        "Govern cutover with a timed and rehearsed runbook, authorized rollback triggers with a read-only legacy window, and four-part post-go-live validation (counts and aggregates, business scenarios, integration keys, access and sharing) before hypercare exit.",
      ],
      trap: "Believing scheduled Data Export provides point-in-time full restore or that SystemModstamp incremental exports capture deleted records. Data Export is a coarse snapshot limited by user visibility on API pulls, and SystemModstamp queries silently miss hard deletes unless paired with CDC or ID reconciliation.",
    },
  ],
};
