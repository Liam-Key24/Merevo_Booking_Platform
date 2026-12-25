import "server-only";

import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export type LocalOutboxAttachment = {
  filename: string;
  contentType: string;
  /** UTF-8 text content (ICS, etc.) */
  text: string;
};

export type LocalOutboxMessage = {
  id: string;
  createdAt: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  emailType?: string;
  bookingId?: string;
  businessId?: string;
  attachments?: LocalOutboxAttachment[];
};

const OUTBOX_DIR = join(process.cwd(), ".merevo-email-outbox");

/** Dev/local only — never enable when NODE_ENV=production. */
export function isLocalEmailOutboxEnabled(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  const forced =
    process.env.LOCAL_EMAIL_OUTBOX === "true" ||
    process.env.LOCAL_EMAIL_OUTBOX === "1";
  if (forced) return true;
  // Default on in non-production when Resend is not configured.
  return !process.env.RESEND_API_KEY?.trim();
}

export async function writeLocalOutboxEmail(
  message: Omit<LocalOutboxMessage, "id" | "createdAt"> & {
    id?: string;
    createdAt?: string;
  },
): Promise<LocalOutboxMessage> {
  const record: LocalOutboxMessage = {
    id: message.id ?? randomUUID(),
    createdAt: message.createdAt ?? new Date().toISOString(),
    from: message.from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    emailType: message.emailType,
    bookingId: message.bookingId,
    businessId: message.businessId,
    attachments: message.attachments,
  };

  await mkdir(OUTBOX_DIR, { recursive: true });
  const path = join(OUTBOX_DIR, `${record.createdAt.replace(/[:.]/g, "-")}_${record.id}.json`);
  await writeFile(path, JSON.stringify(record, null, 2), "utf8");

  console.info(
    `[email:outbox] ${record.emailType ?? "message"} → ${record.to} (${record.subject})`,
  );
  console.info(`[email:outbox] saved ${path}`);

  return record;
}

export async function listLocalOutboxEmails(): Promise<LocalOutboxMessage[]> {
  try {
    await mkdir(OUTBOX_DIR, { recursive: true });
    const files = (await readdir(OUTBOX_DIR))
      .filter((name) => name.endsWith(".json"))
      .sort()
      .reverse();
    const messages: LocalOutboxMessage[] = [];
    for (const file of files.slice(0, 100)) {
      try {
        const raw = await readFile(join(OUTBOX_DIR, file), "utf8");
        messages.push(JSON.parse(raw) as LocalOutboxMessage);
      } catch {
        // skip corrupt
      }
    }
    return messages;
  } catch {
    return [];
  }
}

export async function readLocalOutboxEmail(
  id: string,
): Promise<LocalOutboxMessage | null> {
  const all = await listLocalOutboxEmails();
  return all.find((item) => item.id === id) ?? null;
}
