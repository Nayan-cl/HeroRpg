// HeroRPG remake — Relics engine (docs/SPEC-ENDGAME-LOOP.md section 6). No DOM.
// Relics reach battle math through Game.Classes.classBonus, so they add into the same sums and caps.

var Game = window.Game || {};

Game.Relics = (function () {

  function getRelic(id) {
    var list = Game.Data.relics || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function rankOf(c, id) {
    return (c && c.relics && c.relics.owned[id]) || 0;
  }

  function valueAt(effectEntry, rank) {
    var value = effectEntry.power * rank / BALANCE.RELIC_MAX_RANK;
    return effectEntry.power % 1 === 0 ? Math.round(value) : value;
  }

  function nextCost(c, id) {
    var rank = rankOf(c, id);
    return rank >= BALANCE.RELIC_MAX_RANK ? null : BALANCE.RELIC_RANK_COST(rank + 1);
  }

  // Why the forge can't be used now, or null.
  function placeRefusal(c) {
    if (!c) return 'No character.';
    if (Game.state.battle) return 'You cannot work on Relics during a battle.';
    if (Game.Arena.run()) return 'You cannot work on Relics during a run.';
    if (!Game.Arena.atColosseum(c)) return 'There is no Colosseum here.';
    return null;
  }

  function forge(id) {
    var c = Game.state.character;
    var refusal = placeRefusal(c);
    if (refusal) return { ok: false, message: refusal };
    var def = getRelic(id);
    if (!def) return { ok: false, message: 'Unknown Relic.' };
    var cost = nextCost(c, id);
    if (cost === null) return { ok: false, message: def.name + ' is already at its highest rank.' };
    if (c.relicShards < cost) {
      return { ok: false, message: 'You need ' + cost + ' Relic Shards (you have ' + c.relicShards + ').' };
    }
    c.relicShards -= cost;
    c.relics.owned[id] = rankOf(c, id) + 1;
    var deeds = Game.Codex ? Game.Codex.check(c) : [];
    if (Game.persist) Game.persist();
    var message = 'You forge ' + def.name + ' to rank ' + c.relics.owned[id] + '.';
    if (deeds.length) {
      message += ' New in your Codex: ' + deeds.map(function (d) {
        return d.name + ' (+' + d.honor + ' Honor)';
      }).join(', ') + '.';
    }
    return { ok: true, message: message, codex: deeds };
  }

  function wear(slotIdx, id) {
    var c = Game.state.character;
    var refusal = placeRefusal(c);
    if (refusal) return { ok: false, message: refusal };
    if (!(slotIdx >= 0 && slotIdx < BALANCE.RELIC_SLOTS && slotIdx % 1 === 0)) {
      return { ok: false, message: 'There is no such Relic slot.' };
    }
    if (!id) {
      c.relics.slots[slotIdx] = null;
      if (Game.persist) Game.persist();
      return { ok: true, message: 'You set the Relic aside.' };
    }
    var def = getRelic(id);
    if (!def || rankOf(c, id) < 1) return { ok: false, message: 'You do not own that Relic.' };
    for (var i = 0; i < BALANCE.RELIC_SLOTS; i++) {
      if (c.relics.slots[i] === id) c.relics.slots[i] = null;
    }
    c.relics.slots[slotIdx] = id;
    if (Game.persist) Game.persist();
    return { ok: true, message: 'You wear ' + def.name + '.' };
  }

  // 0 outside a run of this very hero (D5).
  function relicBonus(c, effect) {
    var run = Game.Arena && Game.Arena.activeRun();
    return run && run.hero === c ? wornBonus(c, effect) : 0;
  }

  // What the worn Relics give, in a run or not (the gate shows it before entering).
  function wornBonus(c, effect) {
    if (!c || !c.relics) return 0;
    var total = 0;
    for (var s = 0; s < BALANCE.RELIC_SLOTS; s++) {
      var def = getRelic(c.relics.slots[s]);
      if (!def) continue;
      var rank = rankOf(c, def.id);
      for (var i = 0; i < def.effects.length; i++) {
        if (def.effects[i].effect === effect) total += valueAt(def.effects[i], rank);
      }
    }
    return total;
  }

  return {
    getRelic: getRelic,
    rankOf: rankOf,
    valueAt: valueAt,
    nextCost: nextCost,
    forge: forge,
    wear: wear,
    relicBonus: relicBonus,
    wornBonus: wornBonus
  };
})();

window.Game = Game;
