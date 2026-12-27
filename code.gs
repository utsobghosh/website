// Google Apps Script for the website (print orders, uploads, Ask AI, notes organizer, visitors, topics, front list, Drive folder import).
// To update: select everything in Code.gs, paste this file, Save, then Deploy > Manage deployments > (pencil) > Version: New version > Deploy.

var ADMIN_PIN = String(PropertiesService.getScriptProperties().getProperty("ADMIN_PIN") || "").trim() || Utilities.getUuid();   // <-- read from Project Settings > Script properties, name ADMIN_PIN (if it is missing nobody can log in as admin)
var VIEW_PIN = String(PropertiesService.getScriptProperties().getProperty("VIEW_PIN") || "").trim() || Utilities.getUuid();        // <-- Script property VIEW_PIN. Second PIN: works like the admin PIN for orders (see, download, mark printed) and visitors, but can never change the website settings, notes layout, or admin-only tools. "" = off. Must differ from ADMIN_PIN.
function canView_(p) { p = String(p || ""); return p === ADMIN_PIN || (VIEW_PIN !== "" && p === VIEW_PIN); }

// ---- settings ----
var UPLOAD_FOLDER_NAME = "Print uploads";   // Drive folder for print uploads (created automatically)
var MAX_UPLOAD_BYTES   = 0;                 // 0 = no limit
var ALLOWED_EXT        = ["pdf", "doc", "docx", "ppt", "pptx", "jpg", "jpeg", "png", "txt"];
var CHAT_KEEP    = 500;                     // chat conversations kept per student
var CONV_MAX     = 200;                     // messages shown per conversation
var EMAIL_FORMAT = "{id}@uap-bd.edu";       // student email made from the ID (used to find the profile picture)
var PHOTO_URL    = "";                      // optional picture link with {id} in it
var FOLDER_MAX_FILES = 400;                 // Drive folder import: most files per folder (with sub-folders)
var FOLDER_MAX_DEPTH = 6;                   // Drive folder import: levels of sub-folders

// =====================================================================================================
//  Web app entry points
// =====================================================================================================
function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Orders") || ss.insertSheet("Orders");
  if (sh.getLastRow() === 0) sh.appendRow(["Time", "ID", "Name", "Section", "Option", "Copies", "OrderID", "Status"]);
  return sh;
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function fmt_(v) {
  return v instanceof Date ? Utilities.formatDate(v, "Asia/Dhaka", "d MMM, yyyy h:mm:ss a") : String(v);
}
function rows_() {
  return getSheet_().getDataRange().getValues().slice(1).map(function (r) {
    return { time: fmt_(r[0]), id: String(r[1]), name: r[2], section: r[3], option: r[4], copies: r[5], orderId: String(r[6]), status: r[7] || "Pending" };
  });
}

function doGet(e) {
  var p = e.parameter || {};
  if (p.hb)   return hb_(p);   // "I am here" heartbeat from the site (fast: no lock, no sheet read)
  if (p.live) return json_(getLive_(String(p.pin || ""), String(p.day || "") === "1"));   // Admin: who is active now + time used today
  if (p.role) return json_({ role: String(p.pin || "") === ADMIN_PIN ? "admin" : (VIEW_PIN !== "" && String(p.pin || "") === VIEW_PIN ? "viewer" : "") });
  if (p.pwlist)  return json_(pwList_(String(p.pin || "")));
  if (p.front)   return json_(getFront_());
  if (p.home)    return json_(getHome_());   // the editable buttons of the Home screen (everybody may read)
  if (p.tfold)   return json_(getTfold_());   // the folders of the Tools list (everybody may read)
  if (p.gcav)    return json_(gcAv_(p));   // group chat: profile picture of a sender (Code-chat.gs)
  if (p.gcmedia) return json_(gcMedia_(p));   // group chat: every file sent (Code-chat.gs)
  if (p.gcfile)  return json_(gcFileGet_(p));
  if (p.gcreact) return json_(gcReactGet_(p));   // group chat: reactions (Code-chat.gs)
  if (p.gcgif)   return json_(gcGif_(p));   // group chat: GIF / sticker search through KLIPY, cached (Code-chat.gs)
  if (p.aiq) return json_(aiqGet_());   // how many requests each Gemini model has used today (Code-chat.gs)
  if (p.dthread) return json_(dmThread_(p));   // private chat: one conversation, newest first (Code-chat.gs)
  if (p.gchat)   return json_(gcGet_(p));   // group chat: new messages (fast: no lock; see Code-chat.gs)
  if (p.nm)      return json_(getName_(String(p.nm)));
  if (p.folder)  return json_(listFolder_(String(p.folder), !!(p.fresh && String(p.pin || "") === ADMIN_PIN)));
  if (p.tree)    return json_(fmPublic_(p));   // the notes folder tree from Drive (everybody may read it; ?tree=1&fresh=1&pin=ADMINPIN rebuilds it now)
  if (p.libtext) return json_(ltPublic_());   // own tabs / texts of folders (typed on the website) keyed by Drive id
  if (p.lib)     return json_(libPublic_());   // library settings (Show as, order, icons, colours...) keyed by Drive id
  if (p.dfile)   return ContentService.createTextOutput(getDriveFileB64_(String(p.dfile)));
  if (p.gmlist)  return json_(spList_(String(p.pin || "")));   // seat plan from Gmail: list of the mails (admin only)
  if (p.gmfile)  return ContentService.createTextOutput(spFileB64_(String(p.gmfile), String(p.n || "0")));   // seat plan from Gmail: the PDF as base64
  if (p.topics)  return json_(getTopics_());
  if (p.visits)  return json_(getVisits_(String(p.pin || ""), String(p.dev || "")));
  if (p.devstats) return json_(devStats_(String(p.pin || "")));   // Admin > Visitors: device kinds per ID, totals and page errors
  if (p.visitdays) return json_(getVisitDays_(String(p.pin || ""), String(p.id || "")));
  if (p.notify)  return json_(getNotify_(String(p.pin || "")));
  if (p.logins)  return json_(getLogins_(String(p.pin || "")));
  if (p.meta)    return json_(getMeta_());
  if (p.auth)    return json_({ protected: okId_(p.id) && !!pwRow_(String(p.id)).row });
  if ((p.convs || p.getconv) && !tokOk_(String(p.id || ""), String(p.tok || ""))) return json_({ error: "auth" });
  if (p.stars)   return json_(tokOk_(String(p.id || ""), String(p.tok || "")) ? getStars_(String(p.id || "")) : { error: "auth" });   // ⭐ My shortcuts of a student
  if (p.convs)   return json_(getConvs_(String(p.id || ""), Number(p.before) || 0, Math.min(Number(p.limit) || 40, 100)));
  if (p.getconv) return json_(getConv_(String(p.id || ""), String(p.getconv)));
  if (p.photo)   return json_(getPhoto_(String(p.photo)));
  if (p.thumb)   return json_(getThumb_(String(p.thumb), String(p.id || "")));
  if (p.file) {
    if (!canView_(p.pin)) return json_({ error: "pin" });
    return json_(getFile_(String(p.file)));
  }
  if (p.all) {
    if (!canView_(p.pin)) return json_({ error: "pin" });
    return json_(rows_());
  }
  var id = String(p.id || "");
  return json_(id ? rows_().filter(function (o) { return o.id === id; }) : []);
}

function doPost(e) {
  var b = JSON.parse(e.postData.contents);
  if (b.action === "upload") return json_(handleUpload_(b));
  if (b.action === "fm") return json_(fmAct_(b));   // admin: rename / move / delete / new folder / shortcut / upload from the website (see FILE MANAGER at the bottom)
  if (b.action === "sharepages") return json_(sharePages_(b));   // admin: rebuild the share preview pages (share-pages.gs)
  if (b.action === "gchat_file") return json_(gcFile_(b));   // group chat file upload (Code-chat.gs): before the lock, it can be slow
  if (b.action === "lib") return json_(libSet_(b));
  if (b.action === "libclean") return json_(libClean_(b));
  if (b.action === "libtext") return json_(ltSet_(b));
  if (b.action === "coverUpload") return json_(coverUpload_(b));   // admin: upload a custom cover page (.docx) into COVER_FOLDER_ID
  if (b.action === "coverThumb")  return json_(coverThumb_(b));    // admin: save the preview picture of a cover page (in the Previews sub-folder)
  if (b.action === "coverDelete") return json_(coverDelete_(b));   // admin: delete a custom cover page from the list AND its Drive file + preview

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (b.action === "front")  return json_(setFront_(b));
    if (b.action === "name")   return json_(saveName_(b));
    if (b.action === "topics") return json_(setTopics_(b));
    if (b.action === "home")   return json_(setHome_(b));   // admin: save the Home screen buttons
    if (b.action === "tfold")  return json_(setTfold_(b));   // admin: save the folders of the Tools list
    if (b.action === "visit")  return json_(logVisit_(b));
    if (b.action === "dev_info")    return json_(devInfo_(b));    // phone / laptop info of a device (sent by visits.js)
    if (b.action === "client_err")  return json_(clientErr_(b));  // a page error report (sent by visits.js)
    if (b.action === "ai")     return json_(logAi_(b));
    if (b.action === "login")  return json_(logLogin_(b));
    if (b.action === "notify") return json_(setNotify_(b));
    if (b.action === "ntfytest") return json_(ntfyTest_(b));
    if (b.action === "meta")   return json_(setMeta_(b));
    if (String(b.action).indexOf("auth_") === 0) return json_(handleAuth_(b));
    if (b.action === "gchat_send") return json_(gcSend_(b));   // group chat (Code-chat.gs)
    if (b.action === "gchat_del") return json_(gcDel_(b));
    if (b.action === "gchat_fwd") return json_(gcFwd_(b));   // forward a message (and its file, without copying it) to the group or a private chat (Code-chat.gs)
    if (b.action === "gchat_react") return json_(gcReact_(b));   // react to a message with an emoji (Code-chat.gs)
    if (b.action === "aiq_use") return json_(aiqUse_(b));   // +1 request for a model (or: Google says it is used up today)
    if (b.action === "dm_send") return json_(dmSend_(b));   // private chats (Code-chat.gs)
    if (b.action === "dm_del") return json_(dmDel_(b));
    if (b.action === "star") return json_(setStar_(b));
    if (b.action === "mine") return json_(setMine_(b));
    if (b.action === "chat" || b.action === "chat_del" || b.action === "chat_del_many") return json_(handleAsk_(b));

    var sh = getSheet_();
    if (b.action === "add") {
      var o = b.order, oid = Utilities.getUuid().slice(0, 8);
      sh.appendRow([o.time, o.id, o.name, o.section, o.option, o.copies, oid, "Pending"]);
      sh.getRange(sh.getLastRow(), 1).setNumberFormat("@").setValue(String(o.time));
      notifyOrder_("🧸 " + (o.name || o.id) + " (" + o.id + ")\n" + o.section + " · " + o.option + " · " + o.copies + " copies");
      return json_({ ok: true, orderId: oid });
    }
    var data = sh.getDataRange().getValues();
    if (b.action === "delete") {
      for (var i = 1; i < data.length; i++) {
        if (String(data[i][6]) === b.orderId && String(data[i][1]) === String(b.id)) {
          if (data[i][7] === "Used") return json_({ ok: false, error: "used" });
          trashUpload_(data[i][4], true);
          sh.deleteRow(i + 1);
          return json_({ ok: true });
        }
      }
      return json_({ ok: false, error: "notfound" });
    }
    if (b.action === "use") {
      if (!canView_(b.pin)) return json_({ ok: false, error: "pin" });   // marking orders as printed: the second PIN may do it too
      for (var j = 1; j < data.length; j++) {
        if (b.ids.indexOf(String(data[j][6])) !== -1) {
          if (data[j][7] !== "Used") trashUpload_(data[j][4], false);
          sh.getRange(j + 1, 8).setValue("Used");
        }
      }
      return json_({ ok: true });
    }
    return json_({ ok: false, error: "action" });
  } finally {
    lock.releaseLock();
  }
}

// =====================================================================================================
//  File uploads
// =====================================================================================================
function handleUpload_(d) {
  try {
    var name = String(d.name || "file").replace(/[\\\/|\r\n]/g, " ").slice(0, 80);
    var ext  = (name.split(".").pop() || "").toLowerCase();
    if (ALLOWED_EXT.indexOf(ext) < 0) return { ok: false, error: "type" };
    var bytes = Utilities.base64Decode(String(d.data || ""));
    if (!bytes.length || (MAX_UPLOAD_BYTES > 0 && bytes.length > MAX_UPLOAD_BYTES)) return { ok: false, error: "size" };
    var stamp = Utilities.formatDate(new Date(), "Asia/Dhaka", "yyyyMMdd-HHmmss");
    var blob  = Utilities.newBlob(bytes, d.mime || "application/octet-stream",
                                  stamp + "_" + String(d.id || "").replace(/\W/g, "") + "_" + name);
    var file  = uploadFolder_().createFile(blob);
    var thumbId = "";
    if (d.thumb) {
      try {
        var tb = Utilities.base64Decode(String(d.thumb).split(",")[1] || "");
        if (tb.length && tb.length < 300000) thumbId = uploadFolder_().createFile(Utilities.newBlob(tb, "image/jpeg", stamp + "_" + String(d.id || "").replace(/\W/g, "") + "_preview.jpg")).getId();
      } catch (x) {}
    }
    return { ok: true, url: file.getUrl(), thumb: thumbId };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}
function trashUpload_(option, alsoPreview) {
  try {
    var parts = String(option).split(" \u270E ")[0].split("|");
    var m = /\/d\/([\w-]+)/.exec(parts[1] || ""), ids = [];
    if (m) ids.push(m[1]);
    if (alsoPreview && parts[2]) ids.push(parts[2].trim());
    var folderId = uploadFolder_().getId();
    ids.forEach(function (id) {
      try {
        var f = DriveApp.getFileById(id), ps = f.getParents();
        if (ps.hasNext() && ps.next().getId() === folderId) f.setTrashed(true);
      } catch (e) {}
    });
  } catch (err) {}
}
function getFile_(fileId) {
  try {
    if (!/^[\w-]{10,}$/.test(fileId)) return { ok: false, error: "id" };
    var f = DriveApp.getFileById(fileId), ps = f.getParents();
    if (!ps.hasNext() || ps.next().getId() !== uploadFolder_().getId()) return { ok: false, error: "folder" };
    var blob = f.getBlob();
    return { ok: true, name: f.getName(), mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
}
function getThumb_(fileId, studentId) {
  try {
    if (!/^[\w-]{10,}$/.test(fileId) || !studentId) return { ok: false };
    var mine = rows_().some(function (o) { return o.id === studentId && String(o.option).indexOf(fileId) > -1; });
    if (!mine) return { ok: false };
    var f = DriveApp.getFileById(fileId), blob;
    if (f.getMimeType() === "image/jpeg" && f.getSize() < 300000) blob = f.getBlob();
    else blob = f.getThumbnail();
    if (!blob) return { ok: false };
    var bytes = blob.getBytes();
    if (bytes.length > 300000) return { ok: false };
    return { ok: true, data: "data:" + (blob.getContentType() || "image/jpeg") + ";base64," + Utilities.base64Encode(bytes) };
  } catch (err) { return { ok: false }; }
}
function uploadFolder_() {
  var it = DriveApp.getFoldersByName(UPLOAD_FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(UPLOAD_FOLDER_NAME);
}
// Run once from the editor so Google asks for Drive permission.
function authorizeDrive() { uploadFolder_(); }

// =====================================================================================================
//  Ask AI: chats, quiz answers, profile pictures
// =====================================================================================================
function chatSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Chats") || ss.insertSheet("Chats");
  if (sh.getLastRow() === 0 || sh.getLastColumn() < 7) { sh.getRange(1, 1, 1, 7).setValues([["Time", "ID", "Role", "Text", "Note", "Chat", "Title"]]); sh.setFrozenRows(1); }
  return sh;
}
function okId_(id) { return /^\d{8}$/.test(String(id || "")); }
function clip_(s, n) { return String(s == null ? "" : s).slice(0, n); }
function colLetter_(n) { return String.fromCharCode(64 + n); }

function idRows_(sh, id) {
  var last = sh.getLastRow(); if (last < 2) return [];
  var ids = sh.getRange(2, 2, last - 1, 1).getValues(), rows = [];
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) rows.push(i + 2);
  return rows;
}
function blankRows_(sh, rows, ncols) {
  if (!rows.length) return;
  var L = colLetter_(ncols);
  sh.getRangeList(rows.map(function (r) { return "A" + r + ":" + L + r; })).clearContent();
}
function compact_(sh, ncols) {
  var last = sh.getLastRow(); if (last < 2) return;
  var all = sh.getRange(2, 1, last - 1, ncols).getValues(), keep = all.filter(function (r) { return String(r[1]) !== ""; });
  if (all.length - keep.length < 300) return;
  sh.getRange(2, 1, last - 1, ncols).clearContent();
  if (keep.length) { var rg = sh.getRange(2, 1, keep.length, ncols); rg.setNumberFormat("@"); rg.setValues(keep); }
}

function convLines_(id) {
  var sh = chatSheet_(), last = sh.getLastRow(), out = [];
  if (last < 2) return { sh: sh, lines: out };
  var v = sh.getRange(2, 1, last - 1, 7).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][1]) === id) out.push({ r: i + 2, t: String(v[i][0]), role: v[i][2] === "user" ? "user" : "bear", text: String(v[i][3]), conv: String(v[i][5] || "old"), title: String(v[i][6] || "") });
  return { sh: sh, lines: out };
}
function getConvs_(id, before, limit) {
  if (!okId_(id)) return { convs: [], more: false };
  var cl = convLines_(id), map = {}, list = [];
  cl.lines.forEach(function (x) {
    var c = map[x.conv];
    if (!c) { c = map[x.conv] = { c: x.conv, title: x.title || (x.conv === "old" ? "Earlier chats" : "Chat"), t: x.t, t1: x.t, n: 0, r: x.r }; list.push(c); }
    c.n++; c.t1 = x.t; c.r = x.r;
  });
  list.sort(function (a, b) { return b.r - a.r; });
  if (before) list = list.filter(function (c) { return c.r < before; });
  var slice = list.slice(0, limit);
  return { convs: slice, more: list.length > slice.length };
}
function getConv_(id, conv) {
  if (!okId_(id)) return { msgs: [] };
  var msgs = convLines_(id).lines.filter(function (x) { return x.conv === conv; }).slice(-CONV_MAX).map(function (x) { return { r: x.r, t: x.t, role: x.role, text: x.text }; });
  return { msgs: msgs };
}
function trimConvs_(id) {
  var cl = convLines_(id), last = {}, order = [];
  cl.lines.forEach(function (x) { if (!(x.conv in last)) order.push(x.conv); last[x.conv] = x.r; });
  if (order.length <= CHAT_KEEP) return;
  order.sort(function (a, b) { return last[a] - last[b]; });
  var drop = {}; order.slice(0, order.length - CHAT_KEEP).forEach(function (c) { drop[c] = 1; });
  blankRows_(cl.sh, cl.lines.filter(function (x) { return drop[x.conv]; }).map(function (x) { return x.r; }), 7);
  compact_(cl.sh, 7);
}
function deleteConvs_(id, convs) {
  var cl = convLines_(id), drop = {}; convs.forEach(function (c) { drop[String(c)] = 1; });
  blankRows_(cl.sh, cl.lines.filter(function (x) { return drop[x.conv]; }).map(function (x) { return x.r; }), 7);
  compact_(cl.sh, 7);
}

function handleAsk_(b) {
  var id = String(b.id || "");
  if (!okId_(id)) return { ok: false, error: "id" };
  if (!tokOk_(id, b.tok)) return { ok: false, error: "auth" };   // this ID has a password and this device has not logged in
  if (b.action === "chat") {
    var conv = String(b.conv || "").replace(/[^\w-]/g, "").slice(0, 24);
    var list = (b.msgs || []).slice(0, 4);
    if (!conv || !list.length) return { ok: false };
    var title = clip_(b.title, 60), sh = chatSheet_();
    var vals = list.map(function (m) { return [clip_(m.t, 40), id, m.role === "user" ? "user" : "bear", clip_(m.text, 6000), clip_(m.note, 200), conv, title]; });
    var rg = sh.getRange(sh.getLastRow() + 1, 1, vals.length, 7);
    rg.setNumberFormat("@"); rg.setValues(vals);
    if (b.first) trimConvs_(id);
    return { ok: true };
  }
  if (b.action === "chat_del") { deleteConvs_(id, [String(b.conv || "")]); return { ok: true }; }
  if (b.action === "chat_del_many") { deleteConvs_(id, (b.convs || []).slice(0, 200)); return { ok: true }; }
  return { ok: false };
}

// ---------- profile picture + name ----------
function pickPerson_(people, email) {
  var out = { photo: "", name: "" };
  for (var i = 0; i < (people || []).length; i++) {
    var p = people[i].person || people[i], ems = p.emailAddresses || [], hit = false;
    for (var j = 0; j < ems.length; j++) if (String(ems[j].value || "").toLowerCase() === email) hit = true;
    if (!hit && ems.length) continue;
    if (!out.name) {
      var ns = p.names || [];
      for (var n = 0; n < ns.length; n++) if (ns[n].displayName) { out.name = String(ns[n].displayName); break; }
    }
    if (!out.photo) {
      var ph = p.photos || [];
      for (var k = 0; k < ph.length; k++) if (ph[k].url && ph[k].default !== true) { out.photo = ph[k].url; break; }
    }
    if (out.name && out.photo) break;
  }
  return out;
}
function googleDir_(email) {
  try {
    var r = People.People.searchDirectoryPeople({
      query: email,
      readMask: "photos,emailAddresses,names",
      sources: ["DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE", "DIRECTORY_SOURCE_TYPE_DOMAIN_CONTACT"],
      pageSize: 5
    });
    return pickPerson_(r.people, email);
  } catch (e) { return { photo: "", name: "" }; }
}
function googlePhotoUrl_(email) { return googleDir_(email).photo; }

function fetchPhotoData_(url) {
  var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  var h = resp.getHeaders(), ct = String(h["Content-Type"] || h["content-type"] || "");
  if (resp.getResponseCode() !== 200 || ct.indexOf("image") !== 0) return "";
  var bytes = resp.getContent(); if (bytes.length > 150000) return "";
  return "data:" + ct.split(";")[0] + ";base64," + Utilities.base64Encode(bytes);
}
// GET ?photo=ID  ->  { ok, data: "data:image/...", name }
function getPhoto_(id) {
  try {
    if (!okId_(id)) return { ok: false };
    var cache = CacheService.getScriptCache(), ph = cache.get("ph" + id), nm = cache.get("nm" + id), dir = null;
    if (ph === null || nm === null) dir = EMAIL_FORMAT ? googleDir_(EMAIL_FORMAT.replace("{id}", id).toLowerCase()) : { photo: "", name: "" };
    if (nm === null) { nm = dir.name || "none"; cache.put("nm" + id, nm, nm === "none" ? 3600 : 21600); }
    if (ph === null) {
      var url = dir.photo;
      if (url) url = url.replace(/=s\d+(-c)?$/, "=s96-c").replace(/\/s\d+(-c)?\//, "/s96-c/");
      if (!url && PHOTO_URL) url = PHOTO_URL.replace("{id}", id);
      ph = url ? fetchPhotoData_(url) : "";
      if (!ph) ph = "none";
      if (ph.length < 95000) cache.put("ph" + id, ph, ph === "none" ? 3600 : 21600);
    }
    return { ok: ph !== "none", data: ph === "none" ? "" : ph, name: nm === "none" ? "" : nm };
  } catch (err) { return { ok: false }; }
}
// Run once from the editor (after adding the People API service) so Google asks for permission.
function authorizePhotos() {
  var e = Session.getActiveUser().getEmail();
  Logger.log(googlePhotoUrl_(String(e).toLowerCase()) || "No picture found for " + e + " (that is fine, just allow the permissions).");
  UrlFetchApp.fetch("https://www.google.com", { muteHttpExceptions: true });
}

// =====================================================================================================
//  Organize notes (pin / move to a subject / archive / tabs).  Tab "FileMeta".
// =====================================================================================================
function metaSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("FileMeta") || ss.insertSheet("FileMeta");
  if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, 6).setValues([["Path", "Pin", "Subject", "Archived", "Updated", "Tabs"]]); sh.setFrozenRows(1); }
  else if (!sh.getRange(1, 6).getValue()) sh.getRange(1, 6).setValue("Tabs");
  return sh;
}
// "Question|Old exams" -> tab names of one file (max 8 tabs, 24 letters each)
function cleanTabs_(s) {
  var seen = {}, out = [];
  String(s == null ? "" : s).split("|").forEach(function (t) {
    t = t.replace(/[\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 24);
    if (t && !seen[t] && out.length < 8) { seen[t] = 1; out.push(t); }
  });
  return out.join("|");
}
// everybody reads this
function getMeta_() {
  var cache = CacheService.getScriptCache(), hit = cache.get("meta");
  if (hit) return JSON.parse(hit);
  var sh = metaSheet_(), last = sh.getLastRow(), items = {};
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 6).getValues();
    for (var i = 0; i < v.length; i++) {
      var path = String(v[i][0]); if (!path) continue;
      var o = {};
      if (v[i][1] === 1 || v[i][1] === "1") o.pin = 1; else if (v[i][1] === 0 || v[i][1] === "0") o.pin = 0;
      if (v[i][2]) o.sj = String(v[i][2]);
      if (v[i][3] === 1 || v[i][3] === "1") o.ar = 1;
      if (v[i][5]) o.tg = String(v[i][5]);
      if (Object.keys(o).length) items[path] = o;
    }
  }
  var out = { ok: true, items: items };
  try { cache.put("meta", JSON.stringify(out), 60); } catch (e) {}
  return out;
}
// admin only. b = {pin, path, set:{pin:1|0|"", sj:"dsa"|"", ar:1|"", tg:"Question|Old exams"|""}}
function setMeta_(b) {
  if (b.pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var path = String(b.path || "").slice(0, 400), set = b.set || {};
  if (!path) return { ok: false, error: "path" };
  var sh = metaSheet_(), last = sh.getLastRow(), row = 0, cur = ["", "", "", "", "", ""];
  if (last >= 2) {
    var paths = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < paths.length; i++) if (String(paths[i][0]) === path) { row = i + 2; break; }
    if (row) cur = sh.getRange(row, 1, 1, 6).getValues()[0];
  }
  var pin = cur[1], sj = cur[2], ar = cur[3], tg = String(cur[5] || "");
  if ("pin" in set) pin = (set.pin === 1 || set.pin === "1") ? 1 : (set.pin === 0 || set.pin === "0") ? 0 : "";
  if ("sj" in set) sj = /^[a-z0-9_-]{0,20}$/.test(String(set.sj)) ? String(set.sj) : "";
  if ("ar" in set) ar = (set.ar === 1 || set.ar === "1") ? 1 : "";
  if ("tg" in set) tg = cleanTabs_(set.tg);
  var empty = (pin === "" && sj === "" && ar === "" && tg === "");
  if (row && empty) sh.deleteRow(row);
  else if (!empty) {
    var vals = [[path, pin, sj, ar, Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a"), tg]];
    var rg = sh.getRange(row || (last + 1), 1, 1, 6); rg.setNumberFormat("@"); rg.setValues(vals);
  }
  CacheService.getScriptCache().remove("meta");
  return { ok: true };
}

// =====================================================================================================
//  Visitor counter.  Tabs "Visits" and "VisitDays".
// =====================================================================================================
function visitSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Visits");
  if (!sh) {
    sh = ss.insertSheet("Visits");
    sh.getRange("A:B").setNumberFormat("@"); sh.getRange("D:E").setNumberFormat("@");
    sh.getRange(1, 1, 1, 6).setValues([["Device", "ID", "Visits", "First visit", "Last visit", "LastTs"]]); sh.setFrozenRows(1);
  }
  return sh;
}
function visitDaySheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("VisitDays");
  if (!sh) {
    sh = ss.insertSheet("VisitDays");
    sh.getRange("A:A").setNumberFormat("@");
    sh.getRange(1, 1, 1, 3).setValues([["Date", "Visits", "Guest visits"]]); sh.setFrozenRows(1);
  }
  return sh;
}
// "My devices" was removed: nobody is counted apart any more. Use the alert list (Admin → 🔔) to stop alerts about your own ID.
function myDevs_() { return []; }
function tabText_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange("A:B").setNumberFormat("@"); sh.getRange(1, 1, 1, head.length).setValues([head]); sh.setFrozenRows(1); }
  return sh;
}
function visitIdDaySheet_() { return tabText_("VisitIdDays", ["Date", "ID", "Visits"]); }
function aiSheet_() { return tabText_("AiUse", ["Date", "ID", "Chats", "Quizzes"]); }
// b = {kind: "chat"|"quiz", id (empty = guest), dev}; sent by the website every time the AI answers or a quiz question is answered
function logAi_(b) {
  var dev = String(b.dev || ""), id = String(b.id || "");
  if (/^[a-z0-9]{10,24}$/.test(dev) && myDevs_().indexOf(dev) >= 0) return { ok: true, mine: true };   // my own devices are not counted
  bumpAi_(/^\d{8}$/.test(id) ? id : "guest", b.kind === "quiz" ? 4 : 3, 1);
  return { ok: true };
}
// AI uses of one ID today: col 3 = chat questions, col 4 = quiz questions
function bumpAi_(id, col, n) {
  var sh = aiSheet_(), last = sh.getLastRow(), day = Utilities.formatDate(new Date(), "Asia/Dhaka", "yyyy-MM-dd");
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 2).getValues();
    for (var i = v.length - 1; i >= 0; i--) {
      var d = String(v[i][0]); if (d < day) break;
      if (d === day && String(v[i][1]) === id) { var c = sh.getRange(i + 2, col); c.setValue((Number(c.getValue()) || 0) + n); return; }
    }
  }
  sh.getRange(last + 1, 1, 1, 4).setValues([[day, id, col === 3 ? n : 0, col === 4 ? n : 0]]);
}
function visitDevDaySheet_() { return tabText_("VisitDevDays", ["Date", "Device", "Visits"]); }
function visitHourSheet_() {
  var h = ["Date"]; for (var i = 0; i < 24; i++) h.push("H" + i);
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("VisitHours");
  if (!sh) { sh = ss.insertSheet("VisitHours"); sh.getRange("A:A").setNumberFormat("@"); sh.getRange(1, 1, 1, 25).setValues([h]); sh.setFrozenRows(1); }
  return sh;
}
// visits of one key (an ID or a device) on one day; sheet rows are Date | key | Visits
function bumpPair_(sh, day, key, delta) {
  var last = sh.getLastRow();
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 3).getValues();
    for (var i = v.length - 1; i >= 0; i--) {
      var d = String(v[i][0]); if (d < day) break;
      if (d === day && String(v[i][1]) === key) { sh.getRange(i + 2, 3).setValue(Math.max(0, (Number(v[i][2]) || 0) + delta)); return; }
    }
  }
  if (delta > 0) sh.getRange(last + 1, 1, 1, 3).setValues([[day, key, delta]]);
}
// visits of one hour of one day (Dhaka time)
function bumpHour_(day, hour, delta) {
  var sh = visitHourSheet_(), last = sh.getLastRow();
  if (last >= 2 && String(sh.getRange(last, 1).getValue()) === day) {
    var c = sh.getRange(last, hour + 2); c.setValue(Math.max(0, (Number(c.getValue()) || 0) + delta));
  } else if (delta > 0) {
    var row = [day]; for (var i = 0; i < 24; i++) row.push(i === hour ? delta : 0);
    sh.getRange(last + 1, 1, 1, 25).setValues([row]);
  }
}
// all visits of one day (VisitDays tab): dv = change in visits, dg = change in guest visits
function bumpDay_(day, dv, dg) {
  var ds = visitDaySheet_(), dl = ds.getLastRow();
  if (dl >= 2 && String(ds.getRange(dl, 1).getValue()) === day) {
    var v = ds.getRange(dl, 2, 1, 2).getValues()[0];
    ds.getRange(dl, 2, 1, 2).setValues([[Math.max(0, (Number(v[0]) || 0) + dv), Math.max(0, (Number(v[1]) || 0) + dg)]]);
  } else if (dv > 0) ds.getRange(dl + 1, 1, 1, 3).setValues([[day, dv, dg]]);
}
// b = {dev, id, add}   add=0 only tells us the ID of a device we already counted
function logVisit_(b) {
  var dev = String(b.dev || ""), id = String(b.id || "");
  if (!/^[a-z0-9]{10,24}$/.test(dev)) return { ok: false, error: "dev" };
  var isMine = myDevs_().indexOf(dev) >= 0;   // my own device: its visits are kept apart (shown as "My visits"), never in totals, days, hours or alerts
  if (id && !/^\d{8}$/.test(id)) id = "";
  var add = (b.add === 0 || b.add === "0") ? 0 : 1;
  var sh = visitSheet_(), last = sh.getLastRow(), row = 0, now = new Date(), alertId = id;
  var nowTxt = Utilities.formatDate(now, "Asia/Dhaka", "d MMM yyyy, h:mm a");
  var today = Utilities.formatDate(now, "Asia/Dhaka", "yyyy-MM-dd");
  if (last >= 2) {
    var devs = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < devs.length; i++) if (String(devs[i][0]) === dev) { row = i + 2; break; }
  }
  if (row) {
    var cur = sh.getRange(row, 1, 1, 7).getValues()[0];
    var oldId = String(cur[1]), newId = id || oldId;
    alertId = newId;   // use the ID already saved for this device
    var lastD = Number(cur[5]) ? new Date(Number(cur[5])) : null;
    var lastDay = lastD ? Utilities.formatDate(lastD, "Asia/Dhaka", "yyyy-MM-dd") : "";
    if (!add && !oldId && newId && lastDay === today && !isMine) {   // today's visit was counted as guest, now we know the ID
      bumpDay_(today, 0, -1); bumpPair_(visitIdDaySheet_(), today, newId, 1);
    }
    sh.getRange(row, 2, 1, 5).setValues([[newId, (Number(cur[2]) || 0) + add, String(cur[3]), add ? nowTxt : String(cur[4]), add ? now.getTime() : Number(cur[5]) || 0]]);
    // IDs this device used, in order (column G). Only written when the device switches to a different ID, so it stays empty for normal devices.
    var hist = String(cur[6] || "").split(",").filter(Boolean);
    if (!hist.length && oldId) hist.push(oldId);
    if (id && hist[hist.length - 1] !== id) {
      hist.push(id); if (hist.length > 8) hist = hist.slice(-8);
      var hc = sh.getRange(row, 7); hc.setNumberFormat("@"); hc.setValue(hist.join(","));
      if (!sh.getRange(1, 7).getValue()) sh.getRange(1, 7).setValue("IDs");
    }
  } else {
    sh.getRange(last + 1, 1, 1, 6).setValues([[dev, id, Math.max(add, 1), nowTxt, nowTxt, now.getTime()]]);
    add = 1;
  }
  if (add && !isMine) {
    bumpDay_(today, 1, alertId ? 0 : 1);
    if (alertId) bumpPair_(visitIdDaySheet_(), today, alertId, 1);
    bumpPair_(visitDevDaySheet_(), today, dev, 1);
    bumpHour_(today, Number(Utilities.formatDate(now, "Asia/Dhaka", "H")), 1);
    notifyVisit_(alertId, !row);
  }
  return { ok: true };
}
// admin only. dev = the device asking (to tell if it is one of "my devices")
function getVisits_(pin, dev) {
  if (!canView_(pin)) return { ok: false, error: "pin" };
  var today = Utilities.formatDate(new Date(), "Asia/Dhaka", "yyyy-MM-dd"), mine = myDevs_();
  var sh = visitSheet_(), last = sh.getLastRow(), byId = {}, g = { visits: 0, ai: 0, aiToday: 0, devices: 0, last: "", ts: 0 }, total = 0, devices = 0, myList = [], myVisits = 0, multi = [];
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 7).getValues();
    for (var i = 0; i < v.length; i++) {
      if (!v[i][0]) continue;
      var id = String(v[i][1]), n = Number(v[i][2]) || 0, ts = Number(v[i][5]) || 0, lt = String(v[i][4]);
      var hl = String(v[i][6] || "").split(",").filter(Boolean);
      if (hl.length > 1) multi.push({ dev: String(v[i][0]), ids: hl, visits: n, last: lt, ts: ts });
      var isMine = mine.indexOf(String(v[i][0])) >= 0;
      if (isMine) { myVisits += n; continue; }   // my own devices: counted apart, not in the total
      total += n; devices++;
      var o = id ? (byId[id] = byId[id] || { id: id, visits: 0, today: 0, ai: 0, aiToday: 0, devices: 0, last: "", ts: 0 }) : g;
      o.visits += n; o.devices++;
      if (ts >= o.ts) { o.ts = ts; o.last = lt; }
    }
  }
  var todayIds = 0, is = visitIdDaySheet_(), il = is.getLastRow();
  if (il >= 2) {
    var iv = is.getRange(2, 1, il - 1, 3).getValues();
    for (var j = iv.length - 1; j >= 0; j--) {
      var d = String(iv[j][0]); if (d < today) break;
      var k = String(iv[j][1]), c = Number(iv[j][2]) || 0;
      if (d === today && byId[k] && c > 0) { byId[k].today = c; todayIds++; }
    }
  }
  var aiTotal = 0, aiToday = 0, aiUsers = {}, as = aiSheet_(), al = as.getLastRow();
  if (al >= 2) {
    var av = as.getRange(2, 1, al - 1, 4).getValues();
    for (var u = 0; u < av.length; u++) {
      var an = (Number(av[u][2]) || 0) + (Number(av[u][3]) || 0), ak = String(av[u][1]), isT = String(av[u][0]) === today;
      aiTotal += an; if (isT) { aiToday += an; if (an > 0) aiUsers[ak] = 1; }
      if (ak === "guest") { g.ai += an; if (isT) g.aiToday += an; }
      else if (byId[ak]) { byId[ak].ai += an; if (isT) byId[ak].aiToday += an; }
    }
  }
  var todayDevices = 0, vs = visitDevDaySheet_(), vl = vs.getLastRow();
  if (vl >= 2) {
    var vv = vs.getRange(2, 1, vl - 1, 3).getValues();
    for (var q = vv.length - 1; q >= 0; q--) {
      var dd = String(vv[q][0]); if (dd < today) break;
      if (dd === today && (Number(vv[q][2]) || 0) > 0 && mine.indexOf(String(vv[q][1])) < 0) todayDevices++;
    }
  }
  var hours = []; for (var h = 0; h < 24; h++) hours.push(0);
  var hs = visitHourSheet_(), hl = hs.getLastRow();
  if (hl >= 2) {
    var hf = Math.max(2, hl - 13), hv = hs.getRange(hf, 2, hl - hf + 1, 24).getValues();
    for (var r = 0; r < hv.length; r++) for (var x = 0; x < 24; x++) hours[x] += Number(hv[r][x]) || 0;
  }
  var ids = Object.keys(byId).map(function (k2) { return byId[k2]; }).sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });   // sorted by ID
  var ds = visitDaySheet_(), dl = ds.getLastRow(), days = [];
  if (dl >= 2) {
    var from = Math.max(2, dl - 6), dv = ds.getRange(from, 1, dl - from + 1, 3).getValues();
    for (var m = dv.length - 1; m >= 0; m--) days.push({ d: String(dv[m][0]), v: Number(dv[m][1]) || 0, g: Number(dv[m][2]) || 0 });
  }
  multi.sort(function (a, b) { return b.ts - a.ts; });
  return { ok: true, multi: multi.slice(0, 60), total: total, devices: devices, ids: ids, guest: g, days: days, today: today, todayDevices: todayDevices, todayIds: todayIds, hours: hours, myVisits: myVisits, aiTotal: aiTotal, aiToday: aiToday, aiUsersToday: Object.keys(aiUsers).length, mydevs: myList.sort(function (a, b) { return b.ts - a.ts; }).slice(0, 30), mine: mine.indexOf(String(dev || "")) >= 0 };
}
// admin only: the days one ID visited (newest first, max 60)
function getVisitDays_(pin, id) {
  if (!canView_(pin)) return { ok: false, error: "pin" };
  var sh = visitIdDaySheet_(), last = sh.getLastRow(), rows = [];
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 3).getValues();
    for (var i = v.length - 1; i >= 0 && rows.length < 60; i--) if (String(v[i][1]) === id && (Number(v[i][2]) || 0) > 0) rows.push({ d: String(v[i][0]), n: Number(v[i][2]) || 0, a: 0 });
  }
  var as = aiSheet_(), al = as.getLastRow();
  if (al >= 2) {
    var av = as.getRange(2, 1, al - 1, 4).getValues(), map = {};
    rows.forEach(function (r) { map[r.d] = r; });
    for (var u = av.length - 1; u >= 0; u--) if (String(av[u][1]) === id) {
      var d2 = String(av[u][0]), an = (Number(av[u][2]) || 0) + (Number(av[u][3]) || 0);
      if (map[d2]) map[d2].a += an; else if (an > 0) { var nr = { d: d2, n: 0, a: an }; map[d2] = nr; rows.push(nr); }
    }
    rows.sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : 0; });
    rows = rows.slice(0, 60);
  }
  return { ok: true, id: id, rows: rows };
}

// =====================================================================================================
//  Topics, table and subject settings typed on the website.  Tab "Topics" (one text per key).
// =====================================================================================================
function topicSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Topics");
  if (!sh) {
    sh = ss.insertSheet("Topics");
    sh.getRange("A:C").setNumberFormat("@");
    sh.getRange(1, 1, 1, 3).setValues([["Subject", "Text", "Updated"]]); sh.setFrozenRows(1);
  }
  return sh;
}
// everybody reads this: { key: "text" }
function getTopics_() {
  var cache = CacheService.getScriptCache(), hit = cache.get("topics");
  if (hit) return JSON.parse(hit);
  var sh = topicSheet_(), last = sh.getLastRow(), items = {};
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 2).getValues();
    for (var i = 0; i < v.length; i++) if (v[i][0] && v[i][1]) items[String(v[i][0])] = String(v[i][1]);
  }
  var out = { ok: true, items: items };
  try { cache.put("topics", JSON.stringify(out), 60); } catch (e) {}
  return out;
}
// admin only. b = {pin, subject, text}   empty text = back to the original
function setTopics_(b) {
  if (b.pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var id = String(b.subject || "");
  if (!/^[a-z0-9_-]{1,20}$/.test(id)) return { ok: false, error: "subject" };
  var text = String(b.text == null ? "" : b.text).slice(0, 20000);
  var sh = topicSheet_(), last = sh.getLastRow(), row = 0;
  if (last >= 2) {
    var ids = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) { row = i + 2; break; }
  }
  if (!text.trim()) { if (row) sh.deleteRow(row); }
  else sh.getRange(row || (last + 1), 1, 1, 3).setValues([[id, text, Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a")]]);
  CacheService.getScriptCache().remove("topics");
  return { ok: true };
}

// =====================================================================================================
//  Front list ("Which file do you want?") and student names.  Tabs "FrontItems" and "Names".
// =====================================================================================================
var COVER_FOLDER_ID = "17UsztoO1QtThje7NK-OXXvJ0X206YEdx";   // Drive folder of custom cover pages ("Add to list" lists it and uploads into it)
function frontSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("FrontItems");
  if (!sh) { sh = ss.insertSheet("FrontItems"); sh.getRange("A:C").setNumberFormat("@"); sh.getRange(1, 1, 1, 4).setValues([["Id", "Order", "Json", "Updated"]]); sh.setFrozenRows(1); }
  return sh;
}
function frontRows_() {   // [{row, id, ord, item}] newest first
  var sh = frontSheet_(), last = sh.getLastRow(), out = [];
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 3).getValues();
    for (var i = 0; i < v.length; i++) {
      try { var it = JSON.parse(String(v[i][2])); if (it && v[i][0]) out.push({ row: i + 2, id: String(v[i][0]), ord: Number(v[i][1]) || 0, item: it }); } catch (e) {}
    }
  }
  return out.sort(function (a, b) { return b.ord - a.ord; });
}
function getFront_() {
  var cache = CacheService.getScriptCache(), hit = cache.get("front");
  if (hit) return JSON.parse(hit);
  var out = { ok: true, items: frontRows_().map(function (r) { return r.item; }) };
  try { cache.put("front", JSON.stringify(out), 60); } catch (e) {}
  return out;
}
function cleanFront_(it) {
  if (!it || !/^[A-Za-z0-9]{3,24}$/.test(String(it.id || "")) || !/^[-\w]{10,80}$/.test(String(it.did || ""))) return null;
  var f = []; (it.fields || []).slice(0, 30).forEach(function (k) { k = String(k).slice(0, 60); if (k) f.push(k); });
  var th = String(it.thumb || ""); if (!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(th) || th.length > 40000) th = "";   // old style: small picture kept in the cell
  var tid = String(it.thumbId || ""); if (!/^[-\w]{10,}$/.test(tid)) tid = "";   // new style: Drive id of the preview picture (stored in the Previews sub-folder)
  return { id: String(it.id), title: String(it.title || "").slice(0, 80), desc: String(it.desc || "").slice(0, 120), kind: it.kind === "cover" ? "cover" : "file",
    did: String(it.did), fname: String(it.fname || "").slice(0, 120), mime: String(it.mime || "").slice(0, 100), fields: f, thumb: th, thumbId: tid };
}
// admin only. b = {pin, op:"set"|"del"|"up", item | id}
function setFront_(b) {
  if (b.pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var sh = frontSheet_(), rows = frontRows_(), now = Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a");
  if (b.op === "set") {
    var it = cleanFront_(b.item); if (!it || !it.title) return { ok: false, error: "item" };
    var cur = rows.filter(function (r) { return r.id === it.id; })[0], rg;
    if (cur) { rg = sh.getRange(cur.row, 1, 1, 4); rg.setNumberFormat("@"); rg.setValues([[it.id, String(cur.ord), JSON.stringify(it), now]]); }
    else { rg = sh.getRange(sh.getLastRow() + 1, 1, 1, 4); rg.setNumberFormat("@"); rg.setValues([[it.id, String(new Date().getTime()), JSON.stringify(it), now]]); }
  } else if (b.op === "del") {
    var d = rows.filter(function (r) { return r.id === String(b.id); })[0]; if (d) sh.deleteRow(d.row);
  } else if (b.op === "up") {
    var i = -1; for (var k = 0; k < rows.length; k++) if (rows[k].id === String(b.id)) i = k;
    if (i > 0) {
      var a = rows[i], c = rows[i - 1];
      sh.getRange(a.row, 2).setValue(String(c.ord)); sh.getRange(c.row, 2).setValue(String(a.ord));
    }
  } else return { ok: false, error: "op" };
  CacheService.getScriptCache().remove("front");
  return { ok: true };
}

// admin only. b = {pin, name, data(base64)}: saves a cover-page .docx into COVER_FOLDER_ID and makes it "anyone with the link" readable
function coverUpload_(b) {
  if (String(b.pin || "") !== ADMIN_PIN) return { ok: false, error: "pin" };
  try {
    var name = String(b.name || "cover.docx").replace(/[\\\/|\r\n]/g, " ").trim().slice(0, 120);
    var mime = /\.docx$/i.test(name) ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : String(b.mime || "application/octet-stream").slice(0, 100);
    var bytes = Utilities.base64Decode(String(b.data || ""));
    if (!bytes.length) return { ok: false, error: "The file is empty." };
    if (bytes.length > 15 * 1024 * 1024) return { ok: false, error: "The file is too big (max 15 MB)." };
    var folder = DriveApp.getFolderById(COVER_FOLDER_ID);
    var f = folder.createFile(Utilities.newBlob(bytes, mime, name));
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
    try { CacheService.getScriptCache().remove("fo2" + COVER_FOLDER_ID); } catch (e) {}   // so the folder list shows the new file at once on every device
    return { ok: true, id: f.getId(), name: f.getName() };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

// the "Previews" sub-folder inside COVER_FOLDER_ID (created on first use) — keeps preview pictures out of the cover-page list
function coverPreviews_() {
  var root = DriveApp.getFolderById(COVER_FOLDER_ID), it = root.getFoldersByName("Previews");
  return it.hasNext() ? it.next() : root.createFolder("Previews");
}
// true when the file/folder is inside COVER_FOLDER_ID (up to 4 levels deep: Previews, etc.)
function inCoverFolder_(item) {
  var q = [item];
  for (var d = 0; d < 4 && q.length; d++) {
    var nq = [];
    for (var i = 0; i < q.length; i++) {
      var ps = q[i].getParents();
      while (ps.hasNext()) { var p = ps.next(); if (p.getId() === COVER_FOLDER_ID) return true; nq.push(p); }
    }
    q = nq;
  }
  return false;
}
// admin only. b = {pin, name, data(base64 JPEG), old(optional preview id to replace)} -> {ok, id}
function coverThumb_(b) {
  if (String(b.pin || "") !== ADMIN_PIN) return { ok: false, error: "pin" };
  try {
    var bytes = Utilities.base64Decode(String(b.data || ""));
    if (!bytes.length) return { ok: false, error: "The preview picture is empty." };
    if (bytes.length > 500 * 1024) return { ok: false, error: "The preview picture is too big." };
    var nm = String(b.name || "preview.jpg").replace(/[\\\/|\r\n]/g, " ").replace(/\.(png|jpe?g)$/i, "") + ".jpg";
    var f = coverPreviews_().createFile(Utilities.newBlob(bytes, "image/jpeg", nm.slice(0, 140)));
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
    if (b.old) { try { var of = DriveApp.getFileById(String(b.old)); if (inCoverFolder_(of)) of.setTrashed(true); } catch (e) {} }   // old preview: move to trash
    return { ok: true, id: f.getId() };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
// admin only. b = {pin, id (front-list item id), did (Word file id), thumbId (preview id)}: removes the item from the list AND moves its Drive file + preview to Drive trash
function coverDelete_(b) {
  if (String(b.pin || "") !== ADMIN_PIN) return { ok: false, error: "pin" };
  try {
    var id = String(b.id || "");
    if (!/^[A-Za-z0-9]{3,24}$/.test(id)) return { ok: false, error: "Unknown item." };
    var del = setFront_({ pin: b.pin, op: "del", id: id });
    if (!del || !del.ok) return { ok: false, error: (del && del.error) || "Could not remove it from the list." };
    var trashed = [];
    [b.did, b.thumbId].forEach(function (x) {
      x = String(x || ""); if (!/^[-\w]{10,}$/.test(x)) return;
      try { var f = DriveApp.getFileById(x); if (inCoverFolder_(f)) { f.setTrashed(true); trashed.push(x); } } catch (e) {}
    });
    try { CacheService.getScriptCache().remove("fo2" + COVER_FOLDER_ID); } catch (e) {}
    return { ok: true, trashed: trashed };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function nameSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("Names");
  if (!sh) { sh = ss.insertSheet("Names"); sh.getRange("A:C").setNumberFormat("@"); sh.getRange(1, 1, 1, 3).setValues([["ID", "Name", "Updated"]]); sh.setFrozenRows(1); }
  return sh;
}
function findName_(id) {
  var sh = nameSheet_(), last = sh.getLastRow();
  if (last >= 2) { var v = sh.getRange(2, 1, last - 1, 2).getValues(); for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim() === id && String(v[i][1]).trim()) return String(v[i][1]).trim(); }
  var qs = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("QuizLog");   // backup: names typed in the Ask-bear quiz
  if (qs && qs.getLastRow() >= 2) { var q = qs.getRange(2, 2, qs.getLastRow() - 1, 2).getValues(); for (var j = q.length - 1; j >= 0; j--) if (String(q[j][0]).trim() === id && String(q[j][1]).trim()) return String(q[j][1]).trim(); }
  return "";
}
function getName_(id) {
  if (!/^\d{8}$/.test(id)) return { ok: false };
  var cache = CacheService.getScriptCache(), hit = cache.get("nm" + id);
  var n = (hit && hit !== "none") ? hit : findName_(id);
  if (!n && hit !== "none" && EMAIL_FORMAT) {   // same Google directory the profile picture uses
    var p = dirPerson_(EMAIL_FORMAT.replace("{id}", id).toLowerCase()), ns = (p && p.names) || [];
    for (var i = 0; i < ns.length; i++) if (ns[i].displayName) { n = String(ns[i].displayName); break; }
  }
  try { cache.put("nm" + id, n || "none", n ? 21600 : 3600); } catch (e) {}
  return n ? { ok: true, name: n } : { ok: false };
}
// one person from the Google directory, or null
function dirPerson_(email) {
  try {
    var r = People.People.searchDirectoryPeople({
      query: email,
      readMask: "names,emailAddresses",
      sources: ["DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE", "DIRECTORY_SOURCE_TYPE_DOMAIN_CONTACT"],
      pageSize: 5
    });
    var list = r.people || [];
    for (var i = 0; i < list.length; i++) {
      var ems = list[i].emailAddresses || [];
      for (var j = 0; j < ems.length; j++) if (String(ems[j].value || "").toLowerCase() === email) return list[i];
    }
    return list.length === 1 ? list[0] : null;
  } catch (e) { return null; }
}
// anybody (sent when someone types ID + name); the first name saved for an ID stays
function saveName_(b) {
  var id = String(b.id || ""), name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!/^\d{8}$/.test(id) || name.length < 2) return { ok: false };
  if (findName_(id)) return { ok: true };
  var sh = nameSheet_(), rg = sh.getRange(sh.getLastRow() + 1, 1, 1, 3);
  rg.setNumberFormat("@"); rg.setValues([[id, name, Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a")]]);
  return { ok: true };
}

// =====================================================================================================
//  Import public Drive folders (any account) as notes.  Only "Anyone with the link" items are listed or sent.
// =====================================================================================================
function isPublic_(item) {
  try { var a = item.getSharingAccess(); return a === DriveApp.Access.ANYONE || a === DriveApp.Access.ANYONE_WITH_LINK; } catch (e) { return false; }
}
// public itself, or inside a public folder (sharing is inherited)
function publicChain_(item) {
  if (isPublic_(item)) return true;
  var cur = item;
  for (var i = 0; i < 8; i++) {
    var ps = cur.getParents();
    if (!ps.hasNext()) return false;
    cur = ps.next();
    if (isPublic_(cur)) return true;
  }
  return false;
}
// a "/" inside a Drive name would be read as a folder separator: swap it for a look-alike character
function safe_(n) { return String(n).replace(/\//g, "\u2215"); }
function fileRow_(f, path) {
  var mt = f.getMimeType(), name = safe_(f.getName()), native = mt.indexOf("application/vnd.google-apps") === 0;
  if (native) {
    if (mt.indexOf("folder") > -1 || mt.indexOf("shortcut") > -1 || mt.indexOf("form") > -1) return null;
    if (!/\.pdf$/i.test(name)) name += ".pdf";
    mt = "application/pdf";
  }
  return { p: (path ? path + "/" : "") + name, id: f.getId(), t: f.getLastUpdated().getTime(), s: native ? 0 : f.getSize(), m: mt };
}
function walkFolder_(folder, path, out, depth) {
  var it = folder.getFiles();
  while (it.hasNext() && out.length < FOLDER_MAX_FILES) { var r = fileRow_(it.next(), path); if (r) out.push(r); }
  if (depth >= FOLDER_MAX_DEPTH) return;
  var fs = folder.getFolders();
  while (fs.hasNext() && out.length < FOLDER_MAX_FILES) { var sub = fs.next(); walkFolder_(sub, path + "/" + safe_(sub.getName()), out, depth + 1); }
}
// GET ?folder=ID  ->  { ok, name, files:[{p:"Root/Sub/file.pdf", id, t, s, m}] }   (ID can also be a single file)
function listFolder_(id, fresh) {   // fresh (admin only): skip the 10-minute cache, so a new upload shows at once
  try {
    if (!/^[\w-]{10,}$/.test(id)) return { ok: false, error: "id" };
    var cache = CacheService.getScriptCache(), hit = fresh ? null : cache.get("fo2" + id);
    if (hit) return JSON.parse(hit);
    var out = [], name = "", root = null;
    try { root = DriveApp.getFolderById(id); } catch (e) { root = null; }
    if (root) {
      if (!publicChain_(root)) return { ok: false, error: "private" };
      name = safe_(root.getName()); walkFolder_(root, name, out, 0);
    } else {
      var f = DriveApp.getFileById(id);
      if (!publicChain_(f)) return { ok: false, error: "private" };
      var r = fileRow_(f, ""); if (r) out.push(r); name = f.getName();
    }
    var res = { ok: true, name: name, files: out };
    try { cache.put("fo2" + id, JSON.stringify(res), 600); } catch (e) {}
    return res;
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
}
// GET ?dfile=ID  ->  the file as base64 text ("denied" if it is not public)
function getDriveFileB64_(id) {
  try {
    if (!/^[\w-]{10,}$/.test(id)) return "denied";
    var f = DriveApp.getFileById(id);
    if (!publicChain_(f)) return "denied";
    var blob = f.getMimeType().indexOf("application/vnd.google-apps") === 0 ? f.getAs("application/pdf") : f.getBlob();
    return Utilities.base64Encode(blob.getBytes());
  } catch (err) { return "denied"; }
}

// ===== NOTIFICATIONS (ntfy app) + LOGIN SOURCE =====
var NTFY_ORDERS = "bear-orders-x7k2q9", NTFY_VISITS = "bear-visits-x7k2q9";   // CHANGE x7k2q9 to your own random letters (same in the ntfy app)
function ntfyHeaders_(h) {   // adds your free ntfy account token (so ntfy.sh does not rate-limit Google's shared servers)
  var t = PropertiesService.getScriptProperties().getProperty("NTFY_TOKEN");
  if (t) h.Authorization = "Bearer " + t;
  return h;
}
function P_() { return PropertiesService.getScriptProperties(); }
function sendNtfy_(topic, title, msg, pri, tags) {
  try { var r = UrlFetchApp.fetch("https://ntfy.sh/" + topic, { method: "post", payload: msg, muteHttpExceptions: true,
      headers: ntfyHeaders_({ Title: title, Priority: String(pri || 3), Tags: tags || "" }) });
    return "ntfy " + r.getResponseCode(); } catch (e) { return "ntfy error: " + e.message; }
}
function sendTg_(title, msg) {
  var tg = P_().getProperty("TG_TOKEN"), chat = P_().getProperty("TG_CHAT");
  if (!tg || !chat) return "telegram not set up";
  try { var r = UrlFetchApp.fetch("https://api.telegram.org/bot" + tg + "/sendMessage", { method: "post", contentType: "application/json", muteHttpExceptions: true,
      payload: JSON.stringify({ chat_id: chat, text: title + "\n" + msg }) });
    return "telegram " + r.getResponseCode(); } catch (e) { return "telegram error: " + e.message; }
}
// run ONCE (after pasting the two values), then DELETE them from this line again
function setTelegram() { var P = P_(); P.setProperty("TG_TOKEN", "PASTE_BOT_TOKEN"); P.setProperty("TG_CHAT", "PASTE_CHAT_ID"); }
// run ONCE: paste your ntfy token between the quotes, press Run, then DELETE the token from this line again
function setNtfyToken() { P_().setProperty("NTFY_TOKEN", "PASTE_TOKEN_HERE"); }

// each channel has its own settings: "n" = ntfy, "t" = Telegram.  mode: off | all | id | guest | new | watch | except (everyone except the IDs on the list)
function watchIds_(key) { try { return JSON.parse(P_().getProperty(key || "WATCH_IDS") || "[]"); } catch (e) { return []; } }
function chanCfg_(c) {
  var P = P_();
  if (c === "n") return { mode: P.getProperty("VISIT_NOTIFY") || "off", ids: watchIds_("WATCH_IDS"), orders: P.getProperty("ORDER_NOTIFY") !== "0" };
  return { mode: P.getProperty("TG_MODE") || "off", ids: watchIds_("TG_IDS"), orders: P.getProperty("TG_ORDERS") !== "0" };
}
function pass_(c, id, isNew) {
  var m = c.mode;
  return m === "all" || (m === "id" && !!id) || (m === "guest" && !id) || (m === "new" && !!isNew) || (m === "watch" && c.ids.indexOf(id) >= 0) || (m === "except" && c.ids.indexOf(id) < 0);
}
// kind: order | visit | login
function alert_(kind, id, isNew, title, msg, pri, tags, topic) {
  var n = chanCfg_("n"), t = chanCfg_("t");
  if (kind === "order") { if (n.orders) sendNtfy_(topic, title, msg, pri, tags); if (t.orders) sendTg_(title, msg); return; }
  if (pass_(n, id, isNew)) sendNtfy_(topic, title, msg, pri, tags);
  if (pass_(t, id, isNew)) sendTg_(title, msg);
}
function notifyOrder_(text) { alert_("order", "", false, "New print order!", text, 5, "bear,tada,moneybag", NTFY_ORDERS); }
function notifyVisit_(id, isNew) {
  var nm = ""; try { nm = id ? (getName_(id).name || "") : ""; } catch (e) {}
  alert_("visit", id, isNew, id ? "Visit: " + id + (nm ? " · " + nm : "") : "Guest visit", isNew ? "New device" : "Returning visitor", 3, "eyes", NTFY_VISITS);
}
// run ONE of these from the editor's function dropdown to choose the visit alerts
function visitsOff()     { PropertiesService.getScriptProperties().setProperty("VISIT_NOTIFY", "off"); }
function visitsAll()     { PropertiesService.getScriptProperties().setProperty("VISIT_NOTIFY", "all"); }
function visitsIdOnly()  { PropertiesService.getScriptProperties().setProperty("VISIT_NOTIFY", "id"); }
function visitsNewOnly() { PropertiesService.getScriptProperties().setProperty("VISIT_NOTIFY", "new"); }

// website tells us HOW a student entered their ID: b = {id, via}. via = ai-button | profile-icon | ai-window-profile | quiz
function logLogin_(b) {
  var id = String(b.id || ""), via = String(b.via || "").slice(0, 30);
  if (!/^\d{8}$/.test(id)) return { ok: false };
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("Logins");
  if (!sh) { sh = ss.insertSheet("Logins"); sh.getRange("A:C").setNumberFormat("@"); sh.getRange(1, 1, 1, 3).setValues([["Time", "ID", "Via"]]); sh.setFrozenRows(1); }
  var t = Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a");
  sh.getRange(sh.getLastRow() + 1, 1, 1, 3).setValues([[t, id, via]]);
  var nm = ""; try { nm = getName_(id).name || ""; } catch (e) {}
  alert_("login", id, true, "Login: " + id + (nm ? " · " + nm : ""), "via " + via, 3, "key", NTFY_VISITS);
  return { ok: true };
}

// ===== alert settings, edited from the Admin page (PIN needed) =====
function getNotify_(pin) {
  if (pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var n = chanCfg_("n"), t = chanCfg_("t");
  return { ok: true, n: n, t: t, tgReady: !!(P_().getProperty("TG_TOKEN") && P_().getProperty("TG_CHAT")), mode: n.mode, ids: n.ids, orders: n.orders };
}
function cleanCfg_(o) {
  o = o || {};
  var mode = String(o.mode || "off");
  if (["off", "all", "id", "guest", "new", "watch", "except"].indexOf(mode) < 0) mode = "off";
  var ids = (o.ids || []).map(String).filter(function (x, i, a) { return /^\d{8}$/.test(x) && a.indexOf(x) === i; }).slice(0, 200);
  return { mode: mode, ids: ids, orders: !(o.orders === false || o.orders === "0") };
}
function setNotify_(b) {
  if (b.pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var P = P_(), n = cleanCfg_(b.n || { mode: b.mode, ids: b.ids, orders: b.orders });
  P.setProperty("ORDER_NOTIFY", n.orders ? "1" : "0"); P.setProperty("VISIT_NOTIFY", n.mode); P.setProperty("WATCH_IDS", JSON.stringify(n.ids));
  if (b.t) { var t = cleanCfg_(b.t); P.setProperty("TG_ORDERS", t.orders ? "1" : "0"); P.setProperty("TG_MODE", t.mode); P.setProperty("TG_IDS", JSON.stringify(t.ids)); }
  return { ok: true };
}

// ===== admin: who logged in (reads the "Logins" tab) + ntfy test =====
function getLogins_(pin) {
  if (pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Logins"), out = [], by = {}, total = 0;
  if (sh && sh.getLastRow() >= 2) {
    var last = sh.getLastRow(), v = sh.getRange(2, 1, last - 1, 3).getValues();
    total = v.length;
    for (var i = 0; i < v.length; i++) { var id = String(v[i][1]); if (id) by[id] = (by[id] || 0) + 1; }
    for (var k = v.length - 1; k >= 0 && out.length < 150; k--) out.push({ t: String(v[k][0]), id: String(v[k][1]), via: String(v[k][2]) });
  }
  var ids = Object.keys(by).map(function (k) { return { id: k, n: by[k] }; }).sort(function (a, b) { return b.n - a.n; });
  return { ok: true, total: total, ids: ids, rows: out };
}
// sends a test through ntfy (both topics) and Telegram and tells you what each answered
function ntfyTest_(b) {
  if (b.pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var res = [];
  if (b.only !== "tg") [NTFY_ORDERS, NTFY_VISITS].forEach(function (t) { res.push(t.split("-")[1] + ": " + sendNtfy_(t, "Test alert", "Test from the Admin page", 4, "white_check_mark")); });
  if (b.only !== "ntfy") res.push(sendTg_("Test alert", "Test from the Admin page"));
  return { ok: true, res: res };
}
// run this ONCE from the editor (Run button) so Google asks permission to contact ntfy.sh
function authorizeNtfy() { Logger.log(UrlFetchApp.fetch("https://ntfy.sh/" + NTFY_VISITS, { method: "post", payload: "authorized", muteHttpExceptions: true }).getResponseCode()); }

// =====================================================================================================
//  OPTIONAL PASSWORD FOR A STUDENT ID  (set / log in / remove / forgot = sign in with the university Google account)
//  Nothing is forced: an ID without a password works exactly as before.
//  SETUP (once): Google Cloud Console > APIs & Services > Credentials > Create credentials > OAuth client ID > "Web application".
//   Authorized JavaScript origins: https://utsobghosh.github.io  and  http://127.0.0.1:5500 (for testing).  Copy the "Client ID" and paste it in
//   GOOGLE_CLIENT_ID below AND in ask-bear.js (GCLIENT).  Set AUTH_SECRET to any long random text.  Then Deploy > New version.
//  Passwords are never stored as text: only a salted hash is kept in the "Passwords" tab.
// =====================================================================================================

var GOOGLE_CLIENT_ID = "300879992860-bqvcpmr9fcml4a0i9d6balg21bf9opeg.apps.googleusercontent.com";
var AUTH_SECRET = PropertiesService.getScriptProperties().getProperty("AUTH_SECRET") || Utilities.getUuid();
var UNI_DOMAIN       = "uap-bd.edu";

function pwSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("Passwords");
  if (!sh) { sh = ss.insertSheet("Passwords"); sh.getRange("A:D").setNumberFormat("@"); sh.getRange(1, 1, 1, 4).setValues([["ID", "Salt", "Hash", "Set on"]]); sh.setFrozenRows(1); }
  return sh;
}
function pwRow_(id) {
  var sh = pwSheet_(), last = sh.getLastRow();
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 3).getValues();
    for (var i = 0; i < v.length; i++) if (String(v[i][0]) === id) return { sh: sh, row: i + 2, salt: String(v[i][1]), hash: String(v[i][2]) };
  }
  return { sh: sh, row: 0 };
}
function hex_(bytes) { return bytes.map(function (b) { return ("0" + (b & 255).toString(16)).slice(-2); }).join(""); }
function hashPw_(salt, pw) { var h = salt + "|" + pw; for (var i = 0; i < 400; i++) h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt)); return h; }
function tokenFor_(id, salt) { return hex_(Utilities.computeHmacSha256Signature(salt + "|" + id, AUTH_SECRET)); }
function tokOk_(id, tok) {       // true when the ID has no password, or the device holds a valid login token
  if (!okId_(id)) return true;
  var r = pwRow_(id); if (!r.row) return true;
  return String(tok || "") !== "" && String(tok) === tokenFor_(id, r.salt);
}
function googleId_(cred) {       // confirms a Google sign-in and reads the ID from  12345678@uap-bd.edu
  if (!GOOGLE_CLIENT_ID) return { err: "setup" };
  try {
    var resp = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(String(cred || "")), { muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) return { err: "token" };
    var t = JSON.parse(resp.getContentText());
    if (t.aud !== GOOGLE_CLIENT_ID || !(t.email_verified === true || t.email_verified === "true")) return { err: "token" };
    var m = String(t.email || "").toLowerCase().match(/^(\d{8})@(.+)$/);
    if (!m || m[2] !== UNI_DOMAIN) return { err: "email" };
    return { id: m[1] };
  } catch (e) { return { err: "token" }; }
}
function pwLog_(id, act, how, from) {       // history of the password flows: started / code sent / confirmed / failed / added / changed / removed, plus HOW (Google, emailed code, this device) and which profile ID the person was using
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("PwLog");
  if (!sh) { sh = ss.insertSheet("PwLog"); sh.getRange("A:E").setNumberFormat("@"); sh.getRange(1, 1, 1, 5).setValues([["Time", "ID", "Action", "How", "From profile"]]); sh.setFrozenRows(1); }
  else if (sh.getLastColumn() < 5) { sh.getRange("D:E").setNumberFormat("@"); sh.getRange(1, 4, 1, 2).setValues([["How", "From profile"]]); }
  var rg = sh.getRange(sh.getLastRow() + 1, 1, 1, 5); rg.setNumberFormat("@"); rg.setValues([[Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a"), id, act, how || "", from || ""]]);
}
function pwList_(pin) {          // admin PIN only
  if (pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var nm = function (i) { try { return getName_(i).name || ""; } catch (e) { return ""; } };
  var ps = pwSheet_(), pl = ps.getLastRow(), active = [];
  if (pl >= 2) ps.getRange(2, 1, pl - 1, 4).getValues().forEach(function (v) { active.push({ id: String(v[0]), name: nm(String(v[0])), on: String(v[3]) }); });
  var ls = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("PwLog"), log = [], stuck = [], cnt = { added: 0, changed: 0, removed: 0, started: 0, failed: 0 };
  if (ls && ls.getLastRow() >= 2) {
    var rows = ls.getRange(2, 1, ls.getLastRow() - 1, 5).getValues(), open = {};
    rows.forEach(function (v) {
      var id = String(v[1]), act = String(v[2]), how = String(v[3] || ""), from = String(v[4] || ""), key = from || id;
      if (cnt[act] !== undefined) cnt[act]++;
      if (act === "started") open[key] = { id: key, t: String(v[0]), what: how, last: "" };
      else if (act === "added" || act === "changed" || act === "removed") { delete open[id]; if (from) delete open[from]; }
      else if (open[key]) open[key].last = act + (how ? " - " + how : "");
    });
    Object.keys(open).forEach(function (k) { var o = open[k]; stuck.push({ id: o.id, name: nm(o.id), t: o.t, what: o.what, last: o.last }); });   // started, never reached added / changed / removed
    rows.slice(-150).reverse().forEach(function (v) { log.push({ t: String(v[0]), id: String(v[1]), name: nm(String(v[1])), act: String(v[2]), how: String(v[3] || "") }); });
  }
  return { ok: true, active: active, added: cnt.added, changed: cnt.changed, removed: cnt.removed, started: cnt.started, failed: cnt.failed, stuck: stuck.slice(-40).reverse(), log: log };
}
// ---- Email code: an alternative to Google. A 6-digit code is mailed to ID@uap-bd.edu; typing it proves the student owns that mailbox.
//      Codes are kept (as a hash) in the cache for 10 minutes, 5 tries each. Limits: 1 mail per minute and 5 per hour for an ID, 60 per 6 hours in total (the daily mail quota is small).
//      The proof it gives ("mp") lasts 45 minutes and works wherever a Google sign-in ("cred") works: add / replace / remove a password, and the forgot-password login.
// Run this ONCE from the Apps Script editor: pick "authorizeMail" in the function list at the top and press Run. It mails a test line to YOU.
// (No "_" at the end on purpose: names ending in "_" are hidden from that list.) If your inbox gets the mail, the emailed 6-digit codes will work for students too.
// If it says "Specified permissions are not sufficient": open appsscript.json (Project Settings > "Show appsscript.json manifest file") and add
// "https://www.googleapis.com/auth/gmail.send" to the "oauthScopes" list, save, and Run again.
function authorizeMail() {
  var me = Session.getEffectiveUser().getEmail();
  GmailApp.sendEmail(me, "Test: emailed codes work", "If you can read this, the script is allowed to send the 6-digit codes.", { name: "Utsob's note zone", noReply: true });
  Logger.log("Sent a test mail to " + me + ". Check your inbox.");
}
function mailMac_(s) { return hex_(Utilities.computeHmacSha256Signature(s, AUTH_SECRET)); }
function mailProofId_(mp) {
  var p = String(mp || "").split("."); if (p.length !== 3 || !okId_(p[0])) return { err: "token" };
  if (!(Number(p[1]) > Date.now()) || mailMac_("mail|" + p[0] + "|" + p[1]) !== p[2]) return { err: "token" };
  return { id: p[0] };
}
function proofId_(b) { return b.mp ? mailProofId_(b.mp) : googleId_(b.cred); }
// Optional picture shown at the top of the code email: put the Google Drive file ID of a small square image here (leave "" for none).
var MAIL_LOGO_FILE_ID = "";
function mailCode_(id) {
  var cache = CacheService.getScriptCache();
  if (cache.get("mcs" + id)) return { ok: false, error: "wait" };
  var hr = Number(cache.get("mch" + id)) || 0, all = Number(cache.get("mcall")) || 0;
  if (hr >= 5 || all >= 60) return { ok: false, error: "limit" };
  var code = ("000000" + (parseInt(hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + AUTH_SECRET)).slice(0, 8), 16) % 1000000)).slice(-6);
  try {
    var plain = "Code requested\n\nYour verification code is:\n\n" + code + "\n\nIt works for ten minutes. If you did not ask for it, you can ignore this email.";
    var opt = { name: "Utsob's note zone", noReply: true };
    var html = '<div style="font-family:system-ui,Arial,sans-serif;max-width:420px">';
    if (MAIL_LOGO_FILE_ID) { try { opt.inlineImages = { logo: DriveApp.getFileById(MAIL_LOGO_FILE_ID).getBlob() }; html += '<img src="cid:logo" width="72" height="72" style="border-radius:50%;display:block;margin:0 0 12px">'; } catch (e2) {} }
    html += '<p style="margin:0 0 6px;font-size:15px">Code requested</p><p style="margin:0 0 4px;color:#555;font-size:14px">Your verification code is:</p><p style="font-size:34px;font-weight:700;letter-spacing:5px;margin:6px 0 10px">' + code + '</p><p style="color:#666;font-size:13px;margin:0">It works for ten minutes. If you did not ask for it, you can ignore this email.</p></div>';
    opt.htmlBody = html;
    GmailApp.sendEmail(id + "@" + UNI_DOMAIN, "Verification code: " + code, plain, opt);
  } catch (e) { return { ok: false, error: "mail" }; }
  cache.put("mcs" + id, "1", 60); cache.put("mch" + id, String(hr + 1), 3600); cache.put("mcall", String(all + 1), 21600);
  cache.put("mc" + id, JSON.stringify({ h: mailMac_("code|" + id + "|" + code), n: 0 }), 600);
  return { ok: true };
}
function mailVerify_(id, code) {
  var cache = CacheService.getScriptCache(), raw = cache.get("mc" + id); if (!raw) return { ok: false, error: "expired" };
  var e = JSON.parse(raw); if (e.n >= 5) { cache.remove("mc" + id); return { ok: false, error: "locked" }; }
  if (mailMac_("code|" + id + "|" + String(code || "").replace(/\D/g, "")) !== e.h) { e.n++; cache.put("mc" + id, JSON.stringify(e), 600); return { ok: false, error: "badcode" }; }
  cache.remove("mc" + id);
  var exp = Date.now() + 45 * 60 * 1000, r = pwRow_(id);
  return { ok: true, id: id, mp: id + "." + exp + "." + mailMac_("mail|" + id + "|" + exp), protected: !!r.row, tok: r.row ? tokenFor_(id, r.salt) : "" };
}
function handleAuth_(b) {        // called inside doPost while the script lock is held
  var a = String(b.action), id, r, g, why = /^(add|change|remove)$/.test(String(b.why)) ? String(b.why) : "", who = String(b.who || "").replace(/\D/g, "").slice(0, 8);
  function note_(i, act, how) { if (why) pwLog_(who || i || "?", act, how + (i && who && i !== who ? " [signed in as " + i + "]" : ""), who); }   // progress of a password add / change / remove, so the admin can see where someone got stuck
  var MCE = { wait: "asked again too fast", limit: "mail limit reached", mail: "mail could not be sent", badcode: "wrong code", expired: "code expired", locked: "too many wrong codes" };
  if (a === "auth_login") {
    id = String(b.id || ""); if (!okId_(id)) return { ok: false, error: "id" };
    var cache = CacheService.getScriptCache(), k = "pwf" + id, n = Number(cache.get(k)) || 0;
    if (n >= 6) return { ok: false, error: "locked" };
    r = pwRow_(id); if (!r.row) return { ok: true, protected: false };
    if (hashPw_(r.salt, String(b.pw || "")) === r.hash) { cache.remove(k); return { ok: true, protected: true, tok: tokenFor_(id, r.salt) }; }
    cache.put(k, String(n + 1), 600); return { ok: false, error: "wrong" };
  }
  if (a === "auth_google") {
    g = googleId_(b.cred); if (g.err) { note_("", "failed", why + ": Google " + g.err); return { ok: false, error: g.err }; }
    note_(g.id, "confirmed", why + ": Google");
    r = pwRow_(g.id); return { ok: true, id: g.id, protected: !!r.row, tok: r.row ? tokenFor_(g.id, r.salt) : "" };
  }
  if (a === "auth_mailcode") {
    id = String(b.id || ""); if (!okId_(id)) return { ok: false, error: "id" };
    r = mailCode_(id); note_(id, r.ok ? "code sent" : "failed", r.ok ? why : why + ": " + (MCE[r.error] || r.error)); return r;
  }
  if (a === "auth_mailverify") {
    id = String(b.id || ""); if (!okId_(id)) return { ok: false, error: "id" };
    r = mailVerify_(id, b.code); note_(id, r.ok ? "confirmed" : "failed", r.ok ? why + ": email code" : why + ": " + (MCE[r.error] || r.error)); return r;
  }
  if (a === "auth_note") {   // the person opened the add / replace / remove password box (once per 20 s per ID)
    if (why) { var ck = CacheService.getScriptCache(), nk = "pwn" + (who || "x"); if (!ck.get(nk)) { ck.put(nk, "1", 20); pwLog_(who || "?", "started", why, who); } }
    return { ok: true };
  }
  if (a === "auth_set") {
    g = proofId_(b); if (g.err) { pwLog_(who || "?", "failed", "save: " + g.err, who); return { ok: false, error: g.err }; }
    var pw = String(b.pw || ""); if (pw.length < 6 || pw.length > 100) { pwLog_(g.id, "failed", "save: password too short", who); return { ok: false, error: "short" }; }
    var salt = Utilities.getUuid(), vals = [[g.id, salt, hashPw_(salt, pw), Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a")]];
    r = pwRow_(g.id); var rg = r.sh.getRange(r.row || (r.sh.getLastRow() + 1), 1, 1, 4); rg.setNumberFormat("@"); rg.setValues(vals);
    CacheService.getScriptCache().remove("pwf" + g.id);
    pwLog_(g.id, r.row ? "changed" : "added", b.mp ? "email code" : "Google", who);
    return { ok: true, id: g.id, tok: tokenFor_(g.id, salt) };
  }
  if (a === "auth_remove") {
    id = String(b.id || "");
    if (b.cred || b.mp) { g = proofId_(b); if (g.err) { pwLog_(who || "?", "failed", "remove: " + g.err, who); return { ok: false, error: g.err }; } id = g.id; }
    if (!okId_(id)) return { ok: false, error: "id" };
    r = pwRow_(id); if (!r.row) return { ok: true };
    if (!b.cred && !b.mp && !(b.tok && String(b.tok) === tokenFor_(id, r.salt))) { pwLog_(id, "failed", "remove: not logged in on this device", who); return { ok: false, error: "auth" }; }
    r.sh.deleteRow(r.row); pwLog_(id, "removed", b.cred ? "Google" : b.mp ? "email code" : "this device (already logged in)", who); return { ok: true };
  }
  return { ok: false };
}

// =====================================================================================================
//  Live presence: "Active now" + "time used today" (Admin → Visitors).  The website sends a heartbeat about every 40 s while a page is
//  visible and being used.  Live numbers sit in the cache (fast); each device's row in the "LiveTime" tab is saved every ~5 minutes.
// =====================================================================================================
var LIVE_ACTIVE_MS = 100000;   // active = a heartbeat in the last 100 seconds
function liveSheet_() { return tabText_("LiveTime", ["Date", "Device", "ID", "Seconds", "First", "Last", "InApp", "Where"]); }
function topMap_(m, n) { var ks = Object.keys(m || {}).sort(function (a, b) { return m[b] - m[a]; }).slice(0, n), o = {}; ks.forEach(function (k) { o[k] = Math.round(m[k] * 10) / 10; }); return o; }
function addMap_(a, b, mx) { Object.keys(b || {}).forEach(function (k) { a[k] = mx ? Math.max(a[k] || 0, b[k]) : (a[k] || 0) + b[k]; }); return a; }
function cacheGet_(cache, key, day) { try { var e = JSON.parse(cache.get(key) || "null"); return e && e.d === day ? e : null; } catch (x) { return null; } }
function hb_(p) {
  var dev = String(p.dev || ""), id = String(p.id || "");
  if (!/^[a-z0-9]{10,24}$/.test(dev)) return json_({ ok: false });
  if (!/^\d{8}$/.test(id)) id = "";
  var w = String(p.w || "").replace(/[\u0000-\u001f]/g, " ").slice(0, 60);   // where the person is: which file / screen
  var now = Date.now(), day = Utilities.formatDate(new Date(now), "Asia/Dhaka", "yyyy-MM-dd");
  var cache = CacheService.getScriptCache(), key = "hb:" + dev, iab = String(p.iab) === "1";
  var e = cacheGet_(cache, key, day) || { d: day, s: 0, f: now, l: 0, i: id, a: 0, r: 0, w: 0, m: {} };
  var dt = Math.max(0, Math.min(Number(p.dt) || 0, 90));
  dt = (e.l && dt) ? Math.min(dt, (now - e.l) / 1000 + 2) : 0;
  var prevId = e.i, pre = (id && !prevId) ? e.s : 0, preMap = pre ? addMap_({}, e.m) : null;   // a guest device that logs in: its earlier time moves to the ID
  e.s += dt; e.l = now; if (id) e.i = id; if (iab) e.a = 1;
  e.m = e.m || {}; if (dt > 0 && w) e.m[w] = (e.m[w] || 0) + dt; if (Object.keys(e.m).length > 20) e.m = topMap_(e.m, 12);
  if (!e.r || now - e.w > 300000) liveSave_(e, dev);
  cache.put(key, JSON.stringify(e), 21600);
  if (id) liveId_(cache, id, now, day, dt, iab, pre, w, preMap);
  return json_({ ok: true });
}
// time of one ID: the same ID open on several devices is counted ONCE (wall-clock time), not added up.
// e.c = the moment up to which this ID's time is already counted; each heartbeat only adds the part of its interval after that.
function liveId_(cache, id, now, day, dt, iab, pre, w, preMap) {
  var key = "hbid:" + id, e = cacheGet_(cache, key, day) || { d: day, s: 0, f: now, l: 0, i: id, a: 0, r: 0, w: 0, c: 0, m: {} };
  var credit = 0;
  if (dt > 0) credit = Math.max(0, now - Math.max(now - dt * 1000, e.c || 0)) / 1000;
  e.s += credit + (pre || 0); if (dt > 0) e.c = now; e.l = now; if (iab) e.a = 1;
  e.m = e.m || {}; if (credit > 0 && w) e.m[w] = (e.m[w] || 0) + credit; if (preMap) addMap_(e.m, preMap); if (Object.keys(e.m).length > 20) e.m = topMap_(e.m, 12);
  if (!e.r || now - e.w > 300000) liveSave_(e, "id:" + id);   // rows whose Device is "id:12345678" hold the per-ID time
  cache.put(key, JSON.stringify(e), 21600);
}
// writes (or first creates) this device's row for today; a new row is made under the lock, later saves need no lock
function liveSave_(e, dev) {
  var sh = liveSheet_(), lock = null, wj = JSON.stringify(topMap_(e.m || {}, 12));
  try {
    if (e.r && String(sh.getRange(e.r, 2).getValue()) !== dev) e.r = 0;   // the row moved or was deleted: look it up again
    if (!e.r) {
      lock = LockService.getScriptLock(); if (!lock.tryLock(4000)) { lock = null; return; }
      var yst = Utilities.formatDate(new Date(Date.now() - 86400000), "Asia/Dhaka", "yyyy-MM-dd"), l0 = sh.getLastRow();   // only yesterday and today are kept
      if (l0 >= 2 && String(sh.getRange(2, 1).getValue()) < yst) {
        var d0 = sh.getRange(2, 1, l0 - 1, 1).getValues(), n0 = 0; while (n0 < d0.length && String(d0[n0][0]) < yst) n0++;
        if (n0) sh.deleteRows(2, n0);
      }
      var last = sh.getLastRow();
      if (last >= 2) {
        var v = sh.getRange(2, 1, last - 1, 8).getValues();
        for (var i = v.length - 1; i >= 0; i--) {
          var d = String(v[i][0]); if (d < e.d) break;
          if (d === e.d && String(v[i][1]) === dev) {   // cache was lost: carry on from the saved row
            e.r = i + 2; var sv = Number(v[i][3]) || 0, fv = Number(v[i][4]) || 0;
            if (sv > e.s) e.s = sv; if (fv && fv < e.f) e.f = fv;
            try { e.m = addMap_(e.m || {}, JSON.parse(String(v[i][7] || "{}")), true); } catch (y) {}
            wj = JSON.stringify(topMap_(e.m || {}, 12)); break;
          }
        }
      }
      if (!e.r) {
        e.r = Math.max(2, last + 1); sh.getRange(e.r, 1, 1, 8).setValues([[e.d, dev, e.i, Math.round(e.s), e.f, e.l, e.a, wj]]); e.w = e.l;
        if (!sh.getRange(1, 8).getValue()) sh.getRange(1, 8).setValue("Where");
        return;
      }
    }
    sh.getRange(e.r, 3, 1, 6).setValues([[e.i, Math.round(e.s), e.f, e.l, e.a, wj]]); e.w = e.l;
  } catch (x) {
  } finally { if (lock) { try { lock.releaseLock(); } catch (y) {} } }
}
function getLive_(pin, back) {
  if (!canView_(pin)) return { ok: false, error: "pin" };
  var now = Date.now(), today = Utilities.formatDate(new Date(now), "Asia/Dhaka", "yyyy-MM-dd");
  var day = back ? Utilities.formatDate(new Date(now - 86400000), "Asia/Dhaka", "yyyy-MM-dd") : today;   // back = yesterday
  var sh = liveSheet_(), last = sh.getLastRow(), dv = {}, iv = {};   // dv = devices, iv = per-ID rows
  function mix(m, k, s, f, l, a, id, wm) {
    var o = m[k] = m[k] || { s: 0, f: 0, l: 0, a: 0, id: "", m: {} };
    o.s = Math.max(o.s, s); if (f && (!o.f || f < o.f)) o.f = f; o.l = Math.max(o.l, l); if (a) o.a = 1; if (id) o.id = id; addMap_(o.m, wm, true);
  }
  if (last >= 2) {
    var v = sh.getRange(2, 1, last - 1, 8).getValues();
    for (var i = v.length - 1; i >= 0; i--) {
      var d = String(v[i][0]); if (d < day) break; if (d !== day) continue;
      var key = String(v[i][1]), isId = key.indexOf("id:") === 0, wm = {};
      try { wm = JSON.parse(String(v[i][7] || "{}")); } catch (x) {}
      mix(isId ? iv : dv, isId ? key.slice(3) : key, Number(v[i][3]) || 0, Number(v[i][4]) || 0, Number(v[i][5]) || 0, Number(v[i][6]) || 0, isId ? "" : String(v[i][2]), wm);
    }
  }
  var cache = CacheService.getScriptCache();   // the cache holds the newest numbers (the sheet is saved every ~5 min)
  [[dv, "hb:"], [iv, "hbid:"]].forEach(function (pair) {
    var m = pair[0], pre = pair[1], ks = Object.keys(m);
    for (var c = 0; c < ks.length; c += 90) {
      var keys = ks.slice(c, c + 90).map(function (k) { return pre + k; }), got = cache.getAll(keys);
      keys.forEach(function (k) {
        if (!got[k]) return; var e = null; try { e = JSON.parse(got[k]); } catch (x) {}
        if (!e || e.d !== day) return;
        mix(m, k.slice(pre.length), e.s || 0, e.f || 0, e.l || 0, e.a, pre === "hb:" ? (e.i || "") : "", e.m);
      });
    }
  });
  function wl(m) { return Object.keys(m || {}).map(function (k) { return [k, Math.round(m[k])]; }).filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 10); }
  var people = [], guests = [], byId = {}, info = devInfoMap_();   // info: device -> {ty, os, br} (VisitDevInfo tab)
  Object.keys(dv).forEach(function (k) {
    var o = dv[k], act = now - o.l < LIVE_ACTIVE_MS;
    if (!o.id) { var gi = info[k] || {}; guests.push({ dev: k, secs: Math.round(o.s), first: o.f, last: o.l, inapp: !!o.a, active: act, where: wl(o.m), ty: gi.ty, os: gi.os, br: gi.br }); return; }
    var b = byId[o.id] = byId[o.id] || { devs: 0, act: 0, s: 0, f: 0, l: 0, a: 0, m: {} };
    var di = info[k] || {}, wo = wl(o.m); (b.dl = b.dl || []).push({ dev: k, secs: Math.round(o.s), last: o.l, active: act, top: wo.length ? wo[0][0] : "", ty: di.ty, os: di.os, br: di.br });
    b.devs++; if (act) b.act++; b.s += o.s; b.l = Math.max(b.l, o.l); if (o.a) b.a = 1; if (o.f && (!b.f || o.f < b.f)) b.f = o.f; addMap_(b.m, o.m);
  });
  Object.keys(iv).forEach(function (k) { byId[k] = byId[k] || { devs: 0, act: 0, s: 0, f: 0, l: 0, a: 0, m: {} }; });
  Object.keys(byId).forEach(function (k) {
    var b = byId[k], u = iv[k], secs = u ? u.s : b.s, lastT = Math.max(b.l, u ? u.l : 0), first = u && u.f ? u.f : b.f;   // per-ID (union) time; older rows without it fall back to the device total
    people.push({ id: k, secs: Math.round(secs), first: first, last: lastT, inapp: !!(b.a || (u && u.a)), devs: b.devs, act: b.act, active: now - lastT < LIVE_ACTIVE_MS, where: wl(u && Object.keys(u.m).length ? u.m : b.m), dl: (b.dl || []).sort(function (x, y) { return y.last - x.last; }) });
  });
  return { ok: true, now: now, today: day, people: people, guests: guests };
}

// =====================================================================================================
//  ⭐ MY SHORTCUTS: the notes a student starred. One row per student ID in the "Stars" tab: a list of file paths, newest first (max 40).
//  Read: GET ?stars=1&id=..&tok=..   Save: POST {action:"star", id, tok, path, on:1|0}.  An ID with a password needs its login token, like the chats.
// =====================================================================================================
var STAR_MAX = 40;
function starSheet_() { return tabText_("Stars", ["ID", "Paths", "Updated"]); }
function starRow_(sh, id) {
  var last = sh.getLastRow();
  if (last >= 2) { var v = sh.getRange(2, 1, last - 1, 1).getValues(); for (var i = 0; i < v.length; i++) if (String(v[i][0]) === id) return i + 2; }
  return 0;
}
function readStars_(sh, row) {
  if (!row) return [];
  try { var a = JSON.parse(String(sh.getRange(row, 2).getValue() || "[]")); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; }
}
function getStars_(id) {   // returns what is stored: the new {f:[folders], it:[notes]} (or the old flat list of paths); mine.js understands both
  if (!okId_(id)) return { ok: false, error: "id" };
  var sh = starSheet_(), row = starRow_(sh, id), data = [];
  if (row) { try { data = JSON.parse(String(sh.getRange(row, 2).getValue() || "[]")); } catch (e) { data = []; } }
  return { ok: true, data: data };
}
// the whole "Mine" of a student (folders + notes) saved at once; cleaned up and size-limited here. POST {action:"mine", id, tok, data:"<json>"}
function setMine_(b) {   // called inside doPost while the lock is held
  var id = String(b.id || ""); if (!okId_(id)) return { ok: false, error: "id" };
  if (!tokOk_(id, b.tok)) return { ok: false, error: "auth" };
  var d; try { d = JSON.parse(String(b.data || "{}")); } catch (e) { return { ok: false, error: "data" }; }
  if (!d || typeof d !== "object" || Array.isArray(d)) return { ok: false, error: "data" };
  var f = (d.f || []).slice(0, 40).map(function (x) { return { i: String(x.i || "").slice(0, 24), n: String(x.n || "").slice(0, 40), p: String(x.p || "").slice(0, 24) }; }).filter(function (x) { return x.i && x.n; });
  var it = (d.it || []).slice(0, 300).map(function (x) { return { p: String(x.p || "").slice(0, 400), f: String(x.f || "").slice(0, 24) }; }).filter(function (x) { return x.p; });
  var out = { v: 1, f: f, it: it }, s = JSON.stringify(out);
  while (s.length > 48000 && it.length) { it.pop(); s = JSON.stringify(out); }   // a cell holds at most 50 000 characters
  var sh = starSheet_(), row = starRow_(sh, id), rg = sh.getRange(row || (sh.getLastRow() + 1), 1, 1, 3); rg.setNumberFormat("@");
  rg.setValues([[id, s, Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a")]]);
  return { ok: true };
}
function setStar_(b) {   // called inside doPost while the lock is held
  var id = String(b.id || ""); if (!okId_(id)) return { ok: false, error: "id" };
  if (!tokOk_(id, b.tok)) return { ok: false, error: "auth" };
  var path = String(b.path || "").slice(0, 400); if (!path) return { ok: false, error: "path" };
  var sh = starSheet_(), row = starRow_(sh, id), a = readStars_(sh, row).filter(function (x) { return x !== path; });
  if (b.on === 1 || b.on === "1") a.unshift(path);
  a = a.slice(0, STAR_MAX);
  var rg = sh.getRange(row || (sh.getLastRow() + 1), 1, 1, 3); rg.setNumberFormat("@");
  rg.setValues([[id, JSON.stringify(a), Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a")]]);
  return { ok: true, list: a };
}

// ===== SEAT PLAN FROM GMAIL =====
// Finds the seat-plan PDFs that the department mails you (admin: seat-plan button > gear > "Find the PDF in my Gmail").
// A mid-exam mail has 2 PDFs (one per batch): the website loads ALL of them and keeps the IDs of the student's own section.
// Only mails FROM SP_FROM whose subject contains SP_SUBJECT are ever used. It reads the mailbox of the Google account that owns this script.
// Routes in doGet:  ?gmlist=1&pin=ADMINPIN  (list, admin only)   ?gmfile=latest&n=0  or  ?gmfile=MAILID&n=0  (PDF number n of that mail, as base64)
// First time: run  spTest  once from the editor (it asks for the Gmail permission), then Deploy > New version.

var SP_FROM = "dao.cse@uap-bd.edu";     // only mails from this address
var SP_SUBJECT = "Seat Plan";           // ... whose subject contains this (not case sensitive)
var SP_QUERY = 'from:' + SP_FROM + ' subject:"' + SP_SUBJECT + '" has:attachment filename:pdf';

function spAddr_(m) { var s = String(m.getFrom()).toLowerCase(), x = /<([^>]+)>/.exec(s); return (x ? x[1] : s).trim(); }   // the real address (a fake display name cannot pass)
function spOk_(m) {   // is this mail one of the seat-plan mails?
  return spAddr_(m) === SP_FROM.toLowerCase() &&
         String(m.getSubject()).toLowerCase().indexOf(SP_SUBJECT.toLowerCase()) >= 0;
}
function spPdf_(a) { return /pdf/i.test(String(a.getContentType())) || /\.pdf$/i.test(String(a.getName())); }
function spPdfs_(m) { return m.getAttachments({ includeInlineImages: false, includeAttachments: true }).filter(spPdf_); }   // the PDFs of a mail, numbered 0, 1, 2 ...

// the newest seat-plan mail that has PDFs -> its PDF number n   (stops at the first mail it finds)
function spFirst_(n) {
  n = Number(n) || 0;
  var threads = GmailApp.search(SP_QUERY, 0, 5);
  for (var i = 0; i < threads.length; i++) {
    var ms = threads[i].getMessages();
    for (var j = ms.length - 1; j >= 0; j--) {   // newest mail of the thread first
      if (!spOk_(ms[j])) continue;
      var p = spPdfs_(ms[j]);
      if (p.length) return n < p.length ? { m: ms[j], a: p[n], n: n, count: p.length } : null;
    }
  }
  return null;
}

// GET ?gmlist=1&pin=...  -> the latest seat-plan mails with the names of their PDFs (admin only)
function spList_(pin) {
  if (String(pin) !== ADMIN_PIN) return { ok: false, error: "pin" };
  try {
    var out = [], threads = GmailApp.search(SP_QUERY, 0, 6);
    threads.forEach(function (t) {
      t.getMessages().forEach(function (m) {
        if (!spOk_(m)) return;
        var p = spPdfs_(m);
        if (p.length) out.push({ id: m.getId(), t: m.getDate().getTime(), s: m.getSubject(), pdfs: p.map(function (a, n) { return { n: n, name: a.getName(), size: a.getSize() }; }) });
      });
    });
    out.sort(function (x, y) { return y.t - x.t; });
    return { ok: true, items: out.slice(0, 8) };
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
}

// small cache so that many students opening it at once (exam morning) do not each wait for Gmail
function spCachePut_(key, s, ttl) {
  try {
    var c = CacheService.getScriptCache(), o = {}, n = Math.ceil(s.length / 90000), i;
    for (i = 0; i < n; i++) o[key + ":" + i] = s.substr(i * 90000, 90000);
    o[key + ":n"] = String(n);
    c.putAll(o, ttl);
  } catch (e) {}
}
function spCacheGet_(key) {
  try {
    var c = CacheService.getScriptCache(), n = Number(c.get(key + ":n")), ks = [], i;
    if (!n) return "";
    for (i = 0; i < n; i++) ks.push(key + ":" + i);
    var o = c.getAll(ks), s = "";
    for (i = 0; i < n; i++) { var part = o[key + ":" + i]; if (!part) return ""; s += part; }
    return s;
  } catch (e) { return ""; }
}

// GET ?gmfile=latest&n=0  or  ?gmfile=MAILID&n=0  ->  PDF number n of that mail as base64 text ("denied" if there is none / it is not a seat-plan mail)
function spFileB64_(id, n) {
  try {
    n = Number(n) || 0;
    var key = "sp:" + id + ":" + n, hit = spCacheGet_(key);
    if (hit) return hit;
    var a, b64;
    if (id === "latest") {
      var f = spFirst_(n);
      if (!f) return "denied";
      a = f.a;
    } else {
      if (!/^[\w-]{8,}$/.test(id)) return "denied";
      var m = GmailApp.getMessageById(id);
      if (!m || !spOk_(m)) return "denied";
      a = spPdfs_(m)[n];
      if (!a) return "denied";
    }
    b64 = Utilities.base64Encode(a.getBytes());
    spCachePut_(key, b64, id === "latest" ? 600 : 21600);   // "newest" is re-checked every 10 minutes
    return b64;
  } catch (err) { return "denied"; }
}

// run this once from the editor: it asks for the Gmail permission and shows what it finds
function spTest() {
  var f = spFirst_(0);
  Logger.log(f ? "FOUND: " + f.m.getSubject() + "  |  " + f.m.getDate() + "  |  " + f.count + " PDF(s), first: " + f.a.getName() : "Nothing found. Is the mail in THIS account's Gmail? Check SP_FROM / SP_SUBJECT at the top of this section.");
}

// ===== SEAT PLAN ALERT =====
// Messages you the moment a new seat-plan mail arrives, in its own chat (so it never gets lost between other mails).
//   spWatchOn()    run ONCE from the editor: remembers the newest seat-plan mail as "already seen" and starts checking Gmail every 5 minutes
//   spWatchOff()   run once to stop it
//   spWatchTest()  sends a test message so you can see it arrive
// Where it is sent (each one only if it is set up, the others are skipped):
//   Telegram  -> your existing TG_TOKEN + TG_CHAT properties (the same ones the visitor alerts use)
//   ntfy      -> only if you add the Script property SP_NTFY_TOPIC (a topic name you also subscribe to in the ntfy app)
//   WhatsApp  -> only if you add the Script properties WA_PHONE and WA_KEY (free CallMeBot service: unofficial, see callmebot.com for how to get the key)
// Optional Script property SITE_URL = your website address: it is added to the message as a link.

function sendWa_(text) {
  var ph = P_().getProperty("WA_PHONE"), key = P_().getProperty("WA_KEY");
  if (!ph || !key) return "whatsapp not set up";
  try { var r = UrlFetchApp.fetch("https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(ph) + "&text=" + encodeURIComponent(text) + "&apikey=" + encodeURIComponent(key), { muteHttpExceptions: true });
    return "whatsapp " + r.getResponseCode(); } catch (e) { return "whatsapp error: " + e.message; }
}
function spSend_(title, msg) {   // sends to every channel that is set up; returns what each one said
  var out = [], nt = P_().getProperty("SP_NTFY_TOPIC");
  out.push(sendTg_(title, msg));
  if (nt) out.push(sendNtfy_(nt, title, msg, 5, "bear,page_facing_up"));
  out.push(sendWa_(title + "\n" + msg));
  return out.join(" | ");
}
function spAlert_(f) {
  var when = Utilities.formatDate(new Date(f.t), Session.getScriptTimeZone(), "EEE d MMM, h:mm a"), site = P_().getProperty("SITE_URL");
  var msg = f.m.getSubject() + "\n" + f.p.length + " PDF" + (f.p.length === 1 ? "" : "s") + ": " + f.p.map(function (a) { return a.getName(); }).join(", ") + "\nSent " + when + (site ? "\nOpen the website: " + site : "");
  return spSend_("📄 Seat plan is out!", msg);
}
function spNewest_() {   // date (ms) of the newest seat-plan mail that has a PDF, 0 if none
  var best = 0;
  GmailApp.search(SP_QUERY, 0, 5).forEach(function (t) { t.getMessages().forEach(function (m) { if (spOk_(m) && spPdfs_(m).length) best = Math.max(best, m.getDate().getTime()); }); });
  return best;
}
function spWatch() {   // runs every 5 minutes by itself (the trigger made by spWatchOn)
  try {
    var P = P_(), last = Number(P.getProperty("SP_LAST_T")) || 0, found = [];
    if (!last) { P.setProperty("SP_LAST_T", String(spNewest_() || Date.now())); return; }   // never announce old mails
    GmailApp.search(SP_QUERY + " newer_than:14d", 0, 10).forEach(function (t) {
      t.getMessages().forEach(function (m) {
        if (!spOk_(m)) return;
        var tt = m.getDate().getTime(), p = spPdfs_(m);
        if (tt > last && p.length) found.push({ m: m, t: tt, p: p });
      });
    });
    found.sort(function (a, b) { return a.t - b.t; });
    found.forEach(function (f) { spAlert_(f); P.setProperty("SP_LAST_T", String(f.t)); });
  } catch (err) { Logger.log("spWatch: " + err); }
}
function spWatchOff() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "spWatch") ScriptApp.deleteTrigger(t); }); Logger.log("Seat plan alert is OFF."); }
function spWatchOn() {
  spWatchOff();
  P_().setProperty("SP_LAST_T", String(spNewest_() || Date.now()));
  ScriptApp.newTrigger("spWatch").timeBased().everyMinutes(5).create();
  Logger.log("Seat plan alert is ON: Gmail is checked every 5 minutes. Run spWatchTest to see a test message.");
}
function spWatchTest() { Logger.log(spSend_("✅ Seat plan alert works", "This is a test. You will get a message like this when the seat-plan mail arrives.")); }

// =====================================================================================================
//  FILE MANAGER: the "My website notes" folder in Drive IS the library. The website reads its tree and (admin PIN) changes Drive from the website.
//  It talks to Drive's own API with this script's permission, so renames / moves / deletes you do on the website happen in Drive for real.
//   ?tree=1                 everybody:  the whole tree as small JSON (cached; the cache is rebuilt after every change you make here and every 10 min if fmWatchOn is running)
//   ?tree=1&fresh=1&pin=..  admin:      rebuild it now (the website's Refresh button)
//   POST {action:"fm", pin, op, ...}   admin: op = rename | move | trash | mkdir | shortcut | upload_start | refresh
//  The root folder: the Script property NOTES_ROOT (a folder id or link), or else the folder called "My website notes" in your Drive.
//  Nothing outside that tree can be changed from the website, except the places its shortcuts point to (that is what a shortcut is for).
//  To check it on your real Drive without the website: run  fmTest  (shows the tree), then  fmSelfTest  (makes a temporary folder, renames, moves, links, trashes it).
//  The website has a Refresh button (admin: reads Drive again right now). Nothing has to run by itself. (fmWatchOn / fmWatchOff = an OPTIONAL 10-minute timer, you do not need it.)
// =====================================================================================================
var FM_FOLDER = "application/vnd.google-apps.folder", FM_SHORT = "application/vnd.google-apps.shortcut";
var FM_ORIGINS = ["https://utsobghosh.github.io", "http://127.0.0.1:5500", "http://localhost:5500"];   // pages that may upload straight to Drive (resumable upload)

function fmApi_(method, path, qs, body) {
  var url = "https://www.googleapis.com/drive/v3" + path + "?" + (qs ? qs + "&" : "") + "supportsAllDrives=true&includeItemsFromAllDrives=true";
  var o = { method: method, headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  if (body) { o.contentType = "application/json"; o.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch(url, o), c = r.getResponseCode(), t = r.getContentText(), j = {};
  try { j = t ? JSON.parse(t) : {}; } catch (e) { j = {}; }
  if (c >= 400) throw new Error((j.error && j.error.message) || ("Drive answered " + c));
  return j;
}
function fmRoot_() {
  var v = String(PropertiesService.getScriptProperties().getProperty("NOTES_ROOT") || "").trim();
  if (v) { var m = /folders\/([\w-]{10,})/.exec(v); return m ? m[1] : v; }
  var c = CacheService.getScriptCache().get("fmroot"); if (c) return c;
  var it = DriveApp.getFoldersByName("My website notes");
  if (!it.hasNext()) throw new Error("The folder “My website notes” was not found in this Drive. Add the Script property NOTES_ROOT (the folder's link or id).");
  var id = it.next().getId(); CacheService.getScriptCache().put("fmroot", id, 3600); return id;
}
function fmVer_() { return String(PropertiesService.getScriptProperties().getProperty("FM_V") || "0"); }
function fmBump_() { PropertiesService.getScriptProperties().setProperty("FM_V", Date.now() + "." + Math.random().toString(36).slice(2, 7)); }   // always a NEW version, even for two changes in the same millisecond
function fmReal_(id) { return String(id).split("~")[0]; }   // a folder reached through two shortcuts is listed twice: the second one gets "id~where" as its node id

// reads the whole tree: nodes {i: node id, p: parent node id, n: name, f: 1 folder, sc: 1 shortcut, r: shortcut target id, m: mime type, s: size, t: modified}
function fmBuild_() {
  var root = fmRoot_(), kids = {}, seen = {}, viaSc = {}, queue = [root], count = 0, FIELDS = "nextPageToken,files(id,name,mimeType,parents,size,modifiedTime,shortcutDetails(targetId,targetMimeType))";
  seen[root] = 1;
  while (queue.length && count < 6000) {
    var batch = queue.splice(0, 12), q = "(" + batch.map(function (id) { return "'" + id + "' in parents"; }).join(" or ") + ") and trashed=false", tok = "";
    do {
      var r = fmApi_("GET", "/files", "q=" + encodeURIComponent(q) + "&fields=" + encodeURIComponent(FIELDS) + "&pageSize=1000&orderBy=name" + (tok ? "&pageToken=" + encodeURIComponent(tok) : ""));
      (r.files || []).forEach(function (f) {
        count++;
        (f.parents || []).forEach(function (pid) { if (batch.indexOf(pid) >= 0) (kids[pid] = kids[pid] || []).push(f); });
        var sd = f.shortcutDetails || {}, next = f.mimeType === FM_FOLDER ? f.id : (f.mimeType === FM_SHORT && /folder/.test(sd.targetMimeType || "") ? sd.targetId : "");
        if (f.mimeType === FM_SHORT && next) viaSc[next] = 1;
        if (next && !seen[next]) { seen[next] = 1; queue.push(next); }   // a shortcut to a folder: its contents are shown as that tab's contents
      });
      tok = r.nextPageToken || "";
    } while (tok);
  }
  // folders the Drive API could not list (a link from another account): read them the old way
  Object.keys(viaSc).forEach(function (id) {
    try { fmFill_(DriveApp.getFolderById(id), kids, 0); } catch (e) { Logger.log("fmFill_ " + id + ": " + e); }
  });
  var nodes = [], used = {};
  function walk(realId, nodeId, depth, path) {
    if (depth > 10) return;
    (kids[realId] || []).forEach(function (f) {
      var isS = f.mimeType === FM_SHORT, sd = f.shortcutDetails || {}, isF = f.mimeType === FM_FOLDER || (isS && /folder/.test(sd.targetMimeType || ""));
      var i = used[f.id] ? f.id + "~" + nodeId : f.id; used[f.id] = 1;
      var n = { i: i, p: nodeId, n: f.name, t: Date.parse(f.modifiedTime) || 0 };
      if (isF) n.f = 1;
      if (isS) { n.sc = 1; n.r = sd.targetId; n.m = sd.targetMimeType || ""; }
      else if (!isF) { n.m = f.mimeType; if (f.size) n.s = Number(f.size); }
      nodes.push(n);
      var down = f.mimeType === FM_FOLDER ? f.id : (isS && isF ? sd.targetId : "");
      if (down && path.indexOf(down) < 0) walk(down, i, depth + 1, path.concat(down));
    });
  }
  walk(root, root, 0, [root]);
  return { root: root, nodes: nodes, t: Date.now() };
}
// reads a folder with DriveApp (works for link-shared folders of OTHER accounts, like the old "Drive link")
function fmFill_(folder, kids, depth) {
  var pid = folder.getId(), list = (kids[pid] = kids[pid] || []), have = {};
  list.forEach(function (x) { have[x.id] = 1; });
  var it = folder.getFiles();
  while (it.hasNext() && list.length < 1000) {
    var f = it.next(); if (have[f.getId()]) continue; have[f.getId()] = 1;
    list.push({ id: f.getId(), name: f.getName(), mimeType: f.getMimeType(), parents: [pid], size: f.getSize(), modifiedTime: f.getLastUpdated().toISOString() });
  }
  if (depth >= 6) return;
  var fs = folder.getFolders();
  while (fs.hasNext()) {
    var sub = fs.next();
    if (!have[sub.getId()]) { have[sub.getId()] = 1; list.push({ id: sub.getId(), name: sub.getName(), mimeType: FM_FOLDER, parents: [pid], modifiedTime: sub.getLastUpdated().toISOString() }); }
    fmFill_(sub, kids, depth + 1);
  }
}
function fmTree_(force) {
  var key = "fmtree:" + fmVer_(), s = force ? "" : spCacheGet_(key);
  if (s) return JSON.parse(s);
  var t = fmBuild_(); t.v = fmVer_(); spCachePut_(key, JSON.stringify(t), 3600); return t;
}
function fmOn_() { return String(PropertiesService.getScriptProperties().getProperty("FM_ON") || "1").trim() !== "0"; }   // library is ON by default; Script property FM_ON = 0 switches it off
function fmPublic_(p) {
  if (!fmOn_()) return { ok: false, error: "off" };
  try { return { ok: true, tree: fmTree_(!!(p.fresh && String(p.pin || "") === ADMIN_PIN)) }; }
  catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
function fmNodes_(refresh) { var t = fmTree_(!!refresh), m = {}; t.nodes.forEach(function (n) { m[n.i] = n; }); m[t.root] = { i: t.root, n: "My website notes", f: 1 }; return { t: t, m: m }; }
function fmCheck_(ids) {   // every item must be in the tree (rebuilt once if something is missing, it may be new)
  var a = fmNodes_(false);
  if (ids.some(function (id) { return !a.m[id]; })) a = fmNodes_(true);
  if (ids.some(function (id) { return !a.m[id]; })) throw new Error("That item is not in the notes folder any more. Press Refresh and try again.");
  return a;
}
function fmName_(s) { s = String(s || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 200); if (!s) throw new Error("Please type a name."); return s; }
function fmList_(v) { return (Array.isArray(v) ? v : [v]).map(String).filter(function (x) { return x; }).slice(0, 200); }
function fmFolderReal_(a, id) { var n = a.m[id]; if (!n || !n.f) throw new Error("That is not a folder."); return n.sc ? n.r : fmReal_(id); }   // into a shortcut-folder = into the real folder it points to

function fmOp_(b) {
  var op = String(b.op || ""), a, i;
  if (op === "refresh") { fmBump_(); fmTree_(true); return { ok: true }; }
  if (op === "rename") {
    var id = String(b.id); a = fmCheck_([id]); fmApi_("PATCH", "/files/" + fmReal_(id), "fields=id", { name: fmName_(b.name) });
  } else if (op === "trash") {   // to Drive's trash: it can be brought back from there for about 30 days
    var ids = fmList_(b.ids); a = fmCheck_(ids);
    ids.forEach(function (x) { if (x === a.t.root) throw new Error("The main folder cannot be deleted."); });
    ids.forEach(function (x) { fmApi_("PATCH", "/files/" + fmReal_(x), "fields=id", { trashed: true }); });
  } else if (op === "mkdir") {
    var par = String(b.parent); a = fmCheck_([par]);
    var f = fmApi_("POST", "/files", "fields=id", { name: fmName_(b.name), mimeType: FM_FOLDER, parents: [fmFolderReal_(a, par)] });
    fmBump_(); return { ok: true, id: f.id };
  } else if (op === "move") {
    var mv = fmList_(b.ids), to = String(b.to); a = fmCheck_(mv.concat([to]));
    var dest = fmFolderReal_(a, to);
    mv.forEach(function (x) {   // not into itself or into something inside itself
      var cur = to, guard = 0; while (cur && guard++ < 30) { if (cur === x) throw new Error("A folder cannot be moved into itself."); var nd = a.m[cur]; cur = nd ? nd.p : null; }
    });
    mv.forEach(function (x) {
      var real = fmReal_(x), cur2 = fmApi_("GET", "/files/" + real, "fields=parents"), old = (cur2.parents || []).filter(function (q) { return q !== dest; });
      if (cur2.parents && cur2.parents.indexOf(dest) >= 0 && !old.length) return;   // already there
      fmApi_("PATCH", "/files/" + real, "fields=id&addParents=" + encodeURIComponent(dest) + (old.length ? "&removeParents=" + encodeURIComponent(old.join(",")) : ""), {});
    });
  } else if (op === "shortcut") {
    var target = String(b.target || ""), par2 = String(b.parent); if (!/^[\w-]{10,}$/.test(fmReal_(target))) throw new Error("That is not a Drive file or folder.");
    a = fmCheck_([par2]); target = fmReal_(target);
    var nm = b.name ? fmName_(b.name) : String(fmApi_("GET", "/files/" + target, "fields=name").name || "Shortcut");
    var sc = fmApi_("POST", "/files", "fields=id", { name: nm, mimeType: FM_SHORT, parents: [fmFolderReal_(a, par2)], shortcutDetails: { targetId: target } });
    fmBump_(); return { ok: true, id: sc.id };
  } else if (op === "upload_start") {   // opens a resumable upload: the browser then sends the file straight to Google in chunks (no size limit of this script)
    var par3 = String(b.parent); a = fmCheck_([par3]);
    var nm3 = fmName_(b.name), mime = String(b.mime || "application/octet-stream").slice(0, 100), size = Math.max(0, Number(b.size) || 0), origin = String(b.origin || "");
    var h = { Authorization: "Bearer " + ScriptApp.getOAuthToken(), "X-Upload-Content-Type": mime };
    if (size) h["X-Upload-Content-Length"] = String(size);
    if (FM_ORIGINS.indexOf(origin) >= 0) h.Origin = origin;   // lets that page send the chunks
    var r = UrlFetchApp.fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true", { method: "post", headers: h, contentType: "application/json; charset=UTF-8", payload: JSON.stringify({ name: nm3, parents: [fmFolderReal_(a, par3)] }), muteHttpExceptions: true });
    var hd = r.getAllHeaders(), loc = hd.Location || hd.location;
    if (r.getResponseCode() >= 400 || !loc) throw new Error("Drive did not open the upload (" + r.getResponseCode() + ").");
    return { ok: true, url: String(loc), folder: fmFolderReal_(a, par3) };
  } else throw new Error("Unknown action.");
  fmBump_();
  return { ok: true };
}
function fmAct_(b) {
  if (String(b.pin || "") !== ADMIN_PIN) return { ok: false, error: "pin" };
  if (!fmOn_()) return { ok: false, error: "off" };
  try { return fmOp_(b); } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function fmWarm() { try { if (fmOn_()) fmTree_(true); } catch (e) { Logger.log("fmWarm: " + e); } }
function fmWatchOff() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "fmWarm") ScriptApp.deleteTrigger(t); }); Logger.log("Folder watch is OFF."); }
function fmWatchOn() { fmWatchOff(); ScriptApp.newTrigger("fmWarm").timeBased().everyMinutes(10).create(); fmWarm(); Logger.log("Folder watch is ON: the tree is rebuilt every 10 minutes, so the website is fast and sees changes made directly in Drive."); }

// run from the editor: shows what the website would see
function fmTest() {
  var t = fmTree_(true), kids = {}, fo = 0, fi = 0, sc = 0, lines = [];
  t.nodes.forEach(function (n) { (kids[n.p] = kids[n.p] || []).push(n); if (n.sc) sc++; else if (n.f) fo++; else fi++; });
  function show(id, d) { (kids[id] || []).forEach(function (n) { if (lines.length < 60) lines.push(new Array(d + 1).join("   ") + (n.f ? "[+] " : "    ") + n.n + (n.sc ? "  (shortcut)" : "")); show(n.i, d + 1); }); }
  show(t.root, 0);
  Logger.log("Root folder id: " + t.root + "\n" + fo + " folders, " + fi + " files, " + sc + " shortcuts\n" + lines.join("\n"));
}
// run from the editor: tries every action on a temporary folder in YOUR Drive and removes it again
function fmSelfTest() {
  var step = "start", log = [];
  function ok(s) { log.push("OK  " + s); }
  try {
    var root = fmTree_(true).root, t1;
    step = "new folder"; t1 = fmOp_({ op: "mkdir", parent: root, name: "_fm_test" }).id; ok(step);
    step = "rename"; fmOp_({ op: "rename", id: t1, name: "_fm_test_renamed" }); ok(step);
    step = "new folder inside"; var sub = fmOp_({ op: "mkdir", parent: t1, name: "inside" }).id; ok(step);
    step = "second folder"; var other = fmOp_({ op: "mkdir", parent: t1, name: "other" }).id; ok(step);
    step = "move"; fmOp_({ op: "move", ids: [sub], to: other }); ok(step);
    step = "shortcut to a folder"; var sc = fmOp_({ op: "shortcut", target: other, parent: t1, name: "link to other" }).id; ok(step);
    step = "read the tree"; var t = fmTree_(true), names = t.nodes.map(function (n) { return n.p + "|" + n.n; }), kids = t.nodes.filter(function (n) { return n.p === sc; });
    if (!t.nodes.some(function (n) { return n.i === sc && n.sc && n.f; })) throw new Error("the shortcut is not in the tree as a folder shortcut");
    if (!kids.some(function (n) { return n.n === "inside"; })) throw new Error("the shortcut does not show the folder's contents");
    ok(step + " (the shortcut shows its folder's contents)");
    step = "start an upload"; var up = fmOp_({ op: "upload_start", parent: t1, name: "x.txt", mime: "text/plain", size: 5, origin: FM_ORIGINS[0] }); if (!/^https:\/\//.test(up.url)) throw new Error("no upload address"); ok(step);
    step = "delete (to trash)"; fmOp_({ op: "trash", ids: [t1] }); ok(step);
    log.push("ALL OK: rename, move, new folder, shortcut, upload and delete work on your Drive.");
  } catch (e) { log.push("FAILED at “" + step + "”: " + (e && e.message || e)); }
  Logger.log(log.join("\n"));
}
// ===== LIBRARY SETTINGS (tab "Lib", created by itself): how each Drive folder / file is shown on the website =====
// One row per Drive item id: [ id | settings JSON | updated ]. Keys: as = subject|tab|folder|hide   ka = what its sub-folders show as   o = order   ic = icon   co = colour
// Renaming or moving an item in Drive keeps its id, so its settings never get lost.
function libVer_() { return String(PropertiesService.getScriptProperties().getProperty("LIB_V") || "0"); }
function libBump_() { PropertiesService.getScriptProperties().setProperty("LIB_V", Date.now() + "." + Math.random().toString(36).slice(2, 7)); }
function libSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("Lib") || ss.insertSheet("Lib");
  if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, 3).setValues([["Item id", "Settings (JSON)", "Updated"]]); sh.setFrozenRows(1); }
  return sh;
}
function libAll_() {
  var key = "lib:" + libVer_(), hit = spCacheGet_(key);
  if (hit) return JSON.parse(hit);
  var sh = libSheet_(), n = sh.getLastRow(), out = {};
  if (n > 1) sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (r) { var id = String(r[0] || ""); if (!id) return; try { var d = JSON.parse(r[1]); if (d && typeof d === "object") out[id] = d; } catch (e) {} });
  spCachePut_(key, JSON.stringify(out), 3600); return out;
}
function libPublic_() {
  if (!fmOn_()) return { ok: false, error: "off" };
  try { return { ok: true, items: libAll_() }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
// rows: [{id, set:{key: value | null}}]  (null / "" removes the key). Many rows in ONE request.
function libSet_(b) {
  if (String(b.pin || "") !== ADMIN_PIN) return { ok: false, error: "pin" };
  if (!fmOn_()) return { ok: false, error: "off" };
  var rows = Array.isArray(b.rows) ? b.rows.slice(0, 300) : [], lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = libSheet_(), last = sh.getLastRow(), data = last > 1 ? sh.getRange(2, 1, last - 1, 3).getValues() : [], pos = {}, now = new Date().toISOString(), changed = false;
    data.forEach(function (r, i) { pos[String(r[0])] = i; });
    rows.forEach(function (rw) {
      var id = String(rw && rw.id || "").split("~")[0]; if (!/^[\w-]{6,120}$/.test(id)) return;
      var i = pos[id], cur = {}; if (i !== undefined) { try { cur = JSON.parse(data[i][1]) || {}; } catch (e) { cur = {}; } }
      var set = (rw && rw.set) || {};
      Object.keys(set).forEach(function (k) {
        if (!/^[a-z]{1,6}$/.test(k)) return;
        var v = set[k];
        if (v === null || v === undefined || v === "" || v === false) delete cur[k];
        else if (v === true) cur[k] = 1;
        else if (typeof v === "number" && isFinite(v)) cur[k] = v;
        else cur[k] = String(v).slice(0, 80);
      });
      var js = Object.keys(cur).length ? JSON.stringify(cur) : "";
      if (i === undefined) { if (js) { data.push([id, js, now]); pos[id] = data.length - 1; changed = true; } }
      else { data[i] = [id, js, now]; changed = true; }
    });
    if (changed) {
      var keep = data.filter(function (r) { return r[1]; });
      if (last > 1) sh.getRange(2, 1, last - 1, 3).clearContent();
      if (keep.length) sh.getRange(2, 1, keep.length, 3).setValues(keep);
      libBump_();
    }
    return { ok: true, n: rows.length };
  } finally { lock.releaseLock(); }
}
// removes settings of items that are not in Drive any more
function libClean_(b) {
  if (String(b.pin || "") !== ADMIN_PIN) return { ok: false, error: "pin" };
  if (!fmOn_()) return { ok: false, error: "off" };
  var t = fmTree_(true), known = {}, lock = LockService.getScriptLock();
  known[t.root] = 1; t.nodes.forEach(function (n) { known[fmReal_(n.i)] = 1; if (n.r) known[n.r] = 1; });
  lock.waitLock(20000);
  try {
    var sh = libSheet_(), last = sh.getLastRow(); if (last < 2) return { ok: true, removed: 0 };
    var data = sh.getRange(2, 1, last - 1, 3).getValues(), keep = data.filter(function (r) { return known[String(r[0])]; }), removed = data.length - keep.length;
    if (removed) { sh.getRange(2, 1, last - 1, 3).clearContent(); if (keep.length) sh.getRange(2, 1, keep.length, 3).setValues(keep); libBump_(); }
    return { ok: true, removed: removed };
  } finally { lock.releaseLock(); }
}

// ===== OWN TABS / TEXTS on a folder (sheet "LibText", created by itself): [ folder id | tabs JSON | updated ] =====
// tabs = [{id, t: title, b: text}]. Typed on the website (admin), shown to everybody as tabs of that folder. Keyed by the Drive id, so renaming / moving keeps them.
function ltVer_() { return String(PropertiesService.getScriptProperties().getProperty("LT_V") || "0"); }
function ltBump_() { PropertiesService.getScriptProperties().setProperty("LT_V", Date.now() + "." + Math.random().toString(36).slice(2, 7)); }
function ltSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("LibText") || ss.insertSheet("LibText");
  if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, 3).setValues([["Folder id", "Tabs (JSON)", "Updated"]]); sh.setFrozenRows(1); }
  return sh;
}
function ltAll_() {
  var key = "lt:" + ltVer_(), hit = spCacheGet_(key);
  if (hit) return JSON.parse(hit);
  var sh = ltSheet_(), n = sh.getLastRow(), out = {};
  if (n > 1) sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (r) { var id = String(r[0] || ""); if (!id) return; try { var d = JSON.parse(r[1]); if (Array.isArray(d) && d.length) out[id] = d; } catch (e) {} });
  try { spCachePut_(key, JSON.stringify(out), 3600); } catch (e) {}
  return out;
}
function ltPublic_() {
  if (!fmOn_()) return { ok: false, error: "off" };
  try { return { ok: true, items: ltAll_() }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
// b = {pin, id, tabs:[{id,t,b}]}  replaces ALL own tabs of that folder (an empty list removes them)
function ltSet_(b) {
  if (String(b.pin || "") !== ADMIN_PIN) return { ok: false, error: "pin" };
  if (!fmOn_()) return { ok: false, error: "off" };
  var id = String(b.id || "").split("~")[0]; if (!/^[\w-]{6,120}$/.test(id)) return { ok: false, error: "id" };
  var tabs = (Array.isArray(b.tabs) ? b.tabs : []).slice(0, 12).map(function (x, i) {
    return { id: String(x && x.id || ("t" + i)).replace(/[^\w-]/g, "").slice(0, 20) || ("t" + i), t: String(x && x.t || "").slice(0, 60), b: String(x && x.b || "").slice(0, 20000) };
  }).filter(function (x) { return x.t || x.b; });
  var js = tabs.length ? JSON.stringify(tabs) : "";
  if (js.length > 48000) return { ok: false, error: "Too much text for one folder (limit about 48,000 characters)." };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ltSheet_(), last = sh.getLastRow(), data = last > 1 ? sh.getRange(2, 1, last - 1, 3).getValues() : [], found = -1, now = new Date().toISOString();
    data.forEach(function (r, i) { if (String(r[0]) === id) found = i; });
    if (found < 0) { if (js) data.push([id, js, now]); } else data[found] = [id, js, now];
    var keep = data.filter(function (r) { return r[1]; });
    if (last > 1) sh.getRange(2, 1, last - 1, 3).clearContent();
    if (keep.length) sh.getRange(2, 1, keep.length, 3).setValues(keep);
    ltBump_();
    return { ok: true, n: tabs.length };
  } finally { lock.releaseLock(); }
}

// run this in the editor (Run > fmDebug) to see what THE SCRIPT'S ACCOUNT can see inside a folder. Paste the folder id (the part after /folders/ in its link).
function fmDebug() {
  var id = "1_6mWooNun-AhI7Fim3RfT9ZMBlng8yMT";
  var f = DriveApp.getFolderById(id), out = ["Folder: " + f.getName() + "  (opened as " + Session.getEffectiveUser().getEmail() + ")"], fs = f.getFolders(), n = 0;
  while (fs.hasNext()) { var s = fs.next(); n++; var c = 0, it = s.getFiles(); while (it.hasNext()) { it.next(); c++; } out.push("  [folder] " + s.getName() + " - " + c + " files directly inside"); }
  var fi = f.getFiles(), m = 0; while (fi.hasNext()) { fi.next(); m++; }
  out.push(n + " folders and " + m + " files directly inside.");
  Logger.log(out.join("\n"));
}

// =====================================================================================================
//  HOME SCREEN BUTTONS (editable from the website, no code change).  Tab "HomeButtons": cell A2 = the whole list as JSON.
//  items = [{ id, i (icon), l (label), t (type: url | go | tool | item | ai), v (value), nt (1 = open in a new browser tab), z (size: s small / m medium / w wide / f full width), p (place on Home: top | end | b:<id> above a part | a:<id> under a part) }]
//  items = null means "never edited": the site then shows no buttons.
// =====================================================================================================
function homeSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("HomeButtons");
  if (!sh) { sh = ss.insertSheet("HomeButtons"); sh.getRange("A:B").setNumberFormat("@"); sh.getRange(1, 1, 1, 2).setValues([["Json", "Updated"]]); sh.setFrozenRows(1); }
  return sh;
}
function getHome_() {
  var cache = CacheService.getScriptCache(), hit = cache.get("home");
  if (hit) return JSON.parse(hit);
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("HomeButtons"), items = null;
  if (sh && sh.getLastRow() >= 2) { try { var j = JSON.parse(String(sh.getRange(2, 1).getValue())); if (Array.isArray(j)) items = j; } catch (e) {} }
  var out = { ok: true, items: items };
  try { cache.put("home", JSON.stringify(out), 60); } catch (e) {}
  return out;
}
function cleanHome_(a) {
  var out = [], seen = {};
  (Array.isArray(a) ? a : []).slice(0, 100).forEach(function (x) {
    if (!x || !/^[A-Za-z0-9]{3,24}$/.test(String(x.id || "")) || seen[x.id]) return;
    var t = String(x.t || ""), v = String(x.v == null ? "" : x.v).trim().slice(0, t === "text" ? 8000 : 500), l = String(x.l || "").trim().slice(0, 40);
    if (!l) return;
    if (t === "url") { if (!v || /^\s*(javascript|data|vbscript):/i.test(v)) return; }
    else if (t === "go") { if (["home", "notes", "saved", "print", "tools"].indexOf(v) < 0) return; }
    else if (t === "tool") { if (["ppOpen", "peOpen", "spGo"].indexOf(v) < 0) return; }
    else if (t === "item") { if (!/^[-\w]{1,60}$/.test(v)) return; }
    else if (t === "ai") { v = ""; }
    else if (t === "text") { if (!v) return; }
    else return;
    seen[x.id] = 1;
    out.push({ id: String(x.id), i: Array.from(String(x.i || "")).slice(0, 4).join(""), l: l, t: t, v: v, nt: x.nt ? 1 : 0, pv: /^[smb]$/.test(String(x.pv || "")) ? String(x.pv) : "", c: /^(#[0-9a-fA-F]{6}|@[a-z]{2,8}(-[dl][0-9]{1,2})?)$/.test(String(x.c || "")) ? String(x.c) : "", lk: /^[A-Za-z0-9#.=;@-]{0,260}$/.test(String(x.lk || "")) ? String(x.lk) : "", st: /^(out|soft|solid|grad|glow|text)$/.test(String(x.st || "")) ? String(x.st) : "", sh: /^[a-z]$/.test(String(x.sh || "")) ? String(x.sh) : "", p: /^(top|end|[ab]:[A-Za-z0-9_-]{1,40})$/.test(String(x.p || "")) ? String(x.p) : "a:nOpen", z: /^[smwf]$/.test(String(x.z || "")) ? String(x.z) : "w" });
  });
  return out;
}
// admin only. b = {pin, items:[...]}  (the whole list; the order of the list is the order on the screen)
function setHome_(b) {
  if (b.pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var items = cleanHome_(b.items), sh = homeSheet_(), rg = sh.getRange(2, 1, 1, 2);
  rg.setNumberFormat("@"); rg.setValues([[JSON.stringify(items), Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a")]]);
  CacheService.getScriptCache().remove("home");
  return { ok: true, items: items };
}

// =====================================================================================================
//  TOOLS FOLDERS (editable from the website, no code change).  Tab "ToolFolders": cell A2 = the whole list as JSON.
//  items = [{ id, n (folder name), i (icon), h (1 = hidden from students, the admin still sees it), items: [id of a Tools file, ...] }]
//  items = null means "never edited": the site then shows its built-in start folder "Deleted".
//  A file inside a folder is NOT deleted: it only moves out of the main list, so old print orders still match.
// =====================================================================================================
function tfoldSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName("ToolFolders");
  if (!sh) { sh = ss.insertSheet("ToolFolders"); sh.getRange("A:B").setNumberFormat("@"); sh.getRange(1, 1, 1, 2).setValues([["Json", "Updated"]]); sh.setFrozenRows(1); }
  return sh;
}
function getTfold_() {
  var cache = CacheService.getScriptCache(), hit = cache.get("tfold");
  if (hit) return JSON.parse(hit);
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("ToolFolders"), items = null, sizes = {};
  if (sh && sh.getLastRow() >= 2) {
    try {
      var j = JSON.parse(String(sh.getRange(2, 1).getValue()));
      if (Array.isArray(j)) items = j;
      else if (j && Array.isArray(j.items)) { items = j.items; sizes = (j.sizes && typeof j.sizes === "object") ? j.sizes : {}; }
    } catch (e) {}
  }
  var out = { ok: true, items: items, sizes: sizes };
  try { cache.put("tfold", JSON.stringify(out), 60); } catch (e) {}
  return out;
}
function cleanTfold_(a) {
  var out = [], seen = {};
  (Array.isArray(a) ? a : []).slice(0, 30).forEach(function (f) {
    if (!f || !/^[A-Za-z0-9]{3,24}$/.test(String(f.id || "")) || seen[f.id]) return;
    var n = String(f.n || "").trim().slice(0, 40); if (!n) return;
    var its = [], got = {};
    (Array.isArray(f.items) ? f.items : []).slice(0, 300).forEach(function (x) { x = String(x); if (/^[-\w]{1,60}$/.test(x) && !got[x]) { got[x] = 1; its.push(x); } });
    seen[f.id] = 1;
    out.push({ id: String(f.id), n: n, i: Array.from(String(f.i || "")).slice(0, 4).join(""), h: f.h ? 1 : 0, items: its });
  });
  return out;
}
// admin only. b = {pin, items:[...]}  (the whole list of folders; the order of the list is the order on the screen)
function cleanSizes_(o) {   // per-button size overrides: {itemId: "big" | "small"} (missing = Auto, follows the Size switch)
  var out = {}; if (!o || typeof o !== "object") return out;
  Object.keys(o).slice(0, 200).forEach(function (k) { if (/^[-\w]{1,60}$/.test(k) && (o[k] === "big" || o[k] === "small")) out[k] = o[k]; });
  return out;
}
function setTfold_(b) {
  if (b.pin !== ADMIN_PIN) return { ok: false, error: "pin" };
  var items = cleanTfold_(b.items), sizes = cleanSizes_(b.sizes), sh = tfoldSheet_(), rg = sh.getRange(2, 1, 1, 2);
  rg.setNumberFormat("@"); rg.setValues([[JSON.stringify({ items: items, sizes: sizes }), Utilities.formatDate(new Date(), "Asia/Dhaka", "d MMM yyyy, h:mm a")]]);
  CacheService.getScriptCache().remove("tfold");
  return { ok: true, items: items, sizes: sizes };
}

// ---------- DEVICE KIND (phone / tablet / laptop) + PAGE ERRORS, shown in Admin > Visitors ----------
function devInfoSheet_() { return tabText_("VisitDevInfo", ["Device", "ID", "Type", "OS", "Browser", "Screen", "LastTs"]); }
function devInfoMap_() {   // device -> its newest {ty, os, br}
  var sh = devInfoSheet_(), last = sh.getLastRow(), m = {};
  if (last > 1) sh.getRange(2, 1, last - 1, 7).getValues().forEach(function (r) { var d = String(r[0]), t = Number(r[6]) || 0; if (!m[d] || t >= m[d].t) m[d] = { ty: String(r[2]), os: String(r[3]), br: String(r[4]), t: t }; });
  return m;
}
function errSheet_() { return tabText_("VisitErrors", ["Day", "Device", "Message", "File", "Page", "Device info", "LastTs"]); }
// b = {dev, id, ty, os, br, sw}: one row per device + ID, updated in place
function devInfo_(b) {
  var dev = String(b.dev || ""); if (!/^[a-z0-9]{10,24}$/i.test(dev)) return { ok: false };
  var id = String(b.id || "").slice(0, 20), ty = String(b.ty || ""); if (ty !== "phone" && ty !== "tablet") ty = "laptop";
  var vals = [[dev, id, ty, String(b.os || "").slice(0, 30), String(b.br || "").slice(0, 30), String(b.sw || "").slice(0, 12), Date.now()]];
  var sh = devInfoSheet_(), last = sh.getLastRow(), row = 0;
  if (last > 1) { var v = sh.getRange(2, 1, last - 1, 2).getValues(); for (var i = 0; i < v.length; i++) if (String(v[i][0]) === dev && String(v[i][1]) === id) { row = i + 2; break; } }
  sh.getRange(row || last + 1, 1, 1, 7).setValues(vals);
  return { ok: true };
}
// b = {dev, msg, src, page, ua}: the same error on the same device is stored once a day
function clientErr_(b) {
  var dev = String(b.dev || ""); if (!/^[a-z0-9]{10,24}$/i.test(dev)) return { ok: false };
  var msg = String(b.msg || "").slice(0, 200), src = String(b.src || "").slice(0, 80); if (!msg) return { ok: false };
  var sh = errSheet_(), last = sh.getLastRow(), day = Utilities.formatDate(new Date(), "Asia/Dhaka", "yyyy-MM-dd"), from = Math.max(2, last - 199);
  if (last > 1) { var v = sh.getRange(from, 1, last - from + 1, 4).getValues(); for (var i = 0; i < v.length; i++) if (String(v[i][0]) === day && String(v[i][1]) === dev && String(v[i][2]) === msg && String(v[i][3]) === src) return { ok: true, dup: true }; }
  sh.getRange(last + 1, 1, 1, 7).setValues([[day, dev, msg, src, String(b.page || "").slice(0, 60), String(b.ua || "").slice(0, 80), Date.now()]]);
  if (last > 1500) sh.deleteRows(2, 500);
  return { ok: true };
}
function devStats_(pin) {
  if (!canView_(pin)) return { ok: false, error: "pin" };
  var sh = devInfoSheet_(), last = sh.getLastRow(), types = {}, os = {}, br = {}, byId = {}, seen = {}, total = 0;
  if (last > 1) sh.getRange(2, 1, last - 1, 7).getValues().forEach(function (r) {
    var dev = String(r[0]), id = String(r[1]), ty = String(r[2]), o = String(r[3]), b = String(r[4]);
    if (!seen[dev]) { seen[dev] = 1; total++; types[ty] = (types[ty] || 0) + 1; os[o] = (os[o] || 0) + 1; br[b] = (br[b] || 0) + 1; }
    (byId[id] = byId[id] || []).push(id ? { ty: ty, os: o, br: b, t: Number(r[6]) || 0 } : { ty: ty, os: "", br: "", t: 0 });   // guests: only the kind (keeps the answer small)
  });
  var es = errSheet_(), el = es.getLastRow(), groups = {}, cut = Date.now() - 7 * 864e5, s0 = Math.max(2, el - 399);
  if (el > 1) es.getRange(s0, 1, el - s0 + 1, 7).getValues().forEach(function (r) {
    var ts = Number(r[6]) || 0; if (ts < cut) return;
    var k = r[2] + "|" + r[3] + "|" + r[4], x = groups[k] = groups[k] || { msg: String(r[2]), src: String(r[3]), page: String(r[4]), d: {}, ts: 0 };
    x.d[r[1]] = 1; if (ts > x.ts) x.ts = ts;
  });
  var errors = Object.keys(groups).map(function (k) { var x = groups[k]; return { msg: x.msg, src: x.src, page: x.page, devs: Object.keys(x.d).length, last: Utilities.formatDate(new Date(x.ts), "Asia/Dhaka", "d MMM, h:mm a"), ts: x.ts }; })
    .sort(function (a, b) { return b.ts - a.ts; }).slice(0, 30);
  return { ok: true, total: total, types: types, os: os, br: br, byId: byId, errors: errors };
}