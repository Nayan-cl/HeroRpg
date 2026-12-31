// Charms, the Inventory's second tab (docs/SPEC-CHARMS.md section 4), and the notice for a newly earned one.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;

  function wear(c, id) {
    var res = Game.Charms.wear(c, id);
    if (res.ok) Game.persist();
    S.navigate('inventory');
    S.notify(res.message);
  }

  function wearButton(c, charm) {
    var worn = Game.Charms.worn(c) === charm;
    return el('button', { class: 'button charm-button', onclick: function () { wear(c, worn ? null : charm.id); } },
      [worn ? 'Take Off' : 'Wear']);
  }

  // The effect stays secret until the Charm is earned.
  function charmCard(c, charm) {
    var owned = Game.Charms.isOwned(c, charm.id);
    var worn = Game.Charms.worn(c) === charm;
    var icon = Game.UI.icon(charm.id, 48);
    if (!owned) icon.className += ' charm-unknown';
    var text = [el('b', {}, [charm.name + (worn ? ' (worn)' : '')])];
    if (owned) {
      text.push(el('div', { class: 'charm-effect' }, [charm.effect]));
    } else {
      var p = Game.Charms.progress(c, charm);
      text.push(el('div', {}, [charm.goalText]));
      text.push(el('div', { class: 'charm-progress' }, [
        el('span', { class: 'notes-bar' }, [el('span', { style: 'width:' + Math.floor(100 * p.have / p.need) + '%' })]),
        el('span', {}, [p.have + ' of ' + p.need])
      ]));
    }
    text.push(el('i', {}, [charm.desc]));
    return el('div', { class: 'charm-card' + (worn ? ' charm-worn' : '') }, [
      el('span', { class: 'charm-picture' }, [icon]),
      el('div', { class: 'charm-text' }, text),
      owned ? wearButton(c, charm) : null
    ]);
  }

  S.renderCharms = function (root, c) {
    var list = Game.Data.charms;
    var owned = list.filter(function (charm) { return Game.Charms.isOwned(c, charm.id); });
    root.appendChild(el('div', { class: 'smallfont mt8' }, [
      el('b', {}, [owned.length + ' of ' + list.length + ' Charms.']),
      ' You wear one at a time and can change it whenever you are not in a fight. Charms do nothing in the Colosseum. ' +
      'What a Charm does, you learn when you earn it.'
    ]));
    owned.concat(list.filter(function (charm) { return owned.indexOf(charm) === -1; }))
      .forEach(function (charm) { root.appendChild(charmCard(c, charm)); });
  };

  // The Charm's row under Equipment.
  S.charmRow = function (c, cls) {
    var charm = Game.Charms.worn(c);
    return el('div', { class: cls }, [
      el('span', { class: 'stat-name' }, ['Charm']),
      charm ? Game.UI.icon(charm.id, 48) : el('span', { class: 'icon48' }),
      el('span', { class: 'equip-slot-label' }, [charm ? charm.name : 'empty']),
      el('button', { class: 'button', onclick: function () { S.openTab('inventory', 'charms'); } }, [charm ? 'Change' : 'Choose'])
    ]);
  };

  // Gives the Charms the hero has earned and says so. Called at every save and screen change, so also for a hero
  // from an older save. Returns true when there were any.
  Game.UI.charmNews = function () {
    if (!Game.Charms || (Game.state && Game.state.battle)) return false; // after a fight, so nothing lies over it
    var got = Game.Charms.check(Game.state && Game.state.character);
    if (!got.length) return false;
    S.notify(got.length > 3
      ? 'You have earned ' + got.length + ' Charms. See Charms in your Inventory.'
      : got.map(function (charm) { return 'New Charm: ' + charm.name + '. ' + charm.effect; }).join('\n'));
    return true;
  };
})();

window.Game = Game;
