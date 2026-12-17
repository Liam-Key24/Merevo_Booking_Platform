import Link from "next/link";

type LegalPageProps = {
  title: string;
  children: React.ReactNode;
};

/**
 * Shared chrome for public legal pages. Placeholder copy is owned by Liam.
 */
export function LegalPage({ title, children }: LegalPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-[var(--merevo-space-page)] py-14">
      <header className="space-y-3">
        <p className="text-xs font-semibold tracking-[0.2em] text-merevo-accent uppercase">
          Merevo
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-merevo-text">
          {title}
        </h1>
        <p className="rounded-merevo border border-dashed border-merevo-accent/40 bg-[color-mix(in_srgb,var(--merevo-accent)_6%,white)] px-4 py-3 text-sm text-merevo-text">
          <strong>Placeholder for Liam to replace.</strong> This text is a
          temporary draft so the booking flow can link to a real page. Replace
          with solicitor-reviewed copy before going live with clients.
        </p>
      </header>

      <article className="space-y-5 text-sm leading-relaxed text-merevo-text-muted [&_h2]:text-base [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-merevo-text [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </article>

      <p className="text-sm text-merevo-text-muted">
        <Link
          href="/"
          className="text-merevo-accent underline-offset-2 hover:underline"
        >
          Back to Merevo
        </Link>
      </p>
    </main>
  );
}
