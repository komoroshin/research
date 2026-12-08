/* ============================================================================
   main.js — машина экранов, главное меню, ход игрока и ИИ, бои, диалоги
   объектов, уровни, сохранения, горячие клавиши. H3.Game — точка входа UI.
   ========================================================================== */
(function (root) {
  'use strict';
  const H3 = root.H3 || (root.H3 = {});
  const U = H3.U, R = H3.Rules, S = H3.State, A = H3.Adventure, C = H3.Creatures, F = H3.Factions, HE = H3.Heroes, O = H3.Objects, AR = H3.Artifacts, SK = H3.Skills, SP = H3.Spells, UI = H3.UI, Sp = H3.Sprites, AV = H3.AdvView, BV = H3.BattleView, TV = H3.TownView, HV = H3.HeroView, Bt = H3.Battle;
  const VERSION = '4.4-lab.18';
  /* Пауза: PAUSED = true убирает с первой страницы все кнопки — партию из интерфейса не запустить.
     Включая обратно, не забудь поднять версию здесь, в sw.js и в index.html: иначе телефон отдаст старый кеш.
     Отладочные прогоны не ломаются и на паузе: ?dev=1 открывает обычное меню (скрипты в dev/ его дописывают). */
  const PAUSED = false;
  function devMode() {
    try { return !!new URLSearchParams(location.search).get('dev'); } catch (e) { return false; }
  }
  const G = { state: null, selHero: null, busy: false, screen: 'menu', settingsObj: null };
  const SAVE_KEY = 'homm3.lab.save.', SET_KEY = 'homm3.lab.settings';

  /* ---------- настройки ---------- */
  function settings() {
    if (!G.settingsObj) { G.settingsObj = { animSpeed: 1, confirmEndTurn: true, quickBattle: false, aiSmart: true, detailSprites: true, livingSprites: true, vecArt: true }; try { Object.assign(G.settingsObj, JSON.parse(localStorage.getItem(SET_KEY) || '{}')); } catch (e) { /* ignore */ } }
    return G.settingsObj;
  }
  function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(settings())); } catch (e) { /* ignore */ } }

  /* ---------- экраны ---------- */
  function showScreen(name) { for (const id of ['menu', 'adv', 'battle', 'editor']) UI.$('#' + id).classList.toggle('hidden', id !== name); G.screen = name; if (name === 'adv') AV.resize(); if (name === 'editor') H3.Editor.resize(); }
  function selected() { return G.state && G.selHero !== null ? G.state.heroes[G.selHero] : null; }
  function selectHero(id) {
    G.selHero = id;
    // вид всегда на слое выбранного героя — иначе он «пропадает» под землёй
    const h = id !== null && G.state ? G.state.heroes[id] : null;
    if (h) AV.setLayer(h.z || 0);
    AV.V.pending = null; AV.V.path = null; refresh(false);
  }
  function nextHero() {
    const st = G.state; const hs = S.heroesOf(st, st.turn).filter(h => h.move >= 100);
    if (!hs.length) { UI.toast('Все герои сходили'); return; }
    const i = hs.findIndex(h => h.id === G.selHero); const h = hs[(i + 1) % hs.length];
    selectHero(h.id); AV.centerOn(h.x, h.y);
  }
  function refresh(full) { if (!G.state) return; if (full) AV.invalidate(); AV.renderSidebar(); AV.V.dirty = true; }

  /* ---------- главное меню ---------- */
  const NEW = { size: 'S', opponents: 1, difficulty: 'normal', theme: 'random', startKit: 'normal', faction: 'castle', hero: null, seed: '' , name: 'Игрок' };

  /**
   * Оболочка экрана меню: шапка с «Назад», прокручиваемое тело, липкий низ с главными кнопками.
   * На телефоне занимает весь экран, на широком — карточка по центру. Обрезаться не может: тело само прокручивается.
   */
  function shell(title, opts) {
    opts = opts || {};
    const m = UI.$('#menu'); m.innerHTML = ''; stopMenuArt();
    const scr = UI.el('div', 'wood mscreen' + (opts.cls ? ' ' + opts.cls : ''));
    if (title !== undefined) {
      const head = UI.el('div', 'mhead', (opts.back ? '<button class="back" id="' + (opts.backId || 'mBack') + '" aria-label="Назад">‹</button>' : '<span class="spacer"></span>') + '<h2>' + UI.esc(title) + '</h2><span class="spacer"></span>');
      if (opts.back) head.querySelector('.back').onclick = () => { H3.Audio.play('click'); opts.back(); };
      scr.appendChild(head);
    }
    const body = UI.el('div', 'mbody'); scr.appendChild(body);
    const foot = UI.el('div', 'mfoot hidden'); scr.appendChild(foot);
    m.appendChild(scr);
    return { scr, body, foot, setFoot(html) { foot.innerHTML = html || ''; foot.classList.toggle('hidden', !html); } };
  }

  /* живая сцена фоном главного меню: небо, горы, город случайной фракции, всадник и крылатый над долиной;
     слои сдвигаются параллаксом от наклона и касания (H3.Scenes.menu), освещение — по времени суток */
  let menuArt = null;
  function stopMenuArt() { if (menuArt) { menuArt.stop = true; if (menuArt.scene) menuArt.scene.destroy(); menuArt = null; } }
  function startMenuArt(host) {
    if (!G.menuFaction) G.menuFaction = F.LIST[Math.floor(Math.random() * F.LIST.length)].id;
    if (H3.Scenes) {
      const hr = new Date().getHours(), mood = hr < 6 ? 'night' : hr < 9 ? 'dawn' : hr < 17 ? 'day' : hr < 21 ? 'dusk' : 'night';
      try { menuArt = { stop: false, scene: H3.Scenes.menu(host, { faction: G.menuFaction, color: F.PLAYER_COLORS[0], mood, active: () => G.screen === 'menu' }) }; } catch (e) { console.error(e); }
      return;
    }
    if (!H3.TownScene) { host.remove(); return; }
    const canvas = UI.el('canvas', 'px'); canvas.id = 'menuArt'; host.appendChild(canvas);
    const fid = G.menuFaction, f = F.get(fid);
    const buildings = {};
    for (const id of ['hall_1', 'hall_2', 'hall_3', 'hall_4', 'fort', 'citadel', 'castle', 'tavern', 'market', 'blacksmith', 'silo']) buildings[id] = true;
    for (let i = 1; i <= f.guildMax; i++) buildings['guild_' + i] = true;
    for (let i = 1; i <= 7; i++) { buildings['dwell_' + i] = true; buildings['dwell_up_' + i] = true; }
    const town = { id: 0, faction: fid, name: 'Столица', owner: 0, visiting: null, buildings, avail: [0, 0, 0, 0, 0, 0, 0], garrison: [] };
    const h = new Date().getHours();
    const day = h < 6 ? 7 : h < 9 ? 1 : h < 17 ? 3 : h < 20 ? 2 : h < 22 ? 6 : 7; // рассвет / день / вечер / ночь
    const state = { day, heroes: {}, players: [{ id: 0, color: F.PLAYER_COLORS[0], towns: [0] }], towns: { 0: town } };
    let scene;
    try { scene = H3.TownScene.create(canvas, town, { state, static: true }); } catch (e) { console.error(e); canvas.remove(); return; }
    const art = menuArt = { stop: false, scene };
    const loop = ts => { if (art.stop || !canvas.isConnected) return; if (G.screen === 'menu' && document.visibilityState !== 'hidden') scene.draw(ts); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  function campSub() {
    const pr = campProgress(), list = H3.Campaign.LIST;
    const cur = list.find(c => { const st = pr[c.id]; return !st || st.done.length < c.scenarios.length; }); // первая непройденная
    const doneN = list.filter(c => pr[c.id] && pr[c.id].done.length >= c.scenarios.length).length;
    if (!cur) return list.length + ' ' + U.plural(list.length, 'кампания', 'кампании', 'кампаний') + ' · все пройдены';
    const st = pr[cur.id], d = st ? st.done.length : 0, n = cur.scenarios.length;
    return cur.name + ' · ' + (d ? 'пройдено ' + d + ' из ' + n : n + ' сценариев') + (doneN ? ' · пройдено кампаний: ' + doneN : '');
  }
  function menu() {
    showScreen('menu');
    const sh = shell(undefined, { cls: 'main' });
    if (PAUSED && !devMode()) {                       // пауза: ни одной кнопки, ведущей в партию
      sh.scr.classList.add('paused');                 // без картины города заголовок не наезжает на неё
      sh.scr.insertBefore(UI.el('div', 'mtitle', '<h1>Герои Эрафии</h1><div class="sub">Игра на паузе</div>'), sh.body);
      sh.body.classList.add('mmenu');
      sh.body.innerHTML = '<div class="parch"><p>Интерфейс скрыт по просьбе автора: сейчас есть дела поважнее.</p>'
        + '<p class="small muted">Сохранения, кампании и прогресс на месте, ничего не потеряно.</p></div>'
        + '<div class="mver small muted">Версия ' + VERSION + ' · на паузе</div>';
      return;
    }
    const auto = slotInfo('auto');
    const art = UI.el('div', 'mpar');
    sh.scr.insertBefore(art, sh.body);
    sh.scr.insertBefore(UI.el('div', 'mtitle', '<h1>Heroes Lab</h1><div class="sub">Экспериментальная версия · отдельные сохранения</div>'), sh.body);
    const btn = (id, icon, label, sub, cls) => '<button class="mbtn ' + (cls || '') + '" id="' + id + '">' + UI.icon(icon, 1) + '<span><b>' + label + '</b>' + (sub ? '<small>' + UI.esc(sub) + '</small>' : '') + '</span></button>';
    sh.body.classList.add('mmenu');
    sh.body.innerHTML = (auto ? btn('btnCont', 'ic_arrow_r', 'Продолжить', S.dateStr(auto.day) + (auto.faction ? ' · ' + F.get(auto.faction).name : ''), 'primary') : '')
      + btn('btnNew', 'ic_flag', 'Новая игра', 'случайная карта, 13 фракций', auto ? '' : 'primary')
      + btn('btnCamp', 'ic_hero', 'Кампания', campSub())
      + btn('btnMaps', 'ic_town', 'Свои карты', 'редактор и импорт')
      + btn('btnLoad', 'ic_save', 'Загрузить')
      + btn('btnSet', 'ic_sound', 'Настройки')
      + btn('btnHelp', 'ic_spellbook', 'Как играть')
      + '<div class="mver small muted">Версия ' + VERSION + ' · 13 фракций · 182 существа · гексовые бои · '
      + H3.Campaign.LIST.length + ' ' + U.plural(H3.Campaign.LIST.length, 'кампания', 'кампании', 'кампаний') + ' · квесты · редактор карт</div>';
    const on = (id, fn) => { const b = sh.body.querySelector('#' + id); if (b) b.onclick = () => { H3.Audio.play('click'); fn(); }; };
    on('btnCont', () => { const st = load('auto'); if (st) resumeGame(st); else { UI.toast('Автосохранение не прочиталось', 'warn'); menu(); } });
    on('btnNew', newGameForm); on('btnCamp', () => campaignForm()); on('btnMaps', mapsForm); on('btnLoad', loadDialog); on('btnSet', settingsDialog); on('btnHelp', help);
    startMenuArt(art);
  }

  /* ---------- настройки (из главного меню и из меню партии) ---------- */
  function settingsHtml() {
    const st = settings();
    return '<div class="setrows">'
      + '<label><input type="checkbox" id="oSound" ' + (H3.Audio.isEnabled() ? 'checked' : '') + '><span>Звук</span></label>'
      + '<label><input type="checkbox" id="oConfirm" ' + (st.confirmEndTurn ? 'checked' : '') + '><span>Спрашивать при конце хода</span></label>'
      + '<label><input type="checkbox" id="oQuick" ' + (st.quickBattle ? 'checked' : '') + '><span>Быстрый бой (ИИ за меня)</span></label>'
      + '<label><input type="checkbox" id="oDetail" ' + (st.detailSprites !== false ? 'checked' : '') + '><span>Детальные спрайты (объём и мягкий контур)</span></label>'
      + '<label><input type="checkbox" id="oLiving" ' + (st.livingSprites !== false ? 'checked' : '') + '><span>Живая анимация (шаг, замах, взмах крыльев)</span></label>'
      + '<label><input type="checkbox" id="oVec" ' + (st.vecArt !== false ? 'checked' : '') + '><span>Рисованная графика: существа, герои, города, объекты (выкл. — пиксельная)</span></label></div>'
      + '<div class="opt"><label>Скорость анимации</label><div class="seg full">' + ['мгновенно', 'обычно', 'быстро'].map((l, i) => '<button data-sp="' + i + '" class="' + (st.animSpeed === i ? 'on' : '') + '">' + l + '</button>').join('') + '</div></div>';
  }
  function bindSettings(box) {
    const st = settings();
    box.querySelector('#oSound').onchange = e => H3.Audio.setEnabled(e.target.checked);
    box.querySelector('#oConfirm').onchange = e => { st.confirmEndTurn = e.target.checked; saveSettings(); };
    box.querySelector('#oQuick').onchange = e => { st.quickBattle = e.target.checked; saveSettings(); };
    box.querySelector('#oDetail').onchange = e => { st.detailSprites = e.target.checked; saveSettings(); Sp.setDetail(st.detailSprites); AV.invalidate(); refresh(false); };
    box.querySelector('#oLiving').onchange = e => { st.livingSprites = e.target.checked; saveSettings(); H3.Anim.setParts(st.livingSprites); AV.invalidate(); refresh(false); };
    // пиксельные спрайты при рисованной графике не грузятся: выключили её — сначала догружаем, потом переключаем и перерисовываем
    box.querySelector('#oVec').onchange = e => {
      const on = e.target.checked, cb = e.target;
      st.vecArt = on; saveSettings();
      (on ? Promise.resolve() : Sp.loadPixel()).then(() => { H3.Vec.setOn(st.vecArt); AV.invalidate(); refresh(false); },
        () => { st.vecArt = true; cb.checked = true; saveSettings(); UI.toast('Пиксельная графика не загрузилась — нужна сеть', 'warn'); });
    };
    box.querySelectorAll('[data-sp]').forEach(b => { b.onclick = () => { H3.Audio.play('click'); st.animSpeed = +b.dataset.sp; saveSettings(); box.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); }; });
  }
  function settingsDialog() {
    return UI.modal({ title: 'Настройки', html: settingsHtml(), buttons: [{ label: 'Готово', cls: 'primary' }], onOpen: box => bindSettings(box) });
  }

  /* ---------- кампания ---------- */
  const CAMP_KEY = 'homm3.lab.campaign';
  function campProgress() {
    try { return JSON.parse(localStorage.getItem(CAMP_KEY) || '{}'); } catch (e) { return {}; }
  }
  function saveCampProgress(pr) { try { localStorage.setItem(CAMP_KEY, JSON.stringify(pr)); } catch (e) { /* приватный режим */ } }

  /* Экран кампаний в два уровня: сначала список кампаний (карточки с нарисованными обложками),
     потом карта выбранной кампании — дорога через сценарии, карточка выбранного и пролог.
     Картины и карта — H3.CampView (view/campview.js). */
  function campaignForm(cid, selIdx) {
    const pr = campProgress(), CV = H3.CampView;
    const progressOf = (c) => {
      const st = pr[c.id] || { done: [], carry: null };
      const n = c.scenarios.length, d = c.scenarios.filter(sc => st.done.includes(sc.id)).length;
      let next = null;
      c.scenarios.forEach((sc, i) => {
        const open = i === 0 || st.done.includes(c.scenarios[i - 1].id);
        if (open && !st.done.includes(sc.id) && !next) next = { i, sc };
      });
      return { st, n, d, next };
    };
    const dotsOf = (c, st) => '<div class="mprog"><div class="dots">'
      + c.scenarios.map(sc => '<i class="' + (st.done.includes(sc.id) ? 'done' : '') + '"></i>').join('')
      + '</div></div>';
    const c = cid ? H3.Campaign.get(cid) : null;
    const sh = c ? shell(c.name, { back: () => campaignForm(), backId: 'campBack' })
                 : shell('Кампания', { back: menu, backId: 'campBack' });
    const wire = () => {
      sh.scr.querySelectorAll('[data-camp]').forEach(b => { b.onclick = () => { H3.Audio.play('click'); campaignForm(b.dataset.camp); }; });
      sh.scr.querySelectorAll('[data-sc]').forEach(b => { b.onclick = () => { H3.Audio.unlock(); const [ci, si] = b.dataset.sc.split('|'); startScenario(ci, si); }; });
      sh.scr.querySelectorAll('[data-reset]').forEach(b => { b.onclick = async () => { if (await UI.confirm('Сброс', 'Начать кампанию заново? Прогресс и перенесённый герой будут потеряны.')) { const q = campProgress(); delete q[b.dataset.reset]; saveCampProgress(q); campaignForm(b.dataset.reset); } }; });
    };
    if (!c) {                                            // уровень 1 — список кампаний
      let html = '<div class="camp">', foot = '';
      for (const camp of H3.Campaign.LIST) {
        const { st, n, d, next } = progressOf(camp);
        const label = d >= n ? '✔ пройдена' : d ? 'пройдено ' + d + ' из ' + n : n + ' ' + U.plural(n, 'сценарий', 'сценария', 'сценариев');
        html += '<div class="campsc ccard ' + (d >= n ? 'done' : 'open') + '">'
          + (CV ? CV.coverHtml(camp, label, d >= n ? 'green' : '') : '<div class="row sp"><b>' + UI.esc(camp.name) + '</b><span class="small muted">' + label + '</span></div>')
          + '<div class="ccbody"><div class="small muted">' + UI.esc(camp.desc) + '</div>' + dotsOf(camp, st)
          + '<button class="' + (next && d ? 'primary' : '') + '" data-camp="' + camp.id + '">'
          + (d >= n ? 'Пройти заново' : d ? 'Продолжить' : 'Открыть') + '</button></div></div>';
        if (next && !foot) foot = '<button class="big primary" data-sc="' + camp.id + '|' + next.sc.id + '">'
          + (d ? 'Продолжить: ' : 'Начать: ') + UI.esc(camp.name) + ' — ' + (next.i + 1) + '. ' + UI.esc(next.sc.name) + '</button>';
      }
      html += '</div>';
      if (!foot) foot = '<button class="big" data-camp="' + H3.Campaign.LIST[0].id + '">Все кампании пройдены — начать заново</button>';
      sh.body.innerHTML = html; sh.setFoot(foot); wire();
      sh.body.querySelectorAll('.ccover[data-cover]').forEach(el => { el.onclick = () => { H3.Audio.play('click'); campaignForm(el.dataset.cover); }; });
      if (CV) CV.mountCovers(sh.body);
      return;
    }
    const { st, n, d, next } = progressOf(c);            // уровень 2 — карта кампании
    const allDone = d >= n;
    let sel = selIdx !== undefined && c.scenarios[selIdx] ? selIdx : next ? next.i : 0;
    const isOpen = i => i === 0 || st.done.includes(c.scenarios[i - 1].id);
    sh.body.innerHTML = '<div class="cmap"></div><div class="cscwrap"></div>'
      + (c.prologue ? '<div class="cprol parch"><div class="cepih">Пролог</div><p>' + UI.esc(c.prologue) + '</p></div>'
        : '<div class="small muted cprol">' + UI.esc(c.desc) + '</div>')
      + (allDone && c.epilogue ? '<div class="cprol parch"><div class="cepih">Эпилог</div><p>' + UI.esc(c.epilogue) + '</p></div>' : '')
      + dotsOf(c, st) + '<div class="small muted">' + (allDone ? 'кампания пройдена' : d ? 'пройдено ' + d + ' из ' + n : n + ' ' + U.plural(n, 'сценарий', 'сценария', 'сценариев')) + '</div>'
      + (st.done.length ? '<div class="center"><button class="sm danger" data-reset="' + c.id + '">Сбросить прогресс</button></div>' : '');
    const showSel = () => {
      const sc = c.scenarios[sel], done = st.done.includes(sc.id), open = isOpen(sel);
      sh.body.querySelector('.cscwrap').innerHTML = CV ? CV.scenarioCardHtml(c, sel, pr) : '<div class="parch"><b>' + (sel + 1) + '. ' + UI.esc(sc.name) + '</b><p>' + UI.esc(sc.brief) + '</p></div>';
      sh.setFoot(open ? '<button class="big ' + (done && next ? '' : 'primary') + '" data-sc="' + c.id + '|' + sc.id + '">' + (done ? 'Пройти заново: ' : 'Играть: ') + (sel + 1) + '. ' + UI.esc(sc.name) + '</button>'
        : '<button class="big" disabled>Сценарий закрыт</button>');
      wire();
    };
    if (CV) CV.mountMap(sh.body.querySelector('.cmap'), c, pr, { sel, color: F.PLAYER_COLORS[0], onPick: i => { sel = i; showSel(); } });
    else sh.body.querySelector('.cmap').remove();
    showSel();
  }
  function startScenario(cid, sid) {
    const c = H3.Campaign.get(cid); if (!c) return;
    const sc = c.scenarios.find(x => x.id === sid); if (!sc) return;
    const pr = campProgress(), st = pr[cid] || { done: [], carry: null };
    const idx = c.scenarios.indexOf(sc);
    const opts = Object.assign({}, sc, {
      name: 'Игрок', hero: sc.hero || null,
      goals: JSON.parse(JSON.stringify(sc.goals)),
      carryHero: idx > 0 ? st.carry : null,
      carry: sc.carry || null,
      campaign: { id: cid, scenario: sid },
    });
    delete opts.story; delete opts.bonus;
    const hasBrief = H3.CampView && ((sc.story && sc.story.intro && sc.story.intro.length) || (sc.bonus && sc.bonus.length));
    if (!hasBrief) { newGame(opts); return; }
    // брифинг: реплики героев, затем выбор бонуса (как в оригинале) — и только потом карта
    const tpl = sc.hero ? HE.get(sc.hero) : null;
    const heroCls = (opts.carryHero && opts.carryHero.cls) || (tpl && tpl.cls) || null;
    H3.CampView.briefing({ camp: c, sc, idx, heroCls, color: F.PLAYER_COLORS[0] }).then(res => {
      if (!res) { if (G.screen !== 'menu') { showScreen('menu'); campaignForm(cid, idx); } return; }   // «назад» — к карте кампании
      if (res.bonusPick) opts.bonusPick = res.bonusPick;
      newGame(opts);
    });
  }
  /** Победа в сценарии кампании: отметить пройденным и сохранить героя. */
  function finishScenario(state) {
    const camp = state.settings && state.settings.campaign; if (!camp) return null;
    const c = H3.Campaign.get(camp.id); if (!c) return null;
    const pr = campProgress();
    const st = pr[camp.id] || { done: [], carry: null };
    if (!st.done.includes(camp.scenario)) st.done.push(camp.scenario);
    const idx = c.scenarios.findIndex(x => x.id === camp.scenario);
    const heroes = S.heroesOf(state, 0).sort((a, b) => R.armyPower(b.army, b) - R.armyPower(a.army, a));
    const hero = (c.carryProtagonist && heroes.find(h => h.tid === c.scenarios[idx]?.hero)) || heroes[0];
    if (hero) st.carry = S.carryOf(hero);
    pr[camp.id] = st; saveCampProgress(pr);
    return { camp: c, next: c.scenarios[idx + 1] || null, hero: hero || null };
  }

  /* ---------- свои карты и редактор ---------- */
  function mapsForm() {
    const sh = shell('Свои карты', { back: menu, backId: 'mapBack' });
    const render = () => {
      const all = H3.Editor.list();
      const ids = Object.keys(all).sort((a, b) => all[b].updated - all[a].updated);
      let html = '<div class="small muted" style="margin-bottom:8px">Карты, нарисованные в редакторе. Хранятся в этом браузере.</div><button class="big" id="dreadPilot">Лаборатория: дредноут</button><button class="big" id="terrainPilot">Лаборатория: новая земля</button><button class="big" id="reliefPilot">Лаборатория: рельеф</button><button class="big" id="grovePilot">Лаборатория: роща и фабрика</button><button class="big" id="cityPilot">Лаборатория: Вольные мастерские</button>';
      if (!ids.length) html += '<div class="parch small">Пока пусто. Создайте карту — или вставьте чужую через «Импорт».</div>';
      html += '<div class="camp">' + ids.map(id => '<div class="campsc open"><div class="row sp"><b>' + UI.esc(all[id].name) + '</b>'
        + '<span class="small muted">' + all[id].w + '×' + all[id].h + ' · игроков ' + all[id].players + '</span></div>'
        + '<div class="mrow"><button class="primary" data-play="' + id + '">Играть</button><button data-edit="' + id + '">Изменить</button>'
        + '<button class="danger" data-del="' + id + '">Удалить</button></div></div>').join('') + '</div>';
      sh.body.innerHTML = html;
      sh.body.querySelector('#cityPilot').onclick = () => playCustom(H3.CityLab.makeMap());
      sh.body.querySelector('#grovePilot').onclick = () => playCustom(H3.GroveLab.makeMap());
      sh.body.querySelector('#reliefPilot').onclick = () => playCustom(H3.ReliefLab.makeMap());
      sh.body.querySelector('#terrainPilot').onclick = () => playCustom(H3.TerrainLab.makeMap());
      sh.body.querySelector('#dreadPilot').onclick = () => playCustom(H3.DreadnoughtPilot.makeMap());
      sh.setFoot('<button class="big primary" id="mapNew">Создать карту</button><button class="big" id="mapImp">Импорт</button>');
      sh.body.querySelectorAll('[data-play]').forEach(b => { b.onclick = () => { const doc = H3.Editor.loadMap(b.dataset.play); if (doc) playCustom(doc); }; });
      sh.body.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => { const doc = H3.Editor.loadMap(b.dataset.edit); if (doc) H3.Editor.open(doc, b.dataset.edit, mapsForm); }; });
      sh.body.querySelectorAll('[data-del]').forEach(b => { b.onclick = async () => { if (await UI.confirm('Удалить', 'Удалить карту «' + UI.esc(all[b.dataset.del].name) + '»? Насовсем.')) { H3.Editor.removeMap(b.dataset.del); render(); } }; });
      sh.foot.querySelector('#mapNew').onclick = () => newMapDialog();
      sh.foot.querySelector('#mapImp').onclick = () => importDialog(render);
    };
    render();
  }
  async function newMapDialog() {
    const size = await UI.choose('Размер карты', 'Какого размера карту рисуем?', Object.keys(S.SIZES).map(k => ({ id: k, label: S.SIZES[k].name, desc: 'до ' + S.SIZES[k].maxPlayers + ' игроков' })));
    if (!size) return;
    const n = await UI.choose('Игроки', 'Сколько игроков на карте? Первый — вы.', [2, 3, 4].filter(x => x <= S.SIZES[size].maxPlayers).map(x => ({ id: String(x), label: x + ' игрока' })));
    if (!n) return;
    H3.Editor.open(H3.MapEdit.blank(size, +n), null, mapsForm);
  }
  function importDialog(after) {
    UI.modal({ title: 'Импорт карты', wide: true, html: '<div class="small muted">Вставьте сюда текст карты (JSON из «Экспорта»).</div><textarea id="impJson" style="width:100%;height:200px"></textarea>',
      buttons: [{ label: 'Загрузить', cls: 'primary', value: 'ok' }, { label: 'Отмена', value: null }] }).then(v => {
      if (v !== 'ok') return;
      const ta = UI.$('#impJson');
      const text = ta ? ta.value : '';
      try {
        const doc = H3.MapEdit.fromJSON(text.trim());
        H3.Editor.saveMap(doc, null);
        UI.toast('Карта «' + doc.name + '» загружена');
        if (after) after();
      } catch (e) { UI.alert('Не вышло', 'Не удалось прочитать карту: ' + UI.esc(e.message)); }
    });
  }
  function playCustom(doc) {
    const problems = H3.MapEdit.validate(doc).filter(p => p.bad);
    if (problems.length) { UI.alert('Карта не готова', '<div class="parch"><ul>' + problems.map(p => '<li class="red">' + UI.esc(p.text) + '</li>').join('') + '</ul></div>'); return; }
    H3.Audio.unlock();
    newGame({ mapData: doc, difficulty: doc.difficulty || 'normal', name: 'Игрок', brief: doc.desc });
  }

  function newGameForm() {
    const sh = shell('Новая игра', { back: menu, backId: 'btnBack' });
    const seg = (key, opts) => '<div class="seg full">' + opts.map(([v, l, t]) => '<button data-k="' + key + '" data-v="' + v + '" class="' + (String(NEW[key]) === String(v) ? 'on' : '') + '">' + l + (t ? '<small>' + UI.esc(t) + '</small>' : '') + '</button>').join('') + '</div>';
    const SIZE_SUB = { S: '36×36 · 2 игрока', M: '54×54 · до 3', L: '72×72 · до 4', XL: '96×96 · до 4', XXL: '144×144 · до 4' };
    const render = () => {
      const f = F.get(NEW.faction);
      const heroes = HE.heroesOfFaction(NEW.faction);
      if (!heroes.some(h => h.id === NEW.hero)) NEW.hero = heroes[0].id;
      const hero = heroes.find(h => h.id === NEW.hero);
      const maxOpp = S.SIZES[NEW.size].maxPlayers - 1; if (NEW.opponents > maxOpp) NEW.opponents = maxOpp;
      const top = sh.body.scrollTop; // перерисовка не должна прыгать к началу
      sh.body.innerHTML = '<div class="opt"><label>Карта</label>' + seg('size', Object.keys(S.SIZES).map(k => [k, S.SIZES[k].name.replace(/\s*\(.*\)/, ''), SIZE_SUB[k]])) + '</div>'
        + '<div class="opt"><label>Противники</label>' + '<div class="seg full">' + [1, 2, 3].map(n => '<button data-k="opponents" data-v="' + n + '" class="' + (NEW.opponents === n ? 'on' : '') + '"' + (n > maxOpp ? ' disabled' : '') + '>' + n + (n > maxOpp ? '<small>' + (n === 2 ? 'средняя карта' : 'большая карта') + '</small>' : '') + '</button>').join('') + '</div></div>'
        + '<div class="opt"><label>Сложность</label>' + seg('difficulty', Object.keys(S.DIFFICULTY).map(k => [k, S.DIFFICULTY[k].name])) + '<div class="small muted note">' + UI.esc(S.DIFFICULTY[NEW.difficulty].desc) + '</div></div>'
        + '<div class="opt"><label>Тема карты</label>' + seg('theme', [['random', 'Случайная']].concat(Object.keys(H3.Mapgen.THEMES).map(k => [k, H3.Mapgen.THEMES[k].name]))) + '<div class="small muted note">' + UI.esc(NEW.theme === 'random' ? 'Тема выбирается при создании карты: меняет земли, щедрость и силу стражей.' : H3.Mapgen.THEMES[NEW.theme].desc) + '</div></div>'
        + '<div class="opt"><label>Начало</label>' + seg('startKit', Object.keys(S.START_KITS).map(k => [k, S.START_KITS[k].name])) + '<div class="small muted note">' + UI.esc((S.START_KITS[NEW.startKit] || S.START_KITS.normal).desc) + '</div></div>'
        + '<div class="opt"><label>Фракция</label><div class="factions">' + F.LIST.map(x => '<button data-k="faction" data-v="' + x.id + '" class="' + (NEW.faction === x.id ? 'on' : '') + '">' + UI.icon('town_' + x.id, 1) + x.name + '</button>').join('') + '</div><div class="small muted note">' + UI.esc(f.desc) + '</div></div>'
        + '<div class="opt"><label>Герой</label><div class="heroes4">' + heroes.map(h => '<button data-k="hero" data-v="' + h.id + '" class="' + (NEW.hero === h.id ? 'on' : '') + '">' + UI.icon('portrait_' + h.cls + '_' + h.portrait, 2) + h.name + '<small>' + UI.esc(HE.getClass(h.cls).name) + '</small></button>').join('') + '</div><div class="small muted note">' + UI.esc(HE.specText(hero)) + '</div></div>'
        + '<details class="more"' + (NEW.seed || NEW.more ? ' open' : '') + '><summary>Дополнительно</summary><div class="opt"><label>Сид карты</label><div class="row"><input type="text" id="seed" value="' + UI.esc(NEW.seed) + '" placeholder="случайный" inputmode="numeric" style="flex:1;min-width:0"><button class="sm" id="rndSeed">Случайный</button></div><div class="small muted note">Одинаковый сид — одинаковая карта. Пусто — случайная.</div></div></details>';
      sh.body.scrollTop = top;
      const opp = NEW.opponents + ' ' + (NEW.opponents === 1 ? 'противник' : 'противника');
      const themeName = NEW.theme === 'random' ? 'случайная тема' : H3.Mapgen.THEMES[NEW.theme].name.toLowerCase();
      sh.setFoot('<div class="msum small muted">' + UI.esc(S.SIZES[NEW.size].name.replace(/\s*\(.*\)/, '') + ' · ' + opp + ' · ' + S.DIFFICULTY[NEW.difficulty].name + ' · ' + themeName + ' · ' + f.name + ' · ' + hero.name) + '</div><button class="big primary" id="btnStart">Начать игру</button>');
      sh.body.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { H3.Audio.play('click'); const k = b.dataset.k; NEW[k] = k === 'opponents' ? +b.dataset.v : b.dataset.v; NEW.seed = sh.body.querySelector('#seed').value; render(); }; });
      sh.body.querySelector('.more').ontoggle = e => { NEW.more = e.target.open; }; // раскрытие переживает перерисовку
      sh.body.querySelector('#rndSeed').onclick = () => { NEW.seed = String(Math.floor(Math.random() * 1e9)); render(); };
      sh.foot.querySelector('#btnStart').onclick = () => { H3.Audio.unlock(); NEW.seed = sh.body.querySelector('#seed').value; const seed = NEW.seed ? (isNaN(+NEW.seed) ? U.hashStr(NEW.seed) : +NEW.seed) : Math.floor(Math.random() * 1e9); newGame({ size: NEW.size, opponents: NEW.opponents, difficulty: NEW.difficulty, theme: NEW.theme, startKit: NEW.startKit, faction: NEW.faction, hero: NEW.hero, seed, name: NEW.name }); };
    };
    render();
  }
  function help() {
    UI.modal({ title: 'Как играть', wide: true, html: '<div class="parch"><p><b>Цель:</b> захватить все города противников и уничтожить их героев. Потеря всех городов на 7 дней — поражение.</p>'
      + '<p><b>Карта.</b> Выберите героя и щёлкните по клетке — он пойдёт туда (на телефоне: первый тап показывает путь, второй — идёт). Зелёный путь — сегодня, жёлтый — завтра. Наведите курсор на объект, чтобы узнать, что это. Правый клик / долгое нажатие — подробности о стражах.</p>'
      + '<p><b>Ресурсы.</b> Захватывайте шахты (флаг ставится при входе), подбирайте ресурсы и сундуки. Золото — главное; редкие ресурсы нужны для гильдии магов и лучших существ.</p>'
      + '<p><b>Город.</b> Одна постройка в день. Сначала — Ратуша и жилища существ, затем Форт/Цитадель/Замок (прирост ×1.5/×2 в понедельник), гильдия магов. Нанимайте существ герою, стоящему в городе.</p>'
      + '<p><b>Бой.</b> Стеки ходят по скорости. Щёлкните по врагу — атака (рамка показывает, откуда бьём), по свободному гексу — движение. Стрелки стреляют, если рядом нет врага. «Ждать» откладывает ход, «Защита» даёт +20 % защиты. Герой колдует раз в раунд. Наведение на врага показывает урон и ответный удар.</p>'
      + '<p><b>Стражи.</b> Стек на карте охраняет соседние клетки. Подсказка говорит, насколько он слабее или сильнее вас. Слабые стражи могут присоединиться или разбежаться.</p>'
      + '<p><b>Клавиши:</b> E — конец хода, H — следующий герой, T — город, C — книга заклинаний, стрелки/WASD — камера, +/− — масштаб, Esc — закрыть окно, Пробел в бою — пропуск анимации.</p></div>' });
  }

  /* ---------- новая игра / старт ---------- */
  function newGame(opts) {
    let st;
    try { st = S.newGame(opts); } catch (e) { UI.alert('Ошибка', 'Не удалось создать карту: ' + UI.esc(e.message)); return; }
    start(st);
  }
  function resumeGame(st) {
    const requested = location.hash === '#neela-wisdom';
    const neela = requested && st.settings.campaign?.id === 'winter-bread' &&
      S.heroesOf(st, 0).find(hero => hero.tid === 'neela');
    if (neela) {
      neela.skills.wisdom = 3;
      const town = st.towns[neela.inTown];
      if (town && town.owner === neela.owner) S.learnTownSpells(st, neela, town);
    }
    start(st);
    if (neela) {
      history.replaceState(null, '', location.pathname + location.search);
      UI.toast('Нила получила экспертную мудрость.');
    } else if (requested) {
      UI.toast('Для этой ссылки загрузите партию «Хлеб до весны» с Нилой.', 'warn');
    }
  }
  function start(st) {
    stopMenuArt(); UI.$('#menu').innerHTML = '';   // живая сцена меню не нужна в партии: её слои — несколько МБ памяти
    G.state = st; G.selHero = null;
    // застава, до ключника которой не дойти, — тупик; такие превращаем в стражей (и в старых сейвах тоже)
    if (A.sanitizeGates(st)) AV.invalidate();
    AV.setState(st); showScreen('adv');
    const p = st.players[st.turn];
    const h = S.heroesOf(st, p.id)[0];
    if (h) { selectHero(h.id); if(st.day===1&&H3.CityLab&&H3.CityLab.active(st))AV.centerOn(...H3.CityLab.focus());else AV.centerOn(h.x, h.y); } else refresh(false);
    if (st.winner !== null) { gameOver(); return; }
    save('auto');
    let intro = null;
    if (st.day === 1) {
      const special = st.goals && (st.goals.win.length !== 1 || st.goals.win[0].type !== 'kill_all');
      if (special) intro = UI.alert('Задание', '<div class="parch">' + (st.settings.brief ? '<p>' + UI.esc(st.settings.brief) + '</p>' : '') + goalsHtml() + '</div>');
      else UI.toast('Партия началась. Удачи, ' + p.name + '!');
    }
    // сюжетные письма, отложенные в очереди (первый день или сейв посреди хода), и уровни от бонуса-опыта
    Promise.resolve(intro).then(() => { if (G.state === st) return storyTurn(); }).catch(e => console.error(e));
  }
  /** Сюжет кампании в начале хода человека: письма из state.storyQueue, затем несостоявшиеся уровни героев. */
  async function storyTurn() {
    const st = G.state; if (!st || st.winner !== null) return;
    if (H3.CampView && st.storyQueue && st.storyQueue.length) { await H3.CampView.showQueue(st); refresh(false); }
    const me = st.players.find(x => !x.isAI); if (!me || G.state !== st) return;
    for (const h of S.heroesOf(st, me.id)) if (R.pendingLevels(h) > 0 && !h.dead) await levelUps(h);
  }

  /* ---------- движение и взаимодействие ---------- */
  async function moveAlong(hero, annotatedPath) {
    if (G.busy || !hero || hero.owner !== G.state.turn) return;
    const st = G.state;
    const path = annotatedPath.map(s => [s.x, s.y]);
    if (!path.length) return;
    G.busy = true; AV.V.busy = true;
    try {
      const origin = [hero.x, hero.y];
      if (path[0][0] < hero.x) hero.facing = 'l'; else if (path[0][0] > hero.x) hero.facing = 'r';
      const r = A.moveHero(st, hero, path);
      if (r.steps.length) { AV.V.anim = null; const a = { hero, steps: r.steps, i: 0, t: 0, dur: H3.RiderLab ? H3.RiderLab.moveDuration(st,AV.V.layer,hero,settings().animSpeed) : settings().animSpeed === 0 ? 0 : settings().animSpeed === 2 ? 45 : 90, origin, resolve: null }; await new Promise(res => { a.resolve = res; if (a.dur === 0) { res(); return; } AV.V.anim = a; }); }
      if(H3.RiderLab&&H3.RiderLab.enabled(st,AV.V.layer))H3.RiderLab.remember(hero,origin,r.steps);
      hero.facing = r.steps.length ? (r.steps[r.steps.length - 1][0] < origin[0] ? 'l' : r.steps[r.steps.length - 1][0] > origin[0] ? 'r' : hero.facing) : hero.facing;
      AV.invalidate(); refresh(false);
      if (r.stop) await handleStop(hero, r.stop);
    } catch (e) { console.error(e); UI.toast('Ошибка: ' + e.message, 'warn'); }
    G.busy = false; AV.V.busy = false;
    AV.invalidate(); refresh(false);
    checkEnd();
  }
  async function handleStop(hero, stop) {
    const st = G.state;
    if (stop.kind === 'nomove') { UI.toast('Очки движения закончились', 'warn'); return; }
    if (stop.kind === 'town') {
      if (stop.town.owner === hero.owner) {
        // подарок особой постройки за первый визит показываем до окна города
        const g = st.lastGift; st.lastGift = null;
        if (g) { H3.Audio.play('levelup'); await UI.alert(g.name, '<p>' + UI.esc(g.text) + '</p>'); }
        if(H3.CityLab&&H3.CityLab.exterior(st)){AV.V.path=null;AV.V.pending=null;}
        await openTown(stop.town);
      }
      return;
    }
    if (stop.kind === 'hero') { await HV.open(hero, stop.hero); return; }
    if (stop.kind === 'enemyHero') {
      const e = stop.hero; const tw = A.townOfHero(st, e);
      const ok = await UI.confirm('Атаковать героя', '<b>' + UI.esc(e.name) + '</b> (' + UI.esc(st.players[e.owner].name) + ', ' + e.level + ' ур.)<br>Сила армии врага: ' + U.fmt(R.armyPower(e.army, e)) + ', ваша: ' + U.fmt(R.armyPower(hero.army, hero)) + '<br>Напасть?', 'В бой', 'Отступить');
      if (ok) await fight(hero, tw ? { town: tw } : { hero: e });
      return;
    }
    if (stop.kind === 'siege') {
      const tw = stop.town; const dh = tw.visiting ? st.heroes[tw.visiting] : null;
      const garr = dh ? dh.army : tw.garrison;
      if (R.armyEmpty(garr)) { A.captureTown(st, tw, hero.owner, hero); H3.Audio.play('flag'); UI.toast('Город ' + tw.name + ' захвачен без боя!', '', 'town_' + tw.faction); AV.invalidate(); refresh(false); await openTown(tw); return; }
      const ok = await UI.confirm('Осада города', '<b>' + UI.esc(tw.name) + '</b> (' + UI.esc(tw.owner >= 0 ? st.players[tw.owner].name : 'нейтральный') + ')' + (dh ? '<br>Защищает герой ' + UI.esc(dh.name) : '') + '<br>Укрепления: ' + (['нет', 'Форт (стены)', 'Цитадель (стены, ров, башня)', 'Замок (стены, ров, 3 башни)'][R.fortLevel(tw)]) + '<br>Сила гарнизона: ' + U.fmt(R.armyPower(garr, dh)) + ', ваша: ' + U.fmt(R.armyPower(hero.army, hero)) + '<br>Штурмовать?', 'Штурм', 'Отступить', 'town_' + tw.faction);
      if (ok) await fight(hero, { town: tw });
      return;
    }
    if (stop.kind === 'monster') {
      const m = stop.obj; const c = C.get(m.cid);
      const ap = A.approachMonster(st, hero, m);
      const cnt = R.skillLvl(hero, 'scouting') ? m.n : UI.countWord(m.n).toLowerCase();
      const strength = ap.k >= 3 ? 'гораздо слабее вас' : ap.k >= 1.5 ? 'слабее вас' : ap.k >= 0.8 ? 'примерно равны вам' : ap.k >= 0.4 ? 'сильнее вас' : 'гораздо сильнее вас';
      const card = UI.creatureCard(c, '<div class="small">На пути: <b>' + cnt + '</b> — ' + strength + '.</div>');
      if (ap.outcome === 'join') {
        const ch = await UI.choose(c.name, card + '<p>' + UI.esc(c.name) + ' восхищены вашей силой и хотят присоединиться!</p>', [{ id: 'join', label: 'Принять в армию' }, { id: 'fight', label: 'Напасть' }, { id: 'no', label: 'Уйти' }]);
        if (ch === 'join') { A.joinMonster(st, hero, m, 0); H3.Audio.play('flag'); UI.toast(c.name + ' ×' + m.n + ' присоединились', '', c.id); }
        else if (ch === 'fight') await fight(hero, { monster: m, pending: stop.pending });
      } else if (ap.outcome === 'pay') {
        const p = st.players[hero.owner];
        const ch = await UI.choose(c.name, card + '<p>' + UI.esc(c.name) + ' готовы присоединиться за <b>' + U.fmt(ap.cost) + '</b> золота (у вас ' + U.fmt(p.res.gold) + ').</p>', [{ id: 'pay', label: 'Заплатить', disabled: p.res.gold < ap.cost }, { id: 'fight', label: 'Напасть' }, { id: 'no', label: 'Уйти' }]);
        if (ch === 'pay') { A.joinMonster(st, hero, m, ap.cost); H3.Audio.play('coin'); UI.toast(c.name + ' ×' + m.n + ' наняты', '', c.id); }
        else if (ch === 'fight') await fight(hero, { monster: m, pending: stop.pending });
      } else if (ap.outcome === 'flee') {
        const ch = await UI.choose(c.name, card + '<p>' + UI.esc(c.name) + ' в ужасе бегут при вашем приближении.</p>', [{ id: 'let', label: 'Отпустить' }, { id: 'fight', label: 'Догнать и напасть' }]);
        if (ch === 'let') { A.removeObject(st, m); UI.toast(c.name + ' разбежались'); }
        else if (ch === 'fight') await fight(hero, { monster: m, pending: stop.pending });
      } else {
        const ch = await UI.choose(c.name, card + '<p>' + UI.esc(c.name) + ' преграждают путь и готовы к бою.</p>', [{ id: 'fight', label: 'В бой!' }, { id: 'no', label: 'Отступить' }]);
        if (ch === 'fight') await fight(hero, { monster: m, pending: stop.pending });
      }
      return;
    }
    if (stop.kind === 'object') await visitObject(hero, stop.obj);
  }
  async function visitObject(hero, obj) {
    const st = G.state;
    const t = O.get(obj.type);
    if (t.bank && obj.guards && obj.guards.length) {
      const g = obj.guards.map(x => C.get(x.cid).name + ' ×' + x.n).join(', ');
      const ok = await UI.confirm(t.name, t.desc + '<br>Внутри: ' + UI.esc(g) + '.<br>Напасть?', 'В бой', 'Уйти', t.sprite);
      if (ok) await fight(hero, { bank: obj });
      return;
    }
    if (obj.type === 'trading_post') { const box = UI.el('div'); TV.marketUI(box, st.players[hero.owner], Math.max(1, S.townsOf(st, hero.owner).filter(x => x.buildings.market).length)); await UI.modal({ title: 'Торговый пост', html: box, buttons: [{ label: 'Закрыть', cls: 'primary' }] }); return; }
    if (obj.type === 'hill_fort') { await hillFort(hero); return; }
    if (obj.type === 'tavern') { await mapTavern(hero, obj); return; }
    const v = A.visit(st, hero, obj);
    if (!v) return;
    AV.invalidate();
    if (v.moved) { syncLayer(); H3.Audio.play('step'); }   // врата: герой ушёл на другой слой
    if (v.levelUps) H3.Audio.play('levelup');
    if (v.kind === 'dwelling') {
      const c = C.get(obj.cid);
      if (obj.avail > 0) {
        const p = st.players[hero.owner];
        let max = obj.avail; for (const r of U.RES) if (c.cost[r]) max = Math.min(max, Math.floor(p.res[r] / c.cost[r]));
        if (max <= 0) { await UI.alert(v.title, v.text + '<br><span class="red">Не хватает ресурсов.</span>', c.id); return; }
        const n = await UI.askNumber(v.title, UI.creatureCard(c) + '<p>Доступно: ' + obj.avail + '</p>', max, max, c.cost, p.res);
        if (n) { const r = A.recruitFromDwelling(st, hero, obj, n); if (r.ok) { H3.Audio.play('coin'); UI.toast('Нанято: ' + c.name + ' ×' + r.n, '', c.id); } else UI.toast(r.reason, 'warn'); }
      } else await UI.alert(v.title, v.text, c.id);
      refresh(false); return;
    }
    if (v.toast) { UI.toast(v.text, '', v.icon); if (obj.type === 'resource' || obj.type === 'campfire') H3.Audio.play('coin'); if (obj.type === 'mine') H3.Audio.play('flag'); }
    else if (v.choices) {
      const ch = await UI.choose(v.title, v.text, v.choices, v.icon);
      if (ch && ch !== 'no') { const r = A.resolve(st, hero, obj, ch); if (r && r.text) UI.toast(r.text); if (r && r.levelUps) { H3.Audio.play('levelup'); await levelUps(hero); } }
    } else { await UI.alert(v.title, v.text, v.icon); if (obj.type === 'artifact' || obj.type === 'chest') H3.Audio.play('coin'); }
    if (v.levelUps) await levelUps(hero);
    refresh(false);
  }
  async function hillFort(hero) {
    const st = G.state, p = st.players[hero.owner];
    const items = [];
    hero.army.forEach((s, i) => { if (!s || s.n <= 0) return; const c = C.get(s.cid); if (c.upgTo && !c.upg && c.tier <= 4) items.push({ i, s, c }); });
    if (!items.length) { await UI.alert('Холмфорт', 'Здесь улучшают существ 1–4 уровня, но в вашей армии некого улучшать.', 'hill_fort'); return; }
    const wrap = UI.el('div');
    for (const it of items) {
      const uc = C.get(it.c.upgTo); const cost = it.c.tier === 1 ? {} : R.upgradeStackCost(it.c.id, it.s.n);
      const d = UI.el('div', 'dwell'); d.innerHTML = UI.icon(it.c.id, 2, 'cr') + '<div class="grow"><b class="w">' + UI.esc(it.c.name) + ' ×' + it.s.n + '</b> → ' + UI.esc(uc.name) + '<br>' + (it.c.tier === 1 ? '<span class="green">бесплатно</span>' : UI.costHtml(cost, p.res)) + '</div>';
      const b = UI.el('button', 'sm', 'Улучшить'); b.disabled = !U.canAfford(p.res, cost);
      b.onclick = () => { U.pay(p.res, cost); it.s.cid = it.c.upgTo; H3.Audio.play('coin'); b.disabled = true; b.textContent = 'Готово'; refresh(false); };
      d.appendChild(b); wrap.appendChild(d);
    }
    await UI.modal({ title: 'Холмфорт', html: wrap, buttons: [{ label: 'Закрыть', cls: 'primary' }] });
  }
  async function mapTavern(hero, obj) {
    const st = G.state, p = st.players[hero.owner];
    if (!obj.tavern || !obj.tavern.length) obj.tavern = R.tavernCandidates(st, { faction: hero.faction }, 2);
    const wrap = UI.el('div');
    wrap.innerHTML = '<div class="small muted">Найм героя стоит ' + R.HERO_COST + ' золота. Новый герой появится рядом с таверной.</div>';
    for (const tid of obj.tavern) {
      const tpl = HE.get(tid), cl = HE.getClass(tpl.cls);
      const d = UI.el('div', 'dwell'); d.innerHTML = UI.icon('portrait_' + tpl.cls + '_' + tpl.portrait, 2, 'cr') + '<div class="grow"><b class="w">' + UI.esc(tpl.name) + '</b> — ' + UI.esc(cl.name) + '<br><span class="small">' + UI.esc(HE.specText(tpl)) + '</span></div>';
      const b = UI.el('button', 'sm', 'Нанять'); b.disabled = p.res.gold < R.HERO_COST || p.heroes.length >= 8;
      b.onclick = () => {
        // ищем свободную клетку рядом
        let pos = null; for (let dy = -1; dy <= 1 && !pos; dy++) for (let dx = -1; dx <= 1; dx++) { const x = obj.x + dx, y = obj.y + dy; if ((dx || dy) && S.inMap(st, x, y, obj.z) && !S.isBlocked(st, x, y, obj.z) && !S.heroAt(st, x, y, obj.z) && !S.monstersNear(st, x, y, obj.z).length) { pos = [x, y]; break; } }
        if (!pos) { UI.toast('Нет места рядом с таверной', 'warn'); return; }
        p.res.gold -= R.HERO_COST; const h = R.makeHero(st, tid, p.id, pos[0], pos[1], false); p.heroes.push(h.id); obj.tavern = obj.tavern.filter(x => x !== tid);
        S.computeVisibility(st, p.id); H3.Audio.play('coin'); UI.toast('Нанят герой ' + h.name); UI.closeTop(); selectHero(h.id); refresh(true);
      };
      d.appendChild(b); wrap.appendChild(d);
    }
    await UI.modal({ title: 'Таверна', html: wrap, buttons: [{ label: 'Закрыть', cls: 'primary' }] });
  }

  /* ---------- бои ---------- */
  async function fight(hero, target) {
    const st = G.state;
    const b = A.startBattle(st, hero, target);
    if (!b) { if (target.town) { A.captureTown(st, target.town, hero.owner, hero); UI.toast('Город захвачен!'); } refresh(true); return; }
    const humanSides = [];
    b.sides.forEach((s, i) => { if (s.player >= 0 && !st.players[s.player].isAI) humanSides.push(i); });
    if (settings().quickBattle && humanSides.length === 1) { H3.BattleAI.auto(b, settings().aiSmart); }
    else await BV.run(b, { human: humanSides });
    const sum = A.endBattle(st);
    showScreen('adv'); AV.invalidate(); refresh(false);
    await battleResult(sum, hero);
    if (sum && sum.attWon && target.town && !hero.dead) { await openTown(target.town); }
    checkEnd();
  }
  async function battleResult(sum, myHero) {
    if (!sum) return;
    const st = G.state;
    // «я» — всегда человек, а не игрок текущего хода: когда ИИ нападает в свой ход, st.turn — это он,
    // и без этого его победа показывалась как наша, а его герою предлагали выбрать навык
    const me = st.players.find(p => !p.isAI) || st.players[st.turn];
    const iAmAtt = sum.ctx.heroId && st.heroes[sum.ctx.heroId] && st.heroes[sum.ctx.heroId].owner === me.id;
    const won = iAmAtt ? sum.attWon : !sum.attWon;
    H3.Audio.play(won ? 'win' : 'lose');
    const r = sum.res;
    const side = (i, title) => '<div><b class="w">' + UI.esc(title) + '</b><br>' + (r.sides[i].losses.length ? r.sides[i].losses.map(l => UI.icon(l.cid, 1) + ' ' + UI.esc(C.get(l.cid).name) + ' ×' + l.n).join('<br>') : '<span class="muted">без потерь</span>') + '</div>';
    let html = '<div class="row top" style="gap:24px">' + side(0, 'Потери: ' + r.sides[0].name) + side(1, 'Потери: ' + r.sides[1].name) + '</div>';
    if (sum.winner && sum.xp) html += '<p style="margin-top:8px">' + UI.esc(sum.winner.name) + ' получает <b>' + U.fmt(sum.xp) + '</b> опыта' + (sum.levelUps ? ' и новый уровень!' : '.') + '</p>';
    if (sum.raised) html += '<p>Некромантия: поднято скелетов — ' + sum.raised + '.</p>';
    if (sum.loot.length) html += '<p>Трофеи: ' + sum.loot.map(id => UI.icon('art_' + id, 1) + ' ' + UI.esc(AR.get(id).name)).join(', ') + '</p>';
    if (sum.text.length) html += '<p>' + sum.text.map(UI.esc).join('. ') + '</p>';
    if (r.reason === 'retreat') html += '<p class="muted">Герой отступил и вернётся в таверну.</p>';
    if (r.reason === 'surrender') html += '<p class="muted">Герой сдался, армия сохранена; он вернётся в таверну.</p>';
    if (r.reason === 'timeout') html += '<p class="muted">Бой затянулся: атакующий отступает.</p>';
    await UI.modal({ title: won ? 'Победа!' : 'Поражение', html });
    const hero = sum.winner;
    if (hero && !hero.dead && hero.owner === me.id) await levelUps(hero);
    if (myHero && myHero.dead && G.selHero === myHero.id) { G.selHero = null; const h = S.heroesOf(st, me.id)[0]; if (h) selectHero(h.id); }
  }
  async function levelUps(hero) {
    const st = G.state;
    while (R.pendingLevels(hero) > 0 && !hero.dead) {
      const opt = R.levelUpOptions(hero, st._rng.misc);
      const priName = { att: 'Атака', def: 'Защита', pow: 'Сила магии', kno: 'Знание' }[opt.pri];
      H3.Audio.play('levelup');
      let choice = null;
      // картина уровня: портрет в сиянии, навыки карточками (выбор тот же: тап — навык, мимо окна — первый)
      const id = await UI.levelUp(hero, { level: hero.level + 1, pri: opt.pri, priName, choices: opt.choices });
      if (opt.choices.length) choice = opt.choices.find(c => c.id === id) || opt.choices[0];
      R.applyLevelUp(hero, opt.pri, choice);
      UI.flashHero(hero);
      refresh(false);
    }
  }

  /* ---------- экраны города и героя ---------- */
  async function openTown(town, tab) { if (town.owner !== G.state.turn) return; await TV.open(town, tab); AV.invalidate(); refresh(false); }
  async function openHero(hero) { await HV.open(hero); refresh(false); }
  /** Встреча двух своих героев: обмен армией и артефактами. */
  async function meetHero(a, b) { await HV.open(a, b); refresh(false); }
  function openSpellbook() { const h = selected(); if (!h) { UI.toast('Выберите героя'); return; } HV.spellbook(h); }

  /* ---------- конец хода, ИИ ---------- */
  async function endTurn() {
    if (G.busy || !G.state) return;
    const st = G.state; const me = st.players[st.turn];
    if (settings().confirmEndTurn) {
      const idle = S.heroesOf(st, me.id).filter(h => h.move >= R.heroMaxMove(h) * 0.5);
      if (idle.length) { const ok = await UI.confirm('Конец хода', 'У героев ещё есть очки движения: ' + idle.map(h => UI.esc(h.name)).join(', ') + '.<br>Завершить ход?', 'Завершить', 'Отмена'); if (!ok) return; }
    }
    G.busy = true; AV.V.busy = true;
    const ov = UI.$('#advOverlay');
    try {
      H3.Audio.play('turn');
      A.endPlayerTurn(st);
      while (st.players[st.turn].isAI && st.winner === null) {
        const p = st.players[st.turn];
        ov.textContent = 'Ход: ' + p.name + '…'; ov.classList.remove('hidden');
        await new Promise(r => setTimeout(r, 30));
        try { await H3.AI.playTurn(st, p.id, { battle: b => defendBattle(b), afterBattle: sum => defendResult(sum) }); } catch (e) { console.error('AI error', e); }
        A.endPlayerTurn(st);
      }
    } finally { ov.classList.add('hidden'); G.busy = false; AV.V.busy = false; }
    const day = st.day;
    showScreen('adv'); AV.invalidate(); refresh(false);
    const monday = S.dayOfWeek(day) === 1;
    if (monday) H3.Audio.play('week');
    else UI.toast(S.dateStr(day), '', 'ic_day');
    const p = st.players[st.turn];
    const hs = S.heroesOf(st, p.id);
    if (hs.length && !(selected() && !selected().dead)) selectHero(hs[0].id);
    if (selected()) AV.centerOn(selected().x, selected().y);
    save('auto');
    // открытка недели (в первый день месяца — парадная): что за неделя и что она меняет
    if (monday && st.winner === null) {
      const me = st.players.find(x => !x.isAI) || p, h = selected() || S.heroesOf(st, me.id)[0];
      try { await UI.weekCard({ day, week: st.week, faction: me.faction, heroCls: h ? h.cls : null, color: me.color }); } catch (e) { console.error(e); }
    }
    try { await storyTurn(); } catch (e) { console.error(e); }   // сюжетные события дня — письмами после открытки недели
    checkEnd();
  }
  async function defendBattle(b) {
    const humanSides = []; b.sides.forEach((s, i) => { if (s.player >= 0 && !G.state.players[s.player].isAI) humanSides.push(i); });
    UI.$('#advOverlay').classList.add('hidden');
    UI.toast('На вас напали!', 'warn');
    await BV.run(b, { human: humanSides });
    showScreen('adv');
  }
  async function defendResult(sum) { if (!sum) return; const me = G.state.players.find(p => !p.isAI); const involved = sum.res.sides.some(s => s.player === me.id); if (involved) { showScreen('adv'); AV.invalidate(); refresh(false); await battleResult(sum, null); } }
  function checkEnd() {
    const st = G.state; if (!st || st.winner === null) return;
    gameOver();
  }
  async function gameOver() {
    const st = G.state; const won = st.winner === 0;
    H3.Audio.play(won ? 'win' : 'lose');
    const d = st.day - 1;
    const reason = st.endReason ? '<p><b>' + UI.esc(st.endReason) + '</b></p>' : '';
    const html = '<div class="parch">' + reason + '<p>' + (won ? 'Цель достигнута. Эрафия ваша!' : 'Сценарий проигран. Эрафия досталась ' + UI.esc((st.players[st.winner] || { name: 'врагу' }).name) + '.') + '</p>'
      + '<table class="t"><tr><td>Дней</td><td class="num">' + d + '</td></tr><tr><td>Боёв</td><td class="num">' + st.stats.battles + '</td></tr><tr><td>Побед</td><td class="num">' + st.stats.won + '</td></tr><tr><td>Убито врагов</td><td class="num">' + st.stats.killed + '</td></tr><tr><td>Потеряно существ</td><td class="num">' + st.stats.lost + '</td></tr><tr><td>Городов</td><td class="num">' + st.players[0].towns.length + '</td></tr></table></div>';
    const camp = won ? finishScenario(st) : null;
    let extra = html;
    if (camp) {
      // реплики героев после победы; после последнего сценария — эпилог кампании
      const done = camp.camp.scenarios.find(x => x.id === st.settings.campaign.scenario);
      if (H3.CampView) extra = H3.CampView.outroHtml(camp.camp, done, !camp.next) + extra;
      extra += '<div class="parch"><p><b>Сценарий пройден.</b>' + (camp.hero && camp.next ? ' ' + UI.esc(camp.hero.name) + ' (' + camp.hero.level + ' ур.) переходит в следующий сценарий вместе с армией и артефактами.' : '') + '</p>'
        + (camp.next ? '<p>Дальше: <b>' + UI.esc(camp.next.name) + '</b> — ' + UI.esc(camp.next.brief) + '</p><p class="small">Переходит: ' + UI.esc(H3.Campaign.carryText(camp.next)) + '.</p>' : '<p>Кампания <b>«' + UI.esc(camp.camp.name) + '»</b> пройдена целиком. Поздравляем!</p>') + '</div>';
    }
    const buttons = camp && camp.next ? [{ value: 'next', label: 'Следующий сценарий', cls: 'primary' }, { value: 'menu', label: 'В меню' }]
      : [{ value: 'menu', label: 'В меню', cls: 'primary' }];
    // картина финала: то же небо, тот же город — только исход другой
    const box = UI.el('div', 'col');
    const art = UI.el('canvas', H3.Scenes ? 'finale' : 'px finale'); box.appendChild(art);
    const body = UI.el('div', ''); body.innerHTML = extra; box.appendChild(body);
    const me = st.players[0];
    const lead = S.heroesOf(st, 0).sort((a, b) => b.level - a.level)[0];   // на картине — сильнейший свой герой (или герой фракции)
    const ch = await UI.modal({ title: won ? 'Победа!' : 'Поражение', html: box, buttons, closable: false,
      onOpen: () => { try { (H3.Scenes ? H3.Scenes.finale : H3.Art.finale)(art, { won, faction: me.faction, color: me.color, seed: st.seed, heroCls: lead ? lead.cls : null }); } catch (e) { console.error(e); art.remove(); } } });
    try { localStorage.removeItem(SAVE_KEY + 'auto'); } catch (e) { /* ignore */ }
    G.state = null;
    if (ch === 'next' && camp && camp.next) { startScenario(camp.camp.id, camp.next.id); return; }
    menu();
  }

  /* ---------- сохранения ---------- */
  function save(slot) {
    if (!G.state) return false;
    try { G.state.selHero = G.selHero; localStorage.setItem(SAVE_KEY + slot, S.serialize(G.state)); return true; } catch (e) { UI.toast('Не удалось сохранить: ' + e.message, 'warn'); return false; }
  }
  function load(slot, probe) {
    try { const s = localStorage.getItem(SAVE_KEY + slot); if (!s) return null; if (probe) return true; const st = S.deserialize(s); G.selHero = st.selHero !== undefined ? st.selHero : null; return st; }
    catch (e) {
      if (!probe) { // битое или несовместимое сохранение убираем, чтобы кнопка не обманывала
        try { localStorage.removeItem(SAVE_KEY + slot); } catch (x) { /* ignore */ }
        UI.alert('Сохранение не открылось', 'Это сохранение сделано другой версией игры и больше не читается, поэтому оно удалено. Начните новую игру — новые сохранения будут работать.').then(() => { if (!G.state) menu(); });
      }
      return null;
    }
  }
  function slotInfo(slot) { try { const s = localStorage.getItem(SAVE_KEY + slot); if (!s) return null; const m = /"day":(\d+)/.exec(s); const f = /"faction":"(\w+)"/.exec(s); return { day: m ? +m[1] : '?', faction: f ? f[1] : '' }; } catch (e) { return null; } }
  function saveDialog() {
    const rows = [1, 2, 3].map(i => { const inf = slotInfo(i); return { id: String(i), label: 'Слот ' + i, desc: inf ? S.dateStr(inf.day) + (inf.faction ? ', ' + F.get(inf.faction).name : '') : 'пусто' }; });
    UI.choose('Сохранить', 'Выберите слот:', rows).then(id => { if (id && save(id)) UI.toast('Сохранено в слот ' + id); });
  }
  function loadDialog() {
    const rows = ['auto', 1, 2, 3].map(i => { const inf = slotInfo(i); return { id: String(i), label: i === 'auto' ? 'Автосохранение' : 'Слот ' + i, desc: inf ? S.dateStr(inf.day) + (inf.faction ? ', ' + F.get(inf.faction).name : '') : 'пусто', disabled: !inf }; });
    if (rows.every(r => r.disabled)) { UI.alert('Загрузить', 'Сохранений пока нет. Партия сохраняется сама при выходе в меню и при сворачивании игры; вручную — через меню в партии.'); return; }
    UI.choose('Загрузить', 'Выберите сохранение:', rows).then(id => { if (!id) return; const st = load(id); if (st) resumeGame(st); });
  }
  function exportDialog() {
    if (!G.state) return;
    const s = btoa(unescape(encodeURIComponent(S.serialize(G.state))));
    UI.modal({ title: 'Экспорт партии', html: '<p class="small muted">Скопируйте текст и сохраните его; его можно вставить в «Импорт» на другом устройстве.</p><textarea style="width:100%;height:120px;font-size:10px">' + s + '</textarea>' });
  }
  function importDialog() {
    const ta = UI.el('textarea'); ta.style.cssText = 'width:100%;height:120px;font-size:10px';
    const wrap = UI.el('div', '', '<p class="small muted">Вставьте текст сохранения:</p>'); wrap.appendChild(ta);
    UI.modal({ title: 'Импорт партии', html: wrap, buttons: [{ label: 'Загрузить', cls: 'primary', value: true }, { label: 'Отмена', value: false }] }).then(v => { if (!v) return; try { const st = S.deserialize(decodeURIComponent(escape(atob(ta.value.trim())))); start(st); } catch (e) { UI.toast('Не удалось прочитать сохранение', 'warn'); } });
  }
  /** Условия победы и поражения текущего сценария. */
  function goalsHtml() {
    const st = G.state; if (!st) return '';
    const list = A.goalList(st, 0);
    if (!list.length) return '';
    return '<h4>' + (st.goals?.requireAll ? 'Для победы нужны все цели' : 'Цели') + '</h4><div class="small">' + list.map(g =>
      '<div>' + (g.lose ? '☠ ' : g.done ? '✔ ' : '□ ') + '<span class="' + (g.done ? (g.lose ? 'red' : 'green') : 'muted') + '">' + UI.esc(g.text) + '</span></div>').join('') + '</div>';
  }
  function openMenu() {
    const st = settings();
    const html = UI.el('div', 'col');
    const markers = AV.deliveryMarkers(G.state);
    const castles = AV.castleTargets(G.state);
    html.innerHTML = '<div class="row wrap"><button id="mSave">Сохранить</button><button id="mLoad">Загрузить</button><button id="mExp">Экспорт</button><button id="mImp">Импорт</button></div>'
      + (castles.length === 1 ? '<button data-castle="0">Показать последний замок · ' + UI.esc(castles[0].name) + '</button>'
        : castles.length ? '<details><summary>Найти замок (' + castles.length + ')</summary><div class="row wrap">' + castles.map((t, i) =>
          '<button data-castle="' + i + '">' + UI.esc(AV.castleLabel(t)) + '</button>').join('') + '</div></details>' : '')
      + '<h4>Настройки</h4>' + settingsHtml()
      + '<div class="row wrap" style="margin-top:8px"><button id="mHelp">Как играть</button><button id="mQuit" class="danger">Выйти в меню</button></div>'
      + goalsHtml()
      + markers.map(({ point, label }, i) => '<button data-objective="' + i + '">' + UI.esc(label) + ' · ' + (point.z ? 'подземелье' : 'поверхность') + '</button>').join(' ')
      + '<div class="small muted">Сид карты: ' + (G.state ? G.state.seed : '') + '</div>';
    UI.modal({ title: 'Меню', html, buttons: [{ label: 'Закрыть', cls: 'primary' }], onOpen: (box, close) => {
      box.querySelectorAll('[data-castle]').forEach(button => {
        button.onclick = () => { close(); AV.focusCastle(castles[Number(button.dataset.castle)]); };
      });
      box.querySelectorAll('[data-objective]').forEach(button => {
        button.onclick = () => {
          const { point } = markers[Number(button.dataset.objective)];
          close(); AV.setLayer(point.z || 0); AV.centerOn(point.x, point.y); AV.renderSidebar();
        };
      });
      box.querySelector('#mSave').onclick = () => { close(); saveDialog(); };
      box.querySelector('#mLoad').onclick = () => { close(); loadDialog(); };
      box.querySelector('#mExp').onclick = () => { close(); exportDialog(); };
      box.querySelector('#mImp').onclick = () => { close(); importDialog(); };
      box.querySelector('#mHelp').onclick = () => { close(); help(); };
      box.querySelector('#mQuit').onclick = async () => { close(); if (await UI.confirm('Выход', 'Выйти в главное меню? Партия автосохранена.')) { save('auto'); G.state = null; menu(); } };
      bindSettings(box);
    } });
  }

  /* ---------- клавиши ---------- */
  function keys(e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { UI.closeTop(); return; }
    if (G.screen === 'battle') { if (e.key === ' ') { BV.V.skip = true; setTimeout(() => { BV.V.skip = false; }, 80); e.preventDefault(); } return; }
    if (G.screen !== 'adv' || !G.state || UI.stackDepth()) return;
    const k = e.key.toLowerCase();
    const cam = AV.V.cam; const step = 64 / cam.z;
    if (k === 'arrowleft' || k === 'a') { cam.x -= step; AV.V.dirty = true; }
    else if (k === 'arrowright' || k === 'd') { cam.x += step; AV.V.dirty = true; }
    else if (k === 'arrowup' || k === 'w') { cam.y -= step; AV.V.dirty = true; }
    else if (k === 'arrowdown' || k === 's') { cam.y += step; AV.V.dirty = true; }
    else if (k === 'e' || k === 'enter') endTurn();
    else if (k === 'h') nextHero();
    else if (k === 'k') H3.Kingdom.open();
    else if (k === 't') { const h = selected(); const t = (h && A.townOfHero(G.state, h)) || S.townsOf(G.state, G.state.turn)[0]; if (t) openTown(t); }
    else if (k === 'c') openSpellbook();
    else if (k === 'm') AV.toggleMini();
    else if (k === '+' || k === '=') { const c = UI.$('#mapCanvas'); AV.V.cam.z = Math.min(3, AV.V.cam.z + 0.5); AV.resize(); }
    else if (k === '-') { AV.V.cam.z = Math.max(1, AV.V.cam.z - 0.5); AV.resize(); }
    else return;
    if (k.startsWith('arrow')) e.preventDefault();
    AV.clampCam();
  }

  /* ---------- запуск ---------- */
  function boot() {
    Sp.setDetail(settings().detailSprites !== false);
    H3.Anim.setParts(settings().livingSprites !== false);
    // рисованная графика (по умолчанию включена): ссылка ?vec=0 / ?vec=1 переключает и запоминает выбор
    const vq = /[?&]vec=([01])\b/.exec(location.search);
    if (vq) { settings().vecArt = vq[1] === '1'; saveSettings(); }
    // пиксельные файлы при выключенной подключает index.html (Sprites.wantPixel); не дошли (офлайн, нет в кеше) — остаёмся на рисованной
    if (H3.Vec) H3.Vec.setOn(settings().vecArt !== false || !Sp.pixelReady());
    AV.init(); BV.init();
    window.addEventListener('keydown', keys);
    window.addEventListener('error', e => { console.error(e.error || e.message); try { UI.toast('Ошибка: ' + (e.message || 'см. консоль'), 'warn'); } catch (x) { /* ignore */ } });
    window.addEventListener('unhandledrejection', e => { console.error(e.reason); try { UI.toast('Ошибка: ' + ((e.reason && e.reason.message) || e.reason), 'warn'); } catch (x) { /* ignore */ } G.busy = false; if (AV.V) AV.V.busy = false; });
    document.addEventListener('pointerdown', () => H3.Audio.unlock(), { once: true });
    // телефон: вкладку свернули или закрыли — сохраняемся, пока партия не в бою
    const onHide = () => { if (G.state && G.screen === 'adv' && !G.busy && G.state.winner === null) { try { save('auto'); } catch (e) { /* ignore */ } } };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') onHide(); });
    window.addEventListener('pagehide', onHide);
    menu();
    const q = new URLSearchParams(location.search);
    if (q.get('city') === '1') { playCustom(H3.CityLab.makeMap()); return; }
    if (q.get('grove') === '1') { playCustom(H3.GroveLab.makeMap()); return; }
    if (q.get('relief') === '1') { playCustom(H3.ReliefLab.makeMap()); return; }
    if (q.get('terrain') === '1') { playCustom(H3.TerrainLab.makeMap()); return; }
    if (q.get('pilot') === '1') { playCustom(H3.DreadnoughtPilot.makeMap()); return; }
    if (q.get('autostart') && (!PAUSED || devMode())) newGame({ size: q.get('size') || 'S', opponents: +(q.get('opp') || 1), difficulty: q.get('diff') || 'normal', faction: q.get('faction') || 'castle', hero: null, seed: +(q.get('seed') || 1), name: 'Игрок' });
  }

  /** Герой мог сменить слой (врата) — подстроить вид. */
  function syncLayer() { const h = selected(); if (h) { AV.setLayer(h.z || 0); AV.centerOn(h.x, h.y); } }

  H3.Game = { syncLayer, boot, playCustom, mapsForm, settings, saveSettings, showScreen, selected, selectHero, nextHero, refresh, newGame, start, moveAlong, handleStop, fight, levelUps, openTown, openHero, meetHero, openSpellbook, endTurn, openMenu, save, load, menu, help, get state() { return G.state; }, G };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
