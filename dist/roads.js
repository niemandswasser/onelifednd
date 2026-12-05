(function(root){
  'use strict';
  const D=typeof module!=='undefined'&&module.exports?require('./ventures.js'):root.FateVentures;
  const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
  const cap=(n,min=0,max=100)=>Math.min(max,Math.max(min,n));
  const prisonScenes=[['День по расписанию','День начинается и заканчивается по чужому распорядку. Вы стараетесь сохранить силы и связь с теми, кто ждёт снаружи.'],['Письмо за стены','Письмо идёт дольше обычного. Даже несколько строк напоминают, что жизнь не ограничивается этим двором.'],['Книга из общей стопки','Вам достаётся потрёпанная книга. Читаете медленно: возможность побыть наедине со своими мыслями сейчас особенно ценна.'],['Двор для прогулки','Во время прогулки кто-то считает шаги, кто-то разговаривает. Вы отмечаете прошедший месяц и думаете о возвращении.']];
  function initialize(s){
    s.roads={birthPlace:s.place,homePlace:s.place,landPlace:s.flags.land?s.place:null,housing:'family',lastHousingTurn:-1,journey:null,arrival:null,visited:[s.place],lastMoveTurn:-1};
    s.guilds=Object.fromEntries(Object.keys(D.guilds).map(id=>[id,{joined:false,rep:0,rank:0,step:0,next:0,lastRoutine:0,place:s.place,answers:[],route:'caution'}]));
    s.sports={active:null,levels:Object.fromEntries(Object.keys(D.sports).map(id=>[id,0])),form:50,wins:0,lastTrain:s.clock,lastContestTurn:-1};
    s.justice={heat:0,convictions:0,prisonUntil:0,case:null,lastDealTurn:-1,lastDecay:s.clock,lastPrisonScene:s.clock,appealed:false};
    for(const n of s.people)n.place=n.place||s.place;
  }
  const inPrison=s=>s.justice.prisonUntil>s.clock;
  const travelling=s=>s.roads.journey?.status==='travelling';
  function commonLock(s){return !s.alive?'История завершена':s.age<16?'Доступно с шестнадцати лет':s.pending?'Сначала ответьте на важную развилку':inPrison(s)?'Пока вы отбываете срок':travelling(s)?'Вы находитесь в дороге':'';}
  const settlement=(s,c)=>c.places.find(p=>p.id===s.place);
  function route(s,c,target){
    const from=settlement(s,c),to=c.places.find(p=>p.id===target);
    if(!to)return null;
    const sameRegion=(from.parent||from.id)===(to.parent||to.id);
    const fee=Math.round((sameRegion?8:16)*(s.world.road==='open'?1:1.25));
    return {from:from.id,target:to.id,fee,months:sameRegion?1:2};
  }
  function moveLock(s,c,target){
    const lock=commonLock(s);if(lock)return lock;
    const r=route(s,c,target);if(!r)return 'Неизвестное место';
    if(target===s.place)return 'Вы уже здесь';
    const closed=c.localRoadLock(s,target);if(closed)return closed;
    if(s.roads.arrival)return 'Сначала устройтесь после предыдущего переезда';
    if(s.roads.lastMoveTurn===s.turn)return 'Следующий переезд — после начала нового сезона';
    if(s.money<r.fee&&s.skills.craft<15)return `Нужно ${r.fee} зм на дорогу или ремесло от 15`;
    return '';
  }
  function requestMove(s,c,target){
    if(moveLock(s,c,target))return false;
    s.roads.journey={...route(s,c,target),status:'planning',due:0,working:false};c.enter(s,'v4-road-plan');return true;
  }
  function depart(s,c,index){
    if(index===2){s.roads.journey=null;c.record(s,'Пока остаётесь','Вы решили не торопиться с отъездом. Планы можно пересмотреть позже.','road');return;}
    const j=s.roads.journey;j.status='travelling';j.working=index===1;j.due=s.clock+j.months+(j.working?1:0);s.roads.lastMoveTurn=s.turn;
    c.record(s,'Дорога к другой жизни',`${c.places.find(p=>p.id===j.target).name}. ${j.working?'Вы помогаете каравану в обмен на проезд.':'За проезд заплачено.'} Предстоит провести в дороге ${j.due-s.clock} мес. Обычный заработок временно остановится.`,'road');
  }
  function legacyMove(s,c){
    if(travelling(s)||inPrison(s))return;
    const destinations=c.places.filter(p=>p.id!==s.place&&!c.localRoadLock(s,p.id));
    if(!destinations.length)return;
    const target=c.pick(s,destinations).id;
    s.roads.journey={...route(s,c,target),status:'travelling',due:s.clock+2,working:false};s.roads.lastMoveTurn=s.turn;
    c.record(s,'Вы собрались в дорогу',`Караван идёт в ${c.places.find(p=>p.id===target).name}. О дальнейшем устройстве придётся подумать на месте.`,'road');
  }
  function guildLock(s,c,id){
    if(!own(D.guilds,id))return 'Неизвестная гильдия';
    const lock=commonLock(s);if(lock)return lock;
    const d=D.guilds[id],g=s.guilds[id];
    if(g.joined)return 'Вы уже состоите в гильдии';
    if(Object.values(s.guilds).filter(g=>g.joined).length>=2)return 'На два объединения уже уходит свободное время';
    if(d.city&&settlement(s,c).type==='village')return 'Для вступления нужно приехать в город';
    if(Math.max(s.skills[d.skill],d.alternative?s.skills[d.alternative]:0)<d.threshold)return `Нужен навык ${d.threshold}: ${c.skillNames[d.skill]}${d.alternative?' или '+c.skillNames[d.alternative]:''}`;
    if(s.money<d.fee)return `Вступительный взнос ${d.fee} зм`;
    return '';
  }
  function joinGuild(s,c,id){
    if(guildLock(s,c,id))return false;
    const d=D.guilds[id],g=s.guilds[id];c.apply(s,{money:-d.fee});g.joined=true;g.rep=Math.max(g.rep,0);g.place=s.place;g.next=s.clock+2;g.lastRoutine=s.clock;
    c.meet(s,{id:`guild-${id}`,name:d.contact,role:'guild',hobby:d.hobby,job:d.kind});
    const person=s.people.find(n=>n.id===`guild-${id}`);if(person)person.place=s.place;
    c.record(s,`Вступление: ${d.name}`,`${d.text} Вскоре вам предложат первое поручение. Сезонный взнос — ${d.dues} зм.`,'guild');return true;
  }
  function leaveGuild(s,c,id){
    if(!own(D.guilds,id)||commonLock(s)||!s.guilds[id].joined)return false;
    s.guilds[id].joined=false;s.guilds[id].rep=Math.max(-20,s.guilds[id].rep-5);
    c.record(s,`Вы покидаете ${D.guilds[id].name}`,'Опыт и история остаются с вами. Членские преимущества и взносы больше не действуют.','guild');return true;
  }
  function nextEvent(s){
    if(s.age<16||!s.alive)return null;
    if(s.justice.case&&!inPrison(s))return 'v4-law-verdict';
    if(inPrison(s))return null;
    const j=s.roads.journey;
    if(j?.status==='planning')return 'v4-road-plan';
    if(travelling(s))return null;
    const a=s.roads.arrival;
    if(a&&s.clock>=a.due)return a.stage===0?'v4-road-home':'v4-road-work';
    for(const [id,g]of Object.entries(s.guilds))if(g.joined&&g.step<4&&s.clock>=g.next&&(!D.guilds[id].city||g.place===s.place))return `v4-guild-${id}-${g.step}`;
    return null;
  }
  function isEvent(id){return typeof id==='string'&&(['v4-road-plan','v4-road-home','v4-road-work','v4-law-verdict','v4-law-appeal'].includes(id)||Object.keys(D.guilds).some(g=>[0,1,2,3].some(n=>id===`v4-guild-${g}-${n}`)));}
  function event(s,id=s.pending,places=[]){
    const o=(label,hint,effects={},extra={})=>({label,hint,effects,...extra});
    if(id==='v4-road-plan'&&s.roads.journey){
      const j=s.roads.journey;
      return {id,title:'Собрать жизнь в дорогу',tag:'Переезд',text:`Впереди ${places.find(p=>p.id===j.target)?.name||'новое место'}. Нужно выбрать проезд. Вместе с вами переедут ребёнок и партнёр, если у вас общий дом. Родители и друзья останутся у себя.`,choices:[o('Оплатить место в караване',`${j.fee} зм; в дороге ${j.months} мес.`,{money:-j.fee},{cost:j.fee}),o('Отработать проезд','Нужно ремесло 15. Дорога на месяц дольше.',{health:-1},{require:s=>s.skills.craft>=15,lock:'Нужно ремесло 15'}),o('Пока остаться','Деньги и место жительства сохранятся.')]};
    }
    if(id==='v4-road-home'&&s.roads.arrival){
      const village=D.villages.some(v=>v.id===s.place),rent=village?5:12;
      return {id,title:village?'Где остановиться в деревне':'Первая комната в городе',tag:'Новый дом',text:'Дорога закончилась. Теперь нужны место для сна, привычный распорядок и люди, к которым можно обратиться.',choices:[o('Снять отдельную комнату',`${rent} зм; легче восстановить силы.`,{money:-rent,spirit:4},{cost:rent}),o('Начать с общего жилья','3 зм; шумнее, зато появляются знакомства.',{money:-3,support:3},{cost:3}),o('Переждать в самом простом ночлеге','Можно без запаса денег. Понадобится время устроиться.',{health:-2,spirit:-1})]};
    }
    if(id==='v4-road-work'&&s.roads.arrival)return {id,title:'Стать здесь своим',tag:'Новая жизнь',text:'Вы уже знаете дорогу к рынку и несколько лиц. Пора найти устойчивую работу и собственный круг. Текущая профессия сохраняется.',choices:[o('Попросить рекомендацию у мастера','Ремесло помогает найти первые заказы.',{}, {check:['craft',11],success:{money:8,renown:2},failure:{craft:2}}),o('Познакомиться через общее дело','Связи +5; обаяние +2.',{support:5,society:2}),o('Начать с доступной подработки','Запас +4 зм; ремесло +2.',{money:4,craft:2})]};
    if(id==='v4-law-verdict'&&s.justice.case){
      const fine=s.justice.case.fine;
      return {id,title:'Дело дошло до стражи',tag:'Закон',text:`Вас обвиняют в незаконном деле «${s.justice.case.name}». Можно оплатить назначенный штраф, принять срок или оспорить обвинение.`,choices:[o('Оплатить штраф',`${fine} зм; дело закроют штрафом.`,{money:-fine},{cost:fine}),o('Принять назначенный срок','Время будет идти дальше, обычная работа остановится.',{spirit:-3}),o('Добиваться разбора по документам','Грамота: СЛ 14. При неудаче останется срок.',{}, {check:['letters',14],success:{renown:1},failure:{spirit:-2}})]};
    }
    if(id==='v4-law-appeal'&&inPrison(s))return {id,title:'Прошение о пересмотре',tag:'Закон',text:'Можно подготовить прошение и оплатить работу с бумагами. Это не гарантирует уменьшения срока.',choices:[o('Подать обоснованное прошение','8 зм; грамота: СЛ 14. Успех уменьшит остаток срока.',{money:-8},{cost:8,check:['letters',14],success:{letters:2},failure:{spirit:-1}}),o('Дождаться назначенного освобождения','Новых расходов не будет.')]};
    const match=/^v4-guild-([a-z]+)-([0-3])$/.exec(id||'');
    if(match&&own(D.guilds,match[1])){
      const guildId=match[1],step=Number(match[2]),g=s.guilds[guildId];
      if(!g?.joined||g.step!==step)return null;
      const d=D.guilds[guildId],m=d.missions[step];
      const echo=step?g.route==='solidarity'?' В круге помнят, что прежде вы старались беречь людей.':g.route==='profit'?' Прошлое решение принесло выгоду, но не всем понравилась его цена.':' Вы уже показали, что не спешите принимать чужие условия.':'';
      return {...m,id,guildId,guildStep:step,tag:d.kind,text:m.text+echo};
    }
    return null;
  }
  function imprison(s,c){
    s.justice.convictions++;s.justice.prisonUntil=s.clock+Math.min(12,2+s.justice.convictions);s.justice.appealed=false;s.justice.case=null;
    if(s.roads.journey){s.roads.journey=null;c.record(s,'Дорога прервана','Поездка закончилась задержанием. Оплаченный проезд уже не вернуть.','law');}
    c.record(s,'Приговор',`Назначено ${s.justice.prisonUntil-s.clock} мес. заключения. Жизнь за стенами продолжится, освобождение наступит по сроку.`,'law');
  }
  function resolve(s,c,e,index,passed){
    if(e.id==='v4-road-plan')depart(s,c,index);
    if(e.id==='v4-road-home'){s.roads.arrival.stage=1;s.roads.arrival.due=s.clock+2;s.roads.arrival.housing=['room','shared','shelter'][index];s.roads.housing=s.roads.arrival.housing;s.roads.lastHousingTurn=s.turn;}
    if(e.id==='v4-road-work'){
      c.meet(s,{id:`local-${s.place}`,role:'club',hobby:s.hobbies.active[0]||'reading',job:'Местное дело'});
      const n=s.people.find(n=>n.id===`local-${s.place}`);if(n)n.place=s.place;
      c.record(s,'У жизни появился адрес','Вы нашли первые заказы и знакомых. Привыкание к новому месту больше не уменьшает заработок.','road');s.roads.arrival=null;
    }
    if(e.id==='v4-law-verdict'){
      if(index===0||(index===2&&passed)){s.justice.case=null;s.justice.heat=Math.max(0,s.justice.heat-25);c.record(s,'Дело завершено',index===0?'Штраф оплачен. Поступок всё равно останется в вашей истории.':'Доводы приняли, оснований для заключения не осталось.','law');}
      else imprison(s,c);
    }
    if(e.id==='v4-law-appeal'){s.justice.appealed=true;if(index===0&&passed){s.justice.prisonUntil=s.clock+Math.max(1,Math.ceil((s.justice.prisonUntil-s.clock)/2));c.record(s,'Прошение удовлетворено','Оставшийся срок уменьшен. Дата освобождения стала ближе.','law');}}
    if(e.guildId){
      const g=s.guilds[e.guildId],d=D.guilds[e.guildId],o=e.choices[index];
      g.rep=cap(g.rep+(passed?o.guildRep:o.failRep||0),-20,100);g.step++;g.next=s.clock+3;g.answers.push(index);if(o.route)g.route=o.route;
      if(o.illegal){s.justice.heat=cap(s.justice.heat+o.illegal);if(c.random(s)<(.04+s.justice.heat/250))s.justice.case={name:e.title,fine:20+Math.floor(s.justice.heat/4)};}
      if(o.leave){g.joined=false;c.record(s,'Выбрали собственный путь',`Вы покидаете ${d.name}. Общий опыт и знакомства сохранятся.`,'guild');}
      if(g.step===4)c.record(s,`${d.name}: своя история`,g.route==='solidarity'?'В объединении вас знают как человека, который старается отвечать и за последствия для других.':g.route==='profit'?'Ваше имя связано с удачными, порой сомнительными сделками. Выгода не всегда означает доверие.':'Вы прошли через непростые поручения и сохранили осторожность. Дальше можно продолжить работу или уйти.','guild');
    }
    if(s.flags.land&&!s.roads.landPlace)s.roads.landPlace=s.place;
  }
  function budget(s,c,income,expense){
    const p=settlement(s,c);
    if(p.type==='village')income*=s.path==='farmer'?1.12:['clerk','noble'].includes(s.path)?.65:['mercenary','adventurer','hero'].includes(s.path)?.82:.9;
    if(s.flags.land&&s.roads.landPlace&&s.roads.landPlace!==s.place)income-=3;
    if(s.roads.arrival)income*=.85;
    if(s.roads.housing==='shared')expense=Math.max(2,expense-2);
    if(s.roads.housing==='shelter')expense=Math.max(2,expense-4);
    if(s.sports.active)income*=.97;
    for(const [id,g]of Object.entries(s.guilds))if(g.joined){expense+=D.guilds[id].dues;income+=Math.max(0,g.rank);}
    if(travelling(s)){income=s.roads.journey.working?4:0;expense=5+c.childCount(s)*2;}
    if(inPrison(s)){income=s.focus==='work'?2:0;expense=0;}
    return {income:Math.max(0,income),expense:Math.max(0,expense)};
  }
  function tick(s,c){
    for(const n of s.people)if(!n.place)n.place=s.place;
    if(s.economy?.captivity)return;
    if(s.clock>s.justice.lastDecay){s.justice.heat=cap(s.justice.heat-2*(s.clock-s.justice.lastDecay));s.justice.lastDecay=s.clock;}
    if(s.justice.prisonUntil&&s.clock>=s.justice.prisonUntil){s.justice.prisonUntil=0;s.justice.heat=cap(s.justice.heat-20);c.record(s,'Снова за воротами','Срок закончился. Можно вернуться к работе, встретиться с близкими или начать жизнь в другом месте.','law');}
    if(inPrison(s)){
      if(s.clock-s.justice.lastPrisonScene>=1){s.justice.lastPrisonScene=s.clock;const scene=c.pick(s,prisonScenes);c.record(s,scene[0],scene[1],'law');}
      return;
    }
    const j=s.roads.journey;
    if(j?.status==='travelling'&&s.clock>=j.due){
      const children=s.people.filter(n=>n.alive&&c.childAtHome(s,n));
      s.place=j.target;s.roads.journey=null;s.roads.arrival={place:s.place,stage:0,due:s.clock,housing:null};
      s.roads.housing='shelter';
      if(!s.roads.visited.includes(s.place))s.roads.visited.push(s.place);
      for(const n of children)n.place=s.place;
      for(const n of s.people)if(n.alive&&n.role==='partner'&&s.relationship.sharedHome)n.place=s.place;
      c.apply(s,{support:-3,spirit:2});c.record(s,'Прибытие',`${settlement(s,c).name}. Дорога закончилась, но устроиться ещё предстоит.`,'road');
    }else if(j?.status==='travelling')c.record(s,'Между двумя домами','День проходит в пути. Вы помогаете с лагерем и слушаете истории тех, кто едет рядом.','road');
    if(travelling(s))return;
    for(const [id,g]of Object.entries(s.guilds))if(g.joined){
      const d=D.guilds[id];
      if(s.clock-g.lastRoutine>=4){g.lastRoutine=s.clock;g.rep=cap(g.rep+1,-20,100);c.apply(s,{[d.skill]:1,money:g.place===s.place?2:1});c.record(s,`${d.name}: будни`,g.place===s.place?c.pick(s,d.routine):'Из дома объединения пришло письмо с новостями. Даже на расстоянии связь не обрывается.','guild');}
      const rank=g.rep>=40?3:g.rep>=24?2:g.rep>=10?1:0;
      if(rank>g.rank){g.rank=rank;c.record(s,`${d.name}: признание`,`${d.ranks[rank]}. Ваш опыт и репутация открывают новые возможности в круге.`,'guild');}
    }
    const sport=s.sports;
    if(sport.active&&s.clock-sport.lastTrain>=3){sport.lastTrain=s.clock;const d=D.sports[sport.active];
      if(s.health<35)c.record(s,'Тренировка подождёт','Самочувствие важнее расписания. Вы оставляете серьёзную нагрузку до восстановления.','sport');
      else{sport.levels[sport.active]=cap(sport.levels[sport.active]+4);sport.form=cap(sport.form+3);c.apply(s,d.skill?{[d.skill]:1,spirit:1}:{health:1,spirit:1});c.record(s,`${d.name}: тренировка`,c.pick(s,d.scenes),'sport');}
    }
    if(s.justice.heat>=45&&!s.justice.case&&c.random(s)<.07){s.justice.case={name:'проверка прежних сомнительных дел',fine:25+Math.floor(s.justice.heat/3)};c.record(s,'Прошлое напоминает о себе','Стража вызвала вас на разбирательство. Недавние дела привлекли внимание.','law');}
  }
  function sportLock(s,id){return !own(D.sports,id)?'Неизвестный спорт':commonLock(s);}
  function housingLock(s,c,kind){
    if(!['room','shared','shelter','family'].includes(kind))return 'Неизвестное жильё';
    const lock=commonLock(s);if(lock)return lock;
    if(s.roads.arrival)return 'Сначала закончите обустройство';
    if(s.roads.housing===kind)return 'Вы уже так живёте';
    if(s.roads.lastHousingTurn===s.turn)return 'Сменить жильё снова можно в новом сезоне';
    if(kind==='family'&&!(s.place===s.roads.homePlace&&s.people.some(n=>n.role==='guardian'&&n.alive&&n.place===s.place)))return 'Здесь нет семейного дома';
    const cost=kind==='room'?(settlement(s,c).type==='village'?5:12):kind==='shared'?3:0;
    return s.money<cost?`Нужно ${cost} зм`:'';
  }
  function changeHousing(s,c,kind){
    if(housingLock(s,c,kind))return false;
    const cost=kind==='room'?(settlement(s,c).type==='village'?5:12):kind==='shared'?3:0;c.apply(s,{money:-cost});s.roads.housing=kind;s.roads.lastHousingTurn=s.turn;
    c.record(s,'Другой повседневный адрес',`Вы выбираете ${kind==='room'?'отдельную комнату':kind==='shared'?'общее жильё':kind==='family'?'семейный дом':'временный ночлег'}. Новый распорядок меняет и сезонные расходы.`,'road');return true;
  }
  function setSport(s,c,id){if(sportLock(s,id))return false;s.sports.active=s.sports.active===id?null:id;c.record(s,'Новый спортивный распорядок',s.sports.active?`${D.sports[id].name}. Тренировки будут происходить сами; основной доход уменьшится на 3% из-за занятого времени.`:'Вы делаете перерыв. Накопленные навыки сохранятся.','sport');return true;}
  function contestLock(s){return commonLock(s)||(!s.sports.active?'Сначала выберите спортивное занятие':s.health<35?'Нужно восстановить здоровье':s.sports.lastContestTurn===s.turn?'В этом сезоне вы уже выступали':s.money<2?'Вступительный взнос 2 зм':'');}
  function compete(s,c){
    if(contestLock(s))return false;
    const p=s.sports,id=p.active,d=D.sports[id],roll=1+Math.floor(c.random(s)*20),mod=Math.floor(p.levels[id]/10)+(p.form>=70?2:0),dc=settlement(s,c).type==='village'?10:13;
    const win=roll===20||(roll!==1&&roll+mod>=dc);p.lastContestTurn=s.turn;p.form=cap(p.form-5);p.levels[id]=cap(p.levels[id]+2);c.apply(s,{money:-2});
    if(win){p.wins++;c.apply(s,{money:dc===10?7:13,renown:2,spirit:3});}else c.apply(s,{spirit:-1});
    if(roll===1&&c.random(s)<.2)c.addCondition(s,'limp');
    c.meet(s,{id:`sport-${id}`,role:'sport',hobby:'chess',job:`Состязания: ${d.name.toLowerCase()}`});
    c.record(s,`${d.name}: ${win?'удачное выступление':'опыт состязания'}`,`d20 ${roll} + ${mod}, сложность ${dc}. ${win?'Вы получили приз и уважение участников.':'Сегодня сильнее оказались другие. После встречи есть что разобрать на тренировке.'}`,'sport');
    s.resolution={title:d.name,text:win?'Выступление принесло приз.':'Опыт остаётся с вами, даже когда нет награды.',changes:[],check:{skill:'combat',roll,rolls:[roll],modifier:mod,dc,passed:win}};return true;
  }
  function dealLock(s,id){return !own(D.deals,id)?'Неизвестное дело':commonLock(s)||(s.justice.case?'Сначала закончите разбирательство':s.justice.lastDealTurn===s.turn?'В этом сезоне вы уже брались за сомнительное дело':s.money<D.deals[id].stake?`Нужна ставка ${D.deals[id].stake} зм`:id==='artifacts'&&s.skills.arcana<12?'Нужна магия 12':'');}
  function deal(s,c,id){
    if(dealLock(s,id))return false;
    const d=D.deals[id],roll=1+Math.floor(c.random(s)*20),mod=c.modifier(s,d.skill),success=roll===20||(roll!==1&&roll+mod>=d.dc);
    s.justice.lastDealTurn=s.turn;c.apply(s,{money:-d.stake});if(success)c.apply(s,{money:d.reward});
    s.justice.heat=cap(s.justice.heat+d.heat);const caught=c.random(s)<(.06+s.justice.heat/200);
    if(id==='pit'&&!success){c.apply(s,{health:-5});if(roll===1)c.addCondition(s,'limp');}
    if(caught)s.justice.case={name:d.name,fine:20+Math.floor(s.justice.heat/3)};
    c.record(s,`${d.name}: ${success?'прибыль с риском':'неудача'}`,`d20 ${roll} + ${mod}, сложность ${d.dc}. ${success?'Деньги получены, но это не делает дело законным.':'Ставка потеряна.'} ${caught?'Произошедшим заинтересовалась стража.':'Подозрения всё равно выросли.'}`,'law');
    s.resolution={title:d.name,text:caught?'Предстоит разбирательство.':'История оставила след: чем выше подозрения, тем больше риск проверки.',changes:[],check:{skill:d.skill,roll,rolls:[roll],modifier:mod,dc:d.dc,passed:success}};
    if(caught)c.enter(s,'v4-law-verdict');return true;
  }
  function appeal(s,c){if(!s.alive||s.pending||!inPrison(s)||s.justice.appealed)return false;c.enter(s,'v4-law-appeal');return true;}
  function socialLock(s,id,type){const n=s.people.find(n=>n.id===id);if(!n)return '';if((inPrison(s)||n.place!==s.place||travelling(s))&&!['talk','help'].includes(type))return 'Для этого нужна личная встреча';return '';}
  function actionLock(s,id){return inPrison(s)&&['temple','curse','outfit','prosthesis'].includes(id)?'За пределами тюрьмы; пока доступны травник и поддержка':'';}
  function scenes(s){
    if(inPrison(s))return [{id:'prison-routine',title:'Жизнь в пределах стен',text:'Вы стараетесь сохранить распорядок и дождаться освобождения. Снаружи продолжают меняться люди, цены и города.',effects:{}}];
    if(travelling(s))return [{id:'road-routine',title:'День в пути',text:'Сегодня ваш мир — дорога, попутчики и место следующего привала.',effects:{}}];
    if(!D.villages.some(v=>v.id===s.place))return null;
    return [...D.rural,...D.villageDetails[s.place].map(([title,text],i)=>({id:`${s.place}-${i}`,title,text,effects:{}}))];
  }
  function valid(s,c){
    const int=(n,min=0,max=20020)=>Number.isInteger(n)&&n>=min&&n<=max,place=id=>c.places.some(p=>p.id===id);
    const r=s.roads,j=s.justice,p=s.sports;
    if(!r||!place(r.birthPlace)||!place(r.homePlace)||(r.landPlace!==null&&!place(r.landPlace))||!Array.isArray(r.visited)||r.visited.length>c.places.length||r.visited.some(id=>!place(id))||!int(r.lastMoveTurn,-1,10000)||!['room','shared','shelter','family'].includes(r.housing)||!int(r.lastHousingTurn,-1,10000))return false;
    if(r.journey&&(!place(r.journey.from)||!place(r.journey.target)||!['planning','travelling'].includes(r.journey.status)||!int(r.journey.fee,0,100)||!int(r.journey.months,1,4)||!int(r.journey.due)||typeof r.journey.working!=='boolean'))return false;
    if(r.arrival&&(!place(r.arrival.place)||!int(r.arrival.stage,0,1)||!int(r.arrival.due)||![null,'room','shared','shelter'].includes(r.arrival.housing)))return false;
    if(!s.guilds||Object.keys(D.guilds).some(id=>!own(s.guilds,id))||Object.keys(s.guilds).some(id=>!own(D.guilds,id)))return false;
    for(const id of Object.keys(D.guilds)){const g=s.guilds[id];if(!g||typeof g.joined!=='boolean'||!int(g.rep,-20,100)||!int(g.rank,0,3)||!int(g.step,0,4)||!int(g.next)||!int(g.lastRoutine)||!place(g.place)||!['caution','solidarity','profit'].includes(g.route)||!Array.isArray(g.answers)||g.answers.length!==g.step||g.answers.some(n=>!int(n,0,2)))return false;}
    if(Object.values(s.guilds).filter(g=>g.joined).length>2)return false;
    if(!p||(p.active!==null&&!own(D.sports,p.active))||!p.levels||Object.keys(D.sports).some(id=>!int(p.levels[id],0,100))||!int(p.form,0,100)||!int(p.wins,0,10000)||!int(p.lastTrain)||!int(p.lastContestTurn,-1,10000))return false;
    if(!j||!int(j.heat,0,100)||!int(j.convictions,0,10000)||!int(j.prisonUntil)||!int(j.lastDealTurn,-1,10000)||!int(j.lastDecay)||!int(j.lastPrisonScene)||typeof j.appealed!=='boolean')return false;
    if(j.case&&(!j.case||typeof j.case.name!=='string'||j.case.name.length>150||!int(j.case.fine,1,100)))return false;
    if(s.people.some(n=>!place(n.place)))return false;
    if(isEvent(s.pending)&&!event(s))return false;
    return true;
  }
  const api={data:D,initialize,inPrison,travelling,route,moveLock,requestMove,legacyMove,guildLock,joinGuild,leaveGuild,nextEvent,isEvent,event,resolve,budget,tick,housingLock,changeHousing,sportLock,setSport,contestLock,compete,dealLock,deal,appeal,socialLock,actionLock,scenes,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateRoads=api;
})(typeof globalThis!=='undefined'?globalThis:this);
