// The Colosseum panel of the Town screen, and the end of a Colosseum fight.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var notify = S.notify;
  var stackItems = S.stackItems;
  var itemButton = S.itemButton;
  var itemRow = S.itemRow;
  var getTechById = S.getTechById;
  var refreshTownScreen = S.refreshTownScreen;
  var navigate = S.navigate;

  // ---------- Colosseum (docs/SPEC-ENDGAME-LOOP.md sections 3-7) ----------

  var ARENA_SUPPLY_PRESELECT = 6; // per kind
  var ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

  // What the player picked at the gate; reset when the character changes. Never saved.
  var arenaChoice = emptyArenaChoice(null);

  // `deeds`: Codex entries earned by opening the panel, named at its top until a run starts.
  function emptyArenaChoice(c) {
    return { hero: c, tier: null, supplies: null, trials: [], deeds: [] };
  }

  function arenaChoiceFor(c) {
    if (arenaChoice.hero !== c) arenaChoice = emptyArenaChoice(c);
    return arenaChoice;
  }

  function plural(n, word) {
    return n + ' ' + word + (n === 1 ? '' : 's');
  }

  function supplyStacks(c) {
    return stackItems(c.inventory.filter(function (id) {
      var item = Game.Inventory.getItem(id);
      return item && item.combatUsable;
    }));
  }

  function defaultSupplies(stacks, limit) {
    var chosen = {};
    var total = 0;
    ['heal', 'energyRestore'].forEach(function (field) {
      var room = Math.min(ARENA_SUPPLY_PRESELECT, Math.floor(limit / 2));
      stacks.filter(function (s) { return s.item[field]; })
        .sort(function (a, b) { return b.item[field] - a.item[field]; })
        .forEach(function (s) {
          var n = Math.min(room, s.count - (chosen[s.id] || 0), limit - total);
          if (n <= 0) return;
          chosen[s.id] = (chosen[s.id] || 0) + n;
          room -= n;
          total += n;
        });
    });
    return chosen;
  }

  // The choice, never more than is carried or than a run allows.
  function clampSupplies(stacks, wanted, limit) {
    var chosen = {};
    var total = 0;
    stacks.forEach(function (s) {
      var n = Math.min(wanted[s.id] || 0, s.count, limit - total);
      if (n > 0) { chosen[s.id] = n; total += n; }
    });
    return { chosen: chosen, total: total };
  }

  function stepper(label, value, canDown, canUp, onStep) {
    return el('span', { class: 'arena-stepper' }, [
      el('button', { class: 'button', 'aria-label': 'Less ' + label, disabled: canDown ? null : 'disabled', onclick: function () { onStep(-1); } }, ['−']),
      el('span', { class: 'arena-count' }, [value]),
      el('button', { class: 'button', 'aria-label': 'More ' + label, disabled: canUp ? null : 'disabled', onclick: function () { onStep(1); } }, ['+'])
    ]);
  }

  function renderColosseumPanel(body, c) {
    if (!Game.Arena) return;
    var wrap = el('div', { class: 'arena-panel' });
    body.appendChild(wrap);

    var access = Game.Arena.access(c);
    if (!access.ok) {
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, [
        'The Colosseum is an arena for the mightiest heroes: five fights in a row against ever stronger opponents.'
      ]));
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, [access.message]));
      return;
    }

    // Opening the panel posts Bounties and pays deeds already done (spec sections 5.2, 5.3).
    var choice = arenaChoiceFor(c);
    var changed = Game.Bounties ? Game.Bounties.fill(c) : false;
    var deeds = Game.Codex ? Game.Codex.check(c) : [];
    choice.deeds = choice.deeds.concat(deeds);
    if (changed || deeds.length) Game.persist();
    if (choice.deeds.length) {
      wrap.appendChild(el('div', { class: 'smallfont mt4 arena-news' }, [
        'New in your Codex: ' + choice.deeds.map(function (d) { return d.name + ' (+' + d.honor + ' Honor)'; }).join(', ')
      ]));
    }

    var next = Game.Arena.nextRank(c);
    wrap.appendChild(el('div', { class: 'arena-summary' }, [
      el('b', {}, [Game.Arena.title(c) || 'No title yet']),
      el('span', {}, ['Honor: ' + c.honor + (next ? ' (' + next.title + ' at ' + next.honor + ')' : '')]),
      el('span', {}, ['Highest tier cleared: ' + (c.ascensionHigh || 'none')]),
      el('span', {}, ['Relic Shards: ' + c.relicShards])
    ]));

    renderArenaEntry(wrap, c);
    renderBounties(wrap, c);
    renderRelics(wrap, c);
    renderCodex(wrap, c);
  }

  function renderTrials(wrap, choice) {
    wrap.appendChild(el('div', { class: 'itemlist-group' }, ['Trials']));
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, [
      'Each Trial adds ' + Math.round(BALANCE.TRIAL_HONOR_BONUS * 100) + '% Honor to a clear. Choose up to ' +
      BALANCE.TRIAL_LIMIT + '.'
    ]));
    (Game.Data.trials || []).forEach(function (trial, idx) {
      var on = choice.trials.indexOf(trial.id) !== -1;
      wrap.appendChild(el('div', { class: 'stat-row item-row arena-trial alt' + (idx % 2) }, [
        el('span', { class: 'item-name' }, [
          el('span', {}, [trial.name]),
          el('span', { class: 'tinyfont arena-effect' }, [trial.desc])
        ]),
        el('span', { class: 'item-actions' }, [
          itemButton(on ? 'Remove' : 'Choose', function () {
            if (on) choice.trials.splice(choice.trials.indexOf(trial.id), 1);
            else choice.trials.push(trial.id);
            refreshTownScreen();
          }, {
            'aria-pressed': on ? 'true' : 'false',
            disabled: !on && choice.trials.length >= BALANCE.TRIAL_LIMIT ? 'disabled' : null
          })
        ])
      ]));
    });
  }

  // What a run under these Trials plays by.
  function arenaRules(c, trials) {
    var recovery = Game.Arena.recoveryFraction(c);
    var hp = Math.round(recovery * Game.Arena.trialValue(trials, 'healing', 1) * 100);
    var energy = Math.round(recovery * 100);
    return [
      'Five fights in a row.',
      hp === energy ? 'You recover ' + hp + '% of your HP and Energy between fights.'
        : 'You recover ' + hp + '% of your HP and ' + energy + '% of your Energy between fights.',
      'You can use only the supplies you choose here, at most ' + Game.Arena.supplyLimit(trials) + '.',
      'No changing equipment or techniques until the run is over.',
      'If you summon companions: each new one in a run costs ' + BALANCE.ARENA_REBIND_COST_STEP + ' more Energy than the last.',
      'From round ' + (Game.Arena.trialValue(trials, 'patience', BALANCE.ARENA_PATIENCE_ROUNDS) + 1) +
        ' of a fight, opponents hit harder every round.',
      'Losing or escaping costs you only the run.'
    ];
  }

  function renderBounties(wrap, c) {
    if (!Game.Bounties) return;
    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Bounties']));
    if (!c.bounties.canSwap) {
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, ['Clear a run to swap again.']));
    }
    c.bounties.active.forEach(function (entry, idx) {
      var def = Game.Bounties.getBounty(entry.id);
      wrap.appendChild(el('div', { class: 'stat-row item-row arena-bounty alt' + (idx % 2) }, [
        el('span', { class: 'item-name' }, [
          el('span', {}, [def.name]),
          el('span', { class: 'tinyfont arena-effect' }, ['Clear tier ' + entry.tier + ' or higher ' + def.text + '.'])
        ]),
        el('span', { class: 'tinyfont' }, ['+' + Game.Bounties.reward(entry) + ' Honor']),
        el('span', { class: 'item-actions' }, [
          itemButton('Swap', function () {
            if (!window.confirm('Swap the Bounty ' + def.name + ' for a new one? After this you must clear a run to swap again.')) return;
            var res = Game.Bounties.swap(idx);
            if (!res.ok) notify(res.message);
            refreshTownScreen();
          }, c.bounties.canSwap ? {} : { disabled: 'disabled', title: 'Clear a run to swap again.' })
        ])
      ]));
    });
  }

  function renderCodex(wrap, c) {
    if (!Game.Codex) return;
    var all = Game.Data.codex || [];
    function earned(list) {
      return list.filter(function (d) { return Game.Codex.has(c, d.id); }).length;
    }
    var groups = [];
    all.forEach(function (d) { if (groups.indexOf(d.group) === -1) groups.push(d.group); });
    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Codex']));
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, [earned(all) + ' of ' + all.length + ' deeds']));
    groups.forEach(function (group) {
      var deeds = all.filter(function (d) { return d.group === group; });
      var box = el('details', { class: 'arena-codex-group' }, [
        el('summary', {}, [group + ': ' + earned(deeds) + ' of ' + deeds.length])
      ]);
      deeds.forEach(function (d, idx) {
        var done = Game.Codex.has(c, d.id);
        var progress = done ? null : Game.Codex.progress(c, d);
        box.appendChild(el('div', { class: 'stat-row item-row arena-codex alt' + (idx % 2) }, [
          el('span', { class: 'item-name' }, [
            el('span', {}, [(done ? '✓ ' : '') + d.name]),
            el('span', { class: 'tinyfont arena-effect' }, [d.text])
          ]),
          el('span', { class: 'tinyfont' }, [done ? 'earned' :
            '+' + d.honor + ' Honor' + (progress ? ', ' + progress.have + ' of ' + progress.need : '')])
        ]));
      });
      wrap.appendChild(box);
    });
  }

  function renderArenaEntry(wrap, c) {
    var choice = arenaChoiceFor(c);
    var highest = Game.Arena.highestOpenTier(c);
    var tier = Math.max(1, Math.min(choice.tier || highest, highest));

    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Enter']));
    wrap.appendChild(el('div', { class: 'stat-row' }, [
      stepper('tier', 'Tier ' + tier, tier > 1, tier < highest, function (d) {
        choice.tier = tier + d;
        refreshTownScreen();
      })
    ]));
    var bonus = Math.round((Game.Arena.tierMult(tier) - 1) * 100);
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, [
      bonus > 0 ? 'Opponents have +' + bonus + '% health and damage.' : 'Opponents are at their normal strength.'
    ]));
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, [
      'Win all five fights: ' + Game.Arena.clearHonor(tier, choice.trials) + ' Honor and ' +
      plural(BALANCE.RELIC_SHARDS_PER_CLEAR * tier, 'Relic Shard') + '.'
    ]));

    renderTrials(wrap, choice);

    var limit = Game.Arena.supplyLimit(choice.trials);
    var stacks = supplyStacks(c);
    var picked = clampSupplies(stacks, choice.supplies || defaultSupplies(stacks, limit), limit);
    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Supplies']));
    wrap.appendChild(el('div', { class: 'smallfont mt4 arena-chosen' }, [
      picked.total + ' of ' + limit + ' chosen'
    ]));
    if (!stacks.length) {
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, ['You carry nothing that can be used in a fight.']));
    }
    stacks.forEach(function (stack, idx) {
      var n = picked.chosen[stack.id] || 0;
      var item = stack.item;
      var does = [];
      if (item.heal) does.push('+' + item.heal + ' HP');
      if (item.energyRestore) does.push('+' + item.energyRestore + ' Energy');
      wrap.appendChild(itemRow(stack, idx, '', does.join(', '), [
        stepper(item.name, String(n), n > 0, n < stack.count && picked.total < limit, function (d) {
          picked.chosen[stack.id] = n + d;
          choice.supplies = picked.chosen;
          refreshTownScreen();
        })
      ]));
    });

    wrap.appendChild(el('ul', { class: 'arena-rules smallfont' },
      arenaRules(c, choice.trials).map(function (rule) { return el('li', {}, [rule]); })));

    if (c.hitPoints < c.hitPointsMax || c.energy < c.energyMax) {
      wrap.appendChild(el('div', { class: 'smallfont req-bad arena-warning' }, [
        'Your HP or Energy is not full. Rest at the Inn first.'
      ]));
    }
    wrap.appendChild(el('button', {
      class: 'button mt8 arena-enter',
      onclick: function () {
        var res = Game.Arena.start(tier, picked.chosen, choice.trials.slice());
        if (!res.ok) { notify(res.message); refreshTownScreen(); return; }
        choice.deeds = [];
        returnToColosseum();
        Game.persist();
        navigate('battle');
        scrollToTop();
      }
    }, ['Enter the Colosseum']));
  }

  // The Colosseum's buttons sit far down a phone screen; the next view starts at its top.
  function scrollToTop() {
    if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo(0, 0);
  }

  // " (380 Energy)" during a run, where every new Bind costs more; '' elsewhere.
  function rebindCostText(run, c) {
    if (!run) return '';
    var bind = c.techs.map(getTechById).filter(function (t) { return t && t.summonKind; })[0];
    return bind ? ' (' + Game.Battle.effectiveTechEnergyCost(c, bind) + ' Energy)' : '';
  }

  function returnToColosseum() {
    S.setBattleReturnScreen('town');
    S.setTownFacility('colosseum');
    S.clearBattlePanel();
  }

  function renderRelics(wrap, c) {
    var relics = Game.Relics;
    if (!relics) return;
    var text = Game.UI.relicEffectText;
    var slots = c.relics.slots;

    function apply(res) {
      if (!res.ok || (res.codex && res.codex.length)) notify(res.message);
      Game.persist();
      refreshTownScreen();
    }

    wrap.appendChild(el('div', { class: 'tcat2 mt8' }, ['Relics']));
    wrap.appendChild(el('div', { class: 'smallfont mt4' }, ['Relics only work in the Colosseum.']));
    wrap.appendChild(el('div', { class: 'itemlist-group' }, ['Worn']));

    for (var i = 0; i < BALANCE.RELIC_SLOTS; i++) {
      (function (slot) {
        var relic = slots[slot] ? relics.getRelic(slots[slot]) : null;
        var row = el('div', { class: 'stat-row item-row arena-slot alt' + (slot % 2) });
        if (relic) {
          var rank = relics.rankOf(c, relic.id);
          row.appendChild(Game.UI.icon(relic.id, 48));
          row.appendChild(el('span', { class: 'item-name' }, [relic.name + ' ' + ROMAN[rank]]));
          row.appendChild(el('span', { class: 'tinyfont' }, [text(relic, rank)]));
          row.appendChild(el('span', { class: 'item-actions' }, [
            itemButton('Take Off', function () { apply(relics.wear(slot, null)); })
          ]));
        } else {
          row.appendChild(el('span', { class: 'item-name' }, ['Slot ' + (slot + 1) + ': empty']));
        }
        wrap.appendChild(row);
      })(i);
    }

    wrap.appendChild(el('div', { class: 'itemlist-group' }, ['All Relics']));
    Game.Data.relics.forEach(function (relic, idx) {
      var rank = relics.rankOf(c, relic.id);
      var cost = relics.nextCost(c, relic.id);
      var short = cost === null ? 0 : cost - c.relicShards;
      var verb = rank ? 'Improve' : 'Forge';
      var info = el('span', { class: 'item-name' }, [
        el('span', {}, [relic.name + ' — ' + (rank ? 'rank ' + ROMAN[rank] : 'Not forged')]),
        rank ? el('span', { class: 'tinyfont arena-effect' }, ['Now: ' + text(relic, rank)]) : null,
        cost !== null ? el('span', { class: 'tinyfont arena-effect' }, ['At rank ' + ROMAN[rank + 1] + ': ' + text(relic, rank + 1)]) : null
      ]);
      var actions = [];
      if (cost !== null) {
        if (short > 0) actions.push(el('span', { class: 'tinyfont req-bad' }, ['Need ' + plural(short, 'more Shard')]));
        actions.push(itemButton(verb + ' (' + plural(cost, 'Shard') + ')', function () {
          if (!window.confirm(verb + ' ' + relic.name + ' for ' + plural(cost, 'Relic Shard') + '?')) return;
          apply(relics.forge(relic.id));
        }, { disabled: short > 0 ? 'disabled' : null }));
      }
      if (rank && slots.indexOf(relic.id) === -1) {
        var free = slots.indexOf(null);
        if (free !== -1) {
          actions.push(itemButton('Wear', function () { apply(relics.wear(free, relic.id)); }));
        } else {
          slots.forEach(function (otherId, slot) {
            actions.push(itemButton('Wear instead of ' + relics.getRelic(otherId).name, function () {
              apply(relics.wear(slot, relic.id));
            }));
          });
        }
      }
      wrap.appendChild(el('div', { class: 'stat-row item-row arena-relic alt' + (idx % 2) }, [
        Game.UI.icon(relic.id, 48),
        info,
        el('span', { class: 'item-actions' }, actions)
      ]));
    });
  }

  // Replaces the normal outcome panel in a run: between fights, or the result.
  function renderArenaOutcome(outcome, battle, run) {
    function line(text, cls) {
      outcome.appendChild(el('div', { class: cls || 'smallfont mt4' }, [text]));
    }
    function button(label, onclick) {
      return el('button', { class: 'button', onclick: onclick }, [label]);
    }
    var finished = run.phase !== 'active';
    var result = run.result;

    var heading = !finished ? 'Fight won!' :
      (run.phase === 'cleared' ? 'Tier ' + run.tier + ' cleared!' : 'Your run is over');
    outcome.appendChild(el('div', {}, [el('b', {}, [heading])]));

    var r = battle.rewards;
    if (battle.phase === 'won' && r) {
      line('Class XP: ' + r.classXp + ', +' + r.ap + ' AP');
      var skills = Object.keys(r.skillXp || {});
      if (skills.length) {
        line('Skill XP: ' + skills.map(function (n) { return n + ' +' + r.skillXp[n]; }).join(', '), 'tinyfont mt4');
      }
    }

    if (!finished) {
      var rec = battle.arenaRecovery;
      if (rec) line('You recover ' + rec.hp + ' HP and ' + rec.energy + ' Energy.');
      var nextDef = Game.Battle.getMonsterDef(Game.Arena.opponents(run)[run.fightsWon]);
      if (nextDef) line('Next: ' + nextDef.name);
      var pay = BALANCE.HONOR_PER_FIGHT_LOST_RUN * run.tier * run.fightsWon;
      outcome.appendChild(el('div', { class: 'btn-row mt8' }, [
        button('Next Fight', function () {
          var res = Game.Arena.nextFight();
          if (!res.ok) notify(res.message);
          S.clearBattlePanel();
          Game.persist();
          S.refreshBattleScreen();
          scrollToTop();
        }),
        button('Leave with ' + pay + ' Honor', function () {
          if (!window.confirm('Leave the Colosseum now with ' + pay + ' Honor? The run ends here.')) return;
          var res = Game.Arena.leave();
          if (!res.ok) notify(res.message);
          Game.persist();
          S.refreshBattleScreen();
        })
      ]));
      return;
    }

    if (result) {
      line('Fights won: ' + result.fightsWon + ' of ' + Game.Arena.opponents(run).length);
      line('Honor: +' + result.honor + ', Relic Shards: +' + result.relicShards);
      (result.bounties || []).forEach(function (b) {
        line('Bounty complete: ' + b.name + ', +' + b.honor + ' Honor');
      });
      (result.codex || []).forEach(function (d) {
        line('New in your Codex: ' + d.name + ', +' + d.honor + ' Honor');
      });
      if (result.newBest) line('New personal best!');
      if (result.newTitle) line('New title: ' + result.newTitle);
    }
    if (run.phase === 'lost' || run.phase === 'fled') line('Nothing else was lost.');
    outcome.appendChild(el('div', { class: 'btn-row mt8' }, [
      button('Back to the Colosseum', function () {
        returnToColosseum();
        Game.Arena.close();
        Game.persist();
        navigate('town');
        scrollToTop();
      })
    ]));
  }

  S.renderColosseumPanel = renderColosseumPanel;
  S.scrollToTop = scrollToTop;
  S.rebindCostText = rebindCostText;
  S.renderArenaOutcome = renderArenaOutcome;
})();

window.Game = Game;
