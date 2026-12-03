/**
 * src/data/cram/omni-studio-cert.ts - the OmniStudio Developer cram sheet.
 *
 * GENERATED from the course curriculum module, then reviewed. Objective text is the
 * official exam-guide wording; each rule is the deciding fact the lessons teach for that
 * objective, and each trap is the misconception the exam prices. Keeping this next to the
 * lessons means a curriculum change cannot silently leave the sheet stale: regenerate it.
 */
import type { CramSheet } from "@/lib/cram-sheets";

export const omniStudioCertCram: CramSheet = {
  series: "omni-studio-cert",
  title: "Salesforce Certified OmniStudio Developer",
  examFacts: {
    scoredQuestions: 60,
    unscoredUpTo: 5,
    minutes: 105,
    passPct: 72,
    versionLabel: "Spring '26",
  },
  domains: [
    { domain: "OmniStudio Fundamentals", weightPct: 18, examDraw: 11 },
    { domain: "FlexCards", weightPct: 15, examDraw: 9 },
    { domain: "OmniScripts", weightPct: 20, examDraw: 12 },
    { domain: "Integration Procedures", weightPct: 15, examDraw: 9 },
    { domain: "Data Mappers", weightPct: 17, examDraw: 10 },
    { domain: "Troubleshooting and Debugging", weightPct: 15, examDraw: 9 },
  ],
  objectives: [
    // OmniStudio Fundamentals
    {
      id: "f-1",
      domain: "OmniStudio Fundamentals",
      objective: "Describe the OmniStudio solution as it applies to common customer use case scenarios in different industries (telco, energy, healthcare, public sector, etc.).",
      rules: [
        "Match the scenario verb to the tool across every industry: OmniScript guides flows, FlexCard displays context, Integration Procedure orchestrates server-side, Data Mapper moves data, and Calculation Matrices/Procedures compute declarative rules.",
      ],
      trap: "Believing an Integration Procedure runs user-facing guided screens or that OmniStudio replaces all Apex and LWC. IPs are strictly server-side with no UI, and custom code still fills declarative gaps.",
    },
    {
      id: "f-2",
      domain: "OmniStudio Fundamentals",
      objective: "Determine a project's needs by evaluating a customer's requirements, assumptions, risks, and constraints.",
      rules: [
        "Separate functional requirements from hard constraints (performance, channel licensing, field-level security), validate environment assumptions against production, and choose Data Mapper Extract whenever FLS is required on FlexCard data.",
      ],
      trap: "Believing sandbox success guarantees production behavior or that a raw SOQL query enforces field-level security like a Data Mapper. Sandbox data and licenses differ from production, and the exam grades Data Mapper Extract as the FLS-safe choice.",
    },
    {
      id: "f-3",
      domain: "OmniStudio Fundamentals",
      objective: "Explain Managed Package Runtime vs. Standard Runtime, Automatic Upgrades, and Manual Intervention Upgrade.",
      rules: [
        "Managed Package Runtime ships in a namespaced Vlocity/OmniStudio package with manual or scheduled upgrades, while Standard Runtime uses native platform metadata deployed via SF CLI and upgraded automatically with Salesforce releases.",
      ],
      trap: "Believing Standard Runtime uses a managed package or that manual-intervention upgrades complete without human action. Manual upgrades require human review, re-publishing, and validation, and never confuse platform upgrades with your own org-to-org deploys.",
    },
    {
      id: "f-4",
      domain: "OmniStudio Fundamentals",
      objective: "Explain OmniStudio license requirements, Permission Set Licenses, and Permission Sets.",
      rules: [
        "Access flows top down through four gates: org license, user Permission Set License, Admin or User Permission Set, then object CRUD and field-level security (plus Communities/external runtime entitlements for Experience Cloud).",
      ],
      trap: "Believing the System Administrator profile alone grants OmniStudio designer access. Even an Admin needs the org license, Permission Set License, and OmniStudio Admin Permission Set to build and edit components.",
    },
    {
      id: "f-5",
      domain: "OmniStudio Fundamentals",
      objective: "Describe the tools required to complete the end-to-end implementation process (SFCLI, VBT, Migration, etc.).",
      rules: [
        "OmniStudio components are metadata, not record data: move Standard Runtime metadata via Salesforce CLI source commands, Managed Package DataPacks via Vlocity Build Tool (VBT) to preserve dependencies, and activate as a separate step after deploy.",
      ],
      trap: "Believing Data Loader moves OmniStudio components or that change sets reliably preserve nested sub-components. Data Loader moves records only, and change sets can drop nested OmniScript or IP dependencies.",
    },
    {
      id: "f-6",
      domain: "OmniStudio Fundamentals",
      objective: "Explain testing, versioning, and cloning through OmniStudio components.",
      rules: [
        "Save persists draft edits while Activate publishes the live version across channels; clone settled definitions when mostly reusing, snapshot versions to git for rollback, and test as a low-privilege user.",
      ],
      trap: "Believing saving a component makes changes live to end users or that versioning applies only to FlexCards. Saving leaves the active version unchanged until activation, and versioning spans all OmniStudio component types.",
    },
    // FlexCards
    {
      id: "fc-1",
      domain: "FlexCards",
      objective: "Configure data sources such as SOQL, Data Mapper, Integration Procedure, Custom, etc. and test resulting JSON structure.",
      rules: [
        "Preview the source JSON before building bindings to verify API names and wrappers, replace prototyping Custom JSON before publish, and pick Data Mapper Extract over SOQL/SOSL when field-level security matters.",
      ],
      trap: "Believing a FlexCard draws once per payload or that SOQL is graded over Data Mapper Extract for field-level security. A FlexCard loops one card per record in the payload, and Data Mapper Extract is the FLS-safe choice.",
    },
    {
      id: "fc-2",
      domain: "FlexCards",
      objective: "Construct single and multi-level FlexCards, organizing data using layouts and repeaters.",
      rules: [
        "Use one card with repeaters for nested arrays (one repeater per array, with child elements bound relative to the current item) and configure responsive widths on the 12-column grid for mobile.",
      ],
      trap: "Believing a repeater can iterate an object or accept absolute JSON paths inside its children. Repeaters require an array node, and child bindings must be relative (such as Subject, not Cases.Subject) or nested fields render blank.",
    },
    {
      id: "fc-3",
      domain: "FlexCards",
      objective: "Bind essential components to construct FlexCards and configure their properties.",
      rules: [
        "Bindings are exact, case-sensitive JSON path comparisons where mismatches render blank silently; keep derived logic in Data Mappers or IPs and use element format properties for currency, numbers, and dates.",
      ],
      trap: "Believing a blank FlexCard element points to a styling defect or that dates and currency format themselves. Check case-sensitive JSON binding paths, null values, and FLS before layout, and configure the element's format property.",
    },
    {
      id: "fc-4",
      domain: "FlexCards",
      objective: "Define and implement complex card actions, including launching OmniScripts, firing events, and updating other components.",
      rules: [
        "Pass record Id in action parameters so launched OmniScripts open pre-filled, coordinate card-to-card updates by firing an event on the publisher card and adding an event listener on the subscriber card, and use plain URLs for static links.",
      ],
      trap: "Believing card-to-card refresh needs Platform Cache or a second data source, or that firing an event without a listener raises an error. Events with no listener fail silently, and putting the listener on the wrong card leaves the target stale.",
    },
    {
      id: "fc-5",
      domain: "FlexCards",
      objective: "Configure advanced FlexCard properties: Event Listeners, Session Variables, Public Attributes, multi-language, child FlexCards, and custom LWC integration.",
      rules: [
        "Match the property to data direction: Public Attributes receive reusable context from the host, Event Listeners react to named events, Session Variables hold transient per-session state, and child cards or custom LWCs extend UI.",
      ],
      trap: "Believing session variables persist across reloads or that hardcoded context supports reuse. Hardcoding context prevents reusing the card on other records, and durable data must come from records or server calls.",
    },
    {
      id: "fc-6",
      domain: "FlexCards",
      objective: "Control FlexCard appearance two ways: element-level inline styling for one-off tweaks and shared themes for consistent branding.",
      rules: [
        "Put brand design variables and component styles in a shared theme assigned to cards, reserve inline element styling for one-off exceptions (inline overrides theme), and verify contrast and touch targets.",
      ],
      trap: "Believing theme updates automatically override inline element styles or reach unassigned cards. Element-level inline styling takes precedence over shared themes, and unassigned cards keep default styles.",
    },
    {
      id: "fc-7",
      domain: "FlexCards",
      objective: "Use FlexCard states and element-level conditions to show, hide, or restyle content when expressions against card data evaluate true.",
      rules: [
        "Always build an empty state and error state, order specific state conditions above broad catch-alls (first true match wins), match condition value types, and use element-level conditions to restyle single elements.",
      ],
      trap: "Believing zero records is an edge case that needs no empty state or that a condition type mismatch raises an error. Missing empty states leave blank cards, and type mismatches or shadowed state conditions fail silently.",
    },
    {
      id: "fc-8",
      domain: "FlexCards",
      objective: "Embed one FlexCard definition across Lightning pages, Experience Cloud sites, OmniScripts, and mobile, and design it for reuse with public attributes.",
      rules: [
        "Declare required context as Public Attributes so one auto-generated LWC wrapper embeds across Lightning, Experience Cloud (with Communities licensing), OmniScripts, and mobile, and verify context and data on every channel.",
      ],
      trap: "Believing a card built on a Lightning record page automatically receives record context in Experience Cloud or mobile. Non-record surfaces supply context differently, so testing only on Lightning misses portal and mobile blanks.",
    },
    {
      id: "fc-9",
      domain: "FlexCards",
      objective: "Describe and apply FlexCard best practices.",
      rules: [
        "Validate data source JSON paths before binding, keep queries filtered and lean, cache only stable expensive data, use Data Mapper for FLS or Integration Procedure for multi-source data, and compose shared blocks as child cards or LWCs.",
      ],
      trap: "Believing multiple card-level data sources or unfiltered queries are acceptable instead of one consolidated Integration Procedure. Multiple sources and unfiltered queries bloat payloads, risk limits, and drift when duplicated.",
    },
    // OmniScripts
    {
      id: "os-1",
      domain: "OmniScripts",
      objective: "Configure OmniScript elements and dynamic interactions using the shared data JSON.",
      rules: [
        "Every element name becomes a JSON key (so keep names unique and path-safe), use local Formulas to compute from existing script JSON, use Actions only to fetch or write externally, and inspect data JSON first when debugging.",
      ],
      trap: "Believing two elements in the same scope can share a name or that a Formula can query Salesforce records. Duplicate names silently overwrite JSON keys, and fetching record data requires an Action rather than a Formula.",
    },
    {
      id: "os-2",
      domain: "OmniScripts",
      objective: "Embed and exchange data with Child OmniScripts, FlexCards, and Custom LWCs.",
      rules: [
        "Use Child OmniScripts for reusable sub-processes, embedded FlexCards for live contextual display (passing the identifier before render), and custom LWCs for unsupported UI, explicitly wiring child and LWC outputs into script JSON nodes.",
      ],
      trap: "Believing custom LWC data merges automatically into the parent OmniScript JSON or that a contextual FlexCard works without passed identifiers. Unwired LWC outputs and unmapped child outputs vanish without error.",
    },
    {
      id: "os-3",
      domain: "OmniScripts",
      objective: "Customize OmniScript appearance using styling and themes.",
      rules: [
        "Define brand colors, fonts, spacing, and buttons in a shared theme across OmniScripts and FlexCards, use element-level styling only for deliberate exceptions to prevent theme drift, and verify responsive layouts at mobile widths.",
      ],
      trap: "Believing styling individual elements across scripts is easy to maintain or that desktop layouts adapt cleanly without testing. Inline overrides cause theme drift during brand refreshes, and narrow viewports stack columns differently.",
    },
    {
      id: "os-4",
      domain: "OmniScripts",
      objective: "Configure advanced OmniScript properties: multi-language translations, Save Options, Knowledge Articles, and Messaging Framework.",
      rules: [
        "Match scenario verb to property: multi-language for per-string locale translations, Save Options with a resume path for draft-and-resume, Knowledge Articles for in-flow help, and Messaging Framework (template plus post-work send action) for SMS/email.",
      ],
      trap: "Believing Knowledge Articles enforce field validation or that Save Options works without configuring the resume load path. Help articles do not validate inputs, draft saves need a resume flow, and Messaging requires both template and send action after completion.",
    },
    {
      id: "os-5",
      domain: "OmniScripts",
      objective: "Embed OmniScripts across UI components and different channels.",
      rules: [
        "Deploy both the OmniScript and its auto-generated LWC wrapper, pass recordId context at launch instead of hardcoding values, confirm Experience Cloud licensing for portals, and verify context and responsive layout on every channel.",
      ],
      trap: "Believing record context passes automatically across every channel or that an admin-only Lightning test proves portal readiness. Each channel supplies context differently, and portals fail without Experience Cloud licenses and wrapper deployment.",
    },
    {
      id: "os-6",
      domain: "OmniScripts",
      objective: "Describe best practices for OmniScripts.",
      rules: [
        "Compose modular Child OmniScripts instead of one monolith, use consistent space-free JSON element names, consolidate external calls into one Integration Procedure, and test happy, edge, and error paths in Preview debug mode before activating.",
      ],
      trap: "Believing one giant OmniScript with per-element callouts is easier to maintain than modular children and an Integration Procedure. Monolithic scripts duplicate logic, multiply server round trips, and hide JSON bugs if Preview debug testing is skipped.",
    },
    // Integration Procedures
    {
      id: "ip-1",
      domain: "Integration Procedures",
      objective: "Design Integration Procedures for server-side orchestration.",
      rules: [
        "Run multiple server-side actions in one round trip (extract, transform, integrate, persist, respond) with each action feeding the next via JSON paths, and define input/output JSON contracts enforced by a Response Action.",
      ],
      trap: "Believing Integration Procedures provide user screens or that splitting one operation into many tiny IPs improves performance. IPs have no UI, and chaining many small IPs recreates the network round-trip overhead IPs exist to eliminate.",
    },
    {
      id: "ip-2",
      domain: "Integration Procedures",
      objective: "Select and configure Integration Procedure action types: Groups, Data Mapper, HTTP, Remote, and Sub-IP.",
      rules: [
        "Map each action to its job: Groups for conditional phases, Data Mapper actions to reuse mappers, HTTP Actions with Named Credentials for REST callouts, Remote Actions for Apex, and Sub-IPs whose output nodes downstream steps read by JSON path.",
      ],
      trap: "Believing an HTTP Action works without a Named Credential or that a Sub-IP's output automatically merges without a downstream JSON path reference. Missing Named Credentials fail auth, and unreferenced Sub-IP outputs are silently ignored.",
    },
    {
      id: "ip-3",
      domain: "Integration Procedures",
      objective: "Apply conditional logic, loops, and branching to control Integration Procedure execution.",
      rules: [
        "Gate steps with Execution Conditional Formulas, iterate arrays with Loop Blocks (shaping objects into arrays first if needed), route mutually exclusive paths with If-Else Conditional Blocks, and include an explicit empty-case path.",
      ],
      trap: "Believing a Loop Block can iterate over an object or that a condition on an absent JSON path throws an error. Loop Lists require an array node, and conditions on missing or null paths silently evaluate false and skip the step.",
    },
    {
      id: "ip-4",
      domain: "Integration Procedures",
      objective: "Implement chainable Integration Procedures to split long-running processes into multiple transactions.",
      rules: [
        "Enable Chainable (and Queueable Chainable or Chain On Step for heavy steps or pre-callout commits) only when synchronous work risks governor limits, giving every independent transaction link its own error handling and idempotent design.",
      ],
      trap: "Believing chainable links share one rollback or should be used for fast synchronous lookups. Each chain link commits in its own asynchronous transaction so link 3 failing leaves links 1 and 2 committed, and unneeded chaining hurts simple-lookup performance.",
    },
    {
      id: "ip-5",
      domain: "Integration Procedures",
      objective: "Determine and configure caching mechanisms within Integration Procedures to maximize performance.",
      rules: [
        "Cache only stable, expensive data: use Org Cache for non-sensitive data shared by all users, Session Cache for user-specific data, match TTL to source volatility, key on every varying input, and actively invalidate on source updates.",
      ],
      trap: "Believing user-specific data can sit in Org Cache or that volatile values benefit from caching. Org Cache leaks user-restricted data across all users, and too-long TTLs or coarse cache keys serve stale or wrong records.",
    },
    {
      id: "ip-6",
      domain: "Integration Procedures",
      objective: "Implement robust exception handling using Try/Catch blocks to manage failures and ensure proper rollback.",
      rules: [
        "Wrap external calls in Try/Catch Blocks with Fail On Block Error and Fail On Step Error checked, order risky external calls before Data Mapper Loads (or enable Rollback On Error), use Failure Conditional Formulas for zero-record checks, and log plus return controlled errors in Catch.",
      ],
      trap: "Believing a silent Catch branch or a write placed before an external callout is safe. Swallowing errors hides partial inconsistencies, and writing records before a risky call leaves orphaned data unless Rollback On Error is enabled.",
    },
    {
      id: "ip-7",
      domain: "Integration Procedures",
      objective: "Configure the Response Action to return specific data as the IP output contract.",
      rules: [
        "Include a Response Action in every caller-facing IP using Additional Output with Return Only Additional Output as a tight allowlist, use one consistent JSON wrapper on success and error, and put HTTP status codes in a StatusCode Response Header.",
      ],
      trap: "Believing an IP without a Response Action returns the full data JSON by default or that Return Full Data JSON is safe alongside Additional Output. Without a Response Action the IP returns no defined output, and Return Full Data JSON leaks intermediate nodes.",
    },
    {
      id: "ip-8",
      domain: "Integration Procedures",
      objective: "Describe best practices for Integration Procedures.",
      rules: [
        "Build focused, well-named single-operation IPs instead of monoliths, reuse Data Mappers instead of inline mapping, enforce consistent structured error responses across all IPs, chain only long work, and test every action in Preview/Action Debugger before activation.",
      ],
      trap: "Believing one massive IP for every task or inconsistent error formats save effort. Monolithic IPs resist reuse and testing, and inconsistent error shapes prevent callers from using one reliable error handler.",
    },
    // Data Mappers
    {
      id: "dm-1",
      domain: "Data Mappers",
      objective: "Define and configure Data Mappers to extract, transform, load, and map data between sources and targets.",
      rules: [
        "Pick the interface by job: Turbo Extract for fast single-object reads, Extract for multi-object reads with formulas, Load for Salesforce writes, and Transform for reshaping JSON, XML, Apex classes, sObjects, PDF, and DocuSign without touching the org.",
      ],
      trap: "Believing Data Mappers only handle JSON or that raw SOQL enforces field-level security automatically. Data Mappers support XML, sObjects, Apex, PDF, and DocuSign, and respect FLS when EnforceDMFLSAndDataEncryption is enabled.",
    },
    {
      id: "dm-2",
      domain: "Data Mappers",
      objective: "Configure and retrieve data from multiple objects with various filter options using the Data Mapper Extract Interface.",
      rules: [
        "Query up to three related objects in one Extract using relationship notation, parameterize WHERE filters with colon syntax (such as :industry) for reuse, map only needed output keys, and rely on Extract for FLS enforcement.",
      ],
      trap: "Believing you need multiple Extracts stitched together for parent-child reads or hardcoded filter literals for consistency. Hardcoded filters destroy reuse, and one Extract queries related objects while respecting FLS.",
    },
    {
      id: "dm-3",
      domain: "Data Mappers",
      objective: "Configure and retrieve data from a single object and related fields using the Turbo Extract Interface.",
      rules: [
        "Choose Turbo Extract for fast single-primary-object reads that pull lookup and child relationship fields in one optimized pass, define the anchor input parameter (record Id), and select only needed fields.",
      ],
      trap: "Believing Turbo Extract supports multi-object filters and formulas, or conversely that it cannot pull any related fields. Turbo Extract reads related lookup and child fields in one pass, but lacks formulas, output mapping, and multi-object filtering.",
    },
    {
      id: "dm-4",
      domain: "Data Mappers",
      objective: "Configure and import data to multiple objects using the Data Mapper Load Interface.",
      rules: [
        "Use Load to insert, update, or delete across multiple objects, link child lookups to parents explicitly by Id or external ID, configure external-ID upserts for idempotent re-runs, and enable rollback-on-error for atomicity.",
      ],
      trap: "Believing Load automatically links child records to parents or prevents duplicates on repeated runs without an external ID. Without external-ID upsert keys re-runs create duplicates, and without rollback-on-error failed multi-object writes leave partial records.",
    },
    {
      id: "dm-5",
      domain: "Data Mappers",
      objective: "Configure the Data Mapper Transform Interface to prepare data for downstream use (JSON, XML) and document generation (PDF, DocuSign).",
      rules: [
        "Build Transform backward from the consumer's output template to reshape payloads into exact JSON, XML, or custom contracts with renamed keys and formulas, and feed PDF and DocuSign document templates without reading or writing Salesforce.",
      ],
      trap: "Believing Extract prepares document templates or that Transform reads and writes Salesforce objects. Only Transform feeds PDF and DocuSign data models, and it performs pure intermediate transformation with no database reads or writes.",
    },
    {
      id: "dm-6",
      domain: "Data Mappers",
      objective: "Configure formulas to create or modify values within Data Mappers across the Extract, Transform, and Load interface types.",
      rules: [
        "Use formulas across Extract, Transform, and Load (one root operation with nested functions) for CONCAT, arithmetic, and exact FORMATDATETIME tokens (note MM/DD/YYYY resets time), guard nulls with IF(ISBLANK(...)), and compute once in the mapper.",
      ],
      trap: "Believing formulas work in only one mapper type or that unguarded null fields fail loudly. Formulas run across Extract, Transform, and Load, and unguarded nulls or wrong date tokens silently emit blanks or wrong timestamps.",
    },
    {
      id: "dm-7",
      domain: "Data Mappers",
      objective: "Map source and target data structures to achieve the expected output structure.",
      rules: [
        "Treat output mapping as the consumer contract: design target keys and casing for the consumer rather than mirroring source objects, use colon path separators, keep output keys unique, and map arrays with listname|# and a list output type.",
      ],
      trap: "Believing dot notation works in Data Mapper output paths or that you should rename mismatched keys in every consumer. Data Mapper paths use colons (such as Case:Last_Name__c), and omitting listname|# turns array outputs into scalars.",
    },
    {
      id: "dm-8",
      domain: "Data Mappers",
      objective: "Describe best practices for Data Mappers.",
      rules: [
        "Apply the five habits: verify Required Permission and EnforceDMFLSAndDataEncryption first, parameterize filters and keys for reuse, shape outputs to consumer contracts, preview with edge/null sample JSON, and limit reads to three or fewer indexed objects.",
      ],
      trap: "Believing happy-path preview with hardcoded filters is production ready or that raw SOQL matches Data Mapper security. Hardcoded filters block reuse, skipped null/edge previews ship silent blanks, and raw SOQL lacks built-in FLS controls.",
    },
    // Troubleshooting and Debugging
    {
      id: "t-1",
      domain: "Troubleshooting and Debugging",
      objective: "Resolve FlexCard display and state issues.",
      rules: [
        "Diagnose in strict order: inspect data JSON first, verify case-sensitive bindings and repeater-relative paths, check state condition types and values, inspect Debug Console requests/responses, and reproduce as a low-privilege user.",
      ],
      trap: "Believing a blank FlexCard means the layout is broken and needs rebuilding. Rebuilding destroys evidence; blank cards almost always trace to missing fields, wrong JSON paths, type mismatches in state conditions, or non-admin FLS gaps.",
    },
    {
      id: "t-2",
      domain: "Troubleshooting and Debugging",
      objective: "Resolve OmniScript errors and rendering issues.",
      rules: [
        "Run in Preview debug mode and inspect the data JSON at the failure point before changing anything, hunt duplicate element names that overwrite keys, check Conditional View visibility before suspecting bugs, and read Action Debugger payloads.",
      ],
      trap: "Believing a hidden element is broken or that duplicate element names raise a save error. False Conditional View rules hide elements by design, and duplicate element names silently overwrite each other's JSON key.",
    },
    {
      id: "t-3",
      domain: "Troubleshooting and Debugging",
      objective: "Resolve Data Mapper output and mapping issues.",
      rules: [
        "Trace the four-stage pipeline in Debug Console order: read input JSON first, check filters and parameters (such as null ContextId) for empty outputs, then check mappings/formulas for wrong shapes, and test edge values and date formats.",
      ],
      trap: "Believing an empty Extract output means the Mapping tab is wrong. A Data Mapper can only map what it retrieves, so empty responses trace upstream to a null parameter or WHERE filter, not to output mappings.",
    },
    {
      id: "t-4",
      domain: "Troubleshooting and Debugging",
      objective: "Resolve Integration Procedure execution errors.",
      rules: [
        "Read the Debug Console per-action log to locate the failing action and inspect both request and response: check Named Credentials on HTTP status codes, trace missing JSON paths back to upstream producers, wrap externals in Try/Catch, and use chaining for governor limits.",
      ],
      trap: "Believing the action that threw the error is always the action to edit. A downstream action failing on an absent JSON path is innocent when an upstream action never produced the expected node.",
    },
    {
      id: "t-5",
      domain: "Troubleshooting and Debugging",
      objective: "Resolve caching problems.",
      rules: [
        "Split the cache symptom before editing: stale data after source updates points to TTL or missing invalidation, while wrong user or product data points to Org vs Session Cache scope or incomplete cache keys.",
      ],
      trap: "Believing stale or leaked cache data requires rebuilding the Integration Procedure or adjusting permissions. Healthy procedures still serve stale or wrong values when TTL outlives volatility, user data enters Org Cache, or cache keys omit varying inputs.",
    },
    {
      id: "t-6",
      domain: "Troubleshooting and Debugging",
      objective: "Resolve permissions and access issues.",
      rules: [
        "Reproduce 'works for admin, fails for users' as a low-privilege user and walk the access chain top down: org license, PSL, Admin vs User permission set, object CRUD, FLS (blank fields), and sharing rules (missing records), granting least privilege.",
      ],
      trap: "Believing you can troubleshoot user access problems while logged in as System Administrator or fix them by widening everyone's access. Admin context masks missing PSLs, FLS, and sharing gaps, and broad grants violate least privilege.",
    },
    {
      id: "t-7",
      domain: "Troubleshooting and Debugging",
      objective: "Resolve missing or broken JSON.",
      rules: [
        "Separate broken JSON (malformed syntax, unescaped quotes/newlines) from missing JSON (valid parse, absent value or case/path typo), capture and parse the raw payload, copy exact keys from the Response node, and scan for duplicate keys.",
      ],
      trap: "Believing UI edits can fix malformed JSON or that guessed camelCase paths match payload keys. Malformed payloads must be fixed and escaped at the emitter, and case-sensitive JSON keys should be copied straight from the Response node.",
    },
    {
      id: "t-8",
      domain: "Troubleshooting and Debugging",
      objective: "Resolve publishing and deployment issues.",
      rules: [
        "Separate deployed from published (CLI deploys do not activate), deploy dependencies before consumers (or use VBT DataPacks to keep dependencies together), and compare active versions and OmniStudio runtimes across sandbox and production.",
      ],
      trap: "Believing a green Salesforce CLI deploy automatically makes the new version live or pulls dependencies along. CLI deploys standalone metadata in inactive state, so missing base components or unactivated versions explain why production still serves old behavior.",
    },
    {
      id: "t-9",
      domain: "Troubleshooting and Debugging",
      objective: "Use the OmniStudio Debug Console to diagnose component behavior.",
      rules: [
        "Open the Debug Console before editing anything, filter by component and session ID to isolate one user's flow, read the request and response together to spot the gap, and verify the fix in a fresh log entry.",
      ],
      trap: "Believing you can diagnose a wrong response by reading only the response payload or scrolling unfiltered logs. A seemingly broken response is often the valid answer to a malformed or empty request, and session filtering isolates the exact run.",
    },
  ],
};
