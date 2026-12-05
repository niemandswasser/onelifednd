(() => {
  'use strict';
  const E = window.Fate, C = E.content, $ = id => document.getElementById(id);
  const V = window.FateViews;
  const RV = window.FateRoadViews;
  const FV = window.FateFinanceViews;
  const CV = window.FateCareerViews;
  const SAVE_KEY = 'faerun-fate-v1', MEMORIAL_KEY = 'faerun-memorial-v1';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = n => Number(n).toLocaleString('ru-RU');
  const labels = { ...C.skillNames, health: 'Здоровье', spirit: 'Душевные силы', support: 'Связи', money: 'Золото', renown: 'Доброе имя', style: 'Стиль', craving: 'Привычка' };
  let state = null, saved = null, tab = 'life', intro = true, chronicleFilter = 'all', toastTimer, storageAvailable = true;
  let careerGroup='underworld';
  let playing = false, observing = false, speed = 1, elapsed = 0, decisionElapsed = 0, lastTick = Date.now();
  const TICK_MS = 4000;
  const criticalTitles=new Set(['Приговор','Срок окончен','Долговая кабала','Неволя','Свобода','Земля ушла кредитору','Потеря кисти','Древний дракон требует дань','Стеклянная лихорадка','Храмы спорят о завесе','Пришлось прервать учёбу','Наследие вашего дела','Дело заинтересовало стражу','Герои отбили деревню','Герои расчистили тракт','Ворота снова открыты']);
  const progressWidth=()=>100*(state.age<16?elapsed/TICK_MS:(state.season*3+state.month+elapsed/TICK_MS)/12);
  const waitingAtBirth=()=>state.age===0&&!state.birthStarted;
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) saved = E.importSave(raw); } catch { storageAvailable = false; }
  function toast(message) { $('toast').textContent = message; $('toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3600); }
  function save() {
    if (!state) return;
    saved = state;
    try { localStorage.setItem(SAVE_KEY, E.exportSave(state)); storageAvailable = true; }
    catch { storageAvailable = false; toast('Автосохранение недоступно. Скачайте сохранение через меню.'); }
    if (!state.alive) {
      try {
        const old = JSON.parse(localStorage.getItem(MEMORIAL_KEY) || '[]');
        if (Array.isArray(old) && !old.some(x => x.seed === state.seed && x.name === state.name)) {
          old.unshift({ seed: state.seed, name: state.name, age: state.age, path: C.paths[state.path].name, title: state.end.title });
          localStorage.setItem(MEMORIAL_KEY, JSON.stringify(old.slice(0, 12)));
        }
      } catch { /* The active life remains exportable when storage is full. */ }
    }
  }
  function changeChips(changes) {
    return changes.map(c => `<span class="change ${(c.key === 'craving' ? c.value > 0 : c.value < 0) ? 'negative' : 'positive'}">${escape(labels[c.key] || c.key)} ${c.value > 0 ? '+' : ''}${c.value}${c.key === 'money' ? ' зм' : ''}</span>`).join('');
  }
  function options(items) { return '<option value="random">Случайно</option>' + items.map(x => `<option value="${x.id}">${escape(x.name)}${x.type==='village'?' · деревня':x.type==='city'?' · город':''}</option>`).join(''); }
  function renderIntro() {
    $('main').className = 'intro';
    let memorial = [];
    try { memorial = JSON.parse(localStorage.getItem(MEMORIAL_KEY) || '[]'); if (!Array.isArray(memorial)) memorial = []; } catch {}
    $('main').innerHTML = `
      <div class="intro-copy"><div class="eyebrow"><span class="fine-line"></span>ЗАБЫТЫЕ КОРОЛЕВСТВА</div>
        <h1>Мир не ждёт<br>своего героя.<br><em>Он просто живёт.</em></h1>
        <p class="lead">А вы — одна из его судеб.</p>
        <p class="intro-text">Родиться в семье арендаторов. Дослужиться до писаря. Влюбиться не в того. Открыть в себе магию. Или вырастить сад и прожить хорошую жизнь.</p>
        <form id="birth-form"><div class="form-caption">ГДЕ НАЧНЁТСЯ ВАША ИСТОРИЯ?</div>
          <div class="form-grid"><label>Народ<select id="species">${options(C.species)}</select></label><label>Место рождения<select id="place">${options(C.places)}</select></label><label>Пол<select id="sex">${options(Object.entries(E.sexes).map(([id,name])=>({id,name})))}</select></label></div>
          <details class="birth-details"><summary>Дать судьбе несколько подсказок</summary><div class="form-grid"><label>Имя<input id="name" maxlength="40" placeholder="Пусть выберет судьба" autocomplete="off"></label><label>Происхождение<select id="origin">${options(C.origins)}</select></label><label>Достаток семьи<select id="wealth">${options(E.wealthTiers)}</select></label><label>Зерно судьбы<input id="seed" inputmode="numeric" pattern="[0-9]{1,10}" placeholder="Случайное число" maxlength="10"></label></div><p class="muted small">Одинаковое зерно и одинаковые решения воспроизводят одну историю. Частоты рождения — авторская модель мира.</p></details>
          <label class="toggle"><input id="dark" type="checkbox" checked><span>Тяжёлые события <small>Редкие утраты, насилие и серьёзные травмы; без подробных сцен</small></span></label>
          <button type="submit" class="button primary birth-button"><img src="emblem.svg" alt="" width="22" height="25">Прожить одну жизнь</button>
          ${saved ? `<button type="button" class="button secondary continue" id="continue">Продолжить: ${escape(saved.name)} · ${saved.age} лет</button>` : ''}
          <p class="save-note">${storageAvailable ? 'Сохранение на этом устройстве · без аккаунта и установки' : 'Сохранение можно скачивать и переносить вручную'}</p>
        </form>
      </div>
      <div class="intro-art"><img src="map.svg" class="coast-map" alt="Схема Побережья Мечей: Невервинтер, Вотердип, Даггерфорд и Врата Балдура"><div class="map-quote"><span>✦</span><p>«Не всем суждено спасти мир.<br>Кому-то нужно испечь хлеб.»</p><small>ПЕРВАЯ ЗАПИСЬ В ЛЕТОПИСИ</small></div></div>
      <div class="intro-bottom"><div><span class="feature-icon">◇</span><p><strong>Судьба без гарантий</strong><small>Происхождение влияет. Вы решаете.</small></p></div><div><span class="feature-icon">§</span><p><strong>Семь жизненных путей</strong><small>От своего поля до собственного мифа.</small></p></div><div><span class="feature-icon">✧</span><p><strong>Магия имеет цену</strong><small>Как и любовь, власть и красивый наряд.</small></p></div></div>
      ${memorial.length ? `<section class="past-lives"><div class="eyebrow">ПРОШЛЫЕ ЖИЗНИ</div>${memorial.slice(0, 4).map(x => `<p><strong>${escape(x.name)}</strong> · ${escape(x.age)} лет · ${escape(x.path)}<span>${escape(x.title)}</span></p>`).join('')}</section>` : ''}`;
    document.querySelector('.birth-button').insertAdjacentHTML('beforebegin','<label class="toggle"><input id="harsh" type="checkbox" checked><span>Суровая экономика<small>Дороже жизнь и лечение, выше цена долгов; залоги и взыскания</small></span></label>');
    $('birth-form').addEventListener('submit', ev => {
      ev.preventDefault();
      if (saved?.alive) {
        openModal(`<p class="eyebrow">НОВАЯ СУДЬБА</p><h2>Начать другую жизнь?</h2><p>Текущее автосохранение будет заменено. Его можно сначала скачать.</p><div class="modal-actions"><button class="button secondary" data-do="export-saved">Скачать текущую жизнь</button><button class="button primary" id="confirm-birth">Начать новую жизнь</button></div>`);
        $('confirm-birth').onclick = () => { $('modal').close(); startBirth(); };
      } else startBirth();
    });
    if ($('continue')) $('continue').onclick = () => { state = saved; intro = false; tab = 'life'; playing = state.alive; elapsed = 0; decisionElapsed = 0; lastTick = Date.now(); render(); };
  }
  function startBirth() {
    const seedValue = $('seed').value;
    state = E.create({ species: $('species').value, sex:$('sex').value, place: $('place').value, origin: $('origin').value, wealth:$('wealth').value, name: $('name').value, dark: $('dark').checked, harsh:$('harsh').checked, ...(seedValue ? { seed: Number(seedValue) >>> 0 } : {}) });
    intro = false; tab = 'life'; playing = false; observing = false; elapsed = 0; decisionElapsed = 0; lastTick = Date.now(); save(); render(); $('main').focus();
  }
  function birthCard() {
    $('main').className='birth-screen';
    const birthplace=E.place(state), family=E.origin(state), wealth=E.familyTier(state);
    $('main').innerHTML=`<article class="birth-sheet"><img class="birth-portrait" src="life-banner.jpg" alt="Семья, ученица и путники на вечерней рыночной улице"><div class="birth-copy"><p class="eyebrow">РОЖДЕНИЕ · 1492 ЛД</p><h1>${escape(state.name)}</h1><p class="lead">${E.species(state).name} · ${birthplace.name}</p><dl class="facts"><dt>Пол</dt><dd>${E.sexes[state.sex]}</dd><dt>Происхождение</dt><dd>${family.name}</dd><dt>Достаток</dt><dd>${wealth.name}</dd><dt>Запас семьи</dt><dd>${state.upbringing.reserve} зм</dd><dt>Дом</dt><dd>${birthplace.type==='village'?'Деревня':'Город'} ${birthplace.name}</dd>${E.household(state).map(n=>`<dt>${E.roleName(n)}</dt><dd>${escape(n.name)} · ${n.offset} ${ageWord(n.offset)}<br><small>${escape(n.job)}</small></dd>`).join('')}</dl><p>${family.text} ${wealth.note} ${birthplace.text}</p><button class="button primary" id="start-life">Начать жизнь</button></div></article>`;
    $('start-life').onclick=()=>{
      state.birthStarted=true;playing=true;lastTick=Date.now();save();render();
      $('main').focus();
    };
  }
  function stat(key, text, glyph) {
    return `<div class="stat"><div><span>${glyph} ${text}</span><strong>${state[key]}<small>/100</small></strong></div><div class="meter ${key}"><i style="width:${state[key]}%"></i></div></div>`;
  }
  function identity() {
    const adult = state.age >= 16;
    const active=E.activeCareer(state);
    const role=active?E.careerName(active.definition,active.progress):adult?C.paths[state.path].name:'Ребёнок';
    return `<aside class="identity"><div class="identity-top"><div class="sigil"><img src="emblem.svg" alt="" width="51" height="58"></div><h2>${escape(state.name)}</h2><p class="identity-sub">${E.species(state).name} · ${state.age} ${ageWord(state.age)}</p><p class="identity-sex">${E.sexes[state.sex]} пол</p><span class="path-tag">${active?'◇':C.paths[state.path].icon} ${escape(role)}</span></div>
      <div class="identity-place"><span>⌖ ${E.place(state).name}</span><small>${E.origin(state).name} · ${E.familyTier(state).name}</small><small>${adult?E.job(state):C.education[state.education]?.name||'Детство'}</small></div>
      ${V.peopleRail(state)}
      <div class="stats">${stat('health', 'Здоровье', '♡')}${stat('spirit', 'Душевные силы', '✧')}${stat('support', 'Связи', '⌘')}</div>
      <div class="wealth"><div><span>В кошельке</span><strong>${num(state.money)} <small>зм</small></strong></div><div><span>Долги</span><strong class="${state.debt ? 'negative' : 'muted'}">${num(state.debt)} <small>зм</small></strong></div></div>
      <details class="skills" ${innerWidth > 800 ? 'open' : ''}><summary>НАВЫКИ</summary>${Object.entries(C.skillNames).map(([k, v]) => `<div><span>${v}</span><div class="skill-track"><i style="width:${state.skills[k]}%"></i></div><strong>${state.skills[k]}</strong></div>`).join('')}<div class="extra-stats"><span>Доброе имя <b>${state.renown}</b></span><span>Стиль <b>${state.style}</b></span></div></details>
      <div class="conditions"><p class="eyebrow">СОСТОЯНИЕ</p>${state.conditions.length ? state.conditions.map(id => `<div class="condition"><span>${C.conditions[id].name}${id === 'hand' && state.flags.prosthesis ? ' · протез' : ''}</span><small>${C.conditions[id].text}</small></div>`).join('') : '<p class="muted small">Нет известных заболеваний и травм.</p>'}${state.craving >= 25 && !state.conditions.includes('dependency') ? '<p class="small negative">Привычка усиливается. Поддержка может помочь.</p>' : ''}</div>
      <div class="save-controls"><button data-do="export">Скачать жизнь</button><button data-do="import">Загрузить</button></div><p class="saved-label">${storageAvailable ? '◈ Сохраняется автоматически' : 'Скачайте сохранение вручную'}</p></aside>`;
  }
  function ageWord(age) { return age % 100 >= 11 && age % 100 <= 14 ? 'лет' : age % 10 === 1 ? 'год' : age % 10 >= 2 && age % 10 <= 4 ? 'года' : 'лет'; }
  function timeBar() {
    return `<div class="life-heading"><div><p class="eyebrow">ОДНА ИЗ СУДЕБ ФАЭРУНА</p><h2>Жизнь ${escape(state.name)}</h2></div><div class="living-age">${state.age}<small>${ageWord(state.age)}</small></div></div><div class="timebar"><div><span class="season-symbol">${['❀', '☼', '❧', '❄'][state.season]}</span><div><strong>${E.seasons[state.season]} ${1492 + state.age} ЛД</strong><small id="calendar-detail">${state.age < 16 ? 'Детство · 1 год за полоску' : ['Начало', 'Середина', 'Последний месяц'][state.month] + ' сезона · 1 год за полоску'} · ${E.place(state).name}</small></div></div><span class="world-state">${state.world.market === 'shortage' ? 'Дорожает еда' : state.world.road !== 'open' ? 'Переправа закрыта для возов' : state.weather === 'famine' ? 'Скудный урожай' : state.weather === 'festival' ? 'В городе праздник' : 'Мир идёт своим чередом'}</span><div class="playback"><button data-play="toggle" aria-pressed="${playing}" ${!state.alive ? 'disabled' : ''}>${playing ? 'Ⅱ Пауза' : '▷ Продолжить'}</button><div class="speed-controls" aria-label="Скорость времени">${[1,2,4].map(v => `<button data-speed="${v}" aria-pressed="${speed === v}" class="${speed === v ? 'selected' : ''}">${v}×</button>`).join('')}</div><button data-watch="toggle" class="watch-button ${observing ? 'selected' : ''}" aria-pressed="${observing}" title="В наблюдении персонаж сам принимает решения по своим навыкам и обстоятельствам">${observing ? '◈ Наблюдение' : 'Наблюдать'}</button><span id="auto-status">${playbackStatus()}</span><div class="auto-progress" aria-hidden="true"><i id="auto-fill" style="width:${progressWidth()}%"></i></div></div></div>`;
  }
  const personalDecision=id=>E.isRomance(id)||E.isFamilyTalk(id);
  function playbackStatus() { return !state.alive ? 'История завершена' : !playing ? 'Время на паузе' : state.pending ? personalDecision(state.pending) ? 'Предложение · ждёт вашего ответа' : observing ? 'Персонаж обдумывает решение' : 'Важная развилка · время ждёт' : 'Жизнь идёт'; }
  function resolution() {
    const r = state.resolution;
    if (!r) return '';
    return `<div class="resolution" role="status">${r.check ? `<div class="dice-result ${r.check.passed ? 'positive' : 'negative'}"><span class="die">${r.check.roll}</span><div><strong>${r.check.passed ? 'Успех' : 'Неудача'} · ${C.skillNames[r.check.skill]}</strong><small>d20${r.check.rolls.length > 1 ? ` с преимуществом (${r.check.rolls.join(', ')})` : ''} ${r.check.modifier >= 0 ? '+' : '−'} ${Math.abs(r.check.modifier)} = ${r.check.roll + r.check.modifier} · сложность ${r.check.dc}${r.check.roll === 1 ? ' · критическая неудача' : r.check.roll === 20 ? ' · критический успех' : ''}</small></div></div>` : `<p class="eyebrow">${escape(r.title)}</p>`}<p>${escape(r.text)}</p><div class="changes">${changeChips(r.changes)}</div></div>`;
  }
  function eventCard() {
    const e = E.event(state);
    if (!e) return state.resolution ? `<div class="decision-result">${resolution()}</div>` : '';
    return `<section class="event-card"><div class="event-meta"><span class="eyebrow">${escape(e.tag)}</span><span>${state.age} ${ageWord(state.age)} · ${E.place(state).name}</span></div><h2 id="event-title">${escape(e.title)}</h2><p class="event-prose">${escape(e.text)}</p><div class="choices" aria-label="Варианты решения">${e.choices.map((o, i) => {
      const lock = E.choiceLock(state, o), odds = E.odds(state, o);
      return `<button class="choice" data-choice="${i}" ${lock ? 'disabled' : ''}><span class="choice-key">${i + 1}</span><span><strong>${escape(o.label)}</strong><small>${escape(lock || o.hint)}</small></span>${odds !== null ? `<span class="odds">${odds}%<small>шанс</small></span>` : '<span class="choice-mark">◇</span>'}</button>`;
    }).join('')}</div><p class="choice-note">${E.isRomance(e.id)?'Решение о начале отношений принимаете вы.':observing ? 'В наблюдении персонаж выберет сам. Вы также можете вмешаться.' : 'Выберите ответ, чтобы продолжить.'}</p></section>`;
  }
  function focusPanel() {
    if(state.age<6)return '<section class="focus-panel life-routine"><h3>Занятия и навыки</h3><p class="muted small">С 6 лет можно выбрать занятие. С 7 лет можно искать место в школе или мастерской. Доступ зависит от семейных денег, знакомств и навыков.</p></section>';
    const child=state.age<16, education=C.education[state.education];
    const enroll=E.enrollmentLock(state),fee=E.tuition(state,state.education);
    const options=Object.entries(C.foci).filter(([id])=>!child||id!=='work');
    const selected=C.foci[state.focus];
    const youthGain=f=>f.skill?`${C.skillNames[f.skill]} +${state.education==='work'?1:f.skill==='arcana'?2:3} за год`:f===C.foci.rest?'Здоровье +3, душевные силы +2 за год':'Свободные дни';
    const adultGain=(id,f)=>f.skill?C.skillNames[f.skill]:id==='work'?'Больше доход':id==='balance'?'Основы профессии':'Здоровье +6';
    const practiceLock=E.practiceLock(state);
    return `<section class="focus-panel life-routine"><div class="section-title"><h3>Занятия и навыки</h3><span>${child?'Итог каждый год':'Итог каждые 3 месяца'}</span></div>
      <p class="muted small">${child?(education?`${education.name} · ${C.skillNames[education.skill]} +${education.gain} за год${fee?` · плата ${fee} зм в год`:state.education==='work'?' · семейный запас +5 зм в год':''}`:'Обучение зависит от семейного бюджета и доступных мест.'):`${E.job(state)} · доход ${E.budget(state).income} зм за сезон`}</p>
      ${child?`<p class="family-learning muted small">Семейный запас ${state.upbringing.reserve} зм · семейный долг ${state.upbringing.debt} зм</p><button class="button secondary" data-enroll ${enroll?'disabled':''} title="${escape(enroll)}">${education?'Пересмотреть обучение':'Поискать место для учёбы'}</button>`:''}
      <div class="focus-list">${options.map(([id,f])=>`<button class="focus ${state.focus===id?'selected':''}" data-focus="${id}" aria-pressed="${state.focus===id}" ${E.focusLock(state,id)?'disabled':''}><span>${f.name}</span><small>${child?youthGain(f):adultGain(id,f)}</small></button>`).join('')}</div>
      <p class="focus-description">${child?youthGain(selected):selected.text} ${!child&&selected.skill?'По мере роста навыка обучение замедляется. ':''}Занятие действует, пока вы его не смените.</p>
      ${selected.skill?`<div class="practice-now"><button class="button secondary" data-practice ${practiceLock?'disabled':''}>Потренироваться${E.practiceGain(state)?` · ${C.skillNames[selected.skill]} +${E.practiceGain(state)}`:''}</button><small>${escape(practiceLock||(child?'Один раз в год':'Один раз за сезон'))}</small></div>`:''}
      ${child?'':'<button class="text-button" data-tab="paths">Посмотреть доступную работу</button>'} <button class="text-button" data-tab="hobbies">Выбрать увлечения</button>${child?'':CV.compact(state)}</section>`;
  }
  function carePanel() {
    if (state.age < 16) return '';
    return `<details class="care-panel"><summary>Забота о себе и маленькие радости <span>Лечение · поддержка · гардероб</span></summary><div class="care-grid">${Object.entries(E.actions).filter(([id]) => !['curse', 'prosthesis'].includes(id) || (id === 'curse' ? state.conditions.includes('curse') : state.conditions.includes('hand'))).map(([id, a]) => {
      const lock = E.actionLock(state, id);
      return `<div class="care-item"><div><strong>${a.name}</strong><small>${a.text}</small></div><button class="button secondary" data-action="${id}" ${lock ? 'disabled' : ''} title="${escape(lock || a.text)}">${lock === 'Уже использовано в этом сезоне' ? 'Готово' : E.actionCost(state, id) + ' зм'}</button>${lock ? `<small class="care-lock">${escape(lock)}</small>` : ''}</div>`;
    }).join('')}</div></details>`;
  }
  function nextBar() {
    const b = E.budget(state);
    return `<div class="next-bar"><div>${state.age >= 16 ? `<span>Ожидаемый итог сезона</span><strong class="${b.net < 0 ? 'negative' : 'positive'}">${b.net > 0 ? '+' : ''}${b.net} зм <small>до занятий и лечения</small></strong>` : `<span>Вы растёте в семье</span><strong>${E.origin(state).name}</strong>`}</div><button class="button secondary" id="next" ${state.pending ? 'disabled' : ''}>${state.age < 16 ? 'Пропустить год' : 'Пропустить месяц'}</button></div>`;
  }
  function liveFeed() {
    const kinds = { birth: 'Начало жизни', observation: 'Повседневность', news: 'Вести города', choice: 'Ваше решение', consequence: 'Последствия', health: 'Самочувствие', care: 'Забота о себе', season: 'Итог сезона', world: 'События мира', saga: 'Большой мир', person: 'Люди рядом', hobby: 'Любимое занятие', career:'Своё дело', upbringing:'Семья и достаток', training:'Навыки и обучение', path: 'Перемена пути', autopilot: 'Наблюдение', road: 'Дорога и дом', guild: 'Гильдия', law: 'Закон', sport: 'Спорт', economy: 'Хозяйство', bondage: 'Неволя', citylife: 'Городская жизнь' };
    const years=new Map(),entryIds=new Map();
    for(let i=state.history.length-1;i>=0;i--){
      const entry=state.history[i];
      if(!years.has(entry.age)){
        if(years.size===6)break;
        years.set(entry.age,[]);
      }
      years.get(entry.age).push(entry);
      entryIds.set(entry,i);
    }
    const routine=entry=>entry.routine||['observation','season','training'].includes(entry.kind);
    const personal=new Set(['birth','choice','autopilot','consequence','upbringing','path','health','law','bondage','road']);
    const renderEntry=h=>`<article data-entry="event-${entryIds.get(h)}" class="live-entry ${['news','world','saga'].includes(h.kind)?'city-news':''}"><div class="live-date"><small>${E.seasons[h.season]}</small></div><div class="live-story"><div class="live-tag">${kinds[h.kind]||'Жизнь'}</div><h3>${escape(h.title)}</h3><p>${escape(h.text)}</p>${h.changes.length?`<div class="changes">${changeChips(h.changes)}</div>`:''}</div></article>`;
    const yearLogs=Array.from(years,([age,entries])=>{
      const news=entries.filter(entry=>!routine(entry));
      const ranked=new Set([...news.filter(entry=>personal.has(entry.kind)),...news]);
      const headlines=new Set([...ranked].slice(0,4));
      if(!headlines.size)headlines.add(entries[0]);
      const major=entries.filter(entry=>headlines.has(entry));
      const rest=entries.filter(entry=>!headlines.has(entry));
      return `<section class="life-year"><header data-entry="year-${age}"><strong>${age} ${ageWord(age)}</strong><span>${1492+age} ЛД</span></header>
        ${major.map(renderEntry).join('')}${rest.length?`<details data-life-year="${age}"><summary data-entry="rest-${age}">Остальные записи года · ${rest.length}</summary>${rest.map(renderEntry).join('')}</details>`:''}</section>`;
    }).join('');
    return `<section class="live-chronicle"><div class="feed-heading"><div><h3>Живая летопись</h3><p>${state.age < 16 ? E.place(state).name : `${C.paths[state.path].name} · ${E.place(state).name}`}</p></div><button data-tab="chronicle" class="text-button">Вся жизнь</button></div><div class="live-feed" tabindex="0" aria-label="Годы жизни, новые сверху">${yearLogs}</div></section>`;
  }
  function miniHistory() {
    return `<section class="recent-history"><div class="section-title"><h3>Строки летописи</h3><button data-tab="chronicle" class="text-button">Вся история</button></div>${state.history.slice(-3).reverse().map(h => `<div class="history-line"><span>${h.age} л.</span><p><strong>${escape(h.title)}</strong><small>${escape(h.text)}</small></p></div>`).join('')}</section>`;
  }
  function lifeView() {
    if (!state.alive) return endView();
    const notes=[E.lifeThread(state),E.localSituation(state),E.familyNote(state),E.strikeNote(state)].filter(Boolean);
    return `${timeBar()}${eventCard()}${notes.map(note=>`<p class="life-thread">${escape(note)}</p>`).join('')}${focusPanel()}${liveFeed()}${carePanel()}${nextBar()}`;
  }
  function pathsView() {
    return `${timeBar()}<section class="page-section">${CV.workMenu()}<p class="eyebrow">НЕ ОДНА ЛЕСТНИЦА ВВЕРХ</p><h2>Работа и жизненный путь</h2><p class="muted">${state.age>=16?`Сейчас: ${E.job(state)}. Менять работу можно раз в сезон.`:'Первую работу предложат в 16 лет. До этого можно учиться и развивать навыки.'}</p><div class="paths-grid">${Object.entries(C.paths).map(([id, p]) => {
      const lock = E.pathLock(state, id), active = state.path === id;
      const disabled = active || lock || state.pending || !state.alive || state.actions.includes('path');
      return `<article class="path-card ${active ? 'active' : ''}"><div class="path-icon">${p.icon}</div><h3>${p.name}</h3><p>${p.text}</p><div class="path-income">Базовый доход ${p.income} зм / сезон</div><button class="button ${active ? 'primary' : 'secondary'}" data-path="${id}" ${disabled ? 'disabled' : ''}>${active ? 'Ваш путь' : 'Выбрать работу'}</button><small class="path-lock">${escape(lock || (state.pending ? 'Сначала решите событие во вкладке «Жизнь»' : state.actions.includes('path') && !active ? 'Следующая смена — в новом сезоне' : active ? 'Вы здесь и сейчас' : 'Путь открыт'))}</small></article>`;
    }).join('')}</div></section>`;
  }
  function worldView() {
    const b = E.budget(state);
    return `${timeBar()}<section class="page-section"><p class="eyebrow">МИР ВОКРУГ ВАС</p><h2>${E.place(state).name}</h2><p class="muted">${E.place(state).text}</p><div class="world-grid"><img src="map.svg" alt="Схема городов Побережья Мечей"><div><h3>Дом и близкие</h3><dl class="facts"><dt>Происхождение</dt><dd>${E.origin(state).name}</dd><dt>Партнёр</dt><dd>${state.flags.partner ? escape(state.flags.partner) : 'Пока нет'}</dd><dt>Дети</dt><dd>${state.flags.child ? E.children(state).map(n=>escape(n.name)).join(', ') || 'Нет' : 'Нет'}</dd><dt>Своя земля</dt><dd>${state.flags.land ? 'Есть · +5 зм / сезон' : 'Нет'}</dd><dt>Магический договор</dt><dd>${state.flags.pact ? 'Заключён' : 'Нет'}</dd></dl><h3>Хозяйство сезона</h3><dl class="facts"><dt>Ожидаемый доход</dt><dd>${b.income} зм</dd><dt>Жизнь и жильё</dt><dd>${b.expense} зм</dd><dt>Проценты по долгам</dt><dd>${b.interest} зм</dd><dt>За всю жизнь заработано</dt><dd>${num(state.lifetimeEarned)} зм</dd></dl><p class="small muted">Зм — золотые монеты. Долг растёт на 2% в сезон; свободные деньги сверх 15 зм автоматически идут на погашение. Цены и проверки — авторские игровые правила.</p>${state.lastBudget ? `<p class="budget-note">Прошлый сезон: +${state.lastBudget.income} доход, −${state.lastBudget.expense} расходы${state.lastBudget.repaid ? `; погашено ${state.lastBudget.repaid} зм долга` : ''}.</p>` : ''}</div></div><p class="small muted">Начало вашей истории — 1492 ЛД. Сюжеты вымышлены; канонические имена мест используются для атмосферы. Это собственный симулятор, а не реализация настольных правил D&D.</p></section>`;
  }
  function chronicleView() {
    const filters = { choices: ['choice','consequence','path','autopilot'], health: ['health','care'], world: ['news','world','saga'], people: ['person'], hobbies: ['hobby'] };
    const filtered = state.history.filter(h => chronicleFilter === 'all' || filters[chronicleFilter]?.includes(h.kind));
    return `<section class="page-section"><p class="eyebrow">ЧТО ОСТАНЕТСЯ В ПАМЯТИ</p><h2>Летопись ${escape(state.name)}</h2><div class="chronicle-tools"><div class="filter-list">${[['all','Всё'],['choices','Решения'],['health','Состояние и забота']].map(([id, name]) => `<button data-filter="${id}" class="focus ${chronicleFilter === id ? 'selected' : ''}">${name}</button>`).join('')}</div><button class="button secondary" data-do="chronicle-export">Скачать летопись</button></div><div class="timeline">${filtered.length ? filtered.slice().reverse().map(h => `<article class="timeline-entry"><div class="timeline-age">${h.age}<span>${ageWord(h.age)}</span><small>${E.seasons[h.season] || ''}</small></div><div><h3>${escape(h.title)}</h3><p>${escape(h.text)}</p><div class="changes">${changeChips(h.changes)}</div></div></article>`).join('') : '<p class="muted">Эти страницы ещё не написаны.</p>'}</div></section>`;
  }
  function endView() {
    return `<section class="end-screen"><div class="end-symbol">✦</div><p class="eyebrow">ПОСЛЕДНЯЯ СТРАНИЦА</p><h2>${escape(state.end.title)}</h2><p class="epitaph">${escape(state.name)} · ${state.age} ${ageWord(state.age)}<br>${E.species(state).name} · ${C.paths[state.path].name}</p><p>${escape(state.end.cause)}</p><div class="end-stats"><div><strong>${state.history.filter(h => ['choice', 'autopilot'].includes(h.kind)).length}</strong><span>решений</span></div><div><strong>${state.renown}</strong><span>доброе имя</span></div><div><strong>${num(state.lifetimeEarned)}</strong><span>зм заработано</span></div></div><p class="muted">${state.flags.child ? 'У ваших детей продолжаются свои истории.' : state.support > 60 ? 'Вас будут вспоминать за общим столом.' : 'Даже у тихой жизни есть след в этом мире.'}</p>${CV.legacy(state)}<div class="end-buttons"><button class="button primary" data-do="new">Новая судьба</button><button class="button secondary" data-tab="chronicle">Перечитать жизнь</button><button class="button secondary" data-do="export">Сохранить историю</button></div></section>`;
  }
  function gameMenu() {
    const tabs=[['life','Жизнь'],['people','Люди'],['paths','Работа'],['hobbies','Увлечения'],['settlements','Дороги'],['guilds','Гильдии'],['activities','Спорт и дела'],['economy','Хозяйство'],['world','Мир'],['chronicle','Летопись']];
    return `<nav id="navigation" class="game-menu" aria-label="Управление жизнью"><h2>Управление жизнью</h2><div class="game-menu-actions">${tabs.map(([id,name])=>`<button data-tab="${id}" class="focus ${tab===id||tab==='careers'&&id==='paths'?'selected':''}" ${tab===id||tab==='careers'&&id==='paths'?'aria-current="page"':''}>${name}</button>`).join('')}</div></nav>`;
  }
  function familyFinances() {
    const u=state.upbringing,means=E.familyTier(state);
    const blocked=state.age<16||state.pending||!state.alive||E.bound(state)||E.inPrison(state)||E.travelling(state)||!state.money;
    return `<section class="housing-panel family-finances"><h3>Достаток и долги семьи</h3><dl class="facts">
      <dt>Положение при рождении</dt><dd>${means.name}</dd>
      <dt>Запас семьи</dt><dd>${u.reserve} зм</dd>
      <dt>Остаток семейного долга</dt><dd>${u.debt} зм</dd></dl>
      <p>Семейные деньги хранятся отдельно. В детстве из них оплачивают учёбу и бытовые расходы.</p>
      ${u.debt?`<button class="button secondary" data-family-payment ${blocked?'disabled':''}>Помочь погасить долг · ${Math.min(state.money,u.debt)} зм</button>`:''}</section>`;
  }
  function render() {
    if (intro || !state) { renderIntro(); return; }
    if(waitingAtBirth()){birthCard();return;}
    const sidebarScroll=document.querySelector('.identity')?.scrollTop||0;
    const openDetails = new Map(Array.from(document.querySelectorAll('details[class]')).map(d => [d.className, d.open]));
    const oldFeed = document.querySelector('.live-feed');
    const openYears = Array.from(oldFeed?.querySelectorAll('details[open]')||[],d=>d.dataset.lifeYear);
    const wasReading = oldFeed && document.activeElement === oldFeed;
    let feedPosition = null;
    if (oldFeed?.scrollTop > 20) {
      const top = oldFeed.getBoundingClientRect().top;
      const anchor = Array.from(oldFeed.querySelectorAll('[data-entry]')).find(entry => entry.getClientRects().length&&entry.getBoundingClientRect().bottom > top + 1);
      if (anchor) feedPosition = { index: anchor.dataset.entry, offset: anchor.getBoundingClientRect().top - top };
    }
    $('main').className = 'game-layout';
    $('main').innerHTML = `${identity()}<div class="game-content">${gameMenu()}${({life:lifeView,paths:pathsView,careers:()=>timeBar()+CV.directory(state,careerGroup),world:worldView,chronicle:chronicleView,people:()=>V.people(state),hobbies:()=>V.hobbies(state),settlements:()=>RV.settlements(state),guilds:()=>RV.guilds(state),activities:()=>RV.activities(state),economy:()=>FV.economy(state)})[tab]()}</div>`;
    document.querySelector('.identity-top').insertAdjacentHTML('beforeend',V.temperament(state));
    document.querySelector('.identity').scrollTop=sidebarScroll;
    if(tab==='world'){
      const local=E.localSituation(state);
      document.querySelector('.page-section').insertAdjacentHTML('beforebegin',`${local?`<p class="life-thread">${escape(local)}</p>`:''}${V.world(state)}`);
    }
    if(tab==='life')document.querySelector('.timebar')?.insertAdjacentHTML('afterend',RV.banner(state));
    if(tab==='life'&&E.bound(state))document.querySelector('.timebar')?.insertAdjacentHTML('afterend',FV.banner(state));
    if(tab==='settlements')document.querySelector('.home-record').insertAdjacentHTML('afterend',FV.housing(state));
    if(tab==='activities')document.querySelector('.page-section').insertAdjacentHTML('beforeend',FV.venues(state));
    if(tab==='economy')document.querySelector('.economy-summary').insertAdjacentHTML('afterend',familyFinances());
    if(tab==='world'){const p=document.querySelector('.world-grid div>p.small.muted');if(p)p.textContent=`Проценты на обычный долг: ${state.economy.harsh?4:2}% за сезон. У кредитных договоров свои ставки и сроки. Платежи идут из свободного запаса сверх 15 зм. Все цены — игровая модель.`;}
    if(tab==='activities'){const last=state.history.at(-1);if(last&&['sport','law'].includes(last.kind))document.querySelector('.sports-summary').insertAdjacentHTML('beforebegin',`<div class="activity-result" role="status"><h3>${escape(last.title)}</h3><p>${escape(last.text)}</p></div>`);}
    if(tab==='chronicle')document.querySelector('.filter-list').insertAdjacentHTML('beforeend',[['world','Мир'],['people','Люди'],['hobbies','Увлечения']].map(([id,name])=>`<button data-filter="${id}" class="focus ${chronicleFilter===id?'selected':''}">${name}</button>`).join(''));
    for (const d of document.querySelectorAll('details[class]')) if (openDetails.has(d.className)) d.open = openDetails.get(d.className);
    const feed = document.querySelector('.live-feed');
    if(feed)for(const year of openYears){const details=feed.querySelector(`details[data-life-year="${year}"]`);if(details)details.open=true;}
    if (feed && feedPosition) {
      const anchor = feed.querySelector(`[data-entry="${feedPosition.index}"]`);
      if (anchor?.getClientRects().length) feed.scrollTop += anchor.getBoundingClientRect().top - feed.getBoundingClientRect().top - feedPosition.offset;
    }
    if (feed && wasReading) feed.focus({ preventScroll: true });
    const next = $('next');
    if (next) next.onclick = advanceLife;
  }
  function openModal(html) {
    $('modal-body').innerHTML=html;
    $('modal').classList.toggle('has-life-outcome',!!$('modal-body').querySelector('.life-outcome'));
    $('modal').setAttribute('aria-label',$('modal-body').querySelector('h2')?.textContent||'Игра');
    if(!$('modal').open)$('modal').showModal();
  }
  function showLifeUpdate(from,decision) {
    const news=state.history.slice(from).filter(entry=>entry.kind==='end'||criticalTitles.has(entry.title)||
      (entry.kind==='person'&&(entry.title.startsWith('Память:')||entry.title.startsWith('Рождение: ')||entry.title.endsWith('теперь в вашей семье'))));
    if(!decision&&!news.length)return;
    const title=decision?decision.title:news[0].title;
    const updates=news.map((entry,i)=>`<div class="outcome-note">${decision||i>0?`<h3>${escape(entry.title)}</h3>`:''}<p>${escape(entry.text)}</p></div>`).join('');
    openModal(`<article class="life-outcome"><p class="eyebrow">${decision?'РЕШЕНИЕ И ЕГО ИТОГ':'ВАЖНОЕ СОБЫТИЕ'} · ${state.age} ${ageWord(state.age)}</p><h2>${escape(title)}</h2>${decision?resolution():''}${updates}</article><div class="modal-actions"><button class="button primary" id="acknowledge">Понятно</button></div>`);
    $('acknowledge').onclick=()=>$('modal').close();
    $('acknowledge').focus();
  }
  function completeStep(from,decision) {
    if(!state.alive){playing=false;tab='life';}
    if(E.isRomance(state.pending)||E.isCareerEvent(state.pending)||E.isLifeThread(state.pending)||E.isLocalEvent(state.pending)||E.isFamilyEvent(state.pending)||E.isStrikeEvent(state.pending)){tab='life';window.scrollTo(0,0);}
    save();render();showLifeUpdate(from,decision);
  }
  function advanceLife() {
    const from=state.history.length;
    if(E.tick(state)){elapsed=0;completeStep(from);}
  }
  function makeChoice(index) {
    const decision=E.event(state),from=state.history.length;
    if(E.choose(state,index)){elapsed=0;decisionElapsed=0;completeStep(from,decision);}
  }
  function download(name, body, type = 'application/json') {
    const url = URL.createObjectURL(new Blob([body], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  function doAction(id) {
    if (id === 'export' || id === 'export-saved') {
      const s = id === 'export-saved' ? saved : state;
      if (s) { download(`fate-${s.seed}.json`, E.exportSave(s)); toast('Сохранение скачано'); }
    }
    if (id === 'import') $('import-file').click();
    if (id === 'new') { intro = true; render(); window.scrollTo({ top: 0 }); }
    if (id === 'chronicle-export' && state) download(`chronicle-${state.seed}.txt`, `${state.name} · Одна жизнь в Фаэруне\n\n` + state.history.map(h => `${h.age} ${ageWord(h.age)}, ${E.seasons[h.season]} · ${h.title}\n${h.text}\n`).join('\n'), 'text/plain;charset=utf-8');
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.tab) {
      if(b.dataset.tab==='careers'){
        const active=state&&E.activeCareer(state);
        if(active)careerGroup=active.definition.group;
      }
      tab=b.dataset.tab;render();
      $('navigation')?.scrollIntoView({block:'nearest'});
    }
    if(b.dataset.careerGroup&&Object.hasOwn(E.careerGroups,b.dataset.careerGroup)){careerGroup=b.dataset.careerGroup;render();}
    if(b.dataset.careerStart&&state&&E.startCareer(state,b.dataset.careerStart)){save();render();}
    if(b.hasAttribute('data-career-pause')&&state&&E.pauseCareer(state)){save();render();}
    if(b.dataset.economyMode&&state?.alive&&['harsh','classic'].includes(b.dataset.economyMode)){state.economy.harsh=b.dataset.economyMode==='harsh';save();render();}
    if(b.dataset.housing&&state&&E.changeHousing(state,b.dataset.housing)){save();render();}
    if(b.dataset.borrow&&state&&E.borrow(state,b.dataset.borrow)){save();render();}
    if(b.hasAttribute('data-family-payment')&&state&&E.familyPayment(state)){save();render();}
    if(b.dataset.repay&&state&&E.repayLoan(state,Number(b.dataset.repay))){save();render();}
    if(b.hasAttribute('data-land')&&state&&E.buyLand(state)){save();render();}
    if(b.dataset.captive&&state){
      const from=state.history.length;
      if(E.captiveAction(state,b.dataset.captive))completeStep(from);
    }
    if(b.hasAttribute('data-labor-buy')&&state&&E.buyLabor(state,false)){save();render();}
    if(b.hasAttribute('data-labor-liberate')&&state&&E.buyLabor(state,true)){save();render();}
    if(b.dataset.holdingAction&&state&&E.holdingAction(state,Number(b.dataset.holding),b.dataset.holdingAction)){save();render();}
    if(b.dataset.venue&&state&&E.venue(state,b.dataset.venue)){save();render();}
    if(b.dataset.move&&state&&E.requestMove(state,b.dataset.move)){tab='life';elapsed=0;save();render();window.scrollTo({top:0,behavior:'smooth'});}
    if(b.dataset.guildJoin&&state&&E.joinGuild(state,b.dataset.guildJoin)){save();render();toast('Ваша гильдейская история началась');}
    if(b.dataset.guildLeave&&state&&E.leaveGuild(state,b.dataset.guildLeave)){save();render();}
    if(b.dataset.sport&&state&&E.setSport(state,b.dataset.sport)){save();render();}
    if(b.hasAttribute('data-contest')&&state&&E.compete(state)){save();render();}
    if(b.dataset.deal&&state&&E.deal(state,b.dataset.deal)){if(state.pending)tab='life';save();render();if(state.pending)window.scrollTo({top:0,behavior:'smooth'});}
    if(b.hasAttribute('data-appeal')&&state&&E.appeal(state)){tab='life';save();render();window.scrollTo({top:0,behavior:'smooth'});}
    if (b.dataset.hobby && state && E.setHobby(state,b.dataset.hobby)) { save();render(); }
    if (b.dataset.hobbyPace && state?.alive && ['casual','devoted'].includes(b.dataset.hobbyPace)) { state.hobbies.pace=b.dataset.hobbyPace;save();render(); }
    if(b.dataset.openPerson){tab='people';render();$(`person-${b.dataset.openPerson}`)?.scrollIntoView({block:'start'});}
    if(b.hasAttribute('data-family-talk')&&state&&E.requestFamily(state)){elapsed=0;decisionElapsed=0;tab='life';save();render();window.scrollTo(0,0);}
    if (b.dataset.interact && state && E.interact(state,b.dataset.person,b.dataset.interact)) {
      if(state.pending){tab='life';elapsed=0;decisionElapsed=0;window.scrollTo(0,0);}
      save();render();
    }
    if (b.dataset.play && state?.alive) { playing = !playing; lastTick = Date.now(); render(); }
    if (b.dataset.watch && state?.alive) { observing = !observing; decisionElapsed = 0; if (observing) playing = true; render(); }
    if (b.dataset.speed) { speed = Number(b.dataset.speed); render(); }
    if (b.dataset.choice !== undefined && state) makeChoice(Number(b.dataset.choice));
    if (b.dataset.focus && state && E.setFocus(state,b.dataset.focus)) { save(); render(); }
    if (b.hasAttribute('data-enroll')&&state&&E.requestEnrollment(state)){elapsed=0;save();render();}
    if (b.hasAttribute('data-practice') && state && E.practice(state)) { save(); render(); }
    if (b.dataset.path && state) { if (E.setPath(state, b.dataset.path)) { save(); render(); toast(`Ваш путь: ${C.paths[state.path].name}`); } }
    if (b.dataset.action && state && E.act(state, b.dataset.action)) { save(); render(); toast('Запись добавлена в летопись'); }
    if (b.dataset.filter) { chronicleFilter = b.dataset.filter; render(); }
    if (b.dataset.do) doAction(b.dataset.do);
  });
  $('home').onclick = () => { intro = true; playing = false; render(); };
  $('settings').onclick = () => {
    openModal(window.FateTheme.panel());
    window.FateTheme.bind($('modal-body').querySelector('.appearance-settings'));
  };
  $('close-modal').onclick = () => $('modal').close();
  $('modal').addEventListener('close',()=>{lastTick=Date.now();});
  $('help').addEventListener('click', () => queueMicrotask(() => {
    const body=$('modal-body');
    body.querySelector('h2').insertAdjacentHTML('afterend','<p>Предложение о новом деле может появиться в летописи после знакомства, занятия, работы или события в мире. Приглашения редкие. Можно принять предложение сразу или открыть каталог «Работа → Своё дело» позднее.</p>');
    body.querySelector('h2').insertAdjacentHTML('afterend','<p>Во вкладке «Хозяйство» — кредиты, залоги, земля, неволя и трудовое хозяйство. В суровом режиме обычный долг растёт на 4% в сезон, лечение дороже, зимой выше расходы. Кредитные договоры имеют собственные ставки и сроки. Кабальный договор при просрочке может ограничить свободу до отработки долга.</p><p>Публичные дома находятся в городах и доступны с 18 лет, во вкладке «Спорт и дела». В летописи нет подробных интимных сцен. Все новые состояния сохраняются вместе с жизнью.</p>');
    body.querySelector('h2').insertAdjacentHTML('afterend','<p>Во вкладке «Дороги» можно выбрать деревню или город. Переезд проходит через подготовку, дорогу, жильё и первые местные дела. С близкими, оставшимися дома, доступны письма.</p><p>Во вкладке «Гильдии» — восемь объединений, до двух членств одновременно. У каждого четыре связанных поручения, свои ранги и взносы. В городские дома нужно приехать лично.</p><p>Во вкладке «Спорт и дела» — шесть спортивных занятий, состязания и рискованные заработки. Подозрения могут привести к штрафу или заключению. В тюрьме время идёт, срок заканчивается сам; можно подать апелляцию. Старые сохранения обновляются при загрузке.</p>');
    body.querySelector('h2').insertAdjacentHTML('afterend','<p>Во вкладке «Люди» — близкие и знакомые со своими мечтами, характерами и историей. Встреча с каждым человеком доступна раз за сезон. Теплота и доверие меняются отдельно; общие интересы помогают сближаться.</p><p>Во вкладке «Увлечения» можно выбрать до двух занятий. Они развиваются сами. Спокойный ритм бесплатен; серьёзная практика требует больше свободного времени и иногда материалов. Кружки дают знакомства, а опыт — личные проекты.</p><p>Мировые истории развиваются в несколько стадий. Они по-разному влияют на еду, топливо, редкие товары, доставку, обучение и работу. Текущие цены и действующие истории видны во вкладке «Мир». Это вымышленные события вашей истории Фаэруна.</p>');
  }));
  $('help').onclick = () => openModal(`<p class="eyebrow">НИТИ СУДЬБЫ · v0.11.0</p><h2>Жизнь идёт сама.</h2><p>После карточки рождения время запускается по кнопке «Начать жизнь». Одна полоска — год жизни. После 16 лет события продолжаются помесячно. В летописи можно раскрыть остальные записи каждого года. Есть пауза, скорости 2× и 4×.</p><p>Городские вести, рабочие дни, встречи, смена погоды и маленькие события появляются в летописи без кнопок. Большие истории и личные планы продолжаются, даже когда вы заняты другим.</p><p>На важных развилках время ждёт ответа. В режиме «Наблюдать» персонаж принимает обычные решения сам. Предложения встречаться и обсудить детей ждут вашего ответа. Чтобы поговорить о детях самим, откройте вкладку «Люди».</p><p>Выбирайте основное занятие на вкладке «Жизнь». С 6 лет оно помогает освоить основы. После 16 лет опыт начисляется по сезонам. Чем выше навык, тем больше времени занимает рост. С 7 лет можно обратиться в школу или мастерскую. Платная учёба расходует семейный запас. Навыки и знакомства влияют на предложения первой работы в 16 лет. В разделе «Работа → Своё дело» есть отдельные карьеры с затратами, связями и главами. Они развиваются вместе с обычной жизнью. «Пропустить месяц» ускоряет ожидание, пользоваться этой кнопкой не обязательно.</p><p>Во время просмотра других разделов жизнь продолжается. На паузе, в открытом диалоге и скрытой вкладке часы стоят. В проверках: d20 + навык / 10. Натуральная 1 — неудача, 20 — успех; стиль от 20 помогает на светских проверках.</p><p>Клавиши 1–9 — ответ, пробел — пауза. Сохранение автоматическое, есть перенос JSON. Сохранения 0.1 и 0.2 обновляются при загрузке.</p><div class="modal-actions"><button class="button secondary" data-do="import">Загрузить сохранение</button></div><p class="muted small">Неофициальная авторская игра в Забытых Королевствах. Игровые частоты, экономика и сюжеты — собственная модель.</p>`);
  $('import-file').onchange = async ev => {
    const file = ev.target.files[0]; if (!file) return;
    try {
      if (file.size > 12000000) throw new Error('Файл слишком большой');
      const loaded = E.importSave(await file.text());
      // Import is staged so a wrong file never silently replaces the active life.
      openModal(`<p class="eyebrow">ЗАГРУЗКА ИСТОРИИ</p><h2>${escape(loaded.name)} · ${loaded.age} ${ageWord(loaded.age)}</h2><p>${E.species(loaded).name}, ${E.place(loaded).name}. Текущее автосохранение будет заменено.</p><div class="modal-actions">${saved ? '<button class="button secondary" data-do="export-saved">Скачать текущую жизнь</button>' : ''}<button id="confirm-import" class="button primary">Продолжить эту историю</button></div>`);
      $('confirm-import').onclick = () => { state = loaded; intro = false; tab = 'life'; playing = state.alive; elapsed = 0; decisionElapsed = 0; lastTick = Date.now(); save(); $('modal').close(); render(); toast('История загружена'); };
    } catch (error) { toast(error.message || 'Не удалось прочитать сохранение'); }
    ev.target.value = '';
  };
  document.addEventListener('keydown', ev => {
    if (intro || !state || waitingAtBirth() || $('modal').open || /INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY/.test(document.activeElement.tagName)) return;
    if (/^[1-9]$/.test(ev.key) && tab === 'life' && state.pending) {
      ev.preventDefault(); makeChoice(Number(ev.key)-1);
    } else if (ev.code === 'Space' && state.alive) {
      ev.preventDefault(); playing = !playing; lastTick = Date.now(); render();
    }
  });
  setInterval(() => {
    const now = Date.now(), delta = Math.min(now - lastTick, 1000); lastTick = now;
    if (!playing || intro || !state?.alive || waitingAtBirth() || $('modal').open || document.hidden) return;
    if (state.pending) {
      if (observing&&!personalDecision(state.pending)) {
        decisionElapsed += delta * speed;
        if (decisionElapsed >= TICK_MS) {
          decisionElapsed = 0; elapsed = 0;
          const from=state.history.length;
          if(E.observeDecision(state))completeStep(from);
        }
      }
      return;
    }
    elapsed += delta * speed;
    const fill = $('auto-fill'); if (fill) fill.style.width = Math.min(100,progressWidth()) + '%';
    if (elapsed >= TICK_MS) {
      advanceLife();
    }
  }, 200);
  render();
})();
