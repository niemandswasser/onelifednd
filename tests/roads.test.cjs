const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/engine.js');
function adult(place='neverwinter',seed=337){const s=E.create({seed,place,harsh:false,species:'human',origin:'merchant'});while(s.age<16){if(s.pending)E.observeDecision(s);else E.tick(s);}if(s.pending)E.observeDecision(s);s.money=300;s.nextDecisionTurn=9000;s.nextSaga=20000;s.world.nextNews=20000;s.sagas=[];return s;}
function months(s,n){for(let i=0;i<n;i++){assert.equal(s.pending,null);assert.equal(E.tick(s),true);}}
function finishArrival(s){assert.equal(s.pending,'v4-road-home');E.choose(s,1);months(s,2);assert.equal(s.pending,'v4-road-work');E.choose(s,1);assert.equal(s.roads.arrival,null);}

test('observation follows a requested journey with paid or working passage',()=>{
  for(const money of [300,0]){const s=adult('pinehollow');s.money=money;s.skills.craft=15;E.requestMove(s,'neverwinter');assert.equal(E.observeDecision(s),true);assert.equal(E.travelling(s),true);assert.equal(s.roads.journey.working,money===0);}
  const s=adult('pinehollow');s.money=0;s.skills.craft=0;E.requestMove(s,'neverwinter');E.observeDecision(s);assert.equal(s.roads.journey,null);
});

test('six villages have distinct scenes and a real place in birth selection',()=>{
  assert.equal(E.ventures.villages.length,6);assert.equal(E.content.places.length,10);
  for(const p of E.ventures.villages){const s=E.create({seed:11,place:p.id});assert.equal(E.place(s).type,'village');assert.equal(s.roads.birthPlace,p.id);assert.ok(s.history.some(h=>h.title==='Деревня за порогом'));months(s,4);assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));}
  const places=new Set(Array.from({length:400},(_,i)=>E.create({seed:Math.imul(i+1,2654435761)>>>0}).place));
  assert.equal(places.size,10);
});

test('village living is cheaper and rewards farming over city service',()=>{
  const city=adult('neverwinter'),village=E.importSave(E.exportSave(city));village.place='pinehollow';village.world.place='pinehollow';
  assert.ok(E.budget(village).expense<E.budget(city).expense);
  city.path=village.path='farmer';assert.ok(E.budget(village).income>E.budget(city).income);
  city.path=village.path='clerk';assert.ok(E.budget(village).income<E.budget(city).income);
});

test('moving is a saved branch with travel, housing and settling into work',()=>{
  const s=adult('pinehollow');const home=s.place,money=s.money,fee=E.route(s,'neverwinter').fee;
  assert.equal(E.requestMove(s,'neverwinter'),true);assert.equal(s.place,home);assert.equal(s.pending,'v4-road-plan');
  assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
  E.choose(s,0);assert.equal(s.money,money-fee);assert.equal(E.travelling(s),true);assert.equal(E.budget(s).income,0);
  months(s,1);assert.equal(s.place,'neverwinter');assert.equal(s.roads.birthPlace,home);assert.equal(s.pending,'v4-road-home');
  finishArrival(s);assert.ok(s.roads.visited.includes('neverwinter'));
  assert.ok(s.people.some(n=>n.id==='local-neverwinter'&&n.place==='neverwinter'));
});

test('cancel is free and working passage remains available without gold',()=>{
  const s=adult('pinehollow');s.money=0;s.skills.craft=15;
  assert.equal(E.requestMove(s,'neverwinter'),true);assert.equal(E.choose(s,0),false);assert.equal(E.choose(s,2),true);assert.equal(s.money,0);assert.equal(s.roads.journey,null);
  E.requestMove(s,'neverwinter');E.choose(s,1);assert.equal(E.travelling(s),true);assert.equal(s.roads.journey.working,true);months(s,1);assert.equal(s.place,'pinehollow');months(s,1);assert.equal(s.place,'neverwinter');
});

test('household travels while friends remain reachable by letter, and a return journey is possible',()=>{
  const s=adult('pinehollow');s.pending='romance';E.choose(s,0);
  const parent=s.people.find(n=>n.id==='parent-a'),partner=s.people.find(n=>n.id==='ren');
  partner.trust=55;partner.status='well';assert.equal(E.interact(s,partner.id,'cohabit'),true);
  E.requestMove(s,'neverwinter');E.choose(s,0);months(s,1);finishArrival(s);
  assert.equal(partner.place,'neverwinter');assert.equal(parent.place,'pinehollow');
  s.socialUsed=[];assert.equal(E.interact(s,parent.id,'share'),false);assert.equal(E.interact(s,parent.id,'talk'),true);assert.ok(s.history.at(-1).text.includes('Переписка'));
  assert.equal(E.requestMove(s,'pinehollow'),true);E.choose(s,0);months(s,1);assert.equal(s.place,'pinehollow');
});

test('eight guilds enforce admission, two memberships and urban guild houses',()=>{
  const s=adult('pinehollow');for(const k of Object.keys(s.skills))s.skills[k]=60;
  assert.equal(Object.keys(E.ventures.guilds).length,8);
  assert.equal(E.joinGuild(s,'mages'),false);assert.equal(E.joinGuild(s,'artisans'),true);assert.equal(E.joinGuild(s,'rangers'),true);assert.equal(E.joinGuild(s,'healers'),false);
  assert.ok(s.people.some(n=>n.id==='guild-artisans'&&n.place==='pinehollow'));
  assert.equal(E.leaveGuild(s,'rangers'),true);assert.equal(E.joinGuild(s,'healers'),true);
});

test('every guild has a complete four-part branch, memories of choices and actual dues',()=>{
  for(const id of Object.keys(E.ventures.guilds)){
    const s=adult();for(const k of Object.keys(s.skills))s.skills[k]=60;
    assert.equal(E.joinGuild(s,id),true,id);const g=s.guilds[id];
    const expense=E.budget(s).expense;g.joined=false;assert.equal(expense-E.budget(s).expense,E.ventures.guilds[id].dues);g.joined=true;
    for(let step=0;step<4;step++){
      for(let ticks=0;!s.pending&&ticks<8;ticks++)E.tick(s);
      assert.equal(s.pending,`v4-guild-${id}-${step}`);
      const e=E.event(s);assert.ok(e.text);assert.equal(e.choices.length,3);
      assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
      assert.equal(E.choose(s,1),true);assert.equal(g.step,step+1);
    }
    assert.equal(g.answers.length,4);assert.ok(s.history.some(h=>h.kind==='guild'&&h.title.includes('своя история')));
    assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
  }
});

test('crime raises heat, prevents same-season repetition and can lead to a real sentence',()=>{
  let jailed;
  for(let seed=1;seed<100&&!jailed;seed++){
    const s=adult('neverwinter',seed);s.justice.heat=80;s.skills.society=40;
    assert.equal(E.deal(s,'cargo'),true);
    if(s.pending==='v4-law-verdict'){jailed=s;break;}
    assert.equal(E.deal(s,'cargo'),false);
  }
  assert.ok(jailed);const s=jailed;
  assert.equal(E.choose(s,1),true);assert.equal(E.inPrison(s),true);assert.equal(s.justice.convictions,1);assert.equal(E.budget(s).expense,0);
  assert.equal(E.requestMove(s,'waterdeep'),false);assert.equal(E.joinGuild(s,'artisans'),false);assert.equal(E.deal(s,'cargo'),false);assert.equal(E.compete(s),false);
  assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
  const until=s.justice.prisonUntil;while(s.clock<until){assert.equal(E.tick(s),true);}
  assert.equal(E.inPrison(s),false);assert.ok(s.history.some(h=>h.title==='Снова за воротами'));
});

test('a fine closes the case and an appeal never freezes the prison clock',()=>{
  const s=adult();s.justice.case={name:'сомнительный груз',fine:25};s.pending='v4-law-verdict';const before=s.money;
  assert.equal(E.choose(s,0),true);assert.equal(s.money,before-25);assert.equal(s.justice.case,null);assert.equal(E.inPrison(s),false);
  s.justice.case={name:'повторное дело',fine:30};s.pending='v4-law-verdict';E.choose(s,1);
  assert.equal(E.appeal(s),true);assert.equal(s.pending,'v4-law-appeal');E.choose(s,1);assert.equal(s.justice.appealed,true);assert.equal(E.appeal(s),false);assert.equal(E.tick(s),true);
});

test('sports train automatically, preserve levels on pause and limit contests to once per season',()=>{
  const s=adult();s.hobbies.active=[];
  assert.equal(Object.keys(E.ventures.sports).length,6);assert.equal(E.setSport(s,'running'),true);
  months(s,3);assert.ok(s.sports.levels.running>0);const xp=s.sports.levels.running;
  assert.equal(E.compete(s),true);assert.equal(E.compete(s),false);assert.ok(s.people.some(n=>n.id==='sport-running'));
  E.setSport(s,'running');const after=s.sports.levels.running;months(s,3);assert.equal(s.sports.levels.running,after);assert.ok(after>=xp);
});

test('new systems preserve their exact future after reload and version 0.3 gets safe defaults',()=>{
  const s=adult();s.skills.arcana=30;E.joinGuild(s,'mages');E.setSport(s,'fencing');
  const loaded=E.importSave(E.exportSave(s));
  for(let i=0;i<20;i++){if(s.pending){E.observeDecision(s);E.observeDecision(loaded);}E.tick(s);E.tick(loaded);}
  assert.deepEqual(loaded,s);
  const old=adult();old.version=3;for(const key of ['roads','guilds','sports','justice'])delete old[key];for(const n of old.people)delete n.place;
  const migrated=E.importSave(E.exportSave(old));assert.equal(migrated.version,12);assert.equal(migrated.roads.homePlace,old.place);assert.equal(migrated.justice.convictions,0);
  assert.ok(migrated.people.every(n=>n.place===old.place));
  for(const change of [s=>s.guilds.mages.step=5,s=>s.sports.levels.running=999,s=>s.roads.journey={target:'missing'},s=>s.justice.heat=-1,s=>s.pending='v4-guild-thieves-3']){
    const bad=E.importSave(E.exportSave(migrated));change(bad);assert.throws(()=>E.importSave(E.exportSave(bad)));
  }
});
