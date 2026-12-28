// Cursed items and their quests (docs/SPEC-CURSED-QUESTS.md) [invented]; the curse that only a Spirit Shrine
// removes, for a fee, is [archived] reference/manual/Cursed.md. Pure state, no DOM, no rng.
// State: c.curses[cursedItemId] = { done, progress: { kills, touched } }; data: js/data/curses.js.

var Game = window.Game || {};

Game.Curses = (function () {

  function defFor(itemId) {
    var list = Game.Data.curses || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].itemId === itemId) return list[i];
    }
    return null;
  }

  function isCursed(item) {
    return !!(item && item.tags && item.tags.indexOf('cursed') !== -1);
  }

  // Share of maximum HP one cursed item costs while worn.
  function hpCost(item) {
    if (!isCursed(item)) return 0;
    return item.slot === 'weapon' ? BALANCE.CURSE_HP_WEAPON : BALANCE.CURSE_HP_ARMOR;
  }

  function hpPenalty(c) {
    var total = 0;
    for (var slot in c.equipment) {
      if (c.equipment[slot]) total += hpCost(Game.Inventory.getItem(c.equipment[slot]));
    }
    return total;
  }

  function fee(item) {
    return Math.ceil(item.value * BALANCE.CURSE_FEE_RATE);
  }

  function progress(c, itemId) {
    return (c.curses && c.curses[itemId]) || null;
  }

  function isDone(c, itemId) {
    var entry = progress(c, itemId);
    return !!(entry && entry.done);
  }

  // True when this puts a new quest in the Journal.
  function begin(c, itemId) {
    if (!defFor(itemId) || progress(c, itemId)) return false;
    if (!c.curses) c.curses = {};
    c.curses[itemId] = { done: false, progress: { kills: {}, touched: {} } };
    return true;
  }

  function isWorn(c, itemId) {
    for (var slot in c.equipment) {
      if (c.equipment[slot] === itemId) return true;
    }
    return false;
  }

  function stepDone(c, itemId, index) {
    var entry = progress(c, itemId);
    return !!entry && Game.Quests.stepSatisfied(c, entry, defFor(itemId).steps[index]);
  }

  function stepOpen(c, itemId, index) {
    if (!defFor(itemId).steps[index].after) return true;
    for (var i = 0; i < index; i++) {
      if (!stepDone(c, itemId, i)) return false;
    }
    return true;
  }

  function ready(c, itemId) {
    var def = defFor(itemId);
    if (!def || !progress(c, itemId) || isDone(c, itemId)) return false;
    return def.steps.every(function (step, i) { return stepDone(c, itemId, i); });
  }

  // Quests the Journal shows as running: started, and a copy is still owned.
  function visible(c) {
    return (Game.Data.curses || []).filter(function (def) {
      var entry = progress(c, def.itemId);
      if (!entry || entry.done) return false;
      if (isWorn(c, def.itemId)) return true;
      var vaulted = (c.vault && c.vault.items) || [];
      return c.inventory.indexOf(def.itemId) !== -1 || vaulted.indexOf(def.itemId) !== -1;
    });
  }

  function completed(c) {
    return (Game.Data.curses || []).filter(function (def) { return isDone(c, def.itemId); });
  }

  function recordKill(monsterId) {
    var c = Game.state.character;
    if (!c) return;
    var changed = false;
    (Game.Data.curses || []).forEach(function (def) {
      var entry = progress(c, def.itemId);
      if (!entry || entry.done || !isWorn(c, def.itemId)) return;
      def.steps.forEach(function (step, i) {
        if (step.kind !== 'kill' || step.monsterId !== monsterId || !stepOpen(c, def.itemId, i)) return;
        var count = entry.progress.kills[monsterId] || 0;
        if (count < step.count) {
          entry.progress.kills[monsterId] = count + 1;
          changed = true;
        }
      });
    });
    if (changed && Game.persist) Game.persist();
  }

  // Touch tokens that can be touched in this area now: [{ def, token, index }].
  function openTouches(c, areaId) {
    var out = [];
    (Game.Data.curses || []).forEach(function (def) {
      var entry = progress(c, def.itemId);
      if (!entry || entry.done || !isWorn(c, def.itemId)) return;
      def.steps.forEach(function (step, i) {
        if (step.kind !== 'touch' || !stepOpen(c, def.itemId, i)) return;
        step.tokens.forEach(function (token, index) {
          if (token.areaId === areaId && !entry.progress.touched[areaId]) out.push({ def: def, token: token, index: index });
        });
      });
    });
    return out;
  }

  function touch(itemId, tokenIndex) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    var def = defFor(itemId);
    if (!def || !progress(c, itemId) || isDone(c, itemId) || !isWorn(c, itemId)) {
      return { ok: false, message: 'You are not wearing that cursed item.' };
    }
    for (var i = 0; i < def.steps.length; i++) {
      var step = def.steps[i];
      if (step.kind !== 'touch') continue;
      var token = step.tokens[tokenIndex];
      if (!token) break;
      if (c.currentLocation !== token.areaId) {
        var area = Game.World.getArea(token.areaId);
        return { ok: false, message: 'You must be in ' + area.name + ' to touch the ' + token.label + '.' };
      }
      if (!stepOpen(c, itemId, i)) return { ok: false, message: 'There is something you must do first.' };
      var touched = progress(c, itemId).progress.touched;
      if (touched[token.areaId]) return { ok: false, message: 'You have already touched the ' + token.label + '.' };
      touched[token.areaId] = true;
      if (Game.persist) Game.persist();
      return { ok: true, message: 'You touch the ' + token.label + '. It hums faintly beneath your hand.' };
    }
    return { ok: false, message: 'Unknown token.' };
  }

  function noShrine() {
    return Game.World.getFacility(Game.World.currentArea(), 'shrine') ? null : 'There is no Spirit Shrine here.';
  }

  // The cursed item in a slot at a Shrine, or why not.
  function atShrine(slot) {
    var c = Game.state.character;
    if (!c) return { message: 'No character.' };
    if (noShrine()) return { message: noShrine() };
    if (!c.equipment[slot]) return { message: 'Nothing is equipped there.' };
    var item = Game.Inventory.getItem(c.equipment[slot]);
    if (!isCursed(item)) return { message: 'That item is not cursed.' };
    return { c: c, item: item };
  }

  function refresh(c) {
    Game.Inventory.refreshWeaponBonus(c);
    Game.Character.recalcDerived(c);
    if (Game.persist) Game.persist();
  }

  function breakCurse(slot) {
    var at = atShrine(slot);
    if (!at.c) return { ok: false, message: at.message };
    var c = at.c, item = at.item;
    if (!ready(c, item.id)) return { ok: false, message: 'The curse on ' + item.name + ' cannot be broken yet.' };
    var def = defFor(item.id);
    var pure = Game.Inventory.getItem(def.pureId);
    c.equipment[slot] = def.pureId; // same slot and weight, so a full pack is no obstacle
    c.curses[item.id].done = true;
    refresh(c);
    return { ok: true, message: 'The curse is broken: ' + item.name + ' is now ' + pure.name + '.' };
  }

  // For a later copy of an item whose quest is done; the worn copy goes first.
  function purify(itemId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (noShrine()) return { ok: false, message: noShrine() };
    if (!isDone(c, itemId)) return { ok: false, message: 'You have not broken this curse yet.' };
    var item = Game.Inventory.getItem(itemId);
    var slot = item.slot;
    var worn = c.equipment[slot] === itemId;
    var index = c.inventory.indexOf(itemId);
    if (!worn && index === -1) return { ok: false, message: 'You have no ' + item.name + '.' };
    var cost = fee(item);
    if (!Game.World.spendGold(c, cost)) return { ok: false, message: 'The Shrine requires ' + cost + ' gold to purify this item.' };
    var pureId = defFor(itemId).pureId;
    if (worn) c.equipment[slot] = pureId;
    else c.inventory[index] = pureId;
    refresh(c);
    return { ok: true, message: 'The Shrine purifies ' + item.name + ' for ' + cost + ' gold.' };
  }

  function takeOff(slot) {
    var at = atShrine(slot);
    if (!at.c) return { ok: false, message: at.message };
    var c = at.c, item = at.item;
    var cost = fee(item);
    if (!Game.World.spendGold(c, cost)) return { ok: false, message: 'The Shrine requires ' + cost + ' gold to take this off.' };
    c.equipment[slot] = null;
    c.inventory.push(item.id);
    refresh(c);
    return { ok: true, message: 'The Shrine takes ' + item.name + ' off you for ' + cost + ' gold. It is still cursed.' };
  }

  return {
    defFor: defFor,
    isCursed: isCursed,
    hpCost: hpCost,
    hpPenalty: hpPenalty,
    fee: fee,
    begin: begin,
    isDone: isDone,
    progress: progress,
    stepDone: stepDone,
    stepOpen: stepOpen,
    ready: ready,
    visible: visible,
    completed: completed,
    recordKill: recordKill,
    openTouches: openTouches,
    touch: touch,
    breakCurse: breakCurse,
    purify: purify,
    takeOff: takeOff
  };
})();

window.Game = Game;
