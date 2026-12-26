// HeroRPG remake — tutorial state and tip conditions (docs/SPEC-TUTORIAL.md). No DOM, no rng.
// State: character.tutorial = { status: 'offered'|'on'|'off', seen: { tipId: true } }.

var Game = window.Game || {};

Game.Tutorial = (function () {

  var CORE_TIPS = ['hunt', 'attack', 'defend', 'rest'];

  function character() {
    return (Game.state && Game.state.character) || null;
  }

  function status() {
    var c = character();
    return (c && c.tutorial && c.tutorial.status) || 'off';
  }

  function tips() {
    return Game.Data.tutorial || [];
  }

  function start() {
    var c = character();
    if (c) c.tutorial = { status: 'on', seen: {} };
  }

  function stop() {
    var c = character();
    if (!c) return;
    if (!c.tutorial) c.tutorial = { status: 'off', seen: {} };
    c.tutorial.status = 'off';
  }

  function gotIt(id) {
    if (status() === 'on') character().tutorial.seen[id] = true;
  }

  // ---------------- Conditions ----------------

  function underHalf(c, share) {
    return c.hitPoints < c.hitPointsMax * share;
  }

  function needsRest(c) {
    return underHalf(c, BALANCE.TUTORIAL_REST_FRACTION) || c.energy < c.energyMax * BALANCE.TUTORIAL_REST_FRACTION;
  }

  function hasWand(c) {
    var weapon = c.equipment.weapon && Game.Inventory.getItem(c.equipment.weapon);
    return !!weapon && weapon.skill === 'Rods';
  }

  function hasHealingItem(c) {
    return c.inventory.some(function (id) {
      var item = Game.Inventory.getItem(id);
      return !!(item && item.combatUsable && item.heal > 0);
    });
  }

  // Wearable gear whose slot is empty. The offhand is left out.
  function fillsEmptySlot(c, item) {
    return !!(item && item.slot && item.slot !== 'none' && item.slot !== 'offhand' &&
      !c.equipment[item.slot] && Game.Inventory.canUse(c, item).ok);
  }

  // The gates Game.Quests.accept() applies on top of availableAt().
  function canAccept(c, quest) {
    if (quest.requiresRace && c.race !== quest.requiresRace) return false;
    if (quest.requiresBaseClass && Game.Classes && !Game.Classes.baseClassIdsObtained(c).length) return false;
    if (quest.requiresAdvancedClass && Game.Classes && !Game.Classes.advancedClassIdsObtained(c).length) return false;
    return true;
  }

  // The quest to hand in: one whose giver is here, else the first.
  function readyQuest(c) {
    var ready = (Game.Data.quests || []).filter(function (q) { return Game.Quests.canTurnIn(q.id); });
    var here = ready.filter(function (q) { return q.giver.areaId === c.currentLocation; });
    return here[0] || ready[0] || null;
  }

  function homePlainsId(c) {
    return c.race === 'Arkan' ? 'saratus_plains' : 'plains_of_averast';
  }

  function inFight(battle) {
    return !!(battle && battle.phase === 'active' && !battle.arena);
  }

  function areaOfType(type) {
    var area = Game.World.currentArea();
    return (!Game.state.battle && area && area.type === type) ? area : null;
  }

  function townWith(facility) {
    var area = areaOfType('town');
    return (area && Game.World.getFacility(area, facility)) ? area : null;
  }

  var CONDITIONS = {
    heal: function (c, b) {
      return inFight(b) && underHalf(c, BALANCE.TUTORIAL_HEAL_FRACTION) && hasHealingItem(c);
    },
    escape: function (c, b) {
      return inFight(b) && underHalf(c, BALANCE.TUTORIAL_ESCAPE_FRACTION) && !hasHealingItem(c);
    },
    wand: function (c, b) { return inFight(b) && hasWand(c); },
    attack: function (c, b) { return inFight(b); },
    defend: function (c, b) {
      return inFight(b) && ((b.monsterActionsTaken || 0) > 0 || !!b.charge);
    },
    tech: function (c, b) { return inFight(b) && !hasWand(c); }, // `wand` taught it
    loot: function (c, b) {
      return !!(b && !b.arena && b.phase === 'won' && (b.pendingLoot || b.pendingStolenLoot));
    },
    turnin: function (c, b) { return !b && !!readyQuest(c); },
    levelup: function (c, b) { return !b && c.statPoints > 0; },
    equip: function (c, b) {
      return !b && c.inventory.some(function (id) { return fillsEmptySlot(c, Game.Inventory.getItem(id)); });
    },
    rest: function (c) { return !!areaOfType('hunting') && needsRest(c); },
    inn: function (c) {
      return !!townWith('inn') && needsRest(c) && Game.Character.goldTotalAsGold(c) >= Game.World.innFee(c);
    },
    academy: function (c) {
      return !!townWith('academy') && Game.World.learnableTechs().some(function (tech) {
        return Game.World.canLearn(c, tech).ok;
      });
    },
    shop: function (c) {
      var area = townWith('shop');
      return !!area && Game.World.shopStock(area).some(function (id) {
        var item = Game.Inventory.getItem(id);
        return fillsEmptySlot(c, item) && item.value <= Game.Character.goldTotalAsGold(c);
      });
    },
    quest: function (c) {
      var area = areaOfType('town');
      return !!area && Game.Quests.activeQuestCount(c) === 0 &&
        Game.Quests.availableAt(area.id).some(function (rec) { return rec.eligible && canAccept(c, rec.quest); });
    },
    travel: function (c) { return !!areaOfType('town') && !c.tutorial.seen.hunt; },
    hunt: function (c) { return !!areaOfType('hunting') && !needsRest(c); }
  };

  function candidates() {
    var c = character();
    if (status() !== 'on' || (Game.Arena && Game.Arena.run())) return [];
    var battle = Game.state.battle || null;
    return tips().filter(function (tip) {
      return !c.tutorial.seen[tip.id] && CONDITIONS[tip.id](c, battle);
    });
  }

  // ---------------- Per-tip fields ----------------

  function isHigh(tip) {
    var c = character();
    return !!(tip.textHigh && c && c.level >= BALANCE.TUTORIAL_TRAVEL_HOME_LEVEL);
  }

  function targets(tip) {
    return isHigh(tip) ? tip.targetsHigh : tip.targets;
  }

  function doneBy(tip) {
    return isHigh(tip) ? tip.doneByHigh : tip.doneBy;
  }

  function text(tip) {
    var c = character();
    var raw = isHigh(tip) ? tip.textHigh : tip.text;
    return raw.replace(/\{(\w+)\}/g, function (all, key) {
      if (key === 'attackCost') return BALANCE.ATTACK_ENERGY_COST;
      if (key === 'defendCost') return BALANCE.DEFEND_ENERGY_COST;
      if (key === 'campPct') return Math.round(Game.World.bestTentQuality(c) * 100);
      if (key === 'innFee') return Game.World.innFee(c);
      if (key === 'area') return Game.World.getArea(homePlainsId(c)).name;
      if (key === 'damageStat') {
        var stat = Game.Character.damageStat(c);
        return stat.charAt(0).toUpperCase() + stat.slice(1);
      }
      var quest = readyQuest(c);
      if (key === 'giver' && quest) return quest.giver.npc;
      if (key === 'town' && quest) return Game.World.getArea(quest.giver.areaId).name;
      return all;
    });
  }

  // ---------------- Progress ----------------

  // A command was used: every current tip it completes is done. True if anything changed.
  function commandUsed(name) {
    var done = candidates().filter(function (tip) { return doneBy(tip).indexOf(name) !== -1; });
    done.forEach(function (tip) { gotIt(tip.id); });
    return done.length > 0;
  }

  // T7. True once, when it ends the tutorial.
  function checkEnd() {
    if (status() !== 'on') return false;
    var c = character();
    function seen(id) { return !!c.tutorial.seen[id]; }
    var all = tips().every(function (tip) { return seen(tip.id); });
    if (!all && !(c.level >= BALANCE.TUTORIAL_END_LEVEL && CORE_TIPS.every(seen))) return false;
    stop();
    return true;
  }

  // T2: a fight that starts before the offer is answered counts as "no". True if it did.
  function declineIfFighting() {
    if (status() !== 'offered' || !Game.state.battle) return false;
    stop();
    return true;
  }

  return {
    status: status,
    start: start,
    stop: stop,
    gotIt: gotIt,
    commandUsed: commandUsed,
    candidates: candidates,
    targets: targets,
    doneBy: doneBy,
    text: text,
    checkEnd: checkEnd,
    declineIfFighting: declineIfFighting,
    fillsEmptySlot: fillsEmptySlot,
    canAccept: canAccept,
    homePlainsId: homePlainsId
  };
})();

window.Game = Game;
