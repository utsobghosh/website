/* auth.js : OPTIONAL PASSWORD for a student ID + "Log in with Google" (university email). Loaded AFTER ask-bear.js (index.html).
   Nothing is forced: an ID without a password works as always. Google proves the ID (12345678@uap-bd.edu), so it is also the "forgot password" way.
   The server half is at the bottom of code.gs (handleAuth_, "Passwords" tab). The profile box in ask-bear.js only calls the functions below.
   SETUP: paste your Google "Web client ID" in GCLIENT (same one as GOOGLE_CLIENT_ID in code.gs). */
(function () {
var K = window.__askCore; if (!K) return;
var ls = K.ls, api = K.api, post = K.post, getId = K.getId, setId = K.setId, tokOf = K.tokOf;
var WHY = "", rawPost = post;   // WHY = "add" / "change" / "remove" while that password box is open: the server writes where each person got to into the PwLog tab (admin list)
post = function (o) { if (WHY && o && /^auth_/.test(o.action)) { o.why = WHY; o.who = getId() || ""; } return rawPost(o); };
var GCLIENT = "300879992860-bqvcpmr9fcml4a0i9d6balg21bf9opeg.apps.googleusercontent.com";   // <-- paste the Google "Web client ID" here (same one as GOOGLE_CLIENT_ID in code.gs). While empty, the Google button says it is not set up.
var UNI = "uap-bd.edu";
var G = null;   // Google proof kept in memory only (~45 min, until refresh): re-opening a password box does not ask for Google again
var PW_ERR = { setup: "Google sign-in is not set up yet.", token: "Google could not confirm this sign-in. Try again.", email: "Please use your university email (ID@" + UNI + ").", wrong: "Wrong password.", locked: "Too many tries. Try again in 10 minutes, or use Google below.", short: "The password needs at least 6 characters.", auth: "Please sign in with Google to do this.", id: "That ID does not look right (it has 8 digits).", wait: "A code was just sent. Please wait a minute before asking for another.", limit: "Too many codes for now. Try Google, or try again later.", mail: "Could not send the email. Try Google instead.", expired: "This code expired. Send a new one.", badcode: "Wrong code. Check the email and try again." };
function gsiLoad() { return window.google && google.accounts && google.accounts.id ? Promise.resolve() : new Promise(function (res, rej) { var s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = res; s.onerror = function () { rej(new Error("gsi")); }; document.head.appendChild(s); }); }
function googleBtn(el, onCred, onErr) {
  if (!GCLIENT) { onErr("setup"); return; }
  gsiLoad().then(function () {
    google.accounts.id.initialize({ client_id: GCLIENT, hd: UNI, callback: function (r) { onCred(r.credential); } });
    google.accounts.id.renderButton(el, { theme: "outline", size: "large", text: "continue_with", shape: "pill", width: 260 });
  }).catch(function () { onErr("token"); });
}
function mailFlow(box, idFn, msg, onOk) {   // "Email me a code": send a 6-digit code to ID@university, then verify it. onOk(proof, id, serverReply)
  var tm = 0, last = "";
  function stop() { if (tm) { clearInterval(tm); tm = 0; } }
  function start() { box.innerHTML = '<button type="button" class="alt big" id="mcGo">📧 Email me a code</button>'; box.querySelector("#mcGo").onclick = send; }
  function send() {
    var id = String(idFn() || "").trim(); if (!/^\d{8}$/.test(id)) { msg(PW_ERR.id); return; }
    msg("Sending…"); last = id;
    post({ action: "auth_mailcode", id: id }).then(function (r) {
      if (!r || !r.ok) { msg(PW_ERR[r && r.error] || PW_ERR.mail); return; }
      msg("📧 Code sent to " + id + "@" + UNI + ". It can take a minute: look in Spam too."); verify(id);
    }).catch(function () { msg("No internet?"); });
  }
  function verify(id) {
    box.innerHTML = '<input type="text" id="mcC" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" placeholder="6-digit code"><button type="button" id="mcV">Verify</button><button type="button" class="alt" id="mcR"></button>';
    var c = box.querySelector("#mcC"), v = box.querySelector("#mcV"), rs = box.querySelector("#mcR"), left = 60;
    function tick() { if (!document.body.contains(box)) { stop(); return; } if (left > 0) { rs.disabled = true; rs.textContent = "Send again (" + left + ")"; left--; } else { rs.disabled = false; rs.textContent = "Send again"; stop(); } }
    stop(); tick(); tm = setInterval(tick, 1000); rs.onclick = function () { stop(); send(); };
    function go() {
      var code = c.value.replace(/\D/g, ""); if (code.length !== 6) { msg("Type the 6 digits from the email."); return; }
      msg("…"); post({ action: "auth_mailverify", id: id, code: code }).then(function (r) {
        if (r && r.ok) { stop(); onOk({ mp: r.mp }, r.id, r); } else msg(PW_ERR[r && r.error] || "Could not check the code.");
      }).catch(function () { msg("No internet?"); });
    }
    v.onclick = go; c.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); }); setTimeout(function () { try { c.focus(); } catch (e) {} }, 40);
  }
  start();
}
function pwOverlay(html, wide) {
  var o = document.createElement("div");
  o.style.cssText = "position:fixed;inset:0;z-index:10010;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;padding:12px";
  o.innerHTML = '<div class="kpa" style="background:var(--panel,#fff);color:var(--text,#333);border-radius:16px;padding:16px;width:min(' + (wide || 330) + 'px,100%);box-sizing:border-box;font:14px system-ui,sans-serif;border:1px solid var(--line,transparent);box-shadow:0 8px 30px rgba(0,0,0,.3);max-height:92vh;overflow:auto"><style>.kpa input{width:100%;box-sizing:border-box;margin:6px 0;padding:9px 10px;border:2px solid color-mix(in srgb,var(--accent,#c9307f) 45%,var(--panel,#fff));border-radius:10px;font-size:16px;background:var(--bg,#fff);color:var(--text,#333)}.kpa button{padding:8px 12px;border-radius:999px;border:2px solid var(--accent,#c98aa5);background:color-mix(in srgb,var(--accent,#c9307f) 16%,var(--panel,#fff));color:var(--text,#333);font:600 13px system-ui;cursor:pointer;margin:3px 4px 3px 0}.kpa button.alt{background:var(--panel,#fff)}.kpa button.big{display:block;width:260px;height:40px;margin:6px 0;padding:0 12px;font-size:14px}.kpa p{margin:6px 0;font-size:13px;color:var(--muted,#555)}.kpa .pwm{min-height:16px;font-size:12.5px;color:var(--accent,#b4235a);font-weight:600;margin:4px 0}.kpa .pwo{font-size:12px;color:var(--muted,#777);margin:8px 0 4px}</style>' + html + '</div>';
  (document.fullscreenElement || document.body).appendChild(o);
  o.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
  return o;
}
var gating = {};   // one log-in check at a time per ID: a second tap while the first is still checking must not open a second box on top of the one you are typing in
function showBtn(o, sel) {   // the "Show password" / "Hide password" button
  var b = o.querySelector("#pwS"); if (!b) return;
  b.onclick = function () { var on = b.dataset.on !== "1"; b.dataset.on = on ? "1" : ""; b.textContent = on ? "Hide password" : "Show password"; sel.forEach(function (q) { var e = o.querySelector(q); if (e) e.type = on ? "text" : "password"; }); };
}
function idGate(v, cont) {   // an ID with a password must log in first; an ID without one is unchanged
  if (gating[v] || document.getElementById("kpLogin")) { var oi = document.querySelector("#kpLogin #pwI"); if (oi) oi.focus(); return; }
  gating[v] = 1;
  api({ auth: 1, id: v }).then(function (st) { gating[v] = 0; if (!st || !st.protected || tokOf(v)) cont(); else loginModal(v, cont); }).catch(function () { gating[v] = 0; cont(); });
}
function loginModal(id, done) {
  WHY = "";
  var o = pwOverlay('<b>🔐 ID ' + id + ' has a password</b><input type="password" id="pwI" placeholder="Password" autocomplete="current-password"><button type="button" class="alt" id="pwS">Show password</button><div class="pwm" id="pwM"></div><button type="button" id="pwGo">Log in</button><button type="button" class="alt" id="pwX">Cancel</button><div class="pwo">Forgot it? Tap “Continue with Google” and choose your <b>university email</b> (ID@' + UNI + '):</div><div id="pwG"></div><div class="pwo">Or get a 6-digit code on your university email:</div><div id="pwE"></div>');
  o.id = "kpLogin"; showBtn(o, ["#pwI"]);
  function msg(t) { o.querySelector("#pwM").textContent = t; }
  function ok(tok) { ls("askTok:" + id, tok); o.remove(); done(); }
  o.querySelector("#pwX").onclick = function () { o.remove(); };
  function go() { var pw = o.querySelector("#pwI").value; if (!pw) return; msg("…"); post({ action: "auth_login", id: id, pw: pw }).then(function (r) { if (r && r.ok) ok(r.tok || ""); else msg(PW_ERR[r && r.error] || "Could not log in."); }).catch(function () { msg("No internet?"); }); }
  o.querySelector("#pwGo").onclick = go; o.querySelector("#pwI").addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
  googleBtn(o.querySelector("#pwG"), function (cred) { post({ action: "auth_google", cred: cred }).then(function (r) { if (!r || !r.ok) msg(PW_ERR[r && r.error] || "Could not log in."); else { if (r.tok) ls("askTok:" + r.id, r.tok); G = { P: { cred: cred }, id: r.id, t: Date.now() }; o.remove(); if (r.id === id) done(); else setId(r.id, "google"); } }).catch(function () { msg("No internet?"); }); }, function (e) { msg(PW_ERR[e]); });
  mailFlow(o.querySelector("#pwE"), function () { return id; }, msg, function (P, gid, r) { if (r && r.tok) ls("askTok:" + id, r.tok); G = { P: P, id: id, t: Date.now() }; o.remove(); done(); });
  setTimeout(function () { try { o.querySelector("#pwI").focus(); } catch (e) {} }, 40);
}
function googleLogin() {
  WHY = "";   // log in with the university Google account: the ID comes from the email (12345678@uap-bd.edu), nothing to type
  var o = pwOverlay('<b>🎓 Log in with Google</b><p>Use your university email (<i>ID@' + UNI + '</i>). Your ID is taken from the email, so there is nothing to type, and no password is needed.</p><div class="pwm" id="pwM"></div><div id="pwG"></div><div class="pwo">No Google? Get a code on your university email:</div><input type="text" id="pwId" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="Your 8-digit student ID"><div id="pwE"></div><button type="button" class="alt" id="pwX">Cancel</button>');
  function msg(t) { o.querySelector("#pwM").textContent = t; }
  o.querySelector("#pwX").onclick = function () { o.remove(); };
  mailFlow(o.querySelector("#pwE"), function () { return o.querySelector("#pwId").value; }, msg, function (P, gid, r) { if (r && r.tok) ls("askTok:" + gid, r.tok); G = { P: P, id: gid, t: Date.now() }; o.remove(); setId(gid, "google"); });
  googleBtn(o.querySelector("#pwG"), function (cred) { post({ action: "auth_google", cred: cred }).then(function (r) { if (!r || !r.ok) { msg(PW_ERR[r && r.error] || "Could not log in."); return; } if (r.tok) ls("askTok:" + r.id, r.tok); G = { P: { cred: cred }, id: r.id, t: Date.now() }; o.remove(); setId(r.id, "google"); }).catch(function () { msg("No internet?"); }); }, function (e) { msg(PW_ERR[e]); });
}
function pwPanel(mode) {   // mode: "add" | "change" | "remove"
  var T = { add: "🔐 Add a password", change: "🔑 Replace password", remove: "🗑 Remove password" };
  var txt = mode === "remove" ? "To remove it, confirm it is you with Google (your <b>university email</b>, ID@" + UNI + ") or with a code sent by email, or tap Yes if this device is already logged in. After this, your ID works without a password again." : "<b>Step 1:</b> Confirm it is you with your university email (<i>ID@" + UNI + "</i>).<br><b>Step 2:</b> Choose a password.";
  var o = pwOverlay('<b>' + T[mode] + '</b><p>' + txt + '</p><div class="pwm" id="pwM"></div><div id="pwA"></div><button type="button" class="alt" id="pwX">Close</button>');
  function msg(t) { o.querySelector("#pwM").textContent = t; }
  function A() { return o.querySelector("#pwA"); }
  WHY = mode; post({ action: "auth_note" }).catch(function () {});
  o.querySelector("#pwX").onclick = function () { WHY = ""; o.remove(); };
  function viaProof(next) {   // next(proof, id): proof is {cred} from Google or {mp} from the emailed code
    if (G && Date.now() - G.t < 2700000) { next(G.P, G.id); return; }
    A().innerHTML = '<div id="pwG"></div><div id="pwE"></div>';
    googleBtn(o.querySelector("#pwG"), function (cred) { post({ action: "auth_google", cred: cred }).then(function (r) { if (!r || !r.ok) msg(PW_ERR[r && r.error] || "Google sign-in failed."); else { G = { P: { cred: cred }, id: r.id, t: Date.now() }; next(G.P, r.id); } }).catch(function () { msg("No internet?"); }); }, function (e) { msg(PW_ERR[e]); });
    mailFlow(o.querySelector("#pwE"), getId, msg, function (P, gid) { G = { P: P, id: gid, t: Date.now() }; next(P, gid); });
  }
  if (mode === "remove") {
    var id = getId();
    function done(i) { ls("askTok:" + i, null); A().innerHTML = ""; msg("✅ Password removed."); }
    function viaG() { msg("Confirm it is you: Google (university email) or an emailed code:"); viaProof(function (P, gid) { post(Object.assign({ action: "auth_remove" }, P)).then(function (x) { if (x && x.ok) done(gid); else { if (x && x.error === "token") G = null; msg(PW_ERR[x && x.error] || "Could not remove it."); } }); }); }
    if (id && tokOf(id)) {
      A().innerHTML = '<button type="button" id="pwYes">Yes, remove my password</button>';
      o.querySelector("#pwYes").onclick = function () { post({ action: "auth_remove", id: id, tok: tokOf(id) }).then(function (r) { if (r && r.ok) done(id); else viaG(); }).catch(function () { msg("No internet?"); }); };
    } else viaG();
    return;
  }
  viaProof(function (P, gid) {   // confirmed who it is (Google or emailed code): now the new password
    A().innerHTML = '<input type="password" id="pwN1" placeholder="New password (6+ characters)" autocomplete="new-password"><input type="password" id="pwN2" placeholder="Type it again" autocomplete="new-password"><button type="button" class="alt" id="pwS">Show password</button><button type="button" id="pwSv">Save password</button>'; msg("✅ Confirmed ID " + gid + ". Choose a password."); showBtn(o, ["#pwN1", "#pwN2"]);
    o.querySelector("#pwSv").onclick = function () {
      var a = o.querySelector("#pwN1").value, b = o.querySelector("#pwN2").value; if (a !== b) { msg("The two passwords are different."); return; } if (a.length < 6) { msg(PW_ERR.short); return; }
      post(Object.assign({ action: "auth_set", pw: a }, P)).then(function (s) { if (s && s.ok) { ls("askTok:" + s.id, s.tok || ""); if (s.id !== getId()) setId(s.id, "google"); A().innerHTML = ""; msg("✅ Password saved for ID " + s.id + ". You can remove it any time."); } else { if (s && s.error === "token") G = null; msg(PW_ERR[s && s.error] || "Could not save (the sign-in may have expired: try again)."); } }).catch(function () { msg("No internet?"); });
    };
  });
}
function paintPw(box) {   // the password buttons in the profile say exactly what they do
  var row = box.querySelector("#kpPwRow"); if (!row) return; var id = getId();
  if (!id) { row.innerHTML = ""; row.dataset.id = ""; return; }
  if (row.dataset.id === id && row.dataset.on !== undefined) return;
  row.dataset.id = id; row.dataset.on = ""; delete row.dataset.on; row.innerHTML = '<span style="font-size:11.5px;opacity:.7">…</span>';
  api({ auth: 1, id: id }).then(function (st) {
    var on = !!(st && st.protected); row.dataset.on = on ? "1" : "0";
    row.innerHTML = on ? '<button type="button" class="alt" id="kpChg">🔑 Replace password</button><button type="button" class="alt" id="kpRm">🗑 Remove password</button>' : '<button type="button" class="alt" id="kpAdd">🔐 Add a password</button>';
    var b; if ((b = row.querySelector("#kpAdd"))) b.onclick = function () { box.remove(); pwPanel("add"); };
    if ((b = row.querySelector("#kpChg"))) b.onclick = function () { box.remove(); pwPanel("change"); };
    if ((b = row.querySelector("#kpRm"))) b.onclick = function () { box.remove(); pwPanel("remove"); };
  }).catch(function () { row.innerHTML = ""; });
}

// SECRET admin list: tap the "Orders to print" title 5 times fast (admin page, uses the PIN already entered)
function pwAdmin() {
  var pin = ""; try { pin = sessionStorage.getItem("pin") || ""; } catch (e) {} if (!pin) return;
  var o = pwOverlay('<b>🔐 Password users</b><div class="pwm" id="pwM">Loading…</div><div id="pwL" style="font-size:12.5px"></div><button type="button" class="alt" id="pwX">Close</button>', 780);
  o.querySelector("#pwX").onclick = function () { o.remove(); };
  function E(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function tbl(head, rows) { var td = "padding:4px 8px;border-bottom:1px solid var(--line,#ddd);vertical-align:top"; return '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-size:12.5px"><tr>' + head.map(function (h) { return '<th style="text-align:left;padding:4px 8px;border-bottom:2px solid var(--line,#ccc);white-space:nowrap">' + h + '</th>'; }).join("") + '</tr>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td style="' + td + '">' + c + '</td>'; }).join("") + '</tr>'; }).join("") + '</table></div>'; }
  function hd(t) { return "<b style='display:block;margin:12px 0 4px'>" + t + "</b>"; }
  api({ pwlist: 1, pin: pin }).then(function (r) {
    if (!r || !r.ok) { o.querySelector("#pwM").textContent = "Not allowed (admin PIN only)."; return; }
    o.querySelector("#pwM").textContent = "Active now: " + r.active.length + " · times added: " + r.added + " · changed: " + r.changed + " · removed: " + r.removed + " · boxes opened: " + (r.started || 0) + " · failed steps: " + (r.failed || 0);
    var st = r.stuck || [];
    o.querySelector("#pwL").innerHTML = hd("Active") + (r.active.length ? tbl(["ID", "Name", "Since"], r.active.map(function (x) { return [E(x.id), E(x.name), E(x.on)]; })) : "<div>none</div>") +
      hd("Opened the password box but never finished") + (st.length ? tbl(["ID", "Name", "Opened", "Wanted to", "Last step"], st.map(function (x) { return [E(x.id), E(x.name), E(x.t), E(x.what), E(x.last || "nothing after opening it (did not press Google or the code button)")]; })) : "<div>nobody</div>") +
      hd("History (latest first)") + (r.log.length ? tbl(["Time", "ID", "Name", "What happened", "How"], r.log.map(function (x) { return [E(x.t), E(x.id), E(x.name), "<b>" + E(x.act) + "</b>", E(x.how) || "—"]; })) : "<div>none yet</div>");
  }).catch(function () { o.querySelector("#pwM").textContent = "No internet?"; });
}
(function () { var h = document.querySelector("#admin h1"), n = 0, t = 0; if (!h) return; h.addEventListener("click", function () { var w = Date.now(); n = w - t < 1500 ? n + 1 : 1; t = w; if (n >= 5) { n = 0; pwAdmin(); } }); })();

window.__auth = { idGate: idGate, googleLogin: googleLogin, pwPanel: pwPanel, paintPw: paintPw };
})();