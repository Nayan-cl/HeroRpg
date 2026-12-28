// Explore screen: travel, hunting and pictures of places.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var notify = S.notify;
  var navigate = S.navigate;

  // ---------- Explore screen (Phase 4; New_Player_Guide.md §5.1-5.2 Traveling/Hunting) ----------
  // Current location panel, destination list with level-gated Explore buttons, and — in
  // hunting areas — a Hunt button (Phase 8: random encounter, replacing the old per-monster pick
  // list) + Camp, mirroring the sidebar ".: Actions" panel (Game.renderActions, index.html).

  function refreshExploreScreen() {
    renderExplore(document.getElementById('maincontent'));
    Game.renderStatusBars();
    if (Game.renderActions) Game.renderActions();
  }

  // Shared Hunt trigger — called from both this screen's Hunt button and the sidebar Actions
  // panel link (index.html Game.renderActions). archived encounter chance: forum/t-755.md.
  function performHunt() {
    handleHunt(Game.World.hunt());
  }

  // Also takes what huntPick / huntChampion return (docs/SPEC-EIDOLONS.md section 8).
  function handleHunt(res) {
    if (!res.ok) { notify(res.message); return; }
    Game.persist();
    if (res.encounter) {
      S.setBattleReturnScreen('explore');
      navigate('battle');
      return;
    }
    if (!res.choice && !res.champion && res.message) notify(res.message);
    // The sidebar Hunt link works from any screen; what follows belongs on Explore.
    if (S.getCurrentScreen() === 'explore') refreshExploreScreen();
    else navigate('explore');
    var waiting = document.getElementById('huntwaiting');
    if (waiting && waiting.scrollIntoView) waiting.scrollIntoView({ block: 'nearest' });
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
    if (eido) eido.newsCard(root);
    root.appendChild(el('div', { class: 'tcat' }, ['Explore']));

    // ---- Current location panel ----
    var here = el('div', { class: 'panel' });
    var company = eido && area && area.type === 'hunting' ? eido.companyView(c, area) : null;
    if (area) {
      var isTown = area.type === 'town';
      var frame = placeFrame(c, area, company || placePicture(area, true), isTown ? null : destLevelRange(area),
        isTown ? function () { navigate('town'); } : null);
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

    // ---- Hunting-area section: Hunt (random encounter) + Lair(s) + quest tokens + Camp ----
    if (area && area.type === 'hunting') {
      root.appendChild(el('div', { class: 'tcat mt8' }, ['Hunting Grounds']));
      var actions = el('div', { class: 'panel' });

      // Flavor line naming what prowls the area (no direct fight buttons — regular monsters are
      // only reachable through Hunt's random encounter now).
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

      var waiting = eido ? eido.pendingHunt(area) : null;
      if (waiting) {
        var panel = eido.huntPanel(waiting, handleHunt);
        panel.setAttribute('id', 'huntwaiting');
        actions.appendChild(panel);
      }

      if (!waiting) actions.appendChild(el('div', { class: 'mt8' }, [
        el('button', {
          class: 'button',
          // archived: reference/forum/t-755.md (95% hunt chance)
          title: eido && eido.gift(c, 'huntSure') ? 'You always find a monster' : '95% chance to find a monster',
          'data-tip': 'hunt',
          onclick: performHunt
        }, ['Hunt'])
      ]));

      var rival = eido ? eido.rivalRow(c, function () {
        S.setBattleReturnScreen('explore');
        navigate('battle');
      }) : null;
      if (rival) actions.appendChild(rival);

      // Lair entry (e.g. Estari Ruin Warden): separate boss fight, gated at a higher minLevel
      // than the area itself. Bosses are never in the random Hunt table.
      if (area.lair) {
        var lairMonster = Game.Battle.getMonsterDef(area.lair.monsterId);
        if (lairMonster) {
          var lairLocked = c.level < area.lair.minLevel;
          var lairRow = el('div', { class: 'stat-row mt8' }, [
            Game.UI.icon(lairMonster.id, 48),
            lairLocked ? el('span', { class: 'tinyfont req-bad' }, ['Requires Level ' + area.lair.minLevel]) : el('button', {
              class: 'button',
              title: 'Fight ' + lairMonster.name,
              onclick: function () {
                S.setBattleReturnScreen('explore');
                var battle = Game.Battle.start(lairMonster.id);
                if (battle) navigate('battle');
              }
            }, ['⚔']),
            el('span', { class: 'stat-name', style: 'width:150px; flex:0 0 150px;' }, [area.lair.name + ': ' + lairMonster.name + ' [BOSS]']),
            el('span', { class: 'stat-value' }, ['Lv ' + lairMonster.level])
          ]);
          actions.appendChild(lairRow);
        }
      }

      // ---- Phase 5: quest touch-tokens (Standing Stones, DESIGN.md §7) ----
      // A token link appears only while an ACTIVE quest has an untouched touch-step token in
      // THIS area; touched or quest-less tokens stay hidden, keeping the panel uncluttered.
      // (Phase 8: the same links also appear in the sidebar Actions panel — shown in both.)
      if (Game.Quests) {
        (Game.Data.quests || []).forEach(function (quest) {
          var qEntry = Game.Quests.entry(c, quest.id);
          if (!qEntry || qEntry.status !== 'active') return;
          quest.steps.forEach(function (step) {
            if (step.kind !== 'touch') return;
            step.tokens.forEach(function (token, tokenIdx) {
              if (token.areaId !== area.id) return;
              if (qEntry.progress.touched && qEntry.progress.touched[token.areaId]) return;
              actions.appendChild(el('div', { class: 'mt8' }, [
                el('b', {}, [token.label]), ' ',
                el('button', {
                  class: 'button',
                  title: 'Touch the ' + token.label + ' (' + quest.name + ')',
                  onclick: function () {
                    var res = Game.Quests.touch(quest.id, tokenIdx);
                    notify(res.message);
                    refreshExploreScreen();
                  }
                }, ['Touch']),
                el('span', { class: 'tinyfont' }, [' Quest: ' + quest.name])
              ]));
            });
          });
        });
      }

      // Touch steps of a worn cursed item (docs/SPEC-CURSED-QUESTS.md).
      (Game.Curses ? Game.Curses.openTouches(c, area.id) : []).forEach(function (open) {
        actions.appendChild(el('div', { class: 'mt8' }, [
          el('b', {}, [open.token.label]), ' ',
          el('button', {
            class: 'button',
            title: 'Touch the ' + open.token.label + ' (' + open.def.name + ')',
            onclick: function () {
              var res = Game.Curses.touch(open.def.itemId, open.index);
              notify(res.message);
              refreshExploreScreen();
            }
          }, ['Touch']),
          el('span', { class: 'tinyfont' }, [' Quest: ' + open.def.name])
        ]));
      });

      actions.appendChild(el('div', { class: 'mt8' }, [
        el('b', {}, ['Camp']), ' ',
        el('button', {
          class: 'button',
          // archived: reference/forum/t-756.md (camp robbery / ambush risk)
          title: 'Free, but risky — thieves or an ambush may find you in the night.',
          'data-tip': 'camp',
          onclick: function () {
            var res = Game.World.camp();
            if (!res.ok) { notify(res.message); return; }
            Game.persist();
            // Camping-risk ambush (js/core/world.js): lands on the battle screen, same as a Hunt
            // encounter (performHunt above), instead of just alerting the message. The toast is
            // called before navigate() but survives the transition anyway — #toastbar lives
            // outside #maincontent (index.html), so navigate()'s re-render of #maincontent into
            // the battle screen never wipes it; the ambush message stays visible on top of the
            // freshly-rendered battle screen for its full ~4s (or until tapped).
            if (res.event === 'ambush' && res.battle) {
              notify(res.message);
              S.setBattleReturnScreen('explore');
              navigate('battle');
            } else {
              notify(res.message);
              refreshExploreScreen();
            }
          }
        }, ['Camp'])
      ]));
      var tentQuality = Game.World.bestTentQuality(c);
      var campShare = tentQuality * (1 + (eido ? eido.gift(c, 'campMore') : 0));
      var campRestores = eido && eido.gift(c, 'campEnergy')
        ? Math.round(campShare * 100) + '% of your max HP and all your Energy'
        : Math.round(campShare * 100) + '% of your max HP and Energy';
      actions.appendChild(el('div', { class: 'tinyfont mt4' }, [
        'Camping restores ' + campRestores + ' (best tent in your pack) — but risks a robbery or ambush in the night. Deposit gold at a Vault first to keep it safe.'
      ]));

      // ---- v1.4 P4 (G4): Forage — beside Camp, same risk profile, no HP/Energy recovery ----
      actions.appendChild(el('div', { class: 'mt8' }, [
        el('b', {}, ['Forage']), ' ',
        el('button', {
          class: 'button',
          // archived: reference/forum/t-756.md (camp robbery / ambush risk)
          title: 'Search the area for materials and provisions — free, but shares Camp\'s risk of robbery or ambush.',
          onclick: function () {
            var res = Game.World.forage();
            if (!res.ok) { notify(res.message); return; }
            Game.persist();
            // Forage's ambush risk (js/core/world.js) lands on the battle screen, same as Camp's
            // (see the toast/navigate ordering note on the Camp handler above).
            if (res.event === 'ambush' && res.battle) {
              notify(res.message);
              S.setBattleReturnScreen('explore');
              navigate('battle');
            } else {
              notify(res.message);
              refreshExploreScreen();
            }
          }
        }, ['Forage'])
      ]));
      var forageHeal = eido ? eido.gift(c, 'forageHeal') : 0;
      var forageEnergy = eido ? eido.gift(c, 'forageEnergy') : 0;
      var forageRestores = forageHeal || forageEnergy
        ? 'Foraging restores ' + [
            forageHeal ? Math.round(forageHeal * 10000) / 100 + '% of your max HP' : null,
            forageEnergy ? Math.round(forageEnergy * 10000) / 100 + '% of your max Energy' : null
          ].filter(Boolean).join(' and ') + ', and can'
        : 'Foraging never restores HP or Energy, but can';
      actions.appendChild(el('div', { class: 'tinyfont mt4' }, [
        forageRestores + ' turn up local materials or provisions — it shares Camp\'s same risk of a robbery or ambush.'
      ]));

      root.appendChild(actions);
    }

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
    var turns = Game.Elements.turnsLeft(c);
    panel.appendChild(el('div', { class: 'smallfont mt4 here-weather' }, [
      el('b', {}, ['Weather: ' + Game.Elements.weatherAt(c, area.id).name]),
      '. ' + (effect ? 'Elements now: ' + effect + '. ' : '') + 'Changes in ' + turns + (turns === 1 ? ' turn' : ' turns') +
        ' (hunts, forages and camps). Next: ' + Game.Elements.weatherAt(c, area.id, 1).name + '.'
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

  S.renderExplore = renderExplore;
  S.performHunt = performHunt;
})();

window.Game = Game;
