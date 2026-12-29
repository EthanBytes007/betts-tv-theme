// Betts.TV banner: shows newly added movies and shows at the top of the home screen.
// Loaded by start.js. Its settings are in settings.json, which the TV app reads too.
//
// Each person only sees titles from libraries they can open. The list comes from
// Jellyfin's own "recently added" feed for whoever is signed in, so library access
// and parental ratings are enforced by the server, not by this script.
(function () {
    'use strict';

    // From settings.json. These are used if it can't be read.
    var COUNT = 8;             // how many titles to show
    var SECONDS = 9;           // seconds per title
    var REFRESH_MINUTES = 10;  // how often to look for new titles
    var HOLD_SECONDS = 25;     // how long a title waits for someone who is on it
    var settings = {};
    var ready = false;         // the settings have arrived, or aren't coming

    if (window.BettsBanner) return;
    window.BettsBanner = true;

    var root = null;      // the banner on the page
    var items = [];       // what is on show: any special slide, then the titles
    var titles = [];      // the newly added titles
    var special = null;   // a seasonal slide, if the current season has one
    var stopArt = null;
    var index = 0;
    var owner = '';       // server and user the current list belongs to
    var loadedAt = 0;
    var request = 0;      // ignores answers that arrive after a user change
    var loading = false;
    var watched = false;  // a video played since the last look
    var paused = false;
    var hovering = false;
    var hoveredAt = 0;
    var touchedAt = 0;    // last time a key was pressed
    var away = false;     // another page was in front
    var again = 0;        // when to look once more after a video
    var elapsed = 0;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var CSS = [
        'html.betts-banner-live #indexPage.betts-banner-on,html.betts-banner-live #homeTab.betts-banner-on{padding-top:0!important;margin-top:0!important}',
        'html.betts-banner-live .MuiAppBar-root+[aria-hidden="true"]{height:0!important;margin-bottom:0!important}',
        '.betts-banner{position:relative;height:66vh;min-height:430px;max-height:800px;margin-bottom:.6em;overflow:hidden;color:#fff;outline:0}',
        '.betts-banner-art{position:absolute;top:0;right:0;bottom:0;left:0;overflow:hidden;-webkit-mask-image:linear-gradient(#000 62%,transparent);mask-image:linear-gradient(#000 62%,transparent)}',
        '.betts-banner-img{position:absolute;top:0;right:0;bottom:0;left:0;background:center 22%/cover no-repeat;opacity:0;transition:opacity 1s ease}',
        '.betts-banner-img.is-on{opacity:1}',
        '.betts-banner-shade{position:absolute;top:0;right:0;bottom:0;left:0;background:linear-gradient(rgba(0,0,0,.45),transparent 26%),linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.45) 40%,transparent 72%)}',
        '.betts-banner-body{position:absolute;right:3.3%;bottom:3.6em;left:3.3%;max-width:42em;margin:0!important}',
        '.betts-banner-tag{display:table;max-width:100%;box-sizing:border-box;overflow:hidden;margin:0 0 .5em;padding:.32em .85em;border-radius:99px;background:rgba(255,255,255,.2);font-size:calc(.86em * var(--betts-label,2));font-weight:600;line-height:1.3;white-space:nowrap}',
        '.betts-banner-logo{display:block;width:26em;max-width:70%;height:7.5em;margin:0 0 .9em;background:left bottom/contain no-repeat;filter:drop-shadow(0 4px 18px rgba(0,0,0,.6))}',
        '.betts-banner-title{margin:0 0 .3em;font-size:3em;font-weight:700;line-height:1.08;letter-spacing:-.03em;text-shadow:0 2px 24px rgba(0,0,0,.5)}',
        '.betts-banner-meta{margin:0 0 .6em;font-weight:600;color:rgba(255,255,255,.86)}',
        '.betts-banner-text{display:-webkit-box;max-height:4.5em;margin:0 0 1.2em;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-height:1.5;color:rgba(255,255,255,.86)}',
        '.betts-banner-actions .betts-btn{display:inline-block;box-sizing:border-box;margin:0 .7em 0 0;padding:.78em 1.7em;border:0;border-radius:12px;background:rgba(255,255,255,.2);color:#fff;font:inherit;font-weight:600;line-height:1.35;text-decoration:none;cursor:pointer}',
        '.betts-banner-actions .betts-btn-main{background:var(--tv-accent,#fff);color:var(--tv-on-accent,#000)}',
        '.betts-banner-actions .betts-btn:hover{opacity:.86}',
        '.betts-banner-nav{position:absolute;right:3.3%;bottom:3.6em;display:flex;align-items:center}',
        '.betts-dot,.betts-pause{margin:0;padding:.5em .28em;border:0;background:none;color:#fff;font:inherit;cursor:pointer}',
        '.betts-dot span{display:block;width:.6em;height:.6em;border-radius:99px;background:rgba(255,255,255,.45);transition:width .3s,background .3s}',
        '.betts-dot[aria-current="true"] span{width:1.7em;background:#fff}',
        '.betts-pause{margin-left:.5em;padding:.4em}',
        '.betts-pause .material-icons{display:block;font-size:1.35em}',
        '.betts-banner button:focus,.betts-banner a:focus{outline:0}',
        '.layout-tv .betts-banner button:focus,.layout-tv .betts-banner a:focus,.betts-banner button.betts-key:focus,.betts-banner a.betts-key:focus{box-shadow:0 0 0 3px #000,0 0 0 6px #fff}',
        '.betts-dot:focus,.betts-pause:focus{border-radius:99px}',
        '@media (max-width:50em){.betts-banner{height:74vh;max-height:640px}.betts-banner-shade{background:linear-gradient(rgba(0,0,0,.45),transparent 30%),linear-gradient(transparent 25%,rgba(0,0,0,.85) 78%)}.betts-banner-body{right:5%;bottom:3.4em;left:5%}.betts-banner-title{font-size:2.1em}.betts-banner-logo{height:5.5em}.betts-banner-nav{right:0;bottom:.5em;left:0;justify-content:center}}',
        // TVs and short windows: keep the text clear of the top bar
        '.layout-tv .betts-banner{height:80vh;min-height:0;max-height:none}.layout-tv .betts-banner-body,.layout-tv .betts-banner-nav{font-size:.8em}.layout-tv .betts-banner-logo{height:4.6em}.layout-tv .betts-banner-title{font-size:2.3em}.layout-tv .betts-banner-text{-webkit-line-clamp:2;max-height:3em}',
        '@media (min-width:50.01em) and (max-height:47em){.layout-desktop .betts-banner-logo{height:4.4em}.layout-desktop .betts-banner-title{font-size:2.3em}.layout-desktop .betts-banner-text{-webkit-line-clamp:2;max-height:3em}.layout-desktop .betts-banner-tag{margin-bottom:.6em}}',
        '@media (max-width:50em){.betts-banner .betts-banner-tag{font-size:calc(.6em * var(--betts-label,2))}}',
        '@media (prefers-reduced-motion:reduce){.betts-banner-img,.betts-dot span{transition:none}}'
    ].join('\n');

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }

    function api() {
        var client = window.ApiClient;
        try {
            return client && client.getCurrentUserId() && client.accessToken() ? client : null;
        } catch (e) {
            return null;
        }
    }

    function whoIs(client) {
        return client.serverId() + '/' + client.getCurrentUserId();
    }

    // ---------- Finding new titles ----------

    function fetchNew(client) {
        var userId = client.getCurrentUserId();
        return Promise.all([
            client.getJSON(client.getUrl('UserViews', { userId: userId })),
            client.getCurrentUser()
        ]).then(function (found) {
            var hidden = (found[1].Configuration || {}).LatestItemsExcludes || [];
            var libraries = (found[0].Items || []).filter(function (view) {
                var type = view.CollectionType;
                return (!type || type === 'movies' || type === 'tvshows') && hidden.indexOf(view.Id) === -1;
            });
            return Promise.all(libraries.map(function (view) {
                return client.getJSON(client.getUrl('Items/Latest', {
                    userId: userId,
                    parentId: view.Id,
                    includeItemTypes: 'Movie,Episode',
                    limit: COUNT * 2,
                    groupItems: true,
                    fields: 'Overview,DateCreated,DateLastMediaAdded',
                    enableImageTypes: 'Primary,Backdrop,Logo',
                    imageTypeLimit: 1
                })).then(function (list) {
                    (list || []).forEach(function (item) { item.BettsLibrary = view.Name; });
                    return list;
                }).catch(function () { return []; }); // one bad library shouldn't hide the rest
            }));
        }).then(function (lists) {
            var seen = {};
            var all = [];
            lists.forEach(function (list) {
                (list || []).forEach(function (item) {
                    var key = item.SeriesId || item.Id; // one slide per show
                    if (seen[key] || !backdrop(client, item)) return;
                    seen[key] = true;
                    all.push(item);
                });
            });
            all.sort(function (a, b) { return added(b) - added(a); });
            return all.slice(0, COUNT);
        });
    }

    function added(item) {
        var when = Date.parse(item.DateLastMediaAdded || item.DateCreated || 0) || 0;
        return when > Date.now() + 864e5 ? 0 : when; // a file dated in the future would stay in front for good
    }

    function backdrop(client, item) {
        var width = Math.min(1920, Math.round(window.innerWidth * (window.devicePixelRatio || 1)));
        if (item.BackdropImageTags && item.BackdropImageTags.length) {
            return client.getScaledImageUrl(item.Id, { type: 'Backdrop', tag: item.BackdropImageTags[0], maxWidth: width });
        }
        if (item.ParentBackdropItemId && item.ParentBackdropImageTags && item.ParentBackdropImageTags.length) {
            return client.getScaledImageUrl(item.ParentBackdropItemId, { type: 'Backdrop', tag: item.ParentBackdropImageTags[0], maxWidth: width });
        }
        return '';
    }

    function logo(client, item) {
        if (item.ImageTags && item.ImageTags.Logo) {
            return client.getScaledImageUrl(item.Id, { type: 'Logo', tag: item.ImageTags.Logo, maxWidth: 700 });
        }
        if (item.ParentLogoItemId && item.ParentLogoImageTag) {
            return client.getScaledImageUrl(item.ParentLogoItemId, { type: 'Logo', tag: item.ParentLogoImageTag, maxWidth: 700 });
        }
        return '';
    }

    // ---------- Wording ----------

    function tagFor(item) { // "New Documentary", from the library it's in
        var count = item.Type === 'Movie' || item.Type === 'Episode' ? 1 : item.ChildCount || 1;
        return window.BettsLabel({ library: item.BettsLibrary, type: item.Type, count: count }, settings);
    }

    function metaFor(item) {
        var parts = [];
        if (item.Type === 'Episode') {
            var number = [['S', item.ParentIndexNumber], ['E', item.IndexNumber]].filter(function (part) {
                return part[1] !== undefined && part[1] !== null; // specials and home videos may have none
            }).map(function (part) { return part.join(''); }).join(' ');
            var name = [number, item.Name].filter(Boolean).join(': ');
            if (name) parts.push(name);
        } else if (item.ProductionYear) {
            parts.push(String(item.ProductionYear));
        }
        if (item.OfficialRating) parts.push(item.OfficialRating);
        if (item.RunTimeTicks && item.Type !== 'Series') {
            var minutes = Math.floor(item.RunTimeTicks / 6e8);
            var hours = Math.floor(minutes / 60);
            if (minutes) parts.push((hours ? hours + 'h ' : '') + (minutes % 60) + 'm');
        }
        return parts.join('   ');
    }

    // ---------- Drawing ----------

    function draw(first) {
        if (stopArt) { stopArt(); stopArt = null; }
        root.innerHTML = '';
        var art = el('div', 'betts-banner-art');
        items.forEach(function () { art.appendChild(el('div', 'betts-banner-img')); });
        art.appendChild(el('div', 'betts-banner-shade'));
        root.appendChild(art);
        if (window.BettsTV && window.BettsTV.drift) window.BettsTV.drift(art);

        // Jellyfin's own container type, so its built-in Play action works here
        var holder = el('div');
        holder.innerHTML = '<div is="emby-itemscontainer" class="itemsContainer betts-banner-body" style="display:block" data-contextmenu="false" data-multiselect="false"></div>';
        root.appendChild(holder.firstChild);

        var nav = el('div', 'betts-banner-nav');
        if (items.length > 1) {
            items.forEach(function (item, i) {
                var dot = el('button', 'betts-dot');
                dot.type = 'button';
                dot.setAttribute('aria-label', 'Show ' + (item.SeriesName || item.Name));
                dot.appendChild(el('span'));
                dot.addEventListener('click', function () { show(i); });
                nav.appendChild(dot);
            });
            if (!still) {
                var pause = el('button', 'betts-pause');
                pause.type = 'button';
                pause.appendChild(el('span', 'material-icons'));
                pause.addEventListener('click', function () { paused = !paused; drawPause(); });
                nav.appendChild(pause);
            }
        }
        root.appendChild(nav);
        drawPause();
        show(first || 0);
    }

    function drawPause() {
        var button = root && root.querySelector('.betts-pause');
        if (!button) return;
        button.setAttribute('aria-label', paused ? 'Resume slideshow' : 'Pause slideshow');
        button.title = paused ? 'Resume slideshow' : 'Pause slideshow';
        button.firstChild.className = 'material-icons ' + (paused ? 'play_arrow' : 'pause');
    }

    function show(next) {
        var client = api();
        if (!client || !items.length || !root) return;
        index = (next + items.length) % items.length;
        elapsed = 0;
        var item = items[index];
        var name = item.SeriesName || item.Name;

        [index, (index + 1) % items.length].forEach(function (i) { // this one and the next
            var layer = root.querySelectorAll('.betts-banner-img')[i];
            if (items[i].special) return;
            if (!layer.style.backgroundImage) layer.style.backgroundImage = 'url("' + backdrop(client, items[i]) + '")';
        });
        Array.prototype.forEach.call(root.querySelectorAll('.betts-banner-img'), function (layer, i) {
            layer.className = 'betts-banner-img' + (i === index ? ' is-on' : '');
        });
        Array.prototype.forEach.call(root.querySelectorAll('.betts-dot'), function (dot, i) {
            dot.setAttribute('aria-current', i === index ? 'true' : 'false');
        });

        var body = root.querySelector('.betts-banner-body');
        body.innerHTML = '';
        root.classList[item.special ? 'add' : 'remove']('is-special');
        if (item.special) {
            if (!stopArt) stopArt = item.art(root.querySelectorAll('.betts-banner-img')[index]);
            item.body(body);
            return;
        }
        if (stopArt) { // let it fade before stopping
            var stop = stopArt;
            stopArt = null;
            setTimeout(stop, 1100);
        }
        body.appendChild(el('div', 'betts-banner-tag', tagFor(item)));

        var title = el('h2', 'betts-banner-title', name);
        body.appendChild(title);
        var logoUrl = logo(client, item);
        if (logoUrl) {
            var image = new Image(); // keep the plain title if the logo won't load
            image.onload = function () {
                if (!title.parentNode) return;
                var picture = el('div', 'betts-banner-logo');
                picture.setAttribute('role', 'img');
                picture.setAttribute('aria-label', name);
                picture.style.backgroundImage = 'url("' + logoUrl + '")';
                title.parentNode.replaceChild(picture, title);
            };
            image.src = logoUrl;
        }

        var meta = metaFor(item);
        if (meta) {
            var line = el('div', 'betts-banner-meta', meta);
            line.style.whiteSpace = 'pre-wrap';
            body.appendChild(line);
        }
        if (item.Overview) body.appendChild(el('p', 'betts-banner-text', item.Overview));

        var actions = el('div', 'betts-banner-actions');
        var details = '#/details?id=' + encodeURIComponent(item.Id) + '&serverId=' + encodeURIComponent(item.ServerId);
        if (item.Type === 'Movie' || item.Type === 'Episode') {
            var position = (item.UserData && item.UserData.PlaybackPositionTicks) || 0;
            var play = el('button', 'betts-btn betts-btn-main itemAction', position ? 'Resume' : 'Play');
            play.type = 'button';
            play.setAttribute('data-action', position ? 'resume' : 'play');
            play.setAttribute('data-id', item.Id);
            play.setAttribute('data-serverid', item.ServerId);
            play.setAttribute('data-type', item.Type);
            play.setAttribute('data-mediatype', item.MediaType || 'Video');
            play.setAttribute('data-isfolder', 'false');
            play.setAttribute('data-positionticks', String(position));
            actions.appendChild(play);
        }
        var more = el('a', 'betts-btn' + (actions.firstChild ? '' : ' betts-btn-main'), actions.firstChild ? 'More info' : 'See episodes');
        more.href = details;
        actions.appendChild(more);
        body.appendChild(actions);
    }

    // ---------- Living on the page ----------

    function visible(tab) {
        return !!tab && tab.getClientRects().length > 0;
    }

    function clear() {
        items = [];
        titles = [];
        special = null;
        index = 0;
        if (stopArt) { stopArt(); stopArt = null; }
        owner = '';
        loadedAt = 0;
        request++;
        loading = false;
        if (root && root.parentNode) root.parentNode.removeChild(root);
        root = null;
        hovering = false;
        mark(false);
    }

    function mark(on) {
        var html = document.documentElement;
        if (html.classList.contains('betts-banner-live') !== on) html.classList[on ? 'add' : 'remove']('betts-banner-live');
    }

    function homeTab() {
        var tabs = document.querySelectorAll('#indexPage:not(.hide) #homeTab');
        return tabs.length ? tabs[tabs.length - 1] : null;
    }

    function place(tab) {
        if (!root) {
            root = el('section', 'betts-banner');
            root.setAttribute('aria-label', 'Newly added');
            // Only while the mouse is on the words or buttons, and only while it's being used
            root.addEventListener('mousemove', function (e) {
                hovering = !!(e.target.closest && e.target.closest('.betts-banner-body,.betts-banner-nav'));
                hoveredAt = Date.now();
            });
            root.addEventListener('mousedown', function () { // from now on it's used with a mouse
                Array.prototype.forEach.call(root.querySelectorAll('.betts-key'), function (node) { node.classList.remove('betts-key'); });
            });
            root.addEventListener('mouseleave', function () { hovering = false; });
            swipe(root);
        }
        if (root.parentNode !== tab) {
            tab.insertBefore(root, tab.firstChild);
            hovering = false;
            draw(index); // stay on the same title
        }
        tab.classList.add('betts-banner-on');
        var page = tab.parentNode;
        while (page && page.id !== 'indexPage') page = page.parentNode;
        if (page) page.classList.add('betts-banner-on');
    }

    function arrange() {
        var showing = items[index] && items[index].Id;
        items = (special ? [special] : []).concat(titles);
        var at = showing ? items.map(function (item) { return item.Id; }).indexOf(showing) : 0;
        // Stay on the same title. When it's gone, the next one takes its place.
        if (root && items.length) draw(at < 0 ? Math.min(index, items.length - 1) : at);
    }

    function fingerprint(item) { // changes when something on the banner would
        return [item.Id, item.ChildCount, item.UserData && item.UserData.PlaybackPositionTicks, item.Name, item.Overview].join('|');
    }

    function load(client) {
        var mine = ++request;
        var who = whoIs(client);
        loading = true;
        fetchNew(client).then(function (list) {
            if (mine !== request) return;
            loading = false;
            loadedAt = Date.now();
            var same = list.length === titles.length && list.every(function (item, i) { return fingerprint(item) === fingerprint(titles[i]); });
            owner = who;
            titles = list;
            if (!same) arrange();
            tick();
        }).catch(function () {
            if (mine !== request) return;
            loading = false;
            owner = who;
            loadedAt = Date.now() - (REFRESH_MINUTES - 1) * 60000; // try again in a minute
        });
    }

    function tick() {
        if (!ready) return;
        var client = api();
        if (!client || (owner && owner !== whoIs(client))) {
            if (owner || root || loading) clear(); // signed out or switched person: forget everything at once
            if (!client) return;
        }
        var tab = homeTab();
        if (!visible(tab) || document.hidden) {
            mark(false);
            away = true;
            hovering = false;
            // Something is playing, so "Play" may have to become "Resume" afterward
            if (document.querySelector('.videoPlayerContainer')) watched = true;
            return;
        }
        if (watched) {
            watched = false;
            loadedAt = 0;
            again = Date.now() + 5000; // the server may still be saving what was watched
        } else if (away && Date.now() - loadedAt > 20000) {
            loadedAt = 0; // something may have been watched or removed on another page
        } else if (again && Date.now() > again && !loading) {
            again = 0;
            loadedAt = 0;
        }
        away = false;
        if (document.querySelector('.featurediframe')) { // Abyss Spotlight is installed; don't show two
            if (root) clear();
            return;
        }
        if (!loading && Date.now() - loadedAt > REFRESH_MINUTES * 60000) load(client);
        var now = window.BettsSpecial || null;
        if (now !== special && owner) {
            special = now;
            arrange();
        }
        if (!items.length) {
            if (root && root.parentNode) root.parentNode.removeChild(root);
            mark(false);
            Array.prototype.forEach.call(document.querySelectorAll('.betts-banner-on'), function (node) { node.classList.remove('betts-banner-on'); });
            return;
        }
        place(tab);
        mark(true);
    }

    function swipe(node) {
        var x = 0;
        var y = 0;
        node.addEventListener('touchstart', function (e) { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
        node.addEventListener('touchend', function (e) {
            var dx = e.changedTouches[0].clientX - x;
            var dy = e.changedTouches[0].clientY - y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
        }, { passive: true });
    }

    function inUse() { // someone is on it with a keyboard or remote. A mouse click doesn't count
        var active = document.activeElement;
        if (Date.now() - touchedAt > HOLD_SECONDS * 1000) return false; // left alone, so carry on
        return root.contains(active) && (active.classList.contains('betts-key') || document.documentElement.classList.contains('layout-tv'));
    }

    // Show the focus ring for keyboards and remotes, not for mouse clicks
    document.addEventListener('keydown', function () {
        touchedAt = Date.now();
        setTimeout(function () {
            var active = document.activeElement;
            if (root && active && root.contains(active)) active.classList.add('betts-key');
        }, 0);
    }, true);

    var style = el('style');
    style.id = 'betts-banner-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    function use(found) {
        var banner = found.banner || {};
        settings = found;
        COUNT = banner.titles || COUNT;
        SECONDS = banner.seconds || SECONDS;
        REFRESH_MINUTES = banner.refreshMinutes || REFRESH_MINUTES;
        if (found.label && found.label.size > 0) document.documentElement.style.setProperty('--betts-label', found.label.size);
    }

    var asked = new XMLHttpRequest();
    asked.open('GET', window.BettsTV.base + 'settings.json');
    asked.timeout = 5000;
    asked.onloadend = function () {
        try {
            if (asked.status === 200) use(JSON.parse(asked.responseText));
        } catch (e) {
            console.warn('[Betts.TV] settings.json is not valid', e);
        }
        ready = true;
    };
    asked.send();

    setInterval(function () {
        tick();
        if (!root || !root.parentNode || !visible(root) || document.hidden) return;
        if (special && special.hold()) { // stay with the big moment
            if (index !== 0) show(0);
            return;
        }
        if (paused || still || (hovering && Date.now() - hoveredAt < HOLD_SECONDS * 1000) || items.length < 2 || inUse()) return;
        elapsed += 0.5;
        if (elapsed >= SECONDS) show(index + 1);
    }, 500);
})();
