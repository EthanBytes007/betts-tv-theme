// The B logo in the browser tab, and on the home screen of a phone.
(function () {
    'use strict';

    var base = window.BettsTV.base + 'icons/';
    var icons = [
        { rel: 'icon', type: 'image/png', sizes: '48x48', href: base + 'tab-48.png' },
        { rel: 'icon', type: 'image/svg+xml', sizes: 'any', href: base + 'tab.svg' },
        { rel: 'apple-touch-icon', href: base + 'home-180.png' }
    ];
    var any = 'link[rel~="icon"], link[rel^="apple-touch-icon"]';
    var corrections = 0;

    function isRight() {
        var links = document.querySelectorAll(any);
        return links.length === icons.length && icons.every(function (icon, i) { return links[i].getAttribute('href') === icon.href; });
    }

    function apply() {
        // Jellyfin's own icons, and those of an older script, would win otherwise
        if (isRight() || corrections++ > 20) return;
        document.querySelectorAll(any).forEach(function (link) { link.remove(); });
        icons.forEach(function (icon) {
            var link = document.createElement('link');
            Object.keys(icon).forEach(function (name) { link.setAttribute(name, icon[name]); });
            document.head.appendChild(link);
        });
    }

    apply();
    new MutationObserver(apply).observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
})();
