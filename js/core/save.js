// HeroRPG remake — save/load (localStorage, versioned, export/import string).

var Game = window.Game || {};

Game.Save = (function () {

  var STORAGE_KEY = 'herorpg_save';
  var CURRENT_VERSION = 22;

  // Ids removed from js/data — kept here so old saves are cleaned on load
  // (docs/SPEC-LEGACY-CONJURER-CLEANUP.md section 2.1). An explicit table, never a generic
  // "drop unknown ids" sweep, so a failed data load can never delete a player's real techs.
  var RETIRED_TECHS = ['tech_summon_elemental'];            // v1.9, SPEC-COMPANION-SYSTEM D4
  var RETIRED_ABILITIES = {                                 // classId -> { abilityId: classLevelCost refunded }
    conjurer: { conjurer_summon_elemental: 5 }              // v1.9, cost per js/data/classes.js @ v1.8
  };

  // Transient (never persisted): the player-facing notes from the most recent load/import.
  var lastLoadNotes = [];

  // docs/SPEC-UNREADABLE-SAVES.md: a save this build can't open is never silently replaced.
  var KEPT_PREFIX = 'herorpg_save_kept_';
  var KEPT_SLOTS = 10;                // U4
  var pendingProblem = null;          // U2: { kind, version, raw } about the MAIN save only (U9)
  var lastSaveProblem = null;         // U6
  var lastImportProblem = null;       // U11


  // Transient fields are never persisted: `battle` (Phase 3) holds a live reference to the
  // character plus per-fight state; reloading mid-battle simply abandons the battle. `arena` (the
  // Colosseum run) is the same.
  function persistableState(state) {
    var copy = {};
    for (var k in state) {
      if (!Object.prototype.hasOwnProperty.call(state, k)) continue;
      if (k === 'battle' || k === 'arena' || k === 'trip') continue;
      copy[k] = state[k];
    }
    var run = Game.Arena && Game.Arena.activeRun();
    if (run && copy.character === run.hero) copy.character = withoutRelicHp(copy.character);
    return copy;
  }

  // docs/SPEC-ENDGAME-LOOP.md §9.1 A4: a save made during a run stores HP as without Relics.
  // Works on a shallow copy; the live hero is not touched.
  function withoutRelicHp(c) {
    var copy = {};
    for (var k in c) {
      if (Object.prototype.hasOwnProperty.call(c, k)) copy[k] = c[k];
    }
    // recomputed, not subtracted: a curse takes its share after the bonus
    var flat = (Game.Classes ? Game.Classes.classBonus(c, 'hp_max_flat') : 0) - Game.Relics.relicBonus(c, 'hp_max_flat');
    copy.hitPointsMax = Game.Character.maxHitPoints(c, flat);
    copy.hitPoints = Math.min(c.hitPoints, copy.hitPointsMax);
    return copy;
  }

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function isInteger(v) {
    return typeof v === 'number' && isFinite(v) && Math.floor(v) === v;
  }

  // U5: cheap, because it runs before every write. A storage that can't be read is not "newer".
  function storedIsNewer() {
    var raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return false;
    }
    var m = raw && /^\s*\{\s*"version"\s*:\s*(\d+)\s*[,}]/.exec(raw);
    return !!m && Number(m[1]) > CURRENT_VERSION;
  }

  function save(state) {
    lastSaveProblem = null;
    if (pendingProblem) {
      // U3: set the unreadable text aside first; if that fails, write nothing.
      if (!keepUnreadable()) { lastSaveProblem = 'unkept'; return false; }
    } else if (storedIsNewer()) {
      lastSaveProblem = 'newer';
      return false;
    }
    var payload = { version: CURRENT_VERSION, state: persistableState(state) };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      console.error('HeroRPG: save failed', e);
      lastSaveProblem = 'storage';
      return false;
    }
  }

  // The one reader for stored, imported and kept text (U1). Returns
  // { state, notes, problem: null|'newer'|'damaged', version } and changes no module state (U9).
  function readText(raw) {
    var version = null;
    function fail(kind, e) {
      console.error('HeroRPG: save is ' + kind, e || '');
      return { state: null, notes: [], problem: kind, version: version };
    }
    try {
      var payload = JSON.parse(raw);
      if (!isPlainObject(payload) || !isInteger(payload.version)) return fail('damaged');
      version = payload.version;
      if (version > CURRENT_VERSION) return fail('newer');
      if (!isPlainObject(payload.state)) return fail('damaged');
      var c = payload.state.character;
      if (c !== null && c !== undefined && !isPlainObject(c)) return fail('damaged');
      var notes = [];
      var state = migrate(payload, notes);
      if (!state) return fail('damaged');
      return { state: state, notes: notes, problem: null, version: version };
    } catch (e) {
      return fail('damaged', e);
    }
  }

  // U2: never writes.
  function load() {
    lastLoadNotes = [];
    var raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      console.error('HeroRPG: load failed', e);
      return null;
    }
    pendingProblem = null;
    if (!raw) return null;
    var read = readText(raw);
    if (read.problem) {
      pendingProblem = { kind: read.problem, version: read.version, raw: raw };
      return null;
    }
    lastLoadNotes = read.notes;
    return read.state;
  }

  function getLoadProblem() {
    if (!pendingProblem) return null;
    return { kind: pendingProblem.kind, version: pendingProblem.version, raw: pendingProblem.raw };
  }

  // U8: the save parsed, but the game can't show the character it holds.
  function reportDamaged() {
    var raw = null;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      console.error('HeroRPG: load failed', e);
    }
    var version = null;
    try {
      var v = JSON.parse(raw).version;
      if (isInteger(v)) version = v;
    } catch (e) { /* version stays unknown */ }
    pendingProblem = { kind: 'damaged', version: version, raw: raw || '' };
    console.error('HeroRPG: the saved character could not be shown; treating the save as damaged.');
  }

  function keptKeys() {
    var keys = [];
    for (var i = 1; i <= KEPT_SLOTS; i++) keys.push(KEPT_PREFIX + i);
    return keys;
  }

  // Stored text of a kept slot, or null (empty slot, foreign key, or unreadable storage).
  function keptRaw(key) {
    if (keptKeys().indexOf(key) === -1) return null;
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      console.error('HeroRPG: reading a kept save failed', e);
      return null;
    }
  }

  // U4: copy, verify, and only then remove the original.
  function keepUnreadable() {
    try {
      var storage = window.localStorage;
      var raw = storage.getItem(STORAGE_KEY);
      if (raw !== null) {
        var keys = keptKeys();
        var same = null, free = null;
        for (var i = 0; i < keys.length; i++) {
          var held = storage.getItem(keys[i]);
          if (held === raw) { same = keys[i]; break; }
          if (held === null && !free) free = keys[i];
        }
        if (!same) {
          if (!free) return false;
          storage.setItem(free, raw);
          if (storage.getItem(free) !== raw) return false;
        }
        storage.removeItem(STORAGE_KEY);
      }
      pendingProblem = null;
      return true;
    } catch (e) {
      console.error('HeroRPG: could not set the old save aside', e);
      return false;
    }
  }

  function listKept() {
    var list = [];
    keptKeys().forEach(function (key) {
      var raw = keptRaw(key);
      if (raw === null) return;
      var info = { key: key, name: null, level: null, version: null };
      try {
        var payload = JSON.parse(raw);
        if (isInteger(payload.version)) info.version = payload.version;
        var c = payload.state.character;
        if (typeof c.name === 'string' && c.name) info.name = c.name;
        if (isInteger(c.level)) info.level = c.level;
      } catch (e) { /* junk text: listed with whatever could be read */ }
      list.push(info);
    });
    return list;
  }

  function readKept(key) {
    var raw = keptRaw(key);
    if (raw === null) return { state: null, notes: [], problem: 'damaged' };
    var read = readText(raw);
    return { state: read.state, notes: read.notes, problem: read.problem };
  }

  function deleteKept(key) {
    if (keptKeys().indexOf(key) === -1) return false;
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch (e) {
      console.error('HeroRPG: deleting a kept save failed', e);
      return false;
    }
  }

  // U10: the import string format, or the text itself when it can't be encoded.
  function encodeText(text) {
    try {
      return window.btoa(unescape(encodeURIComponent(text)));
    } catch (e) {
      return text;
    }
  }

  function keptText(key) {
    var raw = keptRaw(key);
    return raw === null ? '' : encodeText(raw);
  }

  function problemText() {
    return pendingProblem ? encodeText(pendingProblem.raw) : '';
  }

  // Retired-id sweep (SPEC-LEGACY-CONJURER-CLEANUP C1-C5). Runs on every load/import of every save
  // version. Idempotent: the refund only happens when the ability id is actually removed.
  // Returns the list of player-facing notes (one per affected class).
  function sanitizeRetired(state) {
    var notes = [];
    var c = state && state.character;
    if (!c) return notes;
    var i, n;
    // C1: c.techs
    if (c.techs && c.techs.length) {
      for (i = c.techs.length - 1; i >= 0; i--) {
        if (RETIRED_TECHS.indexOf(c.techs[i]) !== -1) c.techs.splice(i, 1);
      }
    }
    // C2: tech-bar slots become empty
    if (c.techSets && c.techSets.length) {
      for (i = 0; i < c.techSets.length; i++) {
        var set = c.techSets[i];
        if (!set || !set.length) continue;
        for (n = 0; n < set.length; n++) {
          if (RETIRED_TECHS.indexOf(set[n]) !== -1) set[n] = null;
        }
      }
    }
    // C3: retired class abilities + refund of the Class Levels spent on them
    if (c.classes) {
      for (var classId in RETIRED_ABILITIES) {
        if (!Object.prototype.hasOwnProperty.call(RETIRED_ABILITIES, classId)) continue;
        var entry = c.classes[classId];
        if (!entry || !entry.abilities || !entry.abilities.length) continue;
        var refunded = 0;
        for (var abilityId in RETIRED_ABILITIES[classId]) {
          if (!Object.prototype.hasOwnProperty.call(RETIRED_ABILITIES[classId], abilityId)) continue;
          var idx = entry.abilities.indexOf(abilityId);
          while (idx !== -1) {
            entry.abilities.splice(idx, 1);
            refunded += RETIRED_ABILITIES[classId][abilityId];
            idx = entry.abilities.indexOf(abilityId);
          }
        }
        if (refunded > 0) {
          entry.classLevelsSpent = Math.max(0, (entry.classLevelsSpent || 0) - refunded);
          notes.push('Summon Elemental has been retired from the Conjurer\'s teachings. The ' + refunded +
            ' Class Levels you spent on it have been returned — visit an Academy to learn a Pact.');
        }
      }
    }
    return notes;
  }

  // docs/SPEC-MELEE-CLASS-TECHS.md §2.3: a bought class ability grants every tech in its techIds
  // (js/core/classes.js buyAbility). When an ability gains a tech after purchase (the Legendary
  // weapon twins), a save that bought it earlier is missing that tech: add it to c.techs, unslotted.
  // Runs on every load like sanitizeRetired (no new field, so no version bump); idempotent.
  function grantAbilityTechs(state) {
    var notes = [];
    var c = state && state.character;
    if (!c || !c.classes || !Game.Data || !Game.Data.classes) return notes;
    if (!c.techs) c.techs = [];
    Game.Data.classes.forEach(function (classDef) {
      var entry = c.classes[classDef.id];
      if (!entry || !entry.abilities || !entry.abilities.length) return;
      (classDef.abilities || []).forEach(function (ability) {
        if (ability.kind !== 'tech' || !Array.isArray(ability.techIds)) return;
        if (entry.abilities.indexOf(ability.id) === -1) return;
        ability.techIds.forEach(function (techId) {
          if (c.techs.indexOf(techId) !== -1) return;
          c.techs.push(techId);
          var tech = (Game.Data.techs || []).filter(function (t) { return t.id === techId; })[0];
          notes.push('Your ' + classDef.name + ' ability ' + ability.name + ' now also teaches ' +
            (tech ? tech.name : techId) + '. Slot it in a technique set to use it.');
        });
      });
    });
    return notes;
  }

  // Whether a save shows that this boss was beaten: its kill in a quest or a curse, its Legendary class, or
  // something only it drops. Kills outside those were never written down.
  function hasBeaten(c, bossId) {
    function counted(entries) {
      return Object.keys(entries || {}).some(function (id) {
        var progress = entries[id] && entries[id].progress;
        return !!(progress && progress.kills && progress.kills[bossId] > 0);
      });
    }
    if (counted(c.quests) || counted(c.curses)) return true;
    var done = (Game.Data.quests || []).some(function (q) {
      var entry = c.quests && c.quests[q.id];
      return !!entry && entry.status === 'completed' && q.steps.some(function (s) {
        return s.kind === 'kill' && s.monsterId === bossId;
      });
    });
    var legend = (Game.Data.classes || []).some(function (k) {
      return !!(k.obtain && k.obtain.kind === 'boss_kill' && k.obtain.monsterId === bossId && c.classes && c.classes[k.id]);
    });
    if (done || legend) return true;
    var worn = Object.keys(c.equipment || {}).map(function (slot) { return c.equipment[slot]; });
    var owned = worn.concat(c.inventory || [], (c.vault && c.vault.items) || []);
    return owned.some(function (itemId) {
      return typeof itemId === 'string' && itemId.indexOf('quest_') !== 0 && droppedOnlyBy(itemId, bossId);
    });
  }

  function droppedOnlyBy(itemId, bossId) {
    var from = (Game.Data.monsters || []).filter(function (m) {
      return (m.drops || []).some(function (d) { return d.itemId === itemId; });
    });
    var elsewhere = (Game.Data.areas || []).some(function (a) {
      return (a.facilities || []).some(function (f) { return (f.stock || []).indexOf(itemId) !== -1; });
    }) || (Game.Data.recipes || []).some(function (r) { return r.output === itemId; }) ||
      (Game.Data.quests || []).some(function (q) {
        var reward = q.rewards || {};
        return [].concat(reward.items || [], reward.itemChoice || []).some(function (x) { return x === itemId || (x && x.itemId === itemId); });
      });
    return from.length === 1 && from[0].id === bossId && !elsewhere;
  }

  // { owned: { charmId: true }, worn: an owned id or null }
  function cleanCharms(old) {
    var out = { owned: {}, worn: null };
    if (!isPlainObject(old) || !isPlainObject(old.owned)) return out;
    (Game.Data.charms || []).forEach(function (charm) { if (old.owned[charm.id] === true) out.owned[charm.id] = true; });
    if (out.owned[old.worn]) out.worn = old.worn;
    return out;
  }

  // { signs: { areaId: 0..3 }, beasts: { areaId: true }, places: { areaId: [0..2] } }
  function cleanWilds(old) {
    var out = { signs: {}, beasts: {}, places: {} };
    if (!isPlainObject(old)) return out;
    function each(key, keep) {
      if (!isPlainObject(old[key])) return;
      Object.keys(old[key]).forEach(function (areaId) {
        var value = keep(old[key][areaId]);
        if (value !== null) out[key][areaId] = value;
      });
    }
    each('signs', function (n) { return n > 0 && Math.floor(n) === n ? Math.min(n, BALANCE.TRIP_LEGEND_SIGNS) : null; });
    each('beasts', function (v) { return v === true ? true : null; });
    each('places', function (list) {
      if (!Array.isArray(list)) return null;
      var found = list.filter(function (i, at) { return (i === 0 || i === 1 || i === 2) && list.indexOf(i) === at; });
      return found.length ? found : null;
    });
    return out;
  }

  // { monsters: { monsterId: { wins, champions, found: [itemId] } }, paid: { chapterId: true } }
  function cleanNotes(old) {
    var out = { monsters: {}, paid: {} };
    function count(n) { return n > 0 && Math.floor(n) === n ? n : 0; }
    if (isPlainObject(old.monsters)) {
      Object.keys(old.monsters).forEach(function (id) {
        var e = old.monsters[id];
        if (!isPlainObject(e)) return;
        var wins = count(e.wins);
        var found = (Array.isArray(e.found) ? e.found : []).filter(function (itemId, at, list) {
          return typeof itemId === 'string' && list.indexOf(itemId) === at;
        });
        out.monsters[id] = { wins: wins, champions: Math.min(count(e.champions), wins), found: found };
      });
    }
    if (isPlainObject(old.paid)) {
      Object.keys(old.paid).forEach(function (id) { if (old.paid[id] === true) out.paid[id] = true; });
    }
    return out;
  }

  // docs/SPEC-HUNTERS-NOTES.md section 6: the wins an older save proves. Per monster the highest count, never a sum.
  function provenNotes(c) {
    var out = { monsters: {}, paid: {} };
    function prove(id, wins) {
      if (!(wins > 0)) return;
      var e = out.monsters[id] || (out.monsters[id] = { wins: 0, champions: 0, found: [] });
      e.wins = Math.max(e.wins, Math.floor(wins));
    }
    // A quest or curse: its counters, and the whole count of each kill step once it is done.
    function proveQuest(def, progress, done) {
      var kills = (progress && progress.kills) || {};
      Object.keys(kills).forEach(function (id) { prove(id, kills[id]); });
      if (done && def) {
        def.steps.forEach(function (step) { if (step.kind === 'kill') prove(step.monsterId, step.count); });
      }
    }
    function byKey(list, key, value) {
      return (list || []).filter(function (x) { return x[key] === value; })[0];
    }
    var data = Game.Data || {};
    Object.keys(c.quests || {}).forEach(function (id) {
      var e = c.quests[id];
      if (e) proveQuest(byKey(data.quests, 'id', id), e.progress, e.status === 'completed');
    });
    Object.keys(c.curses || {}).forEach(function (itemId) {
      var e = c.curses[itemId];
      if (e) proveQuest(byKey(data.curses, 'itemId', itemId), e.progress, e.done === true);
    });
    (data.classes || []).forEach(function (classDef) {
      var from = classDef.obtain;
      if (classDef.legendary && from && from.kind === 'boss_kill' && c.classes && c.classes[classDef.id]) prove(from.monsterId, 1);
    });
    (data.legends || []).forEach(function (legend) {
      if (c.wilds && c.wilds.beasts && c.wilds.beasts[legend.areaId]) prove(legend.monsterId, 1);
    });
    return out;
  }

  // Upgrades a payload readText has already checked; appends player-facing notes to `notes`.
  function migrate(payload, notes) {
    var state = payload.state;
    var version = payload.version;

    // v1 -> v2: Phase 2 added inventory/equipment fields to the character. Existing v1 saves
    // are upgraded in place (no data lost) rather than rejected.
    if (version === 1) {
      if (state && state.character) {
        var c = state.character;
        if (!c.inventory) c.inventory = [];
        if (!c.equipment) {
          c.equipment = { weapon: null, offhand: null, head: null, body: null, legs: null, feet: null };
        }
        if (typeof c.weaponDamageBonus !== 'number') c.weaponDamageBonus = 0;
        if (c.equippedWeaponSkill === undefined) c.equippedWeaponSkill = null;
      }
      version = 2;
    }

    // v2 -> v3: Phase 3 added techniques (known list + 3 equipped sets of 8) and the Fury Meter.
    // Existing v2 saves are upgraded in place (no data lost).
    if (version === 2) {
      if (state && state.character) {
        var c3 = state.character;
        if (!Array.isArray(c3.techs)) c3.techs = [];
        if (!Array.isArray(c3.techSets) || c3.techSets.length !== 3) {
          c3.techSets = [
            [null, null, null, null, null, null, null, null],
            [null, null, null, null, null, null, null, null],
            [null, null, null, null, null, null, null, null]
          ];
        } else {
          // defensive: make sure each set has exactly 8 slots
          for (var si = 0; si < 3; si++) {
            var set = c3.techSets[si] || [];
            while (set.length < 8) set.push(null);
            c3.techSets[si] = set.slice(0, 8);
          }
        }
        if (typeof c3.fury !== 'number') c3.fury = 0;
      }
      version = 3;
    }

    // v3 -> v4: Phase 4 added world/town state — currentLocation, vault, shrineBuffs. Existing
    // v3 saves are upgraded in place (no data lost); new characters start in Eldor.
    if (version === 3) {
      if (state && state.character) {
        var c4 = state.character;
        if (typeof c4.currentLocation !== 'string') c4.currentLocation = 'eldor';
        if (!c4.vault || typeof c4.vault !== 'object') {
          c4.vault = { platinum: 0, gold: 0, items: [] };
        } else {
          if (typeof c4.vault.platinum !== 'number') c4.vault.platinum = 0;
          if (typeof c4.vault.gold !== 'number') c4.vault.gold = 0;
          if (!Array.isArray(c4.vault.items)) c4.vault.items = [];
        }
        if (!Array.isArray(c4.shrineBuffs)) c4.shrineBuffs = [];
      }
      version = 4;
    }

    // v4 -> v5: Phase 5 added the quest journal (DESIGN.md §7). Existing v4 saves are upgraded
    // in place (no data lost); the migration adds an empty quest map.
    if (version === 4) {
      if (state && state.character) {
        var c5 = state.character;
        if (!c5.quests || typeof c5.quests !== 'object' || Array.isArray(c5.quests)) {
          c5.quests = {};
        }
      }
      version = 5;
    }

    // v5 -> v6: Phase 6a added the class system (DESIGN.md §3). Existing v5 saves are upgraded
    // in place (no data lost); new characters (and pre-existing ones) start with no classes
    // obtained/active and the Legendary latch un-set.
    if (version === 5) {
      if (state && state.character) {
        var c6 = state.character;
        if (!c6.classes || typeof c6.classes !== 'object' || Array.isArray(c6.classes)) {
          c6.classes = {};
        }
        if (c6.primaryClass === undefined) c6.primaryClass = null;
        if (c6.secondaryClass === undefined) c6.secondaryClass = null;
        if (typeof c6.legendaryUnlocked !== 'boolean') c6.legendaryUnlocked = false;
      }
      version = 6;
    }

    // v6 -> v7: v1.1 revision (DESIGN.md §3) split classes into a two-tier structure and renamed
    // the OLD base-tier "Rogue" (id `rogue`, one of the archived level-30 first-choice trio) to
    // `thief`, since the id `rogue` is now REUSED for the NEW advanced-tier class of that name
    // (js/data/classes.js). Any v6 save with a `classes.rogue` entry belonged to the old
    // base-tier Rogue — re-key it to `thief` (classXp/classLevelsEarned/classLevelsSpent
    // preserved verbatim — no XP or Class Levels are lost), and update primaryClass/
    // secondaryClass (incl. an active slot) if either pointed at 'rogue'. The `abilities` list is
    // reset to empty: the OLD base-tier Rogue's ability ids (rogue_quickstep, etc.) don't exist
    // on the NEW `thief` class definition (which has an entirely different 3-ability roster), so
    // carrying them over would leave dangling ids that resolve to nothing; classLevelsSpent is
    // deliberately left untouched (not refunded) so no free respec windfall results — the player
    // simply re-buys `thief`'s actual abilities with those same already-spent Class Levels...
    // effectively: none are refunded, matching the archived deactivation-wipe spirit of "spent
    // levels are spent." warrior/magician entries are untouched (ids unchanged, now tier 1);
    // runeblade_of_kuraan is untouched here (tier 3 at the time of this v6->v7 step; later moved
    // to tier 4 in a v1.2 Phase 2 DATA-only change with no save-shape impact — js/data/classes.js).
    // New characters (and pre-existing ones with no `rogue` entry) are unaffected beyond the
    // version bump.
    if (version === 6) {
      if (state && state.character) {
        var c7 = state.character;
        if (c7.classes && typeof c7.classes === 'object' && !Array.isArray(c7.classes) &&
            Object.prototype.hasOwnProperty.call(c7.classes, 'rogue') &&
            !Object.prototype.hasOwnProperty.call(c7.classes, 'thief')) {
          var oldRogueEntry = c7.classes.rogue;
          c7.classes.thief = {
            classXp: oldRogueEntry.classXp || 0,
            classLevelsEarned: oldRogueEntry.classLevelsEarned || 0,
            classLevelsSpent: oldRogueEntry.classLevelsSpent || 0,
            abilities: [] // old ability ids don't exist on the new `thief` roster — see comment above
          };
          delete c7.classes.rogue;
        }
        if (c7.primaryClass === 'rogue') c7.primaryClass = 'thief';
        if (c7.secondaryClass === 'rogue') c7.secondaryClass = 'thief';
      }
      version = 7;
    }

    // v7 -> v8: Feature B (user-directed) added persistent status conditions — c.afflictions,
    // entries { id: 'haunting' } (js/core/character.js create()/addAffliction). Existing v7 saves
    // are upgraded in place (no data lost); a pre-existing character simply starts un-Haunted.
    if (version === 7) {
      if (state && state.character) {
        var c8 = state.character;
        if (!Array.isArray(c8.afflictions)) c8.afflictions = [];
      }
      version = 8;
    }

    // v8 -> v9: v1.2 Phase 1 (Dual Wield) introduces `c.equipment.offhand`. NOTE: this field was
    // actually already present in every save shape going all the way back to the v1->v2 step
    // above (added early, ahead of Dual Wield, for the Shields-skill offhand slot) — so in
    // practice this step is a defensive no-op for any save that already went through v1->v2.
    // Kept anyway per SPEC-V1.2.md's save-version plan (one coordinated v8->v9 bump for the whole
    // of v1.2) and as a safety net for any hand-built/partial save object missing the field.
    if (version === 8) {
      if (state && state.character) {
        var c9 = state.character;
        if (!c9.equipment || typeof c9.equipment !== 'object') {
          c9.equipment = { weapon: null, offhand: null, head: null, body: null, legs: null, feet: null };
        } else if (c9.equipment.offhand === undefined) {
          c9.equipment.offhand = null;
        }
      }
      version = 9;
    }

    // v9 -> v10: v1.4 P2 (G1) added Advantage Points, character.ap (js/core/character.js create();
    // docs/SPEC-V1.4-GAMEPLAY.md §3). Existing v9 saves are upgraded in place (no data lost); a
    // pre-existing character simply starts with 0 AP, same as a fresh one.
    if (version === 9) {
      if (state && state.character) {
        var c10 = state.character;
        if (typeof c10.ap !== 'number') c10.ap = 0;
      }
      version = 10;
    }

    // v10 -> v11: v1.9 added the companion system, character.companion (js/core/character.js
    // create(); docs/SPEC-COMPANION-SYSTEM.md §2.1/§4). Existing v10 saves are upgraded in place
    // (no data lost); a pre-existing character simply starts with no companion bound, same as a
    // fresh one.
    if (version === 10) {
      if (state && state.character && typeof state.character.companion === 'undefined') {
        state.character.companion = null;
      }
      version = 11;
    }

    // v11 -> v12: v1.11 "Hero Tree" (docs/SPEC-CLASS-LINEAGE.md section 2.4) replaced the
    // Primary/Secondary slots with c.lineage = { tier1, tier2, tier3 } + c.legendaryClass.
    // M1: each tier 1/2/3 is filled by the obtained class of that tier. M2: if several of one tier
    // are obtained (debug helpers only), prefer the one in Primary, then Secondary, then highest
    // classLevelsEarned, then js/data/classes.js order; the others stay in c.classes but are never
    // active. M3: legendaryClass = Primary if legendary, else Secondary if legendary, else the
    // first obtained Legendary in data order, else null. M4: primaryClass/secondaryClass deleted;
    // no c.classes entry is touched (nothing lost or refunded). M5: old-convergence combos migrate
    // as-is. M6: a once-deactivated class is a zeroed entry and simply re-enters at Class Level 1.
    if (version === 11) {
      if (state && state.character) {
        var c12 = state.character;
        var classes12 = (c12.classes && typeof c12.classes === 'object') ? c12.classes : {};
        var defs12 = (Game.Data && Game.Data.classes) || [];
        var tierOf = {}, legendary12 = {}, order12 = [];
        for (var d = 0; d < defs12.length; d++) {
          tierOf[defs12[d].id] = defs12[d].tier;
          if (defs12[d].legendary) legendary12[defs12[d].id] = true;
          order12.push(defs12[d].id);
        }
        var prim = c12.primaryClass || null, sec = c12.secondaryClass || null;
        var lin = { tier1: null, tier2: null, tier3: null };
        [1, 2, 3].forEach(function (t) {
          var cands = order12.filter(function (id) {
            return tierOf[id] === t && Object.prototype.hasOwnProperty.call(classes12, id);
          });
          if (!cands.length) return;
          var best = null;
          if (cands.indexOf(prim) !== -1) best = prim;
          else if (cands.indexOf(sec) !== -1) best = sec;
          else {
            best = cands[0];
            for (var k = 1; k < cands.length; k++) {
              var a = (classes12[cands[k]] || {}).classLevelsEarned || 0;
              var b = (classes12[best] || {}).classLevelsEarned || 0;
              if (a > b) best = cands[k]; // strict: ties keep the earlier data-order class
            }
          }
          lin['tier' + t] = best;
        });
        var leg = null;
        if (prim && legendary12[prim] && Object.prototype.hasOwnProperty.call(classes12, prim)) leg = prim;
        else if (sec && legendary12[sec] && Object.prototype.hasOwnProperty.call(classes12, sec)) leg = sec;
        else {
          for (var o = 0; o < order12.length; o++) {
            if (legendary12[order12[o]] && Object.prototype.hasOwnProperty.call(classes12, order12[o])) { leg = order12[o]; break; }
          }
        }
        c12.lineage = lin;
        c12.legendaryClass = leg;
        delete c12.primaryClass;
        delete c12.secondaryClass;
      }
      version = 12;
    }

    // v12 -> v13: the Colosseum and Relics (docs/SPEC-ENDGAME-LOOP.md §9.1). Only adds what is
    // missing; an existing character starts with nothing earned, same as a fresh one.
    if (version === 12) {
      if (state && state.character) {
        var c13 = state.character;
        if (typeof c13.honor !== 'number') c13.honor = 0;
        if (typeof c13.relicShards !== 'number') c13.relicShards = 0;
        if (!c13.relics) c13.relics = { owned: {}, slots: [null, null] };
        if (typeof c13.ascensionHigh !== 'number') c13.ascensionHigh = 0;
      }
      version = 13;
    }

    if (version === 13) {
      // docs/SPEC-TUTORIAL.md T4: existing heroes get no tips unless they ask.
      if (state && state.character && (!state.character.tutorial || typeof state.character.tutorial !== 'object')) {
        state.character.tutorial = { status: 'off', seen: {} };
      }
      version = 14;
    }

    // v14 -> v15: Bounties and the Codex (docs/SPEC-ENDGAME-LOOP.md §9.2). Only adds what is missing.
    if (version === 14) {
      if (state && state.character) {
        var c15 = state.character;
        if (!c15.bounties) c15.bounties = { active: [], done: 0, canSwap: true };
        if (!c15.arenaRecord) c15.arenaRecord = { clears: 0, trials: {}, double: 0 };
        if (!c15.codex) c15.codex = [];
      }
      version = 15;
    }

    // v15 -> v16: Eidolons (docs/SPEC-EIDOLONS.md section 2). Only adds what is missing.
    if (version === 15) {
      if (state && state.character && !state.character.eidolons) {
        state.character.eidolons = { signs: {}, owned: {}, bound: [], walking: null, hauntWins: 0 };
      }
      version = 16;
    }

    // v16 -> v17: weapon oils and weather (docs/SPEC-OILS-WEATHER.md section 2). Only adds what is missing.
    if (version === 16) {
      if (state && state.character) {
        var c17 = state.character;
        if (!c17.oils) c17.oils = { open: {}, auto: [] };
        if (typeof c17.weatherTurn !== 'number') c17.weatherTurn = 0;
      }
      version = 17;
    }

    // v17 -> v18: cursed item quests (docs/SPEC-CURSED-QUESTS.md section 5). A cursed item already worn
    // starts its quest, and its downside applies at once.
    if (version === 17) {
      if (state && state.character) {
        var c18 = state.character;
        if (!isPlainObject(c18.curses)) c18.curses = {};
        if (Game.Curses) {
          var started = 0;
          for (var slot in c18.equipment) {
            if (c18.equipment[slot] && Game.Curses.begin(c18, c18.equipment[slot])) started += 1;
          }
          if (started) Game.Character.recalcDerived(c18); // lowers the maximum and clamps current HP
        }
      }
      version = 18;
    }

    // v18 -> v19: hunting trips (docs/SPEC-HUNTING-TRIPS.md section 11). The weather stays as it is.
    if (version === 18) {
      if (state && state.character) {
        var c19 = state.character;
        if (!isPlainObject(c19.weather)) {
          var turn = c19.weatherTurn || 0;
          c19.weather = { period: Math.floor(turn / 8), left: 8 - turn % 8 }; // a weather lasted 8 turns
        }
        delete c19.weatherTurn;
        if (isPlainObject(c19.skills)) {
          BALANCE.TRAVEL_SKILLS.forEach(function (name) {
            if (!c19.skills[name]) c19.skills[name] = { level: 0, xp: 0 };
          });
        }
        if (!isPlainObject(c19.lairs)) {
          c19.lairs = {};
          (Game.Data.areas || []).forEach(function (a) {
            if (a.lair && hasBeaten(c19, a.lair.monsterId)) c19.lairs[a.id] = BALANCE.TRIP_LAIR_CLUES;
          });
        }
      }
      version = 19;
    }

    // v19 -> v20: legendary beasts and places (docs/SPEC-TRIP-EXPANSION.md section 9). Adds `wilds` empty and
    // keeps only what is well formed of one that is there.
    if (version === 19) {
      if (state && state.character) state.character.wilds = cleanWilds(state.character.wilds);
      version = 20;
    }

    // v20 -> v21: Hunter's Notes (docs/SPEC-HUNTERS-NOTES.md section 6). Keeps what is well formed of notes that are
    // there; otherwise fills in what the save proves.
    if (version === 20) {
      if (state && state.character) {
        var hunter = state.character;
        hunter.notes = isPlainObject(hunter.notes) ? cleanNotes(hunter.notes) : provenNotes(hunter);
      }
      version = 21;
    }

    // v21 -> v22: Charms (docs/SPEC-CHARMS.md). Adds `charms` empty; the goals the hero has already reached are
    // paid at the first screen (js/ui/screen-charms.js).
    if (version === 21) {
      if (state && state.character) state.character.charms = cleanCharms(state.character.charms);
      version = 22;
    }

    Array.prototype.push.apply(notes, sanitizeRetired(state).concat(grantAbilityTechs(state)));

    if (version === CURRENT_VERSION) return state;
    return null;
  }


  // U7: an explicit delete of the current save. Kept saves are never touched.
  function wipe() {
    pendingProblem = null;
    lastSaveProblem = null;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('HeroRPG: wipe failed', e);
    }
  }

  function exportString(state) {
    var payload = { version: CURRENT_VERSION, state: persistableState(state) };
    var json = JSON.stringify(payload);
    return window.btoa(unescape(encodeURIComponent(json)));
  }

  function importString(b64) {
    lastLoadNotes = [];
    lastImportProblem = null;
    var json;
    try {
      json = decodeURIComponent(escape(window.atob(b64.trim())));
    } catch (e) {
      console.error('HeroRPG: import decode failed', e);
      lastImportProblem = 'damaged';
      return null;
    }
    var read = readText(json);
    lastImportProblem = read.problem;
    lastLoadNotes = read.notes;
    return read.state;
  }

  return {
    save: save,
    load: load,
    wipe: wipe,
    exportString: exportString,
    importString: importString,
    getLastLoadNotes: function () { return lastLoadNotes.slice(); },
    getLoadProblem: getLoadProblem,
    reportDamaged: reportDamaged,
    keepUnreadable: keepUnreadable,
    getLastSaveProblem: function () { return lastSaveProblem; },
    getLastImportProblem: function () { return lastImportProblem; },
    listKept: listKept,
    readKept: readKept,
    deleteKept: deleteKept,
    keptText: keptText,
    problemText: problemText
  };
})();

window.Game = Game;
