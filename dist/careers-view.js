(() => {
  'use strict';
  const E=window.Fate;
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const settlement=id=>E.content.places.find(place=>place.id===id).name;
  const forecasts={delivery:'дороги и доставка',magic:'состояние магии',society:'городская жизнь',
    luxury:'спрос на редкие вещи',food:'цены на еду',healing:'расходы на лечение',craft:'спрос на ремесло',
    common:'местный спрос',noble:'состояние знатных домов',mercenary:'наёмные контракты',adventurer:'спрос на экспедиции'};

  function workMenu(open=false){
    return `<div class="work-menu" aria-label="Разделы работы"><button class="focus ${open?'':'selected'}" data-tab="paths" ${open?'':'aria-current="page"'}>Профессии</button><button class="focus ${open?'selected':''}" data-tab="careers" ${open?'aria-current="page"':''}>Своё дело · ${E.careerContent.length} карьер</button></div>`;
  }
  function overview(s) {
    const project=E.activeCareer(s);
    if(!project)return '<p class="muted small">Пока у вас нет активного дела. Освоенные дела можно продолжить в их родном поселении.</p>';
    const {definition:career,progress}=project;
    const {income,expense,time}=E.careerFinances(s);
    const contact=s.people.find(person=>person.id===`career-${career.id}`&&person.alive);
    const title=E.careerName(career,progress);
    const timeLock=progress.place!==s.place?`Дело ждёт в поселении ${settlement(progress.place)}.`:
      E.bound(s)||E.inPrison(s)||E.travelling(s)?'Дело приостановлено, пока вы не вернётесь к работе.':'';
    const needed=E.careerThresholds[progress.step];
    const delay=Math.max(0,progress.next-s.clock);
    const waiting=progress.step===4?'Вы завершили главную историю дела. Оно продолжает работать.':
      `${needed? `Влияние для следующей главы — ${progress.standing} / ${needed}. `:''}${delay?`До встречи как минимум ${delay} мес.`:'Возможность появится в летописи.'}`;
    return `<article class="career-overview">
      <div class="section-title"><h3>${escape(title)}</h3><button class="button secondary" data-career-pause ${s.pending||!s.alive?'disabled':''}>Взять паузу</button></div>
      <p>${progress.step?`Опора дела — ${escape(career.phases[progress.step-1].asset.toLowerCase())}.`:'Вы ищете первые заказы и ждёте ответа.'} ${contact?`Ваш контакт — ${escape(contact.name)}.`:''}</p>
      <dl class="career-facts"><div><dt>Главы</dt><dd>${progress.step}/4</dd></div><div><dt>Влияние</dt><dd>${progress.standing}</dd></div><div><dt>Выручка / содержание</dt><dd>${income} / ${expense} зм</dd></div>
      ${career.heat?`<div><dt>Внимание стражи</dt><dd>${s.justice.heat}/100</dd></div>`:''}</dl>
      <p class="small muted">${timeLock||waiting} ${time?'В сезон на дело уходит 12% основного заработка.':''}</p>
    </article>`;
  }
  function directory(s,group) {
    const cards=E.careerContent.filter(career=>career.group===group);
    return `<section class="page-section career-page">${workMenu(true)}<h2>Своё дело</h2>
      <p class="muted">Выберите дело здесь или дождитесь предложения в своей жизни. Знакомства, гильдии, занятия и местные события могут открыть новую возможность.</p>
      ${overview(s)}<div class="career-filters" aria-label="Направления карьер">
      ${Object.entries(E.careerGroups).map(([id,label])=>`<button class="focus ${group===id?'selected':''}" data-career-group="${id}" aria-pressed="${group===id}">${label}</button>`).join('')}</div>
      <div class="career-grid">${cards.map(career=>{
        const progress=s.careers.records[career.id],chosen=s.careers.active===career.id;
        const lock=E.careerLock(s,career.id);
        const discount=career.guild&&s.guilds[career.guild]?.joined?4:0;
        const skill=E.content.skillNames[career.skill];
        const label=chosen?'В работе':progress?'Продолжить дело':'Начать дело';
        return `<article class="career-card ${chosen?'current':''}"><h3>${career.name}</h3><p>${career.pitch}</p>
          <dl class="career-card-facts"><dt>Доступ</dt><dd>${skill} от ${career.need-discount}${career.city?' · город':career.coast?' · морской порт':''}</dd>
          <dt>${progress?'Место и главы':'Начальный взнос'}</dt><dd>${progress?`${settlement(progress.place)} · ${progress.step}/4`:`${career.fee} зм`}</dd>
          <dt>Что влияет на спрос</dt><dd>${forecasts[career.market]}</dd></dl>
          <button class="button ${chosen?'primary':'secondary'}" data-career-start="${career.id}" ${lock?'disabled':''}>${label}</button>
          ${lock&&!chosen?`<small class="career-lock">${escape(lock)}</small>`:''}
        </article>`;
      }).join('')}</div></section>`;
  }
  function compact(s){
    const project=E.activeCareer(s);
    if(!project)return '';
    const label=E.careerName(project.definition,project.progress);
    return `<p class="small career-current">Своё дело · <button class="text-button" data-tab="careers">${escape(label)}</button></p>`;
  }
  function legacy(s){
    const best=E.careerContent.filter(career=>s.careers.records[career.id]?.step>0).sort((a,b)=>{
      const progress=s.careers.records;
      return progress[b.id].step-progress[a.id].step||progress[b.id].standing-progress[a.id].standing;
    })[0];
    return best?`<p class="muted">Дело вашей жизни — ${escape(E.careerName(best,s.careers.records[best.id]))}.</p>`:'';
  }
  window.FateCareerViews={workMenu,directory,compact,legacy};
})();
