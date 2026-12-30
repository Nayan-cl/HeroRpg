// HeroRPG remake — legendary beasts and places to discover (docs/SPEC-TRIP-EXPANSION.md sections 9 and 10). [invented]
//
// legends: { areaId, monsterId, signs: [three texts], trophy, trophyText } — one for each hunting area without a Lair.
// places:  areaId -> three { name, text }. A save keeps their index, so only append.

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.legends = [
  {
    areaId: 'plains_of_averast', monsterId: 'legend_greytusk',
    signs: [
      'A farm wall lies flat, and the hoofprints beside it are as wide as your hand.',
      'An old oak is stripped of bark to the height of your chest.',
      'A spearhead lies in the grass, bent double. It has been bent for years.'
    ],
    trophy: 'Greytusk’s Tusk', trophyText: 'Notched all along one side. The farmers of Averast say one notch for every fence.'
  },
  {
    areaId: 'saratus_plains', monsterId: 'legend_runaway',
    signs: [
      'A length of practice chain lies in the road, snapped at the third link.',
      'Square footprints walk in a perfect circle, over and over, and then leave it.',
      'A target dummy stands alone on a hill. It has been beaten to splinters, and set up again.'
    ],
    trophy: 'The Runaway’s Number Plate', trophyText: 'Academy property, unit eleven. Somebody has scratched a smile under the number.'
  },
  {
    areaId: 'kuraan_border_woods', monsterId: 'legend_pale_prowler',
    signs: [
      'White hair is caught in a thorn bush. The birds have not touched it for their nests.',
      'A Majiku camp, left in a hurry. The meat is still on the fire.',
      'A mask is nailed to a tree, facing the wrong way: a Majiku sign for "do not say its name".'
    ],
    trophy: 'Pale Pelt', trophyText: 'White as milk. Scouts of the Majiku lower their eyes when they see it.'
  },
  {
    areaId: 'gares_riverbanks', monsterId: 'legend_reed_mother',
    signs: [
      'A river barge lies on dry land, forty steps from the water.',
      'The reeds are pressed flat in one long, winding line.',
      'A shed scale floats past. You could eat your dinner from it.'
    ],
    trophy: 'Scale of the Reed Mother', trophyText: 'Green on one side and gold on the other. Riverfolk hang such a scale above the cradle.'
  },
  {
    areaId: 'kuraan_fringe_woods', monsterId: 'legend_briarback',
    signs: [
      'A bramble grows across the path that was not there this morning.',
      'Reclaimer armor hangs high in a thorn hedge, empty and still buckled.',
      'You sit down on a mossy stone to rest. It breathes, once.'
    ],
    trophy: 'Briarback’s Bloom', trophyText: 'One red flower, cut from between its shoulders. It has not wilted yet.'
  },
  {
    areaId: 'majiku_border_steppe', monsterId: 'legend_stormcrest',
    signs: [
      'A saddle lies on the steppe. The nearest horse track is a mile away.',
      'A feather as long as a lance stands upright in the ground.',
      'The lancers you see from afar all ride with their eyes on the sky.'
    ],
    trophy: 'Stormcrest Feather', trophyText: 'It hums before thunder. The host’s riders would not sleep under the same roof with it.'
  },
  {
    areaId: 'glacial_approach', monsterId: 'legend_whitemaw',
    signs: [
      'Under your boots, something long and dark keeps pace with you beneath the ice.',
      'A hole in the ice, wide as a cart. The edges are bitten, not broken.',
      'A sledge stands alone on the ice. The harness goes straight down.'
    ],
    trophy: 'Whitemaw’s Tooth', trophyText: 'Cold in every weather. Set in a cup of water, it makes ice.'
  },
  {
    areaId: 'estari_sublevels', monsterId: 'legend_unsealed',
    signs: [
      'A digging log on the wall counts the doors: one to forty-one. The last line only says "open".',
      'The same boot prints go down every corridor, and none of them comes back.',
      'A pick is buried to the handle in solid ward-stone.'
    ],
    trophy: 'Key to Door Forty-One', trophyText: 'It fits no lock you have found. You are glad of that.'
  },
  {
    areaId: 'skyspire_lower_spans', monsterId: 'legend_subject_nine',
    signs: [
      'A Society ledger lists nine subjects. Eight are signed off. Behind the ninth somebody wrote "destroyed", and then crossed it out.',
      'A cell door lies in the corridor. It was opened outward, through the wall.',
      'Claw marks on a table, small and careful. They are letters. They say "let me out".'
    ],
    trophy: 'Subject Nine’s Shackle', trophyText: 'Broken from the inside. There is a name on it, too worn to read.'
  },
  {
    areaId: 'moon_bridge', monsterId: 'legend_first_initiate',
    signs: [
      'A single line of footprints is worn into the bridge, deep as a bowl.',
      'A list of names is carved into the railing. The first has a line of its own.',
      'You hear somebody say good evening, politely, from a long way ahead.'
    ],
    trophy: 'The First Name', trophyText: 'A splinter of the railing with one name on it. Eidas wrote this one himself.'
  }
];

Game.Data.places = {
  plains_of_averast: [
    { name: 'The Milestone', text: 'It says "Eldor, 3". Somebody has carved below it: "Sit down. It is longer than you think."' },
    { name: 'The Kite Tree', text: 'Forty children’s kites hang in one old elm. The wind here never lets go of anything.' },
    { name: 'The Empty Plough', text: 'A plough stands in mid-furrow, rusted fast. The farmer went to war at Kuraan, and nobody had the heart to move it.' }
  ],
  estari_ruins: [
    { name: 'The Doorless Room', text: 'There is no way into this room but the hole that time made. A table, a chair, and dust in the shape of a book.' },
    { name: 'The Handprints', text: 'Hands pressed into the clay while it was wet, hundreds of them. The fingers are a little longer than yours.' },
    { name: 'The Listening Stone', text: 'Lay your ear against it and you hear water, very far below. The nearest river is a day’s walk away.' }
  ],
  kuraan_border_woods: [
    { name: 'The Scout’s Platform', text: 'Planks high in an oak, with a view of the Ju‘Mak road. Someone has cut a line for every cart that passed.' },
    { name: 'The Oruk Ring', text: 'Seven stones, each with a different tribe’s mark, all facing inward. The Oruk come here to not fight.' },
    { name: 'The Wisp’s Rest', text: 'A hollow stump, warm to the touch. Tired wisps come down from the Skyspire to glow here for a last while.' }
  ],
  gares_riverbanks: [
    { name: 'The Ferry Bell', text: 'You ring it out of habit. Nothing comes. Then, from the far bank, somebody rings back.' },
    { name: 'The Drowned Orchard', text: 'Apple trees stand in the river up to their branches. They still bear fruit, and herons do the harvest.' },
    { name: 'Flad’s First Camp', text: 'A rotten tent and a tin box of notes: "Day 40. The rubble MOVED. Must tell somebody. Must also buy bread. — F."' }
  ],
  saratus_plains: [
    { name: 'The Cadets’ Wall', text: 'Every class of the battlemage academy scratches its names here at night. The instructors’ names are on it too, near the bottom.' },
    { name: 'The Burnt Circle', text: 'Grass has not grown here since a duel two hundred years ago. A sign says who won. Another sign disagrees.' },
    { name: 'The Lantern Post', text: 'One lantern for those who are still on their way from Kuraan. The city has never let it go out.' }
  ],
  northern_foothills: [
    { name: 'The Climbers’ Cairn', text: 'Everyone who tries the Barrier leaves a stone. Nobody has ever come back for theirs.' },
    { name: 'The Warm Spring', text: 'Snow on every side, steam in the middle. Wolf tracks and ram tracks lie next to each other at the edge.' },
    { name: 'The Matriarch’s Cradle', text: 'A hollow lined with wool and old cloaks. Something very large once took great care here.' }
  ],
  isle_of_juneros: [
    { name: 'The Tide Chapel', text: 'At high tide it is under water. The benches are worn smooth, so people must have learned to hold their breath and their faith.' },
    { name: 'The Wrecked Ferry', text: 'The hull is full of schoolbooks. The settlers taught their children from the ones that dried.' },
    { name: 'The Settler’s Garden', text: 'Beans, roses and a painted fence, in the wind of the open sea. Nobody lives here. The beds are freshly raked.' }
  ],
  kastengard_ruins: [
    { name: 'The Long Table', text: 'Set for forty. The plates are clean, the wine has dried in the cups. They left between two courses.' },
    { name: 'The Wall of Names', text: 'Members of the Society of Modern Magic, in gold. One name has been cut out, down to the stone behind it.' },
    { name: 'The Child’s Drawing', text: 'The Skyspire in blue chalk, low on a wall, with a small figure waving from the top. "Papa", it says.' }
  ],
  kastengard_deep: [
    { name: 'The Unsent Letters', text: 'A drawer full of letters to the Council of Three, each politer than the last, all of them asking for more time.' },
    { name: 'The Quiet Engine', text: 'It has turned for three hundred years without a sound. You put a hand on it, and for a moment it slows down.' },
    { name: 'The Archivist’s Bed', text: 'A cot between the shelves, a candle, a cup. He never went home. In a way, he still has not.' }
  ],
  kuraan_fringe_woods: [
    { name: 'The Arkan Doorstep', text: 'Three steps and a threshold, and behind them only forest. The house was taken. The doorstep is swept.' },
    { name: 'The Double Grave', text: 'One stone, two names: an Arkan and a Majiku. Whoever buried them could not say who had won.' },
    { name: 'The Seed Store', text: 'Clay jars under a fallen roof, sealed with wax. Apple, plum, moonleaf. Somebody meant to come back and plant.' }
  ],
  deep_kuraan: [
    { name: 'The Oldest Tree', text: 'Twelve people could not reach around it. In the bark, higher than anyone could climb now, are the initials of two lovers.' },
    { name: 'The Lullaby Stone', text: 'A runestone that hums when the wind is right. Every Arkan child knows the tune. Few know where it comes from.' },
    { name: 'The Broken Drum', text: 'A Majiku war drum with its skin cut, on purpose, by its own drummer. The knife still lies beside it.' }
  ],
  first_circle: [
    { name: 'The Schoolroom', text: 'Small benches in a ring, and on the board half a sum. The answer is wrong. There was no time to put it right.' },
    { name: 'The Rune-Lamp Street', text: 'One lamp out of a hundred still burns. The stone wardens step around its light as if not to wake someone.' },
    { name: 'The Last Watch', text: 'A guard post with a full kit, folded and polished. A note says: "Relieved at dawn." Nobody signed for it.' }
  ],
  majiku_border_steppe: [
    { name: 'The Horse Graves', text: 'The Majiku bury their horses facing the sunrise, and their riders beside them, facing the horse.' },
    { name: 'The Wind Harp', text: 'Lances planted in a row and strung with gut. It played the host to sleep, and it still does its duty.' },
    { name: 'The Treaty Tent', text: 'Two chairs, one table, no blood. The ink pot is full. They came, they sat, and neither picked up the pen.' }
  ],
  highland_war_camps: [
    { name: 'The Cook’s Corner', text: 'The one warm spot in the whole camp. On the pot stands in three languages: "No weapons in the soup."' },
    { name: 'The Chieftain’s Chessboard', text: 'A game broken off in the middle. The side playing Averast is winning by a good way.' },
    { name: 'The Prisoners’ Wall', text: 'Marks for the days, then a row of flowers scratched between them, then no more marks. The gate stands open.' }
  ],
  glacial_approach: [
    { name: 'The Ice Ship', text: 'A ship with her sails set, frozen fast a hundred miles from any sea. The cabin lamp swings when you step aboard.' },
    { name: 'The Exiles’ Fire', text: 'A ring of soot on the ice. They burned their banners last. You can still see the pattern of the cloth.' },
    { name: 'The Blue Stair', text: 'Steps cut into the glacier, going down. Far below the ice a door is carved, with a wreath on it.' }
  ],
  ukai_undercaverns: [
    { name: 'The Hall of Echoes', text: 'Say your name and it comes back in an older voice. The Ukai greet their dead here, and wait for the answer.' },
    { name: 'The Mushroom Terrace', text: 'Rows and rows, pale blue, tended with small bone rakes. It smells of rain in a place that has never had any.' },
    { name: 'The Guest Room', text: 'A bed of human size, made up with clean sheets. The Ukai have never let anyone in. They have been ready all the same.' }
  ],
  estari_sublevels: [
    { name: 'The Map of Stars', text: 'The night sky, set in silver on the ceiling. There is no red moon on it.' },
    { name: 'The Dry Fountain', text: 'Coins at the bottom, from people who have been dust for an age. You add one. It seems rude not to.' },
    { name: 'The Clay Workshop', text: 'A row of unfinished husks sits along the wall. One of them has turned its head toward the door.' }
  ],
  anima_wellspring: [
    { name: 'The Council’s Seal', text: 'Three rings of three metals, and below them the ban, in every tongue. Someone has filed through all three.' },
    { name: 'The Glass Garden', text: 'Raw Anima has turned the moss to glass. It chimes when you walk, and it grows, a little, while you look at it.' },
    { name: 'The Pilgrims’ Shoes', text: 'Pairs of shoes stand in a neat row at the edge of the light. They go in, and none of them points out.' }
  ],
  skyspire_lower_spans: [
    { name: 'The Porter’s Desk', text: 'A guest book lies open. The last entry: "Eidas, runologist. Purpose of visit: the moon."' },
    { name: 'The Rooftop Bench', text: 'It looks out over Kastengard’s roofs. A plaque reads: "For those who stayed behind."' },
    { name: 'The Bird Room', text: 'Cages, all open, all empty. On the sill lies seed, and the pigeons that eat it are the great-grandchildren of the ones let go.' }
  ],
  skyspire_upper_spans: [
    { name: 'The Broken Railing', text: 'A gap, a scarf, and a very long view. On the scarf is a laundry mark of the Society’s kitchens.' },
    { name: 'The Observatory', text: 'The great lens points at the red moon. When you look, something on the other side is looking back through another.' },
    { name: 'The Resignation', text: 'A letter pinned to a laboratory door: "I will not do Subject Ten. — H." The door behind it was locked from both sides.' }
  ],
  moon_bridge: [
    { name: 'The Halfway Stone', text: 'On one side it says "Home". On the other side it says "Home" too.' },
    { name: 'The Falling Sea', text: 'From here the inland sea hangs above you like a ceiling. A ship crosses it, upside down, with lights on.' },
    { name: 'The Dropped Lantern', text: 'It burns on, floating a step beyond the railing. Three centuries of travellers have reached for it. The stone is worn there.' }
  ],
  eidas_sanctum: [
    { name: 'The Eldor Room', text: 'A small room with a wooden floor, a stove and a window that shows rain over Eldor. He built it from memory, and got the smell right.' },
    { name: 'The Failed Choir', text: 'Figures of moonstone, mouths open. He wanted them to sing. The only sound they learned is his name.' },
    { name: 'The First Rune', text: 'Framed on a wall, in a child’s clumsy hand: the rune for light. Below it: "Very good, Eidas. Try again."' }
  ]
};

window.Game = Game;
