/* ============================================================================
   data/campaign.js — кампании: цепочки сценариев с переносом героя.

   Кампания: { id, name, desc, faction, hero?, prologue, epilogue, scenarios }.
     faction — главная фракция (обложка, цвет карты кампании);
     hero — главный герой кампании, только для портрета на обложке
       (стартового героя задаёт поле hero сценария);
     prologue — завязка всей кампании (1–3 предложения), epilogue — чем всё кончилось.
     carryProtagonist — переносить стартового героя сценария, если он выжил.

   Сценарий = настройки генерации карты + цели + брифинг. Цели можно задавать
   шаблоном (`of: 'enemy'`) — конкретные id подставятся после генерации карты.
   carry — правила переноса ИЗ прошлого сценария В этот:
     { hero: false } — прошлый герой не приходит, начинаем с чистого;
     { army: 'none' | 'part' | 'full' } — армию набираешь заново / половина каждого отряда,
       не больше трёх / всё войско целиком;
     { arts: false } — артефакты, рюкзак и машины остались в прошлом;
     { levelCap: N } — уровень срезается до N.
   Умолчание, если поле не задано: герой, половина армии, артефакты.
   hero — стартовый герой игрока (id), foes — фракции противников по порядку
   (кого не хватило — случайные из оставшихся).
   sea — сколько на карте воды: 'wide' — море обязательно и вдоль двух краёв,
   'none' — без морской полосы (озёра по шуму остаются, но лодок и верфей нет),
   по умолчанию как в обычной партии: четверть карт без моря.
   story — { intro: [{ who, text }], outro: [...] }: реплики до карты и после победы;
     who — id героя из heroes.js (портрет и имя, можно вражеского) или 'narrator' (летописец).
   bonus — 2–3 награды на выбор перед стартом (виды — как у хижины провидца:
     gold, res, creatures, artifact, spell, primary, xp; плюс { kind: 'building', building } —
     постройка фракции сценария, ставится бесплатно в стартовом городе с недостающими требованиями).
   events — [{ day, who, text, give?, foe? }]: сюжетные события по дням (day ≥ 2);
     give — награда игроку, foe: { cid, n } — подкрепление первому противнику.
   Цели сверх старых: hero_level { level }, flag_mines { n }, army { cid, n },
   defeat_monster { cid, n } — «хозяин» карты, особый отряд вдали от игрока.
   ========================================================================== */
(function (root) {
  'use strict';
  const H3 = root.H3 || (root.H3 = {});

  const N = 'narrator';
  const say = (who, text) => ({ who, text });

  const LIST = [
    {
      id: 'erathia',
      name: 'Возвращение в Эрафию',
      desc: 'Пять сценариев: от родного удела до столицы врага. Герой переходит из карты в карту вместе с армией и артефактами.',
      faction: 'castle', hero: 'orrin',
      prologue: 'Рыцарь Оррин вернулся из заморского похода и не узнал Эрафию: её растащили по кускам соседи, и в каждом уделе теперь чужой хозяин.',
      epilogue: 'Над столицей снова знамёна Эрафии. Корону Оррин отдал тем, кто умеет её носить, а себе оставил клинок предков — на всякий случай.',
      scenarios: [
        {
          id: 'e1', name: 'Родной удел',
          brief: 'Соседний барон объявил ваши земли своими. Разберитесь с ним, пока не подтянулись его союзники.',
          size: 'S', seed: 1101, faction: 'castle', opponents: 1, difficulty: 'easy',
          goals: { win: [{ type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'Родной удел встречает Оррина чужим флагом над воротами. Соседний барон решил, что хозяин уже не вернётся.'),
              say('orrin', 'Кто поднял чужое знамя над моим домом, тот его и снимет. Сам — или его снимут вместе с ним.'),
            ],
            outro: [say('orrin', 'Удел снова наш. Барон перед смертью бормотал про союзников на севере — значит, это только начало.')],
          },
          bonus: [{ kind: 'creatures', cid: 'griffin', n: 5 }, { kind: 'artifact', art: 'equestrian_gloves' }, { kind: 'building', building: 'dwell_2' }],
          events: [
            { day: 3, who: N, text: 'Крестьяне прознали, что вернулся законный хозяин, и принесли что смогли.', give: { kind: 'gold', amount: 1500 } },
            { day: 10, who: N, text: 'Барон нанял степных наездников — последнее, на что хватило его казны.', foe: { cid: 'wolf_rider', n: 10 } },
          ],
        },
        {
          id: 'e2', name: 'Тесный проход',
          brief: 'Дорога на север перекрыта заставой. Возьмите вражеский город — и путь открыт. Держитесь: у вас на всё три недели. С прошлой карты дошла половина войска.',
          carry: { army: 'part' },
          size: 'S', seed: 1102, faction: 'castle', opponents: 1, difficulty: 'normal',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 21 }] },
          story: {
            intro: [
              say('orrin', 'Застава держит единственную дорогу на север. Через три недели перевал завалит снегом — и поход кончится, не начавшись.'),
              say('valeska', 'Я сходила на разведку. Их комендант трус — ударишь быстро, и ворота откроются сами.'),
            ],
            outro: [say('orrin', 'Застава наша, дорога открыта. Дальше пойдём по чужим землям — а чужие земли кормят плохо.')],
          },
          bonus: [{ kind: 'creatures', cid: 'marksman', n: 10 }, { kind: 'artifact', art: 'boots_speed' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 7, who: N, text: 'Лазутчик донёс: к заставе подошли наёмники-волчатники.', foe: { cid: 'wolf_raider', n: 12 } },
            { day: 14, who: 'valeska', text: 'На перевале уже метёт. У нас неделя, не больше.' },
          ],
        },
        {
          id: 'e3', name: 'Казна похода',
          brief: 'Войну кормит золото. Наберите казну — и армию можно будет собрать где угодно. С вами половина прежнего войска.',
          carry: { army: 'part' },
          size: 'M', seed: 1103, faction: 'castle', opponents: 2, difficulty: 'normal',
          goals: { win: [{ type: 'gather', res: 'gold', amount: 60000 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('caitlin', 'Армии не воюют на молитвах. Дайте мне шахты и рынок — и я дам вам войско.'),
              say('orrin', 'Шестьдесят тысяч. Сколько бы ни стоила столица, заплатим сполна.'),
            ],
            outro: [say('caitlin', 'Казна полна. Теперь любой город продаст нам хоть грифонов, хоть совесть.')],
          },
          bonus: [{ kind: 'creatures', cid: 'monk', n: 6 }, { kind: 'artifact', art: 'necklace_swiftness' }, { kind: 'building', building: 'hall_2' }],
          events: [
            { day: 5, who: 'caitlin', text: 'Купцы из соседнего города дали в долг под честное слово рыцаря.', give: { kind: 'gold', amount: 3000 } },
            { day: 21, who: N, text: 'Соседи поняли, зачем вы копите золото, и собирают войско против казны.', foe: { cid: 'cyclops', n: 6 } },
          ],
        },
        {
          id: 'e4', name: 'Клинок предков',
          brief: 'В подземелья спускаются налегке: войско остаётся наверху, с вами только свита из местных. Найдите клинок и не потеряйте героя — без него поход кончится.',
          carry: { army: 'none' },
          size: 'M', seed: 1104, faction: 'castle', opponents: 2, difficulty: 'normal',
          goals: { win: [{ type: 'find_artifact', art: 'titan_gladius' }, { type: 'kill_all' }],
            lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'Клинок основателя рода лежит там, куда не доходит солнце. В тесных ходах толпа только мешает.'),
              say('orrin', 'Прадед спустился сюда с сотней, а вернулся один — но с победой. Посмотрим, чем кончится у меня.'),
            ],
            outro: [say('orrin', 'Гладиус тяжелее, чем кажется. Ничего, рука привыкнет — как раз к столице.')],
          },
          bonus: [{ kind: 'creatures', cid: 'crusader', n: 8 }, { kind: 'spell', spell: 'stone_skin' }, { kind: 'res', res: 'gems', amount: 10 }],
          events: [
            { day: 4, who: N, text: 'В часовне у входа в подземелье ждали монахи. Они пойдут с вами.', give: { kind: 'creatures', cid: 'monk', n: 5 } },
            { day: 12, who: N, text: 'Из глубины поднялись минотавры-стражи и примкнули к врагу.', foe: { cid: 'minotaur', n: 8 } },
          ],
        },
        {
          id: 'e5', name: 'Столица',
          brief: 'Последний бой. Все города на карте должны стать вашими. Из похода с вами вернулась половина войска.',
          carry: { army: 'part' },
          size: 'L', seed: 1105, faction: 'castle', opponents: 3, difficulty: 'hard',
          goals: { win: [{ type: 'capture_all_towns' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('orrin', 'Столица. Здесь всё началось, здесь и кончится. Каждый город на карте должен поднять наш флаг.'),
              say('adela', 'Эрафия помнит своих. Я благословлю каждого, кто пойдёт на штурм.'),
            ],
            outro: [say(N, 'Ворота столицы открылись изнутри: горожане сами сняли засов. Эрафия снова одна.')],
          },
          bonus: [{ kind: 'creatures', cid: 'angel', n: 2 }, { kind: 'artifact', art: 'armor_wonder' }, { kind: 'building', building: 'citadel' }],
          events: [
            { day: 7, who: 'adela', text: 'Монастыри прислали добровольцев.', give: { kind: 'creatures', cid: 'zealot', n: 8 } },
            { day: 21, who: N, text: 'Враги поняли, что поодиночке не выстоять, и стягивают войска.', foe: { cid: 'cyclops_king', n: 8 } },
          ],
        },
      ],
    },
    {
      id: 'necro',
      name: 'Тень Некрополиса',
      desc: 'Пять сценариев за Некрополис: от одинокого паладина у ворот склепа до войны со всем живым. Каждый сценарий — своё условие: убить, выстоять, отстроить, найти, истребить.',
      faction: 'necropolis', hero: 'vidomina',
      prologue: 'Видомину похоронили заживо за то, что она слишком много знала о смерти. Через сто лет она решила поделиться знаниями.',
      epilogue: 'Живые королевства пали одно за другим. Видомина не празднует: мёртвым спешить некуда, впереди у них вечность.',
      scenarios: [
        {
          id: 'n1', name: 'Пробуждение',
          brief: 'Паладин Эрафии пришёл сжечь ваш склеп. Упокойте его — остальные разбегутся сами.',
          size: 'S', seed: 1201, faction: 'necropolis', hero: 'vidomina', foes: ['castle'], opponents: 1, difficulty: 'easy',
          goals: { win: [{ type: 'defeat_hero', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'Паладин с факелом стоит у ворот склепа. Он пришёл сжечь то, что давно умерло.'),
              say('vidomina', 'Как мило. Он думает, огонь меня пугает. Встретим гостя — и оставим у себя навсегда.'),
            ],
            outro: [say('vidomina', 'Паладин встанет к утру. Не таким, как раньше, но встанет.')],
          },
          bonus: [{ kind: 'creatures', cid: 'skeleton', n: 20 }, { kind: 'spell', spell: 'death_ripple' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 4, who: N, text: 'На старом погосте что-то шевелится — у Видомины прибавилось слуг.', give: { kind: 'creatures', cid: 'walking_dead', n: 10 } },
            { day: 9, who: N, text: 'Орден прислал паладину крестоносцев.', foe: { cid: 'crusader', n: 6 } },
          ],
        },
        {
          id: 'n2', name: 'Осада',
          brief: 'Эльфы Оплота пришли под стены. Продержитесь четыре недели — подойдут ваши легионы. Потеряете город — потеряете всё. Вся ваша нежить успела отойти за стены.',
          carry: { army: 'full' },
          size: 'S', seed: 1202, faction: 'necropolis', hero: 'vidomina', foes: ['rampart'], opponents: 1, difficulty: 'normal',
          goals: { win: [{ type: 'survive', days: 28 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'lose_town', of: 'mine' }] },
          story: {
            intro: [
              say('kyrre', 'Мы вырубим эту гниль под корень. Четыре недели — и от вашего склепа останутся одни кости.'),
              say('vidomina', 'Кости — это как раз моё. Спасибо за подарок.'),
            ],
            outro: [say('vidomina', 'Легионы подошли. Эльфы ушли в лес — те, кто успел уйти.')],
          },
          bonus: [{ kind: 'creatures', cid: 'wight', n: 8 }, { kind: 'artifact', art: 'shield_yawning_dead' }, { kind: 'building', building: 'citadel' }],
          events: [
            { day: 8, who: N, text: 'Эльфы подтянули к стенам древних стражей леса.', foe: { cid: 'dendroid_soldier', n: 8 } },
            { day: 15, who: N, text: 'С кладбищ за рекой пробрались первые легионеры.', give: { kind: 'creatures', cid: 'zombie', n: 15 } },
          ],
        },
        {
          id: 'n3', name: 'Кости и золото',
          brief: 'Мёртвым тоже нужна столица. Отстройте Капитолий за восемь недель — варвары и ящеры не дадут спокойно копить. От осады уцелела половина легионов.',
          carry: { army: 'part' },
          size: 'M', seed: 1203, faction: 'necropolis', hero: 'vidomina', foes: ['stronghold', 'fortress'], opponents: 2, difficulty: 'normal',
          goals: { win: [{ type: 'build', building: 'hall_4' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 56 }] },
          story: {
            intro: [
              say('vidomina', 'Мёртвые не едят и не спят, но казну им тоже подавай. Нужен Капитолий — и нужен быстро.'),
              say('crag_hack', 'Кости и золото? Кости оставь себе. Золото мы заберём.'),
            ],
            outro: [say('vidomina', 'Капитолий стоит. Теперь у мёртвых есть столица, а у живых — повод бояться.')],
          },
          bonus: [{ kind: 'creatures', cid: 'vampire', n: 6 }, { kind: 'artifact', art: 'rib_cage' }, { kind: 'gold', amount: 5000 }],
          events: [
            { day: 10, who: N, text: 'Старый некромант отдал вам свои сбережения — в обмен на обещание поднять его, когда придёт срок.', give: { kind: 'gold', amount: 3000 } },
            { day: 28, who: 'crag_hack', text: 'Огры-маги готовы. Идём ломать их стройку!', foe: { cid: 'ogre_mage', n: 8 } },
          ],
        },
        {
          id: 'n4', name: 'Корона лича',
          brief: 'За короной идут одни: свита остаётся наверху, реликвии сданы в склеп. Достаньте Шлем-череп сами — без вас поход рассыплется в прах.',
          carry: { army: 'none', arts: false },
          size: 'M', seed: 1204, faction: 'necropolis', hero: 'vidomina', foes: ['tower', 'dungeon'], opponents: 2, difficulty: 'hard',
          goals: { win: [{ type: 'find_artifact', art: 'skull_helmet' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'Шлем-череп носил первый лич. Он лежит в гробнице, куда даже нежить входит поодиночке.'),
              say('deemer', 'Корону лича ищут многие. Находят немногие. Возвращаются... ну, ты поняла.'),
            ],
            outro: [say('vidomina', 'Шлем холодный, как само время. Теперь меня слушаются даже чужие мертвецы.')],
          },
          bonus: [{ kind: 'creatures', cid: 'vampire_lord', n: 4 }, { kind: 'spell', spell: 'animate_dead' }, { kind: 'res', res: 'mercury', amount: 10 }],
          events: [
            { day: 5, who: N, text: 'Старые скелеты-стражи гробницы признали хозяйку.', give: { kind: 'creatures', cid: 'skeleton_warrior', n: 20 } },
            { day: 12, who: N, text: 'Маги Башни разбудили стражей-наг.', foe: { cid: 'naga', n: 4 } },
          ],
        },
        {
          id: 'n5', name: 'Живые против мёртвых',
          brief: 'Три королевства живых объединились против вас. Никаких сроков и условий: остаться должны только мёртвые. С вами половина легионов, поднятых в подземельях.',
          carry: { army: 'part' },
          size: 'L', seed: 1205, faction: 'necropolis', hero: 'vidomina', foes: ['castle', 'rampart', 'tower'], opponents: 3, difficulty: 'hard',
          goals: { win: [{ type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'Эрафия, Оплот и Башня впервые за сто лет договорились. Договорились против вас.'),
              say('vidomina', 'Три королевства — три кладбища. Люблю, когда живые экономят мне время.'),
            ],
            outro: [say('vidomina', 'Тишина. Никто не кричит, никто не молится. Наконец-то порядок.')],
          },
          bonus: [{ kind: 'creatures', cid: 'bone_dragon', n: 3 }, { kind: 'artifact', art: 'cape_velocity' }, { kind: 'building', building: 'dwell_4' }],
          events: [
            { day: 7, who: N, text: 'Эрафия прислала архангелов. Живые любят крылатых.', foe: { cid: 'archangel', n: 2 } },
            { day: 14, who: N, text: 'Павшие в прошлых битвах поднялись и ищут хозяйку.', give: { kind: 'creatures', cid: 'black_knight', n: 3 } },
          ],
        },
      ],
    },
    {
      id: 'cove',
      name: 'Флаг над бухтой',
      desc: 'Пять сценариев за Бухту: от краденой стоянки до архипелага под одним флагом. Море на всех картах, и половина дороги идёт по воде.',
      faction: 'cove', hero: 'corkes',
      prologue: 'Коркес украл корабль, бухту и имя. Корабль и бухту ещё можно вернуть — имя уже прижилось.',
      epilogue: 'Над архипелагом один флаг — с костью и монетой. Коркес так и не выучил морской устав: он его написал.',
      scenarios: [
        {
          id: 'c1', name: 'Своя стоянка',
          brief: 'У вас один корабль и бухта, которую вы ни у кого не спрашивали. Береговой барон пришёл вешать — объясните ему, что бухта уже занята.',
          size: 'S', seed: 1301, faction: 'cove', hero: 'corkes', foes: ['castle'], opponents: 1, difficulty: 'easy', sea: 'wide',
          goals: { win: [{ type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'Береговой барон пришёл с виселицей и указом. Указ длинный, виселица короткая.'),
              say('corkes', 'Скажите барону, что бухта занята. Не поймёт — скажем громче, из пушек.'),
            ],
            outro: [say('corkes', 'Барон ушёл вплавь. Бухта наша, а виселицу пустим на дрова.')],
          },
          bonus: [{ kind: 'creatures', cid: 'pirate', n: 8 }, { kind: 'artifact', art: 'clover_fortune' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 3, who: N, text: 'К бухте прибило бочку рома и матросов при ней. Матросы решили остаться.', give: { kind: 'creatures', cid: 'crew_mate', n: 8 } },
            { day: 9, who: N, text: 'Барон выписал из столицы стрелков.', foe: { cid: 'marksman', n: 10 } },
          ],
        },
        {
          id: 'c2', name: 'Чужой порт',
          brief: 'Соседний капитан сдаёт вашу бухту за долю. Возьмите его порт, пока он не привёл покупателей: четыре недели — и вас тут не ждут. С прошлой стоянки ушла половина команды.',
          carry: { army: 'part' },
          size: 'S', seed: 1321, faction: 'cove', hero: 'corkes', foes: ['cove'], opponents: 1, difficulty: 'normal', sea: 'wide',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 28 }] },
          story: {
            intro: [
              say('corkes', 'Сосед продал нашу бухту за долю. Посмотрим, сколько он выручит за свой порт.'),
              say('illor', 'Ничего личного, Коркес. Море — это торговля.'),
            ],
            outro: [say('corkes', 'Порт наш. Продавец сбежал на шлюпке — пусть торгует с чайками.')],
          },
          bonus: [{ kind: 'creatures', cid: 'corsair', n: 6 }, { kind: 'artifact', art: 'necklace_swiftness' }, { kind: 'res', res: 'wood', amount: 15 }],
          events: [
            { day: 6, who: N, text: 'Портовые грузчики недовольны хозяином и шепчут, где слабые ворота.', give: { kind: 'gold', amount: 2000 } },
            { day: 14, who: 'illor', text: 'Морские ведьмы берут дорого, но отрабатывают.', foe: { cid: 'sea_witch', n: 6 } },
          ],
        },
        {
          id: 'c3', name: 'Доля команды',
          brief: 'Команда ходит за долей, а не за идею. Наберите казну и кристаллы на новые корабли — и вас будут слушать. С вами половина команды.',
          carry: { army: 'part' },
          size: 'M', seed: 1303, faction: 'cove', hero: 'corkes', foes: ['dungeon', 'tower'], opponents: 2, difficulty: 'normal', sea: 'wide',
          goals: { win: [{ type: 'gather', res: 'gold', amount: 50000 }, { type: 'gather', res: 'crystal', amount: 40 }],
            lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('corkes', 'Команда ходит за долей, а не за красивые глаза. Нужны золото и кристаллы на новые корабли.'),
              say('casmetra', 'Кристаллы есть у магов Башни и у тёмных из глубин. Вежливо спросить не выйдет.'),
            ],
            outro: [say('corkes', 'Трюмы полны. Теперь меня слушают даже те, кто раньше слушал только ветер.')],
          },
          bonus: [{ kind: 'creatures', cid: 'nix', n: 4 }, { kind: 'artifact', art: 'ring_vitality' }, { kind: 'res', res: 'crystal', amount: 10 }],
          events: [
            { day: 8, who: 'casmetra', text: 'Торговец с юга платит кристаллами за молчание о своём грузе. Я согласилась.', give: { kind: 'res', res: 'crystal', amount: 5 } },
            { day: 20, who: N, text: 'Тёмные прознали про ваши трюмы и спустили мантикор.', foe: { cid: 'manticore', n: 6 } },
          ],
        },
        {
          id: 'c4', name: 'Компас на дне',
          brief: 'Адмирал, что знал все проходы архипелага, лежит на дне затопленных гротов вместе со своим компасом. За ним идут налегке: команда и добыча остаются в бухте. Утонете — искать будет некому.',
          carry: { army: 'none', arts: false },
          size: 'M', seed: 1306, faction: 'cove', hero: 'corkes', foes: ['fortress', 'necropolis'], opponents: 2, difficulty: 'hard', sea: 'wide',
          goals: { win: [{ type: 'find_artifact', art: 'drowned_compass' }, { type: 'kill_all' }],
            lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'Адмирал утонул со всем флотом, а его компас до сих пор показывает туда, куда надо.'),
              say('corkes', 'Идём налегке. Утопленникам лишний груз ни к чему — а мы пока не утопленники.'),
            ],
            outro: [say('corkes', 'Стрелка дрожит и смотрит прямо на архипелаг. Похоже, адмирал хочет реванша — моими руками.')],
          },
          bonus: [{ kind: 'creatures', cid: 'seaman', n: 12 }, { kind: 'spell', spell: 'ice_bolt' }, { kind: 'gold', amount: 4000 }],
          events: [
            { day: 5, who: N, text: 'Смотритель маяка отдал карту гротов — неточную, но лучше, чем ничего.', give: { kind: 'xp', amount: 1500 } },
            { day: 12, who: N, text: 'Ящеры выпустили в гроты гидр.', foe: { cid: 'hydra', n: 3 } },
          ],
        },
        {
          id: 'c5', name: 'Флаг над архипелагом',
          brief: 'С компасом проходы знаете только вы. Три державы держат острова — заберите все города, чтобы над архипелагом остался один флаг. С вами половина команды.',
          carry: { army: 'part' },
          size: 'L', seed: 1305, faction: 'cove', hero: 'corkes', foes: ['castle', 'tower', 'fortress'], opponents: 3, difficulty: 'hard', sea: 'wide',
          goals: { win: [{ type: 'capture_all_towns' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('corkes', 'Три державы делят острова, как пирог. Пора им узнать, что пирог — мой.'),
              say('anabel', 'Я поведу второй корабль. С компасом пройдём там, где их флоты сядут на мель.'),
            ],
            outro: [say('corkes', 'Все порты подняли мой флаг. Надо придумать ему гимн — короткий и громкий.')],
          },
          bonus: [{ kind: 'creatures', cid: 'haspid', n: 2 }, { kind: 'artifact', art: 'cape_velocity' }, { kind: 'building', building: 'citadel' }],
          events: [
            { day: 7, who: 'anabel', text: 'Контрабандисты с дальних островов привели свою команду.', give: { kind: 'creatures', cid: 'corsair', n: 10 } },
            { day: 21, who: N, text: 'Эрафия прислала на острова тяжёлую конницу.', foe: { cid: 'champion', n: 6 } },
          ],
        },
      ],
    },
    {
      id: 'inferno',
      name: 'Договор с пламенем',
      desc: 'Пять сценариев за Инферно: еретик Ксайрон исполняет договор, подписанный кровью. Шахты, охотники на демонов, архангелы у врат и легион, достойный Владыки.',
      faction: 'inferno', hero: 'xyron',
      prologue: 'Еретик Ксайрон подписал договор кровью: мир наверху в обмен на душу. Срок — пока горит свеча в его кабинете. Свеча уже зажжена.',
      epilogue: 'Договор исполнен, и Ксайрон наконец прочёл мелкий шрифт: душа отходит победителю. Победителем был он сам — и пламя это вполне устроило.',
      scenarios: [
        {
          id: 'i1', name: 'Разлом',
          brief: 'Разлом открыт, но огню нужно топливо. Возьмите под себя пять шахт — сера и ртуть сами потекут в пекло. Или просто сожгите всех, кто мешает.',
          size: 'S', seed: 1401, faction: 'inferno', hero: 'xyron', foes: ['castle'], opponents: 1, difficulty: 'easy', sea: 'none',
          goals: { win: [{ type: 'flag_mines', n: 5 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('xyron', 'Первый шаг по чужой траве — и она уже дымится. Мне нравится этот мир.'),
              say(N, 'Вокруг разлома — рудники Эрафии. Договор требует платы: огню нужно топливо.'),
            ],
            outro: [say('xyron', 'Шахты дымят, бесы довольны. Владыка прислал записку: «Неплохо для начала». Он не хвалит зря.')],
          },
          bonus: [{ kind: 'creatures', cid: 'hell_hound', n: 6 }, { kind: 'artifact', art: 'petrified_breastplate' }, { kind: 'res', res: 'mercury', amount: 8 }],
          events: [
            { day: 3, who: N, text: 'Из разлома выбрались бесы — договор держит слово.', give: { kind: 'creatures', cid: 'imp', n: 20 } },
            { day: 10, who: 'valeska', text: 'Мечники, к разлому! Эту дыру надо закрыть, пока из неё не полезло что похуже.', foe: { cid: 'swordsman', n: 8 } },
          ],
        },
        {
          id: 'i2', name: 'Охотник на демонов',
          brief: 'Эрафия прислала святой отряд охотиться на демонов. Одолейте его вожака — остальные разбегутся. Тянуть нельзя: через пять недель к нему подойдёт весь орден. С вами половина прежней свиты.',
          carry: { army: 'part' },
          size: 'S', seed: 1402, faction: 'inferno', hero: 'xyron', foes: ['castle'], opponents: 1, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'defeat_hero', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 35 }] },
          story: {
            intro: [
              say('adela', 'Я знаю, что ты подписал, Ксайрон. Такие договоры рвут вместе с подписавшим.'),
              say('xyron', 'Святая женщина, а грозит, как бес. Сожгу её охотников — а там и до неё дойдёт.'),
            ],
            outro: [say('xyron', 'Святой отряд сгорел. Орден ещё не знает — пусть узнает от дыма.')],
          },
          bonus: [{ kind: 'creatures', cid: 'magog', n: 10 }, { kind: 'spell', spell: 'fireball' }, { kind: 'building', building: 'dwell_3' }],
          events: [
            { day: 6, who: N, text: 'Сельский староста принёс серу — лишь бы огонь обошёл его деревню.', give: { kind: 'res', res: 'sulfur', amount: 6 } },
            { day: 14, who: 'adela', text: 'Братья по вере, отряд ждёт вас!', foe: { cid: 'zealot', n: 8 } },
          ],
        },
        {
          id: 'i3', name: 'Врата монастыря',
          brief: 'Дорогу вглубь Эрафии стерегут три архангела у монастырских врат. Пока они стоят, огонь дальше не пройдёт. Сломайте их — или выжгите всех вокруг. С вами половина войска.',
          carry: { army: 'part' },
          size: 'M', seed: 1403, faction: 'inferno', hero: 'xyron', foes: ['castle', 'rampart'], opponents: 2, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'defeat_monster', cid: 'archangel', n: 3 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'Над монастырём стоят три архангела. Они не спят, не едят и не торгуются.'),
              say('xyron', 'Всё, что не торгуется, горит. Проверим, горят ли перья.'),
            ],
            outro: [say('xyron', 'Врата открыты. Перья, как выяснилось, горят отлично — только пахнут хуже серы.')],
          },
          bonus: [{ kind: 'creatures', cid: 'efreet', n: 3 }, { kind: 'artifact', art: 'sword_hellfire' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 8, who: 'caitlin', text: 'Монастырь не падёт. Казна Эрафии оплатит каждого всадника в его защиту.', foe: { cid: 'cavalier', n: 5 } },
            { day: 15, who: N, text: 'Бесы нашли в развалинах часовни золото, забытое монахами.', give: { kind: 'gold', amount: 4000 } },
          ],
        },
        {
          id: 'i4', name: 'Легион',
          brief: 'Владыка требует армию, достойную договора: десять султанов ифритов в одном войске. Старые отряды ушли в пекло на переплавку — легион собирают заново. На всё двенадцать недель.',
          carry: { army: 'none' },
          size: 'M', seed: 1404, faction: 'inferno', hero: 'xyron', foes: ['tower', 'rampart'], opponents: 2, difficulty: 'hard', sea: 'none',
          goals: { win: [{ type: 'army', cid: 'efreet_sultan', n: 10 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 84 }] },
          story: {
            intro: [
              say('xyron', 'Султаны ифритов служат только тем, у кого есть Замок и терпение. Замок я построю. Терпения нет.'),
              say('solmyr', 'Маги Башни видят, что ты строишь, еретик. Закончить мы тебе не дадим.'),
            ],
            outro: [say('xyron', 'Десять султанов, и каждый смотрит на меня, как на ужин. Владыка доволен — значит, пора в последний поход.')],
          },
          bonus: [{ kind: 'creatures', cid: 'pit_fiend', n: 8 }, { kind: 'spell', spell: 'inferno' }, { kind: 'building', building: 'citadel' }],
          events: [
            { day: 7, who: N, text: 'Из разлома пришли первые ифриты — пока не султаны, но пылают исправно.', give: { kind: 'creatures', cid: 'efreet', n: 2 } },
            { day: 28, who: 'solmyr', text: 'Титаны проснулись. Посмотрим, как горит камень.', foe: { cid: 'titan', n: 2 } },
            { day: 56, who: N, text: 'Свеча в кабинете Ксайрона оплыла наполовину.' },
          ],
        },
        {
          id: 'i5', name: 'Последняя свеча',
          brief: 'Три королевства встали стеной между огнём и миром. Все города на карте должны стать вашими. Падёт Ксайрон — сгорит и договор. С вами половина легиона.',
          carry: { army: 'part' },
          size: 'L', seed: 1405, faction: 'inferno', hero: 'xyron', foes: ['castle', 'tower', 'rampart'], opponents: 3, difficulty: 'hard', sea: 'none',
          goals: { win: [{ type: 'capture_all_towns' }], lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'Свеча оплыла почти до конца. Эрафия, Башня и Оплот собрали всё, что у них было.'),
              say('xyron', 'Прекрасно. Все враги в одном месте — экономия на дороге.'),
            ],
            outro: [say('xyron', 'Последний город сдался, свеча догорела. Владыка протянул руку за моей душой — и обжёгся.')],
          },
          bonus: [{ kind: 'creatures', cid: 'arch_devil', n: 2 }, { kind: 'artifact', art: 'boots_polarity' }, { kind: 'gold', amount: 10000 }],
          events: [
            { day: 7, who: 'adela', text: 'Небеса услышали Эрафию. Архангелы, ко мне!', foe: { cid: 'archangel', n: 2 } },
            { day: 21, who: N, text: 'Бесы принесли из пекла подарок Владыки. Жест щедрый — и подозрительный.', give: { kind: 'primary', stat: 'pow', value: 2 } },
          ],
        },
      ],
    },
    {
      id: 'dungeon',
      name: 'Интриги глубин',
      desc: 'Пять сценариев за Подземелье: изгнанный повелитель Шакти возвращается в Совет. Тоннели, драконье гнездо, шахты Совета и трон, который охраняет предатель.',
      faction: 'dungeon', hero: 'shakti',
      prologue: 'Совет Подземелья изгнал Шакти за то, что он победил слишком громко. Чернокнижник Димер занял его место и зря думает, что изгнанники не возвращаются.',
      epilogue: 'Совет собрался вновь — в полном составе, кроме Димера. Шакти сел во главе стола и первым делом велел укоротить стол.',
      scenarios: [
        {
          id: 'd1', name: 'Изгнанник',
          brief: 'Шакти изгнали без войска и без имени. Имя возвращают делом: поднимите героя до пятого уровня — или вычистите тоннели от всех, кто в них живёт.',
          size: 'S', seed: 1501, faction: 'dungeon', hero: 'shakti', foes: ['fortress'], opponents: 1, difficulty: 'easy', sea: 'none',
          goals: { win: [{ type: 'hero_level', level: 5 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'В тоннеле для неудачников Шакти ждала горстка троглодитов. Они тоже были неудачниками.'),
              say('shakti', 'Совет забыл, кто выиграл им последнюю войну. Напомню. Громко.'),
            ],
            outro: [say('shakti', 'Тоннели мои, троглодиты зовут меня вождём. Для начала неплохо.')],
          },
          bonus: [{ kind: 'creatures', cid: 'infernal_troglodyte', n: 15 }, { kind: 'artifact', art: 'centaur_axe' }, { kind: 'building', building: 'dwell_2' }],
          events: [
            { day: 4, who: N, text: 'Ещё два десятка изгнанников услышали, что в тоннеле объявился вожак.', give: { kind: 'creatures', cid: 'troglodyte', n: 20 } },
            { day: 10, who: 'tazar', text: 'Ящеры не пустят чужаков в свои болота. Даже подземных.', foe: { cid: 'lizard_warrior', n: 12 } },
          ],
        },
        {
          id: 'd2', name: 'Шёпот в тоннелях',
          brief: 'Димер посадил в город у выхода из тоннелей своего ставленника. Возьмите город за четыре недели, пока его не укрепили. С вами половина отряда.',
          carry: { army: 'part' },
          size: 'S', seed: 1502, faction: 'dungeon', hero: 'shakti', foes: ['dungeon'], opponents: 1, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 28 }] },
          story: {
            intro: [
              say('deemer', 'Шакти жив? Досадно. Передайте ему, что город у выхода из тоннелей — мой. Навсегда.'),
              say('shakti', 'Навсегда — это до четверга. Собирайтесь.'),
            ],
            outro: [say('shakti', 'Город наш. Ставленник сбежал к Димеру с донесением — пусть несёт. Мне и нужно, чтобы в Совете знали.')],
          },
          bonus: [{ kind: 'creatures', cid: 'harpy_hag', n: 10 }, { kind: 'artifact', art: 'necklace_swiftness' }, { kind: 'res', res: 'sulfur', amount: 8 }],
          events: [
            { day: 5, who: N, text: 'Медузы из соседней пещеры предложили услуги — за будущую долю.', give: { kind: 'creatures', cid: 'medusa', n: 5 } },
            { day: 14, who: 'deemer', text: 'Держи минотавров. И не смей проиграть.', foe: { cid: 'minotaur_king', n: 5 } },
          ],
        },
        {
          id: 'd3', name: 'Драконье гнездо',
          brief: 'Закон Совета: кто одолеет чёрных драконов глубин, тот и говорит в Совете первым. Четыре дракона ждут в гнезде. Победите их — или всех, кто придёт за ними. С вами половина войска.',
          carry: { army: 'part' },
          size: 'M', seed: 1503, faction: 'dungeon', hero: 'shakti', foes: ['stronghold', 'fortress'], opponents: 2, difficulty: 'normal',
          goals: { win: [{ type: 'defeat_monster', cid: 'black_dragon', n: 4 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'Гнездо в сердце глубин. Четыре чёрных дракона — старше Совета и злее его.'),
              say('shakti', 'Закон древний, но понятный. Побил дракона — говоришь. Не побил — становишься обедом.'),
            ],
            outro: [say('shakti', 'Драконы пали. Закон есть закон: теперь Совет обязан меня выслушать. Или хотя бы сделать вид.')],
          },
          bonus: [{ kind: 'creatures', cid: 'scorpicore', n: 4 }, { kind: 'artifact', art: 'ogre_targ' }, { kind: 'building', building: 'citadel' }],
          events: [
            { day: 7, who: 'crag_hack', text: 'Драконья чешуя хорошо продаётся. Парни, в гнездо — вперёд подземных!', foe: { cid: 'cyclops', n: 6 } },
            { day: 16, who: N, text: 'Бехолдеры видели гнездо и показали тропу в обход засад.', give: { kind: 'xp', amount: 2000 } },
          ],
        },
        {
          id: 'd4', name: 'Золото Совета',
          brief: 'Совет держится на шахтах. Заберите себе дюжину — и Совет будет держаться на вас. Димер это понимает и бросит против вас всех. На всё десять недель, прежнее войско — наполовину.',
          carry: { army: 'part' },
          size: 'M', seed: 1504, faction: 'dungeon', hero: 'shakti', foes: ['dungeon', 'tower'], opponents: 2, difficulty: 'hard',
          goals: { win: [{ type: 'flag_mines', n: 12 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 70 }] },
          story: {
            intro: [
              say('deemer', 'Ты убил драконов, но Совет голосует золотом. А золото — у меня.'),
              say('shakti', 'Золото лежит в шахтах. Шахты стоят на земле. Землю я забирать умею.'),
            ],
            outro: [say('alamar', 'Двенадцать шахт — и половина Совета уже пишет тебе письма, Шакти. Вторая половина пишет завещания.')],
          },
          bonus: [{ kind: 'creatures', cid: 'evil_eye', n: 12 }, { kind: 'artifact', art: 'boots_speed' }, { kind: 'res', res: 'ore', amount: 20 }],
          events: [
            { day: 10, who: 'alamar', text: 'Я долго выбирал, чью сторону занять. Держи — в знак будущей дружбы.', give: { kind: 'spell', spell: 'resurrection' } },
            { day: 30, who: 'deemer', text: 'Откройте клетки. Пусть красные драконы разберутся с выскочкой.', foe: { cid: 'red_dragon', n: 2 } },
          ],
        },
        {
          id: 'd5', name: 'Трон глубин',
          brief: 'Димер позвал на помощь наземных — в глубинах за такое казнят. Возьмите его город, где заседает Совет, или сотрите с карты всех. Падёт Шакти — падёт и мятеж. С вами половина войска.',
          carry: { army: 'part' },
          size: 'L', seed: 1505, faction: 'dungeon', hero: 'shakti', foes: ['dungeon', 'castle', 'rampart'], opponents: 3, difficulty: 'hard',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'Над залом Совета висит знамя Эрафии. Такого в глубинах не видели тысячу лет.'),
              say('deemer', 'Союзники нужны тем, кто умеет считать. Ты, Шакти, умеешь только бить.'),
              say('shakti', 'Тогда посчитай, сколько тебе осталось.'),
            ],
            outro: [say('shakti', 'Трон холодный и неудобный. Самое место для того, кто не собирается на нём засиживаться.')],
          },
          bonus: [{ kind: 'creatures', cid: 'red_dragon', n: 2 }, { kind: 'artifact', art: 'pendant_courage' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 7, who: 'deemer', text: 'Тюрьмы открыты. Королевы медуз теперь служат мне.', foe: { cid: 'medusa_queen', n: 10 } },
            { day: 20, who: 'gunnar', text: 'Повелители устали от Димера. Мы с тобой, Шакти.', give: { kind: 'creatures', cid: 'minotaur_king', n: 8 } },
          ],
        },
      ],
    },
    {
      id: 'alliance',
      name: 'Клятва леса и башни',
      desc: 'Пять сценариев за Оплот и Башню по очереди: эльф Ивор и волшебник Солмир выжигают гниль, что ползёт из мёртвых земель. Герой меняется вместе с фракцией.',
      faction: 'rampart', hero: 'ivor',
      prologue: 'Мёртвая гниль ползёт по лесам Оплота, а маги Башни знают, откуда она. Эльф и волшебник принесли клятву: стоять друг за друга, пока гниль не выжжена.',
      epilogue: 'Лес снова шумит, а на шпиле Башни горит зелёный огонь в честь союза. Клятву сдержали оба — и никто не напомнил другому, что сомневался.',
      scenarios: [
        {
          id: 'a1', name: 'Пограничная роща',
          brief: 'В пограничную рощу пришла нежить и поднимает павших. Найдите того, кто её ведёт, и упокойте — или выжгите всю нежить в округе.',
          size: 'S', seed: 1601, faction: 'rampart', hero: 'ivor', foes: ['necropolis'], opponents: 1, difficulty: 'easy', sea: 'none',
          goals: { win: [{ type: 'defeat_hero', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'Листья в пограничной роще почернели за одну ночь.'),
              say(N, 'Вожак нежити оставил на дубе надпись: «Лес — это кладбище, которое ещё не знает об этом».'),
              say('ivor', 'Лесной эльф не промахивается дважды. А по тебе не промахнусь и в первый раз.'),
            ],
            outro: [say('ivor', 'Их вожак ушёл в землю, но гниль шла не от него. Солмир из Башни писал, что знает источник. Пусть теперь маги поработают.')],
          },
          bonus: [{ kind: 'creatures', cid: 'wood_elf', n: 10 }, { kind: 'artifact', art: 'clover_fortune' }, { kind: 'building', building: 'dwell_3' }],
          events: [
            { day: 3, who: N, text: 'Кентавры с опушки пришли на зов рога.', give: { kind: 'creatures', cid: 'centaur', n: 8 } },
            { day: 9, who: N, text: 'Из болота поднялись привидения.', foe: { cid: 'wight', n: 10 } },
          ],
        },
        {
          id: 'a2', name: 'Башня в метель',
          brief: 'Ивор остался беречь рощу, в деле Солмир. Нежить окружила Башню — продержитесь три недели до оттепели. Сдадите город — сдадите союз.',
          carry: { hero: false },
          size: 'S', seed: 1602, faction: 'tower', hero: 'solmyr', foes: ['necropolis'], opponents: 1, difficulty: 'normal',
          goals: { win: [{ type: 'survive', days: 21 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'lose_town', of: 'mine' }] },
          story: {
            intro: [
              say('solmyr', 'Три недели метели и мертвецы у стен. Хорошо, что молния зимой бьёт не хуже.'),
              say('isra', 'Башни падают, волшебник. Даже самые высокие.'),
            ],
            outro: [say('solmyr', 'Оттепель — мертвецы увязли в талом снегу. Пишу Ивору: гниль идёт из-под старого кургана.')],
          },
          bonus: [{ kind: 'creatures', cid: 'iron_golem', n: 8 }, { kind: 'artifact', art: 'magi_crown' }, { kind: 'building', building: 'citadel' }],
          events: [
            { day: 7, who: 'isra', text: 'Метель — лучшее время для вампиров. Вперёд.', foe: { cid: 'vampire', n: 8 } },
            { day: 14, who: 'neela', text: 'Держись, Солмир! Мои алхимики прислали горгулий — всех, что успели оживить.', give: { kind: 'creatures', cid: 'stone_gargoyle', n: 12 } },
          ],
        },
        {
          id: 'a3', name: 'Курган',
          brief: 'Снова Ивор, Солмир вернулся к себе. Печать на кургане держал шлем единорога — его украли. Верните шлем. Погибнет Ивор — лес не услышит клятву.',
          carry: { hero: false },
          size: 'M', seed: 1603, faction: 'rampart', hero: 'ivor', foes: ['necropolis', 'dungeon'], opponents: 2, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'find_artifact', art: 'unicorn_helm' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say('mephala', 'Шлем алебастрового единорога держал печать кургана веками. Кто-то его унёс.'),
              say('ivor', 'Значит, вернём. И спросим вора, зачем он ему, — не спеша и с пристрастием.'),
            ],
            outro: [say('ivor', 'Шлем на месте, печать держит. Но вор был не мертвецом: следы уходят в глубины, под Башню.')],
          },
          bonus: [{ kind: 'creatures', cid: 'dendroid_guard', n: 5 }, { kind: 'spell', spell: 'bless' }, { kind: 'res', res: 'crystal', amount: 10 }],
          events: [
            { day: 6, who: N, text: 'Единороги почуяли, что шлем ищут, и вышли из чащи.', give: { kind: 'creatures', cid: 'unicorn', n: 2 } },
            { day: 15, who: N, text: 'Над курганом поднялись личи.', foe: { cid: 'lich', n: 8 } },
          ],
        },
        {
          id: 'a4', name: 'Под Башней',
          brief: 'Чернокнижники и некроманты подняли в пещерах под Башней шесть призрачных драконов. Уничтожьте стаю, пока она не взлетела. Солмир снова в деле, Ивор ведёт эльфов своей тропой.',
          carry: { hero: false },
          size: 'M', seed: 1604, faction: 'tower', hero: 'solmyr', foes: ['dungeon', 'necropolis'], opponents: 2, difficulty: 'hard',
          goals: { win: [{ type: 'defeat_monster', cid: 'ghost_dragon', n: 6 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('solmyr', 'Шесть драконов, мёртвых и злых. Хорошая новость — молнию они не любят. Плохая — любить её им и не нужно.'),
              say('deemer', 'Башня стоит на наших пещерах. Мы просто забираем своё.'),
            ],
            outro: [say('solmyr', 'Стая рассыпалась прахом. Остался корень — их общая цитадель в мёртвых землях.')],
          },
          bonus: [{ kind: 'creatures', cid: 'master_genie', n: 6 }, { kind: 'spell', spell: 'destroy_undead' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 8, who: 'deemer', text: 'Медузы, к Башне. Камень к камню.', foe: { cid: 'medusa_queen', n: 8 } },
            { day: 18, who: 'ivor', text: 'Эльфы держат лесную тропу. Вот тебе лучники, Солмир, — клятва есть клятва.', give: { kind: 'creatures', cid: 'grand_elf', n: 12 } },
          ],
        },
        {
          id: 'a5', name: 'Мёртвая цитадель',
          brief: 'Корень гнили — цитадель, где некроманты и чернокнижники сговорились с Инферно. Возьмите её — или добейте всех союзников тьмы. Войско ведёт Ивор, Солмир при нём.',
          carry: { hero: false },
          size: 'L', seed: 1605, faction: 'rampart', hero: 'ivor', foes: ['necropolis', 'dungeon', 'inferno'], opponents: 3, difficulty: 'hard', sea: 'none',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say(N, 'Цитадель стоит на выжженной земле. Над ней кружат гарпии, под ней горит Инферно.'),
              say('ivor', 'Клятву давали двое. Исполнять её идут тысячи.'),
              say('solmyr', 'Я прикрою магией. Постарайся не стрелять мне в спину, эльф.'),
            ],
            outro: [say('ivor', 'Цитадель пала. Лес шумит, Башня светится, и никто уже не помнит, что эльфы и маги когда-то не здоровались.')],
          },
          bonus: [{ kind: 'creatures', cid: 'war_unicorn', n: 4 }, { kind: 'artifact', art: 'pendant_courage' }, { kind: 'gold', amount: 8000 }],
          events: [
            { day: 5, who: 'solmyr', text: 'Башня прислала титана. Одного — зато какого.', give: { kind: 'creatures', cid: 'titan', n: 1 } },
            { day: 20, who: 'thant', text: 'Цитадель не падёт. Встаньте, драконы!', foe: { cid: 'ghost_dragon', n: 2 } },
          ],
        },
      ],
    },
    {
      id: 'wildlands',
      name: 'Степь и топь',
      desc: 'Пять сценариев за Цитадель и Крепость по очереди: варвары Крэг Хака и ящеры Тазара против эрафийского тракта и магов Башни. Герой меняется вместе с фракцией.',
      faction: 'stronghold', hero: 'crag_hack',
      prologue: 'Эрафия прокладывает тракт через степь и болота: рыцарям нужны пастбища, магам — торф и ртуть. Варвары и ящеры никогда не дружили. Придётся начать.',
      epilogue: 'Тракт зарос ковылём и осокой. Крэг Хак и Тазар так и не подружились — зато стали соседями, которые вместе бьют чужих.',
      scenarios: [
        {
          id: 'w1', name: 'Набег',
          brief: 'Рыцари Эрафии поставили заставу на кочевой тропе. Соберите орду — двадцать пять орков в одном войске — или сметите заставу прямо сейчас.',
          size: 'S', seed: 1701, faction: 'stronghold', hero: 'crag_hack', foes: ['castle'], opponents: 1, difficulty: 'easy', sea: 'none',
          goals: { win: [{ type: 'army', cid: 'orc', n: 25 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('crag_hack', 'Рыцари говорят, степь теперь их. Степь смеётся. Я тоже.'),
              say('orrin', 'Варвары понимают только силу. Покажем им силу — пусть понимают быстрее.'),
            ],
            outro: [say('crag_hack', 'Застава горит, орда ревёт. Слышал, у болот тоже появились рыцари. Ящерам не завидую.')],
          },
          bonus: [{ kind: 'creatures', cid: 'wolf_rider', n: 10 }, { kind: 'artifact', art: 'gnoll_flail' }, { kind: 'building', building: 'dwell_3' }],
          events: [
            { day: 4, who: N, text: 'Слух о набеге прошёл по степи: гоблины из дальних кочевий пришли сами.', give: { kind: 'creatures', cid: 'goblin', n: 25 } },
            { day: 11, who: 'orrin', text: 'Кавалерия, на заставу! Покажем дикарям, что такое строй.', foe: { cid: 'cavalier', n: 4 } },
          ],
        },
        {
          id: 'w2', name: 'Топь не отдаёт',
          brief: 'Крэг Хак остался в степи, болота держит Тазар. Рыцари поставили крепость на краю топи — возьмите её за четыре недели, пока болото не замостили гатью.',
          carry: { hero: false },
          size: 'S', seed: 1702, faction: 'fortress', hero: 'tazar', foes: ['castle'], opponents: 1, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 28 }] },
          story: {
            intro: [
              say('tazar', 'Рыцари строят гати. Болото терпеливое: подождёт, пока они зайдут поглубже.'),
              say('mirlanda', 'Я прокляну их кузницы. Ты возьми ворота.'),
            ],
            outro: [say('tazar', 'Крепость наша, гать утонула. Варвары прислали гонца, зовут в союз. Воняют, но дерутся хорошо.')],
          },
          bonus: [{ kind: 'creatures', cid: 'gnoll_marauder', n: 15 }, { kind: 'spell', spell: 'slow' }, { kind: 'building', building: 'dwell_2' }],
          events: [
            { day: 5, who: N, text: 'Змии с дальних топей слетелись на шум битвы.', give: { kind: 'creatures', cid: 'serpent_fly', n: 8 } },
            { day: 13, who: N, text: 'Крестоносцы пришли укрепить гарнизон.', foe: { cid: 'crusader', n: 8 } },
          ],
        },
        {
          id: 'w3', name: 'Генерал Эрафии',
          brief: 'Эрафия прислала генерала с приказом стереть степь и топь с карт. Сломайте генерала — остальные повернут назад. Орду снова ведёт Крэг Хак, ящеры держат фланг.',
          carry: { hero: false },
          size: 'M', seed: 1703, faction: 'stronghold', hero: 'crag_hack', foes: ['castle', 'tower'], opponents: 2, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'defeat_hero', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('valeska', 'Варвары и ящеры вместе? Тем лучше — один поход вместо двух.'),
              say('crag_hack', 'Она считает нас вместе. Правильно считает: вместе нас больше.'),
            ],
            outro: [say('crag_hack', 'Генерал лежит в ковыле. Маги Башни прислали кого-то своего — значит, дальше будет магия. Ненавижу магию.')],
          },
          bonus: [{ kind: 'creatures', cid: 'ogre', n: 8 }, { kind: 'artifact', art: 'ogre_targ' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 7, who: 'tazar', text: 'Держи, степняк. Мои василиски присмотрят за твоим флангом.', give: { kind: 'creatures', cid: 'basilisk', n: 5 } },
            { day: 18, who: 'valeska', text: 'Чемпионы, к генералу!', foe: { cid: 'champion', n: 5 } },
          ],
        },
        {
          id: 'w4', name: 'Гидры хаоса',
          brief: 'Маги Башни разбудили в топях шесть гидр хаоса и натравили на деревни ящеров. Ведьма Мирланда знает, как их убить. Десять недель — потом гидры расползутся по всем болотам.',
          carry: { hero: false },
          size: 'M', seed: 1704, faction: 'fortress', hero: 'mirlanda', foes: ['tower', 'castle'], opponents: 2, difficulty: 'hard', sea: 'none',
          goals: { win: [{ type: 'defeat_monster', cid: 'chaos_hydra', n: 6 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 70 }] },
          story: {
            intro: [
              say('mirlanda', 'Гидре рубят голову — вырастают две. Значит, рубить надо быстрее, чем они растут.'),
              say('halon', 'Мы лишь приоткрыли дверь. Гидры сами решили выйти погулять.'),
            ],
            outro: [say('mirlanda', 'Топь снова тихая, гидры на дне, маги в бегах. Осталось вернуть степь степи.')],
          },
          bonus: [{ kind: 'creatures', cid: 'wyvern_monarch', n: 4 }, { kind: 'spell', spell: 'prayer' }, { kind: 'gold', amount: 6000 }],
          events: [
            { day: 6, who: N, text: 'Гнолльи вожди привели свои стаи — мстить за сожжённые деревни.', give: { kind: 'creatures', cid: 'gnoll', n: 30 } },
            { day: 20, who: 'halon', text: 'Архимаги, в топь. Посмотрим, что ведьма противопоставит науке.', foe: { cid: 'arch_mage', n: 10 } },
          ],
        },
        {
          id: 'w5', name: 'Вольная степь',
          brief: 'Эрафия и Башня собрали последний поход. Степи нужна столица, чтобы было что защищать: поставьте Капитолий за двенадцать недель. Или прогоните всех — тоже ответ. Орду ведёт Крэг Хак.',
          carry: { hero: false },
          size: 'L', seed: 1705, faction: 'stronghold', hero: 'crag_hack', foes: ['castle', 'tower', 'conflux'], opponents: 3, difficulty: 'hard', sea: 'none',
          goals: { win: [{ type: 'build', building: 'hall_4' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 84 }] },
          story: {
            intro: [
              say('crag_hack', 'Столица? У варваров? Ладно. Но стены будут из черепов.'),
              say('tazar', 'Ящеры привезут камень. Черепа добывай сам.'),
            ],
            outro: [say('crag_hack', 'Капитолий стоит, стены каменные — Тазар настоял. Черепа сложили у ворот. Для красоты.')],
          },
          bonus: [{ kind: 'creatures', cid: 'behemoth', n: 2 }, { kind: 'artifact', art: 'ogre_club' }, { kind: 'building', building: 'hall_2' }],
          events: [
            { day: 7, who: N, text: 'Эрафия отправила в степь ангелов.', foe: { cid: 'angel', n: 3 } },
            { day: 28, who: 'gundula', text: 'Шаманы собрали дань со всех кочевий. На стройку, вождь!', give: { kind: 'gold', amount: 6000 } },
          ],
        },
      ],
    },
    {
      id: 'conflux',
      name: 'Сопряжение',
      desc: 'Пять сценариев за Сопряжение: элементалистка Игнисса чинит мир, у которого подпилили все четыре стихии. Ртуть, прилив, безумные фениксы, испытание огнём и последняя битва планов.',
      faction: 'conflux', hero: 'ignissa',
      prologue: 'Четыре стихии держат мир, как ножки стола. Кто-то подпилил все четыре. Игнисса, дитя огня, пошла выяснять — кто и зачем.',
      epilogue: 'Планы снова в равновесии, стихии спорят только между собой. Игнисса вернулась в огонь, но теперь каждый костёр в мире знает её имя.',
      scenarios: [
        {
          id: 'x1', name: 'Ртутный ключ',
          brief: 'Сопряжение держится на ртути — это кровь стихий, а черти Инферно пьют её вёдрами. Наберите шестьдесят мер, чтобы запечатать огненный разлом, или выгоните чертей.',
          size: 'S', seed: 1801, faction: 'conflux', hero: 'ignissa', foes: ['inferno'], opponents: 1, difficulty: 'easy', sea: 'none',
          goals: { win: [{ type: 'gather', res: 'mercury', amount: 60 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('ignissa', 'Огонь — мой брат. Но этот огонь чужой: он не греет, он жрёт.'),
              say('ash', 'Ртуть, сера, души — берём всё, что плохо лежит. Сопряжение лежит плохо.'),
            ],
            outro: [say('ignissa', 'Разлом запечатан ртутью и терпением. Но огонь был не один: вода тоже поднимается.')],
          },
          bonus: [{ kind: 'creatures', cid: 'fire_elemental', n: 5 }, { kind: 'artifact', art: 'ring_conjuring' }, { kind: 'res', res: 'mercury', amount: 8 }],
          events: [
            { day: 3, who: N, text: 'Феи заметили, что в Сопряжении снова хозяйка, и прилетели роем.', give: { kind: 'creatures', cid: 'pixie', n: 20 } },
            { day: 9, who: 'ash', text: 'Спускаю гончих. Пусть принесут мне эту девчонку.', foe: { cid: 'hell_hound', n: 10 } },
          ],
        },
        {
          id: 'x2', name: 'Прилив',
          brief: 'Водный план вышел из берегов, и пираты плывут на его волне прямо к вашему городу. Продержитесь три недели — вода отступит. Город сдавать нельзя. С вами половина войска.',
          carry: { army: 'part' },
          size: 'S', seed: 1802, faction: 'conflux', hero: 'ignissa', foes: ['cove'], opponents: 1, difficulty: 'normal', sea: 'wide',
          goals: { win: [{ type: 'survive', days: 21 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'lose_town', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'Море поднялось на три локтя за ночь. На гребне волны — чёрные паруса.'),
              say('casmetra', 'Прилив — лучшее время для грабежа. Волна сама несёт добычу к борту.'),
            ],
            outro: [say('ignissa', 'Вода ушла, пираты сидят на мели. Но водный план открыли нарочно. Пора найти того, кто это сделал.')],
          },
          bonus: [{ kind: 'creatures', cid: 'ice_elemental', n: 8 }, { kind: 'spell', spell: 'air_shield' }, { kind: 'building', building: 'citadel' }],
          events: [
            { day: 6, who: 'casmetra', text: 'Никсы, на берег!', foe: { cid: 'nix_warrior', n: 5 } },
            { day: 12, who: 'erdamon', text: 'Ветер на нашей стороне, Игнисса. Лови подмогу!', give: { kind: 'creatures', cid: 'storm_elemental', n: 10 } },
          ],
        },
        {
          id: 'x3', name: 'Безумные фениксы',
          brief: 'Чернокнижники глубин поймали фениксов и свели их с ума: шесть огненных птиц жгут всё, что видят. Одолейте их — или тех, кто их натравил. С вами половина войска.',
          carry: { army: 'part' },
          size: 'M', seed: 1803, faction: 'conflux', hero: 'ignissa', foes: ['dungeon', 'necropolis'], opponents: 2, difficulty: 'normal',
          goals: { win: [{ type: 'defeat_monster', cid: 'phoenix', n: 6 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('ignissa', 'Фениксы — мои родичи. Мне будет больно. Им — больнее.'),
              say('alamar', 'Птица, что восстаёт из пепла, — идеальный источник силы. Жаль, характер портится.'),
            ],
            outro: [say('ignissa', 'Фениксы сгорели и возродились — уже в своём уме. Один назвал заказчиков: мёртвые и тёмные, заодно.')],
          },
          bonus: [{ kind: 'creatures', cid: 'energy_elemental', n: 5 }, { kind: 'artifact', art: 'cape_conjuring' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 8, who: 'thunar', text: 'Земля помнит свой долг. Мои элементали — твои.', give: { kind: 'creatures', cid: 'earth_elemental', n: 4 } },
            { day: 16, who: 'alamar', text: 'Медузы, окаменить её свиту.', foe: { cid: 'medusa', n: 12 } },
          ],
        },
        {
          id: 'x4', name: 'Испытание огнём',
          brief: 'Сшить планы может только мастер: поднимите Игниссу до 14-го уровня. Испытание срезает всё выше десятого, свита ждёт на заставах. Десять недель, пока план не рассыпался.',
          carry: { army: 'none', levelCap: 10 },
          size: 'M', seed: 1804, faction: 'conflux', hero: 'ignissa', foes: ['necropolis', 'dungeon'], opponents: 2, difficulty: 'hard',
          goals: { win: [{ type: 'hero_level', level: 14 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 70 }] },
          story: {
            intro: [
              say('erdamon', 'Испытание простое: огонь забирает лишнее и оставляет суть. Если суть есть.'),
              say('ignissa', 'Не было бы сути — я бы давно погасла.'),
            ],
            outro: [say('erdamon', 'Мастер стихий. Теперь можно идти туда, где мёртвые и тёмные перекраивают планы по своим выкройкам.')],
          },
          bonus: [{ kind: 'creatures', cid: 'magic_elemental', n: 3 }, { kind: 'spell', spell: 'meteor_shower' }, { kind: 'building', building: 'guild_2' }],
          events: [
            { day: 10, who: N, text: 'Спрайты привели к Игниссе учеников с заставы: те спорят о стихиях до утра, и она учится вместе с ними.', give: { kind: 'xp', amount: 2500 } },
            { day: 30, who: N, text: 'Некрополис прислал рыцарей смерти.', foe: { cid: 'dread_knight', n: 6 } },
          ],
        },
        {
          id: 'x5', name: 'Сердце планов',
          brief: 'Мёртвые, тёмные и огненные перекраивают планы под себя. Сопряжение должно остаться ничьим — значит, их на карте быть не должно. Падёт Игнисса — стихии никто не соберёт. С вами половина войска.',
          carry: { army: 'part' },
          size: 'L', seed: 1805, faction: 'conflux', hero: 'ignissa', foes: ['necropolis', 'dungeon', 'inferno'], opponents: 3, difficulty: 'hard',
          goals: { win: [{ type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'В сердце Сопряжения сходятся все четыре плана. Сегодня там сходятся и все враги.'),
              say('ignissa', 'Огонь, вода, земля и воздух. И я. Посмотрим, кого больше.'),
            ],
            outro: [say('ignissa', 'Стихии замолчали, планы встали на место. Тишина такая, что слышно, как далеко-далеко трещит костёр.')],
          },
          bonus: [{ kind: 'creatures', cid: 'phoenix', n: 2 }, { kind: 'artifact', art: 'cyclops_tunic' }, { kind: 'res', res: 'mercury', amount: 20 }],
          events: [
            { day: 7, who: N, text: 'Некрополис поднял драконов.', foe: { cid: 'ghost_dragon', n: 3 } },
            { day: 21, who: 'pasis', text: 'Феи всех планов с тобой, Игнисса! Не смотри, что маленькие.', give: { kind: 'creatures', cid: 'sprite', n: 40 } },
          ],
        },
      ],
    },
    {
      id: 'newlands',
      name: 'Новые земли',
      desc: 'Хроника за Улей, Бастион и Фабрику: пять сценариев о материке за океаном, куда приплыли колонисты, пираты и торговец чужой землёй Тарк. Герой меняется вместе с народом.',
      faction: 'hive', hero: 'zurr',
      prologue: 'За океаном нашли материк, и первыми туда поплыли колонисты Эрафии, пираты Бухты и наёмник Тарк, готовый продать им всё, что не приколочено. На материке их не ждали. Но встретили.',
      epilogue: 'Колонисты уплыли, Тарк сидит в клетке собственной работы. Улей, лес и мастерские так и не стали друзьями — но договорились, что земля эта их.',
      scenarios: [
        {
          id: 'l1', name: 'Горящие ульи',
          brief: 'Колонисты Эрафии жгут ульи ради мёда и пашни. Рою надо вырасти: тридцать плевунов в одном войске — и чужаки не посмеют подойти. Или прогоните их сами.',
          size: 'S', seed: 1901, faction: 'hive', hero: 'zurr', foes: ['castle'], opponents: 1, difficulty: 'easy', sea: 'none',
          goals: { win: [{ type: 'army', cid: 'spitter', n: 30 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('zurr', 'Чужаки пришли с огнём. Рой помнит огонь. Рой отвечает числом.'),
              say('caitlin', 'Какие странные пчёлы. Интересно, почём их мёд за морем?'),
            ],
            outro: [say('zurr', 'Колонисты бегут к кораблям. Но на берегу их ждут не корабли, а люди в железных масках.')],
          },
          bonus: [{ kind: 'creatures', cid: 'spitter', n: 8 }, { kind: 'artifact', art: 'badge_courage' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 3, who: N, text: 'Из глубины улья вылупились новые рабочие.', give: { kind: 'creatures', cid: 'worker', n: 15 } },
            { day: 10, who: 'caitlin', text: 'Стрелки из форта, за мной. Мёд сам себя не соберёт.', foe: { cid: 'marksman', n: 12 } },
          ],
        },
        {
          id: 'l2', name: 'Люди в масках',
          brief: 'Наёмники Тарка ловят маток на продажу колонистам. Одолейте их вожака — остальные сбегут. Пять недель, потом корабль уйдёт с добычей. С вами половина роя.',
          carry: { army: 'part' },
          size: 'S', seed: 1902, faction: 'hive', hero: 'zurr', foes: ['factory'], opponents: 1, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'defeat_hero', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'timeout', days: 35 }] },
          story: {
            intro: [
              say('tark', 'Матка улья за морем стоит как замок. Ничего личного — просто арифметика.'),
              say('zurr', 'Рой тоже умеет считать. До последнего.'),
            ],
            outro: [say('zurr', 'Вожак пойман. Он сказал, что на западе Тарк ловит уже не маток, а медведей. Лес — не наша земля. Но и не его.')],
          },
          bonus: [{ kind: 'creatures', cid: 'wasp_warrior', n: 6 }, { kind: 'spell', spell: 'haste' }, { kind: 'res', res: 'gems', amount: 8 }],
          events: [
            { day: 5, who: 'melissa', text: 'Мои осы нашли их лагерь. Бери и лети.', give: { kind: 'creatures', cid: 'wasp_reaver', n: 4 } },
            { day: 14, who: 'tark', text: 'Стрелки, отработайте жалованье.', foe: { cid: 'gunslinger', n: 4 } },
          ],
        },
        {
          id: 'l3', name: 'Лесопилки',
          brief: 'Рой остался на востоке, западный лес бережёт Бастион. Чужаки валят деревья и роют руду. Егерь Ольд возвращает своё: заберите десять шахт и лесопилок — или выгоните всех.',
          carry: { hero: false },
          size: 'M', seed: 1903, faction: 'bastion', hero: 'old', foes: ['castle', 'factory'], opponents: 2, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'flag_mines', n: 10 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('old', 'Лес не продаётся. Кто рубит без спроса, тот и уходит без спроса.'),
              say('marr', 'Тотемы шепчут: чужаков много, но троп они не знают.'),
            ],
            outro: [say('old', 'Шахты наши, пилы молчат. Но ночью с севера пришёл рёв — Тарк пустил на лес что-то большое.')],
          },
          bonus: [{ kind: 'creatures', cid: 'bear', n: 3 }, { kind: 'artifact', art: 'equestrian_gloves' }, { kind: 'building', building: 'dwell_3' }],
          events: [
            { day: 6, who: N, text: 'Рыси вышли к егерю — лес помнит своих.', give: { kind: 'creatures', cid: 'lynx', n: 15 } },
            { day: 16, who: N, text: 'Колонисты прислали конницу стеречь лесопилки.', foe: { cid: 'cavalier', n: 5 } },
          ],
        },
        {
          id: 'l4', name: 'Багровые змеи',
          brief: 'Тарк разбудил багровых коатлей и выпустил на лес: шесть змеев жгут чащу с воздуха. Одолейте их, пока не сгорело всё. С Ольдом половина прежнего войска.',
          carry: { army: 'part' },
          size: 'M', seed: 1904, faction: 'bastion', hero: 'old', foes: ['factory', 'cove'], opponents: 2, difficulty: 'hard', sea: 'wide',
          goals: { win: [{ type: 'defeat_monster', cid: 'crimson_couatl', n: 6 }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }] },
          story: {
            intro: [
              say('old', 'Коатли не злые. Их злят. Тарк это умеет лучше всех.'),
              say('tark', 'Лес горит — пилить не надо. Выгодно же.'),
            ],
            outro: [say('old', 'Змеи упали в реку и остыли. Ко мне пришла Уинона из мастерских, без оружия. Говорит, Тарк предал и её.')],
          },
          bonus: [{ kind: 'creatures', cid: 'master_ranger', n: 6 }, { kind: 'spell', spell: 'fortune' }, { kind: 'building', building: 'citadel' }],
          events: [
            { day: 8, who: 'brana', text: 'Охотники с дальних заимок пришли. Будем бить змеев, когда садятся.', give: { kind: 'creatures', cid: 'ranger', n: 8 } },
            { day: 20, who: 'tark', text: 'Охотники за головами, за егерем. Плачу вдвойне.', foe: { cid: 'bounty_hunter', n: 6 } },
          ],
        },
        {
          id: 'l5', name: 'Клетка для Тарка',
          brief: 'Уинона знает мастерские Тарка изнутри, а колонисты и пираты — его покупатели и защита. Одолейте вожака его мастерских или выгоните с материка всех чужаков. Падёт Уинона — союз распадётся.',
          carry: { hero: false },
          size: 'L', seed: 1905, faction: 'factory', hero: 'wynona', foes: ['factory', 'castle', 'cove'], opponents: 3, difficulty: 'hard',
          goals: { win: [{ type: 'defeat_hero', of: 'enemy' }, { type: 'kill_all' }], lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say('wynona', 'Я строила автоматонов, чтобы пахать землю. Тарк научил их стрелять. Пора переучить.'),
              say('tark', 'Ты всегда была слишком честной для этого ремесла, Уинона.'),
            ],
            outro: [say('wynona', 'Тарк в клетке, которую сам заказывал для маток. Рой, лес и мастерские подписали договор — на коре, воске и железе.')],
          },
          bonus: [{ kind: 'creatures', cid: 'sentinel_automaton', n: 8 }, { kind: 'artifact', art: 'armor_wonder' }, { kind: 'building', building: 'special' }],
          events: [
            { day: 6, who: 'zurr', text: 'Рой помнит, кто помог. Бери наших жуков.', give: { kind: 'creatures', cid: 'ram_beetle', n: 6 } },
            { day: 14, who: 'old', text: 'Лес идёт с тобой, механикус.', give: { kind: 'creatures', cid: 'bear', n: 3 } },
            { day: 24, who: 'tark', text: 'Выпускайте последних коатлей. Всё равно платить им нечем.', foe: { cid: 'crimson_couatl', n: 2 } },
          ],
        },
      ],
    },
    {
      id: 'last-aqueduct', archived: true,
      name: 'Последний водовод',
      desc: 'Три сценария за Фабрику. Найдите припасы, удержите насосную станцию и верните долине доступ к воде.',
      faction: 'factory', hero: 'wynona',
      carryProtagonist: true,
      prologue: 'Во время засухи хозяева верхней плотины перекрыли реку и назначили цену за каждый кувшин. Механик Уинона нашла чертёж заброшенного водовода. Если его запустить, нижние поселения продержатся достаточно долго, чтобы вернуть себе плотину.',
      epilogue: 'Когда затворы подняли, первая вода ушла в общий колодец. На воротах плотины теперь висит график подачи воды, подписанный всеми поселениями долины.',
      scenarios: [
        {
          id: 'aqueduct-supplies', name: 'Запас на сухой сезон',
          brief: 'Займите три любых источника ресурсов. Дозорные из Замка охраняют подступы к старому водоводу. Берегите Уинону: только она умеет читать его чертежи.',
          size: 'S', seed: 2001, faction: 'factory', hero: 'wynona', foes: ['castle'], opponents: 1, difficulty: 'easy', sea: 'none',
          goals: { win: [{ type: 'flag_mines', n: 3 }], lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'На мельнице давно не слышно колеса. Жители разбирают его на дрова, пока Уинона ищет детали для старых насосов.'),
              say('wynona', 'Трёх источников припасов хватит, чтобы начать ремонт. Потом мне понадобится мастерская у самого водовода.'),
            ],
            outro: [say('wynona', 'Припасы собраны. Отправьте телеги к станции ночью, пока караул смотрит на дорогу к плотине.')],
          },
          bonus: [{ kind: 'creatures', cid: 'halfling', n: 12 }, { kind: 'res', res: 'wood', amount: 10 }, { kind: 'gold', amount: 1800 }],
          events: [
            { day: 4, who: N, text: 'Мельники собрали по дворам инструменты и принесли деньги на ремонт.', give: { kind: 'gold', amount: 1500 } },
          ],
        },
        {
          id: 'aqueduct-pumps', name: 'Двадцать один день',
          brief: 'Мастерам нужен 21 день, чтобы запустить насосы. Удержите стартовый город и сохраните Уинону. На станцию дошла половина прежнего войска.',
          carry: { army: 'part' },
          size: 'S', seed: 2002, faction: 'factory', hero: 'wynona', foes: ['castle'], opponents: 1, difficulty: 'normal', sea: 'none',
          goals: { win: [{ type: 'survive', days: 21 }], lose: [{ type: 'lose_all' }, { type: 'lose_town', of: 'mine' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'К мастерской стянулись семьи со всей долины. Уинона велела отдать последний запас воды детям и разметила на двери двадцать одну зарубку.'),
              say('wynona', 'Каждый вечер стирайте одну. Когда сотрём последнюю, открывайте подачу.'),
            ],
            outro: [say(N, 'Первой по трубам прошла бурая вода. К утру она стала прозрачной. Теперь долина может продержаться, пока Уинона идёт к плотине.')],
          },
          bonus: [{ kind: 'building', building: 'citadel' }, { kind: 'creatures', cid: 'automaton', n: 5 }, { kind: 'spell', spell: 'stone_skin' }],
          events: [
            { day: 6, who: N, text: 'Соседние мастерские прислали автоматонов на охрану станции.', give: { kind: 'creatures', cid: 'automaton', n: 4 } },
            { day: 12, who: N, text: 'Хозяева плотины прислали стрелков, чтобы вернуть контроль над водоводом.', foe: { cid: 'marksman', n: 9 } },
          ],
        },
        {
          id: 'aqueduct-gates', name: 'Открыть затворы',
          brief: 'Возьмите вражеский город, откуда управляют плотиной. Уинона ведёт всё войско, уцелевшее на станции. Если она падёт, поход закончится.',
          carry: { army: 'full' },
          size: 'M', seed: 2003, faction: 'factory', hero: 'wynona', foes: ['castle'], opponents: 1, difficulty: 'hard', sea: 'none',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }], lose: [{ type: 'lose_all' }, { type: 'lose_hero', of: 'mine' }] },
          story: {
            intro: [
              say(N, 'Верховья ещё держит городской гарнизон. На плотине скапливается вода, а посёлки за пределами старого водовода всё ещё стоят с пустыми вёдрами.'),
              say('wynona', 'Нам нужна крепость целиком. Если разбить управление затворами, нижнее русло затопит.'),
            ],
            outro: [say('wynona', 'Поднимайте затворы по одному. Когда вода дойдёт до мельницы, пошлите гонца: пусть соседи идут сюда решать, как делить реку.')],
          },
          bonus: [{ kind: 'creatures', cid: 'sentinel_automaton', n: 6 }, { kind: 'artifact', art: 'equestrian_gloves' }, { kind: 'gold', amount: 4500 }],
          events: [
            { day: 5, who: N, text: 'Поселения, до которых дошла вода, прислали деньги на поход.', give: { kind: 'gold', amount: 2200 } },
            { day: 14, who: N, text: 'К гарнизону верхней плотины подошёл отряд крестоносцев.', foe: { cid: 'crusader', n: 6 } },
          ],
        },
      ],
    },
    {
      id: 'aqueduct-black-water', name: 'Последний водовод — Чёрная вода',
      faction: 'factory', hero: 'wynona', carryProtagonist: true,
      desc: 'Пять эпизодов за Фабрику. По сухой трубе идут сигналы из города, который тридцать лет числится на дне водохранилища.',
      prologue: 'Ночью Уинону будит стук в умывальнике. Три коротких, два длинных. Так её мать отсчитывала смены на старой станции. Утром из трубы выпадает молочный зуб, завёрнутый в свежую газету. Дата сегодняшняя.',
      epilogue: 'На площади верхнего города ведут черту по кирпичу: досюда поднималась вода, когда открыли нижний шлюз. Год спустя рядом появляется вторая черта, пониже. Девочка из газеты приходит сюда мериться ростом.',
      scenarios: [
        {
          id: 'knock', name: 'Стук в сухой трубе', size: 'L', seed: 67101, faction: 'factory', hero: 'wynona', foes: ['factory', 'stronghold'], opponents: 2, difficulty: 'hard', sea: 'none',
          brief: 'Удерживайте шесть шахт одновременно и разбейте отряд из 24 автоматонов-стражей у дальнего оголовка. Их позиция отмечена на карте. Уинона должна выжить во всех пяти эпизодах.',
          goals: { requireAll: true, win: [{ type: 'flag_mines', n: 6 }, { type: 'defeat_monster', cid: 'sentinel_automaton', n: 24 }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'lose_all' }] },
          story: { intro: [say('wynona', 'Мы ответили в трубу. Через минуту пришла поправка: «У вас часы спешат». Там внизу кто-то дежурит.'), say(N, 'На карте ремонтников шесть питающих линий. Последняя уходит к оголовку, где заводские стражи до сих пор исполняют приказ о консервации.')],
            outro: [say(N, 'Под крышкой оголовка лежала свежая тетрадь. Последняя запись детской рукой: «Когда наверху пойдёт дождь, нас перестанут слышать».')] },
          bonus: [{ kind: 'creatures', cid: 'engineer', n: 8 }, { kind: 'artifact', art: 'equestrian_gloves' }, { kind: 'building', building: 'hall_2' }],
          events: [{ day: 5, who: N, text: 'Шахтёры пустили по сети пробный удар. Эхо вернулось дважды. Под долиной две магистрали.' }, { day: 12, who: N, text: 'С верхней плотины пришёл приказ опечатать оголовок. Частная охрана получила стрелков.', foe: { cid: 'gunslinger', n: 8 } }],
        },
        {
          id: 'air', name: 'Воздух на двадцать восемь суток', size: 'L', seed: 67102, faction: 'factory', hero: 'wynona', foes: ['stronghold', 'factory'], opponents: 2, difficulty: 'hard', carry: { army: 'part' },
          brief: 'Удержите стартовую насосную 28 дней и соберите 24 инженера в армии одного героя. Улучшенные мастерские и набор войск потребуют денег, пока враги давят на гарнизон.',
          goals: { requireAll: true, win: [{ type: 'survive', days: 28 }, { type: 'army', cid: 'engineer', n: 24 }], lose: [{ type: 'lose_town', of: 'mine' }, { type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say(N, 'Нижний город нашёл способ отвечать голосом. Диспетчер просит воздух. Из детского отделения уже вынесли свечи: слишком быстро гаснут.'), say('wynona', 'Оставлю половину команды на линии. Остальных учим менять манжету вслепую: внизу фонаря не зажжёшь.')],
            outro: [say(N, 'На двадцать девятое утро из трубы впервые потянуло хлебом. Следом пришла просьба прислать человека с компасом. План нижнего города нарисован до затопления.')] },
          bonus: [{ kind: 'building', building: 'citadel' }, { kind: 'creatures', cid: 'engineer', n: 6 }, { kind: 'gold', amount: 4500 }],
          events: [{ day: 8, who: N, text: 'Ночная смена прибыла прямо в рабочих фартуках.', give: { kind: 'creatures', cid: 'engineer', n: 4 } }, { day: 15, who: N, text: 'Вражеская колонна получила циклопов для осады компрессорной.', foe: { cid: 'cyclops', n: 10 } }, { day: 23, who: N, text: 'На дороге заметили второй обоз с боеприпасами и стрелками.', foe: { cid: 'gunslinger', n: 12 } }],
        },
        {
          id: 'courier', name: 'Обратный билет', size: 'L', seed: 67103, faction: 'factory', hero: 'wynona', foes: ['dungeon', 'cove'], opponents: 2, difficulty: 'hard', carry: { army: 'none', arts: false },
          brief: 'Новая команда проводников ждёт у входа. Найдите отмеченный на карте тайник и верните Уинону с компасом в стартовый город за 42 дня. Заранее оставьте силы для обратной дороги и обороны дома.',
          goals: { win: [{ type: 'deliver_artifact', art: 'drowned_compass' }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'lose_town', of: 'mine' }, { type: 'timeout', days: 42 }] },
          story: { intro: [say('wynona', 'Снимайте ранцы. В кабину грузового лифта входят трое и одна сумка. Войско останется у насосов.'), say(N, 'В журнале водолаза сохранился рисунок компаса. Его стрелка помнит север таким, каким он был до сдвига породы.')],
            outro: [say('wynona', 'Совместите стрелку с планом. Видите? Нижний город стоит прямо под аварийным сбросом. При следующем паводке диспетчер утопит его одним поворотом ключа.')] },
          bonus: [{ kind: 'creatures', cid: 'gunslinger', n: 6 }, { kind: 'artifact', art: 'boots_speed' }, { kind: 'spell', spell: 'haste' }],
          events: [{ day: 10, who: N, text: 'Проводники выстучали расписание патрулей. В штабе отметили безопасные часы.', give: { kind: 'xp', amount: 1200 } }, { day: 30, who: 'wynona', text: 'Двенадцать дней до конца пропуска. Компас нужен на поверхности, иначе план так и останется листом бумаги.' }],
        },
        {
          id: 'counterweight', name: 'Цена противовеса', size: 'L', seed: 67104, faction: 'factory', hero: 'wynona', foes: ['castle', 'tower', 'factory'], opponents: 3, difficulty: 'hard', carry: { army: 'part' },
          brief: 'До конца восьмой недели захватите указанный в целях город и накопите 65 руды для противовеса. Пока вы на штурме, соперники могут отбить добывающие шахты.',
          goals: { requireAll: true, win: [{ type: 'capture_town', of: 'enemy' }, { type: 'gather', res: 'ore', amount: 65 }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'timeout', days: 56 }] },
          story: { intro: [say(N, 'Верхний город согласился отменить сброс, если Уинона повернёт старый шлюз вручную. Лебёдка стоит за стенами вражеской крепости. Противовес давно переплавили на монету.'), say('wynona', 'Кузнецы отольют груз прямо у лебёдки. Каждая повозка руды, которую мы пустим на укрепления, задержит отливку.')],
            outro: [say(N, 'Лебёдка сделала первый оборот за тридцать лет. Из-под воды показалась крыша вокзала. И тут на всех трёх плотинах вспыхнул красный семафор.')] },
          bonus: [{ kind: 'res', res: 'ore', amount: 12 }, { kind: 'creatures', cid: 'sentinel_automaton', n: 8 }, { kind: 'building', building: 'hall_2' }],
          events: [{ day: 11, who: N, text: 'Монетный двор сдал старые формы. Кузнецам досталась первая партия металла.', give: { kind: 'res', res: 'ore', amount: 5 } }, { day: 25, who: N, text: 'Крепость лебёдки получила подкрепление из столицы.', foe: { cid: 'champion', n: 8 } }],
        },
        {
          id: 'last-train', name: 'Поезд со дна', size: 'XXL', seed: 67105, faction: 'factory', hero: 'wynona', foes: ['factory', 'castle', 'dungeon'], opponents: 3, difficulty: 'hard', carry: { army: 'full' }, sea: 'none',
          brief: 'На карте XXL возьмите под контроль все города и уничтожьте отмеченную стаю из 18 багровых коатлей. Поезд выйдет из тоннеля, когда все станции дадут зелёный свет и стая перестанет кружить над путями.',
          goals: { requireAll: true, win: [{ type: 'capture_all_towns' }, { type: 'defeat_monster', cid: 'crimson_couatl', n: 18 }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'lose_all' }] },
          story: { intro: [say(N, 'В нижнем городе сохранился один состав. Путь проходит через территории трёх владельцев плотин. Над последним открытым перегоном вьются коатли: на звук локомотивного свистка они слетаются кормиться.'), say('wynona', 'Я пообещала машинисту один сигнал. Пока горит хоть один красный фонарь, он останется с пассажирами под водой.')],
            outro: [say(N, 'Уинона трижды стукнула по рельсу. Из тоннеля вышел поезд с погашенными фарами. На последней платформе девочка держала пустую кружку. «Зуб дошёл?» — спросила она.')] },
          bonus: [{ kind: 'creatures', cid: 'couatl', n: 3 }, { kind: 'artifact', art: 'armor_wonder' }, { kind: 'gold', amount: 8000 }],
          events: [{ day: 10, who: N, text: 'Машинист просит мел для детей. В ответном вагоне ремонтники прислали механиков.', give: { kind: 'creatures', cid: 'engineer', n: 12 } }, { day: 22, who: N, text: 'Верхняя плотина расконсервировала боевых автоматонов.', foe: { cid: 'sentinel_automaton', n: 22 } }, { day: 36, who: N, text: 'Последняя запись в путевом журнале: все места заняты. Машинист ждёт сигнала.' }],
        },
      ],
    },
    {
      id: 'antler-bell', name: 'Колокол линяет', faction: 'bastion', hero: 'ivka', carryProtagonist: true,
      desc: 'Пять эпизодов за Бастион. Каждую осень олени идут на звон. В этом году колокол перенесли за городскую стену и продали места на охоту.',
      prologue: 'В сторожку Ивки постучал мальчик с оленьим рогом. В развилке застрял латунный номерок. «Папе дали такой же. Сказали, по нему выдадут зверя». На обороте мелко выбили дату и номер ворот.',
      epilogue: 'Весной мальчик пришёл с пустыми руками. В роще за стеной лежали сброшенные рога. Он перевернул один, другой, третий. Ивка молча ждала. «Я забыл, какой у нас был номер», — сказал он наконец и побежал смотреть на телят.',
      scenarios: [
        {
          id: 'wrong-tracks', name: 'Копыта задом наперёд', size: 'M', seed: 89201, faction: 'bastion', hero: 'ivka', foes: ['necropolis'], opponents: 1, difficulty: 'normal', sea: 'none',
          brief: 'Соберите у одного героя 16 лесников и разбейте отмеченный отряд из 28 призраков. Для найма лесников улучшите Сторожку следопытов. Ивка должна выжить во всех пяти главах.',
          goals: { requireAll: true, win: [{ type: 'army', cid: 'forester', n: 16 }, { type: 'defeat_monster', cid: 'wight', n: 28 }], lose: [{ type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say('ivka', 'Посмотри, где у следа глубже пятка. Сюда шли люди на ходулях. Стадо ушло в другую сторону.'), say(N, 'За людьми двигались прозрачные загонщики. Они проходили сквозь деревья, а верёвку между ними приходилось обходить даже птицам.')],
            outro: [say(N, 'Лесники смотали верёвку. На каждом узле болталась квитанция за место у ворот. Первую выписали за девять лет до рождения Ивки.')] },
          bonus: [{ kind: 'creatures', cid: 'forester', n: 4 }, { kind: 'building', building: 'hall_2' }, { kind: 'spell', spell: 'haste' }],
          events: [{ day: 8, who: 'ivka', text: 'Нашли ходули. Левая на палец короче. Посмотрим, кто на ярмарке хромает.' }],
        },
        {
          id: 'limping-bidder', name: 'Человек с двумя билетами', size: 'M', seed: 89202, faction: 'bastion', hero: 'ivka', foes: ['castle','cove'], opponents: 2, difficulty: 'hard', carry: { army: 'part' }, sea: 'none',
          brief: 'До конца пятой недели разбейте вражеского героя, указанного в целях. Стартовый город должен уцелеть. Решите, сколько лесников взять в погоню и сколько оставить в гарнизоне.',
          goals: { win: [{ type: 'defeat_hero', of: 'enemy' }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'lose_town', of: 'mine' }, { type: 'timeout', days: 35 }] },
          story: { intro: [say(N, 'Хромой распорядитель выкупил два места. Одно себе, второе дочери. Услышав про верёвку, он подсадил девочку на прилавок и ускакал с книгой покупателей.'), say('ivka', 'Оставьте кого-нибудь с девочкой. К закату на ярмарку придут те, кто боится увидеть в книге своё имя.')],
            outro: [say(N, 'В книге не хватало обложки. Между страницами лежал отпечаток кулона. Ивка узнала узор матери, которая когда-то держала ключи от звонницы.')] },
          bonus: [{ kind: 'artifact', art: 'equestrian_gloves' }, { kind: 'building', building: 'citadel' }, { kind: 'creatures', cid: 'tusker', n: 6 }],
          events: [{ day: 12, who: N, text: 'Покупатели сложились на охрану распорядителя.', foe: { cid: 'marksman', n: 10 } }],
        },
        {
          id: 'pledge', name: 'Вещь из ломбарда', size: 'M', seed: 89203, faction: 'bastion', hero: 'ivka', foes: ['dungeon'], opponents: 1, difficulty: 'hard', carry: { army: 'none', arts: false }, sea: 'none',
          brief: 'Ивка начинает с новым отрядом. Заберите Кулон отваги из отмеченного тайника в подземелье и лично привезите его в стартовый город за 42 дня.',
          goals: { win: [{ type: 'deliver_artifact', art: 'pendant_courage' }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'lose_town', of: 'mine' }, { type: 'timeout', days: 42 }] },
          story: { intro: [say(N, 'Под старым ломбардом у каждой ячейки было два замка. Один открывал хозяин вещи, другой — его поручитель. Ивка сунула в скважину латунный номерок. Первый замок щёлкнул.'), say('ivka', 'Когда мать заложила кулон, я ещё не родилась. Интересно, кого она назвала поручителем?')],
            outro: [say(N, 'Дома кулон согрелся. Снаружи кто-то осторожно поскрёб дверь. На пороге стояла олениха с белым ухом. Кулон раскрылся от её дыхания. Внутри на волоске висел крошечный колокольный язык.')] },
          bonus: [{ kind: 'creatures', cid: 'wolverine', n: 5 }, { kind: 'gold', amount: 4000 }, { kind: 'artifact', art: 'boots_speed' }],
          events: [{ day: 22, who: N, text: 'Олениха третью ночь спит поперёк порога сторожки. Дежурные входят через окно.' }],
        },
        {
          id: 'silent-week', name: 'Неделя без звона', size: 'M', seed: 89204, faction: 'bastion', hero: 'ivka', foes: ['tower','stronghold'], opponents: 2, difficulty: 'hard', carry: { army: 'part' }, sea: 'none',
          brief: 'Удержите стартовый город 21 день и соберите у одного героя трёх великих оленей. Для найма понадобится Оленья поляна. Короли леса тоже засчитываются.',
          goals: { requireAll: true, win: [{ type: 'survive', days: 21 }, { type: 'army', cid: 'great_stag', upgrade: 'forest_king', n: 3 }], lose: [{ type: 'lose_town', of: 'mine' }, { type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say('ivka', 'Мать звонила один раз, когда последний телёнок переходил брод. А они звонили с утра до вечера. К закату звери уже не слышали друг друга.'), say(N, 'Ивка сняла язык с волоска и завернула в шерсть. Олениха легла на будущей поляне. Первую ночь лес простоял совершенно тихо.')],
            outro: [say(N, 'Когда над поляной поднялся туман, три рогатые головы разом повернулись к городу. За стеной кто-то раскачивал пустой колокол. Звери слышали скрип оси.')] },
          bonus: [{ kind: 'res', res: 'crystal', amount: 9 }, { kind: 'gold', amount: 5500 }, { kind: 'creatures', cid: 'great_stag', n: 1 }],
          events: [{ day: 10, who: N, text: 'Лесники нашли склад соли для приманки. На вырученные деньги можно достроить поляну.', give: { kind: 'gold', amount: 3000 } }, { day: 17, who: N, text: 'Купцы наняли великанов вернуть залог.', foe: { cid: 'giant', n: 3 } }],
        },
        {
          id: 'open-gates', name: 'Впустите их живыми', size: 'L', seed: 89205, faction: 'bastion', hero: 'ivka', foes: ['castle','necropolis'], opponents: 2, difficulty: 'hard', carry: { army: 'full' }, sea: 'none',
          brief: 'Возьмите отмеченный вражеский город. Ивка должна войти туда с четырьмя живыми оленями. Великие олени и короли леса считаются вместе. Можно штурмовать другим героем, а стадо провести следом.',
          goals: { win: [{ type: 'escort_herd', n: 4 }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'timeout', days: 56 }] },
          story: { intro: [say(N, 'На стене стояли зрители с билетами. Под стеной — четыре ряда копий. За городом начиналась старая родильная роща. Олениха с белым ухом уже тяжело дышала.'), say('ivka', 'У нас восемь недель до отёла. Кто хочет драться, идёт к воротам. Кто умеет ждать, остаётся со стадом.')],
            outro: [say(N, 'Первым к оленихе сунулся билетёр. Она боднула его в живот ровно настолько, чтобы он сел. Потом весь Бастион прошёл между рядами опустевших кресел. Вечером билетёр принёс в рощу ведро воды.')] },
          bonus: [{ kind: 'creatures', cid: 'great_stag', n: 2 }, { kind: 'creatures', cid: 'cave_bear', n: 4 }, { kind: 'gold', amount: 7500 }],
          events: [{ day: 15, who: N, text: 'Лесники довели к обозу ещё одного отбившегося оленя.', give: { kind: 'creatures', cid: 'great_stag', n: 1 } }, { day: 36, who: N, text: 'Хозяева лож велели укрепить ворота. На городской службе появились чемпионы.', foe: { cid: 'champion', n: 7 } }],
        },
      ],
    },
    {
      id: 'winter-bread', name: 'Хлеб до весны', faction: 'tower', hero: 'neela', carryProtagonist: true,
      desc: 'Семь карт за Башню. Алхимик Нила ведёт обоз с мукой в осаждённый Белогорск. Городом командует её бывший учитель Халон.',
      prologue: 'Письмо Халона доставила кухарка из городского приюта. В записке было всего две строки: «Муки осталось на девять дней. Пришли столько, сколько сможешь». Нила посмотрела на женщину. Та покачала головой: «Девять дней было, когда я выходила. Я шла три».',
      epilogue: 'Весной Халон позвал Нилу в Белогорск к первому севу. У приюта она узнала ту самую кухарку с письмом. Та вынесла во двор миску, сунула Ниле ложку и подвинулась на скамье. За всю зиму они впервые спокойно пообедали вместе.',
      scenarios: [
        {
          id: 'mill', name: 'Шесть дней муки', size: 'M', seed: 92401, capitalNames: ['Мастерские Нилы', 'Мельничный посад'], faction: 'tower', hero: 'neela', foes: ['stronghold'], opponents: 1, difficulty: 'normal', sea: 'none',
          brief: 'Гонцы повезут из кладовой первый запас. Захватите Мельничный посад. Там Нила получит муку для большого обоза. Нила должна выжить во всех семи главах.',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }], lose: [{ type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say(N, 'Нила заведовала мастерскими в предгорьях. Мельник из соседнего посада мог дать ей тридцать возов муки, но вчера посад заняли солдаты князя Ратмира. Его войско уже месяц стояло под Белогорском.'), say('neela', 'До города можно довезти несколько мешков верхом. Отправь наших гонцов сейчас, пусть возьмут муку из моей кладовой. А я пойду за остальной.')],
            outro: [say(N, 'Гонцы успели вовремя. Пока шла подготовка обоза, они каждую ночь возили в Белогорск муку верхом. Этого едва хватало на жидкую кашу. Мельник вывел Нилу к реке. Вода унесла средний пролёт моста. Лошадь пройдёт по льду, гружёная телега провалится.')] },
          bonus: [{ kind: 'creatures', cid: 'master_gremlin', n: 18 }, { kind: 'spell', spell: 'haste' }, { kind: 'gold', amount: 3000 }],
        },
        {
          id: 'bridge', name: 'Мост для тридцати возов', size: 'M', seed: 92402, faction: 'tower', hero: 'neela', foes: ['stronghold'], opponents: 1, difficulty: 'normal', sea: 'none', carry: { army: 'part' },
          brief: 'Подготовьте ремонт моста. Нужны 25 единиц дерева в запасе и 12 големов у одного героя. Подойдут каменные и железные големы.',
          goals: { requireAll: true, win: [{ type: 'gather', res: 'wood', amount: 25 }, { type: 'army', cid: 'stone_golem', upgrade: 'iron_golem', n: 12 }], lose: [{ type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say(N, 'Плотник измерил пролёт. Для настила хватало сосен на том берегу. Труднее было поставить опоры: человеку подо льдом не продержаться и минуты.'), say('neela', 'Дайте мне верёвку и покажите, где дно твёрже. Мои големы могут простоять в воде до утра.')],
            outro: [say(N, 'Последней по новому мосту прошла телега с запасными колёсами. У заставы Нила велела пересчитать возы. Пока плотники работали, княжеский сотник забрал шесть первых телег и увёл с ними возчиков. Одна из пропавших лошадей принадлежала мельнику. По следу её хромой подковы он нашёл дорогу.')] },
          bonus: [{ kind: 'creatures', cid: 'stone_golem', n: 4 }, { kind: 'res', res: 'wood', amount: 6 }, { kind: 'building', building: 'hall_2' }],
        },
        {
          id: 'drivers', name: 'Шесть пропавших телег', size: 'M', seed: 92403, faction: 'tower', hero: 'neela', foes: ['stronghold'], opponents: 1, difficulty: 'hard', carry: { army: 'part' }, sea: 'none',
          brief: 'У вас 28 дней на погоню. Имя сотника Ратмира указано в целях. Разбейте его отряд. Основной обоз ждёт у вас в стартовом городе. Потеря города сорвёт погоню.',
          goals: { win: [{ type: 'defeat_hero', of: 'enemy' }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'lose_town', of: 'mine' }, { type: 'timeout', days: 28 }] },
          story: { intro: [say('neela', 'Можно отдать князю шесть телег. Но я сама нанимала этих людей. Как я потом приду к их семьям?'), say(N, 'Мельник остался охранять муку. Нила взяла отряд и пошла по следу, пока сотник не успел передать пленных князю.')],
            outro: [say(N, 'Возчики были живы. Ночью, пока их держали под караулом, они видели, как княжеские солдаты снимали часовых у западных ворот Белогорска. Проезд завалило снегом, и Ратмир решил, что оттуда никто не придёт. Теперь Нила знала, куда вести обоз.')] },
          bonus: [{ kind: 'artifact', art: 'equestrian_gloves' }, { kind: 'creatures', cid: 'obsidian_gargoyle', n: 8 }, { kind: 'building', building: 'citadel' }],
        },
        {
          id: 'west-gate', name: 'Западные ворота', size: 'M', seed: 92404, capitalNames: ['Белогорск'], faction: 'tower', hero: 'neela', foes: ['stronghold','castle'], opponents: 2, difficulty: 'hard', carry: { army: 'full' }, sea: 'none',
          brief: 'Обоз добрался до западных ворот. Удержите стартовый город 14 дней, пока у ворот работают полевые пекарни. Нила может выходить из города.',
          goals: { win: [{ type: 'survive', days: 14 }], lose: [{ type: 'lose_town', of: 'mine' }, { type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say(N, 'Големы расчистили проезд за одну ночь. Утром Халон встретил обоз. Горожане так ослабли, что вдвоём с трудом поднимали мешок. Халон открыл пекарни прямо у ворот. За хлебом приходили по очереди, улица за улицей.'), say('halon', 'Разведчики Ратмира уже видели дым из печей. Останься здесь, пока мы кормим людей. Я возьму на себя очереди.')],
            outro: [say(N, 'Через две недели в приюте снова кормили трижды в день. Халон показал Ниле опустевший амбар. Во время осады город съел даже посевное зерно. Муки с обоза хватит до оттепели. Сеять весной будет нечего.')] },
          bonus: [{ kind: 'building', building: 'citadel' }, { kind: 'creatures', cid: 'arch_mage', n: 5 }, { kind: 'gold', amount: 4000 }],
          events: [{ day: 7, who: 'halon', text: 'Сегодня впервые никто не ночевал в очереди за хлебом. Князь между тем подвёл к воротам стрелков.', foe: { cid: 'orc', n: 18 } }],
        },
        {
          id: 'seed', name: 'Зерно на посев', size: 'M', seed: 92405, faction: 'tower', hero: 'neela', foes: ['cove'], opponents: 1, difficulty: 'hard', carry: { army: 'none' }, sea: 'none',
          brief: 'Соберите для покупки зерна 22 000 золота и 25 самоцветов одновременно. Уложитесь в 35 дней. Городской гарнизон остался с Халоном, здесь у Нилы новый отряд.',
          goals: { requireAll: true, win: [{ type: 'gather', res: 'gold', amount: 22000 }, { type: 'gather', res: 'gems', amount: 25 }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'timeout', days: 35 }] },
          story: { intro: [say(N, 'На юге ещё продавали семенную рожь. За зерно купчиха просила золото, за провоз через заставы — самоцветы. На сбор денег она давала пять недель. Дольше ждать не могла: из этих денег она сама должна была заплатить крестьянам за прошлый урожай.'), say('halon', 'Я удержу западные ворота. Бери печать казначейства. Шахты на юге ещё приносят нам доход, только его давно никто не собирал.')],
            outro: [say(N, 'Купчиха при Ниле набрала пригоршню ржи со дна мешка и разломила несколько зёрен. Все были сухие, целые. За товар расплатились. На обратной дороге их встретил возчик из первого обоза. Пока Нилы не было, на высоте над западной дорогой окопались княжеские циклопы.')] },
          bonus: [{ kind: 'building', building: 'hall_2' }, { kind: 'creatures', cid: 'genie', n: 3 }, { kind: 'res', res: 'gems', amount: 4 }],
        },
        {
          id: 'ridge', name: 'Высота над дорогой', size: 'L', seed: 92406, faction: 'tower', hero: 'neela', foes: ['stronghold','castle'], opponents: 2, difficulty: 'hard', carry: { army: 'part' }, sea: 'none',
          brief: 'Разбейте отмеченный отряд из 22 циклопов, которые обстреливают дорогу. Сохраните стартовый город: там под охраной стоят телеги с семенами.',
          goals: { win: [{ type: 'defeat_monster', cid: 'cyclops', n: 22 }], lose: [{ type: 'lose_town', of: 'mine' }, { type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say(N, 'Возчик показал валун на дороге. Один удар разнёс телегу с сеном, лошадь пришлось прирезать. Поднимать мешки в гору на руках было бесполезно: с высоты видно весь склон.'), say('neela', 'Зерно останется здесь. Когда увидишь моих горгулий над гребнем, запрягай лошадей. До тех пор на дорогу не выходить.')],
            outro: [say(N, 'Горгулий увидели ещё до заката. Телеги благополучно прошли в город. Теперь людям хватало и хлеба, и семян. Но поля лежали за восточной стеной, под самой крепостью Ратмира. Вывести туда пахарей, пока крепость в его руках, Халон не мог.')] },
          bonus: [{ kind: 'creatures', cid: 'naga', n: 4 }, { kind: 'spell', spell: 'slow' }, { kind: 'gold', amount: 5000 }],
        },
        {
          id: 'fields', name: 'Первый сев', size: 'L', seed: 92407, capitalNames: ['Белогорск', 'Восточная крепость'], faction: 'tower', hero: 'neela', foes: ['stronghold','castle'], opponents: 2, difficulty: 'hard', carry: { army: 'full' }, sea: 'none',
          brief: 'Возьмите Восточную крепость за 42 дня. Берегите Белогорск: там осталось зерно. Сюда переходит всё войско Нилы.',
          goals: { win: [{ type: 'capture_town', of: 'enemy' }], lose: [{ type: 'lose_town', of: 'mine' }, { type: 'lose_hero', of: 'mine' }, { type: 'timeout', days: 42 }] },
          story: { intro: [say('halon', 'Земля ещё мёрзлая. Через шесть недель сев придётся заканчивать. Если к тому времени князь будет сидеть у восточных ворот, мы потеряем целый год.'), say('neela', 'В прошлый раз ты просил прислать муки. Хорошо, что теперь нам с тобой есть что сеять. Оставь людей со складскими ключами здесь. Я пойду к крепости.')],
            outro: [say(N, 'Когда крепость сдалась, Нила поехала открывать восточные ворота. Там уже ждали лошади с боронами. Первым в поле выехал мельник. На левой задней ноге у его лошади поблёскивала новая подкова.')] },
          bonus: [{ kind: 'creatures', cid: 'giant', n: 2 }, { kind: 'artifact', art: 'armor_wonder' }, { kind: 'building', building: 'citadel' }],
        },
      ],
    },
    {
      id: 'salt-charter', name: 'Вольная соль', faction: 'dungeon', hero: 'alamar', carryProtagonist: true,
      desc: 'Семь карт за Подземелье. Чернокнижник Аламар едет выкупить сестру из соляного рудника и узнаёт, почему отсюда уже десять лет никто не выходит на волю.',
      prologue: 'Сестра Аламара, Рена, взяла серебро в долг, чтобы похоронить мужа. Она подписалась на два года работы под землёй. На третий год Аламар приехал за ней сам. Управляющий показал ему счёт за койку, лампу и соль, которую Рена рассыпала мимо тачки. Теперь она была должна больше, чем в день похорон.',
      epilogue: 'Первый договор на свободной шахте Рена составила сама. Уместилась на одной странице. Когда новый рабочий перевернул лист и спросил, где остальное, она подала ему второй экземпляр. Его можно было забрать домой.',
      scenarios: [
        {
          id: 'pay-window', name: 'Расчётное окно', size: 'M', seed: 96501, faction: 'dungeon', hero: 'alamar', foes: ['dungeon'], opponents: 1, difficulty: 'normal', sea: 'none',
          capitalNames: ['Верхняя клеть', 'Расчётный двор'],
          brief: 'Возьмите Расчётный двор и соберите у одного героя 32 троглодита, включая улучшенных. Аламар должен выжить до конца каждой главы.',
          goals: { requireAll: true, win: [{ type: 'capture_town', capitalOf: 1 }, { type: 'army', cid: 'troglodyte', upgrade: 'infernal_troglodyte', n: 32 }], lose: [{ type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say(N, 'Рена привела брата к окну выдачи жалованья. Тридцать два шахтёра поставили рядом свои расчётные кружки. За целую смену кассир не опустил в них ни монеты.'), say('alamar', 'Соберите смену. Если вам опять скажут, что денег нет, пойдём вместе и попросим открыть кассу.')],
            outro: [say(N, 'В кассе нашлись и деньги, и ведомости. Управляющий вёл две книги. По одной шахтёры задолжали владельцу копей. По другой сам владелец, лорд Варн, задолжал шахтёрам за десять лет. Рена забрала обе.')] },
          bonus: [{ kind: 'creatures', cid: 'beholder', n: 4 }, { kind: 'building', building: 'hall_2' }, { kind: 'spell', spell: 'haste' }],
        },
        {
          id: 'night-shift', name: 'Ночная смена', size: 'M', seed: 96502, faction: 'dungeon', hero: 'alamar', foes: ['stronghold'], opponents: 1, difficulty: 'hard', sea: 'none', carry: { army: 'vanguard' },
          brief: 'Удерживайте четыре шахты одновременно и запасите 28 дерева для крепей. Между ярусами отряд едет на рудничном подъёмнике. Его вместимость указана в правилах переноса.',
          goals: { requireAll: true, win: [{ type: 'flag_mines', n: 4 }, { type: 'gather', res: 'wood', amount: 28 }], lose: [{ type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say(N, 'Узнав про книги, Варн приказал прекратить подвоз крепёжного леса. На четырёх участках внизу ещё работала ночная смена. Без новых подпорок проводники отказывались спускаться.'), say('alamar', 'Книги подождут. Передай смене, что за ними идут. И пусть не жгут последние лампы зря.')],
            outro: [say(N, 'Последнего рабочего подняли на носилках. Это был старый маркшейдер. Он помнил, что землю под рудником город сдавал Варну в аренду. В подлиннике договора оставили оттиск городского кольца. Если найти кольцо, суд примет обе книги.')] },
          bonus: [{ kind: 'res', res: 'wood', amount: 5 }, { kind: 'creatures', cid: 'harpy_hag', n: 6 }, { kind: 'gold', amount: 3000 }],
        },
        {
          id: 'archive', name: 'Кольцо землемера', size: 'M', seed: 96503, faction: 'dungeon', hero: 'alamar', foes: ['tower'], opponents: 1, difficulty: 'hard', sea: 'none', carry: { army: 'none' },
          brief: 'С новым отрядом спуститесь к отмеченному тайнику. Аламар должен лично вернуть Кольцо колдовства в стартовый город за 35 дней.',
          goals: { win: [{ type: 'deliver_artifact', art: 'ring_conjuring' }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'lose_town', of: 'mine' }, { type: 'timeout', days: 35 }] },
          story: { intro: [say(N, 'Рена отнесла книги городскому судье. Он назначил слушание через пять недель. Старый маркшейдер указал Аламару ход под сгоревшим архивом. Основной отряд остался на шахтах: по этому ходу люди могли идти только по одному.')],
            outro: [say(N, 'Судья вдавил кольцо в тёплый воск и приложил слепок к договору. У обоих оттисков не хватало одного зубца. Суд признал книги подлинными и велел вернуть заработанное. Пристав поехал с решением к Варну. У заставы его взяли под стражу.')] },
          bonus: [{ kind: 'creatures', cid: 'medusa', n: 5 }, { kind: 'artifact', art: 'boots_speed' }, { kind: 'spell', spell: 'lightning_bolt' }],
        },
        {
          id: 'bailiff', name: 'Арестованный пристав', size: 'M', seed: 96504, faction: 'dungeon', hero: 'alamar', foes: ['stronghold'], opponents: 1, difficulty: 'hard', sea: 'none', carry: { army: 'vanguard' },
          capitalNames: ['Дом проводников', 'Караульный двор'],
          defenders: [{ buildings: ['citadel','dwell_4'], garrison: [['orc',22],['ogre',8]], army: [['wolf_rider',14]] }],
          brief: 'Отбейте Караульный двор и победите начальника стражи, указанного в целях. На освобождение пристава есть 35 дней.',
          goals: { requireAll: true, win: [{ type: 'capture_town', capitalOf: 1 }, { type: 'defeat_hero', of: 'enemy' }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'timeout', days: 35 }] },
          story: { intro: [say(N, 'Пристава заперли в Караульном дворе. Начальник стражи увёз судебную грамоту с собой. Чтобы исполнить решение, городу требовались и пристав, и бумага с подписью.'), say('alamar', 'Рена, как только откроем двор, пришли туда лекаря. Старик всю жизнь просидел за столом. Ему и одной ночи на камне хватит.')],
            outro: [say(N, 'Пристав прочёл грамоту вслух у ворот. Жёны шахтёров слушали, пока он не дошёл до слова «наследники». Тогда из толпы вышла женщина. Её муж погиб в нижнем стволе. Тела не нашли, поэтому сына оставили работать за отца. Таких семей оказалось восемнадцать.')] },
          bonus: [{ kind: 'creatures', cid: 'minotaur', n: 3 }, { kind: 'gold', amount: 4000 }, { kind: 'spell', spell: 'fireball' }],
        },
        {
          id: 'lower-shaft', name: 'Восемнадцать семей', size: 'L', seed: 96505, faction: 'dungeon', hero: 'alamar', foes: ['necropolis','dungeon'], opponents: 2, difficulty: 'hard', sea: 'none', carry: { army: 'vanguard' },
          brief: 'Расчистите нижний ствол: одолейте отмеченный отряд из 16 костяных драконов. Соберите у одного героя 12 минотавров для разбора завала. Короли минотавров тоже засчитываются.',
          goals: { requireAll: true, win: [{ type: 'defeat_monster', cid: 'bone_dragon', n: 16 }, { type: 'army', cid: 'minotaur', upgrade: 'minotaur_king', n: 12 }], lose: [{ type: 'lose_hero', of: 'mine' }] },
          story: { intro: [say(N, 'Варн запечатал нижний ствол после обвала. С тех пор над заброшенным входом гнездились костяные драконы. Рена попросила расчистить проход, чтобы семьи наконец могли похоронить своих.'), say('alamar', 'Я займусь драконами. Набери минотавров, которые работали на проходке. Только они знают, какие камни можно трогать.')],
            outro: [say(N, 'Каждому погибшему вернули имя. Пристав вычеркнул наследственные долги и записал, сколько получит каждая семья. Оставалось взыскать деньги. Варн уже вывозил казну через старую таможню.')] },
          bonus: [{ kind: 'building', building: 'hall_3' }, { kind: 'creatures', cid: 'evil_eye', n: 10 }, { kind: 'res', res: 'sulfur', amount: 8 }],
        },
        {
          id: 'customs', name: 'Последняя пошлина', size: 'L', seed: 96506, faction: 'dungeon', hero: 'alamar', foes: ['dungeon','stronghold'], opponents: 2, difficulty: 'hard', sea: 'none', carry: { army: 'vanguard' },
          capitalNames: ['Соляной двор', 'Старая таможня'],
          defenders: [{ buildings: ['castle','dwell_5'], garrison: [['medusa_queen',20],['minotaur_king',12]], army: [['manticore',5]] }],
          brief: 'За 49 дней возьмите Старую таможню и соберите 32 000 золота на первые выплаты. Пока обе цели не выполнены, таможню нужно удерживать.',
          goals: { requireAll: true, win: [{ type: 'capture_town', capitalOf: 1 }, { type: 'gather', res: 'gold', amount: 32000 }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'timeout', days: 49 }] },
          story: { intro: [say(N, 'Купцы согласились отдать городу пошлину, которую прежде платили Варну. Для этого Аламару предстояло занять таможню: дважды платить за один груз никто не собирался.')],
            outro: [say(N, 'Рена начала выдавать деньги в той самой кассе, где прежде стояли пустые кружки. К вечеру она досчиталась только до половины списка. Остальных Варн перевёл на дальние копи. Там было два выхода: шахтный подъёмник и грузовые ворота. У каждого стояла своя стража.')] },
          bonus: [{ kind: 'creatures', cid: 'scorpicore', n: 3 }, { kind: 'building', building: 'hall_2' }, { kind: 'artifact', art: 'ring_vitality' }],
        },
        {
          id: 'two-exits', name: 'Открыть обе двери', size: 'L', seed: 96507, faction: 'dungeon', hero: 'alamar', foes: ['dungeon','stronghold'], opponents: 2, difficulty: 'hard', sea: 'none', carry: { army: 'vanguard' },
          capitalNames: ['Вольная слобода','Шахтный подъёмник','Грузовые ворота'],
          defenders: [
            { buildings: ['castle','hall_3','dwell_6'], garrison: [['medusa_queen',24],['minotaur_king',14],['black_dragon',4]], army: [['scorpicore',8],['evil_eye',20]] },
            { buildings: ['castle','hall_3','dwell_6'], garrison: [['orc',40],['cyclops',14],['behemoth',5]], army: [['ogre',20],['wolf_rider',35]] },
          ],
          brief: 'Удерживайте одновременно Шахтный подъёмник и Грузовые ворота. Заберите в подземном тайнике Щит стража и лично верните его Аламаром в Вольную слободу. Потеря слободы означает поражение. Ветераны прибывают передовым отрядом, обе вражеские столицы уже укреплены.',
          goals: { requireAll: true, win: [{ type: 'capture_town', capitalOf: 1 }, { type: 'capture_town', capitalOf: 2 }, { type: 'deliver_artifact', art: 'sentinel_shield' }], lose: [{ type: 'lose_hero', of: 'mine' }, { type: 'lose_town', of: 'mine' }] },
          story: { intro: [say(N, 'На дальних копях уже пытались бежать. Кто-то крикнул, что ворота открыты, люди бросились к подъёмнику и попали в засаду. Теперь они соглашались выйти только за Реной.'), say('alamar', 'Я возьму оба выхода. Ты поведёшь людей в слободу. Скажи, как мне найти тех, кто остался в глубине.'), say(N, 'У проходчиков был свой знак: старый щит, куда выбивали имена спустившихся на смену. Последний рабочий выносил его наверх. Рена показала брату на плане, где висит щит.')],
            outro: [say(N, 'У подъёмника Рена читала имена со щита, а пристав отмечал вышедших. Когда она дочитала до конца, Аламар перевернул щит. На обороте кто-то нацарапал ещё одно имя. Мальчишка из последней клети поднял руку. Его взяли в ученики вчера, а записать толком ещё не успели. Рена посадила его рядом с собой и выдала первую в его жизни плату за смену.')] },
          bonus: [{ kind: 'building', building: 'hall_3' }, { kind: 'creatures', cid: 'medusa_queen', n: 8 }, { kind: 'spell', spell: 'resurrection' }],
        },
      ],
    },
  ];
  const BY_ID = Object.create(null);
  LIST.forEach(c => { BY_ID[c.id] = c; });

  /** Человеческим языком: что переходит в этот сценарий из прошлого. */
  function carryText(sc) {
    const r = H3.State ? H3.State.carryRules(sc && sc.carry) : Object.assign({ hero: true, army: 'part', arts: true, levelCap: 0 }, (sc && sc.carry) || {});
    if (!r.hero) return 'ничего: новый герой и новое войско';
    const parts = ['герой' + (r.levelCap ? ' (не выше ' + r.levelCap + ' уровня)' : '')];
    parts.push(r.army === 'vanguard' ? 'до трёх отрядов, половина каждого с округлением вверх. Предел по рангам I–VII: 20 / 14 / 10 / 7 / 4 / 2 / 1' : r.army === 'full' ? 'всё войско' : r.army === 'none' ? 'войско набирается заново' : 'половина войска');
    parts.push(r.arts ? 'артефакты' : 'артефакты остаются в прошлом');
    return parts.join(', ');
  }

  /** Текст бонуса/подарка. faction — фракция сценария (нужна для имени постройки). */
  function rewardText(r, faction) {
    if (!r) return '';
    if (r.kind === 'building') {
      const B = H3.Buildings;
      const b = B && (faction && H3.Factions ? B.get(faction, r.building) : null) || (B && B.BY_ID[r.building]);
      return 'постройка «' + (b ? b.name : r.building) + '»';
    }
    if (H3.Quest && H3.Quest.rewardText) return H3.Quest.rewardText(r);
    return r.kind;
  }

  H3.Campaign = { LIST: LIST.filter(c => !c.archived), BY_ID, get: id => BY_ID[id], carryText, rewardText };
  if (typeof module !== 'undefined' && module.exports) module.exports = H3.Campaign;
})(typeof window !== 'undefined' ? window : globalThis);
