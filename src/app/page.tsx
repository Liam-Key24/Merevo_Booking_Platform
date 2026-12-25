import Link from "next/link";
import { Button } from "@/components/ui";

export default function HomePage() {
  const showLocalDemoHints = process.env.NODE_ENV !== "production";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-[var(--merevo-space-page)] py-16">
      <header className="space-y-4">
        <p className="text-sm font-semibold tracking-wide text-merevo-teal uppercase">
          Merevo
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-merevo-text sm:text-5xl">
          Booking for your business
        </h1>
        <p className="max-w-md text-base leading-relaxed text-merevo-text-muted">
          Sign in to manage requests and bookings. Public booking links are on
          each client site.
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <Link href="/login">
          <Button type="button">Sign in</Button>
        </Link>
        <Link href="/login?next=/admin">
          <Button type="button" variant="secondary">
            Merevo admin
          </Button>
        </Link>
      </div>

      {showLocalDemoHints ? (
        <section className="space-y-3 rounded-merevo border border-merevo-border bg-merevo-surface p-4 text-sm text-merevo-text-muted">
          <p className="font-semibold text-merevo-text">Local demo shortcuts</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <Link className="underline underline-offset-2" href="/s/business-a">
                Live site A
              </Link>{" "}
              (client booking)
            </li>
            <li>
              <Link className="underline underline-offset-2" href="/demo">
                Dry-run /demo hub
              </Link>
            </li>
            <li>
              <Link
                className="underline underline-offset-2"
                href="/dev/email-outbox"
              >
                Email outbox
              </Link>{" "}
              (confirmation + .ics when Resend is unset)
            </li>
          </ul>
          <p>
            Full script:{" "}
            <code className="rounded bg-merevo-bg px-1">
              docs/local-demo-walkthrough.md
            </code>
          </p>
        </section>
      ) : null}
    </main>
  );
}
