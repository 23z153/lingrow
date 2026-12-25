/* ==========================================================================
   LinGrow AI — Whispering Grove: Idioms & Phrasal Verbs (Level 4-5)
   Redesigned experience:
     - Minimal grove library with category / type / mastery filters and search
     - 4-stage journey: Discover → Understand → Use → Master
     - Master stage: server-graded recall challenge + SRS status
     - Grove Conversations: optional AI practice (retryable, never fakes a score)
   Performance: local filtering with debounced search, delegated events,
   per-expression detail caching, and AbortController for stale requests.
   ========================================================================== */

window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

function escapeHtml(s) {
  if (typeof s !== 'string') {
    if (s && typeof s === 'object' && s.text) s = s.text;
    else s = String(s ?? '');
  }
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
window.escapeHtml = escapeHtml;

const GROVE_CATEGORIES = [
  'Workplace & Corporate',
  'Campus & Academics',
  'Placement & Interviews',
  'Daily Life & Social',
  'Leadership & Negotiation',
];

const GROVE_STATE_LABELS = {
  new: 'New',
  learning: 'Learning',
  familiar: 'Familiar',
  strong: 'Strong',
  mastered: 'Mastered',
};

const GROVE_CRITERIA_LABELS = {
  meaning: 'Meaning',
  context: 'Context',
  grammar: 'Grammar',
  naturalness: 'Naturalness',
  expressionUse: 'Expression',
};

function groveTypeBadge(type) {
  return type === 'phrasal_verb'
    ? '<span class="grove-badge grove-badge--pv">Phrasal verb</span>'
    : '<span class="grove-badge grove-badge--idiom">Idiom</span>';
}

function groveStateBadge(state) {
  const s = GROVE_STATE_LABELS[state] ? state : 'new';
  return `<span class="grove-state" data-state="${s}"><span class="grove-dot"></span>${GROVE_STATE_LABELS[s]}</span>`;
}

function groveFormatDate(value) {
  if (!value) return 'Not scheduled';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Not scheduled';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function groveReviewIn(value) {
  if (!value) return '';
  const ms = new Date(value).getTime() - Date.now();
  if (Number.isNaN(ms)) return '';
  const days = Math.ceil(ms / 86400000);
  if (days <= 0) return 'due now';
  return days === 1 ? 'in 1 day' : `in ${days} days`;
}

/** Escapes text and wraps the expression (or its first word) in <mark>. */
function groveHighlight(text, expression) {
  const safe = escapeHtml(text || '');
  const expr = String(expression || '').trim();
  if (!expr) return safe;
  for (const variant of [expr, expr.split(' ')[0]]) {
    if (!variant) continue;
    const needle = escapeHtml(variant).toLowerCase();
    const idx = safe.toLowerCase().indexOf(needle);
    if (idx !== -1) {
      return `${safe.slice(0, idx)}<mark>${safe.slice(idx, idx + needle.length)}</mark>${safe.slice(idx + needle.length)}`;
    }
  }
  return safe;
}

function groveSkeleton() {
  return `
    <div class="grove-header">
      <p class="grove-eyebrow">Whispering Grove</p>
      <h1 class="grove-title">Idioms & Phrasal Verbs</h1>
      <p class="grove-subtitle">Learn expressions. Speak naturally.</p>
    </div>
    <div class="grove-grid">
      ${Array.from({ length: 6 })
        .map(
          () => `
        <div class="grove-skeleton" aria-hidden="true">
          <div class="grove-skeleton__line" style="width:55%"></div>
          <div class="grove-skeleton__line" style="width:85%"></div>
          <div class="grove-skeleton__line" style="width:40%"></div>
        </div>`
        )
        .join('')}
    </div>`;
}

VIEW_RENDERERS['idioms'] = async (mount) => {
  const state = {
    loaded: false,
    loadPromise: null,
    expressions: [],
    stats: {},
    filter: { category: 'all', type: 'all', mastery: 'all', search: '' },
    player: null,
    searchTimer: null,
    detailsCache: new Map(),
    dirty: false,
  };
  let _idiomGen = 0;
  const _nextIdiomGen = () => { _idiomGen += 1; return _idiomGen; };
  const _isIdiomCurrent = (gen) => gen === _idiomGen && root.isConnected;
  const _announce = (msg) => { const el = root.querySelector('#grove-live'); if (el) el.textContent = msg; };

  mount.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'grove-app da-idioms';
  root.innerHTML = `
    <div id="grove-shell">${groveSkeleton()}</div>
    <div id="grove-player-slot" hidden></div>
    <span id="grove-live" class="da-idioms-sr-only" aria-live="polite" aria-atomic="true"></span>
  `;
  mount.appendChild(root);

  const getShell = () => root.querySelector('#grove-shell');
  const getSlot = () => root.querySelector('#grove-player-slot');

  /* ------------------------------------------------------------------ data */
  function loadData(force = false) {
    if (state.loadPromise) return state.loadPromise;
    if (state.loaded && !force) return Promise.resolve();

    const _loadGen = _nextIdiomGen();
    state.loadPromise = Promise.all([
      Api.getIdiomsSummary(),
      Api.getIdiomsStats().catch(() => ({})),
    ])
      .then(([summary, stats]) => {
        if (!_isIdiomCurrent(_loadGen)) return;
        state.expressions = Array.isArray(summary) ? summary : [];
        state.stats = stats && typeof stats === 'object' ? stats : {};
        state.loaded = true;
        renderShell();
      })
      .catch((err) => {
        if (!_isIdiomCurrent(_loadGen)) return;
        const shell = getShell();
        if (shell) {
          shell.innerHTML = `
            <div class="grove-empty">
              <div class="grove-empty__icon">${lucide('book-open', 26)}</div>
              <div class="grove-empty__title">The Grove is quiet right now</div>
              <div class="grove-empty__sub">${escapeHtml(err.message || 'Could not load expressions.')}</div>
              <div style="margin-top:12px"><button class="ui-btn ui-btn--sm" id="grove-reload">Try again</button></div>
            </div>`;
          root.querySelector('#grove-reload')?.addEventListener('click', () => loadData(true));
        }
      })
      .finally(() => {
        state.loadPromise = null;
      });

    return state.loadPromise;
  }

  /* ---------------------------------------------------------------- shell */
  function headerHtml() {
    const s = state.stats || {};
    const st = s.states || {};
    const total = s.total || state.expressions.length;
    const mastered = st.mastered || 0;
    const due = s.reviewDue || 0;
    return `
      <header class="grove-header">
        <p class="grove-eyebrow">Whispering Grove</p>
        <h1 class="grove-title">Idioms & Phrasal Verbs</h1>
        <p class="grove-subtitle">Learn expressions. Speak naturally.</p>
        <div class="grove-header__stats">
          <span class="grove-stat grove-stat--leaf">${lucide('leaf', 16)} <b>${mastered}</b> mastered</span>
          <span class="grove-stat">${lucide('book-open', 16)} <b>${total}</b> expressions</span>
          ${due ? `<span class="grove-stat">${lucide('clock', 16)} <b>${due}</b> due for review</span>` : ''}
        </div>
      </header>`;
  }

  function controlsHtml() {
    const f = state.filter;
    const typeOptions = [
      ['all', 'All'],
      ['idiom', 'Idioms'],
      ['phrasal_verb', 'Phrasal verbs'],
    ];
    const masteryOptions = [
      ['all', 'All mastery'],
      ['new', 'New'],
      ['learning', 'Learning'],
      ['familiar', 'Familiar'],
      ['strong', 'Strong'],
      ['mastered', 'Mastered'],
      ['due', 'Due for review'],
    ];
    return `
      <div class="grove-controls">
        <div class="grove-controls__row">
          <div class="grove-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.5" y2="16.5"></line></svg>
            <input class="grove-input" id="grove-search-input" type="search" placeholder="Search expression or meaning…" value="${escapeHtml(f.search)}" aria-label="Search expressions" autocomplete="off">
          </div>
          <div class="grove-seg" role="group" aria-label="Expression type">
            ${typeOptions.map(([v, l]) => `<button type="button" data-filter="type" data-value="${v}" aria-pressed="${f.type === v}">${l}</button>`).join('')}
          </div>
          <select class="grove-select" id="grove-mastery-filter" aria-label="Filter by mastery">
            ${masteryOptions.map(([v, l]) => `<option value="${v}" ${f.mastery === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
        <div class="grove-chips" role="group" aria-label="Category">
          <button type="button" class="grove-chip" data-filter="category" data-value="all" aria-pressed="${f.category === 'all'}">All</button>
          ${GROVE_CATEGORIES.map((c) => `<button type="button" class="grove-chip" data-filter="category" data-value="${escapeHtml(c)}" aria-pressed="${f.category === c}">${escapeHtml(c)}</button>`).join('')}
        </div>
      </div>`;
  }

  function renderShell() {
    const shell = getShell();
    if (!shell) return;
    shell.innerHTML = `
      ${headerHtml()}
      <div id="grove-controls">${controlsHtml()}</div>
      <div class="grove-spread" style="margin: 4px 2px 8px">
        <span class="grove-count" id="grove-count"></span>
        <span class="grove-count">Tap an expression to begin</span>
      </div>
      <div class="grove-grid" id="grove-grid"></div>`;
    renderGrid();
  }

  function filteredExpressions() {
    const f = state.filter;
    const now = Date.now();
    return state.expressions.filter((item) => {
      if (f.type !== 'all' && item.type !== f.type) return false;
      if (f.category !== 'all' && item.category !== f.category) return false;

      const st = item.userProgress?.state || 'new';
      if (f.mastery === 'due') {
        const dueAt = item.userProgress?.nextReviewDate ? new Date(item.userProgress.nextReviewDate).getTime() : null;
        if (!dueAt || dueAt > now) return false;
      } else if (f.mastery !== 'all' && st !== f.mastery) {
        return false;
      }

      if (f.search) {
        const q = f.search.toLowerCase();
        const haystack = `${item.expression || ''} ${item.meaning || ''} ${item.category || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function cardHtml(item) {
    const st = item.userProgress?.state || 'new';
    const due = item.userProgress?.nextReviewDate && new Date(item.userProgress.nextReviewDate).getTime() <= Date.now();
    return `
      <button type="button" class="grove-card" data-state="${st}" data-action="open" data-id="${item._id}">
        <span class="grove-card__head">
          ${groveTypeBadge(item.type)}
          ${groveStateBadge(st)}
        </span>
        <span class="grove-card__expr">${escapeHtml(item.expression)}</span>
        <span class="grove-card__meaning">${escapeHtml(item.meaning || '')}</span>
        <span class="grove-card__meta">
          <span class="grove-badge">${escapeHtml(item.category || 'General')}</span>
          ${item.type === 'phrasal_verb' && item.baseVerb ? `<span class="grove-badge">base: ${escapeHtml(item.baseVerb)}</span>` : ''}
          ${due ? '<span class="grove-badge grove-badge--due">Review due</span>' : ''}
        </span>
      </button>`;
  }

  function renderGrid() {
    const grid = root.querySelector('#grove-grid');
    if (!grid) return;
    const items = filteredExpressions();
    grid.innerHTML = items.length
      ? items.map(cardHtml).join('')
      : `
        <div class="grove-empty" style="grid-column: 1 / -1">
          <div class="grove-empty__icon">${typeof Ignis !== 'undefined' ? Ignis.render('empty', 84) : lucide('search', 26)}</div>
          <div class="grove-empty__title">No expressions match</div>
          <div class="grove-empty__sub">Try a different search or filter.</div>
          <div style="margin-top:12px"><button class="ui-btn ui-btn--secondary ui-btn--sm" id="grove-reset-filters">Reset filters</button></div>
        </div>`;
    const count = root.querySelector('#grove-count');
    if (count) count.textContent = `${items.length} expression${items.length === 1 ? '' : 's'}`;
    root.querySelector('#grove-reset-filters')?.addEventListener('click', () => {
      state.filter = { category: 'all', type: 'all', mastery: 'all', search: '' };
      const controls = root.querySelector('#grove-controls');
      if (controls) controls.innerHTML = controlsHtml();
      renderGrid();
    });
  }

  /* --------------------------------------------------------- delegated events */
  root.addEventListener('click', (e) => {
    const filterBtn = e.target.closest('[data-filter]');
    if (filterBtn) {
      const key = filterBtn.getAttribute('data-filter');
      const value = filterBtn.getAttribute('data-value');
      if (key && value !== null) {
        state.filter[key] = value;
        const controls = root.querySelector('#grove-controls');
        if (controls) controls.innerHTML = controlsHtml();
        renderGrid();
      }
      return;
    }
    const openBtn = e.target.closest('[data-action="open"]');
    if (openBtn) openExpression(openBtn.getAttribute('data-id'));
  });

  root.addEventListener('input', (e) => {
    if (e.target.id === 'grove-search-input') {
      const value = e.target.value;
      clearTimeout(state.searchTimer);
      state.searchTimer = setTimeout(() => {
        state.filter.search = value;
        renderGrid();
      }, 180);
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.id === 'grove-mastery-filter') {
      state.filter.mastery = e.target.value;
      renderGrid();
    }
  });

  /* ---------------------------------------------------------------- player */
  function showPlayer() {
    const shell = getShell();
    const slot = getSlot();
    if (shell) shell.hidden = true;
    if (slot) slot.hidden = false;
  }

  function showShell() {
    const shell = getShell();
    const slot = getSlot();
    if (slot) slot.hidden = true;
    if (shell) shell.hidden = false;
  }

  function closePlayer() {
    const p = state.player;
    if (p) {
      if (p.abort) p.abort.abort();
      if (p.convoAbort) p.convoAbort.abort();
    }
    if (typeof SpeechInput !== 'undefined' && SpeechInput.listening) SpeechInput.stop();
    state.player = null;
    const slot = getSlot();
    if (slot) slot.innerHTML = '';
    showShell();
    if (state.dirty) {
      state.dirty = false;
      loadData(true).then(() => {
        if (!root.isConnected) return;
        if (!state.player) renderShell();
      });
    }
  }

  function applyProgressToCaches(id, progress) {
    const cached = state.detailsCache.get(id);
    if (cached) cached.progress = progress;
    const item = state.expressions.find((x) => x._id === id);
    if (item) {
      item.userProgress = {
        ...(item.userProgress || {}),
        mastery: progress.mastery,
        state: progress.state,
        nextReviewDate: progress.nextReviewDate,
      };
    }
  }

  async function openExpression(id) {
    const previous = state.player;
    if (previous) {
      if (previous.abort) previous.abort.abort();
      if (previous.convoAbort) previous.convoAbort.abort();
    }

    const controller = new AbortController();
    const player = {
      id,
      abort: controller,
      convoAbort: null,
      data: null,
      progress: null,
      stage: 1,
      view: 'stages',
      stage2Result: null,
      selectedOption: null,
      stage2Busy: false,
      stage3Result: null,
      stage3Busy: false,
      stage3Error: null,
      fill: '',
      rewriteDraft: '',
      transcript: '',
      listening: false,
      review: null,
      reviewLoading: false,
      reviewError: null,
      reviewSelected: null,
      reviewResult: null,
      reviewSubmitting: false,
      convo: {
        loaded: false,
        loading: false,
        scenarios: [],
        scenarioId: null,
        draft: '',
        lastReply: '',
        submitting: false,
        result: null,
        error: null,
      },
    };
    state.player = player;
    showPlayer();

    const slot = getSlot();
    const cached = state.detailsCache.get(id);
    if (cached) {
      player.data = cached.data;
      player.progress = cached.progress;
      renderPlayer();
      return;
    }

    if (slot) slot.innerHTML = `<div class="grove-loading" style="justify-content:center;padding:60px 0"><span class="grove-spinner"></span>Opening the Grove…</div>`;

    try {
      const res = await Api.getIdiomDetails(id, { signal: controller.signal });
      if (state.player !== player || controller.signal.aborted) return;
      player.data = res.expression;
      player.progress = res.progress || {};
      state.detailsCache.set(id, { data: player.data, progress: player.progress });
      renderPlayer();
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (state.player !== player) return;
      if (slot) {
        slot.innerHTML = `
          <div class="grove-empty" style="margin-top:20px">
            <div class="grove-empty__icon">${lucide('x', 26)}</div>
            <div class="grove-empty__title">Could not open this expression</div>
            <div class="grove-empty__sub">${escapeHtml(err.message || 'Please try again.')}</div>
            <div style="margin-top:12px"><button class="ui-btn ui-btn--sm" id="grove-player-error-back">Back to Grove</button></div>
          </div>`;
        root.querySelector('#grove-player-error-back')?.addEventListener('click', closePlayer);
      }
    }
  }

  function trackerHtml() {
    const p = state.player;
    const prog = p.progress || {};
    const done2 = Boolean(prog.stage2Passed || p.stage2Result?.isCorrect);
    const done3 = Boolean(prog.stage3Passed || p.stage3Result?.isPassed);
    const steps = [
      { n: 1, label: 'Discover', state: p.stage === 1 ? 'current' : 'done' },
      { n: 2, label: 'Understand', state: p.stage === 2 ? 'current' : done2 ? 'done' : 'available' },
      { n: 3, label: 'Use', state: p.stage === 3 ? 'current' : done3 ? 'done' : done2 ? 'available' : 'locked' },
      { n: 4, label: 'Master', state: p.stage === 4 ? 'current' : done3 ? 'available' : 'locked' },
    ];
    return steps
      .map(
        (s) => `
        <button type="button" role="tab" id="grove-tab-${s.n}" aria-selected="${s.state === 'current'}" aria-controls="grove-stage-panel" tabindex="${s.state === 'current' ? '0' : '-1'}" class="grove-step" data-state="${s.state}" data-stage="${s.n}" ${s.state === 'locked' ? 'disabled' : ''}>
          <span class="grove-step__num">${s.state === 'done' ? '✓' : s.n}</span>
          <span class="grove-step__label">${s.label}</span>
        </button>`
      )
      .join('');
  }

  function renderPlayer() {
    const p = state.player;
    const slot = getSlot();
    if (!p || !p.data || !slot) return;

    const d = p.data;
    const prog = p.progress || {};
    const srsState = GROVE_STATE_LABELS[prog.state] ? prog.state : prog.mastery === 'mastered' ? 'mastered' : prog.mastery === 'familiar' ? 'familiar' : 'new';

    slot.innerHTML = `
      <div class="grove-player">
        <div class="grove-player__top">
          <button type="button" class="grove-back" id="grove-back">← Grove</button>
          <div class="grove-row" style="gap:6px">
            ${groveTypeBadge(d.type)}
            <span class="grove-badge">${escapeHtml(d.level)}</span>
            <span class="grove-badge">${escapeHtml(d.category)}</span>
            ${groveStateBadge(srsState)}
            ${
              p.view === 'stages'
                ? `<button type="button" class="ui-btn ui-btn--reward ui-btn--sm" id="grove-open-convo">${lucide('message-circle', 16)} Conversation practice</button>`
                : ''
            }
          </div>
        </div>
        ${
          p.view === 'conversation'
            ? renderConversation()
            : `
          <div class="grove-tracker" role="tablist" aria-label="Learning stages">${trackerHtml()}</div>
          <div role="tabpanel" id="grove-stage-panel" aria-labelledby="grove-tab-${p.stage}" tabindex="0">${renderStage()}</div>
        `
        }
      </div>`;

    attachPlayerEvents();
  }

  function renderStage() {
    const p = state.player;
    if (p.stage === 1) return renderStage1();
    if (p.stage === 2) return renderStage2();
    if (p.stage === 3) return renderStage3();
    return renderStage4();
  }

  function stageHead(kicker, title) {
    return `
      <div class="grove-stage-head">
        <div class="grove-stage-kicker">${kicker}</div>
        <h2 class="grove-stage-title">${title}</h2>
      </div>`;
  }

  /* ------------------------------------------------------- Stage 1: Discover */
  function renderStage1() {
    const p = state.player;
    const d = p.data;
    const s1 = d.stage1_discover || {};
    const meanings = d.multipleMeanings || [];
    const literal = s1.literalMeaning || '';

    return `
      <div class="grove-panel">
        <div class="grove-stage-head">
          <div class="grove-stage-kicker">Stage 1 · Discover</div>
          <div class="grove-expression">
            <h2>${escapeHtml(d.expression)}</h2>
            <button type="button" class="grove-icon-btn" id="grove-speak" aria-label="Listen to pronunciation" title="Listen">${lucide('volume-2', 18)}</button>
          </div>
          <p class="grove-meaning">${escapeHtml(s1.figurativeMeaning || '')}</p>
        </div>

        <p class="grove-scenario">${lucide('map', 16)} ${escapeHtml(s1.scenarioContext || '')}</p>

        <div class="grove-dialogue">
          ${(s1.dialogue || [])
            .map(
              (line) => `
            <div class="grove-line">
              <div class="grove-line__who">${escapeHtml(line.speaker)}</div>
              <div class="grove-bubble">${groveHighlight(line.text, d.expression)}</div>
            </div>`
            )
            .join('')}
        </div>

        <div class="grove-meanings">
          <div class="grove-meaning-box">
            <div class="grove-meaning-box__label">Literally</div>
            <p>${escapeHtml(literal)}</p>
          </div>
          <div class="grove-meaning-box grove-meaning-box--fig">
            <div class="grove-meaning-box__label">Actually means</div>
            <p>${escapeHtml(s1.figurativeMeaning || '')}</p>
          </div>
        </div>

        ${
          d.type === 'phrasal_verb'
            ? `
          <div class="grove-grammar">
            <div class="grove-grammar__title">
              <span>${d.isSeparable ? `${lucide('activity', 16)} Separable` : `${lucide('lock', 16)} Inseparable`}</span>
              <span class="grove-muted" style="font-weight:600">phrasal verb${d.baseVerb ? ` · base verb “${escapeHtml(d.baseVerb)}”` : ''}</span>
            </div>
            <div>${escapeHtml(d.separableNote || '')}</div>
            ${
              meanings.length > 1
                ? `<div style="margin-top:8px;border-top:1px dashed var(--grove-line);padding-top:8px">
                    ${meanings
                      .map(
                        (m, i) =>
                          `<div style="margin-top:${i === 0 ? 0 : 4}px"><b>${i + 1}. ${escapeHtml(m.meaning)}</b> <span class="grove-muted">— “${escapeHtml(m.example)}”</span></div>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </div>`
            : ''
        }

        <div class="grove-note">
          <span>${lucide('message-circle', 16)}</span>
          <span><b>${escapeHtml(s1.register || 'Semi-Formal / Professional')}</b>${s1.regionNote ? ` · ${escapeHtml(s1.regionNote)}` : ''}</span>
        </div>

        <div class="grove-actions">
          <button type="button" class="ui-btn" id="grove-continue-1">Continue →</button>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------ Stage 2: Understand */
  function renderStage2() {
    const p = state.player;
    const d = p.data;
    const q = d.stage2_understand || {};
    const options = q.options || [];
    const result = p.stage2Result;
    const letter = (i) => String.fromCharCode(65 + i);

    return `
      <div class="grove-panel">
        ${stageHead('Stage 2 · Understand', 'What does it mean here?')}
        <p class="grove-part__sentence" style="font-weight:600">${escapeHtml(q.question || `What does “${d.expression}” mean?`)}</p>

        <div class="grove-options">
          ${options
            .map((opt, i) => {
              let dataResult = '';
              if (result) {
                if (i === result.correctAnswer) dataResult = 'correct';
                else if (i === p.selectedOption && !result.isCorrect) dataResult = 'wrong';
              }
              return `
                <button type="button" class="grove-option" data-index="${i}" aria-pressed="${p.selectedOption === i}" ${result ? 'disabled' : ''} ${dataResult ? `data-result="${dataResult}"` : ''}>
                  <span class="grove-option__key">${letter(i)}</span>
                  <span>${escapeHtml(opt)}</span>
                </button>`;
            })
            .join('')}
        </div>

        ${
          result
            ? `
          <div class="grove-feedback ${result.isCorrect ? 'grove-feedback--ok' : 'grove-feedback--bad'}">
            <div class="grove-feedback__title">${result.isCorrect ? '✓ Correct' : '✕ Not quite'}</div>
            <div>${escapeHtml(result.explanation || '')}</div>
            ${
              !result.isCorrect
                ? `<ul>
                    ${
                      p.selectedOption !== null && (result.distractorRationales || [])[p.selectedOption]
                        ? `<li><b>Your choice (${letter(p.selectedOption)}):</b> ${escapeHtml(result.distractorRationales[p.selectedOption])}</li>`
                        : ''
                    }
                    ${
                      (result.distractorRationales || [])[result.correctAnswer]
                        ? `<li><b>Correct (${letter(result.correctAnswer)}):</b> ${escapeHtml(result.distractorRationales[result.correctAnswer])}</li>`
                        : ''
                    }
                  </ul>`
                : ''
            }
          </div>
          <div class="grove-actions">
            ${
              result.isCorrect
                ? '<button type="button" class="ui-btn" id="grove-continue-3">Continue to Use →</button>'
                : '<button type="button" class="ui-btn ui-btn--secondary" id="grove-retry-2">Try again</button>'
            }
          </div>`
            : `
          <div class="grove-actions">
            <button type="button" class="ui-btn" id="grove-submit-2" ${p.selectedOption === null || p.stage2Busy ? 'disabled' : ''}>
              ${p.stage2Busy ? 'Checking…' : 'Check answer'}
            </button>
          </div>`
        }
      </div>`;
  }

  /* ------------------------------------------------------------- Stage 3: Use */
  function renderStage3() {
    const p = state.player;
    const d = p.data;
    const u = d.stage3_use || {};
    const fill = u.fillInBlank || {};
    const rewrite = u.sentenceRewrite || {};
    const spk = u.speakingPrompt || {};

    if (p.stage3Result) {
      const r = p.stage3Result;
      const bar = (label, weight, value) => `
        <div>
          <div class="grove-bar__head"><span>${label} · ${weight}%</span><span>${Math.round(value)}%</span></div>
          <div class="grove-bar__track"><div class="grove-bar__fill" style="width:${Math.max(0, Math.min(100, value))}%"></div></div>
        </div>`;

      return `
        <div class="grove-panel">
          ${stageHead('Stage 3 · Use', 'Application result')}
          <div class="grove-result">
            <div class="grove-ring ${r.isPassed ? '' : 'grove-ring--fail'}" style="--pct:${r.score}"><span class="grove-ring__value">${r.score}</span></div>
            <div class="grove-result__title">${r.isPassed ? 'Well applied!' : 'Almost there'}</div>
            <div class="grove-result__sub">
              ${r.isPassed ? `+${r.xpEarned || 0} XP earned` : 'You need 60 to pass. Review the feedback and try again.'}
            </div>
          </div>

          <div class="grove-bars">
            ${bar('Fill in the blank', 30, r.fillCorrect ? 100 : 0)}
            ${bar('Sentence rewrite', 40, r.rewriteScore || 0)}
            ${bar('Speaking', 30, r.speechAccuracy || 0)}
          </div>

          <div class="grove-grammar" style="margin-top:16px">
            <div class="grove-grammar__title">Model answers</div>
            <div><b>Fill in:</b> ${escapeHtml(r.expectedFill || '')}</div>
            <div style="margin-top:4px"><b>Rewrite:</b> ${escapeHtml(r.expectedRewrite || '')}</div>
          </div>

          <div class="grove-actions">
            ${
              r.isPassed
                ? '<button type="button" class="ui-btn" id="grove-continue-4">Master this expression →</button>'
                : '<button type="button" class="ui-btn ui-btn--secondary" id="grove-retry-3">Try again</button>'
            }
          </div>
        </div>`;
    }

    return `
      <div class="grove-panel">
        ${stageHead('Stage 3 · Use', `Apply “${escapeHtml(d.expression)}”`)}
        <p class="grove-muted" style="font-size:13px;margin:0">Three quick activities. Do your best on each.</p>

        <div class="grove-part">
          <div class="grove-part__head"><span class="grove-part__tag">A · 30%</span><span class="grove-part__title">Fill in the blank</span></div>
          <div class="grove-part__sentence">${escapeHtml(fill.sentence || '')}</div>
          <div class="grove-options-inline">
            ${(fill.options || [])
              .map(
                (opt) => `<button type="button" class="grove-opt-chip" data-value="${escapeHtml(opt)}" aria-pressed="${p.fill === opt}">${escapeHtml(opt)}</button>`
              )
              .join('')}
          </div>
          ${fill.hint ? `<div class="grove-hint" style="margin-top:6px">${lucide('sparkles', 14)} ${escapeHtml(fill.hint)}</div>` : ''}
        </div>

        <div class="grove-part">
          <div class="grove-part__head"><span class="grove-part__tag">B · 40%</span><span class="grove-part__title">Rewrite the sentence</span></div>
          <div class="grove-part__sentence">Use <b>“${escapeHtml(rewrite.targetPhrase || d.expression)}”</b> to rewrite:</div>
          <div class="grove-part__sentence" style="color:var(--grove-muted);font-style:italic">“${escapeHtml(rewrite.plainSentence || '')}”</div>
          <textarea class="grove-textarea" id="grove-rewrite-input" aria-label="Your rewritten sentence" placeholder="Type your rewritten sentence…">${escapeHtml(p.rewriteDraft)}</textarea>
          <div class="grove-row" style="justify-content:space-between;margin-top:4px">
            <span class="grove-hint">${rewrite.hint ? `${lucide('sparkles', 14)} ${escapeHtml(rewrite.hint)}` : ''}</span>
            <span class="grove-inline-check grove-inline-check--bad" id="grove-rewrite-check">Include “${escapeHtml(rewrite.targetPhrase || d.expression)}” in your sentence</span>
          </div>
        </div>

        <div class="grove-part">
          <div class="grove-part__head"><span class="grove-part__tag">C · 30%</span><span class="grove-part__title">Speak it</span></div>
          <div class="grove-part__sentence">${escapeHtml(spk.prompt || 'Say the sentence aloud.')}</div>
          <div class="grove-part__sentence" style="font-weight:600;border-left:3px solid var(--grove-success);padding-left:10px">“${escapeHtml(spk.referenceText || d.expression)}”</div>
          <div class="grove-mic-row">
            <button type="button" class="grove-btn ${p.listening ? 'grove-btn--danger' : 'grove-btn--ghost'} grove-btn--sm" id="grove-mic">${p.listening ? lucide('circle', 16) + ' Stop' : lucide('mic', 16) + ' Speak'}</button>
            <span class="grove-mic-status ${p.listening ? 'grove-mic-status--live' : ''}">${p.listening ? 'Listening…' : p.transcript ? 'Captured ✓' : 'Optional — you can also type below.'}</span>
          </div>
          <textarea class="grove-textarea" id="grove-transcript-input" aria-label="Your spoken sentence" placeholder="Your spoken sentence appears here (or type it)…" style="min-height:56px;margin-top:8px">${escapeHtml(p.transcript)}</textarea>
          ${spk.contextTip ? `<div class="grove-hint" style="margin-top:4px">${lucide('sparkles', 14)} ${escapeHtml(spk.contextTip)}</div>` : ''}
        </div>

        ${
          p.stage3Error
            ? `<div class="grove-feedback grove-feedback--warn" role="alert"><div class="grove-feedback__title">${lucide('x', 16)} ${escapeHtml(p.stage3Error)}</div></div>`
            : ''
        }

        <div class="grove-actions">
          <button type="button" class="ui-btn" id="grove-submit-3" ${p.stage3Busy ? 'disabled' : ''}>
            ${p.stage3Busy ? 'Grading…' : 'Submit & grade'}
          </button>
        </div>
      </div>`;
  }

  /* ---------------------------------------------------------- Stage 4: Master */
  function renderStage4() {
    const p = state.player;
    const d = p.data;
    const prog = p.progress || {};
    const srsState = GROVE_STATE_LABELS[prog.state] ? prog.state : 'new';
    const example = (d.multipleMeanings || [])[0]?.example || d.stage3_use?.speakingPrompt?.referenceText || '';
    const review = p.review;
    const result = p.reviewResult;
    const nextReview = result?.nextReviewDate || prog.nextReviewDate;

    return `
      <div class="grove-panel">
        ${stageHead('Stage 4 · Master', 'Review & retain')}
        <div class="grove-expression">
          <h2 style="font-size:clamp(20px,3vw,26px)">${escapeHtml(d.expression)}</h2>
          <button type="button" class="grove-icon-btn" id="grove-speak" aria-label="Listen" title="Listen">${lucide('volume-2', 18)}</button>
        </div>
        <p class="grove-meaning">${escapeHtml(d.stage1_discover?.figurativeMeaning || '')}</p>
        ${example ? `<p class="grove-example" style="margin-top:10px">“${escapeHtml(example)}”</p>` : ''}

        <div class="grove-master-grid">
          <div class="grove-master-card">
            <div class="grove-master-card__label">Recall challenge</div>
            ${
              p.reviewLoading
                ? '<div class="grove-loading"><span class="grove-spinner"></span>Loading…</div>'
                : review
                ? `
              <p style="font-size:14px;font-weight:700;margin:0 0 10px">${escapeHtml(review.prompt)}</p>
              <div class="grove-options">
                ${review.options
                  .map((o) => {
                    let dataResult = '';
                    if (result) {
                      if (o.text === result.correctMeaning) dataResult = 'correct';
                      else if (p.reviewSelected === o.index && !result.isCorrect) dataResult = 'wrong';
                    }
                    return `<button type="button" class="grove-option" data-index="${o.index}" aria-pressed="${p.reviewSelected === o.index}" ${result ? 'disabled' : ''} ${dataResult ? `data-result="${dataResult}"` : ''}>
                      <span class="grove-option__key">${String.fromCharCode(65 + o.index)}</span><span>${escapeHtml(o.text)}</span>
                    </button>`;
                  })
                  .join('')}
              </div>
              ${
                result
                  ? `<div class="grove-feedback ${result.isCorrect ? 'grove-feedback--ok' : 'grove-feedback--bad'}" style="margin-top:10px">
                      <div class="grove-feedback__title">${result.isCorrect ? '✓ Recalled correctly' : '✕ Let us review it again'}</div>
                      <div>${escapeHtml(result.correctMeaning)}</div>
                    </div>
                    <div class="grove-actions" style="margin-top:10px">
                      <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="grove-retry-review">Practice again</button>
                    </div>`
                  : `<div class="grove-actions" style="margin-top:10px">
                      <button type="button" class="ui-btn ui-btn--sm" id="grove-submit-review" ${p.reviewSelected === null || p.reviewSubmitting ? 'disabled' : ''}>
                        ${p.reviewSubmitting ? 'Checking…' : 'Check recall'}
                      </button>
                    </div>`
              }`
                : `<div class="grove-feedback grove-feedback--warn" role="alert">${escapeHtml(p.reviewError || 'Could not load the challenge.')}
                    <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="grove-retry-review" style="margin-top:8px">Retry</button>
                  </div>`
            }
            ${
              review && p.reviewError
                ? `<div class="grove-feedback grove-feedback--warn" role="alert" style="margin-top:8px">${escapeHtml(p.reviewError)}</div>`
                : ''
            }
          </div>

          <div class="grove-master-card">
            <div class="grove-master-card__label">Mastery</div>
            <div class="grove-master-card__value">${GROVE_STATE_LABELS[srsState] || 'New'}</div>
            <div class="grove-master-card__sub">Next review: ${groveFormatDate(nextReview)}${groveReviewIn(nextReview) ? ` (${groveReviewIn(nextReview)})` : ''}</div>
            <div class="grove-master-card__sub">Interval: ${prog.intervalDays || 0} day${prog.intervalDays === 1 ? '' : 's'} · Reviews: ${prog.reviewCount || 0} · Lapses: ${prog.lapses || 0}</div>
          </div>
        </div>

        <div class="grove-actions">
          <button type="button" class="ui-btn ui-btn--secondary" id="grove-replay">Practice stages again</button>
          <button type="button" class="ui-btn" id="grove-back-grove">Back to Grove</button>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------- Grove Conversations */
  function criteriaRows(criteria) {
    return Object.keys(GROVE_CRITERIA_LABELS)
      .map((key) => {
        const value = Math.round(criteria[key] || 0);
        return `
          <div class="grove-criterion">
            <span>${GROVE_CRITERIA_LABELS[key]}</span>
            <span class="grove-criterion__bar"><span class="grove-criterion__fill" style="width:${value}%"></span></span>
            <b>${value}</b>
          </div>`;
      })
      .join('');
  }

  function renderConversation() {
    const p = state.player;
    const c = p.convo;
    const scenario = c.scenarios.find((s) => s.id === c.scenarioId);
    const result = c.result;

    const errorCard = c.error
      ? `
      <div class="grove-feedback grove-feedback--warn" role="alert" style="margin-top:12px">
        <div class="grove-feedback__title">${lucide('x', 16)} ${c.error.code === 'CONVERSATION_TIMEOUT' ? 'The coach timed out' : 'The coach is unavailable'}</div>
        <div>${escapeHtml(c.error.message || 'Please retry in a moment.')}</div>
        <div class="grove-actions" style="margin-top:10px">
          <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="grove-convo-change">Change situation</button>
          ${c.error.retryable !== false ? '<button type="button" class="ui-btn ui-btn--sm" id="grove-convo-retry">Retry</button>' : ''}
        </div>
      </div>`
      : '';

    const resultCard = result
      ? `
      <div class="grove-convo-result">
        <div class="grove-convo-score">
          <div class="grove-ring ${result.passed ? '' : 'grove-ring--fail'}" style="--pct:${result.overall}"><span class="grove-ring__value">${result.overall}</span></div>
          <div>
            <div class="grove-result__title">${result.passed ? 'Nice work!' : 'Keep practicing'}</div>
            <div class="grove-result__sub">${result.expressionUsed ? 'You used the expression ✓' : 'The target expression was not used clearly'}</div>
          </div>
        </div>
        <div class="grove-criteria">${criteriaRows(result.criteria || {})}</div>
        <div class="grove-feedback grove-feedback--ok" style="margin-top:12px">
          <div class="grove-feedback__title">Coach feedback</div>
          <div>${escapeHtml(result.feedback || '')}</div>
          ${
            result.betterExample
              ? `<div style="margin-top:6px"><b>Better example:</b> <span style="font-style:italic">“${escapeHtml(result.betterExample)}”</span></div>`
              : ''
          }
        </div>
        <div class="grove-actions">
          <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="grove-convo-change">Try another situation</button>
          <button type="button" class="ui-btn ui-btn--sm" id="grove-convo-again">Reply again</button>
        </div>
      </div>`
      : '';

    return `
      <div class="grove-panel">
        <div class="grove-convo-head">
          <div>
            <div class="grove-stage-kicker">Grove Conversations · Optional</div>
            <h2 class="grove-stage-title">Use it in real life</h2>
            <p class="grove-subtitle" style="margin:4px 0 0">Practice “${escapeHtml(p.data.expression)}” in a realistic situation. Your 4-stage lesson is unaffected.</p>
          </div>
          <button type="button" class="grove-back" id="grove-convo-back">← Back to lesson</button>
        </div>

        ${
          c.loading
            ? '<div class="grove-loading"><span class="grove-spinner"></span>Loading situations…</div>'
            : !scenario
            ? `
          <div class="grove-scenarios">
            ${c.scenarios
              .map(
                (s) => `
              <button type="button" class="grove-scenario-card" data-scenario="${escapeHtml(s.id)}" aria-pressed="false">
                <div class="grove-scenario-card__title">${escapeHtml(s.title)} ${s.recommended ? '<span class="grove-badge grove-badge--due" style="margin-left:4px">For you</span>' : ''}</div>
                <div class="grove-scenario-card__sub">${escapeHtml(s.situation)}</div>
              </button>`
              )
              .join('')}
          </div>
          ${errorCard}`
            : `
          <div class="grove-chat">
            <div class="grove-chat__msg grove-chat__msg--partner">
              <div class="grove-chat__who">${escapeHtml(scenario.title)} · Partner</div>
              ${escapeHtml(scenario.partnerMessage)}
            </div>
            ${result ? `<div class="grove-chat__msg grove-chat__msg--you"><div class="grove-chat__who">You</div>${escapeHtml(c.lastReply)}</div>` : ''}
            ${result?.partnerFollowUp ? `<div class="grove-chat__msg grove-chat__msg--partner"><div class="grove-chat__who">Partner</div>${escapeHtml(result.partnerFollowUp)}</div>` : ''}
          </div>

          ${
            c.submitting
              ? '<div class="grove-loading"><span class="grove-spinner"></span>Your coach is reading your reply…</div>'
              : result || c.error
              ? `${errorCard}${resultCard}`
              : `
            <div class="grove-field">
              <label class="grove-field__label" for="grove-convo-reply">Your reply</label>
              <textarea class="grove-textarea" id="grove-convo-reply" maxlength="800" placeholder="Reply naturally and try to use “${escapeHtml(p.data.expression)}”…">${escapeHtml(c.draft)}</textarea>
              <span class="grove-hint">Write a complete, natural sentence.</span>
            </div>
            <div class="grove-actions">
              <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="grove-convo-change">Change situation</button>
              <button type="button" class="ui-btn" id="grove-convo-send">Send reply</button>
            </div>`
          }`
        }
      </div>`;
  }

  /* ------------------------------------------------------------ player actions */
  function goStage(n) {
    const p = state.player;
    if (!p) return;
    _announce('Stage ' + n + ': ' + ['Discover', 'Understand', 'Use', 'Master'][n - 1] + '.');
    if (p.listening && typeof SpeechInput !== 'undefined') SpeechInput.stop();
    p.stage = n;
    if (n === 4) {
      renderPlayer();
      loadReview();
      return;
    }
    renderPlayer();
  }

  function speak(text) {
    if (typeof SpeechOutput !== 'undefined' && SpeechOutput.speak) SpeechOutput.speak(text);
    else toast('Audio is not supported in this browser', 'amber');
  }

  async function submitStage2() {
    const p = state.player;
    if (!p || p.selectedOption === null || p.stage2Busy) return;
    p.stage2Busy = true;
    renderPlayer();
    try {
      const res = await Api.submitIdiomStage2(p.id, p.selectedOption);
      p.stage2Result = res;
      p.stage2Busy = false;
      p.progress = { ...(p.progress || {}), mastery: res.mastery, state: res.state };
      state.dirty = true;
      applyProgressToCaches(p.id, p.progress);
      if (res.xpEarned > 0) {
        toast(`+${res.xpEarned} XP`, 'sprout');
        if (typeof addStudentXP === 'function') addStudentXP(res.xpEarned);
      }
      _announce(res.isCorrect ? 'Correct. Stage 2 passed.' : 'Incorrect. Review the explanation and try again.');
      renderPlayer();
    } catch (err) {
      p.stage2Busy = false;
      _announce('Could not submit your answer. Please try again.');
      if (typeof apiError === 'function') apiError(err);
      else toast(err.message || 'Something went wrong', 'amber');
      renderPlayer();
    }
  }

  async function submitStage3() {
    const p = state.player;
    if (!p || p.stage3Busy) return;

    const rewriteEl = root.querySelector('#grove-rewrite-input');
    if (rewriteEl) p.rewriteDraft = rewriteEl.value;
    const transcriptEl = root.querySelector('#grove-transcript-input');
    if (transcriptEl) p.transcript = transcriptEl.value;

    if (!p.fill && !(p.rewriteDraft || '').trim() && !(p.transcript || '').trim()) {
      p.stage3Error = 'Answer at least one part before submitting.';
      renderPlayer();
      return;
    }

    p.stage3Error = null;
    p.stage3Busy = true;
    renderPlayer();
    try {
      const res = await Api.submitIdiomStage3(p.id, {
        fillInBlankAnswer: p.fill,
        sentenceRewriteAnswer: p.rewriteDraft,
        spokenTranscript: p.transcript,
      });
      p.stage3Result = res;
      p.stage3Busy = false;
      p.progress = {
        ...(p.progress || {}),
        mastery: res.mastery,
        state: res.state,
        intervalDays: res.intervalDays,
        nextReviewDate: res.nextReviewDate,
      };
      state.dirty = true;
      applyProgressToCaches(p.id, p.progress);
      if (res.xpEarned > 0) {
        toast(`+${res.xpEarned} XP`, 'sprout');
        if (typeof addStudentXP === 'function') addStudentXP(res.xpEarned);
      }
      _announce(p.stage3Result && p.stage3Result.isPassed ? 'Stage 3 passed.' : 'Stage 3 needs more practice.');
      renderPlayer();
    } catch (err) {
      p.stage3Busy = false;
      p.stage3Error = err.message || 'Could not grade your answers.';
      _announce('Could not grade your answers. Please try again.');
      renderPlayer();
    }
  }

  async function loadReview() {
    const p = state.player;
    if (!p || p.reviewLoading) return;
    p.reviewLoading = true;
    p.reviewError = null;
    renderPlayer();
    try {
      const res = await Api.getIdiomReview(p.id, p.abort ? { signal: p.abort.signal } : undefined);
      if (state.player !== p) return;
      p.review = res;
      p.reviewLoading = false;
      if (res.progress) p.progress = { ...(p.progress || {}), ...res.progress, nextReviewDate: p.progress?.nextReviewDate || res.nextReviewDate };
      renderPlayer();
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (state.player !== p) return;
      p.reviewLoading = false;
      p.reviewError = err.message || 'Could not load the recall challenge.';
      renderPlayer();
    }
  }

  async function submitReview() {
    const p = state.player;
    if (!p || p.reviewSelected === null || p.reviewSubmitting || p.reviewResult) return;
    p.reviewSubmitting = true;
    renderPlayer();
    try {
      const res = await Api.submitIdiomReview(p.id, p.reviewSelected);
      p.reviewResult = res;
      p.reviewSubmitting = false;
      p.progress = {
        ...(p.progress || {}),
        mastery: res.mastery,
        state: res.state,
        intervalDays: res.intervalDays,
        nextReviewDate: res.nextReviewDate,
        reviewCount: (p.progress?.reviewCount || 0) + 1,
        lapses: res.dropped ? (p.progress?.lapses || 0) + 1 : p.progress?.lapses || 0,
      };
      state.dirty = true;
      applyProgressToCaches(p.id, p.progress);
      _announce(res.isCorrect ? 'Recall correct.' : 'Recall incorrect. Review rescheduled.');
      renderPlayer();
    } catch (err) {
      p.reviewSubmitting = false;
      p.reviewError = err.message || 'Could not check your recall.';
      _announce('Could not check your recall. Please try again.');
      renderPlayer();
    }
  }

  function toggleMic() {
    const p = state.player;
    if (!p) return;
    if (p.listening) {
      if (typeof SpeechInput !== 'undefined' && SpeechInput.stop) SpeechInput.stop();
      p.listening = false;
      renderPlayer();
      return;
    }
    if (typeof SpeechInput === 'undefined' || !SpeechInput.start) {
      toast('Speech recognition is not supported in this browser', 'amber');
      return;
    }
    p.listening = true;
    renderPlayer();
    SpeechInput.start({
      continuous: false,
      maxRestarts: 2,
      onResult: ({ final }) => {
        if (final && final.trim()) {
          p.transcript = `${p.transcript ? `${p.transcript} ` : ''}${final.trim()}`;
        }
      },
      onEnd: () => {
        p.listening = false;
        if (state.player === p) renderPlayer();
      },
      onError: (err) => {
        p.listening = false;
        toast(`Microphone: ${err?.message || err || 'error'}`, 'amber');
        if (state.player === p) renderPlayer();
      },
    });
  }

  /* ------------------------------------------------------- conversation actions */
  function openConversation() {
    const p = state.player;
    if (!p) return;
    p.view = 'conversation';
    if (!p.convo.loaded && !p.convo.loading) {
      p.convo.loading = true;
      p.convo.error = null;
      if (p.convoAbort) p.convoAbort.abort();
      const controller = new AbortController();
      p.convoAbort = controller;
      renderPlayer();
      Api.getIdiomConversationScenarios(p.id, { signal: controller.signal })
        .then((res) => {
          if (state.player !== p || controller.signal.aborted) return;
          p.convo.scenarios = res.scenarios || [];
          p.convo.loaded = true;
          p.convo.loading = false;
          renderPlayer();
        })
        .catch((err) => {
          if (err.name === 'AbortError') return;
          if (state.player !== p) return;
          p.convo.loading = false;
          p.convo.error = { message: err.message || 'Could not load situations.', code: 'SCENARIOS_FAILED', retryable: true };
          renderPlayer();
        });
    } else {
      renderPlayer();
    }
  }

  async function sendConversationReply() {
    const p = state.player;
    if (!p || p.convo.submitting) return;
    const textarea = root.querySelector('#grove-convo-reply');
    if (textarea) p.convo.draft = textarea.value;
    const reply = (p.convo.draft || '').trim();
    if (!reply) {
      p.convo.error = { message: 'Write a reply before sending.', code: 'CONVERSATION_EMPTY_REPLY', retryable: false };
      renderPlayer();
      return;
    }

    if (p.convoAbort) p.convoAbort.abort();
    const controller = new AbortController();
    p.convoAbort = controller;
    p.convo.submitting = true;
    p.convo.error = null;
    renderPlayer();

    try {
      const res = await Api.submitIdiomConversationReply(
        p.id,
        { scenarioId: p.convo.scenarioId, studentReply: reply },
        { signal: controller.signal }
      );
      if (state.player !== p || controller.signal.aborted) return;
      p.convo.result = res;
      p.convo.lastReply = reply;
      p.convo.submitting = false;
      renderPlayer();
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (state.player !== p) return;
      p.convo.submitting = false;
      p.convo.error = {
        message: err.message || 'The AI coach is unavailable.',
        code: err.data?.code || err.code || 'CONVERSATION_FAILED',
        retryable: err.data?.retryable !== false,
      };
      renderPlayer();
    }
  }

  /* ------------------------------------------------------------- event wiring */
  function attachPlayerEvents() {
    const p = state.player;
    if (!p) return;

    const on = (id, event, handler) => {
      const el = root.querySelector(`#${id}`);
      if (el) el.addEventListener(event, handler);
    };

    on('grove-back', 'click', closePlayer);

    on('grove-open-convo', 'click', openConversation);

    root.querySelectorAll('.grove-step').forEach((btn) => {
      btn.addEventListener('click', () => goStage(Number(btn.getAttribute('data-stage'))));
    });
    const _tracker = root.querySelector('.grove-tracker');
    if (_tracker) {
      _tracker.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        const tabs = Array.from(root.querySelectorAll('.grove-step:not([disabled])'));
        if (!tabs.length) return;
        e.preventDefault();
        const cur = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
        let nextIdx = cur;
        if (e.key === 'ArrowRight') nextIdx = Math.min(tabs.length - 1, (cur < 0 ? 0 : cur + 1));
        else if (e.key === 'ArrowLeft') nextIdx = Math.max(0, (cur < 0 ? 0 : cur - 1));
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;
        const target = tabs[nextIdx];
        if (target) { goStage(Number(target.getAttribute('data-stage'))); const nt = root.querySelector(`#grove-tab-${target.getAttribute('data-stage')}`); if (nt) nt.focus(); }
      });
    }

    if (p.view === 'conversation') {
      on('grove-convo-back', 'click', () => {
        p.view = 'stages';
        renderPlayer();
      });
      root.querySelectorAll('[data-scenario]').forEach((btn) => {
        btn.addEventListener('click', () => {
          p.convo.scenarioId = btn.getAttribute('data-scenario');
          p.convo.result = null;
          p.convo.error = null;
          p.convo.draft = '';
          renderPlayer();
        });
      });
      on('grove-convo-change', 'click', () => {
        if (p.convo.submitting) return;
        p.convo.scenarioId = null;
        p.convo.result = null;
        p.convo.error = null;
        renderPlayer();
      });
      on('grove-convo-send', 'click', sendConversationReply);
      on('grove-convo-retry', 'click', () => {
        if (p.convo.scenarioId) {
          sendConversationReply();
        } else {
          p.convo.loaded = false;
          p.convo.error = null;
          openConversation();
        }
      });
      on('grove-convo-again', 'click', () => {
        p.convo.result = null;
        p.convo.error = null;
        p.convo.lastReply = '';
        renderPlayer();
      });
      return;
    }

    if (p.stage === 1) {
      on('grove-speak', 'click', () => speak(`${p.data.expression}. ${p.data.stage1_discover?.figurativeMeaning || ''}`));
      on('grove-continue-1', 'click', () => goStage(2));
    }

    if (p.stage === 2) {
      root.querySelectorAll('.grove-option[data-index]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (p.stage2Result) return;
          p.selectedOption = Number(btn.getAttribute('data-index'));
          renderPlayer();
        });
      });
      on('grove-submit-2', 'click', submitStage2);
      on('grove-retry-2', 'click', () => {
        p.stage2Result = null;
        p.selectedOption = null;
        renderPlayer();
      });
      on('grove-continue-3', 'click', () => goStage(3));
    }

    if (p.stage === 3) {
      root.querySelectorAll('.grove-opt-chip[data-value]').forEach((btn) => {
        btn.addEventListener('click', () => {
          p.fill = btn.getAttribute('data-value');
          renderPlayer();
        });
      });
      const rewrite = root.querySelector('#grove-rewrite-input');
      if (rewrite) {
        rewrite.addEventListener('input', () => {
          p.rewriteDraft = rewrite.value;
          const check = root.querySelector('#grove-rewrite-check');
          if (check) {
            const target = (p.data.stage3_use?.sentenceRewrite?.targetPhrase || p.data.expression).toLowerCase();
            const ok = rewrite.value.toLowerCase().includes(target);
            check.className = `grove-inline-check ${ok ? 'grove-inline-check--ok' : 'grove-inline-check--bad'}`;
            check.textContent = ok ? `✓ Includes “${target}”` : `Include “${target}” in your sentence`;
          }
        });
      }
      const transcript = root.querySelector('#grove-transcript-input');
      if (transcript) transcript.addEventListener('input', () => { p.transcript = transcript.value; });
      on('grove-mic', 'click', toggleMic);
      on('grove-submit-3', 'click', submitStage3);
      on('grove-retry-3', 'click', () => {
        p.stage3Result = null;
        renderPlayer();
      });
      on('grove-continue-4', 'click', () => goStage(4));
    }

    if (p.stage === 4) {
      on('grove-speak', 'click', () => speak(`${p.data.expression}. ${p.data.stage1_discover?.figurativeMeaning || ''}`));
      root.querySelectorAll('.grove-option[data-index]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (p.reviewResult) return;
          p.reviewSelected = Number(btn.getAttribute('data-index'));
          renderPlayer();
        });
      });
      on('grove-submit-review', 'click', submitReview);
      on('grove-retry-review', 'click', () => {
        p.review = null;
        p.reviewResult = null;
        p.reviewSelected = null;
        loadReview();
      });
      on('grove-replay', 'click', () => goStage(1));
      on('grove-back-grove', 'click', closePlayer);
    }
  }

  /* ------------------------------------------------------------------- start */
  await loadData();
};
