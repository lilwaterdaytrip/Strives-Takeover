# 999 WRLD handoff (January 1, 2027)

The owner's private Juice WRLD app. Repo `lilwaterdaytrip/Strives-Takeover`, at the top of the repo. Plain HTML, CSS and JavaScript, no build step. It replaced an earlier site called "999 Log", which is still on branch `own-look`.

## The owner's rules
- Never put the owner's name or email in any file, comment or commit. The repo is public.
- It can not lag at all. No frameworks, blur, shadows, background timers or polling. Long lists only draw the rows on screen. Measure before shipping.
- The song list comes from his own comp on Filen, not from juicewrld.io.
- Released and unreleased songs are both in. No spreadsheet page.
- The comp's folder link lives in `link.js` and nowhere else, so the songs load by themselves for everyone. There is no connect page
- Other fan sites are inspiration only: don't use them or name them on the site. Ours should be better
- Push to GitHub whenever there is a rough draft.
- Dark only. No stars, no Chicago flag blue and red: the owner hated them. Colour comes from the covers.
- No posthumous songs in the games. A song with a session version from his lifetime, like Jeffrey, is not posthumous. Every other song must be there to guess, even when some facts are unknown.
- Files in his library are only ever read, never renamed or changed.

## Done
- Look: the night design from the `dark-look` branch, merged January 1, 2027: near-black pages, big titles, records sliding out of the covers, the cover dim behind the top of a page. Dark only
- Feel (`feel.js`, `feel.css`, from the owner's "App feel kit"): buttons squash, ring and hop, pages grow out of what was tapped and fold back to the same scroll position, tabs slide, swipe right goes back on a phone, hearts fly to Saved with Undo, a full-screen win for the daily song. Keep the kit's timings. Left out on purpose: blur, glowing shadows and the spotlight tour. Pages use the browser's view transitions, not copies of the page
- Era pages lay out in blocks of 24 (`blocks` in `pages.js`), so the biggest era opens in about 14 ms
- Extended files never count as songs, however they are named (`EXT` in `comp.js`). A folder of them is an album under Extended versions on the Albums page, with no era of its own
- Home: a welcome (what the site is, four places to go; the text is `DO` and `welcome` in `pages.js`), then news and the 12 newest leaks, a smaller random song, On this day (songs recorded, released or leaked on today's date in an earlier year, from the `dark-look` branch), then longest in the vault. The song timeline and its skyline version are out: the owner does not want them back
- Leaks: only what leaked since `SINCE` in `pages.js` (December 29, 2026, the owner's cut-off), newest first, with the studio sessions of those songs. Dates and exceptions are in `leaks.js`. Sessions show a zip picture, never a cover. Also Albums with singles, Saved (hearts)
- News on Home and `#news`: posts live in `news.js`, one `## date headline` block each. The site also reads the copy on GitHub once per visit, from `wrld-draft` (change `NEWSAT` in `pages.js` if the branch changes). If the repo goes private that read fails and only the copy shipped with the site shows
- Whole studio sessions play from `sessions.js`, on the song page and in the Studio sessions list. Only the zip's list and the takes being played are fetched, never the zip. Takes are the numbered recordings; beats, bounces, fades and effect renders are left out. Each track goes by its take numbers and the recording times inside the WAVs merge the tracks (some files lost the last digit of the day, so a big jump back means midnight). Zip dates are not used for order: many zips were remade later. 228 of the 235 sessions checked have takes; finished stems and a few Logic or Ableton ones don't, and say so
- Group buys: `#buys`, from `buys.js`, one `## name` block each, read fresh from GitHub like the news. Past the end date they move to Finished
- My files opens the comp folder by folder, laid out and numbered like the folder itself. Each folder is its own address (`#files-` and the path), so Back works. Search looks inside the open folder. A session's row plays the whole session. Music from this computer is still one list
- Two different songs can share a title (two Paranoids, two Pesos). `comp.js` splits them when the day, producers and tempo in `facts.js` all differ. Songs also go by other names (the comp's Rebel is My Year): `alts.js` lists them, and every search and the daily game find a song by any of them
- Names come from the comp's files first, then the tracker fills in what is missing. Two comp files that are one song (Believe is the OG file name of Doubting Me) go in `SAME` in `alts.js`. Demon Girl and Underworld are not the same song. Put in order hides the covers until the order is checked, because they give the era away
- A song's era is the comp folder it sits in, even when its recording date falls in another era. A date in `facts.js` that starts with `?` is one the owner says is wrong: it still tells songs apart, but is never shown
- The answer in the daily song and Unlimited always has its full recording date; songs without one can still be guessed. `deal` in `games.js` spreads the eras so none comes twice in a row, and Unlimited keeps its place in the deck after a reload
- Daily song and Unlimited: the clues are era, date, length, solo or feature (`feature` in `games.js`, in place of BPM), producer, studio and engineer. The date box glows when the guess is from the same month. A hint opens one box and uses a guess; the last guess can't be a hint
- Searches ignore apostrophes (`W.norm`): wont hurt finds Won't Hurt
- Songs: separate Released, Unreleased, Session edits, Original files, Studio sessions and Instrumentals lists, each with search and sort. Extended versions are session edits (`edit` files in `comp.js`): never songs, so not in games, counts, eras or Leaks. Original files show a plain tile, never a cover
- Also, eras, people, song pages, search on Ctrl K
- Games: daily song, practice, higher or lower, put in order, blind ranking
- Filen: reads the shared folder, unlocks names and audio in the browser, saves the list on the device, rechecks after 6 hours
- Grouping tested on the real comp: 8,020 files into about 1,200 songs, 538 of 576 sessions and 1,696 of 2,398 original files matched
- Player bar and My files (comp or a local folder): play, switching tracks and playing across pages tested with fake data
- Official covers link to Apple's picture server from a fixed list in `art.js`; the comp's own covers win over them, and art drawn in code is the fallback. A leak, session edit or original file never gets an official cover. Also bundled fonts (Big Shoulders, Atkinson), phone layout

## Not finished
1. Player controls are tested (next, previous, shuffle, repeat, seek, volume, loading, Try again, early loading, saving zips, phone layout, scrolling, local folder). Testing used fake data and a stand-in for the folder picker. Still to do by hand: pick a real folder, save a real zip over 1 GB, and try a real phone.
2. The owner connected his real comp on January 1, 2027. He has not reported back on how it runs yet.
3. A copy is on his Windows PC in `Downloads/Strives-Takeover`. Opening `index.html` from disk is tested in Chrome: it connects, plays and remembers the comp. Chrome logs two harmless font preload errors that way. The Mac is not set up.
4. Done: mp3s start from a small first read and are fed in while the rest downloads (`streamMp3` in `files.js`). Wavs start on their first 4 MB, then the whole file takes over, which can be a tiny gap. m4a and flac still download fully first. Songs and era pages list every file on its own row, by era, A to Z; Home, search and games still use one entry per song.
5. Done: dates, lengths, producers, tempo, studios and engineers come from `facts.js`, matched by comp file name. It is a fixed file now: add new songs by hand. Songs it lacks get their length from the mp3's own header. The owner first offered Darthh's Juice WRLD Discography Tracker on Google Sheets, but its owner has copying and downloading turned off. If he gets a copy of it, compare the two.
6. About 700 original files and 38 sessions don't match a song yet. They still show in My files.
7. Shared sessions named "A + B" are attached to both songs; check a few by eye.
8. Done: every list and game uses only songs in the comp. To list official songs not found in it, run `W.known.filter(s => !s.files?.length).map(s => s.title)` in the browser console.
9. Final name. "999 WRLD" is a placeholder (`SITE` in `core.js`, plus `index.html`).

## Accounts and live counts
Live at https://999-wrld.999wrld.workers.dev since January 1, 2027, on a Cloudflare account made only for this site. Every push to `wrld-draft` goes live by itself in about a minute.
- `server/worker.js`: the server. One Cloudflare Worker with one Durable Object that holds accounts, hearts, listening time, play counts and live connections. It is separate from the owner's other apps on purpose: never connect it to them or change them
- `live.js`: the browser side. No timers: listening is counted from the player's own events, and the server sends a number only when it changes. What can't be sent waits on the device
- Sign in is a name and a 16-character code, with no email. Each device has its own key, up to ten. Keys, codes and network addresses are only stored hashed
- A play counts after 30 seconds, or half of a song shorter than a minute. Songs and original files count. Extended files, sessions and instrumentals never do
- Play counts can be faked by someone determined, since guests count too. One network can add at most 240 an hour
- Tests: `tests/server.py` (the server), `tests/live.py` (two people in a browser). Both need Deno and use `tests/server.js` in place of Cloudflare. Every other test sets `window.API` to nothing, so tests never reach the real server

How it was put online, in case it has to be done again:
1. Workers & Pages, Create application, connect GitHub and pick this repo
2. Name it `999-wrld`, the same as in `wrangler.jsonc`, and choose the branch `wrld-draft`. Leave the build command empty
3. Save and Deploy. The address it gives ends in `.workers.dev`; the site works there right away
4. Put that address in `SERVER` at the top of `live.js`, so a copy opened from a computer uses it too

## Future ideas
- A page of the songs that haven't leaked. Waiting for the owner's spreadsheet of them; don't start before it arrives
- Grail lists: each person makes their own list of most wanted songs, picking only from those unleaked songs. Same spreadsheet
- Media on the site (the owner will say what kind)
- A Discord bot that connects to the website and pulls its data straight from it (songs, leaks, live counts). Not started. The song facts are built in the browser today, so the site first needs addresses the bot can read them from

## Waiting on the owner
- Make the GitHub repo private (it is public)
- Songs to leave out, if any

## Files
`data.js` official songs and dates. `facts.js` recording facts for comp files. `covers.js` covers read from the mp3s' own tags, shrunk and kept in IndexedDB; drawn art is the fallback. Every version uses the picture in its own file. A song as a whole uses its released cover, or the one from the era he recorded it in, with posthumous last. A leak never borrows a released cover. All covers are fetched once after connecting, then held in memory so none load while scrolling (the owner's rule). `leaks.js` the day each leak was added, made from `data/leaks.json` of 999 Log (on `own-look`); about a third of his leaks are not in it and show no date. `core.js` eras, theme, hearts, art, routing. `comp.js` Filen connection and grouping. `pages.js` pages. `games.js` games. `files.js` My files and player. Each has a matching CSS file where needed.

## Tests
Python with Playwright, from the top folder: `python3 tests/filen.py` (fake encrypted Filen, grouping, speed), `python3 tests/player.py` (playback), `python3 tests/shot.py` (pages), `python3 tests/controls.py` (every player control, or name parts: `order seek load save local double pages look feel games gamesphone lengths covers coversdisk stream streamwav speed`, plus `facts` and `artspeed` with `WRLD_FACTS=1` set; run `speed` and `feelspeed` alone, and no more than two or three parts at once: each test browser takes about 700 MB). Needs `pip install playwright cryptography pillow`. Set `WRLD_CHROME=chrome` to use the installed Chrome. Screenshots go to the temp folder, or to `WRLD_OUT`.
