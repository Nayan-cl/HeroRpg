// HeroRPG remake — the hero's own note about each monster, shown once it is Mastered
// (docs/SPEC-HUNTERS-NOTES.md section 3). [invented]
// One for every monster in js/data/monsters.js, in the words of a hero of any race and class.

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.hunterNotes = {
  // Averast and Saratus
  plains_field_rat: 'My first fight, if anyone asks, was against a wolf. It was not. It was one of these.',
  plains_windrunner_kestrel: 'It took my hat, circled once, and dropped it. I was not worth keeping.',
  plains_cutpurse_vole: 'I followed one home. It had eleven buttons, a spoon and somebody’s wedding ring. I left the buttons.',
  plains_wild_boar: 'It runs in a straight line and is sorry afterwards. I know people like that.',
  plains_vermin_swarm: 'You do not beat it. You talk it into being many small problems again.',
  saratus_wardframe: 'It bows before it swings. After a dozen of them I caught myself bowing back.',

  // Estari Ruins
  estari_loose_rubble: 'It always falls down the same way, as if it is trying to become the wall again.',
  estari_construct_sentinel: 'It lets you pass if you walk out of the ruins backwards. I found that out by being afraid.',
  estari_clay_husk: 'There is a thumbprint in the clay behind its knee. Somebody made this one with care.',
  estari_anima_scavenger: 'Its teeth glow. At night you can see exactly how close it is, which does not help.',
  estari_ruin_warden: 'When it fell, every stone in the ruins settled at once, like a house going to bed.',

  // Kuraan Border Woods
  majiku_forest_scout: 'If you see one, there were two. The other is already telling somebody.',
  majiku_war_shaman: 'I asked what the words of the curse mean. The answer was "go home". That is all it says.',
  skyspire_wisp: 'It hums. After a while I hummed along, and for a moment neither of us was fighting.',
  kuraan_prowler: 'It follows the raiders, and I followed it. We both ate better for it.',
  kuraan_wind_spirit: 'I wrote down what it whispers. Three pages. It is a list of everyone who has walked here.',
  majiku_beastmaster: 'The beasts wait for the whistle even when there is nobody left to blow it. I opened the gate for them.',
  oruk_ravager: 'It shouts so you will run. I have stopped running, and now it looks worried.',

  // Gares Riverbanks
  gares_river_stalker: 'The reeds move with the wind. When they move against it, step back.',
  gares_majiku_raider: 'They know the river better than the ferrymen do. One of them corrected my knots.',
  gares_anima_touched_heron: 'It stands so still that a smaller heron had built a nest beside it.',
  gares_current_wraith: 'Give it a cup of clean water and it hesitates. I do not know what it remembers.',
  gares_bog_adder: 'It is not hiding. It is comfortable. The mistake is always ours.',
  gares_shellback: 'I hit it for an hour. It opened one eye. I think that counted as a conversation.',
  gares_torrent_naga: 'The water goes flat just before she throws it. By then you should already be somewhere else.',

  // Northern Barrier Foothills
  foothills_frost_ram: 'They always charge downhill. Stand above one and it only looks at you, deeply offended.',
  foothills_barrier_wolf: 'The howling stops just before they come. It is the quiet you have to listen for.',
  foothills_stoneback_giant: 'I ate my lunch against a warm rock. The rock was not a rock. I will bring a shorter lunch next time.',
  foothills_gale_harrier: 'It never strikes on the first pass. The first pass is to see which way you fall.',
  foothills_ridge_hound: 'One barks from the ridge while the others come up behind you. Never look at the one that barks.',
  foothills_matriarch: 'The wolves did not flee when she fell. They sat down in the snow, all of them, and let me pass.',

  // Isle of Juneros
  juneros_tidewalker: 'It comes in with the tide and leaves with it. I have started to plan my dinners the same way.',
  juneros_reefstalker: 'The militia wear its scales. I wonder how it feels to be attacked by your own cousin’s coat.',
  juneros_riptide_hunter: 'You only ever see where it was. Strike at where you would like it least.',
  juneros_coral_warden: 'The shrine has offerings on it: shells, a ring, a child’s shoe. She guards what the sea keeps.',
  juneros_drowned_settler: 'This one still had a door key. I tried it on every house along the shore. One opened.',
  juneros_leviathan: 'The fishermen asked how big it was. I pointed at the island.',

  // Ruins of Kastengard and the Deep Vaults
  kastengard_wardframe: 'It asks for a pass. Three hundred years, and it is still hoping that somebody has one.',
  kastengard_anima_wraith: 'It puts out torches because it wants to see. We must look very bright to it.',
  kastengard_earthbound_sentinel: 'Every one of them has a name scratched under the left foot. This one was called Bertram.',
  kastengard_society_remnant: 'It finished its sentence before it attacked me. The sentence was about filing.',
  kastengard_custodian: 'Behind it was a broom, worn down to the stick. It had kept the hall clean for whoever came back.',
  vault_anima_construct: 'Dust lay on its shoulders as thick as snow. It had not moved once in three centuries, until me.',
  vault_runic_horror: 'Do not read it. I know it is made of writing. Do not read it.',
  vault_forsaken_archivist: 'My name is in the archive now, neatly, under "Visitors, hostile". I am the only entry.',
  eidas_echo: 'It asked me what year it was. I told it. It was quiet for a long time, and then it began again.',

  // Kuraan Fringe Woods and Deep Kuraan
  majiku_reclaimer_knight: 'He marks each tree he loses with a cut. The cuts are neater than ours.',
  kuraan_bramble_stalker: 'If the blackberries look very good, look again.',
  anima_scarred_revenant: 'It still turned its head when a comrade called its name. That was the hard part.',
  majiku_deepwood_witch: 'She talks to somebody over your shoulder. Do not turn around. I did. They were not pleased either.',
  kuraan_hollow_wraith: 'It searches the same hollow tree every night. I looked inside. There is nothing there, and it knows.',
  majiku_ironclad_vanguard: 'All that iron, and a flower pressed inside the breastplate. I put it back.',
  majiku_warlord: 'His maps had every one of our camps on them, and the names of our dead. He had been counting too.',

  // The First Circle
  first_circle_warden: 'I walked a round behind it once, just to see. It slowed down a little, so I could keep up.',
  hollow_runecutter: 'The ring he cuts is perfect. He looks at it, shakes his head, and starts again.',
  wellroot_creeper: 'It bleeds light. It took me a week to get the glow out of my boots.',
  first_circle_ringkeeper: 'I told him he was relieved. I said it three times, in proper form. The third time, he put down the chain.',

  // Majiku Border Steppe and Highland War-Camps
  majiku_steppe_lancer: 'The horse knows the patrol by heart. I met it later, alone, riding the border on time.',
  highland_ridgehawk: 'Its shadow comes first. If the grass goes dark on a clear day, lie down.',
  anima_scarred_highlander: 'He holds the reins of a horse that is not there. He is very gentle with it.',
  majiku_hostcaller_shaman: 'She calls, and the whole ridge answers. For one breath I wanted to answer too.',
  highland_hollow_stormwraith: 'My hair stood on end for two days. The camp cook made me sleep outside, with the kettles.',
  majiku_hostguard_vanguard: 'They fight in pairs, and leave a gap when one is missing. Nobody ever stands in the gap.',
  majiku_ridge_chieftain: 'He offered me a drink before we began. It was good. I have thought about it more than about the fight.',

  // Glacial Approach and Ukai Undercaverns
  majiku_frost_exile: 'There were six of them and one fire, and they had kept a seventh place free.',
  glacial_frost_stalker: 'You find it by looking for the one snowdrift that has no wind on it.',
  anima_scarred_frostwalker: 'It had been walking home. I followed the tracks back later, and it was going the right way.',
  ukai_cave_warden: 'Knock on the rock first, three times. It still fights you, but it is less angry about it.',
  ukai_hollow_deepling: 'The quietest thing I ever fought. I only knew it was over because I could hear my own heart again.',
  ukai_deep_vanguard: 'They carry no light and laugh at mine. After a month down there I see their point.',
  ukai_deep_dweller: 'The elders nodded at me afterwards. Once. I am told that no outsider has had two.',

  // Estari Sublevels and the Anima Wellspring
  estari_sublevel_warden: 'It hits the floor where you stood, then sweeps up the pieces. It was built by tidy people.',
  estari_anima_conduit: 'I took off my armor, every buckle. It felt very foolish and it worked very well.',
  anima_scarred_excavator: 'The pockets were full of glowing stones, and one letter: "Last trip, I promise."',
  estari_wellspring_warden: 'It holds its shield toward the seal, not toward us. I should have thought about that sooner.',
  raw_anima_horror: 'It is one day old and already hungry. They are all one day old.',
  estari_ruin_vanguard: 'It steps over flowers. I have seen it miss a blow to do so. Somebody taught it that.',
  estari_warden_prime: 'It only ever said one word, and I had it translated. "Please."',

  // Skyspire
  skyspire_lower_warden: 'Behind it is a stair of two thousand steps. I believe it was trying to spare me.',
  society_remnant_battlemage: 'She asked if the ship had come back. I said not yet. She said she would wait, then, and raised her staff.',
  anima_horror_stalker: 'It walks when you walk and stops when you stop. Count your steps. If there is one too many, turn.',
  skyspire_upper_sentinel: 'The wind up there would throw a horse off the span. It stands in it and does not even lean.',
  society_arcanist_prime: 'He was right about nearly everything, and he told me so, for most of the fight.',
  anima_horror_ravager: 'It had eaten the door, the lock and the sign that said to keep the door locked.',
  society_anima_horror: 'On the wall behind it somebody had written: "It is not its fault." The handwriting shook.',

  // The Moon-Bridge and Eidas's Sanctum
  moonbridge_ward_sentinel: 'It guards against whatever comes from the moon. It just never learned to look which way you are walking.',
  divine_race_initiate: 'It thanked me for the lesson each time I hit it. I would rather it had shouted.',
  moon_anima_stalker: 'It has no shadow, on a bridge where even the dust has one. That is how you see it.',
  sanctum_ward_colossus: 'I came up to its ankle. From there I noticed that it was standing very carefully, so as not to crack the floor.',
  divine_race_exemplar: 'So nearly perfect. Then it smiled, and I saw that nobody had told it what a smile is for.',
  moon_anima_devourer: 'It ate my lantern, and for a while I could see by the light in its belly. So I did not hurry.',
  eidas_ascendant: 'He showed me what he saw in that light. It was beautiful. I still would not have done it.',

  // The road
  road_thief: 'They always go for the purse on the belt. I keep stones in that one now.',
  road_thief_leader: 'The chest had a list in the lid: who, where, how much. The poorest names were crossed out, with "returned" behind them.',

  // Legends
  legend_greytusk: 'I could have pulled the spear out of its shoulder. I am not sure which of us was more surprised that I did.',
  legend_runaway: 'It was teaching a scarecrow to parry. The scarecrow was not doing badly.',
  legend_pale_prowler: 'It had watched me for three nights before I found the first print. I know, because it had sat beside my fire.',
  legend_reed_mother: 'The river ran slower the day after. The ferrymen took off their hats, and so did I.',
  legend_briarback: 'A wren was nesting between its shoulders. I moved the nest to a real rock. The wren was furious.',
  legend_stormcrest: 'When it dived, the thunder came after it, not before. Everything I know about storms was no use.',
  legend_whitemaw: 'I no longer walk on ice. I walk around it, however far it is.',
  legend_unsealed: 'I closed the door behind me when I left. It will not hold. I closed it anyway.',
  legend_subject_nine: 'It scratched one more word on the floor before the end. I have told the Society it was not readable.',
  legend_first_initiate: 'It said good evening, and I said it back. It had waited a very long time for somebody to do that.'
};

window.Game = Game;
