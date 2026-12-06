// Single source of truth for every page on the site: the home grid, the
// "more articles" footer and each article's kicker all read from here.
// To add a page: create site/<slug>/index.html, add site/public/thumbs/<slug>.svg,
// and add an entry below.

export const PARTS = {
  A: "Foundations",
  B: "Evaluation",
  C: "Adapting Models",
  D: "Production",
  E: "Forward Deployed Engineering",
  F: "Questions & Answers",
  G: "Projects",
  H: "Cheat Sheet",
};

export const ARTICLES = [
  {
    slug: "ai-engineering",
    part: "A",
    chapter: "Chapter 1",
    title: "What Is AI Engineering?",
    description:
      "From next-token prediction to foundation models: why the hard problem moved from training models to adapting them, and the three-layer stack AI engineers work in.",
    kind: "explainer",
  },
  {
    slug: "llms",
    part: "A",
    chapter: "Chapter 2",
    title: "How Large Language Models Work",
    description:
      "Tokens, attention, scale, post-training and sampling. A visual tour of what happens between your prompt and the model's next word.",
    kind: "explainer",
  },
  {
    slug: "evaluation",
    part: "B",
    chapter: "Chapters 3–4",
    title: "Evaluating AI Systems",
    description:
      "Perplexity, pass@k, LLM judges and Elo arenas. How to measure open-ended outputs, and how to build the eval pipeline that gates every change.",
    kind: "explainer",
  },
  {
    slug: "prompting",
    part: "C",
    chapter: "Chapter 5",
    title: "Prompt & Context Engineering",
    description:
      "The adaptation ladder, the anatomy of a prompt, the finite attention budget of a context window, and layered defences against prompt injection.",
    kind: "explainer",
  },
  {
    slug: "rag",
    part: "C",
    chapter: "Chapter 6",
    title: "Retrieval-Augmented Generation",
    description:
      "An open-book exam for models: chunking, embeddings, hybrid search with reciprocal rank fusion, reranking, and how to evaluate the whole pipeline.",
    kind: "explainer",
  },
  {
    slug: "agents",
    part: "C",
    chapter: "Chapter 7",
    title: "Agents, Tools & MCP",
    description:
      "The ReAct loop, why errors compound with every step, the five workflow patterns, memory, and the Model Context Protocol that wires tools in.",
    kind: "explainer",
  },
  {
    slug: "finetuning",
    part: "C",
    chapter: "Chapters 8–9",
    title: "Finetuning & Dataset Engineering",
    description:
      "RAG is for facts, finetuning is for form. Memory maths, LoRA's low-rank trick, quantisation, and the data quality that caps every finetune.",
    kind: "explainer",
  },
  {
    slug: "inference",
    part: "D",
    chapter: "Chapter 10",
    title: "Inference Optimization",
    description:
      "Prefill vs decode, the KV cache, speculative decoding and continuous batching: how to make models faster and cheaper to serve.",
    kind: "explainer",
  },
  {
    slug: "production",
    part: "D",
    chapter: "Chapter 11",
    title: "Production Architecture & Security",
    description:
      "Grow a GenAI system one component at a time (context, guardrails, router, caches, agents), then monitor it and defend it against the OWASP LLM Top 10.",
    kind: "explainer",
  },
  {
    slug: "fde",
    part: "E",
    chapter: "Chapters 12–13",
    title: "The Forward Deployed Engineer",
    description:
      "Embed with a customer, find the problem worth solving, ship it. The engagement lifecycle, the decomposition round and GenAI system-design answers.",
    kind: "explainer",
  },
  {
    slug: "interview",
    part: "F",
    chapter: "Part F",
    title: "Questions & Answers",
    description:
      "130 short questions with crisp answers, one per idea in the articles. Flip, filter, shuffle and keep track of the ones you know cold.",
    kind: "toolkit",
  },
  {
    slug: "projects",
    part: "G",
    chapter: "Part G",
    title: "12 Projects to Build",
    description:
      "Twelve hands-on projects, from a prompt lab with its own eval harness to a simulated customer deployment. Each one is mapped to the articles it puts to work.",
    kind: "toolkit",
  },
  {
    slug: "cheatsheet",
    part: "H",
    chapter: "Part H",
    title: "Cheat Sheet & Glossary",
    description:
      "Formulas, numbers to have at your fingertips, a decision cheat sheet and a searchable A–Z glossary.",
    kind: "toolkit",
  },
];

export const articleBySlug = (slug) => ARTICLES.find((a) => a.slug === slug);

/** Previous/next explainers in reading order, plus a few suggestions. */
export function neighbours(slug, count = 3) {
  const i = ARTICLES.findIndex((a) => a.slug === slug);
  const out = [];
  for (let k = 1; out.length < count && k < ARTICLES.length; k++) {
    const next = ARTICLES[(i + k) % ARTICLES.length];
    if (next.slug !== slug) out.push(next);
  }
  return out;
}

/** Pages that are built and linkable. Cards for the rest show "Coming soon". */
export const READY = new Set(["ai-engineering", "llms", "evaluation", "prompting", "rag", "agents", "finetuning", "inference", "production", "fde", "interview", "projects", "cheatsheet"]);
