import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy Notice",
  description: "How Merevo and client businesses handle booking request data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Notice">
      <p>
        This placeholder notice explains how personal data in a Merevo booking
        request is handled. Replace with solicitor-reviewed privacy wording
        before launch.
      </p>
      <h2>1. What we collect</h2>
      <p>
        When you submit a booking request we may collect your name, email,
        phone number, preferred date and time, party size, notes, and any
        allergy information you choose to provide.
      </p>
      <h2>2. Why we use it</h2>
      <p>
        Data is used to process your request, let the business contact you, and
        operate the Merevo platform securely (including abuse prevention).
      </p>
      <h2>3. Who receives it</h2>
      <p>
        The client business you booked with receives your request. Merevo staff
        may access platform logs for support and security. We do not sell your
        personal data.
      </p>
      <h2>4. Retention and your rights</h2>
      <p>
        Requests are kept as needed for the business and legal obligations. You
        may ask the business (or Merevo at hello@merevo.co.uk) about access,
        correction, or deletion where applicable.
      </p>
      <p>
        See also our{" "}
        <Link
          href="/terms"
          className="text-merevo-accent underline-offset-2 hover:underline"
        >
          Terms and Conditions
        </Link>
        .
      </p>
    </LegalPage>
  );
}
