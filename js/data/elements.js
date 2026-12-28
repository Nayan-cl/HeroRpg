// HeroRPG remake — elements of places and the weather (docs/SPEC-OILS-WEATHER.md section 5).

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.elements = {
  // [invented] section 3: the order used everywhere. Wind has no oil and no essence.
  grades: ['Fire', 'Water', 'Earth', 'Star', 'Light', 'Dark'],

  // [invented] section 5.
  weathers: {
    calm: { id: 'calm', name: 'Calm', up: [], down: [], essence: [] },
    rain: { id: 'rain', name: 'Rain', up: ['Water'], down: ['Fire'], essence: ['Water'] },
    storm: { id: 'storm', name: 'Storm', up: ['Star', 'Wind'], down: ['Earth'], essence: ['Star'] },
    heat: { id: 'heat', name: 'Dry heat', up: ['Fire', 'Earth'], down: ['Water'], essence: ['Fire', 'Earth'] },
    redmoon: { id: 'redmoon', name: 'Red moon', up: ['Dark'], down: ['Light'], essence: ['Dark'] },
    golden: { id: 'golden', name: 'Golden light', up: ['Light'], down: ['Dark'], essence: ['Light'] }
  },

  // [invented] section 5: home elements and the two weathers of each area. under: no open sky.
  areas: {
    kuraan_border_woods: { up: 'Earth', down: 'Wind', weathers: ['rain', 'redmoon'] },
    gares_riverbanks: { up: 'Star', down: 'Fire', weathers: ['rain', 'heat'] },
    northern_foothills: { up: 'Water', down: 'Earth', weathers: ['storm', 'golden'] },
    isle_of_juneros: { up: 'Light', down: 'Dark', weathers: ['rain', 'storm'] },
    kastengard_ruins: { up: 'Earth', down: 'Star', weathers: ['storm', 'redmoon'] },
    kastengard_deep: { up: 'Star', down: 'Light', weathers: ['redmoon', 'golden'], under: true },
    kuraan_fringe_woods: { up: 'Fire', down: 'Water', weathers: ['rain', 'heat'] },
    deep_kuraan: { up: 'Dark', down: 'Light', weathers: ['redmoon', 'golden'] },
    first_circle: { up: 'Light', down: 'Dark', weathers: ['storm', 'golden'] },
    majiku_border_steppe: { up: 'Earth', down: 'Water', weathers: ['storm', 'heat'] },
    highland_war_camps: { up: 'Fire', down: 'Water', weathers: ['heat', 'redmoon'] },
    glacial_approach: { up: 'Water', down: 'Fire', weathers: ['rain', 'golden'], names: { rain: 'Snow' } },
    ukai_undercaverns: { up: 'Earth', down: 'Light', weathers: ['storm', 'redmoon'], under: true },
    estari_sublevels: { up: 'Star', down: 'Water', weathers: ['storm', 'heat'], under: true },
    anima_wellspring: { up: 'Light', down: 'Earth', weathers: ['redmoon', 'golden'], under: true },
    skyspire_lower_spans: { up: 'Star', down: 'Earth', weathers: ['rain', 'storm'] },
    skyspire_upper_spans: { up: 'Light', down: 'Dark', weathers: ['storm', 'golden'] },
    moon_bridge: { up: 'Dark', down: 'Light', weathers: ['redmoon', 'golden'] },
    eidas_sanctum: { up: 'Star', down: 'Dark', weathers: ['storm', 'redmoon'] }
  }
};

window.Game = Game;
