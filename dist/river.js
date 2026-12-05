(function (root) {
  'use strict';
  const EVENT = 'v10-river-family';
  const RETURN = 'v10-river-return';
  const routes = ['home', 'school', 'sponsor'];
  const isEvent = id => id === EVENT || id === RETURN;
  const person = (s, id) => s.people.find(n => n.id === id);
  const atHome = (s, n) => n?.alive && n.met && n.place === s.place;
  const city = (s, c) => c.places.find(p => p.id === s.river.target).name;

  function tick(s, c) {
    const story = s.river;
    if (story) {
      if (s.age === story.age + 2 && s.month === 0 && s.season === 0) {
        const mother = person(s, 'parent-a');
        if (mother?.alive) {
          mother.job = 'Работа у речных складов';
          c.record(s,'На складах снова платят',`${mother.name} получила работу у реки. Семейный заработок постепенно восстанавливается.`,'upbringing');
        }
      }
      if (!story.moved && s.age >= story.age + 3) {
        const friend = person(s, 'tavi');
        if (atHome(s, friend) && c.delayRiverMove(s,friend)) return;
        story.moved = true;
        if (atHome(s, friend) && friend.role === 'friend' && s.place === story.home) {
          friend.place = story.target;
          friend.job = 'Помощник в городской канцелярии';
          const text = `В городе разбирают старые списки грузов и прав на землю. ${friend.name} берётся за работу в канцелярии и обещает писать.`;
          c.record(s, `${friend.name} уезжает в город`, text, 'person');
          c.remember(s, friend, text);
        }
      }
      if (story.offerUntil && s.clock >= story.offerUntil && !story.hired) {
        story.offerUntil = 0;
        c.record(s, 'Место в канцелярии занято', 'В городе дождались конца обещанного срока и наняли другого писаря.', 'upbringing');
      }
      return;
    }
    const place = c.place(s);
    const parent = person(s, 'parent-a');
    if (!place.parent || s.age < 9 || s.age === 10 || s.age > 12 || !atHome(s, parent) || !atHome(s, person(s, 'tavi'))) return;
    const onset = 9 + s.seed % 4;
    const planned = (Math.imul(s.seed ^ (s.seed >>> 16),0x9e3779b1) >>> 0) % 100 < 42 && s.age >= onset;
    if (!s.sagas.some(a => a.id === 'river-shallows') && (!planned || !c.startRiverSaga(s))) return;
    s.river = {age:s.age,home:s.place,target:place.parent,route:null,moved:false,dues:0,offerUntil:0,hired:false};
    parent.job = 'Подённая работа после закрытия пристани';
    c.reserve(s, -8);
    const text = `Баржи встали. ${parent.name} работала у пристани и осталась без жалованья. Из семейного запаса ушло 8 зм. В ближайшие два года дом будет недополучать по 5 зм.`;
    c.record(s, 'Пристань осталась без работы', text, 'upbringing');
    c.remember(s, parent, text);
  }

  function nextEvent(s) {
    const story = s.river;
    if (story?.route === null && s.age < 16) return EVENT;
    if (story?.route === 'home' && s.age === story.age + 2 && s.education === 'work' && !s.seen.includes(RETURN)) return RETURN;
    return null;
  }
  const familyLoss = s => s.river && s.age > s.river.age && s.age <= s.river.age + 2 ? 5 : 0;
  const dutyUntil = s => s.river?.route === 'home' && s.age < s.river.age + 2 ? s.river.age + 2 : 0;
  const obligations = s => s.river?.dues ? 4 : 0;

  function event(s,c) {
    if (!s.river) return null;
    if (s.pending === RETURN) {
      const education = c.schoolEvent(s, RETURN);
      return {...education,title:'Снова можно учиться',
        text:`Работа у реки оживает. Дома снова могут обойтись без ваших ежедневных поручений. ${education.text}`};
    }
    const mother = person(s, 'parent-a');
    const friend = person(s, 'tavi');
    const patron = person(s, 'family-contact');
    const end = s.river.age + 2;
    const choices = [
      {label:'Помогать маме с хозяйством',hint:`До ${end} лет. В семейный запас по 5 зм в год, для личной практики останется меньше времени.`,
        education:'work',riverRoute:'home',effects:{craft:1},outcome:'Вы берёте на себя часть хозяйства. Вдвоём с другом записываете, кому сколько заплатили за разгрузку.'},
      {label:'Взять бесплатное место при храме',hint:'Занятия грамотой продолжатся. Семье придётся обойтись без вашего заработка.',
        education:'grant',riverRoute:'school',effects:{letters:1},outcome:`В храме дают место. ${friend.name} приносит обрывки старых грузовых списков, на которых вы учитесь читать.`}
    ];
    if (atHome(s, patron) && c.familyRank(s) >= 4) {
      const reserve=Math.min(12,400-s.upbringing.reserve);
      const pocket=12-reserve;
      const allocation=pocket?`${reserve} зм в запас семьи, ${pocket} зм вам`:'12 зм в запас семьи';
      choices.push({label:`Принять поручительство от ${patron.name}`,hint:`Частные уроки и аванс (${allocation}). Из первых четырёх обычных жалований — по 4 зм.`,
        education:'tutor',riverRoute:'sponsor',riverReserve:reserve,effects:{letters:2,money:pocket},outcome:`Семья получает аванс под ваше будущее жалованье. ${patron.name} записывает условия при вас.`});
    }
    return {id:EVENT,tag:'Семья и достаток',title:'Кому идти на пристань',
      text:`Место за партой пока держат за вами. ${mother.name} может брать заказы в соседних дворах, если кто-то поможет с домом. ${friend.name} ждёт вашего решения у ворот. В запасе семьи ${s.upbringing.reserve} зм, долг — ${s.upbringing.debt} зм.`,choices};
  }

  function firstJob(s, c, base) {
    const story = s.river;
    if (!story?.moved) return base;
    const friend = person(s, 'tavi');
    if (!friend?.alive || friend.place !== story.target) return base;
    const to = city(s, c);
    const local = s.place === story.target;
    const needed = story.route === 'home' ? 12 : 14;
    const lead = story.route === 'home' ? 'В письме — воспоминание о ваших первых списках грузов.' : 'В письме — воспоминание о том, как вы разбирали списки грузов после уроков.';
    const offer = {label:`Ответить на письмо от ${friend.name}`,hint:`Грамота от ${needed}. ${local?'Работа в канцелярии.':'Место помощника писаря ждёт в городе два года. Дорогу и ночлег надо устроить.'}`,
      require:state=>state.skills.letters>=needed,lock:`Нужна грамота от ${needed}`,riverJob:true,
      setPath:local?'clerk':'common',dayLabor:!local&&base.choices[0].dayLabor,effects:{support:2},
      outcome:local?`Вы встречаетесь с ${friend.name} в канцелярии и приступаете к работе.`:`В канцелярии ждут вас до ${s.age+2} лет. Пока можно брать работу дома. По приезде ${friend.name} представит вас старшему писарю.`};
    return {...base,text:`${base.text} ${friend.name} пишет из города ${to}. ${lead} Теперь в канцелярии нужен помощник.`,choices:[...base.choices,offer]};
  }

  function arrival(s, c, base) {
    if (!base || base.id !== 'v4-road-work' || !s.river?.offerUntil || s.river.hired || s.place !== s.river.target) return base;
    const friend = person(s, 'tavi');
    if (!atHome(s, friend)) return base;
    return {...base,text:`${friend.name} ждёт у канцелярии с тем самым письмом, в котором обещано место. Можно пойти вместе или искать работу самостоятельно.`,
      choices:[...base.choices,{label:`Пойти в канцелярию с ${friend.name}`,hint:'Работа помощника писаря. Базовый доход 24 зм за сезон.',riverJob:true,setPath:'clerk',effects:{letters:1},outcome:'Старший писарь кладёт перед вами свежую стопку ведомостей. Среди них — список людей с вашей пристани.'}]};
  }

  function resolve(s, c, e, option) {
    const story = s.river;
    if (e.id === EVENT) {
      story.route = option.riverRoute;
      if (story.route === 'sponsor') {
        story.dues = 4;
        c.reserve(s,option.riverReserve);
      }
      const friend=person(s,'tavi');
      friend.trust=Math.min(100,friend.trust+(story.route==='home'?7:4));
      c.remember(s,friend,option.outcome);
    }
    if (!option.riverJob) return null;
    story.hired = s.place === story.target;
    story.offerUntil = story.hired ? 0 : s.clock + 24;
    c.remember(s, person(s, 'tavi'), story.hired?'Вы вместе побывали у старшего писаря.':'Вы договорились снова встретиться у канцелярии.');
    return story.hired ? null : story.target;
  }

  function season(s, c) {
    if (!s.river?.dues) return;
    if (--s.river.dues === 0) c.record(s, 'Расчёт за уроки', 'Вы перечислили последнюю часть аванса за учёбу. Семья поручителя получила 16 зм.', 'upbringing');
  }
  function note(s, c) {
    const story = s.river;
    if (!story) return '';
    if (story.offerUntil>s.clock) return `Место в канцелярии ждёт ещё ${story.offerUntil-s.clock} мес. Город — ${city(s,c)}.`;
    if (dutyUntil(s)) return `Вы обещали помогать семье до ${dutyUntil(s)} лет.`;
    if (s.age < 16 && s.age <= story.age + 1) return 'Пока пристань стоит, доход семьи меньше на 5 зм в год.';
    if (story.dues) return s.age < 16?'С началом взрослой жизни предстоит вернуть 16 зм поручителю.':`Поручителю осталось выплатить ${story.dues*4} зм.`;
    if (story.moved && s.age < 16 && person(s, 'tavi')?.place === story.target) return `${person(s,'tavi').name} пишет из города ${city(s,c)}.`;
    return '';
  }
  function valid(s, c) {
    const story = s.river;
    if (story === null) return !isEvent(s.pending);
    const home = c.places.find(p => p.id === story?.home);
    const int = (value,min,max) => Number.isInteger(value) && value>=min && value<=max;
    return Boolean(home?.parent && home.parent === story.target && int(story.age,9,Math.min(12,s.age)) &&
      [null,...routes].includes(story.route) && (story.route === null) === (s.pending === EVENT) &&
      (s.pending !== RETURN || story.route === 'home' && s.age === story.age + 2) &&
      typeof story.moved === 'boolean' && typeof story.hired === 'boolean' &&
      int(story.dues,0,4) && (story.dues === 0 || story.route === 'sponsor') &&
      int(story.offerUntil,0,20024) && (!story.hired || !story.offerUntil));
  }
  const api = {isEvent,tick,nextEvent,event,resolve,firstJob,arrival,familyLoss,dutyUntil,obligations,season,note,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateRiver=api;
})(typeof globalThis!=='undefined'?globalThis:this);
