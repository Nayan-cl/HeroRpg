// HeroRPG remake — hunting trips (docs/SPEC-HUNTING-TRIPS.md). No DOM and no clock: js/ui/trip.js says how much
// time went by. The trip lives in Game.state.trip and is never saved.
//
// Game.state.trip = {
//   hero, areaId, stance, phase: 'walk' | 'choice' | 'fight', progress: 0..1, paused,
//   turns, danger, bait, pouch,          // bait and pouch: uses left of the one that is laid out
//   track: null | { monsterId, signs },  // 3 signs: the beast is next
//   trail: null | { monsterId, signs, name }, // a quest's monster; 2 signs: its hunting spot; name: the quest
//   marked: null | { monsterId, left },  // Marked Bait that works
//   sinceTrail, roadPassed: { eventId: true }, // road events the hero walked on from
//   thief: null | { stolen },            // the thief who got away with gold
//   sinceEvent, sinceClue, sinceTouch, lairWalk: null | turns left, rested,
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
      if (phase === 'lost') return drop();
      if (phase !== 'won' && t.battle.trip.kind === 'beast') say(t, 'The beast is gone, and so are its tracks.');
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
      turns: 0, danger: 0, bait: 0, pouch: 0,
      track: null, trail: null, marked: null, thief: null,
      sinceTrail: 0, roadPassed: {},
      sinceEvent: 0, sinceClue: 0, sinceTouch: 0,
      lairWalk: null, rested: false,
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

  function reward(t) {
    return Math.min(BALANCE.TRIP_REWARD_CAP, t.turns * BALANCE.TRIP_REWARD_PER_TURN);
  }

  // Share of the ordinary turns that brings a fight, for this stance.
  function fightChance(c, here, stance) {
    var s = BALANCE.TRIP_STANCES[stance];
    var shift = s.fight + (s.fight > 0 ? 1 : s.fight < 0 ? -1 : 0) * BALANCE.TRIP_SKILL_FIGHT * skillShare(c, stance);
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
    if (Game.Character.addSkillXp(t.hero, s.skill, amount) > 0) {
      say(t, 'Your ' + s.skill + ' is now level ' + t.hero.skills[s.skill].level + '.');
    }
  }

  // ---------------- One turn ----------------

  function turn(t) {
    var c = t.hero;
    var here = area(t);
    t.turns += 1;
    t.sinceEvent += 1;
    t.danger = Math.min(BALANCE.TRIP_DANGER_CAP, t.danger + BALANCE.TRIP_DANGER_PER_TURN * BALANCE.TRIP_STANCES[t.stance].danger);
    recover(t);
    train(t);
    dropTrail(t);

    if (t.lairWalk !== null) {
      t.lairWalk -= 1;
      if (t.lairWalk <= 0) return askLair(t, here);
    }

    // Quest places and Lair clues that are overdue come first.
    var touch = openTouch(c, here.id);
    var clue = clueOpen(c, here);
    t.sinceTouch = touch ? t.sinceTouch + 1 : 0;
    t.sinceClue = clue ? t.sinceClue + 1 : 0;
    var want = t.trail ? null : wantedStep(c, here.id);
    var road = roadFor(t, here);
    t.sinceTrail = want ? t.sinceTrail + 1 : 0;
    if (touch && t.sinceTouch >= BALANCE.TRIP_TOUCH_BY_TURN) return askTouch(t, touch);
    if (clue && t.sinceClue >= BALANCE.TRIP_CLUE_BY_TURN) return findClue(t, here);
    if (want && t.sinceTrail >= BALANCE.TRIP_TRAIL_BY_TURN) return askTrail(t, want);
    if (road && t.turns >= BALANCE.TRIP_ROAD_BY_TURN) return askRoad(t, road);

    var soon = BALANCE.TRIP_SIGN_CHANCE + (t.stance === 'stalk' ? BALANCE.TRIP_SKILL_SIGN * skillShare(c, 'stalk') : 0);
    if (t.track) {
      if (t.track.signs >= BALANCE.TRIP_TRACK_SIGNS) return askFight(t, beastOf(t));
      if (rng() < soon) return sign(t);
    }
    if (t.trail && t.trail.signs < BALANCE.TRIP_TRAIL_SIGNS && rng() < soon) return trailSign(t);

    if (t.sinceEvent > BALANCE.TRIP_EVENT_GAP && rng() < BALANCE.TRIP_EVENT_CHANCE) {
      t.sinceEvent = 0;
      var special = specialEvent(t, here, touch, clue, want, road);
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

  function specialEvent(t, here, touch, clue, want, road) {
    var c = t.hero;
    var W = BALANCE.TRIP_EVENT_WEIGHTS;
    var grown = c.level >= BALANCE.TRIP_EVENTS_MIN_LEVEL;
    var kinds = [];
    if (grown && !t.track && beastId(here)) kinds.push(['track', W.track]);
    if (grown && (t.thief || goldOf(c) > 0)) kinds.push(['thief', W.thief]);
    if (touch) kinds.push(['touch', W.touch]);
    if (clue) kinds.push(['clue', W.clue]);
    if (want) kinds.push(['trail', W.trail]);
    if (road) kinds.push(['road', W.road]);
    var total = kinds.reduce(function (sum, k) { return sum + k[1]; }, 0);
    if (!total) return null;
    var r = rng() * total;
    var kind = kinds[kinds.length - 1][0];
    for (var i = 0; i < kinds.length; i++) {
      if (r < kinds[i][1]) { kind = kinds[i][0]; break; }
      r -= kinds[i][1];
    }
    if (kind === 'track') return askTrack(t, here);
    if (kind === 'touch') return askTouch(t, touch);
    if (kind === 'clue') return findClue(t, here);
    if (kind === 'trail') return askTrail(t, want);
    if (kind === 'road') return askRoad(t, road);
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
    return ask(t, {
      kind: mayPass ? 'champion' : 'fight', title: name, fight: foe.fight,
      monsterId: foe.monsterId, champion: !!foe.champion, affix: foe.affix || null
    });
  }

  // Starts the fight that waits. Returns the battle, or null.
  function engage() {
    var t = get();
    if (!t || !t.waiting || ['fight', 'champion'].indexOf(t.waiting.kind) === -1) return null;
    var w = t.waiting;
    return fight(t, w.fight, w.monsterId, { champion: w.champion, affix: w.affix });
  }

  function fight(t, kind, monsterId, options) {
    var calm = kind === 'beast' || kind === 'boss';
    var given = options || {};
    var battle = Game.Battle.start(monsterId, {
      champion: !!given.champion, affix: given.affix, stats: given.stats,
      trip: { kind: kind, danger: calm ? 0 : t.danger, reward: kind === 'boss' ? 0 : reward(t) }
    });
    if (!battle) {
      walkOn(t);
      return null;
    }
    t.phase = 'fight';
    t.waiting = null;
    t.battle = battle;
    if (kind === 'beast') t.track = null;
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
    t.gold += gold;
    say(t, 'You beat ' + Game.Battle.withA(battle.monster.name, true) + (gold ? ' and gain ' + gold + ' gold.' : '.'));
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

  function beastOf(t) {
    // A Hoarder only raises the drop chance, which a beast has already.
    var affixes = BALANCE.CHAMPION_AFFIXES.filter(function (a) { return a !== 'hoarder'; });
    return {
      fight: 'beast', monsterId: t.track.monsterId, champion: true, affix: affixes[Math.floor(rng() * affixes.length)]
    };
  }

  function askTrack(t, here) {
    var id = beastId(here);
    return ask(t, { kind: 'track', title: 'Fresh tracks', monsterId: id, above: Math.max(0, monsterDef(id).level - t.hero.level) });
  }

  function sign(t) {
    t.track.signs += 1;
    var last = t.track.signs >= BALANCE.TRIP_TRACK_SIGNS;
    return quiet(t, last ? 'The tracks are very fresh. The beast is close.' : 'You find another sign of the beast.');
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

  // The event of this area the hero can meet, or null.
  function openRoad(c, areaId) {
    if (!Game.Quests || Game.Quests.activeQuestCount(c) >= BALANCE.MAX_ACTIVE_QUESTS) return null;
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

  function findClue(t, here) {
    var c = t.hero;
    if (!c.lairs) c.lairs = {};
    c.lairs[here.id] = clues(c, here.id) + 1;
    t.sinceClue = 0;
    if (!lairFound(c, here.id)) {
      return quiet(t, 'You find a clue to a Lair: ' + clues(c, here.id) + ' of ' + BALANCE.TRIP_LAIR_CLUES + '.');
    }
    say(t, 'You know the way to ' + here.lair.name + '.');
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
    var res = Game.World.forage({ second: second, twice: twice });
    res.items.forEach(function (id) { t.finds[id] = (t.finds[id] || 0) + 1; });
    say(t, res.message);
    walkOn(t);
    return { kind: 'find', message: res.message, items: res.items };
  }

  // Lays out a Bait or opens a Herb Pouch from the pack. monsterId: what Marked Bait is for.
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
    var text = item.trip === 'bait' ? 'You lay out bait.' : 'You open a Herb Pouch.';
    if (item.trip === 'marked') {
      t.marked = { monsterId: monsterId, left: BALANCE.TRIP_ITEM_USES };
      text = 'You lay out Marked Bait for the ' + monsterDef(monsterId).name + '.';
    } else {
      t[item.trip] = BALANCE.TRIP_ITEM_USES;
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
      return key === 'fight' ? started(engage()) : null;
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
      if (key !== 'follow') return null;
      t.track = { monsterId: w.monsterId, signs: gift(t.hero, 'signSooner') ? 2 : 1 };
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
      say(t, Game.Quests.textFor(Game.Quests.getQuest(key), c, 'intro')); // no tavern tells it
      return carryOn(t, res.message + ' It is in your Journal.');
    },
    thief: function (t, w, key) {
      var c = t.hero;
      if (key === 'confront') return started(fight(t, 'thief', BALANCE.TRIP_THIEF_ID, { stats: thiefStats(area(t)) }));
      if (w.stolen) return key === 'ignore' ? carryOn(t, 'You let the thief go.') : null;
      if (key === 'toll') {
        Game.World.spendGold(c, w.toll);
        return carryOn(t, 'You drop ' + w.toll + ' gold and get away.');
      }
      if (key !== 'ignore') return null;
      if (rng() >= BALANCE.TRIP_THIEF_IGNORE_RISK) return carryOn(t, 'Nothing happens. Perhaps it was the wind.');
      Game.World.spendGold(c, w.loss);
      t.thief = { stolen: w.loss };
      return carryOn(t, 'The thief makes off with ' + w.loss + ' gold!');
    },
    touch: function (t, w, key) {
      if (key === 'leave') return carryOn(t, 'You walk on.');
      if (key !== 'touch') return null;
      var touch = w.touch;
      var res = touch.questId ? Game.Quests.touch(touch.questId, touch.index) : Game.Curses.touch(touch.curseId, touch.index);
      return carryOn(t, res.message);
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
    thiefStats: thiefStats
  };
})();

window.Game = Game;
