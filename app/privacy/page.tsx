import { LandingNav } from "@/components/landing/nav";
import { Footer } from "@/components/landing/footer";
import { WhatsAppFloat } from "@/components/landing/whatsapp-float";

export const metadata = {
  title: "Privacy Policy | ZukaEvents",
  description: "How ZukaEvents collects, uses, and protects your information.",
};

export default function PrivacyPage() {
  return (
    <main className="flex flex-1 flex-col">
      <LandingNav />

      <article className="mx-auto w-full max-w-2xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-muted">Effective date: December 18, 2026</p>

        <p className="mt-6 text-base text-muted-strong">
          ZukaEvents is an event invitation, RSVP, and guest check-in platform
          operated by Elmntrx Technologies Limited. This policy explains what
          information we collect, how we use it, and who we share it with.
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          Information we collect
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          <strong className="text-foreground">Account information.</strong>{" "}
          If you have an admin, customer, or scanner account, we store your
          name, email address, and role. Accounts are created by a ZukaEvents
          administrator, there is no public sign-up.
        </p>
        <p className="mt-3 text-sm text-muted-strong">
          <strong className="text-foreground">Guest and event information.</strong>{" "}
          When an event organiser sets up an event, they may enter guest
          details such as name, phone number, optional email, table or
          category, notes, and dietary preferences. This information is
          provided by the organiser, not collected directly from the guest,
          except where the guest submits their own RSVP response or has their
          attendance recorded through a QR code scan at check-in.
        </p>
        <p className="mt-3 text-sm text-muted-strong">
          <strong className="text-foreground">Enquiry information.</strong>{" "}
          If you fill in our enquiry form, we collect your name, phone
          number, optional email address, event type, and message, so we can
          respond to you.
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          How we use information
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          We use this information to operate the platform: generating and
          sending digital invitations over WhatsApp and SMS, processing
          RSVPs, generating QR entry passes, verifying check-ins at the door,
          and responding to enquiries about our service.
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          Who we share information with
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          We use a small number of service providers to run ZukaEvents, each
          only for the purpose described:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-strong">
          <li>Supabase, for our database, authentication, and file storage.</li>
          <li>Meta&apos;s WhatsApp Business Platform, for sending WhatsApp invitations.</li>
          <li>HudumaSMS, for sending SMS invitations.</li>
          <li>Our own email provider, for enquiry notification emails.</li>
          <li>Vercel, for hosting this website.</li>
        </ul>
        <p className="mt-3 text-sm text-muted-strong">
          We do not sell personal information to third parties.
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          Data retention and deletion
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          Event and guest data is retained for as long as the event remains
          on the platform. Once an event is complete, an administrator can
          permanently delete it, along with every guest record, RSVP,
          check-in record, and uploaded invitation image tied to it. This
          cannot be undone.
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          If your information was added by an organiser
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          If you are a guest whose details were entered by an event
          organiser and you would like to access, correct, or request
          deletion of that information, contact us using the details below
          and we will assist, working with the organiser where needed.
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          Security
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          Access to guest and account data is restricted by role, an event
          organiser, admin, or door-staff scanner each see only what their
          role needs. All traffic to this website is encrypted (HTTPS).
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          Children&apos;s privacy
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          ZukaEvents is intended for use by adult event organisers. We do not
          knowingly collect information directly from children.
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          Changes to this policy
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          We may update this policy from time to time. The effective date
          above reflects the latest version.
        </p>

        <h2 className="mt-10 font-display text-xl font-semibold text-foreground">
          Contact us
        </h2>
        <p className="mt-3 text-sm text-muted-strong">
          Questions about this policy or your information: email{" "}
          <a
            href="mailto:notifications@elmntrx.co.tz"
            className="font-medium text-brand-orange-light hover:underline"
          >
            notifications@elmntrx.co.tz
          </a>{" "}
          or message us on{" "}
          <a
            href="https://wa.me/255766148900"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-orange-light hover:underline"
          >
            WhatsApp
          </a>
          .
        </p>
      </article>

      <Footer />
      <WhatsAppFloat />
    </main>
  );
}
