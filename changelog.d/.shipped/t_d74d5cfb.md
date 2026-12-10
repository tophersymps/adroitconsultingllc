### Architecture Selector: round-3.6 platform-capability corrections

**What**

- An approval step's callout no longer claims the after-save Run Asynchronously path. `flow-async-path` is only ever assigned to the Flow Approval Processes bucket, whose step work is an autolaunched flow running in the orchestration's own background transaction. The card now says Run Asynchronously is not available on an autolaunched flow and names the two real options: call out directly from the step, or enqueue from it. The offload named follows the step's own work bucket, so a tens-of-thousands approval run reads "enqueues a Batch job from the step" rather than a Queueable.
- The record-triggered summary drops "When an external callout is involved, it runs on the flow's asynchronous path." `needs-response` never routes to the record-triggered bucket, so the sentence described a branch the card cannot be shown on. The record-triggered Run Asynchronously mention in the maintainer guidance (Apex Queueable rows) is correct and stays.
- `Database.setSavepoint()` is no longer described as unavailable inside batch. Each `execute()` scope is its own transaction, so a savepoint works inside the chunk, counts as a DML statement in that scope, and rolls back that chunk only; it cannot span chunks, and it cannot be set before a callout in the same chunk. Both the Apex Batch watch-out and the partial-success `batchTransactionWarning` say this.
- Batch Apex is no longer described as retrying a failed chunk. The platform re-runs `execute` scopes only in specific circumstances (a batch interrupted by service maintenance is rolled back and restarted, which is why callouts must be idempotent); a chunk that fails on an unhandled error is not queued for retry. The chunk modifier and the batch callout watch-out now name `Database.RaisesPlatformEvents` (BatchApexErrorEvent) or an error log plus an External ID replay.
- A cadence sweep over existing records is a Schedule-Triggered Flow, not a Scheduled Path. The flow-scheduled entry-point detail no longer tells a thousands-per-run prospect to add a scheduled path to the existing flow: a Scheduled Path fires offset from a specific record event and cannot sweep existing records, while a Schedule-Triggered Flow runs on a cadence and adds no record-triggered entry point on save.
- Two terminology fixes: the existing-handler detail launches the autolaunched approval flow directly (a flow interview or an invocable action) instead of a classic `Approval.ProcessSubmitRequest` submit-for-approval call, and "record-triggered agent topic" is replaced everywhere by "a record-triggered flow that invokes an agent action", because a record save cannot invoke an agent topic.

**Why**

An external Principal Architect pass on `b924f6d1` found five platform-capability errors in the recommendation copy (PR #527 round 3.6). All five were verified against Salesforce documentation before the brief was written; these are copy, constant and one modifier-argument fixes, not a routing redesign. Routing, bucket band, `maintainer` neutrality and the `?v=2` codec are unchanged.

**Verified**

- Five new guard assertions run over all 5,832 rows: no Flow Approval Processes row prescribes Run Asynchronously; no row claims `setSavepoint` is unavailable inside batch; no row says a failed chunk "retries with its chunk" or "replays with that chunk"; no Apex Batch row claims an automatic retry of a failed chunk; no row says "record-triggered agent topic".
- Each guard was proved to bite by reintroducing the exact retired claim, watching the named test fail (R3.6 for four of them, F7 for the scheduled-path claim and F6 for the submit-for-approval handoff), and restoring the file byte-identically.
- `npx vitest run src/lib/automation-selector.test.ts src/components/Tools/AutomationSelector.test.tsx`, `npx tsc --noEmit`, `npm run lint` and `npm run build` all green.

**Known issues**

- The Schedule Flow template summary still offers "a scheduled path on the existing record-triggered flow" as an alternative to a scheduled flow. That sentence is the same class of claim as correction 4 but sits outside the places the brief enumerated; it is left untouched for the reviewer to route, and no guard covers it.
- Of the 270 `flow-async-path` rows, 90 carry Batch Apex step work (a tens-of-thousands approval run). The briefed string named a Queueable enqueue for all of them, so the modifier's last clause is step-aware; those 90 rows read "enqueues a Batch job from the step".
- The em dashes in the two savepoint strings and the batch-chunk modifier were rendered as a colon or a comma: the existing copy invariant forbids em dashes in anything the card prints, and the brief requires every existing invariant to hold.
