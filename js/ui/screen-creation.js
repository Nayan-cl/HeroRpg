// Character creation wizard.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var navigate = S.navigate;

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

  S.renderCreation = renderCreation;
  S.resetWizard = resetWizard;
})();

window.Game = Game;
