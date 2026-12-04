const test=require('node:test'),assert=require('node:assert/strict'),E=require('../dist/engine.js');
function adult(){const s=E.create({seed:321,place:'neverwinter',species:'human',origin:'merchant'});while(s.age<18){if(s.pending)E.observeDecision(s);else E.tick(s);}if(s.pending)E.observeDecision(s);s.money=300;s.debt=0;s.pending=null;s.nextDecisionTurn=9000;s.nextSaga=20000;s.world.nextNews=20000;s.sagas=[];s.hobbies.active=[];s.weather='festival';s.weatherUntil=9000;return s;}
function months(s,n){for(let i=0;i<n;i++){assert.equal(s.pending,null);assert.equal(E.tick(s),true);}}

test('harsh economy increases interest, treatment and winter costs',()=>{
  const s=adult();s.debt=100;const hard=E.budget(s),cost=E.actionCost(s,'temple');
  s.economy.harsh=false;const normal=E.budget(s);
  assert.equal(hard.interest,4);assert.equal(normal.interest,2);assert.ok(hard.expense>normal.expense);assert.ok(cost>E.actionCost(s,'temple'));
  s.economy.harsh=true;s.season=3;assert.equal(E.budget(s).expense,hard.expense+2);
});

test('a loan has real funds, separate interest, partial repayments and a due date',()=>{
  const s=adult(),cash=s.money;assert.equal(E.borrow(s,'ordinary'),true);
  const l=s.economy.loans[0];assert.equal(s.money,cash+30);assert.equal(s.debt,30);assert.equal(l.balance,30);assert.equal(E.budget(s).interest,3);
  months(s,3);assert.ok(s.economy.loans[0].balance<33);assert.ok(s.money>15,'The loan does not consume all available cash on the first payment');
  assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
  assert.equal(E.repayLoan(s,l.id),true);assert.equal(s.economy.loans.length,0);assert.equal(s.debt,0);
});

test('credit and adult city venues are unavailable before eighteen',()=>{
  const s=adult();s.age=17;
  assert.equal(E.borrow(s,'ordinary'),false);assert.equal(E.venue(s,'visit'),false);assert.equal(E.venue(s,'work'),false);assert.equal(E.buyLabor(s,true),false);
});

test('late secured credit can seize the actual land and leave a remaining debt',()=>{
  const s=adult();assert.equal(E.buyLand(s),true);assert.equal(E.borrow(s,'land'),true);s.money=0;s.focus='rest';
  for(let i=0;!s.pending&&i<30;i++)E.tick(s);
  assert.equal(s.pending,'v5-credit');assert.ok(s.economy.loans[0].balance>60);
  E.choose(s,2);assert.equal(s.flags.land,false);assert.equal(s.roads.landPlace,null);assert.ok(s.debt>=0);
  assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
});

test('a defaulted labor contract creates captivity with time, letters and a way out',()=>{
  const s=adult();E.borrow(s,'labor');s.money=0;s.focus='rest';
  for(let i=0;!s.pending&&i<30;i++)E.tick(s);
  assert.equal(s.pending,'v5-credit');E.choose(s,2);assert.equal(E.bound(s),true);
  assert.equal(E.budget(s).income,0);assert.equal(E.budget(s).interest,0);assert.equal(E.requestMove(s,'waterdeep'),false);assert.equal(E.venue(s,'work'),false);assert.equal(E.deal(s,'cargo'),false);
  const before=s.economy.captivity.price;months(s,1);assert.equal(s.economy.captivity.price,before-3);
  assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
  for(let i=0;E.bound(s)&&i<100;i++){if(s.pending)E.observeDecision(s);else E.tick(s);}
  assert.equal(E.bound(s),false);assert.equal(s.economy.loans.some(l=>l.kind==='labor'),false);assert.ok(s.history.some(h=>h.title==='Свобода'));
});

test('ransom and help from close people restore freedom without duplicating money',()=>{
  const s=adult();s.economy.captivity={kind:'captured',price:30,loanId:null,since:s.clock,lastClock:s.clock,escapeTurn:-1};s.support=70;
  assert.equal(E.captiveAction(s,'help'),true);assert.equal(s.economy.captivity.price,10);assert.equal(E.captiveAction(s,'help'),false);
  const before=s.money;assert.equal(E.captiveAction(s,'pay'),true);assert.equal(s.money,before-10);assert.equal(E.bound(s),false);
});

test('slavery ownership requires land, affects reputation and allows care and emancipation',()=>{
  const s=adult();assert.equal(E.buyLabor(s,false),false);E.buyLand(s);const rep=s.renown;
  assert.equal(E.buyLabor(s,false),true);const n=s.economy.holdings[0];assert.ok(n.age>=18);assert.equal(s.renown,Math.max(-30,rep-8));
  assert.equal(E.buyLabor(s,false),false);assert.equal(E.holdingAction(s,n.id,'care'),true);assert.equal(n.health,100);
  assert.equal(E.holdingAction(s,n.id,'free'),true);assert.equal(s.economy.holdings.length,0);assert.ok(s.people.some(p=>p.id===`freed-${n.id}`));
  assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
});

test('redemption without ownership is possible and a city job never uses holdings',()=>{
  const s=adult();assert.equal(E.buyLabor(s,true),true);assert.equal(s.economy.holdings.length,0);
  assert.equal(E.venue(s,'work'),true);const worker=s.people.find(n=>n.id===`venue-${s.place}`);assert.ok(worker);assert.ok(s.age+worker.offset>=18);
  assert.equal(E.venue(s,'work'),false);assert.equal(E.venue(s,'visit'),true);assert.equal(E.venue(s,'visit'),false);
});

test('housing persists after arrival, changes expenses and can be improved later',()=>{
  const s=adult();s.roads.housing='room';s.roads.lastHousingTurn=-1;const cost=E.budget(s).expense;
  assert.equal(E.changeHousing(s,'shared'),true);assert.equal(E.budget(s).expense,cost-2);assert.equal(E.changeHousing(s,'room'),false);
  months(s,3);assert.equal(E.changeHousing(s,'room'),true);assert.equal(s.roads.housing,'room');assert.doesNotThrow(()=>E.importSave(E.exportSave(s)));
});

test('financial states survive reload and invalid contracts or age data are rejected',()=>{
  const s=adult();E.borrow(s,'ordinary');const loaded=E.importSave(E.exportSave(s));months(s,9);months(loaded,9);assert.deepEqual(loaded,s);
  for(const change of [s=>s.economy.loans[0].balance=99999,s=>s.economy.loans[0].rate=1,s=>s.economy.holdings=[{id:1,name:'x',age:15,health:80}],s=>s.economy.captivity={kind:'x',price:2},s=>s.roads.housing='unknown']){
    const n=adult();E.borrow(n,'ordinary');change(n);assert.throws(()=>E.importSave(E.exportSave(n)));
  }
});
