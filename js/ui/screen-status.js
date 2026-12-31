// Status screen, with its Classes tab.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var scrollX = S.scrollX;
  var notify = S.notify;
  var formatMoney = S.formatMoney;

  // ---------- Status screen ----------

  // Phase 6a: Status gains a Classes tab alongside the original single-panel layout (archived:
  // "going to the Status page... clicking the Classes tab" — Classes.md). 'stats' preserves the
  // exact Phase 1-5 layout; 'classes' is new.
  var statusTab = 'stats';
  // Also entries under Status in the wide-window menu (Game.renderNav in index.html).
  var STATUS_TABS = [['stats', 'Stats & Skills'], ['classes', 'Classes']];

  function refreshStatusScreen() {
    renderStatus(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  function classLabel(c) {
    if (!Game.Classes) return 'None';
    // v1.11 Hero Tree: every active class (lineage tiers 1-3, then the Legendary slot), in order.
    var names = Game.Classes.activeClassIds(c).map(function (id) {
      return (Game.Classes.getClass(id) || {}).name || id;
    });
    return names.length ? names.join(' / ') : 'None';
  }

  // The hero as in battle, in the free space on the right of the top panel (docs/SPEC-BATTLE-SCENE.md,
  // "The hero on the Status screen"). css/theme.css sets the size of an art pixel, --s.
  function heroPortrait(c) {
    var scene = Game.UI.BattleScene;
    if (!scene || !scene.heroPicture) return null;
    var hero = scene.heroPicture(c), legend = scene.legendPicture(c);
    // Art pixels: how far the picture reaches to the left of the feet and above the ground.
    var reach = Math.max(hero.feet, legend ? -legend.at[0] : 0);
    var tall = Math.max(hero.size[1], legend ? legend.at[1] + legend.size[1] : 0);

    function art(n) { return 'calc(var(--s) * ' + n + 'px)'; }
    var frame = el('div', { class: 'status-hero',
      style: 'width: ' + art(reach + hero.size[0] - hero.feet) + '; height: ' + art(tall) + ';' });
    function sprite(file, x, up, size, alt) {
      var img = el('img', { class: 'company-sprite', alt: alt,
        style: 'left: ' + art(reach + x) + '; width: ' + art(size[0]) + '; height: ' + art(size[1]) + '; margin-bottom: ' + art(up) + ';' });
      img.onerror = function () { frame.className = 'bscene-off'; };
      img.src = Game.UI.sceneSrc(file);
      frame.appendChild(img);
    }
    frame.appendChild(el('div', { class: 'company-shadow', style: 'left: ' + art(reach - 15) + '; width: ' + art(30) + ';' }));
    if (legend) sprite(legend.file, legend.at[0], legend.at[1], legend.size, '');
    sprite(hero.file, -hero.feet, 0, hero.size, 'Picture of ' + c.name);
    return frame;
  }

  function renderStatus(root) {
    root.innerHTML = '';
    var c = Game.state.character;

    root.appendChild(el('div', { class: 'tcat' }, ['Status']));

    var tabs = el('div', { class: 'techset-tabs' });
    STATUS_TABS.forEach(function (pair) {
      tabs.appendChild(el('span', {
        class: 'infobox-tab' + (statusTab === pair[0] ? ' active' : ''),
        onclick: function () { S.openTab('status', pair[0]); }
      }, [pair[1]]));
    });
    root.appendChild(tabs);

    if (statusTab === 'classes') {
      renderStatusClasses(root, c);
      return;
    }

    var top = el('div', { class: 'panel mt8 status-top' });
    var portrait = heroPortrait(c);
    if (portrait) top.appendChild(portrait);

    var identity = el('div', { class: 'mt4' }, [
      el('b', {}, [c.name]), ' the ', c.race, ' (', c.gender, ')'
    ]);
    top.appendChild(identity);

    var levelRow = el('div', { class: 'hrpg-table mt8' });
    levelRow.appendChild(makeInfoRow('Level', String(c.level) + (c.level >= BALANCE.LEVEL_CAP ? ' (MAX)' : '')));
    levelRow.appendChild(makeInfoRow('Class', classLabel(c)));
    // v1.9.1 (docs/SPEC-COMPANION-SYSTEM.md §7.2): the bound companion is semi-permanent — its HP
    // carries between fights — so surface it out of battle too, alongside class identity. [invented]
    if (Game.Companion) {
      var compStatusText = 'None bound';
      if (c.companion) {
        var compKindS = Game.Companion.getKind(c.companion.kindId);
        compStatusText = (compKindS ? compKindS.name : c.companion.kindId) + ' (' + c.companion.hp + ' / ' + Game.Companion.hpMaxFor(c) + ' HP)';
      }
      levelRow.appendChild(makeInfoRow('Companion', compStatusText));
    }
    levelRow.appendChild(makeInfoRow('Monster Kills', String(c.monsterKills)));
    var hunterRank = Game.Notes && Game.Notes.rank(c);
    if (hunterRank) levelRow.appendChild(makeInfoRow('Hunter rank', hunterRank));
    levelRow.appendChild(makeInfoRow('Deaths', String(c.deaths)));
    if (Game.Arena && (c.honor > 0 || c.ascensionHigh > 0)) {
      levelRow.appendChild(makeInfoRow('Colosseum', (Game.Arena.title(c) || 'No title yet') +
        ' — Honor ' + c.honor + ' — Highest tier ' + (c.ascensionHigh || 'none')));
    }
    top.appendChild(scrollX(levelRow));

    var xpNeeded = Game.Character.xpNeededForNext(c);
    var xpInto = Game.Character.xpIntoCurrentLevel(c);
    // F1 balance-to-100: at BALANCE.LEVEL_CAP, xpNeededForNext returns 0 (nothing left to show
    // progress toward) — guard the percentage so it reads 100%/"MAX LEVEL" instead of NaN from a
    // 0/0 division.
    var atCap = c.level >= BALANCE.LEVEL_CAP;
    var xpPct = atCap ? 100 : Math.max(0, Math.min(100, Math.round((xpInto / xpNeeded) * 100)));
    top.appendChild(el('div', { class: 'mt8' }, [Game.UI.amountIcon('xp'), el('b', {}, ['Level Progress'])]));
    top.appendChild(el('div', { class: 'statbar-track status-xp' }, [
      el('div', { class: 'statbar-fill xp', style: 'width:' + xpPct + '%;' }),
      el('div', { class: 'statbar-text' }, [atCap ? 'MAX LEVEL' : (xpInto + ' / ' + xpNeeded + ' XP')])
    ]));

    top.appendChild(el('div', { class: 'mt8' }, [
      el('b', {}, ['Stat Points available: ' + c.statPoints + '   Training Points: ' + c.trainingPoints])
    ]));

    // v1.4 UX transparency pass (user-directed 2026-07-12): a level-up frequently lands a player
    // on the Status screen with unspent Stat Points and no explanation of what to do with them —
    // this banner spells it out and points at both the spend (+) and info (ⓘ) affordances below.
    if (c.statPoints > 0) {
      top.appendChild(el('div', { class: 'levelup-hint mt8' }, [
        'You have ' + c.statPoints + ' unspent Stat Point' + (c.statPoints === 1 ? '' : 's') +
        ' from leveling — click + to raise a stat, or ⓘ to see what it does.'
      ]));
    }

    function purse(kind, label, value) {
      return el('span', {}, [Game.UI.amountIcon(kind), el('b', {}, [label + ': ']), String(value)]);
    }
    var wealth = el('div', { class: 'mt8 purse' }, [
      purse('gold', 'Gold', formatMoney(c)),
      purse('shard', 'Anima Shards', c.animaShards),
      // v1.4 P2 (G1): Advantage Points, a kills-only currency spent at a town's AA Exchange.
      purse('ap', 'Advantage Points', c.ap || 0)
    ]);
    top.appendChild(wealth);

    // Feature B (user-directed): afflictions shown in dark red (also shown on the battle "Your
    // Vitality" panel — see screen-battle.js).
    if (Game.Character && Game.Character.hasAffliction && Game.Character.hasAffliction(c, 'haunting')) {
      top.appendChild(el('div', { class: 'mt8 affliction-red' }, ['Haunted — magical/consumable healing halved. Cleanse at a Spirit Shrine.']));
    }

    root.appendChild(top);

    // v1.4 UX transparency pass (user-directed 2026-07-12): "ⓘ" affordance next to a stat/pool
    // that has a Game.Data.statInfo entry (js/data/statinfo.js) — opens Game.Infobox.openStat,
    // which reuses the same overlay plumbing as the item/tech info windows. A plain unicode glyph
    // (not an icon asset) per the brief, so no new assets/test_icons.js coverage is needed.
    function statInfoGlyph(key, label) {
      return el('span', {
        class: 'info-btn',
        title: 'About ' + label,
        onclick: function (ev) {
          if (ev && ev.stopPropagation) ev.stopPropagation();
          Game.Infobox.openStat(key, c);
        }
      }, ['ⓘ']);
    }

    // ---- Two-column reflow: left = primary stats + combat stats, right = skills ----
    // (v1.4 UX transparency pass; collapses to a single column at <=640px, see css/theme.css
    // .status-columns — matches the existing Mobile M1 640px breakpoint.)
    var columns = el('div', { class: 'status-columns' });
    var leftCol = el('div', { class: 'status-col status-col-left' });
    var rightCol = el('div', { class: 'status-col status-col-right' });

    var statNames = [
      ['strength', 'Strength'],
      ['vitality', 'Vitality'],
      ['dexterity', 'Dexterity'],
      ['intelligence', 'Intelligence'],
      ['endurance', 'Endurance']
    ];

    leftCol.appendChild(el('div', { class: 'tcat mt8' }, ['Primary Stats']));
    var statsPanel = el('div', { class: 'panel' });
    var statsBlock = el('div', { class: 'mt4' });
    statNames.forEach(function (pair) {
      var key = pair[0], label = pair[1];
      var row = el('div', { class: 'stat-row' }, [
        el('span', { class: 'stat-name' }, [label]),
        el('span', { class: 'stat-value' }, [String(c[key])]),
        statInfoGlyph(key, label),
        c.statPoints > 0 ? el('button', {
          class: 'button',
          'data-tip': 'stat-plus',
          onclick: function () {
            Game.Character.spendStatPoint(c, key);
            Game.persist();
            renderStatus(document.getElementById('maincontent'));
            Game.renderStatusBars();
          }
        }, ['+']) : null
      ]);
      statsBlock.appendChild(row);
    });
    statsPanel.appendChild(statsBlock);
    leftCol.appendChild(statsPanel);

    leftCol.appendChild(el('div', { class: 'tcat mt8' }, ['Combat Stats']));
    var combatPanel = el('div', { class: 'panel' });
    var combatBlock = el('div', { class: 'mt4 combat-stats' });
    // docs/SPEC-SECONDARY-STATS.md §2.11. Every stat always shows, also at 0, so a player sees what
    // gear, classes and blessings can raise. The secondary stats are the UNSCALED aggregator (no Fear
    // scaling outside battle, per §2.1).
    function statRow(label, value, infoKey) {
      return el('div', { class: 'stat-row' }, [
        el('span', { class: 'stat-name' }, [label]),
        el('span', { class: 'stat-value' }, [String(value)]),
        statInfoGlyph(infoKey, label)
      ]);
    }
    function percent(value) { return (Math.round(value * 1000) / 10) + '%'; }
    function secondary(key) { return Game.Character.getSecondaryStat(c, key); }
    var baseStats = el('div', {}, [
      statRow('Damage', Game.Character.getDamage(c), 'damage'),
      statRow('Accuracy', percent(secondary('accuracy')), 'accuracy'),
      statRow('Armor', Game.Character.getArmor(c), 'armor'),
      statRow('Magic Armor', Game.Character.getMagicArmor(c), 'magicArmor'),
      statRow('Block Chance', percent(Game.Character.getBlockChance(c)), 'block'),
      statRow('Hit Points', c.hitPoints + ' / ' + c.hitPointsMax, 'hitPoints'),
      statRow('Energy', c.energy + ' / ' + c.energyMax, 'energy')
    ]);
    var secondaryStats = el('div', {}, [
      statRow('Critical Strike Chance', percent(secondary('critChance')), 'critChance'),
      statRow('Critical Strike Damage', percent(secondary('critDamage')), 'critDamage'),
      // The chance a basic attack rolls against, not a gear stat.
      statRow('Double Attack Chance', percent(Game.Battle ? Game.Battle.playerDoubleAttackChance(c) : 0), 'doubleAttack'),
      statRow('Armor Penetration', percent(secondary('armorPen')), 'armorPen'),
      statRow('Spell Power', secondary('spellPower'), 'spellPower'),
      statRow('Luck', secondary('luck'), 'luck')
    ]);
    combatBlock.appendChild(baseStats);
    combatBlock.appendChild(secondaryStats);
    combatPanel.appendChild(combatBlock);
    leftCol.appendChild(combatPanel);

    // Skills table
    rightCol.appendChild(el('div', { class: 'tcat mt8' }, ['Skills']));
    var skillsPanel = el('div', { class: 'panel' });
    var cap = Game.Character.skillCap(c);
    skillsPanel.appendChild(el('div', { class: 'smallfont mt4' }, ['Skill cap at your level: ' + cap]));

    var skillTable = el('div', { class: 'hrpg-table mt4' });
    BALANCE.SKILLS.concat(BALANCE.TRAVEL_SKILLS).forEach(function (skillName, idx) {
      var sk = c.skills[skillName];
      var xpForNext = skillXpForLevel(sk.level + 1);
      var pct = xpForNext > 0 ? Math.min(100, Math.round((sk.xp / xpForNext) * 100)) : 0;
      var row = el('div', { class: 'stat-row alt' + (idx % 2) }, [
        el('span', { class: 'stat-name' }, [skillName,
          // Skills that unlock things on hunting trips list them (docs/SPEC-TRIP-EXPANSION.md section 5).
          Object.keys(BALANCE.TRIP_UNLOCKS).some(function (k) { return BALANCE.TRIP_UNLOCKS[k].skill === skillName; })
            ? statInfoGlyph(skillName, skillName) : null]),
        el('span', { class: 'stat-value' }, ['Lv ' + sk.level]),
        el('span', { class: 'skill-xp-track' }, [el('span', { class: 'skill-xp-fill', style: 'width:' + pct + '%; display:block;' })]),
        el('span', { class: 'tinyfont skill-effect' }, [skillEffectFor(c, skillName)])
      ]);
      skillTable.appendChild(row);
    });
    skillsPanel.appendChild(scrollX(skillTable));
    rightCol.appendChild(skillsPanel);

    columns.appendChild(leftCol);
    columns.appendChild(rightCol);
    root.appendChild(columns);
  }

  // ---------- Status: Classes tab (Phase 6a; DESIGN.md §3, Classes.md) ----------
  // [revised] v1.11 (docs/SPEC-CLASS-LINEAGE.md section 2.5): the archived Primary/Secondary boxes,
  // Deactivate button and Inactive Classes list are replaced by the Hero Tree panel: Calling /
  // Ascension / Mastery (lineage tiers 1-3, permanent) + one Legendary row with [Set Legendary] /
  // [Unslot], enabled only in a town with an Academy (R5).
  // v1.1 revision (DESIGN.md §3): 'Base' / 'Advanced' / 'Legendary', keyed off classDef.tier.
  // v1.2 Phase 2 (docs/SPEC-V1.2.md Phase 2) adds 'Third Tier' for tier 3 (Shadowknight/Magus/
  // Gambit) and moves Legendary to tier 4 (Runeblade/Vaultbreaker/Heir of the Echo) — checked via
  // classDef.legendary first so the label is robust to the exact tier number.
  function tierLabel(classDef) {
    if (classDef.legendary) return 'Legendary';
    if (classDef.tier === 3) return 'Third Tier';
    if (classDef.tier === 2) return 'Advanced';
    return 'Base';
  }

  // Baseline lineage suffix for an advanced (tier 2) class, e.g. " (advances Warrior)".
  function lineageSuffix(classDef) {
    if (!classDef.baseClass) return '';
    var baseDef = Game.Classes.getClass(classDef.baseClass);
    return ' (advances ' + (baseDef ? baseDef.name : classDef.baseClass) + ')';
  }

  // True while standing in a town with an Academy (the R5 facility check, mirrors buyAbility).
  function atAcademy() {
    if (!Game.World || !Game.World.currentArea) return false;
    return !!Game.World.getFacility(Game.World.currentArea(), 'academy');
  }

  // One class's name, Class Level and XP progress (or "Mastered" once maxed, R8a).
  function appendClassProgress(row, c, classId) {
    var classDef = Game.Classes.getClass(classId);
    var entry = c.classes[classId] || { classXp: 0, classLevelsEarned: 0, classLevelsSpent: 0 };
    row.appendChild(el('span', { class: 'stat-value' }, [
      classDef ? (classDef.name + lineageSuffix(classDef)) : classId
    ]));
    var unspent = Game.Classes.unspentClassLevels(c, classId);
    if (Game.Classes.isClassMaxed(c, classId)) {
      row.appendChild(el('span', { class: 'tinyfont' }, [
        ' Class Lv ' + entry.classLevelsEarned + ' \u2014 Mastered, unspent: ' + unspent
      ]));
      return;
    }
    // +2/+1 offset matches Game.Classes.grantClassXp's level-up threshold convention (see
    // that function's comment): classLevelsEarned already counts "class level 1" at zero.
    var xpForNext = Game.Classes.classXpForLevel(entry.classLevelsEarned + 2);
    var xpBase = Game.Classes.classXpForLevel(entry.classLevelsEarned + 1);
    row.appendChild(el('span', { class: 'tinyfont' }, [
      ' Class Lv ' + entry.classLevelsEarned + ' (' + Math.max(0, entry.classXp - xpBase) + '/' +
      Math.max(1, xpForNext - xpBase) + ' XP), unspent: ' + unspent
    ]));
  }

  // Legendary slot row + "Unlocked Legendaries" list, shared by Status > Classes and the Academy.
  // Buttons are enabled only at an Academy (R5); elsewhere they carry the hint text instead.
  function renderLegendaryRows(panel, c, refresh) {
    var inTown = atAcademy();
    var hint = 'Visit an Academy to change your Legendary.';
    function swap(classId) {
      var res = Game.Classes.setLegendary(c, classId);
      notify(res.message);
      Game.persist();
      refresh();
    }
    var obtainedLegs = Object.keys(c.classes || {}).filter(function (id) {
      var d = Game.Classes.getClass(id);
      return d && d.legendary;
    });
    var slotted = c.legendaryClass || null;
    var row = el('div', { class: 'stat-row' });
    row.appendChild(el('span', { class: 'stat-name' }, ['Legendary']));
    if (slotted) {
      appendClassProgress(row, c, slotted);
      row.appendChild(el('button', {
        class: 'button',
        title: inTown ? '' : hint,
        disabled: inTown ? null : 'disabled',
        onclick: function () { swap(null); }
      }, ['Unslot']));
    } else {
      row.appendChild(el('span', { class: 'tinyfont' }, [obtainedLegs.length ? 'No Legendary chosen' : '???']));
    }
    panel.appendChild(row);
    var others = obtainedLegs.filter(function (id) { return id !== slotted; });
    if (others.length) {
      panel.appendChild(el('div', { class: 'tcat2 mt8' }, ['Unlocked Legendaries']));
      others.forEach(function (id, idx) {
        var d = Game.Classes.getClass(id);
        var entry = c.classes[id];
        panel.appendChild(el('div', { class: 'stat-row alt' + (idx % 2) }, [
          el('span', { class: 'stat-name' }, [d.name]),
          el('span', { class: 'tinyfont' }, [' Class Lv ' + entry.classLevelsEarned]),
          el('button', {
            class: 'button',
            title: inTown ? '' : hint,
            disabled: inTown ? null : 'disabled',
            onclick: function () { swap(id); }
          }, ['Set Legendary'])
        ]));
      });
    }
    if ((slotted || others.length) && !inTown) {
      panel.appendChild(el('div', { class: 'tinyfont mt4' }, [hint]));
    }
  }

  function renderStatusClasses(root, c) {
    if (!c.classes) c.classes = {};

    // revised: user-directed v1.1, overrides archived level-30 first-class rule (Classes.md:
    // "you must be at least level 30 in order to obtain a class") — the base trio now arrives at
    // level 5 via "The First Calling" (js/data/quests.js first_calling).
    if (c.level < 5 && Object.keys(c.classes).length === 0) {
      root.appendChild(el('div', { class: 'panel mt8' }, [
        el('div', { class: 'smallfont' }, [
          'Your first class awaits at level 5 — seek the tavern in Eldor.'
        ])
      ]));
      return;
    }

    // ---- Hero Tree (SPEC-CLASS-LINEAGE section 2.5) ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Hero Tree']));
    var treePanel = el('div', { class: 'panel' });
    var TREE_ROWS = {
      1: { label: 'Calling', empty: 'Unlocks at level 5 \u2014 The First Calling' },
      2: { label: 'Ascension', empty: 'Unlocks at level 30 \u2014 The Trials of Ascension' },
      3: { label: 'Mastery', empty: 'Unlocks at level 60 \u2014 The Master\'s Calling' }
    };
    Game.Classes.lineageOf(c).forEach(function (rec) {
      var info = TREE_ROWS[rec.tier];
      var row = el('div', { class: 'stat-row' });
      row.appendChild(el('span', { class: 'stat-name' }, [info.label]));
      if (!rec.classId) {
        row.appendChild(el('span', { class: 'tinyfont' }, [info.empty]));
      } else {
        appendClassProgress(row, c, rec.classId);
      }
      treePanel.appendChild(row);
    });
    renderLegendaryRows(treePanel, c, refreshStatusScreen);
    root.appendChild(treePanel);

    // Sorts class ids by tier (Base 1 -> Advanced 2 -> Third Tier 3 -> Legendary 4, DESIGN.md §3
    // v1.1 revision + v1.2 Phase 2), dropping any id with no resolvable definition. Used by both
    // the Class Abilities roster below so it groups consistently.
    function sortByTier(ids) {
      return ids
        .map(function (id) { return { id: id, def: Game.Classes.getClass(id) }; })
        .filter(function (rec) { return !!rec.def; })
        .sort(function (a, b) { return (a.def.tier || 1) - (b.def.tier || 1); });
    }

    // ---- Ability roster per obtained class (owned + available, read-only here; purchased at
    // the Academy's Class Abilities section) ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Class Abilities']));
    var abilitiesPanel = el('div', { class: 'panel' });
    var obtainedRecs = sortByTier(Object.keys(c.classes));
    if (obtainedRecs.length === 0) {
      abilitiesPanel.appendChild(el('div', { class: 'smallfont' }, ['You have not obtained any classes yet.']));
    } else {
      var lastAbilityTier = null;
      obtainedRecs.forEach(function (rec, idx) {
        var classId = rec.id;
        var classDef = rec.def;
        var entry = c.classes[classId];
        if (tierLabel(classDef) !== lastAbilityTier) {
          lastAbilityTier = tierLabel(classDef);
          abilitiesPanel.appendChild(el('div', { class: idx > 0 ? 'tcat mt8' : 'tcat' }, [lastAbilityTier]));
        }
        abilitiesPanel.appendChild(el('div', { class: 'tcat2 mt4' }, [classDef.name + lineageSuffix(classDef)]));
        classDef.abilities.forEach(function (ability) {
          var owned = entry.abilities.indexOf(ability.id) !== -1;
          abilitiesPanel.appendChild(el('div', { class: 'stat-row' + (owned ? ' greyed' : '') }, [
            el('span', { class: 'stat-name' }, [ability.name]),
            el('span', { class: 'tinyfont' }, [ability.classLevelCost + ' Class Lv' + (owned ? ' — owned' : '')]),
            el('span', { class: 'tinyfont' }, [ability.desc])
          ]));
        });
      });
      abilitiesPanel.appendChild(el('div', { class: 'smallfont mt8' }, ['Purchase abilities at an Academy (Town screen) while the class is active (your Hero Tree and slotted Legendary).']));
    }
    root.appendChild(abilitiesPanel);
  }

  function skillXpForLevel(lvl) {
    return BALANCE.SKILL_XP_FOR_LEVEL(lvl); // invented curve, centralized in balance.js (Phase 3)
  }

  function makeInfoRow(label, value) {
    return el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, [label]),
      el('span', {}, [value])
    ]);
  }

  // v1.2 Phase 1: skill-effect display (SPEC-V1.2.md Phase 1 file list — "minimal js/ui/
  // screens.js for the offhand slot and skill-effect display"). Read-only: mirrors the same
  // formulas js/core/character.js, js/core/inventory.js, and js/core/battle.js apply, so the
  // Status screen's Skills table shows what each skill is currently worth in combat.
  var SKILL_EFFECT_WEAPON_SKILLS = ['Swords', 'Polearms', 'Knives', 'Rods', 'Hand to Hand'];
  var SKILL_EFFECT_ARMOR_SKILLS = ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields'];
  // v1.8.1 (playtest feedback 2026-07-19 #5, docs/REVIEW-2026-07-19-FEEDBACK.md): the v1.6
  // CB-2 spell-power scaling (BALANCE.MAGIC_SKILL_DAMAGE_PER_LEVEL, battle.js
  // techEffectivePower) existed but was invisible here — skillEffectFor returned '' for all
  // five schools. Display-only mirror of the shipped formula, like every branch above.
  var SKILL_EFFECT_MAGIC_SCHOOLS = ['Evocation', 'Conjuration', 'Alteration', 'Absorption', 'Abjuration'];

  function skillEffectFor(c, skillName) {
    var lvl = (c.skills[skillName] && c.skills[skillName].level) || 0;
    if (SKILL_EFFECT_WEAPON_SKILLS.indexOf(skillName) !== -1) {
      var dmgPct = Math.min(BALANCE.WEAPON_SKILL_DAMAGE_PER_LEVEL * lvl, BALANCE.WEAPON_SKILL_DAMAGE_CAP);
      return '+' + Math.round(dmgPct * 100) + '% Damage when wielded';
    }
    if (SKILL_EFFECT_ARMOR_SKILLS.indexOf(skillName) !== -1) {
      var armorPct = Math.min(BALANCE.ARMOR_SKILL_ARMOR_PER_LEVEL * lvl, BALANCE.ARMOR_SKILL_ARMOR_CAP);
      // docs/SPEC-NONDEX-DEFENSE.md §2.3: Heavy/Medium Armor also brace — M = a full set's brace
      // (Endurance included, before the cap). Light Armor and Shields keep the plain line.
      if (skillName === 'Heavy Armor' || skillName === 'Medium Armor') {
        var braceM = BALANCE.BRACE_PER_ARMOR_SKILL_LEVEL * lvl * (1 + BALANCE.BRACE_PER_ENDURANCE * c.endurance);
        return '+' + Math.round(armorPct * 100) + '% Armor and -' + Math.round(braceM * 100) + '% damage taken when worn';
      }
      return '+' + Math.round(armorPct * 100) + '% Armor when worn';
    }
    if (SKILL_EFFECT_MAGIC_SCHOOLS.indexOf(skillName) !== -1) {
      var spellPct = Math.min(BALANCE.MAGIC_SKILL_DAMAGE_PER_LEVEL * lvl, BALANCE.MAGIC_SKILL_DAMAGE_CAP);
      return '+' + Math.round(spellPct * 100) + '% spell power with ' + skillName + ' techniques';
    }
    if (skillName === 'Dodge' && Game.Battle && Game.Battle.playerDodgeChance) {
      return Math.round(Game.Battle.playerDodgeChance(c) * 100) + '% Dodge chance';
    }
    if (skillName === 'Double Attack' && Game.Battle && Game.Battle.playerDoubleAttackChance) {
      return (Math.round(Game.Battle.playerDoubleAttackChance(c) * 1000) / 10) + '% Double Attack chance';
    }
    if (skillName === 'Thievery') {
      var goldPct = Math.min(BALANCE.THIEVERY_GOLD_PER_LEVEL * lvl, BALANCE.THIEVERY_GOLD_CAP);
      var stealPct = Math.min(BALANCE.THIEVERY_STEAL_PER_LEVEL * lvl, BALANCE.THIEVERY_STEAL_CAP);
      return '+' + Math.round(goldPct * 100) + '% bonus gold, ' + Math.round(stealPct * 100) + '% steal chance';
    }
    // docs/SPEC-HUNTING-TRIPS.md section 3
    var travel = skillName === 'Tracking' ? ['Stalk', 'fights'] : skillName === 'Herb Lore' ? ['Gather', 'finds'] : null;
    if (travel) {
      var share = BALANCE.TRIP_STANCES[travel[0].toLowerCase()].fight;
      var grown = Math.min(1, lvl / BALANCE.TRIP_SKILL_FULL_LEVEL[skillName]);
      return '+' + Math.round((Math.abs(share) + BALANCE.TRIP_SKILL_FIGHT * grown) * 100) + '% ' + travel[1] + ' with ' + travel[0];
    }
    if (skillName === 'Dual Wield') {
      var dwPct = Math.min(BALANCE.DUAL_WIELD_OFFHAND_MULT_BASE + BALANCE.DUAL_WIELD_OFFHAND_MULT_PER_LEVEL * lvl, BALANCE.DUAL_WIELD_OFFHAND_MULT_CAP);
      return Math.round(dwPct * 100) + '% offhand damage';
    }
    return '';
  }

  S.renderStatus = renderStatus;
  S.renderLegendaryRows = renderLegendaryRows;
  S.menuTabs.status = {
    list: STATUS_TABS,
    get: function () { return statusTab; },
    set: function (tab) { statusTab = tab; }
  };
})();

window.Game = Game;
