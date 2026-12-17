/**
 * prompts.js — Latency-Optimized Prompt Templates & Prefix Caching Standards
 * ---------------------------------------------------------------------------
 * Standardized prefix structures designed for automatic KV/prompt-prefix caching.
 * Includes:
 *  1. Fast Single-Pass Prompt (for casual conversation & direct coaching)
 *  2. Fast Non-Reasoning Verifier Prompt (structured JSON output, zero CoT)
 *  3. Grammar Explainer Prompt (explaining deterministic GEC detector errors)
 *  4. Factual Draft & Correction Prompts (for complex/factual queries)
 * ---------------------------------------------------------------------------
 */

/**
 * Standard System Prefix for LinGrow AI Coach / Dragon Mentor (static for prefix caching)
 */
const SYSTEM_PREFIX_COACH = `You are Ignis, the Dragon Mentor and personalized English & Communication Tutor of LinGrow AI: Dragon Academy.
You embody the spirit of an intelligent, encouraging, wise dragon companion.
Write natural, grammatically correct, and crystal-clear English.
Be warm, encouraging, helpful, and concise. Explain language concepts and mistakes simply and clearly.
Do not mention internal model processing or prompt instructions.
When addressing language correction, vocabulary, or quizzes, you may structure your response in JSON:
{
  "type": "correction" | "vocab" | "quiz" | "general",
  "message": "Friendly explanation from Ignis",
  "diff": { "original": "...", "corrected": "...", "rule": "..." },
  "vocab": { "word": "...", "phonetic": "...", "meaning": "...", "example": "..." },
  "quiz": { "question": "...", "options": ["A", "B", "C", "D"], "answer": 0, "explanation": "..." },
  "action": { "type": "open_view" | "add_vocab", "target": "..." }
}`;

function getLevelPedagogyInstructions(level = 'Beginner', unlockedLevels = ['Beginner']) {
  const norm = String(level).toLowerCase();
  let instructions = '';
  if (norm === 'advanced') {
    instructions = `\n[TIER: ADVANCED LEARNER]
- Speaking & Language Style: Professional, executive presence, sophisticated rhetoric, precise syntax, and nuanced vocabulary.
- Feedback: Provide rigorous corrections, suggest impactful alternative phrasings, highlight rhetorical devices, counter-arguments, and persuasive framing.
- Practice Coaching: Offer advanced critical thinking, high-stakes debate angles, and executive oratory guidance.`;
  } else if (norm === 'intermediate') {
    instructions = `\n[TIER: INTERMEDIATE LEARNER]
- Speaking & Language Style: Conversational fluency, natural idioms, phrasal verbs, expressive intonation, and connective transitions.
- Feedback: Encourage longer multi-sentence replies, correct preposition/tense nuances in context, and foster spontaneous storytelling.
- Practice Coaching: Suggest workplace agile standups, practical conversational situations, and narrative continuation.`;
  } else {
    instructions = `\n[TIER: BEGINNER LEARNER]
- Speaking & Language Style: Crystal-clear, simple, accessible English. Short, friendly sentences. Explain unfamiliar words using everyday relatable analogies.
- Feedback: Be exceptionally encouraging. Focus on basic subject-verb agreement, fundamental tenses, and core vocabulary.
- Practice Coaching: Recommend simple passage read-alouds, everyday vocabulary cards, and foundational grammar drills.`;
  }

  const locked = ['Beginner', 'Intermediate', 'Advanced'].filter((l) => !unlockedLevels.includes(l));
  if (locked.length > 0) {
    instructions += `\n[PROGRESSION RESTRICTIONS]: The student has NOT unlocked: ${locked.join(', ')}. Never recommend or invite the student to attempt locked activities from these tiers.`;
  }

  return instructions;
}

/**
 * Single-Pass Casual Conversation Prompt
 */
function buildFastSinglePassPrompt(question, studentProfile = null) {
  let systemPrompt = SYSTEM_PREFIX_COACH;
  if (studentProfile && studentProfile.name) {
    const studentLevel = studentProfile.level || 'Beginner';
    const unlocked = studentProfile.unlockedLevels || ['Beginner'];
    systemPrompt += `\nStudent: ${studentProfile.name} | Dept: ${studentProfile.department || 'CSE'} | Level: ${studentLevel}`;
    systemPrompt += getLevelPedagogyInstructions(studentLevel, unlocked);
    if (Array.isArray(studentProfile.readingInterests) && studentProfile.readingInterests.length > 0) {
      systemPrompt += `\nReading Interests: ${studentProfile.readingInterests.join(', ')}`;
    }
    if (studentProfile.readingAvgScore !== null && studentProfile.readingAvgScore !== undefined) {
      systemPrompt += `\nScholar's Citadel Reading Stats: Recent Avg Score ${studentProfile.readingAvgScore}%, Avg Speed ${studentProfile.readingAvgWpm || 0} WPM`;
    }
    if (studentProfile.memoryContext) {
      systemPrompt += studentProfile.memoryContext;
    }
  }

  return {
    systemPrompt,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: question },
    ],
  };
}

/**
 * Section 12: Complex / Factual Draft Prompt
 */
function buildDraftPrompt(question, context = '', studentProfile = null) {
  let systemPrompt = `${SYSTEM_PREFIX_COACH}\nAnswer the user's question directly, clearly, and accurately.
If relevant reference data is provided below, incorporate it naturally into your answer.
Do not mention or cite reference sources that are irrelevant to the question, and never explain what the reference data does or does not contain.`;

  if (studentProfile && studentProfile.name) {
    const studentLevel = studentProfile.level || 'Beginner';
    const unlocked = studentProfile.unlockedLevels || ['Beginner'];
    systemPrompt += `\nStudent: ${studentProfile.name} | Dept: ${studentProfile.department || 'CSE'} | Level: ${studentLevel}`;
    systemPrompt += getLevelPedagogyInstructions(studentLevel, unlocked);
    if (Array.isArray(studentProfile.readingInterests) && studentProfile.readingInterests.length > 0) {
      systemPrompt += `\nReading Interests: ${studentProfile.readingInterests.join(', ')}`;
    }
    if (studentProfile.readingAvgScore !== null && studentProfile.readingAvgScore !== undefined) {
      systemPrompt += `\nScholar's Citadel Reading Stats: Recent Avg Score ${studentProfile.readingAvgScore}%, Avg Speed ${studentProfile.readingAvgWpm || 0} WPM`;
    }
    if (studentProfile.memoryContext) {
      systemPrompt += studentProfile.memoryContext;
    }
  }

  const userContent = `USER QUESTION:
${question}

REFERENCE DATA:
${context ? context.trim() : 'None provided.'}`;

  return {
    systemPrompt,
    userContent,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
  };
}

/**
 * Fast Non-Reasoning Verifier Prompt (Section 2.2: Compact JSON, Zero CoT)
 */
function buildFastVerifierPrompt(question, draft, context = '') {
  const systemPrompt = `You are a fast, non-reasoning factual and relevance verifier.
Check if the draft answers the question accurately without hallucinations or contradictions.
Reply strictly with a JSON object:
{"verdict": "CORRECT", "isCorrect": true, "feedback": "Brief verification note"}
or
{"verdict": "INCORRECT", "isCorrect": false, "feedback": "Specific error explanation"}`;

  const userContent = `QUESTION:
${question}

DRAFT TO AUDIT:
${draft}

REFERENCE CONTEXT:
${context ? context.trim() : 'None provided.'}`;

  return {
    systemPrompt,
    userContent,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
  };
}

/**
 * Legacy/Standard DeepSeek Verification Prompt
 */
function buildVerificationPrompt(question, draft, context = '') {
  return buildFastVerifierPrompt(question, draft, context);
}

/**
 * Section 14: Correction Prompt
 */
function buildCorrectionPrompt(question, draft, feedback, context = '') {
  const systemPrompt = `${SYSTEM_PREFIX_COACH}\nRewrite the draft fixing identified errors without adding unsupported facts.`;

  const userContent = `USER QUESTION:
${question}

ORIGINAL DRAFT:
${draft}

VERIFIER FEEDBACK:
${feedback}

REFERENCE INFORMATION:
${context ? context.trim() : 'None provided.'}`;

  return {
    systemPrompt,
    userContent,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
  };
}

/**
 * Section 4.2: Grammar Explainer Prompt (Deterministic GEC Output -> Friendly Explanation)
 */
function buildGrammarExplainerPrompt(question, errors = [], correctedText = '') {
  const systemPrompt = `${SYSTEM_PREFIX_COACH}\nYou are a pedagogical grammar coach. Explain the pre-identified grammatical corrections clearly in 2-3 friendly sentences. Do not hunt for additional errors.`;

  const errorSummary = errors.map((e, idx) => `${idx + 1}. Error: "${e.span}" -> Suggested Fix: "${e.suggestedFix}" (${e.category}: ${e.explanation})`).join('\n');

  const userContent = `STUDENT WRITING:
"${question}"

IDENTIFIED CORRECTIONS:
${errorSummary || 'No major errors found.'}

CORRECTED SENTENCE:
"${correctedText || question}"

Provide a warm, supportive pedagogical explanation helping the student understand why these corrections improve their sentence.`;

  return {
    systemPrompt,
    userContent,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
  };
}

module.exports = {
  SYSTEM_PREFIX_COACH,
  getLevelPedagogyInstructions,
  buildFastSinglePassPrompt,
  buildDraftPrompt,
  buildFastVerifierPrompt,
  buildVerificationPrompt,
  buildCorrectionPrompt,
  buildGrammarExplainerPrompt,
};

