// Town screen: shop, exchange, synthesis, inn, vault, shrine and tavern.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var scrollX = S.scrollX;
  var isSpentQuestMaterial = S.isSpentQuestMaterial;
  var notify = S.notify;
  var formatMoney = S.formatMoney;
  var stackItems = S.stackItems;
  var itemListView = S.itemListView;
  var itemButton = S.itemButton;
  var itemRow = S.itemRow;
  var appendGrouped = S.appendGrouped;

  // ---------- Town screen (Phase 4; DESIGN.md §6, New_Player_Guide.md §5.1 facility order) ----------
  // Facility list for the current town: Shop / Synthesis / Inn / Vault / Academy / Spirit
  // Shrine, each an expandable sub-panel. If currentLocation is not a town, shows the archived
  // "There is no town here." message.

  var townOpenFacility = null; // which facility panel is expanded ('shop'|'synthesis'|'inn'|'vault'|'academy'|'shrine')
  var townVaultGoldAmount = '';

  function refreshTownScreen() {
    renderTown(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  var FACILITY_LABELS = {
    shop: 'Shop', synthesis: 'Synthesis Shop', inn: 'Inn',
    vault: 'Vault', academy: 'Academy', shrine: 'Spirit Shrine',
    tavern: 'Tavern', exchange: 'AA Exchange', // v1.4 P2 (G1): the AA Exchange facility
    colosseum: 'Colosseum'
  };

  // Order per New_Player_Guide.md §5.1 facility mention order (Tavern is §5.1.5, between Vault
  // and Academy in the guide; appended after Shrine here to keep the Phase 4 layout stable).
  // v1.4 P2 (G1): 'exchange' inserted right after 'shop' — same buy-facing facility shape, just
  // priced in Advantage Points instead of gold.
  var FACILITY_ORDER = ['shop', 'exchange', 'synthesis', 'inn', 'vault', 'academy', 'shrine', 'tavern', 'colosseum'];

  function renderTown(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    var area = Game.World.currentArea();

    var eido = Game.UI.Eidolons;
    if (eido) eido.newsCard(root);
    root.appendChild(el('div', { class: 'tcat' }, ['Town']));

    if (!area || area.type !== 'town') {
      root.appendChild(el('div', { class: 'panel' }, ['There is no town here.']));
      return;
    }

    var here = el('div', { class: 'panel' });
    // The town's picture (docs/SPEC-BATTLE-SCENE.md, Towns), not above an open facility: its list needs the room.
    var view = Game.Data.battleScenes && Game.Data.battleScenes.towns[area.id];
    var open = (area.facilities || []).some(function (f) { return f.type === townOpenFacility; });
    var presentTypes = {}, presentLabels = {};
    (area.facilities || []).forEach(function (f) {
      presentTypes[f.type] = f;
      presentLabels[f.type] = FACILITY_LABELS[f.type];
    });
    var openFacility = function (type) {
      townOpenFacility = type;
      refreshTownScreen();
    };
    var map = !open && Game.UI.TownMap ? Game.UI.TownMap.view(c, area, presentLabels, openFacility) : null;
    var company = eido && !open && !map ? eido.companyView(c, area) : null;
    if (map) {
      here.className = 'panel town-here';
      here.appendChild(map);
    } else if (company) {
      here.appendChild(company);
    } else if (view && !open) {
      var picture = el('img', { class: 'town-view', alt: '', style: 'object-position: ' + view.focus + ';' });
      picture.onerror = function () { picture.className = 'bscene-off'; };
      picture.src = Game.UI.sceneSrc(view.file);
      here.appendChild(picture);
    }
    here.appendChild(el('div', {}, [el('b', {}, [area.name])]));
    here.appendChild(el('div', { class: 'smallfont mt4' }, [area.desc]));
    root.appendChild(here);

    root.appendChild(el('div', { class: 'tcat mt8' }, ['Facilities']));
    var facPanel = el('div', { class: 'panel' });

    // [revised] user-directed UI change (v1.4, 2026-07-11): master->detail instead of the old
    // accordion that stacked EVERY facility on one screen (duplicating the Actions panel's
    // quick-link list). Nothing selected -> a plain directory, one row per facility; selected
    // (here or via an Actions quick-link -> openTownFacility) -> ONLY that facility's options,
    // with a back row to return to the directory.
    if (townOpenFacility && !presentTypes[townOpenFacility]) {
      // Stale selection carried over from another town (e.g. opened the Shrine in Eldor, then
      // traveled somewhere without one) — reset to the directory instead of an empty panel.
      townOpenFacility = null;
    }

    if (!townOpenFacility) {
      var rowIdx = 0;
      FACILITY_ORDER.forEach(function (type) {
        if (!presentTypes[type]) return;
        var header = el('div', {
          class: 'stat-row alt' + (rowIdx % 2),
          style: 'cursor:pointer;',
          'data-tip': type,
          onclick: function () { openFacility(type); }
        }, [
          el('span', { class: 'stat-name facility-name' }, ['▸ ' + FACILITY_LABELS[type]])
        ]);
        facPanel.appendChild(header);
        rowIdx++;
      });
    } else {
      var type = townOpenFacility;
      if (Game.UI.TownMap) Game.UI.TownMap.visited(area.id, type);
      var header = el('div', {
        class: 'stat-row alt0',
        style: 'cursor:pointer;',
        onclick: function () {
          townOpenFacility = null;
          refreshTownScreen();
        }
      }, [
        el('span', { class: 'stat-name facility-name' }, ['◂ ' + FACILITY_LABELS[type] + ' — back to all facilities'])
      ]);
      facPanel.appendChild(header);
      var body = el('div', { class: 'mt4 mb8' });
      if (type === 'shop') renderShopPanel(body, c, area, presentTypes.shop);
      else if (type === 'exchange') renderExchangePanel(body, c, area, presentTypes.exchange);
      else if (type === 'synthesis') renderSynthesisPanel(body, c);
      else if (type === 'inn') renderInnPanel(body, c);
      else if (type === 'vault') renderVaultPanel(body, c);
      else if (type === 'academy') S.renderAcademyPanel(body, c);
      else if (type === 'shrine') renderShrinePanel(body, c);
      else if (type === 'tavern') renderTavernPanel(body, c, area);
      else if (type === 'colosseum') S.renderColosseumPanel(body, c);
      // v1.4 Mobile M2 (audit A9): a single wrap here covers every facility sub-panel's wide
      // rows (shop/exchange/synthesis/academy/shrine/etc. all render into this shared `body`).
      facPanel.appendChild(scrollX(body));
    }
    root.appendChild(facPanel);
  }

  // ---- Shop sub-panel: buy list w/ prices + sellable inventory w/ sale prices ----

  // One Buy row for the Shop and the AA Exchange. `shortfall` is visible text because touch
  // screens have no tooltip to explain a disabled button (UX #16).
  function buyRow(c, item, idx, price, shortfall, onBuy) {
    var usable = Game.Inventory.canUse(c, item);
    var lowLevel = item.levelReq && c.level < item.levelReq;
    var actions = [
      el('span', { class: 'tinyfont' }, [Game.UI.amountText(price)]),
      shortfall ? el('span', { class: 'tinyfont req-bad' }, [Game.UI.amountText(shortfall)]) : null,
      itemButton('Buy', onBuy, { disabled: shortfall ? 'disabled' : null, title: shortfall || null }),
      itemButton('Info', function () { Game.Infobox.open(item, c); })
    ];
    var row = itemRow({ item: item, count: 1 }, idx, usable.ok ? '' : 'req-bad', null, actions);
    if (item.levelReq) {
      row.children[1].appendChild(el('span', {
        class: 'tinyfont item-level' + (lowLevel ? ' req-bad' : '')
      }, [' Lv ' + item.levelReq]));
    }
    return row;
  }

  function renderShopPanel(body, c, area, shopFacility) {
    body.appendChild(el('div', { class: 'tcat2' }, ['Buy']));
    var stock = [];
    (shopFacility.stock || []).forEach(function (itemId) {
      var item = Game.Inventory.getItem(itemId);
      if (item) stock.push({ id: itemId, item: item, count: 1 });
    });
    var buyView = itemListView('buy', stock, refreshTownScreen, false);
    if (buyView.bar) body.appendChild(buyView.bar);
    appendGrouped(body, buyView, function (entry, idx) {
      var item = entry.item;
      var missing = item.value - Game.Character.goldTotalAsGold(c);
      return buyRow(c, item, idx, item.value + 'g', missing > 0 ? 'Need ' + missing + 'g more' : '', function () {
        var res = Game.World.buy(entry.id);
        if (!res.ok) notify(res.message);
        refreshTownScreen();
      });
    });

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Sell (your inventory)']));
    if (!c.inventory.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['Nothing to sell.']));
      return;
    }
    var sellView = itemListView('sell', stackItems(c.inventory), refreshTownScreen, true);
    if (sellView.bar) body.appendChild(sellView.bar);
    sellView.rows.forEach(function (stack, idx) {
      var itemId = stack.id;
      var item = stack.item;
      var price = Game.World.sellValue(item);
      // Fix #5: js/core/world.js sell() will happily sell 'unique' (monster-drop-only, never
      // restockable) or 'quest_'-prefixed items with no warning. Confirm those two cases only;
      // ordinary items keep the 1-click sell. A quest_ material nothing can still need
      // (isSpentQuestMaterial) is junk and exempt (v1.6 P3 EI-3b).
      var isIrreplaceable = (item.tags && item.tags.indexOf('unique') !== -1) ||
        (itemId.indexOf('quest_') === 0 && !isSpentQuestMaterial(c, itemId));
      var actions = [
        el('span', { class: 'tinyfont' }, [Game.UI.amountText(price + 'g' + (stack.count > 1 ? ' each' : ''))]),
        itemButton('Sell', function () {
          if (isIrreplaceable && !window.confirm('Sell ' + item.name + ' forever? This item cannot be bought back.')) return;
          var res = Game.World.sell(itemId);
          if (!res.ok) notify(res.message);
          refreshTownScreen();
        })
      ];
      if (stack.count > 1) {
        var total = price * stack.count;
        actions.push(itemButton(Game.UI.amountText('Sell all (' + total + 'g)'), function () {
          var question = 'Sell all ' + stack.count + ' x ' + item.name + ' for ' + total + ' gold?' +
            (isIrreplaceable ? ' They cannot be bought back.' : '');
          if (!window.confirm(question)) return;
          var sold = 0;
          var res = { ok: true };
          while (sold < stack.count) {
            res = Game.World.sell(itemId);
            if (!res.ok) break;
            sold++;
          }
          notify(res.ok ? 'Sold ' + sold + ' x ' + item.name + ' for ' + (price * sold) + ' gold.' : res.message);
          refreshTownScreen();
        }));
      }
      body.appendChild(itemRow(stack, idx, '', null, actions));
    });
  }

  // ---- AA Exchange sub-panel (v1.4 P2, G1): buy list priced in Advantage Points instead of
  // gold — mirrors renderShopPanel's Buy list exactly (icon, name, cost, Buy/Info), but reads
  // stock as { itemId, costAp } pairs and calls Game.World.buyAp instead of buy(). No Sell
  // section: the Exchange is AP-in/item-out only (spec §7 — AP is never gold-convertible, and
  // items bought here are ordinary inventory items sellable for gold at any shop like any other).
  function renderExchangePanel(body, c, area, exchangeFacility) {
    body.appendChild(el('div', { class: 'tcat2' }, ['Buy with Advantage Points']));
    body.appendChild(el('div', { class: 'smallfont mt4 mb4' }, [Game.UI.amountText('You have ' + (c.ap || 0) + ' Advantage Points.')]));
    var stock = [];
    (exchangeFacility.stock || []).forEach(function (entry) {
      var item = Game.Inventory.getItem(entry.itemId);
      if (item) stock.push({ id: entry.itemId, item: item, count: 1, costAp: entry.costAp });
    });
    var view = itemListView('exchange', stock, refreshTownScreen, false);
    if (view.bar) body.appendChild(view.bar);
    appendGrouped(body, view, function (entry, idx) {
      var missing = entry.costAp - (c.ap || 0);
      return buyRow(c, entry.item, idx, entry.costAp + ' AP', missing > 0 ? 'Need ' + missing + ' AP more' : '', function () {
        var res = Game.World.buyAp(entry.id);
        if (!res.ok) notify(res.message);
        refreshTownScreen();
      });
    });
  }

  // ---- Synthesis sub-panel: one row per recipe, the item you get first, filtered and grouped by
  // what it is [invented] ----

  var SYNTH_GROUPS = [
    ['weapon', 'Weapons'], ['armor', 'Armor'], ['potion', 'Potions & Crystals'],
    ['oil', 'Weapon Oils'], ['essence', 'Essences']
  ];
  var synthFilter = 'all'; // 'all' | 'ready' | a SYNTH_GROUPS key; this session only, never saved

  function synthGroup(item) {
    if (item.oil) return 'oil';
    if (item.id.indexOf('essence_') === 0) return 'essence';
    var category = S.itemCategory(item);
    return category === 'weapon' || category === 'armor' ? category : 'potion';
  }

  // "What you need": one chunk per distinct ingredient, with the real count in the backpack.
  function recipeNeeds(c, recipe) {
    var need = {};
    recipe.inputs.forEach(function (id) { need[id] = (need[id] || 0) + 1; });
    return el('div', { class: 'recipe-needs' }, Object.keys(need).map(function (id) {
      var item = Game.Inventory.getItem(id);
      var have = c.inventory.filter(function (x) { return x === id; }).length;
      return el('span', { class: 'recipe-need' + (have < need[id] ? ' req-bad' : '') }, [
        Game.UI.icon(id, 24),
        el('span', {}, [(item ? item.name : id) + ' ' + have + '/' + need[id]])
      ]);
    }));
  }

  function recipeRow(c, entry, idx) {
    var recipe = entry.recipe, item = entry.item;
    var why = [];
    if (entry.missing) why.push('Missing ingredients.');
    if (entry.short > 0) why.push('Need ' + entry.short + 'g more.');
    var actions = [
      el('span', { class: 'tinyfont' }, [Game.UI.amountText(recipe.gold + 'g')]),
      entry.short > 0 ? el('span', { class: 'tinyfont req-bad' }, [Game.UI.amountText('Need ' + entry.short + 'g more')]) : null,
      itemButton('Synthesize', function () {
        var res = Game.World.synthesize(recipe.id);
        if (!res.ok) notify(res.message);
        refreshTownScreen();
      }, { disabled: why.length ? 'disabled' : null, title: why.join(' ') || null }),
      itemButton('Info', function () { Game.Infobox.open(item, c); })
    ];
    var row = itemRow({ item: item, count: 1 }, idx, '', null, actions);
    row.className += ' recipe-row';
    row.setAttribute('data-recipe', recipe.id);
    if (item.levelReq) {
      row.children[1].appendChild(el('span', {
        class: 'tinyfont item-level' + (c.level < item.levelReq ? ' req-bad' : '')
      }, [' Lv ' + item.levelReq]));
    }
    row.children[1].appendChild(recipeNeeds(c, recipe));
    return row;
  }

  function renderSynthesisPanel(body, c) {
    var entries = (Game.Data.recipes || []).map(function (recipe) {
      var item = Game.Inventory.getItem(recipe.output);
      var missing = Game.World.missingInputs(c, recipe).length > 0;
      var short = recipe.gold - Game.Character.goldTotalAsGold(c);
      return { recipe: recipe, item: item, group: synthGroup(item), missing: missing, short: short,
        ready: !missing && short <= 0 };
    });
    function matching(filter) {
      return entries.filter(function (e) {
        return filter === 'all' || (filter === 'ready' ? e.ready : e.group === filter);
      });
    }

    var bar = el('div', { class: 'itemlist-bar' });
    [['all', 'All'], ['ready', 'Can make now']].concat(SYNTH_GROUPS).forEach(function (tab) {
      var n = matching(tab[0]).length;
      if (!n && tab[0] !== 'ready') return;
      bar.appendChild(el('span', {
        class: 'infobox-tab' + (synthFilter === tab[0] ? ' active' : ''),
        onclick: function () { synthFilter = tab[0]; refreshTownScreen(); }
      }, [tab[1] + ' (' + n + ')']));
    });
    body.appendChild(bar);

    var shown = matching(synthFilter);
    if (!shown.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, [
        'You don\'t have the ingredients and gold for any recipe right now.'
      ]));
    }
    var idx = 0;
    SYNTH_GROUPS.forEach(function (group) {
      var members = shown.filter(function (e) { return e.group === group[0]; });
      if (!members.length) return;
      if (synthFilter === 'all' || synthFilter === 'ready') {
        body.appendChild(el('div', { class: 'itemlist-group' }, [group[1]]));
      }
      members.forEach(function (e) { body.appendChild(recipeRow(c, e, idx++)); });
    });
  }

  // ---- Inn sub-panel: fee + Rest button ----
  function renderInnPanel(body, c) {
    var fee = Game.World.innFee(c);
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Rest Fee']),
      el('span', {}, [Game.UI.amountText(
        (fee === 0 || (Game.UI.Eidolons && Game.UI.Eidolons.gift(c, 'freeInn')) ? 'Free' : fee + ' gold') +
        ' — full HP/Energy restore, Fury reset')])
    ]));
    // Contrast cue vs. the risky, free Camp option (js/core/world.js camp()) — the Inn is safe
    // lodging: no robbery or ambush chance.
    body.appendChild(el('div', { class: 'tinyfont mt4' }, [
      'Safe lodging — unlike camping in the wild, an Inn stay is never robbed or ambushed.'
    ]));
    body.appendChild(el('div', { class: 'mt4' }, [
      el('button', {
        class: 'button',
        'data-tip': 'inn-rest',
        onclick: function () {
          var res = Game.World.innRest();
          notify(res.message);
          refreshTownScreen();
        }
      }, ['Rest'])
    ]));
  }

  // ---- Vault sub-panel: gold in/out fields, item lists both directions ----
  function renderVaultPanel(body, c) {
    Game.Inventory.ensureFields(c);
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Your Gold']),
      el('span', {}, [Game.UI.amountIcon('gold'), formatMoney(c.platinum, c.gold)])
    ]));
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Vault Gold']),
      el('span', {}, [Game.UI.amountIcon('gold'), formatMoney(c.vault.platinum, c.vault.gold)])
    ]));
    // v1.8.1 (feedback #3): the deposit/withdraw fields were always gold-denominated with
    // automatic platinum conversion (js/core/world.js depositGold/withdrawGold) — say so.
    body.appendChild(el('div', { class: 'smallfont mt4' }, [
      '1 Platinum = ' + BALANCE.GOLD_PER_PLATINUM + ' Gold. Enter deposit and withdraw amounts in Gold — conversion is automatic.'
    ]));

    var goldInput = el('input', { type: 'text', value: townVaultGoldAmount, style: 'width:70px;' });
    goldInput.addEventListener('input', function (ev) { townVaultGoldAmount = ev.target.value; });

    var goldRow = el('div', { class: 'mt4' }, [
      goldInput,
      el('button', {
        class: 'button',
        onclick: function () {
          var amt = parseInt(townVaultGoldAmount, 10);
          if (!amt || amt <= 0) { notify('Enter a positive amount.'); return; }
          var res = Game.World.depositGold(amt);
          if (!res.ok) notify(res.message);
          refreshTownScreen();
        }
      }, ['Deposit']),
      el('button', {
        class: 'button',
        onclick: function () {
          var amt = parseInt(townVaultGoldAmount, 10);
          if (!amt || amt <= 0) { notify('Enter a positive amount.'); return; }
          var res = Game.World.withdrawGold(amt);
          if (!res.ok) notify(res.message);
          refreshTownScreen();
        }
      }, ['Withdraw']),
      itemButton('Deposit all gold', function () {
        var all = Game.Character.goldTotalAsGold(c);
        if (all <= 0) { notify('You have no gold to deposit.'); return; }
        var res = Game.World.depositGold(all);
        notify(res.message);
        refreshTownScreen();
      }),
      itemButton('Withdraw all gold', function () {
        var all = c.vault.platinum * BALANCE.GOLD_PER_PLATINUM + c.vault.gold;
        if (all <= 0) { notify('There is no gold in your Vault.'); return; }
        var res = Game.World.withdrawGold(all);
        notify(res.message);
        refreshTownScreen();
      })
    ]);
    body.appendChild(goldRow);

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Your Inventory -> Vault']));
    if (!c.inventory.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['Nothing to deposit.']));
    } else {
      appendVaultList(body, 'vaultIn', c.inventory, 'Deposit', Game.World.depositItem, function (moved) {
        return 'Deposited ' + countItems(moved) + ' into the Vault.';
      });
    }

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Vault -> Your Inventory']));
    if (!c.vault.items.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['Your Vault is empty.']));
    } else {
      appendVaultList(body, 'vaultOut', c.vault.items, 'Withdraw', Game.World.withdrawItem, function (moved, left) {
        return 'Withdrew ' + countItems(moved) + '.' +
          (left ? ' ' + countItems(left) + ' left in the Vault: too heavy to carry.' : '');
      });
    }
  }

  function countItems(n) {
    return n + (n === 1 ? ' item' : ' items');
  }

  // One vault direction: a stack row per item plus a "<verb> all" for what the filter shows.
  function appendVaultList(body, key, ids, verb, move, summary) {
    var view = itemListView(key, stackItems(ids), refreshTownScreen, true);
    if (view.bar) body.appendChild(view.bar);

    // Keeps going past an item that does not fit, so lighter ones still come across; one
    // summary message instead of one per item.
    function moveMany(stacks) {
      var moved = 0;
      var left = 0;
      var failure = '';
      stacks.forEach(function (stack) {
        for (var n = 0; n < stack.count; n++) {
          var res = move(stack.id);
          if (res.ok) moved++;
          else { left++; failure = res.message; }
        }
      });
      // Nothing moved and only one item tried: the plain reason says more than "0 items".
      notify(!moved && left === 1 ? failure : summary(moved, left));
      refreshTownScreen();
    }

    var allLabel = verb + ' all' + (view.label ? ' ' + view.label : '');
    body.appendChild(el('div', { class: 'mt4 mb4' }, [
      itemButton(allLabel, function () { moveMany(view.rows); })
    ]));

    view.rows.forEach(function (stack, idx) {
      var actions = [itemButton(verb, function () {
        var res = move(stack.id);
        if (!res.ok) notify(res.message);
        refreshTownScreen();
      })];
      if (stack.count > 1) {
        actions.push(itemButton('All', function () { moveMany([stack]); },
          { title: verb + ' all ' + stack.count }));
      }
      body.appendChild(itemRow(stack, idx, '',
        'wt ' + stack.item.weight + (stack.count > 1 ? ' each' : ''), actions));
    });
  }

  // Shards are spent on one tap otherwise (docs/REVIEW-2026-07-11.md UX #19). buyBuff resets an
  // active blessing to its full duration rather than adding to it, so the text says that.
  function shrineBuyQuestion(c, buff) {
    var lines = [
      'Buy ' + buff.name + ' for ' + buff.shardCost + ' Anima Shards?',
      'Lasts ' + buff.battles + ' battles. Shards left after: ' + (c.animaShards - buff.shardCost) + '.'
    ];
    c.shrineBuffs.forEach(function (entry) {
      if (entry.id !== buff.id) return;
      lines.push('Already active (' + entry.battlesLeft + ' battles left). Buying again resets it to ' +
        buff.battles + ' battles; it does not stack.');
    });
    return lines.join('\n');
  }

  // ---- Spirit Shrine sub-panel: buffs, active buffs w/ battlesLeft, uncurse list ----
  function renderShrinePanel(body, c) {
    if (Game.UI.Eidolons) Game.UI.Eidolons.shrineSection(body, c, refreshTownScreen);
    renderCursedItems(body, c); // above the long buff list: the Journal sends the player here
    body.appendChild(el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, ['Anima Shards']),
      el('span', {}, [Game.UI.amountIcon('shard'), String(c.animaShards)])
    ]));

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Buffs']));
    (Game.Data.shrine || []).forEach(function (buff, idx) {
      var afford = c.animaShards >= buff.shardCost;
      var row = el('div', { class: 'stat-row wrap-row alt' + (idx % 2) }, [
        el('span', { class: 'stat-name', style: 'width:150px; flex:0 0 150px;' }, [buff.name]),
        el('span', { class: 'tinyfont' }, [Game.UI.amountText(buff.shardCost + ' shards')]),
        el('button', {
          class: 'button',
          disabled: afford ? null : 'disabled',
          onclick: function () {
            if (!window.confirm(shrineBuyQuestion(c, buff))) return;
            var res = Game.World.buyBuff(buff.id);
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }
        }, ['Buy']),
        afford ? null : el('span', { class: 'tinyfont why-not' }, [
          Game.UI.amountText('Need ' + (buff.shardCost - c.animaShards) + ' more shard' +
            (buff.shardCost - c.animaShards === 1 ? '' : 's') + '.')
        ]),
        el('span', { class: 'tinyfont' }, [buff.desc])
      ]);
      body.appendChild(row);
    });

    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Active Buffs']));
    if (!c.shrineBuffs.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['No active buffs.']));
    } else {
      c.shrineBuffs.forEach(function (entry, idx) {
        var def = null;
        (Game.Data.shrine || []).forEach(function (b) { if (b.id === entry.id) def = b; });
        body.appendChild(el('div', { class: 'stat-row alt' + (idx % 2) }, [
          el('span', { class: 'stat-name' }, [def ? def.name : entry.id]),
          el('span', { class: 'tinyfont' }, [entry.battlesLeft + ' battles left'])
        ]));
      });
    }

    // Feature B (user-directed): Cleanse Haunting — offered ONLY while the character is Haunted
    // (spec: "listed only while haunted"), matching Game.World.cleanseHaunting's own guard.
    if (Game.Character && Game.Character.hasAffliction && Game.Character.hasAffliction(c, 'haunting')) {
      body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Cleanse Haunting']));
      var fee = Game.World.cleanseHauntingFee(c);
      var affordCleanse = Game.Character.goldTotalAsGold(c) >= fee;
      body.appendChild(el('div', { class: 'stat-row wrap-row' }, [
        el('span', { class: 'stat-name affliction-red', style: 'width:150px; flex:0 0 150px;' }, ['Haunted']),
        el('span', { class: 'tinyfont' }, [Game.UI.amountText(fee + ' gold')]),
        el('button', {
          class: 'button',
          disabled: affordCleanse ? null : 'disabled',
          onclick: function () {
            var res = Game.World.cleanseHaunting();
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }
        }, ['Cleanse']),
        affordCleanse ? null : el('span', { class: 'tinyfont why-not' }, [
          Game.UI.amountText('Need ' + (fee - Game.Character.goldTotalAsGold(c)) + 'g more.')
        ]),
        el('span', { class: 'tinyfont' }, ['Removes the Haunting affliction (halved magical/consumable healing).'])
      ]));
    }
  }

  // docs/SPEC-CURSED-QUESTS.md section 5: one row per worn cursed item, and per carried copy that can be purified.
  function renderCursedItems(body, c) {
    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Cursed Items']));
    var rows = 0;
    function row(item, label, buttonText, cost, act, note) {
      var gold = Game.Character.goldTotalAsGold(c);
      body.appendChild(el('div', { class: 'stat-row wrap-row alt' + (rows++ % 2) }, [
        Game.UI.icon(item.id, 48),
        el('span', { class: 'stat-name' }, [label]),
        cost ? el('span', { class: 'tinyfont' }, [Game.UI.amountText(cost + ' gold')]) : null,
        el('button', {
          class: 'button',
          disabled: gold >= cost ? null : 'disabled',
          onclick: act
        }, [buttonText]),
        gold >= cost ? null : el('span', { class: 'tinyfont why-not' }, [Game.UI.amountText('Need ' + (cost - gold) + 'g more.')]),
        note ? el('span', { class: 'tinyfont' }, [note]) : null
      ]));
    }
    function run(res) {
      refreshTownScreen();
      notify(res.message);
    }
    Game.Inventory.EQUIP_SLOTS.forEach(function (slot) {
      var item = c.equipment[slot] ? Game.Inventory.getItem(c.equipment[slot]) : null;
      if (!Game.Curses.isCursed(item)) return;
      var label = item.name + ' (' + slot + ')';
      if (Game.Curses.ready(c, item.id)) {
        row(item, label, 'Break the curse', 0, function () { breakCurse(slot, item.id); });
      } else if (Game.Curses.isDone(c, item.id)) {
        row(item, label, 'Purify', Game.Curses.fee(item), function () { run(Game.Curses.purify(item.id)); });
      } else {
        row(item, label, 'Take off', Game.Curses.fee(item), function () { run(Game.World.uncurse(slot)); },
          'Your quest progress is kept.');
      }
    });
    stackItems(c.inventory).forEach(function (stack) {
      if (!Game.Curses.isCursed(stack.item) || !Game.Curses.isDone(c, stack.id)) return;
      row(stack.item, stack.item.name + ' (in your pack)', 'Purify', Game.Curses.fee(stack.item),
        function () { run(Game.Curses.purify(stack.id)); });
    });
    if (!rows) body.appendChild(el('div', { class: 'smallfont mt4' }, ['No cursed items.']));
  }

  function breakCurse(slot, itemId) {
    var def = Game.Curses.defFor(itemId);
    var res = Game.Curses.breakCurse(slot);
    refreshTownScreen();
    // No real DOM to put a window in (test harness): the toast carries the same text.
    if (!res.ok || !(Game.Infobox && document.body && document.body.removeChild)) {
      notify(res.ok ? def.completionText + '\n' + res.message : res.message);
      return;
    }
    var pure = Game.Inventory.getItem(def.pureId);
    Game.Infobox.openPanel(def.name, function (body, closePanel) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, [def.completionText]));
      body.appendChild(el('div', { class: 'mt8' }, [Game.UI.icon(pure.id, 48), ' ', el('b', {}, [pure.name])]));
      body.appendChild(el('div', { class: 'smallfont mt8' }, [res.message]));
      body.appendChild(el('div', { class: 'mt8' }, [
        el('button', { class: 'button', onclick: closePanel }, ['Continue'])
      ]));
    });
  }

  // NEW (v1.4 P1, G5 quest chains, docs/SPEC-V1.4-GAMEPLAY.md §2): set right after a successful
  // turnIn() that returned a non-empty followUps array (see the turn-in handlers in screen-journal.js),
  // consumed exactly once by the next renderTavernPanel() call for the matching area — surfaces
  // "<npc> has more work for you…" above each newly-unlocked follow-up row, then clears itself so
  // it doesn't reappear on later, unrelated visits to the same tavern.
  var pendingFollowUpNotice = null; // { areaId, ids: [questId, ...] } | null

  // ---- Tavern sub-panel (Phase 5; archived quest source — New_Player_Guide.md §5.1.5,
  // Recent_Updates.md 2007-05-15 "Added a new quest to the tavern in Eldor"). Lists every quest
  // whose giver is this town: available+eligible get an Accept button; ineligible (level window
  // or, NEW v1.4 P1, the active-quest cap) and already-accepted/completed quests are shown greyed
  // with the reason. A quest whose requiresQuest prerequisite isn't complete is OMITTED entirely
  // (Game.Quests.availableAt() already drops it — chain-hidden content never clutters this list,
  // the whole point of G5's chain mechanic) rather than greyed. ----
  function renderTavernPanel(body, c, area) {
    var allQuests = (Game.Data.quests || []).filter(function (q) { return q.giver.areaId === area.id && !q.road; });
    if (!allQuests.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['No one here has work for you.']));
      return;
    }

    // Not-yet-accepted/completed quests route through availableAt() so the cap reason and
    // requiresQuest chain-hiding are computed in exactly ONE place (js/core/quests.js) instead of
    // being re-derived here; already-accepted/completed quests keep the pre-existing greyed
    // display (availableAt() itself omits those, since they're no longer "offered").
    var records = {};
    Game.Quests.availableAt(area.id).forEach(function (rec) { records[rec.quest.id] = rec; });

    var displayList = [];
    allQuests.forEach(function (quest) {
      var qEntry = Game.Quests.entry(c, quest.id);
      if (qEntry) {
        displayList.push({
          quest: quest,
          eligible: false,
          reason: qEntry.status === 'completed' ? 'Completed.' : 'Already accepted — see your Journal.'
        });
      } else if (records[quest.id]) {
        displayList.push(records[quest.id]);
      }
      // else: hidden by the requiresQuest chain gate — not shown at all, per G5.
    });

    if (!displayList.length) {
      body.appendChild(el('div', { class: 'smallfont mt4' }, ['No one here has work for you right now.']));
      return;
    }

    var showFollowUpBanner = pendingFollowUpNotice && pendingFollowUpNotice.areaId === area.id;

    displayList.forEach(function (rec, idx) {
      var quest = rec.quest;
      var unavailableReason = rec.eligible ? null : rec.reason;

      if (showFollowUpBanner && pendingFollowUpNotice.ids.indexOf(quest.id) !== -1) {
        body.appendChild(el('div', { class: 'smallfont mt8', style: 'font-style:italic;' }, [
          quest.giver.npc + ' has more work for you…'
        ]));
      }

      var row = el('div', { class: 'mt8' + (unavailableReason ? ' greyed' : '') });
      row.appendChild(el('div', {}, [
        el('b', {}, [quest.name]),
        el('span', { class: 'tinyfont' }, ['  — ' + quest.giver.npc])
      ]));
      row.appendChild(el('div', { class: 'smallfont mt4' }, [Game.Quests.textFor(quest, c, 'intro')]));
      if (unavailableReason) {
        row.appendChild(el('div', { class: 'tinyfont req-bad mt4' }, [unavailableReason]));
      } else {
        row.appendChild(el('div', { class: 'mt4' }, [
          el('button', {
            class: 'button',
            'data-tip': Game.Tutorial && Game.Tutorial.canAccept(c, quest) ? 'quest-accept' : null,
            onclick: function () {
              var res = Game.Quests.accept(quest.id);
              notify(res.message);
              refreshTownScreen();
            }
          }, ['Accept'])
        ]));
      }
      body.appendChild(row);
      if (idx < displayList.length - 1) body.appendChild(el('div', { class: 'tcat2 mt8' }, ['']));
    });

    // One-shot: the banner only announces the follow-up(s) from the turn-in that just happened.
    if (showFollowUpBanner) pendingFollowUpNotice = null;
  }

  // NEW (v1.4 P1, G5 quest chains): called from the Journal's turn-in handlers right after a
  // successful Game.Quests.turnIn() — arms the one-shot Tavern banner (see pendingFollowUpNotice
  // above) if the turn-in produced any follow-ups. Turn-in already requires standing at the
  // giver's area, so every followUps entry shares c.currentLocation; that's the area whose next
  // Tavern render should carry the banner.
  function noteFollowUps(res) {
    if (res && res.followUps && res.followUps.length) {
      pendingFollowUpNotice = { areaId: Game.state.character.currentLocation, ids: res.followUps };
    }
  }

  function setTownFacility(type) {
    townOpenFacility = type;
  }

  S.refreshTownScreen = refreshTownScreen;
  S.renderTown = renderTown;
  S.noteFollowUps = noteFollowUps;
  S.setTownFacility = setTownFacility;
})();

window.Game = Game;
