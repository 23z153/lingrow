/* ==========================================================================
   LinGrow AI application shell (Phase 3)
   - Primary destinations: Map, Practice, Speak, Together, Me
   - Regions differ by icon, name and position only (no color accents)
   - Plain function first, fantasy name second
   - Locked modules stay visible with how to unlock them
   - Maps modules onto existing VIEW_RENDERERS routes; access rules unchanged
   ========================================================================== */

window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

const REGIONS = [
  {
    key: 'build',
    name: 'Build',
    fantasy: 'The Learning Forge',
    icon: 'leaf',
    plain: 'Grammar, words and expressions',
    modules: ['grammar', 'vocabulary', 'idioms', 'weakwords', 'lessons'],
  },
  {
    key: 'listen',
    name: 'Listen and read',
    fantasy: 'The Quiet Caverns',
    icon: 'headphones',
    plain: 'Understand English you hear and read',
    modules: ['listening', 'reading', 'discover', 'story'],
  },
  {
    key: 'speak',
    name: 'Speak',
    fantasy: 'The Speaking Peaks',
    icon: 'mic',
    plain: 'Say it out loud, in public and under pressure',
    modules: ['read-aloud', 'situational', 'simulator', 'world-stage'],
  },
  {
    key: 'together',
    name: 'Together',
    fantasy: 'The Gathering Arena',
    icon: 'users',
    plain: 'Practice with classmates',
    modules: ['peer-gd', 'peer-1on1', 'debate'],
  },
  {
    key: 'prove',
    name: 'Prove',
    fantasy: 'The Trial Grounds',
    icon: 'clipboard-check',
    plain: 'Show what you know',
    modules: ['exams', 'adventures'],
  },
];

const SPECIAL_MODULES = {
  'peer-gd': {
    route: 'peer',
    tab: 'gd',
    plain: 'Group discussion',
    fantasy: 'Dragon Council',
    detail: 'Join teacher-led discussion rooms',
    icon: 'users',
  },
  'peer-1on1': {
    route: 'peer',
    tab: '1-on-1',
    plain: 'Peer practice',
    fantasy: 'Duel of Voices',
    detail: '1-on-1 anonymized voice practice',
    icon: 'user-round',
  },
};

// plain name + detail; the fantasy name comes from NAV when available.
const MODULE_TEXT = {
  grammar: { plain: 'Grammar', detail: '243 topics with practice tests' },
  vocabulary: { plain: 'Vocabulary', detail: 'Build and revise your word bank' },
  idioms: { plain: 'Idioms & phrasal verbs', detail: '4-stage learning with review' },
  weakwords: { plain: 'Weak words', detail: 'Drill the words you get wrong' },
  lessons: { plain: 'Lessons', detail: 'Structured lessons from your syllabus' },
  listening: { plain: 'Listening', detail: 'Comprehension practice' },
  reading: { plain: 'Reading', detail: 'Passages matched to your interests' },
  discover: { plain: 'Discover', detail: 'Short videos with English practice' },
  story: { plain: 'Stories', detail: 'Read and continue stories' },
  'read-aloud': { plain: 'Read aloud', detail: 'Pronunciation scoring' },
  situational: { plain: 'Everyday conversations', detail: 'Real-life situations' },
  simulator: { plain: 'Communication simulator', detail: 'Interviews, pitches, roleplays' },
  'world-stage': { plain: 'Public speaking', detail: 'Speak in front of an AI audience' },
  debate: { plain: 'Debate', detail: 'Argue against an AI opponent' },
  exams: { plain: 'Exam Hall', detail: 'Scheduled MCQ exams and results' },
  adventures: { plain: 'Adventure quests', detail: 'Detective cases and escape rooms' },
  tutor: { plain: 'AI mentor', detail: 'Ask anything about English' },
  progress: { plain: 'Progression', detail: 'XP, badges and dragon evolution' },
  profile: { plain: 'Profile', detail: 'Account, class and learning status' },
};

const NAV_DESTINATIONS = [
  { id: 'map', label: 'Map', icon: 'map' },
  { id: 'practise', label: 'Practice', icon: 'leaf' },
  { id: 'speak', label: 'Speak', icon: 'mic' },
  { id: 'together', label: 'Together', icon: 'swords' },
  { id: 'me', label: 'Me', icon: 'user' },
];

const DESTINATION_OF_VIEW = {
  map: 'map', dashboard: 'map', kingdoms: 'map',
  practise: 'practise', grammar: 'practise', vocabulary: 'practise', idioms: 'practise',
  weakwords: 'practise', lessons: 'practise', listening: 'practise', reading: 'practise',
  discover: 'practise', story: 'practise', exams: 'practise', adventures: 'practise',
  speak: 'speak', 'read-aloud': 'speak', situational: 'speak', simulator: 'speak', 'world-stage': 'speak',
  together: 'together', peer: 'together', debate: 'together',
  me: 'me', profile: 'me', progress: 'me', tutor: 'me',
};

function shellSafe(value) {
  return typeof esc === 'function' ? esc(value) : String(value == null ? '' : value);
}

function shellIcon(name, size = 20) {
  return typeof lucide === 'function' ? lucide(name, size) : '';
}

function findNavItem(id) {
  const role = (typeof S !== 'undefined' && S.user && S.user.role) || 'student';
  const groups = (typeof NAV !== 'undefined' && NAV[role]) || [];
  for (const group of groups) {
    const item = group.items.find((it) => it.id === id);
    if (item) return item;
  }
  return null;
}

function moduleMeta(id) {
  const special = SPECIAL_MODULES[id];
  const text = MODULE_TEXT[id] || {};
  const nav = findNavItem(special ? special.route : id);
  return {
    id,
    route: special ? special.route : id,
    tab: special ? special.tab : null,
    plain: (special && special.plain) || text.plain || (nav && nav.label) || id,
    fantasy: (special && special.fantasy) || (nav && nav.label) || '',
    detail: (special && special.detail) || text.detail || '',
    icon: (special && special.icon) || (nav && nav.icon) || 'book-open',
  };
}

function moduleMinLevel(id, navItem) {
  const cfgModules = (typeof S !== 'undefined' && S.levelConfig && S.levelConfig.modules) || {};
  const routeId = SPECIAL_MODULES[id] ? SPECIAL_MODULES[id].route : id;
  return cfgModules[routeId] || cfgModules[id] || (navItem && navItem.minLevel) || 'Beginner';
}

function tierTitleFor(level) {
  const tier = typeof S !== 'undefined' && S.levelConfig && S.levelConfig.tiers && S.levelConfig.tiers[level];
  if (tier && (tier.displayName || tier.title)) return tier.displayName || tier.title;
  return level === 'Advanced' ? 'Sky Guardian' : level === 'Intermediate' ? 'Flame Keeper' : 'Hatchling';
}

function unlockText(requiredLevel) {
  return `Reach ${requiredLevel} (${tierTitleFor(requiredLevel)}) to unlock. Take the placement trial from Me, or ask your teacher for a review.`;
}

async function openModule(route, tab) {
  if (!route) return;
  if (route === 'peer' && tab) {
    await setView('peer');
    clickPeerTab(tab);
    return;
  }
  await setView(route);
}

function clickPeerTab(tab) {
  const selector = tab === 'gd' ? '#peer-tab-gd' : '#peer-tab-1on1';
  let tries = 0;
  const attempt = () => {
    const el = document.querySelector(selector);
    if (el) {
      el.click();
      return;
    }
    if (tries++ < 20) setTimeout(attempt, 150);
  };
  attempt();
}

/* Shared sheet/dialog: bottom sheet on phones, dialog on desktop.
   Traps focus, closes on Escape, returns focus to the opener. */
function openSheet({ title, body = '', actions = [] } = {}) {
  const lastFocus = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'ui-overlay';
  overlay.innerHTML = `
    <div class="ui-sheet" role="dialog" aria-modal="true" aria-labelledby="lg-sheet-title" tabindex="-1">
      <div class="ui-sheet__handle" aria-hidden="true"></div>
      <h2 class="ui-sheet__title" id="lg-sheet-title"></h2>
      <div class="ui-sheet__body"></div>
      <div class="ui-sheet__actions"></div>
    </div>`;
  const sheet = overlay.querySelector('.ui-sheet');
  sheet.querySelector('.ui-sheet__title').textContent = title || '';
  sheet.querySelector('.ui-sheet__body').innerHTML = body;
  const actionsWrap = sheet.querySelector('.ui-sheet__actions');
  let closed = false;

  const focusables = () =>
    [...sheet.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.disabled);

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const list = focusables();
    if (!list.length) {
      e.preventDefault();
      sheet.focus();
      return;
    }
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    overlay.classList.add('is-closing');
    sheet.classList.add('is-closing');
    setTimeout(() => {
      overlay.remove();
      document.body.style.overflow = '';
      if (lastFocus && lastFocus.isConnected) lastFocus.focus();
    }, 240);
  };

  actions.forEach((action) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ui-btn ${action.class || ''}`.trim();
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      if (action.onClick) action.onClick();
      if (action.close !== false) close();
    });
    actionsWrap.appendChild(btn);
  });

  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  const firstAction = actionsWrap.querySelector('.ui-btn');
  (firstAction || sheet).focus();
  return { close, element: overlay };
}

function isModuleUnlocked(id, userLevel) {
  const nav = findNavItem(SPECIAL_MODULES[id] ? SPECIAL_MODULES[id].route : id);
  const minLevel = moduleMinLevel(id, nav);
  return typeof canAccessLevel === 'function' ? canAccessLevel(userLevel, minLevel) : true;
}

function visibleModules(region, userLevel) {
  if (!region || !Array.isArray(region.modules)) return [];
  return region.modules.filter((id) => isModuleUnlocked(id, userLevel));
}

function visibleRegions(userLevel) {
  return REGIONS.filter((region) => visibleModules(region, userLevel).length > 0);
}

function moduleCardHtml(id, userLevel) {
  if (!isModuleUnlocked(id, userLevel)) return '';
  const meta = moduleMeta(id);
  const fantasy = meta.fantasy && meta.fantasy.toLowerCase() !== meta.plain.toLowerCase() ? meta.fantasy : '';
  return `
    <button type="button" class="region-module" data-module="${shellSafe(id)}" aria-label="${shellSafe(meta.plain)}">
      <span class="region-module__icon" aria-hidden="true">${shellIcon(meta.icon)}</span>
      <span class="region-module__body">
        <span class="region-module__name">${shellSafe(meta.plain)}</span>
        <span class="region-module__plain">${shellSafe([fantasy, meta.detail].filter(Boolean).join(' · '))}</span>
      </span>
      <span class="region-module__state" aria-hidden="true">
        ${shellIcon('chevron-right', 16)} Open
      </span>
    </button>`;
}

function regionOpenCount(region, userLevel) {
  const open = visibleModules(region, userLevel).length;
  return { open, total: open };
}

function regionSectionHtml(regionKey, userLevel) {
  const region = REGIONS.find((r) => r.key === regionKey);
  if (!region) return '';
  const modules = visibleModules(region, userLevel);
  if (!modules.length) return '';
  return `
    <section class="region-block" aria-labelledby="region-title-${region.key}">
      <div class="region-block__head">
        <span class="region-block__icon" aria-hidden="true">${shellIcon(region.icon, 24)}</span>
        <div class="region-block__titles">
          <h2 class="region-block__title" id="region-title-${region.key}">${shellSafe(region.name)}</h2>
          <p class="region-block__plain">${shellSafe(region.plain)} · ${modules.length} module${modules.length === 1 ? '' : 's'} available</p>
        </div>
      </div>
      <div class="region-modules">
        ${modules.map((id) => moduleCardHtml(id, userLevel)).join('')}
      </div>
    </section>`;
}

function bindRegionModuleClicks(mount) {
  mount.querySelectorAll('[data-module]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const meta = moduleMeta(btn.getAttribute('data-module'));
      const userLevel = getStudentLevel(S.user);
      const nav = findNavItem(meta.route);
      const minLevel = moduleMinLevel(meta.id, nav);
      if (typeof canAccessLevel === 'function' && !canAccessLevel(userLevel, minLevel)) {
        if (typeof window.showLevelLockedModal === 'function') {
          window.showLevelLockedModal({ requiredLevel: minLevel, currentLevel: userLevel, moduleName: meta.plain });
        } else {
          toast(`${meta.plain} requires ${minLevel} rank to unlock.`, 'coral');
        }
        return;
      }
      openModule(meta.route, meta.tab);
    });
  });
}

function renderRegionHub(mount, regionKeys, title, subtitle, backTo) {
  const userLevel = getStudentLevel(S.user);
  mount.innerHTML = `
    <div class="view-page-head">
      ${backTo ? `<button type="button" class="practice-back" data-hub-back="${shellSafe(backTo)}">${shellIcon('chevron-right', 16)} Back to map</button>` : ''}
      <h1 class="view-page-head__title">${shellSafe(title)}</h1>
      <p class="view-page-head__sub">${shellSafe(subtitle || '')}</p>
    </div>
    <div class="region-list">
      ${regionKeys.map((key) => regionSectionHtml(key, userLevel)).join('')}
    </div>`;
  bindRegionModuleClicks(mount);
  const back = mount.querySelector('[data-hub-back]');
  if (back) back.addEventListener('click', () => setView(back.getAttribute('data-hub-back')));
}

/* ------------------------------ destinations ------------------------------ */

VIEW_RENDERERS['practise'] = async (mount) => {
  renderRegionHub(mount, ['build', 'listen', 'prove'], 'Practice', 'Build skills, listen and read, and prove what you know.');
};

VIEW_RENDERERS['speak'] = async (mount) => {
  renderRegionHub(mount, ['speak'], 'Speak', 'Say it out loud, in public and under pressure.');
};

VIEW_RENDERERS['together'] = async (mount) => {
  renderRegionHub(mount, ['together'], 'Together', 'Practice with classmates.');
};

VIEW_RENDERERS['me'] = async (mount) => {
  const user = (typeof S !== 'undefined' && S.user) || {};
  const level = typeof getStudentLevel === 'function' ? getStudentLevel(user) : 'Beginner';
  const links = [
    { route: 'profile', icon: 'user-round', plain: 'Profile', detail: 'Account, class and status' },
    { route: 'progress', icon: 'trophy', plain: 'Progression', detail: 'XP, badges and dragon evolution' },
    { route: 'tutor', icon: 'message-circle', plain: 'AI mentor', detail: 'Ask anything about English' },
  ];

  mount.innerHTML = `
    <div class="view-page-head">
      <h1 class="view-page-head__title">Me</h1>
      <p class="view-page-head__sub">${shellSafe(tierTitleFor(level))} · ${shellSafe(level)}</p>
    </div>
    <div class="region-block">
      <div class="region-modules">
        ${links
          .map(
            (l) => `
          <button type="button" class="region-module" data-route="${l.route}">
            <span class="region-module__icon" aria-hidden="true">${shellIcon(l.icon)}</span>
            <span class="region-module__body">
              <span class="region-module__name">${shellSafe(l.plain)}</span>
              <span class="region-module__plain">${shellSafe(l.detail)}</span>
            </span>
            <span class="region-module__state" aria-hidden="true">${shellIcon('chevron-right', 18)}</span>
          </button>`
          )
          .join('')}
      </div>
      <div class="me-actions">
        <button type="button" class="me-action" id="me-theme">${shellIcon('palette', 18)} Theme</button>
        <button type="button" class="me-action" id="me-sound">${shellIcon('volume-2', 18)} Sound</button>
        <button type="button" class="me-action me-action--danger" id="me-signout">${shellIcon('log-out', 18)} Sign out</button>
      </div>
    </div>`;

  mount.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.getAttribute('data-route')));
  });
  const themeBtn = mount.querySelector('#me-theme');
  if (themeBtn) themeBtn.addEventListener('click', () => { toggleTheme(); renderTopbar(); });
  const soundBtn = mount.querySelector('#me-sound');
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      if (window.DragonMascot && window.DragonMascot.toggleSound) {
        const active = window.DragonMascot.toggleSound();
        toast(active ? 'Sound on' : 'Sound off', 'voice');
        renderTopbar();
      }
    });
  }
  const signoutBtn = mount.querySelector('#me-signout');
  if (signoutBtn) signoutBtn.addEventListener('click', () => logout());
};

window.LinGrowShell = {
  REGIONS,
  NAV_DESTINATIONS,
  DESTINATION_OF_VIEW,
  moduleMeta,
  openModule,
  openSheet,
  isModuleUnlocked,
  visibleModules,
  visibleRegions,
  regionOpenCount,
  tierTitleFor,
  unlockText,
};
