// Code-chat.gs : GROUP CHAT (one public room). In the Apps Script editor: "+" next to Files > Script > name it Code-chat > paste this whole file. (Keep Code.gs as it is, with the 5 small chat lines already in the code.gs I gave you.)
// Tabs made automatically: "GroupChat" (messages: t, id, name, text, mid, dev, file) and "GroupChatFiles" (every file ever sent, for the Media tab).
// Anyone may write; no spam limits on purpose. A student ID is optional for text (with an ID the name shows, without it "Guest ABCD"). SENDING FILES NEEDS AN ID (set GC_FILES_NEED_ID = false to allow guests too).
// An ID that has a password needs the login token, so nobody can write or send files as it. An ID without a password can be typed by anyone (same as the rest of the site).
// Files go to the Drive folder "Group chat files" (made automatically, in the Drive of the account that runs this script).
var GC_SHEET = "GroupChat", GC_FILES = "GroupChatFiles", GC_REACTS = "GroupChatReacts", GC_EMOJI = ["\u2764\uFE0F", "\uD83D\uDE02", "\uD83D\uDE2E", "\uD83D\uDE22", "\uD83D\uDC4D", "\uD83D\uDD25", "\uD83E\uDD70", "\uD83C\uDF89"], GC_KEEP = 5000, GC_MAX_TEXT = 4000;
var GC_FILE_MAX = 10 * 1024 * 1024, GC_FILES_KEEP = 1000, GC_FILES_NEED_ID = true, GC_FOLDER = "Group chat files";
var GC_FOLDER_ID = "1aafiw5a4TxTxxwOQPrD8Z1x_rVB-MfGb";   // files are saved INSIDE this Drive folder (My_Website > Group-chat). The account that runs this script needs edit access to it.
var GC_BLOCK = /\.(exe|msi|bat|cmd|scr|com|vbs|ps1|apk|jar|dll|pif|lnk)$/i;   // programs that run on a computer are not allowed; code files (.lua .py .cpp ...) are fine

function gcSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(GC_SHEET);
  if (!sh) {
    sh = ss.insertSheet(GC_SHEET);
    sh.appendRow(["t", "id", "name", "text", "mid", "dev", "file"]);
    sh.getRange("B:G").setNumberFormat("@");   // text only: a message starting with "=" can never run as a formula
  }
  return sh;
}
function gcFilesSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(GC_FILES);
  if (!sh) {
    sh = ss.insertSheet(GC_FILES);
    sh.appendRow(["t", "name", "reg", "fn", "fid", "mime", "size", "pub", "mid", "dev"]);
    sh.getRange("B:J").setNumberFormat("@");
  }
  return sh;
}
function gcFolder_() {
  if (GC_FOLDER_ID) { try { return DriveApp.getFolderById(GC_FOLDER_ID); } catch (e) {} }   // if this fails the folder is not shared with the script's account: then a new folder is made in the root
  var props = PropertiesService.getScriptProperties(), id = props.getProperty("GC_FOLDER_ID");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder(GC_FOLDER); props.setProperty("GC_FOLDER_ID", f.getId()); return f;
}
function gcLast_() {
  var cache = CacheService.getScriptCache(), v = Number(cache.get("gclast")) || 0;
  if (v) return v;
  var sh = gcSheet_(), n = sh.getLastRow();
  v = n >= 2 ? Number(sh.getRange(n, 1).getValue()) || 0 : 0;
  if (v) cache.put("gclast", String(v), 21600);
  return v;
}
function gcKey_(id, dev) {   // a short code per person (not the ID itself): the site uses it to give everybody their own avatar
  if (!id) return "g" + String(dev).slice(0, 8);
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, "gc:" + id)).slice(0, 8);
}
// GET ?gcav=MID -> the profile picture of the person who wrote that message (the ID itself is never sent)
function gcAv_(p) {
  var mid = String(p.gcav || ""), sh = gcSheet_(), n = sh.getLastRow(); if (n < 2 || !mid) return { ok: false };
  var v = sh.getRange(2, 2, n - 1, 4).getValues();
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][3]) === mid) { var id = String(v[i][0]); return id ? getPhoto_(id) : { ok: false }; }
  return { ok: false };
}
function gcFileOf_(s) { if (!s) return null; try { var f = JSON.parse(s); return f && f.fid ? f : null; } catch (e) { return null; } }

// GET ?gchat=1&since=T  -> only messages newer than T. No since: the latest 40. &before=T&limit=N: older ones. Answers from the cache when nothing is new (no sheet read).
function gcGet_(p) {   // the group chat, plus (when p.id is given) that person's new private messages in "d"
  var r = gcGetG_(p); r.rv = gcRv_(); if (p.id) { r.d = dmGet_(p); if (okId_(p.id)) r.me = gcKey_(String(p.id), ""); } return r;
}
function gcGetG_(p) {
  var since = Number(p.since) || 0, before = Number(p.before) || 0, limit = Math.min(Math.max(Number(p.limit) || 40, 1), 100);
  var last = gcLast_();
  if (since && !before && last <= since) return { ok: true, m: [], t: last };
  var sh = gcSheet_(), n = sh.getLastRow(); if (n < 2) return { ok: true, m: [], t: 0 };
  var from = before ? 2 : Math.max(2, n - (since ? 149 : limit - 1));
  var rows = sh.getRange(from, 1, n - from + 1, 7).getValues(), out = [];
  for (var i = 0; i < rows.length; i++) {
    var t = Number(rows[i][0]); if (!t) continue;
    if (since && t <= since) continue;
    if (before && t >= before) continue;
    var m = { t: t, name: String(rows[i][2]), reg: String(rows[i][1]) ? 1 : 0, text: String(rows[i][3]), mid: String(rows[i][4]), k: gcKey_(String(rows[i][1]), String(rows[i][5])) };
    var f = gcFileOf_(rows[i][6]); if (f) m.f = f;
    out.push(m);
  }
  var more = false;
  if (before && out.length > limit) { out = out.slice(out.length - limit); more = true; }
  else if (!before && !since) more = from > 2;
  return { ok: true, m: out.slice(-100), t: last || (out.length ? out[out.length - 1].t : 0), more: more };
}
function gcAppend_(id, name, text, dev, f) {   // inside the lock
  var t = Date.now(), last = gcLast_(); if (t <= last) t = last + 1;
  var mid = Utilities.getUuid().slice(0, 8), sh = gcSheet_();
  sh.appendRow([t, id, name, text, mid, dev, f ? JSON.stringify(f) : ""]);
  var rows = sh.getLastRow(); if (rows > GC_KEEP + 101) { sh.deleteRows(2, rows - GC_KEEP - 1); gcReactSweep_(); }   // old messages left: their reactions go too
  CacheService.getScriptCache().put("gclast", String(t), 21600);
  var m = { t: t, name: name, reg: id ? 1 : 0, text: text, mid: mid, k: gcKey_(id, dev) }; if (f) m.f = f;
  return m;
}
function gcWho_(b, needId) {   // -> { id, name, dev } or { error }
  var dev = String(b.dev || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 24);
  if (dev.length < 8) return { error: "dev" };
  var id = String(b.id || ""), name;
  if (id) {
    if (!okId_(id)) return { error: "id" };
    if (!tokOk_(id, b.tok)) return { error: "auth" };
    var n = getName_(id); name = n && n.ok ? n.name : id;
  } else { if (needId) return { error: "needid" }; name = "Guest " + dev.slice(0, 4).toUpperCase(); }
  return { id: id, name: name, dev: dev };
}
function gcSend_(b) {   // called inside doPost while the lock is held
  var text = String(b.text == null ? "" : b.text).replace(/^\s+|\s+$/g, "").slice(0, GC_MAX_TEXT);
  if (!text) return { ok: false, error: "empty" };
  var w = gcWho_(b, false); if (w.error) return { ok: false, error: w.error };
  return { ok: true, m: gcAppend_(w.id, w.name, text, w.dev, null) };
}
// POST {action:"gchat_file", id, tok, dev, name, mime, data(base64)}  -> saved in Drive, shown in the chat and in the Media tab. Runs BEFORE the script lock (the upload can be slow); only the sheet writes take the lock.
function gcFile_(b) {
  var w = gcWho_(b, GC_FILES_NEED_ID || !!b.to); if (w.error) return { ok: false, error: w.error };
  var to = String(b.to || ""); if (to && (!okId_(to) || to === w.id)) return { ok: false, error: "to" };
  var data = String(b.data || ""); if (!data) return { ok: false, error: "empty" };
  if (data.length > GC_FILE_MAX * 1.4) return { ok: false, error: "big" };
  var fn = String(b.name || "file").replace(/[\\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 100) || "file";
  if (GC_BLOCK.test(fn)) return { ok: false, error: "type" };
  var mime = String(b.mime || "application/octet-stream").slice(0, 100), bytes;
  try { bytes = Utilities.base64Decode(data); } catch (e) { return { ok: false, error: "bad" }; }
  if (bytes.length > GC_FILE_MAX) return { ok: false, error: "big" };
  var file = gcFolder_().createFile(Utilities.newBlob(bytes, mime, fn)), pub = 0;
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); pub = 1; } catch (e) {}   // if the school blocks link sharing, the site loads the file through this script instead (slower)
  var f = { fid: file.getId(), fn: fn, mime: mime, size: bytes.length, pub: pub };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  if (to) { try { return { ok: true, m: dmAppend_(w.id, to, "", f) }; } finally { lock.releaseLock(); } }   // a private chat: its files live with its messages
  try {
    var m = gcAppend_(w.id, w.name, "", w.dev, f); gcFileRow_(m, f, w.dev);
  } finally { lock.releaseLock(); }
  return { ok: true, m: m };
}
// GET ?gcmedia=1&before=T&limit=N -> every file sent in the chat, newest first, with who sent it
function gcMedia_(p) {
  var before = Number(p.before) || 0, limit = Math.min(Math.max(Number(p.limit) || 60, 1), 200);
  var fs = gcFilesSheet_(), n = fs.getLastRow(); if (n < 2) return { ok: true, items: [], more: false };
  var rows = fs.getRange(2, 1, n - 1, 9).getValues(), out = [];
  for (var i = rows.length - 1; i >= 0 && out.length <= limit; i--) {
    var t = Number(rows[i][0]); if (!t || (before && t >= before)) continue;
    out.push({ t: t, name: String(rows[i][1]), reg: String(rows[i][2]) === "1" ? 1 : 0, mid: String(rows[i][8]), f: { fn: String(rows[i][3]), fid: String(rows[i][4]), mime: String(rows[i][5]), size: Number(rows[i][6]) || 0, pub: String(rows[i][7]) === "1" ? 1 : 0 } });
  }
  var more = out.length > limit; if (more) out.pop();
  return { ok: true, items: out, more: more };
}
// GET ?gcfile=FILEID -> the file as base64 (used only when Drive link sharing is blocked). Only files that were sent in the chat can be asked for.
function gcFileGet_(p) {
  var fid = String(p.gcfile || ""), fs = gcFilesSheet_(), n = fs.getLastRow(), found = false;
  if (n >= 2) { var ids = fs.getRange(2, 5, n - 1, 1).getValues(); for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === fid) { found = true; break; } }
  if (!found) { var ds = dmSheet_(), dn = ds.getLastRow(); if (dn >= 2) { var fl = ds.getRange(2, 8, dn - 1, 1).getValues(); for (var k = 0; k < fl.length; k++) if (String(fl[k][0]).indexOf(fid) >= 0) { found = true; break; } } }
  if (!found) return { ok: false };
  try { var blob = DriveApp.getFileById(fid).getBlob(); if (blob.getBytes().length > GC_FILE_MAX) return { ok: false }; return { ok: true, name: blob.getName(), mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) }; } catch (e) { return { ok: false }; }
}
function gcDel_(b) {   // the writer's own device, the writer's ID (any device), or the admin PIN. A message with a file takes the file with it.
  var mid = String(b.mid || ""), dev = String(b.dev || ""), admin = String(b.pin || "") === ADMIN_PIN, fid = "", ok = false;
  if (!mid) return { ok: false };
  var bid = String(b.id || ""), idOk = bid && okId_(bid) && tokOk_(bid, b.tok);
  var sh = gcSheet_(), n = sh.getLastRow();
  if (n >= 2) {
    var v = sh.getRange(2, 2, n - 1, 6).getValues();   // id, name, text, mid, dev, file
    for (var i = v.length - 1; i >= 0; i--) if (String(v[i][3]) === mid) {
      var mineByDev = dev && String(v[i][4]) === dev, mineById = idOk && String(v[i][0]) === bid;
      if (!admin && !mineByDev && !mineById) return { ok: false, error: "auth" };
      var f = gcFileOf_(v[i][5]); if (f) fid = f.fid;
      sh.deleteRow(i + 2); ok = true; break;
    }
  }
  if (!ok || fid) {
    var fs = gcFilesSheet_(), fnn = fs.getLastRow();
    if (fnn >= 2) {
      var w = fs.getRange(2, 1, fnn - 1, 10).getValues();
      for (var j = w.length - 1; j >= 0; j--) if (String(w[j][8]) === mid) {
        if (!ok && !admin && (!dev || String(w[j][9]) !== dev)) return { ok: false, error: "auth" };
        fid = fid || String(w[j][4]); fs.deleteRow(j + 2); ok = true; break;
      }
    }
  }
  if (fid) gcTrashFile_(fid, "");   // (not when a forwarded copy still shows the same file)
  if (ok) gcReactPurge_(mid);   // its reactions go too
  return ok ? { ok: true } : { ok: false, error: "notfound" };
}

// ================= PRIVATE CHATS (friend to friend) =================
// Sheet "DirectChat": t, from, to, fromName, toName, text, mid, file. Both people need an ID. No password is required, but without one anybody who types your ID can read your private chats: add a password to the ID to lock them.
// The site asks for new private messages inside the same request as the group chat (gcGet_ below returns them in "d"), so it costs no extra requests.
var DM_SHEET = "DirectChat", DM_KEEP = 5000;   // DM_KEEP = newest messages kept in EACH private conversation (every pair of people has its own 5000)
function dmSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(DM_SHEET);
  if (!sh) { sh = ss.insertSheet(DM_SHEET); sh.appendRow(["t", "from", "to", "fromName", "toName", "text", "mid", "file"]); sh.getRange("B:H").setNumberFormat("@"); }
  return sh;
}
function dmAuth_(id, tok) {   // "" = fine. An ID without a password needs nothing (so anybody typing that ID can read its private chats); an ID WITH a password needs its login.
  if (!okId_(id)) return "id";
  return tokOk_(id, tok) ? "" : "auth";
}
function dmLast_() {
  var cache = CacheService.getScriptCache(), v = Number(cache.get("dmlast")) || 0; if (v) return v;
  var sh = dmSheet_(), n = sh.getLastRow(); v = n >= 2 ? Number(sh.getRange(n, 1).getValue()) || 0 : 0;
  if (v) cache.put("dmlast", String(v), 21600); return v;
}
function dmMsg_(r, id) {   // one sheet row -> the message as the site wants it
  var f = String(r[1]), to = String(r[2]), o = f === id;
  var m = { t: Number(r[0]), peer: o ? to : f, name: String(o ? r[4] : r[3]), out: o ? 1 : 0, text: String(r[5]), mid: String(r[6]) }, ff = gcFileOf_(r[7]); if (ff) m.f = ff; return m;
}
function dmRows_(sh, idx) {   // idx = ascending sheet row numbers -> those rows (nearby rows are read together, so few reads)
  var out = [], i = 0;
  while (i < idx.length) {
    var a = idx[i], b = a, j = i + 1;
    while (j < idx.length && idx[j] - b <= 25) { b = idx[j]; j++; }
    var vals = sh.getRange(a, 1, b - a + 1, 8).getValues();
    for (var k = i; k < j; k++) out.push(vals[idx[k] - a]);
    i = j;
  }
  return out;
}
// First load (no dsince): NOT everything. Per friend: the newest message (for the list) + the messages not seen yet (p.dseen = {friendId: time last seen}, newest 100 each). Older messages come from dmThread_ when a chat is opened.
// Later polls (dsince): only messages newer than that, as before.
function dmGet_(p) {
  var id = String(p.id || ""), e = dmAuth_(id, p.tok); if (e) return { ok: false, error: e };
  var since = Number(p.dsince) || 0, last = dmLast_();
  var sv = dmSeenVer_(), ps = String(p.dsv || "") !== sv ? dmPeerSeen_(id) : null;   // friends' read marks, only when something changed since this page last asked
  if (since && last <= since) return { ok: true, m: [], t: last, sv: sv, pss: ps };
  var sh = dmSheet_(), n = sh.getLastRow(), ds = since ? null : dmSeenMerge_(dmSeenGet_(id), dmSeenParse_(p.dseen));   // first load: what this ID has read, from ANY of its devices (saved on the server) + what this device says
  if (n < 2) return { ok: true, m: [], t: 0, ds: ds, sv: sv, pss: ps };
  if (since) {
    var from = Math.max(2, n - 399), rows = sh.getRange(from, 1, n - from + 1, 8).getValues(), out = [];
    for (var i = 0; i < rows.length; i++) {
      var t = Number(rows[i][0]); if (!t || t <= since) continue;
      if (String(rows[i][1]) !== id && String(rows[i][2]) !== id) continue;
      out.push(dmMsg_(rows[i], id));
    }
    return { ok: true, m: out, t: last, sv: sv, pss: ps };
  }
  var seen = ds || {};
  var h = sh.getRange(2, 1, n - 1, 3).getValues(), lastIdx = {}, uns = {};   // only time, from, to are read here (cheap)
  for (var q = 0; q < h.length; q++) {
    var f = String(h[q][1]), to = String(h[q][2]); if (f !== id && to !== id) continue;
    var peer = f === id ? to : f; lastIdx[peer] = q + 2;
    if (f !== id && Number(h[q][0]) > (Number(seen[peer]) || 0)) (uns[peer] = uns[peer] || []).push(q + 2);
  }
  var peers = Object.keys(lastIdx).sort(function (a, b) { return lastIdx[b] - lastIdx[a]; }).slice(0, 50), need = {};
  peers.forEach(function (pe) { need[lastIdx[pe]] = 1; (uns[pe] || []).slice(-100).forEach(function (r) { need[r] = 1; }); });
  var idx = Object.keys(need).map(Number).sort(function (a, b) { return a - b; }).slice(-600);
  return { ok: true, m: dmRows_(sh, idx).map(function (r) { return dmMsg_(r, id); }), t: last, ds: ds, sv: sv, pss: ps };
}
// ---------- what each ID has already read (private chats + the group), saved per ID so it follows the person to every device ----------
// Tab made automatically: "DmSeen" (id, seen, updated). seen = {"friendId": time of the last message read, "g": the same for the group chat}. Only ever moves forward.
var DMSEEN_SHEET = "DmSeen";
function dmSeenSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(DMSEEN_SHEET);
  if (!sh) { sh = ss.insertSheet(DMSEEN_SHEET); sh.appendRow(["id", "seen", "updated"]); sh.getRange("A:A").setNumberFormat("@"); }
  return sh;
}
function dmSeenParse_(s) { try { return (typeof s === "string" ? JSON.parse(s || "{}") : s) || {}; } catch (x) { return {}; } }
function dmSeenMerge_(a, b) {   // the larger time for every key (friend IDs and "g")
  var o = {}; [a, b].forEach(function (m) { Object.keys(m || {}).forEach(function (k) { if (!/^(\d{8}|g)$/.test(k)) return; var v = Number(m[k]) || 0; if (v > (o[k] || 0)) o[k] = v; }); }); return o;
}
function dmSeenRow_(sh, id) { var n = sh.getLastRow(); if (n < 2) return 0; var ids = sh.getRange(2, 1, n - 1, 1).getValues(); for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2; return 0; }
function dmSeenGet_(id) {
  var cache = CacheService.getScriptCache(), c = cache.get("dmseen:" + id);
  if (c) { try { return JSON.parse(c) || {}; } catch (x) {} }
  var sh = dmSeenSheet_(), row = dmSeenRow_(sh, id), m = row ? dmSeenParse_(String(sh.getRange(row, 2).getValue())) : {};
  cache.put("dmseen:" + id, JSON.stringify(m), 21600); return m;
}
function dmSeenVer_() { return String(CacheService.getScriptCache().get("dmsv") || "0"); }
function dmPeerSeen_(me) {   // for each friend: how far THEY have read our private chat (their saved mark for my ID). Only marks about me are given out.
  var sh = dmSeenSheet_(), n = sh.getLastRow(), out = {}; if (n < 2) return out;
  var rows = sh.getRange(2, 1, n - 1, 2).getValues();
  for (var i = 0; i < rows.length; i++) { var f = String(rows[i][0]); if (f === me || !/^\d{8}$/.test(f)) continue; var v = Number(dmSeenParse_(String(rows[i][1]))[me]) || 0; if (v) out[f] = v; }
  return out;
}
// POST {action:"dm_seen", id, tok, seen: {friendId|"g": time}}   (inside the lock)
function dmSeen_(b) {
  var id = String(b.id || ""), e = dmAuth_(id, b.tok); if (e) return { ok: false, error: e };
  var m = dmSeenMerge_(dmSeenGet_(id), dmSeenParse_(b.seen)), sh = dmSeenSheet_(), row = dmSeenRow_(sh, id), js = JSON.stringify(m);
  if (row) sh.getRange(row, 2, 1, 2).setValues([[js, new Date()]]); else sh.appendRow([id, js, new Date()]);
  CacheService.getScriptCache().put("dmseen:" + id, js, 21600);
  CacheService.getScriptCache().put("dmsv", String(Date.now()), 21600);   // "somebody read something": the friends' pages ask for the new marks once
  return { ok: true, ds: m };
}
// GET ?dthread=FRIEND&id=&tok=&before=T&limit=N -> the newest N messages of ONE private chat (older than T when given). Called when a chat is opened and for "Earlier messages".
function dmThread_(p) {
  var id = String(p.id || ""), peer = String(p.dthread || ""), e = dmAuth_(id, p.tok); if (e) return { ok: false, error: e };
  if (!okId_(peer)) return { ok: false, error: "to" };
  var before = Number(p.before) || 0, limit = Math.min(Math.max(Number(p.limit) || 40, 1), 100);
  var sh = dmSheet_(), n = sh.getLastRow(); if (n < 2) return { ok: true, m: [], more: false };
  var h = sh.getRange(2, 1, n - 1, 3).getValues(), idx = [];
  for (var i = 0; i < h.length; i++) {
    var t = Number(h[i][0]); if (!t || (before && t >= before)) continue;
    var f = String(h[i][1]), to = String(h[i][2]);
    if ((f === id && to === peer) || (f === peer && to === id)) idx.push(i + 2);
  }
  var more = idx.length > limit; idx = idx.slice(-limit);
  return { ok: true, m: dmRows_(sh, idx).map(function (r) { return dmMsg_(r, id); }), more: more };
}
function dmAppend_(id, to, text, f) {   // inside the lock
  var a = getName_(id), c = getName_(to), fn = a && a.ok ? a.name : id, tn = c && c.ok ? c.name : to;
  var t = Date.now(), last = dmLast_(); if (t <= last) t = last + 1;
  var mid = Utilities.getUuid().slice(0, 8), sh = dmSheet_();
  sh.appendRow([t, id, to, fn, tn, text, mid, f ? JSON.stringify(f) : ""]);
  var rows = sh.getLastRow();
  if (rows % 50 === 0 && rows > DM_KEEP) {   // every 50th message: trim THIS conversation (both directions) down to DM_KEEP, oldest first
    var pr = sh.getRange(2, 2, rows - 1, 2).getValues(), idx = [];
    for (var q = 0; q < pr.length; q++) { var a1 = String(pr[q][0]), b1 = String(pr[q][1]); if ((a1 === id && b1 === to) || (a1 === to && b1 === id)) idx.push(q + 2); }
    if (idx.length > DM_KEEP) {
      var drop = idx.slice(0, idx.length - DM_KEEP).reverse();   // bottom-up so the row numbers stay right
      drop.forEach(function (rw) { var fl = gcFileOf_(sh.getRange(rw, 8).getValue()); sh.deleteRow(rw); if (fl) gcTrashFile_(fl.fid, ""); });
      gcReactSweep_();   // trimmed messages: their reactions go too
    }
  }
  CacheService.getScriptCache().put("dmlast", String(t), 21600);
  var m = { t: t, peer: to, name: tn, out: 1, text: text, mid: mid }; if (f) m.f = f; return m;
}
function dmSend_(b) {   // inside the lock
  var id = String(b.id || ""), to = String(b.to || ""), e = dmAuth_(id, b.tok); if (e) return { ok: false, error: e };
  if (!okId_(to) || to === id) return { ok: false, error: "to" };
  var text = String(b.text == null ? "" : b.text).replace(/^\s+|\s+$/g, "").slice(0, GC_MAX_TEXT); if (!text) return { ok: false, error: "empty" };
  return { ok: true, m: dmAppend_(id, to, text, null) };
}
function dmDel_(b) {   // inside the lock. The sender (with the ID's login if it has a password) or the admin PIN removes a private message; a file goes to the Drive bin.
  var mid = String(b.mid || ""), id = String(b.id || ""), admin = String(b.pin || "") === ADMIN_PIN;
  if (!mid) return { ok: false };
  if (!admin) { var e = dmAuth_(id, b.tok); if (e) return { ok: false, error: e }; }
  var sh = dmSheet_(), n = sh.getLastRow(); if (n < 2) return { ok: false, error: "notfound" };
  var v = sh.getRange(2, 1, n - 1, 8).getValues();
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][6]) === mid) {
    if (!admin && String(v[i][1]) !== id) return { ok: false, error: "auth" };
    var f = gcFileOf_(v[i][7]); sh.deleteRow(i + 2);
    if (f) gcTrashFile_(f.fid, "");   // (not when a forwarded copy still shows the same file)
    gcReactPurge_(mid);   // its reactions go too
    return { ok: true };
  }
  return { ok: false, error: "notfound" };
}
// ---------- reactions: one emoji per person per message (tap the same emoji again to take it back). Works for the group and for private chats (message ids are unique). ----------
// Tab made automatically: "GroupChatReacts" (mid, key, emoji, t). The poll answer carries "rv" (changes whenever someone reacts) so the site only re-reads reactions when needed.
function gcReactSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(GC_REACTS);
  if (!sh) { sh = ss.insertSheet(GC_REACTS); sh.appendRow(["mid", "key", "emoji", "t"]); sh.getRange("A:C").setNumberFormat("@"); }
  return sh;
}
function gcRv_() {
  var cache = CacheService.getScriptCache(), v = cache.get("gcrv");
  if (!v) { v = String(Date.now()); cache.put("gcrv", v, 21600); }
  return Number(v);
}
function gcReactAgg_(rows, wanted) {   // rows: [mid, key, emoji] -> { mid: { emoji: [key, ...] } } for the wanted mids
  var out = {};
  for (var i = 0; i < rows.length; i++) {
    var mid = String(rows[i][0]); if (wanted && !wanted[mid]) continue;
    var o = out[mid] || (out[mid] = {}), e = String(rows[i][2]); (o[e] || (o[e] = [])).push(String(rows[i][1]));
  }
  return out;
}
// GET ?gcreact=MID1,MID2,... -> the reactions of those messages
function gcReactGet_(p) {
  var want = {}, ids = String(p.gcreact || "").split(",").slice(0, 150), i;
  for (i = 0; i < ids.length; i++) if (/^[A-Za-z0-9-]{4,20}$/.test(ids[i])) want[ids[i]] = 1;
  var sh = gcReactSheet_(), n = sh.getLastRow(); if (n < 2) return { ok: true, r: {}, rv: gcRv_() };
  return { ok: true, r: gcReactAgg_(sh.getRange(2, 1, n - 1, 3).getValues(), want), rv: gcRv_() };
}
// any emoji is allowed (the chat has a full emoji picker): 1-16 UTF-16 units, no letters/digits/spaces/control chars
function gcEmojiOk_(e) {
  return e.length >= 1 && e.length <= 16 && !/[A-Za-z0-9\s<>&"'\\\u0000-\u001F]/.test(e);
}
// POST {action:"gchat_react", mid, emoji, dev, id, tok}   (runs inside the script lock)
function gcReact_(b) {
  var mid = String(b.mid || ""), emoji = String(b.emoji || "");
  if (!/^[A-Za-z0-9-]{4,20}$/.test(mid) || !gcEmojiOk_(emoji)) return { ok: false, error: "bad" };
  var w = gcWho_(b, false); if (w.error) return { ok: false, error: w.error };
  var key = gcKey_(w.id, w.dev), sh = gcReactSheet_(), n = sh.getLastRow(), row = 0, same = false;
  if (n >= 2) {
    var v = sh.getRange(2, 1, n - 1, 3).getValues();
    for (var i = 0; i < v.length; i++) if (String(v[i][0]) === mid && String(v[i][1]) === key) { row = i + 2; same = String(v[i][2]) === emoji; break; }
  }
  if (row && same) sh.deleteRow(row);
  else if (row) { sh.getRange(row, 3).setValue(emoji); sh.getRange(row, 4).setValue(Date.now()); }
  else sh.appendRow([mid, key, emoji, Date.now()]);
  var rows = sh.getLastRow(); if (rows % 200 === 0) gcReactSweep_();   // now and then, drop reactions whose message no longer exists
  CacheService.getScriptCache().put("gcrv", String(Date.now()), 21600);
  var all = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues() : [], want = {}; want[mid] = 1;
  return { ok: true, r: gcReactAgg_(all, want)[mid] || {}, rv: gcRv_() };
}
// removes every reaction of one deleted message from the "GroupChatReacts" tab
function gcReactPurge_(mid) {
  try {
    var sh = gcReactSheet_(), n = sh.getLastRow(); if (n < 2) return;
    var v = sh.getRange(2, 1, n - 1, 1).getValues();
    for (var i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === String(mid)) sh.deleteRow(i + 2);
  } catch (e) {}
}
// removes every reaction whose message is gone (deleted, or trimmed away because the chat got long): nothing stays in the tab forever
function gcReactSweep_() {
  try {
    var sh = gcReactSheet_(), n = sh.getLastRow(); if (n < 2) return;
    var live = {};
    function add(s, col) { if (!s) return; var k = s.getLastRow(); if (k < 2) return; var v = s.getRange(2, col, k - 1, 1).getValues(); for (var i = 0; i < v.length; i++) live[String(v[i][0])] = 1; }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    add(gcSheet_(), 5); add(ss.getSheetByName(DM_SHEET), 7); add(ss.getSheetByName(GC_FILES), 9);   // mid columns of the group chat, private chats and chat files
    var rows = sh.getRange(2, 1, n - 1, 4).getValues(), keep = rows.filter(function (r) { return live[String(r[0])]; });
    if (keep.length === rows.length) return;
    sh.getRange(2, 1, n - 1, 4).clearContent();
    if (keep.length) sh.getRange(2, 1, keep.length, 4).setValues(keep);
    CacheService.getScriptCache().put("gcrv", String(Date.now()), 21600);
  } catch (e) {}
}

// ---------- Gemini daily uses (RPD): ONE small value in the script properties that starts again every Pacific day, so nothing piles up ----------
// Google resets its daily limits at midnight Pacific time. The limits themselves (20, 500 ...) are written in ask-bear.js.
function aiqDay_() { return Utilities.formatDate(new Date(), "America/Los_Angeles", "yyyy-MM-dd"); }
function aiqGet_() {
  var o = {}; try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty("AIQ") || "{}"); } catch (e) { o = {}; }
  if (o.d !== aiqDay_()) o = { d: aiqDay_(), n: {}, x: {} };
  return { ok: true, d: o.d, n: o.n || {}, x: o.x || {} };
}
function aiqUse_(b) {   // runs inside the script lock
  var id = String(b.model || ""); if (!/^[a-z0-9.\-]{3,60}$/.test(id)) return { ok: false };
  var o = aiqGet_(); if (Object.keys(o.n).length > 30) return { ok: false };
  if (Number(b.limited)) o.x[id] = 1; else o.n[id] = (o.n[id] || 0) + 1;
  PropertiesService.getScriptProperties().setProperty("AIQ", JSON.stringify({ d: o.d, n: o.n, x: o.x }));
  return { ok: true, d: o.d, n: o.n, x: o.x };
}

// ---------- GIFs and stickers from KLIPY (Code.gs: if (p.gcgif) return json_(gcGif_(p));) ----------
// The KLIPY key is NOT in the website: Project Settings > Script properties > Klipy_gif_api. Every answer is remembered for a while (CacheService), so a search that somebody
// already made costs no KLIPY call. The test key allows 100 calls per hour, so after GIF_CAP real calls in one hour the script says "busy" instead of going over.
var GIF_ROOT = "https://api.klipy.com/api/v1/", GIF_PROP = "Klipy_gif_api", GIF_PER = 24, GIF_CAP = 85, GIF_HOST = /^https:\/\/([a-z0-9-]+\.)*klipy\.com(\/|$)/i;
function gcGifPick_(f, order) {
  for (var i = 0; i < order.length; i++) {
    var o = f[order[i]]; if (!o) continue;
    var m = o.gif || o.webp || o.png || o.jpg;
    if (m && m.url && GIF_HOST.test(String(m.url))) return String(m.url);
  }
  return "";
}
function gcGif_(p) {   // GET ?gcgif=g|s &q=words &page=N  ->  { ok, m: [{ u: picture to send, p: small preview, t: title }], more }
  var kind = String(p.gcgif) === "s" ? "stickers" : "gifs";
  var q = String(p.q || "").replace(/\s+/g, " ").replace(/^ | $/g, "").toLowerCase().slice(0, 50);
  var page = Math.min(Math.max(parseInt(p.page, 10) || 1, 1), 20);
  var cache = CacheService.getScriptCache();
  var ck = "gif" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, kind + "|" + q + "|" + page, Utilities.Charset.UTF_8)).slice(0, 22);
  var hit = cache.get(ck); if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  var apiKey = PropertiesService.getScriptProperties().getProperty(GIF_PROP); if (!apiKey) return { ok: false, error: "nokey" };
  var hr = "gifn" + Utilities.formatDate(new Date(), "UTC", "yyyyMMddHH"), used = Number(cache.get(hr)) || 0;
  if (used >= GIF_CAP) return { ok: false, error: "busy" };
  cache.put(hr, String(used + 1), 4000);
  var url = GIF_ROOT + encodeURIComponent(apiKey) + "/" + kind + "/" + (q ? "search" : "trending") + "?page=" + page + "&per_page=" + GIF_PER + (kind === "gifs" ? "&format_filter=gif" : "") + (q ? "&q=" + encodeURIComponent(q) : "");
  var res; try { res = UrlFetchApp.fetch(url, { muteHttpExceptions: true }); } catch (e) { return { ok: false, error: "fail" }; }   // (the error text is not passed on: it contains the key)
  var code = res.getResponseCode(); if (code === 429) return { ok: false, error: "busy" }; if (code !== 200) return { ok: false, error: "fail" };
  var j; try { j = JSON.parse(res.getContentText()); } catch (e) { return { ok: false, error: "fail" }; }
  var d = j && j.data, arr = (d && d.data) || [], out = [];
  for (var i = 0; i < arr.length; i++) {
    var it = arr[i]; if (!it || it.type === "ad") continue;
    var f = it.file || it.files || {}, u, pv;
    if (f.gif && f.gif.url) { u = pv = GIF_HOST.test(String(f.gif.url)) ? String(f.gif.url) : ""; }
    else { u = gcGifPick_(f, ["md", "hd", "sm", "xs"]); pv = gcGifPick_(f, ["sm", "md", "xs", "hd"]) || u; }
    if (u && u.length <= 600) out.push({ u: u, p: pv, t: String(it.title || "").slice(0, 60) });
  }
  var r = { ok: true, m: out, more: !!(d && d.has_next) };
  cache.put(ck, JSON.stringify(r), q ? 600 : 1800);   // searches 10 min, trending 30 min; the cache clears itself
  return r;
}

// ================= FORWARDING =================
// A forward is a NEW message that points at the SAME Drive file: nothing is copied, so it uses no extra space.
// Because of that a file may only go to the Drive bin when the LAST message that shows it is gone (gcTrashFile_).
function gcFidUsed_(fid, exceptMid) {   // does any group or private message (except exceptMid) still show this Drive file?
  fid = String(fid || ""); if (!fid) return false; exceptMid = String(exceptMid || "");
  var sh = gcSheet_(), n = sh.getLastRow(), i;
  if (n >= 2) { var v = sh.getRange(2, 5, n - 1, 3).getValues(); for (i = 0; i < v.length; i++) if (String(v[i][0]) !== exceptMid && String(v[i][2]).indexOf(fid) >= 0) return true; }   // mid, dev, file
  var ds = dmSheet_(), dn = ds.getLastRow();
  if (dn >= 2) { var d = ds.getRange(2, 7, dn - 1, 2).getValues(); for (i = 0; i < d.length; i++) if (String(d[i][0]) !== exceptMid && String(d[i][1]).indexOf(fid) >= 0) return true; }   // mid, file
  return false;
}
function gcTrashFile_(fid, exceptMid) {
  fid = String(fid || ""); if (!fid || gcFidUsed_(fid, exceptMid)) return;
  try { DriveApp.getFileById(fid).setTrashed(true); } catch (e) {}
}
function gcFileRow_(m, f, dev) {   // inside the lock: the Media-tab row of a group message with a file (uploaded or forwarded) + clean-up of the oldest files
  var fs = gcFilesSheet_();
  fs.appendRow([m.t, m.name, m.reg, f.fn, f.fid, f.mime, f.size, f.pub, m.mid, dev]);
  var n = fs.getLastRow();
  if (n > GC_FILES_KEEP + 51) {   // keep the newest GC_FILES_KEEP files; the oldest go to the Drive bin (unless a newer message shows the same file)
    var old = fs.getRange(2, 5, n - GC_FILES_KEEP - 1, 5).getValues();   // fid, mime, size, pub, mid
    old.forEach(function (r) { gcTrashFile_(String(r[0]), String(r[4])); });
    fs.deleteRows(2, n - GC_FILES_KEEP - 1);
  }
}
// POST {action:"gchat_fwd", id, tok, dev, from:"g"|friendId, mid, to:"g"|friendId}   (inside the lock)
// The website only says WHICH message; the text and the file are read here from the sheet, so nobody can forward something they cannot see.
function gcFwd_(b) {
  var from = String(b.from || "g"), to = String(b.to || "g"), mid = String(b.mid || "").slice(0, 40);
  if (!mid) return { ok: false, error: "empty" };
  var toDm = to !== "g", fromDm = from !== "g";
  var w = gcWho_(b, toDm || fromDm); if (w.error) return { ok: false, error: w.error };
  if (fromDm && !okId_(from)) return { ok: false, error: "to" };
  if (toDm && (!okId_(to) || to === w.id)) return { ok: false, error: "to" };
  var found = false, txt = "", fcell = "", i, v, n;
  if (!fromDm) {   // the group chat is public
    var sh = gcSheet_(); n = sh.getLastRow();
    if (n >= 2) { v = sh.getRange(2, 4, n - 1, 4).getValues();   // text, mid, dev, file
      for (i = v.length - 1; i >= 0; i--) if (String(v[i][1]) === mid) { txt = String(v[i][0]); fcell = v[i][3]; found = true; break; } }
  } else {   // a private chat: only its two people may forward from it
    var ds = dmSheet_(); n = ds.getLastRow();
    if (n >= 2) { v = ds.getRange(2, 2, n - 1, 7).getValues();   // from, to, fromName, toName, text, mid, file
      for (i = v.length - 1; i >= 0; i--) if (String(v[i][5]) === mid) {
        var a = String(v[i][0]), c = String(v[i][1]);
        if (!((a === w.id && c === from) || (a === from && c === w.id))) return { ok: false, error: "auth" };
        txt = String(v[i][4]); fcell = v[i][6]; found = true; break;
      } }
  }
  if (!found) return { ok: false, error: "notfound" };
  var f = gcFileOf_(fcell), body = txt, hdr = "", x;
  while ((x = /^\[\[(re|ai|fw):([^\]]*)\]\]\n?/.exec(body))) { if (x[1] === "ai") hdr += x[0]; body = body.slice(x[0].length); }   // a reply quote and an older "forwarded" mark are dropped; the bear's label stays
  if (!f && !String(body).replace(/\s+/g, "")) return { ok: false, error: "empty" };
  if (f && !toDm && GC_FILES_NEED_ID && !w.id) return { ok: false, error: "needid" };
  var text = "[[fw:1]]" + hdr + String(body).slice(0, GC_MAX_TEXT);
  if (toDm) return { ok: true, m: dmAppend_(w.id, to, text, f) };
  var m = gcAppend_(w.id, w.name, text, w.dev, f);
  if (f) gcFileRow_(m, f, w.dev);
  return { ok: true, m: m };
}