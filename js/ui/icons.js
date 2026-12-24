// HeroRPG remake — shared icon helper (Phase 8: pixel-art icons, layout, Actions panel, Hunt).
// One picture per id in assets/icons/<gameId>.png: items, techniques and Relics are 48x48 lit
// pixel art, monsters and companions still 32x32 Dungeon Crawl tiles (assets/CREDITS.md).
//
// Game.UI.icon(id, size) returns an <img> (class icon32 by default, icon48 or icon64 on request) whose
// onerror hides the element — so a missing/unmapped id degrades gracefully instead of showing a
// broken-image glyph.
//
// Long lists (Inventory, Shop, Techs) hold up to 190 icons, so a picture is only fetched when it is
// near the screen. One that has loaded before is requested normally: a lazy one would blink each
// time a screen redraws.

var Game = window.Game || {};

Game.UI = Game.UI || {};

Game.UI.loadedIcons = {}; // id -> true

Game.UI.icon = function (id, size) {
  var img = document.createElement('img');
  img.className = size === 64 ? 'icon64' : size === 48 ? 'icon48' : 'icon32';
  if (!Game.UI.loadedIcons[id]) img.loading = 'lazy'; // must be set before src
  img.onload = function () { Game.UI.loadedIcons[id] = true; };
  img.src = 'assets/icons/' + id + '.png';
  img.alt = '';
  img.onerror = function () { img.style.display = 'none'; };
  return img;
};

// A Relic's effects at a rank, in words (docs/SPEC-ENDGAME-LOOP.md section 6). js/ui/wiki.js
// has its own copy because wiki.html doesn't load this file; test_ui_arena.js keeps them equal.
Game.UI.relicEffectText = function (relic, rank) {
  var words = {
    damage_pct: ['%', ' weapon Damage'], spell_power_flat: ['', ' Spell Power'],
    hp_max_flat: ['', ' maximum HP'], armor_flat: ['', ' Armor'], magic_armor_flat: ['', ' Magic Armor'],
    crit_chance_flat: ['%', ' critical hit chance'], arena_recovery: ['%', ' recovery between fights']
  };
  return relic.effects.map(function (entry) {
    var w = words[entry.effect];
    var value = Game.Relics && Game.Relics.valueAt
      ? Game.Relics.valueAt(entry, rank)
      : entry.power * rank / BALANCE.RELIC_MAX_RANK;
    return '+' + Math.round(w[0] ? value * 100 : value) + w[0] + w[1];
  }).join(', ');
};

window.Game = Game;
