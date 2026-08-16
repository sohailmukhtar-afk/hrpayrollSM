import "server-only";
import nodemailer from "nodemailer";

/**
 * Pluggable email service.
 *
 * If SMTP_HOST / SMTP_USER / SMTP_PASS are set in the environment, real emails
 * are sent through that SMTP server. Otherwise emails are logged to the
 * console (and returned) so the whole notification flow can be demoed and
 * tested without a mail provider. Swap in your provider's SMTP credentials
 * (SendGrid, SES, Postmark, Office365, etc.) in production — no code changes
 * required.
 */

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;

  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  } else {
    // No SMTP configured — log emails instead of sending them.
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

export async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }) {
  const t = getTransporter();
  const info = await t.sendMail({
    from: process.env.SMTP_FROM || "HR & Payroll Suite <no-reply@hrpayroll.local>",
    to,
    subject,
    html,
  });

  if (!process.env.SMTP_HOST) {
    console.log(`[email:dev] to=${to} subject="${subject}"`);
  }
  return info;
}
