const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/engine.js');

function until(s,predicate,limit=260){
  for(let i=0;i<limit&&!predicate(s);i++){
    assert.ok(s.alive);
    assert.ok(s.pending?E.observeDecision(s):E.tick(s),s.pending);
  }
  assert.ok(predicate(s));
}
function adult(options={}){
  const s=E.create({seed:6311,place:'baldur',origin:'merchant',wealth:'wealthy',species:'human',harsh:false,...options});
  s.nextSaga=20000;s.localLife.next=20000;s.localLife.nextCold=20000;s.careerInvites.next=20000;
  until(s,s=>s.pending==='adult');
  E.choose(s,0);
  s.upbringing.debt=0;s.nextDecisionTurn=10000;s.world.nextNews=20000;s.money=340;
  return s;
}
const pick=(s,fn)=>E.choose(s,E.event(s).choices.findIndex(fn));
const childEvent=(s,age)=>s.pending==='v12-child-milestone'&&s.parenthood.pendingChild.age===age;

test('a partner initiates a family discussion and a saved plan produces a named newborn',()=>{
  const s=adult();
  s.age=22;s.clock=264;
  const n=s.people.find(n=>n.id==='ren');
  Object.assign(n,{met:true,alive:true,status:'well',place:s.place,trust:72,affection:80,sex:s.sex==='female'?'male':'female'});
  s.flags.partner=n.name;s.relationship.sharedHome=true;
  until(s,s=>E.isFamilyTalk(s.pending));
  assert.ok(E.event(s).title.includes(n.name));
  assert.ok(pick(s,o=>o.plan==='birth'));
  const restored=E.importSave(E.exportSave(s));
  assert.equal(restored.parenthood.plan.partner,n.id);
  assert.equal(restored.parenthood.plan.due,restored.clock+9);
  assert.equal(E.children(restored).length,0);
  until(restored,s=>E.children(s).length===1);
  const child=E.children(restored)[0];
  assert.ok(E.household(restored).includes(child));
  assert.ok(restored.history.some(h=>h.title.includes(child.name)));
  until(restored,s=>childEvent(s,1));
  assert.ok(pick(restored,o=>o.bond===6));
  assert.ok(child.trust>=61);
});

test('adoption, school, hobbies, a first job and an independent home belong to the same child',()=>{
  const s=adult({place:'millbrook'});
  until(s,s=>s.age>=18);
  if(s.pending)E.observeDecision(s);
  assert.ok(E.requestFamily(s));
  assert.ok(pick(s,o=>o.plan==='adoption'));
  until(s,s=>E.children(s).length===1);
  let child=E.children(s)[0];
  assert.equal(s.age+child.offset,4);
  const before=E.budget(s).expense;
  until(s,s=>childEvent(s,6));
  assert.ok(pick(s,o=>o.school==='temple'));
  assert.match(child.job,/при храме/);
  assert.equal(E.budget(s).expense,before+2);
  const restored=E.importSave(E.exportSave(s));
  child=E.children(restored)[0];
  until(restored,s=>childEvent(s,11));
  assert.ok(E.choose(restored,1));
  until(restored,s=>childEvent(s,16));
  assert.ok(E.choose(restored,1));
  assert.equal(child.job,'Помощник писаря');
  until(restored,s=>childEvent(s,19));
  assert.ok(E.choose(restored,1));
  assert.equal(child.place,'waterdeep');
  assert.ok(!E.household(restored).includes(child));
  assert.ok(restored.parenthood.children[child.id].independent);
  assert.doesNotThrow(()=>E.importSave(E.exportSave(restored)));
});

test('the mage strike hits a real order and the chosen delivery affects the settlement',()=>{
  const s=adult();
  s.skills.letters=40;
  assert.ok(E.startCareer(s,'trader'));
  s.careers.records.trader.step=1;s.careers.records.trader.route='steady';s.careers.records.trader.next=20000;
  const before=E.careerFinances(s).income;
  assert.ok(E.startSaga(s,'mage-strike'));
  assert.equal(s.strike.role,'order');
  assert.ok(E.careerFinances(s).income<before);
  until(s,s=>E.isStrikeEvent(s.pending));
  const restored=E.importSave(E.exportSave(s));
  assert.deepEqual(restored.strike,s.strike);
  const money=s.money;
  assert.ok(pick(s,o=>o.route==='caravan'));
  assert.equal(s.money,money-6);
  until(s,s=>s.strike===null);
  const payment=s.history.find(h=>h.title==='Расчёт за задержанный заказ');
  assert.ok(payment.changes.some(ch=>ch.key==='money'&&ch.value===10));
});

test('the same strike slows an apprentice, but deprives a poor family of income',()=>{
  const study=adult(),poor=adult({origin:'poor',wealth:'destitute'});
  assert.ok(E.setFocus(study,'magic'));
  assert.ok(E.startSaga(study,'mage-strike'));
  assert.equal(study.strike.role,'study');
  until(study,s=>E.isStrikeEvent(s.pending));
  const lower=E.worldModifiers(study).magic;
  assert.ok(pick(study,o=>o.route==='materials'));
  assert.ok(E.worldModifiers(study).magic>lower);

  poor.upbringing.reserve=2;poor.upbringing.debt=0;
  const parent=poor.people.find(n=>n.id==='parent-b'),job=parent.job;
  assert.ok(E.startSaga(poor,'mage-strike'));
  assert.equal(poor.strike.role,'family');
  assert.equal(poor.upbringing.reserve,0);
  assert.equal(poor.upbringing.debt,6);
  assert.notEqual(parent.job,job);
  until(poor,s=>E.isStrikeEvent(s.pending));
  assert.ok(pick(poor,o=>o.route==='pay'));
  assert.equal(poor.upbringing.debt,0);
  until(poor,s=>s.strike===null);
  assert.equal(parent.job,job);
});

test('a strike in the departure year postpones the childhood friend’s trip',()=>{
  const s=adult({place:'millbrook'});
  const friend=s.people.find(n=>n.id==='tavi');
  friend.place=s.place;
  s.river={home:'millbrook',target:'waterdeep',age:12,moved:false,route:'school',offerUntil:0,dues:0,hired:false};
  assert.ok(E.startSaga(s,'mage-strike'));
  assert.ok(E.tick(s));
  assert.ok(s.strike.delayed);
  while(s.sagas.some(a=>a.id==='mage-strike')){
    assert.equal(friend.place,s.place);
    assert.ok(s.pending?E.observeDecision(s):E.tick(s));
  }
  until(s,s=>s.river.moved);
  assert.equal(friend.place,'waterdeep');
});
