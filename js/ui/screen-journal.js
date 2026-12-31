// Journal screen: quests, story, wilds and Hunter's Notes.

var Game = window.Game || {};

(function () {
  var S = Game.ScreenParts;
  var el = S.el;
  var scrollX = S.scrollX;
  var notify = S.notify;
  var itemButton = S.itemButton;
  var noteFollowUps = S.noteFollowUps;

  // ---------- Journal screen (Phase 5; DESIGN.md §7 — archived: Journal with active/completed
  // tabs + cancel via Journal, Recent_Updates.md 2007-04-06 '"Completed Quests" section of the
  // Journal works' / 'Quests can now be canceled via the Journal'; Story tab invented as the
  // reader for the archived Prelude/Chapter I prose + invented Chapter II) ----------

  var journalTab = 'active'; // 'active' | 'completed' | 'story' | 'wilds' | 'notes'
  var journalStoryChapter = null; // chapter id currently open in the Story tab

  function refreshJournalScreen() {
    renderJournal(document.getElementById('maincontent'));
    Game.renderStatusBars();
  }

  function renderJournal(root) {
    root.innerHTML = '';
    var c = Game.state.character;
    if (!c.quests) c.quests = {};

    root.appendChild(el('div', { class: 'tcat' }, ['Journal']));

    var panel = el('div', { class: 'panel' });

    // ---- Tabs ----
    // NEW (v1.4 P1, G5 active-quest cap, docs/SPEC-V1.4-GAMEPLAY.md §2): the Active tab's own
    // label carries the "n/MAX" count so the cap is visible at a glance, built from
    // BALANCE.MAX_ACTIVE_QUESTS (never hardcode the number).
    var activeLabel = 'Active (' + Game.Quests.activeQuestCount(c) + '/' + BALANCE.MAX_ACTIVE_QUESTS + ')';
    var tabs = el('div', { class: 'techset-tabs' });
    [['active', activeLabel], ['completed', 'Completed'], ['story', 'Story'], ['wilds', 'Wilds'], ['notes', 'Notes']].forEach(function (pair) {
      tabs.appendChild(el('span', {
        class: 'infobox-tab' + (journalTab === pair[0] ? ' active' : ''),
        onclick: function () { S.openTab('journal', pair[0]); }
      }, [pair[1]]));
    });
    panel.appendChild(tabs);

    var body = el('div', { class: 'mt8' });
    if (journalTab === 'active') renderJournalActive(body, c);
    else if (journalTab === 'completed') renderJournalCompleted(body, c);
    else if (journalTab === 'story') renderJournalStory(body);
    else if (journalTab === 'wilds') renderJournalWilds(body, c);
    else S.renderNotes(body, c); // js/ui/screen-notes.js
    panel.appendChild(scrollX(body)); // v1.4 Mobile M2 (audit A9): wide quest rows scroll-x

    root.appendChild(panel);
  }

  function questsByStatus(c, status) {
    return (Game.Data.quests || []).filter(function (q) {
      var e = c.quests[q.id];
      return e && e.status === status;
    });
  }

  // docs/REVIEW-2026-07-11.md UX #9: one window for the story text and the reward, instead of two
  // browser alerts. The screen refreshes first so the window sits over the updated Journal.
  function turnInQuest(quest, choice) {
    var res = Game.Quests.turnIn(quest.id, choice);
    if (res.ok) noteFollowUps(res);
    refreshJournalScreen();
    if (!res.ok) { notify(res.message); return; }
    var text = Game.Quests.textFor(quest, Game.state.character, 'completionText');
    // No real DOM to put a window in (test harness): the toast carries the same text.
    if (!(Game.Infobox && document.body && document.body.removeChild)) {
      notify(text ? text + '\n' + res.message : res.message);
      return;
    }
    Game.Infobox.openPanel(quest.name, function (body, closePanel) {
      if (text) body.appendChild(el('div', { class: 'smallfont mt4' }, [text]));
      body.appendChild(el('div', { class: 'smallfont mt8' }, [el('b', {}, [Game.UI.amountText(res.message)])]));
      body.appendChild(el('div', { class: 'mt8' }, [
        el('button', { class: 'button', onclick: closePanel }, ['Continue'])
      ]));
    });
  }

  function renderJournalActive(body, c) {
    var active = questsByStatus(c, 'active');
    var cursed = Game.Curses ? Game.Curses.visible(c) : [];
    if (!active.length && !cursed.length) {
      body.appendChild(el('div', { class: 'smallfont' }, ['No active quests. Visit a town Tavern to find work. Some quests begin on hunting trips.']));
      return;
    }
    active.forEach(function (quest, idx) {
      var e = c.quests[quest.id];
      var giverArea = Game.World.getArea(quest.giver.areaId);
      var wrap = el('div', { class: 'mt8' });
      wrap.appendChild(el('div', {}, [
        el('b', {}, [quest.name]),
        el('span', { class: 'tinyfont' }, ['  — ' + quest.giver.npc + ', ' + (giverArea ? giverArea.name : quest.giver.areaId)])
      ]));

      // Per-step progress lines (touch steps expand to one checklist line per stone).
      quest.steps.forEach(function (step) {
        Game.Quests.stepProgressText(c, e, step).split('\n').forEach(function (line) {
          wrap.appendChild(el('div', { class: 'smallfont mt4' }, [line]));
        });
      });

      var buttons = el('div', { class: 'mt4' });

      // Turn In: enabled only when all steps are satisfied AND the player is at the giver's
      // area; otherwise a "Return to <npc> in <area>" hint is shown once the steps are done.
      var ready = Game.Quests.canTurnIn(quest.id);
      var atGiver = c.currentLocation === quest.giver.areaId;
      var classChoices = (quest.rewards && quest.rewards.classChoice) || null;
      // NEW sentinel (v1.1 revision): trials_of_eldor's classChoice is the string 'advanced'
      // rather than a fixed array — resolve it here via Game.Classes.advancedOptionsFor(c) so the
      // Journal renders exactly the 2 options matching whichever base class the hero obtained
      // (js/core/quests.js turnIn() resolves the same sentinel server-side for validation).
      if (classChoices === 'advanced') {
        classChoices = Game.Classes ? Game.Classes.advancedOptionsFor(c) : [];
      } else if (classChoices === 'tier3') {
        // NEW sentinel (v1.2 Phase 2): masters_calling's classChoice is the string 'tier3' —
        // resolve via Game.Classes.thirdTierOptionsFor(c), mirroring 'advanced' above.
        classChoices = Game.Classes ? Game.Classes.thirdTierOptionsFor(c) : [];
      }
      var itemChoices = (quest.rewards && quest.rewards.itemChoice) || null;
      if (ready && atGiver && itemChoices) {
        // invented: docs/SPEC-ARKAN-STORYLINE.md — one block per item; the Take button turns the quest in.
        buttons.appendChild(el('div', { class: 'smallfont mb4' }, ['Choose your reward:']));
        itemChoices.forEach(function (itemId) {
          var item = Game.Inventory.getItem(itemId);
          var name = item ? item.name : itemId;
          var openInfo = function () { if (item) Game.Infobox.open(item, c); };
          buttons.appendChild(el('div', { class: 'stat-row item-row' }, [
            Game.UI.icon(itemId, 48),
            el('span', { class: 'item-name', ondblclick: openInfo }, [name]),
            el('span', { class: 'item-actions' }, [
              itemButton('Info', openInfo),
              itemButton('Take ' + name, function () { turnInQuest(quest, itemId); }, { 'data-tip': 'turn-in' })
            ])
          ]));
        });
      } else if (ready && atGiver && classChoices && classChoices.length) {
        // "The First Calling" (archived TRIO, homepage_2006.md) offers 3 buttons; "The Trials of
        // Ascension" (archived NAMES, homepage_2006.md "Tier 4 Update") offers the 2 resolved
        // advanced options. Either way: buttons instead of one Turn In button; the choice is
        // permanent (quest goes 'completed' immediately, same as any other turn-in — no
        // re-choice is possible).
        buttons.appendChild(el('div', { class: 'smallfont mb4' }, ['Choose your class — this choice is permanent:']));
        classChoices.forEach(function (classId) {
          var classDef = Game.Classes.getClass(classId);
          buttons.appendChild(el('button', {
            class: 'button',
            style: 'margin-right:4px;',
            'data-tip': 'turn-in',
            onclick: function () {
              if (!window.confirm('This choice is permanent. ' + (classDef ? classDef.name : classId) + ' will join your Hero Tree for good.')) return;
              turnInQuest(quest, classId);
            }
          }, [classDef ? classDef.name : classId]));
        });
      } else if (ready && atGiver) {
        buttons.appendChild(el('button', {
          class: 'button',
          'data-tip': 'turn-in',
          onclick: function () {
            turnInQuest(quest);
          }
        }, ['Turn In']));
      } else if (ready) {
        buttons.appendChild(el('span', { class: 'tinyfont' }, [
          'Return to ' + quest.giver.npc + ' in ' + (giverArea ? giverArea.name : quest.giver.areaId) + ' to turn in.'
        ]));
        buttons.appendChild(el('span', {}, [' ']));
      }

      var story = Game.Quests.textFor(quest, c, 'intro');
      if (story) {
        buttons.appendChild(el('button', { class: 'button', style: 'margin-right:4px;', onclick: function () {
          Game.Infobox.openPanel(quest.name, function (box) { box.appendChild(el('div', { class: 'smallfont mt4' }, [story])); });
        } }, ['Read the story']));
      }

      // Cancel via the Journal (archived). The Standing Stones cancel confirm carries the
      // archived reset warning (Recent_Updates.md 2007-05-09); other quests get a plain confirm.
      // A road quest's places are no stones: plain warning (docs/SPEC-TRIP-EXPANSION.md section 2).
      var hasTouchStep = !quest.road && quest.steps.some(function (s) { return s.kind === 'touch'; });
      buttons.appendChild(el('button', {
        class: 'button',
        onclick: function () {
          var warning = 'Cancel "' + quest.name + '"? All progress will be lost.';
          if (hasTouchStep) {
            warning = 'Cancel "' + quest.name + '"? All progress will be lost — including every ' +
              'stone you have touched. If you start it a second time, the stones reset.';
          }
          if (!window.confirm(warning)) return;
          var res = Game.Quests.cancel(quest.id);
          if (!res.ok) notify(res.message);
          refreshJournalScreen();
        }
      }, ['Cancel']));

      wrap.appendChild(buttons);
      body.appendChild(wrap);
      if (idx < active.length - 1) body.appendChild(el('div', { class: 'tcat2 mt8' }, ['']));
    });
    renderCursedQuests(body, c, cursed);
  }

  function shrineTowns() {
    return Game.Data.areas.filter(function (a) { return Game.World.getFacility(a, 'shrine'); })
      .map(function (a) { return a.name; }).join(', ');
  }

  // docs/SPEC-CURSED-QUESTS.md section 5: no Cancel button, and not counted in "Active (n/3)".
  function renderCursedQuests(body, c, cursed) {
    if (!cursed.length) return;
    body.appendChild(el('div', { class: 'tcat2 mt8' }, ['Cursed items']));
    cursed.forEach(function (def) {
      var item = Game.Inventory.getItem(def.itemId);
      var entry = Game.Curses.progress(c, def.itemId);
      var wrap = el('div', { class: 'mt8' });
      wrap.appendChild(el('div', {}, [
        el('b', {}, [def.name]),
        el('span', { class: 'tinyfont' }, ['  (' + item.name + ')'])
      ]));
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, [def.intro]));
      def.steps.forEach(function (step, i) {
        var open = Game.Curses.stepOpen(c, def.itemId, i);
        Game.Quests.stepProgressText(c, entry, step).split('\n').forEach(function (line) {
          wrap.appendChild(el('div', { class: (open ? 'smallfont' : 'tinyfont') + ' mt4' },
            [open ? line : line + ' (after the rest)']));
        });
      });
      var worn = c.equipment[item.slot] === def.itemId;
      var hint = !worn ? 'Put the ' + item.name + ' on to go on with this quest.'
        : (Game.Curses.ready(c, def.itemId) ? 'Go to a Spirit Shrine to break the curse: ' + shrineTowns() + '.' : null);
      if (hint) wrap.appendChild(el('div', { class: 'smallfont mt4' }, [el('b', {}, [hint])]));
      body.appendChild(wrap);
    });
  }

  function renderJournalCompleted(body, c) {
    var completed = questsByStatus(c, 'completed').map(function (quest) {
      return { name: quest.name, text: Game.Quests.textFor(quest, c, 'completionText') };
    }).concat((Game.Curses ? Game.Curses.completed(c) : []).map(function (def) {
      return { name: def.name, text: def.completionText };
    }));
    if (!completed.length) {
      body.appendChild(el('div', { class: 'smallfont' }, ['No completed quests yet.']));
      return;
    }
    completed.forEach(function (quest, idx) {
      var wrap = el('div', { class: 'mt8' });
      wrap.appendChild(el('div', {}, [el('b', {}, [quest.name])]));
      wrap.appendChild(el('div', { class: 'smallfont mt4' }, [quest.text]));
      body.appendChild(wrap);
      if (idx < completed.length - 1) body.appendChild(el('div', { class: 'tcat2 mt8' }, ['']));
    });
  }

  function renderJournalStory(body) {
    var c = Game.state.character;
    // invented: docs/SPEC-ARKAN-STORYLINE.md — a chapter with requiresQuest appears once that quest is completed.
    var chapters = (Game.Data.story || []).filter(function (chapter) {
      var e = chapter.requiresQuest && c.quests[chapter.requiresQuest];
      return !chapter.requiresQuest || !!(e && e.status === 'completed');
    });
    var open = null;
    for (var i = 0; i < chapters.length; i++) {
      if (chapters[i].id === journalStoryChapter) open = chapters[i];
    }

    if (open) {
      body.appendChild(el('div', {}, [el('b', {}, [open.title])]));
      // Paragraph breaks are stored as \n\n in js/data/story.js.
      open.text.split('\n\n').forEach(function (para) {
        body.appendChild(el('div', { class: 'smallfont mt8' }, [para]));
      });
      body.appendChild(el('div', { class: 'mt8' }, [
        el('button', {
          class: 'button',
          onclick: function () { journalStoryChapter = null; refreshJournalScreen(); }
        }, ['Back to chapters'])
      ]));
      return;
    }

    body.appendChild(el('div', { class: 'smallfont' }, ['The story so far, as the chroniclers of Van Arius tell it.']));
    chapters.forEach(function (chapter, idx) {
      body.appendChild(el('div', { class: 'stat-row alt' + (idx % 2) }, [
        el('span', { class: 'stat-name' }, [chapter.title]),
        el('button', {
          class: 'button',
          onclick: function () { journalStoryChapter = chapter.id; refreshJournalScreen(); }
        }, ['Read'])
      ]));
    });
  }

  // ---------- Wilds: places, legends and Lairs (docs/SPEC-TRIP-EXPANSION.md section 11) [invented] ----------

  function renderJournalWilds(body, c) {
    var T = Game.Trip;
    var areas = Game.Data.areas.filter(function (a) { return a.type === 'hunting'; });
    var found = 0;
    var total = 0;
    areas.forEach(function (a) {
      T.placesOf(c, a.id).forEach(function (p) { total += 1; if (p.found) found += 1; });
    });
    body.appendChild(el('div', { class: 'smallfont' }, [
      el('b', {}, ['Places found: ' + found + ' of ' + total + '. Trophies: ' + T.trophies(c).length + ' of ' + Game.Data.legends.length + '.'])
    ]));
    body.appendChild(el('div', { class: 'smallfont mt4' }, [
      'Each trophy adds ' + Math.round(BALANCE.TRIP_TROPHY_REWARD * 100) + '% to the rewards every trip starts with. All three places of an area add ' +
      Math.round(BALANCE.TRIP_KNOWN_REWARD * 100) + '% there.'
    ]));
    var open = areas.filter(function (a) { return a.minLevel <= c.level; })
      .sort(function (a, b) { return b.minLevel - a.minLevel; });
    open.forEach(function (area) { body.appendChild(wildRow(c, area)); });
    var ahead = areas.length - open.length;
    if (ahead) {
      body.appendChild(el('div', { class: 'smallfont mt8' }, [ahead + (ahead === 1 ? ' more area lies' : ' more areas lie') + ' ahead of you.']));
    }
  }

  function wildRow(c, area) {
    var T = Game.Trip;
    var levels = S.destLevelRange(area);
    var text = el('div', { class: 'wild-text' }, [
      el('div', {}, [el('b', {}, [area.name]), el('span', { class: 'tinyfont' }, [levels ? '  ' + levels : ''])]),
      T.knownGround(c, area.id) ? el('div', { class: 'smallfont wild-known' }, [el('b', {}, ['Known ground'])]) : null
    ]);
    text.appendChild(el('div', { class: 'wild-places' }, T.placesOf(c, area.id).map(function (place) {
      if (!place.found) return el('span', { class: 'smallfont wild-unknown' }, ['Not found yet']);
      return el('button', {
        class: 'button wild-place',
        onclick: function () {
          Game.Infobox.openPanel(place.name, function (box) { box.appendChild(el('div', { class: 'smallfont mt4' }, [place.text])); });
        }
      }, [place.name]);
    })));
    var secret = legendLine(c, area) || lairLine(c, area);
    if (secret) text.appendChild(secret);
    var picture = S.placePicture(area);
    return el('div', { class: 'wild-row' }, [
      picture ? el('div', { class: 'wild-picture' }, [picture]) : null,
      text
    ]);
  }

  function legendLine(c, area) {
    var legend = Game.Trip.legendOf(area.id);
    if (!legend) return null;
    if (Game.Trip.trophies(c).indexOf(area.id) !== -1) {
      return el('div', { class: 'wild-trophy smallfont' }, [
        Game.UI.icon(legend.monsterId, 48),
        el('div', {}, [el('b', {}, [legend.trophy]), el('div', {}, ['From ' + Game.Battle.getMonsterDef(legend.monsterId).name + '.']),
          el('div', {}, [legend.trophyText])])
      ]);
    }
    var signs = Game.Trip.signsOf(c, area.id);
    var line = signs >= BALANCE.TRIP_LEGEND_SIGNS
      ? 'A legend: its track is known.' : 'A legend: signs ' + signs + ' of ' + BALANCE.TRIP_LEGEND_SIGNS + '.';
    return el('div', { class: 'smallfont mt4' }, [
      line,
      signs ? el('button', { class: 'button wild-place wild-signs', onclick: function () {
        Game.Infobox.openPanel('Signs of a legend', function (box) {
          legend.signs.slice(0, signs).forEach(function (text) { box.appendChild(el('div', { class: 'smallfont mt4' }, [text])); });
        });
      } }, ['Read ' + (signs === 1 ? 'it' : 'them')]) : null
    ]);
  }

  function lairLine(c, area) {
    if (!area.lair) return null;
    return el('div', { class: 'smallfont mt4' }, [Game.Trip.lairFound(c, area.id)
      ? 'Lair known: ' + area.lair.name + '.'
      : 'A Lair: clues ' + Game.Trip.clues(c, area.id) + ' of ' + BALANCE.TRIP_LAIR_CLUES + '.']);
  }

  S.renderJournal = renderJournal;
  S.menuTabs.journal = {
    list: [['active', 'Active Quests'], ['completed', 'Completed Quests'], ['story', 'Story'], ['wilds', 'Wilds'], ['notes', 'Hunter\'s Notes']],
    get: function () { return journalTab; },
    set: function (tab) { journalTab = tab; if (tab === 'notes') S.resetNotes(); },
    // opened from the menu: the Notes start at the chapter list
    fresh: function () { S.resetNotes(); }
  };
})();

window.Game = Game;
