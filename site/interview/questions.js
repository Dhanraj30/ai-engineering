// The full question bank: the generated questions in qa.js plus the hand-written additions
// in qa-extra.js, merged into the same topics. Import from here, not from qa.js directly.
import { TOPICS as BASE, HOW_TO_USE, CODING } from "./qa.js";
import { EXTRA } from "./qa-extra.js";

export { HOW_TO_USE, CODING };

export const TOPICS = BASE.map((t) => ({ ...t, questions: [...t.questions, ...(EXTRA[t.id] ?? [])] }));

export const QUESTION_COUNT = TOPICS.reduce((n, t) => n + t.questions.length, 0);
