/* ============================================================================
   view/adventure.js — карта приключений: рендер (canvas), камера, ввод,
   предпросмотр пути, анимация движения, миникарта, боковая панель.
   Действия делегируются H3.Game (main.js).
   ========================================================================== */
(function (root) {
  'use strict';
  const H3 = root.H3 || (root.H3 = {});
  const U = H3.U, R = H3.Rules, S = H3.State, C = H3.Creatures, O = H3.Objects, Sp = H3.Sprites, An = H3.Anim, T = H3.Terrain, UI = H3.UI, PF = H3.Pathfind, F = H3.Factions, AR = H3.Artifacts;
  const TILE = 32;

  const V = {
    canvas: null, ctx: null, mini: null, state: null, mapCanvas: [null, null], miniCanvas: null, layer: 0,
    cam: { x: 0, y: 0, z: 1.5 }, dirty: true, hover: null, pending: null, path: null, pf: null, pfHero: null,
    anim: null, drag: null, w: 0, h: 0, dpr: 1, lastTime: 0, busy: false, tipTimer: null,
    fx: null, ts: 0, water: [null, null], clouds: null, vign: null,
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  // сколько «ночи» в каждом дне недели: окна светятся вечером и ранним утром
  const NIGHT = [0.45, 0.1, 0, 0, 0, 0.55, 0.95];
  /* Погода держится двое суток и выводится из сида карты: ясно / дождь / морось-туман.
     Она же попадает в строку даты, чтобы игрок понимал, почему картинка изменилась. */
  const WEATHER = { clear: { name: '' }, rain: { name: 'Дождь' }, fog: { name: 'Туман' } };
  function weatherOf(st) {
    if (!st || (H3.ReliefLab && H3.ReliefLab.active(st)) || (H3.GroveLab && H3.GroveLab.active(st))) return 'clear';
    const h = U.hashStr('weather:' + st.seed + ':' + Math.floor((st.day - 1) / 2)) % 100;
    return h < 22 ? 'rain' : h < 34 ? 'fog' : 'clear';
  }
  /** Время года на карте (H3.Season, vec_seasons.js); под землёй сезонов нет. */
  const seasonOf = st => (st && H3.Season && !V.layer ? H3.Season.of(st.day) : null);
  /** Зимой дождь идёт снегом (а в конце осени и в начале весны — мокрым снегом с дождём). */
  const snowfall = st => { const se = seasonOf(st); return !!se && se.snow > 0 && (se.id === 'winter' || se.snow >= 0.3); };
  const weatherName = st => { const w = weatherOf(st); return w === 'rain' && snowfall(st) ? 'Снегопад' : WEATHER[w].name; };

  const touchPoints=new Map();let pinch=null,pinchUsed=false;
  const modernCity=()=>!V.layer&&H3.CityLab&&H3.CityLab.modern(V.state);
  const heroGround=()=>modernCity()?16:30;
  function pinchInfo(){const [a,b]=[...touchPoints.values()];const r=V.canvas.getBoundingClientRect();return {x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top,d:Math.hypot(a.x-b.x,a.y-b.y)};}
  function startPinch(){const p=pinchInfo();pinch={d:Math.max(1,p.d),z:V.cam.z,wx:V.cam.x+p.x/V.cam.z,wy:V.cam.y+p.y/V.cam.z};pinchUsed=true;V.drag=null;clearTimeout(V.tipTimer);}
  function init() {
    V.canvas = UI.$('#mapCanvas'); V.ctx = V.canvas.getContext('2d'); V.mini = UI.$('#minimap');
    window.addEventListener('resize', resize);
    const c = V.canvas;
    c.addEventListener('pointerdown', onDown); c.addEventListener('pointermove', onMove); c.addEventListener('pointerup', onUp); c.addEventListener('pointercancel', e => { V.drag = null;touchPoints.delete(e.pointerId);pinch=null;if(!touchPoints.size)pinchUsed=false;clearTimeout(V.tipTimer); });
    c.addEventListener('pointerleave', () => { V.hover = null; if (!isTouch()) { V.path = null; } UI.hideTip(); V.dirty = true; });
    c.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1 : -1, e.offsetX, e.offsetY); }, { passive: false });
    c.addEventListener('contextmenu', e => { e.preventDefault(); const t = tileAt(e.offsetX, e.offsetY); if (t) showInfo(t[0], t[1]); });
    V.mini.addEventListener('pointerdown', e => { const r = V.mini.getBoundingClientRect(); const m = S.lvl(V.state, V.layer); const x = (e.clientX - r.left) / r.width * m.w, y = (e.clientY - r.top) / r.height * m.h; centerOn(x, y); });
    requestAnimationFrame(loop);
  }
  function isTouch() { return V.lastPointerType === 'touch'; }
  function resize() {
    const box = UI.$('#advMain'); if (!box) return;
    V.dpr = window.devicePixelRatio || 1;
    V.w = box.clientWidth; V.h = box.clientHeight;
    V.canvas.width = Math.round(V.w * V.dpr); V.canvas.height = Math.round(V.h * V.dpr);
    V.canvas.style.width = V.w + 'px'; V.canvas.style.height = V.h + 'px';
    clampCam(); V.dirty = true;
  }
  function setState(state) {
    V.trackedCastle = null; V.state = state; V.layer = 0;
    if(modernCity()){const q=Number(new URLSearchParams(location.search).get('zoom'));V.cam.z=[.9,1,1.2,1.5].includes(q)?q:1;} V.mapCanvas = [null, null]; V.painter = [null, null]; V.miniCanvas = document.createElement('canvas');
    if (V.miniOpen === undefined) toggleMini(window.innerWidth >= 900);
    V.pf = null; V.pfHero = null; V.path = null; V.pending = null; V.anim = null;
    V.fx = H3.Fx.scene(); V.water = [null, null];
    V.paper = V.paperKey = V.paperRect = V.paperBusy = V.fogCompKey = null;   // пергамент прежней партии
    if (H3.MapPaint && H3.MapPaint.Live) H3.MapPaint.Live.reset();
    resize(); V.dirty = true;
  }
  function invalidate() { V.pf = null; V.dirty = true; }
  /** Полотно слоя рисуется лениво: подземелье — только когда туда спустились. */
  /** Рисованная земля (куски по 8×8 клеток); ?map=0 — прежнее пиксельное полотно. */
  const painted = () => !!H3.MapPaint && !/[?&]map=0\b/.test(location.search);
  /** Живая карта (прибой, след героя, скачка, туман-пергамент); ?live=0 — выключить, земля остаётся рисованной. */
  const LIVE_ON = typeof location !== 'undefined' && !/[?&]live=0\b/.test(location.search);
  const live = () => LIVE_ON && painted() && !!H3.MapPaint.Live;
  function painterOf(z) { if (!V.painter[z]) V.painter[z] = H3.MapPaint.create(V.state, z); return V.painter[z]; }
  function layerCanvas(z) {
    if (!V.mapCanvas[z]) V.mapCanvas[z] = T.renderMap(V.state, z);
    return V.mapCanvas[z];
  }
  /** Показать слой z (0 — поверхность, 1 — подземелье). */
  function setLayer(z) {
    z = z ? 1 : 0;
    if (V.layer === z) return;
    V.layer = z; V.pf = null; V.path = null; V.dirty = true;
    clampCam();
  }
  const PL=H3.ProjectionLab;
  const matrix=()=>PL.matrix(V.state,V.layer);
  const projected=()=>{const p=matrix();return p[0]!==1||p[1]!==0||p[2]!==0||p[3]!==1;};
  const project=(x,y)=>PL.point(matrix(),x,y);
  const unproject=(x,y)=>PL.point(PL.inverse(matrix()),x,y);
  function worldCorners(){return PL.corners(PL.inverse(matrix()),V.cam.x,V.cam.y,V.w/V.cam.z,V.h/V.cam.z);}
  function clampCam() {
    if (!V.state) return;
    const m = S.lvl(V.state, V.layer), z = V.cam.z;
    if(projected()){
      const [l,t,r,b]=PL.bounds(PL.corners(matrix(),0,0,m.w*TILE,m.h*TILE));
      V.cam.x=U.clamp(V.cam.x,l,Math.max(l,r-V.w/z));V.cam.y=U.clamp(V.cam.y,t,Math.max(t,b-V.h/z));
      // Keep the viewport centre inside the actual map polygon, not an empty corner of its bounding box.
      const [wx,wy]=unproject(V.cam.x+V.w/z/2,V.cam.y+V.h/z/2);
      const [px,py]=project(U.clamp(wx,0,m.w*TILE),U.clamp(wy,0,m.h*TILE));
      V.cam.x=px-V.w/z/2;V.cam.y=py-V.h/z/2;return;
    }
    const maxX = Math.max(0, m.w * TILE - V.w / z), maxY = Math.max(0, m.h * TILE - V.h / z);
    V.cam.x = U.clamp(V.cam.x, 0, maxX); V.cam.y = U.clamp(V.cam.y, 0, maxY);
  }
  /** Высота панелей HUD сверху и снизу: центрируем в видимой между ними части карты. */
  function pads() { const t = UI.$('#hudTop'), b = UI.$('#hudBottom'); return { top: t ? t.offsetHeight : 0, bottom: b ? b.offsetHeight : 0 }; }
  function centerOn(tx, ty) { const p = pads(),[px,py]=project((tx+.5)*TILE,(ty+.5)*TILE); V.cam.x = px - V.w / V.cam.z / 2; V.cam.y = py - (V.h - p.top - p.bottom) / V.cam.z / 2 - p.top / V.cam.z; clampCam(); V.dirty = true; }
  function zoomAt(dir, px, py) {
    const levels = modernCity()?[.75,.9,1,1.2,1.5,2,3]:[1,1.5,2,3]; let i = levels.reduce((best,z,j)=>Math.abs(z-V.cam.z)<Math.abs(levels[best]-V.cam.z)?j:best,0);
    i = U.clamp(i + dir, 0, levels.length - 1); const nz = levels[i]; if (nz === V.cam.z) return;
    const wx = V.cam.x + px / V.cam.z, wy = V.cam.y + py / V.cam.z;
    V.cam.z = nz; V.cam.x = wx - px / nz; V.cam.y = wy - py / nz; clampCam(); V.dirty = true;
  }
  function tileAt(px, py) {
    const [wx,wy]=unproject(V.cam.x+px/V.cam.z,V.cam.y+py/V.cam.z);const x=Math.floor(wx/TILE),y=Math.floor(wy/TILE);
    if(!S.inMap(V.state,x,y,V.layer))return null;
    if(!V.layer&&H3.CityLab){const target=H3.CityLab.target(V.state,x,y);if(target)return target;}
    return [x,y];
  }

  /* ---------- ввод ---------- */
  function onDown(e) {
    V.lastPointerType = e.pointerType;
    if(modernCity()&&e.pointerType==='touch'){
      touchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY});V.canvas.setPointerCapture(e.pointerId);
      if(touchPoints.size>=2){startPinch();return;}if(pinchUsed)return;
    }
    V.drag = { x: e.clientX, y: e.clientY, cx: V.cam.x, cy: V.cam.y, moved: false, t: Date.now() };
    V.canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') { clearTimeout(V.tipTimer); V.tipTimer = setTimeout(() => { const t = tileAt(e.offsetX, e.offsetY); if (t && V.drag && !V.drag.moved) { V.drag.long = true; showInfo(t[0], t[1]); } }, 550); }
  }
  function onMove(e) {
    V.lastPointerType = e.pointerType;
    if(touchPoints.has(e.pointerId)){touchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pinch&&touchPoints.size>=2){const p=pinchInfo(),nz=U.clamp(pinch.z*p.d/pinch.d,.75,2.5);
        V.cam.z=nz;V.cam.x=pinch.wx-p.x/nz;V.cam.y=pinch.wy-p.y/nz;clampCam();V.dirty=true;return;}
      if(pinchUsed)return;
    }
    if (V.drag && e.buttons) {
      const dx = e.clientX - V.drag.x, dy = e.clientY - V.drag.y;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) V.drag.moved = true;
      if (V.drag.moved) { V.cam.x = V.drag.cx - dx / V.cam.z; V.cam.y = V.drag.cy - dy / V.cam.z; clampCam(); V.dirty = true; UI.hideTip(); }
      return;
    }
    if (e.pointerType === 'touch') return;
    const t = tileAt(e.offsetX, e.offsetY);
    if (!t) { V.hover = null; UI.hideTip(); return; }
    if (!V.hover || V.hover[0] !== t[0] || V.hover[1] !== t[1]) {
      V.hover = t; V.dirty = true;
      if (!V.busy) { previewPath(t[0], t[1]); const html = describe(t[0], t[1]); if (html) UI.tip(e.clientX, e.clientY, html); else UI.hideTip(); }
    } else if (!V.busy) { const html = describe(t[0], t[1]); if (html) UI.tip(e.clientX, e.clientY, html); }
  }
  function onUp(e) {
    clearTimeout(V.tipTimer);
    touchPoints.delete(e.pointerId);if(pinchUsed){pinch=null;V.drag=null;if(!touchPoints.size)pinchUsed=false;return;}
    const d = V.drag; V.drag = null;
    if (!d || d.moved || d.long) return;
    if (e.button === 2) return;
    const t = tileAt(e.offsetX, e.offsetY); if (!t) return;
    H3.Audio.unlock();
    handleClick(t[0], t[1], e.pointerType === 'touch');
  }
  function handleClick(x, y, touch) {
    if (V.busy || !V.state) return;
    const G = H3.Game, st = V.state;
    const hero = S.heroAt(st, x, y, V.layer), town = S.townAt(st, x, y, V.layer);
    const me = st.turn;
    if(town&&town.owner===me&&H3.CityLab&&H3.CityLab.exterior(st)&&town.x===14&&town.y===17&&G.selected()?.inTown===town.id){V.pending=null;V.path=null;G.openTown(town);return;}
    // клик по своему герою: по выбранному — его экран; по соседнему своему — маршрут к нему
    // (второй тап ведёт и открывает встречу героев с обменом армией); по дальнему — выбрать
    if (hero && hero.owner === me && !(G.selected() && G.selected().id === hero.id && V.pending && V.pending[0] === x && V.pending[1] === y)) {
      const cur = G.selected();
      if (cur && cur.id === hero.id) { G.openHero(hero); return; }
      if (!(cur && nextTo(cur, x, y))) { G.selectHero(hero.id); V.pending = null; V.path = null; V.dirty = true; return; }
      // сосед: дальше обычная логика цели — превью пути, повторный тап ведёт
    }
    if (town && town.owner === me && !G.selected()) { G.openTown(town); return; }
    const sel = G.selected(); if (!sel) return;
    if (town && town.owner === me && sel.inTown === town.id) { G.openTown(town); return; }
    // второй клик по той же цели — идти
    if (V.pending && V.pending[0] === x && V.pending[1] === y && V.path) { G.moveAlong(sel, V.path); V.pending = null; return; }
    previewPath(x, y);
    const map = S.lvl(st, V.layer);
    if (!V.path && map.passForts?.[y * map.w + x] && S.visible(st, me, x, y, V.layer)) { showInfo(x, y); return; }
    if (!V.path) { if (!touch) UI.toast('Туда не пройти', 'warn'); V.dirty = true; return; }
    V.pending = [x, y]; V.dirty = true;
    if (!touch) { G.moveAlong(sel, V.path); V.pending = null; }
  }
  /** Соседняя клетка героя (включая диагонали), на том же слое карты. */
  function nextTo(hero, x, y) {
    return (hero.z || 0) === V.layer && !(hero.x === x && hero.y === y)
      && Math.abs(hero.x - x) <= 1 && Math.abs(hero.y - y) <= 1;
  }
  function previewPath(x, y) {
    const G = H3.Game, sel = G && G.selected();
    V.path = null;
    if (!sel || !V.state) return;
    if (!V.pf || V.pfHero !== sel.id || V.pfX !== sel.x || V.pfY !== sel.y) { V.pf = S.pathfield(V.state, sel); V.pfHero = sel.id; V.pfX = sel.x; V.pfY = sel.y; }
    const p = PF.pathTo(V.pf, x, y);
    if (!p || !p.length) return;
    V.path = PF.annotate(V.pf, p, sel.move, R.heroMaxMove(sel));
    V.dirty = true;
  }
  function describe(x, y) {
    const st = V.state, vis = S.visible(st, st.turn, x, y, V.layer);
    if (!vis) return '<b>Неизведанно</b>';
    const parts = [];
    const obj = S.objAt(st, x, y, V.layer), hero = S.heroAt(st, x, y, V.layer);
    if (hero && (hero.owner === st.turn || vis === 2)) {
      const p = st.players[hero.owner];
      parts.push('<b>' + UI.esc(hero.name) + '</b> — ' + UI.esc(H3.Heroes.getClass(hero.cls).name) + ' ' + hero.level + ' ур.' + (hero.owner !== st.turn ? '<br>' + UI.esc(p.name) + ' · сила ' + powerWord(R.armyPower(hero.army, hero)) : ''));
    }
    if (obj) {
      const t = O.get(obj.type);
      if (obj.type === 'town') { const tw = st.towns[obj.townId]; parts.push('<b>' + UI.esc(tw.name) + '</b> — ' + UI.esc(F.get(tw.faction).name) + (tw.owner >= 0 ? ', ' + UI.esc(st.players[tw.owner].name) : ', нейтральный') + (tw.owner !== st.turn && vis === 2 ? '<br>гарнизон: ' + powerWord(R.armyPower(tw.garrison, null)) : '')); }
      else if (obj.type === 'mine') parts.push('<b>' + UI.esc(O.MINE_NAMES[obj.res]) + '</b>' + (obj.owner >= 0 ? ' — ' + UI.esc(st.players[obj.owner].name) : ' — ничья') + '<br>+' + O.MINE_INCOME[obj.res] + ' ' + UI.esc(O.RES_NAMES_GEN[obj.res]) + ' в день');
      else if (obj.type === 'monster') { const c = C.get(obj.cid); const sel = H3.Game.selected(); let s = (obj.boss ? '<b class="red">Хозяин земель:</b> ' : '') + '<b>' + UI.esc(c.name) + '</b> — ' + (sel && R.skillLvl(sel, 'scouting') ? obj.n : UI.countWord(obj.n).toLowerCase()); if (sel) { const k = R.armyPower(sel.army, sel) / Math.max(1, H3.Adventure.monsterPower(obj)); s += '<br>' + (k >= 3 ? 'гораздо слабее вас' : k >= 1.5 ? 'слабее вас' : k >= 0.8 ? 'примерно равны' : k >= 0.4 ? 'сильнее вас' : 'гораздо сильнее вас'); } parts.push(s); }
      else if (obj.type === 'resource') parts.push('<b>' + UI.esc(O.RES_NAMES[obj.res]) + '</b>');
      else if (obj.type === 'artifact') parts.push('<b>' + UI.esc(AR.get(obj.art).name) + '</b><br><span class="muted">' + UI.esc(AR.get(obj.art).desc) + '</span>');
      else if (obj.type === 'dwelling') { const c = C.get(obj.cid); parts.push('<b>' + (obj.cid === 'dreadnought' ? 'Фабрика дредноутов' : 'Жилище: ' + UI.esc(c.name)) + '</b>' + (obj.owner === st.turn ? ' — доступно ' + obj.avail : '')); }
      else if (!t.obstacle) { let s = '<b>' + UI.esc(t.name) + '</b>'; const qd = H3.Quest.describe(obj); if (qd) s += '<br><span class="muted">' + UI.esc(qd) + '</span>'; else if (t.desc) s += '<br><span class="muted">' + UI.esc(t.desc) + '</span>'; const sel = H3.Game.selected(); if (sel && obj.visited && obj.visited['h' + sel.id]) s += '<br><i>уже посещали</i>'; parts.push(s); }
      else parts.push('<b>' + UI.esc(t.name) + '</b>');
    }
    const m = S.lvl(st, V.layer);
    const fortId = m.passForts && m.passForts[y * m.w + x];
    const fort = fortId ? st.towns[fortId] : obj && obj.type === 'town' && st.towns[obj.townId];
    if (fort && fort.pass) {
      const days = (fort.pass.saving / (H3.Game.selected() ? R.heroMaxMove(H3.Game.selected()) : 1500)).toFixed(1);
      parts.push(fort.owner === st.turn ? '<b>Перевал открыт для ваших героев</b>' : '<b>Чтобы пройти, захватите форт</b>');
      parts.push('Перевал (' + (fort.pass.x + 1) + ', ' + (fort.pass.y + 1) + '). Дорогу охраняет ' + UI.esc(fort.name) + ' (' + (fort.x + 1) + ', ' + (fort.y + 1) + '). Пеший обход между входами дольше примерно на ' + days + ' дн.');
    }
    if (!parts.length) parts.push('<b>' + UI.esc(R.TERRAIN_NAMES[S.terrainAt(st, x, y, V.layer)]) + '</b>' + (S.lvl(st, V.layer).road[S.idx(st, x, y, V.layer)] ? ' (дорога)' : ''));
    if (V.path && V.path.length) { const last = V.path[V.path.length - 1]; parts.push('<span class="small muted">Путь: ' + (last.turn === 0 ? 'сегодня' : 'через ' + last.turn + ' ' + U.plural(last.turn, 'ход', 'хода', 'ходов')) + '</span>'); }
    return parts.join('<br>');
  }
  function powerWord(v) { return v < 2000 ? 'слабая' : v < 8000 ? 'умеренная' : v < 25000 ? 'сильная' : v < 80000 ? 'очень сильная' : 'огромная'; }
  function showInfo(x, y) {
    const st = V.state; const obj = S.objAt(st, x, y, V.layer), hero = S.heroAt(st, x, y, V.layer);
    if (obj && obj.type === 'monster') { const c = C.get(obj.cid); UI.modal({ title: c.name, html: UI.creatureCard(c, '<div class="small">На карте: ' + UI.countWord(obj.n) + (H3.Game.selected() && R.skillLvl(H3.Game.selected(), 'scouting') ? ' (' + obj.n + ')' : '') + '</div>') }); return; }
    if (obj && obj.type === 'dwelling') { UI.modal({ title: obj.cid === 'dreadnought' ? 'Фабрика дредноутов' : O.get('dwelling').name, html: UI.creatureCard(C.get(obj.cid)) }); return; }
    if (hero && hero.owner !== st.turn) { UI.modal({ title: hero.name, html: '<div class="row top">' + UI.heroPortrait(hero, 3) + '<div><b class="w">' + UI.esc(H3.Heroes.getClass(hero.cls).name) + '</b> ' + hero.level + ' ур.<br>' + UI.esc(st.players[hero.owner].name) + '<br>Сила армии: ' + powerWord(R.armyPower(hero.army, hero)) + '</div></div>' + UI.armyHtml(hero.army) }); return; }
    const html = describe(x, y); if (html) UI.modal({ title: 'Клетка', html });
  }

  /* ---------- анимация движения ---------- */
  function animateMove(hero, steps) {
    return new Promise(resolve => {
      if (!steps.length) { resolve(); return; }
      const speed = H3.Game.settings().animSpeed; // 0 мгновенно, 1 норм, 2 быстро
      if (speed === 0) { V.anim = null; V.dirty = true; resolve(); return; }
      V.anim = { hero, steps, i: 0, t: 0, dur: speed === 2 ? 45 : 90, resolve };
      centerOnIfOut(hero.x, hero.y);
    });
  }
  function centerOnIfOut(tx, ty) {
    const z = V.cam.z, [px,py]=project((tx+.5)*TILE,(ty+.5)*TILE), p = pads();
    const margin = 2 * TILE;
    if (px < V.cam.x + margin || px > V.cam.x + V.w / z - margin || py < V.cam.y + p.top / z + margin || py > V.cam.y + (V.h - p.bottom) / z - margin) centerOn(tx, ty);
  }

  /* ---------- рендер ---------- */
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!V.state || UI.$('#adv').classList.contains('hidden')) return;
    const dt = Math.min(100, ts - (V.lastTime || ts)); V.lastTime = ts;
    if (V.anim) {
      const a = V.anim; a.t += dt;
      while (a.t >= a.dur && a.i < a.steps.length) { a.t -= a.dur; a.i++; H3.Audio.play('step'); const s = a.steps[Math.min(a.i, a.steps.length - 1)]; centerOnIfOut(s[0], s[1]); }
      if (a.i >= a.steps.length) { V.anim = null; a.resolve(); }
      V.dirty = true;
    }
    V.ts = ts;
    if (V.fx) { V.fx.update(dt); ambient(dt); }
    // idle-анимация требует перерисовки и без событий; вне движения — 30 к/с
    if (V.dirty || V.anim) { drawTimed(ts); V.dirty = false; V.lastDraw = ts; }
    else if (ts - (V.lastDraw || 0) >= 33) { drawTimed(ts); V.lastDraw = ts; }
  }
  /** Кадр карты; для замеров (dev): V.perf = [] — сюда пишется время каждого кадра, мс. */
  function drawTimed(ts) {
    if (!V.perf) { draw(ts); return; }
    const t0 = performance.now(); draw(ts); V.perf.push(performance.now() - t0);
    if (V.perf.length > 5000) V.perf.splice(0, 1000);
  }
  /** След идущего героя: пыль, брызги, отпечатки на снегу, кильватер лодки (см. MapPaint.Live). */
  function trailFollow(ts) {
    const a = V.anim; if (!a || !a.hero || (a.hero.z || 0) !== V.layer) return;
    const h = a.hero, [hx, hy] = heroDrawPos(h), m = S.lvl(V.state, V.layer);
    const tx = U.clamp(Math.round(hx), 0, m.w - 1), ty = U.clamp(Math.round(hy), 0, m.h - 1);
    const x = hx * TILE + 16, y = hy * TILE + heroGround(), P = painterOf(V.layer);
    // зимой по сугробам на траве — те же отпечатки копыт, что в тундре
    const tr = R.TERRAINS[m.terrain[ty * m.w + tx]], snowy = P.snowAt && P.snowAt(x, y - 2) > 0.5;
    H3.MapPaint.Live.follow(h.id, x, y, ts, { terrain: snowy ? 'snow' : tr, shore: h.boat ? 0 : P.sdf(x, y - 2), boat: !!h.boat, cls: 'hero_' + h.cls, z: V.layer });
  }
  function heroDrawPos(h) {
    if (V.anim && V.anim.hero.id === h.id) {
      const a = V.anim; const from = a.i === 0 ? a.start || [a.steps[0][0], a.steps[0][1]] : a.steps[a.i - 1]; const to = a.steps[Math.min(a.i, a.steps.length - 1)];
      if (a.i === 0 && !a.start) a.start = [h._px !== undefined ? h._px : (a.steps[0][0] - (h.x - a.steps[a.steps.length - 1][0] === 0 ? 0 : 0)), 0];
      const f = a.i >= a.steps.length ? 1 : U.clamp(a.t / a.dur, 0, 1);
      const fx = a.i === 0 ? a.origin[0] : from[0], fy = a.i === 0 ? a.origin[1] : from[1];
      return [U.lerp(fx, to[0], f), U.lerp(fy, to[1], f)];
    }
    return [h.x, h.y];
  }
  function draw(ts) {
    const st = V.state, ctx = V.ctx, m = S.lvl(st, V.layer), z = V.cam.z, dpr = V.dpr;
    const me = st.turn, vis = st.players[me].vis[V.layer];
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, V.canvas.width, V.canvas.height);
    const pm=matrix(),angled=projected();
    ctx.setTransform(z*dpr*pm[0],z*dpr*pm[1],z*dpr*pm[2],z*dpr*pm[3],-Math.round(V.cam.x*z*dpr),-Math.round(V.cam.y*z*dpr));
    ctx.imageSmoothingEnabled = false;
    const [vl,vt,vr,vb]=PL.bounds(worldCorners());
    const pad=angled?5:1;
    const x0=Math.max(0,Math.floor(vl/TILE)-pad),y0=Math.max(0,Math.floor(vt/TILE)-pad-1);
    const x1=Math.min(m.w-1,Math.ceil(vr/TILE)+pad),y1=Math.min(m.h-1,Math.ceil(vb/TILE)+pad+1);
    // Свет сцены для спрайтов: время суток плюс отсвет местности в центре экрана —
    // на снегу фигуры получают холодный подбой снизу, в лаве оранжевый. Ставит его только
    // карта: экран города лежит оверлеем поверх неё и рисуется тем же светом, а бой скрывает
    // карту целиком и ставит свой. Иначе два экрана дёргали бы свет туда-сюда каждый кадр.
    {
      const [wx,wy]=unproject(V.cam.x+V.w/z/2,V.cam.y+V.h/z/2);
      const cx=Math.max(0,Math.min(m.w-1,Math.round(wx/TILE))),cy=Math.max(0,Math.min(m.h-1,Math.round(wy/TILE)));
      // в глубокую зиму трава под снегом — и отсвет снизу снежный
      let bt = R.TERRAINS[m.terrain[cy * m.w + cx]]; const se = seasonOf(st);
      if (se && se.snow >= 0.85 && (bt === 'grass' || bt === 'dirt' || bt === 'rough')) bt = 'snow';
      Sp.setScene(T.sceneLight(st.day, bt, V.layer === 1));
    }
    // местность
    if (painted()) { const P = painterOf(V.layer); P.pending = false; P.draw(ctx, x0, y0, x1, y1); if (P.pending) V.dirty = true; ctx.imageSmoothingEnabled = false; }
    else ctx.drawImage(layerCanvas(V.layer), x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE, x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE);
    const LV = live() ? H3.MapPaint.Live : null;
    if (LV) {
      // живая вода: прибой вдоль нарисованной кромки, рябь и блики, редкие рыбы и змей; следы героя
      ctx.imageSmoothingEnabled = true;
      LV.drawSurf(ctx, painterOf(V.layer), x0, y0, x1, y1, ts);
      LV.drawWater(ctx, m, vis, R.TERRAIN_INDEX.water, x0, y0, x1, y1, ts, V.layer === 1);
      trailFollow(ts);
      LV.drawGround(ctx, ts, V.layer, x0, y0, x1, y1);
    } else drawWater(ctx, m, vis, x0, y0, x1, y1, ts);
    // Low city approach art is part of the ground, before shadows and units.
    if(!V.layer&&H3.CityLab&&H3.CityLab.active(st)){
      for(const o of Object.values(st.objects))if(!o.z&&vis[o.y*m.w+o.x]&&H3.CityLab.hasGround(st,o))H3.CityLab.drawGround(ctx,st,o,pm);
    }
    drawCloudShadows(ctx, st, ts, x0, y0, x1, y1);
    V.view = { x0, y0, x1, y1 };
    // выделение героя
    const sel = H3.Game.selected();
    if (sel && !sel.dead && (sel.z || 0) === V.layer) { const [hx, hy] = heroDrawPos(sel); ctx.strokeStyle = 'rgba(241,207,116,' + (0.6 + 0.3 * Math.sin(ts / 200)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx * TILE + 16, hy * TILE + (modernCity()?16:26), 13, 6, 0, 0, Math.PI * 2); ctx.stroke(); }
    // объекты и герои по рядам
    const items = [];
    for (const id in st.objects) { const o = st.objects[id]; if ((o.z || 0) !== V.layer) continue; if (!(H3.CityLab&&H3.CityLab.owns(st,o)) && (o.x < x0 - 2 || o.x > x1 + 2 || o.y < y0 || o.y > y1 + 2)) continue; if (!vis[o.y * m.w + o.x]) continue; items.push({ y: o.y, x: o.x, o }); }
    for (const id in st.heroes) { const h = st.heroes[id]; if (h.dead || (h.z || 0) !== V.layer) continue; if (h.owner !== me && vis[h.y * m.w + h.x] !== 2) continue; if (h.inTown && h.owner !== me) continue; const [px, py] = heroDrawPos(h); if (px < x0 - 1 || px > x1 + 1 || py < y0 - 1 || py > y1 + 1) continue; items.push({ y: py + 0.01, x: px, h, px, py }); }
    if (!V.layer && H3.ReliefLab && H3.ReliefLab.active(st)) H3.ReliefLab.collect(items, m, vis, x0, y0, x1, y1);
    if (!V.layer && H3.GroveLab && H3.GroveLab.active(st)) H3.GroveLab.collect(items,m,vis,x0,y0,x1,y1,H3.CityLab&&H3.CityLab.active(st)?H3.CityLab.layout:[]);
    const depth=it=>{
      if(it.o&&H3.CityLab&&H3.CityLab.modern(st)&&H3.CityLab.owns(st,it.o)&&H3.CityLab.ready())return project(...H3.CityLab.depthAnchor(it.o))[1];
      return project(it.x*TILE+16,it.y*TILE+(it.h?heroGround():30))[1];
    };
    items.sort((a,b)=>angled?depth(a)-depth(b):a.y-b.y);
    // тени отдельным проходом: иначе тень переднего объекта ложилась бы на уже нарисованного соседа
    for (const it of items) {
      if (it.grove) { H3.GroveLab.shadow(ctx,it.grove,st.day); continue; }
      if (it.relief) { H3.ReliefLab.shadow(ctx,it.relief,st.day); continue; }
      if (it.o && H3.CityLab && H3.CityLab.owns(st,it.o)&&H3.CityLab.ready()) { H3.CityLab.shadow(ctx,it.o,st.day,pm); continue; }
      if (it.o) { const sp = objSprite(st, it.o); if (sp) castShadow(ctx, sp.name, sp.x, sp.y, 1); }
      else if(H3.RiderLab&&H3.RiderLab.active(st,V.layer,it.h)){const R=H3.RiderLab,dir=R.facing(it.h,V.anim,pm);R.shadow(ctx,it.px*TILE+16,it.py*TILE+heroGround(),dir,st.day,pm,R.walkFrame(it.h,V.anim,pm,dir));}
      else if (!it.h.boat) castShadow(ctx, 'hero_' + it.h.cls, it.px * TILE + 16, it.py * TILE + 30, 1, it.h.facing === 'l');
    }
    for (const it of items) {
      if(angled){ctx.save();const a=it.grove||it.relief||it.o||it.h;
        PL.upright(ctx,pm,(it.h?it.px:a.x)*TILE+16,(it.h?it.py:a.y)*TILE+(it.grove?27:it.relief?30:it.h?heroGround():32));
      }
      if (it.grove) H3.GroveLab.draw(ctx,it.grove);
      else if (it.relief) H3.ReliefLab.draw(ctx,it.relief);
      else if (it.o) drawObject(ctx, st, it.o, vis, ts);
      else drawHero(ctx, st, it.h, it.px, it.py, ts);
      if(angled)ctx.restore();
    }
    if (LV) LV.drawAir(ctx, ts, V.layer);
    if (V.fx) V.fx.drawOver(ctx, 0, 0);
    // свет дня: неделя проживается от прохладного утра к закату (под землёй неба нет)
    if (!V.layer) T.applyDaylight(ctx, st.day, x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE);
    drawLights(ctx, st, items, ts);
    // туман: маска в один пиксель на клетку, растянутая со сглаживанием —
    // граница разведанного получается мягкой, а не лесенкой из квадратов
    drawFog(ctx, st, vis, x0, y0, x1, y1);
    // путь
    if (V.path && sel && !V.anim) drawPath(ctx, sel);
    drawDeliveryMarkers(ctx, st, TILE, false);
    // наведение
    if (V.hover && !isTouch()) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(V.hover[0] * TILE + 0.5, V.hover[1] * TILE + 0.5, TILE - 1, TILE - 1); }
    // погода и виньетка — поверх кадра, в экранных координатах
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWeather(ctx, st, ts);
    drawVignette(ctx);
    drawMini(st, me);
  }
  /** Туман войны мягкой маской (1 px на клетку → растяжение со сглаживанием). */
  function drawFog(ctx, st, vis, x0, y0, x1, y1) {
    // маска по 4 точки на клетку, дважды размытая: край разведанного — мягкая дымка, а не ступеньки клеток
    const m = S.lvl(st, V.layer), S4 = 4, w = (x1 - x0 + 3) * S4, h = (y1 - y0 + 3) * S4;
    let cv = V.fogCanvas;
    if (!cv) { cv = V.fogCanvas = document.createElement('canvas'); }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; V.fogBuf = [new Float32Array(w * h), new Float32Array(w * h)]; }
    // пересчёт — только когда сдвинулась видимая область или открылось новое
    let key = x0 + ',' + y0 + ',' + x1 + ',' + y1 + ',' + V.layer, hsh = 0;
    for (let y = Math.max(0, y0 - 1); y <= Math.min(m.h - 1, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(m.w - 1, x1 + 1); x++) hsh = (hsh * 31 + vis[y * m.w + x]) | 0;
    key += ',' + hsh;
    if (V.fogKey !== key) {
    V.fogKey = key;
    const [a, b] = V.fogBuf, WP = H3.MapPaint ? H3.MapPaint.warp : null;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let px = (x0 - 1) * TILE + (x + 0.5) * TILE / S4, py = (y0 - 1) * TILE + (y + 0.5) * TILE / S4;
      if (WP) { const d2 = WP(px, py, 12); px += d2[0]; py += d2[1]; }
      const mx = Math.floor(px / TILE), my = Math.floor(py / TILE);
      const v = (mx < 0 || my < 0 || mx >= m.w || my >= m.h) ? 0 : vis[my * m.w + mx];
      a[y * w + x] = v === 2 ? 0 : v === 1 ? 110 : 255;
    }
    const R = 3, blur = (src, dst, dx, dy, n) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let k = -R; k <= R; k++) { const xx = x + k * dx, yy = y + k * dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; s += src[yy * w + xx]; c++; } dst[y * w + x] = s / c; } };
    blur(a, b, 1, 0); blur(b, a, 0, 1); blur(a, b, 1, 0); blur(b, a, 0, 1);
    const fc = cv.getContext('2d'), img = fc.createImageData(w, h), d = img.data;
    for (let i = 0; i < w * h; i++) d[i * 4 + 3] = a[i];
    fc.putImageData(img, 0, 0);
    }
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
    if (!(live() && drawParchment(ctx, st, vis, x0, y0, x1, y1, cv, w / S4, h / S4))) ctx.drawImage(cv, (x0 - 1) * TILE, (y0 - 1) * TILE, (w / S4) * TILE, (h / S4) * TILE);
    ctx.imageSmoothingEnabled = prev;
  }
  /**
   * Неразведанное как старая карта: поверх тёмной маски — пергамент (под землёй — камень)
   * с обгоревшей кромкой и значками. Слой строится на область с запасом, выровненную по 4 клетки,
   * и пересобирается только при сдвиге этой области, смене масштаба или новом открытом.
   */
  function drawParchment(ctx, st, vis, x0, y0, x1, y1, mask, mw, mh) {
    const m = S.lvl(st, V.layer), Q = 4;
    const rx0 = Math.floor((x0 - 2) / Q) * Q, ry0 = Math.floor((y0 - 2) / Q) * Q, rx1 = Math.ceil((x1 + 3) / Q) * Q - 1, ry1 = Math.ceil((y1 + 3) / Q) * Q - 1;
    const sc = Math.min(2, V.cam.z * V.dpr);
    let hsh = 0, hidden = 0;
    for (let y = Math.max(0, ry0 - 1); y <= Math.min(m.h - 1, ry1 + 1); y++) for (let x = Math.max(0, rx0 - 1); x <= Math.min(m.w - 1, rx1 + 1); x++) { const v = vis[y * m.w + x] ? 1 : 0; hidden += 1 - v; hsh = (hsh * 31 + v) | 0; }
    if (!hidden && rx0 >= 0 && ry0 >= 0 && rx1 < m.w && ry1 < m.h) return false;   // всё открыто — хватит тёмной маски
    const key = rx0 + ',' + ry0 + ',' + rx1 + ',' + ry1 + ',' + V.layer + ',' + sc + ',' + hsh + ',' + st.seed;
    // бумага строится вне кадра (в паузе браузера), пока рисуется прежняя — прокрутка не дёргается
    if (V.paperKey !== key && V.paperBusy !== key) {
      V.paperBusy = key;
      const z = V.layer, lvl = m;
      (root.requestIdleCallback ? f => root.requestIdleCallback(f, { timeout: 80 }) : f => setTimeout(f, 0))(() => {
        if (V.paperBusy !== key) return;
        V.paperBusy = null;
        if (!V.state || V.state !== st) return;
        V.paper = H3.MapPaint.Live.fogLayer(st.players[st.turn].vis[z], lvl, z, rx0, ry0, rx1, ry1, sc, V.paper);
        V.paperKey = key; V.paperRect = [rx0, ry0, rx1, ry1, z]; V.fogCompKey = null; V.dirty = true;
      });
    }
    const P = V.paper, PR = V.paperRect;
    if (!P || !PR || PR[4] !== V.layer) return false;   // ещё не готово — пока хватит тёмной маски
    const X0 = PR[0] * TILE, Y0 = PR[1] * TILE, WM = (PR[2] - PR[0] + 1) * TILE, HM = (PR[3] - PR[1] + 1) * TILE;
    if (V.paperKey !== key) {   // прежняя бумага на своём месте, маска отдельно
      ctx.drawImage(mask, (x0 - 1) * TILE, (y0 - 1) * TILE, mw * TILE, mh * TILE);
      ctx.drawImage(P, X0, Y0, WM, HM);
      return true;
    }
    // тёмная маска и пергамент сводятся в один холст — на кадр одна заливка экрана, а не две;
    // сведение повторяется, только когда меняется маска (сдвиг на клетку, новое открытое) или бумага
    const ck = key + '|' + V.fogKey;
    let C = V.fogComp;
    if (V.fogCompKey !== ck) {
      V.fogCompKey = ck;
      if (!C) C = V.fogComp = document.createElement('canvas');
      if (C.width !== P.width || C.height !== P.height) { C.width = P.width; C.height = P.height; }
      const c = C.getContext('2d'), k = P.width / WM;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, C.width, C.height);
      c.imageSmoothingEnabled = true;
      c.setTransform(k, 0, 0, k, -X0 * k, -Y0 * k);
      c.drawImage(mask, (x0 - 1) * TILE, (y0 - 1) * TILE, mw * TILE, mh * TILE);
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(P, 0, 0);
    }
    ctx.drawImage(C, X0, Y0, WM, HM);
    return true;
  }
  /* ---------- атмосфера: падающие тени, тени облаков, погода, виньетка ---------- */
  /** Что и где рисуется у объекта — нужно и для спрайта, и для его тени. */
  function objSprite(st, o) {
    const px = o.x * TILE + 16, py = o.y * TILE + 32;
    const t = O.get(o.type);
    if (o.type === 'town') return { name: townSprite(st.towns[o.townId]), x: px, y: py - 2 };
    if (o.type === 'mine') return { name: mineSprite(st, o), x: px, y: py };
    if (o.type === 'dwelling') return { name: dwellSprite(o), x: px, y: py };
    if (o.type === 'monster') return { name: o.cid, x: px, y: py - 2 };
    if (o.type === 'resource' || o.type === 'artifact') return null;   // лежит на земле — тень не нужна
    if (t.bank && o.empty) return null;
    return t.sprite ? { name: t.sprite, x: px, y: py } : null;
  }
  /** Падающая тень объекта карты (под землёй солнца нет). */
  function castShadow(ctx, name, x, y, scale, flip) {
    if (V.layer) return;
    T.castShadow(ctx, name, x, y, scale, flip, V.state.day);
  }
  /** Тени облаков ползут по земле — самый дешёвый способ оживить большие открытые поля. */
  function cloudShadows(st, m) {
    if (V.clouds && V.clouds.m === m) return V.clouds.list;
    const rng = new U.RNG(U.hashStr('clouds:' + st.seed));
    const list = [];
    const W = m.w * TILE, H = m.h * TILE;
    for (let i = 0; i < Math.max(6, Math.round(W * H / 260000)); i++) {
      list.push({ x: rng.int(0, W), y: rng.int(0, H), rx: rng.int(70, 190), ry: rng.int(40, 110), v: rng.int(4, 11), a: rng.int(14, 26) / 100 });
    }
    V.clouds = { m, list };
    return list;
  }
  function drawCloudShadows(ctx, st, ts, x0, y0, x1, y1) {
    if (V.layer) return;
    const m = S.lvl(st, V.layer), W = m.w * TILE;
    const list = cloudShadows(st, m);
    const X0 = x0 * TILE, Y0 = y0 * TILE, X1 = (x1 + 1) * TILE, Y1 = (y1 + 1) * TILE;
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    for (const c of list) {
      const x = ((c.x + c.v * ts / 1000) % (W + 400)) - 200;
      if (x + c.rx < X0 || x - c.rx > X1 || c.y + c.ry < Y0 || c.y - c.ry > Y1) continue;
      const g = ctx.createRadialGradient(x, c.y, 0, x, c.y, c.rx);
      g.addColorStop(0, 'rgba(48,52,78,' + c.a.toFixed(2) + ')');
      g.addColorStop(0.6, 'rgba(48,52,78,' + (c.a * 0.55).toFixed(2) + ')');
      g.addColorStop(1, 'rgba(48,52,78,0)');
      ctx.fillStyle = g;
      ctx.save(); ctx.translate(x, c.y); ctx.scale(1, c.ry / c.rx);
      ctx.beginPath(); ctx.arc(0, 0, c.rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }
  /** Погода поверх кадра, в экранных координатах: косой дождь или низкий туман. */
  function drawWeather(ctx, st, ts) {
    const w = weatherOf(st); if (w === 'clear' || V.layer) return;
    const W = V.w, H = V.h;
    if (w === 'rain' && snowfall(st)) {
      // снегопад: хлопья двумя слоями — дальние мелкие и медленные, ближние крупнее; каждое качается на ветру
      ctx.save();
      ctx.fillStyle = 'rgba(200,215,235,0.10)'; ctx.fillRect(0, 0, W, H);
      const n = Math.round(W * H / 2600);
      for (let layer = 0; layer < 2; layer++) {
        ctx.fillStyle = layer ? 'rgba(255,255,255,0.9)' : 'rgba(240,246,255,0.6)'; ctx.beginPath();
        for (let i = layer; i < n; i += 2) {
          const seed = i * 97.13, sp = (layer ? 46 : 26) + (i % 5) * 6, r = layer ? 1.4 + (i % 3) * 0.45 : 0.8 + (i % 3) * 0.25;
          const y = ((seed * 13.3 + ts * sp / 1000) % (H + 20)) - 10;
          const x = ((seed * 7.7 + ts * 0.012 + Math.sin(ts / 900 + i) * 9) % (W + 40) + W + 40) % (W + 40) - 20;
          ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (w === 'rain') {
      ctx.save();
      ctx.fillStyle = 'rgba(40,55,80,0.10)'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(195,220,255,0.42)'; ctx.lineWidth = 1;
      ctx.beginPath();
      const n = Math.round(W * H / 3400);
      for (let i = 0; i < n; i++) {
        const seed = i * 97.13;
        const speed = 900 + (i % 7) * 130;
        const x = (seed * 7.7 + ts * 0.06) % (W + 120) - 60;
        const y = ((seed * 13.3 + ts * speed / 1000) % (H + 60)) - 30;
        const len = 9 + (i % 5) * 3;
        ctx.moveTo(x, y); ctx.lineTo(x - len * 0.32, y + len);
      }
      ctx.stroke(); ctx.restore();
      return;
    }
    // туман: две мягкие полосы, плывущие в разные стороны
    ctx.save();
    for (let k = 0; k < 2; k++) {
      const y = H * (0.35 + k * 0.3) + Math.sin(ts / 4000 + k) * 20;
      const g = ctx.createLinearGradient(0, y - H * 0.3, 0, y + H * 0.3);
      g.addColorStop(0, 'rgba(220,228,238,0)'); g.addColorStop(0.5, 'rgba(220,228,238,' + (k ? 0.16 : 0.2) + ')'); g.addColorStop(1, 'rgba(220,228,238,0)');
      ctx.fillStyle = g; ctx.fillRect(0, y - H * 0.3, W, H * 0.6);
    }
    ctx.restore();
  }
  /** Виньетка: края кадра уходят в тень, взгляд собирается к центру. */
  function drawVignette(ctx) {
    const W = V.w, H = V.h;
    let cv = V.vign;
    if (!cv || cv.width !== W || cv.height !== H) {
      cv = V.vign = document.createElement('canvas'); cv.width = Math.max(1, W); cv.height = Math.max(1, H);
      const c = cv.getContext('2d');
      const g = c.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.34, W / 2, H * 0.46, Math.max(W, H) * 0.78);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.65, 'rgba(0,0,0,0.16)'); g.addColorStop(1, 'rgba(10,8,6,0.46)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    ctx.drawImage(cv, 0, 0);
  }

  /** Рисунок города по отстройке: поселение / форт / цитадель / замок (+ Капитолий); без рисованной графики — прежний спрайт. */
  function townSprite(tw) { return H3.TownGrow ? H3.TownGrow.sprite(tw) : 'town_' + tw.faction; }
  function drawObject(ctx, st, o, vis, ts) {
    const px = o.x * TILE + 16, py = o.y * TILE + 32;
    const t = O.get(o.type);
    if (o.type === 'town') {
      if(H3.CityLab&&H3.CityLab.owns(st,o)&&H3.CityLab.draw(ctx,st,o))return;
      const tw = st.towns[o.townId], name = townSprite(tw), M = H3.Vec && H3.Vec.meta(name);
      Sp.draw(ctx, name, px, py - 2, 1);
      // флажок владельца — на макушке главного здания ступени (древко 12 точек вниз от верха)
      const [fx, fy] = M && M.m.flag ? metaAt(M, px, py - 2, M.m.flag) : [px, py - 36];
      drawFlag(ctx, fx, fy - 12, tw.owner >= 0 ? st.players[tw.owner].color : '#999');
      return;
    }
    if (o.type === 'mine') { drawMine(ctx, st, o, px, py, ts); return; }
    if (o.type === 'dwelling') { const dn = dwellSprite(o), DM = H3.Vec && H3.Vec.meta(dn); const custom = o.cid === 'dreadnought' && H3.DreadnoughtArt && H3.DreadnoughtArt.foundry(ctx, px, py); if (!custom) Sp.draw(ctx, dn, px, py, 1); if (o.owner >= 0) { const [fx_, fy] = DM && DM.m.flag ? metaAt(DM, px, py, DM.m.flag) : [px + 12, py - 19]; drawFlag(ctx, fx_, fy - 9, st.players[o.owner].color, true); } if (!custom) An.draw(ctx, o.cid, px - 10, py - 2, 0.5, false, creatureIdle(o.cid, o.id, ts)); return; }
    if (o.type === 'monster' && o.boss) {   // хозяин земель из кампании: крупнее, в багровом ореоле
      const k = 0.5 + 0.5 * Math.sin(ts / 520 + o.id);
      ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * k;
      const gr = ctx.createRadialGradient(px, py - 3, 2, px, py - 3, 24);
      gr.addColorStop(0, 'rgba(255,70,40,0.9)'); gr.addColorStop(1, 'rgba(120,0,0,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(px, py - 3, 24, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      An.draw(ctx, o.cid, px, py - 2, 1.3, false, creatureIdle(o.cid, o.id, ts)); return;
    }
    if (o.type === 'monster') { An.draw(ctx, o.cid, px, py - 2, 1, false, creatureIdle(o.cid, o.id, ts)); return; }
    if (o.type === 'resource') { Sp.draw(ctx, 'res_' + o.res, px, py - 8, 1); return; }
    if (o.type === 'artifact') { Sp.draw(ctx, 'artifact', px, py - 8, 1); return; }
    if (t.bank && o.empty) { ctx.globalAlpha = 0.55; Sp.draw(ctx, t.sprite, px, py, 1); ctx.globalAlpha = 1; return; }
    if (o.type === 'keymaster' || o.type === 'border_guard') { const kc = H3.Quest.KEY_COLORS[o.color]; Sp.draw(ctx, t.sprite, px, py, 1, false, kc ? { r: kc.hex } : undefined); return; }
    if (t.sprite) Sp.draw(ctx, t.sprite, px, py, 1);
  }
  /* ---------- шахты: вариант по местности, подвижные детали, искры, свечение ---------- */
  /** Рисунок шахты для карты: '#g' обычная земля, '#s' снег, '#u' подземелье; без рисованной графики — прежний спрайт. */
  function mineSprite(st, o) {
    const m = S.lvl(st, o.z || 0), t = R.TERRAINS[m.terrain[o.y * m.w + o.x]];
    const name = 'mine_' + o.res + '#' + ((o.z || 0) ? 'u' : t === 'snow' ? 's' : 'g');
    return H3.Vec && H3.Vec.has(name) ? name : 'mine_' + o.res;
  }
  /** Служебные точки рисунка → координаты карты. */
  function metaAt(M, px, py, p) { return [px + (p[0] - M.ax) / M.U, py + (p[1] - M.ay) / M.U]; }
  function drawMine(ctx, st, o, px, py, ts) {
    const name = mineSprite(st, o), color = o.owner >= 0 ? st.players[o.owner].color : null;
    const M = H3.Vec && H3.Vec.meta(name);
    Sp.draw(ctx, name, px, py, 1, false, color ? Sp.teamTint(color) : undefined);
    if (!M) { drawFlag(ctx, px + 12, py - 26, color || '#999', true); return; }
    const m = M.m, T = ts / 1000, ph = (o.x * 7 + o.y * 13) % 10;
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
    // свечение из глубины пещеры
    if (m.glow) {
      const [gx, gy] = metaAt(M, px, py, m.glow.at), r = m.glow.r / M.U, a = 0.22 + 0.12 * Math.sin(T * 1.7 + ph);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, 'rgba(' + m.glow.c + ',' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + m.glow.c + ',0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(gx - r, gy - r, r * 2, r * 2); ctx.restore();
    }
    // подвижные детали: колесо и пила крутятся, бадья ходит на канате, пламя дрожит
    for (const a of m.anim || []) {
      const [x, y] = metaAt(M, px, py, a.at);
      ctx.save(); ctx.translate(x, y);
      if (a.spin) ctx.rotate((T * a.spin) % (Math.PI * 2));
      if (a.bob) {
        const dy = -(0.5 - 0.5 * Math.cos(T * 0.9 + ph)) * a.bob / M.U;
        if (m.rope) { const [rx, ry] = metaAt(M, px, py, m.rope.from); ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(rx - x, ry - y); ctx.lineTo(0, dy); ctx.stroke(); }
        ctx.translate(0, dy);
      }
      if (a.flicker) ctx.scale(1 + 0.08 * Math.sin(T * 11 + ph), 0.8 + 0.25 * Math.abs(Math.sin(T * 7.3 + ph * 2)));
      Sp.draw(ctx, a.name, 0, 0, 1);
      ctx.restore();
    }
    // искры на камнях и кристаллах: короткая четырёхлучевая вспышка по очереди
    if (m.sparkle && m.sparkle.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,245,0.9)'; ctx.lineCap = 'round';
      m.sparkle.forEach((p, i) => {
        const k = Math.pow(Math.max(0, Math.sin(T * 1.3 + i * 2.39 + ph)), 12); if (k < 0.05) return;
        const [x, y] = metaAt(M, px, py, p), L = 1.7 * k;
        ctx.globalAlpha = k * 0.85; ctx.lineWidth = 0.3;
        ctx.beginPath(); ctx.moveTo(x - L, y); ctx.lineTo(x + L, y); ctx.moveTo(x, y - L); ctx.lineTo(x, y + L); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x, y, 0.5 * k, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = prev;
    // флажок владельца — на своём месте: на коньке, на козлах, на скале
    const [fx_, fy] = metaAt(M, px, py, m.flag || [283, 113]);
    drawFlag(ctx, fx_, fy - 9, color || '#999', true);
  }
  /** Жилище на карте: своё у каждого существа ('dwelling_4@swordsman', улучшенные живут у базового), иначе общее по уровню. */
  function dwellSprite(o) {
    const c = C.get(o.cid), gen = 'dwelling_' + Math.min(7, Math.max(1, c.tier || 1)), own = gen + '@' + (c.base || c.id);
    return H3.Vec && H3.Vec.has(own) ? own : gen;
  }
  /** Покой существа на карте: дыхание, у летающих — парение. */
  function creatureIdle(cid, key, ts) {
    return { t: ts, phase: An.phaseOf(key + ':' + cid), flying: C.isFlyer(C.get(cid)), key: key + ':' + cid, rate: An.rateOf(cid) };
  }
  function drawFlag(ctx, x, y, color, small) {
    const h = small ? 6 : 9, w = small ? 5 : 7;
    if (painted()) {   // рисованная карта: древко с навершием и гладкое полотнище-волна
      const ph = (x * 0.37 + y * 0.11), t = V.ts / 140, wy = i => Math.sin(t + ph + i * 0.9) * (i / w) * 1.6;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.lineCap = 'round';
      ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x + 0.5, y - 0.5); ctx.lineTo(x + 0.5, y + h + 3); ctx.stroke();
      ctx.fillStyle = '#d8b24a'; ctx.beginPath(); ctx.arc(x + 0.5, y - 0.8, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 1, y);
      for (let i = 1; i <= w; i++) ctx.lineTo(x + 1 + i, y + wy(i));
      for (let i = w; i >= 0; i--) ctx.lineTo(x + 1 + i, y + h - 2 + wy(i) + (i === w ? -0.6 : 0));
      ctx.closePath(); ctx.fillStyle = color; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x + 1.3, y + 0.6); for (let i = 1; i <= w; i++) ctx.lineTo(x + 1 + i, y + 0.6 + wy(i)); ctx.stroke();
      ctx.restore(); return;
    }
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(x, y, 1, h + 3);
    // полотнище полощется: каждый столбец сдвинут по синусоиде, дальше от древка — сильнее
    const ph = (x * 0.37 + y * 0.11), t = V.ts / 140;
    ctx.fillStyle = color;
    for (let i = 0; i < w; i++) { const dy = Math.round(Math.sin(t + ph + i * 0.9) * (i / w) * 1.6); ctx.fillRect(x + 1 + i, y + dy, 1, h - 2); }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < w; i++) { const dy = Math.round(Math.sin(t + ph + i * 0.9) * (i / w) * 1.6); ctx.fillRect(x + 1 + i, y + dy, 1, 1); }
  }
  /* ---------- живая карта: вода, окружение, дым, огни ---------- */
  /** Индексы водных клеток слоя — считаются один раз. */
  function waterTiles(m, z) {
    if (V.water[z] && V.water[z].m === m) return V.water[z].list;
    const list = [];
    for (let i = 0; i < m.terrain.length; i++) if (m.terrain[i] === R.TERRAIN_INDEX.water) list.push(i);
    V.water[z] = { m, list };
    return list;
  }
  /** Блики на воде: короткие светлые штрихи бегут по клетке. */
  function drawWater(ctx, m, vis, x0, y0, x1, y1, ts) {
    const list = waterTiles(m, V.layer); if (!list.length) return;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    const t = ts / 1400;
    for (const i of list) {
      const x = i % m.w, y = (i - x) / m.w;
      if (x < x0 || x > x1 || y < y0 || y > y1 || !vis[i]) continue;
      const ph = (x * 0.61 + y * 0.37);
      for (let k = 0; k < 2; k++) {
        const f = (t + ph + k * 0.5) % 1;
        const gx = x * TILE + f * (TILE - 8), gy = y * TILE + 6 + ((x * 7 + y * 5 + k * 9) % 18);
        const len = 4 + Math.sin((t + ph) * Math.PI * 2 + k) * 2;
        ctx.globalAlpha = 0.18 + 0.18 * Math.sin(f * Math.PI);
        ctx.fillRect(Math.round(gx), Math.round(gy), Math.round(len), 1);
      }
    }
    ctx.globalAlpha = 1;
  }
  /** Окружение по местности под камерой + дым над городами и шахтами. */
  function ambient(dt) {
    const st = V.state, fx = V.fx, view = V.view; if (!st || !view || !fx || H3.Game.settings().animSpeed === 0) return;
    if (fx.S.p.length > 260) return;
    const m = S.lvl(st, V.layer), vis = st.players[st.turn].vis[V.layer];
    const k = dt / 1000, W = (view.x1 - view.x0 + 1) * TILE, X0 = view.x0 * TILE, Y0 = view.y0 * TILE, H = (view.y1 - view.y0 + 1) * TILE;
    // считаем, какая местность в кадре преобладает, по случайной выборке клеток
    let snow = 0, lava = 0, swamp = 0, sand = 0, grass = 0, n = 0;
    for (let i = 0; i < 12; i++) {
      const x = view.x0 + Math.floor(Math.random() * (view.x1 - view.x0 + 1)), y = view.y0 + Math.floor(Math.random() * (view.y1 - view.y0 + 1));
      const idx = y * m.w + x; if (!vis[idx]) continue; n++;
      const t = R.TERRAINS[m.terrain[idx]];
      if (t === 'snow') snow++; else if (t === 'lava') lava++; else if (t === 'swamp') swamp++; else if (t === 'sand') sand++; else if (t === 'grass' || t === 'dirt') grass++;
    }
    if (!n) return;
    const area = W * H / (640 * 480);
    const chance = per => Math.random() < per * k * area;
    if (snow && chance(40 * snow / n)) fx.add({ x: rnd(X0, X0 + W), y: Y0 - 4, vx: rnd(-8, 8), vy: rnd(18, 34), ax: 0, ay: 0, ttl: 14000, life: 0, size: rnd(0.8, 1.6), color: 'rgba(255,255,255,0.85)', shape: 'dot', shrink: false, fade: false, sway: true });
    if (lava && chance(18 * lava / n)) { const x = rnd(X0, X0 + W), y = rnd(Y0, Y0 + H); const ti = Math.floor(y / TILE) * m.w + Math.floor(x / TILE); if (R.TERRAINS[m.terrain[ti]] === 'lava' && vis[ti]) fx.add({ x, y, vx: rnd(-4, 4), vy: -rnd(8, 18), ax: 0, ay: 0, ttl: 2500, life: 0, size: rnd(0.8, 1.5), color: ['#ff9a3a', '#ff5a1f', '#f2d34c'][Math.floor(Math.random() * 3)], shape: 'dot', glow: true, shrink: true, sway: true }); }
    if (swamp && chance(3 * swamp / n)) { const x = rnd(X0, X0 + W), y = rnd(Y0, Y0 + H); const ti = Math.floor(y / TILE) * m.w + Math.floor(x / TILE); if (R.TERRAINS[m.terrain[ti]] === 'swamp' && vis[ti]) fx.add({ x, y, vx: rnd(2, 6), vy: 0, ax: 0, ay: 0, ttl: 7000, life: 0, size: rnd(10, 18), color: 'rgba(170,200,160,0.2)', shape: 'puff', grow: 0.5 }); }
    if (sand && chance(8 * sand / n)) { const y = rnd(Y0, Y0 + H); const ti = Math.floor(y / TILE) * m.w + Math.floor((X0 + 2) / TILE); if (vis[ti]) fx.add({ x: X0 - 4, y, vx: rnd(40, 70), vy: rnd(-2, 2), ax: 0, ay: 0, ttl: 6000, life: 0, size: 1.2, color: 'rgba(240,220,160,0.55)', shape: 'spark', shrink: false, fade: false }); }
    // над травой — по сезону: летом редкий лист, осенью листопад, зимой снег, весной лепестки садов
    const se = seasonOf(st);
    if (grass && se && se.snow > 0 && chance(40 * se.snow * grass / n)) fx.add({ x: rnd(X0, X0 + W), y: Y0 - 4, vx: rnd(-8, 8), vy: rnd(18, 34), ax: 0, ay: 0, ttl: 14000, life: 0, size: rnd(0.8, 1.6), color: 'rgba(255,255,255,0.85)', shape: 'dot', shrink: false, fade: false, sway: true });
    if (grass && se && se.id === 'spring' && chance(9 * se.bloom * grass / n)) fx.add({ x: rnd(X0, X0 + W), y: Y0 - 4, vx: rnd(4, 12), vy: rnd(8, 15), ax: 0, ay: 0, ttl: 16000, life: 0, size: rnd(0.9, 1.4), color: ['#fbe0ea', '#f4b8cc', '#ffffff'][Math.floor(Math.random() * 3)], shape: 'dot', shrink: false, fade: false, sway: true });
    const leafRate = !se ? 2.5 : se.id === 'winter' ? 0 : se.id === 'autumn' ? 3 + se.leaves * 14 : 1.5 + se.leaves * 5;
    const LC = se && se.id === 'autumn' ? ['#e0a02a', '#d06a26', '#b8401e', '#ecc444', '#a8741c'] : ['#5cb84a', '#a67c1c', '#e8792b'];
    if (grass && leafRate && chance(leafRate * grass / n)) fx.add({ x: rnd(X0, X0 + W), y: Y0 - 4, vx: rnd(6, 16), vy: rnd(14, 24), ax: 0, ay: 0, ttl: 14000, life: 0, size: rnd(1.2, 2), color: LC[Math.floor(Math.random() * LC.length)], shape: 'square', shrink: false, fade: false, sway: true });
    // дым из труб: города и шахты в кадре
    for (const id in st.objects) {
      const o = st.objects[id]; if ((o.z || 0) !== V.layer) continue;
      if (o.type !== 'town' && o.type !== 'mine') continue;
      if (o.x < view.x0 || o.x > view.x1 || o.y < view.y0 || o.y > view.y1 || !vis[o.y * m.w + o.x]) continue;
      const px = o.x * TILE + 16, py = o.y * TILE + 32;
      if (o.type === 'town') {   // рисованный город: дым из труб своей ступени отстройки (meta.smoke; у улья и подземелья его нет)
        const TM = H3.Vec && H3.Vec.meta(townSprite(st.towns[o.townId]));
        if (TM && TM.m.smoke) {
          for (const sm of TM.m.smoke) { if (!chance(sm.rate || 6)) continue; const [sx, sy] = metaAt(TM, px, py - 2, sm.at); fx.add({ x: sx + rnd(-1, 1), y: sy, vx: rnd(3, 8), vy: -rnd(6, 12), ax: 0, ay: 0, ttl: 2600, life: 0, size: rnd(2, 3.5), color: 'rgba(' + sm.c + ',0.32)', shape: 'puff', grow: 1.6 }); }
          continue;
        }
      }
      const M = o.type === 'mine' && H3.Vec && H3.Vec.meta(mineSprite(st, o));
      if (M) {   // у рисованной шахты дым идёт из своих мест: труба лаборатории, жерла серы; у штольни и лесопилки его нет
        for (const sm of M.m.smoke || []) {
          if (!chance(sm.rate || 2.5)) continue;
          const [sx, sy] = metaAt(M, px, py, sm.at), b = sm.big || 1;
          fx.add({ x: sx + rnd(-1, 1), y: sy, vx: rnd(1, 5), vy: -rnd(6, 11), ax: 0, ay: 0, ttl: 2600, life: 0, size: rnd(1.6, 2.8) * b, color: 'rgba(' + sm.c + ',0.4)', shape: 'puff', grow: 1.5 });
        }
        continue;
      }
      if (!chance(o.type === 'town' ? 6 : 2.5)) continue;
      const [sx, sy] = o.type === 'town' ? [px - 6 + rnd(-2, 2), py - 42] : [px + 7, py - 22];
      fx.add({ x: sx, y: sy, vx: rnd(3, 8), vy: -rnd(6, 12), ax: 0, ay: 0, ttl: 2600, life: 0, size: rnd(2, 3.5), color: 'rgba(200,200,210,0.32)', shape: 'puff', grow: 1.6 });
    }
    fx.S.bounds = { w: m.w * TILE, h: m.h * TILE };
  }
  /** Вечером и ранним утром в окнах городов и жилищ загорается свет. */
  function drawLights(ctx, st, items, ts) {
    if (V.layer) return;
    const night = NIGHT[(st.day - 1) % 7]; if (!night) return;
    const flick = 0.85 + 0.15 * Math.sin(ts / 170);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const it of items) {
      const o = it.o; if (!o || (H3.CityLab&&H3.CityLab.owns(st,o)&&H3.CityLab.ready())) continue;
      let spots = null;
      const px = o.x * TILE + 16, py = o.y * TILE + 32;
      if (o.type === 'town') { const TM = H3.Vec && H3.Vec.meta(townSprite(st.towns[o.townId])); spots = TM && TM.m.lights ? TM.m.lights.map(p => metaAt(TM, px, py - 2, p)) : [[px - 12, py - 26], [px + 10, py - 30], [px - 2, py - 18], [px + 16, py - 14]]; }
      else if (o.type === 'dwelling') { const DM = H3.Vec && H3.Vec.meta(dwellSprite(o)); spots = DM && DM.m.lights ? DM.m.lights.map(p => metaAt(DM, px, py, p)) : [[px - 4, py - 12], [px + 5, py - 10]]; }
      else if (o.type === 'tavern' || o.type === 'witch_hut' || o.type === 'seer_hut') spots = [[px - 4, py - 12], [px + 5, py - 10]];
      else if (o.type === 'mine') { const M = H3.Vec && H3.Vec.meta(mineSprite(st, o)); spots = M ? (M.m.lights || []).map(p => metaAt(M, px, py, p)) : [[px + 1, py - 8]]; }
      else if (o.type === 'keymaster') spots = [[px, py - 8]];
      if (!spots) continue;
      for (const [x, y] of spots) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, 12);
        g.addColorStop(0, 'rgba(255,200,110,' + (0.85 * night * flick).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,160,60,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 12, y - 12, 24, 24);
        ctx.fillStyle = 'rgba(255,240,180,' + (0.95 * night).toFixed(2) + ')'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 2);
      }
    }
    ctx.restore();
  }
  function drawHero(ctx, st, h, px, py, ts) {
    const color = st.players[h.owner].color;
    const x = px * TILE + 16, y = py * TILE + heroGround();
    if(H3.RiderLab&&H3.RiderLab.active(st,V.layer,h)){const R=H3.RiderLab,m=matrix(),dir=R.facing(h,V.anim,m);R.draw(ctx,x,y,dir,color,R.walkFrame(h,V.anim,m,dir));return;}
    const walking = !!(V.anim && V.anim.hero.id === h.id);
    const ao = { t: ts, phase: An.phaseOf(h.id), dir: h.facing === 'l' ? -1 : 1, moving: walking, key: h.id, rate: An.rateOf('hero_' + h.cls) };
    // живая карта: скакун идёт не шагом, а скачкой; цикл короче на быстрой анимации
    if (walking && live()) ao.gallop = V.anim.dur <= 45 ? 160 : 210;
    const a = An.state(ao); ao.st = a;
    if (h.boat) {
      // под парусом: герой стоит в лодке, лодка покачивается на волне
      const bob = Math.sin(ts / 520 + An.phaseOf(h.id)) * 1.5;
      Sp.draw(ctx, 'boat', x, y + 4 + bob, 1, h.facing === 'l');
      const bo = { t: ts, phase: An.phaseOf(h.id), idle: true, key: h.id + ':boat', rate: An.rateOf('hero_' + h.cls) }; bo.st = An.state(bo);
      An.draw(ctx, 'hero_' + h.cls, x, y - 4 + bob, 1, h.facing === 'l', bo, Sp.teamTint(color));
    } else {
      // мягкое пятно под ногами: падающая тень уже нарисована общим проходом
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, 9 - Math.max(0, -a.dy) * 0.25, 3, 0, 0, Math.PI * 2); ctx.fill();
      An.draw(ctx, 'hero_' + h.cls, x, y, 1, h.facing === 'l', ao, Sp.teamTint(color));
    }
    drawFlag(ctx, x + (h.facing === 'l' ? -13 : 8), y - 30, color, true);
    if (h.owner === st.turn && h.move <= 0 && !V.anim) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 8, y + 1, 16, 2); }
  }
  function drawPath(ctx, sel) {
    const p = V.path; if (!p || !p.length) return;
    let prev = [sel.x, sel.y];
    for (let i = 0; i < p.length; i++) {
      const s = p[i], cx = s.x * TILE + 16, cy = s.y * TILE + 16;
      const col = s.turn === 0 ? '#9be07f' : s.turn === 1 ? '#f1cf74' : '#ff9a7a';
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.moveTo(prev[0] * TILE + 16, prev[1] * TILE + 16); ctx.lineTo(cx, cy); ctx.stroke(); ctx.globalAlpha = 1;
      const last = i === p.length - 1, turnEdge = i > 0 && p[i - 1].turn !== s.turn;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, last ? 6 : 3, 0, Math.PI * 2); ctx.fill();
      if (last || turnEdge) { ctx.fillStyle = '#000'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(s.turn + 1), cx, cy + 3); }
      prev = [s.x, s.y];
    }
    if (V.pending && isTouch()) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(V.pending[0] * TILE + 2, V.pending[1] * TILE + 2, TILE - 4, TILE - 4); }
  }
  const entranceForCache = new WeakMap();
  function deliveryMarkers(st) {
    const herd = st.goals?.win?.find(g => g.type === 'escort_herd');
    if (herd) return [{ point: st.towns[herd.townId], label: 'Ворота для стада' }];
    const goal = st.goals?.win?.find(g => g.type === 'deliver_artifact');
    if (!goal) return [];
    const cache = st.objects[goal.objId];
    if (!cache) return [{ point: st.towns[goal.townId], label: 'Стартовый город' }];
    const markers = [{ point: cache, label: 'Тайник · ' + AR.get(goal.art).name }];
    if (cache.z) {
      if (!entranceForCache.has(cache)) {
        const gates = Object.values(st.objects).filter(o => o.type === 'subter_gate' && !o.z);
        gates.sort((a, b) => Math.hypot(a.x - cache.x, a.y - cache.y) - Math.hypot(b.x - cache.x, b.y - cache.y));
        entranceForCache.set(cache, gates[0]);
      }
      const gate = entranceForCache.get(cache);
      if (gate) markers.push({ point: gate, label: 'Вход в подземелье' });
    }
    return markers;
  }
  function castleTargets(st) {
    const remaining = Object.values(st.towns).filter(t => t.owner !== st.turn);
    const enemies = remaining.filter(t => t.owner >= 0);
    return enemies.length ? enemies : remaining;
  }
  function castleLabel(town) {
    return (town.owner < 0 ? 'Нейтральный замок' : 'Вражеский замок') + ' · ' + town.name;
  }
  function focusCastle(town) {
    V.trackedCastle = town.id;
    if (V.miniOpen && window.innerWidth < 900) toggleMini(false);
    setLayer(town.z || 0);
    centerOn(town.x, town.y);
    V.dirty = true;
  }
  function drawDeliveryMarkers(ctx, st, scale, mini) {
    const points = deliveryMarkers(st);
    if (!st.players[st.turn].isAI) {
      const targets = castleTargets(st);
      const town = targets.length === 1 ? targets[0] : targets.find(t => t.id === V.trackedCastle);
      for (const goal of st.goals?.win || []) {
        if (goal.capitalOf == null) continue;
        const target = st.towns[goal.townId];
        if (target.owner !== 0) points.push({ point: target, label: target.name });
      }
      if (town && !points.some(p => p.point === town)) points.push({ point: town, label: castleLabel(town) });
    }
    if (!V.layer && st.levels[0].passForts) for (const t of Object.values(st.towns)) {
      if (t.pass && S.visible(st, st.turn, t.pass.x, t.pass.y, 0)) points.push({ point: t.pass, label: 'Перевал' });
    }
    for (const { point, label } of points) {
      if ((point.z || 0) !== V.layer) continue;
      const x = (point.x + 0.5) * scale, y = (point.y + 0.5) * scale;
      const r = mini ? 5 : TILE * 0.48;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
      ctx.strokeStyle = '#281907'; ctx.lineWidth = mini ? 4 : 5; ctx.stroke();
      ctx.strokeStyle = '#ffdf60'; ctx.lineWidth = mini ? 2 : 3; ctx.stroke();
      if (!mini) {
        ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4;
        ctx.strokeStyle = '#281907'; ctx.strokeText(label, x, y - r - 5);
        ctx.fillStyle = '#fff2a5'; ctx.fillText(label, x, y - r - 5);
      }
      ctx.restore();
    }
  }
  function drawMini(st, me) {
    if (!V.miniOpen) return;
    if (!V.miniDirty && V.miniFrame === st.day + ':' + Object.keys(st.objects).length + ':' + me) { /* перерисовываем кадр вьюпорта */ }
    T.renderMini(st, me, V.miniCanvas, V.layer);
    const mc = V.mini, mctx = mc.getContext('2d');
    const m = S.lvl(st, V.layer);
    mctx.imageSmoothingEnabled = false;
    mctx.fillStyle = '#000'; mctx.fillRect(0, 0, mc.width, mc.height);
    const scale = Math.min(mc.width / m.w, mc.height / m.h);
    mctx.drawImage(V.miniCanvas, 0, 0, m.w * scale, m.h * scale);
    if (V.layer) { // подпись слоя, чтобы не путаться, где находишься
      mctx.fillStyle = 'rgba(0,0,0,0.55)'; mctx.fillRect(0, 0, 62, 13);
      mctx.fillStyle = '#e0c070'; mctx.font = '10px sans-serif'; mctx.fillText('подземелье', 3, 10);
    }
    const z = V.cam.z;
    mctx.strokeStyle = '#fff'; mctx.lineWidth = 1;
    if(projected()){const ps=worldCorners();mctx.beginPath();ps.forEach(([x,y],i)=>{if(i)mctx.lineTo(x/TILE*scale,y/TILE*scale);else mctx.moveTo(x/TILE*scale,y/TILE*scale);});mctx.closePath();mctx.stroke();}
    else mctx.strokeRect(V.cam.x / TILE * scale, V.cam.y / TILE * scale, V.w / z / TILE * scale, V.h / z / TILE * scale);
    drawDeliveryMarkers(mctx, st, scale, true);
  }

  /* ---------- боковая панель ---------- */
  function renderSidebar() {
    const st = V.state, G = H3.Game; if (!st) return;
    const p = st.players[st.turn];
    const inc = p.income || S.playerIncome(st, p.id);
    // изменившийся ресурс вспыхивает: доход и трата видны, не разглядывая цифры
    const prev = V.prevRes && V.prevRes.pid === p.id ? V.prevRes.res : null;
    UI.$('#resbar').innerHTML = U.RES.map(r => {
      const cls = prev && p.res[r] !== prev[r] ? (p.res[r] > prev[r] ? ' class="res-up"' : ' class="res-down"') : '';
      return '<span' + cls + ' title="' + UI.esc(O.RES_NAMES[r]) + ': +' + (inc[r] || 0) + ' в день">' + UI.resIcon(r) + '<b>' + U.fmt(p.res[r]) + '</b></span>';
    }).join('') + '<span class="muted" title="Доход в день">' + UI.icon('ic_day') + '+' + U.fmt(inc.gold) + '</span>';
    const wx = weatherName(st);
    const wkShort = st.week && st.week.short ? ' · ' + st.week.short : '';
    const sea = H3.Season ? ' · ' + H3.Season.of(st.day).name : '';   // «Месяц 2, неделя 1, день 3 · осень · …»
    UI.$('#datebar').textContent = S.dateStr(st.day) + sea + ' · ' + T.daylight(st.day).name + (wx ? ' · ' + wx : '') + wkShort + (p.daysWithoutTown ? ' · без города: ' + p.daysWithoutTown + '/7' : '');
    V.prevRes = { pid: p.id, res: Object.assign({}, p.res) };
    const sel = G.selected();
    const hp = UI.$('#heroPanel');
    if (sel) {
      const pr = R.heroPrimary(sel), mm = R.heroMaxMove(sel), mana = R.heroMaxMana(sel);
      hp.innerHTML = '<div class="hp-head">' + UI.heroPortrait(sel, 2) + '<div class="grow"><b class="w">' + UI.esc(sel.name) + '</b> <span class="muted">' + sel.level + ' ур.</span>'
        + '<div class="hp-stats"><span title="Атака">' + UI.icon('ic_att') + pr.att + '</span><span title="Защита">' + UI.icon('ic_def') + pr.def + '</span><span title="Сила магии">' + UI.icon('ic_pow') + pr.pow + '</span><span title="Знание">' + UI.icon('ic_kno') + pr.kno + '</span><span title="Мана">' + UI.icon('ic_mana') + sel.mana + '/' + mana + '</span><span title="Ход">' + UI.icon('ic_move') + Math.round(sel.move) + '</span></div>'
        + '<div class="bar" title="Очки движения ' + Math.round(sel.move) + ' / ' + mm + '"><div style="width:' + Math.round(100 * sel.move / mm) + '%"></div></div></div></div>'
        + UI.armyHtml(sel.army);
      hp.onclick = () => G.openHero(sel);
    } else { hp.innerHTML = '<div class="muted center small">Выбери героя или город</div>'; hp.onclick = null; }
    // лента героев и городов: портрет + полоска хода
    const ol = UI.$('#objList'); ol.innerHTML = '';
    for (const h of S.heroesOf(st, p.id)) {
      const d = UI.el('div', 'obj' + (sel && sel.id === h.id ? ' sel' : '') + (h.move < 100 ? ' done' : ''), UI.icon(h.portrait, 1) + '<div class="bar"><div style="width:' + Math.round(100 * h.move / R.heroMaxMove(h)) + '%"></div></div>'); d.title = h.name + ' (' + Math.round(h.move) + ' очков движения)';
      d.onclick = () => { if (sel && sel.id === h.id) { G.openHero(h); return; } G.selectHero(h.id); centerOn(h.x, h.y); }; ol.appendChild(d);
    }
    for (const t of S.townsOf(st, p.id)) {
      const d = UI.el('div', 'obj' + (t.builtToday ? ' done' : ''), UI.icon(townSprite(t), 1)); d.title = t.name + (t.builtToday ? ' (сегодня уже строили)' : '');
      d.onclick = () => { centerOn(t.x, t.y); G.openTown(t); }; ol.appendChild(d);
    }
    const ab = UI.$('#advButtons'); ab.innerHTML = '';
    const btn = (label, fn, cls, title) => { const b = UI.el('button', cls || '', label); b.onclick = () => { H3.Audio.play('click'); fn(); }; if (title) b.title = title; ab.appendChild(b); return b; };
    btn(UI.icon('ic_end_turn') + '<span class="lbl"> Конец хода</span>', () => G.endTurn(), 'primary wide', 'Конец хода (E)');
    btn(UI.icon('ic_hero'), () => G.nextHero(), '', 'Следующий герой (H)');
    // рядом стоит свой герой — обмен армией и артефактами без траты очков движения
    const mate = sel && S.heroesOf(st, p.id).find(h => h.id !== sel.id && (h.z || 0) === (sel.z || 0) && nextTo(h, sel.x, sel.y));
    if (mate) btn(UI.icon('ic_exchange'), () => G.meetHero(sel, mate), '', 'Обмен с героем ' + mate.name);
    const town = sel && H3.Adventure.townOfHero(st, sel);
    btn(UI.icon('ic_town'), () => { const t = town || S.townsOf(st, p.id)[0]; if (t) G.openTown(t); }, '', 'Город (T)');
    btn(UI.icon('ic_spellbook'), () => G.openSpellbook(), '', 'Книга заклинаний (C)');
    btn(UI.icon('ic_crown'), () => H3.Kingdom.open(), '', 'Королевство (K)');
    btn(UI.icon('ic_flag'), () => toggleMini(), V.miniOpen ? 'on' : '', 'Карта и журнал (M)');
    btn(UI.icon('ic_save'), () => G.openMenu(), '', 'Меню');
    const lg = UI.$('#log'); lg.innerHTML = st.log.filter(l => l.p === undefined || l.p === -1 || l.p === st.turn).slice(-40).map(l => '<div class="' + l.cls + '">' + UI.esc(l.text) + '</div>').join(''); lg.scrollTop = lg.scrollHeight;
    V.dirty = true;
  }
  /** Миникарта с журналом — всплывающая панель; на широком экране открыта сразу. */
  function toggleMini(force) {
    V.miniOpen = force === undefined ? !V.miniOpen : !!force;
    UI.$('#miniWrap').classList.toggle('hidden', !V.miniOpen);
    const b = UI.$('#advButtons'); if (b) { const btns = b.querySelectorAll('button'); if (btns[5]) btns[5].classList.toggle('on', V.miniOpen); }
    V.dirty = true;
  }

  H3.AdvView = { clampCam, castleTargets, castleLabel, focusCastle, deliveryMarkers, init, setState, invalidate, resize, centerOn, setLayer, layerCanvas, animateMove, renderSidebar, previewPath, V, describe, drawFlag, drawObject, toggleMini, weatherOf };
})(typeof window !== 'undefined' ? window : globalThis);
