// HeroRPG remake — inventory, equipment, weight/encumbrance (DESIGN.md §6).

var Game = window.Game || {};

Game.Inventory = (function () {

  var EQUIP_SLOTS = ['weapon', 'offhand', 'head', 'body', 'legs', 'feet'];

  function getItem(id) {
    var items = Game.Data.items;
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) return items[i];
    }
    return null;
  }

  function ensureFields(c) {
    if (!c.inventory) c.inventory = [];
    if (!c.equipment) {
      c.equipment = { weapon: null, offhand: null, head: null, body: null, legs: null, feet: null };
    }
  }

  // Strength-based carrying capacity — invented, matches Phase 1 status-bar readout (index.html).
  // [invented] v1.6 P1 (CB-6, SPEC-V1.6-REBALANCE.md §6): added a flat base term so a low-STR
  // build (casters/Dex builds) isn't crushingly encumbered — a bare strength*10 with no base gave
  // STR 5 a 50-weight cap (REVIEW-2026-07-16.md CB-6). LOCKED by the P0 progression calc.
  function carryCapacity(c) {
    var gift = Game.Eidolons ? Game.Eidolons.gift(c, 'carryMore') : 0; // Pack Tortoise
    return BALANCE.CARRY_CAPACITY_BASE + c.strength * BALANCE.CARRY_CAPACITY_PER_STR + gift;
  }

  function currentWeight(c) {
    ensureFields(c);
    var total = 0;
    for (var i = 0; i < c.inventory.length; i++) {
      var item = getItem(c.inventory[i]);
      if (item) total += item.weight;
    }
    for (var slot in c.equipment) {
      if (!Object.prototype.hasOwnProperty.call(c.equipment, slot)) continue;
      var equippedId = c.equipment[slot];
      if (equippedId) {
        var eq = getItem(equippedId);
        if (eq) total += eq.weight;
      }
    }
    return total;
  }

  function canUse(c, item) {
    var failures = [];
    if (item.levelReq && c.level < item.levelReq) {
      failures.push('Requires Level ' + item.levelReq + ' (you are Level ' + c.level + ')');
    }
    if (item.statReqs) {
      for (var stat in item.statReqs) {
        if (!Object.prototype.hasOwnProperty.call(item.statReqs, stat)) continue;
        var need = item.statReqs[stat];
        var have = c[stat] || 0;
        if (have < need) {
          failures.push('Requires ' + capitalize(stat) + ' ' + need + ' (you have ' + have + ')');
        }
      }
    }
    return { ok: failures.length === 0, failures: failures };
  }

  function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // addItem: false if adding would exceed carrying capacity.
  function addItem(c, itemId) {
    ensureFields(c);
    var item = getItem(itemId);
    if (!item) return false;
    if (currentWeight(c) + item.weight > carryCapacity(c)) return false;
    c.inventory.push(itemId);
    // v1.2 Phase 2 (docs/SPEC-V1.2.md Phase 2): guarded hook for the "relic" Legendary unlock
    // route (Heir of the Echo) — addItem is the single funnel for loot pickup, quest rewards, AND
    // synthesis output alike, so hooking here (rather than at each call site) catches all three.
    if (Game.Classes && Game.Classes.checkRelicUnlock) Game.Classes.checkRelicUnlock(c, itemId);
    return true;
  }

  function removeFromInventory(c, itemId) {
    ensureFields(c);
    var idx = c.inventory.indexOf(itemId);
    if (idx === -1) return false;
    c.inventory.splice(idx, 1);
    return true;
  }

  function refreshWeaponBonus(c) {
    // invented: weapon contribution to Damage, wired to Game.Character.getDamage via c.weaponDamageBonus.
    ensureFields(c);
    var weaponId = c.equipment.weapon;
    var weapon = weaponId ? getItem(weaponId) : null;
    c.weaponDamageBonus = weapon && weapon.damage ? weapon.damage : 0;
    c.equippedWeaponSkill = weapon ? weapon.skill : null;
  }

  function isCursed(item) {
    return !!(item && item.tags && item.tags.indexOf('cursed') !== -1);
  }

  // equip: moves itemId from inventory to its slot; swaps any currently-equipped item back to inventory.
  // A cursed item can't be swapped out either (Cursed.md; DESIGN.md §6 "cursed items equip-lock").
  function equip(c, itemId) {
    ensureFields(c);
    var item = getItem(itemId);
    if (!item) return { ok: false, failures: ['Unknown item.'] };
    if (item.slot === 'none') return { ok: false, failures: ['This item cannot be equipped.'] };
    if (c.inventory.indexOf(itemId) === -1) return { ok: false, failures: ['Item is not in your inventory.'] };

    var usable = canUse(c, item);
    if (!usable.ok) return usable;

    var slot = item.slot;
    var previous = c.equipment[slot];
    var worn = previous ? getItem(previous) : null;
    if (isCursed(worn)) {
      return { ok: false, failures: [worn.name + ' is cursed and cannot be removed. Visit a Spirit Shrine.'] };
    }

    removeFromInventory(c, itemId);
    c.equipment[slot] = itemId;
    if (previous) {
      c.inventory.push(previous);
    }
    if (Game.Curses) Game.Curses.begin(c, itemId);

    refreshWeaponBonus(c);
    Game.Character.recalcDerived(c);
    return { ok: true, failures: [] };
  }

  // unequip: blocked if the equipped item has tag 'cursed' (Cursed.md — "cannot be removed
  // conventionally... visit a Spirit Shrine").
  function unequip(c, slot) {
    ensureFields(c);
    var itemId = c.equipment[slot];
    if (!itemId) return { ok: false, message: 'Nothing is equipped there.' };
    var item = getItem(itemId);
    if (isCursed(item)) {
      return { ok: false, message: 'This item is cursed and cannot be removed. Visit a Spirit Shrine.' };
    }
    c.equipment[slot] = null;
    c.inventory.push(itemId);
    refreshWeaponBonus(c);
    Game.Character.recalcDerived(c);
    return { ok: true, message: '' };
  }

  // discard: inventory items only (caller should confirm with the player first).
  function discard(c, itemId) {
    ensureFields(c);
    if (c.inventory.indexOf(itemId) === -1) return false;
    removeFromInventory(c, itemId);
    return true;
  }

  // v1.2 Phase 1 item 2: armor skill -> per-piece armor. Only items governed by an ARMOR skill
  // (Light/Medium/Heavy Armor for body/head/legs/feet, Shields for the offhand shield) scale —
  // a weapon's own hybrid +Magic Armor stat (e.g. a Rod with `magicArmor`) is a weapon stat, not
  // "armor worn", so it is untouched by this term even though it shares the `magicArmor` field.
  // invented (user-directed): use-based skill system (SPEC-V1.2.md Phase 1 #2;
  // BALANCE.ARMOR_SKILL_ARMOR_PER_LEVEL/_CAP). NOTE: the archived "over-armoring stalls melee"
  // bug (CLAUDE.md) is about MONSTER armor; this scales PLAYER armor (reduces incoming damage).
  var ARMOR_SKILLS = ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields'];

  function armorSkillMult(c, item) {
    if (!item || !item.skill || ARMOR_SKILLS.indexOf(item.skill) === -1) return 1;
    var skillLevel = (c.skills && c.skills[item.skill]) ? c.skills[item.skill].level : 0;
    return 1 + Math.min(BALANCE.ARMOR_SKILL_ARMOR_PER_LEVEL * skillLevel, BALANCE.ARMOR_SKILL_ARMOR_CAP);
  }

  // Sum of equipped armor/magicArmor, added to the Endurance/Intelligence stat contribution
  // in Game.Character.getArmor / getMagicArmor.
  function equippedArmorTotal(c) {
    ensureFields(c);
    var total = 0;
    for (var i = 0; i < EQUIP_SLOTS.length; i++) {
      var itemId = c.equipment[EQUIP_SLOTS[i]];
      if (!itemId) continue;
      var item = getItem(itemId);
      if (item && item.armor) total += Math.round(item.armor * armorSkillMult(c, item));
    }
    return total;
  }

  function equippedMagicArmorTotal(c) {
    ensureFields(c);
    var total = 0;
    for (var i = 0; i < EQUIP_SLOTS.length; i++) {
      var itemId = c.equipment[EQUIP_SLOTS[i]];
      if (!itemId) continue;
      var item = getItem(itemId);
      if (item && item.magicArmor) total += Math.round(item.magicArmor * armorSkillMult(c, item));
    }
    return total;
  }

  // Starter kit granted on character creation (Phase 2 spec): a level-1 weapon matching the
  // character's highest creation skill (fallback: sword), a Light Body armor, 2 healing
  // potions, 1 basic tent.
  var STARTER_WEAPON_BY_SKILL = {
    'Swords': 'sword_rusty_shortblade',
    'Polearms': 'polearm_ashwood_spear',
    'Knives': 'knife_worn_dagger',
    'Rods': 'rod_apprentice_wand',
    'Hand to Hand': 'hth_iron_knuckles'
  };

  // Pure: {skillName: level} -> starter weapon id. Shared by grantStarterKit and the creation
  // screen's "Starting weapon" line so the two cannot disagree. Ties go to the first table entry.
  function starterWeaponId(levels) {
    var best = null;
    var bestLevel = 0;
    for (var skillName in STARTER_WEAPON_BY_SKILL) {
      if (!Object.prototype.hasOwnProperty.call(STARTER_WEAPON_BY_SKILL, skillName)) continue;
      var lvl = (levels && levels[skillName]) || 0;
      if (lvl > bestLevel) {
        bestLevel = lvl;
        best = skillName;
      }
    }
    return STARTER_WEAPON_BY_SKILL[best || 'Swords'];
  }

  function grantStarterKit(c) {
    ensureFields(c);
    var levels = {};
    for (var name in c.skills) {
      if (Object.prototype.hasOwnProperty.call(c.skills, name)) levels[name] = c.skills[name].level;
    }
    var weaponId = starterWeaponId(levels);

    c.inventory.push(weaponId);
    c.inventory.push('light_body_traveler_tunic');
    c.inventory.push('potion_minor_healing');
    c.inventory.push('potion_minor_healing');
    c.inventory.push('tent_ragged_bedroll');

    // Auto-equip the starter weapon and armor for a friendlier first Status screen.
    equip(c, weaponId);
    equip(c, 'light_body_traveler_tunic');
  }

  return {
    getItem: getItem,
    ensureFields: ensureFields,
    carryCapacity: carryCapacity,
    currentWeight: currentWeight,
    canUse: canUse,
    addItem: addItem,
    removeFromInventory: removeFromInventory,
    equip: equip,
    unequip: unequip,
    discard: discard,
    equippedArmorTotal: equippedArmorTotal,
    equippedMagicArmorTotal: equippedMagicArmorTotal,
    refreshWeaponBonus: refreshWeaponBonus,
    grantStarterKit: grantStarterKit,
    starterWeaponId: starterWeaponId,
    EQUIP_SLOTS: EQUIP_SLOTS
  };
})();

window.Game = Game;
