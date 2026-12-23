// Run with: node tests/dates.test.mjs
// Checks which season shows on every day of an ordinary year and a leap year.
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const { seasons } = JSON.parse(readFileSync(new URL('seasons.json', root)));
const window = { BettsTV: { base: 'test/' } };
const stub = { addEventListener() {}, querySelector: () => null };
class XMLHttpRequest { open() {} send() {} }
new Function('window', 'document', 'location', 'localStorage', 'XMLHttpRequest', readFileSync(new URL('core/seasons.js', root), 'utf8'))(
    window, stub, { search: '', hash: '' }, { getItem: () => null }, XMLHttpRequest);

const expected = (m, d) => {
    if ((m === 12 && d === 31) || (m === 1 && d === 1)) return 'newyear';
    if (m === 12) return 'christmas';
    return null; // add each new season here
};

let wrong = 0;
let days = 0;
for (const year of [2027, 2028]) {
    for (const day = new Date(year, 0, 1, 12); day.getFullYear() === year; day.setDate(day.getDate() + 1)) {
        days++;
        const got = window.BettsTV.pick(day, seasons)?.id ?? null;
        const want = expected(day.getMonth() + 1, day.getDate());
        if (got !== want) { wrong++; console.log(`${day.toDateString()}: got ${got}, expected ${want}`); }
    }
}
console.log(`${days} days checked, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
