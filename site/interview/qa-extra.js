// Questions added after the first notes: 131–153 from the second set of notes (47 concepts), 154–165 for the
// agent evaluation and testing articles, 166–171 for the harness engineering article.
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
    {
      n: 166,
      q: "What is harness engineering, and how does it differ from context engineering?",
      a: "The harness is everything in an agent except the model: the loop, system prompt, tools, context management, sandbox, hooks and checks (Agent = Model + Harness). Harness engineering means designing that system so the agent gets work right more often and can correct itself. It has three parts: guides that steer the agent before it acts, sensors that check its work afterwards, and an environment it can see and verify. Context engineering, choosing what the model sees, is one part of it. The harness also covers deterministic checks, tools, durable state and the feedback loops around them.",
    },
    {
      n: 167,
      q: "What are guides and sensors in an agent harness, and why do you need both?",
      a: "Guides are feedforward controls that steer the agent before it acts: an AGENTS.md map, skills, architecture docs, codemods, a language server. Sensors are feedback controls that check its work after it acts: type checkers, linters, tests, structural tests, review agents. With sensors only, the agent keeps making the same mistakes and fixing them each time. With guides only, nothing checks whether the rules worked. Write sensor messages for the agent: what is wrong, and how to fix it.",
    },
    {
      n: 168,
      q: "When should a harness control be computational rather than inferential?",
      a: "Whenever code can check it. Computational controls such as type checks, linters, tests and structural tests are deterministic, fast and cheap, so they can run on every edit or commit. Inferential controls such as review agents and LLM judges handle semantic questions like duplicated logic or over-engineering. They are slower, cost tokens and vary between runs, so run them less often, and more than once. Whether a feature does what the user meant still needs a clear spec and a human.",
    },
    {
      n: 169,
      q: "Your coding agent keeps breaking a rule written in AGENTS.md. What do you change?",
      a: "Promote the rule into code. Add a sensor that fails when the rule is broken, such as a lint rule or a structural test that forbids the import. Write its message for the agent: the rule, why it exists and how to fix the code. Run it where the agent cannot skip it, in a pre-commit hook and in CI. Keep a one-line pointer in AGENTS.md, and handle every recurring mistake the same way.",
    },
    {
      n: 170,
      q: "Why should AGENTS.md be a map rather than a manual?",
      a: "Context is scarce, and a giant instruction file crowds out the task. It buries the rules that matter, goes stale, and cannot be checked mechanically. Keep a short file (OpenAI's is roughly 100 lines) that points to deeper documents in the repo, such as architecture, plans and specs, and let the agent load them when a task needs them. Knowledge that lives only in chat threads or people's heads is invisible to the agent, so write it into the repo.",
    },
    {
      n: 171,
      q: "How do you keep a long-running agent on track across many context windows?",
      a: "Give every session a handover. A first, initialising session writes a feature list in JSON (every feature marked failing), a progress file, a start-up script and an initial git commit. Every later session reads the progress file and git log, runs the start-up script and a smoke test, and works on one feature. It tests the feature like a user, then commits and updates the progress file. This stops the agent trying to do everything at once, leaving a broken state, or declaring victory early.",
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
  F7: [
    {
      n: 154,
      q: "What is the difference between pass@k and pass^k, and when do you use each?",
      a: "Both run a task k times. pass@k is the chance that at least one trial succeeds, 1 − (1 − p)^k; it fits work where one success is enough, such as code checked by tests or an answer a person reviews. pass^k is the chance that all k succeed, p^k; it fits customer-facing agents that must work every time. At p = 0.9, pass@5 ≈ 99.999% but pass^5 ≈ 59%.",
    },
    {
      n: 155,
      q: "What are the evaluation harness and the agent harness?",
      a: "The evaluation harness runs the suite: a clean environment for every trial, timeouts and budgets, full transcripts, graders and a report. The agent harness (or scaffold) is the code around the model that makes it an agent: the loop, tool definitions, prompts, context management and guardrails. A score belongs to model and agent harness together, so version and report both.",
    },
    {
      n: 156,
      q: "Why is grading an agent's exact tool-call sequence risky, and what should you grade instead?",
      a: "Agents can reach the right result by different valid paths, so a strict path match raises false alarms, and matching tool names says nothing about arguments. Grade the outcome from the environment (the database, files or tests), and check the trajectory with rules: forbidden tools, required preconditions, argument limits and a step budget. Keep exact path matching for tasks where the path itself is the requirement.",
    },
    {
      n: 157,
      q: "How do you know whether an LLM judge can be trusted?",
      a: "Calibrate it against human labels: grade a few dozen transcripts yourself, run the judge on the same ones, and measure agreement with a chance-corrected statistic such as Cohen's κ, not raw agreement, which flatters a lenient judge. Read the disagreements to fix the rubric, ask narrow questions, never use a judge for something code can check, and re-calibrate when the rubric or judge model changes.",
    },
    {
      n: 158,
      q: "Your agent scored 70% last week and 78% this week on a 40-task suite. Did it improve?",
      a: "Not shown yet. At n = 40 the standard error is about √(0.75 × 0.25 / 40) ≈ 0.07, so each 95% interval is about ±13 points and an 8-point gain is inside the noise. Compare the two versions task by task on the same tasks (a paired analysis), cluster standard errors by task when you run several trials, and grow the suite before deciding.",
    },
    {
      n: 159,
      q: "What is the difference between a regression suite and a capability suite?",
      a: "A regression suite holds tasks the agent already solves; it should stay near 100% and a drop blocks the merge. A capability suite holds tasks it cannot yet do reliably; it starts low and tracks progress on a dashboard rather than gating. As capability tasks saturate, they graduate into the regression suite. Run both on every prompt, model, tool or harness change.",
    },
    {
      n: 160,
      q: "How do you test an agent without touching real payments, email or customer data?",
      a: "Replace the systems its tools call with test doubles. Unit and component tests use a scripted model and a mock backend: in-memory fakes with fixture data, with business rules such as refund limits enforced in tool code so they hold whatever the model says. Broad tools such as a shell or a browser get a throwaway sandbox, a container or a scratch database restored from a snapshot. Record and replay turns one real run into a test that takes milliseconds and repeats exactly. A replay only shows what the model did when it was recorded, so make a cassette miss fail and re-record when the prompt or model changes.",
    },
    {
      n: 161,
      q: "An agent test passes in 7 of 10 runs because the wording and the path vary. How do you test non-deterministic behaviour?",
      a: "Stop checking the exact transcript. Assert invariants that must hold on every run, whatever path it took: never refund more than the order total, look the order up before refunding, ask for confirmation first. One violation is a real bug, not noise. For qualities that vary, assert a pass rate over several runs, such as resolved in at least 8 of 10, and check the end state in the backend rather than the final sentence. Rerunning until the build goes green hides real failures.",
    },
    {
      n: 162,
      q: "What should you log for every agent run so a failure can be debugged?",
      a: "Everything needed to reproduce the request: the model and its version, the prompt template version and full prompt, retrieved chunk IDs, every tool call with its arguments and result, and the output, latency, token counts and cost. A trace ID links every span, alongside request and user IDs with personal data masked. Record tool errors on their spans. OpenTelemetry's generative-AI semantic conventions give these fields standard names. To debug, walk back from the symptom to the first span whose input or output is wrong, fix it, and add a regression test.",
    },
    {
      n: 163,
      q: "What is error analysis for an agent, and what are open and axial coding?",
      a: "Reading failing transcripts in bulk to build a failure taxonomy before deciding what to fix. In open coding you write a free-text note on what went wrong in each trace. In axial coding you group those notes into named categories and count them. Let the categories come from the data, fix the biggest bucket first, and turn each category into tests: a regression case for each fixed transcript, plus an invariant or a grader for the category as a whole.",
    },
    {
      n: 164,
      q: "What is a simulated user, and how can it mislead you?",
      a: "Another LLM plays the customer with a persona and a goal, and talks to your agent while the agent's tools run against a mock backend. When the conversation ends, a check compares the backend's state with the expected end state, as in τ-bench. Use several personas: cooperative, confused, impatient and adversarial. The simulator can fail too. It may be too easy, break character and help the agent, leak its goal, or end the conversation early. Read a sample of simulated conversations, compare them with real transcripts, and keep a few hand-written conversations as a fixed anchor.",
    },
    {
      n: 165,
      q: "What is the difference between shadow mode and a canary release?",
      a: "In shadow mode the new version gets a copy of real traffic and runs alongside the current one, but its actions are not executed and its replies are not shown. You compare its decisions with the current version's at no risk to users. In a canary a small share of users get the new version for real, and rollback triggers agreed in advance send traffic back automatically if it does worse. Typical triggers are task success, errors, escalations, latency and cost per task. The usual order is CI gate, red-team, shadow, canary, A/B test, then full rollout.",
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
