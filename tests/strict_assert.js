// Node's console.assert only prints a failure; the process still exits 0, so a suite built on it
// can never fail a run. Requiring this file keeps the printed message and also makes the suite
// exit non-zero, which is what the pre-commit loop and the GitHub workflow look at.

var originalAssert = console.assert;
var failures = 0;

console.assert = function (condition) {
  if (!condition) { failures++; }
  return originalAssert.apply(console, arguments);
};

process.on('exit', function (code) {
  if (failures > 0) {
    console.log(failures + ' console.assert CHECK(S) FAILED (see the messages above)');
    if (!code) { process.exitCode = 1; }
  }
});
