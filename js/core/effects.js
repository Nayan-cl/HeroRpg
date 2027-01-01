// HeroRPG remake — what is in effect in a fight, for the battle screen (docs/SPEC-STATUS-EFFECTS.md). No DOM.
// Only reads the battle: no rng(), no writes. Every number comes from the battle or js/balance.js.
//
// list(battle) returns { hero: [...], monster: [...] }, most urgent first. One entry:
//   id     what it is, also for tests
//   name   as in the battle log
//   icon   id of a picture in assets/icons/
//   good   true when it helps the side that has it
//   turns  turns left, or null when it isn't counted in turns
//   label  short text on the icon instead of the turns, or ''
//   text   what it does, in one or two sentences
//   lasts  how long it stays, in words
//   bar    true when the screen already has a bar for it: only named in the window

var Game = window.Game || {};

Game.Effects = (function () {

  var ALL_FIGHT = 'For the rest of this fight';

  function pct(x) { return Math.round(x * 1000) / 10 + '%'; }

  function turnsText(n) { return n + (n === 1 ? ' turn' : ' turns') + ' left'; }

  function make(id, name, icon, good, text, more) {
    var entry = { id: id, name: name, icon: icon, good: good, turns: null, label: '', text: text, lasts: ALL_FIGHT };
    Object.keys(more || {}).forEach(function (key) { entry[key] = more[key]; });
    if (entry.turns !== null && !(more && more.lasts)) entry.lasts = turnsText(entry.turns);
    return entry;
  }

  // The same status can be there more than once. Returns lists of statuses with the same key, in order.
  function groups(statuses, key) {
    var order = [], byKey = {};
    statuses.forEach(function (st) {
      var k = key(st);
      if (!byKey[k]) { byKey[k] = []; order.push(byKey[k]); }
      byKey[k].push(st);
    });
    return order;
  }

  // Turns of a group: the longest counts, and the window names each one.
  function lasting(group) {
    var turns = group.map(function (st) { return st.turnsLeft; }).sort(function (a, b) { return b - a; });
    return {
      turns: turns[0],
      lasts: group.length === 1 ? turnsText(turns[0]) : group.length + ' at once: ' + turns.join(' and ') + ' turns left'
    };
  }

  function sum(group, field) {
    return group.reduce(function (n, st) { return n + (st[field] || 0); }, 0);
  }

  var BUFFS = {
    damage: { icon: 'status_damage_up', text: function (p) { return 'Your weapon Damage is ' + p + ' higher.'; } },
    armor: { icon: 'status_armor_up', text: function (p) { return 'Your Armor is ' + p + ' higher.'; } },
    dodge: { icon: 'status_dodge_up', text: function (p) { return 'Your Dodge works ' + pct(p) + ' better.'; } },
    double_attack: { icon: 'status_double_attack', text: function (p) { return 'Your Double Attack chance is ' + pct(p) + ' higher.'; } },
    spellpower: { icon: 'status_spellpower_up', text: function (p) { return 'Your Spell Power is ' + p + ' higher.'; } }
  };

  // ---------------- The hero ----------------

  function heroStatuses(battle) {
    var out = [];
    groups(battle.playerStatuses, function (st) { return st.type + (st.type === 'buff' ? st.name : ''); }).forEach(function (group) {
      var st = group[0];
      if (st.type === 'poison') {
        out.push(make('poison', 'Poison', 'status_poison', false,
          'You lose ' + BALANCE.POISON_DAMAGE_PER_TURN * group.length + ' HP at the end of every turn.', lasting(group)));
      } else if (st.type === 'curse') { // a second curse does not make it worse, it only lasts longer
        var turns = lasting(group).turns;
        out.push(make('curse', 'Curse', 'status_curse', false,
          'All damage you deal is ' + pct(1 - BALANCE.CURSE_DAMAGE_MULT) + ' lower.', { turns: turns, lasts: turnsText(turns) }));
      } else if (st.type === 'buff') {
        var kind = BUFFS[st.statKind || 'damage'];
        if (kind) out.push(make('buff_' + (st.statKind || 'damage'), st.name, kind.icon, true, kind.text(sum(group, 'power')), lasting(group)));
      }
    });
    return out.sort(function (a, b) { return a.good - b.good; }); // what hurts comes first; the rest keeps its order
  }

  function fear(battle) {
    var levels = Game.Battle.fearLevels(battle);
    if (levels <= 0) return [];
    return [make('fear', 'Fear', 'status_fear', false,
      'This foe is above your level. Your stats count for ' + pct(1 - Game.Battle.fearMultiplier(battle)) + ' less.' +
      (Game.Battle.isOverwhelmed(battle) ? ' It overwhelms you: its blows are ' + BALANCE.FEAR_OVERWHELM_DAMAGE_MULT + ' times as hard.' : ''),
      { bar: true })];
  }

  function haunted(c) {
    if (!Game.Character.hasAffliction || !Game.Character.hasAffliction(c, 'haunting')) return [];
    return [make('haunting', 'Haunted', 'status_haunted', false,
      'Techniques and items heal you for ' + pct(1 - BALANCE.HAUNTING_HEAL_MULT) + ' less.', { lasts: 'Until a Spirit Shrine cleanses you' })];
  }

  function guarded(battle) {
    if (!Game.Companion || !Game.Companion.tauntActive(battle)) return [];
    var comp = battle.companion;
    return [make('guarded', 'Guarded', comp.kindId, true,
      'Your ' + comp.def.name + ' takes ' + pct(BALANCE.COMPANION_TAUNT_SHARE) + ' of every normal attack aimed at you.',
      { turns: lasting(comp.statuses.filter(function (st) { return st.type === 'taunt'; })).turns })];
  }

  function coat(battle) {
    var item = Game.Elements && battle.coat ? Game.Inventory.getItem(battle.coat) : null;
    if (!item) return [];
    var v = Game.Elements.coatEffect(battle, battle.coat);
    var size = (v < 0 ? '−' : v > 0 ? '+' : '') + pct(Math.abs(v));
    return [make('coat', item.name, battle.coat, v >= 0,
      v ? 'Your weapon does ' + pct(Math.abs(v)) + (v > 0 ? ' more' : ' less') + ' damage to this foe.' : 'It makes no difference against this foe.',
      { label: size })];
  }

  // Only a Charm that has something waiting right now.
  function charm(battle) {
    var now = Game.Charms && Game.Charms.waiting ? Game.Charms.waiting(battle) : null;
    if (!now) return [];
    return [make('charm', battle.charm.name, battle.charm.id, true, now.text, { label: now.label || '', lasts: now.lasts || ALL_FIGHT })];
  }

  // Crushing Blow's build-up, from the first normal attack on (docs/SPEC-CRUSHING-BLOW.md).
  function buildUp(battle) {
    var tech = battle.buildUp ? Game.Battle.buildUpTech(battle.player) : null;
    if (!tech) return [];
    var mult = Game.Battle.techPowerMult(battle, tech);
    var more = mult === tech.powerMult ? 'Fear keeps the build-up from working.'
      : battle.buildUp >= BALANCE.BUILD_UP_MAX ? 'It is at its strongest.' : 'Every normal attack makes it stronger.';
    return [make('build_up', 'Build-up', tech.id, true,
      'Your next ' + tech.name + ' does ' + Math.round(mult * 100) + '% of your weapon Damage. ' + more,
      { label: battle.buildUp + '/' + BALANCE.BUILD_UP_MAX, lasts: 'Until ' + tech.name + ' hits' })];
  }

  function blessings(c) {
    var list = Game.Data.shrine || [];
    return (c.shrineBuffs || []).map(function (entry) {
      var def = list.filter(function (d) { return d.id === entry.id; })[0];
      return def ? make('blessing', def.name, 'status_blessing', true, def.desc,
        { lasts: entry.battlesLeft === 1 ? 'This is the last battle' : entry.battlesLeft + ' battles left, this one included' }) : null;
    }).filter(Boolean);
  }

  // ---------------- The monster ----------------

  function intent(battle) {
    var out = [];
    if (battle.charge) {
      var need = Math.round(battle.monster.hpMax * BALANCE.INTERRUPT_THRESHOLD_HP_FRAC);
      out.push(make('charge', 'Gathering force', 'status_charge', true,
        'Its charged blow does ' + battle.charge.mult + ' times normal damage. Defend halves it. ' + need +
        ' damage in one action, or a Limit Break, stops it.', { label: '!', lasts: 'Until it strikes' }));
    }
    if (battle.monsterGuard) {
      out.push(make('guard', 'Guard', 'status_guard', true,
        'Your next attack, damage technique or Limit Break does ' + pct(BALANCE.GUARDIAN_REDUCTION) + ' less damage.', { lasts: 'One action' }));
    }
    var champion = battle.monster.affix;
    if (Game.Battle.hasAffix(battle.monster, 'warded') && !battle.wardedTechUsed) {
      out.push(make('ward', champion === 'warded' ? 'Warded' : 'Ward', 'status_guard', true,
        'The first damage technique you use on it does nothing.', { lasts: 'Until you use one' }));
    }
    return out;
  }

  function monsterStatuses(battle) {
    return (battle.monster.statuses || []).filter(function (st) { return st.type === 'debuff'; }).map(function (st) {
      var turns = { turns: st.turnsLeft };
      if (st.debuffKind === 'bleed' || st.debuffKind === 'burn') {
        return make(st.debuffKind, st.name, 'status_' + st.debuffKind, false,
          'It loses ' + Game.Battle.statusTick(battle, st) + ' HP at the end of every turn.', turns);
      }
      if (st.debuffKind === 'armor') {
        return make('armor_down', st.name, 'status_armor_down', false, 'Its Armor is ' + st.applied + ' lower.', turns);
      }
      return make('damage_down', st.name, 'status_damage_down', false, 'Its Damage is ' + st.applied + ' lower.', turns);
    });
  }

  function monsterStrength(battle) {
    var m = battle.monster, out = [];
    var fired = (m.script || []).filter(function (entry) { return entry.fired; });
    function amounts(effect) {
      return fired.filter(function (entry) { return entry.effect === effect; }).map(function (entry) { return entry.amount; });
    }
    var rage = amounts('enrage').reduce(function (a, b) { return a * b; }, 1);
    var texts = [];
    if (rage > 1) texts.push('Its Damage is ' + pct(rage - 1) + ' higher.');
    if (m.behavior === 'enrage' && m.hp / m.hpMax < BALANCE.ENRAGE_HP_FRAC) texts.push('Close to death, it gathers force for a charged blow more often.');
    if (texts.length) out.push(make('enraged', 'Enraged', 'status_enraged', true, texts.join(' ')));

    var frenzy = Game.Battle.frenzyMult(battle, (battle.monsterActionsTaken || 0) + 1) - 1;
    if (frenzy > 0) {
      out.push(make('frenzy', 'Frenzy', 'status_enraged', true,
        'It hits ' + pct(frenzy) + ' harder, and more with every action it takes.', { label: '+' + pct(frenzy) }));
    }
    var armor = amounts('fortify').reduce(function (a, b) { return a + b; }, 0);
    if (armor) out.push(make('fortified', 'Fortified', 'status_armor_up', true, 'Its Armor is ' + armor + ' higher.'));
    return out;
  }

  function footing(m) {
    return m.dodgeDebuff ? [make('footing', 'Lost footing', 'status_dodge_down', false, 'Its chance to dodge is ' + pct(m.dodgeDebuff) + ' lower.')] : [];
  }

  // ---------------- Both sides ----------------

  function list(battle) {
    if (!battle || battle.phase !== 'active') return { hero: [], monster: [] };
    var c = battle.player;
    return {
      hero: [].concat(fear(battle), heroStatuses(battle), buildUp(battle), guarded(battle), coat(battle), charm(battle), haunted(c), blessings(c)),
      monster: [].concat(intent(battle), monsterStatuses(battle), footing(battle.monster), monsterStrength(battle))
    };
  }

  return { list: list };
})();

window.Game = Game;
