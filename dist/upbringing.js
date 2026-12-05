(function (root) {
  'use strict';
  const tiers = [
    { id:'destitute', name:'Очень бедная семья', reserve:2, purse:2, margin:-1, ties:-7, note:'Запаса почти нет. Один плохой год может оставить семью в долгах.' },
    { id:'poor', name:'Бедная семья', reserve:7, purse:5, margin:1, ties:-4, note:'Деньги прежде всего идут на еду и жильё. Для учёбы придётся найти дешёвое место или помощь.' },
    { id:'lower', name:'Нижний средний класс', reserve:18, purse:12, margin:4, ties:0, note:'Есть небольшой запас. Платная учёба возможна, пока дом справляется с расходами.' },
    { id:'middle', name:'Средний класс', reserve:32, purse:23, margin:7, ties:3, note:'Дом может платить за обычную школу и пережить небольшую потерю заработка.' },
    { id:'comfortable', name:'Выше среднего', reserve:52, purse:37, margin:11, ties:6, note:'Можно выбрать платную учёбу, а знакомые могут помочь с первым местом.' },
    { id:'affluent', name:'Состоятельная семья', reserve:90, purse:57, margin:17, ties:9, note:'Семья может нанять наставника и найти поручителя для первого дела.' },
    { id:'wealthy', name:'Богатая семья', reserve:145, purse:85, margin:22, ties:12, note:'Семейный капитал даёт выбор образования и помогает переживать кризисы.' },
    { id:'elite', name:'Городская и земельная верхушка', reserve:230, purse:125, margin:28, ties:15, note:'Знакомства открывают двери в лучшие школы и дома. От вас будут ждать семейных услуг.' }
  ];
  const weights = {
    poor:     [35,45,17,3,0,0,0,0],
    farm:     [12,35,34,14,4,1,0,0],
    artisan:  [3,14,30,31,16,5,1,0],
    merchant: [1,5,13,28,30,17,5,1],
    noble:    [1,2,4,9,16,26,26,16]
  };
  const defaultTier = {poor:'poor',farm:'lower',artisan:'middle',merchant:'affluent',noble:'wealthy'};
  const isEvent = id => ['v7-enroll','v7-family-crisis','v7-family-creditor'].includes(id);
  const tier = s => tiers.find(item=>item.id===s.upbringing.tier);
  const rank = s => tiers.indexOf(tier(s));
  const recommended = s => s.origin==='noble'||s.origin==='merchant'||rank(s)>=4;
  const patron = s => s.people.find(n=>n.id==='family-contact'&&n.alive);
  const schoolYears = s => s.age>=7&&s.age<16;
  const parentHere = s => s.people.some(n=>n.role==='guardian'&&n.alive&&n.place===s.place);

  function initialize(s,c,requested,legacy=false) {
    const distribution=weights[s.origin];
    let roll=legacy?0:c.random(s)*100;
    const selected=tiers.find(item=>item.id===(legacy?defaultTier[s.origin]:requested))||
      tiers.find((item,i)=>(roll-=distribution[i])<0)||tiers[0];
    s.upbringing={tier:selected.id,reserve:selected.reserve,debt:0,pressedUntil:0,lastEnroll:-1,firstJob:null,farmed:legacy&&s.path==='farmer'};
    if(!legacy){
      s.money=selected.purse;
      s.support=Math.max(0,Math.min(100,s.support+selected.ties));
    }
  }

  function fee(s,c,id) {
    if(id==='school')return c.place(s).type==='village'?7:9;
    if(id==='tutor')return 14;
    if(id==='arcane')return s.skills.arcana>=20?0:12;
    return 0;
  }
  function courseLock(s,c,id) {
    const home=s.upbringing;
    if(id===s.education)return '';
    if(id==='school'&&(home.debt>=10||home.reserve<fee(s,c,id)))return 'Нужен семейный запас на первый год и долг семьи ниже 10 зм';
    if(id==='workshop'&&!['farm','artisan'].includes(s.origin)&&!recommended(s)&&s.skills.craft<9)return 'Нужно ремесло от 9 или знакомый мастер';
    if(id==='home'&&s.skills.letters<8&&!['merchant','noble'].includes(s.origin)&&rank(s)<3)return 'Нужна грамота от 8 или взрослый, который может учить дома';
    if(id==='tutor'&&(!recommended(s)||home.reserve<14||home.debt>=10))return 'Нужны рекомендации, 14 зм в семейном запасе и долг ниже 10 зм';
    if(id==='grant'&&(rank(s)>=4&&home.debt<10||s.skills.letters<10))return 'Храм принимает нуждающихся с грамотой от 10';
    if(id==='arcane'&&s.skills.arcana<20&&(s.skills.arcana<8||!recommended(s)||home.reserve<12||home.debt>=10))return 'Нужна магия от 20 для бесплатного места. Платное: магия от 8, рекомендация и 12 зм';
    if(id==='watch'&&(s.age<10||s.skills.combat<8&&s.support<55))return 'С 10 лет, при навыке боя от 8 или связях от 55';
    return '';
  }
  function enrollmentLock(s,c) {
    if(!s.alive)return 'История завершена';
    if(!schoolYears(s))return 'Менять обучение можно с 7 до 16 лет';
    if(s.pending)return 'Сначала ответьте на событие';
    const duty=c.homeDutyUntil(s);
    if(duty)return `До ${duty} лет вы помогаете дому после закрытия пристани`;
    if(s.upbringing.lastEnroll===s.age)return 'Повторный выбор доступен в следующем году';
    if(s.economy.captivity||s.roads.journey||s.justice.prisonUntil>s.clock)return 'Сейчас сменить обучение нельзя';
    return '';
  }
  function requestEnrollment(s,c) {
    if(enrollmentLock(s,c))return false;
    c.enter(s,'v7-enroll');
    return true;
  }
  function educationEvent(s,c,id) {
    const body=id==='school'?'Вам предлагают устроиться на учёбу.':
      id==='apprentice'?'Появилось новое место у мастера, а храм пересматривает список учеников.':
      'Можно изменить распорядок на оставшиеся годы детства.';
    const title=id==='school'?'Куда пойти учиться?':'Как продолжить учёбу?';
    const guardian=s.people.find(n=>n.role==='guardian'&&n.alive&&n.place===s.place);
    const situation=`В запасе семьи ${s.upbringing.reserve} зм. Долг семьи — ${s.upbringing.debt} зм.`;
    const duty=c.homeDutyUntil(s);
    const choices=Object.entries(c.education).map(([course,def])=>{
      const restriction=duty&&course!=='work'?`До ${duty} лет вы помогаете семье`:courseLock(s,c,course),price=fee(s,c,course);
      const hint=course==='work'?'Ремесло +1 и семейный запас +5 зм в год. На личную практику остаётся меньше времени.':
        `${c.skillNames[def.skill]} +${def.gain} в год. ${price?`${price} зм из семейного запаса каждый год.`:'Бесплатно.'}`;
      return {label:def.name,hint,education:course,lock:restriction,require:()=>!restriction,
        effects:course==='work'?{support:1}:def.skill?{[def.skill]:1}:{},
        outcome:course==='work'?'Вы будете помогать семье и учиться на повседневных делах. В следующем году выбор можно пересмотреть.':`Ваше обучение — «${def.name}».`};
    });
    return {id,title,tag:'Обучение',text:`${guardian?`С вами ${guardian.name}. `:''}${body} ${situation}`,choices};
  }

  function changeReserve(s,amount) {
    const home=s.upbringing, balance=home.reserve+amount;
    if(balance<0)home.debt=Math.min(300,home.debt-balance);
    home.reserve=Math.max(0,Math.min(400,balance));
  }
  function reduceDebt(s,amount) {
    s.upbringing.debt=Math.max(0,s.upbringing.debt-amount);
  }
  function helpWithIncome(s,amount){
    const payment=Math.min(amount,s.upbringing.debt);
    reduceDebt(s,payment);
    changeReserve(s,amount-payment);
  }
  function familyPayment(s,c) {
    if(!s.alive||s.age<16||s.pending||s.economy.captivity||s.justice.prisonUntil>s.clock||s.roads.journey)return false;
    const payment=Math.min(s.money,s.upbringing.debt);
    if(!payment)return false;
    reduceDebt(s,payment);
    const changes=c.apply(s,{money:-payment});
    c.record(s,'Помощь семье',`Вы передали ${payment} зм в счёт семейного долга. Осталось ${s.upbringing.debt} зм.`,'upbringing',changes);
    return true;
  }
  function childhoodYear(s,c) {
    const home=s.upbringing,level=tier(s);
    if(s.age===10&&recommended(s)&&!patron(s)){
      c.meet(s,{id:'family-contact',role:'mentor',hobby:'reading',job:'Знакомство семьи'});
      const n=patron(s);
      if(n)c.record(s,'Семейное знакомство',`${n.name} знает дела вашей семьи и обещает помочь с первым местом службы.`,'person');
    }
    // At sixteen the completed year still belongs to the family budget.
    const scale=s.economy.harsh?1:0;
    const lean=s.world.market==='shortage'||s.weather==='famine';
    const parents=s.people.filter(n=>n.role==='guardian');
    const sick=parents.some(n=>n.alive&&n.status==='ill');
    const lost=parents.filter(n=>!n.alive).length;
    const work=s.education==='work'?5:0;
    const margin=level.margin+(s.roads.housing==='family'&&c.place(s).type==='village'?1:0)+work;
    changeReserve(s,margin-(lean?4+scale:0)-(sick?5:0)-lost*4-c.familyLoss(s));
    if(s.age>=6&&c.random(s)<(lean?.22:.13)){
      const bill=8+Math.floor(c.random(s)*8);
      const reason=c.pick(s,[
        ['Сломалась печь', 'Нужны глина и работа печника.'],
        ['Плата за жильё выросла','Хозяин пересчитал плату за прошедшую зиму.'],
        ['Подвёл урожай','Приходится докупать припасы.'],
        ['Дома появились расходы на лечение','Семье пришлось купить лекарства и пропустить несколько рабочих дней.']
      ]);
      changeReserve(s,-bill);
      c.record(s,reason[0],`${reason[1]} Из семейных денег ушло ${bill} зм. Остаток — ${home.reserve} зм.`,'upbringing');
    }
    if(home.debt&&home.reserve>10){
      const payment=Math.min(home.debt,home.reserve-10,Math.max(3,level.margin));
      reduceDebt(s,payment);changeReserve(s,-payment);
    }
    const tuition=fee(s,c,s.education);
    if(!tuition)return;
    if(home.reserve>=tuition){changeReserve(s,-tuition);return;}
    s.education='work';
    c.record(s,'Пришлось прервать учёбу',`Семья не смогла внести ${tuition} зм за год. Пока вы помогаете дома. Позднее можно найти другое место или вернуться к учёбе.`,'upbringing');
  }
  function crisis(s) {
    const home=s.upbringing;
    if(home.debt<9||s.clock<home.pressedUntil||!parentHere(s))return null;
    if(s.age>=9&&s.age<16)return 'v7-family-crisis';
    if(s.age>=18&&s.dark&&home.debt>=15)return 'v7-family-creditor';
    return null;
  }
  function debtEvent(s,id) {
    const adult=id==='v7-family-creditor';
    const debt=s.upbringing.debt,contact=patron(s);
    const smaller=Math.min(7,debt);
    const choices=[
      {label:'Внести долг из своих денег',hint:`−${debt} зм из вашего кошелька. Семейный долг будет закрыт.`,cost:debt,effects:{money:-debt},debtPayment:debt,outcome:'Семья больше ничего не должна этому кредитору.'},
      {label:'Попросить храм и соседей помочь',hint:`Связи от 45. Семейный долг уменьшится на ${smaller} зм.`,
        require:state=>state.support>=45,lock:'Нужны связи от 45',effects:{support:2},debtPayment:smaller,outcome:'Храм и соседи собрали часть суммы, семье дали время.'},
      adult?
        {label:'Отказать кредитору',hint:'Долг семьи останется. Возможен штраф; нового требования не будет год.',effects:{spirit:-2},debtRefusal:true,outcome:'Вы не согласились отвечать за чужой договор. Кредитор отложил разбирательство.'}:
        {label:'Уделять больше времени работе дома',hint:'Помощь семье принесёт 5 зм в год. Учёбу можно возобновить позднее.',education:'work',effects:{spirit:-2,craft:1},outcome:'Вы берёте на себя часть домашних дел, чтобы близкие могли больше работать.'}
    ];
    if(contact)choices.push({label:`Обратиться к ${contact.name}`,hint:'Знакомство семьи поможет погасить долг. Связи −8.',effects:{support:-8},debtPayment:debt,outcome:'Семейный знакомый договорился с кредитором и погасил долг.'});
    if(adult)choices.push({label:'Принять кабальный договор',hint:`Долг ${debt} зм перейдёт в требование за вашу свободу. Возможны отработка, помощь, выкуп или побег.`,debtBond:true,outcome:'Вы приняли на себя долг семьи. Кредитор ограничил вашу свободу до его погашения.'});
    return {id,tag:'Семейный долг',title:adult?'Кредитор пришёл за семейным долгом':'У семьи не хватает денег',
      text:`Семья задолжала ${debt} зм. ${adult?'Кредитор предлагает вам взять обязательство на себя.':'Дома обсуждают, как выплатить долг и продолжить жить на прежнем месте.'}`,choices};
  }

  function firstWork(s,c) {
    const contact=patron(s),smallStart=s.education!=='workshop'&&s.skills.craft<15;
    const mentor=s.people.find(n=>n.id==='iven'&&n.met&&n.alive&&n.place===s.place);
    const lease=farmDeposit(s);
    const choices=[
      {label:smallStart?'Брать подённую работу':'Устроиться в мастерскую',
        hint:smallStart?'Работа нестабильна. Первые четыре сезона заработок ниже на 25%.':
          `${s.education==='workshop'?'Место открыла учёба у мастера.':'Место открывает опыт работы руками.'} Базовый доход 15 зм за сезон.`,
        effects:{money:smallStart?3:8,spirit:2},setPath:'common',dayLabor:smallStart,
        outcome:smallStart?'Пока вы перебиваетесь заказами с рынка. Через год появятся рекомендации для постоянного места.':'Теперь вы работаете в мастерской.'},
      {label:'Заняться фермерством',hint:`${lease?`Первый взнос ${lease} зм. `:''}Базовый доход 18 зм за сезон.`,
        cost:lease,require:state=>state.origin==='farm'||state.skills.craft>=12,lock:'Нужно ремесло от 12 или опыт фермерской семьи',
        effects:{money:-lease},setPath:'farmer',outcome:'Вы начинаете хозяйство на арендованной земле.'},
      {label:'Устроиться писарем',hint:'В канцелярии приняли вашу пробную запись. Базовый доход 24 зм за сезон.',
        require:state=>state.skills.letters>=22,lock:'Нужна грамота от 22',effects:{money:3,letters:1},setPath:'clerk',outcome:'Вас приняли писарем.'}
    ];
    if(contact?.place===s.place){
      choices.push({label:`Принять предложение семьи от ${contact.name}`,hint:s.origin==='noble'?'Служба в делах знатного дома. Доброе имя +4.':'Место помощника писаря по рекомендации. Грамота +4.',
        effects:s.origin==='noble'?{renown:4,money:14}:{letters:4,money:8},setPath:s.origin==='noble'?'noble':'clerk',
        outcome:`${contact.name} лично представляет вас человеку, у которого вы теперь работаете.`});
    }
    choices.push({label:'Наняться в охрану каравана',hint:'Базовый доход 29 зм за сезон; опасная работа в дороге.',
      require:state=>state.skills.combat>=18,lock:'Нужен бой от 18',effects:{money:5},setPath:'mercenary',
      outcome:'Вы поступаете в наёмный отряд. Первое назначение связано с охраной караванов.'});
    const trade=!smallStart&&s.education==='workshop'&&mentor?`${mentor.name} предлагает остаться у верстака после ученичества.`:
      smallStart?'Без достаточной подготовки можно наняться на день.':'На работе уже пригодится ремесло, которому вы успели научиться.';
    const reference=contact?.place===s.place?` Знакомый семьи ${contact.name} готов представить вас работодателю.`:'';
    return {id:'adult',tag:'Работа',title:'Собственное имя: первая работа',text:
      `Вам шестнадцать. ${trade}${reference}`,choices:choices.filter(o=>!o.require||o.require(s))};
  }
  function resolve(s,c,e,o) {
    if(o.education){
      s.education=o.education;
      s.upbringing.lastEnroll=s.age;
    }
    if(e.id==='adult'){
      const home=s.upbringing;
      const gift=Math.min(home.reserve,Math.max(0,tier(s).margin*2-home.debt));
      if(gift>=3){
        changeReserve(s,-gift);
        const changes=c.apply(s,{money:gift});
        c.record(s,'Помощь перед началом работы',`Семья передала вам ${gift} зм из своего запаса.`,'upbringing',changes);
      }
      if(o.dayLabor)home.firstJob={until:s.turn+5,path:'common'};
    }
    if(e.id==='v7-family-crisis'||e.id==='v7-family-creditor'){
      const home=s.upbringing;
      home.pressedUntil=s.clock+(s.age<16?36:12);
      if(o.debtPayment)reduceDebt(s,o.debtPayment);
      if(o.debtRefusal&&s.dark&&!s.justice.case&&s.support<55)s.justice.case={name:'спор о семейном долге',fine:Math.ceil(home.debt/2)};
      if(o.debtBond){
        const price=home.debt;
        home.debt=0;
        c.startFamilyBond(s,price);
      }
    }
  }
  const dayLabor = s => s.upbringing?.firstJob?.path===s.path && s.turn<s.upbringing.firstJob.until;
  function farmDeposit(s){
    return s.origin==='farm'||rank(s)>=3||s.upbringing.farmed?0:8;
  }
  function valid(s) {
    const u=s.upbringing,int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
    if(!u||!tier(s)||typeof u.farmed!=='boolean'||!int(u.reserve,0,400)||!int(u.debt,0,300)||!int(u.lastEnroll,-1,15)||!int(u.pressedUntil,0,20024))return false;
    if(u.firstJob!==null&&(!u.firstJob||u.firstJob.path!=='common'||!int(u.firstJob.until,1,10004)))return false;
    if(s.pending==='v7-enroll'&&!schoolYears(s))return false;
    if(s.pending==='v7-family-crisis'||s.pending==='v7-family-creditor')return crisis(s)===s.pending;
    return true;
  }
  const api={tiers,tier,rank,initialize,fee,enrollmentLock,requestEnrollment,educationEvent,childhoodYear,crisis,debtEvent,firstWork,resolve,dayLabor,farmDeposit,familyPayment,changeReserve,helpWithIncome,isEvent,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateUpbringing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
