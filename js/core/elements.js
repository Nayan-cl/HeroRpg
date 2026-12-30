// HeroRPG remake — weapon oils, weather and home elements (docs/SPEC-OILS-WEATHER.md). No DOM, no rng.

var Game = window.Game || {};

Game.Elements = (function () {

  function data() {
    return Game.Data.elements;
  }

  function areaElements(areaId) {
    var areas = data().areas;
    return Object.prototype.hasOwnProperty.call(areas, areaId) ? areas[areaId] : null;
  }

  // FNV-1a with a final mix, so that neighbouring periods don't give neighbouring results.
  function hash(text) {
    var h = 0x811c9dc5;
    for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  // c.weather = { period, left }: which weather it is and how many turns it still lasts.
  function clock(c) {
    return (c && c.weather) || { period: 0, left: BALANCE.WEATHER_TURNS_MIN };
  }

  // How long a weather lasts, from the same hash as the weather itself (docs/SPEC-HUNTING-TRIPS.md section 8).
  function periodLength(c, period) {
    var span = BALANCE.WEATHER_TURNS_MAX - BALANCE.WEATHER_TURNS_MIN + 1;
    return BALANCE.WEATHER_TURNS_MIN + hash('length|' + ((c && c.name) || '') + '|' + period) % span;
  }

  // ahead: periods from now.
  function weatherAt(c, areaId, ahead) {
    var row = areaElements(areaId);
    var id = 'calm';
    if (row) {
      var period = clock(c).period + (ahead || 0);
      var r = hash(areaId + '|' + ((c && c.name) || '') + '|' + period) / 4294967296;
      if (r >= 0.5) id = row.weathers[r < 0.75 ? 0 : 1];
    }
    var w = data().weathers[id];
    return {
      id: id,
      name: (row && row.names && row.names[id]) || w.name,
      up: w.up.slice(),
      down: w.down.slice(),
      essence: w.essence.slice()
    };
  }

  function changing(c) {
    return clock(c).left <= BALANCE.WEATHER_WARN_TURNS;
  }

  // One turn of a trip, or a camp.
  function tick(c) {
    var now = clock(c);
    c.weather = now.left > 1
      ? { period: now.period, left: now.left - 1 }
      : { period: now.period + 1, left: periodLength(c, now.period + 1) };
  }

  function envFor(c, areaId) {
    var row = areaElements(areaId);
    if (!row) return null;
    var weather = weatherAt(c, areaId);
    var mods = {};
    function add(grade, amount) {
      mods[grade] = (mods[grade] || 0) + amount;
    }
    weather.up.forEach(function (g) { add(g, BALANCE.WEATHER_EFFECT); });
    weather.down.forEach(function (g) { add(g, -BALANCE.WEATHER_EFFECT); });
    add(row.up, BALANCE.HOME_EFFECT);
    add(row.down, -BALANCE.HOME_EFFECT);
    Object.keys(mods).forEach(function (g) {
      var m = Math.max(-BALANCE.ENV_CAP, Math.min(BALANCE.ENV_CAP, mods[g]));
      m = Math.round(m * 1000) / 1000;
      if (m) mods[g] = m;
      else delete mods[g];
    });
    return { weather: weather.id, name: weather.name, home: { up: row.up, down: row.down }, mods: mods };
  }

  function modText(mods) {
    return Object.keys(mods || {})
      .filter(function (g) { return mods[g]; })
      .sort(function (a, b) { return Math.abs(mods[b]) - Math.abs(mods[a]) || mods[b] - mods[a]; })
      .map(function (g) {
        return g + ' ' + (mods[g] > 0 ? '+' : '−') + Math.round(Math.abs(mods[g]) * 100) + '%';
      })
      .join(', ');
  }

  // Factor on raw damage of an element. byHero: the hero's or the companion's damage.
  function envMult(battle, grade, byHero) {
    var m = (battle && battle.env && grade && battle.env.mods[grade]) || 0;
    if (!m) return 1;
    if (m > 0 && byHero && Game.Battle.isOverwhelmed(battle)) return 1;
    return 1 + m;
  }

  // The list the one encounter roll picks from: monsters of a strengthened element stand twice.
  function huntPool(c, area, ids) {
    var up = area ? weatherAt(c, area.id).up : [];
    if (!up.length) return ids;
    var pool = [];
    ids.forEach(function (id) {
      pool.push(id);
      var def = Game.Battle.getMonsterDef(id);
      if (def && up.indexOf(Game.Data.ownElement(def)) !== -1) pool.push(id);
    });
    return pool;
  }

  // ---------------- Oils ----------------

  function oilItem(oilId) {
    var item = Game.Inventory.getItem(oilId);
    return item && item.oil ? item : null;
  }

  function oilIds() {
    var ids = [];
    data().grades.forEach(function (g) {
      var id = 'oil_' + g.toLowerCase();
      ids.push(id + '_weak', id);
    });
    return ids;
  }

  function store(c) {
    if (!c.oils) c.oils = { open: {}, auto: [] };
    if (!c.oils.open) c.oils.open = {};
    if (!c.oils.auto) c.oils.auto = [];
    return c.oils;
  }

  function coatings(c, oilId) {
    var flasks = 0;
    for (var i = 0; i < c.inventory.length; i++) {
      if (c.inventory[i] === oilId) flasks += 1;
    }
    return (store(c).open[oilId] || 0) + BALANCE.OIL_COATINGS * flasks;
  }

  function oils(c) {
    var list = [];
    oilIds().forEach(function (id) {
      var item = oilItem(id);
      var left = item ? coatings(c, id) : 0;
      if (left > 0) list.push({ id: id, item: item, coatings: left, auto: store(c).auto.indexOf(id) !== -1 });
    });
    return list;
  }

  function resistance(monster, grade) {
    var res = monster.resistances && monster.resistances[grade];
    return typeof res === 'number' ? res : 0;
  }

  function coatMult(battle, item) {
    var el = item.oil.element;
    return (1 - item.oil.share * resistance(battle.monster, el)) * envMult(battle, el, true);
  }

  function coatEffect(battle, oilId) {
    var item = oilItem(oilId);
    if (!battle || !item) return 0;
    return Math.round((coatMult(battle, item) - 1) * 1000) / 1000;
  }

  function weaponMult(battle) {
    var item = battle && battle.coat ? oilItem(battle.coat) : null;
    return item ? coatMult(battle, item) : 1;
  }

  function no(message) {
    return { ok: false, message: message };
  }

  function oilsAllowed(battle) {
    if (!battle) return no('You are not in a fight.');
    if (battle.arena) return no('Oils are not allowed in the Colosseum.');
    if (battle.monster.boss) return no('No oil takes hold against so great a foe.');
    if (Game.Battle.isOverwhelmed(battle)) return no('Your hands shake too much to oil your weapon.');
    return { ok: true, message: '' };
  }

  function canCoat(battle, oilId) {
    var allowed = oilsAllowed(battle);
    if (!allowed.ok) return allowed;
    if (battle.phase !== 'active') return no('The fight is over.');
    var item = oilItem(oilId);
    var c = battle.player;
    if (!item || coatings(c, oilId) <= 0) return no('You have no such oil.');
    if (c.level < item.levelReq) return no(item.name + ' requires Level ' + item.levelReq + '.');
    if (battle.coat === oilId) return no('Your weapon is already coated with ' + item.name + '.');
    return { ok: true, message: '' };
  }

  function coat(battle, oilId) {
    var check = canCoat(battle, oilId);
    if (!check.ok) return check;
    var c = battle.player;
    var open = store(c).open;
    if (open[oilId] > 0) {
      open[oilId] -= 1;
    } else {
      Game.Inventory.removeFromInventory(c, oilId);
      open[oilId] = BALANCE.OIL_COATINGS - 1;
    }
    if (!open[oilId]) delete open[oilId];
    battle.coat = oilId;
    var message = 'You coat your weapon with ' + oilItem(oilId).name + '.';
    battle.log.push(message);
    if (Game.persist) Game.persist();
    return { ok: true, message: message };
  }

  function setAuto(c, oilId, on) {
    var auto = store(c).auto;
    var i = auto.indexOf(oilId);
    if (on && i === -1 && oilItem(oilId)) auto.push(oilId);
    if (!on && i !== -1) auto.splice(i, 1);
    if (Game.persist) Game.persist();
  }

  function autoCoat(battle) {
    if (!oilsAllowed(battle).ok) return;
    var c = battle.player;
    var best = null;
    var bestGain = 0;
    // element order, full before weak: the first of equals wins
    data().grades.forEach(function (g) {
      var id = 'oil_' + g.toLowerCase();
      [id, id + '_weak'].forEach(function (oilId) {
        if (store(c).auto.indexOf(oilId) === -1 || !canCoat(battle, oilId).ok) return;
        var gain = -oilItem(oilId).oil.share * resistance(battle.monster, g);
        if (gain > bestGain) {
          best = oilId;
          bestGain = gain;
        }
      });
    });
    if (best) coat(battle, best);
  }

  return {
    areaElements: areaElements,
    weatherAt: weatherAt,
    changing: changing,
    periodLength: periodLength,
    tick: tick,
    envFor: envFor,
    modText: modText,
    envMult: envMult,
    huntPool: huntPool,
    oils: oils,
    coatings: coatings,
    coatEffect: coatEffect,
    canCoat: canCoat,
    coat: coat,
    setAuto: setAuto,
    weaponMult: weaponMult,
    autoCoat: autoCoat,
    oilsAllowed: oilsAllowed
  };
})();

window.Game = Game;
