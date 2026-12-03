/**
 * src/data/cram/sf-omni-consultant.ts - the OmniStudio Consultant cram sheet.
 *
 * GENERATED from the course curriculum module, then reviewed. Objective text is the
 * official exam-guide wording; each rule is the deciding fact the lessons teach for that
 * objective, and each trap is the misconception the exam prices. Keeping this next to the
 * lessons means a curriculum change cannot silently leave the sheet stale: regenerate it.
 */
import type { CramSheet } from "@/lib/cram-sheets";

export const sfOmniConsultantCram: CramSheet = {
  series: "sf-omni-consultant",
  title: "Salesforce Certified OmniStudio Consultant",
  examFacts: {
    scoredQuestions: 60,
    unscoredUpTo: 5,
    minutes: 105,
    passPct: 67,
    versionLabel: "Spring '26",
  },
  domains: [
    { domain: "OmniStudio Fundamentals", weightPct: 16, examDraw: 10 },
    { domain: "FlexCards", weightPct: 18, examDraw: 11 },
    { domain: "OmniScripts", weightPct: 17, examDraw: 10 },
    { domain: "Integration Procedures", weightPct: 17, examDraw: 10 },
    { domain: "Data Mappers", weightPct: 17, examDraw: 10 },
    { domain: "Best Fit Solutions", weightPct: 15, examDraw: 9 },
  ],
  objectives: [
    // OmniStudio Fundamentals
    {
      id: "r-1",
      domain: "OmniStudio Fundamentals",
      objective: "Describe the OmniStudio solution and common customer use case scenarios in different industries (telco, energy, healthcare, public sector, etc.).",
      rules: [
        "One family, four tools, one shared runtime and metadata model: FlexCard displays, OmniScript guides, Integration Procedure orchestrates server-side, and Data Mapper moves data.",
        "Every vertical reuses the same toolkit; pick the tool by process verb, then map industry rules, field-level security, and audit requirements per org.",
      ],
      trap: "Believing OmniStudio replaces the platform security model or ships industry-specific tool variants. Every industry reuses the same declarative toolkit, and standard object permissions, field-level security, and sharing rules still govern what users see.",
    },
    {
      id: "r-2",
      domain: "OmniStudio Fundamentals",
      objective: "Determine a project's needs by evaluating a customer's requirements, assumptions, risks, and constraints.",
      rules: [
        "Walk an end-to-end scenario with sample data to separate the process the user needs from the screens they sketch, and get written sign-off on assumptions and acceptance criteria.",
        "A constraint is a hard boundary marked by 'must' while a risk is a condition that might happen; surface conflicting constraints for a customer decision and assign concrete mitigations to top risks.",
      ],
      trap: "Believing you can accept a stated requirement at face value or quietly trade off conflicting constraints. Unvalidated assumptions silently become broken production constraints, and conflicts between hard boundaries like scope and timeline require an explicit customer decision.",
    },
    {
      id: "r-3",
      domain: "OmniStudio Fundamentals",
      objective: "Explain the purpose of FlexCards, OmniScripts, Integration Procedures, and Data Mappers, and choose the right OmniStudio tool for each business need.",
      rules: [
        "Match the need to its verb: display context in a FlexCard, guide capture in an OmniScript, orchestrate systems in an Integration Procedure, and reshape or move data in a Data Mapper.",
        "Classify the need before picking a tool, promote capabilities shared across flows into one reusable Integration Procedure or Data Mapper, and re-evaluate any choice that fails the requirements baseline.",
      ],
      trap: "Believing you can put system-to-system calls directly inside an OmniScript or force a multi-step intake into a FlexCard. Wiring HTTP calls into an OmniScript couples UI to integration instead of reusing an Integration Procedure, and a FlexCard cannot drive step-by-step validation and branching.",
    },
    {
      id: "r-4",
      domain: "OmniStudio Fundamentals",
      objective: "Explain Managed Package Runtime vs. Standard Runtime, Automatic Upgrades, and Manual Intervention Upgrade.",
      rules: [
        "Confirm the org's runtime before building anything: Managed Package Runtime ships via vendor package releases, while Standard Runtime runs natively as platform metadata.",
        "Match the upgrade path to the org's tolerance for change: low tolerance takes manual upgrades in review-test-schedule order, while high tolerance takes automatic upgrades.",
      ],
      trap: "Believing the runtime is a free architectural choice or that manual upgrades can skip sandbox testing. Environment and licensing usually dictate the runtime, and skipping sandbox validation before a manual upgrade risks breaking live production artifacts.",
    },
    {
      id: "r-5",
      domain: "OmniStudio Fundamentals",
      objective: "Explain OmniStudio license requirements, Permission Set Licenses, and Permission Sets.",
      rules: [
        "Two layers gate every user: the Permission Set License entitles the seat and the Permission Set grants actual builder or runtime tools, so license only the roles that need OmniStudio.",
        "Build a small, role-based set of permission sets for builders, reviewers, and end users, reclaim Permission Set Licenses at offboarding, and verify each role in a sandbox.",
      ],
      trap: "Believing a Permission Set alone grants OmniStudio access or that every user should receive the builder set. Without the Permission Set License the user is unentitled, and handing builder permissions to end users lets them edit artifacts they should only run.",
    },
    // FlexCards
    {
      id: "r-6",
      domain: "FlexCards",
      objective: "Recommend the most efficient data source for a FlexCard by weighing performance requirements against data complexity, and explain how FlexCard data source properties govern behavior.",
      rules: [
        "Pick the lightest source that fits the data shape: Custom JSON for static mocks, SOQL Query for flat single-object live reads, Data Mapper for mapped or nested objects, and Integration Procedure for computed or cross-system data.",
        "Setup properties govern the whole card: map case-sensitive context variables like {recordId} in Input Map, tune Refresh Interval(ms) and Record Change listeners, and enable Repeat Records only for per-record cards.",
      ],
      trap: "Believing every FlexCard should use an Integration Procedure or that a Record Change listener catches backend updates. Unnecessary IPs add orchestration overhead over a flat query or Data Mapper, and Record Change listeners only react to edits made in the same browser tab.",
    },
    {
      id: "r-7",
      domain: "FlexCards",
      objective: "Guide the design of FlexCards to display relevant information from multiple data sources using available elements, ensuring data is presented clearly and logically based on user role and context.",
      rules: [
        "Assemble multi-source data in one Integration Procedure payload already shaped for the layout, order the card from identity to facts to actions, and match elements to data shapes with aggregated series for charts.",
        "Design for the primary role's task first, present only the fields that role needs even if the source returns more, and use conditional rendering to adapt data and allowed actions per role.",
      ],
      trap: "Believing one static card should display every returned field and every action for every role, or that a chart element rolls up raw rows client-side. Charts require pre-aggregated data from the Integration Procedure, and extra fields or forbidden actions bury decisions and invite misuse.",
    },
    {
      id: "r-8",
      domain: "FlexCards",
      objective: "Recommend the implementation of necessary actions (links, modals, launching OmniScripts, calling Integration Procedures, child FlexCards) on FlexCards to drive user workflows and business processes.",
      rules: [
        "Match the action to the next step: modal for quick in-context work, OmniScript with context parameters passed for guided multi-step capture, Integration Procedure for server work, and link only when leaving the page.",
        "Use embeddable child FlexCards with shallow one-to-two-level nesting, pass context down rather than hardcoding records, and define an explicit return contract so the parent reacts.",
      ],
      trap: "Believing you can launch an OmniScript without passing record context or deeply nest child FlexCards that each fetch their own data. Missing context forces users to re-enter data on a blank flow, and deep self-fetching children multiply round trips and obscure data contracts.",
    },
    {
      id: "r-9",
      domain: "FlexCards",
      objective: "Advise on using conditional rendering and state variables to dynamically adjust a card's appearance or content based on underlying data or user interaction.",
      rules: [
        "Design conditional rendering alongside the data source so every referenced field is in the payload, hide elements users must not see, and restyle elements users must interpret.",
        "Store transient interaction values in initialized state variables with one clear owner per variable, keeping record data in the data source so the card updates without a server round trip.",
      ],
      trap: "Believing you can write conditions on fields omitted from the data source or store transient UI state in the record data source. Missing fields cause conditions to silently never fire, and uninitialized or multi-owner state variables make first load and interactions unpredictable.",
    },
    {
      id: "r-10",
      domain: "FlexCards",
      objective: "Prescribe the optimal placement and methods for embedding FlexCards within Salesforce (component, tab, console) to meet strategic user enablement goals.",
      rules: [
        "Match placement to context and space: record-page components anchor automatically to one record, console views keep compact task cards inside the agent's workspace, and tabs supply no record anchor.",
        "Define the user enablement goal before picking a placement, weigh record anchor against cross-record reach, and validate card behavior in each target placement.",
      ],
      trap: "Believing a record-bound FlexCard works on a standalone tab without sourcing its own context or that placement comes after layout design. A tab has no record anchor, and a card designed before committing to its placement often mismatches the context and space where users work.",
    },
    {
      id: "r-11",
      domain: "FlexCards",
      objective: "Discuss best practices for FlexCards.",
      rules: [
        "Keep payloads lean by returning only bound or rule-checked fields, avoid unnecessary child-card nesting when a flat card suffices, and test the card in its real placement with live data.",
        "Walk scenarios in fixed order: identify user and workflow, choose Turbo Extract for simple single-record lookups or Integration Procedure for multi-source data, design layout and actions, then place where work happens.",
      ],
      trap: "Believing editor preview success guarantees production behavior or that heavy nested cards outperform a flat card. Editor previews miss missing input mappings, absent fields, and placement context issues that break with real data in the target placement.",
    },
    // OmniScripts
    {
      id: "r-12",
      domain: "OmniScripts",
      objective: "Recommend effective multi-step, conditional, and branched OmniScript designs that align with defined business processes and user journeys, including multi-language support.",
      rules: [
        "Design the data JSON contract first, group one logical user decision per Step, and capture source fields before any conditional Element that reads them.",
        "Pick the coarser branch mechanism (conditional Step for whole phases, conditional Element for single fields) and translate every Element on every branch, reading launch locale from user settings or URL rather than data JSON.",
      ],
      trap: "Believing you can branch on a field captured in a later Step or control multi-language locale from a data JSON node. Forward-referenced conditions evaluate against empty data and never trigger, and multi-language applies per Element from the launch user language or URL parameter.",
    },
    {
      id: "r-13",
      domain: "OmniScripts",
      objective: "Give guidance on the appropriate Data Mappers and Integration Procedures to use inside an OmniScript to fetch, transform, and save data toward a specific business outcome.",
      rules: [
        "Use a Data Mapper for a single deterministic transform or single-object read/write and an Integration Procedure for multi-step or multi-system orchestration, defining and testing the JSON input contract up front.",
        "Design fetch-transform-save as one pipeline: fetch only needed fields once, assign one owner per transform, keep save mappings synced across all branches, and choose incremental vs end save by business need.",
      ],
      trap: "Believing you should compute the same transform in both the OmniScript and a Data Mapper or add a branch without updating the save mapping. Dual owners drift over time, and new branch fields omitted from the save mapping are silently dropped.",
    },
    {
      id: "r-14",
      domain: "OmniScripts",
      objective: "Recommend the proper components to respond to business needs (Steps, Blocks, Inputs, Display Functions, Formulas, etc.).",
      rules: [
        "Follow the Step-Block-Input hierarchy: one Step per user intent, repeatable Blocks instead of duplicated Inputs for lists, matched Input types for clean data, and unique JSON names.",
        "Use a Formula to compute and persist a JSON value once where it is consumed, a Display Function only to render output, and handle empty or branch-skipped fields explicitly.",
      ],
      trap: "Believing a Display Function stores a reusable JSON node or that duplicating individual Inputs replaces a repeatable Block. Display Functions store nothing for downstream actions, and duplicated Inputs collide in JSON instead of producing a clean array.",
    },
    {
      id: "r-15",
      domain: "OmniScripts",
      objective: "Advise on leveraging LWC embeds and custom and standard components within OmniScripts, including child OmniScripts for reuse and FlexCards to enhance user experience and maintain corporate branding.",
      rules: [
        "Default to standard elements and add an LWC embed only when standard UI falls short, defining its JSON read/write contract up front and passing data via JSON instead of letting the LWC re-fetch.",
        "Ask if the user interacts or only views: extract a child OmniScript only when two or more parents reuse a sub-journey with unique non-colliding names, and embed a FlexCard for branded read-only display.",
      ],
      trap: "Believing a single-use sub-journey deserves a child OmniScript or that an embedded LWC should run its own Salesforce fetches. Single-use children add indirection without reuse, and extra LWC queries duplicate the OmniScript's fetch and add latency.",
    },
    {
      id: "r-16",
      domain: "OmniScripts",
      objective: "Prescribe solid validation rules, error messages, and conditional steps that guide users and manage unexpected outcomes or data inconsistencies.",
      rules: [
        "Validate at entry with element-level rules for single fields and step-level rules for cross-field checks, write actionable error messages naming field and fix, and guard against empty branch fields.",
        "Gate steps with Conditional View on populated JSON values, design explicit failure paths for empty fetches or rejected saves, and surface fetched-vs-entered data conflicts instead of letting last write win.",
      ],
      trap: "Believing cross-field validation belongs at the element level or that silent overwrite is acceptable on a data conflict. Element-level validation runs before the second field exists, and letting the last write win silently loses conflicting updates without a corrective step.",
    },
    {
      id: "r-17",
      domain: "OmniScripts",
      objective: "Discuss best practices for OmniScripts.",
      rules: [
        "Lock the data JSON contract first, fetch once and reuse, right-size tools to scope, keep builds under 750 elements and 4 MB LWC size, and test every branch and failure path.",
        "Walk scenario designs concretely by mapping user intents to named Steps, Blocks, Inputs, and server tools, tracing fetch-transform-save contracts, and building a test matrix covering empty and failure cases.",
      ],
      trap: "Believing an OmniScript design is complete once the happy path works or that re-fetching the same record on every Step is harmless. Repeated fetches waste round trips, and unwalked branches or empty-fetch failures break in production.",
    },
    // Integration Procedures
    {
      id: "r-18",
      domain: "Integration Procedures",
      objective: "Give high-level guidance on how HTTP Actions are configured and managed to connect Integration Procedures to external systems securely.",
      rules: [
        "Keep endpoint URLs and auth in a Named Credential, configure both request and response mapping surfaces separately, and design the error path before testing so 200-empty or HTTP failures are diagnosable.",
        "Use Named Credentials as the security boundary preferring OAuth 2.0 token refresh over basic auth, and add a Data Mapper Transform to reshape nested external responses for client components.",
      ],
      trap: "Believing basic auth or hardcoding endpoints and secrets in the HTTP Action is fine when you only map the request phase. Hardcoded endpoints break on environment moves, raw secrets leak in exports, and an unmapped response returns empty output even on HTTP 200.",
    },
    {
      id: "r-19",
      domain: "Integration Procedures",
      objective: "Explain, dependent upon the customer's use case, how an HTTP Action is configured and managed (REST vs. SOAP, authentication scenarios).",
      rules: [
        "Let the REST endpoint contract drive method and surface: GET for reads with parameters in path or query (never body), POST to create, PUT/PATCH to update, and DELETE to remove, against the real response payload.",
        "Use SOAP only when no REST endpoint exists: send a POST with an XML envelope matching the WSDL, place WS-Security credentials inside the envelope security header, and reshape verbose XML via Data Mapper Transform.",
      ],
      trap: "Believing you can send a body on a REST GET, use POST for reads, or put WS-Security credentials in an HTTP header for SOAP. GET bodies are ignored or rejected, read-via-POST risks side effects, and SOAP requires an XML POST envelope with WS-Security inside the body header.",
    },
    {
      id: "r-20",
      domain: "Integration Procedures",
      objective: "Recommend approaches for strategically using Data Mapper Transform, Set Values, and Response actions to transform, filter, and structure data before sending to client-side components.",
      rules: [
        "Reshape existing structures with Data Mapper Transform, create or default missing values with Set Values, design against real payloads with null handling, and run both before the Response action.",
        "Keep the Response action purely for assembling already-shaped data to match the client contract's field names and cardinality (list vs single object), returning a structured error object on failure.",
      ],
      trap: "Believing the Response action should reshape raw data or return an empty payload on error. Reshaping inside Response breaks isolated preview and debugging, and an empty failure payload looks indistinguishable from a valid zero-record response.",
    },
    {
      id: "r-21",
      domain: "Integration Procedures",
      objective: "Discuss best practices for Integration Procedures.",
      rules: [
        "Centralize secrets in Named Credentials, filter at the source to shrink payloads, design error paths first, and match timeouts and retries per operation without auto-retrying non-idempotent POSTs.",
        "Tailor IP configuration to each scenario: query-parameter filters for reads, no blind retries on writes, WSDL-driven XML Transform for SOAP, chained HTTP Actions for custom tokens, and shaped error objects.",
      ],
      trap: "Believing an HTTP Action should automatically retry every timed-out POST or pass raw external faults to the client. Retrying a non-idempotent POST creates duplicate records if the first write succeeded, and raw external payloads break client bindings.",
    },
    // Data Mappers
    {
      id: "r-22",
      domain: "Data Mappers",
      objective: "Differentiate and recommend the correct Data Mapper type (Extract, Turbo Extract, Load, Transform) based on the specific business need.",
      rules: [
        "Match interface to operation: Extract reads across objects with full features, Turbo Extract reads one object faster with fewer features, Load writes to Salesforce, and Transform reshapes without touching the org.",
        "Start from the operation (read, write, or reshape), then weigh speed against feature needs so high-volume simple reads get Turbo Extract while multi-object filters, formulas, or rich output get Extract.",
      ],
      trap: "Believing Turbo Extract fits every read or that Transform can write records to Salesforce. Turbo Extract lacks formulas, output mappings, and multi-object filters, while Transform never reads or writes Salesforce records.",
    },
    {
      id: "r-23",
      domain: "Data Mappers",
      objective: "Explain the possibilities of complex mapping, filtering, and data manipulation rules, utilizing functions and formulas to ensure data accuracy and standardization.",
      rules: [
        "Put record filters in the SOQL WHERE clause rather than filtering output, map non-matching shapes explicitly inside one mapper, and define explicit null, default, or skip behavior per field.",
        "Pick the operation before the function: string, date, and number functions transform values as data flows, while conditional formulas handle branching logic so inconsistent source values standardize cleanly.",
      ],
      trap: "Believing filtering in output mapping saves query cost or that implicit nulls are harmless. Output filtering still queries the full dataset, and unguarded null fields or mismatched copy-by-name types cause silent blanks and target rejections.",
    },
    {
      id: "r-24",
      domain: "Data Mappers",
      objective: "Describe techniques to optimize Data Mapper performance (reducing queries, efficient filtering, relationship queries, caching, avoiding unnecessary mapping).",
      rules: [
        "Cut query cost first: filter in the SOQL WHERE clause, select only fields the mapping uses, and reuse data already in context instead of re-querying.",
        "Traverse parent and child records in one Extract relationship query, cache slow-changing reference data with Platform Cache Type and TTL, and skip mapping unused fields.",
      ],
      trap: "Believing separate parent and child Data Mappers or Turbo Extract relationship traversal match a single Extract relationship query. Separate reads multiply SOQL queries, and Turbo Extract lacks full multi-object Extract features.",
    },
    {
      id: "r-25",
      domain: "Data Mappers",
      objective: "Explain how Data Mapper Loads handle Salesforce ID mapping, upsert logic, and error management during data creation or updates.",
      rules: [
        "Give each Load operation what it requires: inserts need required fields, updates resolve target records by ID or lookup, and upserts rely on a unique, non-null external ID key.",
        "Validate input before writing, map Load per-record outcomes so flows branch to retry, log, or message on failures without discarding successful records, and keep upsert keys unique and populated.",
      ],
      trap: "Believing an upsert works with a nullable or duplicate key or that Load error output can be ignored. A null upsert key collapses records into one, and ignoring per-record Load outcomes leaves partial failures invisible.",
    },
    {
      id: "r-26",
      domain: "Data Mappers",
      objective: "Discuss best practices for Data Mappers.",
      rules: [
        "Match the Data Mapper type to the operation, filter in the query, select only needed fields via relationship queries, use unique external IDs for upserts, and reuse one mapper instead of cloning.",
        "Walk multi-step flows per stage: Extract or Turbo Extract to read cleanly, Transform to standardize shapes and null defaults, and Load with explicit insert/update/upsert and failure branching.",
      ],
      trap: "Believing one Data Mapper type handles every step of a read-reshape-write flow or that duplicating mappers across integrations is safer than reuse. Forcing one type violates stage needs, and duplicate mappers drift apart.",
    },
    // Best Fit Solutions
    {
      id: "r-27",
      domain: "Best Fit Solutions",
      objective: "Justify and recommend architectural choices, showing how OmniStudio components fit into the overall Salesforce and enterprise system landscape.",
      rules: [
        "Name the stack layer and displaced artifact for every choice: OmniScripts for guided stateful flows, FlexCards for contextual display, Integration Procedures for batched external reads, and code-level review for all metadata.",
        "Classify interactions by shape before picking tools: guided and stateful belongs in OmniStudio, simple reads belong in lightweight UI, and high-volume, scheduled, or event-driven work belongs in Apex batch or platform events.",
      ],
      trap: "Believing OmniStudio fits high-volume background processing or that declarative metadata needs less testing than Apex. High-volume flows hit governor limits in OmniScripts, and a misconfigured Data Mapper or IP can corrupt data or leak secrets.",
    },
    {
      id: "r-28",
      domain: "Best Fit Solutions",
      objective: "Recommend performance optimization strategies across all components (OmniScript load time, Integration Procedure execution, Data Mapper queries) to ensure scalable and efficient solutions.",
      rules: [
        "Profile the entire user journey end-to-end and fix the slowest leg first: defer Data Mappers to the step that needs them, trim IP payloads, and filter indexed fields.",
        "Design layered scalability within governor limits as data grows: offload heavy Integration Procedures and large document generation to asynchronous processing, and monitor baseline timings.",
      ],
      trap: "Believing tuning Step 1 load time fixes a slow mid-journey Integration Procedure or that synchronous document generation only needs a longer timeout. Raising timeouts delays failure; large document generation must run asynchronously.",
    },
    {
      id: "r-29",
      domain: "Best Fit Solutions",
      objective: "Provide guidance on the appropriate Data Mappers and Integration Procedures to use within an OmniScript to efficiently fetch, transform, and save data to meet specific business outcomes.",
      rules: [
        "Right-size by outcome and consumer count: use a Data Mapper for direct single-direction SObject reads or writes, and an Integration Procedure when reading and writing together, calling external systems, or sharing across flows.",
        "Audit fetch-transform-save end to end: query minimal indexed records, run heavy or shared transforms server-side instead of in the browser, and save only changed records and fields transactionally.",
      ],
      trap: "Believing every OmniScript data step should wrap a single read in an Integration Procedure or write unchanged records on save. Extra IPs add round trips, and redundant writes fire unnecessary triggers and risk partial-save corruption.",
    },
    {
      id: "r-30",
      domain: "Best Fit Solutions",
      objective: "Recommend practices for establishing an effective governance model for development, testing, and deployment processes, including change management and documentation standards for OmniStudio artifacts.",
      rules: [
        "Govern declarative artifacts like production code: block direct production edits, promote through dev and test sandboxes via version control and deployment gates, and scale test depth to artifact risk.",
        "Require a request, review, approval, and audit record for every production change scaled by risk class, and tie living documentation (purpose, I/O contracts, dependencies, owner) to each change.",
      ],
      trap: "Believing quick declarative fixes in production bypass change control safely or that a single heavy approval chain fits both label edits and external-writing IPs. Direct production edits erase audit trails, and one-size approvals either stall trivial edits or underprotect risky writes.",
    },
    {
      id: "r-31",
      domain: "Best Fit Solutions",
      objective: "Guide the creation of a Conceptual Model, Logical Model, and Physical Model to support the business solution, including recommending optimal object design (standard vs. custom) to support OmniStudio artifacts.",
      rules: [
        "Build Conceptual (business language), Logical (entity structure), and Physical (Salesforce objects, fields, indexes) models as one aligned chain before building artifacts, validating indexes and relationships against OmniScript and IP queries.",
        "Use standard objects when the business concept matches (Account, Contact, Opportunity, Case) to keep built-in ecosystem value, use custom objects when standard constraints fight the requirement, and validate against fetch-transform-save needs and platform limits.",
      ],
      trap: "Believing you can jump straight into custom objects or duplicate standard objects like Account for extra control. Duplicating standard objects splits truth and breaks reporting, and unvalidated physical models force costly OmniStudio rework later.",
    },
  ],
};
