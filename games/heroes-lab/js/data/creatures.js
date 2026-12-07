/* ============================================================================
   data/creatures.js — 182 существа тринадцати фракций (статы SoD, см. docs/01-research.md §4).
   Поля: id, name, faction, tier, upg (улучшенное), base (id базового для upg),
   att, def, dmg [min,max], hp, speed, growth, cost {gold, +редкий}, ab (способности).
   Способности — строки 'code' или 'code:param'. Размер спрайта задаётся тиром.
   ========================================================================== */
(function (root) {
  'use strict';
  const H3 = root.H3 || (root.H3 = {});

  // c(id, name, tier, att, def, dmin, dmax, hp, speed, growth, gold, ab, extraCost)
  function mk(faction, list) {
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const [id, name, tier, att, def, dmin, dmax, hp, speed, growth, gold, ab, extra] = list[i];
      const upg = i % 2 === 1;
      const c = { id, name, faction, tier, upg, att, def, dmg: [dmin, dmax], hp, speed, growth, cost: Object.assign({ gold }, extra || {}), ab: ab || [] };
      if (upg) { c.base = list[i - 1][0]; out[out.length - 1].upgTo = id; }
      out.push(c);
    }
    return out;
  }
  const FLY = 'flyer', UND = 'undead', NL = 'nonliving';

  const LIST = [].concat(
    mk('castle', [
      ['pikeman', 'Копейщик', 1, 4, 5, 1, 3, 10, 4, 14, 60, ['immuneJoust']],
      ['halberdier', 'Алебардщик', 1, 6, 5, 2, 3, 10, 5, 14, 75, ['immuneJoust']],
      ['archer', 'Лучник', 2, 6, 3, 2, 3, 10, 4, 9, 100, ['shooter:12']],
      ['marksman', 'Стрелок', 2, 6, 3, 2, 3, 10, 6, 9, 150, ['shooter:24', 'doubleAttack']],
      ['griffin', 'Грифон', 3, 8, 8, 3, 6, 25, 6, 7, 200, [FLY, 'retaliations:2']],
      ['royal_griffin', 'Королевский грифон', 3, 9, 9, 3, 6, 25, 9, 7, 240, [FLY, 'retaliations:99']],
      ['swordsman', 'Мечник', 4, 10, 12, 6, 9, 35, 5, 4, 300, []],
      ['crusader', 'Крестоносец', 4, 12, 12, 7, 10, 35, 6, 4, 400, ['doubleAttack']],
      ['monk', 'Монах', 5, 12, 7, 10, 12, 30, 5, 3, 400, ['shooter:12']],
      ['zealot', 'Фанатик', 5, 12, 10, 10, 12, 30, 7, 3, 450, ['shooter:24', 'noMeleePenalty']],
      ['cavalier', 'Кавалерист', 6, 15, 15, 15, 25, 100, 7, 2, 1000, ['jousting', 'large']],
      ['champion', 'Чемпион', 6, 16, 16, 20, 25, 100, 9, 2, 1200, ['jousting', 'large']],
      ['angel', 'Ангел', 7, 20, 20, 50, 50, 200, 12, 1, 3000, [FLY, 'moraleBonus', 'hate:devil,arch_devil'], { gems: 1 }],
      ['archangel', 'Архангел', 7, 30, 30, 50, 50, 250, 18, 1, 5000, [FLY, 'moraleBonus', 'hate:devil,arch_devil', 'resurrectOnce'], { gems: 3 }],
    ]),
    mk('rampart', [
      ['centaur', 'Кентавр', 1, 5, 3, 2, 3, 8, 6, 14, 70, ['large']],
      ['centaur_captain', 'Капитан кентавров', 1, 6, 3, 2, 3, 10, 8, 14, 90, ['large']],
      ['dwarf', 'Гном', 2, 6, 7, 2, 4, 20, 3, 8, 120, ['magicResist:20']],
      ['battle_dwarf', 'Боевой гном', 2, 7, 7, 2, 4, 20, 5, 8, 150, ['magicResist:40']],
      ['wood_elf', 'Лесной эльф', 3, 9, 5, 3, 5, 15, 6, 7, 200, ['shooter:24']],
      ['grand_elf', 'Великий эльф', 3, 9, 5, 3, 5, 15, 7, 7, 225, ['shooter:24', 'doubleAttack']],
      ['pegasus', 'Пегас', 4, 9, 8, 5, 9, 30, 8, 5, 250, [FLY, 'large']],
      ['silver_pegasus', 'Серебряный пегас', 4, 9, 10, 5, 9, 30, 12, 5, 275, [FLY, 'large']],
      ['dendroid_guard', 'Дендроид-страж', 5, 9, 12, 10, 14, 55, 3, 3, 350, ['bind']],
      ['dendroid_soldier', 'Дендроид-солдат', 5, 9, 12, 10, 14, 65, 4, 3, 425, ['bind']],
      ['unicorn', 'Единорог', 6, 15, 14, 18, 22, 90, 7, 2, 850, ['onHit:blind:20', 'resistAura', 'large']],
      ['war_unicorn', 'Боевой единорог', 6, 15, 14, 18, 22, 100, 8, 2, 1000, ['onHit:blind:20', 'resistAura', 'large']],
      ['green_dragon', 'Зелёный дракон', 7, 16, 14, 25, 35, 180, 9, 1, 3000, [FLY, 'breath', 'spellImmune:3', 'large'], { crystal: 1 }],
      ['gold_dragon', 'Золотой дракон', 7, 17, 14, 25, 35, 200, 10, 1, 4000, [FLY, 'breath', 'spellImmune:4', 'large'], { crystal: 2 }],
    ]),
    mk('tower', [
      ['gremlin', 'Гремлин', 1, 3, 3, 1, 2, 4, 4, 16, 30, []],
      ['master_gremlin', 'Мастер-гремлин', 1, 4, 4, 1, 2, 4, 5, 16, 40, ['shooter:8']],
      ['stone_gargoyle', 'Каменная горгулья', 2, 6, 6, 2, 3, 16, 6, 9, 130, [FLY, NL]],
      ['obsidian_gargoyle', 'Обсидиановая горгулья', 2, 7, 7, 2, 3, 16, 9, 9, 160, [FLY, NL]],
      ['stone_golem', 'Каменный голем', 3, 7, 10, 4, 5, 30, 3, 6, 150, [NL, 'spellDamageReduce:50']],
      ['iron_golem', 'Железный голем', 3, 9, 10, 4, 5, 35, 5, 6, 200, [NL, 'spellDamageReduce:75']],
      ['mage', 'Маг', 4, 11, 8, 7, 9, 25, 5, 4, 350, ['shooter:24', 'noMeleePenalty']],
      ['arch_mage', 'Архимаг', 4, 12, 9, 7, 9, 30, 7, 4, 450, ['shooter:24', 'noMeleePenalty']],
      ['genie', 'Джинн', 5, 12, 12, 13, 16, 40, 7, 3, 550, [FLY, 'hate:efreet,efreet_sultan']],
      ['master_genie', 'Мастер-джинн', 5, 12, 12, 13, 16, 40, 11, 3, 600, [FLY, 'hate:efreet,efreet_sultan', 'castRandomBuff']],
      ['naga', 'Нага', 6, 16, 13, 20, 20, 110, 5, 2, 1100, ['noRetaliation', 'large']],
      ['naga_queen', 'Королева наг', 6, 16, 13, 30, 30, 110, 7, 2, 1600, ['noRetaliation', 'large']],
      ['giant', 'Гигант', 7, 19, 16, 40, 60, 150, 7, 1, 2000, ['mindImmune'], { gems: 1 }],
      ['titan', 'Титан', 7, 20, 16, 50, 100, 200, 9, 1, 5000, ['shooter:24', 'noRangePenalty', 'mindImmune', 'hate:black_dragon'], { gems: 3 }],
    ]),
    mk('inferno', [
      ['imp', 'Бес', 1, 2, 3, 1, 2, 4, 5, 15, 50, []],
      ['familiar', 'Фамильяр', 1, 4, 4, 1, 2, 4, 7, 15, 60, ['manaChannel']],
      ['gog', 'Гог', 2, 6, 4, 2, 4, 13, 4, 8, 125, ['shooter:12']],
      ['magog', 'Магог', 2, 7, 4, 2, 4, 13, 6, 8, 175, ['shooter:24', 'fireballShot']],
      ['hell_hound', 'Адская гончая', 3, 10, 6, 2, 7, 25, 7, 5, 200, ['large']],
      ['cerberus', 'Цербер', 3, 10, 8, 2, 7, 25, 8, 5, 250, ['threeHeaded', 'noRetaliation', 'large']],
      ['demon', 'Демон', 4, 10, 10, 7, 9, 35, 5, 4, 250, []],
      ['horned_demon', 'Рогатый демон', 4, 10, 10, 7, 9, 40, 6, 4, 270, []],
      ['pit_fiend', 'Порождение ада', 5, 13, 13, 13, 17, 45, 6, 3, 500, []],
      ['pit_lord', 'Владыка бездны', 5, 13, 13, 13, 17, 45, 7, 3, 700, ['raiseDemons']],
      ['efreet', 'Ифрит', 6, 16, 12, 16, 24, 90, 9, 2, 900, [FLY, 'fireImmune', 'hate:genie,master_genie']],
      ['efreet_sultan', 'Султан ифритов', 6, 16, 14, 16, 24, 90, 13, 2, 1100, [FLY, 'fireImmune', 'hate:genie,master_genie', 'fireShield:20']],
      ['devil', 'Дьявол', 7, 19, 21, 30, 40, 160, 11, 1, 2700, [FLY, 'noRetaliation', 'enemyLuck', 'hate:angel,archangel'], { mercury: 1 }],
      ['arch_devil', 'Архидьявол', 7, 26, 28, 30, 40, 200, 17, 1, 4500, [FLY, 'noRetaliation', 'enemyLuck', 'hate:angel,archangel'], { mercury: 2 }],
    ]),
    mk('necropolis', [
      ['skeleton', 'Скелет', 1, 5, 4, 1, 3, 6, 4, 12, 60, [UND]],
      ['skeleton_warrior', 'Скелет-воин', 1, 6, 6, 1, 3, 6, 5, 12, 70, [UND]],
      ['walking_dead', 'Ходячий мертвец', 2, 5, 5, 2, 3, 15, 3, 8, 100, [UND]],
      ['zombie', 'Зомби', 2, 5, 5, 2, 3, 20, 4, 8, 125, [UND, 'onHit:disease:100']],
      ['wight', 'Привидение', 3, 7, 7, 3, 5, 18, 5, 7, 200, [UND, FLY, 'regenerate']],
      ['wraith', 'Призрак', 3, 7, 7, 3, 5, 18, 7, 7, 230, [UND, FLY, 'regenerate', 'manaDrain']],
      ['vampire', 'Вампир', 4, 10, 9, 5, 8, 30, 6, 4, 360, [UND, FLY, 'noRetaliation']],
      ['vampire_lord', 'Лорд вампиров', 4, 10, 10, 5, 8, 40, 9, 4, 500, [UND, FLY, 'noRetaliation', 'lifeDrain']],
      ['lich', 'Лич', 5, 13, 10, 11, 13, 30, 6, 3, 550, [UND, 'shooter:12', 'deathCloud']],
      ['power_lich', 'Могучий лич', 5, 13, 10, 11, 15, 40, 7, 3, 600, [UND, 'shooter:24', 'deathCloud']],
      ['black_knight', 'Чёрный рыцарь', 6, 16, 16, 15, 30, 120, 7, 2, 1200, [UND, 'onHit:curse:20', 'large']],
      ['dread_knight', 'Рыцарь смерти', 6, 18, 18, 15, 30, 120, 9, 2, 1500, [UND, 'onHit:curse:20', 'deathBlow:20', 'large']],
      ['bone_dragon', 'Костяной дракон', 7, 17, 15, 25, 50, 150, 9, 1, 1800, [UND, FLY, 'enemyMorale', 'large']],
      ['ghost_dragon', 'Призрачный дракон', 7, 19, 17, 25, 50, 200, 14, 1, 3000, [UND, FLY, 'enemyMorale', 'onHit:aging:20', 'large'], { mercury: 1 }],
    ]),
    mk('dungeon', [
      ['troglodyte', 'Троглодит', 1, 4, 3, 1, 3, 5, 4, 14, 50, ['blindImmune']],
      ['infernal_troglodyte', 'Адский троглодит', 1, 5, 4, 1, 3, 6, 5, 14, 65, ['blindImmune']],
      ['harpy', 'Гарпия', 2, 6, 5, 1, 4, 14, 6, 8, 130, [FLY, 'strikeAndReturn']],
      ['harpy_hag', 'Гарпия-ведьма', 2, 6, 6, 1, 4, 14, 9, 8, 170, [FLY, 'strikeAndReturn', 'noRetaliation']],
      ['beholder', 'Бехолдер', 3, 9, 7, 3, 5, 22, 5, 7, 250, ['shooter:12', 'noMeleePenalty']],
      ['evil_eye', 'Злой глаз', 3, 10, 8, 3, 5, 22, 7, 7, 280, ['shooter:24', 'noMeleePenalty']],
      ['medusa', 'Медуза', 4, 9, 9, 6, 8, 25, 5, 4, 300, ['shooter:4', 'noMeleePenalty', 'onHit:petrify:20', 'large']],
      ['medusa_queen', 'Королева медуз', 4, 10, 10, 6, 8, 30, 6, 4, 330, ['shooter:8', 'noMeleePenalty', 'onHit:petrify:20', 'large']],
      ['minotaur', 'Минотавр', 5, 14, 12, 12, 20, 50, 6, 3, 500, ['minMorale']],
      ['minotaur_king', 'Король минотавров', 5, 15, 15, 12, 20, 50, 8, 3, 575, ['minMorale']],
      ['manticore', 'Мантикора', 6, 15, 13, 14, 20, 80, 7, 2, 850, [FLY, 'large']],
      ['scorpicore', 'Скорпикора', 6, 16, 14, 14, 20, 80, 11, 2, 1050, [FLY, 'onHit:paralyze:20', 'large']],
      ['red_dragon', 'Красный дракон', 7, 19, 19, 40, 50, 180, 11, 1, 2500, [FLY, 'breath', 'spellImmune:3', 'large'], { sulfur: 1 }],
      ['black_dragon', 'Чёрный дракон', 7, 20, 20, 40, 50, 200, 12, 1, 4000, [FLY, 'breath', 'spellImmune:5', 'hate:giant,titan', 'large'], { sulfur: 2 }],
    ]),
    mk('stronghold', [
      ['goblin', 'Гоблин', 1, 4, 2, 1, 2, 5, 5, 15, 40, []],
      ['hobgoblin', 'Хобгоблин', 1, 5, 3, 1, 2, 5, 7, 15, 50, []],
      ['wolf_rider', 'Наездник на волке', 2, 7, 5, 2, 4, 10, 6, 9, 100, ['large']],
      ['wolf_raider', 'Волчий налётчик', 2, 8, 5, 3, 4, 10, 8, 9, 140, ['doubleAttack', 'large']],
      ['orc', 'Орк', 3, 8, 4, 2, 5, 15, 4, 7, 150, ['shooter:12']],
      ['orc_chieftain', 'Вождь орков', 3, 8, 4, 2, 5, 20, 5, 7, 165, ['shooter:24']],
      ['ogre', 'Огр', 4, 13, 7, 6, 12, 40, 4, 4, 300, []],
      ['ogre_mage', 'Огр-маг', 4, 13, 7, 6, 12, 60, 5, 4, 400, ['castBloodlust']],
      ['roc', 'Рух', 5, 13, 11, 11, 15, 60, 7, 3, 600, [FLY, 'large']],
      ['thunderbird', 'Птица грома', 5, 13, 11, 11, 15, 60, 11, 3, 700, [FLY, 'onHit:lightning:20', 'large']],
      ['cyclops', 'Циклоп', 6, 15, 12, 16, 20, 70, 6, 2, 750, ['shooter:16', 'wallShooter']],
      ['cyclops_king', 'Король циклопов', 6, 17, 13, 16, 20, 70, 8, 2, 1100, ['shooter:24', 'wallShooter']],
      ['behemoth', 'Чудище', 7, 17, 17, 30, 50, 160, 6, 1, 1500, ['ignoreDefense:40', 'large']],
      ['ancient_behemoth', 'Древнее чудище', 7, 19, 19, 30, 50, 300, 9, 1, 3000, ['ignoreDefense:80', 'large'], { crystal: 1 }],
    ]),
    mk('fortress', [
      ['gnoll', 'Гнолл', 1, 3, 5, 2, 3, 6, 4, 12, 50, []],
      ['gnoll_marauder', 'Гнолл-мародёр', 1, 4, 6, 2, 3, 6, 5, 12, 70, []],
      ['lizardman', 'Ящер', 2, 5, 6, 2, 3, 14, 4, 9, 110, ['shooter:12']],
      ['lizard_warrior', 'Ящер-воин', 2, 6, 8, 2, 5, 15, 5, 9, 140, ['shooter:24']],
      ['serpent_fly', 'Змий', 3, 7, 9, 2, 5, 20, 9, 8, 220, [FLY, 'dispelOnHit']],
      ['dragon_fly', 'Стрекоза', 3, 8, 10, 2, 5, 20, 13, 8, 240, [FLY, 'dispelOnHit', 'onHit:weakness:100']],
      ['basilisk', 'Василиск', 4, 11, 11, 6, 10, 35, 5, 4, 325, ['onHit:petrify:20', 'large']],
      ['greater_basilisk', 'Великий василиск', 4, 12, 12, 6, 10, 40, 7, 4, 400, ['onHit:petrify:20', 'large']],
      ['gorgon', 'Горгона', 5, 10, 14, 12, 16, 70, 5, 3, 525, ['large']],
      ['mighty_gorgon', 'Могучая горгона', 5, 11, 16, 12, 16, 70, 6, 3, 600, ['deathStare', 'large']],
      ['wyvern', 'Виверна', 6, 14, 14, 14, 18, 70, 7, 2, 800, [FLY, 'large']],
      ['wyvern_monarch', 'Монарх виверн', 6, 14, 14, 18, 22, 70, 11, 2, 1100, [FLY, 'onHit:poison:100', 'large']],
      ['hydra', 'Гидра', 7, 16, 18, 25, 45, 175, 5, 1, 2200, ['attackAll', 'noRetaliation', 'large']],
      ['chaos_hydra', 'Гидра хаоса', 7, 18, 20, 25, 45, 250, 7, 1, 3500, ['attackAll', 'noRetaliation', 'large'], { sulfur: 1 }],
    ]),

    /* ---------- Сопряжение: элементали, из Armageddon's Blade ----------
       Стихии вместо живых существ: почти вся линейка неживая (не боится морали
       и магии разума), зато у каждой пары своя уязвимость по школе. */
    mk('conflux', [
      ['pixie', 'Фея', 1, 2, 2, 1, 2, 3, 7, 16, 30, [FLY]],
      ['sprite', 'Спрайт', 1, 4, 2, 1, 3, 5, 9, 16, 40, [FLY, 'noRetaliation']],
      ['air_elemental', 'Воздушный элементаль', 2, 5, 5, 2, 5, 16, 7, 9, 130, [NL, 'mindImmune']],
      ['storm_elemental', 'Штормовой элементаль', 2, 6, 5, 3, 5, 16, 8, 9, 160, [NL, 'mindImmune', 'shooter:8']],
      ['water_elemental', 'Водяной элементаль', 3, 7, 8, 4, 7, 25, 5, 7, 180, [NL, 'mindImmune']],
      ['ice_elemental', 'Ледяной элементаль', 3, 8, 8, 5, 8, 25, 6, 7, 220, [NL, 'mindImmune', 'shooter:12']],
      ['fire_elemental', 'Огненный элементаль', 4, 10, 9, 6, 9, 36, 6, 4, 260, [NL, 'mindImmune', 'fireImmune']],
      ['energy_elemental', 'Энергетический элементаль', 4, 12, 9, 7, 10, 42, 8, 4, 320, [NL, 'mindImmune', 'fireImmune', 'noRetaliation']],
      ['earth_elemental', 'Земляной элементаль', 5, 11, 12, 9, 13, 58, 5, 3, 350, [NL, 'mindImmune', 'spellDamageReduce:50']],
      ['magma_elemental', 'Магмовый элементаль', 5, 12, 14, 10, 14, 64, 6, 3, 400, [NL, 'mindImmune', 'spellDamageReduce:75', 'fireImmune']],
      ['psychic_elemental', 'Псионический элементаль', 6, 16, 15, 16, 26, 95, 7, 2, 750, [NL, 'mindImmune', 'attackAll', 'large']],
      ['magic_elemental', 'Магический элементаль', 6, 17, 15, 17, 27, 100, 9, 2, 800, [NL, 'mindImmune', 'attackAll', 'spellImmune:5', 'large']],
      ['firebird', 'Жар-птица', 7, 18, 18, 30, 40, 150, 15, 2, 1800, [FLY, 'fireImmune', 'large'], { mercury: 1 }],
      ['phoenix', 'Феникс', 7, 21, 18, 30, 40, 180, 21, 2, 2100, [FLY, 'fireImmune', 'resurrectOnce', 'large'], { mercury: 1 }],
    ]),

    /* ---------- Бухта: пираты, из Horn of the Abyss ----------
       Много стрелков и быстрых летунов, ставка на первый удар, а не на размен. */
    mk('cove', [
      ['nymph', 'Нимфа', 1, 4, 4, 1, 3, 8, 6, 14, 60, [FLY]],
      ['oceanid', 'Океанида', 1, 5, 5, 1, 3, 10, 7, 14, 75, [FLY, 'magicResist:20']],
      ['crew_mate', 'Матрос', 2, 6, 5, 2, 4, 14, 5, 9, 110, []],
      ['seaman', 'Морской волк', 2, 7, 6, 2, 5, 16, 6, 9, 140, ['minMorale']],
      ['pirate', 'Пират', 3, 8, 6, 2, 4, 18, 6, 7, 220, ['shooter:8', 'noMeleePenalty']],
      ['corsair', 'Корсар', 3, 9, 7, 3, 4, 18, 7, 7, 260, ['shooter:8', 'noMeleePenalty', 'noRetaliation']],
      ['stormbird', 'Буревестник', 4, 11, 10, 6, 9, 35, 9, 4, 320, [FLY]],
      ['ayssid', 'Айссид', 4, 12, 11, 6, 9, 36, 10, 4, 380, [FLY, 'deathBlow:20']],
      ['sea_witch', 'Морская ведьма', 5, 12, 10, 8, 11, 40, 6, 3, 430, ['shooter:6', 'onHit:weakness:100']],
      ['sorceress', 'Колдунья', 5, 13, 11, 8, 11, 45, 7, 3, 500, ['shooter:6', 'onHit:weakness:100', 'castRandomBuff']],
      ['nix', 'Никса', 6, 14, 15, 11, 16, 75, 6, 2, 800, ['ignoreDefense:20', 'large']],
      ['nix_warrior', 'Никса-воин', 6, 15, 16, 11, 16, 82, 7, 2, 900, ['ignoreDefense:40', 'large']],
      ['sea_serpent', 'Морской змей', 7, 17, 17, 25, 40, 180, 7, 1, 2600, ['onHit:poison:100', 'large'], { crystal: 1 }],
      ['haspid', 'Хаспид', 7, 19, 18, 25, 40, 200, 9, 1, 3000, ['onHit:poison:100', 'retaliations:2', 'large'], { crystal: 1 }],
    ]),

    /* ---------- Улей: рой ----------
       Своя фракция, не из оригинала. Идея: воюешь числом, а не качеством.
       Прирост примерно вдвое выше обычного для тира, здоровье и урон — около
       двух третей, цена — чуть больше половины. Матка медленная (тир 7 у всех
       летает и бегает, у Улья — ползёт), зато поднимает павших своих в личинок:
       рой не кончается, пока жива матка. */
    mk('hive', [
      ['larva', 'Личинка', 1, 3, 2, 1, 2, 5, 3, 18, 35, []],
      ['blood_larva', 'Кровавая личинка', 1, 4, 3, 1, 3, 7, 4, 18, 45, ['regenerate']],
      ['worker', 'Рабочий', 2, 5, 4, 2, 3, 10, 5, 11, 75, []],
      ['builder', 'Строитель', 2, 6, 6, 2, 4, 12, 5, 11, 100, ['moraleBonus']],
      ['spitter', 'Плевун', 3, 7, 5, 3, 5, 14, 5, 9, 130, ['shooter:6']],
      ['acid_spitter', 'Кислотный плевун', 3, 8, 6, 3, 6, 16, 5, 9, 165, ['shooter:8', 'ignoreDefense:30']],
      ['wasp_warrior', 'Оса-воин', 4, 10, 7, 5, 8, 22, 8, 7, 210, [FLY]],
      ['wasp_reaver', 'Оса-опустошитель', 4, 11, 8, 5, 9, 25, 9, 7, 250, [FLY, 'onHit:poison:50']],
      ['mantis', 'Богомол', 5, 13, 9, 8, 13, 32, 7, 5, 330, ['strikeAndReturn']],
      ['mantis_reaper', 'Богомол-жнец', 5, 14, 10, 8, 14, 36, 8, 5, 395, ['strikeAndReturn', 'noRetaliation']],
      ['ram_beetle', 'Жук-таран', 6, 14, 16, 12, 18, 58, 5, 3, 620, ['large']],
      ['fortress_beetle', 'Жук-крепость', 6, 15, 19, 12, 20, 65, 5, 3, 720, ['large', 'spellDamageReduce:50']],
      ['queen', 'Матка', 7, 16, 16, 20, 32, 110, 4, 2, 1550, ['large', 'raise:larva'], { gems: 1 }],
      ['ancient_queen', 'Древняя матка', 7, 18, 18, 22, 36, 130, 5, 2, 1870, ['large', 'raise:larva', 'regenerate'], { gems: 1 }],
    ]),

    /* ---------- Бастион: звери и следопыты ----------
       Своя фракция. Лесной народ, приручающий зверьё: пять зверей — быстрые и дешёвые,
       два человека-стрелка — редкие и сильные. Магии почти нет (гильдия 3), зато
       вепрь разгоняется, росомаха отвечает дважды, а великий олень поднимает мораль. */
    mk('bastion', [
      ['forest_cat', 'Лесной кот', 1, 4, 3, 1, 3, 7, 7, 14, 55, []],
      ['lynx', 'Рысь', 1, 5, 4, 2, 3, 9, 8, 14, 70, ['noRetaliation']],
      ['tracker', 'Следопыт', 2, 6, 3, 2, 3, 11, 5, 8, 110, ['shooter:12']],
      ['forester', 'Лесник', 2, 7, 4, 2, 4, 13, 6, 8, 140, ['shooter:16', 'noRangePenalty']],
      ['boar', 'Вепрь', 3, 9, 6, 3, 6, 24, 7, 7, 190, ['jousting']],
      ['tusker', 'Клыкач', 3, 10, 7, 4, 7, 28, 8, 7, 230, ['jousting', 'immuneJoust']],
      ['wolverine', 'Росомаха', 4, 11, 9, 6, 9, 34, 7, 4, 310, ['retaliations:2']],
      ['dire_wolverine', 'Матёрая росомаха', 4, 12, 10, 6, 10, 38, 8, 4, 370, ['retaliations:2', 'regenerate']],
      ['ranger', 'Ловчий', 5, 12, 9, 9, 13, 36, 6, 2, 560, ['shooter:10', 'noMeleePenalty']],
      ['master_ranger', 'Мастер-ловчий', 5, 13, 10, 9, 14, 40, 7, 2, 640, ['shooter:14', 'noMeleePenalty', 'noRangePenalty']],
      ['bear', 'Медведь', 6, 15, 14, 16, 24, 90, 6, 2, 900, ['large']],
      ['cave_bear', 'Пещерный медведь', 6, 16, 16, 18, 26, 105, 6, 2, 1050, ['large', 'regenerate']],
      ['great_stag', 'Великий олень', 7, 18, 17, 30, 45, 170, 11, 1, 2400, ['large', 'jousting', 'moraleBonus'], { crystal: 1 }],
      ['forest_king', 'Король леса', 7, 20, 19, 32, 50, 190, 12, 1, 2800, ['large', 'jousting', 'moraleBonus', 'resistAura'], { crystal: 1 }],
    ]),

    /* ---------- Фабрика: машины, из Horn of the Abyss ----------
       Половина линейки неживая, два стрелка по краям линейки, дорогой поздний тир. */
    mk('factory', [
      ['halfling', 'Полурослик', 1, 4, 3, 1, 2, 6, 5, 16, 50, ['shooter:6', 'moraleBonus']],
      ['halfling_grenadier', 'Гренадёр', 1, 5, 4, 1, 3, 8, 6, 16, 65, ['shooter:8', 'moraleBonus', 'ignoreDefense:20']],
      ['mechanic', 'Механик', 2, 6, 6, 2, 4, 16, 5, 8, 120, ['breath']],
      ['engineer', 'Инженер', 2, 7, 7, 2, 4, 18, 6, 8, 150, ['breath', 'regenerate']],
      ['armadillo', 'Армадилл', 3, 7, 9, 4, 6, 25, 5, 7, 190, []],
      ['bellwether_armadillo', 'Вожак армадиллов', 3, 8, 10, 4, 6, 28, 6, 7, 230, ['magicResist:20']],
      ['automaton', 'Автоматон', 4, 10, 12, 5, 8, 35, 5, 4, 300, [NL, 'immuneJoust']],
      ['sentinel_automaton', 'Автоматон-страж', 4, 11, 13, 5, 8, 40, 6, 4, 360, [NL, 'immuneJoust', 'noRetaliation']],
      ['sandworm', 'Песчаный червь', 5, 13, 10, 10, 14, 45, 6, 3, 420, ['blindImmune', 'mindImmune', 'large']],
      ['olgoi_khorkhoi', 'Олгой-хорхой', 5, 14, 11, 10, 14, 50, 7, 3, 480, ['blindImmune', 'mindImmune', 'lifeDrain', 'large']],
      ['gunslinger', 'Стрелок', 6, 16, 12, 12, 18, 70, 6, 2, 850, ['shooter:12', 'noMeleePenalty']],
      ['bounty_hunter', 'Охотник за головами', 6, 17, 13, 13, 19, 75, 7, 2, 950, ['shooter:24', 'noMeleePenalty']],
      ['couatl', 'Коатль', 7, 20, 18, 30, 45, 170, 11, 1, 2800, [FLY, 'manaChannel', 'large'], { sulfur: 1 }],
      ['crimson_couatl', 'Багровый коатль', 7, 22, 19, 30, 45, 190, 13, 1, 3200, [FLY, 'manaChannel', 'spellImmune:3', 'large'], { sulfur: 1 }],
    ])
  );

  /* ---------- боевые машины ----------
     Не существа: в LIST их нет (не появляются в жилищах, стражах и наймах),
     но в BY_ID есть — чтобы движок боя работал с ними как с обычным стеком.
     Атака у машин нулевая: в формуле урона за них считает атака героя. */
  const MACHINES = [
    { id: 'ballista', name: 'Баллиста', faction: 'machine', tier: 0, machine: true, att: 0, def: 10, dmg: [10, 20], hp: 250, speed: 9, growth: 0,
      cost: { gold: 2500 }, ab: ['machine', 'nonliving', 'immobile', 'shooter:99', 'noRetaliation', 'noMeleePenalty'],
      desc: 'Стреляет каждый ход. С навыком «Артиллерия» ею управляет герой и она бьёт вдвое сильнее.' },
    { id: 'first_aid_tent', name: 'Палатка первой помощи', faction: 'machine', tier: 0, machine: true, att: 0, def: 10, dmg: [0, 0], hp: 75, speed: 10, growth: 0,
      cost: { gold: 750 }, ab: ['machine', 'nonliving', 'immobile', 'healer', 'noRetaliation'],
      desc: 'Лечит раненый отряд каждый ход. С навыком «Первая помощь» лечит больше и цель выбирает герой.' },
    { id: 'ammo_cart', name: 'Повозка с боеприпасами', faction: 'machine', tier: 0, machine: true, att: 0, def: 10, dmg: [0, 0], hp: 100, speed: 0, growth: 0,
      cost: { gold: 1000 }, ab: ['machine', 'nonliving', 'immobile', 'passive', 'ammo', 'noRetaliation'],
      desc: 'Пока цела, стрелки армии не тратят боезапас.' },
  ];
  /** Какая машина продаётся в кузнице города (🧠 по памяти оригинала). */
  const SMITHY = { castle: 'ballista', rampart: 'first_aid_tent', tower: 'ammo_cart', inferno: 'ammo_cart',
    necropolis: 'first_aid_tent', dungeon: 'first_aid_tent', stronghold: 'ammo_cart', fortress: 'first_aid_tent' };

  const BY_ID = Object.create(null);
  LIST.forEach(c => { BY_ID[c.id] = c; });
  MACHINES.forEach(c => { BY_ID[c.id] = c; });
  // External dwelling pilot only; deliberately excluded from LIST (towns/random generation).
  BY_ID.dreadnought = { id: 'dreadnought', name: 'Дредноут', faction: 'factory', tier: 7, upg: false, att: 21, def: 22, dmg: [30, 45], hp: 200, speed: 6, growth: 1, cost: { gold: 3200, crystal: 1 }, ab: [NL, 'large'] };

  /** Способность есть? */
  function hasAb(c, code) { return c.ab.some(a => a === code || a.startsWith(code + ':')); }
  /** Параметр способности ('shooter:12' → '12'). */
  function abParam(c, code) { const a = c.ab.find(x => x.startsWith(code + ':')); return a ? a.slice(code.length + 1) : null; }
  function abNum(c, code, dflt) { const p = abParam(c, code); return p === null ? (dflt || 0) : +p.split(':')[0]; }
  function isShooter(c) { return hasAb(c, 'shooter'); }
  function shots(c) { return abNum(c, 'shooter', 0); }
  function isFlyer(c) { return hasAb(c, 'flyer'); }
  function isMachine(c) { return !!c.machine; }
  function isUndead(c) { return hasAb(c, 'undead'); }
  function noMorale(c) { return hasAb(c, 'undead') || hasAb(c, 'nonliving'); }
  /** onHit-эффекты: [{effect, chance}] */
  function onHits(c) { return c.ab.filter(a => a.startsWith('onHit:')).map(a => { const p = a.split(':'); return { effect: p[1], chance: +p[2] }; }); }

  /**
   * AI value — ценность существа для ИИ, стражей и дипломатии (ТЗ §5.2).
   */
  function aiValue(c) {
    if (c._ai) return c._ai;
    let m = 1;
    if (isShooter(c)) m *= 1.3;
    if (isFlyer(c)) m *= 1.15;
    if (hasAb(c, 'noRetaliation')) m *= 1.2;
    if (hasAb(c, 'doubleAttack')) m *= 1.25;
    if (hasAb(c, 'breath') || hasAb(c, 'attackAll') || hasAb(c, 'threeHeaded') || hasAb(c, 'deathCloud')) m *= 1.2;
    if (hasAb(c, 'lifeDrain')) m *= 1.15;
    if (hasAb(c, 'spellImmune')) m *= 1.1;
    const others = c.ab.filter(a => !/^(shooter|flyer|noRetaliation|doubleAttack|breath|attackAll|threeHeaded|deathCloud|lifeDrain|spellImmune|large|undead|nonliving|immuneJoust|blindImmune)/.test(a)).length;
    m *= Math.pow(1.05, others);
    // калибровка под пропорции оригинальных AI value (копейщик ≈ 80, чёрный дракон ≈ 9000)
    const power = Math.pow(c.hp * (c.dmg[0] + c.dmg[1]) / 2, 0.6);
    const stats = 1 + 0.03 * (c.att + c.def);
    const speedMod = 0.9 + 0.02 * Math.min(c.speed, 15);
    c._ai = Math.round(10.7 * power * stats * speedMod * m);
    return c._ai;
  }

  const ABILITY_NAMES = {
    shooter: 'Стрелок', noMeleePenalty: 'Без штрафа в ближнем бою', noRangePenalty: 'Без штрафа за дальность', flyer: 'Летает',
    doubleAttack: 'Двойная атака', noRetaliation: 'Враг не отвечает', retaliations: 'Дополнительные ответные удары', strikeAndReturn: 'Удар и возврат',
    lifeDrain: 'Высасывает жизнь', breath: 'Дыхание (бьёт 2 гекса)', attackAll: 'Бьёт всех вокруг', threeHeaded: 'Бьёт 3 цели', deathCloud: 'Облако смерти',
    fireballShot: 'Огненный выстрел (по площади)', hate: 'Ненависть (+50 % урона)', jousting: 'Разгон (+5 %/гекс)', ignoreDefense: 'Игнорирует защиту',
    deathStare: 'Взгляд смерти', onHit: 'Эффект при ударе', dispelOnHit: 'Снимает чары при ударе', undead: 'Нежить', nonliving: 'Неживое',
    magicResist: 'Сопротивление магии', spellDamageReduce: 'Меньше урона от магии', spellImmune: 'Иммунитет к магии', mindImmune: 'Иммунитет к магии разума',
    moraleBonus: '+1 мораль армии', enemyMorale: '−1 мораль врагу', enemyLuck: '−1 удача врагу', minMorale: 'Мораль не ниже +1', regenerate: 'Регенерация',
    fireShield: 'Огненный щит', fireImmune: 'Иммунитет к огню', manaDrain: 'Вытягивает ману', bind: 'Связывает', resistAura: 'Аура сопротивления',
    wallShooter: 'Стреляет по стенам', resurrectOnce: 'Воскрешение (раз за бой)', raiseDemons: 'Поднимает демонов', raise: 'Поднимает павших своих', castRandomBuff: 'Благословляет союзников',
    castBloodlust: 'Жажда крови союзнику', manaChannel: 'Перехват маны', immuneJoust: 'Иммунитет к разгону', blindImmune: 'Иммунитет к ослеплению', large: 'Крупное (занимает 2 гекса)',
    deathBlow: 'Смертельный удар', machine: 'Боевая машина', immobile: 'Не двигается', healer: 'Лечит союзников', ammo: 'Боезапас союзников не кончается', passive: 'Не действует',
  };
  function abilityText(c) {
    return c.ab.map(a => {
      const [code, p] = a.split(':');
      let s = ABILITY_NAMES[code] || code;
      if (code === 'shooter') s += ' (' + p + ' выстр.)';
      else if (code === 'retaliations') s = p === '99' ? 'Безлимитные ответные удары' : p + ' ответных удара';
      else if (code === 'magicResist' || code === 'spellDamageReduce' || code === 'ignoreDefense' || code === 'fireShield') s += ' ' + p + ' %';
      else if (code === 'spellImmune') s += p === '5' ? ' (вся)' : ' (ур. 1–' + p + ')';
      else if (code === 'onHit') { const [eff, ch] = a.split(':').slice(1); s = ({ curse: 'Проклятие', blind: 'Ослепление', petrify: 'Окаменение', paralyze: 'Паралич', disease: 'Болезнь', weakness: 'Слабость', poison: 'Яд', aging: 'Старение', lightning: 'Удар молнии' })[eff] + ' ' + ch + ' %'; }
      else if (code === 'deathBlow') s = 'Смертельный удар ' + p + ' %';
      else if (code === 'hate') s = 'Ненависть: ' + p.split(',').map(id => (BY_ID[id] || { name: id }).name).join(', ');
      return s;
    });
  }

  H3.Creatures = { LIST, MACHINES, SMITHY, BY_ID, get: id => BY_ID[id], hasAb, isMachine, abParam, abNum, isShooter, shots, isFlyer, isUndead, noMorale, onHits, aiValue, abilityText, ABILITY_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = H3.Creatures;
})(typeof window !== 'undefined' ? window : globalThis);
