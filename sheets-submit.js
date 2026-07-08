/**
 * sheets-submit.js
 * -----------------------------------------------------------------------
 * Sends the finished assessment result to a Google Sheet via a Google
 * Apps Script Web App URL, acting as your free "database."
 *
 * SETUP (one-time, no coding required beyond pasting a script):
 *   1. Create a new Google Sheet.
 *   2. In it, go to Extensions -> Apps Script.
 *   3. Delete the default code and paste in the contents of
 *      apps-script/Code.gs (in this project).
 *   4. Click Deploy -> New deployment -> select type "Web app".
 *      - Execute as: Me
 *      - Who has access: Anyone
 *   5. Click Deploy, authorize the permissions Google asks for, and copy
 *      the Web App URL it gives you (ends in /exec).
 *   6. Paste that URL into APPS_SCRIPT_URL below, replacing the placeholder.
 *
 * TO CHANGE WHAT DATA IS SENT: edit the `payload` object in submitToSheet()
 * below. To change what columns appear in the Sheet, edit apps-script/Code.gs.
 * -----------------------------------------------------------------------
 */

const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyDewOy-TXNuv7P7IPv7pZE_3ko26tKl3kl4rpp6RsLRjh3qIPgxXJfEv9klAB9gDX7/exec';

window.submitToSheet = async function(payload, report) {
  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.startsWith('PASTE_')) {
    console.warn('[HEART] Google Sheets URL not configured yet — skipping data submission. See js/sheets-submit.js for setup instructions.');
    return;
  }

  // NOTE: field names below must exactly match the HEADERS array in your
  // Apps Script's Code.gs. Current deployed schema:
  // ['timestamp','name','email','composite','H','E','A','R','T','flaggedPairs','answersJson']
  const flatRow = {
    timestamp: payload.submittedAt,
    name: payload.taker.name,
    email: payload.taker.email,
    composite: report.composite.score,
    H: payload.result.sectionStandardized.H,
    E: payload.result.sectionStandardized.E,
    A: payload.result.sectionStandardized.A,
    R: payload.result.sectionStandardized.R,
    T: payload.result.sectionStandardized.T,
    flaggedPairs: report.validity.flaggedCount,
    answersJson: JSON.stringify(payload.answers)
  };

  try {
    // Apps Script web apps require 'text/plain' or no-cors form submission
    // to avoid CORS preflight issues; we use text/plain and parse JSON server-side.
    await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors', // Apps Script doesn't return readable CORS headers; this is expected
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(flatRow)
    });
    console.log('[HEART] Result submitted to Google Sheet.');
  } catch (err) {
    console.error('[HEART] Failed to submit result to Google Sheet:', err);
    // We deliberately do not show this error to the test-taker — their
    // report is already rendered and complete regardless of this call.
  }
};
