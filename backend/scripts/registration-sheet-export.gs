/**
 * Website registrations -> this Google Sheet, one tab per event, kept up to date automatically.
 * The website sends each sign-up and every change (payment, ticket email, check-in, deletion) here.
 *
 * Setup, once, in the Google Sheet you want filled:
 *  1. Extensions > Apps Script. Replace everything in Code.gs with this file. Save.
 *  2. Project Settings (gear icon) > Script properties > Add script property:
 *       EXPORT_SECRET = the same value as SHEET_EXPORT_SECRET on the website's server.
 *  3. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy and allow access.
 *  4. Copy the Web app URL (ends in /exec). It goes into SHEET_EXPORT_URL on the website's server.
 * After a later edit to this script: Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy,
 * so the same URL keeps working.
 *
 * "Anyone" can reach the URL, but every request must carry EXPORT_SECRET or it is refused.
 * Columns can be widened, coloured or frozen freely. Keep the header row and the first column (the website's
 * registration ID, used to find each person's row) as they are; extra columns added to the right are left alone.
 */
const COLUMNS = [
  ['id', 'Registration ID'],
  ['registeredAt', 'Registered at'],
  ['name', 'Name'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['registrationNumber', 'Registration number'],
  ['department', 'Department'],
  ['semester', 'Semester'],
  ['skillLevel', 'Skill level'],
  ['laptop', 'Bringing a laptop'],
  ['szabistWifi', 'Laptop on SZABIST internet'],
  ['feeDue', 'Fee due'],
  ['receipt', 'Receipt'],
  ['payment', 'Payment'],
  ['confirmationEmail', 'Confirmation email sent'],
  ['ticketEmailed', 'Ticket emailed'],
  ['ticketId', 'Ticket ID'],
  ['checkedIn', 'Checked in'],
  ['emailProblem', 'Email problem'],
];
const DATE_KEYS = ['registeredAt', 'confirmationEmail', 'ticketEmailed', 'checkedIn'];

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const secret = PropertiesService.getScriptProperties().getProperty('EXPORT_SECRET');
    if (!secret) return reply({ ok: false, error: 'EXPORT_SECRET is not set in Script properties' });
    if (body.secret !== secret) return reply({ ok: false, error: 'Wrong secret' });
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const lock = LockService.getScriptLock();
    lock.waitLock(25000); // two sign-ups at once must not write the same row
    try {
      if (body.action === 'delete') rows.forEach(removeRow);
      else upsertRows(rows);
    } finally {
      lock.releaseLock();
    }
    return reply({ ok: true, count: rows.length });
  } catch (err) {
    return reply({ ok: false, error: String((err && err.message) || err) });
  }
}

/** Opening the web app URL in a browser just says it's running. */
function doGet() {
  return reply({ ok: true, info: 'AWS SBG registration export is running. The website posts to this address.' });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** A tab name from the event title: characters sheets dislike become spaces, at most 95 characters. */
function tabName(eventTitle) {
  return String(eventTitle || '').replace(/[\[\]\*\?\/\\:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 95) || 'Registrations';
}

/** The event's tab, created with a header row the first time. */
function tabFor(eventTitle) {
  const name = tabName(eventTitle);
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name);
    sheet.setFrozenRows(1);
    sheet.hideColumns(1); // the registration ID is for matching rows, not for reading
  }
  // Rewritten every time, so a column added to this script later lines up with its heading
  sheet.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS.map((c) => c[1])]).setFontWeight('bold');
  return sheet;
}

function cellValue(key, value) {
  if (value === undefined || value === null) return '';
  if (DATE_KEYS.indexOf(key) >= 0 && value) return new Date(value); // real dates: sortable, shown in the sheet's time zone
  if (key === 'phone' || key === 'registrationNumber') return "'" + value; // keep +92 and leading zeros as typed
  return value;
}

function upsertRows(rows) {
  const byEvent = {};
  rows.forEach((r) => { (byEvent[r.event] = byEvent[r.event] || []).push(r); });
  Object.keys(byEvent).forEach((title) => {
    const sheet = tabFor(title);
    const last = sheet.getLastRow();
    const ids = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getValues().map((v) => String(v[0])) : [];
    const appended = [];
    byEvent[title].forEach((r) => {
      const values = [COLUMNS.map((c) => cellValue(c[0], r[c[0]]))];
      const at = ids.indexOf(String(r.id));
      if (at >= 0) sheet.getRange(at + 2, 1, 1, COLUMNS.length).setValues(values);
      else { appended.push(values[0]); ids.push(String(r.id)); }
    });
    if (appended.length) sheet.getRange(sheet.getLastRow() + 1, 1, appended.length, COLUMNS.length).setValues(appended);
    DATE_KEYS.forEach((key) => {
      const col = COLUMNS.findIndex((c) => c[0] === key) + 1;
      if (sheet.getLastRow() > 1) sheet.getRange(2, col, sheet.getLastRow() - 1, 1).setNumberFormat('d mmm yyyy, h:mm am/pm');
    });
  });
}

function removeRow(r) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName(r.event));
  if (!sheet || sheet.getLastRow() < 2) return;
  const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues().map((v) => String(v[0]));
  const at = ids.indexOf(String(r.id));
  if (at >= 0) sheet.deleteRow(at + 2);
}
