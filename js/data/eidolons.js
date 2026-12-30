// HeroRPG remake — Eidolons: twelve animal spirits that walk beside the hero (docs/SPEC-EIDOLONS.md).
//
// [archived: reference/manual/Version_3.0.md] Eidolons are collected during your adventures, have a name and
// an element, up to four are active at once, they gain no experience and changing them is free. The names
// Dryad (earth) and Aquess (water) are archived too. [invented] everything else in this file: the other ten,
// their homes, gifts, deeds and stories. No gift works in a fight (user-directed 2026-12-28; spec section 1).
//
// id        also the icon's name and the picture's in assets/scenes/ (<id>.png); figure: its size, the middle of
//           the feet from the left and how high it floats, in art pixels
// home      the hunting area where it is found, and where its trust is earned
// find      its own sign: { kind, need, at, text, anywhere }; kinds are read by js/core/eidolons.js
// gift      { effect, values: one per rank, show: the same as text, text: '{n}' is replaced by show }
// second    { effect, value, text }: from rank III
// offering  { itemId, count } and trust (a deed like `find`, done anywhere): rank II
// shards    Anima Shards spent on reaching rank II and rank III (spec section 5: fitted to what a hero earns while levelling)
// memories  two areas with the story it tells there; rival: the Champion that waits afterwards: rank III

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.eidolons = [

  {
    id: 'eidolon_dryad', name: 'Dryad', element: 'earth', home: 'kuraan_border_woods',
    figure: { size: [31, 35], feet: 14, float: 0 },
    desc: 'A young deer of bark and moss. Where it has slept, something green comes up by morning.',
    find: { kind: 'winPlain', need: 1, text: 'Win a fight here without using an item or a technique.' },
    joined: 'The moss beside you gets to its feet, shakes off a few leaves and looks at you. It has watched you gather what you need and leave the rest.',
    gift: { effect: 'forageHeal', values: [0.025, 0.0375, 0.05], show: ['2.5', '3.75', '5'], text: 'Each find on a trip also restores {n}% of your health.' },
    second: { effect: 'forageEnergy', value: 0.05, text: 'Each find also restores 5% of your Energy.' },
    offering: { itemId: 'quest_majiku_venom_gland', count: 5 },
    shards: [3, 7],
    trust: { kind: 'forageAreas', need: 3, text: 'Find something in three different areas.' },
    memories: [
      { area: 'estari_ruins', text: 'It noses at a crack in the old stone. Seeds slept under this floor for longer than the Estari have been gone, it tells you. It was one of them, and the first light it ever saw came in through this crack.' },
      { area: 'northern_foothills', text: 'It stands very still in the wind. A whole wood grew here once, down to the river. The bramble came at night and drank it dry, one tree at a time. The Dryad ran south and did not look back.' }
    ],
    rival: { monsterId: 'kuraan_bramble_stalker', area: 'kuraan_fringe_woods',
      waits: 'The bramble that drank its first wood has grown strong in the Kuraan Fringe Woods. The Dryad does not want to run this time.',
      ending: 'The bramble falls apart into dry sticks. The Dryad puts one hoof on the spot, and by the time you have cleaned your weapon there is a seedling. It will be a wood again. It only needs time.' }
  },

  {
    id: 'eidolon_pearl_newt', name: 'Pearl Newt', element: 'water', home: 'gares_riverbanks',
    figure: { size: [39, 28], feet: 18, float: 0 },
    desc: 'A fat little newt with a pearl on its brow. It collects things and is very bad at keeping them to itself.',
    find: { kind: 'forageDouble', need: 1, text: 'Find two items at once here.' },
    joined: 'Something tugs at your pack. A newt has put a wet river stone in it, as a trade for whatever you were about to carry off. It seems to think this makes you partners.',
    gift: { effect: 'forageSecond', values: [0.15, 0.225, 0.30], show: ['45', '52.5', '60'], text: 'A find on a trip has a second item {n}% of the time, not 30%.' },
    second: { effect: 'forageThird', value: 0.10, text: 'One in ten of those finds has a third item too.' },
    offering: { itemId: 'quest_riverweed_bundle', count: 5 },
    shards: [3, 7],
    trust: { kind: 'forageStreak', need: 3, text: 'Take three finds in a row with you.' },
    memories: [
      { area: 'kuraan_border_woods', text: 'It dives into a puddle and comes up with a rusted button. Raiders came through here with a cart of stolen things, it says, and everything that fell off was the best day of its life.' },
      { area: 'northern_foothills', text: 'It looks at the thin stream between the rocks and goes quiet. The pearl came down this water. It belonged to something larger, that wore it before the Newt did, and that is still looking for it.' }
    ],
    rival: { monsterId: 'juneros_coral_warden', area: 'isle_of_juneros',
      waits: 'The Coral Warden on the Isle of Juneros once wore the pearl. The Newt has decided to stop hiding from it.',
      ending: 'The Newt sets the pearl down in front of the broken coral and waits. Nothing takes it. After a while it picks the pearl up again, very carefully, and this time it is not stolen.' }
  },

  {
    id: 'eidolon_lantern_fox', name: 'Lantern Fox', element: 'fire', home: 'northern_foothills',
    figure: { size: [37, 31], feet: 16, float: 0 },
    desc: 'A fox with a small steady flame at the tip of its tail. Thieves dislike being seen, and it sees them all.',
    find: { kind: 'camp', need: 3, text: 'Camp here three times.' },
    joined: 'For the third night there is a second light at the edge of your camp. This time it comes closer, turns around twice and lies down by the fire with its tail over its nose.',
    gift: { effect: 'riskLess', values: [0.25, 0.375, 0.50], show: ['25', '37.5', '50'], text: 'Thieves come {n}% less often on a trip, and so do thieves and ambushes when you camp.' },
    second: { effect: 'robberyLess', value: 0.5, text: 'Thieves who do find you take only half as much gold.' },
    offering: { itemId: 'quest_frostram_hide', count: 5 },
    shards: [3, 7],
    trust: { kind: 'campAreas', need: 3, text: 'Camp in three different areas.' },
    memories: [
      { area: 'estari_ruins', text: 'The diggers from Eldor hung lamps along this shaft, it says. One was left burning when the roof came down. It burned for them for nine days, and then it got up and went to look for help.' },
      { area: 'isle_of_juneros', text: 'It walks to the end of the old pier. The settlers kept a light here so the boats could find home. The Fox kept it burning after they were gone. No boat ever came, and it still does not know if that was its fault.' }
    ],
    rival: { monsterId: 'kastengard_society_remnant', area: 'kastengard_ruins',
      waits: 'A man of the Society put out the pier light to hide his own boat. He still walks the Ruins of Kastengard, in the dark.',
      ending: 'The Remnant falls and its lamp rolls across the floor, cold. The Fox touches it with its tail, and it burns. It leaves the lamp there, in case somebody needs to find the way out.' }
  },

  {
    id: 'eidolon_aquess', name: 'Aquess', element: 'water', home: 'isle_of_juneros',
    figure: { size: [39, 30], feet: 19, float: 0 },
    desc: 'Clear water in the shape of something quick. Cold presences do not like the feel of it.',
    find: { kind: 'winDodges', need: 3, text: 'Dodge three times here, in fights that you win.' },
    joined: 'You step aside, and the wave beside you steps aside too. When you turn to look at it, it has eyes, and it is plainly pleased with the both of you.',
    gift: { effect: 'hauntingFades', values: [7, 5, 3], show: ['7', '5', '3'], text: 'A Haunting washes away after you win {n} fights.' },
    second: { effect: 'freeInn', value: 1, text: 'Inns are free.' },
    offering: { itemId: 'quest_settler_locket', count: 5 },
    shards: [5, 10],
    trust: { kind: 'winNoHealing', need: 3, text: 'Win three fights without using a healing item.' },
    memories: [
      { area: 'gares_riverbanks', text: 'All of this was the sea once, it says, and flows once around you to show how high it stood. It has been a tide and a river and a well. It liked the river best. People sang there.' },
      { area: 'kastengard_ruins', text: 'It will not touch the floor. The Society drew their water from under the island, and something in the halls went down the pipe the other way. That was the winter the settlers drowned on dry land.' }
    ],
    rival: { monsterId: 'kuraan_hollow_wraith', area: 'deep_kuraan',
      waits: 'What came down that pipe drifts through Deep Kuraan now, among the oldest trees. Aquess would know its cold anywhere.',
      ending: 'The Wraith comes apart in the water and there is nothing in it, no face and no name. Aquess lets it run away into the roots. Then it hums a little. It is a song from the river.' }
  },

  {
    id: 'eidolon_barrow_badger', name: 'Barrow Badger', element: 'earth', home: 'kastengard_ruins',
    figure: { size: [44, 32], feet: 20, float: 0 },
    desc: 'A broad badger with old barrow stones on its back. It keeps watch over those who fall, and over their purses.',
    find: { kind: 'winWounded', need: 1, at: 0.25, text: 'Win a fight here with less than a quarter of your health left.' },
    joined: 'You sit down hard against the wall. The heap of stones next to you does the same. It looks you over, decides that you are not one for the barrow yet, and stays to be sure.',
    gift: { effect: 'deathSoftens', values: [0.25, 0.375, 0.50], show: ['25', '37.5', '50'], text: 'When you die, you lose {n}% less gold, and a Haunting or a lost item is {n}% less likely.' },
    second: { effect: 'keepItems', value: 1, text: 'You never lose an item when you die.' },
    offering: { itemId: 'quest_society_ledger_page', count: 5 },
    shards: [5, 10],
    trust: { kind: 'winAbove', need: 1, at: 2, text: 'Beat a monster at least two levels above you, or a boss of your own level or higher.' },
    memories: [
      { area: 'estari_ruins', text: 'It scratches at a slab until you can see the writing. The Estari gave every one of their dead a keeper, it says. When the last of them was gone, the keepers dug themselves in and waited for orders.' },
      { area: 'kastengard_deep', text: 'It reads the empty shelves with its nose. The Society took the grave runes from here, all of them, and sold them on. A keeper without its runes does not know whom it is keeping.' }
    ],
    rival: { monsterId: 'hollow_runecutter', area: 'first_circle',
      waits: 'The runes were cut anew in the First Circle, over the old names. The Runecutter that did it is still at work.',
      ending: 'The Badger goes through the dust and finds one rune that is still whole. It is a name, but it does not tell you whose. It presses the stone against its back until it holds, and then it is ready to go.' }
  },

  {
    id: 'eidolon_cinder_moth', name: 'Cinder Moth', element: 'fire', home: 'kastengard_deep',
    figure: { size: [45, 32], feet: 22, float: 8 },
    desc: 'A large soft moth with embers in its wings. It keeps a cold camp warm until the morning.',
    find: { kind: 'campNoTent', need: 1, text: 'Camp here with no tent in your pack.' },
    joined: 'You wake on bare stone and you are warm. A moth the size of a shield is sitting over you with its wings spread, glowing like the last of a fire.',
    gift: { effect: 'campMore', values: [0.25, 0.375, 0.50], show: ['25', '37.5', '50'], text: 'Camping restores {n}% more health and Energy.' },
    second: { effect: 'campEnergy', value: 1, text: 'Camping restores all your Energy.' },
    offering: { itemId: 'quest_archivist_key', count: 5 },
    shards: [5, 15],
    trust: { kind: 'campWounded', need: 1, at: 0.25, text: 'Camp with less than a quarter of your health left.' },
    memories: [
      { area: 'plains_of_averast', text: 'Every shepherd here used to light a fire at dusk, it says, one on each hill, as far as you could see. It flew from one to the next all night. That was the whole of its work, and it was enough.' },
      { area: 'highland_war_camps', text: 'There are too many fires here, and none of them is for warmth. It came north after an army once, thinking that so many people must be cold. Then the winter followed them, and it had teeth.' }
    ],
    rival: { monsterId: 'glacial_frost_stalker', area: 'glacial_approach',
      waits: 'The thing that hunted those camps in the snow still hunts on the Glacial Approach. It has never once been warm.',
      ending: 'The Frost Stalker lies down in the snow, and the Moth sits on it until it has stopped shaking. Then it comes back to you, a little dimmer, and by evening it burns as brightly as ever.' }
  },

  {
    id: 'eidolon_scout_swift', name: 'Scout Swift', element: 'wind', home: 'kuraan_fringe_woods',
    figure: { size: [42, 38], feet: 24, float: 14 },
    desc: 'A narrow bird with a satchel it was given a long time ago. It has always just been where you are going.',
    find: { kind: 'winEachKind', need: 0, text: 'Defeat every kind of monster here.' },
    joined: 'A swift lands on your arm, out of breath, and shows you what is in its satchel: a drawing of these woods, with a small cross for every enemy you have beaten. It has been keeping count.',
    gift: { effect: 'huntChoice', values: [2, 3, 99], show: ['two monsters', 'three monsters', 'all monsters in the area'], text: 'When you meet a monster on a trip, you choose your prey from {n}.' },
    second: { effect: 'signSooner', value: 1, text: 'The first sign of a track also shows you the second.' },
    offering: { itemId: 'quest_majiku_warband_sigil', count: 5 },
    shards: [15, 35],
    trust: { kind: 'winAreas', need: 5, text: 'Win a fight in five different areas.' },
    memories: [
      { area: 'plains_of_averast', text: 'It learned to fly here, it says, along the post road out of Eldor. A rider lost her letters in a storm, and it brought them back one by one. She laughed and sewed it the satchel.' },
      { area: 'northern_foothills', text: 'This is where the rider crossed. She was going to count the Majiku fires and be home in ten days. It flew ahead to find her a safe way round, and when it came back there was no one to show it to.' }
    ],
    rival: { monsterId: 'highland_ridgehawk', area: 'majiku_border_steppe',
      waits: 'The Majiku trained ridgehawks to bring down riders. The oldest of them still circles over the Border Steppe.',
      ending: 'In the hawk\'s nest there is a scrap of a letter, addressed to nobody you know. The Swift puts it in the satchel. In the morning it is gone for an hour, and when it comes back the satchel is empty.' }
  },

  {
    id: 'eidolon_pack_tortoise', name: 'Pack Tortoise', element: 'earth', home: 'majiku_border_steppe',
    figure: { size: [47, 36], feet: 22, float: 0 },
    desc: 'A tortoise under a small mountain of luggage. It does not hurry and it does not put anything down.',
    find: { kind: 'forageHeavy', need: 1, at: 0.8, text: 'Find something here while you carry at least 80% of what you can.' },
    joined: 'You put your pack down to rest your shoulders. When you want to pick it up again it is already on the move, on the back of a tortoise, in the right direction.',
    gift: { effect: 'carryMore', values: [30, 45, 60], show: ['30', '45', '60'], text: 'You can carry {n} more weight.' },
    second: { effect: 'overflowVault', value: 1, text: 'Finds that you cannot carry go to your Vault.' },
    offering: { itemId: 'quest_majiku_host_standard', count: 5 },
    shards: [10, 25],
    trust: { kind: 'townHeavy', need: 1, at: 0.8, text: 'Reach a town while you carry at least 80% of what you can.' },
    memories: [
      { area: 'kastengard_ruins', text: 'It walked here in a line of forty, it says, with the stones for the first tower. The builders were in a hurry. They wanted to be nearer the sky. None of them ever said what for.' },
      { area: 'glacial_approach', text: 'The line came through here too. When the ice got bad, the others were left behind with their loads still on. It is carrying one thing from each of them. It has thirty-nine things.' }
    ],
    rival: { monsterId: 'ukai_deep_vanguard', area: 'ukai_undercaverns',
      waits: 'The road home goes under the mountain. A vanguard of the Ukai has not let anything with a pack through since.',
      ending: 'On the far side there is a dry cave with old tracks in it. The Tortoise unpacks, for the first time since you have known it, and sets thirty-nine things in a row. Then it packs your bedroll again and is ready.' }
  },

  {
    id: 'eidolon_horn_kite', name: 'Horn Kite', element: 'wind', home: 'highland_war_camps',
    figure: { size: [48, 34], feet: 22, float: 14 },
    desc: 'A red kite with small gold horns. It cannot stand to see a strong enemy without telling somebody.',
    find: { kind: 'winChampion', need: 1, anywhere: true, text: 'Defeat a Champion, anywhere.' },
    joined: 'A kite has followed you since that Champion fell. Now it lands, bows so low that its horns touch the ground, and tells you where the next one is.',
    gift: { effect: 'championMore', values: [0.04, 0.06, 0.08], show: ['7', '9', '11'], text: 'Champions appear in {n}% of your fights, not 3%, besides the ones you track.' },
    second: { effect: 'championSeen', value: 1, text: 'You see a Champion and its special trait before the fight, and may let it pass.' },
    offering: { itemId: 'stone_energy_majiku', count: 3 },
    shards: [25, 55],
    trust: { kind: 'winChampion', need: 2, text: 'Defeat two Champions.' },
    memories: [
      { area: 'kuraan_border_woods', text: 'It used to carry challenges, it says. A warrior would tie a ribbon to its leg here, and it flew until it found somebody worth it. Nobody was killed. They ate together afterwards.' },
      { area: 'majiku_border_steppe', text: 'This is where the ribbons stopped. The chieftains sent it to find the strongest, and then they sent forty lancers there at night. It worked out much too late what it was being used for.' }
    ],
    rival: { monsterId: 'estari_anima_conduit', area: 'estari_sublevels',
      waits: 'Its last challenge was never answered. It carried it down to a Conduit in the Estari Sublevels, which has stood ready ever since.',
      ending: 'You win, one against one, the way it was meant. The Kite is so happy that it flies into a wall. Then it finds an old ribbon somewhere and ties it to your arm.' }
  },

  {
    id: 'eidolon_rill_otter', name: 'Rill Otter', element: 'water', home: 'glacial_approach',
    figure: { size: [44, 32], feet: 19, float: 0 },
    desc: 'A brown otter with a stream running down its back. It is never tired and thinks that nobody else should be.',
    find: { kind: 'winStreak', need: 5, text: 'Win five fights in a row here without resting.' },
    joined: 'After the fifth fight something cold runs down your neck and you are awake again. The otter that did it is already ten steps ahead, looking back over its shoulder.',
    gift: { effect: 'winHeal', values: [0.015, 0.0225, 0.03], show: ['1.5', '2.25', '3'], text: 'You recover {n}% of your health after every fight you win.' },
    second: { effect: 'championHeal', value: 0.15, text: 'After a Champion you recover 15% instead.' },
    offering: { itemId: 'quest_ukai_deep_rune', count: 5 },
    shards: [15, 30],
    trust: { kind: 'winStreak', need: 8, text: 'Win eight fights in a row without resting.' },
    memories: [
      { area: 'gares_riverbanks', text: 'It is in the river before you can stop it. It was born in the spring under the ice, it says when it comes up, and raced its own water all the way down to here. The water won. It wants another go.' },
      { area: 'isle_of_juneros', text: 'This is as far as the river goes, and here it once met something that did not play. It came up out of the ice with it, clinging to its tail, and it has not swum near its own spring since.' }
    ],
    rival: { monsterId: 'raw_anima_horror', area: 'anima_wellspring',
      waits: 'The thing from under the ice came out of the Anima Wellspring, where the spring begins. The Otter would like its spring back.',
      ending: 'The water runs clear again. The Otter goes straight in, all the way to the bottom, and is gone for so long that you begin to worry. Then it comes up with a round stone. It is for you.' }
  },

  {
    id: 'eidolon_ember_hart', name: 'Ember Hart', element: 'fire', home: 'anima_wellspring',
    figure: { size: [35, 46], feet: 14, float: 0 },
    desc: 'A dark stag with embers in its antlers. Coins like its company, and so do shopkeepers.',
    find: { kind: 'winFast', need: 1, at: 3, text: 'Win a fight here within three rounds.' },
    joined: 'It is over so quickly that the sparks are still in the air. They do not come down. They settle on a pair of antlers, and the stag beneath them inclines its head to you.',
    gift: { effect: 'goldMore', values: [0.075, 0.1125, 0.15], show: ['7.5', '11.25', '15'], text: 'You find {n}% more gold when you win a fight.' },
    second: { effect: 'sellMore', value: 0.10, text: 'Shops pay 10% more for what you sell.' },
    offering: { itemId: 'quest_anima_taint_sample', count: 5 },
    shards: [35, 75],
    trust: { kind: 'winFastStreak', need: 3, at: 4, text: 'Win three fights in a row within four rounds each.' },
    memories: [
      { area: 'kastengard_deep', text: 'Its likeness is stamped on the old Society coins, it shows you, worn almost smooth. They asked it for luck and it gave them some. They asked again. They built a vault for what it gave them.' },
      { area: 'estari_sublevels', text: 'In the end they asked it for the red moon. It told them no, for the first time. So they went down here instead, to something that never says no, and fed it everything the Hart had ever given.' }
    ],
    rival: { monsterId: 'moon_anima_stalker', area: 'moon_bridge',
      waits: 'What they fed is loose on the Moon-Bridge, and it is still hungry. The Hart does not call it luck.',
      ending: 'Where the Stalker stood there is a heap of coins, all with the same worn stag. The Hart steps over them without looking down. You may keep them, it says. It would rather have the company.' }
  },

  {
    id: 'eidolon_gale_falcon', name: 'Gale Falcon', element: 'wind', home: 'skyspire_upper_spans',
    figure: { size: [48, 41], feet: 24, float: 14 },
    desc: 'A white falcon that hunts in high wind. It misses nothing that falls to the ground.',
    find: { kind: 'winCrits', need: 3, text: 'Land three critical hits here, in fights that you win.' },
    joined: 'After the third blow there is a cry above you, short and approving. A white falcon drops out of the wind, picks something from the wreckage that you had not even seen, and holds it out to you.',
    gift: { effect: 'lootMore', values: [0.125, 0.1875, 0.25], show: ['12.5', '18.75', '25'], text: 'Monsters drop loot {n}% more often. Bosses do not.' },
    second: { effect: 'lootSeen', value: 1, text: 'You see what the monsters of an area can drop before you set out.' },
    offering: { itemId: 'quest_society_cipher_page', count: 5 },
    shards: [35, 75],
    trust: { kind: 'winLoot', need: 5, text: 'Have five monsters drop something.' },
    memories: [
      { area: 'highland_war_camps', text: 'There was an eyrie on that ridge, it says, and does not look at it. Seven of them. The wind over the highlands was theirs, and in the evening they came down on it all together.' },
      { area: 'skyspire_lower_spans', text: 'Then the tower came up through the sky and the wind broke on it. Something followed the vessel up to the red moon, eating whatever flew. The Falcon was the smallest. It was sent back to warn the ridge.' }
    ],
    rival: { monsterId: 'moon_anima_devourer', area: 'eidas_sanctum',
      waits: 'The Devourer that emptied the sky sits in Eidas\'s own sanctum. The Falcon has waited a long time for somebody who could climb that high.',
      ending: 'When the Devourer falls, the wind gets up. It comes in through the broken roof, turns once around the hall and goes out over the edge. The Falcon goes with it, higher than you can see. Six voices answer it. Then it comes back to you.' }
  }

];
