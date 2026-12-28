'use strict';

/**
 * views-reading.js — Scholar's Citadel (Personalized Reading Comprehension)
 * Subviews: Feed Home, Distraction-Free Reader + Interactive Word Glossary + MCQs,
 * Post-Passage Results & Skill Breakdown, Progress & History.
 */
(function () {
  const LETTERS = ['A', 'B', 'C', 'D'];
  const SKILL_NAMES = {
    main_idea: 'Main Idea',
    detail: 'Detail',
    inference: 'Inference',
    vocab_in_context: 'Vocabulary in Context',
    tf_ng: 'True / False / Not Given',
    tone_purpose: 'Tone & Purpose',
  };

  const readingState = {
    tab: 'feed', // 'feed' | 'reader' | 'results' | 'progress'
    filterInterest: '',
    feedMode: 'default',
    lastInterestKey: '',
    feedData: null,
    activePassage: null,
    attemptId: null,
    startedAtMs: 0,
    timerId: null,
    elapsedSeconds: 0,
    fontSize: 19,
    ttsRate: 1.0,
    qIndex: 0,
    answers: {},
    lookedUpWords: new Set(),
    wordLookup: null,
    forgedWords: new Set(),
    lastResult: null,
    feedbackThumb: null,
    _submitting: false,
    _gen: 0,
  };

  let _viewGen = 0;
  function _nextGen(mount) { _viewGen += 1; readingState._gen = _viewGen; return _viewGen; }
  function _isCurrent(gen, mount) {
    if (gen !== _viewGen) return false;
    if (mount && mount.querySelector && !mount.querySelector('.reading-shell')) return false;
    return true;
  }

  function closeWordModal() {
    readingState.wordLookup = null;
    const existing = document.getElementById('reading-word-modal-backdrop');
    if (existing) existing.remove();
    if (readingState._escHandler) {
      document.removeEventListener('keydown', readingState._escHandler);
      readingState._escHandler = null;
    }
  }

  function stopTimer() {
    if (readingState.timerId) {
      clearInterval(readingState.timerId);
      readingState.timerId = null;
    }
    closeWordModal();
    if (typeof SpeechOutput !== 'undefined') SpeechOutput.stop();
  }

  function closeActivePassage() {
    _viewGen += 1; readingState._gen = _viewGen;
    const prevPassageId = readingState.activePassage?.id || null;
    const prevAttemptId = readingState.attemptId || null;
    stopTimer();
    readingState.activePassage = null;
    readingState.attemptId = null;
    readingState.startedAtMs = 0;
    readingState.elapsedSeconds = 0;
    readingState.qIndex = 0;
    readingState.answers = {};
    readingState.lookedUpWords = new Set();
    readingState.forgedWords = new Set();
    if (prevPassageId && typeof Api !== 'undefined' && typeof Api.readingAbandon === 'function') {
      Api.readingAbandon(prevPassageId, prevAttemptId).catch(() => {});
    }
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function renderTabs(mount, extraRightHtml = '') {
    return `
      <div class="reading-topbar">
        <div class="reading-nav-tabs" role="tablist" aria-label="Scholar's Citadel Sections">
          <button type="button" class="reading-tab-btn ${readingState.tab === 'feed' ? 'active' : ''}" data-rtab="feed">Reading Feed</button>
          ${readingState.activePassage ? `<button type="button" class="reading-tab-btn ${readingState.tab === 'reader' ? 'active' : ''}" data-rtab="reader">Current Passage</button>` : ''}
          ${readingState.lastResult ? `<button type="button" class="reading-tab-btn ${readingState.tab === 'results' ? 'active' : ''}" data-rtab="results">Latest Results</button>` : ''}
          <button type="button" class="reading-tab-btn ${readingState.tab === 'progress' ? 'active' : ''}" data-rtab="progress">My Progress &amp; History</button>
        </div>
        ${extraRightHtml ? `<div class="reading-action-btns">${extraRightHtml}</div>` : ''}
      </div>
    `;
  }

  function bindTabs(mount) {
    mount.querySelectorAll('[data-rtab]').forEach((btn) => {
      btn.onclick = () => {
        const nextTab = btn.dataset.rtab;
        if (readingState.tab === 'reader' && nextTab !== 'reader') {
          closeActivePassage();
        }
        readingState.tab = nextTab;
        renderCurrentState(mount);
      };
    });
  }

  async function renderFeed(mount, forceRefresh = false) {
    const gen = _nextGen(mount);
    mount.innerHTML = `<div class="reading-shell da-reading">${renderTabs(mount)}<div class="card da-reading-loading" role="status" aria-live="polite"><p style="color:var(--color-text-muted)">Summoning passages tailored to your realms of interest…</p><div class="da-reading-skeleton" aria-hidden="true"></div><div class="da-reading-skeleton da-reading-skeleton--short" aria-hidden="true"></div></div></div>`;
    bindTabs(mount);

    try {
      const data = await Api.readingFeed({
        limit: 12,
        interest: readingState.filterInterest,
        mode: readingState.feedMode,
        lastInterestKey: readingState.lastInterestKey,
        refresh: forceRefresh,
      });
      if (!_isCurrent(gen, mount)) return;
      readingState.feedData = data;

      const taxonomyMap = Object.fromEntries((data.taxonomy || []).map((t) => [t.key, t]));
      const items = data.items || [];
      const interestOptions = (data.userInterests || []).map((key) => {
        const meta = taxonomyMap[key] || { key, label: key, icon: '📘' };
        const selected = readingState.filterInterest === key ? 'selected' : '';
        return `<option value="${esc(key)}" ${selected}>${esc(meta.icon)} ${esc(meta.label)}</option>`;
      }).join('');

      const feedControlsHtml = `
        <span class="reading-pill tier">Tier ${data.currentTier} · ${esc(data.cefr)}</span>
        <span class="reading-pill interest">${esc(S.user?.streak || 0)}d Streak</span>
        ${typeof window.openEditInterestsModal === 'function' ? `<button type="button" class="btn btn-ghost btn-sm" id="reading-edit-interests-btn">Edit Interests</button>` : ''}
        <button type="button" class="btn btn-ghost btn-sm" id="reading-refresh-feed-btn">Refresh</button>
      `;

      mount.innerHTML = `
        <div class="reading-shell da-reading">
          ${renderTabs(mount, feedControlsHtml)}

          <div class="reading-interest-filter" aria-label="Filter by Interest Realm">
            <label class="reading-filter-label" for="reading-interest-select">Topic</label>
            <div class="reading-select-wrap">
              <select id="reading-interest-select" class="reading-interest-select" aria-label="Filter passages by interest realm">
                <option value="" ${!readingState.filterInterest ? 'selected' : ''}>All Feed (70/30)</option>
                ${interestOptions}
              </select>
            </div>
          </div>

          ${items.length === 0 ? `
            <div class="card" style="text-align:center;padding:34px">
              <h3>You've conquered every available passage in this view!</h3>
              <p style="color:var(--color-text-muted)">Try clearing your interest filter or exploring another realm.</p>
              <button type="button" class="btn btn-primary" id="reading-reset-filters-btn">Show Full Feed</button>
            </div>
          ` : `
            <div class="reading-feed-grid">
              ${items.map((p) => {
                const primaryKey = (p.interestKeys && p.interestKeys[0]) || '';
                const cat = taxonomyMap[primaryKey] || { label: primaryKey, icon: '📘' };
                const isExplore = p.feedReason === 'exploration';
                const estMin = Math.max(1, Math.round((p.wordCount || 120) / 140));
                return `
                  <article class="reading-card">
                    <div>
                      <div class="reading-badge-row" style="margin-bottom:10px">
                        <span class="reading-pill ${isExplore ? 'explore' : 'interest'}">
                          ${isExplore ? 'Explore Realm' : 'For You'} · ${esc(cat.icon)} ${esc(cat.label)}
                        </span>
                        <span class="reading-pill tier">Tier ${p.tier} (${esc(p.cefr)})</span>
                      </div>
                      <h3 style="margin:0 0 6px;font-size:17px;font-weight:800;line-height:1.35">${esc(p.title)}</h3>
                      <div style="font-size:12.5px;color:var(--color-text-muted);margin-bottom:10px">${esc(p.subtopic || cat.label)}</div>
                      <p style="margin:0;font-size:13.5px;color:var(--color-text-muted);line-height:1.55">
                        ${esc(String(p.body || '').slice(0, 130))}…
                      </p>
                    </div>
                    <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid var(--color-border)">
                      <span style="font-size:12px;color:var(--color-text-muted)">
                        ${p.wordCount} words · ~${estMin} min · ${p.questions?.length || 4} Qs
                      </span>
                      <button type="button" class="btn btn-primary btn-sm" data-open-passage="${esc(p.id)}">Read Passage &rarr;</button>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        </div>
      `;

      bindTabs(mount);
      mount.querySelector('#reading-interest-select')?.addEventListener('change', (e) => {
        readingState.filterInterest = e.target.value || '';
        readingState.feedMode = 'default';
        renderFeed(mount);
      });
      mount.querySelector('#reading-refresh-feed-btn')?.addEventListener('click', () => {
        readingState.feedMode = 'default';
        renderFeed(mount, true);
      });
      mount.querySelector('#reading-reset-filters-btn')?.addEventListener('click', () => {
        readingState.filterInterest = '';
        readingState.feedMode = 'default';
        renderFeed(mount, true);
      });
      mount.querySelector('#reading-edit-interests-btn')?.addEventListener('click', () => {
        if (typeof window.openEditInterestsModal === 'function') {
          window.openEditInterestsModal(() => renderFeed(mount, true));
        }
      });
      mount.querySelectorAll('[data-open-passage]').forEach((btn) => {
        btn.onclick = () => openPassage(mount, btn.dataset.openPassage);
      });
    } catch (err) {
      if (!_isCurrent(gen, mount)) return;
      mount.innerHTML = `<div class="reading-shell da-reading">${renderTabs(mount)}<div class="card da-reading-state" role="alert"><p class="da-reading-state__title">Could not load passages</p><p>${esc(err.message)}</p><button type="button" class="btn btn-primary btn-sm" id="reading-retry-feed-btn">Try again</button></div></div>`;
      bindTabs(mount);
      mount.querySelector('#reading-retry-feed-btn')?.addEventListener('click', () => renderFeed(mount));
    }
  }

  async function openPassage(mount, passageId) {
    const gen = _nextGen(mount);
    stopTimer();
    mount.innerHTML = `<div class="reading-shell da-reading">${renderTabs(mount)}<div class="card da-reading-loading" role="status" aria-live="polite"><p>Opening passage…</p><div class="da-reading-skeleton" aria-hidden="true"></div></div></div>`;
    bindTabs(mount);
    try {
      const [{ passage }, startRes] = await Promise.all([
        Api.readingPassage(passageId),
        Api.readingStart(passageId),
      ]);
      if (!_isCurrent(gen, mount)) return;
      readingState.activePassage = passage;
      readingState.attemptId = startRes.attemptId;
      readingState.startedAtMs = Date.now();
      readingState.elapsedSeconds = 0;
      readingState.qIndex = 0;
      readingState.answers = {};
      readingState.lookedUpWords = new Set();
      readingState.forgedWords = new Set();
      readingState.wordLookup = null;
      readingState.lastInterestKey = (passage.interestKeys && passage.interestKeys[0]) || '';
      readingState.tab = 'reader';
      renderReader(mount);
    } catch (err) {
      if (!_isCurrent(gen, mount)) return;
      toast(err.message || 'Could not load passage.', 'coral');
      renderFeed(mount);
    }
  }

  function tokenizePassageToButtons(body, glossary) {
    const glossarySet = new Set((glossary || []).map((g) => String(g.word || '').toLowerCase()));
    const paragraphs = String(body || '').split(/\n+/).filter(Boolean);
    return paragraphs.map((para) => {
      const tokens = para.split(/(\s+)/);
      const htmlTokens = tokens.map((tok) => {
        if (/^\s+$/.test(tok)) return tok;
        const clean = tok.toLowerCase().replace(/^[^a-z'-]+|[^a-z'-]+$/gi, '');
        if (!clean || !glossarySet.has(clean)) return esc(tok);
        return `<button type="button" class="reading-word-btn is-glossary" data-word="${esc(clean)}" aria-label="Look up glossary word ${esc(clean)}">${esc(tok)}</button>`;
      }).join('');
      return `<p style="margin:0 0 18px">${htmlTokens}</p>`;
    }).join('');
  }

  function renderQuestionPanelHtml(p, questions) {
    const curQ = questions[readingState.qIndex] || questions[0];
    const selectedAns = readingState.answers[readingState.qIndex];
    const answeredCount = Object.keys(readingState.answers).length;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span class="reading-pill interest">${esc(SKILL_NAMES[curQ?.type] || curQ?.type || 'Question')}</span>
        <span style="font-size:12.5px;color:var(--color-text-muted)">${answeredCount}/${questions.length} answered</span>
      </div>

      <div class="reading-q-dots">
        ${questions.map((_, i) => `
          <button type="button" class="reading-q-dot ${i === readingState.qIndex ? 'current' : ''} ${readingState.answers[i] !== undefined ? 'answered' : ''}" data-q-jump="${i}" aria-label="Question ${i + 1}">
            ${i + 1}
          </button>
        `).join('')}
      </div>

      ${curQ ? `
        <div style="font-size:12px;font-weight:700;color:var(--color-text-muted);margin-bottom:6px">
          Question ${readingState.qIndex + 1} of ${questions.length}
        </div>
        <p style="margin:0 0 14px;font-size:16px;font-weight:700;line-height:1.5">${esc(curQ.prompt)}</p>
        <div role="radiogroup" aria-label="Answer options">
          ${(curQ.options || []).map((opt, idx) => `
            <button type="button" class="reading-option-btn ${selectedAns === idx ? 'selected' : ''}" data-select-opt="${idx}">
              <span style="font-weight:800;min-width:20px">${LETTERS[idx]}.</span>
              <span>${esc(opt)}</span>
            </button>
          `).join('')}
        </div>
      ` : ''}

      <div style="display:flex;justify-content:space-between;gap:8px;margin-top:16px">
        <button type="button" class="btn btn-ghost btn-sm" id="reading-prev-q" ${readingState.qIndex === 0 ? 'disabled' : ''}>&larr; Prev</button>
        ${readingState.qIndex < questions.length - 1
          ? `<button type="button" class="btn btn-primary btn-sm" id="reading-next-q">Next &rarr;</button>`
          : `<button type="button" class="btn btn-primary btn-sm" id="reading-submit-btn">Submit Answers</button>`
        }
      </div>
      ${readingState.qIndex < questions.length - 1 && answeredCount === questions.length ? `
        <button type="button" class="btn btn-primary" style="width:100%;margin-top:10px" id="reading-submit-btn-early">Submit All ${questions.length} Answers</button>
      ` : ''}
    `;
  }

  function renderReader(mount) {
    const p = readingState.activePassage;
    if (!p) return renderFeed(mount);
    const gen = _nextGen(mount);
    void gen;
    stopTimer();

    const questions = p.questions || [];

    mount.innerHTML = `
      <div class="reading-shell da-reading">
        <div class="reading-toolbar">
          <div class="reading-toolbar-row reading-toolbar-row--top">
            <button type="button" class="btn btn-ghost btn-sm reading-back-btn" id="reading-back-feed-btn">&larr; Feed</button>
            <div class="reading-toolbar-meta">
              <span class="reading-pill tier">T${p.tier} (${esc(p.cefr)})</span>
              <span class="reading-pill interest reading-timer-pill" id="reading-timer-display">${formatDuration(readingState.elapsedSeconds)}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-sm reading-report-btn" id="reading-flag-btn" title="Report issue with this passage" aria-label="Report issue with this passage">Report</button>
          </div>

          <div class="reading-toolbar-row reading-toolbar-row--tools">
            <div class="ui-seg-group reading-font-group" role="group" aria-label="Text size">
              <button type="button" id="reading-font-dec" aria-label="Decrease font size">A&minus;</button>
              <button type="button" id="reading-font-inc" aria-label="Increase font size">A+</button>
            </div>
            <div class="reading-audio-control" title="Listen to passage and adjust narration speed">
              <button type="button" class="reading-listen-btn" id="reading-listen-btn">${lucide('volume-2', 16)} <span>Listen</span></button>
              <span class="reading-audio-divider" aria-hidden="true"></span>
              <select id="reading-tts-rate" class="reading-speed-select" aria-label="Narration reading speed">
                <option value="0.8" ${readingState.ttsRate === 0.8 ? 'selected' : ''}>0.8x</option>
                <option value="1" ${readingState.ttsRate === 1 ? 'selected' : ''}>1.0x</option>
                <option value="1.2" ${readingState.ttsRate === 1.2 ? 'selected' : ''}>1.2x</option>
              </select>
            </div>
          </div>
        </div>

        <div class="reading-reader-stage">
          <section class="reading-paper" aria-label="Reading Passage">
            <h2 class="reading-paper-title">${esc(p.title)}</h2>
            <div class="reading-paper-meta">
              <span>${esc(p.subtopic || '')}</span>
              <span>•</span>
              <span>${p.wordCount} words</span>
              <span>•</span>
              <span>Tap underlined words for meaning &amp; audio</span>
            </div>
            <div class="reading-prose" style="--reading-font-size:${readingState.fontSize}px">
              ${tokenizePassageToButtons(p.body, p.glossary)}
            </div>
          </section>

          <section class="reading-question-panel" id="reading-question-panel" aria-label="Comprehension Questions">
            ${renderQuestionPanelHtml(p, questions)}
          </section>
        </div>
      </div>
    `;

    bindTabs(mount);
    bindReaderEvents(mount, p, questions);
    bindQuestionPanelEvents(mount, p, questions);

    readingState.timerId = setInterval(() => {
      const el = document.getElementById('reading-timer-display');
      if (!el) {
        closeActivePassage();
        return;
      }
      readingState.elapsedSeconds = Math.max(0, Math.floor((Date.now() - readingState.startedAtMs) / 1000));
      el.textContent = formatDuration(readingState.elapsedSeconds);
    }, 1000);
  }

  function updateQuestionPanel(mount, p, questions) {
    const panel = mount.querySelector('#reading-question-panel');
    if (!panel) return;
    panel.innerHTML = renderQuestionPanelHtml(p, questions);
    bindQuestionPanelEvents(mount, p, questions);
  }

  function renderWordModalHtml(lookup) {
    return `
      <div class="reading-word-modal" role="dialog" aria-modal="true" aria-labelledby="reading-word-modal-title">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
          <div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px">
              <strong id="reading-word-modal-title" style="font-size:22px;text-transform:capitalize">${esc(lookup.word)}</strong>
              ${lookup.phonetic ? `<span style="font-family:var(--font-mono,monospace);font-size:13.5px;color:#38BDF8">${esc(lookup.phonetic)}</span>` : ''}
              ${lookup.partOfSpeech ? `<span class="reading-pill interest" style="font-size:11px">${esc(lookup.partOfSpeech)}</span>` : ''}
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="reading-close-popover" aria-label="Close definition modal" style="font-size:18px;line-height:1">&times;</button>
        </div>
        <p style="margin:6px 0 10px;font-size:15px;line-height:1.55">${esc(lookup.meaning)}</p>
        ${lookup.exampleSentence ? `
          <div style="padding:10px 12px;border-radius:10px;background:rgba(14,165,233,0.08);border-left:3px solid #0EA5E9;font-size:13px;color:var(--color-text-muted);font-style:italic;margin-bottom:14px">
            "${esc(lookup.exampleSentence)}"
          </div>
        ` : ''}
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;justify-content:flex-end">
          <button type="button" class="btn btn-ghost btn-sm" id="reading-speak-word-btn">${lucide('volume-2', 16)} Pronounce</button>
        </div>
      </div>
    `;
  }

  function openWordLookupModal(lookup) {
    closeWordModal();
    readingState.wordLookup = lookup;
    const backdrop = document.createElement('div');
    backdrop.id = 'reading-word-modal-backdrop';
    backdrop.className = 'reading-word-modal-backdrop';
    backdrop.innerHTML = renderWordModalHtml(lookup);
    document.body.appendChild(backdrop);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeWordModal();
    });

    readingState._escHandler = (e) => {
      if (e.key === 'Escape') closeWordModal();
    };
    document.addEventListener('keydown', readingState._escHandler);

    bindModalEvents(backdrop, lookup);
    backdrop.querySelector('#reading-close-popover')?.focus();
  }

  function bindModalEvents(backdrop, lookup) {
    backdrop.querySelector('#reading-close-popover')?.addEventListener('click', closeWordModal);
    backdrop.querySelector('#reading-speak-word-btn')?.addEventListener('click', () => {
      if (typeof SpeechOutput !== 'undefined') SpeechOutput.speak(lookup.word, { rate: 0.9 });
    });
  }

  function bindReaderEvents(mount, p, questions) {
    mount.querySelector('#reading-back-feed-btn')?.addEventListener('click', () => {
      closeActivePassage();
      readingState.tab = 'feed';
      renderFeed(mount);
    });
    mount.querySelector('#reading-font-dec')?.addEventListener('click', () => {
      readingState.fontSize = Math.max(14, readingState.fontSize - 2);
      const prose = mount.querySelector('.reading-prose');
      if (prose) prose.style.setProperty('--reading-font-size', `${readingState.fontSize}px`);
    });
    mount.querySelector('#reading-font-inc')?.addEventListener('click', () => {
      readingState.fontSize = Math.min(24, readingState.fontSize + 2);
      const prose = mount.querySelector('.reading-prose');
      if (prose) prose.style.setProperty('--reading-font-size', `${readingState.fontSize}px`);
    });
    mount.querySelector('#reading-tts-rate')?.addEventListener('change', (e) => {
      readingState.ttsRate = Number(e.target.value) || 1.0;
    });
    mount.querySelector('#reading-listen-btn')?.addEventListener('click', (e) => {
      if (typeof SpeechOutput === 'undefined' || !SpeechOutput.supported) {
        toast('Text-to-speech is not supported in this browser.', 'coral');
        return;
      }
      if (SpeechOutput.speaking) {
        SpeechOutput.stop();
        e.target.textContent = '🔊 Listen';
      } else {
        e.target.textContent = '⏹ Stop';
        SpeechOutput.speak(p.body, {
          rate: readingState.ttsRate,
          onEnd: () => {
            const btn = document.getElementById('reading-listen-btn');
            if (btn) btn.textContent = '🔊 Listen';
          },
        });
      }
    });
    mount.querySelector('#reading-flag-btn')?.addEventListener('click', async () => {
      const reason = window.prompt('Why are you reporting this passage? (e.g., typo, unclear question, factual error)');
      if (reason === null) return;
      try {
        await Api.readingFlag(p.id, reason || 'Reported by student');
        toast('Thank you — this passage has been flagged for teacher review.', 'sage');
      } catch (err) {
        toast(err.message || 'Could not flag passage.', 'coral');
      }
    });

    mount.querySelectorAll('[data-word]').forEach((wBtn) => {
      wBtn.onclick = async () => {
        const word = wBtn.dataset.word;
        const gen = _viewGen;
        readingState.lookedUpWords.add(word);
        try {
          const data = await Api.readingWordLookup(word, p.id, readingState.attemptId);
          if (!_isCurrent(gen, mount)) return;
          openWordLookupModal(data);
        } catch (err) {
          toast('Could not look up word.', 'coral');
        }
      };
    });
  }

  function bindQuestionPanelEvents(mount, p, questions) {
    mount.querySelectorAll('[data-q-jump]').forEach((btn) => {
      btn.onclick = () => {
        readingState.qIndex = Number(btn.dataset.qJump) || 0;
        updateQuestionPanel(mount, p, questions);
      };
    });
    mount.querySelectorAll('[data-select-opt]').forEach((btn) => {
      btn.onclick = () => {
        readingState.answers[readingState.qIndex] = Number(btn.dataset.selectOpt);
        updateQuestionPanel(mount, p, questions);
      };
    });
    mount.querySelector('#reading-prev-q')?.addEventListener('click', () => {
      if (readingState.qIndex > 0) {
        readingState.qIndex -= 1;
        updateQuestionPanel(mount, p, questions);
      }
    });
    mount.querySelector('#reading-next-q')?.addEventListener('click', () => {
      if (readingState.qIndex < questions.length - 1) {
        readingState.qIndex += 1;
        updateQuestionPanel(mount, p, questions);
      }
    });

    const doSubmit = async () => {
      if (readingState._submitting) return;
      const answeredCount = Object.keys(readingState.answers).length;
      if (answeredCount < questions.length) {
        const ok = window.confirm(`You have answered ${answeredCount} of ${questions.length} questions. Submit anyway?`);
        if (!ok) return;
      }
      const gen = _viewGen;
      readingState._submitting = true;
      const submitBtns = [mount.querySelector('#reading-submit-btn'), mount.querySelector('#reading-submit-btn-early')].filter(Boolean);
      submitBtns.forEach((b) => { b.disabled = true; b.dataset.prevText = b.textContent; b.textContent = 'Submitting…'; });
      try {
        const answersArr = Object.entries(readingState.answers).map(([qi, si]) => ({
          questionIndex: Number(qi),
          selectedIndex: Number(si),
        }));
        const elapsed = Math.max(5, Math.floor((Date.now() - readingState.startedAtMs) / 1000));
        const res = await Api.readingSubmit(p.id, {
          attemptId: readingState.attemptId,
          answers: answersArr,
          readingTimeSeconds: elapsed,
          lookedUpWords: Array.from(readingState.lookedUpWords),
        });
        stopTimer();
        if (!_isCurrent(gen, mount)) return;
        if (S.user) {
          S.user.xp = res.totalUserXp;
          S.user.streak = res.streak;
        }
        readingState.lastResult = res;
        readingState.activePassage = null;
        readingState.attemptId = null;
        readingState.startedAtMs = 0;
        readingState.elapsedSeconds = 0;
        readingState.feedbackThumb = null;
        readingState.tab = 'results';
        renderResults(mount);
      } catch (err) {
        if (_isCurrent(gen, mount)) toast(err.message || 'Submission failed.', 'coral');
      } finally {
        readingState._submitting = false;
        submitBtns.forEach((b) => { if (b.isConnected) { b.disabled = false; if (b.dataset.prevText) b.textContent = b.dataset.prevText; } });
      }
    };

    mount.querySelector('#reading-submit-btn')?.addEventListener('click', doSubmit);
    mount.querySelector('#reading-submit-btn-early')?.addEventListener('click', doSubmit);
  }

  function renderResults(mount) {
    const r = readingState.lastResult;
    if (!r) return renderFeed(mount);
    const gen = _nextGen(mount); void gen;
    stopTimer();

    const mascotMood = r.score >= 75 ? 'happy' : 'thinking';
    const mascotHtml = typeof DragonMascot !== 'undefined' && typeof DragonMascot.render === 'function'
      ? DragonMascot.render({ mood: mascotMood, size: 'sm', xp: r.totalUserXp })
      : '';

    mount.innerHTML = `
      <div class="reading-shell da-reading">
        ${renderTabs(mount)}

        <div class="reading-hero">
          <div style="display:flex;align-items:center;gap:14px">
            ${mascotHtml ? `<div style="flex-shrink:0">${mascotHtml}</div>` : ''}
            <div>
              <span class="reading-pill tier">Tier ${r.tier} (${esc(r.cefr)})</span>
              <h2 style="margin:6px 0 4px;font-size:22px;font-weight:800">${esc(r.passageTitle)}</h2>
              <p style="margin:0;color:var(--color-text-muted);font-size:13.5px">
                ${r.score >= 80 ? 'Magnificent comprehension! Your Dragon Scholar shines.' : r.score >= 50 ? 'Solid progress! Review any missed explanations below.' : 'Tough passage — check the explanations below and try another.'}
              </p>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:12.5px;color:var(--color-text-muted)">Rate passage:</span>
            <button type="button" class="btn btn-sm ${readingState.feedbackThumb === 'up' ? 'btn-primary' : 'btn-ghost'}" data-thumb="up">👍 Helpful</button>
            <button type="button" class="btn btn-sm ${readingState.feedbackThumb === 'down' ? 'btn-primary' : 'btn-ghost'}" data-thumb="down">👎 Needs Work</button>
          </div>
        </div>

        <div class="reading-stat-grid">
          <div class="reading-stat-box">
            <div style="font-size:12px;color:var(--color-text-muted)">Comprehension Score</div>
            <div style="font-size:26px;font-weight:800;margin-top:4px">${r.score}%</div>
            <div style="font-size:12px;color:var(--color-text-muted)">${r.correctCount}/${r.totalQuestions} correct</div>
          </div>
          <div class="reading-stat-box">
            <div style="font-size:12px;color:var(--color-text-muted)">Reading Speed</div>
            <div style="font-size:26px;font-weight:800;margin-top:4px">${r.wpm} WPM</div>
            <div style="font-size:12px;color:var(--color-text-muted)">
              ${r.wpmDelta !== null ? `${r.wpmDelta >= 0 ? '+' : ''}${r.wpmDelta} vs your average` : `Time: ${formatDuration(r.readingTimeSeconds)}`}
            </div>
          </div>
          <div class="reading-stat-box">
            <div style="font-size:12px;color:var(--color-text-muted)">XP Earned</div>
            <div style="font-size:26px;font-weight:800;color:#FBBF24;margin-top:4px">+${r.xpBreakdown?.totalXp || 0} XP</div>
            <div style="font-size:12px;color:var(--color-text-muted)">
              Base ${r.xpBreakdown?.baseXp || 20} + Score ${r.xpBreakdown?.scoreBonus || 0} + Speed ${r.xpBreakdown?.speedBonus || 0}
            </div>
          </div>
          <div class="reading-stat-box">
            <div style="font-size:12px;color:var(--color-text-muted)">Daily Streak</div>
            <div style="font-size:26px;font-weight:800;color:#34D399;margin-top:4px">${r.streak} day${r.streak === 1 ? '' : 's'}</div>
            <div style="font-size:12px;color:var(--color-text-muted)">Total XP: ${r.totalUserXp}</div>
          </div>
        </div>

        ${r.badgesUnlocked && r.badgesUnlocked.length > 0 ? `
          <div class="card" style="margin-bottom:16px;border-color:#F59E0B">
            <strong>🏅 New Badge${r.badgesUnlocked.length > 1 ? 's' : ''} Unlocked!</strong>
            ${r.badgesUnlocked.map((b) => `<div style="font-size:13.5px;margin-top:4px"><strong>${esc(b.name)}</strong> (+${b.bonusXp} XP) — ${esc(b.description)}</div>`).join('')}
          </div>
        ` : ''}

        <div class="card" style="margin-bottom:16px">
          <h3 style="margin:0 0 12px;font-size:16px">Per-Skill Breakdown</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
            ${(r.skillBreakdown || []).map((s) => `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:13px">
                  <strong>${esc(s.label)}</strong>
                  <span>${s.correct}/${s.total} (${s.accuracy}%)</span>
                </div>
                <div class="reading-skill-bar-bg">
                  <div class="reading-skill-bar-fill" style="width:${s.accuracy}%"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card" style="margin-bottom:18px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
          <span style="font-size:13.5px;font-weight:700">Where to next?</span>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button type="button" class="btn btn-primary btn-sm" data-next-mode="more_like_this">More Like This</button>
            <button type="button" class="btn btn-ghost btn-sm" data-next-mode="different_topic">Different Topic</button>
            <button type="button" class="btn btn-ghost btn-sm" data-next-mode="harder">Try Harder</button>
            <button type="button" class="btn btn-ghost btn-sm" data-next-mode="easier">Try Easier</button>
          </div>
        </div>

        <h3 style="margin:0 0 12px;font-size:17px">Answer Review &amp; Explanations</h3>
        ${(r.questions || []).map((q, idx) => `
          <div class="reading-review-item ${q.isCorrect ? 'correct' : 'wrong'}">
            <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px">
              <strong>Q${idx + 1}. ${esc(q.prompt)}</strong>
              <span class="reading-pill ${q.isCorrect ? 'interest' : 'explore'}">${q.isCorrect ? 'Correct' : 'Missed'} · ${esc(q.skillLabel)}</span>
            </div>
            <div style="font-size:13px;margin-bottom:4px">
              Your answer: <strong>${q.selectedIndex !== null && q.selectedIndex !== undefined ? `${LETTERS[q.selectedIndex]}. ${esc(q.options[q.selectedIndex])}` : 'No answer'}</strong>
            </div>
            ${!q.isCorrect ? `
              <div style="font-size:13px;color:#34D399;margin-bottom:4px">
                Correct answer: <strong>${LETTERS[q.correctIndex]}. ${esc(q.options[q.correctIndex])}</strong>
              </div>
            ` : ''}
            <div style="font-size:13px;color:var(--color-text-muted)">${esc(q.explanation)}</div>
          </div>
        `).join('')}
      </div>
    `;

    bindTabs(mount);
    mount.querySelectorAll('[data-thumb]').forEach((btn) => {
      btn.onclick = async () => {
        try {
          const thumb = btn.dataset.thumb;
          await Api.readingFeedback(r.attemptId, thumb);
          readingState.feedbackThumb = thumb;
          toast('Feedback recorded!', 'sage');
          renderResults(mount);
        } catch (err) {
          toast(err.message || 'Could not save feedback.', 'coral');
        }
      };
    });
    mount.querySelectorAll('[data-next-mode]').forEach((btn) => {
      btn.onclick = () => {
        readingState.filterInterest = '';
        readingState.feedMode = btn.dataset.nextMode;
        readingState.tab = 'feed';
        renderFeed(mount);
      };
    });
  }

  async function renderProgress(mount) {
    const gen = _nextGen(mount);
    mount.innerHTML = `<div class="reading-shell da-reading">${renderTabs(mount)}<div class="card da-reading-loading" role="status" aria-live="polite"><p style="color:var(--color-text-muted)">Loading reading analytics…</p><div class="da-reading-skeleton" aria-hidden="true"></div></div></div>`;
    bindTabs(mount);

    try {
      const [prog, hist] = await Promise.all([Api.readingProgress(), Api.readingHistory(20)]);
      if (!_isCurrent(gen, mount)) return;
      const taxMap = Object.fromEntries((prog.taxonomy || []).map((t) => [t.key, t]));

      mount.innerHTML = `
        <div class="reading-shell da-reading">
          ${renderTabs(mount)}
          <div class="reading-stat-grid">
            <div class="reading-stat-box">
              <div style="font-size:12px;color:var(--color-text-muted)">Passages Completed</div>
              <div style="font-size:26px;font-weight:800;margin-top:4px">${prog.totalCompleted}</div>
            </div>
            <div class="reading-stat-box">
              <div style="font-size:12px;color:var(--color-text-muted)">Current Adaptive Tier</div>
              <div style="font-size:26px;font-weight:800;margin-top:4px">Tier ${prog.currentTier} (${esc(prog.cefr)})</div>
            </div>
            <div class="reading-stat-box">
              <div style="font-size:12px;color:var(--color-text-muted)">Average Accuracy</div>
              <div style="font-size:26px;font-weight:800;margin-top:4px">${prog.avgScore}%</div>
            </div>
            <div class="reading-stat-box">
              <div style="font-size:12px;color:var(--color-text-muted)">Average Speed</div>
              <div style="font-size:26px;font-weight:800;margin-top:4px">${prog.avgWpm} WPM</div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;margin-bottom:18px">
            <div class="card">
              <h3 style="margin:0 0 12px;font-size:16px">Performance by Question Type</h3>
              ${(prog.byQuestionType || []).length === 0 ? '<p style="color:var(--color-text-muted)">Complete a passage to unlock skill analytics.</p>' : (prog.byQuestionType || []).map((s) => `
                <div style="margin-bottom:10px">
                  <div style="display:flex;justify-content:space-between;font-size:13px">
                    <span>${esc(s.label)}</span>
                    <strong>${s.accuracy}% (${s.correct}/${s.total})</strong>
                  </div>
                  <div class="reading-skill-bar-bg"><div class="reading-skill-bar-fill" style="width:${s.accuracy}%"></div></div>
                </div>
              `).join('')}
            </div>

            <div class="card">
              <h3 style="margin:0 0 12px;font-size:16px">Performance by Interest Realm</h3>
              ${(prog.byInterest || []).length === 0 ? '<p style="color:var(--color-text-muted)">Complete passages to track realm mastery.</p>' : (prog.byInterest || []).map((it) => {
                const cat = taxMap[it.interestKey] || { label: it.interestKey, icon: '📘' };
                return `
                  <div style="margin-bottom:10px">
                    <div style="display:flex;justify-content:space-between;font-size:13px">
                      <span>${esc(cat.icon)} ${esc(cat.label)} (${it.count})</span>
                      <strong>${it.avgScore}%</strong>
                    </div>
                    <div class="reading-skill-bar-bg"><div class="reading-skill-bar-fill" style="width:${it.avgScore}%"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card">
            <h3 style="margin:0 0 12px;font-size:16px">Recent Reading History</h3>
            ${(hist.items || []).length === 0 ? '<p style="color:var(--color-text-muted)">No completed passages yet.</p>' : `
              <div style="overflow-x:auto">
                <table style="width:100%;border-collapse:collapse;font-size:13.5px">
                  <thead>
                    <tr style="text-align:left;border-bottom:1px solid var(--color-border);color:var(--color-text-muted)">
                      <th style="padding:8px 6px">Passage</th>
                      <th style="padding:8px 6px">Tier</th>
                      <th style="padding:8px 6px">Score</th>
                      <th style="padding:8px 6px">Speed</th>
                      <th style="padding:8px 6px">XP</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${(hist.items || []).map((a) => `
                      <tr style="border-bottom:1px solid var(--color-border)">
                        <td style="padding:9px 6px;font-weight:600">${esc(a.title)}</td>
                        <td style="padding:9px 6px">T${a.tier} (${esc(a.cefr)})</td>
                        <td style="padding:9px 6px">${a.score}% (${a.correctCount}/${a.totalQuestions})</td>
                        <td style="padding:9px 6px">${a.wpm} WPM</td>
                        <td style="padding:9px 6px">+${a.xpAwarded}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        </div>
      `;
      bindTabs(mount);
    } catch (err) {
      if (!_isCurrent(gen, mount)) return;
      mount.innerHTML = `<div class="reading-shell da-reading">${renderTabs(mount)}<div class="card da-reading-state" role="alert"><p class="da-reading-state__title">Could not load progress</p><p>${esc(err.message)}</p><button type="button" class="btn btn-primary btn-sm" id="reading-retry-progress-btn">Try again</button></div></div>`;
      bindTabs(mount);
      mount.querySelector('#reading-retry-progress-btn')?.addEventListener('click', () => renderProgress(mount));
    }
  }

  function renderCurrentState(mount) {
    if (readingState.tab === 'reader' && readingState.activePassage) return renderReader(mount);
    if (readingState.tab === 'results' && readingState.lastResult) return renderResults(mount);
    if (readingState.tab === 'progress') return renderProgress(mount);
    return renderFeed(mount);
  }

  VIEW_RENDERERS['reading'] = async (mount) => {
    _nextGen(mount);
    renderCurrentState(mount);
  };
})();
