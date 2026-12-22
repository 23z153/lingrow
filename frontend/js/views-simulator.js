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
    lastTranscript: '',
    recordStartTime: 0,
    recordedDurationSeconds: 0,
    timerInterval: null,
    remainingSeconds: 600,
    hintOpen: false,
    currentHint: null,
  };

  /**
   * Main Simulator view router
   */
  VIEW_RENDERERS['simulator'] = async function (root) {
    root.innerHTML = `
      <div class="col gap-lg" id="sim-container">
        <div class="loading-state" style="padding:48px;text-align:center">
          <div class="spinner" style="margin:0 auto 16px"></div>
          <div style="font-size:14px;color:var(--cream-dim)">Initializing Real-World Communication Simulator...</div>
        </div>
      </div>
    `;

    try {
      await loadInitialData();
      renderCurrentScreen();
    } catch (err) {
      console.error('[simulator] Failed to initialize:', err);
      root.innerHTML = `
        <div class="error-box" style="margin:24px 0">
          Failed to load simulator: ${esc(err.message || 'Unknown error')}.
          <button class="ui-btn ui-btn--sm" style="margin-top:12px" onclick="VIEW_RENDERERS['simulator']($('#view-inner'))">Retry</button>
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
        <div class="practice-head">
          <div class="practice-head__titles">
            <h1 class="practice-head__title">Communication simulator</h1>
            <div class="practice-head__fantasy">AI Real-World Communication</div>
            <p class="practice-head__sub">Practise interviews, workplace meetings, travel, emergencies and negotiations with adaptive AI characters.</p>
          </div>
          <span class="practice-head__icon" aria-hidden="true">${lucide('briefcase', 24)}</span>
        </div>

        <!-- Hero Introduction Banner -->
        <div class="sim-hero card">
          <div class="sim-hero-content">
            <div class="sim-hero-mascot" aria-hidden="true">${typeof Ignis !== 'undefined' ? Ignis.render('idle', 96) : ''}</div>
            <h2 class="sim-hero-title">Your AI conversation partner</h2>
            <p class="sim-hero-desc">
              Speak or type your answers. The AI character responds, learning mode corrects you after each turn, and the final report scores grammar, vocabulary, clarity and delivery.
            </p>
            <div class="sim-hero-metrics">
              <div class="sim-metric-item">
                <span class="sim-metric-val">${s.totalSessions || 0}</span>
                <span class="sim-metric-lbl">Simulations Done</span>
              </div>
              <div class="sim-metric-sep"></div>
              <div class="sim-metric-item">
                <span class="sim-metric-val" style="color:var(--sprout)">${s.avgScore || 0}%</span>
                <span class="sim-metric-lbl">Average Score</span>
              </div>
              <div class="sim-metric-sep"></div>
              <div class="sim-metric-item">
                <span class="sim-metric-val" style="color:var(--color-reward)">${s.streak || 0} ${lucide('flame', 16)}</span>
                <span class="sim-metric-lbl">Day Streak</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Five Simulation Environments Grid -->
        <div>
          <div class="section-title" style="margin-bottom:12px">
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
          <div class="section-title" style="display:flex;justify-content:space-between;align-items:center">
            <span>${lucide('clock', 16)} Recent Simulations & Replays</span>
            <span style="font-size:12px;color:var(--cream-faint);font-weight:400">${hist.length} total sessions recorded</span>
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
                    <th style="text-align:right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${hist.slice(0, 8).map((session) => `
                    <tr>
                      <td>
                        <div style="font-weight:600;color:var(--color-text)">${esc(session.scenarioTitle || session.scenarioId)}</div>
                        <div style="font-size:12px;color:var(--cream-faint)">with ${esc(session.character?.name || 'AI Specialist')} (${esc(session.character?.role || 'Interviewer')})</div>
                      </td>
                      <td>
                        <span class="pill" style="font-size:11px;text-transform:capitalize">${esc(session.environment)}</span>
                      </td>
                      <td>
                        <span class="pill ${session.feedbackMode === 'learning' ? 'cyan' : 'purple'}" style="font-size:11px">
                          ${session.feedbackMode === 'learning' ? 'Learning' : 'Challenge'}
                        </span>
                      </td>
                      <td>
                        ${session.evaluation?.overallScore !== undefined ? `
                          <span class="pill" style="color:${scoreColor(session.evaluation.overallScore)};font-weight:700">
                            ${session.evaluation.overallScore}/100
                          </span>
                        ` : `<span class="pill coral">Incomplete</span>`}
                      </td>
                      <td style="font-size:12px;color:var(--cream-faint)">${timeAgo(session.createdAt)}</td>
                      <td style="text-align:right">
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
            <div class="empty-state" style="padding:32px 16px;text-align:center">
              ${lucide('message-circle', 16)}
              <div style="font-weight:600">No simulations completed yet</div>
              <div style="font-size:13px;color:var(--cream-dim);margin-top:4px">
                Choose an environment above to start practicing real-world conversations!
              </div>
            </div>
          `}
        </div>
      </div>
    `;

    // Bind environment cards click
    $all2('.btn-open-env, .sim-env-card', root).forEach((el) => {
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

    listContainer.innerHTML = `
      <div style="padding:32px;text-align:center">
        <div class="spinner" style="margin:0 auto 12px"></div>
        <div style="font-size:13px;color:var(--cream-dim)">Loading scenarios for ${esc(SimState.selectedEnv.title)}...</div>
      </div>
    `;

    try {
      const scenarios = await Api.simulationScenarios({ environment: envId });
      SimState.scenarios = scenarios || [];
      renderScenarioCards(listContainer);
    } catch (err) {
      listContainer.innerHTML = `<div class="error-box">Failed to load scenarios: ${esc(err.message)}</div>`;
    }
  }

  function renderScenarioSelect(root) {
    const env = SimState.selectedEnv || { id: 'interview', title: 'Simulation Environment' };

    root.innerHTML = `
      <div class="col gap-md">
        <!-- Breadcrumb & Header -->
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <button class="ui-btn ui-btn--secondary ui-btn--sm" id="btn-back-hub" style="margin-bottom:6px">
              ${lucide('chevron-right', 16)} All Environments
            </button>
            <h2 style="font-size:22px;font-weight:700;margin:0">${esc(env.title)}</h2>
            <div style="font-size:13px;color:var(--cream-dim)">${esc(env.description || '')}</div>
          </div>
        </div>

        ${env.disclaimer ? `
          <div class="warning-box" style="margin:0">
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

    container.innerHTML = SimState.scenarios.map((sc) => `
      <div class="card sim-scenario-card" data-scenario-id="${esc(sc.scenarioId)}">
        <div class="sim-sc-header">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="pill ${levelColor(sc.level)}" style="font-size:11px">${esc(sc.level || 'All Levels')}</span>
            <span class="pill" style="font-size:11px">${lucide('clock', 16)} ${sc.defaultDurationMinutes || 10} min</span>
          </div>
          ${sc.userStats?.completedCount > 0 ? `
            <span class="pill sprout" style="font-size:11px">
              ${lucide('check', 16)} Best: ${sc.userStats.bestScore}%
            </span>
          ` : ''}
        </div>
        <h4 class="sim-sc-title">${esc(sc.title)}</h4>
        <p class="sim-sc-desc">${esc(sc.description)}</p>

        <!-- Characters preview -->
        <div class="sim-sc-characters">
          <span style="font-size:12px;color:var(--cream-faint);font-weight:600">Interviewer:</span>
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
            <div style="font-size:11px;font-weight:700;color:var(--cream-faint);text-transform:uppercase;letter-spacing:0.5px">Goals:</div>
            <ul>
              ${sc.learningObjectives.slice(0, 2).map((obj) => `<li>${esc(obj)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div style="margin-top:auto;padding-top:12px">
          <button class="ui-btn ui-btn--sm btn-configure-scenario" style="width:100%" data-scenario-id="${esc(sc.scenarioId)}">
            Configure & Start ${lucide('play', 16)}
          </button>
        </div>
      </div>
    `).join('');

    $all2('.btn-configure-scenario, .sim-scenario-card', container).forEach((btn) => {
      btn.onclick = (e) => {
        const scId = btn.dataset.scenarioId || btn.closest('.sim-scenario-card')?.dataset.scenarioId;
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
      <div class="modal-backdrop" id="sim-config-modal">
        <div class="modal-card" style="max-width:540px">
          <div class="modal-header">
            <div>
              <div style="font-size:11px;font-weight:700;color:var(--sprout);text-transform:uppercase">Configure Simulation</div>
              <h3 style="font-size:18px;margin:2px 0 0">${esc(sc.title)}</h3>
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
                    <input type="radio" name="sim-char" value="${esc(c.characterId)}" ${i === 0 ? 'checked' : ''} style="display:none">
                    <div style="display:flex;align-items:center;gap:10px">
                      ${avatarHTML(c.name, 36)}
                      <div>
                        <div style="font-weight:700;font-size:14px;color:var(--color-text)">${esc(c.name)}</div>
                        <div style="font-size:12px;color:var(--cream-dim)">${esc(c.role)}</div>
                        <div style="font-size:11px;color:var(--cream-faint);margin-top:2px">${esc(c.personality)}</div>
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
              <div style="font-size:12px;color:var(--cream-faint);margin-top:4px" id="feedback-mode-hint">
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
          <div class="modal-footer" style="display:flex;justify-content:flex-end;gap:8px">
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
      startBtn.innerHTML = `<span class="spinner" style="width:14px;height:14px;margin-right:6px"></span> Launching...`;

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
        <div class="sim-live-top">
          <button type="button" class="practice-back" id="btn-abort-session">
            <span class="icon-flip">${lucide('chevron-right', 16)}</span><span>Exit</span>
          </button>
          <div class="sim-live-who">
            ${avatarHTML(char.name, 36)}
            <div>
              <div class="sim-live-name">${esc(char.name)} <span class="pill">${esc(char.role)}</span></div>
              <div class="sim-live-scenario">${esc(scenario.title)}</div>
            </div>
          </div>
          <div class="sim-live-meta">
            <span class="pill ${session.feedbackMode === 'learning' ? 'cyan' : 'purple'}">${session.feedbackMode === 'learning' ? 'Learning' : 'Challenge'}</span>
            <span class="sim-timer" id="sim-countdown">${lucide('clock', 14)} <span id="timer-display">10:00</span></span>
            <button type="button" class="ui-btn ui-btn--sm" id="btn-finish-simulation">${lucide('check', 16)} Finish</button>
          </div>
        </div>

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
          <div class="sim-input-tools">
            <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="btn-request-hint">${lucide('sparkles', 14)} Hint</button>
            <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="btn-toggle-input-mode">${lucide('pen-line', 14)} <span id="toggle-mode-text">${session.mode === 'voice' ? 'Type instead' : 'Use voice'}</span></button>
            <span class="sim-input-status" id="sim-speech-status" role="status" aria-live="polite">Ready to respond</span>
          </div>

          <div id="sim-voice-controls" class="sim-voice-controls" ${session.mode === 'voice' ? '' : 'hidden'}>
            <div class="sim-voice-row">
              <div class="sim-ignis" id="sim-ignis" aria-hidden="true"></div>
              <div id="sim-mic-mount" class="sim-mic-mount"></div>
            </div>
          </div>

          <form id="sim-text-form" class="sim-text-form" ${session.mode === 'text' ? '' : 'hidden'}>
            <label class="sr-only" for="sim-text-input">Type your simulation response</label>
            <textarea id="sim-text-input" class="field-input" rows="2" placeholder="Type your response… (Enter to send, Shift+Enter for a new line)"></textarea>
            <button type="submit" class="ui-btn" id="btn-send-text">Send ${lucide('arrow-right', 16)}</button>
          </form>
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
    const host = $('#sim-mic-mount');
    if (!host) return;
    const micState = SimState.micState || 'idle';
    host.innerHTML = MicUI.markup(micState, {
      idleLabel: 'Tap the mic to speak',
      resultLabel: 'Ready for another turn',
    });
    host.querySelector('[data-mic-action]')?.addEventListener('click', () => {
      if (SimState.micState === 'recording') stopSimRecording();
      else startSimRecording();
    });
    const ignis = $('#sim-ignis');
    if (ignis) {
      const state = micState === 'recording' ? 'listening' : SimState.sending ? 'thinking' : 'idle';
      ignis.innerHTML = typeof Ignis !== 'undefined' ? Ignis.render(state, 68) : '';
    }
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
        <div class="sim-msg-bubble sim-bubble-ai">
          <div class="sim-thinking">${typeof Ignis !== 'undefined' ? Ignis.render('thinking', 44) : ''}<span>Ignis is thinking…</span></div>
        </div>
      </div>
    `));
    stream.scrollTop = stream.scrollHeight;
  }

  function renderRetryBlock(err) {
    const stream = $('#sim-chat-stream');
    if (!stream || !SimState.pendingTurn) return;
    const existing = document.getElementById('sim-retry-block');
    if (existing) existing.remove();
    stream.appendChild(el(`
      <div class="sim-retry" id="sim-retry-block">
        ${PracticeUI.error({
          title: 'Message not sent',
          body: err.message || 'The AI coach did not respond.',
          retry: '<button type="button" class="ui-btn ui-btn--sm" id="btn-retry-turn">Retry sending</button>',
        })}
      </div>
    `));
    const retry = document.getElementById('btn-retry-turn');
    if (retry) {
      retry.onclick = () => {
        const pending = SimState.pendingTurn;
        if (!pending) return;
        // Drop the optimistic duplicate before re-sending.
        SimState.activeSession.messages.pop();
        document.getElementById('sim-retry-block')?.remove();
        sendTurn(pending.utterance, pending.audioDurationSeconds, pending.measuredDuration);
      };
    }
    stream.scrollTop = stream.scrollHeight;
  }

  async function sendTurn(utterance, audioDurationSeconds = 0, measuredDuration = false) {
    const session = SimState.activeSession;
    if (!session || SimState.sending) return; // block double sends

    SimState.sending = true;
    SimState.pendingTurn = { utterance, audioDurationSeconds, measuredDuration };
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
      renderRetryBlock(err);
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
      if (SimState.sending) return;
      if (confirm('Finish and generate your performance report?')) {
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
    cleanupLiveState();
    const session = SimState.activeSession;
    if (!session) return;

    const root = $('#sim-container') || $('#view-inner');
    root.innerHTML = `
      <div class="card" style="padding:48px;text-align:center">
        <div class="spinner" style="margin:0 auto 16px"></div>
        <h3 style="font-size:18px;margin:0 0 8px">Evaluating Simulation Performance...</h3>
        <p style="color:var(--cream-dim);font-size:13px;max-width:440px;margin:0 auto">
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
      <div class="card" style="padding:48px;text-align:center">
        <div class="spinner" style="margin:0 auto 16px"></div>
        <div style="font-size:14px;color:var(--cream-dim)">Loading session transcript and evaluation report...</div>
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
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <button class="ui-btn ui-btn--secondary ui-btn--sm" id="btn-rep-hub" style="margin-bottom:6px">
              ${lucide('chevron-right', 16)} Simulator Hub
            </button>
            <h2 style="font-size:22px;font-weight:700;margin:0">Simulation Performance Report</h2>
            <div style="font-size:13px;color:var(--cream-dim)">
              ${esc(scenario.title)} &middot; with ${esc(session.character?.name || 'AI Specialist')}
            </div>
          </div>
          <div style="display:flex;gap:8px">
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
          <div class="card sim-score-gauge-card">
            <div class="sim-report-ignis" aria-hidden="true">${typeof Ignis !== 'undefined' ? Ignis.render(overall >= 60 ? 'cheering' : 'encouraging', 110) : ''}</div>
            <div class="sim-gauge-circle" style="border-color:${gradeColor}">
              <div class="sim-gauge-number" style="color:${gradeColor}">${overall}</div>
              <div class="sim-gauge-out">/ 100</div>
            </div>
            <div class="sim-gauge-grade" style="color:${gradeColor}">${grade}</div>
            <div style="font-size:12px;color:var(--cream-faint);margin-top:4px">
              100-Point Weighted Rubric
            </div>
          </div>

          <div class="card col gap-sm">
            <div class="section-title">${lucide('chart-no-axes-column', 16)} Skill Category Breakdown</div>
            <div class="sim-cat-breakdown">
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Grammar Accuracy (20%)</span><b>${cats.grammar || 0}/20</b></div>
                <div class="progress-bar"><div class="progress-fill sprout" style="width:${((cats.grammar || 0) / 20) * 100}%"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Vocabulary Usage (15%)</span><b>${cats.vocabulary || 0}/15</b></div>
                <div class="progress-bar"><div class="progress-fill cyan" style="width:${((cats.vocabulary || 0) / 15) * 100}%"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Sentence Formation (15%)</span><b>${cats.sentenceFormation || 0}/15</b></div>
                <div class="progress-bar"><div class="progress-fill purple" style="width:${((cats.sentenceFormation || 0) / 15) * 100}%"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Communication Clarity (15%)</span><b>${cats.clarity || 0}/15</b></div>
                <div class="progress-bar"><div class="progress-fill amber" style="width:${((cats.clarity || 0) / 15) * 100}%"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Response Relevance (15%)</span><b>${cats.relevance || 0}/15</b></div>
                <div class="progress-bar"><div class="progress-fill cyan" style="width:${((cats.relevance || 0) / 15) * 100}%"></div></div>
              </div>
              <div class="sim-cat-row">
                <div class="sim-cat-header"><span>Fluency & Delivery (20%)</span><b>${cats.fluencyAndDelivery || 0}/20</b></div>
                <div class="progress-bar"><div class="progress-fill sprout" style="width:${((cats.fluencyAndDelivery || 0) / 20) * 100}%"></div></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Verified Speech & Delivery Metrics -->
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <div class="section-title">${lucide('mic', 16)} Speech & Audio Delivery Metrics</div>
            <span class="pill ${delivery.isMeasured ? 'sprout' : 'amber'}" style="font-size:11px">
              ${delivery.isMeasured ? '✓ Verified Audio Measurements' : 'Estimated from Transcript'}
            </span>
          </div>
          <div class="sim-metrics-grid">
            <div class="sim-stat-box">
              <div class="sim-stat-val">${delivery.measuredWpm || 0} <small>WPM</small></div>
              <div class="sim-stat-lbl">Speaking Pace</div>
              <div style="font-size:11px;color:var(--cream-faint);margin-top:2px">${esc(delivery.pauseEstimate || 'Normal rhythm')}</div>
            </div>
            <div class="sim-stat-box">
              <div class="sim-stat-val">${delivery.speechDurationSeconds || 0}s</div>
              <div class="sim-stat-lbl">Total Speaking Time</div>
              <div style="font-size:11px;color:var(--cream-faint);margin-top:2px">${session.messages.filter(m=>m.sender==='student').length} conversation turns</div>
            </div>
            <div class="sim-stat-box">
              <div class="sim-stat-val" style="color:${delivery.fillerCount > 3 ? 'var(--coral)' : 'var(--sprout)'}">
                ${delivery.fillerCount || 0}
              </div>
              <div class="sim-stat-lbl">Filler Words Detected</div>
              <div style="font-size:11px;color:var(--cream-faint);margin-top:2px">
                ${delivery.fillerWordsDetected?.length ? esc(delivery.fillerWordsDetected.join(', ')) : 'None detected!'}
              </div>
            </div>
          </div>
        </div>

        <!-- Strengths & Recommendations -->
        <div class="sim-two-col">
          <div class="card col gap-sm">
            <div class="section-title sprout">${lucide('check', 16)} Strengths</div>
            <ul class="sim-bullet-list">
              ${(ev.strengths || ['Good conversational engagement.']).map((s) => `<li>${esc(s)}</li>`).join('')}
            </ul>
          </div>
          <div class="card col gap-sm">
            <div class="section-title amber">${lucide('sparkles', 16)} Personalized Recommendations</div>
            <ul class="sim-bullet-list">
              ${(ev.personalizedRecommendations || ['Practice regularly to build natural fluency.']).map((r) => `<li>${esc(r)}</li>`).join('')}
            </ul>
          </div>
        </div>

        <!-- Identified Mistakes & Grammar Corrections -->
        ${ev.identifiedMistakes && ev.identifiedMistakes.length > 0 ? `
          <div class="card col gap-sm">
            <div class="section-title coral">${lucide('x', 16)} Identified Grammatical Mistakes & Corrections</div>
            <div class="col gap-xs">
              ${ev.identifiedMistakes.map((m) => `
                <div class="sim-mistake-box">
                  <div style="font-size:13px;color:var(--color-text)"><b>Original:</b> "${esc(m.sentence)}"</div>
                  <div style="font-size:13px;color:var(--sprout);margin-top:2px"><b>Correction:</b> "${esc(m.correction)}"</div>
                  <div style="font-size:12px;color:var(--cream-dim);margin-top:4px">${lucide('circle', 16)} ${esc(m.explanation)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Complete Conversation Replay Accordion -->
        <div class="card col gap-sm">
          <div class="section-title">${lucide('book-text', 16)} Full Conversation Replay</div>
          <div class="sim-replay-stream col gap-xs">
            ${session.messages.map((m) => `
              <div class="sim-replay-item ${m.sender === 'ai' ? 'ai-item' : 'student-item'}">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                  <span style="font-weight:700;font-size:12px">${m.sender === 'ai' ? esc(session.character?.name || 'Interviewer') : 'You'}</span>
                  ${m.sender === 'ai' ? `
                    <button class="icon-btn btn-listen-replay" data-text="${esc(m.text)}">${lucide('volume-2', 16)}</button>
                  ` : ''}
                </div>
                <div style="font-size:13px;color:var(--color-text)">${simSafe(m.text)}</div>
              </div>
            `).join('')}
          </div>
        </div>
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
