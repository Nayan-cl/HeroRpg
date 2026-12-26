// HeroRPG remake — the tutorial card (docs/SPEC-TUTORIAL.md section 3). Commands are found by their
// data-tip names, so a redesigned screen only has to keep those.

var Game = window.Game || {};

Game.UI = Game.UI || {};

Game.UI.Tutorial = (function () {

  var GAP = 10; // room for the arrow
  var EDGE = 8;
  var END_MESSAGE = 'That was the last of the basics. You can start the tips again with Start Tutorial, next to Export Save.';

  var card = null, titleNode, textNode, buttonsNode, arrowNode;
  var shownKey = null;
  var marked = null;
  var target = null;
  var scrolled = {}; // tip id -> its first appearance is over
  var timer = null;
  var toastTimer = null;
  var frame = false;

  function hasPage() {
    return typeof document !== 'undefined' && !!document.body && !!document.querySelectorAll;
  }

  function viewport() {
    var root = document.documentElement || {};
    var width = window.innerWidth || root.clientWidth || 0;
    var height = window.innerHeight || root.clientHeight || 0;
    var tabs = document.getElementById('mobiletabs');
    if (tabs && tabs.getClientRects && tabs.getClientRects().length) height = tabs.getBoundingClientRect().top;
    return { width: width, height: height };
  }

  function inView(node) {
    var r = node.getBoundingClientRect(), v = viewport();
    return r.top >= 0 && r.left >= 0 && r.bottom <= v.height && r.right <= v.width;
  }

  function findTarget(names) {
    for (var i = 0; i < names.length; i++) {
      var list = Array.prototype.filter.call(document.querySelectorAll('[data-tip~="' + names[i] + '"]'), function (n) {
        return !n.disabled && n.getClientRects().length > 0;
      });
      if (list.length) return list.filter(inView)[0] || list[0];
    }
    return null;
  }

  function mark(node) {
    if (marked && marked !== node) marked.className = marked.className.replace(/ ?\btip-target\b/g, '');
    marked = node;
    if (node && !/\btip-target\b/.test(node.className)) node.className += (node.className ? ' ' : '') + 'tip-target';
  }

  function remove() {
    mark(null);
    target = null;
    shownKey = null;
    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = null;
  }

  function node(tag, className, parent) {
    var n = document.createElement(tag);
    n.className = className;
    parent.appendChild(n);
    return n;
  }

  function build() {
    card = document.createElement('div');
    card.id = 'tutorial-tip';
    card.setAttribute('role', 'region');
    card.setAttribute('aria-label', 'Tutorial');
    var words = node('div', 'tip-words', card);
    words.setAttribute('aria-live', 'polite');
    titleNode = node('div', 'tip-title', words);
    textNode = node('div', 'tip-text', words);
    buttonsNode = node('div', 'tip-buttons', card);
    arrowNode = node('div', 'tip-arrow', card);
    document.body.appendChild(card);
  }

  function changed() {
    Game.persist();
    refresh();
  }

  // actions: [label, onClick] pairs
  function show(key, title, text, actions) {
    if (!card) build();
    if (key === shownKey) return;
    shownKey = key;
    titleNode.textContent = title;
    textNode.textContent = text;
    buttonsNode.innerHTML = '';
    actions.forEach(function (action) {
      var b = node('button', 'button', buttonsNode);
      b.textContent = action[0];
      b.addEventListener('click', function () { action[1](); changed(); });
    });
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  // Above the target when there is room, else below, else beside it. In the battle menu the tip stays
  // off the whole window, so that it covers no other command: beside it, else above it.
  function place() {
    if (!card || !card.style || !card.getBoundingClientRect) return;
    var v = viewport();
    var w = card.offsetWidth, h = card.offsetHeight;
    var maxLeft = v.width - EDGE - w, maxTop = v.height - EDGE - h;
    var toast = document.getElementById('toastbar');
    if (toast && /toastbar-visible/.test(toast.className)) {
      maxTop = Math.min(maxTop, toast.getBoundingClientRect().top - EDGE - h);
      if (!toastTimer) toastTimer = setTimeout(function () { toastTimer = null; follow(); }, 500); // move back once it is gone
    }
    var left, top, side = 'none';
    if (!target) {
      left = (v.width - w) / 2;
      top = maxTop;
    } else {
      var r = target.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      left = cx - w / 2;
      var win = target.closest && target.closest('.bscene-panel');
      if (win) win = win.getBoundingClientRect();
      if (win && win.right + GAP <= maxLeft) { left = win.right + GAP; top = cy - h / 2; side = 'right'; }
      else if (win && win.top - GAP - h >= EDGE) { top = win.top - GAP - h; side = 'above'; }
      else if (r.bottom < 0) { top = EDGE; side = 'below'; }
      else if (r.top > v.height) { top = maxTop; side = 'above'; }
      else if (r.top - GAP - h >= EDGE) { top = Math.min(r.top - GAP - h, maxTop); side = 'above'; }
      else if (r.bottom + GAP <= maxTop) { top = r.bottom + GAP; side = 'below'; }
      else if (r.right + GAP <= maxLeft) { left = r.right + GAP; top = cy - h / 2; side = 'right'; }
      else if (r.left - GAP - w >= EDGE) { left = r.left - GAP - w; top = cy - h / 2; side = 'left'; }
      else if (r.top > v.height - r.bottom) { top = EDGE; side = 'above'; }
      else { top = maxTop; side = 'below'; }
    }
    left = clamp(left, EDGE, Math.max(EDGE, maxLeft));
    top = clamp(top, EDGE, Math.max(EDGE, maxTop));
    card.style.left = Math.round(left) + 'px';
    card.style.top = Math.round(top) + 'px';
    arrowNode.className = 'tip-arrow tip-arrow-' + side;
    arrowNode.style.left = '';
    arrowNode.style.top = '';
    if (side === 'above' || side === 'below') arrowNode.style.left = Math.round(clamp(cx - left, 12, w - 12)) + 'px';
    else if (side !== 'none') arrowNode.style.top = Math.round(clamp(cy - top, 12, h - 12)) + 'px';
  }

  function syncButton(button) {
    var btn = button || (typeof document !== 'undefined' && document.getElementById('tutorialbtn'));
    if (!btn) return;
    btn.textContent = Game.Tutorial.status() === 'on' ? 'Stop Tutorial' : 'Start Tutorial';
    if (btn.style) btn.style.display = Game.state.character ? '' : 'none';
  }

  function sync() {
    var declined = Game.Tutorial.declineIfFighting();
    var ended = Game.Tutorial.checkEnd();
    if (declined || ended) Game.persist();
    if (ended && Game.UI.toast) {
      // A toast replaces the last one; keep what the last action just said.
      var bar = document.getElementById('toastbar');
      var earlier = bar && /toastbar-visible/.test(bar.className) ? bar.textContent + '\n' : '';
      Game.UI.toast(earlier + END_MESSAGE);
    }
  }

  function refresh() {
    if (!Game.state) return;
    sync();
    syncButton();
    if (!hasPage()) return;
    var screen = Game.Screens.getCurrentScreen();
    var state = Game.Tutorial.status();
    if (state !== 'on') scrolled = {};
    if (screen === 'creation' || screen === 'saveproblem') { remove(); return; }

    if (state === 'offered' && screen === 'status') {
      mark(null);
      target = null;
      show('offer', 'New to HeroRPG?',
        'Short tips can show you the basics while you play. You can stop them at any time.',
        [['Show me the basics', Game.Tutorial.start], ['No thanks', Game.Tutorial.stop]]);
      place();
      return;
    }

    var list = Game.Tutorial.candidates();
    for (var i = 0; i < list.length; i++) {
      var tip = list[i];
      var found = findTarget(Game.Tutorial.targets(tip));
      if (!found) continue;
      target = found;
      mark(found);
      var text = Game.Tutorial.text(tip);
      show(tip.id + '|' + text, tip.title, text, [
        ['Got it', Game.Tutorial.gotIt.bind(null, tip.id)],
        ['Stop tips', Game.Tutorial.stop]
      ]);
      if (!scrolled[tip.id]) {
        scrolled[tip.id] = true;
        if (!inView(found) && found.scrollIntoView) found.scrollIntoView({ block: 'center' });
      }
      place();
      return;
    }
    remove();
  }

  // At most one pending refresh, so the whole screen is there first.
  function schedule() {
    if (timer || !hasPage()) return;
    timer = setTimeout(function () {
      timer = null;
      refresh();
    }, 0);
    if (timer && typeof timer.unref === 'function') timer.unref();
  }

  // Scroll, resize and late images move the target.
  function follow() {
    if (frame || !window.requestAnimationFrame) return;
    frame = true;
    window.requestAnimationFrame(function () {
      frame = false;
      refresh();
    });
  }

  // Capture phase: runs before the command itself, while the tip still applies.
  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest || t.closest('.info-btn')) return; // ⓘ only explains
    var command = t.closest('[data-tip]');
    if (!command) return;
    var used = false;
    command.getAttribute('data-tip').split(' ').forEach(function (name) {
      if (Game.Tutorial.commandUsed(name)) used = true;
    });
    if (!used) return;
    Game.persist();
    schedule();
  }

  if (hasPage() && document.addEventListener) {
    document.addEventListener('click', onClick, true);
    document.addEventListener('scroll', follow, true);
    document.addEventListener('load', follow, true);
    if (window.addEventListener) {
      window.addEventListener('resize', follow);
      window.addEventListener('load', follow);
    }
  }

  return { refresh: refresh, schedule: schedule, syncButton: syncButton };
})();

window.Game = Game;
