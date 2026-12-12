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
    slug: "transformer",
    part: "A",
    chapter: "Deep dive",
    title: "Transformer Internals",
    description:
      "Positions, queries and keys, many heads, the residual stream and mixture of experts: one decoder block taken apart, piece by piece.",
    kind: "explainer",
  },
  {
    slug: "multimodal",
    part: "A",
    chapter: "Deep dive",
    title: "Multimodal AI",
    description:
      "How models see, hear and watch: image patches as tokens, fusing modalities with cross-attention, frame budgets for video, and RAG over PDFs, images and recordings.",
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
    slug: "agent-evals",
    part: "B",
    chapter: "Deep dive",
    title: "Evaluating Agents",
    description:
      "Grading systems that take many steps: tasks, trials and graders, outcome versus trajectory, pass@k versus pass^k, and the pipeline and harness that run it all on every change.",
    kind: "explainer",
  },
  {
    slug: "harness",
    part: "B",
    chapter: "Deep dive",
    title: "Harness Engineering",
    description:
      "Agent = model + harness. Guides that steer an agent before it acts, sensors that catch it after, and the steering loop that turns every repeated mistake into a control.",
    kind: "explainer",
  },
  {
    slug: "agent-testing",
    part: "B",
    chapter: "Deep dive",
    title: "Testing & Debugging Agents",
    description:
      "Before an agent meets real users: tests from single tools to whole conversations, mocks and replays, reading a trace, error analysis, simulated users and a staged rollout.",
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
    slug: "agent-systems",
    part: "C",
    chapter: "Deep dive",
    title: "Agents in Production",
    description:
      "Agents as reliable workflows: state machines, checkpoints and idempotent actions, retries and circuit breakers, subagents and multi-agent teams, and memory kept per tenant.",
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
    slug: "compression",
    part: "C",
    chapter: "Deep dive",
    title: "Smaller, Cheaper Models",
    description:
      "Pruning, low-rank tricks, knowledge distillation and small language models: shrink what you serve, and route each request to the smallest model that does the job.",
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
      "171 short questions with crisp answers, one per idea in the articles. Flip, filter, shuffle and keep track of the ones you know cold.",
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
    if (next.slug !== slug && READY.has(next.slug)) out.push(next);
  }
  return out;
}

/** Pages that are built and linkable. The rest are left out of the home grid, reading order and footers. */
export const READY = new Set(["ai-engineering", "llms", "transformer", "multimodal", "evaluation", "agent-evals", "harness", "agent-testing", "prompting", "rag", "agents", "agent-systems", "finetuning", "compression", "inference", "production", "fde", "interview", "projects", "cheatsheet"]);
