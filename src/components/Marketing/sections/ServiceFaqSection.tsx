export interface ServiceFaqItem {
  question: string;
  answer: string;
}

type Props = {
  heading?: string;
  items: ReadonlyArray<ServiceFaqItem>;
};

export default function ServiceFaqSection({
  heading = "Common Questions",
  items,
}: Props) {
  return (
    <div>
      <div className="max-w-3xl">
        <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
          Engagement FAQ
        </div>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
          {heading}
        </h2>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.question}
            className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6"
          >
            <h3 className="text-lg font-semibold text-[var(--ink-strong)]">
              {item.question}
            </h3>
            <p className="mt-2.5 text-base leading-relaxed text-[var(--ink-muted)]">
              {item.answer}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
