// HeroRPG remake — the hunting trip on screen (docs/SPEC-HUNTING-TRIPS.md section 12): the panels on the Explore
// screen, the clock that lets time pass, and the calls when something waits while the player looks elsewhere.

var Game = window.Game || {};

Game.UI = Game.UI || {};

Game.UI.Trip = (function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var notify = S.notify;

  var TICK_MS = 200;
  var MEET_MS = 900;          // [invented] how long a foe is seen before the fight opens
  var SLIP_MS = 2500;         // [invented] the same, when it can be slipped past
  var FOE_HEIGHT = 66;        // [invented] art pixels
  var NOTIFY_KEY = 'herorpg_notify'; // per browser, like the permission itself, so not in the save
  var TAG = 'herorpg-trip';
  var CALL_ICON = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="#c4473a"/>' +
    '<path d="M14 6h4l-1 13h-2z M14 22h4v4h-4z" fill="#fff"/></svg>');

  var STANCES = {
    stalk: { name: 'Stalk', text: 'More fights' },
    balanced: { name: 'Balanced', text: 'As it comes' },
    gather: { name: 'Gather', text: 'More finds' },
    sneak: { name: 'Sneak', text: 'Less danger, fewer fights, more tracks' }
  };

  var stance = 'balanced';    // the one to set out with
  var last = 0;               // when time was last counted; 0: not walking
  var timer = null;
  var meetTimer = null;
  var called = null;          // the waiting thing the player was called for
  var ended = null;           // the finished trip, shown until the next one
  var fighting = null;        // the trip whose fight was opened last: an escape from it ends it
  var picking = false;        // the list of monsters for Marked Bait is open
  var bar = null;
  var pressing = false;       // a redraw between press and release would swallow the click
  var late = false;           // a redraw waits for that release

  function T() { return Game.Trip; }
  function pct(share) { return Math.round(share * 100) + '%'; }
  function monster(id) { return Game.Battle.getMonsterDef(id); }
  function hidden() { return typeof document !== 'undefined' && !!document.hidden; }

  // ---------------- Time ----------------

  function run() {
    if (!timer && typeof setInterval === 'function') {
      timer = setInterval(tick, TICK_MS);
      if (timer && typeof timer.unref === 'function') timer.unref(); // Node test runs
    }
  }

  // Counts the time since the last call. A page in the background is called rarely or not at all; the first call
  // after that makes up for it, up to the first fight or choice.
  function tick() {
    var t = Game.state && T() ? T().get() : null;
    if (!t) {
      last = 0;
      if (timer) { clearInterval(timer); timer = null; }
      return sync();
    }
    var now = Date.now();
    var walking = t.phase === 'walk' && !t.paused && !Game.state.battle;
    var passed = walking && last ? Math.max(0, now - last) : 0;
    last = walking ? now : 0;
    if (!passed) return;
    var events = T().advance(passed);
    if (!events.length) return drawBar(t);
    if (T().get() && T().get().phase !== 'walk') last = 0;
    redraw();
    sync();
  }

  // Shows what the turns brought. A button that had the focus keeps it.
  function redraw() {
    if (pressing) { late = true; return; }
    late = false;
    if (S.getCurrentScreen() !== 'explore') { Game.renderStatusBars(); return; }
    var focused = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-trip');
    S.refreshExplore();
    var again = focused && document.querySelector('[data-trip="' + focused + '"]');
    if (again) again.focus({ preventScroll: true });
    show('huntwaiting', 'nearest');
  }

  function show(id, where) {
    var node = document.getElementById(id);
    if (node && node.scrollIntoView) node.scrollIntoView({ block: where });
  }

  function drawBar(t) {
    if (bar) bar.style.width = pct(t.progress);
  }

  // ---------------- Calling the player ----------------

  function callText(w) {
    return (w.kind === 'fight' || w.kind === 'champion' ? 'Fight! ' : '') + w.title;
  }

  // Runs after every change of screen, of the trip and of the page's visibility.
  function sync() {
    if (typeof document === 'undefined') return;
    var t = Game.state && Game.state.character && T() ? T().get() : null;
    if (t) run();
    var w = t && !Game.state.battle ? t.waiting : null;
    var away = !!w && S.getCurrentScreen() !== 'explore';
    popup(away ? w : null);
    setTab(w && hidden() ? w : null);
    if (w && (away || hidden())) {
      if (called !== w) {
        called = w;
        if (hidden()) systemNote(w);
      }
      stopMeeting();
      return;
    }
    if (called) {
      called = null;
      closeNotes();
    }
    if (w && w.kind === 'fight') meetSoon(w);
    else stopMeeting();
  }

  function stopMeeting() {
    if (meetTimer) clearTimeout(meetTimer);
    meetTimer = null;
  }

  function meetSoon(w) {
    if (meetTimer || typeof setTimeout !== 'function') return;
    meetTimer = setTimeout(function () {
      meetTimer = null;
      var t = T().get();
      if (t && t.waiting === w && S.getCurrentScreen() === 'explore' && !hidden()) reply('fight');
    }, w.slip ? SLIP_MS : MEET_MS);
    if (meetTimer && typeof meetTimer.unref === 'function') meetTimer.unref();
  }

  function popup(w) {
    var box = document.getElementById('tripcall');
    if (!box) return;
    box.innerHTML = '';
    box.className = w ? 'tripcall-on' : '';
    if (!w) return;
    box.appendChild(el('div', {}, [el('b', {}, [callText(w)]), el('div', { class: 'smallfont' }, ['Your trip waits for you.'])]));
    box.appendChild(el('button', { class: 'button', onclick: function () { S.navigate('explore'); } }, ['Go there']));
  }

  var pageTitle = null;
  var pageIcon;

  function setTab(w) {
    if (!w && pageTitle === null) return;
    var link = document.querySelector ? document.querySelector('link[rel="icon"]') : null;
    if (w) {
      if (pageTitle === null) {
        pageTitle = document.title;
        pageIcon = link;
        if (!link && document.head) {
          link = document.createElement('link');
          link.setAttribute('rel', 'icon');
          document.head.appendChild(link);
        }
        if (link) link.href = CALL_ICON;
      }
      document.title = callText(w);
      return;
    }
    document.title = pageTitle;
    pageTitle = null;
    if (link && !pageIcon) {
      link.href = 'data:,';
      link.parentNode.removeChild(link);
    }
  }

  // ---- Notifications of the browser ----

  function canNotify() {
    return typeof window.Notification === 'function' && window.isSecureContext && window.location.protocol !== 'file:';
  }

  function notifyOn() {
    try {
      return canNotify() && window.Notification.permission === 'granted' && window.localStorage.getItem(NOTIFY_KEY) === 'on';
    } catch (e) {
      return false;
    }
  }

  function setNotify(on) {
    try { window.localStorage.setItem(NOTIFY_KEY, on ? 'on' : 'off'); } catch (e) { /* stays off */ }
    S.refreshExplore();
  }

  function toggleNotify() {
    if (notifyOn()) return setNotify(false);
    if (window.Notification.permission === 'granted') return setNotify(true);
    // Old browsers take a callback, new ones return a promise.
    var asked = window.Notification.requestPermission(answered);
    if (asked && asked.then) asked.then(answered);
    function answered(answer) {
      if (answer === 'denied') notify('Your browser does not allow notifications for this page. You can change that in its site settings.');
      setNotify(answer === 'granted');
    }
  }

  function worker() {
    return window.navigator && window.navigator.serviceWorker
      ? window.navigator.serviceWorker.getRegistration() : Promise.resolve(null);
  }

  var openNote = null;

  function systemNote(w) {
    if (!notifyOn()) return;
    var options = { body: w.kind === 'news' ? w.text : 'Your hunting trip waits for you.', tag: TAG };
    if (w.monsterId) options.icon = Game.UI.icon(w.monsterId, 48).src;
    worker().then(function (reg) {
      // Phones only allow notifications of a service worker.
      if (reg && reg.showNotification) return reg.showNotification(callText(w), options);
      openNote = new window.Notification(callText(w), options);
      openNote.onclick = function () { window.focus(); };
    }).catch(function () { /* the tab's title still calls */ });
  }

  function closeNotes() {
    if (openNote) openNote.close();
    openNote = null;
    if (!notifyOn()) return;
    worker().then(function (reg) {
      return reg && reg.getNotifications && reg.getNotifications({ tag: TAG }).then(function (list) {
        list.forEach(function (n) { n.close(); });
      });
    }).catch(function () {});
  }

  // ---------------- Commands ----------------

  function setOut(toLair) {
    var res = T().start({ stance: stance, lair: !!toLair });
    if (!res.ok) { notify(res.message); return; }
    ended = null;
    fighting = null;
    picking = false;
    last = Date.now();
    Game.persist();
    run();
    S.navigate('explore');
    // On a phone held sideways the page's top would hide the trip.
    if (window.innerHeight <= 500) show('trippanel', 'start');
    else S.scrollToTop();
  }

  // The running trip, or a new one.
  function open() {
    if (T().get()) S.navigate('explore');
    else setOut(false);
  }

  // True when the player agrees to lose the tracks or the thief, or there is neither. what: 'If you go back'.
  function mayLeave(what) {
    var t = T().get();
    if (!t || T().held()) return true; // the game itself says why not
    if (t.hideout) {
      return window.confirm('You are after the thief. ' + what + ', your stolen gold is lost' +
        (t.track ? ', and so are the tracks you follow' : '') + '. Continue?');
    }
    return !t.track || window.confirm('You are following tracks. ' + what + ', you lose them. Continue?');
  }

  function goBack() {
    if (!mayLeave('If you go back')) return;
    var res = T().stop();
    if (res.ok) ended = res.trip;
    Game.persist();
    S.refreshExplore();
    sync();
  }

  function reply(key) {
    var res = T().answer(key);
    if (!res.ok) { notify(res.message); return; }
    if (res.battle) {
      fighting = T().get();
      stopMeeting();
      S.openBattle();
      return;
    }
    last = 0;
    S.refreshExplore();
    show('huntwaiting', 'nearest'); // an answer can bring the next thing to read
    sync();
  }

  // ---------------- Panels ----------------

  function button(label, onclick, attrs) {
    var all = { class: 'button', onclick: onclick };
    Object.keys(attrs || {}).forEach(function (k) { all[k] = attrs[k]; });
    return el('button', all, [].concat(label));
  }

  function stanceButtons(c, here, current, choose) {
    return el('div', { class: 'trip-stances', role: 'group', 'aria-label': 'Stance' }, T().STANCES.map(function (id) {
      var rule = BALANCE.TRIP_STANCES[id];
      var skill = rule.skill && c.skills[rule.skill];
      return button([
        el('b', {}, [STANCES[id].name]), ' ' + rule.seconds + ' s',
        el('span', { class: 'trip-sub' }, [STANCES[id].text]),
        el('span', { class: 'trip-sub' }, [skill ? rule.skill + ' ' + skill.level : '\u00a0'])
      ], function () { choose(id); }, { 'data-trip': id, class: 'button trip-stance' + (id === current ? ' trip-on' : ''), 'aria-pressed': id === current ? 'true' : 'false' });
    }));
  }

  function odds(c, here, current) {
    var fight = T().fightChance(c, here, current);
    return el('div', { class: 'trip-odds-row' }, [
      el('span', { class: 'smallfont' }, ['Fight ' + pct(fight)]),
      el('span', { class: 'trip-odds', 'aria-hidden': 'true' }, [el('span', { style: 'width:' + pct(fight) + ';' })]),
      el('span', { class: 'smallfont' }, ['Find ' + pct(1 - fight)])
    ]);
  }

  // The Lair of this area: its level, the clues, or the way there.
  function lairRow(c, here, go) {
    if (!here.lair) return null;
    var boss = monster(here.lair.monsterId);
    var known = T().lairFound(c, here.id);
    var low = c.level < here.lair.minLevel;
    var clues = T().clues(c, here.id) + ' of ' + BALANCE.TRIP_LAIR_CLUES + ' clues';
    return el('div', { class: 'stat-row mt8 trip-lair' }, [
      Game.UI.icon(boss.id, 48),
      el('div', { class: 'trip-lair-text' }, [
        el('b', {}, [known ? here.lair.name : 'A hidden Lair']),
        el('div', { class: 'smallfont' }, [boss.name + ' [BOSS], Lv ' + boss.level]),
        low ? el('div', { class: 'tinyfont req-bad' }, ['Requires Level ' + here.lair.minLevel])
          : known ? null
          : el('div', { class: 'tinyfont' }, [clues + '. Trips here turn up more.'])
      ]),
      known && !low && go ? button('Head for the Lair', go) : null
    ]);
  }

  function pictureOf(itemId, count) {
    var item = Game.Inventory.getItem(itemId);
    return el('span', { class: 'trip-find smallfont' }, [Game.UI.icon(itemId, 32), (item ? item.name : itemId) + (count > 1 ? ' ×' + count : '')]);
  }

  function findsRow(t) {
    var ids = Object.keys(t.finds);
    if (!ids.length && !t.gold) return null;
    return el('div', { class: 'trip-finds' }, [
      t.gold ? el('b', { class: 'smallfont' }, [Game.UI.amountText(t.gold + ' gold')]) : null
    ].concat(ids.map(function (id) { return pictureOf(id, t.finds[id]); })));
  }

  // Before a trip. rows: what stands between the monsters and Camp (an Eidolon's rival).
  function homePanel(c, here) {
    var box = el('div', {});
    var escaped = fighting && fighting.battle && fighting.battle.phase === 'fled';
    if (escaped) ended = fighting;
    if (ended) {
      box.appendChild(el('div', { class: 'trip-ended' }, [
        el('b', {}, [escaped ? 'You escaped, and your trip is over' : 'Back from the hunt']),
        el('div', { class: 'smallfont' }, ['You were out for ' + ended.turns + (ended.turns === 1 ? ' turn' : ' turns') + '.']),
        findsRow(ended)
      ]));
    }
    box.appendChild(el('div', { class: 'smallfont mt8' }, [
      'Set out, and every few seconds something happens. The longer you stay out, the more you gain and the stronger your foes get.'
    ]));
    box.appendChild(stanceButtons(c, here, stance, function (id) { stance = id; S.refreshExplore(); }));
    box.appendChild(odds(c, here, stance));
    var bonus = bonusLine(c, here);
    if (bonus) box.appendChild(bonus);
    box.appendChild(button('Set out', function () { setOut(false); }, { class: 'button trip-main', 'data-tip': 'hunt' }));
    var lair = lairRow(c, here, function () { setOut(true); });
    if (lair) box.appendChild(lair);
    return box;
  }

  // The picture at the top while the hero is out: the place, the hero walking and what stands in the way.
  function scene(t, here) {
    var data = Game.Data.battleScenes;
    var place = data && data.areas[here.id];
    var heroOf = Game.UI.BattleScene && Game.UI.BattleScene.heroPicture;
    if (!place || !heroOf || !Game.UI.sceneSrc) return null;
    var hero = heroOf(t.hero);
    var frame = el('div', { class: 'town-view company company-wild trip-scene' });
    var back = el('img', { class: 'company-back', alt: '', style: '--x: ' + Math.round(50 + 35 * Math.sin(t.turns * 0.35)) + '%;' });
    back.onerror = function () { frame.className = 'bscene-off'; };
    back.src = Game.UI.sceneSrc(place.file);
    frame.appendChild(back);
    var group = el('div', { class: 'company-group' });
    function art(n) { return 'calc(var(--s) * ' + n + 'px)'; }
    function sprite(file, side, size, feet, cls, lift) {
      group.appendChild(el('div', { class: 'company-shadow', style: side + ': calc(var(--at) - ' + art(15) + '); width: ' + art(30) + ';' }));
      var img = el('img', { class: 'company-sprite ' + cls, alt: '',
        style: side + ': calc(var(--at) - ' + art(side === 'left' ? feet : size[0] - feet) + '); width: ' + art(size[0]) +
          '; height: ' + art(size[1]) + '; margin-bottom: ' + art(lift || 0) + ';' });
      img.onerror = function () { group.className = 'bscene-off'; };
      img.src = Game.UI.sceneSrc(file);
      group.appendChild(img);
    }
    sprite(hero.file, 'left', hero.size, hero.feet, 'company-hero' + (t.phase === 'walk' && !t.paused ? ' trip-walk' : ''));
    var kind = t.waiting && t.waiting.kind;
    var foe = kind === 'thief' || kind === 'robbed' ? BALANCE.TRIP_THIEF_ID
      : ['fight', 'champion', 'lair'].indexOf(kind) !== -1 ? t.waiting.monsterId : null;
    var art2 = kind === 'merchant' ? data.folk.road_merchant : foe && data.monsters[foe];
    if (art2) {
      var k = Math.min(1, FOE_HEIGHT / art2.size[1]); // a giant would not fit into this low picture
      sprite(art2.file, 'right', [art2.size[0] * k, art2.size[1] * k], art2.feet * k, 'trip-foe', (art2.float || 0) * k);
    }
    frame.appendChild(group);
    return frame;
  }

  function weatherLine(c, here) {
    var E = Game.Elements;
    if (!E || !E.areaElements(here.id)) return null;
    var effect = E.modText(E.envFor(c, here.id).mods);
    return el('div', { class: 'smallfont trip-weather' }, [
      el('b', {}, [E.weatherAt(c, here.id).name]), effect ? ': ' + effect : '',
      E.changing(c) ? '. The sky is changing.' : ''
    ]);
  }

  function counters(t) {
    function one(value, label) {
      return el('div', {}, [el('b', {}, [value]), el('span', { class: 'smallfont' }, [label])]);
    }
    return el('div', { class: 'trip-counters' }, [
      one(String(t.turns), t.turns === 1 ? 'turn' : 'turns'),
      one('+' + pct(T().reward(t)), 'rewards'),
      one('+' + (Math.round(t.danger * 1000) / 10) + '%', 'danger')
    ]);
  }

  // Trophies and known ground: what a trip here starts with.
  function bonusLine(c, here) {
    var bonus = T().startBonus(c, here.id);
    if (!bonus) return null;
    var why = [];
    var n = T().trophies(c).length;
    if (n) why.push(n + (n === 1 ? ' trophy' : ' trophies'));
    if (T().knownGround(c, here.id)) why.push('known ground');
    return el('div', { class: 'smallfont mt4 trip-bonus' }, ['You start with +' + pct(bonus) + ' rewards: ' + why.join(', ') + '.']);
  }

  function trackRow(t) {
    if (!t.track) return null;
    var marks = '';
    for (var i = 1; i <= BALANCE.TRIP_TRACK_SIGNS; i++) marks += i <= t.track.signs ? '●' : '○';
    return el('div', { class: 'trip-track smallfont' }, [
      Game.UI.icon(t.track.monsterId, 32),
      el('span', {}, [t.track.legend ? 'Following ' + monster(t.track.monsterId).name + ' ' : 'Following tracks ', el('span', { 'aria-label': t.track.signs + ' of ' + BALANCE.TRIP_TRACK_SIGNS + ' signs' }, [marks]),
        '. If you stop, you lose them.', traitLine(t.track.affix)])
    ]);
  }

  function traitLine(affix) {
    if (!affix || !Game.UI.Eidolons) return null;
    var trait = Game.UI.Eidolons.trait(affix);
    return el('span', { class: 'trip-sub' }, ['Champion trait: ' + trait.name + '. ' + trait.text]);
  }

  function hideoutRow(t) {
    if (!t.hideout) return null;
    return el('div', { class: 'trip-track smallfont' }, [
      Game.UI.icon(BALANCE.TRIP_THIEF_ID, 32),
      el('span', {}, [Game.UI.amountText('After the thief with your ' + t.hideout.stolen + ' gold. If you stop, it is lost.')])
    ]);
  }

  function trailRow(t) {
    if (!t.trail) return null;
    var name = monster(t.trail.monsterId).name;
    var signs = BALANCE.TRIP_TRAIL_SIGNS;
    var text;
    if (t.trail.signs >= signs) {
      text = ['Hunting ground of the ' + name + ': most fights here are with it.'];
    } else {
      var marks = '';
      for (var i = 1; i <= signs; i++) marks += i <= t.trail.signs ? '●' : '○';
      text = ['On the trail of ' + Game.Battle.withA(name, true) + ' ',
        el('span', { 'aria-label': t.trail.signs + ' of ' + signs + ' signs' }, [marks])];
    }
    return el('div', { class: 'trip-track trip-trail smallfont' }, [Game.UI.icon(t.trail.monsterId, 32), el('span', {}, text)]);
  }

  function runningPanel(t, here) {
    var c = t.hero;
    var panel = el('div', { class: 'panel trip-panel', id: 'trippanel' });
    var view = scene(t, here);
    if (view) panel.appendChild(view);
    bar = el('span', { class: 'trip-bar-fill', style: 'width:' + pct(t.progress) + ';' });
    panel.appendChild(el('div', { class: 'trip-bar', 'aria-hidden': 'true' }, [bar]));
    var weather = weatherLine(c, here);
    if (weather) panel.appendChild(weather);
    if (t.phase === 'choice') panel.appendChild(choicePanel(t, here));
    panel.appendChild(counters(t));
    [hideoutRow(t), trackRow(t), trailRow(t)].forEach(function (row) { if (row) panel.appendChild(row); });
    if (t.lairWalk) {
      panel.appendChild(el('div', { class: 'trip-track smallfont' }, [Game.UI.icon(here.lair.monsterId, 32),
        el('span', {}, ['On the way to ' + here.lair.name + ': ' + t.lairWalk + (t.lairWalk === 1 ? ' turn' : ' turns') + ' to go.'])]));
    }
    if (t.phase === 'choice') return panel;

    panel.appendChild(stanceButtons(c, here, t.stance, function (id) {
      tick();
      T().setStance(id);
      stance = id;
      S.refreshExplore();
    }));
    panel.appendChild(odds(c, here, t.stance));
    var items = [itemButton(t, 'hunters_bait', 'fights'), itemButton(t, 'herb_pouch', 'double finds'), markedButton(t)];
    // Only there for a hero who has one, so that the row stays small.
    if (t.brew || carriedCount(t, 'travellers_brew')) items.push(itemButton(t, 'travellers_brew', 'calm turns'));
    panel.appendChild(el('div', { class: 'trip-row trip-items' }, items));
    if (picking) panel.appendChild(markList(t, here));
    panel.appendChild(el('ul', { class: 'trip-log smallfont', 'aria-live': 'polite' }, t.log.slice(0, 5).map(function (line) { return el('li', {}, [line]); })));
    panel.appendChild(el('div', { class: 'trip-row' }, [
      button(t.paused ? 'Continue' : 'Pause', function () {
        tick();
        T().setPaused(!t.paused);
        last = 0;
        S.refreshExplore();
      }, { 'data-trip': 'pause' }),
      button('Go back', goBack, { 'data-trip': 'back' })
    ]));
    if (T().lairOpen(c, here) && t.lairWalk === null) {
      panel.appendChild(lairRow(c, here, function () { T().headForLair(); S.refreshExplore(); }));
    } else if (T().clueOpen(c, here)) panel.appendChild(lairRow(c, here));
    var finds = findsRow(t);
    if (finds) panel.appendChild(el('div', { class: 'mt8' }, [el('b', { class: 'smallfont' }, ['This trip:']), finds]));
    if (canNotify()) {
      panel.appendChild(el('div', { class: 'trip-notify smallfont' }, [
        button('Notifications: ' + (notifyOn() ? 'on' : 'off'), toggleNotify),
        ' Your browser calls you when a fight or a choice waits and you are looking at something else.'
      ]));
    }
    return panel;
  }

  function carriedCount(t, itemId) {
    return t.hero.inventory.filter(function (id) { return id === itemId; }).length;
  }

  function use(itemId, monsterId) {
    var res = T().useItem(itemId, monsterId);
    if (!res.ok) notify(res.message);
    picking = false;
    S.refreshExplore();
  }

  function itemButton(t, itemId, what) {
    var item = Game.Inventory.getItem(itemId);
    var have = carriedCount(t, itemId);
    var left = t[item.trip];
    var other = item.trip === 'bait' && t.marked; // the two baits do not work at the same time
    return button([Game.UI.icon(itemId, 32), el('span', {}, [
      item.name + ' ×' + have,
      el('span', { class: 'trip-sub' }, [left ? left + ' ' + what + ' left' : 'Next ' + T().uses(t.hero, item) + ': ' + what])
    ])], function () { use(itemId); },
    { 'data-trip': itemId, class: 'button trip-item', disabled: !have || left || other ? 'disabled' : null });
  }

  function markedButton(t) {
    var item = Game.Inventory.getItem('marked_bait');
    var have = carriedCount(t, item.id);
    var works = t.marked;
    return button([Game.UI.icon(item.id, 32), el('span', {}, [
      item.name + ' ×' + have,
      el('span', { class: 'trip-sub' }, [works
        ? monster(works.monsterId).name + ', ' + works.left + (works.left === 1 ? ' fight' : ' fights') + ' left'
        : 'Next ' + BALANCE.TRIP_ITEM_USES + ': fights with one kind'])
    ])], function () {
      picking = !picking;
      S.refreshExplore();
    }, { 'data-trip': item.id, class: 'button trip-item', 'aria-expanded': picking ? 'true' : 'false',
      disabled: !have || works || t.bait > 0 ? 'disabled' : null });
  }

  // The monsters of the area, to pick one for Marked Bait.
  function markList(t, here) {
    var seen = Game.World.nonBossPool(here).filter(function (id, i, all) { return all.indexOf(id) === i; });
    return el('div', { class: 'trip-marks', role: 'group', 'aria-label': 'Marked Bait: pick a monster' }, seen.map(function (id) {
      return button([Game.UI.icon(id, 32), el('span', {}, [monster(id).name])], function () { use('marked_bait', id); },
        { 'data-trip': 'mark-' + id, class: 'button trip-item' });
    }));
  }

  // ---------------- What waits for an answer ----------------

  function above(levels) {
    return levels > 0 ? ' It is ' + levels + (levels === 1 ? ' level' : ' levels') + ' above you.' : '';
  }

  var CHOICES = {
    fight: function (w, here) {
      var m = monster(w.monsterId);
      if (w.fight === 'hideout' || w.fight === 'leader') {
        var lv = ' Lv ' + T().thiefStats(here).level + '.';
        return {
          text: (w.fight === 'hideout' ? 'The thief turns to face you.' : 'The leader of the thieves stands up from beside a chest.') + lv,
          answers: [['fight', 'Fight']]
        };
      }
      if (w.fight === 'legend') {
        return { text: 'The tracks end here. ' + m.name + ', Lv ' + m.level + ', stands before you.', answers: [['fight', 'Fight']] };
      }
      return {
        text: w.fight === 'beast' ? 'The tracks end here. This is what you were following, Lv ' + m.level + '.'
          : 'It has seen you. Lv ' + m.level + '.',
        answers: w.slip ? [['fight', 'Fight'], ['slip', 'Slip past']] : [['fight', 'Fight']]
      };
    },
    track: function (w) {
      if (w.legend) {
        return {
          text: 'You know these signs. ' + monster(w.monsterId).name + ' has passed here.' + above(w.above) +
            ' Two more signs lead you to it. It is far stronger than its neighbours.',
          icon: w.monsterId,
          answers: [['follow', 'Follow the tracks'], ['leave', 'Leave them']]
        };
      }
      var rest = above(w.above) + ' Two more signs lead you to it. It pays double, and its chance of an item is three times as high.';
      if (w.choice) {
        return {
          text: 'A Champion passed here. You read the tracks well enough to pick which one you follow. The strongest comes first.' + rest,
          affix: w.affix, pick: w.choice, answers: [['leave', 'Leave them']]
        };
      }
      return {
        text: 'A ' + monster(w.monsterId).name + ' passed here, and this one is a Champion.' + rest,
        icon: w.monsterId,
        affix: w.affix,
        answers: [['follow', 'Follow the tracks'], ['leave', 'Leave them']]
      };
    },
    thief: function (w, here, c) {
      var pocket = T().unlocked(c, 'pickPocket')
        ? [['pocket', 'Pick their pocket (' + pct(BALANCE.TRIP_POCKET_CHANCE) + ', or you fight)']] : [];
      if (w.stolen) {
        return {
          text: 'You see the thief who robbed you, counting your ' + w.stolen + ' gold. If you win, you get it back.',
          answers: [['confront', 'Confront the thief']].concat(pocket, [['ignore', 'Let it go']])
        };
      }
      return {
        text: 'A thief has seen the gold you carry. Gold in your Vault is safe.',
        answers: [['confront', 'Confront the thief']].concat(pocket, [['toll', 'Drop ' + w.toll + ' gold and get away'],
          ['ignore', 'Ignore it (half the time you lose ' + w.loss + ' gold)']])
      };
    },
    robbed: function (w) {
      return {
        text: 'The thief runs off with your ' + w.stolen + ' gold, and leaves a clear trail. Follow it to their hideout, ' +
          'where two fights wait: the thief, then the leader. Win both for your gold and a chest.',
        answers: [['follow', 'Follow the trail'], ['letgo', 'Let them go']]
      };
    },
    touch: function (w) {
      return { text: 'Your quest speaks of this place: ' + w.touch.name + '.',
        answers: [['touch', w.touch.verb || 'Touch it'], ['leave', 'Walk on']] };
    },
    trail: function (w) {
      return {
        text: Game.Battle.withA(monster(w.monsterId).name) + ' passed here. Your quest "' + w.name + '" needs it. ' +
          'Follow the trail to find where it hunts.',
        icon: w.monsterId,
        answers: [['follow', 'Follow the trail'], ['leave', 'Leave it']]
      };
    },
    road: function (w, here, c) {
      var event = Game.Data.roadEvents.filter(function (e) { return e.id === w.eventId; })[0];
      var full = Game.Quests.isFull(c);
      var missing = full ? [Game.Quests.fullText(c) + ' Cancel a quest in your Journal to make room, or walk on. You can meet this again on a later trip.'] : [];
      var answers = event.choices.map(function (choice) {
        if (!choice.needs) return [choice.questId, choice.label, full];
        var id = T().carried(c, choice.needs);
        if (id) return [choice.questId, choice.label + ' (hand over ' + Game.Inventory.getItem(id).name + ')', full];
        var healing = choice.needs.every(function (n) { return Game.Inventory.getItem(n).heal; });
        missing.push('You carry no ' + (healing ? 'healing potion' : Game.Inventory.getItem(choice.needs[0]).name) + '.');
        return [choice.questId, choice.label, true];
      });
      return { text: event.text, note: missing.join(' '), answers: answers.concat([['leave', 'Walk on']]) };
    },
    news: function (w) {
      return { text: w.text, gain: w.note, answers: [['leave', 'Walk on']] };
    },
    place: function (w) {
      return { text: w.text, gain: w.found, answers: [['leave', 'Walk on']] };
    },
    found: function (w) {
      var m = monster(w.monsterId);
      return {
        text: w.lair + ' is the home of ' + m.name + ', Lv ' + m.level + '. The walk takes ' + BALANCE.TRIP_LAIR_WALK +
          ' turns. You can also go there on a later trip.',
        icon: w.monsterId,
        answers: [['go', 'Go there now'], ['later', 'Later']]
      };
    },
    lair: function (w) {
      var m = monster(w.monsterId);
      return {
        text: 'You stand at the entrance. ' + m.name + ', Lv ' + m.level + ', waits inside. The danger of your trip does not make it stronger.',
        answers: (w.rested ? [] : [['rest', 'Rest: restore all HP and Energy']]).concat([['fight', 'Fight the boss'], ['leave', 'Turn away']])
      };
    }
  };

  function choicePanel(t, here) {
    var w = t.waiting;
    var box = el('div', { class: 'trip-choice', id: 'huntwaiting', 'aria-live': 'polite' });
    if (w.kind === 'prey' || w.kind === 'champion') {
      box.appendChild(Game.UI.Eidolons.huntPanel(w, reply));
      return box;
    }
    if (w.kind === 'merchant') return merchantPanel(t, here, box, w);
    var view = CHOICES[w.kind](w, here, t.hero);
    box.appendChild(el('div', { class: 'trip-choice-head' }, [
      view.icon ? Game.UI.icon(view.icon, 48) : null,
      el('div', {}, [el('b', {}, [w.title]), el('div', { class: 'smallfont mt4' }, [Game.UI.amountText(view.text)]), traitLine(view.affix),
        view.gain ? el('div', { class: 'smallfont mt4 trip-gain' }, [view.gain]) : null])
    ]));
    if (view.pick) {
      box.appendChild(el('div', { class: 'trip-marks', role: 'group', 'aria-label': 'Pick the beast to follow' }, view.pick.map(function (id) {
        var m = monster(id);
        return button([Game.UI.icon(id, 32), el('span', {}, [m.name + ', Lv ' + m.level])], function () { reply(id); },
          { 'data-trip': id, class: 'button trip-item' });
      })));
    }
    view.answers.forEach(function (a) {
      box.appendChild(button(Game.UI.amountText(a[1]), function () { reply(a[0]); }, { 'data-trip': a[0], disabled: a[2] ? 'disabled' : null }));
    });
    if (view.note) box.appendChild(el('div', { class: 'smallfont' }, [view.note]));
    return box;
  }

  var RUMOURS = {
    lair: { name: 'A rumour about a Lair', icon: function (here) { return here.lair.monsterId; } },
    legend: { name: 'A rumour about a legend', icon: function (here) { return T().legendOf(here.id).monsterId; } },
    place: { name: 'A rumour about a hidden place', icon: function () { return null; } }
  };

  function merchantPanel(t, here, box, w) {
    var gold = Game.Character.goldTotalAsGold(t.hero);
    box.appendChild(el('div', {}, [el('b', {}, [w.title]), el('div', { class: 'smallfont mt4' }, [w.friend
      ? 'Maren waves you over. "You helped me once. For you, a better price."'
      : 'A merchant sets down a heavy pack. "Buying or selling?"'])]));
    box.appendChild(el('div', { class: 'smallfont' }, ['You have ', el('b', {}, [Game.UI.amountText(gold + ' gold')]), '.']));
    if (w.note) box.appendChild(el('div', { class: 'smallfont trip-note' }, [w.note]));
    function row(key, icon, name, note, disabled) {
      return button([icon ? Game.UI.icon(icon, 32) : null, el('span', {}, [name, el('span', { class: 'trip-sub' }, [Game.UI.amountText(note)])])],
        function () { reply(key); }, { 'data-trip': key, class: 'button trip-item', disabled: disabled ? 'disabled' : null });
    }
    w.wares.forEach(function (ware, i) {
      var rumour = ware.rumour && RUMOURS[ware.about];
      var name = rumour ? rumour.name : Game.Inventory.getItem(ware.itemId).name;
      var short = gold < ware.price;
      var note = ware.sold ? 'Sold' : ware.price + ' gold' + (short ? '. You cannot afford it.' : '');
      box.appendChild(row('buy:' + i, rumour ? rumour.icon(here) : ware.itemId, name, note, ware.sold || short));
    });
    var finds = T().sellable(t);
    if (finds.length) {
      box.appendChild(el('b', { class: 'smallfont mt4' }, ['Sell from this trip:']));
      finds.forEach(function (s) {
        box.appendChild(row('sell:' + s.itemId, s.itemId,
          'Sell ' + Game.Inventory.getItem(s.itemId).name + (s.count > 1 ? ' (' + s.count + ')' : ''), s.price + ' gold each', false));
      });
    }
    box.appendChild(button('Say goodbye', function () { reply('leave'); }, { 'data-trip': 'leave' }));
    return box;
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () { tick(); sync(); });
    document.addEventListener('pointerdown', function () { pressing = true; }, true);
    ['pointerup', 'pointercancel'].forEach(function (name) {
      document.addEventListener(name, function () {
        pressing = false;
        if (late) setTimeout(function () { if (late) redraw(); }, 60); // after the click that follows
      }, true);
    });
  }

  return {
    homePanel: homePanel,
    runningPanel: runningPanel,
    open: open,
    setOut: setOut,
    mayLeave: mayLeave,
    reply: reply,
    tick: tick,
    sync: sync,
    forgetEnded: function () { ended = fighting = null; },
    notifyOn: notifyOn
  };
})();

window.Game = Game;
