// Drawn battle scene (docs/SPEC-BATTLE-SCENE.md): one canvas that shows the fight the battle log
// describes. It only READS the battle — no rng, no writes, nothing saved except the "Simple
// graphics" choice. Works from file://, so it uses drawImage and compositing only.
// Decorative motion follows fixed patterns. Layout numbers here are [invented], spec §1/§3.

var Game = window.Game || {};

Game.UI = Game.UI || {};

// The ONE place scene picture paths are built (tools/build_artifact.js patches this line).
Game.UI.sceneSrc = function (file) {
  return 'assets/scenes/' + file;
};

Game.UI.BattleScene = (function () {

  var SIMPLE_KEY = 'herorpg_simple_graphics';
  var REFLECT = 0.62;   // share of a figure's height that shows on a wet floor
  var MIN_FRAME_MS = 10; // [invented] docs/SPEC-LOAD-SPEED.md; screens up to 90 Hz draw every frame
  var MIX_MS = 66;        // [invented] docs/SPEC-LOAD-SPEED.md; backdrop, glow and fog are composed this often
  var IDLE_FRAME_MS = 30; // [invented] docs/SPEC-LOAD-SPEED.md; frame spacing while nothing plays
  var images = {};      // file -> {img, ok}
  var failed = {};      // file set key -> true
  var current = null;   // the battle being shown
  var running = false;
  var lastMs = null;

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ---------- Pure parts ----------

  // Where the middle of the feet stands. [invented]
  // wide: the hero's height as a share of the screen's; the others in art pixels from the hero, so the group
  // keeps its shape on every screen. `middle` is the group's middle from the hero; it goes midway between the
  // menu and the hero's window.
  // tall: shares of the screen's width; heights in art pixels from the hero, who stands just above the menu
  // (size()), at most `low` of the screen's height down.
  var PLACES = {
    wide: { hero: 0.9, middle: 40, ally: [-62, -10], monster: [129, -13], boss: [132, 5] },
    tall: { low: 0.8, hero: 0.38, ally: [0.14, -10], monster: [0.77, -13], boss: [0.62, -13] }
  };
  // The row of the backdrop, as a share of its height, on which the hero stands. Every picture is open
  // ground there, and as far up as the monster stands; an area whose ground lies elsewhere has its own `ground`, which counts on a wide screen too. [invented]
  var GROUND = 0.8;
  // The part of the scene, in art pixels, that has to fit on the screen. [invented]
  var ROOM = { wide: [400, 250], flat: [560, 190], tall: [262, 330] };
  var FLAT = 340; // CSS pixels: a sideways phone with its browser bars open; the same limit in css/theme.css
  var LEGEND_X = -24, LEGEND_Y = 52; // [invented] centre of the Legendary detail, from the hero's feet
  var CAST_GATHER = 0.3, CAST_FLIGHT = 0.22, CAST_HOLD = 0.75; // [invented] seconds: light gathers, spell flies, pose lasts

  // Every figure has a second picture: a blow (_hit), or for the caster classes a spell (_cast).
  // A row in the data is [width, height, middle of the feet, and for the second picture the middle
  // of the feet, the front hand's x and its height above the ground].
  function heroFor(data, character) {
    var key = character.race + '_' + character.gender;
    var nr = Math.max(0, data.heroKeys.indexOf(key));
    // The highest class of the Hero Tree that has a picture, else the classless hero.
    var tree = character.lineage || {};
    var id = [tree.tier3, tree.tier2, tree.tier1].filter(function (c) { return c && has(data.heroes, c); })[0] || 'none';
    var name = 'hero_' + data.heroKeys[nr].toLowerCase() + (id === 'none' ? '' : '_' + id);
    var m = data.heroes[id][nr], act = data.casters.indexOf(id) !== -1 ? 'cast' : 'hit';
    var hero = { file: name + '.png', size: [m[0], m[1]], feet: m[2], hit: [m[2] + 2, 28], numUp: 34,
      waist: m[1] >> 1, cape: Math.max(0, m[2] - 14) };
    var pose = { file: name + '_' + act + '.png', dx: m[2] - m[3], hand: [m[2] - m[3] + m[4], m[5]] };
    if (act === 'cast') hero.cast = pose;
    else { hero.strike = pose; pose.shoots = id === 'ranger'; }
    return hero;
  }

  // A monster or companion with its attack pose; the row is [left edge next to the standing
  // picture, front hand x, front hand height, float].
  function striker(d) {
    if (d && d.blow && !d.strike) {
      d.strike = { file: d.file.replace('.png', '_hit.png'), dx: d.blow[0], hand: [d.blow[0] + d.blow[1], d.blow[2]], up: d.blow[3] };
    }
    return d;
  }

  // The detail of a Legendary class, or null.
  function legendFor(data, character) {
    var id = character.legendaryClass;
    return id && has(data.legends, id) ? { file: 'legend_' + id + '.png', size: data.legends[id] } : null;
  }

  function sceneFor(battle, character) {
    var data = Game.Data.battleScenes;
    if (!data || !battle || !battle.monster || !character) return null;
    var areaId = character.currentLocation;
    var monsterId = battle.monster.id;
    var area = battle.arena ? data.arena : has(data.areas, areaId) && data.areas[areaId];
    if (!area || !has(data.monsters, monsterId)) return null;
    var scene = { area: area, monster: striker(data.monsters[monsterId]), hero: heroFor(data, character) };
    scene.legend = legendFor(data, character);
    scene.key = scene.area.file + '|' + scene.monster.file + '|' + scene.hero.file + '|' + (scene.legend ? scene.legend.file : '');
    return scene;
  }

  // The bound companion's picture data, or null. It can come and go during a battle.
  function allyFor(kindId) {
    var kinds = Game.Data.battleScenes.companions;
    if (!has(kinds, kindId)) return null;
    return striker(kinds[kindId]);
  }

  // The spell with this name, or null for weapon and body techniques, which are played as a swing.
  function spellNamed(name) {
    var t = name && Game.Data.techs.filter(function (d) { return d.name === name; })[0];
    if (!t || t.weaponTech || t.physicalRoll || (!t.grade && (t.effect === 'damage' || t.effect === 'debuff'))) return null;
    return t;
  }

  // One battle log line (texts from js/core/battle.js and companion.js) -> what the scene plays,
  // or null. `who` is the attacker for strike/miss/dodge/block, otherwise whom it happens to.
  // `spell` is the name of the technique in the line, when it has one.
  function parseLine(line) {
    var m;
    function ev(kind, who, amount) {
      return { kind: kind, who: who || null, amount: amount === undefined ? null : Number(amount), crit: false, heavy: false };
    }
    if (typeof line !== 'string') return null;

    // The end of the fight.
    if (/^You have been defeated/.test(line)) return ev('loss', 'hero');
    if (/ has been defeated!$/.test(line)) return ev('win', 'monster');
    if (/^You escape from the battle\./.test(line)) return ev('fled', 'hero');
    if (/ it escapes from battle! You gain nothing\.$/.test(line)) return ev('monsterFled', 'monster');

    // The companion's own body.
    if ((m = / at your .+ for (\d+) damage\.$/.exec(line))) return ev('allyHit', 'monster', m[1]);
    if (/^Your .+ is destroyed\.$/.test(line)) return ev('allyLost', 'ally');

    // Damage that lands without a swing.
    if ((m = /^Poison sears you for (\d+) damage/.exec(line))) return ev('hurt', 'hero', m[1]);
    if ((m = /^The severed bond lashes back at you for (\d+) damage/.exec(line))) return ev('hurt', 'hero', m[1]);
    if ((m = /^The smouldering wound erupts, detonating for (\d+) damage/.exec(line))) return ev('hurt', 'monster', m[1]);

    // The monster's blow caught on the hero's shield.
    if ((m = /^You catch .+ on your shield! You take (\d+) damage/.exec(line))) return ev('block', 'monster', m[1]);
    if (/^You dodge /.test(line)) return ev('dodge', 'monster');

    // The hero's side.
    if (/^(Critical strike! )?(You strike |Your offhand strikes )/.test(line) || /^You cast .+ for \d+ damage\./.test(line) ||
        /^Your .+ slams into .+ for \d+ damage\./.test(line)) {
      m = / for (\d+) damage\./.exec(line);
      if (m) {
        var hit = ev('strike', 'hero', m[1]);
        hit.crit = /^Critical strike!|\(critical\)/.test(line);
        hit.heavy = / slams into /.test(line);
        hit.spell = (/^You cast (.+?)(?: \((?:critical|glancing)\))? for \d/.exec(line) || [])[1];
        return hit;
      }
    }
    if ((m = /^Your .+ (?:uses .+ on|also chips) .+ for (\d+) damage\.$/.exec(line))) return ev('companion', 'companion', m[1]);
    if ((m = /^Your .+ uses .+ — you recover (\d+) HP\.$/.exec(line))) return ev('heal', 'hero', m[1]);
    if ((m = /^You (cast|use) (.+) and recover (\d+) HP\.$/.exec(line))) {
      var mend = ev('heal', 'hero', m[3]);
      if (m[1] === 'cast') mend.spell = m[2];
      return mend;
    }
    if ((m = /^You use .+ and recover (\d+) Energy\.$/.exec(line))) return ev('energy', 'hero', m[1]);
    if ((m = /^You absorb (\d+) HP from /.exec(line))) return ev('heal', 'hero', m[1]);
    if (/^You brace behind your guard\.$/.test(line)) return ev('guard', 'hero');
    if ((m = /^You (?:cast (.+?) — |bind an? (.+?) to your side)/.exec(line))) {
      var ward = ev('buff', 'hero');
      ward.spell = m[1] || 'Bind ' + m[2];
      return ward;
    }
    if ((m = /^Your (.+) (opens a bleeding wound on|weakens) /.exec(line))) {
      var hex = ev('debuff', 'monster');
      hex.spell = m[1];
      return hex;
    }
    if (/^The ward flares and swallows your technique!$/.test(line)) return ev('miss', 'hero');
    if ((m = / (?:dodges|avoids) your (.+)!$/.exec(line) || /^Your (.+?) (?:misses .+|fails to take hold)!$/.exec(line))) {
      var miss = ev('miss', 'hero');
      miss.spell = m[1];
      return miss;
    }

    // Everything else that starts with "You"/"Your" plays nothing.
    if (/^(You|Your|Critical)\b/.test(line)) return null;

    // The monster's side. Its name may be "The X", "X" or "Champion X".
    if ((m = / (bleeds|burns) for (\d+) damage\.$/.exec(line))) return ev('hurt', 'monster', m[2]);
    if ((m = / drinks your blood, healing (\d+) HP!$/.exec(line))) return ev('heal', 'monster', m[1]);
    if (/ gathering force!$| gathers force for a charged blow/.test(line)) return ev('charge', 'monster');
    if (/'s charge collapses!$/.test(line)) return ev('interrupt', 'monster');
    if ((m = /^.+? (?:(unleashes its charged blow)|attacks|uses (.+?))(?: — a glancing blow —)? for (\d+) damage\.$/.exec(line))) {
      var blow = ev('strike', 'monster', m[3]);
      blow.heavy = !!m[1];
      blow.spell = m[2];
      return blow;
    }
    return null;
  }

  // ---------- Simple graphics (per browser, not part of the save) ----------

  var simple = null;
  function isSimple() {
    if (simple === null) {
      try { simple = window.localStorage.getItem(SIMPLE_KEY) === '1'; } catch (e) { simple = false; }
    }
    return simple;
  }
  function setSimple(v) {
    simple = !!v;
    try { window.localStorage.setItem(SIMPLE_KEY, simple ? '1' : '0'); } catch (e) { /* storage disabled */ }
  }

  // ---------- Drawing state ----------

  // k: device pixels per art pixel. e: device pixels per unit of light, spark and shake.
  var cv = null, g = null, made = {}, W = 0, H = 0, dpr = 1, k = 1, e1 = 1, under = 0, wide = true;
  var partSeen = {}; // window -> its last measured width
  var menuSeen = 0;  // the menu's last measured height, from the bottom of an upright screen
  var bg = { x: 0, y: 0, s: 1 }, still = false, clock = 0, sized = '';
  var sched = [], tweens = [], fx = [], nums = [];
  var st = { charge: false, guard: 0, shake: 0, monsterGone: 0, heroGone: 0, allyGone: 0 };
  var pose = { hero: { x: 0, y: 0, x0: 0, y0: 0, flash: 0, tint: 'W' }, monster: { x: 0, y: 0, x0: 0, y0: 0, flash: 0, tint: 'W' },
    ally: { x: 0, y: 0, x0: 0, y0: 0, flash: 0, tint: 'R' } };
  var dust = [];
  for (var di = 0; di < 34; di++) dust.push({ a: di * 2.399, r: (di * 37 % 100) / 100, s: 0.4 + (di * 53 % 60) / 100 });

  function layer(w, h, draw) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), c);
    return c;
  }
  function radial(c, x, y, r, stops) {
    var q = c.createRadialGradient(x, y, 0, x, y, r);
    for (var i = 0; i < stops.length; i++) q.addColorStop(stops[i][0], stops[i][1]);
    c.fillStyle = q;
  }
  function glow(r, rgb) {
    return layer(r * 2, r * 2, function (c) {
      radial(c, r, r, r, [[0, 'rgba(' + rgb + ',1)'], [0.25, 'rgba(' + rgb + ',.45)'], [1, 'rgba(' + rgb + ',0)']]);
      c.fillRect(0, 0, r * 2, r * 2);
    });
  }
  function solid(im, col) {
    return layer(im.width, im.height, function (c) {
      c.drawImage(im, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = col;
      c.fillRect(0, 0, im.width, im.height);
    });
  }
  function prepareShared() {
    if (made.lamp) return;
    made.spark = glow(32, '255,214,130');
    made.eye = glow(64, '255,216,120');
    made.heal = glow(32, '150,235,190');
    made.guard = glow(128, '120,170,255');
    made.fog = glow(256, '120,128,165');
    made.shadow = layer(256, 64, function (c) {
      c.scale(1, 0.25);
      radial(c, 128, 128, 128, [[0, 'rgba(4,5,14,.85)'], [0.55, 'rgba(4,5,14,.55)'], [1, 'rgba(4,5,14,0)']]);
      c.fillRect(0, 0, 256, 256);
    });
    made.lamp = glow(256, '255,190,96');
  }
  // The figure upside down and fading out: its reflection on a wet floor.
  function reflection(rec) {
    if (!rec.mirror) {
      var im = rec.img, depth = im.height * REFLECT;
      rec.mirror = layer(im.width, im.height, function (c) {
        c.translate(0, im.height);
        c.scale(1, -1);
        c.drawImage(im, 0, 0);
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'destination-in';
        var q = c.createLinearGradient(0, 0, 0, depth);
        q.addColorStop(0, 'rgba(0,0,0,.5)');
        q.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = q;
        c.fillRect(0, 0, im.width, im.height);
      });
    }
    return rec.mirror;
  }
  // A spell in flight, drawn once per Anima grade in its own three tones.
  function bolt(grade) {
    var key = 'bolt' + grade;
    if (made[key]) return made[key];
    var d = Game.Data.battleScenes.spells[grade], n = 9, z = 20 / n; // the shapes below are drawn on a 41 by 41 grid
    made['glow' + grade] = glow(64, d.glow);
    made[key] = layer(n * 2 + 1, n * 2 + 1, function (c) {
      for (var row = -n; row <= n; row++) {
        for (var col = -n; col <= n; col++) {
          var x = col * z, y = row * z;
          var ax = Math.abs(x), ay = Math.abs(y), r = Math.sqrt(x * x + y * y) / 12;
          if (d.shape === 'star') r = Math.pow(Math.sqrt(ax) + Math.sqrt(ay), 2) / 20;
          if (d.shape === 'lance') r = Math.sqrt(x * x / 380 + y * y / 26);
          if (d.shape === 'rock') r = Math.max(ax, ay, (ax + ay) * 0.72) / 11 + (x + y > 4 ? 0.25 : 0);
          if (d.shape === 'crescent') r = Math.sqrt((x + 11) * (x + 11) + y * y) < 17 ? 2 : Math.sqrt(x * x + y * y) / 17;
          if (d.shape === 'arrow') r = row === 0 ? (x > 13 ? 0.1 : 0.6) : Math.abs(row) === 1 && x > 11 && x < 17 ? 0.1 : Math.abs(row) === 1 && x < -14 ? 0.9 : 2;
          if (r > 1) continue;
          c.fillStyle = d.tones[r < 0.45 ? 0 : r < 0.78 ? 1 : 2];
          c.fillRect(col + n, row + n, 1, 1);
        }
      }
    });
    return made[key];
  }
  function flashes(rec) {
    if (!rec.white) { rec.white = solid(rec.img, '#fff4d8'); rec.red = solid(rec.img, '#e2382c'); }
    return rec;
  }

  // ---------- Pictures ----------

  function load(file, set) {
    var rec = images[file];
    if (rec) {
      if (!rec.ok && !rec.bad) rec.sets.push(set);
      if (rec.bad) failed[set] = true; // element() returns null for it; no redraw while drawing
      return;
    }
    rec = images[file] = { img: new window.Image(), ok: false, bad: false, sets: [set] };
    rec.img.onload = function () { rec.ok = true; sized = ''; };
    rec.img.onerror = function () {
      rec.bad = true;
      rec.sets.forEach(failSet);
    };
    rec.img.src = Game.UI.sceneSrc(file);
  }

  // Fetches an area's backdrop, the hero and the area's monsters ahead of the first fight there.
  // A picture that fails is handled when a fight asks for it.
  function preload(character) {
    var data = Game.Data.battleScenes;
    if (!data || !character || !canDraw() || !has(data.areas, character.currentLocation)) return;
    load(data.areas[character.currentLocation].file, 'preload');
    load(heroFor(data, character).file, 'preload');
    var legend = legendFor(data, character);
    if (legend) load(legend.file, 'preload');
    var ally = character.companion && allyFor(character.companion.kindId);
    if (ally) load(ally.file, 'preload');
    var area = Game.World && Game.World.getArea(character.currentLocation);
    ((area && area.monsters) || []).forEach(function (id) {
      if (has(data.monsters, id)) load(data.monsters[id].file, 'preload');
    });
  }

  // A set with a missing picture uses the old panel: redraw the battle screen once.
  function failSet(key) {
    if (failed[key]) return;
    failed[key] = true;
    if (current && current.scene.key === key && Game.state && Game.state.battle && Game.Screens &&
        Game.Screens.getCurrentScreen() === 'battle') {
      Game.Screens.navigate('battle');
    }
  }

  function part(who) { return who === 'ally' ? current.ally : current.scene[who]; }
  function rec(who) { return images[part(who).file]; }
  // The fight never waits for the companion's picture: without it the companion is just not shown.
  function allyShown() { return !!current.ally && !!images[current.ally.file] && images[current.ally.file].ok; }
  function base(who) { return pose[who].y0 + Math.round(pose[who].y) * k; }
  function ready() {
    return !!current && ['area', 'monster', 'hero', 'legend'].every(function (p) { return !current.scene[p] || rec(p).ok; });
  }

  // ---------- The stage node ----------

  function canDraw() {
    return typeof window.Image === 'function' && typeof window.requestAnimationFrame === 'function';
  }

  // One persistent node per battle: the battle screen is rebuilt after every action.
  function element(battle, character) {
    var scene = sceneFor(battle, character);
    if (!scene || failed[scene.key]) return null;
    if (!current || current.battle !== battle || current.scene.key !== scene.key) {
      var stage = document.createElement('div');
      stage.className = 'bscene-stage';
      var canvas = document.createElement('canvas');
      canvas.className = 'bscene-canvas';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', 'Battle scene: your hero facing ' + battle.monster.name);
      var host = document.createElement('div');
      host.className = 'bscene-plate-host';
      var warn = document.createElement('div');
      warn.className = 'bscene-warn bscene-off';
      warn.setAttribute('role', 'status');
      stage.appendChild(canvas);
      stage.appendChild(host);
      stage.appendChild(warn);
      stage.plateHost = host;
      current = { battle: battle, scene: scene, node: stage, canvas: canvas, warn: warn, seen: 0, born: clock };
      resetPlayback();
      st.charge = false; st.monsterGone = 0; st.heroGone = 0; st.allyGone = 0;
      cv = canvas;
      g = cv.getContext ? cv.getContext('2d') : null;
      sized = '';
    }
    var wx = weatherFor(battle, character);
    if (JSON.stringify(wx) !== JSON.stringify(current.wx || null)) { current.wx = wx; sized = ''; }
    var kind = battle.companion ? allyFor(battle.companion.kindId) : null;
    if (kind !== current.ally) { current.ally = kind; sized = ''; }
    if (kind && battle.companion.hp > 0) st.allyGone = 0;
    still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (g && canDraw()) {
      prepareShared();
      load(scene.area.file, scene.key);
      load(scene.monster.file, scene.key);
      load(scene.hero.file, scene.key);
      if (scene.legend) load(scene.legend.file, scene.key);
      if (kind) load(kind.file, 'ally');
      if (kind && kind.strike) load(kind.strike.file, 'strike');
      [scene.hero, scene.monster].forEach(function (d) {
        if (d.strike) load(d.strike.file, 'strike');
        if (d.cast) load(d.cast.file, 'strike');
      });
      if (failed[scene.key]) return null;
      start();
    }
    return current.node;
  }

  // ---------- Playback ----------

  function resetPlayback() {
    sched = []; tweens = []; fx = []; nums = [];
    pose.hero.x = pose.monster.x = pose.ally.x = 0;
    pose.hero.y = pose.monster.y = pose.ally.y = 0;
    pose.hero.flash = pose.monster.flash = pose.ally.flash = 0;
    pose.hero.hit = pose.monster.hit = pose.ally.hit = 0;
    st.shake = 0; st.guard = 0;
  }

  function after(t, fn) { sched.push({ at: clock + t, fn: fn }); }
  function tween(obj, key, to, dur, then) {
    tweens = tweens.filter(function (w) { return w.obj !== obj || w.key !== key; });
    tweens.push({ obj: obj, key: key, from: obj[key], to: to, t: 0, d: dur, then: then });
  }

  function mid(who) {
    var d = part(who);
    return { x: pose[who].x0 + d.hit[0] * k, y: base(who) - d.hit[1] * k };
  }
  function burst(who, m, count, up) {
    if (still) return;
    if (isSimple()) count = Math.floor(count / 3);
    var o = mid(who);
    for (var i = 0; i < count; i++) {
      var a = i * 2.399, r = 20 + i * 7 % 40; // in units of light
      fx.push({ m: m, x: o.x + (up ? Math.cos(a) * r * e1 : 0), y: o.y + (up ? Math.sin(a) * r * e1 : 0),
        vx: up ? 0 : Math.cos(a) * r * 1.6, vy: up ? -45 : Math.sin(a) * r * 1.3 - 15, g: up ? 0 : 60,
        s: 3 + i % 4, t: -(up ? i * 0.02 : 0), d: 0.5 + (i % 5) * 0.09 });
    }
  }
  function num(who, text, colour, big) {
    var o = mid(who);
    nums.push({ s: String(text), x: o.x, y: o.y - part(who).numUp * k, c: colour, big: big, t: 0 });
  }
  function struck(to, amount, big, heavy, m) {
    if (!still) {
      pose[to].flash = 0.11;
      pose[to].tint = to === 'monster' ? 'W' : 'R';
      st.shake = heavy ? 1.3 : 0.55;
    }
    burst(to, m || 'spark', heavy ? 30 : 16);
    num(to, amount, to === 'monster' ? '#ffe7a8' : '#ff9a86', big);
  }
  function swing(t, from, e, miss, at) {
    var to = at || (from === 'hero' ? 'monster' : 'hero'), dir = from === 'hero' ? 1 : -1, p = pose[from];
    after(t, function () { if (!still) tween(p, 'x', -dir * 3, 0.1); });
    after(t + 0.1, function () {
      if (still) return;
      // The front hand or weapon goes to the other's middle, and the feet to the other's ground.
      p.act = 'strike';
      var way = (mid(to).x - hand(from).x) / k + p.x, down = (pose[to].y0 - pose[from].y0) / k;
      // A giant already reaches: it only leans in, so the one it strikes stays in sight.
      way = dir * Math.max(-8, way * dir);
      tween(p, 'y', down, 0.16);
      tween(p, 'x', way, 0.16);
    });
    after(t + 0.2, function () { p.hit = 0.34; p.act = 'strike'; });
    after(t + 0.2, function () {
      var o = mid(to);
      if (!still) fx.push({ arc: true, x: o.x - dir * 22 * e1, y: o.y, r: e.heavy ? 78 : 56, dir: dir, t: 0, d: 0.3 });
    });
    after(t + 0.3, function () {
      if (miss) { num(to, miss, '#cdd6ea'); return; }
      struck(to, e.amount, e.heavy || e.crit, e.heavy);
      if (!still) tween(pose[to], 'x', dir * 3, 0.08, function () { tween(pose[to], 'x', 0, 0.22); });
    });
    after(t + 0.46, function () { tween(p, 'x', 0, 0.26); tween(p, 'y', 0, 0.26); });
    return t + 0.72;
  }

  // The casting pose with light gathering in the front hand. Returns when the spell is let go.
  // A monster casts in its attack pose.
  function casting(t, who, grade) {
    after(t, function () {
      if (still) return;
      pose[who].act = who === 'hero' ? 'cast' : 'strike';
      pose[who].hit = CAST_HOLD;
      if (!grade) return;
      bolt(grade);
      var h = hand(who);
      fx.push({ gather: true, m: 'glow' + grade, x: h.x, y: h.y, t: 0, d: CAST_GATHER });
    });
    return t + CAST_GATHER;
  }
  function hand(who) {
    var d = part(who), a = d[pose[who].act], dir = who === 'hero' ? 1 : -1;
    return a ? { x: pose[who].x0 + (Math.round(pose[who].x) + a.hand[0] + dir * 3) * k, y: base(who) - a.hand[1] * k }
      : { x: pose[who].x0 + (d.hit[0] + dir * 20) * k, y: base(who) - (d.hit[1] + 4) * k };
  }
  // A spell or arrow flies from `who` to the other side. `miss` is the word shown when it goes past.
  function flight(t, who, what, e, miss) {
    var to = who === 'hero' ? 'monster' : 'hero', dir = who === 'hero' ? 1 : -1;
    after(t, function () {
      if (still) return;
      var a = hand(who), b = mid(to), far = miss ? 1 : 0;
      fx.push({ bolt: bolt(what), dir: dir, m: 'glow' + what, x: a.x, y: a.y, tx: b.x + far * dir * 40 * k,
        ty: b.y - far * 28 * k, fade: far, t: 0, d: CAST_FLIGHT * (1 + far / 2) });
    });
    after(t + CAST_FLIGHT, function () {
      if (miss) { num(to, miss, '#cdd6ea'); return; }
      if (e.kind === 'debuff') { burst(to, 'glow' + what, 18, true); return; }
      struck(to, e.amount, e.crit || e.heavy, e.heavy, what === 'Arrow' ? 'spark' : 'glow' + what);
      if (!still) tween(pose[to], 'x', dir * 3, 0.08, function () { tween(pose[to], 'x', 0, 0.22); });
    });
    return t + CAST_FLIGHT + 0.4;
  }
  function shot(t, e, miss) {
    after(t, function () { pose.hero.act = 'strike'; pose.hero.hit = 0.55; });
    return flight(t + 0.06, 'hero', 'Arrow', e, miss);
  }

  // Schedules one parsed line starting at time t; returns when the next may start.
  function queue(e, t) {
    var spell = spellNamed(e.spell), grade = spell && has(Game.Data.battleScenes.spells, spell.grade) ? spell.grade : null;
    var who = e.who === 'monster' && e.kind === 'strike' ? 'monster' : 'hero';
    if (who === 'monster' && grade === 'Earth') grade = null; // a monster's Earth techniques are slams
    if (grade && (e.kind === 'strike' || e.kind === 'debuff' || e.kind === 'miss')) {
      return flight(casting(t, who, grade), who, grade, e, e.kind === 'miss' ? 'Miss' : null);
    }
    var bow = current.scene.hero.strike;
    if (bow && bow.shoots && who === 'hero' && (e.kind === 'strike' || e.kind === 'miss')) {
      return shot(t, e, e.kind === 'miss' ? 'Miss' : null);
    }
    if (spell && (e.kind === 'heal' || e.kind === 'buff')) t = casting(t, 'hero', grade);
    switch (e.kind) {
      case 'strike': return swing(t, e.who, e);
      case 'miss': return swing(t, 'hero', e, 'Miss');
      case 'dodge': return swing(t, 'monster', e, 'Dodge');
      case 'block':
        after(t + 0.3, function () { st.guard = 1; });
        return swing(t, 'monster', e);
      case 'allyHit': return allyShown() ? swing(t, 'monster', e, null, 'ally') : t;
      case 'allyLost':
        if (!allyShown()) return t;
        after(t, function () { burst('ally', 'spark', 22, true); tween(st, 'allyGone', 1, 0.5); });
        return t + 0.4;
      case 'companion':
        after(t, function () {
          pose.ally.act = 'strike';
          pose.ally.hit = 0.32;
          if (!still) tween(pose.ally, 'x', 10, 0.1, function () { tween(pose.ally, 'x', 0, 0.25); });
        });
        after(t + 0.1, function () { struck('monster', e.amount, false, false); });
        return t + 0.4;
      case 'hurt':
        after(t, function () { struck(e.who, e.amount, false, false); });
        return t + 0.35;
      case 'heal':
        after(t, function () {
          burst(e.who, 'heal', 22, true);
          num(e.who, '+' + e.amount, '#a9f0c8');
        });
        return t + 0.45;
      case 'energy':
        after(t, function () { burst(e.who, 'heal', 14, true); num(e.who, '+' + e.amount + ' Energy', '#8fe0d0'); });
        return t + 0.35;
      case 'buff':
        after(t, function () { burst('hero', grade ? 'glow' + grade : 'heal', 14, true); });
        return t + 0.35;
      case 'guard':
        after(t, function () { st.guard = 1.4; });
        return t + 0.3;
      case 'debuff':
      case 'interrupt':
        after(t, function () { burst('monster', 'spark', 18, true); });
        return t + 0.35;
      case 'charge': return t + 0.55;
      case 'win':
      case 'monsterFled':
        after(t, function () {
          tween(st, 'monsterGone', 1, 1.2);
          if (e.kind === 'monsterFled' && !still) tween(pose.monster, 'x', 30, 1.2);
        });
        if (e.kind === 'win') {
          [0, 0.25, 0.5, 0.75, 1].forEach(function (d) { after(t + d, function () { burst('monster', 'spark', 22, true); }); });
        }
        return t + 1.2;
      case 'loss':
        after(t, function () { tween(st, 'heroGone', 0.65, 0.4); });
        return t + 0.4;
      case 'fled':
        after(t, function () {
          tween(st, 'heroGone', 1, 0.6);
          if (!still) tween(pose.hero, 'x', -30, 0.6);
        });
        return t + 0.6;
    }
    return t;
  }

  function showCharge(battle) {
    st.charge = !!battle.charge && battle.phase === 'active';
    current.warn.textContent = st.charge ? 'It gathers force. Defend now!' : '';
    current.warn.className = st.charge ? 'bscene-warn' : 'bscene-warn bscene-off';
  }

  var lead = 0; // seconds the next lines wait, see delayFirst

  // Plays the log lines added since the last call. Locks nothing; a new round replaces the old.
  function sync(battle) {
    if (!current || current.battle !== battle) return;
    var lines = battle.log.slice(current.seen);
    current.seen = battle.log.length;
    showCharge(battle);
    if (!lines.length) return;
    var events = [];
    for (var i = 0; i < lines.length; i++) {
      var e = parseLine(lines[i]);
      if (e) events.push(e);
    }
    resetPlayback();
    // Where the figures stand if the end of the fight is not among the new lines.
    var ends = events.some(function (ev) { return /^(win|loss|fled|monsterFled)$/.test(ev.kind); });
    var phase = battle.phase;
    st.monsterGone = !ends && (phase === 'won' || phase === 'monsterFled') ? 1 : 0;
    st.heroGone = ends ? 0 : (phase === 'lost' ? 0.65 : (phase === 'fled' ? 1 : 0));
    st.allyGone = battle.companion && battle.companion.hp <= 0 &&
      !events.some(function (ev) { return ev.kind === 'allyLost'; }) ? 1 : 0;
    var t = lead;
    lead = 0;
    for (var j = 0; j < events.length; j++) t = queue(events[j], t);
  }

  // ---------- Weather (docs/SPEC-OILS-WEATHER.md section 7) ----------
  // All on whole art pixels (k). The tint and still light are painted into the cached backdrop.

  // tint: multiply, wash: screen; each [top, bottom]. lights: colours of the particles.
  var WEATHER = {
    rain: { tint: ['#7d93b0', '#94a8bd'], lamp: 0.15, lights: ['#bed7f0'] },
    snow: { tint: ['#93a6c6', '#bccbe0'], lamp: 0.15, lights: ['#f4f8ff', '#cfdcf2'] },
    storm: { tint: ['#5c6390', '#8f93b4'], lamp: 0.1, lights: ['#bed7f0'], glow: '150,165,255' },
    heat: { tint: ['#ffc98a', '#ffb070'], wash: ['#ff9a3c', '#7a2c08'], lamp: 0.42, lights: ['#ffd27a', '#ff9a4a', '#e8b98a'], glow: '255,150,60' },
    redmoon: { tint: ['#e08a92', '#b88096'], wash: ['#8a1026', '#2a0410'], lamp: 0.2, lights: ['#ff6a5a', '#ff9080'], glow: '255,50,62' },
    golden: { tint: ['#fff0c8', '#ffe2ae'], wash: ['#ffd36a', '#6a4a10'], lamp: 0.42, lights: ['#fff0b0', '#ffd870'], glow: '255,214,110' }
  };
  var BOLT_EVERY = 6.5, BOLT_JITTER = 1.4, BOLT_TIME = 0.45; // seconds; bolts stay at least 5 apart

  // Repeatable number from 0 to 1: the scene never takes from the game's rng.
  function noise(n) {
    var x = Math.sin(n * 12.9898 + 4.1414) * 43758.5453;
    return x - Math.floor(x);
  }

  function weatherFor(battle, character) {
    var env = battle.env;
    if (!env || env.weather === 'calm' || !Game.Elements) return null;
    var row = Game.Elements.areaElements(character.currentLocation) || {};
    var kind = env.weather === 'rain' && env.name === 'Snow' ? 'snow' : env.weather;
    return has(WEATHER, kind) ? { kind: kind, under: !!row.under } : null;
  }

  function wash(c, w, h, mode, alpha, colours) {
    var q = c.createLinearGradient(0, 0, 0, h);
    q.addColorStop(0, colours[0]);
    q.addColorStop(1, colours[1]);
    c.globalCompositeOperation = mode;
    c.globalAlpha = alpha;
    c.fillStyle = q;
    c.fillRect(0, 0, w, h);
  }

  function halo(c, x, y, r, rgb, alpha) {
    radial(c, x, y, r, [[0, 'rgba(' + rgb + ',' + alpha + ')'], [1, 'rgba(' + rgb + ',0)']]);
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function tintBackdrop(c, w, h, wx) {
    var d = WEATHER[wx.kind];
    wash(c, w, h, 'multiply', 1, d.tint);
    if (d.wash) wash(c, w, h, 'screen', 0.28, d.wash);
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = 1;
    if (wx.under) {
      var rgb = d.glow || '150,190,255';
      halo(c, w * 0.2, h * 0.3, h * 0.45, rgb, 0.35);
      halo(c, w * 0.78, h * 0.42, h * 0.4, rgb, 0.3);
    } else if (wx.kind === 'redmoon') {
      halo(c, w * 0.5, h * 0.15, h * 0.4, d.glow, 0.55);
    } else if (wx.kind === 'golden') {
      var aw = Math.ceil(w / k), ah = Math.ceil(h / k);
      var beams = layer(aw, ah, function (b) {
        [[0.05, 26, 0.6], [0.24, 14, 0.4], [0.42, 34, 0.55], [0.68, 18, 0.4]].forEach(function (beam) {
          for (var y = 0; y < ah * 0.85; y++) {
            b.fillStyle = 'rgba(255,226,140,' + (beam[2] * (1 - y / (ah * 0.85))).toFixed(3) + ')';
            b.fillRect(Math.round(beam[0] * aw + y * 0.45), y, Math.round(beam[1] + y * 0.12), 1);
          }
        });
      });
      c.globalAlpha = 0.45;
      c.imageSmoothingEnabled = false;
      c.drawImage(beams, 0, 0, aw * k, ah * k);
      c.imageSmoothingEnabled = true;
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  // One rain streak, `len` art pixels long, leaning by `slant`.
  function streak(len, slant, alpha) {
    var lean = Math.ceil(len * slant);
    return layer(lean + 1, len, function (c) {
      c.fillStyle = 'rgba(190,215,240,' + alpha + ')';
      for (var j = 0; j < len; j++) c.fillRect(Math.round(lean - j * slant), j, 1, 1);
    });
  }

  // A jagged bolt in the upper sky, `h` art pixels high.
  function lightning(h) {
    return layer(60, h, function (c) {
      var x = 24;
      halo(c, 30, h * 0.3, 30, '150,165,255', 0.4);
      c.fillStyle = '#f0f3ff';
      for (var y = 0; y < h; y += 4) {
        x += Math.round((noise(y + 3) - 0.45) * 7);
        for (var j = 0; j < 4; j++) c.fillRect(x + (j >> 1), y + j, 2, 1);
        if (noise(y * 7 + 1) < 0.12) {
          for (var a = x, q = y, n = 0; n < 8; n++) { a += 2; q += 2; c.fillRect(a, q, 1, 2); }
        }
      }
    });
  }

  function weatherSprites(wx) {
    made.wx = null;
    if (!wx || wx.under) return;
    if (wx.kind === 'rain' || wx.kind === 'storm') {
      var slant = wx.kind === 'storm' ? 0.7 : 0.25;
      made.wx = [streak(6, slant, 0.4), streak(9, slant, 0.55), streak(12, slant, 0.65)];
      if (wx.kind === 'storm') made.zap = lightning(Math.max(24, Math.round(H / k * 0.4)));
    }
  }

  // Falling drops, flakes, embers and lights, in front of the figures.
  function weatherFront(t) {
    var wx = current.wx;
    if (!wx) return;
    var d = WEATHER[wx.kind], w = Math.ceil(W / k), h = Math.ceil(H / k), time = still ? 0 : t;
    var falls = !wx.under && (wx.kind === 'rain' || wx.kind === 'storm');
    var snow = !wx.under && wx.kind === 'snow';
    var count = Math.min(420, Math.round(w * h / (falls ? 260 : snow ? 420 : wx.under ? 2600 : 900)));
    if (isSimple()) count = Math.floor(count / 3);
    var i, x, y, speed;
    function dot(px, py, size) { g.fillRect(Math.round(px) * k, Math.round(py) * k, size * k, size * k); }
    for (i = 0; i < count; i++) {
      var a = noise(i), b = noise(i + 500), c = noise(i + 900);
      if (falls) {
        var drop = made.wx[i % 3], slant = wx.kind === 'storm' ? 0.7 : 0.25;
        speed = 170 + c * 90;
        y = (b * (h + 16) + time * speed) % (h + 16) - 14;
        x = a * (w + h * slant) - y * slant;
        g.drawImage(drop, Math.round(x) * k, Math.round(y) * k, drop.width * k, drop.height * k);
        continue;
      }
      g.fillStyle = d.lights[i % d.lights.length];
      if (snow) {
        y = (b * h + time * (9 + c * 12)) % h;
        x = a * w + Math.sin(time * 0.8 + i) * 4;
        g.globalAlpha = 0.45 + c * 0.45;
        dot(x, y, c > 0.82 ? 2 : 1);
      } else if (wx.under) {
        x = a * w + Math.sin(time * 0.35 + i) * 9;
        y = h * (0.1 + b * 0.75) + Math.cos(time * 0.28 + i * 2) * 7;
        var pulse = 0.5 + 0.4 * Math.sin(time * 1.4 + i * 3);
        g.globalAlpha = pulse * 0.25;
        dot(x - 1, y, 1); dot(x + 2, y, 1); dot(x, y - 1, 2); dot(x, y + 2, 2);
        g.globalAlpha = pulse;
        dot(x, y, 2);
      } else {
        // Embers rise; red and golden motes hang and drift.
        speed = wx.kind === 'heat' ? 10 + c * 16 : 2 + c * 4;
        y = ((b * h - time * speed) % h + h) % h;
        x = a * w + Math.sin(time * 0.9 + i) * 3;
        g.globalAlpha = 0.3 + c * 0.6;
        dot(x, y, wx.kind === 'heat' && c > 0.8 ? 2 : 1);
      }
    }
    if (falls) {
      // Splashes on the ground.
      g.fillStyle = 'rgba(200,225,245,.55)';
      for (i = 0; i < count / 5; i++) {
        var beat = time * 2.5 + noise(i + 77), turn = Math.floor(beat);
        if (!still && beat - turn > 0.4) continue;
        x = noise(i * 3 + turn * 17) * w;
        y = h * (0.72 + noise(i * 5 + turn * 31) * 0.28);
        dot(x - 1, y, 1); dot(x + 1, y, 1); dot(x, y - 1, 1);
      }
    }
    g.globalAlpha = 1;
    if (wx.kind === 'storm' && !wx.under && !still && made.zap) {
      var age = clock - current.born, n = Math.floor(age / BOLT_EVERY);
      var at = n * BOLT_EVERY + 0.6 + (n ? noise(n) * BOLT_JITTER : 0), since = age - at;
      if (since >= 0 && since < BOLT_TIME) {
        g.globalAlpha = 1 - since / BOLT_TIME;
        g.globalCompositeOperation = 'screen';
        g.drawImage(made.zap, Math.round((0.12 + noise(n + 3) * 0.36) * w) * k, 0, made.zap.width * k, made.zap.height * k);
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;
      }
    }
  }

  // ---------- Frame ----------

  function size(rect, d) {
    var sc = current.scene;
    dpr = d;
    W = cv.width = Math.round(rect.width * d);
    H = cv.height = Math.round(rect.height * d);
    var plate = current.node.plateHost.firstChild;
    under = plate && plate.offsetHeight ? current.node.plateHost.offsetTop + plate.offsetHeight : 80;
    wide = W > H * 1.05;
    var flat = wide && rect.height <= FLAT;
    var place = PLACES[wide ? 'wide' : 'tall'], room = ROOM[flat ? 'flat' : wide ? 'wide' : 'tall'];
    // Whole device pixels per art pixel keeps every pixel square and equal. A figure that would not
    // fit under the top of the screen moves the camera back.
    var boss = sc.monster.boss, foot = boss ? place.boss : place.monster;
    var feet = Math.round(wide ? place.hero * H : Math.min(place.low * H, (menuTop(rect) - 6) * d)); // the hero's
    var tall = sc.monster.size[1] + (sc.monster.float || 0);
    // On a flat screen a giant's horns or wing tips may leave the picture, so that no one has to shrink.
    var space = flat ? H * 1.02 : wide ? H * 0.92 - under * d * 0.5 : feet - under * d * (boss ? 0.8 : 1); // a giant reaches a little behind the plate
    k = Math.max(1, Math.min(Math.round(Math.min(W / room[0], H / room[1])), Math.floor(space / (tall - (wide ? 0 : foot[1])))));
    e1 = k * 0.42;
    function stand(who, at, feet) {
      pose[who].x0 = Math.round(at[0] * W) - feet * k;
      pose[who].y0 = Math.round(at[1] * H);
    }
    var start, spot = function (at) { return [at[0], feet / H + at[1] * k / H]; };
    if (!wide) start = [place.hero, feet / H];
    else {
      var left = partWidth('.bscene-menu', 14.5) * d, right = W - partWidth('.bscene-hero', 13.5) * d;
      start = [(left + right) / 2 / W - place.middle * k / W, place.hero];
      spot = function (at) { return [start[0] + at[0] * k / W, start[1] + at[1] * k / H]; };
    }
    stand('hero', start, sc.hero.feet);
    stand('monster', spot(foot), sc.monster.feet);
    // No part of a monster sticks out past the right edge.
    pose.monster.x0 = Math.min(pose.monster.x0, W - (sc.monster.size[0] + 2) * k);
    if (current.ally) {
      stand('ally', spot(place.ally), current.ally.feet);
      // Beside the menu, not behind it (css/theme.css .bscene-menu).
      if (wide) pose.ally.x0 = Math.max(pose.ally.x0, Math.round(left) + 4 * k);
    }
    var back = rec('area').img, s = Math.max(W / back.width, H / back.height);
    bg.s = s;
    bg.x = Math.min(0, Math.max(W - back.width * s, W / 2 - sc.area.centre * s));
    bg.y = (H - back.height * s) * 0.6;
    var row = (sc.area.ground || GROUND) * back.height; // the backdrop's row under the hero's feet
    var placed = !wide || !!sc.area.ground;
    if (placed) {
      // Upright the menu lifts the feet, so the picture goes up with them: half of the way by showing it smaller.
      // Wide, only an area with its own ground needs this: the picture comes nearer until that row is under the feet.
      s = bg.s = Math.max(W / back.width, wide ? feet / row : (feet / row + H / back.height) / 2);
      bg.x = Math.min(0, Math.max(W - back.width * s, W / 2 - sc.area.centre * s));
      bg.y = feet - row * s;
    }
    // The visible part at stage size, drawn once: resizing the big picture was most of a frame's work.
    // The rim is for shaking.
    var rim = 4 * k;
    made.back = layer(W + rim * 2, H + rim * 2, function (c) {
      c.imageSmoothingEnabled = true;
      if (!placed) c.drawImage(back, bg.x + rim, bg.y + rim, back.width * s, back.height * s);
      else placedBackdrop(c, back, row, feet, rim);
      // Darker towards the edges, so the panels are easy to read.
      var q = c.createLinearGradient(0, 0, 0, H + rim * 2);
      q.addColorStop(0, 'rgba(6,8,18,.35)');
      q.addColorStop(0.25, 'rgba(6,8,18,0)');
      q.addColorStop(0.7, 'rgba(6,8,18,0)');
      q.addColorStop(1, 'rgba(6,8,18,.6)');
      c.fillStyle = q;
      c.fillRect(0, 0, W + rim * 2, H + rim * 2);
      if (current.wx) tintBackdrop(c, W + rim * 2, H + rim * 2, current.wx);
    });
    made.back.rim = rim;
    made.mix = layer(made.back.width, made.back.height, function () {});
    made.mixAt = null;
    weatherSprites(current.wx);
  }

  // The picture down to the hero's feet as it is. Below them its ground is drawn taller and taller, as ground
  // that comes nearer, so it reaches the bottom of the screen behind the menu.
  function placedBackdrop(c, back, row, feet, rim) {
    var s = bg.s, w = back.width * s, left = back.height - row, more = Math.max(0, H + rim - feet - left * s), n = 32;
    var top = Math.ceil(row);
    c.drawImage(back, 0, 0, back.width, top, bg.x + rim, bg.y + rim, w, top * s);
    for (var i = 0; i < n; i++) {
      var a = i / n, b = (i + 1) / n;
      var ya = Math.floor(rim + feet + left * s * a + more * a * a), yb = Math.ceil(rim + feet + left * s * b + more * b * b);
      c.drawImage(back, 0, row + left * a, back.width, left / n, bg.x + rim, ya, w, yb - ya);
    }
  }

  // CSS pixels from the top of the screen to the end of the messages.
  function messagesEnd(rect) {
    var box = current.node.parentNode, el = box && box.querySelector ? box.querySelector('.bscene-messages') : null;
    return el && el.offsetHeight ? el.getBoundingClientRect().bottom - rect.top : 0;
  }

  // CSS pixels from the top of an upright screen to the menu. The menu is gone once the fight is over: then the
  // last height counts, so nobody moves.
  function menuTop(rect) {
    var box = current.node.parentNode, el = box && box.querySelector ? box.querySelector('.bscene-menu') : null;
    if (el && el.offsetHeight) menuSeen = rect.bottom - el.getBoundingClientRect().top;
    return rect.height - (menuSeen || 270);
  }

  // CSS pixels a window takes from its side of the screen. The menu is gone once the fight is over: then
  // the last width counts, so nobody moves.
  function partWidth(name, em) {
    var box = current.node.parentNode, el = box && box.querySelector ? box.querySelector(name) : null;
    if (el && el.offsetWidth) partSeen[name] = el.offsetWidth + 12;
    return partSeen[name] || em * 13;
  }

  // Where the lamp of the area hangs, in stage pixels.
  function lamp() {
    var area = current.scene.area;
    return { x: bg.x + area.light[0] * bg.s, y: bg.y + area.light[1] * bg.s, u: rec('area').img.height * bg.s };
  }

  // Backdrop, lamp glow and fog on one canvas. The glow and fog move so slowly that composing them
  // now and then looks the same as doing it on every frame.
  function compose(t, flick) {
    var c = made.mix.getContext('2d'), rim = made.back.rim, l = lamp(), r = l.u * 0.3 * flick;
    c.save();
    c.drawImage(made.back, 0, 0);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = (current.wx ? WEATHER[current.wx.kind].lamp : 0.42) * flick;
    c.drawImage(made.lamp, rim + l.x - r, rim + l.y - r, r * 2, r * 2);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 0.2;
    for (var i = 0; i < 3; i++) {
      var fogX = ((i * 0.42 + (still ? 0 : t * 0.008 * (i + 1))) % 1.5 - 0.25) * W;
      c.drawImage(made.fog, rim + fogX - W * 0.45, rim + H * (wide ? 0.42 : 0.36), W * 0.9, H * 0.3);
    }
    c.restore();
    made.mixAt = t;
  }

  function stamp(m, x, y, r, a) {
    g.globalAlpha = a;
    g.drawImage(m, x - r, y - r, r * 2, r * 2);
    g.globalAlpha = 1;
  }

  // Column slices: one art pixel of breathing for the upper body and a slow wave through the
  // cloak, both in whole art pixels. Feet stay on the ground.
  function figure(who, t) {
    var d = part(who), r = flashes(rec(who)), im = r.img, p = pose[who], ground = base(who);
    var w = im.width, h = im.height, hover = (d.float || 0);
    var breath = still ? 0 : (Math.sin(t * (who === 'hero' ? 2.3 : 1.5)) > 0.15 ? 1 : 0);
    var x = p.x0 + Math.round(p.x) * k;
    var y = ground - (h + hover) * k + (hover ? breath * k : 0);
    var waist = hover ? 0 : d.waist, cape = d.cape || 0, hem = h - 10, step = 2;
    function slice(s, c, cw, from, to, shift) {
      if (to > from) g.drawImage(s, c, from, cw, to - from, x + c * k, y + (from + shift) * k, cw * k, (to - from) * k);
    }
    function draw(s) {
      for (var c = 0; c < w; c += step) {
        var cw = Math.min(step, w - c);
        var sway = Math.max(0, (cape - c) / (cape || 1));
        if (sway > 0 && !still) {
          var wave = Math.round(Math.sin(t * 2.4 + c * 0.16) * sway * 1.2);
          slice(s, c, cw, hem - 1, h, 0);
          slice(s, c, cw, 0, hem, breath + wave);
        } else {
          slice(s, c, cw, waist, h, 0);
          slice(s, c, cw, 0, waist, breath);
        }
      }
    }
    // The attack or casting pose, while it lasts. It lines up on the feet and stands still.
    var act = p.hit > 0 && !still ? d[p.act] : null;
    var hit = act && images[act.file] && images[act.file].ok ? images[act.file].img : null;
    var gone = who === 'monster' ? st.monsterGone : who === 'hero' ? st.heroGone : Math.max(st.allyGone, st.heroGone);
    g.save();
    g.globalAlpha = Math.max(0, 1 - gone);
    var a = g.globalAlpha;
    g.drawImage(made.shadow, x + w * k * (who === 'hero' ? 0.12 : 0.08), ground - 6 * k, w * k * 0.8, 11 * k);
    // A firm patch right under the feet, in whole art pixels: without it a figure seems to float.
    var reach = Math.min(d.feet, w - d.feet) * (hover ? 0.5 : 0.9), deep = Math.max(3, Math.round(w / 14));
    g.fillStyle = 'rgba(4,5,14,' + (hover ? 0.35 : 0.6) + ')';
    for (var line = -deep; line < deep; line++) {
      var half = Math.round(reach * Math.sqrt(1 - Math.pow((line + 0.5) / deep, 2)));
      g.fillRect(x + (d.feet - half) * k, ground + (line - 1) * k, half * 2 * k, k);
    }
    if (current.scene.area.wet && !hover && !isSimple()) {
      var m = reflection(r);
      for (var row = 0; row < h * REFLECT; row += 2) {
        var ripple = still ? 0 : Math.round(Math.sin(t * 2 + row * 0.5) * (row / 30));
        g.drawImage(m, 0, row, w, 2, x + ripple * k, ground + row * k, w * k, 2 * k);
      }
    }
    if (hit) g.drawImage(hit, x + act.dx * k, ground - (hit.height + (act.up || 0)) * k, hit.width * k, hit.height * k);
    else draw(im);
    if (p.flash > 0 && !still && !hit) { g.globalAlpha = a * 0.5; draw(p.tint === 'R' ? r.red : r.white); }
    g.restore();
    return { x: x, y: y };
  }

  // The Legendary detail floats behind the hero's shoulder, clear of every class figure.
  function legendMark(at, t) {
    var hero = current.scene.hero, size = current.scene.legend.size;
    var bob = still ? 0 : Math.round(Math.sin(t * 1.3) * 2);
    var x = at.x + (hero.feet + LEGEND_X - (size[0] >> 1)) * k;
    var y = base('hero') - (LEGEND_Y + (size[1] >> 1) + bob) * k;
    g.globalAlpha = Math.max(0, 1 - st.heroGone);
    g.drawImage(rec('legend').img, x, y, size[0] * k, size[1] * k);
    g.globalAlpha = 1;
  }

  function arc(f, u) {
    var r = f.r * e1;
    g.save();
    g.translate(f.x, f.y);
    g.scale(f.dir, 1);
    g.globalCompositeOperation = 'lighter';
    var a1 = -1.9 + u * 2.7;
    for (var i = 0; i < 26; i++) {
      var a = a1 - i * 0.055, e = (1 - i / 26) * (1 - u * 0.6);
      var px = Math.round(Math.cos(a) * r / k) * k, py = Math.round(Math.sin(a) * r * 0.8 / k) * k;
      var z = k * Math.max(1, Math.round(2.4 * e));
      g.fillStyle = i < 7 ? 'rgba(255,248,220,' + e + ')' : 'rgba(255,190,90,' + (e * 0.8) + ')';
      g.fillRect(px, py, z, z * 1.6);
    }
    g.restore();
  }

  function fly(f, u) {
    var a = f.fade ? 1 - u * u : 1, glowing = f.m !== 'glowArrow';
    for (var i = glowing ? plainTrail() : -1; i >= 0; i--) {
      var v = u - i * 0.07;
      if (v < 0) continue;
      var wob = i ? Math.sin(i * 2.4 + u * 20) * i * 0.8 : 0;
      stamp(made[f.m], f.x + (f.tx - f.x) * v, f.y + (f.ty - f.y) * v + wob * e1, (34 - i * 3.2) * e1, a * (i ? 0.55 - i * 0.05 : 1));
    }
    var s = f.bolt.width * k, x = Math.round((f.x + (f.tx - f.x) * u) / k) * k, y = Math.round((f.y + (f.ty - f.y) * u) / k) * k;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = a;
    g.save();
    g.translate(x, y);
    g.scale(f.dir, 1);
    g.drawImage(f.bolt, -s / 2, -s / 2, s, s);
    g.restore();
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'lighter';
  }
  function plainTrail() { return isSimple() ? 2 : 7; }

  function advance(dt) {
    clock += dt;
    var due = sched.filter(function (s) { return s.at <= clock; });
    sched = sched.filter(function (s) { return s.at > clock; });
    due.forEach(function (s) { s.fn(); });
    var done = [];
    tweens = tweens.filter(function (w) {
      w.t += dt;
      var u = Math.min(1, w.t / w.d);
      w.obj[w.key] = w.from + (w.to - w.from) * (1 - (1 - u) * (1 - u));
      if (u < 1) return true;
      done.push(w);
      return false;
    });
    done.forEach(function (w) { if (w.then) w.then(); });
    st.shake = Math.max(0, st.shake - dt * 3);
    st.guard = Math.max(0, st.guard - dt * 0.9);
    pose.hero.flash = Math.max(0, pose.hero.flash - dt);
    pose.monster.flash = Math.max(0, pose.monster.flash - dt);
    pose.ally.flash = Math.max(0, pose.ally.flash - dt);
    pose.hero.hit = Math.max(0, pose.hero.hit - dt);
    pose.monster.hit = Math.max(0, pose.monster.hit - dt);
    pose.ally.hit = Math.max(0, pose.ally.hit - dt);
  }

  function frame(t, dt) {
    var rect = cv.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
    if (!rect.width || !rect.height) return;
    var plate = current.node.plateHost.firstChild;
    var key = rect.width + 'x' + rect.height + '@' + d + '/' + (plate ? plate.offsetHeight : 0) +
      (rect.width > rect.height * 1.05 ? '' : '/' + Math.round(menuTop(rect)));
    if (key !== sized) { sized = key; size(rect, d); }
    advance(dt);

    var plain = isSimple(), i;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = true;
    var q = still ? 0 : st.shake;
    var ox = Math.round(Math.sin(t * 71) * q * 2) * k, oy = Math.round(Math.cos(t * 57) * q * 1.3) * k;
    g.fillStyle = '#0e111c';
    g.fillRect(0, 0, W, H);
    g.translate(ox, oy);
    if (!plain && (made.mixAt === null || t < made.mixAt || (t - made.mixAt) * 1000 >= MIX_MS)) {
      compose(t, still ? 1 : 1 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 12.7) * 0.035);
    }
    g.drawImage(plain ? made.back : made.mix, -made.back.rim, -made.back.rim);
    // The dust moves fast enough to be drawn on every frame.
    if (!plain && !still && !current.wx) {
      var l = lamp();
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < dust.length; i++) {
        var mote = dust[i], yy = (mote.r + t * 0.018 * mote.s) % 1;
        var x = l.x + Math.sin(mote.a + t * 0.22 * mote.s) * l.u * (0.05 + yy * 0.24);
        var z = Math.max(1, Math.round(e1 * (mote.s > 0.8 ? 1.5 : 1)));
        g.globalAlpha = Math.sin(yy * Math.PI) * 0.75 * mote.s;
        g.fillStyle = '#ffd890';
        g.fillRect(x, l.y + yy * l.u * 0.55, z, z);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }

    g.imageSmoothingEnabled = false;
    // Who stands lower on the screen is nearer; the one who strikes is in front, so its weapon shows.
    var at = {}, order = ['monster', 'ally', 'hero'].filter(function (who) { return who !== 'ally' || allyShown(); });
    order.sort(function (a, b) {
      return (pose[a].hit > 0) - (pose[b].hit > 0) || (current.scene.monster.boss && (a === 'monster' ? -1 : b === 'monster' ? 1 : 0)) || base(a) - base(b);
    });
    order.forEach(function (who) { at[who] = figure(who, t); });
    var foe = at.monster, self = at.hero;
    if (current.scene.legend) legendMark(self, t);
    weatherFront(t);
    g.globalCompositeOperation = 'lighter';
    var eye = current.scene.monster.eye;
    var ex = foe.x + eye[0] * k, ey = foe.y + eye[1] * k, pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 6);
    if (st.charge && st.monsterGone < 1) {
      stamp(made.eye, ex, ey, (34 + pulse * 14) * e1, 0.9);
      var sparks = still ? 0 : (plain ? 6 : 18);
      for (i = 0; i < sparks; i++) {
        var v = 1 - ((t * 0.9 + i / sparks) % 1), a = i * 2.4;
        stamp(made.spark, ex + Math.cos(a) * v * 90 * e1, ey + Math.sin(a) * v * 70 * e1, 4 * e1, (1 - v) * 0.9);
      }
    }
    if (!st.charge && current.scene.monster.eyeGlow && pose.monster.hit <= 0 && st.monsterGone === 0) stamp(made.eye, ex, ey, 13 * e1, 0.5);
    if (st.guard > 0) { var h = mid('hero'); stamp(made.guard, h.x, h.y, 95 * e1, Math.min(0.8, st.guard)); }
    for (i = fx.length - 1; i >= 0; i--) {
      var f = fx[i];
      f.t += dt;
      var p = f.t / f.d;
      if (p < 0) continue;
      if (p >= 1) { fx.splice(i, 1); continue; }
      if (f.arc) arc(f, p);
      else if (f.bolt) fly(f, p);
      else if (f.gather) stamp(made[f.m], f.x, f.y, (8 + p * 22) * e1, 0.4 + p * 0.6);
      else stamp(made[f.m], f.x + f.vx * p * e1, f.y + (f.vy * p + f.g * p * p) * e1, f.s * e1 * (1 - p * 0.5), 1 - p);
    }
    g.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = true;

    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (i = nums.length - 1; i >= 0; i--) {
      var n = nums[i];
      n.t += dt;
      var life = n.t / 1.1;
      if (life >= 1) { nums.splice(i, 1); continue; }
      var grow = life < 0.15 && !still ? life / 0.15 : 1;
      var px = Math.max(19 * dpr, H * 0.042) * (n.big ? 1.35 : 1);
      g.globalAlpha = life > 0.7 ? (1 - life) / 0.3 : 1;
      g.font = '600 ' + Math.round(px * (0.7 + 0.3 * grow)) + 'px "Vollkorn SC", Georgia, serif';
      g.lineWidth = px * 0.2;
      g.strokeStyle = '#0c0f1b';
      // Numbers stay below the plate and the charge warning under it (upright: below the messages), and inside the stage.
      var warn = current.warn, low = !wide ? Math.max(under, messagesEnd(rect)) : st.charge ? Math.max(under, warn.offsetTop + warn.offsetHeight || 0) : under;
      var ny = Math.max((low + 8) * dpr + px, n.y - (still ? 4 : life * 11) * k);
      var half = g.measureText ? g.measureText(n.s).width / 2 + px * 0.2 : 0;
      var nx = Math.min(W - half, Math.max(half, n.x));
      g.strokeText(n.s, nx, ny);
      g.fillStyle = n.c;
      g.fillText(n.s, nx, ny);
    }
    g.globalAlpha = 1;
  }

  // Whether the picture needs the full frame rate. Everything else on an idle scene moves in whole
  // art pixels, slower than the idle rate.
  function busy() {
    if (!ready()) return true;
    var wx = current.wx;
    return !!(sched.length || tweens.length || fx.length || nums.length || st.shake || st.guard || st.charge ||
      pose.hero.flash || pose.hero.hit || pose.monster.flash || pose.monster.hit || pose.ally.flash || pose.ally.hit ||
      (wx && !wx.under && (wx.kind === 'rain' || wx.kind === 'storm')));
  }

  function loop(ms) {
    // Stops once the canvas has left the page; element() starts it again.
    if (!cv || cv.isConnected === false) { running = false; lastMs = null; return; }
    // 120 Hz screens: every other frame is enough for this art and halves the work. An idle scene
    // needs fewer still.
    if (lastMs !== null && ms - lastMs < (busy() ? MIN_FRAME_MS : IDLE_FRAME_MS)) { window.requestAnimationFrame(loop); return; }
    var dt = lastMs === null ? 0 : Math.min(0.05, Math.max(0, (ms - lastMs) / 1000));
    lastMs = ms;
    try {
      if (ready()) frame(ms / 1000, dt);
    } catch (e) {
      running = false;
      lastMs = null;
      if (window.console) window.console.error(e);
      failSet(current.scene.key);
      return;
    }
    window.requestAnimationFrame(loop);
  }

  function start() {
    if (running) return;
    running = true;
    lastMs = null;
    window.requestAnimationFrame(loop);
  }

  return {
    sceneFor: sceneFor,
    // The standing hero, for the pictures outside a fight (js/ui/eidolons.js, townmap.js, screen-status.js).
    heroPicture: function (character) { return heroFor(Game.Data.battleScenes, character); },
    // The Legendary detail with its left and bottom edge in art pixels from the hero's feet, or null.
    legendPicture: function (character) {
      var d = legendFor(Game.Data.battleScenes, character);
      return d && { file: d.file, size: d.size, at: [LEGEND_X - (d.size[0] >> 1), LEGEND_Y - (d.size[1] >> 1)] };
    },
    isStill: function () { return still; },
    parseLine: parseLine,
    element: element,
    preload: preload,
    sync: sync,
    // The way into a fight (js/ui/transition.js) still covers the scene when its first lines come.
    delayFirst: function (seconds) { lead = seconds; },
    // Where the figures stand, in CSS pixels of the scene (tests/browser/battles.spec.js); empty before the first picture.
    places: function () {
      var out = {};
      if (!sized) return out;
      ['hero', 'monster', 'ally'].forEach(function (who) {
        if (who === 'ally' && !allyShown()) return;
        var d = part(who), p = pose[who];
        out[who] = { left: p.x0 / dpr, right: (p.x0 + d.size[0] * k) / dpr, top: (p.y0 - (d.size[1] + (d.float || 0)) * k) / dpr, feet: p.y0 / dpr };
      });
      return out;
    },
    // True when there is nothing to wait for: the fight's pictures are there, or it has none.
    settled: function () { return !current || !Game.state.battle || current.battle !== Game.state.battle || ready(); },
    isSimple: isSimple,
    setSimple: setSimple
  };
})();

window.Game = Game;
