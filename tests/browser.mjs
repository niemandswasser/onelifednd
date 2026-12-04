import { spawn } from 'node:child_process';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let WebSocket;
try { WebSocket = require('ws'); } catch { WebSocket = process.env.QA_WS_MODULE ? require(process.env.QA_WS_MODULE) : globalThis.WebSocket; }
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), qa = path.join(root, 'qa');
await mkdir(qa, { recursive: true });
const downloads=path.join(qa,'downloads-'+Date.now());await mkdir(downloads,{recursive:true});
const base = 'http://127.0.0.1:4188', port = 9487;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check',`--remote-debugging-port=${port}`,`--user-data-dir=${path.join(qa,'chrome-profile')}`,'about:blank'], { stdio:'ignore', windowsHide:true });
let socket;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
  let target;
  for (let i=0;i<60;i++) { try { target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {method:'PUT'})).json(); break; } catch { await sleep(150); } }
  assert.ok(target, 'Chrome started'); socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject) => { socket.onopen=resolve; socket.onerror=reject; });
  let seq=0; const pending = new Map(), errors=[];
  socket.onmessage = ({data}) => { const m=JSON.parse(data); if (m.id && pending.has(m.id)) { const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result); } else if (m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const cdp = (method,params={}) => new Promise((resolve,reject) => { const id=++seq,timer=setTimeout(()=>reject(new Error('CDP timeout: '+method)),15000);pending.set(id,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});socket.send(JSON.stringify({id,method,params})); });
  const evaluate = async expression => { const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value; };
  const until = async expression => { for(let i=0;i<80;i++){if(await evaluate(expression))return;await sleep(80);}throw new Error('Timed out: '+expression); };
  const click = selector => evaluate(`(()=>{if(${JSON.stringify(selector)}!=='#acknowledge')document.querySelector('#modal[open] #acknowledge')?.click();document.querySelector(${JSON.stringify(selector)}).click();})()`);
  const screenshot = async name => { await sleep(150);const shot=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await writeFile(path.join(qa,name),Buffer.from(shot.data,'base64')); };
  await cdp('Runtime.enable');await cdp('Page.enable');
  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  assert.equal((await fetch(base)).status,200);
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1050,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:base});await until(`!!document.querySelector('#birth-form')`);
  await evaluate(`localStorage.clear()`);await cdp('Page.reload');await until(`!!document.querySelector('#birth-form')`);
  await screenshot('desktop-intro.png');
  await click('#settings');
  assert.equal(await evaluate(`document.querySelectorAll('#modal[open] [name="palette"]').length`),7);
  const surfaces=new Set();
  for(const tone of ['dark','light']){
    await click(`[name="tone"][value="${tone}"]`);
    for(const palette of ['faerun','raycast','ayu','dracula','linear','oscurange','rose-pine']){
      await click(`[name="palette"][value="${palette}"]`);
      const current=await evaluate(`(()=>{const root=document.documentElement;
        const colors=getComputedStyle(root);
        const rgb=hex=>hex.slice(1).match(/.{2}/g).map(x=>Number.parseInt(x,16)/255);
        const lum=hex=>rgb(hex).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
        const ratio=(a,b)=>{const [lighter,darker]=[lum(a),lum(b)].sort((x,y)=>y-x);return (lighter+.05)/(darker+.05);};
        const val=key=>colors.getPropertyValue(key).trim();
        return {palette:root.dataset.palette,tone:colors.colorScheme,surface:val('--bg'),
          contrast:ratio(val('--accent'),val('--on-accent')),textContrast:ratio(val('--bg'),val('--ink'))};
      })()`);
      assert.equal(current.palette,palette);assert.equal(current.tone,tone);
      assert.ok(current.contrast>=4.5,`Primary action contrast for ${palette} / ${tone}`);
      assert.ok(current.textContrast>=4.5,`Text contrast for ${palette} / ${tone}`);
      surfaces.add(current.surface);
    }
  }
  assert.equal(surfaces.size,14);
  await screenshot('desktop-settings-light.png');
  await click('#close-modal');
  await cdp('Page.reload');await until(`!!document.querySelector('#birth-form')`);
  assert.deepEqual(await evaluate(`[document.documentElement.dataset.palette,document.documentElement.dataset.tone]`),['rose-pine','light']);
  await click('#settings');
  assert.equal(await evaluate(`document.querySelector('[name="palette"]:checked').value`),'rose-pine');
  await click('[name="palette"][value="faerun"]');await click('[name="tone"][value="dark"]');await click('#close-modal');
  await evaluate(`document.querySelector('.birth-details').open=true;document.querySelector('#name').value='Лиора';document.querySelector('#seed').value='55201';document.querySelector('#origin').value='merchant';document.querySelector('#species').value='human'`);
  await evaluate(`document.querySelector('#sex').value='female';document.querySelector('#wealth').value='comfortable';document.querySelector('#place').value='pinehollow'`);
  await click('.birth-button');await until(`!!document.querySelector('#start-life')`);
  assert.match(await evaluate(`document.querySelector('.birth-sheet').textContent`),/Лиора.*Женский.*Мама.*Папа/s);
  assert.match(await evaluate(`document.querySelector('.birth-sheet').textContent`),/Выше среднего/);
  await until(`document.querySelector('.birth-portrait').naturalWidth>0`);
  await screenshot('desktop-birth-v6.png');
  await click('#start-life');await until(`!!document.querySelector('.live-feed')`);
  await click('#settings');
  const lifeBeforeTheme=await evaluate(`localStorage.getItem('faerun-fate-v1')`);
  await click('[name="palette"][value="ayu"]');await click('[name="tone"][value="light"]');
  assert.equal(await evaluate(`localStorage.getItem('faerun-fate-v1')`),lifeBeforeTheme);
  await click('#close-modal');await screenshot('desktop-life-ayu-light.png');
  await click('#settings');await click('[name="palette"][value="faerun"]');await click('[name="tone"][value="dark"]');await click('#close-modal');
  assert.ok(await evaluate(`!!document.querySelector('main .game-menu')&&!document.querySelector('header nav')`));
  assert.equal(await evaluate(`document.querySelector('[data-play]').getAttribute('aria-pressed')`),'true','Time starts after the birth card');
  assert.equal(await evaluate(`document.querySelectorAll('[data-choice]').length`),0,'Birth requires no artificial choice');
  const birthHistory=await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).history.length`);
  await click('[data-speed="4"]');
  await until(`JSON.parse(localStorage.getItem('faerun-fate-v1')).age>=3`);
  assert.equal(await evaluate(`document.querySelectorAll('[data-choice]').length`),0,'Years and observations pass without choices');
  assert.ok(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).history.length>${birthHistory+2}`));
  await until(`!!document.querySelector('#event-title')`);
  assert.ok((await evaluate(`document.querySelector('#event-title').textContent`)).includes('Мир за порогом'));
  const milestoneAge=await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).age`);
  await sleep(1400);assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).age`),milestoneAge,'Only a major decision pauses the clock');
  await click('[data-play]'); // Pause explicitly while exercising manual controls.
  await click('[data-choice="1"]');
  assert.match(await evaluate(`document.querySelector('#modal[open] .life-outcome').textContent`),/Мир за порогом/);
  await click('#acknowledge');
  await click('#next');await click('[data-focus="magic"]');await click('[data-practice]');
  assert.equal(await evaluate(`document.querySelector('[data-practice]').disabled`),true);
  await click('#next');assert.match(await evaluate(`document.querySelector('#event-title').textContent`),/учиться/);
  await click('[data-choice="0"]');
  for(let age=8;age<=10;age++){
    await click('#next');
    if(await evaluate(`Fate.isLifeThread(JSON.parse(localStorage.getItem('faerun-fate-v1')).pending)`))await click('[data-choice="1"]');
  }
  await click('[data-choice="0"]');
  for(let age=11;age<=16;age++){
    await click('#next');
    if(await evaluate(`Fate.isLifeThread(JSON.parse(localStorage.getItem('faerun-fate-v1')).pending)`))await click('[data-choice="1"]');
  }
  assert.ok((await evaluate(`document.querySelector('#event-title').textContent`)).includes('Собственное'));
  await click('[data-choice="0"]');
  await screenshot('desktop-life.png');
  await click('[data-tab="paths"]');
  assert.equal(await evaluate(`document.querySelectorAll('.path-card').length`),7);
  await click('[data-path="clerk"]');
  assert.ok((await evaluate(`document.querySelector('.path-tag').textContent`)).includes('Бюрократ'));
  await click('[data-tab="life"]');await click('[data-focus="magic"]');
  assert.equal(await evaluate(`document.querySelector('[data-focus="magic"]').getAttribute('aria-pressed')`),'true');
  await evaluate(`document.querySelector('.care-panel').open=true`);
  await click('[data-action="outfit"]');
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).style`),10);
  await click('[data-tab="people"]');
  assert.ok(await evaluate(`document.querySelector('.people-overview').textContent.includes('Сейчас без пары')`));
  assert.ok(await evaluate(`document.querySelectorAll('.person-card').length>=6`));
  const trustBefore=await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).people.find(n=>n.id==='parent-a').trust`);
  await click('[data-person="parent-a"][data-interact="talk"]');
  assert.ok(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).people.find(n=>n.id==='parent-a').trust>${trustBefore}`));
  assert.equal(await evaluate(`document.querySelector('[data-person="parent-a"][data-interact="gift"]').disabled`),true,'One meeting per person per season');
  await screenshot('desktop-people-v3.png');
  await click('[data-tab="hobbies"]');
  assert.equal(await evaluate(`document.querySelectorAll('.hobby-card').length`),16);
  for(let i=0;i<2;i++){if(await evaluate(`!!document.querySelector('.hobby-card.active [data-hobby]')`))await click('.hobby-card.active [data-hobby]');}
  await click('[data-hobby="music"]');await click('[data-hobby="painting"]');
  assert.equal(await evaluate(`document.querySelector('[data-hobby="reading"]').disabled`),true,'Only two active hobbies');
  await click('[data-hobby-pace="devoted"]');assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).hobbies.pace`),'devoted');
  await click('[data-hobby-pace="casual"]');
  await screenshot('desktop-hobbies-v3.png');
  await click('[data-do="export"]');
  let downloaded;
  for(let i=0;i<30;i++){try{downloaded=JSON.parse(await readFile(path.join(downloads,'fate-55201.json'),'utf8'));break;}catch{await sleep(100);}}
  assert.equal(downloaded.name,'Лиора');assert.equal(downloaded.path,'clerk');
  assert.deepEqual(downloaded.hobbies.active,['music','painting']);assert.ok(downloaded.people.find(n=>n.id==='parent-a').memories.length);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');
  assert.ok((await evaluate(`document.querySelector('.identity-top h2').textContent`)).includes('Лиора'));
  await click('[data-play]');
  await click('[data-tab="world"]');assert.equal(await evaluate(`document.querySelectorAll('.facts').length`),2);
  assert.equal(await evaluate(`document.querySelectorAll('.world-prices>div').length`),5);
  assert.ok(await evaluate(`document.querySelectorAll('.saga-card').length>0`));
  await screenshot('desktop-world.png');
  await click('[data-tab="chronicle"]');assert.ok(await evaluate(`document.querySelectorAll('.timeline-entry').length>5`));
  await click('[data-filter="health"]');assert.equal(await evaluate(`document.querySelectorAll('.timeline-entry').length`),1);assert.ok((await evaluate(`document.querySelector('.timeline-entry').textContent`)).includes('Обновить гардероб'));
  await click('[data-filter="all"]');
  const {root:documentRoot}=await cdp('DOM.getDocument');const {nodeId}=await cdp('DOM.querySelector',{nodeId:documentRoot.nodeId,selector:'#import-file'});
  await cdp('DOM.setFileInputFiles',{nodeId,files:[path.join(downloads,'fate-55201.json')]});await until(`!!document.querySelector('#confirm-import')`);await click('#confirm-import');
  assert.equal(await evaluate(`document.querySelector('[data-play]').getAttribute('aria-pressed')`),'true','Imported lives also resume automatically');
  await click('[data-speed="4"]');
  const beforeAuto=await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).clock`);
  await until(`JSON.parse(localStorage.getItem('faerun-fate-v1')).clock>=${beforeAuto+3}`);
  assert.equal(await evaluate(`document.querySelectorAll('[data-choice]').length`),0,'Adult months pass as narrated life, not a series of prompts');
  await evaluate(`document.querySelector('.live-feed').scrollTop=180`);
  const scrollBefore=await evaluate(`document.querySelector('.live-feed').scrollTop`);
  await until(`JSON.parse(localStorage.getItem('faerun-fate-v1')).clock>=${beforeAuto+4}`);
  assert.ok(await evaluate(`document.querySelector('.live-feed').scrollTop>=${scrollBefore}`),'New entries preserve the reader position');
  await click('[data-play]');
  const pausedClock=await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).clock`);
  await sleep(1400);assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).clock`),pausedClock,'Pause stops time');
  await evaluate(`document.querySelector('.live-feed').scrollTop=0`);
  await screenshot('desktop-live.png');
  // Continue in observation mode across a real adult decision, without selecting a choice.
  await click('[data-watch]');
  const choicesBefore=await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).history.filter(h=>h.kind==='autopilot').length`);
  for(let i=0;i<32;i++){
    if(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).history.filter(h=>h.kind==='autopilot').length>${choicesBefore}`))break;
    await sleep(1000);
  }
  assert.ok(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).history.filter(h=>h.kind==='autopilot').length>${choicesBefore}`),'Observation mode makes decisions and keeps the biography moving');
  await click('[data-play]');
  // A separate rural life exercises the complete move and the new city activities through the UI.
  await evaluate(`(()=>{const s=Fate.create({seed:871,place:'pinehollow',origin:'merchant',species:'human',name:'Кай'});while(s.age<16){if(s.pending)Fate.observeDecision(s);else Fate.tick(s);}if(s.pending)Fate.observeDecision(s);for(const k of Object.keys(s.skills))s.skills[k]=50;s.money=300;s.nextDecisionTurn=9000;s.nextSaga=20000;s.world.nextNews=20000;localStorage.setItem('faerun-fate-v1',Fate.exportSave(s));})()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  await click('[data-tab="settlements"]');assert.equal(await evaluate(`document.querySelectorAll('.place-card').length`),10);
  await screenshot('desktop-roads-v4.png');
  await click('[data-move="neverwinter"]');assert.ok((await evaluate(`document.querySelector('#event-title').textContent`)).includes('дорогу'));
  await click('[data-choice="0"]');assert.ok(await evaluate(`!!document.querySelector('.journey-banner')`));
  await click('#next');assert.ok((await evaluate(`document.querySelector('#event-title').textContent`)).includes('комната'));
  await click('[data-choice="1"]');await click('#next');await click('#next');
  assert.ok((await evaluate(`document.querySelector('#event-title').textContent`)).includes('своим'));await click('[data-choice="1"]');
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).place`),'neverwinter');
  await click('[data-tab="people"]');assert.equal(await evaluate(`document.querySelector('[data-person="parent-a"][data-interact="talk"]').textContent`),'Написать письмо');
  await click('[data-tab="guilds"]');assert.equal(await evaluate(`document.querySelectorAll('.guild-card').length`),8);
  await click('[data-guild-join="mages"]');assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).guilds.mages.joined`),true);
  await screenshot('desktop-guilds-v4.png');
  await click('[data-tab="life"]');await click('#next');await click('#next');
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).pending`),'v4-guild-mages-0');
  await click('[data-choice="1"]');assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).guilds.mages.step`),1);
  await click('[data-tab="activities"]');assert.equal(await evaluate(`document.querySelectorAll('.sport-card').length`),6);assert.equal(await evaluate(`document.querySelectorAll('.deal-card').length`),6);
  await click('[data-sport="running"]');await click('[data-contest]');assert.equal(await evaluate(`document.querySelector('[data-contest]').disabled`),true);
  await screenshot('desktop-sport-v4.png');
  await click('[data-deal="cargo"]');
  if(await evaluate(`!!document.querySelector('#event-title')`))await click('[data-choice="0"]');
  assert.ok(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).justice.lastDealTurn>=0`));
  // A filed case is a deterministic UI fixture for sentence, appeal and automatic release.
  await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem('faerun-fate-v1'));s.pending='v4-law-verdict';s.justice.case={name:'сомнительный груз',fine:25};localStorage.setItem('faerun-fate-v1',JSON.stringify(s));})()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  await click('[data-choice="1"]');assert.ok(await evaluate(`!!document.querySelector('.prison-banner')`));
  await screenshot('desktop-prison-v4.png');
  await click('[data-appeal]');await click('[data-choice="1"]');
  for(let i=0;i<3;i++)await click('#next');
  assert.equal(await evaluate(`document.querySelectorAll('.prison-banner').length`),0,'Release happens when time reaches the sentence end');
  if(await evaluate(`!!document.querySelector('[data-choice="1"]')`))await click('[data-choice="1"]');
  // Adult financial systems: credit, an estate, ownership/emancipation and city venues.
  await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem('faerun-fate-v1'));s.age=21;s.clock=252+s.season*3+s.month;s.money=400;s.debt=0;s.pending=null;s.economy.loans=[];s.economy.claim=null;s.economy.captivity=null;s.economy.harsh=true;s.support=70;localStorage.setItem('faerun-fate-v1',JSON.stringify(s));})()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  await click('[data-tab="economy"]');assert.equal(await evaluate(`document.querySelectorAll('.loan-grid .loan-card').length`),3);
  await click('[data-economy-mode="classic"]');assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).economy.harsh`),false);
  await click('[data-economy-mode="harsh"]');assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).economy.harsh`),true);
  await click('[data-borrow="ordinary"]');assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).economy.loans.length`),1);
  await click('[data-repay]');assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).economy.loans.length`),0);
  await click('[data-land]');assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).flags.land`),true);
  await click('[data-labor-buy]');assert.equal(await evaluate(`document.querySelectorAll('.holding-card').length`),1);
  await screenshot('desktop-economy-v5.png');
  await click('[data-holding-action="free"]');assert.equal(await evaluate(`document.querySelectorAll('.holding-card').length`),0);
  await click('[data-tab="activities"]');await click('[data-venue="work"]');await click('[data-venue="visit"]');
  assert.equal(await evaluate(`document.querySelector('[data-venue="visit"]').disabled`),true);
  assert.ok(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).people.some(n=>n.id==='venue-neverwinter')`));
  await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem('faerun-fate-v1'));s.economy.captivity={kind:'captured',price:30,loanId:null,since:s.clock,lastClock:s.clock,escapeTurn:-1};s.economy.helpUsed=false;s.pending=null;localStorage.setItem('faerun-fate-v1',JSON.stringify(s));})()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  assert.ok(await evaluate(`!!document.querySelector('.captivity-banner')`));await screenshot('desktop-captivity-v5.png');
  await click('[data-captive="help"]');await click('[data-captive="pay"]');assert.equal(await evaluate(`document.querySelectorAll('.captivity-banner').length`),0);
  for(const width of [390,320]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await sleep(100);
    assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`),true,`Life fits ${width}px`);
    if(width===390)await screenshot('mobile-life.png');
    for(const t of ['paths','world','chronicle','people','hobbies','settlements','guilds','activities','economy']){await click(`[data-tab="${t}"]`);assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true,`${t} fits ${width}px`);if(width===390&&['people','hobbies','activities','economy'].includes(t))await screenshot(`mobile-${t}-v5.png`);}
    await click('[data-tab="life"]');
  }
  await click('#settings');await click('[name="palette"][value="dracula"]');
  assert.equal(await evaluate(`document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth`),true);
  await screenshot('mobile-settings-dracula.png');
  await click('#close-modal');
  // A poor household sees the available routes and the reason paid school is closed.
  await evaluate(`(()=>{const s=Fate.create({seed:321,wealth:'destitute',origin:'poor',place:'baldur'});while(s.age<7){if(s.pending)Fate.choose(s,0);else Fate.tick(s);}localStorage.setItem('faerun-fate-v1',Fate.exportSave(s));})()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  assert.ok(await evaluate(`document.querySelector('[data-choice="0"]').disabled`));
  assert.match(await evaluate(`document.querySelector('[data-choice="0"]').textContent`),/семейный запас/);
  assert.ok(await evaluate(`Number(getComputedStyle(document.querySelector('[data-choice="0"]')).opacity)>.7`));
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.game-menu')).display`),'block');
  assert.ok(await evaluate(`document.querySelector('.identity .stats').getBoundingClientRect().left>document.querySelector('.identity .identity-top').getBoundingClientRect().left`));
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);
  await screenshot('mobile-school-v7.png');
  await click('[data-choice="3"]');await click('#acknowledge');
  assert.match(await evaluate(`document.querySelector('.life-routine').textContent`),/Помогать семье/);
  assert.ok(await evaluate(`document.querySelector('[data-enroll]').disabled`));
  await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem('faerun-fate-v1'));s.age=18;s.clock=218;s.month=2;s.turn=24;s.upbringing.debt=24;s.upbringing.pressedUntil=0;s.money=2;s.support=50;s.nextDecisionTurn=1000;localStorage.setItem('faerun-fate-v1',Fate.exportSave(s));})()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  await click('[data-tab="economy"]');assert.match(await evaluate(`document.querySelector('.family-finances').textContent`),/24 зм/);
  await click('[data-tab="life"]');await click('#next');
  assert.match(await evaluate(`document.querySelector('#event-title').textContent`),/семейным долгом/);
  await click('[data-choice="3"]');
  assert.match(await evaluate(`document.querySelector('#modal[open] .life-outcome').textContent`),/Долговая кабала/);
  await click('#acknowledge');
  assert.ok(await evaluate(`!!document.querySelector('.captivity-banner')`));
  // Real adult play goes from the Work directory into an authored career chapter.
  await evaluate(`(()=>{const s=Fate.create({seed:6311,place:'baldur',origin:'merchant',wealth:'wealthy'});while(s.age<16){if(s.pending)Fate.observeDecision(s);else Fate.tick(s);}Fate.choose(s,0);s.age=22;s.clock=264;s.localLife.next=20000;s.localLife.nextCold=20000;s.nextDecisionTurn=1000;s.skills.society=40;s.money=300;localStorage.setItem('faerun-fate-v1',Fate.exportSave(s));})()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  await click('[data-tab="paths"]');await click('[data-tab="careers"]');
  assert.equal(await evaluate(`document.querySelectorAll('.career-card').length`),6);
  assert.match(await evaluate(`document.querySelector('.career-grid').textContent`),/ассасинов/);
  await click('[data-career-group="occult"]');assert.equal(await evaluate(`document.querySelectorAll('.career-card').length`),6);
  await click('[data-career-group="craft"]');assert.equal(await evaluate(`document.querySelectorAll('.career-card').length`),4);
  await click('[data-career-group="enterprise"]');await click('[data-career-start="tavern"]');
  assert.match(await evaluate(`document.querySelector('.career-overview').textContent`),/Хозяин таверны/);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('faerun-fate-v1')).money`),282);
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);
  await screenshot('mobile-careers-v8.png');
  await click('[data-tab="life"]');await click('#next');await click('#next');
  assert.match(await evaluate(`document.querySelector('#event-title').textContent`),/Ключ под половиком/);
  await click('[data-choice="0"]');assert.match(await evaluate(`document.querySelector('#modal[open] .life-outcome').textContent`),/первом этаже/);
  await click('#acknowledge');
  await click('[data-tab="careers"]');assert.match(await evaluate(`document.querySelector('.career-overview').textContent`),/1\/4/);
  await click('[data-career-pause]');assert.match(await evaluate(`document.querySelector('.career-page').textContent`),/нет активного дела/);
  const friend=await evaluate(`(()=>{
    const s=Fate.create({seed:6311,place:'baldur',origin:'merchant',wealth:'wealthy',harsh:false});
    s.careerInvites.next=20000;
    while(s.age<18){if(s.pending)Fate.observeDecision(s);else Fate.tick(s);}
    if(s.pending)Fate.observeDecision(s);
    s.skills.craft=40;s.money=300;s.upbringing.debt=0;s.nextSaga=20000;s.sagas=[];
    s.localLife.next=20000;s.localLife.nextCold=20000;
    s.nextDecisionTurn=s.turn;s.scheduled=[];s.careerInvites.next=s.clock;
    s.careerInvites.offered=Object.fromEntries(Fate.careerContent.filter(item=>item.id!=='apiary').map(item=>[item.id,0]));
    const friend=s.people.find(person=>person.id==='tavi');
    Object.assign(friend,{alive:true,met:true,place:s.place,status:'well',trust:65,hobby:'gardening'});
    localStorage.setItem('faerun-fate-v1',Fate.exportSave(s));
    return friend.name;
  })()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  for(let i=0;i<3;i++)await click('#next');
  assert.match(await evaluate(`document.querySelector('#event-title').textContent`),/поставить ульи/);
  assert.ok((await evaluate(`document.querySelector('.event-prose').textContent`)).includes(friend+' предлагает'));
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);
  await click('[data-choice="0"]');
  assert.match(await evaluate(`document.querySelector('#modal[open] .life-outcome').textContent`),/Пасечник/);
  await click('#acknowledge');
  await click('[data-tab="paths"]');await click('[data-tab="careers"]');
  assert.match(await evaluate(`document.querySelector('.career-overview').textContent`),/Пасечник/);
  const riverMother=await evaluate(`(()=>{
    const s=Fate.create({seed:2,wealth:'destitute',origin:'farm',place:'millbrook',species:'human',harsh:false});
    for(let i=0;i<60&&!Fate.isLifeThread(s.pending);i++){
      if(s.pending)Fate.observeDecision(s);else Fate.tick(s);
    }
    if(!Fate.isLifeThread(s.pending))throw new Error('River event did not appear');
    localStorage.setItem('faerun-fate-v1',Fate.exportSave(s));
    return s.people.find(person=>person.id==='parent-a').name;
  })()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  assert.match(await evaluate(`document.querySelector('#event-title').textContent`),/пристань/);
  assert.ok((await evaluate(`document.querySelector('.event-prose').textContent`)).includes(riverMother));
  assert.equal(await evaluate(`document.querySelectorAll('[data-choice]').length`),2);
  await click('[data-choice="0"]');await click('#acknowledge');
  assert.match(await evaluate(`document.querySelector('.life-thread').textContent`),/помогать семье до 13 лет/);
  assert.ok(await evaluate(`document.querySelector('[data-enroll]').disabled`));
  const openYear=await evaluate(`document.querySelector('.life-year details').dataset.lifeYear`);
  await click('.life-year details summary');
  await click('#next');
  assert.ok(await evaluate(`document.querySelector('details[data-life-year="${openYear}"]').open`));
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);
  await evaluate(`(()=>{
    const s=Fate.create({seed:1,wealth:'wealthy',origin:'merchant',place:'willowford',species:'human',harsh:false});
    s.localLife.nextCold=20000;
    for(let i=0;i<100&&s.pending!=='v11-local-crisis';i++){
      if(s.pending)Fate.observeDecision(s);else Fate.tick(s);
    }
    if(s.localLife.active?.id!=='raid')throw new Error('Expected the village raid');
    s.careers.active=null;s.sagas=[];s.nextSaga=20000;
    localStorage.setItem('faerun-fate-v1',Fate.exportSave(s));
  })()`);
  await cdp('Page.reload');await until(`!!document.querySelector('#continue')`);await click('#continue');await click('[data-play]');
  assert.match(await evaluate(`document.querySelector('#event-title').textContent`),/данью/);
  await click('[data-choice="0"]');await click('#acknowledge');
  await click('#next');
  assert.ok(await evaluate(`[...document.querySelectorAll('.life-thread')].some(p=>p.textContent.includes('3 зм в месяц'))`));
  for(let i=0;i<4;i++)await click('#next');
  assert.match(await evaluate(`document.querySelector('#modal[open] h2').textContent`),/Герои отбили деревню/);
  await click('#acknowledge');
  assert.equal(await evaluate(`Fate.localSituation(JSON.parse(localStorage.getItem('faerun-fate-v1')))`),'');
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);
  await screenshot('mobile-river-chronicle.png');
  await click('#help');assert.equal(await evaluate(`document.querySelector('#modal').open`),true);await click('#close-modal');
  await click('#home');await screenshot('mobile-intro.png');
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true,'Intro fits 320px');
  assert.deepEqual(errors,[]);
  const report={passed:true,checks:['automatic life and rare decisions','people and hobbies','save transfer','observer mode','ten settlements','full village-to-city move','letters to family at home','eight guilds and first assignment','six sports and contest limit','six shady deals','sentence, appeal and timed release','credit and repayment','land and ownership/emancipation','adult city venues','captivity, help and ransom','all ten views at 390px and 320px','school restrictions and family labor','family debt and debt bondage','a named friend offer starts a career at 320px','river crisis and expandable years at 320px','tribute and the village rescue at 320px','help'],errors};
  await writeFile(path.join(qa,'browser-result.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  await cdp('Browser.close');
}finally{if(socket?.readyState===1)socket.close();chrome.kill();}
