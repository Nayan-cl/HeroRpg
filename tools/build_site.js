// Builds the published version of the game (docs/SPEC-LOAD-SPEED.md): the repository's files with
// comments and spacing removed, one script per page, content hashes as ?v= and a service worker
// (tools/sw.template.js). The repository itself needs no build step; only
// .github/workflows/pages.yml publishes this output.
//
//   node tools/build_site.js <out-dir>           collect and compact
//   node tools/build_site.js <out-dir> --check   and run the test suites on the compacted scripts
//
// Names and code structure stay as written, so an error message in the browser still names the
// real function. A new root-level page must be added to PAGES and to tools/deploy.sh.
const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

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
function hash(data, length) {
  return crypto.createHash('sha256').update(data).digest('hex').slice(0, length);
}
function out(name) { return path.join(OUT, name); }
function compact(dir, files) {
  execFileSync('npx', ['--yes', ESBUILD].concat(
    files,
    ['--minify-whitespace', '--legal-comments=none', '--charset=utf8', '--outdir=.', '--outbase=.', '--allow-overwrite', '--log-level=warning']
  ), { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' });
}
// The game only shows the newest Version Log entry (footer).
function newestEntryOnly() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(out('js/data/changelog.js'), 'utf8'), sandbox);
  return 'var Game=window.Game||{};Game.Data=Game.Data||{};Game.Data.changelog=' +
    JSON.stringify(sandbox.window.Game.Data.changelog.slice(0, 1)) + ';window.Game=Game;\n';
}

// A page as a list of texts and scripts; HTML comments are dropped.
function parts(html) {
  const list = [];
  let end = 0;
  const text = upTo => { if (upTo > end) list.push({ text: html.slice(end, upTo) }); };
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    text(m.index);
    end = m.index + m[0].length;
    if (m[1] === undefined) continue;
    const src = /\bsrc="([^"?]+)[^"]*"/.exec(m[1]);
    list.push(src ? { src: src[1] } : { inline: m[2] });
  }
  text(html.length);
  return list;
}

// The external scripts of a page become one file. Anything between two of them could change the
// order, so that stops the build.
function combine(page, list) {
  const first = list.findIndex(p => p.src);
  const last = list.length - 1 - list.slice().reverse().findIndex(p => p.src);
  if (first < 0) return list;
  const between = list.slice(first, last + 1);
  const odd = between.find(p => !p.src && !(p.text !== undefined && !p.text.trim()));
  if (odd) throw new Error(page + ': only space and comments may stand between two scripts, found: ' + (odd.text || odd.inline).trim().slice(0, 80));
  const name = 'js/page-' + page.replace('.html', '.js');
  fs.writeFileSync(out(name), between.filter(p => p.src).map(p =>
    page === 'index.html' && p.src === 'js/data/changelog.js' ? newestEntryOnly() : fs.readFileSync(out(p.src), 'utf8')
  ).join('\n;\n'));
  return list.slice(0, first).concat({ src: name }, list.slice(last + 1));
}

fs.mkdirSync(OUT, { recursive: true });
PAGES.concat(DIRS).forEach(name => fs.cpSync(path.join(ROOT, name), path.join(OUT, name), { recursive: true }));

const code = filesIn(path.join(OUT, 'js')).concat(filesIn(path.join(OUT, 'css'))).filter(f => /\.(js|css)$/.test(f));
const before = kb(code);
compact(OUT, code.map(f => path.relative(OUT, f)));
console.log('scripts and styles: ' + before + ' -> ' + kb(code));

const pages = PAGES.map(name => ({ name, list: combine(name, parts(fs.readFileSync(out(name), 'utf8'))) }));
const game = pages.find(p => p.name === 'index.html').list;
game.splice(-1, 0, { inline:
  "window.addEventListener('load', function () { if (navigator.serviceWorker) " +
  "navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {}); });" });

// Inline scripts and the worker's template are compacted in a folder of their own.
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'herorpg-inline-'));
let template;
try {
  const inline = pages.flatMap(p => p.list.filter(part => part.inline !== undefined));
  inline.forEach((part, i) => fs.writeFileSync(path.join(work, 'inline-' + i + '.js'), part.inline));
  fs.copyFileSync(path.join(ROOT, 'tools', 'sw.template.js'), path.join(work, 'sw.js'));
  compact(work, inline.map((part, i) => 'inline-' + i + '.js').concat('sw.js'));
  inline.forEach((part, i) => { part.inline = fs.readFileSync(path.join(work, 'inline-' + i + '.js'), 'utf8').trim(); });
  template = fs.readFileSync(path.join(work, 'sw.js'), 'utf8');
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

const versioned = new Map(); // file -> its address with the content hash
function address(file) {
  if (!versioned.has(file)) versioned.set(file, file + '?v=' + hash(fs.readFileSync(out(file)), 10));
  return versioned.get(file);
}
pages.forEach(p => {
  const html = p.list.map(part => {
    if (part.src) return '<script src="' + address(part.src) + '"></script>';
    if (part.inline !== undefined) return '<script>' + part.inline + '</script>';
    return part.text
      .replace(/(href=")([^"?]+\.css)\?v=[^"]*"/g, (all, attr, file) => attr + address(file) + '"')
      .replace('<meta charset="UTF-8">', tag => tag + '\n<meta name="build" content="__BUILD__">');
  }).join('');
  if (!html.includes('__BUILD__')) throw new Error(p.name + ': no <meta charset="UTF-8"> to put the build number after');
  fs.writeFileSync(out(p.name), html);
});

// The build number covers everything that is published, so it is filled in last.
const published = filesIn(OUT).map(f => path.relative(OUT, f).split(path.sep).join('/')).sort();
const total = crypto.createHash('sha256').update(template);
const pictures = {};
published.forEach(name => {
  const data = fs.readFileSync(out(name));
  total.update(name + '\0' + data.length + '\0').update(data);
  if (/^assets\/.*\.(png|webp)$/.test(name)) pictures[name] = hash(data, 8);
});
const build = total.digest('hex').slice(0, 10);
PAGES.forEach(name => {
  fs.writeFileSync(out(name), fs.readFileSync(out(name), 'utf8').replace('__BUILD__', () => build));
});
const core = ['index.html', address('js/page-index.js'), address('css/theme.css')];
fs.writeFileSync(out('sw.js'), template
  .replace('__BUILD__', () => build)
  .replace('__PICTURES__', () => JSON.stringify(pictures))
  .replace('__CORE__', () => JSON.stringify(core))
  .replace('__VERSIONED__', () => JSON.stringify([...versioned.values()])));
new vm.Script(fs.readFileSync(out('sw.js'), 'utf8'), { filename: 'sw.js' });
console.log('build ' + build + ': ' + Object.keys(pictures).length + ' pictures listed in sw.js');

if (check) {
  // The suites load the game from the folder above them, so they run on a copy that holds the
  // compacted scripts.
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'herorpg-site-'));
  try {
    fs.readdirSync(ROOT).filter(name => name !== '.git' && path.join(ROOT, name) !== OUT)
      .forEach(name => fs.cpSync(path.join(ROOT, name), path.join(copy, name), { recursive: true }));
    DIRS.forEach(name => fs.cpSync(path.join(OUT, name), path.join(copy, name), { recursive: true }));
    // test_offline.js then checks the worker as it is compacted for publishing.
    fs.writeFileSync(path.join(copy, 'tools', 'sw.template.js'), template);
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
