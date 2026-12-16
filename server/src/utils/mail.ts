import nodemailer from 'nodemailer';
import { env } from '../config/env';

const transport = env.smtp
  ? nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465, auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined })
  : null;

// Without SMTP (development only; production refuses to start) messages are printed to the server console.
export async function sendMail(to: string, subject: string, body: string) {
  if (!transport) { console.log(`\n[mail not configured] To: ${to}\nSubject: ${subject}\n${body}\n`); return; }
  try { await transport.sendMail({ from: env.mailFrom, to, subject, text: body }); }
  catch (err) { console.error('Email delivery failed:', (err as Error).message); }
}
