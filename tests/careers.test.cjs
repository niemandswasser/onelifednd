const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/engine.js');

function adult(options={}){
  const s=E.create({seed:6311,species:'human',origin:'merchant',wealth:'wealthy',place:'baldur',harsh:false,...options});
  while(s.age<18){
    if(s.pending)E.observeDecision(s);else E.tick(s);
  }
  if(s.pending)E.observeDecision(s);
  s.skills={craft:45,combat:45,letters:45,arcana:45,society:45};
  s.money=900;s.debt=0;s.nextSaga=20000;s.world.nextNews=20000;s.nextDecisionTurn=10000;
  s.sagas=[];s.upbringing.debt=0;
  return s;
}
function nextChapter(s){
  for(let i=0;i<80;i++){
    if(E.isCareerEvent(s.pending))return E.event(s);
    if(s.pending==='v4-law-verdict')assert.equal(E.choose(s,0),true);
    else if(s.pending)assert.equal(E.observeDecision(s),true);
    else assert.equal(E.tick(s),true);
  }
  assert.fail('The next career chapter never appeared');
}
function rollWith(first,second=()=>true){
  function roll(seed){return (Math.imul(seed,1664525)+1013904223)>>>0;}
  return Array.from({length:16000},(_,seed)=>seed).find(seed=>first(roll(seed)/2**32)&&second(roll(roll(seed))/2**32));
}

test('all twenty requested branches and four peaceful careers can reach an ending',()=>{
  assert.deepEqual(Object.fromEntries(Object.keys(E.careerGroups).map(id=>[id,E.careerContent.filter(item=>item.group===id).length])),
    {underworld:6,occult:6,fortune:4,enterprise:4,craft:4});
  for(const career of E.careerContent){
    const s=adult();
    assert.equal(E.startCareer(s,career.id),true,career.name);
    assert.equal(s.money,900-career.fee);
    assert.equal(E.careerFinances(s).income,0);
    for(let i=0;i<4;i++){
      const event=nextChapter(s);
      assert.equal(event.title,career.phases[i].title);
      assert.equal(event.choices.length,3);
      assert.equal(E.choose(s,0),true);
      assert.equal(E.activeCareer(s).progress.step,i+1);
    }
    const project=E.activeCareer(s);
    assert.equal(E.careerName(project.definition,project.progress),career.endings[0]);
    assert.ok(E.careerFinances(s).income>E.careerFinances(s).expense);
    assert.ok(s.history.some(entry=>entry.title==='Наследие вашего дела'));
    assert.ok(s.people.some(person=>person.id===`career-${career.id}`));
    assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
  }
});

test('risky chapters can fail, retry later and lead to a court case',()=>{
  const s=adult();
  E.startCareer(s,'assassins');
  const title=nextChapter(s).title;
  s.rng=rollWith(first=>first<.05,second=>second>.6);
  E.choose(s,1);
  assert.equal(E.activeCareer(s).progress.step,0);
  assert.match(s.resolution.text,/сорвался/);
  assert.equal(s.justice.heat,24);
  assert.equal(nextChapter(s).title,title);
  s.rng=rollWith(first=>first>=.95,second=>second<.05);
  E.choose(s,1);
  assert.equal(E.activeCareer(s).progress.step,1);
  assert.match(s.justice.case.name,/ассасинов/);
  E.tick(s);
  assert.equal(s.pending,'v4-law-verdict');
  assert.equal(E.choose(s,1),true);
  assert.equal(E.inPrison(s),true);
  assert.deepEqual(E.careerFinances(s),{income:0,expense:0,time:0});
});

test('an occult career can reach a distinct risky ending with its own effects',()=>{
  const s=adult();
  E.startCareer(s,'lich');
  for(let i=0;i<4;i++){
    nextChapter(s);
    s.rng=rollWith(first=>first>=.95,second=>second>.9);
    assert.equal(E.choose(s,1),true);
  }
  const {definition,progress}=E.activeCareer(s);
  assert.equal(E.careerName(definition,progress),definition.endings[1]);
  assert.ok(s.history.some(entry=>entry.title==='Опорный артефакт склепа'&&entry.changes.some(change=>change.key==='arcana')));
});

test('the first investment, location, guild discount and mature themes have actual gates',()=>{
  const s=adult({place:'pinehollow'});
  assert.match(E.careerLock(s,'pirate'),/порт/);
  assert.match(E.careerLock(s,'night-house'),/город/);
  assert.equal(E.careerLock(s,'apiary'),'');
  assert.equal(E.startCareer(s,'not-a-career'),false);
  s.skills.letters=10;
  assert.match(E.careerLock(s,'courier'),/13/);
  s.guilds.rangers.joined=true;
  assert.equal(E.careerLock(s,'courier'),'');
  s.money=0;
  assert.match(E.careerLock(s,'courier'),/8 зм/);
  const calm=adult({dark:false});
  assert.match(E.careerLock(calm,'lich'),/тяжёлые события/);
  assert.equal(E.startCareer(calm,'apiary'),true);
});

test('a career pauses across a move, can be resumed and does not charge a second entrance fee',()=>{
  const s=adult();
  E.startCareer(s,'tavern');
  nextChapter(s);
  E.choose(s,0);
  const active=E.activeCareer(s);
  assert.equal(active.progress.step,1);
  assert.equal(E.pauseCareer(s),true);
  assert.equal(E.careerFinances(s).expense,0);
  s.turn++;
  s.place='waterdeep';
  assert.match(E.careerLock(s,'tavern'),/Врата Балдура/);
  s.place='baldur';
  const money=s.money;
  assert.equal(E.startCareer(s,'tavern'),true);
  assert.equal(s.money,money);
  assert.equal(E.activeCareer(s).progress.step,1);
});

test('saving a pending chapter restores the choice and migrating v0.7 preserves the life',()=>{
  const s=adult();
  E.startCareer(s,'tavern');
  const pending=nextChapter(s);
  const restored=E.importSave(E.exportSave(s));
  assert.equal(E.event(restored).title,pending.title);
  assert.equal(E.choose(restored,0),true);
  assert.equal(E.activeCareer(restored).progress.step,1);
  s.careers.records.tavern.place='unknown';
  assert.throws(()=>E.importSave(E.exportSave(s)));
  const old=adult();old.version=7;delete old.careers;
  const migrated=E.importSave(E.exportSave(old));
  assert.equal(migrated.version,8);
  assert.equal(E.activeCareer(migrated),null);
  assert.equal(migrated.money,old.money);
  assert.deepEqual(migrated.people,old.people);
});
