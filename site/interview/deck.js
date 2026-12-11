// The flashcard deck: topic chips, search, status filter, shuffle, a flipping
// card with keyboard shortcuts, a read-all list mode and per-topic progress.
import { TOPICS } from "./questions.js";
import { store } from "./store.js";
import { reducedMotion } from "../shared/js/viz.js";

export const SHORT = {
  F1: "Fundamentals",
  F2: "Sampling",
  F3: "Prompting",
  F4: "RAG",
  F5: "Agents",
  F6: "Finetuning",
  F7: "Evaluation",
  F8: "Inference",
  F9: "Production",
  F10: "FDE",
};

export const TONE = {
  F1: "var(--peach)",
  F2: "var(--banana)",
  F3: "var(--magenta)",
  F4: "var(--cyan)",
  F5: "var(--orange)",
  F6: "var(--pink)",
  F7: "var(--mint)",
  F8: "var(--salmon)",
  F9: "var(--mist)",
  F10: "var(--coral)",
};

const ALL = TOPICS.flatMap((t) => t.questions.map((q) => ({ ...q, topic: t.id, topicTitle: t.title })));
const BY_N = new Map(ALL.map((q) => [q.n, q]));
const STATUS_LABEL = { known: "Knew it", review: "Review again" };

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Escape `text` and wrap case-insensitive matches of `query` in <mark>. */
function hl(text, query) {
  if (!query) return esc(text);
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  let out = "";
  let i = 0;
  for (let j = lower.indexOf(q); j !== -1; j = lower.indexOf(q, i)) {
    out += esc(text.slice(i, j)) + `<mark>${esc(text.slice(j, j + q.length))}</mark>`;
    i = j + q.length;
  }
  return out + esc(text.slice(i));
}

function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function mountDeck(sel) {
  const root = document.querySelector(sel);
  root.classList.add("deck");
  root.innerHTML = `
    <div class="deck-topics" role="group" aria-label="Filter by topic"></div>
    <div class="deck-bar">
      <label class="deck-search">
        <span class="control-label"><span>Search</span></span>
        <input class="text-input" type="search" placeholder="e.g. KV cache, LoRA, injection" aria-describedby="deck-count" />
      </label>
      <div class="control deck-status-ctl">
        <span class="control-label" id="deck-status-label"><span>Show</span></span>
        <div class="btn-group deck-status" role="group" aria-labelledby="deck-status-label"></div>
      </div>
      <div class="control">
        <span class="control-label" id="deck-order-label"><span>Order</span></span>
        <div class="btn-group" role="group" aria-labelledby="deck-order-label">
          <button type="button" class="btn btn--sm" data-order="in">In order</button>
          <button type="button" class="btn btn--sm" data-order="shuffle" title="Click again to reshuffle">Shuffle</button>
        </div>
      </div>
      <div class="control">
        <span class="control-label" id="deck-mode-label"><span>View</span></span>
        <div class="btn-group" role="group" aria-labelledby="deck-mode-label">
          <button type="button" class="btn btn--sm" data-mode="cards">Flashcards</button>
          <button type="button" class="btn btn--sm" data-mode="list">Read list</button>
        </div>
      </div>
    </div>
    <p class="deck-count" id="deck-count" aria-live="polite"></p>
    <div class="deck-main">
      <div class="deck-stage">
        <div class="fc-wrap">
          <div class="flashcard" tabindex="0" role="group" aria-roledescription="flashcard">
            <div class="fc-inner">
              <div class="fc-face fc-front"></div>
              <div class="fc-face fc-back"></div>
            </div>
          </div>
        </div>
        <div class="deck-strip" aria-hidden="true"></div>
        <div class="deck-controls">
          <div class="btn-group">
            <button type="button" class="btn" data-act="prev"><span aria-hidden="true">←</span> Prev</button>
            <button type="button" class="btn deck-flip" data-act="flip">Flip</button>
            <button type="button" class="btn" data-act="next">Next <span aria-hidden="true">→</span></button>
          </div>
          <div class="btn-group">
            <button type="button" class="btn deck-mark deck-mark--review" data-act="review" aria-pressed="false">Review again</button>
            <button type="button" class="btn deck-mark deck-mark--known" data-act="known" aria-pressed="false">Knew it</button>
          </div>
          <button type="button" class="btn deck-timer" data-act="timer" aria-pressed="false"><span class="deck-timer-dial" aria-hidden="true"></span><span class="deck-timer-text">60 s timer</span></button>
        </div>
        <ul class="deck-keys" aria-label="Keyboard shortcuts">
          <li><kbd>Space</kbd> flip</li>
          <li><kbd>←</kbd><kbd>→</kbd> prev / next</li>
          <li><kbd>K</kbd> knew it</li>
          <li><kbd>R</kbd> review again</li>
          <li><kbd>T</kbd> 60 s timer</li>
        </ul>
      </div>
      <div class="deck-list" hidden>
        <div class="deck-list-bar">
          <button type="button" class="btn btn--sm" data-act="cover" aria-pressed="false">Cover answers</button>
          <span class="deck-list-hint">Cover the answers to test yourself, then reveal one at a time.</span>
        </div>
        <div class="deck-list-body"></div>
      </div>
      <aside class="deck-side" aria-labelledby="deck-progress-title">
        <h3 id="deck-progress-title">Your progress</h3>
        <div class="prog-total"></div>
        <div class="prog-rows"></div>
        <button type="button" class="btn btn--sm prog-reset" data-act="reset">Reset progress</button>
        <p class="prog-note">Saved in this browser only.</p>
      </aside>
    </div>
    <p class="sr-only deck-live" aria-live="polite"></p>`;

  const $ = (s) => root.querySelector(s);
  const topicsEl = $(".deck-topics");
  const searchEl = $(".deck-search input");
  const countEl = $(".deck-count");
  const card = $(".flashcard");
  const inner = $(".fc-inner");
  const front = $(".fc-front");
  const back = $(".fc-back");
  const strip = $(".deck-strip");
  const stage = $(".deck-stage");
  const list = $(".deck-list");
  const listBody = $(".deck-list-body");
  const live = $(".deck-live");
  const timerBtn = $(".deck-timer");
  const timerText = $(".deck-timer-text");
  const timerDial = $(".deck-timer-dial");
  const resetBtn = $(".prog-reset");

  const state = {
    topic: "all",
    query: "",
    status: "all",
    order: "in",
    perm: null, // Map n -> rank when shuffled
    mode: "cards",
    deck: [],
    idx: 0,
    flipped: false,
    covered: false,
  };

  /* ---------- topic chips ---------- */
  const chipDefs = [{ id: "all", label: "All topics", count: ALL.length }].concat(
    TOPICS.map((t) => ({ id: t.id, label: SHORT[t.id], title: t.title, count: t.questions.length }))
  );
  topicsEl.innerHTML = chipDefs
    .map(
      (c) => `<button type="button" class="btn btn--sm topic-chip" data-topic="${c.id}" aria-pressed="false"
        aria-label="${c.title ? `${c.id} ${esc(c.title)}` : c.label}, ${c.count} questions">
        ${c.id === "all" ? "" : `<span class="topic-swatch" style="background:${TONE[c.id]}" aria-hidden="true"></span><span class="topic-id">${c.id}</span>`}
        <span>${c.label}</span><span class="topic-count">${c.count}</span></button>`
    )
    .join("");

  /* ---------- status filter ---------- */
  const statusEl = $(".deck-status");
  const STATUS = [
    ["all", "All"],
    ["unseen", "Unseen"],
    ["review", "To review"],
    ["known", "Known"],
  ];
  statusEl.innerHTML = STATUS.map(([v, l]) => `<button type="button" class="btn btn--sm" data-status="${v}" aria-pressed="false">${l}</button>`).join("");

  /* ---------- deck building ---------- */
  function matches(q) {
    if (state.topic !== "all" && q.topic !== state.topic) return false;
    const m = store.mark(q.n);
    if (state.status === "unseen" && m) return false;
    if (state.status !== "all" && state.status !== "unseen" && m !== state.status) return false;
    if (state.query) {
      const s = state.query.toLowerCase();
      if (!(`q${q.n} ${q.q} ${q.a}`.toLowerCase().includes(s))) return false;
    }
    return true;
  }

  function rebuild(keepN = state.deck[state.idx]?.n) {
    let deck = ALL.filter(matches);
    if (state.order === "shuffle" && state.perm) deck.sort((a, b) => state.perm.get(a.n) - state.perm.get(b.n));
    state.deck = deck;
    const k = deck.findIndex((q) => q.n === keepN);
    state.idx = k >= 0 ? k : 0;
    state.flipped = false;
    syncControls();
    const t = state.topic === "all" ? "all topics" : `${state.topic} ${SHORT[state.topic]}`;
    countEl.textContent = deck.length
      ? `${deck.length} question${deck.length === 1 ? "" : "s"} · ${t}${state.query ? ` · matching “${state.query}”` : ""}${state.order === "shuffle" ? " · shuffled" : ""}`
      : "No questions match these filters.";
    if (state.mode === "cards") renderCard(false);
    else renderList();
  }

  function syncControls() {
    root.querySelectorAll("[data-topic]").forEach((b) => {
      const on = b.dataset.topic === state.topic;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
    });
    statusEl.querySelectorAll("[data-status]").forEach((b) => {
      const on = b.dataset.status === state.status;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
    });
    root.querySelectorAll("[data-order]").forEach((b) => {
      const on = b.dataset.order === state.order;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
    });
    root.querySelectorAll("[data-mode]").forEach((b) => {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
    });
    stage.hidden = state.mode !== "cards";
    list.hidden = state.mode !== "list";
  }

  /* ---------- card ---------- */
  const stamp = (m) => (m ? `<span class="fc-stamp fc-stamp--${m}">${STATUS_LABEL[m]}</span>` : "");

  function renderCard(animate = true, dir = 1) {
    stopTimer();
    const q = state.deck[state.idx];
    const empty = !q;
    card.classList.toggle("is-empty", empty);
    root.querySelectorAll(".deck-controls button").forEach((b) => (b.disabled = empty));
    // Snap back to the question side without showing the next answer mid-flip.
    inner.classList.add("no-anim");
    card.classList.remove("is-flipped");
    void inner.offsetWidth;
    inner.classList.remove("no-anim");
    state.flipped = false;

    if (empty) {
      front.innerHTML = `<div class="fc-head"><span>No cards</span></div>
        <div class="fc-body"><p class="fc-q">Nothing matches these filters.</p>
        <p class="fc-hint">Clear the search or pick another topic or status.</p></div>`;
      back.innerHTML = "";
      card.setAttribute("aria-label", "No matching questions");
      strip.innerHTML = "";
      setFaces();
      return;
    }
    const m = store.mark(q.n);
    card.style.setProperty("--tone", TONE[q.topic]);
    front.innerHTML = `
      <div class="fc-head"><span class="fc-topic">${q.topic} · ${esc(q.topicTitle)}</span><span class="fc-num">Q${q.n}</span></div>
      <div class="fc-body">
        <p class="fc-label">Question</p>
        <p class="fc-q">${hl(q.q, state.query)}</p>
        <p class="fc-hint">Say your answer out loud in under a minute, then flip.</p>
      </div>${stamp(m)}`;
    back.innerHTML = `
      <div class="fc-head"><span class="fc-topic">Answer</span><span class="fc-num">Q${q.n}</span></div>
      <div class="fc-body">
        <p class="fc-label">${esc(q.q)}</p>
        <p class="fc-a">${hl(q.a, state.query)}</p>
        <p class="fc-shape">Did yours have <b>definition</b> → <b>example</b> → <b>trade-off</b>?</p>
      </div>${stamp(m)}`;
    card.setAttribute("aria-label", `Question ${state.idx + 1} of ${state.deck.length}`);
    setFaces();
    syncMarks();
    renderStrip();
    if (animate && !reducedMotion) {
      card.classList.remove("slide-l", "slide-r");
      void card.offsetWidth;
      card.classList.add(dir > 0 ? "slide-r" : "slide-l");
    }
  }

  function setFaces() {
    // Only the visible face is exposed to assistive tech and the tab order.
    front.toggleAttribute("inert", state.flipped);
    back.toggleAttribute("inert", !state.flipped);
    front.setAttribute("aria-hidden", state.flipped);
    back.setAttribute("aria-hidden", !state.flipped);
    $(".deck-flip").textContent = state.flipped ? "Show question" : "Flip";
  }

  function syncMarks() {
    const q = state.deck[state.idx];
    const m = q && store.mark(q.n);
    root.querySelectorAll(".deck-mark").forEach((b) => {
      const on = b.dataset.act === m;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
    });
  }

  function renderStrip() {
    const n = state.deck.length;
    strip.innerHTML = `<div class="deck-strip-cells">${state.deck
      .map((q, i) => `<span class="${store.mark(q.n) || "unseen"}${i === state.idx ? " is-current" : ""}"></span>`)
      .join("")}</div><span class="deck-strip-pos">${state.idx + 1} / ${n}</span>`;
  }

  function announce(msg) {
    live.textContent = "";
    // A fresh text node makes screen readers announce repeated messages too.
    requestAnimationFrame(() => (live.textContent = msg));
  }

  function flip() {
    if (!state.deck.length) return;
    state.flipped = !state.flipped;
    card.classList.toggle("is-flipped", state.flipped);
    setFaces();
    const q = state.deck[state.idx];
    announce(state.flipped ? `Answer to Q${q.n}: ${q.a}` : `Question Q${q.n}: ${q.q}`);
  }

  function go(delta) {
    const n = state.deck.length;
    if (!n) return;
    const wrapped = (state.idx + delta < 0) || (state.idx + delta >= n);
    state.idx = (state.idx + delta + n) % n;
    renderCard(true, delta);
    const q = state.deck[state.idx];
    announce(`${wrapped ? "Back to the start. " : ""}Question ${state.idx + 1} of ${n}. Q${q.n}: ${q.q}`);
  }

  let advanceT = null;
  function mark(kind) {
    const q = state.deck[state.idx];
    if (!q) return;
    const next = store.mark(q.n) === kind ? undefined : kind;
    store.setMark(q.n, next);
    syncMarks();
    renderStrip();
    root.querySelectorAll(".fc-face").forEach((f) => {
      f.querySelector(".fc-stamp")?.remove();
      if (next) f.insertAdjacentHTML("beforeend", stamp(next));
    });
    if (!next) {
      announce(`Q${q.n} cleared.`);
      return;
    }
    announce(`Q${q.n} marked ${STATUS_LABEL[next].toLowerCase()}.`);
    clearTimeout(advanceT);
    if (state.deck.length > 1) advanceT = setTimeout(() => go(1), reducedMotion ? 0 : 420);
  }

  /* ---------- 60-second timer ---------- */
  let timer = null;
  let timeLeft = 60;
  function stopTimer() {
    clearInterval(timer);
    timer = null;
    timeLeft = 60;
    timerBtn.classList.remove("is-active");
    timerBtn.setAttribute("aria-pressed", "false");
    timerText.textContent = "60 s timer";
    timerDial.style.setProperty("--p", 0);
  }
  function toggleTimer() {
    if (timer) return stopTimer();
    if (!state.deck.length) return;
    timerBtn.classList.add("is-active");
    timerBtn.setAttribute("aria-pressed", "true");
    announce("Timer started: one minute.");
    const tick = () => {
      timerText.textContent = `0:${String(timeLeft).padStart(2, "0")}`;
      timerDial.style.setProperty("--p", (60 - timeLeft) / 60);
    };
    tick();
    timer = setInterval(() => {
      timeLeft--;
      tick();
      if (timeLeft <= 0) {
        stopTimer();
        timerText.textContent = "Time!";
        if (!state.flipped) flip();
        announce("Time. Compare with the model answer.");
      }
    }, 1000);
  }

  /* ---------- list mode ---------- */
  function renderList() {
    const groups = TOPICS.map((t) => ({ t, qs: state.deck.filter((q) => q.topic === t.id) })).filter((g) => g.qs.length);
    if (state.order === "shuffle") {
      // Shuffled list reads as one sequence.
      groups.length = 0;
      if (state.deck.length) groups.push({ t: { id: "mix", title: "Shuffled" }, qs: state.deck });
    }
    list.classList.toggle("is-covered", state.covered);
    listBody.innerHTML = groups.length
      ? groups
          .map(
            ({ t, qs }) => `
        <section class="qa-group" aria-labelledby="qa-g-${t.id}">
          <h3 class="qa-group-title" id="qa-g-${t.id}">${t.id === "mix" ? "" : `<span class="topic-swatch" style="background:${TONE[t.id]}"></span>${t.id} · `}${esc(t.title)} <span>${qs.length}</span></h3>
          <ol class="qa-items">${qs.map(itemHtml).join("")}</ol>
        </section>`
          )
          .join("")
      : `<p class="qa-empty">No questions match these filters.</p>`;
  }

  function itemHtml(q) {
    const m = store.mark(q.n);
    return `<li class="qa${m ? ` is-${m}` : ""}" id="qa-${q.n}" data-n="${q.n}" style="--tone:${TONE[q.topic]}">
      <h4 class="qa-q"><span class="qa-num">Q${q.n}</span> ${hl(q.q, state.query)}</h4>
      <button type="button" class="btn btn--sm qa-reveal" aria-expanded="false" aria-controls="qa-a-${q.n}">Show answer</button>
      <p class="qa-a" id="qa-a-${q.n}">${hl(q.a, state.query)}</p>
      <div class="qa-marks btn-group" role="group" aria-label="Q${q.n} progress">
        <button type="button" class="btn btn--sm deck-mark--review${m === "review" ? " is-active" : ""}" data-qmark="review" aria-pressed="${m === "review"}">Review again</button>
        <button type="button" class="btn btn--sm deck-mark--known${m === "known" ? " is-active" : ""}" data-qmark="known" aria-pressed="${m === "known"}">Knew it</button>
      </div>
    </li>`;
  }

  listBody.addEventListener("click", (e) => {
    const li = e.target.closest(".qa");
    if (!li) return;
    const n = +li.dataset.n;
    const rv = e.target.closest(".qa-reveal");
    if (rv) {
      const open = !li.classList.contains("is-open");
      li.classList.toggle("is-open", open);
      rv.setAttribute("aria-expanded", open);
      rv.textContent = open ? "Hide answer" : "Show answer";
      return;
    }
    const b = e.target.closest("[data-qmark]");
    if (!b) return;
    const kind = b.dataset.qmark;
    const next = store.mark(n) === kind ? undefined : kind;
    store.setMark(n, next);
    li.classList.remove("is-known", "is-review");
    if (next) li.classList.add(`is-${next}`);
    li.querySelectorAll("[data-qmark]").forEach((x) => {
      const on = x.dataset.qmark === next;
      x.classList.toggle("is-active", on);
      x.setAttribute("aria-pressed", on);
    });
    announce(next ? `Q${n} marked ${STATUS_LABEL[next].toLowerCase()}.` : `Q${n} cleared.`);
  });

  /* ---------- progress panel ---------- */
  const rowsEl = $(".prog-rows");
  const totalEl = $(".prog-total");
  function counts(qs) {
    let known = 0;
    let review = 0;
    for (const q of qs) {
      const m = store.mark(q.n);
      if (m === "known") known++;
      else if (m === "review") review++;
    }
    return { known, review, unseen: qs.length - known - review, total: qs.length };
  }
  const bar = (c) =>
    `<span class="prog-bar" aria-hidden="true"><i class="known" style="width:${(c.known / c.total) * 100}%"></i><i class="review" style="width:${(c.review / c.total) * 100}%"></i></span>`;

  function renderProgress() {
    const c = counts(ALL);
    totalEl.innerHTML = `
      <div class="prog-big"><b>${c.known}</b><span>known</span></div>
      <div class="prog-big prog-big--review"><b>${c.review}</b><span>to review</span></div>
      <div class="prog-big prog-big--unseen"><b>${c.unseen}</b><span>unseen</span></div>
      ${bar(c)}`;
    rowsEl.innerHTML = TOPICS.map((t) => {
      const k = counts(t.questions);
      return `<button type="button" class="prog-row${state.topic === t.id ? " is-current" : ""}" data-topic="${t.id}" aria-pressed="${state.topic === t.id}"
        aria-label="${t.id} ${esc(t.title)}: ${k.known} known, ${k.review} to review, ${k.unseen} unseen. Show this topic.">
        <span class="prog-name"><span class="topic-swatch" style="background:${TONE[t.id]}"></span>${t.id} ${SHORT[t.id]}</span>
        <span class="prog-n">${k.known}/${k.total}</span>
        ${bar(k)}
      </button>`;
    }).join("");
  }
  store.subscribe(renderProgress);

  /* ---------- events ---------- */
  root.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t || !root.contains(t)) return;
    if (t.dataset.topic) {
      state.topic = t.dataset.topic;
      rebuild(null);
      renderProgress();
      if (t.classList.contains("prog-row")) {
        rowsEl.querySelector(`[data-topic="${state.topic}"]`)?.focus();
      }
      return;
    }
    if (t.dataset.status) {
      state.status = t.dataset.status;
      rebuild();
      return;
    }
    if (t.dataset.order) {
      state.order = t.dataset.order;
      if (state.order === "shuffle") state.perm = new Map(shuffled(ALL.map((q) => q.n)).map((n, i) => [n, i]));
      rebuild(null);
      announce(state.order === "shuffle" ? "Deck shuffled." : "Deck back in order.");
      return;
    }
    if (t.dataset.mode) {
      state.mode = t.dataset.mode;
      rebuild();
      return;
    }
    switch (t.dataset.act) {
      case "prev":
        return go(-1);
      case "next":
        return go(1);
      case "flip":
        return flip();
      case "known":
      case "review":
        return mark(t.dataset.act);
      case "timer":
        return toggleTimer();
      case "cover":
        state.covered = !state.covered;
        t.classList.toggle("is-active", state.covered);
        t.setAttribute("aria-pressed", state.covered);
        t.textContent = state.covered ? "Show all answers" : "Cover answers";
        list.classList.toggle("is-covered", state.covered);
        listBody.querySelectorAll(".qa.is-open").forEach((li) => li.classList.remove("is-open"));
        listBody.querySelectorAll(".qa-reveal").forEach((b) => {
          b.textContent = "Show answer";
          b.setAttribute("aria-expanded", "false");
        });
        return;
      case "reset":
        return reset(t);
    }
  });

  let resetArmed = null;
  function reset(btn) {
    if (!resetArmed) {
      btn.textContent = "Click again to clear all";
      btn.classList.add("is-armed");
      resetArmed = setTimeout(disarm, 4000);
      return;
    }
    disarm();
    store.resetMarks();
    rebuild();
    announce("Progress cleared.");
  }
  function disarm() {
    clearTimeout(resetArmed);
    resetArmed = null;
    resetBtn.textContent = "Reset progress";
    resetBtn.classList.remove("is-armed");
  }

  let searchT = null;
  searchEl.addEventListener("input", () => {
    clearTimeout(searchT);
    searchT = setTimeout(() => {
      state.query = searchEl.value.trim();
      rebuild(null);
    }, 120);
  });

  card.addEventListener("click", (e) => {
    if (e.target.closest("a, button")) return;
    flip();
  });

  // Keyboard shortcuts: active while the deck is on screen or focused, never while typing.
  let inView = false;
  new IntersectionObserver(([e]) => (inView = e.isIntersecting), { threshold: 0.25 }).observe(stage);
  document.addEventListener("keydown", (e) => {
    if (state.mode !== "cards" || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t.closest?.("input, textarea, select, [contenteditable]")) return;
    if (!inView && !root.contains(t)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const onControl = t !== card && t.closest?.("button, a, summary");
    if (k === " " || (k === "Enter" && t === card)) {
      if (onControl) return; // let the focused button do its own thing
      e.preventDefault();
      flip();
    } else if (k === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (k === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    } else if (k === "k") mark("known");
    else if (k === "r") mark("review");
    else if (k === "t") toggleTimer();
    else return;
    flash(k);
  });

  function flash(k) {
    const map = { " ": 0, Enter: 0, ArrowLeft: 1, ArrowRight: 1, k: 2, r: 3, t: 4 };
    const li = root.querySelectorAll(".deck-keys li")[map[k]];
    if (!li) return;
    li.classList.remove("is-hit");
    void li.offsetWidth;
    li.classList.add("is-hit");
  }

  /* ---------- deep link: #q42 opens that card ---------- */
  function fromHash() {
    const m = location.hash.match(/^#q(\d+)$/i);
    if (!m || !BY_N.has(+m[1])) return false;
    Object.assign(state, { topic: "all", status: "all", query: "", mode: "cards" });
    searchEl.value = "";
    rebuild(+m[1]);
    renderProgress();
    root.closest("section")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    card.focus({ preventScroll: true });
    return true;
  }
  addEventListener("hashchange", fromHash);

  renderProgress();
  if (!fromHash()) rebuild(null);
}
