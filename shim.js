/* Erarslan Sigorta – Claude dışı çalışma katmanı
   Uygulamanın kullandığı claude.use("db"|"user"|"downloads") arayüzünü Firebase ile sağlar. */
(function(){
const CFG=window.FIREBASE_CONFIG||{},OWN=(window.OWNER_EMAILS||[]).map(x=>String(x).toLowerCase());
let BK=null,ready,resolveReady;ready=new Promise(r=>resolveReady=r);
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const ERR={"auth/invalid-credential":"E-posta veya şifre hatalı.","auth/wrong-password":"E-posta veya şifre hatalı.","auth/user-not-found":"E-posta veya şifre hatalı.","auth/invalid-email":"Geçerli bir e-posta yazın.","auth/too-many-requests":"Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.","auth/network-request-failed":"İnternet bağlantısı yok.","auth/email-already-in-use":"Bu e-posta zaten kayıtlı.","auth/weak-password":"Şifre en az 6 karakter olmalı.","not-member":"Bu e-posta ekip listesinde yok. Yöneticiden sizi eklemesini isteyin."};
const em=e=>ERR[e&&e.code]||ERR[e&&e.message]||("Hata: "+((e&&(e.code||e.message))||e));
/* ---------- giriş ekranı ---------- */
const css=document.createElement("style");css.textContent=`
#lg{position:fixed;inset:0;z-index:1000;background:linear-gradient(160deg,#10151d,#1c2431);display:flex;align-items:center;justify-content:center;padding:16px;font-family:var(--ff,system-ui,sans-serif)}
#lg .box{background:#fff;color:#1c2431;border-radius:14px;padding:26px 24px;width:100%;max-width:360px;box-shadow:0 12px 40px rgba(0,0,0,.4);border-top:4px solid #b08a2e}
#lg h1{margin:8px 0 2px;font:700 22px Georgia,serif;color:#1c2431;text-align:center}#lg .sl{text-align:center;font:italic 12px Georgia,serif;color:#677084;margin-bottom:16px}
#lg img{display:block;margin:0 auto;border-radius:10px}#lg label{display:block;font-size:13px;margin:10px 0 4px;color:#444}
#lg input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cfd4dc;border-radius:8px;font:inherit}
#lg button.pr{width:100%;margin-top:16px;background:#b08a2e;color:#fff;border:0;border-radius:8px;padding:11px;font:inherit;font-weight:700;cursor:pointer}
#lg button.ln{background:none;border:0;color:#677084;margin-top:10px;cursor:pointer;font:inherit;font-size:13px;text-decoration:underline;width:100%}
#lg .er{color:#c23b3b;font-size:13px;min-height:18px;margin-top:10px;text-align:center}#lg .ok{color:#2f8f5b}
#acc{position:fixed;right:12px;bottom:12px;z-index:900;background:#1c2431;color:#fff;border:1px solid #b08a2e;border-radius:99px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.3)}
#accd{border:0;border-radius:12px;padding:18px;max-width:420px;width:92vw;background:var(--card,#fff);color:var(--ink,#1c2431)}#accd::backdrop{background:rgba(0,0,0,.5)}
#accd input{width:100%;box-sizing:border-box;margin:4px 0 8px}#accd h3{margin:14px 0 6px}#accd .mem{display:flex;justify-content:space-between;gap:8px;border-top:1px solid var(--line,#ddd);padding:5px 0;font-size:14px}
#accd .row2{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}`;if(!window.SHEETS_URL)css.textContent+="#bSync{display:none!important}";document.head.appendChild(css);
let lg;
function showLogin(msg){
  if(!lg){lg=document.createElement("div");lg.id="lg";document.body.appendChild(lg)}
  const ico=document.querySelector("#ico");
  lg.innerHTML=`<form class="box" id="lgf">${ico?`<img src="${ico.href}" width="64" height="64" alt="">`:""}<h1>Erarslan Sigorta</h1><div class="sl">Hazırlıklı olmak iyidir.</div>
  <label>E-posta</label><input id="lge" type="email" autocomplete="username" required><label>Şifre</label><input id="lgp" type="password" autocomplete="current-password" required>
  <button class="pr" type="submit">Giriş Yap</button><button class="ln" type="button" id="lgr">Şifremi unuttum</button><div class="er" id="lgm">${esc(msg||"")}</div></form>`;
  const m=t=>{const e=$("#lgm");e.textContent=t;e.className="er"};
  $("#lgf").onsubmit=async e=>{e.preventDefault();m("Giriş yapılıyor...");try{await BK.signIn($("#lge").value.trim(),$("#lgp").value)}catch(x){m(em(x))}};
  $("#lgr").onclick=async()=>{const v=$("#lge").value.trim();if(!v){m("Önce e-posta adresinizi yazın.");return}try{await BK.reset(v);const e=$("#lgm");e.textContent="Şifre yenileme bağlantısı e-postanıza gönderildi.";e.className="er ok"}catch(x){m(em(x))}}}
function askName(){return new Promise(res=>{
  lg=lg||Object.assign(document.createElement("div"),{id:"lg"});if(!lg.isConnected)document.body.appendChild(lg);
  lg.innerHTML=`<form class="box" id="nmf"><h1>Hoş geldiniz</h1><div class="sl">Ekipte görünecek adınızı yazın</div><label>Ad Soyad</label><input id="nmi" required maxlength="40"><button class="pr" type="submit">Devam</button></form>`;
  $("#nmf").onsubmit=e=>{e.preventDefault();res($("#nmi").value.trim())}})}
/* ---------- oturum akışı ---------- */
async function boot(){
  if(!CFG.apiKey&&!window.BACKEND_URL){document.body.insertAdjacentHTML("beforeend",`<div id="lg"><div class="box"><h1>Kurulum gerekli</h1><div class="sl">firebase-config.js dosyası doldurulmamış.</div></div></div>`);return}
  try{const mod=await import(window.BACKEND_URL||"./backend-firebase.js");BK=await mod.default(CFG)}catch(e){document.body.insertAdjacentHTML("beforeend",`<div id="lg"><div class="box"><h1>Bağlanılamadı</h1><div class="sl">${esc(e&&e.message||e)}</div></div></div>`);return}
  showLogin();
  BK.onAuth(async u=>{
    if(!u){BK.user=null;showLogin();return}
    try{await BK.checkMember(u)}catch(e){await BK.signOut();showLogin(em(e));return}
    let nm=await BK.myName(u);if(!nm){nm=await askName()||u.email;await BK.setName(u,nm)}
    BK.user={uid:u.uid,email:(u.email||"").toLowerCase(),name:nm};
    if(lg){lg.remove();lg=null}
    accUi();resolveReady(BK)})}
/* ---------- hesap menüsü ---------- */
function accUi(){
  if($("#acc"))return;const b=document.createElement("button");b.id="acc";b.textContent="👤 "+BK.user.name;document.body.appendChild(b);
  const d=document.createElement("dialog");d.id="accd";document.body.appendChild(d);
  const owner=OWN.includes(BK.user.email);
  const draw=async()=>{let mem="";if(owner){try{const L=await BK.members();mem=`<h3>Ekip Üyeleri</h3>`+L.map(x=>`<div class="mem"><span>${esc(x.name||"")} <small>${esc(x.id)}</small></span>${x.id===BK.user.email?"":`<button class="btn ghost" data-rm="${esc(x.id)}">Çıkar</button>`}</div>`).join("")+`<h3>Kullanıcı Ekle</h3><input id="nu_n" placeholder="Ad Soyad"><input id="nu_e" type="email" placeholder="E-posta"><input id="nu_p" type="text" placeholder="Geçici şifre (en az 6 karakter)"><button class="btn" id="nu_add">Ekle</button><div class="meta" id="nu_m"></div>`}catch(e){mem=`<div class="meta">Liste okunamadı: ${esc(e.message||e)}</div>`}}
    d.innerHTML=`<h2 style="margin-top:0">Hesabım</h2><div><b>${esc(BK.user.name)}</b><div class="meta">${esc(BK.user.email)}${owner?" · Yönetici":""}</div></div>${mem}<div class="row2"><button class="btn ghost" id="a_bk">Yedek Al (JSON)</button>${owner?`<button class="btn ghost" id="a_rt">Yedekten Yükle</button><input type="file" id="a_rf" accept=".json,application/json" hidden>`:""}<button class="btn ghost" id="a_rs">Şifre Yenileme E-postası Gönder</button><button class="btn ghost" id="a_out">Çıkış Yap</button><button class="btn" id="a_cl">Kapat</button></div>`;
    $("#a_cl").onclick=()=>d.close();
    $("#a_bk").onclick=async()=>{try{const s=await BK.col("policies").get(),arr=s.docs.map(x=>({id:x.id,...x.data()}));const blob=new Blob([JSON.stringify({surum:1,tarih:new Date().toISOString(),policies:arr},null,1)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="erarslan-yedek-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();alert(arr.length+" kayıt yedeklendi.")}catch(e){alert(em(e))}};
    const rt=$("#a_rt");if(rt){rt.onclick=()=>$("#a_rf").click();$("#a_rf").onchange=async ev=>{const f=ev.target.files[0];if(!f)return;try{const j=JSON.parse(await f.text()),L=j.policies||[];if(!L.length){alert("Dosyada kayıt bulunamadı.");return}
      if(!confirm(L.length+" kayıt yüklenecek. Aynı numaralı kayıtların üzerine yazılır. Devam edilsin mi?"))return;let n=0;for(const r of L){const {id,...v}=r;if(!id)continue;await BK.col("policies").doc(String(id)).set(v);n++}alert(n+" kayıt yüklendi. Sayfa yenileniyor.");location.reload()}catch(e){alert("Yüklenemedi: "+em(e))}ev.target.value=""}}$("#a_out").onclick=async()=>{await BK.signOut();location.reload()};
    $("#a_rs").onclick=async()=>{try{await BK.reset(BK.user.email);alert("Şifre yenileme bağlantısı e-postanıza gönderildi.")}catch(e){alert(em(e))}};
    d.querySelectorAll("[data-rm]").forEach(x=>x.onclick=async()=>{if(!confirm(x.dataset.rm+" ekipten çıkarılsın mı? (Giriş yetkisi kalkar, kayıtları silinmez.)"))return;await BK.removeMember(x.dataset.rm);draw()});
    const add=$("#nu_add");if(add)add.onclick=async()=>{const n=$("#nu_n").value.trim(),e=$("#nu_e").value.trim().toLowerCase(),p=$("#nu_p").value,m=$("#nu_m");if(!n||!e||p.length<6){m.textContent="Ad, e-posta ve en az 6 karakterlik şifre gerekli.";return}
      m.textContent="Ekleniyor...";try{await BK.addMember(e,n,p);m.textContent="Eklendi. E-posta ve geçici şifreyi kişiye iletin; girince şifresini değiştirebilir.";setTimeout(draw,1500)}catch(x){m.textContent=em(x)}}};
  b.onclick=async()=>{await draw();d.showModal()}}
/* ---------- claude.* ---------- */
window.claude={use:async name=>{
  if(name==="db"){const k=await ready;return{collection:p=>k.col(p)}}
  if(name==="user"){const k=await ready;const U=k.user;return{id:async()=>U.uid,me:async()=>({id:U.uid,name:U.name}),isOwner:()=>OWN.includes(U.email),canEdit:()=>OWN.includes(U.email),can:()=>true,profiles:async ids=>k.profiles(ids)}}
  if(name==="downloads")return{save:async({filename,data})=>{const a=document.createElement("a"),u=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.href=u;a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove()},1500)}};
  if(name==="mcp"){if(!window.SHEETS_URL)return null;const k=await ready;
    const call=async(tool,args)=>{const token=await k.token();const r=await fetch(window.SHEETS_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({token,tool,args})});
      let j;try{j=await r.json()}catch{throw Object.assign(new Error("Excel bağlantısı yanıt vermedi"),{code:"bad_response"})}
      if(j.error)throw Object.assign(new Error(j.error),{code:j.error});return{payload:j.payload}};
    const b64=f=>new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(",")[1]);fr.onerror=no;fr.readAsDataURL(f)});
    return{listTools:async()=>({fileArgs:true}),
      callTool:async(srv,tool,args)=>{if(tool==="create_file"){const f=args.base64Content.$file.data;return call("create_file",{title:args.title,base64:await b64(f),mime:"application/pdf"})}return call(tool,args)}}}
  return null}};
window.NO_SHEETS=!window.SHEETS_URL;
try{if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{})}catch{}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
