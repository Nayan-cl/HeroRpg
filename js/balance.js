// HeroRPG remake — Phase 1 balance constants.
// Every number cites its archived source file, or is marked "invented" where the
// original's server-side data was never captured by the archive.

var BALANCE = {
  CREATION_SKILL_POINTS: 5, // archived: New_Player_Guide.md (Step 2: "distribute 5 skill points")
  CREATION_SKILL_POINT_MAX_PER_SKILL: 3, // archived: New_Player_Guide.md ("may not spend more than 3 points on a single skill")

  LEVELUP_TRAINING_POINTS: 2, // archived: Level_Up.md ("You gain 2 Training Points to spend at the Academy")
  LEVELUP_STAT_POINTS: 5, // archived: Level_Up.md ("You gain 5 Stat Points to spend on the Status page")

  SKILL_CAP: function (lvl) { return 2 * lvl + 1; }, // archived: Recent_Updates.md 2007-04-30 ("A skill cap of (2 x CharLevel + 1) was implemented for all skills.")
  SKILL_XP_FOR_LEVEL: function (lvl) { return 20 * lvl; }, // invented: simple linear per-skill xp curve (moved here from ui/screens.js Phase 1 so js/core/battle.js can share it)

  STRENGTH_DAMAGE_RATIO: 2.5, // archived: Recent_Updates.md 2007-04-06 ("Strength:Damage ratio is 2.5:1 now instead of 3:1"), DESIGN.md §3

  GOLD_PER_PLATINUM: 100, // archived: Gold.md ("100 Gold pieces equals 1 Platinum piece")
  ANIMA_SHARDS_CAP: 999, // archived: Anima_Shards.md ("maximum of 999 Anima Shards at any time")

  XP_TO_LEVEL: function (n) { return Math.round(50 * Math.pow(n - 1, 2.0)); }, // [revised] v1.6 P2 (SPEC-V1.6-REBALANCE.md §6.2, PG-1): exponent 1.8 -> 2.0, LOCKED by the lead's P0 progression calc; cumulative XP to reach level n, so level 1 = 0 (characters start at 0 XP)
  // F1 balance-to-100 (docs/SPEC-FULL-LEVEL-ARC.md §2/§9-F1, D1): the game's archived design target
  // was a level cap, not an open-ended climb -- homepage_2007.md (2007-05-25): "The game was
  // originally designed based on a level-100 cap, though we have decided to extend that to a
  // dynamic cap that can be changed as content is released" [archived]; homepage_2006.md: "After
  // playing the game through all 109 levels for myself" [archived]. D1 resolved: hard cap of 100
  // (round number, matches the 2007 design target exactly), stored as ONE constant so a future
  // raise (the archived "dynamic cap" direction) is a one-line change. Game.Character.addXp is the
  // single point that reads this to stop leveling; xpNeededForNext/xpIntoCurrentLevel special-case
  // level >= LEVEL_CAP so the "XP to next level" UI never divides by a zero/undefined delta.
  LEVEL_CAP: 100,
  // v1.6 P2 re-pace (SPEC-V1.6-REBALANCE.md §6.2, PG-1, REVIEW-2026-07-16.md): the shipped curve
  // above (exponent 1.8) leveled far too fast per playtest feedback -- flat ~3.5-5 kills/level
  // across the WHOLE 1-100 range, only ~2 kills at the very start. The lead's P0 progression calc
  // (deterministic, sim_v16_prog.js) raised the exponent to 2.0: total kills-to-100 roughly DOUBLE
  // (396 -> 912, a ~2.3x slowdown), and the curve stays exactly as flat/wall-free as before (F1's
  // finding that MONSTER_XP's linear reward outpaces the marginal XP curve at every exponent tried
  // still holds at 2.0 -- no late-game grind cliff). [revised] deliberate ratchet exception
  // (CLAUDE.md cardinal rule 4 / LEAD-PLAYBOOK §0.3): the user is directing a re-tune of a shipped
  // constant because the shipped pace was judged wrong, not adding a new mechanic around it.
  // F1 balance-to-100 sim finding (docs/SPEC-FULL-LEVEL-ARC.md D2): the F1 exit-gate sim
  // (scratchpad sim_f1_progression.js, real engine via node vm, sampled actions-per-kill at 15
  // levels 1-100 against at-level regulars) extended XP_TO_LEVEL UNCHANGED through level 100 and
  // found NO grind wall: kills-needed-per-level and rounds-per-kill both stay nearly flat across
  // the whole range (the exponent's marginal XP growth, ~n^0.8, is outpaced by MONSTER_XP's linear
  // 10/level reward, so late levels need slightly FEWER kills than mid-game ones). Calibrated
  // against the accepted "level 30 ~= 3-4h" anchor (DESIGN.md §10.1), pure-combat time-to-100 comes
  // out to ~11.7h -- comfortably under the ~40-60h target (D2), even before F2/F3 add the
  // travel/shopping/quest overhead a finished 1-100 arc will carry. D2's contingency ("if 40->100
  // is a grind wall, flatten the tail") therefore does NOT trigger -- XP_TO_LEVEL is intentionally
  // left unchanged, extended as-is to level 100.

  // Starting stats — invented (DESIGN.md leaves numeric starting stats unspecified).
  START_HP: 50, // invented
  START_ENERGY: 100, // invented
  ENERGY_PER_LEVEL: 5, // archived direction: homepage_2007.md 2007-05-25 news — mana "will become a dynamic pool rather than fixed at 100 and will increase with each level"; exact rate invented (Phase 7 balance pass: fixed-100 pools made endgame fights mathematically unwinnable — players capped at 20 actions vs monster HP scaling 12/level)
  START_STAT: 5, // invented — all seven primary stats begin equal

  // Race flavor bonuses — invented, consistent with lore (Human.md trade/economy culture with
  // no stated stat lean; Arkan.md "study of magic and technology" / battlemages using runic magic).
  RACE_BONUS: {
    Human: { strength: 1 }, // invented
    Arkan: { intelligence: 1 } // invented
  },

  SKILLS: [
    'Swords', 'Polearms', 'Knives',
    'Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields',
    'Rods',
    'Evocation', 'Conjuration', 'Alteration', 'Absorption', 'Abjuration',
    'Dodge', 'Thievery', 'Dual Wield', 'Double Attack', 'Hand to Hand'
  ], // archived: Skills.md (18 skills, verbatim list)

  // Trained only by hunting trips, so character creation does not offer them. Herb Lore: [archived] name and plan,
  // reference/forum/t-449.md; Tracking: [invented]. docs/SPEC-HUNTING-TRIPS.md section 3.
  TRAVEL_SKILLS: ['Tracking', 'Herb Lore'],

  // [revised], user-directed 2027-01-01 (docs/SPEC-MATCHING-WEAPONS.md): the weapon skills, each with how a player
  // reads the weapon that its techniques need in the main hand. A technique governed by one of them needs that weapon.
  TECH_WEAPON_NEEDED: {
    'Swords': 'a sword', 'Polearms': 'a polearm', 'Knives': 'a knife', 'Rods': 'a rod', 'Hand to Hand': 'a hand-to-hand weapon'
  },

  RACES: ['Human', 'Arkan'], // archived: New_Player_Guide.md Step 1, DESIGN.md §1/§3

  // ---------------- Phase 3: Battle engine (DESIGN.md §4, §5) ----------------

  FEAR_STAT_PENALTY_PER_LEVEL: 0.10, // archived: Fear.md ("lower your stats by 10% for each level you are under an enemy's level")
  FURY_XP_PER_TICK: 0.01, // archived: Recent_Updates.md 2007-08-11 ("Each tick on the meter is +1% more combat and skill experience")
  // [revised] user-directed 2027-01-01, docs/SPEC-XP-RANGE.md: 5 -> 8, so the monsters around a Lair still pay when it
  // opens. Archived value: Recent_Updates.md 2007-04-06 ("The experience/loot cutoff for monsters is once again 5 levels").
  // Skill XP declines over the same range. Not tied to the 5 levels of Fear (SECONDARY_FEAR_SUPPRESS_LEVELS).
  XP_LOOT_CUTOFF_LEVELS: 8,

  ATTACK_ENERGY_COST: 5, // invented: flat Energy cost per battle action (attack/tech/item); DESIGN.md §4 leaves exact cost unspecified
  MONSTER_ATTACK_ENERGY_COST: 2, // invented: monsters pay less per basic attack than players, so "monster flees at 0 energy" (New_Player_Guide.md) stays a rare anti-turtling event instead of the default outcome — milestone-gate simulation showed 85-100% of fights ending in monsterFled at cost 5
  DAMAGE_VARIANCE: 0.2, // invented: damage rolls vary +-20% around the base value
  GLANCING_CHANCE: 0.1, // invented: 10% chance any hit is a "glancing blow"
  GLANCING_MULT: 0.5, // invented: glancing blows deal half damage

  // invented: Dodge chance scales off Dexterity plus the Dodge skill (archived: Dexterity.md
  // "Increases the possibility to Dodge"); numbers chosen so a naked level-1 has a small
  // baseline chance and a dedicated Dodge build can meaningfully avoid hits.
  DODGE_BASE: 0.02,
  // invented: docs/SPEC-ROGUE-BOSS-COST.md §2.1 — Dexterity dodge is a diminishing-returns curve,
  // DEX_DODGE_MAX * Dex / (Dex + DEX_DODGE_HALF) (Dex 100 = half of the max), so Dex alone can never
  // reach DODGE_CAP. Replaces the old linear DODGE_PER_DEX. [archived: Dexterity.md "Increases the
  // possibility to Dodge" — still true, along a curve]
  DEX_DODGE_MAX: 0.30, // invented: SPEC-ROGUE-BOSS-COST §2.1 (D5, sim-locked)
  DEX_DODGE_HALF: 100, // invented: SPEC-ROGUE-BOSS-COST §2.1 (D5, sim-locked)
  DODGE_PER_SKILL_LEVEL: 0.01, // invented: SPEC-ROGUE-BOSS-COST §2.1 — per-level MULTIPLIER on the Dexterity dodge term (x(1 + 0.01 * skill)); no longer a flat +1%/level
  DODGE_CAP: 0.5,
  // invented: SPEC-ROGUE-BOSS-COST §2.3 — every boss's Dexterity (turn order), 5 * level + 10: a hero
  // earns 5 stat points per level, so even an all-Dex hero of the boss's level can't out-speed it; ~2
  // levels above can. Ties still go to the player. Used as `dexterity:` in js/data/monsters.js.
  BOSS_DEXTERITY: function (level) { return 5 * level + 10; },
  // invented: docs/SPEC-NONDEX-DEFENSE.md §2.1 — Bracing: Heavy/Medium Armor skill (per worn
  // head/body/legs/feet piece, /4) x (1 + BRACE_PER_ENDURANCE * Endurance), capped, softens every
  // monster hit that lands (after the penetration floor). [archived intent: reference/manual/
  // Heavy_Armor.md "Affects the efficiency of your heavy armor"; reference/manual/Endurance.md
  // "Increases the damage reduction ability of your armor" — the archive gives no formula]
  BRACE_PER_ARMOR_SKILL_LEVEL: 0.01, // invented: SPEC-NONDEX-DEFENSE §2.1 (D1) — the same 1%/level the Dodge skill used to give everyone
  BRACE_PER_ENDURANCE: 0.002, // invented: SPEC-NONDEX-DEFENSE §2.1 (D5, variant E1) — +20% brace at 100 Endurance
  BRACE_CAP: 0.50, // invented: SPEC-NONDEX-DEFENSE §2.1 — same ceiling as DODGE_CAP
  // invented: docs/SPEC-MONSTER-TECH-POWER.md §2 — monster techs scale with the monster
  // (techPower = max(tech.power, round(F x monster.damage))), sim-locked in §3.1; 'signature' techs
  // get SIGNATURE_TECH_MULT on top, boss basic attacks are cut, and graded techs count physical
  // defenses at half.
  MONSTER_TECH_DAMAGE_FRACTION: 1.00, // invented: SPEC-MONSTER-TECH-POWER §2.1 — F for regular monsters
  BOSS_TECH_DAMAGE_FRACTION: 0.70, // invented: SPEC-MONSTER-TECH-POWER §2.1 — F for bosses (monster.boss)
  BOSS_BASIC_ATTACK_MULT: 0.55, // invented: SPEC-MONSTER-TECH-POWER §2.2 — boss basic attack = round(0.55 x damage); bosses only
  SIGNATURE_TECH_MULT: 1.3, // invented: SPEC-MONSTER-TECH-POWER §2.1 (D6) — extra multiplier for a tech marked signature: true (Red Moon's Judgment)
  TECH_PHYSICAL_DEFENSE_SHARE: 0.5, // invented: SPEC-MONSTER-TECH-POWER §2.3 — vs graded techs: + share x Armor on Magic Armor, Bracing x share, Block chance x share
  // invented (Phase 7 balance pass): monsters use their own gentler dodge scaling. The Phase 3
  // stand-in (level x DODGE_PER_SKILL_LEVEL) reached 33-40% at endgame levels and stalled fights;
  // monsters now dodge like a modestly dexterous player, capped well below the player cap.
  MONSTER_DODGE_PER_LEVEL: 0.004,
  MONSTER_DODGE_CAP: 0.15,

  // invented: Double Attack chance scales off Dexterity plus the Double Attack skill (archived:
  // Dexterity.md "Increases the possibility to ... Double Attack"); player-only per DESIGN §4
  // hit-resolution note.
  DOUBLE_ATTACK_BASE: 0.0,
  DOUBLE_ATTACK_PER_DEX: 0.003,
  DOUBLE_ATTACK_PER_SKILL_LEVEL: 0.01,
  DOUBLE_ATTACK_CAP: 0.35,

  MONSTER_XP: function (mLvl) { return 15 + 10 * mLvl; }, // invented: DESIGN.md §4 combat XP formula

  // invented: skill XP granted per use, declining once the player outlevels the monster.
  // archived direction only: Recent_Updates.md 2007-04-21 ("Skill experience now sharply
  // declines when your level is greater than your opponent's").
  // [SKILL_XP_PER_USE removed v1.6 P2: superseded by SKILL_XP_PER_MON_LEVEL below (PG-3) --
  // grepped clean, nothing else in js/ or tests/ reads it after this phase's changes.]
  SKILL_XP_MIN_PER_USE: 1,

  // invented: simple flat DoT status length/damage for the Phase 3 Poison effect (DESIGN.md §4
  // "Status effects" lists Poison/Haunting/Curse as archived names for v2.1; only Poison is
  // implemented as a concrete mechanic in Phase 3, Haunting/Curse deferred).
  POISON_DAMAGE_PER_TURN: 3,
  POISON_DURATION_TURNS: 3,

  // ---------------- Phase 4: World & towns (DESIGN.md §2, §6) ----------------

  MONSTER_HP_BASE: 20, MONSTER_HP_PER_LEVEL: 12, // invented ballpark, restated from monsters.js header comment
  MONSTER_DAMAGE_BASE: 3, MONSTER_DAMAGE_PER_LEVEL: 2, // invented ballpark, restated from monsters.js header comment
  MONSTER_ENERGY_BASE: 40, MONSTER_ENERGY_PER_LEVEL: 10, // archived reviewer patch (Phase 3 milestone gate): "monster energy = 40+10*level"

  CAMP_HEAL_NO_TENT: 0.15, // invented: fraction of max HP/Energy restored camping with no tent (New_Player_Guide.md "restore your HP by a percentage depending on whether you have a tent")
  CAMP_ENERGY_FRACTION_OF_HEAL: 1, // invented: Camp restores the same fraction of Energy as HP (New_Player_Guide.md only documents HP; Energy inclusion+fraction invented)

  INN_FEE_BASE: 5, INN_FEE_PER_LEVEL: 2, // invented: New_Player_Guide.md documents the Inn but not its price
  // F1 balance-to-100 economy check (docs/SPEC-FULL-LEVEL-ARC.md §4/§9-F1): verified INN_FEE and
  // HAUNTING_CLEANSE_FEE (below) against a fitted at-level gold-income curve out to level 100 (sim
  // sim_f1_level100.js's getGold()). Both fees are a SMOOTHLY DECREASING fraction of a full
  // energy-bar's income at every level sampled (INN_FEE: ~21% of income at L40 down to ~11% at
  // L100; no cliff, no reversal) -- this is the SAME shape the fee already has across the shipped
  // 1-40 range (it declines there too), so the 40-100 extension does not introduce a NEW
  // inflate-into-irrelevance regression; it continues an already-accepted trend, still a real
  // (double-digit-percent) cost at the cap. Left UNCHANGED -- no slope retune needed.

  // v1.6 P3 EI-1 (SPEC-V1.6-REBALANCE.md §3/§6, REVIEW-2026-07-16.md EI-1) [revised]: 0.5 -> 0.35 --
  // a 50% sell-back rate was one of three drivers behind "gold buys everything trivially" (paired
  // with the L41+ monster gold trim and the top-tier equipment value raise, see balance.js's v1.6
  // P3 header note below). Deliberate ratchet exception (user-directed re-tune of a shipped
  // constant, CLAUDE.md cardinal rule 4 / LEAD-PLAYBOOK §0.3).
  SHOP_SELL_RATE: 0.35, // invented: sale price = floor(item.value * 0.35); no archived sell-back rate survived

  VAULT_DEPOSIT_FEE: 0, // archived: Recent_Updates.md 2007-08-01 "Vault revamped, can now store items and gold (safely)" — no fee mentioned, so none charged

  // invented: Academy tech-chain gating model, per homepage_2007.md news ("reach a skill level,
  // then train the next technique in the chain at a trainer") — rank>1 requires the previous
  // rank known AND the governing skill at or above tech.skillReq.
  ACADEMY_CHAIN_GATE: true,

  // ---------------- Camping risk (Inn vs Camp real decision) ----------------
  // archived: reference/forum/t-756.md — player: "those damn thieves keep taking all my damn
  // gold whenever I try to rest [camping]. I swear to God, I have only ever had enough GP to
  // sleep in the inn like one time."; developer Nerevar: "you should use the vault to prevent
  // your gold from being stolen while camping." The rule that camping can be robbed (and that
  // the Vault is the counter) is archived; the exact rates below are invented.
  CAMP_EVENT_CHANCE: 0.35, // invented rate; the risk itself is archived (t-756.md)
  CAMP_ROBBERY_WEIGHT: 0.6, // of events: 60% robbery, 40% ambush (invented split)
  CAMP_ROBBERY_GOLD_FRACTION: 0.15, // archived mechanic (t-756.md: gold stolen while camping; vault gold is safe — Nerevar's advice), fraction invented

  // ---------------- Enemy-variety pass: Champion encounters ----------------
  // invented mechanic; flavor-credited to the archived "Champion Bosses" forum-thread title
  // (reference/site/homepage_2006.md lists a thread titled "Champion Bosses" — only the title
  // survived, not its content, so the mechanic itself below is invented in that thread's spirit).
  // Rolled only for the ordinary fights of a hunting trip (js/core/trip.js).
  CHAMPION_CHANCE: 0.03, // invented; was 0.08 before tracks led to Champions (docs/SPEC-HUNTING-TRIPS.md section 5)
  // invented (docs/SPEC-FIRST-LEVELS.md §2.2/§2.3, sim §3): below this hero level, hunts and ambushes
  // bring no monster above HUNT_NEWCOMER_MONSTER_LEVEL (unless the area has no other) and no Champions.
  HUNT_NEWCOMER_LEVEL: 3,
  HUNT_NEWCOMER_MONSTER_LEVEL: 2,
  CHAMPION_HP_MULT: 1.5, // invented
  CHAMPION_DAMAGE_MULT: 1.35, // invented
  CHAMPION_REWARD_MULT: 2, // invented

  // ---------------- Feature A: Escape can fail (relative-power based) ----------------
  // invented (user-directed): fleeing was previously guaranteed (Phase 3 simplicity note in
  // js/core/battle.js). Chance scales with relative level, how wounded the monster already is
  // (a badly wounded monster can't give chase), and a boss penalty; clamped so it's never a sure
  // thing nor a sure death. Fleeing itself stays FREE and always attemptable at 0 Energy —
  // archived: Energy.md ("you may only end the battle by dying or by fleeing") — FLEE_MIN keeps
  // that escape hatch meaningfully open even against a fresh, higher-level boss.
  FLEE_BASE: 0.65, // invented (user-directed)
  FLEE_PER_LEVEL_DIFF: 0.03, // invented (user-directed)
  FLEE_WOUNDED_BONUS: 0.30, // invented (user-directed)
  FLEE_BOSS_PENALTY: 0.15, // invented (user-directed)
  FLEE_MIN: 0.25, // invented (user-directed)
  FLEE_MAX: 0.95, // invented (user-directed)

  // ---------------- Feature B: Death penalties (gold loss + rare mishaps) ----------------
  // revised (user-directed): overrides archived no-loss rule, New_Player_Guide.md ("If you die,
  // you get nothing from the battle (but you don't lose anything either)") — precedent: the
  // two-tier class [revised] note in DESIGN.md §3. Vault gold is untouched by a death, consistent
  // with the camping-robbery precedent (BALANCE.CAMP_ROBBERY_GOLD_FRACTION above) and the archived
  // vault advice (reference/forum/t-756.md: "you should use the vault to prevent your gold from
  // being stolen").
  DEATH_GOLD_FRACTION: 0.10, // revised (user-directed)
  DEATH_MISHAP_CHANCE: 0.12, // revised (user-directed); on a hit, 50/50 between Haunting and item-loss
  // Haunting cure fee at the Spirit Shrine (invented rate, mirrors innFee's base+per-level shape).
  HAUNTING_CLEANSE_FEE_BASE: 25, // invented (user-directed)
  HAUNTING_CLEANSE_FEE_PER_LEVEL: 5, // invented (user-directed)
  HAUNTING_HEAL_MULT: 0.5, // invented (user-directed): magical/consumable healing halved while Haunted

  // ---------------- Feature C: Weapon techniques + Defend ----------------
  DEFEND_ENERGY_COST: 2, // invented (user-directed)
  DEFEND_DAMAGE_MULT: 0.5, // invented (user-directed): halves the next monster hit, applied after mitigation

  // ==================== v1.2 Phase 1: use-based skills + fidelity fixes ====================
  // Grounding: skills are archived as "the level at which your Character performs a certain
  // action" (reference/manual/Skills.md) and improve by use — SPEC-V1.2.md Phase 1. All numbers
  // below are invented (user-directed): use-based skill system, unless individually tagged.

  // 1. Weapon skill -> damage (Character.getDamage). Applies to whichever weapon skill governs
  // the weapon actually swung (main-hand or, via getOffhandDamage, the offhand weapon) — a Rod
  // only benefits when meleed with, since spell damage scales off Intelligence, not this term.
  WEAPON_SKILL_DAMAGE_PER_LEVEL: 0.015, // invented (user-directed): use-based skill system
  // retuned DOWN from the lead's starting cap 0.30 (balance-sim gate, docs/SPEC-V1.2.md Phase 1):
  // combined with ARMOR_SKILL_ARMOR_CAP at a maxed skill investment, 0.30/0.40 turned an exact
  // 5-levels-down fight (certain death via Fear at skill=0, 0% win in 250-300 real-RNG trials)
  // into a 15-54% win rate across three exact +5 level pairs — breaking the archived "5-levels-
  // down is still lethal" contract. 0.10 brings the same maxed-investment matchups back down to
  // ~1-4% (in line with the skill=0 noise floor) while still meaningfully improving at-level and
  // boss fights (see the Phase-1 balance-sim report).
  // [revised] v1.6 P1 (SPEC-V1.6-REBALANCE.md §6, PG-3/CB-3): re-tuned UP 0.10 -> 0.25, the lead's
  // P0 sim-gate LOCKED value — 90% of the archived skill range (2*lvl+1) bought zero benefit past
  // skill ~8 at the old cap (REVIEW-2026-07-16.md PG-3); P0 re-verified 5-levels-down is not
  // worsened by the raise. Deliberate exception to the ratchet principle (user-directed re-tune of
  // a shipped constant, CLAUDE.md cardinal rule 4 / LEAD-PLAYBOOK §0.3).
  WEAPON_SKILL_DAMAGE_CAP: 0.25,

  // 2. Armor skill -> per-piece armor/magicArmor (js/core/inventory.js equippedArmorTotal/
  // equippedMagicArmorTotal). Scoped to items whose governing skill IS an armor skill (Light/
  // Medium/Heavy Armor body/head/legs/feet pieces, Shields for the offhand shield) — a weapon's
  // own hybrid +Magic Armor stat is untouched by this term (that is a weapon, not "armor worn").
  ARMOR_SKILL_ARMOR_PER_LEVEL: 0.02, // invented (user-directed): use-based skill system
  // retuned DOWN from the lead's starting cap 0.40 — see WEAPON_SKILL_DAMAGE_CAP's comment above;
  // the same balance-sim gate found 0.15 restores 5-levels-down lethality when combined with the
  // retuned weapon cap.
  // [revised] v1.6 P1 (SPEC-V1.6-REBALANCE.md §6, PG-3/CB-3): re-tuned UP 0.15 -> 0.30 in lockstep
  // with WEAPON_SKILL_DAMAGE_CAP above — same PG-3 finding (armor-skill investment above ~skill 8
  // bought nothing), same P0 sim-gate re-verification that 5-levels-down is not worsened.
  // Deliberate exception to the ratchet principle (CLAUDE.md cardinal rule 4 / LEAD-PLAYBOOK §0.3).
  ARMOR_SKILL_ARMOR_CAP: 0.30,

  // 3. Dodge & Double Attack gain skill XP at the proc site (js/core/battle.js monsterAct's dodge
  // branch / attack()'s double-attack branch) — addSkillXp already enforces the 2*level+1 cap.
  DODGE_SKILL_XP_PER_PROC: 1, // invented (user-directed): use-based skill system
  DOUBLE_ATTACK_SKILL_XP_PER_PROC: 1, // invented (user-directed): use-based skill system

  // 4. Thievery -> bonus gold + a steal roll (one extra drop-table roll) + XP on every win
  // (js/core/battle.js onWin).
  THIEVERY_GOLD_PER_LEVEL: 0.01, // invented (user-directed): use-based skill system
  THIEVERY_GOLD_CAP: 0.25, // invented (user-directed): use-based skill system
  THIEVERY_STEAL_PER_LEVEL: 0.015, // invented (user-directed): use-based skill system
  THIEVERY_STEAL_CAP: 0.30, // invented (user-directed): use-based skill system

  // 5. Dual Wield -> offhand weapon. Basic Attack makes one extra offhand swing (js/core/
  // battle.js attack()) when both the weapon and offhand slots hold a weapon (not a shield);
  // the swing's damage is scaled by this multiplier (based on Dual Wield skill level) and rolls
  // the monster's dodge independently of the main-hand hit(s).
  DUAL_WIELD_OFFHAND_MULT_BASE: 0.40, // invented (user-directed): use-based skill system
  DUAL_WIELD_OFFHAND_MULT_PER_LEVEL: 0.02, // invented (user-directed): use-based skill system
  DUAL_WIELD_OFFHAND_MULT_CAP: 0.75, // invented (user-directed): use-based skill system

  // 6. Intelligence spell hit/miss (js/core/battle.js useTech). RULE is [archived]:
  // reference/manual/Recent_Updates.md, "Saturday, April 21st 2007 — Your intelligence stat now
  // decides whether your spell hits or misses yourself or an opponent." Applies to non-weapon
  // offensive techs (damage/drain); weapon techs instead roll the monster's dodge (like a basic
  // attack); healing/buff techs always land (parallels Fear's "spares healing" carve-out). The
  // NUMBERS below are [invented] (no formula survived).
  INT_SPELL_HIT_BASE: 0.75, // invented: RULE [archived] Recent_Updates.md 2007-04-21, number invented
  INT_SPELL_HIT_PER_INT: 0.01, // invented: RULE [archived] Recent_Updates.md 2007-04-21, number invented
  INT_SPELL_HIT_PER_MON_LEVEL: 0.01, // invented: RULE [archived] Recent_Updates.md 2007-04-21, number invented
  INT_SPELL_HIT_MIN: 0.40, // invented: RULE [archived] Recent_Updates.md 2007-04-21, number invented
  INT_SPELL_HIT_MAX: 0.98, // invented: RULE [archived] Recent_Updates.md 2007-04-21, number invented

  // 7. Non-elemental damage ignores defense (js/core/battle.js useTech's non-weapon branch):
  // mitigation = tech.grade ? monster.magicArmor : 0. RULE is [archived] — DESIGN.md §4 / a 2005
  // note ("non-elemental damage ignores defense"), previously contradicted by the Phase 3
  // stand-in that always subtracted magicArmor. No new constant: a behavior change to the
  // existing mitigation assignment.

  // 8. Curse status (battle-scoped debuff, parallel to Poison — not a persistent affliction like
  // Haunting): reduces the player's outgoing damage by 25% (attacks AND techs) for CURSE_DURATION turns;
  // cleared automatically at battle end (battle.playerStatuses is never persisted). Applied by a
  // monster's `curseChance` field (analogous to a tech's poisonChance), rolled on any successful
  // monster hit. Cleansable mid-battle by an Abjuration tech carrying `clearsStatus: true`
  // (js/data/techs.js tech_mend_wounds_2). NAME is [archived]: reference/manual/
  // Version_2.1_Changes.md ("Added new detrimental effects (Poison, Haunting, Curse)"); the
  // effect and numbers below are [invented].
  CURSE_DAMAGE_MULT: 0.75, // invented: NAME [archived] Version_2.1_Changes.md, number invented
  CURSE_DURATION: 4, // invented: NAME [archived] Version_2.1_Changes.md, number invented
  // Example per-monster curseChance (js/data/monsters.js kastengard_anima_wraith) — Phase 1 wires
  // the mechanic on one existing thematic undead/anima monster so it's testable; Phase 3 attaches
  // curseChance to further thematic monsters.
  CURSE_APPLY_CHANCE: 0.3, // invented: NAME [archived] Version_2.1_Changes.md, number invented

  // ==================== F1: balance-to-100 (docs/SPEC-FULL-LEVEL-ARC.md §9-F1) ====================
  // F1 authors NO content (monsters/items/areas) -- these are CONVENTION NOTES for F3 content
  // authors, proven out against a real-engine sim (scratchpad sim_f1_level100.js) using synthetic
  // representative gear/monsters, not new gameplay constants wired into any code path yet.
  //
  // 1. Weapon-tier extension (CLAUDE.md: "levelReq 1 / 5-15 / 25 / 35, damage ~= 3+2*levelReq").
  //    §4/§9-F1 asks for new bands every ~10 levels past 35: 45/55/65/75/85/95, damage ~=
  //    3+2*levelReq, same as every prior tier. THE SIM FOUND A PROBLEM with reading that formula
  //    literally all the way to band 95: total player power (weapon-bonus damage stacking on top
  //    of Strength-derived damage; per-piece armor stacking on top of Endurance-derived armor)
  //    grows roughly 2x faster than monster hp/damage's fixed +12/+2-per-level slope, because the
  //    gear term is ADDITIVE on top of an already-scaling stat term. Fear's fixed 10%/level penalty
  //    (archived, Fear.md -- not tunable) can only claw back a bounded PERCENTAGE of that; once the
  //    ABSOLUTE margin grows large enough, a 5-levels-down fight stops being lethal (measured: 0%
  //    win at band 35->45 but 99% win at band 95->105 with a literal linear read of the formula --
  //    silently breaking the archived "5-levels-down = certain death via Fear" contract by L100).
  //    FIX (sim-tuned): past band 35, F3 should gate new weapon/armor tiers' damage/armor values
  //    off a TAPERED effective levelReq — effectiveLevelReq = 35 + 0.7*(levelReq-35) for
  //    levelReq > 35 — rather than the literal levelReq. E.g. the band-95 weapon should carry
  //    damage ~= 3+2*(35+0.7*60) = 3+2*77 = ~157, not 3+2*95 = 193. Bands <=35 are UNCHANGED (real,
  //    shipped items keep the literal formula). 0.7 is the LEAST aggressive taper that still drove
  //    5-levels-down win% to 0% at every checkpoint 40/50/60/70/80/90/100 in the sim (400-trial
  //    runs); see the F1 sim report for the full sweep. Armor pieces taper the same way.
  //
  // 2. Boss premiums (CLAUDE.md: "bosses get flat hp/damage premiums and x3 xp", e.g.
  //    estari_ruin_warden's +120hp/+10dmg at L10, eidas_echo's +45dmg at L40 -- each hand-tuned per
  //    boss via its own sim check). For the F1 exit-gate sim's SYNTHETIC bosses (no real boss
  //    content exists past L40 yet), hp premium = +12*level (matches the "~12*level pattern" the
  //    existing bosses already use) and damage premium = round(1.5*level + 10) (sim-tuned so a
  //    boss is winnable 99-100% of the time by a same-level prepared player while costing 29-56% of
  //    their HP, scaling from ~29% at L40 to ~56% at L100 -- "winnable but costly", per the archived
  //    difficulty contract, CLAUDE.md). F3 should tune each REAL 41-100 boss individually the same
  //    way the 1-40 bosses were (this is a starting ballpark, not a hard rule).
  //    Boss cost retune (docs/SPEC-BOSS-COST-RETUNE.md §2.2, invented, user-directed): the
  //    premiums above are now the BASE each boss def multiplies. L40-L90 bosses: hp x1.25, damage
  //    x1.3 on top of base + premium; L18 x1.25/x1.1, L25 x1.5/x1.3, L32 x1.75/x1.3, L100
  //    x1.25/x1.1, L10 unchanged. Locked by a 300-trial sim so every lineage's cheapest class
  //    option spends >= 35% of its HP bar per boss win (finale >= 45%), docs/SPEC-BOSS-COST-BAND.md.
  //
  // No new runtime constants are added for either note above: F1 authors no content, so there is
  // nothing yet to wire a real BALANCE.* formula into. F3 should re-derive/re-cite these when real
  // 41-100 items/monsters are authored (and re-sim-check each boss individually, per CLAUDE.md).
  //
  // 3. ARMOR-STACK CORRECTION (post-launch re-sim finding, once bands A-F were actually authored):
  //    note 1 above says "Armor pieces taper the same way [as weapon damage]" -- true for a SINGLE
  //    piece, but a real geared character wears up to 5 armor slots (head/body/legs/feet/offhand)
  //    simultaneously, all stacking ADDITIVELY into one flat mitigation number (js/core/
  //    inventory.js equippedArmorTotal), while a monster's damage is a SINGLE linear term (3+2*lvl).
  //    A holistic re-sim with the REAL Band A-F items (scratchpad sim_realcontent_100.js) found
  //    that note 1's single-item taper, once multiplied by 5 slots, still overshoots a same-level
  //    monster's entire damage term by ~1.3-1.6x -- so even halved by Fear at 5-levels-down, the
  //    player's mitigated incoming damage rounds down to the 1-HP floor almost every hit, and the
  //    "5-levels-down = certain death" contract silently broke again (measured before this fix:
  //    100% win / ~99% HP left / 0 consumables at every checkpoint 50/70/90/100, on a full 5-slot
  //    matched set of the note-1 tapered values -- i.e. the note-1 taper alone is NOT sufficient
  //    once real full sets exist; it was only ever sim-validated against a single weapon-damage
  //    term, not N-slot armor stacking).
  //    FIX (sim-swept): ARMOR_STACK_DIVISOR = 2 -- every arc armor/magicArmor field with
  //    levelReq > 35 (js/data/items.js) is the note-1 tapered value further divided by 2 (rounded,
  //    floor 1), e.g. Band A's tapered body armor 43 -> 22; weapon damage is NOT divided. A LARGER
  //    divisor (3-10) drove the 5-levels-down win rate down much further in an isolated sim using a
  //    maximally-optimized 6-slot/max-tech/grade-II-consumable "prepared player" build -- but every
  //    divisor above 2 was sim-checked and rejected because it broke one of two OTHER, harder
  //    constraints discovered along the way:
  //      (a) the EXISTING, already-shipped hand-rolled boss-fight tests (tests/test_p3_battle.js
  //          Tests 32/35/38/41/44/47), which model a more modest "geared" warrior (weapon+body+
  //          shield only -- 2 armor slots, not 5 -- pure basic Attack, grade-I consumables): for
  //          THAT weaker/partial-gear build the divisor's ONLY lever is armor (no tech involved),
  //          and divisor >=3 crashed eidas_ascendant (the hardest, "amplified" final boss) as low as
  //          a 56-75%-and-falling win rate across repeated 60-trial runs (real, unseeded RNG) --
  //          too close to (and sometimes under) the suite's existing >=60% "not unwinnable" floor
  //          to be safe from flakiness. Divisor 2 keeps that same fixture at a comfortable, stable
  //          ~78-85% across repeated runs.
  //      (b) a LIGHT-armor/caster spot-check (Intelligence/Vitality/Endurance, Rods+Firebolt, Light
  //          Armor) added specifically to verify this fix doesn't unfairly cripple a non-tank build:
  //          a caster ALREADY carries less armor than the melee build, so pushing the companion tech
  //          tap (below) much past 0.55 dropped the caster's Band-A boss (majiku_warlord) win rate
  //          as low as 25-28% in the same re-sim -- an unintended, unacceptable caster regression,
  //          not a deliberate target of this fix.
  //    Divisor 2 is therefore the LARGEST value compatible with both constraints, not merely the
  //    value that best serves the fuller-gear 5-down check in isolation. NOTE: this means arc armor
  //    pieces can read as numerically "worse" than the levelReq<=35 tier immediately below them
  //    (e.g. Band A's corrected body armor 22 vs the levelReq-35 heavy_body_vault_bulwark's
  //    unchanged 37) -- an accepted, sim-forced trade-off, not an authoring error; levelReq<=35
  //    items are explicitly OUT OF SCOPE and were not touched.
  //    OFFENSE_TECH_TAPER = 0.55 (companion tap, js/data/techs.js): the re-sim also found the armor
  //    fix alone was not sufficient for a geared, tech-using player -- Cleave/Impale/Firebolt ranks
  //    6-9 (added in Bands C-F, powerMult up to 4.1x / power up to 152) let such a player kill a
  //    monster in ~2-4 actions REGARDLESS of the monster's own damage, so the fight ends before
  //    enough monster hits land for Fear-reduced armor to matter -- compressed fights, not just
  //    over-mitigation, were silently defeating the contract too. Ranks 6-9 of those three chains
  //    only (Mend Wounds heal power was deliberately left untouched -- nerfing it in the sweep made
  //    bosses swing from "winnable" to "coin-flip" at Lv100 without meaningfully helping 5-down,
  //    since abundant energy-restore crystals mean Mend Wounds is rarely the bottleneck) have their
  //    powerMult/power multiplied by 0.55, sim-picked as the largest tap that still kept the caster
  //    Band-A boss spot-check comfortably above ~85% (see constraint (b) above); the pre-existing
  //    hand-rolled boss tests are unaffected by this lever (they use plain Attack, never a tech).
  //    RESULT (sim-verified, scratchpad sim_realcontent_100.js, 300-trial runs, divisor 2 / tap 0.55):
  //    at-level stays 100% win / ~97-99% HP left at every checkpoint (comfortably clear of the
  //    >=85% floor); bosses stay 98.7-100% win (melee) / 89-100% win (caster) at a real cost of
  //    74-91% HP left -- Eidas Ascendant is close to the costliest melee boss encounter (99.7% win,
  //    75% HP left, ~10-15 rounds); 5-levels-down win% drops from 100% to 73-100% (melee, worse at
  //    low checkpoints, back to ~100% by L90-100) / 55-100% (caster, same pattern) -- a real,
  //    measurable improvement over the pre-fix 100%/99%/0-consumables baseline but NOT the literal
  //    "~0% win" ideal at every checkpoint. Two structural reasons this divisor/tap pairing cannot
  //    close that last gap without breaking constraint (a) or (b) above: a sustain ceiling (Mend
  //    Wounds heal + an abundant graded-consumable stockpile, both intentionally part of a "prepared
  //    player" loadout and both out of this fix's scope) lets a well-supplied player grind out a long
  //    fight almost indefinitely rather than dying outright; and a caster's Intelligence-scaled
  //    Firebolt/armor-skill math resists this correction more at L100 than at L50 (its L100
  //    5-levels-down check stayed ~100% win at every divisor/tap combo tried). Flagged for F3/a
  //    future balance pass (a per-band or per-boss ARMOR_STACK_DIVISOR, or updating the existing
  //    hand-rolled boss-test fixtures to a fuller gear loadout so a larger divisor becomes safe)
  //    rather than solved here by further nerfing consumables, Mend Wounds, or monster stats (all
  //    out of this fix's scope).

  // ==================== v1.4 P1: G5 quest pacing (docs/SPEC-V1.4-GAMEPLAY.md §2) ====================
  MAX_ACTIVE_QUESTS: 4, // [revised] user-directed pacing override (docs/SPEC-V1.4-GAMEPLAY.md §2, 2026-07-11: 3; 2026-12-31: 4, more quests to choose from); the original documents no cap

  // ==================== v1.4 P2: G1 Advantage Points + the AA exchange (docs/SPEC-V1.4-GAMEPLAY.md §3) ====================
  // [archived] kills-as-currency (reference/forum/t-827.md "you can now spend kills to get
  // items"); the earn CURVE below is [invented] (no rate survived), locked by the P0 sim
  // (docs/SPEC-V1.4-GAMEPLAY.md P0 RESULTS item 5): 1 AP at L1-19, rising by 1 every 20 levels up
  // to 6 AP at L100. Awarded on every battle victory, including wins past the XP/loot cutoff ("a kill is a
  // kill" — js/core/battle.js onWin places this ahead of the cutoff early-return, same placement
  // precedent as recordKill/the Legendary-class check above it); never on flee or loss.
  AP_PER_WIN: function (monsterLevel) { return 1 + Math.floor(monsterLevel / 20); },
  // Champion/boss AP premiums reuse the EXACT existing reward-multiplier pattern (same P0 sim
  // line): CHAMPION_REWARD_MULT already doubles xp/gold for a champion kill (js/core/battle.js
  // onWin championMult), and CLAUDE.md documents the archived boss premium as "bosses get flat
  // hp/damage premiums and x3 xp" — AP mirrors both exactly (x2 champion, x3 boss) rather than
  // inventing a third curve.
  AP_CHAMPION_MULT: 2, // invented, matches CHAMPION_REWARD_MULT
  AP_BOSS_MULT: 3, // invented, matches the archived boss xp x3 premium

  // ==================== v1.4 P3: G2 Champion affixes + boss scripts (docs/SPEC-V1.4-GAMEPLAY.md §4) ====================
  // Champion affixes: intent [archived] ("strategic boss battles ... scripted abilities, summons,
  // status effects, item usage" + the "Champion Bosses" forum-thread title, homepage_2006.md);
  // the five affixes and every number below are [invented] within that intent, LOCKED by the P0
  // sim (docs/SPEC-V1.4-GAMEPLAY.md P0 RESULTS item 2). Rolled ONCE, uniformly, through the single
  // rng() stub surface, only when options.champion (js/core/battle.js start()) — never a second
  // roll, never on a non-champion fight or a boss/Lair fight (champion and boss are mutually
  // exclusive encounter types in this game).
  CHAMPION_AFFIXES: ['vampiric', 'frenzied', 'warded', 'venomous', 'hoarder'],
  AFFIX_VAMPIRIC_LEECH: 0.25, // invented, LOCKED P0 RESULTS item 2: monster heals 25% of the damage it just dealt (post-mitigation), capped at its own hpMax
  AFFIX_FRENZIED_RATE: 0.05, // invented, LOCKED P0 RESULTS item 2: +5% monster damage per monster action taken so far this battle
  AFFIX_FRENZIED_CAP: 0.40, // invented, LOCKED P0 RESULTS item 2: escalation capped at +40% — the UNCAPPED +5%/action design broke the >=85% win floor at L90/100 (62-64% win over 16-round fights); WITH the cap it holds 93.7-100% at every checkpoint
  AFFIX_VENOMOUS_CHANCE: 0.35, // invented, LOCKED P0 RESULTS item 2: 35% chance per successful monster BASIC attack (not techs) to poison the player, only while the player is not already poisoned
  AFFIX_HOARDER_DROP_MULT: 3, // invented, LOCKED P0 RESULTS item 2: replaces CHAMPION_REWARD_MULT (x2) on drop-CHANCE rolls only — xp/gold/AP premiums (and CHAMPION_REWARD_MULT itself) are untouched

  // ==================== v1.4 P4: G3 Limit Breaks (docs/SPEC-V1.4-GAMEPLAY.md §5) ====================
  // Names [archived] reference/forum/t-796.md (Rage, Dragon Kick, Hurricane Blow — MP-gated
  // specials in the 2005 engine, "Warriors replace MP with Fury?"); numbers [invented], LOCKED by
  // the P0 sim (docs/SPEC-V1.4-GAMEPLAY.md P0 RESULTS item 3: "Limit break locked at x2.0 of the
  // player's average basic hit... x2.5 reached 85% — too strong for a repeatable button"). A
  // Limit Break unlocks once the character's cross-battle Fury kill-streak (c.fury, unchanged
  // mechanic) reaches this floor, and consuming it spends the WHOLE streak (js/core/battle.js
  // limitBreak()) — energy cost is 0 (the streak IS the cost).
  LB_DAMAGE_MULT: 2.0, // invented, LOCKED P0 RESULTS item 3
  LB_FURY_MIN: 5, // invented, LOCKED P0 RESULTS item 3

  // Flavor riders (docs/SPEC-V1.4-GAMEPLAY.md §5: "deliberately TINY... they were not sim-gated —
  // keep them cosmetic-scale"). Not part of the P0 sim's locked damage number above; small enough
  // that removing them would not change the P0 win/loss numbers.
  LB_RAGE_ARMOR_BONUS: 3, // invented: Rage grants the player flat +3 Armor for LB_RAGE_ARMOR_DURATION turns
  LB_RAGE_ARMOR_DURATION: 3, // invented
  // "2" is expressed in the same percentage-point convention as every other dodge constant in this
  // file (e.g. DODGE_BASE 0.02 = a flat 2%) — Dragon Kick knocks 2 percentage points off the
  // monster's dodge chance for the rest of the battle, floored at 0 (js/core/battle.js
  // monsterDodgeChance's monster.dodgeDebuff term).
  LB_DRAGON_KICK_DODGE_DEBUFF: 0.02, // invented

  // ==================== v1.4 P4: G4 Foraging (docs/SPEC-V1.4-GAMEPLAY.md §5) ====================
  // [archived] concept, reference/forum/t-449.md ("Luck determines what kind of items you can
  // Forage for"); [revised] keying — the remake has no Luck stat, so availability instead follows
  // the area's own forage table (js/data/areas.js `forage: [itemIds]`), hunting-areas-only, same as
  // Game.World.camp(). Numbers [invented].
  FORAGE_SECOND_ITEM: 0.30, // invented: chance of a SECOND item

  BUILD_UP_MAX: 3, // invented (docs/SPEC-CRUSHING-BLOW.md): most normal attacks that count for Crushing Blow

  // ==================== v1.5 P1: Monster telegraph core + Interrupt (docs/SPEC-V1.5-MONSTER-AI.md §2, §2a) ====================
  // Intent [archived]: reference/site/homepage_2006.md (Hero 6.5 plan) "Revamped Monster AI:
  // Scripted abilities ... status effects, item usage; Intelligent reactions based on hero
  // actions ... Strategic boss battles." The telegraph wind-up/release mechanic and the
  // Interrupt/stagger answer are [invented] within that intent. Numbers LOCKED by the P0 sim
  // (docs/SPEC-V1.5-MONSTER-AI.md §6 "P0 RESULTS — LOCKED"): a uniform-monster-damage-multiplier
  // sweep (trusted warrior fixture vs at-level regular, 250 trials/cell) found L100 the binding
  // cell — a NON-reacting player held 98-99.6% win up to the avgDPS +20% budget (D=1.2); +30%
  // (D=1.5) collapsed to a ragged 49.6% and was rejected. V1's real-burst re-sim requirement is
  // tracked in the spec, not re-run here (P1 ships the LOCKED provisional numbers).
  AFFIX_CHARGED_MULT: 2.0, // invented, LOCKED v1.5 P0: a charged telegraph hit = 2x a normal hit (~40-50% of an L100 player's HP after mitigation — a real threat, not a one-shot)
  TELEGRAPH_CHARGE_CHANCE: 0.15, // invented, LOCKED v1.5 P0: per eligible telegraph-monster turn; avg DPS +15% (L100 ~99% win for a non-reacting player, comfortable margin under the +20% sim budget)
  INTERRUPT_THRESHOLD_HP_FRAC: 0.15, // invented, LOCKED v1.5 P0 (provisional per spec §10 M6 — a flat fraction, not yet level-scaled): a player hit >= 15% of the monster's OWN max HP cancels its charge; a Limit Break always cancels regardless of its damage

  // ==================== v1.5 P2: caster + enrage archetypes (docs/SPEC-V1.5-MONSTER-AI.md §3) ====================
  // Provisional [invented] — the lead runs a P2 acceptance re-sim + the P3 full-grid re-sim
  // validates the final numbers (spec §3 table + §6). Both archetypes reuse the P0-simmed
  // telegraph/charged-hit math verbatim (windup chance / AFFIX_CHARGED_MULT); neither adds a new
  // damage term.
  CASTER_TECH_CHANCE: 0.75, // invented (v1.5 P2): caster-behavior monsters' tech inclination (vs the default 0.5); reuses the existing, already-balanced monster-tech path
  ENRAGE_HP_FRAC: 0.30, // invented (v1.5 P2): an enrage-behavior monster is "enraged" below this fraction of its max HP
  ENRAGE_CHARGE_MULT: 1.5, // invented (v1.5 P2, RETUNED by the P2 acceptance re-sim): while enraged, wind-up chance x1.5 (0.15 -> 0.225). The initial 2.0 (->0.30) blew past the P0 +20% avg-DPS budget and dropped the L99 enrage cell to 80% win (contract floor 85%); 1.5 restores it while keeping a real death-throes threat. Ratchet: tune the new mechanic to the shipped contract (LEAD-PLAYBOOK §0.3)

  // ==================== v1.5 P3: guardian + reactive archetypes (docs/SPEC-V1.5-MONSTER-AI.md §3) ====================
  // guardian is the mirror of the player's own Defend (a self-mitigation term, not a damage term) --
  // gated by the P3 sim (`/balance-sim`, N=350, docs/SPEC-V1.5-MONSTER-AI.md §6 "P3 guardian
  // sim-gate"): modelled as monster effective-HP x 1/(1-chance*reduction) (the over-armoring/
  // energy-stall lens used by the v1.2 armor-cap incidents). Even a generous effHP x1.40 envelope
  // held 100% win / 0 stall at L40 and L100 (fights only stretch ~9->13 rounds against a ~120-action
  // energy budget). LOCKED at effHP x1.18 (P_g*R=0.15) for a comfortable margin under that envelope.
  GUARDIAN_CHANCE: 0.30, // invented, LOCKED v1.5 P3 sim-gate: per-turn chance a guardian monster guards instead of acting
  GUARDIAN_REDUCTION: 0.50, // invented, LOCKED v1.5 P3 sim-gate: a guard reduces the damage of the player's NEXT action (attack/useTech/limitBreak) against this monster by this fraction
  // reactive re-times the EXISTING telegraph (§2) based on the player's Defend -- it adds no new
  // damage or HP term of its own (the charge it eventually releases is the same AFFIX_CHARGED_MULT
  // hit telegraph/caster/enrage already use), so per the P3 sim-gate it needs no numeric gate; its
  // only free parameter is how many times a single charge may be held off, bounded here so a player
  // cannot Defend-stall a charge forever ("the player can't stall forever" -- spec §3 table).
  REACTIVE_MAX_CHARGE_DELAYS: 1, // invented (v1.5 P3): a reactive monster may hold a pending charge past a player Defend at most this many times before releasing regardless
  RELENTLESS_CHARGED_MULT: 1.5, // invented (docs/SPEC-BOSS-CHARGED-ATTACKS.md §2, sim §3.2): charged blow of a 'relentless' boss, x its basic attack; the boss also keeps its turn while winding up

  // ==================== v1.6 P1: Combat & Stats (docs/SPEC-V1.6-REBALANCE.md §3/§6, CB-1..CB-6) ====================
  // Playtest triage: docs/REVIEW-2026-07-16.md. All numbers LOCKED by the lead's P0 sim gate
  // (SPEC-V1.6-REBALANCE.md §6.1) — implemented verbatim here, not re-tuned.

  // CB-1: penetration floor. DEFENSIVE-ONLY (monster->player, js/core/battle.js monsterAct) — a
  // monster hit always deals >= round(raw*FLOOR) regardless of the player's Armor/Magic Armor,
  // applied BEFORE Defend halving. Deliberately one-directional: a symmetric player->monster floor
  // let under-levelled players guarantee-chunk high-armor monsters and blew open 5-levels-down in
  // the P0 sim (SPEC-V1.6-REBALANCE.md §6.1) — the playtest complaint (light armor floors monster
  // hits to 1) is entirely about the PLAYER taking too little, so only that direction is floored.
  // [invented], LOCKED P0.
  DAMAGE_PENETRATION_FLOOR: 0.30,

  // CB-1: Endurance/Intelligence no longer feed Armor/Magic Armor 1:1 — [revised] (overrides the
  // shipped 1:1 ratio, character.js getArmor/getMagicArmor). RECONCILED from the P0-provisional 0.5
  // to 0.9 by the P1 review re-sim (scratchpad sim_v16_reconcile.js): the shipped lair-boss damage
  // was tuned against the OLD 1:1 armor, so 0.5 crashed the modest 2-armor-slot boss fixture from
  // ~85% win to 46%/31% (L50/L100), breaking the >=60% "winnable" contract (test_p3_battle.js Tests
  // 32-47) — a ratchet violation (LEAD-PLAYBOOK §0.3: don't re-tune shipped bosses to fit a new
  // constant). 0.9 keeps those bosses at ~78%/73% (safe 30-trial margin) while still trimming
  // over-defense; the penetration floor above is the real fix for "regulars floor to 1" (it barely
  // touches bosses, where the hit exceeds armor). A larger endurance nerf would require a separate
  // boss-damage retune pass. LOCKED by the P1 review re-sim.
  ENDURANCE_ARMOR_RATIO: 0.9,
  INT_MAGIC_ARMOR_RATIO: 0.9,

  // CB-2: magic-school skill level -> +% offensive (damage/drain) tech power, parallel to
  // WEAPON_SKILL_DAMAGE_PER_LEVEL/_CAP above (js/core/battle.js techEffectivePower). [invented],
  // LOCKED P0 — kept modest (0.15 cap, not the provisional 0.25 in SPEC §3) because a larger cap
  // pushed the top-level 5-down caster cell too far (SPEC-V1.6-REBALANCE.md §6.1/§6.3).
  MAGIC_SKILL_DAMAGE_PER_LEVEL: 0.015,
  MAGIC_SKILL_DAMAGE_CAP: 0.15,

  // CB-4: Rod caster identity (js/core/battle.js techEffectivePower/useTech). While a Rod is the
  // equipped weapon: offensive-tech base power x(1+ROD_SPELL_MULT), and offensive-tech Energy cost
  // x(1-ROD_TECH_ENERGY_DISCOUNT) — the discount is the lever that makes casting energy-competitive
  // with a basic attack (SPEC-V1.6-REBALANCE.md §6.1: "0.5 reopened mid 5-down, 0.3 keeps it
  // lethal"). Paired with the Rod `damage` halving (js/data/items.js) so a Rod's own melee swing no
  // longer out-damages casting with it (CB-3/CB-4). [invented], LOCKED P0.
  ROD_SPELL_MULT: 0.15,
  ROD_TECH_ENERGY_DISCOUNT: 0.3,

  // CB-2: Intelligence speeds skill-XP gain for magic-school skills AND Rods (js/core/battle.js
  // onWin's skill-XP award block) — granted amount x(1+INT*rate). [archived]
  // reference/manual/Intelligence.md: "Increases the Experience gained in ... Rods, Evocation,
  // Conjuration, Alteration, Absorption, Abjuration" — previously unimplemented. Rate [invented]
  // (no formula survived), LOCKED P0. Weapon (Swords/Polearms/Knives/Hand to Hand) and armor
  // skill-XP are unaffected.
  INT_SKILL_XP_PER_POINT: 0.01,

  // CB-6: carry capacity (js/core/inventory.js carryCapacity) — was a bare strength*10 with no
  // base term, punishing any non-STR build (a Dex/Int caster at STR 5 capped at 50 weight).
  // [invented], LOCKED calc (SPEC-V1.6-REBALANCE.md §6.1). capacity = BASE + STR*PER_STR.
  CARRY_CAPACITY_BASE: 50,
  CARRY_CAPACITY_PER_STR: 6,

  // ==================== v1.6 P2: Progression (docs/SPEC-V1.6-REBALANCE.md §3/§6.2, PG-1..PG-4) ====================
  // Playtest triage: docs/REVIEW-2026-07-16.md. All numbers LOCKED by the lead's P0 progression
  // calc (SPEC-V1.6-REBALANCE.md §6.2) — implemented verbatim here, not re-tuned.

  // PG-1: caps the previously-uncapped Fury XP bonus (js/core/battle.js onWin: furyBonus = 1 +
  // min(fury*FURY_XP_PER_TICK, FURY_XP_CAP)). A long Fury streak could inflate combat+skill XP
  // without bound; precedent for capping an escalating Fury-adjacent bonus: AFFIX_FRENZIED_CAP
  // (+40%) above. [revised], LOCKED calc.
  FURY_XP_CAP: 0.25,

  // PG-3: skill-XP granted per qualifying use now scales with the DEFEATED MONSTER's level instead
  // of a flat rate (js/core/battle.js onWin's skill-XP award block) — the old flat 8/win left a
  // mained skill needing ~3,200 wins to reach skill 50, and 90% of the archived skill range
  // (2*level+1) paid zero combat benefit past the old weapon/armor caps (REVIEW-2026-07-16.md
  // PG-3; those caps were already raised in P1 above). base = round(monsterLevel *
  // SKILL_XP_PER_MON_LEVEL), still floored at SKILL_XP_MIN_PER_USE and still subject to the
  // archived >5-level decline (Recent_Updates.md 2007-04-21) and the Fury bonus above. [revised],
  // LOCKED calc.
  SKILL_XP_PER_MON_LEVEL: 0.6,

  // PG-2: class-XP award (js/core/classes.js addClassXp) — scaled down from the archived full/half
  // combat-XP amounts so a class spans a meaningful slice of its tier band instead of unlocking in
  // a handful of kills (the shipped curve let a tier-3 class fully unlock in ~2-3 kills —
  // REVIEW-2026-07-16.md PG-2). Paired with the steepened classXpForLevel curve. [revised], LOCKED calc.
  // [revised] v1.11 (docs/SPEC-CLASS-LINEAGE.md R8/D2): the old CLASS_XP_FRACTION_PRIMARY (0.5,
  // value kept) is renamed CLASS_XP_POOL_FRACTION and becomes ONE shared pool per battle,
  // floor(battleXp x 0.5), split evenly over the active classes not yet maxed;
  // CLASS_XP_FRACTION_SECONDARY (0.25) is retired along with the Secondary slot.
  CLASS_XP_POOL_FRACTION: 0.5,

  // ==================== v1.6 P3: Economy & Items (docs/SPEC-V1.6-REBALANCE.md §3/§6, EI-1..EI-7) ====================
  // Playtest triage: docs/REVIEW-2026-07-16.md.

  // EI-5: floors the EFFECTIVE Anima Shard chance in js/core/battle.js onWin's shard roll
  // (`Math.max(BALANCE.SHARD_CHANCE_FLOOR, monster.shardChance)`) rather than editing shardChance
  // on ~100 monster entries -- early monsters were as low as 0.02-0.12 (REVIEW-2026-07-16.md EI-5),
  // leaving shards a mostly-endgame drop. Champions still auto-grant 1 shard, unchanged; monsters
  // already at/above the floor are completely unaffected. [invented].
  SHARD_CHANCE_FLOOR: 0.10,

  // EI-1: curb the too-fast gold economy (REVIEW-2026-07-16.md EI-1: "get money fast enough to buy
  // all the best equipment you find"). [revised] shipped-constant re-tune (CLAUDE.md cardinal rule
  // 4 / LEAD-PLAYBOOK §0.3 deliberate exception, per SPEC-V1.6-REBALANCE.md §0). SHOP_SELL_RATE
  // itself is re-tuned IN PLACE above (Phase 1 baseline comment there now records 0.5->0.35); paired
  // with the L41+ monster gold slope trim (js/data/monsters.js, x0.75) and the top-tier
  // (levelReq>=45) shop equipment value x1.5 (js/data/items.js `value` fields) -- see SPEC §3 EI-1 row.

  // EI-6: camp/tent ladder (js/data/items.js tent_* items) -- levelReq/tentQuality/value LOCKED by
  // the lead's P0 sim gate (SPEC-V1.6-REBALANCE.md §6.2): 1/0.20/10, 10/0.35/120, 25/0.45/500,
  // 45/0.55/1500, 65/0.65/4000, 85/0.75/9000. Re-stats the 3 shipped tents to the first three rungs
  // (same ids) and adds 3 new tents for the 45/65/85 rungs (js/data/items.js; sold in appropriately
  // levelled town shops, js/data/areas.js). Camp-heal code (js/core/world.js) is UNCHANGED -- it
  // already reads best `tentQuality` generically. [invented]/[revised] (REVIEW-2026-07-16.md EI-6):
  // makes the top (0.75) heal a late-game gold sink instead of an L10 buy. No shared formula here --
  // each rung is a distinct item in js/data/items.js, same convention as every other equipment tier.

  // ==================== v1.9: Companion System (docs/SPEC-COMPANION-SYSTEM.md §2/§3) ====================
  // [revised] D0 (spec §5, APPROVED 2026-07-22): a companion is now a genuine second combatant,
  // deliberately overriding the archived "no summons in battle -- it's just 1v1" guardrail
  // (reference/forum/t-449.md, Nerevar, 2004-11-26) that the shipped Conjurer/monster-AI/champion-
  // affix code previously treated as absolute (docs/DESIGN.md §3/§4, docs/SPEC-TIER3-EXPANSION.md
  // §3a, docs/SPEC-V1.5-MONSTER-AI.md §11 -- all three updated to cite this override). Per-kind
  // HP/armor/power coefficients live as DATA in js/data/companions.js (the extension point for
  // future pets/mounts, D1); only the class-agnostic global levers below live here.

  // D1/§2.1: exactly one companion slot on the character (`character.companion = null |
  // {kindId, hp}`) -- casting a different Bind tech (js/data/techs.js summonKind) REPLACES the
  // active companion outright (D2: discard + new-at-full-HP, js/core/companion.js summon()). This
  // constant documents that "one active at a time" rule; it is enforced structurally (a single
  // object field, never an array/roster), not by a runtime count check against this number.
  COMPANION_MAX_ACTIVE: 1,

  // §2.3: Taunt duration generated by a companion's own BASIC action (the Earth Golem's Stone
  // Fist) -- while active, a monster's plain basic attack (not a tech with an explicit `target`)
  // redirects onto the companion instead of the player (js/core/battle.js monsterAct). [invented],
  // [sim-gated] (spec §3 S5: "taunt cannot perma-lock a boss into a stone wall").
  COMPANION_TAUNT_TURNS_BASIC: 2,

  // §2.4: Bulwark (tech_cmd_bulwark, Earth's command tech) REFRESHES the Golem's Taunt to this
  // longer duration on cast, on top of its own Armor buff -- js/core/battle.js useTech's buff
  // branch. [invented], [sim-gated].
  COMPANION_TAUNT_TURNS_BULWARK: 3,

  // docs/SPEC-COMPANION-BOSS-COST.md (user-directed 2026-10-28): every bit of companion damage —
  // the basic attacks, Water's chip, Fire's Burn and the Conflagration command — is multiplied by
  // this (js/core/companion.js dealDamageToMonster + Burn; js/core/battle.js useTech for
  // `requiresCompanion` damage techs). [invented][sim-gated]: with the old 1.0 the Conjurer's
  // Fire/Wind pacts spent under the boss cost floor at the T3 bosses.
  COMPANION_DAMAGE_MULT: 0.85,

  // docs/SPEC-COMPANION-BOSS-COST.md (user-directed 2026-10-28): a taunted monster basic attack is
  // SPLIT — the companion takes this share, the player takes the rest through the normal hit path
  // (dodge, armor, Bracing) — instead of landing wholly on the companion (js/core/battle.js
  // monsterAct). [invented][sim-gated]: a full redirect made T3 bosses cost an Earth Conjurer
  // 32–35% HP, under the 35% / 45% floor.
  COMPANION_TAUNT_SHARE: 0.5,

  // §2.2: duration of the Fire Salamander's Burn DoT (Ember Lash's rider, refreshed not stacked --
  // js/core/companion.js act()); also the duration any future Burn source should use, so every
  // Burn in the game shares one lever. [invented], [sim-gated] (spec §3 S3: "no one-shot; DoT +
  // detonate must not exceed a Magus burst of equal investment").
  // [invented][sim-gated] ratchet — LOCKED by the lead's companion sim (2026-07-22, docs/
  // SPEC-COMPANION-SYSTEM.md §3 sim gate S4). A companion is bound and driven by the player's own
  // Anima, so the same Fear that cripples the player at the archived 5-level cutoff
  // (reference/manual/Fear.md; DESIGN.md §4 "5-down = certain death") overwhelms the companion
  // too: at//beyond this many levels BELOW the enemy the companion idles (js/core/companion.js
  // act()). WITHOUT this gate the Wind companion won 87% of +6 fights in sim, blowing straight
  // through the 5-down=certain-death contract; with it, every companion returns to ~0% there.
  COMPANION_FEAR_SUPPRESS_LEVELS: 5,

  // invented, docs/SPEC-COMPANION-TARGET-SPECIALS.md §2.2 (sim-locked §4.3): a BOSS's backlash tech
  // (Banish Conduit) that lands on a bound companion also costs the summoner this share of max HP,
  // unmitigated. Flat (not a share of the companion's damage) so every pact pays the same.
  COMPANION_BACKLASH_BOSS_FRAC: 0.30,

  BURN_TURNS: 2,

  // ---------------- v1.13: per-town Academy curricula ----------------
  // [invented] (user-directed 2026-07-26: "skills/techs should also be separated over the
  // different towns -- e.g. Starspark 3 is quite late, and does not need to be learnable in the
  // starting city"). The archived model gives the two gates we already implement -- reach a skill
  // level, then "visit a 'trainer' to learn the next spell in the chain" (site/homepage_2007.md)
  // -- and states that "MOST towns have an Academy from which you can learn techniques"
  // (manual/Techniques.md), but never records WHICH techs a given town taught. Splitting the
  // curriculum across towns is therefore invented in the original's spirit, and it restores the
  // stated intent of that news post: "we can easily change the levels at which spells can be
  // learned", i.e. rank availability is a progression lever, not a flat list.
  //
  // Each academy town teaches every tech whose `skillReq` is <= its cap. The caps are NOT new
  // numbers: each is the highest skillReq step that the shipped chain tables already place at or
  // below that town's own `minLevel` gate (js/data/areas.js), so the curriculum ladder is just the
  // existing skillReq ladder projected onto the existing town ladder. Nothing is re-tuned, and no
  // combat math is touched -- this gates WHERE a tech is bought, never what it does, so no
  // /balance-sim gate is owed (progression pacing only; see docs/DESIGN.md §5).
  //
  //   town (minLevel)          cap   9-rank chains    4-rank chains
  //   eldor (0)                  5   I                I
  //   jumak_village (6)         10   II               II
  //   saratus (14)              12   III              --
  //   kastengard (26)           25   IV               III
  //   kuraan (44)               45   V, VI            IV
  //   frosthold (65)            60   VII, VIII        --
  //   skyspire_landing (85)     70   IX               --
  //
  // An academy town MISSING from this table teaches everything (fail-open), so adding a town can
  // never silently strand a tech; tests/test_academy.js asserts every academy town is listed AND
  // that every academy-learnable tech is taught somewhere.
  ACADEMY_SKILLREQ_CAP: {
    eldor: 5,
    jumak_village: 10,
    saratus: 12,
    kastengard_vanguard_camp: 25,
    kuraan_reclamation_camp: 45,
    frosthold_waystation: 60,
    skyspire_landing: 70
  },

  // ==================== Secondary Stats (docs/SPEC-SECONDARY-STATS.md) ====================
  // One aggregator, Game.Character.getSecondaryStat (§2.1): BASE + gear bonuses + class
  // bonusEffects + shrine buffs, clamped to CAP (spellPower uncapped). All constants below are
  // [invented], sim-gated and LOCKED by the lead's P0 sim (docs/SPEC-SECONDARY-STATS.md §3.1,
  // 2026-10-21) incl. the D8 Fear rule.

  // Critical Strike Chance/Damage (§2.2): no crit mechanic survived the archive; D1 locked a 5%
  // base chance at x1.5 damage. Resolves on the SAME three-way roll as the existing glancing
  // blow (U3) — glancing / crit / normal — never a second rng() call.
  CRIT_BASE_CHANCE: 0.05, // invented (docs/SPEC-SECONDARY-STATS.md §2.1/D1, LOCKED by the P0 sim §3.1)
  CRIT_CHANCE_CAP: 0.50, // invented (docs/SPEC-SECONDARY-STATS.md §2.1, LOCKED by the P0 sim §3.1)
  CRIT_BASE_DAMAGE: 0.50, // invented (docs/SPEC-SECONDARY-STATS.md §2.1/D1, LOCKED by the P0 sim §3.1)
  CRIT_DAMAGE_CAP: 2.00, // invented (docs/SPEC-SECONDARY-STATS.md §2.1, LOCKED by the P0 sim §3.1)

  // Accuracy (§2.3): flat reduction of monsterDodgeChance on player weapon actions (basic attacks,
  // offhand swing, weapon techs). Not spells (Int hit check unchanged, D2). Cap matches
  // MONSTER_DODGE_CAP, since Accuracy above that does nothing.
  ACCURACY_CAP: 0.15, // invented (docs/SPEC-SECONDARY-STATS.md §2.3, LOCKED by the P0 sim §3.1)

  // Armor Penetration (§2.4): stacks additively with a weapon tech's own armorPierce field,
  // capped in total. Never touches Magic Armor.
  ARMOR_PEN_CAP: 0.30, // invented (docs/SPEC-SECONDARY-STATS.md §2.1/§2.4, LOCKED by the P0 sim §3.1)
  ARMOR_PEN_TOTAL_CAP: 0.75, // invented (docs/SPEC-SECONDARY-STATS.md §2.4, LOCKED by the P0 sim §3.1)

  // Block Chance (§2.5): gives the archived Shields skill (reference/manual/Shields.md) a role
  // besides Armor. Requires a Shields-skill offhand item; scales with the Shields skill level on
  // top of the aggregated `block` stat. On a block, final damage is halved (floor 1), after
  // mitigation/DAMAGE_PENETRATION_FLOOR and before Defend halving. Grants Shields skill XP per
  // proc, same use-based pattern as DODGE_SKILL_XP_PER_PROC.
  BLOCK_CAP: 0.35, // invented (docs/SPEC-SECONDARY-STATS.md §2.1/§2.5, LOCKED by the P0 sim §3.1)
  BLOCK_PER_SKILL_LEVEL: 0.0015, // invented (docs/SPEC-SECONDARY-STATS.md §2.5, LOCKED by the P0 sim §3.1)
  BLOCK_REDUCTION: 0.5, // invented (docs/SPEC-SECONDARY-STATS.md §2.5, LOCKED by the P0 sim §3.1)
  BLOCK_SKILL_XP_PER_PROC: 1, // invented (docs/SPEC-SECONDARY-STATS.md §2.5, LOCKED by the P0 sim §3.1)

  // Luck (§2.7): archived as a 2004-era concept (reference/forum/t-449.md, Nerevar, 11-26-2004 —
  // "what kind of items you can Forage for and how much experience you get from battles");
  // mechanics below are [invented] within that archived intent.
  LUCK_CAP: 50, // invented (docs/SPEC-SECONDARY-STATS.md §2.1/§2.7, LOCKED by the P0 sim §3.1)
  LUCK_FORAGE_PICK_PER_POINT: 0.01, // invented (docs/SPEC-SECONDARY-STATS.md §2.7, LOCKED by the P0 sim §3.1)
  LUCK_XP_PER_POINT: 0.002, // invented (docs/SPEC-SECONDARY-STATS.md §2.7, LOCKED by the P0 sim §3.1)

  // Fear interaction (D8, §2.1/§3.1): new secondary stats scale with fearMultiplier at 1-4 levels
  // below the enemy, same as every other archived stat (reference/manual/Fear.md — "lower your
  // stats by 10% for each level you are under an enemy's level"). At this many levels below they
  // are suppressed to 0 instead, matching the archived XP/loot cutoff of
  // 5 levels (BALANCE.XP_LOOT_CUTOFF_LEVELS, 8 since docs/SPEC-XP-RANGE.md). The RULE (Fear scales stats) is [archived]; the "suppress entirely at
  // 5+" threshold is [invented] (D8) — the P0 sim found new stats ignoring Fear widened the
  // 5-levels-down win rate above shipped levels; full suppression at 5+ restored it exactly.
  SECONDARY_FEAR_SUPPRESS_LEVELS: 5,

  // invented (docs/SPEC-FEAR-OVERWHELM.md §1, sim §3.2): a monster this many levels above the hero
  // (or more) overwhelms them. Continues the 5-level threshold of the two *_FEAR_SUPPRESS_LEVELS.
  FEAR_OVERWHELM_LEVELS: 5,
  // [revised] (docs/SPEC-FIRST-LEVELS.md §2.1, sim §3): below this hero level, monsters less than
  // FEAR_OVERWHELM_LEVELS above the hero cause no Fear (exception to reference/manual/Fear.md).
  FEAR_START_LEVEL: 5,
  // invented (docs/SPEC-FEAR-OVERWHELM.md §1, sim §3.2): base power multiplier on every action of an
  // overwhelming monster (basic, tech, charged release).
  FEAR_OVERWHELM_DAMAGE_MULT: 2.0,

  // ==================== Endgame: the Colosseum (docs/SPEC-ENDGAME-LOOP.md) ====================
  // [archived] names only: Colosseum (reference/forum/f-84.md), Honor (reference/forum/f-87.md),
  // Relic (reference/manual/Classes.md). Their mechanics are lost, so every rule and number below
  // is [invented]. "E0" = locked by the sim gate in that spec's section 8.
  ARENA_MIN_LEVEL: 100, // invented, spec section 4 (D3)
  ARENA_ENTRY_QUEST: 'the_ascendants_fall', // invented, spec section 4 (D3)
  ASCENSION_STEP: 0.10, // invented, E0: monster HP and damage x (1 + this x (tier - 1))
  ARENA_CHAMPION_FIGHTS: 3, // invented, spec section 4: fights 1-3 are Champions from the pool below
  ARENA_CHAMPION_POOL: ['moon_anima_stalker', 'sanctum_ward_colossus', 'divine_race_exemplar', 'moon_anima_devourer'], // invented, spec section 4
  ARENA_BOSSES: ['society_anima_horror', 'eidas_ascendant'], // invented, spec section 4: fights 4 and 5
  ARENA_RECOVERY: 0.25, // invented, E0: share of max HP and Energy recovered between fights
  ARENA_SUPPLY_LIMIT: 12, // invented, E0: consumables one run may use
  ARENA_PATIENCE_ROUNDS: 20, // invented, E0: rounds of a fight before the crowd loses patience
  ARENA_IMPATIENCE_STEP: 0.10, // invented, E0: monster damage added per round after that
  ARENA_REBIND_COST_STEP: 350, // invented, user-directed rising cost, sim gate section 8.7: Energy added to a Bind per companion the run has already seen
  ARENA_REWARD_LEVEL: 100, // invented, spec section 4: AP, skill XP and class XP as if every opponent were this level
  HONOR_PER_CLEAR: 10, // invented, spec section 5: x tier
  HONOR_PER_FIGHT_LOST_RUN: 1, // invented, spec section 5: x tier, per fight won in a run that wasn't cleared
  RELIC_SHARDS_PER_CLEAR: 1, // invented, spec section 5: x tier
  TRIAL_LIMIT: 2, // invented, spec section 5.1: Trials on one run
  TRIAL_HONOR_BONUS: 0.5, // invented, spec section 5.1: extra Honor for a clear, per Trial
  HONOR_PER_BOUNTY: 5, // invented, spec section 5.2: x the Bounty's tier x its weight
  BOUNTY_SLOTS: 3, // invented, spec section 5.2: Bounties on the board at once
  // invented, spec section 7: Honor titles, lowest first. Never combat power.
  HONOR_RANKS: [
    { honor: 100, title: 'Contender' },
    { honor: 400, title: 'Gladiator of the Gate' },
    { honor: 1200, title: 'Champion of Averast' },
    { honor: 3000, title: 'Victor Eternal' }
  ],
  RELIC_SLOTS: 2, // invented, spec section 6 (D2)
  RELIC_MAX_RANK: 5, // invented, spec section 6
  RELIC_RANK_COST: function (rank) { return 5 * rank; }, // invented, spec section 6: Relic Shards for this rank (75 in all)

  // ==================== Eidolons (docs/SPEC-EIDOLONS.md) ====================
  EIDOLON_MIN_LEVEL: 10, // [invented] docs/SPEC-EIDOLONS.md section 3: signs count from this level
  // [invented] docs/SPEC-EIDOLONS.md section 4: one more slot at each level; the maximum of four
  // active Eidolons is [archived: reference/manual/Version_3.0.md]
  EIDOLON_SLOT_LEVELS: [10, 30, 50, 70],
  EIDOLON_SIGN_FORAGES: 5, // [invented] docs/SPEC-EIDOLONS.md section 3
  EIDOLON_SIGN_WINS: 10, // [invented] docs/SPEC-EIDOLONS.md section 3
  EIDOLON_NAME_MAX: 16, // [invented] docs/SPEC-EIDOLONS.md section 4
  EIDOLON_DROP_CAP: 0.95, // [invented] docs/SPEC-EIDOLONS.md section 7: highest chance lootMore raises a drop to

  // ==================== Hunting trips (docs/SPEC-HUNTING-TRIPS.md) ====================
  // [revised] user-directed 2026-12-30: a trip replaces the archived Hunt command (New_Player_Guide.md "Hunting",
  // reference/forum/t-755.md) and the Forage and Lair buttons. The numbers are [invented] and simulated (section 10).
  // fight: shift of the area's chance of a fight; skillFight: which way TRIP_SKILL_FIGHT moves it further;
  // events: added to TRIP_EVENT_CHANCE; danger: how fast danger grows; skill: what the stance trains, with xpPerAreaLevel for each turn (at least 1).
  TRIP_STANCES: {
    stalk: { seconds: 3, fight: 0.15, skillFight: 1, events: 0, danger: 1, skill: 'Tracking', xpPerAreaLevel: 0.6 },
    balanced: { seconds: 4, fight: 0, skillFight: 0, events: 0, danger: 1, skill: null, xpPerAreaLevel: 0 },
    gather: { seconds: 5, fight: -0.15, skillFight: -1, events: 0, danger: 1, skill: 'Herb Lore', xpPerAreaLevel: 0.6 },
    // Sneak's -0.07 (between Balanced and Gather) and its 0.08 are [revised], user-directed 2027-01-01; the same at every Thievery level
    sneak: { seconds: 5, fight: -0.07, skillFight: 0, events: 0.08, danger: 0.5, skill: 'Thievery', xpPerAreaLevel: 0 }
  },
  TRIP_SKILL_FULL_LEVEL: { 'Tracking': 50, 'Herb Lore': 50, 'Thievery': 20 }, // [invented] section 3: Thievery's other effects are full at 20 to 25 too
  TRIP_SKILL_FIGHT: 0.15, // [invented] section 3: what a full skill adds to a stance's shift
  TRIP_SKILL_SIGN: 0.30, // [invented] section 3: Tracking, on TRIP_SIGN_CHANCE
  TRIP_SKILL_SECOND: 0.30, // [invented] section 3: Herb Lore, on FORAGE_SECOND_ITEM
  TRIP_SKILL_THIEVES: 0.5, // [invented] section 3: share of the remaining thieves a full Thievery avoids
  TRIP_SNEAK_THIEVES: 0.4, // [invented] section 3: share of thieves that see a sneaking hero
  TRIP_FIGHT_MIN: 0.15, // [invented] section 3
  TRIP_FIGHT_MAX: 0.95, // [invented] section 3; the 95% of reference/forum/t-755.md
  TRIP_RECOVER: 0.10, // [invented] section 2: share of HP and Energy walking restores each turn
  TRIP_REWARD_PER_TURN: 0.02, // [invented] section 2: gold and drop chance, not experience
  TRIP_REWARD_CAP: 0.40, // [invented] section 2
  TRIP_DANGER_PER_TURN: 0.01, // [invented] section 2: monster HP and damage
  TRIP_DANGER_CAP: 0.30, // [invented] section 2
  TRIP_EVENT_GAP: 2, // [invented] section 4: ordinary turns between special events
  TRIP_EVENT_CHANCE: 0.22, // [invented] docs/SPEC-TRIP-EXPANSION.md releases 1 to 3: after the gap; was 0.16, 0.18, 0.20
  TRIP_EVENT_WEIGHTS: { track: 55, thief: 25, touch: 40, clue: 30, trail: 40, road: 30, merchant: 12, legend: 30, place: 35 }, // [invented] section 4; trail to place: docs/SPEC-TRIP-EXPANSION.md
  TRIP_TRAIL_BY_TURN: 6, // [invented] docs/SPEC-TRIP-EXPANSION.md section 1: a wanted monster shows a sign by then
  TRIP_TRAIL_SIGNS: 2, // [invented] docs/SPEC-TRIP-EXPANSION.md section 1: the second sign is the hunting spot
  TRIP_TRAIL_SHARE: 0.75, // [invented] docs/SPEC-TRIP-EXPANSION.md section 1: fights at the spot that are with it
  TRIP_ROAD_BY_TURN: 10, // [invented] docs/SPEC-TRIP-EXPANSION.md section 2: an open road event comes by then
  TRIP_EVENTS_MIN_LEVEL: 5, // [invented] section 4: tracks and thieves; the level Fear starts
  TRIP_TRACK_SIGNS: 3, // [invented] section 5: the first sign and two more
  TRIP_SIGN_CHANCE: 0.5, // [invented] section 5: each turn while following
  TRIP_BEAST_DROP_MULT: 3, // [invented] section 5: drop chance of the beast; other Champions have CHAMPION_REWARD_MULT
  TRIP_THIEF_ID: 'road_thief', // [invented] section 6
  TRIP_THIEF_TOLL: 0.05, // [invented] section 6: share of carried gold that buys the thief off
  TRIP_THIEF_IGNORE_RISK: 0.5, // [invented] section 6; the loss itself is CAMP_ROBBERY_GOLD_FRACTION
  TRIP_TOUCH_BY_TURN: 7, // [invented] section 7: a clue may be due on the same turn, so both come within 8
  TRIP_CLUE_BY_TURN: 8, // [invented] section 9
  TRIP_LAIR_CLUES: 3, // [invented] section 9
  TRIP_LAIR_WALK: 5, // [invented] section 9: turns from heading there to the entrance
  TRIP_ITEM_USES: 3, // [invented] section 4: turns one Bait or Herb Pouch works
  // docs/SPEC-TRIP-EXPANSION.md sections 5-8. An unlock counts by the level of its skill, whatever the stance.
  TRIP_UNLOCKS: { // [invented] section 5
    pickBeast: { skill: 'Tracking', level: 10 }, seeTrait: { skill: 'Tracking', level: 25 }, nextTrack: { skill: 'Tracking', level: 50 },
    rareHerbs: { skill: 'Herb Lore', level: 10 }, bestFind: { skill: 'Herb Lore', level: 25 }, longPouch: { skill: 'Herb Lore', level: 50 },
    pickPocket: { skill: 'Thievery', level: 10 }, slipPast: { skill: 'Thievery', level: 20 }
  },
  TRIP_NEXT_TRACK: 6, // [invented] section 5: turns after a beaten beast until the next first sign, at the latest
  TRIP_HERB_CHANCE: 0.10, // [invented] section 5: share of finds that are the rare herb
  TRIP_HERBS: [ // [invented] section 6: the rare herb of an area, by the area's level
    { upTo: 35, itemId: 'herb_ember_thistle' }, { upTo: 70, itemId: 'herb_moonleaf' }, { upTo: 100, itemId: 'herb_starroot' }
  ],
  TRIP_POUCH_LONG: 5, // [invented] section 5: finds a Herb Pouch works with `longPouch`
  TRIP_POCKET_CHANCE: 0.60, // [invented] section 5: chance to pick a thief's pocket
  TRIP_SLIP_TURNS: 5, // [invented] section 5: turns between two fights slipped past
  TRIP_BREW_TURNS: 5, // [invented] section 6: turns a Traveller's Brew holds the danger level
  TRIP_LEADER_ID: 'road_thief_leader', // [invented] section 7
  TRIP_LEADER_MULT: 1.25, // [invented] section 7: the leader's HP and damage against the thief's
  TRIP_CHEST_FIGHTS: 3, // [invented] section 7: gold in the chest, in average fights of the area
  TRIP_RUMOUR_FIGHTS: 6, // [invented] section 8: price of a rumour, in average fights of the area
  TRIP_FRIEND_DISCOUNT: 0.10, // [invented] section 8: after `road_trader_help`
  TRIP_MERCHANT_SUPPLIES: ['marked_bait', 'herb_pouch', 'travellers_brew', 'oil'], // [invented] section 8: 'oil': of a drawn element
  TRIP_MERCHANT_HERB: 0.5, // [invented] section 8: chance that the second ware is the rare herb
  // [invented] docs/SPEC-TRIP-EXPANSION.md section 9: HP and damage against the area's strongest monster, simulated for each
  LEGEND_STRENGTH: {
    legend_greytusk: [4, 2.9],
    legend_runaway: [4, 2],
    legend_pale_prowler: [2.5, 1.6],
    legend_reed_mother: [1.7, 1.6],
    legend_briarback: [2.8, 1.6],
    legend_stormcrest: [2.5, 1.55],
    legend_whitemaw: [3, 1.95],
    legend_unsealed: [3, 1.85],
    legend_subject_nine: [3, 1.85],
    legend_first_initiate: [3, 1.9]
  },
  TRIP_LEGEND_SIGNS: 3, // [invented] docs/SPEC-TRIP-EXPANSION.md section 9: signs until its track is known
  TRIP_LEGEND_BY_TURN: 9, // [invented] docs/SPEC-TRIP-EXPANSION.md section 9: a sign comes by then
  TRIP_LEGEND_TRACK_BY: 8, // [invented] docs/SPEC-TRIP-EXPANSION.md section 9: its track comes by then
  TRIP_TROPHY_REWARD: 0.01, // [invented] docs/SPEC-TRIP-EXPANSION.md section 9: start bonus per trophy
  TRIP_PLACE_BY_TURN: 12, // [invented] docs/SPEC-TRIP-EXPANSION.md section 10: a new place comes by then
  TRIP_PLACE_FIGHTS: 2, // [invented] docs/SPEC-TRIP-EXPANSION.md section 10: gold of a place, in average fights
  TRIP_KNOWN_REWARD: 0.06, // [invented] docs/SPEC-TRIP-EXPANSION.md section 10: start bonus of known ground

  // ==================== Weapon oils and weather (docs/SPEC-OILS-WEATHER.md) ====================
  WEAK_OIL_PRICE: 20, // [invented] docs/SPEC-OILS-WEATHER.md section 3; prices and supply simulated in section 9
  FULL_OIL_VALUE: 80, // [invented] docs/SPEC-OILS-WEATHER.md section 3
  FULL_OIL_GOLD: 40, // [invented] docs/SPEC-OILS-WEATHER.md section 3: paid on top of two essences
  OIL_SHARE_WEAK: 0.5, // [invented] docs/SPEC-OILS-WEATHER.md section 3: share of the resistance that counts
  OIL_SHARE_FULL: 1, // [invented] docs/SPEC-OILS-WEATHER.md section 3
  OIL_COATINGS: 5, // [invented] docs/SPEC-OILS-WEATHER.md section 3: coatings in one flask
  ESSENCE_CONVERT_GOLD: 10, // [invented] docs/SPEC-OILS-WEATHER.md section 4: two essences into one of the opposite element
  ESSENCE_DROP_CHANCE: 0.15, // [invented] docs/SPEC-OILS-WEATHER.md section 4
  ESSENCE_FORAGE_CHANCE: 0.50, // [invented] docs/SPEC-OILS-WEATHER.md section 4
  WEATHER_TURNS_MIN: 5, // [invented] user-directed 2026-12-30, docs/SPEC-HUNTING-TRIPS.md section 8: turns one weather lasts
  WEATHER_TURNS_MAX: 12, // [invented] same
  WEATHER_WARN_TURNS: 2, // [invented] same: the sky is changing during the last turns
  WEATHER_EFFECT: 0.15, // [invented] docs/SPEC-OILS-WEATHER.md section 5
  HOME_EFFECT: 0.10, // [invented] docs/SPEC-OILS-WEATHER.md section 5
  ENV_CAP: 0.15, // [invented] docs/SPEC-OILS-WEATHER.md section 5: weather and home together

  // ==================== Cursed items (docs/SPEC-CURSED-QUESTS.md section 1) ====================
  CURSE_HP_WEAPON: 0.10, // [invented] SPEC-CURSED-QUESTS: share of maximum HP lost to a worn cursed weapon
  CURSE_HP_ARMOR: 0.05, // [invented] SPEC-CURSED-QUESTS: the same for every other slot
  CURSE_FEE_RATE: 0.5, // [invented] SPEC-CURSED-QUESTS: the fee's share of value; the fee itself is [archived] Cursed.md

  // ==================== Tutorial (docs/SPEC-TUTORIAL.md) ====================
  // [invented]: when a tip applies. No combat number.
  TUTORIAL_HEAL_FRACTION: 0.5, // invented, spec section 4: HP share under which "heal" shows
  TUTORIAL_ESCAPE_FRACTION: 0.25, // invented, spec section 4: HP share under which "escape" shows
  TUTORIAL_REST_FRACTION: 0.5, // invented, spec section 4: HP or Energy share under which to rest
  TUTORIAL_TRAVEL_HOME_LEVEL: 5, // invented, spec section 4: from here "travel" names no area
  TUTORIAL_END_LEVEL: 5, // invented, spec T7: from here the core tips are enough to end

  // ==================== Hunter's Notes (docs/SPEC-HUNTERS-NOTES.md) ====================
  NOTES_COMMON: 0.10, // invented: docs/SPEC-HUNTERS-NOTES.md section 3: listed drop chance from which a drop is common
  NOTES_UNCOMMON: 0.03, // invented: docs/SPEC-HUNTERS-NOTES.md section 3: the same for uncommon; rare is less
  NOTES_EARLY_LEVEL: 12, // invented: docs/SPEC-HUNTERS-NOTES.md section 3: regular monsters up to this level fill sooner
  // invented: docs/SPEC-HUNTERS-NOTES.md section 3: wins for "How it fights", then [names, chances] of common, uncommon and rare drops
  NOTES_STEPS: {
    regular: { fights: 2, drops: [[4, 6], [8, 10], [12, 15]] },
    early: { fights: 1, drops: [[2, 3], [4, 5], [6, 8]] },
    short: { fights: 1, drops: [[1, 2], [2, 3], [3, 3]] } // bosses, legends and thieves
  },
  NOTES_MASTER_WINS: 25, // invented: docs/SPEC-HUNTERS-NOTES.md section 3
  NOTES_MASTER_CHAMPIONS: 3, // invented: docs/SPEC-HUNTERS-NOTES.md section 3
  NOTES_MASTER_SHORT: 3, // invented: docs/SPEC-HUNTERS-NOTES.md section 3: wins that master a boss, legend or thief
  NOTES_CHAPTER_FIGHTS: 10, // invented: docs/SPEC-HUNTERS-NOTES.md section 4: gold of a full chapter, in average fights
  HUNTER_RANKS: [ // invented: docs/SPEC-HUNTERS-NOTES.md section 4: by Mastered monsters; 'all' is every one
    { count: 10, name: 'Tracker' }, { count: 30, name: 'Hunter' }, { count: 60, name: 'Master Hunter' },
    { count: 'all', name: 'Legend of the Wilds' }
  ],

  // ==================== Charms (docs/SPEC-CHARMS.md) ====================
  // Goals, chosen by the user on 2026-12-31. The hunter ranks and the Colosseum title have their own tables.
  CHARM_PLACES: 33, // [invented] SPEC-CHARMS section 2: of 66
  CHARM_TROPHIES: 5, // [invented] SPEC-CHARMS section 2: of 10
  CHARM_LAIRS: 3, // [invented] SPEC-CHARMS section 2: of 12
  CHARM_EIDOLONS: 6, // [invented] SPEC-CHARMS section 2: of 12
  CHARM_CURSES: 3, // [invented] SPEC-CHARMS section 2: of 7
  CHARM_SKILL_LEVEL: 25, // [invented] SPEC-CHARMS section 2: Tracking and Herb Lore
  // Effects, simulated in SPEC-CHARMS section 5.
  CHARM_BELL_ENERGY: 0.15, // [invented] SPEC-CHARMS section 3: share of maximum Energy
  CHARM_HOURGLASS_ROUND: 5, // [invented] SPEC-CHARMS sections 3 and 5: few fights reach 10
  CHARM_HOURGLASS_CUT: 0.25, // [invented] SPEC-CHARMS section 3: rounded in the hero's favour
  CHARM_FEAR_MIN: 2, // [invented] SPEC-CHARMS section 3: from 5 levels up nothing helps against Fear
  CHARM_FEAR_MAX: 4, // [invented] SPEC-CHARMS section 3
  CHARM_BRAID_TECHS: 3, // [invented] SPEC-CHARMS section 3
  CHARM_BANNER_KEEP: 0.5, // [invented] SPEC-CHARMS section 3
  CHARM_DIE_ENERGY: 0.10, // [invented] SPEC-CHARMS section 3: face 1
  CHARM_DIE_DODGE: 0.05, // [invented] SPEC-CHARMS section 3: face 4, under DODGE_CAP
  CHARM_DIE_FREE_ACTIONS: 2 // [invented] SPEC-CHARMS section 3: face 5
};
