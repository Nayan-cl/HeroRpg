// Explore screen: travel, hunting and pictures of places.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var notify = S.notify;
  var navigate = S.navigate;

  // ---------- Explore screen (Phase 4; New_Player_Guide.md §5.1-5.2 Traveling/Hunting) ----------
  // Current location panel, destination list with level-gated Explore buttons, and — in
  // hunting areas — the hunting trip (js/ui/trip.js) + Camp, mirroring the sidebar ".: Actions"
  // panel (Game.renderActions, index.html).

  function refreshExploreScreen() {
    renderExplore(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  // Shared by this screen's Camp button and the Actions panel.
  function performCamp() {
    if (!Game.UI.Trip.mayLeave('If you camp')) return;
    var res = Game.World.camp();
    notify(res.message);
    if (!res.ok) return;
    Game.persist();
    // The toast lives outside #maincontent (index.html), so it stays visible on the battle screen.
    if (res.event === 'ambush' && res.battle) {
      S.setBattleReturnScreen('explore');
      navigate('battle');
    } else {
      navigate(S.getCurrentScreen());
    }
  }

  // ---- Pictures of places (docs/SPEC-EXPLORE-PREVIEWS.md) ----

  var seenPreviews = {}; // file -> true: a loaded picture is requested normally, or it blinks on a redraw

  // The picture of a place, or null for a place without art: the small one, fetched when it comes near the screen,
  // or the backdrop itself where only one place is shown.
  function placePicture(area, big) {
    var data = Game.Data.battleScenes;
    var art = data && (data.areas[area.id] || data.towns[area.id]);
    if (!art || !Game.UI.sceneSrc) return null;
    var file = big ? art.file : 'preview_' + area.id + '.webp';
    var img = el('img', { class: 'place-picture', alt: '' });
    if (!big && !seenPreviews[file]) img.loading = 'lazy'; // must be set before src
    img.onload = function () { seenPreviews[file] = true; };
    img.onerror = function () { img.className = 'bscene-off'; }; // the frame keeps its dark ground and the name
    img.src = Game.UI.sceneSrc(file);
    return img;
  }

  // The picture of a place with its name, a label and the information button over it. onPress makes the picture a
  // second way to go there; the button under it does the same for keyboard and screen readers.
  function placeFrame(c, area, picture, label, onPress) {
    return el('div', { class: 'place-frame' }, [
      el('div', { class: 'place-name' }, [area.name]),
      picture,
      onPress ? el('div', { class: 'place-press', onclick: onPress }) : null,
      label ? el('span', { class: 'dest-badge' }, [label]) : null,
      el('button', {
        class: 'place-info', type: 'button', title: 'About ' + area.name, 'aria-label': 'About ' + area.name,
        onclick: function () { openPlaceInfo(c, area); }
      }, [el('span', { class: 'info-btn', 'aria-hidden': 'true' }, ['ⓘ'])])
    ]);
  }

  function openPlaceInfo(c, area) {
    Game.Infobox.openPanel(area.name, function (body) {
      var picture = placePicture(area, true);
      if (picture) body.appendChild(el('div', { class: 'place-frame' }, [picture]));
      var levels = destLevelRange(area);
      if (levels) body.appendChild(el('div', { class: 'tinyfont dest-levels mt4' }, [levels]));
      body.appendChild(el('div', { class: 'smallfont mt4' }, [area.desc]));
      appendWeather(body, c, area);
    });
  }

  function renderExplore(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    var area = Game.World.currentArea();

    var eido = Game.UI.Eidolons;
    var trip = Game.Trip.get();
    if (eido) eido.newsCard(root);
    root.appendChild(el('div', { class: 'tcat' }, [trip ? area.name : 'Explore']));
    if (trip) {
      root.appendChild(Game.UI.Trip.runningPanel(trip, area));
      var rest = el('div', { class: 'panel' });
      appendCamp(rest, c, eido);
      root.appendChild(rest);
      renderDestinations(root, c, area);
      return;
    }

    // ---- Current location panel ----
    var here = el('div', { class: 'panel' });
    var company = eido && area && area.type === 'hunting' ? eido.companyView(c, area) : null;
    if (area) {
      var isTown = area.type === 'town';
      var frame = placeFrame(c, area, company || placePicture(area, true), isTown ? null : destLevelRange(area),
        isTown ? S.openTownOverview : null);
      if (company) frame.className += ' place-company';
      here.className += ' place-here';
      here.appendChild(frame);
      var facts = el('div', { class: 'place-facts' });
      appendWeather(facts, c, area);
      if (facts.children.length) here.appendChild(facts);
      else frame.className += ' place-alone';
      if (isTown) frame.className += ' place-town';
    } else {
      here.appendChild(el('b', {}, ['Unknown']));
    }
    root.appendChild(here);

    // ---- Hunting-area section: the trip, an Eidolon's rival and Camp ----
    if (area && area.type === 'hunting') {
      root.appendChild(el('div', { class: 'tcat mt8' }, ['Hunting Grounds']));
      var actions = el('div', { class: 'panel' });

      // Flavor line naming what prowls the area.
      var regularMonsters = (area.monsters || [])
        .map(function (monsterId) { return Game.Battle.getMonsterDef(monsterId); })
        .filter(function (m) { return m && !m.boss; });
      if (regularMonsters.length > 0) {
        var flavorRow = el('div', { class: 'mt4' }, [el('b', {}, ['Prowling here:'])]);
        // Gale Falcon's second gift puts each monster's drops under its name.
        var seen = !!eido && eido.gift(c, 'lootSeen') > 0;
        var flavorList = el('div', { class: 'mt4', style: seen ? null : 'display:flex; flex-wrap:wrap; gap:8px;' });
        regularMonsters.forEach(function (m) {
          var entry = el('span', { class: seen ? 'smallfont eido-seen' : 'smallfont', style: 'display:flex; align-items:center; gap:3px;' }, [
            Game.UI.icon(m.id, 48), m.name
          ]);
          if (seen) entry.appendChild(el('span', { class: 'tinyfont eido-drops' }, [eido.dropText(c, m)]));
          flavorList.appendChild(entry);
        });
        actions.appendChild(flavorRow);
        actions.appendChild(flavorList);
      }

      actions.appendChild(Game.UI.Trip.homePanel(c, area));

      var rival = eido ? eido.rivalRow(c, function () {
        S.setBattleReturnScreen('explore');
        navigate('battle');
      }) : null;
      if (rival) actions.appendChild(rival);

      appendCamp(actions, c, eido);
      root.appendChild(actions);
    }

    renderDestinations(root, c, area);
  }

  function appendCamp(panel, c, eido) {
    panel.appendChild(el('div', { class: 'mt8' }, [
      el('b', {}, ['Camp']), ' ',
      el('button', {
        class: 'button',
        // archived: reference/forum/t-756.md (camp robbery / ambush risk)
        title: 'Free, but risky — thieves or an ambush may find you in the night.',
        'data-tip': 'camp',
        onclick: performCamp
      }, ['Camp'])
    ]));
    var tentQuality = Game.World.bestTentQuality(c);
    var campShare = tentQuality * (1 + (eido ? eido.gift(c, 'campMore') : 0));
    var campRestores = eido && eido.gift(c, 'campEnergy')
      ? Math.round(campShare * 100) + '% of your max HP and all your Energy'
      : Math.round(campShare * 100) + '% of your max HP and Energy';
    panel.appendChild(el('div', { class: 'tinyfont mt4' }, [
      'Camping restores ' + campRestores + ' (best tent in your pack) — but risks a robbery or ambush in the night. ' +
        (Game.Trip.get() ? 'It ends your trip.' : 'Deposit gold at a Vault first to keep it safe.')
    ]));
  }

  function renderDestinations(root, c, area) {
    // ---- Destinations ----
    // One card per place (docs/SPEC-EXPLORE-PREVIEWS.md): its picture with the name and the level range of its
    // monsters (destLevelRange below) or "Town", then weather, then the way in. The story is behind ⓘ.
    root.appendChild(el('div', { class: 'tcat mt8' }, ['Destinations']));
    var destGrid = el('div', { class: 'dest-grid' });
    (Game.Data.areas || []).forEach(function (dest, idx) {
      if (area && dest.id === area.id) return; // don't list the current location as a destination
      // v1.3.1 fix 4 [invented] home-town exemption (js/core/world.js travelTo mirrors this same
      // check): a character's own racial home town is always reachable regardless of minLevel, so
      // the UI lock must agree with what travelTo will actually allow — fixes the backlogged bug
      // where an Arkan below L14 saw Saratus as locked despite travelTo letting them in.
      var isHome = Game.Character && Game.Character.homeTownId && Game.Character.homeTownId(c) === dest.id;
      var locked = !isHome && c.level < dest.minLevel;

      var travel = function () {
        if (!Game.UI.Trip.mayLeave('If you travel')) return;
        Game.UI.Trip.forgetEnded();
        var res = Game.World.travelTo(dest.id);
        if (!res.ok) { notify(res.message); return; }
        refreshExploreScreen();
        // The place itself and its commands are at the top of a long page.
        S.scrollToTop();
      };
      var card = el('div', { class: 'dest-card' + (locked ? ' dest-locked' : '') }, [
        placeFrame(c, dest, placePicture(dest), dest.type === 'town' ? 'Town' : destLevelRange(dest), locked ? null : travel)
      ]);
      var home = Game.Elements && Game.Elements.areaElements(dest.id);
      if (home) {
        card.appendChild(el('div', { class: 'tinyfont dest-weather' }, [
          'Now: ' + Game.Elements.weatherAt(c, dest.id).name + ' · Next: ' + Game.Elements.weatherAt(c, dest.id, 1).name
        ]));
        card.appendChild(el('div', { class: 'tinyfont dest-weather' }, ['Home element: ' + home.up]));
      }
      card.appendChild(el('div', { class: 'dest-card-action' }, [
        locked
          ? el('span', { class: 'tinyfont req-bad' }, ['Requires Level ' + dest.minLevel])
          : el('button', {
              class: 'button',
              'data-tip': Game.Tutorial && dest.id === Game.Tutorial.homePlainsId(c) ? 'travel-home' : null,
              onclick: travel
            }, ['Explore'])
      ]));
      destGrid.appendChild(card);
    });
    root.appendChild(destGrid);
  }

  // Weather and home element of the place the hero is at; nothing for places without them.
  function appendWeather(panel, c, area) {
    var row = area && Game.Elements && Game.Elements.areaElements(area.id);
    if (!row) return;
    var effect = Game.Elements.modText(Game.Elements.envFor(c, area.id).mods);
    panel.appendChild(el('div', { class: 'smallfont mt4 here-weather' }, [
      el('b', {}, ['Weather: ' + Game.Elements.weatherAt(c, area.id).name]),
      '. ' + (effect ? 'Elements now: ' + effect + '. ' : '') + (Game.Elements.changing(c) ? 'The sky is changing. ' : '') + 'Next: ' + Game.Elements.weatherAt(c, area.id, 1).name + '.'
    ]));
    panel.appendChild(el('div', { class: 'smallfont mt4 here-element' }, [
      'Home element: ' + row.up + ' is stronger here and ' + row.down + ' weaker.'
    ]));
  }

  // Recommended level range for a Destinations card, derived from the area's own monster roster
  // (dest.monsters, plus dest.lair.monsterId when present) rather than a separate authored field —
  // js/data/areas.js has no such field, and monster .level is already the source of truth for
  // per-area difficulty elsewhere (e.g. the XP/loot-cutoff gap checks in tests/test_p4_world.js).
  // Towns carry no monsters: shows the town's own minLevel gate instead (omitted for Eldor's Lv 0,
  // since "enter at Lv 0" is not meaningful information).
  function destLevelRange(dest) {
    var ids = (dest.monsters || []).slice();
    if (dest.lair && dest.lair.monsterId) ids.push(dest.lair.monsterId);
    var levels = ids
      .map(function (id) { return Game.Battle.getMonsterDef(id); })
      .filter(function (m) { return !!m; })
      .map(function (m) { return m.level; });
    if (levels.length === 0) {
      if (dest.type === 'town') {
        return dest.minLevel > 0 ? ('Town · enter at Lv ' + dest.minLevel) : null;
      }
      return null;
    }
    var min = Math.min.apply(null, levels);
    var max = Math.max.apply(null, levels);
    return min === max ? ('Lv ' + min) : ('Lv ' + min + '–' + max);
  }

  S.placePicture = placePicture;
  S.destLevelRange = destLevelRange;
  S.renderExplore = renderExplore;
  S.refreshExplore = refreshExploreScreen;
  S.performCamp = performCamp;
})();

window.Game = Game;
