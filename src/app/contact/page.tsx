"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import Script from "next/script";
import HeroSection from "@/components/Marketing/sections/HeroSection";
import SectionContainer from "@/components/Marketing/sections/SectionContainer";
import ScrollReveal from "@/components/Marketing/effects/ScrollReveal";
import MarketingPage from "@/components/Marketing/MarketingPage";
import { NAV } from "@/lib/nav";

const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

const SERVICE_OPTIONS = [
  "Salesforce Platform Strategy",
  "Operational Intelligence",
  "Digital Experience",
  "AI & Agentforce",
  "Multiple Services",
];

const TIMELINE_OPTIONS = [
  "Immediate",
  "30-60 Days",
  "60-90 Days",
  "Planning Stage",
];

function FieldLabel({
  htmlFor,
  required,
  children,
}: {
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-[var(--ink-heading)]">
      {children}
      {required && <span aria-hidden="true" className="ml-1 text-[var(--accent-band)]">*</span>}
    </label>
  );
}

const inputClass =
  "mt-1.5 block w-full rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-4 py-3 text-base text-[var(--ink-body)] placeholder:text-[var(--ink-faint)] transition-colors focus:border-[var(--ink-icon-chip)] focus:ring-2 focus:ring-[var(--ink-icon-chip)]/40 focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]";

const selectClass =
  "w-full appearance-none rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] pl-4 pr-10 py-3 text-base leading-normal cursor-pointer transition-colors hover:border-[var(--border-strong)] focus:border-[var(--ink-icon-chip)] focus:ring-2 focus:ring-[var(--ink-icon-chip)]/40 focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-60";

function SelectChevron() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[var(--ink-faint)]"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}

type Status = "idle" | "submitting" | "success" | "error";

function subscribeLocation(callback: () => void): () => void {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getSearchSnapshot(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getServerSearchSnapshot(): string {
  return "";
}

function matchServiceOption(raw: string | null): string {
  const clean = raw?.trim().toLowerCase();
  if (!clean) return "";
  return (
    SERVICE_OPTIONS.find((opt) => opt.toLowerCase() === clean) ?? ""
  );
}

const MAX_CONTEXT_LENGTH = 500;

function readInitialContext(raw: string | null): string {
  const clean = raw?.trim() ?? "";
  return clean.slice(0, MAX_CONTEXT_LENGTH);
}

export default function Contact() {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedServiceOverride, setSelectedServiceOverride] = useState<string | null>(null);
  const [timelineValue, setTimelineValue] = useState("");
  const [messageOverride, setMessageOverride] = useState<string | null>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);

  const search = useSyncExternalStore(
    subscribeLocation,
    getSearchSnapshot,
    getServerSearchSnapshot,
  );
  const searchParams = new URLSearchParams(search);
  const serviceValue =
    selectedServiceOverride ??
    matchServiceOption(searchParams.get("service"));
  const messageValue =
    messageOverride ??
    readInitialContext(searchParams.get("context"));

  // When a submit succeeds the form is swapped for the success panel. Move
  // focus to the success heading so a screen-reader + keyboard user lands on
  // (and hears via the panel's role="status") the outcome, not lost at the
  // top of the document.
  useEffect(() => {
    if (status === "success") {
      successHeadingRef.current?.focus();
    }
  }, [status]);

  function onRecaptchaLoad() {
    // reCAPTCHA script is ready (used implicitly at submit via grecaptcha).
  }

  async function getRecaptchaToken(): Promise<string | null> {
    if (!RECAPTCHA_SITE_KEY || !window.grecaptcha) return null;
    return new Promise((resolve) => {
      window.grecaptcha!.ready(async () => {
        try {
          const token = await window.grecaptcha!.execute(RECAPTCHA_SITE_KEY, {
            action: "contact_submit",
          });
          resolve(token);
        } catch {
          resolve(null);
        }
      });
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMsg("");

    const form = e.currentTarget;

    const recaptchaToken = await getRecaptchaToken();
    if (RECAPTCHA_SITE_KEY && !recaptchaToken) {
      setErrorMsg("reCAPTCHA verification failed. Please refresh and try again.");
      setStatus("error");
      return;
    }

    const data = {
      fullName: (form.elements.namedItem("fullName") as HTMLInputElement).value,
      email: (form.elements.namedItem("email") as HTMLInputElement).value,
      company: (form.elements.namedItem("company") as HTMLInputElement).value,
      role: (form.elements.namedItem("role") as HTMLInputElement).value,
      service: (form.elements.namedItem("service") as HTMLSelectElement).value,
      timeline: (form.elements.namedItem("timeline") as HTMLSelectElement).value,
      message: (form.elements.namedItem("message") as HTMLTextAreaElement).value,
      website: (form.elements.namedItem("website") as HTMLInputElement).value,
      recaptchaToken: recaptchaToken ?? undefined,
    };

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = await res.json();

      if (!res.ok || !json.ok) {
        setErrorMsg(json.error ?? "Something went wrong. Please try again.");
        setStatus("error");
        return;
      }

      setTimelineValue("");
      setStatus("success");
    } catch {
      setErrorMsg(
        "Unable to reach the server. Please check your connection and try again.",
      );
      setStatus("error");
    }
  }

  const isSubmitting = status === "submitting";

  return (
    <MarketingPage>
      {RECAPTCHA_SITE_KEY && (
        <Script
          src={`https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`}
          onLoad={onRecaptchaLoad}
        />
      )}
      <HeroSection
        title="Let's Talk About Your Next Project"
        subtitle="Share your goals and constraints. We'll respond with a focused recommendation and clear next steps."
        compact
      />

      <SectionContainer>
        <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12 lg:items-start">
          <div className="min-w-0">
            <ScrollReveal>
              <p className="text-lg leading-relaxed text-[var(--ink-muted)]">
                Planning a Salesforce project, an automation program, AI adoption,
                or digital experience work? Adroit helps you define scope, set
                priorities, and pick the right first move. Start the conversation
                below.
              </p>
            </ScrollReveal>

          {status === "success" ? (
            <ScrollReveal direction="none">
              <div
                role="status"
                tabIndex={-1}
                className="mt-12 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-10 text-center focus:outline-none"
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-icon-chip)] text-[var(--ink-icon-chip)]">
                  <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </div>
                <h2
                  ref={successHeadingRef}
                  tabIndex={-1}
                  className="mt-5 text-xl font-semibold text-[var(--ink-heading)] focus:outline-none"
                >
                  Thank you for your inquiry
                </h2>
                <p className="mt-3 text-base text-[var(--ink-muted)]">
                  We respond within one business day. Your information is handled
                  confidentially and used only to evaluate your inquiry.
                </p>
              </div>
            </ScrollReveal>
          ) : (
            <ScrollReveal delay={0.1}>
              <form onSubmit={handleSubmit} className="mt-12 space-y-6">
                {/* Honeypot - invisible to humans, bots fill it in */}
                <div className="absolute -left-[9999px]" aria-hidden="true">
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" />
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="fullName" required>Full Name</FieldLabel>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      required
                      aria-invalid={status === "error" || undefined}
                      aria-describedby={status === "error" ? "contact-form-error" : undefined}
                      disabled={isSubmitting}
                      className={inputClass}
                      placeholder="Jane Smith"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="email" required>Work Email</FieldLabel>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      aria-invalid={status === "error" || undefined}
                      aria-describedby={status === "error" ? "contact-form-error" : undefined}
                      disabled={isSubmitting}
                      className={inputClass}
                      placeholder="jane@company.com"
                    />
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="company" required>Company</FieldLabel>
                    <input
                      id="company"
                      name="company"
                      type="text"
                      autoComplete="organization"
                      required
                      aria-invalid={status === "error" || undefined}
                      aria-describedby={status === "error" ? "contact-form-error" : undefined}
                      disabled={isSubmitting}
                      className={inputClass}
                      placeholder="Acme Corp"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="role">Role / Title</FieldLabel>
                    <input
                      id="role"
                      name="role"
                      type="text"
                      autoComplete="organization-title"
                      disabled={isSubmitting}
                      className={inputClass}
                      placeholder="VP Operations"
                    />
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="service" required>Service Interest</FieldLabel>
                    <div className="relative mt-1.5">
                      <select
                        id="service"
                        name="service"
                        required
                        value={serviceValue}
                        onChange={(e) => setSelectedServiceOverride(e.target.value)}
                        aria-invalid={status === "error" || undefined}
                        aria-describedby={status === "error" ? "contact-form-error" : undefined}
                        disabled={isSubmitting}
                        className={`${selectClass} ${
                          serviceValue ? "text-[var(--ink-body)]" : "text-[var(--ink-faint)]"
                        }`}
                      >
                        <option value="">Select a service</option>
                        {SERVICE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>
                  <div>
                    <FieldLabel htmlFor="timeline">Project Timeline</FieldLabel>
                    <div className="relative mt-1.5">
                      <select
                        id="timeline"
                        name="timeline"
                        value={timelineValue}
                        onChange={(e) => setTimelineValue(e.target.value)}
                        disabled={isSubmitting}
                        className={`${selectClass} ${
                          timelineValue ? "text-[var(--ink-body)]" : "text-[var(--ink-faint)]"
                        }`}
                      >
                        <option value="">Select timeline</option>
                        {TIMELINE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor="message">Message / Business Context</FieldLabel>
                  <textarea
                    id="message"
                    name="message"
                    rows={5}
                    value={messageValue}
                    onChange={(e) => setMessageOverride(e.target.value)}
                    disabled={isSubmitting}
                    className={inputClass}
                    placeholder="Describe your goals, current platform stack, and any constraints..."
                  />
                </div>

                {status === "error" && (
                  <div
                    id="contact-form-error"
                    role="alert"
                    className="rounded-lg border border-[var(--accent-band)]/20 bg-[var(--accent-band)]/5 px-4 py-3 text-sm text-[var(--accent-band)]"
                  >
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-band)] px-6 py-3.5 text-base font-semibold text-[var(--accent-band-on)] transition-colors hover:bg-[var(--accent-band-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-band)] disabled:opacity-60 disabled:cursor-not-allowed sm:w-auto"
                >
                  {isSubmitting && (
                    <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  )}
                  {isSubmitting ? "Submitting..." : "Submit Inquiry"}
                </button>
              </form>
            </ScrollReveal>
          )}
          </div>

          <aside
            aria-label="What to expect"
            className="mt-12 lg:mt-0 lg:sticky lg:top-24 space-y-6"
          >
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 shadow-sm">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
                How We Start
              </div>
              <h2 className="mt-2 text-lg font-bold tracking-tight text-[var(--ink-heading)]">
                What happens after you reach out
              </h2>

              <ol className="mt-5 space-y-4">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-icon-chip)] font-mono text-xs font-bold text-[var(--ink-icon-chip)]">
                    1
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-[var(--ink-heading)]">
                      Response within one business day
                    </div>
                    <p className="mt-0.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      A principal architect reviews your note directly, with no automated sales sequences.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-icon-chip)] font-mono text-xs font-bold text-[var(--ink-icon-chip)]">
                    2
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-[var(--ink-heading)]">
                      Short intro conversation
                    </div>
                    <p className="mt-0.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      We walk through your goals, constraints, and timing to see whether we are the right fit.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-icon-chip)] font-mono text-xs font-bold text-[var(--ink-icon-chip)]">
                    3
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-[var(--ink-heading)]">
                      Tailored next step, only if it fits
                    </div>
                    <p className="mt-0.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      If working together makes sense, we outline an approach scoped to your actual environment; otherwise we will point you in a helpful direction.
                    </p>
                  </div>
                </li>
              </ol>

              <p className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ink-faint)]">
                Your information is handled confidentially and used only to evaluate your inquiry.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-6">
              <h2 className="text-base font-semibold text-[var(--ink-heading)]">
                Prefer direct outreach?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Email us at{" "}
                <a
                  href={`mailto:${NAV.contactEmail}`}
                  className="font-medium text-[var(--ink-primary)] hover:underline"
                >
                  {NAV.contactEmail}
                </a>{" "}
                with a brief summary of your goals and timing.
              </p>
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                <Link
                  href="/blueprints"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-band)] hover:underline no-underline"
                >
                  Browse Architecture Blueprints &rarr;
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </SectionContainer>
    </MarketingPage>
  );
}
