### Architecture Selector: finish the flow-scheduled card (round 3.7)

**What**

- The Flow + Scheduled pattern is now titled "Schedule-Triggered Flow" instead of "Scheduled Flow or Scheduled Path", and its summary describes the real mechanism: a cadence-triggered flow whose query returns records that are each processed in their own interview and commit on their own, with the documented ceiling of 250,000 interviews per 24 hours or 200 per user licence, whichever is greater. The "or a scheduled path on the existing record-triggered flow" clause is gone.
- The remaining statements on that card now agree with the correction, scoped by bucket so no other pattern's copy moves:
  - `entryPointLabel` reads "No record-triggered entry point added" on all 360 flow-scheduled rows. The `EntryPointStatementId` is deliberately unchanged because it is the routing signature; only the printed sentence moved.
  - `densityGuidance` on the flows-only rows no longer says "Extend the existing flow". It says record-triggered flows exist, to leave them alone, and that a cadence sweep belongs in a Schedule-Triggered Flow, which adds no record-triggered entry point on save.
  - The `density=flows-only` why-bullet reads "Existing record-triggered flows are left untouched; the sweep runs on its own schedule." instead of "extended rather than duplicated".
  - `commitEngineLabel` reads "Schedule-Triggered Flow DML (no Apex in the commit path)" instead of naming a record-triggered flow on a schedule-triggered card.
  - `entryPointDetail` keeps naming the Scheduled Path, because it names it in order to deny it for a cadence sweep.
- S2: the "All-or-nothing is the default transaction behaviour, so the commit needs no extra rollback handling" why-bullet is suppressed when the commit engine is `apex-batch` (972 rows). Those cards already carry the warning that a batch run is never one transaction, so the two no longer argue. The bullet still prints on all 1,944 single-transaction all-or-nothing rows.
- S3: batch step work drops the commit-lane parenthetical, so "Autolaunched step flow that enqueues a Batch job for the volume" no longer prints "(single transaction)" or "(Apex partial-commit)" next to a chunked commit (360 rows).
- S4: the approval-step external modifier states the real transaction split. A background step runs in its own transaction when it runs asynchronously (a Wait element forces that) and in the orchestration run's transaction when it does not, which is why callouts and DML belong in separate steps. Run Asynchronously is described as "not a property of an autolaunched flow", and the step "calls out from its own step" rather than "calls out directly", which had dropped the DML-order caveat.
- S5: the partial-success commit guidance says "a savepoint set **after** that insert lets a later failing step roll back without discarding rows that already committed". The previous sentence was only true if the savepoint followed the partial insert and never said so (2,916 rows).
- S6: the Flow Approval Processes licence line adds "and do not consume automation credits or orchestration runs", the documented fact that closes the orchestration add-on question (3,888 rows).
- S8: the existing-handler detail names the documented launch surfaces for an autolaunched approval flow ("the Request an Approval action, Apex, REST API, or a custom button/link") instead of the runtime phrase "a flow interview or an invocable action" (1,152 rows).
- S7: three new invariant tests guard the prescriptions, not the tokens. They fail on the pre-fix copy: 12 single mutations each kill their named test, and the engine restores byte-identically.

**Why**

Round 3.6 corrected external finding #4 in exactly one string (`resolveEntryPointDetail`) and left the rest of the card saying the opposite, so the flow-scheduled card contradicted itself on 180 of its 360 rows and still sold a Scheduled Path as the sweep mechanism on all 360. A Scheduled Path is record-triggered and fires offset from a specific record event, so it cannot sweep rows that never re-fire the flow; a Schedule-Triggered Flow triggers on a date and time and runs through many records at once. The round-3.6 final sign-off blocked the PR on this one change; S2 to S8 were its same-commit, non-blocking findings.

**Verified**

- `npx vitest run src/lib/automation-selector.test.ts src/components/Tools/AutomationSelector.test.tsx`: 27 passed (2 files).
- Full repo suite: 246 files / 2,285 tests passed (2,282 before this change, plus the 3 new invariant tests).
- `npx tsc --noEmit`, `npm run lint`, `npm run build` all exit 0; `/tools/automation-selector` prerenders static and its opengraph-image route is present.
- All 5,832 combinations re-enumerated before and after: bucket distribution unchanged (batch 1,584 / AI 1,296 / approval 1,080 / queueable 792 / record-triggered 360 / invocable 360 / scheduled 360), routing flips `maintainer` 0, `commitSemantics` / `runSize` / `external` / `humanDecision` 5,832 each, `density` 3,456, `modality` and `aiEntitlement` 2,592 each. No routing movement.
- Mutation sweep: 12 mutations (one per correction), 12 killed by the named test, engine `sha256 dcb43abb4c39c92d4a70095b83913fa64c9c77e05a6a5ce42bb9a10950dca69d` identical before and after.

**Known Issues**

- `entryPoint.id` still returns `extends-existing-handler` on the 180 flow-scheduled flows-only rows while the printed label says no record-triggered entry point is added. That is deliberate: the id is the routing signature, and changing it would move the `density` flip count. The divergence is documented in the F7 test.
- The badge on the flow-scheduled card still reads "Scheduled entry point", which remains true for a schedule-triggered flow and was outside the briefed change list.
- The summary keeps the phrase "flow interview" because it describes how a schedule-triggered flow processes each record; round 3's ban was on "flow interview" as a launch surface, which S8 fixed.
- The R3.6 guards still match a handful of exact retired phrasings, so a fresh rephrase of those five earlier claims could evade them; only the round-3.7 prescriptions are guarded positively.
- On the 180 flow-scheduled rows with `commitSemantics=partial-success-and-retry`, the commit engine is invocable Apex and the label reads "Invocable Apex method called from the entry point", while the entry-point label says no record-triggered entry point is added. The engine is called from the schedule, not from a record save, so the statement is true, but the words "entry point" next to "no record-triggered entry point added" are worth a decision by the reviewer: either leave them (the schedule is the entry point) or give the flow-scheduled card its own invocable-engine label. Not changed here because it is outside the briefed strings.
- Not verified here and unchanged by this diff: visual QA at 360/768/1280 px, the live-region announcement with the longer modifier paragraphs, analytics events, prerender cache invalidation on deploy, and the OG social preview.
