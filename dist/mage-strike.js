(function(root){
  'use strict';
  const EVENT='v12-mage-strike';
  const SHIPMENT=new Set(['trader','artificer','tower','smuggler','courier','clinic']);
  const roles=['order','study','family','travel'];
  const reducedWork='Заказы на перевозку приостановлены';
  const isEvent=id=>id===EVENT;
  const father=s=>s.people.find(n=>n.id==='parent-b');
  const current=s=>s.sagas.some(a=>a.id==='mage-strike');
  const relevantTrip=s=>s.river&&!s.river.moved&&s.age>=s.river.age+3;

  function start(s,c){
    if(s.strike||s.age<7)return;
    const parent=father(s);
    const study=s.education==='arcane'||s.focus==='magic';
    const order=s.age>=16&&(SHIPMENT.has(s.careers.active)||s.path==='clerk'&&s.guilds.merchants.joined);
    const family=parent?.alive&&parent.place===s.place&&(c.familyRank(s)<=2||s.upbringing.reserve<18);
    const role=order?'order':study?'study':family?'family':relevantTrip(s)?'travel':null;
    if(!role)return;
    s.strike={role,choice:null,place:s.place,oldJob:null,delayed:false};
    if(role==='order')c.record(s,'Ваш груз остался у круга','Поставщик уже принял заказ. Пока телепортация стоит, вам придётся объяснить покупателю, почему товар задержан.','career');
    if(role==='study')c.record(s,'Урок без привозных реагентов','Для следующих занятий не хватает привозных материалов. Обычная практика замедлится, пока маги разбираются со сбором.','upbringing');
    if(role==='family'){
      const reserve=s.upbringing.reserve,paid=Math.min(8,reserve);
      s.strike.oldJob=parent.job;
      parent.job=reducedWork;
      c.reserve(s,-8);
      const text=`${parent.name} остался без заказов, связанных с перевозками. На жизнь ушло ${paid} зм из семейного запаса${paid<8?`, долг вырос на ${8-paid} зм`:''}.`;
      c.record(s,'Забастовка задела отцовский заработок',text,'upbringing');
      c.remember(s,parent,text);
    }
  }
  function finish(s,c){
    const story=s.strike;
    if(!story)return;
    const here=s.place===story.place;
    if(story.role==='order'){
      const paid=story.choice==='caravan'?10:story.choice==='local'?3:0;
      const text=paid?paid===10?'Караван успел доставить груз. Покупатель выплатил 10 зм.':'Местный заказчик заплатил 3 зм за замену.':
        'Покупатель дождался конца срока и забрал заказ у другого поставщика.';
      c.record(s,'Расчёт за задержанный заказ',text,'career',c.apply(s,{money:paid}));
    }
    if(story.oldJob){
      const n=father(s);
      if(n?.alive&&n.job===reducedWork){
        n.job=story.oldJob;
        c.record(s,'У отца снова есть работа',`${n.name} снова получает заказы на перевозку. Семейный долг остаётся к выплате.`,'upbringing');
      }
    }
    if(story.role==='study'&&here)c.record(s,'В учебную комнату вернулись материалы','Обычные занятия магией можно продолжать. Разобранные записи остаются у вас.','upbringing');
    s.strike=null;
  }
  function tick(s,c){
    if(!current(s)){finish(s,c);return;}
    start(s,c);
  }
  function delayMove(s,c,n){
    if(!current(s))return false;
    if(s.strike?.delayed)return true;
    if(!s.strike)start(s,c);
    if(!s.strike)return false;
    s.strike.delayed=true;
    const text='Груз вместе с дорожной описью остался у закрытого круга. Отъезд в город отложен до возобновления перевозок.';
    c.record(s,`${n.name} откладывает отъезд`,text,'person');
    c.remember(s,n,text);
    return true;
  }
  const holdsJob=(s,n)=>n.id==='parent-b'&&Boolean(s.strike?.oldJob);
  function nextEvent(s,c){
    const a=s.strike;
    return a&&a.choice===null&&a.role!=='travel'&&a.place===s.place&&!c.unavailable(s)&&
      (a.role!=='family'||father(s)?.alive)?EVENT:null;
  }
  function event(s,c){
    const a=s.strike;
    if(!a)return null;
    if(a.role==='order')return {id:EVENT,tag:'Забастовка магов',title:'Покупатель ждёт ваш заказ',text:'Телепортационные круги закрыты. Срок скоро истечёт. Караван обойдётся дорого, а местный товар придётся предложить со скидкой.',choices:[
      {label:'Оплатить обычный караван',hint:'6 зм сейчас. После забастовки покупатель заплатит 10 зм.',cost:6,route:'caravan',effects:{money:-6},outcome:'Вы переписываете накладную на караван и предупреждаете покупателя о задержке.'},
      {label:'Заменить груз местным товаром',hint:'Предстоит уговорить покупателя на замену. После завершения получите 3 зм.',route:'local',effects:{},outcome:'Вы предлагаете замену и договариваетесь о меньшей цене.'},
      {label:'Отпустить покупателя',hint:'Сохраните деньги на доставку. Покупатель заберёт заказ.',route:'wait',effects:{},outcome:'Вы отдаёте покупателю его накладную и снимаете заказ с учёта.'}
    ]};
    if(a.role==='study')return {id:EVENT,tag:'Забастовка магов',title:'Прерванные занятия магией',text:'Учитель показывает пустой шкаф. Можно заниматься по старым записям, купить остаток реагентов или попросить местных магов подобрать замену.',choices:[
      {label:'Взять оставшиеся материалы',hint:'5 зм. Уроки приблизятся к обычному темпу.',cost:5,route:'materials',effects:{money:-5},outcome:'Вы делите остатки материала на несколько следующих занятий.'},
      {label:'Попросить подобрать местную замену',hint:'Гильдия магов или навык магии от 15. Уроки приблизятся к обычному темпу.',route:'substitute',require:state=>state.guilds.mages.joined||state.skills.arcana>=15,lock:'Нужны гильдия магов или магия от 15',effects:{},outcome:'Учитель соглашается провести следующую практику на местных материалах.'},
      {label:'Остаться за книгами',hint:'Платить не нужно. Практика будет идти медленнее.',route:'wait',effects:{},outcome:'До открытия кругов вы разбираете старые уроки по записям.'}
    ]};
    const parent=father(s);
    return {id:EVENT,tag:'Забастовка магов',title:'Семья осталась без выплат',text:`${parent.name} приходит с пустыми руками. Дом уже потратил деньги на еду, а следующий заказ отложен. Текущий семейный долг — ${s.upbringing.debt} зм.`,choices:[
      {label:'Отдать семье часть своих денег',hint:'6 зм из личного кошелька. Сначала они пойдут на семейный долг.',cost:6,route:'pay',effects:{money:-6},outcome:'Дома пересчитывают запас и закрывают часть обязательств.'},
      {label:'Попросить о работе на местном складе',hint:'Доверие отца от 45. Семья заработает 4 зм.',require:state=>father(state)?.trust>=45,lock:'Нужно доверие отца от 45',route:'aid',effects:{support:1},outcome:'На складе есть короткая смена, которой хватит на часть расходов.'},
      {label:'Экономить до открытия кругов',hint:'Семья пока обойдётся имеющимися средствами.',route:'wait',effects:{},outcome:'Дома откладывают покупки и пересматривают расходы.'}
    ]};
  }
  function resolve(s,c,e,o){
    if(!isEvent(e.id))return;
    s.strike.choice=o.route;
    if(s.strike.role==='family'){
      if(o.route==='pay'||o.route==='aid')c.familyIncome(s,o.route==='pay'?6:4);
      c.remember(s,father(s),o.outcome);
    }
  }
  function modifiers(s,m){
    if(s.strike?.role==='study'&&['materials','substitute'].includes(s.strike.choice)&&s.strike.place===s.place)m.magic=Math.max(m.magic,.95);
    if(s.strike?.role==='order'&&s.strike.place===s.place&&s.path==='clerk')m.clerk*=.8;
    return m;
  }
  function careerDemand(s,id,demand){
    if(s.strike?.role!=='order'||s.strike.place!==s.place||!SHIPMENT.has(id))return demand;
    return Math.min(1,demand)*(s.strike.choice==='caravan'?.9:.7);
  }
  function lesson(s,gain){
    if(s.strike?.role!=='study'||s.strike.place!==s.place||['materials','substitute'].includes(s.strike.choice))return gain;
    return Math.max(0,gain-1);
  }
  function note(s){
    const a=s.strike;
    if(!a||s.place!==a.place)return '';
    if(a.role==='order')return 'Круги закрыты. Ваш заказ остаётся на учёте до конца забастовки.';
    if(a.role==='family')return 'Заказы отца зависят от того, когда снова пойдут грузы.';
    if(a.role==='study')return 'Магические занятия зависят от того, чем вы заменили привозные материалы.';
    return '';
  }
  function valid(s,c){
    const a=s.strike;
    if(a===null)return !isEvent(s.pending);
    return Boolean(a&&roles.includes(a.role)&&c.places.some(p=>p.id===a.place)&&typeof a.delayed==='boolean'&&
      (a.oldJob===null||typeof a.oldJob==='string'&&a.oldJob.length<=80)&&
      [null,'caravan','local','materials','substitute','pay','aid','wait'].includes(a.choice)&&
      (!isEvent(s.pending)||a.choice===null&&a.role!=='travel'&&a.place===s.place&&current(s)));
  }
  const api={isEvent,start,tick,delayMove,holdsJob,nextEvent,event,resolve,modifiers,careerDemand,lesson,note,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateMageStrike=api;
})(typeof globalThis!=='undefined'?globalThis:this);
