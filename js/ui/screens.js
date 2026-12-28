// HeroRPG remake — screen router + Phase 1 screens (creation wizard, Status).

var Game = window.Game || {};

Game.Screens = (function () {

  var LORE = {
    Human: 'Humans were the first race to populate the world. They are a taller race whose appearance differs greatly from person to person. Their homeland is found on the plains of Averast where their kingdom of Eldor flourishes. Humans have their own unique endeavors that other races don’t care to bother with. They have become obsessed with trade and making their economy thrive between their cities.',
    Arkan: 'The Arkan are a proud people who once called the Forests of Kuraan their home. However, they were overrun by a tribal race known as the Majiku. They were forced to the Plains of Averast where the Humans reside. There they established the city of Saratus, a grand circular city focused on the study of magic and technology. The Arkan culture reflects the oriental culture in both appearance and tradition. While the Arkan have no standing army, many citizens present themselves as mercenaries to fight for the cause of the nation. They traditionally fight with runic blades or bows and arrows. Battlemages reinforce the front with white and black magic derived from the study of runes.'
  };

  var wizard = {
    step: 1,
    race: null,
    skillPoints: {},
    name: '',
    gender: 'Male'
  };

  function resetWizard() {
    wizard = { step: 1, race: null, skillPoints: {}, name: '', gender: 'Male' };
    for (var i = 0; i < BALANCE.SKILLS.length; i++) {
      wizard.skillPoints[BALANCE.SKILLS[i]] = 0;
    }
  }
  resetWizard();

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        if (attrs[k] === null || attrs[k] === undefined) continue;
        if (k === 'class') e.className = attrs[k];
        else if (k === 'html') e.innerHTML = attrs[k];
        else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') e.addEventListener(k.slice(2), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      }
    }
    // docs/REVIEW-2026-07-11.md UX #20: clickable rows, tabs and slots are reachable with Tab and
    // announced as buttons (js/ui/keyboard.js handles Enter/Space).
    if (attrs && typeof attrs.onclick === 'function' && !/^(button|a|input|select|textarea)$/i.test(tag)) {
      if (attrs.tabindex === undefined || attrs.tabindex === null) e.setAttribute('tabindex', '0');
      if (!attrs.role) e.setAttribute('role', 'button');
    }
    if (children) {
      for (var i = 0; i < children.length; i++) {
        if (children[i] == null) continue;
        e.appendChild(typeof children[i] === 'string' ? document.createTextNode(children[i]) : children[i]);
      }
    }
    return e;
  }

  // v1.4 Mobile M2 (SPEC-MOBILE-UI.md §4 M2, audit A9): wraps a wide row-panel node in a
  // `.scroll-x` container (css/theme.css, overflow-x:auto) so a narrow viewport scrolls just
  // that panel, never the page body. Caller appends the returned wrapper instead of `node`.
  function scrollX(node) {
    var wrap = el('div', { class: 'scroll-x' });
    wrap.appendChild(node);
    return wrap;
  }

  // v1.6 P3 (EI-3b, SPEC-V1.6-REBALANCE.md §3, REVIEW-2026-07-16.md EI-3) [invented]: a quest_
  // material nothing can still need (Game.Quests.materialStillUseful, EI-3a) is pure inventory
  // clutter — sell/discard confirms below skip the extra click ONLY for this case, never for a
  // quest_ item some quest is still actively collecting (that keeps the normal confirm — an
  // accidental discard mid-collection would cost real progress) and never for a non-quest_ item.
  // Defensive default: if the helper is ever unavailable, treat the item as STILL useful (keep
  // the confirm) rather than silently dropping the safety net.
  function isSpentQuestMaterial(c, itemId) {
    if (!itemId || itemId.indexOf('quest_') !== 0) return false;
    if (!(Game.Quests && Game.Quests.materialStillUseful)) return false;
    return !Game.Quests.materialStillUseful(c, itemId);
  }

  // v1.4 Mobile M3 (SPEC-MOBILE-UI.md §4 M3, audit A8/high-frequency-alert item): replaces
  // alert() for the high-frequency Hunt/Camp/Forage/touch-token results with the shared
  // Game.UI.toast helper (defined near the end of this file). Guarded the same defensive way as
  // Game.renderActions' other cross-module hooks (CLAUDE.md "guarded-hook pattern") so an
  // environment that never wired up Game.UI.toast (or a #toastbar element) falls back to the
  // original alert() instead of silently losing the message.
  function notify(message) {
    if (Game.UI && Game.UI.toast) { Game.UI.toast(message); } else { alert(message); }
  }

  function skillPointTotal() {
    var total = 0;
    for (var s in wizard.skillPoints) {
      if (Object.prototype.hasOwnProperty.call(wizard.skillPoints, s)) total += wizard.skillPoints[s];
    }
    return total;
  }

  // ---------- Creation wizard ----------

  function renderCreation(root) {
    root.innerHTML = '';
    var panelWrap = el('div', { class: 'tcat' }, ['Character Creation — Step ' + wizard.step + ' of 3']);
    var body = el('div', { class: 'panel' });

    if (wizard.step === 1) body.appendChild(renderStep1());
    else if (wizard.step === 2) body.appendChild(renderStep2());
    else body.appendChild(renderStep3());

    root.appendChild(panelWrap);
    root.appendChild(body);
  }

  function renderStep1() {
    var wrap = el('div', {});
    wrap.appendChild(el('p', {}, ['Choose your race.']));

    BALANCE.RACES.forEach(function (race) {
      var selected = wizard.race === race;
      var box = el('div', {
        class: 'race-choice' + (selected ? ' selected' : ''),
        onclick: function () {
          wizard.race = race;
          renderCreation(document.getElementById('maincontent'));
        }
      }, [
        el('h3', {}, [race]),
        el('div', { class: 'smallfont' }, [LORE[race]])
      ]);
      wrap.appendChild(box);
    });

    var footer = el('div', { class: 'wizard-footer' }, [
      el('span', {}, ['']),
      el('button', {
        class: 'button',
        disabled: wizard.race ? null : 'disabled',
        onclick: function () {
          if (!wizard.race) return;
          wizard.step = 2;
          renderCreation(document.getElementById('maincontent'));
        }
      }, ['Next'])
    ]);
    wrap.appendChild(footer);
    return wrap;
  }

  // One skill on the creation screen: name + what it does on the left, - value + on the right.
  function creationSkillRow(skill, remaining, idx) {
    var value = wizard.skillPoints[skill];
    var info = (Game.Data && Game.Data.skillInfo && Game.Data.skillInfo[skill]) || null;
    var text = [el('span', { class: 'sp-name' }, [skill])];
    if (info) {
      text.push(el('span', { class: 'sp-summary' }, [
        info.summary + (info.stat ? ' Helped by ' + info.stat + '.' : '')
      ]));
    }
    return el('div', { class: 'skillpoint-row alt' + (idx % 2) }, [
      el('div', { class: 'sp-info' }, text),
      el('button', {
        class: 'button',
        disabled: value <= 0 ? 'disabled' : null,
        onclick: function () {
          wizard.skillPoints[skill] = Math.max(0, wizard.skillPoints[skill] - 1);
          renderCreation(document.getElementById('maincontent'));
        }
      }, ['-']),
      el('span', { class: 'stat-value' }, [String(value)]),
      el('button', {
        class: 'button',
        disabled: (value >= BALANCE.CREATION_SKILL_POINT_MAX_PER_SKILL || remaining <= 0) ? 'disabled' : null,
        onclick: function () {
          if (wizard.skillPoints[skill] < BALANCE.CREATION_SKILL_POINT_MAX_PER_SKILL && skillPointTotal() < BALANCE.CREATION_SKILL_POINTS) {
            wizard.skillPoints[skill] += 1;
            renderCreation(document.getElementById('maincontent'));
          }
        }
      }, ['+'])
    ]);
  }

  // docs/REVIEW-2026-07-11.md UX #12: skills explained where the points are spent.
  function renderStep2() {
    var wrap = el('div', {});
    var total = skillPointTotal();
    var remaining = BALANCE.CREATION_SKILL_POINTS - total;

    wrap.appendChild(el('p', {}, [
      'Distribute ' + BALANCE.CREATION_SKILL_POINTS + ' skill points. Max ' +
      BALANCE.CREATION_SKILL_POINT_MAX_PER_SKILL + ' per skill. Remaining: ',
      el('b', {}, [String(remaining)])
    ]));
    wrap.appendChild(el('p', {}, [
      'Skills also grow as you use them, so these points are a head start. Your highest weapon ' +
      'skill decides your starting weapon. Points in a magic school or a weapon (not Rods) also ' +
      'give you a first technique.'
    ]));
    if (Game.Inventory && Game.Inventory.starterWeaponId) {
      var weapon = Game.Inventory.getItem(Game.Inventory.starterWeaponId(wizard.skillPoints));
      if (weapon) {
        wrap.appendChild(el('p', { class: 'starter-weapon' }, ['Starting weapon: ', el('b', {}, [weapon.name])]));
      }
    }

    var table = el('div', { class: 'contentpage' });
    var info = (Game.Data && Game.Data.skillInfo) || null;
    var groups = (info && Game.Data.skillGroups) || [{ name: null }];
    var idx = 0;
    groups.forEach(function (group) {
      var members = BALANCE.SKILLS.filter(function (skill) {
        return !group.name || (info[skill] && info[skill].group === group.name);
      });
      if (!members.length) return;
      if (group.name) {
        table.appendChild(el('div', { class: 'thead' }, [group.name]));
        if (group.note) table.appendChild(el('div', { class: 'sp-group-note' }, [group.note]));
      }
      members.forEach(function (skill) {
        table.appendChild(creationSkillRow(skill, remaining, idx++));
      });
    });
    wrap.appendChild(table);

    wrap.appendChild(el('p', { class: 'wizard-remaining' }, [
      remaining > 0
        ? 'Spend ' + remaining + ' more point' + (remaining === 1 ? '' : 's') + ' to continue.'
        : 'All points spent.'
    ]));

    var footer = el('div', { class: 'wizard-footer' }, [
      el('button', { class: 'button', onclick: function () { wizard.step = 1; renderCreation(document.getElementById('maincontent')); } }, ['Back']),
      el('button', {
        class: 'button',
        disabled: remaining !== 0 ? 'disabled' : null,
        onclick: function () {
          if (remaining !== 0) return;
          wizard.step = 3;
          renderCreation(document.getElementById('maincontent'));
        }
      }, ['Next'])
    ]);
    wrap.appendChild(footer);
    return wrap;
  }

  function sanitizeName(raw) {
    return raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 20);
  }

  function renderStep3() {
    var wrap = el('div', {});
    wrap.appendChild(el('p', {}, ['Name your character (letters/numbers, max 20 characters) and choose a gender.']));

    var nameInput = el('input', { type: 'text', value: wizard.name, maxlength: '20' });
    nameInput.addEventListener('input', function (ev) {
      wizard.name = sanitizeName(ev.target.value);
      if (ev.target.value !== wizard.name) ev.target.value = wizard.name;
      updateNextState();
    });

    var genderSelect = el('select', {});
    ['Male', 'Female'].forEach(function (g) {
      var opt = el('option', { value: g }, [g]);
      if (wizard.gender === g) opt.setAttribute('selected', 'selected');
      genderSelect.appendChild(opt);
    });
    genderSelect.addEventListener('change', function (ev) { wizard.gender = ev.target.value; });

    var nextBtn = el('button', {
      class: 'button',
      onclick: function () {
        if (!isNameValid()) return;
        finishCreation();
      }
    }, ['Create']);

    function isNameValid() {
      return wizard.name.length > 0 && wizard.name.length <= 20;
    }

    function updateNextState() {
      nextBtn.disabled = !isNameValid();
    }

    wrap.appendChild(el('div', { class: 'stat-row' }, [el('span', { class: 'stat-name' }, ['Name']), nameInput]));
    wrap.appendChild(el('div', { class: 'stat-row' }, [el('span', { class: 'stat-name' }, ['Gender']), genderSelect]));

    var footer = el('div', { class: 'wizard-footer' }, [
      el('button', { class: 'button', onclick: function () { wizard.step = 2; renderCreation(document.getElementById('maincontent')); } }, ['Back']),
      nextBtn
    ]);
    wrap.appendChild(footer);
    updateNextState();
    return wrap;
  }

  function finishCreation() {
    var character = Game.Character.create({
      race: wizard.race,
      name: wizard.name,
      gender: wizard.gender,
      skillPoints: wizard.skillPoints
    });
    Game.state.character = character;
    Game.persist();
    resetWizard();
    navigate('status');
  }

  // ---------- Status screen ----------

  // Phase 6a: Status gains a Classes tab alongside the original single-panel layout (archived:
  // "going to the Status page... clicking the Classes tab" — Classes.md). 'stats' preserves the
  // exact Phase 1-5 layout; 'classes' is new.
  var statusTab = 'stats';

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

  function renderStatus(root) {
    root.innerHTML = '';
    var c = Game.state.character;

    root.appendChild(el('div', { class: 'tcat' }, ['Status']));

    var tabs = el('div', { class: 'techset-tabs' });
    [['stats', 'Stats & Skills'], ['classes', 'Classes']].forEach(function (pair) {
      tabs.appendChild(el('span', {
        class: 'infobox-tab' + (statusTab === pair[0] ? ' active' : ''),
        onclick: function () { statusTab = pair[0]; refreshStatusScreen(); }
      }, [pair[1]]));
    });
    root.appendChild(tabs);

    if (statusTab === 'classes') {
      renderStatusClasses(root, c);
      return;
    }

    var top = el('div', { class: 'panel mt8' });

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
    top.appendChild(el('div', { class: 'mt8' }, [el('b', {}, ['Level Progress'])]));
    top.appendChild(el('div', { class: 'statbar-track', style: 'width:300px;' }, [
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

    var wealth = el('div', { class: 'mt8' }, [
      el('b', {}, ['Gold: ']), formatMoney(c.platinum, c.gold), '   ',
      el('b', {}, ['Anima Shards: ']), String(c.animaShards), '   ',
      // v1.4 P2 (G1): Advantage Points, a kills-only currency spent at a town's AA Exchange.
      el('b', {}, ['Advantage Points: ']), String(c.ap || 0)
    ]);
    top.appendChild(wealth);

    // Feature B (user-directed): afflictions shown in dark red (also shown on the battle "Your
    // Vitality" panel — see renderBattle above).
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

    // ---- Two-column reflow: left = primary stats + derived stats, right = skills ----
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

    leftCol.appendChild(el('div', { class: 'tcat mt8' }, ['Derived Stats']));
    var derivedPanel = el('div', { class: 'panel' });
    var derivedBlock = el('div', { class: 'mt4' });
    derivedBlock.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Damage']),
      el('span', { class: 'stat-value' }, [String(Game.Character.getDamage(c))])
    ]));
    derivedBlock.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Armor']),
      el('span', { class: 'stat-value' }, [String(Game.Character.getArmor(c))])
    ]));
    derivedBlock.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Magic Armor']),
      el('span', { class: 'stat-value' }, [String(Game.Character.getMagicArmor(c))])
    ]));
    derivedBlock.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Hit Points']),
      el('span', { class: 'stat-value' }, [c.hitPoints + ' / ' + c.hitPointsMax]),
      statInfoGlyph('hitPoints', 'Hit Points')
    ]));
    derivedBlock.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Energy']),
      el('span', { class: 'stat-value' }, [c.energy + ' / ' + c.energyMax]),
      statInfoGlyph('energy', 'Energy')
    ]));
    derivedPanel.appendChild(derivedBlock);
    leftCol.appendChild(derivedPanel);

    // docs/SPEC-SECONDARY-STATS.md §2.11: "Combat Stats" block — critChance/critDamage always
    // show (base 5%/50% even on a fresh character); every other secondary stat only shows once it
    // has a nonzero (gear/class/shrine) source, so a new character doesn't see a wall of zeros.
    // Shown value is the UNSCALED aggregator (no Fear scaling outside battle, per §2.1).
    leftCol.appendChild(el('div', { class: 'tcat mt8' }, ['Combat Stats']));
    var combatPanel = el('div', { class: 'panel' });
    var combatBlock = el('div', { class: 'mt4' });
    var SECONDARY_STAT_ROWS = [
      ['critChance', 'Critical Strike Chance', 'pct'],
      ['critDamage', 'Critical Strike Damage', 'pct'],
      ['accuracy', 'Accuracy', 'pct'],
      ['armorPen', 'Armor Penetration', 'pct'],
      ['block', 'Block Chance', 'blockpct'],
      ['spellPower', 'Spell Power', 'flat'],
      ['luck', 'Luck', 'flat']
    ];
    SECONDARY_STAT_ROWS.forEach(function (row) {
      var key = row[0], label = row[1], fmt = row[2];
      var value = (fmt === 'blockpct') ? Game.Character.getBlockChance(c) : Game.Character.getSecondaryStat(c, key);
      var alwaysShow = (key === 'critChance' || key === 'critDamage');
      if (!alwaysShow && !value) return;
      var display = (fmt === 'flat') ? String(value) : (Math.round(value * 1000) / 10) + '%';
      combatBlock.appendChild(el('div', { class: 'stat-row' }, [
        el('span', { class: 'stat-name' }, [label]),
        el('span', { class: 'stat-value' }, [display]),
        statInfoGlyph(key, label)
      ]));
    });
    combatPanel.appendChild(combatBlock);
    leftCol.appendChild(combatPanel);

    // Skills table
    rightCol.appendChild(el('div', { class: 'tcat mt8' }, ['Skills']));
    var skillsPanel = el('div', { class: 'panel' });
    var cap = Game.Character.skillCap(c);
    skillsPanel.appendChild(el('div', { class: 'smallfont mt4' }, ['Skill cap at your level: ' + cap]));

    var skillTable = el('div', { class: 'hrpg-table mt4' });
    BALANCE.SKILLS.forEach(function (skillName, idx) {
      var sk = c.skills[skillName];
      var xpForNext = skillXpForLevel(sk.level + 1);
      var pct = xpForNext > 0 ? Math.min(100, Math.round((sk.xp / xpForNext) * 100)) : 0;
      var row = el('div', { class: 'stat-row alt' + (idx % 2) }, [
        el('span', { class: 'stat-name' }, [skillName]),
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
      return Math.round(Game.Battle.playerDoubleAttackChance(c) * 100) + '% Double Attack chance';
    }
    if (skillName === 'Thievery') {
      var goldPct = Math.min(BALANCE.THIEVERY_GOLD_PER_LEVEL * lvl, BALANCE.THIEVERY_GOLD_CAP);
      var stealPct = Math.min(BALANCE.THIEVERY_STEAL_PER_LEVEL * lvl, BALANCE.THIEVERY_STEAL_CAP);
      return '+' + Math.round(goldPct * 100) + '% bonus gold, ' + Math.round(stealPct * 100) + '% steal chance';
    }
    if (skillName === 'Dual Wield') {
      var dwPct = Math.min(BALANCE.DUAL_WIELD_OFFHAND_MULT_BASE + BALANCE.DUAL_WIELD_OFFHAND_MULT_PER_LEVEL * lvl, BALANCE.DUAL_WIELD_OFFHAND_MULT_CAP);
      return Math.round(dwPct * 100) + '% offhand damage';
    }
    return '';
  }

  // v1.8.1 (playtest feedback 2026-07-19 #3, docs/REVIEW-2026-07-19-FEEDBACK.md): ONE money
  // formatter for every balance display. Prices/rewards/deposits speak plain gold everywhere,
  // so a balance shows plain gold too until Platinum exists ([archived: Gold.md — "100 Gold
  // pieces equals 1 Platinum piece"]), then keeps the archived p/g denomination WITH its
  // gold-equivalent alongside, so a balance is always directly comparable to a price.
  function formatMoney(platinum, gold) {
    if (!platinum) return gold + 'g';
    return platinum + 'p ' + gold + 'g (' + (platinum * BALANCE.GOLD_PER_PLATINUM + gold) + 'g total)';
  }
  Game.UI = Game.UI || {};
  Game.UI.formatMoney = formatMoney;

  // ---------- Item lists (docs/REVIEW-2026-07-11.md UX #10, #11, #16, #17) [invented] ----------

  var ITEM_CATEGORIES = [
    ['weapon', 'Weapons'], ['armor', 'Armor'], ['consumable', 'Consumables'],
    ['material', 'Materials'], ['other', 'Other']
  ];
  var ITEM_SORTS = [
    ['recent', 'Recently added'], ['name', 'Name'], ['level', 'Level (high first)'],
    ['weight', 'Weight (heavy first)'], ['value', 'Value (high first)']
  ];
  var ITEM_BAR_MIN_ROWS = 6; // shorter lists are readable without filter/sort controls
  var itemListPrefs = {}; // list key -> { filter, sort }; this session only, never saved

  function itemCategory(item) {
    if (item.id.indexOf('quest_') === 0 || item.id.indexOf('material_') === 0 || item.id.indexOf('essence_') === 0) return 'material';
    if (item.oil) return 'consumable';
    if (item.slot === 'weapon' || (item.slot === 'offhand' && item.damage !== undefined)) return 'weapon';
    if (item.slot !== 'none') return 'armor';
    if (item.heal || item.energyRestore || item.tentQuality || item.combatUsable) return 'consumable';
    return 'other';
  }

  // One row per item id, in order of first appearance.
  function stackItems(ids) {
    var byId = {};
    var stacks = [];
    ids.forEach(function (id) {
      if (byId[id]) { byId[id].count++; return; }
      var item = Game.Inventory.getItem(id);
      if (!item) return;
      byId[id] = { id: id, item: item, count: 1 };
      stacks.push(byId[id]);
    });
    return stacks;
  }

  function stackName(stack) {
    return stack.item.name + (stack.count > 1 ? ' x' + stack.count : '');
  }

  function sortStacks(rows, sort) {
    var copy = rows.slice();
    if (sort === 'name') copy.sort(function (a, b) { return a.item.name.localeCompare(b.item.name); });
    if (sort === 'level') copy.sort(function (a, b) { return (b.item.levelReq || 0) - (a.item.levelReq || 0); });
    if (sort === 'weight') copy.sort(function (a, b) { return (b.item.weight || 0) - (a.item.weight || 0); });
    if (sort === 'value') copy.sort(function (a, b) { return (b.item.value || 0) - (a.item.value || 0); });
    return copy;
  }

  // Applies the list's remembered filter/sort and builds the control bar (null for short lists,
  // where nothing is filtered so no row can be hidden without a control to bring it back).
  function itemListView(key, rows, refresh, sortable) {
    if (!itemListPrefs[key]) itemListPrefs[key] = { filter: 'all', sort: 'recent' };
    var prefs = itemListPrefs[key];
    if (rows.length < ITEM_BAR_MIN_ROWS) return { bar: null, rows: rows, filter: 'all', label: '' };

    var counts = {};
    var total = 0;
    rows.forEach(function (r) {
      var cat = itemCategory(r.item);
      counts[cat] = (counts[cat] || 0) + r.count;
      total += r.count;
    });
    if (prefs.filter !== 'all' && !counts[prefs.filter]) prefs.filter = 'all';

    var bar = el('div', { class: 'itemlist-bar' });
    var label = '';
    [['all', 'All']].concat(ITEM_CATEGORIES).forEach(function (cat) {
      var n = cat[0] === 'all' ? total : counts[cat[0]];
      if (!n) return;
      if (cat[0] !== 'all' && prefs.filter === cat[0]) label = cat[1];
      bar.appendChild(el('span', {
        class: 'infobox-tab' + (prefs.filter === cat[0] ? ' active' : ''),
        onclick: function () { prefs.filter = cat[0]; refresh(); }
      }, [cat[1] + ' (' + n + ')']));
    });

    if (sortable) {
      var select = el('select', {
        class: 'itemlist-sort',
        'aria-label': 'Sort by',
        onchange: function (ev) { prefs.sort = ev.target.value; refresh(); }
      });
      ITEM_SORTS.forEach(function (opt) {
        select.appendChild(el('option', {
          value: opt[0], selected: prefs.sort === opt[0] ? 'selected' : null
        }, [opt[1]]));
      });
      bar.appendChild(select);
    }

    var shown = rows.filter(function (r) {
      return prefs.filter === 'all' || itemCategory(r.item) === prefs.filter;
    });
    return {
      bar: bar, filter: prefs.filter, label: label,
      rows: sortable ? sortStacks(shown, prefs.sort) : shown
    };
  }

  function itemButton(label, onclick, attrs) {
    var a = { class: 'button', onclick: onclick };
    for (var k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) a[k] = attrs[k];
    }
    return el('button', a, [label]);
  }

  // Icon, name xN, small detail, then the buttons (which wrap below on a narrow screen).
  function itemRow(stack, idx, nameClass, meta, actions) {
    return el('div', { class: 'stat-row item-row alt' + (idx % 2) }, [
      Game.UI.icon(stack.item.id, 48),
      el('span', { class: 'item-name' + (nameClass ? ' ' + nameClass : '') }, [stackName(stack)]),
      meta ? el('span', { class: 'tinyfont' }, [meta]) : null,
      el('span', { class: 'item-actions' }, actions)
    ]);
  }

  // Shop/Exchange lists: category sub-headers while showing All, stock order inside each.
  function appendGrouped(container, view, buildRow) {
    var idx = 0;
    if (view.filter !== 'all') {
      view.rows.forEach(function (r) { container.appendChild(buildRow(r, idx++)); });
      return;
    }
    ITEM_CATEGORIES.forEach(function (cat) {
      var members = view.rows.filter(function (r) { return itemCategory(r.item) === cat[0]; });
      if (!members.length) return;
      container.appendChild(el('div', { class: 'itemlist-group' }, [cat[1]]));
      members.forEach(function (r) { container.appendChild(buildRow(r, idx++)); });
    });
  }

  // Discard one unit, with the same confirm rule everywhere it is offered.
  function confirmDiscardOne(c, itemId) {
    var item = Game.Inventory.getItem(itemId);
    // v1.6 P3 EI-3b: one-click discard for a quest_ material nothing can still need — see
    // isSpentQuestMaterial above. Everything else keeps the confirm.
    if (!isSpentQuestMaterial(c, itemId) &&
        !window.confirm('Discard ' + (item ? item.name : itemId) + ' forever?')) return false;
    Game.Inventory.discard(c, itemId);
    Game.persist();
    return true;
  }

  // ---------- Inventory screen (DESIGN.md §6, §8; New_Player_Guide.md "The Inventory Screen") ----------

  var SLOT_LABELS = {
    weapon: 'Weapon', offhand: 'Offhand', head: 'Head',
    body: 'Body', legs: 'Legs', feet: 'Feet'
  };

  function refreshInventoryScreen() {
    renderInventory(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  function renderInventory(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    Game.Inventory.ensureFields(c);

    root.appendChild(el('div', { class: 'tcat' }, ['Inventory']));

    var top = el('div', { class: 'panel' });
    var weight = Game.Inventory.currentWeight(c);
    var capacity = Game.Inventory.carryCapacity(c);
    top.appendChild(el('div', { class: 'mt4' }, [
      el('b', {}, ['Weight: ']), weight + ' / ' + capacity
    ]));
    root.appendChild(top);

    // ---- Equipment panel ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Equipment']));
    var equipPanel = el('div', { class: 'panel' });
    Game.Inventory.EQUIP_SLOTS.forEach(function (slot, idx) {
      var itemId = c.equipment[slot];
      var item = itemId ? Game.Inventory.getItem(itemId) : null;

      var row = el('div', { class: 'stat-row equip-row alt' + (idx % 2) });
      row.appendChild(el('span', { class: 'stat-name' }, [SLOT_LABELS[slot]]));
      row.appendChild(item ? Game.UI.icon(item.id, 48) : el('span', { class: 'icon48' }));
      var label = el('span', {
        class: 'equip-slot-label',
        ondblclick: function () { if (item) Game.Infobox.open(item, c); }
      }, [item ? item.name : 'empty']);
      row.appendChild(label);

      if (item) {
        row.appendChild(el('button', {
          class: 'button',
          onclick: function () {
            var result = Game.Inventory.unequip(c, slot);
            if (!result.ok) { notify(result.message); return; }
            Game.persist();
            refreshInventoryScreen();
          }
        }, ['Unequip']));
        row.appendChild(el('button', {
          class: 'button',
          onclick: function () { Game.Infobox.open(item, c); }
        }, ['Info']));
      }

      Game.DragDrop.makeDropTarget(row, function (droppedId) {
        var dropped = Game.Inventory.getItem(droppedId);
        // Fix #8: dropping an item on the wrong equipment slot used to fail silently. Give the
        // same kind of feedback the Auto-Equip box already gives on a failed drop.
        if (!dropped || dropped.slot !== slot) { notify("That item doesn't fit that slot."); return; }
        var result = Game.Inventory.equip(c, droppedId);
        if (!result.ok) { notify('Cannot equip: ' + result.failures.join('; ')); return; }
        Game.persist();
        refreshInventoryScreen();
      });

      if (item) {
        Game.DragDrop.makeDraggable(row, itemId);
      }

      equipPanel.appendChild(row);
    });
    root.appendChild(scrollX(equipPanel));

    // ---- Drop boxes: Auto-Equip / Unequip / Discard (New_Player_Guide.md) ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Drag & Drop']));
    var dropBoxWrap = el('div', { class: 'panel dropbox-row' });

    var autoEquipBox = el('div', { class: 'dropbox' }, [el('b', {}, ['Auto-Equip'])]);
    Game.DragDrop.makeDropTarget(autoEquipBox, function (droppedId) {
      var item = Game.Inventory.getItem(droppedId);
      if (!item || item.slot === 'none') { notify('This item cannot be equipped.'); return; }
      var result = Game.Inventory.equip(c, droppedId);
      if (!result.ok) { notify('Cannot equip: ' + result.failures.join('; ')); return; }
      Game.persist();
      refreshInventoryScreen();
    });

    var unequipBox = el('div', { class: 'dropbox' }, [el('b', {}, ['Unequip'])]);
    Game.DragDrop.makeDropTarget(unequipBox, function (droppedId) {
      var slot = null;
      Game.Inventory.EQUIP_SLOTS.forEach(function (s) { if (c.equipment[s] === droppedId) slot = s; });
      // Fix #8: dropping a non-equipped item on the Unequip box used to fail silently.
      if (!slot) { notify('That item is not currently equipped.'); return; }
      var result = Game.Inventory.unequip(c, slot);
      if (!result.ok) { notify(result.message); return; }
      Game.persist();
      refreshInventoryScreen();
    });

    var discardBox = el('div', { class: 'dropbox' }, [el('b', {}, ['Discard'])]);
    Game.DragDrop.makeDropTarget(discardBox, function (droppedId) {
      if (c.inventory.indexOf(droppedId) === -1) return; // only unequipped items
      if (confirmDiscardOne(c, droppedId)) refreshInventoryScreen();
    });

    dropBoxWrap.appendChild(autoEquipBox);
    dropBoxWrap.appendChild(unequipBox);
    dropBoxWrap.appendChild(discardBox);
    root.appendChild(dropBoxWrap);

    // ---- Inventory list ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Backpack']));
    var listPanel = el('div', { class: 'panel' });

    if (c.inventory.length === 0) {
      listPanel.appendChild(el('div', { class: 'smallfont' }, ['Your backpack is empty.']));
    } else {
      var view = itemListView('backpack', stackItems(c.inventory), refreshInventoryScreen, true);
      if (view.bar) listPanel.appendChild(view.bar);
      view.rows.forEach(function (stack, idx) {
        var itemId = stack.id;
        var item = stack.item;
        var usable = Game.Inventory.canUse(c, item);
        var actions = [];

        if (item.slot !== 'none') {
          actions.push(itemButton('Equip', function () {
            var result = Game.Inventory.equip(c, itemId);
            if (!result.ok) { notify('Cannot equip: ' + result.failures.join('; ')); return; }
            Game.persist();
            refreshInventoryScreen();
          }, Game.Tutorial && Game.Tutorial.fillsEmptySlot(c, item) ? { 'data-tip': 'equip' } : null));
        }

        actions.push(itemButton('Discard', function () {
          if (confirmDiscardOne(c, itemId)) refreshInventoryScreen();
        }));

        if (stack.count > 1) {
          actions.push(itemButton('Discard all', function () {
            if (!window.confirm('Discard all ' + stack.count + ' x ' + item.name + ' forever?')) return;
            for (var n = 0; n < stack.count; n++) Game.Inventory.discard(c, itemId);
            Game.persist();
            refreshInventoryScreen();
          }));
        }

        actions.push(itemButton('Info', function () { Game.Infobox.open(item, c); }));

        var row = itemRow(stack, idx, usable.ok ? '' : 'req-bad',
          '(' + (item.skill || item.tags.join(',') || 'misc') + ', wt ' + item.weight +
          (stack.count > 1 ? ' each' : '') + ')', actions);
        row.addEventListener('dblclick', function () { Game.Infobox.open(item, c); });

        Game.DragDrop.makeDraggable(row, itemId);
        listPanel.appendChild(row);
      });
    }

    root.appendChild(scrollX(listPanel));
  }

  // ---------- Techs screen (Phase 3; Techniques.md, Techs.md) ----------

  var techsSelectedId = null; // tech id selected in the known list, pending slot assignment
  var techsActiveSet = 0; // which of the 3 sets is shown on the Techs screen
  // v1.8 P4 (Task A): the "techs page" type tabs — archived precedent "Added tabs to the techs
  // page to sort techniques by type" [archived: reference/manual/Version_2.1_Changes.md].
  var techsTypeTab = 'all';

  function getTechById(id) {
    var list = Game.Data.techs || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function refreshTechsScreen() {
    renderTechs(document.getElementById('maincontent'));
  }

  // Class techniques are governed by no skill; name the class whose ability grants them instead.
  function techSkillLabel(tech) {
    if (tech.skill) return tech.skill;
    var names = ((Game.Data && Game.Data.classes) || []).filter(function (cls) {
      return (cls.abilities || []).some(function (a) {
        return a.techId === tech.id || (a.techIds || []).indexOf(tech.id) !== -1;
      });
    }).map(function (cls) { return cls.name; });
    return names.join(', ') || 'Class technique';
  }

  // Slot assignment within one set: a tech already in the set moves, swapping with whatever held
  // the target slot, instead of being listed twice (docs/REVIEW-2026-07-11.md UX #16). Sets saved
  // with duplicates stay as they are until the player re-assigns that tech.
  function assignTech(set, slotIdx, techId) {
    if (set[slotIdx] === techId) return;
    var displaced = set[slotIdx] || null;
    for (var i = 0; i < set.length; i++) {
      if (set[i] !== techId) continue;
      set[i] = displaced;
      displaced = null;
    }
    set[slotIdx] = techId;
  }

  // Compared with the stored save, not a remembered copy: any autosave elsewhere also saves the
  // sets (docs/REVIEW-2026-07-11.md UX #18). Read-only; unreadable storage shows nothing.
  function techSetsUnsaved(c) {
    try {
      var raw = window.localStorage.getItem('herorpg_save');
      if (!raw) return false;
      var stored = JSON.parse(raw).state.character.techSets;
      return JSON.stringify(stored) !== JSON.stringify(c.techSets);
    } catch (e) {
      return false;
    }
  }

  function renderTechs(root) {
    root.innerHTML = '';
    var c = Game.state.character;

    root.appendChild(el('div', { class: 'tcat' }, ['Techs']));

    // ---- Known techniques list ----
    var listPanel = el('div', { class: 'panel' });
    listPanel.appendChild(el('div', { class: 'smallfont' }, [
      'Click a technique to select it, then click a set slot to equip it. ' +
      'Click a filled slot to clear it. Double-click a technique for info.'
    ]));

    if (!c.techs || c.techs.length === 0) {
      listPanel.appendChild(el('div', { class: 'smallfont mt8' }, ['You know no techniques yet. Visit an Academy to learn some.']));
    } else {
      var knownTechDefs = c.techs.map(getTechById).filter(function (t) { return !!t; });
      listPanel.appendChild(techCategoryTabs(techsTypeTab, function (cat) {
        techsTypeTab = cat;
        refreshTechsScreen();
      }, knownTechDefs));

      var shownTechIds = techsTypeTab === 'all'
        ? c.techs
        : c.techs.filter(function (techId) {
          var t = getTechById(techId);
          return t && techCategory(t) === techsTypeTab;
        });

      if (shownTechIds.length === 0) {
        listPanel.appendChild(el('div', { class: 'smallfont mt8' }, ['No known techniques in this category.']));
      }
      shownTechIds.forEach(function (techId, idx) {
        var tech = getTechById(techId);
        if (!tech) return;
        var selected = techsSelectedId === techId;
        var inSet = c.techSets[techsActiveSet].indexOf(techId) !== -1;
        var row = el('div', {
          class: 'stat-row tech-row alt' + (idx % 2) + (selected ? ' selected' : ''),
          onclick: function () {
            techsSelectedId = selected ? null : techId;
            refreshTechsScreen();
          },
          ondblclick: function () { Game.Infobox.openTech(tech, c); }
        }, [
          techIcon(tech),
          el('span', { class: 'stat-name' }, [techDisplayName(tech)]),
          // v1.6 P1 (CB-4, SPEC-V1.6-REBALANCE.md §6): show the ACTUAL Energy cost (Rod-discounted
          // for an offensive tech while a Rod is equipped), via the same helper useTech charges
          // from, so this readout never disagrees with battle.
          el('span', { class: 'tinyfont' }, ['(' + techSkillLabel(tech) + (tech.grade ? ', ' + tech.grade : '') + ', ' + Game.Battle.effectiveTechEnergyCost(c, tech) + ' energy)']),
          inSet ? el('span', { class: 'in-set' }, ['in set']) : null,
          el('button', {
            class: 'button',
            onclick: function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); Game.Infobox.openTech(tech, c); }
          }, ['Info'])
        ]);
        listPanel.appendChild(row);
        // v1.8 P4 (Task A): second line naming the tech's buff/debuff/gate/goldSteal fields.
        var summary = techEffectSummary(tech);
        if (summary) {
          listPanel.appendChild(el('div', { class: 'tinyfont mt2', style: 'padding-left:38px;' }, [summary]));
        }
      });
    }
    root.appendChild(listPanel);

    // ---- 3 set tabs x 8 slots (Techniques.md: "equip up to three concurrent sets of 8 techs each") ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Technique Sets']));
    var setsPanel = el('div', { class: 'panel' });

    var tabs = el('div', { class: 'techset-tabs' });
    for (var t = 0; t < 3; t++) {
      (function (tabIdx) {
        tabs.appendChild(el('span', {
          class: 'infobox-tab' + (techsActiveSet === tabIdx ? ' active' : ''),
          onclick: function () { techsActiveSet = tabIdx; refreshTechsScreen(); }
        }, ['Set ' + (tabIdx + 1)]));
      })(t);
    }
    setsPanel.appendChild(tabs);

    var grid = el('div', { class: 'techset-grid mt4' });
    var set = c.techSets[techsActiveSet];
    for (var s = 0; s < 8; s++) {
      (function (slotIdx) {
        var slottedId = set[slotIdx];
        var slotted = slottedId ? getTechById(slottedId) : null;
        var slot = el('div', {
          class: 'tech-slot' + (slotted ? ' filled' : ''),
          title: slotted ? slotted.name : 'Empty slot',
          onclick: function () {
            if (techsSelectedId) {
              assignTech(set, slotIdx, techsSelectedId);
              techsSelectedId = null;
            } else if (set[slotIdx]) {
              set[slotIdx] = null;
            }
            refreshTechsScreen();
          },
          ondblclick: function () { if (slotted) Game.Infobox.openTech(slotted, c); }
        }, [slotted ? techIcon(slotted) : el('span', { class: 'tinyfont' }, ['—'])]);
        grid.appendChild(slot);
      })(s);
    }
    setsPanel.appendChild(grid);

    // Save Settings persists the sets (Techniques.md: "Now click the 'Save Settings' button
    // in order to save the current technique setup.")
    setsPanel.appendChild(el('div', { class: 'mt8 techset-save' }, [
      el('button', {
        class: 'button',
        onclick: function () {
          Game.persist();
          notify('Settings saved.');
          refreshTechsScreen();
        }
      }, ['Save Settings']),
      techSetsUnsaved(c) ? el('span', { class: 'unsaved' }, ['Unsaved changes']) : null
    ]));

    root.appendChild(setsPanel);
  }

  // Phase 1-7: techs rendered as a unicode glyph by grade (DESIGN.md §8, "no copyrighted icons").
  // Phase 8: every player-usable tech now has a mapped pixel icon (assets/icons/, CC0 Dungeon
  // Crawl tiles — assets/CREDITS.md), so the glyph is kept only as the onerror-safe fallback
  // look-and-feel reference; the rendered element is the pixel icon (name via title tooltip on
  // the containing tech-slot/tech-row, set by callers).
  function techIcon(tech) {
    return Game.UI.icon(tech.id, 48);
  }

  // v1.8 P4 (SPEC-TECH-POLARITY.md §2.0; SPEC-V1.8-TECHS-AND-REACHABILITY.md §3 Task A): UI-only
  // presentation copies of js/core/battle.js's STAT_KIND_LABEL / debuffKind wording. Kept
  // independent rather than reading them off Game.Battle — js/core/battle.js is DOM-free per
  // CLAUDE.md and out of scope for this phase; the engine's own battle-log lines (useTech) remain
  // the single source of truth for what actually happens in a fight. This is purely how a tech's
  // details render BEFORE it's cast (Academy list, Techs screen, battle grid, infobox), and is
  // deliberately data-driven off the tech object's own fields — never a hardcoded id/count, so the
  // concurrent P3 agent's 72 new techs (js/data/techs.js) render correctly with zero changes here.
  var UI_STAT_KIND_LABEL = { armor: 'Armor', dodge: 'Dodge', double_attack: 'Double Attack', spellpower: 'Spell Power' };
  var UI_DEBUFF_KIND_LABEL = { damage: 'Damage', armor: 'Armor' };
  var UI_ARMOR_CLASS_LABEL = { light: 'Light Armor', medium: 'Medium Armor', heavy: 'Heavy Armor' };

  // D2 (SPEC-TECH-POLARITY.md §5, resolved): the Conjuration tech "Curse" (tech.chain === 'Curse')
  // must never be confusable with the player-afflicting Curse STATUS anywhere its name renders in
  // a list — disambiguated by appending its owning skill. A chain-name check, not a hardcoded id.
  function techDisplayName(tech) {
    if (!tech) return '';
    if (tech.chain === 'Curse') return tech.name + ' — ' + (tech.skill || 'Conjuration');
    return tech.name;
  }

  // One-line plain-English summary of a tech's v1.8 P1 fields (statKind buff / debuff / equipment
  // gates / goldSteal) — empty string for techs that carry none (every pre-v1.8 tech). Used
  // wherever a tech's details render outside the full infobox (Academy learn list, Techs screen
  // known-list, battle tech-slot tooltip).
  function techEffectSummary(tech) {
    if (!tech) return '';
    var parts = [];
    if (tech.effect === 'buff' && tech.statKind) {
      var buffLabel = UI_STAT_KIND_LABEL[tech.statKind] || tech.statKind;
      var buffDuration = tech.buffDuration || 3;
      if (tech.statKind === 'dodge') {
        parts.push('+' + Math.round(tech.power * 1000) / 10 + '% Dodge effectiveness for ' + buffDuration + ' turns'); // SPEC-ROGUE-BOSS-COST §2.2
      } else if (tech.statKind === 'double_attack') {
        parts.push('+' + Math.round(tech.power * 100) + '% ' + buffLabel + ' for ' + buffDuration + ' turns');
      } else {
        parts.push('+' + tech.power + ' ' + buffLabel + ' for ' + buffDuration + ' turns');
      }
    }
    if (tech.effect === 'debuff') {
      var debuffDuration = tech.debuffDuration || 3;
      if (tech.debuffKind === 'bleed') {
        parts.push('Bleed ' + tech.power + '/turn for ' + debuffDuration + ' turns');
      } else {
        var debuffLabel = UI_DEBUFF_KIND_LABEL[tech.debuffKind] || tech.debuffKind;
        parts.push('Weakens enemy ' + debuffLabel + ' for ' + debuffDuration + ' turns');
      }
    }
    if (tech.requiresShield) parts.push('Requires: Shield');
    if (tech.requiresOffhandWeapon) parts.push('Requires: offhand weapon');
    if (tech.requiresArmorClass) parts.push('Requires: ' + (UI_ARMOR_CLASS_LABEL[tech.requiresArmorClass] || tech.requiresArmorClass) + ' worn');
    if (tech.goldSteal) parts.push('Steals ' + tech.goldSteal + ' gold on first hit, paid on victory');
    return parts.join(' — ');
  }

  // Category the Academy/Techs type tabs group by — purely tech.effect-driven. Order is fixed
  // (a stable enum of engine effect kinds, not tech ids/counts), but a tab only appears if at
  // least one tech in the list being shown actually uses that category.
  var TECH_CATEGORY_LABEL = { damage: 'Damage', drain: 'Drain', heal: 'Heal', buff: 'Buff', debuff: 'Debuff', summon: 'Summon' };
  var TECH_CATEGORY_ORDER = ['damage', 'drain', 'heal', 'buff', 'debuff', 'summon'];
  function techCategory(tech) {
    return (tech && tech.effect) || 'damage';
  }
  function techCategoryTabs(activeVal, onPick, availableTechs) {
    var present = {};
    (availableTechs || []).forEach(function (t) { present[techCategory(t)] = true; });
    var tabsWrap = el('div', { class: 'techset-tabs mt4' });
    tabsWrap.appendChild(el('span', {
      class: 'infobox-tab' + (activeVal === 'all' ? ' active' : ''),
      onclick: function () { onPick('all'); }
    }, ['All']));
    TECH_CATEGORY_ORDER.forEach(function (cat) {
      if (!present[cat]) return;
      tabsWrap.appendChild(el('span', {
        class: 'infobox-tab' + (activeVal === cat ? ' active' : ''),
        onclick: function () { onPick(cat); }
      }, [TECH_CATEGORY_LABEL[cat]]));
    });
    return tabsWrap;
  }

  // Re-exported on Game.UI (established by icons.js, loaded before this file — index.html script
  // order) so js/ui/infobox.js, loaded AFTER screens.js, can reuse the exact same wording without
  // duplicating it a third time.
  Game.UI = Game.UI || {};
  Game.UI.techDisplayName = techDisplayName;
  Game.UI.techEffectSummary = techEffectSummary;
  Game.UI.techCategory = techCategory;
  Game.UI.techSkillLabel = techSkillLabel;

  // ---------- Explore screen (Phase 4; New_Player_Guide.md §5.1-5.2 Traveling/Hunting) ----------
  // Current location panel, destination list with level-gated Explore buttons, and — in
  // hunting areas — a Hunt button (Phase 8: random encounter, replacing the old per-monster pick
  // list) + Camp, mirroring the sidebar ".: Actions" panel (Game.renderActions, index.html).

  function refreshExploreScreen() {
    renderExplore(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  // Shared Hunt trigger — called from both this screen's Hunt button and the sidebar Actions
  // panel link (index.html Game.renderActions). archived encounter chance: forum/t-755.md.
  function performHunt() {
    handleHunt(Game.World.hunt());
  }

  // Also takes what huntPick / huntChampion return (docs/SPEC-EIDOLONS.md section 8).
  function handleHunt(res) {
    if (!res.ok) { notify(res.message); return; }
    Game.persist();
    if (res.encounter) {
      battleReturnScreen = 'explore';
      navigate('battle');
      return;
    }
    if (!res.choice && !res.champion && res.message) notify(res.message);
    // The sidebar Hunt link works from any screen; what follows belongs on Explore.
    if (currentScreen === 'explore') refreshExploreScreen();
    else navigate('explore');
    var waiting = document.getElementById('huntwaiting');
    if (waiting && waiting.scrollIntoView) waiting.scrollIntoView({ block: 'nearest' });
  }

  // ---- Pictures of places (docs/SPEC-EXPLORE-PREVIEWS.md) ----

  var seenPreviews = {}; // file -> true: a loaded picture is requested normally, or it blinks on a redraw

  // The picture of a place, or null for a place without art: the small one, fetched when it comes near the screen,
  // or the backdrop itself where only one place is shown.
  function placePicture(area, big) {
    var data = Game.Data.battleScenes;
    var art = data && (data.areas[area.id] || data.towns[area.id]);
    if (!art || !Game.UI.sceneSrc) return null;
    var file = big ? art.file : 'preview_' + area.id + '.webp';
    var img = el('img', {
      class: 'place-picture', alt: '', style: big && art.focus ? 'object-position: ' + art.focus + ';' : null
    });
    if (!big && !seenPreviews[file]) img.loading = 'lazy'; // must be set before src
    img.onload = function () { seenPreviews[file] = true; };
    img.onerror = function () { img.className = 'bscene-off'; }; // the frame keeps its dark ground and the name
    img.src = Game.UI.sceneSrc(file);
    return img;
  }

  // The picture of a place with its name, a label and the information button over it. onPress makes the picture a
  // second way to go there; the button under it does the same for keyboard and screen readers.
  function placeFrame(c, area, picture, label, onPress) {
    return el('div', { class: 'place-frame' }, [
      el('div', { class: 'place-name' }, [area.name]),
      picture,
      onPress ? el('div', { class: 'place-press', onclick: onPress }) : null,
      label ? el('span', { class: 'dest-badge' }, [label]) : null,
      el('button', {
        class: 'place-info', type: 'button', title: 'About ' + area.name, 'aria-label': 'About ' + area.name,
        onclick: function () { openPlaceInfo(c, area); }
      }, [el('span', { class: 'info-btn', 'aria-hidden': 'true' }, ['ⓘ'])])
    ]);
  }

  function openPlaceInfo(c, area) {
    Game.Infobox.openPanel(area.name, function (body) {
      var picture = placePicture(area, true);
      if (picture) body.appendChild(el('div', { class: 'place-frame' }, [picture]));
      var levels = destLevelRange(area);
      if (levels) body.appendChild(el('div', { class: 'tinyfont dest-levels mt4' }, [levels]));
      body.appendChild(el('div', { class: 'smallfont mt4' }, [area.desc]));
      appendWeather(body, c, area);
    });
  }

  function renderExplore(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    var area = Game.World.currentArea();

    var eido = Game.UI.Eidolons;
    if (eido) eido.newsCard(root);
    root.appendChild(el('div', { class: 'tcat' }, ['Explore']));

    // ---- Current location panel ----
    var here = el('div', { class: 'panel' });
    var company = eido && area && area.type === 'hunting' ? eido.companyView(c, area) : null;
    if (area) {
      var isTown = area.type === 'town';
      var enter = function () { navigate('town'); };
      var frame = placeFrame(c, area, company || placePicture(area, true), isTown ? 'Town' : destLevelRange(area), isTown ? enter : null);
      if (company) frame.className += ' place-company';
      here.className += ' place-here';
      here.appendChild(frame);
      var facts = el('div', { class: 'place-facts' });
      appendWeather(facts, c, area);
      if (isTown) facts.appendChild(el('button', { class: 'button', onclick: enter }, ['Go into town']));
      here.appendChild(facts);
    } else {
      here.appendChild(el('b', {}, ['Unknown']));
    }
    root.appendChild(here);

    // ---- Hunting-area section: Hunt (random encounter) + Lair(s) + quest tokens + Camp ----
    if (area && area.type === 'hunting') {
      root.appendChild(el('div', { class: 'tcat mt8' }, ['Hunting Grounds']));
      var actions = el('div', { class: 'panel' });

      // Flavor line naming what prowls the area (no direct fight buttons — regular monsters are
      // only reachable through Hunt's random encounter now).
      var regularMonsters = (area.monsters || [])
        .map(function (monsterId) { return Game.Battle.getMonsterDef(monsterId); })
        .filter(function (m) { return m && !m.boss; });
      if (regularMonsters.length > 0) {
        var flavorRow = el('div', { class: 'mt4' }, [el('b', {}, ['Prowling here:'])]);
        // Gale Falcon's second gift puts each monster's drops under its name.
        var seen = !!eido && eido.gift(c, 'lootSeen') > 0;
        var flavorList = el('div', { class: 'mt4', style: seen ? null : 'display:flex; flex-wrap:wrap; gap:8px;' });
        regularMonsters.forEach(function (m) {
          var entry = el('span', { class: seen ? 'smallfont eido-seen' : 'smallfont', style: 'display:flex; align-items:center; gap:3px;' }, [
            Game.UI.icon(m.id, 48), m.name
          ]);
          if (seen) entry.appendChild(el('span', { class: 'tinyfont eido-drops' }, [eido.dropText(c, m)]));
          flavorList.appendChild(entry);
        });
        actions.appendChild(flavorRow);
        actions.appendChild(flavorList);
      }

      var waiting = eido ? eido.pendingHunt(area) : null;
      if (waiting) {
        var panel = eido.huntPanel(waiting, handleHunt);
        panel.setAttribute('id', 'huntwaiting');
        actions.appendChild(panel);
      }

      if (!waiting) actions.appendChild(el('div', { class: 'mt8' }, [
        el('button', {
          class: 'button',
          // archived: reference/forum/t-755.md (95% hunt chance)
          title: eido && eido.gift(c, 'huntSure') ? 'You always find a monster' : '95% chance to find a monster',
          'data-tip': 'hunt',
          onclick: performHunt
        }, ['Hunt'])
      ]));

      var rival = eido ? eido.rivalRow(c, function () {
        battleReturnScreen = 'explore';
        navigate('battle');
      }) : null;
      if (rival) actions.appendChild(rival);

      // Lair entry (e.g. Estari Ruin Warden): separate boss fight, gated at a higher minLevel
      // than the area itself. Bosses are never in the random Hunt table.
      if (area.lair) {
        var lairMonster = Game.Battle.getMonsterDef(area.lair.monsterId);
        if (lairMonster) {
          var lairLocked = c.level < area.lair.minLevel;
          var lairRow = el('div', { class: 'stat-row mt8' }, [
            Game.UI.icon(lairMonster.id, 48),
            lairLocked ? el('span', { class: 'tinyfont req-bad' }, ['Requires Level ' + area.lair.minLevel]) : el('button', {
              class: 'button',
              title: 'Fight ' + lairMonster.name,
              onclick: function () {
                battleReturnScreen = 'explore';
                var battle = Game.Battle.start(lairMonster.id);
                if (battle) navigate('battle');
              }
            }, ['⚔']),
            el('span', { class: 'stat-name', style: 'width:150px; flex:0 0 150px;' }, [area.lair.name + ': ' + lairMonster.name + ' [BOSS]']),
            el('span', { class: 'stat-value' }, ['Lv ' + lairMonster.level])
          ]);
          actions.appendChild(lairRow);
        }
      }

      // ---- Phase 5: quest touch-tokens (Standing Stones, DESIGN.md §7) ----
      // A token link appears only while an ACTIVE quest has an untouched touch-step token in
      // THIS area; touched or quest-less tokens stay hidden, keeping the panel uncluttered.
      // (Phase 8: the same links also appear in the sidebar Actions panel — shown in both.)
      if (Game.Quests) {
        (Game.Data.quests || []).forEach(function (quest) {
          var qEntry = Game.Quests.entry(c, quest.id);
          if (!qEntry || qEntry.status !== 'active') return;
          quest.steps.forEach(function (step) {
            if (step.kind !== 'touch') return;
            step.tokens.forEach(function (token, tokenIdx) {
              if (token.areaId !== area.id) return;
              if (qEntry.progress.touched && qEntry.progress.touched[token.areaId]) return;
              actions.appendChild(el('div', { class: 'mt8' }, [
                el('b', {}, [token.label]), ' ',
                el('button', {
                  class: 'button',
                  title: 'Touch the ' + token.label + ' (' + quest.name + ')',
                  onclick: function () {
                    var res = Game.Quests.touch(quest.id, tokenIdx);
                    notify(res.message);
                    refreshExploreScreen();
                  }
                }, ['Touch']),
                el('span', { class: 'tinyfont' }, [' Quest: ' + quest.name])
              ]));
            });
          });
        });
      }

      actions.appendChild(el('div', { class: 'mt8' }, [
        el('b', {}, ['Camp']), ' ',
        el('button', {
          class: 'button',
          // archived: reference/forum/t-756.md (camp robbery / ambush risk)
          title: 'Free, but risky — thieves or an ambush may find you in the night.',
          'data-tip': 'camp',
          onclick: function () {
            var res = Game.World.camp();
            if (!res.ok) { notify(res.message); return; }
            Game.persist();
            // Camping-risk ambush (js/core/world.js): lands on the battle screen, same as a Hunt
            // encounter (performHunt above), instead of just alerting the message. The toast is
            // called before navigate() but survives the transition anyway — #toastbar lives
            // outside #maincontent (index.html), so navigate()'s re-render of #maincontent into
            // the battle screen never wipes it; the ambush message stays visible on top of the
            // freshly-rendered battle screen for its full ~4s (or until tapped).
            if (res.event === 'ambush' && res.battle) {
              notify(res.message);
              battleReturnScreen = 'explore';
              navigate('battle');
            } else {
              notify(res.message);
              refreshExploreScreen();
            }
          }
        }, ['Camp'])
      ]));
      var tentQuality = Game.World.bestTentQuality(c);
      var campShare = tentQuality * (1 + (eido ? eido.gift(c, 'campMore') : 0));
      var campRestores = eido && eido.gift(c, 'campEnergy')
        ? Math.round(campShare * 100) + '% of your max HP and all your Energy'
        : Math.round(campShare * 100) + '% of your max HP and Energy';
      actions.appendChild(el('div', { class: 'tinyfont mt4' }, [
        'Camping restores ' + campRestores + ' (best tent in your pack) — but risks a robbery or ambush in the night. Deposit gold at a Vault first to keep it safe.'
      ]));

      // ---- v1.4 P4 (G4): Forage — beside Camp, same risk profile, no HP/Energy recovery ----
      actions.appendChild(el('div', { class: 'mt8' }, [
        el('b', {}, ['Forage']), ' ',
        el('button', {
          class: 'button',
          // archived: reference/forum/t-756.md (camp robbery / ambush risk)
          title: 'Search the area for materials and provisions — free, but shares Camp\'s risk of robbery or ambush.',
          onclick: function () {
            var res = Game.World.forage();
            if (!res.ok) { notify(res.message); return; }
            Game.persist();
            // Forage's ambush risk (js/core/world.js) lands on the battle screen, same as Camp's
            // (see the toast/navigate ordering note on the Camp handler above).
            if (res.event === 'ambush' && res.battle) {
              notify(res.message);
              battleReturnScreen = 'explore';
              navigate('battle');
            } else {
              notify(res.message);
              refreshExploreScreen();
            }
          }
        }, ['Forage'])
      ]));
      var forageHeal = eido ? eido.gift(c, 'forageHeal') : 0;
      var forageEnergy = eido ? eido.gift(c, 'forageEnergy') : 0;
      var forageRestores = forageHeal || forageEnergy
        ? 'Foraging restores ' + [
            forageHeal ? Math.round(forageHeal * 10000) / 100 + '% of your max HP' : null,
            forageEnergy ? Math.round(forageEnergy * 10000) / 100 + '% of your max Energy' : null
          ].filter(Boolean).join(' and ') + ', and can'
        : 'Foraging never restores HP or Energy, but can';
      actions.appendChild(el('div', { class: 'tinyfont mt4' }, [
        forageRestores + ' turn up local materials or provisions — it shares Camp\'s same risk of a robbery or ambush.'
      ]));

      root.appendChild(actions);
    }

    // ---- Destinations ----
    // One card per place (docs/SPEC-EXPLORE-PREVIEWS.md): its picture with the name and the level range of its
    // monsters (destLevelRange below) or "Town", then weather, then the way in. The story is behind ⓘ.
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Destinations']));
    var destGrid = el('div', { class: 'dest-grid' });
    (Game.Data.areas || []).forEach(function (dest, idx) {
      if (area && dest.id === area.id) return; // don't list the current location as a destination
      // v1.3.1 fix 4 [invented] home-town exemption (js/core/world.js travelTo mirrors this same
      // check): a character's own racial home town is always reachable regardless of minLevel, so
      // the UI lock must agree with what travelTo will actually allow — fixes the backlogged bug
      // where an Arkan below L14 saw Saratus as locked despite travelTo letting them in.
      var isHome = Game.Character && Game.Character.homeTownId && Game.Character.homeTownId(c) === dest.id;
      var locked = !isHome && c.level < dest.minLevel;

      var travel = function () {
        var res = Game.World.travelTo(dest.id);
        if (!res.ok) { notify(res.message); return; }
        refreshExploreScreen();
        // The place itself and its commands are at the top of a long page.
        scrollToTop();
      };
      var card = el('div', { class: 'dest-card' + (locked ? ' dest-locked' : '') }, [
        placeFrame(c, dest, placePicture(dest), dest.type === 'town' ? 'Town' : destLevelRange(dest), locked ? null : travel)
      ]);
      var home = Game.Elements && Game.Elements.areaElements(dest.id);
      if (home) {
        card.appendChild(el('div', { class: 'tinyfont dest-weather' }, [
          'Now: ' + Game.Elements.weatherAt(c, dest.id).name + ' · Next: ' + Game.Elements.weatherAt(c, dest.id, 1).name
        ]));
        card.appendChild(el('div', { class: 'tinyfont dest-weather' }, ['Home element: ' + home.up]));
      }
      card.appendChild(el('div', { class: 'dest-card-action' }, [
        locked
          ? el('span', { class: 'tinyfont req-bad' }, ['Requires Level ' + dest.minLevel])
          : el('button', {
              class: 'button',
              'data-tip': Game.Tutorial && dest.id === Game.Tutorial.homePlainsId(c) ? 'travel-home' : null,
              onclick: travel
            }, ['Explore'])
      ]));
      destGrid.appendChild(card);
    });
    root.appendChild(destGrid);
  }

  // Weather and home element of the place the hero is at; nothing for places without them.
  function appendWeather(panel, c, area) {
    var row = area && Game.Elements && Game.Elements.areaElements(area.id);
    if (!row) return;
    var effect = Game.Elements.modText(Game.Elements.envFor(c, area.id).mods);
    var turns = Game.Elements.turnsLeft(c);
    panel.appendChild(el('div', { class: 'smallfont mt4 here-weather' }, [
      el('b', {}, ['Weather: ' + Game.Elements.weatherAt(c, area.id).name]),
      '. ' + (effect ? 'Elements now: ' + effect + '. ' : '') + 'Changes in ' + turns + (turns === 1 ? ' turn' : ' turns') +
        ' (hunts, forages and camps). Next: ' + Game.Elements.weatherAt(c, area.id, 1).name + '.'
    ]));
    panel.appendChild(el('div', { class: 'smallfont mt4 here-element' }, [
      'Home element: ' + row.up + ' is stronger here and ' + row.down + ' weaker.'
    ]));
  }

  // Recommended level range for a Destinations card, derived from the area's own monster roster
  // (dest.monsters, plus dest.lair.monsterId when present) rather than a separate authored field —
  // js/data/areas.js has no such field, and monster .level is already the source of truth for
  // per-area difficulty elsewhere (e.g. the XP/loot-cutoff gap checks in tests/test_p4_world.js).
  // Towns carry no monsters: shows the town's own minLevel gate instead (omitted for Eldor's Lv 0,
  // since "enter at Lv 0" is not meaningful information).
  function destLevelRange(dest) {
    var ids = (dest.monsters || []).slice();
    if (dest.lair && dest.lair.monsterId) ids.push(dest.lair.monsterId);
    var levels = ids
      .map(function (id) { return Game.Battle.getMonsterDef(id); })
      .filter(function (m) { return !!m; })
      .map(function (m) { return m.level; });
    if (levels.length === 0) {
      if (dest.type === 'town') {
        return dest.minLevel > 0 ? ('Town · enter at Lv ' + dest.minLevel) : null;
      }
      return null;
    }
    var min = Math.min.apply(null, levels);
    var max = Math.max.apply(null, levels);
    return min === max ? ('Lv ' + min) : ('Lv ' + min + '–' + max);
  }

  // ---------- Town screen (Phase 4; DESIGN.md §6, New_Player_Guide.md §5.1 facility order) ----------
  // Facility list for the current town: Shop / Synthesis / Inn / Vault / Academy / Spirit
  // Shrine, each an expandable sub-panel. If currentLocation is not a town, shows the archived
  // "There is no town here." message.

  var townOpenFacility = null; // which facility panel is expanded ('shop'|'synthesis'|'inn'|'vault'|'academy'|'shrine')
  var townVaultGoldAmount = '';

  function refreshTownScreen() {
    renderTown(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  var FACILITY_LABELS = {
    shop: 'Shop', synthesis: 'Synthesis Shop', inn: 'Inn',
    vault: 'Vault', academy: 'Academy', shrine: 'Spirit Shrine',
    tavern: 'Tavern', exchange: 'AA Exchange', // v1.4 P2 (G1): the AA Exchange facility
    colosseum: 'Colosseum'
  };

  // Order per New_Player_Guide.md §5.1 facility mention order (Tavern is §5.1.5, between Vault
  // and Academy in the guide; appended after Shrine here to keep the Phase 4 layout stable).
  // v1.4 P2 (G1): 'exchange' inserted right after 'shop' — same buy-facing facility shape, just
  // priced in Advantage Points instead of gold.
  var FACILITY_ORDER = ['shop', 'exchange', 'synthesis', 'inn', 'vault', 'academy', 'shrine', 'tavern', 'colosseum'];

  function renderTown(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    var area = Game.World.currentArea();

    var eido = Game.UI.Eidolons;
    if (eido) eido.newsCard(root);
    root.appendChild(el('div', { class: 'tcat' }, ['Town']));

    if (!area || area.type !== 'town') {
      root.appendChild(el('div', { class: 'panel' }, ['There is no town here.']));
      return;
    }

    var here = el('div', { class: 'panel' });
    // The town's picture (docs/SPEC-BATTLE-SCENE.md, Towns), not above an open facility: its list needs the room.
    var view = Game.Data.battleScenes && Game.Data.battleScenes.towns[area.id];
    var open = (area.facilities || []).some(function (f) { return f.type === townOpenFacility; });
    var presentTypes = {}, presentLabels = {};
    (area.facilities || []).forEach(function (f) {
      presentTypes[f.type] = f;
      presentLabels[f.type] = FACILITY_LABELS[f.type];
    });
    var openFacility = function (type) {
      townOpenFacility = type;
      refreshTownScreen();
    };
    var map = !open && Game.UI.TownMap ? Game.UI.TownMap.view(c, area, presentLabels, openFacility) : null;
    var company = eido && !open && !map ? eido.companyView(c, area) : null;
    if (map) {
      here.className = 'panel town-here';
      here.appendChild(map);
    } else if (company) {
      here.appendChild(company);
    } else if (view && !open) {
      var picture = el('img', { class: 'town-view', alt: '', style: 'object-position: ' + view.focus + ';' });
      picture.onerror = function () { picture.className = 'bscene-off'; };
      picture.src = Game.UI.sceneSrc(view.file);
      here.appendChild(picture);
    }
    here.appendChild(el('div', {}, [el('b', {}, [area.name])]));
    here.appendChild(el('div', { class: 'smallfont mt4' }, [area.desc]));
    root.appendChild(here);

    root.appendChild(el('div', { class: 'tcat mt8' }, ['Facilities']));
    var facPanel = el('div', { class: 'panel' });

    // [revised] user-directed UI change (v1.4, 2026-07-11): master->detail instead of the old
    // accordion that stacked EVERY facility on one screen (duplicating the Actions panel's
    // quick-link list). Nothing selected -> a plain directory, one row per facility; selected
    // (here or via an Actions quick-link -> openTownFacility) -> ONLY that facility's options,
    // with a back row to return to the directory.
    if (townOpenFacility && !presentTypes[townOpenFacility]) {
      // Stale selection carried over from another town (e.g. opened the Shrine in Eldor, then
      // traveled somewhere without one) — reset to the directory instead of an empty panel.
      townOpenFacility = null;
    }

    if (!townOpenFacility) {
      var rowIdx = 0;
      FACILITY_ORDER.forEach(function (type) {
        if (!presentTypes[type]) return;
        var header = el('div', {
          class: 'stat-row alt' + (rowIdx % 2),
          style: 'cursor:pointer;',
          'data-tip': type,
          onclick: function () { openFacility(type); }
        }, [
          el('span', { class: 'stat-name facility-name' }, ['▸ ' + FACILITY_LABELS[type]])
        ]);
        facPanel.appendChild(header);
        rowIdx++;
      });
    } else {
      var type = townOpenFacility;
      if (Game.UI.TownMap) Game.UI.TownMap.visited(area.id, type);
      var header = el('div', {
        class: 'stat-row alt0',
        style: 'cursor:pointer;',
        onclick: function () {
          townOpenFacility = null;
          refreshTownScreen();
        }
      }, [
        el('span', { class: 'stat-name facility-name' }, ['◂ ' + FACILITY_LABELS[type] + ' — back to all facilities'])
      ]);
      facPanel.appendChild(header);
      var body = el('div', { class: 'mt4 mb8' });
      if (type === 'shop') renderShopPanel(body, c, area, presentTypes.shop);
      else if (type === 'exchange') renderExchangePanel(body, c, area, presentTypes.exchange);
      else if (type === 'synthesis') renderSynthesisPanel(body, c);
      else if (type === 'inn') renderInnPanel(body, c);
      else if (type === 'vault') renderVaultPanel(body, c);
      else if (type === 'academy') renderAcademyPanel(body, c);
      else if (type === 'shrine') renderShrinePanel(body, c);
      else if (type === 'tavern') renderTavernPanel(body, c, area);
      else if (type === 'colosseum') renderColosseumPanel(body, c);
      // v1.4 Mobile M2 (audit A9): a single wrap here covers every facility sub-panel's wide
      // rows (shop/exchange/synthesis/academy/shrine/etc. all render into this shared `body`).
      facPanel.appendChild(scrollX(body));
    }
    root.appendChild(facPanel);
  }

  // ---- Shop sub-panel: buy list w/ prices + sellable inventory w/ sale prices ----

  // One Buy row for the Shop and the AA Exchange. `shortfall` is visible text because touch
  // screens have no tooltip to explain a disabled button (UX #16).
  function buyRow(c, item, idx, price, shortfall, onBuy) {
    var usable = Game.Inventory.canUse(c, item);
    var lowLevel = item.levelReq && c.level < item.levelReq;
    var actions = [
      el('span', { class: 'tinyfont' }, [price]),
      shortfall ? el('span', { class: 'tinyfont req-bad' }, [shortfall]) : null,
      itemButton('Buy', onBuy, { disabled: shortfall ? 'disabled' : null, title: shortfall || null }),
      itemButton('Info', function () { Game.Infobox.open(item, c); })
    ];
    var row = itemRow({ item: item, count: 1 }, idx, usable.ok ? '' : 'req-bad', null, actions);
    if (item.levelReq) {
      row.children[1].appendChild(el('span', {
        class: 'tinyfont item-level' + (lowLevel ? ' req-bad' : '')
      }, [' Lv ' + item.levelReq]));
    }
    return row;
  }

  function renderShopPanel(body, c, area, shopFacility) {
    body.appendChild(el('div', { class: 'tcat2' }, ['Buy']));
    var stock = [];
    (shopFacility.stock || []).forEach(function (itemId) {
      var item = Game.Inventory.getItem(itemId);
      if (item) stock.push({ id: itemId, item: item, count: 1 });
    });
    var buyView = itemListView('buy', stock, refreshTownScreen, false);
    if (buyView.bar) body.appendChild(buyView.bar);
    appendGrouped(body, buyView, function (entry, idx) {
      var item = entry.item;
      var missing = item.value - Game.Character.goldTotalAsGold(c);
      return buyRow(c, item, idx, item.value + 'g', missing > 0 ? 'Need ' + missing + 'g more' : '', function () {
        var res = Game.World.buy(entry.id);
        if (!res.ok) notify(res.message);
        refreshTownScreen();
      });
    });

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Sell (your inventory)']));
    if (!c.inventory.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['Nothing to sell.']));
      return;
    }
    var sellView = itemListView('sell', stackItems(c.inventory), refreshTownScreen, true);
    if (sellView.bar) body.appendChild(sellView.bar);
    sellView.rows.forEach(function (stack, idx) {
      var itemId = stack.id;
      var item = stack.item;
      var price = Game.World.sellValue(item);
      // Fix #5: js/core/world.js sell() will happily sell 'unique' (monster-drop-only, never
      // restockable) or 'quest_'-prefixed items with no warning. Confirm those two cases only;
      // ordinary items keep the 1-click sell. A quest_ material nothing can still need
      // (isSpentQuestMaterial) is junk and exempt (v1.6 P3 EI-3b).
      var isIrreplaceable = (item.tags && item.tags.indexOf('unique') !== -1) ||
        (itemId.indexOf('quest_') === 0 && !isSpentQuestMaterial(c, itemId));
      var actions = [
        el('span', { class: 'tinyfont' }, [price + 'g' + (stack.count > 1 ? ' each' : '')]),
        itemButton('Sell', function () {
          if (isIrreplaceable && !window.confirm('Sell ' + item.name + ' forever? This item cannot be bought back.')) return;
          var res = Game.World.sell(itemId);
          if (!res.ok) notify(res.message);
          refreshTownScreen();
        })
      ];
      if (stack.count > 1) {
        var total = price * stack.count;
        actions.push(itemButton('Sell all (' + total + 'g)', function () {
          var question = 'Sell all ' + stack.count + ' x ' + item.name + ' for ' + total + ' gold?' +
            (isIrreplaceable ? ' They cannot be bought back.' : '');
          if (!window.confirm(question)) return;
          var sold = 0;
          var res = { ok: true };
          while (sold < stack.count) {
            res = Game.World.sell(itemId);
            if (!res.ok) break;
            sold++;
          }
          notify(res.ok ? 'Sold ' + sold + ' x ' + item.name + ' for ' + (price * sold) + ' gold.' : res.message);
          refreshTownScreen();
        }));
      }
      body.appendChild(itemRow(stack, idx, '', null, actions));
    });
  }

  // ---- AA Exchange sub-panel (v1.4 P2, G1): buy list priced in Advantage Points instead of
  // gold — mirrors renderShopPanel's Buy list exactly (icon, name, cost, Buy/Info), but reads
  // stock as { itemId, costAp } pairs and calls Game.World.buyAp instead of buy(). No Sell
  // section: the Exchange is AP-in/item-out only (spec §7 — AP is never gold-convertible, and
  // items bought here are ordinary inventory items sellable for gold at any shop like any other).
  function renderExchangePanel(body, c, area, exchangeFacility) {
    body.appendChild(el('div', { class: 'tcat2' }, ['Buy with Advantage Points']));
    body.appendChild(el('div', { class: 'smallfont mt4 mb4' }, ['You have ' + (c.ap || 0) + ' Advantage Points.']));
    var stock = [];
    (exchangeFacility.stock || []).forEach(function (entry) {
      var item = Game.Inventory.getItem(entry.itemId);
      if (item) stock.push({ id: entry.itemId, item: item, count: 1, costAp: entry.costAp });
    });
    var view = itemListView('exchange', stock, refreshTownScreen, false);
    if (view.bar) body.appendChild(view.bar);
    appendGrouped(body, view, function (entry, idx) {
      var missing = entry.costAp - (c.ap || 0);
      return buyRow(c, entry.item, idx, entry.costAp + ' AP', missing > 0 ? 'Need ' + missing + ' AP more' : '', function () {
        var res = Game.World.buyAp(entry.id);
        if (!res.ok) notify(res.message);
        refreshTownScreen();
      });
    });
  }

  // ---- Synthesis sub-panel: recipe list, inputs have/missing color, gold + output ----
  function renderSynthesisPanel(body, c) {
    var oilHeading = false;
    (Game.Data.recipes || []).forEach(function (recipe, idx) {
      var missing = Game.World.missingInputs(c, recipe);
      var missingIds = {};
      missing.forEach(function (m) { missingIds[m.itemId] = m.shortfall; });
      var outputItem = Game.Inventory.getItem(recipe.output);
      if (outputItem && outputItem.oil && !oilHeading) {
        oilHeading = true;
        body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Weapon Oils']));
      }

      var inputCounts = {};
      recipe.inputs.forEach(function (id) { inputCounts[id] = (inputCounts[id] || 0) + 1; });

      var inputSpans = Object.keys(inputCounts).map(function (id) {
        var it = Game.Inventory.getItem(id);
        var need = inputCounts[id];
        var have = missingIds[id] !== undefined;
        return el('span', { class: 'stat-row', style: 'margin-right:6px; display:inline-flex;' }, [
          Game.UI.icon(id, 48),
          el('span', { class: have ? 'req-bad' : '' }, [(need > 1 ? need + 'x ' : '') + (it ? it.name : id)])
        ]);
      });

      var canAfford = Game.Character.goldTotalAsGold(c) >= recipe.gold;
      var canMake = missing.length === 0 && canAfford;
      var why = [];
      if (missing.length) {
        why.push('Missing ' + missing.map(function (m) {
          var it = Game.Inventory.getItem(m.itemId);
          return (m.shortfall > 1 ? m.shortfall + 'x ' : '') + (it ? it.name : m.itemId);
        }).join(', ') + '.');
      }
      if (!canAfford) why.push('Need ' + (recipe.gold - Game.Character.goldTotalAsGold(c)) + 'g more.');

      var row = el('div', { class: 'stat-row wrap-row alt' + (idx % 2) }, [
        el('span', { style: 'display:flex; flex-wrap:wrap;' }, inputSpans),
        el('span', { class: 'tinyfont', style: 'display:inline-flex; align-items:center; gap:3px;' }, [
          ' -> ', Game.UI.icon(recipe.output, 48), (outputItem ? outputItem.name : recipe.output) + ' (' + recipe.gold + 'g) '
        ]),
        outputItem && outputItem.oil ? actionInfoGlyph(function () { Game.Infobox.open(outputItem, c); }, 'About ' + outputItem.name) : null,
        el('button', {
          class: 'button',
          disabled: canMake ? null : 'disabled',
          onclick: function () {
            var res = Game.World.synthesize(recipe.id);
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }
        }, ['Synthesize']),
        why.length ? el('span', { class: 'tinyfont why-not' }, [why.join(' ')]) : null
      ]);
      body.appendChild(row);
    });
  }

  // ---- Inn sub-panel: fee + Rest button ----
  function renderInnPanel(body, c) {
    var fee = Game.World.innFee(c);
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Rest Fee']),
      el('span', {}, [(fee === 0 || (Game.UI.Eidolons && Game.UI.Eidolons.gift(c, 'freeInn')) ? 'Free' : fee + ' gold') +
        ' — full HP/Energy restore, Fury reset'])
    ]));
    // Contrast cue vs. the risky, free Camp option (js/core/world.js camp()) — the Inn is safe
    // lodging: no robbery or ambush chance.
    body.appendChild(el('div', { class: 'tinyfont mt4' }, [
      'Safe lodging — unlike camping in the wild, an Inn stay is never robbed or ambushed.'
    ]));
    body.appendChild(el('div', { class: 'mt4' }, [
      el('button', {
        class: 'button',
        'data-tip': 'inn-rest',
        onclick: function () {
          var res = Game.World.innRest();
          notify(res.message);
          refreshTownScreen();
        }
      }, ['Rest'])
    ]));
  }

  // ---- Vault sub-panel: gold in/out fields, item lists both directions ----
  function renderVaultPanel(body, c) {
    Game.Inventory.ensureFields(c);
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Your Gold']),
      el('span', {}, [formatMoney(c.platinum, c.gold)])
    ]));
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Vault Gold']),
      el('span', {}, [formatMoney(c.vault.platinum, c.vault.gold)])
    ]));
    // v1.8.1 (feedback #3): the deposit/withdraw fields were always gold-denominated with
    // automatic platinum conversion (js/core/world.js depositGold/withdrawGold) — say so.
    body.appendChild(el('div', { class: 'smallfont mt4' }, [
      '1 Platinum = ' + BALANCE.GOLD_PER_PLATINUM + ' Gold. Enter deposit and withdraw amounts in Gold — conversion is automatic.'
    ]));

    var goldInput = el('input', { type: 'text', value: townVaultGoldAmount, style: 'width:70px;' });
    goldInput.addEventListener('input', function (ev) { townVaultGoldAmount = ev.target.value; });

    var goldRow = el('div', { class: 'mt4' }, [
      goldInput,
      el('button', {
        class: 'button',
        onclick: function () {
          var amt = parseInt(townVaultGoldAmount, 10);
          if (!amt || amt <= 0) { notify('Enter a positive amount.'); return; }
          var res = Game.World.depositGold(amt);
          if (!res.ok) notify(res.message);
          refreshTownScreen();
        }
      }, ['Deposit']),
      el('button', {
        class: 'button',
        onclick: function () {
          var amt = parseInt(townVaultGoldAmount, 10);
          if (!amt || amt <= 0) { notify('Enter a positive amount.'); return; }
          var res = Game.World.withdrawGold(amt);
          if (!res.ok) notify(res.message);
          refreshTownScreen();
        }
      }, ['Withdraw']),
      itemButton('Deposit all gold', function () {
        var all = Game.Character.goldTotalAsGold(c);
        if (all <= 0) { notify('You have no gold to deposit.'); return; }
        var res = Game.World.depositGold(all);
        notify(res.message);
        refreshTownScreen();
      }),
      itemButton('Withdraw all gold', function () {
        var all = c.vault.platinum * BALANCE.GOLD_PER_PLATINUM + c.vault.gold;
        if (all <= 0) { notify('There is no gold in your Vault.'); return; }
        var res = Game.World.withdrawGold(all);
        notify(res.message);
        refreshTownScreen();
      })
    ]);
    body.appendChild(goldRow);

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Your Inventory -> Vault']));
    if (!c.inventory.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['Nothing to deposit.']));
    } else {
      appendVaultList(body, 'vaultIn', c.inventory, 'Deposit', Game.World.depositItem, function (moved) {
        return 'Deposited ' + countItems(moved) + ' into the Vault.';
      });
    }

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Vault -> Your Inventory']));
    if (!c.vault.items.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['Your Vault is empty.']));
    } else {
      appendVaultList(body, 'vaultOut', c.vault.items, 'Withdraw', Game.World.withdrawItem, function (moved, left) {
        return 'Withdrew ' + countItems(moved) + '.' +
          (left ? ' ' + countItems(left) + ' left in the Vault: too heavy to carry.' : '');
      });
    }
  }

  function countItems(n) {
    return n + (n === 1 ? ' item' : ' items');
  }

  // One vault direction: a stack row per item plus a "<verb> all" for what the filter shows.
  function appendVaultList(body, key, ids, verb, move, summary) {
    var view = itemListView(key, stackItems(ids), refreshTownScreen, true);
    if (view.bar) body.appendChild(view.bar);

    // Keeps going past an item that does not fit, so lighter ones still come across; one
    // summary message instead of one per item.
    function moveMany(stacks) {
      var moved = 0;
      var left = 0;
      var failure = '';
      stacks.forEach(function (stack) {
        for (var n = 0; n < stack.count; n++) {
          var res = move(stack.id);
          if (res.ok) moved++;
          else { left++; failure = res.message; }
        }
      });
      // Nothing moved and only one item tried: the plain reason says more than "0 items".
      notify(!moved && left === 1 ? failure : summary(moved, left));
      refreshTownScreen();
    }

    var allLabel = verb + ' all' + (view.label ? ' ' + view.label : '');
    body.appendChild(el('div', { class: 'mt4 mb4' }, [
      itemButton(allLabel, function () { moveMany(view.rows); })
    ]));

    view.rows.forEach(function (stack, idx) {
      var actions = [itemButton(verb, function () {
        var res = move(stack.id);
        if (!res.ok) notify(res.message);
        refreshTownScreen();
      })];
      if (stack.count > 1) {
        actions.push(itemButton('All', function () { moveMany([stack]); },
          { title: verb + ' all ' + stack.count }));
      }
      body.appendChild(itemRow(stack, idx, '',
        'wt ' + stack.item.weight + (stack.count > 1 ? ' each' : ''), actions));
    });
  }

  // ---- Academy sub-panel: TP readout, learnable techs (met/unmet/learned) ----
  // v1.8 P4 (Task A, SPEC-V1.8-TECHS-AND-REACHABILITY.md §3): archived precedent "Added tabs to
  // the techs page to sort techniques by type" [archived: reference/manual/Version_2.1_Changes.md]
  // — the Academy learn list gains type tabs (All/Damage/Drain/Heal/Buff/Debuff/Summon), purely
  // tech.effect-driven so it sorts the concurrent P3 agent's 72 new techs with no changes here.
  var academyTypeTab = 'all';

  function renderAcademyPanel(body, c) {
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Training Points']),
      el('span', {}, [String(c.trainingPoints)])
    ]));

    // v1.13 per-town curricula (js/balance.js ACADEMY_SKILLREQ_CAP): this Academy teaches only part
    // of the roster. The rest is NOT hidden — a player must be able to see that a rank exists and
    // where to go for it, or the tech would just silently vanish from the list it used to be in.
    // Local techs render as before; the rest fall to an "Taught elsewhere" section below, each
    // naming its town. `specialty` is flavour: home schools sort first within the local list.
    var area = Game.World.currentArea();
    var fac = Game.World.getFacility(area, 'academy') || {};
    var specialty = fac.specialty || [];
    if (fac.specialtyLabel) {
      body.appendChild(el('div', { class: 'tinyfont mb4' }, [fac.specialtyLabel]));
    }

    var allLearnable = Game.World.learnableTechs();
    body.appendChild(techCategoryTabs(academyTypeTab, function (cat) {
      academyTypeTab = cat;
      refreshTownScreen();
    }, allLearnable));

    var shownAll = academyTypeTab === 'all'
      ? allLearnable
      : allLearnable.filter(function (t) { return techCategory(t) === academyTypeTab; });

    var shownLearnable = [];
    var elsewhere = [];
    shownAll.forEach(function (t) {
      if (Game.World.teachesTech(area.id, t)) shownLearnable.push(t); else elsewhere.push(t);
    });
    // Home schools first (flavour only — everything within the cap is still taught here).
    if (specialty.length) {
      shownLearnable.sort(function (a, b) {
        var ha = specialty.indexOf(a.skill) === -1 ? 1 : 0;
        var hb = specialty.indexOf(b.skill) === -1 ? 1 : 0;
        return ha - hb;
      });
    }

    shownLearnable.forEach(function (tech, idx) {
      var known = c.techs.indexOf(tech.id) !== -1;
      var check = Game.World.canLearn(c, tech);
      var row = el('div', { class: 'stat-row alt' + (idx % 2) + (known ? ' greyed' : '') });
      row.appendChild(Game.UI.icon(tech.id, 48));
      row.appendChild(el('span', { class: 'stat-name', style: 'width:150px; flex:0 0 150px;' }, [
        techDisplayName(tech) + (tech.chain ? ' (' + tech.chain + ' ' + tech.rank + ')' : '')
      ]));
      // v1.4.2 (user feedback): the Academy learn list had no way to inspect a technique before
      // paying for it. Same ⓘ affordance as the Status/battle screens — opens the full tech info
      // window (Game.Infobox.openTech: desc, Scales with, effective damage/heal range, grade, etc.).
      row.appendChild(el('span', {
        class: 'info-btn',
        title: 'About ' + techDisplayName(tech),
        onclick: function (ev) {
          if (ev && ev.stopPropagation) ev.stopPropagation();
          Game.Infobox.openTech(tech, c);
        }
      }, ['ⓘ']));
      row.appendChild(el('span', { class: 'tinyfont' }, [tech.trainingCost + ' TP']));
      if (known) {
        row.appendChild(el('span', { class: 'tinyfont' }, [' Known']));
      } else if (check.ok) {
        row.appendChild(el('button', {
          class: 'button',
          onclick: function () {
            var res = Game.World.learnTech(tech.id);
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }
        }, ['Learn']));
      } else {
        row.appendChild(el('span', { class: 'tinyfont req-bad' }, [check.failures.join(' ')]));
      }
      body.appendChild(row);
      // v1.8 P4 (Task A): a second, indented line naming the tech's buff/debuff/gate/goldSteal
      // fields sensibly, when it has any (empty string for every pre-v1.8 tech — no visual noise
      // added to the shipped 75).
      var summary = techEffectSummary(tech);
      if (summary) {
        body.appendChild(el('div', { class: 'tinyfont mt2', style: 'padding-left:38px;' }, [summary]));
      }
    });

    // ---- Taught elsewhere: the ranks this Academy does not carry, grouped by the town that does,
    // nearest cap first, so the list doubles as a signpost for where to travel next. Techs the
    // player already knows are skipped — they are already theirs, wherever they were bought. ----
    var unknownElsewhere = elsewhere.filter(function (t) { return c.techs.indexOf(t.id) === -1; });
    if (unknownElsewhere.length) {
      var byTown = {};
      var townOrder = [];
      unknownElsewhere.forEach(function (t) {
        var host = Game.World.academyForTech(t);
        var key = host ? host.id : '_none';
        if (!byTown[key]) { byTown[key] = { host: host, techs: [] }; townOrder.push(key); }
        byTown[key].techs.push(t);
      });
      townOrder.sort(function (a, b) {
        var ha = byTown[a].host, hb = byTown[b].host;
        return ((ha && ha.cap) || Infinity) - ((hb && hb.cap) || Infinity);
      });
      body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Taught elsewhere']));
      townOrder.forEach(function (key) {
        var group = byTown[key];
        var host = group.host;
        body.appendChild(el('div', { class: 'tinyfont mt4' }, [
          el('b', {}, [host ? host.name : 'No Academy teaches these']),
          host ? ' — level ' + host.minLevel + '+' : ''
        ]));
        group.techs.forEach(function (tech, idx) {
          var row = el('div', { class: 'stat-row alt' + (idx % 2) + ' greyed' });
          row.appendChild(Game.UI.icon(tech.id, 48));
          row.appendChild(el('span', { class: 'stat-name', style: 'width:150px; flex:0 0 150px;' }, [
            techDisplayName(tech) + (tech.chain ? ' (' + tech.chain + ' ' + tech.rank + ')' : '')
          ]));
          row.appendChild(el('span', {
            class: 'info-btn',
            title: 'About ' + techDisplayName(tech),
            onclick: function (ev) {
              if (ev && ev.stopPropagation) ev.stopPropagation();
              Game.Infobox.openTech(tech, c);
            }
          }, ['ⓘ']));
          row.appendChild(el('span', { class: 'tinyfont' }, [tech.trainingCost + ' TP']));
          body.appendChild(row);
        });
      });
    }

    // ---- Phase 6a: Class Abilities section (Classes.md: "Gaining Class Levels will allow you
    // to purchase additional skills and abilities for that class from the Academy"). One
    // sub-list per ACTIVE class (lineage + slotted Legendary, v1.11) — an unslotted Legendary must
    // be set below before its abilities can be bought here. ----
    var activeClassIds = Game.Classes.activeClassIds(c);
    // v1.11 (SPEC-CLASS-LINEAGE section 2.5): the Academy also shows the Legendary row + swap buttons.
    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Legendary Calling']));
    var legPanel = el('div', {});
    renderLegendaryRows(legPanel, c, refreshTownScreen);
    body.appendChild(legPanel);
    if (activeClassIds.length > 0) {
      body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Class Abilities']));
      activeClassIds.forEach(function (classId) {
        var classDef = Game.Classes.getClass(classId);
        if (!classDef) return;
        var entry = c.classes[classId];
        var unspent = Game.Classes.unspentClassLevels(c, classId);
        body.appendChild(el('div', { class: 'mt4' }, [
          el('b', {}, [classDef.name]), ' ',
          el('span', { class: 'tinyfont' }, ['— unspent Class Levels: ' + unspent])
        ]));
        classDef.abilities.forEach(function (ability, idx) {
          var owned = entry.abilities.indexOf(ability.id) !== -1;
          var canBuy = !owned && unspent >= ability.classLevelCost;
          var row = el('div', { class: 'stat-row alt' + (idx % 2) + (owned ? ' greyed' : '') });
          row.appendChild(el('span', { class: 'stat-name', style: 'width:150px; flex:0 0 150px;' }, [ability.name]));
          row.appendChild(el('span', { class: 'tinyfont' }, [ability.classLevelCost + ' Class Lv']));
          if (owned) {
            row.appendChild(el('span', { class: 'tinyfont' }, [' Owned']));
          } else if (canBuy) {
            row.appendChild(el('button', {
              class: 'button',
              onclick: function () {
                var res = Game.Classes.buyAbility(c, classId, ability.id);
                if (!res.ok) notify(res.message);
                refreshTownScreen();
              }
            }, ['Buy']));
          } else {
            row.appendChild(el('span', { class: 'tinyfont req-bad' }, [
              'Requires ' + ability.classLevelCost + ' unspent Class Levels (you have ' + unspent + ').'
            ]));
          }
          row.appendChild(el('span', { class: 'tinyfont' }, [ability.desc]));
          body.appendChild(row);
        });
      });
    }
  }

  // Shards are spent on one tap otherwise (docs/REVIEW-2026-07-11.md UX #19). buyBuff resets an
  // active blessing to its full duration rather than adding to it, so the text says that.
  function shrineBuyQuestion(c, buff) {
    var lines = [
      'Buy ' + buff.name + ' for ' + buff.shardCost + ' Anima Shards?',
      'Lasts ' + buff.battles + ' battles. Shards left after: ' + (c.animaShards - buff.shardCost) + '.'
    ];
    c.shrineBuffs.forEach(function (entry) {
      if (entry.id !== buff.id) return;
      lines.push('Already active (' + entry.battlesLeft + ' battles left). Buying again resets it to ' +
        buff.battles + ' battles; it does not stack.');
    });
    return lines.join('\n');
  }

  // ---- Spirit Shrine sub-panel: buffs, active buffs w/ battlesLeft, uncurse list ----
  function renderShrinePanel(body, c) {
    if (Game.UI.Eidolons) Game.UI.Eidolons.shrineSection(body, c, refreshTownScreen);
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Anima Shards']),
      el('span', {}, [String(c.animaShards)])
    ]));

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Buffs']));
    (Game.Data.shrine || []).forEach(function (buff, idx) {
      var afford = c.animaShards >= buff.shardCost;
      var row = el('div', { class: 'stat-row wrap-row alt' + (idx % 2) }, [
        el('span', { class: 'stat-name', style: 'width:150px; flex:0 0 150px;' }, [buff.name]),
        el('span', { class: 'tinyfont' }, [buff.shardCost + ' shards']),
        el('button', {
          class: 'button',
          disabled: afford ? null : 'disabled',
          onclick: function () {
            if (!window.confirm(shrineBuyQuestion(c, buff))) return;
            var res = Game.World.buyBuff(buff.id);
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }
        }, ['Buy']),
        afford ? null : el('span', { class: 'tinyfont why-not' }, [
          'Need ' + (buff.shardCost - c.animaShards) + ' more shard' + (buff.shardCost - c.animaShards === 1 ? '' : 's') + '.'
        ]),
        el('span', { class: 'tinyfont' }, [buff.desc])
      ]);
      body.appendChild(row);
    });

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Active Buffs']));
    if (!c.shrineBuffs.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['No active buffs.']));
    } else {
      c.shrineBuffs.forEach(function (entry, idx) {
        var def = null;
        (Game.Data.shrine || []).forEach(function (b) { if (b.id === entry.id) def = b; });
        body.appendChild(el('div', { class: 'stat-row alt' + (idx % 2) }, [
          el('span', { class: 'stat-name' }, [def ? def.name : entry.id]),
          el('span', { class: 'tinyfont' }, [entry.battlesLeft + ' battles left'])
        ]));
      });
    }

    // Feature B (user-directed): Cleanse Haunting — offered ONLY while the character is Haunted
    // (spec: "listed only while haunted"), matching Game.World.cleanseHaunting's own guard.
    if (Game.Character && Game.Character.hasAffliction && Game.Character.hasAffliction(c, 'haunting')) {
      body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Cleanse Haunting']));
      var fee = Game.World.cleanseHauntingFee(c);
      var affordCleanse = Game.Character.goldTotalAsGold(c) >= fee;
      body.appendChild(el('div', { class: 'stat-row wrap-row' }, [
        el('span', { class: 'stat-name affliction-red', style: 'width:150px; flex:0 0 150px;' }, ['Haunted']),
        el('span', { class: 'tinyfont' }, [fee + ' gold']),
        el('button', {
          class: 'button',
          disabled: affordCleanse ? null : 'disabled',
          onclick: function () {
            var res = Game.World.cleanseHaunting();
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }
        }, ['Cleanse']),
        affordCleanse ? null : el('span', { class: 'tinyfont why-not' }, [
          'Need ' + (fee - Game.Character.goldTotalAsGold(c)) + 'g more.'
        ]),
        el('span', { class: 'tinyfont' }, ['Removes the Haunting affliction (halved magical/consumable healing).'])
      ]));
    }

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Remove Curses']));
    var anyCursed = false;
    Game.Inventory.EQUIP_SLOTS.forEach(function (slot, idx) {
      var itemId = c.equipment[slot];
      var item = itemId ? Game.Inventory.getItem(itemId) : null;
      if (!item || !item.tags || item.tags.indexOf('cursed') === -1) return;
      anyCursed = true;
      body.appendChild(el('div', { class: 'stat-row alt' + (idx % 2) }, [
        el('span', { class: 'stat-name' }, [item.name + ' (' + slot + ')']),
        el('span', { class: 'tinyfont' }, [item.value + 'g']),
        el('button', {
          class: 'button',
          onclick: function () {
            var res = Game.World.uncurse(slot);
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }
        }, ['Uncurse'])
      ]));
    });
    if (!anyCursed) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['No cursed items equipped.']));
    }
  }

  // NEW (v1.4 P1, G5 quest chains, docs/SPEC-V1.4-GAMEPLAY.md §2): set right after a successful
  // turnIn() that returned a non-empty followUps array (see the Journal turn-in handlers below),
  // consumed exactly once by the next renderTavernPanel() call for the matching area — surfaces
  // "<npc> has more work for you…" above each newly-unlocked follow-up row, then clears itself so
  // it doesn't reappear on later, unrelated visits to the same tavern.
  var pendingFollowUpNotice = null; // { areaId, ids: [questId, ...] } | null

  // ---- Tavern sub-panel (Phase 5; archived quest source — New_Player_Guide.md §5.1.5,
  // Recent_Updates.md 2007-05-15 "Added a new quest to the tavern in Eldor"). Lists every quest
  // whose giver is this town: available+eligible get an Accept button; ineligible (level window
  // or, NEW v1.4 P1, the active-quest cap) and already-accepted/completed quests are shown greyed
  // with the reason. A quest whose requiresQuest prerequisite isn't complete is OMITTED entirely
  // (Game.Quests.availableAt() already drops it — chain-hidden content never clutters this list,
  // the whole point of G5's chain mechanic) rather than greyed. ----
  function renderTavernPanel(body, c, area) {
    var allQuests = (Game.Data.quests || []).filter(function (q) { return q.giver.areaId === area.id; });
    if (!allQuests.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['No one here has work for you.']));
      return;
    }

    // Not-yet-accepted/completed quests route through availableAt() so the cap reason and
    // requiresQuest chain-hiding are computed in exactly ONE place (js/core/quests.js) instead of
    // being re-derived here; already-accepted/completed quests keep the pre-existing greyed
    // display (availableAt() itself omits those, since they're no longer "offered").
    var records = {};
    Game.Quests.availableAt(area.id).forEach(function (rec) { records[rec.quest.id] = rec; });

    var displayList = [];
    allQuests.forEach(function (quest) {
      var qEntry = Game.Quests.entry(c, quest.id);
      if (qEntry) {
        displayList.push({
          quest: quest,
          eligible: false,
          reason: qEntry.status === 'completed' ? 'Completed.' : 'Already accepted — see your Journal.'
        });
      } else if (records[quest.id]) {
        displayList.push(records[quest.id]);
      }
      // else: hidden by the requiresQuest chain gate — not shown at all, per G5.
    });

    if (!displayList.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['No one here has work for you right now.']));
      return;
    }

    var showFollowUpBanner = pendingFollowUpNotice && pendingFollowUpNotice.areaId === area.id;

    displayList.forEach(function (rec, idx) {
      var quest = rec.quest;
      var unavailableReason = rec.eligible ? null : rec.reason;

      if (showFollowUpBanner && pendingFollowUpNotice.ids.indexOf(quest.id) !== -1) {
        body.appendChild(el('div', { class: 'smallfont mt8', style: 'font-style:italic;' }, [
          quest.giver.npc + ' has more work for you…'
        ]));
      }

      var row = el('div', { class: 'mt8' + (unavailableReason ? ' greyed' : '') });
      row.appendChild(el('div', {}, [
        el('b', {}, [quest.name]),
        el('span', { class: 'tinyfont' }, ['  — ' + quest.giver.npc])
      ]));
      row.appendChild(el('div', { class: 'smallfont mt4' }, [Game.Quests.textFor(quest, c, 'intro')]));
      if (unavailableReason) {
        row.appendChild(el('div', { class: 'tinyfont req-bad mt4' }, [unavailableReason]));
      } else {
        row.appendChild(el('div', { class: 'mt4' }, [
          el('button', {
            class: 'button',
            'data-tip': Game.Tutorial && Game.Tutorial.canAccept(c, quest) ? 'quest-accept' : null,
            onclick: function () {
              var res = Game.Quests.accept(quest.id);
              notify(res.message);
              refreshTownScreen();
            }
          }, ['Accept'])
        ]));
      }
      body.appendChild(row);
      if (idx < displayList.length - 1) body.appendChild(el('div', { class: 'tcat2 mt8' }, ['']));
    });

    // One-shot: the banner only announces the follow-up(s) from the turn-in that just happened.
    if (showFollowUpBanner) pendingFollowUpNotice = null;
  }

  // NEW (v1.4 P1, G5 quest chains): called from the Journal's turn-in handlers right after a
  // successful Game.Quests.turnIn() — arms the one-shot Tavern banner (see pendingFollowUpNotice
  // above) if the turn-in produced any follow-ups. Turn-in already requires standing at the
  // giver's area, so every followUps entry shares c.currentLocation; that's the area whose next
  // Tavern render should carry the banner.
  function noteFollowUps(res) {
    if (res && res.followUps && res.followUps.length) {
      pendingFollowUpNotice = { areaId: Game.state.character.currentLocation, ids: res.followUps };
    }
  }

  // ---------- Journal screen (Phase 5; DESIGN.md §7 — archived: Journal with active/completed
  // tabs + cancel via Journal, Recent_Updates.md 2007-04-06 '"Completed Quests" section of the
  // Journal works' / 'Quests can now be canceled via the Journal'; Story tab invented as the
  // reader for the archived Prelude/Chapter I prose + invented Chapter II) ----------

  var journalTab = 'active'; // 'active' | 'completed' | 'story'
  var journalStoryChapter = null; // chapter id currently open in the Story tab

  function refreshJournalScreen() {
    renderJournal(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  function renderJournal(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    if (!c.quests) c.quests = {};

    root.appendChild(el('div', { class: 'tcat' }, ['Journal']));

    var panel = el('div', { class: 'panel' });

    // ---- Tabs ----
    // NEW (v1.4 P1, G5 active-quest cap, docs/SPEC-V1.4-GAMEPLAY.md §2): the Active tab's own
    // label carries the "n/MAX" count so the cap is visible at a glance, built from
    // BALANCE.MAX_ACTIVE_QUESTS (never hardcode the 3).
    var activeLabel = 'Active (' + Game.Quests.activeQuestCount(c) + '/' + BALANCE.MAX_ACTIVE_QUESTS + ')';
    var tabs = el('div', { class: 'techset-tabs' });
    [['active', activeLabel], ['completed', 'Completed'], ['story', 'Story']].forEach(function (pair) {
      tabs.appendChild(el('span', {
        class: 'infobox-tab' + (journalTab === pair[0] ? ' active' : ''),
        onclick: function () { journalTab = pair[0]; refreshJournalScreen(); }
      }, [pair[1]]));
    });
    panel.appendChild(tabs);

    var body = el('div', { class: 'mt8' });
    if (journalTab === 'active') renderJournalActive(body, c);
    else if (journalTab === 'completed') renderJournalCompleted(body, c);
    else renderJournalStory(body);
    panel.appendChild(scrollX(body)); // v1.4 Mobile M2 (audit A9): wide quest rows scroll-x

    root.appendChild(panel);
  }

  function questsByStatus(c, status) {
    return (Game.Data.quests || []).filter(function (q) {
      var e = c.quests[q.id];
      return e && e.status === status;
    });
  }

  // docs/REVIEW-2026-07-11.md UX #9: one window for the story text and the reward, instead of two
  // browser alerts. The screen refreshes first so the window sits over the updated Journal.
  function turnInQuest(quest, choice) {
    var res = Game.Quests.turnIn(quest.id, choice);
    if (res.ok) noteFollowUps(res);
    refreshJournalScreen();
    if (!res.ok) { notify(res.message); return; }
    var text = Game.Quests.textFor(quest, Game.state.character, 'completionText');
    // No real DOM to put a window in (test harness): the toast carries the same text.
    if (!(Game.Infobox && document.body && document.body.removeChild)) {
      notify(text ? text + '\n' + res.message : res.message);
      return;
    }
    Game.Infobox.openPanel(quest.name, function (body, closePanel) {
      if (text) body.appendChild(el('div', { class: 'smallfont mt4' }, [text]));
      body.appendChild(el('div', { class: 'smallfont mt8' }, [el('b', {}, [res.message])]));
      body.appendChild(el('div', { class: 'mt8' }, [
        el('button', { class: 'button', onclick: closePanel }, ['Continue'])
      ]));
    });
  }

  function renderJournalActive(body, c) {
    var active = questsByStatus(c, 'active');
    if (!active.length) {
      body.appendChild(el('div', { class: 'smallfont' }, ['No active quests. Visit a town Tavern to find work.']));
      return;
    }
    active.forEach(function (quest, idx) {
      var e = c.quests[quest.id];
      var giverArea = Game.World.getArea(quest.giver.areaId);
      var wrap = el('div', { class: 'mt8' });
      wrap.appendChild(el('div', {}, [
        el('b', {}, [quest.name]),
        el('span', { class: 'tinyfont' }, ['  — ' + quest.giver.npc + ', ' + (giverArea ? giverArea.name : quest.giver.areaId)])
      ]));

      // Per-step progress lines (touch steps expand to one checklist line per stone).
      quest.steps.forEach(function (step) {
        Game.Quests.stepProgressText(c, e, step).split('\n').forEach(function (line) {
          wrap.appendChild(el('div', { class: 'smallfont mt4' }, [line]));
        });
      });

      var buttons = el('div', { class: 'mt4' });

      // Turn In: enabled only when all steps are satisfied AND the player is at the giver's
      // area; otherwise a "Return to <npc> in <area>" hint is shown once the steps are done.
      var ready = Game.Quests.canTurnIn(quest.id);
      var atGiver = c.currentLocation === quest.giver.areaId;
      var classChoices = (quest.rewards && quest.rewards.classChoice) || null;
      // NEW sentinel (v1.1 revision): trials_of_eldor's classChoice is the string 'advanced'
      // rather than a fixed array — resolve it here via Game.Classes.advancedOptionsFor(c) so the
      // Journal renders exactly the 2 options matching whichever base class the hero obtained
      // (js/core/quests.js turnIn() resolves the same sentinel server-side for validation).
      if (classChoices === 'advanced') {
        classChoices = Game.Classes ? Game.Classes.advancedOptionsFor(c) : [];
      } else if (classChoices === 'tier3') {
        // NEW sentinel (v1.2 Phase 2): masters_calling's classChoice is the string 'tier3' —
        // resolve via Game.Classes.thirdTierOptionsFor(c), mirroring 'advanced' above.
        classChoices = Game.Classes ? Game.Classes.thirdTierOptionsFor(c) : [];
      }
      var itemChoices = (quest.rewards && quest.rewards.itemChoice) || null;
      if (ready && atGiver && itemChoices) {
        // invented: docs/SPEC-ARKAN-STORYLINE.md — one block per item; the Take button turns the quest in.
        buttons.appendChild(el('div', { class: 'smallfont mb4' }, ['Choose your reward:']));
        itemChoices.forEach(function (itemId) {
          var item = Game.Inventory.getItem(itemId);
          var name = item ? item.name : itemId;
          var openInfo = function () { if (item) Game.Infobox.open(item, c); };
          buttons.appendChild(el('div', { class: 'stat-row item-row' }, [
            Game.UI.icon(itemId, 48),
            el('span', { class: 'item-name', ondblclick: openInfo }, [name]),
            el('span', { class: 'item-actions' }, [
              itemButton('Info', openInfo),
              itemButton('Take ' + name, function () { turnInQuest(quest, itemId); }, { 'data-tip': 'turn-in' })
            ])
          ]));
        });
      } else if (ready && atGiver && classChoices && classChoices.length) {
        // "The First Calling" (archived TRIO, homepage_2006.md) offers 3 buttons; "The Trials of
        // Ascension" (archived NAMES, homepage_2006.md "Tier 4 Update") offers the 2 resolved
        // advanced options. Either way: buttons instead of one Turn In button; the choice is
        // permanent (quest goes 'completed' immediately, same as any other turn-in — no
        // re-choice is possible).
        buttons.appendChild(el('div', { class: 'smallfont mb4' }, ['Choose your class — this choice is permanent:']));
        classChoices.forEach(function (classId) {
          var classDef = Game.Classes.getClass(classId);
          buttons.appendChild(el('button', {
            class: 'button',
            style: 'margin-right:4px;',
            'data-tip': 'turn-in',
            onclick: function () {
              if (!window.confirm('This choice is permanent. ' + (classDef ? classDef.name : classId) + ' will join your Hero Tree for good.')) return;
              turnInQuest(quest, classId);
            }
          }, [classDef ? classDef.name : classId]));
        });
      } else if (ready && atGiver) {
        buttons.appendChild(el('button', {
          class: 'button',
          'data-tip': 'turn-in',
          onclick: function () {
            turnInQuest(quest);
          }
        }, ['Turn In']));
      } else if (ready) {
        buttons.appendChild(el('span', { class: 'tinyfont' }, [
          'Return to ' + quest.giver.npc + ' in ' + (giverArea ? giverArea.name : quest.giver.areaId) + ' to turn in.'
        ]));
        buttons.appendChild(el('span', {}, [' ']));
      }

      // Cancel via the Journal (archived). The Standing Stones cancel confirm carries the
      // archived reset warning (Recent_Updates.md 2007-05-09); other quests get a plain confirm.
      var hasTouchStep = quest.steps.some(function (s) { return s.kind === 'touch'; });
      buttons.appendChild(el('button', {
        class: 'button',
        onclick: function () {
          var warning = 'Cancel "' + quest.name + '"? All progress will be lost.';
          if (hasTouchStep) {
            warning = 'Cancel "' + quest.name + '"? All progress will be lost — including every ' +
              'stone you have touched. If you start it a second time, the stones reset.';
          }
          if (!window.confirm(warning)) return;
          var res = Game.Quests.cancel(quest.id);
          if (!res.ok) notify(res.message);
          refreshJournalScreen();
        }
      }, ['Cancel']));

      wrap.appendChild(buttons);
      body.appendChild(wrap);
      if (idx < active.length - 1) body.appendChild(el('div', { class: 'tcat2 mt8' }, ['']));
    });
  }

  function renderJournalCompleted(body, c) {
    var completed = questsByStatus(c, 'completed');
    if (!completed.length) {
      body.appendChild(el('div', { class: 'smallfont' }, ['No completed quests yet.']));
      return;
    }
    completed.forEach(function (quest, idx) {
      var wrap = el('div', { class: 'mt8' });
      wrap.appendChild(el('div', {}, [el('b', {}, [quest.name])]));
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, [Game.Quests.textFor(quest, c, 'completionText')]));
      body.appendChild(wrap);
      if (idx < completed.length - 1) body.appendChild(el('div', { class: 'tcat2 mt8' }, ['']));
    });
  }

  function renderJournalStory(body) {
    var c = Game.state.character;
    // invented: docs/SPEC-ARKAN-STORYLINE.md — a chapter with requiresQuest appears once that quest is completed.
    var chapters = (Game.Data.story || []).filter(function (chapter) {
      var e = chapter.requiresQuest && c.quests[chapter.requiresQuest];
      return !chapter.requiresQuest || !!(e && e.status === 'completed');
    });
    var open = null;
    for (var i = 0; i < chapters.length; i++) {
      if (chapters[i].id === journalStoryChapter) open = chapters[i];
    }

    if (open) {
      body.appendChild(el('div', {}, [el('b', {}, [open.title])]));
      // Paragraph breaks are stored as \n\n in js/data/story.js.
      open.text.split('\n\n').forEach(function (para) {
        body.appendChild(el('div', { class: 'smallfont mt8' }, [para]));
      });
      body.appendChild(el('div', { class: 'mt8' }, [
        el('button', {
          class: 'button',
          onclick: function () { journalStoryChapter = null; refreshJournalScreen(); }
        }, ['Back to chapters'])
      ]));
      return;
    }

    body.appendChild(el('div', { class: 'smallfont' }, ['The story so far, as the chroniclers of Van Arius tell it.']));
    chapters.forEach(function (chapter, idx) {
      body.appendChild(el('div', { class: 'stat-row alt' + (idx % 2) }, [
        el('span', { class: 'stat-name' }, [chapter.title]),
        el('button', {
          class: 'button',
          onclick: function () { journalStoryChapter = chapter.id; refreshJournalScreen(); }
        }, ['Read'])
      ]));
    });
  }

  // ---------- Battle screen (Phase 3; DESIGN.md §4, New_Player_Guide.md "Battling") ----------

  // ---------- Colosseum (docs/SPEC-ENDGAME-LOOP.md sections 3-7) ----------

  var ARENA_SUPPLY_PRESELECT = 6; // per kind
  var ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

  // What the player picked at the gate; reset when the character changes. Never saved.
  var arenaChoice = emptyArenaChoice(null);

  // `deeds`: Codex entries earned by opening the panel, named at its top until a run starts.
  function emptyArenaChoice(c) {
    return { hero: c, tier: null, supplies: null, trials: [], deeds: [] };
  }

  function arenaChoiceFor(c) {
    if (arenaChoice.hero !== c) arenaChoice = emptyArenaChoice(c);
    return arenaChoice;
  }

  function plural(n, word) {
    return n + ' ' + word + (n === 1 ? '' : 's');
  }

  function supplyStacks(c) {
    return stackItems(c.inventory.filter(function (id) {
      var item = Game.Inventory.getItem(id);
      return item && item.combatUsable;
    }));
  }

  function defaultSupplies(stacks, limit) {
    var chosen = {};
    var total = 0;
    ['heal', 'energyRestore'].forEach(function (field) {
      var room = Math.min(ARENA_SUPPLY_PRESELECT, Math.floor(limit / 2));
      stacks.filter(function (s) { return s.item[field]; })
        .sort(function (a, b) { return b.item[field] - a.item[field]; })
        .forEach(function (s) {
          var n = Math.min(room, s.count - (chosen[s.id] || 0), limit - total);
          if (n <= 0) return;
          chosen[s.id] = (chosen[s.id] || 0) + n;
          room -= n;
          total += n;
        });
    });
    return chosen;
  }

  // The choice, never more than is carried or than a run allows.
  function clampSupplies(stacks, wanted, limit) {
    var chosen = {};
    var total = 0;
    stacks.forEach(function (s) {
      var n = Math.min(wanted[s.id] || 0, s.count, limit - total);
      if (n > 0) { chosen[s.id] = n; total += n; }
    });
    return { chosen: chosen, total: total };
  }

  function stepper(label, value, canDown, canUp, onStep) {
    return el('span', { class: 'arena-stepper' }, [
      el('button', { class: 'button', 'aria-label': 'Less ' + label, disabled: canDown ? null : 'disabled', onclick: function () { onStep(-1); } }, ['−']),
      el('span', { class: 'arena-count' }, [value]),
      el('button', { class: 'button', 'aria-label': 'More ' + label, disabled: canUp ? null : 'disabled', onclick: function () { onStep(1); } }, ['+'])
    ]);
  }

  function renderColosseumPanel(body, c) {
    if (!Game.Arena) return;
    var wrap = el('div', { class: 'arena-panel' });
    body.appendChild(wrap);

    var access = Game.Arena.access(c);
    if (!access.ok) {
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, [
        'The Colosseum is an arena for the mightiest heroes: five fights in a row against ever stronger opponents.'
      ]));
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, [access.message]));
      return;
    }

    // Opening the panel posts Bounties and pays deeds already done (spec sections 5.2, 5.3).
    var choice = arenaChoiceFor(c);
    var changed = Game.Bounties ? Game.Bounties.fill(c) : false;
    var deeds = Game.Codex ? Game.Codex.check(c) : [];
    choice.deeds = choice.deeds.concat(deeds);
    if (changed || deeds.length) Game.persist();
    if (choice.deeds.length) {
      wrap.appendChild(el('div', { class: 'smallfont mt4 arena-news' }, [
        'New in your Codex: ' + choice.deeds.map(function (d) { return d.name + ' (+' + d.honor + ' Honor)'; }).join(', ')
      ]));
    }

    var next = Game.Arena.nextRank(c);
    wrap.appendChild(el('div', { class: 'arena-summary' }, [
      el('b', {}, [Game.Arena.title(c) || 'No title yet']),
      el('span', {}, ['Honor: ' + c.honor + (next ? ' (' + next.title + ' at ' + next.honor + ')' : '')]),
      el('span', {}, ['Highest tier cleared: ' + (c.ascensionHigh || 'none')]),
      el('span', {}, ['Relic Shards: ' + c.relicShards])
    ]));

    renderArenaEntry(wrap, c);
    renderBounties(wrap, c);
    renderRelics(wrap, c);
    renderCodex(wrap, c);
  }

  function renderTrials(wrap, choice) {
    wrap.appendChild(el('div', { class: 'itemlist-group' }, ['Trials']));
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, [
      'Each Trial adds ' + Math.round(BALANCE.TRIAL_HONOR_BONUS * 100) + '% Honor to a clear. Choose up to ' +
      BALANCE.TRIAL_LIMIT + '.'
    ]));
    (Game.Data.trials || []).forEach(function (trial, idx) {
      var on = choice.trials.indexOf(trial.id) !== -1;
      wrap.appendChild(el('div', { class: 'stat-row item-row arena-trial alt' + (idx % 2) }, [
        el('span', { class: 'item-name' }, [
          el('span', {}, [trial.name]),
          el('span', { class: 'tinyfont arena-effect' }, [trial.desc])
        ]),
        el('span', { class: 'item-actions' }, [
          itemButton(on ? 'Remove' : 'Choose', function () {
            if (on) choice.trials.splice(choice.trials.indexOf(trial.id), 1);
            else choice.trials.push(trial.id);
            refreshTownScreen();
          }, {
            'aria-pressed': on ? 'true' : 'false',
            disabled: !on && choice.trials.length >= BALANCE.TRIAL_LIMIT ? 'disabled' : null
          })
        ])
      ]));
    });
  }

  // What a run under these Trials plays by.
  function arenaRules(c, trials) {
    var recovery = Game.Arena.recoveryFraction(c);
    var hp = Math.round(recovery * Game.Arena.trialValue(trials, 'healing', 1) * 100);
    var energy = Math.round(recovery * 100);
    return [
      'Five fights in a row.',
      hp === energy ? 'You recover ' + hp + '% of your HP and Energy between fights.'
        : 'You recover ' + hp + '% of your HP and ' + energy + '% of your Energy between fights.',
      'You can use only the supplies you choose here, at most ' + Game.Arena.supplyLimit(trials) + '.',
      'No changing equipment or techniques until the run is over.',
      'If you summon companions: each new one in a run costs ' + BALANCE.ARENA_REBIND_COST_STEP + ' more Energy than the last.',
      'From round ' + (Game.Arena.trialValue(trials, 'patience', BALANCE.ARENA_PATIENCE_ROUNDS) + 1) +
        ' of a fight, opponents hit harder every round.',
      'Losing or escaping costs you only the run.'
    ];
  }

  function renderBounties(wrap, c) {
    if (!Game.Bounties) return;
    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Bounties']));
    if (!c.bounties.canSwap) {
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, ['Clear a run to swap again.']));
    }
    c.bounties.active.forEach(function (entry, idx) {
      var def = Game.Bounties.getBounty(entry.id);
      wrap.appendChild(el('div', { class: 'stat-row item-row arena-bounty alt' + (idx % 2) }, [
        el('span', { class: 'item-name' }, [
          el('span', {}, [def.name]),
          el('span', { class: 'tinyfont arena-effect' }, ['Clear tier ' + entry.tier + ' or higher ' + def.text + '.'])
        ]),
        el('span', { class: 'tinyfont' }, ['+' + Game.Bounties.reward(entry) + ' Honor']),
        el('span', { class: 'item-actions' }, [
          itemButton('Swap', function () {
            if (!window.confirm('Swap the Bounty ' + def.name + ' for a new one? After this you must clear a run to swap again.')) return;
            var res = Game.Bounties.swap(idx);
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }, c.bounties.canSwap ? {} : { disabled: 'disabled', title: 'Clear a run to swap again.' })
        ])
      ]));
    });
  }

  function renderCodex(wrap, c) {
    if (!Game.Codex) return;
    var all = Game.Data.codex || [];
    function earned(list) {
      return list.filter(function (d) { return Game.Codex.has(c, d.id); }).length;
    }
    var groups = [];
    all.forEach(function (d) { if (groups.indexOf(d.group) === -1) groups.push(d.group); });
    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Codex']));
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, [earned(all) + ' of ' + all.length + ' deeds']));
    groups.forEach(function (group) {
      var deeds = all.filter(function (d) { return d.group === group; });
      var box = el('details', { class: 'arena-codex-group' }, [
        el('summary', {}, [group + ': ' + earned(deeds) + ' of ' + deeds.length])
      ]);
      deeds.forEach(function (d, idx) {
        var done = Game.Codex.has(c, d.id);
        var progress = done ? null : Game.Codex.progress(c, d);
        box.appendChild(el('div', { class: 'stat-row item-row arena-codex alt' + (idx % 2) }, [
          el('span', { class: 'item-name' }, [
            el('span', {}, [(done ? '✓ ' : '') + d.name]),
            el('span', { class: 'tinyfont arena-effect' }, [d.text])
          ]),
          el('span', { class: 'tinyfont' }, [done ? 'earned' :
            '+' + d.honor + ' Honor' + (progress ? ', ' + progress.have + ' of ' + progress.need : '')])
        ]));
      });
      wrap.appendChild(box);
    });
  }

  function renderArenaEntry(wrap, c) {
    var choice = arenaChoiceFor(c);
    var highest = Game.Arena.highestOpenTier(c);
    var tier = Math.max(1, Math.min(choice.tier || highest, highest));

    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Enter']));
    wrap.appendChild(el('div', { class: 'stat-row' }, [
      stepper('tier', 'Tier ' + tier, tier > 1, tier < highest, function (d) {
        choice.tier = tier + d;
        refreshTownScreen();
      })
    ]));
    var bonus = Math.round((Game.Arena.tierMult(tier) - 1) * 100);
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, [
      bonus > 0 ? 'Opponents have +' + bonus + '% health and damage.' : 'Opponents are at their normal strength.'
    ]));
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, [
      'Win all five fights: ' + Game.Arena.clearHonor(tier, choice.trials) + ' Honor and ' +
      plural(BALANCE.RELIC_SHARDS_PER_CLEAR * tier, 'Relic Shard') + '.'
    ]));

    renderTrials(wrap, choice);

    var limit = Game.Arena.supplyLimit(choice.trials);
    var stacks = supplyStacks(c);
    var picked = clampSupplies(stacks, choice.supplies || defaultSupplies(stacks, limit), limit);
    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Supplies']));
    wrap.appendChild(el('div', { class: 'smallfont mt4 arena-chosen' }, [
      picked.total + ' of ' + limit + ' chosen'
    ]));
    if (!stacks.length) {
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, ['You carry nothing that can be used in a fight.']));
    }
    stacks.forEach(function (stack, idx) {
      var n = picked.chosen[stack.id] || 0;
      var item = stack.item;
      var does = [];
      if (item.heal) does.push('+' + item.heal + ' HP');
      if (item.energyRestore) does.push('+' + item.energyRestore + ' Energy');
      wrap.appendChild(itemRow(stack, idx, '', does.join(', '), [
        stepper(item.name, String(n), n > 0, n < stack.count && picked.total < limit, function (d) {
          picked.chosen[stack.id] = n + d;
          choice.supplies = picked.chosen;
          refreshTownScreen();
        })
      ]));
    });

    wrap.appendChild(el('ul', { class: 'arena-rules smallfont' },
      arenaRules(c, choice.trials).map(function (rule) { return el('li', {}, [rule]); })));

    if (c.hitPoints < c.hitPointsMax || c.energy < c.energyMax) {
      wrap.appendChild(el('div', { class: 'smallfont req-bad arena-warning' }, [
        'Your HP or Energy is not full. Rest at the Inn first.'
      ]));
    }
    wrap.appendChild(el('button', {
      class: 'button mt8 arena-enter',
      onclick: function () {
        var res = Game.Arena.start(tier, picked.chosen, choice.trials.slice());
        if (!res.ok) { notify(res.message); refreshTownScreen(); return; }
        choice.deeds = [];
        returnToColosseum();
        Game.persist();
        navigate('battle');
        scrollToTop();
      }
    }, ['Enter the Colosseum']));
  }

  // The Colosseum's buttons sit far down a phone screen; the next view starts at its top.
  function scrollToTop() {
    if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo(0, 0);
  }

  // " (380 Energy)" during a run, where every new Bind costs more; '' elsewhere.
  function rebindCostText(run, c) {
    if (!run) return '';
    var bind = c.techs.map(getTechById).filter(function (t) { return t && t.summonKind; })[0];
    return bind ? ' (' + Game.Battle.effectiveTechEnergyCost(c, bind) + ' Energy)' : '';
  }

  function returnToColosseum() {
    battleReturnScreen = 'town';
    townOpenFacility = 'colosseum';
    battlePanel = null;
  }

  function renderRelics(wrap, c) {
    var relics = Game.Relics;
    if (!relics) return;
    var text = Game.UI.relicEffectText;
    var slots = c.relics.slots;

    function apply(res) {
      if (!res.ok || (res.codex && res.codex.length)) notify(res.message);
      Game.persist();
      refreshTownScreen();
    }

    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Relics']));
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, ['Relics only work in the Colosseum.']));
    wrap.appendChild(el('div', { class: 'itemlist-group' }, ['Worn']));

    for (var i = 0; i < BALANCE.RELIC_SLOTS; i++) {
      (function (slot) {
        var relic = slots[slot] ? relics.getRelic(slots[slot]) : null;
        var row = el('div', { class: 'stat-row item-row arena-slot alt' + (slot % 2) });
        if (relic) {
          var rank = relics.rankOf(c, relic.id);
          row.appendChild(Game.UI.icon(relic.id, 48));
          row.appendChild(el('span', { class: 'item-name' }, [relic.name + ' ' + ROMAN[rank]]));
          row.appendChild(el('span', { class: 'tinyfont' }, [text(relic, rank)]));
          row.appendChild(el('span', { class: 'item-actions' }, [
            itemButton('Take Off', function () { apply(relics.wear(slot, null)); })
          ]));
        } else {
          row.appendChild(el('span', { class: 'item-name' }, ['Slot ' + (slot + 1) + ': empty']));
        }
        wrap.appendChild(row);
      })(i);
    }

    wrap.appendChild(el('div', { class: 'itemlist-group' }, ['All Relics']));
    Game.Data.relics.forEach(function (relic, idx) {
      var rank = relics.rankOf(c, relic.id);
      var cost = relics.nextCost(c, relic.id);
      var short = cost === null ? 0 : cost - c.relicShards;
      var verb = rank ? 'Improve' : 'Forge';
      var info = el('span', { class: 'item-name' }, [
        el('span', {}, [relic.name + ' — ' + (rank ? 'rank ' + ROMAN[rank] : 'Not forged')]),
        rank ? el('span', { class: 'tinyfont arena-effect' }, ['Now: ' + text(relic, rank)]) : null,
        cost !== null ? el('span', { class: 'tinyfont arena-effect' }, ['At rank ' + ROMAN[rank + 1] + ': ' + text(relic, rank + 1)]) : null
      ]);
      var actions = [];
      if (cost !== null) {
        if (short > 0) actions.push(el('span', { class: 'tinyfont req-bad' }, ['Need ' + plural(short, 'more Shard')]));
        actions.push(itemButton(verb + ' (' + plural(cost, 'Shard') + ')', function () {
          if (!window.confirm(verb + ' ' + relic.name + ' for ' + plural(cost, 'Relic Shard') + '?')) return;
          apply(relics.forge(relic.id));
        }, { disabled: short > 0 ? 'disabled' : null }));
      }
      if (rank && slots.indexOf(relic.id) === -1) {
        var free = slots.indexOf(null);
        if (free !== -1) {
          actions.push(itemButton('Wear', function () { apply(relics.wear(free, relic.id)); }));
        } else {
          slots.forEach(function (otherId, slot) {
            actions.push(itemButton('Wear instead of ' + relics.getRelic(otherId).name, function () {
              apply(relics.wear(slot, relic.id));
            }));
          });
        }
      }
      wrap.appendChild(el('div', { class: 'stat-row item-row arena-relic alt' + (idx % 2) }, [
        Game.UI.icon(relic.id, 48),
        info,
        el('span', { class: 'item-actions' }, actions)
      ]));
    });
  }

  // Replaces the normal outcome panel in a run: between fights, or the result.
  function renderArenaOutcome(outcome, battle, run) {
    function line(text, cls) {
      outcome.appendChild(el('div', { class: cls || 'smallfont mt4' }, [text]));
    }
    function button(label, onclick) {
      return el('button', { class: 'button', onclick: onclick }, [label]);
    }
    var finished = run.phase !== 'active';
    var result = run.result;

    var heading = !finished ? 'Fight won!' :
      (run.phase === 'cleared' ? 'Tier ' + run.tier + ' cleared!' : 'Your run is over');
    outcome.appendChild(el('div', {}, [el('b', {}, [heading])]));

    var r = battle.rewards;
    if (battle.phase === 'won' && r) {
      line('Class XP: ' + r.classXp + ', +' + r.ap + ' AP');
      var skills = Object.keys(r.skillXp || {});
      if (skills.length) {
        line('Skill XP: ' + skills.map(function (n) { return n + ' +' + r.skillXp[n]; }).join(', '), 'tinyfont mt4');
      }
    }

    if (!finished) {
      var rec = battle.arenaRecovery;
      if (rec) line('You recover ' + rec.hp + ' HP and ' + rec.energy + ' Energy.');
      var nextDef = Game.Battle.getMonsterDef(Game.Arena.opponents(run)[run.fightsWon]);
      if (nextDef) line('Next: ' + nextDef.name);
      var pay = BALANCE.HONOR_PER_FIGHT_LOST_RUN * run.tier * run.fightsWon;
      outcome.appendChild(el('div', { class: 'btn-row mt8' }, [
        button('Next Fight', function () {
          var res = Game.Arena.nextFight();
          if (!res.ok) notify(res.message);
          battlePanel = null;
          Game.persist();
          refreshBattleScreen();
          scrollToTop();
        }),
        button('Leave with ' + pay + ' Honor', function () {
          if (!window.confirm('Leave the Colosseum now with ' + pay + ' Honor? The run ends here.')) return;
          var res = Game.Arena.leave();
          if (!res.ok) notify(res.message);
          Game.persist();
          refreshBattleScreen();
        })
      ]));
      return;
    }

    if (result) {
      line('Fights won: ' + result.fightsWon + ' of ' + Game.Arena.opponents(run).length);
      line('Honor: +' + result.honor + ', Relic Shards: +' + result.relicShards);
      (result.bounties || []).forEach(function (b) {
        line('Bounty complete: ' + b.name + ', +' + b.honor + ' Honor');
      });
      (result.codex || []).forEach(function (d) {
        line('New in your Codex: ' + d.name + ', +' + d.honor + ' Honor');
      });
      if (result.newBest) line('New personal best!');
      if (result.newTitle) line('New title: ' + result.newTitle);
    }
    if (run.phase === 'lost' || run.phase === 'fled') line('Nothing else was lost.');
    outcome.appendChild(el('div', { class: 'btn-row mt8' }, [
      button('Back to the Colosseum', function () {
        returnToColosseum();
        Game.Arena.close();
        Game.persist();
        navigate('town');
        scrollToTop();
      })
    ]));
  }

  var battleReturnScreen = 'explore'; // where 'Continue' goes after the battle ends
  var battleActiveSet = 0; // which tech set tab is shown in battle
  var battlePanel = null; // open list in battle: 'items', 'oils', or over a scene also 'techs' and 'log'
  var battleShown = { battle: null, from: 0, to: 0, up: 0 }; // log lines of the newest round, and how far the player scrolled up

  function refreshBattleScreen() {
    renderBattle(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  function battleBar(label, cls, value, max, text) {
    var pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
    return el('div', { class: 'statbar-row' }, [
      el('span', { class: 'statbar-label' }, [label]),
      el('span', { class: 'statbar-track' }, [
        el('span', { class: 'statbar-fill ' + cls, style: 'width:' + pct + '%; display:block; height:100%;' }),
        el('span', { class: 'statbar-text' }, [text || (value + ' / ' + max)])
      ])
    ]);
  }

  // ---------- In-combat action info (v1.4 UX transparency pass, user-directed 2026-07-12) ----------
  // A VISIBLE, tappable "ⓘ" affordance next to every battle action (Attack/Defend/Limit Break
  // buttons, each filled tech slot, each item-use row) — clicking it opens an info window instead
  // of performing the action. Tech slots use Game.Infobox.openTech and item rows use
  // Game.Infobox.open directly (existing windows); Attack/Defend/Limit Break have no existing
  // per-action window, so this small helper reuses Game.Infobox.openPanel (same overlay plumbing,
  // zero new overlay code) to build one on the fly.
  function actionInfoGlyph(onOpen, title) {
    return el('span', {
      class: 'info-btn',
      title: title || 'Info',
      onclick: function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        onOpen();
      }
    }, ['ⓘ']);
  }

  function actionInfoRow(label, value) {
    return el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, [label]),
      el('span', {}, [value])
    ]);
  }

  function openActionInfo(title, lines) {
    Game.Infobox.openPanel(title, function (body) {
      lines.forEach(function (line) {
        if (typeof line === 'string') {
          body.appendChild(el('div', { class: 'smallfont mt4' }, [line]));
        } else {
          body.appendChild(actionInfoRow(line[0], line[1]));
        }
      });
    });
  }

  function damageRangeText(base) {
    var lo = Math.round(base * (1 - BALANCE.DAMAGE_VARIANCE));
    var hi = Math.round(base * (1 + BALANCE.DAMAGE_VARIANCE));
    return lo + '–' + hi + ' (before enemy defenses)';
  }

  function openAttackInfo(c, battle) {
    var lines = [
      'Strike the enemy with your equipped weapon.',
      ['Energy Cost', String(BALANCE.ATTACK_ENERGY_COST)],
      ['Scales with', "your weapon's Damage"],
      ['Damage', damageRangeText(Game.Character.getDamage(c))]
    ];
    var coat = coatText(battle);
    if (coat) lines.push(['Weapon coat', coat]);
    openActionInfo('Attack', lines);
  }

  // ---------- Oils and weather (docs/SPEC-OILS-WEATHER.md section 7) ----------

  function coatEffectText(battle, oilId) {
    var v = Game.Elements.coatEffect(battle, oilId);
    if (!v) return 'no effect';
    return (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + '%';
  }

  function coatText(battle) {
    if (!Game.Elements || !battle || !battle.coat) return '';
    var item = Game.Inventory.getItem(battle.coat);
    return item ? item.name + ' ' + coatEffectText(battle, battle.coat) : '';
  }

  function oilList(battle, c) {
    var list = el('div', { class: 'mt4 oil-list' });
    // The most useful here comes first.
    Game.Elements.oils(c).sort(function (a, b) {
      return Game.Elements.coatEffect(battle, b.id) - Game.Elements.coatEffect(battle, a.id);
    }).forEach(function (oil) {
      var on = battle.coat === oil.id;
      var check = Game.Elements.canCoat(battle, oil.id);
      var meta = [oil.coatings + (oil.coatings === 1 ? ' coating' : ' coatings'), coatEffectText(battle, oil.id)];
      if (c.level < oil.item.levelReq) meta.push('needs Level ' + oil.item.levelReq);
      if (on) meta.push('on your weapon');
      list.appendChild(el('div', { class: 'stat-row oil-row' }, [
        Game.UI.icon(oil.id, 32),
        el('span', { class: 'oil-text' }, [
          el('span', {}, [oil.item.name]),
          el('span', { class: 'tinyfont oil-meta' }, [meta.join(' · ')])
        ]),
        actionInfoGlyph(function () { Game.Infobox.open(oil.item, c); }, 'About ' + oil.item.name),
        el('span', { class: 'oil-buttons' }, [
          el('button', {
            class: 'button oil-coat',
            title: check.ok ? 'Coat your weapon with ' + oil.item.name : check.message,
            disabled: check.ok ? null : 'disabled',
            onclick: function () {
              var res = Game.Elements.coat(battle, oil.id);
              if (!res.ok) notify(res.message);
              Game.persist();
              battlePanel = null;
              refreshBattleScreen();
            }
          }, ['Coat']),
          el('button', {
            class: 'button oil-auto' + (oil.auto ? ' active' : ''),
            'aria-pressed': oil.auto ? 'true' : 'false',
            title: 'Coat with this oil by itself when a fight starts against a monster that is weak to it',
            onclick: function () {
              Game.Elements.setAuto(c, oil.id, !oil.auto);
              Game.persist();
              refreshBattleScreen();
            }
          }, ['Automatic'])
        ])
      ]));
    });
    return list;
  }

  function hasWeatherSign(battle) {
    return !!(Game.Elements && battle.env && Object.keys(battle.env.mods).length);
  }

  function openWeatherInfo(battle) {
    var env = battle.env;
    var lines = [
      'Weather and the place itself make some elements stronger and others weaker, for you, your companion and the monster.',
      ['Weather', env.name],
      ['Home element', env.home.up + ' stronger, ' + env.home.down + ' weaker'],
      ['In this fight', Game.Elements.modText(env.mods)]
    ];
    if (Game.Battle.isOverwhelmed(battle)) lines.push('This monster overwhelms you, so nothing here raises your damage.');
    openActionInfo(env.name, lines);
  }

  function weatherSign(battle) {
    if (!hasWeatherSign(battle)) return null;
    return el('button', {
      class: 'battle-weather',
      title: 'About the weather here',
      onclick: function () { openWeatherInfo(battle); }
    }, [battle.env.name + ' ⓘ']);
  }

  function openDefendInfo() {
    openActionInfo('Defend', [
      'Brace — halves the next incoming hit.',
      ['Energy Cost', String(BALANCE.DEFEND_ENERGY_COST)]
    ]);
  }

  // Limit Break flavor text — Game.Battle.getLimitBreak(c) only returns {id, name} (no effect
  // string), so the short mechanical description is mirrored here from js/core/battle.js
  // limitBreak()'s own comments/flavor riders (LIMIT_BREAKS/LIMIT_BREAK_BY_BASE_CLASS).
  var LIMIT_BREAK_EFFECT = {
    rage: 'A devastating weapon strike that also hardens your guard (bonus Armor for a few turns).',
    dragon_kick: "A devastating weapon strike that cripples the enemy's footing (its Dodge falters for the rest of the fight).",
    hurricane_blow: "A devastating weapon strike that always connects (bypasses the enemy's Dodge)."
  };

  function openLimitBreakInfo(c, lb) {
    var base = Game.Character.getDamage(c) * BALANCE.LB_DAMAGE_MULT;
    openActionInfo(lb.name, [
      LIMIT_BREAK_EFFECT[lb.id] || 'A devastating class-line special attack.',
      ['Energy Cost', '0 (consumes your Fury streak; needs Fury ' + BALANCE.LB_FURY_MIN + '+)'],
      ['Scales with', "your weapon's Damage"],
      ['Damage', damageRangeText(base)]
    ]);
  }

  // ---- Loot that does not fit (REVIEW-2026-07-11.md UX #3) [invented]: the backpack is locked
  // out during a battle, so the victory panel says up front what is too heavy and lets the player
  // drop items to make room. Weights are checked in Game.Battle.claimLoot's order.
  function lootRoom(battle, c) {
    var free = Game.Inventory.carryCapacity(c) - Game.Inventory.currentWeight(c);
    var bag = 0;
    c.inventory.forEach(function (id) {
      var it = Game.Inventory.getItem(id);
      if (it) bag += it.weight;
    });
    var plan = { free: free, items: [], tooHeavy: [], noRoomForAll: [], fitsNow: [], weight: 0, need: 0 };
    var room = free + bag; // the most that dropping everything could ever free
    var emptyRoom = room;
    var left = free;
    [battle.pendingLoot, battle.pendingStolenLoot].forEach(function (id) {
      var item = id ? Game.Inventory.getItem(id) : null;
      if (!item) return;
      if (item.weight <= left) { plan.fitsNow.push(item); left -= item.weight; }
      if (item.weight > emptyRoom) { plan.tooHeavy.push(item); return; }
      if (item.weight > room) { plan.noRoomForAll.push(item); return; }
      room -= item.weight;
      plan.items.push(item);
      plan.weight += item.weight;
    });
    plan.need = Math.max(0, plan.weight - free);
    return plan;
  }

  // Writes the weight lines into `outcome` and returns the drop list (or null). The caller puts the
  // list under Continue, so a long backpack does not push that button out of reach.
  function renderLootRoom(outcome, battle, c) {
    var plan = lootRoom(battle, c);
    if (!plan.need && !plan.tooHeavy.length && !plan.noRoomForAll.length) {
      battle.lootMessage = null; // an earlier "too heavy" no longer applies
      return null;
    }
    function line(text, bad) {
      outcome.appendChild(el('div', { class: 'tinyfont mt4' + (bad ? ' req-bad' : '') }, [text]));
    }
    if (battle.lootMessage) line(battle.lootMessage, true);
    plan.tooHeavy.forEach(function (item) {
      line(item.name + ' weighs ' + item.weight + ' — more than you can carry, even with an empty backpack. ' +
        'Continue leaves it behind.', true);
    });
    plan.noRoomForAll.forEach(function (item) {
      line('There is no room for ' + item.name + ' as well, even with an empty backpack.', true);
    });
    if (!plan.need) return null;

    plan.items.forEach(function (item) {
      line(item.name + ' weighs ' + item.weight + ' — you have ' + Math.max(0, plan.free) + ' free capacity.');
    });
    line('Drop at least ' + plan.need + ' weight to carry ' + (plan.items.length > 1 ? 'it all.' : 'it.'), true);
    if (plan.fitsNow.length) {
      line('Loot now takes only ' + plan.fitsNow.map(function (it) { return Game.Battle.withThe(it.name, true); }).join(' and ') + '.');
    }

    var list = el('div', { class: 'mt8' }, [el('div', { class: 'tcat2' }, ['Make room'])]);
    var stacks = sortStacks(stackItems(c.inventory), 'weight').filter(function (st) { return st.item.weight > 0; });
    stacks.forEach(function (stack, idx) {
      // Weight sits beside Drop so both stay together in the narrow outcome column.
      list.appendChild(itemRow(stack, idx, '', null, [
        el('span', { class: 'tinyfont' }, ['wt ' + stack.item.weight + (stack.count > 1 ? ' each' : '')]),
        itemButton('Drop', function () {
          if (confirmDiscardOne(c, stack.id)) refreshBattleScreen();
        })
      ]));
    });
    return list;
  }

  // ---------- Drawn battle scene (docs/SPEC-BATTLE-SCENE.md) ----------

  function monsterTag(m) {
    if (m.boss) return ' [BOSS]';
    if (!m.champion) return '';
    return ' [CHAMPION' + (m.affix ? ' - ' + m.affix.charAt(0).toUpperCase() + m.affix.slice(1) : '') + ']';
  }

  // Class on #app that lets css/theme.css put the page header bars away on phones.
  function setSceneMode(on) {
    var app = document.getElementById('app');
    if (!app) return;
    var names = (app.className || '').split(' ').filter(function (n) { return n && n !== 'battle-scene'; });
    if (on) names.push('battle-scene');
    app.className = names.join(' ');
  }

  // Element, weaknesses and resistances as [label, value] rows, from the monster's own values.
  function monsterElementRows(m) {
    var traits = Game.Battle.elementTraits(m);
    if (!m.element && !traits.weak.length && !traits.resists.length) return [['Element', 'None']];
    return [
      ['Element', m.element || 'None'],
      ['Weak to', traits.weak.join(', ') || 'Nothing'],
      ['Resists', traits.resists.join(', ') || 'Nothing']
    ];
  }

  function openMonsterInfo(m) {
    var rows = monsterElementRows(m);
    openActionInfo(m.name, [m.desc].concat(rows, rows.length > 1
      ? "A technique's Grade is its element. Attacks without a Grade are not affected."
      : 'No element does more or less damage to it.'));
  }

  // The stage with its plate filled in, or null for the old layout (also if anything goes wrong).
  function battleStage(battle, c) {
    try {
      if (!Game.UI.BattleScene) return null;
      var stage = Game.UI.BattleScene.element(battle, c);
      if (!stage) return null;
      var m = battle.monster;
      stage.plateHost.innerHTML = '';
      stage.plateHost.appendChild(el('div', { class: 'bscene-panel bscene-plate' }, [
        el('div', { class: 'bscene-name' }, [
          el('div', {}, [el('b', {}, [m.name]), ' ', el('span', {}, ['Level ' + m.level + monsterTag(m)])]),
          actionInfoGlyph(function () { openMonsterInfo(m); }, 'About ' + m.name)
        ]),
        battleBar('HP', 'hp', m.hp, m.hpMax),
        battleBar('Energy', 'energy', m.energy, m.energyMax),
        arenaRoundLine(battle),
        weatherSign(battle)
      ]));
      return stage;
    } catch (e) {
      return null;
    }
  }

  // A small button that hides the browser's bars, or null where the browser can't (iPhones). Full screen
  // stays on after the fight; the phone's back gesture or the same button ends it.
  function fullScreenButton() {
    var page = document.documentElement;
    if (!document.fullscreenEnabled || !page || !page.requestFullscreen) return null;
    var button = el('button', {
      class: 'bscene-full',
      onclick: function () {
        var asked = document.fullscreenElement ? document.exitFullscreen() : page.requestFullscreen({ navigationUI: 'hide' });
        if (asked && asked.then) asked.then(label, function () { notify('Your browser does not allow full screen here.'); });
      }
    }, []);
    function label() {
      button.title = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
      button.setAttribute('aria-label', button.title);
    }
    label();
    return button;
  }

  function trialNames(ids) {
    return ids.map(function (id) { return Game.Arena.getTrial(id).name; }).join(', ');
  }

  // In the Colosseum: which round it is, and how much harder the enemy hits by now.
  function arenaRoundLine(battle) {
    if (!battle.arena || !Game.Arena || battle.phase !== 'active') return null;
    var rage = Game.Arena.impatienceAt(battle.round + 1);
    var run = Game.Arena.run();
    var trials = run ? trialNames(run.trials) : '';
    return el('div', {}, ['Round ' + (battle.round + 1) + (trials ? ' · ' + trials : '') +
      (rage > 1 ? '. The crowd has lost patience: +' + Math.round((rage - 1) * 100) + '% damage' : '')]);
  }

  // Puts each ⓘ in one cell with the button before it, so the scene's two-column grid lines up.
  function pairInfoGlyphs(nodes) {
    var cells = [];
    nodes.forEach(function (node) {
      if (node.className === 'info-btn' && cells.length) cells[cells.length - 1].appendChild(node);
      else cells.push(el('span', { class: 'bscene-cell' }, [node]));
    });
    return cells;
  }

  // The battle log over the scene. It opens at the newest lines and scrolls back to the start of the
  // fight; a tap opens it in a large window.
  function battleMessages(battle, note) {
    var count = battle.log.length;
    if (battleShown.battle !== battle) battleShown = { battle: battle, from: 0, to: count, up: 0 };
    else if (count > battleShown.to) battleShown = { battle: battle, from: battleShown.to, to: count, up: 0 };
    function lines(from, to) {
      return battle.log.slice(from, to).map(function (line) { return el('span', {}, [line]); });
    }
    var first = Math.max(battleShown.from, count - 5), newest = lines(first, count);
    if (note) newest.push(el('span', { class: 'req-bad' }, [note]));
    var box = el('div', {
      class: 'bscene-messages' + (first ? ' bscene-more' : ''),
      title: 'Scroll for earlier messages, or tap for a larger window',
      onclick: function () {
        battlePanel = battlePanel === 'log' ? null : 'log';
        refreshBattleScreen();
      }
    }, [
      first ? el('div', { class: 'bscene-earlier' }, lines(0, first)) : null,
      el('div', { 'aria-live': 'polite' }, newest)
    ]);
    box.addEventListener('scroll', function () {
      battleShown.up = box.scrollHeight - box.clientHeight - box.scrollTop;
    });
    return box;
  }

  // The box is as high as this round's lines, at least three, plus an edge of the line before them. It keeps
  // its place while a list opens or closes.
  function fitBattleMessages() {
    var box = document.querySelector && document.querySelector('.bscene-messages');
    if (!box || !box.style || !box.lastChild.offsetHeight || !window.getComputedStyle) return;
    var up = battleShown.up, css = window.getComputedStyle(box), em = parseFloat(css.fontSize);
    var pad = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
    box.style.height = box.firstChild === box.lastChild ? 'auto'
      : Math.ceil(Math.max(box.lastChild.offsetHeight, em * 3.6) + em * 0.9 + pad) + 'px';
    box.scrollTop = box.scrollHeight - box.clientHeight - up;
  }
  if (window.addEventListener) window.addEventListener('resize', fitBattleMessages);

  function battleLogWindow(logPanel) {
    var simpleBox = el('input', { type: 'checkbox' });
    simpleBox.checked = Game.UI.BattleScene.isSimple();
    simpleBox.addEventListener('change', function () { Game.UI.BattleScene.setSimple(simpleBox.checked); });
    return el('div', { class: 'bscene-panel bscene-log' }, [
      logPanel,
      el('div', { class: 'bscene-log-foot' }, [
        el('label', { class: 'bscene-simple' }, [simpleBox, 'Simple graphics']),
        el('button', { class: 'button', onclick: function () { closeBattleItems(); } }, ['Close'])
      ])
    ]);
  }

  function renderBattle(root) {
    var battle = Game.Battle.getBattle();
    root.innerHTML = '';
    setSceneMode(false);
    if (!battle) {
      // No active battle: bounce to the return screen instead of rendering a dead battlefield.
      navigate(battleReturnScreen);
      return;
    }
    var c = battle.player;
    var m = battle.monster;
    var over = battle.phase !== 'active';
    var canAct = Game.Battle.canAct(battle);

    var run = battle.arena && Game.Arena ? Game.Arena.run() : null;
    var title = 'Battle — ' + m.name + ' (Lv ' + m.level + ')';
    if (run) {
      title = 'Colosseum — Tier ' + run.tier + ', fight ' + (run.fightsWon + (battle.phase === 'won' ? 0 : 1)) +
        ' of ' + Game.Arena.opponents(run).length;
      if (run.trials.length) title += ' · ' + trialNames(run.trials);
    }
    // With a drawn scene the plate names the monster, so there is no title, and the parts are
    // built in the phone's reading order (bars, outcome and log, actions).
    var stage = battleStage(battle, c);
    if (!stage) {
      root.appendChild(el('div', { class: 'tcat' }, [title]));
      var sign = weatherSign(battle);
      if (sign) root.appendChild(sign);
    }

    var layout = el('div', { class: stage ? 'bscene-ui' : 'battle-layout' });

    // ---- Left: "Your Vitality" (archived layout, New_Player_Guide.md "Battling") ----
    var left = stage ? layout : el('div', { class: 'battle-left' });
    if (!stage) left.appendChild(el('div', { class: 'tcat2' }, ['Your Vitality']));
    var vit = el('div', { class: stage ? 'bscene-panel bscene-hero' : 'panel' });
    // Over a scene the commands are a menu and the lists open next to it; otherwise all of it is one panel.
    var controls = stage ? el('div', { class: 'bscene-panel bscene-menu' }) : vit;
    var acted = battleShown.battle === battle && battle.log.length > battleShown.to;
    var lists = stage ? el('div', { class: 'bscene-panel bscene-list' + (acted && !Game.UI.BattleScene.isStill() ? ' bscene-wait' : '') }) : vit;
    if (stage) vit.appendChild(el('div', { class: 'bscene-name' }, [el('b', {}, [c.name]), el('span', {}, ['Level ' + c.level])]));
    var full = stage && fullScreenButton();
    if (full) vit.appendChild(full);
    vit.appendChild(battleBar('HP', 'hp', c.hitPoints, c.hitPointsMax));
    vit.appendChild(battleBar('Energy', 'energy', c.energy, c.energyMax));
    var xpNeeded = Game.Character.xpNeededForNext(c);
    var xpInto = Game.Character.xpIntoCurrentLevel(c);
    // F1 balance-to-100: at BALANCE.LEVEL_CAP both are 0 — battleBar's default text ("0 / 0 XP")
    // would read as nonsense at the cap, so pass an explicit "MAX LEVEL" label instead.
    var xpBar = battleBar('XP', 'xp', xpInto, xpNeeded, c.level >= BALANCE.LEVEL_CAP ? 'MAX LEVEL' : null);
    if (!stage) vit.appendChild(xpBar);
    if (!over && coatText(battle)) vit.appendChild(el('div', { class: 'smallfont mt4 battle-coat' }, [coatText(battle)]));
    // Yellow Fear bar only when feared (archived: New_Player_Guide.md "There may be a fourth
    // (yellow) bar which tells how much Fear you have").
    var fearLv = Game.Battle.fearLevels(battle);
    if (fearLv > 0) {
      var fearText = '-' + (fearLv * 10) + '% stats' + (Game.Battle.isOverwhelmed(battle) ? ', overwhelmed' : ''); // SPEC-FEAR-OVERWHELM §1
      vit.appendChild(battleBar('Fear', 'fear', fearLv * 10, 100, fearText));
    }
    if (c.fury > 0) {
      // v1.4 P4 (G3): make the Limit Break trade-off legible right on the meter that pays for it —
      // spending a streak sacrifices this same +N% XP bonus on every future win of the streak.
      var lbHint = Game.Battle.getLimitBreak(c);
      var furyLine = 'Fury: ' + c.fury + ' (+' + c.fury + '% XP)';
      if (lbHint && !stage) { // over a scene the menu shows when it is ready
        furyLine += (c.fury >= BALANCE.LB_FURY_MIN) ? ' — ' + lbHint.name + ' ready!' : ' — ' + lbHint.name + ' at Fury ' + BALANCE.LB_FURY_MIN;
      }
      vit.appendChild(el('div', { class: 'smallfont mt4' }, [furyLine]));
    }

    // Feature B (user-directed): afflictions shown in dark red on the "Your Vitality" panel (also
    // shown on Status — see renderStatus below).
    if (Game.Character && Game.Character.hasAffliction && Game.Character.hasAffliction(c, 'haunting')) {
      vit.appendChild(el('div', { class: 'smallfont mt4 affliction-red' }, ['Haunted (magical/consumable healing halved)']));
    }

    // ---- Companion (v1.9.1, docs/SPEC-COMPANION-SYSTEM.md §7): the bound ally shares the
    // "Your Vitality" panel — it fights beside you. [invented]; guarded so a companion-less fight
    // (and the fakedom test harness, which binds none) renders nothing at all.
    if (battle.companion && battle.companion.def) {
      var comp = battle.companion;
      if (!stage) {
        vit.appendChild(el('div', { class: 'mt8', style: 'display:flex; align-items:center; gap:6px;' }, [
          Game.UI.icon(comp.kindId, 48),
          el('span', { class: 'statbar-label' }, [comp.def.name])
        ]));
      }
      vit.appendChild(battleBar('Ally', 'companion', comp.hp, comp.hpMax));
      var compNote;
      if (comp.hp <= 0) {
        compNote = 'Destroyed — bind a new elemental to summon one again' + rebindCostText(run, c) + '.';
      } else if (Game.Companion && Game.Companion.isSuppressed && Game.Companion.isSuppressed(battle)) {
        compNote = 'Overwhelmed — it cannot act while you are this outmatched.';
      } else if (Game.Companion && Game.Companion.tauntActive(battle)) {
        compNote = "Guarding you — drawing the enemy's attacks onto itself.";
      } else {
        var roleBlurb = { healer: 'mends your wounds', tank: 'shields you', support: 'sharpens your magic', dps: 'sears the enemy' };
        compNote = comp.def.element + ' elemental — ' + (roleBlurb[comp.def.role] || 'fights at your side') + ' each round.';
      }
      // Over a scene only what the picture can't show.
      if (!stage || comp.hp <= 0 || /^(Overwhelmed|Guarding)/.test(compNote)) vit.appendChild(el('div', { class: 'tinyfont mt4' }, [compNote]));
    } else if (run && !over && run.companions > 0) {
      vit.appendChild(el('div', { class: 'tinyfont mt4' }, ['Your companion fell. You can bind a new one' + rebindCostText(run, c) + '.']));
    }

    // ---- Action icons: Attack (sword) / Item (bag) / Defend (shield) / Escape (tornado) —
    // original terminology plus Feature C's Defend action ----
    var canDefend = !over && canAct && c.energy >= BALANCE.DEFEND_ENERGY_COST;
    // Fix #6: canAct (js/core/battle.js) is just `energy > 0`; when it's false the core's "out of
    // Energy — you can only flee or fall" message (battle.js attack()/useItem()) never surfaces
    // because the disabled buttons prevent the calls that would log it. Reuse the exact wording
    // for the disabled buttons' title AND a visible note (below).
    var outOfEnergyMsg = 'You are out of Energy — you can only flee or fall.';
    var actionNodes = [
      el('button', {
        class: 'button battle-action',
        'data-tip': 'attack',
        title: (!over && !canAct) ? outOfEnergyMsg : 'Attack with your equipped weapon (' + BALANCE.ATTACK_ENERGY_COST + ' Energy)',
        disabled: (over || !canAct) ? 'disabled' : null,
        onclick: function () {
          Game.Battle.attack();
          Game.persist();
          refreshBattleScreen();
        }
      }, [stage ? 'Attack' : '🗡 Attack']),
      actionInfoGlyph(function () { openAttackInfo(c, battle); }, 'About Attack'),
      el('button', {
        class: 'button battle-action',
        'data-tip': 'item',
        title: (!over && !canAct) ? outOfEnergyMsg : 'Use a combat item',
        disabled: (over || !canAct) ? 'disabled' : null,
        onclick: function () {
          battlePanel = battlePanel === 'items' ? null : 'items';
          refreshBattleScreen();
        }
      }, [stage ? 'Items' : '👜 Item']),
      el('button', {
        class: 'button battle-action',
        'data-tip': 'defend',
        title: 'Halve the next hit (' + BALANCE.DEFEND_ENERGY_COST + ' Energy)',
        disabled: !canDefend ? 'disabled' : null,
        onclick: function () {
          Game.Battle.defend();
          Game.persist();
          refreshBattleScreen();
        }
      }, [stage ? 'Defend' : '🛡 Defend']),
      actionInfoGlyph(function () { openDefendInfo(); }, 'About Defend'),
      el('button', {
        class: 'button battle-action',
        // Feature A (user-directed): Escape can fail — the title shows the live percentage
        // (fleeChance is always attemptable, even at 0 Energy — Energy.md).
        'data-tip': 'escape',
        title: 'Escape (' + Math.round(Game.Battle.fleeChance(battle) * 100) + '%)' + (run ? ' — ends your Colosseum run' : ''),
        disabled: over ? 'disabled' : null,
        onclick: function () {
          Game.Battle.flee();
          Game.persist();
          refreshBattleScreen();
        }
      }, [(stage ? '' : '🌪 ') + 'Escape (' + Math.round(Game.Battle.fleeChance(battle) * 100) + '%)' + (run ? ' — ends run' : '')])
    ];
    // Commands whose list is open get the "active" mark.
    var opens = { items: actionNodes[2] };
    if (Game.Elements && Game.Elements.oils(c).length) {
      var oiling = Game.Elements.oilsAllowed(battle);
      opens.oils = el('button', {
        class: 'button battle-action',
        title: oiling.ok ? 'Coat your weapon with an oil (takes no turn)' : oiling.message,
        disabled: (over || !oiling.ok) ? 'disabled' : null,
        onclick: function () {
          battlePanel = battlePanel === 'oils' ? null : 'oils';
          refreshBattleScreen();
        }
      }, [stage ? 'Oils' : '🧪 Oils']);
      actionNodes.splice(3, 0, opens.oils);
    }
    if (stage) {
      var slotted = c.techSets.some(function (s) { return s.some(function (id) { return !!id; }); });
      opens.techs = el('button', {
        class: 'button battle-action',
        'data-tip': slotted && canAct ? 'tech-menu' : null,
        title: slotted ? 'Use one of your techniques' : 'You have no techniques in your sets yet',
        disabled: (over || !slotted) ? 'disabled' : null,
        onclick: function () {
          battlePanel = battlePanel === 'techs' ? null : 'techs';
          refreshBattleScreen();
        }
      }, ['Techniques']);
      actionNodes.splice(2, 0, opens.techs);
      if (opens[battlePanel]) opens[battlePanel].className += ' active';
    } else {
      controls.appendChild(el('div', { class: 'battle-actions mt8' }, actionNodes));
    }

    // Fix #6 (visible half): the tooltip alone is easy to miss, so also render the same
    // explanation as a small note near the action buttons whenever the player is stuck.
    if (!over && !canAct && !stage) {
      controls.appendChild(el('div', { class: 'tinyfont req-bad mt4' }, [outOfEnergyMsg]));
    }

    // ---- Combat item list (bag) ----
    if (battlePanel === 'items' && !over) {
      var itemList = el('div', { class: 'mt4' });
      var usable = c.inventory.filter(function (id) {
        var item = Game.Inventory.getItem(id);
        return item && item.combatUsable;
      });
      if (run) {
        usable = usable.filter(function (id, i) {
          return usable.indexOf(id) === i && Game.Arena.suppliesLeft(id) > 0;
        });
      }
      if (usable.length === 0) {
        itemList.appendChild(el('div', { class: 'tinyfont' }, [run ? 'No supplies left.' : 'No combat-usable items.']));
      } else {
        usable.forEach(function (itemId) {
          var item = Game.Inventory.getItem(itemId);
          itemList.appendChild(el('div', { class: 'stat-row' }, [
            el('span', { class: 'tinyfont', style: 'flex:1 1 auto;' }, [item.name + (run ? ' x' + Game.Arena.suppliesLeft(itemId) : '')]),
            actionInfoGlyph(function () { Game.Infobox.open(item, c); }, 'About ' + item.name),
            el('button', {
              class: 'button',
              disabled: !canAct ? 'disabled' : null,
              'data-tip': item.heal ? 'use-heal' : null,
              onclick: function () {
                Game.Battle.useItem(itemId);
                battlePanel = null;
                Game.persist();
                refreshBattleScreen();
              }
            }, ['Use'])
          ]));
        });
      }
      lists.appendChild(itemList);
    }

    if (battlePanel === 'oils' && !over && opens.oils) lists.appendChild(oilList(battle, c));

    // ---- Equipped tech sets (3 tabs x 8 slots, click icon to cast) ----
    var techTabs = el('div', { class: 'techset-tabs mt8' });
    for (var t = 0; t < 3; t++) {
      (function (tabIdx) {
        techTabs.appendChild(el('span', {
          class: 'infobox-tab' + (battleActiveSet === tabIdx ? ' active' : ''),
          onclick: function () { battleActiveSet = tabIdx; refreshBattleScreen(); }
        }, ['Set ' + (tabIdx + 1)]));
      })(t);
    }
    var showTechs = !stage || (battlePanel === 'techs' && !over);
    if (showTechs) lists.appendChild(techTabs);

    var techGrid = el('div', { class: 'techset-grid' });
    var set = c.techSets[battleActiveSet];
    for (var s = 0; s < 8; s++) {
      (function (slotIdx) {
        var slottedId = set[slotIdx];
        var tech = slottedId ? getTechById(slottedId) : null;
        // v1.6 P1 (CB-4, SPEC-V1.6-REBALANCE.md §6): a Rod-discounted offensive tech may be
        // affordable below its listed energyCost — check/display the SAME effective cost
        // useTech will actually charge, so "castable" and the shown cost never disagree with
        // what happens on click.
        var techCost = tech ? Game.Battle.effectiveTechEnergyCost(c, tech) : 0;
        var castable = tech && !over && canAct && c.energy >= techCost;
        // Fix #6: techs are also gated by canAct — explain why a tech is unusable when the
        // player is simply out of Energy, same wording as the Attack/Item buttons above.
        // v1.8 P4 (Task A, D2): techDisplayName disambiguates the Curse tech from the Curse
        // status; techEffectSummary appends the new buff/debuff/gate/goldSteal fields to the
        // tooltip so a hovered battle-grid slot is self-explanatory without opening the infobox.
        var slotSummary = tech ? techEffectSummary(tech) : '';
        var slotTitle = tech
          ? ((!over && !canAct) ? (techDisplayName(tech) + ' — ' + outOfEnergyMsg) : (techDisplayName(tech) + ' (' + techCost + ' energy)' + (slotSummary ? ' — ' + slotSummary : '')))
          : 'Empty slot';
        if (stage && !tech) return; // the list over a scene has names, so it needs no empty places
        var slotChildren = [tech ? techIcon(tech) : el('span', { class: 'tinyfont' }, ['—'])];
        if (stage) {
          slotChildren.push(el('span', { class: 'bscene-tech-name' }, [techDisplayName(tech)]));
          slotChildren.push(el('span', { class: 'bscene-tech-cost', title: 'Energy' }, [String(techCost)]));
        }
        if (tech) {
          slotChildren.push(el('span', {
            class: 'info-btn tech-slot-info',
            title: 'About ' + techDisplayName(tech),
            onclick: function (ev) {
              if (ev && ev.stopPropagation) ev.stopPropagation();
              Game.Infobox.openTech(tech, c);
            }
          }, ['ⓘ']));
        }
        var slot = el('div', {
          class: 'tech-slot' + (tech ? ' filled' : '') + (castable ? ' castable' : ''),
          title: slotTitle,
          'data-tip': castable ? (tech.effect === 'damage' ? 'tech tech-attack' : 'tech') : null,
          onclick: function () {
            if (!tech || over || !canAct) return;
            Game.Battle.useTech(tech.id);
            Game.persist();
            refreshBattleScreen();
          },
          ondblclick: function () { if (tech) Game.Infobox.openTech(tech, c); }
        }, slotChildren);
        techGrid.appendChild(slot);
      })(s);
    }
    if (showTechs) {
      if (stage && !techGrid.children.length) techGrid.appendChild(el('div', { class: 'smallfont' }, ['This set is empty.']));
      lists.appendChild(techGrid);
    }

    // ---- Limit Break (v1.4 P4, G3 — docs/SPEC-V1.4-GAMEPLAY.md §5) ----
    // Visible only when the character's class LINE grants one (Game.Battle.getLimitBreak reads
    // Game.Classes.baseClassIdsObtained — a classless character never sees this button at all);
    // enabled only once charged (Fury >= BALANCE.LB_FURY_MIN) and not yet spent this battle. The
    // label always shows the live Fury count so the fury-vs-XP trade stays legible even before
    // it's charged.
    var lb = Game.Battle.getLimitBreak(c);
    if (lb) {
      var lbCharged = !over && (c.fury || 0) >= BALANCE.LB_FURY_MIN && !battle.limitBreakUsed;
      var limitNodes = [
        el('button', {
          class: 'button battle-action',
          title: battle.limitBreakUsed
            ? lb.name + ' already unleashed this battle.'
            : lb.name + ' — consumes your whole Fury streak (needs ' + BALANCE.LB_FURY_MIN + '+; costs 0 Energy)',
          disabled: !lbCharged ? 'disabled' : null,
          onclick: function () {
            Game.Battle.limitBreak();
            Game.persist();
            refreshBattleScreen();
          }
        }, [(stage ? '' : '⚔ ') + lb.name + ' (Fury: ' + (c.fury || 0) + ')']),
        actionInfoGlyph(function () { openLimitBreakInfo(c, lb); }, 'About ' + lb.name)
      ];
      if (stage) {
        if (lbCharged) limitNodes[0].className += ' bscene-limit';
        limitNodes[0].textContent = lb.name;
        actionNodes.splice(actionNodes.length - 1, 0, limitNodes[0], limitNodes[1]);
      } else {
        controls.appendChild(el('div', { class: 'mt8 battle-limit' }, limitNodes));
      }
    }
    if (stage) pairInfoGlyphs(actionNodes).forEach(function (cell) { controls.appendChild(cell); });

    if (stage) {
      layout.appendChild(battleMessages(battle, !over && !canAct ? outOfEnergyMsg : null));
      if (!over) {
        layout.appendChild(controls);
        if (battlePanel === 'techs' || battlePanel === 'items' || (battlePanel === 'oils' && opens.oils)) layout.appendChild(lists);
      }
    }
    left.appendChild(vit);
    if (!stage) layout.appendChild(left);

    // ---- Right: monster panel on the battlefield background ----
    var right = stage ? layout : el('div', { class: 'battle-right' });
    var field = el('div', { class: 'battlefield' });
    field.appendChild(el('div', { style: 'display:flex; align-items:center; gap:6px;' }, [
      Game.UI.icon(m.id, 48),
      el('span', {}, [
        el('b', { class: 'orangetext' }, [m.name]),
        el('span', { class: 'smallfont' }, [' — Level ' + m.level + monsterTag(m)])
      ])
    ]));
    field.appendChild(el('div', { class: 'smallfont mt4' }, [m.desc]));
    field.appendChild(el('div', { class: 'mt8' }, [battleBar('HP', 'hp', m.hp, m.hpMax)]));
    field.appendChild(battleBar('Energy', 'energy', m.energy, m.energyMax));
    monsterElementRows(m).forEach(function (row, i) {
      field.appendChild(el('div', { class: 'tinyfont' + (i ? '' : ' mt4') }, [row[0] + ': ' + row[1]]));
    });
    if (run && !over) {
      // battle.round counts finished rounds; show the one being played.
      field.appendChild(el('div', { class: 'smallfont mt4' }, ['Round ' + (battle.round + 1)]));
      var rage = Game.Arena.impatienceAt(battle.round + 1);
      if (rage > 1) {
        field.appendChild(el('div', { class: 'smallfont orangetext' }, [
          'The crowd has lost patience: +' + Math.round((rage - 1) * 100) + '% damage'
        ]));
      }
    }
    if (!stage) right.appendChild(field); // the plate shows all of this over a scene

    // ---- Outcome panel (win/loss/fled/monsterFled) ----
    if (over && run) {
      var summary = el('div', { class: (stage ? 'bscene-panel bscene-outcome' : 'panel mt8') + ' arena-outcome' });
      renderArenaOutcome(summary, battle, run);
      right.appendChild(summary);
    } else if (over) {
      var outcome = el('div', { class: stage ? 'bscene-panel bscene-outcome' : 'panel mt8' });
      var dropList = null;
      if (battle.phase === 'won') {
        outcome.appendChild(el('div', {}, [el('b', {}, ['Victory!'])]));
        var r = battle.rewards;
        if (r && !r.cutoff) {
          outcome.appendChild(el('div', { class: 'smallfont mt4' }, ['Experience: ' + r.xp + '   Gold: ' + r.gold +
            (r.ap ? '   +' + r.ap + ' AP' : '') + (r.shards ? '   Anima Shards: ' + r.shards : '')]));
          var skillNames = Object.keys(r.skillXp || {});
          if (skillNames.length > 0) {
            outcome.appendChild(el('div', { class: 'tinyfont mt4' }, [
              'Skill XP: ' + skillNames.map(function (n) { return n + ' +' + r.skillXp[n]; }).join(', ')
            ]));
          }
        } else {
          // v1.4 P2 (G1): AP is a kills-only currency awarded on EVERY win, including a
          // 5-level-cutoff win ("a kill is a kill") — shown here even though XP/gold/loot are cut.
          outcome.appendChild(el('div', { class: 'smallfont mt4' }, ['This monster was too far below your level — no rewards.' +
            (r && r.ap ? ' +' + r.ap + ' AP' : '')]));
        }
        if (battle.pendingLoot || battle.pendingStolenLoot) {
          var lootRow = el('div', { class: 'mt8', style: 'display:flex; align-items:center; gap:4px; flex-wrap:wrap;' });
          if (battle.pendingLoot) {
            var lootItem = Game.Inventory.getItem(battle.pendingLoot);
            lootRow.appendChild(el('span', { class: 'loot-entry' }, [
              Game.UI.icon(battle.pendingLoot, 48),
              el('span', { class: 'loot-icon', title: lootItem ? lootItem.name : battle.pendingLoot }, ['🎁 ' + (lootItem ? lootItem.name : battle.pendingLoot) + ' '])
            ]));
          }
          if (battle.pendingStolenLoot) {
            // v1.2 Phase 1 item 4 (Thievery): a distinct icon/label for the bonus stolen item.
            var stolenItem = Game.Inventory.getItem(battle.pendingStolenLoot);
            lootRow.appendChild(el('span', { class: 'loot-entry' }, [
              Game.UI.icon(battle.pendingStolenLoot, 48),
              el('span', { class: 'loot-icon', title: stolenItem ? stolenItem.name : battle.pendingStolenLoot }, ['🗝️ ' + (stolenItem ? stolenItem.name : battle.pendingStolenLoot) + ' '])
            ]));
          }
          lootRow.appendChild(el('button', {
            class: 'button',
            'data-tip': 'loot',
            onclick: function () {
              var res = Game.Battle.claimLoot();
              if (!res.ok) notify(res.message);
              Game.persist();
              refreshBattleScreen();
            }
          }, ['Loot']));
          outcome.appendChild(lootRow);
          dropList = renderLootRoom(outcome, battle, c);
        }
      } else if (battle.phase === 'lost') {
        outcome.appendChild(el('div', {}, [el('b', { class: 'req-bad' }, ['Defeat...'])]));
        outcome.appendChild(el('div', { class: 'smallfont mt4' }, [
          'You get nothing from this battle, lose ' + Math.round(BALANCE.DEATH_GOLD_FRACTION * 100) + '% of the gold you carry, and your Fury resets. ' +
          'Now and then you also lose an item from your pack, or a Haunting halves your healing until a Spirit Shrine cleanses it. ' +
          'What is in your Vault is always safe.'
        ]));
      } else if (battle.phase === 'monsterFled') {
        outcome.appendChild(el('div', {}, [el('b', {}, ['The enemy escaped!'])]));
        outcome.appendChild(el('div', { class: 'smallfont mt4' }, ['Its energy was spent and it fled the battle. You gain nothing.']));
      } else { // 'fled'
        outcome.appendChild(el('div', {}, [el('b', {}, ['You escaped.'])]));
        outcome.appendChild(el('div', { class: 'smallfont mt4' }, ['You live to fight another day. Your Fury has reset.']));
      }
      outcome.appendChild(el('div', { class: 'mt8' }, [
        el('button', {
          class: 'button',
          onclick: function () {
            // Fix #4b: js/core/battle.js endBattle() discards pendingLoot/pendingStolenLoot with
            // no warning, and uniques are monster-drop-only (never in shops/recipes) — so a missed
            // claim can be unrecoverable. Confirm before forfeiting.
            if (battle.pendingLoot || battle.pendingStolenLoot) {
              var forfeitNames = [];
              if (battle.pendingLoot) {
                var forfeitLoot = Game.Inventory.getItem(battle.pendingLoot);
                forfeitNames.push(forfeitLoot ? forfeitLoot.name : battle.pendingLoot);
              }
              if (battle.pendingStolenLoot) {
                var forfeitStolen = Game.Inventory.getItem(battle.pendingStolenLoot);
                forfeitNames.push(forfeitStolen ? forfeitStolen.name : battle.pendingStolenLoot);
              }
              if (!window.confirm('You still have unclaimed loot (' + forfeitNames.join(', ') + ') — leaving now forfeits it forever. Continue?')) return;
            }
            Game.Battle.endBattle();
            battlePanel = null;
            Game.persist();
            navigate(battleReturnScreen);
          }
        }, ['Continue'])
      ]));
      if (dropList) outcome.appendChild(dropList);
      right.appendChild(outcome);
    }

    // ---- Scrolling battle log ----
    var logPanel = el('div', { class: stage ? 'battle-log' : 'panel battle-log mt8' });
    battle.log.forEach(function (line) {
      logPanel.appendChild(el('div', { class: 'tinyfont' }, [line]));
    });
    if (stage) {
      if (battlePanel === 'log') layout.appendChild(battleLogWindow(logPanel));
      root.appendChild(el('div', { class: 'bscene' }, [stage, layout]));
      setSceneMode(true);
      // Upright, the messages start under the enemy's plate, whose name may take two lines.
      [layout, stage].forEach(function (n) {
        if (n.style && n.style.setProperty) n.style.setProperty('--plate', stage.plateHost.offsetHeight + 'px');
      });
      fitBattleMessages();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBattleMessages); // the letters decide where lines break
      try { Game.UI.BattleScene.sync(battle); } catch (e) { /* the scene never breaks the screen */ }
    } else {
      right.appendChild(logPanel);
      layout.appendChild(right);
      root.appendChild(layout);
    }

    // Fix #3: css/theme.css .battle-log is a fixed-height overflow-y:auto panel rebuilt on every
    // action; a freshly-built panel scrolls to the top by default, hiding the newest line(s) below
    // the fold. Scroll to the bottom — this MUST run after root.appendChild above: a detached
    // element's scrollHeight is 0, so scrolling before attachment is a silent no-op.
    // scrollHeight/scrollTop only exist on a real browser element (fakedom's FakeNode has
    // neither), so this is wrapped defensively rather than asserted on in tests.
    try {
      logPanel.scrollTop = logPanel.scrollHeight;
    } catch (e) { /* no-op under fakedom / non-DOM test harness */ }
  }

  // ---------- Unreadable save (docs/SPEC-UNREADABLE-SAVES.md section 3) ----------

  function loadProblem() {
    return Game.Save && Game.Save.getLoadProblem ? Game.Save.getLoadProblem() : null;
  }

  function renderSaveProblem(root) {
    root.innerHTML = '';
    var problem = loadProblem();

    // index.html owns the panels these open (Game.SaveActions).
    function action(name) {
      return function () { if (Game.SaveActions) Game.SaveActions[name](); };
    }

    var why = problem && problem.kind === 'newer'
      ? 'This save was made by a newer version of HeroRPG than the one running here. Reload the page to get the latest version.'
      : 'The save data in this browser is damaged, so this version of the game can’t read it.';

    root.appendChild(el('div', { class: 'tcat' }, ['Your saved character could not be opened']));
    root.appendChild(el('div', { class: 'panel' }, [
      el('p', {}, [why]),
      el('p', {}, ['Nothing has been deleted.']),
      el('div', { class: 'btn-row mt8' }, [
        el('button', { class: 'button', onclick: function () { window.location.reload(); } }, ['Reload the Page']),
        el('button', { class: 'button', onclick: action('copySaveText') }, ['Copy Save Text']),
        el('button', { class: 'button', onclick: action('openImport') }, ['Import Save']),
        el('button', { class: 'button', onclick: action('startNew') }, ['Start a New Character'])
      ]),
      el('div', { class: 'smallfont mt8' }, ['If you start a new character, the old save is kept under "Kept Saves".'])
    ]));
  }

  // ---------- Router ----------

  var routes = {
    creation: function (root) { renderCreation(root); },
    status: function (root) { renderStatus(root); },
    inventory: function (root) { renderInventory(root); },
    techs: function (root) { renderTechs(root); },
    explore: function (root) { renderExplore(root); },
    battle: function (root) { renderBattle(root); },
    town: function (root) { renderTown(root); },
    journal: function (root) { renderJournal(root); },
    eidolons: function (root) { if (Game.UI.Eidolons) Game.UI.Eidolons.renderScreen(root); },
    saveproblem: function (root) { renderSaveProblem(root); }
  };

  var currentScreen = 'creation';

  function navigate(screenName) {
    if (!routes[screenName]) return;
    // Battle lock (New_Player_Guide.md: "once you've started a battle, you cannot access your
    // inventory or techniques"): while a battle exists, only the battle screen may render. Fix #2:
    // previously this was a silent `return`, which left a stale screen on-screen (soft lock) if
    // anything triggered a refresh/nav while a battle was live (e.g. a Camp ambush — see fix #1).
    // Redirect to the battle screen instead of blanking. The reassignment (rather than a nested
    // navigate() call) means this cannot recurse: the guard's condition is false once
    // screenName === 'battle'.
    if (Game.state.battle && screenName !== 'battle') {
      screenName = 'battle';
    }
    // SPEC-UNREADABLE-SAVES section 3: no path reaches the wizard while a save problem is pending.
    if (screenName === 'creation' && loadProblem()) screenName = 'saveproblem';
    else if (screenName === 'saveproblem' && !loadProblem()) screenName = 'creation';
    currentScreen = screenName;
    if (screenName !== 'battle') setSceneMode(false);
    var root = document.getElementById('maincontent');
    routes[screenName](root);
    Game.renderNav();
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
    // Every screen offers Hunt in a hunting area (Actions panel), so its pictures are fetched on any.
    if (Game.UI.BattleScene && !Game.state.battle) Game.UI.BattleScene.preload(Game.state.character);
  }

  function getCurrentScreen() {
    return currentScreen;
  }

  // Opens the Town screen with a given facility panel pre-expanded — used by the sidebar
  // Actions panel's town quick-links (Game.renderActions, index.html).
  function openTownFacility(type) {
    townOpenFacility = type;
    navigate('town');
  }

  // Escape (js/ui/keyboard.js) closes the battle item list; false when it was not open.
  function closeBattleItems() {
    if (!battlePanel || !Game.state.battle) return false;
    battlePanel = null;
    refreshBattleScreen();
    return true;
  }

  return {
    closeBattleItems: closeBattleItems,
    navigate: navigate,
    getCurrentScreen: getCurrentScreen,
    resetWizard: resetWizard,
    performHunt: performHunt,
    openTownFacility: openTownFacility,
    el: el
  };
})();

// v1.4 Mobile M3 (SPEC-MOBILE-UI.md §4 M3): shared toast helper for the high-frequency
// Hunt/Camp/Forage/touch-token results that used to alert(). Exposed on Game.UI (the namespace
// icons.js already establishes, loaded just before this file — see index.html script order) so
// BOTH this file's `notify()` above and index.html's Actions-panel handlers can reach it through
// the one Game namespace, with no new global.
//
// Renders into the static #toastbar element (index.html, a sibling placed immediately before
// #maincontent so re-rendering the current screen never wipes an in-flight toast — see the
// Camp/Forage ambush note above). Looked up by id and guarded exactly like Game.renderNav's
// #mobiletabs lookup: environments that never register #toastbar (every fakedom test bootstrap
// in tests/) just no-op instead of throwing, and since nothing above ever creates a live
// setTimeout in that case, the fakedom quirk about elements lacking `.style` never comes into
// play either — this helper only ever toggles `className`, never touches `.style`.
(function () {
  var toastTimer = null;
  // Text that stays until tapped (load notices). A later normal toast is shown under it, never
  // instead of it.
  var stickyText = '';

  function setBar(bar, text) {
    bar.textContent = text;
    bar.className = text ? 'toastbar toastbar-visible' : 'toastbar';
  }

  function hideToast() {
    var bar = document.getElementById('toastbar');
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    stickyText = '';
    if (bar) setBar(bar, '');
  }

  // Screen readers only announce changes to a live region that already exists, so mark it now.
  var region = typeof document !== 'undefined' && document.getElementById('toastbar');
  if (region && region.setAttribute) {
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
  }

  Game.UI = Game.UI || {};
  // options.sticky: no timeout; stays until tapped.
  Game.UI.toast = function (message, options) {
    var bar = document.getElementById('toastbar');
    if (!bar) return; // no container in this environment (e.g. test fakedom) -- silent no-op
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    var sticky = !!(options && options.sticky);
    var text = stickyText ? stickyText + '\n' + message : String(message);
    if (sticky) stickyText = text;
    setBar(bar, text);
    // Tap-to-dismiss: bind once per element rather than once per toast() call.
    if (!bar._toastClickBound) {
      bar._toastClickBound = true;
      bar.addEventListener('click', hideToast);
    }
    if (sticky) return;
    // Longer messages stay longer: 4s up to 60 characters, then 50ms a character, 8s at most.
    var ms = Math.max(4000, Math.min(8000, 4000 + (String(message).length - 60) * 50));
    // Normal toasts replace each other (single timer, single message).
    toastTimer = setTimeout(function () {
      toastTimer = null;
      setBar(bar, stickyText);
    }, ms);
    // Belt-and-suspenders for a Node harness that registers #toastbar: don't let a live timer keep
    // the process alive. Browsers' setTimeout return value has no .unref, so this is a no-op there.
    if (toastTimer && typeof toastTimer.unref === 'function') toastTimer.unref();
  };
})();

window.Game = Game;
