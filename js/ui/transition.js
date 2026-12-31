// HeroRPG remake — the way into a fight (docs/SPEC-HUNTING-TRIPS.md section 12): blocks close in on the foe, the
// battle screen is put under them, and they open again. Uses no rng: the pattern is fixed.

var Game = window.Game || {};

Game.UI = Game.UI || {};

Game.UI.Transition = (function () {
  var CLOSE_MS = 320;       // [invented] the only part that takes the controls away
  var OPEN_MS = 360;        // [invented]
  var WAIT_MS = 500;        // [invented] longest wait for the battle's pictures
  var FADE_MS = 140;        // [invented] each way, with reduced motion
  var DARK = '#120d16';
  var EDGE = '#453049';     // a block that has only just closed, or is about to open
  var EDGE_SHARE = 0.1;

  var skip = null;          // ends the closing at once; set while it runs

  // Repeatable number from 0 to 1 for a block.
  function noise(x, y) {
    var n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return n - Math.floor(n);
  }

  function able() {
    return typeof window.requestAnimationFrame === 'function' && !!document.body && !document.hidden;
  }

  // One canvas pixel is one block; the browser enlarges it, so a frame costs next to nothing.
  function cover() {
    var w = window.innerWidth, h = window.innerHeight;
    var size = Math.max(20, Math.min(40, Math.round(Math.min(w, h) / 20)));
    var cols = Math.ceil(w / size), rows = Math.ceil(h / size);
    var canvas = document.createElement('canvas');
    var g = canvas.getContext && canvas.getContext('2d');
    if (!g) return null;
    canvas.id = 'intobattle';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.width = cols * size + 'px';
    canvas.style.height = rows * size + 'px';
    return {
      node: canvas,
      // share: how much is closed, 0 to 1. The last blocks to close lie around the point `at` (in window pixels).
      blocks: function (share, at) {
        var cx = at.x / size, cy = at.y / size, x, y;
        var far = Math.sqrt(Math.pow(Math.max(cx, cols - cx), 2) + Math.pow(Math.max(cy, rows - cy), 2));
        g.clearRect(0, 0, cols, rows);
        for (y = 0; y < rows; y++) {
          for (x = 0; x < cols; x++) {
            var d = Math.sqrt(Math.pow(x + 0.5 - cx, 2) + Math.pow(y + 0.5 - cy, 2)) / far;
            var over = share * (1 + EDGE_SHARE) - (1 - d) * 0.8 - noise(x, y) * 0.2;
            if (over <= 0) continue;
            g.fillStyle = over < EDGE_SHARE ? EDGE : DARK;
            g.fillRect(x, y, 1, 1);
          }
        }
      },
      fade: function (share) {
        g.clearRect(0, 0, cols, rows);
        g.globalAlpha = share;
        g.fillStyle = DARK;
        g.fillRect(0, 0, cols, rows);
        g.globalAlpha = 1;
      }
    };
  }

  function middle() { return { x: window.innerWidth / 2, y: window.innerHeight * 0.45 }; }

  // The middle of the foe in the trip's picture, or of the window when it is not in sight.
  function foeAt() {
    var foe = document.querySelector('.trip-foe');
    var r = foe && foe.getBoundingClientRect();
    if (!r || !r.width || r.bottom < 0 || r.top > window.innerHeight) return middle();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // Runs step(share) from 0 to 1 and then done. Returns a function that ends it at once.
  function animate(ms, step, done) {
    var start = null, over = false;
    function end() {
      if (over) return;
      over = true;
      step(1);
      done();
    }
    function frame(now) {
      if (over) return;
      if (start === null) start = now;
      var share = (now - start) / ms;
      if (share >= 1) return end();
      step(share);
      window.requestAnimationFrame(frame);
    }
    step(0);
    window.requestAnimationFrame(frame);
    return end;
  }

  // Calls show() while everything is covered. Without animation frames, or in a hidden page, at once.
  function intoBattle(show) {
    if (skip) return;
    var c = able() ? cover() : null;
    if (!c) return show();
    var still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var scene = Game.UI.BattleScene;
    var from = still ? null : foeAt();

    function onKey(e) {
      e.preventDefault();
      e.stopPropagation();
      if (skip) skip();
    }
    // A click and not a press: the click that follows a press would land on the battle's commands.
    c.node.addEventListener('click', function () { if (skip) skip(); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(c.node);

    function open() {
      skip = null;
      document.removeEventListener('keydown', onKey, true);
      c.node.className = 'intobattle-open'; // from here on the commands below can be used
      var to = still ? null : middle();
      animate(still ? FADE_MS : OPEN_MS, function (share) {
        if (still) c.fade(1 - share); else c.blocks(1 - share, to);
      }, function () { c.node.parentNode.removeChild(c.node); });
    }

    function closed() {
      // A foe that strikes first does so when the hero can see it.
      if (scene) scene.delayFirst((still ? FADE_MS : OPEN_MS) / 1000);
      try {
        show();
      } catch (e) {
        open();
        throw e;
      }
      var since = Date.now();
      var opened = false;
      function go() { if (!opened) { opened = true; open(); } }
      skip = go;
      (function wait() {
        if (opened) return;
        if (!scene || scene.settled() || Date.now() - since > WAIT_MS) return go();
        window.requestAnimationFrame(wait);
      })();
    }

    skip = animate(still ? FADE_MS : CLOSE_MS, function (share) {
      if (still) c.fade(share); else c.blocks(share, from);
    }, closed);
  }

  return { intoBattle: intoBattle };
})();

window.Game = Game;
