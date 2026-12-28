window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};
var VIEW_RENDERERS = window.VIEW_RENDERERS;

/* ---------------------------- DASHBOARD ---------------------------- */
VIEW_RENDERERS['dashboard'] = async (mount) => {
  const [progress, attempts, notifs, dailyRes, weakDailyRes, myExamsRes] = await Promise.all([
    Api.myProgress(),
    Api.myReadAloudAttempts(),
    Api.notifications(),
    Api.getDailyWord().catch(() => null),
    Api.getWeakWordsDaily().catch(() => null),
    Api.myExams().catch(() => ({ exams: [] })),
  ]);

  const recent = attempts.slice(0, 4);
  const dailyWord = dailyRes?.dailyWord || null;
  const weakLearntToday = Number(weakDailyRes?.wordsLearntToday) || 0;
  const weakDailyGoal = Number(weakDailyRes?.dailyGoal) || 5;
  const weakRemaining = Math.max(0, weakDailyGoal - weakLearntToday);
  const myExams = myExamsRes?.exams || [];
  const exLive = myExams.filter((e) => e.status === 'live' && e.attempt?.status !== 'submitted').length;
  const exUpcoming = myExams.filter((e) => e.status === 'scheduled').length;
  const exCompleted = myExams.filter((e) => e.status === 'closed' || e.attempt?.status === 'submitted').length;

  // Real-time automatic check: hours >= 12 is Afternoon/Evening -> automatically show Afternoon Challenge quiz
  const currentHour = new Date().getHours();
  const isAfternoon = currentHour >= 12;
  let activeNotifTab = isAfternoon ? 'quiz' : 'word';

  mount.innerHTML = `
    <div class="grid grid-4" style="margin-bottom:20px">
      <div class="card"><div class="eyebrow">Level</div><h2 style="font-size:24px" class="stat-tile-level">${progress.level}</h2></div>
      <div class="card"><div class="eyebrow">Total XP</div><h2 style="font-size:24px" id="dash-total-xp" class="stat-tile-xp">${progress.xp}</h2></div>
      <div class="card"><div class="eyebrow">Streak</div><h2 style="font-size:24px" class="stat-tile-streak">${progress.streak} days</h2></div>
      <div class="card"><div class="eyebrow">Badges</div><h2 style="font-size:24px" class="stat-tile-badges">${progress.badges.filter(b=>b.unlocked).length}/${progress.badges.length}</h2></div>
    </div>

    <!-- Weak Words Lab Callout -->
    <div class="card row gap-md" style="margin-bottom:20px;align-items:center;background:linear-gradient(135deg, rgba(99,102,241,0.08), rgba(168,85,247,0.08));border:1px solid rgba(129,140,248,0.25);border-radius:14px;padding:16px 20px">
      <div style="font-size:28px;line-height:1">🎯</div>
      <div class="col" style="flex:1">
        <div style="font-weight:700;font-size:15px;color:var(--color-text)">
          Weak Words Lab
          ${weakRemaining > 0 ? `<span class="pill voice" style="font-size:11px;margin-left:6px">${weakLearntToday}/${weakDailyGoal} learnt today</span>` : `<span class="pill sprout" style="font-size:11px;margin-left:6px">Daily 5 Complete</span>`}
        </div>
        <div style="font-size:13px;color:var(--cream-dim);margin-top:2px">
          ${weakRemaining > 0 ? `Practice today's 5 scraped words (${weakRemaining} remaining) — pronounce each word with its meaning.` : 'Great job! You completed all 5 daily words today.'}
        </div>
      </div>
      <button class="btn btn-primary btn-sm" data-nav="weakwords" style="white-space:nowrap">
        Practice Daily 5 Words ${ICONS.arrowRight}
      </button>
    </div>

    <!-- Exam Hall Dashboard Widget -->
    <div class="card row gap-md" style="margin-bottom:20px;align-items:center;border:1px solid ${exLive > 0 ? 'var(--color-success)' : 'var(--color-border)'};border-radius:14px;padding:16px 20px;flex-wrap:wrap">
      <div style="font-size:28px;line-height:1">🛡️</div>
      <div class="col" style="flex:1;min-width:220px">
        <div class="row gap-xs" style="font-weight:700;font-size:15px;color:var(--color-text);flex-wrap:wrap">
          <span>Exam Hall</span>
          ${exLive > 0 ? `<span class="pill sprout">${exLive} Live Now</span>` : ''}
          ${exUpcoming > 0 ? `<span class="pill amber">${exUpcoming} Upcoming</span>` : ''}
          <span class="pill">${exCompleted} Completed</span>
        </div>
        <div style="font-size:13px;color:var(--cream-dim);margin-top:2px">
          ${exLive > 0 ? 'A scheduled MCQ exam is live right now! Enter Exam Hall to begin.' : exUpcoming > 0 ? 'You have scheduled assessments waiting in the Exam Hall lobby.' : 'Check upcoming scheduled exams and past graded reviews.'}
        </div>
      </div>
      <button class="btn ${exLive > 0 ? 'btn-primary' : 'btn-secondary'} btn-sm" data-nav="exams" style="white-space:nowrap">
        Open Exam Hall ${ICONS.arrowRight}
      </button>
    </div>
    <div class="grid grid-2">
      <div class="card">
        <div class="section-title">${ICONS.mic} Recent Read Aloud attempts</div>
        ${recent.length ? recent.map(a=>`
          <div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)">
            <div class="col" style="flex:1">
              <div style="font-weight:700;font-size:15px">${esc(a.passage?.title||'Passage')}</div>
              <div style="font-size:13px;color:var(--cream-faint);margin-top:2px">${timeAgo(a.createdAt)}</div>
            </div>
            <div class="pill" style="color:${scoreColor(a.accuracy)};border-color:transparent">${a.accuracy}% accuracy</div>
          </div>`).join('') : `<div class="empty-state">No attempts yet — head to Read Aloud to get started.</div>`}
        <button class="btn btn-primary btn-sm" style="margin-top:14px" data-nav="read-aloud">Practice now ${ICONS.arrowRight}</button>
      </div>

      <div class="card col gap-sm" style="position:relative">
        <div class="row gap-xs" style="margin-bottom:8px;border-bottom:1px solid var(--line);padding-bottom:10px;flex-wrap:wrap">
          <button class="pill" style="cursor:pointer" id="tab-btn-word">&#x1F4A1; Morning Word</button>
          <button class="pill" style="cursor:pointer" id="tab-btn-quiz">&#x26A1; Afternoon Challenge ${isAfternoon ? '<span class="badge-dot" style="background:var(--amber);margin-left:4px"></span>' : ''}</button>
          <button class="pill" style="cursor:pointer" id="tab-btn-activity">${ICONS.message} Activity</button>
        </div>

        <div id="notif-tab-content"></div>
      </div>
    </div>
    <div class="card" style="margin-top:18px">
      <div class="section-title">${ICONS.trophy} Badges</div>
      <div class="grid grid-4">
        ${progress.badges.map(b=>`
          <div class="badge-card ${b.unlocked?'':'locked'}">
            <div class="badge-ic">${ICONS.trophy}</div>
            <div style="font-weight:700;font-size:14.5px">${esc(b.name)}</div>
            <div style="font-size:13px;color:var(--cream-faint);margin-top:4px">${esc(b.description)}</div>
          </div>`).join('')}
      </div>
    </div>
  `;

  mount.querySelectorAll('[data-nav]').forEach(b=> b.onclick = ()=> setView(b.dataset.nav));

  const contentDiv = $('#notif-tab-content');
  const btnWord = $('#tab-btn-word');
  const btnQuiz = $('#tab-btn-quiz');
  const btnActivity = $('#tab-btn-activity');

  function renderNotifTab() {
    [btnWord, btnQuiz, btnActivity].forEach(b => {
      b.style.borderColor = 'var(--color-border)';
      b.style.background = 'var(--color-surface-2)';
      b.style.color = 'var(--color-text-muted)';
      b.style.fontWeight = '600';
    });

    const activeBtn = activeNotifTab === 'word' ? btnWord : activeNotifTab === 'quiz' ? btnQuiz : btnActivity;
    activeBtn.style.borderColor = 'var(--color-streak)';
    activeBtn.style.background = 'var(--color-streak)';
    activeBtn.style.color = 'var(--color-on-bright)';
    activeBtn.style.fontWeight = '800';

    if (activeNotifTab === 'word') {
      if (!dailyWord) {
        contentDiv.innerHTML = `<div class="empty-state" style="color:var(--color-text)">No daily word available today.</div>`;
        return;
      }
      contentDiv.innerHTML = `
        <div class="col gap-xs" style="color:var(--color-text)">
          <div class="row gap-sm" style="align-items:center">
            <h3 style="font-size:22px;font-weight:700;color:var(--color-text)">${esc(dailyWord.word)}</h3>
            <span class="pill voice" style="font-size:12px;color:var(--color-text);border-color:var(--color-border)">${esc(dailyWord.partOfSpeech)}</span>
            <div class="spacer"></div>
            <span class="pill" style="font-size:11.5px;color:var(--color-text);border-color:var(--color-border)">Today's Word</span>
          </div>
          <div style="font-size:15px;color:var(--color-text);line-height:1.55;margin-top:4px">
            <strong style="color:var(--color-text)">Meaning:</strong> ${esc(dailyWord.meaning)}
          </div>
          <div style="font-size:14.5px;color:var(--color-text);line-height:1.55;margin-top:6px;padding:9px 13px;background:var(--color-surface-2);border-left:3px solid var(--amber);border-radius:6px">
            <b style="color:var(--amber)">&#x1F4A1; Why It's Relevant:</b> <span style="color:var(--color-text)">${esc(dailyWord.relevancy)}</span>
          </div>
          <div style="font-size:13.5px;color:var(--color-text);margin-top:6px;font-style:italic">
            "${esc(dailyWord.example)}"
          </div>
        </div>
      `;
    } else if (activeNotifTab === 'quiz') {
      if (!dailyWord) {
        contentDiv.innerHTML = `<div class="empty-state" style="color:var(--color-text)">No quiz available today.</div>`;
        return;
      }

      const isAnswered = dailyRes?.answered;
      const userAnswer = dailyRes?.userAnswer;

      if (isAnswered) {
        const isCorrect = userAnswer.isCorrect;
        contentDiv.innerHTML = `
          <div class="col gap-xs" style="color:var(--color-text)">
            <div class="row gap-sm">
              <span class="pill ${isCorrect ? 'sprout' : 'coral'}">${isCorrect ? '&#x2714; Challenge Completed (+10 XP)' : '&#x2716; Completed'}</span>
            </div>
            <div style="font-size:15.5px;font-weight:700;margin-top:6px;color:var(--color-text)">${esc(dailyWord.question.prompt)}</div>
            <div style="font-size:14.5px;color:var(--color-text);margin-top:4px">
              Your answer: <b style="color:${isCorrect ? 'var(--emerald)' : 'var(--coral)'}">${esc(dailyWord.question.options[userAnswer.selectedOption])}</b>
              ${!isCorrect ? ` &middot; Correct: <b style="color:var(--emerald)">${esc(dailyWord.question.options[dailyWord.question.correctAnswer])}</b>` : ''}
            </div>
            <div style="font-size:13.5px;color:var(--color-text);margin-top:6px;font-style:italic">
              &#x1F4A1; ${esc(dailyWord.question.explanation)}
            </div>
          </div>
        `;
      } else {
        contentDiv.innerHTML = `
          <form id="afternoon-quiz-form" class="col gap-xs">
            <div style="font-size:12.5px;color:var(--amber);text-transform:uppercase;letter-spacing:0.8px;font-weight:700">&#x26A1; Afternoon Practice Challenge</div>
            <div style="font-size:15.5px;font-weight:700;margin-top:2px;color:var(--color-text)">${esc(dailyWord.question.prompt)}</div>

            <div class="col gap-xs" style="margin-top:6px">
              ${dailyWord.question.options.map((opt, idx) => `
                <label class="row gap-sm" style="padding:8px 12px;border:1px solid var(--line);border-radius:8px;cursor:pointer;font-size:14.5px;color:var(--color-text)" id="quiz-opt-lbl-${idx}">
                  <input type="radio" name="daily_quiz_opt" value="${idx}" style="accent-color:var(--amber)">
                  <span style="color:var(--color-text)">${esc(opt)}</span>
                </label>
              `).join('')}
            </div>

            <button class="btn btn-primary btn-sm" type="submit" style="margin-top:10px;align-self:flex-start" id="quiz-sub-btn">
              Submit Answer ${ICONS.arrowRight}
            </button>
          </form>
        `;

        const qForm = $('#afternoon-quiz-form');
        if (qForm) {
          qForm.onsubmit = async (e) => {
            e.preventDefault();
            const checked = qForm.querySelector('input[name="daily_quiz_opt"]:checked');
            if (!checked) {
              toast('Please select an option to submit', 'amber');
              return;
            }

            const subBtn = $('#quiz-sub-btn');
            subBtn.disabled = true;

            try {
              const res = await Api.answerDailyWord(parseInt(checked.value, 10));
              if (res.isCorrect) {
                toast('+10 XP Earned for today\'s word challenge!', 'sprout');
                const xpEl = $('#dash-total-xp');
                if (xpEl) xpEl.textContent = Number(xpEl.textContent || 0) + 10;
                addStudentXP(10);
              } else {
                toast('Keep trying! Check the explanation.', 'amber');
              }
              dailyRes.answered = true;
              dailyRes.userAnswer = {
                selectedOption: parseInt(checked.value, 10),
                isCorrect: res.isCorrect,
              };
              renderNotifTab();
            } catch (err) {
              apiError(err);
            } finally {
              if (subBtn) subBtn.disabled = false;
            }
          };
        }
      }
    } else {
      btnActivity.style.borderColor = 'var(--sprout)';
      btnActivity.style.background = 'var(--purple-glow)';
      contentDiv.innerHTML = notifs.length ? notifs.slice(0, 5).map(n => `
        <div class="row gap-sm" style="padding:9px 0;border-bottom:1px solid var(--line)">
          <span class="badge-dot" style="background:${n.read ? 'var(--cream-faint)' : 'var(--sprout)'}"></span>
          <div style="flex:1;font-size:13px">${esc(n.text)}</div>
          <div style="font-size:11px;color:var(--cream-faint)">${timeAgo(n.createdAt)}</div>
        </div>`).join('') : `<div class="empty-state">You're all caught up.</div>`;
    }
  }

  btnWord.onclick = () => { activeNotifTab = 'word'; renderNotifTab(); };
  btnQuiz.onclick = () => { activeNotifTab = 'quiz'; renderNotifTab(); };
  btnActivity.onclick = () => { activeNotifTab = 'activity'; renderNotifTab(); };

  renderNotifTab();
};


/* ---------------------------- READ ALOUD ---------------------------- */
VIEW_RENDERERS['read-aloud'] = async (mount, opts = {}) => {
  const initialRefresh = Boolean(opts && opts.refresh);
  if (typeof mount._daReadAloudCleanup === 'function') {
    try { mount._daReadAloudCleanup(); } catch (_) {}
  }
  const token = {};
  mount._daReadAloudToken = token;

  let disposed = false;
  let rootEl = null;
  let loadSeq = 0;
  let refreshInFlight = false;
  let passages = [];
  let catMap = new Map();
  let selectedIndex = -1;
  let panelSession = 0;
  let submitting = false;
  let activeRecordingId = 0;
  let recordingSeq = 0;
  let stopWatchdog = null;
  let recordingStartedAt = 0;
  let liveTranscript = '';
  let micState = (typeof MicUI !== 'undefined' && MicUI && typeof MicUI.supported === 'function' && MicUI.supported()) ? 'idle' : 'unsupported';
  let narrating = false;
  let narrationPassageId = null;
  let narrationSeq = 0;
  let observer = null;
  let originalSetView = null;
  let wrappedSetView = null;

  const raIcon = (name, size = 16) => (typeof lucide === 'function' ? lucide(name, size) : '');
  const currentView = () => !disposed
    && mount._daReadAloudToken === token
    && !!rootEl
    && document.contains(rootEl)
    && (typeof S === 'undefined' || !S.view || S.view === 'read-aloud');
  const reduceMotion = () => {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (_) { return false; }
  };
  const scrollBehavior = () => (reduceMotion() ? 'auto' : 'smooth');

  function announce(msg) {
    if (!currentView() || !rootEl) return;
    const live = rootEl.querySelector('#da-readaloud-live');
    if (live) live.textContent = String(msg || '');
  }

  function ensureRoot() {
    if (rootEl && rootEl.isConnected && mount.contains(rootEl)) return;
    mount.innerHTML = '<div class="da-readaloud" aria-labelledby="da-readaloud-title"><div class="da-readaloud-content"></div><span id="da-readaloud-live" class="da-readaloud-sr-only" role="status" aria-live="polite" aria-atomic="true"></span></div>';
    rootEl = mount.querySelector('.da-readaloud');
  }

  function paint(inner) {
    ensureRoot();
    const content = rootEl.querySelector('.da-readaloud-content');
    if (content) content.innerHTML = inner;
  }

  function focusIfLostInRoot(hadFocus, target) {
    if (!hadFocus) return;
    const active = document.activeElement;
    if (active && rootEl && rootEl.contains(active)) return;
    const el = target && rootEl ? rootEl.querySelector(target) : null;
    if (el && typeof el.focus === 'function') {
      try { el.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  function heroMarkup({ subtitle = '', chips = [] } = {}) {
    const chipItems = ['Read Aloud', 'Pronunciation scoring', ...chips]
      .map((c) => `<span class="da-readaloud-chip" role="listitem">${esc(c)}</span>`)
      .join('');
    return `
      <section class="da-readaloud-hero">
        <button type="button" class="da-readaloud-back" data-back-view="speak">${raIcon('chevron-right', 16)}<span>Back to Speak</span></button>
        <div class="da-readaloud-hero__row">
          <div class="da-readaloud-hero__copy">
            <p class="da-readaloud-eyebrow">Speak &middot; Speaking Volcano</p>
            <h1 class="da-readaloud-title" id="da-readaloud-title" tabindex="-1">Speaking Volcano</h1>
            <p class="da-readaloud-sub">${esc(subtitle || 'Practice pronunciation and fluency with short English passages.')}</p>
          </div>
          <span class="da-readaloud-hero__emblem" aria-hidden="true">${raIcon('mic', 28)}</span>
        </div>
        <div class="da-readaloud-chips" role="list">${chipItems}</div>
      </section>`;
  }

  function clearWatchdog() {
    if (stopWatchdog) {
      clearTimeout(stopWatchdog);
      stopWatchdog = null;
    }
  }

  function paintListenButton(active) {
    const b = rootEl && rootEl.querySelector('#da-readaloud-listen');
    if (!b) return;
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
    b.setAttribute('aria-label', active ? 'Stop narration' : 'Listen to passage');
    b.classList.toggle('is-playing', Boolean(active));
    b.innerHTML = active
      ? `${raIcon('pause', 16)}<span>Stop narration</span>`
      : `${raIcon('volume-2', 16)}<span>Listen to passage</span>`;
  }

  function stopNarration(force = false) {
    const shouldStop = force || narrating || narrationPassageId !== null;
    narrationSeq += 1;
    narrating = false;
    narrationPassageId = null;
    if (shouldStop) {
      try {
        if (typeof SpeechOutput !== 'undefined' && SpeechOutput && typeof SpeechOutput.stop === 'function') SpeechOutput.stop();
      } catch (_) {}
    }
    paintListenButton(false);
  }

  function cancelActiveRecording() {
    clearWatchdog();
    activeRecordingId = 0;
    try {
      if (typeof MicUI !== 'undefined' && MicUI && typeof MicUI.stopWaveform === 'function') MicUI.stopWaveform();
    } catch (_) {}
    try {
      if (typeof SpeechInput !== 'undefined' && SpeechInput && SpeechInput.listening && typeof SpeechInput.stop === 'function') SpeechInput.stop();
    } catch (_) {}
  }

  function resetWorkspace() {
    cancelActiveRecording();
    stopNarration();
    panelSession += 1;
    submitting = false;
    selectedIndex = -1;
    liveTranscript = '';
    recordingStartedAt = 0;
    recordingSeq = 0;
    micState = (typeof MicUI !== 'undefined' && MicUI && typeof MicUI.supported === 'function' && MicUI.supported()) ? 'idle' : 'unsupported';
  }

  function renderLoading(message) {
    const label = message || 'Loading passages...';
    paint(`
      ${heroMarkup()}
      <section class="da-readaloud-library" aria-busy="true" aria-label="Passage library loading">
        <div class="da-readaloud-section-head">
          <h2 class="da-readaloud-section-title">Passage library</h2>
          <span class="da-readaloud-status">${esc(label)}</span>
        </div>
        <div class="da-readaloud-grid" aria-hidden="true">
          ${[0, 1, 2, 3].map(() => `
            <div class="da-readaloud-skeleton-card">
              <span class="da-readaloud-skeleton da-readaloud-skeleton--pill"></span>
              <span class="da-readaloud-skeleton da-readaloud-skeleton--title"></span>
              <span class="da-readaloud-skeleton da-readaloud-skeleton--line"></span>
              <span class="da-readaloud-skeleton da-readaloud-skeleton--line da-readaloud-skeleton--short"></span>
            </div>`).join('')}
        </div>
      </section>`);
    PracticeUI.bindBack(mount);
    announce('Loading Speaking Volcano passages.');
  }

  function renderLoadError(err, restoreFocus = false) {
    const detail = (err && err.message) ? String(err.message) : 'The passage library did not respond.';
    paint(`
      ${heroMarkup()}
      <section class="da-readaloud-state-card da-readaloud-state-card--error" aria-labelledby="da-readaloud-loaderror-title">
        <div class="da-readaloud-state-icon" aria-hidden="true">${raIcon('triangle-alert', 26)}</div>
        <h2 class="da-readaloud-state-title" id="da-readaloud-loaderror-title" tabindex="-1">Could not load passages</h2>
        <p class="da-readaloud-state-body">${esc(detail)}</p>
        <div class="da-readaloud-state-actions">
          <button type="button" class="da-readaloud-btn da-readaloud-btn--primary" id="da-readaloud-retry-load">Try again</button>
        </div>
      </section>`);
    PracticeUI.bindBack(mount);
    announce('Could not load passages. ' + detail);
    const retry = rootEl.querySelector('#da-readaloud-retry-load');
    if (retry) retry.addEventListener('click', () => {
      if (retry.disabled) return;
      loadLibrary(initialRefresh, true);
    });
    focusIfLostInRoot(restoreFocus, '#da-readaloud-retry-load');
  }

  function renderEmpty(restoreFocus = false) {
    paint(`
      ${heroMarkup({ chips: ['0 passages available'] })}
      <section class="da-readaloud-state-card" aria-labelledby="da-readaloud-empty-title">
        <div class="da-readaloud-state-icon" aria-hidden="true">${raIcon('book-open', 26)}</div>
        <h2 class="da-readaloud-state-title" id="da-readaloud-empty-title" tabindex="-1">No passages available right now</h2>
        <p class="da-readaloud-state-body">No passages are currently available for your account. Load a fresh set or check back later.</p>
        <div class="da-readaloud-state-actions">
          <button type="button" class="da-readaloud-btn da-readaloud-btn--primary" id="da-readaloud-empty-refresh">Load fresh passages</button>
        </div>
      </section>`);
    PracticeUI.bindBack(mount);
    announce('No passages are currently available.');
    const btn = rootEl.querySelector('#da-readaloud-empty-refresh');
    if (btn) btn.addEventListener('click', () => {
      if (btn.disabled) return;
      loadLibrary(true, true);
    });
    focusIfLostInRoot(restoreFocus, '#da-readaloud-empty-refresh');
  }

  function levelClass(level) {
    const l = String(level || '').toLowerCase();
    if (l === 'beginner') return 'da-readaloud-level--beginner';
    if (l === 'intermediate') return 'da-readaloud-level--intermediate';
    if (l === 'advanced') return 'da-readaloud-level--advanced';
    return 'da-readaloud-level--unknown';
  }

  function passageReadingTime(p) {
    if (p && p.estimatedReadingTime) return String(p.estimatedReadingTime);
    const wc = Number(p && p.wordCount);
    if (Number.isFinite(wc) && wc > 0) return `~${Math.max(1, Math.ceil(wc / 130))} min read`;
    return '';
  }

  function passageInterestLabel(p) {
    if (p && p.interestLabel) return String(p.interestLabel);
    const keys = p && Array.isArray(p.interestKeys) ? p.interestKeys : [];
    for (const k of keys) {
      const cat = catMap.get(k);
      if (cat && cat.label) return String(cat.label);
    }
    return '';
  }

  function passageCardMarkup(p, idx) {
    const title = (p && p.title && String(p.title).trim()) ? String(p.title) : 'Untitled passage';
    const level = (p && p.level) ? String(p.level) : '';
    const interest = passageInterestLabel(p);
    const time = passageReadingTime(p);
    const words = Number(p && p.wordCount);
    const sourceText = p && p.sourceName ? `${p.sourceName}${p.license ? ' | ' + p.license : ''}` : '';
    const id = p && p._id ? String(p._id) : '';
    return `
      <button type="button" class="da-readaloud-card" data-passage-idx="${idx}" data-passage-id="${esc(id)}" aria-label="${esc(title)}${level ? `, ${esc(level)} level` : ''}">
        <span class="da-readaloud-card__top">
          ${level ? `<span class="da-readaloud-level ${levelClass(level)}">${esc(level)}</span>` : ''}
          ${interest ? `<span class="da-readaloud-tag">${esc(interest)}</span>` : ''}
          ${time ? `<span class="da-readaloud-card__time">${esc(time)}</span>` : ''}
        </span>
        <span class="da-readaloud-card__title">${esc(title)}</span>
        <span class="da-readaloud-card__meta">
          ${Number.isFinite(words) && words > 0 ? `<span>${Math.round(words)} words</span>` : ''}
          ${sourceText ? `<span>${esc(sourceText)}</span>` : ''}
        </span>
        <span class="da-readaloud-card__cta" aria-hidden="true"><span>Open reading workspace</span><span class="da-readaloud-icon-arrow">${raIcon('chevron-right', 16)}</span></span>
      </button>`;
  }

  function renderLoaded() {
    const countLabel = `${passages.length} ${passages.length === 1 ? 'passage' : 'passages'} available`;
    paint(`
      ${heroMarkup({ chips: [countLabel] })}
      <section class="da-readaloud-library" aria-labelledby="da-readaloud-library-title">
        <div class="da-readaloud-toolbar">
          <div>
            <h2 class="da-readaloud-section-title" id="da-readaloud-library-title" tabindex="-1">Passage library</h2>
            <p class="da-readaloud-section-sub" id="da-readaloud-count">${esc(countLabel)}</p>
          </div>
          <div class="da-readaloud-toolbar-actions">
            <button type="button" class="da-readaloud-btn da-readaloud-btn--ghost" id="da-readaloud-interests-btn">${raIcon('target', 16)}<span>Customize interests</span></button>
            <button type="button" class="da-readaloud-btn da-readaloud-btn--ghost" id="da-readaloud-refresh">${raIcon('activity', 16)}<span>Show different passages</span></button>
          </div>
        </div>
        <div class="da-readaloud-inline-error" id="da-readaloud-inline-error" hidden></div>
        <div class="da-readaloud-grid" id="da-readaloud-grid">
          ${passages.map((p, idx) => passageCardMarkup(p, idx)).join('')}
        </div>
      </section>
      <section class="da-readaloud-workspace" id="da-readaloud-workspace" aria-label="Reading workspace"></section>`);
    PracticeUI.bindBack(mount);

    rootEl.querySelectorAll('.da-readaloud-card').forEach((card) => {
      card.addEventListener('click', () => openPassage(Number(card.dataset.passageIdx)));
    });

    const interestsBtn = rootEl.querySelector('#da-readaloud-interests-btn');
    if (interestsBtn) interestsBtn.addEventListener('click', () => {
      if (submitting) return;
      cancelActiveRecording();
      stopNarration();
      if (typeof window.openEditInterestsModal === 'function') {
        window.openEditInterestsModal({ onSaved: () => VIEW_RENDERERS['read-aloud'](mount, { refresh: true }) });
      } else {
        setView('interests-onboarding');
      }
    });

    const refreshBtn = rootEl.querySelector('#da-readaloud-refresh');
    if (refreshBtn) refreshBtn.addEventListener('click', () => {
      if (refreshInFlight || submitting) return;
      refreshLoadedLibrary();
    });
  }

  function showInlineError(err, focusRetry = false) {
    if (!rootEl) return;
    const host = rootEl.querySelector('#da-readaloud-inline-error');
    if (!host) return;
    if (!err) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }
    const detail = (err && err.message) ? String(err.message) : 'The passage library did not respond.';
    host.hidden = false;
    host.innerHTML = `
      <div class="da-readaloud-inline-error__inner">
        <span class="da-readaloud-inline-error__text">${raIcon('triangle-alert', 16)}<span>Could not refresh passages. ${esc(detail)}</span></span>
        <button type="button" class="da-readaloud-btn da-readaloud-btn--ghost da-readaloud-btn--sm" id="da-readaloud-retry-refresh">Try again</button>
      </div>`;
    const retry = host.querySelector('#da-readaloud-retry-refresh');
    if (retry) {
      retry.addEventListener('click', () => {
        if (refreshInFlight || submitting) return;
        refreshLoadedLibrary();
      });
      if (focusRetry) { try { retry.focus(); } catch (_) {} }
    }
  }

  async function refreshLoadedLibrary() {
    if (!currentView() || refreshInFlight || submitting) return;
    if (activeRecordingId || micState === 'recording' || micState === 'processing') {
      announce('Stop recording before loading new passages.');
      if (typeof toast === 'function') toast('Stop recording before loading new passages.', 'info');
      return;
    }
    stopNarration();
    refreshInFlight = true;
    const refreshBtn = rootEl.querySelector('#da-readaloud-refresh');
    if (refreshBtn && typeof Loader !== 'undefined' && Loader && typeof Loader.button === 'function') {
      Loader.button(refreshBtn, true, 'Finding fresh passages...');
    } else if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = 'Finding fresh passages...';
    }
    showInlineError(null);
    announce('Loading fresh passages.');
    try {
      const [nextPassages, nextTaxonomy] = await Promise.all([
        Api.passages(null, true),
        Api.getInterestTaxonomy().catch(() => ({ categories: [] })),
      ]);
      if (!currentView()) return;
      refreshInFlight = false;
      const hadFocus = !!(rootEl && document.activeElement && rootEl.contains(document.activeElement));
      passages = Array.isArray(nextPassages) ? nextPassages : [];
      const cats = nextTaxonomy && Array.isArray(nextTaxonomy.categories) ? nextTaxonomy.categories : [];
      catMap = new Map(cats.filter((c) => c && c.key).map((c) => [c.key, c]));
      resetWorkspace();
      if (!passages.length) {
        renderEmpty(hadFocus);
      } else {
        renderLoaded();
        focusIfLostInRoot(hadFocus, '#da-readaloud-library-title');
        announce(`Loaded ${passages.length} ${passages.length === 1 ? 'passage' : 'passages'}.`);
      }
    } catch (err) {
      if (!currentView()) return;
      refreshInFlight = false;
      const btnNow = rootEl.querySelector('#da-readaloud-refresh');
      if (btnNow && typeof Loader !== 'undefined' && Loader && typeof Loader.button === 'function') Loader.button(btnNow, false);
      else if (btnNow) btnNow.disabled = false;
      showInlineError(err, true);
      announce('Could not refresh passages. ' + ((err && err.message) ? String(err.message) : 'Please try again.'));
    }
  }

  async function loadLibrary(useRefresh, forceFocus = false) {
    const seq = ++loadSeq;
    const hadFocusBeforeLoading = forceFocus || !!(rootEl && document.activeElement && rootEl.contains(document.activeElement));
    renderLoading(useRefresh ? 'Loading fresh passages...' : 'Loading passages...');
    focusIfLostInRoot(hadFocusBeforeLoading, '#da-readaloud-title');
    let nextPassages;
    let nextTaxonomy;
    try {
      [nextPassages, nextTaxonomy] = await Promise.all([
        Api.passages(null, Boolean(useRefresh)),
        Api.getInterestTaxonomy().catch(() => ({ categories: [] })),
      ]);
    } catch (err) {
      if (!currentView() || seq !== loadSeq) return;
      const restoreFocus = !!(rootEl && document.activeElement && rootEl.contains(document.activeElement));
      renderLoadError(err, restoreFocus);
      return;
    }
    if (!currentView() || seq !== loadSeq) return;
    const hadFocus = !!(rootEl && document.activeElement && rootEl.contains(document.activeElement));
    passages = Array.isArray(nextPassages) ? nextPassages : [];
    const cats = nextTaxonomy && Array.isArray(nextTaxonomy.categories) ? nextTaxonomy.categories : [];
    catMap = new Map(cats.filter((c) => c && c.key).map((c) => [c.key, c]));
    resetWorkspace();
    if (!passages.length) {
      renderEmpty(hadFocus);
    } else {
      renderLoaded();
      focusIfLostInRoot(hadFocus, '#da-readaloud-library-title');
      announce(`Loaded ${passages.length} ${passages.length === 1 ? 'passage' : 'passages'}.`);
    }
  }

  function returnToLibrary() {
    if (!currentView() || !rootEl) return;
    const grid = rootEl.querySelector('#da-readaloud-grid');
    if (grid) grid.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    const active = rootEl.querySelector('.da-readaloud-card[aria-current="true"]');
    if (active) active.focus({ preventScroll: true });
    else {
      const heading = rootEl.querySelector('#da-readaloud-library-title');
      if (heading) heading.focus({ preventScroll: true });
    }
    announce('Returned to the passage library.');
  }

  function openPassage(index, options = {}) {
    if (!currentView() || submitting) return;
    if (!Number.isInteger(index) || index < 0 || index >= passages.length) return;
    const ws = rootEl.querySelector('#da-readaloud-workspace');
    if (!ws) return;
    const shouldFocus = options.focus !== false;
    const shouldScroll = options.scroll !== false;
    if (index === selectedIndex && ws.querySelector('.da-readaloud-panel')) {
      if (shouldScroll) ws.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
      if (shouldFocus) {
        const sameTitle = rootEl.querySelector('#da-readaloud-passage-title');
        if (sameTitle) { try { sameTitle.focus({ preventScroll: true }); } catch (_) {} }
      }
      return;
    }
    cancelActiveRecording();
    stopNarration();
    panelSession += 1;
    submitting = false;
    selectedIndex = index;
    liveTranscript = '';
    recordingStartedAt = 0;
    recordingSeq = 0;
    micState = (typeof MicUI !== 'undefined' && MicUI && typeof MicUI.supported === 'function' && MicUI.supported()) ? 'idle' : 'unsupported';
    renderWorkspace({ focus: shouldFocus, scroll: shouldScroll });
    rootEl.querySelectorAll('.da-readaloud-card').forEach((card) => {
      const active = Number(card.dataset.passageIdx) === selectedIndex;
      card.classList.toggle('is-selected', active);
      if (active) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    });
    const passage = passages[selectedIndex];
    const title = (passage && passage.title && String(passage.title).trim()) ? String(passage.title) : 'Untitled passage';
    announce(`Passage ${selectedIndex + 1} of ${passages.length}: ${title}.`);
  }

  function renderWorkspace({ focus = false, scroll = false } = {}) {
    const passage = passages[selectedIndex];
    const ws = rootEl && rootEl.querySelector('#da-readaloud-workspace');
    if (!passage || !ws) return;
    const session = panelSession;
    const title = (passage.title && String(passage.title).trim()) ? String(passage.title) : 'Untitled passage';
    const level = passage.level ? String(passage.level) : '';
    const interest = passageInterestLabel(passage);
    const time = passageReadingTime(passage);
    const words = Number(passage.wordCount);
    const total = passages.length;
    const position = selectedIndex + 1;
    const passageText = passage.text == null ? '' : String(passage.text);
    const hasPassageText = passageText.trim().length > 0;
    const safeSourceUrl = passage.sourceUrl && /^https?:\/\//i.test(String(passage.sourceUrl)) ? String(passage.sourceUrl) : '';
    const sourceLine = passage.sourceName
      ? `<div class="da-readaloud-source">${safeSourceUrl
          ? `Source: <a href="${esc(safeSourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(String(passage.sourceName))}</a>`
          : `Source: ${esc(String(passage.sourceName))}`}${passage.license ? ` (${esc(String(passage.license))})` : ''}</div>`
      : '';

    ws.innerHTML = `
      <div class="da-readaloud-panel">
        <div class="da-readaloud-panel__head">
          <div class="da-readaloud-panel__nav">
            <button type="button" class="da-readaloud-btn da-readaloud-btn--ghost da-readaloud-btn--sm" id="da-readaloud-prev" ${selectedIndex <= 0 ? 'disabled' : ''} aria-label="Previous passage"><span class="da-readaloud-icon-flip">${raIcon('chevron-right', 16)}</span><span>Previous</span></button>
            <span class="da-readaloud-position">Passage ${position} of ${total}</span>
            <button type="button" class="da-readaloud-btn da-readaloud-btn--ghost da-readaloud-btn--sm" id="da-readaloud-next" ${selectedIndex >= total - 1 ? 'disabled' : ''} aria-label="Next passage"><span>Next</span>${raIcon('chevron-right', 16)}</button>
          </div>
          <button type="button" class="da-readaloud-btn da-readaloud-btn--ghost da-readaloud-btn--sm" id="da-readaloud-library-return">${raIcon('library', 16)}<span>Return to library</span></button>
        </div>

        <div class="da-readaloud-meta">
          ${level ? `<span class="da-readaloud-level ${levelClass(level)}">${esc(level)}</span>` : ''}
          ${interest ? `<span class="da-readaloud-tag">${esc(interest)}</span>` : ''}
          ${time ? `<span class="da-readaloud-meta__item">${esc(time)}</span>` : ''}
          ${Number.isFinite(words) && words > 0 ? `<span class="da-readaloud-meta__item">${Math.round(words)} words</span>` : ''}
        </div>
        <h2 class="da-readaloud-passage-title" id="da-readaloud-passage-title" tabindex="-1">${esc(title)}</h2>
        ${sourceLine}

        <div class="da-readaloud-reading-block">
          <div class="da-readaloud-reading-head">
            <span class="da-readaloud-reading-label">Read the passage</span>
          </div>
          <div class="da-readaloud-passage" id="da-readaloud-passage-text" tabindex="0" role="region" aria-label="Passage text">${hasPassageText ? esc(passageText) : '<span class="da-readaloud-passage-empty">No passage text was provided for this passage.</span>'}</div>
        </div>

        <div class="da-readaloud-controls">
          <button type="button" class="da-readaloud-btn da-readaloud-btn--listen" id="da-readaloud-listen" aria-pressed="false" aria-label="Listen to passage">${raIcon('volume-2', 16)}<span>Listen to passage</span></button>
          <div id="da-readaloud-mic" class="da-readaloud-mic"></div>
        </div>

        <div class="da-readaloud-transcript-wrap">
          <div class="da-readaloud-transcript-label">Live transcript</div>
          <div class="da-readaloud-transcript" id="da-readaloud-transcript" aria-live="polite">Your speech will appear here as you read.</div>
        </div>

        <div id="da-readaloud-result" class="da-readaloud-result"></div>
      </div>`;

    const isPanelCurrent = (sess) => currentView()
      && sess === panelSession
      && !!rootEl
      && !!rootEl.querySelector('#da-readaloud-workspace .da-readaloud-panel');

    const prevBtn = rootEl.querySelector('#da-readaloud-prev');
    if (prevBtn) prevBtn.addEventListener('click', () => {
      if (submitting || !isPanelCurrent(session) || selectedIndex <= 0) return;
      openPassage(selectedIndex - 1, { focus: true, scroll: false });
    });
    const nextBtn = rootEl.querySelector('#da-readaloud-next');
    if (nextBtn) nextBtn.addEventListener('click', () => {
      if (submitting || !isPanelCurrent(session) || selectedIndex >= passages.length - 1) return;
      openPassage(selectedIndex + 1, { focus: true, scroll: false });
    });
    const returnBtn = rootEl.querySelector('#da-readaloud-library-return');
    if (returnBtn) returnBtn.addEventListener('click', () => {
      if (!isPanelCurrent(session)) return;
      returnToLibrary();
    });

    const listenBtn = rootEl.querySelector('#da-readaloud-listen');
    if (listenBtn) listenBtn.addEventListener('click', () => {
      if (!isPanelCurrent(session) || submitting) return;
      if (narrating || (typeof SpeechOutput !== 'undefined' && SpeechOutput && SpeechOutput.speaking)) {
        stopNarration(true);
        announce('Narration stopped.');
        return;
      }
      if (activeRecordingId || micState === 'recording' || micState === 'processing') {
        announce('Stop recording before listening to the passage.');
        return;
      }
      const text = String(passage.text || '').trim();
      if (!text) {
        announce('This passage has no text to narrate.');
        return;
      }
      if (typeof SpeechOutput === 'undefined' || !SpeechOutput || !SpeechOutput.supported || typeof SpeechOutput.speak !== 'function') {
        if (typeof toast === 'function') toast('Text-to-speech is not supported in this browser', 'coral');
        announce('Narration is not supported in this browser.');
        return;
      }
      const narrSeq = ++narrationSeq;
      narrating = true;
      narrationPassageId = passage._id;
      paintListenButton(true);
      announce('Reading the passage aloud.');
      try {
        SpeechOutput.speak(text, {
          onEnd: () => {
            if (!isPanelCurrent(session) || narrSeq !== narrationSeq || narrationPassageId !== passage._id) return;
            narrating = false;
            narrationPassageId = null;
            paintListenButton(false);
          },
        });
      } catch (_) {
        if (narrSeq === narrationSeq) {
          narrating = false;
          narrationPassageId = null;
          paintListenButton(false);
        }
        if (typeof toast === 'function') toast('Could not start narration', 'coral');
        announce('Could not start narration.');
      }
    });

    function renderMic() {
      const host = rootEl && rootEl.querySelector('#da-readaloud-mic');
      if (!host) return;
      if (typeof MicUI === 'undefined' || !MicUI || typeof MicUI.markup !== 'function') {
        host.innerHTML = '';
        return;
      }
      host.innerHTML = MicUI.markup(micState, {
        idleLabel: 'Tap the mic and read the passage aloud',
        resultLabel: 'Score ready. Tap to read again',
      });
      const action = host.querySelector('[data-mic-action]');
      if (action) action.addEventListener('click', () => {
        if (!isPanelCurrent(session) || submitting) return;
        if (micState === 'recording') stopRecording();
        else startRecording();
      });
      const lb = rootEl.querySelector('#da-readaloud-listen');
      if (lb) lb.disabled = submitting || micState === 'recording' || micState === 'processing';
    }

    function syncBusyState() {
      if (!isPanelCurrent(session)) return;
      const prev = rootEl.querySelector('#da-readaloud-prev');
      if (prev) prev.disabled = submitting || selectedIndex <= 0;
      const next = rootEl.querySelector('#da-readaloud-next');
      if (next) next.disabled = submitting || selectedIndex >= passages.length - 1;
      const back = rootEl.querySelector('#da-readaloud-library-return');
      if (back) back.disabled = submitting;
      const lb = rootEl.querySelector('#da-readaloud-listen');
      if (lb) lb.disabled = submitting || micState === 'recording' || micState === 'processing';
      rootEl.querySelectorAll('.da-readaloud-card').forEach((c) => { c.disabled = submitting; });
      ['#da-readaloud-refresh', '#da-readaloud-interests-btn'].forEach((sel) => {
        const b = rootEl.querySelector(sel);
        if (b && b.dataset.loading !== '1') b.disabled = submitting;
      });
      const retry = rootEl.querySelector('#da-readaloud-retry-submit');
      if (retry) retry.disabled = submitting;
    }

    async function startRecording() {
      if (!isPanelCurrent(session) || submitting) return;
      if (activeRecordingId || micState === 'recording' || micState === 'processing') return;
      if (typeof MicUI === 'undefined' || !MicUI || typeof MicUI.supported !== 'function' || !MicUI.supported()
        || typeof SpeechInput === 'undefined' || !SpeechInput || typeof SpeechInput.start !== 'function') {
        micState = 'unsupported';
        renderMic();
        syncBusyState();
        announce('Speech recognition is not supported in this browser.');
        return;
      }
      stopNarration();
      micState = 'recording';
      const recId = ++recordingSeq;
      activeRecordingId = recId;
      recordingStartedAt = Date.now();
      liveTranscript = '';
      const liveEl = rootEl.querySelector('#da-readaloud-transcript');
      if (liveEl) liveEl.textContent = '';
      const resultHost = rootEl.querySelector('#da-readaloud-result');
      if (resultHost) resultHost.innerHTML = '';
      renderMic();
      syncBusyState();
      announce('Recording started. Read the passage aloud, then stop recording.');

      let wave;
      try {
        wave = await MicUI.startWaveform(rootEl.querySelector('#da-readaloud-mic'));
      } catch (_) {
        wave = { ok: false, reason: 'error' };
      }
      if (!isPanelCurrent(session) || activeRecordingId !== recId || micState !== 'recording') {
        try { if (typeof MicUI.stopWaveform === 'function') MicUI.stopWaveform(); } catch (_) {}
        if (isPanelCurrent(session) && activeRecordingId === recId) {
          clearWatchdog();
          activeRecordingId = 0;
          micState = 'retry';
          renderMic();
          syncBusyState();
          announce('No speech was captured. Tap the microphone and try again.');
        }
        return;
      }
      if (!wave || !wave.ok) {
        activeRecordingId = 0;
        if (wave && wave.reason === 'denied') micState = 'denied';
        else if (wave && wave.reason === 'unsupported') micState = 'unsupported';
        else micState = 'retry';
        renderMic();
        syncBusyState();
        announce(micState === 'denied'
          ? 'Microphone permission was denied. Allow microphone access and try again.'
          : micState === 'unsupported'
            ? 'Microphone access is not available in this browser.'
            : 'Could not access the microphone. Check your audio input and try again.');
        return;
      }
      try {
        SpeechInput.start({
          continuous: false,
          maxRestarts: 2,
          onResult: ({ final, interim }) => {
            if (!isPanelCurrent(session) || recId !== activeRecordingId || micState !== 'recording') return;
            if (typeof final === 'string' && final.trim()) liveTranscript = final.trim();
            const display = `${liveTranscript} ${interim || ''}`.trim();
            const el = rootEl.querySelector('#da-readaloud-transcript');
            if (el) el.textContent = display;
          },
          onEnd: (finalTranscript) => {
            if (!isPanelCurrent(session) || recId !== activeRecordingId) return;
            try { if (typeof MicUI.stopWaveform === 'function') MicUI.stopWaveform(); } catch (_) {}
            consumeRecording(finalTranscript, recId);
          },
          onError: (err) => {
            if (!isPanelCurrent(session) || recId !== activeRecordingId) return;
            activeRecordingId = 0;
            clearWatchdog();
            try { if (typeof MicUI.stopWaveform === 'function') MicUI.stopWaveform(); } catch (_) {}
            micState = (typeof MicUI.classifyError === 'function') ? MicUI.classifyError(err) : 'retry';
            renderMic();
            syncBusyState();
            if (micState === 'denied') announce('Microphone permission was denied. Allow microphone access and try again.');
            else if (micState === 'unsupported') announce('Speech recognition is not supported in this browser.');
            else announce('Speech recognition stopped. Tap the microphone and try again.');
          },
        });
      } catch (_) {
        if (recId === activeRecordingId) {
          activeRecordingId = 0;
          clearWatchdog();
          try { if (typeof MicUI.stopWaveform === 'function') MicUI.stopWaveform(); } catch (_) {}
          micState = 'retry';
          renderMic();
          syncBusyState();
          announce('Could not start speech recognition. Tap the microphone and try again.');
        }
      }
    }

    function stopRecording() {
      if (!isPanelCurrent(session) || !activeRecordingId || micState !== 'recording') return;
      const recId = activeRecordingId;
      micState = 'processing';
      renderMic();
      syncBusyState();
      announce('Recording stopped. Scoring your reading.');
      try { if (typeof MicUI.stopWaveform === 'function') MicUI.stopWaveform(); } catch (_) {}
      clearWatchdog();
      stopWatchdog = setTimeout(() => {
        stopWatchdog = null;
        if (!isPanelCurrent(session) || recId !== activeRecordingId || micState !== 'processing') return;
        consumeRecording(liveTranscript, recId);
      }, 3500);
      try {
        if (typeof SpeechInput !== 'undefined' && SpeechInput && SpeechInput.listening && typeof SpeechInput.stop === 'function') SpeechInput.stop();
      } catch (_) {}
    }

    function consumeRecording(finalTranscript, recId) {
      if (!isPanelCurrent(session) || recId !== activeRecordingId) return;
      activeRecordingId = 0;
      clearWatchdog();
      const transcript = String(finalTranscript || liveTranscript || '').trim();
      if (!transcript) {
        micState = 'retry';
        renderMic();
        syncBusyState();
        announce('No speech was captured. Tap the microphone and try again.');
        return;
      }
      const seconds = Math.max(1, Math.round((Date.now() - (recordingStartedAt || Date.now())) / 1000));
      submitAttempt(transcript, seconds);
    }

    function renderSubmitError(message, transcript, seconds) {
      const host = rootEl && rootEl.querySelector('#da-readaloud-result');
      if (!host) return;
      host.innerHTML = `
        <div class="da-readaloud-error-card">
          <div class="da-readaloud-error-card__head">${raIcon('triangle-alert', 18)}<span>Could not score your reading</span></div>
          <p class="da-readaloud-error-card__body">${esc(message || 'The scoring service did not respond.')}</p>
          <button type="button" class="da-readaloud-btn da-readaloud-btn--primary da-readaloud-btn--sm" id="da-readaloud-retry-submit">Retry scoring</button>
        </div>`;
      const retry = host.querySelector('#da-readaloud-retry-submit');
      if (retry) {
        retry.addEventListener('click', () => {
          if (!isPanelCurrent(session) || submitting) return;
          retry.disabled = true;
          submitAttempt(transcript, seconds);
        });
        try { retry.focus(); } catch (_) {}
      }
    }

    function renderResult(attempt, xpGain, hasXp) {
      const host = rootEl && rootEl.querySelector('#da-readaloud-result');
      if (!host) return;
      const scores = Array.isArray(attempt.wordScores) ? attempt.wordScores : [];
      const good = scores.filter((w) => w && w.status === 'good').length;
      const rawPScore = attempt.pronunciationScore ?? attempt.accuracy ?? (scores.length ? (good / scores.length) * 100 : 0);
      const pNum = Number(rawPScore);
      const pScore = Number.isFinite(pNum) ? Math.max(0, Math.min(100, Math.round(pNum))) : 0;
      const rawFluency = attempt.fluency ?? attempt.accuracy ?? 0;
      const fNum = Number(rawFluency);
      const fluency = Number.isFinite(fNum) ? Math.max(0, Math.min(100, Math.round(fNum))) : 0;
      const paceNum = Number(attempt.pace);
      const pace = Number.isFinite(paceNum) && paceNum > 0 ? Math.round(paceNum) : 0;
      const tip = attempt.pronunciationSuggestions || attempt.feedback || '';
      const resultTitle = pScore >= 80 ? 'Strong reading' : pScore >= 60 ? 'Good attempt' : 'Needs another pass';
      const sm = attempt.speechMetrics && typeof attempt.speechMetrics === 'object' ? attempt.speechMetrics : null;
      const metricNum = (value) => { const n = Number(value); return Number.isFinite(n) ? n : 0; };
      const smActiveSeconds = sm ? metricNum(sm.activeSpeechSeconds) : 0;
      const smPauseCount = sm ? metricNum(sm.pauseCount) : 0;
      const smLongPauseCount = sm ? metricNum(sm.longPauseCount) : 0;
      const smMaxPause = sm ? metricNum(sm.maxPauseSeconds) : 0;
      const smActiveWpm = sm ? metricNum(sm.articulationWpm) : 0;
      const smModel = sm && sm.model ? String(sm.model).replace(/^Xenova\//, '') : '';
      const hasSpeechMetrics = !!(sm && (smActiveSeconds > 0 || smPauseCount > 0));
      const speechMetricsHtml = hasSpeechMetrics ? `
        <div class="da-readaloud-result-chips" role="list" aria-label="Speech delivery metrics" style="margin:0 0 12px">
          ${smPauseCount > 0 ? `<span class="da-readaloud-result-chip" role="listitem">Pauses ${esc(smPauseCount)}${smLongPauseCount > 0 ? ` · ${esc(smLongPauseCount)} long` : ''}</span>` : ''}
          ${smMaxPause > 0 ? `<span class="da-readaloud-result-chip" role="listitem">Longest pause ${esc(smMaxPause)}s</span>` : ''}
          ${smActiveWpm > 0 ? `<span class="da-readaloud-result-chip" role="listitem">Active pace ${esc(smActiveWpm)} wpm</span>` : ''}
          ${smModel ? `<span class="da-readaloud-result-chip" role="listitem">${esc(smModel)}</span>` : ''}
        </div>` : '';
      const xpChip = hasXp
        ? `<span class="da-readaloud-result-chip da-readaloud-result-chip--xp">${xpGain > 0 ? `+${xpGain} XP` : '0 XP'}</span>`
        : '';
      const ignis = typeof Ignis !== 'undefined' && Ignis && typeof Ignis.render === 'function'
        ? `<div class="da-readaloud-ignis" aria-hidden="true">${Ignis.render(pScore >= 60 ? 'cheering' : 'encouraging', 104)}</div>`
        : '';
      const wordChips = scores.map((w) => {
        const word = w && w.word != null ? String(w.word) : '';
        const status = w && (w.status === 'good' || w.status === 'ok' || w.status === 'bad') ? w.status : 'bad';
        const label = status === 'good' ? 'correct' : status === 'ok' ? 'near match' : 'missed';
        return `<span class="da-readaloud-word da-readaloud-word--${status}" role="listitem" title="${label}" aria-label="${esc(word)}: ${label}">${esc(word)}</span>`;
      }).join(' ');
      host.innerHTML = `
        <div class="da-readaloud-result-card" id="da-readaloud-result-card" tabindex="-1">
          <div class="da-readaloud-result-top">
            <div class="da-readaloud-score-ring ${pScore >= 60 ? 'is-pass' : 'is-retry'}" style="--da-ra-score:${pScore}" role="img" aria-label="Pronunciation score ${pScore} percent">
              <span class="da-readaloud-score-ring__value" aria-hidden="true">${pScore}</span>
            </div>
            <div class="da-readaloud-result-summary">
              <p class="da-readaloud-result-eyebrow">Reading result</p>
              <h3 class="da-readaloud-result-title">${esc(resultTitle)}</h3>
              <div class="da-readaloud-result-chips">
                <span class="da-readaloud-result-chip">Accuracy ${pScore}%</span>
                <span class="da-readaloud-result-chip">Fluency ${fluency}%</span>
                ${pace ? `<span class="da-readaloud-result-chip">${pace} wpm</span>` : ''}
                ${xpChip}
              </div>
            </div>
            ${ignis}
          </div>
          ${speechMetricsHtml}
          <div class="da-readaloud-bars" role="list" aria-label="Reading scores">
            <div class="da-readaloud-bar" role="listitem">
              <div class="da-readaloud-bar__head"><span>Reading accuracy</span><span>${pScore}%</span></div>
              <div class="da-readaloud-bar__track"><div class="da-readaloud-bar__fill" style="width:${pScore}%"></div></div>
            </div>
            <div class="da-readaloud-bar" role="listitem">
              <div class="da-readaloud-bar__head"><span>Fluency</span><span>${fluency}%</span></div>
              <div class="da-readaloud-bar__track"><div class="da-readaloud-bar__fill da-readaloud-bar__fill--fluency" style="width:${fluency}%"></div></div>
            </div>
          </div>
          <div class="da-readaloud-tip">${raIcon('sparkles', 16)}<span>${esc(tip || 'Read in short phrases and keep a steady pace.')}</span></div>
          ${scores.length ? `
            <div class="da-readaloud-words-block">
              <div class="da-readaloud-words-title">Word-by-word feedback</div>
              <div class="da-readaloud-words" role="list" aria-label="Word-by-word feedback">${wordChips}</div>
              <div class="da-readaloud-legend">
                <span class="da-readaloud-legend__item"><span class="da-readaloud-legend__dot da-readaloud-legend__dot--good" aria-hidden="true"></span>Correct</span>
                <span class="da-readaloud-legend__item"><span class="da-readaloud-legend__dot da-readaloud-legend__dot--ok" aria-hidden="true"></span>Near match</span>
                <span class="da-readaloud-legend__item"><span class="da-readaloud-legend__dot da-readaloud-legend__dot--bad" aria-hidden="true"></span>Missed</span>
              </div>
            </div>` : ''}
          <div class="da-readaloud-result-actions">
            <button type="button" class="da-readaloud-btn da-readaloud-btn--primary" id="da-readaloud-read-again">Read again</button>
            <button type="button" class="da-readaloud-btn da-readaloud-btn--ghost" id="da-readaloud-choose-other">Choose another passage</button>
          </div>
        </div>`;
      const readAgain = host.querySelector('#da-readaloud-read-again');
      if (readAgain) readAgain.addEventListener('click', () => {
        if (!isPanelCurrent(session) || submitting) return;
        stopNarration();
        cancelActiveRecording();
        liveTranscript = '';
        micState = (typeof MicUI !== 'undefined' && MicUI && typeof MicUI.supported === 'function' && MicUI.supported()) ? 'idle' : 'unsupported';
        const transcriptEl = rootEl.querySelector('#da-readaloud-transcript');
        if (transcriptEl) transcriptEl.textContent = 'Your speech will appear here as you read.';
        host.innerHTML = '';
        renderMic();
        syncBusyState();
        const micBtn = rootEl.querySelector('#da-readaloud-mic [data-mic-action]');
        if (micBtn) micBtn.focus();
        announce('Ready to read again. Tap the microphone to record.');
      });
      const chooseOther = host.querySelector('#da-readaloud-choose-other');
      if (chooseOther) chooseOther.addEventListener('click', () => {
        if (!isPanelCurrent(session)) return;
        returnToLibrary();
      });
      const card = host.querySelector('#da-readaloud-result-card');
      if (card) { try { card.focus(); } catch (_) {} }
      const xpAnnounce = hasXp ? (xpGain > 0 ? ` Plus ${xpGain} XP.` : ' No XP awarded for this attempt.') : '';
      announce(`Reading scored. ${resultTitle}.${xpAnnounce}`);
    }

    async function submitAttempt(transcript, seconds) {
      if (!isPanelCurrent(session) || submitting) return;
      const passageId = passage._id;
      if (!passageId) {
        micState = 'retry';
        renderMic();
        syncBusyState();
        renderSubmitError('This passage is missing an identifier, so it cannot be scored.', transcript, seconds);
        announce('This passage cannot be scored because it is missing an identifier.');
        return;
      }
      submitting = true;
      micState = 'processing';
      renderMic();
      syncBusyState();
      announce('Scoring your reading.');
      try {
        const speechMetrics = (typeof SpeechInput !== 'undefined' && SpeechInput && SpeechInput.lastSpeechMetrics)
          ? SpeechInput.lastSpeechMetrics
          : undefined;
        const res = await Api.submitReadAloud({ passageId, transcript, seconds, speechMetrics });
        if (!isPanelCurrent(session)) return;
        const attempt = (res && res.attempt && typeof res.attempt === 'object') ? res.attempt : {};
        const rawXp = res ? res.xpGain : undefined;
        const hasXp = rawXp !== undefined && rawXp !== null && rawXp !== '' && Number.isFinite(Number(rawXp));
        const xpGain = hasXp ? Number(rawXp) : null;
        submitting = false;
        micState = 'result';
        renderMic();
        syncBusyState();
        renderResult(attempt, xpGain, hasXp);
        if (hasXp && xpGain > 0 && typeof addStudentXP === 'function') addStudentXP(xpGain);
        const scores = Array.isArray(attempt.wordScores) ? attempt.wordScores : [];
        const missed = scores
          .filter((w) => w && (w.status === 'bad' || w.status === 'ok'))
          .map((w) => w.word)
          .filter((w) => typeof w === 'string' && w.trim());
        if (missed.length && typeof Api.postWeakWordsBulk === 'function') {
          Api.postWeakWordsBulk({ words: missed, source: 'read-aloud' }).catch(() => {});
        }
      } catch (err) {
        if (!isPanelCurrent(session)) return;
        submitting = false;
        micState = 'retry';
        renderMic();
        syncBusyState();
        renderSubmitError((err && err.message) ? String(err.message) : 'The scoring service did not respond.', transcript, seconds);
        announce('Could not score your reading. ' + ((err && err.message) ? String(err.message) : 'Please try again.'));
      }
    }

    renderMic();
    syncBusyState();
    if (scroll) ws.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    if (focus) {
      const titleEl = rootEl.querySelector('#da-readaloud-passage-title');
      if (titleEl) titleEl.focus({ preventScroll: true });
    }
  }

  function onNavigationIntent() {
    if (disposed) return;
    cancelActiveRecording();
    stopNarration();
  }

  const NAV_SELECTOR = 'a[href], [data-dest], [data-view], [data-back-view], [data-hub-back], [data-route], [data-module], .app-nav__item, #chatbot-open-full-btn, #me-signout';
  function onDocumentClickCapture(ev) {
    if (disposed) return;
    const target = ev.target;
    if (!target || !(target instanceof Element)) return;
    if (rootEl && rootEl.contains(target)) {
      if (target.closest('[data-back-view], a[href]')) onNavigationIntent();
      return;
    }
    if (target.closest(NAV_SELECTOR)) onNavigationIntent();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelActiveRecording();
    stopNarration();
    try { document.removeEventListener('click', onDocumentClickCapture, true); } catch (_) {}
    try { window.removeEventListener('popstate', onNavigationIntent); } catch (_) {}
    try { window.removeEventListener('hashchange', onNavigationIntent); } catch (_) {}
    try { window.removeEventListener('pagehide', onNavigationIntent); } catch (_) {}
    try { window.removeEventListener('beforeunload', onNavigationIntent); } catch (_) {}
    if (observer) {
      try { observer.disconnect(); } catch (_) {}
      observer = null;
    }
    if (wrappedSetView && originalSetView && window.setView === wrappedSetView) {
      try { window.setView = originalSetView; } catch (_) {}
    }
    wrappedSetView = null;
    originalSetView = null;
    if (mount._daReadAloudCleanup === dispose) mount._daReadAloudCleanup = null;
  }

  mount._daReadAloudCleanup = dispose;

  // Intercept navigation before app.js setView runs so recording/narration stop
  // before MicUI.stopAll() can flush a late onEnd callback into a submission.
  if (typeof window.setView === 'function') {
    originalSetView = window.setView;
    wrappedSetView = function (...args) {
      const next = originalSetView;
      if (!disposed) dispose();
      return typeof next === 'function' ? next.apply(this, args) : undefined;
    };
    try {
      window.setView = wrappedSetView;
      if (window.setView !== wrappedSetView) {
        wrappedSetView = null;
        originalSetView = null;
      }
    } catch (_) {
      wrappedSetView = null;
      originalSetView = null;
    }
  }

  document.addEventListener('click', onDocumentClickCapture, true);
  window.addEventListener('popstate', onNavigationIntent);
  window.addEventListener('hashchange', onNavigationIntent);
  window.addEventListener('pagehide', onNavigationIntent);
  window.addEventListener('beforeunload', onNavigationIntent);
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(() => {
      if (!rootEl || !document.contains(rootEl)) dispose();
    });
    observer.observe(mount, { childList: true });
  }
  // Paint the skeleton and return promptly: app.js hides its delayed view loader
  // once this render resolves. The pending fetch is guarded by token/session checks,
  // so stale responses after navigation are ignored.
  loadLibrary(initialRefresh).catch(() => {});
};


/* ---------------------------- VOCABULARY ---------------------------- */
VIEW_RENDERERS['vocabulary'] = async (mount) => {
  let currentStep = 1; // 1: Flashcards, 2: Assessment, 3: Speak It, 4: Summary
  let vocabData = null;
  let allWords = [];
  let dailyWords = [];
  let wrongWords = [];
  let sessionXPEarned = 0;
  let quizQuestions = [];
  let assessmentResults = {};
  let _vocabGen = 0;
  let _countdownTimer = null;
  const _mcqInFlight = new Set();
  let _spokenInFlight = false;
  const _nextVocabGen = () => { _vocabGen += 1; return _vocabGen; };
  const _isVocabCurrent = (gen, mnt) => gen === _vocabGen && (!mnt || !mnt.querySelector || !!mnt.querySelector('.da-vocabulary'));
  const _announce = (msg) => { const el = document.getElementById('vocab-live'); if (el) el.textContent = msg; };
  const _clearCountdown = () => { if (_countdownTimer) { clearInterval(_countdownTimer); _countdownTimer = null; } };

  const _entryGen = _nextVocabGen();
  mount.innerHTML = `<div class="da-vocabulary"><div class="card da-vocabulary-loading" role="status" aria-live="polite"><p>Loading your vocabulary words…</p><div class="da-vocabulary-skeleton" aria-hidden="true"></div><div class="da-vocabulary-skeleton da-vocabulary-skeleton--short" aria-hidden="true"></div></div></div>`;

  try {
    const [allRes, dailyRes] = await Promise.all([
      Api.vocab().catch(() => []),
      Api.dailyVocab().catch(() => ({ dailyWords: [], quizQuestions: [] })),
    ]);
    if (!_isVocabCurrent(_entryGen, mount)) return;
    allWords = Array.isArray(allRes) ? allRes : [];
    vocabData = dailyRes || { dailyWords: [], quizQuestions: [] };
    dailyWords = Array.isArray(vocabData.dailyWords) && vocabData.dailyWords.length
      ? vocabData.dailyWords
      : allWords.slice(0, 5);
  } catch (e) {
    allWords = [];
    dailyWords = [];
  }

  function getMasteredCount() {
    return allWords.filter(w => w.mastered).length;
  }

  function renderStepperHTML() {
    const step1Class = currentStep === 1 ? 'current' : (currentStep > 1 ? 'done' : 'upcoming');
    const step2Class = currentStep === 2 ? 'current' : (currentStep > 2 ? 'done' : 'upcoming');
    const step3Class = currentStep === 3 ? 'current' : (currentStep > 3 ? 'done' : 'upcoming');

    return `
      <div class="vocab-stepper-wrap" aria-label="Vocabulary Learning Steps">
        <div class="vocab-step-badge ${step1Class}">
          <span class="step-num">${currentStep > 1 ? '✓' : '1'}</span>
          <span class="step-title">Step 1: Flashcards</span>
        </div>
        <div class="vocab-step-line ${currentStep > 1 ? 'done' : ''}"></div>
        <div class="vocab-step-badge ${step2Class}">
          <span class="step-num">${currentStep > 2 ? '✓' : '2'}</span>
          <span class="step-title">Step 2: Assessment</span>
        </div>
        <div class="vocab-step-line ${currentStep > 2 ? 'done' : ''}"></div>
        <div class="vocab-step-badge ${step3Class}">
          <span class="step-num">${currentStep > 3 ? '✓' : '3'}</span>
          <span class="step-title">Step 3: Speak It</span>
        </div>
      </div>
    `;
  }

  function renderVocabMain() {
    _nextVocabGen();
    _clearCountdown();
    mount.innerHTML = `
    <div class="da-vocabulary">
      <!-- Header -->
      <div class="row" style="margin-bottom:14px;align-items:center">
        <div>
          <div class="section-title" style="margin-bottom:2px">${ICONS.book} Daily Vocabulary</div>
          <div style="font-size:14px;color:var(--cream-dim)">Learn new words, then test yourself.</div>
        </div>
        <div class="spacer"></div>
        <button class="btn btn-ghost btn-sm" id="btn-vocab-weakwords" style="border:1px dashed var(--purple);color:var(--purple);font-size:12px;margin-right:8px" title="Open Weak Words Lab">
          ${ICONS.target} Practice My Weak Words
        </button>
        <span class="pill sprout" style="font-size:12.5px" id="vocab-mastered-pill">${getMasteredCount()} / ${allWords.length} Words Mastered</span>
      </div>

      <!-- Linear Stepper -->
      ${renderStepperHTML()}

      <!-- Step Content Area -->
      <div id="vocab-step-container"></div>
      <div id="vocab-transition-container"></div>
      <span id="vocab-live" class="da-vocabulary-sr-only" aria-live="polite" aria-atomic="true"></span>
    </div>`;

    const weakBtn = $('#btn-vocab-weakwords');
    if (weakBtn) weakBtn.onclick = () => setView('weakwords');

    const container = $('#vocab-step-container');
    if (currentStep === 1) renderStep1Flashcards(container);
    else if (currentStep === 2) renderStep2Assessment(container);
    else if (currentStep === 3) renderStep3Spoken(container);
    else if (currentStep === 4) renderStep4Summary(container);
    _announce('Vocabulary step ' + currentStep + ' of 4');
  }

  // --- STEP 1: Interactive Flashcards Deck ---
  function renderStep1Flashcards(area) {
    if (!dailyWords.length) {
      area.innerHTML = `
        <div class="card empty-state" style="padding:40px;text-align:center">
          <div style="font-size:16px;font-weight:700;margin-bottom:6px">No vocabulary words available right now</div>
          <div style="font-size:13.5px;color:var(--cream-dim);margin-bottom:14px">Click below to refresh today's starter words.</div>
          <button class="btn btn-primary btn-sm" id="reload-daily-vocab-btn">Refresh Words</button>
        </div>
      `;
      $('#reload-daily-vocab-btn').onclick = () => setView('vocabulary');
      return;
    }

    let currentIndex = 0;
    let isFlipped = false;
    const readWordIds = new Set();
    let transitionScheduled = false;

    function renderCardView() {
      const currentWord = dailyWords[currentIndex];
      readWordIds.add(currentWord._id);
      const allRead = readWordIds.size === dailyWords.length;
      const progressPercent = Math.round(((currentIndex + 1) / dailyWords.length) * 100);

      // Auto-open assessment when all cards viewed
      if (allRead && !transitionScheduled) {
        transitionScheduled = true;
        showAutoAssessmentTransition();
      }

      area.innerHTML = `
        <div class="card card-2" style="max-width:680px;margin:0 auto">
          <!-- Card Progress Header -->
          <div class="row gap-sm" style="align-items:center;flex-wrap:wrap;margin-bottom:12px">
            <span class="pill voice" style="font-size:11.5px">Word ${currentIndex + 1} of ${dailyWords.length}</span>
            <span class="pill sprout" style="font-size:11.5px">${readWordIds.size}/${dailyWords.length} Read</span>
            <div class="spacer"></div>
            <span style="font-size:12.5px;color:var(--cream-faint)">Flip card to learn usage</span>
          </div>
          <div style="background:var(--color-border);border-radius:6px;height:6px;overflow:hidden;margin-bottom:16px">
            <div style="background:var(--purple);height:100%;width:${progressPercent}%;transition:width 0.3s ease"></div>
          </div>

          <!-- Main Flashcard Box -->
          <div class="flashcard da-vocabulary-card" id="deck-card-element" tabindex="0" role="button" aria-pressed="${isFlipped}" aria-label="Flashcard for ${esc(currentWord.word)}. ${isFlipped ? 'Showing definition. Activate to show word.' : 'Activate to reveal definition.'}" style="min-height:220px;cursor:pointer;margin-bottom:18px">
            ${renderFlashcardContent(currentWord, isFlipped)}
          </div>

          <!-- Card Controls -->
          <div class="vocab-deck-controls">
            <button class="btn btn-ghost btn-sm" id="deck-prev-btn" ${currentIndex === 0 ? 'disabled' : ''}>⬅️ Previous</button>
            <button class="btn btn-ghost btn-sm" id="deck-flip-btn">🔄 ${isFlipped ? 'Show Word' : 'Flip for Meaning'}</button>
            <button class="btn btn-ghost btn-sm" id="deck-listen-btn">${ICONS.play} Listen</button>
            ${allRead ? `
              <button class="btn btn-primary btn-sm vocab-deck-controls__primary" id="deck-go-assessment-btn" style="font-weight:700">
                ⚡ Start Quiz
              </button>
            ` : `
              <button class="btn btn-primary btn-sm vocab-deck-controls__primary" id="deck-next-btn">Next Word ➡️</button>
            `}
          </div>
        </div>
      `;

      const cardEl = $('#deck-card-element');
      function toggleFlip() {
        isFlipped = !isFlipped;
        const inner = cardEl ? cardEl.querySelector('.flashcard-3d-inner') : null;
        if (inner) {
          inner.classList.toggle('flipped', isFlipped);
        } else if (cardEl) {
          cardEl.innerHTML = renderFlashcardContent(currentWord, isFlipped);
        }
        if (cardEl) cardEl.setAttribute('aria-pressed', String(isFlipped));
        const flipBtn = $('#deck-flip-btn');
        if (flipBtn) flipBtn.innerHTML = `🔄 ${isFlipped ? 'Show Word' : 'Flip for Meaning'}`;
      }

      if (cardEl) {
        cardEl.onclick = toggleFlip;
        cardEl.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleFlip(); } };
      }
      _announce('Word ' + (currentIndex + 1) + ' of ' + dailyWords.length + ': ' + currentWord.word);

      $('#deck-flip-btn').onclick = toggleFlip;

      $('#deck-listen-btn').onclick = () => {
        SpeechOutput.speak(`${currentWord.word}. ${currentWord.meaning}`);
      };

      $('#deck-prev-btn').onclick = () => {
        if (currentIndex > 0) {
          currentIndex--;
          isFlipped = false;
          renderCardView();
        }
      };

      const nextBtn = $('#deck-next-btn');
      if (nextBtn) {
        nextBtn.onclick = () => {
          if (currentIndex < dailyWords.length - 1) {
            currentIndex++;
            isFlipped = false;
            renderCardView();
          }
        };
      }

      const goAssessBtn = $('#deck-go-assessment-btn');
      if (goAssessBtn) {
        goAssessBtn.onclick = () => {
          currentStep = 2;
          renderVocabMain();
        };
      }
    }

    function renderFlashcardContent(w, flipped) {
      return `
        <div class="flashcard-3d-scene ${w.mastered ? 'mastered-leaf-glow' : ''}">
          <div class="flashcard-3d-inner ${flipped ? 'flipped' : ''}">
            <div class="flashcard-face flashcard-front col gap-xs" aria-hidden="${flipped}" style="text-align:center;padding:28px 20px">
              <span class="pill voice" style="align-self:center;font-size:11.5px">${esc(w.partOfSpeech || 'word')}</span>
              <div style="font-size:36px;font-weight:800;letter-spacing:-0.5px;color:var(--color-text);margin:14px 0">${esc(w.word)}</div>
              <div style="font-size:13.5px;color:var(--cream-dim)">Tap card or flip button to reveal definition &amp; example</div>
              ${w.mastered ? '<div class="pill emerald" style="align-self:center;margin-top:10px;font-size:11px">🍃 Mastered Word</div>' : ''}
            </div>
            <div class="flashcard-face flashcard-back col gap-sm" aria-hidden="${!flipped}" style="padding:22px">
              <div class="row gap-xs" style="align-items:center;flex-wrap:wrap">
                <span class="pill voice" style="font-size:11px">${esc(w.partOfSpeech || 'word')}</span>
                <span class="pill sprout" style="font-size:11px">${esc(w.level || 'Intermediate')}</span>
                <div class="spacer"></div>
                ${w.mastered ? `<span class="pill emerald" style="font-size:11px">${ICONS.check} Mastered</span>` : ''}
              </div>
              <div style="font-size:24px;font-weight:800;color:var(--purple);margin:4px 0">${esc(w.word)}</div>
              <div style="font-size:15px;line-height:1.55;color:var(--color-text)"><b>Definition:</b> ${esc(w.meaning)}</div>
              <div style="font-size:14px;line-height:1.5;color:var(--cream-dim);background:var(--panel-2);padding:10px 14px;border-radius:8px;border-left:3px solid var(--purple)">
                <i>"${esc(w.example)}"</i>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function showAutoAssessmentTransition() {
      const container = $('#vocab-transition-container');
      if (!container) return;

      container.innerHTML = `
        <div class="vocab-transition-overlay" id="vocab-transition-modal">
          <div class="vocab-transition-card">
            <div style="font-size:36px">🎉</div>
            <h3 style="font-size:22px;font-weight:800;color:var(--color-text);margin:0">Flashcards complete!</h3>
            <p style="font-size:14.5px;color:var(--cream-dim);line-height:1.55;margin:0">
              Starting your assessment in <b id="vocab-countdown" style="color:var(--purple);font-size:16px">1.5</b>s…
            </p>
            <button class="btn btn-ghost btn-sm" id="skip-vocab-transition-btn" style="color:var(--cream-faint);margin-top:4px">
              Skip for now
            </button>
          </div>
        </div>
      `;

      let timeLeft = 1.5;
      const countEl = $('#vocab-countdown');
      const _cdGen = _vocabGen;
      const interval = setInterval(() => {
        if (!_isVocabCurrent(_cdGen, mount)) { clearInterval(interval); if (_countdownTimer === interval) _countdownTimer = null; return; }
        timeLeft -= 0.5;
        if (countEl) countEl.textContent = timeLeft > 0 ? timeLeft.toFixed(1) : '0';
        if (timeLeft <= 0) {
          clearInterval(interval);
          closeModal();
          currentStep = 2;
          renderVocabMain();
        }
      }, 500);
      _countdownTimer = interval;

      function closeModal() {
        clearInterval(interval);
        if (_countdownTimer === interval) _countdownTimer = null;
        if (container) container.innerHTML = '';
      }

      const skipBtn = $('#skip-vocab-transition-btn');
      if (skipBtn) {
        skipBtn.onclick = () => {
          closeModal();
          toast('You can proceed to Assessment whenever you are ready.', 'voice');
        };
      }
    }

    renderCardView();
  }

  // --- STEP 2: Varied Assessment Quiz ---
  async function renderStep2Assessment(area) {
    const _qGen = _vocabGen;
    area.innerHTML = `
      <div class="card card-2" style="text-align:center;padding:40px;max-width:680px;margin:0 auto">
        <div style="font-size:24px;margin-bottom:10px">⚡ Preparing Assessment Quiz…</div>
        <div style="font-size:14px;color:var(--cream-dim)">Generating varied multi-format questions for your flashcard words.</div>
      </div>
    `;

    if (!quizQuestions.length) {
      try {
        const ids = dailyWords.map(w => w._id);
        const res = await Api.generateVocabQuiz(ids);
        if (!_isVocabCurrent(_qGen, mount)) return;
        quizQuestions = res.quizQuestions || [];
      } catch (e) {
        quizQuestions = [];
      }
    }

    if (!_isVocabCurrent(_qGen, mount)) return;
    if (!quizQuestions.length) {
      area.innerHTML = `
        <div class="card empty-state" style="padding:32px;text-align:center;max-width:680px;margin:0 auto">
          <div>No assessment questions could be generated.</div>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" id="back-to-step1-btn">Back to Flashcards</button>
        </div>
      `;
      $('#back-to-step1-btn').onclick = () => { currentStep = 1; renderVocabMain(); };
      return;
    }

    function renderQuizQuestions() {
      const answeredCount = Object.keys(assessmentResults).length;
      const totalCount = quizQuestions.length;
      const isAllAnswered = answeredCount === totalCount;
      const correctCount = Object.values(assessmentResults).filter(r => r.isCorrect).length;

      area.innerHTML = `
        <div class="col gap-md" style="max-width:680px;margin:0 auto">
          <!-- Quiz Progress Banner -->
          <div class="card card-2" style="border:1px solid var(--amber)">
            <div class="row gap-sm" style="align-items:center;margin-bottom:6px">
              <div style="font-size:16px;font-weight:700;color:var(--amber)">⚡ Step 2: Varied Assessment Quiz</div>
              <div class="spacer"></div>
              <span class="pill sprout" style="font-size:12px;font-weight:700">+10 XP per Correct Answer</span>
            </div>
            <div style="font-size:13.5px;color:var(--cream-dim);margin-bottom:10px">
              ${answeredCount} of ${totalCount} Questions Answered
            </div>
            <div style="background:var(--color-border);border-radius:6px;height:6px;overflow:hidden">
              <div style="background:var(--amber);height:100%;width:${Math.round((answeredCount / totalCount) * 100)}%;transition:width 0.3s ease"></div>
            </div>
          </div>

          <!-- All Answered Celebration Card -->
          ${isAllAnswered ? `
            <div class="card card-2" style="text-align:center;padding:24px;border:1px solid var(--color-success);background:var(--color-success-soft)">
              <div style="font-size:32px;margin-bottom:6px">🎉</div>
              <h3 style="font-size:20px;color:var(--color-text);margin-bottom:6px">
                Assessment Score: ${correctCount} / ${totalCount} Correct (${Math.round((correctCount / totalCount) * 100)}%)
              </h3>
              <div class="pill sprout" style="font-size:14px;padding:6px 16px;margin-bottom:14px">
                +${sessionXPEarned} XP Earned
              </div>
              <div class="row gap-sm" style="justify-content:center">
                <button class="btn btn-primary" id="proceed-to-step3-btn" style="font-weight:700">
                  ➡️ Continue to Step 3: Speak It (+15 XP)
                </button>
              </div>
            </div>
          ` : ''}

          <!-- Questions List -->
          <div class="col gap-md">
            ${quizQuestions.map((q, qIdx) => {
              const res = assessmentResults[qIdx];
              return `
                <div class="card card-2" id="vqa-card-${qIdx}">
                  <div class="row gap-sm" style="margin-bottom:8px;align-items:center">
                    <span class="pill voice" style="font-size:11px;font-weight:700">${esc(q.typeLabel || 'Question')}</span>
                    <span class="pill sprout" style="font-size:11px">+10 XP</span>
                    <div class="spacer"></div>
                    <span style="font-size:12px;color:var(--cream-dim)">Question ${qIdx + 1} of ${totalCount}</span>
                  </div>

                  <h3 style="font-size:17px;margin-bottom:12px;color:var(--color-text);line-height:1.45">
                    ${esc(q.prompt).replace(/\n/g, '<br>')}
                  </h3>

                  <div class="col gap-xs">
                    ${q.options.map((opt, oIdx) => {
                      let optStyle = 'text-align:left;justify-content:flex-start;padding:12px 14px;border:1px solid var(--line);font-size:14px;border-radius:10px';
                      if (res) {
                        if (oIdx === q.correctIndex) {
                          optStyle += ';border:2px solid var(--color-success);background:var(--color-success-soft);color:var(--color-success-text);font-weight:700';
                        } else if (res.selectedIdx === oIdx && !res.isCorrect) {
                          optStyle += ';border:2px solid var(--color-error);background:var(--color-error-soft);color:var(--color-error-text)';
                        }
                      }
                      return `
                        <button class="btn btn-ghost" style="${optStyle}" data-qidx="${qIdx}" data-oidx="${oIdx}" ${res ? 'disabled' : ''}>
                          <span style="font-weight:700;margin-right:8px;color:var(--cream-dim)">${['A', 'B', 'C', 'D'][oIdx] || oIdx + 1}.</span>
                          <span>${esc(opt)}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>

                  <!-- Explanation -->
                  <div id="vqa-feedback-${qIdx}" style="margin-top:10px" role="status" aria-live="polite">
                    ${res ? `
                      <div class="pill ${res.isCorrect ? 'sprout' : 'coral'}" style="font-size:13px;display:inline-flex;align-items:center;gap:6px">
                        ${res.isCorrect ? '✔ Correct!' : '✖ Incorrect.'} ${esc(res.explanation || q.explanation)}
                      </div>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      // Attach option click handlers
      area.querySelectorAll('[data-qidx]').forEach((btn) => {
        btn.onclick = async () => {
          const qIdx = parseInt(btn.dataset.qidx, 10);
          const oIdx = parseInt(btn.dataset.oidx, 10);
          if (assessmentResults[qIdx] || _mcqInFlight.has(qIdx)) return;
          _mcqInFlight.add(qIdx);
          const _qBtns = Array.from(area.querySelectorAll(`[data-qidx="${qIdx}"]`));
          _qBtns.forEach((b) => { b.disabled = true; });

          const q = quizQuestions[qIdx];
          const selectedOpt = q.options[oIdx];

          try {
            const res = await Api.submitVocabAssessment({
              wordId: q.wordId,
              selectedIndex: oIdx,
              correctIndex: q.correctIndex,
              selectedOption: selectedOpt,
              explanation: q.explanation,
            });

            const isCorrect = res.isCorrect;
            const xp = res.xpEarned || (isCorrect ? 10 : 0);
            if (isCorrect) {
              sessionXPEarned += xp;
              addStudentXP(xp);
              toast(`Correct! +${xp} XP`, 'sprout');
            } else {
              if (q.word) wrongWords.push(q.word);
            }

            assessmentResults[qIdx] = {
              selectedIdx: oIdx,
              isCorrect,
              xpEarned: xp,
              explanation: q.explanation || res.explanation,
            };

            const masteredPill = $('#vocab-mastered-pill');
            if (masteredPill && res.masteredCount !== undefined) {
              masteredPill.textContent = `${res.masteredCount} / ${allWords.length} Words Mastered`;
            }

            _mcqInFlight.delete(qIdx);
            if (_isVocabCurrent(_qGen, mount)) renderQuizQuestions();
            _announce(assessmentResults[qIdx] ? (assessmentResults[qIdx].isCorrect ? 'Correct answer.' : 'Incorrect answer.') : 'Answer recorded.');
          } catch (err) {
            _mcqInFlight.delete(qIdx);
            _qBtns.forEach((b) => { if (b.isConnected && !assessmentResults[qIdx]) b.disabled = false; });
            apiError(err);
          }
        };
      });

      const proceedBtn = $('#proceed-to-step3-btn');
      if (proceedBtn) {
        proceedBtn.onclick = () => {
          currentStep = 3;
          renderVocabMain();
        };
      }
    }

    renderQuizQuestions();
  }

  // --- STEP 3: Spoken Usage AI ---
  function renderStep3Spoken(area) {
    // Focus on words answered incorrectly, or the 2 hardest words
    const uniqueWrongWords = [...new Set(wrongWords)];
    let targetWords = [];
    if (uniqueWrongWords.length) {
      targetWords = dailyWords.filter(w => uniqueWrongWords.includes(w.word));
    }
    if (!targetWords.length) {
      targetWords = dailyWords.slice(-2);
    }

    let wordIdx = 0;

    function renderSpokenCard() {
      const w = targetWords[wordIdx];
      area.innerHTML = `
        <div class="card card-2" style="max-width:680px;margin:0 auto">
          <div class="row gap-xs" style="margin-bottom:12px;align-items:center">
            <span class="pill voice">${esc(w.partOfSpeech || 'noun')}</span>
            <span class="pill sprout">${esc(w.level || 'Intermediate')}</span>
            <div class="spacer"></div>
            <span style="font-size:12.5px;color:var(--cream-dim)">Spoken Challenge ${wordIdx + 1} of ${targetWords.length}</span>
          </div>

          <h2 style="font-size:26px;color:var(--color-text);margin-bottom:6px">${esc(w.word)}</h2>
          <p style="font-size:14.5px;color:var(--color-text);margin-bottom:14px"><b>Meaning:</b> ${esc(w.meaning)}</p>

          <div class="passage-box" style="margin-bottom:16px">
            <div class="eyebrow" style="margin-bottom:4px">🎯 Speaking Task</div>
            Speak an original, natural English sentence aloud using the word "<b>${esc(w.word)}</b>".
          </div>

          <div class="row gap-md" style="margin-top:14px">
            <button class="rec-btn" id="spoken-rec-btn">${ICONS.mic}</button>
            <div class="col" style="flex:1">
              <div id="spoken-rec-status" style="font-weight:700;font-size:14.5px" role="status" aria-live="polite">Tap mic to speak your sentence</div>
              <div id="spoken-rec-transcript" style="font-size:13.5px;color:var(--cream-dim);margin-top:4px"></div>
            </div>
          </div>
          <div id="spoken-rec-result" style="margin-top:14px" role="status" aria-live="polite"></div>

          <!-- Bottom Actions -->
          <div class="row gap-sm" style="margin-top:20px;border-top:1px solid var(--line);padding-top:16px;align-items:center">
            <button class="btn btn-ghost btn-sm" id="spoken-prev-btn" ${wordIdx === 0 ? 'disabled' : ''}>⬅️ Previous</button>
            ${wordIdx < targetWords.length - 1 ? `
              <button class="btn btn-ghost btn-sm" id="spoken-next-btn">Next Word ➡️</button>
            ` : ''}
            <div class="spacer"></div>
            <button class="btn btn-primary" id="finish-vocab-flow-btn" style="font-weight:700">
              🏁 Finish Vocabulary Flow
            </button>
          </div>
        </div>
      `;

      const prevBtn = $('#spoken-prev-btn');
      if (prevBtn) prevBtn.onclick = () => { if (wordIdx > 0) { wordIdx--; renderSpokenCard(); } };
      const nextBtn = $('#spoken-next-btn');
      if (nextBtn) nextBtn.onclick = () => { if (wordIdx < targetWords.length - 1) { wordIdx++; renderSpokenCard(); } };

      const finishBtn = $('#finish-vocab-flow-btn');
      if (finishBtn) {
        finishBtn.onclick = () => {
          currentStep = 4;
          renderVocabMain();
        };
      }

      const recBtn = $('#spoken-rec-btn');
      if (recBtn) {
        recBtn.onclick = () => {
          if (_spokenInFlight) return;
          if (!SpeechInput.supported) { toast('Speech recognition not supported in browser.', 'coral'); return; }
          if (!SpeechInput.listening) {
            recBtn.classList.add('on');
            $('#spoken-rec-status').textContent = 'Listening…';
            SpeechInput.start({
              onResult: ({ final, interim }) => { $('#spoken-rec-transcript').textContent = (final + ' ' + interim).trim(); },
              onEnd: async (finalTranscript) => {
                recBtn.classList.remove('on');
                if (_spokenInFlight) return;
                if (!finalTranscript) { $('#spoken-rec-status').textContent = 'No speech captured — try again'; return; }
                _spokenInFlight = true;
                recBtn.disabled = true;
                $('#spoken-rec-status').textContent = 'Evaluating with AI…';
                try {
                  const res = await Api.submitVocabAssessment({ wordId: w._id, answerType: 'spoken', spokenSentence: finalTranscript });
                  const xp = res.xpEarned || (res.isCorrect ? 15 : 0);
                  if (res.isCorrect) {
                    sessionXPEarned += xp;
                    addStudentXP(xp);
                  }
                  $('#spoken-rec-result').innerHTML = `
                    <div class="pill ${res.isCorrect ? 'sprout' : 'coral'}" style="font-size:13.5px">
                      ${res.isCorrect ? '✔ Passed!' : '⚠️ Needs Practice'} (Score: ${res.score || 80}/100, +${xp} XP)
                    </div>
                    <div style="font-size:13.5px;color:var(--color-text);margin-top:8px">${esc(res.feedback || 'Good sentence structure.')}</div>
                  `;
                  $('#spoken-rec-status').textContent = 'Done!';
                  _announce(res.isCorrect ? 'Spoken answer passed.' : 'Spoken answer needs practice.');
                } catch (err) { apiError(err); } finally { _spokenInFlight = false; if (recBtn.isConnected) recBtn.disabled = false; }
              },
              onError: (e) => { recBtn.classList.remove('on'); $('#spoken-rec-status').textContent = 'Mic error: ' + e; }
            });
          } else SpeechInput.stop();
        };
      }
    }

    renderSpokenCard();
  }

  // --- STEP 4: Summary Screen ---
  function renderStep4Summary(area) {
    const uniqueWrongWords = [...new Set(wrongWords)];
    area.innerHTML = `
      <div class="card card-2" style="max-width:680px;margin:0 auto;text-align:center;padding:36px 24px">
        <div style="font-size:48px;margin-bottom:12px">🏆</div>
        <h2 style="font-size:26px;font-weight:800;color:var(--color-text);margin-bottom:8px">Vocabulary Session Complete!</h2>
        <p style="font-size:14.5px;color:var(--cream-dim);line-height:1.6;margin-bottom:20px">
          You practiced today's vocabulary set across flashcards, varied retention assessments, and spoken sentence usage.
        </p>

        <div class="grid grid-2 gap-sm" style="margin-bottom:24px">
          <div class="card" style="background:var(--panel-2);text-align:center;padding:16px">
            <div class="eyebrow">Session XP Earned</div>
            <div style="font-size:28px;font-weight:800;color:var(--purple);margin-top:4px">+${sessionXPEarned} XP</div>
          </div>
          <div class="card" style="background:var(--panel-2);text-align:center;padding:16px">
            <div class="eyebrow">Words Mastered</div>
            <div style="font-size:28px;font-weight:800;color:var(--emerald);margin-top:4px">${getMasteredCount()} / ${allWords.length}</div>
          </div>
        </div>

        ${uniqueWrongWords.length ? `
          <div class="card" style="background:var(--panel-2);text-align:left;margin-bottom:24px;border-left:3px solid var(--coral)">
            <div class="eyebrow" style="color:var(--coral);margin-bottom:6px">📝 Words to Revise</div>
            <div class="row gap-xs" style="flex-wrap:wrap">
              ${uniqueWrongWords.map(w => `<span class="pill coral">${esc(w)}</span>`).join('')}
            </div>
          </div>
        ` : `
          <div class="pill sprout" style="font-size:14px;padding:8px 18px;margin-bottom:24px">
            🌟 Perfect retention across all words!
          </div>
        `}

        <div class="row gap-sm" style="justify-content:center">
          <button class="btn btn-ghost" id="vocab-restart-btn">🔄 Review Deck</button>
          <button class="btn btn-primary" id="vocab-goto-dashboard-btn">Go to Dashboard ➡️</button>
        </div>
      </div>
    `;

    $('#vocab-restart-btn').onclick = () => {
      _clearCountdown();
      currentStep = 1;
      assessmentResults = {};
      quizQuestions = [];
      sessionXPEarned = 0;
      wrongWords = [];
      renderVocabMain();
    };

    $('#vocab-goto-dashboard-btn').onclick = () => {
      setView('dashboard');
    };
  }

  renderVocabMain();
};

/* ---------------------------- PEER & GD PRACTICE ---------------------------- */
VIEW_RENDERERS['peer'] = async (mount) => {
  let activeSession = null;
  let activeGdRoom = null;
  let pollInterval = null;
  let peerQueueNudgeTimer = null;
  let gdCountdownTimer = null;
  let currentPeerTab = 'gd'; // 'gd' | '1-on-1'
  let currentGdFilter = 'active'; // 'active' | 'completed'

  function clearPeerTimers() {
    if (pollInterval) {
      clearInterval(pollInterval);
      clearTimeout(pollInterval);
      pollInterval = null;
    }
    if (peerQueueNudgeTimer) {
      clearTimeout(peerQueueNudgeTimer);
      peerQueueNudgeTimer = null;
    }
    if (gdCountdownTimer) {
      clearInterval(gdCountdownTimer);
      gdCountdownTimer = null;
    }
  }

  async function renderPeerMain() {
    clearPeerTimers();

    const [sessionsRes, gdRoomsRes] = await Promise.all([
      Api.myPeerSessions().catch(() => []),
      Api.getGdRooms().catch(() => [])
    ]);

    const sessions = Array.isArray(sessionsRes) ? sessionsRes : [];
    const gdRooms = Array.isArray(gdRoomsRes) ? gdRoomsRes : [];
    const activeGdRooms = gdRooms
      .filter((r) => r.status !== 'COMPLETED')
      .sort((a, b) => (a.status === 'IN_PROGRESS' ? -1 : 1) - (b.status === 'IN_PROGRESS' ? -1 : 1));
    const completedGdRooms = gdRooms.filter((r) => r.status === 'COMPLETED');

    function renderGdRoomCard(r) {
      const currentCount = r.participants?.length || 0;
      const maxCount = Math.max(1, Number(r.maxStudents) || 1);
      const seatPct = Math.min(100, Math.round((currentCount / maxCount) * 100));
      const isFull = currentCount >= maxCount;
      const userJoined = (r.participants || []).some((p) => (p._id || p) === (S.user?._id || S.user?.id));
      const hostName = r.teacher?.name || 'Teacher';
      const targetMin = r.targetDurationMinutes || 5;

      let statusCls = 'is-lobby';
      let statusLabel = 'Lobby open';
      let fillCls = isFull ? 'is-full' : '';
      if (r.status === 'IN_PROGRESS') {
        statusCls = 'is-live';
        statusLabel = 'Live now';
        fillCls = 'is-live';
      } else if (r.status === 'COMPLETED') {
        statusCls = 'is-done';
        statusLabel = 'Completed';
        fillCls = '';
      }

      const actionHtml = r.status === 'COMPLETED'
        ? `<button type="button" class="peer-action-btn is-report" data-gd-report="${r._id}">View report</button>`
        : userJoined
          ? `<button type="button" class="peer-action-btn is-enter btn-action" data-gd-enter="${r._id}">Enter room</button>`
          : `<button type="button" class="peer-action-btn" data-gd-join="${r._id}" ${isFull ? 'disabled' : ''}>${isFull ? 'Room full' : 'Join lobby'}</button>`;

      return `
        <article class="peer-room-row">
          <div>
            <div class="peer-room-status ${statusCls}"><span class="peer-status-dot" aria-hidden="true"></span>${statusLabel}</div>
            <h3 class="peer-room-topic">${esc(r.topic)}</h3>
            <div class="peer-room-meta">Hosted by ${esc(hostName)}, ${targetMin} min target</div>
          </div>
          <div class="peer-seats" aria-label="${currentCount} of ${maxCount} seats filled">
            <div class="peer-seats-label">${currentCount} of ${maxCount} seats</div>
            <div class="peer-seats-track"><div class="peer-seats-fill ${fillCls}" style="width:${seatPct}%"></div></div>
          </div>
          <div>${actionHtml}</div>
        </article>
      `;
    }

    mount.innerHTML = `
      <div class="peer-shell">
        <header class="peer-topbar">
          <div>
            <h2 class="peer-title">Peer Practice</h2>
            <div class="peer-subtitle">Teacher-led group discussions and voice-masked 1-on-1 speaking pairs</div>
          </div>
          <div class="peer-segmented" role="tablist" aria-label="Peer practice mode">
            <button class="peer-seg-btn ${currentPeerTab === 'gd' ? 'active' : ''}" id="peer-tab-gd" type="button" role="tab" aria-selected="${currentPeerTab === 'gd'}">Group rooms (${gdRooms.length})</button>
            <button class="peer-seg-btn ${currentPeerTab === '1-on-1' ? 'active' : ''}" id="peer-tab-1on1" type="button" role="tab" aria-selected="${currentPeerTab === '1-on-1'}">1-on-1 duels</button>
          </div>
        </header>

        <section id="peer-gd-section" style="${currentPeerTab === 'gd' ? '' : 'display:none;'}">
          <div class="peer-filter-bar">
            <div class="peer-tabs" role="tablist" aria-label="Group discussion status">
              <button class="peer-tab-btn ${currentGdFilter === 'active' ? 'active' : ''}" id="gd-filter-active" type="button" role="tab" aria-selected="${currentGdFilter === 'active'}">Active (${activeGdRooms.length})</button>
              <button class="peer-tab-btn ${currentGdFilter === 'completed' ? 'active' : ''}" id="gd-filter-completed" type="button" role="tab" aria-selected="${currentGdFilter === 'completed'}">Completed (${completedGdRooms.length})</button>
            </div>
            <button class="peer-ghost-btn" id="refresh-gd-rooms-btn" type="button">Refresh</button>
          </div>

          <div id="gd-active-pane" style="${currentGdFilter === 'active' ? '' : 'display:none;'}">
            ${activeGdRooms.length ? `
              <div class="peer-room-list" id="gd-active-rooms-container">
                ${activeGdRooms.map(renderGdRoomCard).join('')}
              </div>
            ` : `<div class="peer-empty">No open or live discussion rooms right now. Ask your teacher to start a session, or switch to Completed for past reports.</div>`}
          </div>

          <div id="gd-completed-pane" style="${currentGdFilter === 'completed' ? '' : 'display:none;'}">
            ${completedGdRooms.length ? `
              <div class="peer-room-list" id="gd-completed-rooms-container">
                ${completedGdRooms.map(renderGdRoomCard).join('')}
              </div>
            ` : `<div class="peer-empty">No completed group discussions yet. Past room reports appear here once a session ends.</div>`}
          </div>
        </section>

        <section id="peer-1on1-section" style="${currentPeerTab === '1-on-1' ? '' : 'display:none;'}">
          <div class="peer-duel-grid" id="peer-1on1-grid" style="margin-bottom:20px">
            <div class="peer-duel-panel" id="peer-match-card">
              <div>
                <h3 class="peer-panel-heading">Start a 1-on-1 speaking duel</h3>
                <p class="peer-panel-note">Practice spontaneous conversation with voice masking turned on automatically.</p>
              </div>
              <div>
                <label class="peer-field-label" for="peer-topic-select">Topic</label>
                <select id="peer-topic-select" class="peer-select" aria-label="Peer practice topic">
                  <option value="Everyday Life &amp; Personal Hobbies">Everyday life and hobbies</option>
                  <option value="Campus Life &amp; Student Activities">Campus life and activities</option>
                  <option value="Placement Interview Practice">Placement interview mock Q&amp;A</option>
                  <option value="General Free Speech">Open conversation</option>
                </select>
              </div>
              <div class="peer-btn-row">
                <button class="peer-action-btn" id="start-peer-btn" type="button">Match with classmate</button>
                <button class="peer-secondary-btn" id="start-peer-ai-btn" type="button">Duel AI partner</button>
              </div>
            </div>

            <aside class="peer-history-rail" aria-label="Recent peer duels">
              <h3 class="peer-panel-heading" style="font-size:15px">Recent duels</h3>
              ${sessions && sessions.length ? `
                <div class="peer-history-list">
                  ${sessions.map(s => `
                    <div class="peer-history-row">
                      <div style="min-width:0;flex:1">
                        <div class="peer-history-topic">${esc(s.topic || 'Peer Practice Duel')}</div>
                        <div class="peer-history-meta">
                          ${s.mode === 'ai_sparring' ? 'AI partner' : 'Classmate'}, ${(s.turns || []).length} turns, ${s.durationSeconds || 0}s${s.myXpEarned ? `, +${s.myXpEarned} XP` : ''}
                        </div>
                      </div>
                      ${s.evaluation && s.evaluation.overall != null
                        ? `<span class="peer-history-score">${s.evaluation.overall}%</span>`
                        : `<span class="peer-history-status">${esc(s.status || 'completed')}</span>`
                      }
                    </div>
                  `).join('')}
                </div>
              ` : `<div class="peer-empty" style="padding:12px 0">No duels yet. Match with a classmate or start an AI session to begin.</div>`}
            </aside>
          </div>

          <div id="peer-room-area"></div>
        </section>
      </div>
    `;

    // Tab toggle logic
    const tabGd = $('#peer-tab-gd');
    const tab1on1 = $('#peer-tab-1on1');
    const gdSection = $('#peer-gd-section');
    const on1Section = $('#peer-1on1-section');

    function switchTab(target) {
      currentPeerTab = target;
      tabGd?.classList.toggle('active', target === 'gd');
      tabGd?.setAttribute('aria-selected', String(target === 'gd'));
      tab1on1?.classList.toggle('active', target === '1-on-1');
      tab1on1?.setAttribute('aria-selected', String(target === '1-on-1'));
      if (gdSection) gdSection.style.display = target === 'gd' ? 'block' : 'none';
      if (on1Section) on1Section.style.display = target === '1-on-1' ? 'block' : 'none';
    }

    if (tabGd) tabGd.onclick = () => switchTab('gd');
    if (tab1on1) tab1on1.onclick = () => switchTab('1-on-1');

    // GD Active / Completed filter toggle
    const gdFilterActive = $('#gd-filter-active');
    const gdFilterCompleted = $('#gd-filter-completed');
    const gdActivePane = $('#gd-active-pane');
    const gdCompletedPane = $('#gd-completed-pane');

    function switchGdFilter(filter) {
      currentGdFilter = filter;
      gdFilterActive?.classList.toggle('active', filter === 'active');
      gdFilterActive?.setAttribute('aria-selected', String(filter === 'active'));
      gdFilterCompleted?.classList.toggle('active', filter === 'completed');
      gdFilterCompleted?.setAttribute('aria-selected', String(filter === 'completed'));
      if (gdActivePane) gdActivePane.style.display = filter === 'active' ? 'block' : 'none';
      if (gdCompletedPane) gdCompletedPane.style.display = filter === 'completed' ? 'block' : 'none';
    }

    if (gdFilterActive) gdFilterActive.onclick = () => switchGdFilter('active');
    if (gdFilterCompleted) gdFilterCompleted.onclick = () => switchGdFilter('completed');

    // Attach Refresh & GD Action Listeners
    const refreshBtn = $('#refresh-gd-rooms-btn');
    if (refreshBtn) refreshBtn.onclick = () => renderPeerMain();

    mount.querySelectorAll('[data-gd-join], [data-gd-enter]').forEach((btn) => {
      btn.onclick = async () => {
        const roomId = btn.dataset.gdJoin || btn.dataset.gdEnter;
        try {
          const room = await Api.joinGdRoom(roomId);
          toast(`Joined GD Room Lobby: "${room.topic}"`, 'sprout');
          openGdLobbyOrRoom(room);
        } catch (err) {
          apiError(err);
        }
      };
    });

    mount.querySelectorAll('[data-gd-report]').forEach((btn) => {
      btn.onclick = async () => {
        try {
          const room = await Api.getGdReport(btn.dataset.gdReport);
          renderStudentGdReport(room);
        } catch (err) {
          apiError(err);
        }
      };
    });

    // 1-on-1 Match (Real Classmate Polling + Instant AI Sparring Duel)
    const startBtn = $('#start-peer-btn');
    const startAiBtn = $('#start-peer-ai-btn');
    const matchCard = $('#peer-match-card');

    if (startAiBtn) {
      startAiBtn.onclick = async () => {
        const topic = $('#peer-topic-select').value;
        startAiBtn.disabled = true;
        if (startBtn) startBtn.disabled = true;
        try {
          const res = await Api.joinPeerQueue(topic, 'ai_sparring');
          if (res.session) openPeerRoom(res.session, topic);
        } catch (err) {
          apiError(err);
          renderPeerMain();
        }
      };
    }

    if (startBtn) {
      startBtn.onclick = async () => {
        const topic = $('#peer-topic-select').value;
        startBtn.disabled = true;
        if (startAiBtn) startAiBtn.disabled = true;
        matchCard.innerHTML = `
          <div class="peer-waiting">
            <h3 class="peer-waiting-title">Searching for an online classmate…</h3>
            <div class="peer-waiting-sub">Topic: ${esc(topic)}. Voice masking turns on once paired.</div>
            <div id="peer-queue-nudge" class="peer-queue-nudge" style="display:none" role="status" aria-live="polite">
              Still waiting after 15s — no classmates in queue yet. You can keep waiting or jump straight into an AI sparring duel.
            </div>
            <div class="peer-btn-row" style="margin-top:8px">
              <button class="peer-action-btn" id="switch-peer-ai-btn" type="button">Duel AI partner instead</button>
              <button class="peer-secondary-btn" id="cancel-queue-btn" type="button">Cancel</button>
            </div>
          </div>
        `;
        if (peerQueueNudgeTimer) { clearTimeout(peerQueueNudgeTimer); peerQueueNudgeTimer = null; }
        peerQueueNudgeTimer = setTimeout(() => {
          const nudge = document.getElementById('peer-queue-nudge');
          if (nudge && document.getElementById('cancel-queue-btn')) {
            nudge.style.display = 'block';
          }
        }, 15000);
        $('#cancel-queue-btn').onclick = async () => {
          clearPeerTimers();
          try { await Api.leavePeerQueue(); } catch (e) {}
          renderPeerMain();
        };
        $('#switch-peer-ai-btn').onclick = async () => {
          clearPeerTimers();
          try {
            const aiRes = await Api.switchPeerQueueToAi(topic);
            if (aiRes.session) openPeerRoom(aiRes.session, topic);
          } catch (err) {
            apiError(err);
            renderPeerMain();
          }
        };

        try {
          const res = await Api.joinPeerQueue(topic, 'human');
          if (res.matched && res.session) {
            clearPeerTimers();
            openPeerRoom(res.session, topic);
          } else {
            pollInterval = setInterval(async () => {
              if (!document.getElementById('cancel-queue-btn')) {
                clearPeerTimers();
                return;
              }
              try {
                const statusRes = await Api.peerQueueStatus();
                if (statusRes.matched && statusRes.session) {
                  clearPeerTimers();
                  toast('Matched with an anonymized classmate!', 'sprout');
                  openPeerRoom(statusRes.session, statusRes.session.topic || topic);
                }
              } catch (_e) {}
            }, 1500);
          }
        } catch (err) {
          clearPeerTimers();
          apiError(err);
          renderPeerMain();
        }
      };
    }
  }

  function openGdLobbyOrRoom(room) {
    activeGdRoom = room;
    if (room.status === 'LOBBY') {
      renderGdLobbyView(mount, room);
    } else if (room.status === 'IN_PROGRESS') {
      renderGdActiveRoomView(mount, room);
    } else if (room.status === 'COMPLETED') {
      renderStudentGdReport(room);
    }
  }

  function renderGdLobbyView(container, room) {
    clearPeerTimers();
    const participants = room.participants || [];
    const maxCount = Math.max(1, Number(room.maxStudents) || 1);
    const seatPct = Math.min(100, Math.round((participants.length / maxCount) * 100));
    const myId = S.user?._id || S.user?.id;

    container.innerHTML = `
      <div class="peer-shell" style="max-width:980px">
        <div class="peer-subbar">
          <button type="button" class="peer-back-btn" id="leave-gd-lobby-btn">&larr; Leave lobby</button>
          <div class="peer-subbar-right">
            <span class="peer-room-status is-lobby" style="margin:0"><span class="peer-status-dot" aria-hidden="true"></span>Lobby open</span>
          </div>
        </div>

        <div class="peer-room-grid">
          <div class="peer-room-main">
            <div>
              <h2 class="peer-hero-topic">${esc(room.topic)}</h2>
              <div class="peer-room-meta" style="margin-top:8px">
                Hosted by ${esc(room.teacher?.name || 'Teacher')}, ${room.targetDurationMinutes || 5} min target
              </div>
            </div>

            <div class="peer-lobby-status-panel">
              <div class="row" style="align-items:center;gap:10px;flex-wrap:wrap">
                <span class="peer-waiting-dot" aria-hidden="true"></span>
                <strong style="font-size:14.5px;color:var(--color-text)">Waiting for your teacher to start the discussion</strong>
              </div>
              <div class="peer-seats" aria-label="${participants.length} of ${maxCount} seats filled">
                <div class="peer-seats-label">${participants.length} of ${maxCount} seats filled</div>
                <div class="peer-seats-track"><div class="peer-seats-fill ${participants.length >= maxCount ? 'is-full' : ''}" style="width:${seatPct}%"></div></div>
              </div>
            </div>

            <div class="peer-prep-note">
              Jot down two or three short points on this topic while you wait so you can open cleanly once the room goes live.
            </div>
          </div>

          <aside class="peer-roster" aria-label="Participants in lobby">
            <h3 class="peer-roster-heading">In the lobby (${participants.length})</h3>
            ${participants.length ? `
              <div class="peer-roster-list">
                ${participants.map((p) => {
                  const isMe = (p._id || p) === myId;
                  return `
                    <div class="peer-roster-item ${isMe ? 'is-me' : ''}">
                      ${avatarHTML(p.name || 'Student', 28)}
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name || 'Student')}${isMe ? ' (you)' : ''}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `<div style="font-size:13px;color:var(--color-text-muted)">Waiting for students to join.</div>`}
          </aside>
        </div>
      </div>
    `;

    $('#leave-gd-lobby-btn').onclick = async () => {
      if (pollInterval) clearInterval(pollInterval);
      try { await Api.leaveGdRoom(room._id); } catch (e) {}
      renderPeerMain();
    };

    // Poll room status every 2.5s to transition when teacher starts
    pollInterval = setInterval(async () => {
      try {
        const fresh = await Api.getGdRoom(room._id);
        if (fresh.status === 'IN_PROGRESS') {
          clearInterval(pollInterval);
          pollInterval = null;
          toast('Teacher started the Group Discussion! Entering room now...', 'sprout');
          renderGdActiveRoomView(container, fresh);
        } else if (fresh.participants?.length !== room.participants?.length) {
          room = fresh;
          renderGdLobbyView(container, room);
        }
      } catch (e) {}
    }, 2500);
  }

  function renderGdActiveRoomView(area, room) {
    clearPeerTimers();
    const container = area || mount;
    const participants = room.participants || [];
    const myId = S.user?._id || S.user?.id;
    let lastRenderedTranscriptCount = 0;

    container.innerHTML = `
      <div class="peer-shell" style="max-width:1080px">
        <div class="peer-subbar">
          <button type="button" class="peer-back-btn" id="gd-back-rooms-btn">&larr; Back to rooms</button>
          <div class="peer-subbar-right">
            <span class="peer-room-status is-live" style="margin:0"><span class="peer-status-dot" aria-hidden="true"></span>Live now</span>
            <span id="gd-countdown" class="peer-gd-timer" aria-live="off"></span>
            <span style="font-size:12.5px;color:var(--color-text-muted)">Ends when your teacher closes the room</span>
          </div>
        </div>

        <div class="peer-room-grid">
          <div class="peer-room-main" style="gap:14px">
            <div>
              <h2 class="peer-hero-topic" style="font-size:clamp(20px, 2.2vw, 26px)">${esc(room.topic)}</h2>
              <div class="peer-room-meta" style="margin-top:4px">
                Hosted by ${esc(room.teacher?.name || 'Teacher')}, ${room.targetDurationMinutes || 5} min target
              </div>
            </div>

            <div>
              <div class="peer-transcript-head">
                <h3 class="peer-roster-heading">Live transcript</h3>
                <span id="gd-point-count" class="peer-transcript-count">
                  ${(room.transcripts || []).length} point${(room.transcripts || []).length === 1 ? '' : 's'}
                </span>
              </div>
              <div class="peer-transcript-wrap">
                <div id="gd-transcript-feed" class="peer-transcript-feed" aria-live="polite"></div>
                <button type="button" id="gd-new-point-btn" class="peer-new-point-btn" hidden>&#8595; New point</button>
              </div>
            </div>

            <div id="gd-floor-banner" class="peer-floor-banner" style="display:none" aria-live="polite"></div>
            <div id="gd-retry-box" class="peer-retry-box" style="display:none" role="alert"></div>

            <div class="peer-mic-dock">
              <button type="button" class="rec-btn" id="gd-mic-btn" aria-label="Speak your point">${ICONS.mic}</button>
              <div class="peer-mic-copy">
                <div id="gd-mic-status" class="peer-mic-status">Tap to speak your point</div>
                <div id="gd-mic-transcript" class="peer-mic-preview"></div>
              </div>
              <button type="button" class="peer-action-btn" id="gd-send-now-btn" style="display:none">Send point</button>
            </div>
          </div>

          <aside class="peer-roster" aria-label="Participants in room">
            <h3 class="peer-roster-heading">In room (${participants.length})</h3>
            <div class="peer-roster-list">
              ${participants.map((p) => {
                const isMe = (p._id || p) === myId;
                return `
                  <div class="peer-roster-item ${isMe ? 'is-me' : ''}">
                    ${avatarHTML(p.name || 'Student', 26)}
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name || 'Student')}${isMe ? ' (you)' : ''}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </aside>
        </div>
      </div>
    `;

    // Synced live GD countdown from server room.startedAt + targetDurationMinutes
    const gdTargetMs = Math.max(1, Number(room.targetDurationMinutes) || 5) * 60 * 1000;
    const gdStartMs = room.startedAt ? new Date(room.startedAt).getTime() : Date.now();
    const gdEndMs = gdStartMs + gdTargetMs;
    function updateGdCountdown() {
      const el = $('#gd-countdown');
      if (!el) {
        if (gdCountdownTimer) { clearInterval(gdCountdownTimer); gdCountdownTimer = null; }
        return;
      }
      const remainingSec = Math.floor((gdEndMs - Date.now()) / 1000);
      if (remainingSec > 0) {
        const mins = Math.floor(remainingSec / 60);
        const secs = remainingSec % 60;
        el.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} left`;
        el.classList.toggle('is-warn', remainingSec <= 60);
        el.classList.remove('is-overtime');
      } else {
        el.textContent = '00:00 · overtime';
        el.classList.remove('is-warn');
        el.classList.add('is-overtime');
      }
    }
    updateGdCountdown();
    gdCountdownTimer = setInterval(updateGdCountdown, 1000);

    const transcriptFeedEl = $('#gd-transcript-feed');
    const newPointBtn = $('#gd-new-point-btn');
    if (newPointBtn && transcriptFeedEl) {
      newPointBtn.onclick = () => {
        transcriptFeedEl.scrollTop = transcriptFeedEl.scrollHeight;
        newPointBtn.hidden = true;
      };
      transcriptFeedEl.addEventListener('scroll', () => {
        const distFromBottom = transcriptFeedEl.scrollHeight - transcriptFeedEl.scrollTop - transcriptFeedEl.clientHeight;
        if (distFromBottom < 80) newPointBtn.hidden = true;
      });
    }

    function showGdRetryBox(draftText, errMessage) {
      const box = $('#gd-retry-box');
      if (!box) return;
      box.style.display = 'flex';
      box.innerHTML = `
        <div class="peer-retry-head">Could not post your point${errMessage ? `: ${esc(errMessage)}` : ''}. Your draft is saved below.</div>
        <textarea id="gd-retry-text" class="peer-retry-text" rows="2" aria-label="Saved speech draft">${esc(draftText)}</textarea>
        <div class="peer-retry-actions">
          <button type="button" class="peer-action-btn" id="gd-retry-send-btn">Retry post</button>
          <button type="button" class="peer-secondary-btn" id="gd-retry-dismiss-btn">Dismiss</button>
        </div>
      `;
      const retryBtn = $('#gd-retry-send-btn');
      const dismissBtn = $('#gd-retry-dismiss-btn');
      const draftArea = $('#gd-retry-text');
      if (dismissBtn) {
        dismissBtn.onclick = () => {
          box.style.display = 'none';
          box.innerHTML = '';
        };
      }
      if (retryBtn && draftArea) {
        retryBtn.onclick = async () => {
          const text = draftArea.value.trim();
          if (!text) return;
          retryBtn.disabled = true;
          retryBtn.textContent = 'Posting…';
          try {
            const res = await Api.submitGdSpeech(room._id, text);
            box.style.display = 'none';
            box.innerHTML = '';
            toast('Point posted to GD feed!', 'sprout');
            if (res.transcripts) {
              room.transcripts = res.transcripts;
              renderTranscripts(room.transcripts);
            }
            const micStatusEl = $('#gd-mic-status');
            if (micStatusEl) micStatusEl.textContent = 'Tap to speak another point';
          } catch (err) {
            apiError(err);
            retryBtn.disabled = false;
            retryBtn.textContent = 'Retry post';
            const head = box.querySelector('.peer-retry-head');
            if (head) head.textContent = `Retry failed${err && err.message ? `: ${err.message}` : ''}. Your draft is still saved below.`;
          }
        };
      }
    }

    function renderTranscripts(transcripts) {
      const feed = $('#gd-transcript-feed');
      const countEl = $('#gd-point-count');
      const jumpBtn = $('#gd-new-point-btn');
      if (!feed) return;
      const list = transcripts || [];
      if (countEl) countEl.textContent = `${list.length} point${list.length === 1 ? '' : 's'}`;

      if (!list.length) {
        lastRenderedTranscriptCount = 0;
        if (jumpBtn) jumpBtn.hidden = true;
        feed.innerHTML = `
          <div class="peer-transcript-empty">
            <strong>No points yet</strong>
            Tap the microphone below to add your opening thought. It posts automatically after a brief pause.
          </div>
        `;
        return;
      }

      const prevCount = lastRenderedTranscriptCount;
      const hasNewItems = list.length > prevCount;
      const distFromBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight;
      const wasNearBottom = prevCount === 0 || distFromBottom < 80;
      const myName = (S.user?.name || '').trim().toLowerCase();
      const newest = list[list.length - 1];
      const isNewestMine = Boolean(newest && (
        (newest.student && (newest.student === myId || newest.student?._id === myId)) ||
        (newest.studentName && newest.studentName.trim().toLowerCase() === myName)
      ));

      feed.innerHTML = list.map((t, idx) => {
        const isMe = (t.student && (t.student === myId || t.student?._id === myId)) ||
                     (t.studentName && t.studentName.trim().toLowerCase() === myName);
        const timeStr = t.timestamp ? new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
        const enteringCls = prevCount > 0 && idx >= prevCount ? ' is-entering' : '';

        if (isMe) {
          return `
            <div class="peer-msg is-me${enteringCls}">
              <div class="peer-msg-meta">
                <span class="peer-msg-author">You</span>
                ${timeStr ? `<span>${timeStr}</span>` : ''}
              </div>
              <div class="peer-msg-bubble">${esc(t.text)}</div>
            </div>
          `;
        }
        return `
          <div class="peer-msg is-peer${enteringCls}">
            <div class="peer-msg-meta">
              ${avatarHTML(t.studentName || 'Student', 20)}
              <span class="peer-msg-author">${esc(t.studentName || 'Classmate')}</span>
              ${timeStr ? `<span>${timeStr}</span>` : ''}
            </div>
            <div class="peer-msg-body-row">
              <div class="peer-msg-bubble">${esc(t.text)}</div>
              <button type="button" class="peer-listen-btn gd-read-btn" data-speak-text="${esc(t.text)}" aria-label="Listen aloud">Listen</button>
            </div>
          </div>
        `;
      }).join('');

      feed.querySelectorAll('.gd-read-btn').forEach((btn) => {
        btn.onclick = () => {
          const textToSpeak = btn.dataset.speakText;
          if (btn.classList.contains('speaking')) {
            SpeechOutput.stop();
            btn.classList.remove('speaking');
            btn.textContent = 'Listen';
            return;
          }
          feed.querySelectorAll('.gd-read-btn.speaking').forEach((b) => {
            b.classList.remove('speaking');
            b.textContent = 'Listen';
          });
          btn.classList.add('speaking');
          btn.textContent = 'Stop';
          SpeechOutput.speak(textToSpeak, {
            onEnd: () => {
              btn.classList.remove('speaking');
              btn.textContent = 'Listen';
            },
            onError: () => {
              btn.classList.remove('speaking');
              btn.textContent = 'Listen';
            }
          });
        };
      });

      const addedCount = list.length - prevCount;
      lastRenderedTranscriptCount = list.length;

      if (wasNearBottom || isNewestMine) {
        feed.scrollTop = feed.scrollHeight;
        if (jumpBtn) jumpBtn.hidden = true;
      } else if (hasNewItems && jumpBtn) {
        jumpBtn.textContent = addedCount > 1 ? `\u2193 ${addedCount} new points` : '\u2193 New point';
        jumpBtn.hidden = false;
      }
    }

    // Immediately render current transcripts & soft speaking floor indicator
    const FLOOR_TTL_MS = 30 * 1000;
    function updateFloorBanner(r) {
      const banner = $('#gd-floor-banner');
      if (!banner) return;
      const sp = r && r.activeSpeaker;
      const startedMs = sp && sp.startedAt ? new Date(sp.startedAt).getTime() : 0;
      const isFresh = startedMs > 0 && (Date.now() - startedMs) < FLOOR_TTL_MS;
      const spId = sp && sp.student ? String(sp.student._id || sp.student) : '';
      const isOther = spId && spId !== String(myId || '');
      if (isFresh && isOther && sp.studentName) {
        banner.style.display = 'inline-flex';
        banner.innerHTML = `<span class="peer-status-dot" aria-hidden="true"></span>${esc(sp.studentName)} is speaking…`;
      } else {
        banner.style.display = 'none';
        banner.innerHTML = '';
      }
    }

    renderTranscripts(room.transcripts);
    updateFloorBanner(room);

    // Back to Rooms button
    const backRoomsBtn = $('#gd-back-rooms-btn');
    if (backRoomsBtn) {
      backRoomsBtn.onclick = () => {
        if (silenceTimer) clearTimeout(silenceTimer);
        if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
        SpeechOutput.stop();
        if (SpeechInput.listening) {
          SpeechInput.stop();
          if (typeof Api.setGdFloor === 'function') Api.setGdFloor(room._id, false).catch(() => {});
        }
        renderPeerMain();
      };
    }

    const micBtn = $('#gd-mic-btn');
    const sendNowBtn = $('#gd-send-now-btn');
    let silenceTimer = null;
    let latestTranscript = '';

    function resetSilenceTimer() {
      if (silenceTimer) clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => {
        if (SpeechInput.listening && latestTranscript.trim()) {
          SpeechInput.stop();
        }
      }, 1500); // 1.5s of silence auto-sends speech to room
    }

    if (sendNowBtn) {
      sendNowBtn.onclick = () => {
        if (SpeechInput.listening) SpeechInput.stop();
      };
    }

    micBtn.onclick = () => {
      if (!SpeechInput.supported) { toast('Speech recognition not supported in browser.', 'coral'); return; }
      if (!SpeechInput.listening) {
        micBtn.classList.add('on');
        $('#gd-mic-status').textContent = 'Listening — pauses post automatically';
        latestTranscript = '';
        if (typeof Api.setGdFloor === 'function') Api.setGdFloor(room._id, true).catch(() => {});
        SpeechInput.start({
          onResult: ({ final, interim }) => {
            latestTranscript = (final + ' ' + interim).trim();
            $('#gd-mic-transcript').textContent = latestTranscript;
            if (sendNowBtn) sendNowBtn.style.display = latestTranscript ? 'inline-flex' : 'none';
            resetSilenceTimer();
          },
          onEnd: async (finalTranscript) => {
            if (silenceTimer) clearTimeout(silenceTimer);
            micBtn.classList.remove('on');
            if (sendNowBtn) sendNowBtn.style.display = 'none';
            if (typeof Api.setGdFloor === 'function') Api.setGdFloor(room._id, false).catch(() => {});
            const textToSend = (finalTranscript || latestTranscript || '').trim();
            latestTranscript = '';
            $('#gd-mic-transcript').textContent = '';

            if (textToSend) {
              $('#gd-mic-status').textContent = 'Posting point to room…';
              try {
                const res = await Api.submitGdSpeech(room._id, textToSend);
                const retryBox = $('#gd-retry-box');
                if (retryBox) { retryBox.style.display = 'none'; retryBox.innerHTML = ''; }
                toast('Point posted to GD feed!', 'sprout');
                if (res.transcripts) {
                  room.transcripts = res.transcripts;
                  renderTranscripts(room.transcripts);
                }
                $('#gd-mic-status').textContent = 'Tap to speak another point';
              } catch (err) {
                apiError(err);
                showGdRetryBox(textToSend, err && err.message);
                $('#gd-mic-status').textContent = 'Post failed — draft saved above';
              }
            } else {
              $('#gd-mic-status').textContent = 'Tap to speak your point';
            }
          },
          onError: (e) => {
            if (silenceTimer) clearTimeout(silenceTimer);
            micBtn.classList.remove('on');
            if (sendNowBtn) sendNowBtn.style.display = 'none';
            if (typeof Api.setGdFloor === 'function') Api.setGdFloor(room._id, false).catch(() => {});
            $('#gd-mic-status').textContent = 'Mic error: ' + e;
          }
        });
      } else {
        SpeechInput.stop();
      }
    };

    // Adaptive delta transcript sync: sends ?sinceCount=N (skips DB joins when unchanged), slows when tab hidden
    let gdPollStopped = false;
    function scheduleGdPoll() {
      if (gdPollStopped) return;
      const delayMs = typeof document !== 'undefined' && document.hidden ? 4500 : 1200;
      pollInterval = setTimeout(async () => {
        if (gdPollStopped || !document.getElementById('gd-transcript-feed')) return;
        try {
          const currentLen = (room.transcripts || []).length;
          const fresh = await Api.getGdRoom(room._id, currentLen);
          if (fresh.status === 'COMPLETED') {
            gdPollStopped = true;
            pollInterval = null;
            toast('GD session concluded. Generating your AI report...', 'sprout');
            const fullRoom = await Api.getGdRoom(room._id);
            renderStudentGdReport(fullRoom);
            return;
          }
          if (Array.isArray(fresh.newTranscripts) && fresh.newTranscripts.length > 0) {
            room.transcripts = [...(room.transcripts || []), ...fresh.newTranscripts];
            renderTranscripts(room.transcripts);
          }
          if (fresh.activeSpeaker !== undefined) {
            room.activeSpeaker = fresh.activeSpeaker;
          }
          updateFloorBanner(room);
        } catch (e) {}
        scheduleGdPoll();
      }, delayMs);
    }
    const clearPollRef = () => { gdPollStopped = true; clearPeerTimers(); };
    if (backRoomsBtn) {
      const prevBack = backRoomsBtn.onclick;
      backRoomsBtn.onclick = () => { clearPollRef(); if (prevBack) prevBack(); };
    }
    scheduleGdPoll();
  }

  function renderStudentGdReport(room, targetArea = mount) {
    clearPeerTimers();
    SpeechOutput.stop();
    if (SpeechInput.listening) SpeechInput.stop();
    const area = targetArea || mount;
    const userId = S.user?._id || S.user?.id;
    const myReport = (room.reports || []).find((r) => (r.student?._id || r.student) === userId) || (room.reports && room.reports[0]);

    area.innerHTML = `
      <div class="peer-shell" style="max-width:960px">
        <div class="peer-subbar">
          <button type="button" class="peer-back-btn" id="back-to-peer-btn">&larr; Back to rooms</button>
          <div class="peer-subbar-right">
            <span class="peer-room-status is-live" style="margin:0"><span class="peer-status-dot" aria-hidden="true"></span>Completed (+25 XP)</span>
          </div>
        </div>

        <div>
          <h2 class="peer-hero-topic">${esc(room.topic)}</h2>
          <div class="peer-room-meta" style="margin-top:8px">
            Hosted by ${esc(room.teacher?.name || 'Teacher')}, ${room.participants?.length || 0} participants
          </div>
        </div>

        ${myReport ? `
          <div class="peer-score-band">
            <div class="peer-score-hero">
              <div class="peer-metric-label">Overall score</div>
              <div class="peer-score-big" style="color:${scoreColor(myReport.overallScore)}">${myReport.overallScore}<span style="font-size:20px;color:var(--color-text-muted)">/100</span></div>
            </div>
            <div class="peer-score-subgrid">
              <div><div class="peer-metric-label">Clarity</div><div class="peer-metric-val" style="color:${scoreColor(myReport.clarityScore)}">${myReport.clarityScore}%</div></div>
              <div><div class="peer-metric-label">Grammar</div><div class="peer-metric-val" style="color:${scoreColor(myReport.grammarScore)}">${myReport.grammarScore}%</div></div>
              <div><div class="peer-metric-label">Vocabulary</div><div class="peer-metric-val" style="color:${scoreColor(myReport.vocabularyScore)}">${myReport.vocabularyScore}%</div></div>
              <div><div class="peer-metric-label">Interaction</div><div class="peer-metric-val" style="color:${scoreColor(myReport.interactionScore)}">${myReport.interactionScore}%</div></div>
            </div>
          </div>

          ${myReport.strengths && myReport.strengths.length ? `
            <section class="peer-report-section">
              <h3 class="peer-report-title">Strengths</h3>
              <ul class="peer-report-list">
                ${myReport.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}
              </ul>
            </section>
          ` : ''}

          ${myReport.corrections && myReport.corrections.length ? `
            <section class="peer-report-section">
              <h3 class="peer-report-title">Sentence refinements</h3>
              ${myReport.corrections.map((c) => `
                <div class="peer-correction-item">
                  <div style="color:var(--coral);font-weight:600">Spoken: "${esc(c.original)}"</div>
                  <div style="color:var(--emerald);font-weight:600;margin-top:3px">Improved: "${esc(c.corrected)}"</div>
                  ${c.explanation ? `<div style="color:var(--color-text-muted);font-size:12.5px;margin-top:4px">${esc(c.explanation)}</div>` : ''}
                </div>
              `).join('')}
            </section>
          ` : ''}

          ${myReport.suggestions && myReport.suggestions.length ? `
            <section class="peer-report-section">
              <h3 class="peer-report-title">Next steps</h3>
              <ul class="peer-report-list">
                ${myReport.suggestions.map((sug) => `<li>${esc(sug)}</li>`).join('')}
              </ul>
            </section>
          ` : ''}
        ` : `
          <div class="peer-empty">No individual report is available for this session yet.</div>
        `}
      </div>
    `;

    const backBtn = $('#back-to-peer-btn');
    if (backBtn) backBtn.onclick = () => renderPeerMain();
  }

  function openPeerRoom(session, topic) {
    if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
    activeSession = session;
    currentPeerTab = '1-on-1';
    const roomArea = $('#peer-room-area');
    const matchGrid = $('#peer-1on1-grid') || $('#peer-match-card');
    if (matchGrid) matchGrid.style.display = 'none';

    let duelSeconds = 0;
    let voiceAutoPlay = true;
    let rtcConnected = false;
    let rtcStateLabel = activeSession.mode === 'human' ? 'Connecting P2P voice…' : 'AI Voice (TTS)';
    let turnStartTime = Date.now();
    let timerHandle = null;
    let signalFastTimer = null;

    function formatElapsed(s) {
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    function stopRoomTimers() {
      if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
      if (signalFastTimer) { clearInterval(signalFastTimer); signalFastTimer = null; }
      if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
      if (typeof window.PeerWebRTC !== 'undefined') window.PeerWebRTC.disconnect(true);
      if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) SpeechInput.stop();
      if (typeof SpeechOutput !== 'undefined') SpeechOutput.stop();
    }

    function speakPartnerLine(text) {
      if (rtcConnected) return; // Real live WebRTC audio is already active
      if (!voiceAutoPlay || typeof SpeechOutput === 'undefined' || !SpeechOutput.supported || !text) return;
      SpeechOutput.speak(text, { pitch: 0.88, rate: 1.02 });
    }

    function renderTurnsHtml(turns) {
      const feed = document.getElementById('peer-turns-feed');
      const roundBadge = document.getElementById('peer-round-badge');
      if (!feed) return;
      const list = Array.isArray(turns) ? turns : [];
      if (roundBadge) {
        roundBadge.textContent = `${list.length} / ${activeSession.roundTarget || 6} Turns`;
      }
      if (list.length === 0) {
        feed.innerHTML = `<div class="empty-state" style="padding:24px;text-align:center">Your anonymized duel is live! Speak into the mic or type below to start.</div>`;
        return;
      }
      feed.innerHTML = list.map((t) => `
        <div style="display:flex;flex-direction:column;align-items:${t.isMe ? 'flex-end' : 'flex-start'}">
          <div style="font-size:11px;font-weight:700;color:var(--color-text-muted);margin-bottom:3px">${esc(t.alias || 'Peer')}</div>
          <div style="max-width:85%;padding:10px 14px;border-radius:14px;font-size:14px;line-height:1.5;background:${t.isMe ? 'var(--color-primary-soft, rgba(139,92,246,0.16))' : 'var(--color-surface)'};border:1px solid ${t.isMe ? 'var(--color-primary)' : 'var(--color-border)'}">
            ${esc(t.text)}
            ${t.isMe && t.grammarCorrection ? `<div style="margin-top:5px;font-size:11.5px;color:var(--amber)">💡 Polish: "${esc(t.grammarCorrection)}"</div>` : ''}
          </div>
        </div>
      `).join('');
      feed.scrollTop = feed.scrollHeight;
    }

    const starterPrompts = (activeSession.promptCards && activeSession.promptCards.length)
      ? activeSession.promptCards
      : [
          `Share your perspective on "${topic}" with a quick example.`,
          `What challenge or surprise comes up most often in this topic?`,
        ];

    roomArea.innerHTML = `
      <div style="max-width: 880px; margin: 0 auto; width: 100%; display: flex; flex-direction: column; gap: 14px; animation: fadeIn 0.25s ease;">
        <div class="card card-2" style="border: 2px solid var(--color-primary); background: var(--color-surface); padding: 20px;">
          <div class="row gap-sm" style="align-items: center; margin-bottom: 14px; border-bottom: 1px solid var(--color-border); padding-bottom: 12px; flex-wrap: wrap;">
            <div>
              <div class="row gap-xs" style="align-items:center;margin-bottom:4px">
                <span class="pill voice" style="font-size: 11.5px; font-weight: 700;">&#x1F507; Voice Anonymized</span>
                <span class="pill sprout" id="peer-timer-badge" style="font-size:11.5px;font-weight:700">⏱ 00:00</span>
                <span class="pill amber" id="peer-round-badge" style="font-size:11.5px;font-weight:700">0 / ${activeSession.roundTarget || 6} Turns</span>
              </div>
              <h3 style="font-size: 19px; margin: 2px 0; color: var(--color-text);">${esc(topic || activeSession.topic)}</h3>
            </div>
            <div class="spacer"></div>
            ${activeSession.mode === 'human' ? `
              <button type="button" class="btn btn-ghost btn-sm" id="peer-rtc-mute-btn">🎙️ Mic: ON</button>
              <button type="button" class="btn btn-ghost btn-sm" id="peer-rtc-mask-btn">🎭 Mask: ON</button>
            ` : ''}
            <button type="button" class="btn btn-ghost btn-sm" id="peer-voice-toggle-btn">🔊 Partner Audio: ON</button>
            <button type="button" class="btn btn-coral btn-sm" id="end-peer-session-btn" style="font-weight: 700;">${ICONS.x} Finish Duel &amp; Score</button>
          </div>

          ${activeSession.mode === 'human' ? `
            <div id="peer-rtc-banner" class="row gap-xs" style="align-items:center;margin-bottom:12px;padding:8px 12px;border-radius:10px;background:var(--color-surface-2);border:1px solid var(--color-border);font-size:12.5px">
              <span class="pill voice" id="peer-rtc-status-pill">🔄 Connecting WebRTC…</span>
              <span id="peer-rtc-status-text" style="color:var(--color-text-muted)">${esc(rtcStateLabel)}</span>
            </div>
            <div id="peer-rtc-audio-host"></div>
          ` : ''}

          <div class="grid grid-2 gap-sm" style="margin-bottom: 14px;">
            <div class="card card-2" style="text-align: center; padding: 14px; background: var(--color-surface-2); border: 1px solid var(--color-border); border-radius: 12px;">
              <div style="font-weight: 700; font-size: 14.5px; color: var(--color-text);">${esc(activeSession.myAlias || 'You')} (You · Anonymized)</div>
              <div style="font-size: 12px; color: var(--emerald); margin-top: 2px;">&#x2714; Identity Masked</div>
            </div>
            <div class="card card-2" style="text-align: center; padding: 14px; background: var(--color-surface-2); border: 1px solid var(--color-border); border-radius: 12px;">
              <div style="font-weight: 700; font-size: 14.5px; color: var(--color-text);">${esc(activeSession.partnerAlias || 'Peer (Anonymized)')}</div>
              <div style="font-size: 12px; color: var(--emerald); margin-top: 2px;">&#x26A1; ${activeSession.mode === 'ai_sparring' ? 'AI Sparring Partner' : 'Live Classmate'}</div>
            </div>
          </div>

          <div style="margin-bottom: 12px; display:flex; flex-wrap:wrap; gap:6px; align-items:center">
            <span style="font-size:11.5px;font-weight:700;color:var(--color-text-muted)">Starters:</span>
            ${starterPrompts.map((sp) => `<span class="pill" style="font-size:11.5px;background:var(--color-surface-2);border:1px solid var(--color-border)">${esc(sp)}</span>`).join('')}
          </div>

          <div id="peer-turns-feed" style="min-height: 220px; max-height: 340px; overflow-y: auto; background: var(--color-surface-2); border: 1px solid var(--color-border); border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px;"></div>

          <div class="card card-2" style="background: var(--color-surface-2); border: 1.5px solid var(--color-primary); border-radius: 12px; padding: 14px;">
            <div class="row gap-sm" style="align-items: center; margin-bottom: 10px;">
              <button type="button" class="rec-btn" id="peer-mic-btn" style="width: 48px; height: 48px; flex-shrink: 0;">${ICONS.mic}</button>
              <div class="col" style="flex: 1; min-width: 0;">
                <div id="peer-status" style="font-weight: 700; font-size: 14px; color: var(--color-text);">Tap mic to speak your turn (voice pitch anonymized)</div>
                <div id="peer-transcript" style="font-size: 13px; color: var(--color-primary); margin-top: 2px; min-height: 18px;"></div>
              </div>
            </div>
            <div class="row gap-xs">
              <input type="text" id="peer-typed-input" class="input-field" aria-label="Type your response" placeholder="Or type your response and press Enter…" style="flex:1;padding:9px 12px;border-radius:8px;border:1px solid var(--color-border);background:var(--color-surface);color:var(--color-text);font-size:13.5px" />
              <button type="button" class="btn btn-primary btn-sm" id="peer-send-turn-btn">Send Turn</button>
            </div>
          </div>
        </div>
      </div>
    `;

    renderTurnsHtml(activeSession.turns || []);
    if (activeSession.mode === 'ai_sparring' && activeSession.turns && activeSession.turns[0]) {
      speakPartnerLine(activeSession.turns[0].text);
    }

    timerHandle = setInterval(() => {
      const badge = document.getElementById('peer-timer-badge');
      if (!badge) {
        stopRoomTimers();
        return;
      }
      duelSeconds += 1;
      badge.textContent = `⏱ ${formatElapsed(duelSeconds)}`;
    }, 1000);

    async function dispatchTurn(text) {
      const clean = String(text || '').trim();
      if (!clean) return;
      const sendBtn = $('#peer-send-turn-btn');
      const statusEl = $('#peer-status');
      const typedInput = $('#peer-typed-input');
      if (sendBtn) sendBtn.disabled = true;
      if (statusEl) statusEl.textContent = 'Sending turn…';
      try {
        const dur = Math.max(1, Math.round((Date.now() - turnStartTime) / 1000));
        const res = await Api.submitPeerTurn(activeSession._id, { text: clean, durationSeconds: dur });
        turnStartTime = Date.now();
        if (res.session) {
          activeSession = res.session;
          renderTurnsHtml(activeSession.turns);
        }
        if (typedInput) typedInput.value = '';
        $('#peer-transcript').textContent = '';
        if (res.aiReply) speakPartnerLine(res.aiReply);
        if (statusEl) statusEl.textContent = 'Your turn submitted! Tap mic or reply again.';
      } catch (err) {
        apiError(err);
        if (statusEl) statusEl.textContent = 'Tap mic to speak your turn';
      } finally {
        if (sendBtn) sendBtn.disabled = false;
      }
    }

    $('#peer-voice-toggle-btn').onclick = (e) => {
      voiceAutoPlay = !voiceAutoPlay;
      e.target.textContent = voiceAutoPlay ? '🔊 Partner Audio: ON' : '🔇 Partner Audio: OFF';
      if (!voiceAutoPlay && typeof SpeechOutput !== 'undefined') SpeechOutput.stop();
    };

    $('#peer-send-turn-btn').onclick = () => {
      dispatchTurn($('#peer-typed-input')?.value || '');
    };
    $('#peer-typed-input').onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        dispatchTurn(e.target.value);
      }
    };

    const micBtn = $('#peer-mic-btn');
    micBtn.onclick = () => {
      if (!SpeechInput.supported) { toast('Speech recognition not supported — type your response below.', 'coral'); return; }
      if (!SpeechInput.listening) {
        micBtn.classList.add('on');
        $('#peer-status').textContent = 'Listening (Voice anonymized)… tap mic to send';
        SpeechInput.start({
          onResult: ({ final, interim }) => { $('#peer-transcript').textContent = (final + ' ' + interim).trim(); },
          onEnd: async (finalTranscript) => {
            micBtn.classList.remove('on');
            const text = (finalTranscript || $('#peer-transcript')?.textContent || '').trim();
            if (text) {
              await dispatchTurn(text);
            } else {
              $('#peer-status').textContent = 'Tap mic to speak your turn';
            }
          },
          onError: (e) => { micBtn.classList.remove('on'); $('#peer-status').textContent = 'Mic error: ' + e; },
        });
      } else {
        SpeechInput.stop();
      }
    };

    if (activeSession.mode === 'human') {
      const rtcPill = document.getElementById('peer-rtc-status-pill');
      const rtcText = document.getElementById('peer-rtc-status-text');
      const muteBtn = document.getElementById('peer-rtc-mute-btn');
      const maskBtn = document.getElementById('peer-rtc-mask-btn');

      if (muteBtn && typeof window.PeerWebRTC !== 'undefined') {
        muteBtn.onclick = () => {
          const next = !window.PeerWebRTC.muted;
          window.PeerWebRTC.setMuted(next);
          muteBtn.textContent = next ? '🔇 Mic: MUTED' : '🎙️ Mic: ON';
        };
      }
      if (maskBtn && typeof window.PeerWebRTC !== 'undefined') {
        maskBtn.onclick = () => {
          const next = !window.PeerWebRTC.masked;
          window.PeerWebRTC.setMasked(next);
          maskBtn.textContent = next ? '🎭 Mask: ON' : '🎭 Mask: OFF';
        };
      }

      if (typeof window.PeerWebRTC !== 'undefined') {
        window.PeerWebRTC.connect({
          sessionId: activeSession._id,
          role: activeSession.webrtcRole || 'answerer',
          iceServers: activeSession.iceServers || [],
          audioMount: document.getElementById('peer-rtc-audio-host'),
          sendSignal: (type, payload) => Api.sendPeerSignal(activeSession._id, type, payload),
          onStatus: (state, msg) => {
            rtcConnected = state === 'connected';
            if (rtcPill) {
              rtcPill.textContent =
                state === 'connected' ? '🟢 Live P2P Voice' :
                state === 'connecting' || state === 'reconnecting' ? '🔄 Connecting Voice…' :
                '💬 Transcript + TTS Mode';
              rtcPill.className = `pill ${state === 'connected' ? 'sprout' : state === 'fallback' ? 'amber' : 'voice'}`;
            }
            if (rtcText) rtcText.textContent = msg || '';
            if ((state === 'connected' || state === 'fallback') && signalFastTimer) {
              clearInterval(signalFastTimer);
              signalFastTimer = null;
            }
          },
        });
      }

      const pollRoomState = async (fromFast = false) => {
        if (!document.getElementById('peer-turns-feed')) {
          stopRoomTimers();
          return;
        }
        if (!fromFast && typeof document !== 'undefined' && document.hidden) return;
        try {
          const sinceId = typeof window.PeerWebRTC !== 'undefined' ? window.PeerWebRTC.lastSignalId : null;
          const fresh = await Api.getPeerSession(activeSession._id, sinceId);
          if (fresh && Array.isArray(fresh.signals) && fresh.signals.length && typeof window.PeerWebRTC !== 'undefined') {
            await window.PeerWebRTC.handleSignals(fresh.signals);
          }
          if (fresh && fresh.session) {
            const oldLen = (activeSession.turns || []).length;
            const newTurns = fresh.session.turns || [];
            if (fresh.session.status === 'ended') {
              stopRoomTimers();
              const endOut = await Api.endPeerSession(activeSession._id);
              renderPeerSummary(endOut);
              return;
            }
            if (newTurns.length !== oldLen) {
              activeSession = fresh.session;
              renderTurnsHtml(newTurns);
              const latest = newTurns[newTurns.length - 1];
              if (latest && !latest.isMe) speakPartnerLine(latest.text);
            }
          }
        } catch (_e) {}
      };

      // Fast handshake polling (900ms) only until P2P WebRTC connects or falls back, plus 1.8s turn polling
      signalFastTimer = setInterval(() => pollRoomState(true), 900);
      pollInterval = setInterval(() => pollRoomState(false), 1800);
    }

    function renderPeerSummary(out) {
      const ev = out.evaluation || {};
      const sess = out.session || activeSession;
      let selectedRating = 5;

      roomArea.innerHTML = `
        <div style="max-width: 820px; margin: 0 auto; width: 100%; animation: fadeIn 0.25s ease;">
          <div class="card card-2" style="border: 2px solid var(--color-success); padding: 24px;">
            <div class="row gap-sm" style="align-items:center;margin-bottom:14px;flex-wrap:wrap">
              <div>
                <div class="eyebrow" style="color:var(--emerald)">PEER PRACTICE DUEL COMPLETED</div>
                <h2 style="margin:4px 0;font-size:22px">${esc(sess.topic || 'Peer Practice Duel')}</h2>
              </div>
              <div class="spacer"></div>
              <span class="pill sprout" style="font-size:15px;font-weight:800">${ev.overall ?? 75}/100</span>
              <span class="pill amber" style="font-size:13px;font-weight:700">+${out.xpEarned ?? 0} XP</span>
            </div>

            ${out.badgesUnlocked && out.badgesUnlocked.length ? `
              <div class="card card-2" style="margin-bottom:14px;border:1.5px solid var(--amber);background:rgba(245,158,11,0.12);padding:12px">
                <strong>🏅 New Badge Unlocked!</strong>
                ${out.badgesUnlocked.map((b) => `<div style="font-size:13px;margin-top:3px"><b>${esc(b.name)}</b> (+${b.bonusXp} XP) — ${esc(b.description)}</div>`).join('')}
              </div>
            ` : ''}

            <div class="grid grid-4 gap-xs" style="margin-bottom:16px">
              <div class="card card-2" style="text-align:center;padding:10px"><div class="eyebrow" style="font-size:10px">Fluency</div><strong style="font-size:18px;color:${scoreColor(ev.fluency)}">${ev.fluency ?? 75}%</strong></div>
              <div class="card card-2" style="text-align:center;padding:10px"><div class="eyebrow" style="font-size:10px">Vocabulary</div><strong style="font-size:18px;color:${scoreColor(ev.vocabulary)}">${ev.vocabulary ?? 75}%</strong></div>
              <div class="card card-2" style="text-align:center;padding:10px"><div class="eyebrow" style="font-size:10px">Coherence</div><strong style="font-size:18px;color:${scoreColor(ev.coherence)}">${ev.coherence ?? 75}%</strong></div>
              <div class="card card-2" style="text-align:center;padding:10px"><div class="eyebrow" style="font-size:10px">Turn-Taking</div><strong style="font-size:18px;color:${scoreColor(ev.turnTaking)}">${ev.turnTaking ?? 75}%</strong></div>
            </div>

            <div style="font-size:13.5px;margin-bottom:14px;line-height:1.55">
              ${(ev.strengths || []).length ? `<div><strong style="color:var(--emerald)">Strengths:</strong> ${(ev.strengths || []).map(esc).join(' ')}</div>` : ''}
              ${(ev.improvements || []).length ? `<div style="margin-top:6px"><strong style="color:var(--amber)">Coaching Tip:</strong> ${(ev.improvements || []).map(esc).join(' ')}</div>` : ''}
            </div>

            <div class="card card-2" style="background:var(--color-surface-2);padding:14px;margin-bottom:14px">
              <div style="font-size:13px;font-weight:700;margin-bottom:8px">Rate Your Anonymized Partner Experience</div>
              <div class="row gap-xs" id="peer-rating-stars" style="margin-bottom:8px">
                ${[1, 2, 3, 4, 5].map((st) => `<button type="button" class="btn btn-sm ${st === 5 ? 'btn-primary' : 'btn-ghost'}" data-peer-star="${st}">${st} ★</button>`).join('')}
              </div>
              <div class="row gap-xs">
                <input type="text" id="peer-rating-comment" aria-label="Optional feedback for your partner" placeholder="Optional feedback for your partner…" style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid var(--color-border);background:var(--color-surface);color:var(--color-text);font-size:13px" />
                <button type="button" class="btn btn-primary btn-sm" id="peer-submit-rating-btn">Submit Rating</button>
              </div>
            </div>

            <button type="button" class="btn btn-ghost" id="peer-back-hub-btn">&larr; Back to Peer Practice Hub</button>
          </div>
        </div>
      `;

      roomArea.querySelectorAll('[data-peer-star]').forEach((btn) => {
        btn.onclick = () => {
          selectedRating = Number(btn.dataset.peerStar) || 5;
          roomArea.querySelectorAll('[data-peer-star]').forEach((b) => {
            b.className = `btn btn-sm ${Number(b.dataset.peerStar) <= selectedRating ? 'btn-primary' : 'btn-ghost'}`;
          });
        };
      });
      roomArea.querySelector('#peer-submit-rating-btn').onclick = async (e) => {
        try {
          await Api.ratePeerSession(sess._id, selectedRating, $('#peer-rating-comment')?.value || '');
          e.target.disabled = true;
          e.target.textContent = '✓ Rated';
          toast('Rating saved!', 'sprout');
        } catch (err) { apiError(err); }
      };
      roomArea.querySelector('#peer-back-hub-btn').onclick = () => renderPeerMain();
    }

    $('#end-peer-session-btn').onclick = async () => {
      stopRoomTimers();
      const btn = $('#end-peer-session-btn');
      btn.disabled = true;
      btn.textContent = 'Scoring Duel…';
      try {
        const out = await Api.endPeerSession(activeSession._id);
        if (S.user && out.totalUserXp != null) {
          S.user.xp = out.totalUserXp;
          if (out.streak != null) S.user.streak = out.streak;
        }
        toast(`Duel completed! +${out.xpEarned || 0} XP awarded`, 'sprout');
        renderPeerSummary(out);
      } catch (err) {
        apiError(err);
        renderPeerMain();
      }
    };
  }

  await renderPeerMain();
};

/* ---------------------------- LISTENING ---------------------------- */
VIEW_RENDERERS['listening'] = async (mount) => {
  const escHtml = (v) => (typeof esc === 'function' ? esc(v) : String(v ?? ''));
  const icon = (name, fallback = '') => (window.ICONS && window.ICONS[name]) ? window.ICONS[name] : fallback;
  const userBranch = (S.user && (S.user.department || S.user.batch)) ? String(S.user.department || S.user.batch).trim() : '';
  mount.innerHTML = `
    <div class="da-listening">
      <div class="da-listening__hero">
        <div class="da-listening__eyebrow"><span class="da-listening__eyebrow-dot" aria-hidden="true"></span>Listening Observatory${userBranch ? ` · ${escHtml(userBranch)}` : ''}</div>
        <div class="da-listening__hero-row">
          <div class="da-listening__hero-copy">
            <h1 class="da-listening__title">Listening Ocean</h1>
            <p class="da-listening__sub">Train your ear for natural spoken English. Play a clip, listen closely, then answer by voice or text.</p>
          </div>
          <div class="da-listening__hero-actions">
            <button class="ui-btn ui-btn--secondary da-listening__refresh" id="refresh-listening-btn" type="button">${icon('activity','↻')} <span class="da-listening__refresh-full">Show different clips</span><span class="da-listening__refresh-short">New clips</span></button>
          </div>
        </div>
        <div class="da-listening__notice" role="note">
          <span class="da-listening__notice-icon" aria-hidden="true">${icon('headphones','🎧')}</span>
          <span>Audio is played using your device&apos;s text-to-speech voice for the clip script. Your answer is scored from the transcript you submit.</span>
        </div>
      </div>
      <div id="listen-loading" class="da-listening__loading" aria-live="polite">
        <div class="da-listening__skeleton"></div>
        <div class="da-listening__skeleton"></div>
        <div class="da-listening__skeleton da-listening__skeleton--short"></div>
      </div>
      <div id="listen-error" class="da-listening__state da-listening__state--error" hidden>
        <div class="da-listening__state-title">Could not load listening clips</div>
        <p class="da-listening__state-text" id="listen-error-text">Check your connection and try again.</p>
        <button class="ui-btn ui-btn--primary" id="listen-retry-btn" type="button">Try again</button>
      </div>
      <div id="listen-empty" class="da-listening__state" hidden>
        <div class="da-listening__state-title">No listening clips available</div>
        <p class="da-listening__state-text">There are no clips to show right now. Try refreshing in a moment.</p>
      </div>
      <div class="da-listening__list" id="listen-list" aria-label="Listening clips"></div>
    </div>`;

  const list = mount.querySelector('#listen-list');
  const loadingEl = mount.querySelector('#listen-loading');
  const errorEl = mount.querySelector('#listen-error');
  const errorText = mount.querySelector('#listen-error-text');
  const emptyEl = mount.querySelector('#listen-empty');
  const refreshBtn = mount.querySelector('#refresh-listening-btn');
  const retryBtn = mount.querySelector('#listen-retry-btn');

  const setLoading = (on) => { if (loadingEl) loadingEl.hidden = !on; loadingEl && loadingEl.style && (loadingEl.style.display = on ? '' : 'none'); };
  const showError = (msg) => { if (errorText) errorText.textContent = msg || 'Check your connection and try again.'; if (errorEl) errorEl.hidden = false; };
  const clearStates = () => { if (errorEl) errorEl.hidden = true; if (emptyEl) emptyEl.hidden = true; };

  async function loadClips() {
    clearStates();
    list.innerHTML = '';
    setLoading(true);
    try {
      const clips = await Api.listeningClips();
      setLoading(false);
      if (!Array.isArray(clips) || clips.length === 0) {
        if (emptyEl) emptyEl.hidden = false;
        return;
      }
      clips.forEach((c, index) => renderClip(c, index));
    } catch (err) {
      setLoading(false);
      showError((err && err.message) ? err.message : 'Could not load listening clips.');
      if (typeof apiError === 'function') { /* keep console/toast behavior available but don't double-break UI */ }
    }
  }

  function openClipModal(c, index, onScored) {
    const existing = document.getElementById('da-listening-modal-overlay');
    if (existing) existing.remove();

    const prevFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.id = 'da-listening-modal-overlay';
    overlay.className = 'da-ls-modal-overlay';
    overlay.innerHTML = `
      <div class="da-ls-modal" role="dialog" aria-modal="true" aria-labelledby="da-ls-modal-title" tabindex="-1">
        <div class="da-ls-modal__head">
          <div class="da-listening-card__meta">
            <span class="da-listening-card__index">Clip ${index + 1}</span>
            <span class="pill ${escHtml(typeof levelColor === 'function' ? levelColor(c.level) : '')} da-listening-card__level">${escHtml(c.level || 'Beginner')}</span>
            ${c.department ? `<span class="pill da-listening-card__dept">${escHtml(c.department)}</span>` : ''}
          </div>
          <button type="button" class="da-ls-modal__close" data-modal-close aria-label="Close clip dialog">&times;</button>
        </div>

        <div class="da-ls-modal__body">
          <h2 class="da-ls-modal__title" id="da-ls-modal-title">${escHtml(c.title || 'Listening clip')}</h2>

          <div class="da-listening-question da-ls-modal__question">
            <div class="da-listening-question__label">Question</div>
            <p class="da-listening-question__text">${escHtml(c.question || '')}</p>
          </div>

          <div class="da-ls-modal__audio">
            <button class="ui-btn ui-btn--sm da-listening-play" data-play type="button" aria-pressed="false"><span class="da-listening-play__icon" aria-hidden="true">${icon('play','▶')}</span><span class="da-listening-play__text">Play audio</span></button>
            <div class="da-listening-speed" role="group" aria-label="Playback speed">
              <span class="da-listening-speed__label">Tide</span>
              <button class="tide-btn da-listening-speed__btn" data-speed="0.75" type="button" aria-pressed="false" title="Slow (0.75x)">0.75x</button>
              <button class="tide-btn da-listening-speed__btn active" data-speed="1.0" type="button" aria-pressed="true" title="Normal (1.0x)">1.0x</button>
              <button class="tide-btn da-listening-speed__btn" data-speed="1.25" type="button" aria-pressed="false" title="Fast (1.25x)">1.25x</button>
            </div>
            <div class="da-listening-speed da-ls-accent" role="group" aria-label="Voice accent">
              <span class="da-listening-speed__label">Accent</span>
              <button class="accent-btn da-listening-speed__btn" data-accent="en-IN" type="button" aria-pressed="false" title="Indian English">IN</button>
              <button class="accent-btn da-listening-speed__btn" data-accent="en-US" type="button" aria-pressed="false" title="American English">US</button>
              <button class="accent-btn da-listening-speed__btn" data-accent="en-GB" type="button" aria-pressed="false" title="British English">GB</button>
            </div>
            <div class="ocean-waveform da-listening-waveform" data-waveform aria-hidden="true">
              <span class="ocean-bar"></span><span class="ocean-bar"></span><span class="ocean-bar"></span><span class="ocean-bar"></span><span class="ocean-bar"></span>
            </div>
          </div>

          <div class="da-ls-mode-tabs" role="tablist" aria-label="Answer method">
            <button type="button" class="da-ls-mode-tab is-active" data-mode-tab="record" role="tab" aria-selected="true">${icon('mic','🎤')} Record answer</button>
            <button type="button" class="da-ls-mode-tab" data-mode-tab="type" role="tab" aria-selected="false">${icon('edit','⌨')} Type answer</button>
          </div>

          <div class="da-ls-mode-pane" data-mode-pane="record">
            <div class="da-listening-speech">
              <button class="rec-btn da-listening-rec" data-rec type="button" aria-label="Record answer" aria-pressed="false">${icon('mic','🎤')}</button>
              <div class="da-listening-speech__body">
                <div class="da-listening-status" data-status role="status" aria-live="polite">Play the audio, then tap the mic to record your answer.</div>
                <div class="da-listening-transcript" data-transcript aria-live="polite"></div>
              </div>
            </div>
          </div>

          <div class="da-ls-mode-pane" data-mode-pane="type" hidden>
            <div class="da-listening-text">
              <label class="da-listening-text__label" for="da-ls-modal-text">Your answer</label>
              <textarea class="ui-input da-listening-text__input" id="da-ls-modal-text" data-text rows="4" enterkeyhint="done" aria-label="Type what you heard or your answer to the question" placeholder="Type what you heard or your answer to the question..."></textarea>
              <div class="da-listening-text__actions">
                <button class="ui-btn ui-btn--primary ui-btn--sm da-listening-submit" data-submit-text type="button">Submit answer</button>
                <span class="da-listening-status da-ls-type-status" data-type-status role="status" aria-live="polite"></span>
              </div>
            </div>
          </div>

          <div class="da-listening-result" data-result aria-live="polite"></div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    let currentSpeed = 1.0;
    let currentAccent = (typeof SpeechOutput !== 'undefined' && typeof SpeechOutput.getAccent === 'function')
      ? SpeechOutput.getAccent()
      : 'en-IN';
    let isPlaying = false;
    let isSubmitting = false;
    let lastTranscript = '';
    let closed = false;

    const modalEl = overlay.querySelector('.da-ls-modal');
    const closeBtn = overlay.querySelector('[data-modal-close]');
    const tideBtns = overlay.querySelectorAll('.tide-btn');
    const accentBtns = overlay.querySelectorAll('.accent-btn');
    const waveformEl = overlay.querySelector('[data-waveform]');
    const playBtn = overlay.querySelector('[data-play]');
    const playIcon = overlay.querySelector('.da-listening-play__icon');
    const playText = overlay.querySelector('.da-listening-play__text');
    const modeTabs = overlay.querySelectorAll('[data-mode-tab]');
    const modePanes = overlay.querySelectorAll('[data-mode-pane]');
    const recBtn = overlay.querySelector('[data-rec]');
    const statusEl = overlay.querySelector('[data-status]');
    const typeStatusEl = overlay.querySelector('[data-type-status]');
    const transcriptEl = overlay.querySelector('[data-transcript]');
    const resultEl = overlay.querySelector('[data-result]');
    const textInput = overlay.querySelector('[data-text]');
    const submitTextBtn = overlay.querySelector('[data-submit-text]');

    const setStatus = (msg) => {
      if (statusEl) statusEl.textContent = msg;
      if (typeStatusEl) typeStatusEl.textContent = msg;
    };
    const setWaveform = (on) => { if (waveformEl) waveformEl.style.display = on ? 'inline-flex' : 'none'; };
    const setPlaying = (on) => {
      isPlaying = !!on;
      if (playBtn) { playBtn.setAttribute('aria-pressed', String(isPlaying)); playBtn.disabled = false; }
      if (playIcon) playIcon.innerHTML = isPlaying ? '■' : icon('play', '▶');
      if (playText) playText.textContent = isPlaying ? 'Stop audio' : 'Play audio';
      setWaveform(isPlaying);
    };

    const stopMedia = () => {
      try { if (typeof SpeechOutput !== 'undefined' && SpeechOutput.stop) SpeechOutput.stop(); } catch (_) {}
      try { if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) SpeechInput.stop(); } catch (_) {}
      setPlaying(false);
    };

    const closeModal = () => {
      if (closed) return;
      closed = true;
      stopMedia();
      document.removeEventListener('keydown', onKeyDown, true);
      overlay.remove();
      document.body.style.overflow = '';
      if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') prevFocus.focus();
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    if (closeBtn) closeBtn.onclick = closeModal;
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });

    modeTabs.forEach((tab) => {
      tab.onclick = () => {
        const target = tab.dataset.modeTab;
        modeTabs.forEach((t) => {
          const active = t.dataset.modeTab === target;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        modePanes.forEach((pane) => {
          pane.hidden = pane.dataset.modePane !== target;
        });
        if (target === 'type' && textInput) {
          requestAnimationFrame(() => { if (!closed) textInput.focus({ preventScroll: true }); });
        }
      };
    });

    tideBtns.forEach((btn) => {
      btn.onclick = () => {
        tideBtns.forEach((b) => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); b.style.color = ''; });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        currentSpeed = parseFloat(btn.dataset.speed) || 1.0;
      };
    });

    const syncAccentUi = () => {
      accentBtns.forEach((b) => {
        const active = b.dataset.accent === currentAccent;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    };
    syncAccentUi();
    accentBtns.forEach((btn) => {
      btn.onclick = () => {
        currentAccent = btn.dataset.accent || 'en-IN';
        if (typeof SpeechOutput !== 'undefined' && typeof SpeechOutput.setAccent === 'function') {
          SpeechOutput.setAccent(currentAccent);
        }
        syncAccentUi();
        if (isPlaying) {
          playBtn.onclick();
          playBtn.onclick();
        }
      };
    });

    playBtn.onclick = () => {
      if (isPlaying) {
        try { if (typeof SpeechOutput !== 'undefined' && SpeechOutput.stop) SpeechOutput.stop(); } catch (_) {}
        setPlaying(false);
        setStatus('Audio stopped. Play again, record, or type your answer.');
        return;
      }
      setPlaying(true);
      setStatus('Listening to the clip...');
      try {
        SpeechOutput.speak(c.script, {
          rate: currentSpeed,
          lang: currentAccent,
          audioUrl: c.audioUrl || '',
          onEnd: () => { if (!closed) { setPlaying(false); setStatus('Audio finished. Record or type your answer.'); } },
          onError: () => { if (!closed) { setPlaying(false); setStatus('Audio could not play on this device.'); } },
        });
      } catch (e) {
        setPlaying(false);
        setStatus('Audio could not play on this device.');
      }
    };

    async function submitAnswer(transcript, source) {
      const answerTranscript = String(transcript || '').trim();
      if (!answerTranscript) {
        setStatus(source === 'text' ? 'Type your answer before submitting.' : 'No speech captured — try again, or switch to Type answer.');
        return;
      }
      if (isSubmitting) return;
      isSubmitting = true;
      recBtn.disabled = true;
      submitTextBtn.disabled = true;
      playBtn.disabled = true;
      setStatus('Grading your answer...');
      try {
        const resp = await Api.submitListening({ clipId: c._id, answerTranscript });
        const attempt = resp && resp.attempt ? resp.attempt : resp;
        const score = attempt && typeof attempt.score === 'number' ? attempt.score : null;
        const feedback = attempt && attempt.feedback ? attempt.feedback : 'Answer submitted.';
        const safeScore = score == null ? '—' : Math.max(0, Math.min(100, Math.round(score)));
        const color = typeof scoreColor === 'function' ? scoreColor(safeScore) : 'var(--da-cobalt)';
        if (typeof onScored === 'function') onScored(safeScore);
        if (!closed && resultEl) {
          resultEl.innerHTML = `
            <div class="da-listening-result__card">
              <div class="da-listening-result__top">
                <div class="da-listening-result__score" style="color:${color};border-color:${color}">${escHtml(String(safeScore))}<span class="da-listening-result__score-max">/100</span></div>
                <div class="da-listening-result__label">${source === 'text' ? 'Typed answer scored' : 'Spoken answer scored'}</div>
              </div>
              <p class="da-listening-result__feedback">${escHtml(feedback)}</p>
              <p class="da-listening-result__note">You can try again with a new recording or edited text. Each submission is saved as a new attempt.</p>
            </div>`;
        }
        setStatus('Done — you can try again.');
      } catch (err) {
        const msg = (err && err.message) ? err.message : 'Could not submit your answer.';
        if (!closed && resultEl) {
          resultEl.innerHTML = `<div class="da-listening-result__error" role="alert">${escHtml(msg)}</div>`;
        }
        setStatus('Submission failed. Please try again.');
        if (typeof apiError === 'function') apiError(err);
      } finally {
        isSubmitting = false;
        recBtn.disabled = false;
        submitTextBtn.disabled = false;
        playBtn.disabled = false;
      }
    }

    recBtn.onclick = () => {
      if (isSubmitting) return;
      if (!SpeechInput || !SpeechInput.supported) {
        toast('Speech recognition is not supported in this browser. Type your answer instead.', 'coral');
        const typeTab = overlay.querySelector('[data-mode-tab="type"]');
        if (typeTab) typeTab.click();
        return;
      }
      if (!SpeechInput.listening) {
        if (isPlaying && typeof SpeechOutput !== 'undefined' && SpeechOutput.stop) { try { SpeechOutput.stop(); } catch (_) {} setPlaying(false); }
        recBtn.classList.add('on');
        recBtn.setAttribute('aria-pressed', 'true');
        recBtn.setAttribute('aria-label', 'Stop recording');
        setStatus('Listening... speak your answer clearly.');
        lastTranscript = '';
        SpeechInput.start({
          onResult: ({ final, interim }) => {
            lastTranscript = (final || '').trim();
            if (transcriptEl) transcriptEl.textContent = ((final || '') + ' ' + (interim || '')).trim();
          },
          onEnd: async (finalTranscript) => {
            recBtn.classList.remove('on');
            recBtn.setAttribute('aria-pressed', 'false');
            recBtn.setAttribute('aria-label', 'Record answer');
            if (closed) return;
            const finalText = String(finalTranscript || lastTranscript || (transcriptEl ? transcriptEl.textContent : '') || '').trim();
            if (!finalText) {
              setStatus('No speech captured — try again, or switch to Type answer.');
              return;
            }
            await submitAnswer(finalText, 'speech');
          },
          onError: (e) => {
            recBtn.classList.remove('on');
            recBtn.setAttribute('aria-pressed', 'false');
            recBtn.setAttribute('aria-label', 'Record answer');
            setStatus('Mic error: ' + (e || 'unknown') + '. You can type your answer instead.');
          },
        });
      } else {
        SpeechInput.stop();
      }
    };

    submitTextBtn.onclick = async () => {
      if (isSubmitting) return;
      if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) {
        try { SpeechInput.stop(); } catch (_) {}
        recBtn.classList.remove('on');
        recBtn.setAttribute('aria-pressed', 'false');
      }
      const typed = textInput ? textInput.value.trim() : '';
      if (!typed) {
        setStatus('Type your answer before submitting.');
        if (textInput) textInput.focus();
        return;
      }
      if (transcriptEl) transcriptEl.textContent = typed;
      await submitAnswer(typed, 'text');
    };

    if (modalEl) modalEl.focus();
  }

  function renderClip(c, index) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'da-listening-card da-listening-card--compact';
    card.innerHTML = `
      <div class="da-listening-card__top">
        <div class="da-listening-card__meta">
          <span class="da-listening-card__index">Clip ${index + 1}</span>
          <span class="pill ${escHtml(typeof levelColor === 'function' ? levelColor(c.level) : '')} da-listening-card__level">${escHtml(c.level || 'Beginner')}</span>
          ${c.department ? `<span class="pill da-listening-card__dept">${escHtml(c.department)}</span>` : ''}
          <span class="da-listening-card__score" data-card-score hidden></span>
        </div>
        <span class="da-listening-card__open" aria-hidden="true">Open ${icon('chevron-right','›')}</span>
      </div>
      <h3 class="da-listening-card__title">${escHtml(c.title || 'Listening clip')}</h3>
      <p class="da-listening-card__question-preview">${escHtml(c.question || '')}</p>
    `;

    card.onclick = () => {
      openClipModal(c, index, (safeScore) => {
        const scoreBadge = card.querySelector('[data-card-score]');
        if (scoreBadge) {
          scoreBadge.textContent = `Scored ${safeScore}/100`;
          scoreBadge.hidden = false;
        }
      });
    };

    list.appendChild(card);
  }

  if (refreshBtn) refreshBtn.onclick = () => setView('listening');
  if (retryBtn) retryBtn.onclick = () => loadClips();
  await loadClips();
};

/* ---------------------------- STORY CONTINUATION ---------------------------- */
VIEW_RENDERERS['story'] = async (mount) => {
  const _token = {};
  mount._daStoryToken = _token;
  const _isCurrent = () => mount._daStoryToken === _token && !!mount.querySelector('.da-story');
  const announce = (msg) => { const el = document.getElementById('da-story-live'); if (el) el.textContent = msg; };
  let prompts = [];
  let currentIndex = 0;
  let _grading = false;

  function stopNarration() {
    try {
      if (typeof SpeechOutput !== 'undefined' && SpeechOutput.stop) SpeechOutput.stop();
    } catch (_) {}
  }
  function stopMic() {
    try {
      if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) SpeechInput.stop();
    } catch (_) {}
  }

  function renderLoading() {
    mount.innerHTML = `
      <div class="da-story">
        <div class="card da-story-loading" role="status" aria-live="polite">
          <p>Loading story prompts…</p>
          <div class="da-story-skeleton" aria-hidden="true"></div>
          <div class="da-story-skeleton da-story-skeleton--short" aria-hidden="true"></div>
        </div>
        <span id="da-story-live" class="da-story-sr-only" aria-live="polite" aria-atomic="true"></span>
      </div>`;
  }

  function renderError(err) {
    mount.innerHTML = `
      <div class="da-story">
        <div class="card da-story-state" role="alert">
          <h3 class="da-story-state__title">Could not load stories</h3>
          <p>${esc(err && err.message ? err.message : 'Network error')}</p>
          <button type="button" class="btn btn-primary btn-sm" id="da-story-retry">Try again</button>
        </div>
        <span id="da-story-live" class="da-story-sr-only" aria-live="polite" aria-atomic="true"></span>
      </div>`;
    const retry = mount.querySelector('#da-story-retry');
    if (retry) retry.onclick = () => VIEW_RENDERERS['story'](mount);
    announce('Could not load stories. Please try again.');
  }

  function renderEmpty() {
    mount.innerHTML = `
      <div class="da-story">
        <div class="card empty-state da-story-state">
          <h3>No Stories Available Yet</h3>
          <p>Story prompts will appear here once they are published for your level.</p>
        </div>
        <span id="da-story-live" class="da-story-sr-only" aria-live="polite" aria-atomic="true"></span>
      </div>`;
  }

  const setStatus = (msg) => { const el = document.getElementById('story-status'); if (el) el.textContent = msg; };

  async function gradeStory(transcript, source) {
    if (_grading) return;
    const prompt = prompts[currentIndex];
    const text = String(transcript || '').trim();
    if (!prompt || !prompt._id) {
      setStatus('No story is loaded, so there is nothing to submit yet.');
      announce('No story is loaded, so there is nothing to submit yet.');
      return;
    }
    if (!text) {
      setStatus(source === 'text' ? 'Type your story continuation before submitting.' : 'No speech captured — tap the microphone and try again, or type your continuation below.');
      announce('Please provide a story continuation before submitting.');
      if (source === 'text') { const ta = document.getElementById('da-story-text'); if (ta) ta.focus(); }
      return;
    }
    _grading = true;
    const micBtn = document.getElementById('story-rec');
    const textBtn = document.getElementById('da-story-submit-text');
    if (micBtn) micBtn.disabled = true;
    if (textBtn) { textBtn.disabled = true; textBtn.textContent = 'Grading…'; }
    setStatus('Grading your story…');
    announce('Grading your story.');
    try {
      const res = await Api.submitStory({ promptId: prompt._id, transcript: text });
      if (!_isCurrent()) return;
      const report = (res && res.attempt) || {};
      const scores = report.scores || {};
      const xpDirect = Number(res.xpEarned) || 0;
      const xpProg = Number(res.progression && res.progression.xpAwarded) || 0;
      const xpTotal = xpDirect + xpProg;
      const resultEl = document.getElementById('story-result');
      if (resultEl) {
        resultEl.innerHTML = `
          <div class="card card-2 da-story-result" tabindex="-1" id="da-story-result-card">
            <div class="row gap-sm" style="margin-bottom:14px;flex-wrap:wrap">
              <span class="pill sprout" style="font-size:14px;font-weight:700">Overall Score: ${scores.overall ?? 0}/100</span>
              ${xpTotal > 0
                ? `<span class="pill voice" style="font-size:13px;font-weight:700">+${xpTotal} XP earned</span>`
                : `<span class="pill" style="font-size:13px;font-weight:700">No XP awarded for this attempt</span>`}
            </div>
            ${xpDirect > 0 && xpProg > 0 ? `<div class="da-story-xp-breakdown">Story XP +${xpDirect} · First-completion bonus +${xpProg}</div>` : ''}
            <div class="grid grid-4 gap-xs" style="margin-bottom:14px">
              <div class="card da-story-score" style="text-align:center;padding:8px">
                <div class="eyebrow">Creativity</div>
                <div style="font-size:18px;font-weight:700;color:var(--purple)">${scores.creativity ?? 0}%</div>
              </div>
              <div class="card da-story-score" style="text-align:center;padding:8px">
                <div class="eyebrow">Coherence</div>
                <div style="font-size:18px;font-weight:700;color:var(--emerald)">${scores.coherence ?? 0}%</div>
              </div>
              <div class="card da-story-score" style="text-align:center;padding:8px">
                <div class="eyebrow">Vocabulary</div>
                <div style="font-size:18px;font-weight:700;color:var(--amber)">${scores.vocabulary ?? 0}%</div>
              </div>
              <div class="card da-story-score" style="text-align:center;padding:8px">
                <div class="eyebrow">Grammar Flow</div>
                <div style="font-size:18px;font-weight:700;color:var(--voice-blue)">${scores.grammarFlow ?? 0}%</div>
              </div>
            </div>
            <div style="font-size:14px;color:var(--color-text);line-height:1.5">${esc(report.feedback || '')}</div>
          </div>`;
      }
      if (xpTotal > 0 && typeof addStudentXP === 'function') addStudentXP(xpTotal);
      setStatus('Done! You can record or type another continuation.');
      announce('Story graded. Overall score ' + (scores.overall ?? 0) + ' out of 100.' + (xpTotal > 0 ? ' You earned ' + xpTotal + ' XP.' : ''));
      const rc = document.getElementById('da-story-result-card');
      if (rc) rc.focus();
    } catch (err) {
      if (_isCurrent()) {
        setStatus('Could not grade your story. Please try again.');
        announce('Could not grade your story. Please try again.');
        apiError(err);
        if (source === 'text') { const ta = document.getElementById('da-story-text'); if (ta) ta.focus(); }
        else if (micBtn) micBtn.focus();
      }
    } finally {
      _grading = false;
      const micNow = document.getElementById('story-rec');
      const textNow = document.getElementById('da-story-submit-text');
      if (micNow) micNow.disabled = false;
      if (textNow) { textNow.disabled = false; textNow.textContent = 'Submit typed continuation'; }
    }
  }

  function renderStoryView() {
    stopNarration();
    stopMic();
    const prompt = prompts[currentIndex];
    if (!prompt) { renderEmpty(); return; }

    mount.innerHTML = `
      <div class="da-story">
        <div class="da-story-hero">
          <p class="da-story-eyebrow">Reading Grimoires</p>
          <h1 class="da-story-title">Story Continuation</h1>
          <p class="da-story-sub">Listen to the opening narration, prepare your thoughts, and record or type your spoken continuation.</p>
          <div class="da-story-stats">
            <span class="da-story-stat">${prompts.length ? `${currentIndex + 1} of ${prompts.length} Stories` : 'Stories'}</span>
            <span class="da-story-stat">${esc(prompt.theme || 'Everyday Life')}</span>
            <span class="da-story-stat">${esc(prompt.level || 'Beginner')}</span>
          </div>
        </div>
        <span id="da-story-live" class="da-story-sr-only" aria-live="polite" aria-atomic="true"></span>

        <div class="card da-story-card">
          <div class="row gap-sm da-story-navrow">
            <div class="row gap-xs">
              <button type="button" class="btn btn-ghost btn-sm" id="prev-story-btn" ${currentIndex === 0 ? 'disabled' : ''} aria-label="Previous story">Previous Story</button>
              <button type="button" class="btn btn-ghost btn-sm" id="next-story-btn" ${currentIndex >= prompts.length - 1 ? 'disabled' : ''} aria-label="Next story">Next Story</button>
            </div>
          </div>

          <h2 class="da-story-card-title" tabindex="-1" id="da-story-title">${esc(prompt.title || 'Untitled Story')}</h2>

          ${prompt.openingNarration ? `
            <div class="da-story-narration">
              <div class="eyebrow" style="margin-bottom:6px">Opening Story Narration</div>
              <div class="da-story-narration-text">${esc(prompt.openingNarration)}</div>
              <button type="button" class="btn btn-outline btn-sm" id="da-story-listen" aria-pressed="false" aria-label="Listen to opening narration" style="margin-top:10px">Listen to Opening Narration</button>
            </div>
          ` : ''}

          <div class="passage-box da-story-task">
            <div class="eyebrow" style="margin-bottom:6px">Your Narration Task</div>
            <div style="font-size:15px;line-height:1.55">${esc(prompt.prompt)}</div>
          </div>

          ${prompt.suggestedWords && prompt.suggestedWords.length ? `
            <div class="row gap-xs" style="align-items:center;margin-bottom:16px;flex-wrap:wrap">
              <span style="font-size:12.5px;color:var(--cream-dim);font-weight:600">Suggested vocabulary:</span>
              ${prompt.suggestedWords.map(w => `<span class="pill sprout">${esc(w)}</span>`).join('')}
            </div>
          ` : ''}

          <div class="row gap-md da-story-speakrow">
            <button type="button" class="rec-btn" id="story-rec" aria-label="Record story continuation" aria-pressed="false">${ICONS.mic}</button>
            <div class="col" style="flex:1;min-width:0">
              <div id="story-status" style="font-weight:700;font-size:15px" role="status" aria-live="polite">Tap mic to speak your story continuation</div>
              <div id="story-transcript" style="font-size:14px;color:var(--cream-dim);margin-top:4px" aria-hidden="true"></div>
            </div>
          </div>

          <div class="da-story-textwrap">
            <label class="da-story-textlabel" for="da-story-text">Or type your continuation</label>
            <textarea id="da-story-text" class="da-story-textarea" rows="4" placeholder="Type your story continuation here and submit it for grading."></textarea>
            <div class="da-story-textactions">
              <button type="button" class="btn btn-primary btn-sm" id="da-story-submit-text">Submit typed continuation</button>
              <span class="da-story-textnote">Typed answers are graded the same way as spoken ones.</span>
            </div>
          </div>

          <div id="story-result" style="margin-top:18px" role="status" aria-live="polite"></div>
        </div>
      </div>
    `;

    const prevBtn = $('#prev-story-btn');
    if (prevBtn) {
      prevBtn.onclick = () => {
        if (currentIndex > 0) { currentIndex--; renderStoryView(); announce('Story ' + (currentIndex + 1) + ' of ' + prompts.length + '.'); }
      };
    }
    const nextBtn = $('#next-story-btn');
    if (nextBtn) {
      nextBtn.onclick = () => {
        if (currentIndex < prompts.length - 1) { currentIndex++; renderStoryView(); announce('Story ' + (currentIndex + 1) + ' of ' + prompts.length + '.'); }
      };
    }

    const listenBtn = $('#da-story-listen');
    if (listenBtn) {
      listenBtn.onclick = () => {
        const promptIdAtListen = prompt._id;
        if (typeof SpeechOutput !== 'undefined' && SpeechOutput.speaking) {
          SpeechOutput.stop();
          listenBtn.setAttribute('aria-pressed', 'false');
          listenBtn.textContent = 'Listen to Opening Narration';
          return;
        }
        if (typeof SpeechOutput !== 'undefined' && SpeechOutput.supported) {
          listenBtn.setAttribute('aria-pressed', 'true');
          listenBtn.textContent = 'Stop Narration';
          SpeechOutput.speak(prompt.openingNarration, {
            rate: 0.95,
            onEnd: () => {
              if (!_isCurrent()) return;
              if ((prompts[currentIndex] || {})._id !== promptIdAtListen) return;
              const b = document.getElementById('da-story-listen');
              if (b) { b.setAttribute('aria-pressed', 'false'); b.textContent = 'Listen to Opening Narration'; }
            },
          });
        } else if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(prompt.openingNarration);
          u.rate = 0.95;
          window.speechSynthesis.speak(u);
          toast('Playing opening story narration…', 'sprout');
        } else {
          toast('Text-to-speech not supported in browser', 'coral');
        }
      };
    }

    const textBtn = $('#da-story-submit-text');
    if (textBtn) {
      textBtn.onclick = () => {
        const ta = document.getElementById('da-story-text');
        gradeStory(ta ? ta.value : '', 'text');
      };
    }

    const recBtn = $('#story-rec');
    if (recBtn) {
      recBtn.onclick = () => {
        if (typeof SpeechInput === 'undefined' || !SpeechInput.supported) {
          toast('Speech recognition not supported in browser. Type your continuation instead.', 'coral');
          const ta = document.getElementById('da-story-text');
          if (ta) ta.focus();
          return;
        }
        if (!SpeechInput.listening) {
          stopNarration();
          recBtn.classList.add('on');
          recBtn.setAttribute('aria-pressed', 'true');
          setStatus('Listening to your story…');
          SpeechInput.start({
            onResult: ({ final, interim }) => {
              const el = document.getElementById('story-transcript');
              if (el && _isCurrent()) el.textContent = (final + ' ' + interim).trim();
            },
            onEnd: async (finalTranscript) => {
              recBtn.classList.remove('on');
              recBtn.setAttribute('aria-pressed', 'false');
              if (!_isCurrent()) return;
              if (_grading) return;
              if (!finalTranscript) {
                setStatus('No speech captured — tap to try again, or type your continuation below.');
                return;
              }
              await gradeStory(finalTranscript, 'speech');
            },
            onError: (e) => {
              recBtn.classList.remove('on');
              recBtn.setAttribute('aria-pressed', 'false');
              if (!_isCurrent()) return;
              setStatus('Mic error: ' + e);
              announce('Microphone error. You can type your continuation instead.');
            },
          });
        } else {
          SpeechInput.stop();
        }
      };
    }
  }

  renderLoading();
  let loaded;
  try {
    loaded = await Api.storyPrompts();
  } catch (err) {
    if (_isCurrent()) renderError(err);
    return;
  }
  if (!_isCurrent()) return;
  prompts = Array.isArray(loaded) ? loaded : [];
  if (!prompts.length) { renderEmpty(); return; }
  currentIndex = 0;
  renderStoryView();
};

/* ---------------------------- DEBATE ---------------------------- */
// Pure helper functions for debate module (can also be unit tested)
function debateCountWords(text) {
  if (!text || typeof text !== 'string') return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function debateCalculateScoreDeltas(current, previous) {
  if (!current || !previous) return null;
  const deltas = {};
  const metrics = ['logic', 'persuasion', 'clarity', 'vocabulary', 'structure', 'overall'];
  for (const m of metrics) {
    const curVal = current[m] ?? (m === 'logic' ? current.argument : m === 'persuasion' ? current.counterargument : 70);
    const prevVal = previous[m] ?? (m === 'logic' ? previous.argument : m === 'persuasion' ? previous.counterargument : 70);
    deltas[m] = Math.round(curVal - prevVal);
  }
  return deltas;
}

function debateFormatDeltaBadge(delta, suffix = '%') {
  if (delta === null || delta === undefined) return '';
  if (delta > 0) return `<span class="pill sprout" style="font-size:11px;padding:2px 6px;margin-left:4px;font-weight:700">+${delta}${suffix} 📈</span>`;
  if (delta < 0) return `<span class="pill coral" style="font-size:11px;padding:2px 6px;margin-left:4px;font-weight:700">${delta}${suffix} 📉</span>`;
  return `<span class="pill" style="font-size:11px;padding:2px 6px;margin-left:4px;color:var(--cream-dim)">0${suffix}</span>`;
}

VIEW_RENDERERS['debate'] = async (mount) => {
  // Practice mode: 'manual' (Choose my side) vs 'assigned' (Assign me a side)
  let practiceMode = localStorage.getItem('lingrow_debate_mode') || 'manual';
  let arenaMode = 'ai'; // 'ai' (vs Veritas-Drake) | 'live' (1v1 Student WebRTC Voice)

  // Timers state & intervals
  let prepInterval = null;
  let speakInterval = null;
  let debateRecElapsedTimer = null;
  let arenaPollInterval = null;
  let arenaQueuePoll = null;
  let arenaQueueNudgeTimer = null;
  let prepSecondsRemaining = 120; // 2 minutes prep timer
  let targetDurationSeconds = 120; // 60, 120, or 180 seconds
  let speakingStartTime = null;

  // Track previous attempt on same topic/stance for score delta comparisons
  let previousAttemptReport = null;

  function clearAllTimers() {
    if (prepInterval) { clearInterval(prepInterval); prepInterval = null; }
    if (speakInterval) { clearInterval(speakInterval); speakInterval = null; }
    if (debateRecElapsedTimer) { clearInterval(debateRecElapsedTimer); debateRecElapsedTimer = null; }
    if (arenaPollInterval) { clearInterval(arenaPollInterval); arenaPollInterval = null; }
    if (arenaQueuePoll) { clearInterval(arenaQueuePoll); arenaQueuePoll = null; }
    if (arenaQueueNudgeTimer) { clearTimeout(arenaQueueNudgeTimer); arenaQueueNudgeTimer = null; }
    const recTimerEl = typeof document !== 'undefined' && document.getElementById('debate-rec-timer');
    if (recTimerEl) recTimerEl.style.display = 'none';
    if (typeof window !== 'undefined' && window.PeerWebRTC && typeof window.PeerWebRTC.disconnect === 'function') {
      try { window.PeerWebRTC.disconnect(true); } catch (_) {}
    }
  }

  function renderArenaModeSwitcher(active = arenaMode) {
    return `
      <div class="debate-segmented" id="arena-mode-switcher" role="tablist" aria-label="Debate mode">
        <button type="button" id="btn-arena-ai" class="debate-seg-btn ${active === 'ai' ? 'active' : ''}" role="tab" aria-selected="${active === 'ai'}">Veritas-Drake AI</button>
        <button type="button" id="btn-arena-live" class="debate-seg-btn ${active === 'live' ? 'active' : ''}" role="tab" aria-selected="${active === 'live'}">Live peer</button>
      </div>
    `;
  }

  function bindArenaModeSwitcher() {
    const btnAi = $('#btn-arena-ai');
    const btnLive = $('#btn-arena-live');
    if (btnAi) {
      btnAi.onclick = () => {
        if (arenaMode === 'ai') return;
        arenaMode = 'ai';
        clearAllTimers();
        renderDebateView();
      };
    }
    if (btnLive) {
      btnLive.onclick = () => {
        if (arenaMode === 'live') return;
        arenaMode = 'live';
        clearAllTimers();
        renderLiveDebateHub();
      };
    }
  }

  function formatTimer(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? '0' : ''}${rem}`;
  }

  function renderDebateSvgChart(series) {
    const labels = series.labels || [];
    const n = labels.length;
    if (n === 0) {
      return '<div style="text-align:center;color:var(--cream-dim);padding:20px;font-size:13px">No historical scores available yet.</div>';
    }

    const width = 560;
    const height = 180;
    const padL = 36;
    const padR = 20;
    const padT = 16;
    const padB = 28;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const getY = (val) => padT + (100 - Math.max(0, Math.min(100, val))) * (plotH / 100);
    const getX = (idx) => n === 1 ? padL + plotW / 2 : padL + idx * (plotW / (n - 1));

    // Y Grid lines: 20, 40, 60, 80, 100
    const gridLevels = [20, 40, 60, 80, 100];
    const gridLinesSvg = gridLevels.map(lvl => {
      const y = getY(lvl);
      return `
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 3" />
        <text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="var(--cream-dim)">${lvl}</text>
      `;
    }).join('');

    // X Labels
    const xLabelsSvg = labels.map((lbl, idx) => {
      const x = getX(idx);
      return `<text x="${x}" y="${height - 8}" text-anchor="middle" font-size="10" fill="var(--cream-dim)">${lbl}</text>`;
    }).join('');

    // Metric configs
    const metrics = [
      { key: 'logic', color: '#8b5cf6' },
      { key: 'persuasion', color: '#10b981' },
      { key: 'clarity', color: '#06b6d4' },
      { key: 'vocabulary', color: '#f59e0b' },
      { key: 'structure', color: '#f43f5e' },
    ];

    const linesAndDotsSvg = metrics.map(m => {
      const data = series[m.key] || [];
      const validPoints = [];
      const dotsSvg = [];
      data.forEach((val, idx) => {
        if (typeof val === 'number' && !isNaN(val)) {
          const x = getX(idx);
          const y = getY(val);
          validPoints.push(`${x},${y}`);
          dotsSvg.push(`
            <circle cx="${x}" cy="${y}" r="3.5" fill="${m.color}" stroke="var(--ink)" stroke-width="1.5">
              <title>${m.key}: ${val}%</title>
            </circle>
          `);
        }
      });
      const polyline = validPoints.length > 1
        ? `<polyline points="${validPoints.join(' ')}" fill="none" stroke="${m.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.9" />`
        : '';
      return polyline + dotsSvg.join('');
    }).join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;max-height:220px;display:block">
        ${gridLinesSvg}
        ${xLabelsSvg}
        ${linesAndDotsSvg}
      </svg>
    `;
  }

  async function showDebateHistoryDrawer() {
    let historyData = null;
    try {
      historyData = await Api.debateHistory();
    } catch (err) {
      toast('Failed to load debate history: ' + (err.message || 'Offline'), 'coral');
      return;
    }

    const { attempts = [], series = {}, averages = {}, weakestSkill = null } = historyData || {};

    const existingOverlay = document.querySelector('.debate-history-modal-overlay');
    if (existingOverlay) existingOverlay.remove();

    const overlay = el(`
      <div class="modal-overlay debate-history-modal-overlay" style="z-index:1200">
        <div class="modal" style="max-width:720px;width:95%;max-height:90vh;padding:24px;position:relative">
          <div class="row" style="align-items:center;margin-bottom:16px">
            <div>
              <h2 style="font-size:20px;margin:0;color:var(--cream-bright);display:flex;align-items:center;gap:8px">
                📊 Collegiate Debate Skill Trends
              </h2>
              <div style="font-size:13px;color:var(--cream-dim);margin-top:2px">
                Performance trajectory across your recent speeches.
              </div>
            </div>
            <div class="spacer"></div>
            <button class="icon-btn" id="btn-close-debate-history" style="font-size:18px;color:var(--cream-dim)">${ICONS.x}</button>
          </div>

          ${attempts.length === 0 ? `
            <div style="text-align:center;padding:40px 16px">
              <div style="font-size:42px;margin-bottom:12px">🎙️</div>
              <h3 style="font-size:17px;color:var(--cream-bright);margin-bottom:6px">No Debate Speeches Yet</h3>
              <p style="font-size:13.5px;color:var(--cream-dim);max-width:440px;margin:0 auto">
                Deliver your first collegiate speech in the Debate Arena to begin tracking your trend lines across logic, persuasion, clarity, vocabulary, and structure!
              </p>
            </div>
          ` : `
            <!-- Weakest Skill & Coaching Tip Card (Phase 4 Item 4) -->
            ${weakestSkill ? `
              <div style="background:linear-gradient(135deg, rgba(244,63,94,0.12), rgba(139,92,246,0.10));border:1.5px solid var(--coral);border-radius:12px;padding:14px 16px;margin-bottom:18px">
                <div class="row gap-sm" style="align-items:flex-start">
                  <span style="font-size:24px">🎯</span>
                  <div style="flex:1">
                    <div class="row" style="align-items:center;gap:8px">
                      <strong style="color:var(--coral);font-size:14.5px">Primary Growth Area: ${esc(weakestSkill.skill.toUpperCase())}</strong>
                      <span class="pill coral" style="font-size:11px;padding:2px 8px">${weakestSkill.average}% Recent Avg</span>
                    </div>
                    <div style="font-size:13.5px;color:var(--cream-bright);margin-top:4px;line-height:1.5">
                      💡 <strong>Collegiate Coaching Tip:</strong> ${esc(weakestSkill.tip)}
                    </div>
                  </div>
                </div>
              </div>
            ` : ''}

            <!-- 5-Metric Average Tiles -->
            <div class="grid grid-5 gap-xs" style="margin-bottom:20px">
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Logic</div>
                <div style="font-size:17px;font-weight:700;color:var(--purple)">${averages.logic != null ? `${averages.logic}%` : 'N/A'}</div>
              </div>
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Persuasion</div>
                <div style="font-size:17px;font-weight:700;color:var(--emerald)">${averages.persuasion != null ? `${averages.persuasion}%` : 'N/A'}</div>
              </div>
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Clarity</div>
                <div style="font-size:17px;font-weight:700;color:var(--cyan)">${averages.clarity != null ? `${averages.clarity}%` : 'N/A'}</div>
              </div>
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Vocabulary</div>
                <div style="font-size:17px;font-weight:700;color:var(--amber)">${averages.vocabulary != null ? `${averages.vocabulary}%` : 'N/A'}</div>
              </div>
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Structure</div>
                <div style="font-size:17px;font-weight:700;color:var(--coral)">${averages.structure != null ? `${averages.structure}%` : 'N/A'}</div>
              </div>
            </div>

            <!-- SVG Multi-Metric Trend Chart -->
            <div style="background:var(--panel-2);border:1px solid var(--line);border-radius:12px;padding:16px;margin-bottom:20px">
              <div class="row" style="align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
                <strong style="font-size:13.5px;color:var(--cream-bright)">📈 Rubric Metric Trends (Last ${series.labels?.length || 0} Speeches)</strong>
                <div class="spacer"></div>
                <!-- Legend -->
                <div class="row gap-xs" style="flex-wrap:wrap;font-size:11.5px">
                  <span style="color:var(--purple);display:flex;align-items:center;gap:4px">● Logic</span>
                  <span style="color:var(--emerald);display:flex;align-items:center;gap:4px">● Persuasion</span>
                  <span style="color:var(--cyan);display:flex;align-items:center;gap:4px">● Clarity</span>
                  <span style="color:var(--amber);display:flex;align-items:center;gap:4px">● Vocab</span>
                  <span style="color:var(--coral);display:flex;align-items:center;gap:4px">● Structure</span>
                </div>
              </div>
              <div style="width:100%;overflow-x:auto">
                ${renderDebateSvgChart(series)}
              </div>
            </div>

            <!-- Recent Speeches History List -->
            <div>
              <div class="eyebrow" style="margin-bottom:10px">Recent Speeches (Chronological)</div>
              <div class="col gap-xs" style="max-height:220px;overflow-y:auto;padding-right:4px">
                ${attempts.map(a => {
                  const sc = a.scores || {};
                  const topicTitle = a.topic?.topic || 'Collegiate Debate Topic';
                  const dateStr = a.createdAt ? new Date(a.createdAt).toLocaleDateString() : '';
                  return `
                    <div style="background:var(--card-sub);border:1px solid var(--line);border-radius:8px;padding:8px 12px;display:flex;align-items:center;gap:10px">
                      <span class="pill ${a.stance === 'for' ? 'voice' : 'warn'}" style="font-size:10.5px;padding:2px 6px">
                        ${(a.stance || 'FOR').toUpperCase()}
                      </span>
                      <div style="flex:1;min-width:0">
                        <div style="font-size:13px;font-weight:600;color:var(--cream-bright);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                          ${esc(topicTitle)}
                        </div>
                        <div style="font-size:11px;color:var(--cream-dim)">
                          ${dateStr} • L:${sc.logic ?? sc.argument ?? 70}% P:${sc.persuasion ?? sc.counterargument ?? 70}% C:${sc.clarity ?? 70}% V:${sc.vocabulary ?? 70}% S:${sc.structure != null ? `${sc.structure}%` : 'N/A'}
                        </div>
                      </div>
                      <span class="pill sprout" style="font-size:12px;font-weight:700">
                        ${sc.overall ?? 70}%
                      </span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `}
        </div>
      </div>
    `);

    document.body.appendChild(overlay);

    const closeBtn = overlay.querySelector('#btn-close-debate-history');
    if (closeBtn) closeBtn.onclick = () => overlay.remove();
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
  }

  function debateCancelSpeechSynthesis() {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  function handleDebateLeave() {
    debateCancelSpeechSynthesis();
    clearAllTimers();
  }
  window.addEventListener('hashchange', handleDebateLeave);
  window.addEventListener('popstate', handleDebateLeave);
  window.addEventListener('beforeunload', handleDebateLeave);

  renderDebateView();

  async function renderDebateView(overrideTopicData = null) {
    clearAllTimers();
    debateCancelSpeechSynthesis();
    if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) {
      SpeechInput.stop();
    }

    mount.innerHTML = `<div class="card">${wave(5)}</div>`;

    let topicData = overrideTopicData;
    if (!topicData) {
      try {
        topicData = await Api.nextDebateTopic({
          assignStance: practiceMode === 'assigned',
        });
      } catch (err) {
        // Level Gate UX (Phase 3 Item 6)
        if (err.status === 403 || err.locked) {
          const reqLevel = err.data?.requiredLevel || err.requiredLevel;
          const reqXp = err.data?.requiredXp ?? err.requiredXp;
          const curXp = err.data?.currentXp ?? err.currentXp ?? (typeof S !== 'undefined' && S.user ? S.user.xp : null);
          const hasServerData = Boolean(reqLevel && reqXp != null);
          const xpNeeded = hasServerData && curXp != null ? Math.max(0, reqXp - curXp) : null;

          mount.innerHTML = `
            <div class="col gap-md">
              <div class="card card-white-accent" style="text-align:center;padding:40px 24px">
                <div style="font-size:48px;margin-bottom:14px">🔒</div>
                <h2 style="font-size:22px;color:var(--cream-bright);margin-bottom:8px">Collegiate Debate Practice Locked</h2>
                <p style="font-size:14.5px;color:var(--cream-dim);max-width:520px;margin:0 auto 20px auto;line-height:1.6">
                  ${hasServerData
                    ? `Collegiate Debate requires <strong style="color:var(--cyan)">${esc(reqLevel)} Level</strong> or a minimum of <strong style="color:var(--emerald)">${reqXp} XP</strong> to unlock.`
                    : 'Collegiate Debate practice requires a higher level standing to unlock. Complete foundational reading and grammar modules to gain XP and unlock this arena.'}
                </p>
                ${hasServerData && xpNeeded != null ? `
                  <div class="card card-sub" style="max-width:380px;margin:0 auto 24px auto;padding:16px 20px">
                    <div class="row" style="font-size:14px;margin-bottom:8px">
                      <span>Your Current XP:</span>
                      <div class="spacer"></div>
                      <strong>${curXp} XP</strong>
                    </div>
                    <div class="row" style="font-size:14px;color:var(--amber)">
                      <span>XP Needed to Unlock:</span>
                      <div class="spacer"></div>
                      <strong>+${xpNeeded} XP</strong>
                    </div>
                  </div>
                ` : ''}
                <div class="row gap-sm" style="justify-content:center;flex-wrap:wrap">
                  <button class="btn btn-primary" data-nav="read-aloud">Practice Read Aloud (+XP) ${ICONS.arrowRight}</button>
                  <button class="btn btn-outline" data-nav="grammar">Practice Grammar</button>
                </div>
              </div>
            </div>
          `;
          return;
        }

        topicData = {
          topic: null,
          unattemptedRemaining: 0,
          totalTopicsCount: 0,
          suggestedStance: 'for',
          assignedStance: 'for',
        };
      }
    }

    let topic = topicData.topic || {
      _id: null,
      topic: 'Should social media platforms verify the identity of every user?',
      level: 'Advanced',
      difficulty: 'advanced',
      tags: ['Ethics', 'Privacy', 'Technology'],
      keyTerms: [
        { term: 'Algorithmic accountability', meaning: 'The principle that automated systems should be transparent and answerable for their impact.' },
        { term: 'Digital sovereignty', meaning: 'The control an individual or nation maintains over their digital data and presence.' },
      ],
      context: 'Identity verification could reduce online harassment and bot networks, but raises serious privacy and surveillance concerns.',
      forKeyPoints: ['Reduces fake bot accounts and online harassment', 'Increases user accountability for digital statements'],
      againstKeyPoints: ['Presents severe user privacy and data breach risks', 'Restricts freedom of speech for whistleblowers'],
    };

    // Determine initial stance based on practice mode and server recommendation
    let selectedStance = 'for';
    if (practiceMode === 'assigned') {
      selectedStance = (topicData.assignedStance || topicData.suggestedStance || 'for').toLowerCase();
    } else if (topicData.suggestedStance) {
      selectedStance = topicData.suggestedStance.toLowerCase();
    }

    const difficultyLabel = topic.difficulty || topic.level || 'Intermediate';
    const diffLower = String(difficultyLabel).toLowerCase();
    const difficultyClass = diffLower === 'beginner' ? 'sprout' : diffLower === 'advanced' ? 'purple' : 'voice';

    // Track input mode: Speech mic vs Typed input
    let isTypedInputMode = !SpeechInput.supported;

    const hasContext = Boolean(topic.context);
    const hasTerms = Array.isArray(topic.keyTerms) && topic.keyTerms.length > 0;
    const defaultPrepTab = 'arguments';

    mount.innerHTML = `
      <div class="debate-shell">
        <header class="debate-topbar">
          <div class="debate-brand">
            <div>
              <h2 class="debate-brand-title">Dragon Debate Arena</h2>
              <div class="debate-brand-sub">Opening speech, counter-rebuttal, and closing verdict</div>
            </div>
            ${renderArenaModeSwitcher('ai')}
          </div>
          <div class="debate-topbar-right">
            <span class="debate-stats-line" id="unseen-pill">
              <strong>${topicData.unattemptedRemaining || 0}</strong> left${topicData.fullyPracticedCount !== undefined ? `, ${topicData.fullyPracticedCount} mastered` : ''}
            </span>
            <button type="button" class="debate-link-btn" id="btn-toggle-debate-history" title="View your debate history and skill trends">History</button>
          </div>
        </header>

        <div id="debate-retry-notice" class="debate-notice" style="${topicData.retry ? '' : 'display:none;'}">
          <div id="debate-retry-notice-text">
            <strong>You have practiced every available motion on both sides.</strong>
            ${topicData.previousBestScore ? ` Try beating your previous best of ${topicData.previousBestScore}/100.` : ' Run this topic again to tighten your delivery.'}
          </div>
        </div>

        <div class="debate-workspace">
          <section class="debate-stage">
            <nav class="debate-stepper" id="debate-stepper" aria-label="Debate round progress">
              <span class="debate-step is-active" data-step="1" aria-current="step"><span class="debate-step-num">1</span>Opening</span>
              <span class="debate-step-sep" aria-hidden="true"></span>
              <span class="debate-step" data-step="2"><span class="debate-step-num">2</span>Rebuttal</span>
              <span class="debate-step-sep" aria-hidden="true"></span>
              <span class="debate-step" data-step="3"><span class="debate-step-num">3</span>Closing</span>
            </nav>

            <div class="debate-motion-block" id="debate-motion-block">
              <div class="debate-meta-row">
                <div class="debate-meta-tags" id="debate-meta-tags">
                  <span class="debate-meta-tag">${esc(difficultyLabel)}</span>
                  ${topicData.bestScoreOnTopic != null ? `<span class="debate-meta-tag is-best">Best ${topicData.bestScoreOnTopic}/100</span>` : ''}
                  ${practiceMode === 'assigned' ? `<span class="debate-meta-tag is-assigned">Assigned side: ${selectedStance === 'for' ? 'For' : 'Against'}</span>` : ''}
                </div>
                <button type="button" class="debate-next-btn" id="skip-topic-btn" title="Load another debate topic">New topic</button>
              </div>
              <h3 class="debate-motion" id="debate-motion-text">${esc(topic.topic)}</h3>
            </div>

            <div class="debate-controls-row">
              <div class="debate-stance-group">
                <span class="debate-control-caption">Your side</span>
                <button type="button" class="debate-side-btn ${selectedStance === 'for' ? 'is-active-for' : ''}" id="btn-stance-for" data-stance="for" ${practiceMode === 'assigned' ? 'disabled' : ''}>For</button>
                <button type="button" class="debate-side-btn ${selectedStance === 'against' ? 'is-active-against' : ''}" id="btn-stance-against" data-stance="against" ${practiceMode === 'assigned' ? 'disabled' : ''}>Against</button>
              </div>
              <div class="row gap-xs" role="group" aria-label="Stance assignment">
                <button type="button" class="debate-mode-btn ${practiceMode === 'manual' ? 'active' : ''}" id="btn-mode-manual">Choose side</button>
                <button type="button" class="debate-mode-btn ${practiceMode === 'assigned' ? 'active' : ''}" id="btn-mode-assigned">Random side</button>
              </div>
            </div>

            <div class="debate-speak-panel">
              <div id="timer-countdown-bar" style="display:none;padding:10px 14px;background:var(--panel-2);border-radius:10px;border-left:3px solid var(--debate-brass);align-items:center;gap:10px">
                <span id="countdown-icon">⏳</span>
                <span id="countdown-text" style="font-size:13px;font-weight:700;color:var(--color-text)">Prep remaining: 02:00</span>
                <div class="spacer"></div>
                <span id="countdown-sub" style="font-size:12px;color:var(--color-text-muted)">Outline three points</span>
              </div>

              ${!SpeechInput.supported ? `
                <div class="debate-notice">
                  Speech recognition is unavailable in this browser. Type your argument below instead.
                </div>
              ` : ''}

              <div id="speech-input-section" style="${isTypedInputMode ? 'display:none;' : ''}">
                <div class="debate-mic-stage">
                  <button type="button" class="rec-btn" id="debate-rec" aria-label="Record debate speech">${ICONS.mic}</button>
                  <div id="debate-rec-timer" class="debate-rec-timer" style="display:none" aria-live="off">
                    <span class="debate-rec-dot" aria-hidden="true"></span>
                    <span id="debate-rec-timer-text">00:00</span>
                  </div>
                  <div id="debate-status" class="debate-mic-status">Start speaking</div>
                  <div id="debate-live-transcript" class="debate-live-transcript"></div>
                </div>
              </div>

              <div id="typed-input-section" style="${!isTypedInputMode ? 'display:none;' : ''}">
                <div style="margin-bottom:8px;display:flex;align-items:center">
                  <label class="debate-control-caption" for="debate-typed-text" style="margin:0">Your argument</label>
                  <div class="spacer"></div>
                  <span id="typed-word-counter" class="pill coral" style="font-size:11.5px">0 / 40 min words</span>
                </div>
                <textarea id="debate-typed-text" class="debate-typed-input" rows="5" placeholder="Write your opening argument (at least 40 words)…" aria-label="Debate argument draft"></textarea>
                <div class="row gap-sm" style="margin-top:10px;align-items:center;flex-wrap:wrap">
                  <button type="button" class="btn btn-primary btn-sm" id="btn-submit-typed" disabled>Submit argument</button>
                  ${SpeechInput.supported ? `<button type="button" class="debate-link-btn" id="btn-back-to-mic">Use microphone</button>` : ''}
                </div>
              </div>

              <div class="debate-toolbar">
                <div class="debate-limit-group" id="limit-pills-row">
                  <span class="debate-control-caption">Duration</span>
                  <button type="button" class="debate-limit-pill ${targetDurationSeconds === 60 ? 'sprout font-bold' : ''}" data-target-sec="60">1 min</button>
                  <button type="button" class="debate-limit-pill ${targetDurationSeconds === 120 ? 'sprout font-bold' : ''}" data-target-sec="120">2 min</button>
                  <button type="button" class="debate-limit-pill ${targetDurationSeconds === 180 ? 'sprout font-bold' : ''}" data-target-sec="180">3 min</button>
                </div>
                <div class="row gap-xs" style="align-items:center">
                  <button type="button" class="debate-link-btn" id="btn-prep-timer" title="Start a 2-minute preparation timer">Prep 2:00</button>
                  <button type="button" class="debate-link-btn" id="btn-skip-prep" style="display:none">Skip prep</button>
                  ${SpeechInput.supported ? `
                    <button type="button" class="debate-link-btn" id="btn-toggle-input-mode" title="Switch between microphone and typing">Type instead</button>
                  ` : ''}
                </div>
              </div>

              <div id="transcript-review-box" style="display:none;background:var(--color-surface);padding:16px 18px;border-radius:12px;border:1px solid var(--color-border)">
                <div class="row" style="align-items:center;margin-bottom:8px">
                  <strong style="color:var(--color-text);font-size:13.5px">Review transcript</strong>
                  <div class="spacer"></div>
                  <span id="review-word-count-badge" class="pill sprout" style="font-size:11.5px">0 words</span>
                </div>
                <textarea id="debate-review-textarea" rows="4" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:8px;background:var(--card-sub);color:var(--cream-bright);border:1px solid var(--line);font-size:14px;line-height:1.55;resize:vertical" aria-label="Debate argument review"></textarea>
                <div id="review-error-box" style="display:none;margin-top:8px;padding:8px 12px;background:rgba(239,68,68,0.12);border:1px solid var(--coral);border-radius:6px;font-size:12.5px;color:var(--coral)"></div>
                <div class="row gap-sm" style="margin-top:12px;align-items:center;flex-wrap:wrap">
                  <button class="btn btn-primary btn-sm" id="btn-submit-review">🚀 Submit for Evaluation</button>
                  <button class="btn btn-outline btn-sm" id="btn-re-record">🔄 Re-record</button>
                </div>
              </div>

              <!-- Evaluation Results Section -->
              <div id="debate-result"></div>
            </div>
          </section>

          <!-- Right: Tabbed Prep Brief (no nested box stack) -->
          <aside class="debate-prep" aria-label="Debate prep brief">
            <div class="debate-prep-heading">Brief</div>
            <div class="debate-prep-tabs" role="tablist">
              <button type="button" class="debate-prep-tab ${defaultPrepTab === 'arguments' ? 'active' : ''}" data-prep-tab="arguments">Arguments</button>
              <button type="button" class="debate-prep-tab" data-prep-tab="context" id="debate-context-tab" style="${hasContext ? '' : 'display:none;'}">Context</button>
              <button type="button" class="debate-prep-tab" data-prep-tab="terms" id="debate-terms-tab" style="${hasTerms ? '' : 'display:none;'}">Key terms (${hasTerms ? topic.keyTerms.length : 0})</button>
            </div>

            <div class="debate-prep-pane ${defaultPrepTab === 'arguments' ? 'active' : ''}" data-prep-pane="arguments" id="stance-hints-box">
              <div class="debate-prep-sub" id="hints-title">
                ${selectedStance === 'for' ? 'Points for' : 'Points against'}
              </div>
              <ul id="hints-list" class="debate-prep-list">
                ${((selectedStance === 'for' ? topic.forKeyPoints : topic.againstKeyPoints) || ['Articulate your points with clear evidence and logical progression.']).map(p => `<li>${esc(p)}</li>`).join('')}
              </ul>
            </div>

            <div class="debate-prep-pane" data-prep-pane="context" id="debate-context-pane">
              <p style="margin:0;color:var(--color-text)" id="debate-context-text">${esc(topic.context || '')}</p>
            </div>

            <div class="debate-prep-pane" data-prep-pane="terms" id="debate-terms-pane">
              ${(topic.keyTerms || []).map(kt => `
                <div class="debate-term-item">
                  <div class="debate-term-word">${esc(kt.term)}</div>
                  <div class="debate-term-meaning">${esc(kt.meaning)}</div>
                </div>
              `).join('')}
            </div>
          </aside>
        </div>
      </div>
    `;

    // 1. Next / Skip Topic Handler + Prep Brief Tabs
    bindArenaModeSwitcher();
    $$('[data-prep-tab]').forEach((tabBtn) => {
      tabBtn.onclick = () => {
        const target = tabBtn.dataset.prepTab;
        $$('[data-prep-tab]').forEach((b) => b.classList.toggle('active', b === tabBtn));
        $$('[data-prep-pane]').forEach((pane) => pane.classList.toggle('active', pane.dataset.prepPane === target));
      };
    });
    function applyTopicInPlace(nextTopicData) {
      topicData = nextTopicData;
      topic = topicData.topic || topic;
      previousAttemptReport = null;
      if (typeof currentIdempotencyKey !== 'undefined') currentIdempotencyKey = null;

      if (practiceMode === 'assigned') {
        selectedStance = (topicData.assignedStance || topicData.suggestedStance || 'for').toLowerCase();
      } else if (topicData.suggestedStance) {
        selectedStance = topicData.suggestedStance.toLowerCase();
      }

      const nextDiff = topic.difficulty || topic.level || 'Intermediate';
      const statsEl = $('#unseen-pill');
      if (statsEl) {
        statsEl.innerHTML = `<strong>${topicData.unattemptedRemaining || 0}</strong> left${topicData.fullyPracticedCount !== undefined ? `, ${topicData.fullyPracticedCount} mastered` : ''}`;
      }

      const retryEl = $('#debate-retry-notice');
      const retryTextEl = $('#debate-retry-notice-text');
      if (retryEl && retryTextEl) {
        if (topicData.retry) {
          retryEl.style.display = '';
          retryTextEl.innerHTML = `<strong>You have practiced every available motion on both sides.</strong>${topicData.previousBestScore ? ` Try beating your previous best of ${topicData.previousBestScore}/100.` : ' Run this topic again to tighten your delivery.'}`;
        } else {
          retryEl.style.display = 'none';
        }
      }

      const metaTagsEl = $('#debate-meta-tags');
      if (metaTagsEl) {
        metaTagsEl.innerHTML = `
          <span class="debate-meta-tag">${esc(nextDiff)}</span>
          ${topicData.bestScoreOnTopic != null ? `<span class="debate-meta-tag is-best">Best ${topicData.bestScoreOnTopic}/100</span>` : ''}
          ${practiceMode === 'assigned' ? `<span class="debate-meta-tag is-assigned">Assigned side: ${selectedStance === 'for' ? 'For' : 'Against'}</span>` : ''}
        `;
      }

      const motionEl = $('#debate-motion-text');
      if (motionEl) motionEl.textContent = topic.topic || '';

      const nextHasCtx = Boolean(topic.context);
      const nextTerms = Array.isArray(topic.keyTerms) ? topic.keyTerms : [];
      const ctxTab = $('#debate-context-tab');
      const ctxText = $('#debate-context-text');
      if (ctxTab) ctxTab.style.display = nextHasCtx ? '' : 'none';
      if (ctxText) ctxText.textContent = topic.context || '';

      const termsTab = $('#debate-terms-tab');
      const termsPane = $('#debate-terms-pane');
      if (termsTab) {
        termsTab.style.display = nextTerms.length > 0 ? '' : 'none';
        termsTab.textContent = `Key terms (${nextTerms.length})`;
      }
      if (termsPane) {
        termsPane.innerHTML = nextTerms.map((kt) => `
          <div class="debate-term-item">
            <div class="debate-term-word">${esc(kt.term)}</div>
            <div class="debate-term-meaning">${esc(kt.meaning)}</div>
          </div>
        `).join('');
      }

      updateStanceUI();

      // Clear prior recording / review / result state cleanly
      const liveTr = $('#debate-live-transcript');
      if (liveTr) liveTr.textContent = '';
      const typedEl = $('#debate-typed-text');
      if (typedEl) {
        typedEl.value = '';
        const counter = $('#typed-word-counter');
        if (counter) { counter.textContent = '0 / 40 min words'; counter.className = 'pill coral'; }
        const subTyped = $('#btn-submit-typed');
        if (subTyped) subTyped.disabled = true;
      }
      const reviewEl = $('#transcript-review-box');
      if (reviewEl) reviewEl.style.display = 'none';
      const resultEl = $('#debate-result');
      if (resultEl) resultEl.innerHTML = '';
      const statusEl = $('#debate-status');
      if (statusEl) statusEl.textContent = 'Start speaking';
      const timerBarEl = $('#timer-countdown-bar');
      if (timerBarEl) timerBarEl.style.display = 'none';
      const prepBtnEl = $('#btn-prep-timer');
      if (prepBtnEl) prepBtnEl.style.display = '';
      const skipPrepEl = $('#btn-skip-prep');
      if (skipPrepEl) skipPrepEl.style.display = 'none';
      const recTimerTextEl = $('#debate-rec-timer-text');
      if (recTimerTextEl) recTimerTextEl.textContent = '00:00';
      setDebateStep(1);
    }

    function setDebateStep(activeStep) {
      const stepper = $('#debate-stepper');
      if (!stepper) return;
      stepper.querySelectorAll('.debate-step').forEach((el) => {
        const n = Number(el.dataset.step);
        el.classList.toggle('is-done', n < activeStep);
        el.classList.toggle('is-active', n === activeStep);
        if (n === activeStep) el.setAttribute('aria-current', 'step');
        else el.removeAttribute('aria-current');
      });
    }

    async function loadNewMotionInPlace(assignStance = practiceMode === 'assigned') {
      clearAllTimers();
      debateCancelSpeechSynthesis();
      if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) {
        SpeechInput.stop();
      }
      const skipBtn = $('#skip-topic-btn');
      const motionBlock = $('#debate-motion-block');
      if (skipBtn) { skipBtn.disabled = true; skipBtn.textContent = 'Loading…'; }
      if (motionBlock) motionBlock.classList.add('is-updating');
      try {
        const fresh = await Api.nextDebateTopic({ assignStance });
        applyTopicInPlace(fresh);
      } catch (err) {
        toast(err.message || 'Could not load a new topic', 'coral');
      } finally {
        if (skipBtn) { skipBtn.disabled = false; skipBtn.textContent = 'New topic'; }
        if (motionBlock) motionBlock.classList.remove('is-updating');
      }
    }

    $('#skip-topic-btn').onclick = () => loadNewMotionInPlace();

    const btnHistory = $('#btn-toggle-debate-history');
    if (btnHistory) {
      btnHistory.onclick = showDebateHistoryDrawer;
    }

    // 3. Mode Toggle Handlers
    $('#btn-mode-manual').onclick = () => {
      practiceMode = 'manual';
      localStorage.setItem('lingrow_debate_mode', 'manual');
      toast('Switched to manual stance selection', 'sprout');
      renderDebateView(topicData);
    };

    $('#btn-mode-assigned').onclick = async () => {
      practiceMode = 'assigned';
      localStorage.setItem('lingrow_debate_mode', 'assigned');
      toast('Requesting randomly assigned stance…', 'voice');
      try {
        const fresh = await Api.nextDebateTopic({
          assignStance: true,
        });
        renderDebateView(fresh);
      } catch (e) {
        renderDebateView();
      }
    };

    // 4. Stance Button Handlers (Only active in manual mode)
    const btnFor = $('#btn-stance-for');
    const btnAgainst = $('#btn-stance-against');
    const hintsTitle = $('#hints-title');
    const hintsList = $('#hints-list');

    function updateStanceUI() {
      if (selectedStance === 'for') {
        btnFor.className = 'debate-side-btn is-active-for';
        btnAgainst.className = 'debate-side-btn';
        hintsTitle.textContent = 'Points for';
        hintsList.innerHTML = (topic.forKeyPoints || []).map((p) => `<li>${esc(p)}</li>`).join('');
      } else {
        btnFor.className = 'debate-side-btn';
        btnAgainst.className = 'debate-side-btn is-active-against';
        hintsTitle.textContent = 'Points against';
        hintsList.innerHTML = (topic.againstKeyPoints || []).map((p) => `<li>${esc(p)}</li>`).join('');
      }
    }

    if (practiceMode === 'manual') {
      btnFor.onclick = () => { selectedStance = 'for'; updateStanceUI(); };
      btnAgainst.onclick = () => { selectedStance = 'against'; updateStanceUI(); };
    }

    // 5. Target Duration Selector
    $$('#limit-pills-row button').forEach((btn) => {
      btn.onclick = () => {
        targetDurationSeconds = Number(btn.dataset.targetSec) || 120;
        $$('#limit-pills-row button').forEach((b) => b.classList.remove('sprout', 'font-bold'));
        btn.classList.add('sprout', 'font-bold');
        toast(`Speaking limit set to ${formatTimer(targetDurationSeconds)}`, 'sprout');
      };
    });

    // 6. Prep Timer Handlers
    const btnPrepTimer = $('#btn-prep-timer');
    const btnSkipPrep = $('#btn-skip-prep');
    const timerBar = $('#timer-countdown-bar');
    const countdownIcon = $('#countdown-icon');
    const countdownText = $('#countdown-text');
    const countdownSub = $('#countdown-sub');

    btnPrepTimer.onclick = () => {
      prepSecondsRemaining = 120;
      timerBar.style.display = 'flex';
      btnPrepTimer.style.display = 'none';
      btnSkipPrep.style.display = 'inline-block';
      countdownIcon.textContent = '⏳';
      countdownText.style.color = 'var(--cyan)';
      countdownText.textContent = `Prep Remaining: ${formatTimer(prepSecondsRemaining)}`;
      countdownSub.textContent = 'Review key terms & outline your 3 main arguments';

      prepInterval = setInterval(() => {
        prepSecondsRemaining--;
        if (prepSecondsRemaining <= 0) {
          clearInterval(prepInterval);
          prepInterval = null;
          timerBar.style.display = 'none';
          btnPrepTimer.style.display = 'inline-block';
          btnSkipPrep.style.display = 'none';
          toast('Prep time complete! Tap the mic to begin speaking.', 'voice');
          $('#debate-status').textContent = 'Prep finished! Tap the mic to deliver your argument.';
        } else {
          countdownText.textContent = `Prep Remaining: ${formatTimer(prepSecondsRemaining)}`;
        }
      }, 1000);
    };

    btnSkipPrep.onclick = () => {
      if (prepInterval) { clearInterval(prepInterval); prepInterval = null; }
      timerBar.style.display = 'none';
      btnPrepTimer.style.display = 'inline-block';
      btnSkipPrep.style.display = 'none';
      toast('Prep skipped. Tap mic when ready to speak.', 'sprout');
    };

    // 7. Input Mode Switching (Speech Mic vs Typed Text)
    const btnToggleInputMode = $('#btn-toggle-input-mode');
    const speechSection = $('#speech-input-section');
    const typedSection = $('#typed-input-section');
    const btnBackToMic = $('#btn-back-to-mic');

    if (btnToggleInputMode) {
      btnToggleInputMode.onclick = () => {
        isTypedInputMode = true;
        speechSection.style.display = 'none';
        typedSection.style.display = 'block';
        toast('Switched to Typed Text mode', 'sprout');
      };
    }

    if (btnBackToMic) {
      btnBackToMic.onclick = () => {
        isTypedInputMode = false;
        typedSection.style.display = 'none';
        speechSection.style.display = 'block';
        toast('Switched to Speech Mic mode', 'sprout');
      };
    }

    // 8. Typed Text Input Word Counter & Submit Logic
    const typedTextarea = $('#debate-typed-text');
    const typedCounter = $('#typed-word-counter');
    const btnSubmitTyped = $('#btn-submit-typed');

    if (typedTextarea) {
      typedTextarea.oninput = () => {
        const words = debateCountWords(typedTextarea.value);
        typedCounter.textContent = `${words} / 40 min words`;
        if (words >= 40) {
          typedCounter.className = 'pill sprout';
          btnSubmitTyped.disabled = false;
        } else {
          typedCounter.className = 'pill coral';
          btnSubmitTyped.disabled = true;
        }
      };

      btnSubmitTyped.onclick = () => {
        const text = typedTextarea.value.trim();
        const words = debateCountWords(text);
        if (words < 40) {
          toast(`Argument too short (${words} words). Minimum 40 words required.`, 'coral');
          return;
        }
        openTranscriptReview(text, targetDurationSeconds);
      };
    }

    // 9. Speech Recording with Auto-Restart & Accumulation (Phase 3 Item 1)
    const recBtn = $('#debate-rec');
    let speakingCountdown = targetDurationSeconds;
    let actualElapsedDuration = 0;

    recBtn.onclick = () => {
      if (!SpeechInput.supported) {
        toast('Speech recognition not supported in browser. Use typing mode below.', 'coral');
        return;
      }

      if (!SpeechInput.listening) {
        debateCancelSpeechSynthesis();
        // Clear prep timer if active
        if (prepInterval) {
          clearInterval(prepInterval);
          prepInterval = null;
          timerBar.style.display = 'none';
          btnPrepTimer.style.display = 'inline-block';
          btnSkipPrep.style.display = 'none';
        }

        recBtn.classList.add('on');
        speakingStartTime = Date.now();
        speakingCountdown = targetDurationSeconds;

        const recTimerEl = $('#debate-rec-timer');
        const recTimerTextEl = $('#debate-rec-timer-text');
        if (recTimerEl && recTimerTextEl) {
          recTimerTextEl.textContent = '00:00';
          recTimerEl.style.display = 'inline-flex';
          if (debateRecElapsedTimer) clearInterval(debateRecElapsedTimer);
          debateRecElapsedTimer = setInterval(() => {
            if (!speakingStartTime) return;
            const elapsedSec = Math.max(0, Math.floor((Date.now() - speakingStartTime) / 1000));
            const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
            const ss = String(elapsedSec % 60).padStart(2, '0');
            recTimerTextEl.textContent = `${mm}:${ss}`;
          }, 1000);
        }

        timerBar.style.display = 'flex';
        countdownIcon.textContent = '🔴';
        countdownText.style.color = 'var(--coral)';
        countdownText.textContent = `Speaking: ${formatTimer(speakingCountdown)} remaining`;
        countdownSub.textContent = `Auto-stops at limit (${formatTimer(targetDurationSeconds)})`;

        // Start speaking countdown with auto-stop at zero
        speakInterval = setInterval(() => {
          speakingCountdown--;
          if (speakingCountdown <= 0) {
            clearInterval(speakInterval);
            speakInterval = null;
            toast("⏱️ Time's up! Stopping speech and opening review…", 'warn');
            SpeechInput.stop();
          } else {
            countdownText.textContent = `Speaking: ${formatTimer(speakingCountdown)} remaining`;
          }
        }, 1000);

        $('#debate-status').textContent = `Defending stance: ${selectedStance.toUpperCase()}… Deliver your speech clearly!`;

        SpeechInput.start({
          // Auto-restart callback: continue recognition as long as speakingCountdown > 0
          shouldContinue: () => speakingCountdown > 0,
          onResult: ({ final, interim }) => {
            $('#debate-live-transcript').textContent = (final + ' ' + interim).trim();
          },
          onEnd: (capturedTranscript) => {
            recBtn.classList.remove('on');
            if (speakInterval) { clearInterval(speakInterval); speakInterval = null; }
            if (debateRecElapsedTimer) { clearInterval(debateRecElapsedTimer); debateRecElapsedTimer = null; }
            if (recTimerEl) recTimerEl.style.display = 'none';
            timerBar.style.display = 'none';

            actualElapsedDuration = speakingStartTime
              ? Math.max(1, Math.round((Date.now() - speakingStartTime) / 1000))
              : Math.max(1, Math.round(debateCountWords(capturedTranscript) / 2.16));

            if (!capturedTranscript || !capturedTranscript.trim()) {
              $('#debate-status').textContent = 'No speech captured — tap mic to try again';
              return;
            }

            $('#debate-status').textContent = 'Speech complete! Review and refine below before scoring.';
            openTranscriptReview(capturedTranscript, actualElapsedDuration);
          },
          onError: (e) => {
            recBtn.classList.remove('on');
            if (speakInterval) { clearInterval(speakInterval); speakInterval = null; }
            if (debateRecElapsedTimer) { clearInterval(debateRecElapsedTimer); debateRecElapsedTimer = null; }
            if (recTimerEl) recTimerEl.style.display = 'none';
            timerBar.style.display = 'none';
            $('#debate-status').textContent = 'Mic error: ' + e;
          },
        });
      } else {
        SpeechInput.stop();
      }
    };

    // 10. Open Transcript Review Mode (Phase 3 Item 3)
    const reviewBox = $('#transcript-review-box');
    const reviewTextarea = $('#debate-review-textarea');
    const reviewBadge = $('#review-word-count-badge');
    const reviewErrBox = $('#review-error-box');
    const btnSubmitReview = $('#btn-submit-review');
    const btnReRecord = $('#btn-re-record');
    let activeElapsedSeconds = 120;
    let currentIdempotencyKey = null;

    function openTranscriptReview(rawTranscript, elapsedSec) {
      activeElapsedSeconds = elapsedSec || targetDurationSeconds || 120;
      if (!currentIdempotencyKey) {
        currentIdempotencyKey = 'deb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      }
      reviewTextarea.value = rawTranscript || '';
      updateReviewWordCount();
      reviewErrBox.style.display = 'none';
      reviewBox.style.display = 'block';
      reviewTextarea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function updateReviewWordCount() {
      const words = debateCountWords(reviewTextarea.value);
      reviewBadge.textContent = `${words} words`;
      if (words >= 40) {
        reviewBadge.className = 'pill sprout';
      } else {
        reviewBadge.className = 'pill coral';
      }
    }

    reviewTextarea.oninput = () => {
      updateReviewWordCount();
      reviewErrBox.style.display = 'none';
    };

    btnReRecord.onclick = () => {
      currentIdempotencyKey = 'deb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      reviewBox.style.display = 'none';
      reviewErrBox.style.display = 'none';
      $('#debate-live-transcript').textContent = '';
      $('#debate-status').textContent = 'Ready to record. Tap mic when prepared.';
      toast('Transcript discarded. Ready to record again.', 'sprout');
    };

    // Submit Transcript for Evaluation with Retry & Error Resilience (Items 3, 4, 6, 7)
    btnSubmitReview.onclick = async () => {
      debateCancelSpeechSynthesis();
      const finalSubmissionText = reviewTextarea.value.trim();
      const words = debateCountWords(finalSubmissionText);

      if (words < 40) {
        reviewErrBox.textContent = `Argument is too short (${words} words). Minimum 40 words required for collegiate debate scoring.`;
        reviewErrBox.style.display = 'block';
        return;
      }

      if (!currentIdempotencyKey) {
        currentIdempotencyKey = 'deb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      }

      // Disable button and show loading state
      btnSubmitReview.disabled = true;
      btnReRecord.disabled = true;
      btnSubmitReview.innerHTML = `<span class="spinner" style="margin-right:8px"></span> Judging your speech with Collegiate AI...`;
      $('#debate-status').textContent = 'Collegiate AI evaluation in progress (evaluating rubric & delivery)...';

      try {
        const payload = {
          topicId: topic._id,
          stance: selectedStance,
          transcript: finalSubmissionText,
          durationSeconds: isTypedInputMode ? undefined : activeElapsedSeconds,
          targetDurationSeconds,
          mode: isTypedInputMode ? 'typed' : practiceMode === 'assigned' ? 'assigned' : 'timed',
          stanceAssigned: practiceMode === 'assigned',
          assignedStanceToken: practiceMode === 'assigned' ? topicData.assignedStanceToken : undefined,
          idempotencyKey: currentIdempotencyKey,
        };

        const res = await Api.submitDebate(payload);
        const report = res.attempt;
        currentIdempotencyKey = null; // Clean reset on success

        // Hide review box upon successful evaluation
        reviewBox.style.display = 'none';
        renderResultCard(report, topic, selectedStance, topicData, res.xpBreakdown, res.newBadges);
        addStudentXP(res.xpBreakdown ? res.xpBreakdown.total : Math.round(15 + (report.scores?.overall || 70) / 5));
        $('#debate-status').textContent = 'Evaluation complete! Tap below to try again with fixes or argue opposite side.';
        toast('Debate scored successfully!', 'sprout');
      } catch (err) {
        btnSubmitReview.disabled = false;
        btnReRecord.disabled = false;
        btnSubmitReview.innerHTML = `🚀 Submit for Collegiate AI Evaluation`;

        // 409 Conflict: if server returns the saved attempt, render it directly! (Phase 3 Item 6)
        const savedAttempt = err.data?.attempt || err.attempt;
        if (err.status === 409 && savedAttempt) {
          currentIdempotencyKey = null;
          reviewBox.style.display = 'none';
          renderResultCard(savedAttempt, topic, selectedStance, topicData, err.data?.xpBreakdown, err.data?.newBadges);
          toast('Duplicate argument: Retrieved previously evaluated speech.', 'sprout');
          return;
        }

        // On transient network or validation failure, keep currentIdempotencyKey intact for retry
        let errMsg = 'Failed to evaluate debate argument. Please try again.';
        if (err.status === 400) {
          if (err.data && err.data.code === 'TRANSCRIPT_TOO_SHORT') {
            errMsg = `Speech too short (${err.data.wordCount || words} words). Minimum 40 words required for scoring.`;
          } else {
            errMsg = err.message || 'Validation error in argument submission.';
          }
        } else if (err.status === 409) {
          errMsg = 'Duplicate argument detected: This exact speech was already submitted recently. Add fresh reasoning or argue the other side.';
        } else if (err.status === 429) {
          errMsg = 'Rate limit reached: Too many attempts submitted recently. Please pause for 2 minutes before submitting again.';
        } else {
          errMsg = `Network or service error (${err.message || 'Offline'}). Your transcript is preserved above so you can retry safely.`;
        }

        reviewErrBox.textContent = errMsg;
        reviewErrBox.style.display = 'block';
        $('#debate-status').textContent = 'Submission error — your transcript is saved in the review box above.';
      }
    };

    // 11. Render Results with 5 Rubric Metrics, Deltas, XP Breakdown & Badges (Phase 3 & 4)
    function renderResultCard(report, currentTopic, practicedStance, curTopicData, xpBreakdown = null, newBadges = null) {
      const oppositeStance = practicedStance === 'for' ? 'against' : 'for';
      const dm = report.deliveryMetrics || {};
      const fb = typeof report.feedback === 'object' && report.feedback !== null ? report.feedback : null;
      const scores = report.scores || {};

      // Calculate score delta if "Try again with these fixes" was executed
      const deltas = previousAttemptReport ? debateCalculateScoreDeltas(scores, previousAttemptReport.scores) : null;

      // Extract 2 strengths and 2 improvements
      const strengths = fb && Array.isArray(fb.strengths) ? fb.strengths.slice(0, 2) : ['Clear voice delivery and coherent perspective.'];
      const improvements = fb && Array.isArray(fb.improvements) ? fb.improvements.slice(0, 2) : ['Incorporate more cited factual evidence.', 'Elaborate on potential counterarguments.'];
      const rewrittenExcerpt = fb && (fb.rewrittenExcerpt || fb.recommendation) ? (fb.rewrittenExcerpt || fb.recommendation) : '';

      // Determine duration label (Timed vs Estimated vs Suspect)
      let durationLabel = 'Timed';
      if (dm.durationSuspect) {
        durationLabel = 'Suspect (Estimated)';
      } else if (dm.durationEstimated) {
        durationLabel = 'Estimated';
      }

      // Hide WPM and target adherence if durationEstimated or durationSuspect
      const hidePaceMetrics = dm.durationEstimated || dm.durationSuspect;

      $('#debate-result').innerHTML = `
        <div class="card card-2" style="background:var(--color-surface-2);border:1.5px solid var(--line);margin-top:18px">
          <!-- Newly Earned Badges Celebration Banner (Phase 4 Item 2) -->
          ${newBadges && newBadges.length > 0 ? `
            <div class="card card-emerald-accent" style="background:linear-gradient(135deg, rgba(16,185,129,0.18), rgba(139,92,246,0.14));border:1.5px solid var(--emerald);padding:14px 18px;margin-bottom:14px">
              <div class="row gap-sm" style="align-items:center">
                <span style="font-size:32px">🎖️</span>
                <div>
                  <div style="font-size:16px;font-weight:700;color:var(--emerald)">New Badge Unlocked!</div>
                  ${newBadges.map(b => `<div style="font-size:13.5px;color:var(--cream-bright);margin-top:2px"><strong>${esc(b.name)}:</strong> ${esc(b.description)}</div>`).join('')}
                </div>
              </div>
            </div>
          ` : ''}

          <!-- Heuristic Lower Confidence Notice (Phase 3 Item 4) -->
          ${report.evaluator === 'heuristic' ? `
            <div style="background:rgba(245,158,11,0.12);border:1px solid var(--amber);padding:10px 14px;border-radius:8px;margin-bottom:14px">
              <div class="row gap-sm" style="align-items:center">
                <span style="font-size:18px">⚡</span>
                <div style="font-size:12.5px;color:var(--cream-bright);line-height:1.4">
                  <strong>Evaluated by LinGrow Heuristic Engine:</strong> Local Ollama neural pipeline offline; offline rubric fallback active (confidence is lower than neural evaluation).
                </div>
              </div>
            </div>
          ` : ''}

          <!-- Score Header, XP Breakdown & Delta (Phase 4 Item 1) -->
          <div class="row gap-sm" style="margin-bottom:14px;align-items:center;flex-wrap:wrap">
            <span class="pill sprout" style="font-size:16px;font-weight:700">
              Overall Score: ${scores.overall}/100
              ${deltas ? debateFormatDeltaBadge(deltas.overall, ' pts') : ''}
            </span>
            <span class="pill voice" style="font-size:13px;font-weight:700">
              +${xpBreakdown?.total ?? Math.round(15 + (scores.overall || 70) / 5)} XP Earned
            </span>
            ${xpBreakdown ? `
              <span class="pill" style="font-size:11.5px;color:var(--cream-dim);border-color:var(--line)">
                Base: ${xpBreakdown.base} XP
                ${xpBreakdown.improvementBonus ? ` • Improvement: +${xpBreakdown.improvementBonus} XP` : ''}
                ${xpBreakdown.stanceBonus ? ` • Stance Agility: +${xpBreakdown.stanceBonus} XP` : ''}
                ${xpBreakdown.capped ? ' (Capped at 50 XP max)' : ''}
              </span>
            ` : ''}
            <div class="spacer"></div>
            <button class="btn btn-outline btn-sm" id="btn-result-view-trends">📈 Skill Trends</button>
            <span class="pill warn" style="font-size:12px;font-weight:700">Stance: ${practicedStance.toUpperCase()}</span>
          </div>

          <!-- All 5 Rubric Metrics Grid (Phase 3 Item 4) -->
          <div class="grid grid-5 gap-xs" style="margin-bottom:16px">
            <div class="card" style="text-align:center;padding:10px 6px">
              <div class="eyebrow" style="font-size:11px">Logic</div>
              <div style="font-size:19px;font-weight:700;color:var(--purple)">
                ${scores.logic ?? scores.argument ?? 70}%
              </div>
              ${deltas ? debateFormatDeltaBadge(deltas.logic) : ''}
            </div>
            <div class="card" style="text-align:center;padding:10px 6px">
              <div class="eyebrow" style="font-size:11px">Persuasion</div>
              <div style="font-size:19px;font-weight:700;color:var(--emerald)">
                ${scores.persuasion ?? scores.counterargument ?? scores.persuasiveness ?? 70}%
              </div>
              ${deltas ? debateFormatDeltaBadge(deltas.persuasion) : ''}
            </div>
            <div class="card" style="text-align:center;padding:10px 6px">
              <div class="eyebrow" style="font-size:11px">Clarity</div>
              <div style="font-size:19px;font-weight:700;color:var(--cyan)">
                ${scores.clarity ?? 70}%
              </div>
              ${deltas ? debateFormatDeltaBadge(deltas.clarity) : ''}
            </div>
            <div class="card" style="text-align:center;padding:10px 6px">
              <div class="eyebrow" style="font-size:11px">Vocabulary</div>
              <div style="font-size:19px;font-weight:700;color:var(--amber)">
                ${scores.vocabulary ?? 70}%
              </div>
              ${deltas ? debateFormatDeltaBadge(deltas.vocabulary) : ''}
            </div>
            <div class="card" style="text-align:center;padding:10px 6px">
              <div class="eyebrow" style="font-size:11px">Structure</div>
              <div style="font-size:19px;font-weight:700;color:var(--coral)">
                ${scores.structure ?? 75}%
              </div>
              ${deltas ? debateFormatDeltaBadge(deltas.structure) : ''}
            </div>
          </div>

          <!-- Delivery Metrics Breakdown -->
          <div style="background:var(--panel-2);padding:12px 14px;border-radius:10px;border:1px solid var(--white-border);margin-bottom:16px">
            <div class="eyebrow" style="margin-bottom:6px">📊 Objective Delivery Metrics</div>
            <div class="row gap-md" style="flex-wrap:wrap;font-size:13px;color:var(--cream-bright)">
              <div>⏱️ <strong>Duration:</strong> ${dm.speechDurationSeconds || report.durationSeconds || 0}s <span style="font-size:11px;color:var(--cream-dim)">(${durationLabel})</span></div>
              ${!hidePaceMetrics ? `<div>⚡ <strong>Pace:</strong> ${dm.wpm || 0} WPM</div>` : ''}
              ${!hidePaceMetrics ? `<div>🎯 <strong>Target Adherence:</strong> ${dm.targetAdherencePercent || 0}%</div>` : ''}
              <div>💬 <strong>Filler Words:</strong> ${dm.fillerCount || 0} ${dm.fillerWords && dm.fillerWords.length > 0 ? `(${dm.fillerWords.map(w => esc(w)).join(', ')})` : '(None detected)'}</div>
            </div>
          </div>

          <!-- Structured Strengths, Improvements & Exemplar Rewrite (Phase 3 Item 4 & 7) -->
          <div style="margin-bottom:18px">
            <div class="col gap-sm" style="font-size:14px;line-height:1.6;color:var(--color-text)">
              <div>
                <strong style="color:var(--emerald)">✅ Strengths:</strong>
                <ul style="margin:4px 0 0 18px;padding:0;color:var(--cream-bright);font-size:13.5px">
                  ${strengths.map(s => `<li>${esc(s)}</li>`).join('')}
                </ul>
              </div>
              <div>
                <strong style="color:var(--coral)">⚠️ Areas for Improvement:</strong>
                <ul style="margin:4px 0 0 18px;padding:0;color:var(--cream-bright);font-size:13.5px">
                  ${improvements.map(i => `<li>${esc(i)}</li>`).join('')}
                </ul>
              </div>
              ${rewrittenExcerpt ? `
                <div style="background:var(--card-sub);padding:10px 14px;border-radius:8px;border-left:3px solid var(--cyan);margin-top:4px">
                  <strong style="color:var(--cyan);font-size:13px">💡 Exemplar Collegiate Rewrite:</strong>
                  <div style="font-size:13px;color:var(--cream-bright);margin-top:4px;font-style:italic">"${esc(rewrittenExcerpt)}"</div>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Action Buttons: Face Rebuttal, Try Again Delta, Opposite Side, Next Topic (Phase 3 & 5) -->
          <div class="row gap-sm" style="flex-wrap:wrap;border-top:1px solid var(--line);padding-top:14px;align-items:center">
            <button class="btn btn-primary btn-sm" id="btn-face-rebuttal" style="background:linear-gradient(135deg, var(--coral), var(--purple));color:#fff;border:none">
              ⚔️ Face AI Rebuttal Round (60s)
            </button>
            <button class="btn btn-primary btn-sm" id="btn-try-again-fixes">
              🔁 Try Again with These Fixes
            </button>
            <button class="btn btn-outline btn-sm" id="btn-argue-opposite">
              🔄 Argue Opposite Side (${oppositeStance.toUpperCase()})
            </button>
            <button class="btn btn-ghost btn-sm" id="btn-next-topic-res">
              ➡️ Next Topic
            </button>
            <div class="spacer"></div>
            <span style="font-size:12px;color:var(--cream-dim)">Track score deltas and face the AI rebuttal to master debate!</span>
          </div>

          <!-- AI Rebuttal Round Container (Phase 5) -->
          <div id="debate-rebuttal-container" style="margin-top:16px;display:none"></div>
        </div>
      `;

      // Handler: View Trends
      const btnViewTrends = $('#btn-result-view-trends');
      if (btnViewTrends) {
        btnViewTrends.onclick = showDebateHistoryDrawer;
      }

      // Handler: Face AI Rebuttal Round (Phase 5)
      const btnFaceRebuttal = $('#btn-face-rebuttal');
      if (btnFaceRebuttal) {
        btnFaceRebuttal.onclick = async () => {
          btnFaceRebuttal.disabled = true;
          btnFaceRebuttal.innerHTML = `<span class="spinner" style="margin-right:6px"></span> AI Opponent Preparing Counter...`;

          try {
            const startRes = await Api.startDebateRebuttal(report._id);
            const container = $('#debate-rebuttal-container');
            container.style.display = 'block';
            setDebateStep(2);
            btnFaceRebuttal.innerHTML = '⚔️ Rebuttal Round Active';
            btnFaceRebuttal.style.opacity = '0.7';

            container.innerHTML = `
              <div class="card card-white-accent" style="border:2px solid var(--purple);background:var(--color-surface-2);padding:20px;border-radius:14px;margin-top:14px">
                <div class="row gap-sm" style="align-items:center;margin-bottom:12px;flex-wrap:wrap">
                  <span class="pill purple" style="font-size:13px;font-weight:700">⚔️ Rebuttal Round 2</span>
                  <span class="pill warn" style="font-weight:700">AI Opponent: ${esc(startRes.counterStance.toUpperCase())}</span>
                  <span class="pill voice">⏱️ 60-Second Challenge</span>
                  <div class="spacer"></div>
                  <button class="btn btn-outline btn-sm" id="btn-tts-counter">🔊 Listen to Counter</button>
                </div>

                <!-- AI Counter Argument Display -->
                <div style="background:rgba(139,92,246,0.08);border:1.5px solid var(--purple);border-radius:10px;padding:14px 16px;margin-bottom:14px">
                  <div class="eyebrow" style="color:var(--purple);margin-bottom:4px">🤖 AI Opponent's Counter-Argument:</div>
                  <div style="font-size:14.5px;line-height:1.6;color:var(--cream-bright);font-style:italic">
                    "${esc(startRes.counterArgument)}"
                  </div>
                  ${startRes.counterKeyPoints && startRes.counterKeyPoints.length > 0 ? `
                    <div class="row gap-xs" style="margin-top:10px;flex-wrap:wrap;align-items:center">
                      <span class="eyebrow" style="font-size:10.5px;margin-right:4px">Points to Dismantle:</span>
                      ${startRes.counterKeyPoints.map(kp => `<span class="pill coral" style="font-size:11px">${esc(kp)}</span>`).join('')}
                    </div>
                  ` : ''}
                </div>

                <!-- Rebuttal Speech & Input Box -->
                <div style="background:var(--panel-2);border:1px solid var(--line);border-radius:12px;padding:16px;margin-bottom:14px">
                  <div class="row" style="align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
                    <div>
                      <strong style="color:var(--cream-bright);font-size:14px">Deliver Your 60s Rebuttal</strong>
                      <div style="font-size:12px;color:var(--cream-dim)">Directly dismantle the AI's claims with logic and evidence. Minimum 20 words.</div>
                    </div>
                    <div class="spacer"></div>
                    <button class="btn btn-ghost btn-sm" id="btn-toggle-rebuttal-mode" style="font-size:12px">⌨️ Switch to Typing Mode</button>
                  </div>

                  <!-- 60s Timer Countdown -->
                  <div id="reb-timer-bar" style="display:none;align-items:center;gap:10px;padding:8px 14px;background:rgba(244,63,94,0.15);border:1px solid var(--coral);border-radius:8px;margin-bottom:12px">
                    <span id="reb-timer-icon">🔴</span>
                    <strong id="reb-timer-text" style="color:var(--coral);font-size:13.5px">Speaking: 60s remaining</strong>
                    <div class="spacer"></div>
                    <span style="font-size:11px;color:var(--cream-dim)">Auto-stops at 60s limit</span>
                  </div>

                  <!-- Mic Mode -->
                  <div id="reb-mic-section" style="text-align:center;padding:12px 0">
                    <button class="rec-btn" id="reb-mic-btn" title="Tap to start 60s rebuttal speech">
                      ${ICONS.mic}
                    </button>
                    <div id="reb-mic-status" style="margin-top:8px;font-size:13px;color:var(--cream-dim)">
                      Tap mic to deliver your rebuttal against the AI.
                    </div>
                    <div id="reb-live-transcript" style="font-style:italic;font-size:13.5px;color:var(--cream-bright);margin-top:8px;min-height:20px"></div>
                  </div>

                  <!-- Typed Mode (Hidden by default) -->
                  <div id="reb-typed-section" style="display:none;margin-top:10px">
                    <textarea id="reb-typed-input" rows="4" placeholder="Type your collegiate rebuttal directly refuting the AI's points..." style="width:100%;box-sizing:border-box;padding:10px 14px;border-radius:8px;background:var(--card-sub);color:var(--cream-bright);border:1px solid var(--line);font-size:14px;line-height:1.6" aria-label="Rebuttal draft"></textarea>
                    <div class="row" style="margin-top:8px">
                      <div class="spacer"></div>
                      <button class="btn btn-primary btn-sm" id="btn-reb-review-typed">Review &amp; Submit</button>
                    </div>
                  </div>
                </div>

                <!-- Review Box Before Submitting Rebuttal -->
                <div id="reb-review-box" style="display:none;background:var(--panel-2);padding:14px 16px;border-radius:12px;border:1.5px solid var(--cyan)">
                  <div class="row" style="align-items:center;margin-bottom:8px">
                    <strong style="color:var(--cyan);font-size:14px">📝 Review &amp; Edit Your Rebuttal Transcript</strong>
                    <div class="spacer"></div>
                    <span id="reb-word-count-badge" class="pill sprout" style="font-size:12px">0 words</span>
                  </div>
                  <textarea id="reb-review-textarea" rows="3" style="width:100%;box-sizing:border-box;padding:10px 14px;border-radius:8px;background:var(--card-sub);color:var(--cream-bright);border:1px solid var(--line);font-size:14px;line-height:1.6" aria-label="Rebuttal review"></textarea>
                  <div id="reb-error-box" style="display:none;margin-top:8px;padding:8px 12px;background:rgba(239,68,68,0.12);border:1px solid var(--coral);border-radius:6px;font-size:13px;color:var(--coral)"></div>
                  <div class="row gap-sm" style="margin-top:12px">
                    <button class="btn btn-primary btn-sm" id="btn-reb-submit-final">
                      🚀 Submit Rebuttal for Collegiate Evaluation
                    </button>
                    <button class="btn btn-outline btn-sm" id="btn-reb-rerecord">
                      🔄 Discard &amp; Try Again
                    </button>
                  </div>
                </div>

                <!-- Rebuttal Evaluation Card (Appears after submission) -->
                <div id="reb-result-area" style="margin-top:16px"></div>
              </div>
            `;

            container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

            // TTS Speech Synthesis Handler
            const btnTts = container.querySelector('#btn-tts-counter');
            if (btnTts && window.speechSynthesis) {
              btnTts.onclick = () => {
                if (window.speechSynthesis.speaking) {
                  window.speechSynthesis.cancel();
                  btnTts.textContent = '🔊 Listen to Counter';
                } else {
                  const utterance = new SpeechSynthesisUtterance(startRes.counterArgument);
                  utterance.rate = 0.95;
                  utterance.onend = () => { btnTts.textContent = '🔊 Listen to Counter'; };
                  utterance.onerror = () => { btnTts.textContent = '🔊 Listen to Counter'; };
                  window.speechSynthesis.speak(utterance);
                  btnTts.textContent = '⏹️ Stop Audio';
                }
              };
            }

            // Input Mode Toggle
            let isRebTyped = !SpeechInput.supported;
            const btnToggleInput = container.querySelector('#btn-toggle-rebuttal-mode');
            const micSec = container.querySelector('#reb-mic-section');
            const typedSec = container.querySelector('#reb-typed-section');

            btnToggleInput.onclick = () => {
              isRebTyped = !isRebTyped;
              if (isRebTyped) {
                micSec.style.display = 'none';
                typedSec.style.display = 'block';
                btnToggleInput.textContent = '🎙️ Switch to Mic Mode';
              } else {
                micSec.style.display = 'block';
                typedSec.style.display = 'none';
                btnToggleInput.textContent = '⌨️ Switch to Typing Mode';
              }
            };

            // Review Box Elements
            const rebReviewBox = container.querySelector('#reb-review-box');
            const rebReviewTextarea = container.querySelector('#reb-review-textarea');
            const rebWordBadge = container.querySelector('#reb-word-count-badge');
            const rebErrBox = container.querySelector('#reb-error-box');
            const btnSubmitRebFinal = container.querySelector('#btn-reb-submit-final');
            const btnRebRerecord = container.querySelector('#btn-reb-rerecord');
            let rebDuration = 60;

            function openRebReview(text, duration) {
              rebDuration = duration || 60;
              rebReviewTextarea.value = text || '';
              updateRebWordCount();
              rebErrBox.style.display = 'none';
              rebReviewBox.style.display = 'block';
              rebReviewTextarea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }

            function updateRebWordCount() {
              const words = debateCountWords(rebReviewTextarea.value);
              rebWordBadge.textContent = `${words} words`;
              rebWordBadge.className = words >= 20 ? 'pill sprout' : 'pill coral';
            }

            rebReviewTextarea.oninput = updateRebWordCount;

            // Typed Mode Review Trigger
            container.querySelector('#btn-reb-review-typed').onclick = () => {
              const text = container.querySelector('#reb-typed-input').value.trim();
              if (debateCountWords(text) < 20) {
                toast('Rebuttal too short. Minimum 20 words required.', 'coral');
                return;
              }
              openRebReview(text, 0);
            };

            // Mic Mode Recording Trigger (60s countdown)
            const rebMicBtn = container.querySelector('#reb-mic-btn');
            const rebTimerBar = container.querySelector('#reb-timer-bar');
            const rebTimerText = container.querySelector('#reb-timer-text');
            let rebCountdown = 60;
            let rebInterval = null;
            let rebStartTime = 0;

            rebMicBtn.onclick = () => {
              if (!SpeechInput.supported) {
                toast('Microphone not supported. Please use typing mode.', 'coral');
                return;
              }

              if (!SpeechInput.listening) {
                debateCancelSpeechSynthesis();
                rebMicBtn.classList.add('on');
                rebCountdown = 60;
                rebStartTime = Date.now();
                rebTimerBar.style.display = 'flex';
                rebTimerText.textContent = `Speaking: ${rebCountdown}s remaining`;

                rebInterval = setInterval(() => {
                  rebCountdown--;
                  if (rebCountdown <= 0) {
                    clearInterval(rebInterval);
                    rebInterval = null;
                    SpeechInput.stop();
                    toast('⏱️ Rebuttal limit reached! Opening review…', 'warn');
                  } else {
                    rebTimerText.textContent = `Speaking: ${rebCountdown}s remaining`;
                  }
                }, 1000);

                container.querySelector('#reb-mic-status').textContent = 'Defending stance against AI counter… Speak articulately!';

                SpeechInput.start({
                  shouldContinue: () => rebCountdown > 0,
                  onResult: ({ final, interim }) => {
                    container.querySelector('#reb-live-transcript').textContent = (final + ' ' + interim).trim();
                  },
                  onEnd: (captured) => {
                    rebMicBtn.classList.remove('on');
                    if (rebInterval) { clearInterval(rebInterval); rebInterval = null; }
                    rebTimerBar.style.display = 'none';
                    const elapsed = rebStartTime ? Math.max(1, Math.round((Date.now() - rebStartTime) / 1000)) : 60;
                    if (!captured || !captured.trim()) {
                      container.querySelector('#reb-mic-status').textContent = 'No speech detected — tap mic to try again.';
                      return;
                    }
                    container.querySelector('#reb-mic-status').textContent = 'Rebuttal complete! Review below.';
                    openRebReview(captured, elapsed);
                  },
                  onError: (e) => {
                    rebMicBtn.classList.remove('on');
                    if (rebInterval) { clearInterval(rebInterval); rebInterval = null; }
                    rebTimerBar.style.display = 'none';
                    container.querySelector('#reb-mic-status').textContent = 'Mic error: ' + e;
                  },
                });
              } else {
                SpeechInput.stop();
              }
            };

            btnRebRerecord.onclick = () => {
              rebReviewBox.style.display = 'none';
              container.querySelector('#reb-live-transcript').textContent = '';
              container.querySelector('#reb-mic-status').textContent = 'Ready to re-record rebuttal. Tap mic when prepared.';
            };

            // Submit Rebuttal to Server
            btnSubmitRebFinal.onclick = async () => {
              debateCancelSpeechSynthesis();
              const text = rebReviewTextarea.value.trim();
              const words = debateCountWords(text);
              if (words < 20) {
                rebErrBox.textContent = `Rebuttal is too short (${words} words). Minimum 20 words required.`;
                rebErrBox.style.display = 'block';
                return;
              }

              btnSubmitRebFinal.disabled = true;
              btnRebRerecord.disabled = true;
              btnSubmitRebFinal.innerHTML = `<span class="spinner" style="margin-right:8px"></span> Scoring Rebuttal...`;

              try {
                const subRes = await Api.submitDebateRebuttal({
                  rebuttalToken: startRes.rebuttalToken,
                  transcript: text,
                  durationSeconds: isRebTyped ? 0 : rebDuration,
                  mode: isRebTyped ? 'typed' : 'timed',
                  idempotencyKey: 'reb_' + Date.now(),
                });

                rebReviewBox.style.display = 'none';
                if (subRes.xpBreakdown?.rebuttalXp > 0) {
                  addStudentXP(subRes.xpBreakdown.rebuttalXp);
                }

                renderRebuttalResultCard(container.querySelector('#reb-result-area'), report, subRes.rebuttal, subRes.xpBreakdown, subRes.newBadges);
                toast('Rebuttal scored successfully!', 'sprout');
              } catch (subErr) {
                btnSubmitRebFinal.disabled = false;
                btnRebRerecord.disabled = false;
                btnSubmitRebFinal.innerHTML = `🚀 Submit Rebuttal for Collegiate Evaluation`;
                rebErrBox.textContent = subErr.message || 'Error submitting rebuttal. Your transcript is preserved above.';
                rebErrBox.style.display = 'block';
              }
            };
          } catch (err) {
            btnFaceRebuttal.disabled = false;
            btnFaceRebuttal.innerHTML = `⚔️ Face AI Rebuttal (60s)`;
            toast(err.message || 'Could not start rebuttal round.', 'coral');
          }
        };
      }

      function renderRebuttalResultCard(targetEl, openRep, reb, xpBk, newBdg) {
        setDebateStep(3);
        const sc = reb.scores || {};
        const fb = reb.feedback || {};
        const compositeScore = Math.round(((openRep.scores?.overall || 70) + (sc.overall || 70)) / 2);

        targetEl.innerHTML = `
          <div class="card" style="background:var(--color-surface-1);border:1.5px solid var(--purple);border-radius:12px;padding:18px;margin-top:14px">
            ${newBdg && newBdg.length > 0 ? `
              <div class="card card-emerald-accent" style="background:linear-gradient(135deg, rgba(16,185,129,0.18), rgba(139,92,246,0.14));border:1.5px solid var(--emerald);padding:12px 16px;margin-bottom:14px">
                <div class="row gap-sm" style="align-items:center">
                  <span style="font-size:28px">🎖️</span>
                  <div>
                    <strong style="color:var(--emerald);font-size:15px">New Badge Unlocked!</strong>
                    ${newBdg.map(b => `<div style="font-size:13px;color:var(--cream-bright);margin-top:2px"><strong>${esc(b.name)}:</strong> ${esc(b.description)}</div>`).join('')}
                  </div>
                </div>
              </div>
            ` : ''}

            <!-- Match Total & Rebuttal Header -->
            <div class="row gap-sm" style="align-items:center;margin-bottom:14px;flex-wrap:wrap">
              <span class="pill purple" style="font-size:15px;font-weight:700">
                Rebuttal Score: ${sc.overall}/100
              </span>
              <span class="pill sprout" style="font-size:13px;font-weight:700">
                🏆 Match Total: ${compositeScore}/100
              </span>
              <span class="pill voice" style="font-size:12px;font-weight:700">
                +${xpBk?.rebuttalXp ?? 0} Rebuttal XP Earned
              </span>
            </div>

            <!-- 5 Rebuttal Rubric Metrics Grid -->
            <div class="grid grid-5 gap-xs" style="margin-bottom:16px">
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Responsiveness</div>
                <div style="font-size:17px;font-weight:700;color:var(--purple)">${sc.responsiveness ?? 70}%</div>
              </div>
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Refutation</div>
                <div style="font-size:17px;font-weight:700;color:var(--coral)">${sc.refutation ?? 70}%</div>
              </div>
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Evidence</div>
                <div style="font-size:17px;font-weight:700;color:var(--cyan)">${sc.evidence ?? 70}%</div>
              </div>
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Clarity</div>
                <div style="font-size:17px;font-weight:700;color:var(--emerald)">${sc.clarity ?? 70}%</div>
              </div>
              <div class="card" style="text-align:center;padding:8px 4px">
                <div class="eyebrow" style="font-size:10px">Overall</div>
                <div style="font-size:17px;font-weight:700;color:var(--amber)">${sc.overall ?? 70}%</div>
              </div>
            </div>

            <!-- Strengths & Improvements -->
            <div class="col gap-xs" style="font-size:13.5px;color:var(--color-text);margin-bottom:14px">
              ${fb.strengths && fb.strengths.length > 0 ? `
                <div>
                  <strong style="color:var(--emerald)">✅ Rebuttal Strengths:</strong>
                  <ul style="margin:4px 0 0 16px;padding:0">
                    ${fb.strengths.map(s => `<li>${esc(s)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}
              ${fb.improvements && fb.improvements.length > 0 ? `
                <div style="margin-top:4px">
                  <strong style="color:var(--coral)">⚠️ Areas for Growth:</strong>
                  <ul style="margin:4px 0 0 16px;padding:0">
                    ${fb.improvements.map(i => `<li>${esc(i)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}
              ${fb.rewrittenExcerpt ? `
                <div style="background:var(--card-sub);padding:10px 14px;border-radius:8px;border-left:3px solid var(--purple);margin-top:6px">
                  <strong style="color:var(--purple);font-size:12.5px">💡 Collegiate Rebuttal Rewrite:</strong>
                  <div style="font-size:13px;color:var(--cream-bright);margin-top:2px;font-style:italic">"${esc(fb.rewrittenExcerpt)}"</div>
                </div>
              ` : ''}
            </div>

            <!-- Round 3: Closing Statement & Arena Match Verdict -->
            <div id="debate-closing-stage" style="margin-top:16px;padding-top:14px;border-top:1px dashed var(--line)">
              <div class="row" style="align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap">
                <strong style="font-size:14.5px;color:var(--amber)">🔥 Round 3: Final Closing Statement (Up to +15 XP Bonus)</strong>
                <span class="pill voice" style="font-size:11px">Optional Arena Finale</span>
              </div>
              <p style="font-size:12.5px;color:var(--cream-dim);margin:0 0 10px">
                Summarize in 12+ words why your case outweighs Veritas-Drake's counter-argument to seal the match verdict.
              </p>
              <textarea id="debate-closing-input" rows="3" aria-label="Closing statement" placeholder="Speak or write your closing statement (e.g. 'Ultimately, the evidence proves that...')"></textarea>
              <div class="row gap-xs" style="margin-top:8px;flex-wrap:wrap">
                ${SpeechInput.supported ? `<button type="button" class="btn btn-outline btn-sm" id="btn-closing-mic">${ICONS.mic} Dictate Closing</button>` : ''}
                <button type="button" class="btn btn-primary btn-sm" id="btn-submit-closing">⚔️ Deliver Closing &amp; Seal Verdict</button>
              </div>
              <div id="debate-closing-result" style="margin-top:12px"></div>
            </div>
          </div>
        `;

        const closingMic = targetEl.querySelector('#btn-closing-mic');
        const closingInput = targetEl.querySelector('#debate-closing-input');
        const submitClosingBtn = targetEl.querySelector('#btn-submit-closing');
        const closingResultEl = targetEl.querySelector('#debate-closing-result');
        const closingStart = Date.now();

        if (closingMic && closingInput) {
          closingMic.onclick = () => {
            if (!SpeechInput.listening) {
              closingMic.textContent = '⏹ Stop Mic';
              SpeechInput.start({
                onResult: ({ final, interim }) => { closingInput.value = (final + ' ' + interim).trim(); },
                onEnd: (finalT) => {
                  closingMic.textContent = '🎙️ Dictate Closing';
                  if (finalT) closingInput.value = finalT;
                },
                onError: () => { closingMic.textContent = '🎙️ Dictate Closing'; },
              });
            } else {
              SpeechInput.stop();
            }
          };
        }

        if (submitClosingBtn) {
          submitClosingBtn.onclick = async () => {
            const text = (closingInput?.value || '').trim();
            submitClosingBtn.disabled = true;
            submitClosingBtn.textContent = 'Judging Match Verdict…';
            try {
              const res = await Api.submitDebateClosing({
                rebuttalId: reb._id,
                transcript: text,
                durationSeconds: Math.round((Date.now() - closingStart) / 1000),
                mode: closingMic ? 'timed' : 'typed',
              });
              if (S.user && res.totalUserXp != null) S.user.xp = res.totalUserXp;
              const mr = res.matchResult || {};
              const winnerLabel = mr.winner === 'user' ? '🏆 VICTORY OVER VERITAS-DRAKE' : mr.winner === 'ai' ? '🐉 VERITAS-DRAKE EDGED THIS MATCH' : '⚖️ ARENA DRAW';
              closingResultEl.innerHTML = `
                <div class="card card-2" style="background:linear-gradient(135deg, rgba(16,185,129,0.14), rgba(245,158,11,0.10));border:1.5px solid ${mr.winner === 'user' ? 'var(--emerald)' : 'var(--amber)'};padding:14px">
                  <div class="row gap-sm" style="align-items:center;flex-wrap:wrap;margin-bottom:8px">
                    <strong style="font-size:15px">${winnerLabel}</strong>
                    <div class="spacer"></div>
                    <span class="pill sprout">Closing: ${res.closingScore}%</span>
                    <span class="pill amber">+${res.closingXpAwarded || 0} XP</span>
                  </div>
                  <div style="font-size:13.5px;margin-bottom:6px">
                    Final Match Score — <strong>You: ${mr.userScore ?? '-'}/100</strong> vs <strong>Veritas-Drake: ${mr.aiScore ?? '-'}/100</strong>
                  </div>
                  <div style="font-size:13px;color:var(--cream-dim)">${esc(res.closingFeedback?.verdictNote || '')}</div>
                </div>
              `;
              submitClosingBtn.style.display = 'none';
              if (closingMic) closingMic.style.display = 'none';
              toast(`Arena verdict sealed! +${res.closingXpAwarded || 0} XP`, 'sprout');
            } catch (err) {
              apiError(err);
              submitClosingBtn.disabled = false;
              submitClosingBtn.textContent = '⚔️ Deliver Closing & Seal Verdict';
            }
          };
        }
      }

      // Handler: Try Again with These Fixes (Phase 3 Item 5)
      $('#btn-try-again-fixes').onclick = () => {
        previousAttemptReport = report; // Store for delta calculation
        $('#debate-result').innerHTML = '';
        $('#debate-live-transcript').textContent = '';
        reviewBox.style.display = 'none';
        $('#debate-status').textContent = 'Re-practicing with feedback in mind. Tap mic or type when ready!';
        toast('Ready to retry! Score delta will be displayed after submission.', 'sprout');
      };

      // Handler: Next Topic
      $('#btn-next-topic-res').onclick = () => {
        loadNewMotionInPlace();
      };

      // Handler: Argue Opposite Side
      $('#btn-argue-opposite').onclick = () => {
        selectedStance = oppositeStance;
        previousAttemptReport = null;
        practiceMode = 'manual';
        localStorage.setItem('lingrow_debate_mode', 'manual');

        updateStanceUI();
        btnFor.disabled = false;
        btnAgainst.disabled = false;
        btnFor.style.cursor = 'pointer';
        btnAgainst.style.cursor = 'pointer';
        btnFor.style.opacity = '1';
        btnAgainst.style.opacity = '1';

        $('#debate-live-transcript').textContent = '';
        $('#debate-result').innerHTML = '';
        reviewBox.style.display = 'none';
        $('#debate-status').textContent = `Ready to argue ${oppositeStance.toUpperCase()}! Review suggested arguments above and begin.`;
        toast(`Flipped to ${oppositeStance.toUpperCase()}! Defend the counter-perspective.`, 'sprout');
      };
    }
  }

  /* ------------------- LIVE 1v1 PEER DEBATE ARENA (WEBRTC VOICE) ------------------- */
  async function renderLiveDebateHub() {
    clearAllTimers();
    debateCancelSpeechSynthesis();
    if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) {
      SpeechInput.stop();
    }

    mount.innerHTML = `
      <div class="col gap-md">
        ${renderArenaModeSwitcher('live')}
        <div class="card">${wave(5)}</div>
      </div>
    `;
    bindArenaModeSwitcher();

    let matches = [];
    let queueStatus = { queued: false, matched: false };
    try {
      const [mRes, qRes] = await Promise.all([
        Api.myLiveDebateMatches().catch(() => []),
        Api.liveDebateQueueStatus().catch(() => ({ queued: false, matched: false })),
      ]);
      matches = Array.isArray(mRes) ? mRes : [];
      queueStatus = qRes || { queued: false, matched: false };
    } catch (err) {
      toast(err.message || 'Could not load Live Debate lobby', 'coral');
    }

    if (queueStatus.matched && queueStatus.match && queueStatus.match.status === 'active') {
      openLiveDebateMatch(queueStatus.match);
      return;
    }

    mount.innerHTML = `
      <div class="debate-shell">
        <header class="debate-topbar">
          <div class="debate-brand">
            <div>
              <h2 class="debate-brand-title">Dragon Debate Arena</h2>
              <div class="debate-brand-sub">Live peer audio with voice masking and AI judging</div>
            </div>
            ${renderArenaModeSwitcher('live')}
          </div>
          <div class="debate-topbar-right">
            <span class="debate-stats-line">Voice mask ready</span>
          </div>
        </header>

        <section class="debate-live-hero">
          <div style="flex:1;min-width:240px">
            <h3 class="debate-live-title">Debate another student live</h3>
            <p class="debate-live-desc">You are paired on opposite sides (For vs Against) across three timed rounds over pitch-masked peer-to-peer audio.</p>
          </div>
          <div id="live-queue-box">
            ${queueStatus.queued ? `
              <div>
                <div class="row gap-sm" style="align-items:center;flex-wrap:wrap;padding:9px 14px;border-radius:10px;background:rgba(16,185,129,0.1);border:1px solid var(--debate-for)">
                  <strong style="color:var(--debate-for);font-size:13px">Searching (position ${queueStatus.position || 1})</strong>
                  <button type="button" class="debate-link-btn" id="btn-live-cancel-queue">Cancel</button>
                </div>
                <div id="live-queue-nudge" class="debate-queue-nudge" style="display:none" role="status" aria-live="polite">
                  <span>Taking a moment to find a live opponent.</span>
                  <button type="button" class="debate-link-btn" id="btn-live-nudge-ai">Practice vs Veritas-Drake AI</button>
                </div>
              </div>
            ` : `
              <button type="button" class="btn btn-primary" id="btn-live-find-match">Find opponent</button>
            `}
          </div>
        </section>

        <div>
          <h3 class="debate-prep-heading" style="margin-bottom:10px">Recent live matches</h3>
          ${matches.length === 0 ? `
            <p style="font-size:13.5px;color:var(--color-text-muted);margin:0">No live peer debates yet. Choose Find opponent to start your first match.</p>
          ` : `
            <div>
              ${matches.map((m) => `
                <div class="debate-match-row">
                  <div style="flex:1;min-width:200px">
                    <div style="font-weight:700;font-size:15px;color:var(--color-text)">${esc(m.topicTitle || 'Debate match')}</div>
                    <div style="font-size:12.5px;color:var(--color-text-muted);margin-top:3px">
                      Side: <strong style="color:${m.myStance === 'for' ? 'var(--debate-for)' : '#fb7185'}">${esc(m.myStance === 'for' ? 'For' : 'Against')}</strong>
                      , opponent ${esc(m.opponentAlias || 'challenger')}
                      , ${(m.turns || []).length}/6 rounds submitted
                      ${m.verdict?.winnerStance ? `, winner: <strong>${esc(m.verdict.winnerStance)}</strong>` : ''}
                    </div>
                  </div>
                  <button type="button" class="debate-link-btn" data-open-live-match="${m._id}">
                    ${m.status === 'active' ? 'Resume match' : 'View verdict'}
                  </button>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;

    bindArenaModeSwitcher();

    $$('[data-open-live-match]').forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.openLiveMatch;
        const found = matches.find((m) => String(m._id) === String(id));
        if (found) openLiveDebateMatch(found);
      };
    });

    function startQueuePolling() {
      if (arenaQueuePoll) clearInterval(arenaQueuePoll);
      if (arenaQueueNudgeTimer) { clearTimeout(arenaQueueNudgeTimer); arenaQueueNudgeTimer = null; }
      arenaQueueNudgeTimer = setTimeout(() => {
        const nudge = document.getElementById('live-queue-nudge');
        if (nudge && document.getElementById('btn-live-cancel-queue')) {
          nudge.style.display = 'flex';
        }
      }, 15000);
      arenaQueuePoll = setInterval(async () => {
        try {
          const st = await Api.liveDebateQueueStatus();
          if (st.matched && st.match) {
            clearAllTimers();
            toast('Opponent found! Entering Live Debate Arena…', 'sprout');
            openLiveDebateMatch(st.match);
          }
        } catch (_) {}
      }, 1500);
    }

    if (queueStatus.queued) startQueuePolling();

    const btnNudgeAi = $('#btn-live-nudge-ai');
    if (btnNudgeAi) {
      btnNudgeAi.onclick = async () => {
        btnNudgeAi.disabled = true;
        try { await Api.leaveLiveDebateQueue(); } catch (_) {}
        arenaMode = 'ai';
        clearAllTimers();
        renderDebateView();
      };
    }

    const btnCancel = $('#btn-live-cancel-queue');
    if (btnCancel) {
      btnCancel.onclick = async () => {
        try {
          await Api.leaveLiveDebateQueue();
          clearAllTimers();
          renderLiveDebateHub();
        } catch (err) {
          toast(err.message || 'Could not cancel queue', 'coral');
        }
      };
    }

    const btnFind = $('#btn-live-find-match');
    if (btnFind) {
      btnFind.onclick = async () => {
        btnFind.disabled = true;
        btnFind.textContent = 'Joining matchmaking…';
        try {
          const res = await Api.joinLiveDebateQueue({ department: 'All' });
          if (res.matched && res.match) {
            toast('Matched! Entering Live Debate Arena…', 'sprout');
            openLiveDebateMatch(res.match);
            return;
          }
          renderLiveDebateHub();
        } catch (err) {
          btnFind.disabled = false;
          btnFind.textContent = 'Find opponent';
          toast(err.message || 'Failed to enter live debate queue', 'coral');
        }
      };
    }
  }

  async function openLiveDebateMatch(initialMatch) {
    clearAllTimers();
    debateCancelSpeechSynthesis();
    if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) {
      SpeechInput.stop();
    }

    mount.innerHTML = `<div class="card">${wave(5)}</div>`;

    let match = initialMatch;
    let initSignals = [];
    try {
      const detail = await Api.getLiveDebateMatch(initialMatch._id, 0);
      if (detail && detail.match) match = detail.match;
      if (detail && Array.isArray(detail.signals)) initSignals = detail.signals;
    } catch (err) {
      toast(err.message || 'Failed to load live debate match', 'coral');
      renderLiveDebateHub();
      return;
    }

    let lastSignalId = initSignals.length ? initSignals[initSignals.length - 1].id : null;
    let rtcClient = null;
    let rtcConnected = false;
    let rtcMuted = false;
    let rtcMasked = match.voiceAnonymized !== false;
    let isRecordingTurn = false;
    let turnStartTime = null;
    let xpResultCache = null;

    const spokenTurnIds = new Set(
      (match.turns || []).map((t, idx) => `${t.isMe ? 'me' : 'opp'}:${t.round}:${idx}`)
    );

    const ROUND_LABELS = {
      1: 'Round 1 · Opening Statement',
      2: 'Round 2 · Counter-Rebuttal',
      3: 'Round 3 · Closing Statement',
    };

    function getMyNextRound(m) {
      const mine = new Set(
        (m.turns || []).filter((t) => t.isMe).map((t) => Number(t.round))
      );
      if (!mine.has(1)) return 1;
      if (!mine.has(2)) return 2;
      if (!mine.has(3)) return 3;
      return null;
    }

    function renderTurnsHtml(m) {
      const turns = m.turns || [];
      if (!turns.length) {
        return `<div class="text-sm" style="color:var(--cream-dim);padding:12px 0">No rounds submitted yet. Speak live over WebRTC voice and submit your Round 1 Opening argument below for the AI Judge record!</div>`;
      }
      return turns.map((t) => {
        const isMine = Boolean(t.isMe);
        const stanceColor = t.stance === 'for' ? 'var(--emerald)' : 'var(--coral)';
        const roundName = ROUND_LABELS[t.round] || `Round ${t.round}`;
        return `
          <div style="padding:10px 12px;border-radius:10px;border:1px solid ${isMine ? 'var(--purple)' : 'var(--white-border)'};background:${isMine ? 'rgba(139,92,246,0.08)' : 'rgba(255,255,255,0.03)'}">
            <div class="row" style="align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap">
              <strong style="font-size:12.5px;color:${isMine ? 'var(--purple-light, #c4b5fd)' : 'var(--cream-bright)'}">
                ${isMine ? `YOU (${esc(m.myAlias)})` : esc(t.alias || m.opponentAlias)}
              </strong>
              <span class="pill" style="font-size:11px;padding:2px 7px;color:${stanceColor};border:1px solid ${stanceColor}">${esc((t.stance || '').toUpperCase())}</span>
              <span class="pill" style="font-size:11px;padding:2px 7px">${esc(roundName)}</span>
              ${t.durationSeconds ? `<span style="font-size:11px;color:var(--cream-dim);margin-left:auto">${Number(t.durationSeconds)}s</span>` : ''}
            </div>
            <div style="font-size:13.5px;line-height:1.5;color:var(--cream-bright)">${esc(t.text || '')}</div>
          </div>
        `;
      }).join('');
    }

    function renderVerdictHtml(m, extraXp = null) {
      if (m.status !== 'ended' || !m.verdict) return '';
      const v = m.verdict;
      const myWon = v.winnerStance === m.myStance;
      const winnerLabel = v.winnerStance === 'tie'
        ? '🤝 Match Draw!'
        : myWon
          ? `🏆 Victory! ${m.myStance.toUpperCase()} Wins!`
          : `⚖️ ${(v.winnerStance || '').toUpperCase()} Wins This Clash`;
      const xpEarned = extraXp?.xpEarned ?? m.myXpEarned ?? 0;
      return `
        <div class="card" style="border:1.5px solid ${myWon ? 'var(--emerald)' : 'var(--amber)'};background:linear-gradient(135deg, rgba(16,185,129,0.08), rgba(139,92,246,0.08))">
          <div class="row" style="align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px">
            <div class="section-title" style="margin:0">${winnerLabel}</div>
            <div class="spacer"></div>
            ${xpEarned ? `<span class="pill sprout font-bold">+${xpEarned} XP Awarded</span>` : ''}
          </div>
          <div class="grid-2 gap-sm" style="margin-bottom:12px">
            <div style="padding:10px;border-radius:10px;border:1px solid var(--white-border)">
              <div style="font-size:12px;color:var(--emerald);font-weight:700">FOR Score</div>
              <div style="font-size:24px;font-weight:800;color:var(--cream-bright)">${Number(v.forScore || 0)}/100</div>
              ${v.forSummary ? `<div style="font-size:12px;color:var(--cream-dim);margin-top:4px">${esc(v.forSummary)}</div>` : ''}
            </div>
            <div style="padding:10px;border-radius:10px;border:1px solid var(--white-border)">
              <div style="font-size:12px;color:var(--coral);font-weight:700">AGAINST Score</div>
              <div style="font-size:24px;font-weight:800;color:var(--cream-bright)">${Number(v.againstScore || 0)}/100</div>
              ${v.againstSummary ? `<div style="font-size:12px;color:var(--cream-dim);margin-top:4px">${esc(v.againstSummary)}</div>` : ''}
            </div>
          </div>
          <div style="font-size:13.5px;line-height:1.5;color:var(--cream-bright);margin-bottom:8px">
            <strong>AI Judge Ruling:</strong> ${esc(v.judgeReason || '')}
          </div>
          ${extraXp?.badgesUnlocked?.length ? `
            <div style="margin-top:10px;font-size:13px;color:var(--amber);font-weight:700">
              🏅 Unlocked Badge: ${extraXp.badgesUnlocked.map((b) => esc(b.name || b.id)).join(', ')}
            </div>
          ` : ''}
        </div>
      `;
    }

    function updateDynamicPanels(nextMatch) {
      match = nextMatch;
      const turnsFeed = $('#live-turns-feed');
      if (turnsFeed) turnsFeed.innerHTML = renderTurnsHtml(match);

      const controls = $('#live-turn-controls');
      const roundBadge = $('#live-next-round-label');
      const btnSubmitTurn = $('#btn-live-send-turn');
      const btnEnd = $('#btn-live-end');
      const inputWrap = $('#live-input-area');
      const myNext = getMyNextRound(match);

      if (match.status === 'ended') {
        if (controls) controls.style.display = 'none';
      } else if (controls) {
        controls.style.display = 'block';
        if (myNext === null) {
          if (roundBadge) roundBadge.textContent = 'All 3 rounds submitted — ready for final AI Judge Verdict!';
          if (inputWrap) inputWrap.style.display = 'none';
          if (btnSubmitTurn) btnSubmitTurn.style.display = 'none';
        } else {
          if (roundBadge) roundBadge.textContent = ROUND_LABELS[myNext];
          if (inputWrap) inputWrap.style.display = 'block';
          if (btnSubmitTurn) {
            btnSubmitTurn.style.display = 'inline-flex';
            btnSubmitTurn.textContent = `📤 Submit Round ${myNext}`;
          }
        }
        if (btnEnd) btnEnd.disabled = (match.turns || []).length === 0;
      }

      const verdictBox = $('#live-verdict-box');
      if (verdictBox) verdictBox.innerHTML = renderVerdictHtml(match, xpResultCache);
    }

    const keyTermsHtml = Array.isArray(match.keyTerms) && match.keyTerms.length
      ? `<div class="row gap-xs" style="margin-top:10px;flex-wrap:wrap"><span class="eyebrow">Key Terms:</span>${match.keyTerms.map((k) => {
          const termLabel = (k && typeof k === 'object') ? (k.term || '') : String(k || '');
          const termTip = (k && typeof k === 'object' && k.meaning) ? ` title="${esc(k.meaning)}"` : '';
          return termLabel ? `<span class="pill" style="font-size:11.5px"${termTip}>${esc(termLabel)}</span>` : '';
        }).join('')}</div>`
      : '';

    mount.innerHTML = `
      <div class="col gap-md">
        <div class="row" style="align-items:center;gap:10px;flex-wrap:wrap">
          <button type="button" class="btn btn-ghost btn-sm" id="btn-live-back">&larr; Back to Live Debate Lobby</button>
          <span class="pill">${esc(match.department || 'General')}</span>
          <div class="spacer"></div>
          <span class="pill" id="live-rtc-status">🟡 Connecting P2P Audio…</span>
        </div>

        <div class="card card-white-accent">
          <div class="eyebrow" style="color:var(--cyan)">LIVE 1V1 DEBATE MOTION</div>
          <h2 style="margin:6px 0 8px 0;font-size:20px;color:var(--cream-bright)">${esc(match.topicTitle || 'Debate Topic')}</h2>
          ${match.topicContext ? `<p style="font-size:13.5px;color:var(--cream-dim);margin:0">${esc(match.topicContext)}</p>` : ''}
          ${keyTermsHtml}

          <div class="grid-2 gap-sm" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--white-border)">
            <div style="padding:10px;border-radius:10px;border:1px solid ${match.myStance === 'for' ? 'var(--emerald)' : 'var(--coral)'}">
              <div style="font-size:11.5px;color:var(--cream-dim)">YOU · ${esc(match.myAlias)}</div>
              <div style="font-size:16px;font-weight:800;color:${match.myStance === 'for' ? 'var(--emerald)' : 'var(--coral)'}">
                ${esc((match.myStance || 'for').toUpperCase())} SIDE
              </div>
            </div>
            <div style="padding:10px;border-radius:10px;border:1px solid ${match.opponentStance === 'for' ? 'var(--emerald)' : 'var(--coral)'}">
              <div style="font-size:11.5px;color:var(--cream-dim)">OPPONENT · ${esc(match.opponentAlias)}</div>
              <div style="font-size:16px;font-weight:800;color:${match.opponentStance === 'for' ? 'var(--emerald)' : 'var(--coral)'}">
                ${esc((match.opponentStance || 'against').toUpperCase())} SIDE
              </div>
            </div>
          </div>

          <div class="row gap-xs" style="margin-top:12px;align-items:center;flex-wrap:wrap">
            <button type="button" class="btn btn-sm btn-ghost" id="btn-live-mic">🎙️ Mic ON</button>
            <button type="button" class="btn btn-sm ${rtcMasked ? 'btn-primary' : 'btn-ghost'}" id="btn-live-mask">
              ${rtcMasked ? '🎭 Voice Mask ON' : '🗣️ Mask OFF'}
            </button>
            <button type="button" class="btn btn-sm btn-ghost" id="btn-live-retry-rtc" style="display:none">🔄 Retry P2P Voice</button>
            <span style="font-size:12px;color:var(--cream-dim)">Web Audio pitch/formant shifting protects speaker identity.</span>
          </div>
          <div id="live-rtc-audio" style="display:none"></div>
        </div>

        <div id="live-verdict-box"></div>

        <div class="card">
          <div class="section-title">3-Round Clash Argument Record</div>
          <div id="live-turns-feed" class="col gap-xs" style="margin-top:8px"></div>
        </div>

        <div class="card" id="live-turn-controls">
          <div class="row" style="align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            <strong id="live-next-round-label" style="color:var(--cyan)">Round 1 · Opening Statement</strong>
            <div class="spacer"></div>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-live-end">⚖️ Finish &amp; Judge Match</button>
          </div>
          <div id="live-input-area">
            <textarea id="live-turn-input" rows="4" aria-label="Live debate argument" placeholder="Speak with the mic or type your argument for the current round (saved to the AI Judge record)…" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--white-border);background:rgba(0,0,0,0.22);color:var(--cream-bright);font-family:inherit;font-size:13.5px;resize:vertical"></textarea>
            <div class="row gap-xs" style="margin-top:10px;align-items:center;flex-wrap:wrap">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-live-record">🎙️ Speak Argument (STT)</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-live-send-turn">📤 Submit Round 1</button>
              <span id="live-turn-status" style="font-size:12px;color:var(--cream-dim)"></span>
            </div>
          </div>
        </div>
      </div>
    `;

    updateDynamicPanels(match);

    function setRtcStatusBadge(state, detail = '') {
      const el = $('#live-rtc-status');
      if (!el) return;
      const retryBtn = $('#btn-live-retry-rtc');
      if (state === 'connected') {
        rtcConnected = true;
        el.textContent = '🟢 P2P Voice Live';
        el.className = 'pill sprout';
        if (retryBtn) retryBtn.style.display = 'none';
      } else if (state === 'connecting') {
        el.textContent = '🟡 Connecting P2P Audio…';
        el.className = 'pill';
        if (retryBtn) retryBtn.style.display = 'none';
      } else {
        rtcConnected = false;
        el.textContent = detail ? `💬 Transcript + TTS (${detail})` : '💬 Transcript + TTS Mode';
        el.className = 'pill';
        if (retryBtn && match.status === 'active') retryBtn.style.display = 'inline-flex';
      }
    }

    async function startWebRtc() {
      if (match.status !== 'active') {
        setRtcStatusBadge('fallback', 'Match Ended');
        return;
      }
      if (typeof window.PeerWebRTC !== 'object' || typeof window.PeerWebRTC.connect !== 'function') {
        setRtcStatusBadge('fallback', 'No WebRTC Client');
        return;
      }
      try {
        rtcClient = window.PeerWebRTC;
        rtcClient.setMasked(rtcMasked);
        rtcClient.setMuted(rtcMuted);
        await rtcClient.connect({
          sessionId: match._id,
          role: match.webrtcRole || 'offerer',
          iceServers: match.iceServers || [],
          audioMount: $('#live-rtc-audio'),
          sendSignal: (type, payload) => Api.sendLiveDebateSignal(match._id, type, payload),
          onStatus: (st, msg) => setRtcStatusBadge(st, msg),
        });
        if (initSignals.length) await rtcClient.handleSignals(initSignals);
      } catch (err) {
        setRtcStatusBadge('fallback', err?.message || 'Mic unavailable');
      }
    }

    startWebRtc();

    $('#btn-live-back').onclick = () => {
      clearAllTimers();
      renderLiveDebateHub();
    };

    $('#btn-live-mic').onclick = () => {
      rtcMuted = !rtcMuted;
      if (rtcClient && typeof rtcClient.setMuted === 'function') rtcClient.setMuted(rtcMuted);
      const b = $('#btn-live-mic');
      if (b) b.textContent = rtcMuted ? '🔇 Mic MUTED' : '🎙️ Mic ON';
    };

    $('#btn-live-mask').onclick = () => {
      rtcMasked = !rtcMasked;
      if (rtcClient && typeof rtcClient.setMasked === 'function') rtcClient.setMasked(rtcMasked);
      const b = $('#btn-live-mask');
      if (b) {
        b.textContent = rtcMasked ? '🎭 Voice Mask ON' : '🗣️ Mask OFF';
        b.className = `btn btn-sm ${rtcMasked ? 'btn-primary' : 'btn-ghost'}`;
      }
    };

    $('#btn-live-retry-rtc').onclick = () => startWebRtc();

    $('#btn-live-record').onclick = () => {
      const btn = $('#btn-live-record');
      const textarea = $('#live-turn-input');
      const stEl = $('#live-turn-status');
      if (typeof SpeechInput === 'undefined' || !SpeechInput.supported) {
        toast('Browser Speech Recognition is unavailable — please type your argument.', 'coral');
        return;
      }
      if (isRecordingTurn) {
        isRecordingTurn = false;
        SpeechInput.stop();
        btn.textContent = '🎙️ Speak Argument (STT)';
        if (stEl) stEl.textContent = 'Speech captured. Review and submit.';
        return;
      }
      isRecordingTurn = true;
      turnStartTime = Date.now();
      const baseText = textarea.value ? `${textarea.value.trim()} ` : '';
      btn.textContent = '⏹ Stop Recording';
      if (stEl) stEl.textContent = 'Listening…';
      SpeechInput.start({
        continuous: true,
        interimResults: true,
        onResult: (finalTxt, interimTxt) => {
          textarea.value = `${baseText}${finalTxt || ''}${interimTxt ? ` ${interimTxt}` : ''}`.trim();
        },
        onError: () => {
          isRecordingTurn = false;
          btn.textContent = '🎙️ Speak Argument (STT)';
        },
        onEnd: () => {
          isRecordingTurn = false;
          btn.textContent = '🎙️ Speak Argument (STT)';
        },
      });
    };

    $('#btn-live-send-turn').onclick = async () => {
      const round = getMyNextRound(match);
      if (!round) return;
      const textarea = $('#live-turn-input');
      const text = (textarea?.value || '').trim();
      if (text.length < 15) {
        toast('Please provide at least a couple of sentences (15+ characters) for this round.', 'coral');
        return;
      }
      if (isRecordingTurn && typeof SpeechInput !== 'undefined') {
        isRecordingTurn = false;
        SpeechInput.stop();
        $('#btn-live-record').textContent = '🎙️ Speak Argument (STT)';
      }
      const btn = $('#btn-live-send-turn');
      btn.disabled = true;
      const durationSeconds = turnStartTime ? Math.max(1, Math.round((Date.now() - turnStartTime) / 1000)) : 20;
      try {
        const res = await Api.submitLiveDebateTurn(match._id, { text, round, durationSeconds });
        textarea.value = '';
        turnStartTime = null;
        if (res && res.match) {
          (res.match.turns || []).forEach((t, idx) => spokenTurnIds.add(`${t.isMe ? 'me' : 'opp'}:${t.round}:${idx}`));
          updateDynamicPanels(res.match);
        }
        toast(`Round ${round} submitted!`, 'sprout');
      } catch (err) {
        toast(err.message || 'Could not submit round', 'coral');
      } finally {
        btn.disabled = false;
      }
    };

    $('#btn-live-end').onclick = async () => {
      const btn = $('#btn-live-end');
      btn.disabled = true;
      btn.textContent = '⚖️ Judging Match…';
      try {
        const res = await Api.endLiveDebateMatch(match._id);
        xpResultCache = res;
        if (arenaPollInterval) { clearInterval(arenaPollInterval); arenaPollInterval = null; }
        if (rtcClient && typeof rtcClient.disconnect === 'function') rtcClient.disconnect(true);
        if (res && res.match) updateDynamicPanels(res.match);
        if (res && res.xpEarned) addStudentXP(res.xpEarned);
        toast('AI Judge Verdict finalized!', 'sprout');
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '⚖️ Finish & Judge Match';
        toast(err.message || 'Could not finalize verdict', 'coral');
      }
    };

    if (match.status === 'active') {
      arenaPollInterval = setInterval(async () => {
        try {
          const pollRes = await Api.getLiveDebateMatch(match._id, lastSignalId);
          if (!pollRes) return;
          if (Array.isArray(pollRes.signals) && pollRes.signals.length) {
            pollRes.signals.forEach((s) => {
              if (s && s.id) lastSignalId = s.id;
            });
            if (rtcClient) await rtcClient.handleSignals(pollRes.signals);
          }
          if (pollRes.match) {
            const prevLen = (match.turns || []).length;
            const prevStatus = match.status;
            const nextTurns = pollRes.match.turns || [];
            if (!rtcConnected && typeof SpeechOutput !== 'undefined' && SpeechOutput.supported) {
              nextTurns.forEach((t, idx) => {
                const tid = `${t.isMe ? 'me' : 'opp'}:${t.round}:${idx}`;
                if (!spokenTurnIds.has(tid)) {
                  spokenTurnIds.add(tid);
                  if (!t.isMe && t.text) {
                    try { SpeechOutput.speak(t.text); } catch (_) {}
                  }
                }
              });
            }
            if (nextTurns.length !== prevLen || pollRes.match.status !== prevStatus) {
              updateDynamicPanels(pollRes.match);
            }
            if (pollRes.match.status === 'ended') {
              clearInterval(arenaPollInterval);
              arenaPollInterval = null;
              if (rtcClient && typeof rtcClient.disconnect === 'function') rtcClient.disconnect(true);
            }
          }
        } catch (_) {}
      }, 1500);
    }
  }
};

/* ---------------------------- AI TUTOR CHAT ---------------------------- */
VIEW_RENDERERS['tutor'] = async (mount) => {
  let history = [];
  try { history = await Api.tutorHistory(); } catch (e) { history = []; }
  const user = (typeof S !== 'undefined' ? S.user : null) || {};
  let voiceChatActive = false;
  let readAloudActive = localStorage.getItem('lingrow_tutor_read_aloud') !== 'false';
  let showLiveFeed = false;
  let showRagDrawer = false;

  mount.innerHTML = `
    <div class="card tutor-card">
      <!-- Minimalist Header -->
      <div class="tutor-header-clean">
        <div class="tutor-coach-info">
          <div class="brand-mark" style="width:32px;height:32px;border-radius:10px;font-size:18px;background:linear-gradient(135deg,#F59E0B,#EF4444);color:#0F172A;display:flex;align-items:center;justify-content:center;flex-shrink:0">🐉</div>
          <div style="min-width:0">
            <div style="font-weight:700;font-size:15px;color:var(--color-text);line-height:1.2;white-space:nowrap">Ignis &middot; Dragon Mentor</div>
            <div style="font-size:11px;color:var(--emerald);display:flex;align-items:center;gap:4px;white-space:nowrap">
              <span class="status-dot ok" style="width:6px;height:6px"></span> Dragon Academy &middot; Online
            </div>
          </div>
        </div>
        <div class="spacer"></div>
        <div class="tutor-act-group">
          <button class="icon-btn tutor-act-icon ${readAloudActive ? 'active' : ''}" id="toggle-read-aloud" title="Toggle Auto Read-Aloud (${readAloudActive ? 'ON' : 'OFF'})" aria-label="Auto Read Aloud">
            ${readAloudActive ? '🔊' : '🔇'}
          </button>
          <button class="icon-btn tutor-act-icon" id="toggle-voice-mode" title="Toggle Continuous Hands-Free Voice" aria-label="Auto Voice">
            🎙️
          </button>
          <button class="icon-btn tutor-act-icon" id="btn-toggle-feed" title="Placement & Tech Topics" aria-label="Placement Topics">
            🌐
          </button>
          <button class="icon-btn tutor-act-icon" id="btn-toggle-rag" title="Study Notes" aria-label="Study Notes">
            📚
          </button>
          <button class="icon-btn tutor-act-icon" id="btn-toggle-memory" title="AI Memory &amp; Learning Context" aria-label="AI Memory">
            🧠
          </button>
          <button class="icon-btn tutor-act-icon" id="btn-clear-chat" title="Clear Conversation" aria-label="Clear Chat">
            🗑️
          </button>
        </div>
      </div>

      <!-- Live Web Topics Drawer (Collapsible) -->
      <div id="live-web-feed" style="display:none;margin-bottom:10px;padding:10px 14px;background:var(--cyan-glow);border-left:3px solid var(--cyan);border-radius:10px;font-size:13px;color:var(--cream-bright)">
        <div style="font-weight:700;margin-bottom:4px;display:flex;align-items:center;gap:6px">
          🌐 Live Placement &amp; Tech Topics
        </div>
        <div id="live-web-feed-content" style="color:var(--cream-dim);font-size:12.5px;line-height:1.5">Fetching latest placement topics...</div>
      </div>

      <!-- Study Notes Management Drawer (Collapsible) -->
      <div id="rag-drawer" style="display:none;margin-bottom:10px;padding:12px 14px;background:var(--color-surface-2);border:1px solid var(--line);border-radius:10px;font-size:13px">
        <div class="row gap-sm" style="align-items:center;margin-bottom:8px;flex-wrap:wrap">
          <strong style="color:var(--cream-bright)">📄 Study Notes &amp; Syllabus Ingestion</strong>
          <div class="spacer"></div>
          <span style="font-size:11.5px;color:var(--cream-dim)">Ask questions against your uploaded study notes</span>
        </div>
        <div class="row gap-sm" style="margin-bottom:8px;flex-wrap:wrap">
          <input type="text" id="rag-doc-title" placeholder="Document Title (e.g. Operating Systems Unit 1)" style="flex:1;min-width:160px;padding:8px 10px;border-radius:6px;border:1px solid var(--line);background:var(--panel-2);color:var(--cream-bright);font-size:13.5px" aria-label="Document title">
          <button class="btn btn-primary btn-sm" id="btn-save-rag-doc" style="white-space:nowrap">Save &amp; Index</button>
        </div>
        <textarea id="rag-doc-text" placeholder="Paste notes, lecture transcript, or textbook summary text here..." rows="3" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:6px;border:1px solid var(--line);background:var(--panel-2);color:var(--cream-bright);font-size:13.5px;resize:vertical" aria-label="Document text"></textarea>
        <div id="rag-docs-list" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"></div>
      </div>

      <!-- AI Tutor Memory & Context Drawer (Collapsible) -->
      <div id="memory-drawer" style="display:none;margin-bottom:10px;padding:12px 14px;background:rgba(255,255,255,0.02);border:1px solid var(--line);border-radius:10px;font-size:13px">
        <div class="row gap-sm" style="align-items:center;margin-bottom:6px;flex-wrap:wrap">
          <strong style="color:var(--cream-bright)">🧠 AI Tutor Memory &amp; Learning Context</strong>
          <div class="spacer"></div>
          <button class="btn btn-ghost btn-xs" id="btn-clear-all-memories" style="color:var(--coral);font-size:11px">Clear Memories</button>
        </div>
        <div style="font-size:12px;color:var(--cream-dim);margin-bottom:10px">
          Your AI Tutor automatically remembers your target goals, learning focus, and preferences across sessions.
        </div>
        <div class="row gap-sm" style="margin-bottom:8px;flex-wrap:wrap">
          <input type="text" id="memory-input-fact" placeholder="Add custom context (e.g. Preparing for TCS technical interview, focus on concise answers)" style="flex:1;min-width:200px;padding:7px 10px;border-radius:6px;border:1px solid var(--line);background:var(--panel-2);color:var(--cream-bright);font-size:13px" aria-label="Memory fact">
          <select id="memory-input-category" style="padding:7px 8px;border-radius:6px;border:1px solid var(--line);background:var(--panel-2);color:var(--cream-bright);font-size:12.5px" aria-label="Memory category">
            <option value="goal">Goal</option>
            <option value="preference">Preference</option>
            <option value="topic">Topic</option>
            <option value="weakness">Focus Area</option>
          </select>
          <button class="btn btn-primary btn-sm" id="btn-save-memory" style="white-space:nowrap">+ Remember</button>
        </div>
        <div id="memories-list" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px"></div>
      </div>

      <!-- Main Chat Area -->
      <div class="chat-wrap">
        <div class="chat-log" id="chat-log">
          <!-- Empty State Hero with Quick Starters -->
          <div class="chat-empty-hero" id="chat-empty-hero" style="${history.length ? 'display:none' : ''}">
            <div class="chat-hero-icon" style="background:none;font-size:48px;display:flex;align-items:center;justify-content:center">🐉</div>
            <h2 class="chat-hero-title">Awaken Your English with Ignis, Your Dragon Mentor</h2>
            <p class="chat-hero-sub">Speak freely in English, ask for grammar breakdowns, expand your vocabulary, or practice interview dialogues.</p>
            <div class="chat-quick-prompts">
              <button class="chat-prompt-chip" data-prompt="Explain the difference between Past Simple and Present Perfect with simple real-world examples.">
                <span>🏰</span> <span>Grammar Castle: Tenses</span>
              </button>
              <button class="chat-prompt-chip" data-prompt="Give me 5 advanced adjectives for professional communication with example sentences.">
                <span>🌲</span> <span>Vocabulary Forest: Power Words</span>
              </button>
              <button class="chat-prompt-chip" data-prompt="Let's do a 5-minute mock technical interview for a software developer role. Ask me question 1.">
                <span>💼</span> <span>Startup Pitch &amp; Tech Interview</span>
              </button>
              <button class="chat-prompt-chip" data-prompt="Give me a surprise daily English quest to practice my speaking right now!">
                <span>🎲</span> <span>Daily Dragon Quest</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Clean Input Pill -->
        <div class="chat-input-row">
          <button class="icon-btn" id="chat-mic" title="Click to speak" aria-label="Voice input">${ICONS.mic}</button>
          <input type="text" id="chat-input" placeholder="Ask anything or practice speaking…" aria-label="Ask the Dragon Mentor">
          <button class="btn btn-primary btn-sm" id="chat-send" aria-label="Send message" style="border-radius:99px;padding:8px 16px">${ICONS.send}</button>
        </div>
      </div>
    </div>`;

  $('#btn-toggle-feed').onclick = () => {
    showLiveFeed = !showLiveFeed;
    $('#live-web-feed').style.display = showLiveFeed ? 'block' : 'none';
    $('#btn-toggle-feed').classList.toggle('active', showLiveFeed);
  };

  $('#btn-toggle-rag').onclick = () => {
    showRagDrawer = !showRagDrawer;
    $('#rag-drawer').style.display = showRagDrawer ? 'block' : 'none';
    $('#btn-toggle-rag').classList.toggle('active', showRagDrawer);
    if (showRagDrawer) loadRagDocuments();
  };

  $('#btn-save-rag-doc').onclick = async () => {
    const title = ($('#rag-doc-title').value || '').trim();
    const text = ($('#rag-doc-text').value || '').trim();
    if (!title || !text) {
      toast('Please provide a title and document text', 'coral');
      return;
    }
    try {
      await Api.tutorUploadDocument({ title, text, department: 'General' });
      toast('Document indexed successfully into study store!', 'sprout');
      $('#rag-doc-title').value = '';
      $('#rag-doc-text').value = '';
      loadRagDocuments();
    } catch (err) {
      toast(err.message || 'Failed to index document', 'coral');
    }
  };

  let showMemoryDrawer = false;
  async function loadStudentMemories() {
    const listEl = $('#memories-list');
    if (!listEl) return;
    try {
      const memories = await Api.tutorMemories();
      if (!memories || memories.length === 0) {
        listEl.innerHTML = '<span style="color:var(--cream-faint);font-size:12px">No saved context yet. Add a goal above or tell the AI about your goals in chat!</span>';
        return;
      }
      listEl.innerHTML = memories.map(m => `
        <span class="pill voice" style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;padding:3px 8px" data-id="${m._id}">
          <span style="opacity:0.75;text-transform:uppercase;font-size:9.5px;font-weight:700">${esc(m.category)}</span>
          <span>${esc(m.fact)}</span>
          <button class="del-memory-btn" data-id="${m._id}" style="background:none;border:none;color:var(--cream-dim);cursor:pointer;font-size:13px;padding:0;line-height:1" title="Delete memory">×</button>
        </span>
      `).join('');

      listEl.querySelectorAll('.del-memory-btn').forEach(btn => {
        btn.onclick = async (e) => {
          e.stopPropagation();
          try {
            await Api.tutorDeleteMemory(btn.dataset.id);
            loadStudentMemories();
            toast('Memory removed', 'sprout');
          } catch (err) {
            toast('Failed to remove memory', 'coral');
          }
        };
      });
    } catch (e) {
      listEl.innerHTML = '<span style="color:var(--coral);font-size:12px">Failed to load memories</span>';
    }
  }

  $('#btn-toggle-memory').onclick = () => {
    showMemoryDrawer = !showMemoryDrawer;
    $('#memory-drawer').style.display = showMemoryDrawer ? 'block' : 'none';
    $('#btn-toggle-memory').classList.toggle('active', showMemoryDrawer);
    if (showMemoryDrawer) loadStudentMemories();
  };

  $('#btn-save-memory').onclick = async () => {
    const fact = ($('#memory-input-fact').value || '').trim();
    const category = $('#memory-input-category').value || 'goal';
    if (!fact) {
      toast('Please enter a memory or learning goal', 'coral');
      return;
    }
    try {
      await Api.tutorAddMemory({ fact, category });
      $('#memory-input-fact').value = '';
      loadStudentMemories();
      toast('Memory saved to AI Tutor context!', 'sprout');
    } catch (err) {
      toast(err.message || 'Failed to save memory', 'coral');
    }
  };

  $('#btn-clear-all-memories').onclick = async () => {
    if (!confirm('Clear all stored learning memories and goals?')) return;
    try {
      await Api.tutorClearMemories();
      loadStudentMemories();
      toast('All memories cleared', 'sprout');
    } catch (err) {
      toast(err.message || 'Failed to clear memories', 'coral');
    }
  };

  const log = $('#chat-log');

  function formatMarkdown(text) {
    if (!text) return '';
    let raw = text;
    // Auto-close open code fence if incomplete
    const fenceCount = (raw.match(/```/g) || []).length;
    if (fenceCount % 2 !== 0) {
      raw += '\n```';
    }
    let html = esc(raw);
    
    // 1. Multi-line Code blocks: ```lang\ncode\n```
    html = html.replace(/```([a-zA-Z0-9_\-\+]*)\n?([\s\S]*?)```/g, (match, lang, code) => {
      return `<pre class="chat-code-block"><div class="chat-code-header">${esc(lang || 'code')}</div><code>${code.trim()}</code></pre>`;
    });
    
    // 2. Inline code: `code`
    html = html.replace(/`([^`\n]+)`/g, '<code class="chat-inline-code">$1</code>');
    
    // 3. Bold: **text** or __text__
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    
    // 4. Italic: *text* or _text_
    html = html.replace(/(^|[^\*])\*([^\*\n]+)\*/g, '$1<em>$2</em>');
    html = html.replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');
    
    // 5. Headings: ### Header
    html = html.replace(/^### (.*$)/gim, '<h4 class="chat-h4">$1</h4>');
    html = html.replace(/^## (.*$)/gim, '<h3 class="chat-h3">$1</h3>');
    html = html.replace(/^# (.*$)/gim, '<h2 class="chat-h2">$1</h2>');

    // 6. Blockquotes: > quote
    html = html.replace(/^\> (.*$)/gim, '<blockquote class="chat-blockquote">$1</blockquote>');

    // 7. Bullet / numbered lists
    html = html.replace(/^[\*\-]\s+(.+)$/gm, '<div class="chat-list-item">• $1</div>');
    html = html.replace(/^(\d+)\.\s+(.+)$/gm, '<div class="chat-list-item"><span class="chat-list-num">$1.</span> $2</div>');

    // 8. Paragraphs / Line breaks
    html = html.replace(/\n\n+/g, '<div class="chat-para-spacer"></div>');
    html = html.replace(/\n/g, '<br>');

    return html;
  }

  function streamMessage(bubble, text, onDone) {
    const tokens = text.split(/(\s+|\n+)/);
    let index = 0;
    let current = '';

    function renderNext() {
      if (index >= tokens.length) {
        bubble.innerHTML = formatMarkdown(text);
        log.scrollTop = log.scrollHeight;
        if (typeof onDone === 'function') onDone();
        return;
      }

      const chunk = tokens[index];
      current += chunk;
      index++;

      bubble.innerHTML = formatMarkdown(current) + '<span class="streaming-cursor"></span>';
      log.scrollTop = log.scrollHeight;

      let delay = 16;
      if (chunk.includes('\n')) {
        delay = 70;
      } else if (/[.!?]$/.test(chunk.trim())) {
        delay = 95;
      } else if (/[,;:]$/.test(chunk.trim())) {
        delay = 45;
      }

      setTimeout(renderNext, delay);
    }

    renderNext();
  }

  function addMsg(role, text, correction = null, verification = null, sources = [], engine = null, draft = null, opts = {}, ragSources = [], route = null){
    const hero = $('#chat-empty-hero');
    if (hero) hero.style.display = 'none';

    const wrap = el(`<div class="msg-wrap ${role === 'user' ? 'user' : 'ai'}"></div>`);
    const bubble = el(`<div class="msg ${role === 'user' ? 'user' : 'ai'}"></div>`);

    let speakBtn = null;
    if (role === 'assistant') {
      const bubbleRow = el(`<div class="msg-bubble-row"></div>`);
      bubbleRow.appendChild(bubble);

      speakBtn = el(`<button class="msg-read-btn" title="Read this response aloud" aria-label="Read response aloud">🔊</button>`);
      speakBtn.onclick = () => {
        if (speakBtn.classList.contains('speaking')) {
          SpeechOutput.stop();
          speakBtn.classList.remove('speaking');
          speakBtn.textContent = '🔊';
          return;
        }
        mount.querySelectorAll('.msg-read-btn.speaking').forEach(b => {
          b.classList.remove('speaking');
          b.textContent = '🔊';
        });
        speakBtn.classList.add('speaking');
        speakBtn.textContent = '⏹️';
        SpeechOutput.speak(text, {
          onEnd: () => {
            speakBtn.classList.remove('speaking');
            speakBtn.textContent = '🔊';
          }
        });
      };
      bubbleRow.appendChild(speakBtn);
      wrap.appendChild(bubbleRow);
    } else {
      wrap.appendChild(bubble);
    }

    function appendExtras() {
      if (correction) {
        wrap.appendChild(el(`<div class="grammar-hint">💡 Grammar Tip: ${esc(correction)}</div>`));
      }
      if (role === 'assistant') {
        const pills = [];
        if (ragSources && ragSources.length > 0) {
          ragSources.forEach(r => {
            const scoreLabel = r.score != null ? ` (${r.score}% match)` : '';
            pills.push(`<span class="source-tag rag-tag" style="background:var(--color-primary-soft);border:1px solid var(--color-primary);color:var(--color-primary);font-weight:600;" title="${esc(r.textSnippet || '')}">📚 ${esc(r.title)}${r.section ? ` · ${esc(r.section)}` : ''}${scoreLabel}</span>`);
          });
        }
        if (sources && sources.length > 0) {
          sources.forEach(s => {
            pills.push(`<a href="${esc(s.url || '#')}" target="_blank" class="source-tag web-tag" style="background:var(--color-success-soft);border:1px solid var(--color-success);color:var(--color-success-text);font-weight:600;">🌐 ${esc(s.title || s.source || 'Web Source')}</a>`);
          });
        }
        if (pills.length > 0) {
          const sourceRow = el(`
            <div class="row gap-xs" style="margin-top:6px;flex-wrap:wrap;animation:fadeIn 0.3s ease">
              ${pills.join('')}
            </div>
          `);
          wrap.appendChild(sourceRow);
        }
      }
      log.scrollTop = log.scrollHeight;
    }

    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;

    if (role === 'assistant' && opts.stream) {
      streamMessage(bubble, text, () => {
        appendExtras();
        if (typeof opts.onStreamComplete === 'function') opts.onStreamComplete();
      });
    } else {
      bubble.innerHTML = role === 'assistant' ? formatMarkdown(text) : esc(text);
      appendExtras();
    }
  }

  history.forEach(m => addMsg(m.role, m.text, m.correction, m.verification, m.sources, m.engine, m.draft, {}, m.ragSources, m.pipelineRoute));

  // Quick prompt chip click listeners
  mount.querySelectorAll('.chat-prompt-chip').forEach(chip => {
    chip.onclick = () => {
      const promptText = chip.dataset.prompt;
      if (promptText) send(promptText);
    };
  });

  function startVoiceListening() {
    if (!SpeechInput.supported) return;
    $('#chat-mic').classList.add('on');
    SpeechInput.start({
      onResult: ({final, interim}) => { $('#chat-input').value = (final+' '+interim).trim(); },
      onEnd: (finalTranscript) => {
        $('#chat-mic').classList.remove('on');
        if (finalTranscript) send(finalTranscript);
      },
      onError: () => $('#chat-mic').classList.remove('on'),
    });
  }

  async function send(text){
    if (!text.trim()) return;
    addMsg('user', text);
    $('#chat-input').value = '';
    
    const typingEl = el(`
      <div class="msg-wrap ai">
        <div class="msg ai" style="display:inline-flex;align-items:center;gap:8px">
          <div class="typing-indicator-wrap">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
          </div>
          <span style="font-size:13.5px;color:var(--cream-dim)">Thinking…</span>
        </div>
      </div>
    `);
    log.appendChild(typingEl);
    log.scrollTop = log.scrollHeight;

    try {
      let wrap = null;
      let bubble = null;
      let fullText = '';
      let hasCreatedBubble = false;

      function ensureBubble() {
        if (hasCreatedBubble) return;
        hasCreatedBubble = true;
        if (typingEl && typingEl.parentNode) typingEl.remove();

        wrap = el('<div class="msg-wrap ai"></div>');
        bubble = el('<div class="msg ai"></div>');
        const bubbleRow = el('<div class="msg-bubble-row"></div>');
        bubbleRow.appendChild(bubble);
        wrap.appendChild(bubbleRow);
        log.appendChild(wrap);
      }

      await Api.tutorMessageStream(text, {
        onToken: (token) => {
          ensureBubble();
          fullText += token;
          bubble.innerHTML = formatMarkdown(fullText) + '<span class="streaming-cursor"></span>';
          log.scrollTop = log.scrollHeight;
        },
        onDone: (event) => {
          ensureBubble();
          if (event.replyText) {
            fullText = event.replyText;
          }
          bubble.innerHTML = formatMarkdown(fullText);

          // Add speak button
          const bubbleRow = wrap ? wrap.querySelector('.msg-bubble-row') : null;
          if (bubbleRow) {
            const speakBtn = el('<button class="msg-read-btn" title="Read this response aloud" aria-label="Read response aloud">🔊</button>');
            speakBtn.onclick = () => {
              if (speakBtn.classList.contains('speaking')) {
                SpeechOutput.stop();
                speakBtn.classList.remove('speaking');
                speakBtn.textContent = '🔊';
                return;
              }
              mount.querySelectorAll('.msg-read-btn.speaking').forEach(b => {
                b.classList.remove('speaking');
                b.textContent = '🔊';
              });
              speakBtn.classList.add('speaking');
              speakBtn.textContent = '⏹️';
              SpeechOutput.speak(fullText, {
                onEnd: () => {
                  speakBtn.classList.remove('speaking');
                  speakBtn.textContent = '🔊';
                }
              });
            };
            bubbleRow.appendChild(speakBtn);
          }

          if (event.correction && wrap) {
            wrap.appendChild(el(`<div class="grammar-hint">💡 Grammar Tip: ${esc(event.correction)}</div>`));
          }

          const pills = [];
          if (event.ragSources && event.ragSources.length > 0) {
            event.ragSources.forEach(r => {
              const scoreLabel = r.score != null ? ` (${r.score}% match)` : '';
              pills.push(`<span class="source-tag rag-tag" style="background:var(--color-primary-soft);border:1px solid var(--color-primary);color:var(--color-primary);font-weight:600;" title="${esc(r.textSnippet || '')}">📚 ${esc(r.title)}${r.section ? ` · ${esc(r.section)}` : ''}${scoreLabel}</span>`);
            });
          }
          if (event.sources && event.sources.length > 0) {
            event.sources.forEach(s => {
              pills.push(`<a href="${esc(s.url || '#')}" target="_blank" class="source-tag web-tag" style="background:var(--color-success-soft);border:1px solid var(--color-success);color:var(--color-success-text);font-weight:600;">🌐 ${esc(s.title || s.source || 'Web Source')}</a>`);
            });
          }
          if (pills.length > 0 && wrap) {
            const sourceRow = el(`
              <div class="row gap-xs" style="margin-top:6px;flex-wrap:wrap;animation:fadeIn 0.3s ease">
                ${pills.join('')}
              </div>
            `);
            wrap.appendChild(sourceRow);
          }

          log.scrollTop = log.scrollHeight;

          if (readAloudActive) {
            SpeechOutput.speak(fullText, {
              onEnd: () => {
                if (voiceChatActive) startVoiceListening();
              }
            });
          } else if (voiceChatActive) {
            startVoiceListening();
          }
        },
        onError: (err) => {
          if (typingEl && typingEl.parentNode) typingEl.remove();
          apiError(err);
        }
      });
    } catch(err){
      if (typingEl && typingEl.parentNode) typingEl.remove();
      apiError(err);
    }
  }

  $('#chat-send').onclick = () => send($('#chat-input').value);
  $('#chat-input').onkeydown = (e) => { if (e.key === 'Enter') send($('#chat-input').value); };
  $('#chat-mic').onclick = startVoiceListening;

  $('#btn-clear-chat').onclick = async () => {
    if (!confirm('Are you sure you want to clear your conversation history? This cannot be undone.')) return;
    try {
      await Api.tutorClearHistory();
      history = [];
      log.innerHTML = '';
      const hero = el(`
        <div class="chat-empty-hero" id="chat-empty-hero">
          <div class="chat-hero-icon">${ICONS.message}</div>
          <h2 class="chat-hero-title">Practice English &amp; Tech with AI</h2>
          <p class="chat-hero-sub">Speak naturally, ask concept questions, or prepare for technical interviews with real-time coaching.</p>
          <div class="chat-quick-prompts">
            <button class="chat-prompt-chip" data-prompt="Can we do a 5-minute mock technical interview for a software developer role? Start with question 1.">
              <span>🎯</span> <span>Mock Technical Interview</span>
            </button>
            <button class="chat-prompt-chip" data-prompt="Help me improve my spoken English fluency. Let's talk about our daily routine.">
              <span>🗣️</span> <span>Daily Spoken English Practice</span>
            </button>
            <button class="chat-prompt-chip" data-prompt="Explain Object-Oriented Programming (OOP) principles with simple real-world examples.">
              <span>⚡</span> <span>Explain OOP Concepts</span>
            </button>
          </div>
        </div>
      `);
      log.appendChild(hero);
      hero.querySelectorAll('.chat-prompt-chip').forEach(chip => {
        chip.onclick = () => {
          const promptText = chip.dataset.prompt;
          if (promptText) send(promptText);
        };
      });
      toast('Conversation history cleared', 'sprout');
    } catch (err) {
      toast('Failed to clear conversation history', 'coral');
    }
  };

  $('#toggle-read-aloud').onclick = () => {
    readAloudActive = !readAloudActive;
    localStorage.setItem('lingrow_tutor_read_aloud', String(readAloudActive));
    const btn = $('#toggle-read-aloud');
    btn.classList.toggle('active', readAloudActive);
    btn.textContent = readAloudActive ? '🔊' : '🔇';
    btn.title = `Toggle Auto Read-Aloud (${readAloudActive ? 'ON' : 'OFF'})`;
    if (!readAloudActive) {
      SpeechOutput.stop();
      mount.querySelectorAll('.msg-read-btn.speaking').forEach(b => {
        b.classList.remove('speaking');
        b.textContent = '🔊';
      });
      toast('Auto Read-Aloud: OFF (Silent Mode)', 'info');
    } else {
      toast('Auto Read-Aloud: ON (Voice Active)', 'sprout');
    }
  };

  $('#toggle-voice-mode').onclick = () => {
    voiceChatActive = !voiceChatActive;
    const btn = $('#toggle-voice-mode');
    btn.classList.toggle('active', voiceChatActive);
    if (voiceChatActive) {
      toast('Continuous Voice Chat: ON (Auto-listening)', 'sprout');
      startVoiceListening();
    } else {
      toast('Continuous Voice Chat: OFF', 'info');
    }
  };
};


/* ---------------------------- LESSONS ---------------------------- */
VIEW_RENDERERS['lessons'] = async (mount) => {
  const _token = {};
  mount._daLessonsToken = _token;
  const _isCurrent = () => mount._daLessonsToken === _token && !!mount.querySelector('.da-lessons');
  const _inFlight = new Set();
  const _doneByLesson = new Map();
  const announce = (msg) => { const el = document.getElementById('da-lessons-live'); if (el) el.textContent = msg; };

  function renderSkeletons() {
    mount.innerHTML = `
      <div class="da-lessons">
        <div class="card da-lessons-loading" role="status" aria-live="polite">
          <p>Loading your curriculum scrolls…</p>
          <div class="da-lessons-skeleton" aria-hidden="true"></div>
          <div class="da-lessons-skeleton da-lessons-skeleton--short" aria-hidden="true"></div>
          <div class="da-lessons-skeleton da-lessons-skeleton--short" aria-hidden="true"></div>
        </div>
      </div>`;
  }

  function renderError(err) {
    mount.innerHTML = `
      <div class="da-lessons">
        <div class="card da-lessons-state" role="alert">
          <h3 class="da-lessons-state__title">Could not load lessons</h3>
          <p>${esc(err && err.message ? err.message : 'Network error')}</p>
          <button type="button" class="btn btn-primary btn-sm" id="da-lessons-retry">Try again</button>
        </div>
        <span id="da-lessons-live" class="da-lessons-sr-only" aria-live="polite" aria-atomic="true"></span>
      </div>`;
    const retry = mount.querySelector('#da-lessons-retry');
    if (retry) retry.onclick = () => VIEW_RENDERERS['lessons'](mount);
  }

  function doneSetFor(lesson) {
    if (lesson.completed) return new Set((lesson.sections || []).map((_, i) => i));
    return _doneByLesson.get(lesson._id) || new Set();
  }

  function renderLessons(lessons) {
    const total = lessons.length;
    const completedCount = lessons.filter((l) => l.completed).length;
    mount.innerHTML = `
      <div class="da-lessons">
        <div class="da-lessons-hero">
          <p class="da-lessons-eyebrow">Curriculum Scrolls</p>
          <h1 class="da-lessons-title">Lessons</h1>
          <p class="da-lessons-sub">Structured academy lessons, section by section.</p>
          <div class="da-lessons-stats">
            <span class="da-lessons-stat"><strong>${total}</strong> lessons</span>
            <span class="da-lessons-stat"><strong>${completedCount}</strong> completed</span>
          </div>
        </div>
        <span id="da-lessons-live" class="da-lessons-sr-only" aria-live="polite" aria-atomic="true"></span>
        <div class="da-lessons-grid" id="lesson-list"></div>
      </div>`;
    const list = mount.querySelector('#lesson-list');
    lessons.forEach((l) => {
      const doneSet = doneSetFor(l);
      const locked = !!l.isLocked;
      const card = el(`
        <article class="card da-lessons-card ${l.completed ? 'is-completed' : ''} ${locked ? 'is-locked' : ''}">
          <div class="row">
            <div style="flex:1;min-width:0">
              <span class="pill ${levelColor(l.level)} da-lessons-level">${esc(l.level)}</span>
              ${l.completed ? '<span class="pill sprout">Completed</span>' : ''}
              ${locked ? '<span class="pill">Locked</span>' : ''}
              <h3 class="da-lessons-card-title" tabindex="-1" id="da-lesson-title-${esc(String(l._id))}">${esc(l.title)}</h3>
            </div>
            <div class="da-lessons-progress">
              <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.max(0, Math.min(100, l.progressPct || 0))}" aria-label="Progress for ${esc(l.title)}"><div class="progress-fill" style="width:${Math.max(0, Math.min(100, l.progressPct || 0))}%"></div></div>
              <div class="da-lessons-pct">${l.progressPct || 0}%</div>
            </div>
          </div>
          <div class="col gap-sm" data-sections></div>
        </article>`);
      const secWrap = card.querySelector('[data-sections]');
      if (locked) {
        const note = el(`<div class="da-lessons-locked-note" role="note">This ${esc(l.level)} lesson is locked. Reach the ${esc(l.level)} tier to unlock it.</div>`);
        secWrap.appendChild(note);
      } else {
        (l.sections || []).forEach((sec, idx) => {
          const isDone = doneSet.has(idx);
          const row = el(`
            <div class="row gap-sm da-lessons-section ${isDone ? 'is-done' : ''}">
              <div style="flex:1;min-width:0">
                <div class="da-lessons-sec-heading">${esc(sec.heading)}</div>
                <div class="da-lessons-sec-content">${esc(sec.content)}</div>
              </div>
              <button type="button" class="btn btn-ghost btn-sm da-lessons-check" data-complete data-lesson-id="${esc(String(l._id))}" data-section-idx="${idx}" ${isDone || locked ? 'disabled' : ''} aria-label="${isDone ? esc(sec.heading) + ' completed' : 'Mark ' + esc(sec.heading) + ' complete'}">${ICONS.check}</button>
            </div>`);
          const btn = row.querySelector('[data-complete]');
          if (btn && !isDone && !locked) {
            btn.onclick = async () => {
              const key = String(l._id) + ':' + idx;
              if (_inFlight.has(key) || doneSet.has(idx)) return;
              _inFlight.add(key);
              btn.disabled = true;
              try {
                const res = await Api.completeLessonSection(l._id, idx);
                _inFlight.delete(key);
                if (!_isCurrent()) return;
                const doneNow = new Set((res && res.progress && res.progress.completedSections) || [...doneSet, idx]);
                _doneByLesson.set(l._id, doneNow);
                const totalSecs = (l.sections || []).length || 1;
                l.progressPct = Math.round((doneNow.size / totalSecs) * 100);
                l.completed = !!(res && res.progress && res.progress.completed);
                const scrollY = window.scrollY;
                renderLessons(lessons);
                window.scrollTo(0, scrollY);
                announce(l.completed ? 'Lesson complete: ' + l.title + '.' : 'Section complete: ' + sec.heading + '.');
                toast(l.completed ? 'Lesson complete' : 'Section marked complete');
                const nextBtn = mount.querySelector(`[data-lesson-id="${CSS.escape(String(l._id))}"]:not([disabled])`);
                if (nextBtn) nextBtn.focus();
                else {
                  const titleEl = document.getElementById('da-lesson-title-' + l._id);
                  if (titleEl) titleEl.focus();
                }
              } catch (err) {
                _inFlight.delete(key);
                if (btn.isConnected) btn.disabled = false;
                announce('Could not mark section complete. Please try again.');
                apiError(err);
              }
            };
          }
          secWrap.appendChild(row);
        });
      }
      list.appendChild(card);
    });
  }

  renderSkeletons();
  let lessons;
  try {
    lessons = await Api.lessons();
  } catch (err) {
    if (_isCurrent()) renderError(err);
    return;
  }
  if (!_isCurrent()) return;
  if (!lessons || !lessons.length) {
    mount.innerHTML = `
      <div class="da-lessons">
        <div class="card empty-state da-lessons-state" style="text-align:center">
          <h3>No Lessons Available Yet</h3>
          <p>Curriculum lessons will appear here once they are published for your level.</p>
        </div>
      </div>`;
    return;
  }
  renderLessons(lessons);
};

/* ---------------------------- PROGRESS & LEADERBOARD ---------------------------- */
VIEW_RENDERERS['progress'] = async (mount) => {
  const [progress, dragonData, leaderboard] = await Promise.all([
    Api.myProgress(),
    Api.myDragonProgress().catch(() => null),
    Api.leaderboard(),
  ]);

  const evo = dragonData?.dragon || (window.DragonMascot ? window.DragonMascot.getEvolutionByXp(progress.xp || 0) : { stage: 2, name: 'Dragon Companion', title: 'Novice', percentToNext: 50, xpToNext: 150 });
  const evolutions = window.DragonMascot?.EVOLUTIONS || [
    { stage: 1, name: 'Dragon Egg', minXp: 0, nextXp: 250, title: 'Novice Hatchling' },
    { stage: 2, name: 'Baby Dragon', minXp: 250, nextXp: 500, title: 'Curious Fledgling' },
    { stage: 3, name: 'Young Dragon', minXp: 500, nextXp: 1000, title: 'Brave Apprentice' },
    { stage: 4, name: 'Fire Dragon', minXp: 1000, nextXp: 1500, title: 'Flame Keeper' },
    { stage: 5, name: 'Ancient Dragon', minXp: 1500, nextXp: 2500, title: 'Sky Guardian' },
    { stage: 6, name: 'Legendary Dragon', minXp: 2500, nextXp: 5000, title: 'Grand Drake Archon' },
  ];

  mount.innerHTML = `
    <!-- DRAGON PROGRESSION HERO -->
    <div class="dragon-hero-card progress-hero">
      <div class="progress-hero__row">
        <div class="col progress-hero__copy">
          <div class="dragon-realm-badge"><span>🐉</span> DRAGON EVOLUTION SYSTEM</div>
          <h2 style="font-size:26px;font-weight:800;color:#FFFFFF;margin:0 0 8px">
            Your Dragon: ${esc(evo.name)} <span style="font-size:16px;color:#FBBF24">(${esc(evo.title)})</span>
          </h2>
          <p style="font-size:14px;color:#CBD5E1;line-height:1.6;margin:0 0 16px">
            As you practice speaking, vocabulary, and grammar, your dragon companion absorbs linguistic energy and evolves into legendary forms.
          </p>
          <div class="dragon-hero-progress-box" style="margin-bottom:0">
            <div class="dragon-xp-header">
              <span>Next Evolution: <b>${esc(evo.nextStageName || 'Max')}</b></span>
              <span><b>${evo.percentToNext}%</b> (${evo.xpToNext} XP remaining)</span>
            </div>
            <div class="dragon-xp-bar-outer">
              <div class="dragon-xp-bar-inner" style="width:${evo.percentToNext}%"></div>
            </div>
          </div>
        </div>
        <div class="progress-hero__art">
          ${window.DragonMascot && window.DragonMascot.renderArt ? window.DragonMascot.renderArt(evo.stage, { mode: 'hero', maxWidth: '300px' }) : (window.DragonMascot ? window.DragonMascot.renderSVG(evo.stage, 'excited', 170) : '')}
        </div>
      </div>
    </div>

    <!-- THE 6 EVOLUTION STAGES -->
    <div class="section-title" style="margin-bottom:14px">
      <span>🧬</span> The 6 Stages of Dragon Evolution
    </div>
    <div class="dragon-missions-grid progress-stages-grid">
      ${evolutions.map((e) => {
        const isCurrent = e.stage === evo.stage;
        const isUnlocked = (progress.xp || 0) >= e.minXp;
        return window.DragonMascot && window.DragonMascot.renderArt
          ? window.DragonMascot.renderArt(e.stage, { mode: 'card', isCurrent, isUnlocked })
          : `
          <div class="card col gap-xs ${isCurrent ? 'active' : ''}" style="text-align:center;padding:16px;border:1.5px solid ${isCurrent ? 'var(--dragon-gold)' : isUnlocked ? 'var(--color-primary)' : 'var(--color-border)'};background:${isCurrent ? 'linear-gradient(135deg, rgba(245,158,11,0.12), rgba(124,58,237,0.12))' : 'var(--color-surface)'};opacity:${isUnlocked ? '1' : '0.6'}">
            <div style="height:90px;display:flex;align-items:center;justify-content:center">
              ${window.DragonMascot ? window.DragonMascot.renderSVG(e.stage, isCurrent ? 'happy' : 'idle', 90) : ''}
            </div>
            <div style="font-weight:800;font-size:14px;color:var(--color-text)">Stage ${e.stage}: ${esc(e.name)}</div>
            <div style="font-size:11.5px;color:var(--color-text-muted)">${esc(e.title)}</div>
            <div class="pill ${isCurrent ? 'amber' : isUnlocked ? 'sprout' : ''}" style="font-size:10px;margin-top:6px">
              ${isCurrent ? '★ Current Form' : isUnlocked ? '✓ Unlocked' : `${e.minXp} XP Needed`}
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <div class="progress-lower-grid">
      <!-- DRAGON RIDER BADGES -->
      <div class="card">
        <div class="section-title"><span>🛡️</span> Dragon Rider Badges (${progress.badges.filter(b=>b.unlocked).length}/${progress.badges.length})</div>
        <div class="progress-badges-grid">
          ${progress.badges.map(b=>`
            <div class="badge-card ${b.unlocked?'':'locked'}">
              <div class="badge-ic" style="font-size:22px">🏆</div>
              <div style="font-weight:700;font-size:13px">${esc(b.name)}</div>
              <div style="font-size:11.5px;color:var(--color-text-muted);margin-top:3px;line-height:1.4">${esc(b.description)}</div>
            </div>`).join('')}
        </div>
      </div>

      <!-- REALM CHAMPIONS LEADERBOARD -->
      <div class="card">
        <div class="section-title"><span>👑</span> Dragon Riders Leaderboard</div>
        <div class="table-wrap">
          <table style="width:100%">
            <thead>
              <tr style="border-bottom:1px solid var(--line);font-size:11.5px;color:var(--color-text-muted)">
                <th style="padding:8px">Rank</th>
                <th style="padding:8px">Rider</th>
                <th style="padding:8px">Dragon Stage</th>
                <th style="padding:8px;text-align:right">Power (XP)</th>
              </tr>
            </thead>
            <tbody>
              ${leaderboard.map((u,i)=>{
                const isMe = u._id === S.user._id || u.id === S.user.id || u.email === S.user.email;
                const rankColor = i === 0 ? '#FACC15' : i === 1 ? '#CBD5E1' : i === 2 ? '#FDBA74' : 'var(--color-text-muted)';
                const stageName = u.dragonStage || 'Dragon Egg';
                return `
                  <tr class="leader-row ${isMe ? 'current-user' : 'tr-hover'}">
                    <td class="mono" style="width:36px;font-weight:800;color:${rankColor};text-align:center">${i+1}</td>
                    <td class="row gap-sm" style="padding:10px 8px;align-items:center">
                      ${avatarHTML(u.name, 28)}
                      <div>
                        <div style="font-weight:${isMe ? '700' : '600'};font-size:13.5px">${esc(u.name)} ${isMe ? '<span class="pill voice" style="font-size:9px;padding:1px 5px">You</span>' : ''}</div>
                        ${u.streak ? `<span style="font-size:11px;color:var(--dragon-fire)">🔥 ${u.streak}d streak</span>` : ''}
                      </div>
                    </td>
                    <td style="font-size:12px;color:var(--dragon-purple);font-weight:600">${esc(stageName)}</td>
                    <td class="mono" style="font-size:13px;font-weight:700;text-align:right;padding:10px 8px;color:var(--color-gem-text)">${u.xp} XP</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;

  // Wire up dragon evolution card clicks and "View Cinematic" triggers
  mount.querySelectorAll('[data-cinematic-stage]').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const stage = Number(btn.dataset.cinematicStage) || 1;
      if (window.DragonMascot && window.DragonMascot.playEvolutionCinematic) {
        window.DragonMascot.playEvolutionCinematic(stage);
      }
    };
  });

  mount.querySelectorAll('.dragon-art-card:not(.locked)').forEach(card => {
    card.style.cursor = 'pointer';
    card.onclick = () => {
      const stage = Number(card.dataset.stage) || 1;
      if (window.DragonMascot && window.DragonMascot.playEvolutionCinematic) {
        window.DragonMascot.playEvolutionCinematic(stage);
      }
    };
  });
};

/* ---------------------------- GRAMMAR PRACTICE (SEQUENTIAL UNLOCK) ---------------------------- */

const GRAMMAR_LETTERS = ['A', 'B', 'C', 'D'];

/* Presentation-only tier indicator: backend authorization remains authoritative. */
const GRAMMAR_LEVEL_RANKS = { Beginner: 1, Intermediate: 2, Advanced: 3 };
function grammarUserLevel() {
  try {
    if (typeof getStudentLevel === 'function' && typeof S !== 'undefined' && S && S.user) {
      return getStudentLevel(S.user);
    }
  } catch (e) { /* fall through to stored level */ }
  return (typeof S !== 'undefined' && S && S.user && S.user.level) || 'Beginner';
}
function grammarTierLocked(topic, userLevel) {
  const needed = GRAMMAR_LEVEL_RANKS[topic && topic.level] || 1;
  const mine = GRAMMAR_LEVEL_RANKS[userLevel] || 1;
  return needed > mine;
}

VIEW_RENDERERS['grammar'] = async (mount) => {
  let topics = [];
  let loadFailed = false;
  try {
    topics = await Api.grammarTopics();
  } catch (err) {
    topics = [];
    loadFailed = true;
  }
  const completedCount = topics.filter(t => t.isCompleted || t.completed).length;
  const progress = {
    completedCount,
    totalTopics: topics.length,
    passPercent: 50,
    loadFailed,
  };
  renderGrammarView(mount, topics, progress);
};

function formatVideoEmbedUrl(url) {
  if (!url) return '';
  if (url.includes('youtube.com/embed/')) return url;
  if (url.includes('youtu.be/')) {
    const id = url.split('youtu.be/')[1]?.split('?')[0];
    return 'https://www.youtube.com/embed/' + id;
  }
  if (url.includes('youtube.com/watch')) {
    try {
      const id = new URL(url).searchParams.get('v');
      return 'https://www.youtube.com/embed/' + id;
    } catch (e) {
      return url;
    }
  }
  return url;
}

function renderGrammarView(mount, topics, progress) {
  const completedCount = (progress && progress.completedCount !== undefined)
    ? progress.completedCount
    : topics.filter(t => t.isCompleted || t.completed).length;
  const totalCount = (progress && progress.totalTopics) || topics.length;
  const progressPercent = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;
  const passMark = (progress && progress.passPercent) || 50;
  
  // Find first unlocked topic that is not yet completed
  const firstActiveUnlocked = topics.find(t => !t.isLocked && !t.isCompleted && !t.completed);

  const PAGE_SIZE = 10;
  let filterStatus = 'all';
  let searchQuery = '';
  let currentPage = mount._grammarPage || 1;
  const userLevel = grammarUserLevel();

  mount.innerHTML = `
    <div class="grammar-page da-grammar">
      <section class="da-grammar__hero" aria-labelledby="da-grammar-title">
        <p class="da-grammar__eyebrow">Dragon Academy</p>
        <h1 class="da-grammar__title" id="da-grammar-title">Grammar Castle</h1>
        <p class="da-grammar__sub">Structured topics, a short lesson, then a 10-question test.</p>
        <div class="da-grammar__hero-chips">
          <span class="da-grammar__hero-chip">${lucide('book-open', 14)}<span>${totalCount} sequential topics</span></span>
          <span class="da-grammar__hero-chip">${lucide('target', 14)}<span>Pass mark ${passMark}%</span></span>
        </div>
      </section>

      <section class="ui-card grammar-progress" id="grammar-header-card" aria-label="Grammar progress">
        <div class="grammar-progress__head">
          <div class="grammar-progress__titles">
            <span class="grammar-progress__count" id="grammar-header-count">${completedCount} / ${totalCount} topics completed</span>
            <span class="grammar-chip" id="grammar-header-pct">${progressPercent}% complete</span>
          </div>
          <div class="grammar-progress__meta">
            <span class="grammar-chip">+25 XP on first completion</span>
          </div>
        </div>
        <div class="ui-progress" role="progressbar" aria-label="Topics completed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPercent}">
          <div id="grammar-header-bar" class="ui-progress__fill" style="--pct: ${progressPercent}"></div>
        </div>
      </section>

      <section class="ui-card grammar-toolbar" id="grammar-toolbar-card" aria-label="Find a grammar topic">
        <div class="grammar-toolbar__row">
          <div class="grammar-search">
            ${lucide('search', 18)}
            <label class="sr-only" for="grammar-search-input">Search grammar topics</label>
            <input type="search" id="grammar-search-input" class="ui-input" placeholder="Search by topic, rule, or category">
          </div>
          <div class="grammar-filters">
            <div class="grove-seg" id="grammar-status-btn-group" role="group" aria-label="Filter by status">
              <button type="button" class="grammar-status-btn" data-status="all" aria-pressed="true">All</button>
              <button type="button" class="grammar-status-btn" data-status="unlocked" aria-pressed="false">Unlocked</button>
              <button type="button" class="grammar-status-btn" data-status="completed" aria-pressed="false">Completed</button>
            </div>
          </div>
        </div>
        <div class="grammar-toolbar__count">
          <span id="grammar-filtered-count">Showing 0 of ${topics.length} topics</span>
          <span>Sequential curriculum · topic 1 to ${topics.length}</span>
        </div>
      </section>

      <div class="grammar-grid" id="grammar-grid"></div>
      <div id="grammar-active-area"></div>
    </div>
  `;

  function getFilteredTopics() {
    return topics.filter(t => {
      if (filterStatus === 'unlocked' && t.isLocked) return false;
      if (filterStatus === 'completed' && !(t.isCompleted || t.completed)) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const titleMatch = (t.title || '').toLowerCase().includes(q);
        const catMatch = (t.category || '').toLowerCase().includes(q);
        const unitMatch = (t.unit || '').toLowerCase().includes(q);
        const descMatch = (t.description || '').toLowerCase().includes(q);
        const idMatch = String(t.order || t.topicId || '').includes(q.replace('#', ''));
        if (!titleMatch && !catMatch && !unitMatch && !descMatch && !idMatch) return false;
      }
      return true;
    });
  }

  function renderGridCards() {
    const grid = mount.querySelector('#grammar-grid');
    if (!grid) return;
    const filtered = getFilteredTopics();
    const countInfo = mount.querySelector('#grammar-filtered-count');

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;
    mount._grammarPage = currentPage;

    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const visible = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    if (countInfo) {
      countInfo.textContent = filtered.length
        ? `Showing ${startIdx + 1}–${startIdx + visible.length} of ${filtered.length} topics (Page ${currentPage} of ${totalPages})`
        : `Showing 0 of ${topics.length} topics`;
    }

    if (!filtered.length && !topics.length && progress && progress.loadFailed) {
      grid.innerHTML = PracticeUI.error({
        title: 'Grammar topics could not load',
        body: 'The academy services did not respond. No topics are shown rather than guessing. Check your connection and try again.',
        retry: '<button type="button" class="ui-btn ui-btn--sm" id="grammar-retry-load">Retry</button>',
      });
      const retryBtn = grid.querySelector('#grammar-retry-load');
      if (retryBtn) retryBtn.onclick = () => { if (typeof setView === 'function') setView('grammar'); };
      return;
    }

    if (!filtered.length) {
      grid.innerHTML = PracticeUI.empty({
        title: 'No grammar topics match',
        body: 'Try another search or clear the filters.',
        action: '<button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="grammar-clear-filters">Clear filters</button>',
      });
      const clear = grid.querySelector('#grammar-clear-filters');
      if (clear) clear.onclick = () => {
        searchQuery = '';
        filterStatus = 'all';
        currentPage = 1;
        const input = mount.querySelector('#grammar-search-input');
        if (input) input.value = '';
        mount.querySelectorAll('.grammar-status-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.status === 'all')));
        renderGridCards();
      };
      return;
    }

    const cardsHtml = visible.map(t => {
      const isDone = !!(t.isCompleted || t.completed);
      const isLocked = !!t.isLocked;
      const tierLocked = grammarTierLocked(t, userLevel);
      const isCurrent = !isLocked && !tierLocked && !isDone && (!firstActiveUnlocked || String(firstActiveUnlocked._id) === String(t._id));
      const hasVideo = !!t.videoUrl;
      const qCount = t.questionCount || (t.questions && t.questions.length) || 50;

      return `
        <article id="topic-card-${t._id}" class="grammar-topic ${isDone ? 'is-completed' : ''} ${isLocked ? 'is-locked' : ''} ${tierLocked && !isLocked ? 'is-tier-locked' : ''} ${isCurrent ? 'is-current' : ''}">
          <div class="grammar-topic__head">
            <span class="grammar-chip">${lucide('book-open', 14)} ${esc(t.category || '')}</span>
            ${t.level ? `<span class="grammar-chip">${esc(t.level)}</span>` : ''}
            ${hasVideo ? `<span class="grammar-chip">${lucide('presentation', 14)} Video</span>` : ''}
            <span class="grammar-topic__state">
              ${isDone
                ? `${lucide('check', 14)} ${t.bestScore}% best`
                : isLocked
                  ? `${lucide('lock', 14)} Locked`
                  : tierLocked
                    ? `${lucide('lock', 14)} Requires ${esc(t.level)}`
                    : isCurrent
                      ? `${lucide('play', 14)} Current`
                      : `${lucide('circle', 10)} Unlocked`}
            </span>
          </div>
          <h3 class="grammar-topic__title">${esc(t.title)}</h3>
          <div class="grammar-topic__foot">
            <span class="grammar-topic__meta">${lucide('clipboard-check', 14)} ${Math.min(10, qCount)} question test</span>
            ${isLocked
              ? `<span class="grammar-topic__why">${lucide('lock', 14)} Finish the previous topic to unlock</span>`
              : tierLocked
                ? `<span class="grammar-topic__why">${lucide('lock', 14)} Reach ${esc(t.level)} to unlock</span>`
                : isDone
                  ? `<button class="ui-btn ui-btn--secondary ui-btn--sm" data-start-grammar="${t._id}">Retake ${lucide('refresh', 14)}</button>`
                  : `<button class="ui-btn ui-btn--sm" data-start-grammar="${t._id}">Study and test ${lucide('arrow-right', 14)}</button>`}
          </div>
        </article>
      `;
    }).join('');

    function getPaginationPages(active, total) {
      if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
      if (active <= 4) return [1, 2, 3, 4, 5, '...', total];
      if (active >= total - 3) return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
      return [1, '...', active - 1, active, active + 1, '...', total];
    }

    const pageButtonsHtml = getPaginationPages(currentPage, totalPages).map(item => {
      if (item === '...') {
        return `<span class="grammar-page-gap" aria-hidden="true">&hellip;</span>`;
      }
      const isActive = item === currentPage;
      return `
        <button
          type="button"
          class="ui-btn ui-btn--sm ${isActive ? '' : 'ui-btn--secondary'} grammar-page-btn"
          data-page="${item}"
          aria-label="Page ${item}"
          aria-current="${isActive ? 'page' : 'false'}"
        >${item}</button>
      `;
    }).join('');

    const paginationHtml = totalPages > 1 ? `
      <nav class="grammar-pagination" aria-label="Grammar topic pages" id="grammar-pagination-wrap">
        <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm grammar-page-nav" id="btn-grammar-prev-page" ${currentPage === 1 ? 'disabled' : ''}>Prev</button>
        ${pageButtonsHtml}
        <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm grammar-page-nav" id="btn-grammar-next-page" ${currentPage === totalPages ? 'disabled' : ''}>Next</button>
      </nav>
    ` : '';

    grid.innerHTML = cardsHtml + paginationHtml;

    grid.querySelectorAll('[data-start-grammar]').forEach(btn => {
      btn.onclick = () => openGrammarQuiz(btn.dataset.startGrammar, mount, topics);
    });

    function goToPage(pageNum) {
      const target = Math.min(totalPages, Math.max(1, pageNum));
      if (target === currentPage) return;
      currentPage = target;
      renderGridCards();
      const headerEl = mount.querySelector('#grammar-header-card');
      if (headerEl) headerEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    grid.querySelectorAll('.grammar-page-btn').forEach(btn => {
      btn.onclick = () => goToPage(parseInt(btn.dataset.page, 10));
    });

    const prevBtn = grid.querySelector('#btn-grammar-prev-page');
    if (prevBtn) {
      prevBtn.onclick = () => goToPage(currentPage - 1);
    }
    const nextBtn = grid.querySelector('#btn-grammar-next-page');
    if (nextBtn) {
      nextBtn.onclick = () => goToPage(currentPage + 1);
    }
  }

  // Initial card render
  renderGridCards();

  // Search input handler
  const searchInput = mount.querySelector('#grammar-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      currentPage = 1;
      renderGridCards();
    });
  }

  // Status filter buttons
  mount.querySelectorAll('.grammar-status-btn').forEach(btn => {
    btn.onclick = () => {
      mount.querySelectorAll('.grammar-status-btn').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      filterStatus = btn.dataset.status;
      currentPage = 1;
      renderGridCards();
    };
  });
}

async function openGrammarQuiz(topicId, mount, topics) {
  const pageRoot = mount.querySelector('.da-grammar');
  if (pageRoot) pageRoot.classList.add('is-in-lesson');
  const activeArea = $('#grammar-active-area');
  const grid = $('#grammar-grid');
  const toolbar = mount.querySelector('#grammar-toolbar-card');
  if (grid) grid.style.display = 'none';
  if (toolbar) toolbar.style.display = 'none';

  const returnToCatalogue = async () => {
    if (pageRoot) pageRoot.classList.remove('is-in-lesson');
    const [freshTopics, freshProg] = await Promise.all([
      Api.grammarTopics().catch(() => []),
      Api.grammarProgress().catch(() => null),
    ]);
    renderGrammarView(mount, freshTopics, freshProg);
  };

  try {
    const topic = await Api.getGrammarTopic(topicId);
    const hasPublishedLesson = topic && topic.lesson && topic.lesson.status === 'published';

    if (hasPublishedLesson && typeof window.renderGrammarLessonPage === 'function') {
      window.renderGrammarLessonPage(activeArea, topic, {
        isAdminPreview: false,
        allTopics: Array.isArray(topics) ? topics : [],
        onBack: returnToCatalogue,
        onNavigateTopic: (targetId) => openGrammarQuiz(targetId, mount, topics),
        mount,
      });
      if (window.scrollTo) window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const embedUrl = formatVideoEmbedUrl(topic.videoUrl);
    const qBankCount = topic.questionCount || (topic.questions && topic.questions.length) || 50;
    const testQuestionCount = Math.min(10, qBankCount);

    /* Sequential outline context comes from the already-fetched topic list. */
    const outlineList = Array.isArray(topics) ? topics : [];
    const outlineIndex = outlineList.findIndex(t => String(t._id) === String(topic._id));
    const topicEntry = outlineIndex >= 0 ? outlineList[outlineIndex] : topic;
    const outlineUserLevel = grammarUserLevel();
    const outlineSlice = outlineIndex >= 0
      ? outlineList.slice(Math.max(0, outlineIndex - 2), Math.min(outlineList.length, outlineIndex + 5))
      : [];
    const outlineHtml = outlineSlice.map((entry) => {
      const entryDone = !!(entry.isCompleted || entry.completed);
      const entryLocked = !!entry.isLocked;
      const entryTierLocked = grammarTierLocked(entry, outlineUserLevel);
      const isThis = String(entry._id) === String(topic._id);
      const navigable = !isThis && !entryLocked && !entryTierLocked;
      const stateIcon = entryDone
        ? lucide('check', 16)
        : entryLocked || entryTierLocked
          ? lucide('lock', 16)
          : isThis
            ? lucide('play', 16)
            : lucide('circle', 16);
      const stateText = entryDone
        ? 'Completed'
        : entryLocked
          ? 'Locked'
          : entryTierLocked
            ? `Requires ${entry.level || ''}`
            : isThis
              ? 'Current'
              : 'Unlocked';
      const inner = `
        <span class="da-grammar__outline-icon" aria-hidden="true">${stateIcon}</span>
        <span class="da-grammar__outline-body">
          <span class="da-grammar__outline-title">${esc(entry.title || '')}</span>
          <span class="da-grammar__outline-state">${esc(stateText)}</span>
        </span>`;
      return navigable
        ? `<button type="button" class="da-grammar__outline-item" data-outline-topic="${entry._id}" aria-label="Open ${esc(entry.title || 'topic')}">${inner}</button>`
        : `<div class="da-grammar__outline-item ${isThis ? 'is-current' : ''} ${entryDone ? 'is-done' : ''} ${entryLocked || entryTierLocked ? 'is-locked' : ''}"${isThis ? ' aria-current="step"' : ''}>${inner}</div>`;
    }).join('');

    const hasAttempted = Boolean(
      (topicEntry && topicEntry.hasAttempted) ||
      topic.hasAttempted ||
      (topicEntry && (topicEntry.isCompleted || topicEntry.completed)) ||
      (topicEntry && topicEntry.bestScore > 0)
    );
    const scoreChipText = hasAttempted
      ? `Best ${esc(String(topicEntry && topicEntry.bestScore != null ? topicEntry.bestScore : (topic.bestScore || 0)))}%`
      : 'Not attempted';

    activeArea.innerHTML = `
      <div class="grammar-lesson da-grammar">
        <button type="button" class="practice-back" id="btn-back-grammar">${lucide('chevron-right', 16)}<span>Back to topics</span></button>

        <div class="da-grammar__layout">
          <div class="da-grammar__main">
            <section class="da-grammar__hero da-grammar__hero--lesson" aria-labelledby="da-grammar-lesson-title">
              <p class="da-grammar__eyebrow">Grammar Castle</p>
              <h1 class="da-grammar__title" id="da-grammar-lesson-title">${esc(topic.title)}</h1>
              <p class="da-grammar__sub">${esc(topic.category || 'Grammar')} &middot; ${esc(topic.level || 'Beginner')}</p>
              <div class="da-grammar__hero-chips">
                <span class="da-grammar__hero-chip">${lucide('clipboard-check', 14)}<span>${testQuestionCount}-question test</span></span>
                <span class="da-grammar__hero-chip">${lucide(hasAttempted ? 'check' : 'circle', 14)}<span>${scoreChipText}</span></span>
                ${outlineIndex >= 0 ? `<span class="da-grammar__hero-chip">${lucide('book-open', 14)}<span>Topic ${outlineIndex + 1} of ${outlineList.length}</span></span>` : ''}
              </div>
            </section>

            <section class="ui-card grammar-lesson__card">
              ${topic.description && !/^Comprehensive grammar question set/i.test(topic.description) ? `<p class="grammar-lesson__desc">${esc(topic.description)}</p>` : ''}

              ${embedUrl ? `
                <div class="grammar-video">
                  <iframe src="${embedUrl}" title="${esc(topic.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
                </div>
              ` : `
                <div class="grammar-lesson__note">
                  ${lucide('presentation', 18)}
                  <span>No video for this topic. Read the rule summary and start your test.</span>
                </div>
              `}

              ${topic.ruleSummary ? `
                <div class="grammar-rule">
                  <div class="grammar-rule__title">${lucide('sparkles', 16)} Key rules and summary</div>
                  <div class="grammar-rule__body">${esc(topic.ruleSummary)}</div>
                </div>
              ` : ''}

              <div>
                <button type="button" class="ui-btn ui-btn--block" id="btn-start-test-10q">
                  ${lucide('target', 18)} Take topic test (${testQuestionCount} questions)
                </button>
                <p class="da-grammar__start-hint">Your test begins only when you tap Start. You can check each answer instantly; a checked answer locks in.</p>
              </div>
            </section>

            <div id="test-runner-area"></div>
          </div>

          ${outlineSlice.length ? `
            <aside class="da-grammar__rail" aria-label="Lesson outline">
              <div class="ui-card da-grammar__outline">
                <div class="da-grammar__outline-head">
                  <h2 class="da-grammar__outline-title-lg">Lesson outline</h2>
                  ${outlineIndex >= 0 ? `<span class="da-grammar__outline-count">${outlineIndex + 1} / ${outlineList.length}</span>` : ''}
                </div>
                <ol class="da-grammar__outline-list">${outlineHtml}</ol>
              </div>
            </aside>
          ` : ''}
        </div>
      </div>
    `;

    $('#btn-back-grammar').onclick = returnToCatalogue;

    $('#btn-start-test-10q').onclick = async () => {
      const runnerArea = $('#test-runner-area');
      const startBtn = $('#btn-start-test-10q');
      Loader.button(startBtn, true, 'Loading questions…');
      const dots = Loader.show(runnerArea, 'dots', { label: 'Preparing your test…' });

      try {
        const testData = await Api.getGrammarTest(topic._id);
        dots.hide();
        render10QuestionTest(testData, runnerArea, mount, topics);
        startBtn.style.display = 'none';
      } catch (err) {
        dots.hide();
        apiError(err);
        Loader.button(startBtn, false);
      }
    };

    activeArea.querySelectorAll('[data-outline-topic]').forEach((btn) => {
      btn.onclick = () => openGrammarQuiz(btn.getAttribute('data-outline-topic'), mount, topics);
    });
    if (window.scrollTo) window.scrollTo({ top: 0, behavior: 'auto' });

  } catch (err) {
    apiError(err);
    if (pageRoot) pageRoot.classList.remove('is-in-lesson');
    if (grid) grid.style.display = 'grid';
    if (toolbar) toolbar.style.display = '';
  }
}

/* Shared renderer used by BOTH the student lesson page and admin draft preview. */
﻿window.renderGrammarLessonPage = function renderGrammarLessonPage(container, topic, opts = {}) {
  const isAdminPreview = Boolean(opts.isAdminPreview);
  const lesson = topic && topic.lesson;
  if (!container || !lesson) return;

  const allTopics = Array.isArray(opts.allTopics) ? opts.allTopics : [];
  const mount = opts.mount || container;
  const qBankCount = topic.questionCount || (topic.questions && topic.questions.length) || 50;
  const testQuestionCount = Math.min(10, qBankCount);
  const lp = topic.lessonProgress || {};
  const hasAttempted = Boolean(topic.hasAttempted || lp.attemptsCount > 0 || topic.isCompleted || topic.completed);
  const scoreLabel = hasAttempted
    ? `Best ${esc(String(topic.bestScore != null ? topic.bestScore : 0))}%`
    : 'Not attempted';
  const readingMins = lesson.readingMinutes || 5;
  const embedUrl = topic.videoUrl ? formatVideoEmbedUrl(topic.videoUrl) : '';

  const outcomes = Array.isArray(lesson.outcomes) ? lesson.outcomes : [];
  const structure = lesson.structure || null;
  const types = Array.isArray(lesson.types) ? lesson.types : [];
  const workedExamples = Array.isArray(lesson.workedExamples) ? lesson.workedExamples : [];
  const visuals = Array.isArray(lesson.visuals) ? lesson.visuals : [];
  const rules = Array.isArray(lesson.rules) ? lesson.rules : [];
  const examples = Array.isArray(lesson.examples) ? lesson.examples : [];
  const mistakes = Array.isArray(lesson.mistakes) ? lesson.mistakes : [];
  const compare = lesson.compare || null;
  const summary = Array.isArray(lesson.summary) ? lesson.summary : [];
  const faq = Array.isArray(lesson.faq) ? lesson.faq : [];
  const quickChecks = Array.isArray(lesson.quickChecks) ? lesson.quickChecks : [];

  const isV2 = Boolean(structure || types.length || workedExamples.length || compare || faq.length);
  const renderVis = (v) => (
    window.GrammarVisuals && typeof window.GrammarVisuals.render === 'function'
      ? window.GrammarVisuals.render(v)
      : ''
  );

  // Build ordered section list for TOC & progress tracking
  const sections = [
    { id: 'hook', label: 'Introduction' },
    outcomes.length ? { id: 'outcomes', label: 'What you will learn' } : null,
    { id: 'definition', label: 'Definition' },
    (structure || (!isV2 && visuals.length)) ? { id: isV2 ? 'structure' : 'visuals', label: isV2 ? 'Structure' : 'Visual diagram' } : null,
    types.length ? { id: 'types', label: 'Types' } : null,
    (!isV2 && rules.length) ? { id: 'rules', label: 'The rule' } : null,
    (workedExamples.length || (!isV2 && examples.length)) ? { id: workedExamples.length ? 'workedExamples' : 'examples', label: workedExamples.length ? 'Worked examples' : 'Examples' } : null,
    mistakes.length ? { id: 'mistakes', label: 'Common mistakes' } : null,
    compare ? { id: 'compare', label: 'Compare' } : null,
    (summary.length || lesson.memoryTrick) ? { id: 'summary', label: 'Summary & trick' } : null,
    faq.length ? { id: 'faq', label: 'FAQ' } : null,
    { id: 'test', label: 'Test' },
  ].filter(Boolean);

  const visitedSet = new Set(Array.isArray(lp.sectionsVisited) ? lp.sectionsVisited : []);
  const sectionIdxById = Object.fromEntries(sections.map((s, i) => [s.id, i]));
  const maxSectionIdx = lp.maxSectionReached && sectionIdxById[lp.maxSectionReached] !== undefined
    ? sectionIdxById[lp.maxSectionReached]
    : 0;
  const initialPct = visitedSet.size
    ? Math.min(100, Math.round((Math.max(visitedSet.size, maxSectionIdx + 1) / sections.length) * 100))
    : Math.round((1 / sections.length) * 100);

  // Quick checks placed inline after their target major part
  const qcStateMap = new Map((Array.isArray(lp.quickChecks) ? lp.quickChecks : []).map((q) => [q.index, q]));
  const renderSingleQuickCheck = (qc, qi) => {
    const prev = qcStateMap.get(qi);
    const feedbackNote = prev
      ? `<div class="gl-qc__feedback ${prev.everCorrect ? 'is-right' : 'is-try'}" role="status">${prev.everCorrect ? '✓ You got this one earlier — feel free to try again.' : 'Previous try: not yet. Give it another go.'}</div>`
      : `<div class="gl-qc__feedback-slot"></div>`;
    return `
      <div class="gl-qc" data-qc-index="${qi}">
        <span class="gl-qc__label">Quick check ${qi + 1} · ungraded · unlimited tries</span>
        <p class="gl-qc__prompt">${esc(qc.prompt)}</p>
        <div class="gl-qc__options">
          ${(qc.options || []).map((opt, oi) => `
            <button type="button" class="gl-qc__opt" data-qc-opt="${oi}">
              <span class="gl-qc__key" aria-hidden="true">${GRAMMAR_LETTERS[oi] || oi + 1}</span>
              <span>${esc(opt)}</span>
            </button>
          `).join('')}
        </div>
        ${feedbackNote}
      </div>`;
  };

  const qcBySection = {};
  const fallbackQcs = [];
  quickChecks.forEach((qc, qi) => {
    const slot = qc && qc.afterSection;
    if (isV2 && slot && sections.some((s) => s.id === slot)) {
      qcBySection[slot] = qcBySection[slot] || [];
      qcBySection[slot].push(renderSingleQuickCheck(qc, qi));
    } else {
      fallbackQcs.push(renderSingleQuickCheck(qc, qi));
    }
  });
  const qcsFor = (sid) => (qcBySection[sid] ? qcBySection[sid].join('') : '');

  const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1025;

  const prevTopic = topic.prevTopic || null;
  const nextTopic = topic.nextTopic || null;
  const isDraft = lesson.status !== 'published';

  const adminBarHtml = isAdminPreview ? `
    <div class="gl-admin-bar" role="region" aria-label="Admin lesson preview controls">
      <div class="gl-admin-bar__meta">
        <span>ADMIN PREVIEW</span>
        <span class="gl-pill ${isDraft ? 'gl-pill--status-draft' : 'gl-pill--status-published'}" id="gl-admin-status-pill">${isDraft ? 'Draft (hidden from students)' : 'Published'}</span>
        <span class="gl-pill">v${esc(String(lesson.version || 1))}</span>
      </div>
      <div class="gl-admin-bar__actions">
        <button type="button" class="ui-btn ui-btn--sm ${isDraft ? '' : 'ui-btn--secondary'}" id="gl-admin-toggle-publish">
          ${isDraft ? 'Publish lesson' : 'Unpublish (set draft)'}
        </button>
        <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="gl-admin-back-btn">Back to Admin Library</button>
      </div>
    </div>` : '';

  const resumeHtml = (!isAdminPreview && lp.maxSectionReached && sectionIdxById[lp.maxSectionReached] > 0 && lp.maxSectionReached !== 'test')
    ? `
      <div class="gl-resume-line">
        <span>Continue where you left off: <strong>${esc((sections.find((s) => s.id === lp.maxSectionReached) || {}).label || lp.maxSectionReached)}</strong></span>
        <button type="button" id="gl-resume-btn">Jump there</button>
      </div>`
    : '';

  const outlineListHtml = sections.map((s, i) => `
    <li><a href="#gl-sec-${s.id}" data-toc-link="${s.id}" class="${i === 0 ? 'is-active' : ''}">${esc(s.label)}</a></li>
  `).join('');

  const unitLabel = topic.unit ? topic.unit.replace(/^UNIT\s+\d+\s*[—-]\s*/i, '') : (topic.category || 'Grammar');
  const diffLabels = { 1: 'Easy', 2: 'Medium', 3: 'Harder' };

  // Build section HTML blocks in exact brief order
  const structureHtml = structure ? `
    <section class="gl-section" id="gl-sec-structure" data-gl-section="structure">
      <h2 class="gl-section__title">Structure</h2>
      <p class="gl-prose">${esc(structure.explanation)}</p>
      <code class="gl-pattern-bar">${esc(structure.pattern)}</code>
      ${structure.visual ? renderVis(structure.visual) : ''}
      ${visuals.map(renderVis).join('')}
      ${qcsFor('structure')}
    </section>` : (visuals.length ? `
    <section class="gl-section" id="gl-sec-visuals" data-gl-section="visuals">
      <h2 class="gl-section__title">Visual diagram</h2>
      ${visuals.map(renderVis).join('')}
    </section>` : '');

  const typesHtml = types.length ? `
    <section class="gl-section" id="gl-sec-types" data-gl-section="types">
      <h2 class="gl-section__title">Types</h2>
      ${types.map((t) => `
        <div class="gl-type-block">
          <div class="gl-type-block__head">
            <h3 class="gl-type-block__name">${esc(t.name)}</h3>
            ${t.pattern ? `<span class="gl-type-block__pattern">${esc(t.pattern)}</span>` : ''}
          </div>
          <p class="gl-prose">${esc(t.meaning)}</p>
          ${t.note ? `<p class="gl-type-block__note">${esc(t.note)}</p>` : ''}
          ${t.visual ? renderVis(t.visual) : ''}
          <ul class="gl-type-examples">
            ${(t.examples || []).map((ex) => `<li>${esc(ex)}</li>`).join('')}
          </ul>
        </div>`).join('')}
      ${qcsFor('types')}
    </section>` : '';

  const rulesLegacyHtml = (!isV2 && rules.length) ? `
    <section class="gl-section" id="gl-sec-rules" data-gl-section="rules">
      <h2 class="gl-section__title">The rule, broken into parts</h2>
      ${rules.map((r) => `
        <div class="gl-type-block">
          <h3 class="gl-subhead">${esc(r.title)}</h3>
          <p class="gl-prose">${esc(r.explanation)}</p>
          ${r.pattern ? `<code class="gl-pattern-bar">${esc(r.pattern)}</code>` : ''}
        </div>`).join('')}
    </section>` : '';

  const workedHtml = workedExamples.length ? `
    <section class="gl-section" id="gl-sec-workedExamples" data-gl-section="workedExamples">
      <h2 class="gl-section__title">Worked examples</h2>
      ${workedExamples.map((we) => `
        <div class="gl-worked-item">
          <div class="gl-worked-item__sentence">${esc(we.sentence)}</div>
          <p class="gl-worked-item__q">${esc(we.question || 'How do I find it?')}</p>
          <ol class="gl-worked-steps">
            ${(we.steps || []).map((st) => `<li>${esc(st)}</li>`).join('')}
          </ol>
          <div class="gl-worked-answer">&rarr; ${esc(we.answer)}</div>
        </div>`).join('')}
      ${qcsFor('workedExamples')}
    </section>` : (examples.length ? `
    <section class="gl-section" id="gl-sec-examples" data-gl-section="examples">
      <h2 class="gl-section__title">Examples (easy to harder)</h2>
      ${examples.map((ex) => `
        <div class="gl-worked-item">
          <div class="gl-worked-item__q">${esc(diffLabels[ex.difficulty] || 'Example')}</div>
          <div class="gl-worked-item__sentence">${esc(ex.sentence)}</div>
          <p class="gl-prose">${esc(ex.explanation)}</p>
        </div>`).join('')}
      ${fallbackQcs.join('')}
    </section>` : '');

  const mistakesHtml = mistakes.length ? `
    <section class="gl-section" id="gl-sec-mistakes" data-gl-section="mistakes">
      <h2 class="gl-section__title">Common mistakes</h2>
      <div class="gl-table-wrap">
        <table class="gl-table">
          <thead>
            <tr>
              <th scope="col">✗ Wrong</th>
              <th scope="col">✓ Right</th>
              <th scope="col">Why</th>
            </tr>
          </thead>
          <tbody>
            ${mistakes.map((m) => `
              <tr>
                <td class="gl-cell-wrong">${esc(m.wrong)}</td>
                <td class="gl-cell-right">${esc(m.right)}</td>
                <td>${esc(m.why)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>` : '';

  const compareHtml = compare ? `
    <section class="gl-section" id="gl-sec-compare" data-gl-section="compare">
      <h2 class="gl-section__title">${esc(compare.title)}</h2>
      ${compare.explanation ? `<p class="gl-prose">${esc(compare.explanation)}</p>` : ''}
      <div class="gl-table-wrap">
        <table class="gl-table">
          <thead>
            <tr>${(compare.columns || []).map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${(compare.rows || []).map((row) => `
              <tr>${(Array.isArray(row) ? row : []).map((cell, ci) => (ci === 0 ? `<th scope="row">${esc(cell)}</th>` : `<td>${esc(cell)}</td>`)).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
      ${qcsFor('compare')}
    </section>` : '';

  const summaryHtml = (summary.length || lesson.memoryTrick) ? `
    <section class="gl-section" id="gl-sec-summary" data-gl-section="summary">
      <h2 class="gl-section__title">Summary</h2>
      ${summary.length ? `<ul class="gl-summary">${summary.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      ${lesson.memoryTrick ? `<div class="gl-memory"><strong>Memory trick:</strong> ${esc(lesson.memoryTrick)}</div>` : ''}
    </section>` : '';

  const faqHtml = faq.length ? `
    <section class="gl-section" id="gl-sec-faq" data-gl-section="faq">
      <h2 class="gl-section__title">FAQ</h2>
      <div class="gl-faq-list">
        ${faq.map((item) => `
          <details class="gl-faq-item">
            <summary>${esc(item.question)}</summary>
            <p>${esc(item.answer)}</p>
          </details>`).join('')}
      </div>
    </section>` : '';

  container.innerHTML = `
    <div class="gl-page da-grammar" id="gl-page-root">
      ${adminBarHtml}

      <div class="gl-shell">
        <article class="gl-article" aria-label="Grammar lesson">
          <nav class="gl-breadcrumb" aria-label="Breadcrumb">
            <button type="button" id="gl-back-btn">${isAdminPreview ? 'Admin Library' : 'Grammar Castle'}</button>
            <span aria-hidden="true">/</span>
            <span>${esc(unitLabel)}</span>
            <span aria-hidden="true">/</span>
            <span>${esc(topic.title)}</span>
          </nav>

          <header class="gl-header">
            <h1 class="gl-header__title">${esc(topic.title)}</h1>
            <div class="gl-header__meta">
              <span class="gl-pill">${esc(topic.level || 'Beginner')}</span>
              <span class="gl-meta-item">${lucide('clock', 14)} ${esc(String(readingMins))} min read</span>
              ${!isAdminPreview ? `<span class="gl-meta-item">${scoreLabel}</span>` : ''}
              <button type="button" class="gl-skip-link" id="gl-skip-to-test-btn">Skip to test (${testQuestionCount} Qs)</button>
            </div>
            <div class="gl-header__progress">
              <div class="gl-header__progress-row">
                <span>Reading progress</span>
                <span id="gl-progress-pct">${initialPct}%</span>
              </div>
              <div class="ui-progress" role="progressbar" aria-label="Lesson reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${initialPct}" id="gl-progress-bar-wrap">
                <div class="ui-progress__fill" id="gl-progress-fill" style="--pct: ${initialPct}"></div>
              </div>
            </div>
            ${resumeHtml}
          </header>

          ${embedUrl ? `<div class="gl-video"><iframe src="${embedUrl}" title="${esc(topic.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>` : ''}

          <section class="gl-section" id="gl-sec-hook" data-gl-section="hook">
            <h2 class="gl-section__title">Introduction</h2>
            <p class="gl-prose">${esc(lesson.hook)}</p>
          </section>

          ${outcomes.length ? `
          <section class="gl-section" id="gl-sec-outcomes" data-gl-section="outcomes">
            <h2 class="gl-section__title">What you will learn</h2>
            <ul class="gl-outcomes">
              ${outcomes.map((o) => `<li>${lucide('check', 16)}<span>${esc(o)}</span></li>`).join('')}
            </ul>
          </section>` : ''}

          <section class="gl-section" id="gl-sec-definition" data-gl-section="definition">
            <h2 class="gl-section__title">Definition</h2>
            <div class="gl-def-box"><p>${esc(lesson.definition)}</p></div>
          </section>

          ${structureHtml}
          ${typesHtml}
          ${rulesLegacyHtml}
          ${workedHtml}
          ${mistakesHtml}
          ${compareHtml}
          ${summaryHtml}
          ${faqHtml}

          <section class="gl-section" id="gl-sec-test" data-gl-section="test">
            <h2 class="gl-section__title">Ready for the test?</h2>
            <div class="gl-cta">
              <p class="gl-prose">${isAdminPreview ? 'Preview mode shows the test section placement. Publish this lesson to release it to students.' : `Answer ${testQuestionCount} random questions from the ${qBankCount}-question pool. Score 50% or higher to unlock the next topic.`}</p>
              <button type="button" class="ui-btn ui-btn--block" id="btn-start-test-10q" ${isAdminPreview ? 'disabled' : ''}>
                ${lucide('target', 18)} ${isAdminPreview ? `Student test button (${testQuestionCount} questions)` : `Start ${testQuestionCount}-question test`}
              </button>
              <p class="gl-cta__hint">No timer, no lives. Checked answers give instant explanations and lock in.</p>
            </div>
            <div id="test-runner-area"></div>
          </section>

          <div class="gl-nav-foot">
            ${prevTopic ? `<button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-nav-topic="${prevTopic._id}" ${prevTopic.isLocked && !isAdminPreview ? 'disabled' : ''}>&larr; Previous: ${esc(prevTopic.title)}</button>` : '<span></span>'}
            ${nextTopic ? `<button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-nav-topic="${nextTopic._id}" ${nextTopic.isLocked && !isAdminPreview ? 'disabled' : ''}>Next: ${esc(nextTopic.title)} &rarr;</button>` : '<span></span>'}
          </div>
        </article>

        <aside class="gl-outline-rail" aria-label="On this page">
          <div class="gl-rail-panel">
            <details class="gl-rail-details" ${isDesktop ? 'open' : ''}>
              <summary>On this page <span aria-hidden="true">${lucide('chevron-right', 14)}</span></summary>
              <ol class="gl-toc">${outlineListHtml}</ol>
            </details>
          </div>
        </aside>
      </div>
    </div>
  `;

  // Wire back buttons
  const backBtn = container.querySelector('#gl-back-btn');
  if (backBtn && typeof opts.onBack === 'function') backBtn.onclick = opts.onBack;
  const adminBackBtn = container.querySelector('#gl-admin-back-btn');
  if (adminBackBtn && typeof opts.onBack === 'function') adminBackBtn.onclick = opts.onBack;

  // Admin publish/unpublish toggle
  const pubBtn = container.querySelector('#gl-admin-toggle-publish');
  if (pubBtn && isAdminPreview) {
    pubBtn.onclick = async () => {
      const currentlyDraft = pubBtn.textContent.trim().toLowerCase().startsWith('publish');
      pubBtn.disabled = true;
      try {
        if (currentlyDraft) {
          await Api.adminPublishGrammarLesson(topic._id);
          lesson.status = 'published';
          toast('Lesson published — now visible to students!', 'sprout');
        } else {
          await Api.adminUnpublishGrammarLesson(topic._id);
          lesson.status = 'draft';
          toast('Lesson set back to draft (hidden from students).', 'amber');
        }
        window.renderGrammarLessonPage(container, { ...topic, lesson: { ...lesson } }, opts);
      } catch (err) {
        apiError(err);
        pubBtn.disabled = false;
      }
    };
  }

  // Reading progress bar & telemetry
  const updateProgressUI = (pct) => {
    const pctEl = container.querySelector('#gl-progress-pct');
    const fillEl = container.querySelector('#gl-progress-fill');
    const wrapEl = container.querySelector('#gl-progress-bar-wrap');
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (fillEl) fillEl.style.setProperty('--pct', pct);
    if (wrapEl) wrapEl.setAttribute('aria-valuenow', String(pct));
  };

  let highestSeenIdx = maxSectionIdx;
  const sentSections = new Set(visitedSet);
  const recordSection = (sectionId) => {
    const idx = sectionIdxById[sectionId];
    if (idx === undefined) return;
    if (idx > highestSeenIdx) highestSeenIdx = idx;
    const pct = Math.min(100, Math.round(((highestSeenIdx + 1) / sections.length) * 100));
    updateProgressUI(pct);
    if (!isAdminPreview && !sentSections.has(sectionId)) {
      sentSections.add(sectionId);
      Api.saveGrammarLessonProgress(topic._id, { section: sectionId }).catch(() => {});
    }
  };

  const setActiveToc = (sectionId) => {
    container.querySelectorAll('[data-toc-link]').forEach((a) => {
      a.classList.toggle('is-active', a.getAttribute('data-toc-link') === sectionId);
    });
  };

  container.querySelectorAll('[data-toc-link]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const sid = a.getAttribute('data-toc-link');
      const target = container.querySelector(`#gl-sec-${sid}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveToc(sid);
        recordSection(sid);
      }
      if (window.innerWidth < 1025) {
        const det = container.querySelector('.gl-outline-rail .gl-rail-details');
        if (det) det.removeAttribute('open');
      }
    });
  });

  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const sid = entry.target.getAttribute('data-gl-section');
          if (sid) {
            setActiveToc(sid);
            recordSection(sid);
          }
        }
      }
    }, { rootMargin: '-20% 0px -60% 0px', threshold: 0.05 });
    container.querySelectorAll('[data-gl-section]').forEach((sec) => io.observe(sec));
  }

  const resumeBtn = container.querySelector('#gl-resume-btn');
  if (resumeBtn && lp.maxSectionReached) {
    resumeBtn.onclick = () => {
      const target = container.querySelector(`#gl-sec-${lp.maxSectionReached}`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  // Inline quick checks (ungraded, instant reason, unlimited retries)
  container.querySelectorAll('[data-qc-index]').forEach((box) => {
    const qi = Number(box.getAttribute('data-qc-index'));
    const qc = quickChecks[qi];
    if (!qc) return;
    box.querySelectorAll('[data-qc-opt]').forEach((btn) => {
      btn.onclick = async () => {
        const oi = Number(btn.getAttribute('data-qc-opt'));
        box.querySelectorAll('.gl-qc__opt').forEach((b) => b.classList.remove('is-right', 'is-try'));

        let isCorrect = oi === qc.answer;
        let why = qc.why || '';
        const secEl = box.closest('[data-gl-section]');
        const secId = secEl ? secEl.getAttribute('data-gl-section') : 'examples';

        if (!isAdminPreview) {
          try {
            const resp = await Api.saveGrammarLessonProgress(topic._id, {
              section: secId,
              quickCheck: { index: qi, selectedOption: oi },
            });
            if (resp && resp.quickCheckResult) {
              isCorrect = Boolean(resp.quickCheckResult.isCorrect);
              why = resp.quickCheckResult.why || why;
            }
          } catch (_) {}
        }

        btn.classList.add(isCorrect ? 'is-right' : 'is-try');
        let fb = box.querySelector('.gl-qc__feedback');
        if (!fb) {
          fb = document.createElement('div');
          fb.className = 'gl-qc__feedback';
          fb.setAttribute('role', 'status');
          const slot = box.querySelector('.gl-qc__feedback-slot');
          if (slot) slot.replaceWith(fb);
          else box.appendChild(fb);
        }
        fb.className = `gl-qc__feedback ${isCorrect ? 'is-right' : 'is-try'}`;
        fb.textContent = isCorrect
          ? `✓ Spot on! ${why}`
          : `Not yet — try again. Hint: ${why}`;
      };
    });
  });

  const skipBtn = container.querySelector('#gl-skip-to-test-btn');
  if (skipBtn) {
    skipBtn.onclick = () => {
      if (!isAdminPreview) {
        Api.saveGrammarLessonProgress(topic._id, { skippedToTest: true, section: 'test' }).catch(() => {});
      }
      const target = container.querySelector('#gl-sec-test');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  const startBtn = container.querySelector('#btn-start-test-10q');
  if (startBtn && !isAdminPreview) {
    startBtn.onclick = async () => {
      const runnerArea = container.querySelector('#test-runner-area');
      Loader.button(startBtn, true, 'Loading questions…');
      const dots = Loader.show(runnerArea, 'dots', { label: 'Preparing your test…' });
      try {
        const testData = await Api.getGrammarTest(topic._id);
        dots.hide();
        render10QuestionTest(testData, runnerArea, mount, allTopics);
        startBtn.style.display = 'none';
      } catch (err) {
        dots.hide();
        apiError(err);
        Loader.button(startBtn, false);
      }
    };
  }

  container.querySelectorAll('[data-nav-topic]').forEach((btn) => {
    btn.onclick = () => {
      const targetId = btn.getAttribute('data-nav-topic');
      if (targetId && typeof opts.onNavigateTopic === 'function') {
        opts.onNavigateTopic(targetId);
      }
    };
  });
};


function render10QuestionTest(testData, runnerArea, mount, topics) {
  const { topicId, title, questions } = testData;
  let selectedAnswers = new Array(questions.length).fill(-1);

  runnerArea.innerHTML = `
    <div class="grammar-test da-grammar-question">
      <div class="ui-card grammar-test__head">
        <div class="grammar-test__title">${lucide('clipboard-check', 18)} Topic test</div>
        <span class="grammar-chip">${questions.length} questions</span>
        <div id="grammar-live-progress"></div>
      </div>

      <form id="grammar-form-10q" class="grammar-questions" novalidate>
        ${questions.map((q, qIdx) => {
          return `
            <section class="ui-card grammar-q-card" id="grammar-q-card-${qIdx}" data-question-id="${q._id}" tabindex="-1" aria-labelledby="grammar-q-title-${qIdx}">
              <div class="grammar-q-card__head">
                <span class="grammar-chip">Question ${qIdx + 1} of ${questions.length}</span>
                <h3 class="grammar-q-card__title" id="grammar-q-title-${qIdx}">${esc(q.question)}</h3>
              </div>
              <div class="grammar-options" role="radiogroup" aria-labelledby="grammar-q-title-${qIdx}">
                ${q.options.map((opt, optIdx) => `
                  <label class="ui-choice grammar-option" id="opt-label-${qIdx}-${optIdx}">
                    <span class="ui-choice__key" aria-hidden="true">${GRAMMAR_LETTERS[optIdx] || optIdx + 1}</span>
                    <input class="grammar-option__input" type="radio" name="q_${qIdx}" value="${optIdx}">
                    <span class="ui-choice__label">${esc(opt)}</span>
                  </label>
                `).join('')}
              </div>
              <div class="grammar-check-row">
                <button type="button" class="ui-btn ui-btn--sm" data-check-q="${qIdx}" disabled>Check answer</button>
                <div class="grammar-check-feedback" id="check-feedback-${qIdx}" aria-live="polite"></div>
              </div>
            </section>
          `;
        }).join('')}

        <button class="ui-btn ui-btn--block" type="submit" id="submit-grammar-10q-btn">
          Submit test ${lucide('arrow-right', 16)}
        </button>
      </form>

      <div id="grammar-results-10q"></div>
    </div>
  `;

  const renderLiveProgress = () => {
    const host = runnerArea.querySelector('#grammar-live-progress');
    if (!host) return;
    const answered = selectedAnswers.filter((a) => a !== -1).length;
    host.innerHTML = PracticeUI.progress({
      current: answered,
      total: questions.length,
      label: `${answered} of ${questions.length} answered`,
    });
  };
  renderLiveProgress();

  /* Keyboard: 1-4 choose an option, Enter checks, continues or submits. */
  let activeQIndex = 0;
  runnerArea.querySelectorAll('.grammar-q-card').forEach((card, idx) => {
    card.addEventListener('focusin', () => { activeQIndex = idx; });
  });
  const testWrap = runnerArea.querySelector('.grammar-test');
  if (testWrap) {
    testWrap.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target.matches('textarea, input[type="text"], input[type="search"], select')) return;
      if (['1', '2', '3', '4'].includes(e.key)) {
        const card = runnerArea.querySelector(`#grammar-q-card-${activeQIndex}`);
        const inputs = card ? [...card.querySelectorAll('input[type="radio"]')] : [];
        const input = inputs[Number(e.key) - 1];
        if (input && !input.disabled) {
          input.checked = true;
          input.dispatchEvent(new Event('change', { bubbles: true }));
          e.preventDefault();
        }
        return;
      }
      if (e.key !== 'Enter') return;
      const check = runnerArea.querySelector(`[data-check-q="${activeQIndex}"]`);
      if (check && !check.disabled) {
        check.click();
        e.preventDefault();
        return;
      }
      if (selectedAnswers.every((a) => a !== -1)) {
        const submit = runnerArea.querySelector('#submit-grammar-10q-btn');
        if (submit) {
          submit.click();
          e.preventDefault();
        }
      } else {
        const next = selectedAnswers.findIndex((a) => a === -1);
        const card = next !== -1 ? runnerArea.querySelector(`#grammar-q-card-${next}`) : null;
        if (card) card.focus();
        e.preventDefault();
      }
    });
  }
  const firstCard = runnerArea.querySelector('#grammar-q-card-0');
  if (firstCard) firstCard.focus({ preventScroll: true });

  // Handle choice highlighting
  questions.forEach((q, qIdx) => {
    const inputs = runnerArea.querySelectorAll(`input[name="q_${qIdx}"]`);
    inputs.forEach(inp => {
      inp.onchange = () => {
        selectedAnswers[qIdx] = parseInt(inp.value, 10);
        inputs.forEach((otherInp, oIdx) => {
          const lbl = $(`#opt-label-${qIdx}-${oIdx}`);
          if (lbl) {
            lbl.classList.toggle('selected', otherInp.checked);
          }
        });
        const card = runnerArea.querySelector(`#grammar-q-card-${qIdx}`);
        if (card) card.classList.add('is-answered');
        const checkBtn = runnerArea.querySelector(`[data-check-q="${qIdx}"]`);
        // Inputs are disabled after a check, so any change means it is not locked yet.
        if (checkBtn && checkBtn.textContent.trim() !== 'Checked') checkBtn.disabled = false;
        renderLiveProgress();
      };
    });
  });

  // Instant feedback per question: the first checked answer is locked server-side.
  runnerArea.querySelectorAll('[data-check-q]').forEach((btn) => {
    btn.onclick = async () => {
      const qIdx = Number(btn.getAttribute('data-check-q'));
      const card = runnerArea.querySelector(`#grammar-q-card-${qIdx}`);
      const questionId = card?.getAttribute('data-question-id');
      const selectedOption = selectedAnswers[qIdx];
      if (!questionId || selectedOption === -1) return;
      if (!testData.attemptId) {
        toast('This test was opened without a server attempt - reload the test.', 'amber');
        return;
      }
      Loader.button(btn, true, 'Checking…');
      try {
        const res = await Api.checkGrammarAnswer(topicId, { attemptId: testData.attemptId, questionId, selectedOption });
        selectedAnswers[qIdx] = res.selectedOption;
        if (card) {
          card.classList.toggle('is-checked-correct', !!res.isCorrect);
          card.classList.toggle('is-checked-incorrect', !res.isCorrect);
        }
        const correctLbl = runnerArea.querySelector(`#opt-label-${qIdx}-${res.correctOption}`);
        if (correctLbl) correctLbl.classList.add('correct-spark');
        if (!res.isCorrect) {
          const wrongLbl = runnerArea.querySelector(`#opt-label-${qIdx}-${res.selectedOption}`);
          if (wrongLbl) wrongLbl.classList.add('wrong-shake');
        }
        const fb = runnerArea.querySelector(`#check-feedback-${qIdx}`);
        if (fb) {
          fb.innerHTML = `
            <div class="ui-feedback ${res.isCorrect ? 'ui-feedback--ok' : 'ui-feedback--bad'} ui-feedback--enter">
              <strong>${res.isCorrect ? 'Correct' : `Not yet - the answer is ${String.fromCharCode(65 + res.correctOption)}`}</strong>
              <span>${esc(res.explanation || '')}</span>
            </div>`;
        }
        card.querySelectorAll(`input[name="q_${qIdx}"]`).forEach((inp) => { inp.disabled = true; });
        card.querySelectorAll('.grammar-option').forEach((lbl) => lbl.classList.add('is-locked'));
        Loader.button(btn, false);
        btn.disabled = true;
        btn.textContent = 'Checked';
      } catch (err) {
        Loader.button(btn, false);
        toast(err.message || 'Could not check the answer', 'coral');
      }
    };
  });

  $('#grammar-form-10q').onsubmit = async (e) => {
    e.preventDefault();
    const unanswered = selectedAnswers.findIndex(a => a === -1);
    if (unanswered !== -1) {
      toast(`Please answer question ${unanswered + 1} before submitting!`, 'amber');
      return;
    }

    const submitBtn = $('#submit-grammar-10q-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Evaluating test…';

    try {
      const questionIds = questions.map(q => q._id);
      const res = await Api.submitGrammar(topicId, selectedAnswers, questionIds, testData.attemptId);

      // Feedback animation: golden spark for correct answers, gentle shake for wrong
      if (Array.isArray(res.evaluatedAnswers)) {
        res.evaluatedAnswers.forEach((ans, qIdx) => {
          const correctLbl = runnerArea.querySelector(`#opt-label-${qIdx}-${ans.correctAnswer}`);
          if (correctLbl) {
            correctLbl.classList.add('correct-spark');
          }
          const chosenOpt = ans.selectedOption !== undefined ? ans.selectedOption : ans.selectedAnswer;
          if (!ans.isCorrect && chosenOpt !== undefined && chosenOpt !== -1) {
            const wrongLbl = runnerArea.querySelector(`#opt-label-${qIdx}-${chosenOpt}`);
            if (wrongLbl) {
              wrongLbl.classList.add('wrong-shake');
            }
          }
        });
      }

      if (res.xpEarned > 0) {
        toast(`+${res.xpEarned} XP Earned! Excellent job!`, 'sprout');
        addStudentXP(res.xpEarned);
      }

      if (res.passed && window.DragonMascot && window.DragonMascot.celebrate) {
        DragonMascot.celebrate({
          title: 'Topic passed!',
          xp: res.xpEarned || 25,
          message: `Score: ${res.score}%. Nice work — the next topic is unlocked.`,
        });
      }

      // Update in-memory topic list state immediately
      const completedT = topics.find(t => String(t._id) === String(topicId));
      if (completedT) {
        completedT.bestScore = Math.max(completedT.bestScore || 0, res.score);
        if (res.passed) {
          completedT.isCompleted = true;
          completedT.completed = true;
          completedT.isLocked = false;
        }
      }
      const completedIdx = topics.findIndex(t => String(t._id) === String(topicId));
      const fallbackNext = completedIdx !== -1 && completedIdx + 1 < topics.length ? topics[completedIdx + 1] : null;
      const nextTopicInfo = res.nextTopic || fallbackNext;

      if (res.passed && fallbackNext) {
        fallbackNext.isLocked = false;
      }

      // Update Header counter and progress bar immediately
      if (res.progress) {
        const countEl = $('#grammar-header-count');
        const pctEl = $('#grammar-header-pct');
        const barEl = $('#grammar-header-bar');
        const completedCount = res.progress.completedCount;
        const totalCount = res.progress.totalTopics;
        const pct = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;
        if (countEl) countEl.textContent = `${completedCount} / ${totalCount} topics completed`;
        if (pctEl) pctEl.textContent = `${pct}% Complete`;
        if (barEl) barEl.style.width = `${pct}%`;
      }

      const resultsDiv = $('#grammar-results-10q');
      const passed = !!res.passed;
      const passMark = res.passPercent || 50;
      const minCorrectNeeded = Math.ceil((passMark / 100) * res.totalQuestions);

      const missedAnswers = (res.evaluatedAnswers || []).filter((a) => !a.isCorrect);

      resultsDiv.innerHTML = `
        <div class="grammar-result">
          <div class="ui-card grammar-result__hero ${passed ? 'is-passed' : 'is-failed'}">
            <div class="grammar-result__label">
              ${passed ? `${lucide('check', 16)} Passed — next topic unlocked` : `Not yet`}
            </div>
            <div class="grammar-result__score">${res.score}%</div>
            <div class="grammar-result__meta">${res.correctCount} of ${res.totalQuestions} questions correct &middot; pass mark ${passMark}%</div>
            <p class="grammar-result__message">${passed ? esc(res.message || '') : `You need ${minCorrectNeeded} of ${res.totalQuestions} correct to unlock the next topic. Review the missed questions below or revisit the lesson, then try again.`}</p>
            ${res.xpEarned > 0 ? `<span class="grammar-chip">${lucide('zap', 14)} +${res.xpEarned} XP</span>` : ''}
          </div>

          <div class="grammar-result__actions">
            ${passed && nextTopicInfo ? `<button class="ui-btn" id="btn-next-grammar-10q">Next: ${esc(nextTopicInfo.title || 'Next topic')} ${lucide('arrow-right', 16)}</button>` : ''}
            ${!passed ? `<button class="ui-btn" id="btn-review-lesson-10q">Review the lesson</button>` : ''}
            <button class="ui-btn ${!passed || (passed && nextTopicInfo) ? 'ui-btn--secondary' : ''}" id="btn-retry-grammar-10q">Try again ${lucide('refresh', 14)}</button>
            <button class="ui-btn ui-btn--ghost" id="btn-finish-grammar-10q">Back to topics</button>
          </div>

          <section aria-labelledby="grammar-review-title">
            <h2 class="grammar-section-title" id="grammar-review-title">${!passed && missedAnswers.length ? `Missed questions (${missedAnswers.length})` : 'Answer review'}</h2>
            <div class="grammar-review-list">
              ${res.evaluatedAnswers.map((ans, idx) => {
                const q = questions[idx];
                const isCorrect = ans.isCorrect;
                if (!passed && isCorrect) return '';
                return `
                  <div class="ui-card grammar-review ${isCorrect ? 'is-correct' : 'is-wrong'}">
                    <div class="grammar-review__head">
                      <span class="grammar-review__state">${isCorrect ? `${lucide('check', 14)} Correct` : `Not yet`}</span>
                      <span class="grammar-chip">Q${idx + 1}</span>
                    </div>
                    <div class="grammar-review__q">${esc(ans.questionText || q.question)}</div>
                    <div class="grammar-review__row">Your answer: <b>${GRAMMAR_LETTERS[ans.selectedOption]} - ${esc(q.options[ans.selectedOption])}</b></div>
                    ${!isCorrect ? `<div class="grammar-review__row">Correct answer: <b>${GRAMMAR_LETTERS[ans.correctAnswer]} - ${esc(q.options[ans.correctAnswer])}</b></div>` : ''}
                    <div class="grammar-review__why">${lucide('sparkles', 14)} ${esc(ans.explanation)}</div>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        </div>
      `;

      resultsDiv.scrollIntoView({ behavior: 'smooth' });

      const reviewLessonBtn = $('#btn-review-lesson-10q');
      if (reviewLessonBtn) {
        reviewLessonBtn.onclick = () => {
          const topTarget = document.querySelector('#gl-sec-definition') || document.querySelector('#gl-page-root') || document.querySelector('.grammar-lesson');
          if (topTarget) topTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
          else if (window.scrollTo) window.scrollTo({ top: 0, behavior: 'smooth' });
        };
      }

      const nextBtn = $('#btn-next-grammar-10q');
      if (nextBtn && nextTopicInfo) {
        nextBtn.onclick = () => {
          openGrammarQuiz(nextTopicInfo._id, mount, topics);
        };
      }

      $('#btn-retry-grammar-10q').onclick = async () => {
        const retryBtn = $('#btn-retry-grammar-10q');
        retryBtn.disabled = true;
        retryBtn.textContent = 'Drawing 10 New Questions…';
        try {
          const freshTestData = await Api.getGrammarTest(topicId);
          render10QuestionTest(freshTestData, runnerArea, mount, topics);
          runnerArea.scrollIntoView({ behavior: 'smooth' });
        } catch (err) {
          apiError(err);
          retryBtn.disabled = false;
          retryBtn.innerHTML = `Try again ${lucide('refresh', 14)}`;
        }
      };
      
      // Bottom Back button ALWAYS re-fetches fresh topics and progress
      $('#btn-finish-grammar-10q').onclick = async () => {
        const [freshTopics, freshProg] = await Promise.all([
          Api.grammarTopics().catch(() => []),
          Api.grammarProgress().catch(() => null),
        ]);
        renderGrammarView(mount, freshTopics, freshProg);
      };

    } catch (err) {
      apiError(err);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit test';
      const expired = err && (err.status === 409 || err.status === 410 || /expired|already submitted/i.test(err.message || ''));
      if (expired) {
        const resultsDiv = $('#grammar-results-10q');
        resultsDiv.innerHTML = PracticeUI.error({
          title: err.status === 409 ? 'This attempt was already submitted' : 'This attempt has expired',
          body: 'Your answers were not submitted. Start a new attempt to keep practicing.',
          retry: '<button type="button" class="ui-btn ui-btn--sm" id="grammar-new-attempt">Start a new attempt</button>',
        });
        $('#grammar-new-attempt').onclick = async () => {
          const newBtn = $('#grammar-new-attempt');
          newBtn.disabled = true;
          try {
            const freshTestData = await Api.getGrammarTest(topicId);
            render10QuestionTest(freshTestData, runnerArea, mount, topics);
          } catch (e) {
            apiError(e);
            newBtn.disabled = false;
          }
        };
      }
    }
  };
}

/* ---------------------------- EVERYDAY CONVERSATIONS ---------------------------- */

VIEW_RENDERERS['situational'] = async (mount) => {
  mount.innerHTML = '<div id="situational-root"></div>';
  const root = $('#situational-root');
  const loader = Loader.show(root, 'dots', { label: 'Loading situations…' });
  try {
    const scenarios = await Api.situationalScenarios();
    loader.hide();
    renderSituationalView(mount, scenarios);
  } catch (err) {
    loader.hide();
    root.innerHTML = PracticeUI.error({
      title: 'Could not load situations',
      body: err.message || 'The server did not respond.',
      retry: '<button type="button" class="ui-btn ui-btn--sm" id="retry-situational">Retry</button>',
    });
    $('#retry-situational')?.addEventListener('click', () => VIEW_RENDERERS['situational'](mount));
  }
};

function renderSituationalView(mount, scenarios) {
  mount.innerHTML = `
    ${PracticeUI.head({
      title: 'Everyday conversations',
      fantasy: 'Conversation Village',
      subtitle: 'Practice the English you need on campus, at work and in daily life.',
      iconName: 'message-circle',
      backView: 'speak',
    })}
    <div class="region-modules" id="situational-grid">
      ${scenarios.length
        ? scenarios.map((s) => `
          <button type="button" class="region-module" data-start-situational="${s._id}">
            <span class="region-module__icon" aria-hidden="true">${lucide('message-circle', 18)}</span>
            <span class="region-module__body">
              <span class="region-module__name">${esc(s.title)}</span>
              <span class="region-module__plain">${esc(s.category)} · ${esc(s.level || 'Beginner')} · ${(s.phrases && s.phrases.length) || 0} phrases · ${(s.interactivePrompts && s.interactivePrompts.length) || 0} prompts</span>
              <span class="region-module__plain">${esc(s.situationContext)}</span>
            </span>
            <span class="region-module__state">
              ${s.completed ? `<span class="pill sprout">${Math.round(s.bestScore || 0)}% best</span>` : `<span class="pill">New</span>`}
            </span>
          </button>`).join('')
        : PracticeUI.empty({ title: 'No situations yet', body: 'Check back once your teacher adds conversation scenarios.' })
      }
    </div>
    <div id="situational-active-area"></div>
  `;
  PracticeUI.bindBack(mount);

  mount.querySelectorAll('[data-start-situational]').forEach((btn) => {
    btn.onclick = () => openSituationalScenario(btn.getAttribute('data-start-situational'), mount, scenarios);
  });
}

async function openSituationalScenario(scenarioId, mount, scenarios) {
  const activeArea = $('#situational-active-area');
  const grid = $('#situational-grid');
  if (!activeArea) return;
  if (grid) grid.hidden = true;

  const state = {
    scenario: null,
    view: 'loading', // loading | learn | question | result | error
    error: null,
    qIndex: 0,
    selected: -1,
    answers: [],
    result: null,
    sending: false,
    abort: null,
    mic: { state: 'idle', transcript: '', targetIdx: 0 },
    attempts: 0,
  };

  // Leaving the screen aborts the pending submit and releases the mic.
  window.SituationalCleanup = () => {
    if (state.abort) {
      try { state.abort.abort(); } catch (_) {}
      state.abort = null;
    }
    if (window.MicUI) window.MicUI.stopAll();
  };

  const render = () => {
    if (!document.contains(activeArea)) return;
    if (state.view === 'loading') {
      activeArea.innerHTML = '<div id="situational-loading"></div>';
      Loader.show($('#situational-loading'), 'dots', { label: 'Opening the situation…' });
      return;
    }
    if (state.view === 'error') {
      activeArea.innerHTML = PracticeUI.error({
        title: 'Could not open this situation',
        body: state.error?.message || 'Unknown error.',
        retry: '<button type="button" class="ui-btn ui-btn--sm" id="retry-open-situational">Retry</button>',
      });
      $('#retry-open-situational')?.addEventListener('click', () => openSituationalScenario(scenarioId, mount, scenarios));
      return;
    }
    if (state.view === 'learn') return renderLearn();
    if (state.view === 'question') return renderQuestion();
    if (state.view === 'result') return renderResult();
  };

  const backToGrid = () => {
    if (grid) grid.hidden = false;
    activeArea.innerHTML = '';
    window.SituationalCleanup = null;
  };

  /* ------------------------------ learn ------------------------------ */
  const renderLearn = () => {
    const sc = state.scenario;
    const target = sc.phrases[state.mic.targetIdx] || sc.phrases[0];
    activeArea.innerHTML = `
      <div class="situ-wrap">
        <button type="button" class="practice-back" id="btn-back-situational">${lucide('chevron-right', 16)}<span>All situations</span></button>

        <div class="situ-card">
          <div class="situ-card__meta">
            <span class="pill">${esc(sc.category)}</span>
            <span class="pill">${esc(sc.level || 'Beginner')}</span>
          </div>
          <h2 class="situ-card__title">${esc(sc.title)}</h2>
          <p class="situ-card__context">${esc(sc.situationContext)}</p>
        </div>

        <section class="situ-section" aria-labelledby="situ-phrases-title">
          <h3 class="situ-section__title" id="situ-phrases-title">${lucide('message-circle', 18)} Key phrases</h3>
          <div class="situ-phrases">
            ${sc.phrases.map((p, pIdx) => `
              <div class="situ-phrase ${pIdx === state.mic.targetIdx ? 'is-target' : ''}" data-phrase="${pIdx}">
                <div class="situ-phrase__head">
                  <span class="pill">${esc(p.speaker)}</span>
                  <button type="button" class="strip-icon-btn" data-listen-phrase="${pIdx}" aria-label="Listen to phrase">${lucide('volume-2', 16)}</button>
                </div>
                <div class="situ-phrase__text">“${esc(p.englishText)}”</div>
                <div class="situ-phrase__explain">${esc(p.explanation)}</div>
                ${p.keyTips ? `<div class="situ-phrase__tip">${lucide('sparkles', 13)} ${esc(p.keyTips)}</div>` : ''}
              </div>`).join('')}
          </div>
        </section>

        <section class="situ-section" aria-labelledby="situ-speak-title">
          <h3 class="situ-section__title" id="situ-speak-title">${lucide('mic', 18)} Say it aloud</h3>
          <p class="situ-hint">Practice: “${esc(target.englishText)}”</p>
          <div class="sim-voice-row">
            <div class="sim-ignis" id="situ-ignis" aria-hidden="true"></div>
            <div class="sim-mic-mount" id="situ-mic-mount"></div>
          </div>
          <div class="practice-live" id="situ-transcript" aria-live="polite">${esc(state.mic.transcript)}</div>
        </section>

        <div class="grove-actions">
          <button type="button" class="ui-btn" id="btn-start-roleplay">Start roleplay ${lucide('arrow-right', 16)}</button>
        </div>
      </div>`;
    bindLearn();
    renderMic();
  };

  const bindLearn = () => {
    $('#btn-back-situational')?.addEventListener('click', backToGrid);
    activeArea.querySelectorAll('[data-listen-phrase]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = state.scenario.phrases[Number(btn.getAttribute('data-listen-phrase'))];
        if (p && typeof SpeechOutput !== 'undefined') SpeechOutput.speak(p.englishText);
      });
    });
    activeArea.querySelectorAll('[data-phrase]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        state.mic.targetIdx = Number(card.getAttribute('data-phrase'));
        renderLearn();
      });
    });
    $('#btn-start-roleplay')?.addEventListener('click', () => {
      state.view = 'question';
      state.qIndex = 0;
      state.selected = -1;
      state.answers = new Array(state.scenario.interactivePrompts.length).fill(-1);
      render();
    });
    if (window.MicUI) window.MicUI.stopAll();
  };

  const renderMic = () => {
    TurnUI.mountMic($('#situ-mic-mount'), {
      state: state.mic.state,
      ignisHost: $('#situ-ignis'),
      idleLabel: 'Tap and say the phrase',
      resultLabel: 'Captured · tap to retry',
      onAction: (action) => {
        if (action === 'stop') stopMic();
        else startMic();
      },
    });
  };

  const startMic = async () => {
    if (!MicUI.supported()) {
      state.mic.state = 'unsupported';
      renderMic();
      return;
    }
    state.mic.transcript = '';
    state.mic.state = 'recording';
    renderMic();

    const wave = await MicUI.startWaveform($('#situ-mic-mount'));
    if (!wave.ok && wave.reason === 'denied') {
      state.mic.state = 'denied';
      renderMic();
      return;
    }

    SpeechInput.start({
      continuous: false,
      maxRestarts: 2,
      onResult: ({ final, interim }) => {
        const t = `${final || ''} ${interim || ''}`.trim();
        const el = $('#situ-transcript');
        if (el) el.textContent = t;
      },
      onEnd: (finalText) => {
        MicUI.stopWaveform();
        state.mic.transcript = String(finalText || '').trim();
        state.mic.state = state.mic.transcript ? 'result' : 'retry';
        renderMic();
        const el = $('#situ-transcript');
        if (el) el.textContent = state.mic.transcript || 'No speech captured.';
      },
      onError: (err) => {
        MicUI.stopWaveform();
        state.mic.state = MicUI.classifyError(err);
        renderMic();
      },
    });
  };

  const stopMic = () => {
    state.mic.state = 'processing';
    renderMic();
    MicUI.stopWaveform();
    if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) SpeechInput.stop();
  };

  /* ---------------------------- question ----------------------------- */
  const renderQuestion = () => {
    const sc = state.scenario;
    const prompt = sc.interactivePrompts[state.qIndex];
    const total = sc.interactivePrompts.length;
    activeArea.innerHTML = `
      <div class="situ-wrap">
        ${PracticeUI.progress({ current: state.qIndex, total, label: `Roleplay ${state.qIndex + 1} of ${total}` })}
        <div class="situ-question">
          <div class="situ-question__kicker">${lucide('message-circle', 16)} ${esc(sc.title)}</div>
          <div class="situ-question__prompt">${esc(prompt.prompt)}</div>
          <div class="grove-options">
            ${prompt.options.map((opt, idx) => `
              <button type="button" class="grove-option" data-answer="${idx}" aria-pressed="${state.selected === idx}">
                <span class="grove-option__key">${String.fromCharCode(65 + idx)}</span>
                <span>${esc(opt)}</span>
              </button>`).join('')}
          </div>
        </div>

        ${state.sending ? TurnUI.thinking('Checking your answers…') : ''}
        ${state.error ? TurnUI.retry({ title: 'Could not submit the roleplay', message: state.error.message, retryId: 'situ-retry-submit', retryLabel: 'Retry submit' }) : ''}

        <div class="grove-actions">
          <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="situ-prev" ${state.qIndex === 0 ? 'disabled' : ''}>Back</button>
          ${state.qIndex < total - 1
            ? `<button type="button" class="ui-btn" id="situ-next" ${state.selected === -1 ? 'disabled' : ''}>Next ${lucide('arrow-right', 16)}</button>`
            : `<button type="button" class="ui-btn" id="situ-submit" ${state.selected === -1 || state.sending ? 'disabled' : ''}>${state.sending ? 'Submitting…' : `Submit roleplay ${lucide('arrow-right', 16)}`}</button>`}
        </div>
      </div>`;

    activeArea.querySelectorAll('[data-answer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selected = Number(btn.getAttribute('data-answer'));
        renderQuestion();
      });
    });
    $('#situ-prev')?.addEventListener('click', () => {
      if (state.qIndex > 0) {
        state.answers[state.qIndex] = state.selected;
        state.qIndex -= 1;
        state.selected = state.answers[state.qIndex];
        renderQuestion();
      }
    });
    $('#situ-next')?.addEventListener('click', () => {
      state.answers[state.qIndex] = state.selected;
      state.qIndex += 1;
      state.selected = state.answers[state.qIndex];
      renderQuestion();
    });
    $('#situ-submit')?.addEventListener('click', () => {
      state.answers[state.qIndex] = state.selected;
      submitRoleplay();
    });
    $('#situ-retry-submit')?.addEventListener('click', () => submitRoleplay());
  };

  const submitRoleplay = async () => {
    if (state.sending) return;
    if (state.answers.some((a) => a === -1)) {
      const missing = state.answers.findIndex((a) => a === -1);
      toast(`Answer roleplay question ${missing + 1} first`, 'amber');
      state.qIndex = missing;
      state.selected = -1;
      renderQuestion();
      return;
    }
    state.sending = true;
    state.error = null;
    state.abort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    renderQuestion();

    try {
      const res = await Api.submitSituational(
        state.scenario._id,
        state.answers,
        state.abort ? { signal: state.abort.signal } : undefined
      );
      state.result = res;
      state.view = 'result';
      state.sending = false;
      state.abort = null;
      if (res.xpEarned > 0) {
        toast(`+${res.xpEarned} XP`, 'sprout');
        if (typeof addStudentXP === 'function') addStudentXP(res.xpEarned);
      }
      render();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      state.sending = false;
      state.abort = null;
      state.error = err;
      renderQuestion(); // answers are preserved
    }
  };

  /* ------------------------------ result ----------------------------- */
  const renderResult = () => {
    const r = state.result;
    const sc = state.scenario;
    const passed = Number(r.score) >= 50;
    activeArea.innerHTML = `
      <div class="situ-wrap">
        <div class="situ-result-mascot" aria-hidden="true">${Ignis.render(passed ? 'cheering' : 'encouraging', 104)}</div>
        ${PracticeUI.result({
          score: r.score,
          passed,
          title: passed ? 'Roleplay complete' : 'Good practice run',
          subtitle: `${r.correctCount} of ${r.totalQuestions} answers correct · ${r.message || ''}`,
          actions: `
            <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="situ-retry">Try again</button>
            <button type="button" class="ui-btn ui-btn--sm" id="situ-next">Back to situations ${lucide('arrow-right', 16)}</button>`,
        })}
        <section class="situ-section">
          <h3 class="situ-section__title">${lucide('check', 18)} Answer feedback</h3>
          <div class="situ-feedback">
            ${(r.evaluatedAnswers || []).map((ans, idx) => {
              const q = sc.interactivePrompts[idx];
              return `
                <div class="situ-fb ${ans.isCorrect ? 'is-ok' : 'is-bad'}">
                  <div class="situ-fb__head">
                    <b>${ans.isCorrect ? 'Correct' : 'Needs improvement'}</b>
                    <span>Q${idx + 1}: ${esc(q.prompt)}</span>
                  </div>
                  <div class="situ-fb__answers">
                    Your answer: <b>${esc(q.options[ans.selectedOption])}</b>
                    ${!ans.isCorrect ? ` · Recommended: <b class="is-ok-text">${esc(q.options[ans.correctAnswer])}</b>` : ''}
                  </div>
                  <div class="situ-fb__explain">${esc(ans.explanation)}</div>
                </div>`;
            }).join('')}
          </div>
        </section>
      </div>`;

    $('#situ-retry')?.addEventListener('click', () => {
      state.view = 'question';
      state.qIndex = 0;
      state.selected = -1;
      state.answers = new Array(sc.interactivePrompts.length).fill(-1);
      state.result = null;
      render();
    });
    $('#situ-next')?.addEventListener('click', async () => {
      const fresh = await Api.situationalScenarios().catch(() => scenarios);
      backToGrid();
      renderSituationalView(mount, fresh);
    });
  };

  render();
  try {
    state.scenario = await Api.getSituationalScenario(scenarioId);
    state.answers = new Array(state.scenario.interactivePrompts.length).fill(-1);
    state.view = 'learn';
    render();
  } catch (err) {
    state.error = err;
    state.view = 'error';
    render();
  }
}

function renderLockedModuleView(mount, moduleTitle, minLevel, minXP) {
  const currentXP = S.user.xp || 0;
  const pct = Math.min(100, Math.round((currentXP / minXP) * 100));

  mount.innerHTML = `
    <div class="col gap-md align-center" style="max-width:600px;margin:40px auto;text-align:center">
      <div class="card col gap-md" style="padding:32px;border:1px solid var(--color-streak);background:var(--color-streak-soft);position:relative">
        <div style="font-size:48px;margin-bottom:8px">&#x1F512;</div>
        <span class="pill amber" style="align-self:center">${minLevel} Level Required</span>
        <h2 style="font-size:24px;font-weight:700">${esc(moduleTitle)} is Locked</h2>
        
        <p style="font-size:14px;color:var(--cream-dim);line-height:1.6">
          This advanced module unlocks when you reach <b>${minLevel} Level (${minXP} XP)</b>.
          Build your foundational skills first by practicing our recommended beginner modules!
        </p>

        <div class="col gap-xs" style="margin:14px 0">
          <div class="row" style="font-size:13px;color:var(--cream-faint);margin-bottom:4px">
            <span>XP Progress</span>
            <div class="spacer"></div>
            <b>${currentXP} / ${minXP} XP</b>
          </div>
          <div style="width:100%;height:10px;background:var(--color-border);border-radius:5px;overflow:hidden">
            <div style="width:${pct}%;height:100%;background:linear-gradient(90deg, var(--amber), var(--sprout));border-radius:5px;transition:width 0.4s ease"></div>
          </div>
        </div>

        <div class="col gap-sm" style="margin-top:10px">
          <div style="font-size:12px;color:var(--amber);text-transform:uppercase;letter-spacing:0.8px;font-weight:700">Practice Beginner Modules to Level Up:</div>
          <div class="row gap-sm" style="justify-content:center;flex-wrap:wrap">
            <button class="btn btn-primary btn-sm" data-nav="grammar">${ICONS.edit} Start Grammar Practice (+25 XP)</button>
            <button class="btn btn-primary btn-sm" data-nav="situational">${ICONS.message} Start Situational Roleplay (+20 XP)</button>
          </div>
        </div>
      </div>
    </div>
  `;

  mount.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => setView(b.dataset.nav));
}

VIEW_RENDERERS['profile'] = async (mount) => {
  const [userData, progress, attempts, taxonomyRes] = await Promise.all([
    Api.me().catch(() => S.user),
    Api.myProgress().catch(() => ({ level: S.user.level || 'Beginner', xp: S.user.xp || 0, streak: S.user.streak || 0, badges: [] })),
    Api.myTestAttempts().catch(() => []),
    Api.getInterestTaxonomy().catch(() => ({ categories: [] })),
  ]);

  if (userData) {
    S.user = { ...S.user, ...userData };
  }
  const u = S.user;
  const userClass = (u.batch || '').trim().toUpperCase();
  const taxMap = new Map((taxonomyRes?.categories || []).map((c) => [c.key, c]));
  const userInterests = Array.isArray(u.interests) ? u.interests : [];

  mount.innerHTML = `
    <div class="col gap-lg" style="max-width:960px;margin:0 auto">
      <!-- Profile Header Hero -->
      <div class="card" style="padding:28px 24px;background:var(--color-primary-soft);border:1px solid var(--color-border)">
        <div class="row gap-md" style="align-items:center;flex-wrap:wrap">
          ${avatarHTML(u.name, 72)}
          <div class="col" style="flex:1;min-width:240px">
            <div class="row gap-xs" style="align-items:center;margin-bottom:4px">
              <h2 style="font-size:24px;font-weight:700;color:var(--cream)">${esc(u.name)}</h2>
              <span class="pill sprout" style="font-size:11px;font-weight:700">Active Student</span>
              ${u.emailVerified ? `<span class="pill cyan" style="font-size:11px"><i class="bi bi-patch-check-fill"></i> Verified</span>` : ''}
            </div>
            <div style="font-size:13.5px;color:var(--cream-dim);margin-bottom:8px">
              <b>${esc(u.email)}</b>
            </div>
            <div class="row gap-xs" style="flex-wrap:wrap;align-items:center">
              <span class="pill ${levelColor(u.level || 'Beginner')}" style="font-weight:700;font-size:12px">
                Proficiency: ${esc(u.level || 'Beginner')}
              </span>
              <span class="pill cyan" style="font-weight:700;font-size:12px">
                ${ICONS.mortarboard} Enrolled Class: ${esc(userClass || 'Not Assigned')}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Dragon Companion & Rider Identity Card -->
      ${(() => {
        const evo = window.DragonMascot ? window.DragonMascot.getEvolutionByXp(u.xp || 0) : { stage: 2, name: 'Dragon Companion', title: 'Novice Hatchling', percentToNext: 40, xpToNext: 120 };
        return `
        <div class="card row gap-md" style="align-items:center;padding:20px 24px;background:linear-gradient(135deg,rgba(124,58,237,0.1),rgba(245,158,11,0.08));border:1.5px solid var(--dragon-gold);border-radius:18px">
          <div>
            ${window.DragonMascot && window.DragonMascot.renderArt ? window.DragonMascot.renderArt(evo.stage, { mode: 'avatar', size: 96 }) : (window.DragonMascot ? window.DragonMascot.renderSVG(evo.stage, 'happy', 95) : '🐉')}
          </div>
          <div class="col" style="flex:1">
            <div class="row gap-xs" style="align-items:center;margin-bottom:4px">
              <span class="pill amber" style="font-size:11px;font-weight:800">STAGE ${evo.stage} EVOLUTION</span>
              <span style="font-size:12px;color:var(--color-text-muted)">&middot; ${esc(evo.title)}</span>
            </div>
            <h3 style="font-size:20px;font-weight:800;color:var(--color-text);margin:0 0 4px">Companion: ${esc(evo.name)}</h3>
            <p style="font-size:13px;color:var(--color-text-muted);margin:0 0 10px">
              Your dragon awakens as you master English across the 7 kingdoms.
            </p>
            <div class="dragon-xp-bar-outer" style="height:8px;max-width:320px;background:var(--color-surface-2)">
              <div class="dragon-xp-bar-inner" style="width:${evo.percentToNext}%"></div>
            </div>
            <div style="font-size:11.5px;color:var(--color-text-muted);margin-top:4px">
              ${evo.percentToNext}% &middot; ${evo.xpToNext} XP needed for next evolution
            </div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="setView('progress')" style="white-space:nowrap;background:linear-gradient(135deg,#F59E0B,#D97706);border:none;color:#0F172A;font-weight:700">
            View Dragon Tree &rarr;
          </button>
        </div>`;
      })()}

      <!-- Quick Metrics Grid -->
      <div class="grid grid-4">
        <div class="card col gap-xs" style="text-align:center">
          <div class="eyebrow">Proficiency Level</div>
          <div style="font-size:22px;font-weight:800" class="stat-tile-level">${esc(u.level || 'Beginner')}</div>
        </div>
        <div class="card col gap-xs" style="text-align:center">
          <div class="eyebrow">Total XP</div>
          <div style="font-size:22px;font-weight:800" class="stat-tile-xp">${u.xp || 0} <span style="font-size:13px;font-weight:600">XP</span></div>
        </div>
        <div class="card col gap-xs" style="text-align:center">
          <div class="eyebrow">Daily Streak</div>
          <div style="font-size:22px;font-weight:800" class="stat-tile-streak">${u.streak || 0} <span style="font-size:13px;font-weight:600">days</span></div>
        </div>
        <div class="card col gap-xs" style="text-align:center">
          <div class="eyebrow">Tests Completed</div>
          <div style="font-size:22px;font-weight:800" class="stat-tile-badges">${attempts.length}</div>
        </div>
      </div>

      <!-- Realms of Interest Card -->
      <div class="card col gap-sm">
        <div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <div>
            <div class="section-title" style="margin:0">✨ Realms of Interest</div>
            <div style="font-size:12.5px;color:var(--cream-dim);margin-top:2px">Personalizes your reading passages in Scholar's Citadel</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-edit-interests">Edit Interests</button>
        </div>
        <div class="row gap-xs" style="flex-wrap:wrap;margin-top:4px">
          ${
            userInterests.length
              ? userInterests.map((k) => {
                  const cat = taxMap.get(k);
                  return `<span class="pill sprout" style="font-size:12.5px">${cat ? `${esc(cat.icon)} ${esc(cat.label)}` : esc(k)}</span>`;
                }).join('')
              : `<span class="muted" style="font-size:13px">No interests chosen yet — click Edit Interests to pick 3–5 realms.</span>`
          }
        </div>
      </div>

      <!-- Account Credentials & Academic Details Table -->
      <div class="card col gap-sm">
        <div class="section-title">${ICONS.personBadge} Account Credentials & Details</div>
        <div class="table-wrap">
          <table style="width:100%">
            <tbody>
              <tr>
                <td style="width:200px;font-weight:600;color:var(--cream-faint);padding:10px 14px">Student ID (_id)</td>
                <td style="font-family:monospace;font-size:13px;color:var(--cream)">${esc(u._id || u.id || 'N/A')}</td>
              </tr>
              <tr>
                <td style="font-weight:600;color:var(--cream-faint);padding:10px 14px">College Email</td>
                <td style="font-size:13px;color:var(--cream)">${esc(u.email || '')}</td>
              </tr>
              <tr>
                <td style="font-weight:600;color:var(--cream-faint);padding:10px 14px">Enrolled Class</td>
                <td><span class="pill cyan" style="font-weight:700;font-size:12px">${ICONS.mortarboard} ${esc(userClass || 'Not Assigned')}</span></td>
              </tr>

              <tr>
                <td style="font-weight:600;color:var(--cream-faint);padding:10px 14px">Institution</td>
                <td style="font-size:13px;color:var(--cream)">${esc(u.institution || 'PSG Institute of Technology and Applied Research')}</td>
              </tr>
              <tr>
                <td style="font-weight:600;color:var(--cream-faint);padding:10px 14px">Email Verification</td>
                <td><span class="pill sprout" style="font-size:11px">Verified</span></td>
              </tr>
              <tr>
                <td style="font-weight:600;color:var(--cream-faint);padding:10px 14px">Account Status</td>
                <td><span class="pill sprout" style="font-size:11px">Active</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Recent Test History -->
      <div class="card col gap-sm">
        <div class="section-title">${ICONS.clockHistory} Recent Test Attempts</div>
        ${attempts.length ? `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Test Title</th>
                  <th>Category</th>
                  <th>Score</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                ${attempts.slice(0, 5).map(a => `
                  <tr>
                    <td style="font-weight:600">${esc(a.test?.title || 'Test')}</td>
                    <td><span class="pill" style="font-size:11px">${esc(a.test?.category || 'General')}</span></td>
                    <td>
                      <span class="pill" style="color:${scoreColor(a.score)};border-color:transparent;font-weight:700">
                        ${a.score}%
                      </span>
                    </td>
                    <td style="font-size:12px;color:var(--cream-faint)">${timeAgo(a.createdAt)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="empty-state" style="padding:24px">
            No tests taken yet &mdash; visit the <b>Exam Hall</b> tab to take assigned exams!
          </div>
        `}
      </div>
    </div>
  `;

  const editIntBtn = $('#btn-edit-interests');
  if (editIntBtn && typeof window.openEditInterestsModal === 'function') {
    editIntBtn.onclick = () => {
      window.openEditInterestsModal({
        onSaved: () => VIEW_RENDERERS['profile'](mount),
      });
    };
  }
};
