// The report for the GitHub run page ($GITHUB_STEP_SUMMARY): short enough for a phone.
const fs = require('fs');
const path = require('path');

const clean = text => text.replace(/\u001b\[[0-9;]*m/g, '');

class Summary {
  onBegin(config, suite) {
    this.suite = suite;
    this.started = Date.now();
  }
  onEnd(result) {
    const file = process.env.GITHUB_STEP_SUMMARY;
    if (!file) return;
    const tests = this.suite.allTests().filter(t => t.outcome() !== 'skipped');
    const bad = tests.filter(t => t.outcome() === 'unexpected');
    const shaky = tests.filter(t => t.outcome() === 'flaky');
    const minutes = Math.max(1, Math.round((Date.now() - this.started) / 60000));
    const where = process.env.LIVE_URL ? 'the live game' : 'this version';
    const out = [];
    if (result.status === 'passed') out.push(`## ✅ All ${tests.length} browser tests passed on ${where}`);
    else if (bad.length) out.push(`## ❌ ${bad.length} of ${tests.length} browser tests failed on ${where}`);
    else out.push(`## ❌ The browser tests could not finish on ${where}`);
    out.push('', `Took about ${minutes} minute${minutes === 1 ? '' : 's'}.`);
    // Playwright's title path: '', project, file, groups, test.
    const name = t => t.titlePath().slice(3).join(' › ') + (t.titlePath()[1] === 'phone' ? ' (phone)' : '');
    bad.forEach(t => {
      const last = t.results[t.results.length - 1];
      const message = clean((last.errors || []).map(e => e.message || String(e.value)).join('\n\n')).slice(0, 1500);
      out.push('', `**${name(t)}**`, '', '```', message, '```');
    });
    if (shaky.length) out.push('', '**Passed only on the second try:**', '', ...shaky.map(t => '- ' + name(t)));
    // test.fail(): the game is known to be wrong here.
    const known = tests.filter(t => t.expectedStatus === 'failed' && t.outcome() === 'expected');
    if (known.length) out.push('', '**Known bugs, not fixed yet:**', '', ...known.map(t => '- Not true yet: ' + name(t)));
    const files = {};
    tests.forEach(t => {
      const f = path.basename(t.location.file).replace('.spec.js', '');
      files[f] = files[f] || { good: 0, all: 0 };
      files[f].all++;
      if (t.outcome() !== 'unexpected') files[f].good++;
    });
    out.push('', '| Part of the game | Passed |', '| --- | --- |',
      ...Object.keys(files).sort().map(f => `| ${f.replace(/-/g, ' ')} | ${files[f].good} of ${files[f].all} |`), '');
    fs.appendFileSync(file, out.join('\n') + '\n');
  }
}

module.exports = Summary;
