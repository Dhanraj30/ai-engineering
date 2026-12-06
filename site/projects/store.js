// Which projects you have built, saved in localStorage so the roadmap, the
// project plans and the skills matrix agree. Fails soft (private mode etc.).
const KEY = "aie-projects-done";

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "[]");
    return new Set(Array.isArray(d) ? d.filter((n) => Number.isInteger(n) && n >= 1 && n <= 12) : []);
  } catch {
    return new Set();
  }
}

let done = load();
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify([...done].sort((a, b) => a - b)));
  } catch {
    /* storage unavailable: ticks last for this visit only */
  }
  emit();
}

export const store = {
  isDone: (n) => done.has(n),
  count: () => done.size,
  set(n, on) {
    if (on) done.add(n);
    else done.delete(n);
    save();
  },
  reset() {
    done = new Set();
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
  done = load();
  emit();
});
