// Dark scrollytelling scene: one model through the post-training pipeline.
import { scrolly } from "../shared/js/scrolly.js";
import { reducedMotion } from "../shared/js/viz.js";

const STAGES = ["Pre-training", "SFT", "Preference", "RL · verifiable"];

const CHAT = [
  {
    user: "How do I boil an egg?",
    model:
      "How do I boil an egg without cracking it? How do I peel a boiled egg? How long do eggs last in the fridge? 10 egg recipes you'll love…",
    tag: "continues the document",
  },
  {
    user: "How do I boil an egg?",
    model: "Put the egg in boiling water for 9–12 minutes, then cool it in cold water before peeling.",
    tag: "answers, then stops",
  },
  {
    user: "How do I boil an egg?",
    model:
      "Lower the egg gently into boiling water. Simmer 7 minutes for a jammy yolk or 11 for hard-boiled, then move it to ice water for 2 minutes so it peels cleanly.",
    tag: "the answer people prefer",
  },
  {
    user: "What is 17 × 24?",
    model: "Thinking: 17 × 24 = 17 × 20 + 17 × 4 = 340 + 68 = 408. Answer: 408",
    tag: "reasons, then answers",
  },
];

const PANELS = [
  `<div class="pt-label">Training data · trillions of tokens</div>
   <div class="pt-stream" aria-hidden="true">
     <div class="pt-lane"><span>en.wikipedia.org › Egg</span><span>def boil(egg, minutes=9):</span><span>Chapter 3. The kitchen was quiet…</span><span>forum › how long to boil eggs?</span><span>10 egg recipes you'll love</span><span>en.wikipedia.org › Egg</span><span>def boil(egg, minutes=9):</span><span>Chapter 3. The kitchen was quiet…</span></div>
     <div class="pt-lane pt-lane--slow"><span>arXiv: Attention Is All You Need</span><span>news › markets rally</span><span>README.md · Installation</span><span>Q: capital of France? A: Paris</span><span>arXiv: Attention Is All You Need</span><span>news › markets rally</span><span>README.md · Installation</span></div>
   </div>
   <p class="pt-caption">Objective: predict the next token. Nobody told it to answer questions.</p>`,
  `<div class="pt-label">Demonstration data · (prompt, ideal response)</div>
   <div class="pt-pairs">
     <div class="pt-pair"><b>Prompt</b> Translate “thank you” to French.<br/><b>Ideal</b> Merci.</div>
     <div class="pt-pair"><b>Prompt</b> Summarise this email in one line.<br/><b>Ideal</b> The launch moves to Friday; no action needed.</div>
     <div class="pt-pair"><b>Prompt</b> How do I boil an egg?<br/><b>Ideal</b> Put the egg in boiling water for 9–12 minutes…</div>
   </div>
   <p class="pt-caption">Tens of thousands of curated pairs teach the <em>format</em> of being an assistant.</p>`,
  `<div class="pt-label">Comparisons · which answer is better?</div>
   <div class="pt-ab">
     <div class="pt-card pt-win"><b>A</b> Simmer 7 min for jammy, 11 for hard-boiled, then ice water.<span class="pt-stamp">preferred</span></div>
     <div class="pt-card"><b>B</b> Boil it until it's done.</div>
   </div>
   <div class="pt-flow"><span>A ≻ B</span>→<span class="pt-box">reward model</span>→<span class="pt-box">RL update (PPO)</span></div>
   <p class="pt-caption"><b>DPO</b> skips the reward model: it raises the likelihood of A relative to B directly.</p>`,
  `<div class="pt-label">GRPO · one prompt, a group of sampled answers</div>
   <table class="pt-grpo">
     <thead><tr><th>sample</th><th>answer</th><th>reward</th><th>advantage</th></tr></thead>
     <tbody>
       <tr><td>1</td><td>408</td><td>1 ✓</td><td><span class="pt-adv pos" style="--w:50%">+0.5</span></td></tr>
       <tr><td>2</td><td>398</td><td>0 ✗</td><td><span class="pt-adv neg" style="--w:50%">−0.5</span></td></tr>
       <tr><td>3</td><td>408</td><td>1 ✓</td><td><span class="pt-adv pos" style="--w:50%">+0.5</span></td></tr>
       <tr><td>4</td><td>418</td><td>0 ✗</td><td><span class="pt-adv neg" style="--w:50%">−0.5</span></td></tr>
     </tbody>
   </table>
   <p class="pt-caption">Advantage = reward − group mean (0.5). Correct reasoning paths are reinforced; no critic model needed.</p>`,
];

export function mountTraining() {
  const root = document.querySelector("#training-viz");
  root.innerHTML = `
    <div class="pt">
      <ol class="pt-stages">${STAGES.map((s) => `<li>${s}</li>`).join("")}</ol>
      <div class="pt-chat">
        <div class="pt-msg pt-user"><span class="pt-who">User</span><p></p></div>
        <div class="pt-msg pt-model"><span class="pt-who">Model <i></i></span><p></p></div>
      </div>
      <div class="pt-panels">${PANELS.map((p) => `<div class="pt-panel">${p}</div>`).join("")}</div>
    </div>`;

  const stages = root.querySelectorAll(".pt-stages li");
  const panels = root.querySelectorAll(".pt-panel");
  const userP = root.querySelector(".pt-user p");
  const modelP = root.querySelector(".pt-model p");
  const tag = root.querySelector(".pt-model i");
  let typer = null;

  function type(text) {
    clearInterval(typer);
    if (reducedMotion) return void (modelP.textContent = text);
    let i = 0;
    modelP.textContent = "";
    typer = setInterval(() => {
      i += 2;
      modelP.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(typer);
    }, 18);
  }

  function go(step) {
    stages.forEach((li, i) => {
      li.classList.toggle("is-done", i < step);
      li.classList.toggle("is-current", i === step);
    });
    panels.forEach((p, i) => p.classList.toggle("is-active", i === step));
    userP.textContent = CHAT[step].user;
    tag.textContent = `· ${CHAT[step].tag}`;
    root.querySelector(".pt-model").classList.toggle("is-base", step === 0);
    type(CHAT[step].model);
  }

  scrolly(document.querySelector("#training-scrolly"), { onStep: go });
}
