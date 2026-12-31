# Wide windows

`[revised]`, asked by the user on 2026-12-29: use the empty space beside the page on a computer for the health panel and
a larger navigation menu. No rule, number or save change.

## Layout

From a window width of 1400 CSS pixels (a full HD screen at 125% has about 1505):

| Place | Contents |
| --- | --- |
| Left, 240 to 300 pixels | Title, Navigation, Game |
| Middle | The open screen, from the top of the window |
| Right, 240 to 300 pixels | Name, class, level, kills, the HP, Energy, XP and Ally bars, weight, gold |

- The page is at most 1660 pixels wide, so the middle never gets wider than about 1016. It was 868.
- Both sides stay in sight while the page scrolls. When a side is taller than the window it scrolls by itself.
- Text in both sides is 12 pixels instead of 10.
- Below 1400 pixels nothing changes: bars on top, the old menu, and the tablet and phone layouts. The drawn battle
  scene fills the window at every width.

It is one media query at the end of `css/theme.css`; the page's elements and their order are the same at every width.

## Menu

The tabs of Status and Journal have their own entry under their screen. They are always in the page and only shown in
the wide layout. A screen with tabs adds them with `S.menuTabs.<screen> = { list, get, set }` in its own file. Its tabs
call `S.openTab(screen, tab)`, so that the mark in the menu moves along.

Town facilities are not repeated in the menu: an open facility has a row with all of them above it.

Tests: `tests/browser/wide.spec.js`.
