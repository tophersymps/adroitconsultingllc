### Architecture Selector: round-3.5 route and copy corrections

**What**

- A tens-of-thousands-per-run volume now routes to Apex Batch whatever else is true, including when the run also waits on an external response. A Queueable is a single async transaction (up to 10,000 DML rows, 120 seconds cumulative, no savepoints) and cannot hold a 10k+ run, so the previous route sent 396 combinations to a job that would fail. Those rows now carry a callout-specific external modifier and a failure-mode note: Batch Apex allows callouts, and the chunk is the transaction and the retry unit.
- The record-triggered fallback for unstructured or conversational input with no AI entitlement describes itself: deterministic extraction with unmatched items routed to review, instead of the "Structured CRM fields" summary that contradicted the answer. The denied-constraint scan now covers the modality answer, so a non-structured card can never print structured-field copy.
- The maintainer answer routes nothing. The admin escape that flipped 240 rows from Apex Queueable to Record-Triggered Flow is gone, the routed pattern stays Apex Queueable, and the admin alternative is printed on the card as a modifier line. The invariant suite now requires zero routing flips for a declared modifier input.
- An approval modifier on a non-approval bucket names the launching surface: the orchestration starts from the same record ahead of the automated work, or is autolaunched and adds no record-triggered entry point.
- The middleware boundary contract drops the impossible "record lock while the process is open" (Salesforce record locks are transaction-scoped) in favour of a status or lock field, or an approval Lock Record step, and gains the CDC and Platform Event delivery-entitlement caveat.
- The existing-handler entry point no longer asserts an undocumented Apex-to-approval-orchestration interview path; it names an autolaunched flow or invocable action where the release supports it, with a submit-for-approval call as the fallback.
- A scheduled flow on an object that already carries record-triggered flows is described as a scheduled path on the existing flow, not a second scheduled flow.
- The bucket band widens from 5-25% to 5-30%, deliberately, to accommodate the corrected Batch route (27.16%) rather than distorting the route to satisfy the old ceiling.

**Why**

Round 3 of the architecture review (PR #527) signed off rounds 1 and 2 and blocked on the 10k+ Queueable route, with six further corrections flagged in the same pass. Every number in the review was recomputed here after the change; the distribution, routing-flip counts and per-question load-bearing table are in the task handoff.

**Verified**

- `npx vitest run src/lib/automation-selector.test.ts src/components/Tools/AutomationSelector.test.tsx`: 23 passed (2 files), 18 in the invariant suite.
- `npx tsc --noEmit`: exit 0. `npm run lint`: exit 0. `npm run build`: exit 0, `/tools/automation-selector` prerendered static.
- Eleven mutations applied to the engine one at a time: 11/11 kill their named test, and the engine restores byte-identical.
- Live check against a production build on a local port: the Batch card prints the chunk callout modifier and the callout failure mode, the no-entitlement fallback prints the deterministic extraction copy, the approval modifier prints the placement line, and the boundary row prints the lock-field and delivery-entitlement wording.

**Known Issues**

- The bucketed approval placement line lands on 2,808 rows; 1,494 of them also print "no record-triggered entry point added", which is now reconciled by the placement sentence rather than by changing the entry-point statement (entry points are owned by the density answer and were signed off).
- The AI proposal lane is still suppressed by a batch or Queueable commit (round-3 section 5 calls this an aesthetic seam, not a defect, and asked for no change).
