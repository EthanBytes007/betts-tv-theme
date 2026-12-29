// Betts.TV: small things that float across the showcase during a holiday, such as hearts, petals and bats.
//
// They are the "home" part of seasons/<id>/tv/look.json, which the TV app reads too. The website
// makes them larger, faster and more. Christmas has its own snow in season.css, and New Year's is at the
// end of "What there is".
(function () {
    'use strict';

    var app = window.BettsTV;
    if (!app || !app.base || app.drift) return;

    var TURN = Math.PI * 2;
    var LARGER = 1.5;      // than on the TV
    var MORE = 2;          // of them
    var PACE = 3;          // times as fast, 1 is the TV's
    var OPACITY = 0.3;     // added to the TV's
    var WIND = 16;         // sideways, for the nearest ones
    var tv = /Web0S|Tizen|SMART-TV/i.test(navigator.userAgent);

    var canvas = null;
    var looks = {};        // by season: what to draw, once it has arrived
    var running = false;
    var last = 0;

    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    function mix(a, b, u) { return a + (b - a) * u; }
    function wrap(value, size) { return ((value % size) + size) % size; }

    function picture(url) {
        var image = new Image();
        image.src = url;
        return image;
    }

    // ---------- What there is ----------

    function falling(piece, image, nth) {
        var list = [], seed = 24 + nth * 1009;
        function random() { return (seed = seed * 16807 % 2147483647) / 2147483647; }
        random();
        for (var i = 0; i < piece.count * MORE; i++) {
            // Spread evenly instead of by chance, so they don't bunch up
            list.push({ x: (i * 0.618 + nth * 0.237) % 1, y: (i * 0.755 + nth * 0.41 + random() * 0.12) % 1, depth: random(), phase: random() * TURN, wind: random() < 0.5 ? -1 : 1 });
        }
        return function (g, t, width, height, share) {
            t *= PACE;
            var most = Math.ceil(list.length * share);
            for (var i = 0; i < most; i++) {
                var it = list[i], size = mix(piece.size[0], piece.size[1], it.depth) * LARGER, w = width + 2 * size, h = height + 2 * size;
                var x = wrap(it.x * w + t * it.wind * WIND * (0.3 + it.depth), w) - size + Math.sin(t * 0.6 + it.phase) * piece.sway * 1.6 * (0.4 + 0.6 * it.depth);
                var y = wrap(it.y * h + t * mix(piece.speed[0], piece.speed[1], it.depth), h) - size + Math.sin(t * 0.9 + it.phase * 2) * 8;
                var tall = size * image.height / image.width;
                g.globalAlpha = Math.min(1, mix(piece.opacity[0], piece.opacity[1], it.depth) + OPACITY);
                g.save();
                g.translate(x, y);
                g.rotate(piece.spin ? it.wind * t * 0.7 * (0.5 + it.depth) + it.phase : Math.sin(t + it.phase) * 0.3);
                g.drawImage(image, -size / 2, -tall / 2, size, tall);
                g.restore();
            }
        };
    }

    // Each on its own round, so there are always a few about. Paths and turns come from the TV's flights.
    function flying(piece, image) {
        var tall, group = [];
        for (var i = 0; i < 7; i++) {
            var f = piece.flights[i % piece.flights.length];
            group.push({ f: f, left: (f.x[1] < f.x[0]) !== (i >= piece.flights.length && i % 2 === 0), every: f.seconds * (1.12 + (i * 0.37) % 0.3), start: i * 0.29 % 1, scale: 0.42 + 0.55 * ((i * 0.618 + 0.35) % 1), lower: (i * 0.43 % 1) * 34 });
        }
        return function (g, t, width, height, share) {
            tall = image.height / piece.frames;
            g.shadowColor = 'rgba(214, 170, 255, 0.75)'; // a dark bat has to show on a dark picture
            g.shadowBlur = 12;
            group.slice(0, Math.ceil(group.length * Math.max(0.55, share))).forEach(function (it, n) {
                var f = it.f, age = (t * PACE * 0.7 / it.every + it.start) % 1 * it.every, p = age / f.seconds, rest = 1 - p;
                if (p > 1) return;
                var control = 2 * f.y[1] - (f.y[0] + f.y[2]) / 2;
                var x = mix(-10, 110, it.left ? 1 - p : p) / 100 * width;
                var y = (rest * rest * f.y[0] + 2 * rest * p * control + p * p * f.y[2] + it.lower) / 100 * height + Math.sin(t * 1.7 + n * 2) * 14;
                g.globalAlpha = 1;
                g.save();
                g.translate(x, y);
                g.rotate((Math.sin(t * 0.9 + n) * 7 + mix(f.tilt[0], f.tilt[1], p)) * Math.PI / 180);
                g.scale(it.left ? -it.scale : it.scale, it.scale); // the pictures face right
                g.drawImage(image, 0, Math.floor(t / (0.1 + 0.05 * it.scale) + n) % piece.frames * tall, image.width, tall, -image.width / 2, -tall / 2, image.width, tall);
                g.restore();
            });
            g.shadowColor = 'transparent';
            g.shadowBlur = 0;
        };
    }

    // New Year's: confetti, and small fireworks away from the words
    var GOLD = ['#ffd77a', '#ffffff', '#ffb52e', '#ff7aa8', '#8fb8ff', '#ffe9b8'];

    function confetti() {
        var list = [];
        for (var i = 0; i < 54; i++) list.push({ x: i * 0.618 % 1, y: i * 0.755 % 1, depth: i * 0.43 % 1, phase: i * 2.4, color: GOLD[i % GOLD.length] });
        return function (g, t, width, height, share) {
            var h = height + 40;
            for (var i = 0; i < Math.ceil(list.length * share); i++) {
                var it = list[i], size = 13 + 13 * it.depth;
                g.globalAlpha = 0.55 + 0.4 * it.depth;
                g.save();
                g.translate(it.x * width + Math.sin(t * 0.9 + it.phase) * 34, wrap(it.y * h + t * (48 + 62 * it.depth), h) - 20);
                g.rotate(it.phase + t * (it.phase % 2 < 1 ? 1 : -1) * 0.9);
                g.scale(1, Math.cos(t * (2 + it.depth * 2) + it.phase)); // it turns over as it falls
                g.fillStyle = it.color;
                g.fillRect(-size / 2, -size / 4, size, size / 2);
                g.restore();
            }
        };
    }

    function sparkling() {
        var EVERY = 1.7, LIFE = 2.1;
        return function (g, t, width, height) {
            if (document.querySelector('.betts-banner.is-special')) return; // that slide has its own
            var now = Math.floor(t / EVERY);
            for (var n = now - 1; n <= now; n++) {
                var a = t - n * EVERY, u = a / LIFE;
                if (u > 1) continue;
                var far = 1 - Math.exp(-a * 2.8), before = 1 - Math.exp(-Math.max(0, a - 0.2) * 2.8), reach = 140 + n * 0.37 % 1 * 90;
                var x = (0.46 + n * 0.618 % 1 * 0.5) * width, y = (0.16 + n * 0.755 % 1 * 0.26) * height;
                g.strokeStyle = GOLD[n % GOLD.length];
                g.lineWidth = 4;
                g.lineCap = 'round';
                g.globalAlpha = Math.min(1, 2 * (1 - u));
                g.beginPath();
                for (var i = 0; i < 30; i++) {
                    var angle = i / 30 * TURN + n, r = reach * (i % 2 ? 1 : 0.62), c = Math.cos(angle) * r, s = Math.sin(angle) * r;
                    g.moveTo(x + c * before, y + s * before + 26 * a * a);
                    g.lineTo(x + c * far, y + s * far + 26 * a * a);
                }
                g.stroke();
            }
        };
    }

    function look(id) {
        if (id === 'newyear' && !looks[id]) looks[id] = [{ draw: confetti() }, { draw: sparkling() }];
        if (looks[id]) return looks[id];
        var folder = app.base + 'seasons/' + id + '/tv/', parts = looks[id] = [], request = new XMLHttpRequest();
        request.open('GET', folder + 'look.json');
        request.onload = function () {
            if (request.status !== 200) return;
            var home = JSON.parse(request.responseText).home || [];
            home.forEach(function (piece, nth) {
                if (!piece.src) return;
                var image = picture(folder + piece.src);
                var draw = piece.type === 'fall' ? falling(piece, image, nth) : piece.type === 'fly' ? flying(piece, image) : null;
                if (draw) parts.push({ image: image, draw: draw });
            });
        };
        request.send();
        return parts;
    }

    // ---------- Drawing ----------

    function frame(now) {
        if (!canvas || !document.documentElement.contains(canvas)) { running = false; return; }
        requestAnimationFrame(frame);
        if (now - last < (tv ? 45 : 14)) return;
        last = now;
        var w = canvas.clientWidth, h = canvas.clientHeight, id = app.seasonNow && app.seasonNow();
        if (!w || !h || canvas.getBoundingClientRect().bottom < 0) return; // out of sight
        var parts = id ? look(id) : [], dots = tv ? 1 : Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h)));
        if (!parts.length && !canvas.filled) return;
        if (canvas.width !== Math.round(w * dots) || canvas.height !== Math.round(h * dots)) {
            canvas.width = Math.round(w * dots);
            canvas.height = Math.round(h * dots);
        }
        // Sizes are for a screen 1920 wide. On a phone they'd be tiny, so they shrink less than the screen does.
        var k = Math.max(0.62, Math.min(1.25, w / 1920)), g = canvas.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, canvas.width, canvas.height);
        g.setTransform(dots * k, 0, 0, dots * k, 0, 0);
        canvas.filled = parts.length > 0;
        var share = Math.min(1, Math.max(0.35, w * h / (1920 * 800)));
        parts.forEach(function (part) {
            if (!part.image || part.image.complete && part.image.width) part.draw(g, now / 1000, w / k, h / k, share);
        });
    }

    // banner.js calls this each time it has drawn the showcase
    app.drift = function (art) {
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.className = 'betts-drift';
            canvas.setAttribute('aria-hidden', 'true');
            canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none';
        }
        art.appendChild(canvas); // the time doesn't start over, so nothing jumps
        if (!running) {
            running = true;
            requestAnimationFrame(frame);
        }
    };

    // The showcase may have been first
    var art = document.querySelector('.betts-banner-art');
    if (art) app.drift(art);
})();
