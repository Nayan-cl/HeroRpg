// Drawn battle scenes: which areas, monsters and heroes have art, and where things sit in the
// pictures (assets/scenes/). Presentation only — no combat number lives here.
// [invented] docs/SPEC-BATTLE-SCENE.md §4: every constant below.
//
// area:    file, light [x, y], centre x, ground y — all in backdrop pixels; wet (floor reflects).
// monster: file, size [w, h], eye [x, y], hit [x, y above the ground], numUp, waist, float
//          (pixels above the ground), mantle (columns right of this sway), over (columns that may
//          stick out past the right edge of the fight) — all in sprite pixels;
//          eyeGlow (the eyes always glow, not only for a charge).
// hero:    file, size, hit, numUp, waist, cape (columns left of this sway).
// heroClasses: per class id, for each of heroKeys [width, height, x of the middle between the feet].
//          Files are hero_<race>_<gender>_<classId>.png; the rest follows from the feet (heroFor).
// companions: file, size, hit, numUp, waist, float: as for a monster.
// arena:   the backdrop of every Colosseum fight, as an area.
// towns:   the picture on the town screen: file, focus (the part to keep in a narrow or flat frame, CSS object-position).

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.battleScenes = {
  areas: {
    plains_of_averast: { file: 'plains_of_averast.webp', light: [907, 154], centre: 930, ground: 690 },
    kastengard_ruins: { file: 'kastengard_ruins.webp', light: [628, 138], centre: 800, ground: 775, wet: true },
    estari_ruins: { file: 'estari_ruins.webp', light: [925, 118], centre: 880, ground: 725 },
    kuraan_border_woods: { file: 'kuraan_border_woods.webp', light: [940, 40], centre: 900, ground: 695 },
    gares_riverbanks: { file: 'gares_riverbanks.webp', light: [909, 146], centre: 930, ground: 725 },
    saratus_plains: { file: 'saratus_plains.webp', light: [839, 112], centre: 860, ground: 745 },
    northern_foothills: { file: 'northern_foothills.webp', light: [715, 140], centre: 800, ground: 760 },
    isle_of_juneros: { file: 'isle_of_juneros.webp', light: [909, 151], centre: 900, ground: 745, wet: true },
    kastengard_deep: { file: 'kastengard_deep.webp', light: [892, 58], centre: 880, ground: 745, wet: true },
    kuraan_fringe_woods: { file: 'kuraan_fringe_woods.webp', light: [901, 102], centre: 900, ground: 725 },
    deep_kuraan: { file: 'deep_kuraan.webp', light: [737, 50], centre: 850, ground: 715 },
    majiku_border_steppe: { file: 'majiku_border_steppe.webp', light: [755, 178], centre: 820, ground: 735 },
    highland_war_camps: { file: 'highland_war_camps.webp', light: [842, 173], centre: 860, ground: 735 },
    glacial_approach: { file: 'glacial_approach.webp', light: [883, 143], centre: 860, ground: 735 },
    ukai_undercaverns: { file: 'ukai_undercaverns.webp', light: [1011, 30], centre: 880, ground: 760, wet: true },
    estari_sublevels: { file: 'estari_sublevels.webp', light: [962, 30], centre: 880, ground: 745 },
    anima_wellspring: { file: 'anima_wellspring.webp', light: [932, 120], centre: 900, ground: 760, wet: true },
    skyspire_lower_spans: { file: 'skyspire_lower_spans.webp', light: [906, 158], centre: 860, ground: 790, wet: true },
    skyspire_upper_spans: { file: 'skyspire_upper_spans.webp', light: [872, 155], centre: 860, ground: 760, wet: true },
    moon_bridge: { file: 'moon_bridge.webp', light: [891, 72], centre: 880, ground: 680 },
    eidas_sanctum: { file: 'eidas_sanctum.webp', light: [838, 177], centre: 838, ground: 760 }
  },
  monsters: {
    plains_field_rat: { file: 'plains_field_rat.png', size: [122, 68], eye: [18, 41], hit: [42, 34], numUp: 36, waist: 44, blow: [-34, 0, 47, 0] },
    plains_wild_boar: { file: 'plains_wild_boar.png', size: [166, 97], eye: [27, 53], hit: [54, 54], numUp: 54, waist: 60, blow: [-41, 0, 50, 0] },
    plains_cutpurse_vole: { file: 'plains_cutpurse_vole.png', size: [112, 58], eye: [20, 33], hit: [40, 30], numUp: 34, waist: 38, blow: [-18, 0, 26, 0] },
    plains_windrunner_kestrel: { file: 'plains_windrunner_kestrel.png', size: [150, 111], eye: [11, 72], hit: [55, 50], numUp: 66, waist: 0, float: 38, blow: [-16, 0, 50, 30] },
    plains_vermin_swarm: { file: 'plains_vermin_swarm.png', size: [166, 93], eye: [14, 63], hit: [60, 45], numUp: 52, waist: 58, blow: [-26, 0, 56, 0] },
    kastengard_custodian: { file: 'kastengard_custodian.png', size: [169, 227], eye: [61, 32], hit: [62, 125], numUp: 80, waist: 118, mantle: 112, eyeGlow: true, blow: [-144, 0, 86, 0] },
    kastengard_wardframe: { file: 'kastengard_wardframe.png', size: [124, 178], eye: [57, 33], hit: [58, 110], numUp: 74, waist: 88, eyeGlow: true, blow: [-100, 0, 123, 0] },
    kastengard_anima_wraith: { file: 'kastengard_anima_wraith.png', size: [134, 146], eye: [53, 27], hit: [60, 82], numUp: 66, waist: 0, float: 14, eyeGlow: true, blow: [-24, 0, 46, 54] },
    kastengard_society_remnant: { file: 'kastengard_society_remnant.png', size: [115, 147], eye: [30, 18], hit: [55, 85], numUp: 64, waist: 74, blow: [-18, 0, 104, 0] },
    kastengard_earthbound_sentinel: { file: 'kastengard_earthbound_sentinel.png', size: [148, 146], eye: [54, 28], hit: [60, 80], numUp: 68, waist: 72, blow: [-48, 0, 115, 0] },
    estari_loose_rubble: { file: 'estari_loose_rubble.png', size: [151, 140], eye: [75, 40], hit: [70, 74], numUp: 66, waist: 70, blow: [-22, 0, 96, 0] },
    estari_construct_sentinel: { file: 'estari_construct_sentinel.png', size: [160, 150], eye: [47, 39], hit: [60, 80], numUp: 70, waist: 75, eyeGlow: true, blow: [-44, 0, 84, 0] },
    estari_clay_husk: { file: 'estari_clay_husk.png', size: [156, 150], eye: [43, 35], hit: [60, 80], numUp: 70, waist: 75, blow: [-20, 0, 102, 0] },
    estari_anima_scavenger: { file: 'estari_anima_scavenger.png', size: [144, 112], eye: [17, 53], hit: [50, 59], numUp: 53, waist: 56, eyeGlow: true, blow: [-52, 0, 46, 0] },
    majiku_forest_scout: { file: 'majiku_forest_scout.png', size: [155, 132], eye: [34, 25], hit: [60, 70], numUp: 62, waist: 66, blow: [-18, 0, 102, 0] },
    majiku_war_shaman: { file: 'majiku_war_shaman.png', size: [164, 160], eye: [52, 43], hit: [70, 85], numUp: 74, waist: 80, blow: [-34, 0, 126, 0] },
    oruk_ravager: { file: 'oruk_ravager.png', size: [187, 165], eye: [67, 34], hit: [80, 87], numUp: 77, waist: 82, blow: [-56, 0, 72, 0] },
    majiku_beastmaster: { file: 'majiku_beastmaster.png', size: [176, 152], eye: [84, 23], hit: [80, 81], numUp: 71, waist: 76, blow: [-53, 0, 68, 0] },
    skyspire_wisp: { file: 'skyspire_wisp.png', size: [98, 96], eye: [22, 44], hit: [45, 51], numUp: 46, waist: 0, float: 30, eyeGlow: true, blow: [-19, 0, 33, 44] },
    kuraan_prowler: { file: 'kuraan_prowler.png', size: [177, 82], eye: [18, 44], hit: [60, 43], numUp: 40, waist: 41, blow: [-24, 0, 45, 0] },
    kuraan_wind_spirit: { file: 'kuraan_wind_spirit.png', size: [123, 132], eye: [39, 27], hit: [60, 70], numUp: 62, waist: 0, float: 10, eyeGlow: true, blow: [-10, 0, 74, 20] },
    saratus_wardframe: { file: 'saratus_wardframe.png', size: [142, 140], eye: [60, 16], hit: [65, 74], numUp: 66, waist: 70, eyeGlow: true, blow: [-36, 0, 80, 0] },
    gares_river_stalker: { file: 'gares_river_stalker.png', size: [160, 80], eye: [34, 32], hit: [60, 42], numUp: 39, waist: 40, blow: [-35, 0, 51, 0] },
    gares_majiku_raider: { file: 'gares_majiku_raider.png', size: [158, 146], eye: [72, 21], hit: [85, 77], numUp: 68, waist: 73, blow: [-22, 0, 104, 0] },
    gares_anima_touched_heron: { file: 'gares_anima_touched_heron.png', size: [183, 165], eye: [44, 19], hit: [75, 87], numUp: 77, waist: 82, eyeGlow: true, blow: [-78, 0, 85, 0] },
    gares_current_wraith: { file: 'gares_current_wraith.png', size: [148, 128], eye: [45, 20], hit: [60, 68], numUp: 60, waist: 0, float: 16, eyeGlow: true, blow: [-15, 0, 59, 40] },
    gares_bog_adder: { file: 'gares_bog_adder.png', size: [117, 100], eye: [34, 17], hit: [55, 53], numUp: 48, waist: 50, blow: [-58, 0, 37, 0] },
    gares_shellback: { file: 'gares_shellback.png', size: [170, 128], eye: [20, 55], hit: [60, 68], numUp: 60, waist: 64, blow: [-50, 0, 92, 0] },
    gares_torrent_naga: { file: 'gares_torrent_naga.png', size: [224, 152], eye: [53, 22], hit: [85, 81], numUp: 71, waist: 76, over: 28, blow: [-56, 0, 84, 0] },
    juneros_riptide_hunter: { file: 'juneros_riptide_hunter.png', size: [146, 150], eye: [28, 27], hit: [70, 80], numUp: 70, waist: 75, blow: [-51, 0, 102, 0] },
    foothills_frost_ram: { file: 'foothills_frost_ram.png', size: [168, 108], eye: [35, 73], hit: [60, 57], numUp: 52, waist: 54, blow: [-42, 0, 72, 0] },
    foothills_barrier_wolf: { file: 'foothills_barrier_wolf.png', size: [161, 86], eye: [17, 37], hit: [55, 46], numUp: 42, waist: 43, blow: [-52, 0, 46, 0] },
    foothills_stoneback_giant: { file: 'foothills_stoneback_giant.png', size: [174, 178], eye: [35, 43], hit: [80, 94], numUp: 80, waist: 89, blow: [-50, 0, 110, 0] },
    foothills_ridge_hound: { file: 'foothills_ridge_hound.png', size: [159, 84], eye: [17, 16], hit: [55, 45], numUp: 41, waist: 42, blow: [-53, 0, 40, 0] },
    foothills_gale_harrier: { file: 'foothills_gale_harrier.png', size: [125, 120], eye: [17, 76], hit: [50, 64], numUp: 57, waist: 0, float: 34, blow: [-22, 0, 54, 22] },
    juneros_tidewalker: { file: 'juneros_tidewalker.png', size: [178, 122], eye: [28, 46], hit: [65, 65], numUp: 58, waist: 61, eyeGlow: true, blow: [-64, 0, 69, 0] },
    juneros_drowned_settler: { file: 'juneros_drowned_settler.png', size: [122, 148], eye: [32, 18], hit: [55, 78], numUp: 69, waist: 74, blow: [-28, 0, 78, 0] },
    juneros_coral_warden: { file: 'juneros_coral_warden.png', size: [128, 162], eye: [54, 34], hit: [60, 86], numUp: 75, waist: 81, blow: [-83, 0, 98, 0] },
    juneros_reefstalker: { file: 'juneros_reefstalker.png', size: [219, 100], eye: [24, 44], hit: [70, 53], numUp: 48, waist: 50, over: 24, blow: [-53, 0, 41, 0] },
    estari_ruin_warden: { file: 'estari_ruin_warden.png', size: [211, 205], eye: [86, 22], hit: [100, 109], numUp: 80, waist: 102, over: 10, eyeGlow: true, blow: [-70, 0, 116, 0] },
    foothills_matriarch: { file: 'foothills_matriarch.png', size: [245, 152], eye: [32, 57], hit: [75, 81], numUp: 71, waist: 76, over: 56, eyeGlow: true, blow: [-75, 0, 105, 0] },
    juneros_leviathan: { file: 'juneros_leviathan.png', size: [303, 205], eye: [65, 41], hit: [86, 109], numUp: 80, waist: 102, over: 95, eyeGlow: true, blow: [-48, 0, 90, 0] },
    vault_anima_construct: { file: 'vault_anima_construct.png', size: [190, 172], eye: [77, 42], hit: [85, 90], numUp: 80, waist: 86, eyeGlow: true, blow: [-51, 0, 111, 0] },
    vault_runic_horror: { file: 'vault_runic_horror.png', size: [159, 150], eye: [65, 52], hit: [80, 75], numUp: 75, waist: 0, float: 14, eyeGlow: true, blow: [-16, 0, 68, 39] },
    vault_forsaken_archivist: { file: 'vault_forsaken_archivist.png', size: [176, 158], eye: [90, 17], hit: [95, 80], numUp: 79, waist: 79, blow: [-6, 0, 127, 0] },
    majiku_reclaimer_knight: { file: 'majiku_reclaimer_knight.png', size: [178, 160], eye: [95, 32], hit: [100, 85], numUp: 80, waist: 80, blow: [-22, 0, 90, 0] },
    kuraan_bramble_stalker: { file: 'kuraan_bramble_stalker.png', size: [166, 112], eye: [18, 66], hit: [70, 60], numUp: 56, waist: 56, blow: [-59, 0, 56, 0] },
    anima_scarred_revenant: { file: 'anima_scarred_revenant.png', size: [142, 146], eye: [35, 24], hit: [65, 80], numUp: 73, waist: 73, blow: [-16, 0, 95, 0] },
    majiku_deepwood_witch: { file: 'majiku_deepwood_witch.png', size: [167, 170], eye: [56, 36], hit: [75, 85], numUp: 80, waist: 85, blow: [-44, 0, 126, 0] },
    kuraan_hollow_wraith: { file: 'kuraan_hollow_wraith.png', size: [163, 146], eye: [38, 28], hit: [70, 75], numUp: 73, waist: 0, float: 12, eyeGlow: true, blow: [-16, 0, 91, 20] },
    majiku_ironclad_vanguard: { file: 'majiku_ironclad_vanguard.png', size: [194, 168], eye: [75, 26], hit: [75, 85], numUp: 80, waist: 84, blow: [-56, 0, 130, 0] },
    majiku_steppe_lancer: { file: 'majiku_steppe_lancer.png', size: [217, 178], eye: [113, 27], hit: [95, 90], numUp: 80, waist: 89, over: 20, blow: [-68, 1, 118, 0] },
    highland_ridgehawk: { file: 'highland_ridgehawk.png', size: [149, 150], eye: [15, 89], hit: [70, 60], numUp: 75, waist: 0, float: 30, blow: [-26, 0, 68, 9] },
    anima_scarred_highlander: { file: 'anima_scarred_highlander.png', size: [182, 160], eye: [82, 18], hit: [105, 85], numUp: 80, waist: 80, blow: [-30, 0, 60, 0] },
    majiku_hostcaller_shaman: { file: 'majiku_hostcaller_shaman.png', size: [161, 168], eye: [83, 42], hit: [85, 75], numUp: 80, waist: 84, blow: [-42, 0, 115, 0] },
    highland_hollow_stormwraith: { file: 'highland_hollow_stormwraith.png', size: [174, 150], eye: [84, 28], hit: [90, 75], numUp: 75, waist: 0, float: 12, blow: [-22, 0, 75, 22] },
    majiku_hostguard_vanguard: { file: 'majiku_hostguard_vanguard.png', size: [176, 164], eye: [110, 34], hit: [110, 85], numUp: 80, waist: 82, blow: [-38, 0, 86, 0] },
    eidas_echo: { file: 'eidas_echo.png', size: [158, 200], eye: [60, 37], hit: [65, 100], numUp: 80, waist: 0, float: 8, eyeGlow: true, blow: [-32, 0, 132, 19] },
    majiku_warlord: { file: 'majiku_warlord.png', size: [286, 185], eye: [113, 53], hit: [125, 85], numUp: 80, waist: 92, over: 80, eyeGlow: true, blow: [-70, 0, 86, 0] },
    majiku_ridge_chieftain: { file: 'majiku_ridge_chieftain.png', size: [199, 205], eye: [72, 68], hit: [95, 100], numUp: 80, waist: 102, blow: [-72, 0, 106, 0] },
    majiku_frost_exile: { file: 'majiku_frost_exile.png', size: [174, 162], eye: [88, 38], hit: [105, 85], numUp: 80, waist: 81, blow: [-50, 0, 88, 0] },
    glacial_frost_stalker: { file: 'glacial_frost_stalker.png', size: [164, 118], eye: [18, 67], hit: [75, 60], numUp: 59, waist: 59, blow: [-55, 0, 59, 0] },
    anima_scarred_frostwalker: { file: 'anima_scarred_frostwalker.png', size: [157, 150], eye: [51, 17], hit: [85, 80], numUp: 75, waist: 75, eyeGlow: true, blow: [-14, 0, 114, 0] },
    ukai_cave_warden: { file: 'ukai_cave_warden.png', size: [162, 152], eye: [77, 17], hit: [90, 80], numUp: 76, waist: 76, blow: [-31, 0, 99, 0] },
    ukai_hollow_deepling: { file: 'ukai_hollow_deepling.png', size: [171, 146], eye: [46, 32], hit: [80, 75], numUp: 73, waist: 0, float: 12, blow: [-31, 0, 70, 28] },
    ukai_deep_vanguard: { file: 'ukai_deep_vanguard.png', size: [176, 164], eye: [81, 46], hit: [95, 85], numUp: 80, waist: 82, blow: [-62, 0, 90, 0] },
    estari_sublevel_warden: { file: 'estari_sublevel_warden.png', size: [170, 175], eye: [73, 26], hit: [80, 90], numUp: 80, waist: 87, eyeGlow: true, blow: [-38, 0, 95, 0] },
    estari_anima_conduit: { file: 'estari_anima_conduit.png', size: [113, 164], eye: [34, 62], hit: [45, 85], numUp: 80, waist: 0, float: 12, eyeGlow: true, blow: [-25, 0, 63, 25] },
    anima_scarred_excavator: { file: 'anima_scarred_excavator.png', size: [149, 152], eye: [55, 27], hit: [85, 80], numUp: 76, waist: 76, blow: [-7, 0, 61, 0] },
    estari_wellspring_warden: { file: 'estari_wellspring_warden.png', size: [182, 175], eye: [89, 33], hit: [95, 95], numUp: 80, waist: 87, blow: [-58, 0, 90, 0] },
    raw_anima_horror: { file: 'raw_anima_horror.png', size: [189, 160], eye: [65, 38], hit: [95, 80], numUp: 80, waist: 80, blow: [-26, 0, 99, 0] },
    estari_ruin_vanguard: { file: 'estari_ruin_vanguard.png', size: [198, 170], eye: [112, 31], hit: [110, 90], numUp: 80, waist: 85, over: 10, eyeGlow: true, blow: [-36, 0, 96, 0] },
    skyspire_lower_warden: { file: 'skyspire_lower_warden.png', size: [190, 178], eye: [63, 30], hit: [90, 100], numUp: 80, waist: 89, over: 8, eyeGlow: true, blow: [-50, 0, 128, 0] },
    society_remnant_battlemage: { file: 'society_remnant_battlemage.png', size: [168, 164], eye: [52, 27], hit: [75, 85], numUp: 80, waist: 82, blow: [-19, 0, 109, 0] },
    anima_horror_stalker: { file: 'anima_horror_stalker.png', size: [150, 118], eye: [15, 60], hit: [70, 60], numUp: 59, waist: 59, blow: [-57, 0, 52, 0] },
    skyspire_upper_sentinel: { file: 'skyspire_upper_sentinel.png', size: [219, 168], eye: [68, 38], hit: [95, 85], numUp: 80, waist: 84, over: 40, eyeGlow: true, blow: [-54, 0, 89, 0] },
    society_arcanist_prime: { file: 'society_arcanist_prime.png', size: [160, 168], eye: [70, 47], hit: [85, 85], numUp: 80, waist: 84, blow: [-12, 0, 102, 0] },
    anima_horror_ravager: { file: 'anima_horror_ravager.png', size: [179, 172], eye: [30, 46], hit: [80, 85], numUp: 80, waist: 86, blow: [-46, 0, 97, 0] },
    moonbridge_ward_sentinel: { file: 'moonbridge_ward_sentinel.png', size: [177, 184], eye: [116, 33], hit: [115, 95], numUp: 80, waist: 92, eyeGlow: true, blow: [-60, 0, 118, 0] },
    divine_race_initiate: { file: 'divine_race_initiate.png', size: [181, 172], eye: [107, 33], hit: [112, 90], numUp: 80, waist: 86, blow: [-34, 0, 90, 0] },
    moon_anima_stalker: { file: 'moon_anima_stalker.png', size: [210, 108], eye: [17, 49], hit: [80, 55], numUp: 54, waist: 54, over: 28, eyeGlow: true, blow: [-47, 0, 60, 0] },
    sanctum_ward_colossus: { file: 'sanctum_ward_colossus.png', size: [230, 182], eye: [54, 43], hit: [90, 85], numUp: 80, waist: 91, over: 30, eyeGlow: true, blow: [-106, 0, 87, 0] },
    divine_race_exemplar: { file: 'divine_race_exemplar.png', size: [211, 175], eye: [87, 39], hit: [95, 90], numUp: 80, waist: 87, over: 28, blow: [-62, 0, 72, 0] },
    moon_anima_devourer: { file: 'moon_anima_devourer.png', size: [206, 150], eye: [44, 36], hit: [90, 75], numUp: 75, waist: 75, over: 22, blow: [-62, 0, 94, 0] },
    ukai_deep_dweller: { file: 'ukai_deep_dweller.png', size: [281, 185], eye: [51, 67], hit: [95, 90], numUp: 80, waist: 92, over: 80, blow: [-45, 0, 72, 0] },
    estari_warden_prime: { file: 'estari_warden_prime.png', size: [304, 205], eye: [97, 46], hit: [100, 105], numUp: 80, waist: 102, over: 95, eyeGlow: true, blow: [-138, 0, 120, 0] },
    society_anima_horror: { file: 'society_anima_horror.png', size: [318, 190], eye: [49, 60], hit: [95, 95], numUp: 80, waist: 95, over: 110, eyeGlow: true, blow: [-91, 0, 120, 0] },
    eidas_ascendant: { file: 'eidas_ascendant.png', size: [187, 205], eye: [82, 40], hit: [92, 105], numUp: 80, waist: 0, float: 6, eyeGlow: true, blow: [-26, 0, 118, 13] }
  },
  arena: { file: 'colosseum.webp', light: [836, 130], centre: 836, ground: 765 },
  towns: {
    eldor: { file: 'eldor.webp', focus: '55% 45%' },
    jumak_village: { file: 'jumak_village.webp', focus: '55% 50%' },
    laik: { file: 'laik.webp', focus: '58% 45%' },
    saratus: { file: 'saratus.webp', focus: '50% 40%' },
    kastengard_vanguard_camp: { file: 'kastengard_vanguard_camp.webp', focus: '55% 60%' },
    kuraan_reclamation_camp: { file: 'kuraan_reclamation_camp.webp', focus: '58% 45%' },
    frosthold_waystation: { file: 'frosthold_waystation.webp', focus: '45% 45%' },
    skyspire_landing: { file: 'skyspire_landing.webp', focus: '60% 45%' }
  },
  companions: {
    comp_fire: { file: 'comp_fire.png', size: [102, 56], hit: [55, 24], numUp: 34, waist: 28, blow: [16, 105, 36, 0] },
    comp_water: { file: 'comp_water.png', size: [82, 86], hit: [50, 48], numUp: 42, waist: 0, float: 6, blow: [-6, 115, 52, 9] },
    comp_earth: { file: 'comp_earth.png', size: [75, 80], hit: [38, 42], numUp: 40, waist: 40, blow: [-1, 103, 48, 0] },
    comp_wind: { file: 'comp_wind.png', size: [76, 86], hit: [46, 48], numUp: 42, waist: 0, float: 10, blow: [-4, 102, 45, 19] }
  },
  // Keyed Race_Gender; an unknown value falls back to Human_Male.
  heroes: {
    Human_Male: { file: 'hero_human_male.png', size: [208, 152], hit: [100, 80], numUp: 62, waist: 76, cape: 72 },
    Human_Female: { file: 'hero_human_female.png', size: [202, 149], hit: [98, 78], numUp: 62, waist: 74, cape: 72 },
    Arkan_Male: { file: 'hero_arkan_male.png', size: [197, 156], hit: [96, 82], numUp: 62, waist: 78, cape: 68 },
    Arkan_Female: { file: 'hero_arkan_female.png', size: [199, 153], hit: [96, 80], numUp: 62, waist: 76, cape: 68 }
  },
  // Attack poses, in heroKeys order: middle of the feet, then the front hand (x, height above the ground).
  // 'none' is the hero without a class.
  strikes: {
    none: [[84, 229, 66], [86, 231, 68], [91, 234, 77], [92, 235, 77]],
    warrior: [[83, 220, 92], [82, 220, 92], [83, 220, 93], [82, 220, 92]],
    gladiator: [[78, 231, 86], [78, 230, 86], [78, 231, 87], [78, 231, 87]],
    crusader: [[92, 252, 100], [92, 253, 100], [92, 253, 100], [92, 252, 99]],
    shadowknight: [[102, 258, 110], [102, 258, 110], [102, 258, 110], [102, 259, 110]],
    paladin: [[88, 247, 62], [88, 247, 62], [88, 247, 62], [88, 247, 62]],
    berserker: [[86, 232, 64], [86, 232, 64], [86, 232, 64], [86, 232, 64]],
    mercenary: [[90, 236, 112], [89, 236, 112], [89, 236, 112], [90, 235, 110]],
    dragoon: [[86, 247, 88], [86, 246, 88], [86, 247, 88], [87, 247, 88]],
    thief: [[88, 207, 101], [88, 207, 100], [88, 207, 100], [88, 207, 100]],
    rogue: [[69, 187, 99], [69, 187, 100], [69, 187, 100], [69, 187, 100]],
    assassin: [[81, 228, 103], [80, 228, 103], [81, 228, 102], [81, 228, 103]],
    gambit: [[85, 246, 92], [88, 244, 92], [87, 247, 96], [92, 245, 96]],
    ranger: [[101, 191, 111], [101, 191, 112], [101, 191, 111], [101, 191, 112]],
    warden: [[84, 234, 112], [84, 234, 112], [84, 234, 112], [84, 234, 112]]
  },
  // Casting poses, in heroKeys order: middle of the feet, then the front hand (x, height above the ground).
  casts: {
    magician: [[90, 172, 117], [91, 172, 116], [90, 172, 116], [91, 172, 116]],
    wizard: [[92, 177, 118], [104, 189, 118], [93, 177, 118], [104, 189, 118]],
    sage: [[90, 169, 117], [90, 169, 117], [90, 169, 117], [90, 169, 117]],
    magus: [[94, 173, 114], [94, 172, 114], [94, 173, 114], [94, 173, 114]],
    conjurer: [[94, 191, 109], [94, 191, 109], [94, 191, 109], [94, 191, 109]],
    cleric: [[90, 177, 109], [93, 175, 109], [90, 177, 113], [96, 177, 113]],
    seer: [[96, 185, 104], [96, 185, 105], [96, 185, 104], [96, 185, 104]]
  },
  // What a spell of each Anima grade (and the Ranger's arrow) looks like in flight: shape, glow, and three tones from the middle out.
  spells: {
    Fire: { shape: 'orb', glow: '255,120,40', tones: ['#fff3c0', '#ffb03a', '#e2491c'] },
    Water: { shape: 'lance', glow: '70,150,255', tones: ['#eefaff', '#7cc8ff', '#2f6fd6'] },
    Earth: { shape: 'rock', glow: '200,140,70', tones: ['#d8b27c', '#96683c', '#523722'] },
    Wind: { shape: 'crescent', glow: '130,240,190', tones: ['#f2fff4', '#a4f0c4', '#4fae88'] },
    Light: { shape: 'star', glow: '255,226,130', tones: ['#ffffff', '#fff0b0', '#f0bc4a'] },
    Dark: { shape: 'orb', glow: '150,60,220', tones: ['#1a0a2c', '#5a2492', '#b06cf0'] },
    Star: { shape: 'star', glow: '150,170,255', tones: ['#ffffff', '#cfd8ff', '#8a92f0'] },
    Arrow: { shape: 'arrow', glow: '255,226,170', tones: ['#eef4ff', '#e0ae66', '#f0e6d0'] }
  },
  heroKeys: ['Human_Male', 'Human_Female', 'Arkan_Male', 'Arkan_Female'],
  heroClasses: {
    warrior: [[187, 153, 72], [186, 149, 71], [186, 156, 74], [186, 153, 74]],
    gladiator: [[181, 153, 80], [182, 149, 82], [179, 156, 78], [181, 153, 80]],
    crusader: [[207, 153, 92], [206, 149, 91], [207, 156, 94], [206, 153, 92]],
    shadowknight: [[226, 152, 101], [226, 149, 100], [226, 156, 103], [226, 153, 102]],
    berserker: [[192, 152, 83], [191, 149, 82], [193, 156, 86], [191, 153, 82]],
    paladin: [[197, 155, 96], [196, 154, 96], [196, 156, 96], [196, 154, 96]],
    warden: [[166, 153, 96], [166, 149, 95], [168, 156, 97], [168, 153, 98]],
    magician: [[190, 152, 84], [190, 149, 84], [189, 156, 86], [190, 153, 86]],
    wizard: [[190, 159, 90], [184, 159, 88], [184, 165, 88], [183, 166, 88]],
    sage: [[204, 153, 92], [203, 149, 91], [202, 156, 92], [203, 153, 93]],
    magus: [[211, 153, 90], [210, 149, 90], [211, 157, 90], [210, 153, 90]],
    conjurer: [[172, 152, 88], [172, 152, 88], [172, 156, 88], [172, 157, 88]],
    cleric: [[203, 153, 90], [201, 149, 88], [200, 156, 88], [200, 153, 88]],
    seer: [[158, 152, 92], [158, 149, 92], [158, 156, 92], [158, 153, 92]],
    thief: [[159, 152, 90], [157, 149, 90], [155, 156, 88], [156, 153, 88]],
    rogue: [[147, 153, 68], [141, 149, 63], [136, 156, 60], [143, 153, 66]],
    mercenary: [[208, 152, 92], [209, 149, 92], [209, 156, 94], [209, 153, 94]],
    gambit: [[204, 153, 86], [210, 150, 91], [207, 161, 90], [210, 161, 92]],
    assassin: [[204, 155, 92], [205, 154, 90], [203, 158, 93], [204, 155, 91]],
    ranger: [[188, 176, 91], [182, 175, 90], [190, 175, 92], [186, 175, 90]],
    dragoon: [[203, 152, 80], [203, 149, 80], [203, 156, 80], [204, 153, 81]]
  },
  // The small detail a Legendary class adds to any hero: [width, height] of legend_<classId>.png.
  // legendY: its height above the ground for a class whose own floating things are in the way.
  legends: { runeblade_of_kuraan: [44, 29], vaultbreaker: [34, 34], heir_of_the_echo: [40, 39] },
  legendY: { gambit: 97 }
};

window.Game = Game;
