/*FLAT*/'use strict';
const GSALT='hav2026', ITER=120000, SK='hav_bitterer_erbe_v1';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const te=new TextEncoder(), td=new TextDecoder();
let D=null, S=null, KEYS={}, ITEMS={}, ORDER=[], BLOBS={}, TAB='akte', FILTER='alle', CUR=null;
const MAINGRP={2:'g_k2',3:'g_k3',4:'g_k4',5:'g_k5',6:'g_k6',7:'g_k7'};
const TABS=[['akte','Fallakte'],['verd','Verdächtige'],['tel','Telefon'],['raetsel','Rätsel'],['notiz','Notizen'],['tipps','Tipps'],['haft','Haftbefehl'],['info','Info']];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),3500)}
function load(){try{S=JSON.parse(localStorage.getItem(SK))}catch(e){}
  if(!S)S={solved:{},ans:{},seen:{},tips:{},ktips:{},notes:'',susp:{},tl:[],verm:{},calls:[],haft:null,started:false,fin:null};}
function save(){localStorage.setItem(SK,JSON.stringify(S))}
// ---- Krypto
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function sha(s){const h=await crypto.subtle.digest('SHA-256',te.encode(s));return Array.from(new Uint8Array(h)).map(b=>b.toString(16).padStart(2,'0')).join('')}
const H=s=>sha(GSALT+'|'+s);
function gnorm(s,typ){s=String(s).trim().toLowerCase();return typ==='num'?s.replace(/[^0-9]/g,''):s.replace(/[^a-z0-9äöüß|]/g,'')}
function anorm(s){return String(s).trim().toLowerCase().replace(/\s+/g,'').replace(/\.+$/,'')}
async function dkey(pw,saltB64){const km=await crypto.subtle.importKey('raw',te.encode(pw),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:b64d(saltB64),iterations:ITER,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['decrypt'])}
async function dec(key,bytes){const iv=bytes.slice(0,12);return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,bytes.slice(12)))}
async function tryBlob(pw,o){try{const k=await dkey(pw,o.salt);return {key:k,data:await dec(k,b64d(o.m))}}catch(e){return null}}
// ---- Gruppen
async function unlockGroup(gid,pw,quiet){
  if(KEYS[gid])return {already:true};
  const g=D.groups[gid];const r=await tryBlob(gnorm(pw,g.typ),g);if(!r)return null;
  KEYS[gid]=r.key;const man=JSON.parse(td.decode(r.data));const added=[];
  for(const it of man.items){if(!ITEMS[it.id]){ITEMS[it.id]=Object.assign({gid},it);ORDER.push(it.id);added.push(it.id);if(quiet)S.seen[it.id]=true}}
  S.solved[gid]=pw;save();return {man,added};
}
function addFree(){for(const it of D.free){ITEMS[it.id]=it;ORDER.push(it.id)}}
async function assetURL(it,k){const f=it.files[k];if(!f)return null;const cacheK=it.id+k;if(BLOBS[cacheK])return BLOBS[cacheK];
  if(!it.gid){return f.replace(/\//g,'__')}
  const res=await fetch('enc__'+f.replace(/\//g,'__')+'.bin');const bytes=new Uint8Array(await res.arrayBuffer());
  const out=await dec(KEYS[it.gid],bytes);const mime=k==='audio'?'audio/mpeg':k==='html'?'text/html':'image/jpeg';
  return BLOBS[cacheK]=URL.createObjectURL(new Blob([out],{type:mime}))}
function maxKap(){let m=1;for(const k in MAINGRP)if(KEYS[MAINGRP[k]])m=Math.max(m,+k);return m}
// ---- UI Rahmen
function renderTabs(){$('#tabs').innerHTML=TABS.map(([k,t])=>`<button data-t="${k}" class="${k===TAB?'a':''}">${t}</button>`).join('');
  $$('#tabs button').forEach(b=>b.onclick=()=>{TAB=b.dataset.t;render()});
  const n=ORDER.length,tot=D.free.length+Object.values(D.groups).reduce((a,g)=>a,0);
  $('#kapLabel').textContent='Kapitel '+maxKap()+' von 7';$('#prog').textContent=n+' Beweise in der Akte'}
function render(){renderTabs();const m=$('#main');m.innerHTML='';({akte:rAkte,verd:rVerd,tel:rTel,raetsel:rRaetsel,notiz:rNotiz,tipps:rTipps,haft:rHaft,info:rInfo})[TAB](m)}
// ---- Akte
const ICON={B:'🗎',A:'🔊',D:'💻'};
function rAkte(m){
  const f=[['alle','Alle'],['B','Dokumente & Fotos'],['A','Audio'],['D','Digital']];
  m.innerHTML=`<h2>Fallakte K1-2026-1018-HK</h2><div class="filters">${f.map(([k,t])=>`<button class="btn sm ${FILTER===k?'a':''}" data-f="${k}">${t}</button>`).join('')}</div><div class="grid" id="g"></div>`;
  $$('.filters button',m).forEach(b=>b.onclick=()=>{FILTER=b.dataset.f;render()});
  const g=$('#g',m);
  const ids=ORDER.filter(i=>FILTER==='alle'||ITEMS[i].typ===FILTER);
  // gemischt, neueste Gruppen oben: nach Kapitel absteigend, innerhalb nach Reihenfolge
  const arr=ids.slice().sort((a,b)=>{const A=ITEMS[a],B=ITEMS[b];const na=!S.seen[a],nb=!S.seen[b];if(na!==nb)return na?-1:1;return ORDER.indexOf(a)-ORDER.indexOf(b)});
  for(const id of arr){const it=ITEMS[id];const c=document.createElement('div');c.className='card';
    const th=document.createElement('div');th.className='th'+(it.typ==='B'?' doc':'');
    if(it.typ==='B')assetURL(it,'th').then(u=>th.style.backgroundImage=`url('${u}')`);else th.textContent=ICON[it.typ];
    c.innerHTML=`<span class="nr">${id}</span>${S.seen[id]?'':'<span class="neu">NEU</span>'}`;c.appendChild(th);
    const t=document.createElement('div');t.className='t';t.innerHTML=`<b>${esc(it.titel)}</b><small>${esc(it.kurz||'')}</small>`;c.appendChild(t);c.onclick=()=>openItem(id);g.appendChild(c)}
}
async function openItem(id){
  const it=ITEMS[id];CUR=id;S.seen[id]=true;save();const v=$('#viewer');v.classList.remove('hidden');$('#vtitle').textContent=id+' · '+it.titel;const b=$('#vbody');b.innerHTML='Lädt …';$('#vtools').innerHTML='';
  if(it.typ==='B'){
    if(id==='B09'&&!S.ans.P02){return tearUI(b)}
    const u=await assetURL(it,'img');b.innerHTML=`<img class="big" src="${u}" alt="${esc(it.titel)}">`;const img=$('img',b);img.onclick=()=>img.classList.toggle('zoomed');
    $('#vtools').innerHTML='<small style="color:#9aa">Klicken zum Zoomen</small>';
    if(id==='B30')b.insertAdjacentHTML('beforeend','<p><button class="btn pri" onclick="goPuzzle(\'P16\')">Zum Entsperr-Rätsel</button></p>');
  }else if(it.typ==='A'){const u=await assetURL(it,'audio');b.innerHTML=`<div class="panel" style="max-width:600px;margin:30px auto"><h3>${esc(it.titel)}</h3><p style="color:var(--mut)">${esc(it.kurz||'')}</p><audio controls autoplay src="${u}" style="width:100%"></audio><p class="tiny" style="color:#789">Stimmen KI-generiert. Hört genau hin: Hintergrundgeräusche können wichtig sein.</p></div>`}
  else{const u=await assetURL(it,'html');b.innerHTML=`<iframe src="${u}" sandbox="allow-scripts"></iframe>`}
  render();
}
$('#vclose').onclick=()=>{$('#viewer').classList.add('hidden');const a=$('audio',$('#vbody'));if(a)a.pause();$('#vbody').innerHTML='';render()};
// ---- Zettel-Puzzle
async function tearUI(b){
  const N=5,it=ITEMS.B09;const u=await assetURL(it,'img');const img=new Image();img.src=u;await img.decode().catch(()=>{});
  const w=img.naturalWidth,h=img.naturalHeight,sw=Math.floor(w/N);
  let order=[0,1,2,3,4];do{order.sort(()=>Math.random()-.5)}while(order.every((v,i)=>v===i));
  let sel=-1;const wrap=document.createElement('div');b.innerHTML='<p>Setze den Zettel zusammen: zwei Streifen nacheinander antippen, um sie zu vertauschen.</p>';const st=document.createElement('div');st.className='strips';wrap.appendChild(st);b.appendChild(wrap);
  const draw=()=>{st.innerHTML='';order.forEach((o,pos)=>{const c=document.createElement('canvas');c.width=sw;c.height=h;c.style.height=Math.min(380,h)+'px';c.getContext('2d').drawImage(img,o*sw,0,sw,h,0,0,sw,h);if(pos===sel)c.className='sel';
    c.onclick=async()=>{if(sel<0){sel=pos;draw();return}[order[sel],order[pos]]=[order[pos],order[sel]];sel=-1;draw();if(order.every((v,i)=>v===i)){await solveTear();}};st.appendChild(c)})};
  draw();
}
async function solveTear(){S.ans.P02=true;const p=D.puzzles.find(x=>x.id==='P02');const r=await tryBlob('zettel',p.vb.zettel);if(r)S.verm.P02=td.decode(r.data);save();toast('Zettel zusammengesetzt!');openItem('B09')}
// ---- Verdaechtige
function rVerd(m){
  const keys=Object.keys(D.susp).filter(k=>k!=='tom'||KEYS.g_k5);m.innerHTML='<h2>Verdächtigen-Board</h2><p style="color:var(--mut)">Notiert Motiv, Alibi und Gelegenheit selbst. Alles bleibt in eurem Browser gespeichert.</p><div class="grid" id="sg" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))"></div><div id="sd"></div>';
  const g=$('#sg',m);
  for(const k of keys){const s=D.susp[k];const st=(S.susp[k]||{}).status||'unk';const c=document.createElement('div');c.className='sus st-'+(st==='verd'?'verd':st==='ent'?'ent':'unk');
    c.innerHTML=`<div class="pt" style="background-image:url('img__P_${k}.jpg')"></div><div><b>${esc(s.name)}</b><small>${s.alter} Jahre · ${esc(s.beruf)}</small><small>${esc(s.bez)}</small><span class="pill">${st==='verd'?'verdächtig':st==='ent'?'entlastet':'unklar'}</span></div>`;c.onclick=()=>suspDetail(k);g.appendChild(c)}
}
function suspDetail(k){const s=D.susp[k],d=S.susp[k]||(S.susp[k]={});const ausw=Object.values(ITEMS).find(i=>i.ausweis===k);
  const box=$('#sd');box.innerHTML=`<div class="panel" style="margin-top:14px"><div style="display:flex;gap:14px;flex-wrap:wrap"><img src="img__P_${k}.jpg" style="width:140px;border-radius:8px"><div><h3>${esc(s.name)}</h3><p>${s.alter} Jahre · ${esc(s.beruf)} · ${esc(s.bez)}</p>${ausw?`<button class="btn pri" onclick="openItem('${ausw.id}')">Ausweis ansehen (${ausw.id})</button>`:'<span class="pill no">Ausweis noch nicht beschafft</span>'}</div></div>
  <div class="two"><div><label>Motiv</label><textarea data-f="motiv">${esc(d.motiv||'')}</textarea><label>Gelegenheit</label><textarea data-f="gel">${esc(d.gel||'')}</textarea></div><div><label>Alibi</label><textarea data-f="alibi">${esc(d.alibi||'')}</textarea><label>Sonstiges / Geheimnis</label><textarea data-f="sonst">${esc(d.sonst||'')}</textarea></div></div>
  <label>Status</label><select data-f="status"><option value="unk">unklar</option><option value="verd">verdächtig</option><option value="ent">entlastet</option></select></div>`;
  $$('[data-f]',box).forEach(e=>{if(e.tagName==='SELECT')e.value=d.status||'unk';e.oninput=e.onchange=()=>{d[e.dataset.f]=e.value;save();if(e.tagName==='SELECT')rVerdRefresh()}});box.scrollIntoView({behavior:'smooth'})}
function rVerdRefresh(){const sd=$('#sd').innerHTML;const k=Object.keys(D.susp);rVerd($('#main'));}
// ---- Telefon
function rTel(m){
  m.innerHTML=`<h2>Telefon</h2><div class="two"><div><div class="phone"><div class="disp" id="disp">&nbsp;</div><div class="keys">${['1','2','3','4','5','6','7','8','9','*','0','#'].map(k=>`<button data-k="${k}">${k}</button>`).join('')}<button class="del" id="del">⌫</button><button class="call" id="call">📞</button><button id="clr" style="font-size:14px">C</button></div></div></div><div><div class="log" id="log"></div></div></div>`;
  let num='';const disp=$('#disp',m);const upd=()=>disp.innerHTML=num||'&nbsp;';
  $$('.keys [data-k]',m).forEach(b=>b.onclick=()=>{if(num.length<20)num+=b.dataset.k;upd()});$('#del',m).onclick=()=>{num=num.slice(0,-1);upd()};$('#clr',m).onclick=()=>{num='';upd()};
  $('#call',m).onclick=async()=>{const n=num.replace(/[^0-9]/g,'');if(!n)return;num='';upd();await dial(n);rLog()};
  rLog();
}
function rLog(){const l=$('#log');if(!l)return;l.innerHTML='<h3>Anrufliste</h3>'+(S.calls.slice().reverse().map(c=>`<div class="m"><b>${esc(c.n)}</b><br>${esc(c.t)}${c.id?` <button class="btn sm" onclick="openItem('${c.id}')">${c.id} öffnen</button>`:''}</div>`).join('')||'<p style="color:var(--mut)">Noch keine Anrufe. Nummern findet ihr in den Beweisen.</p>')}
async function dial(n){
  let res={t:'Kein Anschluss unter dieser Nummer.'};
  if(['110','112'].includes(n))res={t:'Das hier ist nur ein Spiel. Bitte wählt keine echten Notrufnummern. (Ihr habt die Nummer ohnehin schon.)'};
  else{
    for(const gid of D.dial){const r=await unlockGroup(gid,n);if(r&&!r.already||r&&r.already&&gnorm(S.solved[gid]||'',D.groups[gid].typ)===n){
      const man=r.man||null;const audio=Object.values(ITEMS).find(i=>i.gid===gid&&i.typ==='A');
      res={t:man&&man.msg?man.msg:(audio?'Verbindung hergestellt: '+audio.titel:'Verbindung hergestellt.'),id:audio?audio.id:null};
      if(r.added&&r.added.length)toast('Neu in der Akte: '+r.added.join(', '));
      if(gid==='g_k4'||gid==='g_k6')toast('Neues Kapitel freigeschaltet!');
      if(audio)openItem(audio.id);break}}
    if(res.t.startsWith('Kein')){const hh=await H('tel|'+n);const d=D.decoys.find(x=>x.h===hh);if(d){const r=await tryBlob(n,d);if(r)res={t:td.decode(r.data)}}}
  }
  S.calls.push({n,t:res.t,id:res.id||null});save();renderTabs();
}
// ---- Raetsel
function pzDone(p){return !!(p.gruppe&&S.solved[p.gruppe])||!!S.ans[p.id]}
function rRaetsel(m){
  const mk=maxKap();m.innerHTML='<h2>Rätsel & Aufgaben</h2><p style="color:var(--mut)">Verteilt die Aufgaben untereinander. Schlüssel-Rätsel (gold) schalten das nächste Kapitel frei. Die anderen bringen Zusatzwissen.</p>';
  for(let k=1;k<=mk;k++){const ps=D.puzzles.filter(p=>p.kap===k);if(!ps.length)continue;m.insertAdjacentHTML('beforeend',`<h3 style="margin-top:18px">Kapitel ${k}</h3>`);
    for(const p of ps){const done=pzDone(p);const c=document.createElement('div');c.id='pz_'+p.id;c.className='pz'+(done?' done':'')+(p.haupt?' main':'');
      c.innerHTML=`<h3>${esc(p.titel)}${p.haupt?' <small>Kapitelschlüssel</small>':''}${done?' <small style="color:var(--grn)">✔ gelöst</small>':''}</h3><p>${esc(p.text)}</p><div class="ui"></div><div class="tipsbox"></div>${S.verm[p.id]?`<div class="msg ok">Vermerk: ${esc(S.verm[p.id])}</div>`:''}`;
      m.appendChild(c);if(!done)pzUI(p,$('.ui',c),c);tipsUI(p,$('.tipsbox',c))}}
  m.insertAdjacentHTML('beforeend','<h3 style="margin-top:18px">Vermerke der Ermittlung</h3>'+(Object.values(S.verm).map(v=>`<div class="msg ok">${esc(v)}</div>`).join('')||'<p style="color:var(--mut)">Noch keine.</p>'));
}
function goPuzzle(id){$('#viewer').classList.add('hidden');TAB='raetsel';render();const e=$('#pz_'+id);if(e)e.scrollIntoView({behavior:'smooth'})}
function tipsUI(p,box){const n=S.tips[p.id]||0;let h='';for(let i=0;i<n;i++){let t=p.tipps[i];if(t&&t.startsWith('b64:'))t=td.decode(b64d(t.slice(4)));h+=`<div class="tip"><b>Tipp ${i+1}:</b> ${esc(t)}</div>`}
  if(n<(p.tipps||[]).length)h+=`<button class="btn sm tipbtn">${n===0?'Tipp 1 (leichter Schubs)':n===1?'Tipp 2 (deutlicher Hinweis)':'Tipp 3 (Lösung)'}</button>`;box.innerHTML=h;const b=$('button',box);if(b)b.onclick=()=>{S.tips[p.id]=n+1;save();tipsUI(p,box)}}
function fin(c,ok,t){const e=$('.fb',c)||c.appendChild(Object.assign(document.createElement('div'),{className:'fb'}));e.innerHTML=`<div class="msg ${ok?'ok':'no'}">${esc(t)}</div>`}
async function onSolved(p,c,r){
  S.ans[p.id]=true;save();
  if(r&&r.added&&r.added.length)toast('Neu in der Akte: '+r.added.join(', '));
  if(p.haupt)toast('Kapitel freigeschaltet!');
  render();
}
function pzUI(p,ui,c){
  if(p.typ==='dial'){ui.innerHTML='<button class="btn pri">Zur Telefon-App</button>';$('button',ui).onclick=()=>{TAB='tel';render()};return}
  if(p.typ==='tear'){ui.innerHTML='<button class="btn pri">Zettel B09 öffnen</button>';$('button',ui).onclick=()=>openItem('B09');return}
  if(p.typ==='login'){ui.innerHTML=`<div class="laptop"><div class="av"></div><div style="text-align:center;margin-bottom:8px">Anmeldung</div><input type="password" placeholder="Passwort" id="in_${p.id}"><br><br><button class="btn pri">Anmelden</button></div>`;
    $('button',ui).onclick=async()=>{const v=$('input',ui).value;const r=await unlockGroup(p.gruppe,v);if(r){await onSolved(p,c,r)}else fin(c,false,'Falsches Passwort.')};return}
  if(p.typ==='pin'||p.typ==='safe'){const L=p.stellen;let v='';ui.innerHTML=`<div class="safe"><div class="disp" id="d_${p.id}">${'_'.repeat(L)}</div><div class="keys">${[1,2,3,4,5,6,7,8,9].map(k=>`<button data-k="${k}">${k}</button>`).join('')}<button class="del">⌫</button><button data-k="0">0</button><button class="call">OK</button></div></div>`;
    const d=$('.disp',ui);const upd=()=>d.textContent=v+'_'.repeat(L-v.length);
    $$('[data-k]',ui).forEach(b=>b.onclick=()=>{if(v.length<L)v+=b.dataset.k;upd()});$('.del',ui).onclick=()=>{v=v.slice(0,-1);upd()};
    $('.call',ui).onclick=async()=>{const r=await unlockGroup(p.gruppe,v);if(r)await onSolved(p,c,r);else{fin(c,false,p.typ==='safe'?'Das Schloss rührt sich nicht.':'Falsche PIN.');v='';upd()}};return}
  if(p.typ==='portal'){ui.innerHTML='<div class="laptop"><div style="text-align:center;margin-bottom:8px">FamilienLabor Kundenportal</div><input placeholder="Vorgangsnummer" id="a1"><br><br><input placeholder="PIN" id="a2"><br><br><button class="btn pri">Anmelden</button></div>';
    $('button',ui).onclick=async()=>{const pw=gnorm($('#a1',ui).value,'txt')+'|'+gnorm($('#a2',ui).value,'txt');const r=await unlockGroup(p.gruppe,pw);if(r)await onSolved(p,c,r);else fin(c,false,'Zugangsdaten ungültig.')};return}
  if(p.typ==='pattern'){let seq='';ui.innerHTML='<div class="pat">'+[1,2,3,4,5,6,7,8,9].map(k=>`<div class="dot" data-k="${k}">${k}</div>`).join('')+'</div><p><button class="btn pri">Muster prüfen</button> <button class="btn">Zurücksetzen</button></p>';
    $$('.dot',ui).forEach(d=>d.onclick=()=>{if(seq.includes(d.dataset.k))return;seq+=d.dataset.k;d.classList.add('on')});
    $$('button',ui)[1].onclick=()=>{seq='';$$('.dot',ui).forEach(d=>d.classList.remove('on'))};
    $$('button',ui)[0].onclick=async()=>{const r=await unlockGroup(p.gruppe,seq);if(r)await onSolved(p,c,r);else{fin(c,false,'Das Gerät bleibt gesperrt.');$$('button',ui)[1].click()}};return}
  if(p.typ==='answer'){ui.innerHTML='<div style="display:flex;gap:8px;max-width:420px"><input placeholder="Antwort"><button class="btn pri">Prüfen</button></div>';
    $('button',ui).onclick=async()=>{const v=$('input',ui).value;
      if(p.gruppe){const r=await unlockGroup(p.gruppe,v);if(r)return onSolved(p,c,r);return fin(c,false,'Das stimmt nicht.')}
      const hh=await H(p.id+'|'+anorm(v));if(p.hashes.includes(hh)){const vb=p.vb&&p.vb[anorm(v)];if(vb){const r=await tryBlob(anorm(v),vb);if(r)S.verm[p.id]=td.decode(r.data)}await onSolved(p,c)}else fin(c,false,'Das stimmt nicht.')}}
}
// ---- Notizen
function rNotiz(m){m.innerHTML='<h2>Notizblock & Zeitleiste</h2><div class="two"><div class="panel"><h3>Notizen</h3><textarea id="nt" style="min-height:360px"></textarea></div><div class="panel"><h3>Zeitleiste der Tatnacht</h3><div id="tl"></div><button class="btn sm" id="addtl">+ Eintrag</button></div></div>';
  const nt=$('#nt');nt.value=S.notes;nt.oninput=()=>{S.notes=nt.value;save()};
  const draw=()=>{const t=$('#tl');t.innerHTML='';S.tl.forEach((r,i)=>{const d=document.createElement('div');d.className='tl';d.innerHTML=`<input value="${esc(r.t)}" placeholder="Zeit"><input value="${esc(r.x)}" placeholder="Wer war wo / was geschah"><button class="btn sm">✕</button>`;const ins=$$('input',d);ins[0].oninput=()=>{r.t=ins[0].value;save()};ins[1].oninput=()=>{r.x=ins[1].value;save()};$('button',d).onclick=()=>{S.tl.splice(i,1);save();draw()};t.appendChild(d)})};draw();
  $('#addtl').onclick=()=>{S.tl.push({t:'',x:''});save();draw()}}
// ---- Tipps
function rTipps(m){const mk=maxKap();m.innerHTML='<h2>Tipps zum Kapitel</h2><p style="color:var(--mut)">Drei Stufen: Schubs, deutlicher Hinweis, Lösung des Kapitelschlüssels. Nutzt sie sparsam - sie kosten Ermittler-Punkte.</p>';
  for(let k=1;k<=mk;k++){const n=S.ktips[k]||0;const arr=D.tipps[k];let h=`<div class="panel"><h3>Kapitel ${k}</h3>`;for(let i=0;i<n;i++){let t=arr[i];if(t.startsWith('b64:'))t=td.decode(b64d(t.slice(4)));h+=`<div class="tip"><b>Stufe ${i+1}:</b> ${esc(t)}</div>`}
    if(n<3)h+=`<button class="btn" data-k="${k}">Stufe ${n+1} anzeigen</button>`;m.insertAdjacentHTML('beforeend',h+'</div>')}
  $$('button[data-k]',m).forEach(b=>b.onclick=()=>{S.ktips[b.dataset.k]=(S.ktips[b.dataset.k]||0)+1;save();render()})}
// ---- Haftbefehl
function rHaft(m){
  if(S.fin){return showFinal(m)}
  const mk=maxKap(),ids=ORDER.slice().sort();
  m.innerHTML=`<h2>Haftbefehl</h2><div class="warrant"><h2>ANTRAG AUF ERLASS EINES HAFTBEFEHLS</h2><p>An die Staatsanwaltschaft Lüneburg · Az. K1-2026-1018-HK</p><label>Beschuldigter</label><select id="hp"><option value="">- bitte wählen -</option>${Object.entries(D.susp).map(([k,s])=>`<option value="${k}">${esc(s.name)}</option>`).join('')}</select>
  <p>Der dringende Tatverdacht stützt sich auf folgende Beweise (drei Beweisnummern):</p>${[1,2,3].map(i=>`<select class="hb"><option value="">- Beweis ${i} -</option>${ids.map(x=>`<option value="${x}">${x} · ${esc(ITEMS[x].titel)}</option>`).join('')}</select><br><br>`).join('')}
  <button class="btn pri" id="hgo">Antrag stellen</button><div id="hres"></div></div><p style="color:var(--mut);text-align:center">Nur wenn der Antrag stimmt, geht es weiter mit vier Abschlussfragen. Danach folgt die Auflösung.</p>`;
  $('#hgo').onclick=async()=>{const p=$('#hp').value,b=$$('.hb').map(x=>x.value);const r=$('#hres');if(!p||b.some(x=>!x)||new Set(b).size<3){r.innerHTML='<div class="msg no">Bitte Beschuldigten und drei verschiedene Beweise angeben.</div>';return}
    const hh=await H('taeter|'+p);if(hh!==D.haft){r.innerHTML=`<div class="msg no">Die Staatsanwaltschaft lehnt den Antrag ab: Gegen ${esc(D.susp[p].name)} besteht auf dieser Grundlage kein dringender Tatverdacht.</div>`;return}
    const okE=b.filter(x=>D.core.includes(x)).length;if(okE<3){r.innerHTML='<div class="msg no">Die Staatsanwaltschaft lehnt den Antrag ab: Die vorgelegten Beweise tragen den Verdacht nicht. Es fehlen belastbare Belege, die Tat und Täter verbinden.</div>';return}
    S.haft={p,b};S.fin={step:0,right:0,answers:[]};save();render()}}
async function showFinal(m){
  const F=S.fin;m.innerHTML='<h2>Haftbefehl erlassen</h2>';
  if(F.step<D.final.length){const q=D.final[F.step];m.insertAdjacentHTML('beforeend',`<div class="msg ok">Der Haftbefehl wurde erlassen. Jetzt prüft die Staatsanwaltschaft euer Verständnis: Frage ${F.step+1} von ${D.final.length}.</div><div class="q"><h3>${esc(q.q)}</h3><div id="opts"></div><p><button class="btn pri" id="qgo">Antworten</button></p></div>`);
    const o=$('#opts');const sh=F.order&&F.order[F.step]||q.opts.map((_,i)=>i).sort(()=>Math.random()-.5);(F.order=F.order||{})[F.step]=sh;save();
    sh.forEach(i=>o.insertAdjacentHTML('beforeend',`<label class="o"><input type="radio" name="o" value="${i}"> ${esc(q.opts[i])}</label>`));
    $('#qgo').onclick=async()=>{const v=document.querySelector('input[name=o]:checked');if(!v)return toast('Bitte eine Antwort wählen');const hh=await H('fin|'+q.opts[+v.value]);if(hh===q.h)F.right++;F.step++;save();render()};return}
  const rang=D.rang.find(r=>F.right>=r[0])[1];
  m.insertAdjacentHTML('beforeend',`<div class="panel"><h3>Ergebnis: ${F.right} von ${D.final.length} Abschlussfragen richtig</h3><p>Ermittler-Rang: <b>${esc(rang)}</b></p><p>Genutzte Tipps: ${Object.values(S.tips).reduce((a,b)=>a+b,0)+Object.values(S.ktips).reduce((a,b)=>a+b,0)}</p></div><div id="au"></div>`);
  if(!D.aufl){$('#au').innerHTML='<p>Auflösung wird noch erstellt.</p>';return}
  const r=await tryBlob('marc',D.aufl);if(!r){$('#au').textContent='Fehler';return}
  const pay=JSON.parse(td.decode(r.data));let audioHtml='';
  if(D.aufl.audio){const res=await fetch('enc__audio__aufloesung.mp3.bin');const by=new Uint8Array(await res.arrayBuffer());const out=await dec(r.key,by);const u=URL.createObjectURL(new Blob([out],{type:'audio/mpeg'}));audioHtml=`<div class="panel"><h3>Auflösung als Hörspiel</h3><audio controls src="${u}" style="width:100%"></audio><p class="tiny">Stimmen KI-generiert.</p></div>`}
  $('#au').innerHTML=audioHtml+'<div class="aufl">'+pay.html+'</div>';
}
// ---- Info
function rInfo(m){m.innerHTML=`<h2>Info, Spielregeln, Impressum</h2><div class="panel"><h3>So spielt ihr</h3><p>Ihr seid die Ermittler der Kriminalpolizei Lüneburg. Der Brauerei-Inhaber Konrad Haverkamp wurde tot im Gärkeller aufgefunden. Die Fallakte enthält alle Beweise gemischt. Neue Beweise tragen die Markierung NEU. Spätere Kapitel schaltet ihr frei, indem ihr Schlüssel findet: Passwörter, Codes oder Telefonnummern. Teilt euch auf: Jedes Kapitel enthält mehrere Stränge. Am Ende stellt ihr einen Haftbefehl aus. Nur ein Täter ist richtig.</p><p>Spielzeit: 3 bis 4 Stunden. Der Fortschritt wird in diesem Browser gespeichert. Pausieren ist jederzeit möglich.</p><p><button class="btn" id="reset">Spiel zurücksetzen</button></p></div>
  <div class="panel"><h3>Impressum und Kennzeichnung</h3><p>Fiktives Spielmaterial. Alle Personen, Firmen, Orte, Behörden und Ereignisse sind frei erfunden; Ähnlichkeiten mit realen Personen sind zufällig. Es werden keine echten Logos, Marken oder Designs verwendet.</p><p><b>KI-Kennzeichnung:</b> Alle Stimmen in diesem Spiel sind KI-generiert (Google Gemini Text-to-Speech, kostenlose Stufe). Alle Porträts und Szenenfotos sind KI-generiert (Google Gemini, Bildmodell). Die Hintergrundmusik und Geräusche wurden selbst erzeugt. Dokumente wurden selbst gestaltet.</p><p>Schriften: freie Google Fonts (Open Font License): Special Elite, Caveat, Reenie Beanie, Homemade Apple, Nothing You Could Do, Old Standard TT, Playfair Display, UnifrakturMaguntia, Abril Fatface, VT323, Roboto, Roboto Mono.</p><p>Diese Seite ist nicht für Suchmaschinen bestimmt (noindex).</p></div>`;
  $('#reset').onclick=()=>{if(confirm('Wirklich alles zurücksetzen?')){localStorage.removeItem(SK);location.reload()}}}
// ---- Intro
function intro(){
  const cfg=D.cfg||{},sl=cfg.slides||[];let i=0;const e=$('#slide');if(sl.length){const f=()=>{e.style.backgroundImage=`url('${sl[i%sl.length].replace(/\//g,'__')}')`;i++};f();setInterval(f,9000)}
  if(cfg.intro_audio)$('#introAudioBox').innerHTML=`<p><b>Einleitung zum Fall</b> (ca. ${cfg.intro_min||3} Min)</p><audio controls src="${cfg.intro_audio.replace(/\//g,'__')}" style="width:100%"></audio>`;
  $('#startBtn').onclick=()=>{S.started=true;save();$('#intro').classList.add('hidden');const a=$('audio',$('#intro'));if(a)a.pause();render()};
}
(async function(){
  load();const r=await fetch('data.json');D=await r.json();addFree();
  for(const gid of Object.keys(S.solved)){try{await unlockGroup(gid,S.solved[gid],true)}catch(e){}}
  ORDER.forEach(i=>{if(S.started&&!S.seen[i]&&false)S.seen[i]=true});
  if(S.started)$('#intro').classList.add('hidden');else{intro();ORDER.forEach(i=>S.seen[i]=false)}
  render();
})();
window.openItem=openItem;window.goPuzzle=goPuzzle;
