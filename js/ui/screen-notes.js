// Hunter's Notes, the Journal's Notes tab (docs/SPEC-HUNTERS-NOTES.md): chapters, a chapter and a monster's page.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;

  // Art pixels to screen pixels: one scale for all, so small monsters stay smaller than giants, made less only
  // where a figure would not fit. [invented]
  var CELL_FIGURE = { scale: 1.2, width: 130, height: 100 };
  var PAGE_FIGURE = { scale: 2.6, width: 290, height: 200 };

  var view = { hero: null, chapterId: null, monsterId: null };

  function reset() {
    view.chapterId = null;
    view.monsterId = null;
  }

  function show(chapterId, monsterId) {
    view.chapterId = chapterId;
    view.monsterId = monsterId;
    S.navigate('journal');
    if (window.scrollTo) window.scrollTo(0, 0);
  }

  function renderNotes(body, c) {
    if (view.hero !== c) { reset(); view.hero = c; }
    var ch = view.chapterId ? Game.Notes.chapter(view.chapterId) : null;
    if (!ch) return chapterList(body, c);
    if (view.monsterId && ch.monsters.indexOf(view.monsterId) !== -1) return monsterPage(body, c, ch);
    return chapterPage(body, c, ch);
  }

  // ---------- Pictures ----------

  // The area a chapter is drawn in; The Road's is the hero's hunting area, else the first.
  function areaOf(c, ch) {
    if (ch.areaId) return Game.World.getArea(ch.areaId);
    var here = Game.World.getArea(c.currentLocation);
    if (here && here.type === 'hunting') return here;
    return Game.Data.areas.filter(function (a) { return a.type === 'hunting'; })[0];
  }

  function picture(cls, file) {
    var img = el('img', { class: cls, alt: '' });
    img.onerror = function () { img.className = 'bscene-off'; };
    img.src = Game.UI.sceneSrc(file);
    return img;
  }

  // The monster's battle figure on the backdrop of the chapter.
  function scene(c, ch, monsterId, cls, room, unmet) {
    var data = Game.Data.battleScenes;
    var backdrop = data && data.areas[areaOf(c, ch).id];
    var art = data && data.monsters[monsterId];
    var figure;
    if (art) {
      var scale = Math.min(room.scale, room.width / art.size[0], room.height / art.size[1]);
      figure = picture('notes-figure', art.file);
      figure.setAttribute('style', 'width:' + Math.round(art.size[0] * scale) + 'px;');
    } else {
      figure = Game.UI.icon(monsterId, 48);
    }
    if (unmet) figure.className += ' notes-unmet';
    return el('span', { class: cls }, [backdrop ? picture('notes-back', backdrop.file) : null, figure]);
  }

  // ---------- Chapters ----------

  function rankLine(c) {
    var name = Game.Notes.rank(c);
    var next = Game.Notes.nextRank(c);
    var n = Game.Notes.masteredCount(c);
    return el('div', { class: 'smallfont' }, [
      el('b', {}, [name ? 'Rank: ' + name + '.' : 'No hunter rank yet.']),
      ' ' + n + (n === 1 ? ' monster' : ' monsters') + ' mastered' + (next ? ', ' + next.name + ' at ' + next.count + '.' : '.')
    ]);
  }

  function chapterList(body, c) {
    body.appendChild(rankLine(c));
    var ahead = 0;
    Game.Notes.chapters().forEach(function (ch) {
      var done = Game.Notes.progress(c, ch);
      var area = ch.areaId && Game.World.getArea(ch.areaId);
      if (area && area.minLevel > c.level && !done.met) { ahead += 1; return; }
      var art = S.placePicture(areaOf(c, ch));
      body.appendChild(el('button', {
        class: 'notes-chapter', type: 'button',
        onclick: function () { show(ch.id, null); }
      }, [
        art ? el('span', { class: 'notes-banner' }, [art]) : null,
        el('span', { class: 'notes-chapter-text' }, [
          el('b', {}, [ch.name]),
          done.complete ? el('b', { class: 'notes-complete' }, [' Complete']) : null,
          el('span', { class: 'notes-line' }, ['Pages full: ' + done.full + ' of ' + done.total + '. Mastered: ' + done.mastered]),
          el('span', { class: 'notes-bar' }, [el('span', { style: 'width:' + Math.round(done.full / done.total * 100) + '%;' })])
        ])
      ]));
    });
    if (ahead) {
      body.appendChild(el('div', { class: 'smallfont notes-ahead' }, [ahead + (ahead === 1 ? ' more chapter opens' : ' more chapters open') + ' as you travel.']));
    }
  }

  // ---------- One chapter ----------

  function back(label, chapterId) {
    return el('button', { class: 'button notes-back-button', type: 'button', onclick: function () { show(chapterId, null); } }, ['‹ ' + label]);
  }

  function unmetLine(m) {
    if (m.legend) return 'A legend';
    if (m.boss) return 'Boss of the Lair';
    return 'Level ' + m.level;
  }

  function stateLine(known) {
    if (known.mastered) return 'Mastered';
    var wins = known.wins + (known.wins === 1 ? ' win' : ' wins');
    if (known.full) return 'Page full, ' + wins;
    return wins;
  }

  function chapterPage(body, c, ch) {
    body.appendChild(back('All chapters', null));
    body.appendChild(el('div', { class: 'notes-title' }, [ch.name]));
    body.appendChild(el('div', { class: 'smallfont' }, [
      'Fill every page for a gold reward. Every Mastered stamp counts towards your next hunter rank.'
    ]));
    body.appendChild(el('div', { class: 'notes-grid' }, ch.monsters.map(function (id) {
      var known = Game.Notes.known(c, id);
      return el('button', {
        class: 'notes-cell', type: 'button',
        onclick: function () { show(ch.id, id); }
      }, [
        scene(c, ch, id, 'notes-scene', CELL_FIGURE, !known.met),
        el('b', { class: 'notes-line' }, [known.met ? known.monster.name : 'Not met yet']),
        el('span', { class: 'notes-line' + (known.mastered ? ' notes-gold' : '') }, [known.met ? stateLine(known) : unmetLine(known.monster)])
      ]);
    })));
  }

  // ---------- A monster's page ----------

  function fightLines(m) {
    var lines = (m.techs || []).map(function (techId) {
      var tech = Game.Data.techs.filter(function (t) { return t.id === techId; })[0];
      return tech ? tech.name + ': ' + tech.desc : null;
    }).filter(function (line) { return !!line; });
    var answer = ' Defend halves it, and a hard enough hit interrupts it.';
    var habit = {
      telegraph: 'It winds up a heavy blow.' + answer,
      caster: 'It uses its techniques more often than most, and winds up a heavy blow.' + answer,
      enrage: 'It winds up a heavy blow, more often when badly hurt.' + answer,
      relentless: 'It gathers force for a heavy blow and keeps fighting meanwhile.' + answer,
      reactive: 'It winds up a heavy blow, and may hold it back while you defend.' + answer,
      guardian: 'At times it raises its guard instead of attacking, which halves your next blow.'
    }[m.behavior];
    if (habit) lines.push(habit);
    return lines.length ? lines : ['It only uses plain attacks.'];
  }

  function percent(chance) {
    return Math.round(chance * 1000) / 10 + '%';
  }

  function dropRow(group, drop) {
    var item = drop.nameKnown ? Game.Inventory.getItem(drop.itemId) : null;
    return el('div', { class: 'notes-drop' + (item ? '' : ' notes-dim') }, [
      item ? Game.UI.icon(drop.itemId) : el('span', { class: 'notes-unknown', 'aria-hidden': 'true' }, ['?']),
      el('span', { class: 'notes-drop-name' }, [item ? item.name : group.label + ' item']),
      el('span', { class: 'notes-chance' }, [drop.chanceKnown ? percent(drop.chance) : item ? '?%' : ''])
    ]);
  }

  function traitsLine(list) {
    return list.length ? list.join(', ') : 'Nothing';
  }

  function monsterPage(body, c, ch) {
    var known = Game.Notes.known(c, view.monsterId);
    var m = known.monster;
    body.appendChild(back(ch.name, ch.id));
    var hero = el('div', { class: 'notes-hero' }, [scene(c, ch, m.id, 'notes-scene', PAGE_FIGURE, !known.met)]);
    if (known.mastered) hero.appendChild(el('div', { class: 'notes-stamp' }, ['Mastered']));
    body.appendChild(hero);
    var page = el('div', { class: 'notes-page' });
    body.appendChild(page);
    page.appendChild(el('div', { class: 'notes-title' }, [known.met ? m.name : 'Not met yet']));
    if (!known.met) {
      page.appendChild(el('p', {}, [m.legend ? 'A legend is told of something in this land.'
        : m.boss ? 'Something large rules a Lair here. Find it.'
          : 'Something around level ' + m.level + (ch.areaId ? ' lives here.' : ' waits on the roads.')]));
      return;
    }
    var traits = Game.Battle.elementTraits(m);
    page.appendChild(el('p', {}, ['Level ' + m.level + '. Element: ', el('b', {}, [m.element || 'None'])]));
    page.appendChild(el('p', {}, ['Weak to: ', el('b', {}, [traitsLine(traits.weak)]), '. Resists: ', el('b', {}, [traitsLine(traits.resists)]), '.']));
    page.appendChild(el('p', {}, [m.desc]));

    page.appendChild(el('div', { class: 'notes-head' }, ['How it fights']));
    if (known.fightsKnown) fightLines(m).forEach(function (line) { page.appendChild(el('p', {}, [line])); });
    else page.appendChild(el('p', { class: 'notes-dim' }, ['You have not seen enough of it yet.']));

    if (known.groups.length) page.appendChild(el('div', { class: 'notes-head' }, ['What it drops']));
    known.groups.forEach(function (group) {
      group.drops.forEach(function (drop) { page.appendChild(dropRow(group, drop)); });
    });

    if (known.next) {
      page.appendChild(el('div', { class: 'notes-hint' }, [
        el('b', {}, ['At ' + known.next.at + (known.next.at === 1 ? ' win:' : ' wins:')]), ' ' + known.next.what.join(' and ') + '.'
      ]));
    }
    if (known.wins > 0) {
      page.appendChild(el('div', { class: 'notes-head' }, ['Your record']));
      page.appendChild(el('p', {}, ['Wins: ', el('b', {}, [String(known.wins)])]));
      if (known.masterChampions) page.appendChild(el('p', {}, ['Champions beaten: ', el('b', {}, [String(known.champions)])]));
    }
    if (!known.mastered && !known.next) {
      page.appendChild(el('div', { class: 'notes-hint' }, [
        el('b', {}, ['To master it:']),
        ' ' + (known.masterChampions
          ? known.masterWins + ' wins, ' + known.masterChampions + ' of them against a Champion'
          : 'beat it ' + known.masterWins + ' times') + '. You then write your own note about it.'
      ]));
    }
    var note = known.mastered && (Game.Data.hunterNotes || {})[m.id];
    if (note) {
      page.appendChild(el('div', { class: 'notes-head' }, ['Your own note']));
      page.appendChild(el('p', { class: 'notes-own' }, [note]));
    }
  }

  S.renderNotes = renderNotes;
  S.resetNotes = reset;
})();

window.Game = Game;
