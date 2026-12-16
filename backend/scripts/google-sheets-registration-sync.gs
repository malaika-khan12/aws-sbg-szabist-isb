const RESPONSE_TAB_ID = 1142632764;

// Bind to the response spreadsheet. Set REGISTRATION_SYNC_SECRET in Script
// Properties to the same value as GOOGLE_SHEETS_REGISTRATION_SECRET on the API.
// Add an installable spreadsheet "On form submit" trigger for syncRegistration.
function syncRegistration(event) {
  const sheet = event.range.getSheet();
  if (sheet.getSheetId() !== RESPONSE_TAB_ID) return;
  sendRegistration(sheet, event.range.getRow());
}

// Replay existing responses from the linked tab in submission order.
// Already imported registrations keep their original payment and seat status.
function backfillRegistrations() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()
    .find((tab) => tab.getSheetId() === RESPONSE_TAB_ID);
  if (!sheet) throw new Error('Registration response tab could not be found.');
  const lastRow = sheet.getLastRow();
  for (let row = 2; row <= lastRow; row++) {
    if (sheet.getRange(row, 1).getValue()) sendRegistration(sheet, row);
  }
}

function sendRegistration(sheet, row) {
  const secret = PropertiesService.getScriptProperties().getProperty('REGISTRATION_SYNC_SECRET');
  if (!secret) throw new Error('Set REGISTRATION_SYNC_SECRET in Script Properties.');
  const width = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, width).getDisplayValues()[0];
  const cells = sheet.getRange(row, 1, 1, width);
  const values = cells.getDisplayValues()[0];
  const field = (name) => {
    const index = headers.findIndex((heading) => heading.trim() === name);
    if (index < 0) throw new Error(`Missing response column: ${name}`);
    return values[index].trim();
  };
  const timestampColumn = headers.findIndex((heading) => heading.trim() === 'Timestamp');
  const timestamp = cells.getValues()[0][timestampColumn];
  if (!(timestamp instanceof Date)) throw new Error(`Invalid timestamp at row ${row}.`);

  const response = UrlFetchApp.fetch('https://mlsa-szabist-api.vercel.app/api/integrations/google-sheets/registrations', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: `Bearer ${secret}` },
    followRedirects: false,
    muteHttpExceptions: true,
    payload: JSON.stringify({
      name: field('Full Name'),
      email: field('Email'),
      universityId: field('Student ID'),
      semester: (() => { try { return field('Semester'); } catch (e) { return field('Semester/Year'); } })(), // the form question was renamed from "Semester/Year"
      phone: field('Phone No.'),
      bringingLaptop: field('Will you be bringing a Laptop?'),
      submittedAt: timestamp.toISOString(),
    }),
  });
  const status = response.getResponseCode();
  if (status !== 200 && status !== 201) {
    throw new Error(`Registration sync failed at row ${row} (HTTP ${status}).`);
  }
}
