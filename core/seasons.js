// Betts.TV seasons: reads seasons.json, works out today's season, and loads only that one.
//
// A season is a folder in /seasons with:
//   season.css   its look
//   season.js    optional, for anything that moves or changes (see newyear)
(function () {
    'use strict';

    var app = window.BettsTV;
    if (!app || !app.base || window.BettsSeasons) return;
    window.BettsSeasons = true;

    var CHECK_MS = 250;
    var list = [];          // from seasons.json
    var current = null;     // the season on show, or null for the everyday theme
    var parts = {};         // what each season.js provided, by id
    var sheet = null;       // the season's styles, once they have arrived
    var stage = null;       // { page, season, host, stop } while a sign-in scene is running
    var tune = null;
    var muted = false;
    try { muted = localStorage.getItem('betts-sound') === 'off'; } catch (e) { /* storage can be blocked */ }

    // ---------- For season.js files ----------

    app.season = function (id, make) {
        parts[id] = make({
            loginPage: loginPage,
            watching: watching,
            reduced: reduced,
            tv: function () { return document.documentElement.classList.contains('layout-tv'); }
        });
    };

    function loginPage() {
        return /^#\/login/.test(location.hash) ? document.querySelector('#loginPage:not(.hide)') : null;
    }

    function watching() { // a video, or anything else that fills the screen
        return document.documentElement.classList.contains('transparentDocument') || !!document.querySelector('.videoPlayerContainer');
    }

    function reduced() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function read(url, then) {
        var request = new XMLHttpRequest();
        request.open('GET', url);
        request.onload = function () {
            if (request.status === 200) then(request.responseText);
            else console.warn('[Betts.TV] could not load ' + url);
        };
        request.send();
    }

    // ---------- Choosing ----------

    // Holidays that move: "around" counts days before and after one of these
    var moving = {
        easter: function (year) { // the calendar rule for the first Sunday after the first full moon of spring
            var a = year % 19, b = Math.floor(year / 100), c = year % 100;
            var d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
            var e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - c % 4) % 7;
            var f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
            return new Date(year, Math.floor(f / 31) - 1, f % 31 + 1);
        },
        thanksgiving: function (year) { // the fourth Thursday of November
            return new Date(year, 10, 22 + (11 - new Date(year, 10, 1).getDay()) % 7);
        }
    };

    function shows(now, season) {
        var around = season.around;
        if (!around || !moving[around.day]) return within(now, season.from, season['website-to'] || season.to);
        var day = moving[around.day](now.getFullYear());
        var days = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())) / 864e5);
        return days >= around.from && days <= around.to;
    }

    function within(now, from, to) {
        var day = (now.getMonth() + 1) * 100 + now.getDate();
        var a = from[0] * 100 + from[1];
        var b = to[0] * 100 + to[1];
        return a <= b ? day >= a && day <= b : day >= a || day <= b; // the second half crosses New Year
    }

    function pick(now, seasons) {
        var asked = /[?&]season=([\w-]+)/.exec(location.search);
        for (var i = 0; i < seasons.length; i++) {
            var s = seasons[i];
            if (asked ? asked[1] === s.id : s.on && shows(now, s)) return s;
        }
        return null;
    }

    function choose() {
        var next = pick(new Date(), list);
        if ((next && next.id) !== (current && current.id)) {
            leave();
            current = next;
            if (next) enter(next);
        }
        // Stay last, so the season wins over the everyday theme
        if (sheet && document.body.lastElementChild !== sheet) document.body.appendChild(sheet);
    }

    function enter(season) {
        // Added as text rather than a stylesheet link: moving a link makes the browser
        // load it again, which would leave the page unstyled for a moment
        var folder = app.base + 'seasons/' + season.id + '/';
        read(folder + 'season.css', function (css) {
            if (current !== season) return; // the date moved on while this was loading
            sheet = document.createElement('style');
            sheet.setAttribute('data-season', season.id);
            sheet.textContent = css.replace(/url\((?!["']?(?:data:|https?:))["']?([^"')]+)["']?\)/g, 'url("' + folder + '$1")');
            document.body.appendChild(sheet);
        });
        if (season.script && !parts[season.id]) {
            var script = document.createElement('script');
            script.src = folder + 'season.js';
            document.head.appendChild(script);
        }
    }

    function leave() {
        if (!current) return;
        endStage();
        stopTune();
        var card = document.querySelector('.betts-greeting');
        if (card) card.parentNode.removeChild(card);
        var part = parts[current.id];
        if (part && part.leave) part.leave();
        if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
        sheet = null;
    }

    // ---------- Sign-in scene ----------

    function endStage() {
        if (!stage) return;
        stage.stop();
        if (stage.host.parentNode) stage.host.parentNode.removeChild(stage.host);
        stage = null;
    }

    function setStage() {
        var page = loginPage();
        var part = current && parts[current.id];
        var scene = current ? sheet && part && part.scene : !reduced() && app.everydayScene; // scenes measure the page, so styles come first
        var wanted = page && scene;
        if (stage && (!wanted || stage.page !== page || stage.season !== current)) endStage();
        if (!wanted || stage) return;
        var host = document.createElement('section');
        host.className = 'betts-scene';
        host.setAttribute('aria-hidden', 'true');
        page.insertBefore(host, page.firstChild);
        stage = { page: page, season: current, host: host, stop: function () {} };
        try {
            stage.stop = scene(host);
        } catch (e) {
            console.warn('[Betts.TV] the scene could not start', e); // the plain background still shows
        }
    }

    // ---------- Greeting and music ----------

    function stopTune() {
        if (tune) tune.pause();
        tune = null;
    }

    function play() {
        if (!tune || muted || !tune.paused || app.introPlaying) return; // the startup animation has its own sound
        var started = tune.play();
        if (started && started.catch) started.catch(function () { /* waits for the first click */ });
    }

    function drawSound(button) {
        var label = muted ? 'Turn music on' : 'Turn music off';
        button.setAttribute('aria-label', label);
        button.title = label;
        button.firstChild.className = 'material-icons ' + (muted ? 'volume_off' : 'volume_up');
    }

    function soundButton() {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'betts-sound';
        button.appendChild(document.createElement('span'));
        button.addEventListener('click', function (event) {
            event.stopPropagation();
            muted = !(muted || (tune && tune.paused)); // if it is silent for any reason, this turns it on
            try { localStorage.setItem('betts-sound', muted ? 'off' : 'on'); } catch (e) { /* not saved */ }
            if (muted && tune) tune.pause(); else play();
            drawSound(button);
        });
        drawSound(button);
        return button;
    }

    function greet() {
        var page = loginPage();
        if (!page || !current || !sheet) { stopTune(); return; }
        var home = page.querySelector('.loginDisclaimerContainer');
        if (home && !home.querySelector('.betts-greeting') && current.greeting) {
            var card = document.createElement('div');
            card.className = 'betts-greeting';
            var hello = document.createElement('span');
            hello.className = 'betts-hello';
            hello.textContent = current.greeting;
            card.appendChild(hello);
            var part = parts[current.id];
            if (current.script && !part) return; // wait until season.js has arrived
            if (part && part.greeting) part.greeting(card);
            if (current.music) card.appendChild(soundButton());
            home.appendChild(card);
        }
        if (current.music && !tune) {
            tune = new Audio(app.base + 'seasons/' + current.id + '/' + current.music);
            tune.loop = true;
            play();
        }
    }

    // Browsers block sound until someone clicks or presses a key
    ['click', 'keydown'].forEach(function (kind) {
        document.addEventListener(kind, function (event) {
            if (event.target && event.target.closest && event.target.closest('.betts-sound')) return;
            if (loginPage()) play();
        }, true);
    });

    document.addEventListener('betts-intro-end', function () {
        if (loginPage()) play();
    });

    // ---------- Running ----------

    function tick() {
        if (document.hidden) return; // nobody is looking
        choose();
        setStage();
        greet();
        var part = current && parts[current.id];
        if (sheet && part && part.tick) part.tick();
    }

    app.pick = pick; // for intro.js and the tests
    app.seasonNow = function () { return current && current.id; };

    read(app.base + 'seasons.json', function (text) {
        try {
            list = JSON.parse(text).seasons;
        } catch (e) {
            console.warn('[Betts.TV] seasons.json is not valid', e);
            return;
        }
        tick();
        setInterval(tick, CHECK_MS);
    });

    // The live start.js also starts the beta, and an older one doesn't know every part yet
    ['core/intro.js', 'core/drift.js'].forEach(function (path) {
        if (app.parts && app.parts.indexOf(path) >= 0) return;
        var script = document.createElement('script');
        script.src = app.base + path + '?' + Math.floor(Date.now() / 600000);
        script.async = false;
        document.head.appendChild(script);
    });
})();
