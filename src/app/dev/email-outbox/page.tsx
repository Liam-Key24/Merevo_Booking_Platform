import Link from "next/link";
import { notFound } from "next/navigation";
import {
  isLocalEmailOutboxEnabled,
  listLocalOutboxEmails,
} from "@/lib/booking/local-email-outbox";

export const dynamic = "force-dynamic";
export const metadata = {
  robots: { index: false, follow: false },
  title: "Local email outbox — Merevo",
};

/**
 * Local/dev only. Lists emails captured when RESEND_API_KEY is unset
 * so Liam can show confirmation + ICS during a Mac demo.
 */
export default async function LocalEmailOutboxPage() {
  if (process.env.NODE_ENV === "production" || !isLocalEmailOutboxEnabled()) {
    notFound();
  }

  const messages = await listLocalOutboxEmails();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-[var(--merevo-space-page)] py-10">
      <header className="space-y-2">
        <p className="text-sm font-medium text-merevo-text-muted">
          Local development only
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-merevo-text">
          Email outbox
        </h1>
        <p className="text-sm text-merevo-text-muted">
          When <code className="rounded bg-merevo-surface px-1">RESEND_API_KEY</code>{" "}
          is not set, Merevo writes booking emails here (including confirmation{" "}
          <code className="rounded bg-merevo-surface px-1">.ics</code> attachments)
          instead of calling Resend. Production never uses this page.
        </p>
        <p className="text-sm text-merevo-text-muted">
          <Link href="/" className="underline underline-offset-2">
            Home
          </Link>
          {" · "}
          <Link href="/dashboard" className="underline underline-offset-2">
            Dashboard
          </Link>
          {" · "}
          <Link href="/demo" className="underline underline-offset-2">
            Public demo hub
          </Link>
        </p>
      </header>

      {messages.length === 0 ? (
        <p className="rounded-merevo border border-merevo-border bg-merevo-surface px-4 py-6 text-sm text-merevo-text-muted">
          No emails yet. Submit a booking as a client, then approve it as the
          owner — confirmation mail will appear here.
        </p>
      ) : (
        <ul className="space-y-4">
          {messages.map((message) => {
            const ics = message.attachments?.find((item) =>
              item.filename.toLowerCase().endsWith(".ics"),
            );
            return (
              <li
                key={message.id}
                className="rounded-merevo border border-merevo-border bg-merevo-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-merevo-text">
                      {message.subject}
                    </p>
                    <p className="text-xs text-merevo-text-muted">
                      {message.emailType ?? "message"} · to {message.to} ·{" "}
                      {new Date(message.createdAt).toLocaleString("en-GB", {
                        timeZone: "Europe/London",
                      })}{" "}
                      (Europe/London)
                    </p>
                  </div>
                  {ics ? (
                    <a
                      className="inline-flex h-9 items-center rounded-merevo bg-merevo-accent px-3 text-sm font-semibold text-merevo-text"
                      href={`/dev/email-outbox/${message.id}/ics`}
                    >
                      Download .ics
                    </a>
                  ) : null}
                </div>
                <pre className="mt-3 whitespace-pre-wrap rounded-merevo-sm bg-merevo-bg p-3 text-xs text-merevo-text">
                  {message.text}
                </pre>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
