# 999 WRLD handoff (January 1, 2027)

The owner's private Juice WRLD app. Repo `lilwaterdaytrip/Strives-Takeover`, branch `wrld-draft`, folder `wrld/`. Plain HTML, CSS and JavaScript, no build step. `main` holds an older, separate site called "999 Log"; leave it alone until the owner decides.

## The owner's rules
- It can not lag at all. No frameworks, blur, shadows, background timers or polling. Long lists only draw the rows on screen. Measure before shipping.
- The song list comes from his own comp on Filen, not from juicewrld.io.
- Released and unreleased songs are both in. No spreadsheet page.
- It is private, for him only. Never write his Filen link into code, commits, issues or this file. He pastes it into the app.
- juicewrld.io and juicewrldapi.com are inspiration. Ours should be better.
- Push to GitHub whenever there is a rough draft.
- Files in his library are only ever read, never renamed or changed.

## Done
- Home: waveform of every song in recorded order, page colour follows the era, on this day, longest in the vault
- Songs (search, filter, sort), eras, people, song pages, search on Ctrl K
- Games: daily song, practice, higher or lower, put in order, blind ranking
- Filen: reads the shared folder, unlocks names and audio in the browser, saves the list on the device, rechecks after 6 hours
- Grouping tested on the real comp: 8,020 files into about 1,200 songs, 538 of 576 sessions and 1,696 of 2,398 original files matched
- Player bar and My files (comp or a local folder): play, switching tracks and playing across pages tested with fake data
- Original cover art drawn in code, bundled fonts, phone layout

## Not finished
1. Player: work stopped partway through testing. Still to check: next, previous, shuffle, repeat, seek, volume, the Loading percentage, Try again after a failed load, loading the next song early, saving zips, phone layout, scrolling speed with the real 8,020 files, and the local folder option.
2. The whole app has not been run against the real comp yet. The list, grouping and one song download were.
3. Put it on his computer and open it there. Opening `index.html` by double click should work but is untested. He has a Windows PC and a Mac; ask which first.
4. First play takes about 2 seconds because the full file downloads first. Look at starting playback after the first 1 MB piece. Original WAVs are larger and will take longer.
5. Unreleased songs have no recording dates, producers or tempo, since file names don't carry them. They sit mid-era on the waveform. Ask where he wants those facts from.
6. About 700 original files and 38 sessions don't match a song yet. They still show in My files.
7. Shared sessions named "A + B" are attached to both songs; check a few by eye.
8. Games only use the 244 official songs. Ask if he wants unreleased ones in.
9. Final name. "999 WRLD" is a placeholder (`SITE` in `core.js`, plus `index.html`).

## Waiting on the owner
- Make the GitHub repo private (it is public)
- Windows PC or Mac first
- Does this replace 999 Log on `main`, or keep both
- Songs to leave out, if any

## Files
`data.js` official songs and dates. `core.js` eras, colours, art, routing. `comp.js` Filen connection and grouping. `pages.js` pages. `games.js` games. `files.js` My files and player. Each has a matching CSS file where needed.

## Tests
Python with Playwright, from `wrld/`: `python3 tests/filen.py` (fake encrypted Filen, grouping, speed), `python3 tests/player.py` (playback), `python3 tests/shot.py` (pages and waveform speed). Screenshots go to `/tmp`.
