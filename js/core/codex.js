// HeroRPG remake — the Codex of deeds (docs/SPEC-ENDGAME-LOOP.md section 5.3). No DOM.
// Earned ids are c.codex; each deed pays its Honor once.

var Game = window.Game || {};

Game.Codex = (function () {

  function has(c, id) {
    return !!c.codex && c.codex.indexOf(id) !== -1;
  }

  function relicsAtLeast(c, rank) {
    var owned = (c.relics && c.relics.owned) || {};
    return Object.keys(owned).filter(function (id) { return owned[id] >= rank; }).length;
  }

  // How far the hero is for the count-like needs, or null.
  function count(c, need) {
    switch (need) {
      case 'tier': return c.ascensionHigh || 0;
      case 'clears': return c.arenaRecord.clears;
      case 'bountiesDone': return c.bounties.done;
      case 'relicsOwned': return relicsAtLeast(c, 1);
      case 'relicsMaxed': return relicsAtLeast(c, BALANCE.RELIC_MAX_RANK);
      case 'kills': return c.monsterKills || 0;
      default: return null;
    }
  }

  // { have, need } for a deed counted towards more than one, or null.
  function progress(c, entry) {
    var have = count(c, entry.need);
    if (have === null || !(entry.value > 1)) return null;
    return { have: Math.min(have, entry.value), need: entry.value };
  }

  function hasLegendary(c) {
    return (Game.Data.classes || []).some(function (def) {
      return def.legendary && !!(c.classes && c.classes[def.id]);
    });
  }

  function isTrue(c, entry, run) {
    var cleared = run && run.phase === 'cleared';
    switch (entry.need) {
      case 'trial': return (c.arenaRecord.trials[entry.value] || 0) > 0;
      case 'trialDouble': return c.arenaRecord.double > 0;
      case 'runNoSupplies': return !!cleared && run.facts.suppliesUsed === 0;
      case 'runMaxFightRounds': return !!cleared && run.facts.longestFight <= entry.value;
      case 'legendary': return hasLegendary(c);
      default:
        var have = count(c, entry.need);
        return have !== null && have >= entry.value;
    }
  }

  // Records every newly true deed, pays it and returns the new entries. `run` is the finished run,
  // if this is the end of one.
  function check(c, run) {
    var added = (Game.Data.codex || []).filter(function (entry) {
      return !has(c, entry.id) && isTrue(c, entry, run);
    });
    added.forEach(function (entry) {
      c.codex.push(entry.id);
      c.honor = (c.honor || 0) + entry.honor;
    });
    return added;
  }

  return { has: has, progress: progress, check: check };
})();

window.Game = Game;
