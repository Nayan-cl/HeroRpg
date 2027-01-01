// Inventory screen.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var scrollX = S.scrollX;
  var notify = S.notify;
  var stackItems = S.stackItems;
  var itemListView = S.itemListView;
  var itemButton = S.itemButton;
  var itemRow = S.itemRow;
  var confirmDiscardOne = S.confirmDiscardOne;

  // ---------- Inventory screen (DESIGN.md §6, §8; New_Player_Guide.md "The Inventory Screen") ----------

  var SLOT_LABELS = {
    weapon: 'Weapon', offhand: 'Offhand', head: 'Head',
    body: 'Body', legs: 'Legs', feet: 'Feet'
  };

  var inventoryTab = 'items'; // 'items' | 'charms'
  var TABS = [['items', 'Items'], ['charms', 'Charms']];

  function refreshInventoryScreen() {
    renderInventory(document.getElementById('maincontent'));
    Game.renderStatusBars();
  }

  // The one way an item goes on from this screen. A cursed item asks first (docs/SPEC-CURSED-QUESTS.md section 1),
  // but only when it can really be put on; otherwise the normal refusal is shown.
  function equipItem(c, itemId) {
    var item = Game.Inventory.getItem(itemId);
    var cursed = Game.Curses && Game.Curses.isCursed(item) && c.inventory.indexOf(itemId) !== -1 &&
      Game.Inventory.canUse(c, item).ok && !Game.Curses.isCursed(Game.Inventory.getItem(c.equipment[item.slot]));
    if (cursed && !window.confirm(item.name + ' is cursed. Once it is on, it stays on until you break its curse ' +
      'or pay a Spirit Shrine ' + Game.Curses.fee(item) + ' gold to take it off. While you wear it, your maximum HP is ' +
      Math.round(Game.Curses.hpCost(item) * 100) + '% lower. Put it on?')) return;
    var starts = cursed && Game.Curses.defFor(itemId) && !Game.Curses.progress(c, itemId);
    var result = S.withGearNotice(c, function () { return Game.Inventory.equip(c, itemId); });
    if (!result.ok) { notify('Cannot equip: ' + result.failures.join('; ')); return; }
    Game.persist();
    refreshInventoryScreen();
    if (starts) notify('Quest started: ' + Game.Curses.defFor(itemId).name + '. See your Journal.');
  }

  function renderInventory(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    Game.Inventory.ensureFields(c);

    root.appendChild(el('div', { class: 'tcat' }, ['Inventory']));
    if (Game.Charms) root.appendChild(el('div', { class: 'techset-tabs' }, TABS.map(function (pair) {
      return el('span', {
        class: 'infobox-tab' + (inventoryTab === pair[0] ? ' active' : ''),
        onclick: function () { S.openTab('inventory', pair[0]); }
      }, [pair[1]]);
    })));
    if (Game.Charms && inventoryTab === 'charms') {
      S.renderCharms(root, c);
      return;
    }

    var top = el('div', { class: 'panel' });
    var weight = Game.Inventory.currentWeight(c);
    var capacity = Game.Inventory.carryCapacity(c);
    top.appendChild(el('div', { class: 'mt4' }, [
      el('b', {}, ['Weight: ']), weight + ' / ' + capacity
    ]));
    root.appendChild(top);

    // ---- Equipment panel ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Equipment']));
    var equipPanel = el('div', { class: 'panel' });
    Game.Inventory.EQUIP_SLOTS.forEach(function (slot, idx) {
      var itemId = c.equipment[slot];
      var item = itemId ? Game.Inventory.getItem(itemId) : null;

      var row = el('div', { class: 'stat-row equip-row alt' + (idx % 2) });
      row.appendChild(el('span', { class: 'stat-name' }, [SLOT_LABELS[slot]]));
      row.appendChild(item ? Game.UI.icon(item.id, 48) : el('span', { class: 'icon48' }));
      var label = el('span', {
        class: 'equip-slot-label',
        ondblclick: function () { if (item) Game.Infobox.open(item, c); }
      }, [item ? item.name : 'empty']);
      row.appendChild(label);

      if (item) {
        row.appendChild(el('button', {
          class: 'button',
          onclick: function () {
            var result = S.withGearNotice(c, function () { return Game.Inventory.unequip(c, slot); });
            if (!result.ok) { notify(result.message); return; }
            Game.persist();
            refreshInventoryScreen();
          }
        }, ['Unequip']));
        row.appendChild(el('button', {
          class: 'button',
          onclick: function () { Game.Infobox.open(item, c); }
        }, ['Info']));
      }

      Game.DragDrop.makeDropTarget(row, function (droppedId) {
        var dropped = Game.Inventory.getItem(droppedId);
        // Fix #8: dropping an item on the wrong equipment slot used to fail silently. Give the
        // same kind of feedback the Auto-Equip box already gives on a failed drop.
        if (!dropped || dropped.slot !== slot) { notify("That item doesn't fit that slot."); return; }
        equipItem(c, droppedId);
      });

      if (item) {
        Game.DragDrop.makeDraggable(row, itemId);
      }

      equipPanel.appendChild(row);
    });
    if (Game.Charms) equipPanel.appendChild(S.charmRow(c, 'stat-row equip-row alt' + (Game.Inventory.EQUIP_SLOTS.length % 2)));
    root.appendChild(scrollX(equipPanel));

    // ---- Drop boxes: Auto-Equip / Unequip / Discard (New_Player_Guide.md) ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Drag & Drop']));
    var dropBoxWrap = el('div', { class: 'panel dropbox-row' });

    var autoEquipBox = el('div', { class: 'dropbox' }, [el('b', {}, ['Auto-Equip'])]);
    Game.DragDrop.makeDropTarget(autoEquipBox, function (droppedId) {
      var item = Game.Inventory.getItem(droppedId);
      if (!item || item.slot === 'none') { notify('This item cannot be equipped.'); return; }
      equipItem(c, droppedId);
    });

    var unequipBox = el('div', { class: 'dropbox' }, [el('b', {}, ['Unequip'])]);
    Game.DragDrop.makeDropTarget(unequipBox, function (droppedId) {
      var slot = null;
      Game.Inventory.EQUIP_SLOTS.forEach(function (s) { if (c.equipment[s] === droppedId) slot = s; });
      // Fix #8: dropping a non-equipped item on the Unequip box used to fail silently.
      if (!slot) { notify('That item is not currently equipped.'); return; }
      var result = S.withGearNotice(c, function () { return Game.Inventory.unequip(c, slot); });
      if (!result.ok) { notify(result.message); return; }
      Game.persist();
      refreshInventoryScreen();
    });

    var discardBox = el('div', { class: 'dropbox' }, [el('b', {}, ['Discard'])]);
    Game.DragDrop.makeDropTarget(discardBox, function (droppedId) {
      if (c.inventory.indexOf(droppedId) === -1) return; // only unequipped items
      if (confirmDiscardOne(c, droppedId)) refreshInventoryScreen();
    });

    dropBoxWrap.appendChild(autoEquipBox);
    dropBoxWrap.appendChild(unequipBox);
    dropBoxWrap.appendChild(discardBox);
    root.appendChild(dropBoxWrap);

    // ---- Inventory list ----
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Backpack']));
    var listPanel = el('div', { class: 'panel' });

    if (c.inventory.length === 0) {
      listPanel.appendChild(el('div', { class: 'smallfont' }, ['Your backpack is empty.']));
    } else {
      var view = itemListView('backpack', stackItems(c.inventory), refreshInventoryScreen, true);
      if (view.bar) listPanel.appendChild(view.bar);
      view.rows.forEach(function (stack, idx) {
        var itemId = stack.id;
        var item = stack.item;
        var usable = Game.Inventory.canUse(c, item);
        var actions = [];

        if (item.slot !== 'none') {
          actions.push(itemButton('Equip', function () {
            equipItem(c, itemId);
          }, Game.Tutorial && Game.Tutorial.fillsEmptySlot(c, item) ? { 'data-tip': 'equip' } : null));
        }

        actions.push(itemButton('Discard', function () {
          if (confirmDiscardOne(c, itemId)) refreshInventoryScreen();
        }));

        if (stack.count > 1) {
          actions.push(itemButton('Discard all', function () {
            if (!window.confirm('Discard all ' + stack.count + ' x ' + item.name + ' forever?')) return;
            for (var n = 0; n < stack.count; n++) Game.Inventory.discard(c, itemId);
            Game.persist();
            refreshInventoryScreen();
          }));
        }

        actions.push(itemButton('Info', function () { Game.Infobox.open(item, c); }));

        var row = itemRow(stack, idx, usable.ok ? '' : 'req-bad',
          '(' + (item.skill || item.tags.join(',') || 'misc') + ', wt ' + item.weight +
          (stack.count > 1 ? ' each' : '') + ')', actions);
        row.addEventListener('dblclick', function () { Game.Infobox.open(item, c); });

        Game.DragDrop.makeDraggable(row, itemId);
        listPanel.appendChild(row);
      });
    }

    root.appendChild(scrollX(listPanel));
  }

  S.renderInventory = renderInventory;
  S.menuTabs.inventory = {
    list: TABS,
    get: function () { return inventoryTab; },
    set: function (tab) { inventoryTab = tab; },
    // The menu's Inventory button opens the items.
    fresh: function () { inventoryTab = 'items'; }
  };
})();

window.Game = Game;
