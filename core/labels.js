// Betts.TV labels: turns the library a title is in into the words on the banner, such as
// "New Documentary". The wording is in settings.json. The TV app follows the same rules, and
// tests/labels.json holds examples that both are tested against.
(function () {
    'use strict';

    var STANDARD = { size: 2, movie: 'New {library}', episode: 'New {library} Episode', episodes: '{count} New {library} Episodes', libraries: {}, words: { movies: 'Movie' } };

    function find(list, name) { // ignores capital letters
        for (var key in list) if (key.toLowerCase() === name.toLowerCase()) return list[key];
        return null;
    }

    // "Kids Movies" to "Kids Movie": only the last word changes
    function one(library, rules) {
        var known = find(rules.libraries || {}, library);
        if (known !== null) return known;
        var words = library.split(/\s+/);
        var last = words.pop() || '';
        var changed = find(rules.words || {}, last);
        if (changed === null) {
            if (/[^aeiou]ies$/i.test(last) && last.length > 4) changed = last.slice(0, -3) + 'y';
            else if (/[^s]s$/i.test(last) && last.length > 3) changed = last.slice(0, -1);
            else changed = last;
        }
        return words.concat(changed).join(' ');
    }

    window.BettsLabel = function (item, settings) {
        var rules = {};
        for (var key in STANDARD) rules[key] = settings && settings.label && settings.label[key] !== undefined ? settings.label[key] : STANDARD[key];
        var library = one((item.library || '').trim(), rules);
        var words = item.type === 'Movie' ? rules.movie : item.count > 1 ? rules.episodes : rules.episode;
        if (item.type === 'Movie' && !library) library = 'Movie';
        return words.replace('{library}', library).replace('{count}', item.count || '').replace(/\s+/g, ' ').trim();
    };
})();
