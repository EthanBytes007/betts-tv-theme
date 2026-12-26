// Betts.TV starts here. The one line in Jellyfin's JS Injector loads this file, and everything
// else comes from this repository, so nothing in Jellyfin needs changing again.
(function () {
    'use strict';

    if (window.BettsTV) return;
    var from = document.currentScript && document.currentScript.src;
    var base = from ? from.replace(/start\.js.*$/, '') : 'https://ethanbytes007.github.io/betts-tv-theme/';
    window.BettsTV = { base: base };

    // A new address every ten minutes, so browsers don't hold on to an old copy
    var fresh = '?' + Math.floor(Date.now() / 600000);
    ['core/labels.js', 'core/seasons.js', 'core/banner.js'].forEach(function (path) {
        var script = document.createElement('script');
        script.src = base + path + fresh;
        script.async = false;
        script.onerror = function () { // the everyday theme still works without it
            console.warn('[Betts.TV] could not load ' + path);
        };
        document.head.appendChild(script);
    });
})();
