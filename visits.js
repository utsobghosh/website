/* visits.js : counts visits and shows them in the Admin page (who = ID or guest). Loaded by index.html AFTER the other scripts.
   - Every browser gets a random device code (localStorage "visitDev"). One visit is counted per browser tab session.
   - Who: the ID the student typed (Ask-bear "askId" or the print form "me"). No ID known = guest.
   - Your own visits and time are counted like everybody else's (the Admin page too).
   - Needs the Apps Script part: Code-visits.gs. Admin panel appears at the bottom of the Admin page. */
(function(){
if(typeof SCRIPT_URL==="undefined"||!SCRIPT_URL)return;
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}return null}
function ss(k,v){try{if(v===undefined)return sessionStorage.getItem(k);if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,v)}catch(e){}return null}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
var DEV=ls("visitDev");
if(!/^[a-z0-9]{10,24}$/.test(DEV||"")){DEV=(Math.random().toString(36).slice(2)+Date.now().toString(36)+Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g,"").slice(0,16);ls("visitDev",DEV)}
function myId(){var v=ls("askId")||"";if(/^\d{8}$/.test(v))return v;
 try{var m=JSON.parse(ls("me")||"null");if(m&&/^\d{8}$/.test(String(m.id)))return String(m.id)}catch(e){}return ""}
// where this visit came from: the first address (file / folder / tool / tab link) and the app or browser
function cameFrom(){var q=new URLSearchParams(window.__url0!=null?window.__url0:location.search),u=navigator.userAgent||"",o={}
;["nf","tool","p"].forEach(function(k){var v=q.get(k);if(v)o[k]=String(v).slice(0,60)})
;var app=/Instagram/i.test(u)?"Instagram":/WhatsApp/i.test(u)?"WhatsApp":/Telegram/i.test(u)?"Telegram":/FB_IAB|FBAN|FBAV/i.test(u)?(/Messenger|Orca/i.test(u)?"Messenger":"Facebook / Messenger"):/; wv\)/.test(u)?"inside another app":""
;var br=/Edg/.test(u)?"Edge":/SamsungBrowser/.test(u)?"Samsung Internet":/OPR|Opera/.test(u)?"Opera":/Firefox|FxiOS/.test(u)?"Firefox":/CriOS|Chrome\//.test(u)?"Chrome":/Safari\//.test(u)?"Safari":"browser"
;var os=/Android/i.test(u)?"Android":/iPhone|iPad|iPod/i.test(u)?"iPhone/iPad":/Windows/i.test(u)?"Windows":/Mac/i.test(u)?"Mac":"other"
;o.via=(app||br)+" on "+os;return o}
function send(id,add){try{fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify(Object.assign({action:"visit",dev:DEV,id:id,add:add?1:0},cameFrom()))}).catch(function(){})}catch(e){}}

// ----- counting -----
// a visit only counts after the page stayed visible for WAIT seconds: 4 in a normal browser, 10 inside another app (Messenger, Instagram...), so quick bounces, link previews and people sent on to their real browser are not counted. The "I am here" signals start after that too.
var UA0=navigator.userAgent||"",IAB0=/FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|Snapchat|TikTok|WhatsApp|Telegram|Twitter|LinkedInApp|MicroMessenger|; wv\)/i.test(UA0)||(/iPhone|iPad|iPod/i.test(UA0)&&!/Safari\//i.test(UA0));
var WAIT=IAB0?10:4;
var lastIn=Date.now(),lastBeat=0;
["pointerdown","keydown","wheel","touchstart","scroll","mousemove"].forEach(function(e){window.addEventListener(e,function(){lastIn=Date.now()},{passive:true,capture:true})});
function vis(){return document.visibilityState!=="hidden"}
// ----- which kind of device: phone / tablet / laptop, system and browser (shown in Admin > Visitors) -----
function devKind(){var u=UA0,t=navigator.maxTouchPoints||0;
 if(/iPad|Tablet|PlayBook|Silk/i.test(u)||(/Macintosh/.test(u)&&t>1)||(/Android/i.test(u)&&!/Mobile/i.test(u)))return"tablet";
 if(/iPhone|iPod|Android.*Mobile|Mobile.*Firefox|Windows Phone|webOS|BlackBerry/i.test(u))return"phone";return"laptop"}
function devOS(){var u=UA0;return/Windows Phone/i.test(u)?"Windows Phone":/Windows/i.test(u)?"Windows":/Android/i.test(u)?"Android":(/iPhone|iPad|iPod/i.test(u)||(/Macintosh/.test(u)&&(navigator.maxTouchPoints||0)>1))?"iOS":/Mac OS X|Macintosh/i.test(u)?"macOS":/CrOS/i.test(u)?"ChromeOS":/Linux/i.test(u)?"Linux":"Other"}
function devBrowser(){var u=UA0;
 if(/FBAN|FBAV|FB_IAB/i.test(u))return"Facebook app";if(/Messenger/i.test(u))return"Messenger app";if(/Instagram/i.test(u))return"Instagram app";if(/Snapchat|TikTok|WhatsApp|Telegram|Line\//i.test(u))return"In-app browser";
 return/Edg\//.test(u)?"Edge":/OPR\/|Opera/.test(u)?"Opera":/SamsungBrowser/.test(u)?"Samsung Internet":/Firefox|FxiOS/.test(u)?"Firefox":/CriOS|Chrome\//.test(u)?"Chrome":/Safari\//.test(u)?"Safari":"Other"}
function sendDevInfo(){var o={action:"dev_info",dev:DEV,id:myId(),ty:devKind(),os:devOS(),br:devBrowser(),sw:Math.round(screen.width)+"x"+Math.round(screen.height)},sig=[o.id,o.ty,o.os,o.br,o.sw,new Date().toISOString().slice(0,10)].join("|");   // re-sent once a day, so a device that was seen before Code.gs could store it gets recorded too
 
 if(ls("visitDevSig")===sig)return;ls("visitDevSig",sig);try{fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify(o),keepalive:true}).catch(function(){})}catch(e){}}   // only when something changed
// ----- page errors: a short report reaches the Admin (and Telegram) so a broken screen is known before anybody complains -----
var errN=0;
function reportErr(msg,src,line){msg=String(msg||"");
 if(!msg||errN>=5||/^Script error|ResizeObserver|Non-Error promise rejection|extension:\/\//i.test(msg+" "+(src||"")))return;
 if(/Failed to fetch|NetworkError|Load failed|network|AbortError|aborted|timed? ?out|ERR_|offline/i.test(msg))return;   // a weak connection is not a bug in the site
 errN++;var f=String(src||"").split("?")[0].split("/").pop(),pg="";try{pg=where()}catch(e){}
 var o={action:"client_err",dev:DEV,id:myId(),msg:msg.slice(0,200),src:f?f+(line?":"+line:""):"",page:pg,ua:devKind()+" \u00b7 "+devOS()+" \u00b7 "+devBrowser()};
 try{fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify(o),keepalive:true}).catch(function(){})}catch(e){}}
window.addEventListener("error",function(e){if(e.filename&&e.filename.indexOf(location.origin)!==0)return;reportErr(e.message,e.filename,e.lineno)});   // only errors from the site's own files (not ads, extensions, translators)
window.addEventListener("unhandledrejection",function(e){var r=e.reason;reportErr("Promise: "+(r&&r.message?r.message:r),"",0)});
// ----- time per screen: counted HERE, second by second, and sent together with the next "I am here" signal -----
// so switching Home -> Chat -> a file -> Home quickly is not lost or rounded to one screen: each screen gets exactly the seconds it was on.
var seg={},segLabel="",segT=0,clickT=0;
function tickWhere(){var now=Date.now();
 if(segLabel&&segT&&now-segT<75000&&vis()&&now-lastIn<300000)seg[segLabel]=(seg[segLabel]||0)+(now-segT)/1000;   // credit the time since the last look to the screen that was showing
 segT=now;try{segLabel=where()}catch(e){segLabel=""}}
function takeSeg(){tickWhere();var o={},n=0;Object.keys(seg).forEach(function(k){var s=Math.round(seg[k]*10)/10;if(s>0&&n<8){o[k]=s;n++}});seg={};return JSON.stringify(o)}
setInterval(tickWhere,3000);
window.addEventListener("hashchange",tickWhere);document.addEventListener("visibilitychange",tickWhere);
document.addEventListener("click",function(){clearTimeout(clickT);clickT=setTimeout(tickWhere,250)},true);   // a tap usually changes the screen: look once after quick taps settle
// "I am here" signal (every ~40 s) for the Admin list "Active now / time used today": only while the page is visible and the person touched / scrolled / typed in the last 5 minutes
function beat(){
 if(ss("visitSent")!=="1"||!vis()||Date.now()-lastIn>300000){lastBeat=0;return}
 var now=Date.now(),dt=lastBeat&&now-lastBeat<75000?Math.round((now-lastBeat)/1000):0;lastBeat=now;
 try{fetch(SCRIPT_URL+"?"+new URLSearchParams({hb:1,dev:DEV,id:myId(),dt:dt,iab:IAB0?1:0,w:where(),wm:takeSeg()}),{mode:"no-cors",keepalive:true}).catch(function(){})}catch(e){}}
function where(){   // what the person is looking at right now: an open file, a subject, or a screen
 try{var v=document.querySelector(".nv:not(.hidden) #nvT");if(v&&v.textContent.trim())return"📄 "+v.textContent.trim().slice(0,56);
  var cw=window.__gcWhere&&window.__gcWhere();if(cw)return"💬 "+cw;   // the chat panel is open (chat.js says so): shows as 💬 Chat in the Admin list
  var sn=document.getElementById("sn");if(sn&&!sn.classList.contains("hidden")){var lb="";try{if(window.__lib&&window.__lib.on&&typeof window.__lib.where==="function")lb=window.__lib.where()}catch(x){}if(!lb){var c=window.__notesCtx;try{if(c&&c.curCat&&typeof c.labelOf==="function")lb=c.labelOf(c.curCat)}catch(x){}}return"📚 "+(lb||"Notes")}
  var h=location.hash;if(h==="#admin")return"🛠 Admin";if(h==="#print")return"🖨 Print order";if(h==="#student")return"🎓 Student page";
  var aw=document.getElementById("askWin");if(aw&&aw.offsetParent)return"🐻 Ask the bear"}catch(e){}
 return"🏠 Home"}
function counted(){var id0=myId();ss("visitSent","1");ss("visitId",id0);send(id0,1);beat();sendDevInfo()}
{
 if(ss("visitSent")==="1")setTimeout(function(){beat();sendDevInfo()},4000);   // tab reopened (Ctrl+Shift+T) or reloaded: already counted, just report that this person is here
 else{var seen=0,w=setInterval(function(){if(vis())seen++;if(seen>=WAIT){clearInterval(w);if(ss("visitSent")!=="1")counted()}},1000)}
}
setInterval(beat,40000);
document.addEventListener("visibilitychange",function(){if(vis())beat()});
// the ID is often typed later in the same visit: tell the sheet once (does not count a second visit; the server may send the alert if your alert setting now matches)
setInterval(function(){if(ss("visitSent")!=="1")return;var id=myId();if(id&&id!==ss("visitId")){ss("visitId",id);send(id,0);sendDevInfo()}},15000);

// ----- admin panel -----
var ad=document.getElementById("admin");if(!ad)return;
var vSt=document.createElement("style");
vSt.textContent="#vBox .vScr{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid color-mix(in srgb,var(--text) 18%,var(--line));border-radius:10px;margin-bottom:10px}"+
 "#vBox table{width:100%;border-collapse:collapse;font-size:13px}"+
 "#vBox th,#vBox td{padding:7px 10px;white-space:nowrap;text-align:left;vertical-align:middle;border-bottom:1px solid color-mix(in srgb,var(--text) 18%,var(--line));border-right:1px solid color-mix(in srgb,var(--text) 13%,var(--line))}"+
 "#vBox th:last-child,#vBox td:last-child{border-right:0}"+
 "#vBox tr:last-child>td{border-bottom:0}"+
 "#vBox thead th{background:color-mix(in srgb,var(--accent) 12%,var(--panel));color:var(--text);font-weight:700;position:sticky;top:0}"+
 "#vBox tbody tr[data-id]:hover{background:color-mix(in srgb,var(--accent) 7%,transparent)}"+
 "#vBox tr.vD>td{white-space:normal;background:color-mix(in srgb,var(--accent) 4%,var(--panel));padding:10px 12px}";
document.head.appendChild(vSt);
var box=document.createElement("div");box.id="vBox";
box.innerHTML='<h2 class="h2">👀 Visitors</h2><div class="card">'+
 '<div id="vSum" class="tiny" style="margin:0 0 8px"></div>'+
 '<button class="s" id="vRef" style="margin:0 0 10px">🔄 Refresh visitors</button>'+
 '<button class="s" id="vTd" style="margin:0 0 10px">📅 Only IDs that visited today: off</button>'+
 '<div class="tiny" style="margin:2px 0 4px;font-weight:600">🟢 Active now · ⏱ time used today <span id="vLiveN"></span> <button class="s" id="vLiveDay" style="margin:0 0 0 6px;padding:2px 10px">📅 Today</button></div><div class="vScr" style="margin-bottom:12px"><table><thead><tr><th>Status</th><th>ID</th><th>Name</th><th>Time today</th><th>First seen</th><th>Note</th></tr></thead><tbody id="vLive"></tbody></table></div><p class="note" id="vLiveNone"></p>'+
 '<div class="vScr"><table><thead id="vHead"><tr><th data-k="id">ID</th><th data-k="name">Name</th><th data-k="">Used</th><th data-k="visits">Visits</th><th data-k="devices">Devices</th><th data-k="ts">Last visit</th><th data-k="today">Today</th><th data-k="ai">🤖 AI</th><th data-k="aiToday">🤖 Today</th></tr></thead><tbody id="vRows"></tbody></table></div>'+
 '<p class="note" id="vNone"></p>'+
 '<details id="vMulti" style="display:none;margin:8px 0"><summary class="tiny" style="cursor:pointer;font-weight:600"></summary><div class="vScr" style="margin-top:6px"><table><thead><tr><th>Device</th><th>IDs used (in order)</th><th>Visits</th><th>Last visit</th></tr></thead><tbody id="vMultiRows"></tbody></table></div><div class="tiny">Only switches seen after this update are listed. All of a device’s visits are counted under the last ID it used.</div></details>'+
 '<div class="tiny" style="margin:12px 0 4px;font-weight:600">Last days</div>'+
 '<div class="vScr"><table><thead><tr><th>Day</th><th>All visits</th><th>ID visits</th><th>Guest visits</th></tr></thead><tbody id="vDays"></tbody></table></div>'+
 '<div class="tiny" style="margin:14px 0 4px;font-weight:600">⏰ Busy hours (last 14 days, Dhaka time)</div><div id="vHr"></div>'+
 '<div class="tiny" style="margin:14px 0 4px;font-weight:600">📱 Phone or laptop?</div><div id="vDev" class="tiny"></div>'+
 '<div class="tiny" style="margin:14px 0 4px;font-weight:600">⚠️ Page errors (the same error on the same device is listed once a day)</div><div id="vErr" class="tiny" style="overflow-x:auto"></div>'+
 '<p class="tiny" style="margin-top:10px">A visit = one browser opening the site (counted once per tab session). "Devices" = different phones/computers that used that ID. Guest = no ID known. “Active now” = a visible page where the person touched, scrolled or typed in the last 5 minutes; “Time today” counts only that active time. If the same ID is open on several devices at once, the time is counted once (clock time), not added up. A visit is counted after the page stayed visible for 4 seconds (10 seconds inside Messenger and similar apps, 📲 in-app). Tap a column title to sort, tap an ID to see the days it visited.</p></div>';
ad.appendChild(box);
function $(i){return document.getElementById(i)}
function nameOf(id){try{if(typeof STUDENTS!=="undefined"&&STUDENTS[id])return STUDENTS[id]}catch(e){}return ls("askNm:"+id)||""}
function msg(t){$("vSum").textContent=t}
var LIVE=null,LIVEBACK=0,OPENW={};
function renderMulti(m){var d=$("vMulti");if(!m.length){d.style.display="none";return}d.style.display="";d.querySelector("summary").textContent="🔀 Devices that used more than one ID ("+m.length+")";
 $("vMultiRows").innerHTML=m.map(function(x){return"<tr><td>"+esc(String(x.dev).slice(0,4))+"</td><td>"+x.ids.map(function(i){return esc(i)+(nameOf(i)?" <small>"+esc(nameOf(i))+"</small>":"")}).join(" → ")+"</td><td>"+x.visits+"</td><td>"+esc(x.last)+"</td></tr>"}).join("")}
function shared(id){var o={};((R&&R.multi)||[]).forEach(function(m){if(m.ids.indexOf(id)>=0)m.ids.forEach(function(x){if(x!==id)o[x]=1})});var k=Object.keys(o);
 return k.length?'<div style="margin-top:10px;padding-top:8px;border-top:1px dashed color-mix(in srgb,var(--text) 22%,var(--line))"><div style="font-weight:600;color:var(--text);margin-bottom:5px">🔀 Also used on a device that logged in as</div><div style="display:flex;flex-wrap:wrap;gap:5px">'+k.map(function(x){return'<span style="padding:2px 9px;border-radius:999px;background:color-mix(in srgb,var(--accent) 12%,var(--panel));border:1px solid color-mix(in srgb,var(--accent) 40%,var(--line));color:var(--text)"><b>'+esc(x)+"</b>"+(nameOf(x)?" · "+esc(nameOf(x)):"")+"</span>"}).join("")+"</div></div>":""}
var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function fmtDayHistory(rows){
 if(!rows.length)return'<div style="opacity:.75">No day history yet (it starts from the update).</div>';
 var months=[],mm={};
 rows.forEach(function(o){
  var p=String(o.d||"").split("-");if(p.length<3)return;
  var y=+p[0],m=+p[1],d=+p[2],mk=p[0]+"-"+p[1];
  if(!mm[mk]){mm[mk]={y:y,m:m,lbl:(MON[m-1]||m)+" "+y,days:{}};months.push(mm[mk])}
  mm[mk].days[d]={n:+o.n||0,a:+o.a||0,raw:o.d};
 });
 months.sort(function(a,b){return(a.y-b.y)||(a.m-b.m)});
 var wd=["S","M","T","W","T","F","S"].map(function(w){return'<div style="text-align:center;font-size:9px;color:var(--muted);font-weight:700;padding:2px 0 4px;border-bottom:1px solid color-mix(in srgb,var(--text) 14%,var(--line));margin-bottom:2px">'+w+"</div>"}).join("");
 return'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;font-size:11px;color:var(--text)">'+
  '<span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:color-mix(in srgb,var(--accent) 22%,var(--panel));border:1px solid color-mix(in srgb,var(--accent) 60%,var(--line));vertical-align:-1px;margin-right:4px"></span>Visited: <b>visits</b> · 🤖 AI</span>'+
  '<span style="color:var(--muted)">· tap a day for details</span></div>'+
  '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start">'+
  months.map(function(mo){
   var first=new Date(mo.y,mo.m-1,1).getDay(),dim=new Date(mo.y,mo.m,0).getDate(),cells="";
   for(var i=0;i<first;i++)cells+="<div></div>";
   for(var d=1;d<=dim;d++){
    var info=mo.days[d];
    if(!info){cells+='<div style="height:34px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:10px;color:var(--muted);opacity:.55;border:1px solid color-mix(in srgb,var(--text) 10%,var(--line))">'+d+"</div>";continue}
    var pct=Math.min(34,14+info.n*2),tip=d+" "+mo.lbl+" — "+info.n+" visit"+(info.n===1?"":"s")+(info.a?" · 🤖 "+info.a+" AI":"");
    cells+='<div class="vCalD" data-tip="'+esc(tip)+'" title="'+esc(tip)+'" style="height:34px;padding:2px 2px;box-sizing:border-box;border-radius:7px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1;color:var(--text);background:color-mix(in srgb,var(--accent) '+pct+'%,var(--panel));border:1px solid color-mix(in srgb,var(--accent) 60%,var(--line))">'+
     '<span style="font-size:10.5px;font-weight:700">'+d+'</span>'+
     '<span style="font-size:8.5px;white-space:nowrap;letter-spacing:-.2px;margin-top:2px;font-weight:600;color:var(--text)">'+info.n+(info.a?' <span style="color:var(--accent);font-weight:700">🤖'+info.a+"</span>":"")+"</span></div>";
   }
   return'<div style="border:1px solid color-mix(in srgb,var(--text) 20%,var(--line));border-radius:10px;padding:8px;background:var(--panel)"><div style="font-weight:700;font-size:11.5px;color:var(--text);padding-bottom:4px;margin-bottom:5px;border-bottom:1px solid color-mix(in srgb,var(--text) 14%,var(--line))">'+esc(mo.lbl)+'</div><div style="display:grid;grid-template-columns:repeat(7,46px);gap:3px">'+wd+cells+"</div></div>";
  }).join("")+'</div><div class="vCalOut" style="margin-top:6px;font-size:11px;font-weight:600;min-height:14px;color:var(--text)"></div>';
}
function fmtT(s){s=Math.round(s||0);if(s<60)return s+" s";var m=Math.floor(s/60);return m<60?m+" min":Math.floor(m/60)+" h "+("0"+m%60).slice(-2)+" min"}
function hm(ts){try{return new Date(ts).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Dhaka"})}catch(e){return""}}
var DK={phone:["📱","Phone"],tablet:["🗒","Tablet"],laptop:["💻","Laptop"]};
var DEVBY={};
function devCell(id){var a=DEVBY[id]||[];if(!a.length)return"";   // what each ID used: icon, system and browser (same device twice = x2)
 if(!id){var c={};a.forEach(function(d){c[d.ty]=(c[d.ty]||0)+1});return"<small>"+Object.keys(c).map(function(k){return(DK[k]||DK.laptop)[0]+" "+c[k]}).join(" \u00b7 ")+"</small>"}
 var m={},o=[];a.slice().sort(function(x,y){return y.t-x.t}).forEach(function(d){var k=d.ty+"|"+d.os+"|"+d.br;if(m[k])m[k].n++;else{m[k]={d:d,n:1};o.push(m[k])}});
 return"<small>"+o.slice(0,3).map(function(x){return(DK[x.d.ty]||DK.laptop)[0]+" "+esc(x.d.os)+" \u00b7 "+esc(x.d.br)+(x.n>1?" \u00d7"+x.n:"")}).join("<br>")+(o.length>3?"<br>+"+(o.length-3)+" more":"")+"</small>"}
function kindTxt(d){return d.ty?(DK[d.ty]||DK.laptop).join(" ")+" \u00b7 "+esc(d.os)+" \u00b7 "+esc(d.br):""}
function devLine(d){var ago=Math.max(0,Math.round((LIVE.now-d.last)/60000));
 return(kindTxt(d)||"\u2754 Unknown device ("+esc(String(d.dev).slice(0,4))+")")+" \u2014 <b>"+fmtT(d.secs)+"</b> \u00b7 "+(d.active?"🟢 now":ago<1?"just now":ago<60?ago+" min ago":Math.floor(ago/60)+" h ago")+(d.top?" \u00b7 mostly "+esc(d.top):"")}
function devRows(o,k){return OPENW["d:"+k]&&o.dl&&o.dl.length?'<tr><td colspan="6" style="padding:2px 8px 10px 28px;font-size:13px">'+o.dl.map(devLine).join("<br>")+"</td></tr>":""}
function renderLive(){
 if(!LIVE)return;var y0=hold(),now=LIVE.now,a=[];
 (LIVE.people||[]).forEach(function(p){a.push({where:p.where,id:p.id,secs:p.secs,first:p.first,last:p.last,active:p.active,inapp:p.inapp,devs:p.devs,act:p.act,dl:p.dl})});
 (LIVE.guests||[]).forEach(function(g){a.push({where:g.where,id:"",dev:g.dev,secs:g.secs,first:g.first,last:g.last,active:g.active,inapp:g.inapp,devs:1,act:g.active?1:0,ty:g.ty,os:g.os,br:g.br})});
 a.sort(function(x,y){return(y.active-x.active)||(y.secs-x.secs)});
 var n=a.filter(function(o){return o.active}).length;
 $("vLiveN").textContent=LIVEBACK?"· "+a.length+" used the site yesterday":"· "+n+" active now · "+a.length+" used the site today";
 $("vLive").innerHTML=a.map(function(o){var ago=Math.max(0,Math.round((now-o.last)/60000));
  var k=o.id||"g:"+o.dev;return"<tr><td>"+(o.active?"🟢 now":"⚪ "+(ago<1?"just now":ago<60?ago+" min ago":Math.floor(ago/60)+" h ago"))+"</td><td>"+(o.id?esc(o.id):"👤 Guest")+"</td><td>"+(o.id?esc(nameOf(o.id)):"device "+esc(String(o.dev).slice(0,4))+(o.ty?" \u00b7 "+kindTxt(o):""))+"</td><td><b>"+fmtT(o.secs)+"</b></td><td>"+hm(o.first)+"</td><td>"+(o.devs>1?'<button type="button" class="s vWb" data-k="d:'+esc(k)+'" style="margin:0 6px 0 0;padding:1px 9px;font-size:12px">'+(OPENW["d:"+k]?"\u25be":"\u25b8")+" 💻 "+o.devs+" devices"+(o.act>1?" \xb7 "+o.act+" on now":"")+"</button>":"")+(o.inapp?"📲 in-app ":"")+((o.where||[]).length?'<button type="button" class="s vWb" data-k="'+esc(k)+'" style="margin:0;padding:1px 9px;font-size:12px">'+(OPENW[k]?"▾":"▸")+' 📍 Where</button>':"")+"</td></tr>"+devRows(o,k)+(OPENW[k]&&(o.where||[]).length?'<tr><td colspan="6" style="padding:2px 8px 10px 28px;font-size:13px">'+o.where.map(function(x){return esc(x[0])+" — <b>"+fmtT(x[1])+"</b>"}).join("<br>")+"</td></tr>":"")}).join("");
 $("vLiveNone").textContent=a.length?"":"Nobody has been seen yet today.";
 window.scrollTo(0,y0)}
async function loadLive(){var pin=ss("pin");if(!pin)return;try{var r=await (await fetch(SCRIPT_URL+"?"+new URLSearchParams({live:1,pin:pin,day:LIVEBACK}))).json();if(r&&r.ok){LIVE=r;renderLive()}}catch(e){}}
setInterval(function(){if(location.hash==="#admin"&&vis()&&ss("pin"))loadLive()},30000);
$("vLive").onclick=function(e){var b=e.target.closest&&e.target.closest(".vWb");if(!b)return;var k=b.getAttribute("data-k");OPENW[k]=!OPENW[k];renderLive()};
$("vLiveDay").onclick=function(){LIVEBACK=LIVEBACK?0:1;this.textContent=LIVEBACK?"📅 Yesterday":"📅 Today";LIVE=null;loadLive()};
var holdOn=false;
// keeps the panel as tall as it was while the lists redraw, so the page does not jump up; released on the next scroll/touch
function hold(){var c=box.querySelector(".card");
 if(!holdOn){c.style.minHeight=c.offsetHeight+"px";holdOn=true;var rel=function(){c.style.minHeight="";holdOn=false;["wheel","touchstart","keydown"].forEach(function(e){window.removeEventListener(e,rel)})};["wheel","touchstart","keydown"].forEach(function(e){window.addEventListener(e,rel,{passive:true})})}
 return window.pageYOffset}
var TDONLY=false,TODAY="",R=null,SK="id",SD=1,HIST={};
function renderRows(){
 if(!R)return;var y0=hold(),td=(R.days&&R.days[0]&&R.days[0].d===R.today)?R.days[0]:{v:0,g:0},only=TDONLY;
 var a=R.ids.filter(function(o){return!only||o.today>0});
 a.sort(function(x,y){var p,q;if(SK==="name"){p=nameOf(x.id).toLowerCase();q=nameOf(y.id).toLowerCase()}else{p=x[SK];q=y[SK]}
  return(p<q?-1:p>q?1:(x.id<y.id?-1:1))*SD});
 var h=a.map(function(o){return'<tr data-id="'+esc(o.id)+'" style="cursor:pointer"><td>'+esc(o.id)+"</td><td>"+esc(nameOf(o.id))+"</td><td>"+devCell(o.id)+"</td><td><b>"+o.visits+"</b></td><td>"+o.devices+"</td><td>"+esc(o.last)+"</td><td>"+(o.today?"<b>"+o.today+"</b>":"")+"</td><td>"+(o.ai||"")+"</td><td>"+(o.aiToday?"<b>"+o.aiToday+"</b>":"")+"</td></tr>"}).join("");
 if(!only||td.g>0)h+='<tr><td>👤 Guest</td><td>no ID</td><td>'+devCell("")+'</td><td><b>'+R.guest.visits+"</b></td><td>"+R.guest.devices+"</td><td>"+esc(R.guest.last)+"</td><td>"+(td.g?"<b>"+td.g+"</b>":"")+"</td><td>"+(R.guest.ai||"")+"</td><td>"+(R.guest.aiToday?"<b>"+R.guest.aiToday+"</b>":"")+"</td></tr>";
 $("vRows").innerHTML=h;$("vNone").textContent=a.length?"":(only?"No student ID has visited today.":"No student ID has visited yet.");
 Array.from($("vHead").querySelectorAll("th")).forEach(function(t){var k=t.getAttribute("data-k");t.style.cursor="pointer";t.textContent=t.textContent.replace(/ [▲▼]$/,"")+(k===SK?(SD>0?" ▲":" ▼"):"")});
 window.scrollTo(0,y0)}
function renderHours(hs){var mx=Math.max.apply(null,hs.concat([1])),b="",l="";
 hs.forEach(function(n,i){b+='<div title="'+i+':00 – '+n+' visit'+(n===1?"":"s")+'" style="flex:1;min-width:0;height:'+(n?Math.max(3,Math.round(n/mx*100)):0)+'%;background:currentColor;opacity:.55;border-radius:3px 3px 0 0"></div>';l+='<div style="flex:1;text-align:center">'+(i%3===0?i:"")+"</div>"});
 $("vHr").innerHTML='<div style="display:flex;align-items:flex-end;gap:2px;height:70px;border-bottom:1px solid var(--line)">'+b+'</div><div class="tiny" style="display:flex;gap:2px">'+l+"</div>"+(mx>1||hs.some(Boolean)?"":'<div class="tiny">No visits yet.</div>')}
async function loadDev(pin){
 try{var r=await (await fetch(SCRIPT_URL+"?"+new URLSearchParams({devstats:1,pin:pin}))).json();
  if(!r||!r.ok){$("vDev").textContent="Update Code.gs (Deploy > New version) to see devices and errors.";return}
  DEVBY=r.byId||{};if(R)renderRows();
  var T=r.types||{},tot=r.total||0,pc=function(n){return tot?Math.round(n/tot*100)+"%":"0%"};
  function top(m,n){return Object.keys(m||{}).sort(function(a,b){return m[b]-m[a]}).slice(0,n).map(function(k){return esc(k)+" "+m[k]}).join(" \u00b7 ")}
  $("vDev").innerHTML=tot?"\U0001F4F1 Phone <b>"+(T.phone||0)+"</b> ("+pc(T.phone||0)+") \u00b7 \U0001F4BB Laptop <b>"+(T.laptop||0)+"</b> ("+pc(T.laptop||0)+") \u00b7 \U0001F5D2 Tablet <b>"+(T.tablet||0)+"</b> ("+pc(T.tablet||0)+")<br>System: "+top(r.os,5)+"<br>Browser: "+top(r.br,6)+'<br><span style="opacity:.7">'+tot+" device"+(tot===1?"":"s")+" recorded since this update.</span>":"No device recorded yet (it fills in as people visit).";
  var er=r.errors||[];$("vErr").innerHTML=er.length?"<table><thead><tr><th>Error</th><th>File \u00b7 screen</th><th>Devices</th><th>Last</th></tr></thead><tbody>"+er.map(function(e){return"<tr><td>"+esc(e.msg)+"</td><td>"+esc(e.src)+"<br>"+esc(e.page)+"</td><td><b>"+e.devs+"</b></td><td>"+esc(e.last)+"</td></tr>"}).join("")+"</tbody></table>":"\u2705 No page errors recorded.";
 }catch(e){$("vDev").textContent="Could not load devices."}}
async function loadV(askPin){
 var pin=ss("pin");
 if(!pin){if(!askPin){msg("Press “Refresh visitors” (it asks for the admin PIN).");return}pin=prompt("Admin PIN")||"";if(!pin)return;ss("pin",pin)}
var y1=hold();msg("⏳ Loading…");window.scrollTo(0,y1);
 try{
  var r=await (await fetch(SCRIPT_URL+"?"+new URLSearchParams({visits:1,pin:pin,dev:DEV}))).json();
  if(r&&r.error==="pin"){ss("pin",null);ntfOff();msg("Wrong PIN. Press Refresh visitors to try again.");return}
  if(!r||!r.ok){msg("The Apps Script does not have the visitor part yet (Code.gs + New version).");return}
  R=r;HIST={};TODAY=r.today;var td=(r.days&&r.days[0]&&r.days[0].d===r.today)?r.days[0]:{v:0,g:0};
  msg("Total visits: "+r.total+" · Today: "+td.v+" visits (🪪 ID "+(td.v-td.g)+" · 👤 guest "+td.g+") from "+(r.todayDevices||0)+" device"+(r.todayDevices===1?"":"s")+" and "+(r.todayIds||0)+" ID"+(r.todayIds===1?"":"s")+" · 🤖 AI today: "+(r.aiToday||0)+" from "+(r.aiUsersToday||0)+" ID"+(r.aiUsersToday===1?"":"s")+" (total "+(r.aiTotal||0)+")  · All devices: "+r.devices+" · IDs seen: "+r.ids.length+" · Guest visits: "+r.guest.visits+" ("+r.guest.devices+" device"+(r.guest.devices===1?"":"s")+")");
  renderRows();renderMulti(r.multi||[]);renderHours(r.hours||[]);loadLive();loadDev(pin);
  window.scrollTo(0,y1);
  $("vDays").innerHTML=(r.days||[]).map(function(d){return"<tr><td>"+esc(d.d)+"</td><td>"+d.v+"</td><td><b>"+(d.v-d.g)+"</b></td><td>"+d.g+"</td></tr>"}).join("")||'<tr><td colspan="4">No visits yet.</td></tr>';ntfBtn()
 }catch(e){msg("Could not load visitors: "+(e.message||e))}}
$("vTd").onclick=function(){TDONLY=!TDONLY;this.textContent="📅 Only IDs that visited today: "+(TDONLY?"✅ on":"off");renderRows()};
$("vHead").onclick=function(e){var t=e.target.closest("th");if(!t)return;var k=t.getAttribute("data-k");if(!k)return;if(k===SK)SD=-SD;else{SK=k;SD=(k==="id"||k==="name")?1:-1}renderRows()};
$("vRows").onclick=async function(e){var cd=e.target.closest&&e.target.closest(".vCalD");if(cd){var vd=cd.closest(".vD"),out=vd&&vd.querySelector(".vCalOut");if(out)out.textContent=cd.getAttribute("data-tip")||"";return}var tr=e.target.closest("tr[data-id]");if(!tr)return;var nx=tr.nextElementSibling;
 if(nx&&nx.className==="vD"){nx.remove();return}
 var id=tr.getAttribute("data-id"),d=document.createElement("tr");d.className="vD";d.innerHTML='<td colspan="9" class="tiny" style="padding:10px 12px">⏳ Loading…</td>';tr.after(d);
 try{if(!HIST[id]){var r=await (await fetch(SCRIPT_URL+"?"+new URLSearchParams({visitdays:1,pin:ss("pin")||"",id:id}))).json();
   if(r&&r.error==="pin"){ss("pin",null);ntfOff();d.remove();return}
   if(!r||!r.ok){d.firstChild.textContent="Update Code.gs and deploy a New version.";return}HIST[id]=r.rows}
  d.firstChild.innerHTML=fmtDayHistory(HIST[id])+shared(id)}
 catch(x){d.firstChild.textContent="Could not load: "+(x.message||x)}};
// ----- alert settings: the little 🔔 button is only created AFTER the server accepted the admin PIN, so students never see it -----
var NM=[["off","🔕 Off"],["all","👀 Every visit"],["id","🪪 Only students with an ID"],["new","🆕 Only first-time devices"],["guest","👤 Only guests (no ID)"],["watch","⭐ Only people on my list"],["except","🚫 Everyone except people on my list"]],ntfLoaded=false;
function ntfOff(){var x=$("vNtf");if(x)x.remove();ntfLoaded=false}
function ntfIds(ta){return Array.from(new Set((ta.value.match(/\d+/g)||[]).filter(function(x){return x.length===8})))}
function chanHtml(p,t,note){return'<div style="margin:0 0 12px;padding:8px;border:1px solid var(--line);border-radius:10px"><b class="tiny">'+t+'</b>'+(note?'<div class="tiny" id="'+p+'Note"></div>':'')+
 '<label style="display:flex;align-items:center;gap:8px;margin:8px 0;font-weight:600"><input type="checkbox" id="'+p+'Ord" style="width:20px;height:20px;min-width:20px;padding:0;margin:0;flex:none"> 🧸 New print orders</label>'+
 '<select id="'+p+'Mode" style="display:block;width:100%;margin:8px 0;padding:8px">'+NM.map(function(m){return'<option value="'+m[0]+'">'+m[1]+'</option>'}).join("")+'</select>'+
 '<div class="tiny">IDs on my list (8 digits, one per line). Used by the two “list” choices above:</div><textarea id="'+p+'Ids" rows="3" style="width:100%;margin:6px 0;padding:8px;box-sizing:border-box" placeholder="e.g. 25101000"></textarea><div class="tiny" id="'+p+'Names"></div></div>'}
function ntfBtn(){
 if($("vNtf"))return;var w=document.createElement("div");w.id="vNtf";w.style.cssText="margin-top:10px;text-align:right";
 w.innerHTML='<button type="button" class="s" id="lB" title="Logins" aria-label="Logins" style="padding:2px 8px;font-size:13px;opacity:.5;margin-right:4px">🔑</button><button type="button" class="s" id="nB" title="Alert settings" aria-label="Alert settings" style="padding:2px 8px;font-size:13px;opacity:.5">🔔</button>'+
  '<div id="lP" class="hidden" style="text-align:left;margin-top:8px;padding:10px;border:2px dashed var(--line);border-radius:12px;overflow-x:auto"><div class="tiny" id="lSum"></div>'+
  '<table><thead><tr><th>ID</th><th>Name</th><th>Logins</th><th>Last way</th></tr></thead><tbody id="lIds"></tbody></table>'+
  '<div class="tiny" style="margin:10px 0 4px;font-weight:600">Latest logins</div>'+
  '<table><thead><tr><th>Time</th><th>ID</th><th>Name</th><th>How</th></tr></thead><tbody id="lRows"></tbody></table></div>'+
  '<div id="nP" class="hidden" style="text-align:left;margin-top:8px;padding:10px;border:2px dashed var(--line);border-radius:12px">'+
  chanHtml("n","📱 ntfy app",false)+chanHtml("t","✈️ Telegram",true)+
  '<button type="button" class="p" id="nSave" style="margin-top:4px">💾 Save</button> <button type="button" class="s" id="nTest" style="margin-top:4px">📨 Test all</button> <button type="button" class="s" id="tTest" style="margin-top:4px">✈️ Test Telegram</button> <span class="tiny" id="nMsg"></span>'+
  '<p class="tiny" style="margin-top:8px">Each app has its own settings, so you can use one, the other, or both. The list is used when “Only people on my list” is chosen (visits and logins).</p></div>';
 $("vSum").parentNode.appendChild(w);
 var P=$("nP"),M=$("nMsg"),CH=["n","t"];
 function names(c){$(c+"Names").textContent=ntfIds($(c+"Ids")).map(function(i){return i+(nameOf(i)?" · "+nameOf(i):"")}).join("  |  ")}
 CH.forEach(function(c){$(c+"Ids").addEventListener("input",function(){names(c)})});
 $("nB").onclick=async function(){P.classList.toggle("hidden");if(P.classList.contains("hidden")||ntfLoaded)return;
  M.textContent="⏳";try{var r=await (await fetch(SCRIPT_URL+"?"+new URLSearchParams({notify:1,pin:ss("pin")||""}))).json();
   if(r&&r.error==="pin"){ss("pin",null);ntfOff();return}
   if(!r||!r.ok){M.textContent="Update Code.gs (alert settings) and deploy a New version.";return}
   var cf={n:r.n||{mode:r.mode,ids:r.ids,orders:r.orders},t:r.t||{mode:"off",ids:[],orders:true}};
   CH.forEach(function(c){var o=cf[c];$(c+"Ord").checked=o.orders!==false;$(c+"Mode").value=o.mode||"off";$(c+"Ids").value=(o.ids||[]).join("\n");names(c)});
   $("tNote").textContent=r.tgReady?"✅ Telegram is connected.":"⚠️ Telegram is not set up yet (run setTelegram in Apps Script).";
   ntfLoaded=true;M.textContent=""}catch(e){M.textContent="Could not load: "+(e.message||e)}};
 $("lB").onclick=async function(){var LP=$("lP");LP.classList.toggle("hidden");if(LP.classList.contains("hidden"))return;
  $("lSum").textContent="⏳ Loading…";
  try{var r=await (await fetch(SCRIPT_URL+"?"+new URLSearchParams({logins:1,pin:ss("pin")||""}))).json();
   if(r&&r.error==="pin"){ss("pin",null);ntfOff();return}
   if(!r||!r.ok){$("lSum").textContent="Update Code.gs (logins part) and deploy a New version.";return}
   $("lSum").textContent="Total logins: "+r.total+" · Different IDs: "+r.ids.length;
   var lw={};r.rows.forEach(function(o){if(!lw[o.id])lw[o.id]=o.via});
   $("lIds").innerHTML=r.ids.map(function(o){return"<tr><td>"+esc(o.id)+"</td><td>"+esc(nameOf(o.id))+"</td><td><b>"+o.n+"</b></td><td>"+esc(lw[o.id]||"older")+"</td></tr>"}).join("")||'<tr><td colspan="4">No logins yet.</td></tr>';
   $("lRows").innerHTML=r.rows.map(function(o){return"<tr><td>"+esc(o.t)+"</td><td>"+esc(o.id)+"</td><td>"+esc(nameOf(o.id))+"</td><td>"+esc(o.via)+"</td></tr>"}).join("")||'<tr><td colspan="4">No logins yet.</td></tr>'}
  catch(e){$("lSum").textContent="Could not load: "+(e.message||e)}};
 function testAlert(only){return async function(){M.textContent="⏳ Sending…";
  try{var r=await (await fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"ntfytest",pin:ss("pin")||"",only:only})})).json();
   if(r&&r.error==="pin"){ss("pin",null);ntfOff();return}
   if(!r||!r.ok){M.textContent="Update Code.gs (ntfy test) and deploy a New version.";return}
   M.textContent=r.res.join(" · ")}catch(e){M.textContent="Could not test: "+(e.message||e)}}}
 $("nTest").onclick=testAlert("");$("tTest").onclick=testAlert("tg");
 $("nSave").onclick=async function(){
  var bad=[];CH.forEach(function(c){bad=bad.concat(($(c+"Ids").value.match(/\d+/g)||[]).filter(function(x){return x.length!==8}))});if(bad.length){M.textContent="IDs have 8 digits: "+bad.join(", ");return}
  function cfg(c){return{orders:$(c+"Ord").checked,mode:$(c+"Mode").value,ids:ntfIds($(c+"Ids"))}}
  M.textContent="⏳ Saving…";try{var r=await (await fetch(SCRIPT_URL,{method:"POST",body:JSON.stringify({action:"notify",pin:ss("pin")||"",n:cfg("n"),t:cfg("t")})})).json();
   if(r&&r.error==="pin"){ss("pin",null);ntfOff();return}
   M.textContent=r&&r.ok?"✅ Saved":"Could not save (update Code.gs and deploy a New version)"}catch(e){M.textContent="Could not save: "+(e.message||e)}}}
$("vRef").onclick=function(){loadV(true)};
function maybe(){if(location.hash==="#admin")setTimeout(function(){loadV(false)},900)}
window.addEventListener("hashchange",maybe);maybe();
})();