// Apparel is mode en merchandise, geen leerpijler: 3 pijlerkaarten, Apparel als compacte link naar de websiteshowcase (dashboard en menu), module 06 toont alleen die link,
// bestaande taken met pijler Apparel blijven leesbaar, formulieren houden die waarde. Geen login nodig.
const p=require('puppeteer-core');const fs=require('fs');(async()=>{const U=process.argv[2];const prof='/tmp/prof-apparel-cc';fs.rmSync(prof,{recursive:true,force:true});
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],userDataDir:prof});const g=await b.newPage();const errs=[];g.on('pageerror',e=>errs.push(e.message));g.on('console',m=>{if(m.type()==='error'&&!/40[0-9]|Failed to load/.test(m.text()))errs.push(m.text())});
await g.setViewport({width:390,height:844,deviceScaleFactor:1});await g.setBypassServiceWorker(true);const W=ms=>new Promise(r=>setTimeout(r,ms));const ev=(f,...a)=>g.evaluate(f,...a);const A=(c,m)=>{if(!c)errs.push('ASSERT '+m)};
const SITE='https://truziqscripting.github.io/thp-website/apparel.html';
await g.goto(U+'#/m/00',{waitUntil:'networkidle0'});await W(1200);
A(await ev(()=>PILLARS.map(p=>p.id).join())==='academy,lifestyle,movement','3 leerpijlers');
const D=await ev(()=>({tiles:[...document.querySelectorAll('.dash-tile')].map(a=>a.textContent.trim()+'='+a.getAttribute('href')+'@'+(a.target||'')),sys:document.querySelector('.dash-sys summary')?.innerText||''}));
A(D.tiles.some(x=>x==='Apparel='+SITE+'@_blank'),'dashboard: Apparel opent de website '+D.tiles);A(/3 pijlers/.test(D.sys),'systeem: 3 pijlers '+D.sys);
await ev(()=>document.querySelector('#menuBtn').click());await W(500);
const N=await ev(()=>({pill:[...document.querySelectorAll('#drawerNav .nav-group')].filter(g=>/Pillars/.test(g.querySelector('.nav-label')?.textContent||'')).map(g=>[...g.querySelectorAll('a')].map(a=>a.textContent.trim()).join()),app:[...document.querySelectorAll('#drawerNav a[data-mod="06"]')].map(a=>a.getAttribute('href')+'@'+a.target)}));
A(N.pill.join()==='Academy Center,Lifestyle Center,Movement Center','menu: Pillars bevat 3 '+N.pill);A(N.app.join()===SITE+'@_blank','menu: Apparel is een externe link '+N.app);
await ev(()=>document.querySelector('#closeDrawer').click());
await ev(()=>location.hash='#/m/02');await W(800);const E=await ev(()=>({n:document.querySelectorAll('.pillar').length,t:document.querySelector('#app').innerText}));
A(E.n===3,'ecosysteem: 3 pijlerkaarten '+E.n);A(!/Fashion|Express|four pillars/i.test(E.t),'ecosysteem: geen Fashion/Express '+E.t.slice(0,200));
await ev(()=>location.hash='#/m/06');await W(800);const M=await ev(()=>({t:document.querySelector('#app').innerText,a:document.querySelector('#app a[href^="https://truziqscripting"]')?.getAttribute('href')}));
A(M.a===SITE&&/Apparel/.test(M.t),'module 06: link naar website '+M.t.slice(0,120));A(!/pillar|leer/i.test(M.t),'module 06: geen pijlertekst');
// legacy
await ev(async()=>{state.tasks.push({id:'ap1',title:'Oude Apparel taak',status:'Planned',pillar:'apparel',deadline:'',desc:'',created:Date.now()});render()});
await ev(()=>location.hash='#/m/09');await W(800);A(await ev(()=>document.querySelector('#app').innerText.includes('Oude Apparel taak')&&!!pillarChip('apparel')&&/Apparel/.test(pillarChip('apparel'))),'bestaande Apparel-taak blijft leesbaar met chip');
A(await ev(()=>{openForm('tasks','ap1');const s=document.querySelector('#modalForm select[name=pillar]');const ok=s&&s.value==='apparel'&&[...s.options].map(o=>o.value).join()===',academy,lifestyle,movement,apparel';document.querySelector('#xBtn')?.click();return ok}),'taakformulier houdt de waarde apparel zonder het als keuze aan te bieden');
A(await ev(async()=>{const t=await Promise.all(['leden.js','courses.js','ios.js'].map(f=>fetch(f).then(r=>r.text())));return t.every(x=>!/\['Apparel'|, 'Apparel'/.test(x.split('\n').filter(l=>/PILLARS =|name="pillar"/.test(l)).join('\n')))}),'leden-, cursus- en pushkeuzes zonder Apparel');
A(await ev(()=>{const s=document.documentElement.innerHTML;return !/Learn · Develop|Live · Grow|Connect · Experience|Fashion · Express/.test(s)}),'geen oude pijlerondertitels met middot');
console.log(JSON.stringify({errs},null,1));await b.close()})()
