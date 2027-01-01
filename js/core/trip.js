// HeroRPG remake — hunting trips (docs/SPEC-HUNTING-TRIPS.md). No DOM and no clock: js/ui/trip.js says how much
// time went by. The trip lives in Game.state.trip and is never saved.
//
// Game.state.trip = {
//   hero, areaId, stance, phase: 'walk' | 'choice' | 'fight', progress: 0..1, paused,
//   turns, danger, bait, pouch,          // bait and pouch: uses left of the one that is laid out
//   brew, slip,                          // turns: danger stays level; until a fight can be slipped past again
//   track: null | { monsterId, signs, affix? }, // 3 signs: the beast is next; affix: seen at the first sign
//   trackDue: null | turns since a beaten beast (the next first sign comes by TRIP_NEXT_TRACK),
//   trail: null | { monsterId, signs, name }, // a quest's monster; 2 signs: its hunting spot; name: the quest
//   marked: null | { monsterId, left },  // Marked Bait that works
//   sinceTrail, roadPassed: { eventId: true }, // road events the hero walked on from
//   thief: null | { stolen },            // the thief who got away with gold
//   hideout: null | { step, stolen },    // after them: 0 looking for their sign, 1 the thief, 2 walking, 3 the leader
//   merchantMet, foundPending,           // the merchant came; their rumour showed the way to the Lair
//   sold: { itemId: count },             // finds sold to them
//   sinceEvent, sinceClue, sinceTouch, lairWalk: null | turns left, rested, candleUsed,
//   bonus,                               // rewards the trip starts with: trophies and known ground
//   legendMet, placeMet,                 // a legend's sign or track, and a new place, came on this trip
//   placeDue,                            // the merchant's rumour: a place is found after the goodbye
//   waiting: null | { kind, ... },       // the fight or choice that waits; `kind` lists are in ask()
//   battle,                              // the battle of this trip that is going on
//   log: newest first, finds: { itemId: count }, gold }

var Game = window.Game || {};

Game.Trip = (function () {

  var STANCES = ['stalk', 'balanced', 'gather', 'sneak'];
  var LOG_LENGTH = 30;

  function rng() {
    return Game.Battle._rng();
  }

  function gift(c, effect) {
    return Game.Eidolons ? Game.Eidolons.gift(c, effect) : 0;
  }

  function monsterDef(id) {
    return Game.Battle.getMonsterDef(id);
  }

  function goldOf(c) {
    return Game.Character.goldTotalAsGold(c);
  }

  function area(t) {
    return Game.World.getArea(t.areaId);
  }

  function skillShare(c, stance) {
    var skill = BALANCE.TRIP_STANCES[stance].skill;
    var level = (skill && c.skills[skill] && c.skills[skill].level) || 0;
    return skill ? Math.min(1, level / BALANCE.TRIP_SKILL_FULL_LEVEL[skill]) : 0;
  }

  // Whether the hero's skill has opened this (docs/SPEC-TRIP-EXPANSION.md section 5).
  function unlocked(c, key) {
    var u = BALANCE.TRIP_UNLOCKS[key];
    return ((c.skills[u.skill] && c.skills[u.skill].level) || 0) >= u.level;
  }

  // What a find may bring through Herb Lore.
  function findOptions(c, here) {
    return {
      herb: unlocked(c, 'rareHerbs') ? herbFor(here.minLevel) : null,
      best: unlocked(c, 'bestFind')
    };
  }

  function herbFor(level) {
    var herbs = BALANCE.TRIP_HERBS;
    return (herbs.filter(function (h) { return level <= h.upTo; })[0] || herbs[herbs.length - 1]).itemId;
  }

  // The gold of an average fight of the area.
  function fightGold(here) {
    var pool = Game.World.nonBossPool(here).map(monsterDef);
    return pool.reduce(function (sum, m) { return sum + (m.goldMin + m.goldMax) / 2; }, 0) / pool.length;
  }

  function say(t, text) {
    t.log.unshift(text);
    if (t.log.length > LOG_LENGTH) t.log.length = LOG_LENGTH;
  }

  // ---------------- The running trip ----------------

  // The trip, or null. Settles a fight that has ended, and drops a trip that no longer fits the hero.
  function get() {
    var t = Game.state.trip;
    if (!t) return null;
    var c = Game.state.character;
    if (t.hero !== c || c.currentLocation !== t.areaId) return drop();
    if (t.phase === 'fight' && Game.state.battle !== t.battle) {
      var phase = t.battle.phase;
      // Escaping ends the trip like losing does (docs/SPEC-HUNTING-TRIPS.md section 2). A foe that runs off by itself does not.
      if (phase === 'fled' && Game.Elements) Game.Elements.tick(c); // the fight was a turn all the same
      if (phase === 'lost' || phase === 'fled') return drop();
      if (phase !== 'won' && t.battle.trip.kind === 'beast') say(t, 'The beast is gone, and so are its tracks.');
      if (phase !== 'won' && t.battle.trip.kind === 'legend') say(t, t.battle.monster.name + ' is gone.');
      if (phase !== 'won' && ['hideout', 'leader'].indexOf(t.battle.trip.kind) !== -1) {
        t.hideout = null;
        t.thief = null;
        say(t, 'The thief slips away, and your gold with them.');
      }
      t.battle = null;
      walkOn(t);
    }
    return t;
  }

  function drop() {
    Game.state.trip = null;
    return null;
  }

  function start(options) {
    var c = Game.state.character;
    var here = Game.World.currentArea();
    if (!c || Game.state.battle || !here || here.type !== 'hunting') {
      return { ok: false, message: 'There is nothing to hunt here.' };
    }
    if (get()) return { ok: false, message: 'You are already out hunting.' };
    var toLair = !!(options && options.lair);
    if (toLair && !lairOpen(c, here)) return { ok: false, message: 'You do not know the way to the Lair.' };
    var stance = (options && options.stance) || 'balanced';
    var t = Game.state.trip = {
      hero: c, areaId: here.id, stance: BALANCE.TRIP_STANCES[stance] ? stance : 'balanced',
      phase: 'walk', progress: 0, paused: false,
      turns: 0, danger: 0, bait: 0, pouch: 0, brew: 0, slip: 0,
      track: null, trackDue: null, trail: null, marked: null,
      thief: null, hideout: null, merchantMet: false, foundPending: false, sold: {},
      sinceTrail: 0, roadPassed: {},
      sinceEvent: 0, sinceClue: 0, sinceTouch: 0,
      bonus: startBonus(c, here.id), legendMet: false, placeMet: false, placeDue: false,
      lairWalk: null, rested: false, candleUsed: false,
      waiting: null, battle: null,
      log: [], finds: {}, gold: 0
    };
    say(t, 'You set out.');
    if (toLair) headForLair();
    return { ok: true, message: 'You set out.' };
  }

  // A foe that has seen the hero is there to be fought; walking away would be a free escape. Returns why not, or ''.
  function held() {
    var t = get();
    return t && t.waiting && t.waiting.kind === 'fight' ? t.waiting.title + ' stands in your way.' : '';
  }

  // Going back, camping or travelling. What was found stays with the hero.
  function stop() {
    var t = get();
    if (!t || Game.state.battle) return { ok: false, message: 'You are not out hunting.' };
    if (held()) return { ok: false, message: held() };
    drop();
    return { ok: true, message: 'You go back.', trip: t };
  }

  function setStance(id) {
    var t = get();
    if (t && STANCES.indexOf(id) !== -1) t.stance = id; // the bar keeps its share
  }

  function setPaused(on) {
    var t = get();
    if (t) t.paused = !!on;
  }

  function headForLair() {
    var t = get();
    if (!t || t.phase !== 'walk' || t.lairWalk !== null || !lairOpen(t.hero, area(t))) return false;
    t.lairWalk = BALANCE.TRIP_LAIR_WALK;
    say(t, 'You head for ' + area(t).lair.name + '.');
    return true;
  }

  function turnMs(t) {
    return BALANCE.TRIP_STANCES[t.stance].seconds * 1000;
  }

  // Trophies and known ground come on top of the cap.
  function reward(t) {
    return Math.min(BALANCE.TRIP_REWARD_CAP, t.turns * BALANCE.TRIP_REWARD_PER_TURN) + t.bonus;
  }

  // Share of the ordinary turns that brings a fight, for this stance.
  function fightChance(c, here, stance) {
    var s = BALANCE.TRIP_STANCES[stance];
    var shift = s.fight + s.skillFight * BALANCE.TRIP_SKILL_FIGHT * skillShare(c, stance);
    return Math.max(BALANCE.TRIP_FIGHT_MIN, Math.min(BALANCE.TRIP_FIGHT_MAX, here.fightChance + shift));
  }

  // ---------------- Time ----------------

  // Lets `ms` pass. Stops at the first fight or choice, so time away never plays further than that.
  // Returns what each turn brought: { kind: 'find' | 'quiet' | 'ask', message }.
  function advance(ms) {
    var events = [];
    var t = get();
    while (t && !t.paused && !Game.state.battle && t.phase === 'walk' && ms > 0) {
      var left = (1 - t.progress) * turnMs(t);
      if (ms < left) {
        t.progress += ms / turnMs(t);
        break;
      }
      ms -= left;
      t.progress = 0;
      events.push(turn(t));
      t = get();
    }
    return events;
  }

  // The bar starts to fill again. The turn is over only now, so a fight happens in the weather that was shown.
  function walkOn(t) {
    dropTrail(t);
    t.phase = 'walk';
    t.waiting = null;
    t.progress = 0;
    if (Game.Elements) {
      var before = Game.Elements.weatherAt(t.hero, t.areaId);
      Game.Elements.tick(t.hero);
      var now = Game.Elements.weatherAt(t.hero, t.areaId);
      if (now.id !== before.id) say(t, 'The weather changes: ' + now.name + '.');
    }
    if (Game.persist) Game.persist();
  }

  function ask(t, waiting) {
    t.phase = 'choice';
    t.waiting = waiting;
    if (Game.persist) Game.persist();
    return { kind: 'ask', message: waiting.title };
  }

  // A message the player has to see: it waits like a choice, so it stays until it is read and the popup and the
  // notification call for it. The log keeps the text too. docs/SPEC-HUNTING-TRIPS.md section 12.
  function news(t, title, text, note) {
    say(t, text);
    if (note) say(t, note);
    return ask(t, { kind: 'news', title: title, text: text, note: note || '' });
  }

  function quiet(t, text) {
    say(t, text);
    walkOn(t);
    return { kind: 'quiet', message: text };
  }

  function recover(t) {
    var c = t.hero;
    var share = BALANCE.TRIP_RECOVER;
    var hp = Math.round(c.hitPointsMax * share);
    if (Game.Character.hasAffliction(c, 'haunting')) hp = Math.round(hp * BALANCE.HAUNTING_HEAL_MULT);
    c.hitPoints = Math.min(c.hitPointsMax, c.hitPoints + hp);
    c.energy = Math.min(c.energyMax, c.energy + Math.round(c.energyMax * share));
  }

  function train(t) {
    var s = BALANCE.TRIP_STANCES[t.stance];
    if (!s.skill) return;
    var amount = Math.max(1, Math.round(area(t).minLevel * s.xpPerAreaLevel));
    var was = t.hero.skills[s.skill] && t.hero.skills[s.skill].level;
    if (Game.Character.addSkillXp(t.hero, s.skill, amount) > 0) {
      var now = t.hero.skills[s.skill].level;
      var news = Object.keys(BALANCE.TRIP_UNLOCKS).filter(function (key) {
        var u = BALANCE.TRIP_UNLOCKS[key];
        return u.skill === s.skill && u.level > was && u.level <= now;
      }).map(function (key) { return ' New: ' + Game.Data.tripUnlocks[key]; });
      say(t, 'Your ' + s.skill + ' is now level ' + now + '.' + news.join(''));
    }
  }

  // ---------------- One turn ----------------

  function turn(t) {
    var c = t.hero;
    var here = area(t);
    t.turns += 1;
    t.sinceEvent += 1;
    if (t.brew > 0) t.brew -= 1;
    else t.danger = Math.min(BALANCE.TRIP_DANGER_CAP, t.danger + BALANCE.TRIP_DANGER_PER_TURN * BALANCE.TRIP_STANCES[t.stance].danger);
    if (t.slip > 0) t.slip -= 1;
    recover(t);
    train(t);
    dropTrail(t);
    // Nothing comes between the thief and their leader.
    if (t.hideout && t.hideout.step > 0) return hideoutTurn(t);

    if (t.lairWalk !== null) {
      t.lairWalk -= 1;
      if (t.lairWalk <= 0) return askLair(t, here);
    }

    // Quest places and Lair clues that are overdue come first.
    var touch = openTouch(c, here.id);
    var clue = clueOpen(c, here);
    t.sinceTouch = touch ? t.sinceTouch + 1 : 0;
    t.sinceClue = clue ? t.sinceClue + 1 : 0;
    // While the hero is after a thief, tracks and trails stay as they are.
    var after = !!t.hideout;
    var want = t.trail || after ? null : wantedStep(c, here.id);
    var road = roadFor(t, here);
    t.sinceTrail = want ? t.sinceTrail + 1 : 0;
    var legend = legendOpen(t, here);
    var place = !t.placeMet && placesLeft(c, here.id).length > 0;
    if (touch && t.sinceTouch >= BALANCE.TRIP_TOUCH_BY_TURN) return askTouch(t, touch);
    if (clue && t.sinceClue >= BALANCE.TRIP_CLUE_BY_TURN) return findClue(t, here);
    if (want && t.sinceTrail >= BALANCE.TRIP_TRAIL_BY_TURN) return askTrail(t, want);
    if (road && t.turns >= BALANCE.TRIP_ROAD_BY_TURN && !Game.Quests.isFull(c)) return askRoad(t, road);
    if (legend && t.turns >= (legend === 'track' ? BALANCE.TRIP_LEGEND_TRACK_BY : BALANCE.TRIP_LEGEND_BY_TURN)) {
      return meetLegend(t, here, legend);
    }
    if (place && t.turns >= BALANCE.TRIP_PLACE_BY_TURN) return findPlace(t, here);
    if (t.trackDue !== null && !t.track && !after) {
      t.trackDue += 1;
      if (t.trackDue >= BALANCE.TRIP_NEXT_TRACK && beastId(here)) return askTrack(t, here);
    }

    var soon = BALANCE.TRIP_SIGN_CHANCE + (t.stance === 'stalk' ? BALANCE.TRIP_SKILL_SIGN * skillShare(c, 'stalk') : 0);
    if (after && rng() < BALANCE.TRIP_SIGN_CHANCE) {
      t.hideout.step = 1;
      return quiet(t, 'You find the thief’s tracks.');
    }
    if (t.track && !after) {
      if (t.track.signs >= BALANCE.TRIP_TRACK_SIGNS) return askFight(t, beastOf(t));
      if (rng() < soon) return sign(t);
    }
    if (t.trail && !after && t.trail.signs < BALANCE.TRIP_TRAIL_SIGNS && rng() < soon) return trailSign(t);

    if (t.sinceEvent > BALANCE.TRIP_EVENT_GAP && rng() < BALANCE.TRIP_EVENT_CHANCE + BALANCE.TRIP_STANCES[t.stance].events) {
      t.sinceEvent = 0;
      var special = specialEvent(t, here, touch, clue, want, road, legend, place);
      if (special) return special;
    }

    if (t.marked) return markedFight(t);
    var fight = fightChance(c, here, t.stance);
    if (t.bait > 0) {
      t.bait -= 1;
      fight = 1;
    }
    var pool = Game.World.encounterPool(c, here);
    if (pool.length && rng() < fight) return meet(t, pool);
    return find(t);
  }

  // The thief, a turn of walking, then the leader (docs/SPEC-TRIP-EXPANSION.md section 7).
  function hideoutTurn(t) {
    var step = t.hideout.step;
    if (step === 2) {
      t.hideout.step = 3;
      return quiet(t, 'You follow the way deeper into the hideout.');
    }
    return askFight(t, step === 1
      ? { fight: 'hideout', monsterId: BALANCE.TRIP_THIEF_ID }
      : { fight: 'leader', monsterId: BALANCE.TRIP_LEADER_ID });
  }

  function specialEvent(t, here, touch, clue, want, road, legend, place) {
    var c = t.hero;
    var W = BALANCE.TRIP_EVENT_WEIGHTS;
    var grown = c.level >= BALANCE.TRIP_EVENTS_MIN_LEVEL;
    var kinds = [];
    if (grown && !t.track && !t.hideout && beastId(here)) kinds.push(['track', W.track]);
    if (grown && !t.hideout && (t.thief || goldOf(c) > 0)) kinds.push(['thief', W.thief]);
    if (grown && !t.merchantMet) kinds.push(['merchant', W.merchant]);
    if (touch) kinds.push(['touch', W.touch]);
    if (clue) kinds.push(['clue', W.clue]);
    if (want) kinds.push(['trail', W.trail]);
    if (road) kinds.push(['road', W.road]);
    if (legend) kinds.push(['legend', W.legend]);
    if (place) kinds.push(['place', W.place]);
    var total = kinds.reduce(function (sum, k) { return sum + k[1]; }, 0);
    if (!total) return null;
    var r = rng() * total;
    var kind = kinds[kinds.length - 1][0];
    for (var i = 0; i < kinds.length; i++) {
      if (r < kinds[i][1]) { kind = kinds[i][0]; break; }
      r -= kinds[i][1];
    }
    if (kind === 'track') return askTrack(t, here);
    if (kind === 'merchant') return askMerchant(t, here);
    if (kind === 'touch') return askTouch(t, touch);
    if (kind === 'clue') return findClue(t, here);
    if (kind === 'trail') return askTrail(t, want);
    if (kind === 'road') return askRoad(t, road);
    if (kind === 'legend') return meetLegend(t, here, legend);
    if (kind === 'place') return findPlace(t, here);
    return thief(t);
  }

  // ---------------- Fights ----------------

  // Prey and Champion are drawn now; the fight starts when the hero gets to it (engage).
  function meet(t, pool) {
    // At the hunting spot of a trail (docs/SPEC-TRIP-EXPANSION.md section 1).
    if (t.trail && t.trail.signs >= BALANCE.TRIP_TRAIL_SIGNS && rng() < BALANCE.TRIP_TRAIL_SHARE) {
      return met(t, t.trail.monsterId);
    }
    var offered = gift(t.hero, 'huntChoice'); // Scout Swift: the hero picks from that many different monsters
    if (!offered) return met(t, pool[Math.floor(rng() * pool.length)]);
    var choice = pool.filter(function (id, i) { return pool.indexOf(id) === i; });
    if (offered < choice.length) {
      var rest = pool.slice();
      choice = [];
      while (choice.length < offered) {
        var drawn = rest[Math.floor(rng() * rest.length)];
        choice.push(drawn);
        rest = rest.filter(function (id) { return id !== drawn; });
      }
    }
    if (choice.length === 1) return met(t, choice[0]);
    return ask(t, { kind: 'prey', title: 'You find more than one trail', choice: choice });
  }

  function met(t, monsterId) {
    var c = t.hero;
    // docs/SPEC-FIRST-LEVELS.md section 2.3: newcomers never get the Champion.
    var champion = rng() < BALANCE.CHAMPION_CHANCE + gift(c, 'championMore') && c.level >= BALANCE.HUNT_NEWCOMER_LEVEL;
    var affix = null;
    var seen = champion && gift(c, 'championSeen') > 0;
    if (seen) affix = BALANCE.CHAMPION_AFFIXES[Math.floor(rng() * BALANCE.CHAMPION_AFFIXES.length)];
    return askFight(t, { fight: 'monster', monsterId: monsterId, champion: champion, affix: affix }, seen);
  }

  function askFight(t, foe, mayPass) {
    var name = (foe.champion ? 'Champion ' : '') + monsterDef(foe.monsterId).name;
    var waiting = {
      kind: mayPass ? 'champion' : 'fight', title: name, fight: foe.fight,
      monsterId: foe.monsterId, champion: !!foe.champion, affix: foe.affix || null
    };
    if (!mayPass && foe.fight === 'monster' && t.slip <= 0 && unlocked(t.hero, 'slipPast')) waiting.slip = true;
    return ask(t, waiting);
  }

  // Starts the fight that waits. Returns the battle, or null.
  function engage() {
    var t = get();
    if (!t || !t.waiting || ['fight', 'champion'].indexOf(t.waiting.kind) === -1) return null;
    var w = t.waiting;
    return fight(t, w.fight, w.monsterId, { champion: w.champion, affix: w.affix });
  }

  function fight(t, kind, monsterId, options) {
    var calm = ['beast', 'boss', 'hideout', 'leader', 'legend'].indexOf(kind) !== -1;
    var given = options || {};
    var stats = given.stats;
    if (kind === 'hideout' || kind === 'leader') stats = thiefStats(area(t));
    if (kind === 'leader') {
      stats.hp = Math.round(stats.hp * BALANCE.TRIP_LEADER_MULT);
      stats.damage = Math.round(stats.damage * BALANCE.TRIP_LEADER_MULT);
    }
    var battle = Game.Battle.start(monsterId, {
      champion: !!given.champion, affix: given.affix, stats: stats,
      trip: { kind: kind, danger: calm ? 0 : t.danger, reward: kind === 'boss' ? 0 : reward(t) }
    });
    if (!battle) {
      walkOn(t);
      return null;
    }
    t.phase = 'fight';
    t.waiting = null;
    t.battle = battle;
    if (kind === 'beast' || kind === 'legend') t.track = null;
    if (Game.persist) Game.persist();
    return battle;
  }

  // Called by js/core/battle.js for a won fight of this trip. Returns lines for the battle log.
  function onWin(battle) {
    var t = Game.state.trip;
    var c = battle.player;
    var lines = [];
    if (battle.trip.kind === 'boss') knowLair(c, c.currentLocation);
    if (!t || t.battle !== battle) return lines;
    var gold = (battle.rewards && (battle.rewards.gold + (battle.rewards.thieveryGold || 0) + (battle.rewards.goldSteal || 0))) || 0;
    if (battle.trip.kind === 'thief' && t.thief) {
      var back = t.thief.stolen;
      Game.Character.addGold(c, back);
      t.thief = null;
      lines.push('You take back the ' + back + ' gold that was stolen from you.');
    }
    if (battle.trip.kind === 'beast' && unlocked(c, 'nextTrack')) t.trackDue = 0;
    if (battle.trip.kind === 'legend') lines = lines.concat(winTrophy(t));
    if (battle.trip.kind === 'hideout' && t.hideout) t.hideout.step = 2;
    if (battle.trip.kind === 'leader' && t.hideout) lines = lines.concat(loot(t));
    t.gold += gold;
    say(t, 'You beat ' + Game.Battle.withA(battle.monster.name, true) + (gold ? ' and gain ' + gold + ' gold.' : '.'));
    return lines;
  }

  // The leader is beaten: the stolen gold back, and the chest.
  function loot(t) {
    var c = t.hero;
    var here = area(t);
    var back = t.hideout.stolen;
    var chest = Math.round(fightGold(here) * BALANCE.TRIP_CHEST_FIGHTS);
    t.hideout = null;
    t.thief = null;
    Game.Character.addGold(c, back + chest);
    t.gold += chest;
    var found = Game.World.chestFind(findOptions(c, here));
    found.items.forEach(function (id) { t.finds[id] = (t.finds[id] || 0) + 1; });
    var lines = ['You take back the ' + back + ' gold that was stolen from you.',
      'There is a chest in the hideout: ' + chest + ' gold.' + (found.message ? ' ' + found.message : '')];
    say(t, lines[1]);
    return lines;
  }

  // ---------------- Tracks ----------------

  // The strongest monster of the area; the weather has no say.
  function beastId(here) {
    var best = null;
    Game.World.nonBossPool(here).forEach(function (id) {
      if (!best || monsterDef(id).level > monsterDef(best).level) best = id;
    });
    return best;
  }

  function drawTrait() {
    // A Hoarder only raises the drop chance, which a beast has already.
    var affixes = BALANCE.CHAMPION_AFFIXES.filter(function (a) { return a !== 'hoarder'; });
    return affixes[Math.floor(rng() * affixes.length)];
  }

  function beastOf(t) {
    if (t.track.legend) return { fight: 'legend', monsterId: t.track.monsterId };
    return { fight: 'beast', monsterId: t.track.monsterId, champion: true, affix: t.track.affix || drawTrait() };
  }

  function askTrack(t, here) {
    var id = beastId(here);
    var w = { kind: 'track', title: 'Fresh tracks', monsterId: id, above: Math.max(0, monsterDef(id).level - t.hero.level) };
    if (unlocked(t.hero, 'pickBeast')) {
      // The strongest first: it is the one picked beforehand.
      var others = Game.World.nonBossPool(here).filter(function (m, i, all) { return m !== id && all.indexOf(m) === i; });
      others.sort(function (a, b) { return monsterDef(b).level - monsterDef(a).level; });
      if (others.length) w.choice = [id].concat(others);
    }
    if (unlocked(t.hero, 'seeTrait')) w.affix = drawTrait();
    t.trackDue = null;
    return ask(t, w);
  }

  function sign(t) {
    t.track.signs += 1;
    var last = t.track.signs >= BALANCE.TRIP_TRACK_SIGNS;
    return quiet(t, last ? 'The tracks are very fresh. The beast is close.' : 'You find another sign of the beast.');
  }

  // ---------------- Legendary beasts and places (docs/SPEC-TRIP-EXPANSION.md sections 9 to 11) [invented] ----------------

  function legendOf(areaId) {
    return (Game.Data.legends || []).filter(function (l) { return l.areaId === areaId; })[0] || null;
  }

  function wilds(c, key) {
    return (c.wilds && c.wilds[key]) || {};
  }

  // The hero's record, to write to.
  function record(c, key) {
    if (!c.wilds) c.wilds = {};
    if (!c.wilds[key]) c.wilds[key] = {};
    return c.wilds[key];
  }

  function signsOf(c, areaId) {
    return wilds(c, 'signs')[areaId] || 0;
  }

  function placesOf(c, areaId) {
    var found = wilds(c, 'places')[areaId] || [];
    return ((Game.Data.places || {})[areaId] || []).map(function (p, i) {
      return { index: i, name: p.name, text: p.text, found: found.indexOf(i) !== -1 };
    });
  }

  function placesLeft(c, areaId) {
    return placesOf(c, areaId).filter(function (p) { return !p.found; });
  }

  function knownGround(c, areaId) {
    var list = placesOf(c, areaId);
    return list.length > 0 && !placesLeft(c, areaId).length;
  }

  // The areas whose legend the hero has beaten.
  function trophies(c) {
    var beaten = wilds(c, 'beasts');
    return (Game.Data.legends || []).filter(function (l) { return beaten[l.areaId]; }).map(function (l) { return l.areaId; });
  }

  function startBonus(c, areaId) {
    return trophies(c).length * BALANCE.TRIP_TROPHY_REWARD + (knownGround(c, areaId) ? BALANCE.TRIP_KNOWN_REWARD : 0);
  }

  function signOpen(c, here) {
    return c.level >= BALANCE.TRIP_EVENTS_MIN_LEVEL && !!legendOf(here.id) && signsOf(c, here.id) < BALANCE.TRIP_LEGEND_SIGNS;
  }

  // What this trip can still bring of the area's legend: 'sign', 'track' or null.
  function legendOpen(t, here) {
    if (t.legendMet || t.hero.level < BALANCE.TRIP_EVENTS_MIN_LEVEL || !legendOf(here.id)) return null;
    if (signsOf(t.hero, here.id) < BALANCE.TRIP_LEGEND_SIGNS) return 'sign';
    return t.track || t.hideout ? null : 'track';
  }

  // One more sign of the area's legend. Returns { text, note }: its story, and how many there are now.
  function addSign(c, areaId) {
    var n = signsOf(c, areaId);
    record(c, 'signs')[areaId] = n + 1;
    return { text: legendOf(areaId).signs[n], note: 'Sign ' + (n + 1) + ' of ' + BALANCE.TRIP_LEGEND_SIGNS + ' of a legend.' };
  }

  function meetLegend(t, here, what) {
    t.legendMet = true;
    if (what === 'sign') {
      var sign = addSign(t.hero, here.id);
      return news(t, 'A sign of a legend', sign.text, sign.note + (signsOf(t.hero, here.id) < BALANCE.TRIP_LEGEND_SIGNS
        ? ' With all of them you can track it down.' : ' On your next trip here you can follow its tracks.'));
    }
    var id = legendOf(here.id).monsterId;
    var m = monsterDef(id);
    return ask(t, { kind: 'track', title: 'Tracks of a legend', monsterId: id, legend: true, above: Math.max(0, m.level - t.hero.level) });
  }

  // The first win. Returns lines for the battle log.
  function winTrophy(t) {
    var c = t.hero;
    var legend = legendOf(t.areaId);
    if (!legend || wilds(c, 'beasts')[t.areaId]) return [];
    record(c, 'beasts')[t.areaId] = true;
    t.bonus = startBonus(c, t.areaId);
    var line = 'Trophy: ' + legend.trophy + '. Every trip now starts with +' +
      Math.round(BALANCE.TRIP_TROPHY_REWARD * 100) + '% rewards for it.';
    say(t, line);
    return [line];
  }

  // Found when it appears, whatever the hero answers.
  function findPlace(t, here) {
    var c = t.hero;
    var left = placesLeft(c, here.id);
    var place = left.length > 1 ? left[Math.floor(rng() * left.length)] : left[0];
    var all = record(c, 'places');
    all[here.id] = (all[here.id] || []).concat([place.index]);
    t.placeMet = true;
    var gold = Math.round(fightGold(here) * BALANCE.TRIP_PLACE_FIGHTS);
    Game.Character.addGold(c, gold);
    t.gold += gold;
    var found = 'You find ' + gold + ' gold.';
    if (left.length === 1) {
      var chest = Game.World.chestFind(findOptions(c, here));
      chest.items.forEach(function (id) { t.finds[id] = (t.finds[id] || 0) + 1; });
      t.bonus = startBonus(c, here.id);
      found += (chest.message ? ' ' + chest.message : '') + ' You know this ground now: trips here start with +' +
        Math.round(BALANCE.TRIP_KNOWN_REWARD * 100) + '% rewards.';
    }
    say(t, 'You discover ' + place.name + '. ' + found);
    return ask(t, { kind: 'place', title: place.name, text: place.text, found: found });
  }

  // ---------------- Quest trails (docs/SPEC-TRIP-EXPANSION.md section 1) [invented] ----------------

  // Every regular monster of the area an active quest step still needs, in quest order.
  function needed(c, areaId) {
    var here = Game.World.getArea(areaId);
    var list = [];
    if (!here || !Game.Quests) return list;
    var pool = Game.World.nonBossPool(here);
    (Game.Data.quests || []).forEach(function (quest) {
      var entry = Game.Quests.entry(c, quest.id);
      if (!entry || entry.status !== 'active') return;
      quest.steps.forEach(function (step) {
        var id = null;
        if (step.kind === 'kill' && pool.indexOf(step.monsterId) !== -1 && !Game.Quests.stepSatisfied(c, entry, step)) {
          id = step.monsterId;
        }
        if (step.kind === 'collect' && !Game.Quests.stepSatisfied(c, entry, step)) {
          id = pool.filter(function (m) {
            return (monsterDef(m).drops || []).some(function (d) { return d.itemId === step.itemId; });
          })[0] || null;
        }
        if (id) list.push({ monsterId: id, name: quest.name });
      });
    });
    return list;
  }

  function wantedStep(c, areaId) {
    return needed(c, areaId)[0] || null;
  }

  // The monster a trail would be of, or null.
  function wanted(c, areaId) {
    var step = wantedStep(c, areaId);
    return step ? step.monsterId : null;
  }

  function dropTrail(t) {
    if (!t.trail) return;
    var id = t.trail.monsterId;
    if (needed(t.hero, t.areaId).some(function (n) { return n.monsterId === id; })) return;
    t.trail = null;
    say(t, 'You need no more of the ' + monsterDef(id).name + '. You leave its trail.');
  }

  function askTrail(t, want) {
    t.sinceTrail = 0;
    return ask(t, { kind: 'trail', title: 'A sign for your quest', monsterId: want.monsterId, name: want.name });
  }

  function trailSign(t) {
    t.trail.signs += 1;
    return quiet(t, t.trail.signs >= BALANCE.TRIP_TRAIL_SIGNS
      ? 'You find where the ' + monsterDef(t.trail.monsterId).name + ' hunts.'
      : 'You find another sign of the ' + monsterDef(t.trail.monsterId).name + '.');
  }

  // ---------------- Road events (docs/SPEC-TRIP-EXPANSION.md section 2) [invented] ----------------

  // The event of this area the hero can meet, or null. A full Journal does not hide it: the hero sees what waits here.
  function openRoad(c, areaId) {
    if (!Game.Quests) return null;
    return (Game.Data.roadEvents || []).filter(function (event) {
      return event.areaId === areaId && c.level >= event.levelMin &&
        !event.choices.some(function (choice) { return Game.Quests.entry(c, choice.questId); });
    })[0] || null;
  }

  function roadFor(t, here) {
    var event = openRoad(t.hero, here.id);
    return event && !t.roadPassed[event.id] ? event : null;
  }

  function askRoad(t, event) {
    return ask(t, { kind: 'road', title: event.title, eventId: event.id });
  }

  // The first of a choice's items the hero carries, or null.
  function carried(c, needs) {
    return (needs || []).filter(function (id) { return c.inventory.indexOf(id) !== -1; })[0] || null;
  }

  // ---------------- Marked Bait (docs/SPEC-TRIP-EXPANSION.md section 3) [invented] ----------------

  function markedFight(t) {
    var id = t.marked.monsterId;
    t.marked.left -= 1;
    if (t.marked.left <= 0) t.marked = null;
    return askFight(t, { fight: 'monster', monsterId: id, champion: false });
  }

  // ---------------- Thieves ----------------

  function thief(t) {
    var c = t.hero;
    var miss = gift(c, 'riskLess');
    if (t.stance === 'sneak') {
      miss = 1 - (1 - miss) * BALANCE.TRIP_SNEAK_THIEVES * (1 - BALANCE.TRIP_SKILL_THIEVES * skillShare(c, 'sneak'));
    }
    if (miss > 0 && !t.thief && rng() < miss) return quiet(t, 'A thief goes by and does not see you.');
    if (t.thief) return ask(t, { kind: 'thief', title: 'The thief again', stolen: t.thief.stolen });
    return ask(t, {
      kind: 'thief', title: 'Someone is following you', stolen: 0,
      toll: Math.ceil(goldOf(c) * BALANCE.TRIP_THIEF_TOLL), loss: thiefLoss(c)
    });
  }

  function thiefLoss(c) {
    return Math.ceil(goldOf(c) * BALANCE.CAMP_ROBBERY_GOLD_FRACTION * (1 - gift(c, 'robberyLess')) - 1e-9);
  }

  // A thief is as strong as the average monster of the area.
  function thiefStats(here) {
    var pool = Game.World.nonBossPool(here).map(monsterDef);
    var stats = {};
    ['level', 'hp', 'damage', 'energy', 'armor', 'magicArmor', 'xp', 'goldMin', 'goldMax'].forEach(function (key) {
      stats[key] = Math.round(pool.reduce(function (sum, m) { return sum + (m[key] || 0); }, 0) / pool.length);
    });
    return stats;
  }

  // ---------------- The travelling merchant (docs/SPEC-TRIP-EXPANSION.md section 8) [invented] ----------------

  // What an area can still hide from the hero, and how a rumour tells it. tell() returns the line.
  var SECRETS = [
    {
      kind: 'lair',
      open: clueOpen,
      tell: function (t, here) {
        var clue = addClue(t, here);
        if (clue.found) t.foundPending = true;
        return clue.text;
      }
    },
    {
      kind: 'legend',
      open: signOpen,
      tell: function (t, here) {
        var sign = addSign(t.hero, here.id);
        return sign.text + ' ' + sign.note;
      }
    },
    {
      kind: 'place',
      open: function (c, here) { return placesLeft(c, here.id).length > 0; },
      tell: function (t) {
        t.placeDue = true;
        return 'The merchant tells you of a hidden place. It is close by.';
      }
    }
  ];

  function secrets(c, here) {
    return SECRETS.filter(function (s) { return s.open(c, here); });
  }

  function friendOfMerchant(c) {
    var entry = c.quests && c.quests.road_trader_help;
    return !!entry && entry.status === 'completed';
  }

  function askMerchant(t, here) {
    var c = t.hero;
    var friend = friendOfMerchant(c);
    var left = BALANCE.TRIP_MERCHANT_SUPPLIES.slice();
    function price(value) { return Math.round(value * (friend ? 1 - BALANCE.TRIP_FRIEND_DISCOUNT : 1)); }
    function ware(itemId) { return { itemId: itemId, price: price(Game.Inventory.getItem(itemId).value) }; }
    function supply() {
      var kind = left.splice(Math.floor(rng() * left.length), 1)[0];
      if (kind !== 'oil') return ware(kind);
      var grades = Game.Data.elements.grades;
      var id = 'oil_' + grades[Math.floor(rng() * grades.length)].toLowerCase();
      // The full strength where the area is high enough for it.
      return ware(here.minLevel >= Game.Inventory.getItem(id).levelReq ? id : id + '_weak');
    }
    var wares = [supply()];
    wares.push(rng() < BALANCE.TRIP_MERCHANT_HERB ? ware(herbFor(here.minLevel)) : supply());
    var hidden = secrets(c, here);
    if (hidden.length) {
      var about = hidden.length > 1 ? hidden[Math.floor(rng() * hidden.length)] : hidden[0];
      wares.push({ rumour: true, about: about.kind, price: price(fightGold(here) * BALANCE.TRIP_RUMOUR_FIGHTS) });
    } else wares.push(supply());
    t.merchantMet = true;
    return ask(t, { kind: 'merchant', title: friend ? 'Maren' : 'A travelling merchant', friend: friend, wares: wares, note: '' });
  }

  // What the hero found on this trip, still carries and can sell: [{ itemId, count, price }].
  function sellable(t) {
    return Object.keys(t.finds).map(function (id) {
      var item = Game.Inventory.getItem(id);
      var carried = t.hero.inventory.filter(function (x) { return x === id; }).length;
      var barred = !item || id.indexOf('quest_') === 0 || (item.tags || []).indexOf('no-trade') !== -1;
      return { itemId: id, count: Math.min(t.finds[id] - (t.sold[id] || 0), carried), price: barred ? 0 : Game.World.sellValue(item) };
    }).filter(function (s) { return s.count > 0 && s.price > 0; });
  }

  function buyWare(t, w, ware) {
    var c = t.hero;
    var item = ware.rumour ? null : Game.Inventory.getItem(ware.itemId);
    if (goldOf(c) < ware.price) return { ok: false, message: 'You cannot afford that.' };
    var text;
    if (ware.rumour) {
      var secret = secrets(c, area(t)).filter(function (s) { return s.kind === ware.about; })[0];
      if (!secret) return { ok: false, message: 'You know it already.' };
      Game.World.spendGold(c, ware.price);
      text = secret.tell(t, area(t));
    } else {
      // The item first: a full pack costs nothing.
      if (!Game.Inventory.addItem(c, ware.itemId)) return { ok: false, message: 'You cannot carry ' + item.name + '. Your pack is too heavy.' };
      Game.World.spendGold(c, ware.price);
      text = 'You buy ' + item.name + ' for ' + ware.price + ' gold.';
    }
    ware.sold = true;
    w.note = text;
    say(t, text);
    return { ok: true, message: text };
  }

  // ---------------- Quest places ----------------

  // The first place in this area that a quest or a worn cursed item still needs, or null.
  function openTouch(c, areaId) {
    var found = null;
    (Game.Quests ? Game.Data.quests || [] : []).forEach(function (quest) {
      var entry = Game.Quests.entry(c, quest.id);
      if (found || !entry || entry.status !== 'active') return;
      quest.steps.forEach(function (step) {
        (step.kind === 'touch' ? step.tokens : []).forEach(function (token, i) {
          if (found || token.areaId !== areaId || (entry.progress.touched && entry.progress.touched[areaId])) return;
          found = { label: token.label, verb: token.verb, name: quest.name, questId: quest.id, index: i };
        });
      });
    });
    var curse = !found && Game.Curses ? Game.Curses.openTouches(c, areaId)[0] : null;
    return curse ? { label: curse.token.label, name: curse.def.name, curseId: curse.def.itemId, index: curse.index } : found;
  }

  function askTouch(t, touch) {
    t.sinceTouch = 0;
    return ask(t, { kind: 'touch', title: touch.label, touch: touch });
  }

  // ---------------- Lairs ----------------

  function clues(c, areaId) {
    return (c.lairs && c.lairs[areaId]) || 0;
  }

  function lairFound(c, areaId) {
    return clues(c, areaId) >= BALANCE.TRIP_LAIR_CLUES;
  }

  function lairOpen(c, here) {
    return !!(here && here.lair && c.level >= here.lair.minLevel && lairFound(c, here.id));
  }

  function clueOpen(c, here) {
    return !!(here.lair && c.level >= here.lair.minLevel && !lairFound(c, here.id));
  }

  function knowLair(c, areaId) {
    if (!c.lairs) c.lairs = {};
    c.lairs[areaId] = BALANCE.TRIP_LAIR_CLUES;
  }

  // One more clue of this area's Lair. Returns { found: the way is known now, text }.
  function addClue(t, here) {
    var c = t.hero;
    if (!c.lairs) c.lairs = {};
    c.lairs[here.id] = clues(c, here.id) + 1;
    t.sinceClue = 0;
    var found = lairFound(c, here.id);
    return {
      found: found,
      text: found ? 'You know the way to ' + here.lair.name + '.'
        : 'You find a clue to a Lair: ' + clues(c, here.id) + ' of ' + BALANCE.TRIP_LAIR_CLUES + '.'
    };
  }

  function findClue(t, here) {
    var clue = addClue(t, here);
    if (!clue.found) return quiet(t, clue.text);
    say(t, clue.text);
    return askFound(t, here);
  }

  function askFound(t, here) {
    return ask(t, { kind: 'found', title: 'You have found the way to a Lair', monsterId: here.lair.monsterId, lair: here.lair.name });
  }

  function askLair(t, here) {
    t.lairWalk = 0;
    return ask(t, { kind: 'lair', title: here.lair.name, monsterId: here.lair.monsterId, rested: t.rested });
  }

  // ---------------- Finds and items ----------------

  function find(t) {
    var c = t.hero;
    var twice = t.pouch > 0;
    if (twice) t.pouch -= 1;
    var second = t.stance === 'gather' ? BALANCE.TRIP_SKILL_SECOND * skillShare(c, 'gather') : 0;
    var options = findOptions(c, area(t));
    options.second = second;
    options.twice = twice;
    var res = Game.World.forage(options);
    res.items.forEach(function (id) { t.finds[id] = (t.finds[id] || 0) + 1; });
    say(t, res.message);
    walkOn(t);
    return { kind: 'find', message: res.message, items: res.items };
  }

  // How many turns, fights or finds this item works for.
  function uses(c, item) {
    if (item.trip === 'brew') return BALANCE.TRIP_BREW_TURNS;
    return item.trip === 'pouch' && unlocked(c, 'longPouch') ? BALANCE.TRIP_POUCH_LONG : BALANCE.TRIP_ITEM_USES;
  }

  // Lays out a Bait, opens a Herb Pouch or drinks a Traveller's Brew from the pack. monsterId: what Marked Bait is for.
  function useItem(itemId, monsterId) {
    var t = get();
    var item = Game.Inventory.getItem(itemId);
    if (!t || t.phase !== 'walk' || !item || !item.trip) return { ok: false, message: 'You cannot use that now.' };
    var i = t.hero.inventory.indexOf(itemId);
    if (i === -1) return { ok: false, message: 'You have no ' + item.name + '.' };
    var lure = item.trip === 'bait' || item.trip === 'marked';
    if (lure ? t.bait > 0 || t.marked : t[item.trip] > 0) return { ok: false, message: 'The last one still works.' };
    if (item.trip === 'marked' && Game.World.nonBossPool(area(t)).indexOf(monsterId) === -1) {
      return { ok: false, message: 'Pick a monster of this area.' };
    }
    t.hero.inventory.splice(i, 1);
    var text = { bait: 'You lay out bait.', pouch: 'You open a Herb Pouch.', brew: 'You drink the Traveller’s Brew.' }[item.trip];
    if (item.trip === 'marked') {
      t.marked = { monsterId: monsterId, left: BALANCE.TRIP_ITEM_USES };
      text = 'You lay out Marked Bait for the ' + monsterDef(monsterId).name + '.';
    } else {
      t[item.trip] = uses(t.hero, item);
    }
    say(t, text);
    if (Game.persist) Game.persist();
    return { ok: true, message: text };
  }

  // ---------------- Answers ----------------

  // The hero's answer to t.waiting. Returns { ok, message } or { ok, battle }.
  function answer(key) {
    var t = get();
    if (!t || t.phase !== 'choice') return { ok: false, message: 'Nothing waits for an answer.' };
    var handler = ANSWERS[t.waiting.kind];
    var res = handler ? handler(t, t.waiting, key) : null;
    if (!res) return { ok: false, message: 'You cannot do that.' };
    if (Game.persist) Game.persist();
    return res;
  }

  function carryOn(t, text) {
    if (text) say(t, text);
    walkOn(t);
    return { ok: true, message: text || '' };
  }

  function started(battle) {
    return battle ? { ok: true, battle: battle } : { ok: true, message: 'Something stirs, then vanishes.' };
  }

  var ANSWERS = {
    fight: function (t, w, key) {
      if (key === 'fight') return started(engage());
      if (key !== 'slip' || !w.slip) return null;
      t.slip = BALANCE.TRIP_SLIP_TURNS;
      return carryOn(t, 'You slip past the ' + w.title + '.');
    },
    champion: function (t, w, key) {
      if (key === 'fight') return started(engage());
      return key === 'pass' ? carryOn(t, 'You let the Champion pass.') : null;
    },
    prey: function (t, w, key) {
      if (w.choice.indexOf(key) === -1) return null;
      var ev = met(t, key);
      return t.waiting.kind === 'champion' ? { ok: true, message: ev.message } : started(engage());
    },
    track: function (t, w, key) {
      if (key === 'leave') return carryOn(t, 'You leave the tracks alone.');
      var picked = w.choice && w.choice.indexOf(key) !== -1 ? key : key === 'follow' ? w.monsterId : null;
      if (!picked) return null;
      t.track = { monsterId: picked, signs: gift(t.hero, 'signSooner') ? 2 : 1 };
      if (w.legend) t.track.legend = true;
      if (w.affix) t.track.affix = w.affix;
      return carryOn(t, 'You follow the tracks.');
    },
    trail: function (t, w, key) {
      if (key === 'leave') return carryOn(t, 'You leave the trail.');
      if (key !== 'follow') return null;
      t.trail = { monsterId: w.monsterId, signs: gift(t.hero, 'signSooner') ? BALANCE.TRIP_TRAIL_SIGNS : 1, name: w.name };
      return carryOn(t, t.trail.signs >= BALANCE.TRIP_TRAIL_SIGNS
        ? 'You find where the ' + monsterDef(w.monsterId).name + ' hunts.' : 'You follow the trail.');
    },
    road: function (t, w, key) {
      if (key === 'leave') {
        t.roadPassed[w.eventId] = true;
        return carryOn(t, 'You walk on.');
      }
      var c = t.hero;
      var event = Game.Data.roadEvents.filter(function (e) { return e.id === w.eventId; })[0];
      var choice = event.choices.filter(function (ch) { return ch.questId === key; })[0];
      if (!choice) return null;
      var item = carried(c, choice.needs);
      if (choice.needs && !item) return null;
      // The quest first: a refused one must not cost the item.
      var res = Game.Quests.accept(key, { road: true });
      if (!res.ok) return res;
      if (item) c.inventory.splice(c.inventory.indexOf(item), 1);
      var quest = Game.Quests.getQuest(key);
      news(t, quest.name, Game.Quests.textFor(quest, c, 'intro'), res.message + ' It is in your Journal.'); // no tavern tells it
      return { ok: true, message: res.message };
    },
    thief: function (t, w, key) {
      var c = t.hero;
      function confront() { return started(fight(t, 'thief', BALANCE.TRIP_THIEF_ID, { stats: thiefStats(area(t)) })); }
      if (key === 'confront') return confront();
      if (key === 'pocket') {
        if (!unlocked(c, 'pickPocket')) return null;
        if (rng() >= BALANCE.TRIP_POCKET_CHANCE) {
          say(t, 'The thief catches your hand!');
          return confront();
        }
        var taken = w.stolen || Math.round(fightGold(area(t)));
        Game.Character.addGold(c, taken);
        if (w.stolen) t.thief = null;
        else t.gold += taken;
        return carryOn(t, w.stolen ? 'You take your ' + taken + ' gold back from the thief’s pocket.'
          : 'You pick the thief’s pocket: ' + taken + ' gold.');
      }
      if (w.stolen) return key === 'ignore' ? carryOn(t, 'You let the thief go.') : null;
      if (key === 'toll') {
        Game.World.spendGold(c, w.toll);
        return carryOn(t, 'You drop ' + w.toll + ' gold and get away.');
      }
      if (key !== 'ignore') return null;
      if (rng() >= BALANCE.TRIP_THIEF_IGNORE_RISK) return carryOn(t, 'Nothing happens. Perhaps it was the wind.');
      Game.World.spendGold(c, w.loss);
      t.thief = { stolen: w.loss };
      var text = 'The thief makes off with ' + w.loss + ' gold!';
      say(t, text);
      ask(t, { kind: 'robbed', title: 'The thief runs', stolen: w.loss });
      return { ok: true, message: text };
    },
    robbed: function (t, w, key) {
      if (key === 'letgo') return carryOn(t, 'You let the thief run.');
      if (key !== 'follow') return null;
      t.hideout = { step: 0, stolen: w.stolen };
      return carryOn(t, 'You go after the thief.');
    },
    merchant: function (t, w, key) {
      if (key === 'leave') {
        if (t.placeDue) {
          t.placeDue = false;
          if (placesLeft(t.hero, t.areaId).length) {
            findPlace(t, area(t));
            return { ok: true, message: '' };
          }
        }
        if (!t.foundPending) return carryOn(t, 'You say goodbye.');
        t.foundPending = false;
        askFound(t, area(t));
        return { ok: true, message: '' };
      }
      var parts = key.split(':');
      if (parts[0] === 'buy') {
        var ware = w.wares[parts[1]];
        return ware && !ware.sold ? buyWare(t, w, ware) : null;
      }
      var offer = parts[0] === 'sell' && sellable(t).filter(function (s) { return s.itemId === parts[1]; })[0];
      if (!offer) return null;
      var res = Game.World.sell(offer.itemId);
      if (!res.ok) return res;
      t.sold[offer.itemId] = (t.sold[offer.itemId] || 0) + 1;
      t.gold += offer.price;
      w.note = res.message;
      say(t, res.message);
      return res;
    },
    place: function (t, w, key) {
      return key === 'leave' ? carryOn(t, 'You walk on.') : null;
    },
    touch: function (t, w, key) {
      if (key === 'leave') return carryOn(t, 'You walk on.');
      if (key !== 'touch') return null;
      var touch = w.touch;
      var res = touch.questId ? Game.Quests.touch(touch.questId, touch.index) : Game.Curses.touch(touch.curseId, touch.index);
      if (!res.ok) return carryOn(t, res.message);
      news(t, touch.label, res.message);
      return { ok: true, message: res.message };
    },
    news: function (t, w, key) {
      return key === 'leave' ? carryOn(t) : null;
    },
    found: function (t, w, key) {
      if (key !== 'go' && key !== 'later') return null;
      var res = carryOn(t);
      if (key === 'go') headForLair();
      return res;
    },
    lair: function (t, w, key) {
      var c = t.hero;
      if (key === 'rest' && !t.rested) {
        t.rested = true;
        w.rested = true;
        c.hitPoints = c.hitPointsMax;
        c.energy = c.energyMax;
        say(t, 'You rest at the entrance. HP and Energy are restored.');
        return { ok: true, message: 'You rest at the entrance.' };
      }
      if (key === 'fight') {
        t.lairWalk = null;
        return started(fight(t, 'boss', w.monsterId));
      }
      if (key !== 'leave') return null;
      t.lairWalk = null;
      return carryOn(t, 'You turn away from the Lair.');
    }
  };

  return {
    STANCES: STANCES,
    get: get,
    start: start,
    held: held,
    stop: stop,
    setStance: setStance,
    setPaused: setPaused,
    headForLair: headForLair,
    turnMs: turnMs,
    reward: reward,
    fightChance: fightChance,
    advance: advance,
    engage: engage,
    answer: answer,
    useItem: useItem,
    uses: uses,
    unlocked: unlocked,
    sellable: sellable,
    herbFor: herbFor,
    fightGold: fightGold,
    onWin: onWin,
    clues: clues,
    lairFound: lairFound,
    lairOpen: lairOpen,
    clueOpen: clueOpen,
    knowLair: knowLair,
    openTouch: openTouch,
    openRoad: openRoad,
    wanted: wanted,
    carried: carried,
    beastId: beastId,
    legendOf: legendOf,
    signsOf: signsOf,
    placesOf: placesOf,
    knownGround: knownGround,
    trophies: trophies,
    startBonus: startBonus,
    thiefStats: thiefStats
  };
})();

window.Game = Game;
