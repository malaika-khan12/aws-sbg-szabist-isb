import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { CARD, FONT_NAME, FONT_TEXT } from './attendeeCardArt.js';
import { deptName } from './registrations.js';

/**
 * The personalised "I'm attending" card, as a one-page PDF attached to the ticket email.
 * The background is the Canva design (services/attendeeCardArt.js, built by scripts/build-attendee-card.mjs);
 * the participant's name and department are drawn on top as real text, so they stay sharp at any zoom.
 */

// Events that send this card with their tickets
const CARD_EVENTS = new Set([]); // add the slugs of events that should offer an attendee card
export const hasAttendeeCard = (ev) => Boolean(ev?.slug && CARD_EVENTS.has(ev.slug));

const DEPARTMENTS = { CS: 'Computer Science', SE: 'Software Engineering', AI: 'Artificial Intelligence' };
const departmentLine = (d) => DEPARTMENTS[deptName(d)] || '';

// Positions on the 1080 x 1080 card (y measured from the top), taken from the design
const SIZE = 1080;
const LEFT = 317; // text column, beside the round avatar
const RIGHT = 1000; // inside edge of the panel
const NAME = { baseline: 673, size: 46, min: 20, color: rgb(1, 1, 1) };
const LINES = { baselines: [733, 765], size: 22, color: rgb(0x9f / 255, 0xb3 / 255, 0xd9 / 255) };

let cache;
async function background(pdf) {
  if (CARD.kind === 'pdf') {
    const [page] = await pdf.embedPdf(Buffer.from(CARD.data, 'base64'), [0]);
    return page;
  }
  cache ??= Buffer.from(CARD.data, 'base64');
  return pdf.embedPng(cache);
}

/** The card for one registration ({ name, department }), as PDF bytes (a Buffer). */
export async function attendeeCardPdf(reg) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`I'm attending: ${reg.name}`);
  pdf.setAuthor('AWS SBG SZABIST');
  const page = pdf.addPage([SIZE, SIZE]);
  const bg = await background(pdf);
  if (CARD.kind === 'pdf') page.drawPage(bg, { x: 0, y: 0, width: SIZE, height: SIZE });
  else page.drawImage(bg, { x: 0, y: 0, width: SIZE, height: SIZE });

  const nameFont = await pdf.embedFont(Buffer.from(FONT_NAME, 'base64'), { subset: true });
  const textFont = await pdf.embedFont(Buffer.from(FONT_TEXT, 'base64'), { subset: true });

  // The name in capitals, as in the design; a long name gets smaller until it fits the panel
  const name = String(reg.name || '').replace(/\s+/g, ' ').trim().toUpperCase();
  const room = RIGHT - LEFT;
  let size = NAME.size;
  while (size > NAME.min && nameFont.widthOfTextAtSize(name, size) > room) size -= 1;
  page.drawText(name, { x: LEFT, y: SIZE - NAME.baseline, size, font: nameFont, color: NAME.color });

  // Department, then the campus (just the campus when the department is "Other")
  const lines = [departmentLine(reg.department), 'SZABIST, Islamabad'].filter(Boolean);
  lines.forEach((text, i) => page.drawText(text, { x: LEFT, y: SIZE - LINES.baselines[i], size: LINES.size, font: textFont, color: LINES.color }));

  return Buffer.from(await pdf.save());
}

/** A file name like "im-attending-ayesha-khan.pdf". */
export const attendeeCardFilename = (reg) => `im-attending-${String(reg.name || 'card').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card'}.pdf`;
