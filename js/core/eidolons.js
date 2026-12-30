// HeroRPG remake — Eidolons: finding, binding, ranks and gifts (docs/SPEC-EIDOLONS.md). No DOM.
// State is c.eidolons; data is js/data/eidolons.js. No gift does anything inside a fight.
// News is the only transient state here and is never saved.

var Game = window.Game || {};

Game.Eidolons = (function () {

  var NEWS_KEPT = 6; // [invented] docs/SPEC-EIDOLONS.md section 8
  var queue = [];
  var queueHero = null;

  function defs() {
    return Game.Data.eidolons || [];
  }

  function get(id) {
    var list = defs();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function ownedEntry(c, id) {
    return (c && c.eidolons && c.eidolons.owned[id]) || null;
  }

  function isOwned(c, id) {
    return !!ownedEntry(c, id);
  }

  function isBound(c, id) {
    return !!(c && c.eidolons && c.eidolons.bound.indexOf(id) !== -1);
  }

  function rank(c, id) {
    var o = ownedEntry(c, id);
    return o ? o.rank : 0;
  }

  function nameOf(c, id) {
    var o = ownedEntry(c, id);
    var def = get(id);
    return (o && o.name) || (def ? def.name : '');
  }

  function slots(c) {
    var level = (c && c.level) || 0;
    return BALANCE.EIDOLON_SLOT_LEVELS.filter(function (l) { return level >= l; }).length;
  }

  function inArena() {
    return !!(Game.Arena && Game.state && Game.Arena.activeRun());
  }

  function gift(c, effect) {
    if (!c || !c.eidolons || inArena()) return 0;
    var total = 0;
    c.eidolons.bound.forEach(function (id) {
      var def = get(id);
      var r = rank(c, id);
      if (!def || !r) return;
      if (def.gift.effect === effect) total += def.gift.values[r - 1];
      if (r >= 3 && def.second.effect === effect) total += def.second.value;
    });
    return total;
  }

  function giftText(def, r) {
    var i = Math.max(1, Math.min(3, r || 1)) - 1;
    return def.gift.text.split('{n}').join(def.gift.show[i]);
  }

  // ---------------- Names used in texts ----------------

  function areaDef(areaId) {
    var list = Game.Data.areas || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === areaId) return list[i];
    }
    return null;
  }

  function areaName(areaId) {
    var a = areaDef(areaId);
    return a ? a.name : areaId;
  }

  function monsterDef(monsterId) {
    var list = Game.Data.monsters || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === monsterId) return list[i];
    }
    return null;
  }

  function itemCount(c, itemId) {
    return (c.inventory || []).filter(function (id) { return id === itemId; }).length;
  }

  // Anima Shards that reaching this rank costs.
  function shardCost(def, toRank) {
    return def.shards[toRank - 2];
  }

  // The area's normal monsters (no bosses), for winEachKind.
  function kindsOf(areaId) {
    var a = areaDef(areaId);
    return ((a && a.monsters) || []).filter(function (id) {
      var m = monsterDef(id);
      return m && !m.boss;
    });
  }

  // ---------------- Deeds (spec section 6): one evaluator for find and trust ----------------

  function needOf(def, deed) {
    return deed.kind === 'winEachKind' ? kindsOf(def.home).length : deed.need;
  }

  // What the event does to the deed: true counts one, a number that many, false falls back to 0,
  // a string is a new different thing to count, null is nothing.
  function outcome(def, deed, ev) {
    var win = ev.type === 'win';
    var forage = ev.type === 'forage';
    var camp = ev.type === 'camp';
    function when(cond) { return cond ? true : null; }
    switch (deed.kind) {
      case 'winPlain': return when(win && !ev.items && !ev.techs);
      case 'winDodges': return win && ev.dodges ? ev.dodges : null;
      case 'winWounded': return when(win && ev.share < deed.at);
      case 'winEachKind':
        return win && ev.areaId === def.home && kindsOf(def.home).indexOf(ev.monsterId) !== -1 ? ev.monsterId : null;
      case 'winChampion': return when(win && ev.champion);
      case 'winStreak':
        if (camp || ev.type === 'inn' || ev.type === 'loss' || ev.type === 'flee') return false;
        return when(win);
      case 'winFast': return when(win && ev.rounds <= deed.at);
      case 'winFastStreak':
        if (ev.type === 'loss' || ev.type === 'flee') return false;
        return win ? ev.rounds <= deed.at : null;
      case 'winCrits': return win && ev.crits ? ev.crits : null;
      case 'winNoHealing': return when(win && !ev.healItems);
      case 'winAbove':
        return when(win && (ev.monsterLevel - ev.level >= deed.at || (ev.boss && ev.monsterLevel >= ev.level)));
      case 'winAreas': return win ? ev.areaId : null;
      case 'winLoot': return when(win && ev.dropped);
      case 'forageDouble': return when(forage && ev.found >= 2);
      case 'forageHeavy': return when(forage && ev.heavy >= deed.at);
      case 'forageAreas': return forage ? ev.areaId : null;
      case 'forageStreak': return forage ? ev.found > 0 : null;
      case 'camp': return when(camp);
      case 'campAreas': return camp ? ev.areaId : null;
      case 'campNoTent': return when(camp && ev.noTent);
      case 'campWounded': return when(camp && ev.share < deed.at);
      case 'townHeavy': return when(ev.type === 'travel' && ev.town && ev.heavy >= deed.at);
      default: return null;
    }
  }

  // `p` is { deed, seen }. `place` limits where it counts (a find deed); falling back works anywhere.
  function advance(def, deed, p, ev, place) {
    var need = needOf(def, deed);
    if (p.deed >= need) return; // done stays done
    var result = outcome(def, deed, ev);
    if (result === null) return;
    if (result === false) {
      p.deed = 0;
      return;
    }
    if (place && ev.areaId !== place) return;
    if (result === true) {
      p.deed += 1;
    } else if (typeof result === 'number') {
      p.deed = Math.min(need, p.deed + result);
    } else if (p.seen.indexOf(result) === -1) {
      p.seen.push(result);
      p.deed = p.seen.length;
    }
  }

  // ---------------- News ----------------

  function push(c, id, title, text) {
    if (queueHero !== c) {
      queue = [];
      queueHero = c;
    }
    var entry = { id: id, title: title, text: text };
    queue.push(entry);
    while (queue.length > NEWS_KEPT) queue.shift();
    return entry;
  }

  function news() {
    return queueHero && Game.state && queueHero === Game.state.character ? queue.slice() : [];
  }

  function clearNews() {
    queue = [];
  }

  // ---------------- Events ----------------

  function join(c, def) {
    c.eidolons.owned[def.id] = { rank: 1, name: '', deed: 0, seen: [], memories: [] };
    delete c.eidolons.signs[def.id];
    if (c.eidolons.bound.length < slots(c)) {
      c.eidolons.bound.push(def.id);
      if (!c.eidolons.walking) c.eidolons.walking = def.id;
    }
    return push(c, def.id, def.name + ' joins you', def.joined);
  }

  // Counts an event towards signs and trust deeds; returns the news it caused.
  function happen(c, ev) {
    var added = [];
    if (!c || !c.eidolons || inArena()) return added;
    if (ev.level === undefined) ev.level = c.level;
    defs().forEach(function (def) {
      var o = c.eidolons.owned[def.id];
      if (o) {
        if (o.rank === 1 && isBound(c, def.id)) advance(def, def.trust, o, ev, null);
        return;
      }
      if (ev.level < BALANCE.EIDOLON_MIN_LEVEL) return;
      var s = c.eidolons.signs[def.id] || { forage: 0, wins: 0, deed: 0, seen: [] };
      if (ev.areaId === def.home) {
        if (ev.type === 'forage') s.forage = Math.min(BALANCE.EIDOLON_SIGN_FORAGES, s.forage + 1);
        if (ev.type === 'win') s.wins = Math.min(BALANCE.EIDOLON_SIGN_WINS, s.wins + 1);
      }
      advance(def, def.find, s, ev, def.find.anywhere ? null : def.home);
      if (s.forage || s.wins || s.deed) c.eidolons.signs[def.id] = s;
      if (s.forage >= BALANCE.EIDOLON_SIGN_FORAGES && s.wins >= BALANCE.EIDOLON_SIGN_WINS &&
          s.deed >= needOf(def, def.find)) {
        added.push(join(c, def));
      }
    });
    return added;
  }

  function onForage(c, area, info) {
    return happen(c, { type: 'forage', areaId: area.id, found: info.found, heavy: info.heavy });
  }

  // Offering and shards are handed over at a camp in the home area, once the trust deed is done.
  function onCamp(c, area, info) {
    var added = happen(c, { type: 'camp', areaId: area.id, share: info.share, noTent: info.noTent });
    if (!c || !c.eidolons || inArena()) return added;
    c.eidolons.bound.forEach(function (id) {
      var def = get(id);
      var o = ownedEntry(c, id);
      if (!def || !o || o.rank !== 1 || area.id !== def.home) return;
      if (o.deed < needOf(def, def.trust) || itemCount(c, def.offering.itemId) < def.offering.count ||
          c.animaShards < shardCost(def, 2)) return;
      for (var i = 0; i < def.offering.count; i++) Game.Inventory.removeFromInventory(c, def.offering.itemId);
      c.animaShards -= shardCost(def, 2);
      o.rank = 2;
      added.push(push(c, id, nameOf(c, id) + ' trusts you', 'Your gift and ' + shardCost(def, 2) + ' Anima Shards are taken. ' + giftText(def, 2)));
    });
    return added;
  }

  function onInn(c) {
    return happen(c, { type: 'inn', areaId: c.currentLocation });
  }

  function onLoss(c) {
    return happen(c, { type: 'loss', areaId: c.currentLocation });
  }

  function onFlee(c) {
    return happen(c, { type: 'flee', areaId: c.currentLocation });
  }

  function carriedShare(c) {
    return Game.Inventory.currentWeight(c) / Game.Inventory.carryCapacity(c);
  }

  function onTravel(c, area) {
    var added = happen(c, { type: 'travel', areaId: area.id, town: area.type === 'town', heavy: carriedShare(c) });
    if (!c || !c.eidolons || inArena()) return added;
    c.eidolons.bound.forEach(function (id) {
      var def = get(id);
      var o = ownedEntry(c, id);
      if (!def || !o || o.rank !== 2) return;
      def.memories.forEach(function (m) {
        if (m.area !== area.id || o.memories.indexOf(m.area) !== -1) return;
        o.memories.push(m.area);
        added.push(push(c, id, nameOf(c, id) + ' remembers', m.text));
        if (o.memories.length === def.memories.length) {
          added.push(push(c, id, nameOf(c, id) + ' has a score to settle', def.rival.waits));
        }
      });
    });
    return added;
  }

  // Health after a won fight, and a Haunting that fades. Returns log lines.
  // No line may look like one js/ui/battlescene.js parseLine reads.
  function afterFight(c, champion) {
    var lines = [];
    var haunted = !!(Game.Character && Game.Character.hasAffliction && Game.Character.hasAffliction(c, 'haunting'));
    var share = (champion && gift(c, 'championHeal')) || gift(c, 'winHeal');
    if (share > 0) {
      var heal = Math.max(1, Math.round(c.hitPointsMax * share));
      if (haunted) heal = Math.max(1, Math.round(heal * BALANCE.HAUNTING_HEAL_MULT));
      var gained = Math.max(0, Math.min(c.hitPointsMax, c.hitPoints + heal) - c.hitPoints);
      if (gained > 0) {
        c.hitPoints += gained;
        lines.push('You get back ' + gained + ' HP after the fight.');
      }
    }
    var fades = gift(c, 'hauntingFades');
    if (haunted && fades > 0) {
      c.eidolons.hauntWins += 1;
      if (c.eidolons.hauntWins >= fades) {
        Game.Character.removeAffliction(c, 'haunting');
        c.eidolons.hauntWins = 0;
        lines.push('The Haunting washes away.');
      }
    } else {
      c.eidolons.hauntWins = 0;
    }
    return lines;
  }

  function onWin(battle) {
    var c = battle.player;
    if (!c || !c.eidolons || battle.arena || inArena()) return [];
    var monster = battle.monster;
    var facts = battle.facts;
    var share = c.hitPoints / c.hitPointsMax; // before any healing
    var lines = afterFight(c, !!monster.champion);
    var added = happen(c, {
      type: 'win', areaId: c.currentLocation, level: battle.levelAtWin || c.level, share: share,
      monsterId: monster.id, monsterLevel: monster.level, champion: !!monster.champion, boss: !!monster.boss,
      items: facts.items, healItems: facts.healItems, techs: facts.techs, dodges: facts.dodges,
      crits: facts.crits, rounds: facts.rounds, dropped: !!battle.pendingLoot
    });
    var id = battle.eidolonRival;
    var def = id && get(id);
    var o = def && ownedEntry(c, id);
    if (o && o.rank === 2 && isBound(c, id) && o.memories.length === def.memories.length &&
        def.rival.monsterId === monster.id) {
      // Checked when the fight began; a technique cast in the fight may have spent a few since.
      var paid = Math.min(c.animaShards, shardCost(def, 3));
      c.animaShards -= paid;
      o.rank = 3;
      added.push(push(c, id, nameOf(c, id) + ' is whole again',
        def.rival.ending + ' It takes ' + paid + ' Anima Shards. ' + def.second.text));
    }
    return lines.concat(added.map(function (n) { return n.title + '!'; }));
  }

  // ---------------- Progress shown to the player ----------------

  function step(text, have, need) {
    var h = Math.min(have, need);
    return { text: text, have: h, need: need, done: h >= need };
  }

  function signs(c, def) {
    var owned = isOwned(c, def.id);
    var s = (c && c.eidolons && c.eidolons.signs[def.id]) || { forage: 0, wins: 0, deed: 0 };
    var need = needOf(def, def.find);
    return [
      step('Find something here', owned ? BALANCE.EIDOLON_SIGN_FORAGES : s.forage, BALANCE.EIDOLON_SIGN_FORAGES),
      step('Win fights here', owned ? BALANCE.EIDOLON_SIGN_WINS : s.wins, BALANCE.EIDOLON_SIGN_WINS),
      step(def.find.text, owned ? need : s.deed, need)
    ];
  }

  function shardStep(c, def, toRank, past) {
    var cost = shardCost(def, toRank);
    return step('Carry ' + cost + ' Anima Shards', past ? cost : c.animaShards, cost);
  }

  function trustSteps(c, def) {
    var o = ownedEntry(c, def.id);
    var past = !!o && o.rank >= 2;
    var item = Game.Inventory.getItem(def.offering.itemId);
    var count = def.offering.count;
    var need = needOf(def, def.trust);
    var itemName = (item ? item.name : def.offering.itemId) + (count > 1 ? 's' : '');
    return [
      step('Carry ' + count + ' ' + itemName, past ? count : itemCount(c, def.offering.itemId), count),
      step(def.trust.text, past ? need : (o ? o.deed : 0), need),
      shardStep(c, def, 2, past),
      step('Then camp in ' + areaName(def.home) + ' with everything ready', past ? 1 : 0, 1)
    ];
  }

  function memorySteps(c, def) {
    var o = ownedEntry(c, def.id);
    var past = !!o && o.rank >= 3;
    var out = def.memories.map(function (m) {
      var told = past || (!!o && o.memories.indexOf(m.area) !== -1);
      return step('Take it to ' + areaName(m.area), told ? 1 : 0, 1);
    });
    out.push(shardStep(c, def, 3, past));
    var rival = monsterDef(def.rival.monsterId);
    out.push(step('Defeat Champion ' + (rival ? rival.name : def.rival.monsterId) + ' in ' + areaName(def.rival.area),
      past ? 1 : 0, 1));
    return out;
  }

  // ---------------- Binding, walking, naming ----------------

  function done(message) {
    if (Game.persist) Game.persist();
    return { ok: true, message: message };
  }

  function refuse(message) {
    return { ok: false, message: message };
  }

  // Why binding can't be changed now, or null.
  function shrineRefusal(c) {
    if (!c || !c.eidolons) return 'No character.';
    if (Game.state.battle) return 'You cannot do that during a battle.';
    if (inArena()) return 'You cannot do that during a run.';
    if (!Game.World || !Game.World.getFacility(Game.World.currentArea(), 'shrine')) return 'There is no Spirit Shrine here.';
    return null;
  }

  function bind(id) {
    var c = Game.state.character;
    var refusal = shrineRefusal(c);
    if (refusal) return refuse(refusal);
    if (!isOwned(c, id)) return refuse('That Eidolon is not with you yet.');
    if (isBound(c, id)) return refuse(nameOf(c, id) + ' is already bound to you.');
    if (c.eidolons.bound.length >= slots(c)) return refuse('You cannot bind another Eidolon yet. Unbind one first.');
    c.eidolons.bound.push(id);
    if (!c.eidolons.walking) c.eidolons.walking = id;
    return done('You bind ' + nameOf(c, id) + '.');
  }

  function unbind(id) {
    var c = Game.state.character;
    var refusal = shrineRefusal(c);
    if (refusal) return refuse(refusal);
    if (!isBound(c, id)) return refuse('That Eidolon is not bound.');
    c.eidolons.bound.splice(c.eidolons.bound.indexOf(id), 1);
    if (c.eidolons.walking === id) c.eidolons.walking = c.eidolons.bound[0] || null;
    if (get(id).gift.effect === 'hauntingFades') c.eidolons.hauntWins = 0;
    return done('You unbind ' + nameOf(c, id) + '.');
  }

  function walk(id) {
    var c = Game.state.character;
    if (!c || !c.eidolons) return refuse('No character.');
    if (Game.state.battle) return refuse('You cannot do that during a battle.');
    if (!isBound(c, id)) return refuse('Only a bound Eidolon can walk beside you.');
    c.eidolons.walking = id;
    return done(nameOf(c, id) + ' now walks beside you.');
  }

  function rename(id, name) {
    var c = Game.state.character;
    if (!c || !c.eidolons) return refuse('No character.');
    if (Game.state.battle) return refuse('You cannot do that during a battle.');
    var o = ownedEntry(c, id);
    if (!o) return refuse('That Eidolon is not with you yet.');
    o.name = String(name === undefined || name === null ? '' : name)
      .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, '')
      .trim().slice(0, BALANCE.EIDOLON_NAME_MAX).trim();
    return done(o.name ? 'You name it ' + o.name + '.' : get(id).name + ' keeps its own name.');
  }

  // ---------------- The rival ----------------

  function rivalReady(c, id) {
    var def = get(id);
    var o = ownedEntry(c, id);
    return !!(def && o && o.rank === 2 && isBound(c, id) && o.memories.length === def.memories.length &&
      def.rival.area === c.currentLocation);
  }

  function rivalHere(c) {
    if (!c || !c.eidolons || inArena()) return null;
    var ids = c.eidolons.bound;
    for (var i = 0; i < ids.length; i++) {
      if (rivalReady(c, ids[i])) return { def: get(ids[i]), monsterId: get(ids[i]).rival.monsterId };
    }
    return null;
  }

  function faceRival(id) {
    var c = Game.state.character;
    if (!c || !c.eidolons || Game.state.battle || inArena() || !rivalReady(c, id)) return null;
    if (c.animaShards < shardCost(get(id), 3)) return null;
    return Game.Battle.start(get(id).rival.monsterId, { champion: true, eidolonRival: id });
  }

  // The offering's material keeps dropping while its Eidolon is at rank I.
  function needsMaterial(c, itemId) {
    return defs().some(function (def) {
      return def.offering.itemId === itemId && rank(c, def.id) === 1;
    });
  }

  return {
    get: get, isOwned: isOwned, isBound: isBound, rank: rank, nameOf: nameOf, slots: slots,
    gift: gift, giftText: giftText, shardCost: shardCost,
    signs: signs, trustSteps: trustSteps, memorySteps: memorySteps,
    bind: bind, unbind: unbind, walk: walk, rename: rename,
    rivalHere: rivalHere, faceRival: faceRival, needsMaterial: needsMaterial,
    news: news, clearNews: clearNews,
    onForage: onForage, onCamp: onCamp, onInn: onInn, onTravel: onTravel,
    onWin: onWin, onLoss: onLoss, onFlee: onFlee
  };
})();

window.Game = Game;
