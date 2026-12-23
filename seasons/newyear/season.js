// New Year's: a city over the water, a live countdown and a ball that really drops.
//
// Add ?season=newyear&moment=midnight to the address to start 20 seconds before midnight.
window.BettsTV.season('newyear', function (app) {
    'use strict';

    // false keeps New Year's on the sign-in page: no countdown in the top bar,
    // no banner slide and no fireworks at midnight for people who are browsing
    var IN_APP = true;

    function dice(seed) { // the same picture every time
        return function (a, b) {
            seed = (seed + 0x6D2B79F5) | 0;
            var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
        };
    }

    // ---------- The clock ----------

    var MOMENT = /[?&]moment=midnight/.test(location.search);
    var shift = 0;
    if (MOMENT) { // pretend it is 20 seconds before midnight
        var eve = new Date();
        shift = new Date(eve.getFullYear() + 1, 0, 1).getTime() - 20000 - eve.getTime();
    }

    function secondsLeft() {
        var now = new Date(Date.now() + shift);
        if (now.getMonth() === 0 && now.getDate() === 1) return -(now - new Date(now.getFullYear(), 0, 1)) / 1000 - 0.001;
        return (new Date(now.getFullYear() + 1, 0, 1) - now) / 1000;
    }

    function newestYear() {
        var now = new Date(Date.now() + shift);
        return now.getMonth() === 0 && now.getDate() === 1 ? now.getFullYear() : now.getFullYear() + 1;
    }

    function two(n) { return (n < 10 ? '0' : '') + n; }

    function clockText(short) {
        var left = secondsLeft();
        if (left < 0) return short ? 'Happy ' + newestYear() : 'Welcome to ' + newestYear();
        left = Math.ceil(left);
        var d = Math.floor(left / 86400), h = Math.floor(left / 3600) % 24, m = Math.floor(left / 60) % 60, sec = left % 60;
        if (short) return (d ? d + 'd ' + h + 'h' : h ? h + 'h ' + two(m) + 'm' : m + ':' + two(sec)) + ' to ' + newestYear();
        return (d ? d + 'd ' : '') + (d || h ? h + 'h ' : '') + two(m) + 'm ' + two(sec) + 's';
    }

    function fill(selector, text) {
        Array.prototype.forEach.call(document.querySelectorAll(selector), function (node) {
            if (node.textContent !== text) node.textContent = text;
        });
    }

    function countdown() {
        fill('.betts-count', clockText(false));
        fill('.betts-count-label', secondsLeft() < 0 ? '' : 'until ' + newestYear());
        fill('.betts-chip', clockText(true));
    }

    // ---------- The scene ----------

    function newYearScene(host, kit) {
        var TV = document.documentElement.classList.contains('layout-tv');
        var STILL = kit.still;
        var r = kit.dice(2027);
        var W, H, U, line, scale; // size in pixels, one design unit, the waterline, canvas scale
        var sky = layer('sky'), city = layer('city'), water = layer('water'), front = layer('front');
        var rockets = [], sparks = [], lamps = [], flash = 0, lastFlash = 0, nextShell = 0.6, tower = {}, shown = '', flashAt = null;
        var GOLD = '#ffd77a', COLORS = ['#ffd77a', '#fff3cf', '#ff7aa8', '#8fb8ff', '#b98cff', '#7ff0d8', '#ff9d5c'];
        var clock = 0, before = 0, frame = 0, finale = 0, wrote = 0, alive = true, level = 0, slow = 0, seen = 0;

        function layer(name) {
            var c = document.createElement('canvas');
            c.className = 'betts-' + name;
            host.appendChild(c);
            return c.getContext('2d');
        }

        function rnd(a, b) { return a + Math.random() * (b - a); }

        // ---------- The city, drawn once ----------

        function size() {
            W = host.clientWidth || window.innerWidth;
            H = host.clientHeight || window.innerHeight;
            U = Math.max(W / 1600, H / 1100, 0.52);
            line = Math.round(H * (kit.banner ? 0.74 : W < H ? 0.86 : 0.815));
            scale = Math.min(window.devicePixelRatio || 1, TV ? 1 : 1.5);
            if (TV) scale = Math.min(1, 1280 / W);
            if (level > 1) scale = Math.min(scale, 960 / Math.max(W, 960));
            [sky, city, water, front].forEach(function (c) {
                var top = c === water ? line : 0;
                c.canvas.width = Math.round(W * scale);
                c.canvas.height = Math.round((H - top) * scale);
                c.canvas.style.top = top + 'px';
                c.canvas.style.height = (H - top) + 'px';
                c.setTransform(scale, 0, 0, scale, 0, 0);
            });
            r = kit.dice(2027);
            drawCity();
            drawFront();
        }

        // Low in the middle and tall at the sides, so the skyline frames the sign-in box
        function reach(x) { return 0.11 + 0.3 * Math.pow(Math.abs(2 * x / W - 1), 1.25); }

        function block(c, x, w, h, fill, lit, kind) {
            var y = line - h, step;
            c.fillStyle = fill;
            c.beginPath();
            if (kind === 0) c.rect(x, y, w, h + 1);
            if (kind === 1) { // stepped, deco
                for (step = 0; step < 4; step++) c.rect(x + w * 0.13 * step, y - h * 0.055 * step, w - w * 0.26 * step, h + h * 0.055 * step + 1);
                c.rect(x + w / 2 - U, y - h * 0.32, 2 * U, h * 0.2);
            }
            if (kind === 2) { c.moveTo(x, line + 1); c.lineTo(x, y); c.lineTo(x + w, y - w * 0.42); c.lineTo(x + w, line + 1); } // slanted
            if (kind === 3) { c.rect(x, y, w, h + 1); c.moveTo(x, y); c.lineTo(x + w / 2, y - w * 0.75); c.lineTo(x + w, y); c.rect(x + w / 2 - 0.8 * U, y - w * 1.25, 1.6 * U, w * 0.6); }
            if (kind === 4) { c.rect(x, y, w, h + 1); c.rect(x + w * 0.2, y - 12 * U, 2 * U, 12 * U); c.rect(x + w * 0.2 + 13 * U, y - 12 * U, 2 * U, 12 * U); c.rect(x + w * 0.2 - 2 * U, y - 27 * U, 19 * U, 16 * U); }
            c.fill();
            if (!lit) return;
            var gx = 8.5 * U, gy = 11 * U, cols = Math.floor((w - 8 * U) / gx), pad = (w - cols * gx) / 2 + 2 * U;
            for (var i = 0; i < cols; i++) {
                for (var j = 0; y + 11 * U + j * gy < line - 7 * U; j++) {
                    if (r(0, 1) > lit) continue;
                    var px = x + pad + i * gx, py = y + 11 * U + j * gy;
                    c.fillStyle = r(0, 1) < 0.8 ? 'rgba(255,' + Math.round(r(196, 226)) + ',' + Math.round(r(120, 168)) + ',' + r(0.35, 0.95).toFixed(2) + ')' : 'rgba(176,206,255,' + r(0.3, 0.75).toFixed(2) + ')';
                    c.fillRect(px, py, 4 * U, 5.6 * U);
                    if (r(0, 1) < 0.035) lamps.push({ x: px, y: py, on: r(0, 6), rate: r(0.12, 0.4), fill: fillAt(px) });
                }
            }
        }

        function fillAt() { return '#0c0b20'; }

        function row(c, fill, lit, wide, tall, clear) {
            for (var x = -20 * U; x < W + 20 * U;) {
                var w = r(wide[0], wide[1]) * U;
                var h = H * reach(x + w / 2) * r(tall[0], tall[1]);
                if (!clear || x + w < tower.x - 62 * U || x > tower.x + 62 * U) block(c, x, w, h, fill, lit, Math.floor(r(0, 4.99)));
                x += w + r(-6, 5) * U;
            }
        }

        function drawCity() {
            var c = city, i;
            lamps = [];
            c.clearRect(0, 0, W, H);
            tower.x = W * (W < H ? 0.84 : 0.815);
            tower.roof = line - H * (kit.banner ? 0.27 : W < H ? 0.34 : 0.43);
            tower.top = tower.roof - 118 * U;
            tower.low = tower.roof - 26 * U;
            // haze where the city meets the sky
            var glow = c.createLinearGradient(0, line - H * 0.42, 0, line);
            glow.addColorStop(0, 'rgba(255,170,110,0)');
            glow.addColorStop(1, 'rgba(255,170,110,.26)');
            c.fillStyle = glow;
            c.fillRect(0, line - H * 0.42, W, H * 0.42);
            row(c, '#2b2450', 0, [40, 90], [0.95, 1.3]);
            row(c, '#1a1738', 0.2, [46, 96], [0.72, 1.05]);
            // the ball tower
            var w = 92 * U, h = line - tower.roof;
            c.fillStyle = '#12102a';
            for (i = 0; i < 4; i++) c.fillRect(tower.x - w / 2 + w * 0.115 * i, tower.roof + h * [0.34, 0.17, 0.07, 0][i], w - w * 0.23 * i, h);
            for (i = -3; i <= 3; i++) { // gold ribs
                c.fillStyle = 'rgba(255,205,120,' + (0.5 - Math.abs(i) * 0.09) + ')';
                c.fillRect(tower.x + i * 11.5 * U - 0.8 * U, tower.roof + h * [0, 0.07, 0.17, 0.34][Math.abs(i)] + 5 * U, 1.6 * U, h);
            }
            for (var y = tower.roof + h * 0.4; y < line - 8 * U; y += 11 * U) {
                for (i = 0; i < 9; i++) {
                    if (r(0, 1) < 0.5) { c.fillStyle = 'rgba(255,218,150,' + r(0.4, 0.95).toFixed(2) + ')'; c.fillRect(tower.x - w / 2 + 6 * U + i * 9.5 * U, y, 4 * U, 5.6 * U); }
                }
            }
            c.fillStyle = '#e8c27a';
            c.fillRect(tower.x - 1.4 * U, tower.top - 8 * U, 2.8 * U, tower.roof - tower.top + 8 * U);
            c.fillRect(tower.x - 13 * U, tower.roof - 5 * U, 26 * U, 5 * U);
            row(c, '#0c0b20', 0.4, [52, 112], [0.4, 0.74], true);

            // water: the city upside down, broken up by ripples
            c.fillStyle = '#080a1c';
            c.fillRect(0, line, W, H - line);
            var deep = H - line, src = city.canvas, strip = Math.max(2, 3 * U);
            for (var d = 0; d < deep; d += strip) {
                var from = line - d * 1.7 - strip * 2;
                if (from < 0) break;
                c.globalAlpha = 0.62 * (1 - d / deep * 0.75);
                c.drawImage(src, 0, from * scale, W * scale, strip * scale, Math.sin(d * 0.55) * (1 + d * 0.028) * U, line + d, W, strip + 0.6);
            }
            c.globalAlpha = 1;
            var tint = c.createLinearGradient(0, line, 0, H);
            tint.addColorStop(0, 'rgba(255,176,110,.2)');
            tint.addColorStop(0.12, 'rgba(24,20,58,.22)');
            tint.addColorStop(1, 'rgba(6,6,18,.82)');
            c.fillStyle = tint;
            c.fillRect(0, line, W, deep);
            c.fillStyle = 'rgba(255,214,150,.5)';
            c.fillRect(0, line - 0.7 * U, W, 1.4 * U);
        }

        // People watching from the promenade, kept to the corners
        function drawFront() {
            var c = front, s = Math.min(U * 1.25, W / 700);
            c.clearRect(0, 0, W, H);
            if (kit.banner) return;
            c.fillStyle = '#04040d';
            c.fillRect(0, H - 13 * s, W, 13 * s);
            c.fillRect(0, H - 45 * s, W, 3.4 * s);
            c.fillRect(0, H - 31 * s, W, 1.6 * s);
            for (var x = 10 * s; x < W; x += 30 * s) c.fillRect(x, H - 45 * s, 2 * s, 34 * s);
            function person(px, tall, o) {
                var y = H - tall * s, k = s * (o.small || 1);
                px *= s;
                if (o.right) px = W - px;
                c.fillStyle = '#04040d';
                c.strokeStyle = '#04040d';
                c.lineCap = 'round';
                c.beginPath();
                c.arc(px, y, 9.5 * k, 0, 7);
                c.fill();
                c.beginPath();
                c.moveTo(px - 5 * k, y + 7 * k);
                c.quadraticCurveTo(px - 19 * k, y + 14 * k, px - 20 * k, y + 32 * k);
                c.lineTo(px - 17 * k, H);
                c.lineTo(px + 17 * k, H);
                c.lineTo(px + 20 * k, y + 32 * k);
                c.quadraticCurveTo(px + 19 * k, y + 14 * k, px + 5 * k, y + 7 * k);
                c.fill();
                if (o.hair) { c.beginPath(); c.ellipse(px, y + 5 * k, 11.5 * k, 15 * k, 0, 0, 7); c.fill(); }
                if (o.hat) {
                    c.fillStyle = o.hat;
                    c.beginPath(); c.moveTo(px - 7 * k, y - 7 * k); c.lineTo(px + 2 * k, y - 27 * k); c.lineTo(px + 8 * k, y - 6 * k); c.fill();
                    c.fillStyle = '#ffe9b0';
                    c.beginPath(); c.arc(px + 2 * k, y - 27 * k, 2.6 * k, 0, 7); c.fill();
                }
                if (o.arm) { // raised glass
                    var a = o.arm;
                    c.strokeStyle = '#04040d';
                    c.lineWidth = 7 * k;
                    c.beginPath(); c.moveTo(px + a * 15 * k, y + 20 * k); c.lineTo(px + a * 27 * k, y + 6 * k); c.lineTo(px + a * 25 * k, y - 13 * k); c.stroke();
                    c.fillStyle = 'rgba(255,215,122,.9)';
                    c.beginPath(); c.moveTo(px + a * 25 * k - 3.6 * k, y - 34 * k); c.lineTo(px + a * 25 * k + 3.6 * k, y - 34 * k); c.lineTo(px + a * 25 * k + 1.6 * k, y - 21 * k); c.lineTo(px + a * 25 * k - 1.6 * k, y - 21 * k); c.fill();
                    c.fillRect(px + a * 25 * k - 0.6 * k, y - 21 * k, 1.2 * k, 8 * k);
                }
            }
            person(46, 92, { hat: '#8b2f57' });
            person(84, 80, { hair: 1, arm: 1 });
            if (W > 700) {
                person(148, 88, {});
                person(150, 116, { hat: '#c99b3f', small: 0.62 }); // a child on shoulders
                person(212, 78, { hair: 1, hat: '#3b4f9c' });
                person(150, 84, { right: 1, arm: -1 });
                person(108, 90, { right: 1, hat: '#c99b3f' });
            }
            person(48, 82, { right: 1, hair: 1, hat: '#3b4f9c' });
        }

        // ---------- Fireworks ----------

        function launch(x, y, kind, color) {
            var side = Math.random() < 0.5;
            if (x === undefined) { // mostly beside the sign-in box, now and then above it
                x = Math.random() < 0.16 ? rnd(0.42, 0.58) : side ? rnd(0.06, 0.34) : rnd(0.66, 0.94);
                if (kit.banner) x = rnd(0.4, 0.95);
                y = !kit.banner && x > 0.4 && x < 0.6 ? rnd(0.07, 0.14) : rnd(0.12, 0.42);
            }
            rockets.push({ x: x * W + rnd(-40, 40) * U, y: line - 20 * U, tx: x * W, ty: y * H, t: 0, life: rnd(0.95, 1.35), kind: kind || ['peony', 'peony', 'ring', 'willow', 'willow', 'palm', 'double'][Math.floor(rnd(0, 6.99))], color: color || COLORS[Math.floor(rnd(0, COLORS.length - 0.01))] });
            rockets[rockets.length - 1].sx = rockets[rockets.length - 1].x;
        }

        function spark(x, y, vx, vy, color, life, o) {
            o = o || {};
            if (sparks.length > [TV ? 260 : 1500, TV ? 160 : 520, 150][level] && !o.hold) return;
            sparks.push({ x: x, y: y, vx: vx, vy: vy, c: color, life: life, t: 0, drag: o.drag || 1.5, g: o.g === undefined ? 46 : o.g, w: o.w || 1.9, tail: o.tail || 0.1, blink: o.blink || 0, hold: o.hold });
        }

        function explode(k) {
            var n = [TV ? 40 : 130, TV ? 28 : 64, 26][level], i, a, v, size = rnd(0.8, 1.2) * Math.min(1.15, W / 760);
            if (k.kind === 'year') return writeYear(k);
            for (i = 0; i < n; i++) {
                a = i / n * Math.PI * 2 + rnd(-0.04, 0.04);
                if (k.kind === 'ring') v = 236;
                else if (k.kind === 'palm') { a = Math.round(a / 0.5236) * 0.5236 + rnd(-0.05, 0.05); v = rnd(80, 290); }
                else v = 268 * Math.sqrt(Math.random());
                v *= size * U;
                var willow = k.kind === 'willow';
                spark(k.tx, k.ty, Math.cos(a) * v * (willow ? 0.78 : 1), Math.sin(a) * v * (willow ? 0.78 : 1), willow || k.kind === 'palm' ? GOLD : k.kind === 'double' && v < 150 * size * U ? '#fff3cf' : k.color, willow ? rnd(2.2, 3.4) : rnd(1.2, 2.1), willow ? { drag: 1.25, g: 62, tail: 0.24, w: 1.7, blink: 0.35 } : { blink: k.kind === 'peony' ? 0.25 : 0, tail: 0.13 });
            }
            if (clock - lastFlash > 0.5) { flash = 1; lastFlash = clock; flashAt = k; } // never a rapid strobe
        }

        // Sparks that fly out and hold the shape of the year
        function writeYear(k) {
            var c = document.createElement('canvas'), x = c.getContext('2d'), big = k.big, h = big * 0.62;
            c.width = 160; c.height = 99;
            x.font = '104px "Betts Marquee", Georgia, serif';
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.fillText(k.text, 80, 54, 152);
            var d = x.getImageData(0, 0, 160, 99).data, points = [], step = TV ? 6 : 4;
            for (var py = 0; py < 99; py += step) for (var px = 0; px < 160; px += step) if (d[(py * 160 + px) * 4 + 3] > 120) points.push([(px - 80) / 160 * big, (py - 49.5) / 99 * h]);
            points.forEach(function (p) {
                spark(k.tx, k.ty, 0, 0, Math.random() < 0.75 ? GOLD : '#fff', rnd(4.6, 5.6), { hold: [k.tx + p[0], k.ty + p[1]], w: big / U / (TV ? 58 : 74), blink: 0.3 });
            });
            flash = 1; lastFlash = clock; flashAt = k;
        }

        // ---------- Every frame ----------

        function drawBall(left) {
            var fall = left > 60 ? 0 : left < 0 ? 1 : 1 - left / 60;
            var y = tower.top + (tower.low - tower.top) * fall, R = 15 * U, c = front, i;
            // the ball lives on its own small patch of the top layer
            c.clearRect(tower.x - 60 * U, tower.top - 62 * U, 120 * U, tower.low - tower.top + 122 * U);
            var glow = c.createRadialGradient(tower.x, y, R * 0.4, tower.x, y, R * 3.6);
            var pulse = 0.5 + 0.12 * Math.sin(clock * 2.2);
            glow.addColorStop(0, 'rgba(255,240,200,' + pulse + ')');
            glow.addColorStop(1, 'rgba(255,215,122,0)');
            c.fillStyle = glow;
            c.fillRect(tower.x - 58 * U, y - 58 * U, 116 * U, 116 * U);
            c.save();
            c.beginPath(); c.arc(tower.x, y, R, 0, 7); c.clip();
            c.fillStyle = '#f3d999';
            c.fillRect(tower.x - R, y - R, 2 * R, 2 * R);
            for (i = 0; i < 60; i++) { // turning facets
                var lat = (Math.floor(i / 10) - 2.5) / 3.2, lon = (i % 10) / 10 * Math.PI * 2 + clock * 0.5 + Math.floor(i / 10) * 0.3;
                if (Math.cos(lon) < 0) continue;
                var fx = tower.x + Math.sin(lon) * Math.sqrt(1 - lat * lat) * R, fy = y + lat * R, bright = 0.5 + 0.5 * Math.sin(lon * 3 + i * 1.7 + clock * 3);
                c.fillStyle = ['rgba(255,255,255,', 'rgba(255,150,190,', 'rgba(140,184,255,', 'rgba(255,205,110,'][i % 4] + (0.35 + 0.6 * bright).toFixed(2) + ')';
                c.beginPath(); c.moveTo(fx, fy - 3 * U); c.lineTo(fx + 2.7 * U * Math.cos(lon), fy); c.lineTo(fx, fy + 3 * U); c.lineTo(fx - 2.7 * U * Math.cos(lon), fy); c.fill();
            }
            c.restore();
            tower.ball = y;
        }

        function beams(c) {
            [[0.12, 0.21, 0.5], [0.9, -0.17, 2.1], [0.27, 0.13, 4]].forEach(function (b, i) {
                if (TV && i === 2) return;
                var x = b[0] * W, a = -Math.PI / 2 + Math.sin(clock * b[1] + b[2]) * 0.5, len = H * 1.05, half = 0.035;
                var g = c.createLinearGradient(x, line, x + Math.cos(a) * len, line + Math.sin(a) * len);
                g.addColorStop(0, 'rgba(190,200,255,.17)');
                g.addColorStop(1, 'rgba(190,200,255,0)');
                c.fillStyle = g;
                c.beginPath(); c.moveTo(x, line); c.lineTo(x + Math.cos(a - half) * len, line + Math.sin(a - half) * len); c.lineTo(x + Math.cos(a + half) * len, line + Math.sin(a + half) * len); c.fill();
            });
        }

        function step(dt) {
            var i, p, c = sky, left = kit.secondsLeft();
            clock += dt;
            c.clearRect(0, 0, W, H);
            c.globalCompositeOperation = 'lighter';
            beams(c);
            if (flash > 0.01 && flashAt) {
                var f = c.createRadialGradient(flashAt.tx, flashAt.ty, 0, flashAt.tx, flashAt.ty, 460 * U);
                f.addColorStop(0, 'rgba(255,225,190,' + (0.2 * flash).toFixed(3) + ')');
                f.addColorStop(1, 'rgba(255,200,170,0)');
                c.fillStyle = f;
                c.fillRect(0, 0, W, line);
                flash *= Math.pow(0.05, dt);
            }

            // what goes up
            nextShell -= dt;
            if (left <= 0 && left > -30) finale = 1; else finale = 0;
            if (nextShell <= 0 && (left > 12 || left <= 0) && clock - wrote > (wrote ? 1.6 : -1)) {
                launch();
                if (Math.random() < (finale ? 0.7 : 0.22)) launch();
                nextShell = finale ? rnd(0.28, 0.6) : rnd(0.9, 2.3);
            }
            if (left <= 0 && clock - wrote > (wrote ? 46 : 0)) { // the year, at midnight and again now and then
                wrote = clock || 0.01;
    var year = String(kit.year()), wide = W > 900, reachUp = H * (kit.banner ? 0.36 : wide ? 0.24 : 0.09);
                [[kit.banner ? 0.56 : wide ? 0.18 : 0.29, year.slice(0, 2)], [kit.banner ? 0.78 : wide ? 0.82 : 0.71, year.slice(2)]].forEach(function (half) { // either side of the sign-in box
                    rockets.push({ sx: W * half[0], x: W * half[0], y: line, tx: W * half[0], ty: reachUp, t: 0, life: 1.1, kind: 'year', color: GOLD, text: half[1], big: kit.banner ? W * 0.2 : wide ? W * 0.27 : W * 0.4 });
                });
            }
            c.lineCap = 'round';
            for (i = rockets.length - 1; i >= 0; i--) {
                p = rockets[i];
                p.t += dt / p.life;
                var e = 1 - Math.pow(1 - Math.min(p.t, 1), 2.2);
                var ox = p.x, oy = p.y;
                p.x = p.sx + (p.tx - p.sx) * e;
                p.y = line - 20 * U + (p.ty - line + 20 * U) * e;
                c.strokeStyle = 'rgba(255,226,170,' + (0.75 * (1 - p.t * 0.6)).toFixed(2) + ')';
                c.lineWidth = 2 * U;
                c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(ox - (p.x - ox) * 3, oy - (p.y - oy) * 3); c.stroke();
                if (p.t >= 1) { rockets.splice(i, 1); explode(p); }
            }
            for (i = sparks.length - 1; i >= 0; i--) {
                p = sparks[i];
                p.t += dt;
                if (p.t >= p.life) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
                var age = p.t / p.life, light = age < 0.55 ? 1 : 1 - (age - 0.55) / 0.45;
                if (p.blink && age > 1 - p.blink * 1.6) light *= 0.35 + 0.65 * Math.random();
                if (p.hold && p.t < p.life - 1.1) {
                    p.x += (p.hold[0] - p.x) * Math.min(1, dt * 5);
                    p.y += (p.hold[1] - p.y) * Math.min(1, dt * 5);
                    c.globalAlpha = light;
                    c.fillStyle = p.c;
                    c.fillRect(p.x - p.w * U / 2, p.y - p.w * U / 2, p.w * U, p.w * U);
                    c.globalAlpha = light * 0.2;
                    c.fillRect(p.x - p.w * U * 1.3, p.y - p.w * U * 1.3, p.w * U * 2.6, p.w * U * 2.6);
                    continue;
                }
                var slow = Math.exp(-p.drag * dt);
                p.vx *= slow;
                p.vy = p.vy * slow + p.g * U * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                if (p.y > line) { p.t = p.life; continue; }
                c.globalAlpha = light;
                c.strokeStyle = p.c;
                c.lineWidth = p.w * U;
                c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * p.tail - 0.4, p.y - p.vy * p.tail); c.stroke();
                if (!TV && !level) {
                    c.globalAlpha = light * 0.13; c.lineWidth = p.w * 3.6 * U; c.stroke();
                    if (age < 0.4) { c.globalAlpha = (0.4 - age) * 2; c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, 1.3 * U, 0, 7); c.fill(); }
                }
            }
            c.globalAlpha = 1;
            c.globalCompositeOperation = 'source-over';

            // somebody turns a light on or off
            if (frame % 12 === 0) lamps.forEach(function (l) {
                var on = Math.sin(clock * l.rate + l.on) > 0;
                if (on === l.was) return;
                l.was = on;
                city.fillStyle = on ? 'rgba(255,214,146,.9)' : l.fill;
                city.fillRect(l.x, l.y, 4 * U, 5.6 * U);
            });

            drawBall(left);
            if (!level || frame % (level + 1) === 0) drawWater();
            count(left);
            frame++;
        }

        function drawWater() {
            var c = water, deep = H - line;
            c.clearRect(0, 0, W, deep);
            c.globalAlpha = 0.5;
            c.save();
            c.translate(0, deep);
            c.scale(1, -1);
            // fireworks above, squashed into the water below
            c.drawImage(sky.canvas, 0, 0, W * scale, line * scale, 0, 0, W, deep);
            c.restore();
            c.globalAlpha = 1;
            var x, i, y;
            for (i = 0; i < 9; i++) { // the ball's broken reflection
                y = i * deep / 11 + 4 * U;
                x = tower.x + Math.sin(clock * 1.6 + i * 1.3) * (2 + i) * U;
                c.fillStyle = 'rgba(255,226,160,' + (0.42 - i * 0.04).toFixed(2) + ')';
                c.fillRect(x - (13 - i * 0.6) * U, y, (26 - i * 1.2) * U, 2 * U);
            }
            for (i = 0; i < (TV ? 10 : 20); i++) { // moving ripples
                y = Math.pow(i / 20, 1.4) * deep + 3;
                c.fillStyle = 'rgba(5,6,20,.5)';
                for (var j = 0; j < 4; j++) {
                    x = ((j * 0.27 + i * 0.137 + clock * (0.006 + i * 0.0006) * (i % 2 ? 1 : -1)) % 1 + 1) % 1 * (W + 300 * U) - 200 * U;
                    c.fillRect(x, y, (90 + i * 13) * U, (1 + i * 0.13) * U);
                }
            }
        }

        function count(left) {
            var text = '';
            if (left > 0 && left <= 10) text = String(Math.ceil(left));
            if (text !== shown) {
                shown = text;
                kit.number(text);
            }
        }

        function loop(now) {
            if (!alive) return;
            requestAnimationFrame(loop);
            var dt = (now - before) / 1000;
            if (document.hidden || dt < (TV ? 0.031 : 0.012)) return;
            before = now;
            // Too slow for this device? Drop some detail, up to twice.
            if (dt < 0.5 && ++seen > 20) {
                slow = slow * 0.95 + dt * 0.05;
                if (slow > 0.045 && seen > 60 && level < 2) { level++; seen = 0; slow = 0; if (level === 2) size(); }
            }
            step(Math.min(dt, 0.05));
            if (frame % 30 === 0) resized(); // the page may still be settling
        }

        function resized() {
            if (Math.abs(host.clientWidth - W) < 2 && Math.abs(host.clientHeight - H) < 130) return; // ignore a phone's address bar
            rockets = [];
            sparks = [];
            size();
            if (STILL) poster();
        }

        // One finished picture for anyone who asked for less motion
        function poster() {
            launch(0.16, 0.2, 'willow', GOLD); launch(0.3, 0.34, 'peony', '#ff7aa8'); launch(0.72, 0.16, 'ring', '#8fb8ff'); launch(0.92, 0.3, 'peony', '#ffd77a');
            nextShell = 1e9;
            wrote = 1e9;
            for (var i = 0; i < 62; i++) step(0.035);
        }

        size();
        window.addEventListener('resize', resized);
        if (STILL) poster(); else requestAnimationFrame(function (now) { before = now; loop(now); });

        return function stop() {
            alive = false;
            window.removeEventListener('resize', resized);
        };
    }

    // The last ten seconds, one huge number at a time
    function signIn(host) {
        var digits = null;
        return newYearScene(host, {
            dice: dice, secondsLeft: secondsLeft, year: newestYear, still: app.reduced(),
            number: function (value) {
                if (digits && digits.parentNode) digits.parentNode.removeChild(digits);
                if (!value) return;
                digits = document.createElement('div');
                digits.className = 'betts-ten';
                digits.textContent = value;
                host.appendChild(digits);
            }
        });
    }

    // ---------- Inside the app ----------

    var lastLeft = null;

    function inApp() {
        var chip = document.querySelector('.betts-chip');
        if (app.loginPage()) {
            if (chip) chip.parentNode.removeChild(chip);
        } else {
            var bar = document.querySelector('.skinHeader .headerRight');
            if (!bar || !bar.getClientRects().length) bar = document.querySelector('.MuiAppBar-root');
            if (bar && (!chip || chip.parentNode !== bar)) {
                if (chip) chip.parentNode.removeChild(chip);
                chip = document.createElement('div');
                chip.className = 'betts-chip';
                bar.insertBefore(chip, bar.classList.contains('headerRight') ? bar.firstChild : null);
            }
        }
        if (!window.BettsSpecial) window.BettsSpecial = slide(); // picked up by core/banner.js

        var left = secondsLeft();
        if (lastLeft !== null && lastLeft > 0 && left <= 0 && left > -5 && !app.loginPage() && !app.watching() && !document.hidden) midnight();
        lastLeft = left;
    }

    function leave() {
        var chip = document.querySelector('.betts-chip');
        if (chip) chip.parentNode.removeChild(chip);
        window.BettsSpecial = null;
        lastLeft = null;
    }

    function slide() {
        return {
            special: true, Id: 'new-year', Name: 'New Year',
            art: function (layer) {
                var host = document.createElement('div');
                host.className = 'betts-stage';
                layer.appendChild(host);
                var stop = newYearScene(host, { dice: dice, secondsLeft: secondsLeft, year: newestYear, still: app.reduced(), banner: true, number: function () {} });
                return function () {
                    stop();
                    if (host.parentNode) host.parentNode.removeChild(host);
                };
            },
            body: function (node) {
                [['betts-banner-tag', 'New Year\u2019s at Betts.TV'], ['betts-slide-title', 'Happy New Year'], ['betts-count', ''], ['betts-count-label', '']].forEach(function (piece) {
                    var part = document.createElement('div');
                    part.className = piece[0];
                    part.textContent = piece[1];
                    node.appendChild(part);
                });
                countdown();
            },
            hold: function () { var left = secondsLeft(); return left < 60 && left > -30; }
        };
    }

    // Fifteen seconds of fireworks over whatever page is open. Clicks pass through.
    function midnight() {
        var host = document.createElement('div');
        host.className = 'betts-midnight';
        host.setAttribute('aria-hidden', 'true');
        var words = document.createElement('div');
        words.className = 'betts-midnight-words';
        words.textContent = 'Happy ' + newestYear();
        host.appendChild(words);
        document.body.appendChild(host);
        var end = function () { if (host.parentNode) host.parentNode.removeChild(host); };
        if (app.reduced()) { setTimeout(end, 6000); return; }

        var tv = app.tv();
        var canvas = document.createElement('canvas');
        host.insertBefore(canvas, words);
        var W = window.innerWidth, H = window.innerHeight, k = Math.min(1, (tv ? 960 : 1600) / W);
        canvas.width = W * k;
        canvas.height = H * k;
        var c = canvas.getContext('2d');
        c.scale(k, k);
        var U = Math.max(0.6, W / 1600), bits = [], next = 0, began = null, before = 0;
        var colors = ['#ffd77a', '#fff3cf', '#ff7aa8', '#8fb8ff', '#b98cff', '#7ff0d8'];
        requestAnimationFrame(function frame(now) {
            if (began === null) { began = now; before = now; }
            var t = (now - began) / 1000, dt = Math.min(0.05, (now - before) / 1000);
            before = now;
            if (t > 15 || app.watching() || !host.parentNode) { end(); return; } // out of the way the moment a video starts
            requestAnimationFrame(frame);
            c.clearRect(0, 0, W, H);
            next -= dt;
            if (next <= 0 && t < 12.5) {
                next = 0.35 + Math.random() * 0.45;
                var x = W * (0.06 + Math.random() * 0.88), y = H * (0.1 + Math.random() * 0.45), color = colors[Math.floor(Math.random() * 6)];
                for (var i = 0, n = tv ? 36 : 100, ring = Math.random() < 0.25; i < n; i++) {
                    var a = i / n * 6.283, v = (ring ? 250 : 280 * Math.sqrt(Math.random())) * U;
                    bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: color, t: 0, life: 1.2 + Math.random() });
                }
            }
            c.globalCompositeOperation = 'lighter';
            c.lineCap = 'round';
            for (var j = bits.length - 1; j >= 0; j--) {
                var b = bits[j];
                b.t += dt;
                if (b.t > b.life) { bits[j] = bits[bits.length - 1]; bits.pop(); continue; }
                var slow = Math.exp(-1.5 * dt);
                b.vx *= slow;
                b.vy = b.vy * slow + 48 * U * dt;
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                c.globalAlpha = Math.min(1, (1 - b.t / b.life) * 2);
                c.strokeStyle = b.c;
                c.lineWidth = 2.1 * U;
                c.beginPath();
                c.moveTo(b.x, b.y);
                c.lineTo(b.x - b.vx * 0.12, b.y - b.vy * 0.12);
                c.stroke();
            }
            c.globalAlpha = 1;
        });
    }

    return {
        scene: signIn,
        greeting: function (card) {
            ['betts-count', 'betts-count-label'].forEach(function (name) {
                var piece = document.createElement('span');
                piece.className = name;
                card.appendChild(piece);
            });
            countdown();
        },
        tick: function () {
            if (IN_APP) inApp();
            countdown();
        },
        leave: leave
    };
});
