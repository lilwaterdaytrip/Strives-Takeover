# 999 WRLD

An unofficial Juice WRLD fan site: every official song in the order he recorded it, his eras, his producers, daily games, and a player for your own music folder.

Plain HTML, CSS and JavaScript. Nothing to install or build. Serve the folder with any web server, for example `npx serve .`

| File | What it does |
| --- | --- |
| `data.js` | The song list |
| `art.js` | Links to the official covers on Apple's picture server. The comp's own covers win over them |
| `comp.js` | Connects to the owner's Filen folder: reads the file list, groups it into songs, and downloads audio. The link is typed into the app and stays on that device. Never commit it |
| `core.js` | Era colours, sleeve art, routing and shared helpers. Change the site name here (`SITE`) and in `index.html` |
| `pages.js` | Home, eras, people, songs, search |
| `games.js` | The games |
| `files.js` | My files and the music player. Files are read on your device and never uploaded |

Speed rules: no frameworks, no blur or shadows, no background timers, and long lists only draw the rows on screen.

Dates and credits for official releases come from the public APIs of [juicewrld.io](https://juicewrld.io) and [juicewrldapi.com](https://juicewrldapi.com), January 2027. Not affiliated with Grade A Productions, Interscope Records or the Juice WRLD estate. The site hosts no music.
