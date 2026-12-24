// Drawn battle scenes: which areas, monsters and heroes have art, and where things sit in the
// pictures (assets/scenes/). Presentation only — no combat number lives here.
// [invented] docs/SPEC-BATTLE-SCENE.md §4: every constant below.
//
// area:    file, light [x, y], centre x, ground y — all in backdrop pixels.
// monster: file, size [w, h], eye [x, y], hit [x, y above the ground], numUp, waist, float
//          (pixels above the ground) — all in sprite pixels.
// hero:    file, size, hit, numUp, waist, cape (columns left of this sway).

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.battleScenes = {
  areas: {
    plains_of_averast: { file: 'plains_of_averast.jpg', light: [907, 154], centre: 930, ground: 690 }
  },
  monsters: {
    plains_field_rat: { file: 'plains_field_rat.png', size: [122, 68], eye: [18, 41], hit: [42, 34], numUp: 36, waist: 44 },
    plains_wild_boar: { file: 'plains_wild_boar.png', size: [166, 97], eye: [27, 53], hit: [54, 54], numUp: 54, waist: 60 },
    plains_cutpurse_vole: { file: 'plains_cutpurse_vole.png', size: [112, 58], eye: [20, 33], hit: [40, 30], numUp: 34, waist: 38 },
    plains_windrunner_kestrel: { file: 'plains_windrunner_kestrel.png', size: [150, 111], eye: [11, 72], hit: [55, 50], numUp: 66, waist: 0, float: 38 },
    plains_vermin_swarm: { file: 'plains_vermin_swarm.png', size: [166, 93], eye: [14, 63], hit: [60, 45], numUp: 52, waist: 58 }
  },
  // Keyed Race_Gender; an unknown value falls back to Human_Male.
  heroes: {
    Human_Male: { file: 'hero_human_male.png', size: [208, 152], hit: [100, 80], numUp: 62, waist: 76, cape: 72 },
    Human_Female: { file: 'hero_human_female.png', size: [202, 149], hit: [98, 78], numUp: 62, waist: 74, cape: 72 },
    Arkan_Male: { file: 'hero_arkan_male.png', size: [197, 156], hit: [96, 82], numUp: 62, waist: 78, cape: 68 },
    Arkan_Female: { file: 'hero_arkan_female.png', size: [199, 153], hit: [96, 80], numUp: 62, waist: 76, cape: 68 }
  }
};

window.Game = Game;
