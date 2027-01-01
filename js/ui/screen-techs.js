// Techs screen and the technique wording other screens use.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var notify = S.notify;

  // ---------- Techs screen (Phase 3; Techniques.md, Techs.md) ----------

  var techsSelectedId = null; // tech id selected in the known list, pending slot assignment
  var techsActiveSet = 0; // which of the 3 sets is shown on the Techs screen
  // v1.8 P4 (Task A): the "techs page" type tabs — archived precedent "Added tabs to the techs
  // page to sort techniques by type" [archived: reference/manual/Version_2.1_Changes.md].
  var techsTypeTab = 'all';
  var techsSkill = 'all'; // the skill (or class) choice beside the type tabs
  var techsRank = {}; // chain -> tech id of the rank its row shows; without one it is the highest known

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

  // The rank as its name writes it ("IV"), or '' for a technique without ranks.
  function techRankLabel(tech) {
    return tech.chain && tech.name.indexOf(tech.chain + ' ') === 0 ? tech.name.slice(tech.chain.length + 1) : '';
  }

  // One entry per technique, in the order the first rank was learned: every known rank from low to
  // high, and the one its row shows.
  function techEntries(techs) {
    var byKey = {};
    var entries = [];
    techs.forEach(function (t) {
      var key = t.chain || t.id;
      if (!Object.prototype.hasOwnProperty.call(byKey, key)) entries.push(byKey[key] = { key: key, ranks: [] });
      if (byKey[key].ranks.indexOf(t) === -1) byKey[key].ranks.push(t);
    });
    entries.forEach(function (entry) {
      entry.ranks.sort(function (a, b) { return (a.rank || 1) - (b.rank || 1); });
      entry.shown = entry.ranks.filter(function (t) { return t.id === techsRank[entry.key]; })[0] ||
        entry.ranks[entry.ranks.length - 1];
    });
    return entries;
  }

  // The choice of rank on a technique's row. Choosing one also selects it for a set slot.
  function rankChoice(entry) {
    var highest = entry.ranks[entry.ranks.length - 1];
    var stop = function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); }; // the row's own click would redraw the list
    return el('select', {
      class: 'tech-rank',
      'aria-label': 'Rank of ' + entry.key,
      onclick: stop,
      ondblclick: stop,
      onchange: function (ev) {
        // The highest rank is not remembered, so that a newly learned one is shown.
        if (ev.target.value === highest.id) delete techsRank[entry.key];
        else techsRank[entry.key] = ev.target.value;
        techsSelectedId = ev.target.value;
        refreshTechsScreen();
      }
    }, entry.ranks.slice().reverse().map(function (t) {
      return el('option', { value: t.id, selected: t === entry.shown ? 'selected' : null }, ['Rank ' + techRankLabel(t)]);
    }));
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

  // One line per piece of gear that techniques in this list need and the hero doesn't have on, such as
  // "Cleave I and Sunder Guard I need a sword in your main hand."
  function gearNeeds(c, techIds) {
    var byNeed = {};
    techIds.forEach(function (id) {
      var tech = id ? getTechById(id) : null;
      var missing = tech ? Game.Battle.techGearMissing(c, tech) : null;
      if (!missing) return;
      byNeed[missing] = byNeed[missing] || [];
      if (byNeed[missing].indexOf(tech.name) === -1) byNeed[missing].push(tech.name);
    });
    return Object.keys(byNeed).map(function (missing) {
      var names = byNeed[missing];
      var last = names[names.length - 1];
      return (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + last + ' need ' : last + ' needs ') + missing + '.';
    });
  }

  // Runs a change of gear and tells which techniques in the sets it made unusable, if any.
  function withGearNotice(c, change) {
    var slotted = [];
    c.techSets.forEach(function (set) { slotted = slotted.concat(set.filter(Boolean)); });
    var usable = slotted.filter(function (id) {
      var tech = getTechById(id);
      return tech && !Game.Battle.techGearMissing(c, tech);
    });
    var result = change();
    gearNeeds(c, usable).forEach(function (line) { notify(line); });
    return result;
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
      'If you know several ranks of a technique, choose the one you want first. ' +
      'Click a filled slot to clear it. Double-click a technique for info.'
    ]));

    if (!c.techs || c.techs.length === 0) {
      listPanel.appendChild(el('div', { class: 'smallfont mt8' }, ['You know no techniques yet. Visit an Academy to learn some.']));
    } else {
      var knownTechDefs = c.techs.map(getTechById).filter(function (t) { return !!t; });
      var entries = techEntries(knownTechDefs);
      // A selected technique that no row shows any more must not go into a slot.
      if (!entries.some(function (e) { return e.shown.id === techsSelectedId; })) techsSelectedId = null;
      // A filter whose last technique is gone (another hero, a class set aside) falls back to all.
      if (!knownTechDefs.some(function (t) { return techSkillLabel(t) === techsSkill; })) techsSkill = 'all';
      listPanel.appendChild(techFilterBar(techsTypeTab, techsSkill, knownTechDefs, function (type, skill) {
        techsTypeTab = type;
        techsSkill = skill;
        refreshTechsScreen();
      }));

      var shownTechs = entries.map(function (e) { return e.shown; }).filter(function (t) {
        return (techsTypeTab === 'all' || techCategory(t) === techsTypeTab) &&
          (techsSkill === 'all' || techSkillLabel(t) === techsSkill);
      });

      if (shownTechs.length === 0) {
        listPanel.appendChild(el('div', { class: 'smallfont mt8' }, [techsSkill === 'all'
          ? 'No known techniques in this category.' : 'You know no techniques of this type for this skill.']));
      }
      appendBySkill(listPanel, shownTechs, [], c, function (tech, idx) {
        var techId = tech.id;
        var selected = techsSelectedId === techId;
        var entry = entries.filter(function (e) { return e.shown === tech; })[0];
        var several = entry.ranks.length > 1;
        var missing = Game.Battle.techGearMissing(c, tech);
        var inSet = entry.ranks.filter(function (t) { return c.techSets[techsActiveSet].indexOf(t.id) !== -1; });
        var row = el('div', {
          class: 'stat-row tech-row alt' + (idx % 2) + (selected ? ' selected' : ''),
          onclick: function () {
            techsSelectedId = selected ? null : techId;
            refreshTechsScreen();
          },
          ondblclick: function () { Game.Infobox.openTech(tech, c); }
        }, [
          techIcon(tech),
          el('span', { class: 'stat-name' }, [techDisplayName(several ? { name: tech.chain, chain: tech.chain, skill: tech.skill } : tech)]),
          several ? rankChoice(entry) : null,
          el('span', { class: 'tech-meta' }, [
            // v1.6 P1 (CB-4, SPEC-V1.6-REBALANCE.md §6): show the ACTUAL Energy cost (Rod-discounted
            // for an offensive tech while a Rod is equipped), via the same helper useTech charges
            // from, so this readout never disagrees with battle.
            el('span', { class: 'tinyfont' }, ['(' + (tech.grade ? tech.grade + ', ' : '') + Game.Battle.effectiveTechEnergyCost(c, tech) + ' energy)']),
            inSet.length ? el('span', { class: 'in-set' }, [
              several ? 'in set: ' + inSet.map(techRankLabel).join(', ') : 'in set']) : null,
            // docs/SPEC-MATCHING-WEAPONS.md: seen before a fight, only while the gear doesn't fit.
            missing ? el('span', { class: 'tinyfont req-bad' }, ['needs ' + missing]) : null
          ]),
          el('button', {
            class: 'button',
            onclick: function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); Game.Infobox.openTech(tech, c); }
          }, ['Info'])
        ]);
        return row;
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
        var missing = slotted ? Game.Battle.techGearMissing(c, slotted) : null;
        var slot = el('div', {
          class: 'tech-slot' + (slotted ? ' filled' : '') + (missing ? ' gear-missing' : ''),
          title: slotted ? slotted.name + (missing ? ' — needs ' + missing : '') : 'Empty slot',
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
        }, slotted ? [
          techIcon(slotted),
          // Every rank has the same icon.
          techRankLabel(slotted) ? el('span', { class: 'slot-rank' }, [techRankLabel(slotted)]) : null
        ] : [el('span', { class: 'tinyfont' }, ['—'])]);
        grid.appendChild(slot);
      })(s);
    }
    setsPanel.appendChild(grid);
    gearNeeds(c, set).forEach(function (line) {
      setsPanel.appendChild(el('div', { class: 'smallfont mt4' }, [line]));
    });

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
  // details render BEFORE it's cast (battle grid, infobox), and is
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
  // in the battle tech-slot tooltip; the lists leave it to the information window.
  function techEffectSummary(tech) {
    if (!tech) return '';
    var parts = [];
    var weaponNeeded = !tech.classOnly && BALANCE.TECH_WEAPON_NEEDED[tech.skill];
    if (weaponNeeded) parts.push('Requires: ' + weaponNeeded);
    if (tech.buildUp) parts.push('stronger with every normal attack before it, up to ' + BALANCE.BUILD_UP_MAX);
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

  // The skills (or, for class techniques, the classes) present in a list: `first` leads, then the
  // order of the skill list, then the classes.
  function skillOrder(techs, first) {
    var present = {};
    techs.forEach(function (t) { present[techSkillLabel(t)] = true; });
    var order = first.concat(Object.keys(Game.Data.skillInfo || {}), Object.keys(present));
    return order.filter(function (skill, i) { return present[skill] && order.indexOf(skill) === i; });
  }

  // The bar above a technique list: type tabs, and a choice of skill. onPick(type, skill).
  function techFilterBar(type, skill, techs, onPick) {
    var bar = techCategoryTabs(type, function (cat) { onPick(cat, skill); }, techs);
    bar.className += ' itemlist-bar';
    var select = el('select', {
      class: 'itemlist-sort',
      'aria-label': 'Skill',
      onchange: function (ev) { onPick(type, ev.target.value); }
    });
    [['all', 'All skills']].concat(skillOrder(techs, []).sort().map(function (name) { return [name, name]; }))
      .forEach(function (opt) {
        select.appendChild(el('option', { value: opt[0], selected: skill === opt[0] ? 'selected' : null }, [opt[1]]));
      });
    bar.appendChild(select);
    return bar;
  }

  // One heading per skill with the hero's level in it (a class has none), and its rows below.
  function appendBySkill(container, techs, first, c, buildRow) {
    skillOrder(techs, first).forEach(function (name) {
      container.appendChild(el('div', { class: 'itemlist-group tech-skill' }, [name,
        c.skills[name] ? el('span', { class: 'tinyfont' }, [' — your skill level: ' + c.skills[name].level]) : null]));
      techs.filter(function (t) { return techSkillLabel(t) === name; }).forEach(function (tech, idx) {
        container.appendChild(buildRow(tech, idx));
      });
    });
  }

  // Re-exported on Game.UI (established by icons.js, loaded before this file — index.html script
  // order) so js/ui/infobox.js, loaded AFTER this file, can reuse the exact same wording without
  // duplicating it a third time.
  Game.UI = Game.UI || {};
  Game.UI.techDisplayName = techDisplayName;
  Game.UI.techEffectSummary = techEffectSummary;
  Game.UI.techCategory = techCategory;
  Game.UI.techSkillLabel = techSkillLabel;

  S.getTechById = getTechById;
  S.renderTechs = renderTechs;
  S.techIcon = techIcon;
  S.techDisplayName = techDisplayName;
  S.techEffectSummary = techEffectSummary;
  S.withGearNotice = withGearNotice;
  S.techCategory = techCategory;
  S.techFilterBar = techFilterBar;
  S.appendBySkill = appendBySkill;
})();

window.Game = Game;
