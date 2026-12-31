// HeroRPG remake — shared icon helper (Phase 8: pixel-art icons, layout, Actions panel, Hunt).
// One picture per id in assets/icons/<gameId>.png: 48x48 lit pixel art
// (docs/SPEC-ICONS.md, assets/CREDITS.md).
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

// id -> true. The four amounts are on nearly every screen, so they never wait.
Game.UI.loadedIcons = { currency_gold: true, currency_xp: true, currency_ap: true, currency_shard: true };

Game.UI.icon = function (id, size) {
  var img = document.createElement('img');
  img.className = size === 64 ? 'icon64' : size === 48 ? 'icon48' : 'icon32';
  if (!Game.UI.loadedIcons[id] && id.indexOf('status_') !== 0) img.loading = 'lazy'; // must be set before src; a status effect shows at once
  img.onload = function () { Game.UI.loadedIcons[id] = true; };
  img.src = 'assets/icons/' + id + '.png';
  img.alt = '';
  img.onerror = function () { img.style.display = 'none'; };
  return img;
};

// The four amounts a hero collects (docs/SPEC-ICONS.md, "Gold, XP, AP and Anima Shards"). The picture is
// decoration only: the amount always stands beside it in words.
Game.UI.amountIcon = function (kind) { // 'gold' | 'xp' | 'ap' | 'shard'
  var img = Game.UI.icon('currency_' + kind);
  img.className = 'amount-icon';
  return img;
};

// A text with the right icon before every amount in it: "Rest for 12 gold", "35g", "1 AP", "6 more shards".
// "Relic Shards" and percentages ("+2% XP") are something else and get none.
Game.UI.amountText = function (text) {
  var out = document.createElement('span');
  var amount = /\+?\d+(?:g\b|(?: more)? (gold|experience|XP|AP|Advantage Points?|Anima Shards?|shards?)\b)/g;
  var from = 0;
  var hit;
  text = String(text);
  while ((hit = amount.exec(text))) {
    if (hit.index > from) out.appendChild(document.createTextNode(text.slice(from, hit.index)));
    var word = hit[1] || 'gold';
    var kind = word === 'gold' ? 'gold' : /^(XP|exp)/.test(word) ? 'xp' : /^A(P|dv)/.test(word) ? 'ap' : 'shard';
    var part = document.createElement('span');
    part.className = 'amount';
    part.appendChild(Game.UI.amountIcon(kind));
    part.appendChild(document.createTextNode(hit[0]));
    out.appendChild(part);
    from = hit.index + hit[0].length;
  }
  if (from < text.length) out.appendChild(document.createTextNode(text.slice(from)));
  return out;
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
