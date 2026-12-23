// Betts.TV loader. Paste this into Dashboard > JS Injector and tick Enabled.
// To update the theme, change VERSION to a newer release and save.
// To turn everything off, untick Enabled.
(function () {
    'use strict';

    var VERSION = 'v1.0.0';

    if (window.BettsTV) return;
    var base = 'https://cdn.jsdelivr.net/gh/EthanBytes007/betts-tv-theme@' + VERSION + '/';
    window.BettsTV = { base: base, version: VERSION };

    ['core/seasons.js', 'core/banner.js'].forEach(function (path) {
        var script = document.createElement('script');
        script.src = base + path;
        script.async = false;
        script.onerror = function () { // the everyday theme still works without it
            console.warn('[Betts.TV] could not load ' + path);
        };
        document.head.appendChild(script);
    });
})();
