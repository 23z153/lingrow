/* ==========================================================================
   LinGrow AI — Weak Words Lab View
   Daily 5 internet-scraped vocabulary words: pronounce each word with its
   meaning on a single focused question card.
   ========================================================================== */

(function () {
  window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

  const WEAKWORD_SOURCE_LABELS = {
    'read-aloud': 'Speaking Volcano',
    'world-stage': 'World Stage',
    'simulator': 'Communication Simulator',
    'reading': "Scholar's Citadel",
    'peer': 'Peer Practice Duels',
    'debate': 'Dragon Debate Arena',
    'manual': 'Manual / Forge',
  };
  function formatWeakWordSource(src) {
    return WEAKWORD_SOURCE_LABELS[src] || src || 'Internet Dictionary';
  }
  window.formatWeakWordSource = formatWeakWordSource;

  const WWState = {
    dateStr: '',
    sourceType: 'scraped',
    words: [],
    currentIndex: 0,
    xp: 0,
    xpEarnedToday: 0,
    xpProgress: null,
    wordsLearntToday: 0,
    dailyGoal: 5,
    totalWordsLearnt: 0,
    sessionPassed: new Set(),
    replayMode: false,
    wordSolvedInCard: false,
    lastResultMessage: null,
    assessmentUnlocked: false,
    assessmentCompleted: false,
    assessmentQuestions: [],
    assessmentResult: null,
    selectedAnswers: [],
    viewMode: 'cards', // 'cards' | 'assessment' | 'complete'
    submittingAssessment: false,
    _completingWord: false,
  };
  let _wwGen = 0;
  const _wwNextGen = () => { _wwGen += 1; return _wwGen; };
  const _wwIsCurrent = (gen, root) => gen === _wwGen && !!(root && root.querySelector && root.querySelector('.da-weakwords'));
  const _wwAnnounce = (msg) => { const el = document.getElementById('ww-live'); if (el) el.textContent = msg; };

  /**
   * Main Weak Words Lab view entry
   */
  VIEW_RENDERERS['weakwords'] = async function (root) {
    const _entryGen = _wwNextGen();
    root.innerHTML = `
      <div class="col gap-md da-weakwords" id="ww-container">
        <div class="empty-state">
          <div class="spinner" style="margin:0 auto 12px"></div>
          <div>Fetching today's 5 words from the internet…</div>
        </div>
      </div>
    `;

    try {
      await loadDailyWeakWords();
      if (!_wwIsCurrent(_entryGen, root)) return;
      renderWeakWordsView(root);
    } catch (err) {
      if (!_wwIsCurrent(_entryGen, root)) return;
      console.error('[weakwords] Init error:', err);
      root.innerHTML = `
        <div class="card empty-state col gap-sm da-weakwords" style="text-align:center;padding:36px">
          <div style="font-size:32px">⚠️</div>
          <h3>Failed to load Weak Words Lab</h3>
          <p style="color:var(--cream-dim)">${esc(err.message || 'Network error')}</p>
          <button class="btn btn-primary btn-sm" onclick="VIEW_RENDERERS['weakwords']($('#view-inner'))">Retry</button>
        </div>
      `;
    }
  };

  async function loadDailyWeakWords() {
    const data = await Api.getWeakWordsDaily();
    WWState.dateStr = data.dateStr || '';
    WWState.sourceType = data.sourceType || 'scraped';
    WWState.words = Array.isArray(data.words) ? data.words : [];
    WWState.xp = Number(data.xp) || (window.S?.user?.xp || 0);
    WWState.xpEarnedToday = Number(data.xpEarnedToday) || 0;
    WWState.xpProgress = data.xpProgress || null;
    WWState.wordsLearntToday = Number(data.wordsLearntToday) || 0;
    WWState.dailyGoal = Number(data.dailyGoal) || WWState.words.length || 5;
    WWState.totalWordsLearnt = Number(data.totalWordsLearnt) || 0;
    WWState.assessmentUnlocked = Boolean(data.assessmentUnlocked);
    WWState.assessmentCompleted = Boolean(data.assessmentCompleted);
    WWState.assessmentQuestions = Array.isArray(data.assessmentQuestions) ? data.assessmentQuestions : [];
    WWState.assessmentResult = data.assessmentResult || null;
    WWState.selectedAnswers = new Array(WWState.assessmentQuestions.length || 5).fill(null);
    WWState.submittingAssessment = false;
    WWState.replayMode = false;
    WWState.wordSolvedInCard = false;
    WWState.lastResultMessage = null;
    WWState.sessionPassed = new Set();

    // Start on the first uncompleted word, or assessment if all 5 words done, or complete summary
    const firstPendingIdx = WWState.words.findIndex((w) => !w.completed);
    if (firstPendingIdx === -1 && WWState.words.length > 0) {
      WWState.currentIndex = WWState.words.length;
      WWState.viewMode = WWState.assessmentCompleted ? 'complete' : 'assessment';
    } else {
      WWState.currentIndex = firstPendingIdx === -1 ? WWState.words.length : firstPendingIdx;
      WWState.viewMode = 'cards';
    }
  }

  function renderTopInfoBarHTML() {
    const goal = Math.max(1, WWState.dailyGoal || 5);
    const learntToday = Math.min(goal, WWState.wordsLearntToday);
    const goalDone = learntToday >= goal;

    const segments = Array.from({ length: goal }, (_, i) => {
      const filled = i < learntToday;
      const isCurrent = i === learntToday && !goalDone;
      return `
        <div class="ww-seg-slot ${filled ? 'filled' : ''} ${isCurrent ? 'current' : ''}">
          <div class="ww-seg-bar">
            <div class="ww-seg-fill"></div>
            <span class="ww-seg-label">${filled ? `Word ${i + 1}` : `Word ${i + 1}`}</span>
          </div>
          <div class="ww-seg-node ${filled ? 'reached' : ''} ${isCurrent ? 'current' : ''}">
            <span class="ww-node-dot">${filled ? '✓' : i + 1}</span>
            <span class="ww-node-reward">
              <span class="ww-rw-full">+10 EXP</span><span class="ww-rw-short">+10</span>
            </span>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="ww-hero">
        <div class="ww-hero-top">
          <div class="row gap-sm" style="align-items:center;flex-wrap:wrap">
            <h2 style="font-size:20px;font-weight:800;color:var(--color-text);margin:0">
              Weak Words Lab
            </h2>
            <span class="pill voice" style="font-size:10.5px;font-weight:700">DAILY 5 WORDS</span>
            <span class="pill" style="font-size:10.5px;color:var(--cream-dim);border-color:var(--line)">
              🌐 Scraped • ${esc(WWState.dateStr || 'Today')}
            </span>
          </div>
          <div class="row gap-xs" style="align-items:center;flex-wrap:wrap">
            <span class="pill amber" style="font-size:11px;font-weight:700" id="ww-exp-val">⚡ ${WWState.xpEarnedToday} EXP Today</span>
            <span class="pill sprout" style="font-size:11px;font-weight:700" id="ww-total-learnt-pill">
              📚 ${WWState.totalWordsLearnt} Total Words Learnt
            </span>
          </div>
        </div>

        <!-- Revamped 5-Segment Milestone Progress Bar + Separate Bonus Goal -->
        <div class="ww-segbar-panel" id="ww-top-infobar">
          <div class="ww-segbar-head">
            <span class="ww-prog-label" id="ww-learnt-val">📖 Words Learnt: ${learntToday} / ${goal} Today</span>
            <span class="ww-prog-sub" id="ww-learnt-sub">
              ${goalDone
                ? '✓ All 5 daily words complete (+70 EXP earned)!'
                : `${goal - learntToday} word${goal - learntToday === 1 ? '' : 's'} left to unlock the +20 EXP bonus`}
            </span>
          </div>
          <div class="ww-segbar-row">
            <div class="ww-segbar-track-wrap">
              <div class="ww-segbar-track" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${learntToday}">
                ${segments}
              </div>
              <div class="ww-bonus-connector ${goalDone ? 'reached' : ''}"></div>
            </div>
            <div class="ww-bonus-goal ${goalDone ? 'reached' : ''}" title="Bonus for completing all 5 words today">
              <div class="ww-bonus-amt">🎁 +20 EXP</div>
              <div class="ww-bonus-sub">5-Word Bonus</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderWeakWordsView(root) {
    const allWordsDone = WWState.words.length > 0 && WWState.words.every((w) => w.completed);
    const isCardStageDone =
      WWState.words.length === 0 ||
      WWState.currentIndex >= WWState.words.length ||
      (!WWState.replayMode && allWordsDone);

    if (WWState.viewMode === 'assessment' && allWordsDone && !WWState.assessmentCompleted) {
      root.innerHTML = `
        <div class="ww-shell da-weakwords" id="ww-container">
          ${renderTopInfoBarHTML()}
          <span id="ww-live" class="da-weakwords-sr-only" aria-live="polite" aria-atomic="true"></span><div id="ww-card-stage">${renderAssessmentCardHTML()}</div>
        </div>
      `;
      setupAssessmentListeners(root);
      return;
    }

    if (isCardStageDone && allWordsDone && !WWState.assessmentCompleted && !WWState.replayMode) {
      WWState.viewMode = 'assessment';
      root.innerHTML = `
        <div class="ww-shell da-weakwords" id="ww-container">
          ${renderTopInfoBarHTML()}
          <span id="ww-live" class="da-weakwords-sr-only" aria-live="polite" aria-atomic="true"></span><div id="ww-card-stage">${renderAssessmentCardHTML()}</div>
        </div>
      `;
      setupAssessmentListeners(root);
      return;
    }

    const showComplete = isCardStageDone;
    root.innerHTML = `
      <div class="ww-shell da-weakwords" id="ww-container">
        ${renderTopInfoBarHTML()}
        <span id="ww-live" class="da-weakwords-sr-only" aria-live="polite" aria-atomic="true"></span><div id="ww-card-stage">
          ${showComplete ? renderDailyCompleteCardHTML() : renderQuestionCardHTML()}
        </div>
      </div>
    `;

    if (showComplete) {
      setupCompleteCardListeners(root);
    } else {
      setupQuestionCardListeners(root);
    }
  }

  function renderQuestionCardHTML() {
    const words = WWState.words;
    const idx = Math.min(WWState.currentIndex, words.length - 1);
    const item = words[idx];
    const displayWord = item.displayWord || item.word;

    const stepDots = words
      .map((w, i) => {
        const done = WWState.replayMode ? WWState.sessionPassed.has(w.word) : w.completed;
        const active = i === idx;
        return `<span class="ww-step-dot ${done ? 'done' : ''} ${active ? 'active' : ''}" title="Word ${i + 1}">${done ? '✓' : i + 1}</span>`;
      })
      .join('');

    return `
      <div class="ww-question-card" id="ww-question-card">
        <div class="ww-qcard-top">
          <div class="row gap-xs" style="align-items:center">
            <span class="pill voice" style="font-weight:700">Question ${idx + 1} of ${words.length}</span>
            <span class="pill" style="font-size:11px;color:var(--cream-dim);border-color:var(--line)">${esc(item.partOfSpeech || 'vocabulary')}</span>
          </div>
          <div class="ww-step-dots">${stepDots}</div>
          <span class="pill" style="font-size:11px;color:var(--cream-dim);border-color:var(--line)">
            🌐 ${esc(formatWeakWordSource(item.source))}
          </span>
        </div>

        <div class="ww-qcard-body">
          <div class="ww-question-prompt">
            🎙️ Pronounce this word aloud and learn its meaning
          </div>

          <div class="ww-word-row">
            <div class="ww-word-display ww-word-centered">${esc(displayWord)}</div>
            <div class="ww-word-meta-row">
              <div class="ww-syllable-pill" title="Syllabification breakdown">
                🔤 ${esc(item.syllabification || displayWord)}
              </div>
              ${item.pronunciationGuide ? `
                <div class="ww-syllable-guide-pill" title="Spoken syllable stress guide">
                  ${esc(item.pronunciationGuide)}
                </div>
              ` : ''}
              <div class="ww-phonetic-pill ww-phonetic-lg">${esc(item.phonetic || `/${item.word}/`)}</div>
            </div>
            <div class="row gap-sm" style="justify-content:center;flex-wrap:wrap;margin-top:4px">
              <button type="button" class="btn btn-outline btn-sm" id="btn-listen-normal">
                ${ICONS.play} Listen (Normal)
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-listen-slow">
                ${ICONS.play} Listen (Slow 0.6x)
              </button>
            </div>
          </div>

          <div class="ww-speak-zone">
            <button type="button" class="ww-mic-circle ${WWState.wordSolvedInCard ? 'solved' : ''}" id="btn-card-mic" aria-label="Tap to pronounce word" style="width:64px;height:64px;font-size:25px;margin:4px 0 6px">
              <i class="bi ${WWState.wordSolvedInCard ? 'bi-check-lg' : 'bi-mic-fill'}" id="ww-mic-icon"></i>
            </button>
            <div style="font-size:13px;color:var(--cream-dim)" id="ww-mic-instruction" role="status" aria-live="polite">
              ${WWState.wordSolvedInCard
                ? `Pronunciation verified for "${esc(displayWord)}"!`
                : `Tap the microphone and say "${esc(displayWord)}"`}
            </div>

            <div class="ww-interim-transcript" id="ww-interim-text" aria-hidden="true"></div>

            <div id="ww-card-feedback" style="width:100%;max-width:560px" role="status" aria-live="polite">
              ${WWState.lastResultMessage ? `
                <div class="ww-feedback-badge ${WWState.lastResultMessage.ok ? 'correct' : 'wrong'}" style="font-size:13px;margin-top:6px">
                  <span>${WWState.lastResultMessage.ok ? '✓' : '✗'}</span>
                  <span>${esc(WWState.lastResultMessage.text)}</span>
                </div>
              ` : ''}
            </div>

            <div class="row gap-sm" style="margin-top:10px;justify-content:center;flex-wrap:wrap">
              ${WWState.wordSolvedInCard ? `
                <button type="button" class="btn btn-primary btn-sm" id="btn-next-word" style="padding:9px 24px;font-size:14px">
                  ${idx + 1 < words.length ? `Next Word (${idx + 2}/${words.length}) ${ICONS.arrowRight}` : (WWState.assessmentCompleted ? 'Complete Daily 5 🎉' : 'Finish & Start Assessment 📝')}
                </button>
              ` : `
                <button type="button" class="btn btn-primary btn-sm" id="btn-fallback-confirm" style="display:${SpeechInput.supported ? 'none' : 'inline-flex'}">
                  ✓ Confirm Pronunciation
                </button>
                <button type="button" class="btn btn-ghost btn-sm" id="btn-skip-card" style="color:var(--cream-dim)">
                  Skip for now &rarr;
                </button>
              `}
            </div>
          </div>

          <div class="ww-meaning-panel">
            <div class="ww-meaning-block">
              <div class="ww-meaning-lbl">MEANING</div>
              <div class="ww-meaning-text">${esc(item.meaning)}</div>
            </div>
            ${item.exampleSentence ? `
              <div class="ww-example-block">
                <div class="ww-meaning-lbl">EXAMPLE IN CONTEXT</div>
                <div class="ww-example-text">${formatHighlightedSentence(item.exampleSentence, item.word)}</div>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderAssessmentCardHTML() {
    const questions = WWState.assessmentQuestions || [];
    const answeredCount = WWState.selectedAnswers.filter((v) => v !== null && v !== undefined).length;
    const total = questions.length || 5;

    return `
      <div class="ww-question-card" id="ww-assessment-card">
        <div class="ww-assess-wrap">
          <div class="ww-assess-head">
            <div>
              <div class="row gap-xs" style="align-items:center;margin-bottom:4px">
                <span class="pill voice" style="font-size:11px;font-weight:800">POST-5 ASSESSMENT</span>
                <span class="pill amber" style="font-size:11px;font-weight:700">⚡ Up to +50 EXP</span>
              </div>
              <h2 style="margin:0;font-size:19px;font-weight:800;color:var(--color-text)">
                Daily 5 Words Assessment (${answeredCount}/${total} answered)
              </h2>
              <div style="font-size:12.5px;color:var(--cream-dim);margin-top:2px">
                Test your understanding of today's 5 scraped words to complete your daily session.
              </div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="btn-review-words-before-assess">
              &larr; Review 5 Words
            </button>
          </div>

          <div class="col gap-md">
            ${questions.map((q, qIdx) => `
              <div class="ww-assess-qcard" id="ww-assess-q-${qIdx}">
                <div class="row gap-xs" style="align-items:center">
                  <span class="pill voice" style="font-size:10.5px;font-weight:700">Q${qIdx + 1} of ${total}</span>
                  <span class="pill" style="font-size:10.5px;color:var(--cream-dim);border-color:var(--line)">${esc(q.typeLabel || 'Vocabulary')}</span>
                </div>
                <div class="ww-assess-prompt">${esc(q.prompt)}</div>
                <div class="ww-assess-options">
                  ${(q.options || []).map((opt, optIdx) => `
                    <button
                      type="button"
                      class="ww-assess-opt ${WWState.selectedAnswers[qIdx] === optIdx ? 'selected' : ''}"
                      data-assess-q="${qIdx}"
                      data-assess-opt="${optIdx}"
                      aria-pressed="${WWState.selectedAnswers[qIdx] === optIdx}"
                      ${WWState.submittingAssessment ? 'disabled' : ''}
                    >
                      <strong>${String.fromCharCode(65 + optIdx)}.</strong> ${esc(opt)}
                    </button>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>

          <div class="row gap-sm" style="justify-content:flex-end;align-items:center;flex-wrap:wrap">
            <button
              type="button"
              class="btn btn-primary"
              id="btn-submit-ww-assessment"
              ${answeredCount < total || WWState.submittingAssessment ? 'disabled' : ''}
            >
              ${WWState.submittingAssessment ? 'Grading Assessment…' : `Submit Assessment (${answeredCount}/${total})`}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderDailyCompleteCardHTML() {
    const pendingWords = WWState.words
      .map((w, idx) => ({ w, idx }))
      .filter(({ w }) => !w.completed);
    const qr = WWState.assessmentResult;
    const questions = WWState.assessmentQuestions || [];

    if (!WWState.replayMode && pendingWords.length > 0) {
      return `
        <div class="ww-question-card ww-complete-card" id="ww-pending-card">
          <div style="padding:24px;text-align:center">
            <div style="font-size:28px;margin-bottom:6px">📝</div>
            <h2 style="font-size:20px;font-weight:800;color:var(--color-text);margin:0 0 6px">
              Finish Remaining Words to Unlock Assessment
            </h2>
            <p style="color:var(--cream-dim);font-size:13px;max-width:520px;margin:0 auto 16px">
              Complete pronunciation for all 5 daily scraped words (${WWState.words.length - pendingWords.length}/${WWState.words.length} done) to unlock your 5-question assessment.
            </p>
            <div class="row gap-xs" style="justify-content:center;flex-wrap:wrap;margin-bottom:14px">
              ${pendingWords.map(({ w, idx }) => `
                <button type="button" class="btn btn-primary btn-sm btn-jump-pending-word" data-word-idx="${idx}">
                  Practice #${idx + 1}: ${esc(w.displayWord || w.word)} &rarr;
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="ww-question-card ww-complete-card" id="ww-complete-card">
        <div style="padding:22px 24px;text-align:center">
          <div class="row gap-sm" style="justify-content:center;align-items:center;margin-bottom:6px">
            <span style="font-size:28px">🎉</span>
            <h2 style="font-size:21px;font-weight:800;color:var(--color-text);margin:0">
              Daily 5 Words &amp; Assessment Complete!
            </h2>
          </div>
          <p style="color:var(--cream-dim);font-size:13px;max-width:540px;margin:0 auto 16px">
            You practiced all ${WWState.words.length} internet-scraped words for today and completed your vocabulary assessment.
          </p>

          ${qr ? `
            <div class="ww-assess-score-banner" style="margin-bottom:16px">
              <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;color:#34D399">
                ✓ Assessment Graded
              </div>
              <div style="font-size:22px;font-weight:900;color:var(--color-text);margin:4px 0">
                Score: ${qr.correctCount} / ${qr.totalQuestions} (${qr.score}%)
              </div>
              <div style="font-size:13px;color:var(--cream-dim)">
                Earned <strong>+${qr.xpAwarded} EXP</strong> from today's post-5 assessment
              </div>
            </div>
          ` : ''}

          <div class="ww-recap-list">
            ${WWState.words.map((w, i) => `
              <div class="ww-recap-row">
                <div class="ww-recap-num">${i + 1}</div>
                <div class="col" style="flex:1;text-align:left">
                  <div class="row gap-xs" style="align-items:center;flex-wrap:wrap">
                    <strong style="font-size:14px;color:var(--color-text)">${esc(w.displayWord || w.word)}</strong>
                    <span style="font-family:'JetBrains Mono',monospace;font-size:11.5px;color:#818CF8">${esc(w.phonetic || '')}</span>
                  </div>
                  <div style="font-size:12px;color:var(--cream-dim);margin-top:1px">${esc(w.meaning)}</div>
                </div>
                <button type="button" class="btn btn-ghost btn-xs btn-recap-speak" data-word="${esc(w.word)}" data-audio="${esc(w.audioUrl || '')}" title="Listen">
                  ${ICONS.play}
                </button>
              </div>
            `).join('')}
          </div>

          ${qr && questions.length ? `
            <div class="col gap-sm" style="margin-top:18px;text-align:left">
              <div style="font-size:14px;font-weight:800;color:var(--color-text)">📝 Assessment Review</div>
              ${questions.map((q, qIdx) => {
                const r = (qr.results || [])[qIdx] || {};
                return `
                  <div class="ww-assess-qcard">
                    <div class="row" style="justify-content:space-between;align-items:center">
                      <span class="pill" style="font-size:10.5px">Q${qIdx + 1} · ${esc(q.typeLabel || 'Vocabulary')}</span>
                      <span class="pill ${r.isCorrect ? 'sprout' : 'coral'}" style="font-size:11px;font-weight:700">
                        ${r.isCorrect ? '✓ Correct' : '✗ Incorrect'}
                      </span>
                    </div>
                    <div class="ww-assess-prompt">${esc(q.prompt)}</div>
                    <div class="ww-assess-options">
                      ${(q.options || []).map((opt, optIdx) => {
                        const cls = optIdx === q.correctIndex ? 'correct' : (optIdx === r.selectedOption && !r.isCorrect ? 'wrong' : '');
                        return `<button type="button" class="ww-assess-opt ${cls}" disabled><strong>${String.fromCharCode(65 + optIdx)}.</strong> ${esc(opt)}</button>`;
                      }).join('')}
                    </div>
                    ${q.explanation ? `<div class="ww-assess-expl"><strong>Explanation:</strong> ${esc(q.explanation)}</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}

          <div class="row gap-sm" style="justify-content:center;margin-top:16px;flex-wrap:wrap">
            ${!WWState.assessmentCompleted && WWState.assessmentUnlocked ? `
              <button type="button" class="btn btn-primary btn-sm" id="btn-open-ww-assessment">
                📝 Take 5-Question Assessment
              </button>
            ` : ''}
            <button type="button" class="btn btn-primary btn-sm" id="btn-practice-again">
              ${ICONS.refresh} Practice Today's 5 Words Again
            </button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-back-kingdom">
              Return to Dragon Kingdom
            </button>
          </div>
        </div>
      </div>
    `;
  }

  let activeAudio = null;

  function stopWordAudio() {
    SpeechOutput.stop();
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch (_) {}
      activeAudio = null;
    }
  }

  function playWordAudio(item, rate = 1.0) {
    if (SpeechInput.listening) SpeechInput.stop();
    stopWordAudio();
    if (rate === 1.0 && item.audioUrl) {
      try {
        const audio = new Audio(item.audioUrl);
        activeAudio = audio;
        audio.onended = () => {
          if (activeAudio === audio) activeAudio = null;
        };
        audio.play().catch(() => {
          if (activeAudio === audio) activeAudio = null;
          SpeechOutput.speak(item.word, { rate });
        });
        return;
      } catch (_) {}
    }
    SpeechOutput.speak(item.word, { rate });
  }

  function evaluateSpokenAttempt(root, item, spokenText, micBtn) {
    if (micBtn) micBtn.classList.remove('recording');
    const instructionEl = $('#ww-mic-instruction');
    if (instructionEl && !WWState.wordSolvedInCard) {
      instructionEl.textContent = 'Tap the microphone to pronounce again';
    }

    if (!spokenText) {
      toast('No speech detected. Tap microphone and try again.', 'amber');
      return;
    }

    if (isPronunciationMatch(spokenText, item.word)) {
      markCurrentWordPassed(root, item, spokenText);
      return;
    }

    WWState.lastResultMessage = {
      ok: false,
      text: `Heard "${spokenText}". Try pronouncing "${item.displayWord || item.word}" again (use Listen Slow for help).`,
    };
    const fbBox = $('#ww-card-feedback');
    if (fbBox) {
      fbBox.innerHTML = `
        <div class="ww-feedback-badge wrong">
          <span>✗</span>
          <span>${esc(WWState.lastResultMessage.text)}</span>
        </div>
      `;
    }
  }

  function setupQuestionCardListeners(root) {
    const item = WWState.words[WWState.currentIndex];
    if (!item) return;

    const listenNormal = $('#btn-listen-normal');
    const listenSlow = $('#btn-listen-slow');
    if (listenNormal) listenNormal.onclick = () => playWordAudio(item, 1.0);
    if (listenSlow) listenSlow.onclick = () => playWordAudio(item, 0.6);

    const nextBtn = $('#btn-next-word');
    if (nextBtn) {
      nextBtn.onclick = () => advanceToNextWord(root);
    }

    const skipBtn = $('#btn-skip-card');
    if (skipBtn) {
      skipBtn.onclick = () => {
        stopWordAudio();
        if (SpeechInput.listening) SpeechInput.stop();
        advanceToNextWord(root);
      };
    }

    const confirmBtn = $('#btn-fallback-confirm');
    if (confirmBtn) {
      confirmBtn.onclick = () => markCurrentWordPassed(root, item, item.word);
    }

    const micBtn = $('#btn-card-mic');
    if (micBtn) {
      micBtn.onclick = () => {
        if (WWState.wordSolvedInCard) {
          advanceToNextWord(root);
          return;
        }

        if (!SpeechInput.supported) {
          const fb = $('#btn-fallback-confirm');
          if (fb) fb.style.display = 'inline-flex';
          toast('Browser speech recognition is unavailable. Use the Confirm button below.', 'amber');
          return;
        }

        if (SpeechInput.listening) {
          SpeechInput.stop();
          micBtn.classList.remove('recording');
          const inst = $('#ww-mic-instruction');
          if (inst) inst.textContent = 'Processing pronunciation…';
          return;
        }

        stopWordAudio();
        micBtn.classList.add('recording');
        const inst = $('#ww-mic-instruction');
        if (inst) inst.textContent = 'Listening… Pronounce the word clearly now';
        const interimEl = $('#ww-interim-text');
        if (interimEl) interimEl.textContent = '';

        const targetWord = item.word;
        let lastCaptured = '';
        let evaluated = false;
        let interimMatchTimer = null;

        const clearInterimTimer = () => {
          if (interimMatchTimer) {
            clearTimeout(interimMatchTimer);
            interimMatchTimer = null;
          }
        };

        const isCurrentCardActive = () =>
          !evaluated &&
          !WWState.wordSolvedInCard &&
          WWState.words[WWState.currentIndex]?.word === targetWord;

        SpeechInput.start({
          continuous: false,
          maxRestarts: 2,
          shouldContinue: isCurrentCardActive,
          onResult: ({ final, interim }) => {
            if (!isCurrentCardActive()) return;
            const candidate = (final || interim || '').trim();
            if (candidate) {
              lastCaptured = candidate;
              const el = $('#ww-interim-text');
              if (el) el.textContent = `"${candidate}"`;
            }

            if (final && isPronunciationMatch(final, targetWord)) {
              clearInterimTimer();
              evaluated = true;
              SpeechInput.stop();
              micBtn.classList.remove('recording');
              markCurrentWordPassed(root, item, final.trim());
              return;
            }

            clearInterimTimer();
            if (candidate && isPronunciationMatch(candidate, targetWord)) {
              interimMatchTimer = setTimeout(() => {
                interimMatchTimer = null;
                if (isCurrentCardActive() && isPronunciationMatch(lastCaptured, targetWord)) {
                  evaluated = true;
                  SpeechInput.stop();
                  micBtn.classList.remove('recording');
                  markCurrentWordPassed(root, item, lastCaptured);
                }
              }, 350);
            }
          },
          onEnd: (fullFinal) => {
            clearInterimTimer();
            micBtn.classList.remove('recording');
            if (!isCurrentCardActive()) return;
            evaluated = true;
            const spokenText = (fullFinal || lastCaptured || '').trim();
            evaluateSpokenAttempt(root, item, spokenText, micBtn);
          },
          onError: (err) => {
            clearInterimTimer();
            micBtn.classList.remove('recording');
            if (!isCurrentCardActive()) return;
            evaluated = true;

            if (lastCaptured) {
              evaluateSpokenAttempt(root, item, lastCaptured, micBtn);
              return;
            }

            const errCode = typeof err === 'string' ? err : (err?.error || err?.message || '');
            const instructionEl = $('#ww-mic-instruction');

            if (errCode === 'not-allowed' || errCode === 'service-not-allowed' || errCode === 'audio-capture') {
              const fb = $('#btn-fallback-confirm');
              if (fb) fb.style.display = 'inline-flex';
              if (instructionEl) instructionEl.textContent = 'Microphone unavailable — use Confirm button below or allow mic access';
              toast(`Microphone access error (${errCode}). Use Confirm or check browser mic permissions.`, 'coral');
            } else if (errCode === 'no-speech') {
              if (instructionEl) instructionEl.textContent = 'No speech detected — tap the microphone and try again';
              toast('No speech detected. Speak clearly closer to your mic and try again.', 'amber');
            } else if (errCode === 'aborted') {
              if (instructionEl) instructionEl.textContent = 'Listening interrupted — tap the microphone to try again';
              toast('Speech capture was interrupted. Tap the microphone and try again.', 'amber');
            } else {
              if (instructionEl) instructionEl.textContent = 'Tap the microphone to try again';
              toast(errCode || 'Microphone error — tap to retry', 'coral');
            }
          },
        });
      };
    }
  }

  async function markCurrentWordPassed(root, item, spokenText) {
    if (WWState.wordSolvedInCard || WWState._completingWord) return;
    WWState._completingWord = true;
    const _completeGen = _wwGen;

    try {
      const res = await Api.completeDailyWeakWord({
        word: item.word,
        spokenTranscript: spokenText,
      });
      WWState.wordSolvedInCard = true;
      WWState.sessionPassed.add(item.word);

      item.completed = true;
      const xpAwarded = Number(res.xpAwarded) || 0;
      const bonusAwarded = Number(res.bonusAwarded) || 0;
      WWState.xp = Number(res.xp) ?? (WWState.xp + xpAwarded);
      WWState.xpEarnedToday = Number(res.xpEarnedToday) ?? WWState.xpEarnedToday;
      WWState.wordsLearntToday = Number(res.wordsLearntToday) ?? WWState.wordsLearntToday;
      WWState.totalWordsLearnt = Number(res.totalWordsLearnt) ?? WWState.totalWordsLearnt;
      WWState.xpProgress = res.xpProgress || WWState.xpProgress;
      WWState.assessmentUnlocked = Boolean(res.assessmentUnlocked);
      WWState.assessmentCompleted = Boolean(res.assessmentCompleted);
      if (Array.isArray(res.assessmentQuestions) && res.assessmentQuestions.length) {
        WWState.assessmentQuestions = res.assessmentQuestions;
        if (WWState.selectedAnswers.length !== res.assessmentQuestions.length) {
          WWState.selectedAnswers = new Array(res.assessmentQuestions.length).fill(null);
        }
      }
      if (res.assessmentResult) {
        WWState.assessmentResult = res.assessmentResult;
      }

      if (xpAwarded > 0) {
        addStudentXP(xpAwarded);
        if (bonusAwarded > 0) {
          toast(`+${xpAwarded} EXP! (+10 word + ${bonusAwarded} Daily 5 Goal Bonus!) 🎉`, 'sprout');
        } else {
          toast(`+${xpAwarded} EXP! "${item.displayWord || item.word}" learnt!`, 'sprout');
        }
      } else {
        toast(`Great pronunciation of "${item.displayWord || item.word}"!`, 'sprout');
      }

      if (res.badgeUnlocked) {
        toast(`🏆 Badge Unlocked: ${res.badgeUnlocked.name}!`, 'sprout');
      }

      WWState.lastResultMessage = {
        ok: true,
        text: xpAwarded > 0
          ? bonusAwarded > 0
            ? `Goal complete! +10 EXP + ${bonusAwarded} EXP Daily 5 Bonus (+${xpAwarded} EXP)!`
            : `Excellent pronunciation! +${xpAwarded} EXP earned.`
          : `Great pronunciation! Word reviewed cleanly.`,
      };
    } catch (err) {
      WWState.wordSolvedInCard = false;
      WWState.sessionPassed.delete(item.word);
      WWState.lastResultMessage = {
        ok: false,
        text: `Could not save your pronunciation${err && err.message ? ' (' + err.message + ')' : ''}. Please try again.`,
      };
      _wwAnnounce('Could not save your pronunciation. Please try again.');
    } finally {
      WWState._completingWord = false;
    }

    if (_wwIsCurrent(_completeGen, root)) {
      renderWeakWordsView(root);
      if (WWState.wordSolvedInCard) _wwAnnounce('Pronunciation verified and saved.');
    }
  }

  function advanceToNextWord(root) {
    stopWordAudio();
    if (SpeechInput.listening) SpeechInput.stop();

    WWState.wordSolvedInCard = false;
    WWState.lastResultMessage = null;

    if (WWState.replayMode) {
      WWState.currentIndex += 1;
    } else {
      // Find next uncompleted word after currentIndex, or end
      let nextIdx = -1;
      for (let i = WWState.currentIndex + 1; i < WWState.words.length; i++) {
        if (!WWState.words[i].completed) {
          nextIdx = i;
          break;
        }
      }
      if (nextIdx === -1) {
        nextIdx = WWState.words.findIndex((w) => !w.completed);
      }
      WWState.currentIndex = nextIdx === -1 ? WWState.words.length : nextIdx;
    }

    if (WWState.currentIndex >= WWState.words.length) {
      if (WWState.words.every((w) => w.completed) && !WWState.assessmentCompleted) {
        WWState.viewMode = 'assessment';
      } else {
        WWState.viewMode = 'complete';
        if (window.DragonMascot && window.DragonMascot.celebrate) {
          DragonMascot.celebrate({
            title: 'Daily 5 Words Mastered!',
            xp: WWState.xpEarnedToday || 25,
            message: 'You pronounced all 5 scraped words and learned their meanings today!',
          });
        }
      }
    }

    renderWeakWordsView(root);
  }

  function setupAssessmentListeners(root) {
    const backBtn = $('#btn-review-words-before-assess');
    if (backBtn) {
      backBtn.onclick = () => {
        WWState.replayMode = true;
        WWState.viewMode = 'cards';
        WWState.currentIndex = 0;
        WWState.wordSolvedInCard = false;
        WWState.lastResultMessage = null;
        renderWeakWordsView(root);
      };
    }

    document.querySelectorAll('.ww-assess-opt[data-assess-q]').forEach((btn) => {
      btn.onclick = () => {
        if (WWState.submittingAssessment) return;
        const qIdx = Number(btn.dataset.assessQ);
        const optIdx = Number(btn.dataset.assessOpt);
        WWState.selectedAnswers[qIdx] = optIdx;
        renderWeakWordsView(root);
        const _refocus = document.querySelector(`[data-assess-q="${qIdx}"][data-assess-opt="${optIdx}"]`);
        if (_refocus) _refocus.focus();
      };
    });

    const submitBtn = $('#btn-submit-ww-assessment');
    if (submitBtn) {
      submitBtn.onclick = async () => {
        if (WWState.submittingAssessment) return;
        if (WWState.selectedAnswers.some((v) => v === null || v === undefined)) {
          toast('Please answer all 5 questions before submitting.', 'amber');
          return;
        }
        WWState.submittingAssessment = true;
        renderWeakWordsView(root);
        try {
          const res = await Api.submitWeakWordsDailyAssessment(WWState.selectedAnswers);
          WWState.submittingAssessment = false;
          WWState.assessmentCompleted = true;
          WWState.assessmentResult = res.assessmentResult || null;
          if (Array.isArray(res.assessmentQuestions)) {
            WWState.assessmentQuestions = res.assessmentQuestions;
          }
          WWState.xp = Number(res.xp) ?? WWState.xp;
          WWState.xpEarnedToday = Number(res.xpEarnedToday) ?? WWState.xpEarnedToday;
          WWState.xpProgress = res.xpProgress || WWState.xpProgress;
          WWState.viewMode = 'complete';

          if (window.syncStudentStats) {
            window.syncStudentStats({
              xp: res.xp,
              streak: res.streaks?.currentStreak,
              longestStreak: res.streaks?.longestStreak,
            });
          } else if (res.xpAwarded) {
            addStudentXP(res.xpAwarded);
          }

          if (window.DragonMascot && window.DragonMascot.celebrate) {
            DragonMascot.celebrate({
              title: 'Daily 5 Assessment Complete!',
              xp: res.xpAwarded || 10,
              message: `Scored ${res.assessmentResult?.correctCount ?? 0}/${res.assessmentResult?.totalQuestions ?? 5} (${res.assessmentResult?.score ?? 0}%) on today's 5 scraped words!`,
            });
          } else {
            toast(`Assessment complete! +${res.xpAwarded || 0} EXP`, 'sprout');
          }
          _wwAnnounce('Assessment complete.');
          renderWeakWordsView(root);
        } catch (err) {
          WWState.submittingAssessment = false;
          _wwAnnounce('Assessment submission failed. Please try again.');
          apiError(err);
          renderWeakWordsView(root);
        }
      };
    }
  }

  function setupCompleteCardListeners(root) {
    document.querySelectorAll('.btn-jump-pending-word').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.wordIdx);
        WWState.viewMode = 'cards';
        WWState.currentIndex = Number.isNaN(idx) ? 0 : idx;
        WWState.wordSolvedInCard = false;
        WWState.lastResultMessage = null;
        renderWeakWordsView(root);
      };
    });

    const openAssessBtn = $('#btn-open-ww-assessment');
    if (openAssessBtn) {
      openAssessBtn.onclick = () => {
        WWState.replayMode = false;
        WWState.viewMode = 'assessment';
        renderWeakWordsView(root);
      };
    }

    document.querySelectorAll('.btn-recap-speak').forEach((btn) => {
      btn.onclick = () => {
        const w = btn.dataset.word;
        const audio = btn.dataset.audio;
        playWordAudio({ word: w, audioUrl: audio }, 1.0);
      };
    });

    const replayBtn = $('#btn-practice-again');
    if (replayBtn) {
      replayBtn.onclick = () => {
        WWState.replayMode = true;
        WWState.viewMode = 'cards';
        WWState.sessionPassed = new Set();
        WWState.currentIndex = 0;
        WWState.wordSolvedInCard = false;
        WWState.lastResultMessage = null;
        renderWeakWordsView(root);
      };
    }

    const backBtn = $('#btn-back-kingdom');
    if (backBtn) {
      backBtn.onclick = () => setView('dashboard');
    }
  }

  /**
   * Fuzzy + phonetic pronunciation matching tolerant of Web Speech ASR quirks
   */
  function isPronunciationMatch(spokenText, targetWord) {
    const cleanSpoken = String(spokenText || '').toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const cleanTarget = String(targetWord || '').toLowerCase().replace(/[^a-z]/g, '').trim();
    if (!cleanSpoken || !cleanTarget) return false;

    const joined = cleanSpoken.replace(/\s+/g, '');
    const tokens = cleanSpoken.split(' ');

    if (joined === cleanTarget || tokens.includes(cleanTarget)) return true;

    const maxDist = cleanTarget.length >= 8 ? 3 : cleanTarget.length >= 5 ? 2 : 1;
    if (levenshtein(joined, cleanTarget) <= maxDist) return true;

    return tokens.some((tok) => {
      if (tok.length < 3) return false;
      if (levenshtein(tok, cleanTarget) <= maxDist) return true;
      if (cleanTarget.length >= 5 && (tok.startsWith(cleanTarget.slice(0, 4)) || cleanTarget.startsWith(tok.slice(0, 4)))) {
        return Math.abs(tok.length - cleanTarget.length) <= 3;
      }
      return false;
    });
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function formatHighlightedSentence(sentence, targetWord) {
    if (!sentence) return `Practice saying "${esc(targetWord)}" in a sentence.`;
    const regex = new RegExp(`\\b(${escapeRegExp(targetWord)})\\b`, 'gi');
    return esc(sentence).replace(regex, '<span class="ww-sentence-highlight">$1</span>');
  }

  function escapeRegExp(string) {
    return String(string || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
})();
