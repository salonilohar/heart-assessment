/**
 * Code.gs
 * -----------------------------------------------------------------------
 * THIS FILE REFLECTS WHAT IS ACTUALLY DEPLOYED in Apps Script (kept here
 * for reference / redeployment if needed). If you ever need to recreate
 * the deployment from scratch, paste this whole file in.
 *
 * WHAT THIS DOES:
 *   Receives a POST request containing one test-taker's results (as JSON)
 *   and appends it as a new row in a sheet named "Responses" (created
 *   automatically if it doesn't exist yet).
 *
 * TO ADD/REMOVE COLUMNS:
 *   1. Edit the HEADERS array below.
 *   2. Edit the matching `flatRow` object in js/sheets-submit.js so the
 *      field names sent from the frontend match these header names exactly.
 *   3. Redeploy (Deploy -> Manage deployments -> Edit -> New version -> Deploy).
 * -----------------------------------------------------------------------
 */

const SHEET_NAME = 'Responses';
const HEADERS = ['timestamp', 'name', 'email', 'composite', 'H', 'E', 'A', 'R', 'T', 'flaggedPairs', 'answersJson'];

function doPost(e) {
  const sheet = getOrCreateSheet_();
  const data = JSON.parse(e.postData.contents);
  const row = HEADERS.map((h) => data[h] ?? '');
  sheet.appendRow(row);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Optional: lets you visit the deployed URL directly in a browser to
 * confirm it's live, instead of seeing a confusing "function not found"
 * error. Not required for the app to work, but recommended — add this
 * and redeploy if you want a friendlier health-check page.
 */
function doGet(e) {
  return ContentService.createTextOutput('HEART Assessment endpoint is live. This URL only accepts POST requests from the assessment app.');
}
