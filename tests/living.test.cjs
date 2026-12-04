const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/engine.js');
function adult(seed=5571) {const s=E.create({seed,harsh:false,species:'human',origin:'merchant'});while(s.age<16){if(s.pending)E.observeDecision(s);else E.tick(s);}if(s.pending)E.observeDecision(s);s.nextDecisionTurn=9000;s.nextSaga=20000;s.world.nextNews=20000;s.sagas=[];return s;}
function months(s,n) {for(let i=0;i<n;i++){if(s.pending)E.observeDecision(s);assert.equal(E.tick(s),true);}}

test('expanded world includes every requested theme and substantial original content',()=>{
  const expected=['mage-strike','moonless','mithril','trade-silence','dragon','glass-fever','fey-breach','sorcerer-census','sky-citadel','orc-truce','golems','wild-magic','bard-tournament','river-shallows','child-crown','djinn-bazaar','mimics','resurrection','sea-route','summer-snow','thieves-pact','dynasty-wedding','dwarf-exodus','anti-magic','alchemy-open','winged-migration','shadow-rift','coin-reform','black-comet','home-artifacts'];
  assert.ok(E.expansion.arcs.length>=50);assert.equal(new Set(E.expansion.arcs.map(a=>a.id)).size,E.expansion.arcs.length);
  for(const id of expected)assert.ok(E.expansion.arcs.some(a=>a.id===id),id);
  assert.equal(Object.keys(E.expansion.hobbies).length,16);
});

test('every world arc has finite effects, progresses without choices and ends cleanly',()=>{
  for(const a of E.expansion.arcs){
    const s=adult();assert.equal(E.startSaga(s,a.id),true,a.id);
    assert.ok(Object.values(E.worldModifiers(s)).every(Number.isFinite),a.id);
    const initial=s.history.length;
    months(s,a.stages[0].duration);assert.equal(s.sagas.find(x=>x.id===a.id).stage,1);
    months(s,a.stages[1].duration);assert.equal(s.sagas.some(x=>x.id===a.id),false);
    assert.equal(s.pending,null);assert.ok(s.history.slice(initial).some(h=>h.kind==='saga'&&h.title===a.stages[2].title));
    assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
  }
});

test('teleportation strike triples rare goods and delivery, without tripling everyday food',()=>{
  const s=adult();const before=E.budget(s).expense;
  E.startSaga(s,'mage-strike');const m=E.worldModifiers(s);
  assert.equal(m.delivery,3);assert.equal(m.luxury,3);assert.equal(m.food,1);
  assert.equal(E.budget(s).expense,before);
  s.path='adventurer';const expensive=E.budget(s).expense;s.sagas=[];assert.ok(E.budget(s).expense<expensive);
});

test('occupations, healing prices and study respond to different world conditions',()=>{
  const s=adult();s.path='mercenary';const income=E.budget(s).income;
  E.startSaga(s,'mithril');assert.ok(E.budget(s).income>income);
  s.sagas=[];const price=E.actionCost(s,'temple');E.startSaga(s,'alchemy-open');assert.ok(E.actionCost(s,'temple')<price);
  s.sagas=[];E.startSaga(s,'wild-magic');assert.equal(E.worldModifiers(s).magic,.5);
  assert.equal(E.startSaga(s,'dragon'),true);assert.equal(E.startSaga(s,'orchard'),false,'Only two large arcs may overlap');
});

test('peaceful setting filters violent world events and preserves quiet background life',()=>{
  const s=adult();s.dark=false;
  assert.equal(E.startSaga(s,'dragon'),false);assert.equal(E.startSaga(s,'shadow-rift'),false);assert.equal(E.startSaga(s,'public-library'),true);
  assert.ok(E.expansion.arcs.filter(a=>a.quiet).length>=20);
});

test('friends have independent lives, goals, memories and travel',()=>{
  const s=adult();s.hobbies.active=[];
  const before=JSON.stringify(s.people);
  months(s,40);
  assert.notEqual(JSON.stringify(s.people),before);
  assert.ok(s.history.some(h=>h.kind==='person'));
  assert.ok(s.people.some(n=>n.memories.length));
  assert.ok(s.people.some(n=>n.stage>0||n.goalProgress>0));
  assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
});

test('attention builds trust, remembers the interaction and cannot be spammed',()=>{
  const s=adult(),n=s.people.find(n=>n.id==='tavi');n.status='well';n.trait='quiet';s.socialUsed=[];
  const trust=n.trust,money=s.money;
  assert.equal(E.interact(s,n.id,'talk'),true);assert.equal(n.trust,Math.min(100,trust+7));assert.equal(s.money,money);
  assert.equal(E.interact(s,n.id,'gift'),false);assert.ok(n.memories.at(-1).text.includes(n.goal));
  months(s,3);assert.equal(s.socialUsed.includes(n.id),false);
});

test('romance respects family boundaries, trust and an existing relationship',()=>{
  const s=adult();s.socialUsed=[];
  assert.equal(E.interact(s,'parent-a','romance'),false);
  const n=s.people.find(n=>n.id==='tavi');n.place=s.place;n.status='well';n.trait='cautious';n.affection=60;n.trust=49;
  assert.equal(E.interact(s,n.id,'romance'),false);n.trust=55;
  assert.equal(E.interact(s,n.id,'romance'),true);
  assert.equal(s.flags.partner,null);
  const restored=E.importSave(E.exportSave(s));
  assert.equal(restored.pending,'v6-proposal');
  assert.ok(E.event(restored).title.includes(n.name));
  E.choose(restored,2);assert.equal(restored.flags.partner,null);
  E.choose(s,0);assert.equal(s.flags.partner,n.name);assert.ok(!E.household(s).includes(n));
  const other=s.people.find(n=>n.id==='ren');other.affection=70;other.trust=70;
  assert.equal(E.interact(s,'ren','romance'),false);
  assert.equal(E.importSave(E.exportSave(s)).flags.partner,n.name);
  s.socialUsed=[];assert.equal(E.interact(s,n.id,'part'),true);assert.equal(s.flags.partner,null);
});

test('adoption adds an actual child with an age, character and future',()=>{
  const s=adult();s.flags.partner=s.people.find(n=>n.id==='ren').name;s.money=100;s.age=24;s.pending='family';
  assert.equal(E.choose(s,0),true);const child=s.people.find(n=>n.role==='child');
  assert.ok(child);assert.equal(s.age+child.offset,6);assert.ok(child.trait);
  assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
});

test('hobbies grow passively, allow two at a time and preserve learning through a pause',()=>{
  const s=adult();s.hobbies.active=[];s.hobbies.discovered=true;s.hobbies.lastPractice=s.clock;
  assert.equal(E.setHobby(s,'music'),true);assert.equal(E.setHobby(s,'painting'),true);assert.equal(E.setHobby(s,'reading'),false);
  const before=s.hobbies.progress.music+s.hobbies.progress.painting;
  months(s,6);assert.ok(s.hobbies.progress.music+s.hobbies.progress.painting>before);
  const xp=s.hobbies.progress.music;assert.equal(E.setHobby(s,'music'),true);months(s,6);assert.equal(s.hobbies.progress.music,xp);
  assert.equal(E.setHobby(s,'reading'),true);
});

test('hobby milestones produce personal projects and people with a shared interest',()=>{
  const s=adult();s.hobbies.active=['astronomy'];s.hobbies.progress.astronomy=10;s.hobbies.lastPractice=s.clock;
  s.hobbies.clubMet=[];s.hobbies.projects=[];
  months(s,3);assert.ok(s.people.some(n=>n.id==='club-astronomy'&&n.hobby==='astronomy'));
  s.hobbies.progress.astronomy=24;months(s,3);assert.ok(s.hobbies.projects.includes('astronomy:25'));
  assert.ok(s.history.some(h=>h.kind==='hobby'&&h.text.includes('карту сезонного неба')));
});

test('version 0.2 migrates its world queues and biography while gaining new people and hobbies',()=>{
  const s=adult();months(s,1);s.version=2;
  for(const key of ['people','personality','hobbies','socialUsed','sagas','sagaSeen','nextSaga'])delete s[key];
  const history=JSON.stringify(s.history),clock=s.clock,queue=JSON.stringify(s.backgroundQueue),rng=s.rng;
  const loaded=E.importSave(E.exportSave(s));
  assert.equal(loaded.version,11);assert.equal(JSON.stringify(loaded.history),history);assert.equal(JSON.stringify(loaded.backgroundQueue),queue);assert.equal(loaded.clock,clock);assert.equal(loaded.rng,rng);
  assert.equal(loaded.people.length,6);assert.ok(loaded.hobbies.preferred);
});

test('invalid new data is rejected and monthly futures survive a save round-trip',()=>{
  const s=adult();E.startSaga(s,'public-library');E.setHobby(s,s.hobbies.active[0]);E.setHobby(s,'reading');
  const loaded=E.importSave(E.exportSave(s));months(s,30);months(loaded,30);assert.deepEqual(loaded,s);
  for(const change of [s=>s.hobbies.active=['reading','music','painting'],s=>s.people[0].trust=1000,s=>s.sagas=[{id:'unknown',stage:0,due:3,started:0}],s=>s.personality=['unknown','quiet'],s=>s.flags.partner='Nobody']){
    const invalid=JSON.parse(E.exportSave(s));change(invalid);assert.throws(()=>E.importSave(JSON.stringify(invalid)));
  }
});
