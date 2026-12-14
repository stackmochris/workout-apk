/**
 * Workout Export receiver.
 *
 * Deploy this as a web app (execute as: Me, access: Anyone) and paste the
 * /exec URL plus SECRET into the workout app's Settings. The app then POSTs
 * the full Sessions and Body tables here and this script, running as you,
 * writes them into the spreadsheet below. No Google sign-in popup in the app.
 *
 * Setup: see README.md in this folder.
 */

// 1. Set this to a long random string of your own. Never commit the real one.
var SECRET = 'CHANGE_ME';

// 2. The spreadsheet to write. Defaults to Evie's Workout Export sheet.
var SPREADSHEET_ID = '1krFg3QzANKcy9p2dfA-HtVmnkefrFEUbbiF1O5p_I-w';

var SESSIONS_TAB = 'Sessions';
var BODY_TAB = 'Body';
var SESSIONS_COLUMNS = 24;
var BODY_COLUMNS = 9;

/** Health check. Reveals nothing and needs no secret. */
function doGet() {
  return json_({ ok: true });
}

/**
 * Body is JSON sent as text/plain (a CORS simple request, so the browser
 * sends no preflight Apps Script cannot answer):
 *   { secret: string, sessions: rows[][], body: rows[][] }
 * Rows include the header row and replace each tab's contents.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var payload = parsePayload_(e);
    if (!payload) return json_({ ok: false, error: 'bad-request' });
    if (SECRET === 'CHANGE_ME' || !SECRET) return json_({ ok: false, error: 'secret-not-set' });
    if (payload.secret !== SECRET) return json_({ ok: false, error: 'bad-secret' });

    var sessions = normalizeRows_(payload.sessions, SESSIONS_COLUMNS);
    var body = normalizeRows_(payload.body, BODY_COLUMNS);
    if (!sessions || !body) return json_({ ok: false, error: 'bad-rows' });

    var book = SpreadsheetApp.openById(SPREADSHEET_ID);
    replaceTab_(book, SESSIONS_TAB, sessions);
    replaceTab_(book, BODY_TAB, body);
    SpreadsheetApp.flush();

    return json_({
      ok: true,
      sessions: Math.max(sessions.length - 1, 0),
      body: Math.max(body.length - 1, 0),
    });
  } catch (err) {
    return json_({ ok: false, error: 'write-failed' });
  } finally {
    lock.releaseLock();
  }
}

function parsePayload_(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return null;
    var payload = JSON.parse(e.postData.contents);
    return payload && typeof payload === 'object' ? payload : null;
  } catch (err) {
    return null;
  }
}

/**
 * Rows must be an array of arrays no wider than the tab. Short rows are
 * padded with blanks; anything else is rejected before the sheet is touched.
 * Cell values are kept as strings/numbers/booleans only.
 */
function normalizeRows_(rows, columns) {
  if (!Array.isArray(rows)) return null;
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!Array.isArray(row) || row.length > columns) return null;
    var clean = [];
    for (var j = 0; j < columns; j++) {
      var value = j < row.length ? row[j] : '';
      if (value === null || value === undefined) value = '';
      if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') return null;
      clean.push(value);
    }
    out.push(clean);
  }
  return out;
}

/** Replace a tab's contents, creating the tab and growing the grid if needed. */
function replaceTab_(book, title, rows) {
  var sheet = book.getSheetByName(title) || book.insertSheet(title);
  if (rows.length > sheet.getMaxRows()) {
    sheet.insertRowsAfter(sheet.getMaxRows(), rows.length - sheet.getMaxRows());
  }
  var columns = rows.length ? rows[0].length : 0;
  if (columns > sheet.getMaxColumns()) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), columns - sheet.getMaxColumns());
  }
  sheet.clearContents();
  if (rows.length && columns) {
    sheet.getRange(1, 1, rows.length, columns).setValues(rows);
  }
}

function json_(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
