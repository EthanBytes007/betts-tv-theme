// Run with: node tests/labels.test.mjs
// Checks the banner labels against the examples the TV app is tested with too.
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const window = {};
new Function('window', read('core/labels.js'))(window);
const settings = JSON.parse(read('settings.json'));

let wrong = 0;
const examples = JSON.parse(read('tests/labels.json'));
for (const example of examples) {
    const got = window.BettsLabel(example, settings);
    if (got !== example.label) { wrong++; console.log(`${example.library} (${example.type}): got "${got}", expected "${example.label}"`); }
}
console.log(`${examples.length} labels checked, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
