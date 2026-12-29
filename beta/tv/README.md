# Betts.TV on the TV app

The Betts.TV app reads this repository's `main` branch when it opens and a few times a day. A change here reaches every TV by itself, usually the next time the app is opened. No app update is needed.

- [`../seasons.json`](../seasons.json): which holidays there are, their dates and greetings. Shared with the web theme.
- `everyday/look.json`: the look for the rest of the year
- `../seasons/<holiday>/tv/look.json`: that holiday's look, next to its pictures
- [`../settings.json`](../settings.json): the home banner and its labels. Shared with the web theme.

If a file has a mistake in it, or GitHub can't be reached, the TVs keep the last look that worked.

## Add a holiday

1. Copy an existing holiday's `tv` folder to `seasons/halloween/tv`.
2. Change its pictures and `look.json`.
3. Add it to `seasons.json` with its dates.

The star on the app's sign-in screen steps through every look, so you can check it before the day.

## What goes in look.json

| Part | What it does |
|---|---|
| `name` | What the TV's theme picker calls it |
| `colors` | The same settings as the web theme. Everyday colors in Jellyfin's Custom CSS win over these. |
| `logo` | The logo on the sign-in screen and home screen |
| `home-logo` | Optional: a different logo for the home screen |
| `label` | The small label on the banner: `pill` or `ticket`, with its colors |
| `page` | Behind pages without artwork |
| `top` | Along the top of every page |
| `home` | Over the home banner |
| `signin` | The sign-in scene, back to front |
| `slide` | An extra first slide on the home banner |
| `countdown` | Counts down to New Year instead of showing the greeting |

While something loads, the app shows `leader.webp` with `leader-hand.webp` turning over it. A look without its own uses the everyday ones.

## Scene pieces

Scenes are 1920 by 1080. Colors are `#rrggbb`, or `#aarrggbb` for see-through ones. `opacity` can be one number, or two to fade between, taking `every` seconds.

| `type` | Settings |
|---|---|
| `gradient` | `stops`, top to bottom |
| `glow` | `at`, `size`, `stops`, `opacity`, `every` |
| `image` | `src`, `box` [left, top, width, height], `opacity`, `every`, `sway`, `fadeIn`, `wipe` [wait, seconds] to draw it in from the left |
| `blink` | `src` (a list that takes turns), `box`, `every` |
| `fall` | `count`, `size`, `speed` (below zero rises), `sway`, `opacity`, `color`, or `src` for a picture such as a leaf or heart, `spin` |
| `fly` | `src` (frames stacked top to bottom), `frames`, `every`, `flights` |
| `curtains` | `src`, `closed`, `open`, `wait`, `seconds` |
| `fireworks` | `ground`, `colors`, `year` |
| `orbit` | `colors`, `at`, `count`, `size`, `opacity`, `radius`, `seconds` to go around, `tilt`, `flat`, `fadeIn`: glowing specks. For each pair, far to near or inner to outer |
| `ball` | `at`, `to`, `size`, `colors` |
| `countdown` | `from`, `color` |

Pictures can be WebP, PNG or JPG, up to 3 MB each. Pieces the app doesn't know are skipped, so an older app still works with a newer look.

## The startup animation

`everyday/intro.json` has the shapes, colors and sounds of the animation that plays when the app opens. It is drawn from the logo, so change both together. The movements and their timing are in the app.

`intro.wav` runs along with it and `intro-end.wav` plays as the logo moves to its place on the home screen. A holiday can have its own `intro.json`, `intro.wav` or `intro-end.wav` in its folder. Keep the first under five seconds, and use plain 16-bit WAV: a compressed file takes the TV longer to open.

`intro-extras.json` in a holiday's folder puts that holiday around the logo. Without it, the everyday look's own is used: orange specks that float around the logo. It has:

- `colors`: any of `accent`, `glow`, `spark`, `background` and `warmth`. The logo turns back to its own orange as it lands.
- `ring`: two or more colors along the ring
- `beats`: moments in seconds when the light pulses, to match the sound
- `effects`, on a screen of 1920 by 1080:

| Type | What it needs |
| --- | --- |
| `image` | `src`, `from`, `seconds`, and if you like `box`, `rise`, `opacity`, `wave` |
| `run` | `src`, `frames` for one hop, `from`, `seconds`, `hop` (seconds for each), `x` from and to, `y` of the ground, `size` |
| `drift` | `src` (pictures or colors), `count`, `size`, `speed`, `opacity`, and if you like `sway`, `spin`, `from` |
| `burst` | `src`, `count`, `size`, `speed`, `at`, `life`, and if you like `spin`, `fall` |
| `flock` | `src`, `frames`, `count`, `size`, `speed`, `at`, `flaps` |
| `orbit` | `colors`, `at`, `count`, `size`, `opacity`, `radius`, `seconds` to go around, `tilt`, `flat`, and if you like `from` |
| `fireworks` | `colors`, `shots`: time, x, y and size of each |

The logo lands at 1.8 seconds, and the dot at 2.47. To see changes in a browser, use `theme/src/intro-preview.html`.
