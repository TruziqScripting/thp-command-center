// Website manager (#/website): service_requests list/detail/status, badges (Home, menu, Ecosystem, app badge), realtime, 403 path. Mocked admin; no real login.
const p=require('puppeteer-core');const fs=require('fs');(async()=>{const U=process.argv[2];const SH=process.argv[3]||'/workspace/thp-screens';const prof='/tmp/prof-ws45';fs.rmSync(prof,{recursive:true,force:true});
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],userDataDir:prof});const g=await b.newPage();const errs=[];g.on('pageerror',e=>errs.push(e.message));g.on('console',m=>{if(m.type()==='error'&&!/40[0-9]|Failed to load/.test(m.text()))errs.push(m.text())});
await g.setViewport({width:390,height:844,deviceScaleFactor:2});await g.setBypassServiceWorker(true);const W=ms=>new Promise(r=>setTimeout(r,ms));const ev=(f,...a)=>g.evaluate(f,...a);const A=(c,m)=>{if(!c)errs.push('ASSERT '+m)};const UID='11111111-1111-1111-1111-111111111111';
await g.evaluateOnNewDocument(()=>{window.__badge=[];navigator.setAppBadge=n=>{window.__badge.push(n);return Promise.resolve()};navigator.clearAppBadge=()=>{window.__badge.push(0);return Promise.resolve()};
 window.__ws=[];class FW{constructor(u){this.url=u;this.readyState=0;this.sent=[];window.__ws.push(this);setTimeout(()=>{this.readyState=1;this.onopen&&this.onopen()},20)}
 send(s){const d=JSON.parse(s);this.sent.push(d);if(d.event==='phx_join')setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify({topic:d.topic,event:'phx_reply',ref:d.ref,payload:{status:'ok',response:{}}})}),10)}
 close(){this.readyState=3}emit(o){this.onmessage&&this.onmessage({data:JSON.stringify(o)})}}window.WebSocket=FW;});
const now=Date.now(),iso=m=>new Date(now-m*60000).toISOString();
let ROWS=[{id:4,name:'<img src=x onerror=alert(1)>',email:'a@test.local',service:'thp-experiences',preferred_date:'2026-12-12',message:'Hallo, ik wil graag een THP Experience boeken voor 6 personen.\nGraag info.',locale:'nl',status:'new',created_at:iso(5),updated_at:iso(5)},
 {id:3,name:'Sanne de Vries',email:'sanne@test.local',service:'intro-protocol',preferred_date:null,message:'Wanneer start de volgende Intro Protocol groep?',locale:'nl',status:'new',created_at:iso(90),updated_at:iso(90)},
 {id:2,name:'James Carter',email:'james@test.local',service:'events-meetups',preferred_date:'2027-01-08',message:'Interested in a corporate meetup for our team of twenty people in Amsterdam.',locale:'en',status:'in_progress',created_at:iso(60*26),updated_at:iso(60*20)},
 {id:1,name:'Fatima El Amrani',email:'fatima@test.local',service:'lifestyle',preferred_date:null,message:'Bedankt voor het gesprek!',locale:'nl',status:'done',created_at:iso(60*24*4),updated_at:iso(60*24*3)}];
const writes=[];let deny=false;
await g.setRequestInterception(true);
g.on('request',r=>{const u=r.url();if(/thp-members\/config\.js/.test(u))return r.respond({status:200,contentType:'text/javascript',body:"window.C={version: '13'}"});
 if(!u.includes('supabase.co'))return r.continue();const m=r.method();const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};if(m==='OPTIONS')return r.respond({status:204,headers:H});
 const J=(s,o)=>r.respond({status:s,contentType:'application/json',headers:H,body:JSON.stringify(o)});const path=decodeURIComponent(u.replace(/^.*supabase\.co/,''));
 if(path.startsWith('/auth/v1/token'))return J(200,{access_token:'AT',refresh_token:'RT',expires_in:3600,user:{id:UID,email:'o@x.nl'}});
 if(path.startsWith('/rest/v1/profiles'))return J(200,[{id:UID,role:'admin'}]);
 if(path.startsWith('/rest/v1/service_requests')){
  if(m==='PATCH'){const body=JSON.parse(r.postData());writes.push({path,body});if(deny)return J(403,{code:'42501',message:'permission denied for table service_requests'});const id=+path.match(/id=eq\.(\d+)/)[1];const row=ROWS.find(x=>x.id===id);row.status=body.status;row.updated_at=new Date().toISOString();return J(200,[{id,status:row.status,updated_at:row.updated_at}]);}
  let out=ROWS.slice().sort((a,b)=>b.created_at.localeCompare(a.created_at));if(/status=eq\.new/.test(path))out=out.filter(x=>x.status==='new').map(x=>({id:x.id}));return J(200,out);}
 if(path.includes('admin_stats'))return J(200,{members:42});
 return J(200,[]);});
await g.goto(U+'#/home',{waitUntil:'networkidle0'});await W(500);
await ev(async()=>{await THP_SB.signInPassword('o@x.nl','goodpassword1')});await W(2500);await ev(()=>location.hash='#/home');await W(1000);
const badge=sel=>ev(s=>{const e=document.querySelector(s+' .ws-badge');return e?e.textContent:''},sel);
A(await ev(()=>!!document.querySelector('[data-app=website]')),'Home has Website tile');A(await badge('[data-app="website"]')==='2','home badge 2: '+await badge('[data-app="website"]'));
A(await badge('#drawerNav [data-mod="website"]')==='2','drawer badge');A(await ev(()=>window.__badge.includes(2)),'app badge 2 '+await ev(()=>JSON.stringify(window.__badge)));
A(await ev(()=>window.__ws.some(w=>/realtime\/v1\/websocket\?apikey=sb_publishable_/.test(w.url)&&w.sent.some(d=>d.event==='phx_join'&&d.payload.config.postgres_changes[0].table==='service_requests'&&d.payload.access_token==='AT'))),'realtime joined service_requests');
await g.screenshot({path:SH+'/aanvragen-home.png'});
await ev(()=>location.hash='#/aanvragen');await W(1500);A(await ev(()=>location.hash)==='#/website','#/aanvragen → #/website');
const L=await ev(()=>({ids:[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr),h:[...document.querySelectorAll('.ws-card')].map(c=>Math.round(c.getBoundingClientRect().height)),links:[...document.querySelectorAll('[data-ws]')].map(a=>a.dataset.ws+'='+a.getAttribute('href')+'@'+(a.getAttribute('target')||'')),soon:document.querySelectorAll('[data-ws-section=content] .thp-tile').length,ow:document.documentElement.scrollWidth,back:document.querySelector('.app-back')?.getAttribute('href'),html:document.querySelector('#app').innerHTML,txt:document.body.innerText}));
A(L.ids.join()==='4,3,2,1','newest first '+L.ids);A(new Set(L.h).size===1,'equal card heights '+L.h);A(L.ow<=390,'no overflow '+L.ow);A(!/<img src=x/.test(L.html),'escaped');
A(L.links.some(x=>x==='site=https://truziqscripting.github.io/thp-website/@_blank')&&L.links.some(x=>x==='repo=https://github.com/TruziqScripting/thp-website@_blank'),'quick links '+L.links);A(L.soon===3,'content placeholders');A(/Nieuw\s*2/.test(L.txt)&&/In behandeling\s*1/.test(L.txt)&&/Afgerond\s*1/.test(L.txt),'filter counts');
await g.screenshot({path:SH+'/aanvragen-lijst.png',fullPage:true});
A(await ev(()=>[wsSvc('thp-experience'),wsSvc('thp-experiences'),wsSvc('coaching'),wsSvc('nieuw-x')].join('|'))==='THP Experience|THP Experience|Coaching|nieuw-x','service labels');A(/THP Experience · za 12 dec/.test(L.txt),'legacy thp-experiences label in list');
await ev(()=>document.querySelector('[data-wsf=new]').click());await W(300);A((await ev(()=>[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr))).join()==='4,3','filter new');
await g.screenshot({path:SH+'/aanvragen-filter-nieuw.png'});
await ev(()=>document.querySelector('[data-wsr="3"]').click());await W(800);
const D=await ev(()=>({h:location.hash,t:document.body.innerText,back:document.querySelector('.app-back')?.getAttribute('href'),on:document.querySelector('[data-wss][aria-checked=true]')?.dataset.wss,mail:document.querySelector('a[href^="mailto:"]')?.getAttribute('href')}));
A(D.h==='#/website/r/3','detail route');A(/Sanne de Vries/.test(D.t)&&/Intro Protocol/.test(D.t)&&/volgende Intro Protocol/.test(D.t),'detail content');A(D.back==='#/website','back → website');A(D.on==='new','status new selected');A(/^mailto:sanne@test\.local/.test(D.mail||''),'mailto');
await g.screenshot({path:SH+'/aanvragen-detail.png'});
await ev(()=>document.querySelector('[data-wss=in_progress]').click());await W(900);
A(writes.length===1&&JSON.stringify(writes[0].body)==='{"status":"in_progress"}'&&/id=eq\.3/.test(writes[0].path),'PATCH sends only {status} '+JSON.stringify(writes));
A(await ev(()=>document.querySelector('[data-wss][aria-checked=true]')?.dataset.wss)==='in_progress','status updated');A(await ev(()=>WS.newN)===1,'new count 1');A(await ev(()=>window.__badge[window.__badge.length-1])===1,'app badge 1');
await g.screenshot({path:SH+'/aanvragen-detail-in-behandeling.png'});
deny=true;await ev(()=>document.querySelector('[data-wss=done]').click());await W(900);
A(await ev(()=>!!document.querySelector('dialog.ui-dlg[open]')&&/Status niet gewijzigd/.test(document.querySelector('dialog.ui-dlg').innerText)),'403 → in-app dialog');A(await ev(()=>document.querySelector('[data-wss][aria-checked=true]')?.dataset.wss)==='in_progress','reverted after 403');
await g.screenshot({path:SH+'/aanvragen-403.png'});await ev(()=>{document.querySelector('dialog.ui-dlg .ui-ok')?.click()});await W(300);deny=false;
// realtime insert → badge 2
ROWS.unshift({id:5,name:'Nieuwe Aanvraag',email:'n@test.local',service:'coaching',preferred_date:null,message:'Test realtime',locale:'nl',status:'new',created_at:new Date().toISOString(),updated_at:new Date().toISOString()});
await ev(()=>location.hash='#/home');await W(600);await ev(()=>window.__ws[window.__ws.length-1].emit({topic:'realtime:thp-service-requests',event:'postgres_changes',payload:{data:{type:'INSERT',table:'service_requests'}}}));await W(1200);
A(await badge('[data-app="website"]')==='2','realtime → home badge 2: '+await badge('[data-app="website"]'));
await ev(()=>location.hash='#/ecosystem');await W(1200);A(await badge('[data-eco="website"]')==='2','ecosystem tile badge');await g.screenshot({path:SH+'/aanvragen-ecosysteem.png'});
await g.setViewport({width:1280,height:860,deviceScaleFactor:1});await ev(()=>location.hash='#/website');await W(1500);
A(await ev(()=>getComputedStyle(document.querySelector('.ws-list')).gridTemplateColumns.split(' ').length)===3,'desktop 3 columns');await ev(()=>document.querySelector('[data-wsf=""]').click());await W(300);A((await ev(()=>[...document.querySelectorAll('.ws-card')].map(c=>c.dataset.wsr))).join()==='5,4,3,2,1','all after realtime');await g.screenshot({path:SH+'/aanvragen-desktop.png',fullPage:true});
await ev(()=>THP_SB.signOut());await W(400);A(await ev(()=>!document.querySelector('.ws-badge')),'badge gone when signed out');
console.log(JSON.stringify({errs,writes:writes.length},null,1));await b.close()})()
