// Scrollytelling engine. Markup:
//
//   <section class="scrolly">
//     <div class="scrolly-graphic"> ...sticky visual... </div>
//     <div class="scrolly-steps">
//       <div class="step"><div class="step-card">...</div></div>
//       ...
//     </div>
//   </section>
//
// A step becomes active when the top of its card crosses `offset` (fraction of
// the viewport height, measured from the top). Uses a rAF-throttled scroll
// listener rather than IntersectionObserver so fast scrolls and jumps (e.g.
// from a link) never skip a state.

export function scrolly(root, { onStep, onProgress, offset = 0.62 } = {}) {
  const steps = [...root.querySelectorAll(".step")];
  const cards = steps.map((s) => s.querySelector(".step-card") ?? s);
  let current = -1;
  let ticking = false;

  function update() {
    ticking = false;
    const line = innerHeight * offset;
    let idx = 0;
    for (let k = 0; k < cards.length; k++) {
      if (cards[k].getBoundingClientRect().top <= line) idx = k;
    }
    if (idx !== current) {
      const direction = idx > current ? "down" : "up";
      current = idx;
      steps.forEach((s, j) => s.classList.toggle("is-active", j === idx));
      onStep?.(idx, direction, steps[idx]);
    }
    if (onProgress) {
      const r = steps[idx].getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (line - r.top) / r.height));
      onProgress(idx, p);
    }
  }

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  update();

  return {
    get index() {
      return current;
    },
    destroy() {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    },
  };
}
