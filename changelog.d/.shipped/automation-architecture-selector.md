### Added
- Launched the interactive "Flow vs. Apex vs. Agentforce?" Architecture Selector (`/tools/automation-selector`): eight constraints across seven routed patterns (Record-Triggered Flow, Schedule-Triggered Flow, Flow Approval Processes, Flow + Invocable Apex, Apex Queueable, Apex Batch, AI-Assisted) with an explicit entry-point statement, commit lane and engine, external boundary modifier, maintainer and object-density guidance, licensing caveats, versioned (`?v=2`) shareable URLs, a dynamic OpenGraph card and a pre-filled `/contact` handoff.
- Surfaced "Salesforce Automation Selector" nested under Salesforce Platform Strategy in the Header Services dropdown, mobile drawer, Footer Services column, and `/api/search` index under its own `tool` result type.

### Changed
- Commit semantics follow the platform: an all-or-nothing commit stays declarative because an Apex transaction and a flow interview are atomic by default, while partial success with retry is the only branch that needs Apex (`Database.insert(records, false)` or a savepoint rollback) plus an External ID idempotency key.
- Middleware is a boundary modifier rather than a dead-end bucket, so an iPaaS answer keeps the Salesforce-side pattern and never drops the approval layer.
- Object density owns the entry-point decision: an object whose Apex trigger handler already fires on the save gets work invoked by that handler, never a competing record-triggered entry point.
- An org without an Agentforce entitlement gets a deterministic route instead of an AI recommendation that demands the SKU.
- Approval step work is executable inside an approval step: an autolaunched or screen flow, with heavy volume offloaded asynchronously, never a scheduled flow.
- Every selector question is a native radiogroup labelled by its question text, the live region announces progress and the result headline only, and Back and Forward restore the shared result.

### Fixed
- The share URL, bucket distribution and invariant suite now pin routing separately from disclosure copy, so a copy edit cannot mask a routing regression.
