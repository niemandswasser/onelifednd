const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../dist/engine.js');
const resolve = (s, preferred = 0) => {
  const e = E.event(s);
  if (!e) return;
  const available = e.choices.map((o, i) => E.choiceLock(s, o) ? -1 : i).filter(i => i >= 0);
  assert.ok(available.length, `No available choice: ${e.id}`);
  assert.equal(E.choose(s, available[preferred % available.length]), true);
};
const adult = (options = {}) => {
  const s = E.create({ seed: 29817, harsh:false, ...options });
  while (s.age < 16) { resolve(s); assert.equal(E.advance(s), true); }
  resolve(s);
  return s;
};

test('birth is deterministic; mixed seeds cover every species, origin and city', () => {
  assert.deepEqual(E.create({ seed: 573 }), E.create({ seed: 573 }));
  const samples = Array.from({ length: 600 }, (_, i) => E.create({ seed: Math.imul(i + 1, 2654435761) >>> 0 }));
  for (const [field, values] of [['species', E.content.species], ['origin', E.content.origins], ['place', E.content.places]]) {
    assert.equal(new Set(samples.map(s => s[field])).size, values.length);
  }
});

test('childhood flows year by year and pauses for school and other milestones', () => {
  const s = E.create({ seed: 15 });
  assert.equal(s.pending, null);
  for (let age = 1; age <= 16; age++) {
    assert.equal(E.tick(s), true); assert.equal(s.age, age);
    if ([5, 7, 10, 16].includes(age)) {
      assert.equal(s.pending, ({5:'childhood',7:'school',10:'apprentice',16:'adult'})[age]);
      const before = E.exportSave(s); assert.equal(E.tick(s), false); assert.equal(E.exportSave(s), before);
      resolve(s);
    } else assert.equal(s.pending, null);
  }
  assert.ok(s.history.filter(h => h.kind === 'observation').length >= 16);
  E.tick(s); assert.equal(s.age, 16); assert.equal(s.month, 1); assert.equal(s.season, 0);
});

test('blocked choices do not spend money, change RNG or consume the event', () => {
  const s = adult(); s.money = 0; s.pending = 'tailor';
  const before = E.exportSave(s);
  assert.equal(E.choose(s, 0), false); assert.equal(E.exportSave(s), before);
  assert.equal(E.choose(s, -1), false); assert.equal(E.choose(s, 999), false);
  assert.equal(E.choose(s, 2), true); assert.equal(E.choose(s, 2), false);
});

test('all seven paths have actual gates and can be entered when earned', () => {
  const s = adult();
  assert.ok(E.pathLock(s, 'hero')); assert.ok(E.pathLock(s, 'noble'));
  s.skills.combat = 65; s.skills.letters = 50; s.renown = 60; s.money = 200;
  for (const id of Object.keys(E.content.paths)) {
    s.actions = []; s.path = id === 'common' ? 'farmer' : 'common';
    assert.equal(E.pathLock(s, id), ''); assert.equal(E.setPath(s, id), true);
    assert.equal(s.path, id); assert.equal(E.setPath(s, id === 'farmer' ? 'common' : 'farmer'), false);
  }
});

test('checks show exact d20 outcomes; good style provides two rolls', () => {
  const s = adult(); s.money = 100; s.style = 25; s.skills.society = 30; s.pending = 'salon';
  assert.equal(E.odds(s, E.event(s).choices[0]), 84);
  assert.equal(E.choose(s, 0), true);
  const check = s.resolution.check;
  assert.equal(check.rolls.length, 2); assert.equal(check.roll, Math.max(...check.rolls));
  assert.equal(check.modifier, 3); assert.equal(check.dc, 12);
  assert.equal(check.passed, check.roll === 20 || (check.roll !== 1 && check.roll + 3 >= 12));
});

test('a sold secret produces its follow-up after three seasons', () => {
  const s = adult(); s.pending = 'rumor';
  E.choose(s, 1);
  const due = s.turn + 3;
  assert.deepEqual(s.scheduled, [{ id: 'blackmail', due }]);
  for (let i = 0; i < 3; i++) { assert.equal(E.advance(s), true); if (i < 2) resolve(s, 2); }
  assert.equal(s.pending, 'blackmail'); assert.equal(s.scheduled.length, 0);
});

test('care is affordable, limited per season and distinguishes acute from permanent illness', () => {
  const s = adult(); s.money = 100; s.health = 40;
  s.conditions = ['infection','fever','chronic','hand','curse'];
  assert.equal(E.act(s, 'temple'), true);
  assert.equal(s.health, 58); assert.equal(s.money, 76);
  assert.deepEqual(s.conditions, ['chronic','hand','curse']);
  assert.equal(s.flags.managed, true); assert.equal(E.act(s, 'temple'), false);
  assert.equal(E.act(s, 'prosthesis'), true); assert.equal(s.flags.prosthesis, true);
  assert.equal(E.act(s, 'curse'), false); // Only 31 gold remains.
});

test('repeated risky use can cause dependence, and support in three seasons allows recovery', () => {
  const s = adult(); s.money = 200;
  for (let i = 0; i < 3; i++) { s.pending = 'numb'; assert.equal(E.choose(s, 2), true); }
  assert.ok(s.conditions.includes('dependency'));
  for (let i = 0; i < 3; i++) {
    assert.equal(E.act(s, 'recovery'), true);
    assert.equal(E.act(s, 'recovery'), false);
    if (i < 2) { E.advance(s); resolve(s, 0); }
  }
  assert.equal(s.conditions.includes('dependency'), false); assert.equal(s.craving, 15);
});

test('debt accrues interest and surplus repays it without negative cash', () => {
  const s = adult(); s.money = 0; s.debt = 100; s.focus = 'rest';
  const expected = E.budget(s);
  E.advance(s);
  assert.equal(s.lastBudget.interest, 2);
  assert.equal(s.debt, 102 + Math.max(0, expected.expense - expected.income));
  assert.equal(s.money, Math.max(0, expected.income - expected.expense));
  resolve(s); s.money = 150; s.debt = 20; s.focus = 'balance';
  E.advance(s); assert.equal(s.debt, 0); assert.ok(s.money >= 15);
});

test('injury affects physical income and a prosthesis restores part of it', () => {
  const s = adult(); s.path = 'mercenary'; s.skills.combat = 50;
  const baseline = E.budget(s).income;
  s.conditions = ['hand']; const injured = E.budget(s).income;
  s.flags.prosthesis = true; const restored = E.budget(s).income;
  assert.ok(injured < restored && restored < baseline);
});

test('saves round-trip and reject broken, future and hostile structures', () => {
  const s = adult(); assert.deepEqual(E.importSave(E.exportSave(s)), { ...s, resolution: null, lastBudget: null });
  for (const mutate of [s => s.version = 100, s => s.path = '__proto__', s => s.money = -1, s => s.rng = null, s => s.skills.combat = '100', s => s.conditions = ['not-an-illness'], s => s.pending = 'missing', s => s.flags.partner = {}, s => s.history[0].changes = [{}]]) {
    const broken = JSON.parse(E.exportSave(s)); mutate(broken);
    assert.throws(() => E.importSave(JSON.stringify(broken)));
  }
  assert.throws(() => E.importSave('{')); assert.throws(() => E.importSave('x'.repeat(12000001)));
});

test('monthly observations do not charge a seasonal budget or reset treatment actions', () => {
  const s = adult(); s.money = 200; s.health = 60; s.world.nextNews = 20000;
  s.weather = 'festival'; s.weatherUntil = 9000;
  E.act(s, 'temple'); const money = s.money, earned = s.lifetimeEarned, turn = s.turn;
  E.tick(s); E.tick(s);
  assert.equal(s.money, money); assert.equal(s.lifetimeEarned, earned); assert.equal(s.turn, turn);
  assert.ok(s.actions.includes('temple')); assert.equal(s.month, 2);
  const expected = E.budget(s); E.tick(s);
  assert.equal(s.month, 0); assert.equal(s.season, 1); assert.equal(s.turn, turn + 1);
  assert.equal(s.lifetimeEarned, earned + expected.income);
  assert.equal(s.money, money + expected.income - expected.expense);
  assert.equal(s.actions.includes('temple'), false);
});

test('months of ordinary life pass without choices and the next major decision is spaced out', () => {
  const s = adult(); s.nextDecisionTurn = s.turn + 6;
  const before = s.history.length;
  for (let month = 1; month <= 18; month++) {
    assert.equal(E.tick(s), true);
    if (month < 18) assert.equal(s.pending, null);
  }
  assert.ok(s.pending); assert.equal(s.age, 17); assert.equal(s.season, 2);
  assert.equal(s.history.slice(before).filter(h => h.kind === 'observation').length, 18);
  assert.ok(s.history.slice(before).some(h => h.kind === 'news'));
});

test('autonomous stories advance and reverse their economic consequences without a choice', () => {
  const s = adult(); s.world.nextNews = 20000; s.nextDecisionTurn = 9000;
  const normalExpense = E.budget(s).expense;
  s.world.road = 'damaged'; s.world.market = 'shortage';
  assert.ok(E.budget(s).expense > normalExpense);
  s.backgroundQueue = [{id:'bridge-repair',due:s.clock+1,place:s.place},{id:'bridge-open',due:s.clock+2,place:s.place},{id:'grain-arrival',due:s.clock+3,place:s.place}];
  E.tick(s); assert.equal(s.world.road, 'repair');
  E.tick(s); assert.equal(s.world.road, 'open'); assert.equal(s.world.market, 'shortage');
  E.tick(s); assert.equal(s.world.market, 'steady'); assert.equal(s.pending, null);
  assert.ok(s.history.some(h => h.title === 'Переправу открыли'));
});

test('observer decisions always respect available choices and record their outcome', () => {
  const s = adult(); s.money = 0; s.pending = 'romance';
  assert.equal(E.observeDecision(s), true); assert.equal(s.pending, null); assert.equal(s.flags.partner, null);
  assert.equal(s.history.at(-1).kind, 'autopilot');
  assert.equal(E.observeDecision(s), false);
});

test('version 0.1 saves migrate without silently making old everyday choices', () => {
  const s = adult(); s.version = 1; s.pending = 'tailor';
  const money = s.money, style = s.style, rng = s.rng;
  for (const key of ['month','clock','nextDecisionTurn','world','backgroundQueue','newsSeen','ambientRecent','lastNews']) delete s[key];
  for (const h of s.history) { delete h.month; delete h.clock; }
  const migrated = E.importSave(E.exportSave(s));
  assert.equal(migrated.version, 10); assert.equal(migrated.pending, null);
  assert.equal(migrated.money, money); assert.equal(migrated.style, style); assert.equal(migrated.rng, rng);
  assert.equal(migrated.history.at(-1).kind, 'observation');
  assert.equal(E.tick(migrated), true);
  assert.doesNotThrow(() => E.importSave(E.exportSave(migrated)));
});

test('a child can practice immediately and keep studying between decisions',()=>{
  const s=E.create({seed:323,sex:'female',wealth:'middle',origin:'artisan',place:'pinehollow'});
  while(s.age<6){resolve(s);E.tick(s);}
  assert.equal(E.setFocus(s,'magic'),true);
  const before=s.skills.arcana;
  assert.equal(E.practice(s),true);
  assert.equal(s.skills.arcana,before+2);
  assert.equal(E.practice(s),false);
  E.tick(s);
  assert.equal(s.pending,'school');
  E.choose(s,0);
  const literacy=s.skills.letters;
  E.tick(s);
  assert.ok(s.skills.arcana>=before+6);
  assert.ok(s.skills.letters>=literacy+3);
  while(s.age<16){resolve(s);E.tick(s);}
  assert.equal(s.pending,'adult');
  assert.ok(E.event(s).choices.some(o=>o.setPath==='clerk'&&!E.choiceLock(s,o)));
  E.choose(s,2);
  assert.equal(s.path,'clerk');
  assert.match(E.job(s),/канцеляр|писар/);
});

test('world queues and the fractional month survive reload with the same future', () => {
  const s = adult(); E.tick(s);
  const loaded = E.importSave(E.exportSave(s));
  assert.equal(loaded.month, 1);
  for (let i = 0; i < 80; i++) {
    if (s.pending) { E.observeDecision(s); E.observeDecision(loaded); }
    E.tick(s); E.tick(loaded);
  }
  assert.deepEqual(loaded, s);
  for (const change of [s => s.month = 3, s => s.world.road = 'bad', s => s.backgroundQueue = [{id:'missing',due:2,place:s.place}]]) {
    const invalid = JSON.parse(E.exportSave(s)); change(invalid); assert.throws(() => E.importSave(JSON.stringify(invalid)));
  }
});

test('a human and an elf can be watched from birth to death with valid monthly saves', () => {
  for (const species of ['human', 'elf']) {
    const s = E.create({ seed: 55201, species });
    for (let i = 0; s.alive && i < 14000; i++) {
      if (s.pending) E.observeDecision(s); else E.tick(s);
    }
    assert.equal(s.alive, false); assert.ok(s.history.some(h => h.kind === 'news'));
    assert.doesNotThrow(() => E.importSave(E.exportSave(s)));
  }
});

test('zero health ends life, and a finished life cannot advance or receive treatment', () => {
  const s = adult(); s.health = 1; s.pending = 'accident'; E.choose(s, 1);
  assert.equal(s.alive, false); assert.equal(s.pending, null); assert.ok(s.end);
  const snapshot = E.exportSave(s);
  assert.equal(E.advance(s), false); assert.equal(E.act(s, 'herbs'), false); assert.equal(E.exportSave(s), snapshot);
});

test('full lives remain valid and heavy events obey the birth setting', () => {
  const endings = [];
  for (let i = 0; i < 24; i++) {
    const s = adult({ seed: Math.imul(i + 1, 2654435761) >>> 0, dark: false, species: i < 20 ? 'human' : 'elf' });
    for (let turn = 0; s.alive && turn < 4000; turn++) {
      resolve(s, turn % 3);
      if (!s.alive) break;
      if (s.health < 55 && s.money >= 24) E.act(s, 'temple');
      if (s.conditions.includes('curse') && s.money >= 45) E.act(s, 'curse');
      s.focus = s.health < 65 ? 'rest' : 'balance';
      E.advance(s);
      if (s.pending) assert.equal(E.event(s).dark, undefined);
      for (const k of ['health','spirit','support','money','debt']) assert.ok(Number.isFinite(s[k]) && s[k] >= 0, `${k} stays valid`);
    }
    assert.equal(s.alive, false, `${s.species} life eventually ends`);
    assert.doesNotThrow(() => E.importSave(E.exportSave(s)));
    endings.push(s.age);
  }
  assert.ok(new Set(endings).size > 4);
});
