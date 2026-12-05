(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./content.js') : root.FateContent;
  const W = typeof module !== 'undefined' && module.exports ? require('./world.js') : root.FateWorld;
  const L = typeof module !== 'undefined' && module.exports ? require('./living.js') : root.FateLiving;
  const R = typeof module !== 'undefined' && module.exports ? require('./roads.js') : root.FateRoads;
  const F = typeof module !== 'undefined' && module.exports ? require('./finance.js') : root.FateFinance;
  const U = typeof module !== 'undefined' && module.exports ? require('./upbringing.js') : root.FateUpbringing;
  const P = typeof module !== 'undefined' && module.exports ? require('./careers.js') : root.FateCareers;
  const I = typeof module !== 'undefined' && module.exports ? require('./career-invitations.js') : root.FateCareerInvitations;
  const H = typeof module !== 'undefined' && module.exports ? require('./river.js') : root.FateRiver;
  const N = typeof module !== 'undefined' && module.exports ? require('./local-events.js') : root.FateLocalEvents;
  const B = typeof module !== 'undefined' && module.exports ? require('./parenthood.js') : root.FateParenthood;
  const T = typeof module !== 'undefined' && module.exports ? require('./mage-strike.js') : root.FateMageStrike;
  const VERSION = 12;
  const important = new Set(['childhood', 'school', 'apprentice', 'adult', 'romance', 'couple', 'rumor', 'land', 'bribe', 'contract', 'orders', 'ruins', 'rescue', 'patron', 'noble-dinner', 'legend', 'journey', 'fever', 'chronic', 'numb', 'raid', 'accident', 'maiming', 'loss']);
  const isRomance = id => id==='romance'||id==='v6-proposal';
  const isCareerEvent=id=>P.isEvent(id)||I.isEvent(id);
  const knownEvent = id => C.events.some(e=>e.id===id)||R.isEvent(id)||U.isEvent(id)||H.isEvent(id)||N.isEvent(id)||B.isEvent(id)||T.isEvent(id)||isCareerEvent(id)||['v5-credit','v6-proposal','v6-person'].includes(id);
  const owns = (object, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(object, key);
  const seasons = ['Весна', 'Лето', 'Осень', 'Зима'];
  const clamp = (n, low = 0, high = 100) => Math.min(high, Math.max(low, n));
  function random(s) {
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
    return s.rng / 4294967296;
  }
  const pick = (s, a) => a[Math.floor(random(s) * a.length)];
  function weighted(s, a) {
    let roll = random(s) * a.reduce((n, item) => n + (item.weight ?? 1), 0);
    return a.find(item => (roll -= item.weight ?? 1) < 0) || a[a.length - 1];
  }
  const species = s => C.species.find(x => x.id === s.species);
  const place = s => C.places.find(x => x.id === s.place);
  const origin = s => C.origins.find(x => x.id === s.origin);
  const job = s => U.dayLabor(s)?'Подённая работа':C.jobs[s.path][place(s).type==='village'?0:1];
  function event(s) {
    if(B.isEvent(s.pending))return B.event(s,livingContext);
    if(T.isEvent(s.pending))return T.event(s,livingContext);
    if(N.isEvent(s.pending))return N.event(s);
    if(H.isEvent(s.pending))return H.event(s,livingContext);
    if(I.isEvent(s.pending))return I.event(s,livingContext);
    if(P.isEvent(s.pending))return P.event(s,livingContext);
    if(isRomance(s.pending))return L.romanceEvent(s);
    if(s.pending==='v6-person')return L.personEvent(s);
    if(['school','apprentice','v7-enroll'].includes(s.pending))return U.educationEvent(s,livingContext,s.pending);
    if(s.pending==='adult')return H.firstJob(s,livingContext,U.firstWork(s,livingContext));
    if(['v7-family-crisis','v7-family-creditor'].includes(s.pending))return U.debtEvent(s,s.pending);
    const e=C.events.find(x=>x.id===s.pending)||H.arrival(s,livingContext,R.event(s,s.pending,C.places))||F.event(s);
    if(!e)return null;
    if(['couple','family'].includes(e.id)&&s.flags.partner)return {...e,text:e.text.replaceAll('Рен',()=>s.flags.partner)};
    return e;
  }
  function record(s, title, text, kind = 'life', changes = [], routine = false) {
    s.history.push({ age: s.age, season: s.season, month: s.month, clock: s.clock, title, text, kind, changes, ...(routine?{routine}:{}) });
  }
  const passiveGain = (s, skill, gain, ceiling) => Math.min(gain,Math.max(0,ceiling-s.skills[skill]));
  const modifiers=s=>T.modifiers(s,N.modifiers(s,L.modifiers(s)));
  const livingContext = { random, pick, apply, record, addCondition, enter, modifier, place, modifiers, education:C.education, species: C.species,places:C.places,skillNames:C.skillNames,
    guildNames:Object.fromEntries(Object.entries(R.data.guilds).map(([id,g])=>[id,g.name])),
    hobbyNames:Object.fromEntries(Object.entries(L.data.hobbies).map(([id,h])=>[id,h.name])),
    arcNames:Object.fromEntries(L.data.arcs.map(a=>[a.id,a.name])),pathNames:C.paths,
    passiveGain,remember:L.memory,reserve:U.changeReserve,familyLoss:H.familyLoss,familyRank:U.rank,homeDutyUntil:H.dutyUntil,
    schoolEvent:(s,id)=>U.educationEvent(s,livingContext,id),
    fixedJob:(s,n)=>T.holdsJob(s,n)||n.role==='guardian'&&s.age<16||n.role==='child'&&s.age+n.offset<20||Boolean(s.river?.moved&&n.id==='tavi'&&s.age<18),
    startRiverSaga:s=>L.startSaga(s,livingContext,'river-shallows'),
    startMageStrike:s=>T.start(s,livingContext),delayRiverMove:(s,n)=>T.delayMove(s,livingContext,n),familyIncome:U.helpWithIncome,careerDemand:T.careerDemand,
    partner:L.partner,addChild:(s,id,age)=>L.addChild(s,livingContext,id,age),childAtHome:B.atHome,childCount:B.count,
    unavailable:s=>F.bound(s)||R.inPrison(s)||R.travelling(s),
    lifeDecision:s=>s.pending||F.nextEvent(s)||R.nextEvent(s)||H.nextEvent(s)||C.events.some(e=>e.milestone===s.age&&!s.seen.includes(e.id)),
    localRoadLock:N.moveLock,
    meet:(s,options)=>L.meet(s,livingContext,options),startFamilyBond:(s,price)=>F.startBond(s,livingContext,'debt',price) };
  function apply(s, effects = {}) {
    const changes = [];
    for (const [key, value] of Object.entries(effects)) {
      const target = key in C.skillNames ? s.skills : s;
      const before = target[key];
      if (!Number.isFinite(before)) continue;
      target[key] = key === 'money' ? Math.round(before + value) : Math.round(clamp(before + value, key === 'renown' ? -30 : 0));
      if (target[key] !== before) changes.push({ key, value: target[key] - before });
    }
    if (s.money < 0) { s.debt -= s.money; s.money = 0; }
    return changes;
  }
  function addCondition(s, id) {
    if (!C.conditions[id] || s.conditions.includes(id)) return;
    s.conditions.push(id);
    record(s, C.conditions[id].name, C.conditions[id].text, 'health');
  }
  function enter(s, id) {
    s.pending = id;
    s.resolution = null;
    if (!s.seen.includes(id)) s.seen.push(id);
    s.recent.push(id);
    s.recent = s.recent.slice(-8);
  }
  function selectEvent(s) {
    if(!s.alive||F.bound(s))return;
    const claim=F.nextEvent(s);if(claim)return enter(s,claim);
    if(R.inPrison(s))return;
    const custom=R.nextEvent(s);if(custom)return enter(s,custom);
    if(R.travelling(s))return;
    const milestone = C.events.find(e => e.milestone === s.age && !s.seen.includes(e.id));
    if (milestone) return enter(s, milestone.id);
    if(s.age>7&&s.age<16&&!s.seen.includes('school'))return enter(s,'school');
    const river=H.nextEvent(s);
    if(river)return enter(s,river);
    const localEvent=N.nextEvent(s,livingContext);
    if(localEvent)return enter(s,localEvent);
    const strike=T.nextEvent(s,livingContext);
    if(strike)return enter(s,strike);
    const crisis=U.crisis(s);
    if(crisis)return enter(s,crisis);
    const due = s.scheduled.findIndex(e => e.due <= s.turn);
    if (due >= 0) return enter(s, s.scheduled.splice(due, 1)[0].id);
    if(L.offer(s,livingContext))return;
    const family=B.nextEvent(s,livingContext);
    if(family)return enter(s,family);
    const career=P.nextEvent(s);
    if(career)return enter(s,career);
    if (s.age < 16 || s.turn < s.nextDecisionTurn) return;
    if(I.offer(s,livingContext))return;
    const options = C.events.filter(e => important.has(e.id) && e.milestone == null && !e.followup && (!e.dark || s.dark) &&
      (!e.once || !s.seen.includes(e.id)) && !s.recent.slice(-5).includes(e.id) &&
      (!e.paths || e.paths.includes(s.path)) && (!e.when || e.when(s)) &&
      (e.id !== 'romance' || L.romanceEligible(s,s.people.find(n=>n.id==='ren'))))
      .map(e => ({ ...e, weight: (e.weight ?? 1) * (e.paths ? 3.8 : 1) }));
    options.push(...N.opportunities(s,livingContext));
    const nearby=s.people.filter(n=>n.met&&n.alive&&n.status==='well'&&n.place===s.place&&n.affection>=38&&!s.socialUsed.includes(n.id));
    if(nearby.length&&!s.recent.slice(-2).includes('v6-person'))options.push({id:'v6-person',weight:4});
    if(options.length){
      const id=weighted(s,options).id;
      if(id==='v6-person')s.pendingPerson=pick(s,nearby).id;
      enter(s,id);
    }
  }
  function initialWorld(placeId) {
    return { place: placeId, prosperity: 55, safety: 60, road: 'open', market: 'steady', nextNews: 3 };
  }
  function worldEffects(s, effects) {
    for (const [key, value] of Object.entries(effects || {})) s.world[key] = clamp(s.world[key] + value);
  }
  function background(s) {
    F.tick(s,livingContext);
    R.tick(s,livingContext);
    L.tick(s, livingContext);
    T.tick(s,livingContext);
    H.tick(s, livingContext);
    B.tick(s,livingContext);
    P.tick(s,livingContext);
    N.tick(s,livingContext);
    checkDeath(s);
    if(!s.alive)return;
    if (s.world.place !== s.place) s.world = { ...initialWorld(s.place), nextNews: s.clock + 3 };
    // Ongoing stories conclude independently of player decisions. News from a former home still arrives.
    const due = s.backgroundQueue.filter(q => q.due <= s.clock);
    s.backgroundQueue = s.backgroundQueue.filter(q => q.due > s.clock);
    for (const q of due) {
      const story = W.followups[q.id], local = q.place === s.place;
      if (local) {
        if (story.road) s.world.road = story.road;
        if (story.market) s.world.market = story.market;
        worldEffects(s, story.effects);
      }
      const cityName = C.places.find(p => p.id === q.place).name;
      record(s, story.title, `${local ? '' : `Вести из города ${cityName}: `}${story.text}`, 'news');
    }
    if (s.clock >= s.world.nextNews) {
      const pool = W.news.filter(n => (!n.once || !s.newsSeen.includes(n.id)) &&
        (n.id !== 'bridge' || s.world.road === 'open') && (n.id !== 'grain' || s.world.market === 'steady') && n.id !== s.lastNews);
      if (pool.length) {
        const n = pick(s, pool); s.lastNews = n.id;
        if (!s.newsSeen.includes(n.id)) s.newsSeen.push(n.id);
        if (n.road) s.world.road = n.road;
        if (n.market) s.world.market = n.market;
        worldEffects(s, n.effects);
        record(s, n.title, n.text, 'news');
        for (const f of n.follow || []) s.backgroundQueue.push({ id: f.id, due: s.clock + f.after, place: s.place });
      }
      s.world.nextNews = s.clock + 5 + Math.floor(random(s) * 5);
    }
    let pool;
    const locationScenes=R.scenes(s)||W.city[s.place];
    if(F.bound(s))pool=[{id:'bound-day',title:'Жизнь в неволе',text:'Сегодня ваши дни подчинены чужому распоряжению. Вы бережёте силы и думаете о возможности вернуть свободу.',effects:{}}];
    else if(R.inPrison(s)||R.travelling(s))pool=locationScenes;
    else if (s.age < 16) {
      const child = W.childhood.filter(n => s.age >= (n.min || 0) && s.age <= (n.max ?? 16));
      pool = random(s) < .75 ? child : locationScenes;
    } else {
      const categories = [W.work[s.path], locationScenes, W.season[s.season], W.personal.filter(n => !n.when || n.when(s))];
      pool = pick(s, categories.filter(a => a.length));
    }
    const fresh = pool.filter(n => !s.ambientRecent.includes(n.id));
    if (!fresh.length) {
      const fallback = F.bound(s)?pool:R.inPrison(s)||R.travelling(s)?locationScenes:s.age < 16 ? W.childhood.filter(n => s.age >= (n.min || 0) && s.age <= (n.max ?? 16)) : [...locationScenes, ...W.work[s.path], ...W.season[s.season], ...W.personal.filter(n => !n.when || n.when(s))];
      pool = fallback.filter(n => !s.ambientRecent.includes(n.id));
    } else pool = fresh;
    const n = pick(s, pool.length ? pool : locationScenes);
    const ambientEffects=Object.fromEntries(Object.entries(n.effects).map(([key,value])=>[key,
      owns(C.skillNames,key)&&value>0?passiveGain(s,key,value,18):value]));
    const changes = apply(s, ambientEffects);
    s.ambientRecent.push(n.id); s.ambientRecent = s.ambientRecent.slice(-8);
    record(s, n.title, n.text.replaceAll('Рен', ()=>s.flags.partner || 'Рен'), 'observation', changes, true);
  }
  function create(options = {}) {
    const seed = Number.isInteger(options.seed) ? options.seed >>> 0 : (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    const s = { version: VERSION, seed, rng: seed, name: '', species: '', origin: '', place: '', age: 0, season: 0, month: 0, clock: 0, turn: 0,
      dark: options.dark !== false, alive: true, end: null, path: 'common', focus: 'balance', health: 88, spirit: 72,
      support: 55, money: 0, debt: 0, renown: 0, style: 0, craving: 0,
      skills: { craft: 4, combat: 3, letters: 3, arcana: 0, society: 5 }, flags: { partner: null, child: false, land: false, pact: false, prosthesis: false, managed: false, sobriety: 0 },
      conditions: [], actions: [], seen: [], recent: [], scheduled: [], history: [], pending: null, resolution: null,
      lastBudget: null, weather: 'calm', weatherUntil: 0, lifetimeEarned: 0,
      nextDecisionTurn: 20, backgroundQueue: [], newsSeen: [], ambientRecent: [], lastNews: null, world: null };
    s.species = (C.species.find(x => x.id === options.species) || weighted(s, C.species)).id;
    s.origin = (C.origins.find(x => x.id === options.origin) || weighted(s, C.origins)).id;
    s.place = (C.places.find(x => x.id === options.place) || weighted(s, C.places)).id;
    s.world = initialWorld(s.place);
    s.sex = owns(L.sexes,options.sex)?options.sex:pick(s,Object.keys(L.sexes));
    s.name = typeof options.name === 'string' && options.name.trim() ? options.name.trim().slice(0, 40) : L.chooseName(s,livingContext,s.sex);
    s.education=null;
    s.relationship={proposal:null,sharedHome:false,nextOffer:0};
    s.pendingPerson=null;
    s.birthStarted=false;
    s.support = origin(s).support;
    U.initialize(s,livingContext,options.wealth);
    apply(s, species(s).bonus);
    if (s.origin === 'noble') { s.skills.society += 12; s.style = 15; s.renown = 5; }
    if (s.origin === 'artisan') s.skills.craft += 8;
    if (s.origin === 'merchant') s.skills.letters += 8;
    if (s.origin === 'farm') s.skills.craft += 5;
    L.initialize(s, livingContext);
    R.initialize(s);
    F.initialize(s,options.harsh!==false);
    P.initialize(s);
    I.initialize(s);
    N.initialize(s);
    B.initialize(s);
    s.strike=null;
    s.river=null;
    record(s, 'Рождение', `${s.name}. ${species(s).name}. Пол: ${L.sexes[s.sex].toLowerCase()}. ${place(s).name}. ${origin(s).name}. ${U.tier(s).name}. Мама — ${s.people[0].name}, папа — ${s.people[1].name}. ${origin(s).text}`, 'birth');
    record(s, place(s).type==='village'?'Деревня за порогом':'Город за вашим окном', `${place(s).name}. ${place(s).text} Пока о мире заботятся взрослые, а вы учитесь различать их голоса.`, 'observation');
    return s;
  }
  function pathLock(s, id) {
    const p = owns(C.paths, id) ? C.paths[id] : null;
    if (!p) return 'Неизвестный путь';
    if (s.age < 16) return 'Доступно с 16 лет';
    if (F.bound(s)||R.inPrison(s)||R.travelling(s)) return 'Сейчас сменить работу нельзя';
    if (p.need.combat && s.skills.combat < p.need.combat) return `Бой от ${p.need.combat}`;
    if (p.need.letters && s.skills.letters < p.need.letters) return `Грамота от ${p.need.letters}`;
    if (p.need.adventure && Math.max(s.skills.combat, s.skills.arcana) < 25) return 'Бой или магия от 25';
    if(id==='farmer'&&s.path!==id){
      if(s.origin!=='farm'&&!s.upbringing.farmed&&s.skills.craft<12)return 'Для первого хозяйства нужно ремесло от 12';
      if(s.money<U.farmDeposit(s))return `Нужен первый взнос ${U.farmDeposit(s)} зм`;
    }
    if (p.need.noble && s.origin !== 'noble' && !(s.renown >= 40 && s.money >= 100)) return 'Знатное происхождение или доброе имя 40 и запас 100 зм';
    if (p.need.hero && !(s.renown >= 30 && Math.max(s.skills.combat, s.skills.arcana) >= 45)) return 'Доброе имя от 30; бой или магия от 45';
    return '';
  }
  function focusLock(s,id) {
    if(!owns(C.foci,id))return 'Неизвестное занятие';
    if(!s.alive)return 'История завершена';
    if(s.pending)return 'Сначала ответьте на событие';
    if(s.age<6)return 'Занятия откроются в 6 лет';
    if(s.age<16&&id==='work')return 'Работа откроется в 16 лет';
    return '';
  }
  function setFocus(s,id) {
    if(focusLock(s,id)||s.focus===id)return false;
    s.focus=id;
    record(s,'Новый распорядок',`Главное занятие — «${C.foci[id].name}».`,'training');
    return true;
  }
  function annualLearning(s) {
    const focus=C.foci[s.focus], school=C.education[s.education];
    const gains={};
    if(school)gains[school.skill]=passiveGain(s,school.skill,school.gain,38);
    if(focus.skill)gains[focus.skill]=passiveGain(s,focus.skill,(gains[focus.skill]||0)+(s.education==='work'?1:s.focus==='magic'?2:3),40);
    if(gains.arcana)gains.arcana=T.lesson(s,gains.arcana);
    if(s.focus==='rest')Object.assign(gains,{health:3,spirit:2});
    return gains;
  }
  function practiceLock(s) {
    const skill=C.foci[s.focus].skill;
    return focusLock(s,s.focus)||
      (!skill?'Выберите занятие, которое развивает конкретный навык':
      s.skills[skill]>=75?'Дальше нужны новые испытания и опыт из событий':
      s.actions.includes('practice')?(s.age<16?'Следующая практика в новом году':'Следующая практика в новом сезоне'):
      R.inPrison(s)||R.travelling(s)||F.bound(s)?'Сейчас нет условий для занятия':'');
  }
  const practiceGain=s=>passiveGain(s,C.foci[s.focus].skill,s.skills[C.foci[s.focus].skill]<45?2:1,75);
  function practice(s) {
    if(practiceLock(s))return false;
    const f=C.foci[s.focus];
    s.actions.push('practice');
    const changes=apply(s,{[f.skill]:practiceGain(s)});
    const mentor=s.people.find(n=>n.role==='mentor'&&n.met&&n.alive&&n.status==='well'&&n.place===s.place);
    record(s,'Отдельное занятие',mentor?`${mentor.name} помогает вам разобрать упражнение. Вы продолжаете тренировать навык «${C.skillNames[f.skill]}».`:`Вы находите время на упражнение. Навык «${C.skillNames[f.skill]}» становится увереннее.`,'training',changes);
    return true;
  }
  function setPath(s, id) {
    if (!s.alive || s.pending || F.bound(s) || R.inPrison(s) || R.travelling(s) || pathLock(s, id) || s.path === id || s.actions.includes('path')) return false;
    const cost=id==='farmer'?U.farmDeposit(s):0;
    const changes=cost?apply(s,{money:-cost}):[];
    if(id==='farmer')s.upbringing.farmed=true;
    s.path = id; s.actions.push('path');
    record(s, 'Новая работа', `${job(s)}. ${C.paths[id].text}`, 'path',changes);
    return true;
  }
  function choiceLock(s, option) {
    if (!option) return 'Неизвестный выбор';
    if (option.cost && s.money < option.cost) return `Нужно ${option.cost} зм`;
    const closed=option.move&&N.moveLock(s,s.place);
    if(closed)return closed;
    if (option.require && !option.require(s)) return option.lock || 'Недоступно';
    return '';
  }
  function modifier(s, skill) {
    let value = Math.floor(s.skills[skill] / 10);
    if (s.health < 30 && ['combat', 'craft'].includes(skill)) value -= 2;
    if (s.spirit < 25) value -= 1;
    if (skill === 'combat' && s.conditions.includes('limp')) value -= 1;
    if (skill === 'combat' && s.conditions.includes('hand') && !s.flags.prosthesis) value -= 2;
    return value;
  }
  function odds(s, option) {
    if (!option.check) return null;
    const [skill, dc] = option.check;
    const mod = modifier(s, skill);
    const p = clamp((21 + mod - dc) / 20, .05, .95);
    return Math.round((option.stylish && s.style >= 20 ? 1 - (1 - p) ** 2 : p) * 100);
  }
  function choose(s, index) {
    const e = event(s);
    if (!s.alive || !e || !Number.isInteger(index)) return false;
    const option = e.choices[index];
    if (!option || choiceLock(s, option)) return false;
    const changes = apply(s, option.effects);
    let check = null, passed = true;
    if (option.check) {
      const [skill, dc] = option.check;
      const rolls = [1 + Math.floor(random(s) * 20)];
      if (option.stylish && s.style >= 20) rolls.push(1 + Math.floor(random(s) * 20));
      const roll = Math.max(...rolls), mod = modifier(s, skill);
      passed = roll === 20 || (roll !== 1 && roll + mod >= dc);
      check = { skill, dc, rolls, roll, modifier: mod, passed };
      changes.push(...apply(s, passed ? option.success : option.failure));
    }
    if (option.condition) addCondition(s, option.condition);
    if (!passed && option.conditionOnFail) addCondition(s, option.conditionOnFail);
    if (option.set) Object.assign(s.flags, option.set);
    if(isRomance(e.id))L.resolveRomance(s,e,index);
    if(e.id==='v6-person')L.resolvePerson(s,e,index);
    L.sync(s, livingContext);
    if (option.setPath) s.path = option.setPath;
    if(option.setPath==='farmer')s.upbringing.farmed=true;
    U.resolve(s,livingContext,e,option);
    const nextDestination=H.resolve(s,livingContext,e,option);
    if(e.id==='adult')record(s,'Первая работа',`${job(s)}. Новый распорядок и доход видны во вкладке «Работа».`,'path');
    if (option.schedule) s.scheduled.push({ id: option.schedule.id, due: s.turn + option.schedule.after });
    if (option.move) {
      R.legacyMove(s,livingContext);
    }
    R.resolve(s,livingContext,e,index,passed);
    F.resolve(s,livingContext,e,index,passed);
    P.resolve(s,livingContext,e,index,passed);
    I.resolve(s,livingContext,e,index);
    N.resolve(s,e,option,passed);
    T.resolve(s,livingContext,e,option);
    B.resolve(s,livingContext,e,option);
    if (s.craving >= 60 && !s.conditions.includes('dependency')) addCondition(s, 'dependency');
    const text = (!passed&&option.failureOutcome) || option.outcome || (check ? (passed ? 'Получилось. Ваши усилия изменили исход.' : 'В этот раз не получилось. История продолжается.') : 'Решение принято. Из таких моментов складывается жизнь.');
    record(s, e.title, `${option.label}. ${text}`, e.tag === 'Последствия' ? 'consequence' : 'choice', changes);
    s.resolution = { title: option.label, text, changes, check };
    s.pending = null;
    s.nextDecisionTurn = s.turn + 4 + Math.floor(random(s) * 5);
    checkDeath(s);
    if(nextDestination&&!F.bound(s))R.requestMove(s,livingContext,nextDestination);
    return true;
  }
  const familyDue = s => F.bound(s)||R.inPrison(s)||R.travelling(s)?0:H.obligations(s);
  function budget(s) {
    if (s.age < 16) return { income: 0, expense: 0, interest: 0, net: 0 };
    const p = C.paths[s.path], f = C.foci[s.focus];
    const worldMods = modifiers(s);
    const skill = s.path === 'adventurer' || s.path === 'hero' ? Math.max(s.skills.combat, s.skills.arcana) : s.skills[p.skill];
    let income = p.income * (.8 + Math.min(skill,70) / 250) * f.income;
    if(U.dayLabor(s))income*=.75;
    if (s.health < 35) income *= .65;
    const physical = ['farmer', 'common', 'mercenary', 'adventurer', 'hero'].includes(s.path);
    if (s.conditions.includes('limp') && ['mercenary', 'adventurer', 'hero'].includes(s.path)) income *= .85;
    if (physical && s.conditions.includes('hand')) income *= s.flags.prosthesis ? .94 : .8;
    if (s.flags.land) income += 5;
    if (s.world.road !== 'open' && ['farmer', 'mercenary', 'adventurer', 'hero'].includes(s.path)) income *= s.world.road === 'damaged' ? .9 : .95;
    income *= 1 + (s.world.prosperity - 55) / 1000;
    income *= worldMods[s.path];
    if (s.hobbies.pace === 'devoted' && s.hobbies.active.length) income *= .94;
    if (s.weather === 'famine' && s.path === 'farmer') income *= .7;
    const livingPrices = .4 + .45 * worldMods.food + .15 * worldMods.fuel;
    const luxuryCost = s.path === 'noble' ? Math.round(7 * (worldMods.luxury - 1)) : 0;
    const deliveryCost = ['mercenary', 'adventurer', 'hero'].includes(s.path) ? Math.round(3 * (worldMods.delivery - 1)) : 0;
    let expense = Math.max(0, Math.round(p.expense * place(s).cost * livingPrices * (s.weather === 'famine' ? 1.35 : 1) * (s.world.market === 'shortage' ? 1.12 : 1) + B.expense(s) + (s.world.road === 'damaged' ? 2 : 0) + luxuryCost + deliveryCost));
    const career=P.finances(s,livingContext);
    const local=R.budget(s,livingContext,income*(1-career.time)+career.income,expense+career.expense),financial=F.budget(s,livingContext,local.income,local.expense);income=Math.round(financial.income);expense=Math.round(financial.expense)+familyDue(s);
    const interest = F.interest(s);
    return { income, expense, interest, net: income - expense - interest };
  }
  function checkDeath(s) {
    if (!s.alive || s.health > 0) return;
    endLife(s, s.conditions.length ? 'Организм не справился с болезнями и пережитым.' : 'Здоровье иссякло.');
  }
  function endLife(s, cause) {
    s.alive = false; s.pending = null;
    s.end = { cause, age: s.age, title: s.renown >= 50 ? 'Имя, которое будут помнить' : s.support >= 65 ? 'Жизнь, в которой были близкие' : s.money >= 150 ? 'Свой дом в большом мире' : 'Одна неповторимая жизнь' };
    record(s, 'Последняя страница', cause, 'end');
  }
  function advance(s) {
    if (!s.alive || s.pending) return false;
    s.resolution = null; s.actions = []; s.socialUsed = []; s.turn++;
    if (s.age < 16) {
      s.birthStarted=true;
      const trained=s.age>=6;
      s.age++; s.clock += 12;
      U.childhoodYear(s,livingContext);
      if(trained){
        const changes=apply(s,annualLearning(s));
        if(changes.length)record(s,'Чему научил прошедший год',`${C.education[s.education]?.name||'Занятия дома'}. Главное занятие — «${C.foci[s.focus].name}».`,'training',changes,true);
      }
      background(s);
      selectEvent(s); return true;
    }
    s.clock += 3 - s.month; s.month = 0;
    s.season = (s.season + 1) % 4;
    if (s.season === 0) s.age++;
    if (s.turn >= s.weatherUntil && s.weather !== 'calm') {
      s.weather = 'calm'; record(s, 'Возвращение к обычной жизни', 'Цены и дороги понемногу приходят в норму.', 'world');
    }
    if (s.weather === 'calm' && random(s) < .035) {
      s.weather = pick(s, ['famine', 'festival']); s.weatherUntil = s.turn + 4;
      record(s, s.weather === 'famine' ? 'Скудный урожай' : 'Городской праздник', s.weather === 'famine' ? 'Еда дорожает на 35%, фермерский доход падает на 30%. Это продлится четыре сезона.' : 'Город готовится к торжествам. Впереди четыре сезона более оживлённой жизни.', 'world');
    }
    const b = budget(s); s.lastBudget = { ...b };
    const dueToFamily=familyDue(s);
    if(dueToFamily)H.season(s,livingContext);
    s.debt += b.interest;
    s.lifetimeEarned += b.income;
    apply(s, { money: b.income - b.expense });
    if (s.debt > 0 && s.money > 15 && !F.bound(s)) {
      const payment = Math.min(s.debt, s.money - 15,F.paymentLimit(s)); s.debt -= payment; s.money -= payment; s.lastBudget.repaid = payment;
    }
    F.account(s,livingContext,s.lastBudget);
    const f = C.foci[s.focus];
    const effects = { health: (f.health || 0) - (s.age > species(s).lifespan * .65 ? 1 : 0), spirit: f.spirit || 0, support: f.support || 0 };
    if(s.roads.housing==='shelter'&&!R.travelling(s)&&!R.inPrison(s)){effects.health-=1;effects.spirit-=2;}
    if (s.focus === 'work') effects[C.paths[s.path].skill] = passiveGain(s,C.paths[s.path].skill,2,38);
    if (s.focus === 'balance') effects[C.paths[s.path].skill] = passiveGain(s,C.paths[s.path].skill,1,25);
    if (f.skill) {
      const current=s.skills[f.skill];
      const factor=modifiers(s)[{magic:'magic',study:'learning',society:'society',craft:'craft'}[s.focus]]||1;
      const lesson=Math.max(1,Math.round(f.gain*factor));
      const progress=current<35?lesson:current<55?1:s.season===0?1:0;
      if (f.cost && s.money < f.cost) effects[f.skill] = passiveGain(s,f.skill,1,30);
      else {
        effects[f.skill] = passiveGain(s,f.skill,progress,75);
        if (f.cost && effects[f.skill]) effects.money = -f.cost;
      }
    }
    if((R.inPrison(s)||F.bound(s))&&['magic','combat'].includes(s.focus)){effects[f.skill]=passiveGain(s,f.skill,1,22);delete effects.money;}
    const training=apply(s, effects).filter(change=>owns(C.skillNames,change.key));
    if(training.length)record(s,'Практика за сезон',`Занятие «${f.name}» принесло результат.`,'training',training,true);
    if (s.weather === 'festival') apply(s, { spirit: 1, society: 1 });
    if (s.money === 0 && b.net < 0) apply(s, { health: -2, spirit: -2 });
    for (const id of [...s.conditions]) {
      const c = C.conditions[id];
      if (id === 'chronic' && s.flags.managed) continue;
      apply(s, { health: c.health || 0, spirit: c.spirit || 0, money: -(c.cost || 0) });
      if (id === 'limp' && s.focus === 'rest' && random(s) < .25) {
        s.conditions = s.conditions.filter(x => x !== id);
        record(s, 'Возвращается подвижность', 'Восстановление помогло. Нога больше не мешает работе.', 'health');
      }
      if (id === 'trauma' && s.focus === 'society' && s.support > 45 && random(s) < .22) {
        s.conditions = s.conditions.filter(x => x !== id);
        record(s, 'Дышать стало легче', 'Время и поддержка помогли справиться с последствиями потрясения.', 'health');
      }
    }
    s.flags.managed = false;
    if (!s.conditions.includes('dependency')) s.craving = Math.max(0, s.craving - 1);
    if (s.debt > 120) apply(s, { spirit: -2 });
    if (s.flags.partner) apply(s, { spirit: 1 });
    record(s, `${seasons[s.season]} · ${1492 + s.age} ЛД`, `${job(s)}. Доход ${b.income} зм, расходы ${b.expense} зм${dueToFamily?` (включая ${dueToFamily} зм поручителю)`:''}${b.interest ? `, проценты ${b.interest} зм` : ''}.`, 'season',[],true);
    checkDeath(s);
    if (!s.alive) return true;
    if (s.age > species(s).lifespan * .78 && random(s) < .002 + Math.max(0, s.age / species(s).lifespan - .78) * .13) {
      endLife(s, 'Жизнь завершилась в преклонном возрасте.'); return true;
    }
    if (s.age > species(s).lifespan * 1.2) { endLife(s, 'Завершилась долгая жизнь.'); return true; }
    background(s);
    selectEvent(s);
    return true;
  }
  // One narrative tick is a childhood year or an adult month. Settlement remains seasonal.
  function tick(s) {
    if (!s.alive || s.pending) return false;
    if (s.age < 16 || s.month === 2) return advance(s);
    s.month++; s.clock++; s.resolution = null;
    background(s);
    if(s.alive&&!F.bound(s)){
      const custom=F.nextEvent(s)||R.nextEvent(s);
      if(custom)enter(s,custom);
      else if(!R.inPrison(s)&&!R.travelling(s)){
        const localEvent=N.nextEvent(s,livingContext)||T.nextEvent(s,livingContext);
        if(localEvent)enter(s,localEvent);
        else if(!L.offer(s,livingContext)){
          const next=B.nextEvent(s,livingContext)||P.nextEvent(s);
          if(next)enter(s,next);
        }
      }
    }
    return true;
  }
  function observeDecision(s) {
    const e = event(s);
    if (!e || !s.alive) return false;
    if(isRomance(e.id)||I.isEvent(e.id)||B.isTalk(e.id)){
      const choice=B.isTalk(e.id)?e.choices.length-1:I.isEvent(e.id)&&I.observesAcceptance(s)?0:1;
      const done=choose(s,choice);
      if(done)s.history.at(-1).kind='autopilot';
      return done;
    }
    const skill = C.foci[s.focus].skill || C.paths[s.path].skill;
    const choices = e.choices.map((o, index) => {
      if (choiceLock(s, o)) return null;
      // A requested journey should continue in observation mode when passage is possible.
      if (e.id === 'v4-road-plan' && index < 2) return { index, score: 100 - index };
      const costs = o.cost || 0;
      const risk = o.check ? 100 - odds(s, o) : 0;
      const injury = o.condition ? 10 : 0;
      const benefit = (o.effects?.[skill] || 0) * 2 + (o.effects?.health || 0) + (o.effects?.support || 0) + (o.effects?.spirit || 0) - (o.effects?.craving || 0);
      const temperament = (s.personality.includes('generous') ? (o.effects?.support || 0) : 0) + (s.personality.includes('ambitious') ? (o.effects?.renown || 0) : 0);
      const commitment=P.isEvent(e.id)&&index===0?2:0;
      return { index, score: benefit + temperament + commitment - costs / (s.personality.includes('frugal') ? 2 : 3) - risk / (s.personality.includes('cautious') ? 6 : 10) - injury };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    if (!choices.length) return false;
    const done = choose(s, choices[0].index);
    if (done) {
      const entry = s.history.findLast(h => h.title === e.title && ['choice', 'consequence'].includes(h.kind));
      if (entry) entry.kind = 'autopilot';
    }
    return done;
  }
  const actions = {
    herbs: { name: 'Травник', cost: 8, text: '+8 здоровья; шанс 65% вылечить лихорадку или воспаление. Снимает хроническую боль на сезон.' },
    temple: { name: 'Храмовое лечение', cost: 24, text: '+18 здоровья. Лечит лихорадку и воспаление, снимает симптомы хронической боли на сезон.' },
    curse: { name: 'Снять проклятие', cost: 45, text: 'Убирает «Чужой шёпот»; душевные силы +8.' },
    recovery: { name: 'Поддержка и восстановление', cost: 5, text: '+5 душевных сил; привычка −12. При зависимости: три обращения в разные сезоны помогают восстановиться.' },
    outfit: { name: 'Обновить гардероб', cost: 12, text: 'Стиль +10; обаяние +2. От стиля 20: преимущество на светских проверках.' },
    prosthesis: { name: 'Заказать протез', cost: 45, text: 'Уменьшает ограничения из-за потери кисти.' },
    friends: { name: 'Вечер с близкими', cost: 3, text: 'Связи +6; душевные силы +4.' }
  };
  function actionCost(s, id) { return Math.max(0, Math.round((actions[id]?.cost || 0) * (['herbs','temple','curse'].includes(id) ? modifiers(s).healing*(s.economy.harsh?1.25:1) : ['outfit','prosthesis'].includes(id) ? modifiers(s).luxury : 1))); }
  function actionLock(s, id) {
    const a = owns(actions, id) ? actions[id] : null;
    if (!a) return 'Неизвестное действие';
    if (!s.alive) return 'История завершена';
    if (s.age < 16) return 'Доступно с 16 лет';
    if (s.pending) return 'Сначала примите решение в событии';
    if(F.bound(s)&&!['herbs','recovery'].includes(id))return 'В неволе доступны только помощь и простое лечение';
    if(R.actionLock(s,id))return R.actionLock(s,id);
    if (s.actions.includes(id)) return 'Уже использовано в этом сезоне';
    if (s.money < actionCost(s, id)) return `Нужно ${actionCost(s, id)} зм`;
    if (id === 'curse' && !s.conditions.includes('curse')) return 'Нет проклятия';
    if (id === 'prosthesis' && (!s.conditions.includes('hand') || s.flags.prosthesis)) return 'Сейчас не требуется';
    return '';
  }
  function act(s, id) {
    if (actionLock(s, id)) return false;
    s.actions.push(id); apply(s, { money: -actionCost(s, id) });
    let text = actions[id].text;
    if (id === 'herbs' || id === 'temple') {
      apply(s, { health: id === 'temple' ? 18 : 8 }); s.flags.managed = true;
      if (id === 'temple' || random(s) < .65) {
        s.conditions = s.conditions.filter(x => !['fever', 'infection', 'glass', 'cold', 'mist'].includes(x));
        N.reconcile(s);
        text = 'Лечение помогло: острые инфекции излечены. ' + text;
      } else text = 'Самочувствие лучше, но болезнь пока остаётся. ' + text;
    }
    if (id === 'curse') { s.conditions = s.conditions.filter(x => x !== 'curse'); apply(s, { spirit: 8 }); }
    if (id === 'outfit') apply(s, { style: 10, society: 2 });
    if (id === 'friends') apply(s, { support: 6, spirit: 4 });
    if (id === 'prosthesis') s.flags.prosthesis = true;
    if (id === 'recovery') {
      apply(s, { spirit: 5, craving: -12 });
      if (s.conditions.includes('dependency')) {
        s.flags.sobriety++;
        if (s.flags.sobriety >= 3) {
          s.conditions = s.conditions.filter(x => x !== 'dependency'); s.craving = 15; s.flags.sobriety = 0;
          text = 'Восстановление дало результат. Зависимость больше не определяет ваши дни. Поддержка по-прежнему важна.';
        } else text = `Шаг ${s.flags.sobriety} из 3. Поддержка помогает продолжать восстановление.`;
      }
    }
    record(s, actions[id].name, text, 'care');
    s.resolution = { title: actions[id].name, text, changes: [], check: null };
    return true;
  }
  function exportSave(s) { return JSON.stringify(s, null, 2); }
  function importSave(raw) {
    if (typeof raw !== 'string' || raw.length > 12000000) throw new Error('Файл слишком большой');
    let s;
    try { s = JSON.parse(raw); } catch { throw new Error('Это не файл сохранения JSON'); }
    const fail = () => { throw new Error('Сохранение повреждено или создано в другой версии игры'); };
    if (!s || ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, VERSION].includes(s.version) || typeof s.name !== 'string' || s.name.length > 40 ||
      !owns(C.paths, s.path) || !owns(C.foci, s.focus) || !C.species.some(x => x.id === s.species) ||
      !C.origins.some(x => x.id === s.origin) || !C.places.some(x => x.id === s.place)) fail();
    const numeric = { seed: [0, 4294967295], rng: [0, 4294967295], age: [0, 1000], season: [0, 3], turn: [0, 10000], money: [0, 10000000], debt: [0, 10000000], health: [0, 100], spirit: [0, 100], support: [0, 100], renown: [-30, 100], style: [0, 100], craving: [0, 100], weatherUntil: [0, 10000], lifetimeEarned: [0, 10000000] };
    for (const [k, [min, max]] of Object.entries(numeric)) if (!Number.isInteger(s[k]) || s[k] < min || s[k] > max) fail();
    if (typeof s.alive !== 'boolean' || typeof s.dark !== 'boolean' || !['calm', 'famine', 'festival'].includes(s.weather)) fail();
    if (!s.skills || Object.keys(C.skillNames).some(k => !Number.isInteger(s.skills[k]) || s.skills[k] < 0 || s.skills[k] > 100)) fail();
    const flags = s.flags;
    if (!flags || typeof flags !== 'object' || (flags.partner !== null && (typeof flags.partner !== 'string' || flags.partner.length > 40)) || !Number.isInteger(flags.sobriety) || flags.sobriety < 0 || flags.sobriety > 3) fail();
    if(s.version<3&&![null,'Рен'].includes(flags.partner))fail();
    for (const k of ['child', 'land', 'pact', 'prosthesis', 'managed']) if (typeof flags[k] !== 'boolean') fail();
    if (!Array.isArray(s.conditions) || s.conditions.length > 10 || s.conditions.some(k => !owns(C.conditions, k)) || new Set(s.conditions).size !== s.conditions.length) fail();
    for (const k of ['seen', 'recent']) if (!Array.isArray(s[k]) || s[k].length > 100 || s[k].some(id => !knownEvent(id))) fail();
    if (!Array.isArray(s.actions) || s.actions.some(k => !owns(actions, k) && !['path','practice'].includes(k))) fail();
    if (!Array.isArray(s.scheduled) || s.scheduled.length > 200 || s.scheduled.some(e => !e || !C.events.some(x => x.followup && x.id === e.id) || !Number.isInteger(e.due) || e.due < 0)) fail();
    if (s.pending !== null && !knownEvent(s.pending)) fail();
    if (!s.alive && (!s.end || typeof s.end.title !== 'string' || typeof s.end.cause !== 'string')) fail();
    if (!Array.isArray(s.history) || s.history.length > 50000 || s.history.some(h => !h || !Number.isInteger(h.age) || !Number.isInteger(h.season) || typeof h.title !== 'string' || typeof h.text !== 'string' || typeof h.kind !== 'string' || !Array.isArray(h.changes) || h.changes.some(c => !c || typeof c.key !== 'string' || !Number.isFinite(c.value)))) fail();
    if (s.version === 1) {
      s.version = 2; s.month = 0; s.clock = s.age * 12 + s.season * 3; s.nextDecisionTurn = s.turn + 4;
      s.backgroundQueue = []; s.newsSeen = []; s.ambientRecent = []; s.lastNews = null; s.world = initialWorld(s.place); s.world.nextNews = s.clock + 3;
      for (const h of s.history) { h.month = 0; h.clock = 0; }
      if (s.pending === 'birth' || (s.pending && !important.has(s.pending) && !event(s)?.followup)) {
        if(!C.events.some(e=>e.id===s.pending))fail();
        const e = event(s); record(s, e.title, e.text, 'observation'); s.pending = null;
      }
    }
    for (const [key, max] of [['month', 2], ['clock', 20000], ['nextDecisionTurn', 10020]]) if (!Number.isInteger(s[key]) || s[key] < 0 || s[key] > max) fail();
    const w = s.world;
    if (!w || !C.places.some(p => p.id === w.place) || !['open', 'damaged', 'repair'].includes(w.road) || !['steady', 'shortage'].includes(w.market)) fail();
    for (const k of ['prosperity', 'safety']) if (!Number.isFinite(w[k]) || w[k] < 0 || w[k] > 100) fail();
    if (!Number.isInteger(w.nextNews) || w.nextNews < 0 || w.nextNews > 20020) fail();
    if (!Array.isArray(s.backgroundQueue) || s.backgroundQueue.length > 50 || s.backgroundQueue.some(q => !q || !owns(W.followups, q.id) || !Number.isInteger(q.due) || q.due < 0 || q.due > 20020 || !C.places.some(p => p.id === q.place))) fail();
    if (!Array.isArray(s.newsSeen) || s.newsSeen.some(id => !W.news.some(n => n.id === id)) || !Array.isArray(s.ambientRecent) || s.ambientRecent.length > 8 || s.ambientRecent.some(id => typeof id !== 'string')) fail();
    if (s.lastNews !== null && !W.news.some(n => n.id === s.lastNews)) fail();
    if (s.history.some(h => !Number.isInteger(h.month) || h.month < 0 || h.month > 2 || !Number.isInteger(h.clock) || h.clock < 0)) fail();
    if (s.version === 2) { const rng = s.rng; L.initialize(s, livingContext); s.rng = rng; s.version = 3; }
    if(s.version===3){R.initialize(s);s.version=4;}
    if(s.version===4){if(!s.roads.housing){s.roads.housing='family';s.roads.lastHousingTurn=-1;}F.initialize(s);s.version=5;}
    if(s.version===5) {
      if(!Array.isArray(s.people))fail();
      s.sex=s.seed%2?'female':'male';
      s.birthStarted=true;
      s.education=null;
      s.pendingPerson=null;
      s.relationship={proposal:null,sharedHome:s.people.some(n=>n?.alive&&n.name===flags.partner&&n.place===s.place),nextOffer:0};
      s.people.forEach((n,i)=>{
        if(!n||typeof n!=='object')fail();
        n.sex=['parent-a','sera'].includes(n.id)?'female':['parent-b','iven','ren'].includes(n.id)?'male':(s.seed+i)%2?'female':'male';
      });
      s.version=6;
    }
    if(s.version===6){U.initialize(s,livingContext,null,true);s.version=7;}
    if(s.version===7){P.initialize(s);s.version=8;}
    if(s.version===8){I.initialize(s);s.version=9;}
    if(s.version===9){s.river=null;s.version=10;}
    if(s.version===10){N.initialize(s);s.version=11;}
    if(s.version===11){B.initialize(s);s.strike=null;s.version=VERSION;}
    if (!L.valid(s, livingContext)) fail();
    if(!R.valid(s,livingContext))fail();
    if(!F.valid(s))fail();
    if(!U.valid(s))fail();
    if(!P.valid(s,livingContext))fail();
    if(!I.valid(s,livingContext))fail();
    if(!H.valid(s,livingContext))fail();
    if(!N.valid(s,livingContext))fail();
    if(!B.valid(s)||!T.valid(s,livingContext))fail();
    if(!owns(L.sexes,s.sex)||s.people.some(n=>!owns(L.sexes,n.sex))||typeof s.birthStarted!=='boolean'||(s.education!==null&&!owns(C.education,s.education)))fail();
    const rel=s.relationship;
    if(!rel||typeof rel.sharedHome!=='boolean'||(rel.sharedHome&&!L.partner(s))||!Number.isInteger(rel.nextOffer)||rel.nextOffer<0||rel.nextOffer>20020)fail();
    if(s.pending==='v6-proposal'?!L.romanceEligible(s,s.people.find(n=>n.id===rel.proposal)):rel.proposal!==null)fail();
    if(s.pending==='v6-person'?!s.people.some(n=>n.id===s.pendingPerson&&n.met&&n.alive):s.pendingPerson!==null)fail();
    // Resolution and budget are display-only; recompute rather than trust imported nested objects.
    s.resolution = null; s.lastBudget = null;
    return s;
  }
  function interact(s,id,type){
    if(F.bound(s)&&!['talk','help'].includes(type))return false;
    if(R.socialLock(s,id,type))return false;
    const n=s.people.find(n=>n.id===id),remote=n&&(n.place!==s.place||R.inPrison(s)||R.travelling(s)||F.bound(s));
    const done=L.interact(s,livingContext,id,type);
    if(done&&remote){const h=s.history.at(-1);h.text='Переписка на расстоянии. '+h.text;const m=n.memories.at(-1);if(m)m.text=h.text;}
    return done;
  }
  const api = { content: C, worldContent: W, expansion: L.data, peopleRoles: L.roles, roleName:L.roleName, sexes:L.sexes, partner:L.partner, household:L.household, isRomance, seasons, create, event, species, origin, place, job, focusLock, setFocus, practiceLock, practiceGain, practice, pathLock, setPath, choiceLock, choose, advance, tick, observeDecision, budget, modifier, odds, actions, actionCost, actionLock, act, exportSave, importSave,
    worldModifiers: modifiers, startSaga: (s, id) => L.startSaga(s, livingContext, id),
    hobbyLock: (s, id) => L.hobbyLock(s, id), setHobby: (s, id) => L.setHobby(s, livingContext, id),
    interactions: L.interactions, interactionCost: (s, type) => L.interactionCost(s, type), interactionLock: (s,id,type) => F.bound(s)&&!['talk','help'].includes(type)?'В неволе доступны письма':R.socialLock(s,id,type)||L.interactionLock(s,id,type), interact,
    ventures:R.data,inPrison:R.inPrison,travelling:R.travelling,
    route:(s,id)=>R.route(s,livingContext,id),moveLock:(s,id)=>F.bound(s)?'Пока вы в неволе':R.moveLock(s,livingContext,id),requestMove:(s,id)=>!F.bound(s)&&R.requestMove(s,livingContext,id),
    housingLock:(s,id)=>F.bound(s)?'Пока вы в неволе':R.housingLock(s,livingContext,id),changeHousing:(s,id)=>!F.bound(s)&&R.changeHousing(s,livingContext,id),
    guildLock:(s,id)=>F.bound(s)?'Пока вы в неволе':R.guildLock(s,livingContext,id),joinGuild:(s,id)=>!F.bound(s)&&R.joinGuild(s,livingContext,id),leaveGuild:(s,id)=>!F.bound(s)&&R.leaveGuild(s,livingContext,id),
    sportLock:(s,id)=>F.bound(s)?'Пока вы в неволе':R.sportLock(s,id),setSport:(s,id)=>!F.bound(s)&&R.setSport(s,livingContext,id),contestLock:s=>F.bound(s)?'Пока вы в неволе':R.contestLock(s),compete:s=>!F.bound(s)&&R.compete(s,livingContext),
    dealLock:(s,id)=>F.bound(s)?'Пока вы в неволе':R.dealLock(s,id),deal:(s,id)=>{if(F.bound(s))return false;const done=R.deal(s,livingContext,id);checkDeath(s);return done;},appeal:s=>R.appeal(s,livingContext),
    loans:F.offers,bound:F.bound,loanLock:F.loanLock,borrow:(s,id)=>F.borrow(s,livingContext,id),repayLoan:(s,id)=>F.repay(s,livingContext,id),
    buyLand:s=>F.buyLand(s,livingContext),
    captiveAction:(s,id)=>{const done=F.captiveAction(s,livingContext,id);checkDeath(s);return done;},laborLock:F.laborLock,buyLabor:(s,free)=>F.buyLabor(s,livingContext,free),holdingAction:(s,id,action)=>F.holdingAction(s,livingContext,id,action),
    venueLock:(s,type)=>F.venueLock(s,livingContext,type),venue:(s,type)=>F.venue(s,livingContext,type) };
  Object.assign(api,{wealthTiers:U.tiers,familyTier:U.tier,tuition:(s,id)=>U.fee(s,livingContext,id),
    enrollmentLock:s=>U.enrollmentLock(s,livingContext),requestEnrollment:s=>U.requestEnrollment(s,livingContext),
    lifeThread:s=>H.note(s,livingContext),isLifeThread:H.isEvent,
    localSituation:N.note,isLocalEvent:N.isEvent,
    familyLock:s=>B.lock(s,livingContext),requestFamily:s=>B.request(s,livingContext),familyNote:B.note,
    children:B.children,isFamilyTalk:B.isTalk,isFamilyEvent:B.isEvent,strikeNote:T.note,isStrikeEvent:T.isEvent,
    farmDeposit:U.farmDeposit,familyPayment:s=>U.familyPayment(s,livingContext)});
  Object.assign(api,{careerContent:P.entries,careerGroups:P.groups,careerThresholds:P.thresholds,activeCareer:P.active,
    careerName:P.careerName,isCareerEvent,isCareerInvitation:I.isEvent,careerFinances:s=>P.finances(s,livingContext),
    careerLock:(s,id)=>P.startLock(s,livingContext,id),startCareer:(s,id)=>P.start(s,livingContext,id),
    pauseCareer:s=>P.pause(s,livingContext)});
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Fate = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
