/* ==========================================================================
   LinGrow AI — Home dashboard (Dragon Academy / Stitch design)
   The Dragon Academy Home renderer:
     greeting + quest -> hero -> learning path -> today's quest ->
     daily vocabulary challenge -> recommendations + recent activity ->
     right rail (goal, streak/XP, weekly activity, achievements, words)
   Data comes from existing authenticated APIs and cached app state only.
   ========================================================================== */

window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

(function () {
  const LAST_VIEW_KEY = 'lingrow_current_view';
  const MODE_KEY = 'lingrow_map_mode';

  const REGION_MEDIA = {
    build: 'img/stitch/region_grammar_castle.jpg',
    listen: 'img/stitch/region_vocab_library.jpg',
    speak: 'img/stitch/region_speaking_arena.jpg',
    together: 'img/stitch/region_whispering_grove.jpg',
    prove: 'img/stitch/region_world_stage.jpg',
  };
  const HERO_IMAGE = 'img/stitch/ignis_academy_hero.jpg';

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

  const ACTIVITY_REGION = {
    grammar: 'Build',
    vocabulary: 'Build',
    idioms: 'Build',
    weak_words: 'Build',
    daily_challenge: 'Build',
    listening: 'Listen and read',
    reading: 'Listen and read',
    story: 'Listen and read',
    discover: 'Listen and read',
    read_aloud: 'Speak',
    speaking: 'Speak',
    simulation: 'Speak',
    world_stage: 'Speak',
    debate: 'Together',
    peer: 'Together',
    exam: 'Prove',
    exams: 'Prove',
    adventure: 'Prove',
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

  function regionStatus(region, userLevel, contRegion) {
    const counts = LinGrowShell.regionOpenCount(region, userLevel);
    const pct = counts.total ? Math.round((counts.open / counts.total) * 100) : 0;
    const locked = counts.open === 0;
    const current = region.key === contRegion && !locked;
    const complete = !locked && !current && counts.total > 0 && counts.open === counts.total;
    const requiredLevel = locked ? regionMinLevel(region) : '';
    return { ...counts, pct, locked, current, complete, requiredLevel };
  }

  function activityIcon(type) {
    const map = {
      grammar: 'book-open',
      read_aloud: 'mic',
      vocabulary: 'book-text',
      listening: 'headphones',
      speaking: 'mic',
      daily_challenge: 'target',
      exam: 'clipboard-check',
      exams: 'clipboard-check',
      debate: 'users',
    };
    return map[type] || 'activity';
  }

  // Some stored activity items use raw slugs ("learning") as their title.
  // Keep real titles when present, but show a readable label for raw slugs.
  function activityTitle(item) {
    const title = String(item?.title || '').trim();
    const type = String(item?.type || '').trim();
    const raw = !title || title.toLowerCase() === 'learning' || title.toLowerCase() === type.toLowerCase();
    if (!raw) return title;
    const labels = {
      learning: 'Learning practice',
      grammar: 'Grammar practice',
      vocabulary: 'Vocabulary practice',
      reading: 'Reading practice',
      listening: 'Listening practice',
      speaking: 'Speaking practice',
      read_aloud: 'Read aloud practice',
      idioms: 'Idioms practice',
      weak_words: 'Weak words revision',
      daily_challenge: 'Daily vocabulary challenge',
      debate: 'Group discussion',
      exam: 'Exam attempt',
      exams: 'Exam attempt',
      simulation: 'Speaking simulator',
      world_stage: 'World stage',
      adventure: 'Adventure',
    };
    return labels[type] || 'Activity';
  }

  function badgeIcon(key) {
    const k = String(key || '');
    if (/streak|flame/.test(k)) return 'flame';
    if (/speak|read_aloud|debate|rebuttal/.test(k)) return 'mic';
    if (/vocab|word|read|grammar|curious|book/.test(k)) return 'book-open';
    if (/flight|dragon|legend/.test(k)) return 'sparkles';
    return 'trophy';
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
      progress: null,
      errors: {},
      loaded: {
        overview: false,
        activity: false,
        daily: false,
        weak: false,
        exams: false,
        progress: false,
      },
      scrolledToCurrent: false,
      dc: { assignment: null, mode: 'closed', wordIdx: 0, answers: [], result: null, busy: false },
    };

    function profileSubtitle() {
      const student = state.overview?.student || {};
      const parts = [student.department, student.batch].filter(Boolean);
      if (parts.length) return parts.join(' · ');
      const lp = state.overview?.levelProgress;
      if (lp?.tierTitle && lp?.level) return `${lp.tierTitle} · ${lp.level} learner`;
      const user = (typeof S !== 'undefined' && S.user) || {};
      const level = typeof getStudentLevel === 'function' ? getStudentLevel(user) : (user.level || 'Beginner');
      const tier = typeof LinGrowShell !== 'undefined' && LinGrowShell.tierTitleFor
        ? LinGrowShell.tierTitleFor(level)
        : level;
      return `${tier} · ${level} learner`;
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
          detail: `${prog.completedCount || 0}/${prog.totalWords || assignment.words?.length || 5} words`,
          done: assignment.status === 'completed',
          icon: 'book-open',
        });
      }
      if (state.weak && !state.errors.weak && Array.isArray(state.weak.words) && state.weak.words.length > 0) {
        steps.push({
          id: 'weak-words',
          label: 'Weak words',
          detail: `${state.weak.wordsLearntToday || 0}/${state.weak.dailyGoal || state.weak.words.length || 5} today`,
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

    function questPillHtml() {
      const allLoaded = state.loaded.overview && state.loaded.weak && state.loaded.daily;
      const allFailed = state.errors.overview && state.errors.weak && state.errors.daily;
      let text = "Today's quest";
      if (allFailed) text = "Today's quest unavailable";
      else if (allLoaded) {
        const steps = todayGoalSteps();
        if (!steps.length) text = "Today's quest · all caught up";
        else {
          const done = steps.filter((s) => s.done).length;
          text = `Today's quest: ${done}/${steps.length} steps done`;
        }
      }
      const todayXp = Number(state.overview?.stats?.todayXp || 0);
      const xpChip = state.loaded.overview && !state.errors.overview
        ? `<span class="da-quest-pill__xp">${todayXp > 0 ? `+${todayXp}` : '0'} XP today</span>`
        : '';
      return `<span class="da-quest-pill__icon" aria-hidden="true">${icon('sparkles', 18)}</span><span>${safe(text)}</span>${xpChip}`;
    }

    mount.innerHTML = `
      <div class="da-home">
        <div class="da-home__main">
          <header class="da-greeting">
            <div class="da-greeting__text">
              <h1 class="da-greeting__title">${safe(greeting())}, ${safe(firstName())}</h1>
              <p class="da-greeting__sub" id="da-greeting-sub">${safe(profileSubtitle())}</p>
            </div>
            <div class="da-quest-pill" id="da-quest-pill" aria-live="polite">${questPillHtml()}</div>
          </header>

          <div id="home-hero"></div>
          <div id="home-exams"></div>

          <section class="da-card da-path-card" aria-labelledby="da-path-title">
            <div class="da-section-head">
              <div class="da-section-head__titles">
                <h2 class="da-section-title" id="da-path-title">Academy learning path</h2>
                <p class="da-section-sub">Five realms from first words to confident public speaking</p>
              </div>
              <button type="button" class="da-btn da-btn--ghost da-btn--sm" data-map-kingdoms>Open full map ${icon('arrow-right', 16)}</button>
            </div>
            <div id="map-content"></div>
            <div class="da-map-toolbar">
              <div class="da-search">
                <span class="da-search__icon" aria-hidden="true">${icon('search', 18)}</span>
                <input class="da-input" id="map-search-input" type="search" placeholder="Search modules..." aria-label="Search modules" autocomplete="off">
              </div>
              <div class="da-seg" role="group" aria-label="View mode">
                <button type="button" data-map-mode="path" aria-pressed="${state.mode === 'path'}">Path</button>
                <button type="button" data-map-mode="list" aria-pressed="${state.mode === 'list'}">List</button>
              </div>
            </div>
          </section>

          <div id="home-quest"></div>
          <div id="home-daily"></div>

          <div class="da-two-col">
            <section class="da-column" aria-labelledby="home-rec-title">
              <h2 class="da-section-title" id="home-rec-title">Recommended for today</h2>
              <div id="home-rec"></div>
            </section>
            <section class="da-column" aria-labelledby="home-recent-title">
              <h2 class="da-section-title" id="home-recent-title">Recently completed</h2>
              <div id="home-recents"></div>
            </section>
          </div>
        </div>

        <aside class="da-home__rail" aria-label="Student progress summary">
          <div id="home-goal"></div>
          <div id="home-stats"></div>
          <div id="home-week"></div>
          <div id="home-ach"></div>
          <div id="home-words"></div>
        </aside>
      </div>`;

    const root = mount.querySelector('.da-home');
    const content = mount.querySelector('#map-content');
    const q = (sel) => mount.querySelector(sel);

    /* ------------------------------ state UI ------------------------------ */
    function skeletonHtml(lines = 2, compact = false, label = 'Loading') {
      const lineHtml = Array.from({ length: lines })
        .map((_, i) => `<span class="da-skeleton ${i === 0 ? 'da-skeleton--wide' : 'da-skeleton--half'}"></span>`)
        .join('');
      return `
        <div class="da-skeleton-card ${compact ? 'da-skeleton-card--compact' : ''}" role="status" aria-live="polite">
          <span class="da-sr-only">${safe(label)}</span>
          <span class="da-skeleton da-skeleton--title"></span>
          ${lineHtml}
        </div>`;
    }

    function errorHtml(message, compact = false) {
      return `
        <div class="da-error-card ${compact ? 'da-error-card--compact' : ''}" role="alert">
          <span class="da-error-card__msg">${icon('activity', 18)}<span>${safe(message)}</span></span>
          <button type="button" class="da-btn da-btn--ghost da-btn--sm" data-map-retry>Retry</button>
        </div>`;
    }

    /* -------------------------------- data -------------------------------- */
    const load = async () => {
      state.errors = {};
      state.overview = null;
      state.activity = null;
      state.daily = null;
      state.weak = null;
      state.exams = [];
      state.progress = null;
      state.dc.assignment = null;
      state.dc.mode = 'closed';
      state.dc.wordIdx = 0;
      state.dc.result = null;
      state.dc.busy = false;
      Object.keys(state.loaded).forEach((key) => { state.loaded[key] = false; });
      renderAll();

      const tasks = [
        Api.dashboardOverview()
          .then((r) => { state.overview = r; })
          .catch(() => { state.errors.overview = true; })
          .finally(() => { state.loaded.overview = true; renderAll(); }),
        Api.dashboardActivity()
          .then((r) => { state.activity = r; })
          .catch(() => { state.errors.activity = true; })
          .finally(() => { state.loaded.activity = true; renderAll(); }),
        Api.dailyChallengeToday()
          .then((r) => {
            state.daily = r;
            state.dc.assignment = r?.assignment || null;
            state.dc.mode = 'closed';
            state.dc.wordIdx = 0;
            state.dc.result = null;
          })
          .catch(() => { state.errors.daily = true; })
          .finally(() => { state.loaded.daily = true; renderAll(); }),
        Api.getWeakWordsDaily()
          .then((r) => { state.weak = r; })
          .catch(() => { state.errors.weak = true; })
          .finally(() => { state.loaded.weak = true; renderAll(); }),
        Api.myExams()
          .then((r) => { state.exams = Array.isArray(r?.exams) ? r.exams : []; })
          .catch(() => { state.errors.exams = true; })
          .finally(() => { state.loaded.exams = true; renderAll(); }),
        Api.myProgress()
          .then((r) => { state.progress = r; })
          .catch(() => { state.errors.progress = true; })
          .finally(() => { state.loaded.progress = true; renderAll(); }),
      ];

      await Promise.allSettled(tasks);
    };

    /* ------------------------------- hero --------------------------------- */
    function heroHtml() {
      const id = continueTarget();
      const meta = LinGrowShell.moduleMeta(id);
      const regionKey = moduleRegionKey(id);
      const region = REGIONS.find((r) => r.key === regionKey);
      const userLevel = getStudentLevel(S.user);
      const counts = region ? LinGrowShell.regionOpenCount(region, userLevel) : { open: 0, total: 0 };
      const pct = counts.total ? Math.round((counts.open / counts.total) * 100) : 0;
      const regionName = region ? region.name : 'Dragon Academy';
      const descParts = [meta.detail, `${counts.open} of ${counts.total} modules open in ${regionName}`].filter(Boolean);
      return `
        <section class="da-hero" aria-labelledby="home-hero-title">
          <img class="da-hero__bg" src="${HERO_IMAGE}" alt="" aria-hidden="true">
          <div class="da-hero__overlay" aria-hidden="true"></div>
          <div class="da-hero__content">
            <div class="da-hero__top">
              <div class="da-hero__text">
                <div class="da-hero__badges">
                  <span class="da-badge da-badge--cobalt">${icon('mic', 14)}${safe(regionName)} · ${safe(meta.plain)}</span>
                  <span class="da-badge da-badge--dark-muted">${icon('clock', 14)}${counts.open}/${counts.total} modules open</span>
                </div>
                <h2 class="da-hero__title" id="home-hero-title">${safe(meta.plain)}</h2>
                <p class="da-hero__desc">${safe(descParts.join(' · '))}</p>
              </div>
              <img class="da-hero__thumb" src="${HERO_IMAGE}" alt="Ignis the academy dragon">
            </div>
            <div class="da-hero__progress">
              <div class="da-hero__progress-head">
                <span>Realm access</span>
                <span class="da-hero__progress-val">${pct}%</span>
              </div>
              <div class="da-hero__track" role="progressbar" aria-label="Modules open in ${safe(regionName)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
                <div class="da-hero__fill" style="--pct: ${pct}"></div>
              </div>
            </div>
            <div class="da-hero__actions">
              <button type="button" class="da-btn da-btn--primary da-btn--lg" data-map-continue="${safe(id)}">
                ${icon('play', 20)} Continue learning
              </button>
            </div>
          </div>
        </section>`;
    }

    /* ------------------------------- path --------------------------------- */
    function regionsPathHtml() {
      const userLevel = getStudentLevel(S.user);
      const contRegion = moduleRegionKey(continueTarget());
      const contIndex = Math.max(0, REGIONS.findIndex((r) => r.key === contRegion));
      const solidPct = Math.max(12, Math.round(((contIndex + 1) / REGIONS.length) * 100));
      return `
        <div class="da-path-wrap">
          <svg class="da-path-svg" viewBox="0 0 800 80" fill="none" preserveAspectRatio="none" aria-hidden="true">
            <path class="da-path-svg__base" d="M 40 40 C 120 10, 180 10, 220 40 C 260 70, 340 70, 400 40 C 460 10, 540 10, 580 40 C 620 70, 700 70, 760 40"></path>
            <path class="da-path-svg__done" pathLength="100" stroke-dasharray="${solidPct} 100" d="M 40 40 C 120 10, 180 10, 220 40 C 260 70, 340 70, 400 40 C 460 10, 540 10, 580 40 C 620 70, 700 70, 760 40"></path>
          </svg>
          <ol class="da-path-grid">
            ${REGIONS.map((r) => {
              const st = regionStatus(r, userLevel, contRegion);
              const key = st.locked ? 'locked' : st.current ? 'current' : st.complete ? 'complete' : 'open';
              const stateClass = `is-${key}`;
              const metaText = st.locked
                ? `Unlocks at ${st.requiredLevel}`
                : st.current
                  ? `${st.pct}% · ${st.open}/${st.total} modules open`
                  : st.complete
                    ? `All modules open · ${st.open}/${st.total}`
                    : `${st.pct}% open · ${st.open}/${st.total}`;
              const badge = st.locked
                ? `<span class="da-path-media__lock">${icon('lock', 20)}</span>`
                : st.current
                  ? '<span class="da-path-media__badge da-path-media__badge--current">Current</span>'
                  : st.complete
                    ? `<span class="da-path-media__badge da-path-media__badge--complete">${icon('check', 13)}</span>`
                    : `<span class="da-path-media__badge da-path-media__badge--open">${st.pct}%</span>`;
              const trail = st.locked
                ? icon('lock', 20)
                : st.current
                  ? icon('arrow-right', 20)
                  : st.complete
                    ? icon('circle-check', 20)
                    : icon('chevron-right', 20);
              const mediaMod = st.locked
                ? 'da-path-media--locked'
                : st.current
                  ? 'da-path-media--current'
                  : st.complete
                    ? 'da-path-media--complete'
                    : '';
              return `
                <li class="da-path-item">
                  <button type="button" class="da-path-node ${stateClass}" data-region="${safe(r.key)}" ${st.locked ? `data-locked-level="${safe(st.requiredLevel)}"` : ''} aria-label="${safe(r.name)}${st.locked ? ` (locked, unlocks at ${safe(st.requiredLevel)})` : `, ${st.open} of ${st.total} modules open`}">
                    <span class="da-path-media ${mediaMod}">
                      <img src="${REGION_MEDIA[r.key] || REGION_MEDIA.build}" alt="" loading="lazy">
                      ${badge}
                    </span>
                    <span class="da-path-info">
                      <span class="da-path-name">${safe(r.name)}</span>
                      <span class="da-path-meta">${safe(metaText)}</span>
                    </span>
                    <span class="da-path-trail" aria-hidden="true">${trail}</span>
                  </button>
                </li>`;
            }).join('')}
          </ol>
        </div>`;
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
        <div class="da-module-list">
          ${REGIONS.map((region) => {
            const items = region.modules.map((id) => {
              const meta = LinGrowShell.moduleMeta(id);
              const nav = typeof findNavItem === 'function' ? findNavItem(meta.route) : null;
              const minLevel = moduleMinLevel(meta.id, nav);
              const locked = typeof canAccessLevel === 'function' ? !canAccessLevel(userLevel, minLevel) : false;
              return `
                <button type="button" class="da-list-item ${locked ? 'is-locked' : ''}" data-map-module="${safe(id)}">
                  <span class="da-list-item__icon" aria-hidden="true">${icon(meta.icon, 18)}</span>
                  <span class="da-list-item__body">
                    <span class="da-list-item__name">${safe(meta.plain)}</span>
                    <span class="da-list-item__sub">${safe([meta.fantasy, meta.detail].filter(Boolean).join(' · '))}</span>
                  </span>
                  <span class="da-list-item__state" aria-hidden="true">${locked ? icon('lock', 16) : icon('chevron-right', 16)}</span>
                </button>`;
            }).join('');
            return `
              <section class="da-list-group">
                <h3 class="da-list-group__title">${icon(region.icon, 18)} ${safe(region.name)}</h3>
                <div class="da-list">${items}</div>
              </section>`;
          }).join('')}
        </div>`;
    }

    function searchResultsHtml(query) {
      const term = query.trim().toLowerCase();
      const userLevel = getStudentLevel(S.user);
      const matches = allModules().filter((m) =>
        `${m.plain} ${m.fantasy} ${m.detail} ${m.region}`.toLowerCase().includes(term)
      );
      if (!matches.length) {
        return `
          <div class="da-empty">
            <div class="da-empty__title">No modules match "${safe(query)}"</div>
            <div class="da-empty__sub">Try another word, or clear the search.</div>
            <div class="grove-actions"><button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-map-clear>Clear search</button></div>
          </div>`;
      }
      return `
        <div class="da-list">
          ${matches.map((m) => {
            const nav = typeof findNavItem === 'function' ? findNavItem(m.route) : null;
            const minLevel = moduleMinLevel(m.id, nav);
            const locked = typeof canAccessLevel === 'function' ? !canAccessLevel(userLevel, minLevel) : false;
            return `
              <button type="button" class="da-list-item ${locked ? 'is-locked' : ''}" data-map-module="${safe(m.id)}">
                <span class="da-list-item__icon" aria-hidden="true">${icon(m.icon, 18)}</span>
                <span class="da-list-item__body">
                  <span class="da-list-item__name">${safe(m.plain)}</span>
                  <span class="da-list-item__sub">${safe([m.fantasy, m.region].filter(Boolean).join(' · '))}${locked ? ` · ${safe(LinGrowShell.unlockText(minLevel))}` : ''}</span>
                </span>
                <span class="da-list-item__state" aria-hidden="true">${locked ? icon('lock', 16) : icon('chevron-right', 16)}</span>
              </button>`;
          }).join('')}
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

    /* ------------------------------- exams -------------------------------- */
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

    function renderExams() {
      const host = q('#home-exams');
      if (!host) return;
      if (state.errors.exams) {
        host.innerHTML = errorHtml('We could not load your exams.', true);
      } else if (!state.loaded.exams) {
        host.innerHTML = '';
      } else {
        host.innerHTML = examsBannerHtml();
      }
    }

    /* --------------------------- today's quest ---------------------------- */
    function renderQuest() {
      const host = q('#home-quest');
      if (!host) return;
      const allLoaded = state.loaded.overview && state.loaded.weak && state.loaded.daily;
      if (!allLoaded) {
        host.innerHTML = skeletonHtml(3, false, "Loading today's quest...");
        return;
      }
      if (state.errors.overview && state.errors.weak && state.errors.daily) {
        host.innerHTML = errorHtml("We could not load today's quest.");
        return;
      }
      const steps = todayGoalSteps();
      if (!steps.length) {
        host.innerHTML = `
          <section class="da-card da-quest-card" aria-labelledby="da-quest-title">
            <h2 class="da-section-title" id="da-quest-title">Today's quest</h2>
            <div class="da-empty">Nothing due today. Pick a realm above to keep going.</div>
          </section>`;
        return;
      }
      const doneCount = steps.filter((s) => s.done).length;
      host.innerHTML = `
        <section class="da-card da-quest-card" aria-labelledby="da-quest-title">
          <div class="da-section-head">
            <div class="da-section-head__titles">
              <h2 class="da-section-title" id="da-quest-title">Today's quest</h2>
              <p class="da-section-sub">Small steps that keep your dragon flame alive</p>
            </div>
            <span class="da-mono-meta">${doneCount} / ${steps.length} done</span>
          </div>
          <div class="da-quest-grid">
            ${steps.map((s, i) => `
              <button type="button" class="da-quest-step ${s.done ? 'is-done' : ''}" data-goal="${safe(s.id)}">
                <span class="da-quest-step__num" aria-hidden="true">${s.done ? icon('check', 14) : i + 1}</span>
                <span class="da-quest-step__body">
                  <span class="da-quest-step__label">${safe(s.label)}</span>
                  <span class="da-quest-step__detail">${safe(s.detail)}</span>
                </span>
                ${s.done ? '<span class="da-quest-step__state">Done</span>' : `<span class="da-quest-step__chevron" aria-hidden="true">${icon('chevron-right', 16)}</span>`}
              </button>`).join('')}
          </div>
        </section>`;
    }

    /* -------------------------- daily challenge --------------------------- */
    function dailyChallengeHtml() {
      const dc = state.dc;
      const a = dc.assignment;
      if (!a) {
        return `
          <section class="map-widget" id="map-daily" aria-labelledby="map-daily-title">
            <div class="map-widget__head">
              <h2 class="map-widget__title" id="map-daily-title">${icon('book-open', 18)} Vocabulary challenge</h2>
            </div>
            <div class="da-empty">No challenge assigned today.</div>
          </section>`;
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
            ${quizQuestions.map((question) => `
              <fieldset class="map-quiz__q">
                <legend>${safe(question.prompt || question.word || `Question ${question.questionIndex + 1}`)}</legend>
                <div class="map-quiz__opts">
                  ${(question.options || []).map((opt, oi) => `
                    <label class="map-quiz__opt">
                      <input type="radio" name="map-q-${question.questionIndex}" value="${oi}" data-map-q="${question.questionIndex}">
                      <span>${safe(opt)}</span>
                    </label>`).join('')}
                </div>
              </fieldset>`).join('')}
            <div class="grove-actions">
              <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-dc-close>Close</button>
              <button type="button" class="ui-btn ui-btn--sm" data-dc-submit ${dc.busy ? 'disabled' : ''}>${dc.busy ? 'Submitting...' : 'Submit answers'}</button>
            </div>
          </div>`;
      } else if (dc.result) {
        body = `
          <div class="grove-feedback map-daily__feedback">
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
                <div class="map-wordcard__phon">${safe(w.phonetic || w.pronunciation || '')} ${safe(w.partOfSpeech || '')}</div>
              </div>
              <button type="button" class="grove-icon-btn" data-dc-speak aria-label="Listen to pronunciation">${icon('volume-2', 18)}</button>
            </div>
            <div class="map-wordcard__meaning">${safe(w.meaning || '')}</div>
            ${w.exampleSentence ? `<div class="map-wordcard__example">"${safe(w.exampleSentence)}"</div>` : ''}
            ${w.usageContext ? `<div class="map-wordcard__ctx">${safe(w.usageContext)}</div>` : ''}
            <div class="grove-actions">
              <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-dc-close>Close</button>
              ${!w.completed
                ? `<button type="button" class="ui-btn ui-btn--sm" data-dc-learned ${dc.busy ? 'disabled' : ''}>Mark as learned</button>`
                : `<button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" data-dc-next>Next word</button>`}
            </div>
          </div>`;
      } else {
        body = `
          <div class="map-dc-chips">
            ${words.map((word, i) => `
              <button type="button" class="map-dc-chip ${word.completed ? 'is-done' : word.viewed ? 'is-viewed' : ''}" data-dc-word="${i}" aria-pressed="${dc.wordIdx === i}">
                ${word.completed ? icon('check', 13) : icon('circle', 13)}
                <span>${safe(word.word)}</span>
              </button>`).join('')}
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
            <span class="map-widget__meta">${isCompleted ? 'Completed' : `${prog.completedCount || 0}/${prog.totalWords || words.length || 5}`}</span>
          </div>
          ${body}
        </section>`;
    }

    function renderDaily() {
      const host = q('#home-daily');
      if (!host) return;
      if (state.errors.daily) {
        host.innerHTML = errorHtml('We could not load the vocabulary challenge.');
      } else if (!state.loaded.daily) {
        host.innerHTML = skeletonHtml(3, false, 'Loading the vocabulary challenge...');
      } else {
        host.innerHTML = dailyChallengeHtml();
      }
    }

    /* -------------------------- recommended cards -------------------------- */
    function weakRecommendationHtml() {
      if (state.errors.weak) return errorHtml('We could not load weak words.', true);
      if (!state.loaded.weak) return skeletonHtml(1, true, 'Loading weak words...');
      const weak = state.weak || {};
      const total = Array.isArray(weak.words) ? weak.words.length : 0;
      const done = Number(weak.wordsLearntToday || 0);
      const goal = Number(weak.dailyGoal || 0) || total || 5;
      const detail = !total
        ? 'No weak words due today'
        : weak.assessmentCompleted
          ? "Today's review complete"
          : weak.assessmentUnlocked
            ? `${done}/${goal} words done · assessment ready`
            : `${done} of ${goal} words done today`;
      return `
        <article class="da-card da-rec-card">
          <div class="da-rec-card__main">
            <div class="da-rec-card__title-row">
              <span class="da-rec-card__icon" aria-hidden="true">${icon('target', 18)}</span>
              <h3 class="da-rec-card__title">Weak words revision</h3>
            </div>
            <p class="da-rec-card__meta">${safe(detail)}</p>
          </div>
          <button type="button" class="da-btn da-btn--soft" data-rec="weakwords">Review</button>
        </article>`;
    }

    function continueRecommendationHtml() {
      const contId = continueTarget();
      const meta = LinGrowShell.moduleMeta(contId);
      const region = REGIONS.find((r) => r.key === moduleRegionKey(contId));
      const metaText = [meta.detail, region ? region.name : ''].filter(Boolean).join(' · ') || 'Continue your current realm';
      return `
        <button type="button" class="da-card da-rec-card da-rec-card--interactive" data-map-continue="${safe(contId)}">
          <span class="da-rec-card__main">
            <span class="da-rec-card__title-row">
              <span class="da-rec-card__icon da-rec-card__icon--primary" aria-hidden="true">${icon(meta.icon || 'book-open', 18)}</span>
              <span class="da-rec-card__title">${safe(meta.plain)}</span>
            </span>
            <span class="da-rec-card__meta">${safe(metaText)}</span>
          </span>
          <span class="da-rec-card__trail" aria-hidden="true">${icon('arrow-right', 20)}</span>
        </button>`;
    }

    function renderRecommendations() {
      const host = q('#home-rec');
      if (host) host.innerHTML = `${weakRecommendationHtml()}${continueRecommendationHtml()}`;
    }

    /* --------------------------- recent activity --------------------------- */
    function recentHtml() {
      const items = (state.overview?.recentActivity || []).slice(0, 3);
      if (!items.length) {
        return `
          <div class="da-empty">
            <div class="da-empty__title">Nothing completed yet</div>
            <div class="da-empty__sub">Finish a lesson or practice to see it here.</div>
          </div>`;
      }
      return `
        <div class="da-recent-list">
          ${items.map((a) => {
            const region = ACTIVITY_REGION[a.type] || 'Dragon Academy';
            const meta = [region, a.at ? timeAgo(a.at) : ''].filter(Boolean).join(' · ');
            return `
              <div class="da-recent-item">
                <div class="da-recent-item__left">
                  <span class="da-recent-item__icon" aria-hidden="true">${icon(activityIcon(a.type), 18)}</span>
                  <div class="da-recent-item__body">
                    <p class="da-recent-item__title">${safe(activityTitle(a))}</p>
                    <p class="da-recent-item__meta">${safe(meta)}</p>
                  </div>
                </div>
                ${a.xpEarned ? `<span class="da-recent-item__xp">+${Number(a.xpEarned)} XP</span>` : ''}
              </div>`;
          }).join('')}
        </div>`;
    }

    function renderRecents() {
      const host = q('#home-recents');
      if (!host) return;
      if (state.errors.overview) {
        host.innerHTML = errorHtml('We could not load recent activity.', true);
      } else if (!state.loaded.overview) {
        host.innerHTML = skeletonHtml(3, false, 'Loading recent activity...');
      } else {
        host.innerHTML = recentHtml();
      }
    }

    /* ------------------------------- rail --------------------------------- */
    function goalCardHtml() {
      const allLoaded = state.loaded.overview && state.loaded.weak && state.loaded.daily;
      if (!allLoaded) return skeletonHtml(2, false, "Loading today's goal...");
      if (state.errors.overview && state.errors.weak && state.errors.daily) {
        return errorHtml("We could not load today's goal.", true);
      }
      const steps = todayGoalSteps();
      if (!steps.length) {
        return `
          <section class="da-card da-rail-card" aria-labelledby="da-goal-title">
            <h2 class="da-rail-card__title" id="da-goal-title">Today's Goal</h2>
            <div class="da-empty da-empty--panel">No quest steps available today.</div>
          </section>`;
      }
      const done = steps.filter((s) => s.done).length;
      const pct = Math.round((done / steps.length) * 100);
      const circumference = 163.36;
      const offset = circumference * (1 - pct / 100);
      const remaining = steps.length - done;
      const todayXp = Number(state.overview?.stats?.todayXp || 0);
      const note = remaining > 0
        ? `${remaining} step${remaining === 1 ? '' : 's'} left · ${todayXp} XP today`
        : `Quest complete · ${todayXp} XP today`;
      return `
        <section class="da-card da-goal-card" aria-labelledby="da-goal-title">
          <div class="da-ring" role="img" aria-label="Today's goal: ${pct}% complete">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <circle class="da-ring__track" cx="32" cy="32" r="26" fill="none" stroke-width="6"></circle>
              <circle class="da-ring__value" cx="32" cy="32" r="26" fill="none" stroke-width="6" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"></circle>
            </svg>
            <span class="da-ring__label">${pct}%</span>
          </div>
          <div class="da-goal-card__body">
            <h2 class="da-goal-card__title" id="da-goal-title">Today's Goal</h2>
            <p class="da-goal-card__value">${done} / ${steps.length} steps</p>
            <p class="da-goal-card__note">${safe(note)}</p>
          </div>
        </section>`;
    }

    function statsHtml() {
      const o = state.overview;
      if (!o) return '';
      const streaks = o.streaks || {};
      const dragon = o.levelProgress?.dragon || {};
      const xp = Number(o.xp || 0);
      const stageLabel = dragon.stage ? `Dragon stage ${dragon.stage}` : (o.levelProgress?.level || 'Learner');
      const stageNote = dragon.nextStageName && dragon.nextStageName !== 'Max Evolution'
        ? `${Number(dragon.xpToNext || 0).toLocaleString()} XP to ${dragon.nextStageName}`
        : 'Max evolution reached';
      const streakDays = Number(streaks.currentStreak || 0);
      return `
        <div class="da-stats-grid">
          <div class="da-card da-stat-card">
            <div class="da-stat-card__head">
              <span class="da-stat-card__label">Streak</span>
              <span class="da-stat-card__icon da-stat-card__icon--coral" aria-hidden="true">${icon('flame', 20)}</span>
            </div>
            <p class="da-stat-card__value">${streakDays} day${streakDays === 1 ? '' : 's'}</p>
            <span class="da-stat-card__note da-stat-card__note--success">Best: ${Number(streaks.longestStreak || 0)}d</span>
          </div>
          <div class="da-card da-stat-card">
            <div class="da-stat-card__head">
              <span class="da-stat-card__label">${safe(stageLabel)}</span>
              <span class="da-stat-card__icon da-stat-card__icon--amber" aria-hidden="true">${icon('trophy', 20)}</span>
            </div>
            <p class="da-stat-card__value">${xp.toLocaleString()}</p>
            <span class="da-stat-card__note">${safe(stageNote)}</span>
          </div>
        </div>`;
    }

    function weekHtml() {
      const cal = state.activity;
      const days = Array.isArray(cal?.days) ? cal.days : [];
      const past = days.filter((d) => !d.isFuture).slice(-7);
      if (!past.length) {
        return `
          <section class="da-card da-rail-card" aria-labelledby="home-week-title">
            <h2 class="da-rail-card__title" id="home-week-title">Weekly Activity</h2>
            <div class="da-empty da-empty--panel">No activity recorded yet. Complete a practice to start your week.</div>
          </section>`;
      }
      const values = past.map((d) => Number(d.xpEarned || d.totalActivities || 0));
      const max = Math.max(1, ...values);
      const totalXp = past.reduce((n, d) => n + Number(d.xpEarned || 0), 0);
      const activeDays = past.filter((d) => Number(d.totalActivities || 0) > 0).length;
      const peakValue = Math.max(...values);
      const peakIdx = values.findIndex((v) => v === peakValue && v > 0);
      const dayLabel = (dateStr) => {
        const d = new Date(`${dateStr}T00:00:00`);
        return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { weekday: 'narrow' });
      };
      const bars = past.map((d, i) => {
        const value = values[i];
        const h = value > 0 ? Math.max(10, Math.round((value / max) * 100)) : 0;
        const cls = d.isToday ? 'da-week-bar--today' : (i === peakIdx ? 'da-week-bar--peak' : '');
        return `
          <div class="da-week-col ${d.isToday ? 'is-today' : ''}" title="${safe(`${d.dateStr}: ${value} XP`)}">
            <span class="da-week-bar ${cls}" style="--h: ${h}"></span>
            <span class="da-week-day">${safe(dayLabel(d.dateStr))}</span>
          </div>`;
      }).join('');
      return `
        <section class="da-card da-rail-card" aria-labelledby="home-week-title">
          <div class="da-rail-card__head">
            <h2 class="da-rail-card__title" id="home-week-title">Weekly Activity</h2>
            <span class="da-mono-meta">${totalXp} XP</span>
          </div>
          <div class="da-week-bars" role="img" aria-label="${activeDays} active days and ${totalXp} XP in the last ${past.length} days">
            ${bars}
          </div>
          <p class="da-week-note">${activeDays} active day${activeDays === 1 ? '' : 's'} · ${totalXp} XP in the last ${past.length} days</p>
        </section>`;
    }

    function achievementsHtml() {
      const badges = Array.isArray(state.progress?.badges) ? state.progress.badges : [];
      const unlocked = badges.filter((b) => b && b.unlocked);
      if (!unlocked.length) {
        return `
          <section class="da-card da-rail-card" aria-labelledby="home-ach-title">
            <div class="da-rail-card__head">
              <h2 class="da-rail-card__title" id="home-ach-title">Achievements</h2>
              <button type="button" class="da-text-link" data-da-view="progress">View all</button>
            </div>
            <div class="da-empty da-empty--panel">No achievements unlocked yet. Complete activities to earn badges.</div>
          </section>`;
      }
      return `
        <section class="da-card da-rail-card" aria-labelledby="home-ach-title">
          <div class="da-rail-card__head">
            <h2 class="da-rail-card__title" id="home-ach-title">Achievements</h2>
            <button type="button" class="da-text-link" data-da-view="progress">View all</button>
          </div>
          <div class="da-ach-list">
            ${unlocked.slice(0, 2).map((b, i) => `
              <div class="da-ach-item">
                <span class="da-ach-icon ${i === 0 ? 'da-ach-icon--amber' : 'da-ach-icon--cobalt'}" aria-hidden="true">${icon(badgeIcon(b.key), 18)}</span>
                <div class="da-ach-body">
                  <p class="da-ach-name">${safe(b.name || 'Achievement')}</p>
                  <p class="da-ach-desc">${safe(b.description || '')}</p>
                </div>
              </div>`).join('')}
          </div>
        </section>`;
    }

    function wordsHtml() {
      const words = state.overview?.recentlyMasteredVocabulary || [];
      if (!words.length) {
        return `
          <section class="da-card da-rail-card" aria-labelledby="home-words-title">
            <div class="da-rail-card__head">
              <h2 class="da-rail-card__title" id="home-words-title">Recently mastered</h2>
            </div>
            <div class="da-empty da-empty--panel">Mastered words will appear here as you practise.</div>
          </section>`;
      }
      return `
        <section class="da-card da-rail-card" aria-labelledby="home-words-title">
          <div class="da-rail-card__head">
            <h2 class="da-rail-card__title" id="home-words-title">Recently mastered</h2>
            <span class="da-mono-meta">${words.length}</span>
          </div>
          <div class="da-word-chips">
            ${words.slice(0, 10).map((w) => `<span class="da-word-chip" title="${safe(w.source || '')}">${safe(w.word)}</span>`).join('')}
          </div>
        </section>`;
    }

    function renderRail() {
      const goal = q('#home-goal');
      if (goal) goal.innerHTML = goalCardHtml();

      const stats = q('#home-stats');
      if (stats) {
        if (state.errors.overview) stats.innerHTML = errorHtml('We could not load your progress.', true);
        else if (!state.loaded.overview) {
          stats.innerHTML = `
            <div class="da-stats-grid">
              ${skeletonHtml(1, true, 'Loading your streak...')}
              ${skeletonHtml(1, true, 'Loading your XP...')}
            </div>`;
        } else stats.innerHTML = statsHtml();
      }

      const week = q('#home-week');
      if (week) {
        if (state.errors.activity) week.innerHTML = errorHtml('We could not load this week.', true);
        else if (!state.loaded.activity) week.innerHTML = skeletonHtml(2, false, 'Loading this week...');
        else week.innerHTML = weekHtml();
      }

      const ach = q('#home-ach');
      if (ach) {
        if (state.errors.progress) ach.innerHTML = errorHtml('We could not load your achievements.', true);
        else if (!state.loaded.progress) ach.innerHTML = skeletonHtml(2, false, 'Loading achievements...');
        else ach.innerHTML = achievementsHtml();
      }

      const words = q('#home-words');
      if (words) {
        if (state.errors.overview) words.innerHTML = errorHtml('We could not load your vocabulary.', true);
        else if (!state.loaded.overview) words.innerHTML = skeletonHtml(1, false, 'Loading mastered words...');
        else words.innerHTML = wordsHtml();
      }
    }

    function renderAll() {
      if (!root.isConnected) return;
      const sub = q('#da-greeting-sub');
      if (sub) sub.textContent = profileSubtitle();
      const pill = q('#da-quest-pill');
      if (pill) pill.innerHTML = questPillHtml();
      renderExams();
      renderQuest();
      renderDaily();
      renderRecommendations();
      renderRecents();
      renderRail();
    }

    /* ------------------------------ events -------------------------------- */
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

      const viewBtn = e.target.closest('[data-da-view]');
      if (viewBtn) {
        setView(viewBtn.getAttribute('data-da-view'));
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
        renderDaily();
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
        renderDaily();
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
        renderDaily();
        renderAll();
        return;
      }

      if (e.target.closest('[data-dc-next]')) {
        const next = (a.words || []).findIndex((x) => !x.completed);
        dc.wordIdx = next >= 0 ? next : dc.wordIdx;
        renderDaily();
        return;
      }

      if (e.target.closest('[data-dc-start]')) {
        dc.mode = 'quiz';
        renderDaily();
        return;
      }

      if (e.target.closest('[data-dc-close]')) {
        dc.mode = 'closed';
        dc.result = null;
        renderDaily();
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
        renderDaily();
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
        renderDaily();
        renderAll();
      }
    });

    root.addEventListener('input', (e) => {
      if (e.target.id === 'map-search-input') {
        state.search = e.target.value;
        renderContent();
      }
    });

    /* ------------------------------- start ------------------------------- */
    function scrollToCurrent() {
      if (state.scrolledToCurrent || state.search.trim() || state.mode !== 'path') return;
      state.scrolledToCurrent = true;
      const current = content.querySelector('.da-path-node.is-current');
      const scroller = document.getElementById('view');
      if (!current || !scroller) return;
      const rect = current.getBoundingClientRect();
      const viewRect = scroller.getBoundingClientRect();
      if (rect.top < viewRect.top || rect.bottom > viewRect.bottom) {
        current.scrollIntoView({ block: 'center' });
      }
    }

    const heroHost = q('#home-hero');
    if (heroHost) heroHost.innerHTML = heroHtml();
    renderContent();
    scrollToCurrent();
    // Resolve the renderer immediately so the shell does not hide the Home
    // skeletons behind its global loader; each widget paints as its data lands.
    load();
  };
})();
