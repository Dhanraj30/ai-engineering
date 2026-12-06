// Part H of the revision notes: formulas, numbers, decisions, glossary, reading.
// Text is taken from the notes; calculator defaults are the notes' own worked
// examples unless a card says its inputs are illustrative.

/** Formula families: colour + label used on the cards. */
export const FAMILIES = {
  model: { label: "Model & training", tone: "var(--peach)" },
  eval: { label: "Evaluation & retrieval", tone: "var(--cyan)" },
  serve: { label: "Latency & cost", tone: "var(--banana)" },
  memory: { label: "Memory", tone: "var(--magenta)" },
  agent: { label: "Agents & decode", tone: "var(--orange)" },
};

// `notes` is the formula exactly as the H1 table writes it.
export const FORMULAS = [
  {
    id: "attention",
    name: "Attention",
    family: "model",
    tex: String.raw`\text{softmax}\!\left(\frac{Q K^{\top}}{\sqrt{d_k}}\right) V`,
    notes: "softmax(Q·Kᵀ / √d_k) · V",
    gist: "Scaling by √d_k keeps the softmax out of regions with tiny gradients.",
    link: "llms",
  },
  {
    id: "compute",
    name: "Training compute",
    family: "model",
    tex: String.raw`C \approx 6 \times N_{\text{params}} \times D_{\text{tokens}}\ \text{FLOPs}`,
    notes: "≈ 6 × N (params) × D (tokens) FLOPs",
    gist: "Forward plus backward passes over every training token.",
    link: "llms",
  },
  {
    id: "chinchilla",
    name: "Chinchilla optimum",
    family: "model",
    tex: String.raw`D_{\text{opt}} \approx 20 \times N_{\text{params}}`,
    notes: "≈ 20 tokens per parameter",
    gist: "Compute-optimal for a fixed budget; labs often over-train smaller models because they are cheaper to serve.",
    link: "llms",
  },
  {
    id: "xent",
    name: "Cross-entropy",
    family: "eval",
    tex: String.raw`H(P, Q) = -\sum_x P(x)\,\log Q(x)`,
    notes: "H(P, Q) = −Σ P(x) log Q(x)",
    gist: "Average surprise when you predict the data with your model Q. Lower is better.",
    link: "evaluation",
  },
  {
    id: "ppl",
    name: "Perplexity",
    family: "eval",
    tex: String.raw`\text{PPL} = 2^{\,H_{\text{bits}}} = e^{\,H_{\text{nats}}}`,
    notes: "2^(cross-entropy in bits) = e^(cross-entropy in nats)",
    gist: "How many equally likely choices the model is torn between at each step.",
    link: "evaluation",
  },
  {
    id: "cosine",
    name: "Cosine similarity",
    family: "eval",
    tex: String.raw`\cos(a, b) = \frac{a \cdot b}{\lVert a \rVert\,\lVert b \rVert}`,
    notes: "(a · b) / (‖a‖ ‖b‖)",
    gist: "Ranges from −1 to 1. The standard way to compare embeddings.",
    link: "rag",
  },
  {
    id: "rrf",
    name: "Reciprocal Rank Fusion",
    family: "eval",
    tex: String.raw`\text{RRF}(d) = \sum_{r} \frac{1}{k + \text{rank}_r(d)}`,
    notes: "Σ 1 / (k + rank), k ≈ 60",
    gist: "Merges ranked lists (BM25 + dense) without needing comparable scores; k ≈ 60 is the usual constant.",
    link: "rag",
  },
  {
    id: "latency",
    name: "Total latency",
    family: "serve",
    tex: String.raw`T \approx \text{TTFT} + \text{TPOT} \times (n_{\text{out}} - 1)`,
    notes: "TTFT + TPOT × (output tokens − 1)",
    gist: "Prefill drives TTFT, decode drives TPOT. Report p50/p95/p99, not averages.",
    link: "inference",
  },
  {
    id: "cost",
    name: "Cost per request",
    family: "serve",
    tex: String.raw`\$ = n_{\text{in}} \times p_{\text{in}} + n_{\text{out}} \times p_{\text{out}}`,
    notes: "in_tokens × in_price + out_tokens × out_price",
    gist: "Treat it as a constraint (e.g. cost < $0.01/request), then maximise quality inside it.",
    link: "production",
  },
  {
    id: "weights",
    name: "Weights memory",
    family: "memory",
    tex: String.raw`M_{\text{weights}} = N_{\text{params}} \times \text{bytes per param}`,
    notes: "params × bytes per param",
    gist: "Weights only: add the KV cache and runtime overhead (often 10–20%+).",
    link: "finetuning",
  },
  {
    id: "fullft",
    name: "Full finetune (Adam, mixed precision)",
    family: "memory",
    tex: String.raw`M \approx 16\ \tfrac{\text{bytes}}{\text{param}} + \text{activations}`,
    notes: "≈ 16 bytes/param + activations",
    gist: "2 (FP16 weights) + 2 (FP16 gradients) + 4 (FP32 master weights) + 8 (Adam m and v).",
    link: "finetuning",
  },
  {
    id: "kv",
    name: "KV cache",
    family: "memory",
    tex: String.raw`M_{KV} = 2 \times L \times h_{kv} \times d_{\text{head}} \times s \times b \times \text{bytes}`,
    notes: "2 × layers × kv_heads × head_dim × seq_len × batch × bytes",
    gist: "Grows with sequence length and batch size, and is often the real memory limit.",
    link: "inference",
  },
  {
    id: "lora",
    name: "LoRA trainable params (per matrix)",
    family: "memory",
    tex: String.raw`r \times (d + k) \;\;\text{instead of}\;\; d \times k`,
    notes: "r × (d + k)",
    gist: "The update ΔW = B·A uses two thin matrices of rank r ≪ d, k.",
    link: "finetuning",
  },
  {
    id: "agent",
    name: "Agent success over n steps",
    family: "agent",
    tex: String.raw`P_{\text{success}} = p_{\text{step}}^{\,n} \qquad (0.95^{10} \approx 0.60)`,
    notes: "p_step ^ n (0.95¹⁰ ≈ 0.60)",
    gist: "Errors compound: each extra step multiplies in another chance to fail.",
    link: "agents",
  },
  {
    id: "decode",
    name: "Batch-1 decode ceiling",
    family: "agent",
    tex: String.raw`\text{tokens/s} \lesssim \frac{\text{memory bandwidth}}{\text{model size in bytes}}`,
    notes: "memory bandwidth ÷ model size in bytes",
    gist: "Each decode step reads every weight from memory, so decode is memory-bandwidth-bound.",
    link: "inference",
  },
];

// H2: big number, then the notes' fact and value verbatim.
export const NUMBERS = [
  { big: "~1.3", fact: "Tokens per English word", value: "~1.3 (1 token ≈ ¾ word ≈ 4 characters)", tone: "var(--peach)" },
  { big: "~14 GB", fact: "7B model weights", value: "~14 GB FP16/BF16 · ~7 GB INT8 · ~3.5 GB INT4", tone: "var(--magenta)" },
  { big: "~140 GB", fact: "70B model weights", value: "~140 GB FP16 · ~35–40 GB INT4", tone: "var(--magenta)" },
  {
    big: "~0.5 MB",
    fact: "KV cache, 7B model without GQA (e.g., Llama 2 7B: 32 layers, 32 KV heads, dim 128, FP16)",
    value: "~0.5 MB per token → ~2 GB for 4k tokens",
    tone: "var(--pink)",
  },
  {
    big: "~128 KB",
    fact: "KV cache, 8B model with GQA (e.g., Llama 3 8B: 8 KV heads)",
    value: "~128 KB per token → ~0.5 GB for 4k tokens",
    tone: "var(--pink)",
  },
  { big: "~65k", fact: "LoRA with r = 8 on a 4,096 × 4,096 matrix", value: "~65k params (~0.4% of the matrix)", tone: "var(--banana)" },
  { big: "200–800", fact: "Typical RAG chunk size", value: "~200–800 tokens, ~10–20% overlap", tone: "var(--cyan)" },
  { big: "50 → 5", fact: "Retrieve → rerank", value: "e.g., top 50 → top 5", tone: "var(--cyan)" },
  { big: "50–100", fact: "Starting eval set", value: "50–100 hand-labelled examples, growing from production failures", tone: "var(--mint)" },
  { big: "~50–100", fact: "Starting finetune test", value: "~50–100 examples; scale if the curve keeps rising", tone: "var(--mint)" },
  { big: "0–0.3", fact: "Typical temperature", value: "0–0.3 extraction/code · ~0.7–1.0 creative", tone: "var(--salmon)" },
];

export const CAVEAT = "Numbers vary by model and configuration: use them for estimation, and say so whenever you quote them.";

// H3: situation → reach for. `steps` splits the answer for display; `join` is how
// the pieces relate (a sequence, a set of options, or a combination).
export const DECISIONS = [
  { problem: "Model lacks private or fresh knowledge", answer: "RAG", join: "→", qs: [41, 42], link: "rag" },
  {
    problem: "Model knows it but output format/style is wrong",
    answer: "Better prompt → structured outputs → finetune",
    join: "→",
    qs: [42, 25, 73],
    link: "finetuning",
  },
  { problem: "Exact IDs/codes not being found", answer: "Add BM25 → hybrid search", join: "→", qs: [44, 45], link: "rag" },
  { problem: "Right chunk retrieved but ranked low", answer: "Reranker", join: "→", qs: [46, 47], link: "rag" },
  { problem: "Follow-up questions fail", answer: "Query rewriting with history", join: "→", qs: [52], link: "rag" },
  {
    problem: "Answers too slow",
    answer: "Stream, shorten prompts, prompt caching, smaller model/router, fewer chunks",
    join: ",",
    qs: [109, 111],
    link: "inference",
  },
  {
    problem: "Bill too high",
    answer: "Measure → route → cache → trim tokens → batch APIs → distil/finetune small model",
    join: "→",
    qs: [117, 115],
    link: "production",
  },
  {
    problem: "Need actions in other systems",
    answer: "Tools / function calling; MCP for reusable integrations",
    join: ";",
    qs: [60, 70],
    link: "agents",
  },
  { problem: "Known, fixed steps", answer: "Workflow (chaining/routing) — not an autonomous agent", join: "—", qs: [62, 63], link: "agents" },
  { problem: "Unknown number of steps", answer: "Agent loop with budgets, guardrails, approvals", join: "→", qs: [62, 66], link: "agents" },
  { problem: "Data can’t leave the network", answer: "Self-hosted open model in VPC/on-prem, or redaction", join: "→", qs: [126, 112], link: "production" },
  { problem: "High-stakes decisions", answer: "Human in the loop + confidence thresholds + audit log", join: "+", qs: [99, 66], link: "production" },
];

// H4, verbatim: "Term — definition".
export const GLOSSARY = [
  "Agent — model that plans and takes actions with tools in a loop.",
  "ANN — approximate nearest neighbour search (HNSW, IVF, PQ).",
  "BF16 — 16-bit float with FP32’s range; standard for training.",
  "BM25 — classic keyword ranking function used in search engines.",
  "Chain-of-thought (CoT) — prompting/training a model to reason step by step.",
  "Chat template — special tokens that format system/user/assistant turns for a given model.",
  "Constrained decoding — masking invalid tokens so output matches a grammar/schema.",
  "Context engineering — curating everything in the context window for an agent across a task.",
  "Context window — max tokens a model can process in one call.",
  "Continuous batching — adding/removing sequences from a batch at every decode step.",
  "Cross-encoder — model scoring a (query, document) pair jointly; used for reranking.",
  "Distillation — training a small model to imitate a larger one.",
  "DPO — Direct Preference Optimization; preference tuning without a reward model.",
  "Embedding — vector representing meaning.",
  "FDE — Forward Deployed Engineer.",
  "FlashAttention — IO-aware, tiled attention kernel.",
  "Function calling / tool use — model outputs structured calls that your code executes.",
  "Goodput — throughput that meets the latency SLO.",
  "GQA / MQA — grouped-/multi-query attention; share K/V heads to shrink the KV cache.",
  "Guardrails — input/output checks around a model.",
  "Hallucination — fluent output not supported by facts or context.",
  "HNSW — graph-based ANN index.",
  "HyDE — embed a hypothetical answer to improve retrieval.",
  "In-context learning — learning a task from the prompt’s instructions/examples.",
  "KV cache — stored keys/values of past tokens to speed up decoding.",
  "LLM-as-a-judge — using a model to evaluate outputs.",
  "LoRA / QLoRA — low-rank adapters; on a 4-bit base for QLoRA.",
  "MCP — Model Context Protocol; standard for connecting AI apps to tools/data.",
  "MoE — Mixture of Experts; few experts active per token.",
  "MRR / NDCG — rank-aware retrieval metrics.",
  "PagedAttention — paged KV-cache memory management (vLLM).",
  "PEFT — parameter-efficient finetuning.",
  "Perplexity — exponentiated cross-entropy; lower is better.",
  "Prefill / decode — process the prompt (compute-bound) / generate tokens one by one (memory-bound).",
  "Prompt caching — reusing computation for repeated prompt prefixes.",
  "Prompt injection — input that overrides developer instructions (direct or indirect).",
  "Quantization — fewer bits per number (INT8, INT4, FP8).",
  "RAG — retrieval-augmented generation.",
  "ReAct — reason + act loop: thought → action → observation.",
  "Reranker — second-stage model that reorders retrieved candidates.",
  "RLHF — reinforcement learning from human feedback.",
  "RoPE — rotary positional embeddings.",
  "RRF — reciprocal rank fusion for merging ranked lists.",
  "Semantic cache — reuse answers for semantically similar queries.",
  "SFT — supervised finetuning on demonstrations.",
  "Speculative decoding — draft model proposes, target verifies in one pass.",
  "Temperature / top-k / top-p — sampling controls.",
  "TTFT / TPOT — time to first token / time per output token.",
].map((line) => {
  const i = line.indexOf(" — ");
  return { term: line.slice(0, i), def: line.slice(i + 3) };
});

// H5: further reading, grouped as in the notes.
export const READING = [
  {
    group: "Core book",
    items: [
      'Chip Huyen, <em>AI Engineering: Building Applications with Foundation Models</em>, O’Reilly Media, 2025 — chapter structure used as the spine of these notes. Companion repository with table of contents, study notes and resources: <a href="https://github.com/chiphuyen/aie-book">github.com/chiphuyen/aie-book</a>',
      "Chip Huyen, <em>Designing Machine Learning Systems</em>, O’Reilly, 2022 — the companion book for classic ML systems.",
    ],
  },
  {
    group: "Agents, context and tools",
    items: [
      "Anthropic, “Building effective agents” (Dec 2024) — workflows vs agents and the five patterns.",
      "Anthropic, “Effective context engineering for AI agents” (Sep 2025).",
      'Model Context Protocol specification and docs — <a href="https://modelcontextprotocol.io">modelcontextprotocol.io</a>',
    ],
  },
  {
    group: "Security",
    items: ['OWASP GenAI Security Project, Top 10 for LLM Applications 2025 — <a href="https://genai.owasp.org">genai.owasp.org</a>'],
  },
  {
    group: "Other 2025–26 sources",
    items: [
      "Aced (formerly Exponent), “AI Engineer Interview Questions &amp; Answers (2026 Guide)” and “How to Answer Decomposition Interview Questions.”",
      "IGotAnOffer, “OpenAI Forward Deployed Engineer Interview.”",
      "Palantir’s published candidate guidance on its decomposition (open-ended problem) interviews — check Palantir’s careers/interview pages.",
      "Model Context Protocol blog, “MCP joins the Agentic AI Foundation” (Dec 2025).",
    ],
  },
  {
    group: "Papers worth skimming (classic references)",
    items: [
      "Vaswani et al., “Attention Is All You Need” (2017) — transformers.",
      "Hoffmann et al., “Training Compute-Optimal Large Language Models” (2022) — Chinchilla.",
      "Ouyang et al., “Training language models to follow instructions with human feedback” (2022) — RLHF/InstructGPT.",
      "Rafailov et al., “Direct Preference Optimization” (2023).",
      "Lewis et al., “Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks” (2020).",
      "Yao et al., “ReAct: Synergizing Reasoning and Acting in Language Models” (2022).",
      "Hu et al., “LoRA” (2021); Dettmers et al., “QLoRA” (2023).",
      "Dao et al., “FlashAttention” (2022); Kwon et al., “PagedAttention / vLLM” (2023); Leviathan et al., “Speculative Decoding” (2023).",
      "Liu et al., “Lost in the Middle: How Language Models Use Long Contexts” (2023).",
    ],
  },
];

export const READING_NOTE =
  "Tools, prices and model names change quickly; the concepts in these notes are chosen to stay valid. Check provider docs for current specifics before you rely on them.";
