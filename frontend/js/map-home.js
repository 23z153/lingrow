/* ==========================================================================
   LinGrow AI — Map home (Phase 3)
   The Dragon Kingdom as a structured learning path:
     Continue · 3-step daily goal · upcoming exams · five regions
   Plus search and a list view. Data comes from existing APIs only.
   ========================================================================== */

window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

(function () {
  const LAST_VIEW_KEY = 'lingrow_current_view';

  const MODULE_VIEWS = [
    'grammar', 'vocabulary', 'idioms', 'weakwords', 'lessons',
    'listening', 'reading', 'discover', 'story',
    'read-aloud', 'situational', 'simulator', 'world-stage',
    'peer', 'debate', 'exams', 'adventures',
  ];

  const HUB_DEFAULTS = {
    practise: 'grammar',
    speak: 'read-aloud',
    together: 'peer-gd',
    me: 'profile',
    map: 'grammar',
  };

  const safe = (value) => (typeof esc === 'function' ? esc(value) : String(value == null ? '' : value));
  const icon = (name, size = 20) => (typeof lucide === 'function' ? lucide(name, size) : '');

  function formatDate(value) {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function moduleRegionKey(id) {
    const route = id.startsWith('peer') ? 'peer' : id;
    for (const region of REGIONS) {
      if (region.modules.includes(id)) return region.key;
      if (region.modules.some((m) => (m === 'peer-gd' || m === 'peer-1on1') && route === 'peer')) return region.key;
    }
    return 'build';
  }

  function continueTarget() {
    let last = '';
    try {
      last = sessionStorage.getItem(LAST_VIEW_KEY) || '';
    } catch (_) {}
    if (MODULE_VIEWS.includes(last)) return last === 'peer' ? 'peer-gd' : last;
    if (HUB_DEFAULTS[last]) return HUB_DEFAULTS[last];
    return 'grammar';
  }

  function openRegion(key) {
    const hub = { build: 'practise', listen: 'practise', prove: 'practise', speak: 'speak', together: 'together' }[key] || 'practise';
    setView(hub).then(() => {
      if (hub === 'practise') {
        const el = document.getElementById(`region-title-${key}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  function openModuleById(id) {
    const meta = LinGrowShell.moduleMeta(id);
    const userLevel = getStudentLevel(S.user);
    const nav = typeof findNavItem === 'function' ? findNavItem(meta.route) : null;
    const minLevel = moduleMinLevel(meta.id, nav);
    if (typeof canAccessLevel === 'function' && !canAccessLevel(userLevel, minLevel)) {
      if (typeof window.showLevelLockedModal === 'function') {
        window.showLevelLockedModal({ requiredLevel: minLevel, currentLevel: userLevel, moduleName: meta.plain });
      } else {
        toast(`${meta.plain} requires ${minLevel} rank to unlock.`, 'coral');
      }
      return;
    }
    LinGrowShell.openModule(meta.route, meta.tab);
  }

  VIEW_RENDERERS['map'] = async (mount) => {
    const state = {
      mode: 'path',
      search: '',
      overview: null,
      activity: null,
      daily: null,
      weak: null,
      exams: [],
      loaded: false,
      dc: { assignment: null, mode: 'closed', wordIdx: 0, answers: [], result: null, busy: false },
    };

    mount.innerHTML = `
      <div class="map-home">
        <div class="view-page-head">
          <h1 class="view-page-head__title">Dragon Kingdom</h1>
          <p class="view-page-head__sub">Your learning path</p>
        </div>
        <div id="map-top"></div>
        <div class="map-toolbar">
          <div class="map-search">
            ${icon('search', 18)}
            <input class="grove-input" id="map-search-input" type="search" placeholder="Search modules…" aria-label="Search modules" autocomplete="off">
          </div>
          <div class="grove-seg" role="group" aria-label="View mode">
            <button type="button" data-map-mode="path" aria-pressed="true">Path</button>
            <button type="button" data-map-mode="list" aria-pressed="false">List</button>
          </div>
        </div>
        <div id="map-content"></div>
      </div>`;

    const top = mount.querySelector('#map-top');
    const content = mount.querySelector('#map-content');

    /* ------------------------------ data ------------------------------ */
    const load = async () => {
      top.innerHTML = `<div class="map-widget map-widget--loading">${icon('activity', 18)} Loading your day…</div>`;
      const [overview, activity, daily, weak, examsRes] = await Promise.all([
        Api.dashboardOverview().catch(() => null),
        Api.dashboardActivity().catch(() => null),
        Api.dailyChallengeToday().catch(() => null),
        Api.getWeakWordsDaily().catch(() => null),
        Api.myExams().catch(() => ({ exams: [] })),
      ]);
      state.overview = overview;
      state.activity = activity;
      state.daily = daily;
      state.weak = weak;
      state.exams = Array.isArray(examsRes?.exams) ? examsRes.exams : [];
      state.dc.assignment = daily?.assignment || null;
      state.loaded = true;
      renderTop();
    };

    /* ----------------------------- widgets ---------------------------- */
    function continueCard() {
      const id = continueTarget();
      const meta = LinGrowShell.moduleMeta(id);
      return `
        <div class="map-continue">
          <div class="map-continue__text">
            <div class="map-continue__label">Continue where you left off</div>
            <div class="map-continue__title">${safe(meta.plain)}${meta.fantasy ? `<span class="map-continue__fantasy"> · ${safe(meta.fantasy)}</span>` : ''}</div>
          </div>
          <button type="button" class="grove-btn grove-btn--primary" data-map-continue="${safe(id)}">
            ${icon('play', 18)} Continue
          </button>
        </div>`;
    }

    function dailyGoalHtml() {
      const assignment = state.dc.assignment;
      const prog = assignment?.progress || {};
      const weakDone = Number(state.weak?.wordsLearntToday || 0) >= Number(state.weak?.dailyGoal || 5);
      const steps = [
        {
          id: 'daily-challenge',
          label: 'Vocabulary challenge',
          detail: assignment ? `${prog.completedCount || 0}/${prog.totalWords || 5} words` : 'Not assigned',
          done: assignment?.status === 'completed',
          icon: 'book-open',
        },
        {
          id: 'weak-words',
          label: 'Weak words',
          detail: `${state.weak?.wordsLearntToday || 0}/${state.weak?.dailyGoal || 5} today`,
          done: weakDone,
          icon: 'target',
        },
        {
          id: 'streak',
          label: 'Keep your streak',
          detail: state.overview?.streaks?.activeToday ? 'Active today' : 'Do one activity',
          done: Boolean(state.overview?.streaks?.activeToday),
          icon: 'flame',
        },
      ];

      return `
        <section class="map-widget" aria-labelledby="map-goal-title">
          <div class="map-widget__head">
            <h2 class="map-widget__title" id="map-goal-title">${icon('activity', 18)} Today's goal</h2>
            <span class="map-widget__meta">${steps.filter((s) => s.done).length} of 3 done</span>
          </div>
          <ol class="map-goal">
            ${steps
              .map(
                (s, i) => `
              <li class="map-goal__step ${s.done ? 'is-done' : ''}">
                <button type="button" class="map-goal__btn" data-goal="${s.id}">
                  <span class="map-goal__num" aria-hidden="true">${s.done ? icon('check', 14) : i + 1}</span>
                  <span class="map-goal__body">
                    <span class="map-goal__label">${safe(s.label)}</span>
                    <span class="map-goal__detail">${safe(s.detail)}</span>
                  </span>
                  ${s.done ? '<span class="map-goal__state">Done</span>' : `<span class="map-goal__arrow" aria-hidden="true">${icon('chevron-right', 16)}</span>`}
                </button>
              </li>`
              )
              .join('')}
          </ol>
        </section>`;
    }

    function examsBannerHtml() {
      const upcoming = state.exams
        .filter((e) => e && ['scheduled', 'live'].includes(e.status))
        .sort((a, b) => new Date(a.scheduledStartAt || 0) - new Date(b.scheduledStartAt || 0));
      if (!upcoming.length) return '';
      const next = upcoming[0];
      const isLive = next.status === 'live';
      return `
        <div class="map-exam ${isLive ? 'is-live' : ''}" role="status">
          <span class="map-exam__icon" aria-hidden="true">${icon('calendar-clock', 20)}</span>
          <div class="map-exam__body">
            <div class="map-exam__title">${isLive ? 'Exam in progress' : 'Upcoming exam'}: ${safe(next.title || 'Exam')}</div>
            <div class="map-exam__sub">${next.scheduledStartAt ? `${isLive ? 'Started' : 'Starts'} ${safe(formatDate(next.scheduledStartAt))}` : ''}${upcoming.length > 1 ? ` · ${upcoming.length - 1} more` : ''}</div>
          </div>
          <button type="button" class="grove-btn grove-btn--ghost grove-btn--sm" data-map-exams>Open Exam Hall</button>
        </div>`;
    }

    function dailyChallengeHtml() {
      const dc = state.dc;
      const a = dc.assignment;
      if (!a) {
        return `<section class="map-widget" id="map-daily"><div class="map-widget__head"><h2 class="map-widget__title">${icon('book-open', 18)} Vocabulary challenge</h2></div><div class="map-widget__empty">No challenge assigned today.</div></section>`;
      }

      const words = a.words || [];
      const prog = a.progress || {};
      const isCompleted = a.status === 'completed';
      const w = words[dc.wordIdx] || words[0] || null;
      const quizQuestions = a.quizQuestions || [];

      let body = '';
      if (dc.mode === 'quiz' && quizQuestions.length) {
        body = `
          <div class="map-quiz">
            ${quizQuestions
              .map(
                (q) => `
              <fieldset class="map-quiz__q">
                <legend>${safe(q.prompt || q.word || `Question ${q.questionIndex + 1}`)}</legend>
                <div class="map-quiz__opts">
                  ${(q.options || [])
                    .map(
                      (opt, oi) => `
                    <label class="map-quiz__opt">
                      <input type="radio" name="map-q-${q.questionIndex}" value="${oi}" data-map-q="${q.questionIndex}" />
                      <span>${safe(opt)}</span>
                    </label>`
                    )
                    .join('')}
                </div>
              </fieldset>`
              )
              .join('')}
            <div class="grove-actions">
              <button type="button" class="grove-btn grove-btn--ghost grove-btn--sm" data-dc-close>Close</button>
              <button type="button" class="grove-btn grove-btn--primary grove-btn--sm" data-dc-submit ${dc.busy ? 'disabled' : ''}>${dc.busy ? 'Submitting…' : 'Submit answers'}</button>
            </div>
          </div>`;
      } else if (dc.result) {
        body = `
          <div class="grove-feedback grove-feedback--ok" style="margin-top:10px">
            <div class="grove-feedback__title">${icon('check', 16)} Challenge complete</div>
            <div>Score: ${dc.result.correctCount ?? '-'}/${quizQuestions.length || 5} (${dc.result.score ?? '-'}%). Your streak and activity were updated.</div>
            <div class="grove-actions"><button type="button" class="grove-btn grove-btn--ghost grove-btn--sm" data-dc-close>Close</button></div>
          </div>`;
      } else if (w && dc.mode === 'word') {
        body = `
          <div class="map-wordcard">
            <div class="map-wordcard__head">
              <div>
                <div class="map-wordcard__word">${safe(w.word)}</div>
                <div class="map-wordcard__phon">${safe(w.phonetic || w.pronunciation || '')} · ${safe(w.partOfSpeech || '')}</div>
              </div>
              <button type="button" class="grove-icon-btn" data-dc-speak aria-label="Listen to pronunciation">${icon('volume-2', 18)}</button>
            </div>
            <div class="map-wordcard__meaning">${safe(w.meaning || '')}</div>
            ${w.exampleSentence ? `<div class="map-wordcard__example">“${safe(w.exampleSentence)}”</div>` : ''}
            ${w.usageContext ? `<div class="map-wordcard__ctx">${safe(w.usageContext)}</div>` : ''}
            <div class="grove-actions">
              <button type="button" class="grove-btn grove-btn--ghost grove-btn--sm" data-dc-close>Close</button>
              ${!w.completed ? `<button type="button" class="grove-btn grove-btn--primary grove-btn--sm" data-dc-learned ${dc.busy ? 'disabled' : ''}>Mark as learned</button>` : `<button type="button" class="grove-btn grove-btn--ghost grove-btn--sm" data-dc-next>Next word</button>`}
            </div>
          </div>`;
      } else {
        body = `
          <div class="map-dc-chips">
            ${words
              .map(
                (word, i) => `
              <button type="button" class="map-dc-chip ${word.completed ? 'is-done' : word.viewed ? 'is-viewed' : ''}" data-dc-word="${i}" aria-pressed="${dc.wordIdx === i}">
                ${word.completed ? icon('check', 13) : icon('circle', 13)}
                <span>${safe(word.word)}</span>
              </button>`
              )
              .join('')}
          </div>
          <div class="map-widget__meta" style="margin-top:8px">${isCompleted ? 'Completed today ✓' : prog.quizUnlocked ? 'All words seen — quiz unlocked.' : 'Open each word to unlock the quiz.'}</div>
          <div class="grove-actions">
            ${isCompleted ? '' : `<button type="button" class="grove-btn grove-btn--primary grove-btn--sm" data-dc-start ${prog.quizUnlocked ? '' : 'disabled'}>${prog.quizUnlocked ? 'Start quiz' : 'Quiz locked'}</button>`}
          </div>`;
      }

      return `
        <section class="map-widget" id="map-daily" aria-labelledby="map-daily-title">
          <div class="map-widget__head">
            <h2 class="map-widget__title" id="map-daily-title">${icon('book-open', 18)} Vocabulary challenge</h2>
            <span class="map-widget__meta">${prog.completedCount || 0}/${prog.totalWords || words.length || 5}</span>
          </div>
          ${body}
        </section>`;
    }

    function renderTop() {
      if (!top) return;
      top.innerHTML = `
        ${continueCard()}
        ${dailyGoalHtml()}
        ${examsBannerHtml()}
        ${dailyChallengeHtml()}`;
    }

    /* ------------------------------ path ------------------------------ */
    function regionsPathHtml() {
      const userLevel = getStudentLevel(S.user);
      const contRegion = moduleRegionKey(continueTarget());
      return `
        <ol class="grove-path">
          ${REGIONS.map((r) => {
            const { open, total } = LinGrowShell.regionOpenCount(r, userLevel);
            const pct = total ? Math.round((open / total) * 100) : 0;
            const current = r.key === contRegion;
            return `
              <li class="grove-path__region ${current ? 'is-current' : ''}">
                <button type="button" class="grove-path__node" data-region="${r.key}">
                  <span class="grove-path__icon" aria-hidden="true">${icon(r.icon, 22)}</span>
                  <span class="grove-path__body">
                    <span class="grove-path__name">${safe(r.name)}${current ? ' <span class="grove-path__current">You are here</span>' : ''}</span>
                    <span class="grove-path__plain">${safe(r.plain)}</span>
                  </span>
                  <span class="grove-path__meta">${open} of ${total} open</span>
                </button>
                <div class="grove-path__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${safe(r.name)} modules open">
                  <span style="width:${pct}%"></span>
                </div>
              </li>`;
          }).join('')}
        </ol>`;
    }

    function allModules() {
      const out = [];
      for (const region of REGIONS) {
        for (const id of region.modules) {
          const meta = LinGrowShell.moduleMeta(id);
          out.push({ ...meta, region: region.name, regionKey: region.key });
        }
      }
      return out;
    }

    function listHtml() {
      const userLevel = getStudentLevel(S.user);
      return `
        <div class="map-list">
          ${REGIONS.map((region) => {
            const items = region.modules.map((id) => {
              const meta = LinGrowShell.moduleMeta(id);
              const nav = typeof findNavItem === 'function' ? findNavItem(meta.route) : null;
              const minLevel = moduleMinLevel(meta.id, nav);
              const locked = typeof canAccessLevel === 'function' ? !canAccessLevel(userLevel, minLevel) : false;
              return `
                <button type="button" class="map-list__item ${locked ? 'is-locked' : ''}" data-map-module="${safe(id)}">
                  <span class="map-list__icon" aria-hidden="true">${icon(meta.icon, 18)}</span>
                  <span class="map-list__body">
                    <span class="map-list__name">${safe(meta.plain)}</span>
                    <span class="map-list__sub">${safe([meta.fantasy, meta.detail].filter(Boolean).join(' · '))}</span>
                  </span>
                  <span class="map-list__state" aria-hidden="true">${locked ? icon('lock', 16) : icon('chevron-right', 16)}</span>
                </button>`;
            }).join('');
            return `
              <section class="map-list__group">
                <h2 class="map-list__title">${icon(region.icon, 18)} ${safe(region.name)}</h2>
                ${items}
              </section>`;
          }).join('')}
        </div>`;
    }

    function searchResultsHtml(query) {
      const q = query.trim().toLowerCase();
      const userLevel = getStudentLevel(S.user);
      const matches = allModules().filter((m) =>
        `${m.plain} ${m.fantasy} ${m.detail} ${m.region}`.toLowerCase().includes(q)
      );
      if (!matches.length) {
        return `<div class="grove-empty"><div class="grove-empty__title">No modules match “${safe(query)}”</div><div class="grove-empty__sub">Try another word, or clear the search.</div></div>`;
      }
      return `
        <div class="map-list">
          ${matches
            .map((m) => {
              const nav = typeof findNavItem === 'function' ? findNavItem(m.route) : null;
              const minLevel = moduleMinLevel(m.id, nav);
              const locked = typeof canAccessLevel === 'function' ? !canAccessLevel(userLevel, minLevel) : false;
              return `
                <button type="button" class="map-list__item ${locked ? 'is-locked' : ''}" data-map-module="${safe(m.id)}">
                  <span class="map-list__icon" aria-hidden="true">${icon(m.icon, 18)}</span>
                  <span class="map-list__body">
                    <span class="map-list__name">${safe(m.plain)}</span>
                    <span class="map-list__sub">${safe([m.fantasy, m.region].filter(Boolean).join(' · '))}${locked ? ` · ${safe(LinGrowShell.unlockText(minLevel))}` : ''}</span>
                  </span>
                  <span class="map-list__state" aria-hidden="true">${locked ? icon('lock', 16) : icon('chevron-right', 16)}</span>
                </button>`;
            })
            .join('')}
        </div>`;
    }

    function renderContent() {
      if (!content) return;
      if (state.search.trim()) {
        content.innerHTML = searchResultsHtml(state.search);
        return;
      }
      content.innerHTML = state.mode === 'list' ? listHtml() : regionsPathHtml();
    }

    /* ------------------------------ events ----------------------------- */
    mount.addEventListener('click', async (e) => {
      const continueBtn = e.target.closest('[data-map-continue]');
      if (continueBtn) {
        openModuleById(continueBtn.getAttribute('data-map-continue'));
        return;
      }

      const goalBtn = e.target.closest('[data-goal]');
      if (goalBtn) {
        const goal = goalBtn.getAttribute('data-goal');
        if (goal === 'daily-challenge') {
          document.getElementById('map-daily')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (goal === 'weak-words') {
          setView('weakwords');
        } else if (goal === 'streak') {
          openModuleById(continueTarget());
        }
        return;
      }

      if (e.target.closest('[data-map-exams]')) {
        setView('exams');
        return;
      }

      const modeBtn = e.target.closest('[data-map-mode]');
      if (modeBtn) {
        state.mode = modeBtn.getAttribute('data-map-mode');
        mount.querySelectorAll('[data-map-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b === modeBtn)));
        renderContent();
        return;
      }

      const regionBtn = e.target.closest('[data-region]');
      if (regionBtn) {
        openRegion(regionBtn.getAttribute('data-region'));
        return;
      }

      const moduleBtn = e.target.closest('[data-map-module]');
      if (moduleBtn) {
        openModuleById(moduleBtn.getAttribute('data-map-module'));
        return;
      }

      /* ---------- daily challenge ---------- */
      const dc = state.dc;
      const a = dc.assignment;
      if (!a) return;

      const wordBtn = e.target.closest('[data-dc-word]');
      if (wordBtn) {
        dc.wordIdx = Number(wordBtn.getAttribute('data-dc-word'));
        dc.mode = 'word';
        const w = (a.words || [])[dc.wordIdx];
        if (w && !w.viewed && a.status !== 'completed') {
          try {
            const res = await Api.completeDailyChallengeWord(a.id, w._id, 'view');
            if (res?.assignment) dc.assignment = res.assignment;
          } catch (_) {}
        }
        renderTop();
        return;
      }

      if (e.target.closest('[data-dc-speak]')) {
        const w = (a.words || [])[dc.wordIdx];
        if (w && typeof SpeechOutput !== 'undefined') SpeechOutput.speak(w.word);
        return;
      }

      const learnedBtn = e.target.closest('[data-dc-learned]');
      if (learnedBtn && !dc.busy) {
        const w = (a.words || [])[dc.wordIdx];
        if (!w) return;
        dc.busy = true;
        try {
          const res = await Api.completeDailyChallengeWord(a.id, w._id, 'complete');
          if (res?.assignment) dc.assignment = res.assignment;
          const prog = dc.assignment?.progress || {};
          if (prog.quizUnlocked) dc.mode = 'quiz';
          else {
            const next = (dc.assignment.words || []).findIndex((x) => !x.completed);
            dc.wordIdx = next >= 0 ? next : dc.wordIdx;
            dc.mode = 'word';
          }
        } catch (err) {
          toast(err.message || 'Could not update word', 'coral');
        }
        dc.busy = false;
        renderTop();
        return;
      }

      if (e.target.closest('[data-dc-next]')) {
        const next = (a.words || []).findIndex((x) => !x.completed);
        dc.wordIdx = next >= 0 ? next : dc.wordIdx;
        renderTop();
        return;
      }

      if (e.target.closest('[data-dc-start]')) {
        dc.mode = 'quiz';
        renderTop();
        return;
      }

      if (e.target.closest('[data-dc-close]')) {
        dc.mode = 'closed';
        renderTop();
        return;
      }

      const submitBtn = e.target.closest('[data-dc-submit]');
      if (submitBtn && !dc.busy) {
        const answers = Array((a.quizQuestions || []).length).fill(null);
        mount.querySelectorAll('[data-map-q]').forEach((input) => {
          if (input.checked) answers[Number(input.getAttribute('data-map-q'))] = Number(input.value);
        });
        if (answers.some((x) => x === null)) {
          toast('Answer every question first', 'amber');
          return;
        }
        dc.busy = true;
        renderTop();
        try {
          const res = await Api.submitDailyChallenge(a.id, answers);
          dc.result = res?.quizResult || res || {};
          dc.mode = 'closed';
          const fresh = await Api.dailyChallengeToday().catch(() => null);
          if (fresh?.assignment) {
            state.daily = fresh;
            dc.assignment = fresh.assignment;
          }
          toast('Challenge submitted!', 'sprout');
        } catch (err) {
          toast(err.message || 'Could not submit challenge', 'coral');
        }
        dc.busy = false;
        renderTop();
      }
    });

    mount.addEventListener('input', (e) => {
      if (e.target.id === 'map-search-input') {
        state.search = e.target.value;
        renderContent();
      }
    });

    /* ------------------------------- start ----------------------------- */
    renderContent();
    await load();
  };
})();
