# AIE · Visual articles on AI engineering

A free collection of visual, interactive articles on how large language models work and how the systems around
them are built: tokens and attention, evaluation, prompting, retrieval, agents, finetuning, inference, production and
the forward-deployed engineer's job, plus a question bank, project ideas and a cheat sheet for practice. Each article
is a scrollytelling page built around hand-made D3 figures you can drag, scroll and play with.

The articles follow the chapter structure of Chip Huyen's *AI Engineering* (O'Reilly, 2025) and draw on 2025–26
sources listed at the end of each one. The visual-essay format is inspired by
[MLU-Explain](https://mlu-explain.github.io/). Interactive figures are simplified teaching models, not benchmarks.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # static site in dist/ (relative paths, deploys anywhere, including GitHub Pages)
npm run preview   # serve the build
```

## Stack

Vite (multi-page, no framework), vanilla JS modules, [D3 v7](https://d3js.org/), [KaTeX](https://katex.org/) for
maths, [rough.js](https://roughjs.com/) for the hand-drawn mascot scene. Fonts: Archivo, Public Sans, JetBrains
Mono and Kalam (Google Fonts). No build-time data: every figure is drawn in the browser, including a real BPE
tokenizer trained on page load.

## Layout

```
site/                     Vite root
  index.html              home
  <slug>/                 one folder per chapter: index.html, main.js, figure modules, style.css
  shared/js/              articles.js (registry), site.js (chrome), scrolly.js, viz.js, mascot.js
  shared/styles/          tokens.css, base.css, article.css, mascot.css
  public/thumbs/          animated SVG card thumbnails (node scripts/thumbs.mjs regenerates them)
```

See [AUTHORING.md](AUTHORING.md) for how a page is put together and the visual rules every figure follows.

## Meet Dot

Dot is the site's mascot: a single neuron, drawn as plainly as possible (a round node, two dot eyes, one small node
on a stalk, stick limbs and a marker). Dot explains next-token prediction on the home page whiteboard.
