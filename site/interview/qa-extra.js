// Questions added from the second set of notes (AI Engineering interview notes, 47 concepts).
// Hand-written, unlike qa.js (which build-qa.mjs generates from the first notes). Numbered from 131
// so existing question numbers, which the cheat sheet links to, never change. Keyed by topic id.

export const EXTRA = {
  F1: [
    {
      n: 131,
      q: "What happens during next-token generation?",
      a: "The prompt is tokenized, embedded and run through the transformer. The hidden state at the last position is projected to logits over the whole vocabulary, and a decoding strategy (greedy, or sampling with temperature, top-k or top-p) picks one token. That token is appended and the loop repeats, reusing the KV cache, until a stop token or the length limit.",
    },
    {
      n: 132,
      q: "Why can the same text cost different amounts on two models?",
      a: "Each model family has its own tokenizer and vocabulary, so the same text splits into a different number of tokens, and providers price per token (input and output separately, cached input often cheaper). Count tokens with the target model's tokenizer and set explicit budgets.",
    },
    {
      n: 133,
      q: "Why does a transformer need positional information?",
      a: "Attention compares every token with every other token as an unordered set, so without positions “dog bites person” and “person bites dog” look the same. Positional information (learned absolute embeddings, sinusoidal encodings, or RoPE, which rotates queries and keys so scores depend on the relative offset) tells the model where each token sits.",
    },
    {
      n: 134,
      q: "What would go wrong if a decoder-only model could attend to future tokens during training?",
      a: "It would see the token it is meant to predict and simply copy it: training loss would drop while the model learned nothing useful for generation, where future tokens do not exist yet. The causal mask prevents this by setting the scores for later positions to −∞ before the softmax.",
    },
    {
      n: 135,
      q: "What are the components of a transformer decoder block?",
      a: "Masked multi-head self-attention, which mixes information across positions, and a feed-forward MLP, which transforms each position on its own. Each is wrapped with layer normalisation and a residual connection that adds its output back to the running residual stream. Blocks are stacked; a final norm and an output projection turn the last hidden state into vocabulary logits. Pre-norm and post-norm orderings both exist.",
    },
    {
      n: 136,
      q: "What is the difference between self-attention and cross-attention?",
      a: "In self-attention, Q, K and V all come from the same sequence. In cross-attention, the queries come from one sequence and the keys and values from another: a translation decoder attending to the encoder's output, or text attending to image features in a multimodal model.",
    },
    {
      n: 137,
      q: "How can a Mixture-of-Experts model have many parameters without using them all for every token?",
      a: "Its feed-forward layers are replaced by many experts plus a router that sends each token to only the top few (say 2 of 8). Total parameters are large, but the active parameters, and so the compute per token, are much smaller. The costs: every expert still needs memory, routing can become unbalanced, and serving needs more communication.",
    },
  ],
  F3: [
    {
      n: 138,
      q: "Does asking a model to think step by step guarantee a correct answer?",
      a: "No. Chain-of-thought often helps on multi-step problems, but the reasoning trace can be wrong, or may not reflect how the answer was really produced. Treat it as a hint, not proof: use tools or code for arithmetic, ask for verifiable evidence, and check the final result.",
    },
  ],
  F4: [
    {
      n: 139,
      q: "How do cosine similarity, dot product and Euclidean distance differ for vector search?",
      a: "Cosine compares direction only; the dot product rewards length as well as direction; Euclidean distance is the straight-line gap between two points. On vectors normalised to length 1, all three rank neighbours the same way. Use the metric your embedding model was trained for, and remember a near neighbour is a candidate, not proof of relevance or permission.",
    },
    {
      n: 140,
      q: "How would you design RAG over PDFs, images and video?",
      a: "Ingest each modality its own way: parse PDFs with layout (text, tables, page images), caption or embed images, transcribe video and sample keyframes. Index everything with metadata: source, page or timestamp, and permissions. Retrieve across modalities, filter by permissions, and answer with citations that point back to the page or timestamp. Evaluate retrieval for each modality separately.",
    },
  ],
  F5: [
    {
      n: 141,
      q: "When is an agentic approach better than traditional automation?",
      a: "When the steps cannot be fixed in advance: the next action depends on what tools return, inputs vary widely, or language understanding is needed. If the steps are known, a deterministic workflow is cheaper, faster and easier to test. Either way, bound autonomy with permissions, budgets and approvals.",
    },
    {
      n: 142,
      q: "How do you safely let an agent issue a refund or update a customer record?",
      a: "The model only proposes the call. The application validates the arguments against the schema and business rules (such as amount limits), checks server-side that this user may do this action, asks a human to approve above a threshold, executes with an idempotency key so a retry cannot refund twice, and writes an audit log.",
    },
    {
      n: 143,
      q: "How do you keep one customer's memories out of another customer's session?",
      a: "Scope every memory read and write by tenant and user in the storage layer, with filters enforced in code rather than in the prompt. Use separate indexes or namespaces for high-risk data, apply retention and deletion policies, and test that cross-tenant lookups return nothing.",
    },
    {
      n: 144,
      q: "How do you make a long-running agent resume after a worker crashes?",
      a: "Run it as a durable workflow: persist each state transition (pending, running, waiting_for_approval, completed, failed) and checkpoint every completed step with its tool results. A new worker reloads the last checkpoint and carries on. Side effects must be idempotent so that replaying a step is safe; add timeouts and cancellation.",
    },
    {
      n: 145,
      q: "When would you split one agent into subagents, and what does a multi-agent system cost?",
      a: "Split when subtasks are separable and benefit from specialised tools, context or parallelism, and each has a clear contract you can check. The costs: more tokens and latency, coordination and shared-state problems, new failure modes and harder debugging. Start with one agent and add more only when the measured gain justifies it.",
    },
    {
      n: 146,
      q: "How do you stop an agent calling the same failing tool again and again?",
      a: "Enforce limits in the orchestrator, not the prompt: caps on iterations and retries per tool, exponential backoff, a deadline and token budget, a circuit breaker that stops calls after repeated failures, and a fallback path or hand-off to a human. Detect repeated identical calls.",
    },
    {
      n: 147,
      q: "How is MCP different from function calling?",
      a: "Function calling is the model-level mechanism: the model emits a structured call and your code executes it. MCP is a protocol between applications and servers that standardises how tools, resources and prompts are discovered and invoked, so one server works with many applications. MCP builds on tool calling; it is not an agent framework.",
    },
    {
      n: 148,
      q: "How would you secure an enterprise agent that can reach internal systems?",
      a: "Authenticate the user and carry their identity through; authorise every tool call server-side with least privilege; validate inputs and outputs; treat retrieved text and tool results as untrusted; keep secrets out of the context; require human approval for consequential actions; and add rate limits, audit logs and tenant isolation.",
    },
  ],
  F6: [
    {
      n: 149,
      q: "Why might an INT4 model run slower than FP16 on some hardware?",
      a: "Lower precision only speeds things up when the hardware and kernels support it. Without native INT4 kernels the weights are dequantised back to FP16 on the fly, which adds work, and small batches or unsupported operations can cancel out the memory-bandwidth savings. Benchmark end-to-end latency and quality on the target hardware.",
    },
    {
      n: 150,
      q: "What is the difference between structured and unstructured pruning?",
      a: "Unstructured pruning zeroes individual weights anywhere: high sparsity on paper, but little real speed-up unless the runtime has sparse kernels. Structured pruning removes whole units such as heads, channels or layers, leaving smaller dense matrices that ordinary hardware runs faster, usually at a higher quality cost per parameter removed.",
    },
    {
      n: 151,
      q: "How does knowledge distillation train the student model?",
      a: "The small student learns to imitate a larger teacher, often by matching the teacher's softened output distribution (soft targets at a raised temperature) with a KL-divergence loss, usually combined with the ordinary loss on the true labels. Alternatively the teacher generates training examples. The student is cheaper to serve but may not keep every capability.",
    },
    {
      n: 152,
      q: "Why not send every request to the most capable model?",
      a: "Cost and latency grow with model size, and many requests (classification, extraction, routing, simple summaries) are handled just as well by a small model. Route by difficulty, or try a small model first and escalate when a check fails, and judge by task-level quality rather than model size.",
    },
  ],
  F8: [
    {
      n: 153,
      q: "What problem does vLLM solve?",
      a: "Serving LLMs efficiently. It is an open-source inference engine that manages KV-cache memory in fixed-size blocks with PagedAttention (little fragmentation, more concurrent sequences) and uses continuous batching to keep the GPU busy, behind an OpenAI-compatible API. It is serving infrastructure, not a training method or an agent framework.",
    },
  ],
};
