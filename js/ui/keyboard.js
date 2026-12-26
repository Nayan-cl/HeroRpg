// Keyboard play [invented] (docs/REVIEW-2026-07-11.md UX #8, #20): Enter/Space on non-native
// controls, Escape to close, Tab kept inside the info window, and focus put back after a screen
// re-renders.

var Game = window.Game || {};

Game.Keyboard = (function () {

  var REGIONS = ['infobox-box', 'maincontent', 'actionspanel', 'savepanel', 'navlist', 'mobiletabs', 'tutorial-tip'];
  var FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]';
  var viaKeyboard = false; // last input came from the keyboard, not a mouse or finger
  var lastActivated = null; // description of the control last used from the keyboard

  function focusables(region) {
    if (!region || !region.querySelectorAll) return [];
    return Array.prototype.filter.call(region.querySelectorAll(FOCUSABLE), function (n) {
      return !n.disabled && n.getAttribute('tabindex') !== '-1' && n.getClientRects().length > 0;
    });
  }

  function labelOf(node) {
    return node.textContent + '|' + (node.getAttribute('title') || '');
  }

  function screenName() {
    return Game.Screens ? Game.Screens.getCurrentScreen() : '';
  }

  // Enough about a control to find its counterpart after a re-render.
  function describe(node) {
    for (var p = node; p; p = p.parentNode) {
      if (p.id && REGIONS.indexOf(p.id) !== -1) {
        var index = focusables(p).indexOf(node);
        if (index === -1) return null;
        return { node: node, region: p.id, index: index, label: labelOf(node), screen: screenName() };
      }
    }
    return null;
  }

  // Same label closest to the old position; else whatever now sits there (e.g. the next row).
  function pick(list, desc) {
    var best = -1;
    for (var i = 0; i < list.length; i++) {
      if (labelOf(list[i]) !== desc.label) continue;
      if (best === -1 || Math.abs(i - desc.index) < Math.abs(best - desc.index)) best = i;
    }
    return list[best !== -1 ? best : Math.min(desc.index, list.length - 1)];
  }

  // When a battle ends the action buttons grey out; go to what is left to do.
  function battleOverButton(list) {
    var battle = Game.state && Game.state.battle;
    if (!battle || battle.phase === 'active') return null;
    var wanted = ['Loot', 'Next Fight', 'Back to the Colosseum', 'Continue'];
    for (var w = 0; w < wanted.length; w++) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].textContent === wanted[w]) return list[i];
      }
    }
    return null;
  }

  function restore(desc) {
    if (!desc) return;
    var target = desc.node;
    if (!(document.contains(target) && !target.disabled && desc.screen === screenName())) {
      var region = document.getElementById(desc.region);
      var sameScreen = desc.screen === screenName();
      var list = sameScreen ? focusables(region) : [];
      if (list.length) {
        target = battleOverButton(focusables(document.getElementById('maincontent'))) || pick(list, desc);
      } else {
        target = focusables(document.getElementById('maincontent'))[0];
      }
    }
    if (target && target.focus) target.focus();
  }

  function focusLost() {
    var active = document.activeElement;
    return !active || active === document.body || !document.contains(active);
  }

  // What the info window should hand focus back to when it closes.
  function opener() {
    if (!focusLost()) return describe(document.activeElement);
    return lastActivated;
  }

  function infoWindow() {
    return document.getElementById('infobox-overlay') ? document.getElementById('infobox-box') : null;
  }

  function trapTab(ev, box) {
    var list = focusables(box);
    if (!list.length) { ev.preventDefault(); return; }
    var i = list.indexOf(document.activeElement);
    var next = null;
    if (i === -1) next = ev.shiftKey ? list[list.length - 1] : list[0];
    else if (ev.shiftKey && i === 0) next = list[list.length - 1];
    else if (!ev.shiftKey && i === list.length - 1) next = list[0];
    if (next) { ev.preventDefault(); next.focus(); }
  }

  function onKeyDown(ev) {
    viaKeyboard = true;
    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
    var key = ev.key;

    if (key === 'Escape' || key === 'Esc') {
      if (document.getElementById('infobox-overlay')) {
        ev.preventDefault();
        Game.Infobox.close();
        return;
      }
      var desc = describe(document.activeElement);
      if (Game.Screens.closeBattleItems && Game.Screens.closeBattleItems()) {
        ev.preventDefault();
        if (focusLost()) restore(desc);
      }
      return;
    }

    if (key === 'Tab') {
      var box = infoWindow();
      if (box) trapTab(ev, box);
      return;
    }

    if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
      // Only the focused control itself; native buttons, links and fields already handle keys.
      var t = ev.target;
      if (!t || !t.getAttribute || t.getAttribute('role') !== 'button') return;
      if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      ev.preventDefault(); // Space would scroll the page
      if (!ev.repeat) t.click();
    }
  }

  // A click with detail 0 came from the keyboard; mouse and touch never have focus moved for them.
  function onClick(ev) {
    if (ev.detail !== 0) { lastActivated = null; return; }
    var desc = describe(ev.target);
    if (!desc) return;
    lastActivated = desc;
    setTimeout(function () {
      if (focusLost()) restore(desc);
    }, 0);
  }

  // Changing a sort list re-renders the screen too, without a click.
  function onChange(ev) {
    if (!viaKeyboard) return;
    var desc = describe(ev.target);
    setTimeout(function () {
      if (focusLost()) restore(desc);
    }, 0);
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('pointerdown', function () { viaKeyboard = false; }, true);
    document.addEventListener('change', onChange, true);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onClick, true);
  }

  return { describe: describe, restore: restore, opener: opener };
})();

window.Game = Game;
