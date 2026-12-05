(function (root) {
  'use strict';
  const {groups,entries}=typeof module!=='undefined'&&module.exports?require('./careers-content.js'):root.FateCareersContent;
  const byId=Object.fromEntries(entries.map(career=>[career.id,career]));
  const validId=id=>typeof id==='string'&&Object.hasOwn(byId,id);
  const thresholds=[0,5,11,20];
  const nextDelay=[4,6,8,0];
  const portIds=['baldur','waterdeep','neverwinter','saltshore'];
  const EVENT='v8-career';
  const riskyCareer=career=>career.dark||['underworld','occult'].includes(career.group);
  const active=s=>s.careers.active?{definition:byId[s.careers.active],progress:s.careers.records[s.careers.active]}:null;
  const isEvent=id=>id===EVENT;
  const relationshipId=id=>`career-${id}`;
  const careerName=(career,progress)=>progress.step===4?career.endings[progress.route==='daring'?1:0]:career.name;

  function initialize(s) {
    s.careers={active:null,records:{},lastStarted:-1};
  }
  function interruption(s) {
    if(!s.alive)return 'История завершена';
    if(s.economy.captivity)return 'Пока вы в неволе';
    if(s.justice.prisonUntil>s.clock)return 'Пока вы отбываете срок';
    if(s.roads.journey)return 'Вы в дороге';
    return '';
  }
  function canWork(s,project) {
    return project&&!interruption(s)&&project.progress.place===s.place;
  }
  function qualification(s,c,id) {
    if(!validId(id))return 'Неизвестная карьера';
    const career=byId[id];
    if(s.age<(riskyCareer(career)?18:16))return `Открывается с ${riskyCareer(career)?18:16} лет`;
    if(riskyCareer(career)&&!s.dark)return 'Нужно включить тяжёлые события при рождении';
    if(career.city&&c.place(s).type!=='city')return 'Для этого нужен город';
    if(career.coast&&!portIds.includes(s.place))return 'Нужен морской порт';
    const discount=career.guild&&s.guilds[career.guild]?.joined?4:0;
    const required=career.need-discount;
    if(s.skills[career.skill]<required)return `Навык «${c.skillNames[career.skill]}» от ${required}`;
    return '';
  }
  function startLock(s,c,id,{fee,ignorePending=false}={}) {
    if(!validId(id))return 'Неизвестная карьера';
    const blocked=interruption(s);
    if(blocked)return blocked;
    if(s.pending&&!ignorePending)return 'Сначала ответьте на событие';
    if(s.careers.active===id)return 'Это ваше текущее дело';
    if(s.careers.lastStarted===s.turn)return 'Новое дело можно выбрать в следующем сезоне';
    const previous=s.careers.records[id];
    if(previous){
      if(previous.place!==s.place)return `Дело ждёт в поселении ${c.places.find(p=>p.id===previous.place).name}`;
      return '';
    }
    const cost=fee??byId[id].fee;
    return qualification(s,c,id)||(s.money<cost?`На старт нужно ${cost} зм`:'');
  }
  function start(s,c,id) {
    if(startLock(s,c,id))return false;
    const changes=s.careers.records[id]?[]:c.apply(s,{money:-byId[id].fee});
    return establish(s,c,id,changes);
  }
  function establish(s,c,id,changes) {
    const state=s.careers,career=byId[id];
    const previous=state.records[id];
    if(previous)previous.next=Math.max(previous.next,s.clock+1);
    else {
      state.records[id]={step:0,standing:0,next:s.clock+2,place:s.place,route:null,lastRoutine:s.clock};
      c.record(s,'Новое дело',`${career.name} в поселении ${c.place(s).name}. Первые новости появятся через несколько месяцев.`,'career',changes);
      c.meet(s,{id:relationshipId(id),role:'guild',job:career.contact});
    }
    if(previous)c.record(s,'Возвращение к делу',`${career.name}. Связи и опыт остались с вами.`,'career');
    state.active=id;
    state.lastStarted=s.turn;
    return true;
  }
  function pause(s,c) {
    if(!s.alive||s.pending||!s.careers.active)return false;
    const career=byId[s.careers.active];
    s.careers.active=null;
    c.record(s,'Перерыв в деле',`${career.name}. Накопленный опыт и место дела сохранились. До возвращения оно не приносит дохода и не требует содержания.`,'career');
    return true;
  }
  function finances(s,c) {
    const project=active(s);
    if(!canWork(s,project))return {income:0,expense:0,time:0};
    const {definition:career,progress}=project;
    const {step,route}=progress;
    const demand=c.careerDemand(s,career.id,c.modifiers(s)[career.market]||1);
    const income=step?Math.round((step*3+(route==='daring'?step:0))*demand):0;
    return {income,expense:1+step,time: .12};
  }
  function tick(s,c) {
    const project=active(s);
    if(!canWork(s,project))return;
    const {definition:career,progress}=project;
    const lag=s.clock-progress.lastRoutine;
    if(lag<3)return;
    progress.lastRoutine=s.clock;
    progress.standing=Math.min(100,progress.standing+1);
    const changes=c.apply(s,{[career.skill]:c.passiveGain(s,career.skill,1,45)});
    if(progress.route==='daring'&&career.heat&&progress.step>=2){
      s.justice.heat=Math.min(100,s.justice.heat+Math.ceil(career.heat/3));
    }
    c.record(s,`${careerName(career,progress)}: будни`,career.routine,'career',changes,true);
  }
  function nextEvent(s) {
    const project=active(s);
    if(!canWork(s,project)||s.justice.case)return null;
    const {progress}=project;
    return progress.step<4&&s.clock>=progress.next&&progress.standing>=thresholds[progress.step]?EVENT:null;
  }
  function event(s,c) {
    if(!isEvent(s.pending))return null;
    const project=active(s);
    if(!project||project.progress.step>=4)return null;
    const {definition:career,progress}=project;
    const stage=career.phases[progress.step];
    const last=progress.step===3;
    const minSkill=career.need+8;
    const finalLock=state=>!last||state.skills[career.skill]>=minSkill;
    const steadyCost=2+2*progress.step;
    const daringCost=1+progress.step;
    const reward=7+4*progress.step;
    const dc=10+2*progress.step+(career.heat>=18?1:0);
    const daringRenown=career.heat?-2:3;
    const daringDanger=career.heat>=18?3:career.heat?1:0;
    const extra=last? ` Для завершения нужен навык «${c.skillNames[career.skill]}» от ${minSkill}.`:'';
    const risk=career.heat?(s.dark?' Внимание стражи может вырасти.':' Требуются тяжёлые события.'):'';
    const contact=s.people.find(n=>n.id===relationshipId(career.id)&&n.alive);
    const text=contact?`${stage.text} Ваш контакт — ${contact.name}.`:stage.text;
    return {id:EVENT,tag:career.name,title:stage.title,text,choices:[
      {label:stage.steady[0],hint:`Вложить ${steadyCost} зм. Доброе имя +${last?6:2}.${extra}`,cost:steadyCost,
        require:finalLock,lock:extra.trim(),effects:{money:-steadyCost,renown:last?6:2,support:2},outcome:stage.steady[1]},
      {label:stage.daring[0],hint:`Ставка ${daringCost} зм. Успех принесёт ${reward} зм.${risk}${extra}`,cost:daringCost,
        require:state=>finalLock(state)&&(!career.heat||state.dark),lock:!s.dark&&career.heat?'Нужно включить тяжёлые события':extra.trim(),
        check:[career.skill,dc],stylish:!!career.stylish,
        effects:{money:-daringCost},success:{money:reward,renown:daringRenown,[career.skill]:2},failure:{spirit:-2,health:-daringDanger},
        outcome:stage.daring[1],failureOutcome:'Договор сорвался. Часть затрат потеряна, а дело придётся отложить.'},
      {label:'Отложить решение',hint:'Возможность вернётся через четыре месяца. Деньги и опыт сохранятся.',effects:{},
        outcome:'Вы оставляете дело на подготовке. Когда появится время и запас, можно будет вернуться к решению.'}
    ]};
  }
  function resolve(s,c,e,index,passed) {
    if(!isEvent(e.id))return;
    const {definition:career,progress}=active(s);
    if(index===2){progress.next=s.clock+4;return;}
    if(index===1&&career.heat){
      s.justice.heat=Math.min(100,s.justice.heat+career.heat);
      if(!s.justice.case&&c.random(s)<(.035+s.justice.heat/240)){
        s.justice.case={name:career.name.toLowerCase(),fine:18+Math.floor(s.justice.heat/3)};
        c.record(s,'Дело заинтересовало стражу','Вас вызовут на разбирательство. За последние поступки может грозить штраф или срок.','law');
      }
    }
    if(!passed){
      progress.standing=Math.max(0,progress.standing-1);
      progress.next=s.clock+4;
      return;
    }
    progress.route=index===0?'steady':'daring';
    progress.standing=Math.min(100,progress.standing+(index===0?5:7));
    const contact=s.people.find(n=>n.id===relationshipId(career.id)&&n.alive);
    if(contact){
      contact.trust=Math.max(0,Math.min(100,contact.trust+(index===0?3:-1)));
      contact.memories=[...contact.memories,{clock:s.clock,text:e.choices[index].outcome}].slice(-4);
    }
    progress.next=s.clock+nextDelay[progress.step];
    const asset=career.phases[progress.step].asset;
    const completedChapter=progress.step;
    progress.step++;
    if(index===0&&career.heat)s.justice.heat=Math.max(0,s.justice.heat-(progress.step===4?14:4));
    const finished=progress.step===4;
    c.record(s,finished?'Наследие вашего дела':'Дело растёт',`${careerName(career,progress)}. ${asset} теперь часть вашей истории.`,'career');
    applyMilestone(s,c,career,completedChapter,index);
  }

  function applyMilestone(s,c,career,chapter,index){
    const bold=index===1;
    if(career.id==='lender'&&chapter===1&&bold&&!s.flags.land){
      s.flags.land=true;
      s.roads.landPlace=s.place;
      c.record(s,'Усадьба по долговой книге','Участок добавлен к вашему хозяйству. Его можно заложить или потерять, как любую землю.','career');
    }
    if(career.id==='soulbroker'&&chapter===2&&bold){
      s.flags.pact=true;
      c.record(s,'Клятва Плану','Ваше имя записано в магическом договоре. Договор виден среди семейных и хозяйственных обстоятельств.','career');
    }
    if(career.id==='lich'&&chapter===3&&bold){
      const changes=c.apply(s,{arcana:5,spirit:-5});
      c.record(s,'Опорный артефакт склепа','Исследование продвинулось, но близость к Завесе отняла душевные силы.','career',changes);
    }
    if((career.id==='brigand'||career.id==='pirate')&&chapter>=2){
      s.world.safety=Math.max(0,Math.min(100,s.world.safety+(bold?-8:7)));
      c.record(s,'Дело отозвалось в округе',bold?'Свободные поездки здесь стали опаснее.':'Стража и путники говорят, что по округе стало спокойнее ездить.','career');
    }
    if((career.id==='tavern'||career.id==='clinic')&&chapter===3&&!bold){
      const changes=c.apply(s,{support:6});
      c.record(s,'Люди знают, куда идти','Открытое дело стало местом, где можно найти помощь. Связи в округе окрепли.','career',changes);
    }
  }
  function valid(s,c) {
    const state=s.careers;
    const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
    if(!state||!state.records||typeof state.records!=='object'||Array.isArray(state.records)||!int(state.lastStarted,-1,s.turn))return false;
    if(state.active!==null&&(!validId(state.active)||!Object.hasOwn(state.records,state.active)))return false;
    for(const [id,p] of Object.entries(state.records)){
      if(!validId(id)||!p||!int(p.step,0,4)||!int(p.standing,0,100)||!int(p.next,0,20020)||
        !int(p.lastRoutine,0,s.clock)||!c.places.some(place=>place.id===p.place)||
        !(p.step===0?p.route===null:['steady','daring'].includes(p.route)))return false;
    }
    return !isEvent(s.pending)||nextEvent(s)===EVENT;
  }

  const api={groups,entries,thresholds,active,isEvent,careerName,riskyCareer,initialize,startLock,start,establish,pause,finances,tick,nextEvent,event,resolve,valid,qualification};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateCareers=api;
})(typeof globalThis!=='undefined'?globalThis:this);
