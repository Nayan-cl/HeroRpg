// The clickable picture of a town (docs/SPEC-TOWN-MAP.md): every facility is a building that opens it, and the
// hero walks there first. Reads the character only; nothing is saved and no rng is used.
// Layout numbers here are [invented], see the spec.

var Game = window.Game || {};

Game.UI = Game.UI || {};

Game.UI.TownMap = (function () {

  var SECONDS_PER_WIDTH = 0.9; // a walk across the whole picture
  var MAX_WALK_MS = 700;
  var HERO_ART = 55;           // height of the hero figures in art pixels

  var stands = null; // {town, type}: the building the hero left last

  function el(tag, attrs, children) { return Game.Screens.el(tag, attrs, children); }

  function percent(n, of) { return (n / of * 100).toFixed(2) + '%'; }

  function pathTo(map, type) { return map.places[type] ? map.places[type].path : [map.start]; }

  function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }

  function last(list) { return list[list.length - 1]; }

  // The points the hero passes: back along one path to where the two part, then along the other.
  function route(map, from, to) {
    var a = pathTo(map, from), b = pathTo(map, to), shared = 0;
    while (shared < a.length && shared < b.length && same(a[shared], b[shared])) shared++;
    return a.slice(Math.max(0, shared - 1)).reverse().concat(b.slice(shared));
  }

  // Farther up in the picture is farther away, so the hero is smaller there.
  function sizeAt(map, y) {
    var share = (map.start[1] - y) / (map.start[1] - map.far[0]);
    return 1 - Math.max(0, Math.min(1, share)) * (1 - map.far[1]);
  }

  function still() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // The hero, and the Eidolon that walks along, one step behind. Position 0 is the middle of the hero's feet.
  function walkers(c) {
    var scene = Game.UI.BattleScene;
    if (!scene || !scene.heroPicture) return null;
    var hero = scene.heroPicture(c);
    var group = el('div', { class: 'town-walker-turn' });

    function art(n) { return 'calc(var(--s) * ' + n + 'px)'; }
    function figure(file, feet, size, lift, at, cls) {
      var place = 'left: ' + art(at - feet) + '; width: ' + art(size[0]) + '; height: ' + art(size[1]) + ';';
      // The light of the town pictures comes from behind on the left: the shadow is the figure itself, laid on the ground.
      var shadow = el('img', { class: 'company-sprite town-shadow', alt: '', style: place });
      shadow.onerror = function () { shadow.className = 'bscene-off'; };
      shadow.src = Game.UI.sceneSrc(file);
      group.appendChild(shadow);
      var img = el('img', { class: 'company-sprite ' + cls, alt: '', style: place + ' margin-bottom: ' + art(lift) + ';' });
      img.onerror = function () { img.className = 'bscene-off'; };
      img.src = Game.UI.sceneSrc(file);
      group.appendChild(img);
    }

    var walking = Game.Eidolons && c.eidolons && c.eidolons.walking ? Game.Eidolons.get(c.eidolons.walking) : null;
    if (walking) {
      var f = walking.figure;
      figure(walking.id + '.png', f.feet, f.size, f.float, -(hero.feet + (f.size[0] - f.feet) + 2), 'company-eidolon');
    }
    figure(hero.file, hero.feet, hero.size, 0, 0, 'company-hero');
    return group;
  }

  // One art pixel is a whole or half number of screen pixels, so the figures stay sharp.
  function fit(frame, map) {
    var width = frame.clientWidth;
    if (!width || !frame.style || !frame.style.setProperty) return;
    var dpr = window.devicePixelRatio || 1;
    var wanted = width / map.size[0] * map.hero / HERO_ART * dpr;
    frame.style.setProperty('--s', String(Math.max(1, Math.round(wanted * 2) / 2) / dpr));
  }

  // The picture with a button on every building, or null for a town without places. `labels` names the facility
  // types that this town has; open(type) shows a facility.
  function view(c, area, labels, open) {
    var data = Game.Data.battleScenes;
    var town = data && data.towns[area.id];
    var map = town && town.map;
    if (!map) return null;
    var W = map.size[0], H = map.size[1];
    var at = stands && stands.town === area.id && map.places[stands.type] ? stands.type : null;
    var going = null;

    var frame = el('div', { class: 'town-map', style: '--ratio: ' + W + ' / ' + H + '; --wide: ' + (W / H).toFixed(4) + ';' });
    var back = el('img', { class: 'town-map-back', alt: '' });
    back.onerror = function () { frame.className = 'bscene-off'; };
    back.src = Game.UI.sceneSrc(town.file);
    frame.appendChild(back);

    var walker = el('div', { class: 'town-walker', 'aria-hidden': 'true' });
    var group = walkers(c);
    if (group) walker.appendChild(group);

    function put(point) {
      if (!walker.style) return;
      walker.style.left = percent(point[0], W);
      walker.style.top = percent(point[1], H);
      walker.style.zIndex = Math.round(point[1]);
      walker.style.transform = 'scale(' + sizeAt(map, point[1]).toFixed(3) + ')';
    }

    function arrive(type) {
      if (going === null) return; // already open
      going = null;
      stands = { town: area.id, type: type };
      // The player can have left the town screen during the walk.
      if (frame.isConnected === false) return;
      open(type);
    }

    function go(type) {
      if (going !== null) { going = type; arrive(type); return; } // a second press does not wait
      going = type;
      if (!group || !walker.animate || still()) { arrive(type); return; }
      var points = route(map, at, type);
      var length = 0;
      var steps = points.map(function (p, i) {
        if (i) length += Math.sqrt(Math.pow(p[0] - points[i - 1][0], 2) + Math.pow(p[1] - points[i - 1][1], 2));
        return length;
      });
      if (!length) { arrive(type); return; }
      var frames = points.map(function (p, i) {
        return {
          left: percent(p[0], W), top: percent(p[1], H), offset: steps[i] / length, zIndex: Math.round(p[1]),
          transform: 'scale(' + sizeAt(map, p[1]).toFixed(3) + ')'
        };
      });
      if (last(points)[0] < points[0][0]) group.className += ' town-walker-left';
      group.className += ' town-walker-steps';
      var walk = walker.animate(frames, {
        duration: Math.min(MAX_WALK_MS, length / W * SECONDS_PER_WIDTH * 1000), fill: 'forwards'
      });
      walk.onfinish = function () { if (going === type) arrive(type); };
    }

    Object.keys(map.places).forEach(function (type) {
      if (!labels[type]) return;
      var box = map.places[type].box;
      frame.appendChild(el('button', {
        class: 'town-place', type: 'button', 'data-tip': type,
        style: 'left: ' + percent(box[0], W) + '; top: ' + percent(box[1], H) +
          '; width: ' + percent(box[2], W) + '; height: ' + percent(box[3], H) + ';',
        onclick: function () { go(type); }
      }, [el('span', { class: 'town-place-name' }, [labels[type].replace(/ Shop$/, '')])]));
    });

    put(last(pathTo(map, at)));
    frame.appendChild(walker);
    // Buildings that a path passes behind lie over the hero while the hero's feet are farther up than their base.
    (map.fronts || []).forEach(function (front) {
      var shape = front.shape.map(function (p) { return percent(p[0], W) + ' ' + percent(p[1], H); }).join(', ');
      var cover = el('img', { class: 'town-front', alt: '', style: 'z-index: ' + front.base + '; clip-path: polygon(' + shape + ');' });
      cover.onerror = function () { cover.className = 'bscene-off'; };
      cover.src = Game.UI.sceneSrc(town.file);
      frame.appendChild(cover);
    });
    if (window.ResizeObserver) new window.ResizeObserver(function () { fit(frame, map); }).observe(frame);
    return frame;
  }

  // The list and the row of places open a facility too: the hero then stands at that building on return.
  function visited(townId, type) { stands = { town: townId, type: type }; }

  return { view: view, visited: visited, route: route };
})();

window.Game = Game;
