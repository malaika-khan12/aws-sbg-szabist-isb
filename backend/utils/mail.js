import nodemailer from 'nodemailer';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Any SMTP account works. Simplest free option: a Gmail account with an App Password
// (SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_USER=the Gmail address, SMTP_PASS=the 16-letter app password).
let transport = null;
export const mailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

export async function sendMail({ to, subject, text, html, attachments }) {
  // Local testing: with MAIL_PREVIEW_DIR set (and no SMTP), each email is saved there as an .html file instead of sent
  if (!mailConfigured() && process.env.MAIL_PREVIEW_DIR && process.env.NODE_ENV !== 'production') {
    await mkdir(process.env.MAIL_PREVIEW_DIR, { recursive: true });
    const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${String(to).replace(/[^a-z0-9]+/gi, '_')}.html`;
    // Inline images (cid:...) become data URLs so the saved file shows them
    const shown = (attachments || []).reduce((h, a) => (a.cid ? h.split(`cid:${a.cid}`).join(`data:${a.contentType};base64,${Buffer.from(a.content).toString('base64')}`) : h), html);
    await writeFile(path.join(process.env.MAIL_PREVIEW_DIR, name), `<!-- To: ${to} | Subject: ${subject} -->\n${shown}`);
    // Attached files (not inline images), e.g. the attendee card PDF, are saved beside it
    for (const a of (attachments || []).filter((x) => !x.cid)) {
      // eslint-disable-next-line no-await-in-loop
      await writeFile(path.join(process.env.MAIL_PREVIEW_DIR, `${name.replace(/\.html$/, '')}-${a.filename}`), a.content);
    }
    return true;
  }
  if (!mailConfigured()) return false;
  await getTransport().sendMail({ from: process.env.MAIL_FROM || `AWS SBG SZABIST <${process.env.SMTP_USER}>`, to, subject, text, html, attachments });
  return true;
}
