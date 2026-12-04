// photos-pdf.js: the "Photos -> PDF" tool. Loaded AFTER app.js (it uses app.js helpers like $, say, save, photosToPdf, loadImg, isImgFile, show).
window.__assetsReady.then(function(){
var A=window.APP,$=A.$,say=A.say,save=A.save,openPdf=A.openPdf,needPdfLib=A.needPdfLib,photosToPdf=A.photosToPdf,photoJpeg=A.photoJpeg,isImgFile=A.isImgFile,loadImg=A.loadImg,startUpload=A.startUpload,buildDocx=A.buildDocx,imgBlob=A.imgBlob,addScript=A.addScript,sleep=A.sleep,bearReact=A.bearReact,guideSteps=A.guideSteps,copyLink=A.copyLink,chromeUrl=A.chromeUrl,browserUrl=A.browserUrl,IAB=A.IAB,IOS=A.IOS,H2C=A.H2C,PHOTO_MAX=A.PHOTO_MAX,cur=A.cur,show=A.show;
// ----- Photos -> PDF tool (Download only tab): pick photos, put them in order, download ONE pdf -----
var PP=[],ppUrls=[];
function ppRender(){
 ppUrls.forEach(function(u){URL.revokeObjectURL(u)});ppUrls=PP.map(function(f){return URL.createObjectURL(f)});
 $("ppGrid").innerHTML=PP.map(function(f,i){return'<div class="pph"><span class="pn">'+(i+1)+'</span><img alt="Photo '+(i+1)+'" src="'+ppUrls[i]+'"><div class="pb"><button type="button" class="s" data-pm="'+i+'"'+(i===0?" disabled":"")+'>◀</button><button type="button" class="s" data-pp="'+i+'"'+(i===PP.length-1?" disabled":"")+'>▶</button><button type="button" class="s" data-pe="'+i+'" title="Edit this photo: crop, draw, add a picture on top…"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button><button type="button" class="s danger" data-px="'+i+'">✕</button></div></div>'}).join("");
 $("ppInfo").textContent=PP.length?PP.length+" photo"+(PP.length>1?"s":"")+" → "+PP.length+" page"+(PP.length>1?"s":"")+". Use ◀ ▶ to change the order, ✕ to remove, tap a photo to see it bigger.":"";
 $("ppDl").disabled=!PP.length;$("ppDl").textContent="📥 Download PDF"+(PP.length?" ("+PP.length+" page"+(PP.length>1?"s":"")+")":"")}
async function ppAddFiles(fs){
 fs=Array.prototype.slice.call(fs);if(!fs.length)return;say("errPp","");$("ppOk").classList.add("hidden");
 var bad=[],full=false;$("ppBusy").textContent="⏳ Adding…";
 for(var i=0;i<fs.length;i++){var f=fs[i];
  if(!isImgFile(f)){bad.push(f.name||"file");continue}
  if(PP.length>=PHOTO_MAX){full=true;break}
  try{var r=await loadImg(f);URL.revokeObjectURL(r.url);PP.push(f)}catch(e){bad.push(f.name||"photo")}}
 $("ppBusy").textContent="";
 if(bad.length)say("errPp","Could not use: "+bad.join(", ")+". Only photos (JPG, PNG…) work here. For iPhone HEIC photos, use Take a photo or open this page in Safari.");
 else if(full)say("errPp","Only "+PHOTO_MAX+" photos fit in one PDF.");
 ppRender()}
$("ppAdd").onchange=function(){var fs=Array.prototype.slice.call(this.files);this.value="";ppAddFiles(fs)};
$("ppCam").onchange=function(){var fs=Array.prototype.slice.call(this.files);this.value="";ppAddFiles(fs)};
function ppLoadEd(){return window.photoEdit?Promise.resolve():new Promise(function(res,rej){var s=document.createElement("script");s.src="photo-edit.js?v="+(window.__V||Date.now());s.onload=res;s.onerror=function(){rej(new Error("The photo editor could not be loaded (is photo-edit.js uploaded to the website?)."))};document.head.appendChild(s)})}
async function ppEdit(i){var f0=PP[i];if(!f0)return;say("errPp","");$("ppBusy").textContent="⏳ Opening the photo editor…";
 try{await ppLoadEd();$("ppBusy").textContent="";var f=await window.photoEdit(f0,{title:"Photo "+(i+1)});if(f&&PP[i]===f0){PP[i]=f;ppRender()}}
 catch(e){$("ppBusy").textContent="";say("errPp",(e&&e.message)||"Could not open the photo editor.")}}
$("ppGrid").addEventListener("click",function(e){var t=e.target.closest?e.target.closest("button"):e.target;if(!t)return;var pe=t.getAttribute("data-pe");if(pe!==null){ppEdit(+pe);return}var m=t.getAttribute("data-pm"),p=t.getAttribute("data-pp"),x=t.getAttribute("data-px");$("ppOk").classList.add("hidden");
 if(m!==null){m=+m;if(m>0){var a=PP[m];PP[m]=PP[m-1];PP[m-1]=a;ppRender()}}
 else if(p!==null){p=+p;if(p<PP.length-1){var b=PP[p];PP[p]=PP[p+1];PP[p+1]=b;ppRender()}}
 else if(x!==null){PP.splice(+x,1);ppRender()}});
$("ppDl").onclick=async function(){
 if(!PP.length)return;var b=this;b.disabled=true;b.textContent="⏳ Making your PDF…";say("errPp","");
 try{var f=await photosToPdf(PP),d=new Date(),z=function(n){return(n<10?"0":"")+n};
  await save(f,"Photos_"+d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+"-"+z(d.getHours())+z(d.getMinutes())+".pdf");
  ppSoon(1);$("ppOk").classList.remove("hidden");bearReact("cheer")}
 catch(e){say("errPp",e&&e.message==="blocked"?"Could not load the PDF maker here. Open this page in your browser and try again.":(e&&e.message)||"Could not make the PDF. Try fewer photos.")}
 finally{ppRender()}};
$("ppOpen").onclick=function(){PP=[];ppId=null;ppKeys=new Map();ppBlob=0;ppStat("");$("ppOk").classList.add("hidden");say("errPp","");ppRender();show(["sp"]);needPdfLib().catch(function(){})};
$("ppBack").onclick=function(){show(["s1"])};
$("ppHelp").innerHTML+=guideSteps()+'<div class="frow">'+(IAB&&!IOS?'<button type="button" class="p" id="ppChrome">🌐 Open in Chrome</button><button type="button" class="s" id="ppOther">🌍 Other browser</button>':'')+'<button type="button" class="s" id="ppCopy">📋 Copy link</button></div>';
$("ppCopy").onclick=function(){copyLink(this)};if($("ppChrome"))$("ppChrome").onclick=function(){location.href=chromeUrl()};if($("ppOther"))$("ppOther").onclick=function(){location.href=browserUrl()};
if(IAB&&!IOS)$("ppHelp").open=true;
// paste: Ctrl+V on this page adds the copied picture(s); the button does the same
window.addEventListener("paste",async function(e){var sp=$("sp");if(!sp||sp.classList.contains("hidden"))return;var cd=e.clipboardData;if(!cd)return;var fs=[];
 if(cd.files&&cd.files.length)fs=Array.prototype.slice.call(cd.files);else if(cd.items)Array.prototype.forEach.call(cd.items,function(it){if(it.kind==="file"){var f=it.getAsFile();if(f)fs.push(f)}});
 fs=fs.filter(isImgFile);if(!fs.length)return;e.preventDefault();var n=0;
 fs=fs.map(function(f){if(f.name&&!/^image\.\w+$/i.test(f.name))return f;var ext=((f.type||"image/png").split("/")[1]||"png").replace("jpeg","jpg");return new File([f],"Pasted image "+(Date.now()%100000)+"-"+(++n)+"."+ext,{type:f.type||"image/png"})});
 await ppAddFiles(fs)});

// ----- SAVED PROJECTS (same store as the PDF editor, window.__proj from pdf-edit.js): your photos are kept 7 days in THIS browser, nothing is uploaded -----
var ppId=null,ppKeys=new Map(),ppBlob=0,ppT=0,ppBusyS=false,ppDirty=false,PP_LIMIT=150*1024*1024;
function ppStat(t,w){var e=$("ppSaveSt");if(e){e.textContent=t;e.style.color=w?"#b45309":""}}
function ppSoon(now){clearTimeout(ppT);ppT=setTimeout(ppSave,now?0:1500)}
async function ppSave(){var P=window.__proj;if(!P||!PP.length)return;if(ppBusyS){ppDirty=true;return}ppBusyS=true;ppDirty=false;var marks=[];
 try{if(!ppId)ppId="pp"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  var puts=[],keep=[],bytes=0,order=PP.map(function(f){var k=ppKeys.get(f);if(!k){k=ppId+":f"+(++ppBlob);ppKeys.set(f,k);marks.push(function(){ppKeys["delete"](f)});puts.push({k:k,data:f})}keep.push(k);bytes+=f.size||0;return k});
  if(bytes>PP_LIMIT){marks.forEach(function(m){m()});ppStat("⚠️ Too big to keep a saved copy here.",1);return}
  await P.save({id:ppId,type:"pp",name:"Photos ("+PP.length+")",t:Date.now(),pages:PP.length,bytes:bytes},{order:order,ppBlob:ppBlob},puts,keep);
  ppStat("💾 Saved on this device and kept "+P.days+" days. You can continue it later from the first screen.")}
 catch(e){marks.forEach(function(m){m()});ppStat("⚠️ Could not keep a saved copy here (the browser blocked it, or its storage is full).",1)}
 finally{ppBusyS=false;if(ppDirty)ppSoon()}}
async function ppListSaved(){var box=$("ppSaved"),P=window.__proj;if(!box||!P)return;
 try{var L=await P.list("pp");if(!L.length||PP.length){box.classList.add("hidden");box.innerHTML="";return}
  box.classList.remove("hidden");
  box.innerHTML='<div class="pjh">💾 Continue where you stopped <small>(kept '+P.days+' days, on this device only)</small></div>'+L.map(function(m){return'<div class="pjr"><div class="pjt"><b>'+P.esc(m.name)+'</b><small>saved '+P.ago(m.t)+' · '+P.mb(m.bytes)+'</small></div><button type="button" class="p" data-ps="'+P.esc(m.id)+'">Continue</button><button type="button" class="s" data-psx="'+P.esc(m.id)+'" aria-label="Delete this saved project">✕</button></div>'}).join("")}
 catch(e){box.classList.add("hidden")}}
async function ppRestore(id){var P=window.__proj;$("ppBusy").textContent="⏳ Opening your saved photos…";say("errPp","");
 try{var r=await P.load(id);if(!r)throw new Error("That saved project is gone.");var files=[],km=new Map();
  r.p.order.forEach(function(k){var f=r.blobs[k];if(!f)throw new Error("A saved photo is missing, so this project cannot be opened.");files.push(f);km.set(f,k)});
  PP=files;ppKeys=km;ppId=id;ppBlob=r.p.ppBlob||0;$("ppBusy").textContent="";ppRender()}
 catch(e){$("ppBusy").textContent="";say("errPp",(e&&e.message)||"Could not open the saved photos.");ppListSaved()}}
(function(){
 if(!document.getElementById("pjCssPP")){var c=document.createElement("style");c.id="pjCssPP";c.textContent=".pjh{font-weight:700;margin:2px 0 6px}.pjh small{font-weight:400;opacity:.7}.pjr{display:flex;align-items:center;gap:6px;padding:8px;margin:0 0 6px;border:2px solid var(--accent,#8a4dff);border-radius:12px;background:var(--panel,#fff)}.pjr .pjt{flex:1;min-width:0}.pjr .pjt b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pjr .pjt small{opacity:.7}.pjr button{margin:0;flex:none;min-height:38px}";document.head.appendChild(c)}
 var g=$("ppGrid"),box=document.createElement("div");box.id="ppSaved";box.className="hidden";box.style.margin="0 0 10px";g.parentNode.insertBefore(box,g);
 $("ppInfo").insertAdjacentHTML("afterend",'<div class="tiny" id="ppSaveSt"></div>');
 box.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button");if(!b)return;var o=b.getAttribute("data-ps"),x=b.getAttribute("data-psx");
  if(o)ppRestore(o);else if(x&&confirm("Delete this saved project from this device?"))window.__proj.del(x).then(ppListSaved,ppListSaved)});
 var _r=ppRender;ppRender=function(){_r.apply(this,arguments);if(PP.length){box.classList.add("hidden");ppSoon()}else ppListSaved()};   // every change is saved a moment later
 var tries=0;(function wait(){if(window.__proj){ppListSaved();return}if(++tries<12)setTimeout(wait,500)})()   // pdf-edit.js may load a moment after this file
})();
window.ppAddFiles=ppAddFiles;   // app.js drop handler calls this
});