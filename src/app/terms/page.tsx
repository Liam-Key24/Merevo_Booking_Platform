import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: "Terms and conditions for using Merevo booking requests.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms and Conditions">
      <p>
        These placeholder terms apply to booking requests submitted through
        Merevo-powered sites. They are not final legal advice.
      </p>
      <h2>1. Booking requests</h2>
      <p>
        Submitting a form creates a request only. It does not confirm a table,
        appointment, or any other booking until the business accepts it.
      </p>
      <h2>2. Your details</h2>
      <p>
        You agree to provide accurate contact details so the business can
        respond. Misuse of the booking form (spam, automated abuse) may be
        blocked.
      </p>
      <h2>3. Business relationship</h2>
      <p>
        The booking is between you and the client business. Merevo provides the
        software that carries the request; Merevo is not the venue or service
        provider unless stated otherwise.
      </p>
      <h2>4. Changes</h2>
      <p>
        Merevo or the client business may update these terms. Continued use of
        the booking form after an update means you accept the revised terms.
      </p>
      <ul>
        <li>Contact: hello@merevo.co.uk</li>
        <li>Also see our Privacy Notice.</li>
      </ul>
    </LegalPage>
  );
}
