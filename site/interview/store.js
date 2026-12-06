// Progress saved in localStorage: which questions you knew, which to review,
// and which coding prompts you have practised. Fails soft (private mode etc.).
const KEY = "cw:interview:v1";

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { marks: d.marks || {}, coding: Array.isArray(d.coding) ? d.coding : [] };
  } catch {
    return { marks: {}, coding: [] };
  }
}

let data = load();
const listeners = new Set();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable: progress lasts for this visit only */
  }
  listeners.forEach((fn) => fn());
}

export const store = {
  /** "known" | "review" | undefined */
  mark: (n) => data.marks[n],
  setMark(n, value) {
    if (value) data.marks[n] = value;
    else delete data.marks[n];
    save();
  },
  coding: (i) => data.coding.includes(i),
  setCoding(i, on) {
    data.coding = data.coding.filter((x) => x !== i);
    if (on) data.coding.push(i);
    save();
  },
  resetMarks() {
    data.marks = {};
    save();
  },
  resetCoding() {
    data.coding = [];
    save();
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

// Keep two open tabs in sync.
addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  data = load();
  listeners.forEach((fn) => fn());
});
