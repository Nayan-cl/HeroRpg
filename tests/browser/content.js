// The game's content lists for Node, so that tests can be declared per town, quest and so on.
// Reads the data scripts that index.html loads, in the same order.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const sandbox = {};
sandbox.window = sandbox;
vm.createContext(sandbox);
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const found of html.matchAll(/<script src="(js\/(?:balance|data\/)[^"?]*)/g)) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, found[1]), 'utf8'), sandbox, { filename: found[1] });
}

module.exports = sandbox.Game.Data;
