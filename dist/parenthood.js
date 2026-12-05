(function(root){
  'use strict';
  const TALK='v12-family-talk', CHILD='v12-child-milestone';
  const ages=[1,6,11,16,19];
  const hobbyWork={
    herbs:'Помогает у травника',gardening:'Ухаживает за садом',animals:'Работает при конюшне',
    music:'Играет в труппе',theatre:'Помогает в театре',reading:'Переписывает книги',
    calligraphy:'Размечает и переписывает ведомости',carving:'Работает по дереву',cooking:'Работает на кухне'
  };
  const isEvent=id=>id===TALK||id===CHILD;
  const isTalk=id=>id===TALK;
  const ageOf=(s,n)=>Math.max(0,s.age+n.offset);
  const minmax=n=>Math.min(100,Math.max(0,n));
  const children=s=>s.people.filter(n=>n.role==='child');
  const life=(s,n)=>s.parenthood?.children[n.id];
  const atHome=(s,n)=>n.role==='child'&&!life(s,n)?.independent&&n.place===s.place;
  const dependents=s=>children(s).filter(n=>n.alive&&atHome(s,n)&&ageOf(s,n)<18);
  function initialize(s){
    s.parenthood={nextTalk:Math.max(s.clock+12,264),plan:null,pendingChild:null,children:{}};
    register(s);
  }
  function register(s){
    for(const n of children(s))if(!life(s,n)){
      s.parenthood.children[n.id]={school:null,independent:false,seen:ages.filter(age=>ageOf(s,n)>age+2)};
    }
  }
  function coParent(s,c){
    const n=c.partner(s);
    return n&&s.relationship.sharedHome&&n.place===s.place&&n.status==='well'&&
      ageOf(s,n)>=18&&n.trust>=55&&n.affection>=55?n:null;
  }
  function lock(s,c){
    if(!s.alive)return 'История завершена';
    if(s.age<18)return 'Можно обсудить с 18 лет';
    if(s.pending)return 'Сначала ответьте на событие';
    if(c.unavailable(s))return 'Сейчас трудно устроить семейную жизнь';
    if(s.parenthood.plan)return 'Вы уже ждёте ребёнка';
    if(children(s).filter(n=>n.alive).length>=3||s.people.length>=35)return 'Семья сейчас не может принять ещё одного ребёнка';
    if(s.roads.housing==='shelter')return 'Сначала нужно устойчивое жильё';
    return '';
  }
  function request(s,c){
    if(lock(s,c))return false;
    c.enter(s,TALK);
    return true;
  }
  const expense=s=>dependents(s).reduce((sum,n)=>sum+3+(life(s,n)?.school==='temple'&&ageOf(s,n)<16?2:0),0);
  const count=s=>dependents(s).length;
  function nextEvent(s,c){
    if(s.pending||c.unavailable(s)||s.age<18)return null;
    register(s);
    for(const n of children(s)){
      if(!n.alive)continue;
      const age=ages.find(age=>ageOf(s,n)>=age&&ageOf(s,n)<=age+2&&!life(s,n).seen.includes(age));
      if(age!==undefined){
        s.parenthood.pendingChild={id:n.id,age};
        return CHILD;
      }
    }
    const ready=coParent(s,c)||(!c.partner(s)&&s.age>=26&&s.support>=58&&s.money>=24);
    return s.clock>=s.parenthood.nextTalk&&ready&&!lock(s,c)?TALK:null;
  }
  function tick(s,c){
    register(s);
    const plan=s.parenthood.plan;
    if(!plan||s.clock<plan.due||c.unavailable(s))return;
    let number=1;
    while(s.people.some(n=>n.id===`child-${number}`))number++;
    const n=c.addChild(s,`child-${number}`,plan.route==='adoption'?4:0);
    s.flags.child=true;
    s.parenthood.plan=null;
    s.parenthood.nextTalk=s.clock+72;
    register(s);
    const takeHome=plan.route==='adoption';
    const title=takeHome?`${n.name} теперь в вашей семье`:`Рождение: ${n.name}`;
    const text=takeHome?`${n.name}, 4 года. В первый вечер ребёнок просит оставить в комнате свет. С этого дня уход и еда стоят 3 зм за сезон.`:
      `${n.name} впервые у вас на руках. Ночи и распорядок меняются. Уход и еда стоят 3 зм за сезон.`;
    c.record(s,title,text,'person');
    const partner=s.people.find(p=>p.id===plan.partner&&p.alive);
    if(partner)c.remember(s,partner,text);
  }
  function talk(s,c){
    const partner=coParent(s,c);
    const choices=[];
    if(partner&&partner.sex!==s.sex)choices.push({
      label:'Решить, что вы хотите ребёнка',hint:'4 зм на подготовку. Ребёнок появится примерно через девять месяцев.',cost:4,
      effects:{money:-4},plan:'birth',outcome:'Вы решили готовить место для ребёнка. Теперь к этому разговору прибавилось ожидание.'
    });
    choices.push(
      {label:'Подать прошение об усыновлении',hint:'12 зм. Храм готовит встречу с ребёнком через три месяца.',cost:12,effects:{money:-12},plan:'adoption',
        outcome:'Храм принял прошение. Пока идут приготовления, можно обустроить дом.'},
      {label:'Отложить решение',hint:'К разговору можно вернуться позднее во вкладке «Люди».',effects:{},outcome:'Вы оставляете себе время подумать.'}
    );
    return {id:TALK,tag:'Семья',title:partner?`${partner.name} предлагает поговорить о детях`:'Место для ребёнка',
      text:partner?'За ужином разговор заходит о будущем. Есть ли в нём место для ребёнка? Решение изменит домашний распорядок и расходы.':
        'В храме ищут дом для ребёнка. Можно сходить на встречу и пройти оформление. Дома освободится угол, а в бюджете появятся новые расходы.',choices};
  }
  const steps={
    1:{title:'Не спится до рассвета',text:n=>`${n.name} учится ходить и зовёт вас всякий раз, когда теряет равновесие. В доме почти никто не высыпается.`,choices:[
      {label:'Отложить дела на вечер',hint:'Здоровье −2. Ребёнок запомнит ваше внимание.',effects:{health:-2},bond:6,outcome:'Вы остаётесь рядом, пока в доме не становится тихо.'},
      {label:'Попросить присмотреть за ребёнком',hint:'4 зм за помощь. Можно отдохнуть.',cost:4,effects:{money:-4,health:2},bond:2,outcome:'В доме появляется человек, которому можно доверить вечер.'}
    ]},
    6:{title:'Первый учебный год',text:n=>`${n.name} приносит домой дощечку с первыми буквами. У храма есть место в классе, а у соседей можно понемногу учиться ремеслу.`,choices:[
      {label:'Отдать в школу при храме',hint:'6 зм за книги и +2 зм расходов в сезон до шестнадцати лет.',cost:6,effects:{money:-6},school:'temple',bond:3,outcome:'Ребёнок начинает ходить на уроки и приносит домой первые записки.'},
      {label:'Договориться о занятиях у мастера',hint:'Бесплатное обучение ремеслу у соседей.',effects:{},school:'workshop',bond:2,outcome:'У мастера нашлось место у верстака.'},
      {label:'Учиться понемногу дома',hint:'Без платы. Ребёнок будет помогать по хозяйству.',effects:{},school:'home',bond:3,outcome:'Уроки идут между домашними делами.'}
    ]},
    11:{title:'У ребёнка своё любимое занятие',text:(n,c)=>`${n.name} увлечённо рассказывает про занятие «${c.hobbyNames[n.hobby]}» и хочет провести на нём весь свободный день.`,choices:[
      {label:'Выделить деньги на материалы',hint:'5 зм. Занятие станет шагом к собственной цели.',cost:5,effects:{money:-5},bond:6,goal:20,outcome:'Вы помогаете с материалами. Ребёнок заканчивает первую самостоятельную работу.'},
      {label:'Провести за этим день вместе',hint:'Время вместо денег. Доверие вырастет.',effects:{spirit:2},bond:5,goal:8,outcome:'Вы узнаёте, что понравилось ребёнку в этом занятии.'},
      {label:'Оставить это личным делом ребёнка',hint:'Ребёнок будет пробовать самостоятельно.',effects:{},goal:5,outcome:'Ребёнок продолжает сам и позже показывает вам результат.'}
    ]},
    16:{title:'Первая работа ребёнка',text:n=>`${n.name} хочет попробовать себя в деле. Первые предложения зависят от обучения и увлечений.`,choices:[
      {label:'Поддержать выбранное дело',hint:'6 зм на начало. Ребёнок начнёт с большей уверенностью.',cost:6,effects:{money:-6},bond:6,goal:15,outcome:'Вы помогаете с первым взносом и даёте совет, когда вас спрашивают.'},
      {label:'Выслушать и дать решить самостоятельно',hint:'Работу ребёнок выберет с учётом своего обучения.',effects:{spirit:1},bond:4,outcome:'Вы обсуждаете, каким будет первый рабочий день.'}
    ]},
    19:{title:'У ребёнка свой адрес',text:n=>`${n.name} уже работает и хочет иметь собственный дом. Вечером вы обсуждаете переезд и обещаете писать.`,choices:[
      {label:'Помочь с первым жильём',hint:'10 зм. Ребёнок устроится отдельно и станет навещать вас.',cost:10,effects:{money:-10},bond:6,outcome:'Вы провожаете уже взрослого человека и договариваетесь о первом письме.'},
      {label:'Попрощаться за общим ужином',hint:'Ребёнок начнёт жить отдельно на свой заработок.',effects:{},bond:3,outcome:'В доме остаются привычные вещи. Через некоторое время придут вести с нового адреса.'}
    ]}
  };
  function event(s,c){
    if(s.pending===TALK)return talk(s,c);
    const phase=s.parenthood?.pendingChild;
    const n=s.people.find(n=>n.id===phase?.id);
    if(!n)return null;
    const step=steps[phase.age];
    return {id:CHILD,tag:'Жизнь ребёнка',title:`${n.name} · ${step.title.toLowerCase()}`,text:step.text(n,c),choices:step.choices};
  }
  function resolve(s,c,e,o){
    const state=s.parenthood;
    if(e.id===TALK){
      state.nextTalk=s.clock+48;
      if(o.plan)state.plan={route:o.plan,due:s.clock+(o.plan==='birth'?9:3),partner:coParent(s,c)?.id??null};
      return;
    }
    if(e.id!==CHILD)return;
    const {id,age}=state.pendingChild;
    const n=s.people.find(n=>n.id===id),story=life(s,n);
    story.seen.push(age);
    n.trust=minmax(n.trust+(o.bond||0));
    n.goalProgress=minmax(n.goalProgress+(o.goal||0));
    n.goalDone=n.goalProgress===100;
    if(o.school){
      story.school=o.school;
      n.job={temple:'Учится при храме',workshop:'Учится в мастерской',home:'Учится дома и помогает семье'}[o.school];
    }
    if(age===16){
      const interested=n.goalProgress>=15?hobbyWork[n.hobby]:null;
      n.job={temple:'Помощник писаря',workshop:'Подмастерье'}[story.school]||interested||'Берёт подённую работу';
    }
    if(age===19){
      story.independent=true;
      if(c.place(s).parent)n.place=c.place(s).parent;
    }
    c.remember(s,n,o.outcome);
    state.pendingChild=null;
  }
  function note(s){
    const plan=s.parenthood.plan;
    if(!plan)return '';
    const wait=plan.due-s.clock;
    if(wait<=0)return 'Скоро можно будет вернуться к семейным приготовлениям.';
    return plan.route==='adoption'?`До встречи с приёмным ребёнком — ${wait} мес.`:`Вы ждёте ребёнка. До рождения около ${wait} мес.`;
  }
  function valid(s){
    const f=s.parenthood;
    const date=n=>Number.isInteger(n)&&n>=0&&n<=20100;
    const n=id=>s.people.some(n=>n.id===id);
    if(!f||!date(f.nextTalk)||!f.children||Array.isArray(f.children)||typeof f.children!=='object')return false;
    if(f.plan!==null&&(!f.plan||!['birth','adoption'].includes(f.plan.route)||!date(f.plan.due)||(f.plan.partner!==null&&!n(f.plan.partner))))return false;
    for(const [id,p] of Object.entries(f.children)){
      if(!children(s).some(n=>n.id===id)||!p||![null,'temple','workshop','home'].includes(p.school)||typeof p.independent!=='boolean'||
        !Array.isArray(p.seen)||p.seen.length>ages.length||new Set(p.seen).size!==p.seen.length||p.seen.some(a=>!ages.includes(a)))return false;
    }
    return s.pending===CHILD?Boolean(f.pendingChild&&f.children[f.pendingChild.id]&&ages.includes(f.pendingChild.age)):f.pendingChild===null;
  }
  const api={isEvent,isTalk,initialize,atHome,count,expense,lock,request,nextEvent,tick,event,resolve,note,children,valid};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FateParenthood=api;
})(typeof globalThis!=='undefined'?globalThis:this);
