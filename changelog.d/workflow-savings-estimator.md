### Add Workflow Savings and Capacity Estimator Under Admin Feature Flag

**What** - Built the interactive Workflow Savings and Capacity Estimator at `/tools/workflow-savings-estimator` with pure workload math (`src/lib/savings-estimator.ts`), 12-month status-quo vs. residual cost chart (`src/components/Tools/WorkflowSavingsEstimator.tsx`), dynamic OG preview image, and feature-gated navigation/search/Operational Intelligence links controlled by `workflow_savings_estimator` (default `false` in `/admin/features`).

**Why** - Lets prospects model conservative operational capacity reclaimed and annual savings potential accounting for exceptions and human review without anchoring project fees, timelines, or vendor costs, while staying hidden until toggled visible in `/admin/features`.

**Verified** - Ran Vitest suites across estimator math, component, feature flags, admin/public routes, header, and search index, plus `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.

**Known Issues** - None.
