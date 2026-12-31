// What every browser test uses: `test`, `expect` and the `game` fixture (docs/SPEC-BROWSER-TESTS.md).
//
// The tests press and read what a player sees. window.Game is used only to put a hero in place (hero())
// and to read content lists (data()), so the game's files can be reorganized freely.
//
// Every test also fails, without asking for it, on a script error, a file that is missing, an alert box, or
// text such as "undefined" or "NaN" that shows up anywhere on the page.
const base = require('playwright/test');
const heroes = require('./heroes.js');

const expect = base.expect;
const BAD_TEXT = '\\bundefined\\b|\\bNaN\\b|\\[object |\\bInfinity\\b';

// Runs before the game's own scripts: repeatable chance, and an eye on all text that appears.
function prepare(badText) {
  let seed = 1;
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  window.testSeed = n => { seed = n; };
  const bad = new RegExp(badText);
  const look = node => {
    if (node.nodeName === 'SCRIPT') return;
    // One piece of text at a time: "NaN" and "50 gold" side by side would read as one word.
    if (node.nodeType === 3 && bad.test(node.data)) {
      console.error('Strange text on the page: ' + node.data.slice(0, 100) + ' (in: ' + (node.parentElement ? node.parentElement.parentElement || node.parentElement : node).textContent.slice(0, 100) + ')');
    }
    node.childNodes.forEach(look);
  };
  document.addEventListener('DOMContentLoaded', () => {
    look(document.body);
    new MutationObserver(list => list.forEach(m => m.type === 'characterData' ? look(m.target) : m.addedNodes.forEach(look))).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
}

class GamePage {
  constructor(page, isPhone) {
    this.page = page;
    this.phone = isPhone;
    this.url = process.env.GAME_URL;
    this.problems = [];
    this.allowed = [];
    this.dialogs = [];      // text of every confirm window so far
    this.nextAnswers = [];  // see answerNext
    page.on('pageerror', e => this.problems.push('Script error: ' + (e.stack || e.message)));
    page.on('console', m => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) this.problems.push('Error in the console: ' + m.text());
    });
    page.on('response', r => { if (r.status() >= 400) this.problems.push(r.status() + ' for ' + r.url()); });
    page.on('requestfailed', r => {
      const why = r.failure() ? r.failure().errorText : '';
      if (why !== 'net::ERR_ABORTED') this.problems.push('Could not load ' + r.url() + ' (' + why + ')');
    });
    page.on('dialog', d => {
      this.dialogs.push(d.message());
      if (d.type() === 'alert') this.problems.push('Alert box: ' + d.message());
      const yes = this.nextAnswers.length ? this.nextAnswers.shift() : true;
      return (yes ? d.accept() : d.dismiss()).catch(() => {});
    });
  }

  // Confirm windows are answered with yes; answerNext(false) says no to the next one.
  answerNext(yes) { this.nextAnswers.push(yes); }

  // For a test that provokes a problem on purpose.
  allow(pattern) { this.allowed.push(pattern); }

  async open(file) {
    await this.page.goto(this.url + (file || ''));
    if (!file) await expect(this.page.locator('#maincontent > *').first()).toBeVisible();
  }

  async reload() {
    await this.page.reload();
    await expect(this.page.locator('#maincontent > *').first()).toBeVisible();
  }

  // Opens the game (if needed) and puts a hero in place; options in heroes.js. Shows the Status screen.
  async hero(options) {
    if (!this.page.url().startsWith(this.url)) await this.open();
    return this.page.evaluate(heroes.place, options || {});
  }

  // A look at the hero as the game has it: { level, gold, inventory, ... }.
  stats() { return this.page.evaluate(() => JSON.parse(JSON.stringify(window.Game.state.character))); }

  // A content list, such as data('areas').
  data(name) { return this.page.evaluate(n => JSON.parse(JSON.stringify(window.Game.Data[n])), name); }

  get main() { return this.page.locator('#maincontent'); }
  get toast() { return this.page.locator('#toastbar'); }
  get log() { return this.page.locator('.bscene-messages, .battle-log'); }

  button(name, within) { return (within || this.main).getByRole('button', { name, exact: typeof name === 'string' }); }

  // Status, Inventory, Techs, Eidolons, Explore, Town or Journal, through the menu the player has.
  async go(screen) {
    const nav = this.page.locator(this.phone ? '#mobiletabs' : '#navlist');
    await nav.getByText(screen, { exact: true }).click();
    await expect(nav.locator('.active')).toHaveText(screen);
  }

  // Travels with the button on the place's card on the Explore screen.
  placeCard(name) { return this.main.locator('.dest-card').filter({ has: this.page.locator('.place-name', { hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }); }
  async travel(name) {
    await this.go('Explore');
    await this.button('Explore', this.placeCard(name)).click();
    await expect(this.main.locator('.place-here .place-name')).toHaveText(name);
  }

  // Opens a place in town (Shop, Synthesis Shop, ...) from any screen: the menu, then the list of facilities.
  async place(name) {
    await this.go('Town');
    await this.main.locator('.facility-name').getByText('▸ ' + name, { exact: true }).click();
    await expect(this.openPlace).toBeVisible();
  }
  // The place that is open, in the row of places over it, and the way back to the town.
  get openPlace() { return this.main.locator('.town-tabs .active'); }
  get backToTown() { return this.main.locator('.town-tabs').getByText('◂ Town'); }

  // The next turn of a trip, without waiting for it: a fight. The trip pauses, so nothing else happens meanwhile.
  // watch: come back while the blocks still cover the screen.
  async hunt(watch) {
    await this.go('Explore');
    if (!(await this.page.evaluate(() => !!window.Game.Trip.get()))) await this.button('Set out').click();
    await this.page.evaluate(() => {
      const G = window.Game;
      const t = G.Trip.get();
      G.Trip.setPaused(false);
      t.sinceEvent = t.sinceTouch = t.sinceClue = t.sinceTrail = t.progress = 0;
      t.track = t.trail = t.marked = null;
      G.Data.roadEvents.forEach(e => { t.roadPassed[e.id] = true; });
      t.legendMet = t.placeMet = true; // no legend or new place comes between
      t.bait = 1;
      G.Trip.advance(G.Trip.turnMs(t));
      G.Trip.setPaused(true);
      if (t.waiting && t.waiting.kind === 'fight') G.UI.Trip.reply('fight');
      else G.Screens.navigate('explore');
    });
    if (!watch) await this.arrive();
  }

  // Waits for the way into a fight (js/ui/transition.js). Needed before looking whether a press began a fight.
  async arrive() { await expect(this.page.locator('#intobattle')).toHaveCount(0); }

  // The information window; close it with closeWindow().
  get window() { return this.page.locator('.infobox'); }
  async closeWindow() {
    await this.window.locator('.infobox-close').click();
    await expect(this.window).toHaveCount(0);
  }

  // The screen as a whole: every picture near it has loaded and nothing sticks out sideways.
  // (.bscene-warn is the sign for a heavy blow: hidden until one comes, not a failed picture.)
  async checkScreen(what) {
    await expect.poll(() => this.page.evaluate(() => Array.from(document.images)
      .filter(i => i.src && !i.complete && i.loading !== 'lazy').map(i => i.src)), { message: what + ': pictures still loading' }).toEqual([]);
    const found = await this.page.evaluate(() => ({
      broken: Array.from(document.images).filter(i => i.src && i.complete && !i.naturalWidth).map(i => i.src)
        .concat(Array.from(document.querySelectorAll('.bscene-off:not(.bscene-warn)')).map(n => 'hidden because it failed: ' + (n.src || n.className))),
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    expect(found.broken, what + ': broken pictures').toEqual([]);
    expect(found.wide, what + ': pixels sticking out sideways').toBeLessThanOrEqual(1);
  }

  // Fights with the Attack button until the battle ends; returns 'Victory!', 'Defeat...', ...
  async attackToTheEnd(most) {
    const result = this.page.locator('.bscene-outcome b, .arena-outcome b').first();
    for (let i = 0; i < (most || 40); i++) {
      if (await result.isVisible()) break;
      await this.button('Attack').click();
    }
    await expect(result).toBeVisible();
    return result.innerText();
  }

  // Leaves a finished battle.
  async leaveBattle() {
    await this.button('Continue').click();
    await expect(this.page.locator('.bscene')).toHaveCount(0);
  }

  finish() {
    const left = Array.from(new Set(this.problems)).filter(p => !this.allowed.some(a => a.test(p)));
    expect(left, 'problems during the test').toEqual([]);
  }
}

exports.expect = expect;
exports.test = base.test.extend({
  game: async ({ page, isMobile }, use) => {
    await page.addInitScript(prepare, BAD_TEXT);
    const game = new GamePage(page, !!isMobile);
    await use(game);
    game.finish();
  }
});
