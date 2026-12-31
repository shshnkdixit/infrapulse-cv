import Link from 'next/link'

export type InfoSection = {
  heading: string
  body?: string
  items?: string[]
}

export function InfoPage({
  eyebrow,
  title,
  intro,
  updated,
  sections,
  footnote,
}: {
  eyebrow: string
  title: string
  intro: string
  updated?: string
  sections: InfoSection[]
  footnote?: React.ReactNode
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <header className="max-w-2xl">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">{eyebrow}</p>
        <h1 className="mt-2 font-heading text-3xl font-semibold text-ink sm:text-4xl">{title}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">{intro}</p>
        {updated && <p className="mt-3 text-xs text-muted-foreground">Last updated: {updated}</p>}
      </header>

      <div className="mt-10 space-y-9">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold text-ink">{section.heading}</h2>
            {section.body && (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
            )}
            {section.items && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {footnote && (
        <div className="mt-10 rounded-xl border border-border bg-card px-5 py-4 text-sm leading-relaxed text-muted-foreground">
          {footnote}
        </div>
      )}

      <p className="mt-10 text-sm">
        <Link href="/" className="font-medium text-brand hover:underline">
          Back to InfraPulse
        </Link>
      </p>
    </div>
  )
}
