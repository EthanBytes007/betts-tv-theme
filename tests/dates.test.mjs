// Run with: node tests/dates.test.mjs
// Checks which season shows on every day of a few years, with early and late Easters.
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const { seasons } = JSON.parse(readFileSync(new URL('seasons.json', root)));
const window = { BettsTV: { base: 'test/', parts: ['core/intro.js', 'core/drift.js'] } };
const stub = { addEventListener() {}, querySelector: () => null };
class XMLHttpRequest { open() {} send() {} }
new Function('window', 'document', 'location', 'localStorage', 'XMLHttpRequest', readFileSync(new URL('core/seasons.js', root), 'utf8'))(
    window, stub, { search: '', hash: '' }, { getItem: () => null }, XMLHttpRequest);

// Checked against a calendar
const easter = { 2027: [3, 28], 2028: [4, 16], 2030: [4, 21], 2035: [3, 25], 2038: [4, 25] };
const thanksgiving = { 2027: 25, 2028: 23, 2030: 28, 2035: 22, 2038: 25 };
const daysTo = (year, m, d, [month, day]) => (Date.UTC(year, m - 1, d) - Date.UTC(year, month - 1, day)) / 864e5;

const expected = (year, m, d) => {
    if ((m === 12 && d >= 30) || (m === 1 && d <= 4)) return 'newyear';
    if (m === 12) return 'christmas';
    if (m === 2 && d >= 7 && d <= 14) return 'valentines';
    if (m === 3 && d >= 14 && d <= 17) return 'stpatricks';
    const e = daysTo(year, m, d, easter[year]);
    if (e >= -7 && e <= 0) return 'easter';
    if ((m === 6 && d >= 28) || (m === 7 && d <= 5)) return 'july4';
    if (m === 10) return 'halloween';
    const t = daysTo(year, m, d, [11, thanksgiving[year]]);
    if (t >= -3 && t <= 2) return 'thanksgiving';
    return null; // add each new season here
};

let wrong = 0;
let days = 0;
for (const year of [2027, 2028, 2030, 2035, 2038]) {
    for (const day = new Date(year, 0, 1, 12); day.getFullYear() === year; day.setDate(day.getDate() + 1)) {
        days++;
        const got = window.BettsTV.pick(day, seasons)?.id ?? null;
        const want = expected(year, day.getMonth() + 1, day.getDate());
        if (got !== want) { wrong++; console.log(`${day.toDateString()}: got ${got}, expected ${want}`); }
    }
}
console.log(`${days} days checked, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
