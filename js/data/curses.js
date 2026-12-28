// Cursed items and their quests (docs/SPEC-CURSED-QUESTS.md sections 2-4) [invented]. Steps are shaped like quest
// steps; `after: true` counts only once every step before it is done. Rules: js/core/curses.js.

var Game = window.Game || {};
Game.Data = Game.Data || {};

Game.Data.curses = [
  {
    itemId: 'polearm_drowned_raiders_pike',
    pureId: 'polearm_riverwake_pike',
    name: 'The Raid That Never Ended',
    intro: 'The man who carried this pike drowned on a river raid, and nobody ever told him it was over. At night you hear oars, and an order to attack. His crew still haunts the Gares, waiting for the same order. Put them to rest, then carry the pike to the landing in the Kuraan Border Woods where they set out.',
    steps: [
      { kind: 'kill', monsterId: 'gares_current_wraith', count: 5 },
      {
        kind: 'touch', after: true, tokens: [
          { areaId: 'kuraan_border_woods', label: 'Raiders\' Landing' }
        ]
      }
    ],
    completionText: 'The oars go quiet. Somewhere upriver a crew ships its paddles and walks home, and the water runs out of the wood at last.'
  },
  {
    itemId: 'ring_of_the_hollow_king',
    pureId: 'light_head_quiet_king_circlet',
    name: 'A Crown Without a House',
    intro: 'The circlet closes on your brow, and three voices ask when the king is coming back. He told his guard, his mason and his cupbearer to wait for him on their knees, and then he never returned. They have waited so long that they turned to stone. Drive off the hounds that sleep on their hill, then find each of them and tell them they may stand up.',
    steps: [
      { kind: 'kill', monsterId: 'foothills_ridge_hound', count: 5 },
      {
        kind: 'touch', after: true, tokens: [
          { areaId: 'northern_foothills', label: 'Kneeling Stone of the Guard' },
          { areaId: 'estari_ruins', label: 'Kneeling Stone of the Mason' },
          { areaId: 'plains_of_averast', label: 'Kneeling Stone of the Cupbearer' }
        ]
      }
    ],
    completionText: 'Three stones crack in three places, and three people nobody remembers get to their feet. The voices thank you, one after the other. Then it is quiet.'
  },
  {
    itemId: 'hth_matriarchs_fang_wraps',
    pureId: 'hth_pack_mothers_wraps',
    name: 'The Pack Without a Mother',
    intro: 'The wraps tighten the moment they smell a wolf. The pack knows that scent, and it is on your hands now. Some of them will want to follow you and others will want your throat. Settle it with the wolves first, and then with the one whose teeth you are wearing.',
    steps: [
      { kind: 'kill', monsterId: 'foothills_barrier_wolf', count: 6 },
      { kind: 'kill', monsterId: 'foothills_matriarch', count: 1, after: true }
    ],
    completionText: 'The pack lowers its head and goes back up the mountain without you. The fangs loosen, one knuckle at a time.'
  },
  {
    itemId: 'medium_legs_runebound_greaves',
    pureId: 'medium_legs_runeward_greaves',
    name: 'The Unfinished Ward',
    intro: 'Somebody was writing a ward on these greaves and never reached the last line. An open ward pulls toward the place where it was begun, and so do your legs. Break up the runes that escaped in the Deep Vaults, and take the last line from the Archivists. They filed it, of course.',
    steps: [
      { kind: 'kill', monsterId: 'vault_runic_horror', count: 6 },
      { kind: 'kill', monsterId: 'vault_forsaken_archivist', count: 3 }
    ],
    completionText: 'You speak the last line and the runes close, neat as a ledger. For the first time in three hundred years the greaves stand still.'
  },
  {
    itemId: 'light_legs_fallen_riders_leggings',
    pureId: 'light_legs_homeward_leggings',
    name: 'The Last Patrol',
    intro: 'The rider who wore these was left for dead halfway through a patrol. The leggings remember the route and mean to finish it. Release the riders who fell with him, stop the lancers who rode on without looking back, and then touch both markers so that the patrol can be signed off.',
    steps: [
      { kind: 'kill', monsterId: 'anima_scarred_highlander', count: 6 },
      { kind: 'kill', monsterId: 'majiku_steppe_lancer', count: 4 },
      {
        kind: 'touch', after: true, tokens: [
          { areaId: 'majiku_border_steppe', label: 'Northern Patrol Marker' },
          { areaId: 'kuraan_fringe_woods', label: 'Southern Patrol Marker' }
        ]
      }
    ],
    completionText: 'You touch the last marker and a cold weight swings down from a saddle that isn\'t there. The patrol has reported in. All present.'
  },
  {
    itemId: 'shield_broken_seal',
    pureId: 'shield_mended_seal',
    name: 'What the Seal Held Back',
    intro: 'This is not a shield. It is a piece of a door, and somebody broke it out from the wrong side. Whatever the door was holding back now leaks through the crack and into your arm. Stop the excavators who are still digging and the wardens who can no longer tell friend from thief, then hold the slab against the old door in the Estari Ruins, where its other half still stands.',
    steps: [
      { kind: 'kill', monsterId: 'anima_scarred_excavator', count: 6 },
      { kind: 'kill', monsterId: 'estari_sublevel_warden', count: 4 },
      {
        kind: 'touch', after: true, tokens: [
          { areaId: 'estari_ruins', label: 'Old Estari Door' }
        ]
      }
    ],
    completionText: 'The two halves meet, and for a moment you hear something on the other side stop breathing. When you lift the slab away the crack is full of gold.'
  },
  {
    itemId: 'hth_ravagers_hunger',
    pureId: 'hth_ravagers_rest',
    name: 'Nothing Left to Eat',
    intro: 'The claws are hungry, and they have started looking at your pack, your boots and your friends. Give them what they are made of. The Ravagers of the Upper Spans will do to start with. After that there is only one thing left in the Skyspire that is big enough to fill them.',
    steps: [
      { kind: 'kill', monsterId: 'anima_horror_ravager', count: 8 },
      { kind: 'kill', monsterId: 'society_anima_horror', count: 1, after: true }
    ],
    completionText: 'The mouths close. A long, slow breath goes through the claws, and then nothing at all. They are finally full.'
  }
];

window.Game = Game;
