const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/engine.js');

function life(wealth,overrides={}){
  return E.create({seed:321,wealth,origin:'poor',place:'baldur',species:'human',...overrides});
}
function grow(s,age){
  while(s.age<age){
    if(s.pending)assert.equal(E.observeDecision(s),true);
    else assert.equal(E.tick(s),true);
  }
}
const choice=(s,label)=>E.event(s).choices.find(option=>option.label.includes(label));
const select=(s,label)=>E.choose(s,E.event(s).choices.findIndex(option=>option.label.includes(label)));
function firstJob(s){
  grow(s,16);
  assert.equal(s.pending,'adult');
  assert.equal(E.choose(s,0),true);
}

test('family means vary independently of occupation and gate school in a poor start',()=>{
  assert.equal(E.wealthTiers.length,8);
  const poor=life('destitute'),rich=life('elite');
  assert.equal(poor.origin,rich.origin);
  grow(poor,7);grow(rich,7);
  assert.match(E.choiceLock(poor,choice(poor,'Школа при храме')),/семейный запас/);
  assert.equal(E.choiceLock(rich,choice(rich,'Школа при храме')),'');
  assert.equal(E.choiceLock(poor,choice(poor,'Помогать семье')),'');
  assert.ok(poor.upbringing.reserve<rich.upbringing.reserve);
  assert.ok(poor.money<rich.money);
});

test('poverty can interrupt paid education and literacy can reopen a free route',()=>{
  const s=life('destitute');
  grow(s,7);
  s.upbringing.reserve=10;s.upbringing.debt=0;
  assert.equal(E.choose(s,0),true);
  s.upbringing.reserve=0;
  assert.equal(E.tick(s),true);
  assert.equal(s.education,'work');
  assert.ok(s.history.some(entry=>entry.title==='Пришлось прервать учёбу'));
  s.skills.letters=12;
  assert.equal(E.requestEnrollment(s),true);
  const grant=choice(s,'Бесплатное место');
  assert.equal(E.tuition(s,'grant'),0);
  assert.equal(E.choiceLock(s,grant),'');
  assert.equal(select(s,grant.label),true);
  assert.equal(s.education,'grant');
  assert.equal(E.requestEnrollment(s),false);
  assert.equal(E.importSave(E.exportSave(s)).education,'grant');
});

test('nobility gets a named recommendation even if the family has little money',()=>{
  const s=life('poor',{origin:'noble'});
  grow(s,16);
  const contact=s.people.find(n=>n.id==='family-contact');
  assert.ok(contact);
  const offer=choice(s,contact.name);
  assert.equal(offer.setPath,'noble');
  assert.equal(select(s,offer.label),true);
  assert.equal(s.path,'noble');
  assert.ok(s.history.some(entry=>entry.text.includes(contact.name)));
});

test('the most vulnerable start on day wages, while qualifications can change the first job',()=>{
  const poor=life('destitute');
  grow(poor,16);
  poor.skills.craft=7;poor.skills.letters=7;poor.education='work';
  assert.match(E.choiceLock(poor,choice(poor,'писарем')),/22/);
  assert.match(E.event(poor).choices[0].label,/подённую/);
  E.choose(poor,0);
  assert.equal(E.job(poor),'Подённая работа');
  const seasonal=E.budget(poor).income;
  poor.turn=poor.upbringing.firstJob.until;
  assert.ok(E.budget(poor).income>seasonal);
});

test('the family debt crisis can lead to adult debt bondage and has other exits',()=>{
  const s=life('destitute');
  firstJob(s);
  s.age=18;s.clock=216;s.season=0;s.month=2;
  s.upbringing.debt=24;s.upbringing.pressedUntil=0;s.money=2;s.support=50;
  s.nextDecisionTurn=1000;
  assert.equal(E.tick(s),true);
  assert.equal(s.pending,'v7-family-creditor');
  const alternative=E.importSave(E.exportSave(s));
  E.choose(alternative,1);
  assert.equal(alternative.upbringing.debt,17);
  assert.equal(E.bound(alternative),false);
  const bond=choice(s,'кабальный договор');
  assert.equal(select(s,bond.label),true);
  assert.equal(s.upbringing.debt,0);
  assert.equal(s.economy.captivity.price,24);
  assert.equal(E.bound(s),true);
  s.money=24;
  assert.equal(E.captiveAction(s,'pay'),true);
  assert.equal(E.bound(s),false);
  assert.equal(s.money,0);
});

test('a dangerous road exposes an unsupported traveler to capture before arrival',()=>{
  const poor=life('destitute',{place:'pinehollow'}),safe=life('elite',{place:'pinehollow'});
  for(const s of [poor,safe]){
    firstJob(s);
    s.age=18;s.clock=216;s.month=0;s.money=s===poor?20:100;s.upbringing.debt=25;
    s.world.road='damaged';
    assert.equal(E.requestMove(s,'neverwinter'),true);
    assert.equal(E.choose(s,0),true);
    s.rng=2100;
    assert.equal(E.tick(s),true);
  }
  assert.equal(poor.economy.captivity.kind,'captured');
  assert.equal(poor.place,'pinehollow');
  assert.equal(E.bound(safe),false);
  assert.equal(safe.place,'neverwinter');
});

test('a version 0.6 save keeps personal funds, school, names and the random stream',()=>{
  const s=life('affluent',{origin:'artisan'});
  grow(s,7);assert.equal(E.choose(s,0),true);
  s.version=6;
  delete s.upbringing;
  const loaded=E.importSave(E.exportSave(s));
  assert.equal(E.familyTier(loaded).id,'middle');
  assert.equal(loaded.education,'school');
  assert.equal(loaded.money,s.money);
  assert.equal(loaded.rng,s.rng);
  assert.deepEqual(loaded.people,s.people);
});
