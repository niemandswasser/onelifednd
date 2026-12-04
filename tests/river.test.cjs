const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/engine.js');

function until(s,ready){
  for(let turn=0;turn<150&&!ready(s);turn++){
    assert.ok(s.alive);
    assert.equal(s.pending?E.observeDecision(s):E.tick(s),true);
  }
  assert.ok(ready(s));
}
function river(wealth){
  const s=E.create({seed:2,wealth,origin:'farm',place:'millbrook',species:'human',harsh:false});
  until(s,s=>E.isLifeThread(s.pending));
  assert.equal(s.age,11);
  return s;
}

test('a world event takes away a parent’s wages and leads to a different offer for poor and wealthy families',()=>{
  const poor=river('destitute'),rich=river('wealthy');
  const mother=poor.people.find(person=>person.id==='parent-a');
  assert.match(mother.job,/закрытия пристани/);
  assert.ok(poor.history.some(entry=>entry.kind==='saga'&&entry.title==='Обмелела торговая река'));
  assert.ok(poor.history.some(entry=>entry.title==='Пристань осталась без работы'&&entry.text.includes(mother.name)));
  assert.equal(E.event(poor).choices.length,2);
  assert.equal(E.event(rich).choices.length,3);
  const restored=E.importSave(E.exportSave(poor));
  assert.deepEqual(E.event(restored),E.event(poor));
  assert.equal(E.choose(restored,0),true);
  assert.equal(restored.education,'work');
  assert.match(E.enrollmentLock(restored),/до 13 лет/i);
  assert.equal(E.requestEnrollment(restored),false);
  until(restored,s=>s.pending==='v10-river-return');
  assert.match(E.event(restored).title,/учиться/);
  const lessons=E.event(restored).choices.findIndex(option=>option.education==='workshop');
  assert.equal(E.choose(restored,lessons),true);
  assert.equal(restored.education,'workshop');
});

test('a childhood friend can arrange a real path from the village to a job in town',()=>{
  const s=river('destitute');
  assert.equal(E.choose(s,1),true);
  assert.equal(s.education,'grant');
  assert.equal(E.setFocus(s,'study'),true);
  until(s,s=>s.pending==='adult');
  const friend=s.people.find(person=>person.id==='tavi');
  assert.equal(friend.place,'waterdeep');
  assert.ok(s.history.some(entry=>entry.title===`${friend.name} уезжает в город`));
  const letter=E.event(s).choices.findIndex(option=>option.riverJob);
  assert.ok(E.event(s).text.includes(friend.name));
  assert.equal(E.choiceLock(s,E.event(s).choices[letter]),'');
  assert.equal(E.choose(s,letter),true);
  assert.equal(s.pending,'v4-road-plan');
  assert.equal(s.roads.journey.target,'waterdeep');
  const restored=E.importSave(E.exportSave(s));
  assert.equal(restored.river.offerUntil,restored.clock+24);
  assert.equal(E.choose(restored,restored.money>=restored.roads.journey.fee?0:1),true);
  until(restored,s=>s.pending==='v4-road-home');
  assert.equal(E.choose(restored,2),true);
  until(restored,s=>s.pending==='v4-road-work');
  const apply=E.event(restored).choices.findIndex(option=>option.riverJob);
  assert.ok(apply>=0);
  assert.equal(E.choose(restored,apply),true);
  assert.equal(restored.path,'clerk');
  assert.equal(restored.river.hired,true);
  assert.equal(restored.river.offerUntil,0);
  assert.equal(restored.roads.arrival,null);
});

test('the wealthy household’s advance is recovered over four adult seasons',()=>{
  const s=river('wealthy');
  const reserve=s.upbringing.reserve;
  assert.equal(E.choose(s,2),true);
  assert.equal(s.upbringing.reserve,reserve+12);
  assert.equal(s.river.dues,4);
  until(s,s=>s.pending==='adult');
  assert.equal(E.choose(s,0),true);
  assert.equal(s.river.dues,4);
  for(let i=4;i>0;i--){
    const restored=E.importSave(E.exportSave(s));
    restored.river.dues=0;
    assert.equal(E.budget(s).expense,E.budget(restored).expense+4);
    assert.equal(E.advance(s),true);
    assert.equal(s.river.dues,i-1);
    if(s.pending)assert.equal(E.observeDecision(s),true);
  }
  assert.equal(s.history.filter(entry=>entry.title==='Расчёт за уроки').length,1);
});

test('passive routines and repeatable practice stop well below mastery',()=>{
  const s=E.create({seed:841,place:'baldur',origin:'merchant',wealth:'wealthy',harsh:false});
  until(s,s=>s.pending==='adult');
  assert.equal(E.choose(s,0),true);
  s.nextDecisionTurn=10000;
  s.careerInvites.next=20000;
  s.skills.craft=28;
  s.skills.arcana=74;
  assert.equal(E.advance(s),true);
  assert.equal(s.skills.craft,28);
  assert.equal(E.setFocus(s,'magic'),true);
  assert.equal(E.practiceGain(s),1);
  assert.equal(E.practice(s),true);
  assert.equal(s.skills.arcana,75);
  assert.match(E.practiceLock(s),/новые испытания/);
});
