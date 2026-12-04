// Writes src/lib/licenses.json: name, version and license of every package the app ships (package.json "dependencies").
// Run `npm run licenses` after adding or updating a package.
// shortcut: direct dependencies only, not the packages they pull in; use a full scanner before a store release if needed.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const deps = Object.keys(require(path.join(root, 'package.json')).dependencies).sort();
const list = deps.map((name) => {
  const pkg = require(path.join(root, 'node_modules', name, 'package.json'));
  const license = typeof pkg.license === 'string' ? pkg.license : (pkg.license?.type ?? 'See package');
  return { name, version: pkg.version, license };
});
fs.writeFileSync(path.join(root, 'src/lib/licenses.json'), JSON.stringify(list, null, 2) + '\n');
console.log(`Wrote ${list.length} packages`);
