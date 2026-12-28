// HeroRPG remake — the Bounty board (docs/SPEC-ENDGAME-LOOP.md section 5.2). No DOM.
// The board is c.bounties.active, up to BALANCE.BOUNTY_SLOTS entries { id, tier }.

var Game = window.Game || {};

Game.Bounties = (function () {

  function getBounty(id) {
    var list = Game.Data.bounties || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function tierFor(c, def) {
    return Math.max(1, (c.ascensionHigh || 0) + def.offset);
  }

  // A new entry, drawn evenly from the ids not in `exclude`, with at most one Trial Bounty on `board`.
  // null when nothing is left to draw.
  function draw(c, board, exclude) {
    var hasTrial = board.some(function (e) { return e && getBounty(e.id).trial; });
    var choices = (Game.Data.bounties || []).filter(function (def) {
      return exclude.indexOf(def.id) === -1 && !(hasTrial && def.trial);
    });
    if (!choices.length) return null;
    var def = choices[Math.floor(Game.Battle._rng() * choices.length)];
    return { id: def.id, tier: tierFor(c, def) };
  }

  function ids(board) {
    return board.filter(Boolean).map(function (e) { return e.id; });
  }

  // Drops unknown ids and tops the board up. True when the board changed.
  function fill(c) {
    var board = c.bounties.active.filter(function (e) { return getBounty(e.id); });
    var changed = board.length !== c.bounties.active.length;
    while (board.length < BALANCE.BOUNTY_SLOTS) {
      var entry = draw(c, board, ids(board));
      if (!entry) break;
      board.push(entry);
      changed = true;
    }
    c.bounties.active = board;
    return changed;
  }

  function reward(entry) {
    var def = getBounty(entry.id);
    return def ? BALANCE.HONOR_PER_BOUNTY * entry.tier * def.weight : 0;
  }

  // Did this cleared run complete the Bounty?
  function met(entry, run) {
    var def = getBounty(entry.id);
    if (!def || run.tier < entry.tier) return false;
    var facts = run.facts;
    switch (def.need) {
      case 'noLimitBreak': return facts.limitBreaks === 0;
      case 'noRelic': return run.hero.relics.slots.every(function (id) { return !id; });
      case 'maxSupplies': return facts.suppliesUsed <= def.value;
      case 'minHpLeft': return facts.hpLeft >= def.value;
      case 'maxFightRounds': return facts.longestFight <= def.value;
      case 'trial': return run.trials.indexOf(def.value) !== -1;
      case 'trialCount': return run.trials.length >= def.value;
      default: return false;
    }
  }

  // After a cleared run: pays and replaces what it completed, and allows a new swap.
  function settle(c, run) {
    var done = [];
    var finished = [];
    var board = c.bounties.active.map(function (entry) {
      if (!met(entry, run)) return entry;
      var honor = reward(entry);
      done.push({ id: entry.id, name: getBounty(entry.id).name, tier: entry.tier, honor: honor });
      finished.push(entry.id);
      c.honor = (c.honor || 0) + honor;
      c.bounties.done += 1;
      return null;
    }).filter(function (e) { return e === null || getBounty(e.id); });
    for (var i = 0; i < board.length; i++) {
      if (board[i] === null) board[i] = draw(c, board, ids(board).concat(finished));
    }
    c.bounties.active = board.filter(Boolean);
    c.bounties.canSwap = true;
    return done;
  }

  // Why the board can't be changed now, or null.
  function placeRefusal(c) {
    if (!c) return 'No character.';
    if (Game.state.battle) return 'You cannot change Bounties during a battle.';
    if (Game.Arena.run()) return 'You cannot change Bounties during a run.';
    if (!Game.Arena.atColosseum(c)) return 'There is no Colosseum here.';
    return null;
  }

  function swap(slotIdx) {
    var c = Game.state.character;
    var refusal = placeRefusal(c);
    if (refusal) return { ok: false, message: refusal };
    var board = c.bounties.active.slice();
    var old = board[slotIdx];
    if (!old) return { ok: false, message: 'There is no such Bounty.' };
    if (!c.bounties.canSwap) return { ok: false, message: 'Clear a run to swap again.' };
    var exclude = ids(board);
    board[slotIdx] = null;
    var entry = draw(c, board.filter(function (e) { return !e || getBounty(e.id); }), exclude);
    if (!entry) return { ok: false, message: 'There is no other Bounty to take.' };
    board[slotIdx] = entry;
    c.bounties.active = board;
    c.bounties.canSwap = false;
    if (Game.persist) Game.persist();
    return { ok: true, message: 'A new Bounty is posted: ' + getBounty(entry.id).name + '.' };
  }

  return {
    getBounty: getBounty,
    tierFor: tierFor,
    fill: fill,
    reward: reward,
    met: met,
    settle: settle,
    swap: swap
  };
})();

window.Game = Game;
