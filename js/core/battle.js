// HeroRPG remake — battle engine (DESIGN.md §4 Combat, §5 Techniques).
// Pure state machine: no DOM access anywhere in this file (PLAN.md architecture, Phase 3 spec).
// All randomness is routed through Game.Battle._rng() (default Math.random) so tests can stub it.
//
// Battle end phases:
//   'won'         — monster HP reached 0; rewards granted via onWin().
//   'lost'        — player HP reached 0; deaths+1, no rewards, no loss (New_Player_Guide.md).
//   'fled'        — the player escaped; no rewards; Fury resets (Recent_Updates.md 2007-08-11).
//   'monsterFled' — the monster's energy bar emptied and it "immediately escaped"
//                   (archived: New_Player_Guide.md). Modeled as its own phase, distinct from
//                   'won': the monster was NOT defeated, so NO rewards of any kind are granted.

var Game = window.Game || {};

Game.Battle = (function () {

  function rng() {
    return Game.Battle._rng();
  }

  function getMonsterDef(monsterId) {
    var list = Game.Data.monsters || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === monsterId) return list[i];
    }
    return null;
  }

  function getTech(techId) {
    var list = Game.Data.techs || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === techId) return list[i];
    }
    return null;
  }

  function deepCopyMonster(def) {
    var copy = JSON.parse(JSON.stringify(def));
    copy.hpMax = def.hp;
    copy.energyMax = def.energy;
    copy.statuses = []; // active statuses on the monster (e.g. Poison)
    return copy;
  }

  // ---------------- Fear (archived: Fear.md; Recent_Updates.md 2007-04-06) ----------------

  function fearLevels(battle) {
    var diff = battle.monster.level - battle.player.level;
    // [revised] docs/SPEC-FIRST-LEVELS.md §2.1: a newcomer feels no Fear short of being overwhelmed.
    if (battle.player.level < BALANCE.FEAR_START_LEVEL && diff < BALANCE.FEAR_OVERWHELM_LEVELS) return 0;
    diff = diff > 0 ? diff : 0;
    return Game.Charms ? Game.Charms.fearLevels(battle, diff) : diff;
  }

  // Multiplier applied to all player stat-derived numbers, including spell damage but NOT
  // healing ("Fear affects spell damage (not healing)" — Recent_Updates.md 2007-04-06).
  function fearMultiplier(battle) {
    var levels = fearLevels(battle);
    if (levels <= 0) return 1;
    var mult = 1 - levels * BALANCE.FEAR_STAT_PENALTY_PER_LEVEL;
    return mult < 0 ? 0 : mult; // invented floor: Fear cannot push a stat below zero
  }

  // [invented] docs/SPEC-FEAR-OVERWHELM.md §1: the monster is far enough above the hero that its
  // actions hit harder (monsterAct).
  function isOverwhelmed(battle) {
    return fearLevels(battle) >= BALANCE.FEAR_OVERWHELM_LEVELS;
  }

  // ---------------- Secondary stats (docs/SPEC-SECONDARY-STATS.md §2.1, Fear interaction D8) ----------------

  // Battle-scoped wrapper around Game.Character.getSecondaryStat that applies the Fear rule (D8,
  // sim-locked §3.1): at SECONDARY_FEAR_SUPPRESS_LEVELS (5) or more levels below the enemy, every
  // new stat is 0 — including spellPower. Below that (1-4 levels down), every stat except Luck and
  // Spell Power is scaled by fearMultiplier (Spell Power needs no extra factor there because tech
  // damage is already Fear-multiplied downstream; Luck is never Fear-scaled, §2.1). Reads
  // Game.state.battle directly (same discipline as playerStatKindBuff) so techEffectivePower, which
  // has no battle param and also runs OUTSIDE battle (Techs screen preview), can share this helper
  // — outside battle (no active battle) the plain unscaled aggregator value is returned.
  function secondaryStat(c, key) {
    var raw = Game.Character.getSecondaryStat(c, key);
    var battle = Game.state && Game.state.battle;
    if (!battle) return raw;
    if (fearLevels(battle) >= BALANCE.SECONDARY_FEAR_SUPPRESS_LEVELS) return 0;
    if (key === 'luck' || key === 'spellPower') return raw;
    return raw * fearMultiplier(battle);
  }

  // Block (§2.5) is already-capped by Game.Character.getBlockChance (it includes the Shields
  // skill-level term on top of the aggregated `block` stat), so it is Fear-scaled the same way as
  // every other new stat (§2.1: "multiply the already-capped value by fearMultiplier"), via this
  // battle-scoped wrapper rather than routing it through secondaryStat (which reads the
  // UNCAPPED/un-skill-adjusted aggregator value only).
  function blockChanceInBattle(battle) {
    var raw = Game.Character.getBlockChance(battle.player);
    if (fearLevels(battle) >= BALANCE.SECONDARY_FEAR_SUPPRESS_LEVELS) return 0;
    return raw * fearMultiplier(battle);
  }

  // ---------------- Dodge / glancing / double attack (invented scalings, DESIGN.md §4) ----------------

  // docs/SPEC-ROGUE-BOSS-COST.md §2.1 [invented]: Dexterity gives a diminishing-returns dodge curve
  // (never above DEX_DODGE_MAX, so Dex ALONE cannot reach DODGE_CAP); the Dodge skill multiplies that
  // Dex term (x(1 + DODGE_PER_SKILL_LEVEL per level)); class passives ('dodge_pct'), shrine 'dodge'
  // blessings and typed 'dodge' buffs (Fleetstep/Sidestep) are a further multiplier on the result;
  // DODGE_BASE is added flat last, then the hard DODGE_CAP. Called both in-battle (monsterAct) and
  // out-of-battle (screen-status.js character-sheet display), so the typed buff is read from
  // Game.state.battle directly (see playerStatKindBuff) — outside battle it safely reads 0.
  function playerDodgeChance(c) {
    var dodgeSkill = (c.skills['Dodge'] && c.skills['Dodge'].level) || 0;
    var dexDodge = BALANCE.DEX_DODGE_MAX * c.dexterity / (c.dexterity + BALANCE.DEX_DODGE_HALF);
    var baseDodge = dexDodge * (1 + BALANCE.DODGE_PER_SKILL_LEVEL * dodgeSkill);
    var bonus = 0;
    if (Game.World && Game.World.shrineBonus) bonus += Game.World.shrineBonus(c, 'dodge');
    if (Game.Classes && Game.Classes.classBonus) bonus += Game.Classes.classBonus(c, 'dodge_pct');
    bonus += playerStatKindBuff('dodge');
    var charmDodge = Game.Charms ? Game.Charms.dodgeBonus(Game.state && Game.state.battle) : 0; // docs/SPEC-CHARMS.md
    return Math.min(BALANCE.DODGE_CAP, BALANCE.DODGE_BASE + baseDodge * (1 + bonus) + charmDodge);
  }

  // docs/SPEC-NONDEX-DEFENSE.md §2.1 [invented]: Bracing — Heavy/Medium Armor you know how to wear
  // (head/body/legs/feet pieces only, per piece /4) softens every monster hit that lands, applied in
  // monsterAct after the penetration floor and before Block/Defend. Endurance multiplies the armor-
  // skill brace; BRACE_CAP; Fear-scaled like every other defensive stat. Light Armor and shields
  // contribute nothing. Exported for the Status skill line and tests.
  function playerBraceFraction(battle) {
    var c = battle.player;
    var slots = ['head', 'body', 'legs', 'feet'];
    var skillBrace = 0;
    for (var i = 0; i < slots.length; i++) {
      var itemId = c.equipment && c.equipment[slots[i]];
      var item = itemId ? Game.Inventory.getItem(itemId) : null;
      if (!item || (item.skill !== 'Heavy Armor' && item.skill !== 'Medium Armor')) continue;
      var lvl = (c.skills[item.skill] && c.skills[item.skill].level) || 0;
      skillBrace += BALANCE.BRACE_PER_ARMOR_SKILL_LEVEL * lvl / 4;
    }
    var brace = Math.min(BALANCE.BRACE_CAP, skillBrace * (1 + BALANCE.BRACE_PER_ENDURANCE * c.endurance));
    return brace * fearMultiplier(battle);
  }

  // invented: monsters have no Dexterity stat in the Phase 3 data shape — their dodge scales
  // off their level instead.
  function monsterDodgeChance(monster) {
    // Phase 7 retune: see BALANCE.MONSTER_DODGE_PER_LEVEL — the old level-based scaling made
    // endgame monsters dodge 1-in-3 attacks and stalled fights.
    var chance = Math.min(BALANCE.MONSTER_DODGE_CAP, BALANCE.DODGE_BASE + monster.level * BALANCE.MONSTER_DODGE_PER_LEVEL);
    // v1.4 P4 (G3) Dragon Kick limit-break rider: a flat dodge-chance reduction for the rest of the
    // battle, floored at 0 — transient on the battle's monster COPY only (deepCopyMonster deep-
    // clones the def; this never mutates the shared js/data/monsters.js entry). Cosmetic-scale,
    // not sim-gated (docs/SPEC-V1.4-GAMEPLAY.md §5 G3; balance.js LB_DRAGON_KICK_DODGE_DEBUFF).
    if (monster.dodgeDebuff) chance = Math.max(0, chance - monster.dodgeDebuff);
    return chance;
  }

  // ---------------- Feature A: Escape can fail (relative-power based) ----------------
  // invented (user-directed): replaces the old "fleeing always succeeds" Phase 3 stand-in.
  // Higher relative level, a badly wounded monster (can't give chase), help the escape; a boss
  // fights back harder. Clamped [FLEE_MIN, FLEE_MAX] — see balance.js comment for the archived
  // Energy.md citation on why flee must stay attemptable (not guaranteed) even at 0 Energy.
  function fleeChance(battle) {
    if (Game.Charms && Game.Charms.sureEscape(battle)) return 1; // docs/SPEC-CHARMS.md
    var c = battle.player, m = battle.monster;
    var chance = BALANCE.FLEE_BASE +
      BALANCE.FLEE_PER_LEVEL_DIFF * (c.level - m.level) +
      BALANCE.FLEE_WOUNDED_BONUS * (1 - m.hp / m.hpMax) -
      (m.boss ? BALANCE.FLEE_BOSS_PENALTY : 0);
    return Math.max(BALANCE.FLEE_MIN, Math.min(BALANCE.FLEE_MAX, chance));
  }

  function playerDoubleAttackChance(c) {
    var daSkill = (c.skills['Double Attack'] && c.skills['Double Attack'].level) || 0;
    var chance = BALANCE.DOUBLE_ATTACK_BASE + c.dexterity * BALANCE.DOUBLE_ATTACK_PER_DEX + daSkill * BALANCE.DOUBLE_ATTACK_PER_SKILL_LEVEL;
    // v1.1 revision: active-class "double_attack_flat" passives (e.g. Gladiator's Relentless
    // Assault — js/data/classes.js; js/core/classes.js classBonus, guarded-hook style matching
    // Game.World.shrineBonus).
    if (Game.Classes && Game.Classes.classBonus) chance += Game.Classes.classBonus(c, 'double_attack_flat');
    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 1, Tempo): a typed 'double_attack' buff, same
    // discipline as playerDodgeChance above — read from Game.state.battle, applied before the cap.
    chance += playerStatKindBuff('double_attack');
    return Math.min(BALANCE.DOUBLE_ATTACK_CAP, chance);
  }

  function rollVariance(base) {
    var v = BALANCE.DAMAGE_VARIANCE;
    return base * (1 + (rng() * 2 - 1) * v); // uniform in [1-v, 1+v]
  }

  // docs/SPEC-SECONDARY-STATS.md §2.2 (U3): the three-way roll. The SAME single rng() call that
  // used to decide glancing-or-not now also decides a crit, in the SAME position (before
  // rollVariance's own internal rng() call) — RNG call count/order unchanged from before this
  // spec. Used at every player hit site that could crit (§2.2 table): attack() main hit(s) and
  // offhand swing, useTech() weapon-tech per-hit rolls, damage/drain spell techs, and the
  // offhandFollowup swing. NOT limitBreak() (D4: no crit) and NOT damageCompanion/monsterAct
  // (U4: monsters never crit).
  function rollHitVariance(c, base) {
    var r = rng();
    var forced = !!Game.Charms && Game.Charms.forcedCrit(Game.state.battle); // docs/SPEC-CHARMS.md
    var glancing = !forced && r < BALANCE.GLANCING_CHANCE;
    var raw = rollVariance(base);
    var crit = false;
    if (glancing) {
      raw *= BALANCE.GLANCING_MULT;
    } else if (forced || r < BALANCE.GLANCING_CHANCE + secondaryStat(c, 'critChance')) {
      crit = true;
      // every caller is a hit that lands, so this counts the fight's critical hits
      if (Game.state.battle && Game.state.battle.facts) Game.state.battle.facts.crits += 1;
      raw *= (1 + secondaryStat(c, 'critDamage'));
    }
    return { raw: raw, glancing: glancing, crit: crit };
  }

  // Monster resistances are stored as "multiplier taken by damage of that grade" (spec shape):
  // 0.5 means the monster takes 50% less of that grade; negative values mean vulnerability.
  function applyResistance(monster, grade, amount) {
    if (!grade) return amount;
    var res = (monster.resistances && typeof monster.resistances[grade] === 'number') ? monster.resistances[grade] : 0;
    return amount * (1 - res);
  }

  // The elements a monster is weak to and resists, strongest first, for the screens and the wiki:
  // { weak: ['Light (+25% damage)'], resists: ['Dark (−50% damage)'] }.
  function elementTraits(monster) {
    var res = monster.resistances || {};
    function list(sign) {
      return Object.keys(res).filter(function (g) { return res[g] * sign > 0; })
        .sort(function (a, b) { return (res[b] - res[a]) * sign; })
        .map(function (g) { return g + ' (' + (sign < 0 ? '+' : '−') + Math.round(Math.abs(res[g]) * 100) + '% damage)'; });
    }
    return { weak: list(-1), resists: list(1) };
  }

  // Eidas and the legendary beasts that are called by a name of their own (docs/SPEC-TRIP-EXPANSION.md section 9).
  var PROPER_NAME = /^(Eidas\b|Old Greytusk|Subject Nine|Stormcrest|Whitemaw|Briarback)/;

  // Articles for names in messages. Never write 'the ' + name or 'a ' + name by hand: some monster
  // and item names already carry "The", which is not repeated, and proper names (PROPER_NAME)
  // take no article. The default is sentence-start; midSentence lower-cases it.
  function bareName(name) {
    return name.indexOf('The ') === 0 ? name.slice(4) : name;
  }

  // "The <name>".
  function withThe(name, midSentence) {
    if (PROPER_NAME.test(name)) return name;
    return (midSentence ? 'the ' : 'The ') + bareName(name);
  }

  // "A <name>" / "An <name>"; "The <name>" when the name carries the article itself. Single letters
  // read by their sound: "an F-Class Crystal".
  function withA(name, midSentence) {
    // There is only one Mother of the Reeds.
    if (PROPER_NAME.test(name) || /^(The |Mother of )/.test(name)) return withThe(name, midSentence);
    var article = /^([AEIOU]|[FHLMNRSX]-)/.test(name) ? 'An ' : 'A ';
    return (midSentence ? article.toLowerCase() : article) + name;
  }

  function theName(monster, midSentence) {
    return withThe(monster.name, midSentence);
  }

  // A champion's own affix, or one a Colosseum Trial gives to every opponent.
  function hasAffix(monster, affix) {
    return monster.affix === affix || !!(monster.trialAffixes && monster.trialAffixes[affix]);
  }

  // How strong that affix is: `normal`, or what the Trial sets (docs/SPEC-ENDGAME-LOOP.md §5.1).
  function affixPower(monster, affix, normal) {
    return (monster.trialAffixes && monster.trialAffixes[affix]) || normal;
  }

  // A heal after Haunting (Feature B) or a Colosseum Trial that weakens healing
  // (docs/SPEC-ENDGAME-LOOP.md §5.1). The two don't stack; the harsher one counts.
  function reducedHeal(battle, amount) {
    var haunted = !!(Game.Character && Game.Character.hasAffliction && Game.Character.hasAffliction(battle.player, 'haunting'));
    var mult = Math.min(haunted ? BALANCE.HAUNTING_HEAL_MULT : 1, battle.arena ? Game.Arena.healingMult() : 1);
    return mult === 1 ? amount : Math.max(1, Math.round(amount * mult));
  }

  function log(battle, message) {
    battle.log.push(message);
  }

  // docs/SPEC-OILS-WEATHER.md: weather and home element (envMult) and the weapon's oil (weaponMult).
  function envMult(battle, grade, byHero) {
    return Game.Elements ? Game.Elements.envMult(battle, grade, byHero) : 1;
  }

  function weaponMult(battle) {
    return Game.Elements ? Game.Elements.weaponMult(battle) : 1;
  }

  // ---------------- Start ----------------

  function start(monsterId, options) {
    var def = getMonsterDef(monsterId);
    var c = Game.state.character;
    if (!def || !c) return null;

    // docs/SPEC-HUNTING-TRIPS.md section 6: a thief brings the numbers of the area.
    if (options && options.stats) {
      def = JSON.parse(JSON.stringify(def));
      for (var key in options.stats) def[key] = options.stats[key];
    }

    var monsterCopy = deepCopyMonster(def);
    // docs/SPEC-ENDGAME-LOOP.md §5.1: champion affixes a Trial gives to every opponent of the run.
    var trialAffixes = (options && options.arena && options.arena.affixes) || {};

    // Enemy-variety pass: Champion encounters (invented; flavor-credited to the archived
    // "Champion Bosses" forum-thread title, reference/site/homepage_2006.md — see balance.js
    // CHAMPION_* comment). Only the deep COPY is transformed here — the shared def in
    // js/data/monsters.js is never mutated, so every other battle against this monster id stays
    // normal. Passed by a hunting trip and the Colosseum, never at a Lair.
    if (options && options.champion) {
      monsterCopy.champion = true;
      monsterCopy.name = 'Champion ' + monsterCopy.name;
      monsterCopy.hp = Math.round(monsterCopy.hp * BALANCE.CHAMPION_HP_MULT);
      monsterCopy.hpMax = Math.round(monsterCopy.hpMax * BALANCE.CHAMPION_HP_MULT);
      monsterCopy.damage = Math.round(monsterCopy.damage * BALANCE.CHAMPION_DAMAGE_MULT);
      // v1.4 P3 (G2): one affix, rolled uniformly through the single rng() stub surface (never a
      // second _rng — CLAUDE.md cardinal rule). docs/SPEC-V1.4-GAMEPLAY.md §4 + P0 RESULTS item 2.
      // A Colosseum champion never rolls an affix the run's Trials already give it.
      var affixes = BALANCE.CHAMPION_AFFIXES.filter(function (a) { return !trialAffixes[a]; });
      // A hunt that showed the Champion first has already drawn its affix.
      monsterCopy.affix = (options.affix && affixes.indexOf(options.affix) !== -1)
        ? options.affix : affixes[Math.floor(rng() * affixes.length)];
    }
    if (options && options.arena) monsterCopy.trialAffixes = trialAffixes;
    // docs/SPEC-ENDGAME-LOOP.md §3: Ascension scales the copy's HP and damage only.
    if (options && options.arena) {
      monsterCopy.hp = Math.round(monsterCopy.hp * options.arena.scale);
      monsterCopy.hpMax = Math.round(monsterCopy.hpMax * options.arena.scale);
      monsterCopy.damage = Math.round(monsterCopy.damage * options.arena.scale);
    }

    // docs/SPEC-HUNTING-TRIPS.md section 2: { kind, danger, reward } of the trip this fight belongs to.
    var trip = (options && options.trip) || null;
    if (trip) {
      monsterCopy.hp = Math.round(monsterCopy.hp * (1 + trip.danger));
      monsterCopy.hpMax = Math.round(monsterCopy.hpMax * (1 + trip.danger));
      monsterCopy.damage = Math.round(monsterCopy.damage * (1 + trip.danger));
      monsterCopy.tripReward = trip.reward;
      if (trip.kind === 'beast') monsterCopy.beast = true;
    }

    var battle = {
      trip: trip,
      monster: monsterCopy,
      player: c, // live character object (single-save game); battle reads/writes it directly
      log: [],
      phase: 'active', // 'active' | 'won' | 'lost' | 'fled' | 'monsterFled'
      pendingLoot: null,
      pendingStolenLoot: null, // v1.2 Phase 1 item 4: Thievery's extra drop-table roll on win
      lootMessage: null,
      // archived: New_Player_Guide.md "Who gets to attack first depends on whose dexterity is
      // higher." Monsters have no modeled Dexterity — invented: a monster's effective dexterity
      // equals its level for turn-order purposes. Tie -> player (spec).
      // Camping risk (Game.World.camp(), reference/forum/t-756.md): an ambush battle always gives
      // the monster first strike regardless of Dexterity — invented: you were asleep.
      playerFirst: (options && options.ambush) ? false : c.dexterity >= (def.dexterity !== undefined ? def.dexterity : def.level),
      ambush: !!(options && options.ambush),
      techsUsedThisBattle: {}, // magic-school skill name -> true (for win skill XP)
      attackedThisBattle: false,
      hitWhileWearingArmor: {}, // equip slot -> true (for win armor-skill XP)
      rewards: null,
      // What happened in the fight, for the Eidolon deeds (docs/SPEC-EIDOLONS.md section 6).
      // rounds counts the hero's actions, so the one that ends the fight is included.
      facts: { items: 0, healItems: 0, techs: 0, dodges: 0, crits: 0, rounds: 0 }
    };
    if (options && options.eidolonRival) battle.eidolonRival = options.eidolonRival;
    if (options && options.arena) {
      battle.arena = true;
      battle.round = 0;
    }

    // docs/SPEC-OILS-WEATHER.md: fixed for the fight, never saved. None at a boss or in the Colosseum.
    battle.coat = null;
    battle.env = (Game.Elements && !battle.arena && !monsterCopy.boss) ? Game.Elements.envFor(c, c.currentLocation) : null;

    // The battle owns a per-battle status list on the player (cleared on start so poison etc.
    // never leaks between battles or into the save).
    battle.playerStatuses = [];

    // v1.9 (SPEC-COMPANION-SYSTEM.md §2.1): if a companion is bound, build a transient
    // battle.companion VIEW from the persisted character.companion — mirrors deepCopyMonster's
    // own def+state split above. hp/hpMax/armor/magicArmor are re-derived from the kind def +
    // character.level EVERY battle (D5: they scale off level only, never stored), so a level-up
    // between battles is picked up automatically; hp is clamped to the freshly-computed hpMax.
    // battle.companion is itself transient and NEVER persisted (js/core/save.js strips
    // state.battle wholesale, same as the rest of `battle`) — only character.companion survives.
    battle.companion = null;
    if (c.companion && Game.Companion) {
      var compKind = Game.Companion.getKind(c.companion.kindId);
      if (compKind) {
        var compHpMax = Game.Companion.hpMaxFor(c);
        battle.companion = {
          kindId: c.companion.kindId,
          def: compKind,
          hp: Math.min(c.companion.hp, compHpMax),
          hpMax: compHpMax,
          armor: Game.Companion.armorFor(c),
          magicArmor: Game.Companion.magicArmorFor(c),
          statuses: [] // per-battle only (e.g. Taunt) — never persisted
        };
      }
    }

    log(battle, withA(monsterCopy.name) + ' (Lv ' + def.level + ') appears!');

    if (monsterCopy.champion) {
      log(battle, 'A Champion prowls the area — it looks far stronger than its kin!');
      if (monsterCopy.affix) {
        log(battle, (battle.arena && monsterCopy.affix === 'hoarder') ? ARENA_HOARDER_ANNOUNCE : AFFIX_ANNOUNCE[monsterCopy.affix]);
      }
    }
    if (Game.Charms) { // docs/SPEC-CHARMS.md section 3
      Game.Charms.begin(battle, rng);
      battle.playerFirst = Game.Charms.playerFirst(battle, battle.playerFirst);
    }
    if (isOverwhelmed(battle)) {
      // docs/SPEC-FEAR-OVERWHELM.md §1
      log(battle, 'Fear overwhelms you — this foe is far above your level, and its blows land twice as hard.');
    } else if (fearLevels(battle) > 0) {
      log(battle, 'A yellow bar of Fear creeps in — this foe is above your level.');
    }

    Game.state.battle = battle;
    if (Game.Notes && !battle.arena) Game.Notes.meet(c, monsterCopy.id); // docs/SPEC-HUNTERS-NOTES.md section 1

    // First strike: if the monster is faster (or this is a camp ambush), it acts once before the
    // player's first action.
    if (!battle.playerFirst) {
      if (battle.ambush) {
        log(battle, 'You are ambushed while you sleep!');
      } else {
        log(battle, theName(battle.monster) + ' is faster and strikes first!');
      }
      monsterAct(battle);
    }
    if (Game.Charms) Game.Charms.planAhead(battle, rng);
    if (Game.Elements) Game.Elements.autoCoat(battle);

    return battle;
  }

  // ---------------- End checks ----------------

  function isOver(battle) {
    return battle.phase !== 'active';
  }

  function checkEnd(battle) {
    if (isOver(battle)) return true;
    if (battle.player.hitPoints <= 0 && !(Game.Charms && Game.Charms.survives(battle))) {
      battle.phase = 'lost';
      log(battle, 'You have been defeated...');
      onLoss(battle);
      return true;
    }
    if (battle.monster.hp <= 0) {
      battle.phase = 'won';
      log(battle, theName(battle.monster) + ' has been defeated!');
      onWin(battle);
      return true;
    }
    // SPEC-ENDGAME-LOOP §9.1 A6: nothing escapes the arena.
    if (battle.monster.energy <= 0 && !battle.arena) {
      // archived: New_Player_Guide.md "If your opponent's energy bar depletes completely, they
      // will immediately escape from battle." Distinct 'monsterFled' phase with NO rewards —
      // the monster was not defeated, and only "If you win, you may get several things".
      battle.phase = 'monsterFled';
      log(battle, theName(battle.monster) + "'s energy is spent — it escapes from battle! You gain nothing.");
      // v1.3.1 fix 7: every other battle-end phase (win/loss/flee/cutoff-win) already ticks shrine
      // buffs down and persists (see the same call in onWin/onLoss/flee below) — monsterFled was
      // the one phase that skipped both, closing a player-favorable gap (a free battle-end that
      // cost a shrine buff none of its remaining battles, and could revert on a later un-persisted
      // reload).
      persistCompanionOnBattleEnd(battle); // v1.9: monsterFled still writes back/disperses the companion
      // Neither a win nor a loss: the Eidolon deeds treat it like fleeing.
      if (Game.Eidolons) Game.Eidolons.onFlee(battle.player);
      if (Game.World && Game.World.tickShrineBuffsOnBattleEnd) Game.World.tickShrineBuffsOnBattleEnd(battle.player);
      if (Game.persist) Game.persist();
      return true;
    }
    return false;
  }


  // ---------------- Statuses (invented simple effects; names archived in Version_2.1_Changes.md) ----------------

  function playerBuffDamageBonus(battle) {
    var bonus = 0;
    for (var i = 0; i < battle.playerStatuses.length; i++) {
      var st = battle.playerStatuses[i];
      // v1.4 P4 (G3): Rage's armor rider (below) reuses this exact same {type:'buff', name,
      // power, turnsLeft} shape but marks itself statKind:'armor' so it is picked up by
      // playerBuffArmorBonus() instead of being double-counted here as bonus Damage.
      // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 1): widened from `statKind !== 'armor'` to
      // `!statKind` — now that 'dodge'/'double_attack'/'spellpower' typed buffs also exist, ONLY
      // untyped (legacy) buffs add flat Damage here; every typed buff is read by its own dedicated
      // site (playerDodgeChance/playerDoubleAttackChance/techEffectivePower/playerBuffArmorBonus).
      if (st.type === 'buff' && !st.statKind) bonus += st.power;
    }
    // Phase 4: Spirit Shrine "Battle Fervor" buff adds flat Damage for its remaining battles
    // (js/data/shrine.js), on top of any in-battle tech buffs above.
    if (Game.World && Game.World.shrineBonus) bonus += Game.World.shrineBonus(battle.player, 'damage');
    return bonus;
  }

  // v1.4 P4 (G3): Rage limit-break rider — flat +Armor for a few turns. Mirrors
  // playerBuffDamageBonus's shape exactly, but sums only the armor-flavored buff entries (see the
  // statKind check above) so a Rage buff never also inflates outgoing Damage.
  function playerBuffArmorBonus(battle) {
    var bonus = 0;
    for (var i = 0; i < battle.playerStatuses.length; i++) {
      var st = battle.playerStatuses[i];
      if (st.type === 'buff' && st.statKind === 'armor') bonus += st.power;
    }
    return bonus;
  }

  // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 1): generalized statKind-buff summer for the three
  // NEW typed buff kinds ('dodge', 'double_attack', 'spellpower'). Unlike playerBuffDamageBonus/
  // playerBuffArmorBonus above (which always run inside a live battle action and so take a
  // `battle` param), this one is called from playerDodgeChance/playerDoubleAttackChance/
  // techEffectivePower, which ALSO run outside any battle (screen-status.js character-sheet display,
  // Techs-screen "effective damage" preview) — so it reads Game.state.battle directly and
  // returns 0 when there is no active battle, rather than requiring every caller to thread a
  // battle reference through code paths that don't have one.
  function playerStatKindBuff(kind) {
    var battle = Game.state && Game.state.battle;
    if (!battle || !battle.playerStatuses) return 0;
    var bonus = 0;
    for (var i = 0; i < battle.playerStatuses.length; i++) {
      var st = battle.playerStatuses[i];
      if (st.type === 'buff' && st.statKind === kind) bonus += st.power;
    }
    return bonus;
  }

  // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 items 3-4): applies/reverts a monster debuff's stat
  // reduction on the battle-transient monster COPY only (deepCopyMonster deep-clones the shared
  // js/data/monsters.js def via JSON.parse(JSON.stringify(...)), so this can never mutate it).
  // `entry.applied` records the ACTUAL amount subtracted (which can be less than `entry.power`
  // once the floor bites), so revertMonsterDebuff always restores the exact pre-debuff value with
  // no drift, even across an expiry or an immediate re-cast-replace. debuffKind 'bleed' applies/
  // reverts nothing here — its effect is the per-round tick in tickMonsterStatuses below, not a
  // stat reduction.
  function applyMonsterDebuff(monster, entry) {
    if (entry.debuffKind === 'damage') {
      entry.applied = monster.damage - Math.max(1, monster.damage - entry.power); // floor 1
      monster.damage -= entry.applied;
    } else if (entry.debuffKind === 'armor') {
      entry.applied = monster.armor - Math.max(0, monster.armor - entry.power); // floor 0
      monster.armor -= entry.applied;
    }
  }

  function revertMonsterDebuff(monster, entry) {
    if (entry.debuffKind === 'damage' || entry.debuffKind === 'armor') {
      monster[entry.debuffKind] += (entry.applied || 0);
    }
  }

  // v1.2 Phase 1 item 8 (Curse): true while any 'curse' entry is active among the player's
  // per-battle statuses. NAME [archived] Version_2.1_Changes.md; effect/numbers [invented] — see
  // balance.js CURSE_* comment.
  function playerCurseActive(battle) {
    for (var i = 0; i < battle.playerStatuses.length; i++) {
      if (battle.playerStatuses[i].type === 'curse') return true;
    }
    return false;
  }

  function playerCurseMultiplier(battle) {
    return playerCurseActive(battle) ? BALANCE.CURSE_DAMAGE_MULT : 1;
  }

  // v1.4 P3 (G2): true while any 'poison' entry is active — mirrors playerCurseActive above.
  // Used by the Venomous champion affix so it never stacks a second poison instance.
  function playerPoisoned(battle) {
    for (var i = 0; i < battle.playerStatuses.length; i++) {
      if (battle.playerStatuses[i].type === 'poison') return true;
    }
    return false;
  }

  // Shared application helpers (single definition point for both status pushes) — used by the
  // existing tech-poisonChance/monster-curseChance paths below AND by the new v1.4 P3 (G2)
  // Venomous affix / boss 'curse' script effect, so every caller applies the identical shape.
  // `line` is logged when it takes hold; Silver Mirror can stop it (docs/SPEC-CHARMS.md).
  function applyPlayerPoison(battle, line) {
    if (Game.Charms && Game.Charms.stopsStatus(battle, 'poison')) return;
    if (line) log(battle, line);
    battle.playerStatuses.push({ type: 'poison', name: 'Poison', turnsLeft: BALANCE.POISON_DURATION_TURNS });
  }

  function applyPlayerCurse(battle, line) {
    if (Game.Charms && Game.Charms.stopsStatus(battle, 'curse')) return;
    if (line) log(battle, line);
    battle.playerStatuses.push({ type: 'curse', name: 'Curse', turnsLeft: BALANCE.CURSE_DURATION });
  }

  // What one round of Bleed or Burn costs the monster now. Also read by js/core/effects.js.
  function statusTick(battle, st) {
    var raw = st.debuffKind === 'burn'
      ? applyResistance(battle.monster, 'Fire', st.power) * envMult(battle, 'Fire', true) : st.power;
    return Math.max(1, Math.round(raw * fearMultiplier(battle) * playerCurseMultiplier(battle)));
  }

  // Ticks the monster's per-battle statuses (Grave Wound's 'bleed' debuff, the Fire companion's
  // 'burn' debuff) once per round, mirroring tickPlayerStatuses below exactly but on the OTHER
  // side of the fight. v1.9 (SPEC-COMPANION-SYSTEM.md D0): the retired Conjurer "Elemental
  // Servitor" ('servitor' status/pickWeaknessGrade) that used to tick here is SUPERSEDED by the
  // companion system (js/core/companion.js) — a companion is a real combatant with its own HP/
  // turn/target now, so its damage output lives in Game.Companion.act (called from finishRound),
  // not in this per-round status tick.
  function tickMonsterStatuses(battle) {
    if (isOver(battle)) return;
    var remaining = [];
    var statuses = battle.monster.statuses || [];
    for (var i = 0; i < statuses.length; i++) {
      var st = statuses[i];
      if (st.type === 'debuff' && st.debuffKind === 'bleed' && battle.monster.hp > 0) {
        // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 3/4, Grave Wound; P0 finding): flat tick —
        // deliberately NO variance/glancing/armor/magic-armor mitigation/resistance (grade null),
        // but Fear and Curse discipline is preserved (P0-locked: a bleed cannot bypass Fear).
        var bleedDmg = statusTick(battle, st);
        battle.monster.hp = Math.max(0, battle.monster.hp - bleedDmg);
        log(battle, theName(battle.monster) + ' bleeds for ' + bleedDmg + ' damage.');
      } else if (st.type === 'debuff' && st.debuffKind === 'burn' && battle.monster.hp > 0) {
        // v1.9 (SPEC-COMPANION-SYSTEM.md §2.4): the Fire companion's Burn DoT (applied by
        // js/core/companion.js act(), refreshed by tech_cmd_conflagration's detonation removing
        // it early) — mirrors the 'bleed' branch's flat-tick shape exactly, but resolves Fire-grade
        // resistance (applyResistance) since Burn IS a graded elemental effect, unlike bleed.
        // Fear/Curse discipline preserved, floored at 1.
        var burnDmg = statusTick(battle, st);
        battle.monster.hp = Math.max(0, battle.monster.hp - burnDmg);
        log(battle, theName(battle.monster) + ' burns for ' + burnDmg + ' damage.');
      }
      st.turnsLeft -= 1;
      if (st.turnsLeft > 0) {
        remaining.push(st);
      } else if (st.type === 'debuff') {
        // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 3): expiry reverts the stat reduction (no-op
        // for 'bleed'/'burn') and logs it wearing off.
        revertMonsterDebuff(battle.monster, st);
        log(battle, theName(battle.monster) + "'s " + st.name + ' wears off.');
      }
    }

    battle.monster.statuses = remaining;
    checkEnd(battle);
  }

  // Ticks the player's per-battle statuses (poison damage, buff duration) once per full round.
  function tickPlayerStatuses(battle) {
    if (isOver(battle)) return;
    var remaining = [];
    for (var i = 0; i < battle.playerStatuses.length; i++) {
      var st = battle.playerStatuses[i];
      if (st.type === 'poison') {
        battle.player.hitPoints = Math.max(0, battle.player.hitPoints - BALANCE.POISON_DAMAGE_PER_TURN);
        log(battle, 'Poison sears you for ' + BALANCE.POISON_DAMAGE_PER_TURN + ' damage.');
      }
      st.turnsLeft -= 1;
      if (st.turnsLeft > 0) {
        remaining.push(st);
      } else if (st.type === 'poison') {
        log(battle, 'The poison wears off.');
      } else if (st.type === 'buff') {
        log(battle, 'Your ' + st.name + ' fades.');
      } else if (st.type === 'curse') {
        log(battle, 'The curse lifts.');
      }
    }
    battle.playerStatuses = remaining;
    checkEnd(battle);
  }

  // v1.9 (SPEC-COMPANION-SYSTEM.md §2.3): reusable path for a MONSTER action's damage to the
  // COMPANION (taunt-redirected basic, or a monster tech with target 'companion'/'both') — rolled
  // INDEPENDENTLY of any simultaneous hit on the player. No Fear/Dodge term: the companion's own
  // combat stats (armor/magicArmor) scale off character LEVEL only (D5, js/data/companions.js),
  // not a player stat Fear would weaken, and no dodge mechanic is specced for a companion — every
  // hit that targets it lands, mitigated only by its own armor (physical) or magicArmor (graded).
  // Disperses the companion (D6-adjacent mid-battle death) when its hp reaches 0: battle.companion
  // is left in place (hp 0) for the rest of the battle so later log/lookup code never crashes on a
  // missing `def`, but battle.companionDispersed is set so persistCompanionOnBattleEnd (below)
  // nulls character.companion at battle end instead of writing back a dead companion.
  function damageCompanion(battle, base, grade, actionName) {
    if (!battle.companion || battle.companion.hp <= 0) return 0;
    var glancing = rng() < BALANCE.GLANCING_CHANCE;
    var raw = rollVariance(base);
    if (glancing) raw *= BALANCE.GLANCING_MULT;
    var mitigation = grade ? battle.companion.magicArmor : battle.companion.armor;
    var dmg = Math.max(1, Math.round(raw - mitigation));
    battle.companion.hp = Math.max(0, battle.companion.hp - dmg);
    log(battle, theName(battle.monster) + (actionName ? ' uses ' + actionName : ' attacks') +
      (glancing ? ' — a glancing blow —' : '') + ' at your ' + battle.companion.def.name + ' for ' + dmg + ' damage.');
    if (battle.companion.hp <= 0) {
      battle.companionDispersed = true;
      log(battle, 'Your ' + battle.companion.def.name + ' is destroyed.');
    }
    return dmg;
  }

  // v1.9 (SPEC-COMPANION-SYSTEM.md §2.1/§2.6): writes the battle-transient companion's current HP
  // back to the persisted character.companion on every NON-loss battle end (won/fled/monsterFled)
  // — mirrors how `battle.player` already IS the live character (no copy to write back). A
  // companion dispersed mid-battle (hp hit 0 — see damageCompanion above) is nulled here instead,
  // so a fully-dead companion never persists with hp:0; it must be re-summoned (an Energy tax).
  // onLoss (D6) nulls character.companion unconditionally and does not call this helper.
  function persistCompanionOnBattleEnd(battle) {
    if (!battle.companion) return;
    if (battle.companionDispersed || battle.companion.hp <= 0) {
      battle.player.companion = null;
    } else if (battle.player.companion) {
      battle.player.companion.hp = battle.companion.hp;
    }
  }

  // ---------------- Monster action (counter after each player action) ----------------

  // docs/SPEC-MONSTER-TECH-POWER.md §2.1 [invented]: a monster tech's power is max(tech.power,
  // round(F x monster.damage)), F = MONSTER_TECH_DAMAGE_FRACTION (regular) or BOSS_TECH_DAMAGE_FRACTION
  // (monster.boss); a tech marked `signature: true` also takes SIGNATURE_TECH_MULT. Reads monster.damage
  // as it stands (after any enrage script). Exported for tests and the wiki.
  function monsterTechPower(monster, tech) {
    var f = monster.boss ? BALANCE.BOSS_TECH_DAMAGE_FRACTION : BALANCE.MONSTER_TECH_DAMAGE_FRACTION;
    var mult = tech.signature ? BALANCE.SIGNATURE_TECH_MULT : 1;
    return Math.max(tech.power, Math.round(mult * f * monster.damage));
  }

  // docs/SPEC-MONSTER-TECH-POWER.md §2.2 [invented]: bosses only swing for BOSS_BASIC_ATTACK_MULT of
  // their damage; regular monsters' basic attack is unchanged. Feeds actionBase, so the charged
  // release and a companion hit by a basic attack scale with it.
  function monsterBasicPower(monster) {
    return monster.boss ? Math.round(BALANCE.BOSS_BASIC_ATTACK_MULT * monster.damage) : monster.damage;
  }

  // Reads the monster's behavior archetype. Returns {windup, tech}: the chances to start a charge
  // and to use a technique.
  function monsterInclination(monster) {
    // v1.5 P2/P3 (docs/SPEC-V1.5-MONSTER-AI.md §3): archetype -> {windupChance, techChance}. ONE
    // interpreter, no per-monster branches. `behavior` absent/'simple' keeps today's AI exactly
    // (windupChance 0, the original 50% tech inclination). 'telegraph' adds the base wind-up
    // chance on top of that same 50% inclination. 'caster' adds the same wind-up chance but raises
    // tech inclination to CASTER_TECH_CHANCE (casts more, still can charge a heavy hit — the
    // charged release itself is untouched, it reuses the basic-attack pipeline exactly as
    // 'telegraph' does). 'enrage' keeps the 50% tech inclination but multiplies its wind-up chance
    // by ENRAGE_CHARGE_MULT while below ENRAGE_HP_FRAC of its own max HP (more frequent charged
    // hits in its death throes) — no new damage term, just a higher roll into the same charge path.
    // 'reactive' is telegraph-capable at the SAME base wind-up chance (50% tech inclination,
    // unchanged) — its distinguishing behavior is the charge-hold reaction in holdCharge, not a different
    // windup/tech roll. 'guardian' leaves windupChance/techChance at their defaults entirely (it
    // never telegraphs — its behavior is the pre-action guard check in raiseGuard, not a charge at all).
    // 'relentless' (docs/SPEC-BOSS-CHARGED-ATTACKS.md §2) uses the base wind-up and tech chances,
    // but winding up does not cost its turn: it goes on to act normally, and releases next turn at
    // RELENTLESS_CHARGED_MULT.
    var windupChance = 0;
    var techChance = 0.5;
    if (monster.behavior === 'telegraph') {
      windupChance = BALANCE.TELEGRAPH_CHARGE_CHANCE;
    } else if (monster.behavior === 'caster') {
      windupChance = BALANCE.TELEGRAPH_CHARGE_CHANCE;
      techChance = BALANCE.CASTER_TECH_CHANCE;
    } else if (monster.behavior === 'enrage') {
      windupChance = BALANCE.TELEGRAPH_CHARGE_CHANCE;
      if (monster.hp / monster.hpMax < BALANCE.ENRAGE_HP_FRAC) windupChance *= BALANCE.ENRAGE_CHARGE_MULT;
    } else if (monster.behavior === 'reactive') {
      windupChance = BALANCE.TELEGRAPH_CHARGE_CHANCE;
    } else if (monster.behavior === 'relentless') {
      windupChance = BALANCE.TELEGRAPH_CHARGE_CHANCE;
    }
    return { windup: windupChance, tech: techChance };
  }

  // A reactive monster may sit on a pending charge instead of releasing it. Returns true when that
  // took its turn.
  function holdCharge(battle, releasing, defending) {
    var monster = battle.monster;
    // v1.5 P3 (docs/SPEC-V1.5-MONSTER-AI.md §3 'reactive'): the archived "intelligent reactions
    // based on hero actions" — when a pending charge would release THIS turn and the player
    // Defended this same turn (the `defending` local captured at the very top of monsterAct),
    // a reactive monster HOLDS the charge instead of releasing into the guard, up to
    // REACTIVE_MAX_CHARGE_DELAYS times per charge (so a player cannot Defend-stall a charge
    // forever — past the cap it releases anyway, still subject to that turn's Defend halving via
    // the ordinary `defending` path in strikePlayer). A no-damage hold: costs the monster's turn exactly
    // like a wind-up does, no rng roll (a deterministic read of the player's own action, not a
    // proc). Checked BEFORE the `releasing` branch in monsterAct so a held charge is never also cleared by
    // it in the same turn.
    if (releasing && monster.behavior === 'reactive' && defending &&
      (battle.charge.delays || 0) < BALANCE.REACTIVE_MAX_CHARGE_DELAYS) {
      battle.charge.delays = (battle.charge.delays || 0) + 1;
      log(battle, theName(monster) + ' holds its charge, watching your guard.');
      checkEnd(battle);
      return true;
    }
    return false;
  }

  // The monster's next choice: drawn now, or ahead of time for Open Notebook (docs/SPEC-CHARMS.md).
  function choiceRoll(battle, key) {
    var plan = battle.charm && battle.charm.plan;
    return plan ? plan[key] : rng();
  }

  // A guardian monster may guard instead of acting. Returns true when that took its turn.
  function raiseGuard(battle, releasing) {
    var monster = battle.monster;
    // v1.5 P3 (docs/SPEC-V1.5-MONSTER-AI.md §3 'guardian'): the mirror of the player's own Defend
    // — before the normal action choice, a guardian monster may guard itself instead of acting:
    // costs its turn, deals no damage, spends no energy, exactly like the player's Defend costs
    // theirs. windupChance is 0 for guardian (never telegraphs, see monsterInclination), so
    // `releasing` is always false here for it; this check still sits behind `!releasing` defensively in case a
    // future archetype combination ever sets both.
    if (monster.behavior === 'guardian' && !releasing && choiceRoll(battle, 'guard') < BALANCE.GUARDIAN_CHANCE) {
      battle.monsterGuard = true; // battle-transient only, never the shared def, never persisted
      log(battle, theName(monster) + ' raises its guard!');
      checkEnd(battle);
      return true;
    }
    return false;
  }

  // May start a new charge. Returns true when winding up took the monster's turn.
  function startCharge(battle, windupChance) {
    var monster = battle.monster;
    if (battle.charge) return false; // held back by Hollow Shell; only a relentless monster gets here
    if (monster.behavior === 'relentless') {
      if (choiceRoll(battle, 'windup') < windupChance) {
        // docs/SPEC-BOSS-CHARGED-ATTACKS.md §2: announce the charge, then take the normal action below.
        // `releasing` was read before this, so this turn's action is un-multiplied. Only bosses carry
        // this behavior, and a boss's name stands without an added "The".
        battle.charge = { mult: BALANCE.RELENTLESS_CHARGED_MULT };
        log(battle, monster.name + ' gathers force for a charged blow, and keeps fighting!');
      }
    } else if (windupChance > 0 && choiceRoll(battle, 'windup') < windupChance) {
      // Wind up instead of acting: no damage, no energy spent — but it still counts as the
      // monster's turn (monsterActionsTaken already incremented in monsterAct). battle.charge lives only
      // on the battle object (never the shared monster def, never persisted) — same discipline as
      // the Frenzied affix's monsterActionsTaken counter.
      battle.charge = { mult: BALANCE.AFFIX_CHARGED_MULT };
      log(battle, theName(monster) + ' rears back, gathering force!');
      checkEnd(battle);
      return true;
    }
    return false;
  }

  // Picks the technique for this action. Returns it, or null for a basic attack.
  function chooseMonsterTech(battle, techChance) {
    var monster = battle.monster;
    // Choose action: a known monster tech (techChance inclination, per archetype)
    // if affordable, else basic attack. A releasing charge always takes the basic-attack path
    // (no tech roll) — it reuses that exact pipeline verbatim, with `chargeMult` applied to
    // `base` in monsterActionBase (do NOT fork the pipeline — docs/SPEC-V1.5-MONSTER-AI.md §2).
    var usedTech = null;
    var affordable = [];
    var list = monster.techs || [];
    for (var i = 0; i < list.length; i++) {
      var t = getTech(list[i]);
      // [invented] docs/SPEC-COMPANION-TARGET-SPECIALS.md §2.1: a companion-targeting special is only
      // in the pool while a live, un-suppressed companion is bound (no rng() call added/removed).
      if (t && t.vsCompanion && !(battle.companion && battle.companion.hp > 0 &&
        !(Game.Companion && Game.Companion.isSuppressed && Game.Companion.isSuppressed(battle)))) continue;
      if (t && t.energyCost <= monster.energy) affordable.push(t);
    }
    if (affordable.length > 0 && choiceRoll(battle, 'tech') < techChance) {
      usedTech = affordable[Math.floor(choiceRoll(battle, 'pick') * affordable.length)];
    }
    return usedTech;
  }

  // What the monster does next, as far as it is decided: { text } for Open Notebook, or null. Its state still counts, so
  // the hero's action can change it.
  function nextMove(battle) {
    if (isOver(battle) || !battle.charm || !battle.charm.plan) return null;
    var monster = battle.monster;
    if (battle.charge) return { text: 'charged blow' };
    if (monster.behavior === 'guardian' && choiceRoll(battle, 'guard') < BALANCE.GUARDIAN_CHANCE) return { text: 'raises its guard' };
    var inclination = monsterInclination(monster);
    var charges = inclination.windup > 0 && choiceRoll(battle, 'windup') < inclination.windup;
    if (charges && monster.behavior !== 'relentless') return { text: 'gathers force for a charged blow' };
    var tech = chooseMonsterTech(battle, inclination.tech);
    return { text: (tech ? tech.name : 'normal attack') + (charges ? ' while gathering force for a charged blow' : '') };
  }

  // Decides who this action hits. Returns {tauntSplit, hitsPlayer, hitsCompanion}.
  function monsterTargets(battle, usedTech) {
    // v1.9 (SPEC-COMPANION-SYSTEM.md §2.3): target resolution. Default (every existing monster,
    // `tech.target` absent) is the PLAYER — unchanged. A monster TECH may declare an explicit
    // `target` ('player'|'companion'|'both'); a plain BASIC attack (no usedTech) instead consults
    // Taunt (Game.Companion.tauntActive) — a live Taunt on the companion (the Earth Golem's Stone
    // Fist/Bulwark) splits the basic with it (here). 'companion' falls back to 'player' if no companion
    // is bound/alive (spec: "falls back to the player").
    var target = (usedTech && usedTech.target) ? usedTech.target : 'player';
    var companionAlive = !!(battle.companion && battle.companion.hp > 0);
    // docs/SPEC-COMPANION-BOSS-COST.md: Taunt SPLITS the basic attack — the companion takes
    // BALANCE.COMPANION_TAUNT_SHARE of it, the player the rest through the normal hit path in strikePlayer.
    var tauntSplit = false;
    if (!usedTech && companionAlive && Game.Companion && Game.Companion.tauntActive(battle)) {
      target = 'both';
      tauntSplit = true;
    }
    if (target === 'companion' && !companionAlive) target = 'player';
    return {
      tauntSplit: tauntSplit,
      hitsPlayer: (target === 'player' || target === 'both'),
      hitsCompanion: (target === 'companion' || target === 'both') && companionAlive
    };
  }

  // How much harder a Frenzied champion hits after `actions` actions. Also read by js/core/effects.js.
  function frenzyMult(battle, actions) {
    if (!hasAffix(battle.monster, 'frenzied')) return 1;
    return 1 + Math.min(BALANCE.AFFIX_FRENZIED_RATE * actions, affixPower(battle.monster, 'frenzied', BALANCE.AFFIX_FRENZIED_CAP));
  }

  // Returns the action's power before any target rolls or mitigates it.
  function monsterActionBase(battle, usedTech, releasing, chargeMult) {
    var monster = battle.monster;
    // Base power/charge/frenzied computed ONCE — shared by every target this action hits; each
    // target is still rolled/mitigated INDEPENDENTLY (spec: "each rolled/mitigated
    // independently"), so a 'both' cleave doesn't let one glancing roll cover two victims.
    // docs/SPEC-MONSTER-TECH-POWER.md §2.1-2.2: a tech scales with the monster (floored at its own
    // power); a boss's basic attack is cut. Read from monster.damage NOW, after any enrage script.
    var actionBase = usedTech ? monsterTechPower(monster, usedTech) : monsterBasicPower(monster);
    // v1.5 P1: a charged release = normal basic-attack damage x AFFIX_CHARGED_MULT, applied to
    // `actionBase` BEFORE the rest of this pipeline (variance/glancing/mitigation/Fear/defending)
    // — reuses it verbatim, same as every other action.
    if (releasing) actionBase *= chargeMult;
    // [invented] docs/SPEC-FEAR-OVERWHELM.md §1: before variance/dodge/mitigation, and before the
    // companion split so its share is multiplied too. The boss backlash is a max-HP share, unaffected.
    if (isOverwhelmed(battle)) actionBase *= BALANCE.FEAR_OVERWHELM_DAMAGE_MULT;
    // SPEC-ENDGAME-LOOP §4: the crowd loses patience (before the companion split, like Overwhelm).
    if (battle.arena) actionBase *= Game.Arena.impatience(battle);
    if (usedTech && usedTech.grade) actionBase *= envMult(battle, usedTech.grade, false);
    // v1.4 P3 (G2) Frenzied champion affix: escalating +5%/action, capped +40% (LOCKED by the P0
    // sim — docs/SPEC-V1.4-GAMEPLAY.md P0 RESULTS item 2; the uncapped version broke the >=85% win
    // floor at L90/100). Applies to the raw base power, upstream of the same variance/glancing/
    // mitigation pipeline every other action already uses.
    if (hasAffix(monster, 'frenzied')) {
      actionBase = Math.round(actionBase * frenzyMult(battle, battle.monsterActionsTaken));
    }
    return actionBase;
  }

  // The action's hit on the companion, with a boss tech's backlash on the summoner.
  function strikeCompanion(battle, actionBase, usedTech, releasing, tauntSplit) {
    var monster = battle.monster;
    var companionDmg = damageCompanion(battle, tauntSplit ? actionBase * BALANCE.COMPANION_TAUNT_SHARE : actionBase, usedTech ? usedTech.grade : null,
      releasing ? 'a charged blow' : (usedTech ? usedTech.name : null));
    // docs/SPEC-COMPANION-TARGET-SPECIALS.md §2.2: a BOSS's backlash tech that lands on the companion
    // also costs the summoner a flat share of max HP — unmitigated (no dodge/Armor/Fear/Block/
    // Bracing/Defend; `defending` is NOT consumed here). Never from a Taunt-split basic or a
    // regular monster.
    if (usedTech && usedTech.backlash && monster.boss && companionDmg > 0) {
      var lash = Math.round(BALANCE.COMPANION_BACKLASH_BOSS_FRAC * battle.player.hitPointsMax);
      battle.player.hitPoints = Math.max(0, battle.player.hitPoints - lash);
      log(battle, 'The severed bond lashes back at you for ' + lash + ' damage.');
    }
  }

  // Rolls the player's Dodge. Returns true when the action misses.
  function playerDodges(battle, usedTech, releasing) {
    var monster = battle.monster;
    // Player dodge roll (Dodge skill + Dex). v1.2 Phase 1 item 3: a successful dodge grants Dodge
    // skill XP at the proc site (use-based skill system; addSkillXp already enforces the 2L+1 cap).
    if (rng() < playerDodgeChance(battle.player)) {
      log(battle, 'You dodge ' + theName(monster, true) + "'s " + (releasing ? 'charged blow' : (usedTech ? usedTech.name : 'attack')) + '!');
      Game.Character.addSkillXp(battle.player, 'Dodge', BALANCE.DODGE_SKILL_XP_PER_PROC);
      battle.facts.dodges += 1;
      return true;
    }
    return false;
  }

  // Rolls and mitigates the action's hit on the player and takes the HP. Returns the damage.
  function strikePlayer(battle, actionBase, usedTech, releasing, defending) {
    var monster = battle.monster;
    var base = actionBase;
    var glancing = rng() < BALANCE.GLANCING_CHANCE;
    var raw = rollVariance(base);
    if (glancing) raw *= BALANCE.GLANCING_MULT;

    // Armor mitigates physical hits; Magic Armor mitigates graded tech hits (DESIGN.md §4).
    // Fear also weakens the player's defensive stat-derived numbers (Fear.md: "lower your
    // stats by 10% for each level").
    var fear = fearMultiplier(battle);
    // v1.4 P4 (G3): a Rage limit-break buff (playerBuffArmorBonus) adds flat Armor on top of the
    // character's own Armor stat, same as every other physical-mitigation term here — Fear reduces
    // it identically (Fear.md: "lower your stats by 10% for each level"), it never touches Magic
    // Armor mitigation (Rage grants Armor, not Magic Armor).
    // docs/SPEC-MONSTER-TECH-POWER.md §2.3: a GRADED tech is Magic Armor's job but now also counts
    // TECH_PHYSICAL_DEFENSE_SHARE (half) of Armor (+ Rage buff); Fear scales the sum.
    var gradedHit = !!(usedTech && usedTech.grade);
    var physicalArmor = Game.Character.getArmor(battle.player) + playerBuffArmorBonus(battle);
    var mitigation = gradedHit
      ? (Game.Character.getMagicArmor(battle.player) + BALANCE.TECH_PHYSICAL_DEFENSE_SHARE * physicalArmor) * fear
      : physicalArmor * fear;
    // [invented] v1.6 P1 (CB-1, SPEC-V1.6-REBALANCE.md §6): penetration floor, DEFENSIVE-ONLY (this
    // is the monster->player hit site) — a hit always deals at least round(raw*FLOOR) regardless of
    // armor, applied BEFORE Defend halving. LOCKED by the P0 sim gate; deliberately NOT applied to
    // any player->monster damage site (attack()/useTech()/limitBreak() keep the plain
    // max(1, raw-mitigation) form) — see balance.js DAMAGE_PENETRATION_FLOOR comment for why this
    // is one-directional.
    var dmg = Math.max(1, Math.round(raw * BALANCE.DAMAGE_PENETRATION_FLOOR), Math.round(raw - mitigation));
    // docs/SPEC-NONDEX-DEFENSE.md §2.1: Bracing (Heavy/Medium Armor skill x Endurance) — after the
    // floor, before Block/Defend. Monster hits on the player only (never status ticks/companion hits).
    // SPEC-MONSTER-TECH-POWER §2.3: Bracing is halved against graded techs.
    dmg = Math.max(1, Math.round(dmg * (1 - playerBraceFraction(battle) * (gradedHit ? BALANCE.TECH_PHYSICAL_DEFENSE_SHARE : 1))));
    // docs/SPEC-SECONDARY-STATS.md §2.5: Block Chance — only against physical hits (a graded tech
    // is Magic Armor's job, cannot be blocked), only rolled when the shield-gated block chance is
    // above 0 (one extra rng() call, never spent otherwise). Applied after the penetration floor
    // above, before Defend halving below, so Block + Defend leaves 25% of the hit.
    // SPEC-MONSTER-TECH-POWER §2.3: a graded tech can now be blocked, at TECH_PHYSICAL_DEFENSE_SHARE
    // (half) of the chance; the roll still happens only when that chance is above 0.
    var blocked = false;
    var blockChance = blockChanceInBattle(battle) * (gradedHit ? BALANCE.TECH_PHYSICAL_DEFENSE_SHARE : 1);
    if (blockChance > 0 && rng() < blockChance) {
      blocked = true;
      dmg = Math.max(1, Math.round(dmg * (1 - BALANCE.BLOCK_REDUCTION)));
      Game.Character.addSkillXp(battle.player, 'Shields', BALANCE.BLOCK_SKILL_XP_PER_PROC);
    }
    if (defending) dmg = Math.max(1, Math.round(dmg * BALANCE.DEFEND_DAMAGE_MULT));

    battle.player.hitPoints = Math.max(0, battle.player.hitPoints - dmg);
    if (blocked) {
      log(battle, 'You catch ' + theName(monster, true) + "'s attack on your shield! You take " + dmg + ' damage.');
    } else {
      log(battle, (releasing ? theName(monster) + ' unleashes its charged blow' : monster.name + (usedTech ? ' uses ' + usedTech.name : ' attacks')) +
        (glancing ? ' — a glancing blow —' : '') + ' for ' + dmg + ' damage.');
    }
    return dmg;
  }

  // What follows a landed hit: leeching, armor wear, poison and curse.
  function monsterHitEffects(battle, usedTech, dmg) {
    var monster = battle.monster;
    // v1.4 P3 (G2) Vampiric champion affix: heals the monster for 25% of the damage it just dealt
    // (post-mitigation), capped at its own hpMax. LOCKED by the P0 sim (docs/SPEC-V1.4-GAMEPLAY.md
    // P0 RESULTS item 2).
    if (hasAffix(monster, 'vampiric')) {
      var vampiricHeal = Math.round(dmg * affixPower(monster, 'vampiric', BALANCE.AFFIX_VAMPIRIC_LEECH));
      if (vampiricHeal > 0) {
        monster.hp = Math.min(monster.hpMax, monster.hp + vampiricHeal);
        log(battle, theName(monster) + ' drinks your blood, healing ' + vampiricHeal + ' HP!');
      }
    }

    // Record armor slots worn while being hit, for post-battle armor-skill XP.
    var slots = Game.Inventory.EQUIP_SLOTS;
    for (var s = 0; s < slots.length; s++) {
      var slot = slots[s];
      if (slot === 'weapon') continue;
      if (battle.player.equipment[slot]) battle.hitWhileWearingArmor[slot] = true;
    }

    // On-hit poison from certain monster techs (e.g. Gnawing Bite).
    if (usedTech && usedTech.poisonChance && rng() < usedTech.poisonChance) {
      applyPlayerPoison(battle, 'You are poisoned!');
    }

    // v1.4 P3 (G2) Venomous champion affix: each successful monster BASIC attack (not techs — a
    // tech that already carries its own poisonChance is unaffected) has a chance to poison the
    // player, but never stacks a second poison instance. LOCKED by the P0 sim
    // (docs/SPEC-V1.4-GAMEPLAY.md P0 RESULTS item 2): 35% on-hit.
    if (!usedTech && hasAffix(monster, 'venomous') && !playerPoisoned(battle) && rng() < BALANCE.AFFIX_VENOMOUS_CHANCE) {
      applyPlayerPoison(battle, 'The venom takes hold — you are poisoned!');
    }

    // v1.2 Phase 1 item 8: Curse status — a monster-level `curseChance` field (analogous to a
    // tech's poisonChance) rolled on any successful hit, basic attack or tech alike (unlike
    // Poison, which is tied to specific monster techs). Battle-scoped debuff; see
    // playerCurseActive/playerCurseMultiplier below for the outgoing-damage halving.
    if (monster.curseChance && rng() < monster.curseChance) {
      applyPlayerCurse(battle, 'A creeping curse settles over you!');
    }
  }

  function monsterAct(battle) {

    if (isOver(battle)) return;
    var monster = battle.monster;
    // v1.4 P3 (G2) Frenzied champion affix: counts monster actions this battle (every action,
    // hit/dodged/tech/telegraph-wind-up alike) — tracked on the battle object, never the shared
    // monster def.
    battle.monsterActionsTaken = (battle.monsterActionsTaken || 0) + 1;

    // Feature C: Defend halves the damage of the monster's very next action, hit or dodged (or a
    // v1.5 telegraph wind-up, which deals no damage at all) — then clears. Captured up front
    // (moved here unchanged from just before the old dodge-roll spot) so the wind-up branch, which
    // returns before that old capture point ever ran, still consumes any pending guard uniformly —
    // Defend always answers the monster's very next action, whatever it turns out to be.
    var defending = !!battle.playerDefending;
    battle.playerDefending = false;

    var inclination = monsterInclination(monster);

    // v1.5 P1 (docs/SPEC-V1.5-MONSTER-AI.md §2, §2a): telegraph wind-up/release. A charge already
    // pending from a previous turn always releases THIS turn — checked first, so no fresh wind-up
    // roll happens while one is already charging. `behavior` absent/'simple' (windupChance 0) never
    // reaches the wind-up branch at all (today's AI, unchanged).
    var releasing = !!battle.charge;
    var chargeMult = 1;

    if (holdCharge(battle, releasing, defending) || raiseGuard(battle, releasing)) return;
    // docs/SPEC-CHARMS.md, Hollow Shell: the charge waits a round. Only a relentless monster acts meanwhile.
    if (releasing && Game.Charms && Game.Charms.delaysCharge(battle)) {
      if (monster.behavior !== 'relentless') return;
      releasing = false;
    }
    if (releasing) {
      chargeMult = battle.charge.mult;
      battle.charge = null;
    } else if (startCharge(battle, inclination.windup)) {
      return;
    }

    var usedTech = releasing ? null : chooseMonsterTech(battle, inclination.tech);

    // Energy: monster attacks also cost monster energy (spec). Basic attacks — including a
    // charged release, which is a basic attack — cost the reduced monster rate (see BALANCE.
    // MONSTER_ATTACK_ENERGY_COST); techs cost their listed energyCost.
    var cost = usedTech ? usedTech.energyCost : BALANCE.MONSTER_ATTACK_ENERGY_COST;
    monster.energy = Math.max(0, monster.energy - cost);

    var targets = monsterTargets(battle, usedTech);
    var actionBase = monsterActionBase(battle, usedTech, releasing, chargeMult);

    // v1.9: resolve the companion hit (if any) BEFORE the player's own dodge roll, so a
    // 'companion'-only target never rolls the player's Dodge at all (nothing is aimed at them).
    if (targets.hitsCompanion) strikeCompanion(battle, actionBase, usedTech, releasing, targets.tauntSplit);
    if (!targets.hitsPlayer) {
      checkEnd(battle);
      return;
    }

    if (targets.tauntSplit) actionBase = actionBase * (1 - BALANCE.COMPANION_TAUNT_SHARE);
    if (playerDodges(battle, usedTech, releasing)) {
      checkEnd(battle);
      return;
    }
    if (Game.Charms && Game.Charms.stopsBlow(battle)) {
      checkEnd(battle);
      return;
    }
    var dmg = strikePlayer(battle, actionBase, usedTech, releasing, defending);
    monsterHitEffects(battle, usedTech, dmg);
    checkEnd(battle);
  }

  // ---------------- Boss scripts (data-driven; docs/SPEC-V1.4-GAMEPLAY.md §4 G2) ----------------
  // ONE interpreter for every scripted boss — no per-boss code branches (the explicit §7 guardrail
  // / scope-creep-magnet warning). js/data/monsters.js gives a boss a
  // `script: [{ atHpFrac, effect, amount, log }, ...]` array; each entry fires exactly once, the
  // first time the monster's HP fraction drops to or below atHpFrac, checked here — after the
  // player's action has resolved and the battle confirmed still active, but before the monster's
  // own counter-attack, so e.g. an 'enrage' entry is already in effect for that very counter.
  // `entry.fired` is set on the battle-transient monster COPY (deepCopyMonster above deep-clones
  // the def via JSON.parse(JSON.stringify(...)), so this never mutates the shared monsters.js def).
  function runBossScript(battle) {
    var monster = battle.monster;
    var script = monster.script;
    if (!script || !script.length) return;
    for (var i = 0; i < script.length; i++) {
      var entry = script[i];
      if (entry.fired) continue;
      if (monster.hp / monster.hpMax > entry.atHpFrac) continue;
      entry.fired = true;
      if (entry.effect === 'enrage') {
        monster.damage = Math.round(monster.damage * entry.amount);
      } else if (entry.effect === 'heal') {
        monster.hp = Math.min(monster.hpMax, monster.hp + Math.round(monster.hpMax * entry.amount));
      } else if (entry.effect === 'curse') {
        applyPlayerCurse(battle, entry.log);
        continue;
      } else if (entry.effect === 'fortify') {
        monster.armor += entry.amount;
      }
      log(battle, entry.log);
    }
  }

  // Runs the monster counter + end-of-round status ticks after a player action, unless the
  // battle already ended. Boss scripts (above) are checked first so a threshold crossed by the
  // player's own action can affect the monster's counter-attack that follows in the same round.
  // v1.9 (SPEC-COMPANION-SYSTEM.md §2.6): decrements the companion's own per-battle statuses
  // (currently only Taunt) once per round — mirrors tickPlayerStatuses/tickMonsterStatuses exactly,
  // one round-resolution slot later. Nothing else ticks here yet (future companion-side DoTs,
  // per spec).
  function tickCompanionStatuses(battle) {
    if (isOver(battle)) return;
    if (!battle.companion) return;
    var remaining = [];
    var statuses = battle.companion.statuses || [];
    for (var i = 0; i < statuses.length; i++) {
      var st = statuses[i];
      st.turnsLeft -= 1;
      if (st.turnsLeft > 0) remaining.push(st);
    }
    battle.companion.statuses = remaining;
  }

  function finishRound(battle) {
    if (isOver(battle)) return;
    // v1.9 (SPEC-COMPANION-SYSTEM.md §2.6): guarded-hook style (CLAUDE.md architecture) — the
    // companion's automatic basic fires FIRST, on the player's own turn, before the monster's
    // counter. If the companion's hit already ended the battle (killed the monster), bail out here
    // exactly like every other player action does (attack()/useTech() already do
    // `if (checkEnd(battle)) return;` at their own call sites) so the monster never gets a "free"
    // counter-attack after already being defeated.
    if (Game.Companion) Game.Companion.act(battle);
    if (checkEnd(battle)) return;
    if (battle.arena) {
      battle.round += 1;
      if (battle.round === Game.Arena.patienceRounds() + 1) {
        log(battle, 'The crowd loses patience! Your opponent now hits harder with every round.');
      }
    }
    runBossScript(battle);
    monsterAct(battle);
    if (Game.Charms) Game.Charms.planAhead(battle, rng);
    tickPlayerStatuses(battle);
    tickMonsterStatuses(battle);
    tickCompanionStatuses(battle);
  }


  // ---------------- Player actions ----------------

  // archived: Energy.md — "When you have insufficient energy to attack or perform another
  // action, you may only end the battle by dying or by fleeing."
  function canAct(battle) {
    return battle && !isOver(battle) && battle.player.energy > 0;
  }

  // The Energy that Attack, Defend or an item (listed cost `cost`) takes now; a Charm can lower it.
  function actionCost(battle, cost) {
    return Game.Charms ? Game.Charms.energyCost(battle, cost) : cost;
  }

  function payEnergy(battle, cost) {
    battle.player.energy = Math.max(0, battle.player.energy - actionCost(battle, cost));
    if (Game.Charms) Game.Charms.paid(battle);
  }

  // v1.5 P1 (docs/SPEC-V1.5-MONSTER-AI.md §2a): Interrupt — the offensive answer to a monster's
  // telegraph wind-up. Call sites (attack(), useTech()'s damage/drain branch, limitBreak()) invoke
  // this AFTER the player's damage for that action has fully resolved (all hits/rounds summed into
  // `dealtDamage`). A Limit Break always interrupts regardless of its own damage (even a dodged
  // one); any other action needs to clear INTERRUPT_THRESHOLD_HP_FRAC of the monster's OWN max HP.
  // Below threshold, battle.charge is left UNTOUCHED — it releases in full on the monster's very
  // next turn (the player gambled on the burst check and lost the window). A no-op whenever no
  // charge is pending, so it is safe to call unconditionally after every damaging player action.
  function tryInterruptCharge(battle, dealtDamage, isLimitBreak) {
    if (!battle.charge) return;
    var threshold = Math.round(battle.monster.hpMax * BALANCE.INTERRUPT_THRESHOLD_HP_FRAC);
    if (isLimitBreak || dealtDamage >= threshold) {
      battle.charge = null;
      log(battle, theName(battle.monster) + "'s charge collapses!");
      if (Game.Charms) Game.Charms.chargeStopped(battle);
    }
  }

  // The monster's dodge chance against a weapon action.
  function weaponDodgeChance(battle) {
    // docs/SPEC-SECONDARY-STATS.md §2.3: Accuracy reduces the monster's dodge chance on weapon
    // actions, floored at 0.
    return Math.max(0, monsterDodgeChance(battle.monster) - secondaryStat(battle.player, 'accuracy'));
  }

  // One extra strike with the offhand weapon, if the player is dual-wielding. Returns the damage
  // dealt (0 without a second weapon or on a dodge).
  function offhandSwing(battle, fear, curseMult, guarding) {
    var offhandItemId = battle.player.equipment.offhand;
    var offhandItem = offhandItemId ? Game.Inventory.getItem(offhandItemId) : null;
    var dualWielding = !!(battle.player.equipment.weapon && offhandItem && offhandItem.damage !== undefined);
    if (!dualWielding) return 0;
    var dwSkillLevel = (battle.player.skills['Dual Wield'] && battle.player.skills['Dual Wield'].level) || 0;
    var dwMult = Math.min(
      BALANCE.DUAL_WIELD_OFFHAND_MULT_BASE + BALANCE.DUAL_WIELD_OFFHAND_MULT_PER_LEVEL * dwSkillLevel,
      BALANCE.DUAL_WIELD_OFFHAND_MULT_CAP
    );
    var offhandBase = (Game.Character.getOffhandDamage(battle.player) + playerBuffDamageBonus(battle)) * fear * curseMult * dwMult;
    var dmgDealt = 0;
    if (rng() < weaponDodgeChance(battle)) {
      log(battle, theName(battle.monster) + ' dodges your offhand strike!');
    } else {
      var hvOff = rollHitVariance(battle.player, offhandBase);
      var rawOff = hvOff.raw * weaponMult(battle), glancingOff = hvOff.glancing;
      var pierceOff = Math.min(BALANCE.ARMOR_PEN_TOTAL_CAP, secondaryStat(battle.player, 'armorPen'));
      var dmgOff = Math.max(1, Math.round(rawOff - battle.monster.armor * (1 - pierceOff)));
      // v1.5 P3 ('guardian'): the offhand swing is part of the SAME player action, so it is
      // reduced by the same pending guard as the main hit(s).
      if (guarding) dmgOff = Math.max(1, Math.round(dmgOff * (1 - BALANCE.GUARDIAN_REDUCTION)));
      battle.monster.hp = Math.max(0, battle.monster.hp - dmgOff);
      dmgDealt = dmgOff;
      log(battle, (hvOff.crit ? 'Critical strike! Your offhand strikes ' : 'Your offhand strikes ') + theName(battle.monster, true) + (glancingOff ? ' with a glancing blow' : '') + ' for ' + dmgOff + ' damage.' + (guarding ? ' (blunted by the guard)' : ''));
    }
    Game.Character.addSkillXp(battle.player, 'Dual Wield', 1);
    return dmgDealt;
  }

  function attack() {
    var battle = Game.state.battle;
    if (!battle || isOver(battle)) return battle;
    // v1.5 P3 (docs/SPEC-V1.5-MONSTER-AI.md §3 'guardian'): snapshot+clear any pending monster
    // guard right at the top, mirroring monsterAct's own `defending` capture exactly — the guard
    // answers whatever the player's very next action in this function turns out to be.
    var guarding = battle.monsterGuard;
    battle.monsterGuard = false;
    if (!canAct(battle)) {
      log(battle, 'You are out of Energy — you can only flee or fall.');
      return battle;
    }
    // archived: New_Player_Guide.md "You may not attack an enemy without a weapon equipped."
    if (!battle.player.equipment.weapon) {
      log(battle, 'You have no weapon equipped and cannot attack.');
      return battle;
    }

    payEnergy(battle, BALANCE.ATTACK_ENERGY_COST);
    battle.attackedThisBattle = true;
    battle.facts.rounds += 1;

    var fear = fearMultiplier(battle);
    // v1.2 Phase 1 item 8: Curse reduces outgoing damage by 25% (attacks AND techs) while active.
    var curseMult = playerCurseMultiplier(battle);
    var baseDamage = (Game.Character.getDamage(battle.player) + playerBuffDamageBonus(battle)) * fear * curseMult;

    var doubleAttack = rng() < playerDoubleAttackChance(battle.player);
    var hits = doubleAttack ? 2 : 1;
    if (doubleAttack) {
      log(battle, 'Double attack!');
      // v1.2 Phase 1 item 3: a Double Attack proc grants Double Attack skill XP at the proc site.
      Game.Character.addSkillXp(battle.player, 'Double Attack', BALANCE.DOUBLE_ATTACK_SKILL_XP_PER_PROC);
    }

    // v1.5 P1: sums every hit this action lands (main hit(s) + the dual-wield offhand swing below)
    // so tryInterruptCharge (called once, after all of this action's damage has resolved) checks
    // the ACTION's total against the interrupt threshold, not any single swing in isolation.
    var totalDmgDealt = 0;
    for (var i = 0; i < hits; i++) {
      if (battle.monster.hp <= 0) break;
      if (rng() < weaponDodgeChance(battle)) {
        log(battle, theName(battle.monster) + ' dodges your attack!');
        continue;
      }
      var hv = rollHitVariance(battle.player, baseDamage);
      var raw = hv.raw * weaponMult(battle), glancing = hv.glancing;
      // docs/SPEC-SECONDARY-STATS.md §2.4: Armor Penetration (no tech armorPierce on a basic
      // attack, so pierce is purely the player's own armorPen stat).
      var pierce = Math.min(BALANCE.ARMOR_PEN_TOTAL_CAP, secondaryStat(battle.player, 'armorPen'));
      var dmg = Math.max(1, Math.round(raw - battle.monster.armor * (1 - pierce)));
      // v1.5 P3 (docs/SPEC-V1.5-MONSTER-AI.md §3 'guardian'): a pending guard halves THIS action's
      // final damage-to-monster, floored at 1 — mirrors the player's own Defend halving exactly.
      if (guarding) dmg = Math.max(1, Math.round(dmg * (1 - BALANCE.GUARDIAN_REDUCTION)));
      battle.monster.hp = Math.max(0, battle.monster.hp - dmg);
      totalDmgDealt += dmg;
      log(battle, (hv.crit ? 'Critical strike! You strike ' : 'You strike ') + theName(battle.monster, true) + (glancing ? ' with a glancing blow' : '') + ' for ' + dmg + ' damage.' + (guarding ? ' (blunted by the guard)' : ''));
    }

    // v1.2 Phase 1 item 5 (Dual Wield): when BOTH the weapon and offhand slots hold a weapon
    // (an offhand Shield has no `.damage` field, so it never triggers this), the basic Attack
    // makes one extra offhand swing after the main hit(s), through the same variance/glancing/
    // fear/armor pipeline, rolling the monster's dodge independently. Dual Wield skill gains XP
    // per swing (use-based skill system).
    if (battle.monster.hp > 0) totalDmgDealt += offhandSwing(battle, fear, curseMult, guarding);

    // v1.5 P1 (docs/SPEC-V1.5-MONSTER-AI.md §2a): Interrupt check — a no-op unless a telegraph
    // charge is pending.
    tryInterruptCharge(battle, totalDmgDealt, false);
    addBuildUp(battle);

    if (checkEnd(battle)) return battle;
    finishRound(battle);
    return battle;
  }

  // docs/SPEC-CRUSHING-BLOW.md [invented]: the technique with `buildUp` that the hero can use in this fight, or null.
  function buildUpTech(c) {
    return (c.techs || []).map(getTech).filter(function (t) {
      return t && t.buildUp && isTechEquipped(c, t.id) && (!Game.Classes || Game.Classes.isClassTechUsable(c, t));
    })[0] || null;
  }

  // One step for every normal attack, also one that is dodged. It stays until the technique lands.
  function addBuildUp(battle) {
    if (buildUpTech(battle.player)) battle.buildUp = Math.min(BALANCE.BUILD_UP_MAX, (battle.buildUp || 0) + 1);
  }

  // A weapon technique's multiplier right now. Without a battle: as it is before any build-up.
  function techPowerMult(battle, tech) {
    var mult = tech.powerMult || 1;
    if (!tech.buildUp || !battle || !battle.buildUp) return mult;
    // Fear weakens the build-up like a secondary stat: with the multiplier, and to nothing from 5 levels up.
    var fear = fearLevels(battle) >= BALANCE.SECONDARY_FEAR_SUPPRESS_LEVELS ? 0 : fearMultiplier(battle);
    return mult + tech.buildUp * battle.buildUp * fear;
  }

  function isTechEquipped(c, techId) {
    if (!c.techSets) return false;
    for (var s = 0; s < c.techSets.length; s++) {
      var set = c.techSets[s] || [];
      for (var i = 0; i < set.length; i++) {
        if (set[i] === techId) return true;
      }
    }
    return false;
  }

  // v1.6 P1 (CB-4, SPEC-V1.6-REBALANCE.md §6): true while a Rod is the character's equipped
  // weapon — shared by techEffectivePower's rod spell-power bonus and useTech's rod tech energy
  // discount, so the guarded Game.Inventory lookup lives in one place. Rods carry a caster
  // identity (spell focus), not a plain melee weapon.
  function isRodEquipped(c) {
    var weaponId = c.equipment && c.equipment.weapon;
    var weapon = (weaponId && Game.Inventory && Game.Inventory.getItem) ? Game.Inventory.getItem(weaponId) : null;
    return !!(weapon && weapon.skill === 'Rods');
  }

  // v1.6 P1 (CB-4, SPEC-V1.6-REBALANCE.md §6): the Energy cost useTech actually charges for a
  // given tech — OFFENSIVE techs (damage/drain) cost less while a Rod is equipped (heal/buff/
  // summon are untouched). Takes a bare character, not a battle, so the Techs screen (out of
  // battle) and the in-battle tech grid (js/ui/screen-battle.js) can show the SAME number this will
  // actually charge, rather than duplicating the formula.
  function effectiveTechEnergyCost(c, tech) {
    var offensiveTech = (tech.effect === 'damage' || tech.effect === 'drain');
    var cost = (offensiveTech && isRodEquipped(c))
      ? Math.round(tech.energyCost * (1 - BALANCE.ROD_TECH_ENERGY_DISCOUNT))
      : tech.energyCost;
    if (tech.summonKind && Game.Arena) cost = Game.Arena.bindCost(cost); // dearer each time in a run
    var battle = Game.state && Game.state.battle;
    return Game.Charms && battle && battle.player === c ? Game.Charms.energyCost(battle, cost, tech) : cost;
  }

  var ARMOR_CLASS_SKILL = { light: 'Light Armor', medium: 'Medium Armor', heavy: 'Heavy Armor' };

  // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 1): human-readable stat names for the buff cast log
  // (D2 note: also disambiguates a typed buff from the untyped legacy "Damage +N" wording).
  var STAT_KIND_LABEL = { armor: 'Armor', dodge: 'Dodge', double_attack: 'Double Attack', spellpower: 'Spell Power' };

  // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 5): checks the three optional equipment-gate tech
  // fields (requiresShield/requiresOffhandWeapon/requiresArmorClass), mirroring the shardCost
  // refusal pattern in useTech — called BEFORE any Energy/shard deduction. Returns a friendly
  // description of what's missing (falsy = gate satisfied or tech has no gate at all).
  function equipmentGateRefusal(c, tech) {
    // docs/SPEC-MATCHING-WEAPONS.md: a technique of a weapon skill needs that kind of weapon in the main hand.
    // Class techniques have no such skill and work with any weapon.
    var weaponNeeded = BALANCE.TECH_WEAPON_NEEDED[tech.skill];
    if (weaponNeeded && !tech.classOnly) {
      var mainId = c.equipment && c.equipment.weapon;
      var mainItem = mainId ? Game.Inventory.getItem(mainId) : null;
      if (!mainItem || mainItem.skill !== tech.skill) return weaponNeeded + ' in your main hand';
    }
    if (tech.requiresShield) {
      var shieldId = c.equipment && c.equipment.offhand;
      var shieldItem = shieldId ? Game.Inventory.getItem(shieldId) : null;
      if (!shieldItem || shieldItem.damage !== undefined) return 'a Shield equipped in your offhand';
    }
    if (tech.requiresOffhandWeapon) {
      var ohId = c.equipment && c.equipment.offhand;
      var ohItem = ohId ? Game.Inventory.getItem(ohId) : null;
      if (!ohItem || ohItem.damage === undefined) return 'a weapon equipped in your offhand';
    }
    if (tech.requiresArmorClass) {
      var wantSkill = ARMOR_CLASS_SKILL[tech.requiresArmorClass];
      var bodyId = c.equipment && c.equipment.body;
      var bodyItem = bodyId ? Game.Inventory.getItem(bodyId) : null;
      if (!bodyItem || bodyItem.skill !== wantSkill) return wantSkill + ' worn on your body';
    }
    return null;
  }

  // What the hero must put on before this technique works, or null. For the screens, so that they show the same
  // needs a cast is refused for.
  function techGearMissing(c, tech) {
    return equipmentGateRefusal(c, tech) ||
      (tech.weaponTech && !(c.equipment && c.equipment.weapon) ? 'a weapon in your main hand' : null);
  }

  // invented: Intelligence spell factors (DESIGN.md §4 "Intelligence factors spell damage";
  // Recent_Updates.md 2007-08-02). Also used by the Techs infobox "effective damage" display
  // (Version_2.1_Changes.md: "Tech dialog boxes show 'effective damage' which figures in
  // intelligence").
  function techEffectivePower(c, tech) {
    if (tech.effect === 'heal') {
      // docs/SPEC-SECONDARY-STATS.md §2.6: Spell Power adds flat power to heals too, same slot as
      // the tech's own power, before the Int scaling term.
      // [invented] docs/SPEC-FEAR-OVERWHELM.md §2: a tech with `healStat` scales with the higher of
      // Intelligence and that stat, same 1% per point.
      var healScale = Math.max(c.intelligence, tech.healStat ? c[tech.healStat] : 0);
      return Math.round((tech.power + secondaryStat(c, 'spellPower')) * (1 + healScale * 0.01)); // invented: mild Int scaling for healing
    }
    if (tech.effect === 'buff') {
      return tech.power; // flat +damage; buff/debuff techs are unchanged by Spell Power (§2.6)
    }
    // v1.6 P1 (CB-2/CB-4, SPEC-V1.6-REBALANCE.md §6): offensive (damage/drain) spell power also
    // scales with the tech's governing magic-school skill level (parallels the weapon-skill damage
    // term in Game.Character.getDamage), and gets a flat bonus while a Rod is equipped (Rods are
    // the caster's weapon, CB-3/CB-4). Both LOCKED by the P0 sim gate.
    var skillLevel = tech.skill ? ((c.skills[tech.skill] || {}).level || 0) : 0;
    var magicSkillMult = 1 + Math.min(BALANCE.MAGIC_SKILL_DAMAGE_PER_LEVEL * skillLevel, BALANCE.MAGIC_SKILL_DAMAGE_CAP);
    var rodMult = isRodEquipped(c) ? (1 + BALANCE.ROD_SPELL_MULT) : 1;
    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 1, Attunement): a typed 'spellpower' buff adds
    // flat power BEFORE the Int/magic-skill/Rod multipliers below. P0 finding (d), deliberate: this
    // is the SAME pipeline the Conjurer servitor tick calls (tickMonsterStatuses, above, passes a
    // synthetic {effect:'damage', power} tech through this exact function), so Attunement also
    // boosts servitor ticks — no special case, single pipeline (see SPEC-TECH-POLARITY.md §0
    // finding d; test_v18_engine.js documents this explicitly).
    // docs/SPEC-COMPANION-SPELLPOWER.md §2.1 [invented]: a companion's own damage (tech.companion, set by
    // js/core/companion.js) draws on NEITHER the Attunement buff NOR the Spell Power stat (D1, 0%). This
    // reverses SPEC-TECH-POLARITY.md finding d and SPEC-SECONDARY-STATS.md D7 for companions only; hero
    // spells, companion command techs cast via useTech, and heals are unaffected.
    var spellpowerBuff = tech.companion ? 0 : playerStatKindBuff('spellpower');
    var spellpowerStat = tech.companion ? 0 : secondaryStat(c, 'spellPower');
    // docs/SPEC-SECONDARY-STATS.md §2.6: Spell Power adds flat power in the same slot as the
    // Attunement typed buff above (both BEFORE the Int/magic-skill/Rod multipliers) — this is the
    // SAME pipeline the Conjurer servitor tick calls (tickMonsterStatuses), so Spell Power boosts
    // servitor ticks too (D7), with no special case.
    return Math.round((tech.power + spellpowerBuff + spellpowerStat) * (1 + c.intelligence * 0.02) * magicSkillMult * rodMult); // invented: Int spell-damage factor
  }

  // Chance for an offensive or debuff spell to take hold, from Intelligence against monster level.
  function spellHitChance(battle) {
    return Math.max(BALANCE.INT_SPELL_HIT_MIN, Math.min(BALANCE.INT_SPELL_HIT_MAX,
      BALANCE.INT_SPELL_HIT_BASE + BALANCE.INT_SPELL_HIT_PER_INT * battle.player.intelligence -
      BALANCE.INT_SPELL_HIT_PER_MON_LEVEL * battle.monster.level));
  }

  // Why a command tech cannot be given right now. Returns the log line, or null.
  function companionCommandRefusal(battle, tech) {
    var companionMatches = battle.companion && battle.companion.hp > 0 && battle.companion.kindId === tech.requiresCompanion;
    if (!companionMatches) {
      var reqKindDef = Game.Companion ? Game.Companion.getKind(tech.requiresCompanion) : null;
      return tech.name + ' requires a bound ' + (reqKindDef ? reqKindDef.element : tech.requiresCompanion) + ' companion.';
    }
    // [invented] docs/SPEC-CONTRACT-FIXES-V19-QUEUE.md §3 — Fear-suppressed companion refuses commands
    // (before any Energy/shard cost).
    if (Game.Companion && Game.Companion.isSuppressed && Game.Companion.isSuppressed(battle)) {
      var supKind = Game.Companion.getKind(battle.companion.kindId);
      return 'Your ' + (supKind && supKind.name ? supKind.name : 'companion') + ' is overwhelmed and cannot answer your command.';
    }
    return null;
  }

  // Every gate that stops a cast before anything is spent, in order. Returns the refusal line, or
  // null when the tech can be cast.
  function techRefusal(battle, techId, tech) {
    if (!tech || tech.monsterOnly) {
      return 'Unknown technique.';
    }
    // Must be slotted in one of the equipped sets (Techniques.md: "Before a technique can be
    // used in battle, it must first be added to your spell list").
    if (!isTechEquipped(battle.player, techId)) {
      return tech.name + ' is not equipped in any technique set.';
    }
    // Phase 6a: a classOnly tech (js/data/techs.js) may only be cast while its owning class is
    // currently active (lineage or Legendary slot) — single guarded check point, see
    // Game.Classes.isClassTechUsable's comment for why it lives here rather than inside
    // isTechEquipped.
    if (Game.Classes && !Game.Classes.isClassTechUsable(battle.player, tech)) {
      return tech.name + ' requires its class to be active.';
    }
    // v1.9 (SPEC-COMPANION-SYSTEM.md §2.4): a command tech (`requiresCompanion`) is only castable
    // while the matching companion is bound AND still alive this battle — a companion dispersed
    // mid-battle (hp 0, about to be nulled at battle end) can no longer be commanded. Same ordering
    // discipline as the classOnly gate just above.
    if (tech.requiresCompanion) {
      var commandRefusal = companionCommandRefusal(battle, tech);
      if (commandRefusal) return commandRefusal;
    }
    // Feature C: weapon techniques (js/data/techs.js `weaponTech: true`) need a weapon equipped,
    // same archived rule as attack() (New_Player_Guide.md: "You may not attack an enemy without a
    // weapon equipped."). Checked before the Energy deduction below, matching attack()'s ordering.
    if (tech.weaponTech && !battle.player.equipment.weapon) {
      return 'You have no weapon equipped and cannot use ' + tech.name + '.';
    }
    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 5): equipment gates (the matching weapon, requiresShield /
    // requiresOffhandWeapon / requiresArmorClass), checked before any Energy/shard cost — same
    // ordering discipline as the weaponTech check just above.
    var gateMissing = equipmentGateRefusal(battle.player, tech);
    if (gateMissing) {
      return 'You need ' + gateMissing + ' to use ' + tech.name + '.';
    }
    // v1.6 P1 (CB-4, SPEC-V1.6-REBALANCE.md §6): while a Rod is equipped, OFFENSIVE techs
    // (damage/drain only — heal/buff/summon keep full cost) cost less Energy, making casting
    // energy-competitive with a basic attack. Computed once (effectiveTechEnergyCost, shared with
    // the Techs/battle UI so displayed costs never disagree with what's actually charged) and used
    // for BOTH the affordability check below and the actual deduction in payTechCost. LOCKED by the
    // P0 sim gate.
    var effectiveEnergyCost = effectiveTechEnergyCost(battle.player, tech);
    if (battle.player.energy < effectiveEnergyCost) {
      return tech.summonKind && battle.arena
        ? 'Not enough Energy: ' + tech.name + ' now costs ' + effectiveEnergyCost + ' in this run.'
        : 'Not enough Energy to use ' + tech.name + '.';
    }
    // v1.2 Phase 3 (Content-B item 4): shard-cost enhancement techs. RULE [archived]
    // (reference/manual/Anima_Shards.md: shards "used when casting certain techniques that
    // bestow enhancements"); numbers [invented] (js/data/techs.js shardCost fields). Checked
    // BEFORE the Energy deduction below so a refusal spends neither Energy nor shards and applies
    // no buff — spends from the same c.animaShards balance Game.World.buyBuff already spends from
    // (js/core/world.js), no second RNG.
    if (tech.effect === 'buff' && tech.shardCost && battle.player.animaShards < tech.shardCost) {
      return 'You need ' + tech.shardCost + ' Anima Shards to cast ' + tech.name + ' (you have ' + battle.player.animaShards + ').';
    }
    return null;
  }

  // Spends the Energy and any shards, and records the cast for the battle's facts and skill XP.
  function payTechCost(battle, tech) {
    var effectiveEnergyCost = effectiveTechEnergyCost(battle.player, tech);
    battle.player.energy = Math.max(0, battle.player.energy - effectiveEnergyCost);
    if (Game.Charms) Game.Charms.paid(battle, tech);
    battle.facts.rounds += 1;
    battle.facts.techs += 1;
    if (tech.skill) battle.techsUsedThisBattle[tech.skill] = true;
    if (tech.effect === 'buff' && tech.shardCost) {
      battle.player.animaShards -= tech.shardCost;
    }
  }

  // A heal tech: restores HP and may cleanse Poison and Curse.
  function castHeal(battle, tech) {
    // archived: Fear affects spell damage, NOT healing (Recent_Updates.md 2007-04-06).
    var healAmount = techEffectivePower(battle.player, tech);
    // Feature B: Haunting (user-directed mishap) halves magical/consumable healing received —
    // Inn rest is untouched (js/core/world.js innRest) since it's rest, not healing.
    healAmount = reducedHeal(battle, healAmount);
    battle.player.hitPoints = Math.min(battle.player.hitPointsMax, battle.player.hitPoints + healAmount);
    log(battle, 'You cast ' + tech.name + ' and recover ' + healAmount + ' HP.');
    // v1.2 Phase 1 item 8: an Abjuration tech carrying `clearsStatus: true` (js/data/techs.js
    // tech_mend_wounds_2) cleanses the player's detrimental battle-scoped statuses (Poison,
    // Curse) mid-battle — invented "cleanse" semantics per SPEC-V1.2.md Phase 1 #8.
    if (tech.clearsStatus) {
      var beforeStatusCount = battle.playerStatuses.length;
      battle.playerStatuses = battle.playerStatuses.filter(function (st) {
        return st.type !== 'poison' && st.type !== 'curse';
      });
      if (battle.playerStatuses.length < beforeStatusCount) {
        log(battle, 'The ' + tech.name + ' washes away your afflictions.');
      }
    }
  }

  // The cast log's wording for what a buff does. Returns the text.
  function buffDescription(tech, buffDuration) {
    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 1): the cast log names the affected stat for
    // typed buffs (percent formatting for dodge/double_attack, flat for armor/spellpower);
    // untyped buffs keep the shipped "Damage +N" wording verbatim (ratchet).
    var statLabel = STAT_KIND_LABEL[tech.statKind];
    var buffDesc;
    if (tech.statKind === 'dodge') {
      buffDesc = '+' + Math.round(tech.power * 1000) / 10 + '% Dodge effectiveness for ' + buffDuration + ' turns.'; // SPEC-ROGUE-BOSS-COST §2.2: dodge buffs are multipliers now
    } else if (statLabel && tech.statKind === 'double_attack') {
      buffDesc = statLabel + ' +' + Math.round(tech.power * 100) + '% for ' + buffDuration + ' turns.';
    } else if (statLabel) {
      buffDesc = statLabel + ' +' + tech.power + ' for ' + buffDuration + ' turns.';
    } else {
      buffDesc = 'Damage +' + tech.power + ' for ' + buffDuration + ' turns.';
    }
    return buffDesc;
  }

  // A buff tech: adds the status, and Bulwark also renews the companion's Taunt.
  function castBuff(battle, tech) {
    var buffDuration = tech.buffDuration || 3;
    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 2): re-cast-replace — a TYPED buff (statKind AND
    // chain both present) with a same-chain entry already active is replaced, not stacked.
    // Legacy untyped buffs (no statKind/chain — e.g. Warrior's Edge) keep their existing
    // stacking behavior untouched (ratchet).
    if (tech.statKind && tech.chain) {
      battle.playerStatuses = battle.playerStatuses.filter(function (st) {
        return !(st.type === 'buff' && st.chain === tech.chain);
      });
    }
    battle.playerStatuses.push({
      type: 'buff', name: tech.name, power: tech.power,
      statKind: tech.statKind, chain: tech.chain,
      turnsLeft: buffDuration
    });
    log(battle, 'You cast ' + tech.name + ' — ' + buffDescription(tech, buffDuration));
    // v1.9 (SPEC-COMPANION-SYSTEM.md §2.4, Bulwark): refreshes the Earth companion's Taunt to a
    // longer duration on cast, on top of the Armor buff above (gated by `requiresCompanion`
    // already having confirmed the Golem is bound and alive).
    if (tech.refreshesCompanionTaunt && Game.Companion && battle.companion && battle.companion.hp > 0) {
      Game.Companion.setTaunt(battle, BALANCE.COMPANION_TAUNT_TURNS_BULWARK);
      log(battle, 'Your ' + battle.companion.def.name + ' plants itself firmly, daring ' + theName(battle.monster, true) + ' to strike.');
    }
  }

  // Hit roll for a debuff. Returns true when the monster avoids or resists it.
  function debuffAvoided(battle, tech) {
    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 3): the first player-castable monster debuffs.
    // Hit roll splits like the damage/drain cast: weapon-skill debuffs (Sunder Guard,
    // Crippling Thrust) roll the monster's dodge (physical); magic-school debuffs (Curse) roll
    // the archived Int spell-hit formula. Energy is already spent either way — a miss
    // still costs the cast, exactly like a missed damage tech.
    if (tech.weaponDebuff) {
      if (rng() < monsterDodgeChance(battle.monster)) {
        log(battle, theName(battle.monster) + ' avoids your ' + tech.name + '!');
        return true;
      }
    } else {
      if (rng() >= spellHitChance(battle)) {
        log(battle, 'Your ' + tech.name + ' fails to take hold!');
        return true;
      }
    }
    return false;
  }

  // A debuff tech that took hold: replaces the same chain's entry on the monster.
  function castDebuff(battle, tech) {
    // Re-cast-replace (generalized servitor rule, §2.0 item 4): a same-chain debuff already on
    // the monster is reverted FIRST (restoring its exact pre-debuff stat), THEN the new entry
    // is applied fresh — no drift across a re-cast.
    var dChain = tech.chain;
    var keptMonsterStatuses = [];
    var monsterStatusList = battle.monster.statuses || [];
    for (var msi = 0; msi < monsterStatusList.length; msi++) {
      var msEntry = monsterStatusList[msi];
      if (msEntry.type === 'debuff' && msEntry.chain === dChain) {
        revertMonsterDebuff(battle.monster, msEntry);
      } else {
        keptMonsterStatuses.push(msEntry);
      }
    }
    var debuffEntry = {
      type: 'debuff', chain: dChain, name: tech.name, debuffKind: tech.debuffKind,
      power: tech.power, turnsLeft: tech.debuffDuration || 3
    };
    applyMonsterDebuff(battle.monster, debuffEntry);
    keptMonsterStatuses.push(debuffEntry);
    battle.monster.statuses = keptMonsterStatuses;
    if (tech.debuffKind === 'bleed') {
      log(battle, 'Your ' + tech.name + ' opens a bleeding wound on ' + theName(battle.monster, true) + '!');
    } else {
      log(battle, 'Your ' + tech.name + " weakens " + theName(battle.monster, true) + "'s " + tech.debuffKind + '!');
    }
  }

  // A summon tech: binds the companion and puts it into this battle.
  function castSummon(battle, tech) {
    // v1.9 (SPEC-COMPANION-SYSTEM.md D0/§2.1/§2.4): SUPERSEDES the retired Conjurer "Elemental
    // Servitor" (a battle-transient DoT rider that deliberately honoured the archived "no
    // summons in battle — it's just 1v1" guardrail, forum/t-449.md). That override is now
    // authorised (D0 APPROVED) — a companion is a genuine second combatant with its own HP,
    // automatic turn, and can be targeted (js/core/companion.js). Binding REPLACES any existing
    // companion at full HP (D2) — Game.Companion.summon writes the persisted
    // character.companion; the battle-transient battle.companion VIEW is rebuilt immediately so
    // THIS battle's very next round already sees the new companion (mirrors start()'s own
    // construction).
    if (Game.Companion && tech.summonKind) {
      Game.Companion.summon(battle.player, tech.summonKind);
      if (battle.arena && Game.Arena.activeRun()) Game.Arena.activeRun().companions += 1;
      var summonedKind = Game.Companion.getKind(tech.summonKind);
      battle.companion = {
        kindId: tech.summonKind,
        def: summonedKind,
        hp: Game.Companion.hpMaxFor(battle.player),
        hpMax: Game.Companion.hpMaxFor(battle.player),
        armor: Game.Companion.armorFor(battle.player),
        magicArmor: Game.Companion.magicArmorFor(battle.player),
        statuses: []
      };
      log(battle, 'You bind a ' + summonedKind.name + ' to your side — it will fight at your command each round.');
    }
  }

  // The one roll made before a damage or drain cast. Returns false when the whole cast misses.
  // Weapon techs make no roll here.
  function techConnects(battle, tech) {
    // v1.2 Phase 1 item 6: Intelligence spell hit/miss. RULE [archived] Recent_Updates.md
    // 2007-04-21 ("Your intelligence stat now decides whether your spell hits or misses");
    // numbers [invented] (balance.js INT_SPELL_HIT_*). Rolled ONCE per cast for non-weapon
    // offensive techs (damage/drain) — a miss still spends Energy but deals no damage/effect.
    // Weapon techs are physical and instead roll the monster's dodge per-hit in techStrike (like a
    // basic attack), not this Int check.
    // v1.8 P1 (SPEC-TECH-POLARITY.md §0 finding 5, P0 retune): `physicalRoll: true` (Shield
    // Bash, Cutpurse Strike — flat damage on a non-Int chassis) rolls monster dodge ONCE per
    // cast INSTEAD of the Int spell-hit roll here; the Int roll is skipped entirely, exactly
    // like weaponTech (guard: `!tech.weaponTech && !tech.physicalRoll`).
    if (tech.physicalRoll) {
      // docs/SPEC-SECONDARY-STATS.md §2.3 (D2): Accuracy applies to the pre-cast roll of
      // physicalRoll techs too, same as weaponTech's per-hit roll in techStrike.
      if (rng() < weaponDodgeChance(battle)) {
        log(battle, theName(battle.monster) + ' dodges your ' + tech.name + '!');
        return false;
      }
    } else if (!tech.weaponTech) {
      if (rng() >= spellHitChance(battle)) {
        log(battle, 'Your ' + tech.name + ' misses ' + theName(battle.monster, true) + '!');
        return false;
      }
    }
    return true;
  }

  // One hit's power and the monster's mitigation against it. Returns {base, mitigation}.
  function techStrikePower(battle, tech, fear, curseMult) {
    var base, mitigation;
    if (tech.weaponTech) {
      // Feature C (user-directed): weapon techniques scale off the wielded weapon's physical
      // Damage stat (Game.Character.getDamage), NOT the Intelligence spell factor
      // (techEffectivePower) used by magic-school techs. grade is always null for these, so
      // (regular) Armor mitigates, with armorPierce reducing the armor term first.
      // docs/SPEC-ACADEMY-WEAPON-CHAINS.md §2.3 (C1) [invented]: the tech's powerMult is NOT applied here;
      // it multiplies what gets through armor (see `dmg` in techStrike), so Fear can't be rescued by a x>1 tech.
      base = Game.Character.getDamage(battle.player) * fear * curseMult;
      // docs/SPEC-SECONDARY-STATS.md §2.4: Armor Penetration stacks additively with the tech's
      // own armorPierce, capped in total. Never touches Magic Armor.
      var techPierce = Math.min(BALANCE.ARMOR_PEN_TOTAL_CAP, (tech.armorPierce || 0) + secondaryStat(battle.player, 'armorPen'));
      // docs/SPEC-ACADEMY-WEAPON-CHAINS.md §2.4 (C3) [invented]: Fear scales the tech's total armor pierce.
      techPierce *= fear;
      mitigation = battle.monster.armor * (1 - techPierce);
    } else {
      base = techEffectivePower(battle.player, tech) * fear * curseMult;
      // docs/SPEC-COMPANION-BOSS-COST.md: a companion command's damage (Conflagration) is companion damage.
      if (tech.requiresCompanion) base *= BALANCE.COMPANION_DAMAGE_MULT;
      // v1.2 Phase 1 item 7: non-elemental damage ignores defense — RULE [archived] (DESIGN.md
      // §4 / 2005 note), adopted here: a grade:null tech's mitigation is 0 regardless of the
      // monster's Armor / Magic Armor.
      // docs/SPEC-SPELL-CHAINS-AND-ARMOR.md §2.2 [invented] (mirror of the v1.12 monster-tech rule,
      // docs/SPEC-MONSTER-TECH-POWER.md §2.3): a graded (elemental) hero spell is mitigated by the
      // monster's Magic Armor plus TECH_PHYSICAL_DEFENSE_SHARE of its Armor. Monster armor is not Fear-scaled.
      mitigation = tech.grade ? battle.monster.magicArmor + BALANCE.TECH_PHYSICAL_DEFENSE_SHARE * battle.monster.armor : 0;
    }
    return { base: base, mitigation: mitigation };
  }

  // One hit of a damage or drain tech, including the drain's healing. Returns the damage dealt (0
  // when a weapon tech is dodged).
  function techStrike(battle, tech, fear, curseMult, guarding) {
    // v1.2 Phase 1 item 6: weapon techs roll the monster's dodge per hit (like a basic
    // attack) rather than the Int hit/miss check in techConnects.
    // docs/SPEC-SECONDARY-STATS.md §2.3 (D2): Accuracy applies to the per-hit roll of
    // weapon techs.
    if (tech.weaponTech && rng() < weaponDodgeChance(battle)) {
      log(battle, theName(battle.monster) + ' dodges your ' + tech.name + '!');
      return 0;
    }
    var power = techStrikePower(battle, tech, fear, curseMult);
    // docs/SPEC-SECONDARY-STATS.md §2.2 (U2): the same three-way roll, for both weapon techs
    // and damage/drain spell techs (U2 — one shared crit stat applies to both).
    var hvTech = rollHitVariance(battle.player, power.base);
    var raw = hvTech.raw, glancing = hvTech.glancing;
    raw = applyResistance(battle.monster, tech.grade, raw);
    if (tech.grade) raw *= envMult(battle, tech.grade, true);
    else if (tech.weaponTech) raw *= weaponMult(battle);
    // §2.3 (C1): weapon techs multiply the post-armor remainder: round((hit - armor) x powerMult), floor 1.
    var dmg = tech.weaponTech
      ? Math.max(1, Math.round((raw - power.mitigation) * techPowerMult(battle, tech)))
      : Math.max(1, Math.round(raw - power.mitigation));
    // v1.5 P3 (docs/SPEC-V1.5-MONSTER-AI.md §3 'guardian'): a pending guard halves THIS
    // action's final damage-to-monster per hit, floored at 1 (same as attack()'s main hit).
    if (guarding) dmg = Math.max(1, Math.round(dmg * (1 - BALANCE.GUARDIAN_REDUCTION)));
    battle.monster.hp = Math.max(0, battle.monster.hp - dmg);
    log(battle, (tech.weaponTech ? 'You strike with ' : 'You cast ') + tech.name + (hvTech.crit ? ' (critical)' : (glancing ? ' (glancing)' : '')) + ' for ' + dmg + ' damage.' + (guarding ? ' (blunted by the guard)' : '') +
      (tech.buildUp && battle.buildUp ? ' (build-up ' + battle.buildUp + ')' : ''));
    if (tech.buildUp) battle.buildUp = 0;

    if (tech.effect === 'drain') {
      var drained = Math.round(dmg * 0.5); // invented: Absorption drains return half the damage as HP
      // Feature B: Haunting halves healing received, including Absorption drain returns.
      drained = reducedHeal(battle, drained);
      battle.player.hitPoints = Math.min(battle.player.hitPointsMax, battle.player.hitPoints + drained);
      log(battle, 'You absorb ' + drained + ' HP from ' + theName(battle.monster, true) + '.');
    }
    return dmg;
  }

  // Conflagration: deals the monster's remaining Burn at once and removes it. Returns the damage.
  function detonateBurn(battle, fear, curseMult) {
    // v1.9 (SPEC-COMPANION-SYSTEM.md §2.4, Conflagration): `detonatesBurn: true` — after this
    // cast's own damage, if the monster carries an active Burn (the Fire companion's DoT,
    // js/core/companion.js act()), its remaining dotPower*turnsLeft is dealt immediately
    // (Fire-resisted, Fear+Curse preserved, min 1), then the entry is removed (no further ticks).
    // A no-op if no Burn is active. Reuses `fear`/`curseMult` already computed in castDamage for this
    // same cast.
    var totalDetonated = 0;
    var keptAfterDetonate = [];
    var preDetonateStatuses = battle.monster.statuses || [];
    for (var bi = 0; bi < preDetonateStatuses.length; bi++) {
      var burnEntry = preDetonateStatuses[bi];
      if (burnEntry.type === 'debuff' && burnEntry.debuffKind === 'burn' && battle.monster.hp > 0) {
        var burnRemaining = burnEntry.power * burnEntry.turnsLeft;
        var detonateRaw = applyResistance(battle.monster, 'Fire', burnRemaining) * envMult(battle, 'Fire', true);
        var detonateDmg = Math.max(1, Math.round(detonateRaw * fear * curseMult));
        battle.monster.hp = Math.max(0, battle.monster.hp - detonateDmg);
        totalDetonated += detonateDmg;
        log(battle, 'The smouldering wound erupts, detonating for ' + detonateDmg + ' damage!');
      } else {
        keptAfterDetonate.push(burnEntry);
      }
    }
    battle.monster.statuses = keptAfterDetonate;
    return totalDetonated;
  }

  // Cutpurse Strike: banks its gold once per chain, to be paid out on a win.
  function bankStolenGold(battle, tech) {
    battle.goldStealFiredChains = battle.goldStealFiredChains || {};
    if (!battle.goldStealFiredChains[tech.chain]) {
      battle.goldStealFiredChains[tech.chain] = true;
      battle.goldStealBanked = (battle.goldStealBanked || 0) + tech.goldSteal;
      log(battle, 'You lift ' + tech.goldSteal + ' gold from ' + theName(battle.monster, true) + '.');
    }
  }

  // A damage or drain tech: every hit, then its riders and the interrupt check. An early return
  // means the cast did nothing more; useTech ends the round either way.
  function castDamage(battle, tech, guarding) {
    // v1.4 P3 (G2) Warded champion affix: the FIRST hostile (damage/drain) tech the player
    // casts this battle is negated outright — Energy is already spent (deducted in payTechCost), damage
    // is 0, and the one-shot flag never fires again this battle. Covers weaponTech AND magic
    // techs alike (both reach this branch — js/data/techs.js: `effect: 'damage'|'drain'` is the
    // shared shape). LOCKED by the P0 sim (docs/SPEC-V1.4-GAMEPLAY.md P0 RESULTS item 2 — spot-
    // checked against a caster build, not sim-gated on the melee-only fixture).
    if (hasAffix(battle.monster, 'warded') && !battle.wardedTechUsed) {
      battle.wardedTechUsed = true;
      log(battle, 'The ward flares and swallows your technique!');
      return;
    }
    var fear = fearMultiplier(battle);
    // v1.2 Phase 1 item 8: Curse reduces outgoing damage by 25% (attacks AND techs) while active.
    var curseMult = playerCurseMultiplier(battle);
    // Phase 6a: Rogue class tech "Shadowstep Strike" resolves as multiple successive hits
    // (js/data/techs.js `hits: 2`) — invented mechanic, modeled as a simple repeat of the
    // same damage roll/resistance/mitigation pipeline used for a single-hit tech.
    var hitCount = tech.hits || 1;
    if (!techConnects(battle, tech)) return;

    // v1.5 P1: sums every hit this cast lands so tryInterruptCharge (below, after the loop)
    // checks the CAST's total against the interrupt threshold, not any single hit in isolation.
    var totalDmgDealt = 0;
    for (var h = 0; h < hitCount; h++) {
      if (battle.monster.hp <= 0) break;
      totalDmgDealt += techStrike(battle, tech, fear, curseMult, guarding);
    }

    if (tech.detonatesBurn && battle.monster.hp > 0) totalDmgDealt += detonateBurn(battle, fear, curseMult);

    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 6, Cutpurse Strike): `goldSteal: N` banks N gold

    // on the BATTLE object the first time this tech's chain lands at least one hit this battle
    // (once per chain, never re-triggered by a later cast of the same chain). Nothing is
    // persisted here — the bank lives only on the transient battle object and is paid out with
    // the win gold in onWin (forfeited by construction on flee/loss/monsterFled, since those
    // paths never call onWin).
    if (tech.goldSteal && totalDmgDealt > 0 && !battle.arena) bankStolenGold(battle, tech);

    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 6, Crosscut): `offhandFollowup: true` — after the
    // main hit(s), while the monster still lives and the player is dual-wielding (weapon +
    // offhand item with a `.damage` field), fire ONE extra offhand swing through the exact same
    // pipeline as attack()'s own dual-wield swing (same variance/glancing/armor/guardian
    // handling, same DUAL_WIELD_* multiplier, independent monster-dodge roll, Dual Wield skill
    // XP) — added to totalDmgDealt so the interrupt check below sees the whole action.
    if (tech.offhandFollowup && battle.monster.hp > 0) totalDmgDealt += offhandSwing(battle, fear, curseMult, guarding);

    // v1.5 P1 (docs/SPEC-V1.5-MONSTER-AI.md §2a): Interrupt check — scoped to damage/drain
    // casts only (a heal/buff cast never reaches here, so it can never accidentally interrupt
    // with a false dealtDamage=0 >= threshold read). A no-op unless a telegraph charge is pending.
    tryInterruptCharge(battle, totalDmgDealt, false);
  }

  function useTech(techId) {
    var battle = Game.state.battle;
    if (!battle || isOver(battle)) return battle;
    // v1.5 P3 (docs/SPEC-V1.5-MONSTER-AI.md §3 'guardian'): snapshot+clear any pending monster
    // guard right at the top, same discipline as attack() above.
    var guarding = battle.monsterGuard;
    battle.monsterGuard = false;
    if (!canAct(battle)) {
      log(battle, 'You are out of Energy — you can only flee or fall.');
      return battle;
    }

    var tech = getTech(techId);
    var refusal = techRefusal(battle, techId, tech);
    if (refusal) {
      log(battle, refusal);
      return battle;
    }
    payTechCost(battle, tech);

    if (tech.effect === 'heal') {
      castHeal(battle, tech);
    } else if (tech.effect === 'buff') {
      castBuff(battle, tech);
    } else if (tech.effect === 'debuff') {
      if (!debuffAvoided(battle, tech)) castDebuff(battle, tech);
    } else if (tech.effect === 'summon') {
      castSummon(battle, tech);
    } else {
      // 'damage' | 'drain'
      castDamage(battle, tech, guarding);
    }

    if (checkEnd(battle)) return battle;
    finishRound(battle);
    return battle;
  }

  function useItem(itemId) {
    var battle = Game.state.battle;
    if (!battle || isOver(battle)) return battle;
    if (!canAct(battle)) {
      log(battle, 'You are out of Energy — you can only flee or fall.');
      return battle;
    }

    var item = Game.Inventory.getItem(itemId);
    if (!item || !item.combatUsable) {
      log(battle, 'That item cannot be used in combat.');
      return battle;
    }
    if (battle.player.inventory.indexOf(itemId) === -1) {
      log(battle, 'You do not have that item.');
      return battle;
    }
    if (battle.arena && Game.Arena.suppliesLeft(itemId) <= 0) {
      log(battle, 'You brought no more ' + item.name + ' into the arena.');
      return battle;
    }

    payEnergy(battle, BALANCE.ATTACK_ENERGY_COST);
    battle.facts.rounds += 1;
    battle.facts.items += 1;
    if (item.heal) battle.facts.healItems += 1;

    if (item.heal) {
      // Healing is unaffected by Fear (same archived rule as healing techs).
      var itemHeal = item.heal;
      // Feature B: Haunting halves consumable healing received (potions etc.), same as tech healing.
      itemHeal = reducedHeal(battle, itemHeal);
      battle.player.hitPoints = Math.min(battle.player.hitPointsMax, battle.player.hitPoints + itemHeal);
      log(battle, 'You use ' + item.name + ' and recover ' + itemHeal + ' HP.');
    }
    if (item.energyRestore) {
      battle.player.energy = Math.min(battle.player.energyMax, battle.player.energy + item.energyRestore);
      log(battle, 'You use ' + item.name + ' and recover ' + item.energyRestore + ' Energy.');
    }

    // Consumed on use.
    var idx = battle.player.inventory.indexOf(itemId);
    battle.player.inventory.splice(idx, 1);
    var supplyRun = battle.arena && Game.Arena.activeRun();
    if (supplyRun) {
      supplyRun.supplies[itemId] -= 1;
      supplyRun.facts.suppliesUsed += 1;
    }

    if (checkEnd(battle)) return battle;
    if (Game.Charms && Game.Charms.savesTurn(battle)) return battle;
    finishRound(battle);
    return battle;
  }

  // Feature A: escape can fail (user-directed; see fleeChance above). Fleeing itself still costs
  // no Energy and is always attemptable regardless of the player's Energy total — it is the
  // escape hatch the archived Energy.md rule requires ("you may only end the battle by dying or
  // by fleeing"); FLEE_MIN keeps a real chance alive even at 0 Energy against a boss.
  function flee() {
    var battle = Game.state.battle;
    if (!battle || isOver(battle)) return battle;
    battle.facts.rounds += 1;
    if ((Game.Charms && Game.Charms.escapes(battle)) || rng() < fleeChance(battle)) {
      battle.phase = 'fled';
      if (battle.arena) {
        log(battle, 'You flee the arena. The run is over.'); // SPEC-ENDGAME-LOOP §9.1 A7: Fury kept
      } else {
        // archived: Fury resets on flee (Recent_Updates.md 2007-08-11); Worn Banner keeps half
        battle.player.fury = Game.Charms ? Game.Charms.furyLeft(battle, battle.player.fury) : 0;
        log(battle, 'You escape from the battle. ' + (battle.player.fury ? 'Half of your Fury stays with you.' : 'Your Fury fades.'));
      }
      persistCompanionOnBattleEnd(battle); // v1.9: a successful flee still writes back/disperses the companion
      // Phase 4: Spirit Shrine buffs tick down once per battle-end; win/loss/flee all count (spec).
      if (Game.World && Game.World.tickShrineBuffsOnBattleEnd) Game.World.tickShrineBuffsOnBattleEnd(battle.player);
      if (battle.arena) Game.Arena.onFlee(battle);
      else if (Game.Eidolons) Game.Eidolons.onFlee(battle.player);
      if (Game.persist) Game.persist();
      return battle;
    }

    // Failure (user-directed): Fury is NOT reset, the battle stays active, and the monster gets
    // its normal counter-attack via the same finishRound path every other action uses.
    log(battle, 'You fail to escape — ' + theName(battle.monster, true) + ' blocks your path!');
    if (checkEnd(battle)) return battle;
    finishRound(battle);
    return battle;
  }

  // Feature C: Defend (user-directed universal battle action). Costs a flat Energy amount and
  // halves the damage of the monster's very next counter-attack (see monsterAct's `defending`
  // capture below) — the flag is consumed by that action whether it hits or is dodged, so
  // guarding does not "carry over" indefinitely. Poison and other per-round statuses tick
  // unhalved (tickPlayerStatuses is untouched by this flag).
  function defend() {
    var battle = Game.state.battle;
    if (!battle || isOver(battle)) return battle;
    if (!canAct(battle)) {
      log(battle, 'You are out of Energy — you can only flee or fall.');
      return battle;
    }
    if (battle.player.energy < actionCost(battle, BALANCE.DEFEND_ENERGY_COST)) {
      log(battle, 'Not enough Energy to Defend.');
      return battle;
    }
    payEnergy(battle, BALANCE.DEFEND_ENERGY_COST);
    battle.playerDefending = true;
    battle.facts.rounds += 1;
    log(battle, 'You brace behind your guard.');
    if (Game.Charms) Game.Charms.defended(battle);
    if (checkEnd(battle)) return battle;
    finishRound(battle);
    return battle;
  }

  // ---------------- Limit Breaks (v1.4 P4, G3 — docs/SPEC-V1.4-GAMEPLAY.md §5) ----------------
  // Names [archived] reference/forum/t-796.md (Rage, Dragon Kick, Hurricane Blow — MP-gated
  // specials in the 2005 engine); the P0 engine correction (spec §5) keys them off the SHIPPED
  // Fury mechanic instead of a per-battle gauge: c.fury is a cross-battle kill streak (+1 per
  // at-or-above-level kill in onWin below, resets on flee/death) that already persists on the
  // character — no save change needed. One Limit Break per class LINE (tier-1 base class), granted
  // implicitly by whichever base class the character obtained FIRST — no separate learning step,
  // no new character field.
  var LIMIT_BREAKS = {
    rage: { name: 'Rage' },
    dragon_kick: { name: 'Dragon Kick' },
    hurricane_blow: { name: 'Hurricane Blow' }
  };
  var LIMIT_BREAK_BY_BASE_CLASS = {
    warrior: 'rage',
    thief: 'dragon_kick',
    magician: 'hurricane_blow'
  };

  // Resolves which Limit Break (if any) a character's obtained classes grant, independent of any
  // live battle — js/ui/screen-battle.js uses this to decide button VISIBILITY even before Fury is
  // charged. Game.Classes.baseClassIdsObtained(c) walks Object.keys(c.classes), which iterates in
  // INSERTION order for these string (non-array-index) keys, so bases[0] is genuinely the first
  // tier-1 base class the character ever obtained — "if a character somehow has multiple branches,
  // first obtained wins" (phase brief). A character with no base class at all gets null.
  function getLimitBreakId(c) {
    if (!c || !Game.Classes || !Game.Classes.baseClassIdsObtained) return null;
    var bases = Game.Classes.baseClassIdsObtained(c);
    if (!bases.length) return null;
    return LIMIT_BREAK_BY_BASE_CLASS[bases[0]] || null;
  }

  function getLimitBreak(c) {
    var lbId = getLimitBreakId(c);
    if (!lbId) return null;
    return { id: lbId, name: LIMIT_BREAKS[lbId].name };
  }

  // Consumes the character's ENTIRE Fury streak (sacrificing the +1%/tick XP bonus it was earning
  // on every future win of the streak — "a real tension, not a freebie", spec §5) for a class-line
  // special. Energy cost is 0 — the streak IS the cost. Damage runs the player's normal basic-
  // attack pipeline (same rollVariance/glancing/monster.armor mitigation path as attack()'s main
  // hit — no double-attack roll, no dual-wield offhand swing, those are separate features) with
  // the final number multiplied by BALANCE.LB_DAMAGE_MULT (LOCKED by the P0 sim, P0 RESULTS item
  // 3). Once per battle (battle.limitBreakUsed flag, mirrors battle.wardedTechUsed's one-shot
  // pattern above).
  function limitBreak() {
    var battle = Game.state.battle;
    if (!battle || isOver(battle)) return battle;
    // v1.5 P3 (docs/SPEC-V1.5-MONSTER-AI.md §3 'guardian'): snapshot+clear any pending monster
    // guard right at the top, same discipline as attack()/useTech() above.
    var guarding = battle.monsterGuard;
    battle.monsterGuard = false;
    var c = battle.player;

    var lbId = getLimitBreakId(c);
    if (!lbId) {
      log(battle, 'You have no Limit Break to call on.');
      return battle;
    }
    if (battle.limitBreakUsed) {
      log(battle, 'You have already unleashed your Limit Break this battle.');
      return battle;
    }
    if ((c.fury || 0) < BALANCE.LB_FURY_MIN) {
      log(battle, 'Your Fury streak (' + (c.fury || 0) + ') is not yet strong enough for a Limit Break (needs ' + BALANCE.LB_FURY_MIN + ').');
      return battle;
    }
    // archived: New_Player_Guide.md "You may not attack an enemy without a weapon equipped." — the
    // Limit Break runs the same basic-attack damage pipeline as attack(), so it needs a weapon for
    // the same reason.
    if (!battle.player.equipment.weapon) {
      log(battle, 'You have no weapon equipped and cannot unleash a Limit Break.');
      return battle;
    }

    var lbDef = LIMIT_BREAKS[lbId];
    var streakSpent = c.fury;
    c.fury = 0; // consumes the ENTIRE streak, win or miss, hit or dodged
    battle.limitBreakUsed = true;
    battle.facts.rounds += 1;
    var arenaRun = battle.arena && Game.Arena.activeRun();
    if (arenaRun) arenaRun.facts.limitBreaks += 1;
    battle.attackedThisBattle = true; // it's a weapon strike — counts for post-battle weapon-skill XP like attack()
    log(battle, 'You unleash ' + lbDef.name.toUpperCase() + '! (Fury streak of ' + streakSpent + ' spent)');

    var fear = fearMultiplier(battle);
    var curseMult = playerCurseMultiplier(battle);
    var baseDamage = (Game.Character.getDamage(battle.player) + playerBuffDamageBonus(battle)) * fear * curseMult;

    // Hurricane Blow (magician line): ignores the monster's dodge roll for this strike — auto-connects.
    var bypassDodge = (lbId === 'hurricane_blow');
    var lbDealtDmg = 0; // v1.5 P1: 0 when dodged — a Limit Break still always interrupts (below)
    if (!bypassDodge && rng() < monsterDodgeChance(battle.monster)) {
      log(battle, theName(battle.monster) + ' dodges your ' + lbDef.name + '!');
    } else {
      // D4 (docs/SPEC-SECONDARY-STATS.md §2.2): Limit Break keeps its plain glancing roll — no
      // crit — but Armor Penetration (§2.4) still applies to its physical damage.
      var glancing = rng() < BALANCE.GLANCING_CHANCE;
      var raw = rollVariance(baseDamage);
      if (glancing) raw *= BALANCE.GLANCING_MULT;
      raw *= BALANCE.LB_DAMAGE_MULT;
      raw *= weaponMult(battle);
      var lbPierce = Math.min(BALANCE.ARMOR_PEN_TOTAL_CAP, secondaryStat(battle.player, 'armorPen'));
      var dmg = Math.max(1, Math.round(raw - battle.monster.armor * (1 - lbPierce)));
      // v1.5 P3 (docs/SPEC-V1.5-MONSTER-AI.md §3 'guardian'): a pending guard halves this Limit
      // Break's final damage-to-monster too, floored at 1 — "the whole next player action".
      if (guarding) dmg = Math.max(1, Math.round(dmg * (1 - BALANCE.GUARDIAN_REDUCTION)));
      battle.monster.hp = Math.max(0, battle.monster.hp - dmg);
      lbDealtDmg = dmg;
      log(battle, 'Your ' + lbDef.name + (glancing ? ' — a glancing blow —' : '') + ' slams into ' + theName(battle.monster, true) + ' for ' + dmg + ' damage.' + (guarding ? ' (blunted by the guard)' : ''));
    }

    // v1.5 P1 (docs/SPEC-V1.5-MONSTER-AI.md §2a): a Limit Break ALWAYS interrupts a pending
    // telegraph charge, regardless of its own damage (isLimitBreak=true short-circuits the
    // threshold check in tryInterruptCharge) — even a dodged Limit Break still breaks the charge.
    // A no-op unless a charge is pending.
    tryInterruptCharge(battle, lbDealtDmg, true);

    // Flavor riders (spec §5: "deliberately TINY... not sim-gated, keep them cosmetic-scale").
    // Granted on USE, regardless of whether the strike above connected or was dodged.
    if (lbId === 'rage') {
      battle.playerStatuses.push({
        type: 'buff', name: 'Rage', statKind: 'armor',
        power: BALANCE.LB_RAGE_ARMOR_BONUS, turnsLeft: BALANCE.LB_RAGE_ARMOR_DURATION
      });
      log(battle, 'Rage hardens your guard — Armor +' + BALANCE.LB_RAGE_ARMOR_BONUS + ' for ' + BALANCE.LB_RAGE_ARMOR_DURATION + ' turns.');
    } else if (lbId === 'dragon_kick') {
      battle.monster.dodgeDebuff = (battle.monster.dodgeDebuff || 0) + BALANCE.LB_DRAGON_KICK_DODGE_DEBUFF;
      log(battle, 'Dragon Kick shatters ' + theName(battle.monster, true) + "'s footing — its Dodge falters for the rest of the fight.");
    }

    if (checkEnd(battle)) return battle;
    finishRound(battle);
    return battle;
  }

  // v1.4 P3 (G2) Hoarder champion affix: combat-neutral — replaces the champion drop-chance
  // multiplier (BALANCE.CHAMPION_REWARD_MULT, x2) with BALANCE.AFFIX_HOARDER_DROP_MULT (x3) on
  // this kill's loot rolls only; xp/gold/AP premiums still use CHAMPION_REWARD_MULT untouched in
  // onWin below. LOCKED by the P0 sim (docs/SPEC-V1.4-GAMEPLAY.md P0 RESULTS item 2).
  function dropChanceMult(monster) {
    if (monster.legend) return BALANCE.TRIP_BEAST_DROP_MULT; // docs/SPEC-TRIP-EXPANSION.md section 9
    if (!monster.champion) return 1;
    if (monster.beast) return BALANCE.TRIP_BEAST_DROP_MULT;
    return monster.affix === 'hoarder' ? BALANCE.AFFIX_HOARDER_DROP_MULT : BALANCE.CHAMPION_REWARD_MULT;
  }

  // The chance of one drop-table entry on this kill. The Gale Falcon (lootMore) raises it for
  // monsters that are no boss, up to EIDOLON_DROP_CAP, and never lower it.
  function withLootGift(c, monster, chance) {
    var more = (!monster.boss && Game.Eidolons) ? Game.Eidolons.gift(c, 'lootMore') : 0;
    return more > 0 ? Math.max(chance, Math.min(BALANCE.EIDOLON_DROP_CAP, chance * (1 + more))) : chance;
  }

  // Deeds, healing and news after a won fight outside the Colosseum.
  function eidolonsAfterWin(battle) {
    if (!Game.Eidolons) return;
    Game.Eidolons.onWin(battle).forEach(function (line) { log(battle, line); });
  }

  // ---------------- Win / loss resolution ----------------

  // Grants any Legendary class this boss kill unlocks.
  function unlockBossLegendary(battle) {
    var c = battle.player;
    var monster = battle.monster;
    // Phase 6a: Legendary class unlock (DESIGN.md §3; js/data/classes.js
    // runeblade_of_kuraan.obtain). Also called BEFORE the cutoff early-return — a boss kill that
    // meets the level gate unlocks the class even on a cutoff-beneath-level win (mirrors the
    // recordKill placement in onWin: a kill is a kill). A kill below the required level does
    // nothing. v1.2 Phase 2: gate is now per-class (Game.Classes.isObtained), not the shared
    // c.legendaryUnlocked boolean — the roster grew to 3 Legendaries with independent unlock
    // routes (see js/core/classes.js header), so a second kill of the SAME boss still does
    // nothing (already obtained), but obtaining one Legendary no longer blocks another.
    if (Game.Classes) {
      (Game.Data.classes || []).forEach(function (classDef) {
        if (!classDef.legendary || !classDef.obtain || classDef.obtain.kind !== 'boss_kill') return;
        if (classDef.obtain.monsterId !== monster.id) return;
        if (c.level < classDef.obtain.minLevel) return;
        if (Game.Classes.isObtained(c, classDef.id)) return;
        c.legendaryUnlocked = true;
        Game.Classes.obtainClass(c, classDef.id);
        log(battle, 'The runes of a forgotten age answer your victory — you have obtained the Legendary ' + classDef.name + ' class!');
      });
    }
  }

  // Credits the Advantage Points for this kill. Returns the amount.
  function awardAdvantagePoints(c, monster) {
    // v1.4 P2 (G1): Advantage Points — a kills-only currency, awarded on EVERY win, including a
    // win past the XP/loot cutoff ("a kill is a kill" — computed and credited BEFORE the cutoff
    // early-return in onWin, same placement precedent as recordKill/the Legendary-class check).
    // [archived] reference/forum/t-827.md; curve [invented], locked by the P0 sim
    // (docs/SPEC-V1.4-GAMEPLAY.md P0 RESULTS item 5). Champion/boss multipliers mirror the
    // existing CHAMPION_REWARD_MULT / boss xp x3 premium (same P0 line).
    var apMult = monster.champion ? BALANCE.AP_CHAMPION_MULT : (monster.boss ? BALANCE.AP_BOSS_MULT : 1);
    var apGain = Math.round(BALANCE.AP_PER_WIN(monster.level) * apMult);
    c.ap = (c.ap || 0) + apGain;
    return apGain;
  }

  // One roll down the monster's drop table, first hit wins. boosted applies a Champion's and the
  // hunting trip's higher drop chances. Returns the item id, or null.
  // v1.6 P3 (EI-3a, SPEC-V1.6-REBALANCE.md §3, REVIEW-2026-07-16.md EI-3) [invented]: quest_
  // materials stop dropping ONLY once nothing can still need them (Game.Quests.
  // materialStillUseful) — gated BEFORE the rng() roll (no roll consumed), so the entry is
  // treated exactly as if it were never in the table; every OTHER entry's roll sequence is
  // completely undisturbed (CLAUDE.md "Content conventions": append-only, first-hit-wins). A
  // fresh character with no quest state has nothing 'completed' yet, so this is a no-op for
  // every existing save/test until quests actually get finished.
  function rollDrop(c, monster, boosted) {
    var drops = monster.drops || [];
    for (var d = 0; d < drops.length; d++) {
      var dropDef = drops[d];
      if (dropDef.itemId.indexOf('quest_') === 0 && Game.Quests && Game.Quests.materialStillUseful &&
          !Game.Quests.materialStillUseful(c, dropDef.itemId)) {
        continue;
      }
      var dropChance = dropDef.chance;
      if (boosted && (monster.champion || monster.legend)) dropChance = Math.min(0.95, dropChance * dropChanceMult(monster));
      // docs/SPEC-HUNTING-TRIPS.md section 2: never above 95%, never below the listed chance
      if (boosted && monster.tripReward) dropChance = Math.max(dropChance, Math.min(0.95, dropChance * (1 + monster.tripReward)));
      if (rng() < withLootGift(c, monster, dropChance)) {
        return dropDef.itemId;
      }
    }
    return null;
  }

  // Announces a drop that waits for the Loot click.
  function logDrop(battle, itemId) {
    var item = Game.Inventory.getItem(itemId);
    log(battle, theName(battle.monster) + ' dropped: ' + (item ? item.name : itemId) + '. Click Loot to claim it.');
  }

  // The bookkeeping that ends every won fight outside the Colosseum.
  function settleWin(battle) {
    var c = battle.player;
    persistCompanionOnBattleEnd(battle); // v1.9: a win still writes back/disperses the companion
    // docs/SPEC-HUNTERS-NOTES.md section 5: the loot is decided by now; shown on the victory panel, not in the log
    if (Game.Notes) battle.notesNews = Game.Notes.onWin(battle);
    // Phase 4: Spirit Shrine buffs tick down once per battle-end; win/loss/flee all count (spec).
    if (Game.World && Game.World.tickShrineBuffsOnBattleEnd) Game.World.tickShrineBuffsOnBattleEnd(c);
    eidolonsAfterWin(battle);
    if (battle.trip && Game.Trip) Game.Trip.onWin(battle).forEach(function (line) { log(battle, line); });
    if (Game.persist) Game.persist();
  }

  // A win at or past the XP/loot cutoff: Advantage Points and quest materials only.
  function winBeneathLevel(battle, apGain) {
    var c = battle.player;
    var monster = battle.monster;
    // v1.3.1 fix 2 [revised] (user-approved; docs/DESIGN.md §4): the loot cutoff in onWin otherwise
    // permanently dead-ends any collect quest whose material source sits past the cutoff below the
    // quest's own accept level (verified: trials_of_eldor, vaultbreakers_reckoning, and 5 lesser
    // collect quests) — a kill that can NEVER drop its own quest material makes the quest
    // uncompletable forever. Quest-material items (id prefix 'quest_') still roll on the drop
    // table even under the cutoff; XP, gold, shards, and any NON-quest_ loot remain fully cut,
    // exactly as before. Same top-down first-hit-wins convention as the main loot roll
    // (CLAUDE.md "Content conventions"); still routes through the single rng() stub.
    // v1.6 P3 (EI-3a, SPEC-V1.6-REBALANCE.md §3): quest_ entries are now ALSO gated on
    // Game.Quests.materialStillUseful — skipped (no rng() consumed, same as if the entry didn't
    // exist) once nothing can still need them, exactly like the main loot roll (both use rollDrop).
    var cutoffLootId = rollDrop(c, monster, false);
    if (cutoffLootId && cutoffLootId.indexOf('quest_') !== 0) cutoffLootId = null;
    battle.rewards = { xp: 0, gold: 0, shards: 0, skillXp: {}, loot: cutoffLootId, cutoff: true, ap: apGain };
    battle.pendingLoot = cutoffLootId;
    log(battle, theName(monster) + ' was far beneath your level. You gain nothing but ' + apGain + ' Advantage Points.');
    if (cutoffLootId) logDrop(battle, cutoffLootId);
    settleWin(battle);
  }

  // Combat XP and the class XP that goes with it. Returns the XP gained.
  function grantCombatXp(battle, furyBonus, championMult) {
    var c = battle.player;
    var monster = battle.monster;
    // docs/SPEC-SECONDARY-STATS.md §2.7: Luck's archived "battle XP" role (reference/forum/
    // t-449.md) — multiplicative with Fury/champion, a separate smaller multiplier that does NOT
    // count toward FURY_XP_CAP. Luck uses the UNSCALED aggregator value (no Fear scaling — Luck is
    // explicitly excluded from Fear, §2.1); the cutoff check in onWin already zeroes XP on a cutoff
    // win, so this never grants XP there.
    var luckXpMult = 1 + Game.Character.getSecondaryStat(c, 'luck') * BALANCE.LUCK_XP_PER_POINT;
    var xpGain = Math.round(monster.xp * furyBonus * championMult * luckXpMult);
    Game.Character.addXp(c, xpGain);

    // Phase 6a: Class XP, AFTER the cutoff check in onWin (cutoff wins grant no class XP either —
    // phase brief). [revised] v1.11: one shared pool split over active, un-maxed classes
    // (SPEC-CLASS-LINEAGE R8); an unslotted Legendary gains nothing. Newly maxed classes are logged.
    if (Game.Classes) {
      var masteredIds = Game.Classes.addClassXp(c, xpGain) || [];
      masteredIds.forEach(function (mid) {
        var mdef = Game.Classes.getClass(mid);
        log(battle, 'You have mastered the ' + (mdef ? mdef.name : mid) + ' class. Its experience now flows to your other callings.');
      });
    }
    return xpGain;
  }

  // The monster's gold with bonuses, plus any gold lifted during the fight. Returns the monster's
  // share (without the lifted gold).
  function grantWinGold(battle, championMult) {
    var c = battle.player;
    var monster = battle.monster;
    // Gold in [goldMin, goldMax]. Phase 4: Spirit Shrine "Fortune's Favor" buff adds a
    // percentage bonus to gold from battle victories (js/data/shrine.js).
    var goldGain = monster.goldMin + Math.floor(rng() * (monster.goldMax - monster.goldMin + 1));
    var goldPctBonus = (Game.World && Game.World.shrineBonus) ? Game.World.shrineBonus(c, 'goldPct') : 0;
    // v1.1 revision: active-class "gold_pct" passives (e.g. Thief's Silver Tongue, Mercenary's
    // Quick Pockets — js/data/classes.js; js/core/classes.js classBonus).
    if (Game.Classes && Game.Classes.classBonus) goldPctBonus += Game.Classes.classBonus(c, 'gold_pct');
    if (Game.Eidolons) goldPctBonus += Game.Eidolons.gift(c, 'goldMore');
    goldGain = Math.round(goldGain * (1 + goldPctBonus) * championMult * (1 + (monster.tripReward || 0)));
    Game.Character.addGold(c, goldGain);

    // v1.8 P1 (SPEC-TECH-POLARITY.md §2.0 item 6, goldSteal rider): pay out the banked goldSteal
    // total (built up in useTech during the fight) alongside the win gold — a flat per-kill rider,
    // NOT multiplied by champion/gold-pct bonuses (those already apply to goldGain above). Paid
    // exactly once per battle regardless of how many times the chain landed (useTech's per-chain
    // fired-flag). Forfeited by construction on flee/loss/monsterFled: those paths return before
    // ever reaching onWin, so a nonzero battle.goldStealBanked simply never gets paid — nothing to
    // persist or roll back.
    if (battle.goldStealBanked) {
      Game.Character.addGold(c, battle.goldStealBanked);
      log(battle, 'You lift ' + battle.goldStealBanked + ' gold from the corpse.');
    }
    return goldGain;
  }

  // Thievery's extra share of the win gold. Returns the amount.
  function grantThieveryGold(battle, goldGain, thieveryLevel) {
    var c = battle.player;
    // v1.2 Phase 1 item 4: Thievery -> bonus gold on every win. invented (user-directed):
    // use-based skill system (SPEC-V1.2.md Phase 1 #4; BALANCE.THIEVERY_GOLD_PER_LEVEL/_CAP).
    var thieveryGoldPct = Math.min(BALANCE.THIEVERY_GOLD_PER_LEVEL * thieveryLevel, BALANCE.THIEVERY_GOLD_CAP);
    var thieveryGoldGain = Math.floor(goldGain * thieveryGoldPct);
    if (thieveryGoldGain > 0) {
      Game.Character.addGold(c, thieveryGoldGain);
      log(battle, 'Your Thievery turns up an extra ' + thieveryGoldGain + ' gold.');
    }
    return thieveryGoldGain;
  }

  // Rolls for an Anima Shard and credits it. Returns 0 or 1.
  function rollShard(c, monster) {
    // Anima Shards by chance — a Champion guarantees the shard, skipping the roll entirely.
    // v1.6 P3 (EI-5, SPEC-V1.6-REBALANCE.md §3, REVIEW-2026-07-16.md EI-5) [invented]: floor the
    // EFFECTIVE chance at BALANCE.SHARD_CHANCE_FLOOR rather than editing shardChance on ~100
    // monster entries — early monsters were as low as 0.02-0.12, leaving shards a rare, mostly-
    // endgame drop; the floor front-loads a meaningful trickle from level 1 without touching any
    // already-tuned monster data (monsters at/above the floor are completely unaffected).
    var effShardChance = Math.max(BALANCE.SHARD_CHANCE_FLOOR, monster.shardChance);
    var shardsGain = monster.champion ? 1 : (rng() < effShardChance ? 1 : 0);
    if (shardsGain) Game.Character.addShards(c, shardsGain);
    return shardsGain;
  }

  // Thievery's chance of one extra roll on the drop table. Returns the item id, or null.
  function rollStolenLoot(battle, thieveryLevel) {
    var c = battle.player;
    var monster = battle.monster;
    // v1.2 Phase 1 item 4: Thievery -> a steal roll. With probability min(THIEVERY_STEAL_PER_LEVEL
    // * lvl, THIEVERY_STEAL_CAP), take ONE extra roll of the monster's drop table (same top-down
    // first-hit-wins convention as the main loot roll, CLAUDE.md "Content conventions") as
    // bonus pending loot, logged distinctly. Thievery gains skill XP on every (non-cutoff) win —
    // use-based skill system.
    var thieveryStealChance = Math.min(BALANCE.THIEVERY_STEAL_PER_LEVEL * thieveryLevel, BALANCE.THIEVERY_STEAL_CAP);
    var stolenId = null;
    if (thieveryStealChance > 0 && rng() < thieveryStealChance) {
      // v1.6 P3 (EI-3a): same materialStillUseful gate as the main loot roll — a stolen
      // quest material is still a quest material.
      stolenId = rollDrop(c, monster, true);
    }
    return stolenId;
  }

  // Adds a Fury tick when the kill counts for it.
  function tickFury(c, monster, levelBeforeXp) {
    // Fury: +1 tick for kills at-or-above your level (archived: Recent_Updates.md 2007-08-11
    // "Kill monsters your level or above to charge the meter"). invented: a Champion kill counts
    // as one level higher for this check ONLY — Fear stays based on the monster's actual level
    // (fearLevels/fearMultiplier above are untouched by the champion flag).
    var furyEffectiveLevel = monster.champion ? monster.level + 1 : monster.level;
    // v1.3.1 fix 5: compare against levelBeforeXp (snapshotted in onWin, BEFORE addXp could have
    // leveled the player up), not the live c.level — a kill that levels you up must still be judged
    // by the level you were when you fought it, not the level addXp already bumped you to.
    if (furyEffectiveLevel >= levelBeforeXp) {
      c.fury = (c.fury || 0) + 1;
    }
  }

  function onWin(battle) {
    var c = battle.player;
    var monster = battle.monster;

    c.monsterKills += 1; // archived: Monster_Kills.md counter

    if (battle.arena) {
      onArenaWin(battle);
      return;
    }

    // Phase 5: quest kill progress (DESIGN.md §7). Placed BEFORE the XP/loot cutoff early-return
    // below, so cutoff wins still count — a kill is a kill (phase spec), even when the monster
    // is too far beneath you to yield XP or loot.
    if (Game.Quests) Game.Quests.recordKill(monster.id);
    if (Game.Curses) Game.Curses.recordKill(monster.id);

    unlockBossLegendary(battle);

    var levelDiff = c.level - monster.level;
    // v1.3.1 fix 5: snapshot the level BEFORE Game.Character.addXp (in grantCombatXp) can raise it, so the
    // Fury check further down judges the kill against the level the player fought at, not a level
    // reached mid-resolution by the very XP this kill grants.
    var levelBeforeXp = c.level;
    battle.levelAtWin = levelBeforeXp;

    var apGain = awardAdvantagePoints(c, monster);

    // archived rule (Recent_Updates.md 2007-04-06), [revised] range (docs/SPEC-XP-RANGE.md): a monster
    // XP_LOOT_CUTOFF_LEVELS or more below you yields nothing at all (no XP, skill XP, gold, shards, or loot).
    if (levelDiff >= BALANCE.XP_LOOT_CUTOFF_LEVELS) {
      winBeneathLevel(battle, apGain);
      return;
    }

    // Combat XP with Fury bonus (archived: +1% per tick, Recent_Updates.md 2007-08-11). v1.6 P2
    // (PG-1, SPEC-V1.6-REBALANCE.md §6.2): [revised] capped at BALANCE.FURY_XP_CAP (+25%) — the
    // bonus was previously uncapped, letting a long Fury streak inflate combat AND skill XP (below)
    // without bound; precedent: the Frenzied champion affix caps its own escalation at +40%
    // (AFFIX_FRENZIED_CAP). LOCKED by the P0 progression calc.
    var furyBonus = 1 + Math.min((c.fury || 0) * BALANCE.FURY_XP_PER_TICK, BALANCE.FURY_XP_CAP);
    // Enemy-variety pass: Champion encounters double XP/gold, guarantee the Anima Shard, and
    // double every drop chance (capped 0.95) — see balance.js CHAMPION_* comment.
    var championMult = monster.champion ? BALANCE.CHAMPION_REWARD_MULT : 1;
    var xpGain = grantCombatXp(battle, furyBonus, championMult);
    var goldGain = grantWinGold(battle, championMult);
    var thieveryLevel = (c.skills['Thievery'] && c.skills['Thievery'].level) || 0;
    var thieveryGoldGain = grantThieveryGold(battle, goldGain, thieveryLevel);
    var shardsGain = rollShard(c, monster);
    var skillXpGranted = grantSkillXp(battle, monster.level, levelDiff, furyBonus);

    // Loot roll -> pendingLoot, claimed via explicit Loot click (New_Player_Guide.md). A Champion
    // doubles every drop chance (capped 0.95) rather than granting a guaranteed drop outright.
    var lootId = rollDrop(c, monster, true);
    battle.pendingLoot = lootId;

    var stolenId = rollStolenLoot(battle, thieveryLevel);
    battle.pendingStolenLoot = stolenId;
    if (stolenId) {
      var stolenItem = Game.Inventory.getItem(stolenId);
      log(battle, 'You lift an extra ' + bareName(stolenItem ? stolenItem.name : stolenId) + ' from ' + theName(monster, true) + '.');
    }
    Game.Character.addSkillXp(c, 'Thievery', 1);

    tickFury(c, monster, levelBeforeXp);

    battle.rewards = {
      xp: xpGain, gold: goldGain, shards: shardsGain,
      skillXp: skillXpGranted, loot: lootId, cutoff: false,
      thieveryGold: thieveryGoldGain, stolenLoot: stolenId, ap: apGain,
      goldSteal: battle.goldStealBanked || 0 // v1.8 P1: mirrors the thieveryGold field above
    };

    log(battle, 'You gain ' + xpGain + ' experience, ' + goldGain + ' gold, and ' + apGain + ' Advantage Points.' +
      (shardsGain ? ' You find an Anima Shard!' : ''));
    if (lootId) logDrop(battle, lootId);

    settleWin(battle);
  }


  // Skill XP for a won battle: weapon, magic schools used and armor worn while hit.
  function grantSkillXp(battle, monsterLevel, levelDiff, furyBonus) {
    var c = battle.player;
    // Skill XP per use: v1.6 P2 (PG-3, SPEC-V1.6-REBALANCE.md §6.2) — [revised] the base rate now
    // scales with the DEFEATED MONSTER's level (BALANCE.SKILL_XP_PER_MON_LEVEL) instead of a flat
    // rate, so a high-level kill trains a mained skill meaningfully faster than a low-level one
    // (the old flat 8/win left a mained skill needing ~3,200 wins to reach skill 50). Still
    // declines when the player outlevels the monster (archived direction: Recent_Updates.md
    // 2007-04-21 "Skill experience now sharply declines when your level is greater than your
    // opponent's"), floored at SKILL_XP_MIN_PER_USE. Fury also boosts skill XP (archived: "+1%
    // more combat and skill experience"), now capped alongside the combat-XP Fury bonus above.
    // LOCKED by the P0 progression calc.
    var declineFactor = levelDiff > 0 ? Math.max(0, 1 - levelDiff / BALANCE.XP_LOOT_CUTOFF_LEVELS) : 1;
    var perUse = Math.max(
      BALANCE.SKILL_XP_MIN_PER_USE,
      Math.round(monsterLevel * BALANCE.SKILL_XP_PER_MON_LEVEL * declineFactor * furyBonus)
    );

    var skillXpGranted = {};
    // v1.6 P1 (CB-2, SPEC-V1.6-REBALANCE.md §6): Intelligence speeds skill-XP gain for magic-
    // school skills AND Rods — [archived] reference/manual/Intelligence.md ("Increases the
    // Experience gained in ... Rods, Evocation, Conjuration, Alteration, Absorption, Abjuration"),
    // previously unimplemented. Weapon (Swords/Polearms/Knives/Hand to Hand) and armor skill-XP
    // below are UNAFFECTED — the multiplier only applies when the granted skill is in
    // MAGIC_XP_SKILLS (a Rod grants its skill-XP via the WEAPON-skill route below, since Rods is
    // c.equippedWeaponSkill when meleed with, so that loop needs the same check as the
    // magic-school loop). LOCKED by the P0 sim/calc gate.
    var intXpMult = 1 + c.intelligence * BALANCE.INT_SKILL_XP_PER_POINT;
    // Weapon skill, if the player attacked with a weapon this battle.
    if (battle.attackedThisBattle && c.equippedWeaponSkill) {
      var weaponPerUse = MAGIC_XP_SKILLS[c.equippedWeaponSkill]
        ? Math.max(1, Math.round(perUse * intXpMult))
        : perUse;
      Game.Character.addSkillXp(c, c.equippedWeaponSkill, weaponPerUse);
      skillXpGranted[c.equippedWeaponSkill] = weaponPerUse;
    }
    // Magic-school skills for each school of tech used.
    for (var school in battle.techsUsedThisBattle) {
      if (!Object.prototype.hasOwnProperty.call(battle.techsUsedThisBattle, school)) continue;
      var schoolPerUse = MAGIC_XP_SKILLS[school]
        ? Math.max(1, Math.round(perUse * intXpMult))
        : perUse;
      Game.Character.addSkillXp(c, school, schoolPerUse);
      skillXpGranted[school] = schoolPerUse;
    }
    // Armor skills worn while hit — foot armor excluded (archived: Recent_Updates.md
    // 2007-04-14 "Foot armor no longer contributes to skill experience").
    var armorSkillsSeen = {};
    for (var slot in battle.hitWhileWearingArmor) {
      if (!Object.prototype.hasOwnProperty.call(battle.hitWhileWearingArmor, slot)) continue;
      if (slot === 'feet') continue;
      var itemId = c.equipment[slot];
      var item = itemId ? Game.Inventory.getItem(itemId) : null;
      if (item && item.skill && ARMOR_SKILLS.indexOf(item.skill) !== -1 && !armorSkillsSeen[item.skill]) {
        armorSkillsSeen[item.skill] = true;
        Game.Character.addSkillXp(c, item.skill, perUse);
        skillXpGranted[item.skill] = perUse;
      }
    }
    return skillXpGranted;
  }

  // docs/SPEC-ENDGAME-LOOP.md §4, §9.1 A11: AP, skill XP and class XP only, as at ARENA_REWARD_LEVEL.
  function onArenaWin(battle) {
    var c = battle.player;
    var monster = battle.monster;
    var level = BALANCE.ARENA_REWARD_LEVEL;

    var apMult = monster.champion ? BALANCE.AP_CHAMPION_MULT : (monster.boss ? BALANCE.AP_BOSS_MULT : 1);
    var apGain = Math.round(BALANCE.AP_PER_WIN(level) * apMult);
    c.ap = (c.ap || 0) + apGain;

    var furyBonus = 1 + Math.min((c.fury || 0) * BALANCE.FURY_XP_PER_TICK, BALANCE.FURY_XP_CAP);
    // AP_BOSS_MULT is the x3 boss XP premium ([invented], matches the archived boss xp x3).
    var premium = monster.champion ? BALANCE.CHAMPION_REWARD_MULT : (monster.boss ? BALANCE.AP_BOSS_MULT : 1);
    var luckXpMult = 1 + Game.Character.getSecondaryStat(c, 'luck') * BALANCE.LUCK_XP_PER_POINT;
    var classXp = Math.round(BALANCE.MONSTER_XP(level) * premium * furyBonus * luckXpMult);
    log(battle, 'You gain ' + classXp + ' class experience and ' + apGain + ' Advantage Points.');
    if (Game.Classes) {
      (Game.Classes.addClassXp(c, classXp) || []).forEach(function (mid) {
        var mdef = Game.Classes.getClass(mid);
        log(battle, 'You have mastered the ' + (mdef ? mdef.name : mid) + ' class. Its experience now flows to your other callings.');
      });
    }

    var skillXp = grantSkillXp(battle, level, 0, furyBonus);
    Game.Character.addSkillXp(c, 'Thievery', 1);
    c.fury = (c.fury || 0) + 1;

    battle.rewards = {
      arena: true, classXp: classXp, ap: apGain, skillXp: skillXp,
      xp: 0, gold: 0, shards: 0, loot: null, cutoff: false
    };
    persistCompanionOnBattleEnd(battle);
    if (Game.World && Game.World.tickShrineBuffsOnBattleEnd) Game.World.tickShrineBuffsOnBattleEnd(c);
    Game.Arena.onWin(battle);
    if (Game.persist) Game.persist();
  }


  // Feature B (revised, user-directed): death penalties — deliberately OVERRIDES the archived
  // no-loss rule (New_Player_Guide.md "you don't lose anything either"); see balance.js DEATH_*
  // comment for the full citation (precedent: two-tier classes). Both steps below route through
  // rng() in this exact order: gold loss is deterministic math (no roll), then a single mishap
  // roll, then (if the mishap is item-loss) a pool-pick roll — so a stubbed rng sequence for a
  // test only ever needs at most 2 values after the fight itself resolves.
  function onLoss(battle) {
    var c = battle.player;
    // SPEC-ENDGAME-LOOP §4 (D4): in the arena only the run is lost.
    if (battle.arena) {
      battle.rewards = null;
      battle.pendingLoot = null;
      battle.pendingStolenLoot = null;
      persistCompanionOnBattleEnd(battle);
      if (Game.World && Game.World.tickShrineBuffsOnBattleEnd) Game.World.tickShrineBuffsOnBattleEnd(c);
      Game.Arena.onLoss(battle);
      if (Game.persist) Game.persist();
      return;
    }
    c.deaths += 1; // archived: Deaths.md counter
    // archived: Fury resets on death (Recent_Updates.md 2007-08-11); Worn Banner keeps half
    c.fury = Game.Charms ? Game.Charms.furyLeft(battle, c.fury) : 0;
    c.companion = null; // v1.9 (SPEC-COMPANION-SYSTEM.md D6): disperse the companion on defeat too — an extra Energy tax layered on the existing death penalty; must be re-summoned
    battle.rewards = null;

    battle.pendingLoot = null;
    battle.pendingStolenLoot = null;

    // (a) Gold loss: ceil(DEATH_GOLD_FRACTION * CARRIED gold) — carried only, vault untouched
    // (revised, user-directed; consistent with the camp-robbery precedent, BALANCE.CAMP_ROBBERY_*,
    // and the archived vault advice, forum/t-756.md). Game.World.spendGold only ever mutates
    // c.gold/c.platinum, never c.vault, so routing through it (rather than a hand-rolled copy)
    // keeps this in sync with every other carried-gold sink in the game.
    var carried = Game.Character.goldTotalAsGold(c);
    var softens = Game.Eidolons ? Game.Eidolons.gift(c, 'deathSoftens') : 0; // Barrow Badger
    var goldLost = softens > 0
      ? Math.ceil(carried * BALANCE.DEATH_GOLD_FRACTION * (1 - softens) - 1e-9) // no rounding-error gold
      : Math.ceil(carried * BALANCE.DEATH_GOLD_FRACTION); // revised (user-directed)
    if (goldLost > 0) {
      if (Game.World && Game.World.spendGold) {
        Game.World.spendGold(c, goldLost);
      } else {
        // Replicated carried-only spend logic (mirrors Game.World.spendGold), in case the world
        // module is ever unavailable — never touches c.vault.
        var remaining = carried - goldLost;
        c.platinum = Math.floor(remaining / BALANCE.GOLD_PER_PLATINUM);
        c.gold = remaining % BALANCE.GOLD_PER_PLATINUM;
      }
      log(battle, 'Grave-robbers strip ' + goldLost + ' gold from your fallen body! (Your Vault gold stays safe.)');
    }

    // (b) One mishap roll (revised, user-directed); on a hit, 50/50 between Haunting and losing
    // one random unequipped item where you fell. DEATH_MISHAP_CHANCE / the 50/50 split live in
    // balance.js.
    if (rng() < BALANCE.DEATH_MISHAP_CHANCE * (1 - softens)) {
      if (rng() < 0.5) {
        // Haunting: persistent affliction (js/core/character.js addAffliction) — halves
        // magical/consumable healing (potions, techs, camp recovery, Absorption drain returns)
        // until cleansed at a Spirit Shrine (js/core/world.js cleanseHaunting). No stacking:
        // addAffliction is a no-op if already haunted.
        var wasAlreadyHaunted = Game.Character && Game.Character.hasAffliction && Game.Character.hasAffliction(c, 'haunting');
        if (Game.Character && Game.Character.addAffliction) Game.Character.addAffliction(c, 'haunting');
        log(battle, wasAlreadyHaunted
          ? 'A cold presence stirs again as you fall, but you are already Haunted.'
          : 'A cold presence clings to you as you fall — you have been Haunted!');
      } else if (!(Game.Eidolons && Game.Eidolons.gift(c, 'keepItems'))) {
        // Item lost where you fell: one uniformly-random UNEQUIPPED inventory item, excluding
        // tags 'unique'/'lore' and ids prefixed 'quest_' (content convention: quest materials use
        // that prefix — see CLAUDE.md "Content conventions"). Equipped items live in c.equipment,
        // never c.inventory, so they are already excluded without special-casing. Empty pool ->
        // NO mishap at all (do NOT fall back to Haunting) — balance.js DEATH_MISHAP_CHANCE comment.
        var pool = [];
        for (var i = 0; i < c.inventory.length; i++) {
          var pItemId = c.inventory[i];
          var pItem = Game.Inventory ? Game.Inventory.getItem(pItemId) : null;
          if (!pItem) continue;
          if (pItem.tags && (pItem.tags.indexOf('unique') !== -1 || pItem.tags.indexOf('lore') !== -1)) continue;
          if (pItemId.indexOf('quest_') === 0) continue;
          pool.push(i);
        }
        if (pool.length > 0) {
          var pickIdx = pool[Math.floor(rng() * pool.length)];
          var lostId = c.inventory[pickIdx];
          var lostItem = Game.Inventory ? Game.Inventory.getItem(lostId) : null;
          c.inventory.splice(pickIdx, 1);
          log(battle, 'You lose your ' + bareName(lostItem ? lostItem.name : lostId) + ' where you fell!');
        }
      }
    }

    // Phase 4: Spirit Shrine buffs tick down once per battle-end; win/loss/flee all count (spec).
    if (Game.World && Game.World.tickShrineBuffsOnBattleEnd) Game.World.tickShrineBuffsOnBattleEnd(c);
    // archived: New_Player_Guide.md "If you die, you get nothing from the battle" — the original
    // rule's "you don't lose anything either" half is deliberately overridden above (revised,
    // user-directed). HP stays at 0 while the defeat screen shows; the player is restored to 1 HP
    // when leaving the battle (endBattle below).
    if (Game.Eidolons) Game.Eidolons.onLoss(c);
    if (Game.persist) Game.persist();
  }

  // Moves pendingLoot (and, if present, Thievery's pendingStolenLoot — v1.2 Phase 1 item 4) into
  // the inventory. Each is claimed independently; if over capacity, that item stays pending and
  // a message is returned (archived: New_Player_Guide.md "if you are able to hold it. If not,
  // a message will appear telling you so").
  function claimLoot() {
    var battle = Game.state.battle;
    if (!battle || (!battle.pendingLoot && !battle.pendingStolenLoot)) {
      return { ok: false, message: 'There is nothing to loot.' };
    }
    var messages = [];
    var ok = true;

    if (battle.pendingLoot) {
      var item = Game.Inventory.getItem(battle.pendingLoot);
      var added = Game.Inventory.addItem(battle.player, battle.pendingLoot);
      if (!added) {
        ok = false;
        messages.push('You cannot carry ' + (item ? item.name : 'the item') + ' — you are carrying too much weight.');
      } else {
        var name = item ? item.name : battle.pendingLoot;
        battle.pendingLoot = null;
        log(battle, 'You loot ' + withThe(name, true) + '.');
      }
    }

    if (battle.pendingStolenLoot) {
      var stolenItem = Game.Inventory.getItem(battle.pendingStolenLoot);
      var stolenAdded = Game.Inventory.addItem(battle.player, battle.pendingStolenLoot);
      if (!stolenAdded) {
        ok = false;
        messages.push('You cannot carry ' + (stolenItem ? stolenItem.name : 'the stolen item') + ' — you are carrying too much weight.');
      } else {
        var stolenName = stolenItem ? stolenItem.name : battle.pendingStolenLoot;
        battle.pendingStolenLoot = null;
        log(battle, 'You loot the stolen ' + bareName(stolenName) + '.');
      }
    }

    battle.lootMessage = ok ? null : messages.join(' ');
    if (Game.persist) Game.persist();
    return { ok: ok, message: ok ? '' : battle.lootMessage };
  }

  // Dismisses the finished battle. On a loss the player is restored to 1 HP with no other
  // penalty (spec: "player restored to 1 HP outside battle").
  function endBattle() {
    // SPEC-ENDGAME-LOOP §9.1 A2: during a run the battle is the lock on everything else.
    if (Game.Arena && Game.Arena.activeRun()) return;
    var battle = Game.state.battle;
    if (battle && battle.phase === 'lost' && battle.player.hitPoints <= 0) {
      battle.player.hitPoints = 1;
    }
    Game.state.battle = null;
    if (Game.persist) Game.persist();
  }

  function getBattle() {
    return Game.state.battle || null;
  }

  var ARMOR_SKILLS = ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields'];

  // v1.6 P1 (CB-2, SPEC-V1.6-REBALANCE.md §6): the skills whose skill-XP gain Intelligence speeds
  // up ([archived] reference/manual/Intelligence.md) — the five magic schools plus Rods. Read by
  // onWin's skill-XP award block above (hoisted var, same pattern as ARMOR_SKILLS: the whole IIFE
  // body runs before onWin is ever called).
  var MAGIC_XP_SKILLS = {
    'Evocation': true, 'Conjuration': true, 'Alteration': true, 'Absorption': true, 'Abjuration': true,
    'Rods': true
  };

  // v1.4 P3 (G2): flavor line announced once, at battle start, next to the champion banner
  // (js/ui/screen-battle.js renderBattle also shows the affix name beside [CHAMPION]) — the battle log
  // must teach players the rules (spec §4).
  var ARENA_HOARDER_ANNOUNCE = 'This champion is a Hoarder, though no plunder leaves the arena.';

  var AFFIX_ANNOUNCE = {
    vampiric: 'This champion is Vampiric — it drinks the blood it spills!',
    frenzied: 'This champion is Frenzied — it grows more savage with every action!',
    warded: 'This champion is Warded — the first hostile technique cast at it will be swallowed whole!',
    venomous: 'This champion is Venomous — its bite carries a virulent poison!',
    hoarder: 'This champion is a Hoarder — expect richer plunder from its corpse!'
  };

  return {
    start: start,
    attack: attack,
    useTech: useTech,
    useItem: useItem,
    flee: flee,
    fleeChance: fleeChance,
    defend: defend,
    limitBreak: limitBreak,
    getLimitBreak: getLimitBreak,
    getLimitBreakId: getLimitBreakId,
    claimLoot: claimLoot,
    endBattle: endBattle,
    getBattle: getBattle,
    canAct: canAct,
    isTechEquipped: isTechEquipped,
    techEffectivePower: techEffectivePower,
    buildUpTech: buildUpTech,
    techPowerMult: techPowerMult,
    effectiveTechEnergyCost: effectiveTechEnergyCost,
    techGearMissing: techGearMissing,
    actionCost: actionCost,
    nextMove: nextMove,
    statusTick: statusTick,
    frenzyMult: frenzyMult,
    hasAffix: hasAffix,
    fearLevels: fearLevels,
    isOverwhelmed: isOverwhelmed,
    fearMultiplier: fearMultiplier,
    playerDodgeChance: playerDodgeChance,
    playerBraceFraction: playerBraceFraction,
    monsterTechPower: monsterTechPower, // SPEC-MONSTER-TECH-POWER: exported for tests and the wiki
    monsterBasicPower: monsterBasicPower,
    playerDoubleAttackChance: playerDoubleAttackChance,
    playerCurseActive: playerCurseActive,
    playerCurseMultiplier: playerCurseMultiplier,
    getTech: getTech,
    getMonsterDef: getMonsterDef,
    theName: theName,
    withThe: withThe,
    withA: withA,
    rollVariance: rollVariance, // v1.9 (SPEC-COMPANION-SYSTEM.md): exported so js/core/companion.js's own damage pipeline reuses the exact same variance roll, never a second one
    applyResistance: applyResistance, // v1.9: exported for the same reason (companion damage vs. the monster's grade resistances)
    elementTraits: elementTraits,
    _rng: Math.random // overridable for deterministic tests
  };
})();


window.Game = Game;
