# Netflix Premium theme for Lampa

A Netflix-style theme for [Lampa](https://github.com/yumata/lampa) and Lampac / Lampac NextGen: full-screen backdrops with logos on the movie page, semi-transparent glass buttons, zoomed cards with an accent glow, and an "About" panel with the description and cast.

**Current stable version: 13.0.0** (`netflix_premium.js`)

## Install

In Lampa open **Settings → Extensions → Add plugin** and enter:

```
https://cdn.jsdelivr.net/gh/OurBeerDelivery/pluginlmp@main/netflix_premium.js
```

To pin this exact release (it will not change on updates):

```
https://cdn.jsdelivr.net/gh/OurBeerDelivery/pluginlmp@v13.0.0/netflix_premium.js
```

Restart Lampa after adding it. Settings appear under **Settings → Netflix Premium**.

Do not use a `raw.githubusercontent.com` link: GitHub serves it as plain text and many TVs refuse to run it.

For Lampac (all devices at once) add the same URL to `lampainit-invc.my.js` with `Lampa.Utils.putScriptAsync([...])`, see Lampac's docs.

## Devices

Tested in Lampa web (current `yumata/lampa`) at TV size (1280×720 and 1920×1080) and phone size (iPhone 13).

The file is written for old devices on purpose:

- pure ES5, so it parses on old Tizen, webOS, Android TV and set-top box browsers;
- no CSS variables (old Chromium drops any rule that uses them) and every `:has()` rule sits inside `@supports`;
- it keeps Lampa's own layers: header, settings, player, modals and select boxes always stay on top.

**Lite mode.** With *Performance mode = Auto* the theme switches to Lite on old or weak devices (old TV browsers, Chrome < 70, Android < 7, ≤ 2 CPU cores or ≤ 2 GB RAM, Lampa's own "light version") and also when the first seconds after start run below ~30 fps. Lite keeps the same look but drops blur, large shadows, neighbour shifting and scroll effects. You can force *Maximum quality* or *Lite* in the settings.

**Controls.** Navigation goes through Lampa's own controller, so remotes (Android TV, Apple TV, Tizen, webOS), keyboard, mouse and touch behave as in Lampa itself. Real-TV testing is still worth doing before tagging. In the About panel up/down scroll, Back or Enter closes it; on phones swipe right or pull down to close. Focus returns to the button you came from.

## Settings

| Section | Options |
| --- | --- |
| General | Style preset (Netflix, Cinema Gold, Midnight, AMOLED Lite), performance mode, accent colour (8), font (incl. a fast system font), background tone |
| Movie page | Minimal or full details, logo size, logo language, backdrop darkening, which ratings to show |
| Buttons | Glass / outline / solid, transparency 8–60 %, blur on/off, pill / rounded / square, focus style, size |
| Cards | Focus zoom, move neighbours apart, corner radius, focus and idle borders, glow, rating badge style, titles |
| Side menu | Width, background, blur, font size, focus style |
| Extras | Background trailer (auto/on/off), "Continue movies" row, "Top 10 today" row, progress bars on cards, card preview on long focus |

### Extras

- **Background trailer.** On the movie page a muted YouTube trailer (youtube-nocookie) fades in behind the title after about 3 seconds. Auto mode plays it on TVs and computers only; it is off on phones and in Lite mode, stops when you leave the page or start playback, and never takes focus.
- **Continue movies.** A row at the top of the main screen with the movies you have started, with a progress bar. Lampa's own row for series stays. Every card that has progress also gets a thin bar.
- **Top 10 today.** TMDB daily trending, with big outlined numbers next to the cards.
- **Card preview.** Hold focus on a card for about a second (remote or mouse) and a panel with the backdrop, logo, rating, year and description appears next to it. Off on touch screens and in Lite mode.
- **Style presets.** One choice sets colour, font, buttons, cards and menu at once; any option can still be changed afterwards.

The rows appear after the main screen reloads.

## Screenshots

| TV home | TV movie page | About panel |
| --- | --- | --- |
| ![](docs/screenshots/tv-home.jpg) | ![](docs/screenshots/tv-buttons.jpg) | ![](docs/screenshots/tv-about.jpg) |

| Phone home | Phone movie page | Settings |
| --- | --- | --- |
| ![](docs/screenshots/mobile-home.jpg) | ![](docs/screenshots/mobile-movie.jpg) | ![](docs/screenshots/settings-1.jpg) |

| Continue movies | Top 10 | Card preview |
| --- | --- | --- |
| ![](docs/screenshots/tv-continue.jpg) | ![](docs/screenshots/tv-top10.jpg) | ![](docs/screenshots/tv-preview.jpg) |

| Background trailer | Style presets | Phone Top 10 |
| --- | --- | --- |
| ![](docs/screenshots/tv-trailer.jpg) | ![](docs/screenshots/presets.jpg) | ![](docs/screenshots/mobile-top10.jpg) |

The trailer screenshot uses a local stand-in page because YouTube is not reachable from the test machine.

Posters in the screenshots are generated placeholders.

## Files

| File | What it is |
| --- | --- |
| `netflix_premium.js` | **Stable theme, install this one.** |
| `netflix_premium_style.dev.js` | Older v12 development line, kept for reference. |
| `ntflx.js` | Old v9 build. Uses the same settings keys as the stable file, so don't install both. |
| `netflix_premium_style.js` | Old v8 build. |
| `netflix_2.js` | A separate, lighter "Netflix 2" style. |

## Versioning

The version lives in one place: `VERSION` at the top of `netflix_premium.js`. Each release gets a git tag `vX.Y.Z`, which is also the pinned install URL above.
