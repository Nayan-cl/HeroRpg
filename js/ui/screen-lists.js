// Item lists and money formatting shared by several screens.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;

  // v1.6 P3 (EI-3b, SPEC-V1.6-REBALANCE.md §3, REVIEW-2026-07-16.md EI-3) [invented]: a quest_
  // material nothing can still need (Game.Quests.materialStillUseful, EI-3a) is pure inventory
  // clutter — sell/discard confirms skip the extra click ONLY for this case, never for a
  // quest_ item some quest is still actively collecting (that keeps the normal confirm — an
  // accidental discard mid-collection would cost real progress) and never for a non-quest_ item.
  // Defensive default: if the helper is ever unavailable, treat the item as STILL useful (keep
  // the confirm) rather than silently dropping the safety net.
  function isSpentQuestMaterial(c, itemId) {
    if (!itemId || itemId.indexOf('quest_') !== 0) return false;
    if (!(Game.Quests && Game.Quests.materialStillUseful)) return false;
    return !Game.Quests.materialStillUseful(c, itemId);
  }

  // v1.8.1 (playtest feedback 2026-07-19 #3, docs/REVIEW-2026-07-19-FEEDBACK.md): ONE money
  // formatter for every balance display. Prices/rewards/deposits speak plain gold everywhere,
  // so a balance shows plain gold too until Platinum exists ([archived: Gold.md — "100 Gold
  // pieces equals 1 Platinum piece"]), then keeps the archived p/g denomination WITH its
  // gold-equivalent alongside, so a balance is always directly comparable to a price.
  function formatMoney(platinum, gold) {
    if (!platinum) return gold + 'g';
    return platinum + 'p ' + gold + 'g (' + (platinum * BALANCE.GOLD_PER_PLATINUM + gold) + 'g total)';
  }
  Game.UI = Game.UI || {};
  Game.UI.formatMoney = formatMoney;

  // ---------- Item lists (docs/REVIEW-2026-07-11.md UX #10, #11, #16, #17) [invented] ----------

  var ITEM_CATEGORIES = [
    ['weapon', 'Weapons'], ['armor', 'Armor'], ['consumable', 'Consumables'],
    ['material', 'Materials'], ['other', 'Other']
  ];
  var ITEM_SORTS = [
    ['recent', 'Recently added'], ['name', 'Name'], ['level', 'Level (high first)'],
    ['weight', 'Weight (heavy first)'], ['value', 'Value (high first)']
  ];
  var ITEM_BAR_MIN_ROWS = 6; // shorter lists are readable without filter/sort controls
  var itemListPrefs = {}; // list key -> { filter, sort }; this session only, never saved

  function itemCategory(item) {
    if (item.id.indexOf('quest_') === 0 || item.id.indexOf('material_') === 0 || item.id.indexOf('essence_') === 0) return 'material';
    if (BALANCE.TRIP_HERBS.some(function (h) { return h.itemId === item.id; })) return 'material';
    if (item.oil) return 'consumable';
    if (item.slot === 'weapon' || (item.slot === 'offhand' && item.damage !== undefined)) return 'weapon';
    if (item.slot !== 'none') return 'armor';
    if (item.heal || item.energyRestore || item.tentQuality || item.combatUsable || item.trip) return 'consumable';
    return 'other';
  }

  // One row per item id, in order of first appearance.
  function stackItems(ids) {
    var byId = {};
    var stacks = [];
    ids.forEach(function (id) {
      if (byId[id]) { byId[id].count++; return; }
      var item = Game.Inventory.getItem(id);
      if (!item) return;
      byId[id] = { id: id, item: item, count: 1 };
      stacks.push(byId[id]);
    });
    return stacks;
  }

  function stackName(stack) {
    return stack.item.name + (stack.count > 1 ? ' x' + stack.count : '');
  }

  function sortStacks(rows, sort) {
    var copy = rows.slice();
    if (sort === 'name') copy.sort(function (a, b) { return a.item.name.localeCompare(b.item.name); });
    if (sort === 'level') copy.sort(function (a, b) { return (b.item.levelReq || 0) - (a.item.levelReq || 0); });
    if (sort === 'weight') copy.sort(function (a, b) { return (b.item.weight || 0) - (a.item.weight || 0); });
    if (sort === 'value') copy.sort(function (a, b) { return (b.item.value || 0) - (a.item.value || 0); });
    return copy;
  }

  // Applies the list's remembered filter/sort and builds the control bar (null for short lists,
  // where nothing is filtered so no row can be hidden without a control to bring it back).
  function itemListView(key, rows, refresh, sortable) {
    if (!itemListPrefs[key]) itemListPrefs[key] = { filter: 'all', sort: 'recent' };
    var prefs = itemListPrefs[key];
    if (rows.length < ITEM_BAR_MIN_ROWS) return { bar: null, rows: rows, filter: 'all', label: '' };

    var counts = {};
    var total = 0;
    rows.forEach(function (r) {
      var cat = itemCategory(r.item);
      counts[cat] = (counts[cat] || 0) + r.count;
      total += r.count;
    });
    if (prefs.filter !== 'all' && !counts[prefs.filter]) prefs.filter = 'all';

    var bar = el('div', { class: 'itemlist-bar' });
    var label = '';
    [['all', 'All']].concat(ITEM_CATEGORIES).forEach(function (cat) {
      var n = cat[0] === 'all' ? total : counts[cat[0]];
      if (!n) return;
      if (cat[0] !== 'all' && prefs.filter === cat[0]) label = cat[1];
      bar.appendChild(el('span', {
        class: 'infobox-tab' + (prefs.filter === cat[0] ? ' active' : ''),
        onclick: function () { prefs.filter = cat[0]; refresh(); }
      }, [cat[1] + ' (' + n + ')']));
    });

    if (sortable) {
      var select = el('select', {
        class: 'itemlist-sort',
        'aria-label': 'Sort by',
        onchange: function (ev) { prefs.sort = ev.target.value; refresh(); }
      });
      ITEM_SORTS.forEach(function (opt) {
        select.appendChild(el('option', {
          value: opt[0], selected: prefs.sort === opt[0] ? 'selected' : null
        }, [opt[1]]));
      });
      bar.appendChild(select);
    }

    var shown = rows.filter(function (r) {
      return prefs.filter === 'all' || itemCategory(r.item) === prefs.filter;
    });
    return {
      bar: bar, filter: prefs.filter, label: label,
      rows: sortable ? sortStacks(shown, prefs.sort) : shown
    };
  }

  function itemButton(label, onclick, attrs) {
    var a = { class: 'button', onclick: onclick };
    for (var k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) a[k] = attrs[k];
    }
    return el('button', a, [].concat(label));
  }

  // Icon, name xN, small detail, then the buttons (which wrap below on a narrow screen).
  function itemRow(stack, idx, nameClass, meta, actions) {
    return el('div', { class: 'stat-row item-row alt' + (idx % 2) }, [
      Game.UI.icon(stack.item.id, 48),
      el('span', { class: 'item-name' + (nameClass ? ' ' + nameClass : '') }, [stackName(stack)]),
      meta ? el('span', { class: 'tinyfont' }, [meta]) : null,
      el('span', { class: 'item-actions' }, actions)
    ]);
  }

  // Shop/Exchange lists: category sub-headers while showing All, stock order inside each.
  function appendGrouped(container, view, buildRow) {
    var idx = 0;
    if (view.filter !== 'all') {
      view.rows.forEach(function (r) { container.appendChild(buildRow(r, idx++)); });
      return;
    }
    ITEM_CATEGORIES.forEach(function (cat) {
      var members = view.rows.filter(function (r) { return itemCategory(r.item) === cat[0]; });
      if (!members.length) return;
      container.appendChild(el('div', { class: 'itemlist-group' }, [cat[1]]));
      members.forEach(function (r) { container.appendChild(buildRow(r, idx++)); });
    });
  }

  // Discard one unit, with the same confirm rule everywhere it is offered.
  function confirmDiscardOne(c, itemId) {
    var item = Game.Inventory.getItem(itemId);
    // v1.6 P3 EI-3b: one-click discard for a quest_ material nothing can still need — see
    // isSpentQuestMaterial above. Everything else keeps the confirm.
    if (!isSpentQuestMaterial(c, itemId) &&
        !window.confirm('Discard ' + (item ? item.name : itemId) + ' forever?')) return false;
    Game.Inventory.discard(c, itemId);
    Game.persist();
    return true;
  }

  S.isSpentQuestMaterial = isSpentQuestMaterial;
  S.formatMoney = formatMoney;
  S.itemCategory = itemCategory;
  S.stackItems = stackItems;
  S.sortStacks = sortStacks;
  S.itemListView = itemListView;
  S.itemButton = itemButton;
  S.itemRow = itemRow;
  S.appendGrouped = appendGrouped;
  S.confirmDiscardOne = confirmDiscardOne;
})();

window.Game = Game;
