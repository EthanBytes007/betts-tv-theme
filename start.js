// Betts.TV starts here. The one line in Jellyfin's JS Injector loads this file, and everything
// else comes from this repository, so nothing in Jellyfin needs changing again.
(function () {
    'use strict';

    if (window.BettsTV) return;
    var from = document.currentScript && document.currentScript.src;
    var base = from ? from.replace(/start\.js.*$/, '') : 'https://ethanbytes007.github.io/betts-tv-theme/';

    // A new address every ten minutes, so browsers don't hold on to an old copy
    var fresh = '?' + Math.floor(Date.now() / 600000);

    // ?betts=beta shows this browser the beta until ?betts=normal. Nobody else sees it.
    var asked = /[?&]betts=(beta|normal)\b/.exec(location.search);
    var beta = !!asked && asked[1] === 'beta';
    try {
        if (asked) localStorage.setItem('betts-channel', asked[1]);
        else beta = localStorage.getItem('betts-channel') === 'beta';
    } catch (e) { /* only this page, then */ }
    if (beta) {
        base += 'beta/';
        console.info('[Betts.TV] showing the beta');
        var dress = function () { // after the everyday theme, which Jellyfin loads by itself
            var sheet = document.createElement('style');
            sheet.setAttribute('data-betts', 'beta');
            sheet.textContent = '@import url("' + base + 'theme/betts-tv.css' + fresh + '");';
            document.body.appendChild(sheet);
        };
        if (document.body) dress(); else document.addEventListener('DOMContentLoaded', dress);
    }
    // The beta's own list can be longer than this one, see the end of core/seasons.js
    var parts = ['core/icon.js', 'core/labels.js', 'core/seasons.js', 'core/intro.js', 'core/drift.js', 'core/banner.js'];
    window.BettsTV = { base: base, parts: parts };

    parts.forEach(function (path) {
        var script = document.createElement('script');
        script.src = base + path + fresh;
        script.async = false;
        script.onerror = function () { // the everyday theme still works without it
            console.warn('[Betts.TV] could not load ' + path);
        };
        document.head.appendChild(script);
    });
})();
