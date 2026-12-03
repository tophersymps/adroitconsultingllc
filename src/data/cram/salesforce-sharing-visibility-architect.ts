/**
 * src/data/cram/salesforce-sharing-visibility-architect.ts - the Sharing and Visibility Architect cram sheet.
 *
 * GENERATED from the course curriculum module, then reviewed. Objective text is the
 * official exam-guide wording; each rule is the deciding fact the lessons teach for that
 * objective, and each trap is the misconception the exam prices. Keeping this next to the
 * lessons means a curriculum change cannot silently leave the sheet stale: regenerate it.
 */
import type { CramSheet } from "@/lib/cram-sheets";

export const salesforceSharingVisibilityArchitectCram: CramSheet = {
  series: "salesforce-sharing-visibility-architect",
  title: "Salesforce Certified Platform Sharing and Visibility Architect",
  examFacts: {
    scoredQuestions: 60,
    unscoredUpTo: 5,
    minutes: 120,
    passPct: 58,
    versionLabel: "Summer '26",
  },
  domains: [
    { domain: "Permissions to Standard Objects, Custom Objects, and Fields", weightPct: 27, examDraw: 16 },
    { domain: "Access to Records", weightPct: 39, examDraw: 23 },
    { domain: "Access to Other Data", weightPct: 16, examDraw: 10 },
    { domain: "Implications of Security Model Choice", weightPct: 18, examDraw: 11 },
  ],
  objectives: [
    // Permissions to Standard Objects, Custom Objects, and Fields
    {
      id: "p-1",
      domain: "Permissions to Standard Objects, Custom Objects, and Fields",
      objective:
        "Given a scenario, recommend the appropriate level of object permissions for a set of users, including CRUD, View All Records, Modify All Records, permission set groups, and license-aware assignment.",
      rules: [
        "Profiles set the baseline and permission sets are strictly additive (use Permission Set Groups with muting to trim a bundle), while object-level View All Records and Modify All Records bypass sharing without granting org-wide View All Data.",
        "For cohorts, package permissions into Permission Set Groups with user access policies for dynamic assignment, check user and permission set license eligibility first, and prefer View All Records over Modify All Records when only read visibility is needed.",
      ],
      trap: "Believing a permission set can revoke a profile grant or confusing object-level View All Records with system-level View All Data. Permission sets only add access (subtraction requires editing the profile or muting within a Permission Set Group), and View All Records opens sharing on one object while View All Data opens the entire org.",
    },
    {
      id: "p-2",
      domain: "Permissions to Standard Objects, Custom Objects, and Fields",
      objective:
        "Given a scenario, recommend the appropriate level of field permissions to restrict access to standard and custom fields, and explain how FLS differs from page layouts and record types.",
      rules: [
        "FLS has three states (Hidden, Read-Only, Editable) applied object-wide across profiles and additive permission sets; only Hidden removes a field from reports, list views, search, and standard APIs.",
        "Use FLS to control who can see or edit a field (including standard fields like Phone or Email) and reserve record types and page layouts for routing business processes and picklist values.",
      ],
      trap: "Believing Read-Only FLS or removing a field from a page layout hides it from users. Read-Only leaves values visible everywhere, and layout removal only hides the field on the record page while leaving it exposed in reports, list views, search, and APIs.",
    },
    {
      id: "p-3",
      domain: "Permissions to Standard Objects, Custom Objects, and Fields",
      objective:
        "Given a scenario, recommend the appropriate mechanism to hide data at the user interface level and explain why UI hiding must be paired with programmatic and permission enforcement.",
      rules: [
        "Use page layouts, compact layouts, record types, Lightning app navigation, and dynamic forms to shape presentation, knowing compact layouts can still leak fields removed from the main layout and tab hiding never blocks direct access.",
        "Pair FLS with programmatic enforcement in Apex: check Schema describe accessibility, strip fields with Security.stripInaccessible for graceful degradation, or enforce all-or-nothing with WITH USER_MODE (noting Summer '26 API v67.0 defaults Apex database operations to user mode, undeclared classes to with sharing, and replaces WITH SECURITY_ENFORCED with WITH USER_MODE).",
      ],
      trap: "Believing UI hiding secures a field or that 'without sharing' controls field-level security. Layouts only govern screen rendering, and class sharing keywords control record sharing only; pre-v67.0 Apex runs database operations in system mode unless explicitly enforced, whereas API v67.0+ (Summer '26) defaults to user mode and requires WITH USER_MODE instead of WITH SECURITY_ENFORCED.",
    },
    {
      id: "p-4",
      domain: "Permissions to Standard Objects, Custom Objects, and Fields",
      objective:
        "Given a scenario with sensitive data (PCI, PII, HIPAA), recommend appropriate classification, encryption, restriction rules, retention, and access governance controls.",
      rules: [
        "Stack four controls on sensitive fields (classify as PCI/PII/PHI, restrict visibility with FLS, encrypt at rest with Shield Platform Encryption, audit with Field Audit Trail), recognizing probabilistic encryption blocks search and filtering while deterministic restores exact-match equality only.",
        "Use restriction rules (on supported objects such as custom/external objects, Contracts, Tasks, Events, Quotes, and Time Sheets) to narrow records away from unauthorized users even when sharing grants them, and pair classification policies with scheduled retention purges.",
      ],
      trap: "Believing Shield Platform Encryption hides field values from authorized users or that restriction rules can grant access. Authorized users still see decrypted plaintext unless FLS hides the field, and restriction rules only filter down existing grants rather than adding access.",
    },
    {
      id: "p-5",
      domain: "Permissions to Standard Objects, Custom Objects, and Fields",
      objective:
        "Given a scenario, recommend programmatic enforcement techniques for CRUD, FLS, and record sharing in Apex, including stripInaccessible, with/without sharing, System.runAs, and Apex Managed Sharing.",
      rules: [
        "Enforce CRUD and FLS separately from sharing keywords using Schema describe checks, WITH USER_MODE or WITH SECURITY_ENFORCED for strict failure, and Security.stripInaccessible on both outbound reads and inbound CREATABLE/UPDATABLE writes to stop mass assignment.",
        "Remember class sharing keywords (with sharing, without sharing, inherited sharing) never change the running user or bypass CRUD/FLS; use System.runAs only in tests to verify a persona's effective access, and use Apex Managed Sharing only when dynamic grants cannot be expressed declaratively.",
      ],
      trap: "Believing 'without sharing' switches execution to an admin user and bypasses FLS, or that System.runAs switches to system mode. 'without sharing' only skips record sharing while keeping the running user's identity and requiring explicit CRUD/FLS guards, and System.runAs is a test-only method that executes as the specified user.",
    },
    // Access to Records
    {
      id: "r-1",
      domain: "Access to Records",
      objective:
        "Given a set of conditions, recommend appropriate Organization-Wide Defaults (OWD) and sequence changes across OWD, the role hierarchy, and sharing rules, including recalculation triggers.",
      rules: [
        "OWD sets the single org-wide floor for every user evenly (Private, Public Read Only, Public Read/Write, Controlled by Parent); master-detail children have no independent OWD and lookup children cannot use Controlled by Parent.",
        "Compose OWD, role hierarchy, and sharing rules additively, lower OWD only after preparing compensatory sharing layers, and remember criteria-based rule grants can go stale after field edits until recalculation completes.",
      ],
      trap: "Believing you can set different OWDs per team on the same object or use a sharing rule to hide records opened by OWD. OWD is a single per-object baseline and sharing rules are strictly additive.",
    },
    {
      id: "r-2",
      domain: "Access to Records",
      objective:
        "Given a scenario, recommend when and how to leverage the role hierarchy for record access, and identify when the hierarchy is the wrong mechanism due to over-granting, lateral needs, or LDV risk.",
      rules: [
        "The role hierarchy grants upward-only implicit access along the management chain when Grant Access Using Hierarchies is enabled (locked on for standard objects, optional for custom objects), and serves reporting lines rather than geographic territories.",
        "Leave the role hierarchy in the drawer when access is lateral across peers, cross-division, or filtered by criteria (such as high-value deals only), because the hierarchy cascades every subordinate record upward without filtering.",
      ],
      trap: "Believing the role hierarchy grants peer visibility or can expose only a criteria-filtered subset of a subordinate's records. The hierarchy flows strictly upward as an all-or-nothing cascade; filtered or lateral access requires sharing rules, teams, or territories.",
    },
    {
      id: "r-3",
      domain: "Access to Records",
      objective:
        "Given a scenario, determine how to implement ownership-based, criteria-based, and guest-user sharing rules, accounting for rule limits and recalculation behavior.",
      rules: [
        "Use ownership-based rules when access follows who owns the record and criteria-based rules when access follows field values, noting that field edits on criteria rules experience an async staleness window until recalculation runs.",
        "Configure guest-user sharing rules separately for unauthenticated Experience Cloud visitors (Read Only, never shared with internal rules), consolidate rules before hitting per-object caps, and trigger Recalculate explicitly when immediate accuracy is required.",
      ],
      trap: "Believing criteria-based sharing rules update instantaneously on every field edit or that guest users can be folded into internal sharing rules. Criteria rules rely on asynchronous recalculation, and guest users require dedicated guest-user sharing rules.",
    },
    {
      id: "r-4",
      domain: "Access to Records",
      objective:
        "Given a scenario, determine how public groups, queues, and Experience Cloud sharing sets support record access, and contrast groups with teams.",
      rules: [
        "A public group is a reusable container that grants nothing by itself until targeted by a sharing rule, queue, or permission set; queues grant members implicit access only to records owned by that queue.",
        "Use sharing sets to grant authenticated Experience Cloud users access via their Contact/Account relationship, and choose groups plus sharing rules over per-record teams whenever access applies to a recurring user population.",
      ],
      trap: "Believing creating a public group grants access by itself or that sharing sets work for internal employees. Public groups do nothing until referenced by a rule or queue, and sharing sets apply exclusively to external portal users.",
    },
    {
      id: "r-5",
      domain: "Access to Records",
      objective:
        "Given a scenario, recommend teams (Account, Opportunity, Case), roles, or groups and justify the trade-offs in scalability, granularity, and maintainability.",
      rules: [
        "Account, Opportunity, and Case Teams write per-record, owner-managed share rows independent of the role hierarchy; watch the 'Use Account Teams' Opportunity setting that can unexpectedly expose opportunities to the whole account team.",
        "Match the container to the pattern: role hierarchy for upward reporting lines, public groups plus sharing rules for recurring population access at scale, and teams strictly for ad-hoc, per-record collaboration.",
      ],
      trap: "Believing Account or Case Teams scale for organization-wide sharing rules. Teams create one share row per member per record, bloating the share table at volume where a single group-targeted sharing rule scales cleanly.",
    },
    {
      id: "r-6",
      domain: "Access to Records",
      objective:
        "Given a scenario, determine the correct object relationships and propagation behavior to support record access requirements, assessing cumulative sharing impact and record types.",
      rules: [
        "Master-detail forces Controlled by Parent so child access follows the master (and roll-up summaries can expose child aggregates to parent readers), while lookups keep sharing independent and cannot convert to master-detail with blank lookup fields.",
        "Evaluate effective access as the union of OWD, hierarchy, rules, teams, implicit Account/Contact/Opportunity/Case sharing, and related-record propagation; never rely on record types to restrict record visibility.",
      ],
      trap: "Believing a lookup relationship automatically propagates parent record access to child records, or that record types restrict which records a user can open. Lookups share independently unless paired with explicit rules or standard implicit sharing, and record types govern UI presentation only.",
    },
    {
      id: "r-7",
      domain: "Access to Records",
      objective:
        "Given a scenario, determine when and how programmatic sharing (Apex Managed Sharing, Share objects, RowCause) is required and how to keep it bounded and accurate.",
      rules: [
        "Use Apex Managed Sharing via __Share records with a custom Apex Sharing Reason (RowCause) and Modify All Data when dynamic or complex logic exceeds declarative rules, knowing share rows only grant access and never restrict.",
        "Reconcile managed shares symmetrically by computing diffs and deleting stale rows when data changes, and bulkify or batch share DML so recalculation neither hits governor limits nor leaves phantom access.",
      ],
      trap: "Believing the platform automatically recalculates Apex Managed Sharing rows when record fields change. Salesforce only recalculates declarative rules; custom code must explicitly delete stale __Share rows or users retain phantom access indefinitely.",
    },
    {
      id: "r-8",
      domain: "Access to Records",
      objective:
        "Given a scenario, determine the appropriate sharing mechanisms, portal roles, and account/contact access settings to share records with external and guest users while protecting data.",
      rules: [
        "Separate authenticated Experience Cloud users (governed by community licenses, sharing sets, sharing groups, and portal roles) from anonymous guest users (governed solely by Read-Only guest-user sharing rules), checking license object entitlements first.",
        "Keep external portal roles as low as possible under the specific account owner, never relax OWD to fix a portal gap (use sharing sets or external account hierarchies instead), and lock down portal FLS so hidden internal fields never leak.",
      ],
      trap: "Believing raising OWD or assigning a high portal role is a safe way to let partners see records. Raising OWD exposes data to internal users too, and a high external role inherits visibility down the hierarchy to unrelated records.",
    },
    {
      id: "r-9",
      domain: "Access to Records",
      objective:
        "Given a scenario, determine how record access overrides (manual sharing, stamped fields plus criteria rules, rollups, and custom Apex logic) support record access requirements.",
      rules: [
        "Prefer stamping a field via Flow or trigger to drive a criteria-based sharing rule over computed rollups or formulas at scale, and design the update path so the stamp never goes stale when qualifying data changes.",
        "Classify overrides cleanly: manual sharing for rare one-off owner grants, stamp plus criteria rule for repeatable declarative rules, and Apex Managed Sharing for runtime-computed exceptions, auditing the full union because manual shares bypass rule boundaries.",
      ],
      trap: "Believing manual sharing scales for rule-based access or that a stamped criteria field stays accurate without handling edits and removals. Manual shares fail at volume and re-expose restricted records, while unmaintained stamps leave stale grants behind.",
    },
    // Access to Other Data
    {
      id: "o-1",
      domain: "Access to Other Data",
      objective:
        "Given a scenario, recommend the appropriate access controls for data outside standard and custom objects, including reports, dashboards, files, Knowledge, custom metadata/settings, Big Objects, External Objects, and Event Monitoring.",
      rules: [
        "Separate report and dashboard folder access (who opens the artifact) from run-in-context data filtering (logged-in viewer vs. running user), avoid running dashboards as an admin, and guard against summary totals leaking restricted rows.",
        "Control Files via library and file-sharing settings (attaching to a record does not auto-share unless configured), Knowledge via View Articles plus visibility settings and data categories, and Custom Metadata/Settings via object permissions and the Protected flag rather than OWD.",
        "Govern Big Objects strictly with object and field permissions (they do not support OWD, sharing rules, or hierarchies), enforce External Object row security at the external data source, and restrict Event Monitoring logs to designated View Event Log Files plus API Enabled users.",
      ],
      trap: "Believing OWD and sharing rules govern reports, Knowledge articles, Custom Metadata Types, Big Objects, or External Objects. Each sits outside the sObject sharing table and requires its own control: folder and running-user settings, data categories, Protected or object permissions, or external-source authorization.",
    },
    // Implications of Security Model Choice
    {
      id: "i-1",
      domain: "Implications of Security Model Choice",
      objective:
        "Given a scenario, determine the scalability implications of a sharing solution and design a sharing model that performs on large data volumes.",
      rules: [
        "Calculate share-table growth as records times grantees: deep hierarchies, wide teams, manual shares, and individual user rules multiply share rows and turn ownership transfers or rule edits into costly recalculations.",
        "Scale LDV sharing with a restrictive OWD, a few broad criteria rules targeting public groups on stable fields, off-peak Defer Sharing Calculations for bulk realignments, and lean share tables so indexes stay effective.",
      ],
      trap: "Believing indexed fields keep queries fast regardless of how huge the share table grows. Every user query joins against the object's share table, so share-row bloat from deep hierarchies or per-record teams degrades performance even on indexed filters.",
    },
    {
      id: "i-2",
      domain: "Implications of Security Model Choice",
      objective:
        "Given a set of conditions, determine license limitations and required licenses that impact the intended sharing solution and design within those constraints.",
      rules: [
        "Every user holds one base user license that caps available objects and features, and permission sets gated by a Permission Set License require the user to hold both the compatible base license and the PSL before assignment succeeds.",
        "Inventory edition and add-on entitlements before promising a sharing design: Experience Cloud features (sharing sets, portal roles) require community licenses, and Shield Platform Encryption plus Field Audit Trail require Shield or Compliance licensing.",
      ],
      trap: "Believing a missing sharing feature is a configuration error or that a permission set can grant capabilities excluded by the user's base license. Neither profiles nor permission sets can out-grant an unlicensed feature tier such as Experience Cloud or Shield.",
    },
    {
      id: "i-3",
      domain: "Implications of Security Model Choice",
      objective:
        "Given a set of conditions, determine how to test, validate, and audit the implemented sharing model.",
      rules: [
        "Validate sharing with a full user-class by record-class test matrix (asserting deny paths via System.runAs, never just admin/owner happy paths), inspect Sharing detail and RowCause graphs to catch unintended grants, and test recalculation after criteria, owner, and role changes.",
      ],
      trap: "Believing testing as the record owner or System Administrator proves the sharing model works. Owners and admins see everything and never trigger a deny path; security validation requires testing every restricted persona, auditing RowCause composition, and verifying post-edit recalculation.",
    },
  ],
};
