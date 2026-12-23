# Betts.TV theme for Jellyfin

A year-round theme with seasonal looks that switch on and off by date. Only the current season is downloaded.

Tested on Jellyfin 10.11.5 and 12.4.

| Season | Dates | Status |
|---|---|---|
| New Year's | Dec 31 to Jan 1 | Ready |
| Christmas | Dec 1 to Dec 30 | Ready |
| Valentine's, Fourth of July, Halloween, Thanksgiving | | Planned |

## Install

You need the [JavaScript Injector](https://github.com/n00bcodr/Jellyfin-JavaScript-Injector) plugin.

1. **Dashboard > Branding > Custom CSS:** paste in all of [`theme/betts-tv.css`](theme/betts-tv.css). This is the everyday theme. It lives in Jellyfin so the site still looks right if GitHub can't be reached.
2. **Dashboard > JS Injector:** add [`loader/betts-tv-loader.js`](loader/betts-tv-loader.js) as a script, tick **Enabled** and save. Turn off any older Betts.TV scripts.
3. **Dashboard > Branding > Login disclaimer:** clear it. The seasons add their own greeting.
4. Press Ctrl+F5.

## Update or undo

Change `VERSION` in the loader to the release you want, such as `v1.0.0`, and save. To undo an update, change it back. Nothing reaches viewers until that number changes.

If a release also changes `theme/betts-tv.css`, its notes in [`CHANGELOG.md`](CHANGELOG.md) will say so.

## Preview a season

Add `?season=` before the `#` in the address. Only you will see it.

- `http://your-server:8096/web/?season=christmas#/login`
- `http://your-server:8096/web/?season=newyear&moment=midnight#/home` starts 20 seconds before midnight
- `?season=none` shows the everyday theme

## Change a season

Dates, greetings and on/off are in [`seasons.json`](seasons.json). Dates are `[month, day]` and include both ends.

Each season has its own folder:

```
seasons/newyear/
  season.css    its look
  season.js     optional: scenes, countdowns and anything that moves
  *.svg, *.mp3  its artwork and music
```

After changing dates, update the expected dates in `tests/dates.test.mjs` and run `node tests/dates.test.mjs`.

## Change the everyday theme

Edit the files in `theme/src`, then run `node theme/build.mjs` to rebuild `theme/betts-tv.css`. Colors and sizes are at the top of `theme/src/betts-tv.css`. Paste the rebuilt file into Jellyfin again afterward.

## What it can and can't do

- **The banner** shows newly added titles from Jellyfin's own feed for whoever is signed in, so library access and parental controls are applied by the server.
- **Native apps** (Apple TV, Roku, Android TV, Fire TV) have their own design and ignore custom themes. Samsung's app probably shows the everyday theme only.
- **Motion** is reduced for anyone whose device asks for it, and nothing appears over a playing video.

## Security

The loader runs code from this repository in every viewer's browser, administrators included. Protect the GitHub account with two-factor authentication, and only point `VERSION` at a release, never at a branch.

## Credits

The New Year's lettering is Limelight and the logo is drawn from Nunito, both under the SIL Open Font License (see [`licenses`](licenses)). The Christmas music is an original recording of "Jingle Bells" (1857, public domain).
