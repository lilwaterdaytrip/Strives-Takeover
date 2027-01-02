# Strives-Takeover
we will take over strives

## 999 Log

A fan-made Juice WRLD site: a random song to play, every release, and the newest leaks.

Released songs, artwork and 30 second previews load live from Apple's free [iTunes Search API](https://performance-partners.apple.com/search-api). Leaks come from `data/leaks.json`, a list of titles. The site hosts no music and does not link to leaked audio.

### Run it

There is nothing to install or build. Serve the folder with any web server:

```
npx serve .
```

Opening `index.html` directly will not work, because browsers block JavaScript modules on `file://` pages.

### Put it online with GitHub Pages

In the repository: Settings, Pages, Source "Deploy from a branch", branch `main`, folder `/ (root)`.

### Change the name

Edit `SITE_NAME` in `js/config.js`, and the `<title>` in `index.html`.

### Where things are

| Path | What it does |
| --- | --- |
| `js/pages/` | One file per page |
| `data/leaks.json` | The leaks: title, era number (counting from 0) and the date added. Add a line to add a leak |
| `js/api.js` | Loads Apple's list and the leaks, and keeps Apple's list in the browser for 6 hours |
| `js/player.js` | The preview player |
| `js/ui.js` | Shared pieces: song rows, covers, dates, saved songs |
| `css/base.css` | Colours, type, header, song rows and player |
| `css/pages.css` | The blue band and album tiles |
| `tests/` | Made-up data and a screenshot test |

### Test it

`tests/shot.mjs` opens pages at desktop and phone sizes using made-up data. It needs [Playwright](https://playwright.dev); set `PW_DIR` to the folder that has it installed (with a trailing slash).

```
PW_DIR=/path/to/folder/ node tests/shot.mjs "#/" "#/songs"
```

Add `--light` to check the light theme. Dark is the default.

`node --test tests/data.test.mjs` checks how songs, albums and leaks are sorted and grouped. It needs only Node.

### Credits

Unofficial fan project, not affiliated with Grade A Productions, Interscope Records or the Juice WRLD estate. The fonts, Big Shoulders and Atkinson Hyperlegible Next, are under the licences in `fonts/`.
