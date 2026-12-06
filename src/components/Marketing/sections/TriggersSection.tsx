export interface MarketingTriggerItem {
  title: string;
  description: string;
}

type Props = {
  heading?: string;
  subtitle?: string;
  triggers: ReadonlyArray<MarketingTriggerItem>;
};

export default function TriggersSection({
  heading = "When Teams Call Us",
  subtitle,
  triggers,
}: Props) {
  return (
    <div>
      <div className="max-w-3xl">
        <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
          Common Symptoms
        </div>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
          {heading}
        </h2>
        {subtitle && (
          <p className="mt-4 text-lg leading-relaxed text-[var(--ink-muted)]">
            {subtitle}
          </p>
        )}
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {triggers.map((item, idx) => (
          <div
            key={item.title}
            className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6"
          >
            <div className="font-mono text-xs font-bold tracking-[0.08em] text-[var(--accent-band)]">
              {String(idx + 1).padStart(2, "0")}
            </div>
            <h3 className="mt-2 text-lg font-semibold text-[var(--ink-strong)]">
              {item.title}
            </h3>
            <p className="mt-2 text-base leading-relaxed text-[var(--ink-muted)]">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
