# WGU Classes

A personal study site: a tracker for current and past WGU courses, plus practice tests.
Live at **https://wernercd.github.io/wgu/**. Not affiliated with Western Governors University.

## Features
- **Classes** (`index.html`): current and past courses with status, assessment format and competencies,
  rendered from `site/data/courses.json`.
- **D386 practice test** (`d386.html`): 336 study questions on Hardware and Operating Systems Essentials.
  - Mock exam: 60 questions in the objective assessment's topic mix, 120-minute timer, flag and jump,
    score by competency and topic, review of every miss.
  - Quick 20, competency drills (25) and topic drills (20), all with instant feedback.
  - Missed-question list: a question leaves it after two right answers in a row.
  - Results history and a "two mocks at 80%+" readiness marker. Keys 1-4 answer, Enter/arrows move.
  - An unfinished test resumes after a reload. Everything is stored in this browser only (`wgu.*` keys).
- Dark mode, works offline after one visit, installable, "new version" reload bar.

## Question policy
Practice questions are written for study from each course's competencies and public readings. **Real WGU
pre-assessment, objective-assessment and course-quiz items are never published here.** `check_site.py`
fails the deploy if any question's source (`s`) is anything other than `reading` or `extra`.
The first option in each question's `o` list is the key; the page shuffles options.

## Adding a course
1. Add the course to `site/data/courses.json` (`status`: current, done, planned or unknown).
2. For a practice test: `site/data/<code>.json` (same shape as `d386.json`), `tools/pages/<code>.main.html`
   (copy `d386.main.html`, change `data-bank` and `data-key`), a row in `PAGES` plus menu links in
   `tools/make_pages.py`, the new files in `site/sw.js` PRECACHE, a card on `tools/pages/index.main.html`.
3. `python tools/make_pages.py`, then `python tools/check_site.py`.
4. Log it in `tools/pages/changes.main.html`.

## Layout
```
site/            published as-is (no build step)
  index.html d386.html changes.html 404.html   generated shells -- edit tools/pages/*.main.html
  courses.js     course cards
  test.js        practice-test engine (one for every course)
  data/          courses.json, <code>.json question banks
  theme.js version.js sw.js styles.css manifest.webmanifest icons og.png
tools/
  make_pages.py  writes every page's head/header/footer so menus can't drift
  make_images.py icons + og.png (Pillow)
  check_site.py  run before every commit; CI runs it before deploying
```

## Run locally
`python -m http.server 8769 --directory site`, then open http://localhost:8769/.

## Deploy
Every push to `main` runs `.github/workflows/pages.yml`: `check_site.py`, stamp `?v=dev` with the commit
id, deploy to GitHub Pages (one retry). Same pattern as [TravelPlans](https://github.com/WernerCD/TravelPlans).

## License
Code: MIT. Questions: written for this site, free to use for study.
