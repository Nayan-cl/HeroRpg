// HeroRPG remake — reference wiki renderer (docs/SPEC-V1.7-CONTENT-UX.md §6, Phase W).
// Standalone page (wiki.html) generated at load time from Game.Data.* — mirrors the
// changelog.html standalone-page pattern (js/data/changelog.js). NO game data is duplicated
// here: every table is built by reading Game.Data.items / .monsters / .areas / .techs / .recipes
// straight off whatever the page loaded.
//
// Deliberately pure-data-first: every buildXRows()/findX() function below returns plain objects
// with no DOM, so tests/test_wiki.js can assert on the underlying cross-references (e.g. "does
// this monster's drop chance come out as a rounded percentage") without scraping rendered HTML.
// render() then turns those rows into DOM using the same el()-helper pattern as
// the js/ui/screen*.js files. Lives in js/ui/ rather than js/core/ per CLAUDE.md's "js/core/* are pure
// state machines, no DOM" rule — this module touches the DOM directly (even though wiki.html is
// a standalone page, not one of the game's screens).

var Game = window.Game || {};

Game.Wiki = (function () {

  function indexBy(list, keyFn) {
    var map = {};
    (list || []).forEach(function (entry) {
      map[keyFn(entry)] = entry;
    });
    return map;
  }

  function itemIndex() { return indexBy(Game.Data && Game.Data.items, function (i) { return i.id; }); }
  function monsterIndex() { return indexBy(Game.Data && Game.Data.monsters, function (m) { return m.id; }); }

  function itemName(id, items) {
    items = items || itemIndex();
    return (items[id] && items[id].name) || id;
  }
  function monsterName(id, monsters) {
    monsters = monsters || monsterIndex();
    return (monsters[id] && monsters[id].name) || id;
  }

  // ---------- Cross-references (the wiki's headline ask: "where is this sold / dropped / found") ----------
  // Drop tables roll top-down, first-hit-wins (CLAUDE.md content convention) — that ordering
  // matters for actual gameplay resolution, not for this reference display, so entries are just
  // listed in their authored (first-hit-wins) order here.

  // Every shop-type facility, across every area, whose stock[] contains itemId.
  function itemShopSources(itemId) {
    var out = [];
    (Game.Data.areas || []).forEach(function (area) {
      (area.facilities || []).forEach(function (f) {
        if (f.type !== 'shop' || !f.stock) return;
        if (f.stock.indexOf(itemId) !== -1) out.push(area.name);
      });
    });
    return out;
  }

  // Every monster whose drops[] contains itemId, with that entry's rate as a rounded percentage.
  function itemDropSources(itemId) {
    var out = [];
    (Game.Data.monsters || []).forEach(function (m) {
      (m.drops || []).forEach(function (d) {
        if (d.itemId === itemId) out.push({ monsterId: m.id, monsterName: m.name, pct: Math.round(d.chance * 100) });
      });
    });
    return out;
  }

  // v1.8 P4 (Task B, audit §6): the remaining Source axes the v1.7 wiki never covered — forage,
  // quest rewards, quest hand-outs, recipe outputs, and AA-Exchange stock. All read straight from
  // Game.Data at render time, same discipline as itemShopSources/itemDropSources above.

  function herbOf(level) {
    var herb = BALANCE.TRIP_HERBS.filter(function (h) { return level <= h.upTo; })[0];
    return herb ? herb.itemId : null;
  }

  // Every area whose forage[] table (js/data/areas.js) contains itemId.
  function itemForageSources(itemId) {
    var out = [];
    (Game.Data.areas || []).forEach(function (area) {
      if ((area.forage || []).indexOf(itemId) !== -1) out.push(area.name);
      // docs/SPEC-TRIP-EXPANSION.md section 6: the rare herb of the area's level.
      else if (area.type === 'hunting' && herbOf(area.minLevel) === itemId) {
        out.push(area.name + ' (rare, Herb Lore ' + BALANCE.TRIP_UNLOCKS.rareHerbs.level + ')');
      }
    });
    return out;
  }

  function unique(list) {
    return list.filter(function (x, i) { return list.indexOf(x) === i; });
  }

  // Every quest whose rewards.items[] or rewards.itemChoice[] (js/data/quests.js) contains itemId — a turn-in reward.
  function itemQuestRewardSources(itemId) {
    var out = [];
    (Game.Data.quests || []).forEach(function (q) {
      var r = q.rewards || {}; // itemChoice: invented, docs/SPEC-ARKAN-STORYLINE.md
      if ((r.items || []).indexOf(itemId) !== -1 || (r.itemChoice || []).indexOf(itemId) !== -1) out.push(q.name);
    });
    return unique(out); // two quests of a road event share their name
  }

  // Cursed item quests (js/data/curses.js) that turn something into itemId.
  function itemCurseSources(itemId) {
    return (Game.Data.curses || []).filter(function (d) { return d.pureId === itemId; })
      .map(function (d) { return d.name; });
  }

  // Every quest whose acceptItems[] (js/data/quests.js) hands itemId to the player on accept —
  // distinct from a turn-in reward (e.g. quest_sealed_supply_crate, handed over then carried
  // back for its own collect step).
  function itemQuestHandoutSources(itemId) {
    var out = [];
    (Game.Data.quests || []).forEach(function (q) {
      if ((q.acceptItems || []).indexOf(itemId) !== -1) out.push(q.name);
    });
    return unique(out); // two quests of a road event share their name
  }

  // Every recipe whose output === itemId (js/data/recipes.js) — a synthesized item.
  function itemRecipeOutputSources(itemId) {
    var out = [];
    (Game.Data.recipes || []).forEach(function (r) {
      if (r.output === itemId) out.push(r.id);
    });
    return out;
  }

  // Every AA-Exchange facility stocking itemId. AUDIT-ITEM-REACHABILITY.md §1 scan-bug note: the
  // Exchange's stock array holds `{itemId, costAp}` OBJECTS, not plain ids like a shop's stock —
  // missing this falsely marks all AP-shop stock unobtainable, so it's checked explicitly here
  // rather than reusing itemShopSources' plain-id `.indexOf`.
  function itemExchangeSources(itemId) {
    var out = [];
    (Game.Data.areas || []).forEach(function (area) {
      (area.facilities || []).forEach(function (f) {
        if (f.type !== 'exchange' || !f.stock) return;
        f.stock.forEach(function (entry) {
          if (entry && entry.itemId === itemId) out.push({ areaName: area.name, costAp: entry.costAp });
        });
      });
    });
    return out;
  }

  // docs/SPEC-OILS-WEATHER.md section 4: foraging can turn up the weather's essence.
  function weatherAreas(weatherId) {
    var table = Game.Data.elements;
    if (!table) return [];
    return (Game.Data.areas || []).filter(function (area) {
      return table.areas[area.id] && table.areas[area.id].weathers.indexOf(weatherId) !== -1;
    });
  }

  function weatherNameAt(weather, areaId) {
    var names = Game.Data.elements.areas[areaId].names;
    return (names && names[weather.id]) || weather.name;
  }

  function itemWeatherForageSources(itemId) {
    var out = [];
    var table = Game.Data.elements;
    if (!table) return out;
    Object.keys(table.weathers).forEach(function (id) {
      var weather = table.weathers[id];
      var gives = weather.essence.some(function (g) { return 'essence_' + g.toLowerCase() === itemId; });
      if (!gives) return;
      weatherAreas(id).forEach(function (area) {
        out.push(area.name + ' (' + weatherNameAt(weather, area.id) + ')');
      });
    });
    return out;
  }

  // ---------- "Used for" (audit §6's other half — what consumes a drop-only material) ----------

  // Every recipe whose inputs[] (js/data/recipes.js) includes itemId — a crafting ingredient.
  function itemRecipeInputTargets(itemId) {
    var out = [];
    (Game.Data.recipes || []).forEach(function (r) {
      if ((r.inputs || []).indexOf(itemId) !== -1) out.push(r);
    });
    return out;
  }

  // Every quest with a `{kind:'collect', itemId}` step (js/data/quests.js) targeting itemId — the
  // Condensed-Anima-Core class of confusion this audit exists to close.
  function itemQuestCollectTargets(itemId) {
    var out = [];
    (Game.Data.quests || []).forEach(function (q) {
      (q.steps || []).forEach(function (step) {
        if (step.kind === 'collect' && step.itemId === itemId) out.push(q.name);
      });
    });
    return unique(out); // two quests of a road event share their name
  }

  // Every area whose hunt list or lair carries monsterId.
  function monsterLocations(monsterId) {
    var out = [];
    // A legendary beast is met on hunting trips only (docs/SPEC-TRIP-EXPANSION.md section 9).
    (Game.Data.legends || []).forEach(function (legend) {
      if (legend.monsterId !== monsterId) return;
      (Game.Data.areas || []).forEach(function (area) {
        if (area.id === legend.areaId) out.push({ areaId: area.id, areaName: area.name, kind: 'legend' });
      });
    });
    (Game.Data.areas || []).forEach(function (area) {
      if ((area.monsters || []).indexOf(monsterId) !== -1) {
        out.push({ areaId: area.id, areaName: area.name, kind: 'hunt' });
      }
      if (area.lair && area.lair.monsterId === monsterId) {
        out.push({ areaId: area.id, areaName: area.name, kind: 'lair', lairName: area.lair.name });
      }
    });
    return out;
  }

  // Recommended level range for an area, derived from its own monster roster — same approach as
  // js/ui/screen-explore.js's destLevelRange (Explore's Destinations cards), reimplemented against
  // Game.Data.monsters directly since wiki.html never loads js/core/battle.js (no Game.Battle
  // .getMonsterDef available on this standalone page).
  function areaLevelRange(area) {
    var monsters = monsterIndex();
    var ids = (area.monsters || []).slice();
    if (area.lair && area.lair.monsterId) ids.push(area.lair.monsterId);
    var levels = ids
      .map(function (id) { return monsters[id]; })
      .filter(function (m) { return !!m; })
      .map(function (m) { return m.level; });
    if (levels.length === 0) return null;
    var min = Math.min.apply(null, levels);
    var max = Math.max.apply(null, levels);
    return min === max ? ('Lv ' + min) : ('Lv ' + min + '–' + max);
  }

  // ---------- Row builders (pure data; DOM-free, directly testable) ----------

  function buildItemRows() {
    var items = itemIndex();
    return (Game.Data.items || []).map(function (item) {
      return {
        item: item,
        // ---- Source ----
        shops: itemShopSources(item.id),
        drops: itemDropSources(item.id),
        forage: itemForageSources(item.id),
        weatherForage: itemWeatherForageSources(item.id),
        questRewards: itemQuestRewardSources(item.id),
        questHandouts: itemQuestHandoutSources(item.id),
        curseQuests: itemCurseSources(item.id),
        recipeOutputs: itemRecipeOutputSources(item.id),
        exchanges: itemExchangeSources(item.id),
        // ---- Used for ----
        // Output names, not recipe ids; two recipes can share an output.
        recipeInputs: itemRecipeInputTargets(item.id).map(function (r) {
          return itemName(r.output, items);
        }).filter(function (name, i, all) { return all.indexOf(name) === i; }),
        collectTargets: itemQuestCollectTargets(item.id)
      };
    });
  }

  function buildMonsterRows() {
    var items = itemIndex();
    return (Game.Data.monsters || []).map(function (m) {
      return {
        monster: m,
        locations: monsterLocations(m.id),
        drops: (m.drops || []).map(function (d) {
          return { itemId: d.itemId, itemName: itemName(d.itemId, items), pct: Math.round(d.chance * 100) };
        })
      };
    });
  }

  function buildAreaRows() {
    var monsters = monsterIndex();
    return (Game.Data.areas || []).map(function (area) {
      return {
        area: area,
        levelRange: areaLevelRange(area),
        monsterNames: (area.monsters || []).map(function (id) { return monsterName(id, monsters); }),
        lairName: area.lair ? monsterName(area.lair.monsterId, monsters) : null,
        forage: (area.forage || []).slice()
      };
    });
  }

  // Techniques grouped by chain (spec: "group by chain if easy"); chains sorted alphabetically,
  // ranks within a chain sorted numerically. Monster-only techs (id prefix mon_, per
  // js/data/techs.js header comment) have no `chain` field — each falls into its own
  // single-entry group keyed by name so nothing is silently dropped.
  function buildTechChains() {
    var chains = {};
    var order = [];
    (Game.Data.techs || []).forEach(function (t) {
      var key = t.chain || t.name;
      if (!chains[key]) { chains[key] = []; order.push(key); }
      chains[key].push(t);
    });
    var names = order.slice().sort();
    return names.map(function (name) {
      var techs = chains[name].slice().sort(function (a, b) { return (a.rank || 0) - (b.rank || 0); });
      return { chain: name, techs: techs };
    });
  }

  function buildRecipeRows() {
    var items = itemIndex();
    return (Game.Data.recipes || []).map(function (r) {
      return {
        recipe: r,
        inputNames: (r.inputs || []).map(function (id) { return itemName(id, items); }),
        outputName: itemName(r.output, items)
      };
    });
  }

  // ---------- DOM rendering ----------

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        if (attrs[k] === null || attrs[k] === undefined) continue;
        if (k === 'class') e.className = attrs[k];
        else if (k === 'id') e.id = attrs[k];
        else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') e.addEventListener(k.slice(2), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      }
    }
    if (children) {
      children.forEach(function (child) {
        if (child == null) return;
        e.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      });
    }
    return e;
  }

  function statReqText(reqs) {
    if (!reqs) return '';
    return Object.keys(reqs).map(function (k) { return k + ' ' + reqs[k]; }).join(', ');
  }

  // A per-section text filter: toggles the `.wiki-hidden` class (CSS `display:none`, defined
  // inline in wiki.html) rather than writing `.style` directly — fakedom's dynamically-created
  // elements don't carry a live `.style` object (see CLAUDE.md's testing note / test_wiki.js),
  // and className is the one toggle every row supports identically in the browser and the
  // harness.
  function attachFilter(input, entries) {
    input.addEventListener('keyup', function () {
      var q = (input.value || '').toLowerCase();
      entries.forEach(function (e) {
        var hit = !q || e.text.toLowerCase().indexOf(q) !== -1;
        e.node.className = hit ? '' : 'wiki-hidden';
      });
    });
  }

  function filterBox(placeholder) {
    return el('input', { type: 'text', class: 'wiki-filter smallfont', placeholder: placeholder || 'Filter...' });
  }

  function section(id, title) {
    var wrap = el('div', { id: id, class: 'wiki-section mt8' });
    wrap.appendChild(el('div', { class: 'tcat' }, [title]));
    return wrap;
  }

  var AMOUNT_HEADERS = { XP: 'xp', Gold: 'gold', 'Shard%': 'shard' };

  function table(headers) {
    var t = el('table', { class: 'hrpg-table' });
    var thead = el('tr', { class: 'thead' });
    headers.forEach(function (h) {
      var kind = AMOUNT_HEADERS[h];
      thead.appendChild(el('th', {}, [
        kind ? el('img', { class: 'amount-icon', src: 'assets/icons/currency_' + kind + '.png', alt: '' }) : null, h
      ]));
    });
    t.appendChild(thead);
    return t;
  }

  function scrollWrap(node) {
    var wrap = el('div', { class: 'scroll-x' });
    wrap.appendChild(node);
    return wrap;
  }

  function icon(id, size) {
    return el('img', { class: 'icon' + (size || 32), src: 'assets/icons/' + id + '.png', alt: id });
  }

  function renderItemsSection() {
    var rows = buildItemRows();
    var wrap = section('wiki-items', 'Items (' + rows.length + ')');
    var box = filterBox('Filter items by name, slot, skill, id, or tag...');
    wrap.appendChild(el('div', { class: 'panel mb8' }, [box]));

    var t = table(['Icon', 'Name', 'Slot', 'Skill', 'Stats', 'Value', 'Tags', 'Source', 'Used for']);
    var entries = [];
    rows.forEach(function (r) {
      var item = r.item;
      var stats = [];
      if (item.damage) stats.push('Dmg ' + item.damage);
      if (item.armor) stats.push('Armor ' + item.armor);
      if (item.magicArmor) stats.push('MArmor ' + item.magicArmor);
      // docs/SPEC-SECONDARY-STATS.md §2.8/§2.11: show a weapon family's signature secondary-stat
      // bonus in the same Stats column as Dmg/Armor/MArmor above.
      if (item.bonuses) {
        var WIKI_BONUS_LABEL = {
          critChance: 'Crit Chance', critDamage: 'Crit Damage', accuracy: 'Accuracy',
          armorPen: 'Armor Pen', block: 'Block', spellPower: 'Spell Power', luck: 'Luck'
        };
        var WIKI_FLAT_BONUS = { spellPower: true, luck: true };
        for (var wbKey in item.bonuses) {
          if (!Object.prototype.hasOwnProperty.call(item.bonuses, wbKey)) continue;
          var wbVal = item.bonuses[wbKey];
          var wbLabel = WIKI_BONUS_LABEL[wbKey] || wbKey;
          stats.push(wbLabel + ' +' + (WIKI_FLAT_BONUS[wbKey] ? wbVal : (Math.round(wbVal * 1000) / 10 + '%')));
        }
      }
      if (item.oil) {
        stats.push(item.oil.element + ' oil, ' + (item.oil.share >= 1 ? 'full' : 'half') + ' strength, ' + BALANCE.OIL_COATINGS + ' coatings');
      }
      if (Game.Curses && Game.Curses.isCursed(item)) {
        stats.push('Cursed: stays on, maximum HP -' + Math.round(Game.Curses.hpCost(item) * 100) + '% while worn');
      }
      var reqText = statReqText(item.statReqs);
      if (reqText) stats.push('Req: ' + reqText);

      // v1.8 P4 (Task B, audit §6): Source now covers every acquisition path the audit's own
      // reachability scan checks (js/ui/wiki.js buildItemRows) — shops, drops, forage, quest
      // rewards, quest hand-outs, recipe outputs, and AA-Exchange stock.
      var sourceParts = [];
      if (r.shops.length) sourceParts.push('Sold: ' + r.shops.join(', '));
      if (r.drops.length) {
        sourceParts.push('Drops: ' + r.drops.map(function (d) { return d.monsterName + ' (' + d.pct + '%)'; }).join(', '));
      }
      if (r.forage.length) sourceParts.push('Found on trips: ' + r.forage.join(', '));
      if (r.weatherForage.length) sourceParts.push('Found in weather: ' + r.weatherForage.join(', '));
      if (r.questRewards.length) sourceParts.push('Quest reward: ' + r.questRewards.join(', '));
      if (r.curseQuests.length) sourceParts.push('Quest: ' + r.curseQuests.join(', '));
      if (r.questHandouts.length) sourceParts.push('Quest hand-out: ' + r.questHandouts.join(', '));
      if (r.recipeOutputs.length) sourceParts.push('Synthesized');
      if (r.exchanges.length) {
        sourceParts.push('AA Exchange: ' + r.exchanges.map(function (x) { return x.areaName + ' (' + x.costAp + ' AP)'; }).join(', '));
      }
      if (!sourceParts.length) sourceParts.push('—');

      // NEW "Used for" column (audit §6): recipe inputs + quest collect-step targets — the exact
      // cross-reference that would have made a drop-only quest material like
      // quest_condensed_anima_core legible without reading js/data/quests.js by hand.
      var usedForParts = [];
      if (r.recipeInputs.length) usedForParts.push('Recipe input: ' + r.recipeInputs.join(', '));
      if (r.collectTargets.length) usedForParts.push('Quest collect target: ' + r.collectTargets.join(', '));
      if (!usedForParts.length) usedForParts.push('—');

      var tr = el('tr', { title: item.desc || '' }, [
        el('td', {}, [icon(item.id, 48)]),
        el('td', {}, [item.name]),
        el('td', { class: 'tinyfont' }, [item.slot || '']),
        el('td', { class: 'tinyfont' }, [item.skill || '']),
        el('td', { class: 'tinyfont' }, [stats.join(' / ') || '—']),
        el('td', { class: 'tinyfont right' }, [item.value != null ? String(item.value) : '']),
        el('td', { class: 'tinyfont' }, [(item.tags || []).join(', ')]),
        el('td', { class: 'tinyfont' }, [sourceParts.join('  —  ')]),
        el('td', { class: 'tinyfont' }, [usedForParts.join('  —  ')])
      ]);
      var recipeIds = r.recipeOutputs.concat(itemRecipeInputTargets(item.id).map(function (x) { return x.id; }));
      var text = [item.name, item.id, item.slot, item.skill, (item.tags || []).join(' '), recipeIds.join(' ')].join(' ');
      entries.push({ node: tr, text: text });
      t.appendChild(tr);
    });
    attachFilter(box, entries);
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  function renderMonstersSection() {
    var rows = buildMonsterRows();
    var wrap = section('wiki-monsters', 'Monsters (' + rows.length + ')');
    var box = filterBox('Filter monsters by name, id, or location...');
    wrap.appendChild(el('div', { class: 'panel mb8' }, [box]));

    var t = table(['Icon', 'Name', 'Lvl', 'HP', 'Dmg', 'Armor', 'MArmor', 'Element', 'Weak to', 'Resists', 'XP', 'Gold', 'Shard%', 'Drops (rate)', 'Found in']);
    var entries = [];
    rows.forEach(function (r) {
      var m = r.monster;
      var dropsText = r.drops.length
        ? r.drops.map(function (d) { return d.itemName + ' (' + d.pct + '%)'; }).join(', ')
        : '—';
      // A thief of a hunting trip is as strong as the area (docs/SPEC-HUNTING-TRIPS.md section 6).
      var thief = m.roaming && !m.legend;
      function number(value) { return el('td', { class: 'tinyfont right' }, [thief ? 'as its area' : String(value)]); }
      var locText = thief ? 'Hunting trips, from level ' + BALANCE.TRIP_EVENTS_MIN_LEVEL : r.locations.length
        ? r.locations.map(function (l) { return l.kind === 'legend' ? 'Hunting trips in ' + l.areaName : l.kind === 'lair' ? (l.areaName + ' [Lair: ' + l.lairName + ']') : l.areaName; }).join(', ')
        : '—';
      // Guarded like monsterBasicPower below, for a browser that still holds an older battle.js.
      var traits = (Game.Battle && Game.Battle.elementTraits) ? Game.Battle.elementTraits(m) : { weak: [], resists: [] };
      var tr = el('tr', { title: m.desc || '' }, [
        el('td', {}, [icon(m.id, 48)]),
        el('td', {}, [m.name]),
        number(m.level),
        number(m.hp),
        // SPEC-MONSTER-TECH-POWER §2.2: a boss's basic attack is cut; show what it actually swings for.
        // Guarded: a browser still holding a pre-v1.12 cached battle.js has no helper — fall back to
        // the raw damage rather than crash the whole wiki.
        number((Game.Battle && Game.Battle.monsterBasicPower) ? Game.Battle.monsterBasicPower(m) : m.damage),
        number(m.armor),
        number(m.magicArmor || 0),
        el('td', { class: 'tinyfont' }, [m.element || '—']),
        el('td', { class: 'tinyfont' }, [traits.weak.join(', ') || '—']),
        el('td', { class: 'tinyfont' }, [traits.resists.join(', ') || '—']),
        number(m.xp),
        number(m.goldMin + '–' + m.goldMax),
        el('td', { class: 'tinyfont right' }, [Math.round((m.shardChance || 0) * 100) + '%']),
        el('td', { class: 'tinyfont' }, [dropsText]),
        el('td', { class: 'tinyfont' }, [locText])
      ]);
      var text = [m.name, m.id, locText].join(' ');
      entries.push({ node: tr, text: text });
      t.appendChild(tr);
    });
    attachFilter(box, entries);
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  function homeText(areaId) {
    var row = Game.Data.elements && Game.Data.elements.areas[areaId];
    return row ? row.up + ' stronger, ' + row.down + ' weaker' : 'None';
  }

  function renderWeatherSection() {
    var wrap = section('wiki-weather', 'Weather');
    wrap.appendChild(el('div', { class: 'panel smallfont mb8' }, [
      'A weather lasts ' + BALANCE.WEATHER_TURNS_MIN + ' to ' + BALANCE.WEATHER_TURNS_MAX + ' turns of a hunting trip; a camp counts as one. It changes damage of its elements by ' +
      Math.round(BALANCE.WEATHER_EFFECT * 100) + '%, and each area\'s home element by ' + Math.round(BALANCE.HOME_EFFECT * 100) +
      '%, never more than ' + Math.round(BALANCE.ENV_CAP * 100) + '% together. Bosses and the Colosseum have neither. ' +
      'Finds in weather can include its essence.'
    ]));
    var t = table(['Weather', 'Stronger', 'Weaker', 'Essence', 'Where']);
    var table_ = Game.Data.elements.weathers;
    Object.keys(table_).forEach(function (id) {
      var weather = table_[id];
      if (id === 'calm') return;
      var where = weatherAreas(id).map(function (area) {
        var name = weatherNameAt(weather, area.id);
        return area.name + (name === weather.name ? '' : ' (as ' + name + ')');
      });
      t.appendChild(el('tr', {}, [
        el('td', {}, [weather.name]),
        el('td', { class: 'tinyfont' }, [weather.up.join(', ')]),
        el('td', { class: 'tinyfont' }, [weather.down.join(', ')]),
        el('td', { class: 'tinyfont' }, [weather.essence.join(' or ')]),
        el('td', { class: 'tinyfont' }, [where.join(', ')])
      ]));
    });
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  function renderAreasSection() {
    var rows = buildAreaRows();
    var wrap = section('wiki-areas', 'Areas (' + rows.length + ')');
    var box = filterBox('Filter areas by name or monster...');
    wrap.appendChild(el('div', { class: 'panel mb8' }, [box]));

    var t = table(['Name', 'Type', 'Min Lvl', 'Level Range', 'Monsters', 'Lair', 'Finds', 'Home element']);
    var entries = [];
    rows.forEach(function (r) {
      var area = r.area;
      var lairText = area.lair ? (r.lairName + ' (Lv ' + area.lair.minLevel + ')') : '—';
      var tr = el('tr', { title: area.desc || '' }, [
        el('td', {}, [area.name]),
        el('td', { class: 'tinyfont' }, [area.type === 'town' ? 'Town' : 'Wilds']),
        el('td', { class: 'tinyfont right' }, [String(area.minLevel)]),
        el('td', { class: 'tinyfont' }, [r.levelRange || '—']),
        el('td', { class: 'tinyfont' }, [r.monsterNames.join(', ') || '—']),
        el('td', { class: 'tinyfont' }, [lairText]),
        el('td', { class: 'tinyfont' }, [r.forage.join(', ') || '—']),
        el('td', { class: 'tinyfont' }, [homeText(area.id)])
      ]);
      var text = [area.name, area.id, r.monsterNames.join(' ')].join(' ');
      entries.push({ node: tr, text: text });
      t.appendChild(tr);
    });
    attachFilter(box, entries);
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  // v1.8 P4 (Task B, SPEC-TECH-POLARITY.md §2.0): plain-English summary of a tech's new v1.8 P1
  // fields (typed statKind buffs, debuffs incl. bleed, equipment gates, goldSteal) — a standalone
  // copy of js/ui/screen-techs.js's techEffectSummary, kept independent because wiki.html is a
  // standalone page that never loads the screen files (only js/data/*.js + this file). Purely
  // tech-field-driven so the concurrent P3 agent's 72 new techs render with no changes here.
  var WIKI_STAT_KIND_LABEL = { armor: 'Armor', dodge: 'Dodge', double_attack: 'Double Attack', spellpower: 'Spell Power' };
  var WIKI_DEBUFF_KIND_LABEL = { damage: 'Damage', armor: 'Armor' };
  var WIKI_ARMOR_CLASS_LABEL = { light: 'Light Armor', medium: 'Medium Armor', heavy: 'Heavy Armor' };

  function techDetailText(tech) {
    var parts = [];
    if (tech.buildUp) parts.push('+' + tech.buildUp + ' for each normal attack before it, up to ' + BALANCE.BUILD_UP_MAX);
    if (tech.effect === 'buff' && tech.statKind) {
      var buffLabel = WIKI_STAT_KIND_LABEL[tech.statKind] || tech.statKind;
      var buffDuration = tech.buffDuration || 3;
      parts.push(tech.statKind === 'dodge'
        ? ('+' + Math.round(tech.power * 1000) / 10 + '% Dodge effectiveness (' + buffDuration + ' turns)') // SPEC-ROGUE-BOSS-COST §2.2
        : tech.statKind === 'double_attack'
        ? ('+' + Math.round(tech.power * 100) + '% ' + buffLabel + ' (' + buffDuration + ' turns)')
        : ('+' + tech.power + ' ' + buffLabel + ' (' + buffDuration + ' turns)'));
    }
    if (tech.effect === 'debuff') {
      var debuffDuration = tech.debuffDuration || 3;
      parts.push(tech.debuffKind === 'bleed'
        ? ('Bleed ' + tech.power + '/turn (' + debuffDuration + ' turns)')
        : ('Weakens enemy ' + (WIKI_DEBUFF_KIND_LABEL[tech.debuffKind] || tech.debuffKind) + ' (' + debuffDuration + ' turns)'));
    }
    if (!tech.classOnly && !tech.monsterOnly && BALANCE.TECH_WEAPON_NEEDED[tech.skill]) parts.push('Requires ' + BALANCE.TECH_WEAPON_NEEDED[tech.skill]);
    if (tech.requiresShield) parts.push('Requires Shield');
    if (tech.requiresOffhandWeapon) parts.push('Requires offhand weapon');
    if (tech.requiresArmorClass) parts.push('Requires ' + (WIKI_ARMOR_CLASS_LABEL[tech.requiresArmorClass] || tech.requiresArmorClass));
    if (tech.goldSteal) parts.push('Steals ' + tech.goldSteal + ' gold on hit');
    // SPEC-MONSTER-TECH-POWER §2.1: monster techs scale with the monster's attack damage.
    if (tech.monsterOnly && tech.effect === 'damage') parts.push('Scales with the monster: at least its attack damage (bosses: 70%)' + (tech.signature ? '; signature, x1.3' : ''));
    if (tech.vsCompanion) parts.push('Only used against a bound companion');
    if (tech.backlash && typeof BALANCE !== 'undefined') parts.push('From a boss, the summoner also loses ' + Math.round(BALANCE.COMPANION_BACKLASH_BOSS_FRAC * 100) + '% of max HP');
    return parts.join('; ') || '—';
  }

  // v1.13 per-town curricula. The wiki runs on its own page with world.js loaded, so it reuses the
  // same resolver the Academy panel does rather than duplicating the cap table.
  function techAcademyText(tech) {
    if (tech.monsterOnly || (tech.id || '').indexOf('mon_') === 0) return '—';
    if (tech.classOnly) return 'Class ability';
    var host = Game.World && Game.World.academyForTech ? Game.World.academyForTech(tech) : null;
    return host ? host.name + ' (L' + host.minLevel + '+)' : '—';
  }

  // Class techniques have no governing skill: name the class whose ability grants them.
  function techSkillText(tech) {
    if (tech.skill) return tech.skill;
    if (!tech.classOnly) return '';
    var names = ((Game.Data && Game.Data.classes) || []).filter(function (cls) {
      return (cls.abilities || []).some(function (a) {
        return a.techId === tech.id || (a.techIds || []).indexOf(tech.id) !== -1;
      });
    }).map(function (cls) { return cls.name; });
    return names.join(', ') || 'Class technique';
  }

  function renderTechsSection() {
    var chains = buildTechChains();
    var totalCount = (Game.Data.techs || []).length;
    var wrap = section('wiki-techs', 'Techniques (' + totalCount + ')');
    var box = filterBox('Filter techniques by name, chain, or skill...');
    wrap.appendChild(el('div', { class: 'panel mb8' }, [box]));

    var t = table(['Chain', 'Name', 'Taught at', 'Skill', 'Grade', 'Effect', 'Power', 'Details', 'Energy', 'Skill Req', 'Shard Cost', 'Class Only']);
    var entries = [];
    chains.forEach(function (group) {
      group.techs.forEach(function (tech) {
        var tr = el('tr', { title: tech.desc || '' }, [
          el('td', { class: 'tinyfont' }, [group.chain]),
          el('td', {}, [tech.name]),
          // v1.13: which Academy sells this rank (js/balance.js ACADEMY_SKILLREQ_CAP). Monster-only
          // and classOnly techs are never sold at an Academy, so they say so rather than naming a
          // town that cannot actually teach them.
          el('td', { class: 'tinyfont' }, [techAcademyText(tech)]),
          el('td', { class: 'tinyfont' }, [techSkillText(tech)]),
          el('td', { class: 'tinyfont' }, [tech.grade || '—']),
          el('td', { class: 'tinyfont' }, [tech.effect || '']),
          el('td', { class: 'tinyfont right' }, [tech.power != null ? String(tech.power) : (tech.powerMult != null ? ('x' + tech.powerMult) : '')]),
          // v1.8 P4 (Task B): the new effect types (debuff / typed statKind buff) and their key
          // numbers — equipment gates and goldSteal riders, which can accompany any effect type.
          el('td', { class: 'tinyfont' }, [techDetailText(tech)]),
          el('td', { class: 'tinyfont right' }, [tech.energyCost != null ? String(tech.energyCost) : '']),
          el('td', { class: 'tinyfont right' }, [tech.skillReq != null ? String(tech.skillReq) : '']),
          el('td', { class: 'tinyfont right' }, [tech.shardCost != null ? String(tech.shardCost) : '']),
          el('td', { class: 'tinyfont' }, [tech.classOnly ? 'Yes' : ''])
        ]);
        var text = [tech.name, tech.id, group.chain, techSkillText(tech)].join(' ');
        entries.push({ node: tr, text: text });
        t.appendChild(tr);
      });
    });
    attachFilter(box, entries);
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  function renderRecipesSection() {
    var rows = buildRecipeRows();
    var wrap = section('wiki-recipes', 'Recipes (' + rows.length + ')');
    var box = filterBox('Filter recipes by input or output name...');
    wrap.appendChild(el('div', { class: 'panel mb8' }, [box]));

    var t = table(['Inputs', 'Gold', 'Output', 'Description']);
    var entries = [];
    rows.forEach(function (r) {
      var tr = el('tr', {}, [
        el('td', { class: 'tinyfont' }, [r.inputNames.join(' + ')]),
        el('td', { class: 'tinyfont right' }, [String(r.recipe.gold)]),
        el('td', {}, [r.outputName]),
        el('td', { class: 'tinyfont' }, [r.recipe.desc || ''])
      ]);
      var text = [r.inputNames.join(' '), r.outputName, r.recipe.id].join(' ');
      entries.push({ node: tr, text: text });
      t.appendChild(tr);
    });
    attachFilter(box, entries);
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  // Same words as Game.UI.relicEffectText (js/ui/icons.js), which wiki.html doesn't load.
  var RELIC_WORDS = {
    damage_pct: ['%', ' weapon Damage'], spell_power_flat: ['', ' Spell Power'],
    hp_max_flat: ['', ' maximum HP'], armor_flat: ['', ' Armor'], magic_armor_flat: ['', ' Magic Armor'],
    crit_chance_flat: ['%', ' critical hit chance'], arena_recovery: ['%', ' recovery between fights']
  };

  function relicEffectText(relic, rank) {
    return relic.effects.map(function (entry) {
      var w = RELIC_WORDS[entry.effect];
      var value = entry.power * rank / BALANCE.RELIC_MAX_RANK;
      return '+' + Math.round(w[0] ? value * 100 : value) + w[0] + w[1];
    }).join(', ');
  }

  function relicTotalCost() {
    var total = 0;
    for (var r = 1; r <= BALANCE.RELIC_MAX_RANK; r++) total += BALANCE.RELIC_RANK_COST(r);
    return total;
  }

  // docs/SPEC-CHARMS.md: how to earn each Charm. What it does is the game's secret until then.
  function renderCharmsSection() {
    var wrap = section('wiki-charms', 'Charms');
    wrap.appendChild(el('div', { class: 'panel' }, ['A Charm is a small keepsake with one trick, for reaching a goal. You wear one at a time, ' +
      'and it does nothing in the Colosseum. You learn what a Charm does when you earn it.']));
    var t = table(['Icon', 'Charm', 'Goal', 'Description']);
    Game.Data.charms.forEach(function (charm) {
      t.appendChild(el('tr', {}, [
        el('td', {}, [icon(charm.id, 48)]),
        el('td', {}, [charm.name]),
        el('td', { class: 'tinyfont' }, [charm.goalText]),
        el('td', { class: 'tinyfont' }, [charm.desc])
      ]));
    });
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  // docs/SPEC-ENDGAME-LOOP.md sections 3-7.
  function renderColosseumSection() {
    var wrap = section('wiki-colosseum', 'Colosseum & Relics');
    var quest = ((Game.Data && Game.Data.quests) || []).filter(function (q) { return q.id === BALANCE.ARENA_ENTRY_QUEST; })[0];
    var rules = [
      'Open at level ' + BALANCE.ARENA_MIN_LEVEL + (quest ? ' after the quest "' + quest.name + '"' : '') + '.',
      'A run is five fights in a row. You may bring up to ' + BALANCE.ARENA_SUPPLY_LIMIT + ' consumables.',
      'You recover ' + Math.round(BALANCE.ARENA_RECOVERY * 100) + '% of your HP and Energy between fights.',
      'Each tier above the first gives opponents +' + Math.round(BALANCE.ASCENSION_STEP * 100) + '% health and damage. Clear a tier to open the next.',
      'From round ' + (BALANCE.ARENA_PATIENCE_ROUNDS + 1) + ' of a fight, opponents hit +' + Math.round(BALANCE.ARENA_IMPATIENCE_STEP * 100) + '% harder every round.',
      'Each new companion summoned in a run costs ' + BALANCE.ARENA_REBIND_COST_STEP + ' more Energy than the last.',
      'Losing or escaping costs you only the run.',
      'A cleared tier pays ' + BALANCE.HONOR_PER_CLEAR + ' Honor and ' + BALANCE.RELIC_SHARDS_PER_CLEAR +
        ' Relic Shard per tier number. A run you do not clear pays ' + BALANCE.HONOR_PER_FIGHT_LOST_RUN +
        ' Honor per tier number for each fight won.',
      'You can wear ' + BALANCE.RELIC_SLOTS + ' Relics. They only work in the Colosseum.',
      'Honor titles: ' + BALANCE.HONOR_RANKS.map(function (r) { return r.title + ' (' + r.honor + ')'; }).join(', ') + '.'
    ];
    wrap.appendChild(el('ul', { class: 'panel arena-rules' }, rules.map(function (t) { return el('li', {}, [t]); })));

    var t = table(['Icon', 'Relic', 'Rank I', 'Rank V', 'Total Shards', 'Description']);
    ((Game.Data && Game.Data.relics) || []).forEach(function (relic) {
      t.appendChild(el('tr', {}, [
        el('td', {}, [icon(relic.id, 48)]),
        el('td', {}, [relic.name]),
        el('td', { class: 'tinyfont' }, [relicEffectText(relic, 1)]),
        el('td', { class: 'tinyfont' }, [relicEffectText(relic, BALANCE.RELIC_MAX_RANK)]),
        el('td', { class: 'tinyfont right' }, [String(relicTotalCost())]),
        el('td', { class: 'tinyfont' }, [relic.desc])
      ]));
    });
    wrap.appendChild(scrollWrap(t));

    function list(heading, columns, rows) {
      var tbl = table(columns);
      rows.forEach(function (cells) {
        tbl.appendChild(el('tr', {}, cells.map(function (text) { return el('td', { class: 'tinyfont' }, [text]); })));
      });
      wrap.appendChild(el('div', { class: 'tcat2 mt8' }, [heading]));
      wrap.appendChild(scrollWrap(tbl));
    }
    wrap.appendChild(el('div', { class: 'panel smallfont mt8' }, [
      'A run can take up to ' + BALANCE.TRIAL_LIMIT + ' Trials. Each one adds ' +
      Math.round(BALANCE.TRIAL_HONOR_BONUS * 100) + '% Honor to a clear. ' +
      BALANCE.BOUNTY_SLOTS + ' Bounties are posted at once. A completed Bounty pays ' + BALANCE.HONOR_PER_BOUNTY +
      ' Honor x its tier x its weight, on top of the run. You can swap one, then must clear a run to swap again. ' +
      'Each Codex deed pays its Honor once.'
    ]));
    list('Trials', ['Trial', 'Rule'], ((Game.Data && Game.Data.trials) || []).map(function (trial) {
      return [trial.name, trial.desc];
    }));
    list('Bounties', ['Bounty', 'Goal', 'Weight'], ((Game.Data && Game.Data.bounties) || []).map(function (b) {
      return [b.name, 'Clear the given tier or higher ' + b.text + '.', String(b.weight)];
    }));
    list('Codex', ['Deed', 'What to do', 'Honor'], ((Game.Data && Game.Data.codex) || []).map(function (d) {
      return [d.name, d.text, String(d.honor)];
    }));
    return wrap;
  }

  // docs/SPEC-CURSED-QUESTS.md.
  function renderCursesSection() {
    var wrap = section('wiki-curses', 'Cursed items');
    var items = itemIndex();
    var rules = [
      'A cursed item stays on until a Spirit Shrine takes it off for ' + Math.round(BALANCE.CURSE_FEE_RATE * 100) + '% of its value.',
      'While worn it lowers maximum HP: ' + Math.round(BALANCE.CURSE_HP_WEAPON * 100) + '% for a weapon, ' +
        Math.round(BALANCE.CURSE_HP_ARMOR * 100) + '% for anything else.',
      'Putting one on starts its quest. It takes no place among your ' + BALANCE.MAX_ACTIVE_QUESTS + ' quests.',
      'Its steps count only while you wear it. Fights in the Colosseum do not count.',
      'When the quest is done, a Spirit Shrine turns the item into its purified version for free.'
    ];
    wrap.appendChild(el('ul', { class: 'panel arena-rules' }, rules.map(function (t) { return el('li', {}, [t]); })));
    var t = table(['Icon', 'Cursed item', 'Quest', 'Purified']);
    (Game.Data.curses || []).forEach(function (d) {
      t.appendChild(el('tr', {}, [
        el('td', {}, [icon(d.itemId, 48)]),
        el('td', {}, [itemName(d.itemId, items)]),
        el('td', { class: 'tinyfont' }, [d.name]),
        el('td', { class: 'tinyfont' }, [itemName(d.pureId, items)])
      ]));
    });
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  // docs/SPEC-EIDOLONS.md: the twelve, with every gift and deed.
  function renderEidolonsSection() {
    var wrap = section('wiki-eidolons', 'Eidolons');
    var items = itemIndex(), monsters = monsterIndex();
    var areas = indexBy(Game.Data.areas, function (a) { return a.id; });
    function areaName(id) { return areas[id] ? areas[id].name : id; }
    wrap.appendChild(el('div', { class: 'panel smallfont' }, [
      'Animal spirits that walk beside you. None of their gifts works inside a fight or in the Colosseum.'
    ]));
    var t = table(['Icon', 'Name', 'Element', 'Home', 'Its sign', 'Rank I', 'Rank II', 'Rank III', 'Second gift',
      'Offering', 'Trust deed', 'Remembers', 'Rival', 'Anima Shards (rank II, III)']);
    (Game.Data.eidolons || []).forEach(function (d) {
      function cell(text) { return el('td', { class: 'tinyfont' }, [text]); }
      function atRank(n) { return cell(d.gift.text.split('{n}').join(d.gift.show[n])); }
      var home = areas[d.home];
      t.appendChild(el('tr', {}, [
        el('td', {}, [icon(d.id, 48)]),
        el('td', {}, [d.name]),
        cell(d.element),
        cell(areaName(d.home) + (home ? ' (Lv ' + home.minLevel + ')' : '')),
        cell(d.find.text),
        atRank(0), atRank(1), atRank(2),
        cell(d.second.text),
        cell(d.offering.count + ' x ' + itemName(d.offering.itemId, items)),
        cell(d.trust.text),
        cell(d.memories.map(function (m) { return areaName(m.area); }).join(', ')),
        cell(monsterName(d.rival.monsterId, monsters) + ' in ' + areaName(d.rival.area)),
        cell(d.shards.join(', '))
      ]));
    });
    wrap.appendChild(scrollWrap(t));
    return wrap;
  }

  // Top jump-nav — one anchor per section, so a long single-page wiki (270+ items) is
  // still easy to get around without a build step's worth of routing.
  function renderNav() {
    var nav = el('div', { class: 'panel wiki-nav mb8' }, [
      el('a', { href: '#wiki-items' }, ['Items']),
      ' · ',
      el('a', { href: '#wiki-monsters' }, ['Monsters']),
      ' · ',
      el('a', { href: '#wiki-areas' }, ['Areas']),
      ' · ',
      Game.Data.elements ? el('a', { href: '#wiki-weather' }, ['Weather']) : null,
      Game.Data.elements ? ' · ' : null,
      el('a', { href: '#wiki-techs' }, ['Techniques']),
      ' · ',
      el('a', { href: '#wiki-recipes' }, ['Recipes']),
      ' · ',
      el('a', { href: '#wiki-curses' }, ['Cursed items']),
      ' · ',
      Game.Data.charms ? el('a', { href: '#wiki-charms' }, ['Charms']) : null,
      Game.Data.charms ? ' · ' : null,
      el('a', { href: '#wiki-colosseum' }, ['Colosseum & Relics'])
    ]);
    if (Game.Data.eidolons) {
      nav.appendChild(el('span', {}, [' · ']));
      nav.appendChild(el('a', { href: '#wiki-eidolons' }, ['Eidolons']));
    }
    return nav;
  }

  function render(rootEl) {
    rootEl.innerHTML = '';
    rootEl.appendChild(renderNav());
    rootEl.appendChild(renderItemsSection());
    rootEl.appendChild(renderMonstersSection());
    rootEl.appendChild(renderAreasSection());
    if (Game.Data.elements) rootEl.appendChild(renderWeatherSection());
    rootEl.appendChild(renderTechsSection());
    rootEl.appendChild(renderRecipesSection());
    rootEl.appendChild(renderCursesSection());
    if (Game.Data.charms) rootEl.appendChild(renderCharmsSection());
    rootEl.appendChild(renderColosseumSection());
    if (Game.Data.eidolons) rootEl.appendChild(renderEidolonsSection());
  }

  return {
    // cross-references
    itemShopSources: itemShopSources,
    itemDropSources: itemDropSources,
    // v1.8 P4 (Task B, audit §6): the remaining Source/Used-for axes.
    itemForageSources: itemForageSources,
    itemWeatherForageSources: itemWeatherForageSources,
    itemQuestRewardSources: itemQuestRewardSources,
    itemQuestHandoutSources: itemQuestHandoutSources,
    itemRecipeOutputSources: itemRecipeOutputSources,
    itemExchangeSources: itemExchangeSources,
    itemRecipeInputTargets: itemRecipeInputTargets,
    itemQuestCollectTargets: itemQuestCollectTargets,
    monsterLocations: monsterLocations,
    areaLevelRange: areaLevelRange,
    techDetailText: techDetailText,
    // row builders
    buildItemRows: buildItemRows,
    buildMonsterRows: buildMonsterRows,
    buildAreaRows: buildAreaRows,
    buildTechChains: buildTechChains,
    buildRecipeRows: buildRecipeRows,
    // rendering
    renderItemsSection: renderItemsSection,
    renderMonstersSection: renderMonstersSection,
    renderAreasSection: renderAreasSection,
    renderWeatherSection: renderWeatherSection,
    renderTechsSection: renderTechsSection,
    renderRecipesSection: renderRecipesSection,
    renderColosseumSection: renderColosseumSection,
    renderEidolonsSection: renderEidolonsSection,
    relicEffectText: relicEffectText,
    render: render
  };
})();

window.Game = Game;
