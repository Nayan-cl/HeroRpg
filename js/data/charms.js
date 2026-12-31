// HeroRPG remake — Charms (docs/SPEC-CHARMS.md). [invented]; the forum only names "Charms and Jewelry" and a
// rabbit's foot (reference/forum/f-87.md, t-818.md), without effects. Rules: js/core/charms.js; numbers: js/balance.js.
// `goal` names a counter in js/core/charms.js and `need` how much of it is asked ('all' = its total).
// `noBoss`: nothing happens against a boss (docs/SPEC-CHARMS.md section 5). `effect` is shown only once the Charm is earned.

var Game = window.Game || {};
Game.Data = Game.Data || {};

(function () {
  function pct(x) { return Math.round(x * 100) + '%'; }
  var B = BALANCE;

  Game.Data.charms = [
    {
      id: 'charm_rabbits_foot', name: "Rabbit's Foot", goal: 'mastered', need: B.HUNTER_RANKS[0].count,
      goalText: 'Hunter rank Tracker: master ' + B.HUNTER_RANKS[0].count + ' monsters',
      effect: 'Your first escape attempt in a fight always works.',
      desc: 'Lucky for you. Less so for the rabbit.'
    },
    {
      id: 'charm_hollow_shell', name: 'Hollow Shell', goal: 'mastered', need: B.HUNTER_RANKS[1].count,
      goalText: 'Hunter rank Hunter: master ' + B.HUNTER_RANKS[1].count + ' monsters',
      effect: 'The first charged attack in a fight takes one round longer to build up.',
      desc: 'Hold it to your ear and you hear the sea. Hold it out and everyone else does.'
    },
    {
      id: 'charm_cracked_bell', name: 'Cracked Bell', goal: 'mastered', need: B.HUNTER_RANKS[2].count,
      goalText: 'Hunter rank Master Hunter: master ' + B.HUNTER_RANKS[2].count + ' monsters',
      effect: 'Stopping a charged attack gives you ' + pct(B.CHARM_BELL_ENERGY) + ' of your maximum Energy back.',
      desc: 'It rings once, and never on time.'
    },
    {
      id: 'charm_open_notebook', name: 'Open Notebook', goal: 'mastered', need: 'all',
      goalText: 'Highest hunter rank: master every monster',
      effect: 'In a fight you see what the monster will do next.',
      desc: 'You have written it all down. Now you only have to look it up in time.'
    },
    {
      id: 'charm_pilgrims_pebble', name: "Pilgrim's Pebble", goal: 'places', need: B.CHARM_PLACES,
      goalText: 'Find ' + B.CHARM_PLACES + ' places on your hunting trips',
      effect: 'Monsters 2 to 4 levels above you cause as much Fear as if they were one level lower.',
      desc: 'It has seen more of the road than you have.'
    },
    {
      id: 'charm_slow_hourglass', name: 'Slow Hourglass', goal: 'trophies', need: B.CHARM_TROPHIES,
      goalText: 'Win ' + B.CHARM_TROPHIES + ' trophies of legendary beasts',
      effect: 'From round ' + B.CHARM_HOURGLASS_ROUND + ' of a fight, everything you do costs at least ' + pct(B.CHARM_HOURGLASS_CUT) + ' less Energy.',
      desc: 'The sand is in no hurry. Neither are you.'
    },
    {
      id: 'charm_wardstone', name: 'Wardstone', goal: 'lairs', need: B.CHARM_LAIRS,
      goalText: 'Find ' + B.CHARM_LAIRS + ' Lairs',
      noBoss: true,
      effect: 'The first time you Defend in a fight, the next blow that lands on you does nothing. It does not work against bosses.',
      desc: 'Whoever carved the rune wanted very much to be left alone.'
    },
    {
      id: 'charm_last_candle', name: 'Last Candle', goal: 'eidolons', need: B.CHARM_EIDOLONS,
      goalText: 'Bond with ' + B.CHARM_EIDOLONS + ' Eidolons',
      effect: 'Once per hunting trip, a deadly blow leaves you at 1 HP. Not against a monster ' + B.FEAR_OVERWHELM_LEVELS + ' or more levels above you.',
      desc: 'It has been burning down for years and is still not finished.'
    },
    {
      id: 'charm_silver_mirror', name: 'Silver Mirror', goal: 'curses', need: B.CHARM_CURSES,
      goalText: 'Break the curses of ' + B.CHARM_CURSES + ' items',
      noBoss: true,
      effect: 'The first poison or curse in a fight does not take hold. It does not work against bosses.',
      desc: 'It shows you as you are. Other things find that unpleasant.'
    },
    {
      id: 'charm_twin_knot', name: 'Twin Knot', goal: 'classes', need: 1,
      goalText: 'Master your first class',
      effect: 'Your first technique in a fight costs no Energy.',
      desc: 'Two cords, one knot. Nobody remembers how to undo it.'
    },
    {
      id: 'charm_threefold_braid', name: 'Threefold Braid', goal: 'path', need: 3,
      goalText: 'Master all three classes of your path',
      effect: 'After three different techniques in a fight, the next one costs no Energy. Then the count starts again.',
      desc: 'One strand for what you were, one for what you became, one for what you chose.'
    },
    {
      id: 'charm_worn_banner', name: 'Worn Banner', goal: 'rankNine', need: 1,
      goalText: 'Learn a technique of rank IX',
      effect: 'You keep half of your Fury when you escape or are defeated.',
      desc: 'It has been in more retreats than victories, and came home from all of them.'
    },
    {
      id: 'charm_soft_soles', name: 'Soft Soles', goal: 'tracking', need: B.CHARM_SKILL_LEVEL,
      goalText: 'Reach Tracking level ' + B.CHARM_SKILL_LEVEL,
      noBoss: true,
      effect: 'You always act first in a fight, even in an ambush. It does not work against bosses.',
      desc: 'Nobody hears you coming. Sometimes that includes your friends.'
    },
    {
      id: 'charm_quick_flask', name: 'Quick Flask', goal: 'herbLore', need: B.CHARM_SKILL_LEVEL,
      goalText: 'Reach Herb Lore level ' + B.CHARM_SKILL_LEVEL,
      effect: 'The first item you use in a fight does not cost your turn.',
      desc: 'The cork comes out by itself. It takes some getting used to in bed.'
    },
    {
      id: 'charm_gamblers_die', name: "Gambler's Die", goal: 'honor', need: B.HONOR_RANKS[0].honor,
      goalText: 'Colosseum title ' + B.HONOR_RANKS[0].title + ': earn ' + B.HONOR_RANKS[0].honor + ' Honor',
      noBoss: true,
      effect: 'Every fight starts with a roll, except against a boss. 1: you lose ' + pct(B.CHARM_DIE_ENERGY) + ' of your maximum Energy. 2: the enemy acts first. ' +
        '3: nothing. 4: Dodge +' + pct(B.CHARM_DIE_DODGE) + ' for the fight. 5: your first ' + B.CHARM_DIE_FREE_ACTIONS +
        ' actions cost no Energy. 6: your first hit is critical.',
      desc: 'Six sides, and one of them does not like you.'
    }
  ];
})();

window.Game = Game;
