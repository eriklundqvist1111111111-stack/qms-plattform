/**
 * Rubrikfältet överst på varje sida: toningen, en liten rad ovanför, sidans rubrik och en mening om
 * läget. Knapparna till höger använder `btn-on-fade` och `btn-light`.
 */
export function Hero({ eyebrow, title, summary, children }: { eyebrow?: string; title: string; summary?: string; children?: React.ReactNode }) {
  return (
    <header className="bg-fade on-fade relative flex flex-wrap items-end justify-between gap-4 overflow-hidden rounded-3xl p-6 text-on-brand md:p-8">
      <svg aria-hidden="true" className="no-print pointer-events-none absolute -top-10 -right-10 hidden sm:block" width="420" height="220" viewBox="0 0 420 220">
        <circle cx="300" cy="80" r="110" className="fill-brand-deep" opacity=".3" />
        <rect x="60" y="150" width="200" height="56" rx="28" className="fill-brand-soft" opacity=".25" />
        <circle cx="140" cy="60" r="28" className="fill-accent" />
      </svg>
      <div className="relative flex min-w-0 flex-col gap-1.5">
        {eyebrow && <p className="text-[13px] leading-[18px] font-semibold tracking-[0.02em] text-brand-soft">{eyebrow}</p>}
        <h1 className="h1">{title}</h1>
        {summary && <p className="max-w-[62ch] text-brand-soft">{summary}</p>}
      </div>
      {children && <div className="no-print relative flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
