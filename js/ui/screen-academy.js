// The Academy panel of the Town screen.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var notify = S.notify;
  var renderLegendaryRows = S.renderLegendaryRows;
  var techDisplayName = S.techDisplayName;
  var techCategory = S.techCategory;
  var techCategoryTabs = S.techCategoryTabs;
  var refreshTownScreen = S.refreshTownScreen;

  // ---- Academy sub-panel: TP readout, learnable techs (met/unmet/learned) ----
  // v1.8 P4 (Task A, SPEC-V1.8-TECHS-AND-REACHABILITY.md §3): archived precedent "Added tabs to
  // the techs page to sort techniques by type" [archived: reference/manual/Version_2.1_Changes.md]
  // — the Academy learn list gains type tabs (All/Damage/Drain/Heal/Buff/Debuff/Summon), purely
  // tech.effect-driven so it sorts the concurrent P3 agent's 72 new techs with no changes here.
  var academyTypeTab = 'all';
  // The same list by governing skill: a choice beside the type tabs, and one heading per skill.
  var academySkill = 'all';

  // Skills in the order of the lists, the Academy's home schools first.
  function skillOrder(techs, specialty) {
    var present = {};
    techs.forEach(function (t) { present[t.skill] = true; });
    var order = specialty.concat(Object.keys(Game.Data.skillInfo), Object.keys(present));
    return order.filter(function (skill, i) { return present[skill] && order.indexOf(skill) === i; });
  }

  function skillSelect(techs) {
    var select = el('select', {
      class: 'itemlist-sort academy-skill',
      'aria-label': 'Skill',
      onchange: function (ev) { academySkill = ev.target.value; refreshTownScreen(); }
    });
    [['all', 'All skills']].concat(skillOrder(techs, []).sort().map(function (skill) { return [skill, skill]; }))
      .forEach(function (opt) {
        select.appendChild(el('option', { value: opt[0], selected: academySkill === opt[0] ? 'selected' : null }, [opt[1]]));
      });
    return select;
  }

  function appendBySkill(body, techs, specialty, c, buildRow) {
    skillOrder(techs, specialty).forEach(function (skill) {
      var level = c.skills[skill] ? c.skills[skill].level : 0;
      body.appendChild(el('div', { class: 'itemlist-group tech-skill' }, [skill, el('span', { class: 'tinyfont' }, [' — your skill level: ' + level])]));
      techs.filter(function (t) { return t.skill === skill; }).forEach(function (tech, idx) { body.appendChild(buildRow(tech, idx)); });
    });
  }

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
    var bar = techCategoryTabs(academyTypeTab, function (cat) {
      academyTypeTab = cat;
      refreshTownScreen();
    }, allLearnable);
    bar.className += ' itemlist-bar';
    bar.appendChild(skillSelect(allLearnable));
    body.appendChild(bar);

    var shownAll = allLearnable.filter(function (t) {
      return (academyTypeTab === 'all' || techCategory(t) === academyTypeTab) &&
        (academySkill === 'all' || t.skill === academySkill);
    });

    var shownLearnable = [];
    var elsewhere = [];
    shownAll.forEach(function (t) {
      if (Game.World.teachesTech(area.id, t)) shownLearnable.push(t); else elsewhere.push(t);
    });
    if (!shownLearnable.length) {
      body.appendChild(el('div', { class: 'smallfont mt8' }, [shownAll.length
        ? 'This Academy teaches none of these techniques.' : 'There are no techniques of this type for this skill.']));
    }

    // Home schools first (flavour only — everything within the cap is still taught here).
    appendBySkill(body, shownLearnable, specialty, c, function (tech, idx) {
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
      // Effects, durations and equipment needs are in that window only, never as text between the rows.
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
      return row;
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
        body.appendChild(el('div', { class: 'academy-town' }, [
          el('b', {}, [host ? host.name : 'No Academy teaches these']),
          host ? ' — level ' + host.minLevel + '+' : ''
        ]));
        appendBySkill(body, group.techs, [], c, function (tech, idx) {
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
          return row;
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

  S.renderAcademyPanel = renderAcademyPanel;
})();

window.Game = Game;
