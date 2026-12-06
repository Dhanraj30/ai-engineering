// Pure data + maths for the hybrid-retrieval figure (no DOM, testable in Node).
// BM25 is computed for real over the snippets below; the dense similarities are
// hand-set to mimic how an embedding model behaves (illustrative).

export const DOCS = [
  { id: "d1", title: "Refund policy", text: "Request a refund within 30 days of purchase. The money is returned to your original payment method." },
  { id: "d2", title: "Error ERR-4012", text: "ERR-4012 means the upload is larger than the file size limit for your plan." },
  { id: "d3", title: "Error ERR-4013", text: "ERR-4013 means your session expired. Sign in again and retry." },
  { id: "d4", title: "Upload limits", text: "Each plan sets a maximum size for every upload. Large files can take several minutes." },
  { id: "d5", title: "Billing discounts", text: "Save money with annual billing." },
  { id: "d6", title: "Returns", text: "Send hardware back within 14 days for an exchange." },
  { id: "d7", title: "Failed transfers", text: "If a transfer fails, check your connection, file size and browser version." },
  { id: "d8", title: "Cancel your plan", text: "Cancel anytime from Settings. Your plan stays active until the end of the billing period." },
  { id: "d9", title: "Payment methods", text: "We accept cards, PayPal and bank transfer for every plan." },
];

export const QUERIES = [
  {
    key: "code",
    label: "Exact code",
    text: "ERR-4012 on upload",
    relevant: "d2",
    // illustrative cosine similarities from an embedding model, top 5
    dense: [
      ["d7", 0.81],
      ["d3", 0.8],
      ["d2", 0.79],
      ["d4", 0.74],
      ["d8", 0.38],
    ],
  },
  {
    key: "para",
    label: "Paraphrase",
    text: "how do I get my money back?",
    relevant: "d1",
    dense: [
      ["d1", 0.84],
      ["d8", 0.63],
      ["d9", 0.6],
      ["d6", 0.58],
      ["d5", 0.52],
    ],
  },
];

const STOP = new Set(["a", "an", "the", "how", "do", "i", "my", "on", "to", "of", "and", "is", "in", "for", "your", "if", "with", "can", "get", "we", "it", "at", "be", "from", "the", "every", "until"]);

/** Lowercase, keep hyphenated codes like err-4012 as one token, drop stopwords. */
export function tokenize(s) {
  return (s.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []).filter((t) => !STOP.has(t));
}

/** Okapi BM25 over title + text. Returns [{id, score, terms:{term: contribution}}] sorted, score > 0 only. */
export function bm25(query, docs = DOCS, k1 = 1.2, b = 0.75) {
  const toks = docs.map((d) => tokenize(`${d.title} ${d.text}`));
  const N = docs.length;
  const avgdl = toks.reduce((s, t) => s + t.length, 0) / N;
  const q = [...new Set(tokenize(query))];
  const df = Object.fromEntries(q.map((t) => [t, toks.filter((d) => d.includes(t)).length]));
  const out = docs.map((d, i) => {
    const dl = toks[i].length;
    const terms = {};
    let score = 0;
    for (const t of q) {
      const tf = toks[i].filter((x) => x === t).length;
      if (!tf) continue;
      const idf = Math.log((N - df[t] + 0.5) / (df[t] + 0.5) + 1);
      const c = (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * dl) / avgdl));
      terms[t] = c;
      score += c;
    }
    return { id: d.id, score, terms };
  });
  return out.filter((d) => d.score > 0).sort((a, b) => b.score - a.score);
}

/** Reciprocal Rank Fusion. lists: arrays of ids in rank order. */
export function rrf(lists, k = 60) {
  const acc = new Map();
  lists.forEach((list, r) =>
    list.forEach((id, i) => {
      const e = acc.get(id) ?? { id, score: 0, parts: [] };
      e.score += 1 / (k + i + 1);
      e.parts.push({ retriever: r, rank: i + 1 });
      acc.set(id, e);
    })
  );
  return [...acc.values()].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
