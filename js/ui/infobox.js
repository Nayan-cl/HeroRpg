// HeroRPG remake — item info window (DESIGN.md §8; "The Item Window", New_Player_Guide.md).
// Double-click an item (or its Info button) to open this modal: name, desc, stats granted,
// weight, and a 'Reqs' tab where unmet requirements render in red (class req-bad).

var Game = window.Game || {};

Game.Infobox = (function () {

  var el = null; // bound lazily to Game.Screens.el once screens.js has loaded

  function getEl() {
    if (!el) el = Game.Screens.el;
    return el;
  }

  var activeTab = 'info';

  function statLines(item) {
    var e = getEl();
    var lines = [];
    if (item.damage) lines.push(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Damage']), e('span', {}, ['+' + item.damage])]));
    if (item.armor) lines.push(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Armor']), e('span', {}, ['+' + item.armor])]));
    if (item.magicArmor) lines.push(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Magic Armor']), e('span', {}, ['+' + item.magicArmor])]));
    // docs/SPEC-SECONDARY-STATS.md §2.8/§2.11: an item's optional `bonuses` field (weapon-family
    // signature secondary stats) shows as its own lines, e.g. "+4% Critical Strike Chance" /
    // "+5 Spell Power" / "+10 Luck".
    if (item.bonuses) {
      var BONUS_LABEL = {
        critChance: 'Critical Strike Chance', critDamage: 'Critical Strike Damage',
        accuracy: 'Accuracy', armorPen: 'Armor Penetration', block: 'Block Chance',
        spellPower: 'Spell Power', luck: 'Luck'
      };
      var FLAT_BONUS = { spellPower: true, luck: true };
      for (var bKey in item.bonuses) {
        if (!Object.prototype.hasOwnProperty.call(item.bonuses, bKey)) continue;
        var bVal = item.bonuses[bKey];
        var bLabel = BONUS_LABEL[bKey] || bKey;
        var bDisplay = FLAT_BONUS[bKey] ? ('+' + bVal) : ('+' + Math.round(bVal * 1000) / 10 + '%');
        lines.push(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, [bLabel]), e('span', {}, [bDisplay])]));
      }
    }
    if (item.heal) lines.push(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Heals']), e('span', {}, [String(item.heal)])]));
    if (item.energyRestore) lines.push(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Restores Energy']), e('span', {}, [String(item.energyRestore)])]));
    var row = function (name, value) { return e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, [name]), e('span', {}, [value])]); };
    if (item.oil) {
      lines.push(row('Element', item.oil.element));
      lines.push(row('Strength', item.oil.share >= 1 ? 'full' : 'half'));
      lines.push(row('Coatings', String(BALANCE.OIL_COATINGS) + ' in a flask'));
    }
    if (item.id.indexOf('essence_') === 0) {
      var brews = (Game.Data.recipes || []).filter(function (r) { return r.inputs.indexOf(item.id) !== -1; })
        .map(function (r) { var made = Game.Inventory.getItem(r.output); return made ? made.name : r.output; });
      if (brews.length) lines.push(row('Used for', brews.join(', ') + ' (at a Synthesis Shop)'));
    }
    if (item.tags && item.tags.indexOf('tent') !== -1) lines.push(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Camp Heal']), e('span', {}, [Math.round(item.tentQuality * 100) + '%'])]));
    return lines;
  }

  function renderReqs(item, c) {
    var e = getEl();
    var wrap = e('div', {});
    var rows = [];

    if (item.levelReq) {
      var levelOk = c.level >= item.levelReq;
      rows.push(e('div', { class: 'stat-row' + (levelOk ? '' : ' req-bad') }, [
        e('span', { class: 'stat-name' }, ['Level']),
        e('span', {}, [String(item.levelReq) + (levelOk ? '' : ' (you: ' + c.level + ')')])
      ]));
    }
    if (item.statReqs) {
      for (var stat in item.statReqs) {
        if (!Object.prototype.hasOwnProperty.call(item.statReqs, stat)) continue;
        var need = item.statReqs[stat];
        var have = c[stat] || 0;
        var ok = have >= need;
        var label = stat.charAt(0).toUpperCase() + stat.slice(1);
        rows.push(e('div', { class: 'stat-row' + (ok ? '' : ' req-bad') }, [
          e('span', { class: 'stat-name' }, [label]),
          e('span', {}, [String(need) + (ok ? '' : ' (you: ' + have + ')')])
        ]));
      }
    }
    if (rows.length === 0) {
      wrap.appendChild(e('div', { class: 'smallfont' }, ['No requirements.']));
    } else {
      rows.forEach(function (r) { wrap.appendChild(r); });
    }
    return wrap;
  }

  var opener = null; // where focus goes when the window closes

  function close() {
    var overlay = document.getElementById('infobox-overlay');
    if (!overlay) return;
    overlay.parentNode.removeChild(overlay);
    var back = opener;
    opener = null;
    if (back) Game.Keyboard.restore(back);
  }

  // Puts a built window on the page as a modal dialog and moves focus into it
  // (docs/REVIEW-2026-07-11.md UX #8). Callers close() first, so focus is back on the opener here.
  function mount(overlay, box) {
    opener = Game.Keyboard ? Game.Keyboard.opener() : null;
    box.id = 'infobox-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('tabindex', '-1');
    box.setAttribute('aria-label', String(box.children[0].textContent).replace(' [x]', '').trim());
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    if (box.querySelector) box.querySelector('.infobox-close').setAttribute('aria-label', 'Close');
    if (box.focus) box.focus();
  }

  function open(item, character) {
    var e = getEl();
    activeTab = 'info';
    close();

    var overlay = document.createElement('div');
    overlay.id = 'infobox-overlay';
    overlay.className = 'infobox-overlay';
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) close();
    });

    var box = e('div', { class: 'infobox panelsurround' });

    function renderBody() {
      box.innerHTML = '';
      box.appendChild(e('div', { class: 'tcat' }, [
        Game.UI.icon(item.id, 48),
        ' ' + item.name,
        e('span', { class: 'infobox-close', 'aria-label': 'Close', onclick: close }, [' [x]'])
      ]));

      var tabs = e('div', { class: 'infobox-tabs' }, [
        e('span', {
          class: 'infobox-tab' + (activeTab === 'info' ? ' active' : ''),
          onclick: function () { activeTab = 'info'; renderBody(); }
        }, ['Info']),
        e('span', {
          class: 'infobox-tab' + (activeTab === 'reqs' ? ' active' : ''),
          onclick: function () { activeTab = 'reqs'; renderBody(); }
        }, ['Reqs'])
      ]);
      box.appendChild(tabs);

      var body = e('div', { class: 'panel infobox-body' });

      if (activeTab === 'info') {
        // Phase 9: unique (monster-only) equipment gets a gold-colored "Unique" line (reuses the
        // theme gold #c4bb4b via the .item-unique CSS class — see css/theme.css).
        if (item.tags && item.tags.indexOf('unique') !== -1) {
          body.appendChild(e('div', { class: 'item-unique mt4' }, ['Unique']));
        }
        body.appendChild(e('div', { class: 'smallfont mt4' }, [item.desc]));
        body.appendChild(e('div', { class: 'mt8' }, [
          e('span', { class: 'stat-row' }, [
            e('span', { class: 'stat-name' }, ['Slot']),
            e('span', {}, [item.slot === 'none' ? 'None' : item.slot])
          ])
        ]));
        if (item.skill) {
          body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Skill']), e('span', {}, [item.skill])]));
        }
        body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Weight']), e('span', {}, [String(item.weight)])]));
        body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Value']), e('span', {}, [Game.UI.amountText(item.value + 'g')])]));
        statLines(item).forEach(function (row) { body.appendChild(row); });
        if (Game.Curses && Game.Curses.isCursed(item)) {
          body.appendChild(e('div', { class: 'smallfont req-bad mt4' },
            ['Cursed: stays on, maximum HP -' + Math.round(Game.Curses.hpCost(item) * 100) + '% while worn']));
          var curse = Game.Curses.defFor(item.id);
          if (curse) {
            body.appendChild(e('div', { class: 'stat-row' }, [
              e('span', { class: 'stat-name' }, ['Purified']),
              e('span', {}, [Game.Inventory.getItem(curse.pureId).name])
            ]));
          }
        }
        if (item.tags && item.tags.length) {
          body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Tags']), e('span', {}, [item.tags.join(', ')])]));
        }
      } else {
        body.appendChild(renderReqs(item, character));
      }

      box.appendChild(body);
    }

    renderBody();
    mount(overlay, box);
  }

  // ---------- Tech info window (Phase 3; Techniques.md "double-click it to see information",
  // Version_2.1_Changes.md: "Tech dialog boxes show 'effective damage' which figures in
  // intelligence") ----------

  function summonRows(body, tech, character) {
    var e = getEl();
    var kind = Game.Companion.getKind(tech.summonKind);
    var basic = kind.basic;
    function row(name, text) {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, [name]), e('span', {}, [text])]));
    }
    row('Companion', kind.name);
    if (character) {
      row('Health', String(Game.Companion.hpMaxFor(character, kind.id)));
      row('Armor / Magic Armor', Game.Companion.armorFor(character, kind.id) + ' / ' + Game.Companion.magicArmorFor(character, kind.id));
    }
    row('Each round', basic.name + ' (uses ' + basic.energyCost + ' of your Energy)');
    if (character) {
      var numbers = Game.Companion.basicNumbers(character, kind.id);
      if (numbers.heal !== null) {
        row('Effective Healing', numbers.heal + (basic.healBelow ? ' (below ' + Math.round(basic.healBelow * 100) + '% health)' : ''));
      }
      if (numbers.damage !== null) {
        row('Effective Damage', Math.max(1, Math.round(numbers.damage * (1 - BALANCE.DAMAGE_VARIANCE))) + '–' +
          Math.max(1, Math.round(numbers.damage * (1 + BALANCE.DAMAGE_VARIANCE))) + ' (before enemy defenses)');
      }
      if (numbers.burn !== null) row('Burn', numbers.burn + ' damage/turn for ' + basic.dotTurns + ' turns (before enemy resistance)');
    }
    if (basic.tauntTurns) row('Protection', 'takes ' + Math.round(BALANCE.COMPANION_TAUNT_SHARE * 100) + '% of basic attacks on you');
    row('Scales with', 'your Level and Intelligence');
  }

  function openTech(tech, character) {
    var e = getEl();
    close();

    var overlay = document.createElement('div');
    overlay.id = 'infobox-overlay';
    overlay.className = 'infobox-overlay';
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) close();
    });

    // v1.8 P4 (Task A, D2 disambiguation): the Conjuration tech "Curse" must not be confusable
    // with the player-afflicting Curse STATUS — Game.UI.techDisplayName (js/ui/screen-techs.js,
    // loaded before this file) appends the owning skill wherever that's ambiguous.
    var displayName = (Game.UI && Game.UI.techDisplayName) ? Game.UI.techDisplayName(tech) : tech.name;

    var box = e('div', { class: 'infobox panelsurround' });
    box.appendChild(e('div', { class: 'tcat' }, [
      Game.UI.icon(tech.id, 48),
      ' ' + displayName,
      e('span', { class: 'infobox-close', onclick: close }, [' [x]'])
    ]));

    var body = e('div', { class: 'panel infobox-body' });
    body.appendChild(e('div', { class: 'smallfont mt4' }, [tech.desc]));

    if (tech.skill || tech.classOnly) {
      var skillText = (Game.UI && Game.UI.techSkillLabel) ? Game.UI.techSkillLabel(tech) : (tech.skill || 'Class technique');
      var skillHead = (!tech.skill && skillText !== 'Class technique') ? 'Class' : 'Skill';
      body.appendChild(e('div', { class: 'stat-row mt8' }, [e('span', { class: 'stat-name' }, [skillHead]), e('span', {}, [skillText])]));
    }
    if (tech.grade) {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Grade']), e('span', {}, [tech.grade])]));
    }
    if (tech.chain) {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Chain']), e('span', {}, [tech.chain + ' (rank ' + tech.rank + ')'])]));
    }
    // v1.6 P1 (CB-4, SPEC-V1.6-REBALANCE.md §6): show the Rod-discounted effective cost (when
    // applicable) via the same helper useTech charges from, so this readout matches battle.
    var displayEnergyCost = (character && Game.Battle && Game.Battle.effectiveTechEnergyCost)
      ? Game.Battle.effectiveTechEnergyCost(character, tech)
      : tech.energyCost;
    body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Energy Cost']), e('span', {}, [String(displayEnergyCost)])]));

    // Feature C: weapon techniques carry no `power` field (js/data/techs.js) — their damage is a
    // multiplier on the wielded weapon's physical Damage stat, not a flat spell power, so the
    // Power/Effective-Damage rows below (which assume the Intelligence spell factor via
    // Game.Battle.techEffectivePower) are replaced with Power Multiplier/Armor Pierce/Hits and a
    // getDamage-based effective damage.
    //
    // v1.4 UX transparency pass (user-directed 2026-07-12): every tech now states which stat
    // "Scales with" it (weapon Damage for weapon techs, Intelligence for spells — DESIGN.md §3),
    // and the effective damage/healing number is shown as a RANGE (BALANCE.DAMAGE_VARIANCE, the
    // same +-20% roll js/core/battle.js applies at cast time — rollVariance) rather than a single
    // figure that silently omits the variance every real cast actually has.
    if (tech.weaponTech) {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Scales with']), e('span', {}, ["your weapon's Damage (follows the weapon's governing stat)"])]));
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Power Multiplier']), e('span', {}, ['x' + tech.powerMult])]));
      if (tech.buildUp) { // docs/SPEC-CRUSHING-BLOW.md
        var fullMult = Math.round((tech.powerMult + tech.buildUp * BALANCE.BUILD_UP_MAX) * 100) / 100;
        body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Build-up']), e('span', {},
          ['+' + tech.buildUp + ' for each normal attack before it, up to x' + fullMult + ' after ' + BALANCE.BUILD_UP_MAX])]));
      }
      if (tech.armorPierce) {
        body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Armor Pierce']), e('span', {}, [Math.round(tech.armorPierce * 100) + '%'])]));
      }
      if (tech.hits && tech.hits > 1) {
        body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Hits']), e('span', {}, [String(tech.hits)])]));
      }
      if (character && Game.Character && Game.Character.getDamage) {
        var liveBattle = Game.state && Game.state.battle;
        var mult = Game.Battle.techPowerMult(liveBattle && liveBattle.player === character ? liveBattle : null, tech);
        var weaponEffective = Math.round(Game.Character.getDamage(character) * mult) * (tech.hits || 1);
        var wLo = Math.round(weaponEffective * (1 - BALANCE.DAMAGE_VARIANCE));
        var wHi = Math.round(weaponEffective * (1 + BALANCE.DAMAGE_VARIANCE));
        body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Effective Damage']), e('span', {}, [wLo + '–' + wHi + (tech.hits > 1 ? ' (total, ' + tech.hits + ' hits)' : '') + ' (before enemy defenses)'])]));
      }
    } else if (tech.effect === 'debuff') {
      // v1.8 P4 (Task A, SPEC-TECH-POLARITY.md §2.0 items 2-3): a debuff tech weakens the MONSTER,
      // it does not deal damage/heal itself — the "Scales with Intelligence"/"Effective Damage"
      // framing below (which describes the player's OWN offense/healing) does not apply, so this
      // gets its own plain description instead, mirroring useTech's own battle-log wording.
      var debuffLabel = tech.debuffKind === 'bleed' ? null
        : (tech.debuffKind === 'armor' ? 'Armor' : (tech.debuffKind === 'damage' ? 'Damage' : tech.debuffKind));
      var debuffText = tech.debuffKind === 'bleed'
        ? ('Bleed ' + tech.power + ' damage/turn')
        : ('Weakens enemy ' + debuffLabel + ' by ' + tech.power);
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Effect']), e('span', {}, [debuffText])]));
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Duration']), e('span', {}, [(tech.debuffDuration || 3) + ' turns'])]));
    } else if (tech.effect === 'buff' && tech.statKind) {
      // v1.8 P4 (Task A, SPEC-TECH-POLARITY.md §2.0 item 1): a typed statKind buff (armor/dodge/
      // double_attack/spellpower) — percent formatting for dodge/double_attack, flat for the
      // other two, matching battle.js's own STAT_KIND_LABEL wording (js/core/battle.js useTech).
      var statLabels = { armor: 'Armor', dodge: 'Dodge', double_attack: 'Double Attack', spellpower: 'Spell Power' };
      var statLabel = statLabels[tech.statKind] || tech.statKind;
      // SPEC-ROGUE-BOSS-COST §2.2: a dodge buff is a multiplier now -> "+N% Dodge effectiveness".
      var statText = tech.statKind === 'dodge'
        ? ('+' + Math.round(tech.power * 1000) / 10 + '% Dodge effectiveness')
        : (tech.statKind === 'double_attack')
        ? ('+' + Math.round(tech.power * 100) + '% ' + statLabel)
        : ('+' + tech.power + ' ' + statLabel);
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Effect']), e('span', {}, [statText])]));
    } else if (tech.effect === 'summon') {
      // A Bind has no power of its own: show the companion it brings and what that does each round.
      summonRows(body, tech, character);
    } else {
      // docs/SPEC-FEAR-OVERWHELM.md §2: a `healStat` heal uses the higher of that stat and Intelligence.
      var scalesWith = tech.healStat
        ? tech.healStat.charAt(0).toUpperCase() + tech.healStat.slice(1) + ' or Intelligence, whichever is higher'
        : 'Intelligence';
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Scales with']), e('span', {}, [scalesWith])]));
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Power']), e('span', {}, [String(tech.power)])]));

      // "Effective damage" (or healing) factoring Intelligence, via the same formula battle uses,
      // shown as a lo-hi range around the +-DAMAGE_VARIANCE roll for damage.
      if (character && Game.Battle && Game.Battle.techEffectivePower) {
        var effective = Game.Battle.techEffectivePower(character, tech);
        var eLo = Math.round(effective * (1 - BALANCE.DAMAGE_VARIANCE));
        var eHi = Math.round(effective * (1 + BALANCE.DAMAGE_VARIANCE));
        var label = tech.effect === 'heal' ? 'Effective Healing'
          : tech.effect === 'buff' ? 'Damage Bonus'
          : 'Effective Damage';
        var note = (tech.effect !== 'heal' && tech.effect !== 'buff') ? ' (before enemy defenses)' : '';
        // Only damage rolls the +-DAMAGE_VARIANCE; a heal or a flat Damage buff is always the exact figure.
        var amount = (tech.effect === 'heal' || tech.effect === 'buff') ? String(effective) : eLo + '–' + eHi + note;
        body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, [label]), e('span', {}, [amount])]));
      }
    }
    if (tech.effect === 'buff' && tech.buffDuration) {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Duration']), e('span', {}, [tech.buffDuration + ' turns'])]));
    }
    // v1.8 P4 (Task A, SPEC-TECH-POLARITY.md §2.0 items 5-6): equipment gates + goldSteal apply
    // across every effect branch above (Shield Bash is a plain 'damage' tech with requiresShield;
    // Crosscut is weaponTech with requiresOffhandWeapon; Fleetstep/Battle Harness/Ironroot are
    // statKind buffs with requiresArmorClass; Cutpurse Strike is a plain 'damage' tech with
    // goldSteal) — shown once here rather than duplicated per branch.
    var weaponNeeded = !tech.classOnly && !tech.monsterOnly && BALANCE.TECH_WEAPON_NEEDED[tech.skill];
    if (weaponNeeded) {
      var missing = character && Game.Battle && Game.Battle.techGearMissing ? Game.Battle.techGearMissing(character, tech) : null;
      body.appendChild(e('div', { class: 'stat-row' + (missing ? ' req-bad' : '') }, [e('span', { class: 'stat-name' }, ['Requires']), e('span', {}, [weaponNeeded + ' in your main hand'])]));
    }
    if (tech.requiresShield) {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Requires']), e('span', {}, ['a Shield equipped in your offhand'])]));
    }
    if (tech.requiresOffhandWeapon) {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Requires']), e('span', {}, ['a weapon equipped in your offhand'])]));
    }
    if (tech.requiresArmorClass) {
      var armorClassLabels = { light: 'Light Armor', medium: 'Medium Armor', heavy: 'Heavy Armor' };
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Requires']), e('span', {}, [(armorClassLabels[tech.requiresArmorClass] || tech.requiresArmorClass) + ' worn on your body'])]));
    }
    if (tech.goldSteal) {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Gold Steal']), e('span', {}, [Game.UI.amountText('Steals ' + tech.goldSteal + ' gold on first hit, paid on victory')])]));
    }
    if (typeof tech.trainingCost === 'number') {
      body.appendChild(e('div', { class: 'stat-row' }, [e('span', { class: 'stat-name' }, ['Training Cost']), e('span', {}, [tech.trainingCost + ' TP'])]));
    }
    if (tech.skillReq && character && tech.skill) {
      var sk = character.skills[tech.skill];
      var haveLevel = sk ? sk.level : 0;
      var ok = haveLevel >= tech.skillReq;
      body.appendChild(e('div', { class: 'stat-row' + (ok ? '' : ' req-bad') }, [
        e('span', { class: 'stat-name' }, ['Requires']),
        e('span', {}, [tech.skill + ' ' + tech.skillReq + (ok ? '' : ' (you: ' + haveLevel + ')')])
      ]));
    }

    box.appendChild(body);
    mount(overlay, box);
  }

  // ---------- Stat info window (v1.4 UX transparency pass, user-directed 2026-07-12) ----------
  // Reuses the SAME overlay/box/close plumbing as open()/openTech() above — no second overlay
  // implementation. Backed by Game.Data.statInfo (js/data/statinfo.js). Opened from the Status
  // screen's per-stat "ⓘ" affordance (js/ui/screen-status.js renderStatus).

  // "Nice to have" live readout (spec: "the stat's current live derived contribution if trivially
  // available") — kept deliberately simple/safe: the character's own current value for that stat
  // or pool, never a derived formula that might not actually be in effect for this character
  // (e.g. Strength only feeds Damage while a Strength-based weapon is equipped) and so could
  // mislead rather than inform.
  function currentStatValue(statKey, c) {
    if (!c) return null;
    switch (statKey) {
      case 'strength':
      case 'vitality':
      case 'dexterity':
      case 'intelligence':
      case 'endurance':
        return String(c[statKey]);
      case 'damage':
        return String(Game.Character.getDamage(c));
      case 'armor':
        return String(Game.Character.getArmor(c));
      case 'magicArmor':
        return String(Game.Character.getMagicArmor(c));
      case 'hitPoints':
        return c.hitPoints + ' / ' + c.hitPointsMax;
      case 'energy':
        return c.energy + ' / ' + c.energyMax;
      default:
        return null;
    }
  }

  function openStat(statKey, character) {
    var e = getEl();
    close();

    var info = (Game.Data && Game.Data.statInfo) ? Game.Data.statInfo[statKey] : null;
    var skill = !info && Game.Data.skillInfo && Game.Data.skillInfo[statKey];
    if (skill) info = { name: statKey, summary: skill.summary };
    if (!info) return; // no data registered for this key -- nothing to show

    var overlay = document.createElement('div');
    overlay.id = 'infobox-overlay';
    overlay.className = 'infobox-overlay';
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) close();
    });

    var box = e('div', { class: 'infobox panelsurround' });
    box.appendChild(e('div', { class: 'tcat' }, [
      info.name,
      e('span', { class: 'infobox-close', onclick: close }, [' [x]'])
    ]));

    var body = e('div', { class: 'panel infobox-body' });
    body.appendChild(e('div', { class: 'smallfont mt4' }, [info.summary]));
    (info.effects || []).forEach(function (line) {
      body.appendChild(e('div', { class: 'smallfont mt4' }, ['• ' + line]));
    });
    var unlocks = Object.keys(BALANCE.TRIP_UNLOCKS).filter(function (key) { return BALANCE.TRIP_UNLOCKS[key].skill === statKey; });
    if (unlocks.length) {
      body.appendChild(e('div', { class: 'smallfont mt8' }, [e('b', {}, ['On hunting trips:'])]));
      unlocks.forEach(function (key) {
        var reached = character && Game.Trip && Game.Trip.unlocked(character, key);
        body.appendChild(e('div', { class: 'smallfont mt4' }, [
          (reached ? '✓ ' : '• ') + 'Level ' + BALANCE.TRIP_UNLOCKS[key].level + (reached ? ' (reached)' : '') + ': ' +
          Game.Data.tripUnlocks[key]
        ]));
      });
    }

    var current = currentStatValue(statKey, character);
    if (current) {
      body.appendChild(e('div', { class: 'stat-row mt8' }, [
        e('span', { class: 'stat-name' }, ['Current']),
        e('span', {}, [current])
      ]));
    }

    box.appendChild(body);
    mount(overlay, box);
  }

  // ---------- Generic overlay panel (v1.4 Mobile M3; SPEC-MOBILE-UI.md §4 M3, audit A8) ----------
  // A minimal generic entry point that reuses the SAME overlay/box/close plumbing as open()/
  // openTech() above, for callers with no item/tech object to show — just a plain title and a
  // body they build themselves. Added so the save-panel Export/Import modal (index.html
  // renderSavePanel) can drop window.prompt() (audit A8: "functional... but miserable, especially
  // iOS") without a second overlay implementation ("infobox reuse preferred — zero new overlay
  // code", SPEC-MOBILE-UI.md §3).
  //
  // buildBody(bodyEl, closePanel) is called once, synchronously, with the empty `.infobox-body`
  // node to populate and a bound reference to this box's close() so callers don't need to reach
  // back into Game.Infobox themselves.
  function openPanel(title, buildBody) {
    var e = getEl();
    close();

    var overlay = document.createElement('div');
    overlay.id = 'infobox-overlay';
    overlay.className = 'infobox-overlay';
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) close();
    });

    var box = e('div', { class: 'infobox panelsurround infobox-wide' });
    box.appendChild(e('div', { class: 'tcat' }, [
      title,
      e('span', { class: 'infobox-close', onclick: close }, [' [x]'])
    ]));

    var body = e('div', { class: 'panel infobox-body' });
    if (typeof buildBody === 'function') buildBody(body, close);
    box.appendChild(body);

    mount(overlay, box);
  }

  return {
    open: open,
    openTech: openTech,
    openStat: openStat,
    openPanel: openPanel,
    close: close
  };
})();

window.Game = Game;
