// Runs once before all tests: builds the version that players get and serves it. With LIVE_URL set, it
// waits until the published game is there instead.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const server = require('./server.js');

const ROOT = path.resolve(__dirname, '..', '..');
const LIVE_WAIT_MS = 6 * 60 * 1000; // GitHub Pages can hand out the old page for some minutes

async function liveBuild(url) {
  const answer = await fetch(url + '?check=' + Date.now(), { cache: 'no-store' });
  const found = /<meta name="build" content="([^"]+)"/.exec(await answer.text());
  return answer.ok && found ? found[1] : null;
}

module.exports = async () => {
  const live = process.env.LIVE_URL;
  if (live) {
    // EXPECT_BUILD: the build number that was just published.
    const wanted = process.env.EXPECT_BUILD;
    const until = Date.now() + LIVE_WAIT_MS;
    let build = null;
    for (;;) {
      build = await liveBuild(live).catch(() => null);
      if (build && (!wanted || build === wanted)) break;
      if (Date.now() > until) throw new Error(live + ' shows build ' + build + (wanted ? ' and not the published ' + wanted : ''));
      await new Promise(done => setTimeout(done, 10000));
    }
    console.log('Testing the live game, build ' + build + ': ' + live);
    process.env.GAME_URL = live;
    return undefined;
  }
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'herorpg-browser-'));
  const site = path.join(work, 'site');
  execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build_site.js'), site], { stdio: 'inherit' });
  const running = await server.start(site);
  process.env.GAME_URL = running.url;
  process.env.GAME_SITE = site;
  return async () => {
    await running.close();
    fs.rmSync(work, { recursive: true, force: true });
  };
};
