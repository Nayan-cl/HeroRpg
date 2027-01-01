// Drawn battle scenes: which areas, monsters and heroes have art, and where things sit in the
// pictures (assets/scenes/). Presentation only — no combat number lives here.
// [invented] docs/SPEC-BATTLE-SCENE.md §4: every constant below.
//
// area:    file, light [x, y], centre x, all in backdrop pixels; wet (floor reflects);
//          ground (the row the hero stands on, as a share of the height; without it, upright: GROUND in js/ui/battlescene.js, wide: 0.9).
// monster: file, size [w, h], feet (x that stands on its place), eye [x, y], hit [x, y above the
//          ground], numUp (damage numbers above hit), waist (the part above it breathes), float
//          (pixels above the ground), all in sprite pixels; boss (stands on the giants' place);
//          eyeGlow (the eyes always glow, not only for a charge); blow [left edge next to the
//          standing picture, hand x, hand height, float] of the attack picture (_hit.png).
// companions: as a monster, without eye.
// arena:   the backdrop of every Colosseum fight, as an area.
// towns:   the picture on the town screen: file, focus (the part to keep in a narrow or flat frame, CSS object-position).
//          map makes the picture clickable (docs/SPEC-TOWN-MAP.md), all in picture pixels: size, hero (height of the hero
//          at start), start (where the hero stands first), far [y, how large the hero is there], places: per facility
//          type (back to front, the front one wins where two overlap) box [left, top, width, height] and path (from the square to the door).

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.battleScenes = {
  areas: {
    plains_of_averast: { file: 'plains_of_averast.webp', light: [907, 154], centre: 930 },
    kastengard_ruins: { file: 'kastengard_ruins.webp', light: [628, 138], centre: 800, wet: true },
    estari_ruins: { file: 'estari_ruins.webp', light: [925, 118], centre: 880 },
    kuraan_border_woods: { file: 'kuraan_border_woods.webp', light: [940, 40], centre: 900 },
    gares_riverbanks: { file: 'gares_riverbanks.webp', light: [909, 146], centre: 930 },
    saratus_plains: { file: 'saratus_plains.webp', light: [839, 112], centre: 860 },
    northern_foothills: { file: 'northern_foothills.webp', light: [715, 140], centre: 800 },
    isle_of_juneros: { file: 'isle_of_juneros.webp', light: [909, 151], centre: 900, wet: true },
    kastengard_deep: { file: 'kastengard_deep.webp', light: [892, 58], centre: 880, wet: true },
    kuraan_fringe_woods: { file: 'kuraan_fringe_woods.webp', light: [901, 102], centre: 900 },
    deep_kuraan: { file: 'deep_kuraan.webp', light: [737, 50], centre: 850 },
    first_circle: { file: 'first_circle.webp', light: [1060, 255], centre: 850 },
    majiku_border_steppe: { file: 'majiku_border_steppe.webp', light: [755, 178], centre: 820 },
    highland_war_camps: { file: 'highland_war_camps.webp', light: [842, 173], centre: 860 },
    glacial_approach: { file: 'glacial_approach.webp', light: [883, 143], centre: 860 },
    ukai_undercaverns: { file: 'ukai_undercaverns.webp', light: [1011, 30], centre: 880, wet: true },
    estari_sublevels: { file: 'estari_sublevels.webp', light: [962, 30], centre: 880 },
    anima_wellspring: { file: 'anima_wellspring.webp', light: [932, 120], centre: 900, wet: true },
    skyspire_lower_spans: { file: 'skyspire_lower_spans.webp', light: [906, 158], centre: 860, wet: true },
    skyspire_upper_spans: { file: 'skyspire_upper_spans.webp', light: [872, 155], centre: 860, wet: true },
    moon_bridge: { file: 'moon_bridge.webp', light: [891, 72], centre: 880, ground: 0.73 },
    eidas_sanctum: { file: 'eidas_sanctum.webp', light: [838, 177], centre: 838 }
  },
  monsters: {
    plains_field_rat: { file: 'plains_field_rat.png', size: [44, 24], feet: 20, eye: [6, 14], hit: [20, 12], numUp: 16, waist: 12, blow: [-14, 0, 17, 0] },
    plains_wild_boar: { file: 'plains_wild_boar.png', size: [54, 39], feet: 30, eye: [16, 21], hit: [30, 19], numUp: 22, waist: 19, blow: [-2, 0, 13, 0] },
    plains_cutpurse_vole: { file: 'plains_cutpurse_vole.png', size: [38, 21], feet: 16, eye: [7, 12], hit: [16, 10], numUp: 16, waist: 10, blow: [-10, 0, 9, 0] },
    plains_windrunner_kestrel: { file: 'plains_windrunner_kestrel.png', size: [50, 45], feet: 22, eye: [6, 27], hit: [22, 22], numUp: 25, waist: 0, float: 17, blow: [-7, 0, 24, 17] },
    plains_vermin_swarm: { file: 'plains_vermin_swarm.png', size: [52, 34], feet: 28, eye: [4, 23], hit: [28, 17], numUp: 19, waist: 17, blow: [-5, 0, 20, 0] },
    kastengard_custodian: { file: 'kastengard_custodian.png', size: [235, 190], feet: 105, eye: [56, 36], hit: [97, 55], numUp: 34, waist: 95, boss: true, eyeGlow: true, blow: [-5, 0, 5, 0] },
    kastengard_wardframe: { file: 'kastengard_wardframe.png', size: [54, 63], feet: 28, eye: [25, 12], hit: [28, 31], numUp: 34, waist: 31, eyeGlow: true, blow: [-22, 0, 36, 0] },
    kastengard_anima_wraith: { file: 'kastengard_anima_wraith.png', size: [57, 57], feet: 32, eye: [23, 15], hit: [32, 28], numUp: 31, waist: 0, float: 6, eyeGlow: true, blow: [-4, 0, 21, 6] },
    kastengard_society_remnant: { file: 'kastengard_society_remnant.png', size: [54, 59], feet: 30, eye: [14, 7], hit: [30, 29], numUp: 32, waist: 29, blow: [-11, 0, 35, 0] },
    kastengard_earthbound_sentinel: { file: 'kastengard_earthbound_sentinel.png', size: [63, 58], feet: 32, eye: [23, 15], hit: [32, 29], numUp: 31, waist: 29, blow: [-10, 0, 37, 0] },
    estari_loose_rubble: { file: 'estari_loose_rubble.png', size: [60, 54], feet: 33, eye: [30, 15], hit: [33, 27], numUp: 29, waist: 27, blow: [-5, 0, 28, 0] },
    estari_construct_sentinel: { file: 'estari_construct_sentinel.png', size: [54, 57], feet: 29, eye: [12, 17], hit: [29, 28], numUp: 31, waist: 28, eyeGlow: true, blow: [-11, 0, 30, 0] },
    estari_clay_husk: { file: 'estari_clay_husk.png', size: [50, 58], feet: 28, eye: [14, 14], hit: [28, 29], numUp: 31, waist: 29, blow: [-12, 0, 33, 0] },
    estari_anima_scavenger: { file: 'estari_anima_scavenger.png', size: [52, 42], feet: 30, eye: [6, 20], hit: [30, 21], numUp: 23, waist: 21, eyeGlow: true, blow: [-24, 0, 11, 0] },
    majiku_forest_scout: { file: 'majiku_forest_scout.png', size: [58, 47], feet: 32, eye: [14, 15], hit: [32, 23], numUp: 26, waist: 23, blow: [-7, 0, 28, 0] },
    majiku_war_shaman: { file: 'majiku_war_shaman.png', size: [64, 63], feet: 38, eye: [25, 20], hit: [38, 31], numUp: 34, waist: 31, blow: [-6, 0, 46, 0] },
    oruk_ravager: { file: 'oruk_ravager.png', size: [68, 62], feet: 45, eye: [25, 19], hit: [45, 31], numUp: 33, waist: 31, blow: [-8, 0, 17, 0] },
    majiku_beastmaster: { file: 'majiku_beastmaster.png', size: [67, 58], feet: 34, eye: [32, 15], hit: [34, 29], numUp: 31, waist: 29, blow: [-18, 0, 18, 0] },
    skyspire_wisp: { file: 'skyspire_wisp.png', size: [35, 34], feet: 18, eye: [8, 16], hit: [18, 17], numUp: 19, waist: 0, float: 14, eyeGlow: true, blow: [0, 0, 24, 14] },
    kuraan_prowler: { file: 'kuraan_prowler.png', size: [56, 30], feet: 28, eye: [6, 16], hit: [28, 15], numUp: 17, waist: 15, blow: [-26, 0, 15, 0] },
    kuraan_wind_spirit: { file: 'kuraan_wind_spirit.png', size: [45, 54], feet: 24, eye: [15, 15], hit: [24, 27], numUp: 29, waist: 0, float: 4, eyeGlow: true, blow: [-6, 0, 31, 4] },
    saratus_wardframe: { file: 'saratus_wardframe.png', size: [55, 51], feet: 28, eye: [22, 14], hit: [28, 25], numUp: 28, waist: 25, eyeGlow: true, blow: [-10, 0, 26, 0] },
    gares_river_stalker: { file: 'gares_river_stalker.png', size: [51, 32], feet: 26, eye: [8, 14], hit: [26, 16], numUp: 18, waist: 16, blow: [-10, 0, 22, 0] },
    gares_majiku_raider: { file: 'gares_majiku_raider.png', size: [60, 53], feet: 35, eye: [27, 15], hit: [35, 26], numUp: 29, waist: 26, blow: [-7, 0, 29, 0] },
    road_thief: { file: 'road_thief.png', size: [50, 48], feet: 28, eye: [13, 13], hit: [28, 24], numUp: 26, waist: 24, blow: [-14, 0, 26, 0] },
    road_thief_leader: { file: 'road_thief_leader.png', size: [57, 57], feet: 28, eye: [23, 9], hit: [28, 28], numUp: 31, waist: 28, blow: [-12, 0, 30, 0] },
    legend_greytusk: { file: 'legend_greytusk.png', size: [78, 48], feet: 42, eye: [21, 30], hit: [42, 24], numUp: 26, waist: 24, blow: [-34, 0, 30, 0] },
    legend_runaway: { file: 'legend_runaway.png', size: [84, 68], feet: 40, eye: [33, 14], hit: [40, 34], numUp: 34, waist: 34, eyeGlow: true, blow: [-43, 0, 37, 0] },
    legend_pale_prowler: { file: 'legend_pale_prowler.png', size: [73, 42], feet: 34, eye: [7, 23], hit: [34, 21], numUp: 23, waist: 21, blow: [-43, 0, 16, 0] },
    legend_reed_mother: { file: 'legend_reed_mother.png', size: [83, 80], feet: 41, eye: [37, 22], hit: [41, 40], numUp: 34, waist: 40, blow: [-29, 0, 41, 0] },
    legend_briarback: { file: 'legend_briarback.png', size: [66, 52], feet: 31, eye: [9, 34], hit: [31, 26], numUp: 28, waist: 26, blow: [-19, 0, 13, 0] },
    legend_stormcrest: { file: 'legend_stormcrest.png', size: [91, 74], feet: 45, eye: [33, 28], hit: [45, 37], numUp: 34, waist: 0, float: 14, blow: [-3, 0, 27, 14] },
    legend_whitemaw: { file: 'legend_whitemaw.png', size: [91, 60], feet: 43, eye: [18, 25], hit: [43, 30], numUp: 32, waist: 30, eyeGlow: true, blow: [-21, 0, 18, 0] },
    legend_unsealed: { file: 'legend_unsealed.png', size: [97, 83], feet: 45, eye: [48, 13], hit: [45, 41], numUp: 34, waist: 41, eyeGlow: true, blow: [-37, 0, 40, 0] },
    legend_subject_nine: { file: 'legend_subject_nine.png', size: [103, 84], feet: 48, eye: [33, 23], hit: [48, 42], numUp: 34, waist: 42, eyeGlow: true, blow: [-32, 0, 26, 0] },
    legend_first_initiate: { file: 'legend_first_initiate.png', size: [53, 90], feet: 26, eye: [25, 25], hit: [26, 45], numUp: 34, waist: 45, eyeGlow: true, blow: [-42, 0, 38, 0] },
    gares_anima_touched_heron: { file: 'gares_anima_touched_heron.png', size: [62, 61], feet: 24, eye: [16, 9], hit: [24, 30], numUp: 33, waist: 30, eyeGlow: true, blow: [-22, 0, 29, 0] },
    gares_current_wraith: { file: 'gares_current_wraith.png', size: [60, 52], feet: 33, eye: [18, 12], hit: [33, 26], numUp: 28, waist: 0, float: 7, eyeGlow: true, blow: [0, 0, 29, 7] },
    gares_bog_adder: { file: 'gares_bog_adder.png', size: [41, 38], feet: 20, eye: [12, 6], hit: [20, 19], numUp: 21, waist: 19, blow: [-14, 0, 14, 0] },
    gares_shellback: { file: 'gares_shellback.png', size: [62, 45], feet: 33, eye: [7, 19], hit: [33, 22], numUp: 25, waist: 22, blow: [-12, 0, 33, 0] },
    gares_torrent_naga: { file: 'gares_torrent_naga.png', size: [61, 58], feet: 30, eye: [15, 18], hit: [30, 29], numUp: 31, waist: 29, blow: [-8, 0, 33, 0] },
    juneros_riptide_hunter: { file: 'juneros_riptide_hunter.png', size: [47, 49], feet: 26, eye: [8, 12], hit: [26, 24], numUp: 27, waist: 24, blow: [-10, 0, 33, 0] },
    foothills_frost_ram: { file: 'foothills_frost_ram.png', size: [60, 41], feet: 34, eye: [14, 27], hit: [34, 20], numUp: 23, waist: 20, blow: [-21, 0, 27, 0] },
    foothills_barrier_wolf: { file: 'foothills_barrier_wolf.png', size: [51, 32], feet: 25, eye: [9, 14], hit: [25, 16], numUp: 18, waist: 16, blow: [-17, 0, 14, 0] },
    foothills_stoneback_giant: { file: 'foothills_stoneback_giant.png', size: [98, 100], feet: 60, eye: [21, 29], hit: [60, 50], numUp: 34, waist: 50, blow: [-13, 0, 53, 0] },
    foothills_ridge_hound: { file: 'foothills_ridge_hound.png', size: [51, 29], feet: 26, eye: [5, 6], hit: [26, 14], numUp: 17, waist: 14, blow: [-18, 0, 13, 0] },
    foothills_gale_harrier: { file: 'foothills_gale_harrier.png', size: [48, 52], feet: 25, eye: [9, 33], hit: [25, 26], numUp: 28, waist: 0, float: 15, blow: [-7, 0, 25, 15] },
    juneros_tidewalker: { file: 'juneros_tidewalker.png', size: [64, 46], feet: 30, eye: [10, 17], hit: [30, 23], numUp: 25, waist: 23, eyeGlow: true, blow: [-21, 0, 19, 0] },
    juneros_drowned_settler: { file: 'juneros_drowned_settler.png', size: [54, 57], feet: 27, eye: [19, 16], hit: [27, 28], numUp: 31, waist: 28, blow: [-15, 0, 23, 0] },
    juneros_coral_warden: { file: 'juneros_coral_warden.png', size: [61, 62], feet: 28, eye: [25, 25], hit: [28, 31], numUp: 33, waist: 31, blow: [-16, 0, 29, 0] },
    juneros_reefstalker: { file: 'juneros_reefstalker.png', size: [74, 38], feet: 34, eye: [8, 17], hit: [34, 19], numUp: 21, waist: 19, blow: [-17, 0, 12, 0] },
    estari_ruin_warden: { file: 'estari_ruin_warden.png', size: [144, 148], feet: 78, eye: [61, 19], hit: [70, 55], numUp: 34, waist: 74, boss: true, eyeGlow: true, blow: [-22, 0, 3, 0] },
    foothills_matriarch: { file: 'foothills_matriarch.png', size: [170, 129], feet: 72, eye: [32, 53], hit: [64, 55], numUp: 34, waist: 64, boss: true, eyeGlow: true, blow: [52, 0, 8, 0] },
    juneros_leviathan: { file: 'juneros_leviathan.png', size: [201, 231], feet: 102, eye: [41, 53], hit: [94, 55], numUp: 34, waist: 115, boss: true, eyeGlow: true, blow: [-44, 0, 73, 0] },
    vault_anima_construct: { file: 'vault_anima_construct.png', size: [89, 83], feet: 46, eye: [37, 18], hit: [46, 41], numUp: 34, waist: 41, eyeGlow: true, blow: [-18, 0, 48, 0] },
    vault_runic_horror: { file: 'vault_runic_horror.png', size: [54, 50], feet: 29, eye: [22, 17], hit: [29, 25], numUp: 27, waist: 0, float: 6, eyeGlow: true, blow: [-3, 0, 33, 6] },
    vault_forsaken_archivist: { file: 'vault_forsaken_archivist.png', size: [67, 60], feet: 39, eye: [34, 11], hit: [39, 30], numUp: 32, waist: 30, blow: [-5, 0, 45, 0] },
    majiku_reclaimer_knight: { file: 'majiku_reclaimer_knight.png', size: [72, 60], feet: 44, eye: [36, 16], hit: [44, 30], numUp: 32, waist: 30, blow: [-6, 0, 27, 0] },
    kuraan_bramble_stalker: { file: 'kuraan_bramble_stalker.png', size: [66, 43], feet: 34, eye: [7, 25], hit: [34, 21], numUp: 24, waist: 21, blow: [-26, 0, 21, 0] },
    anima_scarred_revenant: { file: 'anima_scarred_revenant.png', size: [50, 55], feet: 30, eye: [14, 12], hit: [30, 27], numUp: 30, waist: 27, blow: [-6, 0, 31, 0] },
    majiku_deepwood_witch: { file: 'majiku_deepwood_witch.png', size: [62, 64], feet: 35, eye: [26, 23], hit: [35, 32], numUp: 34, waist: 32, blow: [-17, 0, 37, 0] },
    kuraan_hollow_wraith: { file: 'kuraan_hollow_wraith.png', size: [65, 54], feet: 32, eye: [16, 15], hit: [32, 27], numUp: 29, waist: 0, float: 5, eyeGlow: true, blow: [-6, 0, 38, 5] },
    majiku_ironclad_vanguard: { file: 'majiku_ironclad_vanguard.png', size: [86, 77], feet: 41, eye: [36, 15], hit: [41, 38], numUp: 34, waist: 38, blow: [-28, 0, 54, 0] },
    majiku_steppe_lancer: { file: 'majiku_steppe_lancer.png', size: [81, 68], feet: 46, eye: [44, 16], hit: [46, 34], numUp: 34, waist: 34, blow: [-10, 0, 37, 0] },
    highland_ridgehawk: { file: 'highland_ridgehawk.png', size: [52, 53], feet: 25, eye: [5, 31], hit: [25, 26], numUp: 29, waist: 0, float: 14, blow: [-7, 0, 24, 14] },
    anima_scarred_highlander: { file: 'anima_scarred_highlander.png', size: [73, 61], feet: 46, eye: [31, 13], hit: [46, 30], numUp: 33, waist: 30, blow: [-14, 0, 22, 0] },
    majiku_hostcaller_shaman: { file: 'majiku_hostcaller_shaman.png', size: [62, 62], feet: 30, eye: [30, 19], hit: [30, 31], numUp: 33, waist: 31, blow: [-7, 0, 37, 0] },
    highland_hollow_stormwraith: { file: 'highland_hollow_stormwraith.png', size: [55, 49], feet: 29, eye: [24, 15], hit: [29, 24], numUp: 27, waist: 0, float: 5, blow: [-4, 0, 33, 5] },
    majiku_hostguard_vanguard: { file: 'majiku_hostguard_vanguard.png', size: [69, 62], feet: 46, eye: [44, 24], hit: [46, 31], numUp: 33, waist: 31, blow: [-7, 0, 27, 0] },
    eidas_echo: { file: 'eidas_echo.png', size: [114, 144], feet: 53, eye: [43, 28], hit: [45, 55], numUp: 34, waist: 0, boss: true, float: 4, eyeGlow: true, blow: [-34, 0, 40, 4] },
    majiku_warlord: { file: 'majiku_warlord.png', size: [218, 167], feet: 111, eye: [78, 42], hit: [103, 55], numUp: 34, waist: 83, boss: true, eyeGlow: true, blow: [-3, 0, 9, 0] },
    first_circle_warden: { file: 'first_circle_warden.png', size: [60, 65], feet: 27, eye: [28, 18], hit: [27, 32], numUp: 34, waist: 32, eyeGlow: true, blow: [-31, 0, 26, 0] },
    hollow_runecutter: { file: 'hollow_runecutter.png', size: [63, 58], feet: 34, eye: [32, 15], hit: [34, 29], numUp: 31, waist: 29, eyeGlow: true, blow: [-17, 0, 26, 0] },
    wellroot_creeper: { file: 'wellroot_creeper.png', size: [63, 63], feet: 30, eye: [18, 12], hit: [30, 31], numUp: 34, waist: 31, blow: [-16, 0, 38, 0] },
    first_circle_ringkeeper: { file: 'first_circle_ringkeeper.png', size: [185, 167], feet: 111, eye: [103, 41], hit: [103, 55], numUp: 34, waist: 83, boss: true, eyeGlow: true, blow: [-7, 0, 6, 0] },
    majiku_ridge_chieftain: { file: 'majiku_ridge_chieftain.png', size: [152, 165], feet: 64, eye: [55, 53], hit: [56, 55], numUp: 34, waist: 82, boss: true, blow: [-38, 0, 20, 0] },
    majiku_frost_exile: { file: 'majiku_frost_exile.png', size: [65, 62], feet: 28, eye: [29, 24], hit: [28, 31], numUp: 33, waist: 31, blow: [-22, 0, 27, 0] },
    glacial_frost_stalker: { file: 'glacial_frost_stalker.png', size: [62, 45], feet: 30, eye: [14, 24], hit: [30, 22], numUp: 25, waist: 22, blow: [-30, 0, 22, 0] },
    anima_scarred_frostwalker: { file: 'anima_scarred_frostwalker.png', size: [58, 57], feet: 33, eye: [20, 11], hit: [33, 28], numUp: 31, waist: 28, eyeGlow: true, blow: [-11, 0, 40, 0] },
    ukai_cave_warden: { file: 'ukai_cave_warden.png', size: [67, 58], feet: 34, eye: [31, 10], hit: [34, 29], numUp: 31, waist: 29, blow: [-16, 0, 34, 0] },
    ukai_hollow_deepling: { file: 'ukai_hollow_deepling.png', size: [65, 55], feet: 32, eye: [16, 15], hit: [32, 27], numUp: 30, waist: 0, float: 5, blow: [-7, 0, 30, 5] },
    ukai_deep_vanguard: { file: 'ukai_deep_vanguard.png', size: [66, 62], feet: 38, eye: [29, 18], hit: [38, 31], numUp: 33, waist: 31, blow: [-22, 0, 30, 0] },
    estari_sublevel_warden: { file: 'estari_sublevel_warden.png', size: [80, 72], feet: 41, eye: [31, 20], hit: [41, 36], numUp: 34, waist: 36, eyeGlow: true, blow: [-11, 0, 33, 0] },
    estari_anima_conduit: { file: 'estari_anima_conduit.png', size: [38, 64], feet: 19, eye: [11, 24], hit: [19, 32], numUp: 34, waist: 0, float: 5, eyeGlow: true, blow: [-8, 0, 13, 5] },
    anima_scarred_excavator: { file: 'anima_scarred_excavator.png', size: [60, 57], feet: 36, eye: [27, 18], hit: [36, 28], numUp: 31, waist: 28, blow: [-3, 0, 17, 0] },
    estari_wellspring_warden: { file: 'estari_wellspring_warden.png', size: [87, 75], feet: 50, eye: [42, 26], hit: [50, 37], numUp: 34, waist: 37, blow: [-16, 0, 35, 0] },
    raw_anima_horror: { file: 'raw_anima_horror.png', size: [80, 65], feet: 44, eye: [28, 15], hit: [44, 32], numUp: 34, waist: 32, blow: [-7, 0, 32, 0] },
    estari_ruin_vanguard: { file: 'estari_ruin_vanguard.png', size: [86, 69], feet: 54, eye: [47, 19], hit: [54, 34], numUp: 34, waist: 34, eyeGlow: true, blow: [-8, 0, 35, 0] },
    skyspire_lower_warden: { file: 'skyspire_lower_warden.png', size: [82, 82], feet: 42, eye: [25, 20], hit: [42, 41], numUp: 34, waist: 41, eyeGlow: true, blow: [-18, 0, 40, 0] },
    society_remnant_battlemage: { file: 'society_remnant_battlemage.png', size: [64, 64], feet: 34, eye: [18, 19], hit: [34, 32], numUp: 34, waist: 32, blow: [-5, 0, 33, 0] },
    anima_horror_stalker: { file: 'anima_horror_stalker.png', size: [59, 50], feet: 30, eye: [6, 25], hit: [30, 25], numUp: 27, waist: 25, blow: [-32, 0, 18, 0] },
    skyspire_upper_sentinel: { file: 'skyspire_upper_sentinel.png', size: [93, 70], feet: 44, eye: [34, 21], hit: [44, 35], numUp: 34, waist: 35, eyeGlow: true, blow: [-16, 0, 31, 0] },
    society_arcanist_prime: { file: 'society_arcanist_prime.png', size: [60, 64], feet: 27, eye: [17, 26], hit: [27, 32], numUp: 34, waist: 32, blow: [-8, 0, 38, 0] },
    anima_horror_ravager: { file: 'anima_horror_ravager.png', size: [82, 72], feet: 44, eye: [15, 19], hit: [44, 36], numUp: 34, waist: 36, blow: [-12, 0, 37, 0] },
    moonbridge_ward_sentinel: { file: 'moonbridge_ward_sentinel.png', size: [82, 80], feet: 54, eye: [42, 22], hit: [54, 40], numUp: 34, waist: 40, eyeGlow: true, blow: [-20, 0, 43, 0] },
    divine_race_initiate: { file: 'divine_race_initiate.png', size: [78, 68], feet: 47, eye: [40, 25], hit: [47, 34], numUp: 34, waist: 34, blow: [-9, 0, 30, 0] },
    moon_anima_stalker: { file: 'moon_anima_stalker.png', size: [68, 42], feet: 34, eye: [6, 19], hit: [34, 21], numUp: 23, waist: 21, eyeGlow: true, blow: [-32, 0, 20, 0] },
    sanctum_ward_colossus: { file: 'sanctum_ward_colossus.png', size: [104, 85], feet: 52, eye: [29, 17], hit: [52, 42], numUp: 34, waist: 42, eyeGlow: true, blow: [-32, 0, 39, 0] },
    divine_race_exemplar: { file: 'divine_race_exemplar.png', size: [80, 64], feet: 36, eye: [32, 16], hit: [36, 32], numUp: 34, waist: 32, blow: [-22, 0, 28, 0] },
    moon_anima_devourer: { file: 'moon_anima_devourer.png', size: [82, 64], feet: 38, eye: [18, 15], hit: [38, 32], numUp: 34, waist: 32, blow: [-20, 0, 36, 0] },
    ukai_deep_dweller: { file: 'ukai_deep_dweller.png', size: [167, 192], feet: 101, eye: [37, 31], hit: [93, 55], numUp: 34, waist: 96, boss: true, blow: [-23, 0, 12, 0] },
    estari_warden_prime: { file: 'estari_warden_prime.png', size: [228, 207], feet: 102, eye: [94, 57], hit: [94, 55], numUp: 34, waist: 103, boss: true, eyeGlow: true, blow: [-31, 0, 5, 0] },
    society_anima_horror: { file: 'society_anima_horror.png', size: [186, 192], feet: 99, eye: [41, 38], hit: [91, 55], numUp: 34, waist: 96, boss: true, eyeGlow: true, blow: [-39, 0, 26, 0] },
    eidas_ascendant: { file: 'eidas_ascendant.png', size: [195, 187], feet: 98, eye: [95, 38], hit: [90, 55], numUp: 34, waist: 0, boss: true, float: 3, eyeGlow: true, blow: [-29, 0, 13, 3] }
  },
  // People met on a hunting trip who are not fought (docs/SPEC-TRIP-EXPANSION.md section 8).
  folk: {
    road_merchant: { file: 'road_merchant.png', size: [58, 70], feet: 26 }
  },
  arena: { file: 'colosseum.webp', light: [836, 130], centre: 836 },
  towns: {
    eldor: { file: 'town_eldor.webp', focus: '50% 45%', map: {
      size: [1356, 904], hero: 115, start: [680, 770], far: [342, 0.66],
      places: {
        vault: { box: [172, 130, 275, 200], path: [[680, 715], [680, 500], [680, 342], [310, 338]] },
        academy: { box: [558, 22, 256, 308], path: [[680, 715], [680, 500], [680, 342]] },
        shrine: { box: [952, 120, 238, 225], path: [[680, 715], [680, 500], [680, 342], [1065, 346]] },
        synthesis: { box: [300, 378, 246, 222], path: [[680, 715], [500, 650], [438, 602]] },
        inn: { box: [815, 330, 250, 268], path: [[680, 715], [840, 650], [913, 600]] },
        shop: { box: [28, 452, 345, 333], path: [[680, 715], [450, 760], [335, 748]] },
        tavern: { box: [980, 460, 353, 335], path: [[680, 715], [950, 770], [1075, 748]] }
      }
    } },
    jumak_village: { file: 'town_jumak_village.webp', focus: '50% 45%', map: {
      size: [1440, 960], hero: 115, start: [702, 770], far: [370, 0.66],
      places: {
        vault: { box: [190, 132, 282, 232], path: [[702, 710], [730, 580], [730, 378], [336, 370]] },
        academy: { box: [584, 10, 282, 352], path: [[702, 710], [730, 580], [730, 378]] },
        inn: { box: [982, 62, 272, 312], path: [[702, 710], [832, 620], [1022, 460], [1090, 378]] },
        shop: { box: [35, 463, 377, 310], path: [[702, 710], [472, 750], [317, 758]] },
        tavern: { box: [974, 438, 458, 362], path: [[702, 710], [902, 755], [1092, 758]] }
      }
    } },
    laik: { file: 'town_laik.webp', focus: '50% 45%', map: {
      size: [1440, 960], hero: 115, start: [686, 770], far: [360, 0.66],
      places: {
        exchange: { box: [168, 136, 280, 245], path: [[686, 710], [466, 570], [366, 420], [338, 385]] },
        vault: { box: [582, 150, 276, 202], path: [[686, 710], [716, 540], [713, 360]] },
        inn: { box: [988, 85, 258, 302], path: [[686, 710], [976, 550], [1086, 415], [1098, 387]] },
        shop: { box: [64, 445, 370, 340], path: [[686, 710], [506, 770], [326, 768]] },
        tavern: { box: [931, 470, 435, 338], path: [[686, 710], [876, 760], [1061, 752]] }
      }
    } },
    saratus: { file: 'town_saratus.webp', focus: '50% 45%', map: {
      size: [1440, 960], hero: 115, start: [717, 795], far: [356, 0.66],
      places: {
        academy: { box: [424, 10, 254, 340], path: [[717, 735], [717, 560], [692, 435], [564, 356]] },
        shrine: { box: [816, 98, 280, 262], path: [[717, 735], [717, 560], [752, 435], [956, 364]] },
        vault: { box: [107, 358, 388, 240], path: [[717, 735], [472, 650], [347, 594]] },
        inn: { box: [992, 335, 250, 272], path: [[717, 735], [962, 665], [1115, 608]] },
        shop: { box: [55, 595, 343, 268], path: [[717, 735], [482, 830], [292, 862]] },
        tavern: { box: [988, 598, 418, 298], path: [[717, 735], [932, 810], [1184, 850]] }
      }
    } },
    kastengard_vanguard_camp: { file: 'town_kastengard_vanguard_camp.webp', focus: '50% 45%', map: {
      size: [1536, 1024], hero: 130, start: [768, 890], far: [462, 0.66],
      places: {
        inn: { box: [180, 155, 485, 312], path: [[768, 820], [745, 680], [465, 462]] },
        academy: { box: [890, 76, 480, 402], path: [[768, 820], [800, 670], [1130, 470]] },
        shop: { box: [28, 505, 594, 336], path: [[768, 820], [600, 850], [420, 808]] },
        tavern: { box: [860, 528, 650, 344], path: [[768, 820], [1000, 850], [1075, 825]] }
      }
    } },
    kuraan_reclamation_camp: { file: 'town_kuraan_reclamation_camp.webp', focus: '50% 45%', map: {
      size: [1536, 1024], hero: 125, start: [770, 850], far: [392, 0.66],
      places: {
        inn: { box: [245, 98, 365, 314], path: [[770, 780], [770, 660], [600, 555], [560, 485], [440, 412]] },
        academy: { box: [650, 30, 308, 374], path: [[770, 780], [770, 660], [745, 560], [815, 460], [808, 400]] },
        vault: { box: [1030, 130, 360, 262], path: [[770, 780], [770, 660], [870, 620], [1090, 470], [1222, 392]] },
        tavern: { box: [48, 426, 492, 336], path: [[770, 780], [560, 765], [385, 730]] },
        shop: { box: [1018, 474, 462, 312], path: [[770, 780], [960, 775], [1150, 778]] }
      }
    } },
    frosthold_waystation: { file: 'town_frosthold_waystation.webp', focus: '50% 45%', map: {
      size: [1536, 1024], hero: 115, start: [660, 880], far: [298, 0.66],
      places: {
        vault: { box: [162, 118, 406, 280], path: [[675, 800], [745, 630], [785, 490], [715, 420], [620, 378], [432, 376]] },
        shrine: { box: [585, 90, 247, 214], path: [[675, 800], [745, 630], [800, 490], [815, 440], [850, 370], [716, 298]] },
        academy: { box: [1100, 38, 340, 386], path: [[675, 800], [745, 630], [800, 490], [815, 440], [905, 395], [1050, 420], [1190, 455], [1272, 428]] },
        exchange: { box: [400, 345, 335, 250], path: [[675, 800], [715, 655], [600, 590]] },
        inn: { box: [868, 262, 330, 322], path: [[675, 800], [755, 660], [965, 650], [1012, 586]] },
        shop: { box: [40, 520, 514, 344], path: [[675, 800], [590, 860], [425, 815]] },
        tavern: { box: [868, 560, 615, 358], path: [[675, 800], [800, 900], [1080, 862]] }
      },
      fronts: [
        { base: 585, shape: [[345, 560], [352, 520], [400, 440], [500, 385], [550, 372], [556, 347], [596, 356], [634, 345], [640, 372], [622, 388], [690, 430], [722, 500], [745, 560], [745, 585]] },
        { base: 584, shape: [[868, 560], [905, 500], [985, 325], [972, 275], [990, 262], [1016, 290], [1045, 260], [1066, 282], [1035, 320], [1105, 390], [1165, 480], [1205, 560], [1190, 584]] }
      ]
    } },
    skyspire_landing: { file: 'town_skyspire_landing.webp', focus: '50% 45%', map: {
      size: [1440, 960], hero: 105, start: [719, 790], far: [342, 0.66],
      places: {
        academy: { box: [208, 37, 240, 300], path: [[719, 730], [719, 515], [719, 352], [332, 342]] },
        colosseum: { box: [464, 26, 516, 306], path: [[719, 730], [719, 515], [719, 352]] },
        shrine: { box: [1040, 95, 256, 250], path: [[719, 730], [719, 515], [719, 352], [1012, 360], [1166, 348]] },
        vault: { box: [214, 363, 263, 197], path: [[719, 730], [512, 660], [358, 568]] },
        inn: { box: [876, 296, 220, 290], path: [[719, 730], [882, 640], [969, 588]] },
        shop: { box: [52, 510, 360, 307], path: [[719, 730], [512, 770], [317, 788]] },
        tavern: { box: [992, 482, 395, 342], path: [[719, 730], [932, 770], [1124, 770]] }
      },
      fronts: [
        { base: 586, shape: [[897, 392], [957, 315], [995, 325], [995, 296], [1026, 296], [1026, 345], [1098, 382], [1090, 400], [1090, 586], [917, 586], [917, 390]] }
      ]
    } }
  },
  companions: {
    comp_fire: { file: 'comp_fire.png', size: [41, 26], feet: 23, hit: [23, 13], numUp: 16, waist: 13, blow: [9, 40, 15, 0] },
    comp_water: { file: 'comp_water.png', size: [31, 34], feet: 16, hit: [16, 17], numUp: 19, waist: 0, float: 3, blow: [-1, 40, 21, 3] },
    comp_earth: { file: 'comp_earth.png', size: [34, 34], feet: 16, hit: [16, 17], numUp: 19, waist: 17, blow: [1, 40, 18, 0] },
    comp_wind: { file: 'comp_wind.png', size: [29, 34], feet: 14, hit: [14, 17], numUp: 19, waist: 0, float: 4, blow: [-3, 40, 20, 4] }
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
  // Four pictures per class ('none' is the hero without one), in this order.
  heroKeys: ['Human_Male', 'Human_Female', 'Arkan_Male', 'Arkan_Female'],
  // These classes cast (second picture _cast.png), all others strike (_hit.png).
  casters: ['magician', 'wizard', 'sage', 'magus', 'conjurer', 'cleric', 'seer'],
  // [width, height, middle of the feet; second picture: middle of the feet, front hand x, its height above the ground]
  heroes: {
    none: [[62, 55, 30, 26, 66, 26], [62, 53, 30, 26, 66, 26], [63, 56, 29, 26, 67, 26], [63, 56, 28, 25, 66, 26]],
    warrior: [[60, 56, 28, 31, 74, 26], [59, 55, 28, 30, 74, 26], [60, 59, 28, 30, 74, 26], [59, 56, 28, 30, 74, 26]],
    gladiator: [[56, 56, 27, 26, 67, 27], [56, 53, 28, 26, 67, 27], [56, 57, 27, 26, 67, 27], [56, 56, 28, 26, 67, 27]],
    crusader: [[49, 54, 26, 23, 68, 26], [49, 52, 26, 22, 67, 26], [49, 56, 26, 23, 68, 26], [49, 53, 26, 22, 67, 26]],
    shadowknight: [[66, 53, 42, 26, 72, 25], [66, 51, 42, 27, 71, 24], [66, 56, 42, 26, 72, 25], [66, 55, 42, 27, 72, 25]],
    berserker: [[65, 56, 28, 27, 76, 20], [65, 54, 28, 27, 76, 20], [64, 58, 28, 27, 76, 20], [65, 57, 28, 27, 76, 20]],
    paladin: [[65, 57, 34, 26, 72, 23], [65, 54, 34, 26, 72, 23], [65, 57, 34, 26, 72, 23], [65, 54, 34, 26, 72, 23]],
    mercenary: [[61, 54, 27, 25, 70, 29], [61, 53, 27, 24, 70, 29], [61, 56, 28, 25, 70, 29], [61, 54, 27, 25, 70, 29]],
    dragoon: [[58, 55, 25, 24, 68, 23], [58, 54, 25, 24, 69, 23], [58, 56, 25, 24, 68, 24], [59, 55, 26, 24, 68, 23]],
    thief: [[58, 55, 30, 28, 66, 27], [58, 55, 30, 28, 66, 27], [58, 57, 30, 28, 66, 27], [58, 56, 30, 28, 66, 27]],
    rogue: [[59, 56, 28, 24, 68, 28], [59, 55, 28, 26, 69, 28], [59, 59, 28, 26, 69, 28], [59, 58, 28, 26, 69, 28]],
    assassin: [[64, 57, 32, 28, 73, 29], [65, 57, 34, 28, 73, 29], [64, 59, 34, 28, 73, 29], [65, 59, 34, 29, 74, 28]],
    gambit: [[62, 59, 26, 25, 75, 27], [62, 59, 26, 24, 74, 27], [62, 59, 26, 24, 74, 27], [62, 59, 26, 24, 74, 27]],
    ranger: [[68, 60, 34, 32, 67, 34], [68, 60, 34, 32, 67, 34], [68, 61, 34, 32, 67, 34], [68, 60, 34, 32, 67, 34]],
    warden: [[55, 55, 28, 25, 69, 30], [55, 53, 28, 25, 69, 30], [55, 58, 28, 25, 68, 29], [55, 55, 28, 25, 68, 29]],
    magician: [[73, 56, 34, 36, 68, 36], [73, 55, 34, 36, 68, 36], [73, 59, 34, 36, 68, 36], [73, 57, 34, 35, 67, 36]],
    wizard: [[63, 56, 30, 32, 59, 32], [63, 55, 30, 32, 59, 33], [63, 58, 30, 32, 59, 33], [63, 57, 30, 32, 59, 33]],
    sage: [[68, 55, 33, 34, 63, 35], [68, 53, 34, 34, 62, 37], [68, 55, 33, 34, 63, 35], [68, 55, 34, 34, 62, 37]],
    magus: [[71, 54, 31, 30, 60, 34], [71, 52, 31, 30, 60, 34], [71, 56, 30, 30, 59, 34], [71, 54, 30, 30, 59, 34]],
    conjurer: [[53, 56, 28, 29, 62, 32], [53, 54, 28, 29, 62, 32], [53, 58, 28, 29, 62, 32], [53, 58, 28, 29, 62, 32]],
    cleric: [[68, 56, 32, 32, 60, 31], [68, 54, 32, 32, 60, 31], [67, 58, 30, 32, 60, 31], [68, 55, 32, 32, 60, 31]],
    seer: [[56, 56, 31, 34, 60, 34], [56, 54, 32, 34, 60, 34], [56, 57, 32, 34, 60, 34], [56, 56, 32, 34, 60, 34]]
  },
  // The small detail a Legendary class adds to any hero: [width, height] of legend_<classId>.png.
  legends: { runeblade_of_kuraan: [23, 15], vaultbreaker: [19, 19], heir_of_the_echo: [20, 21] }
};

window.Game = Game;
