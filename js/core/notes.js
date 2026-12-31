// HeroRPG remake — Hunter's Notes, the bestiary (docs/SPEC-HUNTERS-NOTES.md). No DOM and no rng: nothing here
// changes a fight.
//
// character.notes = { monsters: { monsterId: { wins, champions, found: [itemId] } }, paid: { chapterId: true } }

var Game = window.Game || {};

Game.Notes = (function () {

  var GROUPS = [['common', 'Common'], ['uncommon', 'Uncommon'], ['rare', 'Rare']];
  var ROAD = 'road';

  function def(id) {
    return Game.Battle.getMonsterDef(id);
  }

  // ---------------- Chapters ----------------

  // One for each hunting area: its regular monsters, then its Lair's boss or its legend. Last, The Road.
  function chapters() {
    var legends = Game.Data.legends || [];
    var list = Game.Data.areas.filter(function (a) { return a.type === 'hunting'; }).map(function (a) {
      var ids = (a.monsters || []).slice();
      if (a.lair) ids.push(a.lair.monsterId);
      legends.forEach(function (legend) { if (legend.areaId === a.id) ids.push(legend.monsterId); });
      return { id: a.id, areaId: a.id, name: a.name, monsters: unique(ids) };
    });
    list.push({
      id: ROAD, areaId: null, name: 'The Road',
      monsters: Game.Data.monsters.filter(function (m) { return m.roaming && !m.legend; }).map(function (m) { return m.id; })
    });
    return list;
  }

  function unique(ids) {
    return ids.filter(function (id, at) { return ids.indexOf(id) === at && !!def(id); });
  }

  function chapter(id) {
    return chapters().filter(function (ch) { return ch.id === id; })[0] || null;
  }

  // Every monster that has a page, once.
  function allPages() {
    var ids = [];
    chapters().forEach(function (ch) { ids = ids.concat(ch.monsters); });
    return unique(ids);
  }

  // ---------------- The page ----------------

  // 'short' (boss, legend, thief), 'early' or 'regular'.
  function kind(m) {
    if (m.boss || m.legend || m.roaming) return 'short';
    return m.level <= BALANCE.NOTES_EARLY_LEVEL ? 'early' : 'regular';
  }

  function groupOf(chance) {
    return chance >= BALANCE.NOTES_COMMON ? 0 : chance >= BALANCE.NOTES_UNCOMMON ? 1 : 2;
  }

  // The wins that open each part of a monster's page; a group without drops is left out.
  function steps(m) {
    var table = BALANCE.NOTES_STEPS[kind(m)];
    var groups = [];
    GROUPS.forEach(function (g, i) {
      var drops = (m.drops || []).filter(function (d) { return groupOf(d.chance) === i; });
      if (drops.length) groups.push({ key: g[0], label: g[1], namesAt: table.drops[i][0], chancesAt: table.drops[i][1], drops: drops });
    });
    var short = kind(m) === 'short';
    return {
      fights: table.fights,
      groups: groups,
      masterWins: short ? BALANCE.NOTES_MASTER_SHORT : BALANCE.NOTES_MASTER_WINS,
      masterChampions: short ? 0 : BALANCE.NOTES_MASTER_CHAMPIONS
    };
  }

  function entry(c, id) {
    return (c.notes && c.notes.monsters && c.notes.monsters[id]) || null;
  }

  function isMet(c, id) {
    return !!entry(c, id);
  }

  // The wins at which the last step is reached.
  function fullAt(s) {
    return s.groups.reduce(function (most, g) { return Math.max(most, g.chancesAt); }, s.fights);
  }

  function isMastered(e, s) {
    return !!e && e.wins >= s.masterWins && (e.champions || 0) >= s.masterChampions;
  }

  // What the hero knows of a monster, for the screens: null for an unknown id.
  function known(c, id) {
    var m = def(id);
    if (!m) return null;
    var e = entry(c, id);
    var wins = (e && e.wins) || 0;
    var found = (e && e.found) || [];
    var s = steps(m);
    var all = [{ at: s.fights, what: 'how it fights' }];
    var groups = s.groups.map(function (g) {
      var word = g.label.toLowerCase();
      all.push({ at: g.namesAt, what: word + ' drops' });
      all.push({ at: g.chancesAt, what: 'chances of ' + word + ' drops' });
      return {
        key: g.key, label: g.label,
        drops: g.drops.map(function (d) {
          return {
            itemId: d.itemId, chance: d.chance,
            nameKnown: wins >= g.namesAt || found.indexOf(d.itemId) !== -1,
            chanceKnown: wins >= g.chancesAt
          };
        })
      };
    });
    var ahead = all.filter(function (x) { return x.at > wins; }).sort(function (a, b) { return a.at - b.at; });
    var next = ahead.length ? {
      at: ahead[0].at,
      what: ahead.filter(function (x) { return x.at === ahead[0].at; }).map(function (x) { return x.what; })
    } : null;
    return {
      id: id, monster: m, kind: kind(m), met: !!e, wins: wins, champions: (e && e.champions) || 0,
      fightsKnown: wins >= s.fights, groups: groups, next: next,
      full: !!e && wins >= fullAt(s), mastered: isMastered(e, s),
      masterWins: s.masterWins, masterChampions: s.masterChampions
    };
  }

  // ---------------- Rank and chapters ----------------

  function masteredCount(c) {
    return allPages().filter(function (id) { return isMastered(entry(c, id), steps(def(id))); }).length;
  }

  function rankCount(rank) {
    return rank.count === 'all' ? allPages().length : rank.count;
  }

  // The name of the hero's hunter rank, or null.
  function rank(c) {
    var n = masteredCount(c);
    var name = null;
    BALANCE.HUNTER_RANKS.forEach(function (r) { if (n >= rankCount(r)) name = r.name; });
    return name;
  }

  // { name, count } of the rank to come, or null.
  function nextRank(c) {
    var n = masteredCount(c);
    var r = BALANCE.HUNTER_RANKS.filter(function (x) { return n < rankCount(x); })[0];
    return r ? { name: r.name, count: rankCount(r) } : null;
  }

  function progress(c, ch) {
    var out = { total: ch.monsters.length, full: 0, mastered: 0, met: 0, complete: false };
    ch.monsters.forEach(function (id) {
      var view = known(c, id);
      if (view.met) out.met += 1;
      if (view.full) out.full += 1;
      if (view.mastered) out.mastered += 1;
    });
    out.complete = out.total > 0 && out.full === out.total;
    return out;
  }

  // The gold for a full chapter. The Road's area is the one the hero is in.
  function chapterGold(c, ch) {
    var area = Game.World.getArea(ch.areaId || c.currentLocation);
    if (!area || !Game.World.nonBossPool(area).length) return 0;
    return Math.round(BALANCE.NOTES_CHAPTER_FIGHTS * Game.Trip.fightGold(area));
  }

  // ---------------- What happens ----------------

  // The hero sees a monster: its page is there from now on.
  function meet(c, id) {
    if (!c.notes) c.notes = {};
    if (!c.notes.monsters) c.notes.monsters = {};
    if (!c.notes.paid) c.notes.paid = {};
    var e = c.notes.monsters[id] || (c.notes.monsters[id] = { wins: 0, champions: 0, found: [] });
    if (!e.found) e.found = [];
    return e;
  }

  function join(words) {
    return words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
  }

  // What this many more wins opened on the page.
  function gained(s, before, after) {
    function opened(at) { return before < at && after >= at; }
    var out = opened(s.fights) ? ['how it fights'] : [];
    s.groups.forEach(function (g) {
      var word = g.label.toLowerCase();
      if (opened(g.namesAt)) out.push(word + ' items');
      if (opened(g.chancesAt)) out.push('drop chances of ' + word + ' items');
    });
    return out;
  }

  // Counts a won fight and returns the news for the victory panel.
  function onWin(battle) {
    if (battle.arena) return [];
    var c = battle.player;
    var id = battle.monster.id;
    var m = def(id);
    if (!m) return [];
    var rankBefore = rank(c);
    var e = meet(c, id);
    var s = steps(m);
    var before = e.wins || 0;
    var wasMastered = isMastered(e, s);
    e.wins = before + 1;
    if (battle.monster.champion) e.champions = (e.champions || 0) + 1;
    [battle.pendingLoot, battle.pendingStolenLoot].forEach(function (itemId) {
      if (itemId && e.found.indexOf(itemId) === -1) e.found.push(itemId);
    });

    var lines = [];
    var parts = gained(s, before, e.wins);
    if (parts.length) lines.push(m.name + ': ' + join(parts) + '.');
    if (!wasMastered && isMastered(e, s)) lines.push(m.name + ' mastered. You write your own note about it.');

    chapters().forEach(function (ch) {
      if (ch.monsters.indexOf(id) === -1 || c.notes.paid[ch.id] || !progress(c, ch).complete) return;
      var gold = Game.Trip ? chapterGold(c, ch) : 0;
      if (!gold) return; // not paid: the next win there tries again
      c.notes.paid[ch.id] = true;
      Game.Character.addGold(c, gold);
      lines.push('Chapter complete: ' + ch.name + '. You receive ' + gold + ' gold.');
    });

    var rankNow = rank(c);
    if (rankNow && rankNow !== rankBefore) lines.push('New hunter rank: ' + rankNow + '.');
    return lines;
  }

  return {
    chapters: chapters,
    chapter: chapter,
    allPages: allPages,
    kind: kind,
    steps: steps,
    entry: entry,
    isMet: isMet,
    known: known,
    masteredCount: masteredCount,
    rank: rank,
    nextRank: nextRank,
    progress: progress,
    chapterGold: chapterGold,
    meet: meet,
    onWin: onWin
  };
})();

window.Game = Game;
