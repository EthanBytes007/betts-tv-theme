# Betts.TV theme for Jellyfin

A year-round theme with seasonal looks that switch on and off by date. Only the current season is downloaded.

Tested on Jellyfin 10.11.5 and 12.4.

| Season | Dates | Status |
|---|---|---|
| New Year's | Dec 30 to Jan 4 | Ready |
| Christmas | Dec 1 to Dec 29 | Ready |
| Valentine's Day | Feb 7 to Feb 14 | Ready |
| St. Patrick's Day | Mar 14 to Mar 17 | Ready |
| Easter | The week before Easter, by itself every year | Ready |
| Fourth of July | Jun 28 to Jul 5 | Ready |
| Halloween | Oct 1 to Oct 31 | Ready |
| Thanksgiving | Monday to Saturday that week, by itself every year | Ready |

## Install

Everything loads from this repository. Jellyfin only needs two short lines, once.

1. **GitHub > Settings > Pages:** under **Branch** choose `main` and `/ (root)`, then **Save**. This puts these files at `https://ethanbytes007.github.io/betts-tv-theme/`.
2. **Jellyfin Dashboard > Branding > Custom CSS:** replace everything with

   ```css
   @import url("https://ethanbytes007.github.io/betts-tv-theme/theme/betts-tv.css");
   ```

3. **Dashboard > JS Injector** (the [JavaScript Injector](https://github.com/n00bcodr/Jellyfin-JavaScript-Injector) plugin): remove the older Betts.TV scripts and add one with

   ```js
   (function () { var s = document.createElement('script'); s.src = 'https://ethanbytes007.github.io/betts-tv-theme/start.js?' + Math.floor(Date.now() / 600000); document.head.appendChild(s); })();
   ```

4. **Dashboard > Branding > Login disclaimer:** clear it. The seasons add their own greeting.
5. Press Ctrl+F5.

## Update or undo

A change on the `main` branch reaches the website in about ten minutes and the TV app within the hour. To undo one, revert it on GitHub.

If GitHub Pages is down, the website looks like plain Jellyfin until it's back. The TV app keeps its last copy.

## Try a change as a beta first

Changes on the `beta` branch only reach TVs that have **Settings > About > Beta updates** turned on in the Betts.TV app, and browsers that asked for the beta website:

- `http://your-server:8096/web/?betts=beta#/home` turns it on in that browser
- `http://your-server:8096/web/?betts=normal#/home` turns it off

Commit to `beta`, then run `./publish-beta.sh`. It sends the branch to TVs and puts a copy in the `beta` folder on `main`, where the website finds it. When it's good, merge `beta` into `main`.

The beta stylesheet is added on top of the normal one, so to undo a normal rule, override it instead of removing it.

## The banner and its labels

[`settings.json`](settings.json) is shared by the website and the TV app:

- `server`: where a new TV connects by itself, so nobody types an address. Leave it out to ask for one.
- `ask-profile`: whether the TV app asks "Who's watching?" each time it starts. A TV that was set to one person under Settings > Authentication keeps going to that person.
- `intro`: `website` switches the website's startup animation on or off. The TV has its own switch in its settings.
- `banner`: how many titles, how long each one shows, and how often to look for new ones
- `label.size`: how large the label is on the website. `2` is twice the original.
- `label.tv-size`: the same for the TV app, where everything else is larger already.
- `label.movie`, `label.episode`, `label.episodes`: the wording. `{library}` is the library's name for one thing, so a movie in "Documentaries" is a "New Documentary".
- `label.libraries`: what to say for a whole library name. An empty one is left out, so "TV Shows" gives "New Episode".
- `label.words`: last words that don't follow the usual rules

The examples in [`tests/labels.json`](tests/labels.json) are checked against both: run `node tests/labels.test.mjs` here, and the app's own tests cover the TV.

## The logo in emails

PNGs in [`email`](email), twice as large as they should show so they stay sharp. Emails that were already sent keep loading them from here, so don't rename or delete these files.

| File | For | Width to show it at |
|---|---|---|
| `logo-on-dark.png` | Any background, it brings its own | 361 |
| `logo-for-light.png` | White or light backgrounds | 300 |
| `logo-for-dark.png` | Dark backgrounds | 300 |
| `icon.png` | The B alone, for small places | 48 to 128 |

They are at `https://ethanbytes007.github.io/betts-tv-theme/email/` followed by the name.

## Preview a season

Add `?season=` before the `#` in the address. Only you will see it.

- `http://your-server:8096/web/?season=christmas#/login`
- `http://your-server:8096/web/?season=newyear&moment=midnight#/home` starts 20 seconds before midnight
- `?season=none` shows the everyday theme

## The startup animation

[`core/intro.js`](core/intro.js) plays it on the website, from the same files as the TV: `tv/everyday/intro.json` and each season's `tv/intro-extras.json`. It shows once per visit, and any click or key skips it. It stays off for people who asked their device for less motion, and for a week on a device that was too slow for it. Browsers block its sound unless the website is often used with sound.

- `?intro=again` before the `#` plays it every time, together with `?season=` for a holiday
- `?intro=off` leaves it out
- `theme/src/intro-preview.html?holiday=halloween` shows it without Jellyfin

## What floats across the showcase

[`core/drift.js`](core/drift.js) draws hearts, petals, bats and so on over the showcase on the website, from `home` in each season's `tv/look.json`. How large and how many is at the top of the file. So is `PACE`, their speed. Christmas has its snow in `season.css`, and New Year's has confetti and small fireworks in this file.

## Change a season

`website-to` is an end date for the website alone, while TVs still need an update first. TVs use `to`.

Dates, greetings and on/off are in [`seasons.json`](seasons.json). Dates are `[month, day]` and include both ends. A holiday that moves has `around`: the days before and after `easter` or `thanksgiving`. Its `from` and `to` are only for TV apps older than 1.3.0.

Valentine's Day, St. Patrick's Day, Easter, Fourth of July, Halloween and Thanksgiving are drawn by `theme/src/holidays.py`. Change it, then run `python3 theme/src/holidays.py`.

Each holiday has its own startup sound on the TV, `tv/intro.wav` in its folder, made by `theme/src/sounds.py`.

Each season has its own folder:

```
seasons/newyear/
  season.css    its look
  season.js     optional: scenes, countdowns and anything that moves
  *.svg, *.mp3  its artwork and music
```

After changing dates, update the expected dates in `tests/dates.test.mjs` and run `node tests/dates.test.mjs`.

## Change the everyday theme

Edit the files in `theme/src`, then run `node theme/build.mjs` to rebuild `theme/betts-tv.css`. Colors and sizes are at the top of `theme/src/betts-tv.css`.

## What it can and can't do

- **The banner** shows newly added titles from Jellyfin's own feed for whoever is signed in, so library access and parental controls are applied by the server.
- **The Betts.TV app** for Android TV reads its look from here too: see [`tv`](tv).
- **Other native apps** (Apple TV, Roku, Fire TV and the official Android TV app) have their own design and ignore custom themes. Samsung's app probably shows the everyday theme only.
- **Motion** is reduced for anyone whose device asks for it, and nothing appears over a playing video.

## Security

The website runs code from this repository's `main` branch in every viewer's browser, administrators included. Anyone who can change this repository can change that code, so protect the GitHub account with two-factor authentication.

## Credits

The New Year's lettering is Limelight and the logo is drawn from Nunito, both under the SIL Open Font License (see [`licenses`](licenses)). The Christmas music is an original recording of "Jingle Bells" (1857, public domain).
