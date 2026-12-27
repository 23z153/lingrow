/* ==========================================================================
   LinGrow AI - World Stage
   Public speaking before an intelligent AI audience.
   Flow: hub -> setup -> prepare -> stage -> processing -> report.
   Uses the shared design system (PracticeUI, MicUI, Ignis, Lucide only).
   Timing, scoring and report data come from the same APIs as before.
   ========================================================================== */

(function () {
  window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

  const safe = (v) => (typeof esc === 'function' ? esc(v) : String(v == null ? '' : v));
  const icon = (name, size = 20) => (typeof lucide === 'function' ? lucide(name, size) : '');
  const q = (sel, root = document) => root.querySelector(sel);
  const qa = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* Token-based avatar: readable initials, no per-name colors. */
  function audienceAvatar(name, size = 34) {
    return `<span class="ws-avatar" style="--avatar-size: ${size}px" aria-hidden="true">${initials(name)}</span>`;
  }

  const STAGE_ICONS = {
    'ted-talk': 'mic',
    'college-seminar': 'graduation-cap',
    'corporate-conference': 'briefcase',
    'debate-arena': 'presentation',
    'global-summit': 'globe',
  };

  const DIMENSIONS = [
    { key: 'grammarAccuracy', label: 'Grammar accuracy', max: 15 },
    { key: 'vocabulary', label: 'Vocabulary richness', max: 15 },
    { key: 'sentenceFormation', label: 'Sentence formation', max: 10 },
    { key: 'clarity', label: 'Clarity and coherence', max: 15 },
    { key: 'topicRelevance', label: 'Topic relevance', max: 15 },
    { key: 'fluency', label: 'Fluency and pacing', max: 10 },
    { key: 'speechOrganization', label: 'Speech organisation', max: 10 },
    { key: 'audienceEngagement', label: 'Audience engagement', max: 5 },
  ];

  const WSState = {
    viewState: 'hub', // hub | setup | prepare | live | processing | report
    stages: [],
    stats: null,
    history: [],
    selectedStage: null,
    activeSession: null,
    evaluation: null,
    setup: null,
    isPaused: false,
    recordStartTime: 0,
    timerInterval: null,
    prepareTimer: null,
    prepareRemaining: 10,
    slowTimer: null,
    remainingSeconds: 180,
    micState: 'idle',
    sendingSegment: false,
    pendingSegment: null,
    finishing: false,
    ending: false,
    epoch: 0,
  };

  /* ------------------------------ audio & pacing --------------------------- */
  function playApplauseSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const bufferSize = Math.floor(ctx.sampleRate * 1.2);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const burst = Math.sin(i / 160) * Math.sin(i / 390);
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.45)) * (0.5 + 0.5 * burst);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 1.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 1.15);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
      noise.onended = () => { try { ctx.close(); } catch (_) {} };
    } catch (_) {
      /* AudioContext unavailable or restricted */
    }
  }

  let stageTotalWords = 0;
  let stageTotalSpeechSec = 0;

  function updateLivePacing(wordsAdded, durationSec) {
    stageTotalWords += wordsAdded;
    stageTotalSpeechSec += durationSec;
    if (stageTotalSpeechSec < 3) return;

    const wpm = Math.round((stageTotalWords / stageTotalSpeechSec) * 60);
    const pill = q('#ws-pace-pill');
    const textEl = q('#ws-pace-text');
    if (!pill || !textEl) return;

    pill.hidden = false;
    pill.className = 'ws-pace';
    if (wpm < 110) {
      pill.classList.add('ws-pace--slow');
      textEl.textContent = `Pace: ${wpm} WPM (a bit slow)`;
    } else if (wpm <= 165) {
      pill.classList.add('ws-pace--optimal');
      textEl.textContent = `Pace: ${wpm} WPM (optimal)`;
    } else {
      pill.classList.add('ws-pace--fast');
      textEl.textContent = `Pace: ${wpm} WPM (fast)`;
    }
  }

  /* ------------------------------- entry point ----------------------------- */
  VIEW_RENDERERS['world-stage'] = async function (root) {
    root.innerHTML = `
      <div class="lg-loader" role="status" aria-live="polite">
        <div class="lg-dots" aria-hidden="true"><span class="lg-dots__dot"></span><span class="lg-dots__dot"></span><span class="lg-dots__dot"></span></div>
        <span class="lg-loader__label">Preparing the World Stage</span>
      </div>`;

    try {
      await loadInitialData();
      WSState.viewState = 'hub';
      renderCurrentScreen();
    } catch (err) {
      console.error('[worldStage] Initialization failed:', err);
      root.innerHTML = PracticeUI.error({
        title: 'We could not load World Stage',
        body: err.message || 'Check your connection and try again.',
        retry: '<button type="button" class="ui-btn ui-btn--secondary" id="ws-init-retry">Try again</button>',
      });
      const retry = q('#ws-init-retry');
      if (retry) retry.onclick = () => VIEW_RENDERERS['world-stage'](root);
    }
  };

  async function loadInitialData() {
    const [stages, stats, history] = await Promise.all([
      Api.worldStageStages(),
      Api.worldStageStats().catch(() => ({ totalSessions: 0, avgScore: 0, bestScore: 0, stageCounts: {} })),
      Api.worldStageHistory().catch(() => []),
    ]);
    WSState.stages = stages || [];
    WSState.stats = stats;
    WSState.history = history || [];
  }

  function renderCurrentScreen() {
    const root = q('#ws-container') || q('#view-inner');
    if (!root) return;
    if (WSState.viewState === 'setup') return renderSetupScreen(root);
    if (WSState.viewState === 'prepare') return renderPrepareScreen(root);
    if (WSState.viewState === 'live') return renderLiveStage(root);
    if (WSState.viewState === 'processing') return renderProcessingScreen(root);
    if (WSState.viewState === 'report') return renderReportScreen(root);
    return renderHub(root);
  }

  /* ---------------------------------- hub ---------------------------------- */
  function renderHub(root) {
    const s = WSState.stats || { totalSessions: 0, avgScore: 0, bestScore: 0 };
    const hist = WSState.history || [];
    const userLevel = S.user?.level || 'Beginner';
    const recommended = hist[0]?.stageId || WSState.stages[0]?.stageId || null;

    root.innerHTML = `
      <div class="ws-page da-world-stage">
        ${PracticeUI.head({
          title: 'World Stage',
          subtitle: 'Present before an AI audience and get a scored report.',
          fantasy: 'Grand Dragon Amphitheater',
          iconName: 'podium',
        })}

        <div class="ws-stats">
          <div class="ws-stat"><span class="ws-stat__value num">${s.totalSessions || 0}</span><span class="ws-stat__label">Speeches delivered</span></div>
          <div class="ws-stat"><span class="ws-stat__value num">${s.bestScore || 0}<small>%</small></span><span class="ws-stat__label">Best performance</span></div>
          <div class="ws-stat"><span class="ws-stat__value num">${s.avgScore || 0}<small>%</small></span><span class="ws-stat__label">Average score</span></div>
          <div class="ws-stat"><span class="ws-stat__value">${safe(userLevel)}</span><span class="ws-stat__label">Speaking level</span></div>
        </div>

        <section aria-labelledby="ws-stages-title">
          <h2 class="ws-section-title" id="ws-stages-title">Choose a stage</h2>
          <div class="ws-stages">
            ${WSState.stages.map((stg) => {
              const isRecommended = stg.stageId === recommended;
              const best = stg.stats?.bestScore;
              const topics = (stg.suggestedTopics || []).length;
              return `
                <article class="ui-card ws-stage">
                  <div class="ws-stage__head">
                    <span class="ws-stage__icon" aria-hidden="true">${icon(STAGE_ICONS[stg.stageId] || 'mic', 22)}</span>
                    <span class="ws-badge">${safe(stg.badge || 'Available')}</span>
                  </div>
                  <h3 class="ws-stage__name">${safe(stg.name)}</h3>
                  <div class="ws-stage__subtitle">${safe(stg.subtitle)}</div>
                  <p class="ws-stage__desc">${safe(stg.description)}</p>
                  <dl class="ws-stage__facts">
                    <div><dt>Lighting</dt><dd>${safe(stg.atmosphere?.lighting || 'Spotlight')}</dd></div>
                    <div><dt>Ambience</dt><dd>${safe(stg.atmosphere?.audioAmbience || 'Attentive crowd')}</dd></div>
                  </dl>
                  <div class="ws-stage__foot">
                    <span class="ws-stage__meta">${best > 0 ? `Best: <b>${best}%</b>` : `${topics} curated topic${topics === 1 ? '' : 's'}`}</span>
                    <button type="button" class="ui-btn ${isRecommended ? '' : 'ui-btn--secondary'} ws-stage-btn" data-stage-id="${safe(stg.stageId)}">
                      Enter stage ${icon('arrow-right', 18)}
                    </button>
                  </div>
                </article>`;
            }).join('')}
          </div>
        </section>

        <section aria-labelledby="ws-history-title">
          <div class="ws-section-head">
            <h2 class="ws-section-title" id="ws-history-title">Recent speeches</h2>
            <span class="ws-section-meta">${hist.length} recorded</span>
          </div>
          ${hist.length ? `
            <ul class="ws-history">
              ${hist.slice(0, 8).map((session) => {
                const score = session.evaluation?.overallScore;
                return `
                  <li class="ws-history__item">
                    <div class="ws-history__main">
                      <span class="ws-history__topic">${safe(session.topic)}</span>
                      <span class="ws-history__meta">${safe(session.stageName || session.stageId)} &middot; ${safe(session.mode || 'Practice')} &middot; ${session.audienceSize || 30} people &middot; ${timeAgo(session.createdAt)}</span>
                    </div>
                    <span class="ws-history__score ${score === undefined ? 'is-muted' : ''}">${score !== undefined ? `${score}/100` : 'Incomplete'}</span>
                    <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm btn-review-speech" data-session-id="${safe(session._id)}">
                      Report
                    </button>
                  </li>`;
              }).join('')}
            </ul>` : PracticeUI.empty({
                title: 'No speeches delivered yet',
                body: 'Pick a stage above to begin your first speech.',
              })}
        </section>
      </div>`;

    qa('.ws-stage-btn', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const stage = WSState.stages.find((stg) => stg.stageId === btn.getAttribute('data-stage-id'));
        if (stage) openSetup(stage);
      });
    });
    qa('.btn-review-speech', root).forEach((btn) => {
      btn.addEventListener('click', () => openSpeechReport(btn.getAttribute('data-session-id')));
    });
  }

  /* --------------------------------- setup --------------------------------- */
  function openSetup(stage) {
    if (typeof MicUI !== 'undefined') MicUI.stopWaveform();
    WSState.selectedStage = stage;
    WSState.setup = {
      topic: stage.suggestedTopics?.[0]?.title || 'The Future of Innovation',
      mode: 'practice',
      difficulty: 'Intermediate',
      audienceSize: 30,
      targetDurationMinutes: 3,
      inputMode: 'voice',
      feedbackTiming: 'after',
    };
    WSState.viewState = 'setup';
    renderCurrentScreen();
  }

  function setupSelect(id, label, options, value) {
    return `
      <div class="ui-field">
        <label class="ui-label" for="${id}">${safe(label)}</label>
        <select class="ui-input ui-select" id="${id}" aria-label="${safe(label)}">
          ${options.map(([val, text]) => `<option value="${safe(val)}" ${String(val) === String(value) ? 'selected' : ''}>${safe(text)}</option>`).join('')}
        </select>
      </div>`;
  }

  function renderSetupScreen(root) {
    const stage = WSState.selectedStage;
    const setup = WSState.setup;
    if (!stage || !setup) {
      WSState.viewState = 'hub';
      return renderHub(root);
    }
    const topics = stage.suggestedTopics || [];

    root.innerHTML = `
      <div class="ws-page ws-setup da-world-stage">
        <button type="button" class="practice-back" id="ws-setup-back">${icon('chevron-right', 16)}<span>World Stage</span></button>
        ${PracticeUI.head({
          title: 'Set up your speech',
          subtitle: `Goal: speak for ${setup.targetDurationMinutes} minute${setup.targetDurationMinutes === 1 ? '' : 's'}, then read your report.`,
          fantasy: stage.name,
          iconName: STAGE_ICONS[stage.stageId] || 'mic',
        })}

        <div class="ws-setup__grid">
          <section class="ui-card ws-setup__main">
            <h2 class="ws-section-title">Your speech</h2>
            <div class="ui-field">
              <label class="ui-label" for="ws-topic-input">Speech topic</label>
              <input class="ui-input" id="ws-topic-input" type="text" value="${safe(setup.topic)}" placeholder="Enter your speech topic">
            </div>
            ${topics.length ? `<div class="ws-topic-chips" aria-label="Suggested topics">
              ${topics.map((t) => `<button type="button" class="ws-topic-chip" data-topic="${safe(t.title)}">${safe(t.title)}</button>`).join('')}
            </div>` : ''}

            <div class="ws-setup__two">
              ${setupSelect('ws-mode-select', 'Speaking mode', [
                ['practice', 'Practice (supportive)'],
                ['performance', 'Live performance (realistic)'],
                ['debate', 'Debate (challenging)'],
                ['impromptu', 'Impromptu (spontaneous)'],
              ], setup.mode)}
              ${setupSelect('ws-difficulty-select', 'Difficulty', [
                ['Beginner', 'Beginner'], ['Intermediate', 'Intermediate'], ['Advanced', 'Advanced'],
              ], setup.difficulty)}
            </div>
            <div class="ws-setup__two">
              ${setupSelect('ws-audience-select', 'Audience size', [
                ['10', 'Intimate (10 people)'], ['30', 'Standard (30 people)'], ['50', 'Large (50 people)'], ['100', 'Full hall (100 people)'],
              ], setup.audienceSize)}
              ${setupSelect('ws-duration-select', 'Time limit', [
                ['1', '1 minute'], ['3', '3 minutes'], ['5', '5 minutes'], ['10', '10 minutes'],
              ], setup.targetDurationMinutes)}
            </div>
            <div class="ws-setup__two">
              ${setupSelect('ws-input-select', 'How you will speak', [
                ['voice', 'Voice (microphone)'], ['text', 'Typing'],
              ], setup.inputMode)}
              ${setupSelect('ws-feedback-select', 'Feedback timing', [
                ['after', 'After the speech (report)'], ['during', 'During the speech (live nudges)'],
              ], setup.feedbackTiming)}
            </div>
          </section>

          <aside class="ws-setup__side">
            <section class="ui-card">
              <h2 class="ws-section-title">Rules</h2>
              <ul class="ws-rules">
                <li>${icon('clock', 18)} You have ${setup.targetDurationMinutes} minute${setup.targetDurationMinutes === 1 ? '' : 's'}; the timer stops you.</li>
                <li>${icon('mic', 18)} ${setup.inputMode === 'voice' ? 'Speak with the mic, or type any time.' : 'Type what you would say; voice stays available.'}</li>
                <li>${icon('message-circle', 18)} The audience may react and ask one question.</li>
                <li>${icon('clipboard-check', 18)} You get a scored report after the speech.</li>
              </ul>
            </section>
            <section class="ui-card">
              <h2 class="ws-section-title">Microphone check</h2>
              <div class="ws-mic-check" id="ws-mic-check" data-state="idle">
                <div class="ws-mic-check__wave" id="ws-mic-check-wave">${MicUI.barsHtml(12)}</div>
                <div class="ws-mic-check__state" id="ws-mic-check-state" role="status" aria-live="polite">Not checked yet.</div>
                <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="ws-check-mic">Check microphone</button>
              </div>
              <p class="ws-privacy-note" id="ws-privacy-note">${icon('shield', 14)} <span>Voice input may be processed by your browser&apos;s speech-recognition service or sent to LinGrow&apos;s server for speech processing when browser recognition is unavailable. World Stage saves your transcript and audience answers. The World Stage backend does not store raw audio recordings. Sessions and transcripts do not automatically expire, and there is currently no in-app option to delete them.</span></p>
            </section>
            <div class="ws-setup__actions">
              <button type="button" class="ui-btn ui-btn--secondary" id="ws-setup-cancel">Cancel</button>
              <button type="button" class="ui-btn" id="ws-start-stage">Start speech ${icon('arrow-right', 18)}</button>
            </div>
          </aside>
        </div>
      </div>`;

    q('#ws-setup-back', root).onclick = () => { cleanupPrepare(); WSState.viewState = 'hub'; renderCurrentScreen(); };
    q('#ws-setup-cancel', root).onclick = () => { cleanupPrepare(); WSState.viewState = 'hub'; renderCurrentScreen(); };

    qa('.ws-topic-chip', root).forEach((chip) => {
      chip.onclick = () => { q('#ws-topic-input').value = chip.getAttribute('data-topic'); };
    });

    q('#ws-check-mic', root).onclick = async () => {
      const stateEl = q('#ws-mic-check-state');
      const button = q('#ws-check-mic');
      button.disabled = true;
      stateEl.textContent = 'Asking for the microphone…';
      const result = await MicUI.startWaveform(q('#ws-mic-check-wave'));
      button.disabled = false;
      if (result.ok) {
        q('#ws-mic-check').dataset.state = 'ready';
        stateEl.textContent = 'Microphone is working. Speak to see the level.';
      } else if (result.reason === 'denied') {
        q('#ws-mic-check').dataset.state = 'denied';
        stateEl.textContent = 'Microphone access is off. Allow it in your browser settings, then try again.';
      } else if (result.reason === 'unsupported') {
        q('#ws-mic-check').dataset.state = 'unsupported';
        stateEl.textContent = 'Speech input does not work in this browser. Try another browser or type.';
      } else {
        q('#ws-mic-check').dataset.state = 'retry';
        stateEl.textContent = 'We could not hear you. Move closer and try again.';
      }
    };

    q('#ws-start-stage', root).onclick = () => {
      if (q('#ws-start-stage').disabled) return;
      const config = {
        topic: q('#ws-topic-input').value.trim() || setup.topic,
        mode: q('#ws-mode-select').value,
        difficulty: q('#ws-difficulty-select').value,
        audienceSize: parseInt(q('#ws-audience-select').value, 10) || 30,
        targetDurationMinutes: parseInt(q('#ws-duration-select').value, 10) || 3,
        inputMode: q('#ws-input-select').value,
        feedbackTiming: q('#ws-feedback-select').value,
      };
      startStageSession(config);
    };
  }

  async function startStageSession(config) {
    const stage = WSState.selectedStage;
    if (!stage) return;
    const launchBtn = q('#ws-start-stage');
    if (launchBtn) {
      if (launchBtn.disabled) return;
      launchBtn.disabled = true;
      if (window.Loader) Loader.button(launchBtn, true, 'Preparing stage…');
    }
    // Stop the setup mic-check stream before leaving setup (approved cleanup).
    if (typeof MicUI !== 'undefined') MicUI.stopWaveform();
    try {
      const res = await Api.createWorldStageSession({ stageId: stage.stageId, ...config });
      WSState.activeSession = res.session;
      WSState.selectedStage = res.stage || stage;
      WSState.remainingSeconds = config.targetDurationMinutes * 60;
      WSState.isPaused = false;
      WSState.prepareRemaining = 10;
      WSState.viewState = 'prepare';
      renderCurrentScreen();
    } catch (err) {
      apiError(err);
      if (launchBtn) {
        launchBtn.disabled = false;
        if (window.Loader) Loader.button(launchBtn, false);
      }
    }
  }

  /* -------------------------------- prepare -------------------------------- */
  function renderPrepareScreen(root) {
    const session = WSState.activeSession;
    if (!session) {
      WSState.viewState = 'hub';
      return renderHub(root);
    }
    const total = 10;
    root.innerHTML = `
      <div class="ws-prepare da-world-stage">
        ${PracticeUI.head({
          title: 'Get ready to speak',
          subtitle: 'Breathe, stand tall, and start when you are ready.',
          fantasy: WSState.selectedStage?.name || '',
          iconName: 'clock',
        })}
        <div class="ws-prepare__card ui-card">
          <div class="ws-prepare__topic">${safe(session.topic)}</div>
          <div class="ws-prepare__count num" id="ws-prepare-count" role="timer" aria-live="off">${WSState.prepareRemaining}</div>
          <div class="ui-progress ws-prepare__bar" role="progressbar" aria-label="Preparation countdown" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${total - WSState.prepareRemaining}">
            <div class="ui-progress__fill" id="ws-prepare-fill" style="--pct: ${Math.round(((total - WSState.prepareRemaining) / total) * 100)}"></div>
          </div>
          <p class="ws-prepare__hint">The stage timer starts when the countdown ends.</p>
          <div class="pv-row ws-prepare__actions">
            <button type="button" class="ui-btn ui-btn--secondary" id="ws-cancel-prepare">Back to setup</button>
            <button type="button" class="ui-btn" id="ws-skip-prepare">Start speaking now</button>
          </div>
        </div>
      </div>`;

    q('#ws-skip-prepare', root).onclick = () => enterLiveStage();
    q('#ws-cancel-prepare', root).onclick = () => {
      cleanupPrepare();
      WSState.viewState = 'setup';
      renderCurrentScreen();
    };

    if (WSState.prepareTimer) clearInterval(WSState.prepareTimer);
    WSState.prepareTimer = setInterval(() => {
      WSState.prepareRemaining -= 1;
      if (WSState.prepareRemaining <= 0) {
        enterLiveStage();
        return;
      }
      const count = q('#ws-prepare-count');
      const fill = q('#ws-prepare-fill');
      const bar = q('.ws-prepare__bar');
      if (count) count.textContent = WSState.prepareRemaining;
      if (fill) fill.style.setProperty('--pct', String(Math.round(((total - WSState.prepareRemaining) / total) * 100)));
      if (bar) bar.setAttribute('aria-valuenow', String(total - WSState.prepareRemaining));
    }, 1000);
  }

  function enterLiveStage() {
    cleanupPrepare();
    WSState.finishing = false;
    WSState.ending = false;
    WSState.viewState = 'live';
    renderCurrentScreen();
  }

  /* --------------------------------- live ---------------------------------- */
  function renderLiveStage(root) {
    const session = WSState.activeSession;
    const stage = WSState.selectedStage || { name: 'Public Speaking Stage' };
    if (!session) {
      WSState.viewState = 'hub';
      return renderHub(root);
    }
    const audience = session.audienceMembers || [];
    stageTotalWords = 0;
    stageTotalSpeechSec = 0;
    WSState.isPaused = false;

    root.innerHTML = `
      <div class="ws-live da-world-stage" id="ws-live">
        <div class="practice-head">
          <button type="button" class="practice-back" id="btn-leave-stage">${icon('chevron-right', 16)}<span>Exit</span></button>
          <div class="practice-head__titles">
            <h1 class="practice-head__title">${safe(stage.name)}</h1>
            <p class="practice-head__sub">Topic: ${safe(session.topic)}</p>
          </div>
          <span class="practice-head__icon" aria-hidden="true">${icon('podium', 24)}</span>
        </div>

        <div class="ws-stagebar">
          <div class="ws-timer" id="ws-timer-box">
            <span class="ws-timer__value num" id="ws-timer-text">00:00</span>
            <span class="ws-timer__label">remaining</span>
          </div>
          <div class="ws-stagebar__side">
            <div class="ws-pace" id="ws-pace-pill" hidden>${icon('activity', 16)} <span id="ws-pace-text"></span></div>
            <button type="button" class="ui-btn ui-btn--secondary ws-pause" id="btn-pause-stage">${icon('pause', 18)} Pause</button>
            <button type="button" class="ui-btn ui-btn--danger" id="btn-finish-speech">${icon('stop', 18)} Stop</button>
          </div>
        </div>

        <section class="ws-audience" aria-labelledby="ws-audience-title">
          <div class="ws-audience__head">
            <h2 class="ws-section-title" id="ws-audience-title">Audience (${audience.length})</h2>
            <span class="ws-audience__sentiment" id="ws-audience-sentiment">${icon('activity', 16)} Attentive silence</span>
          </div>
          <div class="ws-audience__grid">
            ${audience.map((m) => `
              <div class="ws-audience__card" id="card-${safe(m.memberId)}">
                ${audienceAvatar(m.name, 34)}
                <span class="ws-audience__name" title="${safe(m.name)}">${safe(m.name)}</span>
                <span class="ws-audience__role" title="${safe(m.role)}">${safe(m.role)}</span>
                <span class="ws-audience__bubble" id="bubble-${safe(m.memberId)}" hidden></span>
              </div>`).join('')}
          </div>
        </section>

        <section class="ws-podium" aria-labelledby="ws-transcript-title">
          <div class="ws-podium__head">
            <h2 class="ws-section-title" id="ws-transcript-title">Live transcript</h2>
            <span class="ws-podium__state" id="ws-speech-state" role="status" aria-live="polite">Microphone ready</span>
          </div>
          <div class="ws-transcript" id="ws-transcript-box">
            <span id="ws-final-text">${safe(session.fullTranscript || '')}</span><span id="ws-interim-text" class="ws-interim"></span>
          </div>
          <div class="ws-pending" id="ws-pending" hidden>
            <span>Your last words were not sent.</span>
            <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="ws-retry-segment">Retry</button>
          </div>

          <div id="ws-question-container" hidden></div>

          <div class="ws-controls">
            <div class="ws-controls__top">
              <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" id="btn-ask-floor">${icon('message-circle', 18)} Take a question</button>
              <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" id="btn-toggle-ws-input">${icon('edit', 18)} <span id="ws-toggle-label">${session.inputMode === 'voice' ? 'Switch to typing' : 'Switch to voice'}</span></button>
            </div>

            <div class="ws-mic" id="ws-voice-dock">
              <button type="button" class="mic-btn" id="btn-ws-mic" aria-label="Start recording" aria-pressed="false">${icon('mic', 22)}</button>
              <div class="ws-mic__body">
                <div class="ws-mic__wave" id="ws-mic-wave">${MicUI.barsHtml()}</div>
                <div class="ws-mic__state" id="ws-mic-state">Tap the mic and speak.</div>
                <p class="ws-privacy-note ws-privacy-note--live">Voice may be processed by browser speech recognition or LinGrow&apos;s server fallback. Your transcript and audience answers are saved; raw audio recordings are not stored by the World Stage backend. Sessions and transcripts do not automatically expire, and in-app deletion is currently unavailable.</p>
              </div>
            </div>

            <form class="ws-text-form" id="ws-text-form" hidden>
              <label class="sr-only" for="ws-text-input">Type what you say on stage</label>
              <input class="ui-input" id="ws-text-input" type="text" placeholder="Type what you would say on stage">
              <button type="submit" class="ui-btn" id="ws-text-send">Send</button>
            </form>
          </div>
        </section>
      </div>`;

    if (session.inputMode !== 'voice') {
      const voice = q('#ws-voice-dock');
      const text = q('#ws-text-form');
      if (voice) voice.hidden = true;
      if (text) text.hidden = false;
    }

    startStageTimer();
    setupLiveStageListeners();
  }

  function startStageTimer() {
    if (WSState.timerInterval) clearInterval(WSState.timerInterval);

    const updateDisplay = () => {
      const displayEl = q('#ws-timer-text');
      if (!displayEl) return;
      const m = Math.floor(WSState.remainingSeconds / 60);
      const s = WSState.remainingSeconds % 60;
      displayEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      const timerBox = q('#ws-timer-box');
      if (timerBox) timerBox.classList.toggle('is-urgent', WSState.remainingSeconds <= 30);
    };

    updateDisplay();
    WSState.timerInterval = setInterval(() => {
      if (WSState.isPaused) return;
      if (WSState.remainingSeconds > 0) {
        WSState.remainingSeconds -= 1;
        updateDisplay();
      } else {
        clearInterval(WSState.timerInterval);
        WSState.timerInterval = null;
        toast('Speech time elapsed. Preparing your report.', 'amber');
        finishWorldStageSession();
      }
    }, 1000);
  }

  function setMicState(state, text) {
    WSState.micState = state;
    const btn = q('#btn-ws-mic');
    const stateEl = q('#ws-mic-state');
    if (stateEl) stateEl.textContent = text;
    if (!btn) return;
    btn.classList.toggle('is-recording', state === 'recording');
    btn.classList.toggle('is-blocked', state === 'denied' || state === 'unsupported');
    btn.setAttribute('aria-pressed', String(state === 'recording'));
    btn.setAttribute('aria-label', state === 'recording' ? 'Stop recording' : 'Start recording');
    btn.innerHTML = state === 'recording' ? icon('circle', 22) : icon('mic', 22);
  }

  function setupLiveStageListeners() {
    q('#btn-leave-stage').onclick = () => {
      if (q('.ui-overlay')) return;
      LinGrowShell.openSheet({
        title: 'Leave the stage?',
        body: '<p>Your speech so far is saved in your history. The microphone and timer stop now.</p>',
        actions: [
          { label: 'Keep speaking', class: 'ui-btn--secondary' },
          { label: 'Leave stage', class: 'ui-btn--danger', onClick: () => {
            cleanupLiveStage();
            WSState.viewState = 'hub';
            renderCurrentScreen();
          } },
        ],
      });
    };

    q('#btn-pause-stage').onclick = () => {
      WSState.isPaused = !WSState.isPaused;
      const btn = q('#btn-pause-stage');
      if (WSState.isPaused) {
        if (SpeechInput.listening) SpeechInput.stop();
        MicUI.stopWaveform();
        setMicState('idle', 'Paused.');
        btn.innerHTML = `${icon('play', 18)} Resume`;
        q('#ws-speech-state').textContent = 'Presentation paused';
      } else {
        btn.innerHTML = `${icon('pause', 18)} Pause`;
        q('#ws-speech-state').textContent = 'Microphone ready';
      }
    };

    q('#btn-finish-speech').onclick = () => {
      if (WSState.finishing || q('.ui-overlay')) return;
      LinGrowShell.openSheet({
        title: 'Finish your speech?',
        body: '<p>Your transcript is scored now and your report opens next.</p>',
        actions: [
          { label: 'Keep speaking', class: 'ui-btn--secondary' },
          { label: 'Finish and see report', onClick: () => finishWorldStageSession() },
        ],
      });
    };

    q('#btn-toggle-ws-input').onclick = () => {
      const voice = q('#ws-voice-dock');
      const text = q('#ws-text-form');
      const toText = !voice.hidden;
      if (toText) {
        if (SpeechInput.listening) SpeechInput.stop();
        MicUI.stopWaveform();
        voice.hidden = true;
        text.hidden = false;
        q('#ws-toggle-label').textContent = 'Switch to voice';
        q('#ws-speech-state').textContent = 'Typing mode active';
        q('#ws-text-input').focus();
      } else {
        text.hidden = true;
        voice.hidden = false;
        q('#ws-toggle-label').textContent = 'Switch to typing';
        q('#ws-speech-state').textContent = 'Microphone ready';
      }
    };

    q('#btn-ask-floor').onclick = async () => {
      const btn = q('#btn-ask-floor');
      if (btn.disabled) return;
      btn.disabled = true;
      btn.innerHTML = `<span class="lg-spinner" aria-hidden="true"></span> Audience raising a hand…`;
      try {
        const res = await Api.triggerWorldStageQuestion(WSState.activeSession._id);
        WSState.activeSession = res.session;
        displayAudienceQuestion(res.question);
      } catch (err) {
        apiError(err);
      } finally {
        btn.disabled = false;
        btn.innerHTML = `${icon('message-circle', 18)} Take a question`;
      }
    };

    q('#ws-text-form').onsubmit = async (e) => {
      e.preventDefault();
      const input = q('#ws-text-input');
      const text = input.value.trim();
      if (!text || WSState.sendingSegment) return;
      const ok = await sendSpeechSegment(text, 0, false);
      if (ok) input.value = '';
    };

    q('#ws-retry-segment').onclick = () => {
      const pending = WSState.pendingSegment;
      if (pending) sendSpeechSegment(pending.text, pending.audioDurationSeconds, pending.measuredDuration);
    };

    q('#btn-ws-mic').onclick = () => {
      if (SpeechInput.listening) {
        SpeechInput.stop();
        return;
      }
      if (WSState.sendingSegment) return;
      if (!SpeechInput.supported) {
        setMicState('unsupported', 'Speech input does not work in this browser. Try another browser or type.');
        return;
      }
      SpeechOutput.stop();
      WSState.recordStartTime = Date.now();
      setMicState('recording', 'Listening… speak clearly.');
      q('#ws-speech-state').textContent = 'Listening to microphone';
      MicUI.startWaveform(q('#ws-mic-wave')).then((res) => {
        if (!res.ok && res.reason === 'denied' && WSState.micState === 'recording') {
          setMicState('denied', 'Microphone access is off. Allow it in your browser settings, then try again.');
        }
      });

      let lastFinal = '';
      SpeechInput.start({
        onResult: ({ final, interim }) => {
          lastFinal = final;
          const interimEl = q('#ws-interim-text');
          if (interimEl) interimEl.textContent = interim ? ` ${interim}` : '';
        },
        onEnd: async (fullFinal) => {
          MicUI.stopWaveform();
          const dur = Math.max(1, (Date.now() - WSState.recordStartTime) / 1000);
          const textToSend = (fullFinal || lastFinal || '').trim();
          const interimEl = q('#ws-interim-text');
          if (interimEl) interimEl.textContent = '';
          if (textToSend) {
            setMicState('processing', 'Processing your speech…');
            const ok = await sendSpeechSegment(textToSend, dur, true);
            setMicState(ok ? 'result' : 'retry', ok ? 'Delivered to the audience.' : 'We could not send that. Your words are kept below.');
          } else {
            setMicState('retry', 'We could not hear you. Move closer and record again.');
            const speechState = q('#ws-speech-state');
            if (speechState) speechState.textContent = 'Microphone idle';
          }
        },
        onError: (err) => {
          MicUI.stopWaveform();
          const state = MicUI.classifyError(err);
          if (state === 'denied') setMicState('denied', 'Microphone access is off. Allow it in your browser settings, then try again.');
          else if (state === 'unsupported') setMicState('unsupported', 'Speech input does not work in this browser. Try another browser or type.');
          else setMicState('retry', 'We could not hear you. Move closer and record again.');
        },
      });
    };
  }

  async function sendSpeechSegment(text, audioDurationSeconds = 0, measuredDuration = false) {
    const session = WSState.activeSession;
    if (!session || WSState.sendingSegment) return false;
    WSState.sendingSegment = true;
    const epoch = WSState.epoch;
    const sendBtn = q('#ws-text-send');
    if (sendBtn) sendBtn.disabled = true;

    const wordsCount = text.split(/\s+/).filter(Boolean).length;
    if (measuredDuration && audioDurationSeconds > 0) {
      updateLivePacing(wordsCount, audioDurationSeconds);
    } else {
      updateLivePacing(wordsCount, Math.max(1, (wordsCount / 130) * 60));
    }

    const finalSpan = q('#ws-final-text');
    if (finalSpan) {
      const pendingSame = WSState.pendingSegment && WSState.pendingSegment.text === text && WSState.pendingSegment.audioDurationSeconds === audioDurationSeconds;
      if (!pendingSame) {
        finalSpan.textContent = (finalSpan.textContent ? finalSpan.textContent + ' ' : '') + text;
      }
      const box = q('#ws-transcript-box');
      if (box) box.scrollTop = box.scrollHeight;
    }

    try {
      const res = await Api.submitWorldStageSpeech(session._id, {
        text,
        audioDurationSeconds,
        measuredDuration,
      });
      if (epoch !== WSState.epoch) return false;
      WSState.activeSession = res.session;
      WSState.pendingSegment = null;
      const pending = q('#ws-pending');
      if (pending) pending.hidden = true;
      if (res.newReactions && res.newReactions.length > 0) animateAudienceReactions(res.newReactions);
      const stateEl = q('#ws-speech-state');
      if (stateEl) stateEl.textContent = 'Audience engaged';
      return true;
    } catch (err) {
      if (epoch !== WSState.epoch) return false;
      WSState.pendingSegment = { text, audioDurationSeconds, measuredDuration };
      const pending = q('#ws-pending');
      if (pending) pending.hidden = false;
      apiError(err);
      return false;
    } finally {
      WSState.sendingSegment = false;
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  function animateAudienceReactions(reactions) {
    let hasApplause = false;
    reactions.forEach((r) => {
      const bubble = q(`#bubble-${r.memberId}`);
      if (bubble) {
        const positive = r.sentiment === 'positive' || /applaud|clap|cheer/i.test(r.label || '');
        bubble.innerHTML = icon(positive ? 'sparkles' : 'message-circle', 14);
        bubble.hidden = false;
        setTimeout(() => { if (bubble) bubble.hidden = true; }, 3500);
        if (positive) hasApplause = true;
      }
    });
    if (hasApplause) playApplauseSound();

    const sentimentEl = q('#ws-audience-sentiment');
    if (sentimentEl && reactions.length > 0) {
      sentimentEl.innerHTML = `${icon('activity', 16)} ${safe(reactions[0].label || 'Audience reacting')}`;
    }
  }

  function displayAudienceQuestion(question) {
    const container = q('#ws-question-container');
    if (!container) return;
    container.hidden = false;
    container.innerHTML = `
      <div class="ws-question" role="region" aria-label="Audience question">
        <div class="ws-question__head">
          <div class="ws-question__asker">
            ${audienceAvatar(question.askerName, 34)}
            <div>
              <div class="ws-question__name">${safe(question.askerName)} <span class="ws-badge">${safe(question.askerRole)}</span></div>
              <div class="ws-question__meta" id="ws-question-meta" aria-live="polite">Question from the audience</div>
            </div>
          </div>
          <button type="button" class="strip-icon-btn" id="btn-listen-ws-question" aria-label="Listen to the question">${icon('volume-2', 18)}</button>
        </div>
        <p class="ws-question__text" id="ws-question-text">&ldquo;${safe(question.questionText)}&rdquo;</p>
        <form id="ws-answer-form" class="ws-answer-form">
          <label class="sr-only" for="ws-answer-input">Answer the audience question</label>
          <input class="ui-input" id="ws-answer-input" type="text" placeholder="Answer the question out loud, or type here" aria-describedby="ws-question-text">
          <button type="submit" class="ui-btn" id="ws-answer-send">Answer</button>
        </form>
      </div>`;

    const archetypePitches = {
      strict_professor: { pitch: 0.82, rate: 0.92 },
      curious_student: { pitch: 1.22, rate: 1.05 },
      industry_expert: { pitch: 0.92, rate: 0.96 },
      supportive_listener: { pitch: 1.05, rate: 1.0 },
      skeptic: { pitch: 0.88, rate: 0.94 },
      journalist: { pitch: 1.0, rate: 1.04 },
      beginner_listener: { pitch: 1.12, rate: 0.98 },
    };
    const voiceSettings = archetypePitches[question.askerArchetype] || { pitch: 1.0, rate: 0.98 };
    SpeechOutput.speak(question.questionText, voiceSettings);
    q('#btn-listen-ws-question').onclick = () => SpeechOutput.speak(question.questionText, voiceSettings);

    // Announce/focus for assistive tech and keyboard users.
    const qMeta = q('#ws-question-meta');
    if (qMeta) qMeta.textContent = 'Question from ' + question.askerName + ': ' + question.questionText;
    const qInput = q('#ws-answer-input');
    if (qInput) setTimeout(() => { try { qInput.focus({ preventScroll: false }); } catch (_) {} }, 60);

    q('#ws-answer-form').onsubmit = async (e) => {
      e.preventDefault();
      const ansInput = q('#ws-answer-input');
      const answerText = ansInput.value.trim();
      if (!answerText || ansInput.disabled) return;
      ansInput.disabled = true;
      q('#ws-answer-send').disabled = true;
      try {
        const res = await Api.submitWorldStageAnswer(WSState.activeSession._id, { questionId: question.questionId, answerText });
        WSState.activeSession = res.session;
        container.hidden = true;
        container.innerHTML = '';
        toast('Answer acknowledged by the audience.', 'sprout');
      } catch (err) {
        apiError(err);
        ansInput.disabled = false;
        q('#ws-answer-send').disabled = false;
      }
    };
  }

  /* ------------------------- processing and report ------------------------- */
  function finishWorldStageSession() {
    if (WSState.finishing) return;
    WSState.finishing = true;
    cleanupLiveStage();
    WSState.viewState = 'processing';
    renderCurrentScreen();
  }

  function renderProcessingScreen(root) {
    const session = WSState.activeSession || {};
    root.innerHTML = `
      <div class="ws-processing da-world-stage">
        ${PracticeUI.head({ title: 'Scoring your speech', subtitle: 'Ignis is reading your words and delivery.', iconName: 'clipboard-check' })}
        <div class="ui-card ws-processing__card">
          <div class="ws-processing__ignis" aria-hidden="true">${Ignis.render('thinking', 130)}</div>
          <div class="ws-processing__state" id="ws-processing-state" role="status" aria-live="polite">Ignis is thinking…</div>
          <div class="ws-processing__slow" id="ws-slow" hidden>
            <p>This is taking longer than usual. Your speech is safe.</p>
            <button type="button" class="ui-btn ui-btn--secondary" id="ws-retry-slow">Retry</button>
          </div>
          <div class="ws-processing__error practice-error" id="ws-end-error" hidden role="alert">
            <div class="practice-error__title">${icon('x', 18)} We could not score your speech</div>
            <div class="practice-error__body">Your transcript and recording are still here. Try again.</div>
            <div class="practice-error__action"><button type="button" class="ui-btn" id="ws-retry-end">Try again</button></div>
          </div>
          <details class="ws-processing__transcript">
            <summary>Your transcript (kept)</summary>
            <div class="ws-transcript">${safe(session.fullTranscript || 'No speech recorded.')}</div>
          </details>
        </div>
      </div>`;

    if (WSState.slowTimer) clearTimeout(WSState.slowTimer);
    WSState.slowTimer = setTimeout(() => {
      const slow = q('#ws-slow');
      if (slow) slow.hidden = false;
      const stateEl = q('#ws-processing-state');
      if (stateEl) stateEl.textContent = 'Still scoring…';
    }, 10000);

    q('#ws-retry-slow').onclick = () => attemptEndSession();
    q('#ws-retry-end').onclick = () => attemptEndSession();
    attemptEndSession();
  }

  async function attemptEndSession() {
    const session = WSState.activeSession;
    if (!session || WSState.ending) return;
    WSState.ending = true;
    const epoch = WSState.epoch;
    const slow = q('#ws-slow');
    const errorBox = q('#ws-end-error');
    if (slow) slow.hidden = true;
    if (errorBox) errorBox.hidden = true;

    try {
      const res = await Api.endWorldStageSession(session._id);
      if (epoch !== WSState.epoch) return;
      if (WSState.slowTimer) clearTimeout(WSState.slowTimer);
      WSState.activeSession = res.session;
      WSState.evaluation = res.evaluation;
      WSState.viewState = 'report';
      if (res.xpAwarded) {
        addStudentXP(res.xpAwarded);
        toast(`+${res.xpAwarded} XP for your stage presentation.`, 'sprout');
      }
      renderCurrentScreen();
    } catch (err) {
      if (epoch !== WSState.epoch) return;
      apiError(err);
      if (errorBox) errorBox.hidden = false;
      const stateEl = q('#ws-processing-state');
      if (stateEl) stateEl.textContent = 'We could not score your speech yet.';
    } finally {
      WSState.ending = false;
    }
  }

  async function openSpeechReport(sessionId) {
    const root = q('#ws-container') || q('#view-inner');
    root.innerHTML = `
      <div class="lg-loader" role="status" aria-live="polite">
        <div class="lg-dots" aria-hidden="true"><span class="lg-dots__dot"></span><span class="lg-dots__dot"></span><span class="lg-dots__dot"></span></div>
        <span class="lg-loader__label">Loading your stage report</span>
      </div>`;
    try {
      const res = await Api.getWorldStageReport(sessionId);
      WSState.activeSession = res.session;
      WSState.selectedStage = res.stage;
      WSState.evaluation = res.evaluation;
      WSState.viewState = 'report';
      renderCurrentScreen();
    } catch (err) {
      apiError(err);
      WSState.viewState = 'hub';
      renderCurrentScreen();
    }
  }

  function dimensionRows(dims) {
    return `
      <div class="ws-dimensions">
        ${DIMENSIONS.map((d) => {
          const value = dims[d.key] || 0;
          const pct = Math.max(0, Math.min(100, Math.round((value / d.max) * 100)));
          return `
            <div class="ws-dimension">
              <div class="ws-dimension__head"><span>${safe(d.label)} <span class="ws-dimension__weight">(${d.max}%)</span></span><b class="num">${value}/${d.max}</b></div>
              <div class="ui-progress" role="progressbar" aria-label="${safe(d.label)}" aria-valuemin="0" aria-valuemax="${d.max}" aria-valuenow="${value}">
                <div class="ui-progress__fill" style="--pct: ${pct}"></div>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  function reportSection(title, subtitle, body, open) {
    return `
      <details class="ws-report-section" ${open ? 'open' : ''}>
        <summary>
          <span class="ws-report-section__title">${safe(title)}</span>
          ${subtitle ? `<span class="ws-report-section__sub">${safe(subtitle)}</span>` : ''}
          ${icon('chevron-right', 18)}
        </summary>
        <div class="ws-report-section__body">${body}</div>
      </details>`;
  }

  function renderReportScreen(root) {
    const session = WSState.activeSession;
    const stage = WSState.selectedStage || { name: session?.stageName || 'Stage' };
    const ev = WSState.evaluation || session?.evaluation;

    if (!ev) {
      root.innerHTML = `
        <div class="ws-page da-world-stage">
          ${PracticeUI.error({
            title: 'No report found for this session',
            body: 'Open a finished speech from your history.',
            retry: '<button type="button" class="ui-btn ui-btn--secondary" id="ws-report-hub">Back to World Stage</button>',
          })}
        </div>`;
      q('#ws-report-hub').onclick = () => { WSState.viewState = 'hub'; renderCurrentScreen(); };
      return;
    }

    const overall = ev.overallScore || 0;
    const grade = overall >= 85 ? 'Distinguished' : overall >= 70 ? 'Proficient' : overall >= 50 ? 'Developing' : 'Needs practice';
    const dims = ev.dimensionScores || {};
    const delivery = ev.deliveryMetrics || {};
    const strengths = ev.strengths || [];
    const improvements = ev.weaknesses || [];
    const priority = improvements[0] || 'Pause between your key points so each idea lands.';
    const approval = delivery.audienceApprovalRate;

    root.innerHTML = `
      <div class="ws-page ws-report da-world-stage">
        <div class="ws-report__top">
          <button type="button" class="practice-back" id="btn-rep-hub">${icon('chevron-right', 16)}<span>World Stage</span></button>
          <div class="ws-report__actions">
            <button type="button" class="ui-btn ui-btn--secondary" id="btn-rep-retry">${icon('refresh', 18)} Try again</button>
            <button type="button" class="ui-btn" id="btn-rep-another">Next ${icon('arrow-right', 18)}</button>
          </div>
        </div>

        <div class="practice-head">
          <div class="practice-head__titles">
            <h1 class="practice-head__title">Speech report</h1>
            <p class="practice-head__sub">${safe(stage.name)} &middot; Topic: ${safe(session.topic)}</p>
          </div>
          <span class="practice-head__icon" aria-hidden="true">${icon('trophy', 24)}</span>
        </div>

        <section class="ws-report-hero" aria-labelledby="ws-overall-title">
          <div class="ui-card ws-report-score">
            <h2 class="ws-report-score__title" id="ws-overall-title">Overall result</h2>
            <div class="ws-report-score__value"><span class="num" id="ws-report-overall-score">0</span><span class="ws-report-score__max">/100</span></div>
            <div class="ws-report-score__grade">${safe(grade)} speaker</div>
            ${approval !== undefined ? `<div class="ws-report-score__meta">Audience approval: <b>${approval}%</b></div>` : ''}
          </div>
          <div class="ui-card ws-report-side">
            <div class="ws-report-ignis" aria-hidden="true">${Ignis.render(overall >= 70 ? 'cheering' : 'encouraging', 104)}</div>
            <div class="ws-report-priority">
              <h2 class="ws-report-priority__title">${icon('target', 18)} Priority improvement</h2>
              <p class="ws-report-priority__text">${safe(priority)}</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="ws-strengths-title">
          <h2 class="ws-section-title" id="ws-strengths-title">What worked</h2>
          ${strengths.length
            ? `<ul class="ws-list">${strengths.slice(0, 4).map((s) => `<li>${icon('check', 16)} <span>${safe(s)}</span></li>`).join('')}</ul>`
            : `<p class="ws-muted">Keep speaking: your strengths appear here as you practice.</p>`}
        </section>

        ${reportSection('Scores by category', '8 dimensions, 95 points total (8 weighted categories)', dimensionRows(dims), true)}

        ${reportSection('Delivery', delivery.isMeasured ? 'Measured from your audio' : 'Estimated from your transcript', `
          <div class="ws-metrics">
            <div class="ws-metric"><span class="ws-metric__value num">${delivery.measuredWpm || 0} <small>WPM</small></span><span class="ws-metric__label">Speaking cadence</span><span class="ws-metric__hint">Optimal 120-160 WPM</span></div>
            <div class="ws-metric"><span class="ws-metric__value num">${delivery.speechDurationSeconds || 0}s</span><span class="ws-metric__label">Speaking time</span><span class="ws-metric__hint">${session.speechSegments?.length || 1} segment(s)</span></div>
            <div class="ws-metric"><span class="ws-metric__value num">${delivery.fillerCount || 0}</span><span class="ws-metric__label">Filler words</span><span class="ws-metric__hint">${delivery.fillerWordsDetected?.length ? safe(delivery.fillerWordsDetected.join(', ')) : 'Clean delivery'}</span></div>
          </div>`)}

        ${reportSection('Every improvement note', `${improvements.length} note${improvements.length === 1 ? '' : 's'}`, improvements.length
          ? `<ul class="ws-list ws-list--warn">${improvements.map((w) => `<li>${icon('triangle-alert', 16)} <span>${safe(w)}</span></li>`).join('')}</ul>`
          : '<p class="ws-muted">No specific weaknesses were flagged.</p>')}

        ${reportSection('Grammar corrections', `${(ev.grammarCorrections || []).length} correction(s)`, (ev.grammarCorrections || []).length
          ? `<div class="ws-corrections">${ev.grammarCorrections.map((g) => `
              <div class="ws-correction">
                <div><b>Spoken:</b> &ldquo;${safe(g.original)}&rdquo;</div>
                <div class="ws-correction__fix"><b>Correction:</b> &ldquo;${safe(g.corrected)}&rdquo;</div>
                <div class="ws-correction__why">${safe(g.explanation)}</div>
              </div>`).join('')}</div>`
          : '<p class="ws-muted">No prominent grammatical mistakes detected.</p>')}

        ${reportSection('Vocabulary upgrades', `${(ev.vocabularyAlternatives || []).length} upgrade(s)`, (ev.vocabularyAlternatives || []).length
          ? `<div class="ws-corrections">${ev.vocabularyAlternatives.map((v) => `
              <div class="ws-correction">
                <div><b>Instead of:</b> &ldquo;${safe(v.original)}&rdquo;</div>
                <div class="ws-correction__fix"><b>Elevate to:</b> ${safe(v.elevated)}</div>
                <div class="ws-correction__why">${safe(v.context)}</div>
              </div>`).join('')}</div>`
          : '<p class="ws-muted">Solid vocabulary selection throughout your talk.</p>')}

        ${reportSection('Progress and exercises', 'Where you are heading', `
          <p><b>History:</b> ${safe(ev.pastComparison?.comment || 'First presentation recorded.')}</p>
          <div class="ws-label">Recommended drills</div>
          <ul class="ws-list">${(ev.suggestedExercises || ['Practice vocal pausing drills.']).map((ex) => `<li>${icon('target', 16)} <span>${safe(ex)}</span></li>`).join('')}</ul>`)}

        ${reportSection('Full transcript', `${(session.fullTranscript || '').split(/\s+/).filter(Boolean).length} words`, `
          <div class="ws-transcript ws-transcript--static">${safe(session.fullTranscript || 'No speech recorded.')}</div>
          <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="btn-listen-full-transcript">${icon('volume-2', 18)} Listen to speech</button>`)}

        <div class="ws-report__foot">
          <button type="button" class="ui-btn ui-btn--secondary" id="btn-rep-retry-2">Try again</button>
          <button type="button" class="ui-btn" id="btn-rep-another-2">Next</button>
        </div>
      </div>`;

    const back = () => { WSState.viewState = 'hub'; renderCurrentScreen(); };
    q('#btn-rep-hub').onclick = back;
    q('#btn-rep-another').onclick = back;
    q('#btn-rep-another-2').onclick = back;
    const retry = () => openSetup(stage);
    q('#btn-rep-retry').onclick = retry;
    q('#btn-rep-retry-2').onclick = retry;
    q('#btn-listen-full-transcript').onclick = () => SpeechOutput.speak(session.fullTranscript);

    // Score count-up, skipped when the reader prefers reduced motion.
    const scoreNumEl = q('#ws-report-overall-score');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (scoreNumEl) {
      if (reduce || overall === 0) {
        scoreNumEl.textContent = overall;
      } else {
        let cur = 0;
        const countInterval = setInterval(() => {
          cur += Math.ceil((overall - cur) / 6) || 1;
          if (cur >= overall) { cur = overall; clearInterval(countInterval); }
          scoreNumEl.textContent = cur;
        }, 40);
      }
    }
  }

  /* --------------------------------- cleanup ------------------------------- */
  function cleanupPrepare() {
    if (WSState.prepareTimer) {
      clearInterval(WSState.prepareTimer);
      WSState.prepareTimer = null;
    }
    if (typeof MicUI !== 'undefined') MicUI.stopWaveform();
  }

  function cleanupLiveStage() {
    WSState.epoch += 1;
    if (WSState.timerInterval) {
      clearInterval(WSState.timerInterval);
      WSState.timerInterval = null;
    }
    if (WSState.slowTimer) {
      clearTimeout(WSState.slowTimer);
      WSState.slowTimer = null;
    }
    if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) SpeechInput.stop();
    if (typeof MicUI !== 'undefined') MicUI.stopWaveform();
    if (typeof SpeechOutput !== 'undefined') SpeechOutput.stop();
    WSState.isPaused = false;
    WSState.sendingSegment = false;
  }

  // Called by setView whenever the user leaves this screen.
  window.WorldStageCleanup = function () {
    cleanupPrepare();
    cleanupLiveStage();
  };
})();
