/* ==========================================================================
   LinGrow AI — AI Real-World Communication Simulator View
   Implements 5 environments:
     1. AI Job Interview Simulator
     2. AI Office Simulator
     3. AI Travel Companion
     4. AI Emergency Communication (with educational disclaimer)
     5. AI Negotiation Trainer
   Features:
     - Voice & Text multi-turn contextual conversations
     - Learning Mode (real-time feedback) & Challenge Mode
     - 100-point performance evaluation with verified delivery metrics
     - Replay system, history review, XP integration & streak tracking
   ========================================================================== */

(function () {
  window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

  // Simulator view state
  const SimState = {
    viewState: 'hub', // 'hub' | 'select' | 'live' | 'report'
    environments: [],
    scenarios: [],
    stats: null,
    history: [],
    selectedEnv: null,
    selectedScenario: null,
    activeSession: null,
    evaluation: null,
    // Live session runtime
    isRecording: false,
    micState: 'idle', // idle | denied | unsupported | recording | processing | result | retry
    sending: false,
    pendingTurn: null,
    turnAbort: null,
    turnError: null,
    lastTranscript: '',
    recordStartTime: 0,
    recordedDurationSeconds: 0,
    timerInterval: null,
    remainingSeconds: 600,
    hintOpen: false,
    currentHint: null,
    finishing: false,
  };

  /* Presentation-only tier indicator: backend authorization remains authoritative. */
  const SIM_LEVEL_RANKS = { Beginner: 1, Intermediate: 2, Advanced: 3 };
  function simUserLevel() {
    try {
      if (typeof getStudentLevel === 'function' && typeof S !== 'undefined' && S && S.user) {
        return getStudentLevel(S.user);
      }
    } catch (e) { /* fall through to stored level */ }
    return (typeof S !== 'undefined' && S && S.user && S.user.level) || 'Beginner';
  }
  function simTierLocked(scenario) {
    const needed = SIM_LEVEL_RANKS[scenario && scenario.level] || 1;
    const mine = SIM_LEVEL_RANKS[simUserLevel()] || 1;
    return needed > mine;
  }

  /**
   * Main Simulator view router
   */
  VIEW_RENDERERS['simulator'] = async function (root) {
    root.innerHTML = `
      <div class="col gap-lg da-speaking" id="sim-container">
        <div class="loading-state sim-loading-pad">
          <div class="spinner sim-spinner-center"></div>
          <div class="sim-loading-text">Initializing Real-World Communication Simulator...</div>
        </div>
      </div>
    `;

    try {
      await loadInitialData();
      renderCurrentScreen();
    } catch (err) {
      console.error('[simulator] Failed to initialize:', err);
      root.innerHTML = `
        <div class="error-box sim-error-box">
          Failed to load simulator: ${esc(err.message || 'Unknown error')}.
          <button class="ui-btn ui-btn--sm sim-retry-btn" onclick="VIEW_RENDERERS['simulator']($('#view-inner'))">Retry</button>
        </div>
      `;
    }
  };

  async function loadInitialData() {
    const [envs, stats, history] = await Promise.all([
      Api.simulationEnvironments(),
      Api.simulationStats().catch(() => ({ totalSessions: 0, avgScore: 0, envCounts: {} })),
      Api.simulationHistory().catch(() => []),
    ]);

    SimState.environments = envs || [];
    SimState.stats = stats;
    SimState.history = history || [];
  }

  function renderCurrentScreen() {
    const root = $('#sim-container') || $('#view-inner');
    if (!root) return;

    if (SimState.viewState === 'hub') {
      renderHub(root);
    } else if (SimState.viewState === 'select') {
      renderScenarioSelect(root);
    } else if (SimState.viewState === 'live') {
      renderLiveSession(root);
    } else if (SimState.viewState === 'report') {
      renderReportScreen(root);
    }
  }

  // --------------------------------------------------------------------------
  // SCREEN 1: SIMULATOR HUB / DASHBOARD
  // --------------------------------------------------------------------------
  function renderHub(root) {
    const s = SimState.stats || { totalSessions: 0, avgScore: 0, envCounts: {} };
    const hist = SimState.history || [];

    const envThemeIcons = {
      interview: 'bi-person-badge',
      office: 'bi-briefcase',
      travel: 'bi-airplane',
      emergency: 'bi-shield-exclamation',
      negotiation: 'bi-graph-up-arrow',
    };

    const envThemeColors = {
      interview: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(168,85,247,0.1))',
      office: 'linear-gradient(135deg, rgba(14,165,233,0.15), rgba(59,130,246,0.1))',
      travel: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(20,184,166,0.1))',
      emergency: 'linear-gradient(135deg, rgba(239,68,68,0.15), rgba(245,158,11,0.1))',
      negotiation: 'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(217,119,6,0.1))',
    };

    root.innerHTML = `
      <div class="col gap-lg">
        <!-- Hero Introduction Banner -->
        <section class="da-speaking__hero" aria-labelledby="da-speaking-title">
          <div class="da-speaking__hero-main">
            <p class="da-speaking__eyebrow">Speaking Arena</p>
            <h1 class="da-speaking__title" id="da-speaking-title">Communication simulator</h1>
            <p class="da-speaking__sub">Practise interviews, workplace meetings, travel, emergencies and negotiations with adaptive AI characters.</p>
            <p class="da-speaking__hero-desc">
              Speak or type your answers. The AI character responds, learning mode corrects you after each turn, and the final report scores grammar, vocabulary, clarity and delivery.
            </p>
            <div class="da-speaking__hero-chips">
              <span class="da-speaking__hero-chip">${lucide('message-circle', 14)}<span>${s.totalSessions || 0} simulations done</span></span>
              <span class="da-speaking__hero-chip">${lucide('target', 14)}<span>Average score ${s.avgScore || 0}%</span></span>
              <span class="da-speaking__hero-chip">${lucide('flame', 14)}<span>${s.streak || 0}-day streak</span></span>
            </div>
          </div>
          <div class="da-speaking__hero-mascot" aria-hidden="true">${typeof Ignis !== 'undefined' ? Ignis.render('idle', 96) : ''}</div>
        </section>

        <!-- Five Simulation Environments Grid -->
        <div>
          <div class="section-title">
            ${lucide('compass', 16)} Choose Simulation Environment
          </div>
          <div class="sim-env-grid">
            ${SimState.environments.map((env) => `
              <div class="sim-env-card card" data-env="${esc(env.id)}">
                <div class="sim-env-header">
                  <div class="sim-env-icon-box" aria-hidden="true">
                    ${lucide({ interview: 'user-round', office: 'briefcase', travel: 'compass', emergency: 'shield', negotiation: 'chart-no-axes-column' }[env.id] || 'message-circle', 22)}
                  </div>
                  <span class="pill ${env.id === 'emergency' ? 'coral' : 'sprout'}">${esc(env.badge || 'Available')}</span>
                </div>
                <h3 class="sim-env-title">${esc(env.title)}</h3>
                <div class="sim-env-subtitle">${esc(env.subtitle)}</div>
                <p class="sim-env-desc">${esc(env.description)}</p>
                ${env.disclaimer ? `<div class="sim-env-disclaimer">${lucide('circle', 14)} ${esc(env.disclaimer)}</div>` : ''}
                <div class="sim-env-footer">
                  <span class="sim-env-count"><b>${env.scenarioCount || 3}</b> Scenarios</span>
                  <button class="ui-btn ui-btn--sm btn-open-env" data-env="${esc(env.id)}">
                    Explore ${lucide('arrow-right', 16)}
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Recent Simulation History -->
        <div class="card col gap-sm">
          <div class="section-title sim-section-title--split">
            <span>${lucide('clock', 16)} Recent Simulations & Replays</span>
            <span class="sim-history-count">${hist.length} total sessions recorded</span>
          </div>
          ${hist.length > 0 ? `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Scenario & Character</th>
                    <th>Environment</th>
                    <th>Mode</th>
                    <th>Overall Score</th>
                    <th>Date</th>
                    <th class="sim-col-action">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${hist.slice(0, 8).map((session) => `
                    <tr>
                      <td>
                        <div class="sim-session-title">${esc(session.scenarioTitle || session.scenarioId)}</div>
                        <div class="sim-session-meta">with ${esc(session.character?.name || 'AI Specialist')} (${esc(session.character?.role || 'Interviewer')})</div>
                      </td>
                      <td>
                        <span class="pill sim-pill--env">${esc(session.environment)}</span>
                      </td>
                      <td>
                        <span class="pill ${session.feedbackMode === 'learning' ? 'cyan' : 'purple'} sim-pill--sm">
                          ${session.feedbackMode === 'learning' ? 'Learning' : 'Challenge'}
                        </span>
                      </td>
                      <td>
                        ${session.evaluation?.overallScore !== undefined ? `
                          <span class="pill sim-score-pill" style="--score-color: ${scoreColor(session.evaluation.overallScore)}">
                            ${session.evaluation.overallScore}/100
                          </span>
                        ` : `<span class="pill coral">Incomplete</span>`}
                      </td>
                      <td class="sim-session-date">${timeAgo(session.createdAt)}</td>
                      <td class="sim-col-action">
                        <button class="ui-btn ui-btn--secondary ui-btn--sm btn-replay-session" data-session-id="${session._id}">
                          ${lucide('book-text', 16)} Review & Replay
                        </button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `
            <div class="empty-state sim-empty-state">
              ${lucide('message-circle', 16)}
              <div class="sim-empty-title">No simulations completed yet</div>
              <div class="sim-empty-text">
                Choose an environment above to start practicing real-world conversations!
              </div>
            </div>
          `}
        </div>
      </div>
    `;

    // Bind environment cards click (card only: the Explore button bubbles to
    // it; binding both fires openEnvironment twice and races its loader).
    $all2('.sim-env-card', root).forEach((el) => {
      el.onclick = (e) => {
        const envId = el.dataset.env || el.closest('.sim-env-card')?.dataset.env;
        if (envId) {
          openEnvironment(envId);
        }
      };
    });

    // Bind replay buttons
    $all2('.btn-replay-session', root).forEach((btn) => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const sid = btn.dataset.sessionId;
        await openReplaySession(sid);
      };
    });
  }

  // --------------------------------------------------------------------------
  // SCREEN 2: SCENARIO SELECTION & CONFIGURATION
  // --------------------------------------------------------------------------
  async function openEnvironment(envId) {
    SimState.selectedEnv = SimState.environments.find((e) => e.id === envId) || { id: envId, title: envId };
    SimState.viewState = 'select';
    renderCurrentScreen();

    const root = $('#sim-container') || $('#view-inner');
    const listContainer = $('#sim-scenarios-list');
    if (!listContainer) return;

    listContainer.innerHTML = '';
    const loadHandle = Loader.show(listContainer, 'dots', { label: `Loading scenarios for ${SimState.selectedEnv.title}…` });

    try {
      const scenarios = await Api.simulationScenarios({ environment: envId });
      loadHandle.hide();
      SimState.scenarios = scenarios || [];
      renderScenarioCards(listContainer);
    } catch (err) {
      loadHandle.hide();
      listContainer.innerHTML = PracticeUI.error({
        title: 'Could not load scenarios',
        body: err.message || 'The server did not respond.',
        retry: '<button type="button" class="ui-btn ui-btn--sm" id="sim-retry-scenarios">Retry</button>',
      });
      $('#sim-retry-scenarios')?.addEventListener('click', () => openEnvironment(envId));
    }
  }

  function renderScenarioSelect(root) {
    const env = SimState.selectedEnv || { id: 'interview', title: 'Simulation Environment' };

    root.innerHTML = `
      <div class="col gap-md">
        <!-- Breadcrumb & Header -->
        <div class="sim-view-head">
          <div>
            <button class="ui-btn ui-btn--secondary ui-btn--sm sim-back-btn" id="btn-back-hub">
              ${lucide('chevron-right', 16)} All Environments
            </button>
            <h2 class="sim-view-title">${esc(env.title)}</h2>
            <div class="sim-view-sub">${esc(env.description || '')}</div>
          </div>
        </div>

        ${env.disclaimer ? `
          <div class="warning-box sim-warning-box">
            ${lucide('shield', 16)}
            <b>${esc(env.disclaimer)}</b>
          </div>
        ` : ''}

        <!-- Scenarios List Grid -->
        <div id="sim-scenarios-list" class="sim-scenarios-grid"></div>
      </div>
    `;

    $('#btn-back-hub').onclick = () => {
      SimState.viewState = 'hub';
      renderCurrentScreen();
    };
  }

  function renderScenarioCards(container) {
    if (!SimState.scenarios || SimState.scenarios.length === 0) {
      container.innerHTML = `<div class="empty-state">No scenarios found for this environment.</div>`;
      return;
    }

    container.innerHTML = SimState.scenarios.map((sc) => {
      const tierLocked = simTierLocked(sc);
      return `
      <div class="card sim-scenario-card ${tierLocked ? 'is-tier-locked' : ''}" data-scenario-id="${esc(sc.scenarioId)}">
        <div class="sim-sc-header">
          <div class="sim-sc-char-row">
            <span class="pill ${levelColor(sc.level)} sim-pill--sm">${esc(sc.level || 'All Levels')}</span>
            <span class="pill sim-pill--sm">${lucide('clock', 16)} ${sc.defaultDurationMinutes || 10} min</span>
            ${tierLocked ? `<span class="pill coral sim-pill--sm">${lucide('lock', 14)} Requires ${esc(sc.level)}</span>` : ''}
          </div>
          ${sc.userStats?.completedCount > 0 ? `
            <span class="pill sprout sim-pill--sm">
              ${lucide('check', 16)} Best: ${sc.userStats.bestScore}%
            </span>
          ` : ''}
        </div>
        <h4 class="sim-sc-title">${esc(sc.title)}</h4>
        <p class="sim-sc-desc">${esc(sc.description)}</p>

        <!-- Characters preview -->
        <div class="sim-sc-characters">
          <span class="sim-sc-char-label">Interviewer:</span>
          ${(sc.characters || []).map((c) => `
            <div class="sim-character-chip">
              ${avatarHTML(c.name, 22)}
              <span>${esc(c.name)} <small>(${esc(c.role)})</small></span>
            </div>
          `).join('')}
        </div>

        <!-- Learning objectives -->
        ${sc.learningObjectives && sc.learningObjectives.length ? `
          <div class="sim-sc-objectives">
            <div class="sim-sc-goals-label">Goals:</div>
            <ul>
              ${sc.learningObjectives.slice(0, 2).map((obj) => `<li>${esc(obj)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div class="sim-sc-card-foot">
          ${tierLocked
            ? `<span class="sim-sc-locked">${lucide('lock', 14)} Reach ${esc(sc.level)} to unlock</span>`
            : `<button class="ui-btn ui-btn--sm btn-configure-scenario ui-btn--block" data-scenario-id="${esc(sc.scenarioId)}">
            Configure & Start ${lucide('play', 16)}
          </button>`}
        </div>
      </div>
    `;
    }).join('');

    // Card only (button bubbles to it; binding both opened the modal twice).
    $all2('.sim-scenario-card', container).forEach((btn) => {
      btn.onclick = (e) => {
        const card = btn.closest('.sim-scenario-card');
        if (card && card.classList.contains('is-tier-locked')) {
          if (typeof toast === 'function') toast('This scenario is locked at your level.', 'amber');
          return;
        }
        const scId = btn.dataset.scenarioId || card?.dataset.scenarioId;
        if (scId) {
          openConfigModal(scId);
        }
      };
    });
  }

  function openConfigModal(scenarioId) {
    const existing = document.getElementById('sim-config-modal');
    if (existing) existing.remove();

    const sc = SimState.scenarios.find((s) => s.scenarioId === scenarioId);
    if (!sc) return;
    SimState.selectedScenario = sc;

    const modalHTML = `
      <div class="modal-backdrop da-speaking" id="sim-config-modal">
        <div class="modal-card sim-config-modal">
          <div class="modal-header">
            <div>
              <div class="sim-modal-eyebrow">Configure Simulation</div>
              <h3 class="sim-modal-title">${esc(sc.title)}</h3>
            </div>
            <button class="icon-btn" id="modal-close-btn">${lucide('x', 16)}</button>
          </div>
          <div class="modal-body col gap-md">
            <!-- AI Character Selection -->
            <div>
              <label class="field-label">AI Character & Role</label>
              <div class="sim-char-select-grid">
                ${(sc.characters || []).map((c, i) => `
                  <label class="sim-char-option ${i === 0 ? 'selected' : ''}">
                    <input type="radio" class="sim-char-radio" name="sim-char" value="${esc(c.characterId)}" ${i === 0 ? 'checked' : ''}>
                    <div class="sim-char-option__body">
                      ${avatarHTML(c.name, 36)}
                      <div>
                        <div class="sim-char-name">${esc(c.name)}</div>
                        <div class="sim-char-role">${esc(c.role)}</div>
                        <div class="sim-char-personality">${esc(c.personality)}</div>
                      </div>
                    </div>
                  </label>
                `).join('')}
              </div>
            </div>

            <!-- Proficiency Level -->
            <div>
              <label class="field-label">English Proficiency Level</label>
              <div class="segmented-control" id="sim-level-seg">
                <button type="button" class="seg-btn" data-val="Beginner">Beginner</button>
                <button type="button" class="seg-btn active" data-val="Intermediate">Intermediate</button>
                <button type="button" class="seg-btn" data-val="Advanced">Advanced</button>
              </div>
            </div>

            <!-- Feedback Mode -->
            <div>
              <label class="field-label">Feedback Experience</label>
              <div class="segmented-control" id="sim-feedback-seg">
                <button type="button" class="seg-btn active" data-val="learning">
                  ${lucide('sparkles', 16)} Learning Mode (In-turn corrections)
                </button>
                <button type="button" class="seg-btn" data-val="challenge">
                  ${lucide('clock', 16)} Challenge Mode (Real pressure)
                </button>
              </div>
              <div class="sim-field-hint" id="feedback-mode-hint">
                Learning Mode provides sentence corrections and vocabulary upgrades after every turn.
              </div>
            </div>

            <!-- Communication Mode & Duration -->
            <div class="sim-two-col sim-two-col--tight">
              <div>
                <label class="field-label">Interaction Mode</label>
                <select id="sim-mode-select" class="field-select" aria-label="Simulation mode">
                  <option value="voice" selected>Voice (Mic + Audio)</option>
                  <option value="text">Text Only</option>
                </select>
              </div>
              <div>
                <label class="field-label">Duration</label>
                <select id="sim-duration-select" class="field-select" aria-label="Simulation duration">
                  <option value="5">5 Minutes</option>
                  <option value="10" selected>10 Minutes</option>
                  <option value="15">15 Minutes</option>
                </select>
              </div>
            </div>

            <!-- Learning Objective -->
            <div>
              <label class="field-label">Personal Goal / Focus (Optional)</label>
              <input type="text" id="sim-objective-input" class="field-input" placeholder="e.g. Master answering without hesitation..." value="${esc(sc.learningObjectives?.[0] || '')}" / aria-label="Simulation objective">
            </div>
          </div>
          <div class="modal-footer sim-modal-footer">
            <button class="ui-btn ui-btn--secondary" id="modal-cancel-btn">Cancel</button>
            <button class="ui-btn" id="btn-start-simulation">
              Begin Simulation ${lucide('play', 16)}
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(el(modalHTML));

    // Modal event handlers
    const modalEl = $('#sim-config-modal');
    const closeModal = () => modalEl && modalEl.remove();

    $('#modal-close-btn').onclick = closeModal;
    $('#modal-cancel-btn').onclick = closeModal;

    // Segmented controls
    $all2('#sim-level-seg .seg-btn').forEach((b) => {
      b.onclick = () => {
        $all2('#sim-level-seg .seg-btn').forEach((btn) => btn.classList.remove('active'));
        b.classList.add('active');
      };
    });

    $all2('#sim-feedback-seg .seg-btn').forEach((b) => {
      b.onclick = () => {
        $all2('#sim-feedback-seg .seg-btn').forEach((btn) => btn.classList.remove('active'));
        b.classList.add('active');
        const hintEl = $('#feedback-mode-hint');
        if (hintEl) {
          hintEl.textContent = b.dataset.val === 'learning'
            ? 'Learning Mode provides sentence corrections and vocabulary upgrades after every turn.'
            : 'Challenge Mode runs uninterrupted without corrections until the full final evaluation.';
        }
      };
    });

    // Character radio selection
    $all2('.sim-char-option').forEach((label) => {
      label.onclick = () => {
        $all2('.sim-char-option').forEach((l) => l.classList.remove('selected'));
        label.classList.add('selected');
        const input = label.querySelector('input');
        if (input) input.checked = true;
      };
    });

    // Start Simulation handler
    $('#btn-start-simulation').onclick = async () => {
      const charInput = $('input[name="sim-char"]:checked');
      const characterId = charInput ? charInput.value : sc.characters[0]?.characterId;
      const level = $('#sim-level-seg .seg-btn.active')?.dataset.val || 'Intermediate';
      const feedbackMode = $('#sim-feedback-seg .seg-btn.active')?.dataset.val || 'learning';
      const mode = $('#sim-mode-select').value || 'voice';
      const targetDurationMinutes = parseInt($('#sim-duration-select').value, 10) || 10;
      const learningObjective = $('#sim-objective-input').value.trim();

      const startBtn = $('#btn-start-simulation');
      startBtn.disabled = true;
      startBtn.innerHTML = `<span class="spinner sim-spinner--inline"></span> Launching...`;

      try {
        const payload = {
          scenarioId: sc.scenarioId,
          characterId,
          level,
          feedbackMode,
          mode,
          targetDurationMinutes,
          learningObjective,
        };

        const res = await Api.createSimulationSession(payload);
        closeModal();

        SimState.activeSession = res.session;
        SimState.selectedScenario = res.scenario || sc;
        SimState.remainingSeconds = targetDurationMinutes * 60;
        SimState.viewState = 'live';
        renderCurrentScreen();

        // Speak the initial greeting if voice mode
        if (mode === 'voice' && res.initialGreeting?.text) {
          setTimeout(() => {
            SpeechOutput.speak(res.initialGreeting.text);
          }, 400);
        }
      } catch (err) {
        apiError(err);
        startBtn.disabled = false;
        startBtn.textContent = 'Begin Simulation';
      }
    };
  }

  // --------------------------------------------------------------------------
  // SCREEN 3: LIVE INTERACTIVE SIMULATION
  // --------------------------------------------------------------------------
function renderLiveSession(root) {
    const session = SimState.activeSession;
    const scenario = SimState.selectedScenario;
    if (!session || !scenario) {
      SimState.viewState = 'hub';
      renderCurrentScreen();
      return;
    }

    const char = session.character || { name: 'AI Specialist', role: 'Interviewer' };

    root.innerHTML = `
      <div class="sim-live-wrap">
        <section class="da-speaking__partner" aria-label="AI partner">
          <div class="da-speaking__partner-top">
            <button type="button" class="practice-back" id="btn-abort-session">
              <span class="icon-flip">${lucide('chevron-right', 16)}</span><span>Exit</span>
            </button>
            <div class="sim-live-meta">
              <span class="pill ${session.feedbackMode === 'learning' ? 'cyan' : 'purple'}">${session.feedbackMode === 'learning' ? 'Learning' : 'Challenge'}</span>
              <span class="sim-timer" id="sim-countdown">${lucide('clock', 14)} <span id="timer-display">10:00</span></span>
              <button type="button" class="ui-btn ui-btn--sm" id="btn-finish-simulation">${lucide('check', 16)} Finish</button>
            </div>
          </div>
          <div class="sim-live-who">
            ${avatarHTML(char.name, 36)}
            <div>
              <div class="sim-live-name">${esc(char.name)} <span class="pill">${esc(char.role)}</span></div>
              <div class="sim-live-scenario">${esc(scenario.title)}</div>
            </div>
          </div>
        </section>

        ${scenario.environment === 'emergency' ? `<div class="sim-emergency-note">${lucide('shield', 16)} <span><b>Educational drill:</b> this does not connect to real emergency services.</span></div>` : ''}

        <div class="sim-turn card">
          <div class="sim-turn__head">
            <span class="sim-turn__label">Current turn</span>
            <span class="sim-turn__hint" id="sim-turn-count"></span>
          </div>
          <div class="sim-chat-stream" id="sim-chat-stream" aria-live="polite"></div>
          <details class="sim-history" id="sim-history" hidden>
            <summary id="sim-history-summary">Earlier turns</summary>
            <div id="sim-history-body" class="sim-history__body"></div>
          </details>
        </div>

        <div id="sim-hint-drawer" class="sim-hint-drawer" hidden>
          <div class="sim-hint-drawer__head">
            <span class="sim-hint-drawer__title">${lucide('sparkles', 16)} Suggested openers</span>
            <button type="button" class="strip-icon-btn" id="btn-close-hint" aria-label="Close hint">${lucide('x', 16)}</button>
          </div>
          <div id="sim-hint-content"></div>
        </div>

        <div class="sim-input-dock card">
          ${TurnUI.composerHtml({
            mode: session.mode === 'voice' ? 'voice' : 'text',
            voiceId: 'sim-voice-controls',
            formId: 'sim-text-form',
            inputId: 'sim-text-input',
            sendId: 'btn-send-text',
            micMountId: 'sim-mic-mount',
            ignisId: 'sim-ignis',
            toggleId: 'btn-toggle-input-mode',
            toggleLabelId: 'toggle-mode-text',
            hintId: 'btn-request-hint',
            statusId: 'sim-speech-status',
            placeholder: 'Type your response… (Enter to send, Shift+Enter for a new line)',
          })}
        </div>
      </div>
    `;

    startSessionTimer();
    renderChatMessages();
    renderMicControl();
    setupLiveSessionListeners();
  }

  function setSimStatus(text) {
    const el = $('#sim-speech-status');
    if (el) el.textContent = text;
  }

  function startSessionTimer() {
    if (SimState.timerInterval) clearInterval(SimState.timerInterval);

    const updateDisplay = () => {
      const displayEl = $('#timer-display');
      if (!displayEl) return;
      const m = Math.floor(SimState.remainingSeconds / 60);
      const s = SimState.remainingSeconds % 60;
      displayEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    updateDisplay();
    SimState.timerInterval = setInterval(() => {
      // The view may have been replaced (navigation): stop silently.
      if (!document.querySelector('.sim-live-wrap')) {
        cleanupLiveState();
        return;
      }
      if (SimState.remainingSeconds > 0) {
        SimState.remainingSeconds--;
        updateDisplay();
      } else {
        clearInterval(SimState.timerInterval);
        toast('Simulation time ended. Generating your report…', 'amber');
        finishLiveSimulation();
      }
    }, 1000);
  }

  function renderMicControl() {
    TurnUI.mountMic($('#sim-mic-mount'), {
      state: SimState.micState || 'idle',
      ignisHost: $('#sim-ignis'),
      idleLabel: 'Tap the mic to speak',
      resultLabel: 'Ready for another turn',
      onAction: (action) => {
        if (action === 'stop') stopSimRecording();
        else startSimRecording();
      },
    });
  }

  async function startSimRecording() {
    if (SimState.sending) return;
    if (!MicUI.supported()) {
      SimState.micState = 'unsupported';
      renderMicControl();
      return;
    }
    SpeechOutput.stop();
    SimState.recordStartTime = Date.now();
    SimState.lastTranscript = '';
    SimState.micState = 'recording';
    renderMicControl();
    setSimStatus('Listening… tap the mic again to stop');

    const wave = await MicUI.startWaveform($('#sim-mic-mount'));
    if (!wave.ok && wave.reason === 'denied') {
      SimState.micState = 'denied';
      renderMicControl();
      return;
    }

    SpeechInput.start({
      onResult: ({ final, interim }) => {
        SimState.lastTranscript = (final || interim || '').trim();
      },
      onEnd: async (finalText) => {
        const text = (finalText || SimState.lastTranscript || '').trim();
        const durationSec = Math.max(1, (Date.now() - SimState.recordStartTime) / 1000);
        if (!text) {
          SimState.micState = 'retry';
          renderMicControl();
          return;
        }
        SimState.micState = 'processing';
        renderMicControl();
        await sendTurn(text, durationSec, true);
        SimState.micState = 'result';
        renderMicControl();
      },
      onError: (err) => {
        MicUI.stopWaveform();
        SimState.micState = MicUI.classifyError(err);
        renderMicControl();
      },
    });
  }

  function stopSimRecording() {
    SimState.micState = 'processing';
    renderMicControl();
    setSimStatus('Processing your speech…');
    MicUI.stopWaveform();
    if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) SpeechInput.stop();
  }

  function updateSendControls() {
    const sending = !!SimState.sending;
    ['#btn-send-text', '#btn-finish-simulation'].forEach((sel) => {
      const btn = $(sel);
      if (btn) btn.disabled = sending;
    });
    const mic = document.querySelector('[data-mic-action]');
    if (mic) mic.disabled = sending;
  }

  function sanitizeDisplayText(text) {
    // No emoji anywhere, including text returned by the AI or seed data.
    return String(text || '')
      .replace(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  const simSafe = (text) => esc(sanitizeDisplayText(text));

  function messageHtml(m, char) {
    if (m.sender === 'ai') {
      return `
        <div class="sim-msg-row sim-msg-ai">
          <div class="sim-msg-avatar">${avatarHTML(char.name, 30)}</div>
          <div class="sim-msg-bubble sim-bubble-ai">
            <div class="sim-msg-header">
              <b>${esc(char.name)}</b>
              <button type="button" class="icon-btn btn-listen-msg" data-text="${esc(m.text)}" aria-label="Listen to this message">${lucide('volume-2', 15)}</button>
            </div>
            <div class="sim-msg-text">${simSafe(m.text)}</div>
          </div>
        </div>`;
    }
    if (m.sender === 'student') {
      return `
        <div class="sim-msg-row sim-msg-student">
          <div class="sim-msg-bubble sim-bubble-student">
            <div class="sim-msg-header">
              <span class="pill">You</span>
              ${m.audioDurationSeconds > 0 ? `<span class="sim-msg-dur">${lucide('mic', 12)} ${m.audioDurationSeconds.toFixed(1)}s</span>` : ''}
            </div>
            <div class="sim-msg-text">${simSafe(m.text)}</div>
            ${m.feedback && SimState.activeSession.feedbackMode === 'learning' ? `
              <div class="sim-feedback-card">
                <div class="sim-fb-title">${lucide('sparkles', 14)} Learning feedback</div>
                ${m.feedback.correctedSentence && m.feedback.correctedSentence !== m.text ? `
                  <div class="sim-fb-item">
                    <span class="sim-fb-label">Better phrasing:</span>
                    <span class="sim-fb-val sprout">${esc(m.feedback.correctedSentence)}</span>
                  </div>` : ''}
                ${m.feedback.grammarMistakes && m.feedback.grammarMistakes.length ? `
                  <div class="sim-fb-item">
                    <span class="sim-fb-label">Grammar tip:</span>
                    <span class="sim-fb-val coral">${esc(m.feedback.grammarMistakes[0])}</span>
                  </div>` : ''}
                ${m.feedback.vocabularySuggestions && m.feedback.vocabularySuggestions.length ? `
                  <div class="sim-fb-item">
                    <span class="sim-fb-label">Vocabulary:</span>
                    <span class="sim-fb-val">${esc(m.feedback.vocabularySuggestions[0])}</span>
                  </div>` : ''}
              </div>` : ''}
          </div>
          <div class="sim-msg-avatar">${avatarHTML(S.user?.name || 'You', 30)}</div>
        </div>`;
    }
    return '';
  }

  function bindListenButtons(scope) {
    if (!scope) return;
    $all2('.btn-listen-msg', scope).forEach((b) => {
      b.onclick = () => SpeechOutput.speak(b.dataset.text);
    });
  }

  function renderChatMessages() {
    const stream = $('#sim-chat-stream');
    if (!stream) return;

    const msgs = SimState.activeSession?.messages || [];
    const char = SimState.activeSession?.character || { name: 'Interviewer' };

    // One turn per screen: keep the last exchange together - the AI prompt the
    // student answered, the student's reply (with feedback) and the AI's new
    // message. Older turns collapse into "Earlier turns".
    const senders = msgs.map((m) => m.sender);
    const lastStudent = senders.lastIndexOf('student');
    let focusStart = 0;
    if (lastStudent !== -1) {
      const lastAiBefore = senders.slice(0, lastStudent).lastIndexOf('ai');
      focusStart = lastAiBefore > 0 ? lastAiBefore : 0;
    } else {
      const lastAi = senders.lastIndexOf('ai');
      focusStart = lastAi > 0 ? lastAi : 0;
    }
    const focused = msgs.slice(focusStart);
    const earlier = msgs.slice(0, focusStart);

    stream.innerHTML = focused.map((m) => messageHtml(m, char)).join('');
    stream.scrollTop = stream.scrollHeight;

    const history = $('#sim-history');
    const historyBody = $('#sim-history-body');
    if (history && historyBody) {
      history.hidden = earlier.length === 0;
      historyBody.innerHTML = earlier.map((m) => messageHtml(m, char)).join('');
      const summary = $('#sim-history-summary');
      if (summary) summary.textContent = `Earlier turns (${earlier.length})`;
      bindListenButtons(historyBody);
    }

    const studentTurns = msgs.filter((m) => m.sender === 'student').length;
    const countEl = $('#sim-turn-count');
    if (countEl) countEl.textContent = studentTurns ? `${studentTurns} repl${studentTurns === 1 ? 'y' : 'ies'}` : 'The AI speaks first';

    bindListenButtons(stream);

    // A failed turn keeps its retry action visible across re-renders.
    if (SimState.turnError && SimState.pendingTurn) {
      stream.appendChild(el(`
        <div class="sim-retry" id="sim-retry-block">
          ${TurnUI.retry({ title: 'Message not sent', message: SimState.turnError.message || 'The AI coach did not respond.', retryId: 'btn-retry-turn', retryLabel: 'Retry sending' })}
        </div>
      `));
      document.getElementById('btn-retry-turn')?.addEventListener('click', () => {
        const pending = SimState.pendingTurn;
        if (!pending) return;
        SimState.turnError = null;
        // Drop the optimistic duplicate before re-sending.
        SimState.activeSession.messages.pop();
        sendTurn(pending.utterance, pending.audioDurationSeconds, pending.measuredDuration);
      });
      stream.scrollTop = stream.scrollHeight;
    }
  }

  function renderTypingIndicator(show) {
    const stream = $('#sim-chat-stream');
    if (!stream) return;
    const existing = document.getElementById('sim-typing-indicator');
    if (!show) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    stream.appendChild(el(`
      <div class="sim-msg-row sim-msg-ai" id="sim-typing-indicator">
        <div class="sim-msg-avatar">${avatarHTML(SimState.activeSession?.character?.name || 'AI', 30)}</div>
        <div class="sim-msg-bubble sim-bubble-ai">${TurnUI.thinking('Ignis is thinking…')}</div>
      </div>
    `));
    stream.scrollTop = stream.scrollHeight;
  }

  async function sendTurn(utterance, audioDurationSeconds = 0, measuredDuration = false) {
    const session = SimState.activeSession;
    if (!session || SimState.sending) return; // block double sends

    SimState.sending = true;
    SimState.pendingTurn = { utterance, audioDurationSeconds, measuredDuration };
    SimState.turnError = null;
    SimState.turnAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    updateSendControls();

    session.messages.push({
      sender: 'student',
      text: utterance,
      audioDurationSeconds,
      measuredDuration,
      timestamp: new Date(),
    });
    renderChatMessages();
    renderTypingIndicator(true);
    setSimStatus('Ignis is thinking…');

    try {
      const res = await Api.sendSimulationTurn(
        session._id,
        { utterance, audioDurationSeconds, measuredDuration },
        SimState.turnAbort ? { signal: SimState.turnAbort.signal } : undefined
      );
      SimState.activeSession = res.session;
      SimState.pendingTurn = null;
      if (session.mode === 'voice' && res.aiReply?.text) SpeechOutput.speak(res.aiReply.text);
      setSimStatus('Your turn to reply');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setSimStatus('Message not sent - retry');
      SimState.turnError = err;
      if (session.mode !== 'voice') {
        const input = $('#sim-text-input');
        if (input) input.value = utterance; // never lose the answer
      }
    } finally {
      SimState.sending = false;
      SimState.turnAbort = null;
      renderTypingIndicator(false);
      updateSendControls();
      if (document.contains($('#sim-chat-stream'))) renderChatMessages();
    }
  }

  function setupLiveSessionListeners() {
    $('#btn-abort-session').onclick = () => {
      if (confirm('Leave this simulation? Your turns are saved.')) {
        cleanupLiveState();
        SimState.viewState = 'hub';
        renderCurrentScreen();
      }
    };

    $('#btn-finish-simulation').onclick = () => {
      if (SimState.sending || SimState.finishing) return;
      if (confirm('Finish and generate your performance report?')) {
        const btn = $('#btn-finish-simulation');
        if (btn) btn.disabled = true;
        finishLiveSimulation();
      }
    };

    $('#btn-toggle-input-mode').onclick = () => {
      const voice = $('#sim-voice-controls');
      const textForm = $('#sim-text-form');
      const voiceVisible = voice && !voice.hidden;
      if (voiceVisible) {
        if (MicUI) MicUI.stopAll();
        SimState.micState = 'idle';
        if (voice) voice.hidden = true;
        if (textForm) textForm.hidden = false;
        $('#toggle-mode-text').textContent = 'Use voice';
        setSimStatus('Typing mode active');
        $('#sim-text-input')?.focus();
      } else {
        if (textForm) textForm.hidden = true;
        if (voice) voice.hidden = false;
        $('#toggle-mode-text').textContent = 'Type instead';
        setSimStatus('Microphone ready');
        renderMicControl();
      }
    };

    $('#btn-request-hint').onclick = async () => {
      const drawer = $('#sim-hint-drawer');
      const content = $('#sim-hint-content');
      if (!drawer || !content) return;
      drawer.hidden = false;
      content.innerHTML = '<div class="sim-hint-loading">Thinking of suggestions…</div>';
      try {
        const hintData = await Api.getSimulationHint(SimState.activeSession._id);
        content.innerHTML = `
          <div class="sim-hint-tip"><b>Tip:</b> ${esc(hintData.hint)}</div>
          <div class="sim-hint-label">Try starting with:</div>
          <ul class="sim-hint-starters">
            ${(hintData.suggestedStarters || []).map((s) => `<li class="clickable-starter">${esc(s)}</li>`).join('')}
          </ul>`;
        $all2('.clickable-starter', content).forEach((li) => {
          li.onclick = () => {
            const textarea = $('#sim-text-input');
            const textForm = $('#sim-text-form');
            const voice = $('#sim-voice-controls');
            if (textarea) textarea.value = li.textContent.trim() + ' ';
            drawer.hidden = true;
            if (voice) voice.hidden = true;
            if (textForm) textForm.hidden = false;
            $('#toggle-mode-text').textContent = 'Use voice';
            textarea?.focus();
          };
        });
      } catch (err) {
        content.innerHTML = PracticeUI.error({
          title: 'Could not load a hint',
          body: err.message || 'Try again in a moment.',
          retry: '<button type="button" class="ui-btn ui-btn--sm" id="btn-retry-hint">Retry hint</button>',
        });
        $('#btn-retry-hint')?.addEventListener('click', () => $('#btn-request-hint').click());
      }
    };

    $('#btn-close-hint').onclick = () => { $('#sim-hint-drawer').hidden = true; };

    const textInput = $('#sim-text-input');
    if (textInput) {
      textInput.onkeydown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          $('#sim-text-form').dispatchEvent(new Event('submit', { cancelable: true }));
        }
      };
    }

    $('#sim-text-form').onsubmit = async (e) => {
      e.preventDefault();
      if (SimState.sending) return;
      const input = $('#sim-text-input');
      const text = input.value.trim();
      if (!text) return;
      await sendTurn(text, 0, false);
    };
  }

  async function finishLiveSimulation() {
    // /end has no server idempotency guard: only the first activation may call it.
    if (SimState.finishing) return;
    cleanupLiveState();
    SimState.finishing = true;
    const session = SimState.activeSession;
    if (!session) { SimState.finishing = false; return; }

    const root = $('#sim-container') || $('#view-inner');
    root.innerHTML = `
      <div class="card sim-eval-card">
        <div class="spinner sim-spinner-center"></div>
        <h3 class="sim-eval-title">Evaluating Simulation Performance...</h3>
        <p class="sim-eval-text">
          Our AI scoring engine is evaluating your grammar, vocabulary, communication clarity, and speech delivery.
        </p>
      </div>
    `;

    try {
      const res = await Api.endSimulationSession(session._id);
      SimState.activeSession = res.session;
      SimState.evaluation = res.evaluation;
      SimState.viewState = 'report';

      // Update local student XP & topbar
      if (res.xpAwarded) {
        addStudentXP(res.xpAwarded);
        toast(`+${res.xpAwarded} XP awarded for completing simulation!`, 'sprout');
      }

      // TODO (Weak Words Lab Integration): The Communication Simulator evaluates conversational turns,
      // intent relevance, and grammar corrections rather than per-word pronunciation alignment.
      // When word-level pronunciation analysis is added to SimulationSession,
      // send detected mispronunciations to Api.postWeakWordsBulk({ words: mispronouncedList, source: 'simulator' }).

      renderCurrentScreen();
    } catch (err) {
      apiError(err);
      SimState.finishing = false;
      SimState.viewState = 'hub';
      renderCurrentScreen();
    }
  }

  function cleanupLiveState() {
    if (SimState.timerInterval) {
      clearInterval(SimState.timerInterval);
      SimState.timerInterval = null;
    }
    if (SimState.turnAbort) {
      try { SimState.turnAbort.abort(); } catch (_) {}
      SimState.turnAbort = null;
    }
    SimState.sending = false;
    SimState.finishing = false;
    SimState.pendingTurn = null;
    SimState.micState = 'idle';
    if (window.MicUI) window.MicUI.stopAll();
    else if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) SpeechInput.stop();
    SpeechOutput.stop();
  }

  // Called by app.js when leaving any screen, so the mic, the timer and the
  // in-flight turn request never outlive the view.
  window.SimulatorCleanup = cleanupLiveState;

  // --------------------------------------------------------------------------
  // SCREEN 4: PERFORMANCE REPORT & REPLAY
  // --------------------------------------------------------------------------
  async function openReplaySession(sessionId) {
    const root = $('#sim-container') || $('#view-inner');
    root.innerHTML = `
      <div class="card sim-eval-card">
        <div class="spinner sim-spinner-center"></div>
        <div class="sim-loading-text">Loading session transcript and evaluation report...</div>
      </div>
    `;

    try {
      const res = await Api.getSimulationSession(sessionId);
      SimState.activeSession = res.session;
      SimState.selectedScenario = res.scenario;
      SimState.evaluation = res.session.evaluation;
      SimState.viewState = 'report';
      renderCurrentScreen();
    } catch (err) {
      apiError(err);
      SimState.viewState = 'hub';
      renderCurrentScreen();
    }
  }

  function renderReportScreen(root) {
    const session = SimState.activeSession;
    const scenario = SimState.selectedScenario || { title: session?.scenarioTitle || 'Simulation' };
    const ev = SimState.evaluation || session?.evaluation;

    if (!ev) {
      root.innerHTML = `
        <div class="error-box">
          No evaluation report found for this session.
          <button class="ui-btn ui-btn--sm" onclick="SimState.viewState='hub';renderCurrentScreen()">Return to Hub</button>
        </div>
      `;
      return;
    }

    const overall = ev.overallScore || 0;
    const grade = overall >= 85 ? 'Exceptional' : overall >= 70 ? 'Proficient' : overall >= 50 ? 'Developing' : 'Needs Practice';
    const gradeColor = overall >= 85 ? 'var(--sprout)' : overall >= 70 ? 'var(--cyan)' : overall >= 50 ? 'var(--amber)' : 'var(--coral)';
    const cats = ev.categoryScores || {};
    const delivery = ev.deliveryMetrics || {};

    root.innerHTML = `
      <div class="col gap-lg">
        <!-- Top Navigation -->
        <div class="sim-view-head">
          <div>
            <button class="ui-btn ui-btn--secondary ui-btn--sm sim-back-btn" id="btn-rep-hub">
              ${lucide('chevron-right', 16)} Simulator Hub
            </button>
            <h2 class="sim-view-title">Simulation Performance Report</h2>
            <div class="sim-view-sub">
              ${esc(scenario.title)} &middot; with ${esc(session.character?.name || 'AI Specialist')}
            </div>
          </div>
          <div class="sim-actions">
            <button class="ui-btn ui-btn--secondary ui-btn--sm" id="btn-retry-scenario">
              ${lucide('activity', 16)} Retry Scenario
            </button>
            <button class="ui-btn ui-btn--sm" id="btn-next-scenario">
              Next Scenario ${lucide('arrow-right', 16)}
            </button>
          </div>
        </div>

        <!-- Overall Score & Key Takeaways Grid -->
        <div class="sim-report-hero-grid">
          <div class="card sim-score-gauge-card" style="--grade-color: ${gradeColor}">
            <div class="sim-report-ignis" aria-hidden="true">${typeof Ignis !== 'undefined' ? Ignis.render(overall >= 60 ? 'cheering' : 'encouraging', 110) : ''}</div>
            <div class="sim-gauge-circle">
              <div class="sim-gauge-number">${overall}</div>
              <div class="sim-gauge-out">/ 100</div>
            </div>
            <div class="sim-gauge-grade">${grade}</div>
            <div class="sim-gauge-caption">
              100-Point Weighted Rubric
            </div>
          </div>

          <div class="card col gap-sm">
            <div class="section-title">${lucide('chart-no-axes-column', 16)} Skill Category Breakdown</div>
            <div class="sim-cat-breakdown">
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Grammar Accuracy (20%)</span><b>${cats.grammar || 0}/20</b></div>
                <div class="progress-bar"><div class="progress-fill sprout sim-progress-fill" style="--pct: ${((cats.grammar || 0) / 20) * 100}"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Vocabulary Usage (15%)</span><b>${cats.vocabulary || 0}/15</b></div>
                <div class="progress-bar"><div class="progress-fill cyan sim-progress-fill" style="--pct: ${((cats.vocabulary || 0) / 15) * 100}"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Sentence Formation (15%)</span><b>${cats.sentenceFormation || 0}/15</b></div>
                <div class="progress-bar"><div class="progress-fill purple sim-progress-fill" style="--pct: ${((cats.sentenceFormation || 0) / 15) * 100}"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Communication Clarity (15%)</span><b>${cats.clarity || 0}/15</b></div>
                <div class="progress-bar"><div class="progress-fill amber sim-progress-fill" style="--pct: ${((cats.clarity || 0) / 15) * 100}"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Response Relevance (15%)</span><b>${cats.relevance || 0}/15</b></div>
                <div class="progress-bar"><div class="progress-fill cyan sim-progress-fill" style="--pct: ${((cats.relevance || 0) / 15) * 100}"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Fluency & Delivery (20%)</span><b>${cats.fluencyAndDelivery || 0}/20</b></div>
                <div class="progress-bar"><div class="progress-fill sprout sim-progress-fill" style="--pct: ${((cats.fluencyAndDelivery || 0) / 20) * 100}"></div></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Verified Speech & Delivery Metrics -->
        <details class="card sim-report-section">
          <summary class="sim-report-summary">
            <span class="section-title">${lucide('mic', 16)} Speech & Audio Delivery Metrics</span>
            <span class="pill ${delivery.isMeasured ? 'sprout' : 'amber'} sim-pill--sm">
              ${delivery.isMeasured ? '✓ Verified Audio Measurements' : 'Estimated from Transcript'}
            </span>
          </summary>
          <div class="sim-metrics-grid sim-report-section__body">
            <div class="sim-stat-box">
              <div class="sim-stat-val">${delivery.measuredWpm || 0} <small>WPM</small></div>
              <div class="sim-stat-lbl">Speaking Pace</div>
              <div class="sim-stat-caption">${esc(delivery.pauseEstimate || 'Normal rhythm')}</div>
            </div>
            <div class="sim-stat-box">
              <div class="sim-stat-val">${delivery.speechDurationSeconds || 0}s</div>
              <div class="sim-stat-lbl">Total Speaking Time</div>
              <div class="sim-stat-caption">${session.messages.filter(m=>m.sender==='student').length} conversation turns</div>
            </div>
            <div class="sim-stat-box">
              <div class="sim-stat-val sim-stat-val--filler" style="--filler-color: ${delivery.fillerCount > 3 ? 'var(--color-error-text)' : 'var(--color-success)'}">
                ${delivery.fillerCount || 0}
              </div>
              <div class="sim-stat-lbl">Filler Words Detected</div>
              <div class="sim-stat-caption">
                ${delivery.fillerWordsDetected?.length ? esc(delivery.fillerWordsDetected.join(', ')) : 'None detected!'}
              </div>
            </div>
          </div>
        </details>

        <!-- Strengths & Recommendations -->
        <div class="sim-two-col">
          <details class="card sim-report-section">
            <summary class="sim-report-summary">
              <span class="section-title sprout">${lucide('check', 16)} Strengths</span>
            </summary>
            <ul class="sim-bullet-list sim-report-section__body">
              ${(ev.strengths || ['Good conversational engagement.']).map((s) => `<li>${esc(s)}</li>`).join('')}
            </ul>
          </details>
          <details class="card sim-report-section">
            <summary class="sim-report-summary">
              <span class="section-title amber">${lucide('sparkles', 16)} Personalized Recommendations</span>
            </summary>
            <ul class="sim-bullet-list sim-report-section__body">
              ${(ev.personalizedRecommendations || ['Practice regularly to build natural fluency.']).map((r) => `<li>${esc(r)}</li>`).join('')}
            </ul>
          </details>
        </div>

        <!-- Identified Mistakes & Grammar Corrections -->
        ${ev.identifiedMistakes && ev.identifiedMistakes.length > 0 ? `
          <details class="card sim-report-section">
            <summary class="sim-report-summary">
              <span class="section-title coral">${lucide('x', 16)} Identified Grammatical Mistakes & Corrections</span>
            </summary>
            <div class="col gap-xs sim-report-section__body">
              ${ev.identifiedMistakes.map((m) => `
                <div class="sim-mistake-box">
                  <div class="sim-mistake-original"><b>Original:</b> "${esc(m.sentence)}"</div>
                  <div class="sim-mistake-correction"><b>Correction:</b> "${esc(m.correction)}"</div>
                  <div class="sim-mistake-note">${lucide('circle', 16)} ${esc(m.explanation)}</div>
                </div>
              `).join('')}
            </div>
          </details>
        ` : ''}

        <!-- Complete Conversation Replay Accordion -->
        <details class="card sim-report-section">
          <summary class="sim-report-summary">
            <span class="section-title">${lucide('book-text', 16)} Full Conversation Replay</span>
          </summary>
          <div class="sim-replay-stream col gap-xs sim-report-section__body">
            ${session.messages.map((m) => `
              <div class="sim-replay-item ${m.sender === 'ai' ? 'ai-item' : 'student-item'}">
                <div class="sim-replay-head">
                  <span class="sim-replay-speaker">${m.sender === 'ai' ? esc(session.character?.name || 'Interviewer') : 'You'}</span>
                  ${m.sender === 'ai' ? `
                    <button class="icon-btn btn-listen-replay" data-text="${esc(m.text)}">${lucide('volume-2', 16)}</button>
                  ` : ''}
                </div>
                <div class="sim-replay-text">${simSafe(m.text)}</div>
              </div>
            `).join('')}
          </div>
        </details>
      </div>
    `;

    // Listen buttons in replay
    $all2('.btn-listen-replay', root).forEach((b) => {
      b.onclick = () => SpeechOutput.speak(b.dataset.text);
    });

    $('#btn-rep-hub').onclick = () => {
      SimState.viewState = 'hub';
      renderCurrentScreen();
    };

    $('#btn-retry-scenario').onclick = () => {
      openConfigModal(scenario.scenarioId);
    };

    $('#btn-next-scenario').onclick = () => {
      if (ev.suggestedNextScenario?.scenarioId) {
        openConfigModal(ev.suggestedNextScenario.scenarioId);
      } else {
        SimState.viewState = 'hub';
        renderCurrentScreen();
      }
    };
  }
})();
