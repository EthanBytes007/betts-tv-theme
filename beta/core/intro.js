// Betts.TV startup animation: the same one as on the TV, drawn from the same files.
// It plays once when someone opens the website, and any click or key skips it.
//
// Add ?intro=again before the # to see it on every load, or ?intro=off for never.
// "intro" in settings.json switches it off for everyone.
//
//   tv/everyday/intro.json                 the logo and the everyday colors
//   seasons/<id>/tv/intro-extras.json      what a holiday puts around it
(function () {
    'use strict';

    var app = window.BettsTV;
    if (!app || !app.base || app.playIntro || !window.Path2D || !window.Promise) return;

    var LOAD_MS = 3000;       // not ready by then: never mind
    var LEAVE_AT = 3.5;       // when it starts to make way for the page
    var STAY_AT_MOST = 7;     // for a page that is still loading underneath
    var SLOW_FRAME = 110;     // a device that needs this many ms for a frame can't show it properly
    var VOLUME = 0.5;
    var TURN = Math.PI * 2;
    var RAD = Math.PI / 180;

    // ---------- Sums ----------

    function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    function seg(t, a, b) { return cl((t - a) / (b - a)); }
    function mix(a, b, u) { return a + (b - a) * u; }
    function out(x) { return 1 - Math.pow(1 - x, 3); }
    function io(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function back(x) { return 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); }

    // The same generator as in the app, so the picture is the same every time
    function dice(seed) {
        return function (a, b) {
            seed = seed * 16807 % 2147483647;
            return a + (b - a) * seed / 2147483647;
        };
    }

    function rgb(color) {
        return [1, 3, 5].map(function (i) { return parseInt(color.substr(i, 2), 16); });
    }

    function see(color, alpha) {
        return 'rgba(' + rgb(color).join(',') + ',' + cl(alpha) + ')';
    }

    function blend(a, b, u) {
        var x = rgb(a), y = rgb(b);
        return '#' + x.map(function (v, i) { return ('0' + Math.round(mix(v, y[i], u)).toString(16)).slice(-2); }).join('');
    }

    function sheet(width, height) {
        var canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
    }

    // ---------- Glowing specks (also behind the everyday sign-in page) ----------

    var glows = {};

    function glow(color) { // drawn once and stretched, which is much less work
        if (glows[color]) return glows[color];
        var canvas = sheet(64, 64), g = canvas.getContext('2d');
        var light = g.createRadialGradient(32, 32, 0, 32, 32, 32), middle = blend(color, '#ffffff', 0.45);
        light.addColorStop(0, middle);
        light.addColorStop(0.1, middle);
        light.addColorStop(0.22, see(color, 0.6));
        light.addColorStop(0.5, see(color, 0.18));
        light.addColorStop(1, see(color, 0));
        g.fillStyle = light;
        g.fillRect(0, 0, 64, 64);
        return glows[color] = canvas;
    }

    function specks(e, random) {
        var list = [];
        for (var i = 0; i < e.count; i++) {
            list.push([random(0, 1), random(0, TURN), random(-1, 1), random(0, 1), random(1.4, 3.6), random(0, TURN)]);
        }
        var c = Math.cos(e.tilt * RAD), s = Math.sin(e.tilt * RAD);
        return function (g, t, share) {
            for (var i = 0; i < list.length; i++) {
                var it = list[i];
                var angle = it[1] + t * TURN / mix(e.seconds[0], e.seconds[1], it[0]);
                var near = 0.5 + 0.5 * Math.sin(angle);
                var far = mix(e.radius[0], e.radius[1], it[0]);
                var lift = 46 * Math.sin(angle * 2 - t * 0.7) + it[2] * 60 + 14 * Math.sin(t * 0.9 + it[5]);
                var px = far * Math.cos(angle), py = far * e.flat * Math.sin(angle) + lift;
                var half = mix(e.size[0], e.size[1], it[3] * it[3] * (0.35 + 0.65 * near)) / 2;
                var twinkle = 0.5 + 0.5 * Math.sin(t * TURN / it[4] + it[5]);
                g.globalAlpha = cl(mix(e.opacity[0], e.opacity[1], near) * (0.35 + 0.65 * twinkle * twinkle) * share);
                g.drawImage(glow(e.colors[i % e.colors.length]), e.at[0] + px * c - py * s - half, e.at[1] + px * s + py * c - half, 2 * half, 2 * half);
            }
            g.globalAlpha = 1;
        };
    }

    // ---------- What a holiday puts around the logo, on a stage of 1920 by 1080 ----------

    function item(g, art, name, x, y, size, turn, alpha) {
        if (alpha <= 0.004) return;
        g.globalAlpha = cl(alpha);
        if (name.charAt(0) === '#') {
            g.fillStyle = name;
            g.beginPath();
            g.arc(x, y, size / 2, 0, TURN);
            g.fill();
            return;
        }
        var picture = art[name], k = size / Math.max(picture.width, picture.height);
        g.save();
        g.translate(x, y);
        g.rotate(turn);
        g.scale(k, k);
        g.drawImage(picture, -picture.width / 2, -picture.height / 2);
        g.restore();
    }

    var effects = {
        image: function (g, art, e, t) {
            var u = out(seg(t, e.from, e.from + e.seconds)), box = e.box || [0, 0, 1920, 1080], picture = art[e.src];
            if (!u) return;
            g.globalAlpha = u * e.opacity;
            var top = box[1] + (1 - u) * e.rise;
            if (!e.wave) { g.drawImage(picture, box[0], top, box[2], box[3]); return; }
            // A flag, in strips of two dots. On a sheet of its own, so no lines show between them.
            var turn = t * TURN / 2.6, wide = Math.round(box[2]), edge = 2 * e.wave, strips = Math.ceil(wide / 2);
            var flag = e.sheet || (e.sheet = sheet(wide + 2 * edge, Math.ceil(box[3]) + 2 * edge)), f = flag.getContext('2d');
            f.clearRect(0, 0, flag.width, flag.height);
            for (var i = 0; i < strips; i++) {
                var k = i / strips, x = edge + i * 2, y = edge + e.wave * (Math.pow(k, 0.8) * Math.sin(k * 7 - turn) + 0.4 * k * k);
                f.globalAlpha = 1;
                f.drawImage(picture, k * picture.width, 0, picture.width / strips, picture.height, x, y, 2, box[3]);
                f.globalAlpha = 0.24 * Math.sqrt(k) * (0.5 + 0.5 * Math.cos(k * 7 - turn));
                f.fillStyle = '#000';
                f.fillRect(x, y, 2, box[3]);
            }
            g.drawImage(flag, box[0] - edge, top - edge);
        },
        run: function (g, art, e, t) {
            var a = t - e.from;
            if (a < 0 || a > e.seconds) return;
            var hop = Math.floor(a / e.hop), p = a / e.hop - hop, picture = art[e.src], h = picture.height / e.frames;
            var x = mix(e.x[0], e.x[1], (hop + seg(p, 0.2, 0.82)) * e.hop / e.seconds), tall = e.size * h / picture.width;
            g.globalAlpha = 1;
            g.drawImage(picture, 0, Math.floor(p * e.frames) % e.frames * h, picture.width, h, x - e.size / 2, e.y - tall * 0.92, e.size, tall);
        },
        drift: function (g, art, e, t, random) {
            for (var i = 0; i < e.count; i++) {
                var size = random(e.size[0], e.size[1]), near = (size - e.size[0]) / (e.size[1] - e.size[0]);
                var x = random(0, 1920), start = random(0, 1), pace = random(1.6, 3.2), phase = random(0, 6.28), turn = random(-3, 3), spin = random(-1, 1);
                var tall = 1080 + 2 * size, y = (start * tall + mix(e.speed[0], e.speed[1], near) * (t + e.from)) % tall;
                if (y < 0) y += tall;
                item(g, art, e.src[i % e.src.length], x + e.sway * Math.sin(t * 6.28 / pace / 2 + phase), y - size, size,
                    e.spin ? turn + spin * t : turn * 0.12 + 0.2 * Math.sin(t * 1.6 + phase), seg(t, e.from, e.from + 0.9) * mix(e.opacity[0], e.opacity[1], near));
            }
        },
        burst: function (g, art, e, t, random) {
            var a = t - e.at;
            if (a <= 0 || a > e.life) return;
            for (var i = 0; i < e.count; i++) {
                var angle = TURN * (i + random(0, 1)) / e.count, speed = random(e.speed[0], e.speed[1]), size = random(e.size[0], e.size[1]), turn = random(-3, 3), spin = random(-3, 3);
                var far = speed * (1 - Math.exp(-a * 2.4));
                item(g, art, e.src[i % e.src.length], 960 + Math.cos(angle) * (90 + far), 540 + Math.sin(angle) * (50 + far * 0.72) + e.fall * a * a,
                    size * mix(0.4, 1, seg(a, 0, 0.35)), e.spin ? turn + spin * a : turn * 0.15, seg(a, 0, 0.08) * (1 - seg(a, e.life * 0.45, e.life)));
            }
        },
        flock: function (g, art, e, t, random) {
            var picture = art[e.src], h = picture.height / e.frames;
            for (var i = 0; i < e.count; i++) {
                var angle = TURN * (i + random(0.1, 0.9)) / e.count, speed = random(e.speed[0], e.speed[1]), size = random(e.size[0], e.size[1]), phase = random(0, 4);
                var a = t - e.at - random(0, 0.3);
                if (a <= 0) continue;
                var far = 60 + speed * a * (0.55 + 0.45 * a), wide = size * mix(0.25, 1, seg(a, 0, 0.8)), tall = wide * h / picture.width;
                g.globalAlpha = seg(a, 0, 0.12);
                g.save();
                g.translate(960 + Math.cos(angle) * far, 540 + Math.sin(angle) * far * 0.62 - 40 * a + 16 * Math.sin(a * 9 + phase));
                g.rotate(0.35 * Math.cos(angle) * Math.sin(angle) + 0.12 * Math.sin(a * 5 + phase));
                g.drawImage(picture, 0, Math.floor(a * e.flaps * e.frames / 2 + phase) % e.frames * h, picture.width, h, -wide / 2, -tall / 2, wide, tall);
                g.restore();
            }
        },
        fireworks: function (g, art, e, t, random) {
            e.shots.forEach(function (shot, n) {
                var at = shot[0], x = shot[1], y = shot[2], k = shot[3], a = t - at, rays = [], light, i;
                var one = e.colors[n % e.colors.length], two = e.colors[(n + 1) % e.colors.length];
                for (i = 0; i < 46; i++) rays.push([TURN * (i + random(-0.3, 0.3)) / 46, random(0.35, 1), random(0, 1)]);
                var up = seg(t, at - 0.55, at);
                g.globalAlpha = 1;
                if (up > 0 && up < 1) {
                    var head = mix(1080, y, 1 - Math.pow(1 - up, 2));
                    light = g.createLinearGradient(0, head, 0, head + 90);
                    light.addColorStop(0, see(one, 0.8 * (1 - up * 0.6)));
                    light.addColorStop(1, see(one, 0));
                    g.fillStyle = light;
                    g.fillRect(x - 1.6, head, 3.2, 90);
                }
                if (a <= 0 || a > 1.9) return;
                if (a < 0.45) {
                    var r = 330 * k;
                    light = g.createRadialGradient(x, y, 0, x, y, r);
                    light.addColorStop(0, see(one, 0.55 * (1 - a / 0.45)));
                    light.addColorStop(1, see(one, 0));
                    g.fillStyle = light;
                    g.fillRect(x - r, y - r, 2 * r, 2 * r);
                }
                var before = Math.max(0, a - 0.13), far = 1 - Math.exp(-a * 3.1), near = 1 - Math.exp(-before * 3.1), fade = 1 - seg(a, 0.75, 1.9);
                g.lineCap = 'round';
                g.lineWidth = 3.4 * k;
                rays.forEach(function (ray) {
                    var reach = 250 * k * ray[1], c = Math.cos(ray[0]) * reach, s = Math.sin(ray[0]) * reach;
                    var x1 = x + c * far, y1 = y + s * far + 42 * a * a, alpha = fade * (a > 0.8 ? 0.45 + 0.55 * Math.sin(a * 34 + ray[2] * 40) : 1);
                    g.globalAlpha = cl(alpha);
                    g.strokeStyle = ray[1] > 0.72 ? one : two;
                    g.beginPath();
                    g.moveTo(x + c * near, y + s * near + 42 * before * before);
                    g.lineTo(x1, y1);
                    g.stroke();
                    g.globalAlpha = cl(alpha * 0.8);
                    g.fillStyle = '#fff';
                    g.beginPath();
                    g.arc(x1, y1, 2 * k, 0, TURN);
                    g.fill();
                });
            });
        }
    };

    // ---------- The logo, in the units of its own drawing ----------

    var RING = { x: 139, y: 172, rx: 178, ry: 46, c: Math.cos(-29 * RAD), s: Math.sin(-29 * RAD), wide: 28 };

    function onRing(angle, aside) {
        var x = (RING.rx + aside) * Math.cos(angle * RAD), y = (RING.ry + aside) * Math.sin(angle * RAD);
        return [RING.x + x * RING.c - y * RING.s, RING.y + x * RING.s + y * RING.c];
    }

    function swoosh(from, to, thickest, end) { // part of the ring, thin at both ends
        var path = new Path2D(), other = [], i;
        if (end <= 0.002) return path;
        for (i = 0; i <= 60; i++) {
            var u = i / 60 * end, p = u < thickest ? u / thickest : (1 - u) / (1 - thickest);
            var half = RING.wide * Math.sin(p * Math.PI / 2) / 2, angle = from + (to - from) * u, a = onRing(angle, half);
            if (i) path.lineTo(a[0], a[1]); else path.moveTo(a[0], a[1]);
            other.push(onRing(angle, -half));
        }
        for (i = 60; i >= 0; i--) path.lineTo(other[i][0], other[i][1]);
        path.closePath();
        return path;
    }

    function lengthOf(d) {
        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        return path.getTotalLength();
    }

    function logo(shape, extras) {
        var colors = {}, name;
        for (name in shape.colors) colors[name] = shape.colors[name];
        for (name in extras.colors || {}) colors[name] = extras.colors[name];
        var ring = extras.ring || [colors.accent, colors.accent], beats = extras.beats || [];
        var b = new Path2D(shape.b), counter = new Path2D(shape.counter.path), play = new Path2D(shape.play.path), letters = new Path2D(shape.letters);
        var bLength = lengthOf(shape.b), counterLength = lengthOf(shape.counter.path);
        var random = dice(7), sparks = [], layer = null;
        for (var i = 0; i < 34; i++) {
            sparks.push({ a: random(-75, 20), far: random(60, 230), r: random(1.2, 3.4), wait: random(0.08, 0.26), aside: random(-50, 50) });
        }

        function light(g, x, y, r, stops) {
            var fill = g.createRadialGradient(x, y, 0, x, y, r);
            stops.forEach(function (stop) { fill.addColorStop(stop[0], see(stop[1], stop[2])); });
            g.fillStyle = fill;
            g.fillRect(x - r, y - r, 2 * r, 2 * r);
        }

        function shine(g, path, alpha) { // a soft edge of light
            if (alpha <= 0.01) return;
            g.lineJoin = 'round';
            [34, 22, 11].forEach(function (width) {
                g.globalAlpha = cl(alpha * 0.2);
                g.lineWidth = width;
                g.stroke(path);
            });
            g.globalAlpha = 1;
        }

        function erase(g, path, width) {
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'destination-out';
            g.lineJoin = 'round';
            g.lineWidth = width;
            g.fillStyle = g.strokeStyle = '#000';
            g.fill(path);
            g.stroke(path);
            g.globalCompositeOperation = 'source-over';
        }

        return {
            colors: colors,
            draw: function (g, t, fit, width, height) {
                // Close on the B, then back for the whole name
                var beat = 0;
                beats.forEach(function (at) { if (t >= at) beat = Math.max(beat, Math.exp(-(t - at) * 7)); });
                beat *= 1 - seg(t, 1.6, 1.8);
                var a = io(seg(t, 1.72, 2.45));
                var zoom = fit * mix(1.95 * (1 + 0.05 * seg(t, 0.2, 1.75)), 0.8 * (1 + 0.02 * seg(t, 2.45, 3.2)), a) * (1 + 0.018 * beat);
                var hit = t < 1.78 ? 0 : Math.exp(-(t - 1.78) * 4.2);
                if (!layer || layer.width !== width || layer.height !== height) layer = sheet(width, height);
                var l = layer.getContext('2d');

                function camera(to) { to.setTransform(zoom, 0, 0, zoom, width / 2 - zoom * mix(139, 636, a), height / 2 - zoom * 162); }
                function clean() { l.setTransform(1, 0, 0, 1, 0, 0); l.globalAlpha = 1; l.clearRect(0, 0, width, height); camera(l); }
                function put() { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(layer, 0, 0); g.restore(); }

                g.save();
                camera(g);

                // The lamp
                var lamp = t < 0.18 ? 0 : t < 0.24 ? 0.55 : t < 0.29 ? 0.2 : 1;
                g.globalAlpha = cl(cl(lamp * (0.3 + 0.25 * Math.exp(-Math.max(0, t - 0.29) * 5)) + 0.55 * hit) + 0.35 * beat);
                if (g.globalAlpha > 0) light(g, 136, 162, (330 + 260 * hit) * (1 + 0.22 * beat), [[0, colors.glow, 0.95], [0.35, colors.accent, 0.38], [1, colors.accent, 0]]);

                var r = mix(84, 386, io(seg(t, 1.12, 1.86)));
                var front = swoosh(84, 205, 0.62, cl((r - 84) / 121)), behind = swoosh(-75, 26, 0.5, cl((r - 285) / 101));
                var paint = g.createLinearGradient(-30, 250, 310, 80);
                ring.forEach(function (color, i) { paint.addColorStop(i / (ring.length - 1), color); });

                // The name slides out from behind the B
                var slide = 1 - Math.pow(1 - seg(t, 1.8, 2.52), 4), dot = seg(t, 2.44, 2.72);
                if (slide > 0) {
                    clean();
                    l.save();
                    l.beginPath();
                    l.rect(240, -60, 1500, 500);
                    l.clip();
                    l.save();
                    l.translate(shape.lettersAt - (1 - slide) * 1090, 0);
                    l.fillStyle = colors.letters;
                    l.fill(letters, 'evenodd');
                    l.restore();
                    if (t > 2.5 && t < 3.15) {
                        var x = mix(60, 1400, io(seg(t, 2.5, 3.15))), gleam = l.createLinearGradient(x, 0, x + 170, 50);
                        gleam.addColorStop(0, see(colors.glow, 0));
                        gleam.addColorStop(0.5, see(colors.glow, 0.95));
                        gleam.addColorStop(1, see(colors.glow, 0));
                        l.globalCompositeOperation = 'source-atop';
                        l.fillStyle = gleam;
                        l.fillRect(x, 0, 170, 330);
                        l.globalCompositeOperation = 'source-over';
                    }
                    if (dot) {
                        l.fillStyle = colors.accent;
                        l.beginPath();
                        l.arc(shape.lettersAt + shape.dot[0], shape.dot[1], shape.dot[2] * Math.max(0, back(out(dot))), 0, TURN);
                        l.fill();
                    }
                    l.restore();
                    erase(l, behind, 12);
                    put();
                }

                // The B, first as a line
                var line = io(seg(t, 0.58, 1.2)), solid = out(seg(t, 0.98, 1.3)), trace = t < 0.58 ? 0 : 1 - seg(t, 1.2, 1.4);
                if (line > 0) {
                    clean();
                    if (solid > 0) {
                        l.globalAlpha = solid;
                        l.fillStyle = colors.letters;
                        l.fill(b);
                        erase(l, counter, 7.4);
                    }
                    if (trace > 0) {
                        l.globalAlpha = trace;
                        l.strokeStyle = colors.letters;
                        l.lineCap = 'round';
                        l.lineWidth = 5;
                        l.setLineDash([bLength, bLength]);
                        l.lineDashOffset = bLength * (1 - line);
                        l.stroke(b);
                        l.setLineDash([counterLength, counterLength]);
                        l.lineDashOffset = counterLength * (1 - line);
                        l.stroke(counter);
                        l.setLineDash([]);
                    }
                    erase(l, front, 12);
                    put();
                }

                // The play button
                if (lamp) {
                    var size = mix(0.55, 1, back(out(seg(t, 0.18, 0.55))));
                    g.save();
                    g.translate(139 * (1 - size), 162 * (1 - size));
                    g.scale(size, size);
                    g.strokeStyle = g.fillStyle = colors.accent;
                    shine(g, play, 0.55 * lamp + hit);
                    g.globalAlpha = lamp;
                    g.lineWidth = shape.play.edge;
                    g.lineJoin = 'round';
                    g.fill(play);
                    g.stroke(play);
                    g.restore();
                }

                // The ring goes around once
                var glowing = cl((t > 1.12 ? 0.5 : 0) * (1 - seg(t, 1.9, 2.6)) + hit * 0.6);
                var head = onRing(r, 0), on = t > 1.12 && t < 1.95 ? 1 - seg(t, 1.82, 1.95) : 0, hidden = r > 205 && r <= 386;
                var spark = function (to) {
                    to.globalAlpha = on;
                    light(to, head[0], head[1], 46, [[0, colors.accent, 1], [0.4, colors.accent, 0.5], [1, colors.accent, 0]]);
                    to.fillStyle = colors.spark;
                    to.beginPath();
                    to.arc(head[0], head[1], 10, 0, TURN);
                    to.fill();
                    to.globalAlpha = 1;
                };
                if (r > 205) {
                    clean();
                    l.fillStyle = l.strokeStyle = paint;
                    shine(l, behind, glowing);
                    l.fill(behind);
                    if (on && hidden) spark(l);
                    erase(l, b, 12);
                    put();
                }
                g.globalAlpha = 1;
                g.fillStyle = g.strokeStyle = paint;
                shine(g, front, glowing);
                g.fill(front);
                if (on && !hidden) spark(g);

                g.fillStyle = colors.glow;
                sparks.forEach(function (it) {
                    var u = t - 1.62 - it.wait;
                    if (u < 0 || u > 0.85) return;
                    var from = onRing(it.a, 0), k = 1 - Math.exp(-u * 3);
                    g.globalAlpha = cl(1 - u / 0.85) * 0.9;
                    g.beginPath();
                    g.arc(from[0] + k * it.far, from[1] + it.aside * k - 14 * k + 70 * u * u, it.r, 0, TURN);
                    g.fill();
                });
                g.restore();
                g.globalAlpha = 1;
            }
        };
    }

    // ---------- Loading ----------

    function read(path) {
        return new Promise(function (done, fail) {
            var request = new XMLHttpRequest();
            request.open('GET', app.base + path);
            request.onload = function () {
                try {
                    if (request.status !== 200) throw new Error(path + ' answered ' + request.status);
                    done(JSON.parse(request.responseText));
                } catch (e) { fail(e); }
            };
            request.onerror = function () { fail(new Error('could not load ' + path)); };
            request.send();
        });
    }

    function picture(url) {
        return new Promise(function (done, fail) {
            var image = new Image();
            image.onload = function () { done(image); };
            image.onerror = function () { fail(new Error('could not load ' + url)); };
            image.src = url;
        });
    }

    function gather(id) { // everything for one look, or the everyday one
        var folder = id ? 'seasons/' + id + '/tv/' : 'tv/everyday/';
        return Promise.all([read('tv/everyday/intro.json'), read(folder + 'intro-extras.json')]).then(function (files) {
            var extras = files[1], art = {}, names = [];
            var around = (extras.effects || []).filter(function (e) { return effects[e.type] || e.type === 'orbit'; });
            around.forEach(function (e) {
                [].concat(e.src || []).forEach(function (name) {
                    if (name.charAt(0) !== '#' && names.indexOf(name) < 0) names.push(name);
                });
            });
            return Promise.all(names.map(function (name) {
                return picture(app.base + folder + name).then(function (image) { art[name] = image; });
            })).then(function () {
                return { logo: logo(files[0], extras), effects: around, art: art, sound: app.base + folder + files[0].sounds.start };
            });
        });
    }

    // ---------- Showing ----------

    function painter(canvas, show) {
        var g = canvas.getContext('2d'), colors = show.logo.colors, edge = blend(colors.background, colors.warmth, 0.22);
        var orbits = show.effects.map(function (e, i) { return e.type === 'orbit' ? specks(e, dice(1009 * (i + 1))) : null; });
        return function (t) {
            var w = canvas.width, h = canvas.height;
            var cover = Math.max(w / 1920, h / 1080), fit = Math.min(cover, w / 1150); // the name has to fit on a phone
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.globalAlpha = 1;
            g.fillStyle = colors.background;
            g.fillRect(0, 0, w, h);
            g.setTransform(0.62 * w, 0, 0, 0.7 * h, w / 2, h / 2);
            g.globalAlpha = seg(t, 0.18, 0.8);
            var warm = g.createRadialGradient(0, 0, 0, 0, 0, 1);
            warm.addColorStop(0, colors.warmth);
            warm.addColorStop(0.6, edge);
            warm.addColorStop(1, colors.background);
            g.fillStyle = warm;
            g.fillRect(-1, -1, 2, 2);

            // Scenery stands on the bottom edge, and on a phone all of it has to fit. The rest is around the logo.
            var land = w < h ? w / 1700 : cover;
            show.effects.forEach(function (e, i) {
                if (e.type === 'image' || e.type === 'run') g.setTransform(land, 0, 0, land, (w - 1920 * land) / 2, h - 1080 * land);
                else g.setTransform(cover, 0, 0, cover, (w - 1920 * cover) / 2, (h - 1080 * cover) / 2);
                if (orbits[i]) orbits[i](g, t, seg(t, e.from || 0, (e.from || 0) + 1.2));
                else effects[e.type](g, show.art, e, t, dice(1009 * (i + 1)));
            });
            g.setTransform(1, 0, 0, 1, 0, 0);
            show.logo.draw(g, t, fit, w, h);
        };
    }

    function sized(canvas, most) { // sharp, but never more dots than the device can keep up with
        var w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
        var k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(most / (w * h)));
        var width = Math.round(w * k), height = Math.round(h * k);
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
    }

    function dotsFor() { // TVs in a browser are slow
        return /Web0S|Tizen|SMART-TV/i.test(navigator.userAgent) ? 1280 * 720 : 1920 * 1080;
    }

    function pageIsReady() {
        return !!document.querySelector('.page:not(.hide), .mainAnimatedPage:not(.hide)');
    }

    function quiet() {
        try { return localStorage.getItem('betts-sound') === 'off'; } catch (e) { return false; }
    }

    function play(coming, options) {
        var cover = document.createElement('div'), canvas = document.createElement('canvas');
        cover.className = 'betts-intro';
        cover.setAttribute('aria-hidden', 'true');
        cover.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483000;background:#000;opacity:1;cursor:none';
        canvas.style.cssText = 'display:block;width:100%;height:100%';
        cover.appendChild(canvas);
        document.documentElement.appendChild(cover);
        app.introPlaying = true;

        var sound = null, ended = false, removed = false;

        function finish(seconds) {
            if (ended) return;
            ended = true;
            cover.style.transition = 'opacity ' + seconds + 's ease-in-out';
            cover.style.opacity = '0';
            var steps = 0, hush = sound && setInterval(function () {
                sound.volume = VOLUME * Math.max(0, 1 - ++steps / 10);
                if (steps >= 10) { sound.pause(); clearInterval(hush); }
            }, seconds * 100);
            setTimeout(function () {
                removed = true;
                if (cover.parentNode) cover.parentNode.removeChild(cover);
                window.removeEventListener('keydown', skip, true);
                app.introPlaying = false;
                document.dispatchEvent(new Event('betts-intro-end'));
                if (options.then) options.then();
            }, seconds * 1000 + 50);
        }

        function skip(event) { // and don't press what is underneath
            event.preventDefault();
            event.stopImmediatePropagation();
            finish(0.25);
        }
        ['mousedown', 'touchstart', 'click'].forEach(function (kind) { cover.addEventListener(kind, skip, { passive: false }); });
        window.addEventListener('keydown', skip, true);

        var late = setTimeout(function () { finish(0.4); }, LOAD_MS);
        coming.then(function (show) {
            clearTimeout(late);
            if (!show) finish(0.3);
            if (ended) return;
            var paint = painter(canvas, show), start = 0, last = 0, frames = [];

            function frame(now) {
                if (removed) return;
                if (!start) start = now;
                var t = (now - start) / 1000;
                if (last && !document.hidden && !options.film) {
                    // The middle one counts: a few long ones are only the page loading underneath
                    frames.push(now - last);
                    if (frames.length === 15) {
                        frames.sort(function (a, b) { return a - b; });
                        if (frames[7] > SLOW_FRAME) { options.slow(); finish(0.4); }
                        frames = [];
                    }
                }
                last = now;
                sized(canvas, dotsFor());
                try { paint(t); } catch (e) {
                    console.warn('[Betts.TV] the startup animation stopped', e);
                    finish(0.2);
                    return;
                }
                if (t > LEAVE_AT && (t > STAY_AT_MOST || pageIsReady() || options.film)) finish(0.7);
                requestAnimationFrame(frame);
            }

            function go() { requestAnimationFrame(frame); }
            if (quiet()) { go(); return; }
            sound = new Audio(show.sound);
            sound.volume = VOLUME;
            // Browsers only allow this on websites that someone uses with sound, and in TV apps
            var allowed = sound.play(), gone = false;
            var once = function () { if (!gone) { gone = true; go(); } };
            if (allowed && allowed.then) {
                allowed.then(once, function () { sound = null; once(); });
                setTimeout(once, 400);
            } else once();
        }, function (e) {
            clearTimeout(late);
            console.warn('[Betts.TV] no startup animation', e);
            finish(0.3);
        });
    }

    // For the preview page: plays a look by name, or "everyday"
    app.playIntro = function (id, then) {
        play(gather(id === 'everyday' ? '' : id), { then: then, film: true, slow: function () {} });
    };
    // For the tests and films: one moment on a canvas
    app.introFrame = function (id, canvas) {
        return gather(id === 'everyday' ? '' : id).then(function (show) { return painter(canvas, show); });
    };

    // ---------- The everyday sign-in page ----------

    // Slower specks behind "Who's watching?", as on the TV. Runs until the function it returns is called.
    app.everydayScene = function (host) {
        var canvas = document.createElement('canvas'), stopped = false;
        host.className += ' betts-specks';
        host.appendChild(canvas);
        read('tv/everyday/look.json').then(function (look) {
            var piece = look.signin.filter(function (e) { return e.type === 'orbit'; })[0];
            if (!piece || stopped) return;
            var draw = specks(piece, dice(24)), g = canvas.getContext('2d'), start = 0, last = 0;
            var frame = function (now) {
                if (stopped) return;
                requestAnimationFrame(frame);
                if (now - last < 30) return; // slow movement doesn't need more
                last = now;
                if (!start) start = now;
                sized(canvas, 1280 * 720);
                var w = canvas.width, h = canvas.height, k = Math.max(w / 1920, h / 1080);
                g.setTransform(1, 0, 0, 1, 0, 0);
                g.clearRect(0, 0, w, h);
                g.setTransform(k, 0, 0, k, (w - 1920 * k) / 2, (h - 1080 * k) / 2);
                draw(g, (now - start) / 1000, seg((now - start) / 1000, 0, piece.fadeIn || 1));
            };
            requestAnimationFrame(frame);
        }).catch(function (e) { console.warn('[Betts.TV] no specks', e); });
        return function () { stopped = true; };
    };

    // ---------- Once for everyone who opens the website ----------

    var SLOW_DAYS = 7;
    var asked = (/[?&]intro=(again|off)\b/.exec(location.search) || [])[1];

    function wanted() {
        if (app.preview || asked === 'off' || document.hidden) return false;
        if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
        if (asked === 'again') return true;
        try {
            if (sessionStorage.getItem('betts-intro')) return false; // a refresh
            if (Date.now() - localStorage.getItem('betts-intro-slow') < SLOW_DAYS * 864e5) return false;
            sessionStorage.setItem('betts-intro', 'seen');
        } catch (e) { return false; } // it would come back on every refresh
        return true;
    }

    if (wanted()) {
        play(Promise.all([read('settings.json'), read('seasons.json')]).then(function (files) {
            if (files[0].intro && files[0].intro.website === false) return null;
            var season = app.pick ? app.pick(new Date(), files[1].seasons) : null;
            return gather(season ? season.id : '');
        }), {
            slow: function () {
                try { localStorage.setItem('betts-intro-slow', Date.now()); } catch (e) { /* tries again next time */ }
            }
        });
    }
})();
