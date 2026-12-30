# consistency

A habit tracker that runs as a home-screen web app on iPhone. No build step and no dependencies.

Live at https://rohitbandekardev.github.io/consistency/. Open it in Safari, then Share → Add to Home Screen.

## Files

- `store.js`: all data rules. Saving, streaks, best run, 30-day rate, rest days, backup import and export. The UI only calls its methods.
- `app.js`: the Today, History and Habits screens and the dialogs.
- `dates.js`: day keys (`YYYY-MM-DD`) and date maths shared by both.
- `styles.css`, `index.html`: layout. Light and dark follow the phone setting.
- `sw.js`: offline cache. Bump `V` when you change the list of files.
- `tools/make_icons.py`: redraws `icon-180.png` and `icon-512.png`. Not part of the site.

## Data

Everything is in `localStorage` under `consistency.v1` on the phone. Habits → Export or import copies it as text.
