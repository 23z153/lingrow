/* ==========================================================================
   LinGrow AI — Map home (Phase 3)
   The Dragon Kingdom as a structured learning path:
     Continue · 3-step daily goal · upcoming exams · five regions
   Plus search and a list view. Data comes from existing APIs only.
   ========================================================================== */

window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

(function () {
  const LAST_VIEW_KEY = 'lingrow_current_view';
  const MODE_KEY = 'lingrow_map_mode';

  function savedMode() {
    try {
      return localStorage.getItem(MODE_KEY) === 'list' ? 'list' : 'path';
    } catch (_) {
      return 'path';
    }
  }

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

  function greeting() {
    const hour = new Date().getHours();
    return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  }

  function firstName() {
    const name = (typeof S !== 'undefined' && S.user && S.user.name) || 'learner';
    return String(name).trim().split(/\s+/)[0] || 'learner';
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
      mode: savedMode(),
      search: '',
      overview: null,
      activity: null,
      daily: null,
      weak: null,
      exams: [],
      errors: {},
      goalLoaded: false,
      examsLoaded: false,
      dailyLoaded: false,
      overviewLoaded: false,
      activityLoaded: false,
      weakLoaded: false,
      scrolledToCurrent: false,
      dc: { assignment: null, mode: 'closed', wordIdx: 0, answers: [], result: null, busy: false },
    };

    mount.innerHTML = `
      <div class="map-home home">
        <div class="home__main">
          <header class="home__greeting">
            <h1 class="home__title">${safe(greeting())}, ${safe(firstName())}</h1>
            <p class="home__sub">Your Dragon Academy path</p>
          </header>

          <div id="home-hero"></div>
          <div id="map-top"></div>
          <div id="home-keep"></div>
          <div id="home-recents"></div>

          <div class="map-toolbar">
            <div class="map-search">
              ${icon('search', 18)}
              <input class="grove-input" id="map-search-input" type="search" placeholder="Search modules…" aria-label="Search modules" autocomplete="off">
            </div>
            <div class="grove-seg" role="group" aria-label="View mode">
              <button type="button" data-map-mode="path" aria-pressed="${state.mode === 'path'}">Path</button>
              <button type="button" data-map-mode="list" aria-pressed="${state.mode === 'list'}">List</button>
            </div>
          </div>
          <div id="map-content"></div>
        </div>

        <aside class="home__rail" aria-label="Today at a glance">
          <div id="home-ring"></div>
          <div id="home-stats"></div>
          <div id="home-week"></div>
          <div id="home-words"></div>
        </aside>
      </div>`;

    const top = mount.querySelector('#map-top');
    const content = mount.querySelector('#map-content');
    // Bind to the map root (recreated each render), not the persistent mount,
    // so listeners never stack when the map is opened again.
    const root = mount.querySelector('.map-home');
    const q = (sel) => mount.querySelector(sel);

    /* ------------------------------ data ------------------------------ */
    const load = async () => {
      state.errors = {};
      state.goalLoaded = false;
      state.examsLoaded = false;
      state.dailyLoaded = false;
      state.overviewLoaded = false;
      state.activityLoaded = false;
      state.weakLoaded = false;
      renderAll();

      const overviewP = Api.dashboardOverview()
        .then((r) => { state.overview = r; state.overviewLoaded = true; })
        .catch(() => { state.errors.overview = true; });
      const activityP = Api.dashboardActivity()
        .then((r) => { state.activity = r; state.activityLoaded = true; })
        .catch(() => { state.errors.activity = true; });
      const dailyP = Api.dailyChallengeToday()
        .then((r) => { state.daily = r; state.dc.assignment = r?.assignment || null; })
        .catch(() => { state.errors.daily = true; });
      const weakP = Api.getWeakWordsDaily()
        .then((r) => { state.weak = r; state.weakLoaded = true; })
        .catch(() => { state.errors.weak = true; });
      const examsP = Api.myExams()
        .then((r) => { state.exams = Array.isArray(r?.exams) ? r.exams : []; })
        .catch(() => { state.errors.exams = true; });

      // Each widget paints as soon as its own data is ready.
      await dailyP;
      state.dailyLoaded = true;
      renderAll();

      await Promise.allSettled([overviewP, activityP, weakP]);
      state.goalLoaded = true;
      state.errors.goal = Boolean(state.errors.overview && state.errors.weak && state.errors.daily);
      renderAll();

      await examsP;
      state.examsLoaded = true;
      renderAll();
    };

    function widgetLoadingHtml(label) {
      return `<div class="map-widget map-widget--loading">${icon('activity', 18)} ${safe(label)}</div>`;
    }

    function widgetErrorHtml(label) {
      return `
        <div class="map-widget map-widget--error" role="alert">
          <span>${icon('activity', 18)} ${safe(label)}</span>
          <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-map-retry>Retry</button>
        </div>`;
    }

    /* ----------------------------- widgets ---------------------------- */
    function heroHtml() {
      const id = continueTarget();
      const meta = LinGrowShell.moduleMeta(id);
      const region = REGIONS.find((r) => r.key === moduleRegionKey(id));
      const userLevel = getStudentLevel(S.user);
      const counts = region ? LinGrowShell.regionOpenCount(region, userLevel) : { open: 0, total: 0 };
      const pct = counts.total ? Math.round((counts.open / counts.total) * 100) : 0;
      return `
        <section class="home-hero" aria-labelledby="home-hero-title">
          <div class="home-hero__body">
            <div class="home-hero__eyebrow">${icon('play', 14)} Continue learning</div>
            <h2 class="home-hero__title" id="home-hero-title">${safe(meta.plain)}</h2>
            <p class="home-hero__meta">${safe(region ? region.name : 'Dragon Academy')}${meta.fantasy ? ` &middot; ${safe(meta.fantasy)}` : ''} &middot; ${counts.open} of ${counts.total} modules open</p>
            <div class="ui-progress home-hero__bar" role="progressbar" aria-label="Modules open in ${safe(region ? region.name : 'the academy')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
              <div class="ui-progress__fill" style="--pct: ${pct}"></div>
            </div>
            <button type="button" class="ui-btn home-hero__btn" data-map-continue="${safe(id)}">Continue</button>
          </div>
          <div class="home-hero__ignis" aria-hidden="true">${Ignis.render('idle', 132)}</div>
        </section>`;
    }

    function todayGoalSteps() {
      const assignment = state.dc.assignment;
      const prog = assignment?.progress || {};
      const weakDone = Number(state.weak?.wordsLearntToday || 0) >= Number(state.weak?.dailyGoal || 5);
      const steps = [];
      if (assignment) {
        steps.push({
          id: 'daily-challenge',
          label: 'Vocabulary challenge',
          detail: `${prog.completedCount || 0}/${prog.totalWords || 5} words`,
          done: assignment.status === 'completed',
          icon: 'book-open',
        });
      }
      if (state.weak && !state.errors.weak) {
        steps.push({
          id: 'weak-words',
          label: 'Weak words',
          detail: `${state.weak.wordsLearntToday || 0}/${state.weak.dailyGoal || 5} today`,
          done: weakDone,
          icon: 'target',
        });
      }
      if (state.overview && !state.errors.overview) {
        steps.push({
          id: 'streak',
          label: 'Keep your streak',
          detail: state.overview?.streaks?.activeToday ? 'Active today' : 'Do one activity',
          done: Boolean(state.overview?.streaks?.activeToday),
          icon: 'flame',
        });
      }
      return steps;
    }

    function dailyGoalHtml() {
      const steps = todayGoalSteps();
      const doneCount = steps.filter((s) => s.done).length;

      return `
        <section class="map-widget" aria-labelledby="map-goal-title">
          <div class="map-widget__head">
            <h2 class="map-widget__title" id="map-goal-title">${icon('activity', 18)} Today's quest</h2>
            ${steps.length ? `<span class="map-widget__meta">${doneCount} of ${steps.length} done</span>` : ''}
          </div>
          ${steps.length ? `<ol class="map-goal">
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
          </ol>` : '<div class="map-widget__empty">Nothing due today. Pick a region below to keep going.</div>'}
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
          <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-map-exams>Open Exam Hall</button>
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
              <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-dc-close>Close</button>
              <button type="button" class="ui-btn ui-btn--sm" data-dc-submit ${dc.busy ? 'disabled' : ''}>${dc.busy ? 'Submitting…' : 'Submit answers'}</button>
            </div>
          </div>`;
      } else if (dc.result) {
        body = `
          <div class="grove-feedback grove-feedback--ok map-daily__feedback">
            <div class="grove-feedback__title">${icon('check', 16)} Challenge complete</div>
            <div>Score: ${dc.result.correctCount ?? '-'}/${quizQuestions.length || 5} (${dc.result.score ?? '-'}%). Your streak and activity were updated.</div>
            <div class="grove-actions"><button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-dc-close>Close</button></div>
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
              <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-dc-close>Close</button>
              ${!w.completed ? `<button type="button" class="ui-btn ui-btn--sm" data-dc-learned ${dc.busy ? 'disabled' : ''}>Mark as learned</button>` : `<button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-dc-next>Next word</button>`}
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
          <div class="map-widget__meta map-daily__hint">${isCompleted ? 'Completed today' : prog.quizUnlocked ? 'All words seen — quiz unlocked.' : 'Open each word to unlock the quiz.'}</div>
          <div class="grove-actions">
            ${isCompleted ? '' : `<button type="button" class="ui-btn ui-btn--sm" data-dc-start ${prog.quizUnlocked ? '' : 'disabled'}>${prog.quizUnlocked ? 'Start quiz' : 'Quiz locked'}</button>`}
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

    function ringHtml(steps) {
      if (!steps.length) return '';
      const done = steps.filter((s) => s.done).length;
      const pct = Math.round((done / steps.length) * 100);
      return `
        <section class="home-card home-ring" aria-labelledby="home-ring-title">
          <h2 class="home-card__title" id="home-ring-title">Today's goal</h2>
          <div class="home-ring__row">
            <div class="ui-progress--ring" style="--pct: ${pct}" role="img" aria-label="Daily goal: ${done} of ${steps.length} done">
              <span class="ui-progress__value">${pct}%</span>
            </div>
            <div class="home-ring__text"><b>${done} of ${steps.length}</b><span>steps done today</span></div>
          </div>
        </section>`;
    }

    function statsHtml() {
      const o = state.overview;
      if (!o) return '';
      const streaks = o.streaks || {};
      const level = o.levelProgress || {};
      return `
        <section class="home-card" aria-labelledby="home-stats-title">
          <h2 class="home-card__title" id="home-stats-title">Your progress</h2>
          <div class="home-stats">
            <div class="home-stat">
              <span class="home-stat__icon home-stat__icon--streak" aria-hidden="true">${icon('flame', 18)}</span>
              <span class="home-stat__value num">${streaks.currentStreak || 0}<small> days</small></span>
              <span class="home-stat__label">Streak &middot; best ${streaks.longestStreak || 0}</span>
            </div>
            <div class="home-stat">
              <span class="home-stat__icon home-stat__icon--xp" aria-hidden="true">${icon('zap', 18)}</span>
              <span class="home-stat__value num">${Number(o.xp || 0).toLocaleString()}<small> XP</small></span>
              <span class="home-stat__label">Total XP</span>
            </div>
            <div class="home-stat">
              <span class="home-stat__icon" aria-hidden="true">${icon('shield', 18)}</span>
              <span class="home-stat__value">${safe(level.level || 'Beginner')}</span>
              <span class="home-stat__label">${safe(level.tierTitle || 'Learner rank')}</span>
            </div>
          </div>
        </section>`;
    }

    function weekHtml() {
      const cal = state.activity;
      if (!cal || !Array.isArray(cal.days)) return '';
      const past = cal.days.filter((d) => !d.isFuture).slice(-7);
      if (!past.length) return '';
      const values = past.map((d) => Number(d.xpEarned || d.totalActivities || 0));
      const max = Math.max(1, ...values);
      const totalXp = past.reduce((n, d) => n + Number(d.xpEarned || 0), 0);
      const activeDays = past.filter((d) => d.totalActivities > 0).length;
      const dayLabel = (dateStr) => new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
      return `
        <section class="home-card" aria-labelledby="home-week-title">
          <h2 class="home-card__title" id="home-week-title">This week</h2>
          <div class="home-week" role="img" aria-label="${activeDays} active days and ${totalXp} XP in the last ${past.length} days">
            ${past.map((d, i) => {
              const h = Math.round((values[i] / max) * 100);
              return `<div class="home-week__col">
                <span class="home-week__bar" style="--h: ${h}"></span>
                <span class="home-week__day">${dayLabel(d.dateStr)}</span>
              </div>`;
            }).join('')}
          </div>
          <p class="home-card__note">${activeDays} active days &middot; ${totalXp} XP in the last ${past.length} days</p>
        </section>`;
    }

    function wordsHtml() {
      const words = state.overview?.recentlyMasteredVocabulary || [];
      if (!words.length) return '';
      return `
        <section class="home-card" aria-labelledby="home-words-title">
          <h2 class="home-card__title" id="home-words-title">Recently mastered</h2>
          <div class="home-words">
            ${words.slice(0, 8).map((w) => `<span class="home-word" title="${safe(w.source || '')}">${safe(w.word)}</span>`).join('')}
          </div>
        </section>`;
    }

    function renderHero() {
      const host = q('#home-hero');
      if (host) host.innerHTML = heroHtml();
    }

    function renderTop() {
      if (!top) return;
      const goal = state.errors.goal
        ? widgetErrorHtml('We could not load your daily goal.')
        : state.goalLoaded ? dailyGoalHtml() : widgetLoadingHtml('Loading your daily goal…');
      const exams = state.errors.exams
        ? widgetErrorHtml('We could not load your exams.')
        : state.examsLoaded ? examsBannerHtml() : '';
      const daily = state.errors.daily
        ? widgetErrorHtml('We could not load the vocabulary challenge.')
        : state.dailyLoaded ? dailyChallengeHtml() : widgetLoadingHtml('Loading the vocabulary challenge…');
      top.innerHTML = `${goal}${exams}${daily}`;
    }

    function renderRail() {
      const ring = q('#home-ring');
      if (ring) {
        ring.innerHTML = state.errors.goal
          ? widgetErrorHtml('We could not load your goal.')
          : state.goalLoaded ? ringHtml(todayGoalSteps()) : widgetLoadingHtml('Loading today…');
      }
      const stats = q('#home-stats');
      if (stats) {
        stats.innerHTML = state.errors.overview
          ? widgetErrorHtml('We could not load your progress.')
          : state.overviewLoaded ? statsHtml() : widgetLoadingHtml('Loading your progress…');
      }
      const week = q('#home-week');
      if (week) {
        week.innerHTML = state.errors.activity
          ? widgetErrorHtml('We could not load this week.')
          : state.activityLoaded ? weekHtml() : widgetLoadingHtml('Loading this week…');
      }
      const words = q('#home-words');
      if (words) words.innerHTML = state.overviewLoaded ? wordsHtml() : '';
    }

    function keepPractisingHtml() {
      const userLevel = getStudentLevel(S.user);
      const cont = moduleRegionKey(continueTarget());
      const ordered = [...REGIONS].sort((a, b) => (a.key === cont ? -1 : b.key === cont ? 1 : 0));
      return `
        <section aria-labelledby="home-keep-title">
          <div class="home-section-head">
            <h2 class="home-section-title" id="home-keep-title">Keep practising</h2>
            <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" data-map-kingdoms>All regions ${icon('arrow-right', 16)}</button>
          </div>
          <div class="home-keep">
            ${ordered.slice(0, 4).map((r) => {
              const { open, total } = LinGrowShell.regionOpenCount(r, userLevel);
              const pct = total ? Math.round((open / total) * 100) : 0;
              return `
                <button type="button" class="home-keep__card" data-region="${r.key}">
                  <span class="home-keep__icon" aria-hidden="true">${icon(r.icon, 20)}</span>
                  <span class="home-keep__name">${safe(r.name)}</span>
                  <span class="home-keep__meta">${open} of ${total} modules open</span>
                  <span class="ui-progress home-keep__bar" aria-hidden="true"><span class="ui-progress__fill" style="--pct: ${pct}"></span></span>
                </button>`;
            }).join('')}
          </div>
        </section>`;
    }

    function recommendationsHtml() {
      const items = [];
      if (state.weak && !state.errors.weak) {
        items.push({ id: 'weakwords', icon: 'target', title: 'Weak words review', meta: `${state.weak.wordsLearntToday || 0} of ${state.weak.dailyGoal || 5} done today`, action: 'Review' });
      }
      const contId = continueTarget();
      const meta = LinGrowShell.moduleMeta(contId);
      items.push({ id: contId, icon: meta.icon || 'book-open', title: meta.plain, meta: meta.fantasy || 'Continue your current realm', action: 'Open', module: true });
      return `
        <section aria-labelledby="home-rec-title">
          <h2 class="home-section-title" id="home-rec-title">Recommended for you</h2>
          <div class="home-rec">
            ${items.slice(0, 2).map((it) => `
              <button type="button" class="ui-card home-rec__card" ${it.module ? `data-map-continue="${safe(it.id)}"` : `data-rec="${safe(it.id)}"`}>
                <span class="home-rec__icon" aria-hidden="true">${icon(it.icon, 20)}</span>
                <span class="home-rec__body">
                  <span class="home-rec__title">${safe(it.title)}</span>
                  <span class="home-rec__meta">${safe(it.meta)}</span>
                </span>
                <span class="home-rec__action">${safe(it.action)} ${icon('chevron-right', 16)}</span>
              </button>`).join('')}
          </div>
        </section>`;
    }

    function activityIcon(type) {
      const map = { grammar: 'book-open', read_aloud: 'mic', vocabulary: 'book-text', listening: 'headphones', speaking: 'mic', daily_challenge: 'target' };
      return map[type] || 'activity';
    }

    function recentHtml() {
      const items = (state.overview?.recentActivity || []).slice(0, 3);
      if (!items.length) return '';
      return `
        <section aria-labelledby="home-recent-title">
          <h2 class="home-section-title" id="home-recent-title">Recent activity</h2>
          <ul class="home-recent">
            ${items.map((a) => `
              <li class="home-recent__item">
                <span class="home-recent__icon" aria-hidden="true">${icon(activityIcon(a.type), 18)}</span>
                <span class="home-recent__body">
                  <span class="home-recent__title">${safe(a.title || 'Activity')}</span>
                  <span class="home-recent__meta">${safe(timeAgo(a.at))}${a.xpEarned ? ` &middot; +${a.xpEarned} XP` : ''}</span>
                </span>
              </li>`).join('')}
          </ul>
        </section>`;
    }

    function renderExtras() {
      const keep = q('#home-keep');
      if (keep) keep.innerHTML = state.overviewLoaded || state.weakLoaded ? `${recommendationsHtml()}${keepPractisingHtml()}` : '';
      const recents = q('#home-recents');
      if (recents) recents.innerHTML = state.overviewLoaded ? recentHtml() : '';
    }

    function renderAll() {
      renderHero();
      renderTop();
      renderRail();
      renderExtras();
    }

    /* ------------------------------ path ------------------------------ */
    function regionMinLevel(region) {
      const ranks = { Beginner: 1, Intermediate: 2, Advanced: 3 };
      let easiest = null;
      region.modules.forEach((id) => {
        const meta = LinGrowShell.moduleMeta(id);
        const nav = typeof findNavItem === 'function' ? findNavItem(meta.route) : null;
        const level = moduleMinLevel(id, nav);
        if (!easiest || (ranks[level] || 1) < (ranks[easiest] || 3)) easiest = level;
      });
      return easiest || 'Beginner';
    }

    function regionsPathHtml() {
      const userLevel = getStudentLevel(S.user);
      const contRegion = moduleRegionKey(continueTarget());
      return `
        <ol class="grove-path">
          ${REGIONS.map((r) => {
            const { open, total } = LinGrowShell.regionOpenCount(r, userLevel);
            const pct = total ? Math.round((open / total) * 100) : 0;
            const locked = open === 0;
            const current = r.key === contRegion && !locked;
            const complete = open === total;
            const requiredLevel = locked ? regionMinLevel(r) : '';
            const stateClass = current ? 'is-current' : locked ? 'is-locked' : complete ? 'is-complete' : 'is-available';
            return `
              <li class="grove-path__region ${stateClass}">
                <button type="button" class="grove-path__node" data-region="${r.key}" ${locked ? `data-locked-level="${safe(requiredLevel)}"` : ''} aria-label="${safe(r.name)}${locked ? ` (locked, reach ${safe(requiredLevel)})` : ''}">
                  <span class="grove-path__icon" aria-hidden="true">${icon(locked ? 'lock' : r.icon, 22)}</span>
                  <span class="grove-path__body">
                    <span class="grove-path__name">${safe(r.name)}${current ? ' <span class="grove-path__current">You are here</span>' : ''}${locked ? ' <span class="grove-path__current">Locked</span>' : ''}</span>
                    <span class="grove-path__plain">${safe(r.plain)}</span>
                  </span>
                  <span class="grove-path__meta">${locked ? safe(`Reach ${requiredLevel}`) : `${open} of ${total} open`}</span>
                </button>
                <div class="grove-path__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${safe(r.name)} modules open">
                  <span style="--pct:${pct}"></span>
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
        return `<div class="grove-empty">
          <div class="grove-empty__title">No modules match “${safe(query)}”</div>
          <div class="grove-empty__sub">Try another word, or clear the search.</div>
          <div class="grove-actions"><button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-map-clear>Clear search</button></div>
        </div>`;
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
    root.addEventListener('click', async (e) => {
      const continueBtn = e.target.closest('[data-map-continue]');
      if (continueBtn) {
        openModuleById(continueBtn.getAttribute('data-map-continue'));
        return;
      }

      if (e.target.closest('[data-map-kingdoms]')) {
        setView('kingdoms');
        return;
      }

      const recBtn = e.target.closest('[data-rec]');
      if (recBtn) {
        setView(recBtn.getAttribute('data-rec'));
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

      if (e.target.closest('[data-map-retry]')) {
        load();
        return;
      }

      if (e.target.closest('[data-map-clear]')) {
        state.search = '';
        const input = mount.querySelector('#map-search-input');
        if (input) {
          input.value = '';
          input.focus();
        }
        renderContent();
        return;
      }

      const modeBtn = e.target.closest('[data-map-mode]');
      if (modeBtn) {
        state.mode = modeBtn.getAttribute('data-map-mode');
        try { localStorage.setItem(MODE_KEY, state.mode); } catch (_) {}
        mount.querySelectorAll('[data-map-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b === modeBtn)));
        renderContent();
        return;
      }

      const regionBtn = e.target.closest('[data-region]');
      if (regionBtn) {
        const lockedLevel = regionBtn.getAttribute('data-locked-level');
        const regionKey = regionBtn.getAttribute('data-region');
        if (lockedLevel) {
          const region = REGIONS.find((r) => r.key === regionKey) || { name: 'This region' };
          LinGrowShell.openSheet({
            title: `${region.name} is locked`,
            body: `<p>${safe(LinGrowShell.unlockText(lockedLevel))}</p>`,
            actions: [
              { label: 'See my level', class: 'ui-btn--secondary', onClick: () => setView('progress') },
              { label: 'Close', class: 'ui-btn--ghost' },
            ],
          });
        } else {
          openRegion(regionKey);
        }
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

    root.addEventListener('input', (e) => {
      if (e.target.id === 'map-search-input') {
        state.search = e.target.value;
        renderContent();
      }
    });

    /* ------------------------------- start ----------------------------- */
    function scrollToCurrent() {
      if (state.scrolledToCurrent || state.search.trim() || state.mode !== 'path') return;
      state.scrolledToCurrent = true;
      const current = content.querySelector('.grove-path__region.is-current');
      const scroller = document.getElementById('view');
      if (!current || !scroller) return;
      const rect = current.getBoundingClientRect();
      const viewRect = scroller.getBoundingClientRect();
      // Only move when the current step is actually out of view; never focus it.
      if (rect.top < viewRect.top || rect.bottom > viewRect.bottom) {
        current.scrollIntoView({ block: 'center' });
      }
    }

    renderContent();
    await load();
    scrollToCurrent();
  };
})();
