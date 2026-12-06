// A small but real byte-pair-encoding tokenizer, trained at runtime on the
// corpus below. Pure functions, no DOM, so it can be tested in Node.

const CORPUS = `
The model reads the text and predicts the next token. A language model learns from the data it sees, and the more data
it sees the better it gets at predicting what comes next. People believe that models understand language, and many
believers say the results are incredible, while others are unable to believe it at all. It is plausible that a
model is capable of reading, writing, translating and reasoning when it is trained on enough text.
Tokenization is the first step. The tokenizer splits text into tokens, and every token is mapped to a number. Common
words become a single token, while rare words are split into smaller pieces. The tokenizer is trained before the model
is trained, and the same tokenizer is used for training and for inference.
Engineers who build applications on top of these models think about cost, latency and quality. They measure what
works, they evaluate their systems, and they improve them one step at a time. Reliable systems are built by people who
test them, read the outputs and fix the failures they find. It is reasonable to start simple and add components only
when the evaluation shows that they help.
The weather was unusually warm, and the children were playing in the garden until the evening. Their mother was
reading a book under the table lamp, and their father was cooking dinner in the kitchen. Nothing was unknown, nothing
was uncertain, and everything was available and comfortable. The house was quiet and the night was long.
Teachers explain ideas, students learn them, and readers remember the stories that were written for them. A readable
explanation is more valuable than a long one. Understanding comes from seeing the same idea from many directions,
and an explanation that is understandable to a beginner is usually useful to an expert as well.
Information moves through the network in layers. Each layer transforms the representation, and the final layer
produces a prediction. The prediction is compared with the correct answer, and the difference is used to update the
weights. Training repeats this process billions of times. The trained model is then finetuned, evaluated and deployed.
Organization, communication and collaboration are important for every team. The organization of information,
the transformation of data and the optimization of systems are common tasks for engineers. Evaluation, generation,
retrieval, attention, normalization and quantization are words you will see again and again in this explainer.
It was the best of times and the worst of times. They walked, talked, laughed and played. She was running, he was
jumping, and we were watching. You can do it, I can do it, and they can do it too. What is the answer? Where is the
station? Why is the sky blue? How does it work? Who wrote this? When will it be ready? Which one is better?
In 2024 and 2025 the models grew from 7 billion to 70 billion and 400 billion parameters, trained on 15 trillion tokens.
There are 365 days in a year, 24 hours in a day, 60 minutes in an hour and 1000 grams in a kilogram. Call 911 or 112.
The price was 100 dollars, then 250, then 500. Page 12 of 300. Version 3.5 was released on 2023-03-14 at 10:30.
`;

// Extra word frequencies so common words and affixes are learned well.
const EXTRA = `the:400 of:220 and:220 to:200 a:180 in:160 is:150 it:140 you:120 that:120 he:90 was:110 for:90 on:90 are:90
with:80 as:80 I:80 his:60 they:70 be:70 at:60 one:60 have:60 this:70 from:60 or:50 had:40 by:50 hot:10 word:30 but:50
what:40 some:30 we:50 can:50 out:30 other:30 were:40 all:40 there:40 when:40 up:30 use:40 your:40 how:30 said:30 an:40
each:30 she:30 which:30 do:30 their:30 time:30 if:40 will:30 way:20 about:30 many:30 then:30 them:30 would:30 write:20
like:30 so:30 these:30 her:20 long:20 make:20 thing:20 see:20 him:20 two:20 has:20 look:20 more:30 day:20 could:20
go:20 come:20 did:20 number:20 sound:10 no:20 most:20 people:20 my:20 over:20 know:20 water:20 than:20 call:10
first:20 who:20 may:20 down:20 side:10 been:20 now:20 find:20 any:20 new:20 work:20 part:20 take:20 get:20 place:10
made:20 live:10 where:20 after:20 back:20 little:20 only:20 round:10 man:20 year:20 came:20 show:20 every:20 good:20
me:20 give:20 our:20 under:20 name:20 very:20 through:20 just:20 form:20 sentence:10 great:20 think:20 say:20 help:20
low:20 lower:12 lowest:10 new:20 newer:10 newest:8 wide:10 wider:8 widest:6 fast:10 faster:8 fastest:6
believe:14 believed:24 believer:18 believing:22 believes:10 belief:6 able:20 unable:10 capable:8 available:10 reliable:8 table:10
readable:6 usable:6 unknown:8 unusual:8 unhappy:6 undo:6 unless:6 until:10 understand:12 untrue:4
happy:10 happiness:6 kindness:6 darkness:6 token:30 tokens:30 tokenize:8 tokenizer:12 tokenization:10 model:40
models:30 modeling:6 hello:10 world:20 data:30 engineering:10 engineer:10 engineers:10 learn:20 learning:20
learned:10 train:20 training:20 trained:20 nation:8 national:6 station:8 action:8 creation:6 attention:12
prediction:10 information:10 function:10 position:8 question:12 solution:8 application:10 evaluation:10
`;

export const SPACE = "Ġ"; // "Ġ": GPT-2 style marker for a leading space

const PRETOKENIZE = /'s|'t|'re|'ve|'m|'ll|'d| ?[A-Za-z]+| ?\d{1,3}| ?[^\sA-Za-z\d]+|\s+(?!\S)|\s+/g;

export function pretokenize(text) {
  return (text.match(PRETOKENIZE) ?? []).map((w) => w.replace(/ /g, SPACE));
}

function wordCounts() {
  const counts = new Map();
  const add = (w, n) => counts.set(w, (counts.get(w) ?? 0) + n);
  for (const w of pretokenize(CORPUS.replace(/\s+/g, " ").trim())) add(w, 3);
  for (const pair of EXTRA.trim().split(/\s+/)) {
    const [w, n] = pair.split(":");
    add(SPACE + w, +n);
    add(w, Math.ceil(+n / 4)); // sentence-initial form
  }
  return counts;
}

/** Train `numMerges` BPE merges. Returns { merges, ranks, vocab, alphabet }. */
export function train(numMerges = 700) {
  const counts = wordCounts();
  const words = [...counts.entries()].map(([w, n]) => ({ syms: [...w], n }));
  // Byte-level BPE always has every byte in its base vocabulary; we keep
  // printable ASCII as base symbols and fall back to raw bytes for the rest.
  const ascii = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
  const alphabet = [...new Set([SPACE, ...ascii, ...words.flatMap((w) => w.syms)])].sort();
  const merges = [];

  for (let m = 0; m < numMerges; m++) {
    const pairs = new Map();
    for (const { syms, n } of words) {
      for (let i = 0; i < syms.length - 1; i++) {
        const k = syms[i] + "\u0000" + syms[i + 1];
        pairs.set(k, (pairs.get(k) ?? 0) + n);
      }
    }
    let best = null;
    let bestN = 1;
    for (const [k, n] of pairs) {
      if (n > bestN || (n === bestN && best !== null && k < best)) {
        best = k;
        bestN = n;
      }
    }
    if (!best) break;
    const [a, b] = best.split("\u0000");
    merges.push({ a, b, count: bestN });
    for (const w of words) {
      const s = w.syms;
      for (let i = 0; i < s.length - 1; i++) {
        if (s[i] === a && s[i + 1] === b) s.splice(i, 2, a + b);
      }
    }
  }

  const ranks = new Map(merges.map((mg, i) => [mg.a + "\u0000" + mg.b, i]));
  const vocab = new Map();
  alphabet.forEach((ch) => vocab.set(ch, vocab.size));
  merges.forEach((mg) => {
    const t = mg.a + mg.b;
    if (!vocab.has(t)) vocab.set(t, vocab.size);
  });
  return { merges, ranks, vocab, alphabet };
}

/**
 * Encode one pre-token. Returns the final pieces and every intermediate state
 * (used by the step-through figure).
 */
export function encodeWord(word, model) {
  let syms = [];
  for (const ch of word) {
    if (model.vocab.has(ch)) syms.push(ch);
    else for (const byte of new TextEncoder().encode(ch)) syms.push(`<${byte.toString(16).toUpperCase()}>`);
  }
  const history = [{ syms: [...syms], merge: null }];
  for (;;) {
    let bestRank = Infinity;
    let bestI = -1;
    for (let i = 0; i < syms.length - 1; i++) {
      const r = model.ranks.get(syms[i] + "\u0000" + syms[i + 1]);
      if (r !== undefined && r < bestRank) {
        bestRank = r;
        bestI = i;
      }
    }
    if (bestI < 0) break;
    const a = syms[bestI];
    const b = syms[bestI + 1];
    const next = [];
    for (let i = 0; i < syms.length; i++) {
      if (i < syms.length - 1 && syms[i] === a && syms[i + 1] === b) {
        next.push(a + b);
        i++;
      } else next.push(syms[i]);
    }
    syms = next;
    history.push({ syms: [...syms], merge: { a, b, rank: bestRank, count: model.merges[bestRank].count } });
  }
  return { pieces: syms, history };
}

/** Encode free text: returns [{ text, id, byte }] */
export function encode(text, model) {
  const out = [];
  for (const w of pretokenize(text)) {
    for (const p of encodeWord(w, model).pieces) {
      const byte = /^<[0-9A-F]{2}>$/.test(p);
      out.push({ text: p, id: byte ? parseInt(p.slice(1, 3), 16) : model.vocab.get(p) ?? -1, byte });
    }
  }
  return out;
}
