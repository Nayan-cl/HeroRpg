// HeroRPG remake — player-facing version log, rendered by changelog.html (linked from the
// game's footer). Convention: entries are NEWEST-FIRST — PREPEND new releases here, never
// append. Every release milestone gets an entry. Keep the wording player-facing (what a player
// would notice in-game: new areas, classes, monsters, systems) — no branch names, no test-suite
// or agent-workflow talk. `saveVersion` records the save-format version that release shipped
// with (see js/core/save.js CURRENT_VERSION + migrate()).

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.changelog = [

  {
    version: 'v1.52.0',
    date: '2027-01-01',
    title: 'Right Tool for the Job',
    saveVersion: 22,
    highlights: [
      'A technique of a weapon skill now needs that weapon in your main hand: sword techniques need a sword, and the same goes for polearms, knives, rods and hand-to-hand weapons. Before, any weapon would do.',
      'Class techniques, such as Crushing Blow, still work with every weapon.',
      'The Techs screen and the list in battle show which techniques don\'t fit your gear and what they need. Changing gear tells you when a technique in your sets stops working.',
      'Tip: you have three technique sets, so you can keep one for each weapon you use.',
      'A new hero always starts with a technique that fits the starting weapon.'
    ]
  },

  {
    version: 'v1.51.0',
    date: '2027-01-01',
    title: 'Three and Crush',
    saveVersion: 22,
    highlights: [
      'The Warrior\u2019s Crushing Blow has a role of its own: every normal attack you make first makes it stronger, up to three. After three it hits for more than twice as much as before.',
      'The build-up stays until the blow hits, also when you defend, use another technique or the enemy dodges. An icon at your health bar shows how far it is.',
      'Crushing Blow costs 12 Energy, was 14.'
    ]
  },

  {
    version: 'v1.50.1',
    date: '2027-01-01',
    title: 'Light Steps',
    saveVersion: 22,
    highlights: [
      'Sneaking on a hunting trip now brings fewer fights and more finds: the chance of a fight is 7% lower than with Balanced. Gather still has the fewest fights and the most finds.',
      'While you sneak you also meet more: tracks and other events come up more often, a 30% chance a turn instead of 22%.',
      'Both are the same at every Thievery level. Thievery still keeps thieves away while you sneak.'
    ]
  },

  {
    version: 'v1.50.0',
    date: '2027-01-01',
    title: 'Worth the Trouble',
    saveVersion: 22,
    highlights: [
      'Monsters up to 7 levels below you now give experience, gold and loot. Before, only monsters up to 4 levels below you did.',
      'You can keep hunting around a Lair while you look for its boss: when a Lair opens, every monster in its area is still worth fighting.',
      'Skill experience against weaker monsters drops more slowly too.'
    ]
  },

  {
    version: 'v1.49.1',
    date: '2027-01-01',
    title: 'On Firm Ground',
    saveVersion: 22,
    highlights: [
      'On a phone held upright, your hero stands above the battle menu instead of behind it, and everyone stands on the ground of the picture, in every area.',
      'On a computer, everyone at the Moon-Bridge stands on top of the bridge instead of in front of its side.',
      'Damage numbers on an upright phone no longer go behind the battle messages.'
    ]
  },

  {
    version: 'v1.49.0',
    date: '2026-12-31',
    title: 'Plain to See',
    saveVersion: 22,
    highlights: [
      'You now see what is in effect in a fight. Poison, curses, bleeding, burning, boosts and weakened stats each have an icon with the turns left, for you and for your enemy.',
      'Tap the icons to read what each effect does and how long it lasts.',
      'You can also see when an enemy raises its guard, carries a ward, is enraged or has hardened its armor.',
      'Your weapon oil, your blessings, a guarding companion and a Charm that is ready to work are in the same row.',
      'The warning for a charged attack no longer covers your health.'
    ]
  },

  {
    version: 'v1.48.0',
    date: '2026-12-31',
    title: 'One Set of Notes',
    saveVersion: 22,
    highlights: [
      'The Wilds tab of the Journal is now part of Notes. Every hunting area has one chapter with its places, its legend or Lair and its monsters.',
      'The list shows for each area how many places you have found and how far you are with its legend or Lair. Your newest area stands on top.',
      'Nothing you found is lost: the stories of places, the signs of legends and your trophies are all in the chapter of their area.'
    ]
  },

  {
    version: 'v1.47.0',
    date: '2026-12-31',
    title: 'Small Wonders',
    saveVersion: 22,
    highlights: [
      'You can now wear a Charm: a small keepsake with one trick of its own. It gives no Armor and no Damage, and you can change it whenever you are not in a fight.',
      'There are fifteen Charms, each for a goal the game already had: a hunter rank, places and Lairs found, trophies, Eidolons, broken curses, mastered classes, a rank IX technique, Tracking, Herb Lore or a Colosseum title.',
      'The new Charms tab in your Inventory shows every goal and how far you are. What a Charm does stays a secret until you have earned it.',
      'If your hero has already reached a goal, the Charm is yours at once.',
      'Charms do nothing in the Colosseum, and a few of them do not work against bosses.'
    ]
  },

  {
    version: 'v1.46.0',
    date: '2026-12-31',
    title: 'Hunter’s Notes',
    saveVersion: 21,
    highlights: [
      'The Journal has a new tab: Hunter’s Notes, a bestiary with a page for all 104 monsters, in a chapter for each hunting area. A monster you have not met yet is a dark shape.',
      'A page fills in as you win: first how the monster fights, then its common drops and their chances, then the uncommon and the rare ones. An item it drops for you is named at once.',
      'Beat a monster 25 times, three of them as a Champion, and it is Mastered: its page gets a stamp and your own note about it. Bosses, legendary beasts and thieves take three wins.',
      'Fill every page of a chapter for a gold reward. Mastered monsters earn you a hunter rank, from Tracker to Legend of the Wilds, which shows on the Status screen.',
      'Your hero keeps the wins that finished and active quests, trophies and Legendary classes can prove. All other pages start empty.'
    ]
  },

  {
    version: 'v1.45.3',
    date: '2026-12-31',
    title: 'Read in Your Own Time',
    saveVersion: 20,
    highlights: [
      'The signs of a legendary beast, the story of a quest you take on the road and what happens at a quest place now stay on the screen until you have read them. The trip waits meanwhile.',
      'If you are on another screen or in another tab, the game calls you for them, just as it does for a choice or a fight.',
      'You can read them again in the Journal: every active quest has a Read the story button, and the Wilds tab shows the signs you have found.'
    ]
  },

  {
    version: 'v1.45.2',
    date: '2026-12-31',
    title: 'Room for One More',
    saveVersion: 20,
    highlights: [
      'You can now have four quests active at once, one more than before.',
      'On a hunting trip you now also meet people and places that offer a quest when your journal is full. A note says so, and you can meet them again on a later trip.'
    ]
  },

  {
    version: 'v1.45.1',
    date: '2026-12-31',
    title: 'One Panel Less',
    saveVersion: 20,
    highlights: [
      'The Actions panel is gone. Everything in it has its own place on the Town and Explore screens, so every screen now starts higher on a phone.',
      'When a place in town is open, a row above it takes you straight to the other places, for example from the Shop to the Inn.',
      'On the Explore screen, Set out and Camp now stand above the list of monsters.'
    ]
  },

  {
    version: 'v1.45.0',
    date: '2026-12-31',
    title: 'Closing In',
    saveVersion: 20,
    highlights: [
      'A fight on a hunting trip no longer starts from one moment to the next. The view closes in on your foe and opens again on the battle, in well under a second. A tap skips the first half.',
      'Ambushes at your camp begin the same way. If your device asks for less motion, you see a short, calm fade instead.'
    ]
  },

  {
    version: 'v1.44.1',
    date: '2026-12-31',
    title: 'All in Gold',
    saveVersion: 20,
    highlights: [
      'Your money is now always one gold total, such as 1250g, just like prices. Platinum is gone from the status bar, the Status screen and the Vault. You keep everything you had.'
    ]
  },

  {
    version: 'v1.44.0',
    date: '2026-12-31',
    title: 'Coins and Stars',
    saveVersion: 20,
    highlights: [
      'Gold, XP, Advantage Points and Anima Shards each have their own icon. You see it beside every amount: after a fight, in shops, at the Shrine, on trips and on the Status screen.',
      'After a fight, Skill XP is a tidy list with one skill per line, so you can see at a glance which skills grew.'
    ]
  },

  {
    version: 'v1.43.0',
    date: '2026-12-31',
    title: 'Cut and Run',
    saveVersion: 20,
    highlights: [
      'Escaping from a battle now ends your hunting trip. The rewards you built up and the tracks you followed are gone, but you keep your finds and gold.',
      'This goes for every fight on a trip, also with a beast, a thief or the boss of a Lair. If your foe runs off by itself, the trip goes on.',
      'The Items list in battle shows each item once, with the amount you carry.'
    ]
  },

  {
    version: 'v1.42.1',
    date: '2026-12-31',
    title: 'Plain Words',
    saveVersion: 20,
    highlights: [
      'Every class ability description is checked and cleaned up. They now say what the ability does, without notes about how the game was made.',
      'Bonuses that only count for weapon attacks now say so: "weapon Damage" instead of "Damage".',
      'The message after a camp robbery no longer mentions old notes about the original game.'
    ]
  },

  {
    version: 'v1.42.0',
    date: '2026-12-31',
    title: 'Known Ground',
    saveVersion: 20,
    highlights: [
      'Ten legendary beasts now roam the hunting areas without a Lair. Gather their signs over several trips, then follow the tracks to the fight.',
      'Beating one for the first time wins a trophy, and every later trip starts with a little more reward.',
      'Each hunting area hides three places to discover. Find all three and you know the ground: trips there start with more reward.',
      'The Journal has a new tab, Wilds, with your places, trophies and Lairs.',
      'The travelling merchant may now have a rumour about a beast or a hidden place. Special events come up a little more often.'
    ]
  },

  {
    version: 'v1.41.0',
    date: '2026-12-31',
    title: 'Skills and Strangers',
    saveVersion: 19,
    highlights: [
      'Tracking, Herb Lore and Thievery now unlock new things on trips as they grow, from picking which beast you follow to slipping past a fight. Press the ⓘ beside the skill on the Status screen to see them.',
      'Rare herbs can now be found on trips. Brew one into a Traveller’s Brew, and the danger of your trip stops growing for a while.',
      'When a thief makes off with your gold, you can follow them to their hideout. Beat the thief and their leader to get the gold back, and a chest on top.',
      'A travelling merchant may cross your path. Buy supplies or a rumour about a Lair, and sell what you have found.',
      'Special events come up a little more often.'
    ]
  },

  {
    version: 'v1.40.0',
    date: '2026-12-31',
    title: 'The Road Speaks',
    saveVersion: 19,
    highlights: [
      'When a quest asks for a monster of the area you are hunting in, a sign of it turns up on your trip. Follow it to find where it hunts, and most fights there are with it.',
      'Some quests now begin on the road. In eight areas you come upon something, from a torn letter to a drowned bell, and your choice decides which quest you take. Sixteen new quests in all.',
      'New in the shops and at the Synthesis Shop: Marked Bait. Pick a monster of the area, and your next three meetings are fights with it.',
      'Special events come up a little more often on your trips.',
      'Road quests are turned in through the Journal, in the town it names. No tavern offers them.'
    ]
  },

  {
    version: 'v1.39.0',
    date: '2026-12-30',
    title: 'Into the Wild',
    saveVersion: 19,
    highlights: [
      'Hunting works in a new way. Press Set out in a hunting area, and every few seconds something happens: a fight, a find or something special. This replaces the Hunt, Forage and Lair buttons. Camp is still there.',
      'The longer you stay out, the more gold and items you get, and the stronger your foes become. You recover a little HP and Energy as you walk. Go back whenever you like and keep what you found.',
      'Choose how you travel: Stalk for more fights, Gather for more finds, Sneak to avoid danger and thieves, or Balanced. Areas differ in how often they bring a fight.',
      'Two new skills, Tracking and Herb Lore, grow while you Stalk and Gather. Thievery now also grows and helps while you Sneak.',
      'You may come across fresh tracks. Follow them to a Champion that pays double and has three times the chance of an item. You lose the tracks if you go back or camp.',
      'Thieves may follow you when you carry gold. Confront them, drop some gold or take the risk. If they rob you, you can meet them again and win it back.',
      'Lairs are hidden until you find three clues on your trips. After that you can head straight for them and rest at the entrance. You still know the Lairs of bosses you have beaten, as far as your save shows it.',
      'The stones and shrines of your quests now turn up on your trips.',
      'New in the shops and at the Synthesis Shop: Hunter\'s Bait brings fights, a Herb Pouch doubles your finds.',
      'The weather now lasts 5 to 12 turns, and the sky tells you when it is about to change.',
      'You can look at your Inventory or another tab while you are out. The game calls you when a fight or a choice waits, with a browser notification if you switch that on.',
      'Random Champions are rarer (3%, was 8%). Scout Swift\'s second gift now shows two signs of a track at once, instead of making every hunt find a monster.'
    ]
  },

  {
    version: 'v1.38.0',
    date: '2026-12-29',
    title: 'One of Each',
    saveVersion: 18,
    highlights: [
      'The Techs screen shows each technique once. If you know several ranks of it, choose the rank on its row; the Energy cost and the Info window follow your choice.',
      'The highest rank you know is chosen at first. Your technique sets stay as they are, and a set can still hold several ranks of one technique.',
      'Every slot of a technique set now shows the rank of its technique.'
    ]
  },

  {
    version: 'v1.37.1',
    date: '2026-12-29',
    title: 'Back to the Square',
    saveVersion: 18,
    highlights: [
      'The Town button in the menu always opens the town itself, with its picture and all its places. It no longer returns to the Shop, Academy or other place you opened last.',
      'Pressing the picture of your town on the Explore screen does the same.'
    ]
  },

  {
    version: 'v1.37.0',
    date: '2026-12-29',
    title: 'Order at the Workbench',
    saveVersion: 18,
    highlights: [
      'The Synthesis Shop now starts each recipe with the item you get, sorted into Weapons, Armor, Potions & Crystals, Weapon Oils and Essences.',
      'Buttons at the top show one kind at a time. \'Can make now\' lists only the recipes you have the ingredients and the gold for.',
      'Every ingredient shows how many you carry and how many you need, and every recipe has an Info button.'
    ]
  },

  {
    version: 'v1.36.0',
    date: '2026-12-29',
    title: 'Room to Breathe',
    saveVersion: 18,
    highlights: [
      'On a wide computer window, the empty space beside the game is now used. Your HP, Energy, XP, weight and gold stand on the right, the menu stands on the left, and both stay in sight while you scroll.',
      'The menu is larger there, and opens Stats & Skills, Classes, Active Quests, Completed Quests and Story directly.',
      'The screen in the middle starts at the top of the window and is wider than before. Phones, tablets and smaller windows look the same as they did.'
    ]
  },

  {
    version: 'v1.35.0',
    date: '2026-12-29',
    title: 'Face of a Hero',
    saveVersion: 18,
    highlights: [
      'The Status screen shows a picture of your hero, the same figure that fights your battles. It follows your race, gender and class, so it changes when you take a new class.',
      'A Legendary class shows its own detail behind the hero\'s shoulder there too.'
    ]
  },

  {
    version: 'v1.34.0',
    date: '2026-12-29',
    title: 'Lessons in Order',
    saveVersion: 18,
    highlights: [
      'The Academy groups its techniques by skill, such as Swords or Evocation, and shows your level in each. Beside the types you can now choose one skill. The Techs screen does the same, with class techniques under their class.',
      'The Academy and the Techs screen no longer show loose lines of text below some techniques, so every row looks the same. What a technique does, how long it lasts and what it requires are in its information window.'
    ]
  },

  {
    version: 'v1.33.0',
    date: '2026-12-29',
    title: 'Second Strike',
    saveVersion: 18,
    highlights: [
      'The Combat Stats on your Status screen now show your Double Attack chance, with everything that counts toward it: Dexterity, your Double Attack skill and class abilities.',
      'Derived Stats and Combat Stats now stand side by side in one panel, called Combat Stats. Every stat is always shown, also when it is 0.',
      'Damage, Armor and Magic Armor have an information button too. It explains what they do and where they come from.'
    ]
  },

  {
    version: 'v1.32.1',
    date: '2026-12-29',
    title: 'Open Schools',
    saveVersion: 18,
    highlights: [
      'Every hero can now take up Absorption and Conjuration. Lifetap I and Shadowlash I can be learned at skill level 0. Before, they needed skill level 4, which most heroes had no way to reach.',
      'Their Training Points cost and the higher ranks are unchanged. Heroes you already have can learn them too, at any Academy.'
    ]
  },

  {
    version: 'v1.32.0',
    date: '2026-12-28',
    title: 'Broken Curses',
    saveVersion: 18,
    highlights: [
      'Putting on a cursed item now starts its own quest. Finish it while wearing the item, and a Spirit Shrine turns the item into a purified version: slightly weaker, still strong for its level, and free of the curse.',
      'Five new cursed items can be found as rare drops, between levels 11 and 100. The Circlet of the Hollow King and Matriarch\'s Fang-Wraps have a quest too.',
      'A cursed item is stronger than before, but lowers your maximum HP while you wear it: 10% for a weapon, 5% for anything else.',
      'A cursed item you wear keeps its place until the quest is done. A Spirit Shrine takes it off earlier for half its value, and your quest progress is kept.',
      'The quests stand in your Journal and take no place among your other quests. The Reference Wiki has a new section about cursed items.'
    ]
  },

  {
    version: 'v1.31.2',
    date: '2026-12-28',
    title: 'Firm Grip',
    saveVersion: 17,
    highlights: [
      'A cursed item stays on until a Spirit Shrine removes it. Equipping another item in the same slot no longer takes it off.',
      'The information window of the Conjurer\'s Bind techniques shows the companion you summon: its health, its armor and what it does each round. Those numbers were missing before.'
    ]
  },

  {
    version: 'v1.31.1',
    date: '2026-12-28',
    title: 'Clean Slate',
    saveVersion: 17,
    highlights: [
      'New Game pressed during a battle now opens character creation at once. The battle used to stay on the screen until you reloaded the page.'
    ]
  },

  {
    version: 'v1.31.0',
    date: '2026-12-28',
    title: 'Swift Return',
    saveVersion: 17,
    highlights: [
      'The game opens faster, above all when you come back to it.',
      'What you have already seen also works without a connection (online version only).',
      'Battles take less work from your device and look the same.'
    ]
  },

  {
    version: 'v1.30.0',
    date: '2026-12-28',
    title: 'Picture the Way',
    saveVersion: 17,
    highlights: [
      'The Explore screen shows a picture of every place, with its name and the levels of its monsters. Places you cannot enter yet are grey.',
      'Press ⓘ on a picture to read about the place, its weather and its home element.',
      'Press the picture or Explore to travel. The page then jumps to the top, where the commands of the new place are.',
      'In a town, press the picture at the top of the Explore screen to go into it.'
    ]
  },

  {
    version: 'v1.29.0',
    date: '2026-12-28',
    title: 'Around Town',
    saveVersion: 17,
    highlights: [
      'Every town has a new picture in which each location is its own building: the Shop, the Inn, the Vault and all the others.',
      'Press a building to go there. The list of locations and the Actions panel still work as before.',
      'Your hero stands in the town and walks to the building you choose, together with the Eidolon that walks beside you. Press again to skip the walk.',
      'The same sign marks the same kind of place in every town, such as the open book for the Academy and the beer mug for the Tavern.'
    ]
  },

  {
    version: 'v1.28.0',
    date: '2026-12-28',
    title: 'Oil and Storm',
    saveVersion: 17,
    highlights: [
      'Weapon oils: coat your weapon with an element during a fight. It is free, takes no turn and lasts until the fight ends. Monsters weak to that element take more damage from your attacks, weapon techniques and Limit Break, and monsters that resist it take less.',
      'Every town shop sells weak oils from level 5. Brew full oils from essences at a Synthesis Shop. An oil can also be set to coat your weapon automatically when a monster is weak to it.',
      'Monsters now sometimes drop the essence of their own element. Two essences can be turned into one of the opposite element.',
      'Most hunting areas now have weather: rain, storm, dry heat, a red moon or golden light. It makes some elements stronger and others weaker for you and for the monsters, draws out monsters of its own element, and lets you forage its essence.',
      'Those areas also have a home element that is always a little stronger and one that is a little weaker. The Explore screen shows the weather now and what comes next.',
      'Oils, weather and home elements do nothing against bosses and in the Colosseum.'
    ]
  },

  {
    version: 'v1.26.0',
    date: '2026-12-28',
    title: 'Kindred Spirits',
    saveVersion: 16,
    highlights: [
      'Twelve Eidolons live in the wild: animal spirits that you can win over from level 10. Each has its own home and leaves three signs there. Forage, fight and do the deed that catches its eye, and it joins you.',
      'A bound Eidolon gives a gift outside of fights, such as better foraging, calmer nights at camp, more gold or a choice of what you hunt. No Eidolon changes anything in a fight or in the Colosseum.',
      'You can bind one Eidolon at level 10, and up to four by level 70. Change them for free at any Spirit Shrine.',
      'One of them walks beside you in the towns and in the wild, and you can give it a name.',
      'Earn its trust with an offering, a deed and a camp in its home. Then visit the places it remembers, hear its story and settle the score with its old rival. Each step makes its gift stronger and costs Anima Shards.',
      'The new Eidolons screen shows who is with you, what comes next and where the others may be found.'
    ]
  },

  {
    version: 'v1.25.1',
    date: '2026-12-28',
    title: 'Know Your Enemy',
    saveVersion: 15,
    highlights: [
      'The information window of a monster now shows which elements it is weak to and which it resists, with how much more or less damage they do. Open it in battle with the ⓘ beside its name.',
      'The Reference Wiki lists the element, weaknesses and resistances of every monster.'
    ]
  },

  {
    version: 'v1.25.0',
    date: '2026-12-28',
    title: 'Hidden Edges',
    saveVersion: 15,
    highlights: [
      'Every piece of armor now carries a secondary stat. Light armor helps spells and critical strikes, Medium armor helps you hit and pierce armor, Heavy armor helps you block.',
      'Boots bring Luck: a little more experience from battles and better finds when you forage.',
      'Armor you already own has its new stat right away. Unique armor gives twice as much.',
      'Twelve new unique items drop from monsters between level 14 and 97: three knives and nine pieces of armor, each with two secondary stats and its own picture.',
      'The Kastengard Custodian now has a unique of its own.',
      'Eidas Ascendant hits 5% harder, so the final battle stays as demanding as before.'
    ]
  },

  {
    version: 'v1.24.0',
    date: '2026-12-28',
    title: 'The Road Home',
    saveVersion: 15,
    highlights: [
      'Arkan heroes have a storyline of their own: ten new quests from level 15 to 60 tell how Kuraan was really lost, and how it is won back.',
      'New hunting ground, the First Circle, at level 51: the ruined Arkan capital in the heart of Kuraan. Every hero can go there.',
      'Three new monsters live there, and a new boss, the Ringkeeper, waits at level 55.',
      'Whoever ends the Ringkeeper chooses one of five runic weapons as a reward. Human heroes have their own quest for it.',
      'Camp Marshal Serath now speaks to an Arkan hero as someone who is coming home.',
      'Arkan heroes who finish the story find a new chapter in the Journal.',
      'Already past these levels? The story is waiting where you left it.'
    ]
  },

  {
    version: 'v1.23.0',
    date: '2026-12-28',
    title: 'Trial and Glory',
    saveVersion: 15,
    highlights: [
      'Take up to two Trials into the Colosseum. Each one changes a rule and adds half again to the Honor for a clear.',
      'Three Bounties are posted at the Colosseum: special goals that pay extra Honor, and you can swap one.',
      'A new Codex records your deeds and pays Honor for each, including many you have already done.',
      'During a fight you can see which Trials are in force.',
      'The reference wiki lists every Trial, Bounty and deed.'
    ]
  },

  {
    version: 'v1.22.0',
    date: '2026-12-26',
    title: 'Into the Scene',
    saveVersion: 14,
    highlights: [
      'The fight now fills the whole screen, and the menu, bars and messages are part of the picture.',
      'Every hero, monster, boss and companion is redrawn in a chunkier pixel style.',
      'Sizes differ much more: rats are small, giants are big, and bosses tower over you.',
      'Techniques open as a list with their names and Energy costs, so you no longer have to know the icons.',
      'Scroll the messages at the top to read back the whole fight, or tap them for a larger window. Simple graphics is there too.',
      'It works upright and sideways on a phone, and on a laptop.',
      'On a sideways phone a small button in battle switches to full screen.'
    ]
  },

  {
    version: 'v1.21.0',
    date: '2026-12-26',
    title: 'First Steps',
    saveVersion: 14,
    highlights: [
      'New heroes can choose to see short tips while they play, each one beside the command it is about.',
      'Every tip can be hidden, and all of them can be stopped at any time.',
      'Existing heroes can start the tips with Start Tutorial, next to Export Save.',
      'The defeat screen now says what dying really costs. The cost itself has not changed.'
    ]
  },

  {
    version: 'v1.20.0',
    date: '2026-12-26',
    title: 'Blow for Blow',
    saveVersion: 13,
    highlights: [
      'Every hero, monster and companion now has an attack pose, for each class, race and gender.',
      'Caster classes raise their staff to cast, and spells fly across the battlefield in the colour of their element.',
      'Monsters throw their own elemental techniques at you, and Rangers shoot arrows from where they stand.'
    ]
  },

  {
    version: 'v1.19.0',
    date: '2026-12-26',
    title: 'Every Road Drawn',
    saveVersion: 13,
    highlights: [
      'Every hunting ground and every monster is now drawn, up to level 100 and Eidas Ascendant.',
      'All eight towns have their own picture, and the Colosseum has its own arena.',
      'Summoners see their companion in battle: it stands beside your hero, strikes, takes blows and falls.',
      'Monster lists show new, larger portraits that match the monsters you fight.'
    ]
  },

  {
    version: 'v1.18.0',
    date: '2026-12-25',
    title: 'A World Redrawn',
    saveVersion: 13,
    highlights: [
      'Battles come to life: your hero and your foe now face each other in a drawn scene, with hits, ' +
        'misses, heals and charged blows you can see.',
      'The first eight hunting grounds are drawn this way, from the Plains of Averast to the Ruins of ' +
        'Kastengard, with every monster in them. The rest of the world follows later.',
      'Your hero wears the clothes and weapon of their class in these scenes, for all 21 classes. A Legendary ' +
        'class adds its own mark.',
      'Prefer it calm? Tick Simple graphics on the battle screen.',
      'Every item, technique and Relic has a new, larger picture. Gear shows its level: worn iron at the ' +
        'start, runes, ice and storm light later on.',
      'The game opens faster, above all on a phone, and fights start without a wait.',
      'Messages no longer say "the The" or use the wrong "a" or "an".'
    ]
  },

  {
    version: 'v1.17.0',
    date: '2026-12-24',
    title: 'The Colosseum',
    saveVersion: 13,
    highlights: [
      'The Colosseum opens at Skyspire Landing for heroes of level 100 who have finished The Ascendant\'s ' +
        'Fall. Win five fights in a row on at most 12 supplies: three Champions, the Society Anima-Horror and ' +
        'Eidas Ascendant.',
      'Every tier you clear opens a harder one. How high can your hero climb?',
      'Losing costs only the run: no gold, no items, no Haunting, and your Fury stays. You keep the Honor ' +
        'for the fights you won.',
      'Honor earns titles, from Contender to Victor Eternal, shown on the Status screen.',
      'Clearing a tier also earns Relic Shards. Forge and improve seven Relics with them, and wear two at a ' +
        'time. Relics only work inside the Colosseum.',
      'The arena has its own rules: each new companion you summon in a run costs more Energy than the last, ' +
        'and from the 21st round of a fight your opponent hits harder and harder.',
      'Rangers and Dragoons hit harder: Marksman\'s Eye and Dragon\'s Might now give +27% Damage instead of ' +
        '+12%. A tip for both: carry a shield.',
      'The first levels are easier. Heroes below level 5 no longer feel Fear from slightly stronger foes, ' +
        'and until level 3 the plains only send level 1 and 2 monsters and no Champions.',
      'Every new hero who starts with a wand knows Firebolt.'
    ]
  },

  {
    version: 'v1.16.0',
    date: '2026-12-24',
    title: 'Fair Warning',
    saveVersion: 12,
    highlights: [
      'The great bosses from level 40 on now gather their strength for a charged blow, and keep ' +
        'attacking while they do. The battle log warns you: Defend to halve the blow, or break it with ' +
        'one mighty hit or a Limit Break.',
      'Foes five or more levels above you now hit twice as hard. Outlasting them on healing potions is no ' +
        'longer a safe plan. Fights closer to your level have not changed.',
      'Radiant Smite now heals with your Strength or your Intelligence, whichever is higher, so ' +
        'Crusaders and Paladins get far more out of it.',
      'Shadowstep Strike and Dice Throw hit harder.',
      'The unique treasure of each boss now drops as often as the wiki says, 4 or 5 times in a hundred. ' +
        'Until now other loot often pushed it aside.',
      'Energy Crystals are much cheaper: they now cost about the same as Energy Stones for the Energy ' +
        'they give. Crystals you find also sell for less.',
      'If the game can\'t open your saved character, it now tells you and keeps the save safe instead of ' +
        'starting over. You can find saves it set aside under Kept Saves.',
      'Long item lists are easier to handle. Identical items stack, and you can filter and sort your ' +
        'backpack, your vault and what you sell, or sell, discard, deposit and withdraw in one go. Shops ' +
        'show level requirements and tell you why you can\'t buy something.',
      'When loot is too heavy to carry, you can now drop items from the victory screen to make room.',
      'New heroes see what every skill does, and which weapon they will start with, before they choose.',
      'You can play the whole game with the keyboard: Tab to move, Enter or Space to choose, Escape to ' +
        'close a window. Most pop-up alerts are now messages inside the game, the Shrine asks before it ' +
        'takes your shards, and unsaved technique sets are marked.',
      'Smaller fixes: healing techniques show the exact amount they heal, The Oruk opens at level 6, the ' +
        'Ashwood Spear deals 5 damage instead of 7, and Spellweave correctly says it raises weapon damage. ' +
        'Hard-to-read text and a large gap on phones are fixed too.'
    ]
  },

  {
    version: 'v1.15.0',
    date: '2026-10-29',
    title: 'The Severed Bond',
    saveVersion: 12,
    highlights: [
      'The strongest foes past level 60 now turn on a summoner\'s bound elemental. Wardens and ' +
        'constructs use Cleaving Roar to strike you both, Anima-casters use Banish Conduit to strike ' +
        'your companion directly, and every great boss from level 60 on can Banish it too. When a boss ' +
        'tears at the bond, you feel it: the summoner loses 30% of their health. Foes never waste these ' +
        'on a hero who has no companion.',
      'An elemental overwhelmed by a much stronger foe can no longer be commanded either: Conflagration, ' +
        'Renewing Tide, Bulwark and Tailwind wait until you face a foe within five levels.',
      'The four elementals have new portraits.',
      'Knife and polearm fighters get a level-5 weapon at last: the Scout\'s Dirk and the Watchman\'s ' +
        'Spear, sold in Ju`Mak and Laik and dropped by the Estari Construct. Two Ashwood Spears can also ' +
        'be reforged into a Watchman\'s Spear in Eldor.',
      'Shadowlash II now needs Conjuration 8, like the second rank of every other spell, and is taught ' +
        'in Ju`Mak. Heroes who already know it keep it.'
    ]
  },

  {
    version: 'v1.14.0',
    date: '2026-10-29',
    title: 'Every Rank Counts',
    saveVersion: 12,
    highlights: [
      'Every rank of a technique is now worth learning. Cleave, Impale, Vital Strike, Flurry, Crosscut ' +
        'and Channeled Strike grow stronger with each rank instead of peaking at the fifth, and the ' +
        'advanced ranks of Firebolt, Starspark, Tidal Lance, Shadowlash and Lifetap now hit harder ' +
        'than the ones before them. The middle weapon ranks strike a little softer to make room.',
      'Armor works both ways. Weapon techniques now multiply what gets past a monster\'s armor, and ' +
        'just as your armor blunts enemy magic, a monster\'s armor now blunts your elemental spells ' +
        'at half strength. A technique or spell cast in fear against a much stronger foe no longer ' +
        'slips past its guard.',
      'Warrior and Thief class techniques now strike with your weapon, so they grow with your blade ' +
        'instead of your Intelligence. Smite and Bulwark Strike become plain weapon strikes. The ' +
        'Legendary classes teach a weapon form of their technique — Severing Edge, Vault-Breaker\'s ' +
        'Blow and Echo of the Blade — and heroes who already hold the Legendary receive it at once.',
      'Seer\'s Ward now adds Spell Power, and casting it again refreshes it rather than stacking.',
      'Anima Reckoning, the Magus\'s verdict of pure Anima, is no longer an elemental spell: it now ' +
        'ignores a monster\'s armor and magic armor, and hits harder.',
      'Companions have been rebalanced. The Tidal Undine only heals once you fall below 60% health, ' +
        'and its healing grows more slowly. Companion attacks hit a little lighter overall; the ' +
        'Granite Golem shares each taunted blow with you instead of taking all of it; the Ember ' +
        'Salamander\'s Burn grows with your Intelligence while Ember Lash hits lighter; and Gale Slash ' +
        'hits about half as hard. Your companion no longer draws on Attunement or Spell Power, and ' +
        'its elemental attacks now meet half a monster\'s armor, like your own spells.'
    ]
  },

  {
    version: 'v1.13.0',
    date: '2026-10-28',
    title: 'Every Academy Teaches Its Own',
    saveVersion: 12,
    highlights: [
      'Academies no longer all teach the same book. Each one now carries the ranks that suit the ' +
        'country around it: Eldor drills the first rank of everything, Ju‘Mak the second, and the ' +
        'later ranks are taught further out — Saratus, Kastengard, Kuraan, Frosthold, and finally ' +
        'Skyspire Landing, where the master ranks are taught and nowhere else. Starspark III is no ' +
        'longer something you buy on your first afternoon in the capital.',
      'Nothing is hidden from you. Any rank your local Academy does not carry is still listed, ' +
        'under "Taught elsewhere", named with the town that does teach it and the level you need ' +
        'to get there — so the Academy doubles as a signpost for where to travel next. Every ' +
        'first rank stays available in the starting city, and every technique you have already ' +
        'learned is yours to keep, wherever you learned it.',
      'Each Academy has a tradition of its own, named on its door: the Ju‘Mak drill-yard\'s quick ' +
        'and quiet trades, the Arkan battlemage schools of Saratus, the Vanguard proctors\' arms ' +
        'and shields at Kastengard, close work and the shaping arts with the Kuraan column, the ' +
        'long guard at Frosthold, and the Society\'s last masters at Skyspire. A town\'s own schools ' +
        'are listed first — but everything within its rank is still taught to anyone who walks in.',
      'The Reference Wiki now names the Academy that teaches each technique, so you can plan a ' +
        'chain before you set out.',
      'Bosses stand taller. Every boss from the Foothills Matriarch onward has more health and ' +
        'hits harder, so even a well-prepared hero pays for each victory in blood or potions. Come ' +
        'with your best gear and a full pack: a hero who arrives under-equipped will usually lose.'
    ]
  },

  {
    version: 'v1.12.0',
    date: '2026-10-23',
    title: 'The Whole Arsenal',
    saveVersion: 12,
    highlights: [
      'Monsters fight with their whole arsenal. Every monster\'s special attacks now grow with the ' +
        'monster, so the spells of the far north hurt like the far north. Bosses lean on their ' +
        'techniques more and swing less, and the red moon\'s judgment is the most terrible blow in ' +
        'the game.',
      'Armor, shields and braced stances now also blunt magical attacks, at half strength.'
    ]
  },

  {
    version: 'v1.11.0',
    date: '2026-10-23',
    title: 'The Hero Tree',
    saveVersion: 12,
    highlights: [
      'Your classes now grow together. The callings you choose at levels 5, 30 and 60 are ' +
        'permanent and always active: no more Primary and Secondary slots, and no more losing a ' +
        'class by deactivating it. Your Status screen shows them as your Hero Tree.',
      'Class experience is shared between the classes still learning; once a class is mastered, ' +
        'its share goes to the others.',
      'Legendary classes get a slot of their own on top, and you can swap between the ones you\'ve ' +
        'unlocked at any Academy without losing their progress. Existing heroes keep every class ' +
        'level and ability they\'ve earned.',
      'Footwork rewritten. Dodging now comes from Dexterity, with less gained from each point the ' +
        'more you have, so even the nimblest hero can\'t slip every blow. Your Dodge skill, dodge ' +
        'abilities, shrine blessings and footwork techniques now make that chance bigger instead of ' +
        'adding a fixed amount. Thieves, Rogues, Gambits and Assassins finally get full use from ' +
        'their dodge abilities. Bosses are also quicker: most will strike first unless you clearly ' +
        'outclass them.',
      'Armor that holds. Heavy and medium armor now pay off when a blow lands: the better you know ' +
        'your armor, and the more Endurance behind it, the less each hit hurts. Light armor stays ' +
        'the armor of quick feet.',
      'Old Conjurers made whole. If your Conjurer learned Summon Elemental before the companion ' +
        'update, that retired technique is now cleared away and the 5 Class Levels you spent on it ' +
        'are returned, ready for a Pact.'
    ]
  },

  {
    version: 'v1.10.0',
    date: '2026-10-21',
    title: 'Keen Edges & Lucky Coins',
    saveVersion: 11,
    highlights: [
      'New combat stats. Your hero now has Critical Strike Chance, Critical Strike Damage, ' +
        'Accuracy, Armor Penetration, Block, Spell Power and Luck — check the new Combat Stats ' +
        'section of your Status screen. Every hero starts with a 5% chance to land a critical ' +
        'strike, with weapons and with damaging techniques alike.',
      'Every weapon type now carries a signature stat: Swords add Accuracy, Knives add Critical ' +
        'Strike Chance, Polearms pierce Armor, Hand-to-Hand weapons add Critical Strike Damage, ' +
        'Rods add Spell Power, and Shields can now block blows. Better gear carries more.',
      'Eight class abilities gained a bonus effect on top of what they already did: Opportunist, ' +
        'Killing Instinct, Marksman\'s Eye, Dragon\'s Might, Barrier Ward, Arcane Might, Anima ' +
        'Mastery and Lucky Coin. If you already learned one, you have the bonus now. Arcane Might ' +
        'and Anima Mastery now also strengthen your techniques.',
      'Seven new blessings at the Spirit Shrine, one for each new stat.',
      'Fear still rules: the new stats weaken when you fight above your level, and fade entirely ' +
        'against a foe five or more levels beyond you.',
      'Item, area, technique and quest descriptions read cleaner, without stray archive notes.'
    ]
  },

  {
    version: 'v1.9.0',
    date: '2026-07-25',
    title: 'The Conjurer Binds a Companion',
    saveVersion: 11,
    highlights: [
      'The Conjurer walks with a servant again — and this time it fights. Bind one of four ' +
        'elementals (an Ember Salamander, Tidal Undine, Granite Golem, or Gale Sylph); it battles ' +
        'at your side, keeps its wounds between fights, and answers your commands. Fire burns ' +
        'foes over time, Water heals and cleanses you, Earth draws blows onto itself, and Wind ' +
        'sharpens your own magic. Bind a different elemental and the old one steps aside; let it ' +
        'fall in battle (or fall yourself) and you\'ll need to bind again.',
      'Enemies can now strike at your companion directly — a guardian\'s Taunt pulls a foe\'s ' +
        'plain attacks off you, and a few foes have learned specials that can hit your companion, ' +
        'or you both at once.',
      'Your companion is right there on the battle screen — its own health bar sits with your ' +
        'Vitality, showing when it is guarding you or overwhelmed by a far stronger foe — and its ' +
        'health is listed on your Status page between fights.',
      'Six more technique chains now run their full course. Starspark, Tidal Lance, Shadowlash, ' +
        'Lifetap, Vital Strike and Flurry each gain their late-game ranks up to rank IX — 42 new ' +
        'ranks in all, taught in the far-north academies — so Firebolt is no longer the only ' +
        'spell a master can carry to the end of its chain, and the knife and unarmed chains run ' +
        'as far as the sword and polearm ones do.'
    ]
  },

  {
    version: 'v1.8.1',

    date: '2026-07-19',
    title: 'Clearer Coin & Visible Magic',
    saveVersion: 10,
    highlights: [
      'Money now reads the same everywhere: your balance shows plain gold until you\'ve earned ' +
        'your first Platinum piece, and from then on always shows its full gold value alongside ' +
        '(1 Platinum = 100 Gold) — so what you carry is always directly comparable to a shop ' +
        'price. The Vault also explains that deposits and withdrawals are entered in gold, with ' +
        'conversion handled for you.',
      'The five magic schools finally show their worth on the Skills panel: each one now ' +
        'displays the bonus spell power your training grants its techniques — a bonus that has ' +
        'been quietly strengthening your spells since the great rebalance, just never shown.'
    ]
  },

  {
    version: 'v1.8.0',
    date: '2026-07-19',
    title: 'The Expanded Curriculum',
    saveVersion: 10,
    highlights: [
      'The Academies of Averast have expanded their curriculum: every skill now has its own ' +
        'technique chain — 72 new techniques across 18 chains, including the first guard-breaking ' +
        'and strike-sapping debuffs, bleeding wounds, defensive battle stances, a caster\'s ' +
        'power-gathering attunement, shield blows, rod strikes, and coin-lifting cutpurse work. ' +
        'The Techniques and Academy pages now sort everything with type tabs (damage, buff, ' +
        'debuff, and more), and every technique explains exactly what it does before you learn it.',
      'The armories have restocked: paired offhand blades and cesti are finally on sale — from ' +
        'the humble Twinfang Dirk all the way to the King\'s Fang — so fighting with a weapon in ' +
        'each hand truly works at last, crowned by the new Crosscut technique that strikes with ' +
        'both blades in one motion.',
      'Lost things have resurfaced: a too-tempting circlet with a hollow king\'s curse now waits ' +
        'in mid-level hunting grounds (choose your headwear carefully — a Spirit Shrine can free ' +
        'you, for a price), battle trophies and lore curios can now be sold to any shopkeeper, ' +
        'and Arkan runecraft can distill Wardframe Rune Shards into Crystals of Pure Anima.',
      'The Reference Wiki now answers the two questions every pack-rat asks: where does this come ' +
        'from, and what is it for? Every item lists its full sources (shops, drops, foraging, ' +
        'quests, recipes, the AA Exchange) and everything that consumes it. And a small mercy: ' +
        'your gold now sits in plain view beside your health and energy bars, updating as you ' +
        'earn and spend.'
    ]
  },

  {
    version: 'v1.7.0',
    date: '2026-07-17',
    title: 'The Traveler\'s Arc & the Reference Wiki',
    saveVersion: 10,
    highlights: [
      'Quests now unfold as a journey across the realm. Instead of the capital handing out nearly ' +
        'every early calling, each town\'s tavern offers the tasks suited to its own lands — and a ' +
        'new frontier hall, Skyspire Landing, opens in the far north for the final leg (the ' +
        'Kastengard outpost has gained a tavern of its own, too).',
      'The Explore map is clearer: destinations are now cards, each showing a recommended level ' +
        'range at a glance, so you know what you\'re walking into before you set out.',
      'Arkan heroes come into their own. Your homeland\'s plains now hold dangers of their own — ' +
        'including the runic Saratus Wardframe, a warded training construct — and you can answer ' +
        'your first calling and choose a class in Saratus itself, no longer forced to travel to the ' +
        'human capital. New Arkan trials carry your early path, and you can always journey home to ' +
        'Saratus even before the usual level gate.',
      'A new Reference Wiki, linked in the footer, is a full field guide to Van Arius — every item ' +
        '(and where it\'s sold or dropped), every monster with its stats and drop rates, every ' +
        'area and its level range, plus all techniques and synthesis recipes.'
    ]
  },

  {
    version: 'v1.6.0',
    date: '2026-07-17',
    title: 'Sharper Battles & the Skyspire Landing',
    saveVersion: 10,
    highlights: [
      'Armour no longer makes you all but untouchable. Every blow now lands at least a share of ' +
        'its force no matter how well-armoured you are, so ordinary monsters are a real threat ' +
        'again — while prepared heroes still win their boss fights, at a price.',
      'Magic comes into its own. Your magic-school skills now sharpen your spells as they grow, ' +
        'Intelligence trains those schools faster, and a Rod is finally a caster\'s weapon — with ' +
        'one equipped your techniques cost less Energy and strike harder, so casting keeps pace ' +
        'with the blade instead of falling behind it.',
      'Levelling is slower and steadier, and your class no longer masters every ability in a ' +
        'handful of fights. In return, your weapon, armour and magic skills finally climb as you ' +
        'take on tougher foes — a veteran hero is no longer stuck with a novice\'s skills.',
      'The purse is tighter and more interesting: shops pay less for your cast-offs and the very ' +
        'best gear costs more, Anima Shards begin trickling in from your earliest fights instead ' +
        'of only late in the journey, and camping gear now improves gradually across the whole ' +
        'road north rather than maxing out within a few levels.',
      'Quest trinkets stop cluttering your pack once no quest or recipe still needs them, and ' +
        'boss-only materials can no longer be foraged out of the wilds — the boss must be faced.',
      'A new far-northern haven, Skyspire Landing, opens at level 85, so the endgame\'s shops and ' +
        'quests are no longer all crammed into a single town.',
      'Fixed a long-standing trap: The Oruk could become impossible to complete if you out-levelled ' +
        'it after accepting — once accepted, a quest can now always be turned in.',
      'A top-to-bottom balance and progression pass — every combat number was locked by simulation ' +
        'before shipping, and your existing save carries over unchanged.'
    ]
  },

  {
    version: 'v1.5.0',
    date: '2026-07-13',
    title: 'Living Monsters & The Twelve Callings',
    saveVersion: 10,
    highlights: [
      'Monsters can now fight with intent. Many will rear back to gather force for a heavy ' +
        'charged blow — when you see the wind-up, brace with Defend to blunt it, or answer with ' +
        'a hard enough strike (any Limit Break will do) to shatter the charge outright. Gamble ' +
        'on a weak hit, though, and you will eat the full blow.',
      'Different foes bring different tempers: casters weave far more techniques, brutes grow ' +
        'more eager to charge as they near death, guardians raise their shield and blunt your ' +
        'next swing, and a rare few will hold their charge back until your guard drops. The ' +
        'lands near home stay as simple as ever — the deeper north you travel, the craftier ' +
        'the wilds become.',
      'Three bosses — the Foothills Matriarch, the Juneros Leviathan, and the Kastengard ' +
        'Custodian — now fight with tempers of their own.',
      'The Master\'s Calling at level 60 has grown from three paths to twelve: every advanced ' +
        'class now faces a true choice between two callings. Gladiators may become the ' +
        'Shadowknight or the reckless Berserker; Crusaders the Paladin or the unbreakable ' +
        'Warden; Wizards the Magus or the Conjurer; Sages the Cleric or the Seer; Rogues the ' +
        'Gambit or the Assassin; Mercenaries the Ranger or the Dragoon.',
      'The new Conjurer commands what no hero of Van Arius has before: its Summon Elemental ' +
        'binds an Elemental Servitor to the battle, attuned to whichever Anima grade your enemy ' +
        'resists least, striking on its own each round while you fight on — pay Energy once and ' +
        'let it work.',
      'Nine new class techniques arrive with the new callings, from the Berserker\'s frenzy to ' +
        'the Dragoon\'s leaping strike.'
    ]
  },

  {
    version: 'v1.4.2',
    date: '2026-07-12',
    title: 'Academy Technique Info',
    saveVersion: 10,
    highlights: [
      'You can now inspect any technique at the Academy before you learn it — click the ⓘ next to ' +
        'it to see exactly what it does, which stat it scales with, and its damage or healing ' +
        'range, so you always know what you are paying Training Points for.'
    ]
  },

  {
    version: 'v1.4.1',
    date: '2026-07-12',
    title: 'Clearer Stats & Combat Info',
    saveVersion: 10,
    highlights: [
      'Every stat on the Status screen now has an ⓘ button — click it to see exactly what that ' +
        'stat does for your character.',
      'When you level up, the Status screen now spells out your unspent Stat Points and what ' +
        'they are for, so a fresh level-up is never a mystery.',
      'The Status screen is reorganised into two easier-to-read columns — your stats (now with a ' +
        'Derived Stats panel showing Damage, Armor, Magic Armor, Hit Points and Energy) on one ' +
        'side, your skills on the other.',
      'Technique info now tells you which stat a technique scales with, and shows its damage or ' +
        'healing as a range rather than a single number.',
      'In battle, every action — Attack, Defend, your techniques, items, and Limit Breaks — now ' +
        'has an ⓘ you can open to see its effect, Energy cost, and damage or healing range before ' +
        'you commit to it.'
    ]
  },

  {
    version: 'v1.4.0',
    date: '2026-07-12',
    title: 'Advantage Points & Quest Pacing',
    saveVersion: 10,
    highlights: [
      'Every battle victory now also earns Advantage Points, a second currency you can spend ' +
        'without ever opening your coin purse.',
      'A new AA Exchange has opened in Laik and Frosthold Waystation, selling gear, crystals, ' +
        'spheres, and energy stones for Advantage Points instead of gold — including a handful ' +
        'of Exchange-only items, up to a level-100 prestige set of Tourney Regalia.',
      'Your quest journal is now capped at 3 active quests at a time, so taverns no longer dump ' +
        'their entire quest list on you at once; finish or abandon a quest to make room for more.',
      'Multi-part questlines now unlock their next chapter automatically as you hand in the one ' +
        'before it, instead of every chapter appearing at once.',
      'Some champion monsters now fight with a trick of their own: a few drink back the blood ' +
        'they draw, some grow steadily more savage the longer a fight runs, some shrug off the ' +
        'first spell you throw at them, some poison every bite, and some simply guard a far ' +
        'richer prize. Bosses, too, now pull a scripted trick or two of their own once a battle ' +
        'has run long enough.',
      'Building a big enough Fury kill-streak now unlocks a class Limit Break in battle — Rage, ' +
        'Dragon Kick, or Hurricane Blow depending on your calling — a devastating strike that ' +
        'spends your entire streak in one go.',
      'You can now Forage in any hunting ground for local materials and provisions, right ' +
        'alongside Hunt and Camp — though it shares Camp\'s same risk of a robbery or ambush.',
      'New cheap tavern provisions — Trail Rations, Honeyed Mead, and Kuraan Spice Tea — restore ' +
        'Energy for a few gold at early and mid-level towns; a rarer Forager\'s Bundle can only ' +
        'be found while foraging.',
      'The Town screen now shows one facility at a time (Shop, Inn, Vault, and so on) instead of ' +
        'stacking every service onto a single crowded page.',
      'The bars at the top of the screen now carry your hero\'s name, calling, level, and ' +
        'lifetime monster kills at a glance.',
      'Fixed a display bug where some status bars (Health, Energy, and others) could render with ' +
        'no visible color fill.',
      'Exporting or importing your save now opens a proper copy/paste window with a Copy button, ' +
        'instead of a clunky browser popup — and results from Hunting, Camping, and Foraging now ' +
        'show up as a quick on-screen message instead of an interrupting popup.'
    ]
  },

  {
    version: 'v1.3.1',
    date: '2026-07-11',
    title: 'Bugfix Release',
    saveVersion: 9,
    highlights: [
      'Fixed camping from the sidebar freezing the game when you were ambushed in your sleep.',
      'Quest materials now drop even from monsters far below your level, so collect quests — ' +
        'including "The Trials of Ascension" and "Vaultbreaker\'s Reckoning" — can no longer ' +
        'become permanently uncompletable if you out-level their hunting grounds.',
      'Eidas\' Echo now actually drops its seal and its unique blade, making the Heir of the ' +
        'Echo class obtainable.',
      'Arkan heroes can now always return to their home town of Saratus, whatever their level.',
      'The battle log now follows the newest events, the Attack button shows its energy cost, ' +
        'and running out of energy in battle is explained instead of silently disabling buttons.',
      'Selling a unique or quest item and importing a save over an existing hero now ask for ' +
        'confirmation, and loot too heavy to carry warns you before it is forfeited.',
      'Assorted fixes: Fury now counts a kill that levels you up, health no longer exceeds its ' +
        'maximum after deactivating a class, shrine blessings tick when a monster flees, and ' +
        'drag-and-drop highlights no longer get stuck.'
    ]
  },

  {
    version: 'v1.3',
    date: '2026-07-11',
    title: 'The Level-100 Arc',
    saveVersion: 9,
    highlights: [
      'Playable level range extended from 40 all the way to 100.',
      'Six new northward regions to explore: the Forests of Kuraan, the Majiku Highlands, the ' +
        'Frozen Reaches (Ukai), the Estari Ruins, the Skyspire, and the Red Moon.',
      'Around 13 new hunting grounds plus 2 new settlements, including Frosthold Waystation as ' +
        'the new late-game hub.',
      'Roughly 40 new monsters and 6 new bosses, culminating in the capstone battle against ' +
        'Eidas Ascendant at level 100.',
      'New high-tier weapons and armor, and technique ranks extended up to rank 9.',
      'Tier-3 classes (Shadowknight, Magus, Gambit) now unlock at level 60 via "The Master\'s ' +
        'Calling".',
      'The story continues through Chapter III, Chapter IV, and a new Epilogue.'
    ]
  },

  {
    version: 'v1.2',
    date: '2026-07-10',
    title: 'Skills, Classes & Content',
    saveVersion: 9,
    highlights: [
      'Use-based skills now shape combat directly: weapon and armor skills scale your damage ' +
        'and defense as they train up.',
      'Dodge, Double Attack, Thievery, and Dual Wield all train with use and pay off in battle; ' +
        'a new offhand equipment slot supports Dual Wield.',
      'Spellcasting now checks Intelligence for hit/miss, and a new Curse status can afflict ' +
        'you in battle.',
      'Full three-tier class progression across 15 classes, including tier-3 Shadowknight, ' +
        'Magus, and Gambit, plus three hidden Legendary classes.',
      'Graded Crystals and Spheres, energy stones, and a synthesis economy with over 30 new ' +
        'recipes; around 20 new Spirit Shrine buffs.',
      'New town of Laik and a Kastengard outpost; the Arkan race is playable with its own start ' +
        'in Saratus.'
    ]
  },

  {
    version: 'v1.1',
    date: '2026-07-10',
    title: 'Combat Depth',
    saveVersion: 8,
    highlights: [
      'Champion hunts and camp ambushes (with a chance of robbery while you sleep) add risk and ' +
        'reward to hunting and camping.',
      'Escaping a battle can now fail, depending on how outmatched you are and how badly ' +
        'wounded your foe is.',
      'Elemental damage types and elemental defenses arrive in combat.',
      'Death now has real consequences: you can lose a share of your carried gold, be cursed ' +
        'with the Haunting affliction, or lose an item where you fell.',
      'New weapon techniques (Cleave, Impale, Vital Strike, Flurry) and a Defend action that ' +
        'halves an incoming blow.',
      'Boss fights and new Spirit Shrine buffs.'
    ]
  },

  {
    version: 'v1.0',
    date: '2026-07-10',
    title: 'The Remake',
    saveVersion: 8,
    highlights: [
      'The original herorpg.net (2004-2008) reconstructed as a single-player browser game.',
      'Character creation for Humans (starting in Eldor) and Arkan (starting in Saratus), with ' +
        'skill points and a name of your choosing.',
      'Hunting, battles, and looting across the towns of Eldor, Ju\'Mak, and Saratus.',
      'Techniques learned at the Academy and quests taken from the Tavern.',
      'Warrior, Magician, and Thief classes with an advanced tier to grow into.',
      'Save export/import so you can back up or move your character.',
      'Levels 1 through 40 playable.'
    ]
  }

];

window.Game = Game;
