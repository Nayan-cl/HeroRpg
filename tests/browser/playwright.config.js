// Settings of the browser tests (docs/SPEC-BROWSER-TESTS.md). Start them with `node tests/browser/run.js`.
const live = !!process.env.LIVE_URL;

module.exports = {
  testDir: __dirname,
  outputDir: process.env.BROWSER_TEST_OUTPUT || require('path').join(__dirname, 'results'),
  globalSetup: require.resolve('./setup.js'),
  fullyParallel: true,
  workers: process.env.CI ? 4 : 3,
  // A test that only passes the second time is broken, so a retry would hide it. The live site is reached
  // over the internet, where one lost connection says nothing about the game.
  retries: live ? 1 : 0,
  forbidOnly: !!process.env.CI,
  timeout: 90000,
  expect: { timeout: live ? 15000 : 7000 },
  reporter: [['list'], [require.resolve('./summary.js')]],
  use: {
    // Pictures of a failure go with the report. Traces cost too much for every test.
    screenshot: 'only-on-failure',
    trace: 'off',
    // No walks or attack animations to wait for; motion.spec.js plays with them on.
    contextOptions: { reducedMotion: 'reduce' },
    // offline.spec.js allows the service worker.
    serviceWorkers: 'block',
    actionTimeout: 10000
  },
  projects: [
    { name: 'laptop', use: { viewport: { width: 1366, height: 768 } } },
    // Only what differs on a phone: tests tagged @phone.
    { name: 'phone', grep: /@phone/, use: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } }
  ]
};
