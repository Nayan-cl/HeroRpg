# SPEC — Unreadable saves (never silently replace a save the game can't open)

**Status:** implemented on top of v1.15.0, in v1.16.0, not deployed. No save-version change (stays 12), no combat math.
**Source:** `docs/REVIEW-2026-07-11.md`, core finding 8 (`[deferred]`). All rules here are **[invented]**
(the original kept characters on its server).

## 1. The problem

`Game.Save.load()` returns `null` both for "no save" and for "a save I can't read" (made by a newer
version, or damaged). Boot opens character creation for both, and finishing it overwrites the save.
A character whose data makes `migrate()` or the Status screen throw leaves a blank page instead.
An old tab left open after an update can also overwrite the save a newer tab wrote.

## 2. Rules

| # | Rule |
|---|---|
| U1 | A save is **newer** when its version is an integer above `CURRENT_VERSION`; **damaged** when it isn't JSON, has no usable version, has no state object, has a `character` that is neither null/absent nor a plain object, or makes `migrate()` throw. An empty/absent key, or a state with no character, is "no save" as before. |
| U2 | `load()` never writes. It returns `null` for an unreadable save and records the problem: `getLoadProblem()` → `null` or `{ kind: 'newer'\|'damaged', version: number\|null, raw: string }`. |
| U3 | While a problem is pending, `save()` first **sets the unreadable text aside** (U4), then writes. If that fails it writes nothing and returns `false`. The guard is in `save()`, so every caller is covered. |
| U4 | `keepUnreadable()` moves the text currently under `herorpg_save` to the first free key `herorpg_save_kept_1` … `_10`, byte for byte: write the copy, read it back and compare, only then remove the original and clear the problem. An identical kept copy is reused. All slots full, or storage failing: returns `false`, original untouched. |
| U5 | With no problem pending, `save()` still refuses (returns `false`) when the stored save's version is newer than `CURRENT_VERSION` (old tab). Nothing is moved: the newer tab is still using it. |
| U6 | `getLastSaveProblem()` → `null` after a good save, else `'newer'` (U5), `'unkept'` (U3) or `'storage'`; `Game.persist` words its once-per-failure warning accordingly. |
| U7 | `wipe()` stays an explicit delete of the current save, and clears the problem. It never touches kept saves. |
| U8 | If a loaded character makes the Status screen throw at boot, boot calls `reportDamaged()` (records the stored text as a `damaged` problem, logs the error) and shows the recovery screen. |
| U9 | The code that reads kept or imported text never changes the pending problem of the main save. |

## 3. What the player sees

**Recovery screen** (route `saveproblem`, in place of character creation while a problem is pending):
title "Your saved character could not be opened", then why, and that nothing has been deleted.
- newer: "This save was made by a newer version of HeroRPG than the one running here. Reload the page
  to get the latest version."
- damaged: "The save data in this browser is damaged, so this version of the game can't read it."

Buttons: **Reload the Page** · **Copy Save Text** (opens a panel with the text, U10) ·
**Import Save** (existing panel) · **Start a New Character** (sets the save aside, then character
creation; a line under the buttons says the old save is kept under "Kept Saves"). If it can't be set
aside, a native `confirm()` says so and asks before deleting it for good.
The sidebar's **New Game** does the same as "Start a New Character" while a problem is pending.

**Kept Saves** button in the Save panel, only when at least one exists. Its panel lists each: name and
level when readable from the text, else "Unreadable save", with
- **Open**: reads it again. Works → (confirm if a character would be replaced, as Import does) it becomes
  the current character, and the kept copy is removed only after the new save was written. Fails → says why.
- **Copy Text**: the text in a panel.
- **Delete**: after a native `confirm()`.

| # | Rule |
|---|---|
| U10 | The copied text is the import string format (`btoa` of UTF-8), so a newer save pasted into Import on an up-to-date version works. If the raw text can't be encoded, the raw text itself is shown. |
| U11 | Import says "This save was made by a newer version of HeroRPG. Reload the page to update, then try again." for a newer save; other failures keep today's message. Importing while a problem is pending goes through `Game.persist`, so U3 sets the old save aside. |

## 4. Tests

New `tests/test_save_safety.js`: every U rule, including each damaged shape, byte-for-byte keeping, full
slots, a storage that throws on write, the old-tab case, opening a kept save, and the real `index.html`
boot script (extracted, run in fakedom) for both kinds, New Game, import and the Status-throws path.
