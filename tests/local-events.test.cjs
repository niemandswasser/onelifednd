const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/engine.js');
const N=require('../dist/local-events.js');

function until(s,ready,limit=120){
  for(let i=0;i<limit&&!ready(s);i++){
    assert.ok(s.alive);
    assert.equal(s.pending?E.observeDecision(s):E.tick(s),true);
  }
  assert.ok(ready(s));
}
function person(seed=1,place='willowford',options={}){
  return E.create({seed,place,origin:'merchant',wealth:'wealthy',species:'human',harsh:false,...options});
}
function crisis(expected,seed=12,place='willowford'){
  const s=person(seed,place);
  s.localLife.nextCold=20000;
  until(s,s=>s.pending==='v11-local-crisis');
  assert.equal(s.localLife.active.id,expected);
  s.nextDecisionTurn=10000;
  return s;
}

test('a village pays tribute until heroes arrive, with no repeat bill after liberation or reload',()=>{
  const s=crisis('raid');
  assert.match(E.event(s).title,/данью/);
  const restored=E.importSave(E.exportSave(s));
  assert.deepEqual(E.event(restored),E.event(s));
  assert.equal(E.choose(restored,0),true);
  const bills=s=>s.history.filter(h=>h.title==='Сбор дани');
  until(restored,s=>s.localLife.active?.phase===1);
  assert.equal(bills(restored).length,1);
  assert.match(E.localSituation(restored),/3 зм в месяц/);
  const mid=E.importSave(E.exportSave(restored));
  until(mid,s=>!s.localLife.active);
  assert.equal(bills(mid).length,4);
  assert.ok(bills(mid).every(h=>h.changes.some(c=>c.key==='money'&&c.value===-3)));
  assert.ok(mid.history.some(h=>h.title==='Герои отбили деревню'));
  assert.ok(mid.localLife.next>=mid.clock+36);
  for(let i=0;i<8;i++){if(mid.pending)E.observeDecision(mid);else E.tick(mid);}
  assert.equal(bills(mid).length,4);
});

test('successful resistance averts tribute and a messenger shortens the occupation',()=>{
  const original=crisis('raid');
  const resist=E.event(original).choices.findIndex(o=>o.stance==='resist');
  original.rng=Array.from({length:6000},(_,i)=>i).find(i=>((Math.imul(i,1664525)+1013904223)>>>0)>=.95*2**32);
  const aid=E.importSave(E.exportSave(original));
  assert.equal(E.choose(original,resist),true);
  assert.equal(original.resolution.check.passed,true);
  until(original,s=>s.localLife.active?.phase===1);
  const normalEnd=original.localLife.active.due;
  assert.equal(E.choose(aid,1),true);
  until(aid,s=>s.localLife.active?.phase===1);
  assert.ok(aid.localLife.active.due<normalEnd);
  until(original,s=>!s.localLife.active);
  assert.ok(original.history.some(h=>h.title==='Деревня отказалась платить'));
  assert.ok(!original.history.some(h=>h.title==='Сбор дани'));
  assert.ok(original.history.some(h=>h.title==='Герои расчистили тракт'));
});

test('a siege closes travel in both directions and the gates reopen after relief',()=>{
  const s=crisis('siege',2,'waterdeep');
  assert.equal(E.choose(s,2),true);
  until(s,s=>s.localLife.active?.phase===1);
  assert.match(E.moveLock(s,'baldur'),/осады/);
  const away=E.importSave(E.exportSave(s));
  away.place='baldur';
  assert.match(E.moveLock(away,'waterdeep'),/осады/);
  assert.equal(E.localSituation(away),'');
  until(s,s=>!s.localLife.active);
  if(s.pending)E.observeDecision(s);
  assert.equal(E.moveLock(s,'baldur'),'');
  assert.ok(s.history.some(h=>h.title==='Ворота снова открыты'));
});

test('a drought harms a household without food and storing grain protects it',()=>{
  const poor=crisis('drought',1),prepared=E.importSave(E.exportSave(poor));
  for(const s of [poor,prepared]){
    s.sagas=[];
    s.nextSaga=20000;
    s.money=8;
    s.path='farmer';
    s.health=75;
  }
  assert.equal(E.choose(poor,2),true);
  assert.equal(E.choose(prepared,0),true);
  poor.money=0;
  until(poor,s=>s.localLife.active?.phase===1);
  until(prepared,s=>s.localLife.active?.phase===1);
  if(poor.month===2)until(poor,s=>s.month===0);
  if(prepared.month===2)until(prepared,s=>s.month===0);
  poor.money=0;
  const health=poor.health;
  E.tick(poor);
  assert.ok(poor.health<health);
  assert.ok(E.worldModifiers(poor).food>E.worldModifiers(prepared).food);
  assert.ok(E.worldModifiers(poor).farmer<1);
  assert.ok(poor.history.some(h=>h.title==='Не хватает еды из-за засухи'));
  assert.ok(!prepared.history.some(h=>h.title==='Не хватает еды из-за засухи'));
});

test('a local epidemic impacts jobs and treatment, and a cold has a natural recovery',()=>{
  const s=crisis('epidemic',3);
  s.nextSaga=20000;
  s.sagas=[];
  assert.equal(E.choose(s,0),true);
  const usual=E.actionCost(s,'temple');
  until(s,s=>s.localLife.active?.phase===1);
  assert.ok(E.actionCost(s,'temple')>usual);
  assert.ok(E.worldModifiers(s).common<.8);
  until(s,s=>!s.localLife.active);
  assert.equal(E.actionCost(s,'temple'),usual);
  s.localLife.next=20000;
  s.localLife.nextCold=s.clock;
  until(s,s=>s.conditions.includes('cold'),170);
  const saved=E.importSave(E.exportSave(s));
  const recovery=saved.localLife.illUntil.cold;
  assert.ok(recovery>saved.clock);
  until(saved,s=>s.clock>=recovery);
  assert.ok(!saved.conditions.includes('cold'));
  assert.equal(saved.localLife.illUntil.cold,0);
  assert.ok(saved.history.some(h=>h.title==='Простуда прошла'));
});

test('hunting and shop events match the character’s setting and the calm setting filters raids and sieges',()=>{
  const rural=person(1,'willowford',{dark:false}),city=person(1,'waterdeep',{dark:false});
  for(const s of [rural,city])until(s,s=>s.pending==='v11-local-crisis');
  assert.ok(['epidemic','drought'].includes(rural.localLife.active.id));
  assert.ok(['epidemic','drought'].includes(city.localLife.active.id));
  for(const s of [rural,city])s.path='common';
  const ids=s=>N.opportunities(s,{place:E.place}).map(e=>e.id);
  assert.equal(ids(rural).length,6);
  assert.equal(ids(city).length,3);
  assert.ok(ids(city).every(id=>id.startsWith('v11-shop')));
  city.pending='v11-shop-credit';
  assert.equal(E.choose(city,1),true);
  assert.match(city.history.at(-1).title,/в долг/);
});
