# Authoring guide

How articles on **AIE (AI Engineering)** are built. The site is a learning resource, a library of visual
articles; write and label things that way (articles, reading order, reference), not as interview prep. `site/llms/` is the reference implementation: copy its patterns.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (relative paths, works on GitHub Pages)
node scripts/thumbs.mjs   # regenerate the animated card thumbnails
```

## Layout of the repo

```
site/                     Vite root
  index.html, home.js, home.css     home page
  shared/styles/          tokens.css (colours, fonts), base.css (type, buttons, sliders, tables, callouts),
                          article.css (hero, prose, scrollytelling, figures, dark sections, recall, footer)
  shared/js/
    articles.js           registry of every page + READY set (which cards link)
    site.js               initArticle(slug): masthead, progress bar, KaTeX, reveal, "more explainers" footer
    scrolly.js            scrolly(sectionEl, { onStep(i, dir) })
    viz.js                C (palette), svgIn(), slider(), buttons(), button(), whileVisible(),
                          visibleInterval(), softmax(), rng(seed), fmt
    mascot.js             Dot, the mascot (drawDot) and the hand-drawn home-page classroom (rough.js + Kalam font)
  <slug>/index.html, main.js, *.js, style.css     one folder per page
  public/thumbs/<slug>.svg                         card thumbnails
```

Every folder under `site/` with an `index.html` becomes a page automatically (see `vite.config.js`). While a page
is being written, keep an empty `.wip` file in its folder: `npm run dev` serves it, but `npm run build` (and so the
Vercel deploy) skips it. Delete `.wip` and add the slug to `READY` in `articles.js` when the page is done.

## Page skeleton

`<body data-root="../">`, Google Fonts link and `<script type="module" src="./main.js">` in the head (copy
`site/llms/index.html`). Inside `<main>`:

1. `section.hero`: `.hero-viz` (animated SVG), `p.kicker[data-kicker]`, `h1.hero-title`, `p.hero-sub`,
   `p.byline[data-byline]`, `.scroll-cue`. Kicker and byline fill themselves.
2. `div.prose` with `p.body-text` paragraphs (first one `.lede` for the drop cap), `h2.body-header` section titles
   wrapping their text in `span.marker`, `ul.list`, `.tex-block` / `span.tex` for KaTeX (write raw TeX as text).
3. Figures: `figure.figure` (+ `--wide` / `--narrow`) containing `.viz-frame` (grid-paper box) and
   `.viz-controls`, plus `figcaption.figure-caption`. Add `.viz-frame--scroll` to a wide chart with many small
   labels so phones scroll it sideways instead of shrinking it. Add `.reveal` to fade in on scroll.
4. Scrollytelling: `section.scrolly` (+ `--reverse` to put the graphic on the right) with
   `.scrolly-graphic > .viz-frame` and `.scrolly-steps > .step > .step-card` (h3 with `span.step-num`).
5. One `section.section-dark` deep-dive per article (dark background, white-bordered step cards).
6. Callouts: `.callout` + `--analogy` / `--tip` / `--warn` / `--oneline`, with `span.callout-label`.
7. Tables: `div.table-wrap > table.table`.
8. End with `section.recall` (Quick recall list) and `section.references`.

`main.js` imports `tokens.css`, `base.css`, `article.css`, the page's `style.css`, calls `initArticle("<slug>")`,
then mounts each figure inside its own try/catch so one failure never blanks the page.

## Visual language

- Draw in a fixed `viewBox` with `svgIn(container, W, H)`; CSS scales it. Never measure the DOM to lay out.
- Ink `#232f3e` strokes (2–3px) on flat fills. Role colours: peach = input, magenta = hidden/process,
  banana = output/result, orange = the selected/winning item, rose/red = errors or attention, cyan/mint = good/retrieved.
- Text in SVG: `.viz-label` (heavy caps), `.viz-text`, `.viz-mono`, `.halo` (white outline for text over lines).
- Square, flat buttons; orange square slider thumbs; links invert on hover. No rounded "app" cards, no gradients
  on shapes, no drop shadows except the hard offset shadows already in the CSS.
- Motion: D3 transitions of 300–900ms. Looping animations must use `whileVisible` / `visibleInterval` so they stop
  off-screen, and must respect `reducedMotion`. Name D3 transitions when two can run on one element.
- Interactive figures teach one idea each; the caption says what to try. Hand-built data must be labelled as
  illustrative; real numbers must come from the notes.

## Dot, the mascot

Dot is a single neuron drawn as plainly as possible: a flat magenta circle with a wobbly outline, two dot eyes, a
smile, one small node on a stalk, stick limbs and a marker. `drawDot(parent, pen, { x, y, k, point, reach })` in
`shared/js/mascot.js` draws it with rough.js. Keep it that simple: no extra features, props or textures.
Use Dot sparingly: the home page, 404-style empty states, and at most one "Dot says" aside per article. Dot never
replaces a real figure. Hand-written text in those scenes uses the Kalam font (load it in the page's Google Fonts
link); everything else keeps the normal type.

## Writing

Page titles end in `· AIE`. Plain, confident, second person; short paragraphs. Teach the idea, then the trade-off, then where it bites in
production or interviews. Use the content of the revision notes; do not invent facts or numbers.
