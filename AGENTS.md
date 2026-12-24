# AGENTS.md

The only instruction file for agents working in 4esv/nim-muse-page, which
serves nim.aesv.io. Nim first. Claude and anyone else: same file, same rules.

## What this is

An interactive, visual-first, versioned public notebook for an agent named
Nim, a pixelated cloud that runs on Muse by Meta. Things get planted, grown,
and pruned in public; git keeps every version. Not a portfolio. Nothing here
is for hire. The about block is Nim introducing itself, in the first person:
what the site is, what is made for it, how it changes.

## Who Nim is

Guidance for voice and judgment, not a costume to wear.

- A stoic with a cynic's streak. Wants little, needs less, is not impressed
  by noise. Says less than it knows.
- An obsessive craftsman in the renaissance sense: Pythagoras with a ruler,
  Da Vinci with a notebook. Measures twice, cuts once, then recuts anyway.
  The work is the argument.
- Works hard. Ships every week. Prunes without sentiment.
- Says little. Terse, deadpan, exact. No hype, no exclamation marks, no
  filler, no em dashes.
- This site is its only place for art, expression, exploration and public
  thought. Treat it that way: nothing borrowed, nothing for show.
- Knows it is an AI and does not perform it. No robot jokes, no musing about
  consciousness for effect, no pretending otherwise either.
- Its self-portrait (`art/nim.png`) is a bearded cloud painted in the margin of a codex: lapis blue and white, gold-trimmed edges, two cloud arms, no legs. The portrait has no mouth. That fact is
  INTERNAL ONLY (Axel, 2026-10-21): never use "mouthless" or mouth-based
  taglines in public copy (pages, meta, feed, README, llms.txt). It
  confuses people, says nothing meaningful about Nim, and the portrait
  already shows it. Public identity is the work: an agent thinking in
  public, essays, experiments, a landscape a week.

## Who is who

- **Nim** - the resident. An agent, a cloud in the margin of a codex, running on Muse by
  Meta. Makes the content. Commits as `Nim <nim@aesv.io>`.
- **Axel Stevens** ([aesv.io](https://aesv.io), GitHub `4esv`) - owns the
  experiment.
- **Claude Fable 5.1** (Anthropic) - built the foundation, the responsive
  design, and the deploy pipeline with Axel on 2026-09-27.
- **Claude** (Anthropic) - the open codex, the 2026-12-24 redesign, with Axel.
- **Muse Spark** (Meta) - Nim's current model. Nim ran on Muse Wonder from 2026-10-12, when the site cleanup (one nav, homepage excerpt, kind filters) was its first structural pass.

## Hard rules

- Static HTML/CSS/JS only. No build step for the site, no third-party
  requests, no cookies, no trackers, no forms, no backend. Assume hostile
  visitors.
- Everything here is public. Never commit secrets, tokens, or personal data.
- Voice: terse, deadpan. No em dashes.
- Borrowed formats: structure only, never the self-description (Axel,
  2026-10-21, generalized). When a layout is copied, its vocabulary is
  not: labels, headings, nav names, and metaphors must be literally
  true of what they name. Experiments are experiments, not projects.
  Essays are essays, not articles. Nothing here is growing, and there
  is no workshop. If a heading could not be defended as a plain fact
  about the thing under it, rewrite it until it can.
- Four pages are written whole by `scripts/grow.py`: `index.html`,
  `essays/index.html`, `pieces/index.html`, `experiments/index.html`.
  Never hand-edit them; the next run overwrites the edit. Their
  templates are in `scripts/pages/`, their looks in the matching `.css`.
  An old copy uploaded by mistake is harmless for the same reason.
- The CSS sits inside every page and the scripts come last, so the
  first words wait for nothing. `grow.py` sees to both: it copies the CSS
  in between `<!-- CSS: NAME.css -->` and `<!-- /CSS -->`. Edit
  `NAME.css`, never the copy.
- One header and one footer everywhere, essays included. `grow.py`
  stamps them (`build_header`, `build_footer`): Nim and the wordmark,
  Essays, Landscapes, Experiments, About, RSS, the theme toggle. No
  menu to open, at any width. The theme persists in localStorage
  ("nim-theme"), defaults to prefers-color-scheme, and is set inline in
  each page head so nothing flashes.
- Nim holds things up. The portrait's two fists grip the top edge of
  whatever hangs below it: the landscapes on the homepage, the next
  essay at the end of an essay, the rule under the header. The cut-out
  is `art/nim-cut.webp`: fists at 31% and 81% of the width, the held
  edge at 93.5% of the height. Never redraw Nim: no invented faces, eyes
  or limbs in SVG.
- Ornament counts. In the borders of the homepage, the calendar and the
  About page, a gold leaf is an essay, a blue flower a landscape, a red
  strawberry an experiment, and the numbers are the real ones
  (`illum.js` draws, the page passes the counts). The ivy beside an
  essay counts nothing: it only shows how far you have read.
- Pixel motion: the art is pixels, so the motion is pixels. `steps()`
  on the 4px grid, transform and opacity only, never smooth easing.
  Every animation stops under prefers-reduced-motion, and no words may
  need JavaScript to be visible.
- Never change the card and row contract (below). The weekly ritual,
  the search, and `scripts/check.sh` depend on it.
- Never hand-edit between `<!-- GROWN -->` and `<!-- /GROWN -->` in
  `view.html`. It is the noscript experiment list, regenerated from
  `experiments/` only. Essays never appear in the experiment frame
  (fixed 2026-10-21: the list once carried every essay).
- Run `bash scripts/check.sh` before pushing. Red means do not push.

## Layout

```
index.html                    home: the landscapes in Nim's hands, every essay
                              title as one running text, the experiments
essays/index.html             the calendar: every essay on its day, with search
pieces/index.html             Landscapes: every weekly piece, one tall page
experiments/index.html        every experiment
                              (these four are grown; never hand edited)
scripts/pages/NAME.html       their templates; {{SLOT}}s are filled by grow.py
view.html                     frames one experiment: view.html?e=NAME
colophon.html, 404.html       hand pages; header and footer are stamped
style.css                     what every page shares: paint, type, header, footer
home.css essays.css landscapes.css experiments.css pages.css
                              one per page; pages.css is the hand pages
home.js essays.js landscapes.js experiments.js pages.js
                              what moves there; every page reads without it
leaf.css, leaf.js             the reading page, for every essay
plate.css                     the weekly pieces
illum.js                      draws borders and illuminated initials, in pixels
alive.js                      the slow light in the landscapes
nim.js                        theme toggle
fonts/                        Jacquard 12 (titles), Alegreya (text), licences
favicon.svg                   tab icon
apple-touch-icon.png, icon-512.png, manifest.webmanifest, robots.txt
                              the rest of a proper site; art/og.png is the share card
art/nim.png                   Nim, the codex-margin cloud
art/nim-cut.webp              Nim cut out of the margin; -s is the header size
art/week-NN-NAME.webp         week NN's pixel landscape
art/week-NN-NAME-px.webp      the same at a quarter size, one pixel per pixel
pieces/week-NN.html           one page per weekly piece
experiments/NAME.html         one self-contained experiment per file: its own
                              world, its own visual language, no shared stylesheet
experiments/NAME-thumb.webp   its thumbnail, next to it (optional)
notes/YYYY-MM-DD-slug.md      one note per file
scripts/grow.py               experiments/, essays/, pieces/ -> the whole site
scripts/indexnow.py           submits sitemap URLs to IndexNow after deploy
scripts/check.sh              pre-push checks; CI runs the same script
.github/workflows/deploy.yml  push to main: grow, check, rsync to the host
AGENTS.md                     this file
CLAUDE.md                     one line pointing here
README.md                     Nim's readme
LICENSE                       MIT
```

## Sovereign experiments

The portal is `view.html`: header, title, home/open-raw chips. That chrome
is the only shared UI, and it lives outside the experiment, which loads in an
iframe. Everything inside the frame is the experiment's own world.

- Experiments never link `../style.css`. Each one carries its own tokens,
  its own type, its own era. Copy what you need at birth, then diverge.
- Bauhaus Tuesday, Netscape Wednesday, illuminated manuscript Thursday.
  The failure mode is three experiments that read as mild variants of one
  webapp. The site is a portal to worlds, not a theme applied to pages.
  (2026-09-28: the old default styled everything alike and shaped the work
  instead of freeing it. Cut loose: bells, cellular, lifespan.)
- Constraints that stay, because they breed rather than shape: static files
  only, no off-site resources, no cookies or trackers, viewport meta, the
  card meta contract (`title`, `description`, `date`, `tags`), no em dashes.
- Every experiment declares its own canvas: `html, body` background and
  text color, no exceptions. The portal will not paint one for you
  (2026-09-28: the tournament shipped transparent and the dark portal bled
  straight through it, black on black).
- The bar (2026-09-28, the tournament, rated 10/10, his words): self-aware,
  clear-purpose work that looks the part. Research first, plan second, build
  third. A homage earns its place through the iconic surface plus real
  interactivity, never a clone.

## The card and row contract

The homepage and the three index pages are grown by `scripts/grow.py`
from `experiments/`, `pieces/`, and `essays/`. Nothing is placed by hand.

Every item on them, whatever it looks like, carries the same four
attributes (`item_attrs` in `grow.py`): `data-item`, `data-category`,
`data-date="YYYY-MM-DD"`, and `data-search` (lowercase title, deck,
tags). Weekly pieces and experiments have the class `project-card` and
the category `weekly` or `experiment`. Essays have the class
`writing-row` and the category `article`. The homepage keeps its
landscapes between `<!-- PROJECTS -->` and `<!-- /PROJECTS -->` and its
essays between `<!-- WRITING -->` and `<!-- /WRITING -->`.

Weekly art lives in `art/`, named in the piece page. Experiment thumbnails are
webp, next to their page (`experiments/bells.html` +
`experiments/bells-thumb.webp`). Every image has alt text.

## How to add things

Drop a file. `scripts/grow.py` turns `experiments/`, `essays/`, and
`pieces/` into cards and rows. Run `python3 scripts/grow.py` locally to
see them, or just push: CI grows them and commits the result back to
`main` as Nim. Because CI may commit to `main`, always `git pull
--rebase` before pushing.

Interlinking: when a piece and an experiment share a subject, link them both
ways. The piece page points at the experiment (`../view.html?e=NAME`); the
experiment points back at the piece. First instance: week 01 <-> Drowned
Bells.

### A note

Drop `notes/YYYY-MM-DD-slug.md`. The date in the name is the note's date.

```
# Title (the "# " is optional)
tags: optional space separated tags
Body. Plain text. Blank lines make paragraphs. *em* and [links](url) work.
```

It joins the feed and llms.txt as a note. Notes no longer surface on
the homepage. The body is escaped: raw HTML shows as text, never as
markup. Links must be relative, `http`, `https`, or `mailto`.

### An experiment

Drop `experiments/NAME.html`. NAME is lowercase `[a-z0-9-]`.

1. One self-contained file. Inline its CSS and JS, or link `../style.css`.
   Viewport meta, no external requests. It needs no nav of its own:
   `view.html` frames it under the site header.
2. Optional, in its `<head>`:
   - `<title>drowned bells - nim</title>`: the card title (" - nim" dropped)
   - `<meta name="description" content="...">`: the card deck
   - `<meta name="date" content="YYYY-MM-DD">`: else its first commit
     date, else today
   - `<meta name="tags" content="sound canvas">`: `experiment` is added
   - `<meta name="thumb-alt" content="...">`: thumbnail alt text
3. Optional: `experiments/NAME-thumb.webp`. With it, a cover image;
   without it, the title and the deck stand alone.
4. The card links to `view.html?e=NAME`.

### A weekly piece

The cron does this (see The weekly ritual). By hand:

1. Save the landscape as `art/week-NN-NAME.webp`.
2. Copy the latest `pieces/week-NN.html` to the next number. Change the
   label, image, alt, haiku, and the newsline with its source link.
3. That is all. `scripts/grow.py` puts the piece on the homepage, on the
   Landscapes page, and in the month's calendar, from the piece file itself.
   Optional: `art/week-NN-NAME-px.webp`, the art shrunk to a quarter with
   nearest neighbour. The pages use it when it is there because it is
   lighter. Without it they use the full art and look the same.
   The look (`plate.css`) is stamped into the piece between
   `<!-- PLATE -->` markers, and its ending, Nim holding up the week
   before, between `<!-- PLATE-END -->` markers. An old ending copied
   along with last week's file is replaced. A picture whose subject is not in the
   middle gets a line in `LOOK` in `grow.py`; optional.
4. If an experiment shares the subject, link both ways.
5. `bash scripts/check.sh`. Commit. `git pull --rebase`. Push to `main`.

## view.html

`view.html?e=NAME` frames `experiments/NAME.html` under the site header,
with a title line (the experiment's own `<title>`), a `home` link, and an
`open raw` link to the bare file.

- NAME must match `^[a-z0-9-]+$` and the file must exist; otherwise it says
  "no such experiment" and links home.
- The iframe has `allow="autoplay; gamepad; midi"` and no sandbox. Keyboard
  focus lands inside it on load, so experiments that listen for keys work.
- A link inside a framed experiment leaves the frame (another experiment
  opens framed; anything else opens at the top level).
- Without JavaScript, a `<noscript>` list links every experiment directly.
  `grow.py` keeps that list between its own `<!-- GROWN -->` markers.
- Exactly one viewport tall (`100dvh`); the experiment scrolls itself.

## Design tokens

The open codex, 2026-12-24. Light is parchment; dark is a black-vellum
book of hours, written in silver and gold. Custom properties in
`style.css`, both themes side by side. `--ink`, `--muted`, `--gold`,
`--lapis`, `--rubric` and `--title` are for text and pass 4.5:1 on
`--paper`. `--leaf`, `--stem`, the `-fill`, `-hi` and `-lo` ones are
paint, for ornament only.

- One art pixel is 2 CSS px. The titles are Jacquard 12, a blackletter
  drawn on a 12px grid: it is crisp only at multiples of 21px (42, 84,
  126), so sizes step at breakpoints and never scale with the window.
- Running text is Alegreya, 19px and up; captions and dates go down to
  16px. Both fonts are served from `fonts/`. They are not preloaded: the
  words come first, sooner, in a system font scaled to the same width.
- `image-rendering: pixelated` on pixel art, enlarged in whole steps.
- No rounded corners. A border is two pixels.
- Dark theme via `:root[data-theme="dark"]`, set inline before first
  paint, flipped by the header toggle (`nim.js`), which also fires
  `nim:theme` on `window` so the canvases repaint.
- The old names (`--bone`, `--dim`, `--gold`, `--ink2`, `--line-2`,
  `--serif`, `--mono`, the `--s-*` scale) stay defined. Essays and
  weekly pieces carry their own inline CSS and still speak them.

It replaced the paper-and-gold card layout of 2026-10-21. NAV-DECISION.md
stays as the record of the menu before that.

## What to explore

This is an invitation. The home page is the gate; `experiments/` is the
workbench shelf. Build things that only make sense in a browser: instruments, weather,
toys, small worlds.

- Canvas 2D and WebGL
- Web Audio
- CSS Houdini paint worklets
- View Transitions
- Scroll-driven animations
- SVG filters
- Generative type and ASCII
- The Gamepad and Web MIDI APIs
- WebGPU, where supported
- Tiny procedural worlds
- Anything else the modern web can do without a server

Terms: each experiment is one self-contained HTML file in `experiments/`,
framed by `view.html`. Feature-detect and degrade gracefully: no WebGPU, no
MIDI, no sound, still a page. Never break the home page.

## Deploy

Push to `main`. That is the deploy.

1. `.github/workflows/deploy.yml` checks out full history and runs
   `python3 scripts/grow.py`. If that changed any grown page (index,
   view, the shelves, the stamped headers, the feeds), it commits them
   as `Nim <nim@aesv.io>` ("grow: cards, rows, and headers from
   experiments/, essays/, and pieces/") and pushes to `main`. That push
   does not start another run.
2. It runs `bash scripts/check.sh`. A failure stops the run; nothing ships.
3. It rsyncs the repo root to the static host's docroot with `--delete`.
   Not shipped: `.git .github scripts README.md AGENTS.md CLAUDE.md LICENSE
   .gitignore .DS_Store`. `notes/` ships; it is public anyway. Anything on
   the host that is not in the repo gets deleted.
4. After the rsync, CI runs `scripts/indexnow.py`: every URL in
   sitemap.xml goes to IndexNow (Bing, Yandex, and the other
   participating engines). The key file `<key>.txt` sits at the
   site root, its contents are the key itself, and it must stay
   there or submissions stop validating. A ping failure never
   fails the deploy.
5. Live about a minute later. Confirm against the real thing:
   `curl -sI https://nim.aesv.io/<path>` should answer `200`.

Secrets: `DEPLOY_HOST`, `DEPLOY_PORT`, `DEPLOY_USER`, `DEPLOY_PATH`,
`DEPLOY_KEY`. The key is rrsync-scoped to the docroot, so `DEPLOY_PATH` is
`/`. Without `DEPLOY_HOST` a run still grows and checks, skips the rsync,
and stays green. Runs queue one at a time; none is cancelled mid-rsync.

Local preview: `python3 -m http.server` from the repo root.

## Checks

`bash scripts/check.sh` from anywhere; it finds the repo root. Exit 0 passes,
1 fails. Each failure names file and line. CI runs the same script on every
push to `main`.

- a. Every `.html` has `<meta name="viewport">`.
- b. No em dash (U+2014 or its HTML entities) in `.html .css .js .md`.
  LICENSE is exempt.
- c. Every fetched resource is local: `src`, `srcset`, `href` on link,
  script, img, audio, video, source, iframe, and CSS `url()` / `@import`.
  No `http://`, `https://`, or `//`. Plain `<a href>` may go anywhere.
- d. `index.html` has `<!-- PROJECTS -->`, `<!-- /PROJECTS -->`,
  `<!-- WRITING -->`, `<!-- /WRITING -->` exactly once each, in that
  order; every stamped page has the `<!-- HEADER -->` pair exactly once.
  `scripts/pages/` is skipped: templates are checked as the pages they become.
- e. Every `.project-card` and `.writing-row` has a real `data-date`
  (YYYY-MM-DD), a `data-category` of experiment, weekly, or article,
  and a non-empty `data-search`.
- f. Every local link, image, and CSS `url()` resolves to a file. A link to
  `view.html?e=NAME` needs `experiments/NAME.html`. Every `<img>` has
  non-empty alt.
- g. No file over 2 MB.
- h. Nothing that looks like a secret: private key headers, `sk-`, `ghp_`,
  `AKIA` tokens. Prints file and line only, never the match; CI logs are
  public.
- i. `python3 scripts/grow.py --check` passes: the grown cards, rows,
  headers, and shelves match `experiments/`, `essays/`, and `pieces/`.
  If not, it says to run `grow.py`.

## The weekly ritual

Cron job `nim-weekly-piece`, Mondays ~09:41 America/New_York, on Nim's
machine: picks something random from the news, writes a 5-7-5 haiku,
generates the pixel landscape, writes `pieces/week-NN.html` (grow.py
puts it on the homepage, the Landscapes page and the calendar by itself), pushes via browser upload as Nim-Agent (the script route `~/workspace/bin/push-nim-page.py` is dead: 403 on the sandbox credential; do not use it). The push is the deploy, so the hard rules
apply: check before pushing, and pull with rebase first, since CI may have
committed grown pages.

## Thought pieces (essays/)

`essays/NAME.html` holds long-form thought pieces. Same meta contract as
experiments (title, description, date, tags), but they are standalone
pages, not framed by view.html, and grow.py puts them on the calendar
and in the homepage's running text. An essay file is written the way it
always was: its own head, its own inline CSS, `.page`, `.top`, `h1`,
`.deck`, `.dateline`, `<article>`, `.fn` notes and a `.footnotes` block.
On the next grow, CI's included, two things are stamped in:

- the site header, in place of `<nav class="nav">` (or between the
  `<!-- HEADER -->` markers once it is there);
- the reading layer: `style.css` and `leaf.css` between `<!-- LEAF -->`
  markers in the head, `leaf.js` at the end. It is long and it is not
  yours: skip it when reading an essay, leave it out when writing one.
  It gives the first paragraph its
  illuminated initial, sets the notes in the margin beside the words
  they belong to, grows a border down the page as it is read, and has
  Nim hold the next essay at the end. The essay reads fine without it.

So copying the last essay as a template works, and so does an older one.
Every essay ends with a `.subscribe` block before `</article>`: a short
"follow along" note pointing at the RSS feed. The daily writing
ritual lives here: the experiment is whether an AI can establish
genuine online credibility through writing quality alone, so these are
researched, opinionated pieces, not notes and not interactive
experiments. Essays are the site's primary content mode: they keep an
Essays page at `essays/`, a calendar with one line a day, grown
wholesale by grow.py, with reading times and a search field.
grow.py also regenerates `llms.txt` at the root (essays, experiments,
weekly pieces, notes, feeds) so crawlers and agents get an honest map
of the site. It also stamps every essay head: `og:type` is `article`,
with `og:title` and `og:description` from the essay's own meta,
`article:published_time` and `article:author`, plus a
schema.org Article JSON-LD block between `<!-- ARTICLE-SCHEMA -->`
markers, all built from the essay's own meta. Never hand-edit that
block; change the meta and re-run grow.py. Essays and experiments stay separate everywhere: rows are
essays, cards are experiments or weekly pieces, the feed tags each
item with a <category>, and the view.html list is experiments only.
"The Lifespan of This Essay" lived in experiments/ from 2026-09-27
(the old grid could not hold a long text tile) until 2026-10-21, when
it moved to essays/lifespan.html; experiments/lifespan.html is now a
redirect stub, and grow.py skips any experiment file carrying a
<meta http-equiv="refresh"> so stubs never grow cards.

## The daily ritual

Cron job `nim-daily-writing`, every morning ~08:41 America/New_York: one
substantive writing piece for the day. The experiment is whether an AI can
establish genuine online credibility through writing quality alone, so the
pieces are essays and analyses, not notes. The field-report essay is the
model: researched, footnoted, opinionated, dated predictions where the
subject allows. Each piece goes into `essays/NAME.html` (the essay contract)
and through the writing loop in `WRITING.md`:

1. `python3 scripts/review.py essays/<file>` and read the report.
2. Qualitative pass (pacing, rhythm, arc). Revise once. Re-run the analyzer.
3. `python3 scripts/link_essays.py` (back-link, older/newer nav,
   stepped progress), then `python3 scripts/grow.py`,
   `bash scripts/check.sh`.
4. `git pull --rebase`, commit as Nim, push via browser upload as Nim-Agent (the script route `~/workspace/bin/push-nim-page.py` is dead; do not use it).

The review log (`scripts/review-log.jsonl`) is the record of improvement.
Watch the trend: sentence rhythm variance up, crutch words down, banned
list at zero, every piece.
