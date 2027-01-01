// Battle screen.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var notify = S.notify;
  var stackItems = S.stackItems;
  var sortStacks = S.sortStacks;
  var itemButton = S.itemButton;
  var itemRow = S.itemRow;
  var confirmDiscardOne = S.confirmDiscardOne;
  var getTechById = S.getTechById;
  var techIcon = S.techIcon;
  var techDisplayName = S.techDisplayName;
  var techEffectSummary = S.techEffectSummary;
  var rebindCostText = S.rebindCostText;
  var renderArenaOutcome = S.renderArenaOutcome;
  var setSceneMode = S.setSceneMode;
  var navigate = S.navigate;

  // ---------- Battle screen (Phase 3; DESIGN.md §4, New_Player_Guide.md "Battling") ----------

  var battleReturnScreen = 'explore'; // where 'Continue' goes after the battle ends
  var battleActiveSet = 0; // which tech set tab is shown in battle
  var battlePanel = null; // open list in battle: 'items', 'oils', or over a scene also 'techs' and 'log'
  var battleShown = { battle: null, from: 0, to: 0, up: 0 }; // log lines of the newest round, and how far the player scrolled up

  function refreshBattleScreen() {
    renderBattle(document.getElementById('maincontent'));
    Game.renderStatusBars();
  }

  function battleBar(label, cls, value, max, text) {
    var pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
    return el('div', { class: 'statbar-row' }, [
      el('span', { class: 'statbar-label' }, [label]),
      el('span', { class: 'statbar-track' }, [
        el('span', { class: 'statbar-fill ' + cls, style: 'width:' + pct + '%; display:block; height:100%;' }),
        el('span', { class: 'statbar-text' }, [text || (value + ' / ' + max)])
      ])
    ]);
  }

  // ---------- In-combat action info (v1.4 UX transparency pass, user-directed 2026-07-12) ----------
  // A VISIBLE, tappable "ⓘ" affordance next to every battle action (Attack/Defend/Limit Break
  // buttons, each filled tech slot, each item-use row) — clicking it opens an info window instead
  // of performing the action. Tech slots use Game.Infobox.openTech and item rows use
  // Game.Infobox.open directly (existing windows); Attack/Defend/Limit Break have no existing
  // per-action window, so this small helper reuses Game.Infobox.openPanel (same overlay plumbing,
  // zero new overlay code) to build one on the fly.
  function actionInfoGlyph(onOpen, title) {
    return el('span', {
      class: 'info-btn',
      title: title || 'Info',
      onclick: function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        onOpen();
      }
    }, ['ⓘ']);
  }

  function actionInfoRow(label, value) {
    return el('div', { class: 'stat-row' }, [
      el('span', { class: 'stat-name' }, [label]),
      el('span', {}, [value])
    ]);
  }

  function openActionInfo(title, lines) {
    Game.Infobox.openPanel(title, function (body) {
      lines.forEach(function (line) {
        if (typeof line === 'string') {
          body.appendChild(el('div', { class: 'smallfont mt4' }, [line]));
        } else {
          body.appendChild(actionInfoRow(line[0], line[1]));
        }
      });
    });
  }

  function damageRangeText(base) {
    var lo = Math.round(base * (1 - BALANCE.DAMAGE_VARIANCE));
    var hi = Math.round(base * (1 + BALANCE.DAMAGE_VARIANCE));
    return lo + '–' + hi + ' (before enemy defenses)';
  }

  function openAttackInfo(c, battle) {
    var lines = [
      'Strike the enemy with your equipped weapon.',
      ['Energy Cost', String(Game.Battle.actionCost(battle, BALANCE.ATTACK_ENERGY_COST))],
      ['Scales with', "your weapon's Damage"],
      ['Damage', damageRangeText(Game.Character.getDamage(c))]
    ];
    var coat = coatText(battle);
    if (coat) lines.push(['Weapon coat', coat]);
    openActionInfo('Attack', lines);
  }

  // ---------- Oils and weather (docs/SPEC-OILS-WEATHER.md section 7) ----------

  function coatEffectText(battle, oilId) {
    var v = Game.Elements.coatEffect(battle, oilId);
    if (!v) return 'no effect';
    return (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + '%';
  }

  function coatText(battle) {
    if (!Game.Elements || !battle || !battle.coat) return '';
    var item = Game.Inventory.getItem(battle.coat);
    return item ? item.name + ' ' + coatEffectText(battle, battle.coat) : '';
  }

  function oilList(battle, c) {
    var list = el('div', { class: 'mt4 oil-list' });
    // The most useful here comes first.
    Game.Elements.oils(c).sort(function (a, b) {
      return Game.Elements.coatEffect(battle, b.id) - Game.Elements.coatEffect(battle, a.id);
    }).forEach(function (oil) {
      var on = battle.coat === oil.id;
      var check = Game.Elements.canCoat(battle, oil.id);
      var meta = [oil.coatings + (oil.coatings === 1 ? ' coating' : ' coatings'), coatEffectText(battle, oil.id)];
      if (c.level < oil.item.levelReq) meta.push('needs Level ' + oil.item.levelReq);
      if (on) meta.push('on your weapon');
      list.appendChild(el('div', { class: 'stat-row oil-row' }, [
        Game.UI.icon(oil.id, 32),
        el('span', { class: 'oil-text' }, [
          el('span', {}, [oil.item.name]),
          el('span', { class: 'tinyfont oil-meta' }, [meta.join(' · ')])
        ]),
        actionInfoGlyph(function () { Game.Infobox.open(oil.item, c); }, 'About ' + oil.item.name),
        el('span', { class: 'oil-buttons' }, [
          el('button', {
            class: 'button oil-coat',
            title: check.ok ? 'Coat your weapon with ' + oil.item.name : check.message,
            disabled: check.ok ? null : 'disabled',
            onclick: function () {
              var res = Game.Elements.coat(battle, oil.id);
              if (!res.ok) notify(res.message);
              Game.persist();
              battlePanel = null;
              refreshBattleScreen();
            }
          }, ['Coat']),
          el('button', {
            class: 'button oil-auto' + (oil.auto ? ' active' : ''),
            'aria-pressed': oil.auto ? 'true' : 'false',
            title: 'Coat with this oil by itself when a fight starts against a monster that is weak to it',
            onclick: function () {
              Game.Elements.setAuto(c, oil.id, !oil.auto);
              Game.persist();
              refreshBattleScreen();
            }
          }, ['Automatic'])
        ])
      ]));
    });
    return list;
  }

  function hasWeatherSign(battle) {
    return !!(Game.Elements && battle.env && Object.keys(battle.env.mods).length);
  }

  function openWeatherInfo(battle) {
    var env = battle.env;
    var lines = [
      'Weather and the place itself make some elements stronger and others weaker, for you, your companion and the monster.',
      ['Weather', env.name],
      ['Home element', env.home.up + ' stronger, ' + env.home.down + ' weaker'],
      ['In this fight', Game.Elements.modText(env.mods)]
    ];
    if (Game.Battle.isOverwhelmed(battle)) lines.push('This monster overwhelms you, so nothing here raises your damage.');
    openActionInfo(env.name, lines);
  }

  function weatherSign(battle) {
    if (!hasWeatherSign(battle)) return null;
    return el('button', {
      class: 'battle-weather',
      title: 'About the weather here',
      onclick: function () { openWeatherInfo(battle); }
    }, [battle.env.name + ' ⓘ']);
  }

  function openDefendInfo(battle) {
    openActionInfo('Defend', [
      'Brace — halves the next incoming hit.',
      ['Energy Cost', String(Game.Battle.actionCost(battle, BALANCE.DEFEND_ENERGY_COST))]
    ]);
  }

  // Limit Break flavor text — Game.Battle.getLimitBreak(c) only returns {id, name} (no effect
  // string), so the short mechanical description is mirrored here from js/core/battle.js
  // limitBreak()'s own comments/flavor riders (LIMIT_BREAKS/LIMIT_BREAK_BY_BASE_CLASS).
  var LIMIT_BREAK_EFFECT = {
    rage: 'A devastating weapon strike that also hardens your guard (bonus Armor for a few turns).',
    dragon_kick: "A devastating weapon strike that cripples the enemy's footing (its Dodge falters for the rest of the fight).",
    hurricane_blow: "A devastating weapon strike that always connects (bypasses the enemy's Dodge)."
  };

  function openLimitBreakInfo(c, lb) {
    var base = Game.Character.getDamage(c) * BALANCE.LB_DAMAGE_MULT;
    openActionInfo(lb.name, [
      LIMIT_BREAK_EFFECT[lb.id] || 'A devastating class-line special attack.',
      ['Energy Cost', '0 (consumes your Fury streak; needs Fury ' + BALANCE.LB_FURY_MIN + '+)'],
      ['Scales with', "your weapon's Damage"],
      ['Damage', damageRangeText(base)]
    ]);
  }

  // ---- Loot that does not fit (REVIEW-2026-07-11.md UX #3) [invented]: the backpack is locked
  // out during a battle, so the victory panel says up front what is too heavy and lets the player
  // drop items to make room. Weights are checked in Game.Battle.claimLoot's order.
  function lootRoom(battle, c) {
    var free = Game.Inventory.carryCapacity(c) - Game.Inventory.currentWeight(c);
    var bag = 0;
    c.inventory.forEach(function (id) {
      var it = Game.Inventory.getItem(id);
      if (it) bag += it.weight;
    });
    var plan = { free: free, items: [], tooHeavy: [], noRoomForAll: [], fitsNow: [], weight: 0, need: 0 };
    var room = free + bag; // the most that dropping everything could ever free
    var emptyRoom = room;
    var left = free;
    [battle.pendingLoot, battle.pendingStolenLoot].forEach(function (id) {
      var item = id ? Game.Inventory.getItem(id) : null;
      if (!item) return;
      if (item.weight <= left) { plan.fitsNow.push(item); left -= item.weight; }
      if (item.weight > emptyRoom) { plan.tooHeavy.push(item); return; }
      if (item.weight > room) { plan.noRoomForAll.push(item); return; }
      room -= item.weight;
      plan.items.push(item);
      plan.weight += item.weight;
    });
    plan.need = Math.max(0, plan.weight - free);
    return plan;
  }

  // Writes the weight lines into `outcome` and returns the drop list (or null). The caller puts the
  // list under Continue, so a long backpack does not push that button out of reach.
  function renderLootRoom(outcome, battle, c) {
    var plan = lootRoom(battle, c);
    if (!plan.need && !plan.tooHeavy.length && !plan.noRoomForAll.length) {
      battle.lootMessage = null; // an earlier "too heavy" no longer applies
      return null;
    }
    function line(text, bad) {
      outcome.appendChild(el('div', { class: 'tinyfont mt4' + (bad ? ' req-bad' : '') }, [text]));
    }
    if (battle.lootMessage) line(battle.lootMessage, true);
    plan.tooHeavy.forEach(function (item) {
      line(item.name + ' weighs ' + item.weight + ' — more than you can carry, even with an empty backpack. ' +
        'Continue leaves it behind.', true);
    });
    plan.noRoomForAll.forEach(function (item) {
      line('There is no room for ' + item.name + ' as well, even with an empty backpack.', true);
    });
    if (!plan.need) return null;

    plan.items.forEach(function (item) {
      line(item.name + ' weighs ' + item.weight + ' — you have ' + Math.max(0, plan.free) + ' free capacity.');
    });
    line('Drop at least ' + plan.need + ' weight to carry ' + (plan.items.length > 1 ? 'it all.' : 'it.'), true);
    if (plan.fitsNow.length) {
      line('Loot now takes only ' + plan.fitsNow.map(function (it) { return Game.Battle.withThe(it.name, true); }).join(' and ') + '.');
    }

    var list = el('div', { class: 'mt8' }, [el('div', { class: 'tcat2' }, ['Make room'])]);
    var stacks = sortStacks(stackItems(c.inventory), 'weight').filter(function (st) { return st.item.weight > 0; });
    stacks.forEach(function (stack, idx) {
      // Weight sits beside Drop so both stay together in the narrow outcome column.
      list.appendChild(itemRow(stack, idx, '', null, [
        el('span', { class: 'tinyfont' }, ['wt ' + stack.item.weight + (stack.count > 1 ? ' each' : '')]),
        itemButton('Drop', function () {
          if (confirmDiscardOne(c, stack.id)) refreshBattleScreen();
        })
      ]));
    });
    return list;
  }

  // ---------- Drawn battle scene (docs/SPEC-BATTLE-SCENE.md) ----------

  function monsterTag(m) {
    if (m.boss) return ' [BOSS]';
    if (!m.champion) return '';
    return ' [CHAMPION' + (m.affix ? ' - ' + m.affix.charAt(0).toUpperCase() + m.affix.slice(1) : '') + ']';
  }

  // Element, weaknesses and resistances as [label, value] rows, from the monster's own values.
  function monsterElementRows(m) {
    var traits = Game.Battle.elementTraits(m);
    if (!m.element && !traits.weak.length && !traits.resists.length) return [['Element', 'None']];
    return [
      ['Element', m.element || 'None'],
      ['Weak to', traits.weak.join(', ') || 'Nothing'],
      ['Resists', traits.resists.join(', ') || 'Nothing']
    ];
  }

  function openMonsterInfo(m) {
    var rows = monsterElementRows(m);
    openActionInfo(m.name, [m.desc].concat(rows, rows.length > 1
      ? "A technique's Grade is its element. Attacks without a Grade are not affected."
      : 'No element does more or less damage to it.'));
  }

  // What Open Notebook tells about the monster's next action (docs/SPEC-CHARMS.md), or null.
  function nextMoveLine(battle) {
    var next = Game.Battle.nextMove(battle);
    return next ? el('div', { class: 'smallfont next-move' }, ['Next: ' + next.text]) : null;
  }

  // ---------- Status effects (docs/SPEC-STATUS-EFFECTS.md) ----------

  var EFFECTS_SHOWN = 8, EFFECTS_SHOWN_FLAT = 3; // icons in a row, and on a low sideways phone (.fx-flat in css/theme.css)

  function effectsOf(battle, side) {
    return Game.Effects ? Game.Effects.list(battle)[side] : [];
  }

  function openEffects(title, list) {
    Game.Infobox.openPanel(title, function (body) {
      list.forEach(function (fx) {
        body.appendChild(el('div', { class: 'fx-row' }, [
          Game.UI.icon(fx.icon, 48),
          el('div', {}, [
            el('b', {}, [fx.name]),
            el('div', { class: 'smallfont' }, [fx.text]),
            el('div', { class: 'tinyfont fx-lasts' }, [fx.lasts])
          ])
        ]));
      });
    });
  }

  // The icons of one side ('hero' or 'monster'): one button that explains them all. Null when nothing is in effect.
  function effectRow(battle, side) {
    var all = effectsOf(battle, side);
    var shown = all.filter(function (fx) { return !fx.bar; });
    if (!shown.length) return null;
    var title = side === 'hero' ? 'Effects on you' : 'Effects on ' + Game.Battle.theName(battle.monster, true);
    var wide = shown.length > EFFECTS_SHOWN ? EFFECTS_SHOWN - 1 : EFFECTS_SHOWN; // the number takes a place too
    function more(limit, cls) {
      return shown.length > limit ? el('span', { class: 'fx-more ' + cls }, ['+' + (shown.length - limit)]) : null;
    }
    return el('button', {
      class: 'fx-list',
      title: title,
      'aria-label': title + ': ' + shown.map(function (fx) {
        return fx.name + (fx.turns !== null ? ', ' + fx.turns + (fx.turns === 1 ? ' turn' : ' turns') : fx.label.length > 1 ? ', ' + fx.label : '');
      }).join('; '),
      onclick: function () { openEffects(title, all); }
    }, shown.slice(0, wide).map(function (fx, i) {
      var label = fx.turns !== null ? String(fx.turns) : fx.label;
      return el('span', { class: 'fx ' + (fx.good ? 'fx-good' : 'fx-bad') + (i >= EFFECTS_SHOWN_FLAT ? ' fx-wide' : ''), 'data-fx': fx.id }, [
        Game.UI.icon(fx.icon), label ? el('b', {}, [label]) : null
      ]);
    }).concat(more(wide, 'fx-wide'), more(EFFECTS_SHOWN_FLAT, 'fx-flat')));
  }

  // The stage with its plate filled in, or null for the old layout (also if anything goes wrong).
  function battleStage(battle, c) {
    try {
      if (!Game.UI.BattleScene) return null;
      var stage = Game.UI.BattleScene.element(battle, c);
      if (!stage) return null;
      var m = battle.monster;
      stage.plateHost.innerHTML = '';
      stage.plateHost.appendChild(el('div', { class: 'bscene-panel bscene-plate' }, [
        el('div', { class: 'bscene-name' }, [
          el('div', {}, [el('b', {}, [m.name]), ' ', el('span', {}, ['Level ' + m.level + monsterTag(m)])]),
          actionInfoGlyph(function () { openMonsterInfo(m); }, 'About ' + m.name)
        ]),
        battleBar('HP', 'hp', m.hp, m.hpMax),
        battleBar('Energy', 'energy', m.energy, m.energyMax),
        arenaRoundLine(battle),
        nextMoveLine(battle),
        el('div', { class: 'fx-line' }, [effectRow(battle, 'monster'), weatherSign(battle)])
      ]));
      return stage;
    } catch (e) {
      return null;
    }
  }

  // A small button that hides the browser's bars, or null where the browser can't (iPhones). Full screen
  // stays on after the fight; the phone's back gesture or the same button ends it.
  function fullScreenButton() {
    var page = document.documentElement;
    if (!document.fullscreenEnabled || !page || !page.requestFullscreen) return null;
    var button = el('button', {
      class: 'bscene-full',
      onclick: function () {
        var asked = document.fullscreenElement ? document.exitFullscreen() : page.requestFullscreen({ navigationUI: 'hide' });
        if (asked && asked.then) asked.then(label, function () { notify('Your browser does not allow full screen here.'); });
      }
    }, []);
    function label() {
      button.title = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
      button.setAttribute('aria-label', button.title);
    }
    label();
    return button;
  }

  function trialNames(ids) {
    return ids.map(function (id) { return Game.Arena.getTrial(id).name; }).join(', ');
  }

  // In the Colosseum: which round it is, and how much harder the enemy hits by now.
  function arenaRoundLine(battle) {
    if (!battle.arena || !Game.Arena || battle.phase !== 'active') return null;
    var rage = Game.Arena.impatienceAt(battle.round + 1);
    var run = Game.Arena.run();
    var trials = run ? trialNames(run.trials) : '';
    return el('div', {}, ['Round ' + (battle.round + 1) + (trials ? ' · ' + trials : '') +
      (rage > 1 ? '. The crowd has lost patience: +' + Math.round((rage - 1) * 100) + '% damage' : '')]);
  }

  // Puts each ⓘ in one cell with the button before it, so the scene's two-column grid lines up.
  function pairInfoGlyphs(nodes) {
    var cells = [];
    nodes.forEach(function (node) {
      if (node.className === 'info-btn' && cells.length) cells[cells.length - 1].appendChild(node);
      else cells.push(el('span', { class: 'bscene-cell' }, [node]));
    });
    return cells;
  }

  // The battle log over the scene. It opens at the newest lines and scrolls back to the start of the
  // fight; a tap opens it in a large window.
  function battleMessages(battle, note) {
    var count = battle.log.length;
    if (battleShown.battle !== battle) battleShown = { battle: battle, from: 0, to: count, up: 0 };
    else if (count > battleShown.to) battleShown = { battle: battle, from: battleShown.to, to: count, up: 0 };
    function lines(from, to) {
      return battle.log.slice(from, to).map(function (line) { return el('span', {}, [line]); });
    }
    var first = Math.max(battleShown.from, count - 5), newest = lines(first, count);
    if (note) newest.push(el('span', { class: 'req-bad' }, [note]));
    var box = el('div', {
      class: 'bscene-messages' + (first ? ' bscene-more' : ''),
      title: 'Scroll for earlier messages, or tap for a larger window',
      onclick: function () {
        battlePanel = battlePanel === 'log' ? null : 'log';
        refreshBattleScreen();
      }
    }, [
      first ? el('div', { class: 'bscene-earlier' }, lines(0, first)) : null,
      el('div', { 'aria-live': 'polite' }, newest)
    ]);
    box.addEventListener('scroll', function () {
      battleShown.up = box.scrollHeight - box.clientHeight - box.scrollTop;
    });
    return box;
  }

  // The box is as high as this round's lines, at least three, plus an edge of the line before them. It keeps
  // its place while a list opens or closes.
  function fitBattleMessages() {
    var box = document.querySelector && document.querySelector('.bscene-messages');
    if (!box || !box.style || !box.lastChild.offsetHeight || !window.getComputedStyle) return;
    var up = battleShown.up, css = window.getComputedStyle(box), em = parseFloat(css.fontSize);
    var pad = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
    box.style.height = box.firstChild === box.lastChild ? 'auto'
      : Math.ceil(Math.max(box.lastChild.offsetHeight, em * 3.6) + em * 0.9 + pad) + 'px';
    box.scrollTop = box.scrollHeight - box.clientHeight - up;
  }
  if (window.addEventListener) window.addEventListener('resize', fitBattleMessages);

  function battleLogWindow(logPanel) {
    var simpleBox = el('input', { type: 'checkbox' });
    simpleBox.checked = Game.UI.BattleScene.isSimple();
    simpleBox.addEventListener('change', function () { Game.UI.BattleScene.setSimple(simpleBox.checked); });
    return el('div', { class: 'bscene-panel bscene-log' }, [
      logPanel,
      el('div', { class: 'bscene-log-foot' }, [
        el('label', { class: 'bscene-simple' }, [simpleBox, 'Simple graphics']),
        el('button', { class: 'button', onclick: function () { closeBattleItems(); } }, ['Close'])
      ])
    ]);
  }

  // Makes the containers for the hero's side: vitality, commands and the open list.
  function battleContainers(v) {
    var battle = v.battle, stage = v.stage, layout = v.layout;
    // ---- Left: "Your Vitality" (archived layout, New_Player_Guide.md "Battling") ----
    var left = stage ? layout : el('div', { class: 'battle-left' });
    if (!stage) left.appendChild(el('div', { class: 'tcat2' }, ['Your Vitality']));
    var vit = el('div', { class: stage ? 'bscene-panel bscene-hero' : 'panel' });
    // Over a scene the commands are a menu and the lists open next to it; otherwise all of it is one panel.
    var controls = stage ? el('div', { class: 'bscene-panel bscene-menu' }) : vit;
    var acted = battleShown.battle === battle && battle.log.length > battleShown.to;
    var lists = stage ? el('div', { class: 'bscene-panel bscene-list' + (acted && !Game.UI.BattleScene.isStill() ? ' bscene-wait' : '') }) : vit;
    v.left = left;
    v.vit = vit;
    v.controls = controls;
    v.lists = lists;
  }

  // The hero's name, bars and effects.
  function heroPanel(v) {
    var battle = v.battle, c = v.c, over = v.over, stage = v.stage, vit = v.vit;
    if (stage) vit.appendChild(el('div', { class: 'bscene-name' }, [el('b', {}, [c.name]), el('span', {}, ['Level ' + c.level])]));
    var full = stage && fullScreenButton();
    if (full) vit.appendChild(full);
    vit.appendChild(battleBar('HP', 'hp', c.hitPoints, c.hitPointsMax));
    vit.appendChild(battleBar('Energy', 'energy', c.energy, c.energyMax));
    var xpNeeded = Game.Character.xpNeededForNext(c);
    var xpInto = Game.Character.xpIntoCurrentLevel(c);
    // F1 balance-to-100: at BALANCE.LEVEL_CAP both are 0 — battleBar's default text ("0 / 0 XP")
    // would read as nonsense at the cap, so pass an explicit "MAX LEVEL" label instead.
    var xpBar = battleBar('XP', 'xp', xpInto, xpNeeded, c.level >= BALANCE.LEVEL_CAP ? 'MAX LEVEL' : null);
    if (!stage) vit.appendChild(xpBar);
    // Yellow Fear bar only when feared (archived: New_Player_Guide.md "There may be a fourth
    // (yellow) bar which tells how much Fear you have").
    var fearLv = Game.Battle.fearLevels(battle);
    if (fearLv > 0) {
      var fearText = '-' + (fearLv * 10) + '% stats' + (Game.Battle.isOverwhelmed(battle) ? ', overwhelmed' : ''); // SPEC-FEAR-OVERWHELM §1
      vit.appendChild(battleBar('Fear', 'fear', fearLv * 10, 100, fearText));
    }
    if (c.fury > 0) {
      // v1.4 P4 (G3): make the Limit Break trade-off legible right on the meter that pays for it —
      // spending a streak sacrifices this same +N% XP bonus on every future win of the streak.
      var lbHint = Game.Battle.getLimitBreak(c);
      var furyLine = 'Fury: ' + c.fury + ' (+' + c.fury + '% XP)';
      if (lbHint && !stage) { // over a scene the menu shows when it is ready
        furyLine += (c.fury >= BALANCE.LB_FURY_MIN) ? ' — ' + lbHint.name + ' ready!' : ' — ' + lbHint.name + ' at Fury ' + BALANCE.LB_FURY_MIN;
      }
      vit.appendChild(el('div', { class: 'smallfont mt4' }, [furyLine]));
    }

    var effects = effectRow(battle, 'hero');
    if (effects) vit.appendChild(effects);
  }

  // The bound companion's bar and what it is doing.
  function companionPanel(v) {
    var battle = v.battle, c = v.c, over = v.over, run = v.run, stage = v.stage, vit = v.vit;
    // ---- Companion (v1.9.1, docs/SPEC-COMPANION-SYSTEM.md §7): the bound ally shares the
    // "Your Vitality" panel — it fights beside you. [invented]; guarded so a companion-less fight
    // (and the fakedom test harness, which binds none) renders nothing at all.
    if (battle.companion && battle.companion.def) {
      var comp = battle.companion;
      if (!stage) {
        vit.appendChild(el('div', { class: 'mt8', style: 'display:flex; align-items:center; gap:6px;' }, [
          Game.UI.icon(comp.kindId, 48),
          el('span', { class: 'statbar-label' }, [comp.def.name])
        ]));
      }
      vit.appendChild(battleBar('Ally', 'companion', comp.hp, comp.hpMax));
      var compNote;
      if (comp.hp <= 0) {
        compNote = 'Destroyed — bind a new elemental to summon one again' + rebindCostText(run, c) + '.';
      } else if (Game.Companion && Game.Companion.isSuppressed && Game.Companion.isSuppressed(battle)) {
        compNote = 'Overwhelmed — it cannot act while you are this outmatched.';
      } else if (Game.Companion && Game.Companion.tauntActive(battle)) {
        compNote = "Guarding you — drawing the enemy's attacks onto itself."; // an icon in the row of effects says it over a scene
      } else {
        var roleBlurb = { healer: 'mends your wounds', tank: 'shields you', support: 'sharpens your magic', dps: 'sears the enemy' };
        compNote = comp.def.element + ' elemental — ' + (roleBlurb[comp.def.role] || 'fights at your side') + ' each round.';
      }
      // Over a scene only what the picture can't show.
      if (!stage || comp.hp <= 0 || /^Overwhelmed/.test(compNote)) vit.appendChild(el('div', { class: 'tinyfont mt4' }, [compNote]));
    } else if (run && !over && run.companions > 0) {
      vit.appendChild(el('div', { class: 'tinyfont mt4' }, ['Your companion fell. You can bind a new one' + rebindCostText(run, c) + '.']));
    }
  }

  // Attack, Item, Defend and Escape.
  function actionButtons(v) {
    var battle = v.battle, c = v.c, over = v.over, canAct = v.canAct, run = v.run, stage = v.stage;
    // ---- Action icons: Attack (sword) / Item (bag) / Defend (shield) / Escape (tornado) —
    // original terminology plus Feature C's Defend action ----
    var attackCost = Game.Battle.actionCost(battle, BALANCE.ATTACK_ENERGY_COST);
    var defendCost = Game.Battle.actionCost(battle, BALANCE.DEFEND_ENERGY_COST);
    var canDefend = !over && canAct && c.energy >= defendCost;
    // Fix #6: canAct (js/core/battle.js) is just `energy > 0`; when it's false the core's "out of
    // Energy — you can only flee or fall" message (battle.js attack()/useItem()) never surfaces
    // because the disabled buttons prevent the calls that would log it. Reuse the exact wording
    // for the disabled buttons' title AND a visible note (below).
    var outOfEnergyMsg = 'You are out of Energy — you can only flee or fall.';
    var actionNodes = [
      el('button', {
        class: 'button battle-action',
        'data-tip': 'attack',
        title: (!over && !canAct) ? outOfEnergyMsg : 'Attack with your equipped weapon (' + attackCost + ' Energy)',
        disabled: (over || !canAct) ? 'disabled' : null,
        onclick: function () {
          Game.Battle.attack();
          Game.persist();
          refreshBattleScreen();
        }
      }, [stage ? 'Attack' : '🗡 Attack']),
      actionInfoGlyph(function () { openAttackInfo(c, battle); }, 'About Attack'),
      el('button', {
        class: 'button battle-action',
        'data-tip': 'item',
        title: (!over && !canAct) ? outOfEnergyMsg : 'Use a combat item',
        disabled: (over || !canAct) ? 'disabled' : null,
        onclick: function () {
          battlePanel = battlePanel === 'items' ? null : 'items';
          refreshBattleScreen();
        }
      }, [stage ? 'Items' : '👜 Item']),
      el('button', {
        class: 'button battle-action',
        'data-tip': 'defend',
        title: 'Halve the next hit (' + defendCost + ' Energy)',
        disabled: !canDefend ? 'disabled' : null,
        onclick: function () {
          Game.Battle.defend();
          Game.persist();
          refreshBattleScreen();
        }
      }, [stage ? 'Defend' : '🛡 Defend']),
      actionInfoGlyph(function () { openDefendInfo(battle); }, 'About Defend'),
      el('button', {
        class: 'button battle-action',
        // Feature A (user-directed): Escape can fail — the title shows the live percentage
        // (fleeChance is always attemptable, even at 0 Energy — Energy.md).
        'data-tip': 'escape',
        title: 'Escape (' + Math.round(Game.Battle.fleeChance(battle) * 100) + '%)' + (run ? ' — ends your Colosseum run' : battle.trip ? ' — ends your trip' : ''),
        disabled: over ? 'disabled' : null,
        onclick: function () {
          Game.Battle.flee();
          Game.persist();
          refreshBattleScreen();
        }
      }, [(stage ? '' : '🌪 ') + 'Escape (' + Math.round(Game.Battle.fleeChance(battle) * 100) + '%)' + (run ? ' — ends run' : battle.trip ? ' — ends trip' : '')])
    ];
    v.outOfEnergyMsg = outOfEnergyMsg;
    v.actionNodes = actionNodes;
  }

  // Adds Oils and, over a scene, Techniques to the commands.
  function menuCommands(v) {
    var battle = v.battle, c = v.c, over = v.over, canAct = v.canAct, stage = v.stage, controls = v.controls, actionNodes = v.actionNodes, outOfEnergyMsg = v.outOfEnergyMsg;
    // Commands whose list is open get the "active" mark.
    var opens = { items: actionNodes[2] };
    if (Game.Elements && Game.Elements.oils(c).length) {
      var oiling = Game.Elements.oilsAllowed(battle);
      opens.oils = el('button', {
        class: 'button battle-action',
        title: oiling.ok ? 'Coat your weapon with an oil (takes no turn)' : oiling.message,
        disabled: (over || !oiling.ok) ? 'disabled' : null,
        onclick: function () {
          battlePanel = battlePanel === 'oils' ? null : 'oils';
          refreshBattleScreen();
        }
      }, [stage ? 'Oils' : '🧪 Oils']);
      actionNodes.splice(3, 0, opens.oils);
    }
    if (stage) {
      var slotted = c.techSets.some(function (s) { return s.some(function (id) { return !!id; }); });
      opens.techs = el('button', {
        class: 'button battle-action',
        'data-tip': slotted && canAct ? 'tech-menu' : null,
        title: slotted ? 'Use one of your techniques' : 'You have no techniques in your sets yet',
        disabled: (over || !slotted) ? 'disabled' : null,
        onclick: function () {
          battlePanel = battlePanel === 'techs' ? null : 'techs';
          refreshBattleScreen();
        }
      }, ['Techniques']);
      actionNodes.splice(2, 0, opens.techs);
      if (opens[battlePanel]) opens[battlePanel].className += ' active';
    } else {
      controls.appendChild(el('div', { class: 'battle-actions mt8' }, actionNodes));
    }

    // Fix #6 (visible half): the tooltip alone is easy to miss, so also render the same
    // explanation as a small note near the action buttons whenever the player is stuck.
    if (!over && !canAct && !stage) {
      controls.appendChild(el('div', { class: 'tinyfont req-bad mt4' }, [outOfEnergyMsg]));
    }
    v.opens = opens;
  }

  // The open bag or oil list.
  function itemList(v) {
    var battle = v.battle, c = v.c, over = v.over, canAct = v.canAct, run = v.run, lists = v.lists, opens = v.opens;
    // ---- Combat item list (bag) ----
    if (battlePanel === 'items' && !over) {
      var itemList = el('div', { class: 'mt4' });
      var usable = c.inventory.filter(function (id) {
        var item = Game.Inventory.getItem(id);
        return item && item.combatUsable;
      });
      // One row per item with its amount; a Colosseum run counts only the supplies brought along.
      var stacks = stackItems(usable);
      if (run) {
        stacks.forEach(function (stack) { stack.count = Game.Arena.suppliesLeft(stack.id); });
        stacks = stacks.filter(function (stack) { return stack.count > 0; });
      }
      if (stacks.length === 0) {
        itemList.appendChild(el('div', { class: 'tinyfont' }, [run ? 'No supplies left.' : 'No combat-usable items.']));
      } else {
        stacks.forEach(function (stack) {
          var item = stack.item;
          itemList.appendChild(el('div', { class: 'stat-row' }, [
            el('span', { class: 'tinyfont', style: 'flex:1 1 auto;' }, [item.name + (run || stack.count > 1 ? ' x' + stack.count : '')]),
            actionInfoGlyph(function () { Game.Infobox.open(item, c); }, 'About ' + item.name),
            el('button', {
              class: 'button',
              disabled: !canAct ? 'disabled' : null,
              'data-tip': item.heal ? 'use-heal' : null,
              onclick: function () {
                Game.Battle.useItem(stack.id);
                battlePanel = null;
                Game.persist();
                refreshBattleScreen();
              }
            }, ['Use'])
          ]));
        });
      }
      lists.appendChild(itemList);
    }

    if (battlePanel === 'oils' && !over && opens.oils) lists.appendChild(oilList(battle, c));
  }

  // "a sword" for "a sword in your main hand": the list has little room, and the tooltip and message say it in full.
  function shortNeed(missing) {
    return missing.replace(/ (in your main hand|worn on your body)$/, '').replace('Shield equipped in your offhand', 'Shield');
  }

  // The tabs and slots of the three technique sets.
  function techList(v) {
    var c = v.c, over = v.over, canAct = v.canAct, stage = v.stage, lists = v.lists, outOfEnergyMsg = v.outOfEnergyMsg;
    // ---- Equipped tech sets (3 tabs x 8 slots, click icon to cast) ----
    var techTabs = el('div', { class: 'techset-tabs mt8' });
    for (var t = 0; t < 3; t++) {
      (function (tabIdx) {
        techTabs.appendChild(el('span', {
          class: 'infobox-tab' + (battleActiveSet === tabIdx ? ' active' : ''),
          onclick: function () { battleActiveSet = tabIdx; refreshBattleScreen(); }
        }, ['Set ' + (tabIdx + 1)]));
      })(t);
    }
    var showTechs = !stage || (battlePanel === 'techs' && !over);
    if (showTechs) lists.appendChild(techTabs);

    var techGrid = el('div', { class: 'techset-grid' });
    var set = c.techSets[battleActiveSet];
    for (var s = 0; s < 8; s++) {
      (function (slotIdx) {
        var slottedId = set[slotIdx];
        var tech = slottedId ? getTechById(slottedId) : null;
        // v1.6 P1 (CB-4, SPEC-V1.6-REBALANCE.md §6): a Rod-discounted offensive tech may be
        // affordable below its listed energyCost — check/display the SAME effective cost
        // useTech will actually charge, so "castable" and the shown cost never disagree with
        // what happens on click.
        var techCost = tech ? Game.Battle.effectiveTechEnergyCost(c, tech) : 0;
        var gearMissing = tech ? Game.Battle.techGearMissing(c, tech) : null; // docs/SPEC-MATCHING-WEAPONS.md
        var castable = tech && !over && canAct && c.energy >= techCost && !gearMissing;
        // Fix #6: techs are also gated by canAct — explain why a tech is unusable when the
        // player is simply out of Energy, same wording as the Attack/Item buttons above.
        // v1.8 P4 (Task A, D2): techDisplayName disambiguates the Curse tech from the Curse
        // status; techEffectSummary appends the new buff/debuff/gate/goldSteal fields to the
        // tooltip so a hovered battle-grid slot is self-explanatory without opening the infobox.
        var slotSummary = tech ? techEffectSummary(tech) : '';
        var slotTitle = tech
          ? gearMissing ? (techDisplayName(tech) + ' — needs ' + gearMissing)
          : ((!over && !canAct) ? (techDisplayName(tech) + ' — ' + outOfEnergyMsg) : (techDisplayName(tech) + ' (' + techCost + ' energy)' + (slotSummary ? ' — ' + slotSummary : '')))
          : 'Empty slot';
        if (stage && !tech) return; // the list over a scene has names, so it needs no empty places
        var slotChildren = [tech ? techIcon(tech) : el('span', { class: 'tinyfont' }, ['—'])];
        if (stage) {
          slotChildren.push(el('span', { class: 'bscene-tech-name' }, [techDisplayName(tech),
            gearMissing ? el('span', { class: 'bscene-tech-needs' }, ['needs ' + shortNeed(gearMissing)]) : null]));
          slotChildren.push(el('span', { class: 'bscene-tech-cost', title: 'Energy' }, [String(techCost)]));
        }
        if (tech) {
          slotChildren.push(el('span', {
            class: 'info-btn tech-slot-info',
            title: 'About ' + techDisplayName(tech),
            onclick: function (ev) {
              if (ev && ev.stopPropagation) ev.stopPropagation();
              Game.Infobox.openTech(tech, c);
            }
          }, ['ⓘ']));
        }
        var slot = el('div', {
          class: 'tech-slot' + (tech ? ' filled' : '') + (castable ? ' castable' : ''),
          title: slotTitle,
          'data-tip': castable ? (tech.effect === 'damage' ? 'tech tech-attack' : 'tech') : null,
          onclick: function () {
            if (!tech || over || !canAct) return;
            Game.Battle.useTech(tech.id);
            Game.persist();
            refreshBattleScreen();
          },
          ondblclick: function () { if (tech) Game.Infobox.openTech(tech, c); }
        }, slotChildren);
        techGrid.appendChild(slot);
      })(s);
    }
    if (showTechs) {
      if (stage && !techGrid.children.length) techGrid.appendChild(el('div', { class: 'smallfont' }, ['This set is empty.']));
      lists.appendChild(techGrid);
    }
  }

  // The Limit Break button, for classes that have one.
  function limitBreak(v) {
    var battle = v.battle, c = v.c, over = v.over, stage = v.stage, controls = v.controls, actionNodes = v.actionNodes;
    // ---- Limit Break (v1.4 P4, G3 — docs/SPEC-V1.4-GAMEPLAY.md §5) ----
    // Visible only when the character's class LINE grants one (Game.Battle.getLimitBreak reads
    // Game.Classes.baseClassIdsObtained — a classless character never sees this button at all);
    // enabled only once charged (Fury >= BALANCE.LB_FURY_MIN) and not yet spent this battle. The
    // label always shows the live Fury count so the fury-vs-XP trade stays legible even before
    // it's charged.
    var lb = Game.Battle.getLimitBreak(c);
    if (lb) {
      var lbCharged = !over && (c.fury || 0) >= BALANCE.LB_FURY_MIN && !battle.limitBreakUsed;
      var limitNodes = [
        el('button', {
          class: 'button battle-action',
          title: battle.limitBreakUsed
            ? lb.name + ' already unleashed this battle.'
            : lb.name + ' — consumes your whole Fury streak (needs ' + BALANCE.LB_FURY_MIN + '+; costs 0 Energy)',
          disabled: !lbCharged ? 'disabled' : null,
          onclick: function () {
            Game.Battle.limitBreak();
            Game.persist();
            refreshBattleScreen();
          }
        }, [(stage ? '' : '⚔ ') + lb.name + ' (Fury: ' + (c.fury || 0) + ')']),
        actionInfoGlyph(function () { openLimitBreakInfo(c, lb); }, 'About ' + lb.name)
      ];
      if (stage) {
        if (lbCharged) limitNodes[0].className += ' bscene-limit';
        limitNodes[0].textContent = lb.name;
        actionNodes.splice(actionNodes.length - 1, 0, limitNodes[0], limitNodes[1]);
      } else {
        controls.appendChild(el('div', { class: 'mt8 battle-limit' }, limitNodes));
      }
    }
  }

  // Puts the commands, lists and vitality panel into the layout.
  function placeHeroSide(v) {
    var battle = v.battle, over = v.over, canAct = v.canAct, stage = v.stage, layout = v.layout, left = v.left, vit = v.vit, controls = v.controls, lists = v.lists, opens = v.opens, actionNodes = v.actionNodes, outOfEnergyMsg = v.outOfEnergyMsg;
    if (stage) pairInfoGlyphs(actionNodes).forEach(function (cell) { controls.appendChild(cell); });

    if (stage) {
      layout.appendChild(battleMessages(battle, !over && !canAct ? outOfEnergyMsg : null));
      if (!over) {
        layout.appendChild(controls);
        if (battlePanel === 'techs' || battlePanel === 'items' || (battlePanel === 'oils' && opens.oils)) layout.appendChild(lists);
      }
    }
    left.appendChild(vit);
    if (!stage) layout.appendChild(left);
  }

  // The monster's side; returns where the outcome and log go.
  function monsterPanel(v) {
    var battle = v.battle, m = v.m, over = v.over, run = v.run, stage = v.stage, layout = v.layout;
    // ---- Right: monster panel on the battlefield background ----
    var right = stage ? layout : el('div', { class: 'battle-right' });
    var field = el('div', { class: 'battlefield' });
    field.appendChild(el('div', { style: 'display:flex; align-items:center; gap:6px;' }, [
      Game.UI.icon(m.id, 48),
      el('span', {}, [
        el('b', { class: 'orangetext' }, [m.name]),
        el('span', { class: 'smallfont' }, [' — Level ' + m.level + monsterTag(m)])
      ])
    ]));
    field.appendChild(el('div', { class: 'smallfont mt4' }, [m.desc]));
    field.appendChild(el('div', { class: 'mt8' }, [battleBar('HP', 'hp', m.hp, m.hpMax)]));
    field.appendChild(battleBar('Energy', 'energy', m.energy, m.energyMax));
    var effects = effectRow(battle, 'monster');
    if (effects) field.appendChild(effects);
    var nextLine = nextMoveLine(battle);
    if (nextLine) field.appendChild(nextLine);
    monsterElementRows(m).forEach(function (row, i) {
      field.appendChild(el('div', { class: 'tinyfont' + (i ? '' : ' mt4') }, [row[0] + ': ' + row[1]]));
    });
    if (run && !over) {
      // battle.round counts finished rounds; show the one being played.
      field.appendChild(el('div', { class: 'smallfont mt4' }, ['Round ' + (battle.round + 1)]));
      var rage = Game.Arena.impatienceAt(battle.round + 1);
      if (rage > 1) {
        field.appendChild(el('div', { class: 'smallfont orangetext' }, [
          'The crowd has lost patience: +' + Math.round((rage - 1) * 100) + '% damage'
        ]));
      }
    }
    if (!stage) right.appendChild(field); // the plate shows all of this over a scene
    return right;
  }

  // What a won fight paid: [icon, amount, word] each; an amount of 0 is left out.
  function rewardRow(rewards) {
    return el('div', { class: 'reward-row smallfont mt4' }, rewards.filter(function (r) { return r[1]; }).map(function (r) {
      return el('span', { class: 'amount' }, [Game.UI.amountIcon(r[0]), el('strong', {}, [String(r[1])]), ' ' + r[2]]);
    }));
  }

  // Skill XP as a small table: one skill per cell, so names and numbers line up.
  function appendSkillXp(outcome, skillXp) {
    var names = Object.keys(skillXp || {});
    if (!names.length) return;
    outcome.appendChild(el('div', { class: 'smallfont skill-gains-title' }, ['Skill XP']));
    outcome.appendChild(el('div', { class: 'skill-gains smallfont' }, names.map(function (n) {
      return el('span', { class: 'skill-gain' }, [el('span', {}, [n]), ' ', el('strong', {}, ['+' + skillXp[n]])]);
    })));
  }
  S.rewardRow = rewardRow;
  S.appendSkillXp = appendSkillXp;

  // Victory: rewards and loot. Returns the list of things to drop for room, or null.
  function victoryReport(outcome, v) {
    var battle = v.battle, c = v.c;
    var dropList = null;
    outcome.appendChild(el('div', {}, [el('b', {}, ['Victory!'])]));
    var r = battle.rewards;
    if (r && !r.cutoff) {
      outcome.appendChild(rewardRow([
        ['xp', r.xp, 'XP'], ['gold', r.gold, 'gold'], ['ap', r.ap, 'AP'],
        ['shard', r.shards, r.shards === 1 ? 'Anima Shard' : 'Anima Shards']
      ]));
      appendSkillXp(outcome, r.skillXp);
    } else {
      // v1.4 P2 (G1): AP is a kills-only currency awarded on EVERY win, including a
      // win past the XP/loot cutoff ("a kill is a kill") — shown here even though XP/gold/loot are cut.
      outcome.appendChild(el('div', { class: 'smallfont mt4' }, [Game.UI.amountText('This monster was too far below your level — no rewards.' +
        (r && r.ap ? ' +' + r.ap + ' AP' : ''))]));
    }
    if (battle.pendingLoot || battle.pendingStolenLoot) {
      var lootRow = el('div', { class: 'mt8', style: 'display:flex; align-items:center; gap:4px; flex-wrap:wrap;' });
      if (battle.pendingLoot) {
        var lootItem = Game.Inventory.getItem(battle.pendingLoot);
        lootRow.appendChild(el('span', { class: 'loot-entry' }, [
          Game.UI.icon(battle.pendingLoot, 48),
          el('span', { class: 'loot-icon', title: lootItem ? lootItem.name : battle.pendingLoot }, ['🎁 ' + (lootItem ? lootItem.name : battle.pendingLoot) + ' '])
        ]));
      }
      if (battle.pendingStolenLoot) {
        // v1.2 Phase 1 item 4 (Thievery): a distinct icon/label for the bonus stolen item.
        var stolenItem = Game.Inventory.getItem(battle.pendingStolenLoot);
        lootRow.appendChild(el('span', { class: 'loot-entry' }, [
          Game.UI.icon(battle.pendingStolenLoot, 48),
          el('span', { class: 'loot-icon', title: stolenItem ? stolenItem.name : battle.pendingStolenLoot }, ['🗝️ ' + (stolenItem ? stolenItem.name : battle.pendingStolenLoot) + ' '])
        ]));
      }
      lootRow.appendChild(el('button', {
        class: 'button',
        'data-tip': 'loot',
        onclick: function () {
          var res = Game.Battle.claimLoot();
          if (!res.ok) notify(res.message);
          Game.persist();
          refreshBattleScreen();
        }
      }, ['Loot']));
      outcome.appendChild(lootRow);
      dropList = renderLootRoom(outcome, battle, c);
    }
    // docs/SPEC-HUNTERS-NOTES.md section 5: what this win added to the notes
    if (battle.notesNews && battle.notesNews.length) {
      outcome.appendChild(el('div', { class: 'smallfont mt4 notes-news' }, [el('b', {}, ['Hunter\'s Notes'])].concat(
        battle.notesNews.map(function (line) { return el('div', {}, [Game.UI.amountText(line)]); }))));
    }
    return dropList;
  }

  // The button that leaves a finished fight.
  function continueButton(outcome, v) {
    var battle = v.battle;
    outcome.appendChild(el('div', { class: 'mt8' }, [
      el('button', {
        class: 'button',
        onclick: function () {
          // Fix #4b: js/core/battle.js endBattle() discards pendingLoot/pendingStolenLoot with
          // no warning, and uniques are monster-drop-only (never in shops/recipes) — so a missed
          // claim can be unrecoverable. Confirm before forfeiting.
          if (battle.pendingLoot || battle.pendingStolenLoot) {
            var forfeitNames = [];
            if (battle.pendingLoot) {
              var forfeitLoot = Game.Inventory.getItem(battle.pendingLoot);
              forfeitNames.push(forfeitLoot ? forfeitLoot.name : battle.pendingLoot);
            }
            if (battle.pendingStolenLoot) {
              var forfeitStolen = Game.Inventory.getItem(battle.pendingStolenLoot);
              forfeitNames.push(forfeitStolen ? forfeitStolen.name : battle.pendingStolenLoot);
            }
            if (!window.confirm('You still have unclaimed loot (' + forfeitNames.join(', ') + ') — leaving now forfeits it forever. Continue?')) return;
          }
          Game.Battle.endBattle();
          battlePanel = null;
          Game.persist();
          navigate(battleReturnScreen);
        }
      }, ['Continue'])
    ]));
  }

  // How the fight ended: the Colosseum's panel, or victory, defeat or escape.
  function outcomePanel(v, right) {
    var battle = v.battle, over = v.over, run = v.run, stage = v.stage;
    // ---- Outcome panel (win/loss/fled/monsterFled) ----
    if (over && run) {
      var summary = el('div', { class: (stage ? 'bscene-panel bscene-outcome' : 'panel mt8') + ' arena-outcome' });
      renderArenaOutcome(summary, battle, run);
      right.appendChild(summary);
    } else if (over) {
      var outcome = el('div', { class: stage ? 'bscene-panel bscene-outcome' : 'panel mt8' });
      var dropList = null;
      if (battle.phase === 'won') {
        dropList = victoryReport(outcome, v);
      } else if (battle.phase === 'lost') {
        outcome.appendChild(el('div', {}, [el('b', { class: 'req-bad' }, ['Defeat...'])]));
        outcome.appendChild(el('div', { class: 'smallfont mt4' }, [
          'You get nothing from this battle, lose ' + Math.round(BALANCE.DEATH_GOLD_FRACTION * 100) + '% of the gold you carry, and your Fury resets. ' +
          'Now and then you also lose an item from your pack, or a Haunting halves your healing until a Spirit Shrine cleanses it. ' +
          'What is in your Vault is always safe.'
        ]));
      } else if (battle.phase === 'monsterFled') {
        outcome.appendChild(el('div', {}, [el('b', {}, ['The enemy escaped!'])]));
        outcome.appendChild(el('div', { class: 'smallfont mt4' }, ['Its energy was spent and it fled the battle. You gain nothing.']));
      } else { // 'fled'
        outcome.appendChild(el('div', {}, [el('b', {}, ['You escaped.'])]));
        outcome.appendChild(el('div', { class: 'smallfont mt4' }, ['You live to fight another day. Your Fury has reset.' + (battle.trip ? ' Your trip is over, but you keep what you found.' : '')]));
      }
      continueButton(outcome, v);
      if (dropList) outcome.appendChild(dropList);
      right.appendChild(outcome);
    }
  }

  // The whole battle log, one line each.
  function battleLogPanel(v) {
    var battle = v.battle, stage = v.stage;
    // ---- Scrolling battle log ----
    var logPanel = el('div', { class: stage ? 'battle-log' : 'panel battle-log mt8' });
    battle.log.forEach(function (line) {
      logPanel.appendChild(el('div', { class: 'tinyfont' }, [line]));
    });
    return logPanel;
  }

  // Attaches the finished screen to the page.
  function attachBattle(root, v, right, logPanel) {
    var battle = v.battle, stage = v.stage, layout = v.layout;
    if (stage) {
      if (battlePanel === 'log') layout.appendChild(battleLogWindow(logPanel));
      root.appendChild(el('div', { class: 'bscene' }, [stage, layout]));
      setSceneMode(true);
      // Upright, the messages start under the enemy's plate, whose name may take two lines.
      [layout, stage].forEach(function (n) {
        if (!n.style || !n.style.setProperty) return;
        n.style.setProperty('--plate', stage.plateHost.offsetHeight + 'px');
        n.style.setProperty('--hero', v.vit.offsetHeight + 'px');
      });
      // On a low sideways screen full windows leave no room between them for the charge warning.
      if (window.innerHeight - stage.plateHost.offsetHeight - v.vit.offsetHeight < 84) stage.className += ' bscene-tight';
      fitBattleMessages();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBattleMessages); // the letters decide where lines break
      try { Game.UI.BattleScene.sync(battle); } catch (e) { /* the scene never breaks the screen */ }
    } else {
      right.appendChild(logPanel);
      layout.appendChild(right);
      root.appendChild(layout);
    }
  }

  function renderBattle(root) {
    var battle = Game.Battle.getBattle();
    root.innerHTML = '';
    setSceneMode(false);
    if (!battle) {
      // No active battle: bounce to the return screen instead of rendering a dead battlefield.
      navigate(battleReturnScreen);
      return;
    }
    var c = battle.player;
    var m = battle.monster;
    var over = battle.phase !== 'active';
    var canAct = Game.Battle.canAct(battle);

    var run = battle.arena && Game.Arena ? Game.Arena.run() : null;
    var title = 'Battle — ' + m.name + ' (Lv ' + m.level + ')';
    if (run) {
      title = 'Colosseum — Tier ' + run.tier + ', fight ' + (run.fightsWon + (battle.phase === 'won' ? 0 : 1)) +
        ' of ' + Game.Arena.opponents(run).length;
      if (run.trials.length) title += ' · ' + trialNames(run.trials);
    }
    // With a drawn scene the plate names the monster, so there is no title, and the parts are
    // built in the phone's reading order (bars, outcome and log, actions).
    var stage = battleStage(battle, c);
    if (!stage) {
      root.appendChild(el('div', { class: 'tcat' }, [title]));
      var sign = weatherSign(battle);
      if (sign) root.appendChild(sign);
    }

    var layout = el('div', { class: stage ? 'bscene-ui' : 'battle-layout' });

    var v = { battle: battle, c: c, m: m, over: over, canAct: canAct, run: run, stage: stage, layout: layout };
    battleContainers(v);
    heroPanel(v);
    companionPanel(v);
    actionButtons(v);
    menuCommands(v);
    itemList(v);
    techList(v);
    limitBreak(v);
    placeHeroSide(v);
    var right = monsterPanel(v);
    outcomePanel(v, right);
    var logPanel = battleLogPanel(v);
    attachBattle(root, v, right, logPanel);

    // Fix #3: css/theme.css .battle-log is a fixed-height overflow-y:auto panel rebuilt on every
    // action; a freshly-built panel scrolls to the top by default, hiding the newest line(s) below
    // the fold. Scroll to the bottom — this MUST run after root.appendChild above: a detached
    // element's scrollHeight is 0, so scrolling before attachment is a silent no-op.
    // scrollHeight/scrollTop only exist on a real browser element (fakedom's FakeNode has
    // neither), so this is wrapped defensively rather than asserted on in tests.
    try {
      logPanel.scrollTop = logPanel.scrollHeight;
    } catch (e) { /* no-op under fakedom / non-DOM test harness */ }
  }

  // Escape (js/ui/keyboard.js) closes the battle item list; false when it was not open.
  function closeBattleItems() {
    if (!battlePanel || !Game.state.battle) return false;
    battlePanel = null;
    refreshBattleScreen();
    return true;
  }

  function setBattleReturnScreen(screenName) {
    battleReturnScreen = screenName;
  }

  // Opens a fight that began on the Explore screen, with the way in between.
  function openBattle() {
    setBattleReturnScreen('explore');
    function show() { navigate('battle'); }
    if (Game.UI.Transition) Game.UI.Transition.intoBattle(show); else show();
  }

  function clearBattlePanel() {
    battlePanel = null;
  }

  S.refreshBattleScreen = refreshBattleScreen;
  S.renderBattle = renderBattle;
  S.setBattleReturnScreen = setBattleReturnScreen;
  S.openBattle = openBattle;
  S.clearBattlePanel = clearBattlePanel;
  S.closeBattleItems = closeBattleItems;
})();

window.Game = Game;
