# Connecting Google Form sheets to the website

There are two separate sheets you may connect:

1. **Team sign-up form -> Team section** (the first part below). Built and running.
2. **Event registration form -> admin Registrations page** (the second part).

## 1. Team sign-up form -> Team section

The API reads the form's response sheet as CSV when it starts and then every 5 minutes. Each person becomes a member on the public
**Team** page, in the team they chose, with their position, LinkedIn and GitHub links.

**Set it up**
1. Share the response sheet as **Anyone with the link: Viewer**.
2. In the API's environment set `GOOGLE_SHEET_TEAM_CSV_URL` to
   `https://docs.google.com/spreadsheets/d/<SHEET_ID>/export?format=csv&gid=<TAB_ID>`.
   (Your local `backend/.env` already has it.) Optional: `TEAM_SYNC_MINUTES` (default 5) and `TEAM_SYNC_AUTO_PUBLISH` (default `true`; set `false` to
   add new people hidden, so an executive switches them on in the admin Team page).
3. Restart the API. The Team page fills within a minute of start-up, and a new form response appears within 5 minutes.

**Rules**
- Columns are found by heading: `Full Name`, `Team Name`, `Position / Designation`, `LinkedIn`, `GitHub`, `Photograph`, `Timestamp`.
- The team comes from the "Team Name" answer (words like Tech, Media, Events, Operations, Outreach all work); if that doesn't match, the position is tried; otherwise the person goes to Operations.
- A person who fills the form again is updated, but only when the new response is newer than the last edit made in the admin panel, so an executive's changes are never overwritten.
- A member an executive deletes in the admin panel is not added again.
- Pausing the sheet sync in the admin Settings pauses this too.

**Photos.** The form stores photos in Google Drive, and by default only the form's owner can open them. For everyone else the site shows the person's initials.
To show the photos, open Drive, find the folder named like the form with "(File responses)" in it, and set it to **Anyone with the link: Viewer**.
Photos can also be uploaded in the admin Team page, and those are never replaced by the form.

## 2. Event registration form -> Registrations page

Every new form response is sent to the API and appears on the admin panel's **Registrations** page.
Registrations hold names, emails and phone numbers, so they are shown to executives in the admin panel only, never on the public site.

## How it works

Google Sheet (form responses) -> Apps Script "On form submit" -> your API -> MongoDB -> admin panel.

Google's servers send the data, so the **API must be on the internet** (deployed). A backend running only on your own computer
(`localhost`) cannot receive it.

## Steps

1. **Deploy the backend** (for example on Render or Railway) with the same environment variables as `backend/.env`.
2. **Create the event** in the admin panel (Events > New). The form belongs to this event.
   Open it and copy the last part of the address: `/admin/events/<this-id>`.
3. In the API's environment, set:
   - `GOOGLE_SHEETS_REGISTRATION_EVENT_ID` = the event id from step 2
   - `GOOGLE_SHEETS_REGISTRATION_SECRET` = a long random text (already generated in your local `backend/.env`)
4. Open the response sheet > **Extensions > Apps Script**. Delete the sample code and paste in
   `backend/scripts/google-sheets-registration-sync.gs`.
5. In the script, **Project Settings > Script properties**, add:
   - `REGISTRATION_SYNC_URL` = `https://<your-api>/api/integrations/google-sheets/registrations`
   - `REGISTRATION_SYNC_SECRET` = the same value as `GOOGLE_SHEETS_REGISTRATION_SECRET`
6. **Triggers** (clock icon) > Add trigger: function `syncRegistration`, event source *From spreadsheet*, event type *On form submit*.
   Approve the permissions when Google asks.
7. To bring in responses that are already in the sheet, run `backfillRegistrations` once from the Apps Script editor.

## Column headings

The script finds columns by their heading, ignoring case. It looks for:

| Value | Heading contains (first match wins) |
|---|---|
| Time | `timestamp` (added by Google Forms) |
| Name | `full name`, `your name`, `name` |
| Email | `email` |
| Student ID | `student id`, `registration`, `roll`, `sap`, `enrol`, `university id`, `id` |
| Semester | `semester`, `year` |
| Phone | `phone`, `whatsapp`, `contact`, `mobile` |
| Department | `department`, `program`, `degree`, `major` |
| Laptop | `laptop` |

If your form words a question differently, change the `COLUMNS` list at the top of the script.
A row with no name is skipped. The same student (same Student ID) filling the form twice keeps one registration.

## Pausing

On the admin **Registrations** page you can pause the sync. The sheet keeps working, but nothing is imported until you resume.
