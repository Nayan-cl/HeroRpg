// HeroRPG remake — quests that start on a hunting trip (docs/SPEC-TRIP-EXPANSION.md section 2). [invented]
// Loaded after data/quests.js, whose list these quests join.
//
// roadEvents: { id, areaId, levelMin, title, text, choices: [{ questId, label, needs?: [itemId, ...] }] }
//   The hero meets each event once, on a trip in areaId, and the choice decides which quest begins. `needs`: one of
//   these items is handed over with the choice, the first one the hero carries.
// Both quests of an event have `road: <event id>`, the same reward and no Training Points. No tavern offers them.
// Their giver is where they are turned in.

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.roadEvents = [
  {
    id: 'torn_letter', areaId: 'kuraan_border_woods', levelMin: 6,
    title: 'A torn letter',
    text: 'Half a letter is pinned to a tree by a Majiku arrow. The paper is stained, but the name on it is clear: Militia Captain Dorwen, Ju‘Mak Village.',
    choices: [
      { questId: 'road_letter_deliver', label: 'Deliver it unread' },
      { questId: 'road_letter_read', label: 'Read it' }
    ]
  },
  {
    id: 'wounded_trader', areaId: 'gares_riverbanks', levelMin: 9,
    title: 'A wounded trader',
    text: 'A trader sits against a broken cart, one hand pressed to their side. "Raiders," they say. "They took the goods and left me the wheel."',
    choices: [
      { questId: 'road_trader_help', label: 'Give a healing potion',
        needs: ['potion_minor_healing', 'potion_healing', 'potion_greater_healing', 'potion_riverbank_elixir'] },
      { questId: 'road_trader_chase', label: 'Go after the raiders' }
    ]
  },
  {
    id: 'shepherds_whistle', areaId: 'northern_foothills', levelMin: 13,
    title: 'A whistle in the snow',
    text: 'A bone whistle lies in the snow. You blow it, and from somewhere above the pass another whistle answers.',
    choices: [
      { questId: 'road_whistle_follow', label: 'Follow the sound' },
      { questId: 'road_whistle_ask', label: 'Ask in town who lost it' }
    ]
  },
  {
    id: 'drowned_bell', areaId: 'isle_of_juneros', levelMin: 19,
    title: 'The drowned bell',
    text: 'A child stands barefoot at the waterline. "Grandmother says our village had a bell," they tell you. "It is still down there. I hear it when the tide turns."',
    choices: [
      { questId: 'road_bell_return', label: 'Bring the bell back to the living' },
      { questId: 'road_bell_leave', label: 'Let the bell stay with the dead' }
    ]
  },
  {
    id: 'surveyors_map', areaId: 'kastengard_ruins', levelMin: 26,
    title: 'One piece of a map',
    text: 'A surveyor’s satchel hangs from a broken lamp. The surveyor is gone. Inside is a map of Kastengard, or a third of one.',
    choices: [
      { questId: 'road_map_sell', label: 'Take it to the Vanguard Camp' },
      { questId: 'road_map_find', label: 'Look for the other two pieces' }
    ]
  },
  {
    id: 'the_deserter', areaId: 'majiku_border_steppe', levelMin: 51,
    title: 'The deserter',
    text: 'A Majiku lancer steps out of the grass, looks at you for a long moment, and lays down his weapon. "I am done with the Chieftain’s war," he says.',
    choices: [
      { questId: 'road_deserter_release', label: 'Let him go' },
      { questId: 'road_deserter_listen', label: 'Hear what he knows' }
    ]
  },
  {
    id: 'frozen_messenger', areaId: 'glacial_approach', levelMin: 61,
    title: 'The frozen messenger',
    text: 'A Crown messenger sits upright in the ice, one arm around a sealed case. By the cut of the uniform, they have waited here since the first winter of the campaign.',
    choices: [
      { questId: 'road_messenger_finish', label: 'Finish the route' },
      { questId: 'road_messenger_open', label: 'Break the seal' }
    ]
  },
  {
    id: 'unfinished_ward', areaId: 'skyspire_lower_spans', levelMin: 81,
    title: 'The unfinished ward',
    text: 'A ward-stone stands on the span, half its runes cut and the chisel still beside it. The last rune ends in the middle of a stroke. The stone is warm.',
    choices: [
      { questId: 'road_ward_complete', label: 'Finish the runes' },
      { questId: 'road_ward_break', label: 'Break the stone' }
    ]
  }
];

Game.Data.quests = Game.Data.quests.concat([

  // ---------- The torn letter ----------
  {
    id: 'road_letter_deliver', road: 'torn_letter', name: 'The Torn Letter',
    giver: { areaId: 'jumak_village', npc: 'Militia Captain Dorwen' },
    levelMin: 6,
    intro: 'You fold the letter away unread. Whoever pinned it to that tree is still looking for the other half, and will not like who has this one.',
    steps: [{ kind: 'kill', monsterId: 'majiku_forest_scout', count: 3 }],
    rewards: { gold: 90, xp: 110, items: ['potion_healing'] },
    completionText: 'Dorwen reads it twice, then holds it over the candle. "You didn’t look? Good. Then only two people know which road the winter grain takes." The captain counts out your pay.'
  },
  {
    id: 'road_letter_read', road: 'torn_letter', name: 'The Torn Letter',
    giver: { areaId: 'jumak_village', npc: 'Militia Captain Dorwen' },
    levelMin: 6,
    intro: 'It tells of supplies the militia hid in these woods, and of prowlers that have found the smell of them. The place is described well enough.',
    steps: [
      { kind: 'touch', tokens: [{ areaId: 'kuraan_border_woods', label: 'Hidden Supplies', verb: 'Open it',
        text: 'You pull the branches aside. The crates are whole, with the militia’s mark on every lid.' }] },
      { kind: 'kill', monsterId: 'kuraan_prowler', count: 2 }
    ],
    rewards: { gold: 90, xp: 110, items: ['potion_healing'] },
    completionText: '"You read a letter with my name on it," Dorwen says. Then the captain looks at the crates behind you. "And brought back what three patrols could not. We will call that even."'
  },

  // ---------- The wounded trader ----------
  {
    id: 'road_trader_help', road: 'wounded_trader', name: 'The Wounded Trader',
    giver: { areaId: 'laik', npc: 'Trader Maren' },
    levelMin: 9,
    intro: 'The trader drinks, breathes, and gives you a name: Maren. "I can walk to Laik. But the cart has to follow, and there are stalkers all along that bank."',
    steps: [{ kind: 'kill', monsterId: 'gares_river_stalker', count: 3 }],
    rewards: { gold: 110, xp: 140, items: ['crystal_energy_shard'] },
    completionText: 'Maren’s cart stands in the yard with a new wheel. "I sell on the road, not in shops," the trader says. "If you meet me out there again, you will not pay what others pay."'
  },
  {
    id: 'road_trader_chase', road: 'wounded_trader', name: 'The Wounded Trader',
    giver: { areaId: 'laik', npc: 'Trader Maren' },
    levelMin: 9,
    intro: 'The trail is easy to follow: spilled flour, cart grease, Majiku boots. "Laik," the trader calls after you. "Ask for Maren!"',
    steps: [{ kind: 'kill', monsterId: 'gares_majiku_raider', count: 3 }],
    rewards: { gold: 110, xp: 140, items: ['crystal_energy_shard'] },
    completionText: 'Maren goes through the sacks, one arm in a sling, and laughs at the last one. "They stole my stock and carried it halfway to town for me. Here. Your part of it."'
  },

  // ---------- The shepherd's whistle ----------
  {
    id: 'road_whistle_follow', road: 'shepherds_whistle', name: 'The Shepherd’s Whistle',
    giver: { areaId: 'laik', npc: 'Shepherd Oswin' },
    levelMin: 13,
    intro: 'The answer comes again, weaker. Between you and the sound, something else has heard it too.',
    steps: [
      { kind: 'kill', monsterId: 'foothills_barrier_wolf', count: 2 },
      { kind: 'touch', tokens: [{ areaId: 'northern_foothills', label: 'Snowed-in Shepherd', verb: 'Dig them out',
        text: 'You dig until your hands are numb. An old shepherd looks up at you and holds out a hand for the whistle.' }] }
    ],
    rewards: { gold: 190, xp: 240, items: ['potion_greater_healing'] },
    completionText: 'Oswin sits by the fire in Laik with both feet in warm water. "Forty years I have blown that whistle for lost sheep," the shepherd says. "First time somebody came for me."'
  },
  {
    id: 'road_whistle_ask', road: 'shepherds_whistle', name: 'The Shepherd’s Whistle',
    giver: { areaId: 'laik', npc: 'Shepherd Oswin' },
    levelMin: 13,
    intro: 'A whistle like this has an owner, and a hill you do not know is no place to follow a sound. Somebody in Laik will know the carving.',
    steps: [
      { kind: 'visit', areaId: 'laik' },
      { kind: 'kill', monsterId: 'foothills_ridge_hound', count: 3 }
    ],
    rewards: { gold: 190, xp: 240, items: ['potion_greater_healing'] },
    completionText: '"My brother’s," Oswin says at once. "He came down by the other path, cross and cold. The hounds had chased him off this one." You are sat down, fed and paid before you can say no.'
  },

  // ---------- The drowned bell ----------
  {
    id: 'road_bell_return', road: 'drowned_bell', name: 'The Drowned Bell',
    giver: { areaId: 'saratus', npc: 'Settler Ysolt' },
    levelMin: 19,
    intro: 'The child points to where the water is darkest. The drowned still walk there at low tide, and they do not like to be robbed.',
    steps: [
      { kind: 'kill', monsterId: 'juneros_drowned_settler', count: 2 },
      { kind: 'touch', tokens: [{ areaId: 'isle_of_juneros', label: 'Sunken Bell Tower', verb: 'Raise the bell',
        text: 'The bell comes up green and silent. Then the wind takes it, and the whole bay hears one clear note.' }] }
    ],
    rewards: { gold: 270, xp: 350, items: ['crystal_pure_anima'] },
    completionText: 'Ysolt lays both hands on the bronze. "My mother rang this for weddings," she says. "It will hang over the harbour. The living need to know the hour more than the dead do."'
  },
  {
    id: 'road_bell_leave', road: 'drowned_bell', name: 'The Drowned Bell',
    giver: { areaId: 'saratus', npc: 'Settler Ysolt' },
    levelMin: 19,
    intro: '"Then make sure nobody else takes it," the child says. Riptide Hunters have been diving at the old tower for days.',
    steps: [{ kind: 'kill', monsterId: 'juneros_riptide_hunter', count: 3 }],
    rewards: { gold: 270, xp: 350, items: ['crystal_pure_anima'] },
    completionText: 'Ysolt is quiet for a while. "Then it still rings for them," she says at last. "I would have sold it for rope and nails, you know. It is better that you found it."'
  },

  // ---------- Three pieces of a map ----------
  {
    id: 'road_map_sell', road: 'surveyors_map', name: 'Three Pieces of a Map',
    giver: { areaId: 'kastengard_vanguard_camp', npc: 'Quartermaster Hale' },
    levelMin: 26,
    intro: 'Your piece shows one gallery, and four wardframes drawn in a neat hand. The camp will pay more for a gallery that is empty.',
    steps: [{ kind: 'kill', monsterId: 'kastengard_wardframe', count: 4 }],
    rewards: { gold: 380, xp: 500, items: ['crystal_bclass_2'] },
    completionText: 'Hale copies your piece onto the camp’s great map and rubs out four small crosses. "One gallery we can sleep in," the quartermaster says. "You have no idea what that is worth out here."'
  },
  {
    id: 'road_map_find', road: 'surveyors_map', name: 'Three Pieces of a Map',
    giver: { areaId: 'kastengard_vanguard_camp', npc: 'Quartermaster Hale' },
    levelMin: 26,
    intro: 'On the back, in the same neat hand: "One with me. One where the sentinels sleep. One sent home to Juneros, in case."',
    steps: [
      { kind: 'touch', tokens: [
        { areaId: 'kastengard_ruins', label: 'Second Piece', verb: 'Take it',
          text: 'It is folded into a sentinel’s stone fist, as if the sentinel had been asked to look after it.' },
        { areaId: 'isle_of_juneros', label: 'Third Piece', verb: 'Take it',
          text: 'The last piece hangs framed in an empty cottage, above a table set for one.' }
      ] },
      { kind: 'kill', monsterId: 'kastengard_earthbound_sentinel', count: 1 }
    ],
    rewards: { gold: 380, xp: 500, items: ['crystal_bclass_2'] },
    completionText: 'The three pieces meet without a gap. Hale reads the name in the corner and takes off his cap. "Surveyor Linde. We stopped looking in the spring." He hangs the map where the whole camp can see it.'
  },

  // ---------- The deserter ----------
  {
    id: 'road_deserter_release', road: 'the_deserter', name: 'The Deserter',
    giver: { areaId: 'kuraan_reclamation_camp', npc: 'Scout-Sergeant Brielle' },
    levelMin: 51,
    intro: 'He nods once and is gone. A minute later you hear hooves. The host sends riders after its own, and they have seen you with him.',
    steps: [{ kind: 'kill', monsterId: 'majiku_steppe_lancer', count: 4 }],
    rewards: { gold: 950, xp: 1500, items: ['crystal_dclass_1'] },
    completionText: '"You let one walk," Brielle says. It is not a question. She looks at the broken lances you brought. "And stopped four who would have made him an example. Next week there will be more like him."'
  },
  {
    id: 'road_deserter_listen', road: 'the_deserter', name: 'The Deserter',
    giver: { areaId: 'kuraan_reclamation_camp', npc: 'Scout-Sergeant Brielle' },
    levelMin: 51,
    intro: 'He draws in the dust with one finger: a cairn, a hawk, a hole in the ground. "Their orders lie there," he says. "The hawks watch it. I fed them for six years."',
    steps: [
      { kind: 'kill', monsterId: 'highland_ridgehawk', count: 2 },
      { kind: 'touch', tokens: [{ areaId: 'majiku_border_steppe', label: 'Lancers’ Cairn', verb: 'Look under the stones',
        text: 'Under the third stone lies an oilskin, and in it the marching orders of a whole wing.' }] }
    ],
    rewards: { gold: 950, xp: 1500, items: ['crystal_dclass_1'] },
    completionText: 'Brielle reads the orders standing up, then sits down and reads them again. "Three patrols of mine were going to be in that valley," she says. "Whoever he is, he can have a tent and a hot meal."'
  },

  // ---------- The frozen messenger ----------
  {
    id: 'road_messenger_finish', road: 'frozen_messenger', name: 'The Frozen Messenger',
    giver: { areaId: 'kuraan_reclamation_camp', npc: 'Camp Clerk Aldous' },
    levelMin: 61,
    intro: 'The case is addressed to the Reclamation Camp, seal unbroken. The way back is watched: exiles have been following your steps since the ridge.',
    steps: [{ kind: 'kill', monsterId: 'majiku_frost_exile', count: 4 }],
    rewards: { gold: 1150, xp: 1850, items: ['crystal_eclass_1'] },
    completionText: 'Aldous enters it in the great book: received, eleven months late, seal whole. Then the clerk opens a drawer and takes out a pension form. "There is a family in Eldor," he says. "Now I can send this."'
  },
  {
    id: 'road_messenger_open', road: 'frozen_messenger', name: 'The Frozen Messenger',
    giver: { areaId: 'kuraan_reclamation_camp', npc: 'Camp Clerk Aldous' },
    levelMin: 61,
    intro: 'It is an order to leave a supply cache on the ice for the next column. The next column never knew. The place is marked, and it is not far.',
    steps: [
      { kind: 'touch', tokens: [{ areaId: 'glacial_approach', label: 'Buried Cache', verb: 'Dig it out',
        text: 'Blankets, oil, bread like stone. Enough for forty people, one winter too late. The next forty will find it.' }] },
      { kind: 'kill', monsterId: 'glacial_frost_stalker', count: 2 }
    ],
    rewards: { gold: 1150, xp: 1850, items: ['crystal_eclass_1'] },
    completionText: '"You broke a Crown seal," Aldous says, and dips his pen. After some thought he writes: seal damaged by frost. "The column that leaves tomorrow will be glad of your curiosity."'
  },

  // ---------- The unfinished ward ----------
  {
    id: 'road_ward_complete', road: 'unfinished_ward', name: 'The Unfinished Ward',
    giver: { areaId: 'frosthold_waystation', npc: 'Anima-Warden Yulei' },
    levelMin: 81,
    intro: 'The missing strokes are easy to guess. The stone wants Anima to set, and there is only one kind of thing up here that is full of it.',
    steps: [
      { kind: 'kill', monsterId: 'anima_horror_stalker', count: 2 },
      { kind: 'touch', tokens: [{ areaId: 'skyspire_lower_spans', label: 'Ward-Stone', verb: 'Cut the last rune',
        text: 'The last rune closes. The warmth goes out of the stone, and the wind on the span drops to nothing.' }] }
    ],
    rewards: { gold: 1550, xp: 2350, items: ['crystal_gclass_1'] },
    completionText: 'Yulei draws your rune in the frost on the window and looks at it for a long time. "That is a door-ward," she says. "Somebody was shutting something in. I am glad you finished the sentence."'
  },
  {
    id: 'road_ward_break', road: 'unfinished_ward', name: 'The Unfinished Ward',
    giver: { areaId: 'frosthold_waystation', npc: 'Anima-Warden Yulei' },
    levelMin: 81,
    intro: 'The stone cracks at the first blow, and somewhere below you a dozen others go dark. The Society’s battlemages will want to know who did that.',
    steps: [{ kind: 'kill', monsterId: 'society_remnant_battlemage', count: 4 }],
    rewards: { gold: 1550, xp: 2350, items: ['crystal_gclass_1'] },
    completionText: '"So that is why the lower wards went out," Yulei says. She turns a splinter of the stone over in her hand. "They were feeding on the wellspring. You have saved us a year of asking politely."'
  }
]);

window.Game = Game;
