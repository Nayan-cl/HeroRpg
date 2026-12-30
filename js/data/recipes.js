// HeroRPG remake — Synthesis Shop recipes (DESIGN.md §6; reference/manual/Synthesis_Shop.md
// "you exchange both Platinum and/or Gold as well as items for new items... The resulting item
// will often have greater stats than the items used to craft it."). Concrete recipe list is
// invented (no recipe data survived the archive).
//
// Shape: { id, inputs: [itemIds], gold, output: itemId, desc }
// Inputs are consumed from inventory (not equipped); gold is paid on top; output is a single item.

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.recipes = [
  {
    id: 'synth_soldiers_blade',
    inputs: ['sword_rusty_shortblade', 'sword_rusty_shortblade'],
    gold: 40,
    output: 'sword_soldiers_blade',
    desc: 'Reforge two rusty shortblades into a single well-balanced Soldier\'s Blade.'
  },
  {
    id: 'synth_thieves_edge',
    inputs: ['knife_worn_dagger', 'knife_worn_dagger'],
    gold: 60,
    output: 'knife_thieves_edge',
    desc: 'Grind down two worn daggers and reforge them into a slender Thieves\' Edge.'
  },
  {
    // invented, docs/SPEC-CONTRACT-FIXES-V19-QUEUE.md §2 (mirrors synth_soldiers_blade)
    id: 'synth_watchmans_spear',
    inputs: ['polearm_ashwood_spear', 'polearm_ashwood_spear'],
    gold: 40,
    output: 'polearm_watchmans_spear',
    desc: 'Rebind two ashwood spears around a single iron-shod haft into a sturdy Watchman\'s Spear.'
  },
  {
    id: 'synth_ironbound_kite',
    inputs: ['shield_wooden_buckler', 'shield_wooden_buckler'],
    gold: 70,
    output: 'shield_ironbound_kite',
    desc: 'Band a pair of wooden bucklers with reclaimed iron to produce an Ironbound Kite Shield.'
  },
  {
    id: 'synth_studded_jerkin',
    inputs: ['light_body_traveler_tunic', 'medium_head_riveted_cap'],
    gold: 30,
    output: 'medium_body_studded_jerkin',
    desc: 'Reinforce a traveler\'s tunic with studs salvaged from a riveted cap.'
  },
  {
    id: 'synth_healing_potion',
    inputs: ['potion_minor_healing', 'potion_minor_healing', 'potion_minor_healing'],
    gold: 20,
    output: 'potion_healing',
    desc: 'Combine three minor healing potions into one stronger Healing Potion.'
  },
  {
    id: 'synth_greater_healing_potion',
    inputs: ['potion_healing', 'potion_healing', 'crystal_energy_shard'],
    gold: 50,
    output: 'potion_greater_healing',
    desc: 'Infuse two healing potions with an Energy Shard to distill a Greater Healing Potion.'
  },

  // =====================================================================
  // Phase 6b: endgame recipes (DESIGN.md §6 Synthesis, Eldor-only). Combine mid-tier hunting
  // drops from the new areas into the level 25/35 gear introduced in js/data/items.js/monsters.js.
  // Gold costs scaled roughly to a fraction of the output item's value, matching the existing
  // synth_* precedent above.
  // =====================================================================
  {
    id: 'synth_kastengard_relic_blade',
    inputs: ['sword_saratus_battlemage_blade', 'quest_custodian_core_shard'],
    gold: 500,
    output: 'sword_kastengard_relic_blade',
    desc: 'Reforge a Saratus Battlemage Blade around a Custodian Core Shard to strike a Kastengard Relic Blade.'
  },
  {
    id: 'synth_vault_reaver',
    inputs: ['polearm_foothills_pike', 'quest_custodian_core_shard'],
    gold: 500,
    output: 'polearm_vault_reaver',
    desc: 'Fit a Foothills Pike with a salvaged Custodian Core Shard to forge the massive Vault Reaver.'
  },
  {
    id: 'synth_vault_bulwark_plate',
    inputs: ['heavy_body_juneros_scaleplate', 'quest_leviathan_scale', 'quest_archivist_key'],
    gold: 550,
    output: 'heavy_body_vault_bulwark',
    desc: 'Layer a Juneros Scaleplate with a shed Leviathan Scale and key the wards with an Archivist\'s Key to temper a Vault Bulwark Plate.'
  },
  // v1.6 P3 EI-2 (SPEC-V1.6-REBALANCE.md §3/§6.1, REVIEW-2026-07-16.md EI-2) [revised]: this recipe's
  // OWN natural floor was already ~level 26 (quest_society_ledger_page only drops/forages in
  // kastengard_ruins, minLevel 26 -- js/data/areas.js), not level 15 as the base input's own
  // levelReq (light_body_arkan_silkweave, 15) suggested; the real problem the review flagged is
  // that every OTHER levelReq 30-35 synthesis recipe in this tier (synth_kastengard_relic_blade,
  // synth_vault_reaver, synth_vault_bulwark_plate) requires a GATE-BOSS drop, while this one didn't
  // -- the only levelReq-30+ recipe skippable without ever beating a lair boss, letting it (now
  // correctly re-valued by the EI-2 armor fix above, tied with the levelReq-45 tier) be assembled
  // straight off forage/regular-monster drops. Added quest_custodian_core_shard (Kastengard's own
  // gate-boss material, kastengard_custodian, minLevel 32 -- already boss-drop-only per EI-4) to
  // bring it in line with its levelReq 30-35 sibling recipes, and raised gold 400->900 (still below
  // the sibling recipes' cost-to-output-value ratio, but no longer the cheapest levelReq-30+ recipe
  // in the game). No item id changed (saves store ids).
  {
    id: 'synth_kastengard_wardweave',
    inputs: ['light_body_arkan_silkweave', 'quest_society_ledger_page', 'quest_settler_locket', 'quest_custodian_core_shard'],
    gold: 900,
    output: 'light_body_kastengard_wardweave',
    desc: 'Reweave an Arkan Silkweave Robe with warding thread pulled from a Society ledger page, a drowned settler\'s keepsake, and a shard of the Kastengard Custodian\'s own broken core.'
  },

  // =====================================================================
  // v1.2 Phase 3 (docs/SPEC-V1.2.md Content-B item 2): a few level-30+ synthesis recipes.
  // Archived: reference/manual/Version_2.1_Changes.md "Added synthesis shop items for levels
  // 30+" / "Added new predefined transmutation recipes." Two progression recipes (2x a lower
  // B-Class grade -> the next grade up, same pattern as synth_healing_potion/
  // synth_greater_healing_potion above) plus one capstone recipe combining a top-grade Crystal
  // with the new Refined Anima Dust material (js/data/items.js) into a premium Light Crystal.
  // Gold costs scaled to a fraction of the output item's value, matching the existing precedent.
  // =====================================================================
  {
    id: 'synth_bclass_crystal_3',
    inputs: ['crystal_bclass_2', 'crystal_bclass_2'],
    gold: 300,
    output: 'crystal_bclass_3',
    desc: 'Fuse two B-Class Crystal IIs into a single, denser B-Class Crystal III.'
  },
  {
    id: 'synth_bclass_sphere_3',
    inputs: ['sphere_bclass_2', 'sphere_bclass_2'],
    gold: 250,
    output: 'sphere_bclass_3',
    desc: 'Fuse two B-Class Sphere IIs into a single, denser B-Class Sphere III.'
  },
  {
    id: 'synth_light_crystal',
    inputs: ['crystal_bclass_4', 'material_refined_anima_dust'],
    gold: 700,
    output: 'crystal_light',
    desc: 'Bind a top-grade B-Class Crystal IV with Refined Anima Dust to forge a premium Light Crystal.'
  },

  // =====================================================================
  // Level-Arc Band A (docs/SPEC-ARC-BANDS.md, F2/F3): two synthesis recipes for the Forests of
  // Kuraan band — a gear-tier reforge using a Band A quest material, and a graded-consumable
  // progression recipe matching the synth_bclass_crystal_3 precedent above.
  // =====================================================================
  {
    id: 'synth_kuraan_reclaimers_blade',
    inputs: ['sword_kastengard_relic_blade', 'quest_majiku_warband_sigil'],
    gold: 700,
    output: 'sword_kuraan_reclaimers_blade',
    desc: "Reforge a Kastengard Relic Blade around a captured Majiku Warband Sigil to strike a fresh Reclaimer's Blade."
  },
  {
    id: 'synth_cclass_crystal_2',
    inputs: ['crystal_cclass_1', 'crystal_cclass_1'],
    gold: 400,
    output: 'crystal_cclass_2',
    desc: 'Fuse two C-Class Crystal Is into a single, denser C-Class Crystal II.'
  },

  // =====================================================================
  // Level-Arc Band B (docs/SPEC-ARC-BANDS.md, F2/F3): two synthesis recipes for the Majiku
  // Highlands band — a gear-tier reforge using a Band B quest material, and a graded-consumable
  // progression recipe matching the synth_cclass_crystal_2 precedent above.
  // =====================================================================
  {
    id: 'synth_majiku_hostbreaker',
    inputs: ['sword_kuraan_reclaimers_blade', 'quest_majiku_host_standard'],
    gold: 750,
    output: 'sword_majiku_hostbreaker',
    desc: "Reforge a Reclaimer's Blade around a captured Majiku Host Standard to strike a fresh Hostbreaker Blade."
  },
  {
    id: 'synth_dclass_crystal_2',
    inputs: ['crystal_dclass_1', 'crystal_dclass_1'],
    gold: 450,
    output: 'crystal_dclass_2',
    desc: 'Fuse two D-Class Crystal Is into a single, denser D-Class Crystal II.'
  },

  // =====================================================================
  // Level-Arc Band C (docs/SPEC-ARC-BANDS.md, F2/F3): two synthesis recipes for the Frozen
  // Reaches / Ukai approach band — a gear-tier reforge using a Band C quest material, and a
  // graded-consumable progression recipe matching the synth_dclass_crystal_2 precedent above.
  // =====================================================================
  {
    id: 'synth_frosthold_vanguard_blade',
    inputs: ['sword_majiku_hostbreaker', 'quest_ukai_deep_rune'],
    gold: 800,
    output: 'sword_frosthold_vanguard_blade',
    desc: "Reforge a Hostbreaker Blade around a captured Ukai Deep-Rune to strike a fresh Frosthold Vanguard Blade."
  },
  {
    id: 'synth_eclass_crystal_2',
    inputs: ['crystal_eclass_1', 'crystal_eclass_1'],
    gold: 500,
    output: 'crystal_eclass_2',
    desc: 'Fuse two E-Class Crystal Is into a single, denser E-Class Crystal II.'
  },

  // =====================================================================
  // Level-Arc Band D (docs/SPEC-ARC-BANDS.md, F2/F3): two synthesis recipes for Estari Ruins
  // Deep — a gear-tier reforge using a Band D quest material, and a graded-consumable
  // progression recipe matching the synth_eclass_crystal_2 precedent above.
  // =====================================================================
  {
    id: 'synth_estari_wardblade',
    inputs: ['sword_frosthold_vanguard_blade', 'quest_anima_taint_sample'],
    gold: 850,
    output: 'sword_estari_wardblade',
    desc: "Reforge a Frosthold Vanguard Blade around a catalogued Anima Taint Sample to strike a fresh Estari Wardblade."
  },
  {
    id: 'synth_fclass_crystal_2',
    inputs: ['crystal_fclass_1', 'crystal_fclass_1'],
    gold: 550,
    output: 'crystal_fclass_2',
    desc: 'Fuse two F-Class Crystal Is into a single, denser F-Class Crystal II.'
  },

  // =====================================================================
  // Level-Arc Band E (docs/SPEC-ARC-BANDS.md, F2/F3): two synthesis recipes for the Ascent to
  // the Skyspire — a gear-tier reforge using a Band E quest material, and a graded-consumable
  // progression recipe matching the synth_fclass_crystal_2 precedent above.
  // =====================================================================
  {
    id: 'synth_spireward_blade',
    inputs: ['sword_estari_wardblade', 'quest_society_cipher_page'],
    gold: 900,
    output: 'sword_spireward_blade',
    desc: "Reforge an Estari Wardblade around a deciphered Society Cipher Page to strike a fresh Spireward Blade."
  },
  {
    id: 'synth_gclass_crystal_2',
    inputs: ['crystal_gclass_1', 'crystal_gclass_1'],
    gold: 600,
    output: 'crystal_gclass_2',
    desc: 'Fuse two G-Class Crystal Is into a single, denser G-Class Crystal II.'
  },

  // =====================================================================
  // Level-Arc Band F (docs/SPEC-ARC-BANDS.md, F2/F3): two synthesis recipes for The Red Moon /
  // Eidas's Sanctum — a gear-tier reforge using a Band F quest material, and a graded-consumable
  // progression recipe matching the synth_gclass_crystal_2 precedent above.
  // =====================================================================
  {
    id: 'synth_redmoon_blade',
    inputs: ['sword_spireward_blade', 'quest_eidas_sigil_shard'],
    gold: 950,
    output: 'sword_redmoon_blade',
    desc: "Reforge a Spireward Blade around a deciphered Eidas Sigil Shard to strike a fresh Redmoon Blade."
  },
  {
    id: 'synth_hclass_crystal_2',
    inputs: ['crystal_hclass_1', 'crystal_hclass_1'],
    gold: 650,
    output: 'crystal_hclass_2',
    desc: 'Fuse two H-Class Crystal Is into a single, denser H-Class Crystal II.'
  },

  // =====================================================================
  // v1.8 P2 (D-C, docs/SPEC-V1.8-TECHS-AND-REACHABILITY.md §2; SPEC-ARKAN-DIFFERENTIATION.md):
  // the Wardframe Rune Shard (quest_wardframe_rune_shard, dropped by saratus_wardframe /
  // foraged at saratus_plains, js/data/monsters.js / areas.js) had no sink at all (audit §5,
  // docs/AUDIT-ITEM-REACHABILITY.md). Recipe over a quest-collect step per D-C's own reasoning:
  // additive only, doesn't retroactively change a shipped quest's turn-in requirements.
  // Output is an EXISTING item (crystal_pure_anima, an energy-restore consumable, no combat
  // stats) — deliberately no new item, zero combat-stat surface, no sim required. Recipes are
  // global data (no per-recipe facility/town field; Game.World.craft only checks a `synthesis`
  // facility is present at the CURRENT area) and Eldor's Synthesis Shop has minLevel 0, so an
  // Arkan player can already reach it from level 1 — no areas.js change needed to keep this
  // craftable (Saratus intentionally still has no synthesis facility, DESIGN.md §6, and
  // tests/test_p6b_content.js asserts that fact).
  // =====================================================================
  {
    id: 'synth_pure_anima_from_wardframe_shards',
    inputs: ['quest_wardframe_rune_shard', 'quest_wardframe_rune_shard'],
    gold: 15,
    output: 'crystal_pure_anima',
    desc: 'Arkan runecraft distills a pair of Wardframe Rune Shards into a single Crystal of Pure Anima.'
  },

  // docs/SPEC-OILS-WEATHER.md section 3 [invented]: full oils are only brewed.
  {
    id: 'synth_oil_fire',
    inputs: ['essence_fire', 'essence_fire'],
    gold: BALANCE.FULL_OIL_GOLD,
    output: 'oil_fire',
    desc: 'Steep two Fire Essences in clean oil to brew a flask of Fire Oil.'
  },
  {
    id: 'synth_oil_water',
    inputs: ['essence_water', 'essence_water'],
    gold: BALANCE.FULL_OIL_GOLD,
    output: 'oil_water',
    desc: 'Steep two Water Essences in clean oil to brew a flask of Water Oil.'
  },
  {
    id: 'synth_oil_earth',
    inputs: ['essence_earth', 'essence_earth'],
    gold: BALANCE.FULL_OIL_GOLD,
    output: 'oil_earth',
    desc: 'Steep two Earth Essences in clean oil to brew a flask of Earth Oil.'
  },
  {
    id: 'synth_oil_star',
    inputs: ['essence_star', 'essence_star'],
    gold: BALANCE.FULL_OIL_GOLD,
    output: 'oil_star',
    desc: 'Steep two Star Essences in clean oil to brew a flask of Star Oil.'
  },
  {
    id: 'synth_oil_light',
    inputs: ['essence_light', 'essence_light'],
    gold: BALANCE.FULL_OIL_GOLD,
    output: 'oil_light',
    desc: 'Steep two Light Essences in clean oil to brew a flask of Light Oil.'
  },
  {
    id: 'synth_oil_dark',
    inputs: ['essence_dark', 'essence_dark'],
    gold: BALANCE.FULL_OIL_GOLD,
    output: 'oil_dark',
    desc: 'Steep two Dark Essences in clean oil to brew a flask of Dark Oil.'
  },

  // docs/SPEC-OILS-WEATHER.md section 4 [invented]: a monster rarely carries the element that its own kind fears.
  {
    id: 'synth_essence_fire',
    inputs: ['essence_water', 'essence_water'],
    gold: BALANCE.ESSENCE_CONVERT_GOLD,
    output: 'essence_fire',
    desc: 'Turn two Water Essences into their opposite, one Fire Essence.'
  },
  {
    id: 'synth_essence_water',
    inputs: ['essence_fire', 'essence_fire'],
    gold: BALANCE.ESSENCE_CONVERT_GOLD,
    output: 'essence_water',
    desc: 'Turn two Fire Essences into their opposite, one Water Essence.'
  },
  {
    id: 'synth_essence_earth',
    inputs: ['essence_star', 'essence_star'],
    gold: BALANCE.ESSENCE_CONVERT_GOLD,
    output: 'essence_earth',
    desc: 'Turn two Star Essences into their opposite, one Earth Essence.'
  },
  {
    id: 'synth_essence_star',
    inputs: ['essence_earth', 'essence_earth'],
    gold: BALANCE.ESSENCE_CONVERT_GOLD,
    output: 'essence_star',
    desc: 'Turn two Earth Essences into their opposite, one Star Essence.'
  },
  {
    id: 'synth_essence_light',
    inputs: ['essence_dark', 'essence_dark'],
    gold: BALANCE.ESSENCE_CONVERT_GOLD,
    output: 'essence_light',
    desc: 'Turn two Dark Essences into their opposite, one Light Essence.'
  },
  {
    id: 'synth_essence_dark',
    inputs: ['essence_light', 'essence_light'],
    gold: BALANCE.ESSENCE_CONVERT_GOLD,
    output: 'essence_dark',
    desc: 'Turn two Light Essences into their opposite, one Dark Essence.'
  },
  // docs/SPEC-HUNTING-TRIPS.md section 4 [invented]: both from what a trip finds
  {
    id: 'synth_hunters_bait',
    inputs: ['provision_trail_rations'],
    gold: 0,
    output: 'hunters_bait',
    desc: 'Tie the meat from a pack of Trail Rations to a hook.'
  },
  {
    id: 'synth_herb_pouch',
    inputs: ['provision_foragers_bundle', 'provision_foragers_bundle'],
    gold: 10,
    output: 'herb_pouch',
    desc: 'Sort two Forager’s Bundles and sew a pouch to keep them fresh.'
  },
  // docs/SPEC-TRIP-EXPANSION.md section 3 [invented]
  {
    id: 'synth_marked_bait',
    inputs: ['hunters_bait', 'provision_foragers_bundle'],
    gold: 10,
    output: 'marked_bait',
    desc: 'Rub a Hunter’s Bait with herbs from a Forager’s Bundle and tie a painted tag to it.'
  },
  // docs/SPEC-TRIP-EXPANSION.md section 6 [invented]: each rare herb makes one
  {
    id: 'synth_brew_ember_thistle',
    inputs: ['herb_ember_thistle'],
    gold: 10,
    output: 'travellers_brew',
    desc: 'Steep an Ember Thistle until the water turns bitter.'
  },
  {
    id: 'synth_brew_moonleaf',
    inputs: ['herb_moonleaf'],
    gold: 10,
    output: 'travellers_brew',
    desc: 'Steep a Moonleaf until the water turns bitter.'
  },
  {
    id: 'synth_brew_starroot',
    inputs: ['herb_starroot'],
    gold: 10,
    output: 'travellers_brew',
    desc: 'Steep a Starroot until the water turns bitter.'
  }
];

window.Game = Game;
