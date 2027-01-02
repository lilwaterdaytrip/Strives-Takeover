# Strives-Takeover
we will take over strives

## 999 Log

A fan-made record of every known Juice WRLD song: when it was made, who made it, and what happened to it.

Song data and artwork load live from the free public API at [juicewrld.io](https://juicewrld.io/developers). The site hosts no music and does not link to leaked audio.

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
| `js/api.js` | Calls the API and keeps the song list in the browser for 6 hours |
| `js/ui.js` | Shared pieces: song rows, covers, dates, saved songs |
| `css/base.css` | Colours, type and shared styles |
| `tests/` | Made-up data and a screenshot test |

### Test it

`tests/shot.mjs` opens pages at desktop and phone sizes using made-up data. It needs [Playwright](https://playwright.dev); set `PW_DIR` to the folder that has it installed (with a trailing slash).

```
PW_DIR=/path/to/folder/ node tests/shot.mjs "#/" "#/songs"
```

Add `--light` to check the light theme. Dark is the default.

`node --test tests/songs.test.mjs tests/albums.test.mjs` checks the song filters and the album list. It needs only Node.

### Credits

Unofficial fan project, not affiliated with Grade A Productions, Interscope Records or the Juice WRLD estate. The fonts, Big Shoulders and Atkinson Hyperlegible Next, are under the licences in `fonts/`.
