(function (root) {
  'use strict';
  const P=typeof module!=='undefined'&&module.exports?require('./careers.js'):root.FateCareers;
  const EVENT='v9-career-invite';
  const isEvent=id=>id===EVENT;
  const hooks={
    brigand:{
      paths:['mercenary','adventurer'],guilds:['fighters','thieves'],arcs:['orc-truce','dragon'],
      title:'Люди у заброшенной переправы',
      local:'Несколько бойцов на тракте ищут человека, который смог бы удержать их вместе.',
      proposal:'Есть люди и пустой лесной лагерь. Решим вместе, будем охранять дорогу или брать своё.'
    },
    'night-house':{
      paths:['common','noble'],guilds:['bards','thieves'],hobbies:['dance','fashion'],arcs:['dynasty-wedding','bard-tournament'],
      title:'Управляющая ищет партнёра',
      local:'У взрослого вечернего дома заканчивается аренда. Управляющая ищет человека, который возьмёт договоры и счета.',
      proposal:'В вечернем доме нужен партнёр по хозяйству. Гости помнят ваши разговоры, а сотрудники хотят сохранить условия найма.'
    },
    smuggler:{
      paths:['clerk','adventurer'],guilds:['merchants','thieves'],hobbies:['calligraphy'],arcs:['mage-strike','sorcerer-census','sea-route'],
      title:'Груз остался без перевозчика',
      local:'На складе скопились заказы на запрещённые магические товары. Грузовладельцы ищут нового посредника.',
      proposal:'Купцам снова перекрыли поставки артефактов. Они готовы вести переговоры с вами. Есть смысл открыть своё дело?'
    },
    fence:{
      paths:['common'],guilds:['thieves','artisans'],hobbies:['history','carving'],arcs:['thieves-pact','coin-reform'],
      title:'Освободилась лавка подержанных вещей',
      local:'Скупщик закрыл лавку, но его постоянные покупатели продолжают приходить. Среди товаров попадаются вещи, которых ищет стража.',
      proposal:'Лавка стоит пустая. Там можно и возвращать старые вещи хозяевам, и торговать с людьми гильдии. Вам решать, с кем иметь дело.'
    },
    assassins:{
      paths:['mercenary'],guilds:['thieves','fighters'],arcs:['child-crown','dynasty-wedding'],
      title:'Знакомство с закрытым домом',
      local:'При дворе переполох. Посланник закрытого дома просит вас обсудить его мрачные контракты.',
      proposal:'У закрытого дома освободилось место. Там ищут человека, который умеет отказываться от приказов и всё равно сохранять слово.'
    },
    lender:{
      paths:['clerk','noble'],guilds:['merchants'],hobbies:['chess','calligraphy'],arcs:['trade-silence','coin-reform'],
      title:'Старинные долговые книги',
      local:'Поверенный распродаёт имущество и ищет преемника, который разбирается в договорах и просрочках.',
      proposal:'Здесь нужны хорошие счёт и память. Вам готовы доверить стол ссуд и познакомить с первыми заёмщиками.'
    },
    lich:{
      paths:['adventurer'],guilds:['mages'],hobbies:['history','astronomy'],arcs:['moonless','resurrection','shadow-rift'],
      title:'Странности на погребальном дворе',
      local:'Сторож рассказывает, что в склепе повторяют имя из старой погребальной книги. Нужен кто-то, кто умеет слышать такие вещи.',
      proposal:'На кладбище нашли старые записи о душе. Вы умеете читать подобные следы. Хотите поговорить с хранителем?'
    },
    cult:{
      guilds:['bards','healers'],hobbies:['reading'],arcs:['black-comet','dragon','summer-snow'],
      title:'Собрания у ночного очага',
      local:'В соседнем дворе собираются люди, которым некуда идти. Среди них уже ходят обещания помощи от потустороннего покровителя.',
      proposal:'Люди вас слушают. У этих собраний может появиться общая цель, если вы согласитесь ими заняться.'
    },
    soulbroker:{
      paths:['clerk','noble'],guilds:['mages','merchants'],hobbies:['calligraphy','reading'],arcs:['djinn-bazaar','fey-breach','resurrection'],
      title:'Договор с незнакомой печатью',
      local:'В конторе появился свиток, по которому заёмщик должен не монеты, а годы жизни. Переписчики ищут посредника.',
      proposal:'Магическая сторона признаёт записи в этом договоре, а обычные судьи отказываются его читать. Вашему почерку поверят обе стороны.'
    },
    chimera:{
      paths:['adventurer'],guilds:['mages','healers'],hobbies:['herbs','animals'],arcs:['alchemy-open','mimics','wild-magic'],
      title:'Необычная партия зелий',
      local:'Старый алхимический цех закрывают. Его владельцы ищут человека, которому можно передать лабораторию и незаконченные исследования.',
      proposal:'У мастеров остались колбы, загадки и несколько очень спорных заказов. Они приглашают вас заняться собственными исследованиями.'
    },
    usurper:{
      paths:['noble','clerk'],guilds:['merchants','bards'],hobbies:['chess','fashion'],arcs:['child-crown','dynasty-wedding','coin-reform'],
      title:'У совета появился пустой стул',
      local:'Два дома не могут договориться даже о повестке. Управляющий при дворе зовёт на разговор человека, чьё слово слышат обе стороны.',
      proposal:'Нужен новый советник. Ваше имя уже называли в канцелярии и двух гостиных. Вы согласитесь встретиться с придворными?'
    },
    prophet:{
      guilds:['bards','healers'],hobbies:['theatre','music'],arcs:['glass-fever','black-comet','trade-silence'],
      title:'Людям нужен голос на площади',
      local:'После плохих вестей на площади собираются за помощью и надеждой. Распорядитель двора ищет человека, который сможет вести собрания.',
      proposal:'На площади до ночи ждут слова о помощи. Кто-то хочет открыть приют, а кто-то уже назначил цену обещанным чудесам.'
    },
    company:{
      paths:['mercenary','hero','adventurer'],guilds:['fighters','rangers'],arcs:['dragon','mithril','winged-migration'],
      title:'Ветераны остались без жалованья',
      local:'Контракт роты закончился. Несколько бойцов предлагают создать новый отряд и выбирают того, кому можно поручить их деньги.',
      proposal:'У нас остались люди, снаряжение и несколько предложений от нанимателей. Не хотите собрать отряд под своим именем?'
    },
    bounty:{
      paths:['mercenary','hero'],guilds:['fighters','rangers'],hobbies:['animals'],arcs:['anti-magic','sorcerer-census','winged-migration'],
      title:'Ордер без исполнителя',
      local:'На доске розыска появились новые имена и сообщения о пропавших. Писарь не успевает искать тех, кто берётся за такие дела.',
      proposal:'Писарь спрашивает об опытных людях для поручений. Ваше имя можно вписать, если хотите выбирать ордера сами.'
    },
    pirate:{
      paths:['mercenary','adventurer'],guilds:['fighters','thieves'],hobbies:['fishing'],arcs:['sea-route','sky-citadel'],
      title:'Старпом ищет капитана',
      local:'Потрёпанное судно осталось без капитана. На причале об этом уже спорят и торговцы, и люди из вольной бухты.',
      proposal:'Корабль ещё держится на воде, команда не разбежалась. Есть предложение взять долю и вместе решить, под каким флагом идти.'
    },
    tomb:{
      paths:['adventurer'],guilds:['mages','rangers'],hobbies:['history','reading'],arcs:['river-shallows','sky-citadel','local-museum'],
      title:'Забытые руины на карте',
      local:'После перемены русла нашли вход в старые руины. Хранители, архивариусы и частные покупатели ищут людей для первой поездки.',
      proposal:'Нужен кто-то, кто распознает магические находки. Стоит съездить и выяснить, кому они принадлежали.'
    },
    tower:{
      paths:['adventurer','clerk'],guilds:['mages'],hobbies:['astronomy','reading'],arcs:['star-school','wild-magic','mage-strike'],
      title:'Ключ от старой башни',
      local:'Старый переплётчик сдаёт этажи башни вместе с книгами. После новых магических бурь там нашлось место для отдельной школы или лаборатории.',
      proposal:'За верхний этаж пока берут недорого. Вы сможете вести там исследования или принять учеников.'
    },
    artificer:{
      paths:['common'],guilds:['artisans','mages'],hobbies:['carving','painting'],arcs:['golems','home-artifacts','craft-exchange'],
      title:'Пробный механизм просят повторить',
      local:'Спрос на бытовые артефакты вырос. Изобретатели из артели ищут мастера на отдельную мастерскую.',
      proposal:'Люди хотят свой экземпляр вашего прибора. Если у вас будет мастерская, мы начнём принимать заказы.'
    },
    trader:{
      paths:['clerk','farmer','common'],guilds:['merchants'],hobbies:['calligraphy','cooking'],arcs:['sea-route','trade-silence','seed-fair'],
      title:'Лавка с первым запасом',
      local:'На рынке освобождается прилавок. Караванщики готовы оставлять часть товара под понятный договор.',
      proposal:'Вы умеете вести счёт и знаете покупателей. Давайте возьмём прилавок и посмотрим, куда из него можно вырасти.'
    },
    tavern:{
      paths:['common','farmer'],guilds:['bards','merchants'],hobbies:['cooking','music'],arcs:['bard-tournament','bakers','postal-network'],
      title:'Старый трактир сдаётся',
      local:'У трактира меняется хозяин. Постояльцы пока оставляют письма под стойкой и надеются, что зал не закроется.',
      proposal:'Трактир сдаётся вместе с доской объявлений и старой посудой. Мы можем держать его вместе, если вы возьмёте хозяйство.'
    },
    courier:{
      paths:['adventurer','clerk'],guilds:['rangers'],hobbies:['history','astronomy','calligraphy'],arcs:['postal-network','embankment','river-shallows'],
      title:'Мешок писем ждёт проводника',
      local:'У почты пропал привычный маршрут. Картограф просит помочь соединить поселения новой линией.',
      proposal:'У вас хорошо выходят записи. Почта ищет человека, который сможет сделать карту и отвечать за дорогу.'
    },
    clinic:{
      paths:['clerk','common'],guilds:['healers'],hobbies:['herbs','gardening'],arcs:['glass-fever','healers-school'],
      title:'У приюта освободилась комната',
      local:'У храма есть помещение для больных, но некому собирать дежурных, вести записи и отвечать за общую кассу.',
      proposal:'Дежурные уже нашлись. Нам нужен человек, который организует комнату и договорится о расходах.'
    },
    theatre:{
      guilds:['bards'],hobbies:['theatre','music','dance','fashion'],arcs:['theatre-season','bard-tournament','dance-courtyard'],
      title:'Труппа ждёт первого спектакля',
      local:'Труппа приезжих актёров осталась без организатора. У неё есть репетиции и площадка, но пока нет человека, который сведёт всё вместе.',
      proposal:'Сами мы разыграем что угодно, но никто не может договориться о зале и долях. Хотите возглавить труппу?'
    },
    apiary:{
      paths:['farmer','common'],guilds:['artisans','rangers'],hobbies:['gardening','herbs','animals'],arcs:['bee-return','orchard','seed-fair'],
      title:'Соседи предлагают поставить ульи',
      local:'В соседнем саду пустует участок под несколько ульев. Садовница ищет того, кто возьмётся за них и договорится о месте на ярмарке.',
      proposal:'Есть сад и несколько пустых ульев. Давайте попробуем делать мёд на продажу. Если пойдёт, в деле найдётся место и соседям.'
    }
  };
  const socialRoles=new Set(['friend','partner','mentor','club','guild','sport']);
  const sources=['guild','friend','world','hobby','work','local'];
  const firstOpportunity=s=>204+s.seed%18;

  function initialize(s) {
    s.careerInvites={next:Math.max(firstOpportunity(s),s.clock+6),offered:{},pending:null};
  }
  function relationship(s,hook) {
    const local=s.people.filter(person=>person.met&&person.alive&&person.status==='well'&&person.place===s.place&&s.age+person.offset>=16);
    const guild=(hook.guilds||[]).find(id=>s.guilds[id]?.joined&&s.guilds[id].place===s.place);
    if(guild){
      const person=local.find(n=>n.id===`guild-${guild}`);
      return {source:'guild',person:person||null,detail:guild,weight:11};
    }
    const personal=local.filter(n=>{
      if(!socialRoles.has(n.role)||n.trust<48)return false;
      return hook.hobbies?.includes(n.hobby)&&(n.trust>=60||s.hobbies.active.includes(n.hobby));
    }).sort((a,b)=>b.trust-a.trust);
    return personal.length?{source:'friend',person:personal[0],detail:null,weight:9}:null;
  }
  function context(s,hook) {
    const support=relationship(s,hook);
    if(support)return support;
    const arc=s.sagas.find(story=>hook.arcs?.includes(story.id));
    if(arc)return {source:'world',person:null,detail:arc.id,weight:8};
    const hobby=hook.hobbies?.find(id=>s.hobbies.active.includes(id)&&s.hobbies.progress[id]>=9);
    if(hobby)return {source:'hobby',person:null,detail:hobby,weight:6};
    if(hook.paths?.includes(s.path))return {source:'work',person:null,detail:s.path,weight:5};
    return null;
  }
  function offer(s,c) {
    const state=s.careerInvites;
    const current=P.active(s);
    if(s.pending||s.clock<state.next||s.justice.case||current&&current.progress.step<4)return false;
    const options=[];
    for(const career of P.entries){
      if(Object.hasOwn(state.offered,career.id)||Object.hasOwn(s.careers.records,career.id))continue;
      const origin=context(s,hooks[career.id]);
      if(!origin)continue;
      const contribution=['guild','friend'].includes(origin.source)?Math.min(7,Math.floor(career.fee/3)):0;
      const fee=career.fee-contribution;
      if(P.startLock(s,c,career.id,{fee}))continue;
      options.push({id:career.id,place:s.place,source:origin.source,person:origin.person?.id||null,detail:origin.detail,fee,weight:origin.weight,skill:s.skills[career.skill]-career.need});
    }
    if(!options.length){state.next=s.clock+12;return false;}
    options.sort((a,b)=>b.weight-a.weight||b.skill-a.skill);
    const {weight,skill,...invitation}=options[0];
    state.pending=invitation;
    state.offered[invitation.id]=s.clock;
    state.next=s.clock+60;
    c.enter(s,EVENT);
    return true;
  }
  function invitationText(s,c,offer) {
    const hook=hooks[offer.id];
    const person=s.people.find(n=>n.id===offer.person);
    if(person){
      const link=offer.source==='guild'?` От гильдии «${c.guildNames[offer.detail]}» пришло приглашение.`:
        hook.hobbies?.includes(person.hobby)?` Предложение связано с занятием «${c.hobbyNames[person.hobby]}».`:'';
      return `${person.name} предлагает поговорить о новом деле.${link} «${hook.proposal}»`;
    }
    const prefixes={
      guild:()=>`От гильдии «${c.guildNames[offer.detail]}» пришло предложение. `,
      world:()=>`После вести «${c.arcNames[offer.detail]}» появилось новое дело. `,
      hobby:()=>`На занятиях «${c.hobbyNames[offer.detail]}» вы услышали об этом предложении. `,
      work:()=>`О предложении вы узнаёте благодаря работе «${c.pathNames[offer.detail].name}». `
    };
    return (prefixes[offer.source]?.()||'')+hook.local;
  }
  function event(s,c) {
    const invitation=s.careerInvites.pending;
    if(!isEvent(s.pending)||!invitation)return null;
    const career=P.entries.find(item=>item.id===invitation.id);
    const {fee}=invitation;
    const changed=P.active(s)?' Предыдущее дело будет поставлено на паузу.':'';
    const discounted=fee<career.fee?` Рекомендация покрывает ${career.fee-fee} зм.`:'';
    return {id:EVENT,tag:'Предложение работы',title:hooks[career.id].title,text:invitationText(s,c,invitation),choices:[
      {label:`Принять предложение: ${career.name}`,hint:`Взнос ${fee} зм.${discounted}${changed}`,cost:fee,effects:{money:-fee},
        outcome:`Вы согласились. Дело «${career.name}» появится в разделе «Работа → Своё дело», а первые события придут со временем.`},
      {label:'Пока отказаться',hint:'Можно выбрать это дело позднее в разделе «Работа».',effects:{},
        outcome:'Вы отказались. Встреча и предложение останутся в летописи.'}
    ]};
  }
  function resolve(s,c,e,index) {
    if(!isEvent(e.id))return;
    const invitation=s.careerInvites.pending;
    const person=s.people.find(n=>n.id===invitation.person);
    if(person){
      const career=P.entries.find(item=>item.id===invitation.id);
      const text=index===0?`Вы согласились начать дело «${career.name}» после рекомендации.`:`Вы обсудили предложение о деле «${career.name}» и пока отказались.`;
      person.memories=[...person.memories,{clock:s.clock,text}].slice(-4);
    }
    if(index===0)P.establish(s,c,invitation.id,[]);
    s.careerInvites.pending=null;
  }
  function observesAcceptance(s) {
    const invitation=s.careerInvites.pending;
    const career=P.entries.find(item=>item.id===invitation?.id);
    return career&&!P.riskyCareer(career)&&!P.active(s)&&s.money-invitation.fee>=15;
  }
  function valid(s,c) {
    const state=s.careerInvites;
    const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
    const known=id=>Object.hasOwn(hooks,id);
    if(!state||!int(state.next,0,20072)||!state.offered||typeof state.offered!=='object'||Array.isArray(state.offered))return false;
    for(const [id,clock] of Object.entries(state.offered))if(!known(id)||!int(clock,0,s.clock))return false;
    if(!isEvent(s.pending))return state.pending===null;
    const invitation=state.pending;
    if(!invitation||!known(invitation.id)||invitation.place!==s.place||!sources.includes(invitation.source)||
      !Object.hasOwn(state.offered,invitation.id)||state.offered[invitation.id]!==s.clock)return false;
    if(!int(invitation.fee,1,P.entries.find(item=>item.id===invitation.id).fee))return false;
    if(invitation.person!==null&&!s.people.some(n=>n.id===invitation.person&&n.met&&n.alive&&n.place===s.place))return false;
    const details={guild:c.guildNames,world:c.arcNames,hobby:c.hobbyNames,work:c.pathNames};
    if(invitation.source in details?!Object.hasOwn(details[invitation.source],invitation.detail):invitation.detail!==null)return false;
    return !P.startLock(s,c,invitation.id,{fee:invitation.fee,ignorePending:true});
  }
  const api={hooks,isEvent,initialize,offer,event,resolve,observesAcceptance,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateCareerInvitations=api;
})(typeof globalThis!=='undefined'?globalThis:this);
