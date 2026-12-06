// F11: the ten practical coding prompts as a saved checklist.
import { CODING } from "./qa.js";
import { store } from "./store.js";

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// `code` spans in the extracted text become <code>.
const fmtItem = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

/** Split "Title: details" so the title can be set heavier. */
function split(s) {
  const i = s.indexOf(": ");
  if (i > 0 && i < 48) return [s.slice(0, i + 1), s.slice(i + 2)];
  const j = s.search(/ with | \(| per /);
  return j > 0 && j < 40 ? [s.slice(0, j), s.slice(j + 1)] : [s, ""];
}

export function mountCoding(sel) {
  const root = document.querySelector(sel);
  root.classList.add("coding");
  root.innerHTML = `
    <div class="coding-head">
      <p class="coding-intro">Ten small systems from the notes. Practise each in 45–60 minutes with tests.</p>
      <div class="coding-meter" aria-live="polite"></div>
    </div>
    <ol class="coding-list">
      ${CODING.items
        .map((item, i) => {
          const [title, rest] = split(item);
          return `<li class="coding-item">
            <input type="checkbox" id="coding-${i}" data-i="${i}" />
            <label for="coding-${i}">
              <span class="coding-num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
              <span class="coding-box" aria-hidden="true"></span>
              <span class="coding-text"><b>${fmtItem(title)}</b>${rest ? ` ${fmtItem(rest)}` : ""}</span>
            </label>
          </li>`;
        })
        .join("")}
    </ol>
    <div class="coding-foot">
      <button type="button" class="btn btn--sm coding-reset">Clear checklist</button>
    </div>`;

  const meter = root.querySelector(".coding-meter");
  const boxes = [...root.querySelectorAll("input[type=checkbox]")];

  function render() {
    boxes.forEach((b) => {
      b.checked = store.coding(+b.dataset.i);
      b.closest("li").classList.toggle("is-done", b.checked);
    });
    const done = boxes.filter((b) => b.checked).length;
    meter.innerHTML = `<b>${done}</b><span>/ ${boxes.length} practised</span>
      <span class="coding-cells" aria-hidden="true">${boxes.map((b) => `<i class="${b.checked ? "on" : ""}"></i>`).join("")}</span>`;
  }

  root.addEventListener("change", (e) => {
    const b = e.target.closest("input[type=checkbox]");
    if (b) store.setCoding(+b.dataset.i, b.checked);
  });
  root.querySelector(".coding-reset").addEventListener("click", () => store.resetCoding());
  store.subscribe(render);
  render();
}
