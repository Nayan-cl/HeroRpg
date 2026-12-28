// Eidolon screens (docs/SPEC-EIDOLONS.md section 9). Reads Game.Eidolons (section 8) and draws;
// the screen files only call in here. Names the player typed only ever reach the page as text nodes.

var Game = window.Game || {};

Game.UI = Game.UI || {};

Game.UI.Eidolons = (function () {

  var RANK_WORDS = ['', 'I Found', 'II Trusted', 'III Awakened'];
  var BACKDROP_WIDTH = 1672; // pixels of every area backdrop; `centre` is measured in them
  var openStories = {};      // id -> true: a redraw must not fold the stories away

  // The champion affixes in words, as js/core/battle.js announces them.
  var TRAITS = {
    vampiric: 'It drinks the blood it spills.',
    frenzied: 'It grows more savage with every action.',
    warded: 'The first hostile technique cast at it is swallowed whole.',
    venomous: 'Its bite carries a virulent poison.',
    hoarder: 'Expect richer plunder from its corpse.'
  };

  function el(tag, attrs, children) { return Game.Screens.el(tag, attrs, children); }
  function api() { return Game.Eidolons || null; }
  function defs() { return (Game.Data && Game.Data.eidolons) || []; }
  function monster(id) { return Game.Battle.getMonsterDef(id) || { name: id, level: 0 }; }
  function areaOf(id) { return Game.World.getArea(id) || { name: id, minLevel: 0 }; }
  function cap(word) { return word.charAt(0).toUpperCase() + word.slice(1); }

  function say(message) {
    if (!message) return;
    if (Game.UI.toast) Game.UI.toast(message); else alert(message);
  }

  function gift(c, effect) {
    return api() && api().gift ? api().gift(c, effect) : 0;
  }

  function redraw() { Game.Screens.navigate(Game.Screens.getCurrentScreen()); }

  // Runs one of bind/unbind/walk/rename, saves and redraws.
  function act(result, refresh) {
    if (result && result.message) say(result.message);
    if (result && result.ok && Game.persist) Game.persist();
    refresh();
  }

  function slotLevels() { return BALANCE.EIDOLON_SLOT_LEVELS || [10, 30, 50, 70]; }

  function picture(def, extraClass) {
    var w = def.figure.size[0], h = def.figure.size[1];
    var img = el('img', {
      class: 'eido-figure' + (extraClass ? ' ' + extraClass : ''),
      alt: '',
      width: w * 2,
      height: h * 2
    });
    img.onerror = function () { img.className = 'bscene-off'; };
    img.src = Game.UI.sceneSrc(def.id + '.png');
    return img;
  }

  // ---------- News card ----------

  function newsCard(root) {
    if (!api() || !api().news) return;
    var list = api().news();
    if (!list || !list.length) return;
    var card = el('div', { class: 'panel eido-news' });
    list.forEach(function (entry) {
      card.appendChild(el('div', { class: 'eido-news-entry' }, [
        Game.UI.icon(entry.id, 48),
        el('div', {}, [
          el('b', {}, [entry.title]),
          el('div', { class: 'smallfont' }, [entry.text])
        ])
      ]));
    });
    card.appendChild(el('div', { class: 'mt4' }, [
      el('button', { class: 'button eido-continue', onclick: function () { api().clearNews(); redraw(); } }, ['Continue'])
    ]));
    root.appendChild(card);
  }

  // ---------- Eidolons screen ----------

  function slotLine(c) {
    var slots = api().slots(c);
    var next = slotLevels().filter(function (lv) { return lv > c.level; })[0];
    var bound = c.eidolons.bound.length;
    var text = slots ? 'Slots used: ' + bound + ' of ' + slots + '.' : 'You have no slot for an Eidolon yet.';
    if (next) text += (slots ? ' The next slot opens at level ' : ' The first slot opens at level ') + next + '.';
    return text + ' You bind an Eidolon at a Spirit Shrine.';
  }

  function stepList(steps) {
    return el('ul', { class: 'eido-steps smallfont' }, steps.map(function (s) {
      var count = s.need > 1 ? ' (' + Math.min(s.have, s.need) + ' of ' + s.need + ')' : '';
      return el('li', { class: s.done ? 'eido-done' : 'eido-open' }, [(s.done ? '✓ ' : '○ ') + s.text + count]);
    }));
  }

  function storyList(def, owned, rank) {
    var told = def.memories.filter(function (m) { return rank >= 3 || (owned.memories || []).indexOf(m.area) !== -1; });
    if (!told.length) return null;
    var details = el('details', { class: 'eido-stories smallfont' }, [el('summary', {}, ['Stories told'])]);
    told.forEach(function (m) {
      details.appendChild(el('div', { class: 'mt4' }, [el('b', {}, [areaOf(m.area).name]), el('div', {}, [m.text])]));
    });
    if (rank >= 3) details.appendChild(el('div', { class: 'mt4' }, [def.rival.ending]));
    if (openStories[def.id]) details.setAttribute('open', 'open');
    details.addEventListener('toggle', function () { openStories[def.id] = !!details.open; });
    return details;
  }

  function nameForm(def, owned) {
    var input = el('input', {
      type: 'text',
      class: 'bginput eido-name-input',
      maxlength: BALANCE.EIDOLON_NAME_MAX || 16,
      placeholder: def.name,
      'aria-label': 'Name for ' + def.name
    });
    input.value = owned.name || '';
    function save() { act(api().rename(def.id, input.value), redraw); }
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); save(); }
    });
    return el('div', { class: 'eido-rename' }, [
      input,
      el('button', { class: 'button', onclick: save }, ['Save'])
    ]);
  }

  function foundCard(c, def) {
    var E = api();
    var owned = c.eidolons.owned[def.id];
    var rank = E.rank(c, def.id);
    var name = E.nameOf(c, def.id);
    var bound = E.isBound(c, def.id);
    var card = el('div', { class: 'eido-card' });

    card.appendChild(el('div', { class: 'eido-portrait' }, [
      picture(def, rank >= 3 ? 'eido-glow-' + def.element : '')
    ]));

    var body = el('div', { class: 'eido-body' });
    var title = [el('b', {}, [name])];
    if (name !== def.name) title.push(' (' + def.name + ')');
    body.appendChild(el('div', {}, title));
    body.appendChild(el('div', { class: 'tinyfont' }, [cap(def.element) + ' · from ' + areaOf(def.home).name + ' · Rank ' + RANK_WORDS[rank]]));
    body.appendChild(el('div', { class: 'smallfont mt4' }, [E.giftText(def, rank)]));
    body.appendChild(rank >= 3
      ? el('div', { class: 'smallfont' }, [def.second.text])
      : el('div', { class: 'tinyfont eido-later' }, ['At rank III: ' + def.second.text]));

    if (rank < 3) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, [el('b', {}, ['To reach rank ' + (rank === 1 ? 'II' : 'III')])]));
      var steps = rank === 1 ? E.trustSteps(c, def) : E.memorySteps(c, def);
      body.appendChild(stepList(steps));
      // The rival's line belongs to the last step, once both stories are told.
      if (rank === 2 && steps[0].done && steps[1].done) body.appendChild(el('div', { class: 'smallfont' }, [def.rival.waits]));
      if (!bound) body.appendChild(el('div', { class: 'tinyfont why-not' }, ['Progress only counts while it is bound.']));
    }
    var stories = storyList(def, owned, rank);
    if (stories) body.appendChild(stories);

    if (bound) {
      if (c.eidolons.walking === def.id) {
        body.appendChild(el('div', { class: 'smallfont mt4 eido-walking' }, ['Walks beside you.']));
      } else {
        body.appendChild(el('div', { class: 'mt4' }, [
          el('button', { class: 'button', onclick: function () { act(E.walk(def.id), redraw); } }, ['Walk with me'])
        ]));
      }
    }
    body.appendChild(nameForm(def, owned));
    card.appendChild(body);
    return card;
  }

  function lostCard(c, def) {
    var home = areaOf(def.home);
    var body = el('div', { class: 'eido-body' }, [el('b', {}, ['???'])]);
    if (c.level >= home.minLevel) {
      body.appendChild(el('div', { class: 'smallfont' }, ['Somewhere in ' + home.name + '.']));
      body.appendChild(stepList(api().signs(c, def)));
    } else {
      body.appendChild(el('div', { class: 'smallfont' }, ['Somewhere from level ' + home.minLevel]));
    }
    return el('div', { class: 'eido-card eido-lost' }, [
      el('div', { class: 'eido-portrait' }, [picture(def, 'eido-silhouette')]),
      body
    ]);
  }

  function group(root, title, cards, emptyText) {
    root.appendChild(el('div', { class: 'tcat mt8' }, [title]));
    var panel = el('div', { class: 'panel eido-grid' });
    cards.forEach(function (card) { panel.appendChild(card); });
    if (!cards.length) panel.appendChild(el('div', { class: 'smallfont' }, [emptyText]));
    root.appendChild(panel);
  }

  function renderScreen(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    newsCard(root);
    root.appendChild(el('div', { class: 'tcat' }, ['Eidolons']));
    if (!api() || !c || !c.eidolons) return;
    root.appendChild(el('div', { class: 'panel smallfont' }, [slotLine(c)]));

    var bound = [], resting = [], lost = [];
    defs().forEach(function (def) {
      if (!api().isOwned(c, def.id)) lost.push(def);
      else (api().isBound(c, def.id) ? bound : resting).push(def);
    });
    lost.sort(function (a, b) { return areaOf(a.home).minLevel - areaOf(b.home).minLevel; });

    group(root, 'With you', bound.map(function (d) { return foundCard(c, d); }), 'No Eidolon is bound to you.');
    group(root, 'Resting', resting.map(function (d) { return foundCard(c, d); }), 'None of your Eidolons is resting.');
    group(root, 'Not found yet', lost.map(function (d) { return lostCard(c, d); }), 'You have found them all.');
  }

  // ---------- Spirit Shrine ----------

  function shrineSection(body, c, refresh) {
    var E = api();
    if (!E || !c.eidolons) return;
    var owned = defs().filter(function (d) { return E.isOwned(c, d.id); });
    if (!owned.length) return;
    var slots = E.slots(c);
    var full = c.eidolons.bound.length >= slots;

    body.appendChild(el('div', { class: 'tcat2' }, ['Eidolons']));
    body.appendChild(el('div', { class: 'smallfont mt4 mb8' }, [
      'Slots used: ' + c.eidolons.bound.length + ' of ' + slots + '. Binding and unbinding are free.'
    ]));
    owned.forEach(function (def, idx) {
      var rank = E.rank(c, def.id);
      var bound = E.isBound(c, def.id);
      var text = el('div', { class: 'eido-shrine-text' }, [
        el('b', {}, [E.nameOf(c, def.id)]),
        el('div', { class: 'tinyfont' }, [E.giftText(def, rank) + (rank >= 3 ? ' ' + def.second.text : '')])
      ]);
      if (!bound && full) text.appendChild(el('div', { class: 'tinyfont why-not' }, ['All your slots are in use. Unbind another Eidolon first.']));
      body.appendChild(el('div', { class: 'stat-row eido-shrine-row alt' + (idx % 2) }, [
        Game.UI.icon(def.id, 48),
        text,
        el('button', {
          class: 'button',
          disabled: !bound && full ? 'disabled' : null,
          onclick: function () { act(bound ? E.unbind(def.id) : E.bind(def.id), refresh); }
        }, [bound ? 'Unbind' : 'Bind'])
      ]));
    });
  }

  // ---------- The hero with the walking Eidolon before the place's picture ----------

  // Null when nobody walks along (or the place has no picture), so the screen stays as it was.
  function companyView(c, area) {
    var data = Game.Data.battleScenes;
    if (!api() || !data || !c || !c.eidolons || !c.eidolons.walking || !area) return null;
    var def = api().get(c.eidolons.walking);
    var town = area.type === 'town';
    var place = town ? data.towns[area.id] : data.areas[area.id];
    var heroOf = Game.UI.BattleScene && Game.UI.BattleScene.heroPicture;
    if (!def || !place || !heroOf) return null;
    var hero = heroOf(c);

    var w = def.figure.size[0], h = def.figure.size[1], feet = def.figure.feet;
    // Art pixels from the hero's feet: the Eidolon stands one step behind, on the left.
    var at = -(hero.feet + (w - feet) + 2);
    var middle = Math.round((at - feet + hero.size[0] - hero.feet) / 2);

    var frame = el('div', { class: 'town-view company ' + (town ? 'company-town' : 'company-wild') });
    var group = el('div', { class: 'company-group' });

    var back = el('img', {
      class: 'company-back', alt: '',
      // Wild places set only the column; css/theme.css picks the row that keeps the ground underfoot.
      style: town ? 'object-position: ' + place.focus + ';' : '--x: ' + Math.round(place.centre / BACKDROP_WIDTH * 100) + '%;'
    });
    back.onerror = function () { frame.className = 'bscene-off'; };
    back.src = Game.UI.sceneSrc(place.file);

    function art(n) { return 'calc(var(--s) * ' + n + 'px)'; }
    function across(n) { return 'calc(50% + var(--s) * ' + (n - middle) + 'px)'; }
    function shadow(x, width) {
      group.appendChild(el('div', {
        class: 'company-shadow',
        style: 'left: ' + across(x - width / 2) + '; width: ' + art(width) + ';'
      }));
    }
    function sprite(file, x, size, lift, cls) {
      var img = el('img', {
        class: 'company-sprite ' + cls, alt: '',
        style: 'left: ' + across(x) + '; width: ' + art(size[0]) + '; height: ' + art(size[1]) + '; margin-bottom: ' + art(lift) + ';'
      });
      img.onerror = function () { group.className = 'bscene-off'; };
      img.src = Game.UI.sceneSrc(file);
      group.appendChild(img);
    }

    shadow(at, Math.round(w * 0.6));
    shadow(0, 30);
    sprite(def.id + '.png', at - feet, def.figure.size, def.figure.float,
      'company-eidolon' + (api().rank(c, def.id) >= 3 ? ' eido-glow-' + def.element : ''));
    sprite(hero.file, -hero.feet, hero.size, 0, 'company-hero');

    frame.appendChild(back);
    frame.appendChild(group);
    return frame;
  }

  // ---------- Hunting: choice, Champion, rival, drops ----------

  function pendingHunt(area) {
    var waiting = Game.World.pendingHunt ? Game.World.pendingHunt() : null;
    return waiting && area && waiting.areaId === area.id ? waiting : null;
  }

  // The panel that stands in place of the Hunt button. `done` takes what hunt() would return.
  function huntPanel(waiting, done) {
    var panel = el('div', { class: 'eido-hunt mt8' });
    if (waiting.choice) {
      panel.appendChild(el('div', {}, [el('b', {}, ['Choose your prey:'])]));
      var row = el('div', { class: 'eido-choices mt4' });
      waiting.choice.forEach(function (id) {
        var m = monster(id);
        row.appendChild(el('button', {
          class: 'button eido-choice',
          onclick: function () { done(Game.World.huntPick(id)); }
        }, [Game.UI.icon(id, 48), el('span', {}, [m.name + ', Lv ' + m.level])]));
      });
      panel.appendChild(row);
      return panel;
    }
    var found = waiting.champion;
    var m = monster(found.monsterId);
    panel.appendChild(el('div', { class: 'stat-row' }, [
      Game.UI.icon(found.monsterId, 48),
      el('div', {}, [
        el('b', {}, ['Champion ' + m.name]),
        el('div', { class: 'smallfont' }, ['Lv ' + m.level]),
        found.affix
          ? el('div', { class: 'smallfont' }, [el('b', {}, [cap(found.affix) + ': ']), TRAITS[found.affix] || ''])
          : null
      ])
    ]));
    panel.appendChild(el('div', { class: 'btn-row mt4' }, [
      el('button', { class: 'button', onclick: function () { done(Game.World.huntChampion(true)); } }, ['Fight']),
      el('button', { class: 'button', onclick: function () { done(Game.World.huntChampion(false)); } }, ['Let it pass'])
    ]));
    return panel;
  }

  // Null when no old rival waits here. `onBattle` runs once the fight has started.
  function rivalRow(c, onBattle) {
    var waiting = api() && api().rivalHere ? api().rivalHere(c) : null;
    if (!waiting) return null;
    var m = monster(waiting.monsterId);
    var cost = api().shardCost(waiting.def, 3);
    var short = cost - c.animaShards;
    return el('div', { class: 'stat-row eido-rival mt8' }, [
      Game.UI.icon(waiting.monsterId, 48),
      el('div', { class: 'eido-shrine-text' }, [
        el('b', {}, ['Champion ' + m.name]),
        ', Lv ' + m.level,
        el('div', { class: 'smallfont' }, ['This is ' + api().nameOf(c, waiting.def.id) + '’s old rival. Winning costs ' + cost + ' Anima Shards.']),
        short > 0 ? el('div', { class: 'tinyfont why-not' }, ['You need ' + short + ' more Anima Shard' + (short === 1 ? '' : 's') + '.']) : null
      ]),
      el('button', {
        class: 'button',
        disabled: short > 0 ? 'disabled' : null,
        onclick: function () {
          var battle = api().faceRival(waiting.def.id);
          if (Game.state.battle) onBattle();
          else if (battle) say(battle.message);
        }
      }, ['Face'])
    ]);
  }

  // What this monster can drop for this hero, or null without the gift. Each line is the listed
  // chance of a table that stops at its first hit, as the wiki shows it.
  function dropText(c, m) {
    if (!gift(c, 'lootSeen')) return null;
    var more = m.boss ? 0 : gift(c, 'lootMore');
    var limit = BALANCE.EIDOLON_DROP_CAP || 0.95;
    // Far beneath the hero only quest materials still drop.
    var beneath = c.level - m.level >= BALANCE.XP_LOOT_CUTOFF_LEVELS;
    var parts = [];
    (m.drops || []).forEach(function (d) {
      var quest = d.itemId.indexOf('quest_') === 0;
      if (beneath && !quest) return;
      if (quest && Game.Quests && !Game.Quests.materialStillUseful(c, d.itemId)) return;
      var chance = beneath ? d.chance : Math.max(d.chance, Math.min(limit, d.chance * (1 + more)));
      var item = Game.Inventory.getItem(d.itemId);
      parts.push((item ? item.name : d.itemId) + ' ' + Math.round(chance * 1000) / 10 + '%');
    });
    return parts.length ? 'Drops: ' + parts.join(', ') : 'Drops nothing for you.';
  }

  return {
    gift: gift,
    newsCard: newsCard,
    renderScreen: renderScreen,
    shrineSection: shrineSection,
    companyView: companyView,
    pendingHunt: pendingHunt,
    huntPanel: huntPanel,
    rivalRow: rivalRow,
    dropText: dropText
  };
})();

window.Game = Game;
