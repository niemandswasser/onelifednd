(function (root) {
  'use strict';
  const X = typeof module !== 'undefined' && module.exports ? require('./expansion.js') : root.FateExpansion;
  const own = (o,k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o,k);
  const cap = (v, min=0, max=100) => Math.min(max,Math.max(min,v));
  const names = ['Тави','Мара','Сай','Лин','Орин','Кира','Вэл','Нима','Эли','Фарен','Йори','Сэль'];
  const roles = { guardian:'Родитель', friend:'Друг детства', mentor:'Наставник', rival:'Соперник', interest:'Знакомство', partner:'Партнёр', child:'Ребёнок', club:'Друг по увлечению',guild:'Товарищ по гильдии',sport:'Знакомство по спорту' };
  function npc(s,c,id,name,role,offset,metAt,hobby) {
    const species = ['guardian','child'].includes(role) ? s.species : c.pick(s,c.species).id;
    const life = c.species.find(x=>x.id===species).lifespan;
    const close = role==='guardian';
    return { id,name,role,species,place:s.place,offset,metAt,met:s.age>=metAt,trait:c.pick(s,Object.keys(X.traits)),goal:c.pick(s,X.goals),
      hobby:hobby || c.pick(s,Object.keys(X.hobbies)),job:role==='mentor'?'Мастер':role==='guardian'?'Семейное дело':'Помощник в мастерской',
      affection:close?72:role==='rival'?23:role==='interest'?34:45,trust:close?76:role==='rival'?25:40,
      health:80,stress:15,status:'well',alive:true,stage:0,goalProgress:0,goalDone:false,
      deathAge:Math.round(life*(.85+c.random(s)*.2)),nextEvent:s.clock+3+Math.floor(c.random(s)*7),returnAt:0,illUntil:0,memories:[] };
  }
  function initialize(s,c) {
    const traits = Object.keys(X.traits), first=c.pick(s,traits);
    s.personality=[first,c.pick(s,traits.filter(t=>t!==first))];
    const preferred=c.pick(s,Object.keys(X.hobbies));
    s.hobbies={active:s.age>=6?[preferred]:[],preferred,progress:Object.fromEntries(Object.keys(X.hobbies).map(id=>[id,0])),pace:'casual',lastPractice:s.clock,discovered:s.age>=6,projects:[],clubMet:[]};
    const older=s.species==='elf'?105:s.species==='dwarf'?65:26;
    s.people=[npc(s,c,'parent-a','Мира','guardian',older,0),npc(s,c,'parent-b','Арен','guardian',older+3,0),npc(s,c,'tavi','Тави','friend',0,6),npc(s,c,'iven','Ивен','mentor',older+9,10,'carving'),npc(s,c,'sera','Сэра','rival',1,16),npc(s,c,'ren','Рен','interest',1,16,'cooking')];
    s.socialUsed=[];s.sagas=[];s.sagaSeen={};s.nextSaga=s.clock+2;
    sync(s,c);
  }
  function memory(s,n,text) { n.memories.push({clock:s.clock,text}); n.memories=n.memories.slice(-4); }
  function meet(s,c,options){
    if(s.people.some(n=>n.id===options.id)||s.people.length>=32)return;
    let name=options.name;if(s.people.some(n=>n.name===name))name=names.find(name=>!s.people.some(n=>n.name===name))||name+' из круга';
    const n=npc(s,c,options.id,name,options.role||'club',1,s.age,options.hobby);n.met=true;n.job=options.job||n.job;s.people.push(n);
    c.record(s,'Новое знакомство',`${n.name}. ${roles[n.role]}. ${X.traits[n.trait].text}`,'person');
  }
  function sync(s,c) {
    const partner=s.people.find(n=>n.name===s.flags.partner);
    for (const n of s.people) {
      if (n.role==='partner' && n!==partner) n.role=n.id==='ren'?'interest':n.id==='sera'?'rival':n.id==='tavi'?'friend':'club';
    }
    if (partner && partner.alive) { partner.role='partner';partner.met=true; }
    if (s.flags.child && !s.people.some(n=>n.role==='child')) {
      const child=npc(s,c,'child',c.pick(s,['Нери','Эль','Кест','Ави']),'child',6-s.age,0);
      child.met=true;child.affection=65;child.trust=55;child.job='Учится';s.people.push(child);
    }
  }
  function modifiers(s) {
    const result={food:1,fuel:1,luxury:1,delivery:1,magic:1,healing:1,learning:1,society:1,craft:1,common:1,farmer:1,noble:1,mercenary:1,adventurer:1,clerk:1,hero:1};
    for (const active of s.sagas || []) {
      const a=X.arcs.find(a=>a.id===active.id);
      for (const [k,v] of Object.entries(a.stages[active.stage].mods)) result[k]*=v;
    }
    for (const k of Object.keys(result)) result[k]=cap(result[k],.45,['delivery','luxury','fuel'].includes(k)?3:2.5);
    return result;
  }
  function weighted(s,c,pool) {
    let roll=c.random(s)*pool.reduce((a,x)=>a+x.weight,0);
    return pool.find(a=>(roll-=a.weight)<0)||pool.at(-1);
  }
  function startSaga(s,c,id) {
    const a=X.arcs.find(a=>a.id===id);
    if (!s.alive || !a || s.sagas.length>=2 || s.sagas.some(x=>x.id===id) || (a.dark&&!s.dark)) return false;
    const active={id:a.id,stage:0,due:s.clock+a.stages[0].duration,started:s.clock};
    s.sagas.push(active);s.sagaSeen[id]=s.clock;
    c.record(s,a.name,`${a.scope}. ${a.stages[0].text}`,'saga');
    const people=s.people.filter(n=>n.met&&n.alive&&n.status!=='away');
    const person=people.find(n=>a.hobby&&n.hobby===a.hobby)||people.find(n=>n.role==='partner')||people[0];
    if (person) {
      person.stress=cap(person.stress+(a.quiet?-3:5));
      memory(s,person,`${a.name}: ${a.quiet?'новые возможности и встречи':'перемена привычных планов'}.`);
    }
    return true;
  }
  function sagas(s,c) {
    for (const active of [...s.sagas]) {
      while (s.clock>=active.due) {
        const a=X.arcs.find(a=>a.id===active.id);active.stage++;
        const stage=a.stages[active.stage];
        c.record(s,stage.title,`${a.scope}. ${stage.text}`,'saga');
        if (active.stage===a.stages.length-1) {s.sagas=s.sagas.filter(x=>x!==active);break;}
        active.due+=stage.duration;
      }
    }
    if (s.clock>=s.nextSaga) {
      if (s.sagas.length<2) {
        const pool=X.arcs.filter(a=>(!a.dark||s.dark)&&!s.sagas.some(x=>x.id===a.id)&&(!own(s.sagaSeen,a.id)||s.clock-s.sagaSeen[a.id]>=a.cooldown));
        if (pool.length) startSaga(s,c,weighted(s,c,pool).id);
      }
      s.nextSaga=s.clock+5+Math.floor(c.random(s)*6);
    }
    if (s.age>=16 && s.sagas.some(a=>a.id==='glass-fever')) {
      if (!s.conditions.includes('glass') && c.random(s)<.015) c.addCondition(s,'glass');
      const vulnerable=s.people.filter(n=>n.met&&n.alive&&n.status==='well');
      if(vulnerable.length&&c.random(s)<.02) {const n=c.pick(s,vulnerable);n.status='ill';n.health=cap(n.health-12);n.illUntil=s.clock+3;memory(s,n,'Болезнь нарушила привычные планы.');c.record(s,`${n.name}: время восстановиться`,'Появились симптомы лихорадки. Знакомые помогают с повседневными делами, пока лечение делает своё дело.','person');}
    }
  }
  function people(s,c) {
    sync(s,c);
    let told=false;
    for (const n of s.people) {
      if (!n.met && s.age>=n.metAt) {n.met=true;n.nextEvent=s.clock+3;c.record(s,`В вашей жизни: ${n.name}`,`${roles[n.role]}. ${X.traits[n.trait].text} Мечта — ${n.goal}.`,'person');}
      if (!n.met || !n.alive) continue;
      const age=Math.max(0,s.age+n.offset);
      if (age>=n.deathAge) {
        n.alive=false;n.status='dead';
        if (s.flags.partner===n.name) s.flags.partner=null;
        c.apply(s,{spirit:-4,support:-2});
        c.record(s,`Память: ${n.name}`,`Завершилась долгая жизнь. Остались общие истории, привычки и вещи, которые теперь берегут близкие.`,'person');memory(s,n,'Жизнь завершилась в преклонном возрасте.');continue;
      }
      if (n.status==='away'&&s.clock>=n.returnAt) {n.status='well';n.returnAt=0;c.record(s,`${n.name}: возвращение`,`Дорога позади. За встречей вы разбираете новости и привезённые мелочи.`,'person');}
      if (n.status==='ill'&&s.clock>=n.illUntil) {n.status='well';n.health=cap(n.health+12);c.record(s,`${n.name}: стало легче`,'Силы возвращаются. Близкие помогают не торопиться с привычной нагрузкой.','person');}
      if (s.clock<n.nextEvent||told||n.status!=='well') continue;
      told=true;n.nextEvent=s.clock+5+Math.floor(c.random(s)*9);
      const roll=c.random(s);let title,text;
      if (n.role==='child' && age<16) {
        title='Собственные открытия';text=`${n.name} приносит новую историю об учёбе и занятиях. Вы замечаете, как меняются вопросы и интересы.`;n.goalProgress=cap(n.goalProgress+5);n.trust=cap(n.trust+1);
      } else if (age<16) {
        title='Вместе взрослеть';text=`${n.name} делится небольшой удачей и планами на время после учёбы. Ваши интересы совпадают не во всём.`;n.affection=cap(n.affection+1);
      } else if (roll<(n.trait==='ambitious'?.38:.28)) {
        n.stage=Math.min(3,n.stage+1);n.job=['Помощник в мастерской','Самостоятельная работа','Ведёт своё дело','Обучает других'][n.stage];
        title='Новый шаг в работе';text=`${n.name}: ${n.job.toLowerCase()}. На перемену ушло больше времени, чем хотелось, но сегодня есть повод отметить её.`;n.stress=cap(n.stress-3);
      } else if (roll<.5&&!n.goalDone) {
        n.goalProgress=cap(n.goalProgress+20);
        n.goalDone=n.goalProgress>=100;title=n.goalDone?'Мечта обрела форму':'Немного ближе к мечте';
        text=`${n.name} хочет ${n.goal}. ${n.goalDone?'Сегодня можно сказать: это удалось. Дальше придётся придумывать новые планы.':'Появилась возможность, ради которой стоит продолжать. Вы обсуждаете, что ещё потребуется.'}`;
      } else if (roll<.65) {
        title='Свои маленькие радости';text=`${n.name} находит время на увлечение «${X.hobbies[n.hobby].name.toLowerCase()}». Дело идёт не идеально, зато к нему хочется вернуться.`;n.stress=cap(n.stress-5);
      } else if (roll<.76) {
        title='Трудная неделя';text=`${n.name} устал от работы и откладывает лишние дела. ${X.traits[n.trait].text} В разговоре это особенно заметно.`;n.stress=cap(n.stress+9);
      } else if (roll<.84 && n.role!=='guardian' && n.role!=='child' && n.trait!=='cautious') {
        title='Поездка по своим делам';text=`${n.name} уезжает ненадолго. Вы договариваетесь написать и встретиться после возвращения.`;n.status='away';n.returnAt=s.clock+2;
      } else {
        title='Вечер знакомых историй';text=`${n.name} заходит поговорить. Вы вспоминаете недавние перемены и замечаете, что о некоторых вещах стали думать по-разному.`;n.trust=cap(n.trust+1);
      }
      memory(s,n,text);c.record(s,`${n.name}: ${title.toLowerCase()}`,text,'person');
    }
  }
  function hobbies(s,c) {
    const h=s.hobbies;
    if (s.age>=6&&!h.discovered) {h.discovered=true;h.active=[h.preferred];c.record(s,'Нашлось любимое занятие',`Вас увлекает ${X.hobbies[h.preferred].name.toLowerCase()}. Можно оставить это увлечение, выбрать другое или сочетать два.`,'hobby');}
    const active=s.justice?.prisonUntil>s.clock||s.economy?.captivity?h.active.filter(id=>['reading','calligraphy','chess'].includes(id)):h.active;
    if (s.age<6 || !active.length || s.clock-h.lastPractice<3) return;
    h.lastPractice=s.clock;
    const id=active[Math.floor(s.clock/3)%active.length],def=X.hobbies[id],before=h.progress[id];
    const devoted=h.pace==='devoted';
    const cost=devoted?Math.max(1,Math.round(modifiers(s).luxury)):0;
    const afford=s.money>=cost; if(cost&&afford)c.apply(s,{money:-cost});
    const boost=s.sagas.some(a=>X.arcs.find(d=>d.id===a.id).hobby===id)?2:0;
    const gain=(devoted&&afford?5:3)+boost;
    h.progress[id]=cap(before+gain);
    const effects={spirit:2};if(def.skill==='support')effects.support=1;else effects[def.skill]=1;
    if(id==='fashion')effects.style=1;
    const changes=c.apply(s,effects);
    c.record(s,`${def.name}: время для себя`,c.pick(s,def.scenes)+(devoted&&!afford?' Сегодня вы обошлись подручными средствами.':''),'hobby',changes);
    if(before<12&&h.progress[id]>=12&&!h.clubMet.includes(id)) {
      h.clubMet.push(id);
      if(s.people.length<12) {
        const used=s.people.map(n=>n.name),name=names.find(n=>!used.includes(n))||'Лир';
        const friend=npc(s,c,`club-${id}`,name,'club',2,s.age,id);friend.met=true;friend.trust=35;
        s.people.push(friend);c.record(s,'Общее увлечение',`${def.club[0].toUpperCase()+def.club.slice(1)} знакомит вас с ${name}. Общая тема помогает начать разговор.`,'person');
      }
    }
    for (const level of [25,50,80]) {
      const key=`${id}:${level}`;
      if(h.progress[id]>=level&&!h.projects.includes(key)) {
        h.projects.push(key);c.apply(s,{renown:level===80?2:1,spirit:3});c.record(s,`${def.name}: собственная работа`,def.project,'hobby');
      }
    }
  }
  function tick(s,c) {sagas(s,c);people(s,c);hobbies(s,c);}
  function hobbyLock(s,id) {
    if(!own(X.hobbies,id))return 'Неизвестное увлечение';
    if(!s.alive)return 'История завершена';
    if(s.age<6)return 'Появится с шести лет';
    if(!s.hobbies.active.includes(id)&&s.hobbies.active.length>=2)return 'Можно уделять время двум увлечениям';
    return '';
  }
  function setHobby(s,c,id) {
    if(hobbyLock(s,id))return false;
    const h=s.hobbies,active=h.active.includes(id);
    h.active=active?h.active.filter(x=>x!==id):[...h.active,id];h.discovered=true;
    c.record(s,active?'Пауза в увлечении':'Время для любимого дела',`${X.hobbies[id].name}. ${active?'Навык и сделанные работы останутся с вами.':'Практика будет происходить сама, когда появится свободное время.'}`,'hobby');return true;
  }
  const interactions={talk:{name:'Поговорить',cost:0},share:{name:'Общее занятие',cost:0},help:{name:'Поддержать делом',cost:4},gift:{name:'Небольшой подарок',cost:6},romance:{name:'Признаться в симпатии',cost:0},part:{name:'Обсудить расставание',cost:0}};
  function interactionCost(s,type) {return Math.round((interactions[type]?.cost||0)*(type==='gift'?modifiers(s).luxury:1));}
  function interactionLock(s,id,type) {
    const n=s.people.find(n=>n.id===id);
    if(!n||!own(interactions,type))return 'Неизвестное действие';
    if(!s.alive)return 'История завершена';
    if(s.age<6)return 'Пока слишком рано';
    if(s.pending)return 'Сначала ответьте на важную развилку';
    if(!n.met||!n.alive)return 'Встреча невозможна';
    if(n.status==='away')return 'Сейчас в отъезде';
    if(s.socialUsed.includes(id))return 'Уже провели время вместе в этом сезоне';
    if(s.money<interactionCost(s,type))return 'Не хватает золота';
    if(type==='share'&&n.status==='ill')return 'Лучше дать восстановиться';
    if(type==='romance') {
      if(s.age<16||s.age+n.offset<16||['guardian','child','mentor'].includes(n.role))return 'Доступна дружеская близость';
      if(s.flags.partner)return 'Вы уже состоите в отношениях';
      if(n.trust<(n.trait==='cautious'?50:35)||n.affection<40)return 'Сначала стоит лучше узнать друг друга';
    }
    if(type==='part'&&s.flags.partner!==n.name)return 'Вы не пара';
    return '';
  }
  function interact(s,c,id,type) {
    if(interactionLock(s,id,type))return false;
    const n=s.people.find(n=>n.id===id),cost=interactionCost(s,type);s.socialUsed.push(id);c.apply(s,{money:-cost});
    let text;
    if(type==='talk') {n.trust=cap(n.trust+(n.trait==='quiet'?7:5));n.affection=cap(n.affection+(n.trait==='warm'?4:3));n.stress=cap(n.stress-4);text=`Вы выслушиваете ${n.name}. Разговор возвращается к мечте: ${n.goal}. ${X.traits[n.trait].text}`;}
    if(type==='share') {const common=s.hobbies.active.includes(n.hobby);n.affection=cap(n.affection+(common?7:3));n.trust=cap(n.trust+3);n.stress=cap(n.stress-5);if(common)s.hobbies.progress[n.hobby]=cap(s.hobbies.progress[n.hobby]+2);text=`Вы проводите время за занятием «${X.hobbies[n.hobby].name.toLowerCase()}». ${common?'Общий интерес помогает понимать друг друга без долгих объяснений.':'Вы позволяете знакомому показать, что увлекает именно его.'}`;}
    if(type==='help') {n.trust=cap(n.trust+7);n.affection=cap(n.affection+4);n.stress=cap(n.stress-12);n.goalProgress=cap(n.goalProgress+5);if(n.status==='ill')n.illUntil=Math.min(n.illUntil,s.clock+1);text=`Вы помогаете ${n.name} с текущими заботами. Это освобождает время и силы для собственных планов.`;}
    if(type==='gift') {n.affection=cap(n.affection+(n.trait==='proud'?3:7));n.trust=cap(n.trust+2);text=`Для ${n.name} вы находите вещь, связанную с увлечением «${X.hobbies[n.hobby].name.toLowerCase()}». ${n.trait==='proud'?'Внимание принято, хотя самостоятельность для этого человека важнее подарков.':'Важно оказалось то, что вы запомнили личный интерес.'}`;}
    if(type==='romance') {s.flags.partner=n.name;n.role='partner';n.affection=cap(n.affection+10);n.trust=cap(n.trust+5);text=`Вы с ${n.name} открыто говорите о симпатии. Она взаимна. Теперь вы пробуете строить отношения, не переставая быть отдельными людьми.`;}
    if(type==='part') {s.flags.partner=null;n.role=n.id==='ren'?'interest':'friend';n.affection=cap(n.affection-10);text=`Вы с ${n.name} обсуждаете, почему больше не хотите быть парой. Общая история остаётся, но дальше каждый решает за себя.`;}
    memory(s,n,text);c.apply(s,{support:2,spirit:type==='part'?-2:2});c.record(s,`${n.name}: ${interactions[type].name.toLowerCase()}`,text,'person');return true;
  }
  function valid(s,c) {
    const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
    if(!Array.isArray(s.personality)||s.personality.length!==2||s.personality.some(k=>!own(X.traits,k)))return false;
    const h=s.hobbies;
    if(!h||!Array.isArray(h.active)||h.active.length>2||new Set(h.active).size!==h.active.length||h.active.some(k=>!own(X.hobbies,k))||!own(X.hobbies,h.preferred)||!['casual','devoted'].includes(h.pace)||typeof h.discovered!=='boolean'||!integer(h.lastPractice,0,20000))return false;
    if(!h.progress||Object.keys(X.hobbies).some(k=>!integer(h.progress[k],0,100))||!Array.isArray(h.clubMet)||h.clubMet.some(k=>!own(X.hobbies,k))||!Array.isArray(h.projects)||h.projects.length>48||h.projects.some(k=>!Object.keys(X.hobbies).some(id=>[25,50,80].some(n=>k===`${id}:${n}`))))return false;
    if(!Array.isArray(s.people)||s.people.length<6||s.people.length>32||new Set(s.people.map(n=>n?.id)).size!==s.people.length)return false;
    for(const n of s.people) {
      if(!n||typeof n.id!=='string'||n.id.length>40||typeof n.name!=='string'||n.name.length>40||!own(roles,n.role)||!own(X.traits,n.trait)||!own(X.hobbies,n.hobby)||!c.species.some(x=>x.id===n.species)||!X.goals.includes(n.goal)||typeof n.job!=='string'||n.job.length>80||!['well','away','ill','dead'].includes(n.status))return false;
      for(const k of ['affection','trust','health','stress','goalProgress'])if(!integer(n[k],0,100))return false;
      for(const k of ['met','alive','goalDone'])if(typeof n[k]!=='boolean')return false;
      if(n.alive!==(n.status!=='dead'))return false;
      if(!integer(n.offset,-1000,1000)||!integer(n.metAt,0,1000)||!integer(n.deathAge,1,1200)||!integer(n.stage,0,3))return false;
      for(const k of ['nextEvent','returnAt','illUntil'])if(!integer(n[k],0,20020))return false;
      if(!Array.isArray(n.memories)||n.memories.length>4||n.memories.some(m=>!m||!integer(m.clock,0,20000)||typeof m.text!=='string'||m.text.length>2000))return false;
    }
    if(!Array.isArray(s.socialUsed)||s.socialUsed.length>32||s.socialUsed.some(id=>!s.people.some(n=>n.id===id)))return false;
    if(!Array.isArray(s.sagas)||s.sagas.length>2||new Set(s.sagas.map(a=>a?.id)).size!==s.sagas.length||s.sagas.some(a=>!a||!X.arcs.some(x=>x.id===a.id)||!integer(a.stage,0,1)||!integer(a.started,0,20000)||!integer(a.due,0,20020)))return false;
    if(!s.sagaSeen||typeof s.sagaSeen!=='object'||Array.isArray(s.sagaSeen)||Object.entries(s.sagaSeen).some(([id,t])=>!X.arcs.some(a=>a.id===id)||!integer(t,0,20000))||!integer(s.nextSaga,0,20020))return false;
    if(s.flags.partner!==null&&!s.people.some(n=>n.name===s.flags.partner&&n.alive&&!['guardian','child','mentor'].includes(n.role)))return false;
    return true;
  }
  const api={data:X,roles,initialize,sync,meet,tick,modifiers,startSaga,hobbyLock,setHobby,interactions,interactionCost,interactionLock,interact,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateLiving=api;
})(typeof globalThis!=='undefined'?globalThis:this);
