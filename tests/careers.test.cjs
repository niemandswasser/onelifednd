const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/engine.js');
const {hooks}=require('../dist/career-invitations.js');

function adult(options={}){
  const s=E.create({seed:6311,species:'human',origin:'merchant',wealth:'wealthy',place:'baldur',harsh:false,...options});
  s.careerInvites.next=20000;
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
function invitationSlot(s,id){
  s.careerInvites.offered=Object.fromEntries(E.careerContent.filter(item=>item.id!==id).map(item=>[item.id,0]));
  s.careerInvites.next=s.clock;
  s.nextDecisionTurn=s.turn;
  s.scheduled=[];
  assert.equal(E.advance(s),true);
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

test('all careers can enter the chronicle and declining preserves manual access',()=>{
  const titles=new Set();
  for(const career of E.careerContent){
    const s=adult();
    const guild=hooks[career.id].guilds[0];
    Object.assign(s.guilds[guild],{joined:true,place:s.place,next:20000});
    invitationSlot(s,career.id);
    assert.ok(E.isCareerInvitation(s.pending),career.id);
    const event=E.event(s);
    assert.ok(event.choices[0].label.includes(career.name));
    titles.add(event.title);
    const money=s.money;
    assert.equal(E.choose(s,1),true);
    assert.equal(s.money,money);
    assert.equal(E.activeCareer(s),null);
    assert.equal(E.startCareer(s,career.id),true,career.id);
  }
  assert.equal(titles.size,E.careerContent.length);
});

test('a local friend can recommend a career and the saved offer charges its price once',()=>{
  const s=adult();
  const friend=s.people.find(person=>person.id==='tavi');
  Object.assign(friend,{alive:true,met:true,place:s.place,status:'well',trust:65,hobby:'gardening'});
  invitationSlot(s,'apiary');
  assert.equal(s.careerInvites.pending.source,'friend');
  assert.ok(E.event(s).text.includes(friend.name));
  const restore=E.importSave(E.exportSave(s));
  assert.deepEqual(E.event(restore),E.event(s));
  assert.deepEqual(restore.careerInvites,s.careerInvites);
  const fee=E.event(restore).choices[0].cost;
  const fullPrice=E.careerContent.find(career=>career.id==='apiary').fee;
  assert.ok(fee<fullPrice);
  assert.equal(E.choose(restore,0),true);
  assert.equal(restore.careers.active,'apiary');
  assert.equal(restore.money,s.money-fee);
  assert.equal(E.choose(restore,0),false);
  assert.equal(restore.money,s.money-fee);
  const memories=restore.people.find(person=>person.id===friend.id).memories;
  assert.ok(memories.at(-1).text.includes(E.careerContent.find(career=>career.id==='apiary').name));
  assert.equal(nextChapter(restore).title,E.careerContent.find(career=>career.id==='apiary').phases[0].title);
});

test('guild, world, hobby and work opportunities reflect their source',()=>{
  for(const [id,source,detail,prepare] of [
    ['theatre','guild','bards',s=>{assert.equal(E.joinGuild(s,'bards'),true);s.guilds.bards.next=20000;}],
    ['tomb','world','river-shallows',s=>{assert.equal(E.startSaga(s,'river-shallows'),true);}],
    ['apiary','hobby','gardening',s=>{s.hobbies.active=['gardening'];s.hobbies.progress.gardening=20;}],
    ['trader','work','clerk',s=>{s.path='clerk';}]
  ]){
    const s=adult();
    for(const person of s.people)if(person.role==='friend'||person.role==='mentor')person.trust=0;
    prepare(s);
    invitationSlot(s,id);
    assert.equal(s.careerInvites.pending?.source,source,id);
    assert.equal(s.careerInvites.pending.detail,detail);
    assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
  }
});

test('offers are spaced at least four years apart and respect ongoing careers and eligibility',()=>{
  const s=adult();
  invitationSlot(s,'apiary');
  assert.equal(E.choose(s,1),true);
  const first=s.clock;
  assert.ok(s.careerInvites.next>=first+48 && s.careerInvites.next<=first+72);
  s.careerInvites.offered={apiary:first};
  for(let season=0;season<15;season++){
    s.nextDecisionTurn=s.turn;
    E.advance(s);
    assert.equal(E.isCareerInvitation(s.pending),false);
    if(s.pending)E.choose(s,E.event(s).choices.findIndex(choice=>!E.choiceLock(s,choice)&&!choice.check));
    assert.equal(s.pending,null);
  }
  assert.equal(E.startCareer(s,'tavern'),true);
  invitationSlot(s,'apiary');
  assert.equal(E.isCareerInvitation(s.pending),false);
  for(const [id,options,edit] of [
    ['pirate',{place:'pinehollow'},()=>{}],
    ['lich',{dark:false},()=>{}],
    ['usurper',{},state=>{state.age=17;}],
    ['tower',{},state=>{state.money=0;state.path='common';}]
  ]){
    const blocked=adult(options);
    edit(blocked);
    invitationSlot(blocked,id);
    assert.equal(E.isCareerInvitation(blocked.pending),false,id);
  }
});

test('offers need relevant experience and the strongest match is independent of the random seed',()=>{
  const s=adult();
  s.path='noble';
  invitationSlot(s,'apiary');
  assert.equal(E.isCareerInvitation(s.pending),false);
  for(const rng of [12,9901]){
    const candidate=adult();
    candidate.rng=rng;
    candidate.path='farmer';
    candidate.hobbies.active=['gardening'];
    candidate.hobbies.progress.gardening=20;
    candidate.careerInvites.next=candidate.clock;
    candidate.nextDecisionTurn=candidate.turn;
    E.advance(candidate);
    assert.equal(candidate.careerInvites.pending?.id,'apiary');
    assert.equal(candidate.careerInvites.pending?.source,'hobby');
  }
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
  assert.equal(migrated.version,12);
  assert.equal(E.activeCareer(migrated),null);
  assert.equal(migrated.money,old.money);
  assert.deepEqual(migrated.people,old.people);
});
