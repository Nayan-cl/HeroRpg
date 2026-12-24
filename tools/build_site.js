// Builds the published version of the game: the same files as the repository, with comments and
// spacing removed from every script and style (docs/SPEC-LOAD-SPEED.md). The repository itself
// needs no build step; only .github/workflows/pages.yml publishes this output.
//
//   node tools/build_site.js <out-dir>           collect and compact
//   node tools/build_site.js <out-dir> --check   and run the test suites on the compacted scripts
//
// Names and code structure stay as written, so an error message in the browser still names the
// real function. A new root-level page must be added to PAGES and to tools/deploy.sh.
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ESBUILD = 'esbuild@0.28.2'; // fixed version: a publish never picks up a new release by itself
const PAGES = ['index.html', 'changelog.html', 'wiki.html'];
const DIRS = ['js', 'css', 'assets'];
// These two read comments or exact source lines, which compacting removes on purpose.
const SOURCE_TEXT_SUITES = ['test_battle_scene.js', 'test_reload.js'];

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const check = args.includes('--check');
const outArg = args.find(a => !a.startsWith('--'));
if (!outArg) throw new Error('usage: node tools/build_site.js <out-dir> [--check]');
const OUT = path.resolve(outArg);
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) throw new Error(OUT + ' already exists and is not empty');

function filesIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? filesIn(p) : [p];
  });
}
function kb(files) {
  return Math.round(files.reduce((sum, f) => sum + fs.statSync(f).size, 0) / 1024) + ' KB';
}

fs.mkdirSync(OUT, { recursive: true });
PAGES.concat(DIRS).forEach(name => fs.cpSync(path.join(ROOT, name), path.join(OUT, name), { recursive: true }));

const code = filesIn(path.join(OUT, 'js')).concat(filesIn(path.join(OUT, 'css'))).filter(f => /\.(js|css)$/.test(f));
const before = kb(code);
execFileSync('npx', ['--yes', ESBUILD].concat(
  code.map(f => path.relative(OUT, f)),
  ['--minify-whitespace', '--legal-comments=none', '--charset=utf8', '--outdir=.', '--outbase=.', '--allow-overwrite', '--log-level=warning']
), { cwd: OUT, stdio: 'inherit', shell: process.platform === 'win32' });
console.log('scripts and styles: ' + before + ' -> ' + kb(code));

if (check) {
  // The suites load the game from the folder above them, so they run on a copy that holds the
  // compacted scripts.
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'herorpg-site-'));
  try {
    fs.readdirSync(ROOT).filter(name => name !== '.git' && path.join(ROOT, name) !== OUT)
      .forEach(name => fs.cpSync(path.join(ROOT, name), path.join(copy, name), { recursive: true }));
    DIRS.forEach(name => fs.cpSync(path.join(OUT, name), path.join(copy, name), { recursive: true }));
    const suites = fs.readdirSync(path.join(copy, 'tests'))
      .filter(f => /^test_.*\.js$/.test(f) && !SOURCE_TEXT_SUITES.includes(f));
    const failed = suites.filter(f => {
      const run = spawnSync(process.execPath, [path.join(copy, 'tests', f)], { encoding: 'utf8', maxBuffer: 1 << 28 });
      if (run.status !== 0) console.error('FAILED on compacted scripts: ' + f + '\n' + (run.stdout + run.stderr).slice(-3000));
      return run.status !== 0;
    });
    if (failed.length) process.exit(1);
    console.log(suites.length + ' suites passed on the compacted scripts');
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
  }
}
