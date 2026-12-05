// Website (#/website): stats + Apply Now dashboard on public.applications. Empty state (dark + light), list newest first, status/dienst filter,
// detail with all fields, status PATCH stamps reviewed_by/reviewed_at, admin_notes, 403 path, badges, realtime. Mocked admin and mocked rows; no real login, nothing written to prod.
const p=require('puppeteer-core');const fs=require('fs');(async()=>{const U=process.argv[2];const SH=process.argv[3]||'/workspace/thp-screens';const prof='/tmp/prof-wsapply';fs.rmSync(prof,{recursive:true,force:true});
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],userDataDir:prof});const g=await b.newPage();const errs=[];g.on('pageerror',e=>errs.push(e.message));g.on('console',m=>{if(m.type()==='error'&&!/40[0-9]|Failed to load/.test(m.text()))errs.push(m.text())});
await g.setViewport({width:390,height:844,deviceScaleFactor:2});await g.setBypassServiceWorker(true);const W=ms=>new Promise(r=>setTimeout(r,ms));const ev=(f,...a)=>g.evaluate(f,...a);const A=(c,m)=>{if(!c)errs.push('ASSERT '+m)};const UID='11111111-1111-1111-1111-111111111111';
await g.evaluateOnNewDocument(()=>{window.__badge=[];navigator.setAppBadge=n=>{window.__badge.push(n);return Promise.resolve()};navigator.clearAppBadge=()=>{window.__badge.push(0);return Promise.resolve()};
 window.__ws=[];class FW{constructor(u){this.url=u;this.readyState=0;this.sent=[];window.__ws.push(this);setTimeout(()=>{this.readyState=1;this.onopen&&this.onopen()},20)}
 send(s){const d=JSON.parse(s);this.sent.push(d);if(d.event==='phx_join')setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify({topic:d.topic,event:'phx_reply',ref:d.ref,payload:{status:'ok',response:{}}})}),10)}
 close(){this.readyState=3}emit(o){this.onmessage&&this.onmessage({data:JSON.stringify(o)})}}window.WebSocket=FW;});
const now=Date.now(),iso=m=>new Date(now-m*60000).toISOString();
const R=(id,o)=>Object.assign({id,created_at:iso(5),full_name:'X',email:'x@test.local',phone:null,instagram:null,age:null,city:null,motivation:'Motivatie van minstens tien tekens.',goal:null,consent:true,source:'website',status:'nieuw',reviewed_by:null,reviewed_at:null,admin_notes:null},o);
const FULL=[R('a4',{full_name:'<img src=x onerror=alert(1)>',source:'website:thp-experience',city:'Amsterdam',age:24,created_at:iso(5),motivation:'Ik wil graag meedoen aan de THP Experience.\nGraag info.',instagram:'@sanne.test',phone:'+31 6 1234 5678',goal:'thp-experience'}),
 R('a3',{full_name:'Sanne de Vries',email:'sanne@test.local',source:'website:intro-protocol',city:'Utrecht',age:31,created_at:iso(90),goal:'lifestyle'}),
 R('a2',{full_name:'James Carter',email:'james@test.local',source:'website:thp-experience',status:'in_behandeling',reviewed_by:UID,reviewed_at:iso(60),created_at:iso(60*26),goal:'community'}),
 R('a1',{full_name:'Fatima El Amrani',email:'fatima@test.local',source:'website',status:'goedgekeurd',created_at:iso(60*24*9),admin_notes:'Gebeld',goal:'coaching'})];
let ROWS=[];const writes=[],dels=[];let deny=false;
await g.setRequestInterception(true);
g.on('request',r=>{const u=r.url();if(/thp-members\/config\.js/.test(u))return r.respond({status:200,contentType:'text/javascript',body:"window.C={version: '13'}"});
 if(!u.includes('supabase.co'))return r.continue();const m=r.method();const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};if(m==='OPTIONS')return r.respond({status:204,headers:H});
 const J=(s,o)=>r.respond({status:s,contentType:'application/json',headers:H,body:JSON.stringify(o)});const path=decodeURIComponent(u.replace(/^.*supabase\.co/,''));
 if(path.startsWith('/auth/v1/token'))return J(200,{access_token:'AT',refresh_token:'RT',expires_in:3600,user:{id:UID,email:'o@x.nl'}});
 if(path.startsWith('/rest/v1/profiles'))return J(200,[{id:UID,role:'admin'}]);
 if(path.startsWith('/rest/v1/service_requests')){errs.push('service_requests read');return J(200,[]);}
 if(path.startsWith('/rest/v1/applications')){
  if(m==='PATCH'){const body=JSON.parse(r.postData());writes.push({path,body});if(deny)return J(403,{code:'42501',message:'permission denied for table applications'});const id=path.match(/id=eq\.([^&]+)/)[1];const row=ROWS.find(x=>x.id===id);Object.assign(row,body);return J(200,[row]);}
  if(m==='DELETE'){dels.push(path);if(deny)return J(200,[]);const id=path.match(/id=eq\.([^&]+)/)[1];const i=ROWS.findIndex(x=>x.id===id);if(i<0)return J(200,[]);ROWS.splice(i,1);return J(200,[{id}]);}
  if(m!=='GET')errs.push('unexpected '+m);
  A(/order=created_at\.desc/.test(path)||/status=eq\.nieuw/.test(path),'query '+path);
  let out=ROWS.slice().sort((a,b)=>b.created_at.localeCompare(a.created_at));if(/status=eq\.nieuw/.test(path))out=out.filter(x=>x.status==='nieuw').map(x=>({id:x.id}));return J(200,out);}
 if(path.includes('admin_stats'))return J(200,{members:42});
 return J(200,[]);});
const theme=async dark=>{await ev(d=>localStorage.setItem('thp-theme-v1',JSON.stringify(d?{accent:'#ffffff',bg:'#000000',surface:'#1c1c1c',text:'#ffffff'}:{accent:'#000000',bg:'#ffffff',surface:'#f2f2f2',text:'#000000'})),dark);await g.reload({waitUntil:'networkidle0'});await W(1500);};
const BADTXT=/·|→|←|»|v\d{2}\b|Binnenkort/;
await g.goto(U+'#/home',{waitUntil:'networkidle0'});await W(500);
await ev(async()=>{await THP_SB.signInPassword('o@x.nl','goodpassword1')});await W(1500);
// 1. empty state (prod table is empty): dark + light
for(const dark of [true,false]){await ev(()=>location.hash='#/website');await theme(dark);
 const E=await ev(()=>({t:document.querySelector('#app').innerText,stats:[...document.querySelectorAll('.ws-stat')].map(s=>s.innerText.replace(/\s+/g,' ')),h:[...document.querySelectorAll('.ws-stat')].map(s=>Math.round(s.getBoundingClientRect().height)),ow:document.documentElement.scrollWidth,cards:document.querySelectorAll('.ws-card').length}));
 A(/Geen aanmeldingen/.test(E.t),'empty state '+dark);A(E.cards===0,'no cards');A(E.stats.join('|')==='0 7 dagen|0 30 dagen|0 Pijlers|0 Reactietijd','stats zero '+E.stats);A(new Set(E.h).size===1,'equal stat heights');A(E.ow<=390,'no overflow '+E.ow);A(!BADTXT.test(E.t),'no middot/arrow/version '+dark);
 A(/Apply Now/.test(E.t)&&/Alle\s*0/.test(E.t)&&/Afgewezen\s*0/.test(E.t),'status chips with counts');
 await g.screenshot({path:SH+'/cc-website-apply-empty-'+(dark?'dark':'light')+'.png',fullPage:true});}
// 2. mocked rows
ROWS=JSON.parse(JSON.stringify(FULL));await ev(()=>{WS.at=0;wsLoad(true)});await W(1200);await ev(()=>location.hash='#/home');await W(800);
const badge=sel=>ev(s=>{const e=document.querySelector(s+' .ws-badge');return e?e.textContent:''},sel);
A(await badge('[data-app="website"]')==='2','home badge 2: '+await badge('[data-app="website"]'));A(await badge('#drawerNav [data-mod="website"]')==='2','drawer badge');A(await ev(()=>window.__badge.includes(2)),'app badge 2');
A(await ev(()=>window.__ws.some(w=>w.sent.some(d=>d.event==='phx_join'&&d.payload.config.postgres_changes[0].table==='applications'))),'realtime joined applications');
await ev(()=>location.hash='#/aanvragen');await W(1200);A(await ev(()=>location.hash)==='#/website','#/aanvragen → #/website');
const L=await ev(()=>({ids:[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr),h:[...document.querySelectorAll('.ws-card')].map(c=>Math.round(c.getBoundingClientRect().height)),stats:[...document.querySelectorAll('.ws-stat')].map(s=>s.innerText.replace(/\s+/g,' ')),svc:[...document.querySelectorAll('[data-wsd]')].map(c=>c.innerText),html:document.querySelector('#app').innerHTML,t:document.querySelector('#app').innerText,ow:document.documentElement.scrollWidth}));
A(L.ids.join()==='a4,a3,a2,a1','newest first '+L.ids);A(new Set(L.h).size===1,'equal card heights '+L.h);A(L.ow<=390,'no overflow');A(!/<img src=x/.test(L.html),'escaped');
A(L.stats.join('|')==='3 7 dagen|4 30 dagen|4 Pijlers|25u Reactietijd','stats '+L.stats);A(L.svc.join('|')==='Alle pijlers|Academy|Lifestyle|Movement|Coaching','pijler chips '+L.svc);
A(/Nieuw\s*2/.test(L.t)&&/In behandeling\s*1/.test(L.t)&&/Goedgekeurd\s*1/.test(L.t)&&/Afgewezen\s*0/.test(L.t),'status counts');A(!BADTXT.test(L.t),'no middot/arrow/version in list');
await g.screenshot({path:SH+'/cc-website-apply-list-light.png',fullPage:true});
await ev(()=>document.querySelector('[data-wsf=nieuw]').click());await W(300);A((await ev(()=>[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr))).join()==='a4,a3','filter nieuw');
await ev(()=>document.querySelector('[data-wsd="Academy"]').click());await W(300);A((await ev(()=>[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr))).join()==='a4','filter nieuw + pijler');
await ev(()=>document.querySelector('[data-wsf=""]').click());await W(300);A((await ev(()=>[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr))).join()==='a4','filter pijler');
await ev(()=>document.querySelector('[data-wsd="Movement"]').click());await W(300);A((await ev(()=>[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr))).join()==='a2','oude goal community is Movement');
A((await ev(()=>[...document.querySelectorAll('.ws-card[data-wsr=a2] .ws-tag')].map(t=>t.textContent))).join()==='Movement','kaart toont pijlerlabel');
await ev(()=>document.querySelector('[data-wsd=""]').click());await W(300);
// 3. detail
await ev(()=>document.querySelector('[data-wsr="a4"]').click());await W(800);
const D=await ev(()=>({h:location.hash,t:document.querySelector('#app').innerText,back:document.querySelector('.app-back')?.getAttribute('href'),on:document.querySelector('[data-wss][aria-checked=true]')?.dataset.wss,mail:document.querySelector('a[href^="mailto:"]')?.getAttribute('href'),ig:document.querySelector('a[href*="instagram.com"]')?.getAttribute('href'),tel:document.querySelector('a[href^="tel:"]')?.getAttribute('href'),ow:document.documentElement.scrollWidth}));
A(D.h==='#/website/r/a4','detail route');A(D.back==='#/website','back to website');A(D.on==='nieuw','status nieuw selected');A(D.ow<=390,'detail no overflow');
for(const s of ['THP Experience','Academy','Pijler','Amsterdam','24','Graag info','Website','Akkoord','Motivatie','Notities'])A(D.t.includes(s),'detail has '+s);
A(D.ig==='https://instagram.com/sanne.test','instagram link '+D.ig);A(D.tel==='tel:+31612345678','tel link');A(/^mailto:x@test\.local/.test(D.mail||''),'mailto');A(!BADTXT.test(D.t),'no middot/arrow/version in detail');
await ev(()=>document.querySelector('[data-wss=in_behandeling]').click());await W(900);
const w0=writes[0]||{};A(writes.length===1&&/id=eq\.a4/.test(w0.path)&&w0.body.status==='in_behandeling'&&w0.body.reviewed_by===UID&&Math.abs(new Date(w0.body.reviewed_at)-Date.now())<10000&&Object.keys(w0.body).length===3,'PATCH status+reviewer '+JSON.stringify(writes));
A(await ev(()=>document.querySelector('[data-wss][aria-checked=true]')?.dataset.wss)==='in_behandeling','status updated');A(await ev(()=>WS.newN)===1,'new count 1');A(await ev(()=>window.__badge[window.__badge.length-1])===1,'app badge 1');
A(/Beoordeeld door\s*Jij/.test(await ev(()=>document.querySelector('#app').innerText)),'reviewed by Jij');
await ev(()=>{document.getElementById('wsNotes').value='  Terugbellen vrijdag  ';document.querySelector('[data-wsn]').click()});await W(800);
A(writes.length===2&&JSON.stringify(writes[1].body)==='{"admin_notes":"Terugbellen vrijdag"}','PATCH notes only '+JSON.stringify(writes[1]));
await g.screenshot({path:SH+'/cc-website-apply-detail-light.png',fullPage:true});
A(await ev(()=>[...document.querySelectorAll('[data-wss]')].map(b=>b.dataset.wss).join()==='nieuw,in_behandeling,goedgekeurd,afgewezen'&&wsSt('Accepted')==='goedgekeurd'&&WS_STL.approved==='Goedgekeurd'&&wsSt('goedgekeurd')==='goedgekeurd'),'approve writes goedgekeurd; legacy accepted/approved shown as Goedgekeurd');
deny=true;await ev(()=>document.querySelector('[data-wss=afgewezen]').click());await W(900);
A(await ev(()=>!!document.querySelector('dialog.ui-dlg[open]')&&/Status niet gewijzigd/.test(document.querySelector('dialog.ui-dlg').innerText)),'403 in-app dialog');A(await ev(()=>document.querySelector('[data-wss][aria-checked=true]')?.dataset.wss)==='in_behandeling','reverted after 403');
await ev(()=>{document.querySelector('dialog.ui-dlg .ui-ok')?.click()});await W(300);deny=false;
// dark detail + list
await theme(true);A(await ev(()=>getComputedStyle(document.body).backgroundColor)==='rgb(0, 0, 0)','dark bg');await g.screenshot({path:SH+'/cc-website-apply-detail-dark.png',fullPage:true});
await ev(()=>location.hash='#/website');await W(1000);await g.screenshot({path:SH+'/cc-website-apply-list-dark.png',fullPage:true});
// realtime insert
ROWS.unshift(R('a5',{full_name:'Nieuwe Aanmelding',created_at:new Date().toISOString(),source:'website:coaching',goal:'Iets anders'}));
await ev(()=>location.hash='#/home');await W(600);await ev(()=>window.__ws[window.__ws.length-1].emit({topic:'realtime:thp-applications',event:'postgres_changes',payload:{data:{type:'INSERT',table:'applications'}}}));await W(1200);
A(await badge('[data-app="website"]')==='2','realtime: home badge 2: '+await badge('[data-app="website"]'));
await ev(()=>location.hash='#/ecosystem');await W(1000);A(await badge('[data-eco="website"]')==='2','ecosystem tile badge');
await g.setViewport({width:1280,height:860,deviceScaleFactor:1});await ev(()=>location.hash='#/website');await W(1500);
A(await ev(()=>getComputedStyle(document.querySelector('.ws-list')).gridTemplateColumns.split(' ').length)===3,'desktop 3 columns');
A((await ev(()=>[...document.querySelectorAll('[data-wsd]')].map(c=>c.textContent).join('|')))==='Alle pijlers|Academy|Lifestyle|Movement|Coaching|Iets anders','onbekende goal blijft zoals hij is');A((await ev(()=>[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr))).join()==='a5,a4,a3,a2,a1','all after realtime');
// delete: in-app confirm (cancel = nothing), 403/RLS no-op = in-app alert, confirm = DELETE + list, counts, badge, toast
await g.setViewport({width:390,height:844,deviceScaleFactor:2});await theme(false);await ev(()=>location.hash='#/website/r/a5');await W(900);
A(await ev(()=>WS.newN)===2,'before delete new 2');
await ev(()=>document.querySelector('[data-wsdel=a5]').click());await W(500);
const dlg=await ev(()=>{const d=document.querySelector('dialog.ui-dlg[open]'),ok=d&&d.querySelector('.ui-ok');return d?{t:d.innerText,danger:ok.classList.contains('danger'),bg:getComputedStyle(ok).backgroundColor,fg:getComputedStyle(ok).color}:null});
A(dlg&&/Aanvraag verwijderen/.test(dlg.t)&&dlg.danger,'delete: in-app confirm dialog '+JSON.stringify(dlg));
const grey=c=>{const m=(c||'').match(/[\d.]+/g)||[];return m.length>=3&&m[0]===m[1]&&m[1]===m[2]};A(dlg&&grey(dlg.bg)&&grey(dlg.fg)&&dlg.bg!==dlg.fg,'delete: confirm button solid inverse, no red '+(dlg&&dlg.bg));
const db=await ev(()=>{const b=document.querySelector('[data-wsdel]');const s=getComputedStyle(b);return [s.backgroundColor,s.color]});A(grey(db[0])&&grey(db[1])&&db[0]!==db[1],'delete button solid inverse, no red '+db.join(' '));
await ev(()=>document.querySelector('dialog.ui-dlg [data-ui=cancel].no').click());await W(400);A(dels.length===0&&await ev(()=>location.hash)==='#/website/r/a5','cancel: nothing deleted');
deny=true;await ev(()=>document.querySelector('[data-wsdel=a5]').click());await W(400);await ev(()=>document.querySelector('dialog.ui-dlg[open] .ui-ok').click());await W(900);
A(dels.length===1&&await ev(()=>!!document.querySelector('dialog.ui-dlg[open]')&&/Niet verwijderd/.test(document.querySelector('dialog.ui-dlg[open]').innerText)&&WS.rows.some(r=>r.id==='a5')),'RLS no-op: in-app alert, row stays');
await ev(()=>document.querySelector('dialog.ui-dlg[open] .ui-ok').click());await W(300);deny=false;
await ev(()=>document.querySelector('[data-wsdel=a5]').click());await W(400);await g.screenshot({path:SH+'/cc-website-apply-delete-confirm-light.png'});await ev(()=>document.querySelector('dialog.ui-dlg[open] .ui-ok').click());await W(1000);
A(dels.length===2&&/id=eq\.a5/.test(dels[1])&&/select=id/.test(dels[1]),'DELETE on applications id=eq.a5 '+dels[1]);
A(await ev(()=>location.hash)==='#/website'&&await ev(()=>!WS.rows.some(r=>r.id==='a5')&&![...document.querySelectorAll('.ws-card')].some(c=>c.dataset.wsr==='a5')),'list updated, back to Apply Now');
A(await ev(()=>WS.newN)===1&&await ev(()=>[...document.querySelectorAll('.ws-chips [data-wsf]')].find(c=>c.dataset.wsf==='nieuw')?.querySelector('small')?.textContent)==='1','counts updated (new 1)');
A(await ev(()=>[...document.querySelectorAll('.ui-toast')].some(t=>/Aanvraag verwijderd/.test(t.textContent))),'toast Aanvraag verwijderd');
await ev(()=>location.hash='#/home');await W(600);A(await badge('[data-app="website"]')==='1','home badge 1 after delete: '+await badge('[data-app="website"]'));
await ev(()=>THP_SB.signOut());await W(400);A(await ev(()=>!document.querySelector('.ws-badge')),'badge gone when signed out');
console.log(JSON.stringify({errs,writes:writes.length},null,1));await b.close()})()
