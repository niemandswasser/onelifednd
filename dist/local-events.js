(function (root) {
  'use strict';
  const CRISIS = 'v11-local-crisis';
  const sicknesses = ['cold','mist'];
  const own = (object,key) => Object.hasOwn(object,key);
  const major = {
    raid:{
      village:true,dark:true,months:4,
      opening:['Разбойники требуют дань','Люди с тракта объявили, что теперь деревня должна им платить. До первых сборщиков остаётся месяц.'],
      decision:'Сход перед первой данью',
      text:'Староста ждёт, что решат жители. Можно заплатить за отсрочку, обратиться за помощью или поддержать тех, кто хочет отказаться от дани.',
      active:['Деревня под властью разбойников','Разбойники заняли двор старосты. С местных дворов собирают по 3 зм в месяц.'],
      relieved:['Деревня отказалась платить','Староста удержал сход вместе. Сборщиков прогнали, и теперь в деревне ждут отряд с тракта.'],
      ending:['Герои отбили деревню','Отряд приключенцев пришёл из города. Разбойники ушли с тракта, сборы прекратились. Староста снова открыл свой двор.'],
      resistedEnding:['Герои расчистили тракт','Приключенцы из города прогнали оставшихся разбойников. Деревня сохранила припасы и снова принимает возы.'],
      helpedEnding:['Герои отбили деревню','Гонец привёл отряд быстрее, чем ожидал староста. Разбойники отступили, а сход прекратил сбор дани.'],
      choices:[
        {label:'Согласиться на дань',hint:'Деревня получит короткую отсрочку от новых угроз. Сборы составят 3 зм в месяц.',stance:'pay',effects:{spirit:-2},outcome:'Вы соглашаетесь платить столько, сколько требуют, пока в деревню не придёт помощь.'},
        {label:'Попросить отряд героев о помощи',hint:'4 зм на гонца. Отряд придёт раньше. До его прибытия сборы продолжатся.',cost:4,stance:'aid',effects:{money:-4,support:3},outcome:'Гонец увозит просьбу старосты в город. До ответа жители собирают деньги на дань.'},
        {label:'Убедить сход держаться вместе',hint:'Обаяние, СЛ 12. Успех сорвёт сборы. При неудаче начнётся оккупация.',stance:'resist',check:['society',12],effects:{},success:{support:5,renown:3},failure:{spirit:-4,support:-2},
          outcome:'Сход отказывается от дани. Соседи обещают вместе дождаться помощи.',failureOutcome:'Соседи разошлись, и разбойники получили возможность занять деревню.'}
      ]
    },
    siege:{
      village:false,dark:true,months:4,
      opening:['Город готовится к осаде','К воротам подошло чужое войско. Через месяц стража закроет проезд. На рынке раскупают крупу и масло.'],
      decision:'Последний день открытых ворот',
      text:'Лавки ещё открыты. В лечебнице и городском складе ищут добровольцев. Впереди несколько месяцев без обычных поставок.',
      active:['Город в осаде','Ворота закрыты для новых поездок. Рынок торгует остатками, а привычная работа приносит меньше.'],
      ending:['Ворота снова открыты','Пришедшие на помощь отряды сняли осаду. Первые продовольственные обозы вошли в город.'],
      choices:[
        {label:'Купить припасы до закрытия ворот',hint:'9 зм сейчас. Запас уменьшит расходы на еду во время осады.',cost:9,stance:'stores',effects:{money:-9},outcome:'Дома есть запас крупы и топлива на несколько месяцев.'},
        {label:'Помочь в городском госпитале',hint:'Здоровье −2. Связи +4. Соседи поделятся частью пайка.',stance:'aid',effects:{health:-2,support:4},outcome:'В госпитале вас запомнили. Семье выделят часть общих запасов.'},
        {label:'Оставить деньги на жильё',hint:'Сохраните кошелёк. За продукты придётся платить по осадным ценам.',stance:'wait',effects:{},outcome:'Вы откладываете наличные на жильё. Ужин пока придётся искать на рынке.'}
      ]
    },
    epidemic:{
      months:5,
      opening:['Лекари предупреждают об эпидемии','В нескольких домах обнаружили туманную лихорадку. Храм готовит палаты и назначает время приёма.'],
      decision:'Пока на рынке ещё привычно',
      text:'Лекари ожидают тяжёлый месяц. В лавках сокращают смены. Соседи решают, кто поможет с покупками тем, кто останется дома.',
      active:['Эпидемия туманной лихорадки','Очереди у храма выросли. Торговля замедлилась, лечение подорожало. Заболеть могут и ваши близкие.'],
      ending:['Лихорадка идёт на спад','Новых больных стало меньше. Лавки возвращаются к обычным часам, в палатах ещё помогают выздоравливающим.'],
      choices:[
        {label:'Сократить смены и чаще оставаться дома',hint:'Меньше риска заболеть. Заработок дополнительно снизится до конца эпидемии.',stance:'rest',effects:{},outcome:'Вы договариваетесь о коротких сменах и оставляете больше времени на отдых.'},
        {label:'Помочь соседям с покупками',hint:'Связи +4. Больше встреч и выше риск заболеть.',stance:'aid',effects:{support:4},outcome:'Соседи оставляют у дверей записки с просьбами. Теперь у вас чаще есть дела снаружи.'},
        {label:'Продолжить обычную работу',hint:'Дополнительных расходов сейчас нет. Общий риск эпидемии сохраняется.',stance:'wait',effects:{},outcome:'Вы придерживаетесь привычного распорядка, пока хватает сил.'}
      ]
    },
    drought:{
      months:5,
      opening:['Колодцы мелеют','Дождей давно нет. Мельники предупреждают, что в этом сезоне зерна будет меньше.'],
      decision:'Запас на сухие месяцы',
      text:'Продавцы пока держат старую цену. Фермерам уже ясно, что часть урожая пропала. Семьи обсуждают, как прокормиться до нового обоза.',
      active:['Засуха и нехватка еды','Урожай погибает. Еда дорожает, фермеры теряют заработок. Тем, у кого пустой кошелёк и нет запасов, не хватает сил.'],
      ending:['Хлеб снова появился на рынке','После дождей заработали мельницы, а на рынок пришёл обоз. Пайки постепенно возвращаются к обычным.'],
      choices:[
        {label:'Запасти крупу до подорожания',hint:'8 зм сейчас. Запас защитит от голода и снизит расходы на еду.',cost:8,stance:'stores',effects:{money:-8},outcome:'Дома есть крупа. Теперь можно переждать самые дорогие месяцы.'},
        {label:'Помочь с общинной кухней',hint:'Здоровье −1. Семья получит пайки, которые смягчат нехватку еды.',stance:'aid',effects:{health:-1,support:3},outcome:'Соседи складывают припасы вместе. По вечерам у печи каждый получает порцию.'},
        {label:'Пока сохранить деньги',hint:'Запасов нет. При нехватке денег голод отнимет здоровье.',stance:'wait',effects:{},outcome:'Вы оставляете монеты на случай других расходов. Покупки ещё впереди.'}
      ]
    }
  };
  const outings = [
    {id:'v11-hunt-dog',group:'hunt',tag:'На охоте',title:'Пёс вернулся один',text:'Знакомый охотник не пришёл к ужину. Его пёс прибежал в деревню и не отходит от ворот.',choices:[
      {label:'Пойти со знакомыми на поиски',hint:'Бой, СЛ 11. При неудаче вернётесь без добычи и с ушибами.',check:['combat',11],effects:{},success:{support:5,renown:2},failure:{health:-5},outcome:'Вы нашли охотника живым. Пёс дождался его у ворот.',failureOutcome:'Охотник нашёл другой путь домой. Вы весь вечер ходили по лесу и ушиблись.'},
      {label:'Дождаться в деревне и приготовить ужин',hint:'2 зм на припасы. Связи +3.',cost:2,effects:{money:-2,support:3},outcome:'Соседи возвращаются с охотником. На всех хватает горячего ужина.'},
      {label:'Сообщить другим охотникам',hint:'Связи +1.',effects:{support:1},outcome:'Охотники идут за ним сами и к ночи возвращаются.'}
    ]},
    {id:'v11-hunt-sharing',group:'hunt',tag:'На охоте',title:'Добыча на троих',text:'Вы с соседями вернулись с охоты. У одного дома ждут дети, а другой рассчитывал продать свою долю и купить сапоги.',choices:[
      {label:'Отдать свою часть на общий ужин',hint:'Связи +5, душевные силы +2.',effects:{support:5,spirit:2},outcome:'Вечером на кухне помещаются все трое и ещё несколько соседей.'},
      {label:'Продать свою долю',hint:'Кошелёк +5 зм.',effects:{money:5},outcome:'Деньги пригодятся дома. На рынке вашу долю забирают до закрытия.'}
    ]},
    {id:'v11-hunt-fawn',group:'hunt',tag:'На охоте',title:'На тропе у ручья',text:'На охоте вы замечаете косулёнка, застрявшего у упавшего дерева. Добычи сегодня пока нет, а дорога домой долгая.',choices:[
      {label:'Помочь зверю выбраться',hint:'Ремесло, СЛ 10. Успех даст опыт и приободрит вас.',check:['craft',10],effects:{},success:{spirit:4,craft:1},failure:{health:-3},outcome:'Косулёнок вскочил и ушёл через ручей.',failureOutcome:'Зверь вырвался сам, а вам досталась длинная царапина.'},
      {label:'Закончить охоту засветло',hint:'Здоровье +1 от короткого выхода.',effects:{health:1},outcome:'Вы возвращаетесь раньше и успеваете отдохнуть.'}
    ]},
    {id:'v11-shop-credit',group:'shop',tag:'В лавке',title:'Записать в долг?',text:'Постоянный покупатель кладёт на прилавок мелочь. На весь заказ не хватает. Его жалованье обещали через неделю.',choices:[
      {label:'Отпустить товар в долг',hint:'Обаяние, СЛ 11. Связи +2. При неудаче потеряете 4 зм.',check:['society',11],effects:{support:2},success:{money:4},failure:{money:-4},outcome:'Через неделю покупатель приносит всю сумму и заказывает ещё.',failureOutcome:'Покупатель так и не вернулся. За товар приходится рассчитаться вам.'},
      {label:'Предложить меньшую покупку',hint:'Доход +2 зм без отсрочки.',effects:{money:2},outcome:'Вы подбираете то, на что хватает денег. Покупатель уходит с половиной заказа.'}
    ]},
    {id:'v11-shop-lantern',group:'shop',tag:'В лавке',title:'Фонарь гаснет при покупателе',text:'Магический фонарь, который рекламировал поставщик, гаснет после первого включения. За ним уже стоит очередь.',choices:[
      {label:'Принять возврат и проверить партию',hint:'Расход 4 зм. Доброе имя +2.',cost:4,effects:{money:-4,renown:2},outcome:'Весть о возврате разошлась по рынку. Поставщика теперь спрашивают о гарантии.'},
      {label:'Предложить простую лампу взамен',hint:'Ремесло, СЛ 10. Успех принесёт 4 зм. При неудаче потеряете доверие.',check:['craft',10],effects:{},success:{money:4},failure:{support:-3},outcome:'Лампа устраивает покупателя. В лавке снова спокойно.',failureOutcome:'Покупатель уходит без лампы и рассказывает, что в лавке его не услышали.'},
      {label:'Снять фонари с прилавка',hint:'Партия останется на складе, пока поставщик не ответит.',effects:{},outcome:'Вы убираете фонари и оставляете поставщику записку.'}
    ]},
    {id:'v11-shop-order',group:'shop',tag:'В лавке',title:'Заказ к утренней ярмарке',text:'Семья с соседнего хутора просит собрать большой заказ до рассвета. За него хорошо заплатят, но нужно брать товар у других лавок.',choices:[
      {label:'Взяться за заказ',hint:'5 зм на товар. Грамота, СЛ 12. Успех принесёт 12 зм, ошибка оставит часть товара у вас.',cost:5,check:['letters',12],effects:{money:-5},success:{money:12,renown:1},failure:{money:2},outcome:'Вы успеваете к ярмарке и получаете всю плату.',failureOutcome:'Произошла путаница в счёте. Часть товара пришлось вернуть.'},
      {label:'Договориться о половине заказа',hint:'Доход +3 зм.',effects:{money:3},outcome:'Покупатели забирают то, что есть, и за остальным идут в соседний ряд.'}
    ]}
  ];

  const isEvent = id => id===CRISIS || outings.some(e=>e.id===id);
  const local = s => s.localLife?.active?.place===s.place ? s.localLife.active : null;
  const occupied = a => a?.id==='raid' && a.phase===1 && a.stance!=='resist';
  const shortage = a => a?.phase===1 && ['drought','siege'].includes(a.id);
  const allowed = (s,c) => s.age>=16 && !c.unavailable(s);
  const direction = (s,c,a) => a.place===s.place?'':`Вести о поселении ${c.places.find(p=>p.id===a.place).name}. `;

  function initialize(s) {
    s.localLife={next:Math.max(s.clock+24,229+s.seed%28),nextCold:Math.max(s.clock+6,203+s.seed%16),
      last:s.clock,active:null,illUntil:{cold:0,mist:0}};
  }
  function report(s,c,a,[title,text]) {
    c.record(s,title,direction(s,c,a)+text,'saga');
  }
  function begin(s,c) {
    const village = c.place(s).type==='village';
    const pool=Object.entries(major).filter(([,def])=>(!def.dark||s.dark)&&(def.village===undefined||def.village===village));
    const [id,def]=c.pick(s,pool);
    const a={id,place:s.place,phase:0,due:s.clock+1,stance:null,exposed:false};
    s.localLife.active=a;
    report(s,c,a,def.opening);
  }
  function infect(s,c,id,month,duration) {
    s.localLife.illUntil[id]=month+duration;
    c.addCondition(s,id);
  }
  function sickness(s,c,month) {
    const state=s.localLife;
    for(const id of sicknesses) {
      if (!state.illUntil[id]) continue;
      if (month>=state.illUntil[id]) {
        state.illUntil[id]=0;
        s.conditions=s.conditions.filter(condition=>condition!==id);
        c.record(s,id==='cold'?'Простуда прошла':'После туманной лихорадки','Вы постепенно возвращаетесь к привычным делам.','health');
      } else {
        c.apply(s,{health:id==='cold'?-2:-4});
        if(s.focus==='rest')state.illUntil[id]=Math.min(state.illUntil[id],month+1);
      }
    }
    if(month<state.nextCold) return;
    if(month%12<9 || !allowed(s,c)) {state.nextCold=month+1;return;}
    if(!state.illUntil.cold && c.random(s)<.48){
      infect(s,c,'cold',month,s.focus==='rest'?1:3);
      state.nextCold=month+26+Math.floor(c.random(s)*24);
    }else state.nextCold=month+12;
  }
  function outbreak(s,c,a,month) {
    const chance = a.stance==='rest'?.03:a.stance==='aid'?.22:.13;
    if(!a.exposed && c.random(s)<chance){
      a.exposed=true;
      infect(s,c,'mist',month,s.focus==='rest'?2:3);
    }
    if(month!==a.due-major.epidemic.months || c.random(s)>.75)return;
    const nearby=s.people.filter(n=>n.met&&n.alive&&n.status==='well'&&n.place===s.place&&n.health>=20);
    if(!nearby.length)return;
    const n=c.pick(s,nearby);
    n.status='ill';n.health-=12;n.illUntil=s.clock+3;
    const text='Во время эпидемии пришлось остаться дома. Соседи принесли продукты к двери.';
    c.remember(s,n,text);
    c.record(s,`${n.name}: вести из дома`,text,'person');
  }
  function monthly(s,c,month) {
    sickness(s,c,month);
    const a=local(s);
    if(!allowed(s,c)||a?.phase!==1)return;
    if(occupied(a)){
      const debt=s.money<3;
      const changes=c.apply(s,{money:-3});
      c.record(s,'Сбор дани',`На месячную дань ушло 3 зм.${debt?' Нехватку записали в долг.':''}`,'economy',changes,true);
    }
    if(shortage(a) && s.money<12 && a.stance!=='stores'){
      const loss=a.stance==='aid'?1:s.money<5?4:2;
      const changes=c.apply(s,{health:-loss});
      const name=a.id==='drought'?'Не хватает еды из-за засухи':'Нехватка еды в осаде';
      c.record(s,name,`На полноценный паёк не хватает денег. Здоровье −${loss}.`,'health',changes,true);
    }
    if(a.id==='epidemic')outbreak(s,c,a,month);
  }
  function changePhase(s,c,month) {
    const a=s.localLife.active;
    if(!a||month<a.due)return;
    const def=major[a.id];
    if(a.phase===0){
      a.phase=1;
      a.due=month+(a.id==='raid'&&a.stance==='aid'?2:def.months);
      report(s,c,a,a.id==='raid'&&a.stance==='resist'?def.relieved:def.active);
    }else{
      const ending=a.id!=='raid'?def.ending:a.stance==='resist'?def.resistedEnding:a.stance==='aid'?def.helpedEnding:def.ending;
      report(s,c,a,ending);
      s.localLife.active=null;
      s.localLife.next=month+36+Math.floor(c.random(s)*37);
    }
  }
  function tick(s,c) {
    const state=s.localLife;
    const previous=state.last;
    state.last=s.clock;
    if(s.age<16)return;
    for(let month=Math.max(previous+1,s.clock-2);month<=s.clock;month++){
      changePhase(s,c,month);
      monthly(s,c,month);
      if(s.health<=0)return;
    }
    if(!state.active && s.clock>=state.next && allowed(s,c) && !c.lifeDecision(s))begin(s,c);
  }
  function nextEvent(s,c) {
    const a=local(s);
    return a?.phase===0 && a.stance===null && allowed(s,c) ? CRISIS : null;
  }
  function event(s) {
    if(s.pending!==CRISIS)return outings.find(e=>e.id===s.pending)||null;
    const a=local(s);
    if(!a)return null;
    const def=major[a.id];
    return {id:CRISIS,tag:'Ваше поселение',title:def.decision,text:def.text,choices:def.choices,...(def.dark?{dark:true}:{})};
  }
  function resolve(s,e,option,passed) {
    if(e.id!==CRISIS)return;
    s.localLife.active.stance=option.stance==='resist'&&!passed?'wait':option.stance;
  }
  function opportunities(s,c) {
    const hunt=c.place(s).type==='village'||['adventurer','mercenary','farmer','hero'].includes(s.path)||s.guilds.rangers.joined;
    const shop=['common','clerk'].includes(s.path)||['trader','artificer','tavern','fence'].includes(s.careers.active);
    return outings.filter(e=>!s.seen.includes(e.id)&&(e.group==='hunt'?hunt:shop)).map(e=>({id:e.id,weight:.85}));
  }
  function modifiers(s,m) {
    if(s.conditions.includes('cold')){m.common*=.95;m.farmer*=.95;}
    if(s.conditions.includes('mist'))for(const job of ['common','farmer','clerk','noble','adventurer','hero','mercenary'])m[job]*=.85;
    const a=local(s);
    if(a?.phase!==1)return m;
    if(occupied(a)){m.delivery*=1.25;m.common*=.9;}
    if(shortage(a)){
      m.food*=a.stance==='stores'?1.1:a.stance==='aid'?1.25:a.id==='drought'?1.65:1.45;
      m.delivery*=a.id==='siege'?1.6:1.25;
      m.farmer*=a.id==='drought'?.6:.9;
      if(a.id==='siege'){m.common*=.76;m.clerk*=.82;}
    }
    if(a.id==='epidemic'){
      m.healing*=1.35;m.delivery*=1.22;
      const work=a.stance==='rest'?.7:.88;
      for(const id of ['common','farmer','clerk','noble','adventurer','hero','mercenary'])m[id]*=work;
    }
    return m;
  }
  function moveLock(s,target) {
    const a=s.localLife.active;
    if(a?.id==='siege' && a.phase===1 && (s.place===a.place||target===a.place))return 'Городские ворота закрыты до конца осады';
    return '';
  }
  function note(s) {
    const a=local(s);
    if(!a)return '';
    if(a.phase===0)return major[a.id].opening[1];
    if(occupied(a)) return 'Деревня под властью разбойников. Дань — 3 зм в месяц.';
    const text=a.id==='raid'&&a.stance==='resist'?major.raid.relieved[0]:major[a.id].active[0];
    return `${text}. До перемен осталось около ${Math.max(1,a.due-s.clock)} мес.`;
  }
  function reconcile(s) {
    for(const id of sicknesses)if(!s.conditions.includes(id))s.localLife.illUntil[id]=0;
  }
  function valid(s,c) {
    const state=s.localLife;
    const int=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max;
    if(!state||!int(state.last,s.clock)||!int(state.next,20100)||!int(state.nextCold,20100)||!state.illUntil)return false;
    if(sicknesses.some(id=>!int(state.illUntil[id],20003)||Boolean(state.illUntil[id])!==s.conditions.includes(id)))return false;
    const a=state.active;
    if(a===null)return s.pending!==CRISIS;
    if(!a||!own(major,a.id)||!c.places.some(p=>p.id===a.place)||![0,1].includes(a.phase)||
      !int(a.due,20005)||typeof a.exposed!=='boolean'||(a.stance!==null&&!['wait',...major[a.id].choices.map(x=>x.stance)].includes(a.stance)))return false;
    return s.pending!==CRISIS||(a.place===s.place&&a.phase===0&&a.stance===null);
  }
  const api={isEvent,initialize,tick,nextEvent,event,resolve,opportunities,modifiers,moveLock,note,reconcile,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateLocalEvents=api;
})(typeof globalThis!=='undefined'?globalThis:this);
