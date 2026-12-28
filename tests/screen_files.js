// The screen scripts in index.html's order, relative to js/, for the suites that load them.
var fs = require('fs');
var path = require('path');

var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

module.exports = (html.match(/src="js\/ui\/screen(s|-[\w-]+)\.js/g) || []).map(function (tag) {
  return tag.slice('src="js/'.length);
});
