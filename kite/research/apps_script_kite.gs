/**
 * HT-KITE-01 · Καταγραφή διαδικασίας προσομοίωσης χαρταετού
 * Google Apps Script (Web app). Δέχεται POST από kite/index.html και γράφει σε δύο φύλλα:
 *   events    — μία γραμμή ανά ενέργεια (φάση, απάντηση, έλεγχος, δοκιμή, κείμενο)
 *   snapshots — μία γραμμή ανά «Υποβολή για την έρευνα» (τελική εικόνα συμμετέχοντα)
 *   board     — αποτελέσματα για τον κοινό πίνακα (kite/live/), ανώνυμα, ανά συνεδρία
 *
 * Εγκατάσταση:
 * 1. Νέο Google Sheet (αποκλειστικά για αυτή την προσομοίωση) → Επεκτάσεις → Apps Script → επικολλήστε αυτό το αρχείο.
 * 2. Ανάπτυξη → Νέα ανάπτυξη → Τύπος: Web app · Εκτέλεση ως: Εγώ · Πρόσβαση: Οποιοσδήποτε.
 * 3. Αντιγράψτε το URL (/exec) στο CONFIG.research.endpoint μέσα στο kite/index.html.
 *
 * Σύνδεση με τα PRE/POST: η στήλη `code` χρησιμοποιεί την ίδια φόρμουλα κωδικού.
 */
const BOARD_COLS = ['received', 'session', 'sid', 'iv', 'crit', 'dir', 'levels', 'verdicts', 'ref'];
const EVENT_COLS = ['received', 'sid', 'code', 'group', 'seq', 'ts', 'phase', 'type', 'data', 'study', 'version'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const now = new Date();
    if (body.kind === 'events') {
      const sh = sheet_(ss, 'events', EVENT_COLS);
      const rows = (body.events || []).map(ev => EVENT_COLS.map(c =>
        c === 'received' ? now : c === 'study' ? body.study : c === 'version' ? body.version : (ev[c] === undefined ? '' : ev[c])));
      if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, EVENT_COLS.length).setValues(rows);
    } else if (body.kind === 'board') {
      const sh = sheet_(ss, 'board', BOARD_COLS);
      sh.appendRow([now, String(body.session || 'default'), String(body.sid || ''), body.iv || '', body.crit || '', body.dir || '',
        JSON.stringify(body.levels || {}), JSON.stringify(body.verdicts || {}), body.ref || '']);
    } else if (body.kind === 'snapshot') {
      const keys = ['received'].concat(Object.keys(body));
      const sh = sheet_(ss, 'snapshots', keys);
      let header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
      const missing = keys.filter(k => header.indexOf(k) < 0);
      if (missing.length) {
        sh.getRange(1, header.length + 1, 1, missing.length).setValues([missing]);
        header = header.concat(missing);
      }
      const row = header.map(h => h === 'received' ? now : (body[h] === undefined ? '' : body[h]));
      sh.appendRow(row);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Κοινός πίνακας: GET ?action=board&session=W1 → τα πιο πρόσφατα αποτελέσματα κάθε συσκευής σε αυτή τη συνεδρία.
 * Επιστρέφει μόνο ανώνυμους αριθμούς (όχι κωδικούς συμμετεχόντων, όχι κείμενα).
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'sessions') return json_(sessions_());
  if (p.action !== 'board') return json_({ ok: true, info: 'HT-KITE-01 endpoint' });
  const session = String(p.session || 'default');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('board');
  if (!sh || sh.getLastRow() < 2) return json_({ ok: true, session: session, rows: [] });
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, BOARD_COLS.length).getValues();
  const latest = {};
  vals.forEach(function (r, i) {
    if (String(r[1]) !== session) return;
    latest[r[2]] = { k: 'p' + i, received: r[0], iv: r[3], crit: r[4], dir: r[5], levels: safe_(r[6]), verdicts: safe_(r[7]), ref: r[8] };
  });
  const rows = Object.keys(latest).map(function (k, i) { const o = latest[k]; o.k = 'p' + (i + 1); return o; });
  return json_({ ok: true, session: session, rows: rows });
}
/** Λίστα πινάκων (συνεδριών): όνομα, πλήθος συσκευών, πρώτη και τελευταία αποστολή. */
function sessions_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('board');
  if (!sh || sh.getLastRow() < 2) return { ok: true, sessions: [] };
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  const m = {};
  vals.forEach(function (r) {
    const s = String(r[1]); const t = new Date(r[0]).getTime();
    if (!m[s]) m[s] = { session: s, devices: {}, first: t, last: t };
    m[s].devices[r[2]] = 1; m[s].first = Math.min(m[s].first, t); m[s].last = Math.max(m[s].last, t);
  });
  const out = Object.keys(m).map(function (k) { const o = m[k]; return { session: o.session, n: Object.keys(o.devices).length, first: new Date(o.first).toISOString(), last: new Date(o.last).toISOString() }; });
  out.sort(function (a, b) { return b.last < a.last ? -1 : 1; });
  return { ok: true, sessions: out };
}
function safe_(t) { try { return JSON.parse(t); } catch (err) { return {}; } }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function sheet_(ss, name, header) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    sh.setFrozenRows(1);
  }
  return sh;
}
