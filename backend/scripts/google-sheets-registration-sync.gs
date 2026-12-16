/**
 * Sends every new Google Form response to the website's API, so it shows up in the admin panel's Registrations page.
 * Paste this into the response spreadsheet: Extensions > Apps Script. Full steps are in docs/GOOGLE_SHEET_SETUP.md.
 *
 * Script Properties (Project Settings > Script properties):
 *   REGISTRATION_SYNC_URL     e.g. https://your-api.example.com/api/integrations/google-sheets/registrations
 *   REGISTRATION_SYNC_SECRET  the same value as GOOGLE_SHEETS_REGISTRATION_SECRET in the API's .env
 *
 * Trigger: Triggers (clock icon) > Add trigger > syncRegistration > From spreadsheet > On form submit.
 * Columns are found by their heading, so the form's questions can be worded in your own way (see COLUMNS below).
 */
const RESPONSE_TAB_ID = 19949692; // the "gid" in the sheet's address: the tab that holds the form responses

// For each value we send: the words to look for in a column heading (case ignored). The first match wins.
const COLUMNS = {
  timestamp: ['timestamp'],
  name: ['full name', 'your name', 'name'],
  email: ['email'],
  universityId: ['student id', 'registration', 'roll', 'sap', 'enrol', 'university id', 'id'],
  semester: ['semester', 'year'],
  phone: ['phone', 'whatsapp', 'contact', 'mobile'],
  department: ['department', 'program', 'degree', 'major'],
  bringingLaptop: ['laptop'],
};

function syncRegistration(event) {
  const sheet = event.range.getSheet();
  if (sheet.getSheetId() !== RESPONSE_TAB_ID) return;
  sendRegistration(sheet, event.range.getRow());
}

// Run once by hand to send the responses that are already in the sheet. Rows already imported are left as they are.
function backfillRegistrations() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets().find((tab) => tab.getSheetId() === RESPONSE_TAB_ID);
  if (!sheet) throw new Error('The response tab was not found. Check RESPONSE_TAB_ID.');
  const lastRow = sheet.getLastRow();
  for (let row = 2; row <= lastRow; row++) {
    if (sheet.getRange(row, 1).getValue()) sendRegistration(sheet, row);
  }
}

function sendRegistration(sheet, row) {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('REGISTRATION_SYNC_SECRET');
  const url = props.getProperty('REGISTRATION_SYNC_URL');
  if (!secret || !url) throw new Error('Set REGISTRATION_SYNC_URL and REGISTRATION_SYNC_SECRET in Script Properties.');

  const width = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, width).getDisplayValues()[0].map((h) => h.trim().toLowerCase());
  const cells = sheet.getRange(row, 1, 1, width);
  const values = cells.getDisplayValues()[0];
  const find = (words) => { for (const w of words) { const i = headers.findIndex((h) => h.includes(w)); if (i >= 0) return i; } return -1; };
  const text = (key) => { const i = find(COLUMNS[key]); return i < 0 ? '' : String(values[i]).trim(); };

  const tsIndex = find(COLUMNS.timestamp);
  const timestamp = tsIndex < 0 ? null : cells.getValues()[0][tsIndex];
  if (!(timestamp instanceof Date)) throw new Error('Row ' + row + ': no valid Timestamp column.');

  const body = {
    name: text('name'), email: text('email'), universityId: text('universityId'), semester: text('semester'),
    phone: text('phone'), department: text('department'), submittedAt: timestamp.toISOString(),
  };
  const laptop = text('bringingLaptop');
  if (laptop) body.bringingLaptop = laptop;

  const response = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + secret },
    followRedirects: false, muteHttpExceptions: true, payload: JSON.stringify(body),
  });
  const status = response.getResponseCode();
  if (status !== 200 && status !== 201) throw new Error('Sync failed at row ' + row + ' (HTTP ' + status + ').');
}
