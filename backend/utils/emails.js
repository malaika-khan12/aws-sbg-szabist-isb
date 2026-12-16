/**
 * Emails sent to participants. Each builder returns { subject, text, html }.
 * The HTML is table-based with inline styles, the only layout that holds up in Gmail, Outlook and phone mail apps.
 */
const SITE = () => (process.env.FRONTEND_URL || 'https://www.aws-sbg-szabist.vercel.app').trim().replace(/\/+$/, '');

/** WhatsApp community participants must join: linked from the ticket email */
const WHATSAPP_COMMUNITY = 'https://chat.whatsapp.com/J1o77mgQVfn3Grb5qFTSt5';
/** AWS SBG SZABIST's general WhatsApp community: linked from the registration email */
const MLSA_COMMUNITY = 'https://chat.whatsapp.com/LiYIjNbAIzVDdb2hzrUOBs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const day = (d) => new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' });
const clock = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t || '');
  if (!m) return t || '';
  const h = Number(m[1]);
  return `${((h + 11) % 12) + 1}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};
const timeRange = (ev) => [clock(ev.startTime), clock(ev.endTime)].filter(Boolean).join(' to ');

/** Shared frame: logo, a heading, the message, a details table, then the sign-off. */
function layout({ preheader, heading, paragraphs, rows, button, extra = '', notes = [] }) {
  const detail = rows.filter(([, v]) => v).map(([k, v]) => `
          <tr>
            <td style="padding:8px 0;border-top:1px solid #e3e9f2;color:#5b6b85;font-size:14px;width:42%;vertical-align:top;">${esc(k)}</td>
            <td style="padding:8px 0;border-top:1px solid #e3e9f2;color:#0b1b33;font-size:14px;font-weight:600;vertical-align:top;">${esc(v)}</td>
          </tr>`).join('');
  const cta = button ? `
          <tr><td style="padding:24px 0 4px;">
            <a href="${esc(button.href)}" style="display:inline-block;background:#0078d4;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:8px;">${esc(button.label)}</a>
          </td></tr>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:#eef2f8;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <span style="display:none!important;opacity:0;height:0;width:0;overflow:hidden;">${esc(preheader)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f8;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;">
        <tr><td style="height:4px;background:#0078d4;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 28px 8px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="padding-right:12px;"><img src="${SITE()}/apple-touch-icon.png" width="40" height="40" alt="" style="display:block;border-radius:8px;"></td>
            <td style="font-size:14px;line-height:1.3;color:#0b1b33;"><strong>AWS SBG SZABIST</strong><br><span style="color:#5b6b85;">Islamabad</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:16px 28px 28px;">
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0b1b33;">${esc(heading)}</h1>
          ${paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#2b3a55;">${p}</p>`).join('\n          ')}
          ${extra}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${detail}
          </table>
          <table role="presentation" cellpadding="0" cellspacing="0">${cta}</table>
          ${notes.length ? `<div style="margin-top:24px;padding:14px 16px;background:#f4f7fb;border-radius:10px;">${notes.map((n) => `<p style="margin:0 0 6px;font-size:13px;line-height:1.55;color:#3d4d68;">${n}</p>`).join('')}</div>` : ''}
          <p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:#5b6b85;">Questions? Just reply to this email.<br>AWS SBG SZABIST Islamabad</p>
        </td></tr>
      </table>
      <p style="margin:16px 0 0;font-size:12px;color:#8090aa;">You’re receiving this because you registered on <a href="${SITE()}" style="color:#8090aa;">aws-sbg-szabist.vercel.app</a>.</p>
    </td></tr>
  </table>
</body></html>`;
}

/** Sent right after someone registers. For an event with a fee, it says the payment screenshot is being checked. */
export function registrationReceived(reg, ev, { needsPayment }) {
  const site = SITE();
  const kind = ev.category ? String(ev.category).replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : 'Event';
  const times = [clock(ev.startTime), clock(ev.endTime)].filter(Boolean).join(' – ');
  const rows = [
    ['Date', day(ev.date)], ['Time', times], ['Venue', ev.venue],
    ['Registration number', reg.universityId], ...(needsPayment ? [['Payment', 'Being checked']] : []),
  ].filter(([, v]) => v);
  const received = needsPayment ? 'We have received your registration and payment screenshot.' : 'We have received your registration.';
  const next = needsPayment
    ? 'Our team is currently reviewing your payment screenshot, and you will receive your e-pass once your payment is verified. Please arrive 10–15 minutes early for smooth check-in.'
    : 'Please arrive 10–15 minutes early for smooth check-in. We look forward to seeing you there.';
  const links = [['Website', site], ['LinkedIn', 'https://www.linkedin.com/company/mlsa-szabist-isb/'], ['Instagram', 'https://www.instagram.com/mlsaszabist_isb/'], ['Facebook', 'https://www.facebook.com/mlsaszabistisb']];
  const detail = rows.map(([k, v], i) => `
              <tr>
                <td style="padding:7px 0;${i ? 'border-top:1px solid #e2e8f0;' : ''}color:#64748b;font-size:14px;width:44%;vertical-align:top;">${esc(k)}</td>
                <td style="padding:7px 0;${i ? 'border-top:1px solid #e2e8f0;' : ''}color:#0f172a;font-size:14px;font-weight:700;vertical-align:top;">${esc(v)}</td>
              </tr>`).join('');
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Registration received: ${esc(ev.title)}</title></head>
<body style="margin:0;padding:24px 12px;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;line-height:1.6;">
  <span style="display:none!important;opacity:0;height:0;width:0;overflow:hidden;">${needsPayment ? 'We’re checking your payment. Your e-pass follows once it’s verified.' : 'You’re registered. See you at the event.'}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr><td style="background-color:#071124;color:#ffffff;padding:26px 28px;border-bottom:3px solid #0ea5e9;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:18px;"><tr>
        <td style="vertical-align:middle;width:46px;"><img src="${site}/brand/mlsa-badge-email.png" alt="AWS SBG" width="43" height="44" style="display:block;border:0;"></td>
        <td style="vertical-align:middle;padding-left:12px;">
          <span style="display:block;font-size:15px;font-weight:700;color:#ffffff;letter-spacing:0.3px;">AWS SBG SZABIST</span>
          <span style="display:block;font-size:12px;color:#94a3b8;">Islamabad</span>
        </td>
        <td></td>
      </tr></table>
      <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#f59e0b;font-weight:700;">${esc(kind)} &bull; Registration received</p>
      <h1 style="margin:0;font-size:22px;font-weight:700;color:#ffffff;line-height:1.3;">${esc(ev.title)}</h1>
    </td></tr>
    <tr><td style="padding:28px;">
      <p style="margin-top:0;font-size:16px;color:#0f172a;">Hi <strong>${esc(reg.name)}</strong>,</p>
      <p style="margin:0 0 16px 0;color:#334155;">Thank you for registering for <strong>${esc(ev.title)}</strong>! ${received}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;"><tr>
        <td style="background-color:#f8fafc;border-left:4px solid #0ea5e9;padding:14px 18px;border-radius:6px;">
          <p style="margin:0 0 6px 0;font-weight:700;color:#071124;font-size:15px;">Event Details</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${detail}
          </table>
        </td>
      </tr></table>
      <p style="margin:0 0 16px 0;color:#334155;">${next}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;"><tr>
        <td style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px 18px;">
          <p style="margin:0 0 4px 0;font-weight:700;color:#071124;font-size:15px;">Join the AWS SBG community</p>
          <p style="margin:0 0 12px 0;color:#334155;font-size:14px;">Stay updated on AWS SBG SZABIST events and announcements on WhatsApp.</p>
          <a href="${MLSA_COMMUNITY}" style="display:inline-block;background-color:#25d366;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:10px 18px;border-radius:6px;">Join on WhatsApp</a>
        </td>
      </tr></table>
      <p style="margin:0 0 24px 0;color:#334155;">Best regards,<br><strong style="color:#071124;">AWS SBG SZABIST Islamabad Team</strong></p>
      <div style="border-top:1px solid #e2e8f0;padding-top:16px;">
        <p style="margin:0;font-size:13px;color:#475569;">Contact us: ${links.map(([l, u]) => `<a href="${u}" style="color:#0284c7;text-decoration:none;">${l}</a>`).join(' &bull; ')}</p>
      </div>
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:12px;color:#94a3b8;">You’re receiving this because you registered on <a href="${site}" style="color:#94a3b8;">aws-sbg-szabist.vercel.app</a>.</p>
  </td></tr></table>
</body>
</html>`;
  return {
    subject: `Registration received: ${ev.title}`,
    html,
    text: [
      `Hi ${reg.name},`, '', `Thank you for registering for ${ev.title}! ${received}`, '',
      'Event details', ...rows.map(([k, v]) => `${k}: ${v}`), '',
      next, '', `Join the AWS SBG community on WhatsApp: ${MLSA_COMMUNITY}`, '', 'Best regards,', 'AWS SBG SZABIST Islamabad Team', '',
      `Contact us: ${links.map(([l, u]) => `${l} ${u}`).join(' | ')}`,
    ].join('\n'),
  };
}

/** Sent when an admin ticks Paid: the participant card, with the QR they show at the entrance. */
export function ticketEmail(reg, ev, { ticketId, url, attendeeCard = false }) {
  const rows = [
    ['Ticket ID', ticketId], ['Name', reg.name], ['Registration number', reg.universityId],
    ['Date', day(ev.date)], ['Time', timeRange(ev)], ['Venue', ev.venue],
  ];
  const qr = `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 12px;">
            <tr><td align="center" style="padding:18px;background:#f4f7fb;border-radius:12px;">
              <img src="cid:ticket-qr" width="200" height="200" alt="Your ticket QR code" style="display:block;width:200px;height:200px;background:#ffffff;border-radius:8px;">
              <p style="margin:10px 0 0;font-size:12px;font-weight:700;letter-spacing:.08em;color:#0f7a4f;">SHOW THIS AT THE ENTRANCE</p>
            </td></tr>
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px;">
            <tr><td style="padding:16px 18px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;">
              <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:#0b1b33;">Join our WhatsApp community (required)</p>
              <p style="margin:0 0 12px;font-size:14px;line-height:1.55;color:#2b3a55;">Joining this community is a requirement for all participants. Event updates and announcements are shared there.</p>
              <a href="${WHATSAPP_COMMUNITY}" style="display:inline-block;background:#25d366;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:10px 18px;border-radius:8px;">Join on WhatsApp</a>
            </td></tr>
          </table>`;
  return {
    subject: `Your ticket: ${ev.title}`,
    html: layout({
      preheader: `Payment confirmed. Here is your participant card for ${ev.title}.`,
      heading: 'Your participant card',
      paragraphs: [`Dear ${esc(reg.name)},`, `Your payment has been confirmed. Here is your participant card for <strong>${esc(ev.title)}</strong>. Show the QR code below at the entrance.`],
      extra: qr,
      rows,
      button: { href: url, label: 'Open printable ticket' },
      notes: [
        '<strong>At the entrance:</strong> show this QR code on your phone or printed, along with your student card. Each ticket is for one person.',
        '<strong>Bring your laptop</strong>, charged: it’s required, the sessions are hands-on.',
        ...(reg.szabistWifi === 'No' ? ['<strong>Connect your laptop to SZABIST internet</strong> before the event, so you’re online from the start.'] : []),
        ...(attendeeCard ? ['<strong>Your “I’m attending” card is attached</strong> as a PDF, with your name on it. Share it on LinkedIn or Instagram with #MLSASZABIST and #BuildItThenSellIt.'] : []),
        '<strong>Fees are non-refundable</strong>, including if you can’t attend.',
      ],
    }),
    text: [
      `Dear ${reg.name},`, '', `Your payment has been confirmed. Here is your participant card for ${ev.title}.`, '',
      ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '',
      `Your ticket and QR code: ${url}`, '',
      `Required: join the AWS SBG SZABIST WhatsApp community: ${WHATSAPP_COMMUNITY}`, '',
      'At the entrance: show the QR code on your phone or printed, along with your student card. Each ticket is for one person.',
      ...(attendeeCard ? ['Your "I\u2019m attending" card is attached as a PDF, with your name on it. Share it with #MLSASZABIST and #BuildItThenSellIt.'] : []),
      'Fees are non-refundable, including if you can\u2019t attend.', '', 'Questions? Just reply to this email.', 'AWS SBG SZABIST Islamabad',
    ].join('\n'),
  };
}
