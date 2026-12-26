// Builds theme/betts-tv.css from theme/src, with the artwork tucked inside so
// the finished file loads nothing else. Run: node theme/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`src/${name}`, import.meta.url), 'utf8');
const inline = (svg) => 'data:image/svg+xml,' + svg.trim().replace(/"/g, "'")
    .replace(/[%#<>{}]/g, (c) => encodeURIComponent(c));

const css = read('betts-tv.css').replace(/@@([\w.-]+)@@/g, (_, name) => inline(read(name)));
writeFileSync(new URL('betts-tv.css', import.meta.url), css);
console.log(`theme/betts-tv.css: ${Math.round(css.length / 1024)} KB`);
