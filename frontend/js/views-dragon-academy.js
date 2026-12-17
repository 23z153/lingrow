/* ==========================================================================
   Dragon Academy — Dedicated Views & Module Handlers
   Views:
     - 'dashboard' (Dragon Kingdom Dashboard)
     - 'kingdoms'  (The 7 Dragon Kingdoms Explorer / World Map)
     - 'adventures' (Special Adventure Experiences & Quests)
     - 'progression' (Dragon Evolution Stages & Rider Badges)
   ========================================================================== */

window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};
var VIEW_RENDERERS = window.VIEW_RENDERERS;

/* --------------------------------------------------------------------------
   KINGDOMS CONFIGURATION
   -------------------------------------------------------------------------- */
const DRAGON_KINGDOMS = [
  {
    id: 'grammar-castle',
    name: 'Grammar Castle',
    theme: 'Royal Citadel of Syntax',
    desc: 'Ascend the royal battlements and master the ancient laws of English tenses, articles, and sentence structures.',
    icon: '🏰',
    color: '#7C3AED',
    soft: 'rgba(124, 58, 237, 0.15)',
    glow: 'rgba(124, 58, 237, 0.35)',
    activities: ['Tenses', 'Sentence Correction', 'Articles', 'Grammar Quizzes'],
    destination: 'grammar',
    actionText: 'Enter Citadel',
  },
  {
    id: 'vocab-forest',
    name: 'Vocabulary Forest',
    theme: 'Enchanted Glade of Lexicon',
    desc: 'Venture deep into bioluminescent groves where mystical trees whisper synonyms, idioms, phrasal verbs, and daily words.',
    icon: '🌲',
    color: '#10B981',
    soft: 'rgba(16, 185, 129, 0.15)',
    glow: 'rgba(16, 185, 129, 0.35)',
    activities: ['Daily Words', 'Synonyms & Antonyms', 'Weak Words Lab', 'Idioms'],
    destination: 'vocabulary',
    actionText: 'Explore Forest',
  },
  {
    id: 'speaking-volcano',
    name: 'Speaking Volcano',
    theme: 'Molten Peak of Eloquence',
    desc: 'Harness the heat of the fire summit to burn away hesitation and forge thunderous pronunciation and fluency.',
    icon: '🌋',
    color: '#EF4444',
    soft: 'rgba(239, 68, 68, 0.15)',
    glow: 'rgba(239, 68, 68, 0.35)',
    activities: ['Read Aloud', 'World Stage', 'Fluency Drills', 'Vocal Power'],
    destination: 'read-aloud',
    actionText: 'Face the Volcano',
  },
  {
    id: 'listening-ocean',
    name: 'Listening Ocean',
    theme: 'Abyssal Depths of Comprehension',
    desc: 'Dive into oceanic currents to tune your ear to native English rhythms, diverse accents, and rapid conversations.',
    icon: '🌊',
    color: '#06B6D4',
    soft: 'rgba(6, 182, 212, 0.15)',
    glow: 'rgba(6, 182, 212, 0.35)',
    activities: ['Audio Clips', 'Accent Training', 'Conversation Comprehension'],
    destination: 'listening',
    actionText: 'Dive In',
  },
  {
    id: 'scholars-citadel',
    name: "Scholar's Citadel",
    theme: 'Citadel of Tailored Comprehension',
    desc: 'Read passages crafted around your chosen realms of interest with tap-to-lookup glossary, audio narration, WPM tracking & adaptive tiers.',
    icon: '🏛️',
    color: '#0EA5E9',
    soft: 'rgba(14, 165, 233, 0.15)',
    glow: 'rgba(14, 165, 233, 0.35)',
    activities: ['Interest Feed', 'Tap-a-Word Glossary', 'Inference & Main Idea', 'WPM Tracking'],
    destination: 'reading',
    actionText: "Enter Scholar's Citadel",
  },
  {
    id: 'reading-library',
    name: 'Reading Library',
    theme: 'Ancient Grand Archive',
    desc: 'Unseal spellbound scrolls and literary chronicles to extract rare vocabulary and master reading comprehension.',
    icon: '📚',
    color: '#8B5CF6',
    soft: 'rgba(139, 92, 246, 0.15)',
    glow: 'rgba(139, 92, 246, 0.35)',
    activities: ['Short Stories', 'Passages', 'Story Continuation', 'Reading Quests'],
    destination: 'story',
    actionText: 'Open Grimoires',
  },
  {
    id: 'writing-kingdom',
    name: 'Writing Chamber',
    theme: 'Royal Scripting Sanctuary',
    desc: 'Compose persuasive professional emails, essays, and stories worthy of the high dragon council.',
    icon: '🖋️',
    color: '#F59E0B',
    soft: 'rgba(245, 158, 11, 0.15)',
    glow: 'rgba(245, 158, 11, 0.35)',
    activities: ['Communication Simulator', 'Workplace Emails', 'Narrative Craft'],
    destination: 'simulator',
    actionText: 'Begin Inscribing',
  },
  {
    id: 'conversation-village',
    name: 'Conversation Village',
    theme: 'Bustling Crossroads of Speech',
    desc: 'Engage in natural everyday dialogues, social situations, campus discussions, and peer speaking practice.',
    icon: '🏘️',
    color: '#EC4899',
    soft: 'rgba(236, 72, 153, 0.15)',
    glow: 'rgba(236, 72, 153, 0.35)',
    activities: ['Situational Phrases', 'Peer Practice', 'Everyday Chat', 'Group Discussion'],
    destination: 'situational',
    actionText: 'Enter Village',
  },
];

/* --------------------------------------------------------------------------
   VIEW 1: PERSONALIZED DRAGON KINGDOM DASHBOARD & DAILY VOCABULARY CHALLENGE
   -------------------------------------------------------------------------- */
function renderDashboardSkeleton(mount) {
  mount.innerHTML = `
    <div class="col gap-md" aria-busy="true" aria-label="Loading personalized dashboard">
      <div class="da-skeleton-box" style="height:210px"></div>
      <div class="da-skeleton-grid">
        <div class="da-skeleton-box"></div>
        <div class="da-skeleton-box"></div>
        <div class="da-skeleton-box"></div>
        <div class="da-skeleton-box"></div>
      </div>
      <div class="da-skeleton-box" style="height:280px"></div>
    </div>
  `;
}

function playDailyWordAudio(wordObj) {
  if (!wordObj) return;
  if (window.SpeechOutput && window.SpeechOutput.stop) window.SpeechOutput.stop();
  const audioUrl = wordObj.pronunciation || '';
  if (audioUrl && /^https?:\/\//i.test(audioUrl)) {
    try {
      const audio = new Audio(audioUrl);
      audio.play().catch(() => {
        if (window.SpeechOutput && window.SpeechOutput.speak) {
          window.SpeechOutput.speak(wordObj.word, { rate: 0.92 });
        }
      });
      return;
    } catch (_) {}
  }
  if (window.SpeechOutput && window.SpeechOutput.speak) {
    window.SpeechOutput.speak(wordObj.word, { rate: 0.92 });
  }
}

VIEW_RENDERERS['dashboard'] = async (mount) => {
  renderDashboardSkeleton(mount);

  let overview;
  let calendar;
  let dailyChallengeRes;
  let dragonData;
  let weakDailyRes;
  let challengeRes;
  let myExamsRes;

  try {
    [overview, calendar, dailyChallengeRes, dragonData, weakDailyRes, challengeRes, myExamsRes] = await Promise.all([
      Api.dashboardOverview(),
      Api.dashboardActivity(),
      Api.dailyChallengeToday(),
      Api.myDragonProgress().catch(() => null),
      Api.getWeakWordsDaily().catch(() => null),
      Api.getChallenges().catch(() => null),
      Api.myExams().catch(() => ({ exams: [] })),
    ]);
  } catch (err) {
    mount.innerHTML = `
      <div class="card empty-state col gap-sm" style="text-align:center;padding:36px">
        <div style="font-size:32px">⚠️</div>
        <h3>Unable to load your dashboard</h3>
        <p style="color:var(--color-text-muted)">${esc(err.message || 'Network error while fetching dashboard metrics')}</p>
        <button class="btn btn-primary btn-sm" id="dash-retry-btn" style="align-self:center">Retry</button>
      </div>
    `;
    const retryBtn = mount.querySelector('#dash-retry-btn');
    if (retryBtn) retryBtn.onclick = () => VIEW_RENDERERS['dashboard'](mount);
    return;
  }

  // Keep global user state & topbar in sync with authoritative DB stats
  if (window.syncStudentStats && overview?.stats) {
    window.syncStudentStats({
      xp: overview.stats.totalXp,
      streak: overview.streaks?.currentStreak,
      longestStreak: overview.streaks?.longestStreak,
    });
  }

  const student = overview.student || {};
  const stats = overview.stats || {};
  const streaks = overview.streaks || {};
  const overall = overview.overallActivity || {};
  const evo = overview.levelProgress?.dragon || dragonData?.dragon || DragonMascot.getEvolutionByXp(stats.totalXp || 0);
  const missions = dragonData?.missions || [];
  const completedMissions = missions.filter((m) => m.completed).length;
  const weakLearntToday = Number(weakDailyRes?.wordsLearntToday) || 0;
  const weakDailyGoal = Number(weakDailyRes?.dailyGoal) || 5;
  const weakRemaining = Math.max(0, weakDailyGoal - weakLearntToday);
  const myExams = myExamsRes?.exams || [];
  const exLive = myExams.filter((e) => e.status === 'live' && e.attempt?.status !== 'submitted').length;
  const exUpcoming = myExams.filter((e) => e.status === 'scheduled').length;
  const exCompleted = myExams.filter((e) => e.status === 'closed' || e.attempt?.status === 'submitted').length;

  const challengeLevels = challengeRes?.levels || null;
  const studentLevel = student.level || ((S.user && typeof getStudentLevel === 'function') ? getStudentLevel(S.user) : 'Beginner');
  const tierTitle = overview.levelProgress?.tierTitle || (studentLevel === 'Advanced' ? 'Sky Guardian' : studentLevel === 'Intermediate' ? 'Flame Keeper' : 'Hatchling');
  const isIntermUnlocked = typeof canAccessLevel === 'function' ? canAccessLevel(studentLevel, 'Intermediate') : (studentLevel === 'Intermediate' || studentLevel === 'Advanced');
  const isAdvUnlocked = typeof canAccessLevel === 'function' ? canAccessLevel(studentLevel, 'Advanced') : (studentLevel === 'Advanced');
  const highestTier = studentLevel;

  // Interactive local UI state for Heatmap & Daily Challenge Workspace
  let activeCalendar = calendar;
  let selectedDateStr = calendar?.todayDateStr || (calendar?.days?.[0]?.dateStr) || '';
  const initAssignment = dailyChallengeRes?.assignment || null;
  const initCompletedCount = initAssignment?.progress?.completedCount || 0;
  const initQuizUnlocked = !!initAssignment?.progress?.quizUnlocked;
  const initFirstPendingIdx = Math.max(0, (initAssignment?.words || []).findIndex((w) => !w.completed));

  let dcState = {
    available: dailyChallengeRes?.available !== false,
    unavailableInfo: dailyChallengeRes?.available === false ? dailyChallengeRes : null,
    assignment: initAssignment,
    mode: initAssignment?.status === 'completed'
      ? 'review'
      : initQuizUnlocked
        ? 'quiz'
        : initCompletedCount > 0
          ? 'cards'
          : 'collapsed', // 'collapsed' | 'cards' | 'quiz' | 'review'
    cardIdx: initFirstPendingIdx,
    selectedAnswers: Array(5).fill(null),
    submitting: false,
  };

  const recommendations = highestTier === 'Advanced' ? [
    { icon: '🎙️', tag: 'World Stage', title: 'TED Global Amphitheater', desc: 'Deliver an executive oratory with real-time rhetorical feedback.', nav: 'world-stage' },
    { icon: '⚔️', tag: 'Debate Arena', title: 'Collegiate Stance Defense', desc: 'Engage in a live rebuttal battle vs Drake on societal automation.', nav: 'debate' },
    { icon: '💼', tag: 'Simulator', title: 'Hostile Boardroom Defense', desc: 'Defend your startup architecture before aggressive venture capitalists.', nav: 'simulator' },
    { icon: '🏰', tag: 'Grammar Castle', title: 'Advanced Inversion Syntax', desc: 'Master negative adverbial fronting and subjunctive precision.', nav: 'grammar' },
  ] : highestTier === 'Intermediate' ? [
    { icon: '💼', tag: 'Simulator', title: 'The Agile Sprint Standup', desc: 'Communicate progress and blockers clearly without rambling.', nav: 'simulator' },
    { icon: '📖', tag: 'Grimoires', title: 'Spontaneous Storytelling', desc: 'Continue unscripted narratives with vivid transitions and timing.', nav: 'story' },
    { icon: '🏰', tag: 'Grammar Castle', title: 'Conditionals in Action', desc: 'Master Zero, First, Second, and Third conditional sentences.', nav: 'grammar' },
    { icon: '⚔️', tag: 'Adventure', title: 'Escape Room Chamber #2', desc: 'Solve conditional portal puzzles to escape the dungeon.', nav: 'adventures' },
  ] : [
    { icon: '🏰', tag: 'Grammar Castle', title: 'Tenses & Subject Agreement', desc: 'Master core sentence syntax and avoid common Indian English errors.', nav: 'grammar' },
    { icon: '🌋', tag: 'Speaking Volcano', title: 'Read Aloud Articulation', desc: 'Read foundational passages aloud with real-time phoneme feedback.', nav: 'read-aloud' },
    { icon: '🎯', tag: 'Weak Words Lab', title: 'Daily 5 Word Challenge', desc: 'Pronounce 5 fresh internet-scraped words with their meanings every day.', nav: 'weakwords' },
    { icon: '🕵️', tag: 'Adventure', title: 'English Detective Case #101', desc: 'Detect verb tense errors to solve the campus laboratory alibi.', nav: 'adventures' },
  ];

  mount.innerHTML = `
    <!-- TOP SECTION: PERSONALIZED WELCOME & LEVEL PROGRESS -->
    <div class="dragon-hero-card">
      <div class="dragon-hero-layout">
        <div class="dragon-hero-content">
          <div class="dragon-realm-badge">
            <span>✨</span> ${esc(tierTitle)} &middot; ${esc(studentLevel)} Rank &middot; ${esc(student.timezone || 'Asia/Kolkata')}
          </div>
          <h1 class="dragon-hero-title">Welcome back, ${esc(student.name || S.user?.name || 'Dragon Rider')}!</h1>
          <p class="dragon-hero-subtitle">
            Train Your Mind. Awaken Your Dragon. Master English.<br/>
            Level: <strong>${esc(studentLevel)} (${esc(tierTitle)})</strong> &middot; Dragon Form: <strong>${esc(evo.name)}</strong>
          </p>

          <div class="dragon-hero-stats">
            <div class="dragon-stat-pill">
              <span style="font-size:18px">⚡</span>
              <span>Total XP: <b id="dash-hero-xp">${stats.totalXp || 0} XP</b></span>
            </div>
            <div class="dragon-stat-pill">
              <span style="font-size:18px">🔥</span>
              <span>Current Streak: <b id="dash-hero-streak">${streaks.currentStreak || 0} Days</b></span>
            </div>
            <div class="dragon-stat-pill">
              <span style="font-size:18px">🏆</span>
              <span>Longest Streak: <b id="dash-hero-longest">${streaks.longestStreak || 0} Days</b></span>
            </div>
            <div class="dragon-stat-pill">
              <span style="font-size:18px">📅</span>
              <span>Active Days: <b id="dash-hero-active-days">${streaks.totalActiveDays || 0}</b></span>
            </div>
          </div>

          <div class="dragon-hero-progress-box">
            <div class="dragon-xp-header">
              <span>Evolution Progress: <b>${esc(evo.name)} &rarr; ${esc(evo.nextStageName)}</b></span>
              <span><b>${evo.percentToNext}%</b> (${evo.xpToNext} XP needed)</span>
            </div>
            <div class="dragon-xp-bar-outer">
              <div class="dragon-xp-bar-inner" style="width: ${evo.percentToNext}%"></div>
            </div>
          </div>

          <div class="dragon-hero-actions">
            <button class="btn-dragon-primary" id="dash-start-daily-btn">
              <span>📖</span> ${dcState.assignment?.status === 'completed' ? 'Review Daily Challenge' : 'Start Daily Challenge'}
            </button>
            <button class="btn-dragon-secondary" id="dash-view-kingdoms-btn">
              <span>🗺️</span> Explore The 7 Kingdoms
            </button>
            <button class="btn-dragon-secondary" id="dash-view-adventures-btn">
              <span>🧭</span> Adventure Quests
            </button>
          </div>
        </div>

        <div class="dragon-hero-visual">
          <div id="dragon-hero-mascot-art" style="cursor:pointer;width:100%;max-width:340px" title="Click to greet your dragon companion!">
            ${DragonMascot.renderArt ? DragonMascot.renderArt(evo.stage, { mode: 'hero', maxWidth: '340px' }) : DragonMascot.renderSVG(evo.stage, 'idle', 210)}
          </div>
        </div>
      </div>
    </div>

    <!-- REAL DATABASE METRICS ROW -->
    <div class="da-stats-row">
      <div class="da-stat-card">
        <div class="da-stat-label">Total XP Earned</div>
        <div class="da-stat-value" id="dash-stat-xp">${stats.totalXp || 0}</div>
        <div class="da-stat-sub">${stats.todayXp || 0} XP earned today</div>
      </div>
      <div class="da-stat-card">
        <div class="da-stat-label">Current / Longest Streak</div>
        <div class="da-stat-value" id="dash-stat-streaks">${streaks.currentStreak || 0}d / ${streaks.longestStreak || 0}d</div>
        <div class="da-stat-sub">${streaks.activeToday ? '✓ Streak active today' : 'Complete a task today to extend'}</div>
      </div>
      <div class="da-stat-card">
        <div class="da-stat-label">Active Learning Days</div>
        <div class="da-stat-value" id="dash-stat-active-days">${streaks.totalActiveDays || 0}</div>
        <div class="da-stat-sub">${stats.totalActivities || 0} total learning activities</div>
      </div>
      <div class="da-stat-card">
        <div class="da-stat-label">Vocabulary Mastered</div>
        <div class="da-stat-value" id="dash-stat-vocab">${stats.totalVocabularyMastered || 0}</div>
        <div class="da-stat-sub">${overall.dailyChallengesCompleted || 0} daily challenges completed</div>
      </div>
    </div>

    <!-- MIDDLE SECTION: MONTHLY LEETCODE-STYLE HEATMAP & STREAK CONSISTENCY -->
    <div class="da-heatmap-layout">
      <div class="da-heatmap-card" id="da-heatmap-card"></div>

      <div class="da-heatmap-card col gap-sm" style="justify-content:space-between">
        <div>
          <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3 style="margin:0;font-size:17px;font-weight:800;color:var(--color-text)">🔥 Consistency &amp; Streaks</h3>
            <span class="pill ${streaks.activeToday ? 'sprout' : 'amber'}" style="font-size:11px;font-weight:700">
              ${streaks.activeToday ? 'Active Today' : 'Pending Today'}
            </span>
          </div>
          <p style="font-size:13px;color:var(--color-text-muted);margin:0 0 14px;line-height:1.5">
            Every qualifying grammar trial, speaking drill, exam, or Daily Vocabulary Challenge keeps your streak alive in <strong>${esc(student.timezone || 'Asia/Kolkata')}</strong>.
          </p>
          <div class="col gap-xs" id="da-streak-summary-list">
            <div class="row" style="justify-content:space-between;padding:8px 10px;background:var(--color-surface-2);border-radius:10px">
              <span style="font-size:13px;color:var(--color-text-muted)">Current Daily Streak</span>
              <strong style="font-size:14px;color:var(--color-text)">${streaks.currentStreak || 0} day${streaks.currentStreak === 1 ? '' : 's'}</strong>
            </div>
            <div class="row" style="justify-content:space-between;padding:8px 10px;background:var(--color-surface-2);border-radius:10px">
              <span style="font-size:13px;color:var(--color-text-muted)">Longest Streak</span>
              <strong style="font-size:14px;color:var(--color-text)">${streaks.longestStreak || 0} day${streaks.longestStreak === 1 ? '' : 's'}</strong>
            </div>
            <div class="row" style="justify-content:space-between;padding:8px 10px;background:var(--color-surface-2);border-radius:10px">
              <span style="font-size:13px;color:var(--color-text-muted)">Total Active Learning Days</span>
              <strong style="font-size:14px;color:var(--color-text)">${streaks.totalActiveDays || 0}</strong>
            </div>
            <div class="row" style="justify-content:space-between;padding:8px 10px;background:var(--color-surface-2);border-radius:10px">
              <span style="font-size:13px;color:var(--color-text-muted)">Last Qualifying Activity</span>
              <strong style="font-size:14px;color:var(--color-text)">${streaks.lastActiveDate ? esc(streaks.lastActiveDate) : 'None yet'}</strong>
            </div>
          </div>
        </div>
        ${(streaks.totalActiveDays || 0) === 0 ? `
          <div style="margin-top:12px;padding:10px 12px;border-radius:10px;background:var(--color-primary-soft);color:var(--color-primary);font-size:12.5px;font-weight:600">
            🌱 No active days recorded yet. Complete today's Daily Vocabulary Challenge below to start your streak!
          </div>
        ` : ''}
      </div>
    </div>

    <!-- LEARNING SECTION: DAILY VOCABULARY CHALLENGE -->
    <div class="da-daily-challenge-card" id="da-daily-challenge-section"></div>

    <!-- EXAM HALL & WEAK WORDS CALLOUTS -->
    <div class="grid grid-2" style="margin-bottom:22px">
      <div class="card row gap-md" style="align-items:center;border:1px solid ${exLive > 0 ? 'var(--color-success)' : 'var(--color-border)'};border-radius:14px;padding:16px 20px;flex-wrap:wrap">
        <div style="font-size:28px;line-height:1">🛡️</div>
        <div class="col" style="flex:1;min-width:180px">
          <div class="row gap-xs" style="font-weight:700;font-size:15px;color:var(--color-text);flex-wrap:wrap">
            <span>Exam Hall</span>
            ${exLive > 0 ? `<span class="pill sprout">${exLive} Live Now</span>` : ''}
            ${exUpcoming > 0 ? `<span class="pill amber">${exUpcoming} Upcoming</span>` : ''}
            <span class="pill">${exCompleted} Completed</span>
          </div>
          <div style="font-size:13px;color:var(--color-text-muted);margin-top:2px">
            ${exLive > 0 ? 'A scheduled MCQ exam is live right now!' : exUpcoming > 0 ? 'Scheduled assessments waiting in lobby.' : 'View scheduled exams and graded reviews.'}
          </div>
        </div>
        <button class="btn ${exLive > 0 ? 'btn-primary' : 'btn-secondary'} btn-sm" data-nav="exams">Open Exam Hall &rarr;</button>
      </div>

      <div class="card row gap-md" style="align-items:center;border:1px solid var(--color-border);border-radius:14px;padding:16px 20px;flex-wrap:wrap">
        <div style="font-size:28px;line-height:1">🎯</div>
        <div class="col" style="flex:1;min-width:180px">
          <div style="font-weight:700;font-size:15px;color:var(--color-text)">
            Weak Words Lab
            ${weakRemaining > 0
              ? `<span class="pill voice" style="font-size:11px;margin-left:6px">${weakLearntToday}/${weakDailyGoal} today</span>`
              : `<span class="pill sprout" style="font-size:11px;margin-left:6px">Daily 5 Complete</span>`}
          </div>
          <div style="font-size:13px;color:var(--color-text-muted);margin-top:2px">
            ${weakRemaining > 0 ? `Pronounce ${weakRemaining} remaining word${weakRemaining === 1 ? '' : 's'} aloud.` : 'All 5 pronunciation drills complete today!'}
          </div>
        </div>
        <button class="btn btn-primary btn-sm" data-nav="weakwords">Practice Speech &rarr;</button>
      </div>
    </div>

    <!-- DAILY MISSIONS -->
    <div class="dragon-section-header">
      <h2 class="dragon-section-title">
        <span>⚔️</span> Daily Rider Missions
      </h2>
      <div class="row gap-xs" style="align-items:center">
        <span class="pill sprout" style="font-size:12px;font-weight:700">
          ${completedMissions === 4 ? 'All Complete! 🎉' : `${completedMissions}/4 Completed`}
        </span>
        ${
          completedMissions === 4
            ? `<button class="btn btn-primary btn-sm" id="claim-missions-btn" style="background:linear-gradient(90deg,#F59E0B,#D97706);border:none;font-weight:700">Claim +30 XP Bonus</button>`
            : ''
        }
      </div>
    </div>

    <div class="dragon-missions-grid">
      ${missions.map((m) => `
        <div class="dragon-mission-card ${m.completed ? 'completed' : ''}">
          <div>
            <div class="mission-top-row">
              <div class="mission-icon-badge">
                ${m.category === 'Vocabulary' ? '📖' : m.category === 'Grammar' ? '🏰' : m.category === 'Speaking' ? '🌋' : '🌊'}
              </div>
              <div class="mission-xp-tag">+${m.rewardXp} XP</div>
            </div>
            <div class="mission-title">${esc(m.title)}</div>
            <div class="mission-desc">${esc(m.description)}</div>
          </div>
          <div>
            <div class="mission-progress-bar">
              <div class="mission-progress-fill" style="width: ${Math.min(100, Math.round((m.current / m.target) * 100))}%"></div>
            </div>
            <div class="mission-footer">
              <span>${m.current} / ${m.target} Complete</span>
              ${m.completed ? '<span style="color:var(--dragon-emerald);font-weight:800">✓ Done</span>' : `<button class="btn btn-ghost btn-sm" data-nav="${m.destination}" style="padding:2px 8px;font-size:11px">Train &rarr;</button>`}
            </div>
          </div>
        </div>
      `).join('')}
    </div>

    <!-- 3-TIER DIFFICULTY & PROGRESSION SECTION -->
    <div class="dragon-section-header" style="margin-top:26px">
      <h2 class="dragon-section-title">
        <span>🏆</span> 3-Level Challenge &amp; Difficulty Progression
      </h2>
      <button class="btn btn-ghost btn-sm" data-nav="adventures">Open Adventure Quests &rarr;</button>
    </div>

    <div class="dragon-levels-grid" style="margin-bottom:32px">
      <div class="tier-level-card" style="--tier-accent:#10B981; --tier-glow:rgba(16,185,129,0.35);padding:18px">
        <div>
          <div class="tier-badge-row" style="margin-bottom:8px">
            <span class="tier-subtitle" style="font-size:11px">LEVEL 1 · HATCHLING</span>
            <span class="tier-pill-unlocked" style="font-size:10.5px"><span>✓</span> UNLOCKED</span>
          </div>
          <div class="tier-title-row" style="margin-bottom:4px">
            <span style="font-size:22px">🌱</span>
            <h3 class="tier-name" style="font-size:17px">HATCHLING (BEGINNER)</h3>
          </div>
          <p class="tier-desc" style="font-size:12.5px;margin-bottom:12px;min-height:36px">
            Core grammar syntax, vocabulary, sentence construction, and daily spoken inquiry.
          </p>
        </div>
        <div>
          <div class="tier-progress-box" style="padding:8px 10px;margin-bottom:10px">
            <div class="tier-progress-header" style="font-size:11.5px;margin-bottom:4px">
              <span>${challengeLevels?.Beginner?.completed || 0} / ${challengeLevels?.Beginner?.total || 6} Completed</span>
              <span>${challengeLevels?.Beginner?.percent || 0}%</span>
            </div>
            <div class="tier-progress-bar-outer" style="height:6px">
              <div class="tier-progress-bar-inner" style="width:${challengeLevels?.Beginner?.percent || 0}%"></div>
            </div>
          </div>
          <button class="btn btn-primary btn-sm w-full" data-nav="adventures" style="background:#10B981;border-color:#10B981;font-weight:700;font-size:12px">
            Play Challenges &rarr;
          </button>
        </div>
      </div>

      <div class="tier-level-card ${isIntermUnlocked ? '' : 'tier-locked'}" style="--tier-accent:#06B6D4; --tier-glow:rgba(6,182,212,0.35);padding:18px">
        <div>
          <div class="tier-badge-row" style="margin-bottom:8px">
            <span class="tier-subtitle" style="font-size:11px;color:#06B6D4">LEVEL 2 · FLAME KEEPER</span>
            ${isIntermUnlocked
              ? `<span class="tier-pill-unlocked" style="font-size:10.5px;color:#06B6D4;border-color:#06B6D4"><span>✓</span> UNLOCKED</span>`
              : `<span class="tier-pill-locked" style="font-size:10.5px"><span>🔒</span> LOCKED</span>`}
          </div>
          <div class="tier-title-row" style="margin-bottom:4px">
            <span style="font-size:22px">⚡</span>
            <h3 class="tier-name" style="font-size:17px">FLAME KEEPER (INTERMEDIATE)</h3>
          </div>
          <p class="tier-desc" style="font-size:12.5px;margin-bottom:12px;min-height:36px">
            Complex grammar, phrasal verbs, collegiate speed battles, and spontaneous storytelling.
          </p>
        </div>
        <div>
          <div class="tier-progress-box" style="padding:8px 10px;margin-bottom:10px">
            <div class="tier-progress-header" style="font-size:11.5px;margin-bottom:4px">
              <span>${challengeLevels?.Intermediate?.completed || 0} / ${challengeLevels?.Intermediate?.total || 6} Completed</span>
              <span>${challengeLevels?.Intermediate?.percent || 0}%</span>
            </div>
            <div class="tier-progress-bar-outer" style="height:6px">
              <div class="tier-progress-bar-inner" style="width:${challengeLevels?.Intermediate?.percent || 0}%;background:#06B6D4"></div>
            </div>
          </div>
          ${isIntermUnlocked ? `
            <button class="btn btn-primary btn-sm w-full" data-nav="adventures" style="background:#06B6D4;border-color:#06B6D4;font-weight:700;font-size:12px">
              Play Challenges &rarr;
            </button>
          ` : `
            <button class="btn btn-ghost btn-sm w-full" onclick="showLevelLockedModal({ requiredLevel: 'Intermediate', currentLevel: '${studentLevel}', moduleName: 'Flame Keeper Challenges' })" style="font-size:11px;color:#EF4444;font-weight:600;text-align:center;padding:4px 0;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3)">
              🔒 Requires Flame Keeper (Intermediate) rank
            </button>
          `}
        </div>
      </div>

      <div class="tier-level-card ${isAdvUnlocked ? '' : 'tier-locked'}" style="--tier-accent:#8B5CF6; --tier-glow:rgba(139,92,246,0.35);padding:18px">
        <div>
          <div class="tier-badge-row" style="margin-bottom:8px">
            <span class="tier-subtitle" style="font-size:11px;color:#8B5CF6">LEVEL 3 · SKY GUARDIAN</span>
            ${isAdvUnlocked
              ? `<span class="tier-pill-unlocked" style="font-size:10.5px;color:#8B5CF6;border-color:#8B5CF6"><span>✓</span> UNLOCKED</span>`
              : `<span class="tier-pill-locked" style="font-size:10.5px"><span>🔒</span> LOCKED</span>`}
          </div>
          <div class="tier-title-row" style="margin-bottom:4px">
            <span style="font-size:22px">🔥</span>
            <h3 class="tier-name" style="font-size:17px">SKY GUARDIAN (ADVANCED)</h3>
          </div>
          <p class="tier-desc" style="font-size:12.5px;margin-bottom:12px;min-height:36px">
            Hostile boardroom pitches, executive rhetoric, negative inversions, and TED-style public oratory.
          </p>
        </div>
        <div>
          <div class="tier-progress-box" style="padding:8px 10px;margin-bottom:10px">
            <div class="tier-progress-header" style="font-size:11.5px;margin-bottom:4px">
              <span>${challengeLevels?.Advanced?.completed || 0} / ${challengeLevels?.Advanced?.total || 6} Completed</span>
              <span>${challengeLevels?.Advanced?.percent || 0}%</span>
            </div>
            <div class="tier-progress-bar-outer" style="height:6px">
              <div class="tier-progress-bar-inner" style="width:${challengeLevels?.Advanced?.percent || 0}%;background:#8B5CF6"></div>
            </div>
          </div>
          ${isAdvUnlocked ? `
            <button class="btn btn-primary btn-sm w-full" data-nav="adventures" style="background:#8B5CF6;border-color:#8B5CF6;font-weight:700;font-size:12px">
              Play Challenges &rarr;
            </button>
          ` : `
            <button class="btn btn-ghost btn-sm w-full" onclick="showLevelLockedModal({ requiredLevel: 'Advanced', currentLevel: '${studentLevel}', moduleName: 'Sky Guardian Challenges' })" style="font-size:11px;color:#EF4444;font-weight:600;text-align:center;padding:4px 0;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3)">
              🔒 Requires Sky Guardian (Advanced) rank
            </button>
          `}
        </div>
      </div>
    </div>

    <!-- DAILY LEVEL-ADAPTED LEARNING RECOMMENDATIONS -->
    <div class="dragon-section-header" style="margin-top:8px">
      <h2 class="dragon-section-title">
        <span>🧭</span> Daily ${highestTier} Learning Recommendations
      </h2>
      <span class="pill sprout" style="font-size:11px;font-weight:700">TIER ADAPTED</span>
    </div>

    <div class="grid grid-4 gap-md" style="margin-bottom:32px">
      ${recommendations.map((r) => `
        <div class="card col gap-sm" style="padding:16px;background:var(--color-surface-2);border:1px solid var(--line);border-radius:12px;cursor:pointer;transition:transform .15s ease" data-nav="${r.nav}">
          <div class="row gap-xs" style="align-items:center;justify-content:space-between">
            <span style="font-size:24px">${r.icon}</span>
            <span class="pill" style="font-size:10.5px;background:rgba(255,255,255,0.05);color:var(--color-text)">${r.tag}</span>
          </div>
          <div>
            <div style="font-weight:800;font-size:14.5px;color:var(--color-text);margin-top:4px">${r.title}</div>
            <div style="font-size:12.5px;color:var(--color-text-muted);margin-top:2px;line-height:1.4">${r.desc}</div>
          </div>
          <button class="btn btn-primary btn-sm w-full" style="margin-top:auto;padding:6px 12px;font-size:12px">
            Start &rarr;
          </button>
        </div>
      `).join('')}
    </div>

    <div class="dragon-section-header">
      <h2 class="dragon-section-title">
        <span>👑</span> The 7 Dragon Kingdoms
      </h2>
      <button class="btn btn-ghost btn-sm" data-nav="kingdoms">View World Map &rarr;</button>
    </div>

    <div class="dragon-kingdoms-grid">
      ${DRAGON_KINGDOMS.map((k) => `
        <div class="kingdom-portal-card" data-nav="${k.destination}" style="--kingdom-color:${k.color}; --kingdom-soft:${k.soft}; --kingdom-glow:${k.glow}">
          <div>
            <div class="kingdom-header">
              <div class="kingdom-icon-crest">${k.icon}</div>
              <div>
                <h3 class="kingdom-name">${k.name}</h3>
                <div class="kingdom-theme-tag">${k.theme}</div>
              </div>
            </div>
            <div class="kingdom-desc">${k.desc}</div>
            <div class="kingdom-activities">
              ${k.activities.map((act) => `<span class="kingdom-activity-pill">${act}</span>`).join('')}
            </div>
          </div>
          <button class="kingdom-btn">
            ${k.actionText} <span>&rarr;</span>
          </button>
        </div>
      `).join('')}
    </div>
  `;

  /* ------------------------------------------------------------------------
     RENDER & INTERACTION: MONTHLY ACTIVITY HEATMAP (LEETCODE-STYLE)
     ------------------------------------------------------------------------ */
  function renderHeatmapSection() {
    const hmCard = mount.querySelector('#da-heatmap-card');
    if (!hmCard || !activeCalendar) return;

    const days = activeCalendar.days || [];
    const selectedDay = days.find((d) => d.dateStr === selectedDateStr) || days.find((d) => d.isToday) || days[0] || null;
    if (selectedDay) selectedDateStr = selectedDay.dateStr;

    const spacers = Array.from({ length: activeCalendar.firstWeekdayOffset || 0 }, () => `<div class="da-heatmap-spacer"></div>`).join('');
    const cells = days
      .map((d) => {
        const cls = [
          'da-heatmap-cell',
          `level-${d.intensityLevel || 0}`,
          d.isToday ? 'is-today' : '',
          d.isFuture ? 'is-future' : '',
          d.dateStr === selectedDateStr ? 'is-selected' : '',
        ].filter(Boolean).join(' ');

        return `
          <button
            type="button"
            class="${cls}"
            data-date="${d.dateStr}"
            aria-label="${d.dateStr}: ${d.totalActivities} activities, ${d.xpEarned} XP"
            title="${d.dateStr} · ${d.totalActivities} activities · ${d.xpEarned} XP · ${d.wordsLearned} words"
          >${d.day}</button>
        `;
      })
      .join('');

    hmCard.innerHTML = `
      <div class="da-heatmap-header">
        <div>
          <div class="da-heatmap-month-title" id="da-hm-month-label">${esc(activeCalendar.monthName)} ${activeCalendar.year}</div>
          <div style="font-size:12px;color:var(--color-text-muted)">
            ${activeCalendar.summary?.activeDaysInMonth || 0} active day${activeCalendar.summary?.activeDaysInMonth === 1 ? '' : 's'} &middot; ${activeCalendar.summary?.totalActivitiesInMonth || 0} activities &middot; ${activeCalendar.summary?.xpInMonth || 0} XP this month
          </div>
        </div>
        <div class="da-heatmap-nav">
          <button type="button" class="btn btn-outline btn-xs" id="da-hm-prev" aria-label="Previous month">&larr; Prev</button>
          <button type="button" class="btn btn-ghost btn-xs" id="da-hm-today">Today</button>
          <button type="button" class="btn btn-outline btn-xs" id="da-hm-next" aria-label="Next month">Next &rarr;</button>
        </div>
      </div>

      <div class="da-heatmap-weekdays">
        <div class="da-heatmap-weekday">Mon</div>
        <div class="da-heatmap-weekday">Tue</div>
        <div class="da-heatmap-weekday">Wed</div>
        <div class="da-heatmap-weekday">Thu</div>
        <div class="da-heatmap-weekday">Fri</div>
        <div class="da-heatmap-weekday">Sat</div>
        <div class="da-heatmap-weekday">Sun</div>
      </div>

      <div class="da-heatmap-grid">
        ${spacers}${cells}
      </div>

      <div class="da-heatmap-legend">
        <span>Click or hover any day for details</span>
        <div class="da-legend-scale">
          <span>Less</span>
          <span class="da-legend-sq level-0" title="No activity"></span>
          <span class="da-legend-sq level-1" title="Low activity"></span>
          <span class="da-legend-sq level-2" title="Moderate activity"></span>
          <span class="da-legend-sq level-3" title="High activity"></span>
          <span class="da-legend-sq level-4" title="Very high activity"></span>
          <span>More</span>
        </div>
      </div>

      <div class="da-heatmap-inspector" id="da-heatmap-inspector"></div>
    `;

    function updateInspector(dayObj) {
      const box = hmCard.querySelector('#da-heatmap-inspector');
      if (!box || !dayObj) return;
      box.innerHTML = `
        <div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <strong style="font-size:13.5px;color:var(--color-text)">📅 ${esc(dayObj.dateStr)} ${dayObj.isToday ? '<span class="pill amber" style="font-size:10px;margin-left:4px">Today</span>' : ''}</strong>
          <span class="pill ${dayObj.streakMaintained ? 'sprout' : ''}" style="font-size:11px;font-weight:700">
            ${dayObj.streakMaintained ? '✓ Streak Maintained' : 'No qualifying activity'}
          </span>
        </div>
        <div class="da-inspector-grid">
          <div class="da-inspector-metric"><div class="lbl">Activities</div><div class="val">${dayObj.totalActivities || 0}</div></div>
          <div class="da-inspector-metric"><div class="lbl">XP Earned</div><div class="val">${dayObj.xpEarned || 0}</div></div>
          <div class="da-inspector-metric"><div class="lbl">Words Learned</div><div class="val">${dayObj.wordsLearned || 0}</div></div>
          <div class="da-inspector-metric"><div class="lbl">Challenges</div><div class="val">${dayObj.challengesCompleted || 0}</div></div>
        </div>
      `;
    }

    updateInspector(selectedDay);

    hmCard.querySelectorAll('.da-heatmap-cell').forEach((cell) => {
      const dateStr = cell.dataset.date;
      const dayObj = days.find((d) => d.dateStr === dateStr);
      cell.onmouseenter = () => updateInspector(dayObj);
      cell.onclick = () => {
        selectedDateStr = dateStr;
        hmCard.querySelectorAll('.da-heatmap-cell').forEach((c) => c.classList.toggle('is-selected', c.dataset.date === dateStr));
        updateInspector(dayObj);
      };
    });

    async function loadMonth(targetYear, targetMonth) {
      try {
        activeCalendar = await Api.dashboardActivity(targetYear, targetMonth);
        selectedDateStr = activeCalendar.todayDateStr >= `${targetYear}-${String(targetMonth).padStart(2, '0')}-01` &&
          activeCalendar.todayDateStr <= `${targetYear}-${String(targetMonth).padStart(2, '0')}-31`
          ? activeCalendar.todayDateStr
          : activeCalendar.days?.[0]?.dateStr || '';
        renderHeatmapSection();
      } catch (err) {
        apiError(err);
      }
    }

    hmCard.querySelector('#da-hm-prev').onclick = () => {
      let m = activeCalendar.month - 1;
      let y = activeCalendar.year;
      if (m < 1) { m = 12; y -= 1; }
      loadMonth(y, m);
    };
    hmCard.querySelector('#da-hm-next').onclick = () => {
      let m = activeCalendar.month + 1;
      let y = activeCalendar.year;
      if (m > 12) { m = 1; y += 1; }
      loadMonth(y, m);
    };
    hmCard.querySelector('#da-hm-today').onclick = () => {
      loadMonth(undefined, undefined);
    };
  }

  /* ------------------------------------------------------------------------
     RENDER & INTERACTION: DAILY VOCABULARY CHALLENGE (5 CARDS + 5-Q QUIZ)
     ------------------------------------------------------------------------ */
  function renderDailyChallengeSection() {
    const sec = mount.querySelector('#da-daily-challenge-section');
    if (!sec) return;

    if (!dcState.available || !dcState.assignment) {
      const info = dcState.unavailableInfo || {};
      sec.innerHTML = `
        <div class="da-dc-header">
          <div>
            <div class="pill voice" style="font-size:11px;font-weight:800;margin-bottom:6px">DAILY VOCABULARY CHALLENGE</div>
            <h2 style="margin:0;font-size:20px;font-weight:800;color:var(--color-text)">Today's Vocabulary Pool Status</h2>
          </div>
          <span class="pill amber" style="font-size:11.5px;font-weight:700">Controlled Availability</span>
        </div>
        <div class="empty-state" style="padding:20px;text-align:left;background:var(--color-surface-2);border-radius:12px">
          <div style="font-weight:700;color:var(--color-text);margin-bottom:4px">Unique vocabulary words are currently being replenished</div>
          <div style="font-size:13.5px;color:var(--color-text-muted)">
            ${esc(info.message || 'Not enough unique, non-repeating words are available in the pool right now. LinGrow never silently repeats words within your 6-day rotation.')}
          </div>
        </div>
      `;
      return;
    }

    const a = dcState.assignment;
    const words = a.words || [];
    const prog = a.progress || { completedCount: 0, totalWords: words.length, quizUnlocked: false };
    const isCompleted = a.status === 'completed';

    const wordChipsHTML = words
      .map((w, i) => `
        <button
          type="button"
          class="da-dc-word-chip ${w.completed ? 'learned' : ''} ${dcState.mode === 'cards' && dcState.cardIdx === i ? 'active' : ''}"
          data-word-idx="${i}"
        >
          <span>${w.completed ? '✓' : i + 1}</span>
          <span>${esc(w.word)}</span>
        </button>
      `)
      .join('');

    let workspaceHTML = '';

    if (dcState.mode === 'cards') {
      const w = words[dcState.cardIdx] || words[0];
      const syns = (w.synonyms || []).length
        ? w.synonyms.map((s) => `<span class="da-tag-syn">${esc(s)}</span>`).join('')
        : '<span style="color:var(--color-text-muted);font-size:12.5px">None listed</span>';
      const ants = (w.antonyms || []).length
        ? w.antonyms.map((s) => `<span class="da-tag-ant">${esc(s)}</span>`).join('')
        : '<span style="color:var(--color-text-muted);font-size:12.5px">Not directly applicable</span>';

      const highlightTargetWord = (sentence, target) => {
        const safe = esc(sentence || '');
        if (!target) return safe;
        const re = new RegExp(`\\b(${String(target).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*)\\b`, 'gi');
        return safe.replace(re, '<mark class="da-word-highlight">$1</mark>');
      };

      workspaceHTML = `
        <div class="da-word-card" id="da-word-card">
          <div class="da-word-accent-bar"></div>
          <div class="da-word-card-top">
            <div class="da-word-hero-left">
              <div class="row gap-xs" style="align-items:center;flex-wrap:wrap;margin-bottom:6px">
                <span class="pill voice" style="font-size:11px;font-weight:800">CARD ${dcState.cardIdx + 1} OF ${words.length}</span>
                <span class="da-pos-pill">${esc(w.partOfSpeech)}</span>
                ${w.completed ? '<span class="pill sprout" style="font-size:11px;font-weight:700">✓ Mastered</span>' : '<span class="pill amber" style="font-size:11px;font-weight:700">In Progress</span>'}
              </div>
              <h3 class="da-word-title">${esc(w.word)}</h3>
              <div class="da-phonetic-row">
                <span class="da-phonetic-badge">${esc(w.phonetic)}</span>
                ${w.syllabification ? `<span class="da-syllable-text">${esc(w.syllabification)}</span>` : ''}
              </div>
            </div>
            <div class="da-word-hero-actions">
              <button type="button" class="da-speak-pill-btn" id="da-dc-speak-btn" title="Listen to pronunciation">
                <span class="da-speak-icon">🔊</span>
                <span>Pronounce</span>
              </button>
              ${!isCompleted ? `
                <button type="button" class="btn ${w.completed ? 'btn-secondary' : 'btn-primary'} btn-sm" id="da-dc-mark-word-btn">
                  ${w.completed ? '✓ Learned' : 'Mark Learned ✓'}
                </button>
              ` : ''}
            </div>
          </div>

          <div class="da-word-meaning-spotlight">
            <div class="da-detail-kicker">Core Meaning</div>
            <div class="da-meaning-lead">${esc(w.meaning)}</div>
          </div>

          <div class="da-word-detail-grid">
            <div class="da-word-detail-box">
              <div class="da-detail-kicker">💡 Detailed Explanation</div>
              <div class="da-detail-body">${esc(w.explanation)}</div>
            </div>
            <div class="da-word-detail-box">
              <div class="da-detail-kicker">🎯 Real-World Usage Context</div>
              <div class="da-detail-body">${esc(w.usageContext)}</div>
            </div>
            <div class="da-word-detail-box full da-example-spotlight">
              <div class="da-detail-kicker">💬 Example Sentence</div>
              <div class="da-example-quote">"${highlightTargetWord(w.exampleSentence, w.word)}"</div>
            </div>
            <div class="da-word-detail-box">
              <div class="da-detail-kicker">🔗 Synonyms</div>
              <div class="row gap-xs" style="flex-wrap:wrap;margin-top:6px">${syns}</div>
            </div>
            <div class="da-word-detail-box">
              <div class="da-detail-kicker">↔️ Antonyms</div>
              <div class="row gap-xs" style="flex-wrap:wrap;margin-top:6px">${ants}</div>
            </div>
          </div>

          <div class="da-word-card-footer">
            <div class="da-source-meta">
              <span>📚 Source: ${esc(w.sourceName || 'Verified Lexicon')}</span>
            </div>
            <div class="row gap-xs" style="flex-wrap:wrap">
              <button type="button" class="btn btn-outline btn-sm" id="da-dc-prev-card" ${dcState.cardIdx === 0 ? 'disabled' : ''}>&larr; Previous</button>
              ${!isCompleted && !w.completed
                ? `<button type="button" class="btn btn-primary btn-sm" id="da-dc-learn-next-btn">
                    ${prog.completedCount >= words.length - 1 ? 'Learn &amp; Start Assessment &rarr;' : 'Learn &amp; Next &rarr;'}
                  </button>`
                : ''
              }
              ${dcState.cardIdx < words.length - 1
                ? `<button type="button" class="btn ${!isCompleted && !w.completed ? 'btn-outline' : 'btn-primary'} btn-sm" id="da-dc-next-card">Next Word &rarr;</button>`
                : ''
              }
              ${!isCompleted && prog.quizUnlocked
                ? `<button type="button" class="btn btn-primary btn-sm da-open-quiz-trigger" id="da-dc-open-quiz">Start 5-Question Assessment &rarr;</button>`
                : (!isCompleted && w.completed && !prog.quizUnlocked
                    ? (() => {
                        const remIdx = words.findIndex((item) => !item.completed);
                        return remIdx >= 0
                          ? `<button type="button" class="btn btn-primary btn-sm" data-jump-word="${remIdx}">Learn Remaining: ${esc(words[remIdx].word)} &rarr;</button>`
                          : '';
                      })()
                    : (isCompleted
                        ? `<button type="button" class="btn btn-primary btn-sm" id="da-dc-open-review">View Quiz Review &rarr;</button>`
                        : ''
                      )
                  )
              }
            </div>
          </div>
        </div>
      `;
    } else if (dcState.mode === 'quiz' && !isCompleted) {
      const questions = a.quizQuestions || [];
      const answeredCount = dcState.selectedAnswers.filter((v) => v !== null && v !== undefined).length;
      workspaceHTML = `
        <div class="da-quiz-container" id="da-quiz-container">
          <div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px">
            <div>
              <h3 style="margin:0;font-size:18px;font-weight:800;color:var(--color-text)">5-Question Daily Vocabulary Quiz</h3>
              <div style="font-size:12.5px;color:var(--color-text-muted)">${answeredCount}/5 answered &middot; Earn +${a.xpReward} XP upon completion</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="da-dc-back-cards">&larr; Back to Learning Cards</button>
          </div>

          ${questions.map((q, qIdx) => `
            <div class="da-quiz-question-card">
              <div class="row gap-xs" style="align-items:center;margin-bottom:6px">
                <span class="pill voice" style="font-size:10.5px">Q${qIdx + 1} of 5</span>
                <span class="pill" style="font-size:10.5px">${esc(q.typeLabel)}</span>
              </div>
              <div style="font-size:14.5px;font-weight:700;color:var(--color-text);white-space:pre-line;line-height:1.45">${esc(q.prompt)}</div>
              <div class="da-quiz-options">
                ${(q.options || []).map((opt, optIdx) => `
                  <button
                    type="button"
                    class="da-quiz-option ${dcState.selectedAnswers[qIdx] === optIdx ? 'selected' : ''}"
                    data-qidx="${qIdx}"
                    data-optidx="${optIdx}"
                  >${String.fromCharCode(65 + optIdx)}. ${esc(opt)}</button>
                `).join('')}
              </div>
            </div>
          `).join('')}

          <div class="row" style="justify-content:flex-end;gap:10px">
            <button type="button" class="btn btn-primary" id="da-dc-submit-quiz" ${answeredCount < 5 || dcState.submitting ? 'disabled' : ''}>
              ${dcState.submitting ? 'Submitting…' : `Submit Quiz (+${a.xpReward} XP)`}
            </button>
          </div>
        </div>
      `;
    } else if (dcState.mode === 'review' && isCompleted) {
      const qr = a.quizResult || {};
      const results = qr.results || [];
      const questions = a.quizQuestions || [];

      workspaceHTML = `
        <div class="da-quiz-container" id="da-quiz-review">
          <div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">
            <div>
              <span class="pill sprout" style="font-size:11px;font-weight:800">✓ COMPLETED &middot; READ-ONLY REVIEW</span>
              <h3 style="margin:6px 0 2px;font-size:18px;font-weight:800;color:var(--color-text)">
                Score: ${qr.correctCount ?? 0} / ${qr.totalQuestions ?? 5} (${qr.score ?? 0}%) &middot; +${a.xpAwarded || a.xpReward} XP Earned
              </h3>
              <div style="font-size:12.5px;color:var(--color-text-muted)">Completed on ${esc(a.assignmentDate)}</div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="da-dc-review-cards">Review 5 Word Cards</button>
          </div>

          ${questions.map((q, qIdx) => {
            const r = results[qIdx] || {};
            const sel = r.selectedOption;
            const corr = q.correctIndex;
            return `
              <div class="da-quiz-question-card">
                <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px">
                  <div class="row gap-xs">
                    <span class="pill" style="font-size:10.5px">Q${qIdx + 1}</span>
                    <span class="pill" style="font-size:10.5px">${esc(q.typeLabel)}</span>
                  </div>
                  <span class="pill ${r.isCorrect ? 'sprout' : 'coral'}" style="font-size:11px;font-weight:700">
                    ${r.isCorrect ? '✓ Correct' : '✗ Incorrect'}
                  </span>
                </div>
                <div style="font-size:14px;font-weight:700;color:var(--color-text);white-space:pre-line;margin-bottom:8px">${esc(q.prompt)}</div>
                <div class="da-quiz-options">
                  ${(q.options || []).map((opt, optIdx) => {
                    const cls = optIdx === corr ? 'correct' : (optIdx === sel && sel !== corr ? 'wrong' : '');
                    return `<button type="button" class="da-quiz-option ${cls}" disabled>${String.fromCharCode(65 + optIdx)}. ${esc(opt)}</button>`;
                  }).join('')}
                </div>
                <div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:var(--color-surface-2);font-size:12.5px;color:var(--color-text-muted)">
                  <strong style="color:var(--color-text)">Explanation:</strong> ${esc(q.explanation || r.explanation || '')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    const unlearnedEntries = words
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => !item.completed);

    const assessmentBannerHTML = !isCompleted && dcState.mode !== 'quiz'
      ? (prog.quizUnlocked
          ? `
            <div class="da-assessment-banner unlocked">
              <div>
                <div style="font-weight:800;font-size:14.5px;color:var(--color-success-text)">🎉 All 5 Words Learned — 5-Question Assessment Unlocked!</div>
                <div style="font-size:12.5px;color:var(--color-text-muted);margin-top:2px">Complete the 5-question quiz using today's 5 words to earn +${a.xpReward} XP and extend your streak.</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm da-open-quiz-trigger" id="da-dc-banner-quiz-btn">
                Start 5-Question Assessment &rarr;
              </button>
            </div>
          `
          : `
            <div class="da-assessment-banner locked">
              <div>
                <div style="font-weight:700;font-size:13.5px;color:var(--color-text)">📝 5-Question Vocabulary Assessment (${prog.completedCount}/${prog.totalWords} words learned)</div>
                <div style="font-size:12px;color:var(--color-text-muted);margin-top:2px">
                  Mark ${unlearnedEntries.length} remaining word${unlearnedEntries.length === 1 ? '' : 's'} learned to unlock your assessment:
                  ${unlearnedEntries.map(({ item, idx }) => `<button type="button" class="btn btn-ghost btn-xs" data-jump-word="${idx}" style="margin-left:4px;padding:2px 8px;border:1px solid var(--color-border)">${idx + 1}. ${esc(item.word)} &rarr;</button>`).join('')}
                </div>
              </div>
            </div>
          `
        )
      : '';

    sec.innerHTML = `
      <div class="da-dc-header">
        <div>
          <div class="row gap-xs" style="align-items:center;flex-wrap:wrap;margin-bottom:6px">
            <span class="pill voice" style="font-size:11px;font-weight:800">DAILY VOCABULARY CHALLENGE</span>
            <span class="pill" style="font-size:11px">📅 ${esc(a.assignmentDate)}</span>
            <span class="pill amber" style="font-size:11px;font-weight:700">⚡ +${a.xpReward} XP Reward</span>
            ${isCompleted ? '<span class="pill sprout" style="font-size:11px;font-weight:700">✓ Completed</span>' : ''}
          </div>
          <h2 style="margin:0;font-size:20px;font-weight:800;color:var(--color-text)">
            Your 5 Personalized Words Today (${prog.completedCount}/${prog.totalWords})
          </h2>
        </div>

        <div class="row gap-xs" style="align-items:center;flex-wrap:wrap">
          ${dcState.mode === 'collapsed'
            ? `<button type="button" class="btn btn-primary btn-sm" id="da-dc-start-btn">${isCompleted ? 'Review Challenge' : (prog.completedCount > 0 ? 'Continue Challenge' : 'Start Challenge')} &rarr;</button>`
            : `<button type="button" class="btn btn-ghost btn-sm" id="da-dc-collapse-btn">Collapse</button>`
          }
          ${!isCompleted && prog.quizUnlocked && dcState.mode !== 'quiz'
            ? `<button type="button" class="btn btn-primary btn-sm da-open-quiz-trigger" id="da-dc-go-quiz-btn">Take 5-Question Assessment &rarr;</button>`
            : ''
          }
        </div>
      </div>

      <div class="mission-progress-bar" style="height:8px">
        <div class="mission-progress-fill" style="width:${Math.round((prog.completedCount / Math.max(1, prog.totalWords)) * 100)}%"></div>
      </div>

      <div class="da-dc-word-chips">
        ${wordChipsHTML}
      </div>

      ${assessmentBannerHTML}

      ${workspaceHTML}
    `;

    // Wire events
    sec.querySelectorAll('.da-dc-word-chip').forEach((chip) => {
      chip.onclick = async () => {
        const idx = Number(chip.dataset.wordIdx);
        dcState.cardIdx = idx;
        dcState.mode = 'cards';
        renderDailyChallengeSection();
        const w = words[idx];
        if (w && !w.viewed && !isCompleted) {
          try {
            const res = await Api.completeDailyChallengeWord(a.id, w._id, 'view');
            if (res && res.assignment) {
              dcState.assignment = res.assignment;
              renderDailyChallengeSection();
            }
          } catch (_) {}
        }
      };
    });

    const startBtn = sec.querySelector('#da-dc-start-btn');
    if (startBtn) {
      startBtn.onclick = () => {
        dcState.mode = isCompleted ? 'review' : 'cards';
        const firstPending = words.findIndex((w) => !w.completed);
        dcState.cardIdx = firstPending >= 0 ? firstPending : 0;
        renderDailyChallengeSection();
      };
    }

    const collapseBtn = sec.querySelector('#da-dc-collapse-btn');
    if (collapseBtn) {
      collapseBtn.onclick = () => {
        dcState.mode = 'collapsed';
        renderDailyChallengeSection();
      };
    }

    sec.querySelectorAll('.da-open-quiz-trigger').forEach((btn) => {
      btn.onclick = () => {
        dcState.mode = 'quiz';
        renderDailyChallengeSection();
      };
    });

    sec.querySelectorAll('[data-jump-word]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.jumpWord);
        if (!Number.isNaN(idx) && idx >= 0 && idx < words.length) {
          dcState.cardIdx = idx;
          dcState.mode = 'cards';
          renderDailyChallengeSection();
        }
      };
    });

    const speakBtn = sec.querySelector('#da-dc-speak-btn');
    if (speakBtn) {
      speakBtn.onclick = () => playDailyWordAudio(words[dcState.cardIdx]);
    }

    async function handleMarkWordLearned(triggerBtn, autoAdvance = true) {
      const w = words[dcState.cardIdx];
      if (!w) return;
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        const res = await Api.completeDailyChallengeWord(a.id, w._id, 'complete');
        const updatedAssignment = res?.assignment || res;
        if (updatedAssignment && Array.isArray(updatedAssignment.words)) {
          dcState.assignment = updatedAssignment;
        }
        const newWords = dcState.assignment?.words || [];
        const newProg = dcState.assignment?.progress || {};
        toast(`Learned "${w.word}"! (${newProg.completedCount || 0}/5)`, 'sprout');
        if (autoAdvance) {
          if (newProg.quizUnlocked) {
            dcState.mode = 'quiz';
          } else {
            // Find next uncompleted word wrapping around from current index
            let nextUnfinished = newWords.findIndex((item, idx) => idx > dcState.cardIdx && !item.completed);
            if (nextUnfinished === -1) {
              nextUnfinished = newWords.findIndex((item) => !item.completed);
            }
            if (nextUnfinished >= 0) {
              dcState.cardIdx = nextUnfinished;
            }
          }
        }
        renderDailyChallengeSection();
      } catch (err) {
        apiError(err);
        if (triggerBtn) triggerBtn.disabled = false;
      }
    }

    const markWordBtn = sec.querySelector('#da-dc-mark-word-btn');
    if (markWordBtn) {
      markWordBtn.onclick = () => handleMarkWordLearned(markWordBtn, true);
    }

    const learnNextBtn = sec.querySelector('#da-dc-learn-next-btn');
    if (learnNextBtn) {
      learnNextBtn.onclick = () => handleMarkWordLearned(learnNextBtn, true);
    }

    const prevCardBtn = sec.querySelector('#da-dc-prev-card');
    if (prevCardBtn) {
      prevCardBtn.onclick = () => {
        if (dcState.cardIdx > 0) {
          dcState.cardIdx -= 1;
          renderDailyChallengeSection();
        }
      };
    }

    const nextCardBtn = sec.querySelector('#da-dc-next-card');
    if (nextCardBtn) {
      nextCardBtn.onclick = async () => {
        if (dcState.cardIdx < words.length - 1) {
          dcState.cardIdx += 1;
          renderDailyChallengeSection();
          const nextWord = words[dcState.cardIdx];
          if (nextWord && !nextWord.viewed && !isCompleted) {
            try {
              const res = await Api.completeDailyChallengeWord(a.id, nextWord._id, 'view');
              if (res && res.assignment) {
                dcState.assignment = res.assignment;
                renderDailyChallengeSection();
              }
            } catch (_) {}
          }
        }
      };
    }

    const backCardsBtn = sec.querySelector('#da-dc-back-cards') || sec.querySelector('#da-dc-review-cards');
    if (backCardsBtn) {
      backCardsBtn.onclick = () => {
        dcState.mode = 'cards';
        dcState.cardIdx = 0;
        renderDailyChallengeSection();
      };
    }

    const openReviewBtn = sec.querySelector('#da-dc-open-review');
    if (openReviewBtn) {
      openReviewBtn.onclick = () => {
        dcState.mode = 'review';
        renderDailyChallengeSection();
      };
    }

    sec.querySelectorAll('.da-quiz-option[data-qidx]').forEach((optBtn) => {
      optBtn.onclick = () => {
        const qIdx = Number(optBtn.dataset.qidx);
        const optIdx = Number(optBtn.dataset.optidx);
        dcState.selectedAnswers[qIdx] = optIdx;
        renderDailyChallengeSection();
      };
    });

    const submitQuizBtn = sec.querySelector('#da-dc-submit-quiz');
    if (submitQuizBtn) {
      submitQuizBtn.onclick = async () => {
        if (dcState.selectedAnswers.some((v) => v === null || v === undefined)) {
          toast('Please answer all 5 questions before submitting.', 'amber');
          return;
        }
        dcState.submitting = true;
        renderDailyChallengeSection();
        try {
          const res = await Api.submitDailyChallenge(a.id, dcState.selectedAnswers);
          dcState.submitting = false;
          dcState.assignment = res.assignment;
          dcState.mode = 'review';

          if (window.syncStudentStats) {
            window.syncStudentStats({
              xp: res.totalXp,
              streak: res.streaks?.currentStreak,
              longestStreak: res.streaks?.longestStreak,
            });
          }

          if (window.DragonMascot && window.DragonMascot.celebrate) {
            DragonMascot.celebrate({
              title: 'Daily Vocabulary Challenge Complete!',
              xp: res.xpAwarded || 50,
              message: `Scored ${res.quizResult.correctCount}/5 (${res.quizResult.score}%)! Your streak and heatmap have been updated.`,
              onDismiss: () => VIEW_RENDERERS['dashboard'](mount),
            });
          } else {
            toast(`Daily Challenge complete! +${res.xpAwarded} XP`, 'sprout');
            VIEW_RENDERERS['dashboard'](mount);
          }
        } catch (err) {
          dcState.submitting = false;
          apiError(err);
          renderDailyChallengeSection();
        }
      };
    }
  }

  renderHeatmapSection();
  renderDailyChallengeSection();

  // Attach interactive navigation handlers
  mount.querySelectorAll('[data-nav]').forEach((b) => {
    b.onclick = () => setView(b.dataset.nav);
  });

  const btnStartDaily = mount.querySelector('#dash-start-daily-btn');
  if (btnStartDaily) {
    btnStartDaily.onclick = () => {
      dcState.mode = dcState.assignment?.status === 'completed' ? 'review' : 'cards';
      renderDailyChallengeSection();
      const target = mount.querySelector('#da-daily-challenge-section');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  const btnKingdoms = mount.querySelector('#dash-view-kingdoms-btn');
  if (btnKingdoms) btnKingdoms.onclick = () => setView('kingdoms');

  const btnAdventures = mount.querySelector('#dash-view-adventures-btn');
  if (btnAdventures) btnAdventures.onclick = () => setView('adventures');

  const mascotArt = mount.querySelector('#dragon-hero-mascot-art') || mount.querySelector('#dragon-hero-mascot-svg');
  if (mascotArt) {
    mascotArt.onclick = () => {
      const frame = mascotArt.querySelector('.dragon-hero-frame');
      if (frame) {
        frame.style.animation = 'none';
        void frame.offsetHeight;
        frame.style.animation = 'dragonHeroFloat 2s ease-in-out';
      }
      const quote = DragonMascot.getRandomQuote();
      DragonMascot.say(quote, 'victory');
      if (window.SpeechOutput && window.SpeechOutput.speak) {
        try { window.SpeechOutput.speak(quote.slice(0, 80)); } catch(e){}
      }
    };
  }

  const claimBtn = mount.querySelector('#claim-missions-btn');
  if (claimBtn) {
    claimBtn.onclick = async () => {
      claimBtn.disabled = true;
      try {
        await Api.claimDailyMissions();
        if (window.addStudentXP) window.addStudentXP(30);
        DragonMascot.celebrate({
          title: 'Daily Rider Missions Mastered!',
          xp: 30,
          message: 'All daily trials conquered! Your dragon absorbs immense linguistic energy and breathes brilliant star-flame!',
          onDismiss: () => {
            VIEW_RENDERERS['dashboard'](mount);
          }
        });
      } catch (err) {
        apiError(err);
        claimBtn.disabled = false;
      }
    };
  }

  // Ensure floating companion is active
  if (window.DragonMascot && window.DragonMascot.initFloatingCompanion) {
    window.DragonMascot.initFloatingCompanion(S.user);
  }
};

/* --------------------------------------------------------------------------
   VIEW 2: THE 7 DRAGON KINGDOMS (WORLD MAP)
   -------------------------------------------------------------------------- */
VIEW_RENDERERS['kingdoms'] = async (mount) => {
  const userLevel = (S.user && typeof getStudentLevel === 'function') ? getStudentLevel(S.user) : 'Beginner';
  const cfg = S.levelConfig || {};
  const modules = cfg.modules || {};

  mount.innerHTML = `
    <div style="margin-bottom:24px">
      <div class="row gap-sm" style="align-items:center;margin-bottom:6px">
        <button class="btn btn-ghost btn-sm" onclick="setView('dashboard')">&larr; Back to Dashboard</button>
        <span class="pill sprout" style="font-size:11px">WORLD MAP</span>
      </div>
      <h1 style="font-size:28px;font-weight:800;margin:0 0 6px">The 7 Dragon Kingdoms</h1>
      <p style="font-size:14.5px;color:var(--color-text-muted);margin:0">
        Each kingdom hones a fundamental pillar of English mastery. Journey across realms to conquer quests and awaken your dragon.
      </p>
    </div>

    <div class="dragon-kingdoms-grid" style="grid-template-columns:repeat(auto-fit, minmax(320px, 1fr))">
      ${DRAGON_KINGDOMS.map((k) => {
        const reqLevel = modules[k.destination] || (k.destination === 'read-aloud' || k.destination === 'simulator' ? 'Intermediate' : 'Beginner');
        const isLocked = S.user?.role === 'student' && typeof canAccessLevel === 'function' && !canAccessLevel(userLevel, reqLevel);

        return `
        <div class="kingdom-portal-card ${isLocked ? 'is-locked' : ''}" data-nav="${k.destination}" data-locked="${isLocked ? 'true' : 'false'}" data-minlevel="${reqLevel}" data-name="${esc(k.name)}" style="--kingdom-color:${k.color}; --kingdom-soft:${k.soft}; --kingdom-glow:${k.glow}; padding:26px; position:relative; ${isLocked ? 'opacity:0.8; filter:grayscale(0.35);' : ''}">
          ${isLocked ? `
            <div style="position:absolute;top:18px;right:18px;display:flex;align-items:center;gap:5px;background:rgba(239,68,68,0.18);border:1px solid rgba(239,68,68,0.4);color:#EF4444;border-radius:20px;padding:3px 9px;font-size:10px;font-weight:800;letter-spacing:0.04em">
              <span>🔒</span> <span>Requires ${reqLevel}</span>
            </div>
          ` : ''}
          <div>
            <div class="kingdom-header" style="margin-bottom:16px">
              <div class="kingdom-icon-crest" style="width:54px;height:54px;font-size:30px">${k.icon}</div>
              <div>
                <h3 class="kingdom-name" style="font-size:19px">${k.name}</h3>
                <div class="kingdom-theme-tag" style="font-size:13px">${k.theme}</div>
              </div>
            </div>
            <div class="kingdom-desc" style="font-size:14px;line-height:1.6">${k.desc}</div>
            <div style="font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;color:var(--color-text-muted);margin-bottom:8px">Curriculum Activities</div>
            <div class="kingdom-activities" style="margin-bottom:20px">
              ${k.activities.map((act) => `<span class="kingdom-activity-pill" style="padding:4px 10px;font-size:12px">${act}</span>`).join('')}
            </div>
          </div>
          <button class="kingdom-btn" style="padding:12px 18px;font-size:14px; ${isLocked ? 'background:var(--color-surface-2);color:var(--cream-dim);border:1px solid var(--line);' : ''}">
            ${isLocked ? `Locked Chamber 🔒` : `${k.actionText} <span>&rarr;</span>`}
          </button>
        </div>
      `;}).join('')}
    </div>
  `;

  mount.querySelectorAll('.kingdom-portal-card').forEach((card) => {
    card.onclick = () => {
      if (card.dataset.locked === 'true') {
        const reqLevel = card.dataset.minlevel;
        const name = card.dataset.name;
        if (typeof window.showLevelLockedModal === 'function') {
          window.showLevelLockedModal({ requiredLevel: reqLevel, currentLevel: userLevel, moduleName: name });
        } else {
          toast(`🔒 ${name} requires ${reqLevel} rank to unlock.`, 'coral');
        }
        return;
      }
      setView(card.dataset.nav);
    };
  });
};

/* --------------------------------------------------------------------------
   VIEW 3: THREE-LEVEL DIFFICULTY & ADVENTURE PROGRESSION SYSTEM
   -------------------------------------------------------------------------- */
const CHALLENGE_CATALOG = [
  /* LEVEL 1: BEGINNER (Core Foundations) */
  {
    id: 'detective-b1',
    level: 'Beginner',
    category: 'detective',
    title: 'English Detective: Case #101',
    subtitle: 'The Missing Classroom Key',
    desc: 'Examine three freshmen statements to discover the false alibi exposed by a basic past tense auxiliary error.',
    icon: '🕵️‍♂️',
    xp: 20,
    interactive: true,
    actionText: 'Investigate Case',
    badge: 'Grammar Deduction',
    data: {
      caseTitle: 'Case #101: The Missing Classroom Key',
      themeBadge: 'PAST TENSE SYNTAX INVESTIGATION',
      scenario: 'The teacher’s desk key was misplaced right before morning roll call. Three freshmen waiting outside the language lab gave these statements:',
      statements: [
        { speaker: 'Freshman Alex', quote: 'I waited at the library entrance until the bell rang. I didn’t see anyone enter the corridor.' },
        { speaker: 'Freshman Brian', quote: 'I was go to the cafeteria with my roommate before classes started.' },
        { speaker: 'Freshman Chloe', quote: 'I walked directly to my desk and unpacked my notebooks.' },
      ],
      question: 'Which student made a basic grammatical error indicating a fabricated excuse?',
      options: [
        { label: 'A) Alex ("didn’t see")', choice: 'Alex' },
        { label: 'B) Brian ("was go" — auxiliary was requires -ing or simple went)', choice: 'Brian' },
        { label: 'C) Chloe ("walked directly")', choice: 'Chloe' },
      ],
      correctChoice: 'Brian',
      explanation: 'Brian said "was go". In English, past continuous requires "was + verb-ing" (was going), or simple past (went). This grammatical slip exposes Brian’s false alibi!',
    },
  },
  {
    id: 'escape-b1',
    level: 'Beginner',
    category: 'escape-room',
    title: 'Escape the English Room: Chamber of Prepositions',
    subtitle: 'Elemental Preposition Gate',
    desc: 'Solve the spatial rune by placing the correct preposition to unlock the elemental stone gate.',
    icon: '🗝️',
    xp: 20,
    interactive: true,
    actionText: 'Enter Chamber',
    badge: 'Spatial Syntax',
    data: {
      chamberTitle: 'Chamber #1: Chamber of Prepositions',
      scenario: 'A heavy stone gate blocks the cavern path. Inscribe the correct spatial preposition into the glowing slot:',
      sentence: 'The student sat quietly _________ the shade of the ancient banyan tree.',
      options: [
        { label: 'A) in (enclosed spatial shade)', choice: 'in' },
        { label: 'B) between (requires two reference points)', choice: 'between' },
        { label: 'C) onto (indicates directional movement towards a surface)', choice: 'onto' },
      ],
      correctChoice: 'in',
      explanation: 'In English, we say "in the shade" because the shade is treated as a three-dimensional protective area of shelter.',
    },
  },
  {
    id: 'battle-b1',
    level: 'Beginner',
    category: 'word-battle',
    title: 'Word Battle Arena: Drake Hatchling Duel',
    subtitle: 'Foundational Vocabulary Clash',
    desc: 'Rapid-fire synonym match against the Drake Hatchling before the round timer runs out.',
    icon: '⚔️',
    xp: 20,
    interactive: true,
    actionText: 'Battle Hatchling',
    badge: 'Vocab Speed',
    data: {
      opponent: 'Drake Hatchling',
      targetWord: 'Courageous',
      question: 'Select the exact SYNONYM for "Courageous" before time expires:',
      options: [
        { label: 'Brave & Bold', choice: 'Brave' },
        { label: 'Fearful', choice: 'Fearful' },
        { label: 'Sluggish', choice: 'Sluggish' },
        { label: 'Silent', choice: 'Silent' },
      ],
      correctChoice: 'Brave',
      explanation: '"Courageous" means possessing or showing courage; brave and valorous.',
    },
  },
  {
    id: 'quest-b1',
    level: 'Beginner',
    category: 'random-quest',
    title: 'Destiny Quest: Foundational Articulation',
    subtitle: 'Phonetics & Spoken Introduction',
    desc: 'Spin the Destiny wheel for an oral articulation sprint and self-introduction exercise.',
    icon: '🎲',
    xp: 15,
    interactive: true,
    actionText: 'Roll Quest',
    badge: 'Impromptu Oral',
    data: {
      tasks: [
        'Say this tongue-twister 3 times cleanly without pausing: "Crisp clear crystal clouds over the castle!"',
        'Introduce yourself out loud in 3 complete sentences: your full name, your college department, and your favorite passion.',
        'State 3 objects you can see around you right now using complete sentences starting with "There is..." or "There are...".',
      ],
    },
  },
  {
    id: 'scenario-b1',
    level: 'Beginner',
    category: 'simulation',
    title: 'Campus Everyday Dialogue: Library Desk',
    subtitle: 'Polite Everyday Communication',
    desc: 'Practice courteous spoken inquiry with the campus librarian using polite modals (could/would/please).',
    icon: '📚',
    xp: 25,
    interactive: false,
    destination: 'situational',
    actionText: 'Practice Dialogue',
    badge: 'Polite Modals',
  },
  {
    id: 'pronounce-b1',
    level: 'Beginner',
    category: 'pronunciation',
    title: 'Voice Studio: Foundational Phonetics',
    subtitle: 'Ending Consonants & Vowel Clarity',
    desc: 'Read aloud a beginner passage with clear articulation of final -ed, -s, and diphthong sounds.',
    icon: '🎙️',
    xp: 25,
    interactive: false,
    destination: 'read-aloud',
    actionText: 'Start Reading',
    badge: 'Phoneme Accuracy',
  },

  /* LEVEL 2: INTERMEDIATE (Phrasal Verbs, Fluency, Stories) */
  {
    id: 'detective-i1',
    level: 'Intermediate',
    category: 'detective',
    title: 'English Detective: Case #104',
    subtitle: 'The Mystery of the Gilded Parchment',
    desc: 'Interrogate three scholars to spot the continuous stative verb error exposing the thief.',
    icon: '🕵️‍♂️',
    xp: 25,
    interactive: true,
    actionText: 'Launch Case',
    badge: 'Stative Verb Trap',
    data: {
      caseTitle: 'Case #104: The Mystery of the Gilded Parchment',
      themeBadge: 'STATIVE VERB TENSE DETECTION',
      scenario: 'At 10:00 PM last night, an ancient Dragon Codex was stolen from the Academy Vault. Three scholars were in the library wing:',
      statements: [
        { speaker: 'Scholar Aaron', quote: 'I was reading in the eastern archive until 10:30 PM. I haven’t seen anyone enter the corridor.' },
        { speaker: 'Scholar Brenda', quote: 'I arrived yesterday at 11:00 PM, after the vault had already been unlocked.' },
        { speaker: 'Scholar Cedric', quote: 'I was inspecting the lock when suddenly the alarm rang. I am knowing all the security codes by heart!' },
      ],
      question: 'Which scholar made a fundamental grammatical error indicating deceit?',
      options: [
        { label: 'A) Aaron ("haven’t seen")', choice: 'Aaron' },
        { label: 'B) Brenda ("arrived yesterday")', choice: 'Brenda' },
        { label: 'C) Cedric ("am knowing" — state verbs cannot be continuous!)', choice: 'Cedric' },
      ],
      correctChoice: 'Cedric',
      explanation: '"Know" is a stative verb representing mental cognition. In English grammar, stative verbs cannot be used in continuous/progressive tenses ("am knowing" is grammatically incorrect). Cedric is the culprit!',
    },
  },
  {
    id: 'escape-i1',
    level: 'Intermediate',
    category: 'escape-room',
    title: 'Escape the English Room: Chamber of Phrasals',
    subtitle: 'Linguistic Puzzle Solver',
    desc: 'Solve the phrasal verb riddle to shatter the rune binding the portal.',
    icon: '🗝️',
    xp: 25,
    interactive: true,
    actionText: 'Enter Room',
    badge: 'Phrasal Mastery',
    data: {
      chamberTitle: 'Chamber #2: Chamber of Phrasals',
      scenario: 'The stone portal is sealed by an enchanted linguistic rune. Complete the sentence with the correct phrasal verb:',
      sentence: 'The dragon refused to _________ the kingdom, standing firm against the storm.',
      options: [
        { label: 'A) give up on (abandon hope / cease caring)', choice: 'give up on' },
        { label: 'B) give in to (yield to pressure / surrender)', choice: 'give in to' },
        { label: 'C) take after (resemble an ancestor)', choice: 'take after' },
      ],
      correctChoice: 'give up on',
      explanation: '"Give up on" means to stop having faith, abandon, or stop trying to save someone or something.',
    },
  },
  {
    id: 'battle-i1',
    level: 'Intermediate',
    category: 'word-battle',
    title: 'Word Battle Arena: Drake Shadow Clash',
    subtitle: 'Collegiate Vocabulary Duel',
    desc: 'High-tempo battle against the Drake Shadow champion to select nuanced collegiate synonyms.',
    icon: '⚔️',
    xp: 25,
    interactive: true,
    actionText: 'Battle Shadow',
    badge: 'Collegiate Speed',
    data: {
      opponent: 'Drake Shadow Champion',
      targetWord: 'Resilient',
      question: 'Choose the exact SYNONYM for "Resilient" before the Drake strikes:',
      options: [
        { label: 'Fragile', choice: 'Fragile' },
        { label: 'Adaptable & Tough', choice: 'Adaptable & Tough' },
        { label: 'Hesitant', choice: 'Hesitant' },
        { label: 'Sluggish', choice: 'Sluggish' },
      ],
      correctChoice: 'Adaptable & Tough',
      explanation: '"Resilient" means able to recoil or bounce back rapidly from adversity; flexible, tough, and adaptable.',
    },
  },
  {
    id: 'quest-i1',
    level: 'Intermediate',
    category: 'random-quest',
    title: 'Destiny Quest: Grammar Nuance & Storytelling',
    subtitle: 'Distinction & Spontaneous Speech',
    desc: 'Explain tricky grammatical differences and narrate an unscripted spontaneous experience.',
    icon: '🎲',
    xp: 20,
    interactive: true,
    actionText: 'Roll Quest',
    badge: 'Fluency Sprint',
    data: {
      tasks: [
        'Explain the difference between "Affect" (verb) and "Effect" (noun) out loud in two simple sentences with examples.',
        'Use the phrasal verb "bring about" in a spoken sentence discussing positive technological change.',
        'Speak for 30 seconds describing a time you overcame an unexpected academic obstacle.',
      ],
    },
  },
  {
    id: 'sim-i1',
    level: 'Intermediate',
    category: 'simulation',
    title: 'Workplace Simulation: The Agile Standup',
    subtitle: 'Team Status & Blocker Communication',
    desc: 'Participate in an interactive sprint standup, communicating updates and blockers concisely without rambling.',
    icon: '💼',
    xp: 30,
    interactive: false,
    destination: 'simulator',
    actionText: 'Join Standup',
    badge: 'Workplace Agility',
  },
  {
    id: 'story-i1',
    level: 'Intermediate',
    category: 'story',
    title: 'Story Continuation: The Stalled Elevator',
    subtitle: 'Spontaneous Spoken Narration',
    desc: 'Listen to a narrative opening and continue the story spontaneously with rich descriptors and connective phrases.',
    icon: '📖',
    xp: 30,
    interactive: false,
    destination: 'story',
    actionText: 'Continue Story',
    badge: 'Narrative Flow',
  },

  /* LEVEL 3: ADVANCED (Executive Oratory, Inversions, High-Stakes Debate) */
  {
    id: 'detective-a1',
    level: 'Advanced',
    category: 'detective',
    title: 'English Detective: Case #108',
    subtitle: 'The Syndicate Infiltration',
    desc: 'Examine diplomatic council statements to detect an inverted negative adverb syntax violation.',
    icon: '🕵️‍♂️',
    xp: 35,
    interactive: true,
    actionText: 'Crack Case',
    badge: 'Inversion Syntax',
    data: {
      caseTitle: 'Case #108: The Syndicate Infiltration',
      themeBadge: 'NEGATIVE ADVERBIAL INVERSION EXPOSURE',
      scenario: 'The High Council’s encrypted vault key was leaked during an emergency assembly. Three senior ambassadors gave sworn statements:',
      statements: [
        { speaker: 'Ambassador Douglas', quote: 'Had we received the dispatch sooner, we would have fortified the perimeter immediately.' },
        { speaker: 'Ambassador Evelyn', quote: 'Under no circumstances the courier should leave the diplomatic bag unattended.' },
        { speaker: 'Ambassador Felix', quote: 'Scarcely had the assembly convened when the power grid malfunctioned.' },
      ],
      question: 'Which ambassador committed an advanced inversion syntax error indicating a fabricated testimony?',
      options: [
        { label: 'A) Douglas ("Had we received" — third conditional inversion is correct)', choice: 'Douglas' },
        { label: 'B) Evelyn ("Under no circumstances the courier should" — negative fronting requires auxiliary inversion!)', choice: 'Evelyn' },
        { label: 'C) Felix ("Scarcely had the assembly" — negative time inversion is correct)', choice: 'Felix' },
      ],
      correctChoice: 'Evelyn',
      explanation: 'When negative adverbials like "Under no circumstances" are fronted for rhetorical emphasis, subject-auxiliary inversion is mandatory: "Under no circumstances should the courier leave...". Evelyn’s error exposes her counterfeit memo!',
    },
  },
  {
    id: 'escape-a1',
    level: 'Advanced',
    category: 'escape-room',
    title: 'Escape Room: Vault of Mixed Conditionals',
    subtitle: 'Grand Sanctum Puzzle',
    desc: 'Solve the mixed third conditional key to unseal the Archmage’s inner sanctum.',
    icon: '🗝️',
    xp: 35,
    interactive: true,
    actionText: 'Unseal Vault',
    badge: 'Mixed Conditionals',
    data: {
      chamberTitle: 'Chamber #3: Vault of Conditionals & Inversions',
      scenario: 'The vault lock glows with dual temporal runes linking past historical cause to present reality:',
      sentence: 'If the dragon had not defended the fortress walls yesterday, our kingdom _________ in ruins today.',
      options: [
        { label: 'A) would be (Mixed conditional: past cause + present consequence)', choice: 'would be' },
        { label: 'B) would have been (Third conditional: past consequence only)', choice: 'would have been' },
        { label: 'C) will be (First conditional: future consequence)', choice: 'will be' },
      ],
      correctChoice: 'would be',
      explanation: 'This is a mixed conditional. The condition occurred in the past ("had not defended"), but the consequence directly impacts the present ("today"), requiring "would + base verb" (would be).',
    },
  },
  {
    id: 'battle-a1',
    level: 'Advanced',
    category: 'word-battle',
    title: 'Word Battle Arena: Elder Wyrm Showdown',
    subtitle: 'GRE & Executive Vocabulary Clash',
    desc: 'Face the legendary Elder Wyrm in a high-stakes duel testing sophisticated academic and rhetoric vocabulary.',
    icon: '⚔️',
    xp: 30,
    interactive: true,
    actionText: 'Face Elder Wyrm',
    badge: 'GRE Vocabulary',
    data: {
      opponent: 'Elder Wyrm Archmage',
      targetWord: 'Equivocal',
      question: 'Select the exact SYNONYM for "Equivocal" before the wyrm unleashes its breath:',
      options: [
        { label: 'Deliberately ambiguous and evasive', choice: 'Deliberately ambiguous and evasive' },
        { label: 'Impartial and fair', choice: 'Impartial and fair' },
        { label: 'Outspoken and loud', choice: 'Outspoken and loud' },
        { label: 'Fragile and fleeting', choice: 'Fragile and fleeting' },
      ],
      correctChoice: 'Deliberately ambiguous and evasive',
      explanation: '"Equivocal" describes speech or statements open to more than one interpretation; deliberately ambiguous, misleading, or elusive.',
    },
  },
  {
    id: 'quest-a1',
    level: 'Advanced',
    category: 'random-quest',
    title: 'Destiny Quest: Impromptu Persuasion Sprint',
    subtitle: 'Oratory & Critical Rhetoric',
    desc: 'Deliver an unscripted 45-second persuasive spoken argument with sophisticated transitions and zero filler words.',
    icon: '🎲',
    xp: 30,
    interactive: true,
    actionText: 'Roll Quest',
    badge: 'Executive Oratory',
    data: {
      tasks: [
        'Deliver an impromptu 45-second speech defending: "Why human creativity is amplified rather than replaced by artificial intelligence." Eliminate all filler words (um, uh, like).',
        'Rephrase this colloquial sentence into executive-level diplomatic English: "We messed up the deadline because the client kept changing their mind."',
        'Present a well-structured counter-argument to this thesis: "Remote work permanently damages corporate culture and team innovation."',
      ],
    },
  },
  {
    id: 'pitch-a1',
    level: 'Advanced',
    category: 'simulation',
    title: 'Startup Pitch Arena: Hostile Boardroom Defense',
    subtitle: 'High-Stakes Investor Q&A',
    desc: 'Step into the Dragon Boardroom to defend your venture metrics and handle aggressive VC interruptions.',
    icon: '💼',
    xp: 40,
    interactive: false,
    destination: 'simulator',
    actionText: 'Pitch Boardroom',
    badge: 'Executive Defense',
  },
  {
    id: 'worldstage-a1',
    level: 'Advanced',
    category: 'simulation',
    title: 'World Stage: The Global Keynote Oratory',
    subtitle: 'Auditorium Public Speaking',
    desc: 'Address a reactive virtual audience of 500 attendees, evaluated in real time for pitch variation, pacing, and presence.',
    icon: '🏛️',
    xp: 40,
    interactive: false,
    destination: 'world-stage',
    actionText: 'Step onto Stage',
    badge: 'Keynote Mastery',
  },
];

let activeTierFilter = 'all';

VIEW_RENDERERS['adventures'] = async (mount) => {
  let challengeData = null;
  try {
    challengeData = await Api.getChallenges();
  } catch (err) {
    console.warn('[challenges] Failed to load server challenge progress:', err);
  }

  const unlockedLevels = challengeData?.unlockedLevels || (S.user?.unlockedLevels && S.user.unlockedLevels.length ? S.user.unlockedLevels : ['Beginner']);
  const completedIds = new Set(challengeData?.completedChallengeIds || []);

  const levelsConfig = [
    {
      level: 'Beginner',
      title: 'BEGINNER',
      tag: 'LEVEL 1 · FOUNDATIONS',
      icon: '🌱',
      accent: '#10B981',
      soft: 'rgba(16, 185, 129, 0.15)',
      glow: 'rgba(16, 185, 129, 0.35)',
      desc: 'Fundamental grammar rules, core vocabulary, sentence construction, and simple conversational exercises.',
      unlocked: true,
      reqText: null,
    },
    {
      level: 'Intermediate',
      title: 'INTERMEDIATE',
      tag: 'LEVEL 2 · FLUENCY & STORIES',
      icon: '⚡',
      accent: '#06B6D4',
      soft: 'rgba(6, 182, 212, 0.15)',
      glow: 'rgba(6, 182, 212, 0.35)',
      desc: 'Complex grammar, phrasal verbs, contextual vocabulary, spontaneous storytelling, and workplace discussions.',
      unlocked: unlockedLevels.includes('Intermediate'),
      reqText: 'Complete at least 4 Beginner challenges to unlock',
    },
    {
      level: 'Advanced',
      title: 'ADVANCED',
      tag: 'LEVEL 3 · ORATORY & ARENA',
      icon: '🔥',
      accent: '#8B5CF6',
      soft: 'rgba(139, 92, 246, 0.15)',
      glow: 'rgba(139, 92, 246, 0.35)',
      desc: 'Professional communication, negative inversions, mixed conditionals, hostile investor pitches, and TED-style public oratory.',
      unlocked: unlockedLevels.includes('Advanced'),
      reqText: 'Complete at least 4 Intermediate challenges to unlock',
    },
  ];

  // Calculate per-level metrics
  levelsConfig.forEach((cfg) => {
    const list = CHALLENGE_CATALOG.filter((c) => c.level === cfg.level);
    const done = list.filter((c) => completedIds.has(c.id)).length;
    cfg.total = list.length;
    cfg.completed = done;
    cfg.percent = cfg.total > 0 ? Math.round((done / cfg.total) * 100) : 0;
  });

  mount.innerHTML = `
    <!-- HEADER -->
    <div style="margin-bottom:24px">
      <div class="row gap-sm" style="align-items:center;margin-bottom:8px">
        <button class="btn btn-ghost btn-sm" onclick="setView('dashboard')">&larr; Back to Dashboard</button>
        <span class="pill sprout" style="font-size:11px;font-weight:700">3-LEVEL DIFFICULTY & PROGRESSION</span>
      </div>
      <h1 style="font-size:28px;font-weight:900;margin:0 0 6px">Dragon Academy Adventure Challenges</h1>
      <p style="font-size:14.5px;color:var(--color-text-muted);margin:0">
        Master oral fluency through structured, progressive challenges. Each tier unlocks automatically as you prove your mastery.
      </p>
    </div>

    <!-- 3 VISUALLY DISTINCT LEVEL SECTIONS (HERO TIERS) -->
    <div class="dragon-levels-grid">
      ${levelsConfig.map((lvl) => `
        <div class="tier-level-card ${lvl.unlocked ? '' : 'tier-locked'}" style="--tier-accent:${lvl.accent}; --tier-glow:${lvl.glow}">
          <div>
            <div class="tier-badge-row">
              <span class="tier-subtitle">${lvl.tag}</span>
              ${lvl.unlocked
                ? `<span class="tier-pill-unlocked"><span>✓</span> UNLOCKED</span>`
                : `<span class="tier-pill-locked"><span>🔒</span> LOCKED</span>`}
            </div>

            <div class="tier-title-row">
              <span class="tier-icon">${lvl.icon}</span>
              <h3 class="tier-name">${lvl.title}</h3>
            </div>

            <p class="tier-desc">${lvl.desc}</p>

            ${!lvl.unlocked && lvl.reqText ? `
              <div class="tier-req-banner">
                <span>🔒</span> ${lvl.reqText}
              </div>
            ` : ''}
          </div>

          <div>
            <div class="tier-progress-box">
              <div class="tier-progress-header">
                <span>Progress: ${lvl.completed} / ${lvl.total} Completed</span>
                <span>${lvl.percent}%</span>
              </div>
              <div class="tier-progress-bar-outer">
                <div class="tier-progress-bar-inner" style="width: ${lvl.percent}%"></div>
              </div>
            </div>

            ${lvl.unlocked ? `
              <button class="btn btn-primary w-full" data-filter-tier="${lvl.level}" style="background:${lvl.accent};border-color:${lvl.accent};color:#FFFFFF;font-weight:700">
                <span>⚔️</span> ${lvl.completed === 0 ? 'Start Learning' : 'Explore Challenges'} &rarr;
              </button>
            ` : `
              <button class="btn btn-ghost w-full" disabled style="opacity:0.6;cursor:not-allowed">
                <span>🔒</span> Locked &middot; Complete Previous Tier
              </button>
            `}
          </div>
        </div>
      `).join('')}
    </div>

    <!-- FILTER TABS -->
    <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:14px">
      <h2 style="font-size:20px;font-weight:800;margin:0">Available Challenges</h2>
      <div class="challenge-filter-tabs" id="challenge-filter-root">
        <button class="challenge-filter-btn ${activeTierFilter === 'all' ? 'active' : ''}" data-filter="all">All (${CHALLENGE_CATALOG.length})</button>
        <button class="challenge-filter-btn ${activeTierFilter === 'Beginner' ? 'active' : ''}" data-filter="Beginner">Beginner (${CHALLENGE_CATALOG.filter(c => c.level === 'Beginner').length})</button>
        <button class="challenge-filter-btn ${activeTierFilter === 'Intermediate' ? 'active' : ''}" data-filter="Intermediate">
          ${unlockedLevels.includes('Intermediate') ? '' : '🔒 '}Intermediate (${CHALLENGE_CATALOG.filter(c => c.level === 'Intermediate').length})
        </button>
        <button class="challenge-filter-btn ${activeTierFilter === 'Advanced' ? 'active' : ''}" data-filter="Advanced">
          ${unlockedLevels.includes('Advanced') ? '' : '🔒 '}Advanced (${CHALLENGE_CATALOG.filter(c => c.level === 'Advanced').length})
        </button>
      </div>
    </div>

    <!-- CHALLENGES GRID -->
    <div class="dragon-kingdoms-grid" style="grid-template-columns:repeat(auto-fit, minmax(310px, 1fr))" id="challenge-cards-grid">
      ${CHALLENGE_CATALOG
        .filter((c) => activeTierFilter === 'all' || c.level === activeTierFilter)
        .map((c) => {
          const isTierUnlocked = unlockedLevels.includes(c.level);
          const isDone = completedIds.has(c.id);

          return `
            <div class="kingdom-portal-card challenge-card ${isTierUnlocked ? '' : 'is-locked'}" data-challenge-id="${c.id}" style="padding:22px;${!isTierUnlocked ? 'border-style:dashed;' : ''}">
              <div>
                <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:12px">
                  <span class="pill" style="font-size:11.5px;background:var(--color-surface-2);color:var(--color-text);font-weight:600">
                    ${c.badge || c.category}
                  </span>
                  <span class="pill coral" style="font-size:11px;font-weight:800">+${c.xp} XP</span>
                </div>

                <div class="kingdom-header">
                  <div class="kingdom-icon-crest" style="border-color:var(--line);background:rgba(255,255,255,0.03)">${c.icon}</div>
                  <div>
                    <h3 class="kingdom-name" style="font-size:17px">${c.title}</h3>
                    <div class="kingdom-theme-tag">${c.subtitle}</div>
                  </div>
                </div>

                <div class="kingdom-desc" style="font-size:13px;line-height:1.55;min-height:42px">${c.desc}</div>
              </div>

              <div>
                ${!isTierUnlocked ? `
                  <div class="challenge-locked-overlay-tag" style="margin-bottom:10px;width:100%;justify-content:center">
                    <span>🔒</span> Locked &middot; Tier requirement not met
                  </div>
                ` : isDone ? `
                  <div class="row gap-xs" style="align-items:center;justify-content:space-between;margin-bottom:8px">
                    <span class="pill sprout" style="font-size:11.5px;font-weight:800">✓ Completed</span>
                    <button class="btn btn-ghost btn-sm challenge-launch-btn" data-id="${c.id}" style="font-size:12px;padding:4px 10px">Replay &rarr;</button>
                  </div>
                ` : `
                  <button class="kingdom-btn challenge-launch-btn" data-id="${c.id}" style="background:var(--color-primary);color:#FFFFFF;width:100%;justify-content:center;padding:10px 14px;font-size:13.5px">
                    ${c.actionText} <span>&rarr;</span>
                  </button>
                `}
              </div>
            </div>
          `;
        }).join('')}
    </div>

    <!-- Interactive Adventure Modal Root -->
    <div id="adventure-modal-root"></div>
  `;

  // Filter Buttons
  mount.querySelectorAll('.challenge-filter-btn').forEach((btn) => {
    btn.onclick = () => {
      activeTierFilter = btn.dataset.filter;
      VIEW_RENDERERS['adventures'](mount);
    };
  });

  // Hero Card "Start Learning / Explore" buttons
  mount.querySelectorAll('[data-filter-tier]').forEach((btn) => {
    btn.onclick = () => {
      activeTierFilter = btn.dataset.filterTier;
      VIEW_RENDERERS['adventures'](mount);
      const root = $('#challenge-cards-grid');
      if (root) root.scrollIntoView({ behavior: 'smooth' });
    };
  });

  // Attach Challenge Click Handlers
  mount.querySelectorAll('.challenge-card').forEach((card) => {
    const cid = card.dataset.challengeId;
    const challenge = CHALLENGE_CATALOG.find((c) => c.id === cid);
    if (!challenge) return;

    card.onclick = (e) => {
      // If clicking launch or card itself
      const isTierUnlocked = unlockedLevels.includes(challenge.level);
      if (!isTierUnlocked) {
        DragonMascot.say(`This challenge is sealed in the ${challenge.level} vault! Complete the previous tier challenges to unlock it!`, 'curious');
        return;
      }

      if (challenge.interactive) {
        openInteractiveChallengeModal(challenge, () => {
          VIEW_RENDERERS['adventures'](mount);
        });
      } else if (challenge.destination) {
        setView(challenge.destination);
      }
    };
  });
};

/* --------------------------------------------------------------------------
   INTERACTIVE CHALLENGE MODAL ENGINE
   -------------------------------------------------------------------------- */
function openInteractiveChallengeModal(challenge, onComplete) {
  const root = $('#adventure-modal-root');
  if (!root) return;

  const d = challenge.data || {};
  const accentColor = challenge.level === 'Beginner' ? '#10B981' : challenge.level === 'Intermediate' ? '#06B6D4' : '#8B5CF6';

  if (challenge.category === 'detective') {
    root.innerHTML = `
      <div class="modal-backdrop" style="position:fixed;inset:0;background:rgba(10,14,26,0.85);backdrop-filter:blur(6px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px">
        <div class="card col gap-md" style="max-width:640px;width:100%;max-height:90vh;overflow-y:auto;border:1px solid ${accentColor};box-shadow:0 20px 50px rgba(0,0,0,0.6)">
          <div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding-bottom:12px">
            <div class="row gap-sm" style="align-items:center">
              <span style="font-size:26px">${challenge.icon}</span>
              <div>
                <h2 style="font-size:18px;margin:0;font-weight:800">${d.caseTitle || challenge.title}</h2>
                <span class="pill" style="font-size:11px;color:${accentColor};background:rgba(255,255,255,0.05)">Investigation Case</span>
              </div>
            </div>
            <button class="icon-btn" onclick="$('#adventure-modal-root').innerHTML=''">&times;</button>
          </div>

          <div>
            <div class="pill coral" style="font-size:11px;margin-bottom:8px">${d.themeBadge || 'CRIME SCENE REPORT'}</div>
            <p style="font-size:14px;color:var(--color-text);line-height:1.6;margin-top:4px">
              ${d.scenario}
            </p>

            <div class="col gap-xs" style="background:var(--color-surface-2);border-radius:12px;padding:14px;margin:12px 0;font-size:13.5px">
              ${(d.statements || []).map((s) => `
                <div><strong>${s.speaker}:</strong> "${s.quote}"</div>
              `).join('')}
            </div>

            <p style="font-weight:700;font-size:14px;margin:12px 0 6px">${d.question}</p>
            <div class="col gap-xs" id="detective-options">
              ${(d.options || []).map((opt) => `
                <button class="btn btn-ghost" data-choice="${opt.choice}" style="text-align:left;justify-content:flex-start;padding:10px 14px">
                  ${opt.label}
                </button>
              `).join('')}
            </div>
          </div>
          <div id="challenge-result" style="margin-top:8px"></div>
        </div>
      </div>
    `;

    root.querySelectorAll('#detective-options button').forEach((btn) => {
      btn.onclick = async () => {
        const choice = btn.dataset.choice;
        const resEl = $('#challenge-result');
        if (choice === d.correctChoice) {
          btn.style.background = 'var(--color-success-soft)';
          btn.style.borderColor = 'var(--color-success)';

          // Record completion
          let serverRes = null;
          try {
            serverRes = await Api.completeChallenge(challenge.id, { score: 100 });
          } catch (e) {
            console.warn('[challenge] complete error:', e);
          }

          resEl.innerHTML = `
            <div style="background:var(--color-success-soft);color:var(--color-success-text);border:1px solid var(--color-success);border-radius:10px;padding:14px;font-size:14px;font-weight:600">
              🎉 Case Solved! ${d.explanation}
              <div style="margin-top:8px;font-weight:800;color:var(--dragon-gold);font-size:15px">+${challenge.xp} XP Awarded!</div>
              ${serverRes?.justUnlockedLevel ? `
                <div style="margin-top:10px;padding:8px;background:rgba(245,158,11,0.2);border-radius:8px;font-weight:900;color:#F59E0B">
                  🔥 TIER UNLOCKED! You have officially unlocked the ${serverRes.justUnlockedLevel} challenge tier!
                </div>
              ` : ''}
              <button class="btn btn-primary btn-sm" id="close-modal-refresh-btn" style="margin-top:12px">Continue Training &rarr;</button>
            </div>
          `;

          if (window.addStudentXP) window.addStudentXP(challenge.xp);
          if (window.DragonMascot && window.DragonMascot.celebrate) {
            DragonMascot.celebrate({
              title: 'Grammar Detective Victory!',
              xp: challenge.xp,
              message: `Brilliant deduction, Detective! ${d.explanation}`,
              onDismiss: () => { root.innerHTML = ''; if (onComplete) onComplete(); }
            });
          } else if (window.DragonMascot && window.DragonMascot.say) {
            DragonMascot.say('Brilliant deduction, Detective! You cracked the grammar alibi!', 'victory');
          }

          const closeBtn = $('#close-modal-refresh-btn');
          if (closeBtn) closeBtn.onclick = () => {
            root.innerHTML = '';
            if (onComplete) onComplete();
          };
        } else {
          resEl.innerHTML = `
            <div style="background:var(--color-error-soft);color:var(--color-error-text);border:1px solid var(--color-error);border-radius:10px;padding:12px;font-size:13.5px">
              ❌ Incorrect deduction. Re-read the statements closely for grammatical accuracy.
            </div>`;
          if (window.DragonMascot && window.DragonMascot.encourage) {
            DragonMascot.encourage({
              title: 'Detective Clue Missed!',
              message: 'The suspect slipped away! In English, state-verbs and auxiliary agreements require precise observation.',
              tip: 'Review whether the verb expresses a permanent state or dynamic action.',
              buttonText: '🔥 Re-examine Clues & Try Again',
            });
          }
        }
      };
    });
  } else if (challenge.category === 'escape-room') {
    root.innerHTML = `
      <div class="modal-backdrop" style="position:fixed;inset:0;background:rgba(10,14,26,0.85);backdrop-filter:blur(6px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px">
        <div class="card col gap-md" style="max-width:640px;width:100%;max-height:90vh;overflow-y:auto;border:1px solid ${accentColor};box-shadow:0 20px 50px rgba(0,0,0,0.6)">
          <div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding-bottom:12px">
            <div class="row gap-sm" style="align-items:center">
              <span style="font-size:26px">${challenge.icon}</span>
              <div>
                <h2 style="font-size:18px;margin:0;font-weight:800">${d.chamberTitle || challenge.title}</h2>
                <span class="pill" style="font-size:11px;color:${accentColor};background:rgba(255,255,255,0.05)">Linguistic Puzzle</span>
              </div>
            </div>
            <button class="icon-btn" onclick="$('#adventure-modal-root').innerHTML=''">&times;</button>
          </div>

          <div>
            <p style="font-size:14px;color:var(--color-text);line-height:1.6">
              ${d.scenario}
            </p>
            <div style="background:var(--color-surface-2);border-radius:12px;padding:18px;margin:14px 0;font-size:15px;font-weight:700;text-align:center;line-height:1.6;color:var(--color-text)">
              "${d.sentence}"
            </div>
            <div class="col gap-xs" id="escape-options">
              ${(d.options || []).map((opt) => `
                <button class="btn btn-ghost" data-choice="${opt.choice}" style="text-align:left;justify-content:flex-start;padding:10px 14px">
                  ${opt.label}
                </button>
              `).join('')}
            </div>
          </div>
          <div id="challenge-result" style="margin-top:8px"></div>
        </div>
      </div>
    `;

    root.querySelectorAll('#escape-options button').forEach((btn) => {
      btn.onclick = async () => {
        const choice = btn.dataset.choice;
        const resEl = $('#challenge-result');
        if (choice === d.correctChoice) {
          btn.style.background = 'var(--color-success-soft)';
          btn.style.borderColor = 'var(--color-success)';

          let serverRes = null;
          try {
            serverRes = await Api.completeChallenge(challenge.id, { score: 100 });
          } catch (e) {}

          resEl.innerHTML = `
            <div style="background:var(--color-success-soft);color:var(--color-success-text);border:1px solid var(--color-success);border-radius:10px;padding:14px;font-size:14px;font-weight:600">
              🚪 The stone portal swings open! ${d.explanation}
              <div style="margin-top:8px;font-weight:800;color:var(--dragon-gold);font-size:15px">+${challenge.xp} XP Awarded! You escaped the chamber!</div>
              ${serverRes?.justUnlockedLevel ? `
                <div style="margin-top:10px;padding:8px;background:rgba(245,158,11,0.2);border-radius:8px;font-weight:900;color:#F59E0B">
                  🔥 TIER UNLOCKED! You have officially unlocked the ${serverRes.justUnlockedLevel} challenge tier!
                </div>
              ` : ''}
              <button class="btn btn-primary btn-sm" id="close-modal-refresh-btn" style="margin-top:12px">Continue Training &rarr;</button>
            </div>
          `;

          if (window.addStudentXP) window.addStudentXP(challenge.xp);
          if (window.DragonMascot && window.DragonMascot.celebrate) {
            DragonMascot.celebrate({
              title: 'Phrasal Vault Unlocked!',
              xp: challenge.xp,
              message: `The enchanted chamber swings open! ${d.explanation}`,
              onDismiss: () => { root.innerHTML = ''; if (onComplete) onComplete(); }
            });
          } else if (window.DragonMascot && window.DragonMascot.say) {
            DragonMascot.say('The chamber is unlocked! Your linguistic mastery shattered the rune!', 'victory');
          }

          const closeBtn = $('#close-modal-refresh-btn');
          if (closeBtn) closeBtn.onclick = () => {
            root.innerHTML = '';
            if (onComplete) onComplete();
          };
        } else {
          resEl.innerHTML = `
            <div style="background:var(--color-error-soft);color:var(--color-error-text);border:1px solid var(--color-error);border-radius:10px;padding:12px;font-size:13.5px">
              ❌ The lock remains sealed. Review the grammatical nuance required by the context.
            </div>`;
          if (window.DragonMascot && window.DragonMascot.encourage) {
            DragonMascot.encourage({
              title: 'The Vault Lock Resists!',
              message: 'That rune did not turn the cylinder. Examine the phrasal verb or grammatical element closely!',
              tip: 'Think about prepositions and dependent verbs that pair naturally.',
              buttonText: '🔥 Turn Rune Dial & Try Again',
            });
          }
        }
      };
    });
  } else if (challenge.category === 'word-battle') {
    root.innerHTML = `
      <div class="modal-backdrop" style="position:fixed;inset:0;background:rgba(10,14,26,0.85);backdrop-filter:blur(6px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px">
        <div class="card col gap-md" style="max-width:580px;width:100%;border:1px solid ${accentColor};box-shadow:0 20px 50px rgba(0,0,0,0.6)">
          <div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding-bottom:12px">
            <div class="row gap-sm" style="align-items:center">
              <span style="font-size:26px">${challenge.icon}</span>
              <div>
                <h2 style="font-size:18px;margin:0;font-weight:800">${challenge.title}</h2>
                <span class="pill" style="font-size:11px;color:${accentColor};background:rgba(255,255,255,0.05)">Arena Duel</span>
              </div>
            </div>
            <button class="icon-btn" onclick="$('#adventure-modal-root').innerHTML=''">&times;</button>
          </div>

          <div>
            <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:12px">
              <span>Rider vs <strong>${d.opponent}</strong></span>
              <span class="pill coral" style="font-size:11px">Speed Match</span>
            </div>

            <div style="background:var(--color-surface-2);border-radius:14px;padding:20px;text-align:center;margin-bottom:14px">
              <div style="font-size:12px;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.04em">Target Word</div>
              <h3 style="font-size:26px;font-weight:900;color:${accentColor};margin:4px 0">"${d.targetWord}"</h3>
              <div style="font-size:13.5px;color:var(--color-text-muted)">${d.question}</div>
            </div>

            <div class="grid grid-2 gap-sm" id="battle-options">
              ${(d.options || []).map((opt) => `
                <button class="btn btn-ghost" data-choice="${opt.choice}" style="padding:12px 10px;font-weight:700">
                  ${opt.label}
                </button>
              `).join('')}
            </div>
          </div>
          <div id="challenge-result" style="margin-top:8px"></div>
        </div>
      </div>
    `;

    root.querySelectorAll('#battle-options button').forEach((btn) => {
      btn.onclick = async () => {
        const choice = btn.dataset.choice;
        const resEl = $('#challenge-result');
        if (choice === d.correctChoice) {
          btn.style.background = 'var(--color-success-soft)';
          btn.style.borderColor = 'var(--color-success)';

          let serverRes = null;
          try {
            serverRes = await Api.completeChallenge(challenge.id, { score: 100 });
          } catch (e) {}

          resEl.innerHTML = `
            <div style="background:var(--color-success-soft);color:var(--color-success-text);border:1px solid var(--color-success);border-radius:10px;padding:14px;font-size:14px;font-weight:600">
              ⚡ Critical Strike! You defeated ${d.opponent}! ${d.explanation}
              <div style="margin-top:8px;font-weight:800;color:var(--dragon-gold);font-size:15px">+${challenge.xp} XP Awarded!</div>
              ${serverRes?.justUnlockedLevel ? `
                <div style="margin-top:10px;padding:8px;background:rgba(245,158,11,0.2);border-radius:8px;font-weight:900;color:#F59E0B">
                  🔥 TIER UNLOCKED! You have officially unlocked the ${serverRes.justUnlockedLevel} challenge tier!
                </div>
              ` : ''}
              <button class="btn btn-primary btn-sm" id="close-modal-refresh-btn" style="margin-top:12px">Continue Training &rarr;</button>
            </div>
          `;

          if (window.addStudentXP) window.addStudentXP(challenge.xp);
          if (window.DragonMascot && window.DragonMascot.celebrate) {
            DragonMascot.celebrate({
              title: 'Word Battle Arena Victory!',
              xp: challenge.xp,
              message: `The opponent is vanquished! ${d.explanation}`,
              onDismiss: () => { root.innerHTML = ''; if (onComplete) onComplete(); }
            });
          } else if (window.DragonMascot && window.DragonMascot.say) {
            DragonMascot.say(`Victory in the Word Battle Arena! You defeated ${d.opponent}!`, 'victory');
          }

          const closeBtn = $('#close-modal-refresh-btn');
          if (closeBtn) closeBtn.onclick = () => {
            root.innerHTML = '';
            if (onComplete) onComplete();
          };
        } else {
          resEl.innerHTML = `
            <div style="background:var(--color-error-soft);color:var(--color-error-text);border:1px solid var(--color-error);border-radius:10px;padding:12px;font-size:13.5px">
              💥 The attack missed. Re-evaluate the contextual meaning of the target word.
            </div>`;
          if (window.DragonMascot && window.DragonMascot.encourage) {
            DragonMascot.encourage({
              title: 'Word Strike Parried!',
              message: 'The attack was parried! Pay close attention to subtle differences in nuance and connotations.',
              tip: 'Recall common collocations and usage scenarios.',
              buttonText: '🔥 Strike Again with Full Focus',
            });
          }
        }
      };
    });
  } else if (challenge.category === 'random-quest') {
    const tasks = d.tasks || ['Speak clearly for 30 seconds on your career goals.'];
    const task = tasks[Math.floor(Math.random() * tasks.length)];

    root.innerHTML = `
      <div class="modal-backdrop" style="position:fixed;inset:0;background:rgba(10,14,26,0.85);backdrop-filter:blur(6px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px">
        <div class="card col gap-md" style="max-width:560px;width:100%;border:1px solid ${accentColor};box-shadow:0 20px 50px rgba(0,0,0,0.6)">
          <div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding-bottom:12px">
            <div class="row gap-sm" style="align-items:center">
              <span style="font-size:26px">${challenge.icon}</span>
              <div>
                <h2 style="font-size:18px;margin:0;font-weight:800">${challenge.title}</h2>
                <span class="pill" style="font-size:11px;color:${accentColor};background:rgba(255,255,255,0.05)">Destiny Quest</span>
              </div>
            </div>
            <button class="icon-btn" onclick="$('#adventure-modal-root').innerHTML=''">&times;</button>
          </div>

          <div>
            <div class="pill sprout" style="font-size:11px;margin-bottom:8px">DESTINY QUEST OBJECTIVE</div>
            <div style="background:var(--color-surface-2);border-radius:14px;padding:20px;font-size:15px;line-height:1.6;font-weight:600;color:var(--color-text);margin:12px 0">
              ${task}
            </div>
            <div class="row gap-sm" style="justify-content:flex-end">
              <button class="btn btn-primary" id="complete-quest-btn" style="background:${accentColor};border-color:${accentColor};color:#FFFFFF;font-weight:700">
                <span>🔥</span> I Completed This Spoken Quest (+${challenge.xp} XP)
              </button>
            </div>
          </div>
          <div id="challenge-result" style="margin-top:8px"></div>
        </div>
      </div>
    `;

    root.querySelector('#complete-quest-btn').onclick = async () => {
      const btn = root.querySelector('#complete-quest-btn');
      btn.disabled = true;

      let serverRes = null;
      try {
        serverRes = await Api.completeChallenge(challenge.id, { score: 100 });
      } catch (e) {}

      $('#challenge-result').innerHTML = `
        <div style="background:var(--color-success-soft);color:var(--color-success-text);border:1px solid var(--color-success);border-radius:10px;padding:14px;font-size:14px;font-weight:600">
          🎉 Quest accomplished! Your dragon flame burns brighter!
          <div style="margin-top:8px;font-weight:800;color:var(--dragon-gold);font-size:15px">+${challenge.xp} XP Awarded!</div>
          ${serverRes?.justUnlockedLevel ? `
            <div style="margin-top:10px;padding:8px;background:rgba(245,158,11,0.2);border-radius:8px;font-weight:900;color:#F59E0B">
              🔥 TIER UNLOCKED! You have officially unlocked the ${serverRes.justUnlockedLevel} challenge tier!
            </div>
          ` : ''}
          <button class="btn btn-primary btn-sm" id="close-modal-refresh-btn" style="margin-top:12px">Continue Training &rarr;</button>
        </div>
      `;

      if (window.addStudentXP) window.addStudentXP(challenge.xp);
      if (window.DragonMascot && window.DragonMascot.celebrate) {
        DragonMascot.celebrate({
          title: 'Dragon Vocal Roar Unleashed!',
          xp: challenge.xp || 25,
          message: 'Well spoken, Dragon Rider! Your impromptu speech reverberates across the realm!',
          onDismiss: () => { root.innerHTML = ''; if (onComplete) onComplete(); }
        });
      } else if (window.DragonMascot && window.DragonMascot.say) {
        DragonMascot.say('Well spoken, Dragon Rider! Your impromptu fluency is growing sharper!', 'happy');
      }

      const closeBtn = $('#close-modal-refresh-btn');
      if (closeBtn) closeBtn.onclick = () => {
        root.innerHTML = '';
        if (onComplete) onComplete();
      };
    };
  }
}


