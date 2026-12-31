// HeroRPG remake — Charms (docs/SPEC-CHARMS.md). No DOM. One Charm is worn at a time; it works in fights, never in
// the Colosseum. Data: js/data/charms.js. js/core/battle.js asks here at the moments a Charm can change.
//
// character.charms = { owned: { id: true }, worn: id or null }. Owned stays owned, also when a goal grows later.
// battle.charm = { id, used, ... } for the fight, null without a Charm. Without one no rng() call is added.

var Game = window.Game || {};

Game.Charms = (function () {

  function def(id) {
    var list = Game.Data.charms || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // ---------------- Goals ----------------

  function count(list, test) { return list.filter(test).length; }

  function skill(c, name) { return (c.skills && c.skills[name] && c.skills[name].level) || 0; }

  function maxed(c, id) { return !!id && Game.Classes.isClassMaxed(c, id); }

  // How far the hero is, per goal.
  var COUNTERS = {
    mastered: function (c) { return Game.Notes.masteredCount(c); },
    places: function (c) {
      return (Game.Data.areas || []).reduce(function (n, a) {
        return n + count(Game.Trip.placesOf(c, a.id), function (p) { return p.found; });
      }, 0);
    },
    trophies: function (c) { return Game.Trip.trophies(c).length; },
    lairs: function (c) {
      return count(Game.Data.areas || [], function (a) { return a.lair && Game.Trip.lairFound(c, a.id); });
    },
    eidolons: function (c) { return c.eidolons ? Object.keys(c.eidolons.owned).length : 0; },
    curses: function (c) {
      return count(Object.keys(c.curses || {}), function (id) { return c.curses[id].done; });
    },
    classes: function (c) { return count(Object.keys(c.classes || {}), function (id) { return maxed(c, id); }); },
    path: function (c) {
      var l = c.lineage || {};
      return count([l.tier1, l.tier2, l.tier3], function (id) { return maxed(c, id); });
    },
    rankNine: function (c) {
      return count(c.techs || [], function (id) {
        var t = Game.Battle.getTech(id);
        return !!t && t.rank === 9;
      });
    },
    tracking: function (c) { return skill(c, 'Tracking'); },
    herbLore: function (c) { return skill(c, 'Herb Lore'); },
    honor: function (c) { return c.honor || 0; }
  };

  // { have, need }; `have` never passes `need`.
  function progress(c, charm) {
    var need = charm.need === 'all' ? Game.Notes.allPages().length : charm.need;
    return { have: Math.min(need, COUNTERS[charm.goal](c)), need: need };
  }

  function isOwned(c, id) { return !!(c && c.charms && c.charms.owned[id]); }

  function worn(c) { return (c && c.charms && def(c.charms.worn)) || null; }

  // Gives every Charm whose goal is reached. Returns the new ones.
  function check(c) {
    if (!c || !c.charms) return [];
    return (Game.Data.charms || []).filter(function (charm) {
      if (isOwned(c, charm.id)) return false;
      var p = progress(c, charm);
      if (p.have < p.need) return false;
      c.charms.owned[charm.id] = true;
      return true;
    });
  }

  // Puts a Charm on in place of the worn one; no id takes it off.
  function wear(c, id) {
    if (Game.state.battle) return { ok: false, message: 'You cannot change your Charm during a fight.' };
    if (!id) {
      c.charms.worn = null;
      return { ok: true, message: 'You put your Charm away.' };
    }
    if (!isOwned(c, id)) return { ok: false, message: 'You do not have that Charm.' };
    c.charms.worn = id;
    return { ok: true, message: 'You wear ' + def(id).name + '.' };
  }

  // ---------------- In a fight ----------------

  function say(battle, line) { battle.log.push(battle.charm.name + ': ' + line); }

  function has(battle, id) { return !!(battle && battle.charm && battle.charm.id === id); }

  // True the one time a once-per-fight Charm works.
  function once(battle, id) {
    if (!has(battle, id) || battle.charm.used) return false;
    battle.charm.used = true;
    return true;
  }

  // Before turn order is decided.
  function begin(battle, rng) {
    var charm = battle.arena ? null : worn(battle.player);
    if (!charm) return;
    if (charm.noBoss && battle.monster.boss) {
      battle.log.push('Your ' + charm.name + ' does nothing against a boss.');
      return;
    }
    battle.charm = { id: charm.id, name: charm.name, used: false, chains: [], freeNext: false, free: 0, dodge: 0 };
    if (has(battle, 'charm_gamblers_die')) rollDie(battle, rng);
  }

  function rollDie(battle, rng) {
    var c = battle.player;
    var face = battle.charm.face = 1 + Math.floor(rng() * 6);
    if (face === 1 && c.energy > 0) c.energy = Math.max(1, c.energy - Math.round(c.energyMax * BALANCE.CHARM_DIE_ENERGY));
    if (face === 4) battle.charm.dodge = BALANCE.CHARM_DIE_DODGE;
    if (face === 5) battle.charm.free = BALANCE.CHARM_DIE_FREE_ACTIONS;
    say(battle, 'you roll a ' + face + '. ' + [
      'Bad luck: you start with less Energy.', 'Bad luck: the enemy moves first.', 'Nothing happens.',
      'Good luck: you dodge better this fight.', 'Good luck: your first ' + BALANCE.CHARM_DIE_FREE_ACTIONS + ' actions cost no Energy.',
      'Good luck: your first hit will be critical.'][face - 1]);
  }

  // Who acts first: `normal` is what Dexterity or an ambush decided.
  function playerFirst(battle, normal) {
    if (has(battle, 'charm_soft_soles')) {
      if (!normal) say(battle, 'nobody heard you. You act first.');
      return true;
    }
    return has(battle, 'charm_gamblers_die') && battle.charm.face === 2 ? false : normal;
  }

  function fearLevels(battle, levels) {
    return has(battle, 'charm_pilgrims_pebble') && levels >= BALANCE.CHARM_FEAR_MIN && levels <= BALANCE.CHARM_FEAR_MAX
      ? levels - 1 : levels;
  }

  // What an action costs now. `tech` is the technique, or nothing for another action.
  function energyCost(battle, cost, tech) {
    if (!battle || !battle.charm || battle.phase !== 'active') return cost;
    if (battle.charm.free > 0) return 0;
    if (tech && (battle.charm.freeNext || (has(battle, 'charm_twin_knot') && !battle.charm.used))) return 0;
    if (has(battle, 'charm_slow_hourglass') && battle.facts.rounds + 1 >= BALANCE.CHARM_HOURGLASS_ROUND) {
      return cost - Math.ceil(cost * BALANCE.CHARM_HOURGLASS_CUT);
    }
    return cost;
  }

  // An action was paid for with energyCost.
  function paid(battle, tech) {
    var charm = battle.charm;
    if (!charm) return;
    if (charm.free > 0) charm.free -= 1;
    if (!tech) return;
    if (once(battle, 'charm_twin_knot')) say(battle, tech.name + ' costs no Energy.');
    if (!has(battle, 'charm_threefold_braid')) return;
    if (charm.freeNext) {
      charm.freeNext = false;
      charm.chains = [];
      say(battle, tech.name + ' costs no Energy.');
      return;
    }
    var key = tech.chain || tech.id; // the ranks of one technique are the same technique
    if (charm.chains.indexOf(key) === -1) charm.chains.push(key);
    if (charm.chains.length >= BALANCE.CHARM_BRAID_TECHS) {
      charm.freeNext = true;
      say(battle, 'your next technique costs no Energy.');
    }
  }

  // The first landed hit after a rolled 6.
  function forcedCrit(battle) {
    return has(battle, 'charm_gamblers_die') && battle.charm.face === 6 && once(battle, 'charm_gamblers_die');
  }

  function dodgeBonus(battle) { return (battle && battle.charm && battle.charm.dodge) || 0; }

  function sureEscape(battle) { return has(battle, 'charm_rabbits_foot') && !battle.charm.used; }

  function escapes(battle) {
    if (!once(battle, 'charm_rabbits_foot')) return false;
    say(battle, 'nothing gets in your way.');
    return true;
  }

  // The Fury left after an escape or a defeat.
  function furyLeft(battle, fury) {
    return has(battle, 'charm_worn_banner') ? Math.floor((fury || 0) * BALANCE.CHARM_BANNER_KEEP) : 0;
  }

  function savesTurn(battle) {
    if (!once(battle, 'charm_quick_flask')) return false;
    say(battle, 'you still have your turn.');
    return true;
  }

  // Defend was used: the first time, the stone waits for the next blow that lands.
  function defended(battle) {
    if (!once(battle, 'charm_wardstone')) return;
    battle.charm.ward = true;
    say(battle, 'the rune starts to glow.');
  }

  function stopsBlow(battle) {
    if (!has(battle, 'charm_wardstone') || !battle.charm.ward) return false;
    battle.charm.ward = false;
    say(battle, 'the blow stops just short of you.');
    return true;
  }

  function stopsStatus(battle, name) {
    if (!once(battle, 'charm_silver_mirror')) return false;
    say(battle, 'the ' + name + ' does not take hold.');
    return true;
  }

  // Once per trip a hero who fell stays up at 1 HP.
  function survives(battle) {
    var trip = Game.state.trip;
    if (!has(battle, 'charm_last_candle') || !battle.trip || !trip || trip.candleUsed || Game.Battle.isOverwhelmed(battle)) return false;
    trip.candleUsed = true;
    battle.player.hitPoints = 1;
    say(battle, 'the flame dips, and stays lit. You are still standing.');
    return true;
  }

  function delaysCharge(battle) {
    if (!once(battle, 'charm_hollow_shell')) return false;
    say(battle, 'the enemy hesitates, and its charged blow has to wait a round.');
    return true;
  }

  function chargeStopped(battle) {
    if (!has(battle, 'charm_cracked_bell')) return;
    var c = battle.player;
    var gain = Math.min(c.energyMax - c.energy, Math.round(c.energyMax * BALANCE.CHARM_BELL_ENERGY));
    if (gain <= 0) return;
    c.energy += gain;
    say(battle, 'you recover ' + gain + ' Energy.');
  }

  // What the worn Charm holds ready right now, for the battle screen (docs/SPEC-STATUS-EFFECTS.md): { text, label, lasts },
  // or null. Reads only.
  function waiting(battle) {
    var charm = battle && battle.charm;
    if (!charm) return null;
    if (charm.ward) return { text: 'The next blow that lands on you does nothing.', lasts: 'Until a blow lands' };
    if (charm.free > 0) {
      return { text: charm.free === 1 ? 'Your next action costs no Energy.' : 'Your next ' + charm.free + ' actions cost no Energy.',
        label: String(charm.free), lasts: 'Until you have used them' };
    }
    if (charm.freeNext || (has(battle, 'charm_twin_knot') && !charm.used)) {
      return { text: 'Your next technique costs no Energy.', lasts: 'Until you use one' };
    }
    if (charm.dodge > 0) return { text: 'Your Dodge is ' + Math.round(charm.dodge * 100) + '% higher.' };
    if (has(battle, 'charm_gamblers_die') && charm.face === 6 && !charm.used) {
      return { text: 'Your next hit is critical.', lasts: 'Until you land one' };
    }
    return null;
  }

  // The rolls of the monster's next action, drawn ahead so that Open Notebook can show it.
  function planAhead(battle, rng) {
    if (has(battle, 'charm_open_notebook')) battle.charm.plan = { guard: rng(), windup: rng(), tech: rng(), pick: rng() };
  }

  return {
    def: def,
    progress: progress,
    isOwned: isOwned,
    worn: worn,
    check: check,
    wear: wear,
    begin: begin,
    playerFirst: playerFirst,
    fearLevels: fearLevels,
    energyCost: energyCost,
    paid: paid,
    forcedCrit: forcedCrit,
    dodgeBonus: dodgeBonus,
    sureEscape: sureEscape,
    escapes: escapes,
    furyLeft: furyLeft,
    savesTurn: savesTurn,
    defended: defended,
    stopsBlow: stopsBlow,
    stopsStatus: stopsStatus,
    survives: survives,
    delaysCharge: delaysCharge,
    chargeStopped: chargeStopped,
    planAhead: planAhead,
    waiting: waiting
  };
})();

window.Game = Game;
