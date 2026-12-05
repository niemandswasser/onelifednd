(() => {
  'use strict';
  const E=window.Fate,X=E.expansion;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ageWord=n=>n%100>=11&&n%100<=14?'лет':n%10===1?'год':n%10>=2&&n%10<=4?'года':'лет';
  const statusNames={well:'В обычном ритме',ill:'Восстанавливается после болезни',away:'В отъезде',dead:'В памяти близких'};
  const relation=n=>!n.alive?'Память':n.role==='partner'?'Близкий человек':n.trust>=75?'Глубокое доверие':n.affection>=65?'Тёплая близость':n.affection<25?'Непростые отношения':'Вы узнаёте друг друга';
  const ageOf=(s,n)=>n.alive?Math.max(0,s.age+n.offset):n.diedAt??n.deathAge;
  const ageLabel=(s,n)=>`${ageOf(s,n)} ${ageWord(ageOf(s,n))}`;
  const family=n=>['guardian','child','partner'].includes(n.role);
  const personStatus=n=>n.alive?{well:'Живёт обычной жизнью',ill:'Болеет',away:'В отъезде'}[n.status]:`Причина смерти: ${n.deathCause||'старость'}`;
  const homePlace=n=>E.content.places.find(p=>p.id===n.place)?.name||'Адрес неизвестен';
  function peopleRail(s) {
    const known=s.people.filter(n=>n.met);
    const closest=[...known.filter(family),...known.filter(n=>n.role==='friend')].slice(0,6);
    return `<section class="people-rail"><div class="section-title"><h3>Близкие</h3><button class="text-button" data-tab="people">Все люди</button></div>
      ${closest.map(n=>`<button class="rail-person" data-open-person="${esc(n.id)}"><span>${esc(n.name)}<small>${E.roleName(n)}</small></span><small>${n.alive?ageLabel(s,n):n.sex==='female'?'Умерла':'Умер'}</small></button>`).join('')}
      ${s.age>=16&&!E.partner(s)?'<p class="muted small">Сейчас без пары</p>':''}</section>`;
  }
  function peopleTable(s,label,people,household) {
    if(!people.length)return '';
    return `<section class="circle-group"><h3>${label}</h3><div class="circle-scroll" tabindex="0"><table class="circle-table">
      <thead><tr><th scope="col">Имя</th><th scope="col">Кто вам</th><th scope="col">Возраст и пол</th><th scope="col">Статус и место</th><th scope="col">Доверие / теплота</th></tr></thead>
      <tbody>${people.map(n=>`<tr><th scope="row"><button class="text-button" data-open-person="${esc(n.id)}">${esc(n.name)}</button></th><td>${E.roleName(n)}</td><td>${ageLabel(s,n)}<small>${E.sexes[n.sex]}</small></td>
        <td>${esc(personStatus(n))}<small>${n.alive?(household.includes(n)?'Живёт с вами':esc(homePlace(n))):'Возраст на момент смерти'}</small></td><td>${n.alive?`${n.trust} / ${n.affection}`:'—'}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  function temperament(s) {return `<div class="temperament">${s.personality.map(id=>`<span title="${esc(X.traits[id].text)}">${X.traits[id].name}</span>`).join('')}</div>`;}
  function people(s) {
    const known=s.people.filter(n=>n.met);
    const household=E.household(s),partner=E.partner(s);
    const familyNote=E.familyNote(s),familyLock=E.familyLock(s);
    return `<section class="page-section"><h2>Люди в вашей жизни</h2><dl class="facts people-overview"><dt>Отношения</dt><dd>${partner?`Вы и ${esc(partner.name)} — пара`:'Сейчас без пары'}</dd><dt>С кем живёте</dt><dd>${household.length?household.map(n=>`${esc(n.name)} (${E.roleName(n).toLowerCase()})`).join(', '):'Живёте отдельно от близких'}</dd></dl>
      ${familyNote?`<p class="life-thread">${esc(familyNote)}</p>`:s.age>=18?`<div class="person-actions"><button class="button secondary" data-family-talk ${familyLock?'disabled':''} title="${esc(familyLock)}">Обсудить детей</button>${familyLock?`<small class="muted">${esc(familyLock)}</small>`:''}</div>`:''}
      ${peopleTable(s,'Семья и отношения',known.filter(family),household)}
      ${peopleTable(s,'Друзья и знакомые',known.filter(n=>!family(n)),household)}
      <h3 class="circle-details-title">Общение и общая история</h3><div class="people-grid">${known.map(n=>{
      const age=ageOf(s,n),lineage=E.content.species.find(x=>x.id===n.species);
      const types=['talk','share','help','gift'];
      if(partner===n)types.push('cohabit','part');
      else if(!partner&&!['guardian','child','mentor'].includes(n.role)&&s.age>=16&&age>=16)types.push('romance');
      const remote=n.place!==s.place||E.inPrison(s)||E.travelling(s)||E.bound(s);
      return `<article id="person-${esc(n.id)}" class="person-card ${!n.alive?'in-memory':''}">
        <div class="person-head"><span class="person-initial">${esc(n.name.slice(0,1))}</span><div><h3>${esc(n.name)}</h3><p>${E.roleName(n)} · ${ageLabel(s,n)} · ${lineage.name} · ${E.sexes[n.sex].toLowerCase()} пол</p></div></div>
        <div class="person-state">${n.alive?`${statusNames[n.status]} · ${relation(n)}`:esc(personStatus(n))}</div>
        ${n.alive?`<p class="person-place">${household.includes(n)?'Живёт с вами':esc(homePlace(n))}</p>`:''}
        <p class="person-trait"><strong>${X.traits[n.trait].name}.</strong> ${X.traits[n.trait].text}</p>
        <div class="person-goal"><span>${n.goalDone?'Мечта осуществилась':'Мечта'}</span><p>${esc(n.goal)}</p><div class="goal-meter"><i style="width:${n.goalProgress}%"></i></div></div>
        <div class="person-work"><span>Занятие</span><strong>${esc(n.job)}</strong><small>Любит: ${X.hobbies[n.hobby].name.toLowerCase()}</small></div>
        <div class="relationship-meters">${[['Теплота',n.affection],['Доверие',n.trust],['Нагрузка',n.stress]].map(([label,value])=>`<div><span>${label}</span><strong>${value}</strong><div><i style="width:${value}%"></i></div></div>`).join('')}</div>
        ${n.memories.length?`<details class="person-memory person-${esc(n.id)}"><summary>Общая история</summary>${n.memories.slice().reverse().map(m=>`<p>${esc(m.text)}</p>`).join('')}</details>`:''}
        ${n.alive?`<div class="person-actions">${types.map(type=>{
          const lock=E.interactionLock(s,n.id,type),cost=E.interactionCost(s,type);
          const label=remote&&type==='talk'?'Написать письмо':E.interactions[type].name;
          return `<button class="button secondary" data-person="${esc(n.id)}" data-interact="${type}" ${lock?'disabled':''} title="${esc(lock||label)}">${label}${cost?` · ${cost} зм`:''}</button>`;
        }).join('')}</div>${s.socialUsed.includes(n.id)?'<p class="small muted">В этом сезоне вы уже общались.</p>':''}`:''}</article>`;
    }).join('')}</div></section>`;
  }
  function hobbies(s) {
    const h=s.hobbies;
    return `<section class="page-section"><p class="eyebrow">ЧТО ДЕЛАЕТ ДНИ ВАШИМИ</p><h2>Свои увлечения</h2><p class="muted">Выберите до двух занятий. Практика, встречи и личные проекты появляются в летописи сами. Если сделать перерыв, накопленный опыт останется.</p><div class="hobby-rhythm"><div><h3>Сколько времени этому отдавать</h3><p>${h.pace==='devoted'?'Больше практики; 1–3 зм за встречу с увлечением, заработок −6%. При нехватке денег доступны простые занятия.':'В свободное время, без обязательных расходов. Увлечение не заменяет вашу профессию.'}</p></div><div class="filter-list"><button data-hobby-pace="casual" class="focus ${h.pace==='casual'?'selected':''}">В свободное время</button><button data-hobby-pace="devoted" class="focus ${h.pace==='devoted'?'selected':''}">Заниматься всерьёз</button></div></div><div class="hobbies-grid">${Object.entries(X.hobbies).map(([id,d])=>{
      const progress=h.progress[id],active=h.active.includes(id),lock=E.hobbyLock(s,id),level=progress>=80?'Своя манера':progress>=50?'Уверенная практика':progress>=25?'Первые работы':progress>0?'Знакомство':'Пока не пробовали';
      return `<article class="hobby-card ${active?'active':''}"><div class="hobby-icon">${d.icon}</div><h3>${d.name}</h3><p>${d.description}</p><div class="hobby-level"><span>${level}</span><strong>${progress}/100</strong></div><div class="hobby-meter" role="progressbar" aria-label="${d.name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><i style="width:${progress}%"></i></div><small>${d.skill==='support'?'Укрепляет связи':`Помогает: ${E.content.skillNames[d.skill].toLowerCase()}`}${id==='fashion'?' и стиль':''}</small><button class="button ${active?'primary':'secondary'}" data-hobby="${id}" ${lock?'disabled':''}>${active?'Взять паузу':'Уделять время'}</button>${lock?`<small class="negative">${lock}</small>`:''}${h.projects.includes(`${id}:25`)?`<div class="hobby-project">${d.project}</div>`:''}</article>`;
    }).join('')}</div></section>`;
  }
  function world(s) {
    const m=E.worldModifiers(s),labels={food:'Еда',fuel:'Топливо',luxury:'Редкие товары',delivery:'Доставка',healing:'Лечение'};
    const impacts=Object.entries(labels).map(([id,name])=>`<div><span>${name}</span><strong class="${m[id]>1.03?'negative':m[id]<.97?'positive':'muted'}">${m[id]===1?'Обычно':`${m[id].toLocaleString('ru-RU',{maximumFractionDigits:2})}×`}</strong></div>`).join('');
    return `<section class="world-expansion"><p class="eyebrow">ЗА ПРЕДЕЛАМИ ВАШЕГО ДВОРА</p><h2>Чем живёт большой мир</h2><p class="muted">Вести доходят не сразу. Далёкие решения меняют местные цены, работу и планы знакомых.</p><div class="world-prices">${impacts}</div><div class="saga-grid">${s.sagas.length?s.sagas.map(a=>{const d=X.arcs.find(d=>d.id===a.id),stage=d.stages[a.stage];return `<article class="saga-card"><div class="eyebrow">${d.scope} · ${a.stage===0?'Начало перемен':'История развивается'}</div><h3>${stage.title}</h3><p>${stage.text}</p><small>Новости и последствия продолжатся сами.</small></article>`;}).join(''):'<p class="muted">Сейчас нет крупных потрясений. Повседневная жизнь продолжается.</p>'}</div><details class="world-past"><summary>События, свидетелем которых вы были · ${Object.keys(s.sagaSeen).length}</summary><div>${Object.keys(s.sagaSeen).map(id=>`<span>${X.arcs.find(a=>a.id===id).name}</span>`).join('')||'<p class="muted">Большие вести ещё впереди.</p>'}</div></details></section>`;
  }
  window.FateViews={temperament,people,peopleRail,hobbies,world};
})();
