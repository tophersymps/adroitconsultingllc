/**
 * src/lib/db/server-only-guard.test.ts — regression test for SEC-R2-2-M2.
 *
 * The R1-4 (F-7) build-time guard `import "server-only";` was present on the
 * Supabase-era privileged modules, and was LOST in the R2-2 swap to the Neon
 * driver: `grep -rn 'import "server-only"' src` returned nothing for a whole
 * release. A lost guard rail is invisible to every other test — a Client
 * Component import only fails at `next build` time, which is exactly the
 * failure mode that can ship a credential path to the browser between builds.
 *
 * This test pins the set so the guard cannot silently disappear again. If a
 * new privileged module appears (a new DATABASE_URL reader), add it here — and
 * add the import to that module first.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, it, expect } from "vitest";

const SRC = join(process.cwd(), "src");

/** Modules that read DATABASE_URL / write SQL directly (deny-client-insert tables). */
const DATABASE_URL_READERS = [
  // Reads DATABASE_URL and writes SQL directly (deny-client-insert tables).
  "src/lib/db/service.ts",
  // Reads DATABASE_URL for the 13 zero-policy payment tables & atomic RPCs.
  "src/lib/db/payments.ts",
  // Reads DATABASE_URL for admin auth-user reads.
  "src/lib/auth/users.ts",
];

/** Every module that must refuse to be pulled into a client bundle. */
const PRIVILEGED = [
  ...DATABASE_URL_READERS,
  // R2-1 auth routes (t_d9a07839): holds NEON_AUTH_COOKIE_SECRET. Carried over
  // from the Supabase-era R1-4 guard (t_c98e662b) when the auth surface moved.
  "src/lib/auth/server.ts",
  // R2-5: holds the process-wide anonymous-role JWT — server-only by nature.
  "src/lib/db/anonymous-token.ts",
  // R2-5: the classified token-unavailable client (Data API seam).
  "src/lib/db/degraded-client.ts",
  // t_72f9d850: the mint transport — it exists precisely to keep the auth
  // handshake out of Next's fetch instrumentation, and it is only meaningful in
  // the server graph (a client import must fail the build, not silently opt a
  // browser request out of caching).
  "src/lib/db/mint-transport.ts",
  // t_a6b7630b (F-2/CWE-200): imports the FULL learn dataset (12 series, 8
  // stealth). Server-only so a client import fails the build instead of
  // shipping the unpublished catalogue to the browser.
  "src/lib/learn-public.ts",
  // t_5fdeb918 (decision t_af115dd1 D1): the FULL course→constellation
  // registry. It names all fourteen authored slugs, so it must never be compiled
  // into a client chunk — the shipped `FIGURE_PINS` is the four-series
  // published projection.
  "src/components/Constellations/chart/figure-pins.server.ts",
  // t_5fdeb918 (decision t_af115dd1 D3): the Hubble Field lab fixtures name
  // seven real series, three of them unpublished. `ALLOW_HUBBLE_LAB` gates the
  // route, not the artifact, so the data is server-only and crosses to the
  // client as a per-request prop payload from a force-dynamic page.
  "src/components/Constellations/lab/field-fixtures.ts",
  // Wraps service.ts listSiteFeatures() with unstable_cache; server-only so
  // the direct SQL path is never pulled into a client bundle.
  "src/lib/feature-flags-server.ts",
  // PR 2 course payments: Stripe credentials, VOUCHER_PEPPER, and direct SQL orchestration.
  "src/lib/payments/voucher-codes.ts",
  "src/lib/payments/stripe-provider.ts",
  "src/lib/payments/index.ts",
  "src/lib/payments/emails.ts",
  "src/lib/payments/fulfillment-service.ts",
  "src/lib/payments/checkout-service.ts",
  "src/lib/payments/refund-service.ts",
  "src/lib/payments/route-guards.ts",
  "src/lib/payments/paywall-context.ts",
];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function hasServerOnlyImport(file: string): boolean {
  return /^\s*import\s+"server-only";/m.test(readFileSync(file, "utf8"));
}

describe("server-only build-time guards (SEC-R2-2-M2)", () => {
  const files = walk(SRC).map((f) => relative(process.cwd(), f).split(sep).join("/"));

  it.each(PRIVILEGED)("%s imports server-only", (file) => {
    expect(files).toContain(file);
    expect(hasServerOnlyImport(join(process.cwd(), file))).toBe(true);
  });

  it("no other non-test module carries the guard unlisted", () => {
    const guarded = files.filter((f) => hasServerOnlyImport(join(process.cwd(), f)));
    expect(guarded.sort()).toEqual([...PRIVILEGED].sort());
  });

  it("no module outside service.ts / payments.ts / users.ts reads DATABASE_URL", () => {
    const readers = files.filter((f) =>
      /process\.env\.DATABASE_URL(_UNPOOLED)?\b/.test(readFileSync(join(process.cwd(), f), "utf8")),
    );
    // The R2-5 token-cache modules carry the guard because they hold token
    // material, but they do not open SQL connections — keep that distinction,
    // so the DATABASE_URL reader list stays service.ts + users.ts only.
    expect(readers.sort()).toEqual([...DATABASE_URL_READERS].sort());
  });
});

/**
 * t_5fdeb918 (decision t_af115dd1 D4) — the slug-keyed asterism table is data
 * that names unpublished series, and it used to reach a client chunk
 * transitively through `lab/field-fixtures.ts`. It has no production consumer
 * (the WebGL studies were removed in the Phase 5 cleanup), so the cheapest
 * durable guard is a source guard: no non-test module may import it. If a 3D
 * view returns, load it behind `import "server-only"` and pass the data as
 * props — do not re-add a direct import.
 */
describe("model/asterism-data is not client-safe (t_5fdeb918)", () => {
  const IMPORT_RE = /from\s+["'][^"']*model\/asterism-data["']|require\(\s*["'][^"']*model\/asterism-data["']\s*\)/;

  it("has no importer outside its own module and tests", () => {
    const importers = walk(SRC)
      .map((f) => relative(process.cwd(), f).split(sep).join("/"))
      .filter((f) => f !== "src/components/Constellations/model/asterism-data.ts")
      .filter((f) => IMPORT_RE.test(readFileSync(join(process.cwd(), f), "utf8")));
    expect(importers).toEqual([]);
  });
});
