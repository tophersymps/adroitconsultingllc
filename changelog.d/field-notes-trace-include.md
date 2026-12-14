### Trace the public Field Notes route for content markdown (t_fieldnotes-trace)

**What** - added `/field-notes/[slug]` to `outputFileTracingIncludes` in `next.config.ts`, mapped to `./content/blog/**/*.mdx`, alongside the two existing `/preview/*` entries.

**Why** - the route reads markdown at request time. The preview routes were traced but the public route was not, so a published slug that missed build-time prerender fell through to an on-demand render whose function could ship without the markdown and return 404 depending on the serving instance. That matches the intermittent public 404 reported on 2026-12-11.

**Verified** - loaded the production config through `next/dist/server/config` `loadConfig`; it resolves and returns all three include keys, including `/field-notes/[slug]`.

**Known Issues** - None. CI `lint-test-build` is the build-level check.
