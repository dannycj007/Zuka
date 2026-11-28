import nodemailer from "nodemailer";

/**
 * SMTP via a cPanel-hosted mailbox — chosen over a third-party
 * transactional email API (e.g. Resend) since the business already has
 * mailboxes on this host and didn't want another account to manage. The
 * sending mailbox (SMTP_USER) is deliberately a dedicated one (e.g.
 * notifications@elmntrx.co.tz), not info@elmntrx.co.tz itself, so this
 * never needs the password to the real inbox — see DECISIONS.md,
 * 2026-11-28, for the full reasoning.
 *
 * Best-effort only: a failed send here should never block the action
 * that triggered it (e.g. an enquiry submission) — the caller already
 * has the data safely stored elsewhere (a database row) by the time
 * this runs, so an email outage shouldn't look like the whole thing
 * failed to the person who submitted it.
 */
export async function sendNotificationEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;

  if (!host || !port || !user || !password) {
    return { ok: false, error: "SMTP is not configured" };
  }

  const portNumber = Number.parseInt(port, 10);

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: portNumber,
      // 465 is implicit TLS; everything else (587, etc.) negotiates
      // STARTTLS instead — nodemailer needs to be told which.
      secure: portNumber === 465,
      auth: { user, pass: password },
    });

    await transporter.sendMail({
      from: user,
      to: params.to,
      subject: params.subject,
      text: params.text,
    });

    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}
