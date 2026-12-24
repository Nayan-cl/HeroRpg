// HeroRPG remake — the Colosseum run (docs/SPEC-ENDGAME-LOOP.md sections 3-7, 9.1). No DOM.
// The run lives in Game.state.arena: never saved (js/core/save.js), and only valid while its hero is
// the current character (A1). Between fights the won battle stays in Game.state.battle (A2).

var Game = window.Game || {};

Game.Arena = (function () {

  var TOTAL_FIGHTS = BALANCE.ARENA_CHAMPION_FIGHTS + BALANCE.ARENA_BOSSES.length;

  function run() {
    var r = Game.state && Game.state.arena;
    return (r && r.hero === Game.state.character) ? r : null;
  }

  function activeRun() {
    var r = run();
    return (r && r.phase === 'active') ? r : null;
  }

  function atColosseum(c) {
    var areas = Game.Data.areas || [];
    for (var i = 0; i < areas.length; i++) {
      if (areas[i].id !== c.currentLocation) continue;
      return (areas[i].facilities || []).some(function (f) { return f.type === 'colosseum'; });
    }
    return false;
  }

  function access(c) {
    if (!c) return { ok: false, message: 'No character.' };
    var missing = [];
    if (c.level < BALANCE.ARENA_MIN_LEVEL) missing.push('Level ' + BALANCE.ARENA_MIN_LEVEL);
    var entry = c.quests && c.quests[BALANCE.ARENA_ENTRY_QUEST];
    if (!entry || entry.status !== 'completed') {
      var quest = (Game.Data.quests || []).filter(function (q) { return q.id === BALANCE.ARENA_ENTRY_QUEST; })[0];
      missing.push('the quest "' + (quest ? quest.name : BALANCE.ARENA_ENTRY_QUEST) + '" completed');
    }
    if (missing.length) return { ok: false, message: 'The Colosseum gate requires ' + missing.join(' and ') + '.' };
    return { ok: true, message: 'The Colosseum gate is open to you.' };
  }

  function highestOpenTier(c) {
    return (c.ascensionHigh || 0) + 1;
  }

  function tierMult(tier) {
    return 1 + BALANCE.ASCENSION_STEP * (tier - 1);
  }

  function opponents(r) {
    return r.champions.concat(BALANCE.ARENA_BOSSES);
  }

  function suppliesLeft(itemId) {
    var r = run();
    return (r && Object.prototype.hasOwnProperty.call(r.supplies, itemId)) ? r.supplies[itemId] : 0;
  }

  function suppliesTotal() {
    var r = run(), total = 0;
    if (!r) return 0;
    for (var id in r.supplies) {
      if (Object.prototype.hasOwnProperty.call(r.supplies, id)) total += r.supplies[id];
    }
    return total;
  }

  function supplyRefusal(c, supplies) {
    var total = 0;
    for (var id in supplies) {
      if (!Object.prototype.hasOwnProperty.call(supplies, id)) continue;
      var count = supplies[id];
      if (!(typeof count === 'number' && count > 0 && count % 1 === 0)) return 'Supply counts must be whole numbers above zero.';
      var item = Game.Inventory.getItem(id);
      if (!item || !item.combatUsable) return 'Only items usable in combat can be taken as supplies.';
      var carried = c.inventory.filter(function (x) { return x === id; }).length;
      if (count > carried) return 'You only carry ' + carried + ' of ' + item.name + '.';
      total += count;
    }
    if (total > BALANCE.ARENA_SUPPLY_LIMIT) return 'A run allows at most ' + BALANCE.ARENA_SUPPLY_LIMIT + ' supplies.';
    return null;
  }

  function startFight(r, number) {
    r.fight = number;
    var options = { arena: { scale: tierMult(r.tier) } };
    if (number <= BALANCE.ARENA_CHAMPION_FIGHTS) options.champion = true;
    return Game.Battle.start(opponents(r)[number - 1], options);
  }

  function start(tier, supplies) {
    var c = Game.state.character;
    function refuse(message) { return { ok: false, message: message, battle: null }; }
    if (!c) return refuse('No character.');
    if (Game.state.battle) return refuse('You cannot start a run during a battle.');
    if (activeRun()) return refuse('A run is already under way.');
    if (!atColosseum(c)) return refuse('There is no Colosseum here.');
    var gate = access(c);
    if (!gate.ok) return refuse(gate.message);
    if (!(typeof tier === 'number' && tier % 1 === 0 && tier >= 1 && tier <= highestOpenTier(c))) {
      return refuse('That tier is not open to you yet.');
    }
    if (c.hitPoints <= 0) return refuse('You are in no shape to fight.');
    if (c.energy <= 0) return refuse('You have no Energy left to fight with.');
    supplies = supplies || {};
    var refusal = supplyRefusal(c, supplies);
    if (refusal) return refuse(refusal);

    var pool = BALANCE.ARENA_CHAMPION_POOL.slice();
    var champions = [];
    while (champions.length < BALANCE.ARENA_CHAMPION_FIGHTS && pool.length) {
      champions.push(pool.splice(Math.floor(Game.Battle._rng() * pool.length), 1)[0]);
    }
    var copy = {};
    for (var id in supplies) {
      if (Object.prototype.hasOwnProperty.call(supplies, id)) copy[id] = supplies[id];
    }
    var r = {
      hero: c, tier: tier, phase: 'active', fight: 0, fightsWon: 0, supplies: copy,
      companions: c.companion ? 1 : 0, champions: champions, result: null
    };
    var oldMax = c.hitPointsMax;
    Game.state.arena = r;
    Game.Character.recalcDerived(c); // a worn Relic's max HP applies from here
    if (c.hitPointsMax > oldMax) c.hitPoints += c.hitPointsMax - oldMax;
    var battle = startFight(r, 1);
    return { ok: true, message: 'The gate closes behind you.', battle: battle };
  }

  // The won battle the run is waiting on, or null.
  function wonBattle() {
    var battle = Game.state.battle;
    return (activeRun() && battle && battle.phase === 'won') ? battle : null;
  }

  function nextFight() {
    var r = activeRun();
    if (!wonBattle() || r.fight >= TOTAL_FIGHTS) {
      return { ok: false, message: 'There is no next fight to start.', battle: null };
    }
    var battle = startFight(r, r.fight + 1);
    return { ok: true, message: 'The next opponent enters.', battle: battle };
  }

  function leave() {
    if (!wonBattle()) return { ok: false, message: 'You can only leave between fights.' };
    finish(activeRun(), 'left');
    if (Game.persist) Game.persist();
    return { ok: true, message: 'You leave the Colosseum.' };
  }

  function close() {
    var r = run();
    var battle = Game.state.battle;
    if (!r || r.phase === 'active' || (battle && battle.phase === 'active')) {
      return { ok: false, message: 'There is no finished run to close.' };
    }
    Game.Battle.endBattle();
    delete Game.state.arena;
    if (Game.persist) Game.persist();
    return { ok: true, message: '' };
  }

  // Monster damage multiplier in a given round (section 4: the crowd loses patience).
  function impatienceAt(round) {
    return 1 + BALANCE.ARENA_IMPATIENCE_STEP * Math.max(0, round - BALANCE.ARENA_PATIENCE_ROUNDS);
  }

  function impatience(battle) {
    return battle && battle.arena ? impatienceAt(battle.round) : 1;
  }

  // Section 4: what a Bind costs in this run. Every companion the run has already seen, the one
  // brought along included, makes the next one dearer.
  function bindCost(baseCost) {
    var r = activeRun();
    return r ? baseCost + BALANCE.ARENA_REBIND_COST_STEP * r.companions : baseCost;
  }

  function recoveryFraction(c) {
    return BALANCE.ARENA_RECOVERY + Game.Relics.wornBonus(c, 'arena_recovery');
  }

  function title(c) {
    var out = null;
    BALANCE.HONOR_RANKS.forEach(function (rank) {
      if ((c.honor || 0) >= rank.honor) out = rank.title;
    });
    return out;
  }

  function nextRank(c) {
    for (var i = 0; i < BALANCE.HONOR_RANKS.length; i++) {
      if ((c.honor || 0) < BALANCE.HONOR_RANKS[i].honor) return BALANCE.HONOR_RANKS[i];
    }
    return null;
  }

  // Spec section 5: pays the run out and ends it.
  function finish(r, outcome) {
    var c = r.hero;
    var cleared = outcome === 'cleared';
    var honor = cleared ? BALANCE.HONOR_PER_CLEAR * r.tier : BALANCE.HONOR_PER_FIGHT_LOST_RUN * r.tier * r.fightsWon;
    var shards = cleared ? BALANCE.RELIC_SHARDS_PER_CLEAR * r.tier : 0;
    var oldTitle = title(c);
    var newBest = cleared && r.tier > (c.ascensionHigh || 0);
    c.honor = (c.honor || 0) + honor;
    c.relicShards = (c.relicShards || 0) + shards;
    if (newBest) c.ascensionHigh = r.tier;
    var newTitle = title(c);
    r.result = {
      outcome: outcome, honor: honor, relicShards: shards, fightsWon: r.fightsWon,
      newBest: newBest, newTitle: newTitle !== oldTitle ? newTitle : null
    };
    r.phase = outcome;
    Game.Character.recalcDerived(c); // the Relic max HP goes away and current HP is clamped
  }

  // ---------------- Hooks called by js/core/battle.js ----------------

  function onWin(battle) {
    var r = activeRun();
    if (!r) return;
    var c = r.hero;
    r.fightsWon += 1;
    if (r.fight >= TOTAL_FIGHTS) {
      finish(r, 'cleared');
      return;
    }
    // A10: recovery comes right after the win; Haunting does not halve it.
    var fraction = recoveryFraction(c);
    var hp = Math.max(0, Math.min(Math.round(fraction * c.hitPointsMax), c.hitPointsMax - c.hitPoints));
    var energy = Math.max(0, Math.min(Math.round(fraction * c.energyMax), c.energyMax - c.energy));
    c.hitPoints += hp;
    c.energy += energy;
    battle.arenaRecovery = { hp: hp, energy: energy };
    battle.log.push('You catch your breath and recover ' + hp + ' HP and ' + energy + ' Energy.');
  }

  function end(outcome) {
    var r = activeRun();
    if (r) finish(r, outcome);
  }

  return {
    run: run,
    activeRun: activeRun,
    atColosseum: atColosseum,
    access: access,
    highestOpenTier: highestOpenTier,
    tierMult: tierMult,
    start: start,
    nextFight: nextFight,
    leave: leave,
    close: close,
    opponents: opponents,
    suppliesLeft: suppliesLeft,
    suppliesTotal: suppliesTotal,
    impatience: impatience,
    impatienceAt: impatienceAt,
    bindCost: bindCost,
    recoveryFraction: recoveryFraction,
    title: title,
    nextRank: nextRank,
    onWin: onWin,
    onLoss: function () { end('lost'); },
    onFlee: function () { end('fled'); }
  };
})();

window.Game = Game;
