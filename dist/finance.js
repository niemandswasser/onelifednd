(function(root){
  'use strict';
  const offers={ordinary:{name:'Кредит под поручительство',amount:30,rate:.08,term:6,collateral:'none'},land:{name:'Заём под залог земли',amount:60,rate:.04,term:8,collateral:'land'},labor:{name:'Кабальный договор',amount:50,rate:.06,term:8,collateral:'labor'}};
  const names=['Дэйн','Илва','Сорен','Нэли','Рош','Эсса'];
  const cap=(n,min=0,max=100)=>Math.min(max,Math.max(min,n));
  const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
  function initialize(s,harsh=true){s.economy={harsh,loans:[],nextId:1,claim:null,captivity:null,holdings:[],nextHolding:1,lastMarketTurn:-1,lastVenueTurn:-1,lastWorkTurn:-1,helpUsed:false,lastCaptiveScene:s.clock};}
  const bound=s=>!!s.economy?.captivity;
  function lock(s){return !s.alive?'История завершена':s.age<18?'Доступно совершеннолетнему персонажу с 18 лет':s.pending?'Сначала ответьте на важную развилку':s.justice.prisonUntil>s.clock?'Пока вы отбываете срок':bound(s)?'Пока вы в неволе':s.roads.journey?'Сначала закончите дорогу':'';}
  function loanLock(s,id){
    if(!own(offers,id))return 'Неизвестный договор';const reason=lock(s);if(reason)return reason;
    if(s.economy.loans.filter(l=>l.balance>0).length>=2)return 'У вас уже два незавершённых займа';
    if(s.economy.claim)return 'Сначала разберитесь с просрочкой';
    if(id==='land'&&(!s.flags.land||s.economy.loans.some(l=>l.collateral==='land')))return 'Нужна земля, которая ещё не заложена';
    if(id==='ordinary'&&s.renown<5&&s.support<40)return 'Нужны поручители: связи 40 или доброе имя 5';return '';
  }
  function borrow(s,c,id){if(loanLock(s,id))return false;const d=offers[id];
    s.economy.loans.push({id:s.economy.nextId++,kind:id,initial:d.amount,balance:d.amount,rate:d.rate,due:s.turn+d.term,term:d.term,collateral:d.collateral,defaulted:false});
    s.money+=d.amount;s.debt+=d.amount;c.record(s,d.name,`Получено ${d.amount} зм. Проценты ${Math.round(d.rate*100)}% в сезон; срок ${d.term} сезонов. ${d.collateral==='labor'?'При невыплате договор допускает долговую кабалу.':d.collateral==='land'?'Земля служит залогом.':'При просрочке кредитор может потребовать разбирательства.'}`,'economy');return true;
  }
  function interest(s){
    if(bound(s))return 0;
    const explicit=s.economy.loans.reduce((n,l)=>n+l.balance,0),unsecured=Math.max(0,s.debt-explicit);
    return Math.ceil(unsecured*(s.economy.harsh?.04:.02))+s.economy.loans.reduce((n,l)=>n+Math.ceil(l.balance*l.rate),0);
  }
  function paymentLimit(s){const total=s.economy.loans.reduce((n,l)=>n+l.balance,0);return Math.max(0,s.debt-total)+s.economy.loans.reduce((n,l)=>n+Math.ceil(l.initial/l.term)+Math.ceil(l.balance*l.rate),0);}
  function account(s,c,b){
    if(!bound(s))for(const l of s.economy.loans)l.balance+=Math.ceil(l.balance*l.rate);
    let remaining=b.repaid||0;for(const l of s.economy.loans){const paid=Math.min(l.balance,remaining);l.balance-=paid;remaining-=paid;}
    s.economy.loans=s.economy.loans.filter(l=>l.balance>0);
    if(s.economy.claim&&!s.economy.loans.some(l=>l.id===s.economy.claim))s.economy.claim=null;
    if(!bound(s)&&!s.economy.claim){const late=s.economy.loans.find(l=>s.turn>=l.due&&l.balance>0);if(late){s.economy.claim=late.id;late.defaulted=true;c.record(s,'Просроченный договор',`Кредитор требует ${late.balance} зм. Условия придётся обсудить отдельно.`,'economy');}}
    for(const n of [...s.economy.holdings]){
      n.health=cap(n.health-2);
      if(c.random(s)<.025){s.economy.holdings=s.economy.holdings.filter(x=>x!==n);c.record(s,'Человек ушёл из неволи',`${n.name} удалось покинуть хозяйство. Подневольный труд больше не приносит вам доход.`,'bondage');}
      else if(n.health===0){s.economy.holdings=s.economy.holdings.filter(x=>x!==n);c.apply(s,{renown:-4});c.record(s,'Тяжёлая весть из хозяйства',`${n.name} не пережил годы подневольного труда и болезни.`,'bondage');}
    }
    if(s.economy.holdings.length){s.justice.heat=cap(s.justice.heat+12);if(s.justice.heat>55&&!s.justice.case&&c.random(s)<.2)s.justice.case={name:'незаконное удержание людей в хозяйстве',fine:60};}
  }
  function budget(s,c,income,expense){
    if(bound(s))return {income:0,expense:0};
    if(s.justice.prisonUntil>s.clock)return {income,expense};
    if(s.economy.harsh&&s.age>=16){income*=.95;expense+=2+(s.season===3?2:0)+(s.flags.land?1:0);}
    for(const n of s.economy.holdings){expense+=4;if(n.health>=35&&s.flags.land)income+=7;}
    return {income,expense};
  }
  function repay(s,c,id){
    const l=s.economy.loans.find(l=>l.id===id);if(!l||lock(s)||s.money<l.balance)return false;
    s.money-=l.balance;s.debt=Math.max(0,s.debt-l.balance);s.economy.loans=s.economy.loans.filter(x=>x!==l);if(s.economy.claim===id)s.economy.claim=null;
    c.record(s,'Договор закрыт','Вы вернули остаток займа. Проценты по нему больше не начисляются.','economy');return true;
  }
  function buyLand(s,c){if(lock(s)||s.flags.land||s.money<45)return false;s.money-=45;s.flags.land=true;s.roads.landPlace=s.place;c.record(s,'Собственный участок','Вы приобрели небольшой участок в окрестностях поселения. Земля даёт доход, требует расходов и может стать залогом.','economy');return true;}
  function startBond(s,c,kind,price,loanId=null){
    s.economy.captivity={kind,price,loanId,since:s.clock,lastClock:s.clock,escapeTurn:-1};s.economy.helpUsed=false;s.roads.journey=null;
    c.apply(s,{spirit:-6});c.record(s,kind==='debt'?'Долговая кабала':'Неволя',kind==='debt'?'По условиям договора вас принуждают отрабатывать долг. Обычная работа и свободные поездки прекращаются.':'Дорога закончилась пленом у незаконных торговцев людьми. Теперь нужно искать возможность выбраться.','bondage');
  }
  function release(s,c,text){const b=s.economy.captivity;if(b?.loanId){const l=s.economy.loans.find(l=>l.id===b.loanId);if(l){s.debt=Math.max(0,s.debt-l.balance);s.economy.loans=s.economy.loans.filter(x=>x!==l);}}s.economy.captivity=null;s.economy.claim=null;c.apply(s,{spirit:6});c.record(s,'Свобода',text,'bondage');}
  function tick(s,c){
    const e=s.economy,b=e.captivity;
    if(b){const elapsed=s.clock-b.lastClock;b.lastClock=s.clock;
      const earned=Math.min(b.price,elapsed*3);b.price-=earned;
      const l=e.loans.find(l=>l.id===b.loanId);if(l){l.balance=Math.max(0,l.balance-earned);s.debt=Math.max(0,s.debt-earned);}
      if(b.price<=0)release(s,c,'Работой и помощью удалось закрыть требование. Вы снова можете выбирать, где жить и чем заниматься.');
      else if(s.clock-e.lastCaptiveScene>=2){e.lastCaptiveScene=s.clock;c.record(s,'Дни под чужим распоряжением','Вы вынуждены работать и ждать. Письма и собственные мысли помогают помнить о жизни, которую хочется вернуть.','bondage');}
      return;
    }
    if(s.age>=18&&s.dark&&s.economy.harsh&&s.roads.journey?.status==='travelling'&&(s.world.road!=='open'||s.world.safety<40)){
      // Lack of money and support exposes travelers to more danger on an already unsafe road.
      const vulnerable=s.money<15&&(s.debt+s.upbringing.debt>=15||s.support<40);
      if(c.random(s)<(vulnerable?.075:.015))startBond(s,c,'captured',60);
    }
  }
  function nextEvent(s){return s.economy.claim&&!bound(s)&&s.justice.prisonUntil<=s.clock?'v5-credit':null;}
  function event(s,id=s.pending){
    if(id!=='v5-credit'||!s.economy)return null;const l=s.economy.loans.find(l=>l.id===s.economy.claim);if(!l)return null;
    const o=(label,hint,effects={},extra={})=>({label,hint,effects,...extra});
    return {id,title:'Кредитор пришёл за ответом',tag:'Долги',text:`По договору осталось ${l.balance} зм. Срок прошёл. Теперь важны и деньги, и то, что вы обещали в залог.`,choices:[o('Закрыть договор сейчас',`${l.balance} зм. Долг по этому договору исчезнет.`,{money:-l.balance},{cost:l.balance}),o('Просить новый график','Грамота: СЛ 12. Успех даст ещё четыре сезона; комиссия увеличит долг.',{}, {check:['letters',12],success:{letters:1},failure:{spirit:-2}}),o(l.collateral==='land'?'Принять взыскание земли':l.collateral==='labor'?'Отрабатывать по кабальному договору':'Принять разбирательство с кредитором',l.collateral==='land'?'Земля будет утрачена.':l.collateral==='labor'?'Свобода ограничится до закрытия требования.':'Впереди штраф или срок; сам долг не исчезнет.')]};
  }
  function resolve(s,c,e,index,passed){
    if(e.id!=='v5-credit')return;
    const l=s.economy.loans.find(l=>l.id===s.economy.claim);if(!l)return;
    s.economy.claim=null;
    if(index===0){s.debt=Math.max(0,s.debt-l.balance);s.economy.loans=s.economy.loans.filter(x=>x!==l);return;}
    if(index===1&&passed){l.due=s.turn+4;l.balance+=6;s.debt+=6;l.rate=Math.min(.15,l.rate+.01);l.defaulted=false;c.record(s,'Новый график','Кредитор согласился ждать. Комиссия и более высокий процент увеличили цену отсрочки.','economy');return;}
    if(l.collateral==='land'&&s.flags.land){const recovered=Math.min(l.balance,60);l.balance-=recovered;s.debt=Math.max(0,s.debt-recovered);s.flags.land=false;s.roads.landPlace=null;l.collateral='none';l.due=s.turn+4;if(!l.balance)s.economy.loans=s.economy.loans.filter(x=>x!==l);c.record(s,'Земля ушла кредитору','Собственный участок больше не приносит доход. Часть жизни придётся строить заново.','economy');}
    else if(l.collateral==='labor')startBond(s,c,'debt',l.balance,l.id);
    else{l.due=s.turn+8;l.defaulted=false;s.justice.case={name:'нарушенный долговой договор',fine:Math.min(100,Math.max(15,Math.ceil(l.balance*.25)))};c.record(s,'Кредитор требует разбирательства','В этом мире неисполненный договор может закончиться не только потерей денег. Долг остаётся.','economy');}
  }
  function captiveAction(s,c,id){
    const b=s.economy.captivity;if(!b||!s.alive||s.pending)return false;
    if(id==='pay'){if(s.money<b.price)return false;s.money-=b.price;release(s,c,'Требование закрыто выкупом. Вы снова распоряжаетесь своей жизнью.');return true;}
    if(id==='help'){if(s.economy.helpUsed||s.support<60)return false;s.economy.helpUsed=true;const amount=Math.min(20,b.price);b.price-=amount;const l=s.economy.loans.find(l=>l.id===b.loanId);if(l){l.balance-=Math.min(l.balance,amount);s.debt=Math.max(0,s.debt-amount);}c.record(s,'Письма дошли до близких','Люди, которым вы дороги, собрали помощь. До свободы стало ближе.','bondage');if(b.price<=0)release(s,c,'Близкие помогли закрыть требование.');return true;}
    if(id==='escape'){if(b.escapeTurn===s.turn)return false;b.escapeTurn=s.turn;const roll=1+Math.floor(c.random(s)*20),mod=c.modifier(s,'combat');if(roll===20||(roll!==1&&roll+mod>=14))release(s,c,'Возможность уйти представилась, и вы сумели ею воспользоваться.');else{c.apply(s,{health:-4,spirit:-2});c.record(s,'Неудачная попытка уйти','В этот раз не получилось. Вы живы; другие возможности ещё могут появиться.','bondage');}return true;}return false;
  }
  function laborLock(s,free=false){const why=lock(s);if(why)return why;if(s.economy.lastMarketTurn===s.turn)return 'В этом сезоне сделка уже была';if(s.money<80)return 'Нужно 80 зм';if(!free&&!s.flags.land)return 'Нужно собственное хозяйство с землёй';if(!free&&s.economy.holdings.length>=3)return 'Хозяйство уже удерживает троих людей';return '';}
  function buyLabor(s,c,free=false){
    if(laborLock(s,free))return false;s.money-=80;s.economy.lastMarketTurn=s.turn;
    const id=s.economy.nextHolding++,name=names[(id-1)%names.length];
    if(free){c.meet(s,{id:`freed-${id}`,name,role:'club',hobby:'reading',job:'Строит самостоятельную жизнь'});c.apply(s,{renown:4,support:2});c.record(s,'Выкуп и освобождение',`${name}, взрослый человек, больше не находится в неволе. Дальнейшая жизнь принадлежит этому человеку.`,'bondage');}
    else{s.economy.holdings.push({id,name,age:24+(id%15),health:80});c.apply(s,{renown:-8});s.justice.heat=cap(s.justice.heat+15);for(const n of s.people)if(n.met&&n.alive&&['generous','steadfast'].includes(n.trait)){n.trust=cap(n.trust-8);n.memories.push({clock:s.clock,text:'Рабовладение изменило отношение к вашим поступкам.'});n.memories=n.memories.slice(-4);}c.record(s,'Хозяйство с подневольным трудом',`${name} принуждают работать на принадлежащей вам земле. Это человек со своей жизнью, а не бесплатный источник дохода. Содержание и болезни требуют средств; возможны побег и преследование властей.`,'bondage');}return true;
  }
  function holdingAction(s,c,id,action){
    if(lock(s))return false;const n=s.economy.holdings.find(n=>n.id===id);if(!n)return false;
    if(action==='care'){if(s.money<6||n.health>=100)return false;s.money-=6;n.health=cap(n.health+20);c.record(s,'Лечение в хозяйстве',`${n.name} получает помощь. Неволя от этого не становится свободой.`,'bondage');return true;}
    if(action==='free'){s.economy.holdings=s.economy.holdings.filter(x=>x!==n);c.meet(s,{id:`freed-${id}`,name:n.name,role:'club',hobby:'gardening',job:'Устраивает свободную жизнь'});const person=s.people.find(p=>p.id===`freed-${id}`);if(person){person.trust=15;person.affection=20;}c.apply(s,{renown:3});c.record(s,'Освобождение',`${n.name} больше не принадлежит вашему хозяйству. Освобождение не стирает прошлое и не обязывает к благодарности.`,'bondage');return true;}return false;
  }
  function venueLock(s,c,type){const why=lock(s);if(why)return why;if(c.places.find(p=>p.id===s.place).type==='village')return 'Заведение находится в городе';if(type==='visit'&&s.economy.lastVenueTurn===s.turn)return 'В этом сезоне вы уже посещали заведение';if(type==='work'&&s.economy.lastWorkTurn===s.turn)return 'В этом сезоне вы уже брали такую смену';if(type==='visit'&&s.money<6)return 'Нужно 6 зм';return '';}
  function venue(s,c,type){
    if(!['visit','work'].includes(type)||venueLock(s,c,type))return false;
    if(type==='visit'){s.economy.lastVenueTurn=s.turn;s.money-=6;c.apply(s,{spirit:4});c.record(s,'Вечер за городскими дверями','Вы посетили публичный дом. Встреча взрослых людей остаётся личной; подробности не становятся частью летописи.','citylife');}
    else{s.economy.lastWorkTurn=s.turn;c.apply(s,{money:7,society:1});c.meet(s,{id:`venue-${s.place}`,name:'Вэра',role:'club',hobby:'music',job:'Работает в городском заведении'});const n=s.people.find(n=>n.id===`venue-${s.place}`);if(n){n.offset=Math.max(n.offset,25-s.age);n.metAt=Math.min(n.metAt,s.age);}c.record(s,'Работа за кулисами заведения','Вы взяли оплачиваемую смену в учёте, приёмной или музыкальной программе. Персонал здесь работает по найму и может уйти; подневольных работников сюда не направляют.','citylife');}return true;
  }
  function valid(s){const e=s.economy,int=(n,min=0,max=20020)=>Number.isInteger(n)&&n>=min&&n<=max;
    if(!e||typeof e.harsh!=='boolean'||!Array.isArray(e.loans)||e.loans.length>2||!int(e.nextId,1,10000)||!int(e.nextHolding,1,10000)||typeof e.helpUsed!=='boolean'||!int(e.lastCaptiveScene))return false;
    for(const key of ['lastMarketTurn','lastVenueTurn','lastWorkTurn'])if(!int(e[key],-1,10000))return false;
    for(const l of e.loans)if(!l||!int(l.id,1,10000)||!own(offers,l.kind)||!int(l.initial,1,1000)||!int(l.balance,0,10000000)||!Number.isFinite(l.rate)||l.rate<0||l.rate>.2||!int(l.due,0,10020)||!int(l.term,1,100)||!['none','land','labor'].includes(l.collateral)||typeof l.defaulted!=='boolean')return false;
    if(e.loans.reduce((n,l)=>n+l.balance,0)>s.debt||new Set(e.loans.map(l=>l.id)).size!==e.loans.length)return false;
    if(e.claim!==null&&!e.loans.some(l=>l.id===e.claim))return false;
    if(!Array.isArray(e.holdings)||e.holdings.length>3||e.holdings.some(n=>!n||!int(n.id,1,10000)||typeof n.name!=='string'||n.name.length>40||!int(n.age,18,200)||!int(n.health,0,100)))return false;
    const b=e.captivity;if(b&&(!['debt','captured'].includes(b.kind)||!int(b.price,1,10000000)||!int(b.since)||!int(b.lastClock)||!int(b.escapeTurn,-1,10000)||(b.loanId!==null&&!e.loans.some(l=>l.id===b.loanId))))return false;
    if(s.pending==='v5-credit'&&!event(s))return false;return true;
  }
  const api={offers,initialize,bound,lock,loanLock,borrow,interest,paymentLimit,account,budget,repay,buyLand,startBond,tick,nextEvent,event,resolve,captiveAction,laborLock,buyLabor,holdingAction,venueLock,venue,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateFinance=api;
})(typeof globalThis!=='undefined'?globalThis:this);
