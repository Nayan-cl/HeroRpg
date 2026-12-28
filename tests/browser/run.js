// Plays the game in a real browser and reports what is broken (docs/SPEC-BROWSER-TESTS.md).
//
//   node tests/browser/run.js                   test this checkout, built as it is published
//   node tests/browser/run.js --live            the short check of the published game
//   node tests/browser/run.js battles -g Mage   other arguments go to Playwright: files, -g, --project
//
// Needs Playwright 1.63 with Chromium: npm install --no-save playwright@1.63.0 && npx playwright install chromium
const { spawnSync } = require('child_process');
const path = require('path');

const LIVE = 'https://nayan-cl.github.io/HeroRpg/';
const args = process.argv.slice(2);
const env = Object.assign({}, process.env);
const live = args.indexOf('--live');
if (live !== -1) {
  args.splice(live, 1);
  env.LIVE_URL = env.LIVE_URL || LIVE;
}
if (env.LIVE_URL) args.push('--grep', '@live');

let cli;
try {
  cli = path.join(path.dirname(require.resolve('playwright/package.json')), 'cli.js');
} catch (e) {
  console.error('Playwright is missing. Install it with:\n  npm install --no-save playwright@1.63.0 && npx playwright install chromium');
  process.exit(1);
}
const run = spawnSync(process.execPath, [cli, 'test', '--config', path.join(__dirname, 'playwright.config.js'), ...args], { stdio: 'inherit', env });
process.exit(run.status === null ? 1 : run.status);
