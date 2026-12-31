// HeroRPG remake — screen router and what every screen uses. The screens themselves are in the
// js/ui/screen-*.js files that index.html loads after this one; they share through Game.ScreenParts.

var Game = window.Game || {};

Game.ScreenParts = {};

Game.Screens = (function () {
  var S = Game.ScreenParts;

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        if (attrs[k] === null || attrs[k] === undefined) continue;
        if (k === 'class') e.className = attrs[k];
        else if (k === 'html') e.innerHTML = attrs[k];
        else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') e.addEventListener(k.slice(2), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      }
    }
    // docs/REVIEW-2026-07-11.md UX #20: clickable rows, tabs and slots are reachable with Tab and
    // announced as buttons (js/ui/keyboard.js handles Enter/Space).
    if (attrs && typeof attrs.onclick === 'function' && !/^(button|a|input|select|textarea)$/i.test(tag)) {
      if (attrs.tabindex === undefined || attrs.tabindex === null) e.setAttribute('tabindex', '0');
      if (!attrs.role) e.setAttribute('role', 'button');
    }
    if (children) {
      for (var i = 0; i < children.length; i++) {
        if (children[i] == null) continue;
        e.appendChild(typeof children[i] === 'string' ? document.createTextNode(children[i]) : children[i]);
      }
    }
    return e;
  }

  // v1.4 Mobile M2 (SPEC-MOBILE-UI.md §4 M2, audit A9): wraps a wide row-panel node in a
  // `.scroll-x` container (css/theme.css, overflow-x:auto) so a narrow viewport scrolls just
  // that panel, never the page body. Caller appends the returned wrapper instead of `node`.
  function scrollX(node) {
    var wrap = el('div', { class: 'scroll-x' });
    wrap.appendChild(node);
    return wrap;
  }

  // v1.4 Mobile M3 (SPEC-MOBILE-UI.md §4 M3, audit A8/high-frequency-alert item): replaces
  // alert() for the high-frequency Hunt/Camp/Forage/touch-token results with the shared
  // Game.UI.toast helper (defined near the end of this file). Guarded the same defensive way as
  // Game.renderActions' other cross-module hooks (CLAUDE.md "guarded-hook pattern") so an
  // environment that never wired up Game.UI.toast (or a #toastbar element) falls back to the
  // original alert() instead of silently losing the message.
  function notify(message) {
    if (Game.UI && Game.UI.toast) { Game.UI.toast(message); } else { alert(message); }
  }

  // Class on #app that lets css/theme.css put the page header bars away on phones.
  function setSceneMode(on) {
    var app = document.getElementById('app');
    if (!app) return;
    var names = (app.className || '').split(' ').filter(function (n) { return n && n !== 'battle-scene'; });
    if (on) names.push('battle-scene');
    app.className = names.join(' ');
  }

  // ---------- Unreadable save (docs/SPEC-UNREADABLE-SAVES.md section 3) ----------

  function loadProblem() {
    return Game.Save && Game.Save.getLoadProblem ? Game.Save.getLoadProblem() : null;
  }

  function renderSaveProblem(root) {
    root.innerHTML = '';
    var problem = loadProblem();

    // index.html owns the panels these open (Game.SaveActions).
    function action(name) {
      return function () { if (Game.SaveActions) Game.SaveActions[name](); };
    }

    var why = problem && problem.kind === 'newer'
      ? 'This save was made by a newer version of HeroRPG than the one running here. Reload the page to get the latest version.'
      : 'The save data in this browser is damaged, so this version of the game can’t read it.';

    root.appendChild(el('div', { class: 'tcat' }, ['Your saved character could not be opened']));
    root.appendChild(el('div', { class: 'panel' }, [
      el('p', {}, [why]),
      el('p', {}, ['Nothing has been deleted.']),
      el('div', { class: 'btn-row mt8' }, [
        el('button', { class: 'button', onclick: function () { window.location.reload(); } }, ['Reload the Page']),
        el('button', { class: 'button', onclick: action('copySaveText') }, ['Copy Save Text']),
        el('button', { class: 'button', onclick: action('openImport') }, ['Import Save']),
        el('button', { class: 'button', onclick: action('startNew') }, ['Start a New Character'])
      ]),
      el('div', { class: 'smallfont mt8' }, ['If you start a new character, the old save is kept under "Kept Saves".'])
    ]));
  }

  // ---------- Router ----------

  var routes = {
    creation: function (root) { S.renderCreation(root); },
    status: function (root) { S.renderStatus(root); },
    inventory: function (root) { S.renderInventory(root); },
    techs: function (root) { S.renderTechs(root); },
    explore: function (root) { S.renderExplore(root); },
    battle: function (root) { S.renderBattle(root); },
    town: function (root) { S.renderTown(root); },
    journal: function (root) { S.renderJournal(root); },
    eidolons: function (root) { if (Game.UI.Eidolons) Game.UI.Eidolons.renderScreen(root); },
    saveproblem: function (root) { renderSaveProblem(root); }
  };

  var currentScreen = 'creation';

  function navigate(screenName) {
    if (!routes[screenName]) return;
    // Battle lock (New_Player_Guide.md: "once you've started a battle, you cannot access your
    // inventory or techniques"): while a battle exists, only the battle screen may render. Fix #2:
    // previously this was a silent `return`, which left a stale screen on-screen (soft lock) if
    // anything triggered a refresh/nav while a battle was live (e.g. a Camp ambush — see fix #1).
    // Redirect to the battle screen instead of blanking. The reassignment (rather than a nested
    // navigate() call) means this cannot recurse: the guard's condition is false once
    // screenName === 'battle'.
    if (Game.state.battle && screenName !== 'battle') {
      screenName = 'battle';
    }
    // SPEC-UNREADABLE-SAVES section 3: no path reaches the wizard while a save problem is pending.
    if (screenName === 'creation' && loadProblem()) screenName = 'saveproblem';
    else if (screenName === 'saveproblem' && !loadProblem()) screenName = 'creation';
    currentScreen = screenName;
    if (screenName !== 'battle') {
      setSceneMode(false);
      S.clearBattlePanel(); // New Game and Import can leave a battle with a list open
    }
    var root = document.getElementById('maincontent');
    routes[screenName](root);
    // A hero from an older save (docs/SPEC-CHARMS.md). After drawing: a save that can't be shown must stay as it is.
    if (Game.UI.charmNews && Game.UI.charmNews()) Game.persist();
    Game.renderNav();
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
    if (Game.UI.Trip) Game.UI.Trip.sync();
    // A trip runs on while any screen is open, so its pictures are fetched on any.
    if (Game.UI.BattleScene && !Game.state.battle) Game.UI.BattleScene.preload(Game.state.character);
  }

  function getCurrentScreen() {
    return currentScreen;
  }

  // Opens the Town screen with a given facility panel pre-expanded — used by the sidebar
  // Actions panel's town quick-links (Game.renderActions, index.html).
  function openTownFacility(type) {
    S.setTownFacility(type);
    navigate('town');
  }

  // The menu's Town button: always the town itself, with its picture and list, never the place opened last
  // (docs/SPEC-TOWN-MAP.md). A plain navigate('town') keeps an open place open, which every refresh needs.
  function openTownOverview() {
    openTownFacility(null);
    S.scrollToTop(); // coming from far down a long list, the picture would lie above the window
  }

  // Opens a screen as its entry in the menu does.
  function openFromMenu(screenName) {
    var tabs = S.menuTabs[screenName];
    if (tabs && tabs.fresh) tabs.fresh();
    if (screenName === 'town') openTownOverview();
    else navigate(screenName);
  }

  // Tabs that also have their own entry in the wide-window menu (docs/SPEC-WIDE-LAYOUT.md). A screen file fills in
  // S.menuTabs[screen] = { list: [[key, label], ...], get: function, set: function, fresh: optional, on opening from the menu }.
  S.menuTabs = {};

  function openTab(screenName, tab) {
    S.menuTabs[screenName].set(tab);
    navigate(screenName);
  }

  S.openTab = openTab;
  S.el = el;
  S.scrollX = scrollX;
  S.notify = notify;
  S.setSceneMode = setSceneMode;
  S.navigate = navigate;
  S.openTownOverview = openTownOverview;
  S.getCurrentScreen = getCurrentScreen;

  // The screen files load after this one, so their entry points are looked up when called.
  return {
    closeBattleItems: function () { return S.closeBattleItems(); },
    navigate: navigate,
    getCurrentScreen: getCurrentScreen,
    resetWizard: function () { S.resetWizard(); },
    performCamp: function () { S.performCamp(); },
    openTownFacility: openTownFacility,
    openFromMenu: openFromMenu,
    openTab: openTab,
    menuTabs: function (screenName) { return S.menuTabs[screenName] || null; },
    el: el
  };
})();

// v1.4 Mobile M3 (SPEC-MOBILE-UI.md §4 M3): shared toast helper for the high-frequency
// action results that used to alert(). Exposed on Game.UI (the namespace
// icons.js already establishes, loaded just before this file — see index.html script order) so
// BOTH this file's `notify()` above and index.html's Actions-panel handlers can reach it through
// the one Game namespace, with no new global.
//
// Renders into the static #toastbar element (index.html, a sibling placed immediately before
// #maincontent so re-rendering the current screen never wipes an in-flight toast — see the
// Camp/Forage ambush note in screen-explore.js). Looked up by id and guarded exactly like Game.renderNav's
// #mobiletabs lookup: environments that never register #toastbar (every fakedom test bootstrap
// in tests/) just no-op instead of throwing, and since nothing above ever creates a live
// setTimeout in that case, the fakedom quirk about elements lacking `.style` never comes into
// play either — this helper only ever toggles `className`, never touches `.style`.
(function () {
  var toastTimer = null;
  // Text that stays until tapped (load notices). A later normal toast is shown under it, never
  // instead of it.
  var stickyText = '';

  function setBar(bar, text) {
    bar.innerHTML = '';
    if (text) bar.appendChild(Game.UI.amountText ? Game.UI.amountText(text) : document.createTextNode(text));
    bar.className = text ? 'toastbar toastbar-visible' : 'toastbar';
  }

  function hideToast() {
    var bar = document.getElementById('toastbar');
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    stickyText = '';
    if (bar) setBar(bar, '');
  }

  // Screen readers only announce changes to a live region that already exists, so mark it now.
  var region = typeof document !== 'undefined' && document.getElementById('toastbar');
  if (region && region.setAttribute) {
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
  }

  Game.UI = Game.UI || {};
  // options.sticky: no timeout; stays until tapped.
  Game.UI.toast = function (message, options) {
    var bar = document.getElementById('toastbar');
    if (!bar) return; // no container in this environment (e.g. test fakedom) -- silent no-op
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    var sticky = !!(options && options.sticky);
    var text = stickyText ? stickyText + '\n' + message : String(message);
    if (sticky) stickyText = text;
    setBar(bar, text);
    // Tap-to-dismiss: bind once per element rather than once per toast() call.
    if (!bar._toastClickBound) {
      bar._toastClickBound = true;
      bar.addEventListener('click', hideToast);
    }
    if (sticky) return;
    // Longer messages stay longer: 4s up to 60 characters, then 50ms a character, 8s at most.
    var ms = Math.max(4000, Math.min(8000, 4000 + (String(message).length - 60) * 50));
    // Normal toasts replace each other (single timer, single message).
    toastTimer = setTimeout(function () {
      toastTimer = null;
      setBar(bar, stickyText);
    }, ms);
    // Belt-and-suspenders for a Node harness that registers #toastbar: don't let a live timer keep
    // the process alive. Browsers' setTimeout return value has no .unref, so this is a no-op there.
    if (toastTimer && typeof toastTimer.unref === 'function') toastTimer.unref();
  };
})();

window.Game = Game;
